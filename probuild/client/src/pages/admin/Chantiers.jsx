import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { api, euro } from '../../lib/api.js';
import { useAuth } from '../../lib/auth.jsx';
import { STATUTS, fmtDate } from '../../lib/chantiers.js';
import '../../chantiers.css';

export function Budget({ budget, depense }) {
  if (budget == null) return <span className="muted">—</span>;
  const pct = budget > 0 ? Math.min(100, ((depense || 0) / budget) * 100) : 0;
  const over = budget > 0 && (depense || 0) > budget;
  return (
    <div>
      <div className={`ch-bar${over ? ' over' : ''}`}><i style={{ width: `${pct}%` }} /></div>
      <small className="muted">{euro(depense)} / {euro(budget)}</small>
    </div>
  );
}

export default function Chantiers() {
  const { user } = useAuth();
  const [liste, setListe] = useState([]);
  const [statut, setStatut] = useState('');
  const [err, setErr] = useState('');
  const peutCreer = user?.role === 'admin' || user?.role === 'administratif';

  useEffect(() => {
    api(`/chantiers?statut=${statut}`).then(setListe).catch((e) => setErr(e.message));
  }, [statut]);

  return (
    <>
      <div className="head-row">
        <h1 className="h1a">Chantiers</h1>
        {peutCreer && <Link className="btn blue" to="/gestion/chantiers/nouveau"><Plus size={15} /> Nouveau chantier</Link>}
      </div>
      {err && <p className="error">{err}</p>}
      <div className="panel">
        <div className="ch-row" style={{ marginBottom: 12 }}>
          <label>Statut&nbsp;
            <select value={statut} onChange={(e) => setStatut(e.target.value)}>
              <option value="">Tous</option>
              {Object.entries(STATUTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        </div>
        {liste.length === 0 ? <p className="muted">Aucun chantier pour le moment.</p> : (
          <div className="ch-wrap">
            <table className="ch-table">
              <thead><tr><th>Chantier</th><th>Client</th><th>Statut</th><th>Avancement</th><th>Fin prévue</th><th>Budget</th></tr></thead>
              <tbody>
                {liste.map((c) => (
                  <tr key={c.id}>
                    <td><Link to={`/gestion/chantiers/${c.id}`}>{c.nom}</Link><span className="ch-sub">{c.adresse || ''}</span></td>
                    <td>{c.client_nom || '—'}</td>
                    <td><span className={`ch-badge ${c.statut}`}>{STATUTS[c.statut]}</span></td>
                    <td>{c.avancement_pct ?? 0} %</td>
                    <td>{fmtDate(c.date_fin_prevue)}</td>
                    <td style={{ minWidth: 150 }}><Budget budget={c.budget} depense={c.depense} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
