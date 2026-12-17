import { CONTENT_MODE } from '@/lib/backend';
import { useState, type FormEvent } from 'react';
import { Navigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Mail,
  Lock,
  LogIn,
  ShieldCheck,
  ArrowLeft,
  Eye,
  EyeOff,
  UserPlus,
  CheckCircle2,
} from 'lucide-react';
import { useAuth, DEMO_ACCOUNTS } from '@/auth/AuthContext';
import { useLanguage } from '@/i18n/LanguageContext';
import { notifyAdminOfRegistration } from '@/lib/mail';

export default function Login() {
  const { t } = useLanguage();
  const { login, register, isAuthenticated, user } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Mode inscription (formulaire d'inscription en attente de validation admin)
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regSpace, setRegSpace] = useState<
    'admin' | 'participant' | 'donateur' | 'commercial'
  >('participant');
  const [regError, setRegError] = useState('');
  const [regSubmitting, setRegSubmitting] = useState(false);
  const [regSuccess, setRegSuccess] = useState(false);

  // Si déjà authentifié, redirection directe vers l'espace
  if (isAuthenticated && user) {
    return <Navigate to={`/${user.space}`} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await login(email, password);
      if (!result.ok) setError(result.error ?? 'Erreur de connexion.');
      // La session du contexte détermine la destination via <Navigate>.
    } catch {
      setError(
        'Connexion impossible. Vérifiez que le stockage du navigateur est autorisé.',
      );
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError('');
  };

  const toggleMode = () => {
    setMode((m) => (m === 'login' ? 'register' : 'login'));
    setError('');
    setRegError('');
    setRegSuccess(false);
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setRegError('');
    if (!regName.trim()) {
      setRegError(t('auth.registerErrorName'));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regEmail.trim())) {
      setRegError(t('auth.registerErrorEmail'));
      return;
    }
    if (regPassword.length < 6) {
      setRegError(t('auth.registerErrorPassword'));
      return;
    }
    setRegSubmitting(true);
    const result = await register({
      name: regName,
      email: regEmail,
      password: regPassword,
      space: regSpace,
    });
    setRegSubmitting(false);
    if (result.ok) {
      // Notifie l'administration de la nouvelle inscription à valider
      await notifyAdminOfRegistration({
        name: regName,
        email: regEmail,
        space: t(`space.${regSpace}.label`),
      });
      setRegSuccess(true);
    } else {
      setRegError(result.error ?? 'Erreur lors de l’inscription.');
    }
  };

  return (
    <div className="min-h-screen w-full flex bg-[#F9F4EC]">
      {/* ===== Panneau marque (gauche) : image de fond + overlay vert ===== */}
      <div className="hidden lg:flex lg:w-[46%] lg:flex-col justify-between p-12 xl:p-16 text-[#F9F4EC] relative overflow-hidden">
        {/* Image de fond (illustration NGO) */}
        <img
          src="/images/login-panel.jpg"
          alt={t('auth.heroTitle')}
          className="absolute inset-0 w-full h-full object-cover"
        />
        {/* Overlay vert pour la lisibilité et l'harmonie de la palette */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(150deg, rgba(6,34,21,0.94) 0%, rgba(17,83,52,0.80) 55%, rgba(6,34,21,0.94) 100%)',
          }}
        />
        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-[14px] bg-[#F9F4EC]/15 border border-[#F9F4EC]/25 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6 text-[#F9F4EC]" />
            </div>
            <div className="flex flex-col">
              <span
                className="text-[20px] font-bold leading-tight"
                style={{ fontFamily: "'Averia Serif Libre', serif" }}
              >
                Amour Solidarité Mondial
              </span>
              <span className="text-[12px] text-[#F9F4EC]/70">
                Espace sécurisé
              </span>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex flex-col gap-6 max-w-[440px]">
          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-[40px] xl:text-[48px] leading-[1.05] font-bold"
            style={{ fontFamily: "'Averia Serif Libre', serif" }}
          >
            {t('auth.heroTitle')}
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-[16px] leading-[1.5] text-[#F9F4EC]/85"
          >
            {t('auth.heroSubtitle')}
          </motion.p>
          <div className="flex flex-col gap-3 pt-2">
            {(['admin', 'participant', 'donateur', 'commercial'] as const).map(
              (space) => (
                <div
                  key={space}
                  className="flex items-center gap-3 bg-[#F9F4EC]/8 border border-[#F9F4EC]/15 rounded-[12px] px-4 py-3"
                >
                  <div className="w-9 h-9 rounded-[10px] bg-[#F9F4EC]/12 flex items-center justify-center text-[#F9F4EC]">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <span className="text-[14px] font-medium text-[#F9F4EC]/90">
                    {t(`space.${space}.label`)}
                  </span>
                </div>
              ),
            )}
          </div>
        </div>

        <div className="relative z-10 text-[13px] text-[#F9F4EC]/60">
          {t('auth.footerNote')}
        </div>
      </div>

      {/* ===== Formulaire (droite) ===== */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[420px] flex flex-col gap-8">
          <div className="flex flex-col gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-[14px] text-[#115334]/70 hover:text-[#115334] transition-colors w-fit"
            >
              <ArrowLeft className="w-4 h-4" />
              {t('auth.backToSite')}
            </Link>
            <div>
              <h2
                className="text-[32px] sm:text-[36px] font-bold text-[#115334] leading-tight"
                style={{ fontFamily: "'Averia Serif Libre', serif" }}
              >
                {mode === 'login' ? t('auth.title') : t('auth.registerTitle')}
              </h2>
              <p className="mt-2 text-[15px] text-[#115334]/70">
                {mode === 'login'
                  ? t('auth.subtitle')
                  : t('auth.registerSubtitle')}
              </p>
            </div>
          </div>

          {mode === 'login' && (
            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
              {/* Email */}
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="email"
                  className="text-[13px] font-medium text-[#115334]/80"
                >
                  {t('auth.email')}
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-[#115334]/50" />
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="vous@example.org"
                    required
                    className="w-full bg-[#FDFBF2] border border-[#115334]/15 rounded-[12px] pl-11 pr-4 py-3.5 text-[15px] text-[#115334] placeholder-[#115334]/40 focus:outline-none focus:border-[#FA4E2B] focus:ring-2 focus:ring-[#FA4E2B]/20 transition-all"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="password"
                  className="text-[13px] font-medium text-[#115334]/80"
                >
                  {t('auth.password')}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-[#115334]/50" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full bg-[#FDFBF2] border border-[#115334]/15 rounded-[12px] pl-11 pr-11 py-3.5 text-[15px] text-[#115334] placeholder-[#115334]/40 focus:outline-none focus:border-[#FA4E2B] focus:ring-2 focus:ring-[#FA4E2B]/20 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#115334]/40 hover:text-[#115334]/70 transition-colors"
                    aria-label={t('auth.togglePassword')}
                  >
                    {showPassword ? (
                      <EyeOff className="w-[18px] h-[18px]" />
                    ) : (
                      <Eye className="w-[18px] h-[18px]" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div className="text-[13px] text-[#B91C1C] bg-[#FEE2E2]/60 rounded-[10px] px-4 py-2.5">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 w-full py-3.5 bg-[#115334] text-[#F9F4EC] rounded-[12px] text-[15px] font-medium transition-all hover:bg-[#115334]/90 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <LogIn className="w-[18px] h-[18px]" />
                {loading ? t('auth.signingIn') : t('auth.signIn')}
              </button>
            </form>
          )}

          {/* Inscription : formulaire (attente de validation admin) */}
          {mode === 'register' && !regSuccess && (
            <form
              onSubmit={handleRegisterSubmit}
              className="flex flex-col gap-5"
            >
              {/* Nom */}
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="regName"
                  className="text-[13px] font-medium text-[#115334]/80"
                >
                  {t('auth.registerName')}
                </label>
                <div className="relative">
                  <UserPlus className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-[#115334]/50" />
                  <input
                    id="regName"
                    type="text"
                    autoComplete="name"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Jean Dupont"
                    required
                    className="w-full bg-[#FDFBF2] border border-[#115334]/15 rounded-[12px] pl-11 pr-4 py-3.5 text-[15px] text-[#115334] placeholder-[#115334]/40 focus:outline-none focus:border-[#FA4E2B] focus:ring-2 focus:ring-[#FA4E2B]/20 transition-all"
                  />
                </div>
              </div>

              {/* Email */}
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="regEmail"
                  className="text-[13px] font-medium text-[#115334]/80"
                >
                  {t('auth.email')}
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-[#115334]/50" />
                  <input
                    id="regEmail"
                    type="email"
                    autoComplete="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="vous@example.org"
                    required
                    className="w-full bg-[#FDFBF2] border border-[#115334]/15 rounded-[12px] pl-11 pr-4 py-3.5 text-[15px] text-[#115334] placeholder-[#115334]/40 focus:outline-none focus:border-[#FA4E2B] focus:ring-2 focus:ring-[#FA4E2B]/20 transition-all"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="regPassword"
                  className="text-[13px] font-medium text-[#115334]/80"
                >
                  {t('auth.password')}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-[#115334]/50" />
                  <input
                    id="regPassword"
                    type="password"
                    autoComplete="new-password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full bg-[#FDFBF2] border border-[#115334]/15 rounded-[12px] pl-11 pr-4 py-3.5 text-[15px] text-[#115334] placeholder-[#115334]/40 focus:outline-none focus:border-[#FA4E2B] focus:ring-2 focus:ring-[#FA4E2B]/20 transition-all"
                  />
                </div>
              </div>

              {/* Espace souhaité */}
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="regSpace"
                  className="text-[13px] font-medium text-[#115334]/80"
                >
                  {t('auth.registerSpace')}
                </label>
                <select
                  id="regSpace"
                  value={regSpace}
                  onChange={(e) =>
                    setRegSpace(
                      e.target.value as
                        'admin' | 'participant' | 'donateur' | 'commercial',
                    )
                  }
                  className="w-full bg-[#FDFBF2] border border-[#115334]/15 rounded-[12px] px-4 py-3.5 text-[15px] text-[#115334] focus:outline-none focus:border-[#FA4E2B] focus:ring-2 focus:ring-[#FA4E2B]/20 transition-all"
                >
                  {(
                    ['admin', 'participant', 'donateur', 'commercial'] as const
                  ).map((space) => (
                    <option key={space} value={space}>
                      {t(`space.${space}.label`)}
                    </option>
                  ))}
                </select>
              </div>

              {regError && (
                <div className="text-[13px] text-[#B91C1C] bg-[#FEE2E2]/60 rounded-[10px] px-4 py-2.5">
                  {regError}
                </div>
              )}

              <button
                type="submit"
                disabled={regSubmitting}
                className="inline-flex items-center justify-center gap-2 w-full py-3.5 bg-[#115334] text-[#F9F4EC] rounded-[12px] text-[15px] font-medium transition-all hover:bg-[#115334]/90 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <UserPlus className="w-[18px] h-[18px]" />
                {regSubmitting
                  ? t('auth.registerSubmitting')
                  : t('auth.registerSubmit')}
              </button>
            </form>
          )}

          {/* Succès inscription */}
          {mode === 'register' && regSuccess && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-3 rounded-[16px] border border-[#115334]/15 bg-[#FDFBF2] p-6">
                <div className="w-11 h-11 rounded-full bg-[#115334]/10 flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6 text-[#115334]" />
                </div>
                <h3
                  className="text-[18px] font-bold text-[#115334] leading-tight"
                  style={{ fontFamily: "'Averia Serif Libre', serif" }}
                >
                  {t('auth.registerSuccess')}
                </h3>
                <p className="text-[14px] text-[#115334]/70">
                  {t('auth.registerSuccessText')}
                </p>
              </div>
              <button
                type="button"
                onClick={toggleMode}
                className="inline-flex items-center justify-center gap-2 w-full py-3.5 bg-[#115334] text-[#F9F4EC] rounded-[12px] text-[15px] font-medium transition-all hover:bg-[#115334]/90"
              >
                <LogIn className="w-[18px] h-[18px]" />
                {t('auth.registerToLogin')}
              </button>
            </div>
          )}

          {/* Bascule connexion / inscription */}
          {mode === 'login' && (
            <div className="flex flex-col items-center gap-3">
              <p className="text-[13px] text-[#115334]/65">
                {t('auth.registerPrompt')}
              </p>
              <button
                type="button"
                onClick={toggleMode}
                className="text-[14px] font-medium text-[#FA4E2B] hover:underline"
              >
                {t('auth.register')}
              </button>
            </div>
          )}
          {mode === 'register' && !regSuccess && (
            <div className="flex flex-col items-center gap-3">
              <p className="text-[13px] text-[#115334]/65">
                {t('auth.loginPrompt')}
              </p>
              <button
                type="button"
                onClick={toggleMode}
                className="text-[14px] font-medium text-[#FA4E2B] hover:underline"
              >
                {t('auth.signIn')}
              </button>
            </div>
          )}

          {/* Comptes démo */}
          {mode === 'login' && CONTENT_MODE === 'local' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3 text-[12px] text-[#115334]/50">
                <div className="h-px flex-1 bg-[#115334]/15" />
                {t('auth.demoTitle')}
                <div className="h-px flex-1 bg-[#115334]/15" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                {DEMO_ACCOUNTS.map((account) => (
                  <button
                    key={account.id}
                    type="button"
                    onClick={() => fillDemo(account.email, account.password)}
                    className="text-left bg-[#FDFBF2] border border-[#115334]/12 rounded-[10px] px-3 py-2.5 transition-all hover:border-[#FA4E2B] hover:bg-[#FDFBF2]/80"
                  >
                    <span className="block text-[12px] font-semibold text-[#115334]">
                      {t(`space.${account.space}.label`)}
                    </span>
                    <span className="block text-[11px] text-[#115334]/55 truncate">
                      {account.email}
                    </span>
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[#115334]/45 leading-relaxed">
                {t('auth.demoHint')}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
