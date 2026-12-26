const test = require("node:test");
const assert = require("node:assert/strict");
const D = require("../docs/data.js");

const sample = () => ({
  format: "kinderkosten", version: 1,
  children: [{ id: 1, name: "Kind", birth_date: "2020-02-29" }],
  categories: [{ id: 2, name: "Kleidung" }],
  expenses: [{ id: 3, child_id: 1, category_id: 2, expense_date: "2025-03-01", amount_cents: 1250, note: "Schuhe" }]
});
const storage = () => {
  const map = new Map();
  return { getItem: key => map.has(key) ? map.get(key) : null, setItem: (key, value) => map.set(key, value) };
};
test("vollständige Daten über Export und Import erhalten", () => {
  const first = storage(), second = storage();
  D.save(first, sample());
  const backup = JSON.stringify(D.load(first));
  D.save(second, D.validate(JSON.parse(backup)));
  assert.deepEqual(D.load(second), sample());
});
test("ungültiger Import überschreibt vorhandene Daten nicht", () => {
  const s = storage();
  D.save(s, sample());
  for (const change of [
    x => { x.expenses[0].child_id = 999; },
    x => { x.categories.push({ id: 2, name: "Schule" }); },
    x => { x.children[0].birth_date = "2023-02-29"; },
    x => { x.expenses[0].amount_cents = -1; },
    x => { x.version = 2; }
  ]) {
    const invalid = sample(); change(invalid);
    assert.throws(() => D.save(s, invalid));
    assert.deepEqual(D.load(s), sample());
  }
});
test("Beträge werden ohne Rundungsfehler in Rappen umgerechnet", () => {
  assert.equal(D.amountCents("12,5"), 1250);
  assert.equal(D.amountCents("0.01"), 1);
  assert.equal(D.amountCents("1000000.00"), 100000000);
  for (const invalid of ["0", "-1", "1.001", "1000000.01", "abc"]) assert.throws(() => D.amountCents(invalid));
});
test("ungültiger vorhandener Speicher wird nicht stillschweigend geleert", () => {
  const s = storage(); s.setItem(D.KEY, "{");
  assert.throws(() => D.load(s));
  assert.equal(s.getItem(D.KEY), "{");
});
