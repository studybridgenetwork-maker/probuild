// Fourchettes INDICATIVES (€ TTC) — à faire valider/ajuster par le gérant.
// perM2 : [min, max] par m² ; forfait : [min, max] fixe pour les travaux non proportionnels à la surface.
const BAREME = {
  renovation:    { perM2: [900, 1500] },
  salle_de_bain: { forfait: [6000, 14000] },
  cuisine:       { forfait: [5000, 15000] },
  extension:     { perM2: [1800, 2800] },
  maconnerie:    { perM2: [250, 600] },
  toiture:       { perM2: [120, 300] },
};

export function estimer(type, surface) {
  const b = BAREME[type];
  if (!b) return { min: null, max: null };
  const round = (n) => Math.round(n / 100) * 100;
  if (b.forfait) return { min: b.forfait[0], max: b.forfait[1] };
  const s = Math.max(Number(surface) || 0, 1);
  return { min: round(b.perM2[0] * s), max: round(b.perM2[1] * s) };
}
export const TYPES_TRAVAUX = Object.keys(BAREME);
