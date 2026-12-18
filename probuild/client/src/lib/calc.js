// Calculs de devis et de factures. Fonctions pures, testables.
export const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

// lignes : [{ quantite, prix_unitaire_ht, tva_taux }]  — remisePct : remise globale en %
export function totaux(lignes, remisePct = 0) {
  const groupes = new Map();
  for (const l of lignes) {
    const taux = Number(l.tva_taux);
    groupes.set(taux, r2((groupes.get(taux) || 0) + r2(Number(l.quantite) * Number(l.prix_unitaire_ht))));
  }
  const coef = 1 - Number(remisePct || 0) / 100;
  const par_taux = [...groupes.entries()].sort((a, b) => a[0] - b[0]).map(([taux, brut]) => {
    const base_ht = r2(brut * coef);
    return { taux, brut_ht: brut, base_ht, tva: r2((base_ht * taux) / 100) };
  });
  const sous_total_ht = r2(par_taux.reduce((s, g) => s + g.brut_ht, 0));
  const total_ht = r2(par_taux.reduce((s, g) => s + g.base_ht, 0));
  const total_tva = r2(par_taux.reduce((s, g) => s + g.tva, 0));
  return { par_taux, sous_total_ht, remise_ht: r2(sous_total_ht - total_ht), total_ht, total_tva, total_ttc: r2(total_ht + total_tva) };
}

// Lignes d'une facture d'acompte ou de situation : x % du marché, par taux de TVA.
export function lignesPourcentage(totauxDevis, pct, libelle) {
  return totauxDevis.par_taux
    .map((g) => ({ designation: `${libelle} (TVA ${String(g.taux).replace('.', ',')} %)`, quantite: 1, unite: 'forfait', prix_unitaire_ht: r2((g.base_ht * pct) / 100), tva_taux: g.taux }))
    .filter((l) => l.prix_unitaire_ht !== 0);
}

// Lignes de la facture de solde : le devis, la remise, puis la déduction des factures déjà émises.
export function lignesSolde(lignesDevis, totauxDevis, dejaFacturees) {
  const out = lignesDevis.map((l) => ({ designation: l.designation, quantite: l.quantite, unite: l.unite, prix_unitaire_ht: l.prix_unitaire_ht, tva_taux: l.tva_taux, lot: l.lot }));
  for (const g of totauxDevis.par_taux) {
    const remise = r2(g.brut_ht - g.base_ht);
    if (remise !== 0) out.push({ designation: `Remise commerciale (TVA ${String(g.taux).replace('.', ',')} %)`, quantite: 1, unite: 'forfait', prix_unitaire_ht: -remise, tva_taux: g.taux });
  }
  for (const f of dejaFacturees) {
    for (const l of f.lignes) out.push({ designation: `À déduire : ${l.designation} — facture ${f.numero}`, quantite: l.quantite, unite: l.unite, prix_unitaire_ht: -l.prix_unitaire_ht, tva_taux: l.tva_taux });
  }
  return out;
}
