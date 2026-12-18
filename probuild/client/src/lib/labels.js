export const CONTRATS = { cdi: 'CDI', cdd: 'CDD', interim: 'Intérim', alternance: 'Alternance', stage: 'Stage' };
export const STATUTS_CAND = { nouvelle: 'Nouvelle', vue: 'Vue', entretien: 'Entretien', retenue: 'Retenue', refusee: 'Refusée' };
export const lignes = (t) => (t || '').split('\n').map((s) => s.trim()).filter(Boolean);
export const TRAVAUX = { renovation: 'Rénovation complète', salle_de_bain: 'Salle de bain', cuisine: 'Cuisine', extension: 'Extension', maconnerie: 'Maçonnerie', toiture: 'Toiture' };
export const STATUTS_DEM = { nouvelle: 'Nouvelle', contactee: 'Contactée', visite: 'Visite prévue', devis_envoye: 'Devis en cours', gagnee: 'Gagnée', perdue: 'Perdue' };
