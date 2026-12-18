// Données d'exemple pour tester l'outil (clients + devis).
//   node src/seedDemo.js              → ajoute 4 clients et 5 devis d'exemple
//   node src/seedDemo.js --supprimer  → retire tout ce qui est « [DEMO] » (et remet les compteurs à jour)
import 'dotenv/config';
import { pool } from './db.js';
import { totaux } from './lib/calc.js';
import { prochainNumero, transaction } from './lib/numero.js';

const [[u]] = await pool.query("SELECT id FROM users WHERE role='admin' AND actif=1 ORDER BY id LIMIT 1");

if (process.argv.includes('--supprimer')) {
  const [cl] = await pool.query("SELECT id FROM clients WHERE nom LIKE '[DEMO]%'");
  for (const { id } of cl) {
    await pool.query('DELETE FROM factures WHERE client_id=?', [id]);
    await pool.query('DELETE FROM devis WHERE client_id=?', [id]);
    await pool.query('DELETE FROM clients WHERE id=?', [id]);
  }
  // Remet la numérotation à la suite des vrais documents restants
  await pool.query('DELETE FROM compteurs');
  for (const [table, prefixe] of [['devis', 'D'], ['factures', 'F']]) {
    const [rows] = await pool.query(`SELECT numero FROM ${table} WHERE numero LIKE '${prefixe}-%'`);
    const max = {};
    for (const { numero } of rows) { const [, y, n] = numero.match(/^[A-Z]-(\d{4})-(\d+)$/) || []; if (y) max[y] = Math.max(max[y] || 0, +n); }
    for (const [y, n] of Object.entries(max)) await pool.query('INSERT INTO compteurs (cle, dernier) VALUES (?, ?)', [`${prefixe}-${y}`, n]);
  }
  const [av] = await pool.query("SELECT numero FROM factures WHERE numero LIKE 'A-%'");
  const mx = {}; for (const { numero } of av) { const [, y, n] = numero.match(/^A-(\d{4})-(\d+)$/) || []; if (y) mx[y] = Math.max(mx[y] || 0, +n); }
  for (const [y, n] of Object.entries(mx)) await pool.query('INSERT INTO compteurs (cle, dernier) VALUES (?, ?)', [`A-${y}`, n]);
  console.log('Données d’exemple supprimées.'); process.exit(0);
}

const clients = [
  ['[DEMO] M. et Mme Martin', 'martin@exemple.fr', '06 11 22 33 44', '12 rue des Lilas, 75020 Paris'],
  ['[DEMO] Boulangerie Dubois', 'contact@boulangerie-dubois.fr', '01 45 00 11 22', '8 avenue de la République, 75011 Paris'],
  ['[DEMO] Client Plan 46 (à compléter)', null, null, 'Duplex, lots 122 (RDC) et 141 (étage)'],
  ['[DEMO] Mme Benali', 'n.benali@exemple.fr', '07 55 66 77 88', '25 boulevard Voltaire, 75011 Paris'],
];
const ids = [];
for (const c of clients) ids.push((await pool.query('INSERT INTO clients (nom,email,telephone,adresse) VALUES (?,?,?,?)', c))[0].insertId);

const L = (lot, designation, quantite, unite, prix, tva = 10) => ({ lot, designation, quantite, unite, prix_unitaire_ht: prix, tva_taux: tva });
const devis = [
  { c: 0, titre: 'Rénovation salle de bain', chantier: '12 rue des Lilas, 75020 Paris', statut: 'envoye', remise: 0, lignes: [
    L('Démolition', 'Dépose sanitaires et faïence existants', 1, 'forfait', 650), L('Démolition', 'Évacuation des gravats', 1, 'forfait', 320),
    L('Plomberie', 'Fourniture et pose douche à l’italienne', 1, 'forfait', 2100), L('Plomberie', 'Meuble vasque et robinetterie', 1, 'u', 780),
    L('Carrelage', 'Carrelage sol et murs 60x60', 18, 'm²', 78), L('Électricité', 'Mise aux normes et points lumineux', 6, 'u', 95)] },
  { c: 1, titre: 'Aménagement boutique — peinture et sol', chantier: '8 avenue de la République, 75011 Paris', statut: 'accepte', remise: 5, lignes: [
    L('Peinture', 'Préparation et peinture murs et plafonds', 140, 'm²', 28), L('Sol', 'Fourniture et pose sol vinyle', 55, 'm²', 62), L('Menuiserie', 'Habillage comptoir sur mesure', 1, 'forfait', 1450, 20)] },
  { c: 2, titre: 'Aménagement duplex – Plan 46', chantier: 'Duplex, lots 122 (RDC) et 141 (étage)', statut: 'brouillon', remise: 0, acompte: 30,
    notes: 'Estimation non contractuelle établie à partir des plans et informations communiqués. Base et hypothèses : croquis et plan fournis ; hauteur sol fini à sol fini 2,50 m ; épaisseur de plancher annoncée 15 cm ; escalier bois fermé, quart tournant, le long du mur droit. Grenier commun exclu. Quantités et prix indicatifs, à confirmer après visite et métrés. Réserves : trémie et renforts sur provision, sous réserve d’étude structurelle et des autorisations requises. Non inclus : diagnostics amiante/plomb, désamiantage, traitement d’humidité, reprises lourdes de structure, déplacement de colonnes communes, modification de façade, honoraires de maîtrise d’œuvre, autorisations, raccordements extérieurs, chauffage/climatisation et imprévus cachés.',
    lignes: [
    L('01 – Installation et préparation', 'Protection des parties communes et du chantier', 1, 'forfait', 500), L('01 – Installation et préparation', 'Installation, approvisionnement, évacuation courante', 1, 'forfait', 500),
    L('02 – Structure, trémie et escalier', 'Création de trémie avec étaiement et renforts – provision', 1, 'forfait', 2500), L('02 – Structure, trémie et escalier', 'Escalier bois quart tournant, fermé, largeur cible 80 cm, fourniture et pose', 1, 'u', 3600), L('02 – Structure, trémie et escalier', 'Garde-corps et main courante, pose comprise', 1, 'forfait', 1200),
    L('03 – Cloisons et menuiseries intérieures', 'Isolation hydrofuge acoustique sur ossature avec isolant', 16, 'm²', 105), L('03 – Cloisons et menuiseries intérieures', 'Cloison double peaux hydrofuge acoustique sur ossature avec isolant', 5, 'm²', 115), L('03 – Cloisons et menuiseries intérieures', 'Blocs-portes intérieurs (WC RDC, SDB étage)', 2, 'u', 420), L('03 – Cloisons et menuiseries intérieures', 'Isolation en BA13 sur ossature avec isolant', 16, 'm²', 70), L('03 – Cloisons et menuiseries intérieures', 'Faux plafond avec isolation en BA13', 26, 'm²', 75), L('03 – Cloisons et menuiseries intérieures', 'Mise en place avec faux plafond à l’étage', 45, 'm²', 75), L('03 – Cloisons et menuiseries intérieures', 'Isolation des murs périphériques à l’étage', 16, 'm²', 70), L('03 – Cloisons et menuiseries intérieures', 'Cloison pour comble', 8, 'm²', 80), L('03 – Cloisons et menuiseries intérieures', 'Isolation pour salle de bains', 8.8, 'm²', 70), L('03 – Cloisons et menuiseries intérieures', 'Cloison pour salle de bains', 5.5, 'm²', 60),
    L('04 – Plomberie, sanitaires et ventilation', 'Création des alimentations et évacuations RDC/étage – provision', 1, 'forfait', 2200), L('04 – Plomberie, sanitaires et ventilation', 'WC indépendant RDC complet (cuvette, bâti/pose, lave-mains)', 1, 'ens.', 1680), L('04 – Plomberie, sanitaires et ventilation', 'Salle de bains (douche, baignoire et meuble vasque) + WC et lavabo – prestations regroupées', 1, 'ens.', 2550), L('04 – Plomberie, sanitaires et ventilation', 'Attentes lave-linge et évacuation', 1, 'ens.', 380), L('04 – Plomberie, sanitaires et ventilation', 'Ventilation pièces humides / raccordement adapté – provision', 1, 'forfait', 600),
    L('05 – Électricité et éclairage', 'Mise à niveau / extension des circuits et protections, prises, commandes, points lumineux, raccordements cuisine, éclairage et appareillage SDB', 1, 'forfait', 4000),
    L('06 – Cuisine', 'Cuisine complète : meubles, plan de travail, crédence, évier, mitigeur et électroménager – à définir avec le client', 1, 'ensemble', 1500),
    L('07 – Revêtements et finitions', 'Structure bois de renfort des poutres, isolation et pose d’un plancher en OSB', 25, 'm²', 70), L('07 – Revêtements et finitions', 'Pose sous-couche, parquet flottant et plinthes à l’étage', 25, 'm²', 55), L('07 – Revêtements et finitions', 'Mise à niveau du sol et pose d’une isolation acoustique', 31, 'm²', 55), L('07 – Revêtements et finitions', 'Étanchéité sous carrelage et faïence de salle de bains – sol carrelé SDB et WC, plinthes et joints', 12, 'm²', 75), L('07 – Revêtements et finitions', 'Préparation, bandes et joints, puis peinture murs / plafonds', 148, 'm²', 55), L('07 – Revêtements et finitions', 'Nettoyage final de chantier', 1, 'forfait', 300)] },
  { c: 3, titre: 'Rénovation cuisine', chantier: '25 boulevard Voltaire, 75011 Paris', statut: 'brouillon', remise: 0, lignes: [
    L('Maçonnerie', 'Ouverture de cloison avec IPN', 1, 'forfait', 3200), L('Plomberie', 'Déplacement arrivées et évacuations', 1, 'forfait', 900),
    L('Électricité', 'Création circuits plaque et four', 1, 'forfait', 1100), L('Carrelage', 'Pose carrelage sol', 14, 'm²', 70)] },
  { c: 0, titre: 'Peinture salon et chambres', chantier: '12 rue des Lilas, 75020 Paris', statut: 'refuse', remise: 0, lignes: [L('Peinture', 'Peinture murs et plafonds', 95, 'm²', 32)] },
];
for (const d of devis) {
  const t = totaux(d.lignes, d.remise);
  await transaction(pool, async (conn) => {
    const numero = await prochainNumero(conn, 'D');
    const [x] = await conn.query(
      `INSERT INTO devis (numero,client_id,titre,adresse_chantier,validite_jours,acompte_pct,remise_pct,notes,conditions,total_ht,total_tva,total_ttc,chef_projet_id,statut,date_emission,signe_le)
       VALUES (?,?,?,?,30,?,?,?,?,?,?,?,?,?,${d.statut === 'brouillon' ? 'NULL' : 'CURDATE()'},${d.statut === 'accepte' ? 'NOW()' : 'NULL'})`,
      [numero, ids[d.c], d.titre, d.chantier, d.acompte ?? 30, d.remise, d.notes || null, 'Devis valable 30 jours. Acompte de 30 % à la signature, solde à la réception des travaux.', t.total_ht, t.total_tva, t.total_ttc, u?.id ?? null, d.statut]);
    for (const [i, l] of d.lignes.entries())
      await conn.query('INSERT INTO devis_lignes (devis_id,position,lot,designation,quantite,unite,prix_unitaire_ht,tva_taux) VALUES (?,?,?,?,?,?,?,?)', [x.insertId, i, l.lot, l.designation, l.quantite, l.unite, l.prix_unitaire_ht, l.tva_taux]);
  });
}
console.log('4 clients et 5 devis d’exemple ajoutés (brouillon, envoyé, accepté, refusé). Pour les retirer : node src/seedDemo.js --supprimer');
process.exit(0);
