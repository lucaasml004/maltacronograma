import test from "node:test";
import assert from "node:assert/strict";
import {hasAccess} from "../lib/permissions.ts";
import {rankFactions, normalizedFaction, rankingCategories} from "../lib/rankings.ts";
import {accountPermissions, rankingCategory, rankingValues, rankingVersion} from "../lib/server/ranking-validation.ts";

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
  assert.deepEqual(accountPermissions({events: false, raids: true}), {events: false, raids: true, orgs: false});
  assert.deepEqual(accountPermissions({events: false, raids: false, orgs: true}, true), {events: false, raids: false, orgs: true});
  for (const body of [{events: false, raids: false}, {events: "true", raids: false}, {events: true, raids: false, orgs: 1}])
    assert.throws(() => accountPermissions(body, true), (e) => e.status === 400);
});

test("classificação: pontos decrescentes, empates partilham posição e entradas não são alteradas", () => {
  const entries = [{faction: "C", points: 2}, {faction: "B", points: 10}, {faction: "A", points: 10}, {faction: "D", points: -1}];
  assert.deepEqual(rankFactions(entries).map(({faction, position}) => [faction, position]), [["A", 1], ["B", 1], ["C", 3], ["D", 4]]);
  assert.equal(entries[0].faction, "C");
  assert.equal(normalizedFaction("  Facção   Malta  "), normalizedFaction("facção malta"));
  assert.deepEqual(rankFactions([]), []);
});

test("pontuações exigem categoria conhecida, inteiro limitado, motivo e versão explícita", () => {
  const valid = {faction: "Malta", points: 20, note: "Resultado confirmado"};
  assert.deepEqual(rankingValues(valid), valid);
  for (const points of [NaN, Infinity, 1.5, "20", 1000000001])
    assert.throws(() => rankingValues({...valid, points}), (e) => e.status === 400);
  assert.throws(() => rankingValues({...valid, note: " "}), (e) => e.status === 400);
  assert.throws(() => rankingCategory("../users"), (e) => e.status === 400);
  assert.equal(rankingVersion(null), null);
  assert.throws(() => rankingVersion(undefined), (e) => e.status === 400);
});

