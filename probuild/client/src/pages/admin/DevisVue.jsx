import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Printer, Pencil, Copy, Trash2, Link2 } from 'lucide-react';
import { api } from '../../lib/api.js';
import { eur, ST_DEVIS, TYPES_FACT } from '../../lib/doc.js';
import DocPrint from './DocPrint.jsx';

export default function DevisVue() {
  const { id } = useParams(); const nav = useNavigate();
  const [d, setD] = useState(null); const [err, setErr] = useState(''); const [pct, setPct] = useState('');
  const load = () => api(`/devis/${id}`).then(setD).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [id]);
  const run = async (fn) => { setErr(''); try { await fn(); } catch (e) { setErr(e.message); } };
  const statut = (s) => run(async () => { await api(`/devis/${id}/statut`, { method: 'PATCH', body: { statut: s } }); load(); });
  const [lien, setLien] = useState('');
  const lienSign = () => run(async () => { const r = await api(`/devis/${id}/lien-signature`, { method: 'POST' }); const u = `${window.location.origin}/signer/${r.token}`; setLien(u); try { await navigator.clipboard.writeText(u); } catch { /* copie manuelle */ } load(); });
  const facturer = (type) => run(async () => { const r = await api('/factures', { method: 'POST', body: { devis_id: +id, type, pourcentage: type === 'acompte' ? undefined : +pct || undefined } }); nav(`/gestion/factures/${r.id}`); });
  if (!d) return err ? <p className="error">{err}</p> : null;
  const accepte = d.statut === 'accepte';
  const facturé = d.factures.filter((f) => f.type !== 'avoir' && f.statut !== 'annulee').reduce((s, f) => s + Number(f.total_ht), 0);
  return (
    <>
      <div className="noprint">
        <div className="head-row"><h1 className="h1a">Devis {d.numero} <span className={`pill s-${d.statut}`}>{ST_DEVIS[d.statut]}</span></h1><Link to="/gestion/devis" className="btn ghost">← Liste</Link></div>
        {err && <p className="error">{err}</p>}
        <div className="abar">
          <button className="btn blue" onClick={() => window.print()}><Printer size={15} /> Imprimer / PDF</button>
          {d.statut !== 'accepte' && <Link className="btn ghost" to={`/gestion/devis/${id}/modifier`}><Pencil size={15} /> Modifier</Link>}
          <button className="btn ghost" onClick={() => run(async () => { const r = await api(`/devis/${id}/dupliquer`, { method: 'POST' }); nav(`/gestion/devis/${r.id}`); })}><Copy size={15} /> Dupliquer</button>
          {d.statut === 'brouillon' && <button className="btn red" onClick={() => confirm('Supprimer ce devis brouillon ?') && run(async () => { await api(`/devis/${id}`, { method: 'DELETE' }); nav('/gestion/devis'); })}><Trash2 size={15} /> Supprimer</button>}
          <span className="grow" />
          {d.statut === 'brouillon' && <button className="btn blue" onClick={() => statut('envoye')}>Marquer comme envoyé</button>}
          {d.statut === 'envoye' && <button className="btn ghost" onClick={lienSign}><Link2 size={15} /> Lien de signature</button>}
          {d.statut === 'envoye' && <><button className="btn blue" onClick={() => statut('accepte')}>Client a accepté</button><button className="btn ghost" onClick={() => statut('refuse')}>Refusé</button></>}
          {(d.statut === 'refuse' || d.statut === 'expire') && <button className="btn ghost" onClick={() => statut('envoye')}>Renvoyer</button>}
        </div>
        {lien && <div className="panel"><h3>Lien de signature (copié)</h3><p>Envoyez ce lien au client par e-mail ou message :</p><input readOnly value={lien} onFocus={(e) => e.target.select()} /></div>}
        {d.signe_le && d.signature_nom && <p className="muted">Signé en ligne par <b>{d.signature_nom}</b> le {new Date(d.signe_le).toLocaleString('fr-FR')} (adresse IP {d.signature_ip}).</p>}
        {accepte && (
          <div className="panel">
            <h3>Facturation — déjà facturé : {eur(facturé)} HT sur {eur(d.totaux.total_ht)} HT</h3>
            <div className="abar">
              <button className="btn blue" onClick={() => facturer('acompte')}>Facture d’acompte ({d.acompte_pct} %)</button>
              <input type="number" min="1" max="100" placeholder="% situation" value={pct} onChange={(e) => setPct(e.target.value)} style={{ width: 120, margin: 0 }} />
              <button className="btn ghost" onClick={() => facturer('situation')} disabled={!pct}>Facture de situation</button>
              <button className="btn ghost" onClick={() => facturer('solde')}>Facture de solde</button>
            </div>
            {d.factures.length > 0 && <table><thead><tr><th>Facture</th><th>Type</th><th>Total TTC</th><th>Statut</th></tr></thead><tbody>
              {d.factures.map((f) => <tr key={f.id}><td><Link to={`/gestion/factures/${f.id}`}>{f.numero || 'Brouillon'}</Link></td><td>{TYPES_FACT[f.type]}</td><td>{eur(f.total_ttc)}</td><td>{f.statut}</td></tr>)}</tbody></table>}
          </div>
        )}
      </div>
      <DocPrint kind="devis" d={d} lien={d.signature_token && d.statut === 'envoye' ? `${window.location.origin}/signer/${d.signature_token}` : ''} />
    </>
  );
}
