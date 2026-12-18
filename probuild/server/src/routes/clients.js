import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { httpError } from '../lib/numero.js';

const r = Router();
r.use(requireAuth, requireRole('administratif'));

const vide = (v) => (v === '' ? null : v);
const schema = z.object({
  type: z.enum(['particulier', 'professionnel', 'copropriete']).default('particulier'),
  nom: z.string().trim().min(2).max(160),
  email: z.string().trim().email().max(160).or(z.literal('')).optional().transform(vide),
  telephone: z.string().trim().max(40).optional().transform(vide),
  adresse: z.string().trim().max(255).optional().transform(vide),
  code_postal: z.string().trim().max(10).optional().transform(vide),
  ville: z.string().trim().max(80).optional().transform(vide),
  notes: z.string().max(5000).optional().transform(vide),
});

r.get('/', async (req, res) => {
  const q = `%${(req.query.q || '').trim()}%`;
  const [rows] = await pool.query(
    `SELECT c.*, (SELECT COUNT(*) FROM devis d WHERE d.client_id=c.id) nb_devis, (SELECT COUNT(*) FROM factures f WHERE f.client_id=c.id) nb_factures
     FROM clients c WHERE c.nom LIKE ? OR c.email LIKE ? OR c.telephone LIKE ? ORDER BY c.nom LIMIT 500`, [q, q, q]);
  res.json(rows);
});

r.post('/', async (req, res) => {
  const p = schema.safeParse(req.body);
  if (!p.success) throw httpError(400, 'Vérifiez le nom et l’e-mail du client');
  const d = p.data;
  const [r1] = await pool.query('INSERT INTO clients (type,nom,email,telephone,adresse,code_postal,ville,notes) VALUES (?,?,?,?,?,?,?,?)',
    [d.type, d.nom, d.email, d.telephone, d.adresse, d.code_postal, d.ville, d.notes]);
  res.status(201).json({ id: r1.insertId });
});

r.get('/:id', async (req, res) => {
  const [[c]] = await pool.query('SELECT * FROM clients WHERE id=?', [req.params.id]);
  if (!c) throw httpError(404, 'Client introuvable');
  const [devis] = await pool.query('SELECT id,numero,titre,statut,total_ttc,date_emission FROM devis WHERE client_id=? ORDER BY id DESC', [c.id]);
  const [factures] = await pool.query('SELECT id,numero,type,statut,total_ttc,montant_paye,date_echeance FROM factures WHERE client_id=? ORDER BY id DESC', [c.id]);
  res.json({ ...c, devis, factures });
});

r.put('/:id', async (req, res) => {
  const p = schema.safeParse(req.body);
  if (!p.success) throw httpError(400, 'Vérifiez le nom et l’e-mail du client');
  const d = p.data;
  const [r1] = await pool.query('UPDATE clients SET type=?,nom=?,email=?,telephone=?,adresse=?,code_postal=?,ville=?,notes=? WHERE id=?',
    [d.type, d.nom, d.email, d.telephone, d.adresse, d.code_postal, d.ville, d.notes, req.params.id]);
  if (!r1.affectedRows) throw httpError(404, 'Client introuvable');
  res.json({ ok: true });
});

r.delete('/:id', async (req, res) => {
  const [[n]] = await pool.query('SELECT (SELECT COUNT(*) FROM devis WHERE client_id=?) + (SELECT COUNT(*) FROM factures WHERE client_id=?) n', [req.params.id, req.params.id]);
  if (n.n > 0) throw httpError(409, 'Ce client a des devis ou des factures : il ne peut pas être supprimé');
  await pool.query('DELETE FROM clients WHERE id=?', [req.params.id]);
  res.json({ ok: true });
});
export default r;
