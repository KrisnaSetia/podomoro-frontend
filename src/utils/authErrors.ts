export function isStaleSessionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const maybeErr = err as {
    code?: string;
    message?: string;
    error_description?: string;
  };
  const code = (maybeErr.code ?? '').toLowerCase();
  const rawMessage = (
    maybeErr.message ??
    maybeErr.error_description ??
    ''
  ).toLowerCase();
  return (
    code === 'user_not_found' ||
    rawMessage.includes('user from sub claim in jwt does not exist')
  );
}

export function extractAuthErrorMessage(
  err: unknown,
  fallback = 'Terjadi kesalahan autentikasi. Silakan coba lagi.'
): string {
  if (!err || typeof err !== 'object') {
    return typeof err === 'string' && err ? err : fallback;
  }

  const maybeErr = err as {
    code?: string;
    message?: string;
    error_description?: string;
  };

  const code = (maybeErr.code ?? '').toLowerCase();
  const rawMessage =
    maybeErr.message ?? maybeErr.error_description ?? '';
  const lower = rawMessage.toLowerCase();

  if (
    code === 'invalid_credentials' ||
    lower.includes('invalid login credentials')
  ) {
    return 'Email atau password Owner tidak sesuai.';
  }
  if (
    code === 'user_already_exists' ||
    code === 'email_exists' ||
    lower.includes('already registered')
  ) {
    return 'Email ini sudah terdaftar. Silakan masuk melalui halaman Login.';
  }
  if (code === 'weak_password' || lower.includes('password should be at least')) {
    const minMatch = rawMessage.match(/(\d+)/);
    if (minMatch) {
      return `Password minimal ${minMatch[1]} karakter.`;
    }
    return 'Password terlalu lemah. Gunakan minimal 8 karakter dengan kombinasi yang kuat.';
  }
  if (code === 'same_password' || lower.includes('different from the old password')) {
    return 'Password baru harus berbeda dari password sebelumnya.';
  }
  if (
    code === 'over_request_rate_limit' ||
    code === 'over_email_send_rate_limit' ||
    lower.includes('rate limit')
  ) {
    return 'Terlalu banyak percobaan. Tunggu beberapa saat sebelum mencoba lagi.';
  }
  if (
    code === 'mfa_verification_failed' ||
    lower.includes('invalid totp code') ||
    lower.includes('invalid_totp')
  ) {
    return 'Kode OTP Authenticator tidak sesuai atau sudah kedaluwarsa. Periksa kembali.';
  }
  if (code === 'email_not_confirmed' || lower.includes('email not confirmed')) {
    return 'Email belum dikonfirmasi. Cek kotak masuk atau matikan Confirm email di Supabase Dashboard.';
  }
  if (isStaleSessionError(err)) {
    return 'Sesi akun sudah tidak valid atau akun tidak ditemukan. Silakan masuk atau daftar kembali.';
  }

  return rawMessage || fallback;
}
