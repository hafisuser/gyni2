/** Persistence locale explicite des dossiers ET des fichiers (IndexedDB).
 * Aucun appel serveur : ces dossiers ne sont pas transmis à ASM.
 * Pour la production : authentification serveur, stockage privé, RLS, contrôle
 * des pièces jointes, antivirus et politique de conservation sont nécessaires.
 */
import type { AppUser } from '@/auth/AuthContext';
import type { ProjectCall } from './projects';
import {
  APPLICATION_STEPS,
  validateApplicationStep,
  validateAttachmentContent,
  type ApplicationFields,
  type ApplicationAttachment,
} from './projectApplicationForm';

export interface ProjectApplication {
  id: string;
  userId: string;
  programId: number;
  programTitle: string;
  createdAt: string;
  status: 'stored_locally';
  fields: ApplicationFields;
  attachments: ApplicationAttachment[];
}
const DATABASE = 'asm-project-applications';
const STORE = 'applications';
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined')
      return reject(
        new Error(
          'Le stockage local des fichiers est indisponible dans ce navigateur.',
        ),
      );
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(STORE, { keyPath: 'id' });
      store.createIndex('userId', 'userId');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(
        new Error(
          'Impossible d’ouvrir le stockage local. Autorisez le stockage du navigateur.',
        ),
      );
    request.onblocked = () =>
      reject(
        new Error(
          'Le stockage est bloqué. Fermez les autres onglets du site puis réessayez.',
        ),
      );
  });
}
export async function listLocalProjectApplications(
  userId: string,
): Promise<ProjectApplication[]> {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = db
        .transaction(STORE, 'readonly')
        .objectStore(STORE)
        .index('userId')
        .getAll(userId);
      request.onsuccess = () =>
        resolve(
          (request.result as ProjectApplication[]).sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt),
          ),
        );
      request.onerror = () =>
        reject(
          new Error(
            'Impossible de lire les dossiers enregistrés sur cet appareil.',
          ),
        );
    });
  } finally {
    db.close();
  }
}
/** Lit uniquement le dossier demandé, filtré par son propriétaire local. */
export async function getLocalProjectApplication(
  id: string,
  userId: string,
): Promise<ProjectApplication | null> {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = db
        .transaction(STORE, 'readonly')
        .objectStore(STORE)
        .get(id);
      request.onsuccess = () => {
        const record = request.result as ProjectApplication | undefined;
        resolve(record?.userId === userId ? record : null);
      };
      request.onerror = () =>
        reject(new Error('Impossible de lire ce dossier sur cet appareil.'));
    });
  } finally {
    db.close();
  }
}

export async function saveLocalProjectApplication(input: {
  id: string;
  user: AppUser;
  project: ProjectCall;
  fields: ApplicationFields;
  attachments: ApplicationAttachment[];
}): Promise<ProjectApplication> {
  if (input.user.space !== 'participant')
    throw new Error(
      'Connectez-vous avec un compte participant ou soumissionnaire.',
    );
  if (
    input.fields.email.trim().toLowerCase() !==
    input.user.email.trim().toLowerCase()
  )
    throw new Error(
      'L’adresse e-mail du dossier doit correspondre à celle du compte connecté.',
    );
  for (let step = 0; step < APPLICATION_STEPS.length; step++) {
    if (
      Object.keys(
        validateApplicationStep(
          step,
          input.fields,
          input.attachments,
          input.project,
        ),
      ).length
    )
      throw new Error(
        'Le dossier est incomplet. Vérifiez toutes les étapes avant de l’enregistrer.',
      );
  }
  for (const attachment of input.attachments) {
    const error = await validateAttachmentContent(attachment.file);
    if (error) throw new Error(`${attachment.file.name} : ${error}`);
  }
  const application: ProjectApplication = {
    id: input.id,
    userId: input.user.id,
    programId: input.project.id,
    programTitle: input.project.title,
    createdAt: new Date().toISOString(),
    status: 'stored_locally',
    fields: { ...input.fields, email: input.user.email },
    attachments: input.attachments,
  };
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE, 'readwrite');
      transaction.objectStore(STORE).add(application);
      transaction.oncomplete = () => resolve();
      transaction.onabort = () =>
        reject(
          new Error(
            'Enregistrement local impossible (stockage plein, dossier déjà enregistré ou accès refusé). Aucun envoi à ASM n’a été effectué.',
          ),
        );
      transaction.onerror = () => {
        /* onabort fournit l’erreur définitive de la transaction. */
      };
    });
    window.dispatchEvent(new Event('asm-project-applications-changed'));
    return application;
  } finally {
    db.close();
  }
}
export async function deleteLocalProjectApplication(
  id: string,
  userId: string,
): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE, 'readwrite');
      const store = transaction.objectStore(STORE);
      const request = store.get(id);
      request.onsuccess = () => {
        if (request.result?.userId === userId) store.delete(id);
        else transaction.abort();
      };
      transaction.oncomplete = () => resolve();
      transaction.onabort = () =>
        reject(new Error('Impossible de supprimer ce dossier local.'));
      transaction.onerror = () => {};
    });
    window.dispatchEvent(new Event('asm-project-applications-changed'));
  } finally {
    db.close();
  }
}
