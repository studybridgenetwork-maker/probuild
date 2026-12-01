SET NAMES utf8mb4;
CREATE DATABASE IF NOT EXISTS probuild CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE probuild;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nom VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin','administratif','chef_chantier','employe') NOT NULL DEFAULT 'employe',
  actif TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE clients (
  id INT AUTO_INCREMENT PRIMARY KEY,
  type ENUM('particulier','professionnel','copropriete') NOT NULL DEFAULT 'particulier',
  nom VARCHAR(160) NOT NULL,
  email VARCHAR(160), telephone VARCHAR(40),
  adresse VARCHAR(255), code_postal VARCHAR(10), ville VARCHAR(80) DEFAULT 'Paris',
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE demandes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nom VARCHAR(160) NOT NULL, email VARCHAR(160), telephone VARCHAR(40),
  type_travaux VARCHAR(40) NOT NULL,
  pieces JSON NULL, surface_m2 INT, code_postal VARCHAR(10),
  delai VARCHAR(40), budget VARCHAR(40), message TEXT,
  estimation_min INT, estimation_max INT,
  statut ENUM('nouvelle','contactee','visite','devis_envoye','gagnee','perdue') NOT NULL DEFAULT 'nouvelle',
  client_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL
);

CREATE TABLE devis (
  id INT AUTO_INCREMENT PRIMARY KEY,
  numero VARCHAR(20) NOT NULL UNIQUE,            -- D-2026-001
  client_id INT NOT NULL, demande_id INT NULL, chef_projet_id INT NULL,
  titre VARCHAR(200) NOT NULL,
  statut ENUM('brouillon','envoye','accepte','refuse','expire') NOT NULL DEFAULT 'brouillon',
  validite_jours INT NOT NULL DEFAULT 30,
  acompte_pct DECIMAL(5,2) NOT NULL DEFAULT 30,
  total_ht DECIMAL(12,2) NOT NULL DEFAULT 0, total_tva DECIMAL(12,2) NOT NULL DEFAULT 0, total_ttc DECIMAL(12,2) NOT NULL DEFAULT 0,
  signe_le DATETIME NULL, signature_token VARCHAR(64) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (client_id) REFERENCES clients(id),
  FOREIGN KEY (demande_id) REFERENCES demandes(id) ON DELETE SET NULL
);

CREATE TABLE devis_lignes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  devis_id INT NOT NULL, position INT NOT NULL DEFAULT 0,
  lot VARCHAR(120) NOT NULL DEFAULT 'Général',
  designation VARCHAR(255) NOT NULL,
  quantite DECIMAL(10,2) NOT NULL DEFAULT 1, unite VARCHAR(20) NOT NULL DEFAULT 'u',
  prix_unitaire_ht DECIMAL(10,2) NOT NULL, tva_taux DECIMAL(4,2) NOT NULL DEFAULT 10,
  cout_estime DECIMAL(10,2) NULL,                -- pour la marge prévisionnelle (gérant seul)
  FOREIGN KEY (devis_id) REFERENCES devis(id) ON DELETE CASCADE
);

CREATE TABLE ouvrages (                           -- bibliothèque de prix réutilisables
  id INT AUTO_INCREMENT PRIMARY KEY,
  lot VARCHAR(120), designation VARCHAR(255) NOT NULL, unite VARCHAR(20) NOT NULL DEFAULT 'u',
  prix_unitaire_ht DECIMAL(10,2) NOT NULL, tva_taux DECIMAL(4,2) NOT NULL DEFAULT 10, cout_estime DECIMAL(10,2) NULL
);

CREATE TABLE chantiers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nom VARCHAR(200) NOT NULL, client_id INT NOT NULL, devis_id INT NULL,
  adresse VARCHAR(255), code_postal VARCHAR(10),
  statut ENUM('a_planifier','en_cours','attente_materiel','termine') NOT NULL DEFAULT 'a_planifier',
  date_debut DATE, date_fin_prevue DATE,
  budget_ht DECIMAL(12,2) DEFAULT 0, avancement_pct TINYINT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (client_id) REFERENCES clients(id),
  FOREIGN KEY (devis_id) REFERENCES devis(id) ON DELETE SET NULL
);

CREATE TABLE factures (
  id INT AUTO_INCREMENT PRIMARY KEY,
  numero VARCHAR(20) NOT NULL UNIQUE,            -- F-2026-001, A-2026-001 (avoir)
  client_id INT NOT NULL, devis_id INT NULL, chantier_id INT NULL,
  type ENUM('acompte','situation','solde','avoir') NOT NULL,
  date_emission DATE NOT NULL, date_echeance DATE NOT NULL,
  total_ht DECIMAL(12,2) NOT NULL, total_ttc DECIMAL(12,2) NOT NULL,
  montant_paye DECIMAL(12,2) NOT NULL DEFAULT 0,
  statut ENUM('brouillon','envoyee','partiellement_payee','payee','annulee') NOT NULL DEFAULT 'brouillon',
  derniere_relance DATE NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (client_id) REFERENCES clients(id)
);

CREATE TABLE paiements (
  id INT AUTO_INCREMENT PRIMARY KEY, facture_id INT NOT NULL,
  montant DECIMAL(12,2) NOT NULL, date_paiement DATE NOT NULL,
  mode ENUM('virement','cheque','carte','especes') NOT NULL DEFAULT 'virement',
  FOREIGN KEY (facture_id) REFERENCES factures(id) ON DELETE CASCADE
);

CREATE TABLE employes (
  id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NULL,
  nom VARCHAR(120) NOT NULL, poste VARCHAR(80),
  statut ENUM('cdi','cdd','interim','sous_traitant') NOT NULL DEFAULT 'cdi',
  telephone VARCHAR(40), equipe VARCHAR(40), actif TINYINT(1) DEFAULT 1,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE habilitations (
  id INT AUTO_INCREMENT PRIMARY KEY, employe_id INT NOT NULL,
  libelle VARCHAR(120) NOT NULL, date_expiration DATE,
  FOREIGN KEY (employe_id) REFERENCES employes(id) ON DELETE CASCADE
);

CREATE TABLE affectations (                       -- planning
  id INT AUTO_INCREMENT PRIMARY KEY, employe_id INT NOT NULL, chantier_id INT NULL,
  type ENUM('chantier','conge','formation','absence') NOT NULL DEFAULT 'chantier',
  date_debut DATE NOT NULL, date_fin DATE NOT NULL,
  FOREIGN KEY (employe_id) REFERENCES employes(id) ON DELETE CASCADE,
  FOREIGN KEY (chantier_id) REFERENCES chantiers(id) ON DELETE CASCADE
);

CREATE TABLE pointages (
  id INT AUTO_INCREMENT PRIMARY KEY, employe_id INT NOT NULL, chantier_id INT NOT NULL,
  arrivee DATETIME NOT NULL, depart DATETIME NULL,
  FOREIGN KEY (employe_id) REFERENCES employes(id) ON DELETE CASCADE,
  FOREIGN KEY (chantier_id) REFERENCES chantiers(id) ON DELETE CASCADE
);

CREATE TABLE fournisseurs (
  id INT AUTO_INCREMENT PRIMARY KEY, nom VARCHAR(160) NOT NULL, email VARCHAR(160), telephone VARCHAR(40)
);

CREATE TABLE equipements (                        -- engins, échafaudages, outillage, véhicules
  id INT AUTO_INCREMENT PRIMARY KEY,
  reference VARCHAR(30) NOT NULL UNIQUE,         -- ENG-001 (encodé dans le QR code)
  nom VARCHAR(160) NOT NULL,
  categorie ENUM('engin','echafaudage','outillage','vehicule') NOT NULL,
  etat ENUM('en_service','disponible','maintenance') NOT NULL DEFAULT 'disponible',
  localisation VARCHAR(120), chantier_id INT NULL,
  prochain_controle DATE NULL, valeur DECIMAL(10,2) NULL,
  FOREIGN KEY (chantier_id) REFERENCES chantiers(id) ON DELETE SET NULL
);

CREATE TABLE materiaux (
  id INT AUTO_INCREMENT PRIMARY KEY, reference VARCHAR(30) UNIQUE, nom VARCHAR(160) NOT NULL,
  unite VARCHAR(20) DEFAULT 'u', stock DECIMAL(10,2) NOT NULL DEFAULT 0, seuil_alerte DECIMAL(10,2) NOT NULL DEFAULT 0,
  fournisseur_id INT NULL, FOREIGN KEY (fournisseur_id) REFERENCES fournisseurs(id) ON DELETE SET NULL
);

CREATE TABLE mouvements_stock (
  id INT AUTO_INCREMENT PRIMARY KEY, materiau_id INT NOT NULL, chantier_id INT NULL,
  quantite DECIMAL(10,2) NOT NULL,                -- négatif = sortie
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (materiau_id) REFERENCES materiaux(id) ON DELETE CASCADE
);
