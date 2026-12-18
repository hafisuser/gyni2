import { useState, type FormEvent } from 'react';
import { useAuth } from '@/auth/AuthContext';

const inputClass =
  'w-full rounded-xl border border-[#1B1A1B]/20 bg-white px-4 py-3 text-sm text-[#1B1A1B] focus:border-[#FC640F] focus:outline-none focus:ring-2 focus:ring-[#FC640F]/20';

export default function ApplicantAuthGate() {
  const { user, login, logout, createApplicantAccount } = useAuth();
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [profile, setProfile] = useState<'participant' | 'soumissionnaire'>(
    'soumissionnaire',
  );
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Mode distant : demande de compte enregistrée, en attente de validation.
  const [pendingMessage, setPendingMessage] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (mode === 'register' && password !== confirmation)
      return setError('Les mots de passe ne correspondent pas.');
    if (mode === 'register' && !consent)
      return setError(
        'Votre accord est nécessaire pour créer ce compte local de démonstration.',
      );
    setBusy(true);
    try {
      let result: { ok: boolean; error?: string; pending?: boolean; message?: string };
      result =
        mode === 'login'
          ? await login(email, password)
          : await createApplicantAccount({ name, email, password, profile });
      if (!result.ok) setError(result.error ?? 'Impossible de poursuivre.');
      else if (result.pending) {
        setPendingMessage(result.message ?? '');
        setPassword('');
        setConfirmation('');
      } else {
        setPassword('');
        setConfirmation('');
      }
    } catch {
      setError(
        'Service indisponible. Vérifiez que le stockage du navigateur est autorisé puis réessayez.',
      );
    } finally {
      setBusy(false);
    }
  };

  if (pendingMessage)
    return (
      <div className="rounded-xl border border-[#FC640F]/30 bg-[#FC640F]/5 p-5">
        <h3 className="text-lg font-semibold">
          Demande de compte envoyée
        </h3>
        <p className="mt-2 text-sm leading-relaxed">{pendingMessage}</p>
        <button
          type="button"
          onClick={() => {
            setPendingMessage('');
            setMode('login');
          }}
          className="mt-4 rounded-xl bg-[#1B1A1B] px-5 py-3 text-white"
        >
          Aller à la connexion
        </button>
      </div>
    );

  if (user)
    return (
      <div className="space-y-5">
        <h3 className="text-xl font-semibold">
          Compte participant ou soumissionnaire requis
        </h3>
        <p className="text-sm leading-relaxed">
          Vous êtes connecté(e) en tant que {user.name} dans l’espace «{' '}
          {user.space} ». Pour candidater, utilisez votre compte participant ou
          soumissionnaire.
        </p>
        <button
          type="button"
          onClick={logout}
          className="rounded-xl bg-[#1B1A1B] px-5 py-3 text-white"
        >
          Se déconnecter pour utiliser un autre compte
        </button>
      </div>
    );

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#FC640F]">
          Avant de commencer · votre compte
        </p>
        <h3 className="mt-2 text-xl font-semibold">
          {mode === 'register'
            ? 'Créez votre compte pour candidater'
            : 'Connectez-vous pour poursuivre'}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-[#1B1A1B]/65">
          Les participants et soumissionnaires déjà connectés accèdent
          directement aux six étapes du formulaire.
        </p>
      </div>
      <div
        className="flex gap-2"
        role="group"
        aria-label="Choisir inscription ou connexion"
      >
        {(['register', 'login'] as const).map((value) => (
          <button
            type="button"
            key={value}
            aria-pressed={mode === value}
            disabled={busy}
            onClick={() => {
              setMode(value);
              setPassword('');
              setConfirmation('');
              setError('');
            }}
            className={`flex-1 rounded-full border px-4 py-2 text-sm ${mode === value ? 'border-[#1B1A1B] bg-[#1B1A1B] text-white' : 'border-[#1B1A1B]/20'}`}
          >
            {value === 'register' ? 'Créer un compte' : 'J’ai déjà un compte'}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="space-y-4">
        <fieldset disabled={busy} className="space-y-4 disabled:opacity-60">
          {mode === 'register' && (
            <>
              <label className="block text-sm font-medium">
                Nom et prénom *
                <input
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={160}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className={`${inputClass} mt-2`}
                />
              </label>
              <label className="block text-sm font-medium">
                Profil du compte *
                <select
                  value={profile}
                  onChange={(event) =>
                    setProfile(event.target.value as typeof profile)
                  }
                  className={`${inputClass} mt-2`}
                >
                  <option value="soumissionnaire">Soumissionnaire</option>
                  <option value="participant">Participant</option>
                </select>
              </label>
            </>
          )}
          <label className="block text-sm font-medium">
            Adresse e-mail *
            <input
              autoComplete="email"
              type="email"
              required
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={`${inputClass} mt-2`}
            />
          </label>
          <label className="block text-sm font-medium">
            Mot de passe *
            <input
              autoComplete={
                mode === 'register' ? 'new-password' : 'current-password'
              }
              type="password"
              required
              minLength={mode === 'register' ? 10 : undefined}
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={`${inputClass} mt-2`}
            />
            {mode === 'register' && (
              <span className="mt-1 block text-xs font-normal text-[#1B1A1B]/60">
                10 caractères minimum. Utilisez un mot de passe réservé à cette
                démonstration.
              </span>
            )}
          </label>
          {mode === 'register' && (
            <>
              <label className="block text-sm font-medium">
                Confirmer le mot de passe *
                <input
                  autoComplete="new-password"
                  type="password"
                  required
                  minLength={10}
                  maxLength={128}
                  value={confirmation}
                  onChange={(event) => setConfirmation(event.target.value)}
                  className={`${inputClass} mt-2`}
                />
              </label>
              <label className="flex items-start gap-3 text-sm leading-relaxed">
                <input
                  type="checkbox"
                  required
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 accent-[#FC640F]"
                />
                J’accepte la création d’un compte de démonstration stocké dans
                ce navigateur. Ce compte ne constitue pas une inscription sur un
                serveur ASM.
              </label>
            </>
          )}
        </fieldset>
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-[#1B1A1B] px-5 py-3 font-semibold text-white transition-colors hover:bg-[#FC640F] disabled:opacity-50"
        >
          {busy
            ? 'Veuillez patienter…'
            : mode === 'register'
              ? 'Créer mon compte et commencer'
              : 'Me connecter et continuer'}
        </button>
      </form>
    </div>
  );
}
