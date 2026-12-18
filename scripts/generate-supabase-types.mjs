import { execFileSync } from 'node:child_process';
import { mkdir, writeFile, rename, rm } from 'node:fs/promises';
import { dirname } from 'node:path';

// Supabase CLI doit être installée et, pour --local, la pile Docker démarrée.
// Écrit atomiquement : un échec ne détruit jamais les types déjà générés.
const target = 'src/types/database.generated.ts';
const temporary = `${target}.tmp`;
try {
  const args = process.argv.slice(2);
  const local = args.length === 1 && args[0] === '--local';
  const remote =
    args.length === 2 &&
    args[0] === '--project-id' &&
    /^[a-z0-9]{20}$/.test(args[1]);
  if (!local && !remote) throw new Error('Usage');
  const output = execFileSync(
    'supabase',
    ['gen', 'types', 'typescript', ...args],
    {
      encoding: 'utf8',
      maxBuffer: 10 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  if (!/export type Database\s*=/.test(output))
    throw new Error('Unexpected output');
  await mkdir(dirname(target), { recursive: true });
  await writeFile(
    temporary,
    '// Généré par la CLI Supabase après migrations. Ne pas modifier à la main.\n' +
      output,
  );
  await rename(temporary, target);
  console.log(`Types générés : ${target}`);
} catch {
  await rm(temporary, { force: true });
  console.error(
    'Types non générés. Vérifiez les arguments, la CLI, la pile locale ou la connexion au projet. Aucun secret ni sortie brute affiché.',
  );
  process.exitCode = 1;
}
