import { useLocation } from 'react-router-dom';
export default function Bientot() {
  const name = useLocation().pathname.split('/').pop();
  return <div className="panel center"><h2 style={{ textTransform: 'capitalize' }}>{name}</h2><p className="muted">Ce module arrive dans une prochaine phase (voir README).</p></div>;
}
