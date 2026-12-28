import { iso, parse } from './planning.js';

export const CATEGORIES = { engin: 'Engin', echafaudage: 'Échafaudage', outillage: 'Outillage', vehicule: 'Véhicule' };
export const ETATS = { disponible: 'Disponible', en_service: 'En service', maintenance: 'En maintenance' };
// Classes de badge (définies dans chantiers.css)
export const CLASSE_ETAT = { disponible: 'resolu', en_service: 'en_cours', maintenance: 'moyenne' };

// Nombre de jours avant une date (négatif si elle est dépassée)
export const joursAvant = (dateStr) => Math.round((parse(dateStr) - parse(iso(new Date()))) / 86400000);
export const texteControle = (j) => (j < 0 ? `en retard de ${-j} j` : j === 0 ? 'aujourd’hui' : `dans ${j} j`);
