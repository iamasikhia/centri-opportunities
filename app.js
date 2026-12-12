(function () {
  const DATA = Array.isArray(window.OPPORTUNITIES) ? window.OPPORTUNITIES : [];

  const state = {
    search: "",
    category: new Set(),
    stage: new Set(),
    focus: new Set(),
    region: new Set(),
    equity: new Set(), // "Equity-free" | "Takes equity"
    format: new Set(), // "In-person" | "Remote" | "Hybrid"
    statusTab: "all", // all | new | suggested | rolling | dated | closed | toplist | later | applied
    sort: "name",
    topList: loadTopList(), // ids the user has starred; kept per-browser in localStorage
    applied: loadApplied(), // ids the user has applied to; kept per-browser in localStorage
    later: loadIdSet("laterIds"), // ids the user plans to apply to later; kept per-browser
  };

  // An opportunity sits in at most one list: Top list, Apply later or Applied.
  state.applied.forEach((id) => {
    state.topList.delete(id);
    state.later.delete(id);
  });
  state.later.forEach((id) => state.topList.delete(id));
  saveTopList();
  saveIdSet("laterIds", state.later);

  function loadIdSet(key) {
    try {
      return new Set(JSON.parse(localStorage.getItem(key) || "[]"));
    } catch (e) {
      return new Set();
    }
  }

  function saveIdSet(key, set) {
    try {
      localStorage.setItem(key, JSON.stringify(Array.from(set)));
    } catch (e) {
      // Storage can be unavailable (private mode); the list still works for this session.
    }
  }

  function toggleLater(id) {
    if (state.later.has(id)) {
      state.later.delete(id);
    } else {
      state.later.add(id);
      state.topList.delete(id);
      saveTopList();
    }
    saveIdSet("laterIds", state.later);
    renderAll();
  }

  // Entries flagged appliedSeed in data.js start as applied, once per browser,
  // so moving one back out of Applied sticks across reloads.
  function loadApplied() {
    let applied = new Set();
    let seeded = new Set();
    try {
      applied = new Set(JSON.parse(localStorage.getItem("appliedIds") || "[]"));
      seeded = new Set(JSON.parse(localStorage.getItem("appliedSeededIds") || "[]"));
    } catch (e) {
      // Fall through with empty sets.
    }
    DATA.forEach((d) => {
      if (d.appliedSeed && !seeded.has(d.id)) {
        applied.add(d.id);
        seeded.add(d.id);
      }
    });
    try {
      localStorage.setItem("appliedIds", JSON.stringify(Array.from(applied)));
      localStorage.setItem("appliedSeededIds", JSON.stringify(Array.from(seeded)));
    } catch (e) {
      // Storage can be unavailable (private mode); Applied still works for this session.
    }
    return applied;
  }

  function saveApplied() {
    try {
      localStorage.setItem("appliedIds", JSON.stringify(Array.from(state.applied)));
    } catch (e) {
      // Storage can be unavailable (private mode); Applied still works for this session.
    }
  }

  function toggleApplied(id) {
    if (state.applied.has(id)) {
      state.applied.delete(id);
    } else {
      state.applied.add(id);
      state.topList.delete(id);
      state.later.delete(id);
      saveTopList();
      saveIdSet("laterIds", state.later);
    }
    saveApplied();
    renderAll();
  }

  // Entries flagged topListSeed in data.js start on the top list, once per
  // browser, so un-starring one sticks across reloads.
  function loadTopList() {
    let listed = new Set();
    let seeded = new Set();
    try {
      localStorage.removeItem("archivedIds"); // archive feature was retired; show everything again
      listed = new Set(JSON.parse(localStorage.getItem("topListIds") || "[]"));
      seeded = new Set(JSON.parse(localStorage.getItem("topListSeededIds") || "[]"));
    } catch (e) {
      // Fall through with empty sets.
    }
    DATA.forEach((d) => {
      if (d.topListSeed && !seeded.has(d.id)) {
        listed.add(d.id);
        seeded.add(d.id);
      }
    });
    try {
      localStorage.setItem("topListIds", JSON.stringify(Array.from(listed)));
      localStorage.setItem("topListSeededIds", JSON.stringify(Array.from(seeded)));
    } catch (e) {
      // Storage can be unavailable (private mode); the top list still works for this session.
    }
    return listed;
  }

  function saveTopList() {
    try {
      localStorage.setItem("topListIds", JSON.stringify(Array.from(state.topList)));
    } catch (e) {
      // Storage can be unavailable (private mode); the top list still works for this session.
    }
  }

  function toggleTopList(id) {
    if (state.topList.has(id)) {
      state.topList.delete(id);
    } else {
      state.topList.add(id);
      state.later.delete(id);
      saveIdSet("laterIds", state.later);
    }
    saveTopList();
    renderAll();
  }

  // The Top list tab narrows to starred items and the New tab to the latest
  // batch (entries flagged isNew in data.js). Applied items move out of the
  // browsing tabs into the Applied tab.
  function inTabScope(item) {
    if (state.statusTab === "toplist") return state.topList.has(item.id);
    if (state.statusTab === "later") return state.later.has(item.id);
    if (state.statusTab === "applied") return state.applied.has(item.id);
    if (state.applied.has(item.id)) return false;
    if (state.statusTab === "new") return !!item.isNew;
    if (state.statusTab === "suggested") return !!item.suggested;
    return true;
  }

  const els = {
    grid: document.getElementById("cardGrid"),
    empty: document.getElementById("emptyState"),
    emptyClear: document.getElementById("emptyClear"),
    resultCount: document.getElementById("resultCount"),
    stats: document.getElementById("stats"),
    search: document.getElementById("searchInput"),
    sort: document.getElementById("sortSelect"),
    clearFilters: document.getElementById("clearFilters"),
    statusTabs: document.getElementById("statusTabs"),
    overlay: document.getElementById("detailOverlay"),
    overlayCard: document.getElementById("overlayCard"),
    lastRefresh: document.getElementById("lastRefresh"),
    filterCategory: document.getElementById("filterCategory"),
    filterStage: document.getElementById("filterStage"),
    filterFocus: document.getElementById("filterFocus"),
    filterRegion: document.getElementById("filterRegion"),
    filterEquity: document.getElementById("filterEquity"),
    filterFormat: document.getElementById("filterFormat"),
    themeSwitch: document.getElementById("themeSwitch"),
  };

  function initTheme() {
    const saved = localStorage.getItem("theme") || "light";
    document.documentElement.className = saved;
    els.themeSwitch.querySelectorAll(".theme-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.theme === saved);
      btn.addEventListener("click", () => {
        const theme = btn.dataset.theme;
        document.documentElement.className = theme;
        localStorage.setItem("theme", theme);
        els.themeSwitch.querySelectorAll(".theme-btn").forEach((b) => b.classList.toggle("active", b === btn));
      });
    });
  }

  function classifyDeadline(item) {
    const d = (item.applicationDeadline || "").toLowerCase();
    if (!d || d === "unknown") return "unknown";
    if (d.includes("rolling") || d.includes("ongoing") || d.includes("apply anytime")) return "rolling";
    if (/\bclosed\b/.test(d) || d.includes("not currently open") || d.includes("inactive")) return "closed";
    if (d.startsWith("not disclosed")) return "unknown";
    return "dated";
  }

  function equityBucket(item) {
    const e = (item.equity || "").toLowerCase();
    if (e.includes("equity-free") || e.includes("no equity") || /\b0%/.test(e) || e.includes("$0")) return "Equity-free";
    return "Takes equity";
  }

  function formatBucket(item) {
    const f = (item.format || "").toLowerCase();
    if (f.includes("hybrid")) return "Hybrid";
    if (f.includes("remote")) return "Remote";
    if (f.includes("in-person") || f.includes("in person")) return "In-person";
    return "Unknown";
  }

  function uniqueSorted(values) {
    return Array.from(new Set(values.filter(Boolean))).sort();
  }

  function buildFacets() {
    return {
      category: uniqueSorted(DATA.map((d) => d.category)),
      stage: uniqueSorted(DATA.map((d) => d.stage)),
      focus: uniqueSorted(DATA.flatMap((d) => d.focusAreas || [])),
      region: uniqueSorted(DATA.map((d) => d.region)),
      equity: ["Equity-free", "Takes equity"],
      format: uniqueSorted(DATA.map(formatBucket)),
    };
  }

  function renderChipGroup(container, key, values) {
    container.innerHTML = "";
    values.forEach((val) => {
      const count = DATA.filter((d) => inTabScope(d) && matchesSingle(d, key, val)).length;
      const chip = document.createElement("button");
      chip.className = "chip" + (state[key].has(val) ? " active" : "");
      chip.innerHTML = `${escapeHtml(val)} <span class="count">${count}</span>`;
      chip.addEventListener("click", () => {
        if (state[key].has(val)) state[key].delete(val);
        else state[key].add(val);
        renderAll();
      });
      container.appendChild(chip);
    });
  }

  function matchesSingle(item, key, val) {
    switch (key) {
      case "category": return item.category === val;
      case "stage": return item.stage === val;
      case "focus": return (item.focusAreas || []).includes(val);
      case "region": return item.region === val;
      case "equity": return equityBucket(item) === val;
      case "format": return formatBucket(item) === val;
      default: return true;
    }
  }

  function matchesFilters(item) {
    if (!inTabScope(item)) return false;
    for (const key of ["category", "stage", "focus", "region", "equity", "format"]) {
      const set = state[key];
      if (set.size === 0) continue;
      let ok = false;
      for (const val of set) {
        if (matchesSingle(item, key, val)) { ok = true; break; }
      }
      if (!ok) return false;
    }
    if (!["all", "toplist", "new", "suggested", "later", "applied"].includes(state.statusTab) && classifyDeadline(item) !== state.statusTab) return false;
    if (state.search) {
      const hay = [
        item.name, item.description, item.eligibility, item.country, item.region,
        (item.focusAreas || []).join(" "), (item.highlights || []).join(" "),
      ].join(" ").toLowerCase();
      if (!hay.includes(state.search.toLowerCase())) return false;
    }
    return true;
  }

  function fundingScore(item) {
    const s = (item.fundingAmount || "").replace(/,/g, "");
    const m = s.match(/\$?([\d.]+)\s*([MK])?/i);
    if (!m) return 0;
    let n = parseFloat(m[1]);
    if (isNaN(n)) return 0;
    if (m[2] && m[2].toUpperCase() === "M") n *= 1000000;
    else if (m[2] && m[2].toUpperCase() === "K") n *= 1000;
    return n;
  }

  function sortItems(items) {
    const arr = items.slice();
    switch (state.sort) {
      case "suggested":
        arr.sort((a, b) => a.suggested.rank - b.suggested.rank);
        break;
      case "funding":
        arr.sort((a, b) => fundingScore(b) - fundingScore(a));
        break;
      case "deadline": {
        const rank = { dated: 0, rolling: 1, unknown: 2, closed: 3 };
        const dateMs = (item) => {
          const d = extractDeadlineDate(item.applicationDeadline);
          const t = d ? Date.parse(d) : NaN;
          return isNaN(t) ? Infinity : t;
        };
        arr.sort((a, b) => {
          const ra = rank[classifyDeadline(a)], rb = rank[classifyDeadline(b)];
          if (ra !== rb) return ra - rb;
          return dateMs(a) - dateMs(b); // within "dated", soonest deadline first
        });
        break;
      }
      case "category":
        arr.sort((a, b) => (a.category || "").localeCompare(b.category || "") || a.name.localeCompare(b.name));
        break;
      case "recent":
        arr.sort((a, b) => DATA.indexOf(b) - DATA.indexOf(a));
        break;
      default:
        arr.sort((a, b) => a.name.localeCompare(b.name));
    }
    return arr;
  }

  function escapeHtml(str) {
    return String(str ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  const DEADLINE_LABELS = {
    rolling: "Rolling / Ongoing",
    dated: "Has a deadline",
    closed: "Closed / Inactive",
    unknown: "Unknown",
  };
  const DEADLINE_CLASS = {
    rolling: "deadline-rolling",
    dated: "deadline-dated",
    closed: "deadline-closed",
    unknown: "deadline-unknown",
  };

  // Pulls the first "Month Day, Year"-style date out of a free-text deadline
  // note, e.g. "...deadline was June 12, 2026 (3:00 PM ET); interviews..."
  // -> "June 12, 2026". Returns null if no concrete date is present (e.g.
  // "Rolling", "June–July 2026" with no day).
  const MONTH_RE =
    "(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)";
  const DATE_RE = new RegExp(MONTH_RE + "\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+\\d{4}", "i");
  function extractDeadlineDate(text) {
    if (!text) return null;
    const m = text.match(DATE_RE);
    return m ? m[0].replace(/\.(?=\s)/, "") : null;
  }

  const DEADLINE_PREFIX = { dated: "Due ", closed: "Closed ", rolling: "", unknown: "" };

  // Short, single-line status chip for the card face. Prefers a concrete
  // extracted date ("Due Jun 10, 2026") over the raw sentence; falls back to
  // a generic label once neither a date nor a short raw string is available.
  function deadlineChip(item) {
    const cls = classifyDeadline(item);
    const raw = item.applicationDeadline || "Unknown";
    const date = extractDeadlineDate(raw);
    const label = date ? `${DEADLINE_PREFIX[cls]}${date}` : raw.length <= 34 ? raw : DEADLINE_LABELS[cls];
    return `<span class="deadline-badge ${DEADLINE_CLASS[cls]}">${escapeHtml(label)}</span>`;
  }

  // Status chip + full free-text explanation, used in the detail overlay
  // where paragraph-length deadline notes have room to breathe.
  function deadlineDetail(item) {
    const cls = classifyDeadline(item);
    const raw = item.applicationDeadline || "Unknown";
    return `
      <span class="deadline-badge ${DEADLINE_CLASS[cls]}">${escapeHtml(DEADLINE_LABELS[cls])}</span>
      <p class="deadline-detail-text">${escapeHtml(raw)}</p>
    `;
  }

  const STAR_ICON =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';

  function topListButton(item, withLabel) {
    if (state.applied.has(item.id)) return ""; // applied items can't be starred
    const listed = state.topList.has(item.id);
    const label = listed ? "Remove from top list" : "Add to top list";
    return `<button class="toplist-btn${listed ? " active" : ""}${withLabel ? " with-label" : ""}" data-toplist-id="${escapeHtml(item.id)}" title="${label}" aria-pressed="${listed}" aria-label="${label}: ${escapeHtml(item.name)}">${STAR_ICON}${withLabel ? `<span>${listed ? "On top list" : "Add to top list"}</span>` : ""}</button>`;
  }

  const CLOCK_ICON =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>';

  function laterButton(item, withLabel) {
    if (state.applied.has(item.id)) return ""; // already applied
    const later = state.later.has(item.id);
    const label = later ? "Remove from Apply later" : "Apply later";
    return `<button class="toplist-btn later-btn${later ? " active" : ""}${withLabel ? " with-label" : ""}" data-later-id="${escapeHtml(item.id)}" title="${label}" aria-pressed="${later}" aria-label="${label}: ${escapeHtml(item.name)}">${CLOCK_ICON}${withLabel ? `<span>${later ? "Saved for later" : "Apply later"}</span>` : ""}</button>`;
  }

  const CHECK_ICON =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

  function appliedButton(item, withLabel) {
    const applied = state.applied.has(item.id);
    const label = applied ? "Move back out of Applied" : "Mark as applied";
    return `<button class="toplist-btn applied-btn${applied ? " active" : ""}${withLabel ? " with-label" : ""}" data-applied-id="${escapeHtml(item.id)}" title="${label}" aria-pressed="${applied}" aria-label="${label}: ${escapeHtml(item.name)}">${CHECK_ICON}${withLabel ? `<span>${applied ? "Applied" : "Mark as applied"}</span>` : ""}</button>`;
  }

  // Suggested top list entries carry { rank, why, note } in data.js.
  function suggestionBlock(item) {
    const { why, note } = item.suggested;
    return `
      <div class="suggestion">
        <div class="term-label">Why it fits Centri</div>
        <p>${escapeHtml(why)}</p>
        ${note ? `<p class="suggestion-note"><b>Keep in mind:</b> ${escapeHtml(note)}</p>` : ""}
      </div>`;
  }

  function cardTemplate(item) {
    const suggestedView = state.statusTab === "suggested";
    const tags = (item.focusAreas || []).map((f) => `<span class="tag">${escapeHtml(f)}</span>`).join("");
    return `
      <article class="card" data-id="${escapeHtml(item.id)}">
        <div class="card-top">
          <div class="card-title">${suggestedView ? `<span class="suggestion-rank">${item.suggested.rank}</span>` : ""}${escapeHtml(item.name)}</div>
          <div class="card-cat">${escapeHtml(item.category || "")}</div>
        </div>
        <div class="card-meta">
          <span class="meta-pill">${escapeHtml(item.region || "")}${item.country ? " · " + escapeHtml(item.country) : ""}</span>
          <span class="meta-pill">${escapeHtml(item.stage || "")}</span>
          <span class="meta-pill">${escapeHtml(formatBucket(item))}</span>
        </div>
        ${suggestedView ? suggestionBlock(item) : `<p class="card-desc">${escapeHtml(item.description || "")}</p>`}
        <div class="card-terms">
          <div><div class="term-label">Funding</div><div class="term-value">${escapeHtml(item.fundingAmount || "Unknown")}</div></div>
          <div><div class="term-label">Cost</div><div class="term-value">${escapeHtml(item.equity || "Unknown")}</div></div>
          <div><div class="term-label">Length</div><div class="term-value">${escapeHtml(item.programLength || "Unknown")}</div></div>
          <div><div class="term-label">Window</div><div class="term-value">${escapeHtml(item.applicationWindow || "Unknown")}</div></div>
        </div>
        <div class="card-tags">${tags}</div>
        <div class="card-footer">
          ${deadlineChip(item)}
          <div class="card-actions">
            ${topListButton(item, false)}
            ${laterButton(item, false)}
            ${appliedButton(item, false)}
            <a class="apply-btn" href="${escapeHtml(item.applyLink || item.website || "#")}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">Apply →</a>
          </div>
        </div>
      </article>
    `;
  }

  function overlayTemplate(item) {
    const highlights = (item.highlights || []).map((h) => `<li>${escapeHtml(h)}</li>`).join("") || "<li>Not available</li>";
    const alumni = (item.notableAlumni || []).length ? item.notableAlumni.join(", ") : "Not publicly listed";
    const tags = (item.focusAreas || []).map((f) => `<span class="tag">${escapeHtml(f)}</span>`).join("");
    return `
      <button class="overlay-close" id="overlayCloseBtn">✕</button>
      <h2>${escapeHtml(item.name)}</h2>
      <div class="overlay-sub">${escapeHtml(item.category || "")} · ${escapeHtml(item.region || "")}${item.country ? " · " + escapeHtml(item.country) : ""} · ${escapeHtml(item.stage || "")}</div>
      <div class="card-tags" style="margin-bottom:14px;">${tags}</div>

      ${item.suggested ? `<div class="overlay-section">${suggestionBlock(item)}</div>` : ""}
      <div class="overlay-section">
        <h4>Overview</h4>
        <p>${escapeHtml(item.description || "No description available.")}</p>
      </div>

      <div class="overlay-section overlay-grid">
        <div><h4>Funding</h4><p>${escapeHtml(item.fundingAmount || "Unknown")}</p></div>
        <div><h4>Cost to apply</h4><p>${escapeHtml(item.equity || "Unknown")}</p></div>
        <div><h4>Program length</h4><p>${escapeHtml(item.programLength || "Unknown")}</p></div>
        <div><h4>Format</h4><p>${escapeHtml(item.format || "Unknown")}</p></div>
        <div><h4>Application window</h4><p>${escapeHtml(item.applicationWindow || "Unknown")}</p></div>
        <div class="overlay-deadline"><h4>Deadline status</h4>${deadlineDetail(item)}</div>
      </div>

      <div class="overlay-section">
        <h4>Eligibility</h4>
        <p>${escapeHtml(item.eligibility || "Not specified.")}</p>
      </div>

      <div class="overlay-section">
        <h4>Highlights</h4>
        <ul>${highlights}</ul>
      </div>

      <div class="overlay-section">
        <h4>Notable alumni / portfolio</h4>
        <p>${escapeHtml(alumni)}</p>
      </div>

      <div class="overlay-section">
        <h4>Last verified</h4>
        <p>${escapeHtml(item.lastVerified || "Unknown")}</p>
      </div>

      <div class="overlay-links">
        <a class="apply-btn" href="${escapeHtml(item.applyLink || item.website || "#")}" target="_blank" rel="noopener noreferrer">Apply now →</a>
        <a class="secondary" href="${escapeHtml(item.website || "#")}" target="_blank" rel="noopener noreferrer">Visit website</a>
        <div class="overlay-lists">
          ${topListButton(item, true)}
          ${laterButton(item, true)}
          ${appliedButton(item, true)}
        </div>
      </div>
    `;
  }

  function openDetail(id) {
    const item = DATA.find((d) => d.id === id);
    if (!item) return;
    els.overlayCard.innerHTML = overlayTemplate(item);
    els.overlay.hidden = false;
    document.getElementById("overlayCloseBtn").addEventListener("click", closeDetail);
    const laterBtn = els.overlayCard.querySelector(".later-btn");
    if (laterBtn) {
      laterBtn.addEventListener("click", () => {
        toggleLater(id);
        openDetail(id);
      });
    }
    const starBtn = els.overlayCard.querySelector(".toplist-btn:not(.applied-btn):not(.later-btn)");
    if (starBtn) {
      starBtn.addEventListener("click", () => {
        toggleTopList(id);
        openDetail(id); // re-render so the button reflects the new state
      });
    }
    els.overlayCard.querySelector(".applied-btn").addEventListener("click", () => {
      toggleApplied(id);
      openDetail(id);
    });
  }

  function closeDetail() {
    els.overlay.hidden = true;
    els.overlayCard.innerHTML = "";
  }

  els.overlay.addEventListener("click", (e) => {
    if (e.target === els.overlay) closeDetail();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeDetail();
  });

  // The suggested tab opens in its own ranked order; leaving it restores the
  // sort that was in use before. Its sort option only exists on that tab.
  let previousSort = state.sort;
  function setStatusTab(key) {
    if (key === state.statusTab) return;
    if (key === "suggested") {
      previousSort = state.sort;
      state.sort = "suggested";
      els.sort.add(new Option("Suggested order", "suggested"), 0);
    } else if (state.statusTab === "suggested") {
      if (state.sort === "suggested") state.sort = previousSort;
      els.sort.querySelector('option[value="suggested"]').remove();
    }
    els.sort.value = state.sort;
    state.statusTab = key;
  }

  function renderStatusTabs() {
    const newCount = DATA.filter((d) => d.isNew).length;
    const suggestedCount = DATA.filter((d) => d.suggested && !state.applied.has(d.id)).length;
    const tabs = [
      { key: "all", label: "All" },
      ...(newCount ? [{ key: "new", label: "New", count: newCount }] : []),
      { key: "suggested", label: "Suggested top list", count: suggestedCount },
      { key: "rolling", label: "Rolling / Ongoing" },
      { key: "dated", label: "Has a deadline" },
      { key: "closed", label: "Closed / Inactive" },
      { key: "toplist", label: "Top list", count: state.topList.size },
      { key: "later", label: "Apply later", count: state.later.size },
      { key: "applied", label: "Applied", count: state.applied.size },
    ];
    els.statusTabs.innerHTML = "";
    tabs.forEach((t) => {
      const btn = document.createElement("button");
      btn.className = "status-tab" + (state.statusTab === t.key ? " active" : "");
      btn.innerHTML = escapeHtml(t.label) + (t.count ? ` <span class="tab-count">${t.count}</span>` : "");
      btn.addEventListener("click", () => {
        setStatusTab(t.key);
        renderAll();
      });
      els.statusTabs.appendChild(btn);
    });
  }

  function renderStats() {
    const cats = uniqueSorted(DATA.map((d) => d.category)).length;
    const regions = uniqueSorted(DATA.map((d) => d.region)).length;
    els.stats.innerHTML = `
      <span><b>${DATA.length}</b> opportunities</span>
      <span><b>${cats}</b> categories</span>
      <span><b>${regions}</b> regions</span>
    `;
  }

  function renderGrid() {
    const filtered = DATA.filter(matchesFilters);
    const sorted = sortItems(filtered);
    els.resultCount.innerHTML = `Showing <b>${sorted.length}</b> of <b>${DATA.length}</b> opportunities`;
    els.grid.innerHTML = sorted.map(cardTemplate).join("");
    els.empty.hidden = sorted.length !== 0;
    els.empty.querySelector("p").textContent =
      state.statusTab === "toplist" && state.topList.size === 0
        ? "Your top list is empty. Tap the star on any opportunity to add it here."
        : state.statusTab === "later" && state.later.size === 0
          ? "Nothing saved for later. Tap the clock on any opportunity you plan to apply to later."
        : state.statusTab === "applied" && state.applied.size === 0
          ? "Nothing here yet. Tap the check mark on any opportunity once you've applied."
          : "No opportunities match your filters.";
    els.grid.querySelectorAll(".card").forEach((card, i) => {
      card.style.animationDelay = `${(i % 8) * 80}ms`;
      card.addEventListener("click", () => openDetail(card.dataset.id));
    });
    els.grid.querySelectorAll(".toplist-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (btn.dataset.appliedId) toggleApplied(btn.dataset.appliedId);
        else if (btn.dataset.laterId) toggleLater(btn.dataset.laterId);
        else toggleTopList(btn.dataset.toplistId);
      });
    });
  }

  function renderFacets() {
    const facets = buildFacets();
    renderChipGroup(els.filterCategory, "category", facets.category);
    renderChipGroup(els.filterStage, "stage", facets.stage);
    renderChipGroup(els.filterFocus, "focus", facets.focus);
    renderChipGroup(els.filterRegion, "region", facets.region);
    renderChipGroup(els.filterEquity, "equity", facets.equity);
    renderChipGroup(els.filterFormat, "format", facets.format);
  }

  function renderAll() {
    renderStatusTabs();
    renderFacets();
    renderGrid();
  }

  function clearAllFilters() {
    ["category", "stage", "focus", "region", "equity", "format"].forEach((k) => state[k].clear());
    setStatusTab("all");
    state.search = "";
    els.search.value = "";
    renderAll();
  }

  els.search.addEventListener("input", (e) => {
    state.search = e.target.value;
    renderGrid();
  });
  els.sort.addEventListener("change", (e) => {
    state.sort = e.target.value;
    renderGrid();
  });
  els.clearFilters.addEventListener("click", clearAllFilters);
  els.emptyClear.addEventListener("click", clearAllFilters);

  initTheme();
  renderStats();
  renderAll();

  const dates = DATA.map((d) => d.lastVerified).filter(Boolean).sort();
  els.lastRefresh.textContent = dates.length ? dates[dates.length - 1] : "N/A";
})();
