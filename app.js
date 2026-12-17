const STATUS = {
    todo: "To do",
    in_progress: "In progress",
    client_review: "Client review",
    blocked: "Blocked",
    done: "Done",
};
const PRIORITY_ORDER = { urgent: 0, high: 1, normal: 2, low: 3 };
const PAGE_SIZE = 15;

const $ = (id) => document.getElementById(id);
const escapeHtml = (text) =>
    String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

let today = "";
let allItems = [];
let people = {};
let card = ""; // which count card is selected
const openGroups = { attention: true, today: true, next: true, later: false, done: false };
const expanded = new Set(); // groups where "Show all" was clicked

// Whole days from today to the due date (negative means late)
const daysUntil = (due) => Math.round((Date.parse(due) - Date.parse(today)) / 86400000);
const formatDate = (iso) =>
    new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

const isOpen = (i) => i.status !== "done";
const isLate = (i) => isOpen(i) && i.due < today;

const CARDS = [
    { key: "late", label: "Late", test: isLate },
    { key: "blocked", label: "Blocked", test: (i) => i.status === "blocked" },
    { key: "today", label: "Due today", test: (i) => isOpen(i) && i.due === today },
    { key: "review", label: "Client review", test: (i) => i.status === "client_review" },
];

const GROUPS = [
    { key: "attention", label: "Needs attention: late or blocked", test: (i) => isLate(i) || i.status === "blocked" },
    { key: "today", label: "Due today", test: (i) => isOpen(i) && daysUntil(i.due) === 0 },
    { key: "next", label: "Next 3 days", test: (i) => isOpen(i) && daysUntil(i.due) <= 3 },
    { key: "later", label: "Later", test: isOpen },
    { key: "done", label: "Done", test: () => true },
];

function compare(a, b) {
    const late = isLate(b) - isLate(a);
    const due = a.due.localeCompare(b.due);
    const priority = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    return late || ($("sort").value === "priority" ? priority || due : due || priority);
}

function dueText(item) {
    const days = daysUntil(item.due);
    if (isLate(item)) return `${-days} day${days === -1 ? "" : "s"} late`;
    if (isOpen(item) && days === 0) return "Today";
    return formatDate(item.due);
}

function renderRow(item) {
    const late = isLate(item);
    const blocked = item.status === "blocked";
    const owners = item.owners.map((o) => people[o]?.name.split(" ")[0] ?? o).join(", ");
    return `
    <li class="row ${blocked ? "is-blocked" : ""} ${late ? "is-late" : ""}">
      <div class="main-cell">
        <span class="title">${escapeHtml(item.title)}</span>
        <span class="meta">${[item.client, item.brand, item.type, item.id].map(escapeHtml).join(" · ")}</span>
      </div>
      <span class="owners">${escapeHtml(owners || "No owner")}</span>
      <span class="badge ${blocked ? "blocked" : "plain"}">${STATUS[item.status]}</span>
      <span class="priority ${item.priority}">${escapeHtml(item.priority)}</span>
      <span class="due ${late ? "badge late" : ""}" title="Due ${formatDate(item.due)}">${dueText(item)}</span>
    </li>`;
}

function render() {
    const query = $("search").value.trim().toLowerCase();
    const client = $("client").value;
    const owner = $("owner").value;
    const status = $("status").value;

    // Search, client and owner change both the counts and the list
    const scoped = allItems.filter(
        (i) =>
            (!query || `${i.title} ${i.id}`.toLowerCase().includes(query)) &&
            (!client || i.client === client) &&
            (!owner || i.owners.includes(owner))
    );

    $("cards").innerHTML = CARDS.map(
        (c) => `
    <button type="button" class="card ${c.key}" data-card="${c.key}" aria-pressed="${card === c.key}">
      <strong>${scoped.filter(c.test).length}</strong>${c.label}
    </button>`
    ).join("");

    const selected = CARDS.find((c) => c.key === card);
    let remaining = scoped.filter((i) => (!status || i.status === status) && (!selected || selected.test(i)));
    const filtering = query || client || owner || status || card;

    if (!remaining.length) {
        $("list").innerHTML = `<p class="empty">${allItems.length ? "No work matches these filters." : "No work yet. New jobs will appear here."
            }</p>`;
    } else {
        $("list").innerHTML = GROUPS.map((group) => {
            const items = remaining.filter(group.test).sort(compare);
            remaining = remaining.filter((i) => !group.test(i)); // each job appears only once
            if (!items.length) return "";
            const shown = expanded.has(group.key) ? items : items.slice(0, PAGE_SIZE);
            const open = filtering || openGroups[group.key];
            return `
        <details class="group" data-group="${group.key}" ${open ? "open" : ""}>
          <summary>${group.label} (${items.length})</summary>
          <ul>${shown.map(renderRow).join("")}</ul>
          ${shown.length < items.length
                    ? `<button type="button" class="button more" data-more="${group.key}">Show all ${items.length}</button>`
                    : ""
                }
        </details>`;
        }).join("");
    }

    document.querySelectorAll("[data-client]").forEach((link) => {
        link.classList.toggle("is-active", link.dataset.client === client);
    });
}

function fillSelect(id, allLabel, options) {
    $(id).innerHTML =
        `<option value="">${allLabel}</option>` +
        options.map(([value, label]) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`).join("");
}

function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
}

function setUpEvents() {
    ["search", "client", "owner", "status", "sort"].forEach((id) => $(id).addEventListener("input", render));

    $("cards").addEventListener("click", (event) => {
        const button = event.target.closest("[data-card]");
        if (!button) return;
        card = card === button.dataset.card ? "" : button.dataset.card;
        render();
        document.querySelector(`[data-card="${button.dataset.card}"]`).focus();
    });

    $("list").addEventListener("click", (event) => {
        const more = event.target.closest("[data-more]");
        if (more) {
            expanded.add(more.dataset.more);
            render();
        }
        // Remember which groups the user opened or closed
        const summary = event.target.closest("summary");
        if (summary) openGroups[summary.parentElement.dataset.group] = !summary.parentElement.open;
    });

    $("client-links").addEventListener("click", (event) => {
        const link = event.target.closest("[data-client]");
        if (!link) return;
        $("client").value = link.dataset.client;
        render();
    });

    $("clear").addEventListener("click", () => {
        ["search", "client", "owner", "status"].forEach((id) => ($(id).value = ""));
        card = "";
        render();
    });

    $("menu-button").addEventListener("click", () => {
        const open = $("menu").classList.toggle("is-open");
        $("menu-button").setAttribute("aria-expanded", open);
    });

    $("theme-button").addEventListener("click", () => {
        const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        setTheme(next);
        localStorage.setItem("theme", next);
    });

    $("state").addEventListener("change", () => {
        location.search = `?state=${$("state").value}`;
    });
}

async function loadJson(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`Could not load ${path}`);
    return response.json();
}

async function main() {
    setTheme(localStorage.getItem("theme") ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
    setUpEvents();

    const [work, directory] = await Promise.all([
        loadJson("data/work-items.json"),
        loadJson("data/people-and-clients.json"),
    ]);

    today = work.today;
    allItems = work.items;

    // Test states, built from the real data: ?state=empty or ?state=overloaded
    const state = new URLSearchParams(location.search).get("state") ?? "normal";
    if (state === "empty") allItems = [];
    if (state === "overloaded") {
        allItems = [1, 2, 3, 4, 5].flatMap((copy) =>
            work.items.map((i) => ({ ...i, id: copy === 1 ? i.id : `${i.id}-${copy}` }))
        );
    }
    $("state").value = state;

    people = Object.fromEntries(directory.people.map((p) => [p.initials, p]));
    const clients = directory.clients.map((c) => c.name);

    const date = new Date(today).toLocaleDateString("en-GB", {
        weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
    });
    $("subtitle").textContent = `${date} · ${allItems.length} items across ${clients.length} clients`;

    $("client-links").innerHTML = clients
        .map((c) => `<button type="button" class="nav-link" data-client="${escapeHtml(c)}">${escapeHtml(c)}</button>`)
        .join("");
    fillSelect("client", "All clients", clients.map((c) => [c, c]));
    fillSelect("owner", "All owners", directory.people.map((p) => [p.initials, p.name]));
    fillSelect("status", "All statuses", Object.entries(STATUS));

    render();
}

main().catch((error) => {
    console.error(error);
    $("subtitle").textContent = "";
    $("list").innerHTML = `<p class="empty">The data could not be loaded. Run the site through a local server and reload.</p>`;
});
