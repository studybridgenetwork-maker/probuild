import { pool } from './db.js';

const CREATE = [
  `CREATE TABLE IF NOT EXISTS chantiers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nom VARCHAR(160) NOT NULL,
    adresse VARCHAR(255) NULL,
    client_id INT NULL,
    devis_id INT NULL,
    chef_id INT NULL,
    statut ENUM('a_venir','en_cours','en_pause','termine') NOT NULL DEFAULT 'a_venir',
    date_debut DATE NULL,
    date_fin_prevue DATE NULL,
    budget DECIMAL(12,2) NOT NULL DEFAULT 0,
    notes TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX (client_id), INDEX (chef_id), INDEX (statut)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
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
