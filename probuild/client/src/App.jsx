import { Routes, Route, Navigate } from 'react-router-dom';
import PublicLayout from './components/PublicLayout.jsx';
import Home from './pages/Home.jsx';
import Devis from './pages/Devis.jsx';
import Recrutement from './pages/Recrutement.jsx';
import Offre from './pages/Offre.jsx';
import AdminRecrutement from './pages/admin/Recrutement.jsx';
import Login from './pages/admin/Login.jsx';
import AdminLayout from './pages/admin/AdminLayout.jsx';
import Dashboard from './pages/admin/Dashboard.jsx';
import Bientot from './pages/admin/Bientot.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/devis" element={<Devis />} />
        <Route path="/recrutement" element={<Recrutement />} />
        <Route path="/recrutement/:id" element={<Offre />} />
      </Route>
      <Route path="/gestion/connexion" element={<Login />} />
      <Route path="/gestion" element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="recrutement" element={<AdminRecrutement />} />
        {['demandes', 'clients', 'devis', 'factures', 'chantiers', 'planning', 'employes', 'materiel', 'stock', 'fournisseurs', 'contenu', 'parametres'].map((p) => (
          <Route key={p} path={p} element={<Bientot />} />
        ))}
      </Route>
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}
