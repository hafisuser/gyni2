import React, { useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  motion,
  useScroll,
  useTransform,
  useSpring,
  useInView,
  useMotionValueEvent,
  MotionValue,
} from 'framer-motion';

/**
 * Self-contained resources (Fonts, Colors, Free Image Links, SVGs, and Data)
 * All resources are kept inside the file so it works standalone on any platform.
 */
const RESOURCES = {
  googleFontsUrl:
    'https://fonts.googleapis.com/css2?family=Averia+Serif+Libre:ital,wght@0,400;0,700;1,400;1,700&family=Instrument+Sans:ital,wght@0,400..700;1,400..700&display=swap',
  // Healthcare volunteer checking patient blood pressure in community clinic
  sectionBackgroundImage:
    'https://cdn.jiro.build/Giniya/All%20Images/giniya%20statics%20bg.avif',
};

interface ImpactCardData {
  id: string;
  titleKey: string;
  descriptionKey: string;
  rotation: number;
}

const IMPACT_AREA_CARDS: ImpactCardData[] = [
  {
    id: 'impact-health-1',
    titleKey: 'mission.card.1.title',
    descriptionKey:
      'We are committed to promoting healthy lives by providing essential resources, guidance, and support to help people thrive every day.',
    rotation: 0,
  },
  {
    id: 'impact-health-2',
    titleKey: 'mission.card.2.title',
    descriptionKey:
      'We are committed to promoting healthy lives by providing essential resources, guidance, and support to help people thrive every day.',
    rotation: -3.5,
  },
  {
    id: 'impact-health-3',
    titleKey: 'mission.card.3.title',
    descriptionKey:
      'We are committed to promoting healthy lives by providing essential resources, guidance, and support to help people thrive every day.',
    rotation: 3,
  },
  {
    id: 'impact-health-4',
    titleKey: 'mission.card.4.title',
    descriptionKey:
      'We are committed to promoting healthy lives by providing essential resources, guidance, and support to help people thrive every day.',
    rotation: -2,
  },
];

interface RunningStatItem {
  id: string;
  amountKey: string;
  labelKey: string;
  widthClass: string;
}

const RUNNING_STATISTICS: RunningStatItem[] = [
  {
    id: 'stat-1',
    amountKey: 'mission.stat.1.amount',
    labelKey: 'mission.stat.1.label',
    widthClass: 'w-[262px]',
  },
  {
    id: 'stat-2',
    amountKey: 'mission.stat.2.amount',
    labelKey: 'mission.stat.2.label',
    widthClass: 'w-[209px]',
  },
  {
    id: 'stat-3',
    amountKey: 'mission.stat.3.amount',
    labelKey: 'mission.stat.3.label',
    widthClass: 'w-[248px]',
  },
  {
    id: 'stat-4',
    amountKey: 'mission.stat.4.amount',
    labelKey: 'mission.stat.4.label',
    widthClass: 'w-[194px]',
  },
];

/**
 * 40x40 Heart + Medical Cross SVG Icon matching exact Figma vector specification
 * (#F8F5EC heart with #FE3F63 cross on the right half)
 */
function HeartCrossIcon() {
  return (
    <div className="relative w-[40px] h-[40px] shrink-0">
      <svg
        width="40"
        height="40"
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        {/* Heart Base in #F8F5EC */}
        <path
          d="M20 35.5C20 35.5 3.5 25.2 3.5 13.2C3.5 7.4 8.1 3 13.6 3C16.8 3 19.1 4.6 20 6.6C20.9 4.6 23.2 3 26.4 3C31.9 3 36.5 7.4 36.5 13.2C36.5 25.2 20 35.5 20 35.5Z"
          fill="#F8F5EC"
        />
        {/* Coral-Red (#FE3F63) Medical Cross on Right Half */}
        <path
          d="M25.5 12.3H29.5V17.8H35V21.8H29.5V27.3H25.5V21.8H20V17.8H25.5V12.3Z"
          fill="#FE3F63"
        />
      </svg>
    </div>
  );
}

/**
 * Word-safe left-to-right letter-by-letter typing animation component.
 * Ensures words never break across lines while typing each character sequentially.
 */
function CardTypingText({
  text,
  isTriggered,
  baseDelay = 0,
  charSpeed = 0.012,
}: {
  text: string;
  isTriggered: boolean;
  baseDelay?: number;
  charSpeed?: number;
}) {
  const words = text.split(' ');
  let charCounter = 0;

  return (
    <span className="inline">
      {words.map((word, wIdx) => {
        const chars = word.split('');
        const wordNode = (
          <span key={wIdx} className="inline-block whitespace-nowrap">
            {chars.map((ch, cIdx) => {
              const currentIndex = charCounter++;
              return (
                <motion.span
                  key={cIdx}
                  initial={{ opacity: 0, y: 3 }}
                  animate={
                    isTriggered ? { opacity: 1, y: 0 } : { opacity: 0, y: 3 }
                  }
                  transition={{
                    duration: 0.16,
                    delay: isTriggered
                      ? baseDelay + currentIndex * charSpeed
                      : 0,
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

/**
 * Left-to-right letter-by-letter opacity + wave animation component for the section heading.
 * Reverses back when scrolling away from the section.
 */
function WaveLetterText({
  lines,
  baseDelay = 0.05,
  charStagger = 0.026,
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

/**
 * Individual Stacked Impact Card driven by scroll progress (for cards 2, 3, 4).
 * Card 0 is the base card in position; Cards 1, 2, 3 rise from bottom one by one
 * and stack on top of Card 0 with slight rotations and soft darkish shadow, reversing on scroll up.
 */
function ScrollStackedCard({
  card,
  index,
  scrollProgress,
}: {
  card: ImpactCardData;
  index: number;
  scrollProgress: MotionValue<number>;
}) {
  const { t } = useLanguage();
  const baseCardRef = useRef<HTMLDivElement>(null);
  const isBaseCardInView = useInView(baseCardRef, {
    once: false,
    amount: 0.3,
  });

  // Segment scroll intervals for cards 1, 2, and 3 (2nd, 3rd, 4th cards):
  // Card 1 (2nd card): 0.06 -> 0.32
  // Card 2 (3rd card): 0.36 -> 0.62
  // Card 3 (4th card): 0.66 -> 0.92
  const start = index === 1 ? 0.06 : index === 2 ? 0.36 : 0.66;
  const end = index === 1 ? 0.32 : index === 2 ? 0.62 : 0.92;

  const [isScrollCardVisible, setIsScrollCardVisible] = useState(false);

  useMotionValueEvent(scrollProgress, 'change', (latest) => {
    if (index === 0) return;
    const shouldShow = latest >= start + 0.04;
    if (shouldShow !== isScrollCardVisible) {
      setIsScrollCardVisible(shouldShow);
    }
  });

  const y = useTransform(scrollProgress, [start, end], [340, 0]);
  const opacity = useTransform(
    scrollProgress,
    [start, start + 0.08, end],
    [0, 1, 1]
  );
  const rotate = useTransform(
    scrollProgress,
    [start, end],
    [card.rotation * 2.5, card.rotation]
  );

  if (index === 0) {
    // Card 1 (Base card): Always anchored in position at the bottom of the left panel
    return (
      <div
        ref={baseCardRef}
        style={{ zIndex: 10 }}
        className="relative w-full max-w-[401px] lg:w-[clamp(320px,25.06vw,401px)] min-h-[240px] lg:h-[clamp(225px,16.625vw,266px)] bg-[#105235] rounded-[12px] p-6 lg:p-[clamp(24px,2vw,32px)] flex flex-col justify-between items-start gap-8 lg:gap-[clamp(32px,3vw,48px)] border border-[#F8F5EC]/10"
      >
        <HeartCrossIcon />
        <div className="flex flex-col items-start gap-[13px] w-full max-w-[337px]">
          <h3
            className="text-[28px] lg:text-[clamp(26px,2vw,32px)] leading-[1.2] tracking-[-0.03em] font-normal text-[#F8F5EC]"
            style={{ fontFamily: "'Averia Serif Libre', serif" }}
          >
            <CardTypingText
              text={t(card.titleKey)}
              isTriggered={isBaseCardInView}
              baseDelay={0.05}
              charSpeed={0.025}
            />
          </h3>
          <p
            className="text-[15px] lg:text-[clamp(14px,1vw,16px)] leading-[1.3] tracking-[-0.03em] font-normal text-[#F8F5EC]/80"
            style={{ fontFamily: "'Instrument Sans', sans-serif" }}
          >
            <CardTypingText
              text={t(card.descriptionKey)}
              isTriggered={isBaseCardInView}
              baseDelay={0.22}
              charSpeed={0.008}
            />
          </p>
        </div>
      </div>
    );
  }

  // Cards 2, 3, and 4: Include soft darkish shadow and typing animation when revealed
  return (
    <motion.div
      style={{
        y,
        opacity,
        rotate,
        zIndex: 10 + index,
        boxShadow: '0px 18px 42px rgba(1, 13, 8, 0.38)',
      }}
      className="absolute inset-0 w-full max-w-[401px] lg:w-[clamp(320px,25.06vw,401px)] min-h-[240px] lg:h-[clamp(225px,16.625vw,266px)] bg-[#105235] rounded-[12px] p-6 lg:p-[clamp(24px,2vw,32px)] flex flex-col justify-between items-start gap-8 lg:gap-[clamp(32px,3vw,48px)] border border-[#F8F5EC]/15 origin-center"
    >
      <HeartCrossIcon />
      <div className="flex flex-col items-start gap-[13px] w-full max-w-[337px]">
        <h3
          className="text-[28px] lg:text-[clamp(26px,2vw,32px)] leading-[1.2] tracking-[-0.03em] font-normal text-[#F8F5EC]"
          style={{ fontFamily: "'Averia Serif Libre', serif" }}
        >
          <CardTypingText
            text={t(card.titleKey)}
            isTriggered={isScrollCardVisible}
            baseDelay={0.04}
            charSpeed={0.025}
          />
        </h3>
        <p
          className="text-[15px] lg:text-[clamp(14px,1vw,16px)] leading-[1.3] tracking-[-0.03em] font-normal text-[#F8F5EC]/80"
          style={{ fontFamily: "'Instrument Sans', sans-serif" }}
        >
          <CardTypingText
            text={t(card.descriptionKey)}
            isTriggered={isScrollCardVisible}
            baseDelay={0.18}
            charSpeed={0.008}
          />
        </p>
      </div>
    </motion.div>
  );
}

export default function ImpactStatistics() {
  const { t } = useLanguage();
  const scrollTrackRef = useRef<HTMLDivElement>(null);

  // Track scroll across the 320vh sticky track on tablet & desktop
  const { scrollYProgress } = useScroll({
    target: scrollTrackRef,
    offset: ['start start', 'end end'],
  });

  const smoothScrollProgress = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 26,
    restDelta: 0.001,
  });

  // Repeat statistics items 4x for seamless infinite right-to-left marquee loop
  const marqueeItems = [
    ...RUNNING_STATISTICS,
    ...RUNNING_STATISTICS,
    ...RUNNING_STATISTICS,
    ...RUNNING_STATISTICS,
  ];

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

      {/* Outer Scroll Track:
          - Desktop & Tablet (md+): 320vh tall so the 100vh sticky viewport stays pinned while cards 2, 3, and 4 stack one by one on scroll, and unpins after the 4th card lands.
          - Mobile (< md): h-auto (hug content). */}
      <section
        id="mission"
        ref={scrollTrackRef}
        className="relative z-20 w-full h-auto md:h-[320vh] bg-[#105235] select-none"
        style={{ fontFamily: "'Instrument Sans', sans-serif" }}
      >
        {/* Sticky Viewport Container (100vh on Tablet & Desktop, h-auto hug on Mobile) */}
        <div className="relative md:sticky md:top-0 w-full h-auto md:h-screen md:min-h-[720px] overflow-hidden flex flex-col md:block p-4 sm:p-6 md:p-0">
          {/* Background Image with linear-gradient(0deg, rgba(1, 13, 8, 0.3), rgba(1, 13, 8, 0.3)) */}
          <div className="absolute inset-0 z-0 w-full h-full pointer-events-none">
            <img
              src={RESOURCES.sectionBackgroundImage}
              alt="Medical volunteer checking patient health in community"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(0deg, rgba(1, 13, 8, 0.3), rgba(1, 13, 8, 0.3))',
              }}
            />
          </div>

          {/* ==================== LEFT CARD PANEL (Impact Statistics Content) ==================== */}
          <div className="relative md:absolute md:left-12 lg:left-[90px] md:top-[24px] md:bottom-[24px] z-20 w-full md:w-[420px] lg:w-[clamp(480px,44vw,700px)] bg-[#F8F5EC] rounded-[20px] p-6 sm:p-8 md:p-9 lg:p-[clamp(40px,4.375vw,70px)] flex flex-col justify-between items-start gap-8 md:gap-6">
            {/* Top: Campaign Introduction */}
            <div className="flex flex-col items-start gap-[20px] lg:gap-[24px] w-full max-w-[600px]">
              {/* Campaign Label */}
              <div className="box-border flex flex-row items-center py-[4px] pr-[14px] pl-[10px] gap-[10px] h-[31px] bg-[#105235]/[0.04] border border-[#105235]/[0.04] rounded-[6px]">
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
                      fill="#105235"
                    />
                    <path
                      d="M2.6 11.0C2.2 13.8 3.1 17.3 5.4 20.1C7.1 22.1 9.4 23.7 11.9 25.2L12.7 23.1C10.7 21.7 8.9 20.2 7.6 18.4C6.5 16.9 6.0 15.2 6.1 13.5C7.1 14.6 8.5 15.5 10.1 16.1L10.8 14.2C8.6 13.3 6.8 11.8 5.4 10.1C4.4 8.9 2.9 9.3 2.6 11.0Z"
                      fill="#105235"
                    />
                    <path
                      d="M25.6 11.0C26.0 13.8 25.1 17.3 22.8 20.1C21.1 22.1 18.8 23.7 16.3 25.2L15.5 23.1C17.5 21.7 19.3 20.2 20.6 18.4C21.7 16.9 22.2 15.2 22.1 13.5C21.1 14.6 19.7 15.5 18.1 16.1L17.4 14.2C19.6 13.3 21.4 11.8 22.8 10.1C23.8 8.9 25.3 9.3 25.6 11.0Z"
                      fill="#105235"
                    />
                    <rect
                      x="4.5"
                      y="27.4"
                      width="7.3"
                      height="2.2"
                      rx="1.1"
                      transform="rotate(-8 4.5 27.4)"
                      fill="#105235"
                    />
                    <rect
                      x="16.5"
                      y="26.4"
                      width="7.3"
                      height="2.2"
                      rx="1.1"
                      transform="rotate(8 16.5 26.4)"
                      fill="#105235"
                    />
                  </svg>
                </div>
                <span
                  className="text-[16px] leading-[1.3] font-medium text-center text-[#105235] whitespace-nowrap"
                  style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                >
                  {t('mission.label')}
                </span>
              </div>

              {/* Campaign Copy */}
              <div className="flex flex-col items-start gap-[16px] w-full">
                <h2
                  className="w-full text-[38px] sm:text-[46px] md:text-[44px] lg:text-[clamp(44px,4vw,64px)] leading-[0.9] font-bold text-[#105235]"
                  style={{ fontFamily: "'Averia Serif Libre', serif" }}
                >
                  <WaveLetterText
                    lines={[t('mission.headline')]}
                    baseDelay={0.05}
                    charStagger={0.026}
                  />
                </h2>
                <p
                  className="w-full text-[16px] lg:text-[clamp(15px,1.125vw,18px)] leading-[1.4] tracking-[-0.03em] font-normal text-[#105235]/80"
                  style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                >
                  {t('mission.description')}
                </p>
              </div>
            </div>

            {/* Bottom: Impact Areas (4 Cards) */}
            {/* Tablet & Desktop: Stacked Scroll Choreography */}
            <div className="hidden md:block relative w-full max-w-[401px] lg:w-[clamp(320px,25.06vw,401px)] min-h-[240px] lg:h-[clamp(225px,16.625vw,266px)]">
              {IMPACT_AREA_CARDS.map((card, index) => (
                <ScrollStackedCard
                  key={card.id}
                  card={card}
                  index={index}
                  scrollProgress={smoothScrollProgress}
                />
              ))}
            </div>

            {/* Mobile Responsive (< md): Height Hug Stack of 4 Cards */}
            <div className="flex md:hidden flex-col gap-4 w-full">
              {IMPACT_AREA_CARDS.map((card) => (
                <motion.div
                  key={card.id}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: false, amount: 0.25 }}
                  transition={{ duration: 0.6 }}
                  className="w-full bg-[#105235] rounded-[12px] p-6 flex flex-col justify-between items-start gap-8"
                >
                  <HeartCrossIcon />
                  <div className="flex flex-col items-start gap-[13px] w-full">
                    <h3
                      className="text-[28px] leading-[1.2] tracking-[-0.03em] font-normal text-[#F8F5EC]"
                      style={{ fontFamily: "'Averia Serif Libre', serif" }}
                    >
                      {t(card.titleKey)}
                    </h3>
                    <p
                      className="text-[15px] leading-[1.3] tracking-[-0.03em] font-normal text-[#F8F5EC]/80"
                      style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                    >
                      {t(card.descriptionKey)}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          {/* ==================== RIGHT METRICS ROW (Slow Infinite Right-to-Left Loop) ==================== */}
          {/* Visible on mobile below card and on tablet & desktop (md+) anchored at bottom-right with left boundary tucked behind the Left Panel. */}
          <div className="flex relative md:absolute w-full md:w-auto md:left-[140px] lg:left-[180px] right-0 bottom-0 md:bottom-10 lg:bottom-[clamp(56px,5.9vw,95px)] z-10 overflow-hidden pointer-events-none mt-5 md:mt-0">
            <motion.div
              animate={{ x: ['0%', '-25%'] }}
              transition={{
                duration: 32,
                repeat: Infinity,
                ease: 'linear',
              }}
              className="flex flex-row items-center gap-[32px] pr-[32px] w-max"
            >
              {marqueeItems.map((item, idx) => (
                <div
                  key={`${item.id}-${idx}`}
                  className={`${item.widthClass} h-[141px] px-[32px] py-[24px] gap-[10px] flex flex-col items-center justify-center bg-[#F8F5EC]/10 backdrop-blur-[8px] border border-[#F8F5EC]/25 rounded-[12px] shrink-0`}
                >
                  {/* Metric Headline (64px Averia Serif Libre Bold, line-height 90%) */}
                  <span
                    className="w-full h-[58px] text-[54px] lg:text-[64px] leading-[0.9] font-bold text-center text-[#F8F5EC] flex items-center justify-center whitespace-nowrap"
                    style={{ fontFamily: "'Averia Serif Libre', serif" }}
                  >
                    {t(item.amountKey)}
                  </span>

                  {/* Metric Description (18px Instrument Sans Regular, line-height 140%) */}
                  <span
                    className="w-full h-[25px] text-[16px] lg:text-[18px] leading-[1.4] tracking-[-0.03em] font-normal text-center text-[#F8F5EC]/80 whitespace-nowrap"
                    style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                  >
                    {t(item.labelKey)}
                  </span>
                </div>
              ))}
            </motion.div>
          </div>
        </div>
      </section>
    </>
  );
}
