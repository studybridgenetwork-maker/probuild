import { Router } from 'express';
import { z } from 'zod';
import crypto from 'crypto';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { httpError } from '../lib/numero.js';
import { chargerUtilisateur, gestionSeule, voitToutSeul, nul, idOpt, dateOpt, texte, lire } from '../lib/droits.js';

const CATEGORIES = ['engin', 'echafaudage', 'outillage', 'vehicule'];
const ETATS = ['en_service', 'disponible', 'maintenance'];
const ID = '/:id(\\d+)';

const r = Router();
// Direction + chef de chantier uniquement (les employés n'ont pas accès au matériel)
r.use(requireAuth, chargerUtilisateur, voitToutSeul);

const schema = z.object({
  reference: texte(30),
  nom: z.string().trim().min(2).max(160),
  categorie: z.enum(CATEGORIES),
  etat: z.enum(ETATS).default('disponible'),
  localisation: texte(120),
  chantier_id: idOpt,
  prochain_controle: dateOpt,
  valeur: z.preprocess((v) => (nul(v) === null ? null : Number(v)), z.number().min(0).max(1e8).nullable()),
});
// Le chef de chantier ne peut modifier que l'état, la localisation et l'affectation
const patchSchema = z.object({
  etat: z.enum(ETATS).optional(),
  localisation: texte(120).optional(),
  chantier_id: idOpt.optional(),
});

const COLS = `e.id, e.reference, e.nom, e.categorie, e.etat, e.localisation, e.chantier_id, c.nom chantier_nom,
  DATE_FORMAT(e.prochain_controle, '%Y-%m-%d') prochain_controle, e.valeur`;
const masquer = (req, rows) => (req.gestion ? rows : rows.map((x) => ({ ...x, valeur: null })));

async function verifierChantier(id) {
  if (!id) return;
  const [[c]] = await pool.query('SELECT id FROM chantiers WHERE id = ?', [id]);
  if (!c) throw httpError(400, 'Chantier introuvable');
}
const doublon = (e) => (e && e.code === 'ER_DUP_ENTRY' ? httpError(409, 'Cette référence est déjà utilisée par un autre équipement') : e);

r.get('/alertes', async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT e.id, e.reference, e.nom, DATE_FORMAT(e.prochain_controle, '%Y-%m-%d') prochain_controle,
       DATEDIFF(e.prochain_controle, CURDATE()) jours
     FROM equipements e
     WHERE e.prochain_controle IS NOT NULL AND e.prochain_controle <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
     ORDER BY e.prochain_controle LIMIT 50`);
  res.json(rows);
});

r.get('/', async (req, res) => {
  const q = `%${(req.query.q || '').toString().trim()}%`;
  const where = ['(e.nom LIKE ? OR e.reference LIKE ? OR e.localisation LIKE ?)'];
  const params = [q, q, q];
  if (CATEGORIES.includes(req.query.categorie)) { where.push('e.categorie = ?'); params.push(req.query.categorie); }
  if (ETATS.includes(req.query.etat)) { where.push('e.etat = ?'); params.push(req.query.etat); }
  const [rows] = await pool.query(
    `SELECT ${COLS} FROM equipements e LEFT JOIN chantiers c ON c.id = e.chantier_id
     WHERE ${where.join(' AND ')} ORDER BY e.nom LIMIT 500`, params);
  res.json(masquer(req, rows));
});

r.post('/', gestionSeule, async (req, res) => {
  const d = lire(schema, req.body);
  await verifierChantier(d.chantier_id);
  const provisoire = d.reference || `TMP-${crypto.randomUUID().slice(0, 12)}`;
  let id;
  try {
    const [ins] = await pool.query(
      `INSERT INTO equipements (reference, nom, categorie, etat, localisation, chantier_id, prochain_controle, valeur)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [provisoire, d.nom, d.categorie, d.etat, d.localisation, d.chantier_id, d.prochain_controle, d.valeur]);
    id = ins.insertId;
  } catch (e) { throw doublon(e); }
  if (!d.reference) {
    // Référence automatique EQ-0001, EQ-0002…
    try { await pool.query("UPDATE equipements SET reference = CONCAT('EQ-', LPAD(id, 4, '0')) WHERE id = ?", [id]); }
    catch { await pool.query("UPDATE equipements SET reference = CONCAT('EQ-', id, '-', ?) WHERE id = ?", [crypto.randomUUID().slice(0, 3), id]); }
  }
  res.status(201).json({ id });
});

r.put(ID, gestionSeule, async (req, res) => {
  const d = lire(schema, req.body);
  await verifierChantier(d.chantier_id);
  const [[actuel]] = await pool.query('SELECT reference FROM equipements WHERE id = ?', [req.params.id]);
  if (!actuel) throw httpError(404, 'Équipement introuvable');
  try {
    await pool.query(
      `UPDATE equipements SET reference=?, nom=?, categorie=?, etat=?, localisation=?, chantier_id=?, prochain_controle=?, valeur=? WHERE id=?`,
      [d.reference || actuel.reference, d.nom, d.categorie, d.etat, d.localisation, d.chantier_id, d.prochain_controle, d.valeur, req.params.id]);
  } catch (e) { throw doublon(e); }
  res.json({ ok: true });
});

// Modification partielle (état, localisation, chantier) : direction et chef de chantier
r.patch(ID, async (req, res) => {
  const d = lire(patchSchema, req.body);
  const sets = [];
  const params = [];
  if (d.etat !== undefined) { sets.push('etat = ?'); params.push(d.etat); }
  if ('localisation' in req.body) { sets.push('localisation = ?'); params.push(d.localisation ?? null); }
  if ('chantier_id' in req.body) { await verifierChantier(d.chantier_id); sets.push('chantier_id = ?'); params.push(d.chantier_id ?? null); }
  if (!sets.length) throw httpError(400, 'Rien à modifier');
  const [u] = await pool.query(`UPDATE equipements SET ${sets.join(', ')} WHERE id = ?`, [...params, req.params.id]);
  if (!u.affectedRows) throw httpError(404, 'Équipement introuvable');
  res.json({ ok: true });
});

r.delete(ID, gestionSeule, async (req, res) => {
  await pool.query('DELETE FROM equipements WHERE id = ?', [req.params.id]);
  res.json({ ok: true });
});

export default r;
