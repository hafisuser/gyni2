import React, { useRef, useState } from 'react';
import { motion, useInView } from 'framer-motion';
import SupportRequestModal from '@/components/SupportRequestModal';
import { useLanguage } from '@/i18n/LanguageContext';

/**
 * Self-contained resources (Fonts, Free Image Links, and CTA Cards Data)
 * All resources are stored inside CTA.tsx so the component works standalone on any platform.
 * Palette (aligned with the site design): darkGreen #115334, lightBg #F9F4EC, sectionHeaderBg #FDFBF2
 */
const RESOURCES = {
  googleFontsUrl:
    'https://fonts.googleapis.com/css2?family=Averia+Serif+Libre:ital,wght@0,400;0,700;1,400;1,700&family=Instrument+Sans:ital,wght@0,400..700;1,400..700&display=swap',
  // Background video for CTA cards section
  ctaBackgroundVideo:
    'https://cdn.jiro.build/Giniya/All%20Images/giniya%20cta%20bg.mp4',
};

interface CTACardItem {
  id: string;
  headlineLines: [string, string];
  description: string;
  buttonText: string;
  href: string;
}

const CTA_CARDS: {
  id: string;
  headlineLinesKeys: [string, string];
  descriptionKey: string;
  buttonTextKey: string;
  href: string;
}[] = [
  {
    id: 'cta-support-request',
    headlineLinesKeys: ['cta.card.1.line1', 'cta.card.1.line2'],
    descriptionKey: 'cta.card.1.description',
    buttonTextKey: 'cta.card.1.button',
    href: '#demande-accompagnement',
  },
  {
    id: 'cta-donation',
    headlineLinesKeys: ['cta.card.2.line1', 'cta.card.2.line2'],
    descriptionKey: 'cta.card.2.description',
    buttonTextKey: 'cta.card.2.button',
    href: '#donate',
  },
  {
    id: 'cta-projects',
    headlineLinesKeys: ['cta.card.3.line1', 'cta.card.3.line2'],
    descriptionKey: 'cta.card.3.description',
    buttonTextKey: 'cta.card.3.button',
    href: '/projets',
  },
];

/**
 * Left-to-right letter-by-letter opacity + wave animation component.
 * Reverses back when scrolling away from the section.
 */
function WaveLetterText({
  lines,
  baseDelay = 0.05,
  charStagger = 0.025,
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
                <span
                  key={wordIdx}
                  className="inline-block max-w-full whitespace-normal [overflow-wrap:anywhere]"
                >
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

export default function CTA() {
  const { t } = useLanguage();
  const [requestOpen, setRequestOpen] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const isInView = useInView(sectionRef, { once: false, amount: 0.15 });

  // Middle card (index 1: "Make a Donation & Transform Lives") is active by default
  const [activeIndex, setActiveIndex] = useState<number>(1);
  const [buttonHoverTicks, setButtonHoverTicks] = useState<
    Record<string, number>
  >({});

  // Cartes avec texte traduit via i18n
  const cards: CTACardItem[] = CTA_CARDS.map((card) => ({
    id: card.id,
    headlineLines: [t(card.headlineLinesKeys[0]), t(card.headlineLinesKeys[1])],
    description: t(card.descriptionKey),
    buttonText: t(card.buttonTextKey),
    href: card.href,
  }));

  return (
    <>
      {/* Self-contained Google Fonts link so CTA.tsx never loses typography on any platform */}
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link
        rel="preconnect"
        href="https://fonts.gstatic.com"
        crossOrigin="anonymous"
      />
      <link href={RESOURCES.googleFontsUrl} rel="stylesheet" />

      <section
        id="cta"
        ref={sectionRef}
        className="relative z-30 w-full flex flex-col items-start p-0 select-none overflow-hidden bg-[#FDFBF2]"
        style={{ fontFamily: "'Instrument Sans', sans-serif" }}
      >
        {/* ==================== CAMPAIGN HEADER (TOP ROW) ==================== */}
        <div className="w-full bg-[#FDFBF2] px-5 sm:px-8 md:px-12 lg:px-[90px] py-12 md:py-14 lg:py-[64px] flex flex-col items-start gap-[12px]">
          {/* Campaign Label ("Take Action") */}
          <motion.div
            initial={{ opacity: 0, y: 24, filter: 'blur(4px)' }}
            animate={
              isInView
                ? { opacity: 1, y: 0, filter: 'blur(0px)' }
                : { opacity: 0, y: 24, filter: 'blur(4px)' }
            }
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="box-border flex flex-row items-center py-[4px] pr-[14px] pl-[10px] gap-[10px] w-[144px] h-[31px] bg-[#115334]/[0.04] border border-[#115334]/[0.04] rounded-[6px]"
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
              {t('cta.label')}
            </span>
          </motion.div>

          {/* Section Description (Main Heading) */}
          <h2
            className="max-w-[857px] text-[40px] sm:text-[52px] lg:text-[clamp(48px,4vw,64px)] leading-[0.9] font-bold text-[#115334]"
            style={{ fontFamily: "'Averia Serif Libre', serif" }}
          >
            <WaveLetterText
              lines={[t('cta.headline.1'), t('cta.headline.2')]}
              baseDelay={0.05}
              charStagger={0.025}
            />
          </h2>
        </div>

        {/* ==================== BOTTOM INTERACTIVE 3-CARD CONTAINER ====================
            - On Desktop & Tablet (md+): Height dynamically adapts to the screen's viewport height (md:h-screen / 100vh).
            - At a time, ONLY 1 card is active (middle card by default, or whichever card is hovered/clicked),
              softly animating between active and default states. */}
        <div
          onMouseLeave={() => setActiveIndex(1)}
          className="relative w-full h-auto md:h-screen md:min-h-[600px] flex flex-col md:flex-row items-stretch overflow-hidden bg-[#115334]"
        >
          {/* Full-Bleed Background Video with linear-gradient(0deg, rgba(1, 13, 8, 0.4), rgba(1, 13, 8, 0.4)) */}
          <div className="absolute inset-0 z-0 w-full h-full pointer-events-none">
            <video
              src={RESOURCES.ctaBackgroundVideo}
              autoPlay
              loop
              muted
              playsInline
              className="w-full h-full object-cover object-center"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(0deg, rgba(1, 13, 8, 0.4), rgba(1, 13, 8, 0.4))',
              }}
            />
          </div>

          {/* 3 Columns with 1px Vertical Divider Lines */}
          {cards.map((card, index) => {
            const isActive = activeIndex === index;
            const Action = index === 0 ? 'button' : 'a';

            return (
              <React.Fragment key={card.id}>
                {/* Card Column */}
                <motion.div
                  id={card.id}
                  onFocusCapture={() => setActiveIndex(index)}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => setActiveIndex(index)}
                  initial={false}
                  animate={{
                    backgroundColor: isActive
                      ? 'rgba(255, 255, 255, 0.10)'
                      : 'rgba(249, 244, 236, 0.06)',
                    backdropFilter: isActive ? 'blur(12px)' : 'blur(0px)',
                  }}
                  transition={{
                    duration: 0.55,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="relative z-10 flex-1 min-h-[260px] sm:min-h-[300px] md:min-h-0 md:h-full p-6 sm:p-8 lg:p-[40px] flex flex-col justify-end items-start cursor-pointer overflow-hidden"
                >
                  {/* Card Content Block (Glides up softly when active, glides down softly when returning to default) */}
                  <motion.div
                    layout="position"
                    transition={{
                      duration: 0.55,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="w-full flex flex-col items-start gap-[16px]"
                  >
                    {/* Headline (40px Averia Serif Libre, 120% line-height, -0.03em tracking) */}
                    <h3
                      className="text-[32px] sm:text-[36px] md:text-[32px] lg:text-[clamp(32px,2.5vw,40px)] leading-[1.2] tracking-[-0.03em] font-normal text-[#F9F4EC]"
                      style={{ fontFamily: "'Averia Serif Libre', serif" }}
                    >
                      <WaveLetterText
                        lines={card.headlineLines}
                        baseDelay={0.08 + index * 0.1}
                        charStagger={0.024}
                      />
                    </h3>

                    {/* Description (18px Instrument Sans, 140% line-height, -0.03em tracking) */}
                    <p
                      className="w-full max-w-[452.33px] text-[16px] lg:text-[clamp(16px,1.125vw,18px)] leading-[1.4] tracking-[-0.03em] font-normal text-[#F9F4EC]/80"
                      style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                    >
                      {card.description}
                    </p>
                  </motion.div>

                  {/* Softly Animated Active Action Button Wrapper */}
                  <motion.div
                    initial={false}
                    animate={{
                      height: isActive ? 52 : 0,
                      marginTop: isActive ? 32 : 0,
                      opacity: isActive ? 1 : 0,
                    }}
                    transition={{
                      duration: 0.55,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="w-full overflow-hidden shrink-0"
                  >
                    <Action
                      type={index === 0 ? 'button' : undefined}
                      href={index === 0 ? undefined : card.href}
                      aria-haspopup={index === 0 ? 'dialog' : undefined}
                      onClick={
                        index === 0 ? () => setRequestOpen(true) : undefined
                      }
                      onMouseEnter={() =>
                        setButtonHoverTicks((prev) => ({
                          ...prev,
                          [card.id]: (prev[card.id] || 0) + 1,
                        }))
                      }
                      className="group w-full h-[52px] bg-[#F9F4EC] rounded-[12px] py-[4px] pr-[4px] pl-[16px] flex flex-row justify-between items-center gap-[14px] transition-colors duration-300 hover:bg-[#FDFBF2]"
                    >
                      <span
                        className="relative min-w-0 overflow-hidden py-0.5 text-[18px] xl:text-[22px] leading-[1] tracking-[-0.03em] font-normal text-[#115334] flex items-center"
                        style={{ fontFamily: "'Averia Serif Libre', serif" }}
                      >
                        <motion.span
                          key={buttonHoverTicks[card.id] || 0}
                          initial={
                            (buttonHoverTicks[card.id] || 0) > 0
                              ? { y: '-105%', opacity: 0.3 }
                              : false
                          }
                          animate={{ y: '0%', opacity: 1 }}
                          transition={{
                            duration: 0.85,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                          className="inline-block will-change-transform"
                        >
                          {card.buttonText}
                        </motion.span>
                        {(buttonHoverTicks[card.id] || 0) > 0 && (
                          <motion.span
                            key={`out-${buttonHoverTicks[card.id] || 0}`}
                            initial={{ y: '0%', opacity: 1 }}
                            animate={{ y: '105%', opacity: 0 }}
                            transition={{
                              duration: 0.8,
                              ease: [0.16, 1, 0.3, 1],
                            }}
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 inline-block py-0.5 will-change-transform"
                          >
                            {card.buttonText}
                          </motion.span>
                        )}
                      </span>

                      <span className="relative overflow-hidden flex flex-row items-center justify-center px-[16px] py-[12px] w-[52px] h-[44px] bg-[#115334] rounded-[12px] shrink-0">
                        <motion.svg
                          key={buttonHoverTicks[card.id] || 0}
                          initial={
                            (buttonHoverTicks[card.id] || 0) > 0
                              ? { x: '-115%', opacity: 0.3 }
                              : false
                          }
                          animate={{ x: '0%', opacity: 1 }}
                          transition={{
                            duration: 0.85,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                          width="20"
                          height="20"
                          viewBox="0 0 20 20"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                          className="w-[20px] h-[20px] shrink-0 will-change-transform"
                        >
                          <path
                            d="M4.167 10H15.833M15.833 10L10.833 5M15.833 10L10.833 15"
                            stroke="#F9F4EC"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </motion.svg>
                        {(buttonHoverTicks[card.id] || 0) > 0 && (
                          <motion.svg
                            key={`out-icon-${buttonHoverTicks[card.id] || 0}`}
                            initial={{ x: '0%', opacity: 1 }}
                            animate={{ x: '115%', opacity: 0 }}
                            transition={{
                              duration: 0.8,
                              ease: [0.16, 1, 0.3, 1],
                            }}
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
                              stroke="#F9F4EC"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </motion.svg>
                        )}
                      </span>
                    </Action>
                  </motion.div>
                </motion.div>

                {/* 1px Vertical Divider Line on Tablet & Desktop (or 1px horizontal divider between stacked cards on mobile) */}
                <div className="relative z-20 w-full h-[1px] md:w-[1px] md:h-full bg-[#F9F4EC]/40 shrink-0" />
              </React.Fragment>
            );
          })}
        </div>
      </section>
      {requestOpen && (
        <SupportRequestModal onClose={() => setRequestOpen(false)} />
      )}
    </>
  );
}
