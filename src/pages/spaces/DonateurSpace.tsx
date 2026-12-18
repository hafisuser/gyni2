import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Heart,
  FolderKanban,
  HandCoins,
  CalendarDays,
  Download,
  RefreshCw,
  X,
} from 'lucide-react';
import { useContent } from '@/components/content/contentContext';
import { useMemberWorkspace } from '@/components/member/memberContext';
import ProfilePhotoEditor from '@/components/member/ProfilePhotoEditor';
import MemberMessaging from '@/components/member/MemberMessaging';
import MemberNotifications from '@/components/member/MemberNotifications';
import BankTransferDeclaration from '@/components/member/BankTransferDeclaration';
import { useLanguage } from '@/i18n/LanguageContext';
import { useAuth } from '@/auth/AuthContext';
import { CONTENT_MODE } from '@/lib/backend';
import { campaignField } from '@/lib/campaigns';
import { DONATIONS_CHANGED, DONATIONS_STORAGE_KEY } from '@/lib/donations';
import {
  loadDonorEntries,
  donorSummary,
  filterDonorEntries,
  donorEntriesCsv,
  donorEntrySummary,
  downloadDonorFile,
  DONOR_STATUS,
  DONATION_METHODS,
  type DonorEntry,
  type DonorFilters,
} from '@/lib/donorWorkspace';
import {
  DashboardContent,
  StatCard,
  Card,
  ProgressBar,
  HeroBanner,
  ProfileCard,
} from './spaceUi';

const control =
  'min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700';
const action =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--space-primary)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50';
export default function DonateurSpace() {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const { campaigns } = useContent();
  const { avatar } = useMemberWorkspace();
  const [state, setState] = useState<{
    userId: string;
    entries: DonorEntry[];
    loading: boolean;
    error: string;
  }>({ userId: '', entries: [], loading: true, error: '' });
  const [filters, setFilters] = useState<DonorFilters>({
    search: '',
    year: 'all',
    frequency: 'all',
  });
  const [selected, setSelected] = useState<DonorEntry | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef({ id: 0, active: true });
  const refresh = useCallback(async () => {
    if (!user) return;
    const id = ++request.current.id;
    try {
      const entries = await loadDonorEntries(user);
      if (request.current.active && id === request.current.id)
        setState({ userId: user.id, entries, loading: false, error: '' });
    } catch (error) {
      if (request.current.active && id === request.current.id)
        setState((prev) => ({
          userId: user.id,
          entries: prev.userId === user.id ? prev.entries : [],
          loading: false,
          error:
            error instanceof Error ? error.message : 'Chargement impossible.',
        }));
    }
  }, [user]);
  useEffect(() => {
    const controller = request.current;
    controller.active = true;
    controller.id++;
    void refresh();
    const update = () => void refresh();
    const storage = (event: StorageEvent) => {
      if (event.key === DONATIONS_STORAGE_KEY || event.key === null) update();
    };
    window.addEventListener(DONATIONS_CHANGED, update);
    window.addEventListener('storage', storage);
    window.addEventListener('focus', update);
    const timer =
      CONTENT_MODE === 'supabase'
        ? window.setInterval(update, 60000)
        : undefined;
    return () => {
      controller.active = false;
      controller.id++;
      window.removeEventListener(DONATIONS_CHANGED, update);
      window.removeEventListener('storage', storage);
      window.removeEventListener('focus', update);
      window.clearInterval(timer);
    };
  }, [refresh]);
  useEffect(() => {
    if (!selected) return;
    const element = dialog.current;
    const previous = document.body.style.overflow;
    element?.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      element?.close();
      document.body.style.overflow = previous;
    };
  }, [selected]);
  const { entries, loading, error } =
    state.userId === user?.id
      ? state
      : { entries: [], loading: true, error: '' };
  const summary = donorSummary(entries);
  const visible = filterDonorEntries(entries, filters);
  const years = [
    ...new Set(
      entries.map((entry) => String(new Date(entry.createdAt).getFullYear())),
    ),
  ]
    .sort()
    .reverse();
  const format = (value: number) =>
    new Intl.NumberFormat(lang, { style: 'currency', currency: 'EUR' }).format(
      value,
    );
  const groups = new Map<number, DonorEntry[]>();
  for (const entry of entries) {
    const records = groups.get(entry.campaignId) ?? [];
    records.push(entry);
    groups.set(entry.campaignId, records);
  }
  return (
    <DashboardContent
      hero={
        <HeroBanner
          title={t('donateur.welcome', { name: user?.name ?? '' })}
          description="Retrouvez vos soutiens, l’historique de vos dons et vos échanges avec l’administration."
          action={{ label: 'Soutenir une campagne', href: '/campagnes' }}
        />
      }
      profile={
        <ProfileCard
          name={user?.name ?? ''}
          role={user?.role ?? ''}
          spaceLabel={t('space.donateur.label')}
          avatar={avatar}
          stats={[
            {
              value: loading ? '—' : String(summary.recordCount),
              label: 'Dons enregistrés',
            },
            {
              value: loading ? '—' : String(summary.campaignCount),
              label: 'Campagnes soutenues',
            },
          ]}
        >
          <ProfilePhotoEditor />
        </ProfileCard>
      }
      aside={
        <>
          <MemberNotifications />
          <Card
            id="donor-impact"
            title="Vos démarches"
            subtitle="Un accompagnement depuis votre espace."
          >
            <div className="flex flex-col gap-3 text-sm">
              <Link
                to="/campagnes"
                className="font-semibold text-[var(--space-primary)] underline"
              >
                Découvrir les campagnes
              </Link>
              <a
                href="#member-messages"
                className="font-semibold text-[var(--space-primary)] underline"
              >
                Demander un reçu ou une information
              </a>
              <p className="text-xs leading-relaxed text-slate-500">
                Pour un reçu fiscal, une demande de remboursement ou une
                question sur un éventuel don régulier, écrivez à l’admin. Aucun
                prélèvement, remboursement ou abonnement n’est géré
                automatiquement ici.
              </p>
            </div>
          </Card>
        </>
      }
    >
      <BankTransferDeclaration onDeclared={refresh} />
      <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">
        {CONTENT_MODE === 'local'
          ? 'Mode démonstration : cet historique contient uniquement les dons simulés enregistrés dans ce navigateur. Aucun paiement réel n’est traité ou vérifié, et aucun prélèvement mensuel n’est activé.'
          : 'Historique issu de la base partagée. Seuls les montants confirmés sont comptabilisés dans les totaux ; les dons en attente et remboursés restent consultables.'}{' '}
        Les récapitulatifs téléchargeables ne sont pas des reçus fiscaux.
      </p>
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-red-50 p-4 text-sm text-red-700"
        >
          {error}{' '}
          <button
            type="button"
            onClick={() => void refresh()}
            className="font-semibold underline"
          >
            Réessayer
          </button>
        </p>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        <StatCard
          icon={Heart}
          label={CONTENT_MODE === 'local' ? 'Total simulé' : 'Total confirmé'}
          value={loading ? '—' : format(summary.total)}
          delta="Hors attente et remboursements"
        />
        <StatCard
          icon={FolderKanban}
          label="Campagnes soutenues"
          value={loading ? '—' : String(summary.campaignCount)}
          delta="Campagnes de votre historique"
        />
        <StatCard
          icon={HandCoins}
          label="Dons enregistrés"
          value={loading ? '—' : String(summary.recordCount)}
          delta="Tous les enregistrements"
        />
        <StatCard
          icon={CalendarDays}
          label="Ce mois-ci"
          value={loading ? '—' : format(summary.thisMonth)}
          delta={
            CONTENT_MODE === 'local'
              ? 'Montants simulés du mois'
              : 'Montants confirmés du mois'
          }
        />
      </div>
      <nav aria-label="Actions donateur" className="flex flex-wrap gap-3">
        <Link to="/campagnes" className={action}>
          Faire un don
        </Link>
        <a
          href="#donation-history"
          className="rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm font-semibold text-[var(--space-primary)]"
        >
          Consulter mes dons
        </a>
        <a
          href="#member-messages"
          className="rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm font-semibold text-[var(--space-primary)]"
        >
          Écrire à l’admin
        </a>
        <a
          href="#member-notifications"
          className="rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm font-semibold text-[var(--space-primary)]"
        >
          Voir mes notifications
        </a>
      </nav>
      <Card
        id="supported-campaigns"
        title={t('donateur.supported')}
        subtitle="Les campagnes liées à vos enregistrements de dons."
      >
        {loading ? (
          <p role="status" className="text-sm text-slate-500">
            Chargement…
          </p>
        ) : !groups.size ? (
          <div className="py-4 text-sm text-slate-500">
            <p>Aucune campagne soutenue pour le moment.</p>
            <Link
              to="/campagnes"
              className="mt-3 inline-block font-semibold text-[var(--space-primary)] underline"
            >
              Choisir une campagne à soutenir
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {[...groups.entries()].map(([id, records]) => {
              const campaign = campaigns.find(
                ({ item }) => item.id === id,
              )?.item;
              const title = campaign
                ? campaignField(campaign.name, lang)
                : records[0].campaignName;
              const sum = donorSummary(records).total;
              return (
                <li key={id} className="flex flex-col gap-3 py-5">
                  <h3 className="break-words text-sm font-bold text-slate-900">
                    {title}
                  </h3>
                  {campaign ? (
                    <>
                      <div className="flex items-center gap-3">
                        <ProgressBar
                          value={campaign.raised}
                          max={campaign.goal}
                        />
                        <span className="text-xs text-slate-600">
                          {Math.round((campaign.raised / campaign.goal) * 100)}{' '}
                          %
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        Collecte globale : {format(campaign.raised)} /{' '}
                        {format(campaign.goal)}. Votre historique ne modifie pas
                        automatiquement cette progression.
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Campagne retirée du catalogue. Votre historique est
                      conservé.
                    </p>
                  )}
                  <p className="text-sm font-semibold text-[var(--space-primary)]">
                    {CONTENT_MODE === 'local'
                      ? 'Votre soutien simulé'
                      : 'Votre soutien confirmé'}{' '}
                    : {format(sum)}
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {campaign && (
                      <Link
                        to={`/campagnes?campaign=${id}`}
                        className="rounded-xl bg-[var(--space-soft)] px-3 py-2 text-xs font-semibold text-[var(--space-primary)]"
                      >
                        Consulter / soutenir la campagne
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setFilters({
                          search: String(records[0].id),
                          year: 'all',
                          frequency: 'all',
                        });
                        document
                          .getElementById('donation-history')
                          ?.scrollIntoView({ behavior: 'auto' });
                      }}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600"
                    >
                      Voir le dernier don
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <Card
        id="donation-history"
        title={t('donateur.history')}
        subtitle="Filtrez les enregistrements et téléchargez vos récapitulatifs informatifs."
      >
        <div className="mb-4 flex flex-wrap gap-3">
          <label className="flex w-full min-w-0 flex-col gap-1.5 text-xs text-slate-600 sm:flex-1">
            Rechercher un don
            <input
              type="search"
              value={filters.search}
              onChange={(event) =>
                setFilters((prev) => ({ ...prev, search: event.target.value }))
              }
              placeholder="Campagne ou référence"
              className={control}
            />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-xs text-slate-600">
            Année
            <select
              aria-label="Année"
              value={filters.year}
              onChange={(event) =>
                setFilters((prev) => ({ ...prev, year: event.target.value }))
              }
              className={control}
            >
              <option value="all">Toutes les années</option>
              {years.map((year) => (
                <option key={year}>{year}</option>
              ))}
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-xs text-slate-600">
            Fréquence déclarée
            <select
              aria-label="Fréquence déclarée"
              value={filters.frequency}
              onChange={(event) =>
                setFilters((prev) => ({
                  ...prev,
                  frequency: event.target.value as DonorFilters['frequency'],
                }))
              }
              className={control}
            >
              <option value="all">Toutes les fréquences</option>
              <option value="oneTime">Ponctuel</option>
              <option value="monthly">Mensuel déclaré</option>
            </select>
          </label>
        </div>
        <div className="mb-4 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={loading || !!error || !visible.length}
            onClick={() =>
              downloadDonorFile(
                `asm-historique-dons-${new Date().toISOString().slice(0, 10)}.csv`,
                donorEntriesCsv(visible),
                'text/csv;charset=utf-8',
              )
            }
            className={action}
          >
            <Download size={15} />
            Exporter l’historique filtré
          </button>
          <button
            type="button"
            onClick={() =>
              setFilters({ search: '', year: 'all', frequency: 'all' })
            }
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-600"
          >
            Réinitialiser les filtres
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void refresh()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-600"
          >
            <RefreshCw size={15} />
            Actualiser les dons
          </button>
        </div>
        <p className="mb-4 text-xs text-slate-500">
          {visible.length} résultat{visible.length > 1 ? 's' : ''} sur{' '}
          {entries.length}. « Mensuel déclaré » indique le choix lors de
          l’enregistrement, pas un abonnement actif.
        </p>
        {loading ? (
          <p role="status" className="text-sm">
            Chargement des dons…
          </p>
        ) : !visible.length ? (
          <p className="py-6 text-sm text-slate-500">
            {entries.length
              ? 'Aucun don ne correspond aux filtres.'
              : 'Vous n’avez pas encore de don enregistré.'}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {visible.map((entry) => (
              <li key={entry.id} className="flex flex-col gap-3 py-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="min-w-0 break-words text-sm font-semibold text-slate-900">
                    {entry.campaignName}
                  </h3>
                  <span className="text-sm font-bold text-[var(--space-primary)]">
                    {format(entry.amount)}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  {new Date(entry.createdAt).toLocaleDateString(lang)} ·{' '}
                  {entry.frequency === 'monthly'
                    ? 'Mensuel déclaré'
                    : 'Ponctuel'}{' '}
                  · {DONOR_STATUS[entry.status]}
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setSelected(entry)}
                    aria-label={`Voir le détail du don ${entry.id}`}
                    className="rounded-xl bg-[var(--space-soft)] px-3 py-2 text-xs font-semibold text-[var(--space-primary)]"
                  >
                    Voir le détail
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadDonorFile(
                        `asm-don-${entry.id.replace(/[^a-zA-Z0-9-]/g, '')}.txt`,
                        donorEntrySummary(entry),
                        'text/plain;charset=utf-8',
                      )
                    }
                    aria-label={`Télécharger le récapitulatif du don ${entry.id}`}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-600"
                  >
                    <Download size={14} />
                    Récapitulatif
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <MemberMessaging />
      <dialog
        ref={dialog}
        aria-labelledby="donor-detail-heading"
        onCancel={() => setSelected(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setSelected(null);
        }}
        className="m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-2xl border-0 bg-white p-5 shadow-xl backdrop:bg-black/40 sm:p-7"
      >
        {selected && (
          <>
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2
                id="donor-detail-heading"
                className="text-lg font-bold text-slate-900"
              >
                Détail du don
              </h2>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Fermer le détail du don"
                className="rounded-lg p-2 text-slate-500"
              >
                <X size={19} />
              </button>
            </div>
            <dl className="space-y-3 text-sm">
              {[
                ['Référence', selected.id],
                ['Campagne', selected.campaignName],
                ['Date', new Date(selected.createdAt).toLocaleString(lang)],
                ['Montant', format(selected.amount)],
                ['Moyen', DONATION_METHODS[selected.method]],
                [
                  'Fréquence déclarée',
                  selected.frequency === 'monthly'
                    ? 'Mensuelle (pas une preuve d’abonnement actif)'
                    : 'Ponctuelle',
                ],
                ['État', DONOR_STATUS[selected.status]],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs font-medium text-slate-500">
                    {label}
                  </dt>
                  <dd className="mt-1 break-words text-slate-900">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="my-5 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">
              Ce récapitulatif n’est pas un reçu fiscal ni une preuve
              d’encaissement.
              {selected.status === 'simulation'
                ? ' Aucun paiement réel n’a été traité par le site.'
                : ''}
            </p>
            <a
              href="#member-messages"
              onClick={() => setSelected(null)}
              className="inline-flex rounded-xl bg-pink-700 px-4 py-2.5 text-sm font-semibold text-white"
            >
              Contacter l’admin à propos de ce don
            </a>
          </>
        )}
      </dialog>
    </DashboardContent>
  );
}
