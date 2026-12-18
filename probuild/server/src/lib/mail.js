// Envoi d'e-mails. Sans configuration SMTP (développement), le message s'affiche dans le terminal de l'API.
import nodemailer from 'nodemailer';

let transport = null;
const actif = () => !!process.env.SMTP_HOST;
function get() {
  if (!transport) transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587), secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  return transport;
}

export async function envoyerMail({ to, subject, text }) {
  if (!actif()) {
    console.log(`\n──────── E-MAIL (mode test : SMTP non configuré) ────────\nÀ : ${to}\nObjet : ${subject}\n\n${text}\n──────────────────────────────────────────────────────────\n`);
    return;
  }
  await get().sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text });
}
