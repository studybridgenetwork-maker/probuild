import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { httpError } from '../lib/numero.js';
import { chargerUtilisateur, gestionSeule, voitToutSeul, nul, idOpt, texte, lire } from '../lib/droits.js';

const ID = '/materiaux/:id(\\d+)';
const arr = (x) => Math.round(x * 100) / 100;

const r = Router();
// Direction + chef de chantier uniquement
r.use(requireAuth, chargerUtilisateur, voitToutSeul);

const qteOpt = z.preprocess((v) => (nul(v) === null ? 0 : Number(v)), z.number().min(0).max(1e7));
const matSchema = z.object({
  reference: texte(30),
  nom: z.string().trim().min(2).max(160),
  unite: texte(20),
  seuil_alerte: qteOpt,
  fournisseur_id: idOpt,
  stock: qteOpt, // utilisé à la création seulement (stock initial)
});
const mvtSchema = z.object({
  type: z.enum(['entree', 'sortie', 'ajustement']),
  quantite: z.preprocess((v) => Number(v), z.number({ invalid_type_error: 'Quantité invalide' }).min(0).max(1e7)),
  chantier_id: idOpt,
  note: texte(255),
});

const doublon = (e) => (e && e.code === 'ER_DUP_ENTRY' ? httpError(409, 'Cette référence est déjà utilisée par un autre matériau') : e);
async function verifierFournisseur(id) {
  if (!id) return;
  const [[f]] = await pool.query('SELECT id FROM fournisseurs WHERE id = ?', [id]);
  if (!f) throw httpError(400, 'Fournisseur introuvable');
}

// ---------- matériaux ----------
r.get('/materiaux', async (req, res) => {
  const q = `%${(req.query.q || '').toString().trim()}%`;
  const where = ['(m.nom LIKE ? OR m.reference LIKE ?)'];
  const params = [q, q];
  if (req.query.bas === '1') where.push('m.stock <= m.seuil_alerte'); // même règle que le tableau de bord
  const [rows] = await pool.query(
    `SELECT m.id, m.reference, m.nom, m.unite, m.stock, m.seuil_alerte, m.fournisseur_id, f.nom fournisseur_nom,
       (m.stock <= m.seuil_alerte) bas
     FROM materiaux m LEFT JOIN fournisseurs f ON f.id = m.fournisseur_id
     WHERE ${where.join(' AND ')} ORDER BY bas DESC, m.nom LIMIT 500`, params);
  res.json(rows.map((x) => ({ ...x, bas: !!x.bas })));
});

r.post('/materiaux', gestionSeule, async (req, res) => {
  const d = lire(matSchema, req.body);
  await verifierFournisseur(d.fournisseur_id);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [ins] = await conn.query(
      'INSERT INTO materiaux (reference, nom, unite, stock, seuil_alerte, fournisseur_id) VALUES (?, ?, ?, ?, ?, ?)',
      [d.reference, d.nom, d.unite || 'u', arr(d.stock), arr(d.seuil_alerte), d.fournisseur_id]);
    if (d.stock > 0) {
      await conn.query(
        "INSERT INTO mouvements_stock (materiau_id, quantite, type, note, created_by) VALUES (?, ?, 'ajustement', 'Stock initial', ?)",
        [ins.insertId, arr(d.stock), req.me.id]);
    }
    await conn.commit();
    res.status(201).json({ id: ins.insertId });
  } catch (e) { await conn.rollback(); throw doublon(e); } finally { conn.release(); }
});

r.put(ID, gestionSeule, async (req, res) => {
  const d = lire(matSchema, req.body);
  await verifierFournisseur(d.fournisseur_id);
  try {
    const [u] = await pool.query(
      'UPDATE materiaux SET reference=?, nom=?, unite=?, seuil_alerte=?, fournisseur_id=? WHERE id=?',
      [d.reference, d.nom, d.unite || 'u', arr(d.seuil_alerte), d.fournisseur_id, req.params.id]);
    if (!u.affectedRows) throw httpError(404, 'Matériau introuvable');
  } catch (e) { throw doublon(e); }
  res.json({ ok: true });
});

r.delete(ID, gestionSeule, async (req, res) => {
  const [[n]] = await pool.query('SELECT COUNT(*) n FROM mouvements_stock WHERE materiau_id = ?', [req.params.id]);
  if (n.n > 0) throw httpError(409, 'Ce matériau a un historique de mouvements : il ne peut pas être supprimé.');
  await pool.query('DELETE FROM materiaux WHERE id = ?', [req.params.id]);
  res.json({ ok: true });
});

// ---------- mouvements ----------
r.get(`${ID}/mouvements`, async (req, res) => {
  const [rows] = await pool.query(
    `SELECT s.id, s.type, s.quantite, s.note, DATE_FORMAT(s.created_at, '%Y-%m-%d %H:%i') date_mvt,
       c.nom chantier_nom, u.nom auteur
     FROM mouvements_stock s LEFT JOIN chantiers c ON c.id = s.chantier_id LEFT JOIN users u ON u.id = s.created_by
     WHERE s.materiau_id = ? ORDER BY s.id DESC LIMIT 200`, [req.params.id]);
  res.json(rows);
});

r.post(`${ID}/mouvements`, async (req, res) => {
  const d = lire(mvtSchema, req.body);
  if (!req.gestion && d.type !== 'sortie') throw httpError(403, 'Le chef de chantier ne peut enregistrer que des sorties de stock');
  if (d.type !== 'ajustement' && !(d.quantite > 0)) throw httpError(400, 'La quantité doit être supérieure à 0');

  let chantierId = null;
  if (d.type === 'sortie') {
    if (!req.gestion && !d.chantier_id) throw httpError(400, 'Choisissez le chantier concerné par cette sortie');
    if (d.chantier_id) {
      const [[c]] = await pool.query('SELECT id, chef_id FROM chantiers WHERE id = ?', [d.chantier_id]);
      if (!c) throw httpError(400, 'Chantier introuvable');
      if (!req.gestion) {
        const [eq] = await pool.query('SELECT 1 FROM chantier_equipe WHERE chantier_id = ? AND user_id = ?', [c.id, req.me.id]);
        if (c.chef_id !== req.me.id && !eq.length) throw httpError(403, 'Ce chantier ne vous est pas affecté');
      }
      chantierId = c.id;
    }
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[m]] = await conn.query('SELECT stock FROM materiaux WHERE id = ? FOR UPDATE', [req.params.id]);
    if (!m) throw httpError(404, 'Matériau introuvable');
    let delta;
    if (d.type === 'entree') delta = arr(d.quantite);
    else if (d.type === 'sortie') {
      if (d.quantite > m.stock) throw httpError(409, `Stock insuffisant : ${m.stock} disponible(s)`);
      delta = -arr(d.quantite);
    } else {
      delta = arr(d.quantite - m.stock); // quantité = stock réel constaté
      if (delta === 0) throw httpError(400, 'Le stock constaté est identique au stock enregistré');
    }
    await conn.query(
      'INSERT INTO mouvements_stock (materiau_id, chantier_id, quantite, type, note, created_by) VALUES (?, ?, ?, ?, ?, ?)',
      [req.params.id, chantierId, delta, d.type, d.note, req.me.id]);
    await conn.query('UPDATE materiaux SET stock = stock + ? WHERE id = ?', [delta, req.params.id]);
    await conn.commit();
    const [[n]] = await pool.query('SELECT stock FROM materiaux WHERE id = ?', [req.params.id]);
    res.status(201).json({ stock: n.stock });
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
});

export default r;
