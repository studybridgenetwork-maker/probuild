import { pool } from './db.js';

// La table `chantiers` vient de database/schema.sql (avec budget_ht, avancement_pct, etc.).
// On ne la recrée pas : on lui ajoute seulement les colonnes dont le module a besoin.
const [[existe]] = await pool.query("SELECT COUNT(*) n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'chantiers'");
if (!existe.n) {
  console.error("La table `chantiers` n'existe pas : importez d'abord database/schema.sql.");
  process.exit(1);
}

const AJOUTS = [
  ['chef_id', 'INT NULL'],
  ['notes', 'TEXT NULL'],
];
for (const [col, def] of AJOUTS) {
  const [r] = await pool.query('SHOW COLUMNS FROM chantiers LIKE ?', [col]);
  if (!r.length) {
    await pool.query(`ALTER TABLE chantiers ADD COLUMN ${col} ${def}`);
    console.log(`Colonne ajoutée : chantiers.${col}`);
  }
}

const CREATE = [
  `CREATE TABLE IF NOT EXISTS chantier_equipe (
    chantier_id INT NOT NULL,
    user_id INT NOT NULL,
    PRIMARY KEY (chantier_id, user_id),
    FOREIGN KEY (chantier_id) REFERENCES chantiers(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS chantier_depenses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    chantier_id INT NOT NULL,
    date_depense DATE NOT NULL,
    libelle VARCHAR(200) NOT NULL,
    categorie ENUM('materiaux','main_oeuvre','location','autre') NOT NULL DEFAULT 'materiaux',
    montant DECIMAL(12,2) NOT NULL,
    created_by INT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (chantier_id) REFERENCES chantiers(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS chantier_photos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    chantier_id INT NOT NULL,
    fichier VARCHAR(255) NOT NULL,
    legende VARCHAR(255) NULL,
    created_by INT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (chantier_id) REFERENCES chantiers(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS chantier_comptes_rendus (
    id INT AUTO_INCREMENT PRIMARY KEY,
    chantier_id INT NOT NULL,
    date_cr DATE NOT NULL,
    meteo VARCHAR(60) NULL,
    effectif INT NULL,
    travaux TEXT NOT NULL,
    remarques TEXT NULL,
    created_by INT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (chantier_id) REFERENCES chantiers(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  `CREATE TABLE IF NOT EXISTS chantier_incidents (
    id INT AUTO_INCREMENT PRIMARY KEY,
    chantier_id INT NOT NULL,
    date_incident DATE NOT NULL,
    gravite ENUM('faible','moyenne','grave') NOT NULL DEFAULT 'faible',
    description TEXT NOT NULL,
    statut ENUM('ouvert','resolu') NOT NULL DEFAULT 'ouvert',
    created_by INT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (chantier_id) REFERENCES chantiers(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
];
for (const sql of CREATE) await pool.query(sql);
console.log('Migration chantiers terminée.');
await pool.end();
