import React, { useRef, useState } from 'react';
import { motion, AnimatePresence, useInView } from 'framer-motion';
import { useLanguage } from '@/i18n/LanguageContext';

/**
 * Self-contained resources (Fonts, Colors, Free Image Links, and Testimonial Data)
 * All resources are kept inside Testimonials.tsx so the component works standalone on any platform.
 */
const RESOURCES = {
  googleFontsUrl:
    'https://fonts.googleapis.com/css2?family=Averia+Serif+Libre:ital,wght@0,400;0,700;1,400;1,700&family=Instrument+Sans:ital,wght@0,400..700;1,400..700&display=swap',
  allAvatars: [
    'https://cdn.jiro.build/Jahid/Extra/Img/avater%2001.png',
    'https://cdn.jiro.build/Jahid/Extra/Img/avater%2002.png',
    'https://cdn.jiro.build/Jahid/Extra/Img/avater%2003.png',
    'https://cdn.jiro.build/Jahid/Extra/Img/avater%2004.png',
    'https://cdn.jiro.build/Jahid/Extra/Img/avater%2005.png',
    'https://cdn.jiro.build/Jahid/Extra/Img/avater%2006.png',
    'https://cdn.jiro.build/Jahid/Extra/Img/avater%2007.png',
    'https://cdn.jiro.build/Jahid/Extra/Img/avater%2008.png',
    'https://cdn.jiro.build/Jahid/Extra/Img/avater%2009.png',
    'https://cdn.jiro.build/Jahid/Extra/Img/avater%2010.png',
    'https://cdn.jiro.build/Jahid/Extra/Img/avater%2011.png',
    'https://cdn.jiro.build/Jahid/Extra/Img/avater%2012.png',
  ],
  donorAvatars: [
    'https://cdn.jiro.build/Jahid/Extra/Img/avater%2005.png',
    'https://cdn.jiro.build/Jahid/Extra/Img/avater%2006.png',
    'https://cdn.jiro.build/Jahid/Extra/Img/avater%2007.png',
    'https://cdn.jiro.build/Jahid/Extra/Img/avater%2008.png',
  ],
};

interface TestimonialItem {
  id: string;
  name: string;
  role: string;
  quote: string;
  image: string;
}

/**
 * 9 Testimonials arranged so that when index 0 (Rafiq Ahmed) is in the center slot (offset 0):
 * - Offset -2: Marcus Vance (Donor) - cropped on left edge of 1600px screen
 * - Offset -1: Michal Carter (Donor) - immediate left of active card
 * - Offset 0:  Rafiq Ahmed (Beneficiary) - center active featured card
 * - Offset +1: Daniel Okoye (Student) - immediate right of active card
 * - Offset +2: James Miller (Donor) - cropped on right edge of 1600px screen
 * Plus outer slots (-4, -3, +3, +4) so any screen width or carousel shift always shows cropped edge cards.
 */
const TESTIMONIALS_DATA: TestimonialItem[] = [
  {
    id: 'testimonial-rafiq',
    name: '',
    role: '',
    quote: '',
    image: 'https://cdn.jiro.build/Jahid/Extra/Img/avater%2001.png',
  },
  {
    id: 'testimonial-daniel',
    name: '',
    role: '',
    quote: '',
    image: 'https://cdn.jiro.build/Jahid/Extra/Img/avater%2002.png',
  },
  {
    id: 'testimonial-james',
    name: '',
    role: '',
    quote: '',
    image: 'https://cdn.jiro.build/Jahid/Extra/Img/avater%2003.png',
  },
  {
    id: 'testimonial-samuel',
    name: '',
    role: '',
    quote: '',
    image: 'https://cdn.jiro.build/Jahid/Extra/Img/avater%2004.png',
  },
  {
    id: 'testimonial-tariq',
    name: '',
    role: '',
    quote: '',
    image: 'https://cdn.jiro.build/Jahid/Extra/Img/avater%2009.png',
  },
  {
    id: 'testimonial-elena',
    name: '',
    role: '',
    quote: '',
    image: 'https://cdn.jiro.build/Jahid/Extra/Img/avater%2010.png',
  },
  {
    id: 'testimonial-david',
    name: '',
    role: '',
    quote: '',
    image: 'https://cdn.jiro.build/Jahid/Extra/Img/avater%2011.png',
  },
  {
    id: 'testimonial-marcus',
    name: '',
    role: '',
    quote: '',
    image: 'https://cdn.jiro.build/Jahid/Extra/Img/avater%2012.png',
  },
  {
    id: 'testimonial-michal',
    name: '',
    role: '',
    quote: '',
    image: 'https://cdn.jiro.build/Jahid/Extra/Img/avater%2005.png',
  },
];

/**
 * Left-to-right letter-by-letter opacity + wave animation component.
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
 * Exact Figma slot geometry for inactive cards so every card has its own distinct portrait height
 * and bottom alignment at y = 499px (total card bottom at y = 539px).
 */
function getInactiveSlotGeometry(slotOffset: number): {
  top: number;
  portraitHeight: number;
} {
  switch (slotOffset) {
    case -4:
      return { top: 199, portraitHeight: 300 };
    case -3:
      return { top: 269, portraitHeight: 230 };
    case -2:
      return { top: 149, portraitHeight: 350 };
    case -1:
      return { top: 239, portraitHeight: 260 };
    case 0:
      // Used when the center card is temporarily inactive because another card is hovered
      return { top: 199, portraitHeight: 300 };
    case 1:
      return { top: 199, portraitHeight: 300 };
    case 2:
      return { top: 269, portraitHeight: 230 };
    case 3:
      return { top: 239, portraitHeight: 260 };
    case 4:
      return { top: 149, portraitHeight: 350 };
    default:
      return { top: 239, portraitHeight: 260 };
  }
}

const VISIBLE_SLOT_OFFSETS = [-4, -3, -2, -1, 0, 1, 2, 3, 4];

/**
 * Left-to-right letter-by-letter opacity reveal for the active testimonial quote text.
 * Keeps words intact so words never break across lines.
 */
function QuoteLetterReveal({
  text,
  isTriggered,
  baseDelay = 0.04,
  charSpeed = 0.012,
}: {
  text: string;
  isTriggered: boolean;
  baseDelay?: number;
  charSpeed?: number;
}) {
  const words = text.split(' ');
  let charIndex = 0;

  return (
    <span className="inline">
      {words.map((word, wordIdx) => {
        const chars = word.split('');
        const wordEl = (
          <span key={wordIdx} className="inline-block whitespace-nowrap">
            {chars.map((char, cIdx) => {
              const idx = charIndex++;
              return (
                <motion.span
                  key={cIdx}
                  initial={{ opacity: 0, y: 4 }}
                  animate={
                    isTriggered
                      ? { opacity: 1, y: 0 }
                      : { opacity: 0, y: 4 }
                  }
                  transition={{
                    duration: 0.28,
                    delay: isTriggered ? baseDelay + idx * charSpeed : 0,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="inline-block"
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
    </span>
  );
}

export default function Testimonials() {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const isInView = useInView(sectionRef, { once: false, amount: 0.2 });

  // Récupère les témoignages traduits (noms, rôles, citations) via i18n
  const testimonials: TestimonialItem[] = TESTIMONIALS_DATA.map((item, idx) => ({
    ...item,
    name: t(`testimonials.item.${idx + 1}.name`),
    role: t(`testimonials.item.${idx + 1}.role`),
    quote: t(`testimonials.item.${idx + 1}.quote`),
  }));

  // Unbounded step counter so clicking Right (+1) slides cards left and clicking Left (-1) smoothly returns them back to the right
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [slideDirection, setSlideDirection] = useState<1 | -1>(1);

  // Track hovered virtual slot so hovering any card makes ONLY that card active (and center card inactive)
  const [hoveredSlot, setHoveredSlot] = useState<number | null>(null);

  const totalItems = testimonials.length;
  const centerIndex = ((stepIndex % totalItems) + totalItems) % totalItems;
  const centerCard = testimonials[centerIndex];
  const activeVirtualSlot = hoveredSlot ?? stepIndex;

  const handlePrev = () => {
    setHoveredSlot(null);
    setSlideDirection(-1);
    setStepIndex((prev) => prev - 1);
  };

  const handleNext = () => {
    setHoveredSlot(null);
    setSlideDirection(1);
    setStepIndex((prev) => prev + 1);
  };

  return (
    <>
      {/* Self-contained Google Fonts link so this section works standalone on any platform */}
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link
        rel="preconnect"
        href="https://fonts.gstatic.com"
        crossOrigin="anonymous"
      />
      <link href={RESOURCES.googleFontsUrl} rel="stylesheet" />

      <section
        id="testimonials"
        ref={sectionRef}
        className="relative z-30 w-full min-h-0 lg:min-h-[1160px] bg-[#FDFBF2] overflow-hidden select-none flex flex-col items-center px-5 sm:px-8 md:px-12 lg:px-[90px] py-16 md:py-20 lg:py-[96px] gap-12 lg:gap-[72px]"
        style={{ fontFamily: "'Instrument Sans', sans-serif" }}
      >
        {/* ==================== HEADER (TOP ROW) ==================== */}
        <div className="w-full flex flex-col lg:flex-row justify-between items-start lg:items-center gap-8 lg:gap-[96px]">
          {/* Left: Title with Heading Row */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-start gap-[24px] w-full lg:max-w-[944px] flex-1"
          >
            {/* Campaign Label */}
            <div className="box-border flex flex-row items-center py-[4px] pr-[14px] pl-[10px] gap-[10px] w-[151px] h-[31px] bg-[#115334]/[0.04] border border-[#115334]/[0.04] rounded-[6px]">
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
                {t('testimonials.label')}
              </span>
            </div>

            {/* Section Description (Main Heading) */}
            <h2
              className="text-[40px] sm:text-[52px] lg:text-[clamp(48px,4vw,64px)] leading-[0.9] font-bold text-[#115334]"
              style={{ fontFamily: "'Averia Serif Libre', serif" }}
            >
              <WaveLetterText
                lines={[t('testimonials.headline.1'), t('testimonials.headline.2')]}
                baseDelay={0.05}
                charStagger={0.026}
              />
            </h2>
          </motion.div>

          {/* Right: Subheading with Avatars & Ratings Row */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
            transition={{
              duration: 0.7,
              delay: 0.1,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="flex flex-col items-start gap-[24px] w-full sm:w-[380px] shrink-0"
          >
            {/* Support Statement */}
            <p
              className="w-full sm:w-[380px] text-[16px] leading-[1.4] tracking-[-0.03em] font-normal text-[#115334]/80"
              style={{ fontFamily: "'Instrument Sans', sans-serif" }}
            >
              {t('testimonials.support')}
            </p>

            {/* Donor Trust */}
            <div className="flex flex-row flex-wrap sm:flex-nowrap items-center gap-4 sm:gap-[20px] w-full sm:w-[380px] min-h-[40px]">
              {/* Donor Avatars (4 overlapping 40x40 circles) */}
              <div className="flex flex-row items-center w-[124px] h-[40px] shrink-0">
                {RESOURCES.donorAvatars.map((avatarUrl, idx) => (
                  <div
                    key={idx}
                    className={`relative w-[40px] h-[40px] rounded-full overflow-hidden border border-[#F9F4EC] shrink-0 ${
                      idx > 0 ? '-ml-[12px]' : ''
                    }`}
                    style={{ zIndex: idx + 1 }}
                  >
                    <img
                      src={avatarUrl}
                      alt={`${t('testimonials.donorAlt')} ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>

              {/* Donor Rating */}
              <div className="flex flex-col justify-between items-start h-[40px]">
                {/* 5 Dark Green Stars */}
                <div className="flex flex-row items-center gap-[4px] h-[14px]">
                  {Array.from({ length: 5 }).map((_, starIdx) => (
                    <svg
                      key={starIdx}
                      width="15"
                      height="14"
                      viewBox="0 0 15 14"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      className="w-[14.56px] h-[14px] shrink-0"
                    >
                      <path
                        d="M7.28 0.08L9.53 4.63L14.55 5.36L10.91 8.9L11.77 13.9L7.28 11.54L2.79 13.9L3.65 8.9L0.01 5.36L5.03 4.63L7.28 0.08Z"
                        fill="#115334"
                      />
                    </svg>
                  ))}
                </div>

                {/* Donor Count */}
                <span
                  className="text-[14px] leading-[1.4] tracking-[-0.03em] font-normal text-[#115334]/80 whitespace-nowrap"
                  style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                >
                  {t('testimonials.trusted')}
                </span>
              </div>
            </div>
          </motion.div>
        </div>

        {/* ==================== TESTIMONIALS CAROUSEL SECTION ==================== */}
        <div className="w-full flex flex-col items-center gap-10 lg:gap-[48px]">
          {/* Desktop & Tablet Multi-Card Carousel (md+):
              - Centered 9-slot track with 24px gap so edge cards crop naturally off left & right sides of the screen.
              - At any time, ONLY 1 card is active (460px x 633px, portrait 470px expanding middle-to-top and middle-to-bottom, with quote & divider).
              - All other cards take their default 340px width and distinct slot portrait heights (230px, 260px, 300px, 350px). */}
          <div
            className="hidden md:flex relative w-full md:h-[525px] lg:h-[633px] justify-center items-start overflow-visible"
            onMouseLeave={() => setHoveredSlot(null)}
          >
            <div className="flex flex-row items-start justify-center gap-[24px] h-[633px] shrink-0 md:scale-[0.82] lg:scale-100 origin-top transition-transform duration-300">
              {VISIBLE_SLOT_OFFSETS.map((slotOffset) => {
                const virtualSlot = stepIndex + slotOffset;
                const itemIndex =
                  ((virtualSlot % totalItems) + totalItems) % totalItems;
                const item = testimonials[itemIndex];
                const isActive = virtualSlot === activeVirtualSlot;
                const inactiveGeo = getInactiveSlotGeometry(slotOffset);

                const targetWidth = isActive ? 460 : 340;
                const targetTop = isActive ? 0 : inactiveGeo.top;
                const targetPortraitHeight = isActive
                  ? 470
                  : inactiveGeo.portraitHeight;

                // Stagger delay based on distance from center for initial viewport load
                const loadDelay = Math.abs(slotOffset) * 0.045;

                return (
                  <motion.div
                    key={virtualSlot}
                    layout="position"
                    onMouseEnter={() => {
                      if (hoveredSlot !== virtualSlot) {
                        setHoveredSlot(virtualSlot);
                      }
                    }}
                    onClick={() => {
                      if (slotOffset !== 0) {
                        setHoveredSlot(null);
                        setSlideDirection(slotOffset > 0 ? 1 : -1);
                        setStepIndex((prev) => prev + slotOffset);
                      }
                    }}
                    initial={false}
                    animate={{
                      width: targetWidth,
                      marginTop: targetTop,
                      opacity: Math.abs(slotOffset) >= 4 ? 0.85 : 1,
                    }}
                    transition={{
                      type: 'spring',
                      stiffness: 112,
                      damping: 24,
                      mass: 1,
                    }}
                    className="relative flex flex-col items-center shrink-0 cursor-pointer group"
                    style={{
                      gap: isActive ? 24 : 16,
                    }}
                  >
                    {/* Portrait Outer Frame (Softly expands upward & downward from middle when active) */}
                    <motion.div
                      initial={false}
                      animate={{
                        height: targetPortraitHeight,
                      }}
                      transition={{
                        type: 'spring',
                        stiffness: 112,
                        damping: 24,
                        mass: 1,
                      }}
                      className="relative w-full rounded-[16px] overflow-hidden"
                    >
                      {/* Soft & Smooth Middle-to-Top and Middle-to-Bottom Image Reveal Container */}
                      <motion.div
                        initial={{
                          clipPath: 'inset(42% 0% 42% 0% round 16px)',
                          scale: 1.05,
                        }}
                        animate={
                          isInView
                            ? {
                                clipPath: 'inset(0% 0% 0% 0% round 16px)',
                                scale: isActive ? 1.015 : 1,
                              }
                            : {
                                clipPath: 'inset(42% 0% 42% 0% round 16px)',
                                scale: 1.05,
                              }
                        }
                        transition={{
                          clipPath: {
                            duration: 0.95,
                            delay: loadDelay,
                            ease: [0.16, 1, 0.3, 1],
                          },
                          scale: {
                            duration: 0.85,
                            ease: [0.16, 1, 0.3, 1],
                          },
                        }}
                        className="w-full h-full rounded-[16px] overflow-hidden bg-[#115334]/10"
                      >
                        <img
                          src={item.image}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                        />
                      </motion.div>
                    </motion.div>

                    {/* Card Copy & Attribution */}
                    <AnimatePresence mode="wait" initial={false}>
                      {isActive ? (
                        <motion.div
                          key={`active-copy-${virtualSlot}`}
                          initial={{ opacity: 0, y: 10 }}
                          animate={
                            isInView
                              ? { opacity: 1, y: 0 }
                              : { opacity: 0, y: 10 }
                          }
                          exit={{ opacity: 0, y: -6 }}
                          transition={{
                            duration: 0.45,
                            delay: 0.05,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                          className="w-full flex flex-col items-start gap-[24px]"
                        >
                          {/* Testimonial Quote (Left-to-right 1 letter by 1 letter opacity increase) */}
                          <p
                            className="w-full min-h-[78px] text-[22px] leading-[1.2] tracking-[-0.03em] font-normal text-[#115334]"
                            style={{
                              fontFamily: "'Averia Serif Libre', serif",
                            }}
                          >
                            <QuoteLetterReveal
                              text={item.quote}
                              isTriggered={isInView && isActive}
                              baseDelay={0.04}
                              charSpeed={0.011}
                            />
                          </p>

                          {/* Testimonial Attribution (Divider + Name/Role Row) */}
                          <div className="w-full flex flex-col items-start gap-[12px] h-[37px]">
                            <div className="w-full h-[1px] bg-[#115334]/10" />
                            <div className="w-full flex flex-row justify-between items-end gap-[8px] h-[24px]">
                              <span
                                className="text-[20px] leading-[1.2] tracking-[-0.03em] font-normal text-[#115334] whitespace-nowrap"
                                style={{
                                  fontFamily: "'Averia Serif Libre', serif",
                                }}
                              >
                                {item.name}
                              </span>
                              <span
                                className="text-[16px] leading-[1.3] tracking-[-0.03em] font-normal text-right text-[#115334]/80 whitespace-nowrap"
                                style={{
                                  fontFamily: "'Instrument Sans', sans-serif",
                                }}
                              >
                                {item.role}
                              </span>
                            </div>
                          </div>
                        </motion.div>
                      ) : (
                        <motion.div
                          key={`inactive-copy-${virtualSlot}`}
                          initial={{ opacity: 0 }}
                          animate={
                            isInView ? { opacity: 1 } : { opacity: 0 }
                          }
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.35 }}
                          className="w-full flex flex-row justify-between items-end gap-[8px] h-[24px]"
                        >
                          <span
                            className="text-[20px] leading-[1.2] tracking-[-0.03em] font-normal text-[#115334] whitespace-nowrap"
                            style={{
                              fontFamily: "'Averia Serif Libre', serif",
                            }}
                          >
                            {item.name}
                          </span>
                          <span
                            className="text-[16px] leading-[1.3] tracking-[-0.03em] font-normal text-right text-[#115334]/80 whitespace-nowrap"
                            style={{
                              fontFamily: "'Instrument Sans', sans-serif",
                            }}
                          >
                            {item.role}
                          </span>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Mobile Responsive Carousel (< md):
              Shows the active featured card with directional slide (Right button -> slides left, Left button -> returns right) and letter-by-letter quote reveal */}
          <div className="flex md:hidden flex-col items-center w-full">
            <AnimatePresence mode="wait" custom={slideDirection}>
              <motion.div
                key={stepIndex}
                initial={{ opacity: 0, x: slideDirection * 36 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: slideDirection * -36 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className="w-full max-w-[460px] flex flex-col items-start gap-[20px]"
              >
                <motion.div
                  initial={{
                    clipPath: 'inset(40% 0% 40% 0% round 16px)',
                    scale: 1.05,
                  }}
                  animate={
                    isInView
                      ? {
                          clipPath: 'inset(0% 0% 0% 0% round 16px)',
                          scale: 1,
                        }
                      : {
                          clipPath: 'inset(40% 0% 40% 0% round 16px)',
                          scale: 1.05,
                        }
                  }
                  transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full h-[380px] sm:h-[430px] rounded-[16px] overflow-hidden bg-[#115334]/10"
                >
                  <img
                    src={centerCard.image}
                    alt={centerCard.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                </motion.div>

                <p
                  className="w-full text-[20px] sm:text-[22px] leading-[1.2] tracking-[-0.03em] font-normal text-[#115334]"
                  style={{ fontFamily: "'Averia Serif Libre', serif" }}
                >
                  <QuoteLetterReveal
                    text={centerCard.quote}
                    isTriggered={isInView}
                    baseDelay={0.04}
                    charSpeed={0.011}
                  />
                </p>

                <div className="w-full flex flex-col items-start gap-[12px]">
                  <div className="w-full h-[1px] bg-[#115334]/10" />
                  <div className="w-full flex flex-row justify-between items-end gap-[8px] h-[24px]">
                    <span
                      className="text-[20px] leading-[1.2] tracking-[-0.03em] font-normal text-[#115334]"
                      style={{ fontFamily: "'Averia Serif Libre', serif" }}
                    >
                      {centerCard.name}
                    </span>
                    <span
                      className="text-[16px] leading-[1.3] tracking-[-0.03em] font-normal text-right text-[#115334]/80"
                      style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                    >
                      {centerCard.role}
                    </span>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* ==================== CAROUSEL CONTROLS (PREV / NEXT ARROWS) ==================== */}
          <div className="flex flex-row items-center justify-center gap-[12px] w-[116px] h-[44px]">
            {/* Left Arrow Button (Previous) */}
            <button
              type="button"
              onClick={handlePrev}
              aria-label={t('testimonials.prev')}
              className="box-border flex flex-row items-center justify-center px-[16px] py-[12px] w-[52px] h-[44px] bg-[#F9F4EC] border border-[#115334]/20 rounded-[12px] cursor-pointer transition-all duration-200 hover:bg-[#115334]/10 active:scale-95"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-[20px] h-[20px] shrink-0"
              >
                <path
                  d="M15.833 10H4.167M4.167 10L9.167 5M4.167 10L9.167 15"
                  stroke="#115334"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            {/* Right Arrow Button (Next) */}
            <button
              type="button"
              onClick={handleNext}
              aria-label={t('testimonials.next')}
              className="flex flex-row items-center justify-center px-[16px] py-[12px] w-[52px] h-[44px] bg-[#115334] rounded-[12px] cursor-pointer transition-all duration-200 hover:bg-[#115334]/90 active:scale-95"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-[20px] h-[20px] shrink-0"
              >
                <path
                  d="M4.167 10H15.833M15.833 10L10.833 5M15.833 10L10.833 15"
                  stroke="#F9F4EC"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
