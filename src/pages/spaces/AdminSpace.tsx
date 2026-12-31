import { CONTENT_MODE, getBackendClient } from '@/lib/backend';
import MemberMessaging from '@/components/member/MemberMessaging';
import AdminBankTransfers from '@/components/member/AdminBankTransfers';
import AdminSupportInbox from '@/components/member/AdminSupportInbox';
import { useMemberWorkspace } from '@/components/member/memberContext';
import { memberConversations } from '@/lib/memberWorkspace';
import AdminContentManager from '@/components/content/AdminContentManager';
import { useContent } from '@/components/content/contentContext';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  Search,
  Bell,
  Mail,
  LogOut,
  Star,
  Heart,
  Play,
  Check,
  X,
  LayoutDashboard,
  Inbox as InboxIcon,
  BookOpen,
  CheckSquare,
  Users,
  Settings,
  ChevronRight,
  TrendingUp,
  Plus,
  Clock,
  Banknote,
  CreditCard,
  Coins,
  Save,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';
import { useAuth, type Registration } from '@/auth/AuthContext';
import {
  getPaymentConfig,
  savePaymentConfig,
  resetPaymentConfig,
  type PaymentConfig,
  type CryptoConfig,
} from '@/lib/paymentConfig';

/* -------------------------------------------------------------------------- */
/*  Palette du design SaaS : violet #6C5CE7 / clair #A29BFE / fond #F5F6FA    */
/* -------------------------------------------------------------------------- */
const VIOLET = '#6C5CE7';
const VIOLET_CLAIR = '#A29BFE';
const FONDS = '#F5F6FA';

const MENTORS = [
  { name: 'Camille Laurent', role: 'Responsable', initial: 'C' },
  { name: 'Kofi Mensah', role: 'Coordinateur', initial: 'K' },
  { name: 'Amina Diop', role: 'Référente', initial: 'A' },
];

const CHART_DATA = [38, 52, 44, 68, 58, 82, 74];

export default function AdminSpace() {
  const { t } = useLanguage();
  const {
    user,
    logout,
    listRegistrations,
    refreshRegistrations,
    approveRegistration,
    rejectRegistration,
  } = useAuth();

  const { campaigns } = useContent();
  const { messages: memberMessages } = useMemberWorkspace();
  const waitingMessages = memberConversations(memberMessages).filter(
    (c) => c.last.sender_role !== 'admin',
  ).length;
  const [requestedEditor, setRequestedEditor] = useState(0);
  const [requestedCampaignId, setRequestedCampaignId] = useState<number>();
  const [globalSearch, setGlobalSearch] = useState('');
  const [activeSection, setActiveSection] = useState('admin-dashboard');
  const [following, setFollowing] = useState<string[]>([]);
  const goTo = (id: string) => {
    setActiveSection(id);
    document.getElementById(id)?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    });
  };
  const editCampaign = (id?: number) => {
    setRequestedCampaignId(id);
    setRequestedEditor((value) => value + 1);
    goTo('admin-content');
  };
  const COURSES = campaigns
    .map(({ item }) => ({
      id: item.id,
      name: item.name.fr,
      category: t(`campaigns.cat.${item.category}`),
      progress: Math.round((item.raised / item.goal) * 100),
      mentor: item.mentor.fr,
      gradient: 'linear-gradient(135deg, #6C5CE7 0%, #A29BFE 100%)',
    }))
    .filter((c) => c.name.toLowerCase().includes(globalSearch.toLowerCase()));
  const COURSE_PROGRESS = COURSES.slice(0, 4).map((c) => ({
    label: c.name,
    value: `${c.progress} %`,
    delta: c.progress >= 100 ? 'Objectif atteint' : 'En cours',
  }));
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [favorites, setFavorites] = useState<string[]>(['Écoles du soleil']);

  /* ---------- Configurateur des modes de paiement (admin) ---------- */
  const [payConfig, setPayConfig] = useState<PaymentConfig>(() =>
    getPaymentConfig(),
  );
  const [payDirty, setPayDirty] = useState(false);
  const [paySaved, setPaySaved] = useState(false);

  const updateBank = (patch: Partial<PaymentConfig['bankTransfer']>) => {
    setPayConfig((prev) => ({
      ...prev,
      bankTransfer: { ...prev.bankTransfer, ...patch },
    }));
    setPayDirty(true);
    setPaySaved(false);
  };

  const updateCard = (patch: Partial<PaymentConfig['card']>) => {
    setPayConfig((prev) => ({ ...prev, card: { ...prev.card, ...patch } }));
    setPayDirty(true);
    setPaySaved(false);
  };

  const updateCrypto = (id: string, patch: Partial<CryptoConfig>) => {
    setPayConfig((prev) => ({
      ...prev,
      cryptos: prev.cryptos.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
    setPayDirty(true);
    setPaySaved(false);
  };

  const addCrypto = () => {
    const id = `crypto-${Date.now()}`;
    setPayConfig((prev) => ({
      ...prev,
      cryptos: [
        ...prev.cryptos,
        {
          id,
          name: 'Nouvelle crypto',
          symbol: 'NEW',
          address: '',
          network: 'ERC-20',
        },
      ],
    }));
    setPayDirty(true);
    setPaySaved(false);
  };

  const removeCrypto = (id: string) => {
    setPayConfig((prev) => ({
      ...prev,
      cryptos: prev.cryptos.filter((c) => c.id !== id),
    }));
    setPayDirty(true);
    setPaySaved(false);
  };

  const handleSavePay = () => {
    savePaymentConfig(payConfig);
    setPayDirty(false);
    setPaySaved(true);
    setTimeout(() => setPaySaved(false), 2500);
  };

  const handleResetPay = () => {
    resetPaymentConfig();
    setPayConfig(getPaymentConfig());
    setPayDirty(false);
    setPaySaved(false);
  };

  useEffect(() => {
    setRegistrations(listRegistrations());
  }, [listRegistrations]);

  const pending = registrations
    .filter((r) => r.status === 'pending')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const handleDecision = async (id: string, decision: 'approved' | 'rejected') => {
    setBusyId(id);
    setFeedback('');
    try {
      const result = await (decision === 'approved' ? approveRegistration(id) : rejectRegistration(id));
      if (!result.ok) {
        setFeedback(result.error ?? 'La décision n’a pas été confirmée.');
      } else {
        let notice = 'Décision enregistrée. Aucun e-mail automatique n’a été envoyé.';
        if (decision === 'approved' && CONTENT_MODE === 'supabase') {
          try {
            const { data: { session } } = await getBackendClient().auth.getSession();
            if (!session?.access_token) throw new Error('session');
            const mail = await fetch('/api/account-approved-mail', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
              body: JSON.stringify({ id }),
            });
            notice = mail.ok
              ? 'Décision enregistrée et notification acceptée par le service d’e-mail. La livraison en boîte reste à confirmer.'
              : 'Décision enregistrée, mais notification non confirmée. Contactez la personne directement.';
          } catch { notice = 'Décision enregistrée, mais notification non confirmée. Contactez la personne directement.'; }
        }
        const refreshed = await refreshRegistrations();
        setFeedback(refreshed ? notice : `${notice} Actualisation impossible : rechargez la page.`);
        setRegistrations(listRegistrations());
      }
    } catch {
      setFeedback('La décision n’a pas été confirmée. Actualisez la liste avant de réessayer.');
    } finally {
      setBusyId(null);
    }
  };

  const toggleFavorite = (name: string) => {
    setFavorites((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name],
    );
  };

  const navItems = [
    { key: 'support-requests', icon: InboxIcon, label: 'Demandes d’aide', target: 'admin-support-inbox' },
    {
      key: 'messages',
      icon: Mail,
      label: `Messages${waitingMessages ? ` (${waitingMessages})` : ''}`,
      target: 'admin-messages',
    },
    {
      key: 'dashboard',
      icon: LayoutDashboard,
      label: 'Tableau de bord',
      target: 'admin-dashboard',
    },
    {
      key: 'inbox',
      icon: InboxIcon,
      label: 'Inscriptions',
      target: 'admin-registrations',
    },
    {
      key: 'lesson',
      icon: BookOpen,
      label: 'Campagnes & appels',
      target: 'admin-content',
    },
    {
      key: 'task',
      icon: CheckSquare,
      label: 'À valider',
      target: 'admin-registrations',
    },
    { key: 'group', icon: Users, label: 'Équipe', target: 'admin-team' },
  ];

  const friends = [
    { name: 'Sophie Martin', initial: 'S', color: '#6C5CE7' },
    { name: 'Marc Dubois', initial: 'M', color: '#8B5CF6' },
    { name: 'Amina Diop', initial: 'A', color: '#A29BFE' },
    { name: 'Kofi Mensah', initial: 'K', color: '#7C6CE0' },
  ];

  return (
    <div
      className="min-h-screen w-full flex"
      style={{ backgroundColor: FONDS, fontFamily: 'Inter, sans-serif' }}
    >
      {/* ============================ SIDEBAR GAUCHE =========================== */}
      <aside className="sticky top-0 hidden lg:flex w-[260px] shrink-0 flex-col h-screen overflow-y-auto bg-white border-r border-[#EEF0F6]">
        {/* Marque */}
        <div className="flex items-center gap-3 px-6 py-6 border-b border-[#EEF0F6]">
          <div
            className="w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${VIOLET}1A`, color: VIOLET }}
          >
            <Star className="w-5 h-5 fill-current" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-[15px] font-bold text-[#111827] leading-tight truncate">
              Amour Solidarité
            </span>
            <span className="text-[11px] text-[#9CA3AF]">Mondial · Admin</span>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 flex flex-col gap-1 px-4 py-5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => goTo(item.target)}
                aria-current={
                  activeSection === item.target ? 'location' : undefined
                }
                className={`flex items-center gap-3 px-3 py-2.5 rounded-[14px] transition-all ${
                  activeSection === item.target
                    ? 'bg-[#6C5CE7]/10 text-[#6C5CE7] font-semibold'
                    : 'text-[#6B7280] hover:bg-[#F5F6FA] hover:text-[#111827]'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span className="text-[14px]">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Amis */}
        <div className="px-4 py-4 border-t border-[#EEF0F6]">
          <span className="px-3 block text-[11px] uppercase tracking-[0.12em] text-[#9CA3AF]">
            {t('admin.nav.friends')}
          </span>
          <div className="flex items-center gap-2 mt-3">
            {friends.map((f) => (
              <div
                key={f.name}
                className="w-9 h-9 rounded-[12px] flex items-center justify-center text-white text-[12px] font-semibold"
                style={{ backgroundColor: f.color }}
                title={f.name}
              >
                {f.initial}
              </div>
            ))}
          </div>
        </div>

        {/* Bas : settings + logout */}
        <div className="px-4 py-4 border-t border-[#EEF0F6] flex flex-col gap-1">
          <button
            type="button"
            onClick={() => goTo('admin-payment')}
            className="flex items-center gap-3 px-3 py-2.5 rounded-[14px] text-[#6B7280] hover:bg-[#F5F6FA] hover:text-[#111827] transition-colors"
          >
            <Settings className="w-[18px] h-[18px]" />
            <span className="text-[14px]">{t('admin.nav.settings')}</span>
          </button>
          <button
            type="button"
            onClick={logout}
            className="flex items-center gap-3 px-3 py-2.5 rounded-[14px] text-[#F97316] hover:bg-[#FFF3EC] transition-colors font-medium"
          >
            <LogOut className="w-[18px] h-[18px]" />
            <span className="text-[14px]">{t('admin.nav.logout')}</span>
          </button>
        </div>
      </aside>

      {/* ============================ ZONE PRINCIPALE ========================== */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="sticky top-0 z-30 flex flex-wrap items-center gap-4 px-5 sm:px-8 py-4 bg-white/90 backdrop-blur border-b border-[#EEF0F6]">
          {/* Pill recherche */}
          <div className="relative order-2 w-full sm:order-none sm:min-w-0 sm:flex-1 sm:max-w-[420px]">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-[17px] h-[17px] text-[#9CA3AF]" />
            <input
              type="search"
              aria-label="Rechercher dans les contenus"
              value={globalSearch}
              onChange={(event) => setGlobalSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') goTo('admin-content');
              }}
              placeholder={t('admin.search')}
              className="w-full bg-[#F5F6FA] border border-transparent rounded-full pl-11 pr-4 py-2.5 text-[14px] text-[#111827] placeholder-[#9CA3AF] focus:outline-none focus:border-[#6C5CE7]/40 focus:ring-2 focus:ring-[#6C5CE7]/15 transition-all"
            />
          </div>

          <div className="ml-auto flex items-center gap-2.5">
            {/* Notification */}
            <button
              type="button"
              className="relative w-10 h-10 rounded-[14px] bg-[#F5F6FA] flex items-center justify-center text-[#6B7280] hover:bg-[#EEF0F6] transition-colors"
              onClick={() => goTo('admin-registrations')}
              aria-label="Notifications"
            >
              <Bell className="w-[18px] h-[18px]" />
              {pending.length > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#F97316]" />
              )}
            </button>
            {/* Email */}
            <button
              type="button"
              className="relative w-10 h-10 rounded-[14px] bg-[#F5F6FA] flex items-center justify-center text-[#6B7280] hover:bg-[#EEF0F6] transition-colors"
              onClick={() => goTo('admin-messages')}
              aria-label="Messages"
            >
              <Mail className="w-[18px] h-[18px]" />
              {waitingMessages > 0 && (
                <span className="absolute -right-1 -top-1 rounded-full bg-red-600 px-1.5 text-[10px] text-white">
                  {waitingMessages}
                </span>
              )}
            </button>
            {/* Profil */}
            <div className="flex items-center gap-2.5 bg-[#F5F6FA] rounded-[14px] pl-1.5 pr-3 py-1.5">
              <div
                className="w-8 h-8 rounded-[10px] flex items-center justify-center text-white text-[13px] font-semibold"
                style={{ backgroundColor: VIOLET }}
              >
                {user?.name?.charAt(0) ?? '?'}
              </div>
              <div className="flex flex-col leading-tight">
                <span className="text-[13px] font-semibold text-[#111827] truncate max-w-[140px]">
                  {user?.name}
                </span>
                <span className="text-[11px] text-[#9CA3AF]">{user?.role}</span>
              </div>
            </div>
          </div>
        </header>

        {/* Content : colonne centrale + panneau droit */}
        <div className="flex-1 flex gap-6 p-5 sm:p-8 overflow-x-hidden">
          {/* ============================ CONTENT CENTRAL ======================== */}
          <main
            id="admin-dashboard"
            className="flex-1 flex flex-col gap-6 min-w-0 scroll-mt-28"
          >
            <AdminSupportInbox />
            <AdminBankTransfers />
            <label className="flex flex-col gap-2 lg:hidden text-sm font-medium">
              Navigation admin
              <select
                aria-label="Navigation admin"
                className="w-full max-w-full rounded-xl border bg-white p-2"
                value={activeSection}
                onChange={(event) => goTo(event.target.value)}
              >
                {navItems
                  .filter(
                    (item, index, list) =>
                      list.findIndex((i) => i.target === item.target) === index,
                  )
                  .map((item) => (
                    <option key={item.key} value={item.target}>
                      {item.label}
                    </option>
                  ))}
                <option value="admin-payment">Paramètres de paiement</option>
              </select>
            </label>
            {/* Hero violet */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              className="relative overflow-hidden rounded-[24px] p-7 sm:p-9"
              style={{
                background: `linear-gradient(120deg, ${VIOLET} 0%, ${VIOLET_CLAIR} 100%)`,
              }}
            >
              {/* Étoiles glowing */}
              <Star
                className="absolute w-8 h-8 text-white/30"
                style={{ top: '18%', left: '8%' }}
              />
              <Star
                className="absolute w-5 h-5 text-white/40"
                style={{ top: '55%', left: '16%' }}
              />
              <Star
                className="absolute w-6 h-6 text-white/25"
                style={{ top: '22%', right: '14%' }}
              />
              <Star
                className="absolute w-4 h-4 text-white/50"
                style={{ bottom: '16%', right: '30%' }}
              />

              <div className="relative max-w-[560px]">
                <h2 className="text-[22px] sm:text-[28px] font-bold text-white leading-tight">
                  {t('admin.heroTitle')}
                </h2>
                <p className="mt-2.5 text-[14px] sm:text-[15px] text-white/85">
                  Gérez les campagnes de collecte et les appels à projets depuis
                  votre espace.
                </p>
                <button
                  type="button"
                  onClick={() => goTo('admin-content')}
                  className="mt-6 inline-flex items-center gap-2 rounded-[14px] bg-black text-white px-5 py-3 text-[14px] font-semibold hover:bg-black/85 transition-colors"
                >
                  {t('admin.heroCta')}
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>

            {/* Cartes progression des cours */}
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
              {COURSE_PROGRESS.map((c, i) => (
                <motion.div
                  key={c.label}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 * i }}
                  className="bg-white rounded-[20px] p-5 border border-[#EEF0F6] shadow-[0_2px_10px_rgba(17,24,39,0.04)]"
                >
                  <p className="text-[13px] text-[#6B7280] truncate">
                    {c.label}
                  </p>
                  <p className="mt-2 text-[22px] font-bold text-[#111827]">
                    {c.value}
                  </p>
                  <p
                    className="mt-1.5 text-[12px] font-medium"
                    style={{ color: VIOLET }}
                  >
                    {c.delta}
                  </p>
                </motion.div>
              ))}
            </div>

            {/* Continue Watching */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-[17px] font-bold text-[#111827]">
                    Campagnes publiées
                  </h3>
                  <p className="text-[13px] text-[#6B7280]">
                    Données du catalogue partagé avec les pages publiques
                  </p>
                </div>
                <Link
                  to="/campagnes"
                  className="inline-flex items-center gap-1.5 rounded-[14px] bg-[#6C5CE7]/10 px-4 py-2 text-[13px] font-semibold text-[#6C5CE7] hover:bg-[#6C5CE7]/20 transition-colors"
                >
                  {t('campaigns.explore')}
                  <ChevronRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {COURSES.map((c, i) => (
                  <motion.div
                    key={c.name}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 * i }}
                    className="bg-white rounded-[20px] overflow-hidden border border-[#EEF0F6] shadow-[0_2px_10px_rgba(17,24,39,0.04)]"
                  >
                    {/* Thumbnail 16:9 */}
                    <div
                      className="relative w-full aspect-video flex items-center justify-center"
                      style={{ background: c.gradient }}
                    >
                      <span className="absolute top-3 left-3 rounded-[8px] bg-black/40 backdrop-blur-sm text-white text-[11px] font-medium px-2.5 py-1">
                        {c.category}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleFavorite(c.name)}
                        className="absolute top-3 right-3 w-8 h-8 rounded-[10px] bg-white/90 flex items-center justify-center transition-colors"
                        style={{
                          color: favorites.includes(c.name)
                            ? '#F43F5E'
                            : '#6B7280',
                        }}
                        aria-label={t('admin.favorite')}
                      >
                        <Heart
                          className="w-[16px] h-[16px]"
                          style={{
                            fill: favorites.includes(c.name)
                              ? '#F43F5E'
                              : 'none',
                          }}
                        />
                      </button>
                      <div className="w-11 h-11 rounded-full bg-white/25 backdrop-blur-sm flex items-center justify-center">
                        <Play className="w-5 h-5 text-white fill-white" />
                      </div>
                    </div>

                    {/* Info carte */}
                    <div className="p-5 flex flex-col gap-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-[14px] font-semibold text-[#111827] truncate">
                          {c.name}
                        </h4>
                        {c.progress === 100 && (
                          <span
                            className="text-[11px] font-medium rounded-[8px] px-2 py-0.5 shrink-0"
                            style={{
                              backgroundColor: '#6C5CE71A',
                              color: VIOLET,
                            }}
                          >
                            {t('status.completed')}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-2 rounded-full bg-[#F0F1F6] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${c.progress}%`,
                              backgroundColor: VIOLET,
                            }}
                          />
                        </div>
                        <span className="text-[12px] font-semibold text-[#6B7280] whitespace-nowrap">
                          {c.progress} %
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <div
                          className="w-7 h-7 rounded-[10px] flex items-center justify-center text-white text-[11px] font-semibold"
                          style={{ backgroundColor: VIOLET_CLAIR }}
                        >
                          {c.mentor.charAt(0)}
                        </div>
                        <span className="text-[12px] text-[#6B7280]">
                          {t('admin.mentor')} · {c.mentor}
                        </span>
                      </div>

                      {/* Boutons : Reprendre + Favori */}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => editCampaign(c.id)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-[12px] px-3.5 py-2 text-[12px] font-semibold text-white transition-colors hover:opacity-90 flex-1"
                          style={{ backgroundColor: VIOLET }}
                        >
                          <Play className="w-4 h-4 fill-white" />
                          Modifier
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFavorite(c.name)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-[12px] px-3.5 py-2 text-[12px] font-semibold transition-colors flex-1"
                          style={{
                            backgroundColor: favorites.includes(c.name)
                              ? '#FDE7EC'
                              : '#F3F4F6',
                            color: favorites.includes(c.name)
                              ? '#F43F5E'
                              : '#6B7280',
                          }}
                          aria-label={t('campaigns.favorite')}
                        >
                          <Heart
                            className="w-4 h-4"
                            style={{
                              fill: favorites.includes(c.name)
                                ? '#F43F5E'
                                : 'none',
                            }}
                          />
                          {t('campaigns.favorite')}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </section>

            <MemberMessaging />
            <AdminContentManager
              requestedEditor={requestedEditor}
              requestedCampaignId={requestedCampaignId}
              globalSearch={globalSearch}
            />
            {/* Tableau des inscriptions à valider */}
            <section id="admin-registrations" className="scroll-mt-28">
              {feedback && (
                <div
                  className="mb-4 text-[13px] rounded-[14px] px-4 py-2.5"
                  style={{ backgroundColor: `${VIOLET}14`, color: VIOLET }}
                >
                  {feedback}
                </div>
              )}

              <div className="bg-white rounded-[20px] border border-[#EEF0F6] shadow-[0_2px_10px_rgba(17,24,39,0.04)] overflow-hidden">
                <div className="flex items-center justify-between gap-3 px-6 py-5 border-b border-[#EEF0F6]">
                  <div>
                    <h3 className="text-[16px] font-bold text-[#111827]">
                      {t('admin.lessonTitle')}
                    </h3>
                    <p className="text-[13px] text-[#6B7280]">
                      Demandes en attente de validation — la validation crée le
                      compte avec le mot de passe choisi lors de l'inscription
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => editCampaign()}
                    className="inline-flex items-center gap-1.5 rounded-[14px] px-3.5 py-2 text-[13px] font-semibold text-white transition-colors"
                    style={{ backgroundColor: VIOLET }}
                  >
                    <Plus className="w-4 h-4" />
                    {t('admin.newCampaign')}
                  </button>
                </div>

                {pending.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 py-10 text-[#6B7280]">
                    <Clock className="w-7 h-7 text-[#C3C6D0]" />
                    <p className="text-[13px]">{t('admin.noRegistrations')}</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px]">
                      <thead>
                        <tr className="text-left">
                          {[
                            t('admin.col.name'),
                            t('admin.col.email'),
                            t('admin.col.space'),
                            t('admin.col.status'),
                            t('admin.col.actions'),
                          ].map((h) => (
                            <th
                              key={h}
                              className="px-6 py-3.5 text-[12px] font-medium text-[#9CA3AF] border-b border-[#EEF0F6]"
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {pending.map((r) => (
                          <tr
                            key={r.id}
                            className="border-b border-[#EEF0F6] last:border-b-0 hover:bg-[#F9F9FC] transition-colors"
                          >
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <div
                                  className="w-9 h-9 rounded-[12px] flex items-center justify-center text-white text-[13px] font-semibold shrink-0"
                                  style={{ backgroundColor: VIOLET }}
                                >
                                  {r.name.charAt(0)}
                                </div>
                                <span className="text-[14px] font-medium text-[#111827]">
                                  {r.name}
                                </span>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-[13px] text-[#6B7280]">
                              {r.email}
                            </td>
                            <td className="px-6 py-4 text-[13px] text-[#6B7280]">
                              {t(`space.${r.space}.label`)}
                            </td>
                            <td className="px-6 py-4">
                              <span
                                className="inline-block text-[12px] font-medium rounded-[10px] px-2.5 py-1"
                                style={{
                                  backgroundColor: '#F59E0B14',
                                  color: '#D97706',
                                }}
                              >
                                {t('status.pending')}
                              </span>
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleDecision(r.id, 'approved')}
                                  disabled={busyId === r.id}
                                  className="inline-flex items-center gap-1.5 rounded-[12px] px-3 py-1.5 text-[12px] font-semibold text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                  style={{ backgroundColor: VIOLET }}
                                >
                                  <Check className="w-4 h-4" />
                                  {t('admin.approve')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDecision(r.id, 'rejected')}
                                  disabled={busyId === r.id}
                                  className="inline-flex items-center gap-1.5 rounded-[12px] px-3 py-1.5 text-[12px] font-semibold text-[#6B7280] bg-[#F3F4F6] hover:bg-[#E5E7EB] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                  <X className="w-4 h-4" />
                                  {t('admin.reject')}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>

            {/* ================= CONFIGURATEUR DES MODES DE PAIEMENT ========= */}
            <section
              id="admin-payment"
              className="scroll-mt-28 bg-white rounded-[24px] border border-[#EEF0F6] shadow-[0_2px_10px_rgba(17,24,39,0.04)] p-6 sm:p-8"
            >
              <div className="flex items-start justify-between gap-4 flex-wrap mb-6">
                <div className="flex items-start gap-3">
                  <div
                    className="w-11 h-11 rounded-[14px] flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${VIOLET}1A`, color: VIOLET }}
                  >
                    <Banknote className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-[18px] font-bold text-[#111827]">
                      Modes de paiement (configuration locale)
                    </h3>
                    <p className="mt-1 text-[13px] text-[#6B7280] max-w-[560px]">
                      Coordonnées affichées dans le flux « Soutenir le programme
                      » sur
                      <span className="font-medium text-[#111827]">
                        {' '}
                        /campagnes
                      </span>
                      . Uniquement l'administrateur peut modifier ces données.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {paySaved && (
                    <span
                      className="inline-flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-[12px] font-semibold"
                      style={{ backgroundColor: '#10B9811A', color: '#059669' }}
                    >
                      <Check className="w-3.5 h-3.5" /> Enregistré
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleResetPay}
                    disabled={!payDirty}
                    className="inline-flex items-center gap-1.5 rounded-[12px] px-3 py-2 text-[12px] font-semibold text-[#6B7280] bg-[#F3F4F6] hover:bg-[#E5E7EB] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Réinitialiser
                  </button>
                  <button
                    type="button"
                    onClick={handleSavePay}
                    disabled={!payDirty}
                    className="inline-flex items-center gap-1.5 rounded-[12px] px-4 py-2 text-[12px] font-semibold text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    style={{ backgroundColor: VIOLET }}
                  >
                    <Save className="w-3.5 h-3.5" /> Enregistrer
                  </button>
                </div>
              </div>

              {/* --- 1. Virement bancaire --- */}
              <div className="rounded-[18px] border border-[#EEF0F6] p-5 mb-5">
                <div className="flex items-center gap-2 mb-4">
                  <div
                    className="w-8 h-8 rounded-[10px] flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: VIOLET }}
                  >
                    <Banknote className="w-4 h-4" />
                  </div>
                  <h4 className="text-[15px] font-bold text-[#111827]">
                    Virement bancaire
                  </h4>
                  <label className="ml-auto flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={payConfig.bankTransfer.enabled}
                      onChange={(e) =>
                        updateBank({ enabled: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#6C5CE7]"
                    />
                    <span className="text-[13px] text-[#6B7280]">Activé</span>
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field
                    label="Banque"
                    value={payConfig.bankTransfer.bankName}
                    onChange={(v) => updateBank({ bankName: v })}
                  />
                  <Field
                    label="Titulaire"
                    value={payConfig.bankTransfer.accountHolder}
                    onChange={(v) => updateBank({ accountHolder: v })}
                  />
                  <Field
                    label="IBAN"
                    value={payConfig.bankTransfer.iban}
                    onChange={(v) => updateBank({ iban: v })}
                  />
                  <Field
                    label="BIC"
                    value={payConfig.bankTransfer.bic}
                    onChange={(v) => updateBank({ bic: v })}
                  />
                </div>
                <div className="mt-4">
                  <Field
                    label="Instructions"
                    value={payConfig.bankTransfer.instructions}
                    multiline
                    onChange={(v) => updateBank({ instructions: v })}
                  />
                </div>
              </div>

              {/* --- 2. Carte de crédit --- */}
              <div className="rounded-[18px] border border-[#EEF0F6] p-5 mb-5">
                <div className="flex items-center gap-2 mb-4">
                  <div
                    className="w-8 h-8 rounded-[10px] flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: VIOLET }}
                  >
                    <CreditCard className="w-4 h-4" />
                  </div>
                  <h4 className="text-[15px] font-bold text-[#111827]">
                    Carte de crédit
                  </h4>
                  <label className="ml-auto flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={payConfig.card.enabled}
                      onChange={(e) =>
                        updateCard({ enabled: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#6C5CE7]"
                    />
                    <span className="text-[13px] text-[#6B7280]">Activé</span>
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field
                    label="Passerelle"
                    value={payConfig.card.provider}
                    onChange={(v) => updateCard({ provider: v })}
                  />
                </div>
                <div className="mt-4">
                  <Field
                    label="Mention / notice"
                    value={payConfig.card.notice}
                    multiline
                    onChange={(v) => updateCard({ notice: v })}
                  />
                </div>
              </div>

              {/* --- 3. Cryptomonnaies --- */}
              <div className="rounded-[18px] border border-[#EEF0F6] p-5">
                <div className="flex items-center gap-2 mb-4">
                  <div
                    className="w-8 h-8 rounded-[10px] flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: VIOLET }}
                  >
                    <Coins className="w-4 h-4" />
                  </div>
                  <h4 className="text-[15px] font-bold text-[#111827]">
                    Cryptomonnaies
                  </h4>
                  <button
                    type="button"
                    onClick={addCrypto}
                    className="ml-auto inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-1.5 text-[12px] font-semibold text-white transition-colors"
                    style={{ backgroundColor: VIOLET }}
                  >
                    <Plus className="w-3.5 h-3.5" /> Ajouter
                  </button>
                </div>
                <div className="flex flex-col gap-3">
                  {payConfig.cryptos.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-[14px] border border-[#EEF0F6] p-4 flex flex-col gap-3"
                    >
                      <div className="flex items-center gap-2">
                        <div
                          className="w-9 h-9 rounded-[10px] flex items-center justify-center text-white text-[12px] font-bold shrink-0"
                          style={{ backgroundColor: VIOLET }}
                        >
                          {c.symbol.charAt(0)}
                        </div>
                        <span className="text-[13px] font-semibold text-[#111827] flex-1 truncate">
                          {c.name} ({c.symbol})
                        </span>
                        <button
                          type="button"
                          onClick={() => removeCrypto(c.id)}
                          className="w-8 h-8 rounded-[10px] flex items-center justify-center text-[#9CA3AF] hover:bg-[#F3F4F6] hover:text-[#EF4444] transition-colors"
                          aria-label="Supprimer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <Field
                          label="Nom"
                          value={c.name}
                          onChange={(v) => updateCrypto(c.id, { name: v })}
                        />
                        <Field
                          label="Symbole"
                          value={c.symbol}
                          onChange={(v) => updateCrypto(c.id, { symbol: v })}
                        />
                        <Field
                          label="Réseau"
                          value={c.network}
                          onChange={(v) => updateCrypto(c.id, { network: v })}
                        />
                      </div>
                      <Field
                        label="Adresse"
                        value={c.address}
                        onChange={(v) => updateCrypto(c.id, { address: v })}
                      />
                    </div>
                  ))}
                  {payConfig.cryptos.length === 0 && (
                    <p className="text-[13px] text-[#9CA3AF] text-center py-4">
                      Aucune crypto configurée.
                    </p>
                  )}
                </div>
              </div>
            </section>
            {/* Mentors */}
            <section
              id="admin-team"
              className="scroll-mt-28 bg-white rounded-[20px] border border-[#EEF0F6] shadow-[0_2px_10px_rgba(17,24,39,0.04)] p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h4 className="text-[15px] font-bold text-[#111827]">
                    {t('admin.mentorsTitle')}
                  </h4>
                  <p className="text-[12px] text-[#6B7280]">
                    Équipe de démonstration — suivi de cette session
                  </p>
                </div>
              </div>
              <div className="flex flex-col gap-3">
                {MENTORS.map((m) => (
                  <div
                    key={m.name}
                    className="flex items-center gap-3 rounded-[14px] p-2.5 hover:bg-[#F9F9FC] transition-colors"
                  >
                    <div
                      className="w-9 h-9 rounded-[12px] flex items-center justify-center text-white text-[13px] font-semibold shrink-0"
                      style={{ backgroundColor: VIOLET }}
                    >
                      {m.initial}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold text-[#111827] truncate">
                        {m.name}
                      </p>
                      <p className="text-[11px] text-[#9CA3AF] truncate">
                        {m.role}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-pressed={following.includes(m.name)}
                      onClick={() =>
                        setFollowing((prev) =>
                          prev.includes(m.name)
                            ? prev.filter((name) => name !== m.name)
                            : [...prev, m.name],
                        )
                      }
                      className="rounded-[12px] px-3 py-1.5 text-[12px] font-semibold text-white transition-colors shrink-0"
                      style={{ backgroundColor: VIOLET }}
                    >
                      {following.includes(m.name) ? 'Suivi' : t('admin.follow')}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </main>

          {/* ============================ PANNEAU DROIT =========================== */}
          <aside className="hidden xl:flex w-[300px] shrink-0 flex-col gap-5">
            {/* Stats ring */}
            <div className="bg-white rounded-[20px] border border-[#EEF0F6] shadow-[0_2px_10px_rgba(17,24,39,0.04)] p-6 flex flex-col items-center text-center">
              <div className="relative w-[120px] h-[120px]">
                <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    fill="none"
                    stroke="#F0F1F6"
                    strokeWidth="10"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    fill="none"
                    stroke={VIOLET}
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={`${2 * Math.PI * 52 * 0.78} ${2 * Math.PI * 52}`}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <div
                    className="w-11 h-11 rounded-full flex items-center justify-center text-white text-[15px] font-bold"
                    style={{ backgroundColor: VIOLET }}
                  >
                    {user?.name?.charAt(0) ?? '?'}
                  </div>
                  <span className="mt-1.5 text-[12px] font-semibold text-[#111827]">
                    {t('admin.statsValue')}
                  </span>
                </div>
              </div>
              <h4 className="mt-4 text-[14px] font-bold text-[#111827]">
                {t('admin.statsTitle')}
              </h4>
              <p className="mt-1 text-[12px] text-[#6B7280]">
                {t('admin.statsDesc')}
              </p>
            </div>

            {/* Analytics */}
            <div className="bg-white rounded-[20px] border border-[#EEF0F6] shadow-[0_2px_10px_rgba(17,24,39,0.04)] p-6">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-[15px] font-bold text-[#111827]">
                  {t('admin.chartTitle')}
                </h4>
                <TrendingUp className="w-4 h-4" style={{ color: VIOLET }} />
              </div>
              <p className="text-[12px] text-[#6B7280] mb-5">
                Données de démonstration — statistiques non reliées à la base
              </p>
              <div className="flex items-end justify-between gap-2 h-[120px]">
                {CHART_DATA.map((v, i) => (
                  <div
                    key={i}
                    className="flex-1 rounded-[10px] transition-all"
                    style={{
                      height: `${v}%`,
                      backgroundColor:
                        i === CHART_DATA.length - 1
                          ? VIOLET
                          : `${VIOLET_CLAIR}B8`,
                    }}
                    title={`${v} %`}
                  />
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

/** Champ d'édition label + input/textarea (configurateur paiement). */
function Field({
  label,
  value,
  onChange,
  multiline,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[12px] font-medium text-[#6B7280]">{label}</span>
      {multiline ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={3}
          className="w-full rounded-[12px] border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-[13px] text-[#111827] outline-none focus:border-[#6C5CE7] focus:ring-2 focus:ring-[#6C5CE7]/15 transition-all resize-none"
        />
      ) : (
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-[12px] border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-[13px] text-[#111827] outline-none focus:border-[#6C5CE7] focus:ring-2 focus:ring-[#6C5CE7]/15 transition-all"
        />
      )}
    </label>
  );
}
