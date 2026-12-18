// Migration additive et répétable : ajoute ce qu'il faut pour les devis et les factures.
// Usage : npm run migrate   (ne supprime ni ne modifie aucune donnée existante)
import 'dotenv/config';
import { pool } from './db.js';

const db = process.env.DB_NAME;
const hasColumn = async (t, c) => (await pool.query('SELECT 1 FROM information_schema.columns WHERE table_schema=? AND table_name=? AND column_name=?', [db, t, c]))[0].length > 0;
const addColumn = async (t, c, def) => { if (!(await hasColumn(t, c))) { await pool.query(`ALTER TABLE ${t} ADD COLUMN ${c} ${def}`); console.log(`+ ${t}.${c}`); } };

await pool.query(`CREATE TABLE IF NOT EXISTS compteurs (cle VARCHAR(20) PRIMARY KEY, dernier INT NOT NULL DEFAULT 0)`);
await pool.query(`CREATE TABLE IF NOT EXISTS parametres (cle VARCHAR(60) PRIMARY KEY, valeur TEXT NULL)`);
await pool.query(`CREATE TABLE IF NOT EXISTS facture_lignes (
  id INT AUTO_INCREMENT PRIMARY KEY, facture_id INT NOT NULL, position INT NOT NULL DEFAULT 0,
  designation VARCHAR(400) NOT NULL, quantite DECIMAL(10,2) NOT NULL DEFAULT 1, unite VARCHAR(20) NOT NULL DEFAULT 'u',
  prix_unitaire_ht DECIMAL(12,2) NOT NULL, tva_taux DECIMAL(4,2) NOT NULL DEFAULT 10,
  FOREIGN KEY (facture_id) REFERENCES factures(id) ON DELETE CASCADE)`);

await pool.query(`CREATE TABLE IF NOT EXISTS password_resets (
  id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME NOT NULL, used_at DATETIME NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)`);

await addColumn('devis', 'date_emission', 'DATE NULL');
await addColumn('devis', 'remise_pct', 'DECIMAL(5,2) NOT NULL DEFAULT 0');
await addColumn('devis', 'adresse_chantier', 'VARCHAR(255) NULL');
await addColumn('devis', 'notes', 'TEXT NULL');
await addColumn('devis', 'conditions', 'TEXT NULL');
await addColumn('devis', 'signature_nom', 'VARCHAR(160) NULL');
await addColumn('devis', 'signature_ip', 'VARCHAR(64) NULL');
await addColumn('devis', 'signature_hash', 'CHAR(64) NULL');
await addColumn('devis', 'signature_img', 'MEDIUMTEXT NULL');
await addColumn('factures', 'pourcentage', 'DECIMAL(5,2) NULL');
await addColumn('factures', 'facture_origine_id', 'INT NULL');
await addColumn('factures', 'periode_travaux', 'VARCHAR(120) NULL');
await addColumn('factures', 'notes', 'TEXT NULL');
await pool.query('ALTER TABLE factures MODIFY numero VARCHAR(20) NULL');   // le numéro n'est attribué qu'à l'émission
await pool.query('ALTER TABLE devis MODIFY total_tva DECIMAL(12,2) NOT NULL DEFAULT 0');
console.log('Migration terminée.');
process.exit(0);
