import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, Save, X, ExternalLink } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { CONTENT_MODE } from '@/lib/backend';
import { deleteContent, saveContent } from '@/lib/contentRepository';
import {
  CAMPAIGN_TEXT_FIELDS,
  LANG_CODES,
  newContent,
  validateContent,
  type ContentItem,
  type ContentKind,
  type ContentRecord,
} from '@/lib/contentValidation';
import { PROJECT_CATEGORIES, type ProjectCall } from '@/lib/projects';
import type { Campaign } from '@/lib/campaigns';
import { useContent } from './contentContext';

const inputClass =
  'w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none focus:ring-2 focus:ring-violet-200';
const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-[#6C5CE7] px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50';
const campaignCategories = {
  environment: 'Environnement',
  education: 'Éducation',
  water: 'Eau',
  health: 'Santé',
  solidarity: 'Solidarité',
};
const textLabels: Record<string, string> = {
  name: 'Titre',
  role: 'Type de collecte',
  quote: 'Accroche',
  description: 'Description',
  date: 'Date affichée',
  mentor: 'Responsable',
  cta: 'Texte du bouton de soutien',
};
const projectLabels: Record<string, string> = {
  title: 'Titre',
  summary: 'Résumé',
  imageAlt: 'Texte alternatif de l’image',
  applicantIntro: 'Introduction des candidats',
  projectIntro: 'Introduction des projets éligibles',
  funding: 'Modalités de financement',
  impactDuration: 'Durée d’impact',
  conclusion: 'Conclusion',
};

type Editor = { kind: ContentKind; item: ContentItem; revision: number | null };
export default function AdminContentManager({
  requestedEditor,
  requestedCampaignId,
  globalSearch,
}: {
  requestedEditor: number;
  requestedCampaignId?: number;
  globalSearch: string;
}) {
  const { user } = useAuth();
  const { campaigns, project_calls, loading, error, refresh } = useContent();
  const [kind, setKind] = useState<ContentKind>('campaigns');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [editLang, setEditLang] = useState<(typeof LANG_CODES)[number]>('fr');
  const editorRef = useRef<HTMLFormElement>(null);
  const lastRequest = useRef(0);
  const mayLeave = () =>
    !dirty || window.confirm('Abandonner les modifications non enregistrées ?');
  const start = (next: Editor) => {
    setKind(next.kind);
    setEditor(structuredClone(next));
    setDirty(false);
    setNotice('');
  };
  useEffect(() => {
    setSearch(globalSearch);
  }, [globalSearch]);
  useEffect(() => {
    if (!busy && requestedEditor && requestedEditor !== lastRequest.current) {
      lastRequest.current = requestedEditor;
      if (
        !dirty ||
        window.confirm('Abandonner les modifications non enregistrées ?')
      ) {
        const record = campaigns.find((r) => r.item.id === requestedCampaignId);
        start({
          kind: 'campaigns',
          item: record?.item ?? newContent('campaigns'),
          revision: record?.revision ?? null,
        });
      }
    }
  }, [requestedEditor, requestedCampaignId, campaigns, dirty, busy]);
  const editingId = editor?.item.id;
  useEffect(() => {
    if (editingId)
      editorRef.current?.querySelector<HTMLInputElement>('input')?.focus();
  }, [editingId]);
  useEffect(() => {
    const prevent = (event: BeforeUnloadEvent) => {
      if (dirty) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', prevent);
    return () => window.removeEventListener('beforeunload', prevent);
  }, [dirty]);
  const patch = (value: Record<string, unknown>) => {
    setEditor((prev) =>
      prev
        ? { ...prev, item: { ...prev.item, ...value } as ContentItem }
        : prev,
    );
    setDirty(true);
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!editor || busy) return;
    setNotice('');
    setBusy(true);
    try {
      validateContent(editor.kind, editor.item);
      await saveContent(editor.kind, editor.item, editor.revision);
      setEditor(null);
      setDirty(false);
      await refresh();
      setNotice(
        CONTENT_MODE === 'local'
          ? 'Enregistré dans ce navigateur. Les pages publiques locales sont mises à jour.'
          : 'Contenu publié dans la base partagée.',
      );
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Enregistrement impossible.');
    } finally {
      setBusy(false);
    }
  };
  const exportCatalogue = () => {
    const url = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            {
              schemaVersion: 1,
              exportedAt: new Date().toISOString(),
              campaigns,
              project_calls,
            },
            null,
            2,
          ),
        ],
        { type: 'application/json' },
      ),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = `asm-catalogue-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const remove = async (record: ContentRecord<ContentItem>) => {
    if (
      busy ||
      !mayLeave() ||
      !window.confirm(
        'Supprimer définitivement ce contenu du catalogue ? Les dossiers et dons déjà enregistrés sont conservés.',
      )
    )
      return;
    setBusy(true);
    setNotice('');
    try {
      await deleteContent(kind, record.item.id, record.revision);
      if (editor?.item.id === record.item.id || dirty) {
        setEditor(null);
        setDirty(false);
      }
      await refresh();
      setNotice('Contenu supprimé du catalogue.');
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Suppression impossible.');
    } finally {
      setBusy(false);
    }
  };
  if (user?.space !== 'admin') return null;
  const records: ContentRecord<ContentItem>[] =
    kind === 'campaigns' ? campaigns : project_calls;
  const filtered = records.filter(({ item }) =>
    ('name' in item ? item.name.fr : item.title)
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const campaign =
    editor?.kind === 'campaigns' ? (editor.item as Campaign) : null;
  const project =
    editor?.kind === 'project_calls' ? (editor.item as ProjectCall) : null;
  const textField = (
    label: string,
    value: string,
    onChange: (value: string) => void,
    required = false,
    multiline = false,
  ) => (
    <label
      className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-slate-700"
      key={label}
    >
      {label}
      {required ? ' *' : ''}
      {multiline ? (
        <textarea
          aria-label={label + (required ? ' *' : '')}
          className={inputClass}
          rows={3}
          value={value}
          required={required}
          maxLength={20000}
          onChange={(e) => onChange(e.target.value)}
          disabled={busy}
        />
      ) : (
        <input
          aria-label={label + (required ? ' *' : '')}
          className={inputClass}
          value={value}
          required={required}
          maxLength={20000}
          onChange={(e) => onChange(e.target.value)}
          disabled={busy}
        />
      )}
    </label>
  );
  const numberField = (
    label: string,
    value: number,
    onChange: (value: number) => void,
    min = 0,
    step = '0.01',
  ) => (
    <label
      className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-slate-700"
      key={label}
    >
      {label} *
      <input
        type="number"
        className={inputClass}
        required
        min={min}
        max={Number.MAX_SAFE_INTEGER}
        step={step}
        value={Number.isNaN(value) ? '' : value}
        onChange={(e) => onChange(e.target.valueAsNumber)}
        disabled={busy}
      />
    </label>
  );
  return (
    <section
      id="admin-content"
      aria-labelledby="content-heading"
      className="scroll-mt-28 rounded-[20px] border border-[#EEF0F6] bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="content-heading" className="text-lg font-bold text-slate-900">
            Gestion des contenus
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Campagnes de collecte et appels à projets
          </p>
        </div>
        <Link
          to={kind === 'campaigns' ? '/campagnes' : '/projets'}
          className="inline-flex items-center gap-2 text-sm font-medium text-violet-700"
        >
          Voir la page publique
          <ExternalLink size={15} />
        </Link>
      </div>
      <p
        className={`my-4 rounded-xl p-3 text-xs leading-relaxed ${CONTENT_MODE === 'local' ? 'bg-amber-50 text-amber-900' : 'bg-green-50 text-green-900'}`}
      >
        {CONTENT_MODE === 'local'
          ? 'Mode local de préparation : les changements sont enregistrés dans ce navigateur uniquement (y compris les onglets du même site). Ils ne sont pas publiés pour les autres visiteurs. La base Supabase sera raccordée à la fin du site.'
          : 'Mode Supabase : les modifications sont publiées dans la base partagée. Seuls les administrateurs authentifiés peuvent écrire.'}
      </p>
      <div
        className="mb-4 flex flex-wrap gap-2"
        role="group"
        aria-label="Type de contenu"
      >
        {(['campaigns', 'project_calls'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            disabled={busy}
            aria-pressed={kind === tab}
            onClick={() => {
              if (mayLeave()) {
                setKind(tab);
                setEditor(null);
                setDirty(false);
                setNotice('');
                setSearch('');
              }
            }}
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${kind === tab ? 'bg-violet-100 text-violet-800' : 'bg-slate-100 text-slate-600'}`}
          >
            {tab === 'campaigns' ? 'Campagnes' : 'Appels à projets'} (
            {tab === 'campaigns' ? campaigns.length : project_calls.length})
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={exportCatalogue}
        disabled={loading || !!error || busy}
        className="mb-4 text-sm font-medium text-violet-700 underline disabled:opacity-50"
      >
        Exporter le catalogue (sauvegarde JSON)
      </button>
      {notice && (
        <p
          role="status"
          className="mb-4 rounded-xl bg-violet-50 p-3 text-sm text-violet-950"
        >
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="my-4 text-sm text-red-700">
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
      {loading ? (
        <p role="status">Chargement…</p>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap gap-3">
            <label className="w-full min-w-0 sm:w-auto sm:flex-1">
              <span className="sr-only">Rechercher un contenu</span>
              <input
                type="search"
                className={inputClass}
                placeholder="Rechercher un contenu…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <button
              type="button"
              disabled={busy || !!error}
              className={buttonClass}
              onClick={() => {
                if (mayLeave())
                  start({ kind, item: newContent(kind), revision: null });
              }}
            >
              <Plus size={16} />
              {kind === 'campaigns'
                ? 'Ajouter une campagne'
                : 'Ajouter un appel à projets'}
            </button>
          </div>
          {editor && (
            <form
              ref={editorRef}
              onSubmit={submit}
              className="mb-6 rounded-2xl border border-violet-200 bg-violet-50/40 p-4 sm:p-5"
              aria-label="Éditeur de contenu"
            >
              <fieldset disabled={busy} className="flex min-w-0 flex-col gap-5">
                <legend className="mb-4 font-semibold text-violet-950">
                  {editor.revision === null ? 'Créer' : 'Modifier'}{' '}
                  {editor.kind === 'campaigns'
                    ? 'une campagne'
                    : 'un appel à projets'}
                </legend>
                <p className="text-xs text-slate-500">
                  Les champs marqués * sont obligatoires.{' '}
                  {dirty ? 'Modifications non enregistrées.' : ''}
                </p>
                {campaign && (
                  <>
                    <label className="text-sm font-medium text-slate-700">
                      Langue des textes
                      <select
                        className={`${inputClass} mt-1.5`}
                        value={editLang}
                        onChange={(e) =>
                          setEditLang(e.target.value as typeof editLang)
                        }
                      >
                        {LANG_CODES.map((lang) => (
                          <option key={lang} value={lang}>
                            {lang.toUpperCase()}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {CAMPAIGN_TEXT_FIELDS.map((key) =>
                        textField(
                          `${textLabels[key]} (${editLang.toUpperCase()})`,
                          campaign[key][editLang],
                          (value) =>
                            patch({
                              [key]: { ...campaign[key], [editLang]: value },
                            }),
                          true,
                          ['description', 'quote'].includes(key),
                        ),
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      Chaque langue est indépendante. Vérifiez FR, EN, DE et ES
                      avant publication.
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {numberField(
                        'Objectif (€)',
                        campaign.goal,
                        (value) => patch({ goal: value }),
                        0.01,
                      )}
                      {numberField(
                        'Montant collecté (€)',
                        campaign.raised,
                        (value) => patch({ raised: value }),
                      )}
                      {numberField(
                        'Progression (%)',
                        Number.isFinite(campaign.raised / campaign.goal)
                          ? Math.round(
                              (campaign.raised / campaign.goal) * 10000,
                            ) / 100
                          : 0,
                        (value) =>
                          patch({
                            raised: Math.round(campaign.goal * value) / 100,
                          }),
                      )}
                      {numberField(
                        'Nombre de soutiens',
                        campaign.supporters,
                        (value) => patch({ supporters: value }),
                        0,
                        '1',
                      )}
                      {numberField(
                        'Jours restants',
                        campaign.daysLeft,
                        (value) => patch({ daysLeft: value }),
                        0,
                        '1',
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      La progression est calculée à partir du montant collecté
                      et de l’objectif. Modifier le pourcentage ajuste le
                      montant collecté ; un dépassement de 100 % est autorisé.
                    </p>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={campaign.featured}
                        onChange={(e) => patch({ featured: e.target.checked })}
                      />
                      Mettre en vedette (la première campagne marquée est
                      affichée en tête)
                    </label>
                  </>
                )}
                {project && (
                  <>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {Object.entries(projectLabels).map(([key, label]) =>
                        textField(
                          label,
                          String(project[key as keyof ProjectCall] ?? ''),
                          (value) => patch({ [key]: value }),
                          ['title', 'summary', 'imageAlt', 'funding'].includes(
                            key,
                          ),
                          ['summary', 'funding', 'conclusion'].includes(key),
                        ),
                      )}
                      {numberField(
                        'Enveloppe globale (€)',
                        project.budget,
                        (value) => patch({ budget: value }),
                        0.01,
                      )}
                    </div>
                    <div className="grid gap-4">
                      {(
                        [
                          ['applicants', 'Candidats éligibles'],
                          ['eligibleProjects', 'Projets éligibles'],
                          ['conditions', 'Conditions'],
                        ] as const
                      ).map(([key, label]) =>
                        textField(
                          `${label} (une entrée par ligne)`,
                          project[key].join('\n'),
                          (value) => patch({ [key]: value.split('\n') }),
                          true,
                          true,
                        ),
                      )}
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={!!project.fundingRange}
                        onChange={(e) =>
                          patch({
                            fundingRange: e.target.checked
                              ? { min: 0, max: project.budget, unit: 'projet' }
                              : undefined,
                          })
                        }
                      />
                      Préciser une fourchette de financement par bénéficiaire
                    </label>
                    {project.fundingRange && (
                      <div className="grid gap-4 sm:grid-cols-3">
                        {numberField(
                          'Minimum (€)',
                          project.fundingRange.min,
                          (value) =>
                            patch({
                              fundingRange: {
                                ...project.fundingRange,
                                min: value,
                              },
                            }),
                        )}
                        {numberField(
                          'Maximum (€)',
                          project.fundingRange.max,
                          (value) =>
                            patch({
                              fundingRange: {
                                ...project.fundingRange,
                                max: value,
                              },
                            }),
                          0.01,
                        )}
                        <label className="text-sm font-medium">
                          Unité
                          <select
                            className={`${inputClass} mt-1.5`}
                            value={project.fundingRange.unit}
                            onChange={(e) =>
                              patch({
                                fundingRange: {
                                  ...project.fundingRange,
                                  unit: e.target.value,
                                },
                              })
                            }
                          >
                            {[
                              'projet',
                              'projet ou consortium',
                              'consortium',
                            ].map((unit) => (
                              <option key={unit}>{unit}</option>
                            ))}
                          </select>
                        </label>
                      </div>
                    )}
                  </>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium text-slate-700">
                    Catégorie *
                    <select
                      className={`${inputClass} mt-1.5`}
                      value={editor.item.category}
                      onChange={(e) => patch({ category: e.target.value })}
                    >
                      {Object.entries(
                        campaign ? campaignCategories : PROJECT_CATEGORIES,
                      ).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  {textField(
                    'Image (URL https:// ou chemin local)',
                    editor.item.image,
                    (value) => patch({ image: value }),
                    true,
                  )}
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    className={buttonClass}
                    disabled={busy || !!error}
                    type="submit"
                  >
                    <Save size={16} />
                    {busy ? 'Enregistrement…' : 'Enregistrer'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm"
                    onClick={() => {
                      if (mayLeave()) {
                        setEditor(null);
                        setDirty(false);
                      }
                    }}
                  >
                    <X size={16} />
                    Annuler
                  </button>
                </div>
              </fieldset>
            </form>
          )}
          <ul className="divide-y divide-slate-100">
            {filtered.map((record) => (
              <li
                key={record.item.id}
                className="flex flex-col items-start gap-3 py-4 sm:flex-row sm:items-center"
              >
                <div className="w-full min-w-0 sm:w-auto sm:flex-1">
                  <h3 className="break-words text-sm font-semibold text-slate-900">
                    {'name' in record.item
                      ? record.item.name.fr
                      : record.item.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {'raised' in record.item
                      ? `${record.item.raised.toLocaleString('fr-FR')} € / ${record.item.goal.toLocaleString('fr-FR')} € · ${Math.round((record.item.raised / record.item.goal) * 100)} %`
                      : `Enveloppe : ${record.item.budget.toLocaleString('fr-FR')} €`}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy || !!error}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-800"
                    aria-label={`Modifier ${'name' in record.item ? record.item.name.fr : record.item.title}`}
                    onClick={() => {
                      if (mayLeave())
                        start({
                          kind,
                          item: record.item,
                          revision: record.revision,
                        });
                    }}
                  >
                    <Pencil size={14} />
                    Modifier
                  </button>
                  <button
                    type="button"
                    disabled={busy || !!error}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
                    aria-label={`Supprimer ${'name' in record.item ? record.item.name.fr : record.item.title}`}
                    onClick={() => void remove(record)}
                  >
                    <Trash2 size={14} />
                    Supprimer
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {!filtered.length && (
            <p className="py-8 text-center text-sm text-slate-500">
              Aucun contenu à afficher.
            </p>
          )}
        </>
      )}
    </section>
  );
}
