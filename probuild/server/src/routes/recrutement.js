import { Router } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const r = Router();
const UPLOAD_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../uploads/cv');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const FORMATS = {
  'application/pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
};
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) => cb(null, crypto.randomBytes(16).toString('hex') + FORMATS[file.mimetype]),
  }),
  fileFilter: (_req, file, cb) =>
    FORMATS[file.mimetype] ? cb(null, true) : cb(Object.assign(new Error('Format accepté : PDF, DOC ou DOCX'), { status: 400 })),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});
const limiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 10, message: { error: 'Trop de candidatures envoyées, réessayez plus tard.' } });
const rmFile = (name) => name && fs.promises.unlink(path.join(UPLOAD_DIR, name)).catch(() => {});

/* ---------- Public ---------- */
r.get('/offres', async (_req, res) => {
  const [rows] = await pool.query(
    'SELECT id, titre, type_contrat, lieu, resume, salaire FROM offres_emploi WHERE publie = 1 ORDER BY created_at DESC');
  res.json(rows);
});

r.get('/offres/:id', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM offres_emploi WHERE id = ? AND publie = 1', [req.params.id]);
  if (!rows[0]) return res.status(404).json({ error: 'Offre introuvable' });
  const { publie, created_at, ...offre } = rows[0];
  res.json(offre);
});

const candSchema = z.object({
  nom: z.string().trim().min(2).max(160),
  email: z.string().trim().email().max(160),
  telephone: z.string().trim().max(40).optional().or(z.literal('')),
  message: z.string().max(3000).optional().or(z.literal('')),
  offre_id: z.coerce.number().int().positive().optional().or(z.literal('')),
  consentement: z.literal('true'),
});

r.post('/candidatures', limiter, upload.single('cv'), async (req, res) => {
  const cv = req.file;
  if (req.body.website) { await rmFile(cv?.filename); return res.status(201).json({ ok: true }); } // anti-spam (champ piège)
  const p = candSchema.safeParse(req.body);
  if (!p.success) { await rmFile(cv?.filename); return res.status(400).json({ error: 'Vérifiez vos informations et acceptez le traitement de vos données.' }); }
  const d = p.data;
  const offreId = d.offre_id || null;
  if (offreId) {
    const [o] = await pool.query('SELECT id FROM offres_emploi WHERE id = ? AND publie = 1', [offreId]);
    if (!o[0]) { await rmFile(cv?.filename); return res.status(404).json({ error: "Cette offre n'est plus disponible." }); }
  }
  await pool.query(
    `INSERT INTO candidatures (offre_id,nom,email,telephone,message,cv_fichier,cv_nom,consentement_at) VALUES (?,?,?,?,?,?,?,NOW())`,
    [offreId, d.nom, d.email, d.telephone || null, d.message || null, cv?.filename || null, cv?.originalname?.slice(0, 200) || null]);
  res.status(201).json({ ok: true });
});

/* ---------- Admin ---------- */
r.use('/admin', requireAuth, requireRole('administratif'));

const offreSchema = z.object({
  titre: z.string().trim().min(2).max(160),
  type_contrat: z.enum(['cdi', 'cdd', 'interim', 'alternance', 'stage']),
  lieu: z.string().trim().min(2).max(120),
  resume: z.string().trim().min(5).max(300),
  missions: z.string().trim().min(1),
  profil: z.string().trim().min(1),
  avantages: z.string().trim().optional().or(z.literal('')),
  salaire: z.string().trim().max(80).optional().or(z.literal('')),
  publie: z.boolean(),
});

r.get('/admin/offres', async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT o.*, (SELECT COUNT(*) FROM candidatures c WHERE c.offre_id = o.id) AS nb_candidatures
     FROM offres_emploi o ORDER BY o.created_at DESC`);
  res.json(rows);
});

r.post('/admin/offres', async (req, res) => {
  const p = offreSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'Champs invalides' });
  const d = p.data;
  const [x] = await pool.query(
    'INSERT INTO offres_emploi (titre,type_contrat,lieu,resume,missions,profil,avantages,salaire,publie) VALUES (?,?,?,?,?,?,?,?,?)',
    [d.titre, d.type_contrat, d.lieu, d.resume, d.missions, d.profil, d.avantages || null, d.salaire || null, d.publie ? 1 : 0]);
  res.status(201).json({ id: x.insertId });
});

r.put('/admin/offres/:id', async (req, res) => {
  const p = offreSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'Champs invalides' });
  const d = p.data;
  await pool.query(
    'UPDATE offres_emploi SET titre=?,type_contrat=?,lieu=?,resume=?,missions=?,profil=?,avantages=?,salaire=?,publie=? WHERE id=?',
    [d.titre, d.type_contrat, d.lieu, d.resume, d.missions, d.profil, d.avantages || null, d.salaire || null, d.publie ? 1 : 0, req.params.id]);
  res.json({ ok: true });
});

r.delete('/admin/offres/:id', async (req, res) => {
  await pool.query('DELETE FROM offres_emploi WHERE id = ?', [req.params.id]); // les candidatures restent (offre_id -> NULL)
  res.json({ ok: true });
});

r.get('/admin/candidatures', async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT c.id, c.offre_id, o.titre AS offre_titre, c.nom, c.email, c.telephone, c.message,
            (c.cv_fichier IS NOT NULL) AS has_cv, c.cv_nom, c.statut, c.created_at
     FROM candidatures c LEFT JOIN offres_emploi o ON o.id = c.offre_id ORDER BY c.created_at DESC LIMIT 500`);
  res.json(rows);
});

r.patch('/admin/candidatures/:id/statut', async (req, res) => {
  const p = z.object({ statut: z.enum(['nouvelle', 'vue', 'entretien', 'retenue', 'refusee']) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'Statut invalide' });
  await pool.query('UPDATE candidatures SET statut = ? WHERE id = ?', [p.data.statut, req.params.id]);
  res.json({ ok: true });
});

r.get('/admin/candidatures/:id/cv', async (req, res) => {
  const [rows] = await pool.query('SELECT cv_fichier, cv_nom FROM candidatures WHERE id = ?', [req.params.id]);
  if (!rows[0]?.cv_fichier) return res.status(404).json({ error: 'Pas de CV' });
  res.download(path.join(UPLOAD_DIR, rows[0].cv_fichier), rows[0].cv_nom || 'cv');
});

r.delete('/admin/candidatures/:id', async (req, res) => {   // droit à l'effacement (RGPD)
  const [rows] = await pool.query('SELECT cv_fichier FROM candidatures WHERE id = ?', [req.params.id]);
  await pool.query('DELETE FROM candidatures WHERE id = ?', [req.params.id]);
  await rmFile(rows[0]?.cv_fichier);
  res.json({ ok: true });
});

export default r;
