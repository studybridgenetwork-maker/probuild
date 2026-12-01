import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool } from './db.js';

const [nom, email, role, motdepasse] = process.argv.slice(2);
const roles = ['admin', 'administratif', 'chef_chantier', 'employe'];
if (!nom || !email || !roles.includes(role) || !motdepasse || motdepasse.length < 10) {
  console.log('Usage : node src/createUser.js "Nom Prénom" email role motdepasse(10 caractères minimum)');
  console.log('Rôles : ' + roles.join(', '));
  process.exit(1);
}
const hash = await bcrypt.hash(motdepasse, 12);
await pool.query(
  `INSERT INTO users (nom,email,password_hash,role) VALUES (?,?,?,?)
   ON DUPLICATE KEY UPDATE nom=VALUES(nom), password_hash=VALUES(password_hash), role=VALUES(role), actif=1`,
  [nom, email, hash, role]);
console.log(`Compte prêt : ${email} (${role})`);
process.exit(0);
