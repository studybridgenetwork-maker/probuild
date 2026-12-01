import 'dotenv/config';
import 'express-async-errors';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import auth from './routes/auth.js';
import demandes from './routes/demandes.js';
import dashboard from './routes/dashboard.js';
import recrutement from './routes/recrutement.js';

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL }));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_, res) => res.json({ ok: true }));
app.use('/api/auth', auth);
app.use('/api/demandes', demandes);
app.use('/api/dashboard', dashboard);
app.use('/api/recrutement', recrutement);

app.use((err, _req, res, _next) => {
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'Fichier trop volumineux (5 Mo maximum)' });
  if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'Erreur serveur' });
});
app.listen(process.env.PORT || 4000, () => console.log(`API sur :${process.env.PORT || 4000}`));
