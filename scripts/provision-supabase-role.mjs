import { createClient } from '@supabase/supabase-js';

// Administration hors navigateur ; simulation par défaut. Aucun mot de passe accepté.
export function parseRoleArgs(args) {
  const options = { apply: false, admin: false };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--apply') options.apply = true;
    else if (args[i] === '--admin') options.admin = true;
    else if (
      ['--user-id', '--space'].includes(args[i]) &&
      args[i + 1] &&
      !args[i + 1].startsWith('--')
    ) {
      const name = args[i].slice(2);
      options[name] = args[++i];
    } else
      throw new Error(
        'Usage : --user-id UUID --space participant|donateur|commercial [--admin] [--apply]',
      );
  }
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      options['user-id'] ?? '',
    ) ||
    !['participant', 'donateur', 'commercial'].includes(options.space)
  )
    throw new Error(
      'UUID et espace membre valides obligatoires. --admin accorde explicitement l’administration ; son absence la retire.',
    );
  return options;
}
export async function provisionRole(options, client) {
  const { data, error } = await client.auth.admin.getUserById(
    options['user-id'],
  );
  if (error || !data.user)
    throw new Error('Utilisateur Auth introuvable ou accès serveur refusé.');
  const metadata = {
    ...data.user.app_metadata,
    space: options.space,
    role: options.admin ? 'admin' : 'member',
  };
  if (options.apply) {
    const result = await client.auth.admin.updateUserById(options['user-id'], {
      app_metadata: metadata,
    });
    if (result.error) throw new Error('Attribution du rôle refusée.');
  }
  return { space: options.space, role: metadata.role, applied: options.apply };
}
import { pathToFileURL } from 'node:url';
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const options = parseRoleArgs(process.argv.slice(2));
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key)
      throw new Error(
        'Renseigner SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY dans le seul environnement serveur.',
      );
    const parsed = new URL(url);
    if (
      parsed.protocol !== 'https:' &&
      !(
        parsed.protocol === 'http:' &&
        ['localhost', '127.0.0.1'].includes(parsed.hostname)
      )
    )
      throw new Error('URL serveur non sûre.');
    const result = await provisionRole(
      options,
      createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      }),
    );
    console.log(
      `${result.applied ? 'APPLIQUÉ' : 'SIMULATION (aucune écriture)'} : space=${result.space}, role=${result.role}.`,
    );
    console.log(
      'Après application : renouveler la session/JWT ; pour une révocation immédiate, révoquer les sessions actives.',
    );
  } catch {
    console.error(
      'Opération non aboutie. Vérifiez les arguments, l’utilisateur Auth et la configuration serveur. Aucun secret affiché.',
    );
    process.exitCode = 1;
  }
}
