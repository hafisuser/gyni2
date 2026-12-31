import type { ProjectApplication } from '@/lib/projectApplications';
import {
  APPLICATION_STEPS,
  ATTACHMENT_KINDS,
  DECLARATIONS,
} from '@/lib/projectApplicationForm';
import {
  ASM_APPLICATION_EMAIL,
  formatApplicationDate,
  getApplicationPreviewSections,
} from '@/lib/projectApplicationPreview';

/** Document complet à l’écran et à l’impression : aucun contenu coupé ou replié. */
export default function ProjectApplicationDocument({
  application,
}: {
  application: ProjectApplication;
}) {
  return (
    <article
      className="application-document"
      aria-labelledby="application-document-title"
      lang="fr"
    >
      <header className="application-document-header">
        <div>
          <p className="application-document-brand">Amour Solidarité Mondial</p>
          <p className="application-document-kicker">
            Portail ASM · Appels à projets
          </p>
        </div>
        <p className="application-document-contact">{ASM_APPLICATION_EMAIL}</p>
      </header>
      <h1 id="application-document-title">Formulaire de candidature</h1>
      <div className="application-document-meta">
        <p>
          <strong>Programme n° {application.programId} :</strong>{' '}
          {application.programTitle}
        </p>
        <p>
          <strong>Projet :</strong> {application.fields.title}
        </p>
        <p>
          <strong>Référence locale :</strong> {application.id}
        </p>
        <p>
          <strong>Préparé le :</strong>{' '}
          {formatApplicationDate(application.createdAt)}
        </p>
      </div>
      <p className="application-document-notice">
        <strong>Copie du dossier enregistré sur cet appareil.</strong> Ce
        document n’est ni un accusé de réception par ASM ni une décision de
        financement. Il peut être envoyé par vos soins à ASM, accompagné des
        pièces justificatives.
      </p>
      {getApplicationPreviewSections(application).map((section, index) => (
        <section key={section.title} className="application-document-section">
          <h2>
            {index + 1}. {section.title}
          </h2>
          <dl>
            {section.fields.map((field) => (
              <div key={field.key} className="application-document-field">
                <dt>{field.label}</dt>
                <dd>{field.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <section className="application-document-section">
        <h2>5. {APPLICATION_STEPS[4]}</h2>
        <p className="application-document-small">
          Inventaire des fichiers joints au dossier local. Les fichiers
          eux-mêmes ne sont pas incorporés au PDF : joignez-les séparément à
          votre e-mail.
        </p>
        {application.attachments.length ? (
          <table className="application-document-attachments">
            <caption className="sr-only">
              Liste des pièces jointes au dossier
            </caption>
            <thead>
              <tr>
                <th scope="col">Nature du document</th>
                <th scope="col">Nom du fichier</th>
                <th scope="col">Taille</th>
              </tr>
            </thead>
            <tbody>
              {application.attachments.map((attachment) => (
                <tr key={attachment.id}>
                  <td>{ATTACHMENT_KINDS[attachment.kind]}</td>
                  <td>{attachment.file.name}</td>
                  <td>{Math.ceil(attachment.file.size / 1024)} Ko</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>Aucune pièce jointe.</p>
        )}
      </section>
      <section className="application-document-section">
        <h2>6. {APPLICATION_STEPS[5]}</h2>
        <ul className="application-document-declarations">
          {DECLARATIONS.map((declaration) => (
            <li key={declaration.key}>
              <strong>
                {application.fields[declaration.key]
                  ? 'Déclaration acceptée'
                  : 'Déclaration non acceptée'}{' '}
                —{' '}
              </strong>
              {declaration.label}
            </li>
          ))}
        </ul>
        <dl>
          <div className="application-document-field">
            <dt>Fait à</dt>
            <dd>{application.fields.signaturePlace || 'Non renseigné'}</dd>
          </div>
          <div className="application-document-field">
            <dt>Nom et prénom du déclarant</dt>
            <dd>{application.fields.signature || 'Non renseigné'}</dd>
          </div>
          <div className="application-document-field">
            <dt>Date et heure de l’enregistrement de la déclaration</dt>
            <dd>
              {new Date(application.createdAt).toLocaleString('fr-FR', {
                timeZone: 'UTC',
              })}{' '}
              UTC
            </dd>
          </div>
        </dl>
        <p className="application-document-small">
          Le nom saisi dans le formulaire ne constitue pas une signature
          électronique certifiée.
        </p>
      </section>
      <footer className="application-document-footer">
        Amour Solidarité Mondial · Dossier de candidature · Référence{' '}
        {application.id}. Les enveloppes annoncées et la candidature ne
        garantissent aucune attribution de financement.
      </footer>
    </article>
  );
}
