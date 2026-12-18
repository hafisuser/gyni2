import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Star, ChevronRight, type LucideIcon } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';
import { Link } from 'react-router-dom';

/** Composants partagés : géométrie et typographie du tableau de bord admin. */
export const SPACE_PRIMARY = 'var(--space-primary, #6C5CE7)';
const softColor = (color: string) =>
  color.startsWith('#') ? `${color}1A` : 'var(--space-soft, #F0EDFD)';

/** Carte de statistique */
export function StatCard({
  icon: Icon,
  label,
  value,
  delta,
  accent = SPACE_PRIMARY,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  delta?: string;
  accent?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="dashboard-card bg-white border border-[#EEF0F6] rounded-[20px] p-5 shadow-[0_2px_10px_rgba(17,24,39,0.04)] flex flex-col gap-3"
    >
      <div className="flex items-center justify-between">
        <div
          className="w-10 h-10 rounded-[12px] flex items-center justify-center"
          style={{ backgroundColor: softColor(accent), color: accent }}
        >
          <Icon className="w-[20px] h-[20px]" />
        </div>
        {delta && (
          <span className="text-[12px] font-medium" style={{ color: accent }}>
            {delta}
          </span>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-[22px] font-bold text-[#111827] leading-none">
          {value}
        </span>
        <span className="text-[13px] text-[#6B7280]">{label}</span>
      </div>
    </motion.div>
  );
}

/** Bandeau d’accueil en dégradé, décliné dans la couleur du compte. */
export function HeroBanner({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: { label: string; href: string };
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="dashboard-hero relative overflow-hidden rounded-[24px] p-7 sm:p-9 flex flex-col gap-2 text-white"
    >
      <Star
        aria-hidden="true"
        className="absolute right-[12%] top-[18%] h-7 w-7 text-white/25"
      />
      <Star
        aria-hidden="true"
        className="absolute right-[28%] bottom-[15%] h-5 w-5 text-white/30"
      />
      {/* Décor subtil : halo clair en haut à droite */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 88% 12%, rgba(255,255,255,0.14) 0%, transparent 42%)',
        }}
      />
      <div className="relative flex flex-col gap-2">
        <h2 className="text-[24px] sm:text-[28px] font-bold leading-tight">
          {title}
        </h2>
        <p className="text-[14px] leading-relaxed text-white/90">
          {description}
        </p>
        {action && (
          <Link
            to={action.href}
            className="mt-4 inline-flex w-fit items-center gap-2 rounded-[14px] bg-black px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-black/85"
          >
            {action.label}
            <ChevronRight size={16} />
          </Link>
        )}
      </div>
    </motion.div>
  );
}

/** Carte profil (avatar + rôle + mini-statistiques) à placer à droite du bandeau */
export function ProfileCard({
  name,
  role,
  spaceLabel,
  stats,
  avatar,
  children,
}: {
  name: string;
  role: string;
  spaceLabel: string;
  stats: { value: string; label: string }[];
  avatar?: string | null;
  children?: ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="dashboard-card bg-white border border-[#EEF0F6] rounded-[20px] p-5 shadow-[0_2px_10px_rgba(17,24,39,0.04)] sm:p-6 flex flex-col gap-5"
    >
      <div className="flex flex-col items-center text-center">
        <div
          className="flex h-[112px] w-[112px] items-center justify-center rounded-full border-[9px]"
          style={{
            borderColor: 'var(--space-soft, #F0EDFD)',
            borderTopColor: SPACE_PRIMARY,
          }}
        >
          <div
            className="flex h-16 w-16 items-center justify-center rounded-full text-2xl font-bold text-white"
            style={{ backgroundColor: SPACE_PRIMARY }}
          >
            {avatar ? (
              <img
                src={avatar}
                alt={`Photo de profil de ${name}`}
                className="h-full w-full rounded-full object-cover"
              />
            ) : (
              name.charAt(0).toUpperCase()
            )}
          </div>
        </div>
        <h3 className="mt-4 max-w-full break-words text-base font-bold text-[#111827]">
          {name}
        </h3>
        <p className="mt-1 text-xs text-[#6B7280]">{role}</p>
        <span
          className="mt-3 rounded-full px-3 py-1 text-[11px] font-medium"
          style={{
            backgroundColor: 'var(--space-soft, #F0EDFD)',
            color: SPACE_PRIMARY,
          }}
        >
          {spaceLabel}
        </span>
      </div>

      {children}
      <div className="grid grid-cols-2 gap-3">
        {stats.map((s) => (
          <div
            key={s.label}
            className="bg-[#F5F7FB] border border-[#EFF1F6] rounded-[12px] px-3.5 py-3 flex flex-col gap-1"
          >
            <span
              className="break-words text-[20px] font-bold leading-none"
              style={{ color: SPACE_PRIMARY }}
            >
              {s.value}
            </span>
            <span className="text-[11px] text-[#6B7280]">{s.label}</span>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

/** Carte conteneurs avec titre */
export function Card({
  title,
  subtitle,
  action,
  children,
  id,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  id?: string;
}) {
  return (
    <section
      id={id}
      className="dashboard-card bg-white border border-[#EEF0F6] rounded-[20px] p-5 shadow-[0_2px_10px_rgba(17,24,39,0.04)] sm:p-6"
    >
      <div className="flex items-start justify-between gap-4 mb-5">
        <div className="flex flex-col gap-0.5 min-w-0">
          <h3 className="text-[17px] font-bold text-[#111827] leading-tight">
            {title}
          </h3>
          {subtitle && (
            <span className="text-[12px] text-[#6B7280]">{subtitle}</span>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Barre de progression */
export function ProgressBar({
  value,
  max,
  color = SPACE_PRIMARY,
}: {
  value: number;
  max: number;
  color?: string;
}) {
  const pct =
    max > 0 && Number.isFinite(value / max)
      ? Math.max(0, Math.min(100, Math.round((value / max) * 100)))
      : 0;
  return (
    <div className="w-full h-2 rounded-full bg-[#EFF1F6] overflow-hidden">
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
        className="h-full rounded-full"
        style={{ backgroundColor: color }}
      />
    </div>
  );
}

/** Badge */
export function Badge({
  children,
  color = SPACE_PRIMARY,
}: {
  children: ReactNode;
  color?: string;
}) {
  return (
    <span
      className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap"
      style={{ backgroundColor: softColor(color), color }}
    >
      {children}
    </span>
  );
}

/** Ligne de liste */
export function ListRow({
  avatar,
  title,
  meta,
  right,
}: {
  avatar?: ReactNode;
  title: ReactNode;
  meta?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 py-3 border-b border-[#EFF1F6] last:border-b-0">
      {avatar}
      <div className="flex-1 min-w-0">
        <div className="flex flex-col gap-0.5">
          <span className="text-[14px] font-medium text-[#111827] truncate">
            {title}
          </span>
          {meta && (
            <span className="text-[12px] text-[#6B7280] truncate">{meta}</span>
          )}
        </div>
      </div>
      {right}
    </div>
  );
}

/** Avatar initiales */
export function Avatar({
  name,
  color = SPACE_PRIMARY,
}: {
  name: string;
  color?: string;
}) {
  return (
    <div
      className="w-9 h-9 rounded-full flex items-center justify-center text-white text-[13px] font-semibold shrink-0"
      style={{ backgroundColor: color }}
    >
      {name.charAt(0).toUpperCase()}
    </div>
  );
}

/** Structure à colonne centrale et panneau droit, comme le compte admin. */
export function DashboardContent({
  hero,
  profile,
  aside,
  children,
}: {
  hero: ReactNode;
  profile: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <div className="flex min-w-0 flex-col items-start gap-6 xl:flex-row">
      <main className="flex w-full min-w-0 flex-1 flex-col gap-6">
        {hero}
        {children}
      </main>
      <aside
        aria-label={t('dashboard.profile')}
        className="flex w-full shrink-0 flex-col gap-5 xl:w-[300px]"
      >
        {profile}
        {aside}
      </aside>
    </div>
  );
}
