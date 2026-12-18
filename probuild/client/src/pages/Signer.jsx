import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import DocPrint from './admin/DocPrint.jsx';
import '../docs.css';

// Page publique : le client relit le devis et le signe avec son doigt ou sa souris.
export default function Signer() {
  const { token } = useParams();
  const [d, setD] = useState(null); const [err, setErr] = useState(''); const [fini, setFini] = useState('');
  const [nom, setNom] = useState(''); const [accord, setAccord] = useState(false); const [trace, setTrace] = useState(false); const [envoi, setEnvoi] = useState(false);
  const cv = useRef(null); const dessin = useRef(false);
  const charger = () => fetch(`/api/signature/${token}`).then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Lien invalide'); setD(j); }).catch((e) => setErr(e.message));
  useEffect(() => { charger(); }, [token]);

  const pos = (e) => { const b = cv.current.getBoundingClientRect(); return [(e.clientX - b.left) * (cv.current.width / b.width), (e.clientY - b.top) * (cv.current.height / b.height)]; };
  const down = (e) => { dessin.current = true; cv.current.setPointerCapture(e.pointerId); const ctx = cv.current.getContext('2d'); const [x, y] = pos(e); ctx.beginPath(); ctx.moveTo(x, y); };
  const move = (e) => { if (!dessin.current) return; const ctx = cv.current.getContext('2d'); ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.strokeStyle = '#0B1B36'; const [x, y] = pos(e); ctx.lineTo(x, y); ctx.stroke(); setTrace(true); };
  const up = () => { dessin.current = false; };
  const effacer = () => { const c = cv.current; c.getContext('2d').clearRect(0, 0, c.width, c.height); setTrace(false); };

  const post = async (action, body) => {
    setErr(''); setEnvoi(true);
    try {
      const r = await fetch(`/api/signature/${token}/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Erreur');
      setFini(action); charger();
    } catch (e) { setErr(e.message); } finally { setEnvoi(false); }
  };
  const signer = (e) => { e.preventDefault(); post('signer', { nom, accord: true, image: cv.current.toDataURL('image/png') }); };

  if (!d) return <main className="sign-page"><p className={err ? 'error' : 'muted'}>{err || 'Chargement…'}</p></main>;
  const signe = d.statut === 'accepte';
  return (
    <main className="sign-page">
      <div className="sign-top"><h1>Devis {d.numero}</h1><p>{d.entreprise.raison_sociale || 'Paris Pro Build'} vous a envoyé ce devis. Relisez-le, puis signez en bas de la page.</p></div>
      <DocPrint kind="devis" d={d} />
      {err && <p className="error" style={{ textAlign: 'center' }}>{err}</p>}
      {signe ? <div className="sign-box ok"><h2>✔ Devis signé</h2><p>Merci. Votre signature a été enregistrée{d.signe_le ? ` le ${new Date(d.signe_le).toLocaleString('fr-FR')}` : ''}. L’entreprise vous contactera pour la suite.</p></div>
        : d.statut === 'refuse' ? <div className="sign-box"><h2>Devis refusé</h2><p>Votre réponse a été transmise à l’entreprise.</p></div>
        : d.statut !== 'envoye' ? <div className="sign-box"><h2>Devis indisponible</h2><p>Ce devis n’est plus ouvert à la signature. Contactez l’entreprise : {d.entreprise.telephone}.</p></div>
        : d.expire ? <div className="sign-box"><h2>Devis expiré</h2><p>La durée de validité est dépassée. Contactez l’entreprise : {d.entreprise.telephone}.</p></div>
        : (
          <form className="sign-box" onSubmit={signer}>
            <h2>Signer ce devis</h2>
            <label>Votre nom et prénom<input required minLength="3" value={nom} onChange={(e) => setNom(e.target.value)} autoComplete="name" /></label>
            <label>Votre signature (dessinez avec le doigt ou la souris)</label>
            <canvas ref={cv} width="640" height="200" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} />
            <button type="button" className="btn ghost" onClick={effacer}>Effacer</button>
            <label className="check"><input type="checkbox" checked={accord} onChange={(e) => setAccord(e.target.checked)} /> Je déclare avoir lu ce devis et je l’accepte : « Bon pour accord ».</label>
            <div className="sign-actions">
              <button className="btn red lg" disabled={envoi || !accord || !trace || nom.trim().length < 3}>Signer le devis</button>
              <button type="button" className="btn ghost" disabled={envoi} onClick={() => confirm('Refuser ce devis ?') && post('refuser')}>Refuser</button>
            </div>
            <small className="muted">Votre nom, la date, l’heure et votre adresse IP sont conservés comme preuve de votre accord.</small>
          </form>
        )}
    </main>
  );
}
