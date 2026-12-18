import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { api } from '../../lib/api.js';
import { eur, TAUX, taux } from '../../lib/doc.js';

const CHAMPS = [
  ['Identité de l’entreprise', [['raison_sociale', 'Dénomination (Kbis)'], ['forme_juridique', 'Forme juridique (SAS, SARL…)'], ['capital', 'Capital social'], ['siret', 'SIRET'], ['rcs', 'RCS / répertoire des métiers'], ['tva_intracom', 'N° TVA intracommunautaire'], ['adresse', 'Adresse du siège'], ['telephone', 'Téléphone'], ['email', 'E-mail'], ['directeur_publication', 'Directeur de la publication']]],
  ['Assurance et médiation', [['assurance', 'Assurance décennale / RC pro (assureur + n° de contrat)'], ['mediateur', 'Médiateur de la consommation']]],
  ['Hébergeur du site', [['hebergeur_nom', 'Nom'], ['hebergeur_adresse', 'Adresse'], ['hebergeur_contact', 'Contact']]],
  ['Facturation', [['iban', 'IBAN'], ['bic', 'BIC'], ['delai_paiement_jours', 'Délai de paiement (jours)'], ['validite_devis_jours', 'Validité des devis (jours)'], ['acompte_defaut_pct', 'Acompte par défaut (%)']]],
];
const LONGS = [['mention_tva', 'Mention TVA particulière (ex. autoliquidation, franchise en base)'], ['penalites_retard', 'Pénalités de retard (affichées sur les factures)'], ['conditions_devis', 'Conditions par défaut des devis']];

export default function Parametres() {
  const [p, setP] = useState(null); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const [ouv, setOuv] = useState([]); const [o, setO] = useState({ lot: '', designation: '', unite: 'u', prix_unitaire_ht: '', tva_taux: 10 });
  const loadO = () => api('/ouvrages').then(setOuv).catch(() => {});
  useEffect(() => { api('/parametres').then(setP).catch((e) => setErr(e.message)); loadO(); }, []);
  if (!p) return err ? <p className="error">{err}</p> : null;
  const f = (k) => (e) => setP({ ...p, [k]: e.target.value });
  const save = async (e) => { e.preventDefault(); setErr(''); setMsg(''); try { await api('/parametres', { method: 'PUT', body: p }); setMsg('Enregistré. Les mentions légales du site sont à jour.'); } catch (e2) { setErr(e2.message); } };
  const addO = async (e) => { e.preventDefault(); setErr(''); try { await api('/ouvrages', { method: 'POST', body: o }); setO({ ...o, designation: '', prix_unitaire_ht: '' }); loadO(); } catch (e2) { setErr(e2.message); } };
  return (
    <>
      <div className="head-row"><h1 className="h1a">Paramètres</h1></div>
      {err && <p className="error">{err}</p>}{msg && <p className="muted" style={{ color: '#17803d' }}>{msg}</p>}
      <form onSubmit={save}>
        {CHAMPS.map(([titre, champs]) => (
          <div className="panel" key={titre}><h3>{titre}</h3>
            <div className="form-grid">{champs.map(([k, l]) => <label key={k}>{l}<input value={p[k] || ''} onChange={f(k)} /></label>)}</div></div>
        ))}
        <div className="panel">{LONGS.map(([k, l]) => <label key={k}>{l}<textarea rows="3" value={p[k] || ''} onChange={f(k)} /></label>)}</div>
        <p className="muted">Ces informations alimentent les devis, les factures et les pages « Mentions légales » du site. Elles viennent du Kbis et des contrats de l’entreprise : à faire vérifier par le patron ou l’expert-comptable. Seul un administrateur peut les modifier.</p>
        <button className="btn blue">Enregistrer</button>
      </form>
      <div className="panel" style={{ marginTop: 22 }}>
        <h3>Bibliothèque de prix</h3>
        <p className="muted">Les prestations enregistrées ici s’ajoutent en un clic dans les devis.</p>
        <form className="mini" onSubmit={addO}>
          <label>Lot<input value={o.lot} onChange={(e) => setO({ ...o, lot: e.target.value })} /></label>
          <label style={{ flex: 3 }}>Désignation<input required value={o.designation} onChange={(e) => setO({ ...o, designation: e.target.value })} /></label>
          <label>Unité<input value={o.unite} onChange={(e) => setO({ ...o, unite: e.target.value })} /></label>
          <label>Prix HT<input required type="number" step="0.01" min="0" value={o.prix_unitaire_ht} onChange={(e) => setO({ ...o, prix_unitaire_ht: e.target.value })} /></label>
          <label>TVA<select value={o.tva_taux} onChange={(e) => setO({ ...o, tva_taux: +e.target.value })}>{TAUX.map((x) => <option key={x} value={x}>{taux(x)}</option>)}</select></label>
          <button className="btn ghost">Ajouter</button></form>
        {ouv.length > 0 && <table style={{ marginTop: 12 }}><tbody>{ouv.map((x) => <tr key={x.id}><td>{x.lot}</td><td>{x.designation}</td><td>{eur(x.prix_unitaire_ht)} / {x.unite}</td><td>{taux(x.tva_taux)}</td>
          <td className="acts"><button onClick={async () => { await api(`/ouvrages/${x.id}`, { method: 'DELETE' }); loadO(); }}><Trash2 size={15} /></button></td></tr>)}</tbody></table>}
      </div>
    </>
  );
}
