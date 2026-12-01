import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const r = Router();
r.use(requireAuth, requireRole('administratif'));

r.get('/', async (_req, res) => {
  const rows = async (sql) => (await pool.query(sql))[0];
  const one = async (sql) => (await rows(sql))[0];
  const ca = await one(`SELECT COALESCE(SUM(total_ht),0) v FROM factures WHERE statut<>'annulee' AND type<>'avoir' AND YEAR(date_emission)=YEAR(CURDATE()) AND MONTH(date_emission)=MONTH(CURDATE())`);
  const enc = await one(`SELECT COALESCE(SUM(montant),0) v FROM paiements WHERE YEAR(date_paiement)=YEAR(CURDATE()) AND MONTH(date_paiement)=MONTH(CURDATE())`);
  const imp = await one(`SELECT COALESCE(SUM(total_ttc-montant_paye),0) v, COALESCE(SUM(date_echeance<CURDATE()),0) retard FROM factures WHERE statut IN ('envoyee','partiellement_payee')`);
  const dev = await one(`SELECT COUNT(*) n, COALESCE(SUM(total_ttc),0) v FROM devis WHERE statut='envoye'`);
  const dem = await one(`SELECT COUNT(*) n FROM demandes WHERE statut='nouvelle'`);
  const mensuel = await rows(`SELECT DATE_FORMAT(date_emission,'%Y-%m') mois, SUM(total_ht) total FROM factures WHERE statut<>'annulee' AND type<>'avoir' AND date_emission>=DATE_SUB(CURDATE(), INTERVAL 11 MONTH) GROUP BY mois ORDER BY mois`);
  const chantiers = await rows(`SELECT id, nom, statut, avancement_pct, date_fin_prevue, budget_ht FROM chantiers WHERE statut IN ('en_cours','attente_materiel') ORDER BY date_fin_prevue LIMIT 8`);
  const stockBas = await rows(`SELECT nom, stock, seuil_alerte FROM materiaux WHERE stock <= seuil_alerte LIMIT 5`);
  const impayes = await rows(`SELECT numero, total_ttc-montant_paye reste, DATEDIFF(CURDATE(), date_echeance) jours_retard FROM factures WHERE statut IN ('envoyee','partiellement_payee') AND date_echeance<CURDATE() ORDER BY date_echeance LIMIT 5`);
  res.json({
    ca_mois: ca.v, encaisse_mois: enc.v, impayes: imp.v, factures_retard: Number(imp.retard),
    devis_attente: { n: dev.n, total: dev.v }, demandes_nouvelles: dem.n, mensuel, chantiers, stockBas, impayes_liste: impayes,
  });
});
export default r;
