import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useAuth } from '../../lib/auth.jsx';
import '../../chantiers.css';

const VIDE = { nom: '', email: '', telephone: '' };

export default function Fournisseurs() {
  const { user } = useAuth();
  const gestion = user?.role === 'admin' || user?.role === 'administratif';
  const [liste, setListe] = useState([]);
  const [edit, setEdit] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => api('/fournisseurs').then(setListe).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);

  const f = (k) => (e) => setEdit({ ...edit, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault(); setErr('');
    try {
      const body = { nom: edit.nom, email: edit.email || '', telephone: edit.telephone || '' };
      await api(edit.id ? `/fournisseurs/${edit.id}` : '/fournisseurs', { method: edit.id ? 'PUT' : 'POST', body });
      setEdit(null); load();
    } catch (e2) { setErr(e2.message); }
  };
  const del = async () => {
    if (!confirm(`Supprimer le fournisseur « ${edit.nom} » ?`)) return;
    try { await api(`/fournisseurs/${edit.id}`, { method: 'DELETE' }); setEdit(null); load(); } catch (e2) { setErr(e2.message); }
  };

  return (
    <>
      <div className="head-row">
        <h1 className="h1a">Fournisseurs</h1>
        {gestion && !edit && <button className="btn blue" onClick={() => { setErr(''); setEdit({ ...VIDE }); }}><Plus size={15} /> Nouveau fournisseur</button>}
      </div>
      {err && <p className="error">{err}</p>}
      {edit ? (
        <form className="panel" onSubmit={save}>
          <h3>{edit.id ? 'Modifier le fournisseur' : 'Nouveau fournisseur'}</h3>
          <div className="form-grid">
            <label>Nom<input required value={edit.nom} onChange={f('nom')} /></label>
            <label>E-mail<input type="email" value={edit.email || ''} onChange={f('email')} /></label>
            <label>Téléphone<input value={edit.telephone || ''} onChange={f('telephone')} /></label>
          </div>
          <div className="abar" style={{ marginTop: 14 }}>
            <button className="btn blue">Enregistrer</button>
            <button type="button" className="btn ghost" onClick={() => setEdit(null)}>Annuler</button>
            {edit.id && <button type="button" className="btn ghost" onClick={del}><Trash2 size={14} /> Supprimer</button>}
          </div>
        </form>
      ) : (
        <div className="panel">
          {liste.length === 0 ? <p className="muted">Aucun fournisseur pour le moment.</p> : (
            <div className="ch-wrap">
              <table className="ch-table">
                <thead><tr><th>Fournisseur</th><th>E-mail</th><th>Téléphone</th><th>Matériaux</th>{gestion && <th />}</tr></thead>
                <tbody>
                  {liste.map((x) => (
                    <tr key={x.id}>
                      <td><b>{x.nom}</b></td>
                      <td>{x.email ? <a href={`mailto:${x.email}`}>{x.email}</a> : '—'}</td>
                      <td>{x.telephone || '—'}</td>
                      <td>{x.nb_materiaux}</td>
                      {gestion && <td><button className="btn ghost" onClick={() => { setErr(''); setEdit({ ...x, email: x.email || '', telephone: x.telephone || '' }); }} title="Modifier"><Pencil size={14} /></button></td>}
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
