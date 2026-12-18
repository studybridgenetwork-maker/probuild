import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Printer, Trash2, Send, BellRing, Undo2 } from 'lucide-react';
import { api } from '../../lib/api.js';
import { eur, dateFr, inputDate, ST_FACT, MODES } from '../../lib/doc.js';
import DocPrint from './DocPrint.jsx';

export default function FactureDetail() {
  const { id } = useParams(); const nav = useNavigate();
  const [d, setD] = useState(null); const [err, setErr] = useState(''); const [p, setP] = useState({ montant: '', date_paiement: inputDate(new Date()), mode: 'virement' });
  const load = () => api(`/factures/${id}`).then((x) => { setD(x); setP((o) => ({ ...o, montant: x.reste > 0 ? x.reste : '' })); }).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [id]);
  const run = async (fn) => { setErr(''); try { await fn(); } catch (e) { setErr(e.message); } };
  if (!d) return err ? <p className="error">{err}</p> : null;
  const emise = d.statut !== 'brouillon';
  return (
    <>
      <div className="noprint">
        <div className="head-row"><h1 className="h1a">{d.numero || 'Facture brouillon'} <span className={`pill s-${d.statut}`}>{ST_FACT[d.statut]}</span> {d.en_retard && <span className="pill retard">En retard</span>}</h1>
          <Link to="/gestion/factures" className="btn ghost">← Liste</Link></div>
        {err && <p className="error">{err}</p>}
        <div className="abar">
          <button className="btn blue" onClick={() => window.print()}><Printer size={15} /> Imprimer / PDF</button>
          {d.statut === 'brouillon' && <>
            <button className="btn red" onClick={() => confirm('Émettre la facture ? Le numéro sera définitif et elle ne sera plus modifiable.') && run(async () => { await api(`/factures/${id}/emettre`, { method: 'POST' }); load(); })}><Send size={15} /> Émettre la facture</button>
            <button className="btn ghost" onClick={() => confirm('Supprimer ce brouillon ?') && run(async () => { await api(`/factures/${id}`, { method: 'DELETE' }); nav(d.devis_id ? `/gestion/devis/${d.devis_id}` : '/gestion/factures'); })}><Trash2 size={15} /> Supprimer</button></>}
          {d.devis && <Link className="btn ghost" to={`/gestion/devis/${d.devis.id}`}>Devis {d.devis.numero}</Link>}
          <span className="grow" />
          {d.en_retard && <button className="btn ghost" onClick={() => run(async () => { await api(`/factures/${id}/relance`, { method: 'POST' }); load(); })}><BellRing size={15} /> Relance faite{d.derniere_relance ? ` (dernière : ${dateFr(d.derniere_relance)})` : ''}</button>}
          {emise && d.type !== 'avoir' && d.statut !== 'annulee' && <button className="btn ghost" onClick={() => confirm('Créer un avoir qui annule cette facture ?') && run(async () => { const r = await api(`/factures/${id}/avoir`, { method: 'POST' }); nav(`/gestion/factures/${r.id}`); })}><Undo2 size={15} /> Créer un avoir</button>}
        </div>
        {emise && d.type !== 'avoir' && d.statut !== 'annulee' && (
          <div className="panel">
            <h3>Paiements — reste à payer : {eur(d.reste)}</h3>
            {d.paiements.length > 0 && <table><tbody>{d.paiements.map((x) => <tr key={x.id}><td>{dateFr(x.date_paiement)}</td><td>{MODES[x.mode]}</td><td>{eur(x.montant)}</td>
              <td className="acts"><button title="Supprimer" onClick={() => confirm('Supprimer ce paiement ?') && run(async () => { await api(`/factures/${id}/paiements/${x.id}`, { method: 'DELETE' }); load(); })}><Trash2 size={15} /></button></td></tr>)}</tbody></table>}
            {d.reste > 0 && <form className="mini" style={{ marginTop: 12 }} onSubmit={(e) => { e.preventDefault(); run(async () => { await api(`/factures/${id}/paiements`, { method: 'POST', body: p }); load(); }); }}>
              <label>Montant TTC<input type="number" step="0.01" min="0.01" required value={p.montant} onChange={(e) => setP({ ...p, montant: e.target.value })} /></label>
              <label>Date<input type="date" value={p.date_paiement} onChange={(e) => setP({ ...p, date_paiement: e.target.value })} /></label>
              <label>Mode<select value={p.mode} onChange={(e) => setP({ ...p, mode: e.target.value })}>{Object.entries(MODES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <button className="btn blue">Enregistrer le paiement</button></form>}
          </div>
        )}
      </div>
      <DocPrint kind="facture" d={d} />
    </>
  );
}
