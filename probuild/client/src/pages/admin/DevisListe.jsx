import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { api } from '../../lib/api.js';
import { eur, dateFr, ST_DEVIS } from '../../lib/doc.js';

export default function DevisListe() {
  const [liste, setListe] = useState([]); const [q, setQ] = useState(''); const [st, setSt] = useState(''); const [err, setErr] = useState('');
  const nav = useNavigate();
  useEffect(() => { api(`/devis?q=${encodeURIComponent(q)}&statut=${st}`).then(setListe).catch((e) => setErr(e.message)); }, [q, st]);
  return (
    <>
      <div className="head-row"><h1 className="h1a">Devis</h1><Link className="btn blue" to="/gestion/devis/nouveau"><Plus size={15} /> Nouveau devis</Link></div>
      {err && <p className="error">{err}</p>}
      <div className="panel">
        <div className="filters" style={{ display: 'flex', gap: 10 }}>
          <input placeholder="Rechercher (n°, client, titre)…" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 320 }} />
          <select value={st} onChange={(e) => setSt(e.target.value)} style={{ maxWidth: 200 }}><option value="">Tous les statuts</option>{Object.entries(ST_DEVIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </div>
        {liste.length ? (
          <table><thead><tr><th>N°</th><th>Client</th><th>Objet</th><th>Date</th><th>Total TTC</th><th>Statut</th></tr></thead><tbody>
            {liste.map((d) => (
              <tr key={d.id} style={{ cursor: 'pointer' }} onClick={() => nav(`/gestion/devis/${d.id}`)}>
                <td><b>{d.numero}</b></td><td>{d.client_nom}</td><td>{d.titre}</td><td>{dateFr(d.date_emission)}</td><td>{eur(d.total_ttc)}</td>
                <td><span className={`pill s-${d.statut}`}>{ST_DEVIS[d.statut]}</span></td></tr>
            ))}
          </tbody></table>
        ) : <p className="muted">Aucun devis. Cliquez sur « Nouveau devis » pour commencer.</p>}
      </div>
    </>
  );
}
