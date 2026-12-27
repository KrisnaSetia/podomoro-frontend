// Only the user who authenticated this browser session can authorize an offline sale.
// Never persist the PIN, a queue entry with credentials, or a verifier across sessions.
const key = 'purnakas_shift_v1';

async function derive(pin: string, salt: string) {
  const encoder = new TextEncoder();
  const material = await crypto.subtle.importKey('raw', encoder.encode(pin), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations: 600000 },
    material,
    256
  );
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}

export function forgetShift() {
  sessionStorage.removeItem(key);
  for (const k of Object.keys(sessionStorage)) {
    if (k.startsWith('purnakas_snapshot_v1:') || k.startsWith('purnakas_held:'))
      sessionStorage.removeItem(k);
  }
}

export async function rememberShift(userId: string, pin: string) {
  forgetShift();
  if (!crypto.subtle) return;
  const salt = crypto.randomUUID();
  sessionStorage.setItem(
    key,
    JSON.stringify({ userId, salt, proof: await derive(pin, salt), attempts: 0 })
  );
}

export async function authorizeOffline(userId: string, pin: string) {
  const shift = JSON.parse(sessionStorage.getItem(key) ?? 'null');
  if (!shift || shift.userId !== userId || shift.attempts >= 5)
    throw new Error('Masuk kembali secara online untuk mengaktifkan pembayaran offline.');
  if ((await derive(pin, shift.salt)) !== shift.proof) {
    sessionStorage.setItem(key, JSON.stringify({ ...shift, attempts: shift.attempts + 1 }));
    throw new Error('Gunakan PIN akun yang sedang masuk untuk transaksi offline.');
  }
  sessionStorage.setItem(key, JSON.stringify({ ...shift, attempts: 0 }));
}
