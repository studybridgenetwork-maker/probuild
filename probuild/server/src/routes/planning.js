import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { httpError } from '../lib/numero.js';
import { chargerUtilisateur, gestionSeule, idOpt, idReq, dateReq, lire } from '../lib/droits.js';

const r = Router();
r.use(requireAuth, chargerUtilisateur);

const TYPES = ['chantier', 'conge', 'formation', 'absence'];
const LIBELLES = { chantier: 'chantier', conge: 'congé', formation: 'formation', absence: 'absence' };
const fr = (s) => s.split('-').reverse().join('/');
const schema = z.object({
  employe_id: idReq('Employé obligatoire'),
  type: z.enum(TYPES).default('chantier'),
  chantier_id: idOpt,
  date_debut: dateReq,
  date_fin: dateReq,
  forcer: z.boolean().optional(),
});

// Valide la saisie ; renvoie une erreur 409 (avec le détail) si l'employé est déjà planifié sur la période.
async function valider(body, idCourant) {
  const d = lire(schema, body);
  if (d.date_fin < d.date_debut) throw httpError(400, 'La date de fin est avant la date de début');
  const [[e]] = await pool.query('SELECT id, nom FROM employes WHERE id = ?', [d.employe_id]);
  if (!e) throw httpError(400, 'Employé introuvable');
  if (d.type === 'chantier') {
    if (!d.chantier_id) throw httpError(400, 'Choisissez un chantier');
    const [[c]] = await pool.query('SELECT id FROM chantiers WHERE id = ?', [d.chantier_id]);
    if (!c) throw httpError(400, 'Chantier introuvable');
  } else d.chantier_id = null;
  if (!d.forcer) {
    const [conflits] = await pool.query(
      `SELECT a.type, c.nom chantier_nom, DATE_FORMAT(a.date_debut, '%Y-%m-%d') date_debut, DATE_FORMAT(a.date_fin, '%Y-%m-%d') date_fin
       FROM affectations a LEFT JOIN chantiers c ON c.id = a.chantier_id
       WHERE a.employe_id = ? AND a.date_debut <= ? AND a.date_fin >= ? AND a.id <> ?`,
      [d.employe_id, d.date_fin, d.date_debut, idCourant || 0]);
    if (conflits.length) {
      const liste = conflits.map((c) => `${c.type === 'chantier' ? `chantier « ${c.chantier_nom} »` : LIBELLES[c.type]} du ${fr(c.date_debut)} au ${fr(c.date_fin)}`).join(' ; ');
      throw httpError(409, `${e.nom} est déjà planifié(e) : ${liste}.`);
    }
  }
  return d;
}

r.get('/', async (req, res) => {
  const { debut, fin } = req.query;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(debut || '') || !/^\d{4}-\d{2}-\d{2}$/.test(fin || '')) throw httpError(400, 'Période invalide');
  if (new Date(fin) - new Date(debut) > 93 * 86400000) throw httpError(400, 'Période trop longue (93 jours maximum)');
  const params = [fin, debut];
  let filtre = '';
  if (!req.voitTout) { filtre = 'AND e.user_id = ?'; params.push(req.me.id); }
  const [rows] = await pool.query(
    `SELECT a.id, a.employe_id, a.chantier_id, a.type,
       DATE_FORMAT(a.date_debut, '%Y-%m-%d') date_debut, DATE_FORMAT(a.date_fin, '%Y-%m-%d') date_fin,
       e.nom employe_nom, c.nom chantier_nom
     FROM affectations a JOIN employes e ON e.id = a.employe_id LEFT JOIN chantiers c ON c.id = a.chantier_id
     WHERE a.date_debut <= ? AND a.date_fin >= ? ${filtre} ORDER BY a.date_debut, a.id`, params);
  res.json(rows);
});

r.post('/', gestionSeule, async (req, res) => {
  const d = await valider(req.body, 0);
  const [ins] = await pool.query(
    'INSERT INTO affectations (employe_id, chantier_id, type, date_debut, date_fin) VALUES (?, ?, ?, ?, ?)',
    [d.employe_id, d.chantier_id, d.type, d.date_debut, d.date_fin]);
  res.status(201).json({ id: ins.insertId });
});

r.put('/:id(\\d+)', gestionSeule, async (req, res) => {
  const d = await valider(req.body, Number(req.params.id));
  const [u] = await pool.query(
    'UPDATE affectations SET employe_id=?, chantier_id=?, type=?, date_debut=?, date_fin=? WHERE id=?',
    [d.employe_id, d.chantier_id, d.type, d.date_debut, d.date_fin, req.params.id]);
  if (!u.affectedRows) throw httpError(404, 'Affectation introuvable');
  res.json({ ok: true });
});

r.delete('/:id(\\d+)', gestionSeule, async (req, res) => {
  await pool.query('DELETE FROM affectations WHERE id = ?', [req.params.id]);
  res.json({ ok: true });
});

export default r;
