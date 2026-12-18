import { useEffect, useState } from 'react';
import { AlertTriangle, Inbox, Boxes } from 'lucide-react';
import { api, euro } from '../../lib/api.js';

const MOIS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];

export default function Dashboard() {
  const [d, setD] = useState(null); const [err, setErr] = useState('');
  useEffect(() => { api('/dashboard').then(setD).catch((e) => setErr(e.message)); }, []);
  if (err) return <div className="panel"><p className="error">{err}</p></div>;
  if (!d) return <p className="muted">Chargement…</p>;
  const max = Math.max(1, ...d.mensuel.map((m) => Number(m.total)));
  const todo = [
    ...d.impayes_liste.map((i) => ({ icon: AlertTriangle, t: `Relancer ${i.numero}`, s: `${euro(i.reste)} · échue depuis ${i.jours_retard} j` })),
    ...(d.demandes_nouvelles ? [{ icon: Inbox, t: `${d.demandes_nouvelles} nouvelle(s) demande(s) de devis`, s: 'Reçues via le site' }] : []),
    ...d.stockBas.map((s) => ({ icon: Boxes, t: `Stock bas : ${s.nom}`, s: `${s.stock} restant · seuil ${s.seuil_alerte}` })),
  ];
  return (
    <>
      <h1 className="h1a">Tableau de bord</h1>
      <div className="kpis">
        <div><small>CA facturé · mois</small><b>{euro(d.ca_mois)}</b></div>
        <div><small>Encaissé · mois</small><b>{euro(d.encaisse_mois)}</b></div>
        <div><small>Factures impayées</small><b>{euro(d.impayes)}</b><em>{d.factures_retard} en retard</em></div>
        <div><small>Devis en attente</small><b>{euro(d.devis_attente.total)}</b><em>{d.devis_attente.n} devis</em></div>
      </div>
      <div className="two-col">
        <div className="panel"><h3>Chiffre d'affaires (12 mois)</h3>
          <div className="chart">{d.mensuel.length ? d.mensuel.map((m) => (
            <div key={m.mois} title={euro(m.total)}><i style={{ height: `${(Number(m.total) / max) * 100}%` }} /><span>{MOIS[Number(m.mois.slice(5)) - 1]}</span></div>
          )) : <p className="muted">Aucune facture pour l'instant.</p>}</div></div>
        <div className="panel"><h3>À faire aujourd'hui</h3>
          {todo.length ? todo.map((t, i) => <div className="todo" key={i}><t.icon size={16} /><div><b>{t.t}</b><small>{t.s}</small></div></div>) : <p className="muted">Rien d'urgent. 👌</p>}</div>
      </div>
      <div className="panel"><h3>Chantiers en cours</h3>
        {d.chantiers.length ? <table><thead><tr><th>Chantier</th><th>Avancement</th><th>Livraison</th><th>Statut</th></tr></thead><tbody>
          {d.chantiers.map((c) => <tr key={c.id}><td><b>{c.nom}</b></td><td><div className="abar"><i style={{ width: `${c.avancement_pct}%` }} /></div>{c.avancement_pct} %</td>
            <td>{c.date_fin_prevue ? new Date(c.date_fin_prevue).toLocaleDateString('fr-FR') : '—'}</td><td>{c.statut === 'en_cours' ? 'En cours' : 'Attente matériel'}</td></tr>)}
        </tbody></table> : <p className="muted">Aucun chantier en cours.</p>}</div>
    </>
  );
}
