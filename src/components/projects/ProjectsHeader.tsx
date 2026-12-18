import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Menu, Pause, Play, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '@/i18n/LanguageContext';
import { useContent } from '@/components/content/contentContext';
import './ProjectsHeader.css';

const VIDEOS = {
  background:
    'https://cdn.jiro.build/Auro/ConsuTech/All%20Images/header%20bg.mp4',
  card: 'https://cdn.jiro.build/Auro/ConsuTech/All%20Images/header%20right%20card.mp4',
};
const ease = [0.16, 1, 0.3, 1] as const;
const themes = [
  'environment',
  'education',
  'water',
  'health',
  'solidarity',
] as const;

function AnimatedHoverText({ text }: { text: string }) {
  return (
    <span className="relative inline-flex overflow-hidden" aria-label={text}>
      {Array.from(text).map((char, index) => (
        <span
          key={index}
          aria-hidden="true"
          className="relative inline-block overflow-hidden whitespace-pre"
        >
          <motion.span
            className="inline-block"
            variants={{ initial: { y: 0 }, hovered: { y: '100%' } }}
            transition={{ duration: 0.4, ease, delay: index * 0.02 }}
          >
            {char}
          </motion.span>
          <motion.span
            className="absolute left-0 top-0 inline-block"
            variants={{ initial: { y: '-100%' }, hovered: { y: 0 } }}
            transition={{ duration: 0.4, ease, delay: index * 0.02 }}
          >
            {char}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

export default function ProjectsHeader() {
  const { campaigns } = useContent();
  const CAMPAIGNS = campaigns.map((record) => record.item);
  const { t } = useLanguage();
  const reducedMotion = useReducedMotion();
  const [menuOpen, setMenuOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [ambientPlaying, setAmbientPlaying] = useState(!reducedMotion);
  const [videoError, setVideoError] = useState(false);
  const backgroundRef = useRef<HTMLVideoElement>(null);
  const cardRef = useRef<HTMLVideoElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const video = backgroundRef.current;
    if (!video) return;
    video.playbackRate = 0.4;
    if (ambientPlaying) {
      void video.play().catch(() => setAmbientPlaying(false));
    } else {
      video.pause();
    }
  }, [ambientPlaying]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen]);

  const toggleVideo = async () => {
    const video = cardRef.current;
    if (!video) return;
    if (video.paused) {
      try {
        await video.play();
      } catch {
        setIsPlaying(false);
      }
    } else {
      video.pause();
    }
  };

  const navItems = [
    { label: t('footer.nav.home'), href: '/' },
    { label: t('nav.campaigns'), href: '/campagnes' },
    { label: t('projects.title'), href: '#project-list' },
    { label: t('nav.about'), href: '/#about' },
    { label: t('nav.contacts'), href: '/#footer' },
  ];
  const columnVariants = (x: number) => ({
    hidden: { x: reducedMotion ? 0 : x, opacity: 0 },
    visible: {
      x: 0,
      opacity: 1,
      transition: { duration: reducedMotion ? 0 : 1, ease },
    },
  });
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="projects-header relative w-full overflow-hidden bg-[#1B1A1B] text-white">
      <div className="relative isolate flex w-full flex-col overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-[#1B1A1B]"
        >
          <video
            ref={backgroundRef}
            src={VIDEOS.background}
            autoPlay={!reducedMotion}
            loop
            muted
            playsInline
            className="h-full w-full object-cover opacity-60 brightness-[0.6]"
          />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(27,26,27,0.25)_0%,rgba(27,26,27,0.15)_48%,#1B1A1B_100%)]" />
        </div>

        <nav
          aria-label={t('projects.navigation')}
          className="relative flex h-20 items-center justify-between gap-6 border-b border-white/10 px-6 md:px-12 lg:px-16"
        >
          <Link
            to="/"
            className="flex shrink-0 items-center gap-3"
            aria-label={`Amour Solidarité Mondial — ${t('footer.nav.home')}`}
          >
            <img
              src="/favicon.svg"
              alt=""
              className="h-10 w-10 rounded-full bg-white p-1.5"
            />
            <span className="font-['Bebas_Neue'] text-[22px] leading-[0.95] tracking-wide sm:text-[26px]">
              Amour Solidarité
              <br />
              <span className="text-[#FC640F]">Mondial</span>
            </span>
          </Link>
          <div className="hidden items-center gap-8 xl:flex">
            <ul className="flex items-center gap-6">
              {navItems.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className="text-sm text-white/90 transition-colors hover:text-[#FC640F]"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
            <motion.a
              href="/#footer"
              initial="initial"
              whileHover="hovered"
              whileFocus="hovered"
              className="inline-flex items-center justify-center overflow-hidden rounded-full bg-white px-8 py-3 text-base font-bold text-[#1B1A1B] transition-colors hover:bg-[#FC640F]"
            >
              <AnimatedHoverText text={t('projects.contact')} />
            </motion.a>
          </div>
          <button
            ref={menuButtonRef}
            type="button"
            aria-label={menuOpen ? t('space.close') : t('space.menu')}
            aria-expanded={menuOpen}
            aria-controls="projects-mobile-nav"
            onClick={() => setMenuOpen((open) => !open)}
            className="p-2 transition-colors hover:text-[#FC640F] xl:hidden"
          >
            {menuOpen ? <X /> : <Menu />}
          </button>
        </nav>

        <AnimatePresence>
          {menuOpen && (
            <motion.nav
              id="projects-mobile-nav"
              aria-label={t('projects.navigation')}
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: reducedMotion ? 0 : 0.25 }}
              className="absolute left-0 top-20 z-50 w-full border-b border-white/10 bg-[#1B1A1B]/95 px-6 py-6 shadow-2xl backdrop-blur-md md:px-12 xl:hidden"
            >
              <ul className="flex flex-col gap-3">
                {navItems.map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      onClick={closeMenu}
                      className="block border-b border-white/10 py-2 text-white transition-colors hover:text-[#FC640F]"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
                <li className="pt-3">
                  <a
                    href="/#footer"
                    onClick={closeMenu}
                    className="flex justify-center rounded-full bg-white px-6 py-3 font-bold text-[#1B1A1B]"
                  >
                    {t('projects.contact')}
                  </a>
                </li>
              </ul>
            </motion.nav>
          )}
        </AnimatePresence>

        <div className="mt-[60px] flex items-center justify-between gap-4 px-6 md:px-12 lg:px-16">
          <div className="flex items-center gap-3">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span
                className={`absolute inline-flex h-full w-full rounded-full bg-[#FC640F] opacity-75 ${ambientPlaying ? 'motion-safe:animate-ping' : ''}`}
              />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#FC640F]" />
            </span>
            <span className="text-sm font-medium uppercase tracking-[1px]">
              {t('projects.title')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setAmbientPlaying((playing) => !playing)}
            aria-label={
              ambientPlaying
                ? t('projects.pauseAnimations')
                : t('projects.playAnimations')
            }
            className="rounded-full border border-white/20 p-2 text-white/70 transition-colors hover:border-[#FC640F] hover:text-[#FC640F]"
          >
            {ambientPlaying ? <Pause size={16} /> : <Play size={16} />}
          </button>
        </div>

        <div className="mt-[100px] flex w-full flex-col items-center justify-between gap-12 px-6 pb-[120px] md:px-12 lg:mt-[290px] lg:flex-row lg:px-16">
          <motion.div
            variants={columnVariants(-80)}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.1 }}
            className="flex w-full min-w-0 flex-col items-start gap-8 lg:w-[58%] xl:max-w-[790px]"
          >
            <div className="flex flex-col items-start gap-4">
              <h1 className="font-['Bebas_Neue'] text-5xl font-normal leading-none tracking-tight sm:text-6xl md:text-7xl lg:text-[5.4vw] xl:text-[82px] xl:leading-[92px]">
                {[t('projects.heading1'), t('projects.heading2')].map(
                  (line, index) => (
                    <motion.span
                      key={line}
                      initial={{
                        opacity: 0,
                        y: reducedMotion ? 0 : 30,
                        filter: reducedMotion ? 'none' : 'blur(4px)',
                      }}
                      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                      viewport={{ once: true }}
                      transition={{
                        duration: reducedMotion ? 0 : 0.8,
                        delay: index * 0.1,
                        ease,
                      }}
                      className={
                        index === 1
                          ? 'block bg-gradient-to-r from-white via-white/90 to-[#FC640F] bg-clip-text text-transparent'
                          : 'block'
                      }
                    >
                      {line}
                    </motion.span>
                  ),
                )}
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-white/80 xl:text-lg">
                {t('cta.card.3.description')}
              </p>
            </div>
            <motion.a
              href="#project-list"
              initial="initial"
              whileHover="hovered"
              whileFocus="hovered"
              className="group inline-flex max-w-full items-center justify-center gap-2 overflow-hidden rounded-full bg-white px-5 py-3 text-xs font-bold leading-7 text-[#1B1A1B] transition-colors hover:bg-[#FC640F] sm:text-lg"
            >
              <AnimatedHoverText text={t('cta.card.3.button')} />
              <ArrowRight
                aria-hidden="true"
                className="h-6 w-6 shrink-0 transition-transform group-hover:translate-x-1"
              />
            </motion.a>
          </motion.div>

          <motion.div
            variants={columnVariants(80)}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.1 }}
            className="relative flex w-full max-w-[480px] items-center justify-center rounded-2xl border border-white/10 bg-white/10 p-1.5 backdrop-blur-[5px] sm:p-2.5 lg:w-[38%]"
          >
            <div className="relative flex aspect-[460/292] w-full items-center justify-center overflow-hidden rounded-xl bg-[#1B1A1B]">
              <video
                ref={cardRef}
                src={VIDEOS.card}
                poster={CAMPAIGNS[0]?.image}
                autoPlay={!reducedMotion}
                loop
                muted
                playsInline
                preload="metadata"
                aria-label={t('projects.videoTitle')}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onError={() => {
                  setIsPlaying(false);
                  setVideoError(true);
                }}
                className="h-full w-full object-cover"
              />
              {!videoError && (
                <button
                  type="button"
                  onClick={() => void toggleVideo()}
                  aria-label={
                    isPlaying
                      ? t('projects.pauseVideo')
                      : t('projects.playVideo')
                  }
                  className="absolute flex h-[62px] w-[62px] items-center justify-center rounded-full bg-[#1B1A1B]/80 text-white transition-all hover:scale-105 hover:bg-[#FC640F] active:scale-95"
                >
                  {isPlaying ? (
                    <Pause className="h-6 w-6 fill-current" />
                  ) : (
                    <Play className="h-6 w-6 translate-x-0.5 fill-current" />
                  )}
                </button>
              )}
              {videoError && (
                <p
                  role="status"
                  className="absolute inset-x-0 bottom-0 bg-[#1B1A1B]/90 p-3 text-center text-sm"
                >
                  {t('projects.videoUnavailable')}
                </p>
              )}
            </div>
          </motion.div>
        </div>
      </div>

      <div
        className="projects-ticker relative overflow-hidden border-b border-white/10 bg-[#1B1A1B] py-6 xl:py-8"
        style={
          {
            '--ticker-play-state': ambientPlaying ? 'running' : 'paused',
          } as CSSProperties
        }
      >
        <div className="projects-ticker-track flex w-max">
          {[0, 1, 2].map((copy) => (
            <ul
              key={copy}
              aria-hidden={copy !== 0 ? true : undefined}
              className="flex shrink-0 items-center gap-10 pr-10"
            >
              {themes.map((theme) => (
                <li key={theme} className="flex shrink-0 items-center gap-6">
                  <img
                    src={
                      CAMPAIGNS.find((campaign) => campaign.category === theme)
                        ?.image
                    }
                    alt=""
                    loading="lazy"
                    className="h-[70px] w-[110px] rounded-lg object-cover sm:h-[89px] sm:w-[140px] xl:h-[108px] xl:w-[170px]"
                  />
                  <span className="whitespace-nowrap font-['Bebas_Neue'] text-3xl uppercase leading-none sm:text-4xl xl:text-[56px]">
                    {t(`campaigns.cat.${theme}`)}
                    <span aria-hidden="true" className="ml-6 text-[#FC640F]">
                      ↗
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </header>
  );
}
