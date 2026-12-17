import React, { useRef, useState } from 'react';
import {
  motion,
  useScroll,
  useTransform,
  useSpring,
  useInView,
  MotionValue,
} from 'framer-motion';
import { useLanguage } from '@/i18n/LanguageContext';

/**
 * Self-contained resources (Fonts, Colors, Free Image Links, and Statistics Data)
 * All links, fonts, and colors are kept inside AboutUs.tsx so it works standalone on any platform.
 */
const COLORS = {
  darkGreen: '#115334',
  primaryBrand: '#115334',
  lightBg: '#F9F4EC',
  lightAltBg: '#FDFBF2',
};

const RESOURCES = {
  googleFontsUrl:
    'https://fonts.googleapis.com/css2?family=Averia+Serif+Libre:ital,wght@0,400;0,700;1,400;1,700&family=Instrument+Sans:ital,wght@0,400..700;1,400..700&display=swap',
  // Left Image: Volunteers working with tools in field/soil
  volunteerLeftImage:
    'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=1000&q=85',
  // Middle Image: Children sitting together looking up attentively
  communityMiddleImage:
    'https://images.unsplash.com/photo-1509099836639-18ba1795216d?auto=format&fit=crop&w=900&q=85',
  // Right Image: Volunteer serving meal plate to child in community
  communityRightImage:
    'https://images.unsplash.com/photo-1542810634-71277d95dcbb?auto=format&fit=crop&w=1000&q=85',
};



const IMPACT_STAT_IDS = ['stat-missions', 'stat-creation', 'stat-zones'] as const;

const AWWWARDS_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Individual character component whose opacity animates from 0.2 (20%) to 1 (100%)
 * based on scroll progress from left to right, and reverses when scrolling back.
 */
function ScrollCharacter({
  char,
  progress,
  range,
}: {
  char: string;
  progress: MotionValue<number>;
  range: [number, number];
}) {
  const opacity = useTransform(progress, range, [0.2, 1]);
  return (
    <motion.span style={{ opacity }} className="inline">
      {char}
    </motion.span>
  );
}

/**
 * Statistic item with alternating character animation:
 * - 1st character animates top-to-bottom, next character bottom-to-top, etc.
 * - Triggers when scrolling into view (and resets when leaving section)
 * - Re-triggers the exact same alternating character motion on hover
 */
function AnimatedStatistic({
  amount,
  label,
}: {
  amount: string;
  label: string;
}) {
  const statRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(statRef, { once: false, amount: 0.2 });
  const [hoverTick, setHoverTick] = useState(0);
  const characters = amount.split('');

  return (
    <div
      ref={statRef}
      onMouseEnter={() => setHoverTick((prev) => prev + 1)}
      className="flex flex-col items-center p-0 gap-[16px] lg:gap-[clamp(16px,1.375vw,26px)] flex-1 cursor-pointer select-none"
    >
      {/* Amount (64px Averia Serif Libre Bold, line-height 90%) */}
      <div
        className="flex flex-row items-center justify-center overflow-hidden py-1 text-[44px] sm:text-[52px] lg:text-[clamp(46px,4vw,76px)] leading-[0.9] font-bold text-center text-[#115334]"
        style={{ fontFamily: "'Averia Serif Libre', serif" }}
        aria-label={amount}
      >
        {characters.map((char, idx) => {
          // Even index: top-to-bottom (-115% -> 0%), Odd index: bottom-to-top (115% -> 0%)
          const hiddenY = idx % 2 === 0 ? '-115%' : '115%';

          return (
            <span
              key={`${idx}-${hoverTick}`}
              className="inline-block overflow-hidden"
            >
              <motion.span
                initial={{ y: hiddenY, opacity: 0 }}
                animate={
                  isInView
                    ? { y: '0%', opacity: 1 }
                    : { y: hiddenY, opacity: 0 }
                }
                transition={{
                  duration: 0.7,
                  delay: idx * 0.06,
                  ease: AWWWARDS_EASE,
                }}
                className="inline-block"
              >
                {char}
              </motion.span>
            </span>
          );
        })}
      </div>

      {/* Label (22px Instrument Sans Medium, line-height 140%, rgba(16, 82, 52, 0.8)) */}
      <span
        className="w-full text-[17px] sm:text-[19px] lg:text-[clamp(17px,1.375vw,26px)] leading-[1.4] font-medium text-center text-[#115334]/80 whitespace-nowrap"
        style={{ fontFamily: "'Instrument Sans', sans-serif" }}
      >
        {label}
      </span>
    </div>
  );
}

export default function AboutUs() {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const impactContainerRef = useRef<HTMLDivElement>(null);

  // 1. Scroll progress for Headline letter-by-letter opacity (20% -> 100%)
  const { scrollYProgress: headlineScrollProgress } = useScroll({
    target: headlineRef,
    offset: ['start 0.92', 'start 0.25'],
  });

  const smoothHeadlineProgress = useSpring(headlineScrollProgress, {
    stiffness: 120,
    damping: 28,
    restDelta: 0.001,
  });

  // 2. Scroll progress for the 3 Community Impact Images & Statistics row
  const { scrollYProgress: impactScrollProgress } = useScroll({
    target: impactContainerRef,
    offset: ['start 0.9', 'end 0.05'],
  });

  const smoothImpactProgress = useSpring(impactScrollProgress, {
    stiffness: 90,
    damping: 24,
    restDelta: 0.001,
  });

  /**
   * 3-Image Choreography inside Community Impact (1420px x 974px reference ratio):
   * - Middle Image stays at center:
   *   left: 39.4366% (560/1420), top: 25.0513% (244/974),
   *   width: 21.1268% (300/1420), height: 35.9343% (350/974)
   * - Left Image starts at Middle Image's exact position & size, and as user scrolls,
   *   increases in size and moves to its final bottom-left position:
   *   left: 0%, top: 46.6119% (454/974), width: 32.3944% (460/1420), height: 53.3881% (520/974)
   *   When scrolling out of the section (or back up), it returns to the middle position.
   * - Right Image starts at Middle Image's exact position & size, and as user scrolls,
   *   increases in size and moves to its final top-right position:
   *   left: 67.6056% (960/1420), top: 0%, width: 32.3944% (460/1420), height: 53.3881% (520/974)
   *   When scrolling out of the section (or back up), it returns to the middle position.
   */
  const leftImgLeft = useTransform(
    smoothImpactProgress,
    [0, 0.36, 0.82, 1],
    ['39.4366%', '0%', '0%', '39.4366%']
  );
  const leftImgTop = useTransform(
    smoothImpactProgress,
    [0, 0.36, 0.82, 1],
    ['25.0513%', '46.6119%', '46.6119%', '25.0513%']
  );
  const leftImgWidth = useTransform(
    smoothImpactProgress,
    [0, 0.36, 0.82, 1],
    ['21.1268%', '32.3944%', '32.3944%', '21.1268%']
  );
  const leftImgHeight = useTransform(
    smoothImpactProgress,
    [0, 0.36, 0.82, 1],
    ['35.9343%', '53.3881%', '53.3881%', '35.9343%']
  );

  const rightImgLeft = useTransform(
    smoothImpactProgress,
    [0, 0.36, 0.82, 1],
    ['39.4366%', '67.6056%', '67.6056%', '39.4366%']
  );
  const rightImgTop = useTransform(
    smoothImpactProgress,
    [0, 0.36, 0.82, 1],
    ['25.0513%', '0%', '0%', '25.0513%']
  );
  const rightImgWidth = useTransform(
    smoothImpactProgress,
    [0, 0.36, 0.82, 1],
    ['21.1268%', '32.3944%', '32.3944%', '21.1268%']
  );
  const rightImgHeight = useTransform(
    smoothImpactProgress,
    [0, 0.36, 0.82, 1],
    ['35.9343%', '53.3881%', '53.3881%', '35.9343%']
  );

  // Statistics row slides in from right to left on scroll and returns when leaving section
  const statsX = useTransform(
    smoothImpactProgress,
    [0.1, 0.4, 0.82, 1],
    ['24%', '0%', '0%', '24%']
  );
  const statsOpacity = useTransform(
    smoothImpactProgress,
    [0.1, 0.36, 0.82, 0.98],
    [0, 1, 1, 0]
  );

  // Split headline into words and characters for accurate letter-by-letter opacity
  const headline = t('about.headline');
  const words = headline.split(' ');
  const totalChars = headline.length;
  let runningCharIndex = 0;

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
        id="about"
        ref={sectionRef}
        className="relative z-20 w-full bg-[#F9F4EC] text-[#115334] overflow-hidden px-5 py-16 sm:px-8 sm:py-20 md:px-12 md:py-24 lg:px-[90px] lg:py-[clamp(68px,6vw,115px)] flex flex-col items-start gap-[32px] lg:gap-[clamp(24px,2vw,38px)]"
        style={{
          fontFamily: "'Instrument Sans', sans-serif",
          backgroundColor: COLORS.lightBg,
        }}
      >
        {/* ==================== HEADLINE (Letter-by-Letter 20% -> 100% Opacity on Scroll) ==================== */}
        <h2
          ref={headlineRef}
          className="w-full max-w-[1120px] lg:max-w-[clamp(780px,70vw,1344px)] text-[28px] sm:text-[36px] md:text-[42px] lg:text-[clamp(34px,3vw,58px)] leading-[1.2] tracking-[-0.03em] font-normal text-[#115334]"
          style={{ fontFamily: "'Averia Serif Libre', serif" }}
        >
          {words.map((word, wordIdx) => {
            const wordChars = word.split('');
            const wordElement = (
              <span key={wordIdx} className="inline-block whitespace-nowrap">
                {wordChars.map((char, charIdx) => {
                  const index = runningCharIndex++;
                  const start = index / totalChars;
                  const end = Math.min(1, start + 1.8 / totalChars);
                  return (
                    <ScrollCharacter
                      key={charIdx}
                      char={char}
                      progress={smoothHeadlineProgress}
                      range={[start, end]}
                    />
                  );
                })}
              </span>
            );

            // Account for the space character after each word
            if (wordIdx < words.length - 1) {
              const spaceIndex = runningCharIndex++;
              const spaceStart = spaceIndex / totalChars;
              const spaceEnd = Math.min(1, spaceStart + 1.8 / totalChars);
              return (
                <React.Fragment key={wordIdx}>
                  {wordElement}
                  <ScrollCharacter
                    char=" "
                    progress={smoothHeadlineProgress}
                    range={[spaceStart, spaceEnd]}
                  />
                </React.Fragment>
              );
            }

            return wordElement;
          })}
        </h2>

        {/* ==================== COMMUNITY IMPACT CONTAINER ==================== */}
        <div
          ref={impactContainerRef}
          className="w-full relative flex flex-col gap-10 lg:block lg:aspect-[1420/974]"
        >
          {/* ---------- DESKTOP 3-IMAGE SCROLL CHOREOGRAPHY (lg+) ---------- */}
          <div className="hidden lg:block relative w-full h-full">
            {/* Left Image (Volunteer Image - expands from middle image to bottom-left) */}
            <motion.div
              style={{
                left: leftImgLeft,
                top: leftImgTop,
                width: leftImgWidth,
                height: leftImgHeight,
              }}
              className="absolute rounded-[20px] overflow-hidden z-10 bg-[#115334]/10"
            >
              <img
                src={RESOURCES.volunteerLeftImage}
                alt={t('about.alt.volunteer')}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
            </motion.div>

            {/* Middle Image (Community Image - anchored in center) */}
            <div
              style={{
                left: '39.4366%',
                top: '25.0513%',
                width: '21.1268%',
                height: '35.9343%',
              }}
              className="absolute rounded-[20px] overflow-hidden z-20 bg-[#115334]/10"
            >
              <img
                src={RESOURCES.communityMiddleImage}
                alt={t('about.alt.community')}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
            </div>

            {/* Right Image (Community Image - expands from middle image to top-right) */}
            <motion.div
              style={{
                left: rightImgLeft,
                top: rightImgTop,
                width: rightImgWidth,
                height: rightImgHeight,
              }}
              className="absolute rounded-[20px] overflow-hidden z-10 bg-[#115334]/10"
            >
              <img
                src={RESOURCES.communityRightImage}
                alt={t('about.alt.meals')}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
            </motion.div>

            {/* Impact Statistics (Bottom-Right: width 860/1420 = 60.5634%, right: 0, bottom: 0) */}
            <motion.div
              style={{
                width: '60.5634%',
                x: statsX,
                opacity: statsOpacity,
              }}
              className="absolute right-0 bottom-0 flex flex-row justify-between items-center gap-[24px] lg:gap-[clamp(16px,1.5vw,28px)]"
            >
              {IMPACT_STAT_IDS.map((statId) => (
                <AnimatedStatistic
                  key={statId}
                  amount={
                    statId === 'stat-missions'
                      ? '5'
                      : statId === 'stat-creation'
                        ? '2025'
                        : '2'
                  }
                  label={t('about.stat.' + statId + '.label')}
                />
              ))}
            </motion.div>
          </div>

          {/* ---------- TABLET & MOBILE RESPONSIVE LAYOUT (< lg) ---------- */}
          <div className="flex lg:hidden flex-col gap-10 w-full">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 items-center">
              <motion.div
                initial={{ opacity: 0, y: 28 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: false, amount: 0.25 }}
                transition={{ duration: 0.75, ease: AWWWARDS_EASE }}
                className="w-full aspect-[4/3] sm:aspect-[460/520] rounded-[20px] overflow-hidden bg-[#115334]/10"
              >
                <img
                  src={RESOURCES.volunteerLeftImage}
                  alt={t('about.alt.volunteer')}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 28 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: false, amount: 0.25 }}
                transition={{
                  duration: 0.75,
                  delay: 0.1,
                  ease: AWWWARDS_EASE,
                }}
                className="w-full aspect-[4/3] sm:aspect-[300/350] rounded-[20px] overflow-hidden bg-[#115334]/10"
              >
                <img
                  src={RESOURCES.communityMiddleImage}
                  alt={t('about.alt.community')}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 28 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: false, amount: 0.25 }}
                transition={{
                  duration: 0.75,
                  delay: 0.2,
                  ease: AWWWARDS_EASE,
                }}
                className="w-full aspect-[4/3] sm:aspect-[460/520] rounded-[20px] overflow-hidden bg-[#115334]/10"
              >
                <img
                  src={RESOURCES.communityRightImage}
                  alt={t('about.alt.meals')}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </motion.div>
            </div>

            {/* Responsive Impact Statistics */}
            <motion.div
              initial={{ opacity: 0, x: 60 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: false, amount: 0.3 }}
              transition={{ duration: 0.85, ease: AWWWARDS_EASE }}
              className="grid grid-cols-1 sm:grid-cols-3 gap-8 pt-4 w-full"
            >
              {IMPACT_STAT_IDS.map((statId) => (
                <AnimatedStatistic
                  key={statId}
                  amount={
                    statId === 'stat-missions'
                      ? '5'
                      : statId === 'stat-creation'
                        ? '2025'
                        : '2'
                  }
                  label={t('about.stat.' + statId + '.label')}
                />
              ))}
            </motion.div>
          </div>
        </div>
      </section>
    </>
  );
}
