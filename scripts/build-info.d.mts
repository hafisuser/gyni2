export interface BuildInfo {
  schemaVersion: 1;
  revision: string | null;
  branch: string | null;
  dirty: boolean | null;
  generatedAt: string;
}
export function createBuildInfo(options?: {
  env?: Record<string, string | undefined>;
  readGit?: (args: string[]) => string | null;
  now?: () => Date;
}): BuildInfo;
