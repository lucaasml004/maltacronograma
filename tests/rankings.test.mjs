import test from "node:test";
import assert from "node:assert/strict";
import {hasAccess} from "../lib/permissions.ts";
import {
  mergeWarRanking,
  factionKey,
  rankFactions,
  rankWarEntries,
  normalizedFaction,
  rankingCategories,
  podiumGroups,
  warStarterRanking,
} from "../lib/rankings.ts";
import {
  accountPermissions,
  rankingCategory,
  rankingValues,
  rankingVersion,
} from "../lib/server/ranking-validation.ts";

test("equipas: ORGs só facções e guerras; Assaltos só o seu ranking; principal tem todas as áreas", () => {
  const orgs = {events: false, raids: false, orgs: true};
  const raids = {events: false, raids: true};
  for (const ranking of rankingCategories) {
    assert.equal(hasAccess(orgs, ranking.scope), ranking.id !== "raids");
    assert.equal(hasAccess(raids, ranking.scope), ranking.id === "raids");
    assert.equal(hasAccess({...orgs, owner: true}, ranking.scope), true);
    assert.equal(hasAccess({...orgs, owner: true, disabled: true}, ranking.scope), false);
    assert.equal(hasAccess(null, ranking.scope), false);
  }
  assert.equal(hasAccess({events: true, raids: true}, "orgs"), false);
});

test("contas antigas não recebem ORGs; criação só com ORGs é válida; flags falsas ou adulteradas são recusadas", () => {
  assert.deepEqual(accountPermissions({events: false, raids: true}), {
    events: false,
    raids: true,
    orgs: false,
  });
  assert.deepEqual(accountPermissions({events: false, raids: false, orgs: true}, true), {
    events: false,
    raids: false,
    orgs: true,
  });
  for (const body of [
    {events: false, raids: false},
    {events: "true", raids: false},
    {events: true, raids: false, orgs: 1},
  ])
    assert.throws(
      () => accountPermissions(body, true),
      (e) => e.status === 400,
    );
});

test("classificação: pontos decrescentes, empates partilham posição e entradas não são alteradas", () => {
  const entries = [
    {faction: "C", points: 2},
    {faction: "B", points: 10},
    {faction: "A", points: 10},
    {faction: "D", points: -1},
  ];
  assert.deepEqual(
    rankFactions(entries).map(({faction, position}) => [faction, position]),
    [
      ["A", 1],
      ["B", 1],
      ["C", 3],
      ["D", 4],
    ],
  );
  assert.equal(entries[0].faction, "C");
  assert.equal(normalizedFaction("  Facção   Malta  "), normalizedFaction("facção malta"));
  assert.deepEqual(rankFactions([]), []);
});

test("pódio: seleciona os três primeiros por pontos sem alterar a lista original", () => {
  const entries = [
    {id: "d", faction: "D", points: -1},
    {id: "b", faction: "B", points: 10},
    {id: "a", faction: "A", points: 1000000000},
    {id: "c", faction: "C", points: 0},
  ];
  assert.deepEqual(
    podiumGroups(entries).map(({position, entries: winners}) => [position, winners.map((entry) => entry.id)]),
    [
      [1, ["a"]],
      [2, ["b"]],
      [3, ["c"]],
    ],
  );
  assert.equal(entries[0].id, "d");
});

test("pódio: preserva todos os empatados e não inventa um segundo lugar", () => {
  const entries = [
    {id: "b", faction: "B", points: 10},
    {id: "a", faction: "A", points: 10},
    {id: "c", faction: "C", points: 3},
    {id: "d", faction: "D", points: 1},
  ];
  assert.deepEqual(
    podiumGroups(entries).map(({position, entries: winners}) => [position, winners.map((entry) => entry.id)]),
    [
      [1, ["a", "b"]],
      [2, []],
      [3, ["c"]],
    ],
  );
  assert.equal(
    podiumGroups(Array.from({length: 5}, (_, i) => ({id: String(i), faction: String(i), points: 0})))[0]
      .entries.length,
    5,
  );
});

test("pódio: vazio ou incompleto mantém as posições por conquistar", () => {
  assert.deepEqual(
    podiumGroups([]),
    [1, 2, 3].map((position) => ({position, entries: []})),
  );
  const groups = podiumGroups([{id: "a", faction: "A", points: -5}]);
  assert.deepEqual(
    groups.map((group) => group.entries.length),
    [1, 0, 0],
  );
  assert.equal(groups[0].entries[0].points, -5);
});

test("guerras: mostra a classificação enviada, mantém ordem nos empates e alimenta o top 3", () => {
  const rows = mergeWarRanking([]);
  assert.deepEqual(
    rows.map(({faction, wins, draws, losses, points}) => [faction, wins, draws, losses, points]),
    [
      ["Fuzilados", 4, 0, 2, 12],
      ["Tequilas", 4, 0, 1, 12],
      ["Japao", 2, 0, 0, 6],
      ["Grota", 1, 0, 2, 3],
      ["Imperium Nox", 1, 0, 0, 3],
      ["CarClube", 0, 0, 1, 0],
      ["Mexico", 0, 0, 2, 0],
      ["Narcos", 0, 0, 1, 0],
      ["Roxos", 0, 0, 3, 0],
    ],
  );
  assert.deepEqual(
    rankWarEntries(rows)
      .slice(0, 3)
      .map((row) => [row.position, row.faction]),
    [
      [1, "Fuzilados"],
      [2, "Tequilas"],
      [3, "Japao"],
    ],
  );
  assert.deepEqual(
    podiumGroups(rows, true).map(({entries}) => entries.map(({faction}) => faction)),
    [["Fuzilados"], ["Tequilas"], ["Japao"]],
  );
  assert.equal(mergeWarRanking([{...warStarterRanking[0], wins: 5, points: 15, version: "v1"}])[0].wins, 5);
});

test("pontuações exigem categoria conhecida, inteiro limitado, motivo e versão explícita", () => {
  const valid = {faction: "Malta", points: 20, note: "Resultado confirmado"};
  assert.deepEqual(rankingValues(valid), valid);
  for (const points of [NaN, Infinity, 1.5, "20", 1000000001])
    assert.throws(
      () => rankingValues({...valid, points}),
      (e) => e.status === 400,
    );
  assert.throws(
    () => rankingValues({...valid, note: " "}),
    (e) => e.status === 400,
  );
  assert.throws(
    () => rankingCategory("../users"),
    (e) => e.status === 400,
  );
  assert.equal(rankingVersion(null), null);
  assert.throws(
    () => rankingVersion(undefined),
    (e) => e.status === 400,
  );
});

test("guerras exigem resultados válidos e preservam o logótipo opcional", () => {
  const category = rankingCategory("wars");
  const valid = {faction: "Fuzilados", points: 12, wins: 4, draws: 0, losses: 2, note: "Classificação final"};
  assert.deepEqual(rankingValues(valid, category), valid);
  assert.deepEqual(rankingValues({...valid, logo: ""}, category), {...valid, logo: ""});
  for (const change of [{wins: -1}, {draws: 1.5}, {losses: "2"}])
    assert.throws(
      () => rankingValues({...valid, ...change}, category),
      (e) => e.status === 400,
    );
  assert.throws(
    () => rankingValues({...valid, points: 11}, category),
    (e) => e.status === 400,
  );
  assert.throws(
    () => rankingValues({...valid, logo: "https://invalid.test/logo.png"}, category),
    (e) => e.status === 400,
  );
});

test("facções com e sem acentos contam como a mesma (Japão = Japao)", () => {
  assert.equal(factionKey(" Japão "), factionKey("japao"));
  assert.equal(factionKey("México"), "mexico");
  const merged = mergeWarRanking([
    {id: "x", faction: "Japão", points: 9, wins: 3, draws: 0, losses: 0, note: "", version: "v"},
  ]);
  assert.equal(merged.filter((e) => factionKey(e.faction) === "japao").length, 1);
  assert.equal(merged.find((e) => factionKey(e.faction) === "japao").points, 9);
});
