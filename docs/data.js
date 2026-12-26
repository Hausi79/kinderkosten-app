"use strict";
const KinderkostenData = (() => {
  const KEY = "kinderkosten.data.v1";
  const empty = () => ({ format: "kinderkosten", version: 1, children: [], categories: [], expenses: [] });
  const fail = () => { throw new Error("Die Sicherung ist ungültig oder wird nicht unterstützt. Es wurden keine Daten geändert."); };
  const validDate = value => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + "T00:00:00Z");
    return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
  };
  const validText = (v, max, required = true) => typeof v === "string" && v.length <= max && (!required || !!v.trim());
  const validId = v => Number.isSafeInteger(v) && v > 0;
  function validate(data) {
    if (!data || typeof data !== "object" || data.format !== "kinderkosten" || data.version !== 1) fail();
    for (const key of ["children", "categories", "expenses"]) {
      if (!Array.isArray(data[key]) || data[key].length > 100000) fail();
      const ids = new Set();
      for (const item of data[key]) {
        if (!item || typeof item !== "object" || !validId(item.id) || ids.has(item.id)) fail();
        ids.add(item.id);
      }
    }
    const children = new Set(data.children.map(x => x.id));
    const categories = new Set(data.categories.map(x => x.id));
    const names = new Set();
    for (const child of data.children) if (!validText(child.name, 100) || !validDate(child.birth_date)) fail();
    for (const category of data.categories) {
      if (!validText(category.name, 100)) fail();
      const name = category.name.trim().toLocaleLowerCase("de-CH");
      if (names.has(name)) fail();
      names.add(name);
    }
    for (const expense of data.expenses) {
      if (!children.has(expense.child_id) || !categories.has(expense.category_id) ||
          !Number.isSafeInteger(expense.amount_cents) || expense.amount_cents < 1 || expense.amount_cents > 100000000 ||
          !validDate(expense.expense_date) || !validText(expense.note, 250, false)) fail();
    }
    return data;
  }
  function load(storage) {
    const raw = storage.getItem(KEY);
    return raw === null ? empty() : validate(JSON.parse(raw));
  }
  function save(storage, data) {
    validate(data);
    storage.setItem(KEY, JSON.stringify(data));
  }
  function amountCents(value) {
    const normalized = value.trim().replace(",", ".");
    if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(normalized)) throw new Error("Bitte einen gültigen Betrag mit höchstens zwei Dezimalstellen eingeben.");
    const [whole, fraction = ""] = normalized.split(".");
    const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
    if (cents < 1 || cents > 100000000) throw new Error("Der Betrag muss zwischen CHF 0.01 und CHF 1’000’000.00 liegen.");
    return cents;
  }
  return { KEY, empty, validate, load, save, amountCents, validDate };
})();
if (typeof module !== "undefined" && module.exports) module.exports = KinderkostenData;
