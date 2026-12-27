import { Link, NavLink, Navigate, Outlet } from 'react-router-dom';
import { LayoutGrid, Inbox, Users, FileText, Receipt, Hammer, CalendarDays, HardHat, Wrench, Boxes, Truck, Briefcase, Globe, Settings, LogOut, ExternalLink } from 'lucide-react';
import Logo from '../../components/Logo.jsx';
import { useAuth } from '../../lib/auth.jsx';

const NAV = [
  ['Pilotage', [['/gestion', 'Tableau de bord', LayoutGrid, true], ['/gestion/demandes', 'Demandes', Inbox]]],
  ['Commercial', [['/gestion/clients', 'Clients', Users], ['/gestion/devis', 'Devis', FileText], ['/gestion/factures', 'Factures', Receipt]]],
  ['Terrain', [['/gestion/chantiers', 'Chantiers', Hammer], ['/gestion/planning', 'Planning', CalendarDays], ['/gestion/employes', 'Employés', HardHat], ['/gestion/recrutement', 'Recrutement', Briefcase],
    ['/gestion/materiel', 'Matériel & engins', Wrench], ['/gestion/stock', 'Matériaux & stock', Boxes], ['/gestion/fournisseurs', 'Fournisseurs', Truck]]],
  ['Site web', [['/', 'Voir le site', ExternalLink], ['/gestion/contenu', 'Contenu du site', Globe], ['/gestion/parametres', 'Paramètres', Settings]]],
];

export default function AdminLayout() {
  const { user, ready, logout } = useAuth();
  if (!ready) return null;
  if (!user) return <Navigate to="/gestion/connexion" />;
  return (
    <div className="admin">
      <aside>
        <Link to="/" title="Retour au site"><Logo light /></Link>
        {NAV.map(([title, items]) => (
          <div key={title}><h6>{title}</h6>
            {items.map(([to, label, Icon, end]) => <NavLink key={to} to={to} end={end}><Icon size={15} />{label}</NavLink>)}
          </div>
        ))}
        <div className="me"><span className="av">{user.nom?.[0] || 'G'}</span><NavLink to="/gestion/compte" title="Mon compte" style={{ color: '#fff', padding: 0, background: 'none' }}><b>{user.nom}</b><small>{user.role === 'admin' ? 'Administrateur' : user.role} · Mon compte</small></NavLink>
          <button onClick={logout} title="Se déconnecter"><LogOut size={15} /></button></div>
      </aside>
      <section className="content"><Outlet /></section>
    </div>
  );
}
