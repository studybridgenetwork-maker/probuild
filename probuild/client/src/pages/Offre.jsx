import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MapPin, ArrowLeft, CheckCircle2, Paperclip } from 'lucide-react';
import { api, upload } from '../lib/api.js';
import { CONTRATS, lignes } from '../lib/labels.js';
import { useEntreprise } from '../lib/entreprise.js';

const MAX = 5 * 1024 * 1024;

export default function Offre() {
  const E = useEntreprise();
  const { id } = useParams();
  const spontanee = id === 'spontanee';
  const [offre, setOffre] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [f, setF] = useState({ nom: '', email: '', telephone: '', message: '', website: '' });
  const [cv, setCv] = useState(null);
  const [consent, setConsent] = useState(false);
  const [err, setErr] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    if (spontanee) return;
    api(`/recrutement/offres/${id}`).then(setOffre).catch(() => setNotFound(true));
  }, [id, spontanee]);

  const pickFile = (e) => {
    const file = e.target.files[0]; setErr('');
    if (file && file.size > MAX) { setErr('Fichier trop volumineux (5 Mo maximum).'); e.target.value = ''; return; }
    setCv(file || null);
  };

  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (!consent) return setErr('Veuillez accepter le traitement de vos données pour envoyer votre candidature.');
    const fd = new FormData();
    Object.entries(f).forEach(([k, v]) => fd.append(k, v));
    if (!spontanee) fd.append('offre_id', id);
    fd.append('consentement', 'true');
    if (cv) fd.append('cv', cv);
    setSending(true);
    try { await upload('/recrutement/candidatures', fd); setDone(true); }
    catch (e2) { setErr(e2.message); }
    finally { setSending(false); }
  };

  if (notFound) return <main className="section"><div className="wrap narrow center"><h1 className="h1s">Cette offre n'est plus disponible</h1><p className="muted">Elle a peut-être été pourvue.</p><Link to="/recrutement" className="btn blue">Voir les autres offres</Link></div></main>;
  if (!spontanee && !offre) return <main className="section"><div className="wrap"><p className="muted">Chargement…</p></div></main>;

  if (done) return (
    <main className="section"><div className="wrap narrow center">
      <CheckCircle2 size={56} color="#16a34a" /><h1 className="h1s">Candidature envoyée, merci !</h1>
      <p className="lead dark">Nous étudions votre profil et vous recontactons si il correspond à nos besoins.</p>
      <Link to="/recrutement" className="btn blue">Retour aux offres</Link>
    </div></main>
  );

  return (
    <main className="section alt"><div className="wrap">
      <Link to="/recrutement" className="back"><ArrowLeft size={15} /> Toutes les offres</Link>
      <div className="job-detail">
        <article className="panel fiche">
          {spontanee ? <>
            <span className="badge dark">Spontanée</span><h1 className="h1s">Candidature spontanée</h1>
            <p>Présentez-vous et dites-nous quel poste vous intéresse dans le message : nous conservons votre profil pour nos futurs recrutements.</p>
          </> : <>
            <span className="badge">{CONTRATS[offre.type_contrat]}</span>
            <h1 className="h1s">{offre.titre}</h1>
            <p className="loc"><MapPin size={14} /> {offre.lieu}{offre.salaire && <> · {offre.salaire}</>}</p>
            <p className="resume">{offre.resume}</p>
            <h3>Vos missions</h3><ul>{lignes(offre.missions).map((l) => <li key={l}>{l}</li>)}</ul>
            <h3>Votre profil</h3><ul>{lignes(offre.profil).map((l) => <li key={l}>{l}</li>)}</ul>
            {lignes(offre.avantages).length > 0 && <><h3>Ce que nous offrons</h3><ul>{lignes(offre.avantages).map((l) => <li key={l}>{l}</li>)}</ul></>}
          </>}
        </article>

        <form className="panel apply" onSubmit={submit}>
          <h3>Postuler</h3>
          <label>Nom et prénom<input required value={f.nom} onChange={set('nom')} /></label>
          <label>E-mail<input required type="email" value={f.email} onChange={set('email')} /></label>
          <label>Téléphone<input type="tel" value={f.telephone} onChange={set('telephone')} /></label>
          <label>Message (facultatif)<textarea rows="4" value={f.message} onChange={set('message')} placeholder="Votre expérience, vos disponibilités…" /></label>
          <label className="file"><Paperclip size={15} /> {cv ? cv.name : 'Joindre mon CV (PDF, DOC, DOCX · 5 Mo max)'}
            <input type="file" accept=".pdf,.doc,.docx" onChange={pickFile} hidden /></label>
          <input className="hp" tabIndex="-1" autoComplete="off" value={f.website} onChange={set('website')} aria-hidden="true" />
          <label className="check"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            J'accepte que Paris Pro Build traite mes données pour étudier ma candidature. Elles sont conservées {E.conservationCandidatures} et je peux demander leur suppression à tout moment (<Link to="/confidentialite" target="_blank">politique de confidentialité</Link>).</label>
          {err && <p className="error">{err}</p>}
          <button className="btn red block" disabled={sending}>{sending ? 'Envoi…' : 'Envoyer ma candidature'}</button>
        </form>
      </div>
    </div></main>
  );
}
