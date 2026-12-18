import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

// Le catalogue est un module de données pur, chargé sans serveur ni dépendance de test supplémentaire.
const source = await readFile(
  new URL("../src/lib/projects.ts", import.meta.url),
  "utf8",
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
});
const {
  PROJECT_CALLS,
  PROJECT_CATEGORIES,
  TOTAL_PROJECT_BUDGET,
  LATER_PROGRAMMES_BUDGET,
  formatProjectBudget,
} = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);

test("les 11 programmes conservent leur numérotation et leurs enveloppes exactes", () => {
  assert.deepEqual(
    PROJECT_CALLS.map((p) => p.id),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  );
  assert.deepEqual(
    PROJECT_CALLS.map((p) => p.budget),
    [
      600000, 750000, 800000, 1000000, 1200000, 1500000, 2500000, 3900000,
      5000000, 7000000, 10000000,
    ],
  );
  assert.equal(TOTAL_PROJECT_BUDGET, 34250000);
  assert.equal(LATER_PROGRAMMES_BUDGET, 32100000);
});

test("chaque fiche contient le résumé, les candidats, les projets, les conditions et le financement", () => {
  for (const project of PROJECT_CALLS) {
    assert.ok(
      project.title && project.summary && project.funding,
      `Fiche ${project.id}`,
    );
    assert.ok(PROJECT_CATEGORIES[project.category]);
    assert.ok(project.applicants.length >= 4);
    assert.ok(project.eligibleProjects.length >= 6);
    assert.ok(project.conditions.length >= 4);
    assert.ok(!project.title.includes("&amp;"));
  }
});

test("les fourchettes individuelles ne sont renseignées que lorsqu’elles ont été fournies", () => {
  assert.ok(PROJECT_CALLS.slice(0, 6).every((p) => !p.fundingRange));
  assert.deepEqual(
    PROJECT_CALLS.slice(6).map((p) => [
      p.fundingRange.min,
      p.fundingRange.max,
      p.fundingRange.unit,
    ]),
    [
      [500000, 1000000, "projet ou consortium"],
      [500000, 2500000, "projet"],
      [600000, 2500000, "projet"],
      [800000, 4500000, "projet"],
      [3000000, 5000000, "consortium"],
    ],
  );
  assert.equal(PROJECT_CALLS.at(-1).impactDuration, "24 à 36 mois");
});

test("les 11 illustrations sont uniques, locales, présentes et accompagnées d’un texte alternatif", async () => {
  assert.equal(new Set(PROJECT_CALLS.map((p) => p.image)).size, 11);
  for (const project of PROJECT_CALLS) {
    assert.match(project.image, /^\/images\/projects\//);
    assert.ok(project.imageAlt.length > 25);
    const path = new URL(`../public${project.image}`, import.meta.url);
    assert.ok((await stat(path)).size > 1000);
    const bytes = await readFile(path);
    if (project.image.endsWith(".jpg"))
      assert.equal(bytes.subarray(0, 2).toString("hex"), "ffd8");
    else assert.match(bytes.toString(), /<svg/);
  }
});

test("les montants sont présentés en euros au format français sans décimales", () => {
  assert.equal(
    formatProjectBudget(34250000).replace(/\s/g, " "),
    "34 250 000 €",
  );
});
