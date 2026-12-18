import { Fragment, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Phone, Mail, FilePlus2 } from 'lucide-react';
import { api } from '../../lib/api.js';
import { TRAVAUX, STATUTS_DEM } from '../../lib/labels.js';
import { eur, dateFr } from '../../lib/doc.js';

export default function Demandes() {
  const [liste, setListe] = useState([]); const [st, setSt] = useState(''); const [ouvert, setOuvert] = useState(null); const [err, setErr] = useState('');
  const nav = useNavigate();
  const load = () => api('/demandes').then(setListe).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  const statut = async (d, s) => { try { await api(`/demandes/${d.id}/statut`, { method: 'PATCH', body: { statut: s } }); load(); } catch (e) { setErr(e.message); } };
  const creerDevis = async (d) => {
    setErr('');
    try { const r = await api(`/demandes/${d.id}/client`, { method: 'POST' }); nav(`/gestion/devis/nouveau?client=${r.client_id}&demande=${d.id}`); } catch (e) { setErr(e.message); }
  };
  const vue = liste.filter((d) => !st || d.statut === st);
  const nouvelles = liste.filter((d) => d.statut === 'nouvelle').length;
  const pieces = (d) => { try { return Array.isArray(d.pieces) ? d.pieces : JSON.parse(d.pieces || '[]'); } catch { return []; } };
  return (
    <>
      <div className="head-row"><h1 className="h1a">Demandes de devis {nouvelles > 0 && <span className="pill s-envoye">{nouvelles} nouvelle(s)</span>}</h1></div>
      {err && <p className="error">{err}</p>}
      <div className="panel">
        <p className="muted" style={{ marginTop: 0 }}>Demandes envoyées depuis le formulaire d’estimation du site. Cliquez sur une ligne pour voir le détail.</p>
        <div className="filters"><select value={st} onChange={(e) => setSt(e.target.value)} style={{ maxWidth: 240 }}><option value="">Tous les statuts</option>{Object.entries(STATUTS_DEM).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        {vue.length ? (
          <table><thead><tr><th>Reçue le</th><th>Client</th><th>Travaux</th><th>Estimation site</th><th>Statut</th><th></th></tr></thead><tbody>
            {vue.map((d) => (
              <Fragment key={d.id}>
                <tr style={{ cursor: 'pointer' }} onClick={() => setOuvert(ouvert === d.id ? null : d.id)}>
                  <td>{dateFr(d.created_at)}</td>
                  <td><b>{d.nom}</b><small className="sub">{[d.telephone, d.email].filter(Boolean).join(' · ')}</small></td>
                  <td>{TRAVAUX[d.type_travaux] || d.type_travaux}{d.surface_m2 ? ` · ${d.surface_m2} m²` : ''}</td>
                  <td>{d.estimation_min ? `${eur(d.estimation_min)} – ${eur(d.estimation_max)}` : '—'}</td>
                  <td onClick={(e) => e.stopPropagation()}><select value={d.statut} onChange={(e) => statut(d, e.target.value)}>{Object.entries(STATUTS_DEM).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
                  <td className="acts" onClick={(e) => e.stopPropagation()}><button className="btn blue" onClick={() => creerDevis(d)}><FilePlus2 size={14} /> Créer un devis</button></td>
                </tr>
                {ouvert === d.id && (
                  <tr><td colSpan="6" style={{ background: '#f6f8fc' }}>
                    <div className="form-grid" style={{ padding: '6px 4px' }}>
                      <div><b>Contact</b><br />{d.telephone && <><Phone size={13} /> <a href={`tel:${d.telephone}`}>{d.telephone}</a><br /></>}{d.email && <><Mail size={13} /> <a href={`mailto:${d.email}`}>{d.email}</a><br /></>}Code postal : {d.code_postal || '—'}</div>
                      <div><b>Projet</b><br />Délai : {d.delai || '—'}<br />Budget envisagé : {d.budget || '—'}<br />Pièces : {pieces(d).join(', ') || '—'}</div>
                    </div>
                    <p style={{ margin: '8px 4px' }}><b>Précisions du client :</b> {d.message || <span className="muted">aucune</span>}</p>
                  </td></tr>
                )}
              </Fragment>
            ))}
          </tbody></table>
        ) : <p className="muted">Aucune demande pour le moment.</p>}
      </div>
    </>
  );
}
