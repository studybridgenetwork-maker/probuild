import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Clock, HardHat, ArrowRight, Home as HomeIcon, Bath, Hammer, BrickWall, Layers, Paintbrush, Key } from 'lucide-react';
import { api, euro } from '../lib/api.js';

export const TYPES = [
  { id: 'renovation', label: 'Rénovation complète', sub: 'Appartement, maison', icon: HomeIcon },
  { id: 'salle_de_bain', label: 'Salle de bain', sub: 'Création ou rénovation', icon: Bath },
  { id: 'cuisine', label: 'Cuisine', sub: 'Pose et aménagement', icon: Paintbrush },
  { id: 'extension', label: 'Extension', sub: 'Surélévation, véranda', icon: Hammer },
  { id: 'maconnerie', label: 'Maçonnerie', sub: 'Murs, dalles, ouvertures', icon: BrickWall },
  { id: 'toiture', label: 'Toiture & façade', sub: 'Couverture, ravalement', icon: Layers },
];

// Cartes « Nos savoir-faire » : les types de travaux + une offre clé en main (renvoie vers le formulaire de devis)
const SERVICES = [
  ...TYPES,
  { id: 'cle_en_main', label: 'Conception, suivi, réalisation', sub: 'Dossier clé en main', icon: Key, to: '/devis' },
];

function Estimation() {
  const nav = useNavigate();
  const [f, setF] = useState({ type_travaux: 'renovation', surface_m2: 65, code_postal: '', delai: '' });
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault(); setErr('');
    try { setRes(await api('/demandes/estimation', { method: 'POST', body: { type_travaux: f.type_travaux, surface_m2: f.surface_m2 } })); }
    catch { setErr("Estimation indisponible, demandez directement un devis."); }
  };

  return (
    <form className="estim" onSubmit={submit}>
      <h3>Estimez votre projet</h3><p className="muted">Une première fourchette de prix en 30 secondes.</p>
      <label>Type de travaux<select value={f.type_travaux} onChange={set('type_travaux')}>{TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
      <div className="two">
        <label>Surface (m²)<input type="number" min="1" max="2000" value={f.surface_m2} onChange={set('surface_m2')} /></label>
        <label>Code postal<input placeholder="750.." value={f.code_postal} onChange={set('code_postal')} /></label>
      </div>
      <label>Délai souhaité<select value={f.delai} onChange={set('delai')}><option value="">Choisir</option><option>Dès que possible</option><option>Sous 3 mois</option><option>Dans l'année</option></select></label>
      {res ? (
        <div className="result">
          <small>Estimation indicative</small>
          <strong>{euro(res.min)} – {euro(res.max)}</strong>
          <button type="button" className="btn red" onClick={() => nav(`/devis?type=${f.type_travaux}&surface=${f.surface_m2}&cp=${f.code_postal}`)}>Affiner et demander mon devis <ArrowRight size={15} /></button>
        </div>
      ) : <button className="btn blue block">Obtenir mon estimation <ArrowRight size={15} /></button>}
      {err && <p className="error">{err}</p>}
      <p className="fine"><ShieldCheck size={13} /> Gratuit et sans engagement</p>
    </form>
  );
}

const STEPS = [
  ['Visite', 'Un chef de projet étudie votre projet sur place.'], ['Devis détaillé', 'Chiffrage poste par poste, signé en ligne.'],
  ['Planning', 'Dates fixées et équipe désignée dès la signature.'], ['Travaux', "Suivi en direct et un interlocuteur unique."], ['Livraison', 'Réception des travaux et remise des clés.'],
];

export default function Home() {
  return (
    <main>
      <section className="hero"><div className="wrap hero-grid">
        <div>
          <span className="eyebrow">Rénovation · Construction · Paris</span>
          <h1>Entreprise générale du bâtiment <u>tous corps d’état (TCE)</u></h1>
          <p className="lead">Appartements, maisons, locaux professionnels : une seule équipe, du premier rendez-vous à la remise des clés. Planning tenu, chantier propre, prix annoncé.</p>
          <div className="row"><Link to="/devis" className="btn red lg">Demander un devis gratuit <ArrowRight size={16} /></Link><a href="#realisations" className="btn outline lg">Voir nos réalisations</a></div>
          <ul className="badges"><li><ShieldCheck size={16} /> Garantie décennale</li><li><Clock size={16} /> Devis sous 48 h</li><li><HardHat size={16} /> Artisans qualifiés</li></ul>
        </div>
        <Estimation />
      </div></section>

      <section className="stats"><div className="wrap">
        {[['XX+', 'chantiers livrés'], ['XX ans', "d'expérience à Paris"], ['XX', 'artisans dans l\'équipe'], ['X,X/5', 'note Google']].map(([a, b]) => <div key={b}><b>{a}</b><span>{b}</span></div>)}
      </div></section>

      <section id="services" className="section"><div className="wrap">
        <span className="eyebrow dark">Nos savoir-faire</span><h2>Tous les corps de métier, un seul interlocuteur</h2>
        <div className="cards">{SERVICES.map(({ id, label, sub, icon: I, to }) => (
          <Link to={to || `/devis?type=${id}`} key={id} className="card svc"><span className="ico"><I size={20} /></span><h4>{label}</h4><p>{sub}</p><em>En savoir plus <ArrowRight size={13} /></em></Link>
        ))}</div>
      </div></section>

      <section id="realisations" className="section alt"><div className="wrap">
        <span className="eyebrow dark">Réalisations</span><h2>Avant / après : nos derniers chantiers</h2>
        <div className="cards three">{['Cuisine ouverte · Paris 15e', 'Extension vitrée · Hauts-de-Seine', 'Boutique sur rue · Paris 11e'].map((t) => (
          <div className="card proj" key={t}><div className="ph">photo avant / après</div><h4>{t}</h4></div>
        ))}</div>
        <p className="muted small">Les photos réelles des chantiers Paris Pro Build seront ajoutées ici.</p>
      </div></section>

      <section id="methode" className="section"><div className="wrap">
        <span className="eyebrow dark">Notre méthode</span><h2>Votre chantier en 5 étapes, sans surprise</h2>
        <ol className="steps">{STEPS.map(([t, d], i) => <li key={t}><b className={i === 4 ? 'on' : ''}>{i + 1}</b><h4>{t}</h4><p>{d}</p></li>)}</ol>
      </div></section>

      <section className="section jobs-banner"><div className="wrap">
        <div><span className="eyebrow dark">On recrute</span><h2>Rejoignez l'équipe Paris Pro Build</h2><p className="muted">Consultez nos fiches de poste et postulez en ligne.</p></div>
        <Link to="/recrutement" className="btn blue lg">Voir les offres <ArrowRight size={16} /></Link>
      </div></section>

      <section className="cta"><div className="wrap">
        <div><h2>Un projet de rénovation ? Parlons-en.</h2><p>Visite et devis détaillé gratuits. Réponse sous 48 h.</p></div>
        <Link to="/devis" className="btn white lg">Demander mon devis</Link>
      </div></section>
    </main>
  );
}
