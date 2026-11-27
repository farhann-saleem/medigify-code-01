export function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function mapAuthErrorMessage(message: string): string {
  const normalized = message.trim();
  const lower = normalized.toLowerCase();

  if (lower.includes('user already registered')) {
    return 'An account with this email already exists. Log in instead.';
  }

  if (
    lower.includes('duplicate key value') ||
    (lower.includes('username') && lower.includes('already')) ||
    lower.includes('profiles_username_lower_unique')
  ) {
    return 'That username is already taken. Choose another one.';
  }

  if (lower.includes('invalid login credentials')) {
    return 'Invalid email or password.';
  }

  if (lower.includes('password should be at least')) {
    return 'Password must be at least 8 characters long.';
  }

  if (lower.includes('rate limit')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }

  if (lower.includes('database error')) {
    return 'We could not save your account right now. Please try again.';
  }

  return normalized || 'Something went wrong. Please try again.';
}
