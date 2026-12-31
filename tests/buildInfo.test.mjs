import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBuildInfo } from '../scripts/build-info.mjs';

const revision = '1234567890abcdef1234567890abcdef12345678';
const now = () => new Date('2026-12-01T12:00:00Z');
const git =
  (status = '') =>
  (args) =>
    args[0] === 'rev-parse'
      ? revision
      : args[0] === 'branch'
        ? 'arena/9384988f-giniya'
        : status;

test('version : commit exact, branche et copie propre, sans chemins ni variables privées', () => {
  const info = createBuildInfo({
    env: {
      RESEND_API_KEY: 'never-expose',
      VITE_SITE_URL: 'https://private.example',
    },
    readGit: git(),
    now,
  });
  assert.deepEqual(info, {
    schemaVersion: 1,
    revision,
    branch: 'arena/9384988f-giniya',
    dirty: false,
    generatedAt: '2026-12-01T12:00:00.000Z',
  });
  assert.equal(JSON.stringify(info).includes('never-expose'), false);
  assert.equal(JSON.stringify(info).includes('private.example'), false);
});
test('version : signale une copie modifiée sans publier les noms de fichiers', () => {
  const info = createBuildInfo({
    env: {},
    readGit: git(' M private-notes.txt\n?? secrets.txt'),
    now,
  });
  assert.equal(info.dirty, true);
  assert.equal(JSON.stringify(info).includes('private-notes'), false);
  assert.equal(JSON.stringify(info).includes('secrets.txt'), false);
});
test('version : sans métadonnées Git, ne prétend ni connaître le commit ni être propre', () => {
  assert.deepEqual(createBuildInfo({ env: {}, readGit: () => null, now }), {
    schemaVersion: 1,
    revision: null,
    branch: null,
    dirty: null,
    generatedAt: '2026-12-01T12:00:00.000Z',
  });
});
test('version : utilise les métadonnées du déploiement lorsqu’elles sont valides', () => {
  const info = createBuildInfo({
    env: {
      VERCEL_GIT_COMMIT_SHA: revision.toUpperCase(),
      VERCEL_GIT_COMMIT_REF: 'arena/9384988f-giniya',
    },
    readGit: () => null,
    now,
  });
  assert.equal(info.revision, revision);
  assert.equal(info.branch, 'arena/9384988f-giniya');
  assert.equal(info.dirty, null);
});
test('version : métadonnées invalides ignorées, lecture renouvelée après changement Git', () => {
  assert.equal(
    createBuildInfo({
      env: { VERCEL_GIT_COMMIT_SHA: 'invalid' },
      readGit: git(),
      now,
    }).revision,
    revision,
  );
  assert.equal(
    createBuildInfo({
      env: { VERCEL_GIT_COMMIT_REF: 'bad\nbranch' },
      readGit: git(),
      now,
    }).branch,
    null,
  );
  let current = revision;
  const readGit = (args) =>
    args[0] === 'rev-parse'
      ? current
      : args[0] === 'branch'
        ? 'arena/9384988f-giniya'
        : '';
  const first = createBuildInfo({ env: {}, readGit, now });
  current = 'a'.repeat(40);
  const second = createBuildInfo({ env: {}, readGit, now });
  assert.notEqual(first.revision, second.revision);
  assert.equal(second.revision, current);
});
