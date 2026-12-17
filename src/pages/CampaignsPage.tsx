import { useContent } from '@/components/content/contentContext';
import { ContentStatus } from '@/components/content/ContentProvider';
import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { X, Heart, CalendarDays, Users, Trophy, Share2 } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';
import { campaignField, type Campaign, type Localized } from '@/lib/campaigns';
import SupportModal from '@/components/campaigns/SupportModal';
import {
  ArrowIcon,
  DashedDivider,
} from '@/components/campaigns/PageDecorations';

/* -------------------------------------------------------------------------- */
/*  Style de référence : fond blanc, noir #1B1A1B, orange #FC640F,           */
/*  Bebas Neue, lignes pointillées, flèche diagonale — motion design        */
/*  identique au code fourni (slides d'entrée, stagger, layout, hover).      */
/* -------------------------------------------------------------------------- */
const ORANGE = '#FC640F';

/** Barrre de progression d'une campagne. */
function ProgressBar({
  raised,
  goal,
  reached,
}: {
  raised: number;
  goal: number;
  reached: boolean;
}) {
  const { t } = useLanguage();
  const pct = Math.min(100, Math.round((raised / goal) * 100));
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-[12px] uppercase tracking-[0.48px] text-[#1B1A1B]/60">
          {reached
            ? t('campaigns.progress.reached')
            : t('campaigns.progress.raised')}
        </span>
        <span
          className={`text-[13px] font-semibold ${
            reached ? 'text-[#1B1A1B]' : 'text-[#1B1A1B]'
          }`}
        >
          {pct} %
        </span>
      </div>
      <div className="h-2.5 rounded-full bg-[#F0F0F2] overflow-hidden">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: reached ? '#115334' : ORANGE }}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.9, ease: [0.215, 0.61, 0.355, 1] }}
        />
      </div>
    </div>
  );
}

export default function CampaignsPage() {
  const { t, lang } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedCampaign = searchParams.get('campaign');
  const { campaigns, loading, error } = useContent();
  const CAMPAIGNS = useMemo(
    () => campaigns.map((record) => record.item),
    [campaigns],
  );

  /** Traduction d'un champ de campagne selon la langue active. */
  const L = (field: Localized) => campaignField(field, lang);

  const [activeFilter, setActiveFilter] = useState<
    'all' | Campaign['category']
  >('all');
  const [activeId, setActiveId] = useState<number | null>(null);
  useEffect(() => {
    const id = Number(requestedCampaign);
    setActiveId(Number.isSafeInteger(id) && id > 0 ? id : null);
  }, [requestedCampaign]);

  const active = useMemo(
    () => CAMPAIGNS.find((c) => c.id === activeId) ?? null,
    [activeId, CAMPAIGNS],
  );

  const filtered = useMemo(
    () =>
      activeFilter === 'all'
        ? CAMPAIGNS
        : CAMPAIGNS.filter((c) => c.category === activeFilter),
    [activeFilter, CAMPAIGNS],
  );

  const featured = CAMPAIGNS.find((c) => c.featured) ?? CAMPAIGNS[0];

  const totalRaised = CAMPAIGNS.reduce((s, c) => s + c.raised, 0);
  const totalSupporters = CAMPAIGNS.reduce((s, c) => s + c.supporters, 0);

  const filters: { key: 'all' | Campaign['category']; label: string }[] = [
    { key: 'all', label: t('campaigns.filterAll') },
    { key: 'environment', label: t('campaigns.cat.environment') },
    { key: 'education', label: t('campaigns.cat.education') },
    { key: 'water', label: t('campaigns.cat.water') },
    { key: 'health', label: t('campaigns.cat.health') },
    { key: 'solidarity', label: t('campaigns.cat.solidarity') },
  ];

  const openDetails = (c: Campaign) => {
    setActiveId(c.id);
  };
  const closeDetails = () => setActiveId(null);

  const [supportCampaign, setSupportCampaign] = useState<Campaign | null>(null);
  const handleSupport = () => {
    if (active) setSupportCampaign(active);
  };

  const handleShare = () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      navigator
        .share({
          title: active ? L(active.name) : undefined,
          url: window.location.href,
        })
        .catch(() => {});
    } else if (typeof navigator !== 'undefined') {
      navigator.clipboard?.writeText(window.location.href).catch(() => {});
    }
  };

  return (
    <main
      className="w-full bg-white text-[#1B1A1B] overflow-hidden"
      style={{ fontFamily: 'Inter, sans-serif' }}
    >
      {/* ============================== EN-TÊTE / HERO ======================= */}
      <section className="w-full flex flex-col gap-[56px] pt-[96px] pb-[64px] px-6 md:px-[48px] xl:px-[64px]">
        {/* Barre supérieure de navigation */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="flex items-center justify-between"
        >
          <button
            type="button"
            onClick={() => navigate('/')}
            className="font-['Bebas_Neue'] text-[22px] tracking-[0.5px] uppercase text-[#1B1A1B]/80 hover:text-[#FC640F] transition-colors duration-300"
          >
            <ArrowIcon size={18} /> {t('campaigns.backHome')}
          </button>
          <span className="font-['Bebas_Neue'] text-[18px] uppercase tracking-[0.5px] text-[#1B1A1B]/50">
            Amour · Solidarité · Mondial
          </span>
        </motion.div>

        <div className="w-full flex flex-col gap-[64px]">
          {/* Titre + heading + intro + CTA */}
          <div className="w-full flex flex-col lg:flex-row justify-between items-start gap-8">
            {/* Titre + heading */}
            <div className="flex flex-col items-start gap-6 lg:gap-8 flex-1">
              <motion.h2
                initial={{ opacity: 0, x: -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: false, amount: 0.3 }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
                className="font-sans font-medium text-[22px] leading-normal tracking-[-0.66px] uppercase text-[#1B1A1B]"
              >
                {t('campaigns.title')}
              </motion.h2>

              <motion.h1
                initial={{ opacity: 0, x: 60 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: false, amount: 0.3 }}
                transition={{ duration: 0.7, ease: [0.215, 0.61, 0.355, 1] }}
                className="flex flex-col items-start font-['Bebas_Neue'] font-normal text-[38px] sm:text-[48px] md:text-[56px] leading-[42px] sm:leading-[50px] md:leading-[58px] tracking-[-1.12px] uppercase text-[#1B1A1B]"
              >
                <span>{t('campaigns.heading1')}</span>
                <span>{t('campaigns.heading2')}</span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: false, amount: 0.3 }}
                transition={{ duration: 0.6, delay: 0.15, ease: 'easeOut' }}
                className="text-[16px] sm:text-[17px] leading-relaxed text-[#1B1A1B]/70 max-w-[620px]"
              >
                {t('campaigns.heroLead')}
              </motion.p>
            </div>

            {/* CTA */}
            <motion.div
              initial={{ opacity: 0, x: 40 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: false, amount: 0.3 }}
              transition={{ duration: 0.6, delay: 0.25, ease: 'easeOut' }}
              className="self-start lg:self-center"
            >
              <button
                type="button"
                onClick={() =>
                  document
                    .getElementById('campaign-list')
                    ?.scrollIntoView({ behavior: 'smooth' })
                }
                className="group bg-[#1B1A1B] hover:bg-[#FC640F] text-white px-[24px] py-[14px] rounded-[8px] inline-flex items-center gap-[12px] font-['Bebas_Neue'] text-[20px] sm:text-[22px] leading-none tracking-[0.5px] uppercase transition-colors duration-300 cursor-pointer shadow-sm overflow-hidden"
              >
                <span className="relative overflow-hidden inline-block h-[1.15em] leading-[1.15em]">
                  <span className="flex flex-col transition-transform duration-350 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-1/2">
                    <span className="block whitespace-nowrap h-[1.15em] leading-[1.15em]">
                      {t('campaigns.ctaMore')}
                    </span>
                    <span className="block whitespace-nowrap h-[1.15em] leading-[1.15em]">
                      {t('campaigns.ctaMore')}
                    </span>
                  </span>
                </span>
                <ArrowIcon size={20} />
              </button>
            </motion.div>
          </div>

          {/* Stats */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 0.3 }}
            transition={{ duration: 0.6, delay: 0.3, ease: 'easeOut' }}
            className="w-full grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#1B1A1B]/10 rounded-[16px] overflow-hidden"
          >
            {[
              {
                label: t('campaigns.stat.campaigns'),
                value: CAMPAIGNS.length,
                icon: Trophy,
              },
              {
                label: t('campaigns.stat.raised'),
                value: `${totalRaised.toLocaleString()} €`,
                icon: Heart,
              },
              {
                label: t('campaigns.stat.supporters'),
                value: totalSupporters,
                icon: Users,
              },
              {
                label: t('campaigns.daysLeft'),
                value: '≤ 40',
                icon: CalendarDays,
              },
            ].map((s) => (
              <div
                key={s.label}
                className="bg-white px-6 py-6 flex flex-col items-start gap-2"
              >
                <s.icon className="w-5 h-5 text-[#FC640F]" />
                <span className="font-['Bebas_Neue'] text-[34px] leading-none tracking-[-0.6px] text-[#1B1A1B]">
                  {s.value}
                </span>
                <span className="text-[12px] uppercase tracking-[0.48px] text-[#1B1A1B]/60">
                  {s.label}
                </span>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ============================== CAMPAGNE EN VEDETTE =================== */}
      <ContentStatus />
      {!loading && !error && !CAMPAIGNS.length && (
        <p role="status" className="p-8 text-center">
          Aucune campagne disponible pour le moment.
        </p>
      )}
      {featured && (
        <section className="w-full px-6 md:px-[48px] xl:px-[64px] pb-[48px]">
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 0.2 }}
            transition={{ duration: 0.7, ease: [0.215, 0.61, 0.355, 1] }}
            onClick={() => openDetails(featured)}
            className="w-full cursor-pointer group/featured bg-[#1B1A1B] rounded-[24px] overflow-hidden shadow-2xl"
          >
            <div className="flex flex-col md:flex-row">
              <div className="w-full md:w-[46%] aspect-[4/3] md:aspect-auto bg-gray-900">
                <img
                  src={featured.image}
                  alt={L(featured.name)}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover/featured:scale-105"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="w-full md:w-[54%] p-8 sm:p-10 md:p-12 flex flex-col justify-between gap-8 md:gap-10">
                <div className="flex flex-col gap-6">
                  <span className="inline-flex items-center gap-2 self-start rounded-[8px] bg-[#FC640F]/15 text-[#FC640F] text-[12px] font-semibold px-3 py-1.5 uppercase tracking-wide">
                    <Trophy className="w-4 h-4" /> {t('campaigns.featured')}
                  </span>
                  <h3 className="font-['Bebas_Neue'] font-normal text-[30px] sm:text-[34px] md:text-[40px] leading-[110%] tracking-[-0.72px] uppercase text-white">
                    {L(featured.name)}
                  </h3>
                  <p className="text-[15px] leading-relaxed text-white/70 max-w-[560px]">
                    {L(featured.description)}
                  </p>

                  <div className="w-full max-w-[440px]">
                    <ProgressBar
                      raised={featured.raised}
                      goal={featured.goal}
                      reached={featured.raised >= featured.goal}
                    />
                    <div className="flex justify-between mt-2 text-[13px]">
                      <span className="font-semibold text-white">
                        {featured.raised.toLocaleString()} €
                      </span>
                      <span className="text-white/60">
                        {featured.goal.toLocaleString()} €
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[13px] text-white/60">
                    {L(featured.mentor)} · {t('campaigns.daysLeft')} :{' '}
                    {featured.daysLeft}
                  </span>
                  <div className="inline-flex items-center gap-[12px] text-white group-hover/featured:text-[#FC640F] transition-colors duration-300">
                    <span className="font-sans font-medium text-[18px] uppercase underline decoration-1 underline-offset-4">
                      {t('campaigns.discover')}
                    </span>
                    <div className="w-[24px] h-[24px] flex items-center justify-center transition-transform duration-300 group-hover/featured:translate-x-1">
                      <ArrowIcon size={24} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </section>
      )}

      {/* ============================== FILTRES ============================= */}
      <section
        id="campaign-list"
        className="w-full px-6 md:px-[48px] xl:px-[64px] pb-[32px] flex flex-col items-start gap-6"
      >
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.3 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex flex-col items-start gap-1">
            <span className="font-['Bebas_Neue'] text-[28px] sm:text-[32px] leading-none tracking-[-0.72px] uppercase text-[#1B1A1B]">
              {t('campaigns.lead')}
            </span>
            <span className="text-[14px] text-[#1B1A1B]/60">
              {t('campaigns.filterCategory')}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-[8px]">
            {filters.map((f) => {
              const isActive = activeFilter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setActiveFilter(f.key)}
                  className={`px-[16px] py-[10px] rounded-[999px] font-['Bebas_Neue'] text-[16px] sm:text-[18px] uppercase tracking-[0.4px] border transition-colors duration-300 cursor-pointer ${
                    isActive
                      ? 'bg-[#1B1A1B] text-white border-[#1B1A1B]'
                      : 'bg-white text-[#1B1A1B]/70 border-[#1B1A1B]/20 hover:border-[#1B1A1B]/60'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* LISTE DES CAMPAGNES — stagger, layout, hover identiques au code fourni */}
        <div className="w-full flex flex-col items-start">
          <DashedDivider />
          <AnimatePresence mode="popLayout">
            {filtered.map((c, idx) => {
              const reached = c.raised >= c.goal;
              return (
                <motion.div
                  key={c.id}
                  layout
                  initial={{ opacity: 0, y: 40 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: false, amount: 0.2 }}
                  transition={{
                    duration: 0.5,
                    delay: idx * 0.08,
                    ease: [0.215, 0.61, 0.355, 1],
                  }}
                  onClick={() => openDetails(c)}
                  className="w-full cursor-pointer group/card py-4"
                >
                  <div className="w-full flex flex-col sm:flex-row justify-between items-start gap-6 py-2">
                    {/* Ligne gauche : thumbnail + infos */}
                    <div className="flex items-start gap-[24px] sm:gap-[32px] w-full sm:w-[520px]">
                      <div className="relative w-[120px] sm:w-[150px] h-[120px] sm:h-[150px] flex-shrink-0 rounded-[12px] overflow-hidden bg-gray-100">
                        <img
                          src={c.image}
                          alt={L(c.name)}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover/card:scale-105"
                          referrerPolicy="no-referrer"
                        />
                        {reached && (
                          <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-white font-['Bebas_Neue'] text-[16px] uppercase">
                            {t('campaigns.goalReached')}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col items-start gap-[6px] flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-[6px] bg-[#FC640F]/10 text-[#FC640F] text-[11px] font-semibold px-2 py-0.5 uppercase tracking-wide">
                            {t(`campaigns.cat.${c.category}`)}
                          </span>
                          <span className="text-[12px] text-[#1B1A1B]/50 flex items-center gap-1">
                            <Users className="w-3.5 h-3.5" />
                            {c.supporters} {t('campaigns.supporters')}
                          </span>
                        </div>

                        <h3 className="font-['Bebas_Neue'] font-normal text-[26px] sm:text-[30px] leading-[120%] tracking-[-0.6px] text-[#1B1A1B] uppercase mt-1">
                          {L(c.name)}
                        </h3>

                        <span className="font-sans font-medium text-[15px] leading-none tracking-[-0.48px] uppercase text-[#1B1A1B]/60">
                          {L(c.role)} · {L(c.mentor)}
                        </span>

                        <div className="w-full max-w-[360px] mt-2">
                          <ProgressBar
                            raised={c.raised}
                            goal={c.goal}
                            reached={reached}
                          />
                          <div className="flex justify-between mt-1.5 text-[12px]">
                            <span className="font-semibold text-[#1B1A1B]">
                              {c.raised.toLocaleString()} €
                            </span>
                            <span className="text-[#1B1A1B]/50">
                              {c.goal.toLocaleString()} €
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Ligne droite : bouton détails animé */}
                    <div className="self-center sm:self-center flex-shrink-0">
                      <div className="inline-flex items-center gap-[12px] text-[#1B1A1B]">
                        <span className="font-sans font-medium text-[18px] sm:text-[20px] leading-[1.25em] tracking-[-0.66px] uppercase underline decoration-1 underline-offset-4 group-hover/card:text-[#FC640F] transition-colors duration-300 relative overflow-hidden inline-block h-[1.25em]">
                          <span className="flex flex-col transition-transform duration-350 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/card:-translate-y-1/2">
                            <span className="block whitespace-nowrap h-[1.25em] leading-[1.25em]">
                              {t('campaigns.viewAllDetails')}
                            </span>
                            <span className="block whitespace-nowrap h-[1.25em] leading-[1.25em]">
                              {t('campaigns.viewAllDetails')}
                            </span>
                          </span>
                        </span>
                        <div className="w-[24px] h-[24px] flex items-center justify-center flex-shrink-0 transition-transform duration-300 group-hover/card:translate-x-1">
                          <ArrowIcon size={24} />
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>

          {filtered.length === 0 && (
            <div className="py-16 text-center">
              <span className="font-['Bebas_Neue'] text-[26px] uppercase text-[#1B1A1B]/50">
                {t('campaigns.empty')}
              </span>
            </div>
          )}
          <DashedDivider />
        </div>
      </section>

      {/* ============================ CTA FINAL ============================= */}
      <section className="w-full px-6 md:px-[48px] xl:px-[64px] pb-[96px]">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.3 }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          className="w-full bg-[#1B1A1B] rounded-[24px] p-8 sm:p-12 md:p-16 flex flex-col items-start gap-8"
        >
          <span className="font-['Bebas_Neue'] font-normal text-[28px] sm:text-[36px] md:text-[44px] leading-[110%] tracking-[-0.88px] uppercase text-white">
            {t('campaigns.heading2')}
          </span>
          <p className="text-[16px] sm:text-[17px] leading-relaxed text-white/70 max-w-[560px]">
            {t('campaigns.supportDesc')}
          </p>
          <button
            type="button"
            onClick={() =>
              document
                .getElementById('campaign-list')
                ?.scrollIntoView({ behavior: 'smooth' })
            }
            className="group bg-[#FC640F] hover:bg-[#1B1A1B] text-white px-[28px] py-[16px] rounded-[10px] inline-flex items-center gap-[12px] font-['Bebas_Neue'] text-[22px] leading-none tracking-[0.5px] uppercase transition-colors duration-300 cursor-pointer"
          >
            {t('campaigns.support')}
            <ArrowIcon size={22} />
          </button>
        </motion.div>
      </section>

      {/* ============================ FENÊTRE PUSH DÉTAILS ==================== */}
      <AnimatePresence>
        {active && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-6"
              onClick={closeDetails}
            >
              <motion.div
                initial={{ y: 80, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 80, opacity: 0 }}
                transition={{ duration: 0.35, ease: [0.215, 0.61, 0.355, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="w-full sm:max-w-[600px] bg-white rounded-t-[28px] sm:rounded-[24px] overflow-hidden shadow-2xl max-h-[90vh] flex flex-col"
              >
                {/* Image */}
                <div className="relative w-full aspect-[16/9] flex-shrink-0 bg-gray-100">
                  <img
                    src={active.image}
                    alt={L(active.name)}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <button
                    type="button"
                    onClick={closeDetails}
                    aria-label={t('campaigns.close')}
                    className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center text-white transition-colors hover:bg-black/60"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <span className="absolute top-4 left-4 rounded-[8px] bg-black/40 backdrop-blur-sm text-white text-[11px] font-semibold px-2.5 py-1 uppercase tracking-wide">
                    {t(`campaigns.cat.${active.category}`)}
                  </span>
                </div>

                {/* Corps détails */}
                <div className="flex-1 overflow-y-auto p-6 sm:p-7 flex flex-col gap-6">
                  <div>
                    <h3 className="font-['Bebas_Neue'] font-normal text-[32px] sm:text-[36px] leading-[110%] tracking-[-0.72px] uppercase text-[#1B1A1B]">
                      {L(active.name)}
                    </h3>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[13px]">
                      <span className="font-medium text-[#1B1A1B]/80">
                        {L(active.role)}
                      </span>
                      <span className="text-[#1B1A1B]/40">·</span>
                      <span className="flex items-center gap-1 text-[#1B1A1B]/60">
                        <CalendarDays className="w-3.5 h-3.5" />
                        {t('campaigns.date')} : {L(active.date)}
                      </span>
                      <span className="text-[#1B1A1B]/40">·</span>
                      <span className="flex items-center gap-1 text-[#1B1A1B]/60">
                        <Users className="w-3.5 h-3.5" />
                        {active.supporters} {t('campaigns.supporters')}
                      </span>
                    </div>
                  </div>

                  <p className="text-[15px] leading-relaxed text-[#1B1A1B]/85">
                    {L(active.description)}
                  </p>

                  {/* Objectifs / champs d'action */}
                  <div className="flex flex-col gap-3">
                    <span className="font-['Bebas_Neue'] text-[20px] uppercase text-[#1B1A1B]">
                      {t('campaigns.objectivesTitle')}
                    </span>
                    <ul className="flex flex-col gap-2">
                      {[
                        t('campaigns.impact1'),
                        t('campaigns.impact2'),
                        t('campaigns.impact3'),
                      ].map((impact) => (
                        <li
                          key={impact}
                          className="flex items-start gap-2 text-[14px] text-[#1B1A1B]/75"
                        >
                          <ArrowIcon size={14} />
                          <span>{impact}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Progression */}
                  <div className="w-full">
                    <ProgressBar
                      raised={active.raised}
                      goal={active.goal}
                      reached={active.raised >= active.goal}
                    />
                    <div className="flex justify-between mt-2 text-[13px]">
                      <span className="font-semibold text-[#1B1A1B]">
                        {active.raised.toLocaleString()} €
                      </span>
                      <span className="text-[#1B1A1B]/60">
                        {t('campaigns.goal')} : {active.goal.toLocaleString()} €
                      </span>
                    </div>
                    <div className="mt-1 text-[12px] text-[#1B1A1B]/50">
                      {t('campaigns.daysLeft')} : {active.daysLeft}
                    </div>
                  </div>

                  {/* Référent */}
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-[12px] flex items-center justify-center text-white font-semibold text-[13px]"
                      style={{ backgroundColor: ORANGE }}
                    >
                      {L(active.mentor).charAt(0)}
                    </div>
                    <div className="flex flex-col leading-tight">
                      <span className="text-[13px] font-semibold text-[#1B1A1B]">
                        {L(active.mentor)}
                      </span>
                      <span className="text-[12px] text-[#1B1A1B]/60">
                        {t('campaigns.mentor')}
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-col gap-3">
                    <button
                      type="button"
                      onClick={handleSupport}
                      className="w-full bg-[#1B1A1B] hover:bg-[#FC640F] text-white px-[24px] py-[16px] rounded-[14px] inline-flex items-center justify-center gap-[12px] font-['Bebas_Neue'] text-[22px] leading-none tracking-[0.5px] uppercase transition-colors duration-300 cursor-pointer"
                    >
                      {L(active.cta)}
                      <ArrowIcon size={20} />
                    </button>
                    <button
                      type="button"
                      onClick={handleShare}
                      className="w-full border border-[#1B1A1B]/20 hover:border-[#1B1A1B]/60 text-[#1B1A1B] px-[24px] py-[12px] rounded-[14px] inline-flex items-center justify-center gap-[10px] font-['Bebas_Neue'] text-[16px] uppercase tracking-[0.5px] transition-colors duration-300 cursor-pointer"
                    >
                      <Share2 className="w-4 h-4" />
                      {t('campaigns.share')}
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Flux « Soutenir le programme » : inscription → paiement */}
      <AnimatePresence>
        {supportCampaign && (
          <SupportModal
            campaign={supportCampaign}
            onClose={() => setSupportCampaign(null)}
          />
        )}
      </AnimatePresence>
    </main>
  );
}
