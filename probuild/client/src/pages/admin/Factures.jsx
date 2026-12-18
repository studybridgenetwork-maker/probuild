import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { eur, dateFr, ST_FACT, TYPES_FACT } from '../../lib/doc.js';

export default function Factures() {
  const [liste, setListe] = useState([]); const [q, setQ] = useState(''); const [st, setSt] = useState(''); const [err, setErr] = useState('');
  const nav = useNavigate();
  useEffect(() => { api(`/factures?q=${encodeURIComponent(q)}&statut=${st}`).then(setListe).catch((e) => setErr(e.message)); }, [q, st]);
  const dus = liste.filter((f) => ['envoyee', 'partiellement_payee'].includes(f.statut)).reduce((s, f) => s + f.total_ttc - f.montant_paye, 0);
  return (
    <>
      <div className="head-row"><h1 className="h1a">Factures</h1></div>
      {err && <p className="error">{err}</p>}
      <div className="panel">
        <p className="muted" style={{ marginTop: 0 }}>Les factures se créent depuis un devis accepté (bouton « Facturer »). Reste à encaisser sur cette liste : <b>{eur(dus)}</b></p>
        <div className="filters" style={{ display: 'flex', gap: 10 }}>
          <input placeholder="Rechercher (n°, client)…" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 320 }} />
          <select value={st} onChange={(e) => setSt(e.target.value)} style={{ maxWidth: 220 }}><option value="">Tous les statuts</option><option value="en_retard">En retard</option>{Object.entries(ST_FACT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </div>
        {liste.length ? (
          <table><thead><tr><th>N°</th><th>Client</th><th>Type</th><th>Échéance</th><th>Total TTC</th><th>Réglé</th><th>Statut</th></tr></thead><tbody>
            {liste.map((f) => (
              <tr key={f.id} style={{ cursor: 'pointer' }} onClick={() => nav(`/gestion/factures/${f.id}`)}>
                <td><b>{f.numero || 'Brouillon'}</b></td><td>{f.client_nom}</td><td>{TYPES_FACT[f.type]}</td><td>{f.numero && f.type !== 'avoir' ? dateFr(f.date_echeance) : '—'}</td>
                <td>{eur(f.total_ttc)}</td><td>{eur(f.montant_paye)}</td>
                <td><span className={`pill s-${f.statut}`}>{ST_FACT[f.statut]}</span> {f.en_retard && <span className="pill retard">En retard</span>}</td></tr>
            ))}
          </tbody></table>
        ) : <p className="muted">Aucune facture.</p>}
      </div>
    </>
  );
}
