SET NAMES utf8mb4;
USE probuild;

CREATE TABLE IF NOT EXISTS offres_emploi (
  id INT AUTO_INCREMENT PRIMARY KEY,
  titre VARCHAR(160) NOT NULL,
  type_contrat ENUM('cdi','cdd','interim','alternance','stage') NOT NULL DEFAULT 'cdi',
  lieu VARCHAR(120) NOT NULL DEFAULT 'Paris et Île-de-France',
  resume VARCHAR(300) NOT NULL,
  missions TEXT NOT NULL,          -- une ligne = une puce
  profil TEXT NOT NULL,
  avantages TEXT NULL,
  salaire VARCHAR(80) NULL,
  publie TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS candidatures (
  id INT AUTO_INCREMENT PRIMARY KEY,
  offre_id INT NULL,               -- NULL = candidature spontanée
  nom VARCHAR(160) NOT NULL,
  email VARCHAR(160) NOT NULL,
  telephone VARCHAR(40),
  message TEXT,
  cv_fichier VARCHAR(80) NULL,     -- nom aléatoire sur le disque
  cv_nom VARCHAR(200) NULL,        -- nom d'origine
  statut ENUM('nouvelle','vue','entretien','retenue','refusee') NOT NULL DEFAULT 'nouvelle',
  consentement_at DATETIME NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (offre_id) REFERENCES offres_emploi(id) ON DELETE SET NULL
);
