// Numérotation séquentielle sans trou : D-2026-001, F-2026-001, A-2026-001.
// À appeler dans une transaction (le verrou FOR UPDATE garantit l'unicité).
export async function prochainNumero(conn, prefixe, date = new Date()) {
  const cle = `${prefixe}-${date.getFullYear()}`;
  await conn.query('INSERT IGNORE INTO compteurs (cle, dernier) VALUES (?, 0)', [cle]);
  const [[c]] = await conn.query('SELECT dernier FROM compteurs WHERE cle = ? FOR UPDATE', [cle]);
  const n = c.dernier + 1;
  await conn.query('UPDATE compteurs SET dernier = ? WHERE cle = ?', [n, cle]);
  return `${cle}-${String(n).padStart(3, '0')}`;
}

export async function transaction(pool, fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
}

export const httpError = (status, message) => Object.assign(new Error(message), { status });
