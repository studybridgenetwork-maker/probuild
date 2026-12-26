export const STATUTS = { a_planifier: 'À planifier', en_cours: 'En cours', attente_materiel: 'En attente de matériel', termine: 'Terminé' };
export const CATEGORIES = { materiaux: 'Matériaux', main_oeuvre: "Main-d'œuvre", location: 'Location', autre: 'Autre' };
export const GRAVITES = { faible: 'Faible', moyenne: 'Moyenne', grave: 'Grave' };
export const ROLES = { admin: 'Administrateur', administratif: 'Administratif', chef_chantier: 'Chef de chantier', employe: 'Employé' };

export const fmtDate = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString('fr-FR') : '—');
export const aujourdhui = () => new Date().toISOString().slice(0, 10);
