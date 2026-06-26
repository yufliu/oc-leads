import { addLead, listLeads, updateLead } from "./db.js";
import { getCurrentName } from "./main.js";
import {
  LEAD_STATUS, WHO_PAYS, LEAD_SOURCE, LEAD_TYPE, PRIORITY, BUDGET_PERIOD,
} from "./config.js";

const esc = (s) => s == null ? "" : String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));

let leadsCache = [];
let editingLeadId = null;
const filterState = { status: "", city: "", source: "", priority: "", sort: "created", q: "" };

export function showToast(msg, isErr = false) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.toggle("err", isErr);
  t.classList.remove("hidden");
  setTimeout(() => t.classList.add("hidden"), 2600);
}

function opt(name, label, list, opts = {}) {
  const sel = `<select name="${name}">${
    (opts.allowBlank ? `<option value=""></option>` : "") +
    list.map((v) => `<option>${v}</option>`).join("")
  }</select>`;
  return `<label>${label}${sel}</label>`;
}
function txt(name, label, type = "text", cls = "") {
  return `<label class="${cls}">${label}<input name="${name}" type="${type}" /></label>`;
}

function buildLeadForm(lead) {
  const form = document.getElementById("lead-form");
  form.innerHTML = `
    ${txt("city", "City / area *")}
    ${opt("priority", "Priority", PRIORITY, { allowBlank: true })}
    ${txt("bedrooms", "Bedrooms", "number")}
    ${txt("bathrooms", "Bathrooms", "number")}
    ${txt("sqft_min", "Min sqft", "number")}
    ${txt("num_people", "# People", "number")}
    ${txt("length_of_stay", "Length of stay")}
    ${txt("move_in_date", "Move-in date", "date")}
    ${txt("budget_amount", "Budget", "number")}
    ${opt("budget_period", "Per", BUDGET_PERIOD, { allowBlank: true })}
    ${opt("who_pays", "Who pays", WHO_PAYS, { allowBlank: true })}
    ${opt("lead_source", "Lead source", LEAD_SOURCE, { allowBlank: true })}
    ${opt("lead_type", "Lead type", LEAD_TYPE, { allowBlank: true })}
    <label>Dates flexible?<input type="checkbox" name="dates_flexible" /></label>
    <label>Furnished required?<input type="checkbox" name="furnished_required" checked /></label>
    <label>Pets?<input type="checkbox" name="pets" /></label>
    ${txt("pets_note", "Pets note")}
    ${txt("contact_name", "Lead contact name")}
    ${txt("contact_phone", "Phone")}
    ${txt("contact_email", "Email")}
    <label class="full">Notes<textarea name="notes" rows="3"></textarea></label>
    <div class="actions">
      <button type="button" class="ghost" id="lead-cancel">Cancel</button>
      <button type="submit" class="primary">Save lead</button>
    </div>`;
  if (lead) {
    for (const [k, v] of Object.entries(lead)) {
      const el = form.elements[k];
      if (!el) continue;
      if (el.type === "checkbox") el.checked = !!v;
      else if (v != null) el.value = v;
    }
  }
}

const NUMS = ["bedrooms", "bathrooms", "sqft_min", "num_people", "budget_amount"];

function readForm(form) {
  const fd = new FormData(form);
  const o = {};
  for (const [k, v] of fd.entries()) {
    if (v === "") continue;
    o[k] = NUMS.includes(k) ? Number(v) : v;
  }
  ["dates_flexible", "furnished_required", "pets"].forEach((k) => {
    o[k] = form.elements[k].checked;
  });
  return o;
}

const OPTIONAL_LEAD_FIELDS = [
  "notes", "bedrooms", "bathrooms", "sqft_min", "length_of_stay", "move_in_date",
  "budget_amount", "budget_period", "who_pays", "num_people", "pets_note",
  "lead_source", "lead_type", "contact_name", "contact_phone", "contact_email", "priority",
];

async function onSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const fields = readForm(form);
  if (!fields.city) { showToast("City is required", true); return; }
  const submitBtn = form.querySelector('button[type="submit"]');
  if (submitBtn) submitBtn.disabled = true;
  try {
    if (editingLeadId) {
      const patch = { ...fields };
      for (const f of OPTIONAL_LEAD_FIELDS) {
        if (!(f in patch)) patch[f] = null;
      }
      await updateLead(editingLeadId, patch);
      closeModal();
      showToast("Lead updated");
      editingLeadId = null;
      await renderLeads();
    } else {
      await addLead(fields, getCurrentName() || "unknown");
      closeModal();
      showToast("Lead saved");
      await renderLeads();
    }
  } catch (err) {
    showToast("Save failed — your input is kept", true);
    console.error(err);
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}

function openModal(lead) {
  editingLeadId = lead && lead.id ? lead.id : null;
  document.querySelector("#lead-modal h3").textContent = editingLeadId ? "Edit Lead" : "Add Lead";
  buildLeadForm(lead);
  const leadForm = document.getElementById("lead-form");
  leadForm.removeEventListener("submit", onSubmit);
  leadForm.addEventListener("submit", onSubmit);
  document.getElementById("lead-cancel").addEventListener("click", closeModal);
  document.getElementById("lead-modal").classList.remove("hidden");
}
function closeModal() {
  editingLeadId = null;
  document.getElementById("lead-modal").classList.add("hidden");
}

function fmtDate(d) { return d ? new Date(d).toLocaleDateString() : "—"; }
function fmtBudget(l) {
  if (l.budget_amount == null) return "—";
  return `$${Number(l.budget_amount).toLocaleString()}${l.budget_period ? "/" + l.budget_period.replace("per ", "") : ""}`;
}
function bdBa(l) {
  const bd = l.bedrooms ?? "—", ba = l.bathrooms ?? "—";
  return `${bd}/${ba}`;
}

function renderCounts(rows) {
  const strip = document.getElementById("counts-strip");
  const byStatus = {};
  LEAD_STATUS.forEach((s) => (byStatus[s] = 0));
  rows.forEach((r) => { byStatus[r.status] = (byStatus[r.status] || 0) + 1; });
  const byCity = {};
  rows.forEach((r) => { byCity[r.city] = (byCity[r.city] || 0) + 1; });
  const statusChips = LEAD_STATUS.map((s) => `<span class="chip">${s} <b>${byStatus[s]}</b></span>`).join("");
  const topCities = Object.entries(byCity).sort((a, b) => b[1] - a[1]).slice(0, 4)
    .map(([c, n]) => `<span class="chip">${esc(c)} <b>${n}</b></span>`).join("");
  strip.innerHTML = statusChips + (topCities ? `<span class="chip muted">cities:</span>${topCities}` : "");
}

function detailHtml(l) {
  const bits = [
    ["Length", esc(l.length_of_stay)], ["People", l.num_people],
    ["Sqft min", l.sqft_min], ["Flexible dates", l.dates_flexible ? "yes" : "no"],
    ["Furnished", l.furnished_required ? "required" : "no"],
    ["Pets", l.pets ? esc(l.pets_note || "yes") : "no"],
    ["Source", esc(l.lead_source)], ["Type", esc(l.lead_type)],
    ["Contact", [l.contact_name, l.contact_phone, l.contact_email].filter(Boolean).map(esc).join(" · ")],
    ["Notes", esc(l.notes)],
  ].filter(([, v]) => v != null && v !== "");
  return bits.map(([k, v]) => `<b>${k}:</b> ${v}`).join(" &nbsp;|&nbsp; ") || "No extra details.";
}

function buildFilters() {
  const cities = [...new Set(leadsCache.map((l) => l.city))].sort();
  const el = document.getElementById("lead-filters");
  el.innerHTML = `
    <select id="f-status"><option value="">All status</option>${LEAD_STATUS.map((s) => `<option>${s}</option>`).join("")}</select>
    <select id="f-city"><option value="">All cities</option>${cities.map((c) => `<option>${esc(c)}</option>`).join("")}</select>
    <select id="f-source"><option value="">All sources</option>${LEAD_SOURCE.map((s) => `<option>${s}</option>`).join("")}</select>
    <select id="f-priority"><option value="">All priority</option>${PRIORITY.map((s) => `<option>${s}</option>`).join("")}</select>
    <select id="f-sort"><option value="created">Newest</option><option value="move">Move-in soonest</option></select>
    <input id="f-q" placeholder="search notes / contact" />`;
  const bind = (id, key) => document.getElementById(id).addEventListener("input", (e) => {
    filterState[key] = e.target.value; paintTable();
  });
  bind("f-status", "status"); bind("f-city", "city"); bind("f-source", "source");
  bind("f-priority", "priority"); bind("f-sort", "sort"); bind("f-q", "q");
  // restore current selections
  document.getElementById("f-status").value = filterState.status;
  document.getElementById("f-city").value = filterState.city;
  document.getElementById("f-source").value = filterState.source;
  document.getElementById("f-priority").value = filterState.priority;
  document.getElementById("f-sort").value = filterState.sort;
  document.getElementById("f-q").value = filterState.q;
}

function viewRows() {
  let rows = leadsCache.filter((l) => {
    if (filterState.status && l.status !== filterState.status) return false;
    if (filterState.city && l.city !== filterState.city) return false;
    if (filterState.source && l.lead_source !== filterState.source) return false;
    if (filterState.priority && l.priority !== filterState.priority) return false;
    if (filterState.q) {
      const hay = [l.notes, l.contact_name, l.contact_phone, l.contact_email].join(" ").toLowerCase();
      if (!hay.includes(filterState.q.toLowerCase())) return false;
    }
    return true;
  });
  if (filterState.sort === "move") {
    rows = rows.slice().sort((a, b) => (a.move_in_date || "9999") > (b.move_in_date || "9999") ? 1 : -1);
  }
  return rows;
}

export async function renderLeads() {
  const showArch = document.getElementById("show-archived").checked;
  leadsCache = await listLeads({ includeArchived: showArch });
  buildFilters();
  paintTable();
}

function paintTable() {
  const tbody = document.getElementById("leads-tbody");
  const rows = viewRows();
  renderCounts(rows);
  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="10" class="empty">No matching leads.</td></tr>`;
    return;
  }
  tbody.innerHTML = rows.map((l) => `
    <tr data-id="${esc(l.id)}" class="lead-row">
      <td>${esc(l.city)}</td><td>${bdBa(l)}</td><td>${esc(l.length_of_stay) || "—"}</td>
      <td>${fmtDate(l.move_in_date)}</td><td>${fmtBudget(l)}</td>
      <td>${esc(l.who_pays) || "—"}</td>
      <td><select class="inline-select status-edit" data-id="${esc(l.id)}">${
        LEAD_STATUS.map((s) => `<option ${s === l.status ? "selected" : ""}>${s}</option>`).join("")
      }</select></td>
      <td><span class="pill ${l.priority || ""}">${l.priority || "—"}</span></td>
      <td>${esc(l.entered_by)}</td><td>${fmtDate(l.created_at)}</td>
    </tr>
    <tr class="detail-row hidden" data-detail="${esc(l.id)}"><td colspan="10">${detailHtml(l)} &nbsp;|&nbsp;
      <button class="ghost edit-btn" data-id="${esc(l.id)}">Edit</button>
      <button class="ghost archive-btn" data-id="${esc(l.id)}">${l.archived ? "Unarchive" : "Archive"}</button>
    </td></tr>
  `).join("");
  wireRowHandlers(tbody);
}

function wireRowHandlers(tbody) {
  tbody.querySelectorAll(".lead-row").forEach((tr) => {
    tr.addEventListener("click", () => {
      tbody.querySelector(`[data-detail="${tr.dataset.id}"]`).classList.toggle("hidden");
    });
  });
  tbody.querySelectorAll(".status-edit").forEach((sel) => {
    sel.addEventListener("click", (e) => e.stopPropagation());
    sel.addEventListener("change", async (e) => {
      try { await updateLead(sel.dataset.id, { status: e.target.value }); showToast("Status updated"); await renderLeads(); }
      catch (err) { showToast("Update failed", true); console.error(err); }
    });
  });
  tbody.querySelectorAll(".edit-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const lead = leadsCache.find((x) => x.id === btn.dataset.id);
      openModal(lead);
    });
  });
  tbody.querySelectorAll(".archive-btn").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const row = leadsCache.find((x) => x.id === btn.dataset.id);
      try { await updateLead(btn.dataset.id, { archived: !row.archived }); showToast(row.archived ? "Unarchived" : "Archived"); await renderLeads(); }
      catch (err) { showToast("Update failed", true); console.error(err); }
    });
  });
}

export function getLeadsCache() { return leadsCache; }
export { updateLead };

export function initLeads() {
  document.getElementById("add-lead-btn").addEventListener("click", () => openModal());
  document.getElementById("show-archived").addEventListener("change", () => {
    renderLeads().catch((err) => { showToast("Reload failed", true); console.error(err); });
  });
  renderLeads().catch((err) => {
    showToast("Could not load leads", true);
    console.error(err);
  });
}
