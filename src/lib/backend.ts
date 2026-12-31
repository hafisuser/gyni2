import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/** Activation explicite : aucune bascule silencieuse en cas d'erreur distante. */
const configuredMode = import.meta.env.VITE_CONTENT_BACKEND ?? 'local';
// Une faute de configuration ne doit jamais activer silencieusement les comptes démo.
export const CONTENT_MODE = configuredMode === 'local' ? 'local' : 'supabase';
let client: SupabaseClient | undefined;
export function getBackendClient(): SupabaseClient {
  if (!['local', 'supabase'].includes(configuredMode))
    throw new Error('VITE_CONTENT_BACKEND doit valoir local ou supabase.');
  if (client) return client;
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key)
    throw new Error(
      'Supabase non configuré : renseignez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY.',
    );
  client = createClient(url, key, { auth: { flowType: 'pkce' } });
  return client;
}
