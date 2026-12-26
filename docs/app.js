"use strict";
(() => {
  const $ = selector => document.querySelector(selector);
  const D = KinderkostenData;
  let data;
  let deferredInstall;
  const today = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  };
  const money = cents => `CHF ${(cents / 100).toLocaleString("de-CH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const dateDisplay = value => value.split("-").reverse().join(".");
  function notice(message, error = false) {
    const el = $("#message");
    el.textContent = message;
    el.classList.toggle("error", error);
    el.hidden = false;
  }
  function read() {
    try { data = D.load(localStorage); return true; }
    catch (error) {
      data = null;
      notice("Die lokalen Daten konnten nicht gelesen werden. Sie wurden nicht verändert. Prüfe den Browserspeicher oder importiere eine Sicherung.", true);
      return false;
    }
  }
  function commit(next, message) {
    try {
      D.save(localStorage, next);
      data = next;
      render();
      notice(message);
      return true;
    } catch (error) {
      notice(`Speichern fehlgeschlagen: ${error.message}`, true);
      return false;
    }
  }
  function element(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  }
  function option(select, value, label) {
    const node = element("option", "", label);
    node.value = value;
    select.append(node);
  }
  function fillSelect(select, items, placeholder) {
    const previous = select.value;
    select.replaceChildren();
    option(select, "", placeholder);
    for (const item of items) option(select, String(item.id), item.name);
    if ([...select.options].some(o => o.value === previous)) select.value = previous;
  }
  function item(list, title, sub, kind, id) {
    const row = element("div", "item");
    const main = element("div", "item-main");
    main.append(element("div", "item-title", title), element("div", "item-sub", sub));
    const actions = element("div", "item-actions");
    for (const [action, label] of [["edit", "Bearbeiten"], ["delete", "Löschen"]]) {
      const button = element("button", action, label);
      button.type = "button";
      button.dataset.action = action;
      button.dataset.kind = kind;
      button.dataset.id = id;
      button.setAttribute("aria-label", `${label}: ${title}`);
      actions.append(button);
    }
    row.append(main, actions);
    list.append(row);
  }
  function render() {
    if (!data) return;
    const childById = new Map(data.children.map(x => [x.id, x]));
    const categoryById = new Map(data.categories.map(x => [x.id, x]));
    fillSelect($("#expense-form [name=child_id]"), data.children, "Kind auswählen");
    fillSelect($("#expense-form [name=category_id]"), data.categories, "Kategorie auswählen");
    fillSelect($("#filter-child"), data.children, "Alle Kinder");
    const filter = Number($("#filter-child").value);
    const visible = data.expenses.filter(x => !filter || x.child_id === filter);
    const total = data.expenses.reduce((sum, x) => sum + x.amount_cents, 0);
    const month = today().slice(0, 7);
    $("#total").textContent = money(total);
    $("#month-total").textContent = money(data.expenses.filter(x => x.expense_date.startsWith(month)).reduce((sum, x) => sum + x.amount_cents, 0));
    $("#count").textContent = String(data.expenses.length);
    $("#filtered-total").textContent = `Angezeigt: ${money(visible.reduce((sum, x) => sum + x.amount_cents, 0))}`;
    const childrenList = $("#children-list"), categoriesList = $("#categories-list"), expenseList = $("#expenses-list");
    childrenList.replaceChildren(); categoriesList.replaceChildren(); expenseList.replaceChildren();
    for (const child of data.children) item(childrenList, child.name, `Geboren am ${dateDisplay(child.birth_date)}`, "children", child.id);
    for (const category of data.categories) item(categoriesList, category.name, "", "categories", category.id);
    for (const expense of [...visible].sort((a, b) => b.expense_date.localeCompare(a.expense_date) || b.id - a.id)) {
      const desc = [dateDisplay(expense.expense_date), childById.get(expense.child_id).name, categoryById.get(expense.category_id).name, expense.note].filter(Boolean).join(" · ");
      item(expenseList, money(expense.amount_cents), desc, "expenses", expense.id);
    }
    const totals = new Map();
    for (const x of visible) totals.set(x.category_id, (totals.get(x.category_id) || 0) + x.amount_cents);
    const breakdown = $("#breakdown");
    breakdown.replaceChildren();
    for (const [id, sum] of [...totals].sort((a, b) => b[1] - a[1])) {
      const row = element("div", "item");
      row.append(element("span", "", categoryById.get(id).name), element("strong", "", money(sum)));
      breakdown.append(row);
    }
  }
  function reset(form) {
    form.reset();
    form.elements.id.value = "";
    form.querySelector(".cancel").hidden = true;
    if (form.id === "expense-form") {
      form.elements.expense_date.value = today();
      $("#expense-title").textContent = "Ausgabe erfassen";
    } else if (form.id === "child-form") $("#child-title").textContent = "Kind erfassen";
    else $("#category-title").textContent = "Kategorie erfassen";
  }
  const forms = { children: $("#child-form"), categories: $("#category-form"), expenses: $("#expense-form") };
  for (const [kind, form] of Object.entries(forms)) {
    form.addEventListener("submit", event => {
      event.preventDefault();
      if (!data) return notice("Die vorhandenen Daten sind nicht lesbar. Bitte zuerst eine Sicherung importieren.", true);
      try {
        const f = form.elements;
        const id = Number(f.id.value) || data[kind].reduce((max, x) => Math.max(max, x.id), 0) + 1;
        let value;
        if (kind === "children") {
          if (f.birth_date.value > today()) throw new Error("Das Geburtsdatum darf nicht in der Zukunft liegen.");
          value = { id, name: f.name.value.trim(), birth_date: f.birth_date.value };
        } else if (kind === "categories") value = { id, name: f.name.value.trim() };
        else value = { id, child_id: Number(f.child_id.value), category_id: Number(f.category_id.value), amount_cents: D.amountCents(f.amount.value), expense_date: f.expense_date.value, note: f.note.value.trim() };
        const next = structuredClone(data);
        const index = next[kind].findIndex(x => x.id === id);
        if (index < 0) next[kind].push(value); else next[kind][index] = value;
        if (commit(next, "Gespeichert.")) reset(form);
      } catch (error) { notice(error.message, true); }
    });
  }
  document.addEventListener("click", event => {
    const tab = event.target.closest(".tab");
    if (tab) {
      document.querySelectorAll(".tab").forEach(button => {
        const active = button === tab;
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", String(active));
      });
      document.querySelectorAll(".panel").forEach(panel => { panel.hidden = panel.id !== `panel-${tab.dataset.tab}`; });
      return;
    }
    const cancel = event.target.closest(".cancel");
    if (cancel) return reset(document.getElementById(cancel.dataset.form));
    const button = event.target.closest("[data-action]");
    if (!button || !data) return;
    const { kind, action } = button.dataset, id = Number(button.dataset.id);
    const value = data[kind].find(x => x.id === id);
    if (!value) return;
    if (action === "delete") {
      if (kind !== "expenses" && data.expenses.some(x => x[kind === "children" ? "child_id" : "category_id"] === id)) {
        return notice("Dieser Eintrag ist noch mit Ausgaben verknüpft. Bitte zuerst die Ausgaben ändern oder löschen.", true);
      }
      if (!confirm("Diesen Eintrag wirklich löschen?")) return;
      const next = structuredClone(data);
      next[kind] = next[kind].filter(x => x.id !== id);
      if (commit(next, "Eintrag gelöscht.")) reset(forms[kind]);
      return;
    }
    const form = forms[kind], fields = form.elements;
    reset(form);
    fields.id.value = id;
    if (kind === "expenses") {
      fields.child_id.value = value.child_id;
      fields.category_id.value = value.category_id;
      fields.amount.value = (value.amount_cents / 100).toFixed(2);
      fields.expense_date.value = value.expense_date;
      fields.note.value = value.note;
      $("#expense-title").textContent = "Ausgabe bearbeiten";
    } else {
      fields.name.value = value.name;
      if (kind === "children") { fields.birth_date.value = value.birth_date; $("#child-title").textContent = "Kind bearbeiten"; }
      else $("#category-title").textContent = "Kategorie bearbeiten";
    }
    form.querySelector(".cancel").hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  $("#filter-child").addEventListener("change", render);
  $("#export").addEventListener("click", () => {
    if (!data) return notice("Die lokalen Daten sind nicht lesbar und können nicht exportiert werden.", true);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `kinderkosten-sicherung-${today()}.json`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notice("Sicherung erstellt. Bewahre die Datei geschützt auf.");
  });
  $("#import-button").addEventListener("click", () => $("#import-file").click());
  $("#import-file").addEventListener("change", async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const imported = D.validate(JSON.parse(await file.text()));
      if (!confirm(`Sicherung mit ${imported.children.length} Kindern, ${imported.categories.length} Kategorien und ${imported.expenses.length} Ausgaben importieren? Alle bestehenden Daten auf diesem Gerät werden ersetzt.`)) return;
      if (commit(imported, "Sicherung importiert. Die vorherigen lokalen Daten wurden ersetzt.")) {
        Object.values(forms).forEach(reset);
      }
    } catch (error) {
      notice(`Import fehlgeschlagen: ${error.message} Bestehende Daten bleiben unverändert.`, true);
    } finally { event.target.value = ""; }
  });
  window.addEventListener("storage", event => {
    if (event.key === D.KEY || event.key === null) {
      if (read()) { render(); Object.values(forms).forEach(reset); notice("Die Daten wurden in einem anderen Tab geändert."); }
    }
  });
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault(); deferredInstall = event; $("#install").hidden = false;
  });
  $("#install").addEventListener("click", async () => {
    if (!deferredInstall) return;
    await deferredInstall.prompt();
    deferredInstall = null; $("#install").hidden = true;
  });
  if ("serviceWorker" in navigator && window.isSecureContext) {
    navigator.serviceWorker.register("./sw.js").catch(() => notice("Offline-Funktion konnte nicht eingerichtet werden. Bitte die Verbindung prüfen.", true));
  }
  $("#child-form [name=birth_date]").max = today();
  reset(forms.expenses);
  if (read()) render();
})();
