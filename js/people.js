import { PEOPLE_PIN } from "./config.js";
import { addContact, listContacts, updateContact } from "./db.js";
import { getCurrentName } from "./main.js";
import { showToast } from "./leads.js";
import { CONTACT_TYPE, RELATIONSHIP_TIER, OUTREACH_STATUS } from "./config.js";

const esc = (s) => s == null ? "" : String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));

const UNLOCK_KEY = "oc_leads_people_unlocked";
let unlocked = sessionStorage.getItem(UNLOCK_KEY) === "1";

let loadContacts; // assigned to loadContactsImpl at the bottom of this file

function reveal() {
  document.getElementById("people-gate").classList.add("hidden");
  document.getElementById("people-content").classList.remove("hidden");
  loadContacts();           // defined at bottom of this file
}

function tryUnlock() {
  const val = document.getElementById("pin-input").value.trim();
  if (val === PEOPLE_PIN) {
    unlocked = true;
    sessionStorage.setItem(UNLOCK_KEY, "1");
    document.getElementById("pin-error").classList.add("hidden");
    reveal();
  } else {
    document.getElementById("pin-error").classList.remove("hidden");
  }
}

export function initPeople() {
  document.getElementById("pin-submit").addEventListener("click", tryUnlock);
  document.getElementById("pin-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") tryUnlock();
  });
  if (unlocked) reveal();
}

// ── Contacts cache + filter state ────────────────────────────────────────────

let contactsCache = [];
let editingContactId = null;
const cFilter = { type: "", tier: "", status: "" };

const OPTIONAL_CONTACT_FIELDS = [
  "company_role", "contact_type", "relationship_tier", "outreach_status",
  "area", "phone", "email", "last_contacted", "next_follow_up", "notes",
];

function cOpt(name, label, list, blank = true) {
  return `<label>${label}<select name="${name}">${blank ? `<option value=""></option>` : ""}${
    list.map((v) => `<option>${v}</option>`).join("")}</select></label>`;
}
function cTxt(name, label, type = "text", cls = "") {
  return `<label class="${cls}">${label}<input name="${name}" type="${type}" /></label>`;
}

function buildContactForm(contact) {
  const form = document.getElementById("contact-form");
  form.innerHTML = `
    ${cTxt("name", "Name *")}
    ${cTxt("company_role", "Company / role")}
    ${cOpt("contact_type", "Type", CONTACT_TYPE)}
    ${cOpt("relationship_tier", "Tier", RELATIONSHIP_TIER)}
    ${cOpt("outreach_status", "Outreach status", OUTREACH_STATUS)}
    ${cTxt("area", "Area covered")}
    ${cTxt("phone", "Phone")}
    ${cTxt("email", "Email")}
    ${cTxt("last_contacted", "Last contacted", "date")}
    ${cTxt("next_follow_up", "Next follow-up", "date")}
    <label class="full">Notes<textarea name="notes" rows="3"></textarea></label>
    <div class="actions">
      <button type="button" class="ghost" id="contact-cancel">Cancel</button>
      <button type="submit" class="primary">Save person</button>
    </div>`;
  if (contact) {
    for (const [k, v] of Object.entries(contact)) {
      const el = form.elements[k];
      if (!el) continue;
      if (v != null) el.value = v;
    }
  }
}

function readContactForm(form) {
  const o = {};
  for (const [k, v] of new FormData(form).entries()) if (v !== "") o[k] = v;
  return o;
}

async function onContactSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const fields = readContactForm(form);
  if (!fields.name) { showToast("Name is required", true); return; }
  const submitBtn = form.querySelector('button[type="submit"]');
  if (submitBtn) submitBtn.disabled = true;
  try {
    if (editingContactId) {
      const patch = { ...fields };
      for (const f of OPTIONAL_CONTACT_FIELDS) {
        if (!(f in patch)) patch[f] = null;
      }
      await updateContact(editingContactId, patch);
      closeContactModal();
      showToast("Person updated");
      await loadContactsImpl();
    } else {
      await addContact(fields, getCurrentName() || "unknown");
      closeContactModal();
      showToast("Person saved");
      await loadContactsImpl();
    }
  } catch (err) {
    showToast("Save failed — input kept", true);
    console.error(err);
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}

function closeContactModal() {
  editingContactId = null;
  document.getElementById("contact-modal").classList.add("hidden");
}

function openContactModal(contact) {
  editingContactId = contact && contact.id ? contact.id : null;
  document.querySelector("#contact-modal h3").textContent = editingContactId ? "Edit Person" : "Add Person";
  buildContactForm(contact);
  const contactForm = document.getElementById("contact-form");
  contactForm.removeEventListener("submit", onContactSubmit);
  contactForm.addEventListener("submit", onContactSubmit);
  document.getElementById("contact-cancel").addEventListener("click", closeContactModal);
  document.getElementById("contact-modal").classList.remove("hidden");
}

function cDate(d) { return d ? new Date(d).toLocaleDateString() : "—"; }

function buildContactFilters() {
  const el = document.getElementById("contact-filters");
  el.innerHTML = `
    <select id="cf-type"><option value="">All types</option>${CONTACT_TYPE.map((s) => `<option>${s}</option>`).join("")}</select>
    <select id="cf-tier"><option value="">All tiers</option>${RELATIONSHIP_TIER.map((s) => `<option>${s}</option>`).join("")}</select>
    <select id="cf-status"><option value="">All outreach</option>${OUTREACH_STATUS.map((s) => `<option>${s}</option>`).join("")}</select>`;
  const bind = (id, key) => document.getElementById(id).addEventListener("change", (e) => { cFilter[key] = e.target.value; paintContacts(); });
  bind("cf-type", "type"); bind("cf-tier", "tier"); bind("cf-status", "status");
  document.getElementById("cf-type").value = cFilter.type;
  document.getElementById("cf-tier").value = cFilter.tier;
  document.getElementById("cf-status").value = cFilter.status;
}

function contactViewRows() {
  return contactsCache.filter((c) => {
    if (cFilter.type && c.contact_type !== cFilter.type) return false;
    if (cFilter.tier && c.relationship_tier !== cFilter.tier) return false;
    if (cFilter.status && c.outreach_status !== cFilter.status) return false;
    return true;
  });
}

function paintContacts() {
  const tbody = document.getElementById("contacts-tbody");
  const rows = contactViewRows();
  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="empty">No people yet — add someone you're reaching out to.</td></tr>`;
    return;
  }
  tbody.innerHTML = rows.map((c) => `
    <tr data-id="${esc(c.id)}" class="contact-row">
      <td>${esc(c.name)}</td><td>${esc(c.company_role) || "—"}</td><td>${esc(c.contact_type) || "—"}</td>
      <td>${esc(c.relationship_tier) || "—"}</td>
      <td><select class="inline-select cstatus" data-id="${esc(c.id)}">${
        OUTREACH_STATUS.map((s) => `<option ${s === c.outreach_status ? "selected" : ""}>${s}</option>`).join("")
      }</select></td>
      <td>${esc(c.area) || "—"}</td><td>${cDate(c.last_contacted)}</td><td>${cDate(c.next_follow_up)}</td>
    </tr>
    <tr class="detail-row hidden" data-cdetail="${esc(c.id)}"><td colspan="8">
      ${[c.phone, c.email].filter(Boolean).map(esc).join(" · ") || "no contact info"} &nbsp;|&nbsp; ${esc(c.notes) || "no notes"}
      &nbsp;|&nbsp; <button class="ghost cedit" data-id="${esc(c.id)}">Edit</button>
      <button class="ghost carchive" data-id="${esc(c.id)}">Archive</button>
    </td></tr>`).join("");
  tbody.querySelectorAll(".contact-row").forEach((tr) => tr.addEventListener("click", () =>
    tbody.querySelector(`[data-cdetail="${tr.dataset.id}"]`).classList.toggle("hidden")));
  tbody.querySelectorAll(".cedit").forEach((btn) => btn.addEventListener("click", (e) => {
    e.stopPropagation();
    openContactModal(contactsCache.find((x) => x.id === btn.dataset.id));
  }));
  tbody.querySelectorAll(".cstatus").forEach((sel) => {
    sel.addEventListener("click", (e) => e.stopPropagation());
    sel.addEventListener("change", async (e) => {
      try { await updateContact(sel.dataset.id, { outreach_status: e.target.value }); showToast("Updated"); await loadContactsImpl(); }
      catch (err) { showToast("Update failed", true); console.error(err); }
    });
  });
  tbody.querySelectorAll(".carchive").forEach((btn) => btn.addEventListener("click", async (e) => {
    e.stopPropagation();
    try { await updateContact(btn.dataset.id, { archived: true }); showToast("Archived"); await loadContactsImpl(); }
    catch (err) { showToast("Update failed", true); console.error(err); }
  }));
}

async function loadContactsImpl() {
  contactsCache = await listContacts();
  buildContactFilters();
  paintContacts();
}

// Assign the real loader and wire the add button.
loadContacts = loadContactsImpl;
document.getElementById("add-contact-btn").addEventListener("click", () => openContactModal());
