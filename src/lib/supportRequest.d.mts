export const SUPPORT_MAX_FILE_BYTES: number;
export const SUPPORT_MAX_BODY_BYTES: number;
export const SUPPORT_ACCEPT: string;
export const SUPPORT_ADMIN_EMAIL: string;
export interface SupportFields {
  name: string;
  email: string;
  phone: string;
  message: string;
  website: string;
  requestId: string;
}
export interface SupportAttachment {
  name: string;
  type: string;
  size: number;
  content: string;
}
export function validateSupportFields(
  input: unknown,
): { value: SupportFields; error?: never } | { error: string; value?: never };
export function validateSupportFile(
  file: { name: string; type: string; size: number },
  bytes?: Uint8Array,
): string;
export function safeSupportFilename(name: string): string;
