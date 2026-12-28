export const TYPES_MVT = { entree: 'Entrée', sortie: 'Sortie', ajustement: 'Ajustement' };
// Classes de badge (définies dans chantiers.css)
export const CLASSE_MVT = { entree: 'resolu', sortie: 'moyenne', ajustement: 'en_cours' };
export const qte = (n, unite) => `${Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 2 })}${unite ? ` ${unite}` : ''}`;
