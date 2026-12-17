import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { applicationPreviewPath } from '@/lib/projectApplicationPreview';
import { downloadApplicationFile as download } from '@/lib/projectApplicationDownloads';
import { Download, Trash2, FileText } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { formatProjectBudget } from '@/lib/projects';
import {
  listLocalProjectApplications,
  deleteLocalProjectApplication,
  type ProjectApplication,
} from '@/lib/projectApplications';

export default function MyProjectApplications({
  onApplicationsChange,
  onApplicationsError,
}: {
  onApplicationsChange?: (applications: ProjectApplication[]) => void;
  onApplicationsError?: (message: string) => void;
} = {}) {
  const { user } = useAuth();
  const [applications, setApplications] = useState<ProjectApplication[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);
  useEffect(() => {
    if (!user) return;
    let active = true;
    const load = async () => {
      try {
        const dossiers = await listLocalProjectApplications(user.id);
        if (active) {
          setApplications(dossiers);
          setError('');
        }
      } catch (error) {
        if (active)
          setError(
            error instanceof Error
              ? error.message
              : 'Impossible de lire les dossiers locaux.',
          );
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    window.addEventListener('asm-project-applications-changed', load);
    return () => {
      active = false;
      window.removeEventListener('asm-project-applications-changed', load);
    };
  }, [user]);

  useEffect(() => {
    if (!loading) {
      onApplicationsError?.(error);
      if (!error) onApplicationsChange?.(applications);
    }
  }, [applications, loading, error, onApplicationsChange, onApplicationsError]);
  const remove = async (application: ProjectApplication) => {
    if (
      !user ||
      !window.confirm(
        'Supprimer définitivement ce dossier et ses pièces jointes de cet appareil ?',
      )
    )
      return;
    setDeleting(application.id);
    try {
      await deleteLocalProjectApplication(application.id, user.id);
      setApplications((current) =>
        current.filter((item) => item.id !== application.id),
      );
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Suppression impossible.',
      );
    } finally {
      setDeleting(null);
    }
  };

  return (
    <section
      lang="fr"
      id="mes-candidatures"
      aria-labelledby="my-applications-title"
      className="rounded-2xl border border-[#111827]/10 bg-white p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2
          id="my-applications-title"
          className="text-xl font-semibold text-[#111827]"
        >
          Historique de mes candidatures
        </h2>
        <a
          href="/projets#project-list"
          className="text-sm font-medium text-[var(--space-primary,#FC640F)] underline underline-offset-4"
        >
          Consulter les appels à projets
        </a>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-[#111827]/60">
        Mode démonstration : ces dossiers sont stockés dans ce navigateur et ne
        sont pas transmis automatiquement à ASM. Un éventuel envoi manuel par
        e-mail n’est pas vérifié par le site. Ils ne sont pas accessibles depuis
        un autre appareil. Pensez à télécharger vos copies avant d’effacer les
        données du navigateur. Chaque dossier est disponible en aperçu complet
        pour l’imprimer en PDF et préparer son envoi par e-mail.
      </p>
      {error && (
        <p role="alert" className="mt-4 text-sm text-red-700">
          {error}
        </p>
      )}
      {loading ? (
        <p role="status" className="mt-4 text-sm">
          Chargement…
        </p>
      ) : !applications.length ? (
        <p className="mt-4 text-sm text-[#111827]/60">
          Aucun dossier enregistré sur cet appareil pour ce compte.
        </p>
      ) : (
        <ul className="mt-5 space-y-4">
          {applications.map((application) => (
            <li
              key={application.id}
              className="rounded-xl border border-[#111827]/10 p-4"
            >
              <details>
                <summary className="cursor-pointer text-sm font-semibold text-[#111827]">
                  {application.fields.title}
                  <span className="ml-2 text-xs font-normal text-amber-700">
                    Enregistré localement · envoi manuel
                  </span>
                </summary>
                <div className="mt-4 space-y-3 text-sm text-[#111827]/75">
                  <p>{application.programTitle}</p>
                  <p className="break-all text-xs">
                    Référence : {application.id}
                  </p>
                  <p>
                    Enregistré le{' '}
                    {new Date(application.createdAt).toLocaleString('fr-FR')}
                  </p>
                  <p>Participant : {application.fields.fullName}</p>
                  <p>
                    Budget total :{' '}
                    {formatProjectBudget(
                      Number(application.fields.totalBudget),
                    )}{' '}
                    · Demande :{' '}
                    {formatProjectBudget(
                      Number(application.fields.requestedAmount),
                    )}
                  </p>
                  <p className="whitespace-pre-wrap">
                    {application.fields.summary}
                  </p>
                  <p className="font-medium">Pièces jointes conservées :</p>
                  <ul className="space-y-2">
                    {application.attachments.map((attachment) => (
                      <li key={attachment.id}>
                        <button
                          type="button"
                          onClick={() =>
                            download(attachment.file, attachment.file.name)
                          }
                          className="inline-flex max-w-full items-center gap-2 text-left text-[var(--space-primary,#FC640F)] underline underline-offset-4"
                        >
                          <Download size={14} className="shrink-0" />
                          <span className="break-all">
                            {attachment.file.name}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </details>
              <div className="mt-4 flex flex-wrap gap-4">
                <Link
                  to={applicationPreviewPath(application.id)}
                  aria-label={`Ouvrir l’aperçu du dossier ${application.fields.title}`}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1B1A1B] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[var(--space-primary,#FC640F)]"
                >
                  <FileText size={14} />
                  Aperçu / PDF / E-mail
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    const copy = {
                      ...application,
                      attachments: application.attachments.map(
                        (attachment) => ({
                          kind: attachment.kind,
                          name: attachment.file.name,
                          type: attachment.file.type,
                          size: attachment.file.size,
                        }),
                      ),
                    };
                    download(
                      new Blob([JSON.stringify(copy, null, 2)], {
                        type: 'application/json',
                      }),
                      `${application.id}.json`,
                    );
                  }}
                  className="inline-flex items-center gap-2 text-xs font-medium text-[#111827]"
                >
                  <Download size={14} />
                  Télécharger les réponses (JSON)
                </button>
                <button
                  type="button"
                  disabled={deleting !== null}
                  onClick={() => void remove(application)}
                  className="inline-flex items-center gap-2 text-xs font-medium text-red-700 disabled:opacity-50"
                >
                  <Trash2 size={14} />
                  {deleting === application.id
                    ? 'Suppression…'
                    : 'Supprimer le dossier local'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
