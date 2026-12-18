import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { envoyerMail } from '../lib/mail.js';
import { transaction, httpError } from '../lib/numero.js';

const r = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: { error: 'Trop de tentatives, réessayez plus tard.' } });

r.post('/login', limiter, async (req, res) => {
  const p = z.object({ email: z.string().email(), password: z.string().min(1) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'Identifiants invalides' });
  const [rows] = await pool.query('SELECT * FROM users WHERE email = ? AND actif = 1', [p.data.email]);
  const u = rows[0];
  if (!u || !(await bcrypt.compare(p.data.password, u.password_hash)))
    return res.status(401).json({ error: 'E-mail ou mot de passe incorrect' });
  const user = { id: u.id, nom: u.nom, email: u.email, role: u.role };
  const token = jwt.sign(user, process.env.JWT_SECRET, { expiresIn: '8h' });
  res.json({ token, user });
});

const mdp = z.string().min(10, 'Le mot de passe doit faire au moins 10 caractères').max(100);
const hash = (t) => crypto.createHash('sha256').update(t).digest('hex');
const limiterReset = rateLimit({ windowMs: 60 * 60 * 1000, max: 8, message: { error: 'Trop de demandes, réessayez dans une heure.' } });

// 1. Demande du lien (la réponse est toujours la même : on ne révèle pas si l'e-mail existe)
r.post('/mot-de-passe-oublie', limiterReset, async (req, res) => {
  const p = z.object({ email: z.string().email() }).safeParse(req.body);
  if (p.success) {
    const [[u]] = await pool.query('SELECT id, nom, email FROM users WHERE email = ? AND actif = 1', [p.data.email]);
    if (u) {
      const token = crypto.randomBytes(32).toString('hex');
      await pool.query('DELETE FROM password_resets WHERE user_id = ? OR expires_at < NOW()', [u.id]);
      await pool.query('INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 1 HOUR))', [u.id, hash(token)]);
      const lien = `${(process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '')}/gestion/reinitialiser/${token}`;
      envoyerMail({
        to: u.email, subject: 'Paris Pro Build — réinitialisation de votre mot de passe',
        text: `Bonjour ${u.nom},\n\nVous avez demandé à réinitialiser votre mot de passe de l'espace de gestion Paris Pro Build.\nCliquez sur ce lien (valable 1 heure) :\n\n${lien}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message : votre mot de passe reste inchangé.`,
      }).catch((e) => console.error('Envoi e-mail impossible :', e.message));
    }
  }
  res.json({ ok: true });
});

// 2. Choix du nouveau mot de passe avec le lien reçu
r.post('/reinitialiser', limiterReset, async (req, res) => {
  const p = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/), password: mdp }).safeParse(req.body);
  if (!p.success) throw httpError(400, p.error.issues[0]?.message || 'Demande invalide');
  await transaction(pool, async (conn) => {
    const [[t]] = await conn.query('SELECT id, user_id FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW() FOR UPDATE', [hash(p.data.token)]);
    if (!t) throw httpError(400, 'Ce lien est invalide ou expiré. Refaites une demande.');
    await conn.query('UPDATE users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(p.data.password, 12), t.user_id]);
    await conn.query('DELETE FROM password_resets WHERE user_id = ?', [t.user_id]);
  });
  res.json({ ok: true });
});

// 3. Changement depuis « Mon compte » (connecté)
r.post('/changer-mot-de-passe', requireAuth, limiter, async (req, res) => {
  const p = z.object({ actuel: z.string().min(1), nouveau: mdp }).safeParse(req.body);
  if (!p.success) throw httpError(400, p.error.issues[0]?.message || 'Demande invalide');
  const [[u]] = await pool.query('SELECT password_hash FROM users WHERE id = ? AND actif = 1', [req.user.id]);
  if (!u || !(await bcrypt.compare(p.data.actuel, u.password_hash))) throw httpError(400, 'Mot de passe actuel incorrect');
  await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(p.data.nouveau, 12), req.user.id]);
  res.json({ ok: true });
});

r.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));
export default r;
