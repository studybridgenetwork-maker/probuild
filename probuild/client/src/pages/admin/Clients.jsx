import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { api } from '../../lib/api.js';

const VIDE = { nom: '', email: '', telephone: '', adresse: '', notes: '' };

export default function Clients() {
  const [liste, setListe] = useState([]);
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState(null);
  const [err, setErr] = useState('');
  const load = () => api(`/clients?q=${encodeURIComponent(q)}`).then(setListe).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [q]);
  const f = (k) => (e) => setEdit({ ...edit, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault(); setErr('');
    try {
      const body = { nom: edit.nom, email: edit.email || '', telephone: edit.telephone || '', adresse: edit.adresse || '', notes: edit.notes || '' };
      await api(edit.id ? `/clients/${edit.id}` : '/clients', { method: edit.id ? 'PUT' : 'POST', body });
      setEdit(null); load();
    } catch (e2) { setErr(e2.message); }
  };
  const del = async (c) => {
    if (!confirm(`Supprimer le client « ${c.nom} » ?`)) return;
    try { await api(`/clients/${c.id}`, { method: 'DELETE' }); load(); } catch (e2) { setErr(e2.message); }
  };
  return (
    <>
      <div className="head-row"><h1 className="h1a">Clients</h1>{!edit && <button className="btn blue" onClick={() => setEdit({ ...VIDE })}><Plus size={15} /> Nouveau client</button>}</div>
      {err && <p className="error">{err}</p>}
      {edit ? (
        <form className="panel" onSubmit={save}>
          <h3>{edit.id ? 'Modifier le client' : 'Nouveau client'}</h3>
          <div className="form-grid">
            <label>Nom / société<input required value={edit.nom} onChange={f('nom')} /></label>
            <label>E-mail<input type="email" value={edit.email || ''} onChange={f('email')} /></label>
            <label>Téléphone<input value={edit.telephone || ''} onChange={f('telephone')} /></label>
            <label>Adresse de facturation<input value={edit.adresse || ''} onChange={f('adresse')} /></label>
          </div>
          <label>Notes internes<textarea rows="3" value={edit.notes || ''} onChange={f('notes')} /></label>
          <div className="abar" style={{ marginTop: 14 }}><button className="btn blue">Enregistrer</button><button type="button" className="btn ghost" onClick={() => setEdit(null)}>Annuler</button></div>
        </form>
      ) : (
        <div className="panel">
          <div className="filters"><input placeholder="Rechercher un client…" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 320 }} /></div>
          {liste.length ? (
            <table><thead><tr><th>Client</th><th>Contact</th><th>Devis</th><th>Factures</th><th></th></tr></thead><tbody>
              {liste.map((c) => (
                <tr key={c.id}><td><b>{c.nom}</b>{c.adresse && <small className="sub">{c.adresse}</small>}</td>
                  <td>{c.email}<small className="sub">{c.telephone}</small></td><td>{c.nb_devis}</td><td>{c.nb_factures}</td>
                  <td className="acts"><Link className="btn ghost" to={`/gestion/devis/nouveau?client=${c.id}`}>+ Devis</Link>
                    <button title="Modifier" onClick={() => setEdit(c)}><Pencil size={15} /></button><button title="Supprimer" onClick={() => del(c)}><Trash2 size={15} /></button></td></tr>
              ))}
            </tbody></table>
          ) : <p className="muted">Aucun client pour le moment.</p>}
        </div>
      )}
    </>
  );
}
