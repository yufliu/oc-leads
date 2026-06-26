import { TEAM } from "./config.js";
import { initLeads } from "./leads.js";
import { initPeople } from "./people.js";

const NAME_KEY = "oc_leads_name";
let currentName = localStorage.getItem(NAME_KEY) || "";

export function getCurrentName() { return currentName; }

function renderName() {
  document.getElementById("current-name").textContent =
    currentName ? `You: ${currentName}` : "";
}

function openNamePrompt() {
  const modal = document.getElementById("name-modal");
  const opts = document.getElementById("name-options");
  opts.innerHTML = "";
  TEAM.forEach((n) => {
    const b = document.createElement("button");
    b.className = "ghost";
    b.textContent = n;
    b.addEventListener("click", () => saveName(n));
    opts.appendChild(b);
  });
  modal.classList.remove("hidden");
}

function saveName(name) {
  const n = (name || document.getElementById("name-input").value || "").trim();
  if (!n) return;
  currentName = n;
  localStorage.setItem(NAME_KEY, n);
  document.getElementById("name-modal").classList.add("hidden");
  renderName();
}

function setupNav() {
  const showLeads = () => switchView("leads");
  const showPeople = () => switchView("people");
  document.getElementById("nav-leads").addEventListener("click", showLeads);
  document.getElementById("nav-people").addEventListener("click", showPeople);
}

export function switchView(which) {
  const leads = which === "leads";
  document.getElementById("view-leads").classList.toggle("hidden", !leads);
  document.getElementById("view-people").classList.toggle("hidden", leads);
  document.getElementById("nav-leads").classList.toggle("active", leads);
  document.getElementById("nav-people").classList.toggle("active", !leads);
}

document.getElementById("name-save").addEventListener("click", () => saveName());
setupNav();
renderName();
if (!currentName) openNamePrompt();
initLeads();
initPeople();

window.addEventListener("unhandledrejection", (e) => {
  const t = document.getElementById("toast");
  if (!t) return;
  t.textContent = "Something went wrong — check your connection.";
  t.classList.add("err"); t.classList.remove("hidden");
  setTimeout(() => t.classList.add("hidden"), 3000);
  console.error(e.reason);
});
