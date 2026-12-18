import { Router } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { totaux } from '../lib/calc.js';
import { prochainNumero, transaction, httpError } from '../lib/numero.js';
import { lireParametres } from './parametres.js';

const r = Router();
r.use(requireAuth, requireRole('administratif'));

const TAUX = [0, 2.1, 5.5, 10, 20];
const ligne = z.object({
  lot: z.string().trim().max(120).default('Général'),
  designation: z.string().trim().min(1).max(255),
  quantite: z.coerce.number().min(0.01).max(1000000),
  unite: z.string().trim().max(20).default('u'),
  prix_unitaire_ht: z.coerce.number().min(-10000000).max(10000000),
  tva_taux: z.coerce.number().refine((v) => TAUX.includes(v), 'Taux de TVA invalide'),
});
const schema = z.object({
  client_id: z.coerce.number().int().positive(),
  titre: z.string().trim().min(2).max(200),
  adresse_chantier: z.string().trim().max(255).optional().nullable(),
  validite_jours: z.coerce.number().int().min(1).max(365).default(30),
  acompte_pct: z.coerce.number().min(0).max(100).default(30),
  remise_pct: z.coerce.number().min(0).max(100).default(0),
  notes: z.string().max(5000).optional().nullable(),
  conditions: z.string().max(5000).optional().nullable(),
  demande_id: z.coerce.number().int().positive().optional(),
  lignes: z.array(ligne).min(1, 'Ajoutez au moins une ligne').max(300),
});

export async function chargerDevis(id, conn = pool) {
  const [[d]] = await conn.query('SELECT * FROM devis WHERE id=?', [id]);
  if (!d) throw httpError(404, 'Devis introuvable');
  const [lignes] = await conn.query('SELECT lot,designation,quantite,unite,prix_unitaire_ht,tva_taux FROM devis_lignes WHERE devis_id=? ORDER BY position, id', [id]);
  const [[client]] = await conn.query('SELECT * FROM clients WHERE id=?', [d.client_id]);
  const [factures] = await conn.query('SELECT id,numero,type,statut,total_ht,total_ttc,montant_paye,pourcentage FROM factures WHERE devis_id=? ORDER BY id', [id]);
  const [[chef]] = await conn.query('SELECT nom FROM users WHERE id=?', [d.chef_projet_id || 0]);
  const date_validite = d.date_emission ? new Date(new Date(d.date_emission).getTime() + d.validite_jours * 86400000) : null;
  return { ...d, chef_projet: chef?.nom || null, lignes, client, factures, totaux: totaux(lignes, d.remise_pct), date_validite };
}

async function enregistrerLignes(conn, devisId, lignes) {
  await conn.query('DELETE FROM devis_lignes WHERE devis_id=?', [devisId]);
  for (const [i, l] of lignes.entries())
    await conn.query('INSERT INTO devis_lignes (devis_id,position,lot,designation,quantite,unite,prix_unitaire_ht,tva_taux) VALUES (?,?,?,?,?,?,?,?)',
      [devisId, i, l.lot || 'Général', l.designation, l.quantite, l.unite || 'u', l.prix_unitaire_ht, l.tva_taux]);
}

r.get('/', async (req, res) => {
  const q = `%${(req.query.q || '').trim()}%`;
  const params = [q, q, q];
  let where = '(d.numero LIKE ? OR d.titre LIKE ? OR c.nom LIKE ?)';
  if (req.query.statut) { where += ' AND d.statut = ?'; params.push(req.query.statut); }
  const [rows] = await pool.query(
    `SELECT d.id,d.numero,d.titre,d.statut,d.total_ht,d.total_ttc,d.date_emission,d.validite_jours,d.client_id,c.nom client_nom
     FROM devis d JOIN clients c ON c.id=d.client_id WHERE ${where} ORDER BY d.id DESC LIMIT 500`, params);
  res.json(rows);
});

r.post('/', async (req, res) => {
  const p = schema.safeParse(req.body);
  if (!p.success) throw httpError(400, p.error.issues[0]?.message || 'Devis invalide');
  const d = p.data;
  const [[c]] = await pool.query('SELECT id FROM clients WHERE id=?', [d.client_id]);
  if (!c) throw httpError(400, 'Client introuvable');
  const t = totaux(d.lignes, d.remise_pct);
  const id = await transaction(pool, async (conn) => {
    const numero = await prochainNumero(conn, 'D');
    const params = await lireParametres();
    const [x] = await conn.query(
      `INSERT INTO devis (numero,client_id,titre,adresse_chantier,validite_jours,acompte_pct,remise_pct,notes,conditions,total_ht,total_tva,total_ttc,chef_projet_id)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [numero, d.client_id, d.titre, d.adresse_chantier || null, d.validite_jours, d.acompte_pct, d.remise_pct, d.notes || null, d.conditions || params.conditions_devis, t.total_ht, t.total_tva, t.total_ttc, req.user.id]);
    await enregistrerLignes(conn, x.insertId, d.lignes);
    if (d.demande_id) await conn.query("UPDATE demandes SET statut='devis_envoye', client_id=? WHERE id=? AND statut IN ('nouvelle','contactee','visite')", [d.client_id, d.demande_id]);
    return x.insertId;
  });
  res.status(201).json({ id });
});

r.get('/:id', async (req, res) => {
  const d = await chargerDevis(req.params.id);
  res.json({ ...d, entreprise: await lireParametres() });
});

r.put('/:id', async (req, res) => {
  const p = schema.safeParse(req.body);
  if (!p.success) throw httpError(400, p.error.issues[0]?.message || 'Devis invalide');
  const d = p.data;
  const t = totaux(d.lignes, d.remise_pct);
  await transaction(pool, async (conn) => {
    const [[cur]] = await conn.query('SELECT statut FROM devis WHERE id=? FOR UPDATE', [req.params.id]);
    if (!cur) throw httpError(404, 'Devis introuvable');
    if (cur.statut === 'accepte') throw httpError(409, 'Un devis accepté ne peut plus être modifié : créez un nouveau devis (avenant).');
    await conn.query(
      `UPDATE devis SET client_id=?,titre=?,adresse_chantier=?,validite_jours=?,acompte_pct=?,remise_pct=?,notes=?,conditions=?,total_ht=?,total_tva=?,total_ttc=? WHERE id=?`,
      [d.client_id, d.titre, d.adresse_chantier || null, d.validite_jours, d.acompte_pct, d.remise_pct, d.notes || null, d.conditions || null, t.total_ht, t.total_tva, t.total_ttc, req.params.id]);
    await enregistrerLignes(conn, req.params.id, d.lignes);
  });
  res.json({ ok: true });
});

const TRANSITIONS = {
  brouillon: ['envoye'],
  envoye: ['accepte', 'refuse', 'expire', 'brouillon'],
  refuse: ['envoye', 'brouillon'],
  expire: ['envoye', 'brouillon'],
  accepte: [],
};
r.patch('/:id/statut', async (req, res) => {
  const statut = z.enum(['brouillon', 'envoye', 'accepte', 'refuse', 'expire']).safeParse(req.body?.statut);
  if (!statut.success) throw httpError(400, 'Statut invalide');
  await transaction(pool, async (conn) => {
    const [[cur]] = await conn.query('SELECT statut,date_emission FROM devis WHERE id=? FOR UPDATE', [req.params.id]);
    if (!cur) throw httpError(404, 'Devis introuvable');
    if (!TRANSITIONS[cur.statut].includes(statut.data)) throw httpError(409, `Passage impossible de « ${cur.statut} » à « ${statut.data} »`);
    const sets = ['statut=?']; const vals = [statut.data];
    if (statut.data === 'envoye') { sets.push('date_emission=CURDATE()'); }
    if (statut.data === 'accepte') sets.push('signe_le=NOW()');
    await conn.query(`UPDATE devis SET ${sets.join(',')} WHERE id=?`, [...vals, req.params.id]);
  });
  res.json({ ok: true });
});

r.post('/:id/lien-signature', async (req, res) => {
  const [[cur]] = await pool.query('SELECT statut, signature_token FROM devis WHERE id=?', [req.params.id]);
  if (!cur) throw httpError(404, 'Devis introuvable');
  if (cur.statut !== 'envoye') throw httpError(409, 'Marquez d’abord le devis comme « envoyé » pour générer le lien de signature');
  let token = cur.signature_token;
  if (!token) { token = crypto.randomBytes(24).toString('hex'); await pool.query('UPDATE devis SET signature_token=? WHERE id=?', [token, req.params.id]); }
  res.json({ token });
});

r.post('/:id/dupliquer', async (req, res) => {
  const src = await chargerDevis(req.params.id);
  const id = await transaction(pool, async (conn) => {
    const numero = await prochainNumero(conn, 'D');
    const [x] = await conn.query(
      `INSERT INTO devis (numero,client_id,titre,adresse_chantier,validite_jours,acompte_pct,remise_pct,notes,conditions,total_ht,total_tva,total_ttc,chef_projet_id)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [numero, src.client_id, `${src.titre} (copie)`, src.adresse_chantier, src.validite_jours, src.acompte_pct, src.remise_pct, src.notes, src.conditions, src.totaux.total_ht, src.totaux.total_tva, src.totaux.total_ttc, req.user.id]);
    await enregistrerLignes(conn, x.insertId, src.lignes);
    return x.insertId;
  });
  res.status(201).json({ id });
});

r.delete('/:id', async (req, res) => {
  const [[cur]] = await pool.query('SELECT statut, (SELECT COUNT(*) FROM factures WHERE devis_id=devis.id) nb FROM devis WHERE id=?', [req.params.id]);
  if (!cur) throw httpError(404, 'Devis introuvable');
  if (cur.statut !== 'brouillon' || cur.nb > 0) throw httpError(409, 'Seul un devis brouillon, sans facture, peut être supprimé');
  await pool.query('DELETE FROM devis WHERE id=?', [req.params.id]);
  res.json({ ok: true });
});
export default r;
