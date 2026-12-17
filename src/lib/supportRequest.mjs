/** Validation partagée navigateur/serveur ; aucun secret et aucun stockage local. */
export const SUPPORT_MAX_FILE_BYTES = 2 * 1024 * 1024;
export const SUPPORT_MAX_BODY_BYTES = 2_850_000;
export const SUPPORT_ACCEPT =
  '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';
export const SUPPORT_ADMIN_EMAIL = 'contact@amour-solidarite.org';

export function validateSupportFields(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    return { error: 'invalid_request' };
  const value = {};
  for (const field of [
    'name',
    'email',
    'phone',
    'message',
    'website',
    'requestId',
  ]) {
    if (typeof input[field] !== 'string') return { error: 'invalid_request' };
    value[field] = input[field].trim();
  }
  if (value.website) return { error: 'invalid_request' };
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value.requestId,
    )
  )
    return { error: 'invalid_request' };
  if (
    value.name.length < 2 ||
    value.name.length > 120 ||
    /[\x00-\x1f\x7f]/.test(value.name)
  )
    return { error: 'invalid_name' };
  if (
    value.email.length > 254 ||
    !/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/.test(
      value.email,
    )
  )
    return { error: 'invalid_email' };
  const digits = value.phone.replace(/\D/g, '');
  if (
    !/^\+?[0-9 ().-]{7,32}$/.test(value.phone) ||
    digits.length < 7 ||
    digits.length > 15
  )
    return { error: 'invalid_phone' };
  if (
    value.message.length < 10 ||
    value.message.length > 5000 ||
    /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value.message)
  )
    return { error: 'invalid_message' };
  return { value };
}

export function validateSupportFile(file, bytes) {
  if (
    !file ||
    typeof file.name !== 'string' ||
    typeof file.type !== 'string' ||
    !Number.isSafeInteger(file.size) ||
    file.size <= 0 ||
    file.size > SUPPORT_MAX_FILE_BYTES
  )
    return 'invalid_file';
  if (file.name.length > 180 || /[\x00-\x1f\x7f/\\]/.test(file.name))
    return 'invalid_file';
  const extension = file.name.toLowerCase().split('.').pop();
  const types = {
    pdf: 'application/pdf',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
  };
  if (!types[extension] || file.type !== types[extension])
    return 'invalid_file';
  if (bytes) {
    if (bytes.length !== file.size) return 'invalid_file';
    const starts = (...signature) =>
      signature.every((byte, index) => bytes[index] === byte);
    const valid =
      extension === 'pdf'
        ? starts(0x25, 0x50, 0x44, 0x46, 0x2d)
        : extension === 'png'
          ? starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)
          : starts(0xff, 0xd8, 0xff);
    if (!valid) return 'invalid_file';
  }
  return '';
}

export function safeSupportFilename(name) {
  const extension = name.toLowerCase().split('.').pop();
  const stem = name
    .slice(0, -(extension.length + 1))
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return `${stem || 'piece-jointe'}.${extension}`;
}
