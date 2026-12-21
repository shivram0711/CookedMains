// Cooked Mains — Owner & Founder Command Center Client
// Complete telemetry, aspirant tracking, evaluation inspector, feedback inbox, and payment approvals.

let adminToken = localStorage.getItem("mainsmentor_admin_token");
let autoRefreshEnabled = true;
let autoRefreshInterval = null;
let activeAdminTab = "live";
let cachedSessions = [];
let cachedAspirants = [];
let cachedFeedbacks = [];
let feedbackFilterStatus = "all";
let activeCreditCadetEmail = null;

function showAdminToast(message, type = "info") {
  const container = document.getElementById("adminToastContainer");
  if (!container) return;
  const colors = {
    success: "bg-emerald-950/95 border-emerald-500/40 text-emerald-200",
    error: "bg-rose-950/95 border-rose-500/40 text-rose-200",
    info: "bg-slate-900/95 border-amber-500/40 text-slate-100"
  };
  const toast = document.createElement("div");
  toast.className = `pointer-events-auto px-4 py-2.5 rounded-xl border text-xs font-semibold shadow-2xl backdrop-blur-md transition-opacity duration-300 max-w-sm ${colors[type] || colors.info}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

function handleUnauthorizedAdminSession() {
  localStorage.removeItem("mainsmentor_admin_token");
  adminToken = null;
  if (autoRefreshInterval) {
    clearInterval(autoRefreshInterval);
    autoRefreshInterval = null;
  }
  const modal = document.getElementById("adminLoginModal");
  const errEl = document.getElementById("loginError");
  if (errEl) {
    errEl.textContent = "Session expired or invalid. Please unlock Command Center again.";
    errEl.classList.remove("hidden");
  }
  if (modal) modal.classList.remove("hidden");
}

async function adminFetch(url, options = {}) {
  const mergedHeaders = { ...getAdminAuthHeaders(), ...(options.headers || {}) };
  const res = await fetch(url, { ...options, headers: mergedHeaders });
  if (res.status === 401) {
    handleUnauthorizedAdminSession();
  }
  return res;
}

function getAdminAuthHeaders() {
  const token = adminToken || localStorage.getItem("mainsmentor_admin_token") || "";
  const headers = {
    "Content-Type": "application/json"
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
    headers["X-Admin-Token"] = token;
  }
  return headers;
}

function safeCreateIcons() {
  try {
    if (typeof lucide !== "undefined" && lucide && typeof lucide.createIcons === "function") {
      lucide.createIcons();
    }
  } catch (err) {
    console.warn("Lucide notice:", err);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  safeCreateIcons();
  checkAdminAuth();
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      const qs = document.getElementById("globalQuickSearch");
      if (qs) qs.focus();
    }
  });
});

function toggleMobileSidebar(open) {
  const sb = document.getElementById("adminSidebar");
  const bd = document.getElementById("sidebarBackdrop");
  if (!sb) return;
  if (open) {
    sb.classList.remove("-translate-x-full");
    if (bd) bd.classList.remove("hidden");
  } else {
    sb.classList.add("-translate-x-full");
    if (bd) bd.classList.add("hidden");
  }
}

function handleGlobalQuickSearch(e) {
  if (e.key !== "Enter") return;
  const q = (e.target.value || "").trim();
  if (!q) return;
  switchTab("aspirants");
  const inp = document.getElementById("aspirantSearchInput");
  if (inp) {
    inp.value = q;
    loadAspirants();
  }
}

function checkAdminAuth() {
  const modal = document.getElementById("adminLoginModal");
  if (!adminToken) {
    if (modal) modal.classList.remove("hidden");
  } else {
    if (modal) modal.classList.add("hidden");
    loadAllAdminData();
    startAutoRefresh();
  }
}

function startAutoRefresh() {
  if (autoRefreshInterval) clearInterval(autoRefreshInterval);
  autoRefreshInterval = setInterval(() => {
    if (adminToken && autoRefreshEnabled) {
      loadAdminStats();
      if (activeAdminTab === "live") {
        loadAdminActivity();
        loadAdminSessions();
      } else if (activeAdminTab === "aspirants") {
        loadAspirants();
      }
    }
  }, 14400000);
}

function toggleAutoRefresh() {
  autoRefreshEnabled = !autoRefreshEnabled;
  const label = document.getElementById("autoRefreshLabel");
  const dot = document.getElementById("autoRefreshDot");
  if (label) label.textContent = autoRefreshEnabled ? "Live Sync: ON (4h)" : "Live Sync: PAUSED";
  if (dot) {
    dot.className = autoRefreshEnabled
      ? "w-2 h-2 rounded-full bg-emerald-400 animate-pulse"
      : "w-2 h-2 rounded-full bg-slate-500";
  }
}

async function handleAdminLogin(e) {
  if (e) e.preventDefault();
  const pinInput = document.getElementById("adminPinInput");
  const errEl = document.getElementById("loginError");
  const pin = (pinInput.value || "").trim();

  errEl.classList.add("hidden");

  try {
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin })
    });

    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.detail || "Authentication failed");
    }

    const data = await res.json();
    adminToken = data.token;
    localStorage.setItem("mainsmentor_admin_token", adminToken);
    document.getElementById("adminLoginModal").classList.add("hidden");
    loadAllAdminData();
    startAutoRefresh();
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove("hidden");
  }
}

async function adminLogout() {
  try {
    await fetch("/api/admin/logout", { method: "POST" });
  } catch (e) {}
  localStorage.removeItem("mainsmentor_admin_token");
  adminToken = null;
  location.reload();
}

function switchTab(tabId) {
  activeAdminTab = tabId;
  const titles = {
    live: "Overview & Live Radar",
    aspirants: "Aspirants & Credit Ledger",
    evaluations: "Answer Copies Inspector",
    feedback: "Feedback & Bug Reports",
    orders: "UPI Orders & Plan Upgrades",
    settings: "Infra, AI Health & Security"
  };
  const titleEl = document.getElementById("activeSectionTitle");
  if (titleEl) titleEl.textContent = titles[tabId] || "Command Center";
  toggleMobileSidebar(false);

  const tabs = ["live", "aspirants", "evaluations", "feedback", "orders", "settings"];
  tabs.forEach(t => {
    const content = document.getElementById(`tabContent_${t}`);
    const btn = document.getElementById(`tabBtn_${t}`);
    if (t === tabId) {
      if (content) content.classList.remove("hidden");
      if (btn) {
        btn.className = "tab-btn w-full px-3 py-2.5 rounded-xl text-xs font-bold transition flex items-center justify-between bg-amber-500/15 text-amber-300 border border-amber-500/30 cursor-pointer";
      }
    } else {
      if (content) content.classList.add("hidden");
      if (btn) {
        btn.className = "tab-btn w-full px-3 py-2.5 rounded-xl text-xs font-semibold transition flex items-center justify-between text-slate-400 hover:text-white hover:bg-slate-800/60 cursor-pointer";
      }
    }
  });

  if (tabId === "live") {
    loadAdminActivity();
    loadAdminSessions();
    renderOverviewCharts();
  } else if (tabId === "aspirants") {
    loadAspirants();
  } else if (tabId === "evaluations") {
    loadAdminEvaluations();
  } else if (tabId === "feedback") {
    loadAdminFeedbacks();
  } else if (tabId === "orders") {
    loadAdminTransactions();
  } else if (tabId === "settings") {
    loadAdminSettings();
  }
  safeCreateIcons();
}

async function clearDummyDataAdmin() {
  if (!confirm("Are you sure you want to permanently clear all dummy, demo, and autofilled test accounts? Real student accounts and genuine evaluation copies will NEVER be deleted.")) return;
  try {
    const res = await adminFetch("/api/admin/clear-dummy-data", { method: "POST" });
    if (res.ok) {
      showAdminToast("All dummy and test accounts have been permanently purged.", "success");
      await loadAllAdminData(true);
    } else {
      throw new Error("Server responded with error");
    }
  } catch (err) {
    showAdminToast("Purge notice: " + err.message, "error");
  }
}

async function loadAllAdminData(force = false) {
  if (force) {
    try {
      await adminFetch("/api/admin/sync", { method: "POST" });
    } catch (e) {
      console.warn("Manual sync error:", e);
    }
  }
  const tasks = [loadAdminStats(force)];
  if (activeAdminTab === "live") {
    tasks.push(loadAdminActivity(), loadAdminSessions(), renderOverviewCharts());
  } else if (activeAdminTab === "aspirants") {
    tasks.push(loadAspirants());
  } else if (activeAdminTab === "evaluations") {
    tasks.push(loadAdminEvaluations());
  } else if (activeAdminTab === "feedback") {
    tasks.push(loadAdminFeedbacks());
  } else if (activeAdminTab === "orders") {
    tasks.push(loadAdminTransactions());
  } else if (activeAdminTab === "settings") {
    tasks.push(loadAdminSettings());
  }
  await Promise.all(tasks);
  safeCreateIcons();
}

async function forceSyncCloud() {
  const btn = document.getElementById("btnForceSyncCloud");
  if (btn) btn.innerHTML = "<span>Syncing...</span>";
  try {
    const res = await adminFetch("/api/admin/sync", { method: "POST" });
    if (!res.ok) throw new Error("Sync failed (" + res.status + ")");
    await res.json();
    showAdminToast("Supabase Cloud Sync completed successfully!", "success");
    loadAllAdminData();
  } catch (err) {
    showAdminToast("Sync error: " + err.message, "error");
  } finally {
    if (btn) btn.innerHTML = "<span>Sync Now</span>";
  }
}

async function pushLocalToCloud() {
  const btn = document.getElementById("btnPushToCloud");
  if (btn) btn.innerHTML = "<span>Uploading...</span>";
  try {
    const res = await adminFetch("/api/admin/push-to-supabase", { method: "POST" });
    const data = await res.json();
    if (data.status === "success") {
      showAdminToast(data.message || `Synced ${data.pushed_users} users and ${data.pushed_evaluations} evaluations to Supabase!`, "success");
    } else {
      showAdminToast("Notice: " + (data.message || data.error || JSON.stringify(data)), "error");
    }
  } catch (err) {
    showAdminToast("Push error: " + err.message, "error");
  } finally {
    if (btn) btn.innerHTML = "<span>Upload to Cloud</span>";
  }
}

async function runSupabaseDiag() {
  const btn = document.getElementById("btnSupabaseDiag");
  const resultDiv = document.getElementById("supaDiagResult");
  if (btn) btn.innerHTML = "<span>Checking...</span>";
  if (resultDiv) {
    resultDiv.classList.remove("hidden");
    resultDiv.innerHTML = '<span class="text-slate-400">Pinging Supabase PostgREST & Storage APIs...</span>';
  }
  try {
    const res = await fetch("/api/admin/supabase-diag", {
      method: "POST",
      headers: getAdminAuthHeaders(),
      cache: "no-store"
    });
    const data = await res.json();
    if (!resultDiv) return;

    if (data.error) {
      resultDiv.innerHTML = `
        <div class="text-rose-400 font-bold">❌ Supabase Diagnostic Error</div>
        <div class="text-slate-400">Type: ${data.error_type || "Unknown"}</div>
        <div class="text-slate-300 break-all">${data.error}</div>
        <div class="text-amber-400 mt-1">Circuit Breaker: ${data.circuit_broken ? `Active (${data.circuit_cooldown_remaining_sec}s remaining)` : "Standby (Ready)"}</div>
      `;
    } else {
      const readOk = data.read_check && data.read_check.status === "ok";
      const storageOk = data.storage_check && data.storage_check.status === "ok";
      resultDiv.innerHTML = `
        <div class="text-emerald-400 font-bold">✅ Supabase Health Verified</div>
        <div class="text-slate-300">⚡ PostgREST Read: <span class="${readOk ? 'text-emerald-400' : 'text-rose-400'}">${readOk ? 'Healthy (' + data.read_check.count + ' copies sampled)' : 'Failed'}</span></div>
        <div class="text-slate-300">📦 Cloud Storage: <span class="${storageOk ? 'text-emerald-400' : 'text-rose-400'}">${storageOk ? 'Accessible (Buckets: ' + ((data.storage_check.buckets || []).join(', ') || 'none') + ')' : (data.storage_check?.message || 'Unavailable')}</span></div>
        <div class="text-slate-400">🛡️ Circuit Breaker: <span class="text-emerald-300">${data.circuit_broken ? 'Active (' + data.circuit_cooldown_remaining_sec + 's cooldown)' : 'Nominal / Armed'}</span></div>
        <div class="text-sky-400 text-[10px]">Zero base64 egress filter is active. Cloud payload stays &lt;10KB.</div>
      `;
    }
  } catch (err) {
    if (resultDiv) {
      resultDiv.innerHTML = `<div class="text-rose-400 font-bold">❌ Connection Error: ${err.message}</div>`;
    }
  } finally {
    if (btn) btn.innerHTML = "<span>Run Diagnostic</span>";
  }
}

// -------------------------------------------------------------
// TAB 1: LIVE RADAR & OVERVIEW STATS
// -------------------------------------------------------------
async function loadAdminStats(forceSync = false) {
  try {
    const res = await adminFetch("/api/admin/stats" + (forceSync ? "?sync=1" : ""), { cache: "no-store" });
    if (!res.ok) return;
    const stats = await res.json();

    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setTxt("statOnlineNow", stats.online_now_count ?? 0);
    setTxt("statActiveTodaySub", `${stats.active_today_count ?? 0} active today (24h)`);
    setTxt("statAspirants", stats.total_aspirants ?? 0);
    setTxt("statEvalsToday", stats.evaluations_today_count ?? 0);
    setTxt("statEvaluations", stats.total_evaluations ?? 0);
    setTxt("statGeminiModel", stats.active_gemini_model || "gemini-2.5-flash");
    setTxt("statRating", stats.average_rating ?? "5.0");
    setTxt("statFeedbackCount", `${stats.total_feedbacks ?? 0} feedbacks received`);

    const unresBadge = document.getElementById("statUnresolvedBadge");
    const unresSideBadge = document.getElementById("statUnresolvedSidebarBadge");
    const unresCount = Number(stats.unresolved_feedbacks ?? 0);
    [unresBadge, unresSideBadge].forEach(b => {
      if (!b) return;
      if (unresCount > 0) {
        b.textContent = b === unresBadge ? `${unresCount} new` : String(unresCount);
        b.classList.remove("hidden");
      } else {
        b.classList.add("hidden");
      }
    });

    const pendingBadge = document.getElementById("statPendingOrdersBadge");
    const pendingCount = Number(stats.pending_orders ?? 0);
    if (pendingBadge) {
      if (pendingCount > 0) {
        pendingBadge.textContent = String(pendingCount);
        pendingBadge.classList.remove("hidden");
      } else {
        pendingBadge.classList.add("hidden");
      }
    }

    const evalTabBadge = document.getElementById("statEvaluationsTabBadge");
    if (evalTabBadge && stats.total_evaluations != null) {
      evalTabBadge.textContent = String(stats.total_evaluations);
    }

    if (stats.server_time_ist) {
      setTxt("headerServerTime", `Server Time: ${stats.server_time_ist} • Live Telemetry Active`);
    }

    setTxt("settingsActiveModel", stats.active_gemini_model || "gemini-2.5-flash");
    setTxt("settingsSupabaseStatus", stats.supabase_connected ? "Connected (Cloud Sync Active)" : "Local SQLite Vault Active");

    // Update Tab 6 Database Records Diagnostics
    setTxt("diagAspirants", stats.total_aspirants ?? 0);
    setTxt("diagEvaluations", stats.total_evaluations ?? 0);
    setTxt("diagSessions", stats.sessions_count ?? (cachedSessions ? cachedSessions.length : 0));
    setTxt("diagTransactions", `${stats.approved_orders_count ?? 0} Approved (₹${stats.total_revenue ?? 0})`);

    renderOnlineUsers(stats.online_users || []);
    loadAiHealthSummary();
    loadProductAndPyqInsights();
  } catch (e) {
    console.error("Stats load error:", e);
  }
}

async function loadProductAndPyqInsights() {
  try {
    const res = await adminFetch("/api/admin/product-and-pyq-insights", { cache: "no-store" });
    if (!res.ok) return;
    const d = await res.json();
    const pyq = d.pyq_patterns || {};
    const spanEl = document.getElementById("pyqSpanBadge");
    if (spanEl) spanEl.textContent = `${pyq.total_pyqs || 0} Qs (${pyq.year_span || "2011–2026"})`;

    const pyqList = document.getElementById("pyqPatternsList");
    const topSubjs = Array.isArray(pyq.top_subjects) ? pyq.top_subjects : [];
    if (pyqList) {
      pyqList.innerHTML = topSubjs.length ? topSubjs.map(s => `
        <div class="space-y-1">
          <div class="flex justify-between text-[11px]">
            <span class="font-semibold text-slate-200">${escapeHtml(s.subject)}</span>
            <span class="font-mono text-amber-300">${s.count} Qs (${s.share_pct}%) • ${s.recent_2024_plus} in 2024+</span>
          </div>
          <div class="w-full h-1.5 rounded-full bg-slate-950 overflow-hidden">
            <div class="h-full bg-amber-500/80 rounded-full" style="width:${Math.min(100, s.share_pct * 3)}%"></div>
          </div>
        </div>
      `).join("") : '<div class="text-slate-500 text-[11px]">No PYQ data found.</div>';
    }

    const totalBadge = document.getElementById("mainsMixTotalBadge");
    if (totalBadge) totalBadge.textContent = `${d.total_logged_evals || 0} evals`;
    const mixBox = document.getElementById("mainsPaperMixList");
    const mix = d.mains_paper_mix || {};
    const entries = Object.entries(mix).sort((a, b) => Number(b[1]) - Number(a[1]));
    if (mixBox) {
      mixBox.innerHTML = entries.length ? entries.map(([paper, cnt]) => `
        <div class="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80 flex items-center justify-between">
          <span class="font-bold text-slate-200">${escapeHtml(paper)}</span>
          <span class="font-mono font-extrabold text-emerald-400">${Number(cnt)}</span>
        </div>
      `).join("") : '<div class="text-slate-500 text-[11px] col-span-full">No paper breakdown logged yet.</div>';
    }
  } catch (e) {
    console.error("Product/PYQ insights load error:", e);
  }
}

async function loadAiHealthSummary() {
  try {
    const res = await adminFetch("/api/admin/ai-health-summary", { cache: "no-store" });
    if (!res.ok) return;
    const h = await res.json();
    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    const total = Number(h.total_attempts ?? 0);
    setTxt("aiHealthSuccessRate", total > 0 ? `${h.success_rate_pct}%` : "No runs yet");
    setTxt("aiHealthAttemptsSub", `${h.success_count ?? 0} ok / ${total} attempts`);
    setTxt("aiHealthAvgLatency", h.avg_latency_sec ? `${h.avg_latency_sec}s` : "—");
    setTxt("aiHealthTopModel", h.top_model || "—");
    const fails = Number(h.failure_count ?? 0);
    setTxt("aiHealthFailuresCount", String(fails));
    const errBox = document.getElementById("aiHealthErrorsBox");
    const errs = Array.isArray(h.recent_errors) ? h.recent_errors : [];
    if (errs.length > 0) {
      setTxt("aiHealthLastErrorSub", `${errs[0].model || "model"}: ${errs[0].status || "error"}`);
      if (errBox) {
        errBox.classList.remove("hidden");
        errBox.innerHTML = errs.map(e =>
          `<div>[${escapeHtml(e.timestamp || "")}] <strong>${escapeHtml(e.model || "")}</strong> (${escapeHtml(e.status || "")}): ${escapeHtml(e.error || "")}</div>`
        ).join("");
      }
    } else {
      setTxt("aiHealthLastErrorSub", "No recent errors");
      if (errBox) errBox.classList.add("hidden");
    }
  } catch (e) {
    console.error("AI health load error:", e);
  }
}

function renderOnlineUsers(onlineList) {
  const container = document.getElementById("onlineUsersContainer");
  const badge = document.getElementById("onlineListBadge");
  if (badge) badge.textContent = `${onlineList.length} Active Now`;
  if (!container) return;

  if (!onlineList || onlineList.length === 0) {
    container.innerHTML = `
      <div class="p-6 rounded-xl bg-slate-950/70 border border-slate-800/80 text-center space-y-3">
        <div class="flex items-center justify-center space-x-2 text-emerald-400">
          <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          <span class="text-xs font-bold font-mono uppercase tracking-wider">Radar Active &amp; Standby</span>
        </div>
        <p class="text-[11px] text-slate-400">0 live sessions at this exact second. Browser heartbeats stream here automatically whenever an aspirant visits or uploads an answer sheet.</p>
        <button onclick="pingLiveTelemetry()" class="px-3.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-bold border border-emerald-500/30 transition inline-flex items-center space-x-1.5 shadow-sm">
          <i data-lucide="radio" class="w-3.5 h-3.5"></i>
          <span>⚡ Ping Test Radar Now</span>
        </button>
      </div>
    `;
    safeCreateIcons();
    return;
  }

  container.innerHTML = onlineList.map(u => {
    const secStr = u.seconds_ago <= 5 ? "Just now" : `${u.seconds_ago}s ago`;
    return `
      <div class="p-3.5 rounded-xl bg-slate-950 border border-emerald-500/30 flex items-center justify-between gap-3 shadow-xs">
        <div class="space-y-0.5 min-w-0">
          <div class="flex items-center space-x-2">
            <span class="w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0"></span>
            <span class="font-bold text-white text-xs truncate">${escapeHtml(u.name || "Aspirant")}</span>
            <span class="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">${secStr}</span>
          </div>
          <div class="text-[11px] font-mono text-slate-400 truncate">${escapeHtml(u.email || "")}</div>
          <div class="text-[11px] text-amber-300 font-semibold pt-0.5 truncate">📍 Screen: ${escapeHtml(u.current_view || "Browsing")}</div>
        </div>
        ${u.is_authenticated ? `
          <button onclick="filterCopiesByEmail('${escapeHtml(u.email)}')" class="shrink-0 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-amber-300 border border-slate-700 transition">
            View Copies
          </button>
        ` : ""}
      </div>
    `;
  }).join("");
  safeCreateIcons();
}

async function pingLiveTelemetry() {
  try {
    const res = await adminFetch("/api/admin/ping-telemetry", { method: "POST" });
    if (res.ok) {
      await loadAdminStats();
      await loadAdminActivity();
      await loadAdminSessions();
      safeCreateIcons();
      showAdminToast("Live radar telemetry refreshed.", "success");
    }
  } catch (err) {
    console.error("Telemetry ping error:", err);
  }
}

async function runAiModelHealth() {
  const btn = document.getElementById("btnAiHealth");
  const box = document.getElementById("aiModelHealthResult");
  if (btn) btn.textContent = "Testing...";
  if (box) {
    box.classList.remove("hidden");
    box.innerHTML = '<span class="text-slate-400">Probing Gemini API keys & active models...</span>';
  }
  try {
    const res = await adminFetch("/api/admin/model-health?all_keys=1", { cache: "no-store" });
    const data = await res.json();
    if (!box) return;
    const keysCount = data.keys_detected_count ?? data.active_keys_count ?? (data.keys_summary ? data.keys_summary.length : 0);
    const isWorking = data.api_working ?? (data.status === "healthy");
    const activeOk = isWorking ? "text-emerald-400" : "text-rose-400";
    const activeModel = data.active_model || data.champion_working_model || data.chosen_model_tested_across_keys || data.model || "unknown";
    const activeLat = data.latency_ms != null ? `${data.latency_ms}ms` : "?ms";

    const keysHtml = Array.isArray(data.keys_summary) && data.keys_summary.length > 0
      ? `<div class="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">` + data.keys_summary.map(k => {
          const ok = k.status === "ACTIVE";
          return `<div class="px-2 py-1 rounded bg-slate-900 border ${ok ? 'border-emerald-500/30 text-emerald-300' : 'border-rose-500/30 text-rose-300'} flex items-center justify-between gap-2 text-[10px] font-mono">
            <span>Key #${k.slot} (${escapeHtml(k.key || '')})</span>
            <span class="truncate">${ok ? '✅ ACTIVE' : ('❌ ' + escapeHtml(k.error || k.status || 'FAILED'))}</span>
          </div>`;
        }).join("") + `</div>`
      : "";

    const modelsHtml = Array.isArray(data.models_tested_on_key_1) && data.models_tested_on_key_1.length > 0
      ? `<div class="mt-2 flex flex-wrap gap-1.5">` + data.models_tested_on_key_1.map(m => {
          const ok = m.status === "ACTIVE";
          return `<span class="px-2 py-0.5 rounded text-[10px] font-mono border ${ok ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-rose-500/10 border-rose-500/30 text-rose-300'}">${escapeHtml(m.model)}: ${ok ? (m.latency + 's') : escapeHtml(m.error || 'FAIL')}</span>`;
        }).join("") + `</div>`
      : "";

    const discHtml = Array.isArray(data.all_discovered_models) && data.all_discovered_models.length > 0
      ? `<div class="mt-2 text-[10px] font-mono text-slate-400 break-words">Discovered: ${escapeHtml(data.all_discovered_models.slice(0, 12).join(", "))}</div>`
      : "";

    box.innerHTML = `
      <div class="${activeOk} font-bold">${isWorking ? "✅ AI Engine Healthy" : "⚠️ AI Engine Issue"} (${keysCount} keys detected)</div>
      <div class="text-slate-300">Active Model: <span class="text-amber-300">${escapeHtml(activeModel)}</span> • Latency: ${activeLat}</div>
      ${data.message ? `<div class="text-slate-400">${escapeHtml(data.message)}</div>` : ""}
      ${modelsHtml}
      ${keysHtml}
      ${discHtml}
    `;
  } catch (err) {
    if (box) box.innerHTML = `<div class="text-rose-400">❌ Health check failed: ${escapeHtml(err.message)}</div>`;
  } finally {
    if (btn) btn.textContent = "Test AI Keys";
  }
}

async function loadEvalTrace() {
  const btn = document.getElementById("btnEvalTrace");
  const box = document.getElementById("aiEvalTraceResult");
  if (btn) btn.textContent = "Loading...";
  if (box) {
    box.classList.remove("hidden");
    box.innerHTML = '<span class="text-slate-400">Fetching recent forensic evaluation traces...</span>';
  }
  try {
    const res = await adminFetch("/api/admin/eval-trace", { cache: "no-store" });
    const data = await res.json();
    const attempts = data.recent_attempts || [];
    if (!box) return;
    if (attempts.length === 0) {
      box.innerHTML = '<span class="text-slate-400">No recent evaluation attempts recorded in this worker process yet.</span>';
      return;
    }
    box.innerHTML = attempts.slice(-15).reverse().map(a => {
      const ok = a.status === "success" || a.ok;
      const keyLbl = a.key_label || (a.key_slot ? `Key #${a.key_slot} (${a.key_masked || ''})` : (a.key_masked || "key"));
      const latTxt = a.latency_ms ? (a.latency_ms + "ms") : (a.elapsed != null ? (a.elapsed + "s") : "");
      return `<div class="p-2 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
        <span class="${ok ? "text-emerald-400" : "text-rose-400"} truncate">${escapeHtml(a.model || "gemini")} • ${escapeHtml(keyLbl)}</span>
        <span class="text-slate-400 shrink-0">${latTxt} ${escapeHtml(a.error || a.status || "")}</span>
      </div>`;
    }).join("");
  } catch (err) {
    if (box) box.innerHTML = `<div class="text-rose-400">❌ Trace load failed: ${escapeHtml(err.message)}</div>`;
  } finally {
  if (btn) btn.textContent = "Eval Trace";
  }
}

let _chartPaperInstance = null;
let _chartVelocityInstance = null;

async function renderOverviewCharts() {
  if (typeof Chart === "undefined") return;
  try {
    const res = await adminFetch("/api/admin/evaluations/stats", { cache: "no-store" });
    if (!res.ok) return;
    const stats = await res.json();
    const subj = stats.by_subject || {};
    const dt = stats.by_date || {};

    const paperCtx = document.getElementById("chartPaperBreakdown");
    if (paperCtx) {
      if (_chartPaperInstance) _chartPaperInstance.destroy();
      _chartPaperInstance = new Chart(paperCtx, {
        type: "doughnut",
        data: {
          labels: ["GS-1", "GS-2", "GS-3", "GS-4", "Essay", "Optional"],
          datasets: [{
            data: [subj.GS1 || 0, subj.GS2 || 0, subj.GS3 || 0, subj.GS4 || 0, subj.Essay || 0, subj.Optional || 0],
            backgroundColor: ["#f59e0b", "#38bdf8", "#10b981", "#a855f7", "#f43f5e", "#64748b"],
            borderColor: "#0f172a",
            borderWidth: 2
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: "right", labels: { color: "#cbd5e1", font: { size: 11 } } }
          }
        }
      });
    }

    const velCtx = document.getElementById("chartEvalVelocity");
    if (velCtx) {
      if (_chartVelocityInstance) _chartVelocityInstance.destroy();
      _chartVelocityInstance = new Chart(velCtx, {
        type: "bar",
        data: {
          labels: ["Today", "Yesterday", "Last 7 Days", "Last 30 Days"],
          datasets: [{
            label: "Copies Evaluated",
            data: [dt.today || 0, dt.yesterday || 0, dt.this_week || 0, dt.this_month || 0],
            backgroundColor: ["#10b981", "#38bdf8", "#f59e0b", "#6366f1"],
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: "#94a3b8", font: { size: 11 } }, grid: { display: false } },
            y: { ticks: { color: "#94a3b8", font: { size: 11 } }, grid: { color: "rgba(51,65,85,0.4)" }, beginAtZero: true }
          }
        }
      });
    }
  } catch (e) {
    console.warn("Chart render notice:", e);
  }
}

async function openAspirantDrawer(email) {
  const modal = document.getElementById("aspirantDrawerModal");
  const body = document.getElementById("drawerAspBody");
  const nameEl = document.getElementById("drawerAspName");
  const emailEl = document.getElementById("drawerAspEmail");
  if (!modal || !body) return;

  const asp = (cachedAspirants || []).find(a => (a.email || "").toLowerCase() === email.toLowerCase()) || { email };
  if (nameEl) nameEl.textContent = asp.name || "Aspirant 360°";
  if (emailEl) emailEl.textContent = email;
  modal.classList.remove("hidden");

  body.innerHTML = `
    <div class="grid grid-cols-2 gap-3">
      <div class="p-3 rounded-xl bg-slate-950 border border-slate-800">
        <div class="text-[10px] uppercase text-slate-400 font-bold">Plan Tier</div>
        <div class="text-sm font-mono font-bold text-amber-400 uppercase mt-0.5">${escapeHtml(asp.plan_tier || "free")}</div>
      </div>
      <div class="p-3 rounded-xl bg-slate-950 border border-slate-800">
        <div class="text-[10px] uppercase text-slate-400 font-bold">Credits Remaining</div>
        <div class="text-sm font-mono font-bold text-emerald-400 mt-0.5">${asp.free_credits ?? 0} • Rewrites: ${asp.free_rewrites ?? 0}</div>
      </div>
      <div class="p-3 rounded-xl bg-slate-950 border border-slate-800">
        <div class="text-[10px] uppercase text-slate-400 font-bold">Daily Quota Used</div>
        <div class="text-sm font-mono font-bold text-white mt-0.5">${asp.daily_used_today ?? 0} / 15</div>
      </div>
      <div class="p-3 rounded-xl bg-slate-950 border border-slate-800">
        <div class="text-[10px] uppercase text-slate-400 font-bold">Target / Optional</div>
        <div class="text-sm font-bold text-sky-300 mt-0.5">CSE ${escapeHtml(String(asp.target_year || "2026"))} • ${escapeHtml(asp.optional_subject || "PSIR")}</div>
      </div>
    </div>
    <div class="p-3 rounded-xl bg-indigo-950/30 border border-indigo-500/30">
      <div class="flex items-center justify-between mb-1.5">
        <span class="text-[10px] uppercase text-indigo-300 font-bold tracking-wider">🎯 Prelims Radar Telemetry</span>
        ${asp.prelims_last_active_display ? `<span class="text-[10px] font-mono text-slate-400">Active: ${escapeHtml(asp.prelims_last_active_display)}</span>` : ""}
      </div>
      <div class="grid grid-cols-4 gap-2 text-center font-mono">
        <div class="p-2 rounded-lg bg-slate-950/80 border border-slate-800">
          <div class="text-xs font-extrabold text-emerald-400">${Number(asp.prelims_mcqs || 0)}</div>
          <div class="text-[9px] text-slate-400 uppercase">MCQs</div>
        </div>
        <div class="p-2 rounded-lg bg-slate-950/80 border border-slate-800">
          <div class="text-xs font-extrabold text-amber-400">${Number(asp.prelims_accuracy || 0).toFixed(1)}%</div>
          <div class="text-[9px] text-slate-400 uppercase">Accuracy</div>
        </div>
        <div class="p-2 rounded-lg bg-slate-950/80 border border-slate-800">
          <div class="text-xs font-extrabold text-sky-400">${Number(asp.prelims_mocks || 0)}</div>
          <div class="text-[9px] text-slate-400 uppercase">Mocks</div>
        </div>
        <div class="p-2 rounded-lg bg-slate-950/80 border border-slate-800">
          <div class="text-xs font-extrabold text-rose-400">${Number(asp.prelims_mistakes || 0)}</div>
          <div class="text-[9px] text-slate-400 uppercase">Mistakes</div>
        </div>
      </div>
    </div>
    <div class="flex flex-wrap gap-2">
      <button onclick="resetDailyQuota('${escapeHtml(email)}')" class="px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold">Reset 15 Quota</button>
      <button onclick="closeAspirantDrawer(); openCreditManager('${escapeHtml(email)}', '${escapeHtml(asp.plan_tier || 'starter')}')" class="px-3 py-1.5 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-500/30 font-bold">Adjust Credits</button>
      <button onclick="closeAspirantDrawer(); filterCopiesByEmail('${escapeHtml(email)}')" class="px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold">All Copies</button>
    </div>
    <div class="border-t border-slate-800 pt-3">
      <h4 class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Recent Evaluated Copies</h4>
      <div id="drawerAspCopies" class="space-y-2 text-slate-400">Loading recent copies...</div>
    </div>
  `;

  try {
    const res = await adminFetch(`/api/admin/evaluations?email=${encodeURIComponent(email)}&limit=10`, { cache: "no-store" });
    const copies = await res.json();
    const listEl = document.getElementById("drawerAspCopies");
    if (!listEl) return;
    if (!copies || copies.length === 0) {
      listEl.innerHTML = '<div class="text-slate-500">No evaluated copies found for this aspirant.</div>';
      return;
    }
    listEl.innerHTML = copies.map(c => `
      <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="font-bold text-slate-200 truncate">${escapeHtml(c.paper || "GS")} • ${escapeHtml(String(c.overall_score ?? 0))}/${escapeHtml(String(c.max_marks ?? 10))}</div>
          <div class="text-[11px] text-slate-400 truncate">${escapeHtml(c.question || "")}</div>
        </div>
        <button onclick="closeAspirantDrawer(); inspectEvaluation('${escapeHtml(c.id)}')" class="shrink-0 px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold">Inspect</button>
      </div>
    `).join("");
  } catch (e) {
    const listEl = document.getElementById("drawerAspCopies");
    if (listEl) listEl.innerHTML = '<div class="text-rose-400">Failed to load copies.</div>';
  }
  safeCreateIcons();
}

function closeAspirantDrawer() {
  const modal = document.getElementById("aspirantDrawerModal");
  if (modal) modal.classList.add("hidden");
}

async function loadAdminActivity() {
  const container = document.getElementById("activityStreamContainer");
  if (!container) return;
  try {
    const res = await adminFetch("/api/admin/activity?limit=60", { cache: "no-store" });
    if (!res.ok) return;
    const events = await res.json();

    if (!events || events.length === 0) {
      container.innerHTML = `<div class="p-8 text-center text-slate-500 text-xs">No recent platform events logged yet.</div>`;
      return;
    }

    container.innerHTML = events.map(ev => {
      const type = ev.action_type || "";
      let badgeColor = "bg-slate-800 text-slate-300 border-slate-700";
      let iconEmoji = "⚡";
      if (type === "copy_evaluated") {
        badgeColor = "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";
        iconEmoji = "📝";
      } else if (type === "mismatch_blocked") {
        badgeColor = "bg-rose-500/15 text-rose-300 border-rose-500/30";
        iconEmoji = "🛡️";
      } else if (type === "feedback_submitted") {
        badgeColor = "bg-amber-500/15 text-amber-300 border-amber-500/30";
        iconEmoji = "⭐";
      } else if (type === "prelims_activity") {
        badgeColor = "bg-indigo-500/15 text-indigo-300 border-indigo-500/30";
        iconEmoji = "🎯";
      } else if (type === "session_active" || type === "user_login") {
        badgeColor = "bg-sky-500/15 text-sky-300 border-sky-500/30";
        iconEmoji = "🟢";
      } else if (type === "plan_purchased" || type === "upi_approved") {
        badgeColor = "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";
        iconEmoji = "💳";
      }

      return `
        <div class="p-3.5 rounded-xl bg-slate-950 border border-slate-800/90 hover:border-slate-700 transition flex items-start justify-between gap-3">
          <div class="space-y-1 min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <span class="px-2 py-0.5 rounded text-[10px] font-bold border ${badgeColor}">${iconEmoji} ${escapeHtml(ev.title || "Activity")}</span>
              <span class="text-[10.5px] font-mono text-slate-400 truncate">${escapeHtml(ev.user_email || "")}</span>
              <span class="text-[10px] font-mono text-slate-500">${escapeHtml(ev.created_at || "")}</span>
            </div>
            ${ev.detail ? `<p class="text-xs text-slate-300 font-serif line-clamp-2">${escapeHtml(ev.detail)}</p>` : ""}
          </div>
          ${ev.eval_id ? `
            <button onclick="inspectCopy('${escapeHtml(ev.eval_id)}')" class="shrink-0 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500 text-amber-300 hover:text-slate-950 font-bold text-[11px] border border-amber-500/30 transition">
              👁️ Inspect Copy
            </button>
          ` : ""}
        </div>
      `;
    }).join("");
    safeCreateIcons();
  } catch (e) {
    console.error("Activity load error:", e);
  }
}

let currentSessionFilter = 'all';
let sessionSearchTerm = '';

function setSessionFilter(filter) {
  currentSessionFilter = filter;
  ['all', 'evals', 'today'].forEach(f => {
    const btn = document.getElementById(`sessFilter_${f}`);
    if (btn) {
      if (f === filter) {
        btn.className = "px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500 text-slate-950 transition";
      } else {
        btn.className = "px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-900 text-slate-400 hover:text-white transition";
      }
    }
  });
  applySessionFilters();
}

function filterSessionsList() {
  const input = document.getElementById("sessionSearchInput");
  sessionSearchTerm = (input ? input.value : "").trim().toLowerCase();
  applySessionFilters();
}

function applySessionFilters() {
  let list = cachedSessions.slice();
  if (currentSessionFilter === 'evals') {
    list = list.filter(s => Number(s.evaluations_count || 0) > 0);
  } else if (currentSessionFilter === 'today') {
    const today = new Date().toISOString().slice(0, 10);
    list = list.filter(s => String(s.started_at || '').includes(today) || String(s.last_active_at || '').includes(today));
  }
  if (sessionSearchTerm) {
    list = list.filter(s =>
      String(s.user_name || '').toLowerCase().includes(sessionSearchTerm) ||
      String(s.user_email || '').toLowerCase().includes(sessionSearchTerm) ||
      String(s.current_view || '').toLowerCase().includes(sessionSearchTerm)
    );
  }
  renderFilteredSessions(list);
}

async function loadAdminSessions() {
  const tbody = document.getElementById("sessionHistoryTableBody");
  if (!tbody) return;
  try {
    const res = await fetch("/api/admin/sessions?limit=300", { headers: getAdminAuthHeaders() });
    if (!res.ok) throw new Error("Could not load session history");
    const sessions = await res.json();
    cachedSessions = sessions || [];

    const cntEl = document.getElementById("sessCountAll");
    if (cntEl) cntEl.textContent = cachedSessions.length;

    const evalsCount = cachedSessions.filter(s => Number(s.evaluations_count || 0) > 0).length;
    const cntEvalsEl = document.getElementById("sessCountEvals");
    if (cntEvalsEl) cntEvalsEl.textContent = evalsCount;

    const diagSess = document.getElementById("diagSessions");
    if (diagSess) diagSess.textContent = cachedSessions.length;

    applySessionFilters();
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="6" class="p-8 text-center text-rose-400">Error loading visit history: ${e.message}</td></tr>`;
  }
}

function renderFilteredSessions(sessions) {
  const tbody = document.getElementById("sessionHistoryTableBody");
  if (!tbody) return;

  if (!sessions || sessions.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="p-8 text-center text-slate-500">No session visit records match the current filter.</td></tr>`;
    return;
  }

  tbody.innerHTML = sessions.map((sess, sIdx) => {
    const isOnline = Boolean(sess.is_online);
    const email = sess.user_email || "Guest";
    const name = sess.user_name || "Aspirant";
    const durDisplay = sess.duration_display || "0s";
    const evalsCount = Number(sess.evaluations_count || 0);
    const actions = Array.isArray(sess.actions) ? sess.actions : [];

    const previewActions = actions.slice(-3);
    const actionsHtml = actions.length > 0
      ? `
        <div class="flex flex-wrap items-center gap-1.5 max-w-md">
          ${previewActions.map(a => `
            <span class="inline-flex items-center px-2 py-0.5 rounded text-[10.5px] font-mono ${a.is_eval ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold' : 'bg-slate-800 text-slate-300 border border-slate-700'}">
              <span class="text-slate-500 mr-1">${escapeHtml(a.time || '')}</span>
              <span class="truncate max-w-[200px]">${escapeHtml(a.action || '')}</span>
            </span>
          `).join("")}
          ${actions.length > 3 ? `
            <button onclick="openSessionJourney(${sIdx})" class="text-[10px] text-amber-400 font-bold hover:underline cursor-pointer">
              +${actions.length - 3} more steps
            </button>
          ` : ""}
        </div>
      `
      : `<span class="text-slate-500 text-[11px] font-mono">${escapeHtml(sess.current_view || "Browsing")}</span>`;

    return `
      <tr class="hover:bg-slate-800/40 transition">
        <td class="p-3.5 whitespace-nowrap">
          <div class="flex items-center space-x-2">
            ${isOnline ? `
              <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10.5px] font-bold">
                <span class="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                <span>Online Now</span>
              </span>
            ` : `
              <span class="inline-flex items-center px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700 text-[10px] font-mono">
                ${escapeHtml(sess.status_display || "Session Ended")}
              </span>
            `}
          </div>
          <div class="mt-1 text-xs font-mono font-extrabold text-amber-300 flex items-center gap-1">
            <span>⏱️ ${escapeHtml(durDisplay)}</span>
          </div>
        </td>

        <td class="p-3.5">
          <div class="font-bold text-white text-xs">${escapeHtml(name)}</div>
          <div class="text-[11px] text-amber-400 font-mono select-all">${escapeHtml(email)}</div>
          <div class="text-[10px] text-slate-500 font-mono">CSE ${escapeHtml(String(sess.target_year || "2026"))} • ${escapeHtml(sess.optional_subject || "General Studies")}</div>
        </td>

        <td class="p-3.5 font-mono text-[11px] whitespace-nowrap">
          <div class="text-slate-300"><span class="text-slate-500">In:</span> ${escapeHtml(sess.started_at_display || sess.started_at || "")}</div>
          <div class="text-slate-400 text-[10px]"><span class="text-slate-500">Out:</span> ${escapeHtml(sess.last_active_display || sess.last_active_at || "")}</div>
        </td>

        <td class="p-3.5 whitespace-nowrap">
          <span class="px-2.5 py-1 rounded-lg font-mono font-bold text-xs ${evalsCount > 0 ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-slate-800 text-slate-400 border border-slate-700'}">
            📝 ${evalsCount} ${evalsCount === 1 ? 'Copy' : 'Copies'}
          </span>
        </td>

        <td class="p-3.5">
          ${actionsHtml}
        </td>

        <td class="p-3.5 text-right whitespace-nowrap space-x-1.5">
          <button onclick="openSessionJourney(${sIdx})" class="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500 text-amber-300 hover:text-slate-950 font-bold text-[11px] border border-amber-500/30 transition">
            🔍 Journey (${actions.length})
          </button>
          ${email && email.includes('@') ? `
            <button onclick="filterCopiesByEmail('${escapeHtml(email)}')" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-bold text-[11px] border border-slate-700 transition">
              📂 Copies
            </button>
          ` : ""}
        </td>
      </tr>
    `;
  }).join("");
  safeCreateIcons();
}

function openSessionJourney(sIdx) {
  const sess = cachedSessions[sIdx];
  if (!sess) return;
  const modal = document.getElementById("sessionJourneyModal");
  if (!modal) return;

  document.getElementById("journeyUserBadge").textContent = `${sess.user_name || "Aspirant"} (${sess.user_email || "Guest"})`;
  document.getElementById("journeyMetaSub").textContent = `Session started: ${sess.started_at} • Total Time Spent: ${sess.duration_display} • ${sess.evaluations_count || 0} copies evaluated`;

  const container = document.getElementById("journeyTimelineContainer");
  const actions = Array.isArray(sess.actions) ? sess.actions : [];

  if (actions.length === 0) {
    container.innerHTML = `<div class="p-6 text-center text-slate-500">No detailed steps recorded for this session.</div>`;
  } else {
    container.innerHTML = actions.map((a, idx) => `
      <div class="p-2.5 rounded-xl bg-slate-950 border ${a.is_eval ? 'border-emerald-500/40 bg-emerald-950/20' : 'border-slate-800'} flex items-start space-x-3">
        <span class="w-5 h-5 rounded-full bg-slate-800 text-slate-300 text-[10px] font-mono flex items-center justify-center shrink-0 mt-0.5 font-bold">${idx + 1}</span>
        <div class="space-y-0.5 min-w-0 flex-1">
          <div class="flex items-center justify-between gap-2">
            <span class="font-bold ${a.is_eval ? 'text-emerald-300' : 'text-white'} text-xs">${escapeHtml(a.action || '')}</span>
            <span class="text-[10px] font-mono text-slate-500 shrink-0">${escapeHtml(a.time || '')}</span>
          </div>
          ${a.detail ? `<p class="text-[11px] text-slate-400">${escapeHtml(a.detail)}</p>` : ""}
        </div>
      </div>
    `).join("");
  }

  modal.classList.remove("hidden");
  safeCreateIcons();
}

function closeSessionJourney() {
  const modal = document.getElementById("sessionJourneyModal");
  if (modal) modal.classList.add("hidden");
}

// -------------------------------------------------------------
// TAB 2: ASPIRANTS DATABASE & CREDIT USAGE
// -------------------------------------------------------------
let searchTimer = null;
let currentAspirantFilter = 'all';

function debounceAspirantSearch() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    loadAspirants();
  }, 300);
}

function setAspirantFilter(filter) {
  currentAspirantFilter = filter;
  ['all', 'pro', 'evals', 'prelims'].forEach(f => {
    const btn = document.getElementById(`aspFilter_${f}`);
    if (btn) {
      if (f === filter) {
        btn.className = "px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500 text-slate-950 transition";
      } else {
        btn.className = "px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-900 text-slate-400 hover:text-white transition";
      }
    }
  });
  applyAspirantFilters();
}

function applyAspirantFilters() {
  let list = cachedAspirants.slice();
  if (currentAspirantFilter === 'pro') {
    list = list.filter(a => a.plan_tier === 'pro' || a.plan_tier === 'unlimited' || a.is_pro);
  } else if (currentAspirantFilter === 'evals') {
    list = list.filter(a => Number(a.evaluations_count || 0) > 0);
  } else if (currentAspirantFilter === 'prelims') {
    list = list.filter(a => Number(a.prelims_mcqs || 0) > 0 || Number(a.prelims_mocks || 0) > 0);
  }
  renderFilteredAspirants(list);
}

async function loadAspirants() {
  const tbody = document.getElementById("aspirantsTableBody");
  if (!tbody) return;
  const searchInput = document.getElementById("aspirantSearchInput");
  const query = searchInput ? searchInput.value.trim() : "";

  try {
    const res = await fetch(`/api/admin/aspirants?search=${encodeURIComponent(query)}`, { headers: getAdminAuthHeaders() });
    if (!res.ok) throw new Error("Could not fetch aspirants");
    const aspirants = await res.json();
    cachedAspirants = aspirants || [];

    const cntEl = document.getElementById("aspCountAll");
    if (cntEl) cntEl.textContent = cachedAspirants.length;

    const diagAsp = document.getElementById("diagAspirants");
    if (diagAsp) diagAsp.textContent = cachedAspirants.length;

    applyAspirantFilters();
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="6" class="p-8 text-center text-rose-400">Error loading aspirants: ${e.message}</td></tr>`;
  }
}

function renderFilteredAspirants(aspirants) {
  const tbody = document.getElementById("aspirantsTableBody");
  if (!tbody) return;

  if (!aspirants || aspirants.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="p-8 text-center text-slate-500 font-sans">No registered aspirants match the current filter.</td></tr>`;
    return;
  }

  tbody.innerHTML = aspirants.map(asp => {
    const usedToday = Number(asp.daily_used_today || 0);
    const remToday = Number(asp.daily_remaining_today ?? Math.max(0, 15 - usedToday));
    const pctUsed = Math.min(100, Math.round((usedToday / 15) * 100));
    const totalCopies = Number(asp.evaluations_count || 0);
    const avgPct = Number(asp.avg_percentage || 0).toFixed(1);
    const isPro = asp.plan_tier === "pro" || asp.plan_tier === "unlimited" || asp.is_pro;

    return `
      <tr class="hover:bg-slate-800/40 transition">
        <td class="p-3.5">
          ${asp.is_online ? `
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10.5px] font-bold">
              <span class="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
              <span>Online Now</span>
            </span>
            <div class="text-[10px] text-amber-300 font-medium mt-1 truncate">${escapeHtml(asp.current_view || "")}</div>
          ` : `
            <span class="text-[11px] font-mono text-slate-400 block">${escapeHtml(asp.last_seen_display || "Offline")}</span>
          `}
        </td>
        <td class="p-3.5">
          <div class="flex items-center space-x-1.5">
            <span class="font-bold text-white text-xs">${escapeHtml(asp.name || "UPSC Aspirant")}</span>
            ${isPro ? `<span class="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[9px] font-mono font-bold uppercase">PRO</span>` : ""}
          </div>
          <div class="text-[11px] text-amber-400 font-mono select-all">${escapeHtml(asp.email)}</div>
          <div class="text-[10px] text-slate-500 font-mono">Joined: ${escapeHtml(asp.created_at_display || (asp.created_at || "").slice(0, 10))}</div>
        </td>
        <td class="p-3.5">
          <div class="text-slate-200 font-semibold">CSE ${escapeHtml(String(asp.target_year || "2026"))}</div>
          <div class="text-[10.5px] text-slate-400">${escapeHtml(asp.optional_subject || "General Studies")}</div>
        </td>
        <td class="p-3.5">
          <div class="flex items-center justify-between text-[11px] font-mono mb-1">
            <span class="font-bold ${usedToday > 0 ? 'text-amber-400' : 'text-slate-300'}">${usedToday} / 15 Used Today</span>
            <span class="text-emerald-400 font-bold">${remToday} Left</span>
          </div>
          <div class="w-40 h-2 rounded-full bg-slate-800 overflow-hidden">
            <div class="h-full bg-gradient-to-r from-amber-500 to-emerald-400" style="width: ${pctUsed}%"></div>
          </div>
        </td>
        <td class="p-3.5">
          <div class="font-mono font-extrabold text-xs text-sky-400">${totalCopies} Mains • Avg ${avgPct}%</div>
          ${(Number(asp.prelims_mcqs || 0) > 0 || Number(asp.prelims_mocks || 0) > 0) ? `
            <div class="mt-1 inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-indigo-500/15 border border-indigo-500/30 text-[10px] font-mono text-indigo-300">
              <span>🎯 ${Number(asp.prelims_mcqs || 0)} MCQs</span>
              <span>• ${Number(asp.prelims_accuracy || 0).toFixed(0)}% Acc</span>
              <span>• ${Number(asp.prelims_mocks || 0)} Mocks</span>
            </div>
          ` : `
            <div class="text-[10px] text-slate-500 font-mono mt-0.5">Prelims: No activity yet</div>
          `}
        </td>
        <td class="p-3.5 text-right space-x-1.5 whitespace-nowrap">
          <button onclick="openAspirantDrawer('${escapeHtml(asp.email)}')" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-bold transition">
            360°
          </button>
          <button onclick="filterCopiesByEmail('${escapeHtml(asp.email)}')" class="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500 text-amber-300 hover:text-slate-950 font-bold text-[11px] border border-amber-500/30 transition">
            Copies (${totalCopies})
          </button>
          <button onclick="resetDailyQuota('${escapeHtml(asp.email)}')" class="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold transition" title="Restore 15 daily evaluations">
            Reset 15
          </button>
          <button onclick="openCreditManager('${escapeHtml(asp.email)}', '${escapeHtml(asp.plan_tier || 'starter')}')" class="px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/30 text-[11px] font-bold transition">
            Credits
          </button>
        </td>
      </tr>
    `;
  }).join("");
  safeCreateIcons();
}

function exportAspirantsCSV() {
  if (!cachedAspirants || cachedAspirants.length === 0) {
    alert("No aspirants loaded to export.");
    return;
  }
  const headers = ["Name", "Email", "Target Year", "Optional Subject", "Used Today", "Total Copies", "Avg Percentage", "Joined Date"];
  const rows = cachedAspirants.map(a => [
    `"${(a.name || '').replace(/"/g, '""')}"`,
    `"${(a.email || '').replace(/"/g, '""')}"`,
    `"${a.target_year || '2026'}"`,
    `"${(a.optional_subject || 'General Studies').replace(/"/g, '""')}"`,
    a.daily_used_today || 0,
    a.evaluations_count || 0,
    a.avg_percentage || 0,
    `"${(a.created_at || '').slice(0, 10)}"`
  ]);

  const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `cooked_mains_aspirants_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

async function resetDailyQuota(email) {
  try {
    const res = await fetch("/api/admin/aspirant/reset-daily", {
      method: "POST",
      headers: getAdminAuthHeaders(),
      body: JSON.stringify({ email })
    });
    if (!res.ok) throw new Error("Failed to reset quota");
    alert(`✓ Daily quota of 15 evaluations restored for ${email}`);
    loadAspirants();
    loadAdminActivity();
  } catch (e) {
    alert(`Error: ${e.message}`);
  }
}

function openCreditManager(email, planTier) {
  activeCreditCadetEmail = email;
  const modal = document.getElementById("creditManagerModal");
  if (!modal) return;
  document.getElementById("creditManagerEmailLabel").textContent = email;
  document.getElementById("customCreditsInput").value = 5;
  const planSelect = document.getElementById("customPlanTierSelect");
  if (planSelect) planSelect.value = planTier || "starter";

  const msg = document.getElementById("creditManagerMsg");
  if (msg) msg.className = "hidden";

  modal.classList.remove("hidden");
  safeCreateIcons();
}

function closeCreditManager() {
  const modal = document.getElementById("creditManagerModal");
  if (modal) modal.classList.add("hidden");
  activeCreditCadetEmail = null;
}

function setCreditDelta(val) {
  const inp = document.getElementById("customCreditsInput");
  if (inp) inp.value = val;
}

async function applyCreditAdjustment() {
  if (!activeCreditCadetEmail) return;
  const creditsInp = document.getElementById("customCreditsInput");
  const planSelect = document.getElementById("customPlanTierSelect");
  const msg = document.getElementById("creditManagerMsg");

  const deltaCredits = parseInt(creditsInp.value, 10) || 0;
  const planTier = planSelect ? planSelect.value : "starter";
  const isPro = planTier === "pro" || planTier === "unlimited";

  try {
    const res = await fetch("/api/admin/aspirant/credits", {
      method: "POST",
      headers: getAdminAuthHeaders(),
      body: JSON.stringify({
        email: activeCreditCadetEmail,
        delta_credits: deltaCredits,
        delta_rewrites: Math.max(1, Math.floor(deltaCredits / 2)),
        is_pro: isPro ? 1 : 0,
        plan_tier: planTier
      })
    });
    if (!res.ok) throw new Error("Failed to update credits");
    if (msg) {
      msg.textContent = `✓ Successfully granted ${deltaCredits} credits & updated plan for ${activeCreditCadetEmail}!`;
      msg.className = "block text-xs py-2 px-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-semibold";
    }
    setTimeout(() => {
      closeCreditManager();
      loadAspirants();
      loadAdminStats();
    }, 1200);
  } catch (err) {
    if (msg) {
      msg.textContent = `Error: ${err.message}`;
      msg.className = "block text-xs py-2 px-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400";
    }
  }
}

// -------------------------------------------------------------
// TAB 3: ANSWER COPIES & EVALUATION INSPECTOR
// -------------------------------------------------------------
function filterCopiesByEmail(email) {
  switchTab("evaluations");
  const inp = document.getElementById("evalEmailFilterInput");
  if (inp) inp.value = email || "";
  loadAdminEvaluations();
}

function clearEvalFilter() {
  const inp = document.getElementById("evalEmailFilterInput");
  if (inp) inp.value = "";
  const paperSel = document.getElementById("evalPaperFilter");
  if (paperSel) paperSel.value = "all";
  loadAdminEvaluations();
}

let evalFilterTimer = null;
function debounceEvalFilter() {
  clearTimeout(evalFilterTimer);
  evalFilterTimer = setTimeout(() => {
    loadAdminEvaluations();
  }, 250);
}

let currentEvalSubject = "all";

function setEvalSubjectFilter(subj) {
  currentEvalSubject = subj;
  document.querySelectorAll(".eval-subj-pill").forEach(p => {
    if (p.getAttribute("data-subject") === subj) {
      p.className = "eval-subj-pill px-3 py-1 rounded-xl font-bold bg-amber-500 text-slate-950 transition";
    } else {
      p.className = "eval-subj-pill px-3 py-1 rounded-xl font-semibold bg-slate-800 text-slate-400 hover:text-white transition";
    }
  });
  loadAdminEvaluations();
}

function onEvalDateFilterChange() {
  const df = document.getElementById("evalDateFilter")?.value || "all";
  const customBox = document.getElementById("evalCustomDateRange");
  if (customBox) {
    if (df === "custom") {
      customBox.classList.remove("hidden");
    } else {
      customBox.classList.add("hidden");
    }
  }
  loadAdminEvaluations();
}

function clearEvalFilter() {
  if (document.getElementById("evalEmailFilterInput")) document.getElementById("evalEmailFilterInput").value = "";
  if (document.getElementById("evalDateFilter")) document.getElementById("evalDateFilter").value = "all";
  if (document.getElementById("evalSortBy")) document.getElementById("evalSortBy").value = "date_desc";
  if (document.getElementById("evalDateFrom")) document.getElementById("evalDateFrom").value = "";
  if (document.getElementById("evalDateTo")) document.getElementById("evalDateTo").value = "";
  const customBox = document.getElementById("evalCustomDateRange");
  if (customBox) customBox.classList.add("hidden");
  setEvalSubjectFilter("all");
}

async function loadAdminEvaluationsStats() {
  try {
    const res = await fetch("/api/admin/evaluations/stats", { headers: getAdminAuthHeaders(), cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    const bySubj = data.by_subject || {};
    ["all", "GS1", "GS2", "GS3", "GS4", "Essay", "Optional"].forEach(s => {
      const el = document.getElementById(`countSubj_${s}`);
      if (el) el.textContent = `(${bySubj[s] || 0})`;
    });
    const tabBadge = document.getElementById("statEvaluationsTabBadge");
    if (tabBadge && data.total !== undefined) {
      tabBadge.textContent = `${data.total}`;
    }
  } catch (e) {
    console.warn("Could not load eval stats", e);
  }
}

async function loadAdminEvaluations() {
  const tbody = document.getElementById("evaluationsTableBody");
  if (!tbody) return;

  loadAdminEvaluationsStats();

  const filterVal = (document.getElementById("evalEmailFilterInput")?.value || "").trim();
  const dateVal = (document.getElementById("evalDateFilter")?.value || "all").trim();
  const sortVal = (document.getElementById("evalSortBy")?.value || "date_desc").trim();
  const dateFrom = (document.getElementById("evalDateFrom")?.value || "").trim();
  const dateTo = (document.getElementById("evalDateTo")?.value || "").trim();

  try {
    const queryParams = new URLSearchParams({
      limit: "500",
      sort_by: sortVal
    });
    if (filterVal) queryParams.set("search", filterVal);
    if (currentEvalSubject && currentEvalSubject !== "all") queryParams.set("paper", currentEvalSubject);
    if (dateVal && dateVal !== "all" && dateVal !== "custom") queryParams.set("date_filter", dateVal);
    if (dateVal === "custom") {
      if (dateFrom) queryParams.set("date_from", dateFrom);
      if (dateTo) queryParams.set("date_to", dateTo);
    }

    const res = await fetch(`/api/admin/evaluations?${queryParams.toString()}`, { headers: getAdminAuthHeaders(), cache: "no-store" });
    if (!res.ok) throw new Error("Could not load evaluations");
    const evals = await res.json();

    if (!evals || evals.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="p-8 text-center text-slate-500">No evaluated answer copies found for current filters.</td></tr>`;
      return;
    }

    tbody.innerHTML = evals.map(ev => {
      const score = Number(ev.overall_score || 0).toFixed(1);
      const maxM = Number(ev.max_marks || 15);
      const pct = Number(ev.percentage || 0).toFixed(1);

      // Subject badge color
      const pUp = (ev.paper || "GS").toUpperCase();
      let badgeCls = "bg-slate-800 text-amber-300 border-slate-700";
      if (pUp.includes("GS1") || pUp.includes("GS-1")) {
        badgeCls = "bg-blue-500/15 text-blue-300 border-blue-500/30";
      } else if (pUp.includes("GS2") || pUp.includes("GS-2")) {
        badgeCls = "bg-purple-500/15 text-purple-300 border-purple-500/30";
      } else if (pUp.includes("GS3") || pUp.includes("GS-3")) {
        badgeCls = "bg-amber-500/15 text-amber-300 border-amber-500/30";
      } else if (pUp.includes("GS4") || pUp.includes("GS-4")) {
        badgeCls = "bg-rose-500/15 text-rose-300 border-rose-500/30";
      } else if (pUp.includes("ESSAY")) {
        badgeCls = "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";
      } else {
        badgeCls = "bg-indigo-500/15 text-indigo-300 border-indigo-500/30";
      }

      return `
        <tr class="hover:bg-slate-800/40 transition">
          <td class="p-3.5 font-mono text-[11px] text-slate-300 whitespace-nowrap">
            ${escapeHtml(ev.created_at || "")}
          </td>
          <td class="p-3.5 whitespace-nowrap">
            <span class="px-2.5 py-1 rounded-lg border font-mono font-bold text-xs ${badgeCls}">
              ${escapeHtml(ev.paper || "GS")} • ${maxM}M
            </span>
          </td>
          <td class="p-3.5">
            <div class="font-bold text-white text-xs">${escapeHtml(ev.user_name || "Aspirant")}</div>
            <div class="font-mono text-[11px] text-amber-400 select-all">${escapeHtml(ev.user_email || "")}</div>
          </td>
          <td class="p-3.5 max-w-md">
            <p class="text-xs text-slate-200 font-serif line-clamp-2" title="${escapeHtml(ev.question || '')}">${escapeHtml(ev.question || "UPSC Mains Answer Copy")}</p>
          </td>
          <td class="p-3.5 whitespace-nowrap">
            <span class="text-base font-extrabold text-emerald-400 font-mono">${score} / ${maxM}</span>
            <span class="text-[11px] text-slate-400 font-mono block">${pct}%</span>
          </td>
          <td class="p-3.5 text-right whitespace-nowrap">
            <button onclick="inspectCopy('${escapeHtml(ev.id)}')" class="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs shadow transition">
              👁️ Inspect Copy &amp; Evaluation
            </button>
          </td>
        </tr>
      `;
    }).join("");
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="6" class="p-8 text-center text-rose-400">Error loading evaluations: ${e.message}</td></tr>`;
  }
}

async function inspectCopy(evalId) {
  const modal = document.getElementById("copyInspectorModal");
  if (!modal) return;
  modal.classList.remove("hidden");

  document.getElementById("inspectQuestionTitle").textContent = "Loading answer sheet & evaluation...";
  document.getElementById("inspectPagesContainer").innerHTML = `<div class="p-8 text-center text-slate-400 text-xs">Loading candidate's handwritten pages...</div>`;

  try {
    const res = await fetch(`/api/admin/evaluation/${encodeURIComponent(evalId)}`, { headers: getAdminAuthHeaders() });
    if (!res.ok) throw new Error("Evaluation copy not found");
    const rec = await res.json();
    const ev = rec.evaluation || rec.evaluation_data || {};
    let pages = rec.pages || rec.page_images || ev._meta_pages || [];
    if (typeof pages === "string") {
      try { pages = JSON.parse(pages); } catch(e) { pages = [pages]; }
    }
    if (!Array.isArray(pages) || pages.length === 0) {
      if (rec.pages_json) {
        try { pages = JSON.parse(rec.pages_json); } catch(e){}
      }
    }
    if (!Array.isArray(pages) || pages.length === 0) {
      if (rec.file_url) pages = [rec.file_url];
      else if (rec.thumbnail) pages = [rec.thumbnail];
      else if (ev._meta_thumbnail) pages = [ev._meta_thumbnail];
      else if (ev.file_url) pages = [ev.file_url];
    }
    pages = (pages || []).filter(p => p && typeof p === "string" && p.trim().length > 5);

    // Header Meta
    const paper = rec.paper || ev.detected_paper || ev.detected_paper_display || "GS";
    const maxMarks = rec.max_marks || ev.max_marks || ev.detected_marks || 15;
    const score = Number(rec.overall_score ?? ev.overall_score ?? 0).toFixed(1);

    document.getElementById("inspectPaperBadge").textContent = `${paper} • ${maxMarks} Marks`;
    document.getElementById("inspectUserBadge").textContent = rec.user_email || ev._meta_user_email || "Aspirant";
    document.getElementById("inspectDateBadge").textContent = rec.created_at || ev.created_at || "";
    document.getElementById("inspectQuestionTitle").textContent = rec.question || ev.detected_question || "UPSC Mains Answer Copy";
    document.getElementById("inspectScoreValue").textContent = `${score} / ${maxMarks}`;

    // 1. Pages (Left Column)
    const pagesHtml = pages.length > 0
      ? pages.map((p, idx) => {
          const isPdf = p.toLowerCase().includes('.pdf');
          if (isPdf) {
            return `
              <div class="rounded-xl overflow-hidden border border-slate-700 bg-slate-950 space-y-2 p-3">
                <div class="flex items-center justify-between text-[11px] font-mono font-bold text-amber-300">
                  <span>Candidate Answer Sheet (PDF)</span>
                  <a href="${p}" target="_blank" class="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-bold">Open Full PDF ↗</a>
                </div>
                <iframe src="${p}" class="w-full h-[520px] rounded-lg border border-slate-800 bg-white"></iframe>
              </div>
            `;
          }
          return `
            <div class="rounded-xl overflow-hidden border border-slate-700 bg-slate-950 space-y-1 group">
              <div class="px-3 py-1.5 bg-slate-900 border-b border-slate-800 text-[11px] font-mono font-bold text-amber-300 flex items-center justify-between">
                <span>Page ${idx + 1} of ${pages.length}</span>
                <button onclick="openImageZoom('${p}')" class="text-[10px] text-amber-400 hover:underline cursor-pointer">🔍 Click to Enlarge</button>
              </div>
              <img src="${p}" alt="Page ${idx + 1}" onclick="openImageZoom('${p}')" class="w-full h-auto object-contain cursor-zoom-in group-hover:opacity-95 transition" onerror="this.parentElement.innerHTML='<div class="p-4 text-center text-xs text-slate-500">Image preview unavailable</div>'">
            </div>
          `;
        }).join("")
      : `<div class="p-6 rounded-xl bg-slate-950 border border-slate-800 text-slate-500 text-xs text-center">No page preview image stored for this record.</div>`;
    document.getElementById("inspectPagesContainer").innerHTML = pagesHtml;

    // 2. Executive Summary & Verdict
    const execSummary = ev.executive_summary || ev.examiner_overall_verdict || (ev.body_audit && ev.body_audit.overall_assessment) || "No executive summary recorded.";
    const verdict = ev.percentile_verdict || ev.score_band || "";
    document.getElementById("inspectExecSummary").innerHTML = `
      ${verdict ? `<div class="inline-block px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold font-mono text-[10.5px] mb-2">${escapeHtml(verdict)}</div>` : ""}
      <p class="text-xs text-slate-200 leading-relaxed">${escapeHtml(execSummary)}</p>
    `;

    // 3. Step Marking & Marks Arithmetic (Supports GS sub-parts & UPSC Essay Dimensions)
    const stepMarkingEl = document.getElementById("inspectStepMarking");
    if (stepMarkingEl) {
      if (ev.evaluation_dimensions && ev.evaluation_dimensions.length > 0) {
        stepMarkingEl.innerHTML = `
          <div class="mb-2 text-[11px] font-bold text-amber-400 uppercase tracking-wider flex items-center justify-between">
            <span>UPSC Essay 5-Pillar Rubric Breakdown</span>
            <span class="text-[10px] text-amber-400/80 font-mono">Total: ${maxMarks}M</span>
          </div>
          <div class="space-y-2">
            ${ev.evaluation_dimensions.map(d => `
              <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-bold text-amber-300 text-xs">${escapeHtml(d.name || d.dimension_id)}</span>
                  <span class="font-mono font-extrabold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 text-[11px] shrink-0">
                    +${Number(d.awarded_marks || 0).toFixed(1)} / ${Number(d.max_marks || 0).toFixed(1)}M
                  </span>
                </div>
                ${d.status ? `<span class="inline-block text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono font-bold">${escapeHtml(d.status)}</span>` : ""}
                ${d.feedback ? `<p class="text-[11px] text-slate-300 mt-1 leading-relaxed">${escapeHtml(d.feedback)}</p>` : ""}
              </div>
            `).join("")}
          </div>
        `;
      } else {
        const steps = ev.sub_part_step_marking || ev.subpart_marks_breakdown || [];
        if (steps.length > 0) {
          stepMarkingEl.innerHTML = steps.map((s, idx) => {
            const label = s.step_label || s.part_name || `Sub-Part ${idx + 1}`;
            const subHeading = s.sub_heading || s.analysis || "";
            const awarded = s.awarded !== undefined ? s.awarded : (s.marks_awarded !== undefined ? s.marks_awarded : 0);
            const max = s.max !== undefined ? s.max : (s.max_marks !== undefined ? s.max_marks : 0);
            const status = s.demand_status || "";
            const quote = s.quoted_written || "";
            return `
              <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-bold text-amber-300">${escapeHtml(label)}</span>
                  <span class="font-mono font-extrabold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 text-[11px] shrink-0">
                    +${Number(awarded).toFixed(1)} / ${Number(max).toFixed(1)}M
                  </span>
                </div>
                ${subHeading ? `<p class="text-[11px] text-slate-300">${escapeHtml(subHeading)}</p>` : ""}
                ${status ? `<span class="inline-block text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 font-mono">${escapeHtml(status)}</span>` : ""}
                ${quote ? `<p class="text-[10.5px] text-slate-400 italic bg-slate-950 p-1.5 rounded border border-slate-800/80">"${escapeHtml(quote)}"</p>` : ""}
              </div>
            `;
          }).join("");
        } else {
          stepMarkingEl.innerHTML = `<p class="text-slate-500 text-xs">No sub-part breakdown recorded.</p>`;
        }
      }
    }

    // 4. Point-by-Point Handwritten Audit (Supports Essay Argument Flow & GS Audits)
    const pbpContainer = document.getElementById("inspectPointByPointAudit");
    if (pbpContainer) {
      if (ev.argument_journey && ev.argument_journey.length > 0) {
        pbpContainer.innerHTML = `
          <div class="mb-2 text-[11px] font-bold text-indigo-400 uppercase tracking-wider">Essay Argument Journey & Flow</div>
          <div class="space-y-2">
            ${ev.argument_journey.map((st, idx) => `
              <div class="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="px-2 py-0.5 rounded bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 font-bold font-mono text-[10.5px]">
                    ${escapeHtml(st.page_role || `Stage ${idx + 1}`)}
                  </span>
                  ${st.status_label ? `<span class="text-[11px] font-bold text-amber-400 font-mono">${escapeHtml(st.status_label)}</span>` : ""}
                </div>
                <div class="text-xs font-bold text-white">${escapeHtml(st.stage_title || `Stage ${idx + 1}`)}</div>
                ${st.concise_summary ? `
                  <div class="text-[11px] text-slate-300 leading-relaxed">
                    <span class="text-amber-400 font-semibold">Summary:</span> ${escapeHtml(st.concise_summary)}
                  </div>
                ` : ""}
                ${st.verbatim_quote && st.verbatim_quote !== "..." ? `
                  <div class="text-[10.5px] text-slate-400 italic bg-slate-950 p-2 rounded border border-slate-800">
                    &ldquo;${escapeHtml(st.verbatim_quote)}&rdquo;
                  </div>
                ` : ""}
                ${st.transition_or_gap ? `
                  <div class="text-[10.5px] text-slate-400">
                    <span class="text-rose-400 font-semibold">Transition/Gap:</span> ${escapeHtml(st.transition_or_gap)}
                  </div>
                ` : ""}
              </div>
            `).join("")}
          </div>
        `;
      } else {
        const pbp = ev.point_by_point_audit || [];
        if (pbp.length > 0) {
          pbpContainer.innerHTML = pbp.map((p, idx) => `
            <div class="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <span class="px-2 py-0.5 rounded bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 font-bold font-mono text-[10.5px]">
                  ${escapeHtml(p.badge || `Page ${p.page || idx + 1}`)}
                </span>
                ${p.credit_badge ? `<span class="text-[11px] font-extrabold text-emerald-400">${escapeHtml(p.credit_badge)}</span>` : ""}
              </div>
              <div class="text-xs font-bold text-white">${escapeHtml(p.title || `Section ${idx + 1}`)}</div>
              ${p.what_you_wrote ? `
                <div class="text-[11px] text-slate-300 bg-slate-950 p-2 rounded-lg border border-slate-800">
                  <span class="text-amber-400 font-semibold">Candidate wrote:</span> &ldquo;${escapeHtml(p.what_you_wrote)}&rdquo;
                </div>
              ` : ""}
              ${p.examiner_verdict ? `
                <div class="text-[11px] text-slate-300 leading-relaxed">
                  <span class="text-emerald-400 font-semibold">Examiner Feedback:</span> ${escapeHtml(p.examiner_verdict)}
                </div>
              ` : ""}
            </div>
          `).join("");
        } else {
          pbpContainer.innerHTML = `<p class="text-slate-500 text-xs">No point-by-point audit recorded.</p>`;
        }
      }
    }

    // 5. Page-by-Page Margin Remarks (Supports visual_annotations & legacy page_annotations)
    const rawAnns = (ev.visual_annotations && ev.visual_annotations.length > 0)
      ? ev.visual_annotations
      : (ev.page_annotations || []);
    
    document.getElementById("inspectAnnotationsList").innerHTML = rawAnns.length > 0
      ? rawAnns.map((a, idx) => {
          const pg = a.page || a.page_number || (idx + 1);
          const tag = a.tag || a.type || "Annotation";
          const marks = a.marks_awarded || (a.sub_Part_score ? `+${a.sub_Part_score}M` : "");
          const remark = a.remark || a.text || a.comment || "";
          return `
            <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
              <div class="flex items-center justify-between gap-2">
                <span class="font-bold text-amber-300 font-mono text-[11px]">[Page ${pg} • ${escapeHtml(tag)}]</span>
                ${marks ? `<span class="font-mono text-emerald-400 font-bold text-xs shrink-0 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">${escapeHtml(String(marks))}</span>` : ""}
              </div>
              <p class="text-slate-200 text-[11px] leading-relaxed whitespace-pre-line">${escapeHtml(remark)}</p>
            </div>
          `;
        }).join("")
      : `<p class="text-slate-500 text-xs">No margin annotations recorded.</p>`;

    // 6. Strengths & Critical Gaps
    const bodyAudit = ev.body_audit || {};
    const strengthsArr = (Array.isArray(bodyAudit.strengths) && bodyAudit.strengths.length > 0)
      ? bodyAudit.strengths
      : ((ev.swot_analysis && ev.swot_analysis.strengths) || ev.strengths || []);
    
    const gapsArr = (Array.isArray(bodyAudit.critical_gaps) && bodyAudit.critical_gaps.length > 0)
      ? bodyAudit.critical_gaps
      : ((ev.swot_analysis && ev.swot_analysis.weaknesses) || ev.weaknesses || []);

    const missingDimsArr = Array.isArray(bodyAudit.missing_dimensions) ? bodyAudit.missing_dimensions : [];

    const strengthsHtml = strengthsArr.map(s => `<li class="text-emerald-300">✓ ${escapeHtml(s)}</li>`).join("");
    const gapsHtml = gapsArr.map(w => `<li class="text-rose-300">⚠ ${escapeHtml(w)}</li>`).join("");
    const dimsHtml = missingDimsArr.map(d => `<li class="text-amber-300">➔ ${escapeHtml(d)}</li>`).join("");

    document.getElementById("inspectStrengthsWeaknesses").innerHTML = (strengthsHtml || gapsHtml || dimsHtml)
      ? `<ul class="space-y-1.5">${strengthsHtml}${gapsHtml}${dimsHtml}</ul>`
      : `<p class="text-slate-500 text-xs">No specific strengths/gaps recorded.</p>`;

    // 7. Rubric Scores Breakdown (Supports GS Rubrics & Essay Intro/Body/Conclusion Audits)
    const rubricEl = document.getElementById("inspectRubricScores");
    if (rubricEl) {
      const rub = ev.rubric_scores || {};
      const rubKeys = Object.keys(rub);
      const introA = ev.intro_audit;
      const bodyA = ev.body_audit;
      const concA = ev.conclusion_audit;
      if (introA || bodyA || concA) {
        rubricEl.innerHTML = `
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center font-mono">
            <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
              <span class="text-[10px] text-slate-400 block uppercase font-bold">Intro (${escapeHtml(introA?.intro_archetype || "Hook")})</span>
              <span class="text-sm font-bold text-amber-300">${introA?.intro_score ?? 0} / ${introA?.intro_max ?? 20}M</span>
            </div>
            <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
              <span class="text-[10px] text-slate-400 block uppercase font-bold">Essay Body &amp; Argument Depth</span>
              <span class="text-sm font-bold text-amber-300">${bodyA?.body_score ?? 0} / ${bodyA?.body_max ?? 90}M</span>
            </div>
            <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
              <span class="text-[10px] text-slate-400 block uppercase font-bold">Conclusion (${escapeHtml(concA?.conclusion_archetype || "Synthesis")})</span>
              <span class="text-sm font-bold text-amber-300">${concA?.conclusion_score ?? 0} / ${concA?.conclusion_max ?? 15}M</span>
            </div>
          </div>
        `;
      } else if (rubKeys.length > 0) {
        rubricEl.innerHTML = `
          <div class="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center font-mono">
            <div class="p-2 rounded bg-slate-900 border border-slate-800">
              <span class="text-[10px] text-slate-400 block">Intro</span>
              <span class="text-xs font-bold text-amber-300">${rub.intro_score ?? 0} / ${rub.intro_max ?? 0}</span>
            </div>
            <div class="p-2 rounded bg-slate-900 border border-slate-800">
              <span class="text-[10px] text-slate-400 block">Core Demand</span>
              <span class="text-xs font-bold text-amber-300">${rub.core_demand_score ?? 0} / ${rub.core_demand_max ?? 0}</span>
            </div>
            <div class="p-2 rounded bg-slate-900 border border-slate-800">
              <span class="text-[10px] text-slate-400 block">Value Add</span>
              <span class="text-xs font-bold text-amber-300">${rub.value_add_score ?? 0} / ${rub.value_add_max ?? 0}</span>
            </div>
            <div class="p-2 rounded bg-slate-900 border border-slate-800">
              <span class="text-[10px] text-slate-400 block">Presentation</span>
              <span class="text-xs font-bold text-amber-300">${rub.presentation_score ?? 0} / ${rub.presentation_max ?? 0}</span>
            </div>
            <div class="p-2 rounded bg-slate-900 border border-slate-800">
              <span class="text-[10px] text-slate-400 block">Conclusion</span>
              <span class="text-xs font-bold text-amber-300">${rub.conclusion_score ?? 0} / ${rub.conclusion_max ?? 0}</span>
            </div>
          </div>
        `;
      } else {
        rubricEl.innerHTML = `<p class="text-slate-500 text-xs">No rubric scores recorded.</p>`;
      }
    }

    // 8. Topper Model Answer (New!)
    const modelAnsEl = document.getElementById("inspectModelAnswer");
    if (modelAnsEl) {
      if (ev.full_model_answer) {
        modelAnsEl.innerHTML = `
          <div class="text-xs text-slate-200 leading-relaxed whitespace-pre-line font-serif bg-slate-900/80 p-3 rounded-lg border border-slate-800 max-h-60 overflow-y-auto">
            ${escapeHtml(ev.full_model_answer)}
          </div>
        `;
      } else {
        modelAnsEl.innerHTML = `<p class="text-slate-500 text-xs">No model answer stored.</p>`;
      }
    }

    // 9. Transcribed Candidate Handwriting (New!)
    const transEl = document.getElementById("inspectTranscribedText");
    if (transEl) {
      if (ev.transcribed_text) {
        transEl.innerHTML = `
          <div class="text-xs text-slate-300 font-mono bg-slate-950 p-3 rounded-lg border border-slate-800 max-h-48 overflow-y-auto whitespace-pre-line">
            ${escapeHtml(ev.transcribed_text)}
          </div>
        `;
      } else {
        transEl.innerHTML = `<p class="text-slate-500 text-xs">No transcription stored.</p>`;
      }
    }

    safeCreateIcons();
  } catch (e) {
    document.getElementById("inspectQuestionTitle").textContent = `Error: ${e.message}`;
  }
}

function closeCopyInspector() {
  const modal = document.getElementById("copyInspectorModal");
  if (modal) modal.classList.add("hidden");
}

// -------------------------------------------------------------
// TAB 4: ASPIRANT FEEDBACK & RATINGS INBOX
// -------------------------------------------------------------
function setFeedbackFilter(filter) {
  feedbackFilterStatus = filter;
  ["all", "unresolved", "resolved"].forEach(f => {
    const btn = document.getElementById(`fbFilter_${f}`);
    if (btn) {
      if (f === filter) {
        btn.className = "px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-500 text-slate-950 transition";
      } else {
        btn.className = "px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-400 hover:text-white transition";
      }
    }
  });
  renderFeedbacks();
}

async function loadAdminFeedbacks() {
  const container = document.getElementById("feedbacksContainer");
  if (!container) return;

  try {
    const res = await fetch("/api/admin/feedbacks", { headers: getAdminAuthHeaders() });
    if (!res.ok) throw new Error("Could not load feedbacks");
    const list = await res.json();
    cachedFeedbacks = list || [];
    renderFeedbacks();
  } catch (e) {
    container.innerHTML = `<div class="col-span-2 p-8 text-center text-rose-400">Error loading feedbacks: ${e.message}</div>`;
  }
}

function renderFeedbacks() {
  const container = document.getElementById("feedbacksContainer");
  if (!container) return;

  let list = cachedFeedbacks || [];
  if (feedbackFilterStatus === "unresolved") {
    list = list.filter(f => !f.is_resolved);
  } else if (feedbackFilterStatus === "resolved") {
    list = list.filter(f => Boolean(f.is_resolved));
  }

  if (list.length === 0) {
    container.innerHTML = `<div class="col-span-2 p-8 text-center text-slate-500 bg-slate-900/40 rounded-2xl border border-slate-800 font-sans">No feedbacks matching current filter.</div>`;
    return;
  }

  container.innerHTML = list.map(fb => {
    const stars = "★".repeat(fb.rating || 5) + "☆".repeat(5 - (fb.rating || 5));
    const hasShot = Boolean(fb.screenshot_data && fb.screenshot_data.startsWith("data:image"));
    const isResolved = Boolean(fb.is_resolved);

    return `
      <div class="p-5 rounded-2xl bg-slate-900/90 border ${isResolved ? 'border-slate-800/80 opacity-75' : 'border-slate-800 border-l-4 border-l-amber-500'} space-y-3 shadow-sm">
        <div class="flex items-start justify-between gap-2">
          <div>
            <div class="flex items-center space-x-2">
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 uppercase tracking-wider">
                ${escapeHtml(fb.category || "Feedback")}
              </span>
              ${isResolved ? `
                <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">✓ Resolved</span>
              ` : `
                <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">Open</span>
              `}
            </div>
            <h4 class="font-bold text-white text-xs mt-1.5">${escapeHtml(fb.user_name || "UPSC Aspirant")} <span class="text-slate-400 font-mono font-normal">(${escapeHtml(fb.user_email || "Anonymous")})</span></h4>
          </div>
          <div class="text-right">
            <span class="text-amber-400 font-mono text-sm tracking-widest block">${stars}</span>
            <div class="mt-1 space-x-2">
              ${isResolved ? `
                <button onclick="resolveFeedback('${fb.id}', false)" class="text-[10.5px] text-slate-400 hover:text-white font-semibold">↺ Reopen</button>
              ` : `
                <button onclick="resolveFeedback('${fb.id}', true)" class="text-[10.5px] text-emerald-400 hover:underline font-semibold">✓ Mark Resolved</button>
              `}
            </div>
          </div>
        </div>
        <p class="text-xs text-slate-200 leading-relaxed bg-slate-950/80 p-3.5 rounded-xl border border-slate-800/90 font-sans select-text">
          "${escapeHtml(fb.message)}"
        </p>
        ${hasShot ? `
          <div class="pt-1">
            <span class="text-[10px] font-mono uppercase tracking-wider text-amber-400 block mb-1.5">📸 Attached Screenshot:</span>
            <img src="${fb.screenshot_data}" alt="Screenshot" onclick="openImageZoom('${fb.screenshot_data}')" class="w-full max-h-56 object-contain rounded-xl border border-slate-700 bg-slate-950 p-1 cursor-zoom-in hover:opacity-95 transition">
          </div>
        ` : ""}
        <div class="flex items-center justify-between pt-1 text-[10.5px] font-mono text-slate-500">
          <div>
            ${fb.user_email && fb.user_email.includes('@') && !fb.user_email.includes('anonymous') ? `
              <a href="mailto:${encodeURIComponent(fb.user_email)}?subject=Regarding%20your%20Cooked%20Mains%20feedback" class="text-amber-400 hover:underline font-sans">✉️ Reply via Email</a>
            ` : ""}
          </div>
          <div>Submitted: ${escapeHtml(fb.created_at || "")}</div>
        </div>
      </div>
    `;
  }).join("");
}

async function resolveFeedback(feedbackId, resolved) {
  try {
    const res = await fetch(`/api/admin/feedback/${encodeURIComponent(feedbackId)}/resolve`, {
      method: "POST",
      headers: getAdminAuthHeaders(),
      body: JSON.stringify({ resolved: Boolean(resolved) })
    });
    if (!res.ok) throw new Error("Could not update feedback status");
    // Update local cache
    const item = cachedFeedbacks.find(f => String(f.id) === String(feedbackId));
    if (item) item.is_resolved = resolved ? 1 : 0;
    renderFeedbacks();
    loadAdminStats();
  } catch (e) {
    alert("Error updating feedback: " + e.message);
  }
}

// -------------------------------------------------------------
// TAB 5: UPI PAYMENT ORDERS & PLAN APPROVALS
// -------------------------------------------------------------
async function loadAdminTransactions() {
  const tbody = document.getElementById("ordersTableBody");
  if (!tbody) return;
  const statusSel = document.getElementById("ordersStatusFilter");
  const status = statusSel ? statusSel.value : "all";

  try {
    const res = await fetch(`/api/admin/transactions?status=${encodeURIComponent(status)}`, { headers: getAdminAuthHeaders() });
    if (!res.ok) throw new Error("Could not load transactions");
    const txs = await res.json();

    if (!txs || txs.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="p-8 text-center text-slate-500">No payment orders found.</td></tr>`;
      return;
    }

    tbody.innerHTML = txs.map(tx => {
      const isPending = tx.status === "pending";
      const isApproved = tx.status === "approved";
      let statusBadge = `<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-700">${escapeHtml(tx.status || 'unknown')}</span>`;
      if (isPending) {
        statusBadge = `<span class="px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">⏳ Pending Approval</span>`;
      } else if (isApproved) {
        statusBadge = `<span class="px-2.5 py-1 rounded-full text-[10.5px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">✓ Approved &amp; Credited</span>`;
      }

      return `
        <tr class="hover:bg-slate-800/40 transition">
          <td class="p-3.5 font-mono text-[11px] text-slate-300 whitespace-nowrap">
            ${escapeHtml(tx.created_at || "")}
          </td>
          <td class="p-3.5 font-mono text-xs text-white select-all">
            ${escapeHtml(tx.user_email || "")}
          </td>
          <td class="p-3.5 font-bold text-amber-300 text-xs">
            ${escapeHtml(tx.plan_tier || "Pro Tier")}
          </td>
          <td class="p-3.5 font-mono font-extrabold text-sm text-emerald-400">
            ₹${Number(tx.amount || 0)}
          </td>
          <td class="p-3.5 font-mono text-xs text-sky-300 select-all font-bold">
            ${escapeHtml(tx.utr_number || "—")}
          </td>
          <td class="p-3.5">
            ${statusBadge}
          </td>
          <td class="p-3.5 text-right whitespace-nowrap space-x-1.5">
            ${isPending ? `
              <button onclick="approveTransaction('${escapeHtml(tx.id)}')" class="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow transition">
                ✓ Approve &amp; Credit
              </button>
              <button onclick="rejectTransaction('${escapeHtml(tx.id)}')" class="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500 text-rose-300 hover:text-white font-semibold text-xs border border-rose-500/30 transition">
                ✕ Reject
              </button>
            ` : `
              <span class="text-[11px] text-slate-500 font-mono">${escapeHtml(tx.admin_notes || "Processed")}</span>
            `}
          </td>
        </tr>
      `;
    }).join("");
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" class="p-8 text-center text-rose-400">Error loading orders: ${err.message}</td></tr>`;
  }
}

async function approveTransaction(txId) {
  if (!confirm("Are you sure you want to approve this UPI payment and credit the aspirant?")) return;
  try {
    const res = await fetch("/api/admin/transaction/approve", {
      method: "POST",
      headers: getAdminAuthHeaders(),
      body: JSON.stringify({ tx_id: txId, notes: "Approved by Founder via Command Center" })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Approval failed");
    alert("✓ " + (data.message || "Order approved!"));
    loadAdminTransactions();
    loadAdminStats();
    loadAspirants();
  } catch (err) {
    alert("Error: " + err.message);
  }
}

async function rejectTransaction(txId) {
  const reason = prompt("Enter rejection reason (optional):", "Invalid UTR / Payment not received");
  if (reason === null) return;
  try {
    const res = await fetch("/api/admin/transaction/reject", {
      method: "POST",
      headers: getAdminAuthHeaders(),
      body: JSON.stringify({ tx_id: txId, notes: reason })
    });
    if (!res.ok) throw new Error("Rejection failed");
    alert("Order rejected.");
    loadAdminTransactions();
  } catch (err) {
    alert("Error: " + err.message);
  }
}

// -------------------------------------------------------------
// TAB 6: SECURITY & SETTINGS
// -------------------------------------------------------------
async function loadAdminSettings() {
  try {
    const res = await fetch("/api/admin/settings", { headers: getAdminAuthHeaders() });
    if (!res.ok) return;
    const data = await res.json();
    const upiInp = document.getElementById("settingsUpiIdInput");
    if (upiInp && data.admin_upi_id) upiInp.value = data.admin_upi_id;
  } catch (e) {
    console.warn("Could not load settings:", e);
  }
}

async function updateAdminUpiId(e) {
  if (e) e.preventDefault();
  const upiInp = document.getElementById("settingsUpiIdInput");
  const msgEl = document.getElementById("upiChangeMsg");
  const upiId = (upiInp ? upiInp.value : "").trim();

  try {
    const res = await fetch("/api/admin/settings/upi", {
      method: "POST",
      headers: getAdminAuthHeaders(),
      body: JSON.stringify({ upi_id: upiId })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Could not save UPI ID");
    if (msgEl) {
      msgEl.textContent = `✓ UPI ID updated to ${data.admin_upi_id}!`;
      msgEl.className = "block text-xs py-2 px-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-semibold";
    }
  } catch (err) {
    if (msgEl) {
      msgEl.textContent = `Error: ${err.message}`;
      msgEl.className = "block text-xs py-2 px-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400";
    }
  }
}

async function changeAdminPassword(e) {
  if (e) e.preventDefault();
  const currentPin = (document.getElementById("currentPinInput")?.value || "").trim();
  const newPin = (document.getElementById("newPinInput")?.value || "").trim();
  const confirmPin = (document.getElementById("confirmPinInput")?.value || "").trim();
  const msgEl = document.getElementById("passwordChangeMsg");

  if (msgEl) msgEl.className = "hidden";

  if (newPin !== confirmPin) {
    if (msgEl) {
      msgEl.textContent = "New password and confirmation do not match.";
      msgEl.className = "block text-xs py-2 px-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400 font-medium";
    }
    return;
  }

  try {
    const res = await fetch("/api/admin/settings/password", {
      method: "POST",
      headers: getAdminAuthHeaders(),
      body: JSON.stringify({ current_pin: currentPin, new_pin: newPin })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Could not update password");

    if (data.token) {
      adminToken = data.token;
      localStorage.setItem("mainsmentor_admin_token", adminToken);
    }

    document.getElementById("currentPinInput").value = "";
    document.getElementById("newPinInput").value = "";
    document.getElementById("confirmPinInput").value = "";

    if (msgEl) {
      msgEl.textContent = "✓ Master password updated! Use your new password next time you log in.";
      msgEl.className = "block text-xs py-2 px-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-semibold";
    }
  } catch (err) {
    if (msgEl) {
      msgEl.textContent = `Error: ${err.message}`;
      msgEl.className = "block text-xs py-2 px-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400 font-medium";
    }
  }
}

// -------------------------------------------------------------
// IMAGE LIGHTBOX ZOOM
// -------------------------------------------------------------
function openImageZoom(src) {
  const modal = document.getElementById("imageZoomModal");
  const img = document.getElementById("imageZoomTarget");
  if (!modal || !img) return;
  img.src = src;
  modal.classList.remove("hidden");
  safeCreateIcons();
}

function closeImageZoom() {
  const modal = document.getElementById("imageZoomModal");
  if (modal) modal.classList.add("hidden");
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
