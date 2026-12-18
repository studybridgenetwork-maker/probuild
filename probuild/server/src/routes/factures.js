import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { totaux, r2, lignesPourcentage, lignesSolde } from '../lib/calc.js';
import { prochainNumero, transaction, httpError } from '../lib/numero.js';
import { lireParametres } from './parametres.js';
import { chargerDevis } from './devis.js';

const r = Router();
r.use(requireAuth, requireRole('administratif'));

const EN_COURS = "('envoyee','partiellement_payee')";

async function lignesDe(conn, factureId) {
  const [l] = await conn.query('SELECT designation,quantite,unite,prix_unitaire_ht,tva_taux FROM facture_lignes WHERE facture_id=? ORDER BY position,id', [factureId]);
  return l;
}
async function enregistrerLignes(conn, factureId, lignes) {
  for (const [i, l] of lignes.entries())
    await conn.query('INSERT INTO facture_lignes (facture_id,position,designation,quantite,unite,prix_unitaire_ht,tva_taux) VALUES (?,?,?,?,?,?,?)',
      [factureId, i, String(l.designation).slice(0, 255), l.quantite, l.unite || 'u', l.prix_unitaire_ht, l.tva_taux]);
}

r.get('/', async (req, res) => {
  const q = `%${(req.query.q || '').trim()}%`;
  const params = [q, q];
  let where = '(COALESCE(f.numero,"") LIKE ? OR c.nom LIKE ?)';
  if (req.query.statut === 'en_retard') where += ` AND f.statut IN ${EN_COURS} AND f.date_echeance < CURDATE()`;
  else if (req.query.statut) { where += ' AND f.statut = ?'; params.push(req.query.statut); }
  const [rows] = await pool.query(
    `SELECT f.id,f.numero,f.type,f.statut,f.total_ht,f.total_ttc,f.montant_paye,f.date_emission,f.date_echeance,f.client_id,f.devis_id,c.nom client_nom,
       (f.statut IN ${EN_COURS} AND f.date_echeance < CURDATE()) AS en_retard
     FROM factures f JOIN clients c ON c.id=f.client_id WHERE ${where} ORDER BY f.id DESC LIMIT 500`, params);
  res.json(rows.map((x) => ({ ...x, en_retard: !!x.en_retard })));
});

const creerSchema = z.object({
  devis_id: z.coerce.number().int().positive(),
  type: z.enum(['acompte', 'situation', 'solde']),
  pourcentage: z.coerce.number().gt(0).lte(100).optional(),
});
r.post('/', async (req, res) => {
  const p = creerSchema.safeParse(req.body);
  if (!p.success) throw httpError(400, 'Demande de facture invalide');
  const { devis_id, type } = p.data;
  const id = await transaction(pool, async (conn) => {
    const [[dv]] = await conn.query('SELECT id,statut,client_id,acompte_pct,numero FROM devis WHERE id=? FOR UPDATE', [devis_id]);
    if (!dv) throw httpError(404, 'Devis introuvable');
    if (dv.statut !== 'accepte') throw httpError(409, 'Le devis doit être accepté avant de facturer');
    const devis = await chargerDevis(devis_id, conn);
    const [existantes] = await conn.query("SELECT id,numero,type,statut,total_ht FROM factures WHERE devis_id=? AND type<>'avoir' AND statut<>'annulee'", [devis_id]);
    if (existantes.some((f) => f.statut === 'brouillon')) throw httpError(409, 'Une facture brouillon existe déjà pour ce devis : émettez-la ou supprimez-la d’abord');
    if (existantes.some((f) => f.type === 'solde')) throw httpError(409, 'Ce devis est déjà soldé');
    const facturé = r2(existantes.reduce((s, f) => s + Number(f.total_ht), 0));
    let lignes; let pct = null;
    if (type === 'solde') {
      const emises = [];
      for (const f of existantes) emises.push({ numero: f.numero, lignes: await lignesDe(conn, f.id) });
      lignes = lignesSolde(devis.lignes, devis.totaux, emises);
    } else {
      pct = p.data.pourcentage ?? (type === 'acompte' ? devis.acompte_pct : null);
      if (!pct) throw httpError(400, 'Indiquez le pourcentage à facturer');
      lignes = lignesPourcentage(devis.totaux, pct, type === 'acompte' ? `Acompte de ${pct} % — ${devis.titre}` : `Situation de travaux (${pct} % du marché) — ${devis.titre}`);
    }
    const t = totaux(lignes, 0);
    if (t.total_ttc < 0) throw httpError(409, 'Le montant est négatif : utilisez un avoir');
    if (type !== 'solde' && r2(facturé + t.total_ht) > r2(devis.totaux.total_ht) + 0.01) throw httpError(409, 'Le total facturé dépasserait le montant du devis');
    const [x] = await conn.query(
      `INSERT INTO factures (numero,client_id,devis_id,type,date_emission,date_echeance,total_ht,total_ttc,statut,pourcentage,periode_travaux)
       VALUES (NULL,?,?,?,CURDATE(),CURDATE(),?,?,'brouillon',?,?)`,
      [dv.client_id, devis_id, type, t.total_ht, t.total_ttc, pct, devis.adresse_chantier || null]);
    await enregistrerLignes(conn, x.insertId, lignes);
    return x.insertId;
  });
  res.status(201).json({ id });
});

async function charger(id, conn = pool) {
  const [[f]] = await conn.query('SELECT * FROM factures WHERE id=?', [id]);
  if (!f) throw httpError(404, 'Facture introuvable');
  const lignes = await lignesDe(conn, id);
  const [[client]] = await conn.query('SELECT * FROM clients WHERE id=?', [f.client_id]);
  const [paiements] = await conn.query('SELECT id,montant,date_paiement,mode FROM paiements WHERE facture_id=? ORDER BY date_paiement,id', [id]);
  let devis = null;
  if (f.devis_id) [[devis]] = await conn.query('SELECT id,numero,titre,adresse_chantier FROM devis WHERE id=?', [f.devis_id]);
  let historique = [];
  if (f.devis_id) [historique] = await conn.query("SELECT numero,type,pourcentage,total_ttc,statut FROM factures WHERE devis_id=? AND type<>'avoir' AND statut<>'annulee' AND numero IS NOT NULL ORDER BY id", [f.devis_id]);
  let devisTot = null;
  if (f.devis_id) { const [[x]] = await conn.query('SELECT total_ttc FROM devis WHERE id=?', [f.devis_id]); devisTot = x?.total_ttc ?? null; }
  const en_retard = ['envoyee', 'partiellement_payee'].includes(f.statut) && new Date(f.date_echeance) < new Date(new Date().toDateString());
  return { ...f, historique, devis_total_ttc: devisTot, lignes, client, paiements, devis, totaux: totaux(lignes, 0), reste: r2(f.total_ttc - f.montant_paye), en_retard };
}
r.get('/:id', async (req, res) => res.json({ ...(await charger(req.params.id)), entreprise: await lireParametres() }));

r.post('/:id/emettre', async (req, res) => {
  const params = await lireParametres();
  const jours = Math.max(0, parseInt(params.delai_paiement_jours, 10) || 30);
  await transaction(pool, async (conn) => {
    const [[f]] = await conn.query('SELECT statut FROM factures WHERE id=? FOR UPDATE', [req.params.id]);
    if (!f) throw httpError(404, 'Facture introuvable');
    if (f.statut !== 'brouillon') throw httpError(409, 'Cette facture est déjà émise');
    const numero = await prochainNumero(conn, 'F');
    await conn.query("UPDATE factures SET numero=?,statut='envoyee',date_emission=CURDATE(),date_echeance=DATE_ADD(CURDATE(),INTERVAL ? DAY) WHERE id=?", [numero, jours, req.params.id]);
  });
  res.json({ ok: true });
});

r.delete('/:id', async (req, res) => {
  const [[f]] = await pool.query('SELECT statut FROM factures WHERE id=?', [req.params.id]);
  if (!f) throw httpError(404, 'Facture introuvable');
  if (f.statut !== 'brouillon') throw httpError(409, 'Une facture émise ne peut pas être supprimée : créez un avoir');
  await pool.query('DELETE FROM factures WHERE id=?', [req.params.id]);
  res.json({ ok: true });
});

const payeSchema = z.object({
  montant: z.coerce.number().gt(0), date_paiement: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  mode: z.enum(['virement', 'cheque', 'carte', 'especes']).default('virement'),
});
async function recalculer(conn, id) {
  const [[s]] = await conn.query('SELECT COALESCE(SUM(montant),0) s FROM paiements WHERE facture_id=?', [id]);
  const [[f]] = await conn.query('SELECT total_ttc FROM factures WHERE id=?', [id]);
  const paye = r2(s.s);
  const statut = paye >= Number(f.total_ttc) - 0.005 ? 'payee' : paye > 0 ? 'partiellement_payee' : 'envoyee';
  await conn.query('UPDATE factures SET montant_paye=?,statut=? WHERE id=?', [paye, statut, id]);
}
r.post('/:id/paiements', async (req, res) => {
  const p = payeSchema.safeParse(req.body);
  if (!p.success) throw httpError(400, 'Paiement invalide');
  await transaction(pool, async (conn) => {
    const [[f]] = await conn.query('SELECT statut,total_ttc,montant_paye FROM factures WHERE id=? FOR UPDATE', [req.params.id]);
    if (!f) throw httpError(404, 'Facture introuvable');
    if (!['envoyee', 'partiellement_payee'].includes(f.statut)) throw httpError(409, 'Cette facture n’accepte pas de paiement');
    if (r2(p.data.montant) > r2(f.total_ttc - f.montant_paye) + 0.005) throw httpError(409, 'Le paiement dépasse le reste à payer');
    await conn.query('INSERT INTO paiements (facture_id,montant,date_paiement,mode) VALUES (?,?,COALESCE(?,CURDATE()),?)', [req.params.id, p.data.montant, p.data.date_paiement || null, p.data.mode]);
    await recalculer(conn, req.params.id);
  });
  res.status(201).json({ ok: true });
});
r.delete('/:id/paiements/:pid', async (req, res) => {
  await transaction(pool, async (conn) => {
    const [x] = await conn.query('DELETE FROM paiements WHERE id=? AND facture_id=?', [req.params.pid, req.params.id]);
    if (!x.affectedRows) throw httpError(404, 'Paiement introuvable');
    await recalculer(conn, req.params.id);
  });
  res.json({ ok: true });
});

r.post('/:id/relance', async (req, res) => {
  const [x] = await pool.query(`UPDATE factures SET derniere_relance=CURDATE() WHERE id=? AND statut IN ${EN_COURS}`, [req.params.id]);
  if (!x.affectedRows) throw httpError(409, 'Aucune relance possible pour cette facture');
  res.json({ ok: true });
});

r.post('/:id/avoir', async (req, res) => {
  const id = await transaction(pool, async (conn) => {
    const [[f]] = await conn.query('SELECT * FROM factures WHERE id=? FOR UPDATE', [req.params.id]);
    if (!f) throw httpError(404, 'Facture introuvable');
    if (f.type === 'avoir' || !f.numero || f.statut === 'brouillon' || f.statut === 'annulee') throw httpError(409, 'Un avoir ne peut pas être créé pour cette facture');
    if (Number(f.montant_paye) > 0) throw httpError(409, 'Des paiements sont enregistrés : supprimez-les ou remboursez avant de créer l’avoir');
    const lignes = (await lignesDe(conn, f.id)).map((l) => ({ ...l, prix_unitaire_ht: -l.prix_unitaire_ht }));
    const t = totaux(lignes, 0);
    const numero = await prochainNumero(conn, 'A');
    const [x] = await conn.query(
      `INSERT INTO factures (numero,client_id,devis_id,type,date_emission,date_echeance,total_ht,total_ttc,statut,facture_origine_id,notes)
       VALUES (?,?,?,'avoir',CURDATE(),CURDATE(),?,?,'payee',?,?)`,
      [numero, f.client_id, f.devis_id, t.total_ht, t.total_ttc, f.id, `Avoir annulant la facture ${f.numero}`]);
    await enregistrerLignes(conn, x.insertId, lignes);
    await conn.query("UPDATE factures SET statut='annulee' WHERE id=?", [f.id]);
    return x.insertId;
  });
  res.status(201).json({ id });
});
export default r;
