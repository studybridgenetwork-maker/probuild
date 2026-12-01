export default function Logo({ light = false }) {
  return (
    <span className={`logo ${light ? 'light' : ''}`}>
      <img src="/logo-icon.png" alt="" />
      <span><b>PARIS</b><i>PRO BUILD</i></span>
    </span>
  );
}
