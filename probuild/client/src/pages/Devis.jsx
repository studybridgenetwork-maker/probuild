import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { api, euro } from '../lib/api.js';
import { TYPES } from './Home.jsx';

const PIECES = ['Cuisine', 'Salle de bain', 'Séjour', 'Chambres', 'Entrée', 'Tout le logement'];
const ETAPES = ['Vos travaux', 'Détails', 'Photos et plans', 'Coordonnées'];

export default function Devis() {
  const [qs] = useSearchParams();
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(null);
  const [err, setErr] = useState('');
  const [f, setF] = useState({
    type_travaux: qs.get('type') || 'renovation', pieces: [], surface_m2: Number(qs.get('surface')) || 65,
    code_postal: qs.get('cp') || '', delai: '', budget: '', message: '', nom: '', email: '', telephone: '',
  });
  const set = (k, v) => setF((o) => ({ ...o, [k]: v }));
  const togglePiece = (p) => set('pieces', f.pieces.includes(p) ? f.pieces.filter((x) => x !== p) : [...f.pieces, p]);

  const send = async () => {
    setErr('');
    try { setDone(await api('/demandes', { method: 'POST', body: f })); }
    catch (e) { setErr(e.message === 'Données invalides' ? "Vérifiez votre nom et un moyen de vous joindre (e-mail ou téléphone)." : e.message); }
  };

  if (done) return (
    <main className="section"><div className="wrap narrow center">
      <CheckCircle2 size={56} color="#16a34a" /><h1 className="h1s">Merci, votre demande est envoyée !</h1>
      <p className="lead dark">Un chef de projet vous rappelle sous 48 h pour fixer une visite.</p>
      {done.estimation?.min && <p className="muted">Estimation indicative : <b>{euro(done.estimation.min)} – {euro(done.estimation.max)}</b>, affinée lors de la visite.</p>}
      <Link to="/" className="btn blue">Retour à l'accueil</Link>
    </div></main>
  );

  return (
    <main className="section alt"><div className="wrap narrow">
      <h1 className="h1s">Votre devis gratuit en 2 minutes</h1>
      <p className="muted">Répondez à quelques questions : un chef de projet vous rappelle sous 48 h.</p>
      <ol className="wizard">{ETAPES.map((e, i) => <li key={e} className={i === step ? 'on' : i < step ? 'ok' : ''}><b>{i < step ? <Check size={13} /> : i + 1}</b>{e}</li>)}</ol>

      <div className="panel">
        {step === 0 && <>
          <h3>Quel type de travaux envisagez-vous ?</h3>
          <div className="choices">{TYPES.map(({ id, label, sub, icon: I }) => (
            <button type="button" key={id} className={`choice ${f.type_travaux === id ? 'on' : ''}`} onClick={() => set('type_travaux', id)}><I size={20} /><b>{label}</b><small>{sub}</small></button>
          ))}</div>
          <h3>Quelles pièces sont concernées ?</h3>
          <div className="chips">{PIECES.map((p) => <button type="button" key={p} className={f.pieces.includes(p) ? 'on' : ''} onClick={() => togglePiece(p)}>{p}</button>)}</div>
          <h3>Surface à rénover : <span className="blue">{f.surface_m2} m²</span></h3>
          <input type="range" min="10" max="200" value={f.surface_m2} onChange={(e) => set('surface_m2', Number(e.target.value))} />
        </>}
        {step === 1 && <>
          <h3>Votre projet</h3>
          <label>Code postal<input value={f.code_postal} onChange={(e) => set('code_postal', e.target.value)} placeholder="75015" /></label>
          <label>Délai souhaité<select value={f.delai} onChange={(e) => set('delai', e.target.value)}><option value="">Choisir</option><option>Dès que possible</option><option>Sous 3 mois</option><option>Dans l'année</option></select></label>
          <label>Budget envisagé<select value={f.budget} onChange={(e) => set('budget', e.target.value)}><option value="">Je ne sais pas encore</option><option>Moins de 10 000 €</option><option>10 000 – 30 000 €</option><option>30 000 – 80 000 €</option><option>Plus de 80 000 €</option></select></label>
          <label>Précisions (facultatif)<textarea rows="4" value={f.message} onChange={(e) => set('message', e.target.value)} /></label>
        </>}
        {step === 2 && <>
          <h3>Photos et plans (facultatif)</h3>
          <div className="drop">L'envoi de photos sera disponible à la prochaine version. Vous pourrez les transmettre lors de la visite ou par e-mail.</div>
        </>}
        {step === 3 && <>
          <h3>Comment vous rappeler ?</h3>
          <label>Nom et prénom<input value={f.nom} onChange={(e) => set('nom', e.target.value)} /></label>
          <div className="two"><label>Téléphone<input type="tel" value={f.telephone} onChange={(e) => set('telephone', e.target.value)} /></label>
            <label>E-mail<input type="email" value={f.email} onChange={(e) => set('email', e.target.value)} /></label></div>
          <p className="fine">Vos données servent uniquement à traiter votre demande (RGPD).</p>
          {err && <p className="error">{err}</p>}
        </>}
        <div className="nav-btns">
          <button type="button" className="btn ghost" disabled={step === 0} onClick={() => setStep(step - 1)}><ArrowLeft size={15} /> Retour</button>
          {step < 3 ? <button type="button" className="btn red" onClick={() => setStep(step + 1)}>Continuer <ArrowRight size={15} /></button>
            : <button type="button" className="btn red" onClick={send}>Envoyer ma demande</button>}
        </div>
      </div>
    </div></main>
  );
}
