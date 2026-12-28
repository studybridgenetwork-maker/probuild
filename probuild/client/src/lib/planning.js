export const STATUTS_EMP = { cdi: 'CDI', cdd: 'CDD', interim: 'Intérim', sous_traitant: 'Sous-traitant' };
export const TYPES_AFF = { chantier: 'Chantier', conge: 'Congé', formation: 'Formation', absence: 'Absence' };
export const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

const p2 = (n) => String(n).padStart(2, '0');
// Dates en heure locale (évite le décalage d'un jour lié à toISOString)
export const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const ajouterJours = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; };
export const lundiDe = (d) => ajouterJours(d, -((d.getDay() + 6) % 7));
export const fmt = (s) => (s ? parse(s).toLocaleDateString('fr-FR') : '—');
export const court = (s) => { const d = parse(s); return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}`; };
