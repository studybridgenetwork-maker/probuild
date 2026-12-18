import { Link } from 'react-router-dom';
import '../legal.css';
import { useEntreprise, vide } from '../lib/entreprise.js';

const V = ({ v }) => (vide(v) ? <mark className="todo">[à compléter]</mark> : <>{v}</>);
const Page = ({ titre, children }) => (
  <main className="legal-page"><div className="wrap">
    <h1>{titre}</h1>
    <p className="maj">Dernière mise à jour : décembre 2026</p>
    {children}
  </div></main>
);

export function MentionsLegales() {
  const E = useEntreprise();
  return (
    <Page titre="Mentions légales">
      <h2>Éditeur du site</h2>
      <dl>
        <dt>Dénomination</dt><dd><V v={E.raisonSociale} /> (nom commercial : {E.nom})</dd>
        <dt>Forme juridique</dt><dd><V v={E.formeJuridique} /></dd>
        <dt>Capital social</dt><dd><V v={E.capital} /></dd>
        <dt>Siège social</dt><dd><V v={E.adresse} /></dd>
        <dt>SIRET</dt><dd><V v={E.siret} /></dd>
        <dt>Immatriculation</dt><dd><V v={E.rcs} /></dd>
        <dt>TVA intracommunautaire</dt><dd><V v={E.tva} /></dd>
        <dt>Téléphone</dt><dd>{E.telephone}</dd>
        <dt>E-mail</dt><dd><a href={`mailto:${E.email}`}>{E.email}</a></dd>
        <dt>Directeur de la publication</dt><dd><V v={E.directeurPublication} /></dd>
      </dl>

      <h2>Assurance</h2>
      <p>Garantie décennale et responsabilité civile professionnelle : <V v={E.assurance} />.</p>

      <h2>Hébergeur</h2>
      <dl>
        <dt>Nom</dt><dd><V v={E.hebergeur.nom} /></dd>
        <dt>Adresse</dt><dd><V v={E.hebergeur.adresse} /></dd>
        <dt>Contact</dt><dd><V v={E.hebergeur.contact} /></dd>
      </dl>

      <h2>Médiation de la consommation</h2>
      <p>En cas de litige, le client particulier peut recourir gratuitement au médiateur de la consommation : <V v={E.mediateur} />.</p>

      <h2>Propriété intellectuelle</h2>
      <p>Les textes, images, logos et éléments du site sont la propriété de {E.nom} ou de ses partenaires. Toute reproduction sans autorisation écrite est interdite.</p>

      <h2>Responsabilité</h2>
      <p>Les informations du site sont données à titre indicatif. L'estimation en ligne est une première fourchette de prix : elle n'est pas un devis et n'engage pas l'entreprise. Seul un devis signé fait foi.</p>

      <h2>Données personnelles et cookies</h2>
      <p>Voir notre <Link to="/confidentialite">politique de confidentialité</Link> et notre <Link to="/cookies">politique de cookies</Link>.</p>
    </Page>
  );
}

export function Confidentialite() {
  const E = useEntreprise();
  return (
    <Page titre="Politique de confidentialité">
      <p>{E.nom} respecte votre vie privée. Cette page explique quelles données nous collectons, pourquoi, et comment exercer vos droits (RGPD).</p>

      <h2>Responsable du traitement</h2>
      <p><V v={E.raisonSociale} />, <V v={E.adresse} />. Contact pour toute question sur vos données : <a href={`mailto:${E.email}`}>{E.email}</a>.</p>

      <h2>Données collectées, finalités et durées</h2>
      <table>
        <thead><tr><th>Situation</th><th>Données</th><th>Pourquoi</th><th>Durée</th></tr></thead>
        <tbody>
          <tr><td>Demande de devis ou estimation</td><td>Nom, e-mail, téléphone, code postal, description du projet, photos et plans joints</td><td>Répondre à votre demande et préparer un devis (mesures précontractuelles)</td><td>{E.conservationDevis}</td></tr>
          <tr><td>Candidature (offre ou spontanée)</td><td>Nom, e-mail, téléphone, message, CV</td><td>Étudier votre candidature (votre consentement)</td><td>{E.conservationCandidatures}, ou jusqu'à votre demande de suppression</td></tr>
          <tr><td>Espace de gestion (équipe)</td><td>Nom, e-mail, mot de passe chiffré, historique de connexion</td><td>Authentifier les membres de l'équipe et sécuriser l'accès (intérêt légitime)</td><td>Pendant la durée de la collaboration</td></tr>
          <tr><td>Fonctionnement et sécurité du site</td><td>Adresse IP, journaux techniques</td><td>Protéger le site contre les abus</td><td>Durée courte fixée par l'hébergeur</td></tr>
        </tbody>
      </table>

      <h2>Qui peut voir vos données</h2>
      <p>Seules les personnes habilitées de {E.nom} y ont accès. Nous ne vendons pas vos données. Elles sont stockées chez notre hébergeur (<V v={E.hebergeur.nom} />), qui agit comme sous-traitant.</p>

      <h2>Vos droits</h2>
      <p>Vous pouvez demander l'accès à vos données, leur rectification, leur effacement, la limitation ou l'opposition à leur traitement, et leur portabilité. Écrivez-nous à <a href={`mailto:${E.email}`}>{E.email}</a> ; nous répondons dans un délai d'un mois. Si vous estimez que vos droits ne sont pas respectés, vous pouvez saisir la CNIL (<a href="https://www.cnil.fr" target="_blank" rel="noreferrer">cnil.fr</a>).</p>

      <h2>Sécurité</h2>
      <p>Les échanges avec le site sont chiffrés (HTTPS), l'accès à l'espace de gestion est protégé par un mot de passe et les CV ne sont accessibles qu'aux personnes habilitées.</p>
    </Page>
  );
}

export function Cookies() {
  const E = useEntreprise();
  return (
    <Page titre="Cookies et traceurs">
      <h2>Ce que le site utilise aujourd'hui</h2>
      <p>Ce site n'utilise <b>aucun cookie de mesure d'audience, de publicité ou de suivi</b>.</p>
      <p>Lorsqu'un membre de l'équipe se connecte à l'espace de gestion, un jeton de connexion est conservé dans le navigateur le temps de la session. Il est strictement nécessaire au fonctionnement du service et ne demande pas de consentement.</p>

      <h2>Si nous ajoutons un outil de mesure</h2>
      <p>Nous afficherons d'abord un bandeau permettant d'accepter ou de refuser, et cette page sera mise à jour. Vous pourrez changer d'avis à tout moment.</p>

      <h2>Contact</h2>
      <p>Pour toute question : <a href={`mailto:${E.email}`}>{E.email}</a>. Voir aussi la <Link to="/confidentialite">politique de confidentialité</Link>.</p>
    </Page>
  );
}
