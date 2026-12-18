// ─────────────────────────────────────────────────────────────
//  INFORMATIONS LÉGALES DE L'ENTREPRISE — À COMPLÉTER UNE SEULE FOIS
//  Toutes les pages (mentions légales, confidentialité, pied de page)
//  lisent ce fichier. Un champ vide s'affiche en jaune « [à compléter] ».
//  Ces informations viennent du patron (Kbis, assurance, contrat d'hébergement).
// ─────────────────────────────────────────────────────────────
export const ENTREPRISE = {
  nom: 'Paris Pro Build',
  raisonSociale: 'PRO BUILD PARIS',        // ex. « PARIS PRO BUILD » (nom exact sur le Kbis)
  formeJuridique: '',       // ex. SAS, SARL, EURL, entreprise individuelle
  capital: '',              // ex. « 10 000 € » (laisser vide si entreprise individuelle)
  siret: '951 321 314 00019',                // 14 chiffres
  rcs: 'RCS Paris B 951 321 314',                  // ex. « RCS Paris B 123 456 789 » ou répertoire des métiers
  tva: 'FR78951321314',                  // numéro de TVA intracommunautaire
  adresse: '366 ter rue de Vaugirard, 75015 Paris',              // adresse du siège social
  telephone: '06 66 37 16 16',
  email: 'probuildparis15@gmail.com',
  directeurPublication: '', // nom et prénom du représentant légal
  assurance: '',            // assureur et n° de contrat de la garantie décennale / RC pro
  mediateur: '',            // nom et coordonnées du médiateur de la consommation
  hebergeur: { nom: '', adresse: '366 ter rue de Vaugirard, 75015 Paris', contact: '' }, // à remplir au choix de l'hébergeur
  // Durées de conservation proposées : à faire valider par le patron
  conservationDevis: '3 ans après le dernier contact',
  conservationCandidatures: '2 ans après le dernier contact',
};

export const vide = (x) => !x || !String(x).trim();

// Lit les informations saisies dans Gestion → Paramètres (ou, à défaut, les valeurs ci-dessus).
import { useEffect, useState } from 'react';
const depuisApi = (p) => ({
  ...ENTREPRISE,
  raisonSociale: p.raison_sociale || ENTREPRISE.raisonSociale, formeJuridique: p.forme_juridique || ENTREPRISE.formeJuridique,
  capital: p.capital || ENTREPRISE.capital, siret: p.siret || ENTREPRISE.siret, rcs: p.rcs || ENTREPRISE.rcs, tva: p.tva_intracom || ENTREPRISE.tva,
  adresse: p.adresse || ENTREPRISE.adresse, telephone: p.telephone || ENTREPRISE.telephone, email: p.email || ENTREPRISE.email,
  directeurPublication: p.directeur_publication || ENTREPRISE.directeurPublication, assurance: p.assurance || ENTREPRISE.assurance, mediateur: p.mediateur || ENTREPRISE.mediateur,
  hebergeur: { nom: p.hebergeur_nom || '', adresse: p.hebergeur_adresse || '', contact: p.hebergeur_contact || '' },
  conservationDevis: p.conservation_devis || ENTREPRISE.conservationDevis, conservationCandidatures: p.conservation_candidatures || ENTREPRISE.conservationCandidatures,
});
let cache = null;
export function useEntreprise() {
  const [e, setE] = useState(cache || ENTREPRISE);
  useEffect(() => {
    if (cache) return;
    fetch('/api/entreprise').then((r) => (r.ok ? r.json() : null)).then((p) => { if (p) { cache = depuisApi(p); setE(cache); } }).catch(() => {});
  }, []);
  return e;
}
