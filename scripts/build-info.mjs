import { execFileSync } from 'node:child_process';

function readLocalGit(args) {
  try {
    return execFileSync('git', args, {
      cwd: process.cwd(),
      encoding: 'utf8',
      timeout: 3000,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

/** Identité de la copie compilée, sans URL distante, chemin local ni variable secrète.
 * Ce diagnostic ne certifie ni synchronisation distante, ni migrations appliquées.
 */
export function createBuildInfo({
  env = process.env,
  readGit = readLocalGit,
  now = () => new Date(),
} = {}) {
  const validRevision = (value) =>
    typeof value === 'string' && /^[a-f0-9]{40}$/i.test(value);
  const gitRevision = readGit(['rev-parse', 'HEAD']);
  const revision = validRevision(env.VERCEL_GIT_COMMIT_SHA)
    ? env.VERCEL_GIT_COMMIT_SHA.toLowerCase()
    : validRevision(gitRevision)
      ? gitRevision.toLowerCase()
      : null;
  const rawBranch =
    env.VERCEL_GIT_COMMIT_REF || readGit(['branch', '--show-current']);
  const branch =
    typeof rawBranch === 'string' &&
    rawBranch.length > 0 &&
    rawBranch.length <= 200 &&
    !/[\x00-\x20\x7f]/.test(rawBranch)
      ? rawBranch
      : null;
  const status = readGit(['status', '--porcelain', '--untracked-files=normal']);
  return {
    schemaVersion: 1,
    revision,
    branch,
    dirty: status === null ? null : status.length > 0,
    generatedAt: now().toISOString(),
  };
}
