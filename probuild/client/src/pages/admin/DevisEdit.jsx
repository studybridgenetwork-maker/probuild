import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api.js';
import { totaux } from '../../lib/calc.js';
import { eur, TAUX, taux } from '../../lib/doc.js';
import { TRAVAUX } from '../../lib/labels.js';

const LIGNE = { lot: 'Général', designation: '', quantite: 1, unite: 'u', prix_unitaire_ht: 0, tva_taux: 10 };

export default function DevisEdit() {
  const { id } = useParams(); const nav = useNavigate(); const [sp] = useSearchParams();
  const [dem, setDem] = useState(null); const [clients, setClients] = useState([]); const [ouvrages, setOuvrages] = useState([]); const [err, setErr] = useState('');
  const [d, setD] = useState({ client_id: sp.get('client') || '', titre: '', adresse_chantier: '', validite_jours: 30, acompte_pct: 30, remise_pct: 0, notes: '', conditions: '', lignes: [{ ...LIGNE }] });
  useEffect(() => {
    api('/clients').then(setClients); api('/ouvrages').then(setOuvrages).catch(() => {});
    if (!id && sp.get('demande')) api(`/demandes/${sp.get('demande')}`).then((x) => {
      setDem(x);
      setD((o) => ({ ...o, titre: `Travaux de ${(TRAVAUX[x.type_travaux] || x.type_travaux).toLowerCase()}`, adresse_chantier: x.code_postal ? `Code postal ${x.code_postal}` : '',
        lignes: [{ ...LIGNE, designation: `Travaux de ${(TRAVAUX[x.type_travaux] || x.type_travaux).toLowerCase()}`, quantite: x.surface_m2 || 1, unite: x.surface_m2 ? 'm²' : 'forfait', prix_unitaire_ht: 0 }] }));
    }).catch(() => {});
    if (id) api(`/devis/${id}`).then((x) => setD({ ...x, adresse_chantier: x.adresse_chantier || '', notes: x.notes || '', conditions: x.conditions || '' }));
    else api('/parametres').then((p) => setD((o) => ({ ...o, validite_jours: +p.validite_devis_jours || 30, acompte_pct: +p.acompte_defaut_pct || 0, conditions: p.conditions_devis }))).catch(() => {});
  }, [id]);
  const t = useMemo(() => totaux(d.lignes.map((l) => ({ ...l, quantite: +l.quantite || 0, prix_unitaire_ht: +l.prix_unitaire_ht || 0 })), +d.remise_pct || 0), [d]);
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value });
  const setL = (i, k, v) => setD({ ...d, lignes: d.lignes.map((l, j) => (j === i ? { ...l, [k]: v } : l)) });
  const addOuvrage = (e) => {
    const o = ouvrages.find((x) => String(x.id) === e.target.value); if (!o) return;
    setD({ ...d, lignes: [...d.lignes.filter((l) => l.designation), { lot: o.lot || 'Général', designation: o.designation, quantite: 1, unite: o.unite, prix_unitaire_ht: o.prix_unitaire_ht, tva_taux: +o.tva_taux }] }); e.target.value = '';
  };
  const save = async (e) => {
    e.preventDefault(); setErr('');
    try {
      const body = { demande_id: !id && sp.get('demande') ? sp.get('demande') : undefined, client_id: d.client_id, titre: d.titre, adresse_chantier: d.adresse_chantier, validite_jours: d.validite_jours, acompte_pct: d.acompte_pct, remise_pct: d.remise_pct, notes: d.notes, conditions: d.conditions,
        lignes: d.lignes.filter((l) => l.designation.trim()).map((l) => ({ lot: l.lot, designation: l.designation, quantite: l.quantite, unite: l.unite, prix_unitaire_ht: l.prix_unitaire_ht, tva_taux: l.tva_taux })) };
      const r = await api(id ? `/devis/${id}` : '/devis', { method: id ? 'PUT' : 'POST', body });
      nav(`/gestion/devis/${id || r.id}`);
    } catch (e2) { setErr(e2.message); }
  };
  return (
    <form onSubmit={save}>
      <div className="head-row"><h1 className="h1a">{id ? `Modifier le devis ${d.numero || ''}` : 'Nouveau devis'}</h1></div>
      {err && <p className="error">{err}</p>}
      {dem && <div className="panel" style={{ background: '#f6f8fc' }}><h3>Demande du client (non visible sur le devis)</h3>
        <p style={{ margin: 0 }}><b>{TRAVAUX[dem.type_travaux] || dem.type_travaux}</b>{dem.surface_m2 ? ` · ${dem.surface_m2} m²` : ''} · délai : {dem.delai || '—'} · budget : {dem.budget || '—'}{dem.estimation_min ? ` · estimation du site : ${eur(dem.estimation_min)} – ${eur(dem.estimation_max)} TTC` : ''}</p>
        {dem.message && <p style={{ margin: '6px 0 0' }}>« {dem.message} »</p>}</div>}
      <div className="panel">
        <div className="form-grid">
          <label>Client<select required value={d.client_id} onChange={set('client_id')}><option value="">— choisir —</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
            <small className="muted"><Link to="/gestion/clients">Créer un nouveau client</Link></small></label>
          <label>Objet du devis<input required minLength="2" value={d.titre} onChange={set('titre')} placeholder="ex. Rénovation salle de bain" /></label>
          <label>Adresse du chantier<input value={d.adresse_chantier} onChange={set('adresse_chantier')} /></label>
          <div className="mini"><label>Validité (jours)<input type="number" min="1" value={d.validite_jours} onChange={set('validite_jours')} /></label>
            <label>Acompte (%)<input type="number" min="0" max="100" value={d.acompte_pct} onChange={set('acompte_pct')} /></label>
            <label>Remise (%)<input type="number" min="0" max="100" step="0.5" value={d.remise_pct} onChange={set('remise_pct')} /></label></div>
        </div>
      </div>
      <div className="panel">
        <div className="abar"><h3 style={{ margin: 0 }}>Lignes</h3><span className="grow" />
          {ouvrages.length > 0 && <select onChange={addOuvrage} style={{ maxWidth: 260, margin: 0 }} defaultValue=""><option value="">+ Ajouter depuis la bibliothèque…</option>{ouvrages.map((o) => <option key={o.id} value={o.id}>{o.designation} — {eur(o.prix_unitaire_ht)}/{o.unite}</option>)}</select>}
          <button type="button" className="btn ghost" onClick={() => setD({ ...d, lignes: [...d.lignes, { ...LIGNE, lot: d.lignes.at(-1)?.lot || 'Général' }] })}><Plus size={14} /> Ligne</button></div>
        <table className="lignes"><thead><tr><th>Lot</th><th>Désignation</th><th>Qté</th><th>Unité</th><th>P.U. HT</th><th>TVA</th><th>Total HT</th><th></th></tr></thead><tbody>
          {d.lignes.map((l, i) => (
            <tr key={i}>
              <td><input value={l.lot} onChange={(e) => setL(i, 'lot', e.target.value)} style={{ width: 120 }} /></td>
              <td><input value={l.designation} onChange={(e) => setL(i, 'designation', e.target.value)} placeholder="Description de la prestation" /></td>
              <td><input className="n" type="number" step="0.01" min="0.01" value={l.quantite} onChange={(e) => setL(i, 'quantite', e.target.value)} /></td>
              <td><input className="u" value={l.unite} onChange={(e) => setL(i, 'unite', e.target.value)} /></td>
              <td><input className="p" type="number" step="0.01" value={l.prix_unitaire_ht} onChange={(e) => setL(i, 'prix_unitaire_ht', e.target.value)} /></td>
              <td><select className="t" value={l.tva_taux} onChange={(e) => setL(i, 'tva_taux', +e.target.value)}>{TAUX.map((x) => <option key={x} value={x}>{taux(x)}</option>)}</select></td>
              <td style={{ whiteSpace: 'nowrap' }}>{eur((+l.quantite || 0) * (+l.prix_unitaire_ht || 0))}</td>
              <td><button type="button" title="Retirer" onClick={() => setD({ ...d, lignes: d.lignes.length > 1 ? d.lignes.filter((_, j) => j !== i) : d.lignes })} style={{ background: 'none', border: 0, cursor: 'pointer' }}><Trash2 size={15} /></button></td>
            </tr>
          ))}
        </tbody></table>
        <div className="tot-box">
          {t.remise_ht > 0 && <><div><span>Sous-total HT</span><span>{eur(t.sous_total_ht)}</span></div><div><span>Remise</span><span>− {eur(t.remise_ht)}</span></div></>}
          <div><span>Total HT</span><span>{eur(t.total_ht)}</span></div>
          {t.par_taux.map((g) => <div key={g.taux}><span>TVA {taux(g.taux)}</span><span>{eur(g.tva)}</span></div>)}
          <div className="ttc"><span>Total TTC</span><span>{eur(t.total_ttc)}</span></div>
        </div>
      </div>
      <div className="panel">
        <label>Conditions (affichées sur le devis)<textarea rows="3" value={d.conditions} onChange={set('conditions')} /></label>
        <label>Remarques<textarea rows="2" value={d.notes} onChange={set('notes')} /></label>
      </div>
      <div className="abar"><button className="btn blue">Enregistrer le devis</button><button type="button" className="btn ghost" onClick={() => nav(id ? `/gestion/devis/${id}` : '/gestion/devis')}>Annuler</button></div>
    </form>
  );
}
