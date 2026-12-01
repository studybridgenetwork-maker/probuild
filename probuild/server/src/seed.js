import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool } from './db.js';

const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
const hash = await bcrypt.hash(ADMIN_PASSWORD, 12);
await pool.query(
  `INSERT INTO users (nom,email,password_hash,role) VALUES (?,?,?,'admin')
   ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)`, [ADMIN_NAME, ADMIN_EMAIL, hash]);
console.log(`Administrateur prêt : ${ADMIN_EMAIL}`);
process.exit(0);
