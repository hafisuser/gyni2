import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Mail, Printer } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import {
  getLocalProjectApplication,
  type ProjectApplication,
} from '@/lib/projectApplications';
import {
  ASM_APPLICATION_EMAIL,
  buildApplicationEmailUrl,
} from '@/lib/projectApplicationPreview';
import { downloadApplicationFile } from '@/lib/projectApplicationDownloads';
import ProjectApplicationDocument from '@/components/projects/ProjectApplicationDocument';
import '@/components/projects/ProjectApplicationDocument.css';

const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-[#1B1A1B] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#FC640F] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FC640F]';

export default function ProjectApplicationPreviewPage() {
  const { user } = useAuth();
  const { applicationId } = useParams();
  const [application, setApplication] = useState<ProjectApplication | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setApplication(null);
    if (!user || !applicationId) {
      setLoading(false);
      return;
    }
    getLocalProjectApplication(applicationId, user.id)
      .then((record) => {
        if (active) setApplication(record);
      })
      .catch((error: unknown) => {
        if (active)
          setError(
            error instanceof Error
              ? error.message
              : 'Impossible de lire ce dossier sur cet appareil.',
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applicationId, user]);

  useEffect(() => {
    if (!application) return;
    const previousTitle = document.title;
    const previewTitle = `Candidature ASM - ${application.fields.title.replace(/[\\/:*?"<>|\r\n]/g, ' ').slice(0, 80)}`;
    document.title = previewTitle;
    return () => {
      // Ne pas écraser le titre de la nouvelle route déjà posé par Seo.
      if (document.title === previewTitle) document.title = previousTitle;
    };
  }, [application]);

  return (
    <main
      className="application-preview-page min-h-screen bg-[#F4F4F5] px-4 py-8 text-[#1B1A1B] sm:px-8"
      lang="fr"
      style={{ fontFamily: 'Inter, sans-serif' }}
    >
      <div className="application-preview-controls mx-auto mb-6 max-w-[960px]">
        <Link
          to="/participant#mes-candidatures"
          className="mb-5 inline-flex items-center gap-2 text-sm font-medium underline underline-offset-4"
        >
          <ArrowLeft size={16} />
          Historique de mes candidatures
        </Link>
        <h2 className="text-2xl font-semibold">
          Aperçu de votre dossier de candidature
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-[#1B1A1B]/70">
          Votre dossier enregistré est disponible dans l’historique de votre
          espace participant ou soumissionnaire. Dans le mode actuel, il reste
          conservé sur ce navigateur et n’a pas été transmis automatiquement à
          ASM.
        </p>
        {application && (
          <>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className={buttonClass}
              >
                <Printer size={18} />
                Imprimer / Enregistrer en PDF
              </button>
              <a
                href={buildApplicationEmailUrl(application)}
                aria-describedby="application-email-help"
                className={buttonClass}
              >
                <Mail size={18} />
                Préparer l’e-mail à ASM
              </a>
            </div>
            <div className="mt-5 rounded-2xl border border-[#FC640F]/25 bg-white p-5 text-sm leading-relaxed">
              <h3 className="font-semibold">
                Comment envoyer votre dossier à ASM ?
              </h3>
              <ol
                id="application-email-help"
                className="mt-3 list-decimal space-y-2 pl-5"
              >
                <li>
                  Cliquez sur « Imprimer / Enregistrer en PDF », puis choisissez
                  « Enregistrer au format PDF » dans la fenêtre d’impression de
                  votre navigateur.
                </li>
                <li>
                  Téléchargez les pièces justificatives ci-dessous : leur
                  contenu n’est pas intégré au PDF.
                </li>
                <li>
                  Cliquez sur « Préparer l’e-mail à ASM » pour ouvrir un
                  brouillon dans votre messagerie, destiné à{' '}
                  <strong>{ASM_APPLICATION_EMAIL}</strong>, l’adresse de contact
                  affichée sur le site.
                </li>
                <li>
                  <strong>
                    Joignez vous-même le PDF et les pièces justificatives
                  </strong>
                  , vérifiez les informations puis envoyez votre message.
                </li>
              </ol>
              <p className="mt-3 text-xs text-[#1B1A1B]/60">
                Ce bouton ne peut pas ajouter automatiquement de pièces jointes
                et n’envoie aucun e-mail depuis le site. Si aucune messagerie ne
                s’ouvre, écrivez directement à l’adresse ci-dessus. L’historique
                ne permet pas de vérifier l’envoi ou la réception de cet e-mail.
              </p>
            </div>
          </>
        )}
      </div>
      {loading ? (
        <p
          role="status"
          className="application-preview-controls mx-auto max-w-[960px] p-6"
        >
          Chargement du dossier…
        </p>
      ) : error ? (
        <p
          role="alert"
          className="application-preview-controls mx-auto max-w-[960px] rounded-xl bg-red-50 p-6 text-red-700"
        >
          {error}
        </p>
      ) : !application ? (
        <p
          role="status"
          className="application-preview-controls mx-auto max-w-[960px] rounded-xl bg-white p-6"
        >
          Dossier introuvable pour ce compte sur cet appareil. Il a peut-être
          été supprimé ou enregistré dans un autre navigateur.
        </p>
      ) : (
        <>
          <div className="application-preview-sheet mx-auto max-w-[960px] rounded-2xl bg-white p-6 shadow-sm sm:p-12">
            <ProjectApplicationDocument application={application} />
          </div>
          <section
            className="application-preview-controls mx-auto mt-6 max-w-[960px] rounded-2xl bg-white p-6"
            aria-labelledby="preview-attachments-title"
          >
            <h2
              id="preview-attachments-title"
              className="text-lg font-semibold"
            >
              Télécharger les pièces jointes pour l’e-mail
            </h2>
            <ul className="mt-4 space-y-3">
              {application.attachments.map((attachment) => (
                <li key={attachment.id}>
                  <button
                    type="button"
                    onClick={() =>
                      downloadApplicationFile(
                        attachment.file,
                        attachment.file.name,
                      )
                    }
                    className="inline-flex max-w-full items-center gap-2 text-left text-sm text-[#1B1A1B] underline underline-offset-4"
                  >
                    <Download size={16} className="shrink-0" />
                    <span className="break-all">{attachment.file.name}</span>
                  </button>
                </li>
              ))}
            </ul>
            <Link
              to="/participant#mes-candidatures"
              className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-[#FC640F]"
            >
              <ArrowLeft size={16} />
              Retrouver tous mes dossiers dans l’historique
            </Link>
          </section>
        </>
      )}
    </main>
  );
}
