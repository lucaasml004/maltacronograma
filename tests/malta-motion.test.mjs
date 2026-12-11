import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import ts from "typescript";
import * as motion from "../lib/malta-motion.ts";

test("a trajetória permanece finita e dentro dos limites mesmo com scroll fora da secção", () => {
  for (const area of ["schedule", "raids", "rankings", "staff"])
    for (const compact of [false, true]) {
      for (const progress of [-1, 0, 0.25, 0.5, 0.75, 1, 100, NaN, Infinity]) {
        const pose = motion.getMaltaPose(progress, area, compact);
        assert.ok(Object.values(pose).every(Number.isFinite));
        assert.ok(pose.scale > 0 && pose.cameraZ > 10);
        assert.ok(Math.abs(pose.x) <= 3.25);
        if (compact) assert.equal(pose.x, 0);
      }
    }
});

test("as duas histórias não se sobrepõem durante a passagem do símbolo pelo centro", () => {
  for (let i = 0; i <= 100; i++) {
    const phase = motion.introPhases(i / 100);
    assert.ok(phase.first >= 0 && phase.second >= 0 && phase.first + phase.second <= 1);
    assert.ok(phase.first === 0 || phase.second === 0);
  }
  assert.equal(motion.introPhases(0).first, 1);
  assert.equal(motion.introPhases(1).second, 1);
  assert.equal(motion.introPhases(1).secondY, 0);
});

test("a passagem entre poses é contínua e a identidade regressa à frente no fim", () => {
  const first = motion.getMaltaPose(0, "schedule", false),
    last = motion.getMaltaPose(1, "schedule", false);
  assert.equal(first.x, -last.x);
  assert.ok(Math.abs(last.rotateY - first.rotateY - Math.PI * 2) < 1e-8);
  let prior = first;
  for (let i = 1; i <= 1000; i++) {
    const next = motion.getMaltaPose(i / 1000, "schedule", false);
    assert.ok(Math.abs(next.x - prior.x) < 0.02);
    assert.ok(Math.abs(next.rotateY - prior.rotateY) < 0.02);
    prior = next;
  }
});

test("a abertura renderiza no servidor em todas as áreas e permite saltar diretamente para os dados", () => {
  const code = ts.transpileModule(
    readFileSync(new URL("../components/immersive-intro.tsx", import.meta.url), "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    },
  ).outputText;
  const nativeRequire = createRequire(import.meta.url),
    exports = {};
  new Function("require", "exports", code)(
    (id) =>
      id === "./malta-world"
        ? {__esModule: true, default: () => null}
        : id.includes("malta-motion")
          ? motion
          : nativeRequire(id),
    exports,
  );
  for (const area of ["schedule", "raids", "rankings", "staff"]) {
    const html = renderToStaticMarkup(createElement(exports.default, {area}));
    assert.equal((html.match(/<h1>/g) || []).length, 1);
    assert.ok(html.includes('href="#malta-content"'));
    assert.ok(html.includes(motion.maltaWorlds[area].action));
    assert.ok(html.includes("Reduzir movimento"));
    assert.ok(html.includes('aria-pressed="false"'));
    assert.ok(html.includes('class="scene-fallback"'));
    assert.ok(!html.includes("window is not defined"));
  }
});
