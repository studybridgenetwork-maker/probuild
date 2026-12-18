import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Logo from '../../components/Logo.jsx';
import { api } from '../../lib/api.js';

const Cadre = ({ titre, children }) => <div className="login"><div className="panel"><Logo /><h2>{titre}</h2>{children}</div></div>;

export function MotDePasseOublie() {
  const [email, setEmail] = useState(''); const [fait, setFait] = useState(false); const [err, setErr] = useState('');
  const submit = async (e) => { e.preventDefault(); setErr(''); try { await api('/auth/mot-de-passe-oublie', { method: 'POST', body: { email } }); setFait(true); } catch (e2) { setErr(e2.message); } };
  return (
    <Cadre titre="Mot de passe oublié">
      {fait ? <><p>Si cette adresse correspond à un compte, un e-mail avec un lien de réinitialisation vient d’être envoyé. Le lien est valable 1 heure.</p><Link to="/gestion/connexion" className="btn ghost block">Retour à la connexion</Link></>
        : <form onSubmit={submit}><p className="muted">Saisissez l’e-mail de votre compte. Nous vous envoyons un lien pour choisir un nouveau mot de passe.</p>
          <label>E-mail<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus /></label>
          {err && <p className="error">{err}</p>}
          <button className="btn blue block">Envoyer le lien</button>
          <p style={{ textAlign: 'center' }}><Link to="/gestion/connexion">Retour à la connexion</Link></p></form>}
    </Cadre>
  );
}

export function Reinitialiser() {
  const { token } = useParams(); const nav = useNavigate();
  const [p1, setP1] = useState(''); const [p2, setP2] = useState(''); const [err, setErr] = useState(''); const [fait, setFait] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (p1 !== p2) return setErr('Les deux mots de passe ne sont pas identiques');
    try { await api('/auth/reinitialiser', { method: 'POST', body: { token, password: p1 } }); setFait(true); setTimeout(() => nav('/gestion/connexion'), 2500); } catch (e2) { setErr(e2.message); }
  };
  return (
    <Cadre titre="Nouveau mot de passe">
      {fait ? <p>✔ Mot de passe modifié. Redirection vers la connexion…</p>
        : <form onSubmit={submit}><p className="muted">Choisissez un mot de passe d’au moins 10 caractères.</p>
          <label>Nouveau mot de passe<input type="password" required minLength="10" value={p1} onChange={(e) => setP1(e.target.value)} autoFocus autoComplete="new-password" /></label>
          <label>Confirmer<input type="password" required minLength="10" value={p2} onChange={(e) => setP2(e.target.value)} autoComplete="new-password" /></label>
          {err && <p className="error">{err} {err.includes('lien') && <Link to="/gestion/mot-de-passe-oublie">Refaire une demande</Link>}</p>}
          <button className="btn blue block">Enregistrer</button></form>}
    </Cadre>
  );
}

export function Compte() {
  const [f, setF] = useState({ actuel: '', nouveau: '', confirm: '' }); const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setOk('');
    if (f.nouveau !== f.confirm) return setErr('Les deux nouveaux mots de passe ne sont pas identiques');
    try { await api('/auth/changer-mot-de-passe', { method: 'POST', body: { actuel: f.actuel, nouveau: f.nouveau } }); setOk('Mot de passe modifié.'); setF({ actuel: '', nouveau: '', confirm: '' }); } catch (e2) { setErr(e2.message); }
  };
  return (
    <>
      <div className="head-row"><h1 className="h1a">Mon compte</h1></div>
      <form className="panel" onSubmit={submit} style={{ maxWidth: 480 }}>
        <h3>Changer mon mot de passe</h3>
        <label>Mot de passe actuel<input type="password" required value={f.actuel} onChange={(e) => setF({ ...f, actuel: e.target.value })} autoComplete="current-password" /></label>
        <label>Nouveau mot de passe (10 caractères minimum)<input type="password" required minLength="10" value={f.nouveau} onChange={(e) => setF({ ...f, nouveau: e.target.value })} autoComplete="new-password" /></label>
        <label>Confirmer le nouveau mot de passe<input type="password" required minLength="10" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} autoComplete="new-password" /></label>
        {err && <p className="error">{err}</p>}{ok && <p style={{ color: '#17803d' }}>{ok}</p>}
        <button className="btn blue">Enregistrer</button>
      </form>
    </>
  );
}
