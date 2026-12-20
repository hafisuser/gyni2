import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { Link } from 'react-router-dom';
import {
  Handshake,
  Wallet,
  Target,
  CalendarCheck,
  Plus,
  Download,
  Pencil,
  Trash2,
  RefreshCw,
  Save,
} from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useLanguage } from '@/i18n/LanguageContext';
import { CONTENT_MODE } from '@/lib/backend';
import {
  COMMERCIAL_CHANGED,
  COMMERCIAL_KEY,
  COMMERCIAL_STAGES,
  currentMonth,
  localDay,
  newCommercialContact,
  loadCommercialWorkspace,
  saveCommercialContact,
  deleteCommercialContact,
  saveCommercialGoal,
  commercialSummary,
  commercialContactsCsv,
  type CommercialContact,
  type CommercialSnapshot,
} from '@/lib/commercialWorkspace';
import { useMemberWorkspace } from '@/components/member/memberContext';
import ProfilePhotoEditor from '@/components/member/ProfilePhotoEditor';
import MemberMessaging from '@/components/member/MemberMessaging';
import MemberNotifications from '@/components/member/MemberNotifications';
import MemberDonations from '@/components/member/MemberDonations';
import {
  DashboardContent,
  StatCard,
  Card,
  ProgressBar,
  HeroBanner,
  ProfileCard,
} from './spaceUi';

const control =
  'w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100';
const action =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--space-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50';
const secondary =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-50';
export default function CommercialSpace() {
  const { user } = useAuth();
  const { t, lang } = useLanguage();
  const { avatar } = useMemberWorkspace();
  const [state, setState] = useState<{
    owner: string;
    data: CommercialSnapshot;
    error: string;
    loading: boolean;
  }>({
    owner: '',
    data: { contacts: [], goals: [] },
    error: '',
    loading: true,
  });
  const request = useRef({ id: 0, active: true });
  const formRef = useRef<HTMLFormElement>(null);
  const [editor, setEditor] = useState<{
    item: CommercialContact;
    revision: number | null;
  } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [stage, setStage] = useState('all');
  const [month, setMonth] = useState(currentMonth());
  const [goalEditor, setGoalEditor] = useState<{
    month: string;
    amount: string;
    revision: number | null;
  } | null>(null);
  const refresh = useCallback(async () => {
    if (!user) return;
    const id = ++request.current.id;
    try {
      const data = await loadCommercialWorkspace(user);
      if (request.current.active && id === request.current.id)
        setState({ owner: user.id, data, error: '', loading: false });
    } catch (e) {
      if (request.current.active && id === request.current.id)
        setState((prev) => ({
          owner: user.id,
          data:
            prev.owner === user.id ? prev.data : { contacts: [], goals: [] },
          loading: false,
          error: e instanceof Error ? e.message : 'Chargement impossible.',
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
      if (event.key === COMMERCIAL_KEY || event.key === null) update();
    };
    window.addEventListener(COMMERCIAL_CHANGED, update);
    window.addEventListener('storage', storage);
    window.addEventListener('focus', update);
    const timer =
      CONTENT_MODE === 'supabase'
        ? window.setInterval(update, 60000)
        : undefined;
    return () => {
      controller.active = false;
      controller.id++;
      window.removeEventListener(COMMERCIAL_CHANGED, update);
      window.removeEventListener('storage', storage);
      window.removeEventListener('focus', update);
      window.clearInterval(timer);
    };
  }, [refresh]);
  const editingId = editor?.item.id;
  useEffect(() => {
    if (editingId)
      formRef.current?.querySelector<HTMLInputElement>('input')?.focus();
  }, [editingId]);
  useEffect(() => {
    const prevent = (event: BeforeUnloadEvent) => {
      if (dirty || goalEditor) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', prevent);
    return () => window.removeEventListener('beforeunload', prevent);
  }, [dirty, goalEditor]);
  const { data, error, loading } =
    state.owner === user?.id
      ? state
      : { data: { contacts: [], goals: [] }, error: '', loading: true };
  const summary = commercialSummary(data.contacts, month);
  const goal = data.goals.find((g) => g.month === month);
  const format = (value: number) =>
    new Intl.NumberFormat(lang, { style: 'currency', currency: 'EUR' }).format(
      value,
    );
  const visible = data.contacts.filter(
    (c) =>
      (stage === 'all' || c.stage === stage) &&
      `${c.organization} ${c.contact_name} ${c.sector}`
        .toLocaleLowerCase(lang)
        .includes(search.trim().toLocaleLowerCase(lang)),
  );
  const followups = data.contacts
    .filter((c) => c.next_followup && !['signed', 'lost'].includes(c.stage))
    .sort((a, b) => a.next_followup!.localeCompare(b.next_followup!));
  const mayLeave = () =>
    !dirty ||
    window.confirm(
      'Abandonner les modifications non enregistrées de cette fiche ?',
    );
  const open = (contact?: CommercialContact) => {
    if (!user || busy || !mayLeave()) return;
    setEditor({
      item: contact ? structuredClone(contact) : newCommercialContact(user.id),
      revision: contact?.revision ?? null,
    });
    setDirty(false);
    setNotice('');
    document.getElementById('partners')?.scrollIntoView({ behavior: 'auto' });
  };
  const patch = (value: Partial<CommercialContact>) => {
    setEditor((prev) =>
      prev ? { ...prev, item: { ...prev.item, ...value } } : null,
    );
    setDirty(true);
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!user || !editor || busy) return;
    setBusy(true);
    setNotice('');
    try {
      await saveCommercialContact(user, editor.item, editor.revision);
      setEditor(null);
      setDirty(false);
      await refresh();
      setNotice(
        CONTENT_MODE === 'local'
          ? 'Fiche enregistrée dans ce navigateur.'
          : 'Fiche enregistrée dans votre espace privé.',
      );
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Enregistrement impossible.');
    } finally {
      setBusy(false);
    }
  };
  const remove = async (contact: CommercialContact) => {
    if (
      !user ||
      busy ||
      !mayLeave() ||
      !window.confirm(
        `Supprimer la fiche « ${contact.organization} » ? Cette action est irréversible.`,
      )
    )
      return;
    setBusy(true);
    setNotice('');
    try {
      await deleteCommercialContact(user, contact.id, contact.revision);
      setEditor(null);
      setDirty(false);
      await refresh();
      setNotice('Fiche supprimée.');
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Suppression impossible.');
    } finally {
      setBusy(false);
    }
  };
  const completeFollowup = async (contact: CommercialContact) => {
    if (!user || busy || !mayLeave()) return;
    setBusy(true);
    setNotice('');
    try {
      await saveCommercialContact(
        user,
        { ...contact, next_followup: null },
        contact.revision,
      );
      setEditor(null);
      setDirty(false);
      await refresh();
      setNotice('Relance marquée comme traitée.');
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Mise à jour impossible.');
    } finally {
      setBusy(false);
    }
  };
  const saveGoal = async (event: FormEvent) => {
    event.preventDefault();
    if (!user || !goalEditor || busy) return;
    setBusy(true);
    setNotice('');
    try {
      await saveCommercialGoal(
        user,
        goalEditor.month,
        Number(goalEditor.amount),
        goalEditor.revision,
      );
      setGoalEditor(null);
      await refresh();
      setNotice('Objectif mensuel enregistré.');
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Objectif non enregistré.');
    } finally {
      setBusy(false);
    }
  };
  const exportCsv = () => {
    const url = URL.createObjectURL(
      new Blob([commercialContactsCsv(visible)], {
        type: 'text/csv;charset=utf-8',
      }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = `asm-contacts-${localDay()}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const field = (
    key:
      'organization' | 'contact_name' | 'email' | 'phone' | 'sector' | 'notes',
    label: string,
    type = 'text',
  ) => (
    <label
      key={key}
      className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-slate-700"
    >
      {label}
      {key === 'organization' ? ' *' : ''}
      {key === 'notes' ? (
        <textarea
          aria-label={label}
          rows={4}
          maxLength={4000}
          className={control}
          value={editor?.item[key] ?? ''}
          onChange={(event) => patch({ [key]: event.target.value })}
        />
      ) : (
        <input
          aria-label={label}
          required={key === 'organization'}
          type={type}
          maxLength={200}
          className={control}
          value={editor?.item[key] ?? ''}
          onChange={(event) => patch({ [key]: event.target.value })}
        />
      )}
    </label>
  );
  return (
    <DashboardContent
      hero={
        <HeroBanner
          title={t('commercial.welcome', { name: user?.name ?? '' })}
          description="Organisez vos prospects, vos partenaires et vos relances dans votre espace commercial."
          action={{ label: 'Découvrir les appels à projets', href: '/projets' }}
        />
      }
      profile={
        <ProfileCard
          name={user?.name ?? ''}
          role={user?.role ?? ''}
          spaceLabel={t('space.commercial.label')}
          avatar={avatar}
          stats={[
            {
              value: loading ? '—' : String(summary.count),
              label: 'Contacts suivis',
            },
            {
              value: loading ? '—' : String(summary.due),
              label: 'Relances à traiter',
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
            id="pipeline"
            title="Pipeline commercial"
            subtitle="Valeurs déclarées, pas des fonds encaissés."
          >
            <ul className="flex flex-col gap-3">
              {Object.entries(COMMERCIAL_STAGES).map(([key, label]) => {
                const contacts = data.contacts.filter((c) => c.stage === key);
                return (
                  <li key={key}>
                    <button
                      type="button"
                      onClick={() => {
                        setStage(key);
                        document
                          .getElementById('partners')
                          ?.scrollIntoView({ behavior: 'auto' });
                      }}
                      className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--space-soft)] px-3 py-3 text-left text-sm text-[var(--space-primary)]"
                    >
                      <span className="font-semibold">
                        {label} ({contacts.length})
                      </span>
                      <span className="text-xs">
                        {format(contacts.reduce((sum, c) => sum + c.amount, 0))}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
        </>
      }
    >
      <MemberDonations />
      <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">
        {CONTENT_MODE === 'local'
          ? 'Mode local : les fiches, objectifs et échanges restent dans ce navigateur. Aucun partenariat n’est transmis ni validé par ASM.'
          : 'Espace privé Supabase : vos fiches et objectifs sont accessibles uniquement à votre compte commercial.'}{' '}
        Les valeurs saisies sont des estimations et engagements déclarés, pas
        des paiements ni du chiffre d’affaires certifié.
      </p>
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-red-50 p-4 text-sm text-red-700"
        >
          {error}{' '}
          <button
            type="button"
            className="underline"
            onClick={() => void refresh()}
          >
            Réessayer
          </button>
        </p>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        <StatCard
          icon={Handshake}
          label="Contacts suivis"
          value={loading ? '—' : String(summary.count)}
          delta={`${summary.openCount} opportunités ouvertes`}
        />
        <StatCard
          icon={Wallet}
          label="Pipeline estimé"
          value={loading ? '—' : format(summary.pipeline)}
          delta="Hors signés et perdus"
        />
        <StatCard
          icon={Target}
          label="Engagements signés"
          value={loading ? '—' : format(summary.signed)}
          delta="Valeurs déclarées, tous mois"
        />
        <StatCard
          icon={CalendarCheck}
          label="Relances à traiter"
          value={loading ? '—' : String(summary.due)}
          delta="Aujourd’hui et en retard"
        />
      </div>
      <nav aria-label="Actions commerciales" className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy || loading || !!error}
          onClick={() => open()}
          className={action}
        >
          <Plus size={16} />
          Ajouter un prospect
        </button>
        <a href="#commercial-followups" className={secondary}>
          Consulter les relances
        </a>
        <a href="#commercial-goal" className={secondary}>
          Mon objectif mensuel
        </a>
        <a href="#member-messages" className={secondary}>
          Écrire à l’admin
        </a>
      </nav>
      {notice && (
        <p
          role="status"
          className="rounded-xl bg-blue-50 p-4 text-sm text-blue-900"
        >
          {notice}
        </p>
      )}
      <Card
        id="partners"
        title="Prospects et partenaires"
        subtitle="Gérez vos propres fiches et l’avancement de chaque opportunité."
      >
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-xs text-slate-600">
            Rechercher un contact
            <input
              aria-label="Rechercher un contact"
              className={control}
              type="search"
              placeholder="Structure, contact ou secteur"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs text-slate-600">
            Étape
            <select
              aria-label="Filtrer par étape"
              className={control}
              value={stage}
              onChange={(event) => setStage(event.target.value)}
            >
              <option value="all">Toutes les étapes</option>
              {Object.entries(COMMERCIAL_STAGES).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="mb-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={exportCsv}
            disabled={!visible.length || loading || !!error}
            className={secondary}
          >
            <Download size={15} />
            Exporter les contacts filtrés
          </button>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStage('all');
            }}
            className={secondary}
          >
            Réinitialiser les filtres
          </button>
          <button
            type="button"
            disabled={busy || loading}
            onClick={() => void refresh()}
            className={secondary}
          >
            <RefreshCw size={15} />
            Actualiser les contacts
          </button>
        </div>
        {editor && (
          <form
            ref={formRef}
            onSubmit={save}
            aria-label="Fiche commerciale"
            className="mb-6 rounded-2xl border border-blue-200 bg-blue-50/40 p-4"
          >
            <fieldset disabled={busy} className="flex min-w-0 flex-col gap-4">
              <legend className="mb-4 text-base font-bold text-blue-950">
                {editor.revision === null
                  ? 'Nouveau prospect'
                  : 'Modifier la fiche'}
              </legend>
              <div className="grid gap-4 sm:grid-cols-2">
                {field('organization', 'Structure')}
                {field('contact_name', 'Personne à contacter')}
                {field('email', 'Adresse e-mail', 'email')}
                {field('phone', 'Téléphone', 'tel')}
                {field('sector', 'Secteur')}
                <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
                  Valeur estimée (€)
                  <input
                    aria-label="Valeur estimée (€)"
                    className={control}
                    type="number"
                    min={0}
                    max={1000000000}
                    step="0.01"
                    required
                    value={
                      Number.isNaN(editor.item.amount) ? '' : editor.item.amount
                    }
                    onChange={(event) =>
                      patch({ amount: event.target.valueAsNumber })
                    }
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
                  Étape
                  <select
                    aria-label="Étape de l’opportunité"
                    className={control}
                    value={editor.item.stage}
                    onChange={(event) => {
                      const stage = event.target
                        .value as CommercialContact['stage'];
                      patch({
                        stage,
                        signed_on:
                          stage === 'signed'
                            ? (editor.item.signed_on ?? localDay())
                            : null,
                      });
                    }}
                  >
                    {Object.entries(COMMERCIAL_STAGES).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
                  Prochaine relance
                  <input
                    aria-label="Prochaine relance"
                    type="date"
                    className={control}
                    value={editor.item.next_followup ?? ''}
                    onChange={(event) =>
                      patch({ next_followup: event.target.value || null })
                    }
                  />
                </label>
                {editor.item.stage === 'signed' && (
                  <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
                    Date de signature *
                    <input
                      aria-label="Date de signature"
                      type="date"
                      required
                      className={control}
                      value={editor.item.signed_on ?? ''}
                      onChange={(event) =>
                        patch({ signed_on: event.target.value || null })
                      }
                    />
                  </label>
                )}
              </div>
              {field('notes', 'Notes privées')}
              <p className="text-xs text-slate-500">
                Ne saisissez pas de mot de passe ni de données sensibles.{' '}
                {dirty ? 'Modifications non enregistrées.' : ''}
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={busy || !!error}
                  className={action}
                >
                  <Save size={15} />
                  {busy ? 'Enregistrement…' : 'Enregistrer la fiche'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className={secondary}
                  onClick={() => {
                    if (mayLeave()) {
                      setEditor(null);
                      setDirty(false);
                    }
                  }}
                >
                  Annuler la fiche
                </button>
              </div>
            </fieldset>
          </form>
        )}
        {loading ? (
          <p role="status" className="text-sm">
            Chargement…
          </p>
        ) : !visible.length ? (
          <p className="py-6 text-sm text-slate-500">
            {data.contacts.length
              ? 'Aucun contact ne correspond à ces filtres.'
              : 'Aucun prospect ou partenaire enregistré. Ajoutez votre première fiche.'}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {visible.map((contact) => (
              <li key={contact.id} className="flex flex-col gap-3 py-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="break-words text-sm font-bold text-slate-900">
                      {contact.organization}
                    </h3>
                    <p className="mt-1 break-words text-xs text-slate-500">
                      {contact.contact_name || 'Contact non renseigné'}
                      {contact.sector ? ` · ${contact.sector}` : ''}
                    </p>
                  </div>
                  <span className="rounded-full bg-[var(--space-soft)] px-3 py-1 text-xs font-semibold text-[var(--space-primary)]">
                    {COMMERCIAL_STAGES[contact.stage]}
                  </span>
                </div>
                <p className="text-sm font-semibold text-[var(--space-primary)]">
                  {format(contact.amount)} estimés
                </p>
                {contact.next_followup && (
                  <p className="text-xs text-slate-500">
                    Relance :{' '}
                    {new Date(
                      `${contact.next_followup}T12:00:00`,
                    ).toLocaleDateString(lang)}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy || !!error}
                    onClick={() => open(contact)}
                    aria-label={`Modifier ${contact.organization}`}
                    className={secondary}
                  >
                    <Pencil size={14} />
                    Modifier / voir la fiche
                  </button>
                  <button
                    type="button"
                    disabled={busy || !!error}
                    onClick={() => void remove(contact)}
                    aria-label={`Supprimer ${contact.organization}`}
                    className="inline-flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 disabled:opacity-50"
                  >
                    <Trash2 size={14} />
                    Supprimer
                  </button>
                  {contact.email && (
                    <a
                      href={`mailto:${encodeURIComponent(contact.email)}`}
                      className={secondary}
                    >
                      Préparer un e-mail
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card
        id="commercial-followups"
        title="Mes relances"
        subtitle="Dates déclarées sur vos opportunités ouvertes ; aucun rappel par e-mail automatique."
      >
        {!followups.length ? (
          <p className="text-sm text-slate-500">Aucune relance planifiée.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {followups.map((contact) => (
              <li key={contact.id} className="flex flex-col gap-3 py-4">
                <div>
                  <p className="break-words text-sm font-semibold text-slate-900">
                    {contact.organization}
                  </p>
                  <p
                    className={`mt-1 text-xs ${contact.next_followup! <= localDay() ? 'font-semibold text-amber-800' : 'text-slate-500'}`}
                  >
                    {new Date(
                      `${contact.next_followup}T12:00:00`,
                    ).toLocaleDateString(lang)}
                    {contact.next_followup! <= localDay() ? ' · À traiter' : ''}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy || !!error}
                    onClick={() => open(contact)}
                    className={secondary}
                  >
                    Ouvrir / replanifier
                  </button>
                  <button
                    type="button"
                    disabled={busy || !!error}
                    onClick={() => void completeFollowup(contact)}
                    className={secondary}
                  >
                    Marquer la relance traitée
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card
        id="commercial-goal"
        title="Objectif mensuel"
        subtitle="Progression sur les engagements déclarés signés durant le mois sélectionné."
      >
        <label className="mb-4 flex max-w-xs flex-col gap-2 text-sm font-medium text-slate-700">
          Mois de suivi
          <input
            aria-label="Mois de suivi"
            type="month"
            className={control}
            value={month.slice(0, 7)}
            disabled={busy}
            onChange={(event) => {
              if (!event.target.value) return;
              if (
                goalEditor &&
                !window.confirm('Abandonner l’objectif en cours de saisie ?')
              )
                return;
              setGoalEditor(null);
              setMonth(`${event.target.value}-01`);
            }}
          />
        </label>
        <p className="mb-3 text-sm font-semibold text-slate-800">
          {format(summary.signedMonth)} déclarés signés{' '}
          {goal ? `/ ${format(goal.amount)}` : '· Aucun objectif défini'}
        </p>
        {goal && (
          <>
            <ProgressBar value={summary.signedMonth} max={goal.amount} />
            <p className="mt-2 text-xs text-slate-500">
              {Math.round((summary.signedMonth / goal.amount) * 100)} % · Reste
              : {format(Math.max(0, goal.amount - summary.signedMonth))}
            </p>
          </>
        )}
        {!goalEditor ? (
          <button
            type="button"
            disabled={loading || busy || !!error}
            className={`${secondary} mt-4`}
            onClick={() =>
              setGoalEditor({
                month,
                amount: String(goal?.amount ?? ''),
                revision: goal?.revision ?? null,
              })
            }
          >
            {goal ? 'Modifier mon objectif' : 'Définir mon objectif'}
          </button>
        ) : (
          <form
            onSubmit={saveGoal}
            aria-label="Objectif commercial"
            className="mt-4 flex flex-col gap-3"
          >
            <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
              Objectif (€)
              <input
                aria-label="Objectif (€)"
                className={control}
                type="number"
                min="0.01"
                max={1000000000}
                step="0.01"
                required
                disabled={busy}
                value={goalEditor.amount}
                onChange={(event) =>
                  setGoalEditor((prev) =>
                    prev ? { ...prev, amount: event.target.value } : null,
                  )
                }
              />
            </label>
            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={busy || !!error}
                className={action}
              >
                Enregistrer l’objectif
              </button>
              <button
                type="button"
                disabled={busy}
                className={secondary}
                onClick={() => {
                  if (
                    window.confirm('Abandonner cet objectif non enregistré ?')
                  )
                    setGoalEditor(null);
                }}
              >
                Annuler l’objectif
              </button>
            </div>
          </form>
        )}
      </Card>
      <MemberMessaging />
      <p className="text-xs text-slate-500">
        Les contacts de cet espace ne sont pas publiés dans les campagnes ou
        appels à projets.{' '}
        <Link
          to="/projets"
          className="font-semibold text-[var(--space-primary)] underline"
        >
          Consulter le catalogue public
        </Link>
      </p>
    </DashboardContent>
  );
}
