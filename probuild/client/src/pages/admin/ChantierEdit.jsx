import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useAuth } from '../../lib/auth.jsx';
import { STATUTS, ROLES } from '../../lib/chantiers.js';
import '../../chantiers.css';

const VIDE = { nom: '', adresse: '', client_id: '', chef_id: '', statut: 'a_planifier', date_debut: '', date_fin_prevue: '', budget: '', avancement_pct: 0, notes: '' };

export default function ChantierEdit() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const [f, setF] = useState(VIDE);
  const [clients, setClients] = useState([]);
  const [users, setUsers] = useState([]);
  const [err, setErr] = useState('');
  const gestion = user?.role === 'admin' || user?.role === 'administratif';
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    if (!gestion) return;
    api('/clients?q=').then(setClients).catch((e) => setErr(e.message));
    api('/chantiers/utilisateurs').then(setUsers).catch((e) => setErr(e.message));
    if (id) {
      api(`/chantiers/${id}`).then((c) => setF({
        nom: c.nom, adresse: c.adresse || '', client_id: c.client_id || '', chef_id: c.chef_id || '', statut: c.statut,
        date_debut: c.date_debut || '', date_fin_prevue: c.date_fin_prevue || '', budget: c.budget ?? '', avancement_pct: c.avancement_pct ?? 0, notes: c.notes || '',
      })).catch((e) => setErr(e.message));
    }
  }, [id, gestion]);

  if (!gestion) return <div className="panel"><p className="muted">Seules la direction et l’administratif peuvent créer ou modifier un chantier.</p></div>;

  const save = async (e) => {
    e.preventDefault(); setErr('');
    try {
      const r = await api(id ? `/chantiers/${id}` : '/chantiers', { method: id ? 'PUT' : 'POST', body: f });
      nav(`/gestion/chantiers/${id || r.id}`);
    } catch (e2) { setErr(e2.message); }
  };

  return (
    <>
      <div className="head-row"><h1 className="h1a">{id ? 'Modifier le chantier' : 'Nouveau chantier'}</h1></div>
      {err && <p className="error">{err}</p>}
      <form className="panel" onSubmit={save}>
        <div className="form-grid">
          <label>Nom du chantier<input required value={f.nom} onChange={set('nom')} /></label>
          <label>Adresse du chantier<input value={f.adresse} onChange={set('adresse')} /></label>
          <label>Client
            <select required value={f.client_id} onChange={set('client_id')}>
              <option value="">— Choisir un client —</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
            </select>
          </label>
          <label>Chef de chantier
            <select value={f.chef_id} onChange={set('chef_id')}>
              <option value="">— Aucun —</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.nom} ({ROLES[u.role] || u.role})</option>)}
            </select>
          </label>
          <label>Statut
            <select value={f.statut} onChange={set('statut')}>
              {Object.entries(STATUTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label>Budget prévu (€)<input type="number" min="0" step="0.01" value={f.budget} onChange={set('budget')} /></label>
          <label>Avancement (%)<input type="number" min="0" max="100" step="1" value={f.avancement_pct} onChange={set('avancement_pct')} /></label>
          <label>Date de début<input type="date" value={f.date_debut} onChange={set('date_debut')} /></label>
          <label>Fin prévue<input type="date" value={f.date_fin_prevue} onChange={set('date_fin_prevue')} /></label>
        </div>
        <label>Notes internes<textarea rows="3" value={f.notes} onChange={set('notes')} /></label>
        <div className="abar" style={{ marginTop: 14 }}>
          <button className="btn blue">Enregistrer</button>
          <Link className="btn ghost" to={id ? `/gestion/chantiers/${id}` : '/gestion/chantiers'}>Annuler</Link>
        </div>
      </form>
    </>
  );
}
