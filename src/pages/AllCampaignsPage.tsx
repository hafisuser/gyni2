import { useContent } from '@/components/content/contentContext';
import { ContentStatus } from '@/components/content/ContentProvider';
/**
 * PAGE « TOUS LES CAMPAGNES » — liste des programmes de collecte dans le
 * design de la section « Campagnes en Cours » du site principal.
 */
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '@/i18n/LanguageContext';
import { useAuth } from '@/auth/AuthContext';
import { sendAccountConfirmationEmail } from '@/lib/mail';
import {
  type Campaign,
  campaignField,
  type Lang,
  type Localized,
} from '@/lib/campaigns';
import {
  CampaignCard,
  type CampaignItem,
} from '@/components/giniya/CampaignCard';

/* -------------------------------------------------------------------------- */
/*  Page « Tous les campagnes » — reprend le design de la section            */
/*  « Campagnes en Cours » du site principal (vert #115334, cartes           */
/*  partagées CampaignCard).                                                  */
/* -------------------------------------------------------------------------- */
const AWWWARDS_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const GOOGLE_FONTS_URL =
  'https://fonts.googleapis.com/css2?family=Averia+Serif+Libre:ital,wght@0,400;0,700;1,400;1,700&family=Instrument+Sans:ital,wght@0,400..700;1,400..700&family=Inter+Tight:wght@400;500;600&display=swap';

/** Programmes de collecte (données partagées) → shape de la carte CampaignCard. */
function buildCampaignsData(lang: Lang, CAMPAIGNS: Campaign[]): CampaignItem[] {
  const text = (field: Localized) => campaignField(field, lang);
  return CAMPAIGNS.map((c) => ({
    id: `campaign-${c.id}`,
    title: text(c.name),
    description: text(c.description),
    categories: [`campaigns.cat.${c.category}`],
    raised: `${c.raised.toLocaleString()} €`,
    goalText: `sur ${c.goal.toLocaleString()} €`,
    percentage: Math.round((c.raised / c.goal) * 100),
    badge: `campaigns.cat.${c.category}`,
    image: c.image,
  }));
}

export default function AllCampaignsPage() {
  const { t, lang } = useLanguage();
  const { user, createDonorAccount } = useAuth();
  const navigate = useNavigate();
  const { campaigns } = useContent();
  const CAMPAIGNS_DATA = buildCampaignsData(
    lang,
    campaigns.map((record) => record.item),
  );

  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [modalState, setModalState] = useState<{
    type: 'donate' | 'details';
    campaign?: CampaignItem;
  } | null>(null);
  const [donating, setDonating] = useState(false);

  // Carte active au survol (une seule à la fois, comme dans la section).
  const activeIndex = hoveredIndex ?? 0;

  const handleAction = (type: 'donate' | 'details', campaign: CampaignItem) => {
    setModalState({ type, campaign });
  };

  const handleDonate = async () => {
    if (!user) {
      navigate('/connexion');
      return;
    }
    setDonating(true);
    const res = await createDonorAccount({
      name: user.name,
      email: user.email,
    });
    if (res.ok) {
      // Mode local uniquement : session déjà ouverte, confirmation immédiate.
      await sendAccountConfirmationEmail({
        email: user.email,
        name: user.name,
      });
    }
    setDonating(false);
    setModalState(null);
  };

  return (
    <main
      className="w-full bg-[#F9F4EC] text-[#115334] overflow-hidden"
      style={{ fontFamily: "'Instrument Sans', sans-serif" }}
    >
      {/* Polices propres à la section Campagnes en Cours */}
      <link rel="stylesheet" href={GOOGLE_FONTS_URL} />

      <div className="w-full flex flex-col">
        {/* ============================== EN-TÊTE ============================== */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: AWWWARDS_EASE }}
          className="w-full flex flex-col items-center gap-6 px-6 md:px-[48px] xl:px-[64px] pt-[64px] pb-[40px] text-center"
        >
          <button
            type="button"
            onClick={() => navigate('/')}
            className="self-start font-['Instrument_Sans'] text-[15px] font-medium tracking-[-0.03em] text-[#115334]/70 hover:text-[#115334] transition-colors duration-300 flex items-center gap-2 cursor-pointer"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path
                d="M3.5 10H16.5M16.5 10L11 4.5M16.5 10L11 15.5"
                stroke="#115334"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {t('campaigns.backHome')}
          </button>

          <h1
            className="text-[40px] sm:text-[52px] md:text-[clamp(48px,5vw,64px)] leading-[0.95] tracking-[-0.03em] font-normal text-[#115334]"
            style={{ fontFamily: "'Averia Serif Libre', serif" }}
          >
            {t('campaigns.heading')}
          </h1>
          <p className="text-[16px] sm:text-[18px] leading-[1.4] tracking-[-0.03em] font-normal text-[#115334]/70 max-w-[560px]">
            {t('campaigns.lead')}
          </p>
        </motion.div>

        {/* ==================== LISTE DES PROGRAMMES (design section) ==================== */}
        <div className="w-full flex flex-col items-center p-0 gap-12 lg:gap-[clamp(44px,4vw,64px)] px-6 md:px-[48px] xl:px-[64px] pb-[72px]">
          <ContentStatus />
          {CAMPAIGNS_DATA.map((campaign, idx) => (
            <div key={campaign.id} className="w-full">
              <CampaignCard
                campaign={campaign}
                isActive={activeIndex === idx}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                onActionClick={handleAction}
                cardRef={() => {}}
              />
              {idx < CAMPAIGNS_DATA.length - 1 && (
                <div className="w-full h-[1px] bg-[#115334]/10" />
              )}
            </div>
          ))}
        </div>

        {/* ============================ MODAL DÉTAILS / DON ==================== */}
        <AnimatePresence>
          {modalState && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={() => setModalState(null)}
              className="fixed inset-0 z-50 bg-[#010D08]/70 backdrop-blur-xs flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                transition={{ duration: 0.35, ease: AWWWARDS_EASE }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[480px] bg-[#F9F4EC] text-[#115334] rounded-[16px] p-6 sm:p-8 flex flex-col gap-4 border border-[#115334]/15"
              >
                <div className="flex items-start justify-between gap-4">
                  <h3
                    className="text-[28px] leading-[1.15] tracking-[-0.03em] font-normal text-[#115334]"
                    style={{ fontFamily: "'Averia Serif Libre', serif" }}
                  >
                    {modalState.type === 'donate' &&
                      modalState.campaign &&
                      t('campaigns.modalDonate') +
                        ' : ' +
                        modalState.campaign.title}
                    {modalState.type === 'details' &&
                      modalState.campaign &&
                      modalState.campaign.title}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setModalState(null)}
                    aria-label={t('campaigns.close')}
                    className="text-[#115334]/70 hover:text-[#115334] p-1 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <p
                  className="text-[16px] leading-[1.45] tracking-[-0.03em] text-[#115334]/85"
                  style={{ fontFamily: "'Instrument Sans', sans-serif" }}
                >
                  {modalState.campaign?.description}
                </p>

                {modalState.campaign && (
                  <div className="flex items-center justify-between py-2 border-y border-[#115334]/10 text-[16px]">
                    <span className="font-medium">
                      {t('campaigns.modalRaised')}: {modalState.campaign.raised}{' '}
                      <span className="text-[#115334]/70">
                        ({modalState.campaign.goalText})
                      </span>
                    </span>
                    <span
                      className="font-bold text-[20px]"
                      style={{ fontFamily: "'Averia Serif Libre', serif" }}
                    >
                      {`${modalState.campaign.percentage}%`}
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleDonate}
                  disabled={donating}
                  className="mt-2 w-full h-[48px] bg-[#115334] hover:bg-[#0E4630] disabled:opacity-70 text-[#F9F4EC] rounded-[10px] text-[20px] tracking-[-0.03em] cursor-pointer transition-colors duration-300"
                  style={{ fontFamily: "'Averia Serif Libre', serif" }}
                >
                  {modalState.type === 'donate'
                    ? donating
                      ? '…'
                      : t('campaigns.modalProceed')
                    : t('campaigns.modalClose')}
                </button>
                {modalState.type === 'donate' && !user && (
                  <p className="text-center text-[13px] text-[#115334]/60 -mt-2">
                    {t('campaigns.signInToSupport')}
                  </p>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}
