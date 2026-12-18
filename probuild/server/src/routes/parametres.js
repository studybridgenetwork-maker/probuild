import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { httpError } from '../lib/numero.js';

export const DEFAUTS = {
  raison_sociale: 'PRO BUILD PARIS', forme_juridique: '', capital: '', siret: '951 321 314 00019', rcs: 'RCS Paris B 951 321 314', tva_intracom: 'FR78951321314',
  adresse: '366 ter rue de Vaugirard, 75015 Paris', telephone: '06 66 37 16 16', email: 'probuildparis15@gmail.com',
  directeur_publication: '', assurance: '', mediateur: '',
  hebergeur_nom: '', hebergeur_adresse: '', hebergeur_contact: '',
  iban: '', bic: '', mention_tva: '',
  delai_paiement_jours: '30', validite_devis_jours: '30', acompte_defaut_pct: '30',
  penalites_retard: 'Pénalités de retard : trois fois le taux d’intérêt légal. Indemnité forfaitaire pour frais de recouvrement : 40 €. Pas d’escompte pour paiement anticipé.',
  conditions_devis: 'Devis valable pour la durée indiquée. Les travaux démarrent après acceptation du devis signé et versement de l’acompte. Solde à la réception des travaux.',
  conservation_devis: '3 ans après le dernier contact', conservation_candidatures: '2 ans après le dernier contact',
};
const PUBLICS = ['raison_sociale', 'forme_juridique', 'capital', 'siret', 'rcs', 'tva_intracom', 'adresse', 'telephone', 'email',
  'directeur_publication', 'assurance', 'mediateur', 'hebergeur_nom', 'hebergeur_adresse', 'hebergeur_contact', 'conservation_devis', 'conservation_candidatures'];

export async function lireParametres() {
  const [rows] = await pool.query('SELECT cle, valeur FROM parametres');
  const out = { ...DEFAUTS };
  for (const { cle, valeur } of rows) if (cle in DEFAUTS && valeur !== null && valeur !== '') out[cle] = valeur;
  return out;
}

// Informations publiques (mentions légales, pied de page) : jamais d'IBAN.
export const publicRouter = Router();
publicRouter.get('/entreprise', async (_req, res) => {
  const p = await lireParametres();
  res.json(Object.fromEntries(PUBLICS.map((k) => [k, p[k]])));
});

const r = Router();
r.use(requireAuth, requireRole('administratif'));
r.get('/', async (_req, res) => res.json(await lireParametres()));
r.put('/', async (req, res) => {
  if (req.user.role !== 'admin') throw httpError(403, 'Seul l’administrateur peut modifier ces informations');
  const entries = Object.entries(req.body || {}).filter(([k]) => k in DEFAUTS);
  for (const [k, v] of entries) {
    const val = String(v ?? '').slice(0, 2000);
    await pool.query('INSERT INTO parametres (cle, valeur) VALUES (?, ?) ON DUPLICATE KEY UPDATE valeur = VALUES(valeur)', [k, val]);
  }
  res.json({ ok: true });
});
export default r;
