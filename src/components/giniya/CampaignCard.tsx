import React, { useRef, useState } from 'react';
import { motion, useInView } from 'framer-motion';
import { useLanguage } from '@/i18n/LanguageContext';

/* -------------------------------------------------------------------------- */
/*  Composant de carte de campagne partagé — design « Campagnes en Cours »  */
/*  (vert #115334, animations TypingText / AlternatingMetricText) utilisé    */
/*  par la section du site principal et la page /campagnes.                  */
/* -------------------------------------------------------------------------- */
const AWWWARDS_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const AWWWARDS_HOVER_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export interface CampaignItem {
  id: string;
  title: string;
  description: string;
  categories: string[];
  raised: string;
  goalText: string;
  percentage: number;
  badge: string;
  image: string;
}

function TypingText({
  text,
  isInView,
  baseDelay = 0,
  charSpeed = 0.012,
  className = '',
  style,
}: {
  text: string;
  isInView: boolean;
  baseDelay?: number;
  charSpeed?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  const words = text.split(' ');
  let charCounter = 0;

  return (
    <span className={`inline ${className}`} style={style}>
      {words.map((word, wIdx) => {
        const chars = word.split('');
        const wordNode = (
          <span key={wIdx} className="inline-block whitespace-nowrap">
            {chars.map((ch, cIdx) => {
              const currentIndex = charCounter++;
              return (
                <motion.span
                  key={cIdx}
                  initial={{ opacity: 0, y: 4 }}
                  animate={
                    isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 4 }
                  }
                  transition={{
                    duration: 0.18,
                    delay: isInView ? baseDelay + currentIndex * charSpeed : 0,
                    ease: 'easeOut',
                  }}
                  className="inline-block"
                >
                  {ch}
                </motion.span>
              );
            })}
          </span>
        );

        if (wIdx < words.length - 1) {
          charCounter++;
          return (
            <React.Fragment key={wIdx}>
              {wordNode}
              <span> </span>
            </React.Fragment>
          );
        }

        return wordNode;
      })}
    </span>
  );
}

function AlternatingMetricText({
  value,
  isInView,
  className = '',
  style,
}: {
  value: string;
  isInView: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  const [hoverTick, setHoverTick] = useState(0);
  const chars = value.split('');

  return (
    <span
      onMouseEnter={() => setHoverTick((prev) => prev + 1)}
      className={`inline-flex flex-row items-center overflow-hidden py-0.5 cursor-pointer select-none ${className}`}
      style={style}
      aria-label={value}
    >
      {chars.map((char, idx) => {
        const hiddenY = idx % 2 === 0 ? '-115%' : '115%';
        return (
          <span
            key={`${idx}-${hoverTick}`}
            className="inline-block overflow-hidden"
          >
            <motion.span
              initial={{ y: hiddenY, opacity: 0 }}
              animate={
                isInView ? { y: '0%', opacity: 1 } : { y: hiddenY, opacity: 0 }
              }
              transition={{
                duration: 0.65,
                delay: idx * 0.055,
                ease: AWWWARDS_EASE,
              }}
              className="inline-block"
            >
              {char}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}

export function CampaignCard({
  campaign,
  isActive,
  onMouseEnter,
  onMouseLeave,
  onActionClick,
  cardRef,
}: {
  campaign: CampaignItem;
  isActive: boolean;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onActionClick: (type: 'donate' | 'details', campaign: CampaignItem) => void;
  cardRef: (el: HTMLDivElement | null) => void;
}) {
  const localRef = useRef<HTMLDivElement | null>(null);
  const isInView = useInView(localRef, { once: false, amount: 0.2 });
  const [donateTick, setDonateTick] = useState(0);
  const [detailsTick, setDetailsTick] = useState(0);
  const { t } = useLanguage();

  const title = campaign.title;
  const description = campaign.description;
  const raised = campaign.raised;
  const goalText = campaign.goalText;
  const badge = t(campaign.badge);
  const percentageText = `${campaign.percentage}%`;

  const setRefs = (el: HTMLDivElement | null) => {
    localRef.current = el;
    cardRef(el);
  };

  return (
    <motion.article
      ref={setRefs}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      initial={{ opacity: 0, y: 56, filter: 'blur(12px)' }}
      animate={
        isInView
          ? { opacity: 1, y: 0, filter: 'blur(0px)' }
          : { opacity: 0, y: 56, filter: 'blur(12px)' }
      }
      transition={{ duration: 0.85, ease: AWWWARDS_EASE }}
      className={`w-full flex flex-col lg:flex-row justify-between items-center gap-8 lg:gap-[clamp(48px,9vw,144px)] transition-all duration-500 ${
        isActive
          ? 'bg-[#F9F4EC] p-5 sm:p-7 lg:p-[clamp(24px,2vw,32px)] rounded-[24px] lg:rounded-[32px]'
          : 'bg-transparent p-0 rounded-[24px]'
      }`}
    >
      {/* ==================== LEFT COLUMN: CAMPAIGN DETAILS ==================== */}
      <div className="w-full min-w-0 lg:flex-1 lg:w-auto lg:min-h-[clamp(390px,30.625vw,490px)] flex flex-col justify-between items-start py-1 lg:py-[12px] gap-10 lg:gap-[clamp(48px,4.5vw,72px)]">
        {/* Campaign Overview */}
        <div className="w-full flex flex-col items-start gap-[20px]">
          {/* Campaign Copy */}
          <div className="w-full flex flex-col items-start gap-[8px]">
            {/* Headline (48px Averia Serif Libre) */}
            <h3
              className="w-full text-[30px] sm:text-[36px] lg:text-[clamp(34px,3vw,48px)] leading-[1.2] tracking-[-0.03em] font-normal text-[#115334]"
              style={{ fontFamily: "'Averia Serif Libre', serif" }}
            >
              <TypingText
                text={title}
                isInView={isInView}
                baseDelay={0.05}
                charSpeed={0.018}
              />
            </h3>

            {/* Description (18px Instrument Sans, rgba(16, 82, 52, 0.8)) */}
            <p
              className="w-full text-[16px] lg:text-[clamp(15px,1.125vw,18px)] leading-[1.4] tracking-[-0.03em] font-normal text-[#115334]/80"
              style={{ fontFamily: "'Instrument Sans', sans-serif" }}
            >
              <TypingText
                text={description}
                isInView={isInView}
                baseDelay={0.22}
                charSpeed={0.006}
              />
            </p>
          </div>

          {/* Horizontal 1px Divider */}
          <div className="w-full h-[1px] bg-[#115334]/10" />

          {/* Campaign Categories (Bullet List) */}
          <div className="w-full max-w-[540px] flex flex-row flex-wrap items-center content-center gap-y-[14px] gap-x-[24px] sm:gap-x-[32px]">
            {campaign.categories.map((categoryKey, idx) => (
              <div
                key={`${categoryKey}-${idx}`}
                className="flex flex-row items-center gap-[10px] min-h-[19px]"
              >
                <span className="w-[8px] h-[8px] rounded-full bg-[#115334]/80 shrink-0" />
                <span
                  className="text-[15px] lg:text-[clamp(14px,1vw,16px)] leading-[1.2] tracking-[-0.03em] font-normal text-[#115334]/80 whitespace-nowrap"
                  style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                >
                  <TypingText
                    text={t(categoryKey)}
                    isInView={isInView}
                    baseDelay={0.35 + idx * 0.08}
                    charSpeed={0.012}
                  />
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Campaign Progress & Actions */}
        <div className="w-full flex flex-col items-start gap-[28px] lg:gap-[32px]">
          {/* Progress Summary */}
          <div className="w-full flex flex-col items-start gap-[20px]">
            {/* Progress Bar (0% -> target% fill from left to right) */}
            <div className="relative w-full h-[8px] bg-[#115334]/10 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: '0%' }}
                animate={
                  isInView
                    ? { width: `${campaign.percentage}%` }
                    : { width: '0%' }
                }
                transition={{
                  duration: 1.15,
                  delay: 0.25,
                  ease: AWWWARDS_EASE,
                }}
                className="absolute left-0 top-0 bottom-0 h-full bg-[#115334] rounded-full"
              />
            </div>

            {/* Funding Summary Row */}
            <div className="w-full flex flex-row justify-between items-center gap-4">
              {/* Funding Amount ($45,300 of $60,000 goal) */}
              <div className="flex flex-row items-baseline gap-[6px]">
                <AlternatingMetricText
                  value={raised}
                  isInView={isInView}
                  className="text-[22px] lg:text-[clamp(20px,1.5vw,24px)] leading-[1] tracking-[-0.03em] font-normal text-[#115334]"
                  style={{ fontFamily: "'Averia Serif Libre', serif" }}
                />
                <span
                  className="text-[14px] leading-[1.4] tracking-[-0.03em] font-normal text-[#115334]/80 whitespace-nowrap"
                  style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                >
                  <TypingText
                    text={goalText}
                    isInView={isInView}
                    baseDelay={0.45}
                    charSpeed={0.015}
                  />
                </span>
              </div>

              {/* Percentage (75% / 68%) */}
              <AlternatingMetricText
                value={percentageText}
                isInView={isInView}
                className="text-[22px] lg:text-[clamp(20px,1.5vw,24px)] leading-[1] tracking-[-0.03em] font-normal text-[#115334] text-right"
                style={{ fontFamily: "'Averia Serif Libre', serif" }}
              />
            </div>
          </div>

          {/* Donation Actions (No zoom on hover, no box-shadow, slow Awwwards hover motion) */}
          <div className="campaign-actions w-full flex flex-row flex-wrap items-stretch gap-3">
            {/* Donate Now Button */}
            <button
              type="button"
              onMouseEnter={() => setDonateTick((t) => t + 1)}
              onClick={() => onActionClick('donate', campaign)}
              className="group flex flex-row justify-between items-center py-[4px] pr-[4px] pl-[16px] gap-3 w-full sm:w-auto sm:min-w-[210px] sm:flex-1 min-h-[64px] h-auto bg-[#115334] hover:bg-[#0E4630] rounded-[12px] transition-colors duration-300 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#115334]"
            >
              <span
                className="campaign-action-label min-w-0 flex-1 whitespace-normal break-words py-2 text-left text-[18px] leading-snug tracking-[-0.03em] font-normal text-[#F9F4EC] sm:text-[20px]"
                style={{ fontFamily: "'Averia Serif Libre', serif" }}
              >
                {t('campaigns.cta')}
              </span>
              <span className="relative overflow-hidden flex items-center justify-center w-[52px] h-[44px] bg-[#F9F4EC] rounded-[12px] shrink-0">
                <motion.svg
                  key={donateTick}
                  initial={
                    donateTick > 0 ? { x: '-115%', opacity: 0.3 } : false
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
                {donateTick > 0 && (
                  <motion.svg
                    key={`out-icon-${donateTick}`}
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

            {/* View Details Button */}
            <button
              type="button"
              onMouseEnter={() => setDetailsTick((t) => t + 1)}
              onClick={() => onActionClick('details', campaign)}
              className={`group flex flex-row justify-between items-center py-[4px] pr-[4px] pl-[16px] gap-3 w-full sm:w-auto sm:min-w-[210px] sm:flex-1 min-h-[64px] h-auto rounded-[12px] transition-colors duration-300 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#115334] ${
                isActive
                  ? 'bg-[#FDFBF2]/80 hover:bg-[#FDFBF2]'
                  : 'bg-[#F9F4EC] hover:bg-[#F2EFE4]'
              }`}
            >
              <span
                className="campaign-action-label min-w-0 flex-1 whitespace-normal break-words py-2 text-left text-[18px] leading-snug tracking-[-0.03em] font-normal text-[#115334] sm:text-[20px]"
                style={{ fontFamily: "'Averia Serif Libre', serif" }}
              >
                {t('campaigns.details')}
              </span>
              <span
                className={`relative overflow-hidden flex items-center justify-center w-[52px] h-[44px] rounded-[12px] shrink-0 transition-colors ${
                  isActive ? 'bg-[#F9F4EC]' : 'bg-[#FDFBF2]'
                }`}
              >
                <motion.svg
                  key={detailsTick}
                  initial={
                    detailsTick > 0 ? { x: '-115%', opacity: 0.3 } : false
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
                {detailsTick > 0 && (
                  <motion.svg
                    key={`out-icon-${detailsTick}`}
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
          </div>
        </div>
      </div>

      {/* ==================== RIGHT COLUMN: CAMPAIGN IMAGE ==================== */}
      <div className="relative w-full lg:w-[42.5%] aspect-[578/490] rounded-[20px] lg:rounded-[24px] overflow-hidden shrink-0 bg-[#115334]/10">
        <img
          src={campaign.image}
          alt={title}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center"
        />

        {/* Campaign Category Badge (Top-Left: left 16px, top 16px, #115334 bg, 12px radius) */}
        <div
          className="absolute left-[16px] top-[16px] flex flex-row justify-center items-center px-[24px] py-[8px] h-[41px] bg-[#115334] rounded-[12px]"
          style={{ fontFamily: "'Inter Tight', 'Instrument Sans', sans-serif" }}
        >
          <span className="text-[18px] leading-[1.4] font-medium text-[#F9F4EC] text-center whitespace-nowrap">
            {badge}
          </span>
        </div>
      </div>
    </motion.article>
  );
}
