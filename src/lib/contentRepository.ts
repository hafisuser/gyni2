import { CAMPAIGNS, type Campaign } from './campaigns';
import { PROJECT_CALLS, type ProjectCall } from './projects';
import { CONTENT_MODE, getBackendClient } from './backend';
import {
  validateContent,
  type ContentItem,
  type ContentKind,
  type ContentRecord,
} from './contentValidation';

export const CONTENT_CHANGED = 'asm-content-changed';
const KEY = 'asm-content-v1';
export type Catalogue = {
  campaigns: ContentRecord<Campaign>[];
  project_calls: ContentRecord<ProjectCall>[];
};
export const initialCatalogue = (): Catalogue => ({
  campaigns: CAMPAIGNS.map((item) => ({ item, revision: 1 })),
  project_calls: PROJECT_CALLS.map((item) => ({ item, revision: 1 })),
});

function parseRecords(
  kind: ContentKind,
  rows: unknown,
): ContentRecord<ContentItem>[] {
  if (!Array.isArray(rows)) throw new Error('Catalogue invalide.');
  const ids = new Set<number>();
  return rows.map((row) => {
    if (
      !row ||
      typeof row !== 'object' ||
      !Number.isSafeInteger(row.revision) ||
      row.revision < 1
    )
      throw new Error('Version de contenu invalide.');
    validateContent(kind, row.item);
    if (ids.has(row.item.id)) throw new Error('Identifiant dupliqué.');
    ids.add(row.item.id);
    return row;
  });
}
function readLocal(): Catalogue {
  const raw = localStorage.getItem(KEY);
  if (!raw) return initialCatalogue();
  const parsed = JSON.parse(raw);
  return {
    campaigns: parseRecords(
      'campaigns',
      parsed.campaigns,
    ) as ContentRecord<Campaign>[],
    project_calls: parseRecords(
      'project_calls',
      parsed.project_calls,
    ) as ContentRecord<ProjectCall>[],
  };
}
export async function loadCatalogue(): Promise<Catalogue> {
  if (CONTENT_MODE === 'local') return readLocal();
  const client = getBackendClient();
  const [campaigns, projects] = await Promise.all([
    client.from('cms_campaigns').select('id, content, revision').order('id'),
    client
      .from('cms_project_calls')
      .select('id, content, revision')
      .order('id'),
  ]);
  if (campaigns.error || projects.error)
    throw new Error(
      'Chargement du catalogue impossible. Vérifiez la connexion et les migrations Supabase.',
    );
  const decode = (kind: ContentKind, rows: typeof campaigns.data) =>
    parseRecords(
      kind,
      (rows ?? []).map((row) => ({
        item: { ...row.content, id: row.id },
        revision: row.revision,
      })),
    );
  return {
    campaigns: decode('campaigns', campaigns.data) as ContentRecord<Campaign>[],
    project_calls: decode(
      'project_calls',
      projects.data,
    ) as ContentRecord<ProjectCall>[],
  };
}

/** expectedRevision=null signifie création ; sinon mise à jour avec contrôle de concurrence. */
export async function saveContent(
  kind: ContentKind,
  item: ContentItem,
  expectedRevision: number | null,
): Promise<void> {
  validateContent(kind, item);
  if (CONTENT_MODE === 'local') {
    const catalogue = readLocal();
    const records: ContentRecord<ContentItem>[] = catalogue[kind];
    const current = records.find((record) => record.item.id === item.id);
    if (
      expectedRevision === null
        ? !!current
        : !current || current.revision !== expectedRevision
    )
      throw new Error(
        'Ce contenu a changé. Rechargez le catalogue avant de réessayer.',
      );
    const next = { item, revision: (expectedRevision ?? 0) + 1 };
    const changed = current
      ? records.map((record) => (record.item.id === item.id ? next : record))
      : [...records, next];
    localStorage.setItem(
      KEY,
      JSON.stringify({ ...catalogue, [kind]: changed }),
    );
  } else {
    const table = getBackendClient().from(`cms_${kind}`);
    const { id, ...content } = item;
    const result =
      expectedRevision === null
        ? await table.insert({ id, content, revision: 1 }).select('id')
        : await table
            .update({ content, revision: expectedRevision + 1 })
            .eq('id', id)
            .eq('revision', expectedRevision)
            .select('id');
    if (result.error)
      throw new Error(
        'Enregistrement refusé ou indisponible. Vérifiez votre session admin et votre connexion.',
      );
    if (result.data?.length !== 1)
      throw new Error(
        'Ce contenu a changé ou a été supprimé. Rechargez le catalogue.',
      );
  }
  window.dispatchEvent(new Event(CONTENT_CHANGED));
}
export async function deleteContent(
  kind: ContentKind,
  id: number,
  revision: number,
): Promise<void> {
  if (CONTENT_MODE === 'local') {
    const catalogue = readLocal();
    const records = catalogue[kind];
    const current = records.find((record) => record.item.id === id);
    if (!current || current.revision !== revision)
      throw new Error('Ce contenu a changé. Rechargez le catalogue.');
    localStorage.setItem(
      KEY,
      JSON.stringify({
        ...catalogue,
        [kind]: records.filter((record) => record.item.id !== id),
      }),
    );
  } else {
    const { data, error } = await getBackendClient()
      .from(`cms_${kind}`)
      .delete()
      .eq('id', id)
      .eq('revision', revision)
      .select('id');
    if (error)
      throw new Error(
        'Suppression refusée ou indisponible. Vérifiez votre session admin et votre connexion.',
      );
    if (data?.length !== 1)
      throw new Error(
        'Ce contenu a changé ou a déjà été supprimé. Rechargez le catalogue.',
      );
  }
  window.dispatchEvent(new Event(CONTENT_CHANGED));
}
