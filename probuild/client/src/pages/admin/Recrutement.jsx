import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Download, Eye, EyeOff } from 'lucide-react';
import { api, download } from '../../lib/api.js';
import { CONTRATS, STATUTS_CAND } from '../../lib/labels.js';

const VIDE = { titre: '', type_contrat: 'cdi', lieu: 'Paris et Île-de-France', resume: '', missions: '', profil: '', avantages: '', salaire: '', publie: true };
const fmt = (d) => new Date(d).toLocaleDateString('fr-FR');

export default function Recrutement() {
  const [tab, setTab] = useState('candidatures');
  const [offres, setOffres] = useState([]);
  const [cands, setCands] = useState([]);
  const [filtre, setFiltre] = useState('');
  const [edit, setEdit] = useState(null);
  const [err, setErr] = useState('');

  const load = () => Promise.all([api('/recrutement/admin/offres'), api('/recrutement/admin/candidatures')])
    .then(([o, c]) => { setOffres(o); setCands(c); }).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault(); setErr('');
    try {
      const body = { ...edit }; delete body.id; delete body.nb_candidatures; delete body.created_at; body.publie = !!body.publie;
      await api(edit.id ? `/recrutement/admin/offres/${edit.id}` : '/recrutement/admin/offres', { method: edit.id ? 'PUT' : 'POST', body });
      setEdit(null); load();
    } catch (e2) { setErr(e2.message); }
  };
  const togglePublie = async (o) => { await api(`/recrutement/admin/offres/${o.id}`, { method: 'PUT', body: { ...o, publie: !o.publie, nb_candidatures: undefined, created_at: undefined, id: undefined } }); load(); };
  const delOffre = async (o) => { if (confirm(`Supprimer l'offre « ${o.titre} » ? Les candidatures reçues sont conservées.`)) { await api(`/recrutement/admin/offres/${o.id}`, { method: 'DELETE' }); load(); } };
  const setStatut = async (c, statut) => { await api(`/recrutement/admin/candidatures/${c.id}/statut`, { method: 'PATCH', body: { statut } }); load(); };
  const delCand = async (c) => { if (confirm(`Supprimer définitivement la candidature de ${c.nom} (et son CV) ?`)) { await api(`/recrutement/admin/candidatures/${c.id}`, { method: 'DELETE' }); load(); } };
  const dlCv = (c) => download(`/recrutement/admin/candidatures/${c.id}/cv`, c.cv_nom || 'cv').catch((e) => setErr(e.message));

  const liste = cands.filter((c) => !filtre || String(c.offre_id ?? 'spont') === filtre);
  const nouvelles = cands.filter((c) => c.statut === 'nouvelle').length;
  const f = (k) => (e) => setEdit({ ...edit, [k]: e.target.value });

  return (
    <>
      <div className="head-row"><h1 className="h1a">Recrutement</h1>
        {tab === 'offres' && !edit && <button className="btn blue" onClick={() => setEdit({ ...VIDE })}><Plus size={15} /> Nouvelle offre</button>}</div>
      <div className="tabs">
        <button className={tab === 'candidatures' ? 'on' : ''} onClick={() => setTab('candidatures')}>Candidatures {nouvelles > 0 && <i>{nouvelles}</i>}</button>
        <button className={tab === 'offres' ? 'on' : ''} onClick={() => setTab('offres')}>Fiches de poste</button>
      </div>
      {err && <p className="error">{err}</p>}

      {tab === 'candidatures' && <div className="panel">
        <div className="filters"><select value={filtre} onChange={(e) => setFiltre(e.target.value)} style={{ width: 240 }}>
          <option value="">Toutes les offres</option><option value="spont">Candidatures spontanées</option>
          {offres.map((o) => <option key={o.id} value={o.id}>{o.titre}</option>)}</select></div>
        {liste.length ? <table><thead><tr><th>Candidat</th><th>Offre</th><th>Reçue le</th><th>Statut</th><th></th></tr></thead><tbody>
          {liste.map((c) => <tr key={c.id}>
            <td><b>{c.nom}</b><small className="sub">{c.email}{c.telephone && ` · ${c.telephone}`}</small>{c.message && <small className="sub msg">« {c.message} »</small>}</td>
            <td>{c.offre_titre || 'Spontanée'}</td><td>{fmt(c.created_at)}</td>
            <td><select className={`st-${c.statut}`} value={c.statut} onChange={(e) => setStatut(c, e.target.value)}>
              {Object.entries(STATUTS_CAND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
            <td className="acts">{c.has_cv ? <button title="Télécharger le CV" onClick={() => dlCv(c)}><Download size={15} /></button> : <small className="muted">Pas de CV</small>}
              <button title="Supprimer" onClick={() => delCand(c)}><Trash2 size={15} /></button></td>
          </tr>)}</tbody></table> : <p className="muted">Aucune candidature.</p>}
      </div>}

      {tab === 'offres' && (edit ? (
        <form className="panel" onSubmit={save}>
          <h3>{edit.id ? 'Modifier la fiche de poste' : 'Nouvelle fiche de poste'}</h3>
          <div className="form-grid">
            <label>Intitulé du poste<input required value={edit.titre} onChange={f('titre')} /></label>
            <label>Type de contrat<select value={edit.type_contrat} onChange={f('type_contrat')}>{Object.entries(CONTRATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label>Lieu<input required value={edit.lieu} onChange={f('lieu')} /></label>
            <label>Rémunération (facultatif)<input value={edit.salaire || ''} onChange={f('salaire')} placeholder="Selon expérience" /></label>
          </div>
          <label>Résumé (affiché sur la liste)<input required maxLength="300" value={edit.resume} onChange={f('resume')} /></label>
          <label>Missions (une ligne = une puce)<textarea required rows="5" value={edit.missions} onChange={f('missions')} /></label>
          <label>Profil recherché (une ligne = une puce)<textarea required rows="4" value={edit.profil} onChange={f('profil')} /></label>
          <label>Avantages (une ligne = une puce)<textarea rows="3" value={edit.avantages || ''} onChange={f('avantages')} /></label>
          <label className="check"><input type="checkbox" checked={!!edit.publie} onChange={(e) => setEdit({ ...edit, publie: e.target.checked })} /> Publiée sur le site</label>
          <div className="nav-btns"><button type="button" className="btn ghost" onClick={() => setEdit(null)}>Annuler</button><button className="btn blue">Enregistrer</button></div>
        </form>
      ) : <div className="panel">
        {offres.length ? <table><thead><tr><th>Poste</th><th>Contrat</th><th>Candidatures</th><th>Statut</th><th></th></tr></thead><tbody>
          {offres.map((o) => <tr key={o.id}><td><b>{o.titre}</b><small className="sub">{o.lieu}</small></td><td>{CONTRATS[o.type_contrat]}</td><td>{o.nb_candidatures}</td>
            <td><span className={`pill ${o.publie ? 'ok' : ''}`}>{o.publie ? 'Publiée' : 'Brouillon'}</span></td>
            <td className="acts"><button title={o.publie ? 'Dépublier' : 'Publier'} onClick={() => togglePublie(o)}>{o.publie ? <EyeOff size={15} /> : <Eye size={15} />}</button>
              <button title="Modifier" onClick={() => setEdit(o)}><Pencil size={15} /></button><button title="Supprimer" onClick={() => delOffre(o)}><Trash2 size={15} /></button></td></tr>)}
        </tbody></table> : <p className="muted">Aucune fiche de poste. Créez la première.</p>}
      </div>)}
    </>
  );
}
