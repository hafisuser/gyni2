import { CONTENT_MODE, getBackendClient } from '@/lib/backend';
import type { User } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useEffect,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  authenticateLocalApplicant,
  createLocalApplicant,
  readApplicantAccounts,
} from '@/lib/applicantAccounts';

export type Space = 'admin' | 'participant' | 'donateur' | 'commercial';

export interface AppUser {
  id: string;
  email: string;
  name: string;
  space: Space;
  role: string;
}

interface DemoAccount {
  id: string;
  email: string;
  password: string;
  name: string;
  space: Space;
  role: string;
}

/**
 * Comptes démo par espace.
 * Mode local uniquement. En mode Supabase, connexion réelle et rôle admin
 * lu exclusivement dans app_metadata ; aucune session démo n’est restaurée.
 */
export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: 'u-admin',
    email: 'admin@amour-solidarite.org',
    password: 'admin123',
    name: 'Camille Laurent',
    space: 'admin',
    role: 'Administrateur',
  },
  {
    id: 'u-participant',
    email: 'participant@amour-solidarite.org',
    password: 'participant123',
    name: 'Amina Diop',
    space: 'participant',
    role: 'Bénéficiaire',
  },
  {
    id: 'u-donateur',
    email: 'donateur@amour-solidarite.org',
    password: 'donateur123',
    name: 'Sophie Martin',
    space: 'donateur',
    role: 'Donatrice',
  },
  {
    id: 'u-commercial',
    email: 'commercial@amour-solidarite.org',
    password: 'commercial123',
    name: 'David Okafor',
    space: 'commercial',
    role: 'Responsable partenariats',
  },
];

const STORAGE_KEY = 'asm-session';
// Comptes creables automatiquement apres un don (pour detecter les doublons)
const ACCOUNTS_KEY = 'asm-accounts';
// Comptes donateur crees apres un don : stockent le mot de passe pour permettre
// la connexion ulterieure (espace « donateur »).
const DONOR_ACCOUNTS_KEY = 'asm-donor-accounts';
// Inscriptions soumis via le formulaire « s'inscrire » de la page de connexion,
// en attente de validation par l'administration
const REGISTRATIONS_KEY = 'asm-registrations';

/** Compte donateur stocke avec son mot de passe (pour la connexion). */
interface StoredDonorAccount extends AppUser {
  password: string;
}

export type RegistrationStatus = 'pending' | 'approved' | 'rejected';

export interface Registration {
  id: string;
  name: string;
  email: string;
  password: string;
  space: Space;
  status: RegistrationStatus;
  createdAt: string;
}

/** Rôle associé à chaque espace pour les comptes créés après validation. */
const ROLE_BY_SPACE: Record<Space, string> = {
  admin: 'Administrateur',
  participant: 'Bénéficiaire',
  donateur: 'Donatrice',
  commercial: 'Responsable partenariats',
};

interface AuthContextValue {
  user: AppUser | null;
  isAuthenticated: boolean;
  authLoading: boolean;
  login: (
    email: string,
    password: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  /**
   * Cree automatiquement un compte donateur (espace « donateur ») apres un don
   * confirme : la session est ouverte et le compte (avec mot de passe) est
   * stocke pour les accès futurs. Retourne le compte créé.
   */
  createDonorAccount: (input: {
    name: string;
    email: string;
    password?: string;
  }) => Promise<{ ok: boolean; user?: AppUser; error?: string }>;
  /** Compte participant/soumissionnaire dans le mode de démonstration local. */
  createApplicantAccount: (input: {
    name: string;
    email: string;
    password: string;
    profile: 'participant' | 'soumissionnaire';
  }) => Promise<{ ok: boolean; user?: AppUser; error?: string }>;
  /** Soumet une inscription en attente de validation par l'administration. */
  register: (input: {
    name: string;
    email: string;
    password: string;
    space: Space;
  }) => Promise<{ ok: boolean; error?: string }>;
  /** Liste les inscriptions (tableau de bord admin). */
  listRegistrations: () => Registration[];
  /** Valide une inscription : crée le compte et le passe à approuvé. */
  approveRegistration: (id: string) => Promise<{ ok: boolean; error?: string }>;
  /** Refuse une inscription et la passe à refusée. */
  rejectRegistration: (id: string) => Promise<{ ok: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  // Restauration synchrone de la session au chargement : la session persistée
  // est disponible dès le premier rendu, pour que RequireAuth ne redirige pas
  // vers /connexion avant que la session ne soit chargée.
  const [user, setUser] = useState<AppUser | null>(() => {
    if (CONTENT_MODE === 'supabase') return null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AppUser;
        if (parsed && parsed.email) return parsed;
      }
    } catch {
      // ignore
    }
    return null;
  });

  const [authLoading, setAuthLoading] = useState(CONTENT_MODE === 'supabase');
  const backendUser = (remote: User): AppUser => {
    const admin = remote.app_metadata.role === 'admin';
    const candidate = remote.app_metadata.space;
    const space: Space = admin
      ? 'admin'
      : ['participant', 'donateur', 'commercial'].includes(candidate)
        ? candidate
        : 'participant';
    return {
      id: remote.id,
      email: remote.email ?? '',
      name: remote.user_metadata.name ?? remote.email ?? 'Compte ASM',
      space,
      role: ROLE_BY_SPACE[space],
    };
  };
  useEffect(() => {
    if (CONTENT_MODE !== 'supabase') return;
    let mounted = true;
    try {
      const client = getBackendClient();
      const {
        data: { subscription },
      } = client.auth.onAuthStateChange((_event, session) => {
        if (mounted) {
          setUser(session ? backendUser(session.user) : null);
          setAuthLoading(false);
        }
      });
      client.auth
        .getUser()
        .then(({ data }) => {
          if (mounted) {
            setUser(data.user ? backendUser(data.user) : null);
            setAuthLoading(false);
          }
        })
        .catch(() => {
          if (mounted) setAuthLoading(false);
        });
      return () => {
        mounted = false;
        subscription.unsubscribe();
      };
    } catch {
      setAuthLoading(false);
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    if (CONTENT_MODE === 'supabase') {
      try {
        const { data, error } =
          await getBackendClient().auth.signInWithPassword({
            email: email.trim(),
            password,
          });
        if (error || !data.user)
          return {
            ok: false,
            error: 'Connexion refusée. Vérifiez vos identifiants Supabase.',
          };
        setUser(backendUser(data.user));
        return { ok: true };
      } catch (e) {
        return {
          ok: false,
          error: e instanceof Error ? e.message : 'Connexion indisponible.',
        };
      }
    }
    // Simule une latence réseau
    await new Promise((resolve) => setTimeout(resolve, 450));
    const emailLower = email.trim().toLowerCase();
    const account = DEMO_ACCOUNTS.find(
      (a) => a.email.toLowerCase() === emailLower,
    );
    let appUser: AppUser;
    if (account) {
      if (account.password !== password) {
        return { ok: false, error: 'Mot de passe incorrect.' };
      }
      appUser = {
        id: account.id,
        email: account.email,
        name: account.name,
        space: account.space,
        role: account.role,
      };
    } else {
      // Compte créé après validation d'une inscription
      const reg = readRegistrations().find(
        (r) => r.email.toLowerCase() === emailLower && r.status === 'approved',
      );
      if (reg) {
        if (reg.password !== password) {
          return { ok: false, error: 'Mot de passe incorrect.' };
        }
        appUser = {
          id: reg.id,
          email: reg.email,
          name: reg.name,
          space: reg.space,
          role: ROLE_BY_SPACE[reg.space],
        };
      } else {
        try {
          const applicant = await authenticateLocalApplicant(
            emailLower,
            password,
          );
          if (applicant) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(applicant));
            setUser(applicant);
            return { ok: true };
          }
        } catch (error) {
          return {
            ok: false,
            error:
              error instanceof Error ? error.message : 'Connexion impossible.',
          };
        }
        // Compte donateur créé automatiquement après un don
        const donor = readDonorAccounts().find(
          (a) => a.email.toLowerCase() === emailLower,
        );
        if (!donor) {
          return { ok: false, error: 'Compte introuvable.' };
        }
        if (donor.password !== password) {
          return { ok: false, error: 'Mot de passe incorrect.' };
        }
        appUser = {
          id: donor.id,
          email: donor.email,
          name: donor.name,
          space: donor.space,
          role: donor.role,
        };
      }
    }
    setUser(appUser);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appUser));
    } catch {
      // ignore
    }
    return { ok: true };
  }, []);

  const logout = useCallback(() => {
    if (CONTENT_MODE === 'supabase') {
      void getBackendClient().auth.signOut({ scope: 'local' });
    }
    setUser(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  // Lecture des comptes donateur (avec mot de passe)
  const readDonorAccounts = (): StoredDonorAccount[] => {
    try {
      const raw = localStorage.getItem(DONOR_ACCOUNTS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as StoredDonorAccount[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  // Cree un compte donateur (espace « donateur ») apres un don confirme :
  // verifie les doublons, ouvre la session, stocke le compte avec son mot de
  // passe pour permettre la connexion ulterieure.
  const createDonorAccount = useCallback(
    async (input: { name: string; email: string; password?: string }) => {
      if (CONTENT_MODE === 'supabase')
        return {
          ok: false,
          error:
            'Ce parcours de création de compte reste à raccorder à Supabase. Aucun compte local ne sera créé en mode distant.',
        };
      await new Promise((resolve) => setTimeout(resolve, 300));
      const email = input.email.trim().toLowerCase();
      const name = input.name.trim();
      const password = input.password ?? '';
      if (!email || !name) {
        return { ok: false, error: 'Informations invalides.' };
      }
      if (password && password.length < 6) {
        return {
          ok: false,
          error: 'Le mot de passe doit contenir au moins 6 caractères.',
        };
      }

      // Verifie les doublons : comptes demo + comptes donateur + inscriptions
      const existingEmails = new Set(
        DEMO_ACCOUNTS.map((a) => a.email.toLowerCase()),
      );
      readDonorAccounts().forEach((u) =>
        existingEmails.add(u.email.toLowerCase()),
      );
      readApplicantAccounts().forEach((account) =>
        existingEmails.add(account.user.email.toLowerCase()),
      );
      readRegistrations().forEach((r) => {
        if (r.status !== 'rejected') existingEmails.add(r.email.toLowerCase());
      });
      if (existingEmails.has(email)) {
        return { ok: false, error: 'Un compte existe deja avec cet email.' };
      }

      const appUser: AppUser = {
        id: 'donor-' + Date.now(),
        email: input.email.trim(),
        name,
        space: 'donateur',
        role: ROLE_BY_SPACE.donateur,
      };
      setUser(appUser);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(appUser));
        // Stocke le compte avec le mot de passe pour la connexion future
        localStorage.setItem(
          DONOR_ACCOUNTS_KEY,
          JSON.stringify([...readDonorAccounts(), { ...appUser, password }]),
        );
      } catch {
        // ignore
      }
      return { ok: true, user: appUser };
    },
    [],
  );

  // Lecture/écriture des inscriptions en attente de validation
  const readRegistrations = (): Registration[] => {
    try {
      const raw = localStorage.getItem(REGISTRATIONS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as Registration[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      // ignore
      return [];
    }
  };

  const writeRegistrations = (regs: Registration[]) => {
    try {
      localStorage.setItem(REGISTRATIONS_KEY, JSON.stringify(regs));
    } catch {
      // ignore
    }
  };

  // Soumet une inscription en attente de validation par l'administration
  const register = useCallback(
    async (input: {
      name: string;
      email: string;
      password: string;
      space: Space;
    }) => {
      if (CONTENT_MODE === 'supabase')
        return {
          ok: false,
          error:
            'Ce parcours de création de compte reste à raccorder à Supabase. Aucun compte local ne sera créé en mode distant.',
        };
      await new Promise((resolve) => setTimeout(resolve, 300));
      const name = input.name.trim();
      const email = input.email.trim().toLowerCase();
      if (!name || !email || !input.password) {
        return { ok: false, error: 'Informations invalides.' };
      }

      // Vérifie les doublons : comptes démo + inscriptions déjà traitées
      const existingEmails = new Set(
        DEMO_ACCOUNTS.map((a) => a.email.toLowerCase()),
      );
      readApplicantAccounts().forEach((account) =>
        existingEmails.add(account.user.email.toLowerCase()),
      );
      readDonorAccounts().forEach((account) =>
        existingEmails.add(account.email.toLowerCase()),
      );
      readRegistrations().forEach((r) => {
        if (r.status !== 'rejected') existingEmails.add(r.email.toLowerCase());
      });
      if (existingEmails.has(email)) {
        return { ok: false, error: 'Un compte existe déjà avec cet email.' };
      }

      const reg: Registration = {
        id: 'reg-' + Date.now(),
        name,
        email: input.email.trim(),
        password: input.password,
        space: input.space,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      writeRegistrations([...readRegistrations(), reg]);
      return { ok: true };
    },
    [],
  );

  const createApplicantAccount = useCallback(
    async (input: {
      name: string;
      email: string;
      password: string;
      profile: 'participant' | 'soumissionnaire';
    }) => {
      if (CONTENT_MODE === 'supabase')
        return {
          ok: false,
          error:
            'Ce parcours de création de compte reste à raccorder à Supabase. Aucun compte local ne sera créé en mode distant.',
        };
      try {
        const email = input.email.trim().toLowerCase();
        const taken =
          DEMO_ACCOUNTS.some(
            (account) => account.email.toLowerCase() === email,
          ) ||
          readDonorAccounts().some(
            (account) => account.email.toLowerCase() === email,
          ) ||
          readRegistrations().some(
            (registration) =>
              registration.email.toLowerCase() === email &&
              registration.status !== 'rejected',
          );
        if (taken)
          return {
            ok: false,
            error:
              'Cet e-mail est déjà utilisé ou en attente de validation. Connectez-vous avec votre compte.',
          };
        const applicant = await createLocalApplicant(input);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(applicant));
        setUser(applicant);
        return { ok: true, user: applicant };
      } catch (error) {
        return {
          ok: false,
          error:
            error instanceof Error
              ? error.message
              : 'Création du compte impossible. Vérifiez que le stockage du navigateur est autorisé.',
        };
      }
    },
    [],
  );

  // Valide une inscription : crée le compte (pour la connexion) et approuve
  const approveRegistration = useCallback(async (id: string) => {
    if (CONTENT_MODE === 'supabase')
      return {
        ok: false,
        error:
          'Ce parcours de création de compte reste à raccorder à Supabase. Aucun compte local ne sera créé en mode distant.',
      };

    await new Promise((resolve) => setTimeout(resolve, 200));
    const regs = readRegistrations();
    const reg = regs.find((r) => r.id === id);
    if (!reg) {
      return { ok: false, error: 'Inscription introuvable.' };
    }
    if (reg.status !== 'pending') {
      return { ok: false, error: 'Cette inscription a déjà été traitée.' };
    }

    const appUser: AppUser = {
      id: reg.id,
      email: reg.email,
      name: reg.name,
      space: reg.space,
      role: ROLE_BY_SPACE[reg.space],
    };
    // Crée le compte pour permettre la connexion ultérieure
    const created = JSON.parse(
      localStorage.getItem(ACCOUNTS_KEY) || '[]',
    ) as AppUser[];
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([...created, appUser]));
    // Passe l'inscription à approuvée
    writeRegistrations(
      regs.map((r) =>
        r.id === id ? { ...r, status: 'approved' as const } : r,
      ),
    );
    return { ok: true };
  }, []);

  // Refuse une inscription
  const rejectRegistration = useCallback(async (id: string) => {
    if (CONTENT_MODE === 'supabase')
      return {
        ok: false,
        error:
          'Ce parcours de création de compte reste à raccorder à Supabase. Aucun compte local ne sera créé en mode distant.',
      };

    await new Promise((resolve) => setTimeout(resolve, 200));
    const regs = readRegistrations();
    const reg = regs.find((r) => r.id === id);
    if (!reg) {
      return { ok: false, error: 'Inscription introuvable.' };
    }
    if (reg.status !== 'pending') {
      return { ok: false, error: 'Cette inscription a déjà été traitée.' };
    }
    writeRegistrations(
      regs.map((r) =>
        r.id === id ? { ...r, status: 'rejected' as const } : r,
      ),
    );
    return { ok: true };
  }, []);

  const listRegistrations = useCallback(
    () => (CONTENT_MODE === 'supabase' ? [] : readRegistrations()),
    [],
  );

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: user !== null,
      authLoading,
      login,
      logout,
      createDonorAccount,
      createApplicantAccount,
      register,
      listRegistrations,
      approveRegistration,
      rejectRegistration,
    }),
    [
      user,
      authLoading,
      login,
      logout,
      createDonorAccount,
      createApplicantAccount,
      register,
      listRegistrations,
      approveRegistration,
      rejectRegistration,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
