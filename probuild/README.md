# Paris Pro Build — Site web & outil de gestion

Monorepo : `client/` (React + Vite) · `server/` (Node + Express + MySQL) · `database/` (SQL).

## Démarrage

```bash
# 1. Base de données (MySQL / XAMPP)
mysql -u root < database/schema.sql

# 2. API
cd server && cp .env.example .env     # puis renseigner DB_* et JWT_SECRET
npm install
npm run seed                          # crée le compte administrateur (ADMIN_EMAIL / ADMIN_PASSWORD du .env)
npm run dev                           # http://localhost:4000

# 3. Front
cd ../client && npm install
npm run dev                           # http://localhost:5173  (proxy /api -> :4000)
```

Espace gestion : http://localhost:5173/gestion

## Avancement
- [x] Phase 1 : design system, site vitrine (accueil, devis guidé), auth JWT + rôles, tableau de bord, schéma BDD complet
- [ ] Phase 2 : clients, devis (lots, TVA, acompte, PDF, signature), factures (acompte/situation/solde, relances)
- [ ] Phase 3 : chantiers, planning, employés, matériel (QR), stock, app employés
