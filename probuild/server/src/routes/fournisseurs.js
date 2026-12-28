import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { httpError } from '../lib/numero.js';
import { chargerUtilisateur, gestionSeule, voitToutSeul, nul, texte, lire } from '../lib/droits.js';

const r = Router();
r.use(requireAuth, chargerUtilisateur, voitToutSeul);

const schema = z.object({
  nom: z.string().trim().min(2).max(160),
  email: z.preprocess(nul, z.string().trim().email('E-mail invalide').max(160).nullable()),
  telephone: texte(40),
});

r.get('/', async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT f.id, f.nom, f.email, f.telephone, (SELECT COUNT(*) FROM materiaux m WHERE m.fournisseur_id = f.id) nb_materiaux
     FROM fournisseurs f ORDER BY f.nom LIMIT 500`);
  res.json(rows);
});

r.post('/', gestionSeule, async (req, res) => {
  const d = lire(schema, req.body);
  const [ins] = await pool.query('INSERT INTO fournisseurs (nom, email, telephone) VALUES (?, ?, ?)', [d.nom, d.email, d.telephone]);
  res.status(201).json({ id: ins.insertId });
});

r.put('/:id(\\d+)', gestionSeule, async (req, res) => {
  const d = lire(schema, req.body);
  const [u] = await pool.query('UPDATE fournisseurs SET nom=?, email=?, telephone=? WHERE id=?', [d.nom, d.email, d.telephone, req.params.id]);
  if (!u.affectedRows) throw httpError(404, 'Fournisseur introuvable');
  res.json({ ok: true });
});

r.delete('/:id(\\d+)', gestionSeule, async (req, res) => {
  const [[n]] = await pool.query('SELECT COUNT(*) n FROM materiaux WHERE fournisseur_id = ?', [req.params.id]);
  if (n.n > 0) throw httpError(409, `Ce fournisseur est lié à ${n.n} matériau(x) : modifiez-les d’abord.`);
  await pool.query('DELETE FROM fournisseurs WHERE id = ?', [req.params.id]);
  res.json({ ok: true });
});

export default r;
