/** Comptes de démonstration uniquement. Ne remplace pas une authentification serveur. */
import type { AppUser } from '@/auth/AuthContext';

const KEY = 'asm-applicant-accounts';
interface ApplicantAccount {
  user: AppUser;
  salt: number[];
  passwordHash: number[];
}
export function readApplicantAccounts(): ApplicantAccount[] {
  const value = localStorage.getItem(KEY);
  if (!value) return [];
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed))
    throw new Error('Le registre local des comptes est invalide.');
  return parsed;
}
async function hashPassword(
  password: string,
  salt: number[],
): Promise<number[]> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: new Uint8Array(salt),
      iterations: 210_000,
      hash: 'SHA-256',
    },
    key,
    256,
  );
  return Array.from(new Uint8Array(bits));
}
export async function createLocalApplicant(input: {
  name: string;
  email: string;
  password: string;
  profile: 'participant' | 'soumissionnaire';
}): Promise<AppUser> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (
    name.length < 2 ||
    name.length > 160 ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  )
    throw new Error('Vérifiez votre nom et votre adresse e-mail.');
  if (input.password.length < 10 || input.password.length > 128)
    throw new Error(
      'Le mot de passe doit contenir entre 10 et 128 caractères.',
    );
  const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)));
  const passwordHash = await hashPassword(input.password, salt);
  const accounts = readApplicantAccounts();
  if (accounts.some((account) => account.user.email.toLowerCase() === email))
    throw new Error('Un compte existe déjà avec cet e-mail. Connectez-vous.');
  const user: AppUser = {
    id: 'applicant-' + crypto.randomUUID(),
    name,
    email,
    space: 'participant',
    role: input.profile === 'participant' ? 'Participant' : 'Soumissionnaire',
  };
  localStorage.setItem(
    KEY,
    JSON.stringify([...accounts, { user, salt, passwordHash }]),
  );
  return user;
}
export async function authenticateLocalApplicant(
  email: string,
  password: string,
): Promise<AppUser | null> {
  const account = readApplicantAccounts().find(
    (item) => item.user.email.toLowerCase() === email.trim().toLowerCase(),
  );
  if (!account) return null;
  const hash = await hashPassword(password, account.salt);
  if (
    hash.length !== account.passwordHash.length ||
    !hash.every((value, i) => value === account.passwordHash[i])
  )
    throw new Error('Mot de passe incorrect.');
  return account.user;
}
