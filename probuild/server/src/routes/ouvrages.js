import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { httpError } from '../lib/numero.js';

const r = Router();
r.use(requireAuth, requireRole('administratif'));
const schema = z.object({
  lot: z.string().trim().max(120).optional(), designation: z.string().trim().min(2).max(255), unite: z.string().trim().max(20).default('u'),
  prix_unitaire_ht: z.coerce.number().min(0).max(10000000), tva_taux: z.coerce.number().refine((v) => [0, 2.1, 5.5, 10, 20].includes(v)).default(10),
});
r.get('/', async (_req, res) => res.json((await pool.query('SELECT id,lot,designation,unite,prix_unitaire_ht,tva_taux FROM ouvrages ORDER BY lot, designation LIMIT 1000'))[0]));
r.post('/', async (req, res) => {
  const p = schema.safeParse(req.body);
  if (!p.success) throw httpError(400, 'Ouvrage invalide');
  const d = p.data;
  const [x] = await pool.query('INSERT INTO ouvrages (lot,designation,unite,prix_unitaire_ht,tva_taux) VALUES (?,?,?,?,?)', [d.lot || null, d.designation, d.unite, d.prix_unitaire_ht, d.tva_taux]);
  res.status(201).json({ id: x.insertId });
});
r.delete('/:id', async (req, res) => { await pool.query('DELETE FROM ouvrages WHERE id=?', [req.params.id]); res.json({ ok: true }); });
export default r;
