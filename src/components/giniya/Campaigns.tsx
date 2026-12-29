import { useContent } from '@/components/content/contentContext';
import { ContentStatus } from '@/components/content/ContentProvider';
import { campaignField, campaignForCard, selectHomeCampaigns, type Campaign } from '@/lib/campaigns';
import SupportModal from '@/components/campaigns/SupportModal';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useInView } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '@/i18n/LanguageContext';
import { CampaignCard, type CampaignItem } from './CampaignCard';

/** Présentation de l’accueil ; les contenus proviennent du catalogue administrable partagé. */
const COLORS = {
  darkGreen: '#115334',
  primaryBrand: '#115334',
  lightBg: '#F9F4EC',
  sectionBg: '#FDFBF2',
};

const RESOURCES = {
  googleFontsUrl:
    'https://fonts.googleapis.com/css2?family=Averia+Serif+Libre:ital,wght@0,400;0,700;1,400;1,700&family=Instrument+Sans:ital,wght@0,400..700;1,400..700&family=Inter+Tight:wght@400;500;600&display=swap',
};

const AWWWARDS_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const AWWWARDS_HOVER_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

/**
 * Left-to-right letter-by-letter opacity + wave animation component.
 * Reverses back when scrolling away from the section.
 */
function WaveLetterText({
  lines,
  baseDelay = 0.05,
  charStagger = 0.024,
}: {
  lines: string[];
  baseDelay?: number;
  charStagger?: number;
}) {
  const containerRef = useRef<HTMLSpanElement>(null);
  const isInView = useInView(containerRef, { once: false, amount: 0.2 });
  let charIndex = 0;

  return (
    <span ref={containerRef} className="inline">
      {lines.map((line, lineIdx) => {
        const words = line.split(' ');
        return (
          <React.Fragment key={lineIdx}>
            {words.map((word, wordIdx) => {
              const chars = word.split('');
              const wordEl = (
                <span key={wordIdx} className="inline-block whitespace-nowrap">
                  {chars.map((char, cIdx) => {
                    const idx = charIndex++;
                    return (
                      <motion.span
                        key={cIdx}
                        initial={{ opacity: 0, y: 20 }}
                        animate={
                          isInView
                            ? { opacity: [0, 1, 1], y: [20, -7, 0] }
                            : { opacity: 0, y: 20 }
                        }
                        transition={
                          isInView
                            ? {
                                duration: 0.48,
                                delay: baseDelay + idx * charStagger,
                                times: [0, 0.6, 1],
                                ease: [0.22, 1, 0.36, 1],
                              }
                            : { duration: 0.25, ease: 'easeIn' }
                        }
                        className="inline-block will-change-transform"
                      >
                        {char}
                      </motion.span>
                    );
                  })}
                </span>
              );

              if (wordIdx < words.length - 1) {
                charIndex++;
                return (
                  <React.Fragment key={wordIdx}>
                    {wordEl}
                    <span> </span>
                  </React.Fragment>
                );
              }
              return wordEl;
            })}
            {lineIdx < lines.length - 1 && <br />}
          </React.Fragment>
        );
      })}
    </span>
  );
}

export default function Campaigns() {
  const { campaigns } = useContent();

  const { t, lang } = useLanguage();
  const CAMPAIGNS_DATA: CampaignItem[] = selectHomeCampaigns(campaigns)
    .map(({ item: c }) => ({
      id: `campaign-${c.id}`,
      title: campaignField(c.name, lang),
      description: campaignField(c.description, lang),
      categories: [`campaigns.cat.${c.category}`],
      raised: `${c.raised.toLocaleString()} €`,
      goalText: `sur ${c.goal.toLocaleString()} €`,
      percentage: Math.round((c.raised / c.goal) * 100),
      badge: `campaigns.cat.${c.category}`,
      image: c.image,
    }));
  const navigate = useNavigate();
  const [supportCampaign, setSupportCampaign] = useState<Campaign | null>(null);
  const [supportError, setSupportError] = useState('');
  const closeSupport = useCallback(() => setSupportCampaign(null), []);
  const [scrollActiveIndex, setScrollActiveIndex] = useState<number>(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [exploreTick, setExploreTick] = useState<number>(0);
  const [modalState, setModalState] = useState<{
    type: 'donate' | 'details' | 'explore';
    campaign?: CampaignItem;
  } | null>(null);

  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const headerRef = useRef<HTMLDivElement | null>(null);
  const isHeaderInView = useInView(headerRef, { once: false, amount: 0.25 });

  // Update active card based on scroll position (whichever card is closest to viewport center)
  useEffect(() => {
    const handleScroll = () => {
      const viewportCenter = window.innerHeight * 0.5;
      let closestIdx = 0;
      let minDistance = Infinity;

      cardRefs.current.forEach((el, idx) => {
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const cardCenter = rect.top + rect.height * 0.5;
        const dist = Math.abs(cardCenter - viewportCenter);
        if (dist < minDistance) {
          minDistance = dist;
          closestIdx = idx;
        }
      });

      setScrollActiveIndex(closestIdx);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Only 1 card is active at a time: hovered card takes priority, otherwise scroll-active card
  const activeCardIndex =
    hoveredIndex !== null ? hoveredIndex : scrollActiveIndex;

  return (
    <>
      {/* Self-contained Google Fonts link so this section never loses typography on any platform */}
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link
        rel="preconnect"
        href="https://fonts.gstatic.com"
        crossOrigin="anonymous"
      />
      <link href={RESOURCES.googleFontsUrl} rel="stylesheet" />

      <section
        id="campaigns"
        className="relative z-20 w-full bg-[#FDFBF2] text-[#115334] px-5 py-16 sm:px-8 sm:py-20 md:px-12 md:py-24 lg:px-[90px] lg:py-[clamp(68px,6vw,96px)] flex flex-col items-center gap-14 lg:gap-[clamp(56px,5.25vw,84px)]"
        style={{
          fontFamily: "'Instrument Sans', sans-serif",
          backgroundColor: COLORS.sectionBg,
        }}
      >
        {/* ==================== CAMPAIGN HEADER ==================== */}
        <motion.div
          ref={headerRef}
          initial={{ opacity: 0, y: 32 }}
          animate={
            isHeaderInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 32 }
          }
          transition={{ duration: 0.85, ease: AWWWARDS_EASE }}
          className="flex flex-col items-center p-0 gap-[12px] w-full max-w-[730px] lg:max-w-[clamp(560px,45.625vw,860px)]"
        >
          {/* Campaign Label (Title Row) */}
          <div className="box-border flex flex-row items-center py-[4px] pr-[14px] pl-[10px] gap-[10px] h-[31px] bg-[#115334]/[0.04] border border-[#115334]/[0.04] rounded-[6px]">
            {/* 20x20 Vector Logo in #115334 */}
            <div className="relative w-[20px] h-[20px] flex items-center justify-center shrink-0">
              <svg
                width="18"
                height="20"
                viewBox="0 0 28 31"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-[17.29px] h-[19.02px]"
              >
                <path
                  d="M14.1 1.2C12.3 1.2 10.9 2.6 10.9 4.4C10.9 5.1 11.1 5.7 11.5 6.2C9.8 5.4 7.7 5.9 6.8 7.5C5.9 9.1 6.5 11.1 8.2 12.0C8.8 12.3 9.5 12.4 10.2 12.3C9.1 13.7 9.4 15.7 10.8 16.8C11.8 17.6 13.1 17.7 14.1 17.2C15.1 17.7 16.4 17.6 17.4 16.8C18.8 15.7 19.1 13.7 18.0 12.3C18.7 12.4 19.4 12.3 20.0 12.0C21.7 11.1 22.3 9.1 21.4 7.5C20.5 5.9 18.4 5.4 16.7 6.2C17.1 5.7 17.3 5.1 17.3 4.4C17.3 2.6 15.9 1.2 14.1 1.2ZM14.1 8.2C15.3 8.2 16.3 9.2 16.3 10.4C16.3 11.6 15.3 12.6 14.1 12.6C12.9 12.6 11.9 11.6 11.9 10.4C11.9 9.2 12.9 8.2 14.1 8.2Z"
                  fill="#115334"
                />
                <path
                  d="M2.6 11.0C2.2 13.8 3.1 17.3 5.4 20.1C7.1 22.1 9.4 23.7 11.9 25.2L12.7 23.1C10.7 21.7 8.9 20.2 7.6 18.4C6.5 16.9 6.0 15.2 6.1 13.5C7.1 14.6 8.5 15.5 10.1 16.1L10.8 14.2C8.6 13.3 6.8 11.8 5.4 10.1C4.4 8.9 2.9 9.3 2.6 11.0Z"
                  fill="#115334"
                />
                <path
                  d="M25.6 11.0C26.0 13.8 25.1 17.3 22.8 20.1C21.1 22.1 18.8 23.7 16.3 25.2L15.5 23.1C17.5 21.7 19.3 20.2 20.6 18.4C21.7 16.9 22.2 15.2 22.1 13.5C21.1 14.6 19.7 15.5 18.1 16.1L17.4 14.2C19.6 13.3 21.4 11.8 22.8 10.1C23.8 8.9 25.3 9.3 25.6 11.0Z"
                  fill="#115334"
                />
                <rect
                  x="4.5"
                  y="27.4"
                  width="7.3"
                  height="2.2"
                  rx="1.1"
                  transform="rotate(-8 4.5 27.4)"
                  fill="#115334"
                />
                <rect
                  x="16.5"
                  y="26.4"
                  width="7.3"
                  height="2.2"
                  rx="1.1"
                  transform="rotate(8 16.5 26.4)"
                  fill="#115334"
                />
              </svg>
            </div>

            <span
              className="text-[16px] leading-[1.3] font-medium text-center text-[#115334] whitespace-nowrap"
              style={{ fontFamily: "'Instrument Sans', sans-serif" }}
            >
              {t('campaigns.lead')}
            </span>
          </div>

          {/* Section Description (64px Averia Serif Libre Bold, line-height 90%) */}
          <h2
            className="w-full text-[38px] sm:text-[48px] md:text-[56px] lg:text-[clamp(48px,4vw,64px)] leading-[0.9] font-bold text-center text-[#115334]"
            style={{ fontFamily: "'Averia Serif Libre', serif" }}
          >
            <WaveLetterText
              lines={[t('campaigns.heading')]}
              baseDelay={0.05}
              charStagger={0.024}
            />
          </h2>
        </motion.div>

        {/* ==================== CAMPAIGN LIST CONTAINER ==================== */}
        <div className="w-full flex flex-col items-center p-0 gap-12 lg:gap-[clamp(44px,4vw,64px)]">
          <ContentStatus />
          {CAMPAIGNS_DATA.map((campaign, idx) => (
            <React.Fragment key={campaign.id}>
              <CampaignCard
                campaign={campaign}
                isActive={activeCardIndex === idx}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                onActionClick={(type, item) => {
                  setSupportError('');
                  setModalState({ type, campaign: item });
                }}
                cardRef={(el) => {
                  cardRefs.current[idx] = el;
                }}
              />

              {/* Divider between cards */}
              {idx < CAMPAIGNS_DATA.length - 1 && (
                <div className="w-full h-[1px] bg-[#115334]/10" />
              )}
            </React.Fragment>
          ))}

          {/* ==================== CAMPAIGN FOOTER ==================== */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false, amount: 0.3 }}
            transition={{ duration: 0.75, ease: AWWWARDS_EASE }}
            className="w-full flex flex-col items-center p-0 gap-[32px]"
          >
            {/* Full-width 1px Divider */}
            <div className="w-full h-[1px] bg-[#115334]/10" />

            {/* Explore all Campaigns Button (299px x 52px, no zoom, no shadow, slow Awwwards hover motion) */}
            <button
              type="button"
              onMouseEnter={() => setExploreTick((t) => t + 1)}
              onClick={() => navigate('/campagnes')}
              className="group flex flex-row justify-between items-center py-[4px] pr-[4px] pl-[16px] gap-[14px] w-full max-w-[299px] h-[52px] bg-[#115334] hover:bg-[#0E4630] rounded-[12px] transition-colors duration-300 cursor-pointer focus:outline-none"
            >
              <span
                className="relative overflow-hidden py-0.5 w-[213px] text-left text-[22px] leading-[1] tracking-[-0.03em] font-normal text-[#F9F4EC] whitespace-nowrap flex items-center"
                style={{ fontFamily: "'Averia Serif Libre', serif" }}
              >
                <motion.span
                  key={exploreTick}
                  initial={
                    exploreTick > 0 ? { y: '-105%', opacity: 0.3 } : false
                  }
                  animate={{ y: '0%', opacity: 1 }}
                  transition={{ duration: 0.85, ease: AWWWARDS_HOVER_EASE }}
                  className="inline-block will-change-transform"
                >
                  {t('campaigns.explore')}
                </motion.span>
                {exploreTick > 0 && (
                  <motion.span
                    key={`out-${exploreTick}`}
                    initial={{ y: '0%', opacity: 1 }}
                    animate={{ y: '105%', opacity: 0 }}
                    transition={{ duration: 0.8, ease: AWWWARDS_HOVER_EASE }}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 inline-block py-0.5 will-change-transform"
                  >
                    {t('campaigns.explore')}
                  </motion.span>
                )}
              </span>
              <span className="relative overflow-hidden flex items-center justify-center w-[52px] h-[44px] bg-[#F9F4EC] rounded-[12px] shrink-0">
                <motion.svg
                  key={exploreTick}
                  initial={
                    exploreTick > 0 ? { x: '-115%', opacity: 0.3 } : false
                  }
                  animate={{ x: '0%', opacity: 1 }}
                  transition={{ duration: 0.85, ease: AWWWARDS_HOVER_EASE }}
                  width="20"
                  height="20"
                  viewBox="0 0 20 20"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-[20px] h-[20px] will-change-transform"
                >
                  <path
                    d="M3.5 10H16.5M16.5 10L11 4.5M16.5 10L11 15.5"
                    stroke="#115334"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </motion.svg>
                {exploreTick > 0 && (
                  <motion.svg
                    key={`out-icon-${exploreTick}`}
                    initial={{ x: '0%', opacity: 1 }}
                    animate={{ x: '115%', opacity: 0 }}
                    transition={{ duration: 0.8, ease: AWWWARDS_HOVER_EASE }}
                    aria-hidden="true"
                    width="20"
                    height="20"
                    viewBox="0 0 20 20"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className="pointer-events-none absolute w-[20px] h-[20px] will-change-transform"
                  >
                    <path
                      d="M3.5 10H16.5M16.5 10L11 4.5M16.5 10L11 15.5"
                      stroke="#115334"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </motion.svg>
                )}
              </span>
            </button>
          </motion.div>
        </div>

        {/* Interactive Modal for Campaign Actions */}
        <AnimatePresence>
          {modalState && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={() => setModalState(null)}
              className="fixed inset-0 z-50 bg-[#010D08]/70 backdrop-blur-xs flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                transition={{ duration: 0.35, ease: AWWWARDS_EASE }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[480px] bg-[#F9F4EC] text-[#115334] rounded-[16px] p-6 sm:p-8 flex flex-col gap-4 border border-[#115334]/15"
              >
                <div className="flex items-start justify-between gap-4">
                  <h3
                    className="text-[28px] leading-[1.15] tracking-[-0.03em] font-normal text-[#115334]"
                    style={{ fontFamily: "'Averia Serif Libre', serif" }}
                  >
                    {modalState.type === 'donate' &&
                      modalState.campaign &&
                      t('campaigns.modalDonate') +
                        ' : ' +
                        modalState.campaign.title}
                    {modalState.type === 'details' &&
                      modalState.campaign &&
                      modalState.campaign.title}
                    {modalState.type === 'explore' &&
                      t('campaigns.modalExplore')}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setModalState(null)}
                    aria-label="Close modal"
                    className="text-[#115334]/70 hover:text-[#115334] p-1 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <p
                  className="text-[16px] leading-[1.45] tracking-[-0.03em] text-[#115334]/85"
                  style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                >
                  {modalState.campaign
                    ? modalState.campaign.description
                    : t('campaigns.modalExploreDesc')}
                </p>

                {modalState.campaign && (
                  <div className="flex items-center justify-between py-2 border-y border-[#115334]/10 text-[16px]">
                    <span className="font-medium">
                      {t('campaigns.modalRaised')}: {modalState.campaign.raised}{' '}
                      <span className="text-[#115334]/70">
                        ({modalState.campaign.goalText})
                      </span>
                    </span>
                    <span
                      className="font-bold text-[20px]"
                      style={{ fontFamily: "'Averia Serif Libre', serif" }}
                    >
                      {`${modalState.campaign.percentage}%`}
                    </span>
                  </div>
                )}

                {supportError && <p role="alert" className="text-sm text-red-700">{supportError}</p>}
                <button
                  type="button"
                  onClick={() => {
                    if (modalState.type !== 'donate') { setModalState(null); return; }
                    const campaign = modalState.campaign && campaignForCard(campaigns, modalState.campaign.id);
                    if (!campaign) { setSupportError('Cette campagne n’est plus disponible.'); return; }
                    setSupportError('');
                    setModalState(null);
                    setSupportCampaign(campaign);
                  }}
                  className="mt-2 w-full h-[48px] bg-[#115334] text-[#F9F4EC] rounded-[10px] text-[20px] tracking-[-0.03em] cursor-pointer transition-opacity hover:opacity-95"
                  style={{ fontFamily: "'Averia Serif Libre', serif" }}
                >
                  {modalState.type === 'donate'
                    ? t('campaigns.modalProceed')
                    : t('campaigns.modalClose')}
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
        {supportCampaign && <SupportModal campaign={supportCampaign} onClose={closeSupport} />}
      </section>
    </>
  );
}
