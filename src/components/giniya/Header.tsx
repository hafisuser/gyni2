import React, { useRef, useState } from 'react';
import { motion, AnimatePresence, useInView } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { sendAccountConfirmationEmail } from '@/lib/mail';
import { useAuth } from '@/auth/AuthContext';
import { useLanguage } from '@/i18n/LanguageContext';
import { LANGUAGES } from '@/i18n/translations';

/**
 * Self-contained resources (Fonts, Colors, Free Image Links, and Campaign Data)
 * Keeping everything inside Header.tsx so the section is 100% portable across platforms.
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
  heroBackgroundVideo:
    'https://cdn.jiro.build/Giniya/All%20Images/giniya%20header%20bg.mp4',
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
    'https://cdn.jiro.build/Jahid/Extra/Img/avater%2001.png',
    'https://cdn.jiro.build/Jahid/Extra/Img/avater%2002.png',
    'https://cdn.jiro.build/Jahid/Extra/Img/avater%2003.png',
    'https://cdn.jiro.build/Jahid/Extra/Img/avater%2004.png',
  ],
  campaigns: [
    {
      id: 'campaign-1',
      titleKey: 'campaign.1',
      image:
        'https://images.unsplash.com/photo-1541544741938-0af808871cc0?auto=format&fit=crop&w=600&q=80',
    },
    {
      id: 'campaign-2',
      titleKey: 'campaign.2',
      image:
        'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&w=600&q=80',
    },
    {
      id: 'campaign-3',
      titleKey: 'campaign.3',
      image:
        'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=600&q=80',
    },
  ],
};

const NAV_LINKS = [
  { key: 'about', href: '#about', widthClass: 'w-[56px]' },
  { key: 'campaigns', href: '#campaigns', widthClass: 'w-[100px]' },
  { key: 'mission', href: '#mission', widthClass: 'w-[104px]' },
  { key: 'contacts', href: '#contacts', widthClass: 'w-[80px]' },
];

// Smooth Awwwards-inspired easing curves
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

export default function Header() {
  const [isCampaignsHovered, setIsCampaignsHovered] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeActionModal, setActiveActionModal] = useState<
    null | 'donate' | 'join'
  >(null);
  const [donateHoverTick, setDonateHoverTick] = useState(0);
  const [joinHoverTick, setJoinHoverTick] = useState(0);
  const [cardHoverTicks, setCardHoverTicks] = useState<Record<string, number>>(
    {}
  );

  const [formFullName, setFormFullName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formAmount, setFormAmount] = useState<string | null>(null);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSubmitted, setFormSubmitted] = useState(false);
  // Mode distant : demande de compte enregistrée, en attente de validation.
  const [formPending, setFormPending] = useState<string | null>(null);

  const { t, lang, setLang } = useLanguage();
  const navigate = useNavigate();
  const { createDonorAccount } = useAuth();

  // Stack geometry matching exact Figma specifications:
  // Container: 422px x 165px
  // Card 0 (Back): 352px x 113.44px, top: 5.06px (scale = 352 / 422 = 0.834123)
  // Card 1 (Middle): 392px x 126.33px, top: 14.92px (scale = 392 / 422 = 0.92891)
  // Card 2 (Top/Front): 422px x 136px, top: 27px (scale = 1)
  // On hover: All 3 cards become 422px x 136px (scale = 1) and expand upward with a 16px gap between cards:
  // Card 2 stays at y = 27px
  // Card 1 moves to y = 27 - (136 + 16) = -125px
  // Card 0 moves to y = 27 - 2 * (136 + 16) = -277px
  const getCardAnimationProps = (index: number, hovered: boolean) => {
    if (hovered) {
      const expandedY = 27 - (2 - index) * (136 + 16);
      return {
        y: expandedY,
        scale: 1,
        backgroundColor: COLORS.lightBg,
      };
    }

    if (index === 0) {
      return {
        y: 5.06,
        scale: 352 / 422,
        backgroundColor: '#DED9CF',
      };
    }
    if (index === 1) {
      return {
        y: 14.92,
        scale: 392 / 422,
        backgroundColor: '#EAE7DC',
      };
    }
    return {
      y: 27,
      scale: 1,
      backgroundColor: COLORS.lightBg,
    };
  };

  const handleModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeActionModal) return;
    setFormError(null);

    if (!formFullName.trim() || !formEmail.trim()) {
      setFormError(t('modal.errorRequired'));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formEmail.trim())) {
      setFormError(t('modal.errorEmail'));
      return;
    }

    const isDonate = activeActionModal === 'donate';
    setFormSubmitting(true);

    if (isDonate) {
      // Flux don : 1) paiement simule, 2) creation du compte (mode local) ou
      // enregistrement de la demande à valider (mode distant), 3) email.
      await new Promise((resolve) => setTimeout(resolve, 1200));

      const created = await createDonorAccount({
        name: formFullName,
        email: formEmail,
      });
      if (!created.ok) {
        setFormSubmitting(false);
        setFormError(created.error || t('modal.error'));
        return;
      }

      if (created.pending) {
        setFormSubmitting(false);
        setFormPending(created.message ?? '');
        return;
      }

      await sendAccountConfirmationEmail({
        email: formEmail.trim(),
        name: formFullName.trim(),
        amount: formAmount
          ? parseFloat(formAmount.replace(/[^0-9.]/g, '')) || 0
          : 0,
        frequency: 'don',
      });

      setFormSubmitting(false);
      setFormSubmitted(true);
      setFormFullName('');
      setFormEmail('');
      setFormAmount(null);
      return;
    }

    // Pas d’écriture anonyme : futur endpoint avec consentement et anti-abus.
    setFormSubmitting(false);
    setFormError(t('modal.volunteerUnavailable'));
  };

  const handleCloseModal = () => {
    setActiveActionModal(null);
    setFormSubmitted(false);
    setFormPending(null);
    setFormError(null);
    setFormFullName('');
    setFormEmail('');
    setFormAmount(null);
  };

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

      <motion.section
        initial="hidden"
        whileInView="visible"
        viewport={{ once: false, amount: 0.15 }}
        className="relative md:sticky md:top-0 z-10 w-full h-auto md:h-screen md:min-h-[760px] overflow-hidden select-none bg-[#115334]"
        style={{
          fontFamily: "'Instrument Sans', sans-serif",
        }}
      >
        {/* Background Video + Linear Gradient Overlay (rgba(1, 13, 8, 0.5)) */}
        <motion.div
          variants={{
            hidden: { opacity: 0.4, scale: 1.04 },
            visible: {
              opacity: 1,
              scale: 1,
              transition: { duration: 1.4, ease: AWWWARDS_EASE },
            },
          }}
          className="absolute inset-0 z-0 w-full h-full pointer-events-none"
        >
          <video
            src={RESOURCES.heroBackgroundVideo}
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
                'linear-gradient(0deg, rgba(1, 13, 8, 0.5), rgba(1, 13, 8, 0.5))',
            }}
          />
        </motion.div>

        {/* Inner Container (div:nth-of-type(2)): Full width across all desktop screens with consistent left-right 90px padding */}
        <div className="relative z-10 w-full h-auto md:h-full flex flex-col justify-between items-start px-5 pt-[22px] pb-[32px] sm:px-8 md:px-12 lg:px-[90px] lg:pt-[22px] lg:pb-[32px] gap-14 md:gap-0">
          {/* ==================== TOP HEADER BAR ==================== */}
          <motion.header
            variants={{
              hidden: { opacity: 0, y: -22 },
              visible: {
                opacity: 1,
                y: 0,
                transition: { duration: 0.85, ease: AWWWARDS_EASE },
              },
            }}
            className="w-full h-[32px] lg:h-[clamp(28px,2vw,38px)] flex flex-row justify-between items-center lg:items-end shrink-0"
          >
            {/* Brand (Left) */}
            <a
              href="#"
              className="flex flex-row items-center gap-[10px] lg:gap-[clamp(8px,0.625vw,12px)] h-[32px] lg:h-[clamp(28px,2vw,38px)] shrink-0 focus:outline-none"
            >
              {/* Brand Vector Logo */}
              <div className="relative w-[32px] h-[32px] lg:w-[clamp(27px,2vw,38px)] lg:h-[clamp(27px,2vw,38px)] flex items-center justify-center shrink-0">
                <svg
                  width="28"
                  height="31"
                  viewBox="0 0 28 31"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-[27.66px] h-[30.43px] lg:w-[86.5%] lg:h-[95%]"
                >
                  {/* Top Central Blossom / Heart-Leaf Vector */}
                  <path
                    d="M14.1 1.2C12.3 1.2 10.9 2.6 10.9 4.4C10.9 5.1 11.1 5.7 11.5 6.2C9.8 5.4 7.7 5.9 6.8 7.5C5.9 9.1 6.5 11.1 8.2 12.0C8.8 12.3 9.5 12.4 10.2 12.3C9.1 13.7 9.4 15.7 10.8 16.8C11.8 17.6 13.1 17.7 14.1 17.2C15.1 17.7 16.4 17.6 17.4 16.8C18.8 15.7 19.1 13.7 18.0 12.3C18.7 12.4 19.4 12.3 20.0 12.0C21.7 11.1 22.3 9.1 21.4 7.5C20.5 5.9 18.4 5.4 16.7 6.2C17.1 5.7 17.3 5.1 17.3 2.6 15.9 1.2 14.1 1.2ZM14.1 8.2C15.3 8.2 16.3 9.2 16.3 10.4C16.3 11.6 15.3 12.6 14.1 12.6C12.9 12.6 11.9 11.6 11.9 10.4C11.9 9.2 12.9 8.2 14.1 8.2Z"
                    fill="#F9F4EC"
                  />
                  {/* Left Supportive Hand Vector */}
                  <path
                    d="M2.6 11.0C2.2 13.8 3.1 17.3 5.4 20.1C7.1 22.1 9.4 23.7 11.9 25.2L12.7 23.1C10.7 21.7 8.9 20.2 7.6 18.4C6.5 16.9 6.0 15.2 6.1 13.5C7.1 14.6 8.5 15.5 10.1 16.1L10.8 14.2C8.6 13.3 6.8 11.8 5.4 10.1C4.4 8.9 2.9 9.3 2.6 11.0Z"
                    fill="#F9F4EC"
                  />
                  {/* Right Supportive Hand Vector */}
                  <path
                    d="M25.6 11.0C26.0 13.8 25.1 17.3 22.8 20.1C21.1 22.1 18.8 23.7 16.3 25.2L15.5 23.1C17.5 21.7 19.3 20.2 20.6 18.4C21.7 16.9 22.2 15.2 22.1 13.5C21.1 14.6 19.7 15.5 18.1 16.1L17.4 14.2C19.6 13.3 21.4 11.8 22.8 10.1C23.8 8.9 25.3 9.3 25.6 11.0Z"
                    fill="#F9F4EC"
                  />
                  {/* Bottom Left Base Vector */}
                  <rect
                    x="4.5"
                    y="27.4"
                    width="7.3"
                    height="2.2"
                    rx="1.1"
                    transform="rotate(-8 4.5 27.4)"
                    fill="#F9F4EC"
                  />
                  {/* Bottom Right Base Vector */}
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

              {/* Brand Name */}
              <span
                className="text-[28px] lg:text-[clamp(23px,1.75vw,34px)] leading-[1] tracking-[-0.03em] text-[#F9F4EC] font-normal flex items-center whitespace-nowrap"
                style={{ fontFamily: "'Averia Serif Libre', serif" }}
              >
                Amour Solidarité Mondial
              </span>
            </a>

            {/* Desktop Navigation Links (Right) - Hidden on Tablet & Mobile per instruction */}
            <nav
              aria-label="Primary Navigation"
              className="hidden lg:flex flex-row items-center gap-[clamp(24px,2vw,40px)] h-[clamp(22px,1.625vw,32px)]"
            >
              <div className="flex flex-row items-center gap-[clamp(24px,2vw,40px)]">
                {NAV_LINKS.map((link) => (
                  <a
                    key={link.key}
                    href={link.href}
                    className="text-[clamp(16px,1.25vw,24px)] leading-[1.3] tracking-[-0.03em] text-[#F9F4EC]/90 hover:text-[#F9F4EC] font-normal transition-colors duration-200 whitespace-nowrap flex items-center"
                    style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                  >
                    {t('nav.' + link.key)}
                  </a>
                ))}

                <div className="flex items-center gap-1.5">
                  {LANGUAGES.map((language) => (
                    <button
                      key={language.code}
                      type="button"
                      onClick={() => setLang(language.code)}
                      aria-label={language.label}
                      aria-pressed={lang === language.code}
                      className={
                        'h-8 px-2.5 rounded-full text-[12px] font-medium tracking-[0.05em] transition-colors ' +
                        (lang === language.code
                          ? 'bg-[#F9F4EC] text-[#115334]'
                          : 'text-[#F9F4EC]/60 hover:text-[#F9F4EC]')
                      }
                    >
                      {language.code.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
            </nav>

            {/* Tablet & Mobile Menu Icon (Right) - Visible on Tablet & Responsive screens */}
            <button
              type="button"
              aria-label="Toggle Menu"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              className="flex lg:hidden items-center justify-center w-8 h-8 text-[#F9F4EC] focus:outline-none cursor-pointer"
            >
              {isMobileMenuOpen ? (
                <svg
                  width="26"
                  height="26"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#F9F4EC"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              ) : (
                <svg
                  width="28"
                  height="28"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#F9F4EC"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="3" y1="7" x2="21" y2="7" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="17" x2="21" y2="17" />
                </svg>
              )}
            </button>
          </motion.header>

          {/* Tablet & Mobile Collapsible Navigation Menu */}
          <AnimatePresence>
            {isMobileMenuOpen && (
              <motion.div
                initial={{ opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.3, ease: AWWWARDS_EASE }}
                className="lg:hidden absolute top-[62px] left-5 right-5 sm:left-8 sm:right-8 md:left-12 md:right-12 z-40 bg-[#115334] border border-[#F9F4EC]/20 rounded-[12px] p-5 flex flex-col gap-4"
              >
                {NAV_LINKS.map((link) => (
                  <a
                    key={link.key}
                    href={link.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="text-[20px] leading-[1.3] tracking-[-0.03em] text-[#F9F4EC]/90 hover:text-[#F9F4EC] font-normal py-1 transition-colors"
                    style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                  >
                    {t('nav.' + link.key)}
                  </a>
                ))}

                <div className="flex items-center gap-1.5 pt-3 border-t border-[#F9F4EC]/20">
                  {LANGUAGES.map((language) => (
                    <button
                      key={language.code}
                      type="button"
                      onClick={() => setLang(language.code)}
                      aria-label={language.label}
                      aria-pressed={lang === language.code}
                      className={
                        'h-8 px-2.5 rounded-full text-[12px] font-medium tracking-[0.05em] transition-colors ' +
                        (lang === language.code
                          ? 'bg-[#F9F4EC] text-[#115334]'
                          : 'text-[#F9F4EC]/70 hover:text-[#F9F4EC]')
                      }
                    >
                      {language.code.toUpperCase()}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ==================== HERO CONTENT ==================== */}
          <div className="w-full flex-1 flex flex-col justify-between items-start gap-12 sm:gap-16 md:pt-[14vh] lg:pt-[clamp(80px,18vh,185px)]">
            {/* Hero Message */}
            <div className="flex flex-col items-start gap-8 md:gap-[32px] lg:gap-[clamp(28px,2.5vw,48px)] w-full lg:max-w-[clamp(720px,59.5vw,1180px)]">
              {/* Hero Copy */}
              <div className="flex flex-col items-start gap-[16px] lg:gap-[clamp(12px,1vw,20px)] w-full">
                {/* Headline - Scales proportionally with desktop width so it always wraps into the exact 2 lines shown in reference */}
                <h1
                  className="w-full text-[42px] sm:text-[58px] md:text-[68px] lg:text-[clamp(66px,5.625vw,110px)] leading-[1.1] tracking-[-0.03em] text-[#F9F4EC] font-normal"
                  style={{ fontFamily: "'Averia Serif Libre', serif" }}
                >
                  <WaveLetterText
                    lines={[t('hero.headline')]}
                    baseDelay={0.08}
                    charStagger={0.022}
                  />
                </h1>

                {/* Description - Scales proportionally with desktop width */}
                <motion.p
                  variants={{
                    hidden: { opacity: 0, y: 28 },
                    visible: {
                      opacity: 1,
                      y: 0,
                      transition: {
                        duration: 0.9,
                        delay: 0.22,
                        ease: AWWWARDS_EASE,
                      },
                    },
                  }}
                  className="w-full max-w-[679px] lg:max-w-[clamp(510px,42.44vw,840px)] text-[18px] sm:text-[20px] lg:text-[clamp(16.5px,1.375vw,27px)] leading-[1.4] tracking-[-0.03em] text-[#F9F4EC]/90 font-normal"
                  style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                >
                  {t('hero.description')}
                </motion.p>
              </div>

              {/* Actions (Buttons - Width hug, no zoom on hover, no box-shadow, slow Awwwards hover motion) */}
              <motion.div
                variants={{
                  hidden: { opacity: 0, y: 24 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    transition: {
                      duration: 0.85,
                      delay: 0.34,
                      ease: AWWWARDS_EASE,
                    },
                  },
                }}
                className="w-fit flex flex-row flex-wrap items-center gap-[12px] lg:gap-[clamp(10px,0.75vw,16px)]"
              >
                {/* Donate Action Button */}
                <button
                  type="button"
                  onMouseEnter={() => setDonateHoverTick((t) => t + 1)}
                  onClick={() => setActiveActionModal('donate')}
                  className="group flex flex-row justify-between items-center py-[4px] pr-[4px] pl-[16px] lg:pl-[clamp(14px,1vw,20px)] gap-[14px] lg:gap-[clamp(12px,0.875vw,18px)] w-fit h-[52px] lg:h-[clamp(44px,3.25vw,62px)] bg-[#F9F4EC] hover:bg-[#FDFBF2] rounded-[12px] transition-colors duration-300 cursor-pointer focus:outline-none"
                >
                  <span
                    className="relative overflow-hidden py-0.5 w-fit text-left text-[22px] lg:text-[clamp(18px,1.375vw,26px)] leading-[1] tracking-[-0.03em] text-[#115334] font-normal whitespace-nowrap flex items-center"
                    style={{ fontFamily: "'Averia Serif Libre', serif" }}
                  >
                    <motion.span
                      key={donateHoverTick}
                      initial={
                        donateHoverTick > 0
                          ? { y: '-105%', opacity: 0.3 }
                          : false
                      }
                      animate={{ y: '0%', opacity: 1 }}
                      transition={{ duration: 0.85, ease: AWWWARDS_HOVER_EASE }}
                      className="inline-block will-change-transform"
                    >
                      {t('hero.ctaDonate')}
                    </motion.span>
                    {donateHoverTick > 0 && (
                      <motion.span
                        key={`out-${donateHoverTick}`}
                        initial={{ y: '0%', opacity: 1 }}
                        animate={{ y: '105%', opacity: 0 }}
                        transition={{
                          duration: 0.8,
                          ease: AWWWARDS_HOVER_EASE,
                        }}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 inline-block py-0.5 will-change-transform"
                      >
                        {t('hero.ctaDonate')}
                      </motion.span>
                    )}
                  </span>
                  <span className="relative overflow-hidden flex flex-row items-center justify-center w-[52px] lg:w-[clamp(44px,3.25vw,62px)] h-[44px] lg:h-[clamp(36px,2.75vw,54px)] bg-[#115334] rounded-[10px] lg:rounded-[12px] shrink-0">
                    <motion.svg
                      key={donateHoverTick}
                      initial={
                        donateHoverTick > 0
                          ? { x: '-115%', opacity: 0.3 }
                          : false
                      }
                      animate={{ x: '0%', opacity: 1 }}
                      transition={{ duration: 0.85, ease: AWWWARDS_HOVER_EASE }}
                      width="20"
                      height="20"
                      viewBox="0 0 20 20"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      className="w-[20px] h-[20px] lg:w-[clamp(17px,1.25vw,24px)] lg:h-[clamp(17px,1.25vw,24px)] will-change-transform"
                    >
                      <path
                        d="M3.5 10H16.5M16.5 10L11 4.5M16.5 10L11 15.5"
                        stroke="#F9F4EC"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </motion.svg>
                    {donateHoverTick > 0 && (
                      <motion.svg
                        key={`out-icon-${donateHoverTick}`}
                        initial={{ x: '0%', opacity: 1 }}
                        animate={{ x: '115%', opacity: 0 }}
                        transition={{
                          duration: 0.8,
                          ease: AWWWARDS_HOVER_EASE,
                        }}
                        aria-hidden="true"
                        width="20"
                        height="20"
                        viewBox="0 0 20 20"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        className="pointer-events-none absolute w-[20px] h-[20px] lg:w-[clamp(17px,1.25vw,24px)] lg:h-[clamp(17px,1.25vw,24px)] will-change-transform"
                      >
                        <path
                          d="M3.5 10H16.5M16.5 10L11 4.5M16.5 10L11 15.5"
                          stroke="#F9F4EC"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </motion.svg>
                    )}
                  </span>
                </button>

                {/* Join Action Button */}
                <button
                  type="button"
                  onMouseEnter={() => setJoinHoverTick((t) => t + 1)}
                  onClick={() => navigate('/connexion')}
                  className="group box-border flex flex-row justify-between items-center py-[4px] pr-[4px] pl-[16px] lg:pl-[clamp(14px,1vw,20px)] gap-[14px] lg:gap-[clamp(12px,0.875vw,18px)] w-fit h-[52px] lg:h-[clamp(44px,3.25vw,62px)] bg-[#F9F4EC]/[0.05] hover:bg-[#F9F4EC]/[0.12] border border-[#F9F4EC]/35 rounded-[12px] transition-colors duration-300 cursor-pointer focus:outline-none"
                >
                  <span
                    className="relative overflow-hidden py-0.5 w-fit text-left text-[22px] lg:text-[clamp(18px,1.375vw,26px)] leading-[1] tracking-[-0.03em] text-[#F9F4EC] font-normal whitespace-nowrap flex items-center"
                    style={{ fontFamily: "'Averia Serif Libre', serif" }}
                  >
                    <motion.span
                      key={joinHoverTick}
                      initial={
                        joinHoverTick > 0
                          ? { y: '-105%', opacity: 0.3 }
                          : false
                      }
                      animate={{ y: '0%', opacity: 1 }}
                      transition={{ duration: 0.85, ease: AWWWARDS_HOVER_EASE }}
                      className="inline-block will-change-transform"
                    >
                      {t('hero.ctaVolunteer')}
                    </motion.span>
                    {joinHoverTick > 0 && (
                      <motion.span
                        key={`out-${joinHoverTick}`}
                        initial={{ y: '0%', opacity: 1 }}
                        animate={{ y: '105%', opacity: 0 }}
                        transition={{
                          duration: 0.8,
                          ease: AWWWARDS_HOVER_EASE,
                        }}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 inline-block py-0.5 will-change-transform"
                      >
                        {t('hero.ctaVolunteer')}
                      </motion.span>
                    )}
                  </span>
                  <span className="relative overflow-hidden box-border flex flex-row items-center justify-center w-[52px] lg:w-[clamp(44px,3.25vw,62px)] h-[44px] lg:h-[clamp(36px,2.75vw,54px)] bg-[#F9F4EC]/20 border border-[#F9F4EC]/35 rounded-[10px] lg:rounded-[12px] shrink-0">
                    <motion.svg
                      key={joinHoverTick}
                      initial={
                        joinHoverTick > 0
                          ? { x: '-115%', opacity: 0.3 }
                          : false
                      }
                      animate={{ x: '0%', opacity: 1 }}
                      transition={{ duration: 0.85, ease: AWWWARDS_HOVER_EASE }}
                      width="20"
                      height="20"
                      viewBox="0 0 20 20"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      className="w-[20px] h-[20px] lg:w-[clamp(17px,1.25vw,24px)] lg:h-[clamp(17px,1.25vw,24px)] will-change-transform"
                    >
                      <path
                        d="M3.5 10H16.5M16.5 10L11 4.5M16.5 10L11 15.5"
                        stroke="#F9F4EC"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </motion.svg>
                    {joinHoverTick > 0 && (
                      <motion.svg
                        key={`out-icon-${joinHoverTick}`}
                        initial={{ x: '0%', opacity: 1 }}
                        animate={{ x: '115%', opacity: 0 }}
                        transition={{
                          duration: 0.8,
                          ease: AWWWARDS_HOVER_EASE,
                        }}
                        aria-hidden="true"
                        width="20"
                        height="20"
                        viewBox="0 0 20 20"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        className="pointer-events-none absolute w-[20px] h-[20px] lg:w-[clamp(17px,1.25vw,24px)] lg:h-[clamp(17px,1.25vw,24px)] will-change-transform"
                      >
                        <path
                          d="M3.5 10H16.5M16.5 10L11 4.5M16.5 10L11 15.5"
                          stroke="#F9F4EC"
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

            {/* ==================== SUPPORTING INFORMATION (BOTTOM ROW) ==================== */}
            <div className="w-full flex flex-row justify-between items-end gap-8">
              {/* Left: Trust Information */}
              <motion.div
                variants={{
                  hidden: { opacity: 0, y: 26 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    transition: {
                      duration: 0.9,
                      delay: 0.44,
                      ease: AWWWARDS_EASE,
                    },
                  },
                }}
                className="flex flex-col items-start gap-[24px] lg:gap-[clamp(18px,1.5vw,28px)] w-full max-w-[380px] lg:max-w-[clamp(310px,23.75vw,460px)]"
              >
                {/* Support Statement */}
                <p
                  className="w-full text-[16px] lg:text-[clamp(13.5px,1vw,19px)] leading-[1.4] tracking-[-0.03em] text-[#F9F4EC]/90 font-normal"
                  style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                >
                  {t('hero.trustCopy')}
                </p>

                {/* Donor Trust */}
                <div className="flex flex-row flex-wrap sm:flex-nowrap items-center gap-4 sm:gap-[20px] lg:gap-[clamp(16px,1.25vw,24px)] w-full">
                  {/* Donor Avatars (4 overlapping circles) */}
                  <div className="flex flex-row items-center shrink-0">
                    {RESOURCES.donorAvatars.map((avatarUrl, idx) => (
                      <div
                        key={avatarUrl}
                        className={`relative w-[40px] h-[40px] lg:w-[clamp(34px,2.5vw,48px)] lg:h-[clamp(34px,2.5vw,48px)] rounded-full border border-[#F9F4EC] overflow-hidden shrink-0 bg-[#115334] ${
                          idx > 0 ? '-ml-[12px] lg:-ml-[clamp(10px,0.75vw,14px)]' : ''
                        }`}
                        style={{ zIndex: idx + 1 }}
                      >
                        <img
                          src={avatarUrl}
                          alt={`${t('hero.donorAlt')} ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ))}
                  </div>

                  {/* Donor Rating */}
                  <div className="flex flex-col justify-between items-start h-[40px] lg:h-[clamp(34px,2.5vw,48px)] shrink-0">
                    {/* 5 Stars */}
                    <div
                      className="flex flex-row items-center gap-[4px] lg:gap-[clamp(3px,0.25vw,5px)]"
                      aria-label="5 out of 5 stars"
                    >
                      {[0, 1, 2, 3, 4].map((starIndex) => (
                        <svg
                          key={starIndex}
                          width="15"
                          height="14"
                          viewBox="0 0 15 14"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                          className="w-[14.56px] h-[14px] lg:w-[clamp(12.5px,0.91vw,17.5px)] lg:h-[clamp(12px,0.875vw,17px)] shrink-0"
                        >
                          <path
                            d="M7.28 0.2L9.18 4.65L14.01 5.09L10.36 8.27L11.44 13.01L7.28 10.52L3.12 13.01L4.2 8.27L0.55 5.09L5.38 4.65L7.28 0.2Z"
                            fill="#F9F4EC"
                          />
                        </svg>
                      ))}
                    </div>

                    {/* Donor Count */}
                    <span
                      className="text-[14px] lg:text-[clamp(12px,0.875vw,17px)] leading-[1.4] tracking-[-0.03em] text-[#F9F4EC]/90 font-normal whitespace-nowrap"
                      style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                    >
                      {t('hero.donorCount')}
                    </span>
                  </div>
                </div>
              </motion.div>

              {/* Right: Campaigns Stack - Hidden on mobile AND tablet screens (hidden lg:block) */}
              <motion.div
                variants={{
                  hidden: { opacity: 0, y: 32 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    transition: {
                      duration: 0.95,
                      delay: 0.52,
                      ease: AWWWARDS_EASE,
                    },
                  },
                }}
                onMouseEnter={() => setIsCampaignsHovered(true)}
                onMouseLeave={() => setIsCampaignsHovered(false)}
                className="hidden lg:block relative w-[422px] h-[165px] shrink-0 z-20 origin-bottom-right lg:scale-[0.85] xl:scale-[0.95] 2xl:scale-100"
              >
                {/* Invisible hover bridge when expanded so moving cursor across the 16px gaps up to top cards keeps stack open */}
                {isCampaignsHovered && (
                  <div
                    className="absolute left-0 right-0 -top-[285px] bottom-0 z-0"
                    aria-hidden="true"
                  />
                )}

                {RESOURCES.campaigns.map((campaign, index) => {
                  const animState = getCardAnimationProps(
                    index,
                    isCampaignsHovered
                  );

                  const cardTick = cardHoverTicks[campaign.id] || 0;

                  return (
                    <motion.a
                      key={campaign.id}
                      href="#campaigns"
                      onMouseEnter={() =>
                        setCardHoverTicks((prev) => ({
                          ...prev,
                          [campaign.id]: (prev[campaign.id] || 0) + 1,
                        }))
                      }
                      initial={false}
                      animate={animState}
                      transition={{
                        duration: 0.55,
                        ease: AWWWARDS_EASE,
                      }}
                      style={{
                        transformOrigin: 'top center',
                        zIndex: index + 1,
                      }}
                      className="box-border absolute left-0 top-0 w-[422px] h-[136px] p-[8px] gap-[16px] flex flex-row items-center rounded-[12px] border border-[#115334]/10 cursor-pointer no-underline"
                    >
                      {/* Campaign Image (120px x 120px, radius 8px) */}
                      <div className="w-[120px] h-[120px] rounded-[8px] overflow-hidden shrink-0 bg-[#115334]/10">
                        <img
                          src={campaign.image}
                          alt={t(campaign.titleKey)}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>

                      {/* Campaign Details (270px x 120px) */}
                      <div className="flex flex-col justify-between items-start py-[4px] w-[270px] h-[120px] shrink-0">
                        {/* Campaign Title */}
                        <h3
                          className="w-[250px] h-[58px] text-[22px] leading-[1.2] tracking-[-0.03em] text-[#115334] font-normal line-clamp-2"
                          style={{
                            fontFamily: "'Averia Serif Libre', serif",
                          }}
                        >
                          {t(campaign.titleKey)}
                        </h3>

                        {/* Campaign Status Row (CSS selector 3) */}
                        <div
                          onMouseEnter={() =>
                            setCardHoverTicks((prev) => ({
                              ...prev,
                              [campaign.id]: (prev[campaign.id] || 0) + 1,
                            }))
                          }
                          className="flex flex-row justify-between items-center w-[215px] h-[20px] overflow-hidden"
                        >
                          <span
                            className="relative overflow-hidden w-[115px] h-[18px] text-[16px] leading-[1] tracking-[-0.03em] text-[#115334] font-normal whitespace-nowrap flex items-center"
                            style={{
                              fontFamily: "'Averia Serif Libre', serif",
                            }}
                          >
                            <motion.span
                              key={cardTick}
                              initial={
                                cardTick > 0
                                  ? { y: '-105%', opacity: 0.3 }
                                  : false
                              }
                              animate={{ y: '0%', opacity: 1 }}
                              transition={{
                                duration: 0.85,
                                ease: AWWWARDS_HOVER_EASE,
                              }}
                              className="inline-block will-change-transform"
                            >
                              {t('campaigns.status')}
                            </motion.span>
                            {cardTick > 0 && (
                              <motion.span
                                key={`out-${cardTick}`}
                                initial={{ y: '0%', opacity: 1 }}
                                animate={{ y: '105%', opacity: 0 }}
                                transition={{
                                  duration: 0.8,
                                  ease: AWWWARDS_HOVER_EASE,
                                }}
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 inline-flex items-center will-change-transform"
                              >
                                {t('campaigns.status')}
                              </motion.span>
                            )}
                          </span>

                          {/* Primary Arrow Right */}
                          <span className="relative overflow-hidden w-[16px] h-[16px] flex items-center justify-center shrink-0">
                            <motion.svg
                              key={cardTick}
                              initial={
                                cardTick > 0
                                  ? { x: '-115%', opacity: 0.3 }
                                  : false
                              }
                              animate={{ x: '0%', opacity: 1 }}
                              transition={{
                                duration: 0.85,
                                ease: AWWWARDS_HOVER_EASE,
                              }}
                              width="16"
                              height="16"
                              viewBox="0 0 16 16"
                              fill="none"
                              xmlns="http://www.w3.org/2000/svg"
                              className="w-[16px] h-[16px] will-change-transform"
                            >
                              <path
                                d="M2.5 8H13.5M13.5 8L9 3.5M13.5 8L9 12.5"
                                stroke="#115334"
                                strokeWidth="1.9"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </motion.svg>
                            {cardTick > 0 && (
                              <motion.svg
                                key={`out-icon-${cardTick}`}
                                initial={{ x: '0%', opacity: 1 }}
                                animate={{ x: '115%', opacity: 0 }}
                                transition={{
                                  duration: 0.8,
                                  ease: AWWWARDS_HOVER_EASE,
                                }}
                                aria-hidden="true"
                                width="16"
                                height="16"
                                viewBox="0 0 16 16"
                                fill="none"
                                xmlns="http://www.w3.org/2000/svg"
                                className="pointer-events-none absolute w-[16px] h-[16px] will-change-transform"
                              >
                                <path
                                  d="M2.5 8H13.5M13.5 8L9 3.5M13.5 8L9 12.5"
                                  stroke="#115334"
                                  strokeWidth="1.9"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </motion.svg>
                            )}
                          </span>
                        </div>
                      </div>
                    </motion.a>
                  );
                })}
              </motion.div>
            </div>
          </div>
        </div>

        {/* Interactive Modal for "{t('hero.ctaDonate')}" / "Join us now" so buttons have real working handlers */}
        <AnimatePresence>
          {activeActionModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={handleCloseModal}
              className="fixed inset-0 z-50 bg-[#010D08]/70 backdrop-blur-xs flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                transition={{ duration: 0.35, ease: AWWWARDS_EASE }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[460px] bg-[#F9F4EC] text-[#115334] rounded-[12px] p-6 sm:p-8 flex flex-col gap-5 border border-[#115334]/15"
              >
                <div className="flex items-start justify-between gap-4">
                  <h2
                    className="text-[28px] leading-[1.15] tracking-[-0.03em] font-normal text-[#115334]"
                    style={{ fontFamily: "'Averia Serif Libre', serif" }}
                  >
                    {activeActionModal === 'donate'
                      ? t('modal.donateTitle')
                      : t('modal.volunteerTitle')}
                  </h2>
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    aria-label="Close modal"
                    className="text-[#115334]/70 hover:text-[#115334] p-1 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <p
                  className="text-[16px] leading-[1.4] tracking-[-0.03em] text-[#115334]/85"
                  style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                >
                  {activeActionModal === 'donate'
                    ? t('modal.donateSubtitle')
                    : t('modal.volunteerSubtitle')}
                </p>

                <p
                  role="note"
                  className="text-sm text-[#115334]"
                >
                  {t('publicForms.notice')}
                </p>

                {formPending ? (
                  <p
                    className="text-[18px] leading-[1.35] tracking-[-0.02em] text-[#115334] text-center"
                    style={{ fontFamily: "'Averia Serif Libre', serif" }}
                  >
                    {formPending}
                  </p>
                ) : formSubmitted ? (
                  <div className="flex flex-col items-center gap-4 py-4">
                    <p
                      className="text-[20px] leading-[1.3] tracking-[-0.02em] text-[#115334] text-center"
                      style={{ fontFamily: "'Averia Serif Libre', serif" }}
                    >
                      {activeActionModal === 'donate'
                        ? t('modal.successDonateText')
                        : t('modal.successVolunteerText')}
                    </p>
                    {activeActionModal === 'donate' ? (
                      <button
                        type="button"
                        onClick={() => {
                          handleCloseModal();
                          navigate('/donateur');
                        }}
                        className="w-full h-[48px] bg-[#115334] text-[#F9F4EC] rounded-[10px] text-[20px] tracking-[-0.03em] cursor-pointer transition-opacity hover:opacity-95"
                        style={{ fontFamily: "'Averia Serif Libre', serif" }}
                      >
                        {t('modal.goAdmin')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleCloseModal}
                        className="w-full h-[48px] bg-[#115334] text-[#F9F4EC] rounded-[10px] text-[20px] tracking-[-0.03em] cursor-pointer transition-opacity hover:opacity-95"
                        style={{ fontFamily: "'Averia Serif Libre', serif" }}
                      >
                        {t('modal.close')}
                      </button>
                    )}
                  </div>
                ) : (
                  <form
                    onSubmit={handleModalSubmit}
                    className="flex flex-col gap-3"
                  >
                    <input
                      type="text"
                      required
                      value={formFullName}
                      onChange={(e) => setFormFullName(e.target.value)}
                      aria-label={t('modal.name')}
                      placeholder={t('modal.name')}
                      className="w-full h-[46px] px-4 rounded-[8px] bg-[#FDFBF2] border border-[#115334]/25 text-[#115334] placeholder:text-[#115334]/50 text-[15px] focus:outline-none focus:border-[#115334]"
                    />
                    <input
                      type="email"
                      required
                      value={formEmail}
                      onChange={(e) => setFormEmail(e.target.value)}
                      aria-label={t('modal.email')}
                      placeholder={t('modal.email')}
                      className="w-full h-[46px] px-4 rounded-[8px] bg-[#FDFBF2] border border-[#115334]/25 text-[#115334] placeholder:text-[#115334]/50 text-[15px] focus:outline-none focus:border-[#115334]"
                    />
                    {activeActionModal === 'donate' && (
                      <div className="grid grid-cols-3 gap-2 pt-1">
                        {[t('modal.amount1'), t('modal.amount2'), t('modal.amount3')].map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => setFormAmount(amt)}
                            className={`h-[40px] rounded-[8px] bg-[#FDFBF2] border text-[16px] transition-colors cursor-pointer ${
                              formAmount === amt
                                ? 'bg-[#115334] text-[#F9F4EC] border-[#115334]'
                                : 'border-[#115334]/25 text-[#115334] hover:bg-[#115334] hover:text-[#F9F4EC]'
                            }`}
                            style={{
                              fontFamily: "'Averia Serif Libre', serif",
                            }}
                          >
                            {amt}
                          </button>
                        ))}
                      </div>
                    )}
                    {formError && (
                      <p className="text-[13px] text-red-700 bg-red-50 border border-red-200 rounded-[8px] px-3 py-2">
                        {formError}
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={formSubmitting}
                      className="mt-2 w-full h-[48px] bg-[#115334] text-[#F9F4EC] rounded-[10px] text-[20px] tracking-[-0.03em] cursor-pointer transition-opacity hover:opacity-95 disabled:opacity-60 disabled:cursor-not-allowed"
                      style={{ fontFamily: "'Averia Serif Libre', serif" }}
                    >
                      {formSubmitting
                        ? t('modal.submitting')
                        : activeActionModal === 'donate'
                          ? t('modal.donate')
                          : t('modal.volunteer')}
                    </button>
                  </form>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.section>
    </>
  );
}
