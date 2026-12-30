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

/**
 * Version de consentement et libellés d'erreur des parcours distants.
 * Les messages serveur (RPC) arrivent en texte brut ; on les reconnait par
 * sous-chaîne pour afficher un message clair à l'utilisateur.
 */
const CONSENT_VERSION = 'asm-compte-v1';
const remoteError = (message: string, fallback: string) => {
  if (message.includes('existe déjà'))
    return 'Une demande existe déjà pour cette adresse.';
  if (message.includes('idempotence'))
    return 'Cette demande a déjà été envoyée. Merci de patienter.';
  if (message.includes('invalide'))
    return 'Informations invalides. Vérifiez le nom et l’adresse e-mail.';
  if (message.includes('ne peut pas être utilisée'))
    return 'Cette adresse n’est pas autorisée ici.';
  if (message.includes('Mot de passe invalide'))
    return 'Le mot de passe doit contenir entre 6 et 72 caractères.';
  if (message.includes('Administrateur authentifié'))
    return 'Action réservée à l’administration. Connectez-vous avec un compte administrateur.';
  return fallback;
};

export type Space = 'admin' | 'participant' | 'donateur' | 'commercial';

export interface AppUser {
  id: string;
  email: string;
  name: string;
  space: Space;
  role: string;
}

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
   * Cree un compte donateur apres un don confirme. En mode distant, la
   * fonction enregistre une demande en attente de validation (pending) sans
   * ouvrir de session ; en mode local, la session est ouverte directement.
   */
  createDonorAccount: (input: {
    name: string;
    email: string;
    password?: string;
  }) => Promise<{
    ok: boolean;
    user?: AppUser;
    pending?: boolean;
    message?: string;
    error?: string;
  }>;
  /**
   * Compte participant/soumissionnaire. En mode distant, enregistre une
   * demande en attente de validation (pending) sans ouvrir de session.
   */
  createApplicantAccount: (input: {
    name: string;
    email: string;
    password: string;
    profile: 'participant' | 'soumissionnaire';
  }) => Promise<{
    ok: boolean;
    user?: AppUser;
    pending?: boolean;
    message?: string;
    error?: string;
  }>;
  /** Soumet une inscription en attente de validation par l'administration. */
  register: (input: {
    name: string;
    email: string;
    password: string;
    space: Space;
  }) => Promise<{
    ok: boolean;
    pending?: boolean;
    message?: string;
    error?: string;
  }>;
  /**
   * Liste les inscriptions (tableau de bord admin). En mode distant, la liste
   * est chargée en arrière-plan et mise à jour via l'abonnement temps réel.
   */
  listRegistrations: () => Registration[];
  refreshRegistrations: () => Promise<boolean>;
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
        if (parsed && parsed.email && !['u-admin', 'u-participant', 'u-donateur', 'u-commercial'].includes(parsed.id)) return parsed;
      }
    } catch {
      // ignore
    }
    return null;
  });

  const [remoteRegistrations, setRemoteRegistrations] = useState<Registration[]>([]);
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
    let appUser: AppUser;
    {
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
      if (CONTENT_MODE === 'supabase') {
        try {
          const { error } = await getBackendClient()
            .rpc('submit_account_request', {
              p_full_name: input.name.trim(),
              p_email: input.email.trim(),
              p_requested_space: 'donateur',
              p_applicant_profile: null,
              p_consent_version: CONSENT_VERSION,
              p_idempotency_key: crypto.randomUUID(),
              p_password: input.password ?? null,
            });
          if (error)
            return {
              ok: false,
              error: remoteError(
                error.message,
                'Envoi de la demande impossible. Réessayez dans un instant.',
              ),
            };
          return {
            ok: true,
            pending: true,
            message:
              'Votre demande de compte donateur a été enregistrée. Elle sera examinée par l’administration ASM.',
          };
        } catch {
          return {
            ok: false,
            error: 'Service indisponible. Réessayez dans un instant.',
          };
        }
      }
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

      // Verifie les doublons : comptes donateur + inscriptions
      const existingEmails = new Set<string>();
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
      if (CONTENT_MODE === 'supabase') {
        if (input.space === 'admin') {
          return {
            ok: false,
            error:
              'Le compte administrateur est unique et ne peut pas être créé via l’inscription.',
          };
        }
        try {
          const { error } = await getBackendClient()
            .rpc('submit_account_request', {
              p_full_name: input.name.trim(),
              p_email: input.email.trim(),
              p_requested_space: input.space,
              p_applicant_profile: null,
              p_consent_version: CONSENT_VERSION,
              p_idempotency_key: crypto.randomUUID(),
              p_password: input.password,
            });
          if (error)
            return {
              ok: false,
              error: remoteError(
                error.message,
                'Envoi de la demande impossible. Réessayez dans un instant.',
              ),
            };
          return {
            ok: true,
            pending: true,
            message:
              'Votre demande a été enregistrée. Elle sera examinée par l’administration ASM.',
          };
        } catch {
          return {
            ok: false,
            error: 'Service indisponible. Réessayez dans un instant.',
          };
        }
      }
      await new Promise((resolve) => setTimeout(resolve, 300));
      const name = input.name.trim();
      const email = input.email.trim().toLowerCase();
      if (!name || !email || !input.password) {
        return { ok: false, error: 'Informations invalides.' };
      }
      // Un compte administrateur ne peut jamais être créé via l'inscription :
      // le rôle admin est réservé au compte unique provisionné côté serveur.
      if (input.space === 'admin') {
        return {
          ok: false,
          error:
            'Le compte administrateur est unique et ne peut pas être créé via l’inscription.',
        };
      }

      // Vérifie les doublons : comptes existants et inscriptions déjà traitées
      const existingEmails = new Set<string>();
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
      if (CONTENT_MODE === 'supabase') {
        try {
          const { error } = await getBackendClient()
            .rpc('submit_account_request', {
              p_full_name: input.name.trim(),
              p_email: input.email.trim(),
              p_requested_space: 'participant',
              p_applicant_profile: input.profile,
              p_consent_version: CONSENT_VERSION,
              p_idempotency_key: crypto.randomUUID(),
              p_password: input.password,
            });
          if (error)
            return {
              ok: false,
              error: remoteError(
                error.message,
                'Envoi de la demande impossible. Réessayez dans un instant.',
              ),
            };
          return {
            ok: true,
            pending: true,
            message:
              'Votre demande de compte participant a été enregistrée. Vous pourrez vous connecter après validation par l’administration ASM.',
          };
        } catch {
          return {
            ok: false,
            error: 'Service indisponible. Réessayez dans un instant.',
          };
        }
      }
      try {
        const email = input.email.trim().toLowerCase();
        const taken =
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
    if (CONTENT_MODE === 'supabase') {
      try {
        const { error } = await getBackendClient()
          .rpc('decide_account_request', {
            p_request_id: id,
            p_decision: 'approved',
          });
        if (error) return { ok: false, error: error.message };
        return { ok: true };
      } catch {
        return { ok: false, error: 'Validation impossible. Réessayez.' };
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 200));
    const regs = readRegistrations();
    const reg = regs.find((r) => r.id === id);
    if (!reg) {
      return { ok: false, error: 'Inscription introuvable.' };
    }
    if (reg.status !== 'pending') {
      return { ok: false, error: 'Cette inscription a déjà été traitée.' };
    }
    // Aucune validation ne peut produire un compte administrateur.
    if (reg.space === 'admin') {
      return {
        ok: false,
        error:
          'Un compte administrateur ne peut pas être créé via l’inscription.',
      };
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
    if (CONTENT_MODE === 'supabase') {
      try {
        const { error } = await getBackendClient()
          .rpc('decide_account_request', {
            p_request_id: id,
            p_decision: 'rejected',
          });
        if (error) return { ok: false, error: error.message };
        return { ok: true };
      } catch {
        return { ok: false, error: 'Refus impossible. Réessayez.' };
      }
    }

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
    (): Registration[] =>
      CONTENT_MODE === 'supabase' ? remoteRegistrations : readRegistrations(),
    [remoteRegistrations],
  );

  const refreshRegistrations = useCallback(async (): Promise<boolean> => {
    if (CONTENT_MODE !== 'supabase') return true;
    try {
      const { data, error } = await getBackendClient().from('account_requests')
        .select('id, full_name, email, requested_space, status, created_at')
        .order('created_at', { ascending: false });
      if (error || !Array.isArray(data)) return false;
      const mapRemote = (rows: {
      id: string;
      full_name: string;
      email: string;
      requested_space: Space;
      status: RegistrationStatus;
      created_at: string;
    }[]): Registration[] =>
      rows.map((row) => ({
        id: row.id,
        name: row.full_name,
        email: row.email,
        password: '',
        space: row.requested_space,
        status: row.status,
        createdAt: row.created_at,
      }));
      setRemoteRegistrations(mapRemote(data));
      return true;
    } catch { return false; }
  }, []);

  // Mode distant : charge les demandes de compte et les maintient à jour.
  useEffect(() => {
    if (CONTENT_MODE !== 'supabase' || user?.space !== 'admin') return;
    const client = getBackendClient();
    void refreshRegistrations();
    const channel = client
      .channel('account-requests-admin')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'account_requests' },
        () => void refreshRegistrations(),
      )
      .subscribe();
    return () => {
      void client.removeChannel(channel);
    };
  }, [user, refreshRegistrations]);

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
      refreshRegistrations,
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
      refreshRegistrations,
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
