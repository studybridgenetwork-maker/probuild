import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Pencil, Trash2 } from 'lucide-react';
import { api, upload, euro, getToken } from '../../lib/api.js';
import { useAuth } from '../../lib/auth.jsx';
import { STATUTS, CATEGORIES, GRAVITES, ROLES, fmtDate, aujourdhui } from '../../lib/chantiers.js';
import { Budget } from './Chantiers.jsx';
import '../../chantiers.css';

const Err = ({ m }) => (m ? <p className="error">{m}</p> : null);

// ---------- Résumé ----------
function Resume({ c, reload }) {
  const [err, setErr] = useState('');
  const changer = async (e) => {
    try { await api(`/chantiers/${c.id}/statut`, { method: 'PATCH', body: { statut: e.target.value } }); reload(); } catch (e2) { setErr(e2.message); }
  };
  return (
    <div className="panel">
      <Err m={err} />
      <div className="ch-grid">
        <div className="ch-kpi"><small>Client</small><b>{c.client_nom || '—'}</b></div>
        <div className="ch-kpi"><small>Adresse</small><b>{c.adresse || '—'}</b></div>
        <div className="ch-kpi"><small>Chef de chantier</small><b>{c.chef_nom || '—'}</b></div>
        <div className="ch-kpi"><small>Avancement</small><b>{c.avancement_pct ?? 0} %</b></div>
        <div className="ch-kpi"><small>Début</small><b>{fmtDate(c.date_debut)}</b></div>
        <div className="ch-kpi"><small>Fin prévue</small><b>{fmtDate(c.date_fin_prevue)}</b></div>
        <div className="ch-kpi"><small>Statut</small>
          {c.droits.gerer ? (
            <select value={c.statut} onChange={changer}>
              {Object.entries(STATUTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          ) : <b>{STATUTS[c.statut]}</b>}
        </div>
      </div>
      {c.droits.budget && (
        <div style={{ marginTop: 18 }}>
          <div className="ch-grid">
            <div className="ch-kpi"><small>Budget prévu</small><b>{euro(c.budget)}</b></div>
            <div className="ch-kpi"><small>Dépensé</small><b>{euro(c.depense)}</b></div>
            <div className="ch-kpi"><small>Reste</small><b>{euro((c.budget || 0) - (c.depense || 0))}</b></div>
          </div>
          <div style={{ marginTop: 10 }}><Budget budget={c.budget} depense={c.depense} /></div>
        </div>
      )}
      {c.notes && <p style={{ marginTop: 16, whiteSpace: 'pre-wrap' }}>{c.notes}</p>}
    </div>
  );
}

// ---------- Équipe ----------
function Equipe({ c, reload }) {
  const [users, setUsers] = useState([]);
  const [sel, setSel] = useState(c.equipe.map((m) => m.id));
  const [err, setErr] = useState('');
  useEffect(() => { if (c.droits.gestion) api('/chantiers/utilisateurs').then(setUsers).catch((e) => setErr(e.message)); }, [c.droits.gestion]);
  const toggle = (id) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  const save = async () => {
    setErr('');
    try { await api(`/chantiers/${c.id}/equipe`, { method: 'PUT', body: { user_ids: sel } }); reload(); } catch (e) { setErr(e.message); }
  };
  return (
    <div className="panel">
      <Err m={err} />
      {c.droits.gestion ? (
        <>
          <h3>Équipe affectée</h3>
          <div className="ch-checks">
            {users.map((u) => (
              <label key={u.id}><input type="checkbox" checked={sel.includes(u.id)} onChange={() => toggle(u.id)} />{u.nom} <small className="muted">({ROLES[u.role] || u.role})</small></label>
            ))}
          </div>
          <button className="btn blue" onClick={save}>Enregistrer l’équipe</button>
        </>
      ) : c.equipe.length === 0 ? <p className="muted">Aucun membre affecté.</p> : (
        <ul>{c.equipe.map((m) => <li key={m.id}>{m.nom} <small className="muted">({ROLES[m.role] || m.role})</small></li>)}</ul>
      )}
    </div>
  );
}

// ---------- Dépenses ----------
function Depenses({ c, reload }) {
  const VIDE = { date_depense: aujourdhui(), libelle: '', categorie: 'materiaux', montant: '' };
  const [liste, setListe] = useState([]);
  const [f, setF] = useState(VIDE);
  const [err, setErr] = useState('');
  const load = useCallback(() => api(`/chantiers/${c.id}/depenses`).then(setListe).catch((e) => setErr(e.message)), [c.id]);
  useEffect(() => { load(); }, [load]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const add = async (e) => {
    e.preventDefault(); setErr('');
    try { await api(`/chantiers/${c.id}/depenses`, { method: 'POST', body: f }); setF(VIDE); load(); reload(); } catch (e2) { setErr(e2.message); }
  };
  const del = async (d) => {
    if (!confirm(`Supprimer la dépense « ${d.libelle} » ?`)) return;
    try { await api(`/chantiers/${c.id}/depenses/${d.id}`, { method: 'DELETE' }); load(); reload(); } catch (e2) { setErr(e2.message); }
  };
  return (
    <div className="panel">
      <Err m={err} />
      <form onSubmit={add}>
        <div className="form-grid">
          <label>Date<input type="date" required value={f.date_depense} onChange={set('date_depense')} /></label>
          <label>Libellé<input required value={f.libelle} onChange={set('libelle')} /></label>
          <label>Catégorie
            <select value={f.categorie} onChange={set('categorie')}>{Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </label>
          <label>Montant (€)<input type="number" min="0.01" step="0.01" required value={f.montant} onChange={set('montant')} /></label>
        </div>
        <button className="btn blue" style={{ marginTop: 10 }}>Ajouter la dépense</button>
      </form>
      {liste.length > 0 && (
        <div className="ch-wrap" style={{ marginTop: 16 }}>
          <table className="ch-table">
            <thead><tr><th>Date</th><th>Libellé</th><th>Catégorie</th><th>Montant</th><th /></tr></thead>
            <tbody>
              {liste.map((d) => (
                <tr key={d.id}>
                  <td>{fmtDate(d.date_depense)}</td><td>{d.libelle}</td><td>{CATEGORIES[d.categorie]}</td><td>{euro(d.montant)}</td>
                  <td><button className="btn ghost" onClick={() => del(d)} title="Supprimer"><Trash2 size={14} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------- Photos ----------
function Photo({ chId, p }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let url = '';
    let vivant = true;
    fetch(`/api/chantiers/${chId}/photos/${p.id}/fichier`, { headers: { Authorization: `Bearer ${getToken()}` } })
      .then((r) => (r.ok ? r.blob() : Promise.reject()))
      .then((b) => { if (vivant) { url = URL.createObjectURL(b); setSrc(url); } })
      .catch(() => {});
    return () => { vivant = false; if (url) URL.revokeObjectURL(url); };
  }, [chId, p.id]);
  return src ? <a href={src} target="_blank" rel="noreferrer"><img src={src} alt={p.legende || 'Photo du chantier'} /></a> : <img alt="" />;
}

function Photos({ c }) {
  const [liste, setListe] = useState([]);
  const [fichier, setFichier] = useState(null);
  const [legende, setLegende] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const load = useCallback(() => api(`/chantiers/${c.id}/photos`).then(setListe).catch((e) => setErr(e.message)), [c.id]);
  useEffect(() => { load(); }, [load]);
  const envoyer = async (e) => {
    e.preventDefault(); if (!fichier) return;
    setErr(''); setBusy(true);
    try {
      const fd = new FormData();
      fd.append('photo', fichier); fd.append('legende', legende);
      await upload(`/chantiers/${c.id}/photos`, fd);
      setFichier(null); setLegende(''); e.target.reset(); load();
    } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };
  const del = async (p) => {
    if (!confirm('Supprimer cette photo ?')) return;
    try { await api(`/chantiers/${c.id}/photos/${p.id}`, { method: 'DELETE' }); load(); } catch (e2) { setErr(e2.message); }
  };
  return (
    <div className="panel">
      <Err m={err} />
      <form onSubmit={envoyer}>
        <div className="form-grid">
          <label>Photo (JPEG, PNG, WebP — 8 Mo max)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFichier(e.target.files[0] || null)} /></label>
          <label>Légende<input value={legende} maxLength={255} onChange={(e) => setLegende(e.target.value)} /></label>
        </div>
        <button className="btn blue" style={{ marginTop: 10 }} disabled={!fichier || busy}>{busy ? 'Envoi…' : 'Ajouter la photo'}</button>
      </form>
      {liste.length === 0 ? <p className="muted" style={{ marginTop: 14 }}>Aucune photo pour le moment.</p> : (
        <div className="ch-photos">
          {liste.map((p) => (
            <figure key={p.id}>
              <Photo chId={c.id} p={p} />
              <figcaption>
                {p.legende || <span className="muted">Sans légende</span>}
                <span className="ch-sub">{fmtDate(p.date_photo)} · {p.auteur || '—'}</span>
                {(c.droits.gerer || p.mien) && <button className="btn ghost" style={{ marginTop: 4 }} onClick={() => del(p)} title="Supprimer"><Trash2 size={13} /></button>}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- Comptes rendus ----------
function ComptesRendus({ c }) {
  const VIDE = { date_cr: aujourdhui(), meteo: '', effectif: '', travaux: '', remarques: '' };
  const [liste, setListe] = useState([]);
  const [f, setF] = useState(VIDE);
  const [err, setErr] = useState('');
  const load = useCallback(() => api(`/chantiers/${c.id}/comptes-rendus`).then(setListe).catch((e) => setErr(e.message)), [c.id]);
  useEffect(() => { load(); }, [load]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const add = async (e) => {
    e.preventDefault(); setErr('');
    try { await api(`/chantiers/${c.id}/comptes-rendus`, { method: 'POST', body: f }); setF(VIDE); load(); } catch (e2) { setErr(e2.message); }
  };
  const del = async (k) => {
    if (!confirm('Supprimer ce compte rendu ?')) return;
    try { await api(`/chantiers/${c.id}/comptes-rendus/${k.id}`, { method: 'DELETE' }); load(); } catch (e2) { setErr(e2.message); }
  };
  return (
    <div className="panel">
      <Err m={err} />
      <form onSubmit={add}>
        <div className="form-grid">
          <label>Date<input type="date" required value={f.date_cr} onChange={set('date_cr')} /></label>
          <label>Météo<input value={f.meteo} onChange={set('meteo')} placeholder="Ensoleillé, pluie…" /></label>
          <label>Effectif présent<input type="number" min="0" value={f.effectif} onChange={set('effectif')} /></label>
        </div>
        <label>Travaux réalisés<textarea rows="3" required value={f.travaux} onChange={set('travaux')} /></label>
        <label>Remarques<textarea rows="2" value={f.remarques} onChange={set('remarques')} /></label>
        <button className="btn blue" style={{ marginTop: 10 }}>Ajouter le compte rendu</button>
      </form>
      <div style={{ marginTop: 16 }}>
        {liste.length === 0 && <p className="muted">Aucun compte rendu pour le moment.</p>}
        {liste.map((k) => (
          <div className="ch-item" key={k.id}>
            <div className="ch-meta">
              <b style={{ color: '#0b1f3a' }}>{fmtDate(k.date_cr)}</b>
              {k.meteo && <span>{k.meteo}</span>}
              {k.effectif != null && <span>{k.effectif} pers.</span>}
              <span>{k.auteur || '—'}</span>
              {(c.droits.gerer || k.mien) && <button className="btn ghost" onClick={() => del(k)} title="Supprimer"><Trash2 size={13} /></button>}
            </div>
            <p>{k.travaux}</p>
            {k.remarques && <p className="muted">{k.remarques}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- Incidents ----------
function Incidents({ c }) {
  const VIDE = { date_incident: aujourdhui(), gravite: 'faible', description: '' };
  const [liste, setListe] = useState([]);
  const [f, setF] = useState(VIDE);
  const [err, setErr] = useState('');
  const load = useCallback(() => api(`/chantiers/${c.id}/incidents`).then(setListe).catch((e) => setErr(e.message)), [c.id]);
  useEffect(() => { load(); }, [load]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const add = async (e) => {
    e.preventDefault(); setErr('');
    try { await api(`/chantiers/${c.id}/incidents`, { method: 'POST', body: f }); setF(VIDE); load(); } catch (e2) { setErr(e2.message); }
  };
  const statut = async (i, s) => {
    try { await api(`/chantiers/${c.id}/incidents/${i.id}`, { method: 'PATCH', body: { statut: s } }); load(); } catch (e2) { setErr(e2.message); }
  };
  const del = async (i) => {
    if (!confirm('Supprimer cet incident ?')) return;
    try { await api(`/chantiers/${c.id}/incidents/${i.id}`, { method: 'DELETE' }); load(); } catch (e2) { setErr(e2.message); }
  };
  return (
    <div className="panel">
      <Err m={err} />
      <form onSubmit={add}>
        <div className="form-grid">
          <label>Date<input type="date" required value={f.date_incident} onChange={set('date_incident')} /></label>
          <label>Gravité
            <select value={f.gravite} onChange={set('gravite')}>{Object.entries(GRAVITES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </label>
        </div>
        <label>Description<textarea rows="3" required value={f.description} onChange={set('description')} /></label>
        <button className="btn blue" style={{ marginTop: 10 }}>Signaler l’incident</button>
      </form>
      <div style={{ marginTop: 16 }}>
        {liste.length === 0 && <p className="muted">Aucun incident signalé.</p>}
        {liste.map((i) => (
          <div className="ch-item" key={i.id}>
            <div className="ch-meta">
              <b style={{ color: '#0b1f3a' }}>{fmtDate(i.date_incident)}</b>
              <span className={`ch-badge ${i.gravite}`}>{GRAVITES[i.gravite]}</span>
              <span className={`ch-badge ${i.statut}`}>{i.statut === 'ouvert' ? 'Ouvert' : 'Résolu'}</span>
              <span>{i.auteur || '—'}</span>
              {c.droits.gerer && (
                <>
                  <button className="btn ghost" onClick={() => statut(i, i.statut === 'ouvert' ? 'resolu' : 'ouvert')}>{i.statut === 'ouvert' ? 'Marquer résolu' : 'Rouvrir'}</button>
                  <button className="btn ghost" onClick={() => del(i)} title="Supprimer"><Trash2 size={13} /></button>
                </>
              )}
            </div>
            <p>{i.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- Page ----------
export default function ChantierDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const [c, setC] = useState(null);
  const [onglet, setOnglet] = useState('resume');
  const [err, setErr] = useState('');
  const reload = useCallback(() => api(`/chantiers/${id}`).then(setC).catch((e) => setErr(e.message)), [id]);
  useEffect(() => { reload(); }, [reload]);

  const supprimer = async () => {
    if (!confirm(`Supprimer définitivement le chantier « ${c.nom} » et toutes ses données ?`)) return;
    try { await api(`/chantiers/${id}`, { method: 'DELETE' }); nav('/gestion/chantiers'); } catch (e) { setErr(e.message); }
  };

  if (err && !c) return <div className="panel"><p className="error">{err}</p><Link to="/gestion/chantiers">← Retour aux chantiers</Link></div>;
  if (!c) return null;

  const ONGLETS = [['resume', 'Résumé'], ['equipe', 'Équipe'], ...(c.droits.budget ? [['depenses', 'Dépenses']] : []), ['photos', 'Photos'], ['cr', 'Comptes rendus'], ['incidents', 'Incidents']];

  return (
    <>
      <div className="head-row">
        <div>
          <Link to="/gestion/chantiers" className="muted">← Chantiers</Link>
          <h1 className="h1a" style={{ marginTop: 4 }}>{c.nom} <span className={`ch-badge ${c.statut}`}>{STATUTS[c.statut]}</span></h1>
        </div>
        {c.droits.gestion && user && (
          <div className="abar">
            <Link className="btn ghost" to={`/gestion/chantiers/${c.id}/modifier`}><Pencil size={14} /> Modifier</Link>
            <button className="btn ghost" onClick={supprimer}><Trash2 size={14} /> Supprimer</button>
          </div>
        )}
      </div>
      {err && <p className="error">{err}</p>}
      <div className="ch-tabs">
        {ONGLETS.map(([k, label]) => <button key={k} className={onglet === k ? 'on' : ''} onClick={() => setOnglet(k)}>{label}</button>)}
      </div>
      {onglet === 'resume' && <Resume c={c} reload={reload} />}
      {onglet === 'equipe' && <Equipe c={c} reload={reload} />}
      {onglet === 'depenses' && <Depenses c={c} reload={reload} />}
      {onglet === 'photos' && <Photos c={c} />}
      {onglet === 'cr' && <ComptesRendus c={c} />}
      {onglet === 'incidents' && <Incidents c={c} />}
    </>
  );
}
