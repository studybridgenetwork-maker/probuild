import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useAuth } from '../../lib/auth.jsx';
import { STATUTS_EMP, iso, ajouterJours, fmt } from '../../lib/planning.js';
import '../../chantiers.css';
import '../../planning.css';

const VIDE = { nom: '', poste: '', statut: '', equipe: '', telephone: '', user_id: '', actif: 1 };

function Habilitations({ emp }) {
  const [liste, setListe] = useState([]);
  const [f, setF] = useState({ libelle: '', date_expiration: '' });
  const [err, setErr] = useState('');
  const load = useCallback(() => api(`/employes/${emp.id}/habilitations`).then(setListe).catch((e) => setErr(e.message)), [emp.id]);
  useEffect(() => { load(); }, [load]);
  const aujourdhui = iso(new Date());
  const bientot = iso(ajouterJours(new Date(), 60));
  const add = async (e) => {
    e.preventDefault(); setErr('');
    try { await api(`/employes/${emp.id}/habilitations`, { method: 'POST', body: f }); setF({ libelle: '', date_expiration: '' }); load(); } catch (e2) { setErr(e2.message); }
  };
  const del = async (h) => {
    try { await api(`/employes/${emp.id}/habilitations/${h.id}`, { method: 'DELETE' }); load(); } catch (e2) { setErr(e2.message); }
  };
  return (
    <div style={{ marginTop: 18 }}>
      <h3>Habilitations et formations</h3>
      {err && <p className="error">{err}</p>}
      {liste.length === 0 && <p className="muted">Aucune habilitation enregistrée.</p>}
      {liste.map((h) => {
        const classe = !h.date_expiration ? 'resolu' : h.date_expiration < aujourdhui ? 'grave' : h.date_expiration < bientot ? 'moyenne' : 'resolu';
        return (
          <div className="ch-item" key={h.id}>
            <div className="ch-meta">
              <b style={{ color: '#0b1f3a' }}>{h.libelle}</b>
              <span className={`ch-badge ${classe}`}>{h.date_expiration ? `Expire le ${fmt(h.date_expiration)}` : 'Sans expiration'}</span>
              <button type="button" className="btn ghost" onClick={() => del(h)} title="Supprimer"><Trash2 size={13} /></button>
            </div>
          </div>
        );
      })}
      <div className="form-grid" style={{ marginTop: 10 }}>
        <label>Habilitation<input value={f.libelle} onChange={(e) => setF({ ...f, libelle: e.target.value })} placeholder="CACES R489, SST, travail en hauteur…" /></label>
        <label>Date d’expiration<input type="date" value={f.date_expiration} onChange={(e) => setF({ ...f, date_expiration: e.target.value })} /></label>
      </div>
      <button type="button" className="btn ghost" style={{ marginTop: 8 }} onClick={add} disabled={f.libelle.trim().length < 2}>Ajouter</button>
    </div>
  );
}

export default function Employes() {
  const { user } = useAuth();
  const peutEditer = user?.role === 'admin' || user?.role === 'administratif';
  const [liste, setListe] = useState([]);
  const [comptes, setComptes] = useState([]);
  const [tous, setTous] = useState(false);
  const [edit, setEdit] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => api(`/employes?tous=${tous ? 1 : 0}`).then(setListe).catch((e) => setErr(e.message)), [tous]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (peutEditer) api('/employes/utilisateurs').then(setComptes).catch(() => {}); }, [peutEditer]);

  const f = (k) => (e) => setEdit({ ...edit, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault(); setErr('');
    try {
      const body = { nom: edit.nom, poste: edit.poste || '', statut: edit.statut || '', equipe: edit.equipe || '', telephone: edit.telephone || '', user_id: edit.user_id || '', actif: edit.actif ? 1 : 0 };
      await api(edit.id ? `/employes/${edit.id}` : '/employes', { method: edit.id ? 'PUT' : 'POST', body });
      setEdit(null); load();
    } catch (e2) { setErr(e2.message); }
  };
  const del = async () => {
    if (!confirm(`Supprimer l’employé « ${edit.nom} » ?`)) return;
    try { await api(`/employes/${edit.id}`, { method: 'DELETE' }); setEdit(null); load(); } catch (e2) { setErr(e2.message); }
  };

  return (
    <>
      <div className="head-row">
        <h1 className="h1a">Employés</h1>
        {peutEditer && !edit && <button className="btn blue" onClick={() => { setErr(''); setEdit({ ...VIDE }); }}><Plus size={15} /> Nouvel employé</button>}
      </div>
      {err && <p className="error">{err}</p>}
      {edit ? (
        <form className="panel" onSubmit={save}>
          <h3>{edit.id ? 'Modifier l’employé' : 'Nouvel employé'}</h3>
          <div className="form-grid">
            <label>Nom et prénom<input required value={edit.nom} onChange={f('nom')} /></label>
            <label>Poste<input value={edit.poste || ''} onChange={f('poste')} placeholder="Maçon, électricien, chef d’équipe…" /></label>
            <label>Contrat
              <select value={edit.statut || ''} onChange={f('statut')}><option value="">— Non précisé —</option>{Object.entries(STATUTS_EMP).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </label>
            <label>Équipe<input value={edit.equipe || ''} onChange={f('equipe')} placeholder="Équipe A…" /></label>
            <label>Téléphone<input value={edit.telephone || ''} onChange={f('telephone')} /></label>
            <label>Compte de connexion lié
              <select value={edit.user_id || ''} onChange={f('user_id')}>
                <option value="">— Aucun —</option>
                {comptes.map((c) => <option key={c.id} value={c.id}>{c.nom} ({c.email})</option>)}
              </select>
            </label>
          </div>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10 }}>
            <input type="checkbox" checked={!!edit.actif} onChange={(e) => setEdit({ ...edit, actif: e.target.checked ? 1 : 0 })} /> Employé actif (apparaît dans le planning)
          </label>
          <div className="abar" style={{ marginTop: 14 }}>
            <button className="btn blue">Enregistrer</button>
            <button type="button" className="btn ghost" onClick={() => setEdit(null)}>Annuler</button>
            {edit.id && <button type="button" className="btn ghost" onClick={del}><Trash2 size={14} /> Supprimer</button>}
          </div>
          {edit.id && <Habilitations emp={edit} />}
        </form>
      ) : (
        <div className="panel">
          {peutEditer && (
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
              <input type="checkbox" checked={tous} onChange={(e) => setTous(e.target.checked)} /> Afficher aussi les employés inactifs
            </label>
          )}
          {liste.length === 0 ? <p className="muted">Aucun employé pour le moment.</p> : (
            <div className="ch-wrap">
              <table className="ch-table">
                <thead><tr><th>Nom</th><th>Contrat</th><th>Équipe</th><th>Téléphone</th><th>Statut</th>{peutEditer && <th />}</tr></thead>
                <tbody>
                  {liste.map((e) => (
                    <tr key={e.id}>
                      <td><b>{e.nom}</b><span className="ch-sub">{e.poste || ''}</span></td>
                      <td>{STATUTS_EMP[e.statut] || '—'}</td>
                      <td>{e.equipe || '—'}</td>
                      <td>{e.telephone || '—'}</td>
                      <td>
                        <span className={`ch-badge ${e.actif ? 'resolu' : ''}`}>{e.actif ? 'Actif' : 'Inactif'}</span>
                        {e.alertes > 0 && <span className="ch-badge moyenne" style={{ marginLeft: 6 }} title="Habilitations expirées ou qui expirent dans 60 jours">⚠ {e.alertes} habilitation{e.alertes > 1 ? 's' : ''}</span>}
                      </td>
                      {peutEditer && <td><button className="btn ghost" onClick={() => { setErr(''); setEdit({ ...e, user_id: e.user_id || '' }); }} title="Modifier"><Pencil size={14} /></button></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </>
  );
}
