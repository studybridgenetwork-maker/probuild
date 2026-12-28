import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useAuth } from '../../lib/auth.jsx';
import { TYPES_AFF, JOURS, iso, lundiDe, ajouterJours, fmt, court } from '../../lib/planning.js';
import '../../chantiers.css';
import '../../planning.css';

export default function Planning() {
  const { user } = useAuth();
  const peutEditer = user?.role === 'admin' || user?.role === 'administratif';
  const [lundi, setLundi] = useState(() => lundiDe(new Date()));
  const [emps, setEmps] = useState([]);
  const [affs, setAffs] = useState([]);
  const [chantiers, setChantiers] = useState([]);
  const [f, setF] = useState(null);
  const [err, setErr] = useState('');
  const [conflit, setConflit] = useState('');

  const debut = iso(lundi);
  const fin = iso(ajouterJours(lundi, 6));
  const jours = Array.from({ length: 7 }, (_, i) => iso(ajouterJours(lundi, i)));
  const auj = iso(new Date());

  const charger = useCallback(() => api(`/planning?debut=${debut}&fin=${fin}`).then(setAffs).catch((e) => setErr(e.message)), [debut, fin]);
  useEffect(() => { charger(); }, [charger]);
  useEffect(() => {
    api('/employes').then(setEmps).catch((e) => setErr(e.message));
    if (peutEditer) api('/chantiers').then((l) => setChantiers(l.filter((c) => c.statut !== 'termine'))).catch(() => {});
  }, [peutEditer]);

  const nouveau = (emp, jour) => { setErr(''); setConflit(''); setF({ employe_id: emp.id, type: 'chantier', chantier_id: '', date_debut: jour, date_fin: jour }); };
  const modifier = (a) => { setErr(''); setConflit(''); setF({ id: a.id, employe_id: a.employe_id, type: a.type, chantier_id: a.chantier_id || '', date_debut: a.date_debut, date_fin: a.date_fin }); };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async (forcer = false) => {
    setErr(''); setConflit('');
    try {
      await api(f.id ? `/planning/${f.id}` : '/planning', { method: f.id ? 'PUT' : 'POST', body: { ...f, forcer } });
      setF(null); charger();
    } catch (e) {
      if (e.status === 409) setConflit(e.message); else setErr(e.message);
    }
  };
  const supprimer = async () => {
    if (!confirm('Supprimer cette affectation ?')) return;
    try { await api(`/planning/${f.id}`, { method: 'DELETE' }); setF(null); charger(); } catch (e) { setErr(e.message); }
  };

  return (
    <>
      <div className="head-row"><h1 className="h1a">Planning</h1></div>
      {err && <p className="error">{err}</p>}

      {f && peutEditer && (
        <form className="panel" style={{ marginBottom: 16 }} onSubmit={(e) => { e.preventDefault(); save(false); }}>
          <h3>{f.id ? 'Modifier l’affectation' : 'Nouvelle affectation'}</h3>
          <div className="form-grid">
            <label>Employé
              <select required value={f.employe_id} onChange={set('employe_id')}>{emps.map((e) => <option key={e.id} value={e.id}>{e.nom}</option>)}</select>
            </label>
            <label>Type
              <select value={f.type} onChange={set('type')}>{Object.entries(TYPES_AFF).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </label>
            {f.type === 'chantier' && (
              <label>Chantier
                <select required value={f.chantier_id} onChange={set('chantier_id')}>
                  <option value="">— Choisir un chantier —</option>
                  {chantiers.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
                </select>
              </label>
            )}
            <label>Du<input type="date" required value={f.date_debut} onChange={set('date_debut')} /></label>
            <label>Au<input type="date" required value={f.date_fin} min={f.date_debut} onChange={set('date_fin')} /></label>
          </div>
          {conflit && (
            <div className="pl-alerte">
              ⚠ {conflit}
              <div style={{ marginTop: 8 }}><button type="button" className="btn ghost" onClick={() => save(true)}>Planifier quand même</button></div>
            </div>
          )}
          <div className="abar" style={{ marginTop: 14 }}>
            <button className="btn blue">Enregistrer</button>
            <button type="button" className="btn ghost" onClick={() => setF(null)}>Annuler</button>
            {f.id && <button type="button" className="btn ghost" onClick={supprimer}>Supprimer</button>}
          </div>
        </form>
      )}

      <div className="panel">
        <div className="pl-nav">
          <button className="btn ghost" onClick={() => setLundi(ajouterJours(lundi, -7))}><ChevronLeft size={15} /> Précédente</button>
          <button className="btn ghost" onClick={() => setLundi(lundiDe(new Date()))}>Cette semaine</button>
          <button className="btn ghost" onClick={() => setLundi(ajouterJours(lundi, 7))}>Suivante <ChevronRight size={15} /></button>
          <b>Semaine du {fmt(debut)} au {fmt(fin)}</b>
        </div>
        <div className="pl-legende">
          {Object.entries(TYPES_AFF).map(([k, v]) => <span key={k} className={`pl-leg-${k}`}><span style={{ color: '#334155' }}>{v}</span></span>)}
          {peutEditer && <span style={{ color: '#64748b' }}>Cliquez sur une case pour planifier, sur une étiquette pour la modifier.</span>}
        </div>
        {emps.length === 0 ? (
          <p className="muted">Aucun employé actif. {peutEditer && <>Ajoutez-en dans la page <Link to="/gestion/employes">Employés</Link>.</>}</p>
        ) : (
          <div className="pl-wrap">
            <table className="pl-table">
              <thead>
                <tr>
                  <th className="pl-nom">Employé</th>
                  {jours.map((j, i) => <th key={j} className={j === auj ? 'aujourdhui' : ''}>{JOURS[i]} {court(j)}</th>)}
                </tr>
              </thead>
              <tbody>
                {emps.map((emp) => (
                  <tr key={emp.id}>
                    <td className="pl-nom">{emp.nom}<span className="ch-sub">{emp.poste || ''}</span></td>
                    {jours.map((j, i) => (
                      <td key={j} className={i >= 5 ? 'we' : ''}>
                        <div className={`pl-cell${peutEditer ? ' cliquable' : ''}`} onClick={peutEditer ? () => nouveau(emp, j) : undefined}>
                          {affs.filter((a) => a.employe_id === emp.id && a.date_debut <= j && a.date_fin >= j).map((a) => {
                            const label = a.type === 'chantier' ? a.chantier_nom || 'Chantier' : TYPES_AFF[a.type];
                            return peutEditer
                              ? <button type="button" key={a.id} className={`pl-chip ${a.type}`} onClick={(ev) => { ev.stopPropagation(); modifier(a); }}>{label}</button>
                              : <span key={a.id} className={`pl-chip ${a.type}`}>{label}</span>;
                          })}
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
