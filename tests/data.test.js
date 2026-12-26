const test = require("node:test");
const assert = require("node:assert/strict");
const D = require("../docs/data-v3.js");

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
  assert.deepEqual(D.load(second), D.validate(sample()));
});
test("ungültiger Import überschreibt vorhandene Daten nicht", () => {
  const s = storage();
  D.save(s, sample());
  for (const change of [
    x => { x.expenses[0].child_id = 999; },
    x => { x.categories.push({ id: 2, name: "Schule" }); },
    x => { x.children[0].birth_date = "2023-02-29"; },
    x => { x.expenses[0].amount_cents = -1; },
    x => { x.version = 99; }
  ]) {
    const invalid = sample(); change(invalid);
    assert.throws(() => D.save(s, invalid));
    assert.deepEqual(D.load(s), D.validate(sample()));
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
test("monatliche Ausgaben werden einmalig nachgetragen, auch am Monatsende", () => {
  const data = D.validate(sample());
  data.recurring.push({ id: 1, child_id: 1, category_id: 2, amount_cents: 5000, note: "Prämie", active: true, day: 31, next_date: "2024-01-31" });
  const generated = D.materialize(data, "2024-04-30");
  assert.equal(generated.created, 4);
  assert.deepEqual(generated.data.expenses.slice(1).map(x => x.expense_date), ["2024-01-31", "2024-02-29", "2024-03-31", "2024-04-30"]);
  assert.equal(generated.data.recurring[0].next_date, "2024-05-31");
  assert.equal(D.materialize(generated.data, "2024-04-30").created, 0);
  generated.data.expenses.pop();
  assert.equal(D.materialize(generated.data, "2024-04-30").created, 0);
});
test("pausierte Vorlagen, Wiederaufnahme und Sicherung erhalten den Fortschritt", () => {
  const data = D.validate(sample());
  data.recurring.push({ id: 1, child_id: 1, category_id: 2, amount_cents: 100, note: "", active: false, day: 1, next_date: "2025-01-01" });
  assert.equal(D.materialize(data, "2025-03-01").created, 0);
  data.recurring[0].active = true;
  const result = D.materialize(data, "2025-03-01");
  const storage2 = storage();
  D.save(storage2, JSON.parse(JSON.stringify(result.data)));
  assert.equal(D.materialize(D.load(storage2), "2025-03-01").created, 0);
  assert.equal(result.created, 3);
});
test("fehlerhafte Vorlagen werden vor dem Import abgewiesen", () => {
  const data = D.validate(sample());
  data.recurring.push({ id: 1, child_id: 1, category_id: 99, amount_cents: 100, note: "", active: true, day: 31, next_date: "2025-02-28" });
  assert.throws(() => D.validate(data));
  data.recurring[0].category_id = 2;
  data.recurring[0].next_date = "2025-02-27";
  assert.throws(() => D.validate(data));
});
