import { useMemberWorkspace } from '@/components/member/memberContext';
import { unreadNotifications } from '@/lib/memberWorkspace';
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Link } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import {
  ArrowLeft,
  Bell,
  BriefcaseBusiness,
  FolderKanban,
  Handshake,
  Heart,
  History,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Search,
  ShieldCheck,
  Star,
  Target,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth, type Space } from '@/auth/AuthContext';
import { useLanguage, LANGUAGES } from '@/i18n/LanguageContext';
import { SPACE_THEMES } from '@/lib/spaceThemes';
import './spaces/dashboard.css';

const SPACE_META: Record<Space, { labelKey: string; icon: LucideIcon }> = {
  admin: { labelKey: 'space.admin.label', icon: ShieldCheck },
  participant: { labelKey: 'space.participant.label', icon: Users },
  donateur: { labelKey: 'space.donateur.label', icon: Heart },
  commercial: { labelKey: 'space.commercial.label', icon: Handshake },
};

/** Reprend le shell SaaS de l’administration, sans exposer ses fonctions aux autres rôles. */
export default function SpaceLayout({
  space,
  children,
}: {
  space: Space;
  children: ReactNode;
}) {
  const { t, lang, setLang } = useLanguage();
  const { user, logout } = useAuth();
  const { avatar, notifications } = useMemberWorkspace();
  const unread = unreadNotifications(notifications);
  const memberSpace = ['participant', 'donateur', 'commercial'].includes(space);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [activeHash, setActiveHash] = useState(
    () => window.location.hash || '#dashboard',
  );
  const mobileDialogRef = useRef<HTMLDialogElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const theme = SPACE_THEMES[space];
  const meta = SPACE_META[space];
  const navItems = [
    { label: t('space.dashboard'), href: '#dashboard', icon: LayoutDashboard },
    ...(space === 'participant'
      ? [
          {
            label: t('dashboard.applications'),
            href: '#mes-candidatures',
            icon: BriefcaseBusiness,
          },
          {
            label: 'Mes projets',
            href: '#my-campaigns',
            icon: FolderKanban,
          },
          {
            label: 'Notifications',
            href: '#member-notifications',
            icon: Bell,
          },
          { label: 'Messagerie', href: '#member-messages', icon: Mail },
          { label: 'Mon profil', href: '#member-profile', icon: Users },
        ]
      : space === 'donateur'
        ? [
            {
              label: t('donateur.supported'),
              href: '#supported-campaigns',
              icon: Heart,
            },
            {
              label: t('donateur.history'),
              href: '#donation-history',
              icon: History,
            },
            {
              label: 'Notifications',
              href: '#member-notifications',
              icon: Bell,
            },
            { label: 'Messagerie', href: '#member-messages', icon: Mail },
            { label: 'Mon profil', href: '#member-profile', icon: Users },
          ]
        : space === 'commercial'
          ? [
              {
                label: t('commercial.partners'),
                href: '#partners',
                icon: Handshake,
              },
              {
                label: t('commercial.pipeline'),
                href: '#pipeline',
                icon: BriefcaseBusiness,
              },
              {
                label: t('commercial.goal'),
                href: '#commercial-goal',
                icon: Target,
              },
              {
                label: 'Relances',
                href: '#commercial-followups',
                icon: History,
              },
              {
                label: 'Notifications',
                href: '#member-notifications',
                icon: Bell,
              },
              { label: 'Messagerie', href: '#member-messages', icon: Mail },
              { label: 'Mon profil', href: '#member-profile', icon: Users },
            ]
          : []),
  ];
  const searchResults = navItems.filter((item) =>
    item.label
      .toLocaleLowerCase(lang)
      .includes(search.trim().toLocaleLowerCase(lang)),
  );
  const themeStyle = {
    '--space-primary': theme.primary,
    '--space-light': theme.light,
    '--space-soft': theme.soft,
  } as CSSProperties;

  useEffect(() => {
    const update = () => setActiveHash(window.location.hash || '#dashboard');
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  useEffect(() => {
    if (!mobileOpen) return;
    const dialog = mobileDialogRef.current;
    const menuButton = menuButtonRef.current;
    const previousOverflow = document.body.style.overflow;
    dialog?.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      dialog?.close();
      document.body.style.overflow = previousOverflow;
      menuButton?.focus();
    };
  }, [mobileOpen]);

  const SidebarContent = ({ mobile = false }: { mobile?: boolean }) => (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center gap-3 border-b border-[#EEF0F6] px-6 py-6">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[var(--space-soft)] text-[var(--space-primary)]">
          <Star className="h-5 w-5 fill-current" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-bold leading-tight text-[#111827]">
            Amour Solidarité
          </p>
          <p className="mt-0.5 text-[11px] text-[#6B7280]">
            Mondial · {t(meta.labelKey)}
          </p>
        </div>
        {mobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label={t('space.close')}
            className="rounded-lg p-1 text-[#6B7280]"
          >
            <X size={18} />
          </button>
        )}
      </div>
      <nav
        aria-label={`${t(meta.labelKey)} · ${mobile ? t('space.menu') : t('space.dashboard')}`}
        className="flex flex-1 flex-col gap-1 px-4 py-5"
      >
        {navItems.map((item) => (
          <a
            key={item.href}
            href={item.href}
            aria-current={activeHash === item.href ? 'location' : undefined}
            onClick={() => {
              setActiveHash(item.href);
              setMobileOpen(false);
            }}
            className={`flex items-center gap-3 rounded-[14px] px-3 py-2.5 text-[14px] transition-colors ${activeHash === item.href ? 'bg-[var(--space-soft)] font-semibold text-[var(--space-primary)]' : 'text-[#6B7280] hover:bg-[#F5F6FA] hover:text-[#111827]'}`}
          >
            <item.icon className="h-[18px] w-[18px] shrink-0" />
            {item.label}
          </a>
        ))}
      </nav>
      <div className="mx-4 mb-5 rounded-[20px] bg-[var(--space-soft)] p-4">
        <meta.icon className="mb-3 h-6 w-6 text-[var(--space-primary)]" />
        <p className="text-sm font-semibold text-[#111827]">
          {t(meta.labelKey)}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
          {user?.role}
        </p>
        <Link
          to={space === 'donateur' ? '/campagnes' : '/projets'}
          className="mt-4 inline-flex text-xs font-semibold text-[var(--space-primary)]"
        >
          {t(space === 'donateur' ? 'nav.campaigns' : 'projects.title')} →
        </Link>
      </div>
      <div className="flex flex-col gap-1 border-t border-[#EEF0F6] px-4 py-4">
        <Link
          to="/"
          className="flex items-center gap-3 rounded-[14px] px-3 py-2.5 text-sm text-[#6B7280] hover:bg-[#F5F6FA]"
        >
          <ArrowLeft size={18} />
          {t('space.backToSite')}
        </Link>
        <button
          type="button"
          onClick={logout}
          className="flex items-center gap-3 rounded-[14px] px-3 py-2.5 text-sm font-medium text-[#C2410C] hover:bg-[#FFF3EC]"
        >
          <LogOut size={18} />
          {t('space.logout')}
        </button>
      </div>
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="account-dashboard flex min-h-screen w-full bg-[#F5F6FA]"
        data-account-space={space}
        style={{ ...themeStyle, fontFamily: 'Inter, sans-serif' }}
      >
        <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 overflow-y-auto border-r border-[#EEF0F6] lg:block">
          <SidebarContent />
        </aside>
        <dialog
          ref={mobileDialogRef}
          id="account-mobile-menu"
          aria-label={t('space.menu')}
          onCancel={(event) => {
            event.preventDefault();
            setMobileOpen(false);
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) setMobileOpen(false);
          }}
          className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[280px] max-w-[85vw] border-0 bg-white p-0 backdrop:bg-black/40 lg:hidden"
        >
          <SidebarContent mobile />
        </dialog>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex flex-wrap items-center gap-3 border-b border-[#EEF0F6] bg-white/95 px-5 py-4 backdrop-blur sm:gap-4 sm:px-8">
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={t('space.menu')}
              aria-expanded={mobileOpen}
              aria-controls="account-mobile-menu"
              className="rounded-[14px] bg-[#F5F6FA] p-2.5 text-[#6B7280] lg:hidden"
            >
              <Menu size={20} />
            </button>
            <form
              role="search"
              className="relative order-3 w-full sm:order-none sm:min-w-0 sm:flex-1 sm:max-w-[420px]"
              onSubmit={(event) => {
                event.preventDefault();
                if (searchResults[0]) {
                  document
                    .querySelector(searchResults[0].href)
                    ?.scrollIntoView({
                      behavior: window.matchMedia(
                        '(prefers-reduced-motion: reduce)',
                      ).matches
                        ? 'auto'
                        : 'smooth',
                    });
                  setActiveHash(searchResults[0].href);
                  setSearch('');
                }
              }}
            >
              <label className="sr-only" htmlFor="account-search">
                {t('dashboard.search')}
              </label>
              <Search
                aria-hidden="true"
                className="absolute left-4 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-[#9CA3AF]"
              />
              <input
                id="account-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t('dashboard.search')}
                aria-controls={
                  search.trim() ? 'account-search-results' : undefined
                }
                onKeyDown={(event) => {
                  if (event.key === 'Escape') setSearch('');
                }}
                className="w-full rounded-full border border-transparent bg-[#F5F6FA] py-2.5 pl-11 pr-4 text-sm text-[#111827] outline-none placeholder:text-[#9CA3AF] focus:border-[var(--space-primary)]"
              />
              {search.trim() && (
                <ul
                  id="account-search-results"
                  className="absolute top-full z-40 mt-2 w-full rounded-2xl border border-[#EEF0F6] bg-white p-2 shadow-lg"
                >
                  {searchResults.length ? (
                    searchResults.map((item) => (
                      <li key={item.href}>
                        <a
                          href={item.href}
                          onClick={() => {
                            setSearch('');
                            setActiveHash(item.href);
                          }}
                          className="block rounded-xl px-3 py-2 text-sm hover:bg-[var(--space-soft)]"
                        >
                          {item.label}
                        </a>
                      </li>
                    ))
                  ) : (
                    <li role="status" className="p-3 text-sm text-[#6B7280]">
                      {t('dashboard.noResults')}
                    </li>
                  )}
                </ul>
              )}
            </form>
            <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-2.5">
              <label className="sr-only" htmlFor="account-language">
                {t('dashboard.language')}
              </label>
              <select
                id="account-language"
                value={lang}
                onChange={(event) => setLang(event.target.value as typeof lang)}
                className="rounded-[14px] border-0 bg-[#F5F6FA] p-2 text-xs text-[#6B7280]"
              >
                {LANGUAGES.map((language) => (
                  <option key={language.code} value={language.code}>
                    {language.label}
                  </option>
                ))}
              </select>
              <a
                href={memberSpace ? '#member-notifications' : '#pipeline'}
                aria-label={
                  memberSpace
                    ? `Notifications (${unread} non lues)`
                    : t('dashboard.activity')
                }
                className="relative flex h-10 w-10 items-center justify-center rounded-[14px] bg-[#F5F6FA] text-[#6B7280] hover:bg-[var(--space-soft)]"
              >
                <Bell size={18} />
                {memberSpace && unread > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white"
                  >
                    {unread > 99 ? '99+' : unread}
                  </span>
                )}
              </a>
              <a
                href={
                  memberSpace
                    ? '#member-messages'
                    : 'mailto:contact@amour-solidarite.org'
                }
                aria-label={
                  memberSpace
                    ? 'Écrire à l’administration'
                    : t('dashboard.contact')
                }
                className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-[#F5F6FA] text-[#6B7280] hover:bg-[var(--space-soft)]"
              >
                <Mail size={18} />
              </a>
              <div className="flex min-w-0 items-center gap-2.5 rounded-[14px] bg-[#F5F6FA] py-1.5 pl-1.5 pr-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[var(--space-primary)] text-[13px] font-semibold text-white">
                  {memberSpace && avatar ? (
                    <img
                      src={avatar}
                      alt="Ma photo de profil"
                      className="h-full w-full rounded-[10px] object-cover"
                    />
                  ) : (
                    (user?.name?.charAt(0) ?? '?')
                  )}
                </div>
                <div className="hidden min-w-0 leading-tight sm:block">
                  <p className="max-w-[140px] truncate text-[13px] font-semibold text-[#111827]">
                    {user?.name}
                  </p>
                  <p className="text-[11px] text-[#6B7280]">{user?.role}</p>
                </div>
              </div>
            </div>
          </header>
          <div id="dashboard" className="scroll-mt-32 flex-1 p-5 sm:p-8">
            <div className="mb-5 flex items-center gap-2 text-sm font-medium text-[#6B7280]">
              <meta.icon size={17} className="text-[var(--space-primary)]" />
              <h1>
                {t(meta.labelKey)} · {t('space.dashboard')}
              </h1>
            </div>
            {children}
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
