import { z } from 'zod';
import { pool } from '../db.js';
import { httpError } from './numero.js';

// Charge l'utilisateur connecté (rôle relu en base) et pose les indicateurs de droits.
export async function chargerUtilisateur(req, _res, next) {
  const [[me]] = await pool.query('SELECT id, nom, role FROM users WHERE id = ? AND actif = 1', [req.user.id]);
  if (!me) throw httpError(401, 'Session expirée');
  req.me = me;
  req.gestion = me.role === 'admin' || me.role === 'administratif';
  req.voitTout = req.gestion || me.role === 'chef_chantier';
  next();
}
export function gestionSeule(req, _res, next) {
  if (!req.gestion) throw httpError(403, 'Réservé à la direction');
  next();
}
export function voitToutSeul(req, _res, next) {
  if (!req.voitTout) throw httpError(403, 'Accès refusé');
  next();
}

// Validation
export const nul = (v) => (v === '' || v === undefined || v === null ? null : v);
export const idOpt = z.preprocess((v) => (nul(v) === null ? null : Number(v)), z.number().int().positive().nullable());
export const idReq = (msg) => z.preprocess((v) => Number(v), z.number({ invalid_type_error: msg }).int().positive(msg));
export const dateOpt = z.preprocess(nul, z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date invalide').nullable());
export const dateReq = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date invalide');
export const texte = (max) => z.preprocess(nul, z.string().trim().max(max).nullable());
export const lire = (schema, body) => {
  const p = schema.safeParse(body);
  if (!p.success) {
    const i = p.error.issues[0];
    throw httpError(400, `${i.path.join('.') || 'Données'} : ${i.message}`);
  }
  return p.data;
};
