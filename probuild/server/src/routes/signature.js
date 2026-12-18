// Signature électronique d'un devis par le client, via un lien privé (sans compte).
import { Router } from 'express';
import crypto from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { pool } from '../db.js';
import { totaux } from '../lib/calc.js';
import { transaction, httpError } from '../lib/numero.js';
import { lireParametres } from './parametres.js';

const r = Router();
const lire = rateLimit({ windowMs: 60 * 60 * 1000, max: 300 });
const ecrire = rateLimit({ windowMs: 60 * 60 * 1000, max: 20, message: { error: 'Trop de tentatives, réessayez plus tard.' } });
const PUB = ['raison_sociale', 'forme_juridique', 'capital', 'siret', 'rcs', 'tva_intracom', 'adresse', 'telephone', 'email', 'assurance', 'mediateur', 'conditions_devis', 'mention_tva'];

const empreinte = (d, lignes) => crypto.createHash('sha256').update(JSON.stringify({
  numero: d.numero, client_id: d.client_id, titre: d.titre, remise_pct: Number(d.remise_pct), total_ttc: Number(d.total_ttc),
  lignes: lignes.map((l) => [l.lot, l.designation, Number(l.quantite), l.unite, Number(l.prix_unitaire_ht), Number(l.tva_taux)]),
})).digest('hex');

async function trouver(token, conn = pool, verrou = '') {
  if (!/^[a-f0-9]{48}$/.test(String(token))) throw httpError(404, 'Lien invalide');
  const [[d]] = await conn.query(`SELECT * FROM devis WHERE signature_token=? ${verrou}`, [token]);
  if (!d) throw httpError(404, 'Lien invalide ou expiré');
  return d;
}
const expire = (d) => d.date_emission && new Date(d.date_emission).getTime() + d.validite_jours * 86400000 + 86399000 < Date.now();

r.get('/:token', lire, async (req, res) => {
  const d = await trouver(req.params.token);
  const [lignes] = await pool.query('SELECT lot,designation,quantite,unite,prix_unitaire_ht,tva_taux FROM devis_lignes WHERE devis_id=? ORDER BY position,id', [d.id]);
  const [[c]] = await pool.query('SELECT nom,adresse,email,telephone FROM clients WHERE id=?', [d.client_id]);
  const p = await lireParametres();
  const date_validite = d.date_emission ? new Date(new Date(d.date_emission).getTime() + d.validite_jours * 86400000) : null;
  res.json({
    numero: d.numero, titre: d.titre, statut: d.statut, date_emission: d.date_emission, date_validite, validite_jours: d.validite_jours,
    adresse_chantier: d.adresse_chantier, acompte_pct: d.acompte_pct, remise_pct: d.remise_pct, notes: d.notes, conditions: d.conditions,
    signe_le: d.signe_le, signature_nom: d.signature_nom, signature_img: d.signature_img, expire: d.statut === 'envoye' && expire(d),
    client: c, lignes, totaux: totaux(lignes, d.remise_pct), entreprise: Object.fromEntries(PUB.map((k) => [k, p[k]])),
  });
});

const signSchema = z.object({
  nom: z.string().trim().min(3).max(160),
  accord: z.literal(true),
  image: z.string().regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/).max(400000),
});
r.post('/:token/signer', ecrire, async (req, res) => {
  const p = signSchema.safeParse(req.body);
  if (!p.success) throw httpError(400, 'Indiquez votre nom, dessinez votre signature et cochez la case d’accord');
  await transaction(pool, async (conn) => {
    const d = await trouver(req.params.token, conn, 'FOR UPDATE');
    if (d.statut === 'accepte') throw httpError(409, 'Ce devis a déjà été signé');
    if (d.statut !== 'envoye') throw httpError(409, 'Ce devis n’est plus disponible à la signature');
    if (expire(d)) throw httpError(409, 'La durée de validité de ce devis est dépassée. Contactez l’entreprise.');
    const [lignes] = await conn.query('SELECT lot,designation,quantite,unite,prix_unitaire_ht,tva_taux FROM devis_lignes WHERE devis_id=? ORDER BY position,id', [d.id]);
    await conn.query("UPDATE devis SET statut='accepte', signe_le=NOW(), signature_nom=?, signature_ip=?, signature_hash=?, signature_img=? WHERE id=?",
      [p.data.nom, String(req.ip || '').slice(0, 64), empreinte(d, lignes), p.data.image, d.id]);
  });
  res.json({ ok: true });
});

r.post('/:token/refuser', ecrire, async (req, res) => {
  await transaction(pool, async (conn) => {
    const d = await trouver(req.params.token, conn, 'FOR UPDATE');
    if (d.statut !== 'envoye') throw httpError(409, 'Ce devis n’est plus disponible');
    await conn.query("UPDATE devis SET statut='refuse' WHERE id=?", [d.id]);
  });
  res.json({ ok: true });
});
export default r;
