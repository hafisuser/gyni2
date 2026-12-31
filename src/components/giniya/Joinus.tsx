import React, { useRef, useState } from 'react';
import { motion, useAnimationFrame, useInView } from 'framer-motion';
import { useLanguage } from '@/i18n/LanguageContext';

/**
 * Self-contained resources (Fonts, Colors, Free Image Links, and Wave Gallery Data)
 * All resources are stored inside Joinus.tsx so the component works standalone on any platform.
 * Palette (aligned with the site design): darkGreen #115334, lightBg #F9F4EC, sectionBg #FDFBF2
 */
const RESOURCES = {
  googleFontsUrl:
    'https://fonts.googleapis.com/css2?family=Averia+Serif+Libre:ital,wght@0,400;0,700;1,400;1,700&family=Instrument+Sans:ital,wght@0,400..700;1,400..700&display=swap',
};

interface GalleryImageSource {
  url: string;
  alt: string;
}

const TOP_GALLERY_IMAGES: GalleryImageSource[] = [
  {
    url: 'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?auto=format&fit=crop&w=400&q=80',
    alt: 'Smiling child in community',
  },
  {
    url: 'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=400&q=80',
    alt: 'Hands holding young green plant sprout',
  },
  {
    url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    alt: 'Smiling young woman in red headscarf',
  },
  {
    url: 'https://images.unsplash.com/photo-1541544741938-0af808871cc0?auto=format&fit=crop&w=400&q=80',
    alt: 'Child drinking clean water',
  },
  {
    url: 'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=400&q=80',
    alt: 'Happy smiling child portrait',
  },
  {
    url: 'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=400&q=80',
    alt: 'Volunteers distributing relief supplies',
  },
  {
    url: 'https://images.unsplash.com/photo-1509099836639-18ba1795216d?auto=format&fit=crop&w=400&q=80',
    alt: 'Group of joyful community children',
  },
  {
    url: 'https://images.unsplash.com/photo-1516627145497-ae6968895b74?auto=format&fit=crop&w=400&q=80',
    alt: 'Smiling girl portrait in village',
  },
  {
    url: 'https://images.unsplash.com/photo-1502086223501-7ea6ecd79368?auto=format&fit=crop&w=400&q=80',
    alt: 'Young child playing outdoors',
  },
  {
    url: 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=400&q=80',
    alt: 'Smiling boy in winter hat',
  },
  {
    url: 'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=400&q=80',
    alt: 'Student smiling with books',
  },
  {
    url: 'https://images.unsplash.com/photo-1582213782179-e0d53f98f2ca?auto=format&fit=crop&w=400&q=80',
    alt: 'Hands joined in solidarity and care',
  },
  {
    url: 'https://images.unsplash.com/photo-1531983412531-1f49a365ffed?auto=format&fit=crop&w=400&q=80',
    alt: 'Bright smiling child in yellow shirt',
  },
  {
    url: 'https://images.unsplash.com/photo-1469571486292-0ba58a3f068b?auto=format&fit=crop&w=400&q=80',
    alt: 'Volunteer assisting local resident',
  },
  {
    url: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80',
    alt: 'Warm portrait of community leader',
  },
  {
    url: 'https://images.unsplash.com/photo-1497486751825-1233686d5d80?auto=format&fit=crop&w=400&q=80',
    alt: 'Children learning together at school',
  },
];

const BOTTOM_GALLERY_IMAGES: GalleryImageSource[] = [
  {
    url: 'https://images.unsplash.com/photo-1559027615-cd4628902d4a?auto=format&fit=crop&w=400&q=80',
    alt: 'Volunteer working in the field',
  },
  {
    url: 'https://images.unsplash.com/photo-1509099836639-18ba1795216d?auto=format&fit=crop&w=400&q=80',
    alt: 'Two smiling children embracing',
  },
  {
    url: 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=400&q=80',
    alt: 'Child smiling warmly in knit cap',
  },
  {
    url: 'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?auto=format&fit=crop&w=400&q=80',
    alt: 'Young boy smiling outdoors',
  },
  {
    url: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=400&q=80',
    alt: 'Community hands stacked together in unity',
  },
  {
    url: 'https://images.unsplash.com/photo-1541544741938-0af808871cc0?auto=format&fit=crop&w=400&q=80',
    alt: 'Child with clean water vessel',
  },
  {
    url: 'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=400&q=80',
    alt: 'Joyful child portrait',
  },
  {
    url: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=400&q=80',
    alt: 'Green rural community landscape',
  },
  {
    url: 'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=400&q=80',
    alt: 'Volunteer sharing a smile with a child',
  },
  {
    url: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=400&q=80',
    alt: 'Child writing in classroom notebook',
  },
  {
    url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    alt: 'Smiling girl in red scarf',
  },
  {
    url: 'https://images.unsplash.com/photo-1511632765486-a01980e01a18?auto=format&fit=crop&w=400&q=80',
    alt: 'Friends standing together at sunset',
  },
  {
    url: 'https://images.unsplash.com/photo-1491438590914-bc09fcaaf77a?auto=format&fit=crop&w=400&q=80',
    alt: 'Children with arms around each other',
  },
  {
    url: 'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=400&q=80',
    alt: 'Hands nurturing new green plant',
  },
  {
    url: 'https://images.unsplash.com/photo-1531983412531-1f49a365ffed?auto=format&fit=crop&w=400&q=80',
    alt: 'Happy boy smiling brightly',
  },
  {
    url: 'https://images.unsplash.com/photo-1469571486292-0ba58a3f068b?auto=format&fit=crop&w=400&q=80',
    alt: 'Community relief camp and support',
  },
];

/**
 * Standing-Wave Image Gallery Row (matching Footer.tsx wave physics and speed):
 * - The wave curve stays fixed in place across the screen while each image glides along the curve.
 * - Top row moves Left-to-Right ('ltr') at 0.022 px/ms.
 * - Bottom row moves Right-to-Left ('rtl') at 0.022 px/ms.
 */
function StandingWaveRow({
  images,
  direction,
  variant,
}: {
  images: GalleryImageSource[];
  direction: 'ltr' | 'rtl';
  variant: 'top' | 'bottom';
}) {
  // 32 cards (2x16) so the total track width is 32 * 102px = 3264px, covering all screen widths
  const items = [...images, ...images];
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  const CARD_STEP = 102; // 92px card width + 10px horizontal gap
  const WAVELENGTH = 8 * CARD_STEP; // 816px per full 8-card wave cycle
  const TOTAL_TRACK_WIDTH = items.length * CARD_STEP; // 3264px
  const SPEED_PX_PER_MS = 0.022; // Exact same speed (22px/sec) as Footer.tsx

  const getWaveY = (xPos: number) => {
    if (variant === 'top') {
      // Top row wave curve: peaks at Card 4 (x ≈ 306px) & Card 12 (x ≈ 1122px), trough at Card 8 (x ≈ 714px)
      return 59 + 59 * Math.cos((2 * Math.PI * (xPos + CARD_STEP)) / WAVELENGTH);
    }
    // Bottom row wave curve: identical to Footer.tsx
    return 58 + 58 * Math.sin((2 * Math.PI * xPos) / WAVELENGTH);
  };

  useAnimationFrame((time) => {
    const distance = time * SPEED_PX_PER_MS;

    for (let i = 0; i < items.length; i++) {
      const el = cardRefs.current[i];
      if (!el) continue;

      const rawX =
        direction === 'ltr'
          ? i * CARD_STEP + distance
          : i * CARD_STEP - distance;

      const wrappedX =
        (((rawX % TOTAL_TRACK_WIDTH) + TOTAL_TRACK_WIDTH) % TOTAL_TRACK_WIDTH) -
        CARD_STEP;

      const y = getWaveY(wrappedX);
      el.style.transform = `translate3d(${wrappedX.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    }
  });

  return (
    <div
      className={`relative w-full ${
        variant === 'top'
          ? 'h-[168px] sm:h-[210px] lg:h-[235px]'
          : 'h-[160px] sm:h-[200px] lg:h-[222px]'
      } overflow-hidden pointer-events-none`}
    >
      <div
        className={`relative w-full h-full scale-[0.82] sm:scale-90 lg:scale-100 ${
          variant === 'top' ? 'origin-top-left' : 'origin-bottom-left'
        }`}
      >
        {items.map((item, idx) => {
          const initialX = idx * CARD_STEP - CARD_STEP;
          const initialY = getWaveY(initialX);

          return (
            <div
              key={`${variant}-wave-${idx}`}
              ref={(el) => {
                cardRefs.current[idx] = el;
              }}
              style={{
                transform: `translate3d(${initialX}px, ${initialY}px, 0)`,
                willChange: 'transform',
              }}
              className="absolute left-0 top-0 w-[92px] h-[104px] rounded-[12px] overflow-hidden shadow-[0_4px_14px_rgba(17,83,52,0.08)] bg-[#115334]/10"
            >
              <img
                src={item.url}
                alt={item.alt}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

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

export default function Joinus() {
  const { t } = useLanguage();
  const centerContentRef = useRef<HTMLDivElement>(null);
  const [volunteerHoverTick, setVolunteerHoverTick] = useState(0);
  // Reversible viewport detection: animates in from bottom when section opens, returns back when scrolling away
  const isInView = useInView(centerContentRef, {
    once: false,
    amount: 0.25,
  });

  return (
    <>
      {/* Self-contained Google Fonts link so Joinus.tsx never loses typography on any platform */}
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link
        rel="preconnect"
        href="https://fonts.gstatic.com"
        crossOrigin="anonymous"
      />
      <link href={RESOURCES.googleFontsUrl} rel="stylesheet" />

      <section
        id="join-us"
        className="relative z-30 w-full min-h-0 sm:min-h-[760px] lg:min-h-[974px] bg-[#FDFBF2] overflow-hidden select-none flex flex-col items-center justify-between pt-[36px] sm:pt-[48px] pb-[28px] sm:pb-[32px] gap-[32px] sm:gap-[40px] lg:gap-[48px]"
        style={{ fontFamily: "'Instrument Sans', sans-serif" }}
      >
        {/* ==================== IMAGE GALLERY (TOP ROW: SLOW LEFT-TO-RIGHT STANDING WAVE) ==================== */}
        <StandingWaveRow
          images={TOP_GALLERY_IMAGES}
          direction="ltr"
          variant="top"
        />

        {/* ==================== GALLERY INTRODUCTION (CENTER CONTENT) ==================== */}
        <div
          ref={centerContentRef}
          className="relative z-10 flex flex-col items-center px-5 sm:px-8 gap-[36px] lg:gap-[48px] w-full max-w-[957px]"
        >
          {/* Section Header */}
          <div className="flex flex-col items-center gap-[20px] lg:gap-[24px] w-full">
            {/* Campaign Label ("Our Impact Gallery") */}
            <motion.div
              initial={{ opacity: 0, y: 36, filter: 'blur(6px)' }}
              animate={
                isInView
                  ? { opacity: 1, y: 0, filter: 'blur(0px)' }
                  : { opacity: 0, y: 36, filter: 'blur(6px)' }
              }
              transition={{
                duration: 0.65,
                delay: 0.04,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="box-border flex flex-row items-center justify-center py-[4px] pr-[14px] pl-[10px] gap-[10px] w-[196px] h-[31px] bg-[#115334]/[0.04] border border-[#115334]/[0.04] rounded-[6px]"
            >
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
                {t('joinus.label')}
              </span>
            </motion.div>

            {/* Gallery Copy (Main Heading + Subheading) */}
            <div className="flex flex-col items-center gap-[12px] lg:gap-[8px] w-full">
              <h2
                className="w-full max-w-[957px] text-[36px] sm:text-[48px] md:text-[54px] lg:text-[64px] leading-[0.95] lg:leading-[0.9] font-bold text-center text-[#115334]"
                style={{ fontFamily: "'Averia Serif Libre', serif" }}
              >
                <WaveLetterText
                  lines={[t('joinus.headline.1'), t('joinus.headline.2')]}
                  baseDelay={0.08}
                  charStagger={0.022}
                />
              </h2>

              <motion.p
                initial={{ opacity: 0, y: 40, filter: 'blur(6px)' }}
                animate={
                  isInView
                    ? { opacity: 1, y: 0, filter: 'blur(0px)' }
                    : { opacity: 0, y: 40, filter: 'blur(6px)' }
                }
                transition={{
                  duration: 0.75,
                  delay: 0.22,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="w-full max-w-[798px] text-[16px] sm:text-[18px] lg:text-[22px] leading-[1.4] tracking-[-0.03em] font-normal text-center text-[#115334]/80"
                style={{ fontFamily: "'Instrument Sans', sans-serif" }}
              >
                {t<string>('joinus.subtitle.1')}
                <br className="hidden sm:inline" />
                {t<string>('joinus.subtitle.2')}
              </motion.p>
            </div>
          </div>

          {/* Donate / Volunteer Action Button ("Join as a Volunteer") */}
          <motion.div
            initial={{ opacity: 0, y: 36, filter: 'blur(6px)' }}
            animate={
              isInView
                ? { opacity: 1, y: 0, filter: 'blur(0px)' }
                : { opacity: 0, y: 36, filter: 'blur(6px)' }
            }
            transition={{
              duration: 0.75,
              delay: 0.32,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <a
              href="/connexion"
              onMouseEnter={() => setVolunteerHoverTick((t) => t + 1)}
              className="group flex flex-row justify-center items-center py-[4px] pr-[4px] pl-[16px] gap-[14px] w-[264px] h-[52px] bg-[#115334] rounded-[12px] transition-all duration-300 hover:bg-[#0d4326] hover:shadow-lg active:scale-[0.98]"
            >
              <span
                className="relative overflow-hidden py-0.5 w-[178px] text-[22px] leading-[1] tracking-[-0.03em] font-normal text-[#F9F4EC] whitespace-nowrap text-center flex items-center justify-center"
                style={{ fontFamily: "'Averia Serif Libre', serif" }}
              >
                <motion.span
                  key={volunteerHoverTick}
                  initial={
                    volunteerHoverTick > 0
                      ? { y: '-105%', opacity: 0.3 }
                      : false
                  }
                  animate={{ y: '0%', opacity: 1 }}
                  transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                  className="inline-block will-change-transform"
                >
                  {t('joinus.cta')}
                </motion.span>
                {volunteerHoverTick > 0 && (
                  <motion.span
                    key={`out-${volunteerHoverTick}`}
                    initial={{ y: '0%', opacity: 1 }}
                    animate={{ y: '105%', opacity: 0 }}
                    transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 inline-flex items-center justify-center py-0.5 will-change-transform"
                  >
                    {t('joinus.cta')}
                  </motion.span>
                )}
              </span>

              <span className="relative overflow-hidden flex flex-row items-center justify-center px-[16px] py-[12px] w-[52px] h-[44px] bg-[#F9F4EC] rounded-[12px] shrink-0">
                <motion.svg
                  key={volunteerHoverTick}
                  initial={
                    volunteerHoverTick > 0
                      ? { x: '-115%', opacity: 0.3 }
                      : false
                  }
                  animate={{ x: '0%', opacity: 1 }}
                  transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                  width="20"
                  height="20"
                  viewBox="0 0 20 20"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-[20px] h-[20px] shrink-0 will-change-transform"
                >
                  <path
                    d="M4.167 10H15.833M15.833 10L10.833 5M15.833 10L10.833 15"
                    stroke="#115334"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </motion.svg>
                {volunteerHoverTick > 0 && (
                  <motion.svg
                    key={`out-icon-${volunteerHoverTick}`}
                    initial={{ x: '0%', opacity: 1 }}
                    animate={{ x: '115%', opacity: 0 }}
                    transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                    aria-hidden="true"
                    width="20"
                    height="20"
                    viewBox="0 0 20 20"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className="pointer-events-none absolute w-[20px] h-[20px] shrink-0 will-change-transform"
                  >
                    <path
                      d="M4.167 10H15.833M15.833 10L10.833 5M15.833 10L10.833 15"
                      stroke="#115334"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </motion.svg>
                )}
              </span>
            </a>
          </motion.div>
        </div>

        {/* ==================== IMAGE GALLERY (BOTTOM ROW: SLOW RIGHT-TO-LEFT STANDING WAVE) ==================== */}
        <StandingWaveRow
          images={BOTTOM_GALLERY_IMAGES}
          direction="rtl"
          variant="bottom"
        />
      </section>
    </>
  );
}
