export function validateAuth(values, isRegister) {
  const errors = {};
  if (isRegister && (!values.name?.trim() || values.name.trim().length < 2 || values.name.trim().length > 80)) {
    errors.name = 'Name must be between 2 and 80 characters.';
  }
  if (!values.email?.trim() || values.email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  if (!values.password || (isRegister && values.password.length < 8) || new TextEncoder().encode(values.password).length > 72) {
    errors.password = isRegister ? 'Use at least 8 characters and no more than 72 bytes.' : 'Enter a valid password.';
  }
  return errors;
}
