import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { pool } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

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

r.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));
export default r;
