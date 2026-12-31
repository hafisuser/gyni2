import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export function checkSupabaseConfig(env) {
  const errors = [],
    warnings = [];
  const mode = env.VITE_CONTENT_BACKEND ?? 'local';
  if (!['local', 'supabase'].includes(mode))
    errors.push('VITE_CONTENT_BACKEND doit valoir local ou supabase.');
  // Une variable VITE_* est publique, même si elle est chiffrée chez l’hébergeur.
  for (const [name, value] of Object.entries(env)) {
    if (!name.startsWith('VITE_') || !value) continue;
    if (
      /SECRET|SERVICE_ROLE|PASSWORD|PRIVATE_KEY|DATABASE_URL|SMTP|WEBHOOK|ACCESS_TOKEN|RESEND_API_KEY|MAIL_PROVIDER_API_KEY|REDIS.*TOKEN|RATE_LIMIT_SALT/.test(
        name.toUpperCase(),
      ) ||
      /sb_secret_|-----BEGIN .*PRIVATE KEY-----/.test(value)
    ) {
      errors.push(
        `${name} : secret interdit dans une variable publique VITE_*.`,
      );
    }
    const parts = value.split('.');
    if (parts.length === 3) {
      try {
        if (
          JSON.parse(Buffer.from(parts[1], 'base64url').toString()).role ===
          'service_role'
        )
          errors.push(
            `${name} : clé service_role interdite dans le navigateur.`,
          );
      } catch {
        /* Ce n’est pas un JWT décodable. */
      }
    }
  }
  if (mode === 'supabase') {
    try {
      const url = new URL(env.VITE_SUPABASE_URL ?? '');
      const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
      if (
        (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
        url.username ||
        url.password ||
        url.search ||
        url.hash ||
        url.pathname !== '/'
      )
        throw new Error();
      if (local)
        warnings.push(
          'Cible Supabase locale : ne pas déployer cette URL dans un site public.',
        );
    } catch {
      errors.push(
        'VITE_SUPABASE_URL doit être une origine HTTPS valide (HTTP autorisé uniquement sur loopback pour la CLI locale).',
      );
    }
    const key = env.VITE_SUPABASE_ANON_KEY ?? '';
    let valid = /^sb_publishable_[A-Za-z0-9_-]+$/.test(key);
    try {
      const parts = key.split('.');
      valid ||=
        parts.length === 3 &&
        JSON.parse(Buffer.from(parts[1], 'base64url').toString()).role ===
          'anon';
    } catch {
      /* invalide */
    }
    if (!valid)
      errors.push(
        'VITE_SUPABASE_ANON_KEY : clé publique publishable ou JWT anon attendue.',
      );
    warnings.push(
      'Configuration syntaxique uniquement : migrations, authentification, droits et stockage hébergés restent à tester.',
    );
  } else if (mode === 'local')
    warnings.push(
      'Mode local de démonstration ; aucune donnée synchronisée avec Supabase.',
    );
  return { mode, errors: [...new Set(errors)], warnings };
}

// Lit uniquement un fichier explicitement demandé ; ne l’exécute jamais et ne
// journalise ni clé, ni URL, ni mot de passe. Les variables du processus priment.
export function parseEnv(text) {
  const env = {};
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const match = line.match(
      /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/,
    );
    if (!match) throw new Error('Ligne .env invalide.');
    let value = match[2];
    if (value.startsWith('"') || value.startsWith("'")) {
      if (value.at(-1) !== value[0])
        throw new Error('Valeur .env entre guillemets incomplète.');
      value = value.slice(1, -1);
    } else value = value.replace(/\s+#.*$/, '').trim();
    env[match[1]] = value;
  }
  return env;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const args = process.argv.slice(2);
    if (args.length && (args.length !== 2 || args[0] !== '--env-file'))
      throw new Error(
        'Usage : npm run supabase:check -- [--env-file .env.local]',
      );
    const fileEnv = args.length
      ? parseEnv(await readFile(args[1], 'utf8'))
      : {};
    const result = checkSupabaseConfig({ ...fileEnv, ...process.env });
    console.log(`Mode : ${result.mode}`);
    result.warnings.forEach((message) =>
      console.warn(`AVERTISSEMENT : ${message}`),
    );
    result.errors.forEach((message) => console.error(`ERREUR : ${message}`));
    if (result.errors.length) process.exitCode = 1;
    else
      console.log(
        'Configuration syntaxique valide. Aucun appel distant ni modification.',
      );
  } catch (error) {
    console.error(
      error.code === 'ENOENT'
        ? 'Fichier de configuration introuvable.'
        : error.message,
    );
    process.exitCode = 1;
  }
}
