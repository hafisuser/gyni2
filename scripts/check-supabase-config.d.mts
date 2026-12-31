export interface SupabaseConfigCheck {
  mode: string;
  errors: string[];
  warnings: string[];
}
export function checkSupabaseConfig(
  env: Record<string, string | undefined>,
): SupabaseConfigCheck;
export function parseEnv(text: string): Record<string, string>;
