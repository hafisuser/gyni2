import React, { useRef, useState } from 'react';
import { motion, useAnimationFrame, useInView } from 'framer-motion';
import { useLanguage } from '@/i18n/LanguageContext';
import { ASM_PHONE, ASM_EMAIL } from '@/lib/contact';
import { createSeoConfig } from '@/lib/seo';

const social = createSeoConfig(import.meta.env).social;

/**
 * Self-contained resources (Fonts, Free Image Links, and Navigation/Wave Data)
 * All resources are stored inside Footer.tsx so the component works standalone on any platform.
 * Palette: footerBg #062215, darkGreen #115334, lightText #F9F4EC
 */
const RESOURCES = {
  googleFontsUrl:
    'https://fonts.googleapis.com/css2?family=Averia+Serif+Libre:ital,wght@0,400;0,700;1,400;1,700&family=Instrument+Sans:ital,wght@0,400..700;1,400..700&display=swap',
};

const FOOTER_WAVE_IMAGES = [
  {
    url: 'https://images.unsplash.com/photo-1559027615-cd4628902d4a?auto=format&fit=crop&w=400&q=80',
    altKey: 'footer.alt.1',
  },
  {
    url: 'https://images.unsplash.com/photo-1509099836639-18ba1795216d?auto=format&fit=crop&w=400&q=80',
    altKey: 'footer.alt.2',
  },
  {
    url: 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=400&q=80',
    altKey: 'footer.alt.3',
  },
  {
    url: 'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?auto=format&fit=crop&w=400&q=80',
    altKey: 'footer.alt.4',
  },
  {
    url: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=400&q=80',
    altKey: 'footer.alt.5',
  },
  {
    url: 'https://images.unsplash.com/photo-1541544741938-0af808871cc0?auto=format&fit=crop&w=400&q=80',
    altKey: 'footer.alt.6',
  },
  {
    url: 'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=400&q=80',
    altKey: 'footer.alt.7',
  },
  {
    url: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=400&q=80',
    altKey: 'footer.alt.8',
  },
  {
    url: 'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=400&q=80',
    altKey: 'footer.alt.9',
  },
  {
    url: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=400&q=80',
    altKey: 'footer.alt.10',
  },
  {
    url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    altKey: 'footer.alt.11',
  },
  {
    url: 'https://images.unsplash.com/photo-1511632765486-a01980e01a18?auto=format&fit=crop&w=400&q=80',
    altKey: 'footer.alt.12',
  },
  {
    url: 'https://images.unsplash.com/photo-1491438590914-bc09fcaaf77a?auto=format&fit=crop&w=400&q=80',
    altKey: 'footer.alt.13',
  },
  {
    url: 'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=400&q=80',
    altKey: 'footer.alt.14',
  },
  {
    url: 'https://images.unsplash.com/photo-1531983412531-1f49a365ffed?auto=format&fit=crop&w=400&q=80',
    altKey: 'footer.alt.15',
  },
  {
    url: 'https://images.unsplash.com/photo-1469571486292-0ba58a3f068b?auto=format&fit=crop&w=400&q=80',
    altKey: 'footer.alt.16',
  },
];

const LEFT_NAV_LINKS = [
  { labelKey: 'footer.nav.home', href: '#' },
  { labelKey: 'footer.nav.about', href: '#about' },
  { labelKey: 'footer.nav.programs', href: '#campaigns' },
  { labelKey: 'footer.nav.getInvolved', href: '#join-us' },
  { labelKey: 'footer.nav.contact', href: '#footer' },
];

const RIGHT_NAV_LINKS = [
  { labelKey: 'footer.nav.mission', href: '#mission' },
  { labelKey: 'footer.nav.stories', href: '#testimonials' },
  { labelKey: 'footer.nav.volunteer', href: '#join-us' },
  { labelKey: 'footer.nav.donate', href: '#donate' },
  { labelKey: 'footer.nav.adminSpace', href: '/connexion' },
];

/**
 * Standing-Wave Image Gallery Row:
 * The wave curve itself stays fixed in place across the screen while each image travels
 * slowly from right to left, rising and dipping along the stationary wave path.
 */
function StandingWaveGallery({ t }: { t: <T = string>(key: string) => T }) {
  // 32 cards (2x16) so the total track width is 32 * 102px = 3264px, covering all screen widths
  const items = [...FOOTER_WAVE_IMAGES, ...FOOTER_WAVE_IMAGES];
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  const CARD_STEP = 102; // 92px card width + 10px horizontal gap
  const WAVELENGTH = 8 * CARD_STEP; // 816px per full 8-card wave cycle
  const TOTAL_TRACK_WIDTH = items.length * CARD_STEP; // 3264px
  const SPEED_PX_PER_MS = 0.022; // 22px per second (very slow, graceful right-to-left motion)

  // Compute the vertical wave Y offset for any horizontal screen coordinate X
  // Matches the exact peaks (x ≈ 612px, 1428px -> y = 0px) and troughs (x ≈ 204px, 1020px -> y = 116px) in the reference image
  const getWaveY = (xPos: number) => {
    return 58 + 58 * Math.sin((2 * Math.PI * xPos) / WAVELENGTH);
  };

  useAnimationFrame((time) => {
    const distance = time * SPEED_PX_PER_MS;

    for (let i = 0; i < items.length; i++) {
      const el = cardRefs.current[i];
      if (!el) continue;

      // Move from right to left and wrap seamlessly around TOTAL_TRACK_WIDTH
      const rawX = i * CARD_STEP - distance;
      const wrappedX =
        (((rawX % TOTAL_TRACK_WIDTH) + TOTAL_TRACK_WIDTH) % TOTAL_TRACK_WIDTH) -
        CARD_STEP;

      const y = getWaveY(wrappedX);
      el.style.transform = `translate3d(${wrappedX.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    }
  });

  return (
    <div className="relative w-full h-[168px] sm:h-[205px] lg:h-[228px] overflow-hidden pointer-events-none mt-4">
      <div className="relative w-full h-full scale-[0.82] sm:scale-90 lg:scale-100 origin-bottom-left">
        {items.map((item, idx) => {
          const initialX = idx * CARD_STEP - CARD_STEP;
          const initialY = getWaveY(initialX);

          return (
            <div
              key={`footer-wave-${idx}`}
              ref={(el) => {
                cardRefs.current[idx] = el;
              }}
              style={{
                transform: `translate3d(${initialX}px, ${initialY}px, 0)`,
                willChange: 'transform',
              }}
              className="absolute left-0 top-0 w-[92px] h-[104px] rounded-[12px] overflow-hidden shadow-[0_6px_18px_rgba(0,0,0,0.28)] bg-[#115334]/25"
            >
              <img
                src={item.url}
                alt={t(item.altKey)}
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

export default function Footer() {
  const { t } = useLanguage();
  const footerRef = useRef<HTMLElement>(null);
  const isInView = useInView(footerRef, { once: false, amount: 0.15 });

  const [email, setEmail] = useState('');
  const [subscriptionAttempted, setSubscriptionAttempted] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim() !== '') {
      setSubscriptionAttempted(true);
      // Aucun succès simulé : le service d’inscription sera raccordé côté serveur.
    }
  };

  return (
    <>
      {/* Self-contained Google Fonts link so Footer.tsx works standalone on any platform */}
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link
        rel="preconnect"
        href="https://fonts.gstatic.com"
        crossOrigin="anonymous"
      />
      <link href={RESOURCES.googleFontsUrl} rel="stylesheet" />

      <footer
        id="footer"
        ref={footerRef}
        className="relative z-30 w-full bg-[#062215] text-[#F9F4EC] overflow-hidden select-none pt-16 sm:pt-20 lg:pt-[92px] pb-6 flex flex-col justify-between gap-10"
        style={{ fontFamily: "'Instrument Sans', sans-serif" }}
      >
        {/* ==================== MAIN FOOTER CONTENT CONTAINER (90PX DESKTOP PADDING) ==================== */}
        <div className="w-full px-5 sm:px-8 md:px-12 lg:px-[90px] flex flex-col gap-14 lg:gap-[88px]">
          {/* ---------- TOP ROW: BRAND LOGO (LEFT) + NEWSLETTER (RIGHT) ---------- */}
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 28 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-start"
          >
            {/* Left Column (Cols 1-5): NGO Logo & Brand Name */}
            <div className="lg:col-span-5 flex items-center">
              <a
                href="#"
                className="inline-flex flex-row items-center gap-[12px] group"
              >
                <div className="relative w-[36px] h-[38px] flex items-center justify-center shrink-0">
                  <svg
                    width="34"
                    height="37"
                    viewBox="0 0 28 31"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className="w-full h-full transition-transform duration-300 group-hover:scale-105"
                  >
                    <path
                      d="M14.1 1.2C12.3 1.2 10.9 2.6 10.9 4.4C10.9 5.1 11.1 5.7 11.5 6.2C9.8 5.4 7.7 5.9 6.8 7.5C5.9 9.1 6.5 11.1 8.2 12.0C8.8 12.3 9.5 12.4 10.2 12.3C9.1 13.7 9.4 15.7 10.8 16.8C11.8 17.6 13.1 17.7 14.1 17.2C15.1 17.7 16.4 17.6 17.4 16.8C18.8 15.7 19.1 13.7 18.0 12.3C18.7 12.4 19.4 12.3 20.0 12.0C21.7 11.1 22.3 9.1 21.4 7.5C20.5 5.9 18.4 5.4 16.7 6.2C17.1 5.7 17.3 5.1 17.3 4.4C17.3 2.6 15.9 1.2 14.1 1.2ZM14.1 8.2C15.3 8.2 16.3 9.2 16.3 10.4C16.3 11.6 15.3 12.6 14.1 12.6C12.9 12.6 11.9 11.6 11.9 10.4C11.9 9.2 12.9 8.2 14.1 8.2Z"
                      fill="#F9F4EC"
                    />
                    <path
                      d="M2.6 11.0C2.2 13.8 3.1 17.3 5.4 20.1C7.1 22.1 9.4 23.7 11.9 25.2L12.7 23.1C10.7 21.7 8.9 20.2 7.6 18.4C6.5 16.9 6.0 15.2 6.1 13.5C7.1 14.6 8.5 15.5 10.1 16.1L10.8 14.2C8.6 13.3 6.8 11.8 5.4 10.1C4.4 8.9 2.9 9.3 2.6 11.0Z"
                      fill="#F9F4EC"
                    />
                    <path
                      d="M25.6 11.0C26.0 13.8 25.1 17.3 22.8 20.1C21.1 22.1 18.8 23.7 16.3 25.2L15.5 23.1C17.5 21.7 19.3 20.2 20.6 18.4C21.7 16.9 22.2 15.2 22.1 13.5C21.1 14.6 19.7 15.5 18.1 16.1L17.4 14.2C19.6 13.3 21.4 11.8 22.8 10.1C23.8 8.9 25.3 9.3 25.6 11.0Z"
                      fill="#F9F4EC"
                    />
                    <rect
                      x="4.5"
                      y="27.4"
                      width="7.3"
                      height="2.2"
                      rx="1.1"
                      transform="rotate(-8 4.5 27.4)"
                      fill="#F9F4EC"
                    />
                    <rect
                      x="16.5"
                      y="26.4"
                      width="7.3"
                      height="2.2"
                      rx="1.1"
                      transform="rotate(8 16.5 26.4)"
                      fill="#F9F4EC"
                    />
                  </svg>
                </div>
                <span
                  className="text-[34px] sm:text-[38px] leading-[1.1] tracking-[-0.03em] font-normal text-[#F9F4EC]"
                  style={{ fontFamily: "'Averia Serif Libre', serif" }}
                >
                  Amour Solidarité Mondial
                </span>
              </a>
            </div>

            {/* Right Column (Selected 1st Div): Width 500px and aligned flush right with the bottom divider/copyright row */}
            <div className="lg:col-span-7 w-full lg:w-[500px] max-w-[500px] lg:ml-auto lg:justify-self-end flex flex-col items-start">
              <h2
                className="w-full text-[34px] sm:text-[42px] lg:text-[44px] leading-[1.12] tracking-[-0.02em] font-normal text-[#F9F4EC]"
                style={{ fontFamily: "'Averia Serif Libre', serif" }}
              >
                <WaveLetterText
                  lines={[t('footer.headline')]}
                  baseDelay={0.05}
                  charStagger={0.025}
                />
              </h2>

              <p
                className="mt-3 w-full text-[15px] sm:text-[16px] lg:text-[17px] leading-[1.45] tracking-[-0.02em] font-normal text-[#F9F4EC]/80"
                style={{ fontFamily: "'Instrument Sans', sans-serif" }}
              >
                {t('footer.subtitle')}
              </p>

              {/* Email Subscription Input */}
              <form
                onSubmit={handleSubscribe}
                className="mt-10 lg:mt-[54px] w-full"
              >
                <div className="w-full flex flex-row items-center justify-between border-b border-[#F9F4EC]/30 focus-within:border-[#F9F4EC] pb-3 transition-colors duration-300">
                  <input
                    type="email"
                    aria-label={t('footer.placeholder')}
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (subscriptionAttempted)
                        setSubscriptionAttempted(false);
                    }}
                    placeholder={t('footer.placeholder')}
                    className="w-full bg-transparent text-[16px] text-[#F9F4EC] placeholder:text-[#F9F4EC]/60 focus:outline-none pr-4"
                    style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                  />
                  <button
                    type="submit"
                    aria-label={t('footer.subscribe')}
                    className="text-[#F9F4EC]/85 hover:text-[#F9F4EC] transition-transform duration-200 hover:translate-x-1 cursor-pointer shrink-0"
                  >
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 20 20"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      className="w-[18px] h-[18px]"
                    >
                      <path
                        d="M3.5 10H16.5M16.5 10L11.5 5M16.5 10L11.5 15"
                        stroke="#F9F4EC"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                </div>
                {subscriptionAttempted && (
                  <p
                    role="status"
                    className="mt-2 text-[13px] text-[#F9F4EC]/80"
                  >
                    {t('footer.subscriptionUnavailable')}
                  </p>
                )}
              </form>
            </div>
          </motion.div>

          {/* ---------- MIDDLE ROW: LINKS (LEFT) + CONTACT INFO (CENTER) + SECONDARY LINKS (RIGHT) ---------- */}
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 28 }}
            transition={{
              duration: 0.7,
              delay: 0.1,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8 items-start"
          >
            {/* Column 1 (Cols 1-5): Left Navigation Links */}
            <ul className="lg:col-span-5 flex flex-col items-start gap-[14px]">
              {LEFT_NAV_LINKS.map((link) => (
                <li key={link.labelKey}>
                  <a
                    href={link.href}
                    className="text-[18px] lg:text-[19px] leading-[1.3] tracking-[-0.02em] font-normal text-[#F9F4EC]/90 hover:text-[#F9F4EC] transition-colors"
                    style={{ fontFamily: "'Averia Serif Libre', serif" }}
                  >
                    {t(link.labelKey)}
                  </a>
                </li>
              ))}
            </ul>

            {/* Column 2 (Cols 6-10): Contact Details */}
            <div
              id="contacts"
              className="lg:col-span-5 flex flex-col items-start gap-[18px] scroll-mt-6"
            >
              <a
                href={`mailto:${ASM_EMAIL}`}
                className="text-[18px] lg:text-[20px] leading-[1.3] tracking-[-0.02em] font-normal text-[#F9F4EC] hover:opacity-80 transition-opacity"
                style={{ fontFamily: "'Instrument Sans', sans-serif" }}
              >
                {ASM_EMAIL}
              </a>

              <a
                href={ASM_PHONE.href}
                className="text-[16px] lg:text-[17px] leading-[1.4] tracking-[-0.02em] font-normal text-[#F9F4EC]/90 hover:text-[#F9F4EC] transition-colors"
                style={{ fontFamily: "'Instrument Sans', sans-serif" }}
              >
                {ASM_PHONE.display}
              </a>

              <p
                className="text-[16px] lg:text-[17px] leading-[1.5] tracking-[-0.02em] font-normal text-[#F9F4EC]/80 max-w-[300px]"
                style={{ fontFamily: "'Instrument Sans', sans-serif" }}
              >
                10 allée des Épinettes, 88480
                <br />
                Étival-Clairefontaine, France
              </p>
            </div>

            {/* Column 3 (Cols 11-12): Right Navigation Links */}
            <ul className="sm:col-span-2 lg:col-span-2 flex flex-col items-start lg:items-end gap-[14px] lg:ml-auto">
              {RIGHT_NAV_LINKS.map((link) => (
                <li key={link.labelKey} className="w-full lg:text-left">
                  <a
                    href={link.href}
                    className="text-[18px] lg:text-[19px] leading-[1.3] tracking-[-0.02em] font-normal text-[#F9F4EC]/90 hover:text-[#F9F4EC] transition-colors"
                    style={{ fontFamily: "'Averia Serif Libre', serif" }}
                  >
                    {t(link.labelKey)}
                  </a>
                </li>
              ))}
            </ul>
          </motion.div>

          {/* ---------- DIVIDER & COPYRIGHT / SOCIAL BAR (Selected 2nd Div) ---------- */}
          <div className="w-full flex flex-col gap-6">
            <div className="w-full h-[1px] bg-[#F9F4EC]/15" />

            <div className="w-full flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <p
                className="text-[14px] sm:text-[15px] leading-[1.4] tracking-[-0.02em] font-normal text-[#F9F4EC]/75"
                style={{ fontFamily: "'Instrument Sans', sans-serif" }}
              >
                {t('footer.copyright')}
              </p>

              {/* Social Icons (Facebook, Instagram, Twitter, LinkedIn) */}
              <div className="flex flex-row flex-wrap items-center gap-6">
                {/* Facebook */}
                {social.facebook && (
                  <a
                    href={social.facebook}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Facebook"
                    className="text-[#F9F4EC]/85 hover:text-[#F9F4EC] transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path d="M14 13.5H16.5L17.5 9.5H14V7.5C14 6.47 14 5.5 16 5.5H17.5V2.14C17.174 2.097 15.943 2 14.643 2C11.928 2 10 3.657 10 6.7V9.5H7V13.5H10V22H14V13.5Z" />
                    </svg>
                  </a>
                )}

                {/* Instagram */}
                {social.instagram && (
                  <a
                    href={social.instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Instagram"
                    className="text-[#F9F4EC]/85 hover:text-[#F9F4EC] transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                    </svg>
                  </a>
                )}

                {/* Twitter */}
                {social.x && (
                  <a
                    href={social.x}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Twitter"
                    className="text-[#F9F4EC]/85 hover:text-[#F9F4EC] transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path d="M22.162 5.656a8.384 8.384 0 0 1-2.402.658A4.196 4.196 0 0 0 21.6 4c-.82.488-1.719.83-2.656 1.015a4.182 4.182 0 0 0-7.126 3.814 11.874 11.874 0 0 1-8.62-4.37 4.168 4.168 0 0 0-.566 2.103c0 1.45.738 2.731 1.86 3.481a4.168 4.168 0 0 1-1.894-.523v.052a4.185 4.185 0 0 0 3.355 4.101 4.21 4.21 0 0 1-1.89.072A4.185 4.185 0 0 0 7.97 16.65a8.394 8.394 0 0 1-6.191 1.732 11.83 11.83 0 0 0 6.41 1.88c7.693 0 11.9-6.373 11.9-11.9 0-.18-.005-.362-.013-.54a8.496 8.496 0 0 0 2.087-2.165z" />
                    </svg>
                  </a>
                )}

                {/* LinkedIn */}
                {social.linkedin && (
                  <a
                    href={social.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="LinkedIn"
                    className="text-[#F9F4EC]/85 hover:text-[#F9F4EC] transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path d="M6.94 5a2 2 0 1 1-4-.002 2 2 0 0 1 4 .002zM7 8.48H3V21h4V8.48zm6.32 0H9.34V21h3.94v-6.57c0-3.66 4.77-4 4.77 0V21H22v-7.93c0-6.17-7.06-5.94-8.72-2.91l.04-1.68z" />
                    </svg>
                  </a>
                )}
                {social.tiktok && (
                  <a
                    href={social.tiktok}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    TikTok
                  </a>
                )}
                {social.youtube && (
                  <a
                    href={social.youtube}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    YouTube
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ==================== BOTTOM STANDING-WAVE IMAGE GALLERY (SLOW RIGHT-TO-LEFT WAVE MOTION) ==================== */}
        <StandingWaveGallery t={t} />
      </footer>
    </>
  );
}
