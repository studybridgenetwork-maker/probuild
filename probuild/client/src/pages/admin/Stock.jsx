import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useAuth } from '../../lib/auth.jsx';
import { fmt } from '../../lib/planning.js';
import { TYPES_MVT, CLASSE_MVT, qte } from '../../lib/stock.js';
import '../../chantiers.css';
import '../../planning.css';

const VIDE = { reference: '', nom: '', unite: 'u', seuil_alerte: '', fournisseur_id: '', stock: '' };

function FormMateriau({ edit, setEdit, fournisseurs, onSaved, onCancel, onDeleted }) {
  const [err, setErr] = useState('');
  const f = (k) => (e) => setEdit({ ...edit, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault(); setErr('');
    try {
      const body = { reference: edit.reference || '', nom: edit.nom, unite: edit.unite || '', seuil_alerte: edit.seuil_alerte, fournisseur_id: edit.fournisseur_id || '', stock: edit.stock };
      await api(edit.id ? `/stock/materiaux/${edit.id}` : '/stock/materiaux', { method: edit.id ? 'PUT' : 'POST', body });
      onSaved();
    } catch (e2) { setErr(e2.message); }
  };
  const del = async () => {
    if (!confirm(`Supprimer le matériau « ${edit.nom} » ?`)) return;
    try { await api(`/stock/materiaux/${edit.id}`, { method: 'DELETE' }); onDeleted(); } catch (e2) { setErr(e2.message); }
  };
  return (
    <form className="panel" onSubmit={save}>
      <h3>{edit.id ? 'Modifier le matériau' : 'Nouveau matériau'}</h3>
      {err && <p className="error">{err}</p>}
      <div className="form-grid">
        <label>Nom<input required value={edit.nom} onChange={f('nom')} /></label>
        <label>Référence<input value={edit.reference || ''} onChange={f('reference')} /></label>
        <label>Unité<input value={edit.unite || ''} onChange={f('unite')} placeholder="u, m, m², kg, sac…" /></label>
        <label>Seuil d’alerte<input type="number" min="0" step="0.01" value={edit.seuil_alerte} onChange={f('seuil_alerte')} /></label>
        <label>Fournisseur
          <select value={edit.fournisseur_id || ''} onChange={f('fournisseur_id')}>
            <option value="">— Aucun —</option>
            {fournisseurs.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}
          </select>
        </label>
        {!edit.id && <label>Stock initial<input type="number" min="0" step="0.01" value={edit.stock} onChange={f('stock')} /></label>}
      </div>
      {edit.id && <p className="muted" style={{ marginTop: 8 }}>Le stock se modifie avec les mouvements (entrée, sortie, ajustement).</p>}
      <div className="abar" style={{ marginTop: 14 }}>
        <button className="btn blue">Enregistrer</button>
        <button type="button" className="btn ghost" onClick={onCancel}>Annuler</button>
        {edit.id && <button type="button" className="btn ghost" onClick={del}><Trash2 size={14} /> Supprimer</button>}
      </div>
    </form>
  );
}

function FormMouvement({ mat, gestion, chantiers, onSaved, onCancel }) {
  const [f, setF] = useState({ type: gestion ? 'entree' : 'sortie', quantite: '', chantier_id: '', note: '' });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault(); setErr('');
    try { await api(`/stock/materiaux/${mat.id}/mouvements`, { method: 'POST', body: f }); onSaved(); } catch (e2) { setErr(e2.message); }
  };
  return (
    <form className="panel" onSubmit={save}>
      <h3>Mouvement de stock : {mat.nom}</h3>
      <p className="muted">Stock actuel : <b>{qte(mat.stock, mat.unite)}</b></p>
      {err && <p className="error">{err}</p>}
      <div className="form-grid">
        <label>Type
          <select value={f.type} onChange={set('type')}>
            {Object.entries(TYPES_MVT).filter(([k]) => gestion || k === 'sortie').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>{f.type === 'ajustement' ? `Stock réel constaté (${mat.unite || 'u'})` : `Quantité (${mat.unite || 'u'})`}
          <input type="number" required min="0" step="0.01" value={f.quantite} onChange={set('quantite')} />
        </label>
        {f.type === 'sortie' && (
          <label>Chantier
            <select required={!gestion} value={f.chantier_id} onChange={set('chantier_id')}>
              <option value="">{gestion ? '— Aucun —' : '— Choisir un chantier —'}</option>
              {chantiers.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
            </select>
          </label>
        )}
        <label>Note<input value={f.note} maxLength={255} onChange={set('note')} placeholder="Bon de livraison, motif…" /></label>
      </div>
      <div className="abar" style={{ marginTop: 14 }}>
        <button className="btn blue">Enregistrer le mouvement</button>
        <button type="button" className="btn ghost" onClick={onCancel}>Annuler</button>
      </div>
    </form>
  );
}

function Historique({ mat, onRetour }) {
  const [liste, setListe] = useState([]);
  const [err, setErr] = useState('');
  useEffect(() => { api(`/stock/materiaux/${mat.id}/mouvements`).then(setListe).catch((e) => setErr(e.message)); }, [mat.id]);
  return (
    <div className="panel">
      <div className="head-row"><h3>Historique : {mat.nom}</h3><button className="btn ghost" onClick={onRetour}>← Retour</button></div>
      <p className="muted">Stock actuel : <b>{qte(mat.stock, mat.unite)}</b></p>
      {err && <p className="error">{err}</p>}
      {liste.length === 0 ? <p className="muted">Aucun mouvement enregistré.</p> : (
        <div className="ch-wrap">
          <table className="ch-table">
            <thead><tr><th>Date</th><th>Type</th><th>Quantité</th><th>Chantier</th><th>Note</th><th>Auteur</th></tr></thead>
            <tbody>
              {liste.map((x) => (
                <tr key={x.id}>
                  <td>{fmt(x.date_mvt.slice(0, 10))} {x.date_mvt.slice(11)}</td>
                  <td><span className={`ch-badge ${CLASSE_MVT[x.type]}`}>{TYPES_MVT[x.type]}</span></td>
                  <td><b>{x.quantite > 0 ? '+' : ''}{qte(x.quantite, mat.unite)}</b></td>
                  <td>{x.chantier_nom || '—'}</td>
                  <td>{x.note || '—'}</td>
                  <td>{x.auteur || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function Stock() {
  const { user } = useAuth();
  const gestion = user?.role === 'admin' || user?.role === 'administratif';
  const [liste, setListe] = useState([]);
  const [alertes, setAlertes] = useState([]);
  const [fournisseurs, setFournisseurs] = useState([]);
  const [chantiers, setChantiers] = useState([]);
  const [q, setQ] = useState('');
  const [bas, setBas] = useState(false);
  const [vue, setVue] = useState(null); // { k: 'mat' | 'mvt' | 'histo', ... }
  const [err, setErr] = useState('');

  const load = useCallback(() => {
    api(`/stock/materiaux?q=${encodeURIComponent(q)}&bas=${bas ? 1 : 0}`).then(setListe).catch((e) => setErr(e.message));
    api('/stock/materiaux?bas=1').then(setAlertes).catch(() => {});
  }, [q, bas]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    api('/fournisseurs').then(setFournisseurs).catch(() => {});
    api('/chantiers').then(setChantiers).catch(() => {});
  }, []);
  const retour = () => { setVue(null); load(); };

  return (
    <>
      <div className="head-row">
        <h1 className="h1a">Matériaux &amp; stock</h1>
        {gestion && !vue && <button className="btn blue" onClick={() => { setErr(''); setVue({ k: 'mat', edit: { ...VIDE } }); }}><Plus size={15} /> Nouveau matériau</button>}
      </div>
      {err && <p className="error">{err}</p>}

      {vue?.k === 'mat' && <FormMateriau edit={vue.edit} setEdit={(e) => setVue({ k: 'mat', edit: e })} fournisseurs={fournisseurs} onSaved={retour} onCancel={() => setVue(null)} onDeleted={retour} />}
      {vue?.k === 'mvt' && <FormMouvement mat={vue.mat} gestion={gestion} chantiers={chantiers} onSaved={retour} onCancel={() => setVue(null)} />}
      {vue?.k === 'histo' && <Historique mat={vue.mat} onRetour={() => setVue(null)} />}

      {!vue && (
        <>
          {alertes.length > 0 && (
            <div className="pl-alerte">
              <b>⚠ Stock bas :</b> {alertes.map((a) => `${a.nom} (${qte(a.stock, a.unite)} / seuil ${qte(a.seuil_alerte)})`).join(' · ')}
            </div>
          )}
          <div className="panel">
            <div className="ch-row" style={{ marginBottom: 12 }}>
              <input placeholder="Rechercher (nom, référence)…" value={q} onChange={(e) => setQ(e.target.value)} style={{ minWidth: 230 }} />
              <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={bas} onChange={(e) => setBas(e.target.checked)} /> Stock bas uniquement</label>
            </div>
            {liste.length === 0 ? <p className="muted">Aucun matériau pour le moment.</p> : (
              <div className="ch-wrap">
                <table className="ch-table">
                  <thead><tr><th>Référence</th><th>Matériau</th><th>Stock</th><th>Seuil</th><th>Fournisseur</th><th /></tr></thead>
                  <tbody>
                    {liste.map((m) => (
                      <tr key={m.id}>
                        <td>{m.reference || '—'}</td>
                        <td><b>{m.nom}</b></td>
                        <td><b>{qte(m.stock, m.unite)}</b> {m.bas && <span className="ch-badge grave">Stock bas</span>}</td>
                        <td>{qte(m.seuil_alerte, m.unite)}</td>
                        <td>{m.fournisseur_nom || '—'}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <button className="btn ghost" onClick={() => { setErr(''); setVue({ k: 'mvt', mat: m }); }}>Mouvement</button>{' '}
                          <button className="btn ghost" onClick={() => setVue({ k: 'histo', mat: m })}>Historique</button>{' '}
                          {gestion && <button className="btn ghost" onClick={() => { setErr(''); setVue({ k: 'mat', edit: { ...m, reference: m.reference || '', unite: m.unite || '', fournisseur_id: m.fournisseur_id || '' } }); }} title="Modifier"><Pencil size={14} /></button>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}
