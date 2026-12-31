import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ChangeEvent,
} from 'react';
import { Navigate } from 'react-router-dom';
import { applicationPreviewPath } from '@/lib/projectApplicationPreview';
import { ArrowLeft, ArrowRight, FileText, Trash2 } from 'lucide-react';
import { useAuth, type AppUser } from '@/auth/AuthContext';
import { formatProjectBudget, type ProjectCall } from '@/lib/projects';
import {
  APPLICATION_STEPS,
  EMPTY_APPLICATION,
  DECLARATIONS,
  ATTACHMENT_KINDS,
  ACCEPTED_FILE_TYPES,
  MAX_ATTACHMENTS,
  MAX_TOTAL_SIZE,
  fieldsForStep,
  validateApplicationStep,
  validateAttachmentContent,
  type ApplicationFields,
  type ApplicationAttachment,
  type AttachmentKind,
  type FormField,
} from '@/lib/projectApplicationForm';
import {
  saveLocalProjectApplication,
  type ProjectApplication,
} from '@/lib/projectApplications';
import ApplicantAuthGate from './ApplicantAuthGate';

const inputClass =
  'mt-2 w-full rounded-xl border border-[#1B1A1B]/20 bg-white px-4 py-3 text-sm text-[#1B1A1B] focus:border-[#FC640F] focus:outline-none focus:ring-2 focus:ring-[#FC640F]/20 disabled:bg-gray-100';
const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-[#1B1A1B] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#FC640F] disabled:cursor-not-allowed disabled:opacity-50';

function ApplicationField({
  field,
  value,
  error,
  onChange,
}: {
  field: FormField;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const id = `application-${field.key}`;
  const common = {
    id,
    name: field.key,
    value,
    required: field.required,
    'aria-invalid': error ? (true as const) : undefined,
    'aria-describedby': `${id}-help ${error ? `${id}-error` : ''}`,
    className: inputClass,
    onChange: (
      event: ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >,
    ) => onChange(event.target.value),
  };
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">
        {field.label}
        {field.required ? ' *' : ''}
      </label>
      {field.type === 'textarea' ? (
        <textarea
          {...common}
          rows={4}
          minLength={field.minLength}
          maxLength={field.maxLength}
        />
      ) : field.type === 'select' ? (
        <select {...common}>
          <option value="">Sélectionner…</option>
          {field.options?.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          {...common}
          type={field.type ?? 'text'}
          minLength={field.minLength}
          maxLength={field.maxLength}
          min={
            field.type === 'number'
              ? field.required
                ? '0.01'
                : '0'
              : undefined
          }
          step={field.type === 'number' ? '0.01' : undefined}
          readOnly={field.key === 'email'}
          autoComplete={
            field.key === 'email'
              ? 'email'
              : field.key === 'fullName'
                ? 'name'
                : field.key === 'phone'
                  ? 'tel'
                  : undefined
          }
        />
      )}
      <p
        id={`${id}-help`}
        className="mt-1 text-xs leading-relaxed text-[#1B1A1B]/60"
      >
        {field.hint ??
          (field.minLength ? `Minimum ${field.minLength} caractères.` : '')}
      </p>
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

function ApplicationSteps({
  project,
  user,
  onDirtyChange,
  onBusyChange,
  onBack,
}: {
  project: ProjectCall;
  user: AppUser;
  onDirtyChange: (dirty: boolean) => void;
  onBusyChange: (busy: boolean) => void;
  onBack: () => void;
}) {
  const [fields, setFields] = useState<ApplicationFields>({
    ...EMPTY_APPLICATION,
    fullName: user.name,
    email: user.email,
  });
  const [attachments, setAttachments] = useState<ApplicationAttachment[]>([]);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [checkingFiles, setCheckingFiles] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [receipt, setReceipt] = useState<ProjectApplication | null>(null);
  const [recordId] = useState(() => `ASM-${crypto.randomUUID()}`);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    onBusyChange(busy);
  }, [busy, onBusyChange]);
  useEffect(() => {
    headingRef.current?.focus();
  }, [step, receipt]);
  useEffect(() => {
    if (Object.keys(errors).length) errorRef.current?.focus();
  }, [errors]);
  useEffect(() => {
    onDirtyChange(dirty);
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, onDirtyChange]);

  const change = <K extends keyof ApplicationFields>(
    key: K,
    value: ApplicationFields[K],
  ) => {
    setDirty(true);
    setFields((current) => ({
      ...current,
      [key]: value,
      ...(key === 'organizationType' && value === 'individual'
        ? { organizationName: '', registrationNumber: '' }
        : {}),
    }));
    if (key === 'organizationType' && value === 'individual')
      setAttachments((current) =>
        current.filter((attachment) => attachment.kind !== 'registration'),
      );
    setErrors((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
  };
  const goBack = () => {
    setErrors({});
    setStep((current) => Math.max(0, current - 1));
  };
  const addFiles = async (kind: AttachmentKind, files: FileList | null) => {
    if (!files?.length) return;
    setCheckingFiles(true);
    setErrors({});
    try {
      const next =
        kind === 'supporting'
          ? [...attachments]
          : attachments.filter((attachment) => attachment.kind !== kind);
      for (const file of Array.from(files)) {
        const error = await validateAttachmentContent(file);
        if (error) throw new Error(`${file.name} : ${error}`);
        next.push({ id: crypto.randomUUID(), kind, file });
      }
      if (next.length > MAX_ATTACHMENTS)
        throw new Error('Au maximum 6 fichiers par dossier.');
      if (
        next.reduce((total, attachment) => total + attachment.file.size, 0) >
        MAX_TOTAL_SIZE
      )
        throw new Error('Le total des pièces jointes dépasse 20 Mo.');
      setAttachments(next);
      setDirty(true);
    } catch (error) {
      setErrors({
        [kind]:
          error instanceof Error
            ? error.message
            : 'Impossible de lire ce fichier.',
      });
    } finally {
      setCheckingFiles(false);
    }
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || checkingFiles || submittingRef.current) return;
    const currentErrors = validateApplicationStep(
      step,
      fields,
      attachments,
      project,
    );
    if (Object.keys(currentErrors).length) return setErrors(currentErrors);
    if (step < 5) {
      setErrors({});
      setStep(step + 1);
      return;
    }
    for (let index = 0; index < 6; index++) {
      const validation = validateApplicationStep(
        index,
        fields,
        attachments,
        project,
      );
      if (Object.keys(validation).length) {
        setStep(index);
        setErrors(validation);
        return;
      }
    }
    submittingRef.current = true;
    setBusy(true);
    setErrors({});
    try {
      const saved = await saveLocalProjectApplication({
        id: recordId,
        user,
        project,
        fields,
        attachments,
      });
      setDirty(false);
      onDirtyChange(false);
      setReceipt(saved);
    } catch (error) {
      setErrors({
        storage:
          error instanceof Error
            ? error.message
            : 'Enregistrement impossible. Vos réponses restent dans ce formulaire pour réessayer.',
      });
    } finally {
      setBusy(false);
      submittingRef.current = false;
    }
  };

  if (receipt)
    return <Navigate to={applicationPreviewPath(receipt.id)} replace />;

  return (
    <div>
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#FC640F]">
          Étape {step + 1} sur 6
        </p>
        <h3
          ref={headingRef}
          tabIndex={-1}
          className="mt-2 text-xl font-semibold focus:outline-none"
        >
          {APPLICATION_STEPS[step]}
        </h3>
        <p className="mt-2 text-xs text-[#1B1A1B]/60">
          Les champs marqués d’un * sont obligatoires. Vos réponses restent
          disponibles en revenant aux étapes précédentes tant que cette fenêtre
          est ouverte.
        </p>
      </div>
      <ol
        className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-3"
        aria-label="Progression de la candidature"
      >
        {APPLICATION_STEPS.map((label, index) => (
          <li
            key={label}
            aria-current={step === index ? 'step' : undefined}
            className={`rounded-lg border p-2 text-xs leading-relaxed ${step === index ? 'border-[#FC640F] bg-[#FC640F]/5 font-semibold' : 'border-[#1B1A1B]/10 text-[#1B1A1B]/60'}`}
          >
            <span className="mr-1 font-semibold">
              {index < step ? '✓' : index + 1}.
            </span>
            {label}
          </li>
        ))}
      </ol>
      <form onSubmit={submit} noValidate>
        {Object.keys(errors).length > 0 && (
          <div
            ref={errorRef}
            tabIndex={-1}
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 focus:outline-none"
          >
            <p className="font-semibold">
              Veuillez corriger les points suivants :
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {Object.entries(errors).map(([key, message]) => (
                <li key={key}>{message}</li>
              ))}
            </ul>
          </div>
        )}
        <fieldset disabled={busy} className="space-y-5 disabled:opacity-60">
          <legend className="sr-only">{APPLICATION_STEPS[step]}</legend>
          {step === 0 && (
            <div className="rounded-xl bg-[#1B1A1B]/5 p-4 text-sm">
              <p className="font-semibold">
                Appel à projets sélectionné · n° {project.id}
              </p>
              <p className="mt-1">{project.title}</p>
              <p className="mt-2 text-[#1B1A1B]/65">
                Enveloppe globale annoncée :{' '}
                {formatProjectBudget(project.budget)}. Ce montant n’est pas un
                financement individuel garanti.
              </p>
            </div>
          )}
          {fieldsForStep(step, fields).map((field) => (
            <ApplicationField
              key={field.key}
              field={field}
              value={fields[field.key]}
              error={errors[field.key]}
              onChange={(value) => change(field.key, value)}
            />
          ))}
          {step === 3 && project.fundingRange && (
            <p className="rounded-xl border border-[#FC640F]/30 p-4 text-sm leading-relaxed">
              Fourchette indicative annoncée :{' '}
              {formatProjectBudget(project.fundingRange.min)} à{' '}
              {formatProjectBudget(project.fundingRange.max)} par{' '}
              {project.fundingRange.unit}. Les conditions définitives restent à
              confirmer ; cette indication ne garantit aucune attribution.
            </p>
          )}
          {step === 4 && (
            <>
              <p className="text-sm leading-relaxed text-[#1B1A1B]/70">
                Présentation du projet et budget obligatoires. Le justificatif
                d’existence légale est requis pour une structure ou un
                consortium. Ne joignez pas de données médicales, de documents
                bancaires ni de pièce d’identité personnelle pour cette
                démonstration.
              </p>
              <p className="text-xs text-[#1B1A1B]/60">
                PDF, JPG, PNG ou XLSX · 5 Mo par fichier · 20 Mo au total · 6
                fichiers maximum.
              </p>
              {(Object.entries(ATTACHMENT_KINDS) as [AttachmentKind, string][])
                .filter(
                  ([kind]) =>
                    kind !== 'registration' ||
                    fields.organizationType !== 'individual',
                )
                .map(([kind, label]) => (
                  <div
                    key={kind}
                    className="rounded-xl border border-[#1B1A1B]/15 p-4"
                  >
                    <label
                      htmlFor={`attachment-${kind}`}
                      className="text-sm font-medium"
                    >
                      {label}
                      {kind !== 'supporting' ? ' *' : ''}
                    </label>
                    <input
                      id={`attachment-${kind}`}
                      type="file"
                      accept={ACCEPTED_FILE_TYPES}
                      multiple={kind === 'supporting'}
                      disabled={checkingFiles}
                      aria-invalid={!!errors[kind]}
                      className="mt-3 block w-full max-w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-[#1B1A1B]/5 file:px-3 file:py-2 file:text-sm"
                      onChange={(event) => {
                        void addFiles(kind, event.target.files);
                        event.target.value = '';
                      }}
                    />
                    {errors[kind] && (
                      <p className="mt-2 text-sm text-red-700">
                        {errors[kind]}
                      </p>
                    )}
                    <ul className="mt-2 space-y-2">
                      {attachments
                        .filter((attachment) => attachment.kind === kind)
                        .map((attachment) => (
                          <li
                            key={attachment.id}
                            className="flex items-center justify-between gap-3 text-xs"
                          >
                            <span className="min-w-0 break-all">
                              <FileText className="mr-1 inline h-4 w-4" />
                              {attachment.file.name} (
                              {Math.ceil(attachment.file.size / 1024)} Ko)
                            </span>
                            <button
                              type="button"
                              disabled={checkingFiles}
                              onClick={() => {
                                setAttachments((current) =>
                                  current.filter(
                                    (item) => item.id !== attachment.id,
                                  ),
                                );
                                setDirty(true);
                              }}
                              aria-label={`Retirer ${attachment.file.name}`}
                              className="shrink-0 rounded p-2 text-red-700 hover:bg-red-50"
                            >
                              <Trash2 size={16} />
                            </button>
                          </li>
                        ))}
                    </ul>
                  </div>
                ))}
              {checkingFiles && (
                <p role="status" className="text-sm">
                  Vérification du fichier…
                </p>
              )}
            </>
          )}
          {step === 5 && (
            <>
              <section className="space-y-2 rounded-xl bg-[#1B1A1B]/5 p-4 text-sm">
                <h4 className="font-semibold">
                  Vérifiez votre dossier avant l’enregistrement local
                </h4>
                <p>Projet : {fields.title}</p>
                <p>
                  Participant : {fields.fullName} · {fields.email}
                </p>
                <p>
                  Structure :{' '}
                  {fields.organizationType === 'individual'
                    ? 'Porteur individuel'
                    : fields.organizationName}
                </p>
                <p>
                  Budget total :{' '}
                  {formatProjectBudget(Number(fields.totalBudget))}
                </p>
                <p>
                  Financement demandé :{' '}
                  {formatProjectBudget(Number(fields.requestedAmount))}
                </p>
                <p>Pièces jointes : {attachments.length}</p>
                <p className="text-xs text-[#1B1A1B]/60">
                  Utilisez « Précédent » pour modifier vos réponses. Les
                  critères propres à l’appel à projets sélectionné restent
                  applicables.
                </p>
              </section>
              {DECLARATIONS.map((declaration) => (
                <label
                  key={declaration.key}
                  className={`flex items-start gap-3 rounded-xl border p-4 text-sm leading-relaxed ${errors[declaration.key] ? 'border-red-300' : 'border-[#1B1A1B]/15'}`}
                >
                  <input
                    type="checkbox"
                    required
                    checked={fields[declaration.key]}
                    aria-invalid={!!errors[declaration.key]}
                    onChange={(event) =>
                      change(declaration.key, event.target.checked)
                    }
                    className="mt-1 h-4 w-4 shrink-0 accent-[#FC640F]"
                  />
                  <span>{declaration.label} *</span>
                </label>
              ))}
              <ApplicationField
                field={{
                  key: 'signature',
                  label: 'Signature — nom et prénom',
                  required: true,
                  maxLength: 160,
                }}
                value={fields.signature}
                error={errors.signature}
                onChange={(value) => change('signature', value)}
              />
              <ApplicationField
                field={{
                  key: 'signaturePlace',
                  label: 'Fait à (ville)',
                  required: true,
                  maxLength: 160,
                }}
                value={fields.signaturePlace}
                error={errors.signaturePlace}
                onChange={(value) => change('signaturePlace', value)}
              />
              <p className="text-xs text-[#1B1A1B]/60">
                La date et l’heure de la déclaration seront enregistrées avec le
                dossier. La saisie de votre nom ne constitue pas une signature
                électronique certifiée.
              </p>
            </>
          )}
        </fieldset>
        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#1B1A1B]/10 pt-5">
          <button
            type="button"
            disabled={busy || checkingFiles}
            onClick={step === 0 ? onBack : goBack}
            className="inline-flex items-center gap-2 rounded-xl border border-[#1B1A1B]/20 px-4 py-3 text-sm disabled:opacity-50"
          >
            <ArrowLeft size={16} />
            {step === 0 ? 'Retour aux détails' : 'Précédent'}
          </button>
          <button
            type="submit"
            disabled={busy || checkingFiles}
            className={buttonClass}
          >
            {busy
              ? 'Enregistrement…'
              : step === 5
                ? 'Enregistrer mon dossier sur cet appareil'
                : 'Continuer'}
            {!busy && <ArrowRight size={16} />}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function ProjectApplicationWizard({
  project,
  onDirtyChange,
  onBusyChange,
  onBack,
}: {
  project: ProjectCall;
  onDirtyChange: (dirty: boolean) => void;
  onBusyChange: (busy: boolean) => void;
  onBack: () => void;
}) {
  const { user } = useAuth();
  return (
    <div className="p-6 sm:p-8">
      <div className="mb-6 border-b border-[#1B1A1B]/10 pb-5 pr-10">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#FC640F]">
          Candidature · programme n° {project.id}
        </p>
        <h2
          id="project-application-title"
          className="mt-2 font-['Bebas_Neue'] text-[28px] leading-tight"
        >
          {project.title}
        </h2>
      </div>
      <p className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950">
        <strong>Mode démonstration locale.</strong> Aucun dossier ni pièce
        jointe n’est transmis à ASM. Utilisez uniquement des informations et
        documents de test. Le dossier sera conservé sur cet appareil après votre
        accord, pas sur un serveur.
      </p>
      {user?.space === 'participant' ? (
        <ApplicationSteps
          key={user.id}
          project={project}
          user={user}
          onDirtyChange={onDirtyChange}
          onBusyChange={onBusyChange}
          onBack={onBack}
        />
      ) : (
        <ApplicantAuthGate />
      )}
    </div>
  );
}
