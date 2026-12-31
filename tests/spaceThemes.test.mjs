import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import ts from 'typescript';

const source = await readFile(
  new URL('../src/lib/spaceThemes.ts', import.meta.url),
  'utf8',
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
});
const { SPACE_THEMES } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
);

function luminance(hex) {
  const rgb = hex
    .slice(1)
    .match(/../g)
    .map((component) => parseInt(component, 16) / 255)
    .map((value) =>
      value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
    );
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}

test('les quatre comptes ont une palette distincte et le violet de l’admin est conservé', () => {
  assert.deepEqual(Object.keys(SPACE_THEMES), [
    'admin',
    'participant',
    'donateur',
    'commercial',
  ]);
  assert.equal(
    new Set(Object.values(SPACE_THEMES).map((theme) => theme.primary)).size,
    4,
  );
  assert.equal(SPACE_THEMES.admin.primary, '#6C5CE7');
  for (const theme of Object.values(SPACE_THEMES))
    for (const value of Object.values(theme))
      assert.match(value, /^#[0-9a-f]{6}$/i);
});

test('le texte blanc reste lisible sur les couleurs principales et les nouveaux dégradés', () => {
  for (const [space, theme] of Object.entries(SPACE_THEMES)) {
    assert.ok(
      1.05 / (luminance(theme.primary) + 0.05) >= 4.5,
      `${space}: couleur principale`,
    );
    if (space !== 'admin')
      assert.ok(
        1.05 / (luminance(theme.light) + 0.05) >= 4.5,
        `${space}: couleur claire du dégradé`,
      );
  }
});
