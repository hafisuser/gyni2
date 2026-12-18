import React, { useRef, useState } from 'react';
import { motion, AnimatePresence, useInView } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { sendAccountConfirmationEmail } from '@/lib/mail';
import { useLanguage } from '@/i18n/LanguageContext';

/**
 * Self-contained resources (Fonts, Free Image Links, and Niche Donation Data)
 * All resources are stored inside Donation.tsx so the component works standalone on any platform.
 * Palette (aligned with the site design): darkGreen #115334, lightBg #F9F4EC, lightAltBg #FDFBF2
 */
const RESOURCES = {
  googleFontsUrl:
    'https://fonts.googleapis.com/css2?family=Averia+Serif+Libre:ital,wght@0,400;0,700;1,400;1,700&family=Instrument+Sans:ital,wght@0,400..700;1,400..700&display=swap',
  // Full-bleed background video for Donation section
  backgroundVideo:
    'https://cdn.jiro.build/Giniya/All%20Images/giniya%20donation%20bg.mp4',
};

interface DonationPlan {
  id: string;
  amount: number;
  label: string;
  description: string;
}

const DONATION_PLANS: DonationPlan[] = [
  {
    id: 'plan-20',
    amount: 20,
    label: '',
    description: '',
  },
  {
    id: 'plan-40',
    amount: 40,
    label: '',
    description: '',
  },
  {
    id: 'plan-100',
    amount: 100,
    label: '',
    description: '',
  },
];

type FrequencyType = 'monthly' | 'one-time';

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

export default function Donation() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { createDonorAccount } = useAuth();
  const sectionRef = useRef<HTMLElement>(null);
  const isInView = useInView(sectionRef, { once: false, amount: 0.2 });

  // Default selected plan is the third one (matching the reference image)
  const [selectedPlanId, setSelectedPlanId] = useState<string>('plan-100');
  const [frequency, setFrequency] = useState<FrequencyType>('monthly');
  const [isCustomOpen, setIsCustomOpen] = useState<boolean>(false);
  const [customAmount, setCustomAmount] = useState<string>('');
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
  // Mode distant : demande de compte enregistrée, en attente de validation.
  const [pendingRequest, setPendingRequest] = useState<string | null>(null);
  const [checkoutHoverTick, setCheckoutHoverTick] = useState<number>(0);
  // Coordonnées du donateur (creation automatique du compte)
  const [formName, setFormName] = useState<string>('');
  const [formEmail, setFormEmail] = useState<string>('');
  const [paying, setPaying] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Plans with i18n-translated labels and descriptions
  const plans: DonationPlan[] = DONATION_PLANS.map((plan, idx) => ({
    ...plan,
    label: t(`donation.plan.${idx + 1}.label`),
    description: t(`donation.plan.${idx + 1}.description`),
  }));

  const activePlan = plans.find((p) => p.id === selectedPlanId);

  const handleSelectPlan = (planId: string) => {
    setSelectedPlanId(planId);
    setIsCustomOpen(false);
    setIsSubmitted(false);
    setPendingRequest(null);
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formName.trim() || !formEmail.trim()) {
      setFormError(t('donation.errorRequired'));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formEmail.trim())) {
      setFormError(t('donation.errorEmail'));
      return;
    }

    setPaying(true);
    // 1) Paiement simule
    await new Promise((resolve) => setTimeout(resolve, 1200));

    // 2) Creation du compte (mode distant : demande en attente de validation)
    const created = await createDonorAccount({
      name: formName,
      email: formEmail,
    });
    if (!created.ok) {
      setPaying(false);
      setFormError(created.error || t('donation.error'));
      return;
    }

    if (created.pending) {
      setPaying(false);
      setPendingRequest(created.message ?? t('donation.success'));
      return;
    }

    // 3) Email de confirmation
    await sendAccountConfirmationEmail({
      email: formEmail.trim(),
      name: formName.trim(),
      amount: activePlan?.amount || 0,
      frequency: frequency === 'monthly' ? 'mensuel' : 'unique',
    });

    setPaying(false);
    setIsSubmitted(true);
    // Redirection vers l'espace donateur apres la confirmation
    setTimeout(() => {
      navigate('/donateur');
    }, 1400);
  };

  return (
    <>
      {/* Self-contained Google Fonts link so Donation.tsx never loses typography on any platform */}
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link
        rel="preconnect"
        href="https://fonts.gstatic.com"
        crossOrigin="anonymous"
      />
      <link href={RESOURCES.googleFontsUrl} rel="stylesheet" />

      <section
        id="donate"
        ref={sectionRef}
        className="relative z-30 w-full min-h-[820px] lg:min-h-[900px] bg-[#115334] overflow-hidden select-none flex items-stretch"
        style={{ fontFamily: "'Instrument Sans', sans-serif" }}
      >
        {/* ==================== FULL-BLEED BACKGROUND VIDEO & OVERLAY ==================== */}
        <div className="absolute inset-0 z-0 w-full h-full pointer-events-none">
          <video
            src={RESOURCES.backgroundVideo}
            autoPlay
            loop
            muted
            playsInline
            className="w-full h-full object-cover object-center scale-[1.02]"
          />
          {/* Warm dark overlay matching the reference atmospheric contrast */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, rgba(1, 13, 8, 0.52) 0%, rgba(1, 13, 8, 0.36) 45%, rgba(1, 13, 8, 0.56) 100%)',
            }}
          />
        </div>

        {/* ==================== INNER CONTAINER (90PX DESKTOP PADDING) ==================== */}
        <div className="relative z-10 w-full flex flex-col lg:flex-row justify-between items-start lg:items-end px-5 sm:px-8 md:px-12 lg:px-[90px] py-14 sm:py-16 lg:py-[68px] gap-12 lg:gap-10">
          {/* ==================== BOTTOM-LEFT HEADLINE ==================== */}
          <motion.div
            initial={{ opacity: 0, y: 40, filter: 'blur(6px)' }}
            animate={
              isInView
                ? { opacity: 1, y: 0, filter: 'blur(0px)' }
                : { opacity: 0, y: 40, filter: 'blur(6px)' }
            }
            transition={{
              duration: 0.75,
              delay: 0.08,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="flex flex-col items-start lg:pb-2"
          >
            <h2
              className="text-[44px] sm:text-[56px] md:text-[62px] lg:text-[clamp(56px,4.5vw,72px)] leading-[0.98] tracking-[-0.03em] font-bold text-[#F9F4EC] drop-shadow-[0_4px_24px_rgba(1,13,8,0.35)]"
              style={{ fontFamily: "'Averia Serif Libre', serif" }}
            >
              <WaveLetterText
                lines={[t('donation.headline.1'), t('donation.headline.2')]}
                baseDelay={0.06}
                charStagger={0.028}
              />
            </h2>
          </motion.div>

          {/* ==================== RIGHT DONATION FORM CARD ==================== */}
          <motion.form
            onSubmit={handleCheckout}
            initial={{ opacity: 0, y: 44, filter: 'blur(8px)' }}
            animate={
              isInView
                ? { opacity: 1, y: 0, filter: 'blur(0px)' }
                : { opacity: 0, y: 44, filter: 'blur(8px)' }
            }
            transition={{
              duration: 0.8,
              delay: 0.16,
              ease: [0.22, 1, 0.36, 1],
            }}
            style={{
              background:
                'linear-gradient(135deg, rgba(255, 255, 255, 0.18) 0%, rgba(249, 244, 236, 0.05) 42%, rgba(249, 244, 236, 0.02) 68%, rgba(255, 255, 255, 0.14) 100%)',
              backdropFilter: 'blur(5px) saturate(165%) brightness(1.04)',
              WebkitBackdropFilter:
                'blur(5px) saturate(165%) brightness(1.04)',
              boxShadow:
                '0 24px 56px rgba(1, 13, 8, 0.36), inset 0 1.5px 1.5px rgba(255, 255, 255, 0.65), inset 0 -1px 1.5px rgba(255, 255, 255, 0.28), inset 1px 0 1.5px rgba(255, 255, 255, 0.35), inset 0 0 28px rgba(249, 244, 236, 0.07)',
            }}
            className="w-full lg:w-[clamp(500px,43.5vw,696px)] rounded-[20px] border border-white/45 p-6 sm:p-8 lg:p-[42px] flex flex-col justify-between gap-7 lg:gap-[32px]"
          >
            {/* ---------- 1. CHOOSE A DONATION PLAN ---------- */}
            <div className="flex flex-col items-start w-full">
              <h3
                className="text-[19px] sm:text-[21px] leading-[1.3] tracking-[-0.02em] font-normal text-[#F9F4EC] mb-[16px]"
                style={{ fontFamily: "'Instrument Sans', sans-serif" }}
              >
                {t('donation.plan.label')}
              </h3>

              {/* 3 Tier Option Cards */}
              <div className="flex flex-col gap-[14px] w-full">
                {plans.map((plan) => {
                  const isSelected = !isCustomOpen && selectedPlanId === plan.id;

                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => handleSelectPlan(plan.id)}
                      className={`group w-full min-h-[82px] sm:min-h-[88px] rounded-[12px] px-5 sm:px-7 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-6 text-left transition-all duration-300 cursor-pointer border ${
                        isSelected
                          ? 'bg-[#115334] border-[#F9F4EC]/45 shadow-[0_10px_28px_rgba(1,13,8,0.3)]'
                          : 'bg-[#FDFBF2] border-[#115334]/15 hover:border-[#115334]/40'
                      }`}
                    >
                      {/* Left: Radio Indicator + Price Amount */}
                      <div className="flex flex-row items-center gap-4 shrink-0 min-w-[140px]">
                        <span
                          className={`w-[22px] h-[22px] rounded-full shrink-0 transition-all duration-200 ${
                            isSelected
                              ? 'border-[6px] border-[#F9F4EC] bg-[#115334]'
                              : 'border-[1.8px] border-[#115334] bg-transparent group-hover:border-[#115334]'
                          }`}
                        />
                        <span
                          className={`text-[32px] sm:text-[38px] leading-[1] tracking-[-0.03em] font-normal transition-colors duration-200 ${
                            isSelected ? 'text-[#F9F4EC]' : 'text-[#115334]'
                          }`}
                          style={{ fontFamily: "'Averia Serif Libre', serif" }}
                        >
                          {plan.label}
                        </span>
                      </div>

                      {/* Right: Niche NGO Impact Description */}
                      <p
                        className={`w-full sm:max-w-[330px] text-[14px] sm:text-[15px] leading-[1.4] tracking-[-0.02em] font-normal transition-colors duration-200 ${
                          isSelected
                            ? 'text-[#F9F4EC]/90'
                            : 'text-[#115334]/80'
                        }`}
                        style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                      >
                        {plan.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Custom Donation Option Toggle & Input */}
              <div className="w-full flex flex-col items-end mt-[14px]">
                <button
                  type="button"
                  onClick={() => {
                    setIsCustomOpen((prev) => !prev);
                    setIsSubmitted(false);
                  }}
                  className="text-[14px] sm:text-[15px] leading-[1.3] tracking-[-0.02em] text-[#F9F4EC]/90 hover:text-[#F9F4EC] underline underline-offset-4 cursor-pointer transition-colors"
                  style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                >
                  {t('donation.customToggle')}
                </button>

                <AnimatePresence initial={false}>
                  {isCustomOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0, marginTop: 0 }}
                      animate={{ opacity: 1, height: 'auto', marginTop: 12 }}
                      exit={{ opacity: 0, height: 0, marginTop: 0 }}
                      transition={{ duration: 0.25 }}
                      className="w-full overflow-hidden"
                    >
                      <div className="w-full rounded-[12px] bg-[#115334] border border-[#F9F4EC]/45 px-5 py-3.5 flex items-center justify-between gap-4">
                        <label
                          htmlFor="custom-donation-input"
                          className="text-[15px] text-[#F9F4EC]/90 font-medium whitespace-nowrap"
                        >
                          {t('donation.customLabel')}
                        </label>
                        <div className="flex items-center gap-2 bg-[#FDFBF2] rounded-[8px] px-3 py-1.5 w-full max-w-[200px]">
                          <span
                            className="text-[22px] text-[#115334]"
                            style={{
                              fontFamily: "'Averia Serif Libre', serif",
                            }}
                          >
                            {t('donation.currency')}
                          </span>
                          <input
                            id="custom-donation-input"
                            type="number"
                            min="1"
                            placeholder="150"
                            value={customAmount}
                            onChange={(e) => {
                              setCustomAmount(e.target.value);
                              setIsSubmitted(false);
                            }}
                            className="w-full bg-transparent text-[20px] text-[#115334] focus:outline-none"
                            style={{
                              fontFamily: "'Averia Serif Libre', serif",
                            }}
                          />
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* ---------- 2. CHOOSE A DONATION FREQUENCY ---------- */}
            <div className="flex flex-col items-start w-full">
              <h3
                className="text-[19px] sm:text-[21px] leading-[1.3] tracking-[-0.02em] font-normal text-[#F9F4EC] mb-[16px]"
                style={{ fontFamily: "'Instrument Sans', sans-serif" }}
              >
                {t('donation.frequency.label')}
              </h3>

              <div className="w-full h-[64px] sm:h-[68px] rounded-[12px] overflow-hidden border border-[#F9F4EC]/40 grid grid-cols-2">
                {/* Monthly Option */}
                <button
                  type="button"
                  onClick={() => {
                    setFrequency('monthly');
                    setIsSubmitted(false);
                  }}
                  className={`flex flex-row items-center justify-center gap-3.5 h-full px-4 transition-all duration-200 cursor-pointer ${
                    frequency === 'monthly'
                      ? 'bg-[#115334] text-[#F9F4EC]'
                      : 'bg-[#FDFBF2] text-[#115334] hover:bg-[#F9F4EC]'
                  }`}
                >
                  <span
                    className={`w-[22px] h-[22px] rounded-full shrink-0 transition-all duration-200 ${
                      frequency === 'monthly'
                        ? 'border-[6px] border-[#F9F4EC] bg-[#115334]'
                        : 'border-[1.8px] border-[#115334] bg-transparent'
                    }`}
                  />
                  <span
                    className="text-[15px] sm:text-[16px] leading-[1.3] tracking-[-0.02em] font-normal"
                    style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                  >
                    {t('donation.monthly')}
                  </span>
                </button>

                {/* One Time Option */}
                <button
                  type="button"
                  onClick={() => {
                    setFrequency('one-time');
                    setIsSubmitted(false);
                  }}
                  className={`flex flex-row items-center justify-center gap-3.5 h-full px-4 transition-all duration-200 cursor-pointer ${
                    frequency === 'one-time'
                      ? 'bg-[#115334] text-[#F9F4EC]'
                      : 'bg-[#FDFBF2] text-[#115334] hover:bg-[#F9F4EC]'
                  }`}
                >
                  <span
                    className={`w-[22px] h-[22px] rounded-full shrink-0 transition-all duration-200 ${
                      frequency === 'one-time'
                        ? 'border-[6px] border-[#F9F4EC] bg-[#115334]'
                        : 'border-[1.8px] border-[#115334] bg-transparent'
                    }`}
                  />
                  <span
                    className="text-[15px] sm:text-[16px] leading-[1.3] tracking-[-0.02em] font-normal"
                    style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                  >
                    {t('donation.oneTime')}
                  </span>
                </button>
              </div>
            </div>

            {/* ---------- 3. DONATEUR INFO (CREATION AUTOMATIQUE DU COMPTE) ---------- */}
            <div className="flex flex-col items-start w-full">
              <h3
                className="text-[19px] sm:text-[21px] leading-[1.3] tracking-[-0.02em] font-normal text-[#F9F4EC] mb-[16px]"
                style={{ fontFamily: "'Instrument Sans', sans-serif" }}
              >
                {t('donation.contactLabel')}
              </h3>
              <p
                role="note"
                className="mb-4 text-sm text-[#F9F4EC]"
              >
                {t('publicForms.notice')}
              </p>

              <div className="w-full flex flex-col gap-3">
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => {
                    setFormName(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  aria-label={t('modal.name')}
                  placeholder={t('modal.name')}
                  className="w-full h-[46px] px-4 rounded-[8px] bg-[#FDFBF2] border border-[#115334]/25 text-[#115334] text-[15px] focus:outline-none focus:border-[#115334]"
                  style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                />
                <input
                  type="email"
                  required
                  value={formEmail}
                  onChange={(e) => {
                    setFormEmail(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  aria-label={t('modal.email')}
                  placeholder={t('modal.email')}
                  className="w-full h-[46px] px-4 rounded-[8px] bg-[#FDFBF2] border border-[#115334]/25 text-[#115334] text-[15px] focus:outline-none focus:border-[#115334]"
                  style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                />
              </div>
            </div>

            {/* ---------- 4. CHECKOUT ACTION ROW ---------- */}
            <div className="w-full flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-1">
              <div className="min-h-[24px]">
                {formError && (
                  <p className="text-[13px] text-red-700">{formError}</p>
                )}
                <AnimatePresence mode="wait">
                  {pendingRequest && (
                    <motion.p
                      key="pledge-pending"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="text-[14px] sm:text-[15px] text-[#F9F4EC] font-medium"
                    >
                      {pendingRequest}
                    </motion.p>
                  )}
                  {isSubmitted && (
                    <motion.p
                      key="pledge-confirm"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="text-[14px] sm:text-[15px] text-[#F9F4EC] font-medium"
                    >
                      {t<string>('donation.success')}
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>

              <button
                type="submit"
                onMouseEnter={() => setCheckoutHoverTick((t) => t + 1)}
                className="group w-full sm:w-[242px] sm:ml-auto flex flex-row justify-between items-center py-[4px] pr-[4px] pl-[22px] gap-[14px] h-[52px] bg-[#F9F4EC] rounded-[12px] cursor-pointer transition-all duration-300 hover:bg-[#FDFBF2] hover:shadow-lg active:scale-[0.98] shrink-0"
              >
                <span
                  className="relative overflow-hidden py-0.5 text-[22px] leading-[1] tracking-[-0.03em] font-normal text-[#115334] whitespace-nowrap flex items-center"
                  style={{ fontFamily: "'Averia Serif Libre', serif" }}
                >
                  <motion.span
                    key={checkoutHoverTick}
                    initial={
                      checkoutHoverTick > 0
                        ? { y: '-105%', opacity: 0.3 }
                        : false
                    }
                    animate={{ y: '0%', opacity: 1 }}
                    transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                      className="inline-block will-change-transform"
                    >
                      {paying ? t('donation.paying') : t('donation.checkout')}
                    </motion.span>
                  {checkoutHoverTick > 0 && (
                    <motion.span
                      key={`out-${checkoutHoverTick}`}
                      initial={{ y: '0%', opacity: 1 }}
                      animate={{ y: '105%', opacity: 0 }}
                      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 inline-block py-0.5 will-change-transform"
                    >
                      {paying ? t('donation.paying') : t('donation.checkout')}
                    </motion.span>
                  )}
                </span>

                <span className="relative overflow-hidden flex flex-row items-center justify-center px-[16px] py-[12px] w-[52px] h-[44px] bg-[#115334] rounded-[10px] shrink-0">
                  <motion.svg
                    key={checkoutHoverTick}
                    initial={
                      checkoutHoverTick > 0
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
                      stroke="#F9F4EC"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </motion.svg>
                  {checkoutHoverTick > 0 && (
                    <motion.svg
                      key={`out-icon-${checkoutHoverTick}`}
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
                        stroke="#F9F4EC"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </motion.svg>
                  )}
                </span>
              </button>
            </div>
          </motion.form>
        </div>
      </section>
    </>
  );
}
