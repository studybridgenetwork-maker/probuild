import { Fragment, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { eur, nb, dateFr, taux, TYPES_FACT } from '../../lib/doc.js';

const V = ({ v, label }) => (v ? <>{v}</> : <mark className="todo">[{label}]</mark>);
const t2 = (n) => Math.round(n * 100) / 100;

// Document imprimable (devis / facture) — « Imprimer » puis « Enregistrer en PDF ».
export default function DocPrint({ kind, d, lien }) {
  const [qr, setQr] = useState('');
  useEffect(() => { if (lien) QRCode.toDataURL(lien, { margin: 1, width: 220 }).then(setQr).catch(() => {}); else setQr(''); }, [lien]);
  const E = d.entreprise || {};
  const estDevis = kind === 'devis';
  const avoir = d.type === 'avoir';
  const titre = estDevis ? 'DEVIS' : (TYPES_FACT[d.type] || 'FACTURE').toUpperCase();
  const objet = estDevis ? d.titre : (d.devis?.titre || d.notes || '');
  const lots = [];
  for (const l of d.lignes) { let g = lots.find((x) => x.lot === (l.lot || '')); if (!g) lots.push((g = { lot: l.lot || '', lignes: [], total: 0 })); g.lignes.push(l); g.total = t2(g.total + l.quantite * l.prix_unitaire_ht); }
  const avecLots = estDevis && lots.some((g) => g.lot);
  const t = d.totaux;
  const reduit = t.par_taux.some((g) => g.taux === 10 || g.taux === 5.5);
  const sommeLots = lots.reduce((s, g) => s + Math.max(g.total, 0), 0) || 1;
  const COUL = ['#0B1B36', '#014AAB', '#5B8DE0', '#E10A14'];
  const chantier = d.adresse_chantier || d.devis?.adresse_chantier || d.periode_travaux;
  const acompteTtc = estDevis && d.acompte_pct > 0 ? t2((t.total_ttc * d.acompte_pct) / 100) : 0;
  const cases = estDevis
    ? [['Date d’émission', dateFr(d.date_emission)], ['Valable jusqu’au', dateFr(d.date_validite)], ['Chef de projet', d.chef_projet || '—'], ['Acompte', d.acompte_pct > 0 ? `${nb(d.acompte_pct)} %` : '—']]
    : [['Date d’émission', dateFr(d.date_emission)], ['Échéance', avoir ? '—' : dateFr(d.date_echeance)], ['Réf. devis', d.devis?.numero || '—'], ['Chantier', chantier || '—']];
  const badge = estDevis ? (d.statut === 'accepte' ? 'DEVIS ACCEPTÉ' : d.statut === 'brouillon' ? 'BROUILLON' : d.statut === 'envoye' ? 'EN ATTENTE DE SIGNATURE' : d.statut.toUpperCase())
    : (avoir ? 'AVOIR' : d.statut === 'brouillon' ? 'BROUILLON' : d.statut === 'payee' ? 'PAYÉE' : `À PAYER AVANT LE ${dateFr(d.date_echeance)}`);
  return (
    <article className="doc2">
      <header className="d-head">
        <div className="d-logo"><img src="/logo-icon.png" alt="" /><b>PARIS</b><i>PRO BUILD</i></div>
        <div className="d-ref">
          <small>{titre}</small>
          <h1>{d.numero || 'Numéro à l’émission'}</h1>
          <p>{objet}</p>
          <span className="d-badge">{badge}</span>
        </div>
      </header>
      <div className="d-stripe" />
      <div className="d-body">
        <div className="d-cases">{cases.map(([k, v]) => <div key={k}><small>{k}</small><b>{v}</b></div>)}</div>
        <div className="d-parties">
          <div><small className="red">ÉMIS PAR</small><b>{E.raison_sociale || 'Paris Pro Build'}</b>
            <span><V v={E.adresse} label="adresse à compléter" /></span>
            <span>SIRET : <V v={E.siret} label="SIRET" />{E.rcs && <> · {E.rcs}</>}</span>
            <span>TVA : <V v={E.tva_intracom} label="n° TVA" /></span>
            <span>{E.telephone} · {E.email}</span></div>
          <div><small className="red">{estDevis ? 'CLIENT' : 'FACTURÉ À'}</small><b>{d.client?.nom}</b>
            {d.client?.adresse && <span>{d.client.adresse}</span>}{(d.client?.telephone || d.client?.email) && <span>{[d.client.telephone, d.client.email].filter(Boolean).join(' · ')}</span>}
            {chantier && <span><b style={{ display: 'inline', fontSize: 'inherit' }}>Chantier :</b> {chantier}</span>}
            {avoir && d.notes && <span>{d.notes}</span>}</div>
        </div>
        <h3 className="d-objet"><i>OBJET</i> {objet || titre}</h3>

        <table className="d-table">
          <thead><tr><th>DÉSIGNATION</th><th className="r">QTÉ</th><th>UNITÉ</th><th className="r">P.U. HT</th><th className="r">TVA</th><th className="r">TOTAL HT</th></tr></thead>
          <tbody>
            {(avecLots ? lots : [{ lot: '', lignes: d.lignes }]).map((g, gi) => (
              <Fragment key={gi}>
                {avecLots && <tr className="lot"><td colSpan="5">{g.lot || 'Divers'}</td><td className="r">{eur(g.total)}</td></tr>}
                {g.lignes.map((l, i) => <tr key={i}><td>{l.designation}</td><td className="r">{nb(l.quantite)}</td><td>{l.unite}</td><td className="r">{eur(l.prix_unitaire_ht)}</td><td className="r">{taux(l.tva_taux)}</td><td className="r">{eur(l.quantite * l.prix_unitaire_ht)}</td></tr>)}
              </Fragment>
            ))}
          </tbody>
        </table>

        <div className="d-bottom">
          {estDevis && avecLots && lots.length > 1 ? (
            <div className="d-rep"><small>RÉPARTITION DU DEVIS</small>
              {lots.map((g, i) => <div key={i}><span>{g.lot}</span><b>{Math.round((Math.max(g.total, 0) / sommeLots) * 100)} %</b></div>)}
              <div className="d-barre">{lots.map((g, i) => <i key={i} style={{ width: `${(Math.max(g.total, 0) / sommeLots) * 100}%`, background: COUL[i % 4] }} />)}</div></div>
          ) : !estDevis && d.historique?.length > 0 ? (
            <div className="d-rep"><small>HISTORIQUE DE FACTURATION</small>
              {d.historique.map((h) => <div key={h.numero}><span>{h.numero} · {h.type}{h.pourcentage ? ` ${nb(h.pourcentage)} %` : ''}</span><b>{eur(h.total_ttc)}</b></div>)}
              {d.devis_total_ttc != null && <p className="mini-note">Devis accepté : {eur(d.devis_total_ttc)} TTC</p>}</div>
          ) : <div />}
          <div className="d-tot">
            {estDevis && t.remise_ht > 0 && <><div><span>Sous-total HT</span><b>{eur(t.sous_total_ht)}</b></div><div><span>Remise ({nb(d.remise_pct)} %)</span><b>− {eur(t.remise_ht)}</b></div></>}
            <div><span>Total HT</span><b>{eur(t.total_ht)}</b></div>
            {t.par_taux.map((g) => <div key={g.taux}><span>TVA {taux(g.taux)}</span><b>{eur(g.tva)}</b></div>)}
            <div className="ttc"><span>Total TTC</span><b>{eur(t.total_ttc)}</b></div>
            {estDevis && acompteTtc > 0 && <div className="acompte"><span>Acompte à la signature ({nb(d.acompte_pct)} %)</span><b>{eur(acompteTtc)}</b></div>}
            {!estDevis && !avoir && d.montant_paye > 0 && <div><span>Déjà réglé</span><b>− {eur(d.montant_paye)}</b></div>}
            {!estDevis && !avoir && d.statut !== 'brouillon' && <div className="acompte"><span>Reste à payer</span><b>{eur(d.reste)}</b></div>}
          </div>
        </div>

        {!estDevis && !avoir && (
          <div className="d-pay">
            <div className="virement"><small>RÈGLEMENT PAR VIREMENT</small>
              <p>Bénéficiaire : <b>{E.raison_sociale || 'Paris Pro Build'}</b></p>
              <p>IBAN : <b>{E.iban || '[IBAN à compléter]'}</b></p>
              {E.bic && <p>BIC : <b>{E.bic}</b></p>}
              {d.numero && <p>Référence : <b>{d.numero}</b></p>}</div>
            <div className="cond"><b>Conditions de paiement</b><p>Paiement à réception, au plus tard le {dateFr(d.date_echeance)}. {E.penalites_retard}</p></div>
          </div>
        )}

        <div className="d-3">
          {estDevis ? <>
            <div><b>Règlement</b><p>{acompteTtc > 0 ? `${nb(d.acompte_pct)} % à la signature, solde selon l’avancement et à la réception des travaux.` : 'Selon l’avancement et à la réception des travaux.'}</p></div>
            <div><b>{reduit ? 'TVA à taux réduit' : 'TVA'}</b><p>{reduit ? 'Logement achevé depuis plus de 2 ans : attestation simplifiée à remettre signée avant le début des travaux.' : (E.mention_tva || 'TVA appliquée aux taux en vigueur.')}</p></div>
            <div><b>Modifications</b><p>Tout travail supplémentaire fera l’objet d’un avenant écrit avant exécution.</p></div>
          </> : <>
            <div><b>{reduit ? 'TVA à taux réduit' : 'TVA'}</b><p>{reduit ? 'Logement achevé depuis plus de 2 ans : attestation signée au dossier.' : (E.mention_tva || 'TVA appliquée aux taux en vigueur.')}</p></div>
            <div><b>Garanties</b><p>Parfait achèvement 1 an, biennale 2 ans, décennale 10 ans à compter de la réception.</p></div>
            <div><b>Une question ?</b><p>{E.telephone} · {E.email}{d.numero && <>, en indiquant la référence {d.numero}</>}.</p></div>
          </>}
        </div>

        {(estDevis ? (d.conditions || E.conditions_devis) : null) && <p className="d-note"><b>Conditions :</b> {d.conditions || E.conditions_devis}</p>}
        {estDevis && d.notes && <p className="d-note"><b>Remarques :</b> {d.notes}</p>}
        {!estDevis && !avoir && d.notes && <p className="d-note">{d.notes}</p>}

        {estDevis && <div className="d-sign">
          <div><b>Bon pour accord</b>
            {d.signature_img ? <><img className="sig" src={d.signature_img} alt="Signature du client" /><p><b>Signé électroniquement</b> par {d.signature_nom} le {d.signe_le ? new Date(d.signe_le).toLocaleString('fr-FR') : ''}</p></>
              : <p>Date et signature précédées de la mention « Bon pour accord », devis reçu avant l’exécution des travaux.</p>}</div>
          <div><b>Pour {E.raison_sociale || 'Paris Pro Build'}</b><p>Le gérant. Cachet et signature.</p></div>
          {qr && !d.signature_img && <div className="qr"><img src={qr} alt="QR code" /><p><b>Signer en ligne</b><br />Scannez pour signer</p></div>}
        </div>}
      </div>
      <footer className="d-foot">
        <div><b>{E.raison_sociale || 'Paris Pro Build'}</b> · {E.forme_juridique} {E.capital && `au capital de ${E.capital} · `}SIRET <V v={E.siret} label="SIRET" /> {E.rcs && <>· {E.rcs} </>}· TVA <V v={E.tva_intracom} label="n° TVA" /><br />
          <V v={E.adresse} label="adresse" /> · {E.telephone} · {E.email}<br />
          Assurance décennale : <V v={E.assurance} label="assurance à compléter" />{E.mediateur && <> · Médiateur : {E.mediateur}</>}</div>
        <div className="r">{estDevis ? 'Devis' : 'Facture'} {d.numero}</div>
      </footer>
    </article>
  );
}
