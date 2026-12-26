"use strict";
const KinderkostenData = (() => {
  const KEY = "kinderkosten.data.v1";
  const empty = () => ({ format: "kinderkosten", version: 3, children: [], categories: [], expenses: [], recurring: [] });
  const fail = () => { throw new Error("Die Sicherung ist ungültig oder wird nicht unterstützt. Es wurden keine Daten geändert."); };
  const validDate = value => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + "T00:00:00Z");
    return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
  };
  const validText = (v, max, required = true) => typeof v === "string" && v.length <= max && (!required || !!v.trim());
  const validId = v => Number.isSafeInteger(v) && v > 0;
  const daysInMonth = (year, month) => month === 2 ? (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28) : ([4, 6, 9, 11].includes(month) ? 30 : 31);
  function validate(data) {
    if (!data || typeof data !== "object" || data.format !== "kinderkosten" || ![1, 2, 3].includes(data.version)) fail();
    if (data.version === 1) data = { ...data, version: 2, recurring: [] };
    if (data.version === 2) {
      if (!Array.isArray(data.recurring)) fail();
      data = { ...data, version: 3, recurring: data.recurring.map(rule => rule && typeof rule === "object" ? { ...rule, end_date: null } : rule) };
    }
    for (const key of ["children", "categories", "expenses", "recurring"]) {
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
    for (const rule of data.recurring) {
      if (!children.has(rule.child_id) || !categories.has(rule.category_id) ||
          !Number.isSafeInteger(rule.amount_cents) || rule.amount_cents < 1 || rule.amount_cents > 100000000 ||
          !validDate(rule.next_date) || !Number.isInteger(rule.day) || rule.day < 1 || rule.day > 31 ||
          !validText(rule.note, 250, false) || typeof rule.active !== "boolean" ||
          (rule.end_date !== null && !validDate(rule.end_date))) fail();
      const monthEnd = daysInMonth(Number(rule.next_date.slice(0, 4)), Number(rule.next_date.slice(5, 7)));
      if (Number(rule.next_date.slice(8)) !== Math.min(rule.day, monthEnd)) fail();
    }
    return data;
  }
  function load(storage) {
    const raw = storage.getItem(KEY);
    return raw === null ? empty() : validate(JSON.parse(raw));
  }
  function save(storage, data) {
    storage.setItem(KEY, JSON.stringify(validate(data)));
  }
  function materialize(data, today) {
    data = validate(data);
    if (!validDate(today)) throw new Error("Ungültiges Tagesdatum.");
    const next = structuredClone(data);
    let id = next.expenses.reduce((max, x) => Math.max(max, x.id), 0);
    let created = 0;
    for (const rule of next.recurring) {
      while (rule.active && rule.next_date <= today && (rule.end_date === null || rule.next_date <= rule.end_date)) {
        if (++created > 10000 || id >= Number.MAX_SAFE_INTEGER) throw new Error("Zu viele fällige Ausgaben. Bitte prüfe die Vorlagen.");
        next.expenses.push({ id: ++id, child_id: rule.child_id, category_id: rule.category_id, amount_cents: rule.amount_cents, expense_date: rule.next_date, note: rule.note });
        const year = Number(rule.next_date.slice(0, 4)), month = Number(rule.next_date.slice(5, 7));
        if (year === 9999 && month === 12) throw new Error("Das Enddatum der Vorlage liegt ausserhalb des unterstützten Bereichs.");
        const nextYear = month === 12 ? year + 1 : year, nextMonth = month === 12 ? 1 : month + 1;
        const lastDay = daysInMonth(nextYear, nextMonth);
        rule.next_date = `${String(nextYear).padStart(4, "0")}-${String(nextMonth).padStart(2, "0")}-${String(Math.min(rule.day, lastDay)).padStart(2, "0")}`;
      }
    }
    return { data: next, created };
  }
  function amountCents(value) {
    const normalized = value.trim().replace(",", ".");
    if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(normalized)) throw new Error("Bitte einen gültigen Betrag mit höchstens zwei Dezimalstellen eingeben.");
    const [whole, fraction = ""] = normalized.split(".");
    const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
    if (cents < 1 || cents > 100000000) throw new Error("Der Betrag muss zwischen CHF 0.01 und CHF 1’000’000.00 liegen.");
    return cents;
  }
  return { KEY, empty, validate, load, save, materialize, amountCents, validDate };
})();
if (typeof module !== "undefined" && module.exports) module.exports = KinderkostenData;
