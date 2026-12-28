import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { api, euro } from '../../lib/api.js';
import { useAuth } from '../../lib/auth.jsx';
import { fmt } from '../../lib/planning.js';
import { CATEGORIES, ETATS, CLASSE_ETAT, joursAvant, texteControle } from '../../lib/materiel.js';
import '../../chantiers.css';
import '../../planning.css';

const VIDE = { reference: '', nom: '', categorie: 'engin', etat: 'disponible', localisation: '', chantier_id: '', prochain_controle: '', valeur: '' };

export default function Materiel() {
  const { user } = useAuth();
  const gestion = user?.role === 'admin' || user?.role === 'administratif';
  const [liste, setListe] = useState([]);
  const [alertes, setAlertes] = useState([]);
  const [chantiers, setChantiers] = useState([]);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [etat, setEtat] = useState('');
  const [edit, setEdit] = useState(null);
  const [err, setErr] = useState('');

  const load = useCallback(() => {
    api(`/equipements?q=${encodeURIComponent(q)}&categorie=${cat}&etat=${etat}`).then(setListe).catch((e) => setErr(e.message));
    api('/equipements/alertes').then(setAlertes).catch(() => {});
  }, [q, cat, etat]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { api('/chantiers').then(setChantiers).catch(() => {}); }, []);

  const f = (k) => (e) => setEdit({ ...edit, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault(); setErr('');
    try {
      if (gestion) {
        const body = { reference: edit.reference || '', nom: edit.nom, categorie: edit.categorie, etat: edit.etat, localisation: edit.localisation || '', chantier_id: edit.chantier_id || '', prochain_controle: edit.prochain_controle || '', valeur: edit.valeur === null ? '' : edit.valeur };
        await api(edit.id ? `/equipements/${edit.id}` : '/equipements', { method: edit.id ? 'PUT' : 'POST', body });
      } else {
        await api(`/equipements/${edit.id}`, { method: 'PATCH', body: { etat: edit.etat, localisation: edit.localisation || '', chantier_id: edit.chantier_id || '' } });
      }
      setEdit(null); load();
    } catch (e2) { setErr(e2.message); }
  };
  const del = async () => {
    if (!confirm(`Supprimer l’équipement « ${edit.nom} » ?`)) return;
    try { await api(`/equipements/${edit.id}`, { method: 'DELETE' }); setEdit(null); load(); } catch (e2) { setErr(e2.message); }
  };
  const ouvrir = (x) => { setErr(''); setEdit({ ...x, reference: x.reference || '', localisation: x.localisation || '', chantier_id: x.chantier_id || '', prochain_controle: x.prochain_controle || '', valeur: x.valeur ?? '' }); };

  return (
    <>
      <div className="head-row">
        <h1 className="h1a">Matériel &amp; engins</h1>
        {gestion && !edit && <button className="btn blue" onClick={() => { setErr(''); setEdit({ ...VIDE }); }}><Plus size={15} /> Nouvel équipement</button>}
      </div>
      {err && <p className="error">{err}</p>}

      {!edit && alertes.length > 0 && (
        <div className="pl-alerte">
          <b>⚠ Contrôles à prévoir (30 jours) :</b>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
            {alertes.map((a) => <li key={a.id}>{a.nom} <small>({a.reference})</small> : contrôle du {fmt(a.prochain_controle)}, {texteControle(a.jours)}</li>)}
          </ul>
        </div>
      )}

      {edit ? (
        <form className="panel" onSubmit={save}>
          <h3>{edit.id ? 'Modifier l’équipement' : 'Nouvel équipement'}</h3>
          {!gestion && <p className="muted">Vous pouvez modifier l’état, la localisation et l’affectation au chantier.</p>}
          <div className="form-grid">
            <label>Référence<input disabled={!gestion} value={edit.reference} onChange={f('reference')} placeholder="Automatique si vide" /></label>
            <label>Nom<input required disabled={!gestion} value={edit.nom} onChange={f('nom')} /></label>
            <label>Catégorie
              <select disabled={!gestion} value={edit.categorie} onChange={f('categorie')}>{Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </label>
            <label>État
              <select value={edit.etat} onChange={f('etat')}>{Object.entries(ETATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </label>
            <label>Localisation<input value={edit.localisation} onChange={f('localisation')} placeholder="Dépôt, camion, chantier…" /></label>
            <label>Chantier affecté
              <select value={edit.chantier_id} onChange={f('chantier_id')}>
                <option value="">— Aucun —</option>
                {chantiers.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
              </select>
            </label>
            <label>Prochain contrôle<input type="date" disabled={!gestion} value={edit.prochain_controle} onChange={f('prochain_controle')} /></label>
            {gestion && <label>Valeur (€)<input type="number" min="0" step="0.01" value={edit.valeur} onChange={f('valeur')} /></label>}
          </div>
          <div className="abar" style={{ marginTop: 14 }}>
            <button className="btn blue">Enregistrer</button>
            <button type="button" className="btn ghost" onClick={() => setEdit(null)}>Annuler</button>
            {gestion && edit.id && <button type="button" className="btn ghost" onClick={del}><Trash2 size={14} /> Supprimer</button>}
          </div>
        </form>
      ) : (
        <div className="panel">
          <div className="ch-row" style={{ marginBottom: 12 }}>
            <input placeholder="Rechercher (nom, référence, lieu)…" value={q} onChange={(e) => setQ(e.target.value)} style={{ minWidth: 230 }} />
            <select value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="">Toutes catégories</option>
              {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <select value={etat} onChange={(e) => setEtat(e.target.value)}>
              <option value="">Tous les états</option>
              {Object.entries(ETATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          {liste.length === 0 ? <p className="muted">Aucun équipement pour le moment.</p> : (
            <div className="ch-wrap">
              <table className="ch-table">
                <thead><tr><th>Référence</th><th>Équipement</th><th>Catégorie</th><th>État</th><th>Chantier</th><th>Prochain contrôle</th>{gestion && <th>Valeur</th>}<th /></tr></thead>
                <tbody>
                  {liste.map((x) => {
                    const j = x.prochain_controle ? joursAvant(x.prochain_controle) : null;
                    return (
                      <tr key={x.id}>
                        <td>{x.reference}</td>
                        <td><b>{x.nom}</b><span className="ch-sub">{x.localisation || ''}</span></td>
                        <td>{CATEGORIES[x.categorie]}</td>
                        <td><span className={`ch-badge ${CLASSE_ETAT[x.etat]}`}>{ETATS[x.etat]}</span></td>
                        <td>{x.chantier_id ? <Link to={`/gestion/chantiers/${x.chantier_id}`}>{x.chantier_nom}</Link> : '—'}</td>
                        <td>
                          {x.prochain_controle ? <>{fmt(x.prochain_controle)} {j <= 30 && <span className={`ch-badge ${j < 0 ? 'grave' : 'moyenne'}`}>{texteControle(j)}</span>}</> : '—'}
                        </td>
                        {gestion && <td>{x.valeur != null ? euro(x.valeur) : '—'}</td>}
                        <td><button className="btn ghost" onClick={() => ouvrir(x)} title="Modifier"><Pencil size={14} /></button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </>
  );
}
