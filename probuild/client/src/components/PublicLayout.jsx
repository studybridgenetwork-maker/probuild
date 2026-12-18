import { Link, NavLink, Outlet } from 'react-router-dom';
import { Phone, Mail, MapPin } from 'lucide-react';
import Logo from './Logo.jsx';
import { useEntreprise, vide } from '../lib/entreprise.js';

export default function PublicLayout() {
  const E = useEntreprise();
  return (
    <>
      <div className="topbar"><div className="wrap">
        <span><MapPin size={13} /> Paris &amp; Île-de-France · Du lundi au samedi, 8 h – 19 h</span>
        <span><Phone size={13} /> {E.telephone} &nbsp; <Mail size={13} /> {E.email}</span>
      </div></div>
      <header className="site-header"><div className="wrap">
        <Link to="/"><Logo /></Link>
        <nav>
          <NavLink to="/" end>Accueil</NavLink>
          <a href="/#services">Services</a>
          <a href="/#realisations">Réalisations</a>
          <a href="/#methode">L'entreprise</a>
          <NavLink to="/recrutement">On recrute</NavLink>
          <a href="/#contact">Contact</a>
        </nav>
        <div className="actions">
          <Link to="/gestion/connexion" className="btn ghost">Espace équipe</Link>
          <Link to="/devis" className="btn red">Devis gratuit</Link>
        </div>
      </div></header>
      <Outlet />
      <footer id="contact" className="site-footer"><div className="wrap">
        <div><Logo light /><p>Rénovation et construction à Paris et en Île-de-France. Confiez-nous vos projets de rénovation !</p></div>
        <div><h4>Services</h4><a href="/#services">Rénovation complète</a><a href="/#services">Salle de bain &amp; cuisine</a><a href="/#services">Extension</a><a href="/#services">Maçonnerie</a></div>
        <div><h4>Contact</h4><span>{E.telephone}</span><span>{E.email}</span>{!vide(E.adresse) && <span>{E.adresse}</span>}<Link to="/recrutement">On recrute</Link></div>
      </div>
      <div className="wrap legal">© {new Date().getFullYear()} {E.nom}{!vide(E.siret) && <> · SIRET {E.siret}</>} · <Link to="/mentions-legales" style={{ color: 'inherit' }}>Mentions légales</Link> · <Link to="/confidentialite" style={{ color: 'inherit' }}>Confidentialité</Link> · <Link to="/cookies" style={{ color: 'inherit' }}>Cookies</Link></div></footer>
    </>
  );
}
