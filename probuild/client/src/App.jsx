import { Routes, Route, Navigate } from 'react-router-dom';
import PublicLayout from './components/PublicLayout.jsx';
import Home from './pages/Home.jsx';
import Devis from './pages/Devis.jsx';
import Recrutement from './pages/Recrutement.jsx';
import Offre from './pages/Offre.jsx';
import { MentionsLegales, Confidentialite, Cookies } from './pages/Legal.jsx';
import AdminRecrutement from './pages/admin/Recrutement.jsx';
import Login from './pages/admin/Login.jsx';
import AdminLayout from './pages/admin/AdminLayout.jsx';
import Dashboard from './pages/admin/Dashboard.jsx';
import Bientot from './pages/admin/Bientot.jsx';
import Clients from './pages/admin/Clients.jsx';
import Chantiers from './pages/admin/Chantiers.jsx';
import ChantierEdit from './pages/admin/ChantierEdit.jsx';
import ChantierDetail from './pages/admin/ChantierDetail.jsx';
import Employes from './pages/admin/Employes.jsx';
import Materiel from './pages/admin/Materiel.jsx';
import Stock from './pages/admin/Stock.jsx';
import Fournisseurs from './pages/admin/Fournisseurs.jsx';
import Planning from './pages/admin/Planning.jsx';
import DevisListe from './pages/admin/DevisListe.jsx';
import DevisEdit from './pages/admin/DevisEdit.jsx';
import DevisVue from './pages/admin/DevisVue.jsx';
import Factures from './pages/admin/Factures.jsx';
import FactureDetail from './pages/admin/FactureDetail.jsx';
import Signer from './pages/Signer.jsx';
import Demandes from './pages/admin/Demandes.jsx';
import { MotDePasseOublie, Reinitialiser, Compte } from './pages/admin/MotDePasse.jsx';
import Parametres from './pages/admin/Parametres.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/devis" element={<Devis />} />
        <Route path="/recrutement" element={<Recrutement />} />
        <Route path="/recrutement/:id" element={<Offre />} />
        <Route path="/mentions-legales" element={<MentionsLegales />} />
        <Route path="/confidentialite" element={<Confidentialite />} />
        <Route path="/cookies" element={<Cookies />} />
      </Route>
      <Route path="/signer/:token" element={<Signer />} />
      <Route path="/gestion/connexion" element={<Login />} />
      <Route path="/gestion/mot-de-passe-oublie" element={<MotDePasseOublie />} />
      <Route path="/gestion/reinitialiser/:token" element={<Reinitialiser />} />
      <Route path="/gestion" element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="recrutement" element={<AdminRecrutement />} />
        <Route path="demandes" element={<Demandes />} />
        <Route path="clients" element={<Clients />} />
        <Route path="chantiers" element={<Chantiers />} />
        <Route path="chantiers/nouveau" element={<ChantierEdit />} />
        <Route path="chantiers/:id" element={<ChantierDetail />} />
        <Route path="chantiers/:id/modifier" element={<ChantierEdit />} />
        <Route path="planning" element={<Planning />} />
        <Route path="employes" element={<Employes />} />
        <Route path="materiel" element={<Materiel />} />
        <Route path="stock" element={<Stock />} />
        <Route path="fournisseurs" element={<Fournisseurs />} />
        <Route path="devis" element={<DevisListe />} />
        <Route path="devis/nouveau" element={<DevisEdit />} />
        <Route path="devis/:id" element={<DevisVue />} />
        <Route path="devis/:id/modifier" element={<DevisEdit />} />
        <Route path="factures" element={<Factures />} />
        <Route path="factures/:id" element={<FactureDetail />} />
        <Route path="compte" element={<Compte />} />
        <Route path="parametres" element={<Parametres />} />
        {['contenu'].map((p) => (
          <Route key={p} path={p} element={<Bientot />} />
        ))}
      </Route>
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}
