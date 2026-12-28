import { pool } from './db.js';

// `materiaux` et `mouvements_stock` viennent de database/schema.sql.
// Convention : `quantite` est signée (entrée > 0, sortie < 0, ajustement = écart constaté).
// On ajoute seulement les colonnes d'historique qui manquent à mouvements_stock.
const [[t]] = await pool.query("SELECT COUNT(*) n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'mouvements_stock'");
if (!t.n) {
  console.error("La table `mouvements_stock` n'existe pas : importez d'abord database/schema.sql.");
  process.exit(1);
}
const AJOUTS = [
  ['type', "ENUM('entree','sortie','ajustement') NOT NULL DEFAULT 'entree'"],
  ['note', 'VARCHAR(255) NULL'],
  ['created_by', 'INT NULL'],
];
for (const [col, def] of AJOUTS) {
  const [r] = await pool.query('SHOW COLUMNS FROM mouvements_stock LIKE ?', [col]);
  if (!r.length) {
    await pool.query(`ALTER TABLE mouvements_stock ADD COLUMN ${col} ${def}`);
    console.log(`Colonne ajoutée : mouvements_stock.${col}`);
  }
}
console.log('Migration stock terminée.');
await pool.end();
