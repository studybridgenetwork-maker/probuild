export const CONTRATS = { cdi: 'CDI', cdd: 'CDD', interim: 'Intérim', alternance: 'Alternance', stage: 'Stage' };
export const STATUTS_CAND = { nouvelle: 'Nouvelle', vue: 'Vue', entretien: 'Entretien', retenue: 'Retenue', refusee: 'Refusée' };
export const lignes = (t) => (t || '').split('\n').map((s) => s.trim()).filter(Boolean);
