import { Router } from 'express';
import { z } from 'zod';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { httpError } from '../lib/numero.js';

const UPLOADS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../uploads/chantiers');
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const STATUTS = ['a_planifier', 'en_cours', 'attente_materiel', 'termine'];
const ID = '/:id(\\d+)';
const COLS = `c.id, c.nom, c.adresse, c.client_id, c.chef_id, c.statut, c.budget_ht budget, c.avancement_pct, c.notes,
  DATE_FORMAT(c.date_debut, '%Y-%m-%d') date_debut, DATE_FORMAT(c.date_fin_prevue, '%Y-%m-%d') date_fin_prevue`;

const r = Router();

// Utilisateur connecté (rôle relu en base)
r.use(requireAuth, async (req, _res, next) => {
  const [[me]] = await pool.query('SELECT id, nom, role FROM users WHERE id = ? AND actif = 1', [req.user.id]);
  if (!me) throw httpError(401, 'Session expirée');
  req.me = me;
  req.gestion = me.role === 'admin' || me.role === 'administratif';
  next();
});
const gestionSeule = (req, _res, next) => {
  if (!req.gestion) throw httpError(403, 'Réservé à la direction');
  next();
};

// ---------- validation ----------
const nul = (v) => (v === '' || v === undefined || v === null ? null : v);
const idOpt = z.preprocess((v) => (nul(v) === null ? null : Number(v)), z.number().int().positive().nullable());
const dateOpt = z.preprocess(nul, z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date invalide').nullable());
const dateReq = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date invalide');
const texte = (max) => z.preprocess(nul, z.string().trim().max(max).nullable());
const lire = (schema, body) => {
  const p = schema.safeParse(body);
  if (!p.success) {
    const i = p.error.issues[0];
    throw httpError(400, `${i.path.join('.') || 'Données'} : ${i.message}`);
  }
  return p.data;
};

const idReq = z.preprocess((v) => Number(v), z.number({ invalid_type_error: 'Client obligatoire' }).int().positive('Client obligatoire'));
const chantierSchema = z.object({
  nom: z.string().trim().min(2).max(160),
  adresse: texte(255),
  client_id: idReq,
  chef_id: idOpt,
  statut: z.enum(STATUTS).default('a_planifier'),
  date_debut: dateOpt,
  date_fin_prevue: dateOpt,
  budget: z.preprocess((v) => (nul(v) === null ? 0 : Number(v)), z.number().min(0).max(1e9)),
  avancement_pct: z.preprocess((v) => (nul(v) === null ? 0 : Number(v)), z.number().int().min(0).max(100)),
  notes: texte(5000),
});
const depenseSchema = z.object({
  date_depense: dateReq,
  libelle: z.string().trim().min(2).max(200),
  categorie: z.enum(['materiaux', 'main_oeuvre', 'location', 'autre']).default('materiaux'),
  montant: z.coerce.number().positive().max(1e9),
});
const crSchema = z.object({
  date_cr: dateReq,
  meteo: texte(60),
  effectif: z.preprocess((v) => (nul(v) === null ? null : Number(v)), z.number().int().min(0).max(500).nullable()),
  travaux: z.string().trim().min(3).max(5000),
  remarques: texte(5000),
});
const incidentSchema = z.object({
  date_incident: dateReq,
  gravite: z.enum(['faible', 'moyenne', 'grave']).default('faible'),
  description: z.string().trim().min(3).max(5000),
});

// ---------- listes générales ----------
r.get('/utilisateurs', gestionSeule, async (_req, res) => {
  const [rows] = await pool.query('SELECT id, nom, role FROM users WHERE actif = 1 ORDER BY nom');
  res.json(rows);
});

r.get('/', async (req, res) => {
  const where = [];
  const params = [];
  if (!req.gestion) {
    where.push('(c.chef_id = ? OR EXISTS (SELECT 1 FROM chantier_equipe e WHERE e.chantier_id = c.id AND e.user_id = ?))');
    params.push(req.me.id, req.me.id);
  }
  if (STATUTS.includes(req.query.statut)) { where.push('c.statut = ?'); params.push(req.query.statut); }
  const [rows] = await pool.query(
    `SELECT ${COLS}, cl.nom client_nom, u.nom chef_nom,
       (SELECT COALESCE(SUM(d.montant), 0) FROM chantier_depenses d WHERE d.chantier_id = c.id) depense
     FROM chantiers c
     LEFT JOIN clients cl ON cl.id = c.client_id
     LEFT JOIN users u ON u.id = c.chef_id
     ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
     ORDER BY FIELD(c.statut, 'en_cours', 'attente_materiel', 'a_planifier', 'termine'), c.nom LIMIT 500`, params);
  res.json(rows.map((x) => (req.gestion || x.chef_id === req.me.id ? x : { ...x, budget: null, depense: null })));
});

r.post('/', gestionSeule, async (req, res) => {
  const d = lire(chantierSchema, req.body);
  const [ins] = await pool.query(
    `INSERT INTO chantiers (nom, adresse, client_id, chef_id, statut, date_debut, date_fin_prevue, budget_ht, avancement_pct, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [d.nom, d.adresse, d.client_id, d.chef_id, d.statut, d.date_debut, d.date_fin_prevue, d.budget, d.avancement_pct, d.notes]);
  res.status(201).json({ id: ins.insertId });
});

// ---------- chargement d'un chantier + droits ----------
r.use(ID, async (req, _res, next) => {
  const [[c]] = await pool.query('SELECT id, chef_id FROM chantiers WHERE id = ?', [req.params.id]);
  if (!c) throw httpError(404, 'Chantier introuvable');
  const [eq] = await pool.query('SELECT user_id FROM chantier_equipe WHERE chantier_id = ?', [c.id]);
  const estChef = c.chef_id === req.me.id;
  if (!req.gestion && !estChef && !eq.some((e) => e.user_id === req.me.id)) throw httpError(403, 'Accès refusé');
  req.ch = c;
  req.peutGerer = req.gestion || estChef;
  req.voitBudget = req.gestion || estChef;
  next();
});
const gererSeul = (req, _res, next) => {
  if (!req.peutGerer) throw httpError(403, 'Réservé à la direction et au chef de chantier');
  next();
};

r.get(ID, async (req, res) => {
  const [[c]] = await pool.query(
    `SELECT ${COLS}, cl.nom client_nom, u.nom chef_nom FROM chantiers c
     LEFT JOIN clients cl ON cl.id = c.client_id LEFT JOIN users u ON u.id = c.chef_id WHERE c.id = ?`, [req.ch.id]);
  const [equipe] = await pool.query(
    'SELECT u.id, u.nom, u.role FROM chantier_equipe e JOIN users u ON u.id = e.user_id WHERE e.chantier_id = ? ORDER BY u.nom', [req.ch.id]);
  let depense = null;
  if (req.voitBudget) {
    const [[s]] = await pool.query('SELECT COALESCE(SUM(montant), 0) total FROM chantier_depenses WHERE chantier_id = ?', [req.ch.id]);
    depense = s.total;
  } else c.budget = null;
  res.json({ ...c, equipe, depense, droits: { gestion: req.gestion, gerer: req.peutGerer, budget: req.voitBudget } });
});

r.put(ID, gestionSeule, async (req, res) => {
  const d = lire(chantierSchema, req.body);
  await pool.query(
    `UPDATE chantiers SET nom=?, adresse=?, client_id=?, chef_id=?, statut=?, date_debut=?, date_fin_prevue=?, budget_ht=?, avancement_pct=?, notes=? WHERE id=?`,
    [d.nom, d.adresse, d.client_id, d.chef_id, d.statut, d.date_debut, d.date_fin_prevue, d.budget, d.avancement_pct, d.notes, req.ch.id]);
  res.json({ ok: true });
});

r.patch(`${ID}/statut`, gererSeul, async (req, res) => {
  const { statut } = lire(z.object({ statut: z.enum(STATUTS) }), req.body);
  await pool.query('UPDATE chantiers SET statut = ? WHERE id = ?', [statut, req.ch.id]);
  res.json({ ok: true });
});

r.delete(ID, gestionSeule, async (req, res) => {
  await pool.query('DELETE FROM chantiers WHERE id = ?', [req.ch.id]);
  fs.rmSync(path.join(UPLOADS, String(req.ch.id)), { recursive: true, force: true });
  res.json({ ok: true });
});

// ---------- équipe ----------
r.put(`${ID}/equipe`, gestionSeule, async (req, res) => {
  const { user_ids } = lire(z.object({ user_ids: z.array(z.coerce.number().int().positive()).max(200) }), req.body);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('DELETE FROM chantier_equipe WHERE chantier_id = ?', [req.ch.id]);
    for (const uid of [...new Set(user_ids)]) {
      await conn.query('INSERT INTO chantier_equipe (chantier_id, user_id) VALUES (?, ?)', [req.ch.id, uid]);
    }
    await conn.commit();
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
  res.json({ ok: true });
});

// Suppression générique : direction/chef, ou auteur de l'élément
const supprimer = (route, table, gererSeulement = false) =>
  r.delete(`${ID}/${route}/:sid(\\d+)`, async (req, res) => {
    const [[x]] = await pool.query(`SELECT created_by FROM ${table} WHERE id = ? AND chantier_id = ?`, [req.params.sid, req.ch.id]);
    if (!x) throw httpError(404, 'Élément introuvable');
    if (!req.peutGerer && (gererSeulement || x.created_by !== req.me.id)) throw httpError(403, 'Action non autorisée');
    await pool.query(`DELETE FROM ${table} WHERE id = ?`, [req.params.sid]);
    res.json({ ok: true });
  });

// ---------- dépenses (direction + chef du chantier) ----------
r.get(`${ID}/depenses`, gererSeul, async (req, res) => {
  const [rows] = await pool.query(
    `SELECT id, DATE_FORMAT(date_depense, '%Y-%m-%d') date_depense, libelle, categorie, montant
     FROM chantier_depenses WHERE chantier_id = ? ORDER BY date_depense DESC, id DESC`, [req.ch.id]);
  res.json(rows);
});
r.post(`${ID}/depenses`, gererSeul, async (req, res) => {
  const d = lire(depenseSchema, req.body);
  await pool.query(
    'INSERT INTO chantier_depenses (chantier_id, date_depense, libelle, categorie, montant, created_by) VALUES (?, ?, ?, ?, ?, ?)',
    [req.ch.id, d.date_depense, d.libelle, d.categorie, d.montant, req.me.id]);
  res.status(201).json({ ok: true });
});
supprimer('depenses', 'chantier_depenses', true);

// ---------- photos ----------
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, _f, cb) => {
      const dir = path.join(UPLOADS, String(req.ch.id));
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (_req, f, cb) => cb(null, crypto.randomUUID() + EXT[f.mimetype]),
  }),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (_req, f, cb) => cb(EXT[f.mimetype] ? null : new Error('Format accepté : JPEG, PNG ou WebP'), !!EXT[f.mimetype]),
});
const recevoir = (req, res, next) =>
  upload.single('photo')(req, res, (e) => {
    if (e) return next(httpError(400, e.code === 'LIMIT_FILE_SIZE' ? 'Photo trop lourde (8 Mo maximum)' : e.message));
    next();
  });

r.get(`${ID}/photos`, async (req, res) => {
  const [rows] = await pool.query(
    `SELECT p.id, p.legende, DATE_FORMAT(p.created_at, '%Y-%m-%d') date_photo, p.created_by, u.nom auteur
     FROM chantier_photos p LEFT JOIN users u ON u.id = p.created_by WHERE p.chantier_id = ? ORDER BY p.id DESC`, [req.ch.id]);
  res.json(rows.map((x) => ({ ...x, mien: x.created_by === req.me.id })));
});
r.post(`${ID}/photos`, recevoir, async (req, res) => {
  if (!req.file) throw httpError(400, 'Aucune photo reçue');
  const legende = (req.body.legende || '').toString().trim().slice(0, 255) || null;
  await pool.query('INSERT INTO chantier_photos (chantier_id, fichier, legende, created_by) VALUES (?, ?, ?, ?)',
    [req.ch.id, `${req.ch.id}/${req.file.filename}`, legende, req.me.id]);
  res.status(201).json({ ok: true });
});
r.get(`${ID}/photos/:sid(\\d+)/fichier`, async (req, res) => {
  const [[p]] = await pool.query('SELECT fichier FROM chantier_photos WHERE id = ? AND chantier_id = ?', [req.params.sid, req.ch.id]);
  if (!p) throw httpError(404, 'Photo introuvable');
  const abs = path.resolve(UPLOADS, p.fichier);
  if (!abs.startsWith(UPLOADS + path.sep) || !fs.existsSync(abs)) throw httpError(404, 'Fichier introuvable');
  res.set('Cache-Control', 'private, max-age=3600');
  res.sendFile(abs);
});
r.delete(`${ID}/photos/:sid(\\d+)`, async (req, res) => {
  const [[p]] = await pool.query('SELECT fichier, created_by FROM chantier_photos WHERE id = ? AND chantier_id = ?', [req.params.sid, req.ch.id]);
  if (!p) throw httpError(404, 'Photo introuvable');
  if (!req.peutGerer && p.created_by !== req.me.id) throw httpError(403, 'Action non autorisée');
  await pool.query('DELETE FROM chantier_photos WHERE id = ?', [req.params.sid]);
  const abs = path.resolve(UPLOADS, p.fichier);
  if (abs.startsWith(UPLOADS + path.sep)) fs.rmSync(abs, { force: true });
  res.json({ ok: true });
});

// ---------- comptes rendus ----------
r.get(`${ID}/comptes-rendus`, async (req, res) => {
  const [rows] = await pool.query(
    `SELECT k.id, DATE_FORMAT(k.date_cr, '%Y-%m-%d') date_cr, k.meteo, k.effectif, k.travaux, k.remarques, k.created_by, u.nom auteur
     FROM chantier_comptes_rendus k LEFT JOIN users u ON u.id = k.created_by
     WHERE k.chantier_id = ? ORDER BY k.date_cr DESC, k.id DESC`, [req.ch.id]);
  res.json(rows.map((x) => ({ ...x, mien: x.created_by === req.me.id })));
});
r.post(`${ID}/comptes-rendus`, async (req, res) => {
  const d = lire(crSchema, req.body);
  await pool.query(
    'INSERT INTO chantier_comptes_rendus (chantier_id, date_cr, meteo, effectif, travaux, remarques, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [req.ch.id, d.date_cr, d.meteo, d.effectif, d.travaux, d.remarques, req.me.id]);
  res.status(201).json({ ok: true });
});
supprimer('comptes-rendus', 'chantier_comptes_rendus');

// ---------- incidents ----------
r.get(`${ID}/incidents`, async (req, res) => {
  const [rows] = await pool.query(
    `SELECT i.id, DATE_FORMAT(i.date_incident, '%Y-%m-%d') date_incident, i.gravite, i.description, i.statut, i.created_by, u.nom auteur
     FROM chantier_incidents i LEFT JOIN users u ON u.id = i.created_by
     WHERE i.chantier_id = ? ORDER BY i.statut = 'resolu', i.date_incident DESC, i.id DESC`, [req.ch.id]);
  res.json(rows.map((x) => ({ ...x, mien: x.created_by === req.me.id })));
});
r.post(`${ID}/incidents`, async (req, res) => {
  const d = lire(incidentSchema, req.body);
  await pool.query(
    'INSERT INTO chantier_incidents (chantier_id, date_incident, gravite, description, created_by) VALUES (?, ?, ?, ?, ?)',
    [req.ch.id, d.date_incident, d.gravite, d.description, req.me.id]);
  res.status(201).json({ ok: true });
});
r.patch(`${ID}/incidents/:sid(\\d+)`, gererSeul, async (req, res) => {
  const { statut } = lire(z.object({ statut: z.enum(['ouvert', 'resolu']) }), req.body);
  await pool.query('UPDATE chantier_incidents SET statut = ? WHERE id = ? AND chantier_id = ?', [statut, req.params.sid, req.ch.id]);
  res.json({ ok: true });
});
supprimer('incidents', 'chantier_incidents', true);

export default r;
