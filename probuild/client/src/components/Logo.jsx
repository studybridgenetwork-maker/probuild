import '../logo.css';

// Logo Pro Build Paris. `light` = version blanche pour les fonds sombres (menu admin, pied de page).
export default function Logo({ light = false }) {
  return (
    <img
      className="logo-img"
      src={light ? '/logo-probuild-clair.png' : '/logo-probuild.png'}
      alt="Pro Build Paris, bâtir un avenir durable"
    />
  );
}
