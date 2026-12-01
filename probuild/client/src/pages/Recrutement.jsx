import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, ArrowRight, Briefcase, FileText, UserCheck, Send } from 'lucide-react';
import { api } from '../lib/api.js';
import { CONTRATS } from '../lib/labels.js';

export default function Recrutement() {
  const [offres, setOffres] = useState(null);
  useEffect(() => { api('/recrutement/offres').then(setOffres).catch(() => setOffres([])); }, []);

  return (
    <main>
      <section className="page-hero"><div className="wrap">
        <span className="eyebrow">On recrute</span>
        <h1>Rejoignez l'équipe Paris Pro Build</h1>
        <p className="lead">Découvrez nos fiches de poste et postulez en quelques minutes, avec ou sans CV.</p>
      </div></section>

      <section className="section alt"><div className="wrap">
        <h2>Nos offres</h2>
        {offres === null && <p className="muted">Chargement…</p>}
        {offres?.length === 0 && <p className="muted">Aucune offre n'est ouverte pour le moment. Vous pouvez tout de même nous envoyer une candidature spontanée.</p>}
        <div className="jobs">
          {offres?.map((o) => (
            <Link to={`/recrutement/${o.id}`} className="card job" key={o.id}>
              <div className="job-top"><span className="badge">{CONTRATS[o.type_contrat]}</span>{o.salaire && <small>{o.salaire}</small>}</div>
              <h4>{o.titre}</h4>
              <p className="loc"><MapPin size={14} /> {o.lieu}</p>
              <p>{o.resume}</p>
              <em>Voir la fiche de poste <ArrowRight size={13} /></em>
            </Link>
          ))}
          <Link to="/recrutement/spontanee" className="card job spont">
            <div className="job-top"><span className="badge dark">Spontanée</span></div>
            <h4>Candidature spontanée</h4>
            <p>Votre métier ne figure pas dans nos offres ? Présentez-vous, nous gardons votre profil.</p>
            <em>Envoyer ma candidature <ArrowRight size={13} /></em>
          </Link>
        </div>
      </div></section>

      <section className="section"><div className="wrap">
        <h2>Comment postuler</h2>
        <ol className="steps three">
          <li><b><FileText size={16} /></b><h4>Choisissez une offre</h4><p>Lisez la fiche de poste : missions, profil recherché, avantages.</p></li>
          <li><b><Send size={16} /></b><h4>Envoyez votre candidature</h4><p>Un court formulaire et votre CV (PDF, DOC ou DOCX).</p></li>
          <li><b><UserCheck size={16} /></b><h4>Nous vous recontactons</h4><p>Si votre profil correspond, nous vous proposons un entretien.</p></li>
        </ol>
      </div></section>
    </main>
  );
}
