import test from "node:test";
import assert from "node:assert/strict";
import {dateValue, emailValue, passwordValue, text, validateEntry, key} from "../lib/server/validate.ts";
const status = (fn) => {
  try {
    fn();
    return 200;
  } catch (e) {
    return e.status;
  }
};
const date = "2099-12-30";
const base = {date, lane: 0, name: "", faction1: "", faction2: "", location: "", radio: "", image: ""};
const img = "data:image/jpeg;base64," + "A".repeat(100);

test("datas: só AAAA-MM-DD que existam no calendário", () => {
  assert.equal(dateValue("2099-12-30"), "2099-12-30");
  for (const bad of ["2099-02-30", "2099-13-01", "30-12-2099", "2099-1-1", "", null, 20991230])
    assert.equal(
      status(() => dateValue(bad)),
      400,
      String(bad),
    );
  assert.equal(dateValue("2028-02-29"), "2028-02-29");
});

test("e-mail normalizado e palavra-passe com 10 a 128 caracteres", () => {
  assert.equal(emailValue("  Dono@Exemplo.PT "), "dono@exemplo.pt");
  for (const bad of ["semarroba", "a@b", "a b@c.pt", "x".repeat(250) + "@a.pt", 7])
    assert.equal(
      status(() => emailValue(bad)),
      400,
      String(bad),
    );
  assert.equal(
    status(() => passwordValue("123456789")),
    400,
  );
  assert.equal(
    status(() => passwordValue("x".repeat(129))),
    400,
  );
  assert.equal(passwordValue("1234567890"), "1234567890");
});

test("texto: aparado, com limite e sem caracteres de controlo", () => {
  assert.equal(text("  Festa  "), "Festa");
  for (const bad of ["", "   ", "x".repeat(71), "linha\nnova", "tab\tx", "\u0000", 5])
    assert.equal(
      status(() => text(bad)),
      400,
      JSON.stringify(bad),
    );
  assert.equal(
    status(() => text("1234567890123", 12)),
    400,
  );
});

test("horários válidos por tipo de entrada", () => {
  assert.equal(
    validateEntry({...base, kind: "event", time: "10:00", name: "Corrida"}, date).id,
    "event_1000_0",
  );
  assert.equal(
    validateEntry({...base, kind: "event", time: "23:30", name: "Grande"}, date).id,
    "event_2330_0",
  );
  assert.equal(
    validateEntry({...base, kind: "party", time: "14:30", name: "Festa"}, date).id,
    "party_1430_0",
  );
  assert.equal(
    status(() => validateEntry({...base, kind: "event", time: "10:30", name: "x"}, date)),
    400,
  );
  assert.equal(
    status(() => validateEntry({...base, kind: "party", time: "14:00", name: "x"}, date)),
    400,
  );
  assert.equal(
    validateEntry(
      {...base, kind: "raid", time: "17:00", faction1: "a", faction2: "b", location: "c", radio: "1"},
      date,
    ).id,
    "raid_1700_0",
  );
  assert.equal(
    validateEntry(
      {...base, kind: "raid", time: "23:00", faction1: "a", faction2: "b", location: "c", radio: "1"},
      date,
    ).id,
    "raid_2300_0",
  );
  assert.equal(
    status(() =>
      validateEntry(
        {...base, kind: "raid", time: "23:30", faction1: "a", faction2: "b", location: "c", radio: "1"},
        date,
      ),
    ),
    400,
  );
  assert.equal(
    status(() => validateEntry({...base, kind: "outro", time: "10:00", name: "x"}, date)),
    400,
  );
  assert.equal(
    status(() => validateEntry({...base, kind: "event", time: "10:00", name: "x", date: "2099-12-31"}, date)),
    400,
    "data diferente do pedido",
  );
});

test("vagas: só assaltos têm vaga 1", () => {
  const raid = {
    ...base,
    kind: "raid",
    time: "17:30",
    faction1: "A",
    faction2: "B",
    location: "Banco",
    radio: "123",
  };
  assert.equal(validateEntry({...raid, lane: 1}, date).id, "raid_1730_1");
  assert.equal(
    status(() => validateEntry({...raid, lane: 2}, date)),
    400,
  );
  assert.equal(
    status(() => validateEntry({...base, kind: "event", time: "10:00", name: "x", lane: 1}, date)),
    400,
  );
  assert.equal(
    status(() => validateEntry({...raid, radio: "1234567890123"}, date)),
    400,
    "rádio até 12 caracteres",
  );
  assert.equal(
    status(() => validateEntry({...raid, location: ""}, date)),
    400,
  );
});

test("imagens: só nos eventos grandes, JPEG/PNG/WebP em base64, até 650 000 caracteres", () => {
  assert.equal(
    validateEntry({...base, kind: "event", time: "17:00", name: "G", image: img}, date).image,
    img,
  );
  assert.equal(
    status(() => validateEntry({...base, kind: "event", time: "10:00", name: "D", image: img}, date)),
    400,
    "evento diário",
  );
  assert.equal(
    status(() => validateEntry({...base, kind: "party", time: "14:30", name: "F", image: img}, date)),
    400,
    "festa",
  );
  assert.equal(
    status(() =>
      validateEntry(
        {...base, kind: "event", time: "17:00", name: "G", image: "data:image/svg+xml;base64,AAAA"},
        date,
      ),
    ),
    400,
    "SVG",
  );
  assert.equal(
    status(() =>
      validateEntry({...base, kind: "event", time: "17:00", name: "G", image: "javascript:alert(1)"}, date),
    ),
    400,
  );
  assert.equal(
    status(() =>
      validateEntry(
        {
          ...base,
          kind: "event",
          time: "17:00",
          name: "G",
          image: "data:image/png;base64," + "A".repeat(650001),
        },
        date,
      ),
    ),
    400,
    "demasiado grande",
  );
});

test("o resultado só tem campos conhecidos (ignora o que o cliente mandar a mais)", () => {
  const r = validateEntry(
    {...base, kind: "event", time: "10:00", name: "Corrida", owner: true, updatedBy: "x", version: "v"},
    date,
  );
  assert.deepEqual(Object.keys(r).sort(), [
    "date",
    "faction1",
    "faction2",
    "id",
    "image",
    "kind",
    "lane",
    "location",
    "name",
    "radio",
    "time",
  ]);
  assert.equal(key({kind: "raid", time: "23:30", lane: 1}), "raid_2330_1");
});
