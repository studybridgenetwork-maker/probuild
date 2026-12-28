import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { httpError } from '../lib/numero.js';
import { chargerUtilisateur, gestionSeule, voitToutSeul, nul, idOpt, dateOpt, texte, lire } from '../lib/droits.js';

const r = Router();
r.use(requireAuth, chargerUtilisateur);

const schema = z.object({
  nom: z.string().trim().min(2).max(120),
  poste: texte(80),
  statut: z.preprocess(nul, z.enum(['cdi', 'cdd', 'interim', 'sous_traitant']).nullable()), // contrat facultatif
  telephone: texte(40),
  equipe: texte(40),
  user_id: idOpt,
  actif: z.preprocess((v) => (v === false || v === 0 || v === '0' ? 0 : 1), z.number()),
});
const habSchema = z.object({ libelle: z.string().trim().min(2).max(120), date_expiration: dateOpt });

async function verifierCompte(d, idEmploye) {
  if (!d.user_id) return;
  const [[u]] = await pool.query('SELECT id FROM users WHERE id = ? AND actif = 1', [d.user_id]);
  if (!u) throw httpError(400, 'Compte utilisateur introuvable');
  const [[dej]] = await pool.query('SELECT id FROM employes WHERE user_id = ? AND id <> ?', [d.user_id, idEmploye || 0]);
  if (dej) throw httpError(409, 'Ce compte est déjà lié à un autre employé');
}

r.get('/utilisateurs', gestionSeule, async (_req, res) => {
  const [rows] = await pool.query('SELECT id, nom, email, role FROM users WHERE actif = 1 ORDER BY nom');
  res.json(rows);
});

r.get('/', async (req, res) => {
  const where = [];
  const params = [];
  if (!req.voitTout) { where.push('e.user_id = ?'); params.push(req.me.id); }
  if (req.query.tous !== '1') where.push('e.actif = 1');
  const [rows] = await pool.query(
    `SELECT e.id, e.user_id, e.nom, e.poste, e.statut, e.telephone, e.equipe, e.actif, u.email user_email,
       (SELECT COUNT(*) FROM habilitations h WHERE h.employe_id = e.id AND h.date_expiration IS NOT NULL
          AND h.date_expiration < DATE_ADD(CURDATE(), INTERVAL 60 DAY)) alertes
     FROM employes e LEFT JOIN users u ON u.id = e.user_id
     ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY e.nom`, params);
  res.json(rows);
});

r.post('/', gestionSeule, async (req, res) => {
  const d = lire(schema, req.body);
  await verifierCompte(d, 0);
  const [ins] = await pool.query(
    'INSERT INTO employes (user_id, nom, poste, statut, telephone, equipe, actif) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [d.user_id, d.nom, d.poste, d.statut, d.telephone, d.equipe, d.actif]);
  res.status(201).json({ id: ins.insertId });
});

r.put('/:id(\\d+)', gestionSeule, async (req, res) => {
  const d = lire(schema, req.body);
  await verifierCompte(d, Number(req.params.id));
  const [u] = await pool.query(
    'UPDATE employes SET user_id=?, nom=?, poste=?, statut=?, telephone=?, equipe=?, actif=? WHERE id=?',
    [d.user_id, d.nom, d.poste, d.statut, d.telephone, d.equipe, d.actif, req.params.id]);
  if (!u.affectedRows) throw httpError(404, 'Employé introuvable');
  res.json({ ok: true });
});

r.delete('/:id(\\d+)', gestionSeule, async (req, res) => {
  const [[a]] = await pool.query('SELECT (SELECT COUNT(*) FROM affectations WHERE employe_id = ?) + (SELECT COUNT(*) FROM pointages WHERE employe_id = ?) n', [req.params.id, req.params.id]);
  if (a.n > 0) throw httpError(409, 'Cet employé a un historique (planning ou pointages) : désactivez-le plutôt que de le supprimer.');
  await pool.query('DELETE FROM employes WHERE id = ?', [req.params.id]);
  res.json({ ok: true });
});

// ---------- habilitations ----------
r.get('/:id(\\d+)/habilitations', voitToutSeul, async (req, res) => {
  const [rows] = await pool.query(
    `SELECT id, libelle, DATE_FORMAT(date_expiration, '%Y-%m-%d') date_expiration FROM habilitations
     WHERE employe_id = ? ORDER BY date_expiration IS NULL, date_expiration`, [req.params.id]);
  res.json(rows);
});
r.post('/:id(\\d+)/habilitations', gestionSeule, async (req, res) => {
  const d = lire(habSchema, req.body);
  const [[e]] = await pool.query('SELECT id FROM employes WHERE id = ?', [req.params.id]);
  if (!e) throw httpError(404, 'Employé introuvable');
  await pool.query('INSERT INTO habilitations (employe_id, libelle, date_expiration) VALUES (?, ?, ?)', [e.id, d.libelle, d.date_expiration]);
  res.status(201).json({ ok: true });
});
r.delete('/:id(\\d+)/habilitations/:hid(\\d+)', gestionSeule, async (req, res) => {
  await pool.query('DELETE FROM habilitations WHERE id = ? AND employe_id = ?', [req.params.hid, req.params.id]);
  res.json({ ok: true });
});

export default r;
