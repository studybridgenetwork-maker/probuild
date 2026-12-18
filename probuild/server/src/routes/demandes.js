import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { estimer, TYPES_TRAVAUX } from '../lib/estimation.js';
import { httpError } from '../lib/numero.js';

const r = Router();
const publicLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 30 });

// Estimation instantanée (public, sans enregistrement)
r.post('/estimation', publicLimiter, (req, res) => {
  const p = z.object({ type_travaux: z.enum(TYPES_TRAVAUX), surface_m2: z.coerce.number().min(1).max(2000) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'Données invalides' });
  res.json(estimer(p.data.type_travaux, p.data.surface_m2));
});

// Demande de devis (public)
const schema = z.object({
  nom: z.string().min(2).max(160),
  email: z.string().email().optional().or(z.literal('')),
  telephone: z.string().max(40).optional().or(z.literal('')),
  type_travaux: z.enum(TYPES_TRAVAUX),
  pieces: z.array(z.string()).max(12).optional(),
  surface_m2: z.coerce.number().min(1).max(2000).optional(),
  code_postal: z.string().max(10).optional(),
  delai: z.string().max(40).optional(),
  budget: z.string().max(40).optional(),
  message: z.string().max(2000).optional(),
}).refine((d) => d.email || d.telephone, { message: 'E-mail ou téléphone requis' });

r.post('/', publicLimiter, async (req, res) => {
  const p = schema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'Données invalides', details: p.error.flatten() });
  const d = p.data;
  const est = estimer(d.type_travaux, d.surface_m2);
  const [r1] = await pool.query(
    `INSERT INTO demandes (nom,email,telephone,type_travaux,pieces,surface_m2,code_postal,delai,budget,message,estimation_min,estimation_max)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    [d.nom, d.email || null, d.telephone || null, d.type_travaux, JSON.stringify(d.pieces || []), d.surface_m2 || null,
     d.code_postal || null, d.delai || null, d.budget || null, d.message || null, est.min, est.max]);
  res.status(201).json({ id: r1.insertId, estimation: est });
});

// Admin
r.get('/', requireAuth, requireRole('administratif'), async (_req, res) => {
  const [rows] = await pool.query('SELECT * FROM demandes ORDER BY created_at DESC LIMIT 200');
  res.json(rows);
});
r.patch('/:id/statut', requireAuth, requireRole('administratif'), async (req, res) => {
  const p = z.object({ statut: z.enum(['nouvelle', 'contactee', 'visite', 'devis_envoye', 'gagnee', 'perdue']) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'Statut invalide' });
  await pool.query('UPDATE demandes SET statut = ? WHERE id = ?', [p.data.statut, req.params.id]);
  res.json({ ok: true });
});
r.get('/:id', requireAuth, requireRole('administratif'), async (req, res) => {
  const [[d]] = await pool.query('SELECT * FROM demandes WHERE id = ?', [req.params.id]);
  if (!d) throw httpError(404, 'Demande introuvable');
  res.json(d);
});

// Crée la fiche client à partir de la demande (ou réutilise celle qui existe : même e-mail, sinon même téléphone).
r.post('/:id/client', requireAuth, requireRole('administratif'), async (req, res) => {
  const [[d]] = await pool.query('SELECT * FROM demandes WHERE id = ?', [req.params.id]);
  if (!d) throw httpError(404, 'Demande introuvable');
  let clientId = d.client_id;
  if (clientId) { const [[ok]] = await pool.query('SELECT id FROM clients WHERE id=?', [clientId]); if (!ok) clientId = null; }
  if (!clientId && d.email) { const [[c]] = await pool.query('SELECT id FROM clients WHERE email = ? ORDER BY id LIMIT 1', [d.email]); clientId = c?.id ?? null; }
  if (!clientId && d.telephone) { const [[c]] = await pool.query('SELECT id FROM clients WHERE telephone = ? ORDER BY id LIMIT 1', [d.telephone]); clientId = c?.id ?? null; }
  let cree = false;
  if (!clientId) {
    const [x] = await pool.query('INSERT INTO clients (nom,email,telephone,adresse) VALUES (?,?,?,?)', [d.nom, d.email, d.telephone, d.code_postal ? `Code postal ${d.code_postal}` : null]);
    clientId = x.insertId; cree = true;
  }
  await pool.query('UPDATE demandes SET client_id=? WHERE id=?', [clientId, d.id]);
  res.json({ client_id: clientId, cree });
});
export default r;
