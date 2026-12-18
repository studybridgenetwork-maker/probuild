import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import Logo from '../../components/Logo.jsx';
import { useAuth } from '../../lib/auth.jsx';

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [err, setErr] = useState('');
  if (user) return <Navigate to="/gestion" />;
  const submit = async (e) => {
    e.preventDefault();
    try { await login(email, password); nav('/gestion'); } catch (e2) { setErr(e2.message); }
  };
  return (
    <div className="login"><form onSubmit={submit} className="panel">
      <Logo /><h2>Espace de gestion</h2><p className="muted">Accès réservé à l'équipe Paris Pro Build.</p>
      <label>E-mail<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus /></label>
      <label>Mot de passe<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      {err && <p className="error">{err}</p>}
      <button className="btn blue block">Se connecter</button>
      <p style={{ textAlign: 'center', margin: '12px 0 0' }}><Link to="/gestion/mot-de-passe-oublie">Mot de passe oublié ?</Link></p>
    </form></div>
  );
}
