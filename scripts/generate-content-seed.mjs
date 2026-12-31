import { readFile, writeFile } from 'node:fs/promises';
import ts from 'typescript';

async function load(path) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  });
  return import(
    `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
  );
}
const { validateContent } = await load('../src/lib/contentValidation.ts');
const { CAMPAIGNS } = await load('../src/lib/campaigns.ts');
const { PROJECT_CALLS } = await load('../src/lib/projects.ts');
const quote = (value) => `'${value.replaceAll("'", "''")}'`;
const args = process.argv.slice(2);
const option = (name) => {
  const index = args.indexOf(name);
  if (index < 0) return undefined;
  if (!args[index + 1]) throw new Error(`Valeur manquante pour ${name}`);
  return args[index + 1];
};
const input = option('--input');
const output = option('--output');
let campaigns = CAMPAIGNS,
  projects = PROJECT_CALLS;
if (input) {
  const data = JSON.parse(await readFile(input, 'utf8'));
  if (
    data.schemaVersion !== 1 ||
    !Array.isArray(data.campaigns) ||
    !Array.isArray(data.project_calls)
  )
    throw new Error('Export de catalogue invalide.');
  campaigns = data.campaigns.map((record) => record.item);
  projects = data.project_calls.map((record) => record.item);
}
for (const [kind, items] of [
  ['campaigns', campaigns],
  ['project_calls', projects],
]) {
  const ids = new Set();
  for (const item of items) {
    validateContent(kind, item);
    if (ids.has(item.id)) throw new Error('Identifiant dupliqué.');
    ids.add(item.id);
  }
}
const lines = [
  '-- Généré par npm run content:seed. Catalogue initial uniquement, jamais exécuté par le navigateur.',
  '-- ON CONFLICT DO NOTHING : ne remplace pas les contenus existants. Réexécuter restaure les IDs supprimés.',
  'BEGIN;',
];
for (const [table, items] of [
  ['cms_campaigns', campaigns],
  ['cms_project_calls', projects],
]) {
  for (const { id, ...content } of items)
    lines.push(
      `INSERT INTO public.${table} (id,content) VALUES (${id},${quote(JSON.stringify(content))}::jsonb) ON CONFLICT (id) DO NOTHING;`,
    );
}
lines.push('COMMIT;', '');
await writeFile(
  output ?? new URL('../supabase/seed.sql', import.meta.url),
  lines.join('\n'),
);
console.log(
  `Seed généré : ${campaigns.length} campagnes et ${projects.length} appels à projets.`,
);
