import { getBackendClient } from './backend';

/** Ancien accès aux formulaires publics, conservé sur le client Supabase unique. */
interface SupabaseResult {
  error: unknown;
  data?: unknown;
}
interface SupabaseQuery {
  insert: (rows: unknown[] | unknown) => Promise<SupabaseResult>;
  select: () => Promise<SupabaseResult>;
}
export const supabase: { from: (table: string) => SupabaseQuery } = {
  from(table) {
    return {
      insert: async (rows) => {
        try {
          return await getBackendClient().from(table).insert(rows);
        } catch (error) {
          return { error };
        }
      },
      select: async () => {
        try {
          return await getBackendClient().from(table).select();
        } catch (error) {
          return { data: [], error };
        }
      },
    };
  },
};
