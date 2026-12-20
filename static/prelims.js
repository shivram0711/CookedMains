/**
 * CookedMains Prelims Dashboard & 1-at-a-time Question Player
 * SuperKalam-Style Sidebar, Dashboard Overview & Zero-Scroll Focus Mode
 * Phase 4: Adaptive UPSC Prelims Mock Test Generator & Forensic Scorecard
 */
(function () {
  'use strict';

  const STORAGE_KEYS = {
    ANSWERS: 'cookedmains_prelims_answers_v1',
    MISTAKES: 'cookedmains_prelims_mistakes_v1',
    CUSTOM_MISTAKES: 'cookedmains_custom_mistakes_v1',
    FLAGGED: 'cookedmains_prelims_flagged_v1',
    ACTIVITY: 'cookedmains_prelims_activity_v1',
    TARGET: 'cookedmains_prelims_target_v1',
    MOCKS: 'cookedmains_mock_history_v1',
    LEAK_TAGS: 'cookedmains_prelims_leak_tags_v1',
    MISTAKE_STATS: 'cookedmains_prelims_mistake_stats_v1'
  };

  function getStorageScopeSuffix() {
    try {
      const email = STATE && STATE.user && STATE.user.email
        ? STATE.user.email
        : (() => {
            const raw = sessionStorage.getItem("mainsmentor_user") || localStorage.getItem("mainsmentor_user");
            if (!raw) return '';
            const u = JSON.parse(raw);
            return (u && u.email) ? u.email : '';
          })();
      if (email) {
        return String(email).trim().toLowerCase().replace(/[^a-z0-9@._-]/g, '_');
      }
    } catch (e) {}
    return 'guest';
  }

  function scopedKey(baseKey) {
    return `${baseKey}__${getStorageScopeSuffix()}`;
  }

  function readScopedStorage(baseKey) {
    const sk = scopedKey(baseKey);
    const val = localStorage.getItem(sk);
    if (val !== null) return val;
    // One-time safe migration ONLY if signed-in user matches bound email (never leak to Guest!)
    const scope = getStorageScopeSuffix();
    if (scope !== 'guest') {
      try {
        const bound = (localStorage.getItem("cookedmains_bound_email") || "").trim().toLowerCase();
        if (bound && bound === scope) {
          const legacyVal = localStorage.getItem(baseKey);
          if (legacyVal !== null) {
            localStorage.setItem(sk, legacyVal);
            return legacyVal;
          }
        }
      } catch (e) {}
    }
    return null;
  }

  function writeScopedStorage(baseKey, val) {
    try {
      localStorage.setItem(scopedKey(baseKey), val);
    } catch (e) {}
  }

  function removeScopedStorage(baseKey) {
    try {
      localStorage.removeItem(scopedKey(baseKey));
    } catch (e) {}
  }

  const STATE = {
    pyqs: [],
    ca_pyqs: [],
    activeSubject: 'all',
    activeYear: 'all',
    matrixSearchQuery: '',
    matrixSelectedYear: 'all',
    matrixSelectedSubject: 'all',
    vaultMode: 'subject', // 'subject' | 'year' | 'ca'
    vaultSelectedSubject: 'all',
    vaultSelectedYear: 'all',
    vaultSelectedCaMonth: 'all',
    vaultSelectedDifficulty: 'all',
    vaultSearchQuery: '',
    caArenaSelectedMonth: 'all',
    caArenaSearchQuery: '',
    vaultExpandedQuestions: new Set(),
    vaultPageSize: 25,
    vaultDisplayedCount: 25,
    matrixPageSize: 20,
    pyqMap: {},
    searchQuery: '',
    viewMode: 'dashboard', // 'dashboard' | 'player' | 'report'
    playerIndex: 0,
    playerQuestions: [],
    stagedSelection: null,
    slicedStatements: {}, // { [qId]: { [stmtNum]: true/false } }
    answers: {}, // { [qId]: { selectedIndex, isCorrect, timestamp, reason } }
    mistakes: new Set(),
    customMistakes: {}, // { [qId]: questionObject }
    mistakeStats: {}, // { [qId]: { repeatCount, correctedCount, lastResult, lastWrongIndex, lastAttemptedAt } }
    flagged: new Set(),
    leakTags: {}, // { [qId]: 'concept' | 'silly' | 'elimination' | 'memory' }
    mistakesFilter: 'all',
    currentConfidence: 'sure', // 'sure' | 'fifty' | 'wild'
    activeStrategy: null, // { isActive, targetTotal, targetSure, targetFifty, targetWild, plannedNet, counts: { sure, fifty, wild } }
    activity: {
      mcqCount: 0,
      correctCount: 0,
      mainsCount: 0
    },
    // Phase 4: Mock Test Engine State
    isExamMode: false,
    isReviewMode: false,
    currentTest: null, // { id, title, format, durationSeconds, remainingSeconds, totalQuestions, startTime, mode }
    testAnswers: {}, // { [qId]: selectedOptionIndex }
    testResults: null, // computed scorecard object
    examTimerInterval: null,
    mockHistory: [],
    language: localStorage.getItem('cm_prelims_lang') || 'en',
    theme: localStorage.getItem('mainsmentor_theme') || 'dark',
    userName: localStorage.getItem('cm_aspirant_name') || 'Aspirant',
    user: null
  };

  // Load Persisted LocalStorage Data (strictly isolated per signed-in user or Guest)
  function resetInMemoryUserState() {
    STATE.answers = {};
    STATE.mistakes = new Set();
    STATE.customMistakes = {};
    STATE.mistakeStats = {};
    STATE.flagged = new Set();
    STATE.leakTags = {};
    STATE.slicedStatements = {};
    STATE.selectedActivityDate = null;
    STATE.activity = { mcqCount: 0, correctCount: 0, mainsCount: 0 };
    STATE.mockHistory = [];
  }

  function loadPersistedState(skipAuthInit = false) {
    if (!skipAuthInit) {
      initAuthSession();
    }
    resetInMemoryUserState();
    try {
      const savedAnswers = readScopedStorage(STORAGE_KEYS.ANSWERS);
      if (savedAnswers) STATE.answers = JSON.parse(savedAnswers);

      const savedMistakes = readScopedStorage(STORAGE_KEYS.MISTAKES);
      if (savedMistakes) STATE.mistakes = new Set(JSON.parse(savedMistakes));
      const savedCustomMistakes = readScopedStorage(STORAGE_KEYS.CUSTOM_MISTAKES);
      if (savedCustomMistakes) { try { STATE.customMistakes = JSON.parse(savedCustomMistakes); } catch (e) { STATE.customMistakes = {}; } }

      const savedFlagged = readScopedStorage(STORAGE_KEYS.FLAGGED);
      if (savedFlagged) STATE.flagged = new Set(JSON.parse(savedFlagged));

      const savedActivity = readScopedStorage(STORAGE_KEYS.ACTIVITY);
      if (savedActivity) STATE.activity = JSON.parse(savedActivity);

      const savedMocks = readScopedStorage(STORAGE_KEYS.MOCKS);
      if (savedMocks) {
        const parsedMocks = JSON.parse(savedMocks);
        STATE.mockHistory = Array.isArray(parsedMocks) ? deduplicateMockHistory(parsedMocks) : [];
      }
      const savedTags = readScopedStorage(STORAGE_KEYS.LEAK_TAGS);
      if (savedTags) {
        const parsedTags = JSON.parse(savedTags);
        STATE.leakTags = (parsedTags && typeof parsedTags === 'object' && !Array.isArray(parsedTags)) ? parsedTags : {};
      }
      const savedMistakeStats = readScopedStorage(STORAGE_KEYS.MISTAKE_STATS);
      if (savedMistakeStats) {
        const parsedStats = JSON.parse(savedMistakeStats);
        STATE.mistakeStats = (parsedStats && typeof parsedStats === 'object' && !Array.isArray(parsedStats)) ? parsedStats : {};
      }
    } catch (e) {
      console.warn('Error loading persisted state:', e);
    }
    syncFromCloudIfLoggedIn();
  }

  function refreshAllUserScopedUI() {
    try { if (typeof updateDashboardActivity === 'function') updateDashboardActivity(); } catch (e) {}
    try { if (typeof renderDashboardMockHistory === 'function') renderDashboardMockHistory(); } catch (e) {}
    try { if (typeof updateSubTopicHeatmap === 'function') updateSubTopicHeatmap(); } catch (e) {}
    try { if (typeof updateTargetSprint === 'function') updateTargetSprint(); } catch (e) {}
    try { if (typeof updateDailyMissionCard === 'function') updateDailyMissionCard(); } catch (e) {}
    try { if (typeof updateProgressTrackerBadge === 'function') updateProgressTrackerBadge(); } catch (e) {}
    try { if (typeof renderMistakesModal === 'function') renderMistakesModal(); } catch (e) {}
    try {
      const cnt = STATE.mistakes ? STATE.mistakes.size : 0;
      const sideBadge = document.getElementById('sidebarMistakesBadge');
      if (sideBadge) {
        sideBadge.textContent = cnt;
      }
      const badge = document.getElementById('mistakesCountBadge');
      if (badge) {
        badge.textContent = cnt;
        badge.classList.toggle('hidden', cnt === 0);
      }
      const modalBadge = document.getElementById('modalMistakesCountBadge');
      if (modalBadge) {
        modalBadge.textContent = cnt + ' Questions Recorded';
      }
      const remBadge = document.getElementById('mockRemedialMistakesCount');
      if (remBadge) {
        remBadge.textContent = cnt + ' Logged Mistakes';
      }
    } catch (e) {}
  }

  function resetAndReloadScopedState() {
    loadPersistedState(true);
    refreshAllUserScopedUI();
  }

  let _prelimsCloudSyncTimer = null;
  function debouncedCloudSync() {
    if (!STATE.user || !STATE.user.email) return;
    if (_prelimsCloudSyncTimer) clearTimeout(_prelimsCloudSyncTimer);
    _prelimsCloudSyncTimer = setTimeout(async function () {
      try {
        const payload = {
          email: STATE.user.email,
          data: {
            answers: STATE.answers,
            mistakes: Array.from(STATE.mistakes || []),
            flagged: Array.from(STATE.flagged || []),
            activity: STATE.activity,
            mockHistory: STATE.mockHistory,
            leakTags: STATE.leakTags || {}
          }
        };
        await fetch('/api/prelims/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      } catch (err) {
        console.warn('Prelims cloud sync background save error:', err);
      }
    }, 1500);
  }

  let _prelimsCloudSyncedEmail = null;
  async function syncFromCloudIfLoggedIn(force = false) {
    if (!STATE.user || !STATE.user.email) return;
    if (!force && _prelimsCloudSyncedEmail === STATE.user.email) return;
    _prelimsCloudSyncedEmail = STATE.user.email;
    try {
      const res = await fetch('/api/prelims/sync?email=' + encodeURIComponent(STATE.user.email));
      if (!res.ok) return;
      const json = await res.json();
      if (json.status === 'success' && json.data) {
        const cloudData = json.data;
        let changed = false;
        if (cloudData.answers && typeof cloudData.answers === 'object') {
          STATE.answers = Object.assign({}, cloudData.answers, STATE.answers);
          changed = true;
        }
        if (Array.isArray(cloudData.mistakes)) {
          cloudData.mistakes.forEach(function (m) { STATE.mistakes.add(m); });
          changed = true;
        }
        if (Array.isArray(cloudData.flagged)) {
          cloudData.flagged.forEach(function (f) { STATE.flagged.add(f); });
          changed = true;
        }
        if (Array.isArray(cloudData.mockHistory) && cloudData.mockHistory.length > 0) {
          const existingIds = new Set(STATE.mockHistory.map(function (m) { return m.id || m.testId || m.timestamp; }));
          cloudData.mockHistory.forEach(function (m) {
            const id = m.id || m.testId || m.timestamp;
            if (!existingIds.has(id)) {
              STATE.mockHistory.push(m);
              existingIds.add(id);
              changed = true;
            }
          });
        }
        if (cloudData.leakTags && typeof cloudData.leakTags === 'object') {
          STATE.leakTags = Object.assign({}, cloudData.leakTags, STATE.leakTags || {});
          changed = true;
        }
        if (changed) {
          try {
            writeScopedStorage(STORAGE_KEYS.ANSWERS, JSON.stringify(STATE.answers));
            writeScopedStorage(STORAGE_KEYS.MISTAKES, JSON.stringify(Array.from(STATE.mistakes)));
            if (STATE.customMistakes) writeScopedStorage(STORAGE_KEYS.CUSTOM_MISTAKES, JSON.stringify(STATE.customMistakes));
            writeScopedStorage(STORAGE_KEYS.FLAGGED, JSON.stringify(Array.from(STATE.flagged)));
            writeScopedStorage(STORAGE_KEYS.MOCKS, JSON.stringify(STATE.mockHistory));
            writeScopedStorage(STORAGE_KEYS.LEAK_TAGS, JSON.stringify(STATE.leakTags || {}));
          } catch (e) {}
          refreshAllUserScopedUI();
        }
      }
    } catch (err) {
      console.warn('Prelims cloud sync load error:', err);
    }
  }

  function persistState() {
    try {
      writeScopedStorage(STORAGE_KEYS.ANSWERS, JSON.stringify(STATE.answers));
      writeScopedStorage(STORAGE_KEYS.MISTAKES, JSON.stringify(Array.from(STATE.mistakes)));
      if (STATE.customMistakes) writeScopedStorage(STORAGE_KEYS.CUSTOM_MISTAKES, JSON.stringify(STATE.customMistakes));
      writeScopedStorage(STORAGE_KEYS.FLAGGED, JSON.stringify(Array.from(STATE.flagged)));
      writeScopedStorage(STORAGE_KEYS.ACTIVITY, JSON.stringify(STATE.activity));
      writeScopedStorage(STORAGE_KEYS.MOCKS, JSON.stringify(STATE.mockHistory));
      writeScopedStorage(STORAGE_KEYS.LEAK_TAGS, JSON.stringify(STATE.leakTags || {}));
      writeScopedStorage(STORAGE_KEYS.MISTAKE_STATS, JSON.stringify(STATE.mistakeStats || {}));
    } catch (e) {}
    debouncedCloudSync();
  }

  // Theme Handling
  function initTheme() {
    if (STATE.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    const themeLabel = document.getElementById('sidebarThemeLabel');
    if (themeLabel) themeLabel.textContent = STATE.theme === 'dark' ? 'Dark' : 'Light';
    const themeIcon = document.getElementById('sidebarThemeIcon');
    if (themeIcon) themeIcon.textContent = STATE.theme === 'dark' ? '🌙' : '☀️';
  }

  function toggleTheme() {
    STATE.theme = STATE.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('mainsmentor_theme', STATE.theme);
    initTheme();
    if (window.__GEO_ATLAS__ && typeof window.__GEO_ATLAS__.refreshTheme === 'function') {
      window.__GEO_ATLAS__.refreshTheme();
    }
  }

  function updateLangUI() {
    const langLabel = document.getElementById('sidebarLangLabel');
    if (langLabel) langLabel.textContent = STATE.language === 'hi' ? 'हिंदी' : 'English';
  }

  // Toast Helper (Top-Center floating badge with optional 1-click Undo action)
  function showToast(msg, actionLabel, onAction) {
    const toast = document.getElementById('toastNotification');
    const msgEl = document.getElementById('toastMessage');
    const undoBtn = document.getElementById('toastUndoBtn');
    if (!toast || !msgEl) return;
    msgEl.textContent = msg;
    if (undoBtn) {
      if (actionLabel && typeof onAction === 'function') {
        undoBtn.textContent = actionLabel;
        undoBtn.classList.remove('hidden');
        undoBtn.onclick = function () {
          undoBtn.classList.add('hidden');
          toast.classList.add('-translate-y-16', 'opacity-0', 'pointer-events-none');
          toast.classList.remove('translate-y-0', 'opacity-100');
          onAction();
        };
      } else {
        undoBtn.classList.add('hidden');
        undoBtn.onclick = null;
      }
    }
    toast.classList.remove('-translate-y-16', '-translate-y-14', '-translate-y-10', 'opacity-0', 'pointer-events-none');
    toast.classList.add('translate-y-0', 'opacity-100');
    if (window._cmToastTimeout) clearTimeout(window._cmToastTimeout);
    window._cmToastTimeout = setTimeout(() => {
      toast.classList.add('-translate-y-16', 'opacity-0', 'pointer-events-none');
      toast.classList.remove('translate-y-0', 'opacity-100');
      if (undoBtn) undoBtn.classList.add('hidden');
    }, (actionLabel && typeof onAction === 'function') ? 4500 : 2200);
  }

  // View Switcher (Dashboard vs Question Player Focus Mode vs Forensic Scorecard)
  function updateSidebarActive(activeId) {
    document.querySelectorAll('.sidebar-nav-item').forEach(function(item) {
      if (item.id === activeId) {
        item.classList.add('active', 'bg-amber-500/15', 'text-amber-900', 'dark:text-amber-400', 'border-amber-500/30');
        item.classList.remove('text-slate-700', 'dark:text-slate-400', 'border-transparent');
      } else {
        item.classList.remove('active', 'bg-amber-500/15', 'text-amber-900', 'dark:text-amber-400', 'border-amber-500/30');
        item.classList.add('text-slate-700', 'dark:text-slate-400', 'border-transparent');
      }
    });
  }

  // Helper to resolve origin section and human-friendly labels
  function getPreviousSectionInfo() {
    let prev = STATE.previousView;
    if (!prev) {
      const p = (typeof window !== 'undefined' && window.location && window.location.pathname ? window.location.pathname : '').toLowerCase();
      if (p.includes('/current-affairs')) prev = 'current_affairs';
      else if (p.includes('/geo-atlas') || p.includes('/places-in-news')) prev = 'geo_atlas';
      else if (p.includes('/pyqs')) prev = 'vault';
      else if (p.includes('/csat')) prev = 'csat';
      else prev = 'dashboard';
      STATE.previousView = prev;
    }

    if (prev === 'current_affairs' || prev === 'ca') {
      return { id: 'current_affairs', name: 'Current Affairs Arena', shortName: 'Current Affairs', path: '/prelims/current-affairs' };
    }
    if (prev === 'geo_atlas') {
      return { id: 'geo_atlas', name: 'Geo & Map Atlas', shortName: 'Geo Atlas', path: '/prelims/geo-atlas' };
    }
    if (prev === 'vault') {
      return { id: 'vault', name: 'Prelims PYQ Vault', shortName: 'PYQ Vault', path: '/prelims/pyqs' };
    }
    if (prev === 'mistakes') {
      return { id: 'mistakes', name: 'Mistakes Notebook', shortName: 'Mistakes', path: null };
    }
    if (prev === 'csat') {
      return { id: 'csat', name: 'CSAT Practice', shortName: 'CSAT Practice', path: '/prelims/csat' };
    }
    if (prev === 'cutoff_ev') {
      return { id: 'cutoff_ev', name: 'EV Optimizer', shortName: 'EV Optimizer', path: '/prelims/cutoff-calculator' };
    }
    return { id: 'dashboard', name: 'Prelims Dashboard', shortName: 'Dashboard', path: '/prelims' };
  }

  window.returnToPreviousSection = function () {
    const info = getPreviousSectionInfo();
    switchViewMode(info.id);
    if (info.path && typeof window !== 'undefined' && window.history && window.history.replaceState) {
      window.history.replaceState({}, '', info.path);
    }
  };

  function updatePlayerExitButton() {
    const info = getPreviousSectionInfo();
    const exitBtnText = document.getElementById('exitPlayerBtnText');
    const exitModalBtnText = document.getElementById('confirmExitPracticeBtnText');
    if (exitBtnText) {
      exitBtnText.textContent = 'Back to ' + info.shortName;
    }
    if (exitModalBtnText) {
      exitModalBtnText.textContent = 'Leave Practice & Return to ' + info.shortName;
    }
  }

  function getUrlForViewMode(mode) {
    if (mode === 'vault') return '/prelims/pyqs';
    if (mode === 'current_affairs' || mode === 'ca') return '/prelims/current-affairs';
    if (mode === 'geo_atlas') return '/prelims/geo-atlas';
    if (mode === 'csat') return '/prelims/csat';
    if (mode === 'cutoff_ev') return '/prelims/cutoff-calculator';
    if (mode === 'progress' || mode === 'progress_tracker') return '/prelims#progress';
    if (mode === 'mistakes') return '/prelims#mistakes';
    if (mode === 'player') return '/prelims#practice';
    if (mode === 'report') return '/prelims#report';
    return '/prelims';
  }

  function switchViewMode(mode, skipHistory) {
    if (!STATE.user && (mode === 'mistakes' || mode === 'csat' || mode === 'cutoff')) {
      openFreemiumGateModal(mode);
      return;
    }

    // Auto-save any active player session before navigating away via sidebar or Back
    if (STATE.viewMode === 'player' && mode !== 'player' && mode !== 'report' && !STATE.isReviewMode) {
      if (typeof saveInProgressSession === 'function') saveInProgressSession();
    }

    // Track previous non-player, non-report section
    if (STATE.viewMode && STATE.viewMode !== 'player' && STATE.viewMode !== 'report' && STATE.viewMode !== mode) {
      STATE.previousView = STATE.viewMode;
    } else if (!STATE.previousView) {
      const p = (typeof window !== 'undefined' && window.location && window.location.pathname ? window.location.pathname : '').toLowerCase();
      if (p.includes('/current-affairs')) STATE.previousView = 'current_affairs';
      else if (p.includes('/geo-atlas') || p.includes('/places-in-news')) STATE.previousView = 'geo_atlas';
      else if (p.includes('/pyqs')) STATE.previousView = 'vault';
      else if (p.includes('/csat')) STATE.previousView = 'csat';
      else STATE.previousView = 'dashboard';
    }

    const prevMode = STATE.viewMode;
    STATE.viewMode = mode;

    // Push browser history state (or replace modal state) so mobile Back steps back cleanly
    if (!skipHistory && typeof window !== 'undefined' && window.history && prevMode !== mode) {
      try {
        if (window.history.state && window.history.state.prelimsModal && window.history.replaceState) {
          window.history.replaceState({ prelimsView: mode }, '', getUrlForViewMode(mode));
        } else if (window.history.pushState) {
          window.history.pushState({ prelimsView: mode }, '', getUrlForViewMode(mode));
        }
      } catch (err) {}
    }

    if (typeof sendPrelimsHeartbeat === 'function') {
      sendPrelimsHeartbeat(mode);
    }
    const dashView = document.getElementById('dashboardOverviewView');
    const playerView = document.getElementById('questionPlayerView');
    const reportView = document.getElementById('mockReportView');
    const vaultView = document.getElementById('prelimsPyqVaultView');
    const mistakesView = document.getElementById('mistakesNotebookView');
    const cutoffEvView = document.getElementById('cutoffEVSimulatorView');
    const csatView = document.getElementById('csatPracticeView');
    const caView = document.getElementById('prelimsCurrentAffairsView');
    const geoAtlasView = document.getElementById('geoAtlasView');
    const trackerView = document.getElementById('progressTrackerView');
    const breadcrumb = document.getElementById('breadcrumbCurrent');

    // Hide all views first
    [dashView, playerView, reportView, vaultView, mistakesView, cutoffEvView, csatView, caView, geoAtlasView, trackerView].forEach(function (v) {
      if (v) v.classList.add('hidden');
    });

    if (mode === 'player') {
      if (dashView) dashView.classList.add('hidden');
      if (reportView) reportView.classList.add('hidden');
      if (vaultView) vaultView.classList.add('hidden');
      if (playerView) playerView.classList.remove('hidden');
      updateSidebarActive('sideNavPractice');
      updatePlayerExitButton();
      if (breadcrumb) {
        const prevInfo = getPreviousSectionInfo();
        breadcrumb.textContent = STATE.isExamMode 
          ? (STATE.currentTest ? STATE.currentTest.title : 'Timed Exam Simulation')
          : ('Focus Mode (' + prevInfo.shortName + ')');
      }
      renderCurrentPlayerQuestion();
    } else if (mode === 'report') {
      if (dashView) dashView.classList.add('hidden');
      if (playerView) playerView.classList.add('hidden');
      if (vaultView) vaultView.classList.add('hidden');
      if (reportView) reportView.classList.remove('hidden');
      if (breadcrumb) breadcrumb.textContent = 'Forensic Mock Scorecard';
    } else if (mode === 'vault') {
      if (vaultView) vaultView.classList.remove('hidden');
      updateSidebarActive('sideNavPyqVault');
      if (breadcrumb) breadcrumb.textContent = 'Prelims PYQ Brainstorming Vault';
      renderPyqVault();
    } else if (mode === 'mistakes') {
      if (mistakesView) mistakesView.classList.remove('hidden');
      updateSidebarActive('sideNavMistakes');
      if (breadcrumb) breadcrumb.textContent = 'Mistakes Notebook & 10-Min Micro-Corrections';
      renderMistakesModal();
    } else if (mode === 'cutoff_ev') {
      if (cutoffEvView) cutoffEvView.classList.remove('hidden');
      updateSidebarActive('sideNavEV');
      if (breadcrumb) breadcrumb.textContent = 'Cutoff Sweet Spot & EV Optimizer';
      recalculateEV('total');
    } else if (mode === 'csat') {
      if (csatView) csatView.classList.remove('hidden');
      updateSidebarActive('sideNavCSAT');
      if (breadcrumb) breadcrumb.textContent = 'CSAT Qualifying Practice & 66.67 Cutoff Optimizer';
      initCsatPractice();
    } else if (mode === 'current_affairs' || mode === 'ca') {
      if (caView) caView.classList.remove('hidden');
      updateSidebarActive('sideNavCurrentAffairs');
      if (breadcrumb) breadcrumb.textContent = 'Monthly Current Affairs Arena (2026)';
      renderCurrentAffairsArena();
    } else if (mode === 'geo_atlas') {
      var mobSide = document.getElementById('sidebarNav');
      var mobBack = document.getElementById('mobileSidebarBackdrop');
      if (mobSide && window.innerWidth < 768) mobSide.classList.add('-translate-x-full');
      if (mobBack) mobBack.classList.add('hidden');
      if (geoAtlasView) geoAtlasView.classList.remove('hidden');
      updateSidebarActive('sideNavGeoAtlas');
      if (breadcrumb) breadcrumb.textContent = 'Geo & News Atlas';
      if (window.__GEO_ATLAS__ && typeof window.__GEO_ATLAS__.init === 'function') {
        window.__GEO_ATLAS__.init();
      } else {
        if (geoAtlasView && !geoAtlasView.innerHTML.trim()) {
          geoAtlasView.innerHTML = '<div class="light-card p-10 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-sm font-bold text-slate-600 dark:text-slate-300">Loading UPSC Geo &amp; Places-in-News Atlas...</div>';
        }
        var existingScript = document.getElementById('geoAtlasLazyScript');
        if (!existingScript) {
          var s = document.createElement('script');
          s.id = 'geoAtlasLazyScript';
          s.src = '/static/geo-atlas.js?v=20261217_y27';
          s.onload = function () {
            if (window.__GEO_ATLAS__ && typeof window.__GEO_ATLAS__.init === 'function') {
              window.__GEO_ATLAS__.init();
            }
          };
          document.body.appendChild(s);
        }
      }
    } else if (mode === 'progress' || mode === 'progress_tracker') {
      if (trackerView) trackerView.classList.remove('hidden');
      updateSidebarActive('sideNavProgressTracker');
      if (breadcrumb) breadcrumb.textContent = 'My Progress';
      if (typeof window.renderProgressTracker === 'function') {
        window.renderProgressTracker();
      }
    } else {
      if (playerView) playerView.classList.add('hidden');
      if (reportView) reportView.classList.add('hidden');
      if (vaultView) vaultView.classList.add('hidden');
      if (dashView) dashView.classList.remove('hidden');
      updateSidebarActive('sideNavHome');
      if (breadcrumb) breadcrumb.textContent = 'Prelims Dashboard';
      updateDashboardActivity();
      renderDashboardMockHistory();
      updateSubTopicHeatmap();
      renderMatrixFeed();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Runtime LaTeX / Display Sanitizer (prevents raw $26^{\text{th}}$ or \text{...} in UI)
  function cleanDisplayText(str) {
    if (typeof str !== 'string' || !str) return str || '';
    if (str.indexOf('$') === -1 && str.indexOf('\\') === -1) return str;
    return str
      .replace(/\$(\d+)\s*\^\s*\{\s*\\text\{\s*(st|nd|rd|th)\s*\}\s*\}\$/gi, '$1$2')
      .replace(/\$(\d+)\s*\^\s*(st|nd|rd|th)\$/gi, '$1$2')
      .replace(/\$(\d+(?:\.\d+)?)\s*\^\s*\\circ\$/g, '$1°')
      .replace(/\$\\text\{([^}]+)\}\$/g, '$1')
      .replace(/\\text\{([^}]+)\}/g, '$1')
      .replace(/\$NH_3\$/g, 'NH₃')
      .replace(/\$CO\(NH_2\)_2\$/g, 'CO(NH₂)₂')
      .replace(/\$H_2\$/g, 'H₂')
      .replace(/\$\\theta\$/g, 'θ')
      .replace(/\$\\sin\\theta\$/g, 'sin θ');
  }

  // ==========================================================
  // MULTI-SESSION RESUMPTION ENGINE (v2)
  // Preserves multiple paused mocks, drills, and PYQs in localStorage
  // ==========================================================
  const STORAGE_IN_PROGRESS_KEY = 'cm_in_progress_session_v1';
  const STORAGE_PAUSED_LIST_KEY = 'cm_paused_sessions_v2';

  function getPausedSessions() {
    let list = [];
    try {
      const rawList = readScopedStorage(STORAGE_PAUSED_LIST_KEY);
      if (rawList) {
        const parsed = JSON.parse(rawList);
        if (Array.isArray(parsed)) {
          list = parsed.filter(function (s) {
            return s && Array.isArray(s.questions) && s.questions.length > 0;
          });
        }
      }
    } catch (e) {}

    // Migrate legacy single-session key if v2 list is empty
    if (list.length === 0) {
      try {
        const rawSingle = readScopedStorage(STORAGE_IN_PROGRESS_KEY);
        if (rawSingle) {
          const single = JSON.parse(rawSingle);
          if (single && Array.isArray(single.questions) && single.questions.length > 0) {
            if (!single.sessionId) {
              single.sessionId = (single.currentTest && single.currentTest.id) || ('sess_' + (single.timestamp || Date.now()));
            }
            list = [single];
            writeScopedStorage(STORAGE_PAUSED_LIST_KEY, JSON.stringify(list));
          }
        }
      } catch (e) {}
    }

    return list.sort(function (a, b) { return (b.timestamp || 0) - (a.timestamp || 0); });
  }

  function getInProgressSession(sessionId) {
    const list = getPausedSessions();
    if (!list.length) return null;
    if (sessionId) {
      return list.find(function (s) { return s.sessionId === sessionId; }) || null;
    }
    return list[0];
  }

  function saveInProgressSession() {
    try {
      if (!STATE.playerQuestions || !STATE.playerQuestions.length) return;
      if (STATE.viewMode !== 'player') return;
      if (STATE.isReviewMode) return;

      if (!STATE.currentTest) {
        STATE.currentTest = { id: 'practice_' + Date.now(), title: STATE.isExamMode ? 'Timed Simulation Mock' : 'Sectional Focus Practice' };
      }
      if (!STATE.currentTest.id) {
        STATE.currentTest.id = 'session_' + Date.now();
      }
      const sessionId = STATE.currentTest.id;

      const sessionData = {
        sessionId: sessionId,
        title: (STATE.currentTest && STATE.currentTest.title) || (STATE.isExamMode ? 'Timed Simulation Mock' : 'Sectional Focus Practice'),
        isExamMode: !!STATE.isExamMode,
        isReviewMode: false,
        currentTest: {
          id: sessionId,
          title: STATE.currentTest.title,
          totalQuestions: STATE.currentTest.totalQuestions || STATE.playerQuestions.length,
          totalSeconds: STATE.currentTest.totalSeconds,
          remainingSeconds: STATE.currentTest.remainingSeconds,
          startTime: STATE.currentTest.startTime,
          discipline: STATE.currentTest.discipline,
          mode: STATE.currentTest.mode
        },
        playerIndex: STATE.playerIndex || 0,
        previousView: STATE.previousView || 'dashboard',
        timestamp: Date.now(),
        questions: STATE.playerQuestions.map(function(q) {
          return {
            id: q.id,
            question: q.question,
            question_text: q.question_text,
            options: q.options,
            correct_index: q.correct_index,
            explanation: q.explanation,
            subject: q.subject,
            sub_topic: q.sub_topic,
            year: q.year,
            exam: q.exam,
            elimination_trap: q.elimination_trap,
            crucial_fact: q.crucial_fact,
            standard_book_ref: q.standard_book_ref,
            difficulty: q.difficulty
          };
        }),
        testAnswers: Object.assign({}, STATE.testAnswers || {}),
        flagged: Array.from(STATE.flagged || [])
      };

      let list = getPausedSessions().filter(function (s) { return s.sessionId !== sessionId; });
      list.unshift(sessionData);
      if (list.length > 8) list = list.slice(0, 8);

      writeScopedStorage(STORAGE_PAUSED_LIST_KEY, JSON.stringify(list));
      writeScopedStorage(STORAGE_IN_PROGRESS_KEY, JSON.stringify(sessionData));
      updateProgressTrackerBadge();
    } catch (e) {
      console.warn('Failed to save in-progress session', e);
    }
  }

  function clearInProgressSession(sessionId) {
    try {
      const targetId = sessionId || (STATE.currentTest && STATE.currentTest.id);
      if (targetId) {
        const remaining = getPausedSessions().filter(function (s) { return s.sessionId !== targetId; });
        writeScopedStorage(STORAGE_PAUSED_LIST_KEY, JSON.stringify(remaining));
        if (remaining.length > 0) {
          writeScopedStorage(STORAGE_IN_PROGRESS_KEY, JSON.stringify(remaining[0]));
        } else {
          removeScopedStorage(STORAGE_IN_PROGRESS_KEY);
        }
      } else {
        removeScopedStorage(STORAGE_PAUSED_LIST_KEY);
        removeScopedStorage(STORAGE_IN_PROGRESS_KEY);
      }
      updateProgressTrackerBadge();
    } catch (e) {
      console.warn('Failed to clear in-progress session', e);
    }
  }

  window.clearAllPausedSessions = function () {
    const backupList = readScopedStorage(STORAGE_PAUSED_LIST_KEY);
    const backupSingle = readScopedStorage(STORAGE_IN_PROGRESS_KEY);
    removeScopedStorage(STORAGE_PAUSED_LIST_KEY);
    removeScopedStorage(STORAGE_IN_PROGRESS_KEY);
    updateProgressTrackerBadge();
    if (typeof window.renderProgressTracker === 'function') {
      window.renderProgressTracker();
    }
    showToast('All paused sessions cleared.', 'Undo', function () {
      if (backupList) writeScopedStorage(STORAGE_PAUSED_LIST_KEY, backupList);
      if (backupSingle) writeScopedStorage(STORAGE_IN_PROGRESS_KEY, backupSingle);
      updateProgressTrackerBadge();
      if (typeof window.renderProgressTracker === 'function') {
        window.renderProgressTracker();
      }
      showToast('Paused sessions restored.');
    });
  };

  function updateProgressTrackerBadge() {
    const badge = document.getElementById('sidebarProgressResumeBadge');
    if (!badge) return;
    const sessions = getPausedSessions();
    let overdueCount = 0;
    try {
      if (typeof getTargetSprintsData === 'function' && typeof calculateSprintStats === 'function') {
        const sData = getTargetSprintsData();
        overdueCount = (sData.targets || []).filter(function (t) {
          return calculateSprintStats(t).isOverdue;
        }).length;
      }
    } catch (e) {}

    if (sessions.length > 0) {
      badge.textContent = sessions.length === 1 ? 'RESUME' : (sessions.length + ' PAUSED');
      badge.className = 'px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[9px] font-black uppercase font-mono shadow-sm';
    } else if (overdueCount > 0) {
      badge.textContent = overdueCount + ' BACKLOG';
      badge.className = 'px-1.5 py-0.5 rounded bg-rose-500 text-white text-[9px] font-black uppercase font-mono shadow-sm';
    } else {
      badge.textContent = 'TRACK';
      badge.className = 'px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-[9px] font-black uppercase font-mono';
    }
  }

  window.openProgressTracker = function () {
    switchViewMode('progress');
  };

  window.resumeInProgressSession = function (sessionId) {
    const session = getInProgressSession(sessionId);
    if (!session) {
      showToast('No paused session found to resume.', 'info');
      return;
    }

    STATE.playerQuestions = session.questions;
    STATE.playerIndex = Math.min(session.playerIndex || 0, session.questions.length - 1);
    STATE.testAnswers = session.testAnswers || {};
    STATE.isExamMode = !!session.isExamMode;
    STATE.isReviewMode = !!session.isReviewMode;
    STATE.currentTest = session.currentTest;
    STATE.previousView = session.previousView || 'progress';

    if (Array.isArray(session.flagged)) {
      STATE.flagged = new Set(session.flagged);
    }

    // Synchronize STATE.answers for answered questions
    Object.keys(STATE.testAnswers).forEach(function (qId) {
      const q = STATE.playerQuestions.find(function (it) { return it.id === qId; });
      const selIdx = STATE.testAnswers[qId];
      if (q && selIdx !== undefined) {
        STATE.answers[qId] = {
          selectedIndex: selIdx,
          isCorrect: selIdx === q.correct_index,
          confidence: 'sure',
          timestamp: Date.now()
        };
      }
    });

    switchViewMode('player');

    if (STATE.isExamMode && !STATE.isReviewMode && STATE.currentTest && STATE.currentTest.remainingSeconds > 0) {
      startExamTimer();
    }

    showToast('⚡ Resumed ' + (session.title || 'Practice') + ' at Q#' + (STATE.playerIndex + 1));
  };

  window.discardInProgressSession = function (sessionId) {
    const backupSession = getInProgressSession(sessionId);
    clearInProgressSession(sessionId);
    if (typeof window.renderProgressTracker === 'function') {
      window.renderProgressTracker();
    }
    showToast('Paused session discarded.', backupSession ? 'Undo' : null, backupSession ? function () {
      const list = getPausedSessions();
      list.unshift(backupSession);
      writeScopedStorage(STORAGE_PAUSED_LIST_KEY, JSON.stringify(list));
      updateProgressTrackerBadge();
      if (typeof window.renderProgressTracker === 'function') {
        window.renderProgressTracker();
      }
      showToast('Session restored.');
    } : null);
  };

  window.renderProgressTracker = function () {
    updateProgressTrackerBadge();

    // 1. Update Summary Strip Cards
    const sprint = typeof getActiveSprint === 'function' ? getActiveSprint() : null;
    const sprintStats = (sprint && typeof calculateSprintStats === 'function') ? calculateSprintStats(sprint) : null;

    const sSubjEl = document.getElementById('trackerSprintSubject');
    const sRatioEl = document.getElementById('trackerSprintRatio');
    const sPaceBadge = document.getElementById('trackerPaceBadge');
    const sPaceAdvice = document.getElementById('trackerPaceAdvice');
    const sMockCount = document.getElementById('trackerScorecardsCount');
    const sWeakCount = document.getElementById('trackerWeakTopicsCount');

    if (sprint && sprintStats) {
      if (sSubjEl) sSubjEl.textContent = sprint.subject + (sprint.topicLabel && sprint.topicLabel !== 'All Topics' ? ' (' + sprint.topicLabel + ')' : '');
      if (sRatioEl) sRatioEl.textContent = sprintStats.completedCount + ' / ' + sprintStats.goal + ' Qs (' + sprintStats.pct + '%)';
      if (sPaceBadge) {
        if (sprintStats.completedCount >= sprintStats.goal) {
          sPaceBadge.textContent = 'Goal Met! 🎉';
          sPaceBadge.className = 'text-xs sm:text-sm font-extrabold text-emerald-600 dark:text-emerald-400';
        } else if (sprintStats.isOverdue) {
          sPaceBadge.textContent = 'Overdue (' + sprintStats.overdueDays + 'd) ⚠️';
          sPaceBadge.className = 'text-xs sm:text-sm font-extrabold text-rose-600 dark:text-rose-400';
        } else {
          sPaceBadge.textContent = 'On Track ⚡';
          sPaceBadge.className = 'text-xs sm:text-sm font-extrabold text-amber-600 dark:text-amber-400';
        }
      }
      if (sPaceAdvice) {
        if (sprintStats.completedCount >= sprintStats.goal) {
          sPaceAdvice.textContent = 'Ready for next goal';
        } else if (sprintStats.isOverdue) {
          sPaceAdvice.textContent = sprintStats.pendingCount + ' Qs backlog • Clear or extend';
        } else {
          sPaceAdvice.textContent = sprintStats.pace + ' Qs/day needed';
        }
      }
    }

    // 1b. Render Target Sprint Backlogs (Overdue Sprints)
    const backlogsSection = document.getElementById('targetBacklogsSection');
    const backlogsContainer = document.getElementById('targetBacklogsContainer');
    const backlogsBadge = document.getElementById('targetBacklogsCountBadge');
    if (backlogsSection && backlogsContainer && typeof getTargetSprintsData === 'function' && typeof calculateSprintStats === 'function') {
      const sData = getTargetSprintsData();
      const overdueItems = (sData.targets || []).map(function (t) {
        return { sprint: t, stats: calculateSprintStats(t) };
      }).filter(function (item) {
        return item.stats.isOverdue;
      });

      if (overdueItems.length > 0) {
        backlogsSection.classList.remove('hidden');
        if (backlogsBadge) {
          backlogsBadge.textContent = overdueItems.length + ' Overdue';
        }
        backlogsContainer.innerHTML = overdueItems.map(function (item) {
          const t = item.sprint;
          const st = item.stats;
          const safeTid = escapeHtml(t.id || '');
          const topicDisplay = (t.topicLabel && t.topicLabel !== 'All Topics') ? t.topicLabel : 'All Topics';
          return (
            '<div class="p-3.5 sm:p-4 rounded-2xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-500/30 flex flex-col gap-3 transition-all">' +
              '<div class="flex items-start justify-between gap-2.5 flex-wrap">' +
                '<div class="flex items-start gap-2.5 min-w-0">' +
                  '<div class="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center text-sm font-bold shrink-0 mt-0.5">⏰</div>' +
                  '<div class="flex flex-col min-w-0">' +
                    '<h4 class="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white leading-snug">' + escapeHtml(t.subject) + ' &bull; ' + escapeHtml(topicDisplay) + '</h4>' +
                    '<span class="text-[11px] text-rose-700 dark:text-rose-300 font-semibold mt-0.5">' +
                      'Crossed ' + st.daysTotal + '-day target &bull; Overdue by ' + st.overdueDays + ' day' + (st.overdueDays === 1 ? '' : 's') +
                    '</span>' +
                  '</div>' +
                '</div>' +
                '<span class="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 text-[10px] font-bold font-mono uppercase whitespace-nowrap shrink-0">' +
                  'Backlog: ' + st.pendingCount + ' Qs' +
                '</span>' +
              '</div>' +
              '<div class="w-full h-1.5 rounded-full bg-rose-200/70 dark:bg-slate-800 overflow-hidden">' +
                '<div class="h-full bg-rose-500 rounded-full transition-all duration-300" style="width: ' + st.pct + '%;"></div>' +
              '</div>' +
              '<div class="flex items-center justify-between gap-2 flex-wrap pt-0.5">' +
                '<span class="text-[11px] font-mono text-slate-600 dark:text-slate-300">' +
                  st.completedCount + ' / ' + st.goal + ' Qs solved (' + st.pct + '%)' +
                '</span>' +
                '<div class="flex items-center gap-2">' +
                  '<button type="button" onclick="window.extendSprintDeadline(\'' + safeTid + '\', 7)" class="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold transition cursor-pointer whitespace-nowrap">' +
                    '📅 Extend +7 Days' +
                  '</button>' +
                  '<button type="button" onclick="window.launchSprintFocusMode(true, \'' + safeTid + '\')" class="btn-action-emerald px-3.5 py-1.5 rounded-xl text-xs font-bold shadow-xs transition cursor-pointer flex items-center gap-1 whitespace-nowrap">' +
                    '<span>⚡ Clear Backlog (' + st.pendingCount + ')</span>' +
                    '<span>→</span>' +
                  '</button>' +
                '</div>' +
              '</div>' +
            '</div>'
          );
        }).join('');
      } else {
        backlogsSection.classList.add('hidden');
        backlogsContainer.innerHTML = '';
      }
    }

    const history = STATE.mockHistory || [];
    if (sMockCount) sMockCount.textContent = history.length + ' Test' + (history.length === 1 ? '' : 's');

    const badgeText = document.getElementById('heatmapThemesCountBadge')?.textContent || '0 Topics';
    if (sWeakCount) sWeakCount.textContent = badgeText.replace('Themes Logged', 'Topics');

    // 2. Render All Paused Sessions
    const container = document.getElementById('inProgressSessionsContainer');
    const statusBadge = document.getElementById('inProgressStatusBadge');
    const clearAllBtn = document.getElementById('clearAllPausedBtn');
    const sessions = getPausedSessions();

    if (statusBadge) {
      statusBadge.textContent = sessions.length > 0 ? (sessions.length + ' Saved') : 'All Clear';
    }
    if (clearAllBtn) {
      if (sessions.length > 1) clearAllBtn.classList.remove('hidden');
      else clearAllBtn.classList.add('hidden');
    }

    if (container) {
      if (sessions.length > 0) {
        container.innerHTML = sessions.map(function (session) {
          const total = session.questions.length;
          let answered = 0;
          session.questions.forEach(function (q) {
            if (session.testAnswers && session.testAnswers[q.id] !== undefined) answered++;
          });
          const pct = Math.round((answered / Math.max(1, total)) * 100);
          const remQs = Math.max(0, total - answered);
          const timeAgoMins = Math.max(1, Math.round((Date.now() - (session.timestamp || Date.now())) / 60000));
          const timeAgoStr = timeAgoMins < 2 ? 'Just now' : (timeAgoMins < 60 ? (timeAgoMins + 'm ago') : (Math.round(timeAgoMins / 60) + 'h ago'));
          const safeSid = escapeHtml(session.sessionId || '');
          const modeIcon = session.isExamMode ? '⏱️' : '⚡';

          return (
            '<div class="p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-amber-500/40 flex flex-col gap-3 transition-all">' +
              '<div class="flex items-start justify-between gap-2.5">' +
                '<div class="flex items-start gap-2.5 min-w-0">' +
                  '<div class="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center text-sm font-bold shrink-0 mt-0.5">' +
                    modeIcon +
                  '</div>' +
                  '<div class="flex flex-col min-w-0">' +
                    '<h4 class="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white leading-snug line-clamp-2">' + escapeHtml(session.title || 'Paused Practice') + '</h4>' +
                    '<span class="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">' +
                      'Q ' + ((session.playerIndex || 0) + 1) + '/' + total + ' &bull; ' + answered + ' solved' + (session.flagged && session.flagged.length > 0 ? (' &bull; ' + session.flagged.length + ' flagged') : '') + ' &bull; ' + timeAgoStr +
                    '</span>' +
                  '</div>' +
                '</div>' +
                '<span class="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 text-[10px] font-bold font-mono uppercase whitespace-nowrap shrink-0">' + pct + '%</span>' +
              '</div>' +

              '<div class="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">' +
                '<div class="h-full bg-emerald-500 rounded-full transition-all duration-300" style="width: ' + pct + '%;"></div>' +
              '</div>' +

              '<div class="flex items-center justify-between gap-2 pt-0.5">' +
                '<span class="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-bold">' + remQs + ' Qs left</span>' +
                '<div class="flex items-center gap-2">' +
                  '<button type="button" onclick="window.discardInProgressSession(\'' + safeSid + '\')" class="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer">' +
                    'Discard' +
                  '</button>' +
                  '<button type="button" onclick="window.resumeInProgressSession(\'' + safeSid + '\')" class="btn-action-emerald px-3.5 py-1.5 rounded-xl text-xs font-bold shadow-xs transition cursor-pointer flex items-center gap-1 whitespace-nowrap">' +
                    '<span>▶ Resume</span>' +
                    '<span>→</span>' +
                  '</button>' +
                '</div>' +
              '</div>' +
            '</div>'
          );
        }).join('');
      } else {
        container.innerHTML = (
          '<div class="p-6 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center flex flex-col items-center justify-center gap-2">' +
            '<div class="w-10 h-10 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-lg">' +
              '✓' +
            '</div>' +
            '<h4 class="text-sm font-bold text-slate-800 dark:text-slate-200">No Paused Tests</h4>' +
            '<p class="text-xs text-slate-500 dark:text-slate-400 max-w-md leading-relaxed">' +
              'Any mock or practice set you pause will be saved here so you can pick up right where you left off.' +
            '</p>' +
          '</div>'
        );
      }
    }

    // 3. Render Diagnostics (Topic Accuracy & Scorecard History)
    if (typeof updateSubTopicHeatmap === 'function') updateSubTopicHeatmap();
    if (typeof renderDashboardMockHistory === 'function') renderDashboardMockHistory();
  };

  // Start a Practice Session
  window.startPracticeSession = function (subjectFilter, searchQuery) {
    var filter = subjectFilter || 'all';
    var search = searchQuery || '';
    STATE.isExamMode = false;
    STATE.isReviewMode = false;
    stopExamTimer();

    var list = STATE.pyqs.slice();

    if (filter && filter !== 'all') {
      list = list.filter(function (q) {
        return q.subject && q.subject.toLowerCase().indexOf(filter.toLowerCase()) !== -1;
      });
    }

    if (search && search.trim()) {
      var qLower = search.toLowerCase().trim();
      list = list.filter(function (q) {
        var text = (q.question_text || '').toLowerCase();
        var sub = (q.subject || '').toLowerCase();
        var subTopic = (q.sub_topic || '').toLowerCase();
        var exp = (q.explanation || '').toLowerCase();
        return text.indexOf(qLower) !== -1 || sub.indexOf(qLower) !== -1 || subTopic.indexOf(qLower) !== -1 || exp.indexOf(qLower) !== -1;
      });
    }

    if (list.length === 0) {
      showToast('No questions found matching criteria.');
      return;
    }

    var sessionTitle = (filter && filter !== 'all' ? filter : 'UPSC Prelims') + (search ? ' ("' + search + '")' : '') + ' Practice (' + list.length + ' Qs)';
    STATE.currentTest = {
      id: 'practice_' + Date.now(),
      title: sessionTitle,
      mode: 'practice',
      totalQuestions: list.length,
      startTime: Date.now()
    };
    STATE.testAnswers = {};
    list.forEach(function (q) {
      if (STATE.answers[q.id] && STATE.answers[q.id].selectedIndex !== undefined) {
        STATE.testAnswers[q.id] = STATE.answers[q.id].selectedIndex;
      }
    });

    STATE.playerQuestions = list;
    STATE.playerIndex = 0;
    STATE.stagedSelection = null;
    switchViewMode('player');
  };

  
  // ==========================================================
  // TOPIC SEARCH & 16-YEAR PYQ MATRIX ENGINE
  // ==========================================================
  const UPSC_SYNONYMS = {
    'rbi': ['reserve bank', 'monetary policy', 'repo rate'],
    'sc': ['supreme court'],
    'hc': ['high court'],
    'eci': ['election commission'],
    'ec': ['election commission'],
    'dpsp': ['directive principles'],
    'fr': ['fundamental rights'],
    'frbm': ['fiscal responsibility'],
    'msp': ['minimum support price'],
    'mpc': ['monetary policy committee'],
    'gst': ['goods and services tax'],
    'cag': ['comptroller and auditor general'],
    'unclos': ['law of the sea', 'continental shelf', 'eez'],
    'iucn': ['red list'],
    'ramsar': ['wetland', 'wetlands'],
    'parliament': ['parliamentary', 'lok sabha', 'rajya sabha', 'speaker', 'money bill', 'bicameral'],
    'navic': ['irnss', 'nvs-03'],
    'ibca': ['big cat'],
    'pib': ['press information bureau'],
    'niti': ['niti aayog'],
    'fc': ['finance commission'],
    'pm': ['prime minister']
  };

  let _upscVocabCache = null;
  function getUpscVocab() {
    if (_upscVocabCache) return _upscVocabCache;
    const freq = {};
    const pool = (STATE.pyqs || []).concat(STATE.ca_pyqs || []);
    pool.forEach(function (q) {
      const src = [q.sub_topic || '', q.subject || '', q.static_root || ''].join(' ');
      const words = src.toLowerCase().match(/[a-z]{4,}/g) || [];
      words.forEach(function (w) { freq[w] = (freq[w] || 0) + 2; });
      const qWords = String(q.question_text || q.question || '').toLowerCase().match(/[a-z]{5,}/g) || [];
      qWords.forEach(function (w) { freq[w] = (freq[w] || 0) + 1; });
    });
    Object.keys(UPSC_SYNONYMS).forEach(function (k) {
      freq[k] = (freq[k] || 0) + 10;
      UPSC_SYNONYMS[k].forEach(function (syn) {
        (syn.match(/[a-z]{4,}/g) || []).forEach(function (w) { freq[w] = (freq[w] || 0) + 5; });
      });
    });
    _upscVocabCache = Object.keys(freq).filter(function (w) { return freq[w] >= 2; }).sort(function (a, b) { return freq[b] - freq[a]; });
    return _upscVocabCache;
  }

  function editDistance(a, b) {
    if (a === b) return 0;
    const al = a.length, bl = b.length;
    if (Math.abs(al - bl) > 2) return 99;
    const dp = Array.from({ length: al + 1 }, function (_, i) { return i; });
    for (let j = 1; j <= bl; j++) {
      let prev = dp[0];
      dp[0] = j;
      for (let i = 1; i <= al; i++) {
        const tmp = dp[i];
        dp[i] = (a[i - 1] === b[j - 1]) ? prev : 1 + Math.min(prev, dp[i], dp[i - 1]);
        prev = tmp;
      }
    }
    return dp[al];
  }

  function getUpscTypoSuggestions(rawQuery) {
    const qLow = String(rawQuery || '').toLowerCase().trim();
    if (!qLow || qLow.length < 3) return [];
    const tokens = qLow.split(/\s+/).filter(function (t) { return t.length >= 4; });
    if (!tokens.length) return [];
    const vocab = getUpscVocab();
    const vocabSet = new Set(vocab);
    const suggestions = [];
    tokens.forEach(function (tok) {
      if (vocabSet.has(tok)) return;
      const maxDist = tok.length >= 6 ? 2 : 1;
      const matches = [];
      for (let i = 0; i < vocab.length; i++) {
        const v = vocab[i];
        if (Math.abs(v.length - tok.length) > maxDist) continue;
        const d = editDistance(tok, v);
        if (d > 0 && d <= maxDist) {
          matches.push({ word: v, dist: d });
          if (matches.length >= 6) break;
        }
      }
      matches.sort(function (x, y) { return x.dist - y.dist; });
      matches.slice(0, 3).forEach(function (m) {
        const replaced = qLow.replace(tok, m.word);
        if (suggestions.indexOf(replaced) === -1) suggestions.push(replaced);
      });
    });
    return suggestions.slice(0, 3);
  }

  function escapeRegex(s) {
    return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function smartUpscSearch(list, rawQuery, opts) {
    const qRaw = String(rawQuery || '').trim();
    if (!qRaw) return list;
    const scope = (opts && opts.scope) || 'smart'; // 'smart' (topic-first ranked) or 'topic_only'
    const qLow = qRaw.toLowerCase();
    const words = qLow.split(/\s+/).filter(Boolean);

    // Build phrase + synonym regexes
    const primaryTerms = [qLow];
    if (UPSC_SYNONYMS[qLow]) {
      UPSC_SYNONYMS[qLow].forEach(function (s) { primaryTerms.push(s); });
    }
    const wordRegexes = words.map(function (w) {
      return new RegExp('\\b' + escapeRegex(w), 'i');
    });

    const scored = [];
    list.forEach(function (q) {
      const topicBlob = ((q.sub_topic || '') + ' ' + (q.subject || '') + ' ' + (q.static_root || '')).toLowerCase();
      const stemBlob = String(q.question_text || q.question || '').toLowerCase();
      const optsBlob = (Array.isArray(q.options) ? q.options.join(' ') : '') + ' ' + (q.standard_book_ref || '').toLowerCase();
      const expBlob = String(q.explanation || '').toLowerCase();

      let score = 0;
      let matchType = '';

      // 1. Exact phrase / synonym in Core Topic
      const phraseRe = new RegExp('\\b' + escapeRegex(qLow) + '\\b', 'i');
      const hasTopicPhrase = primaryTerms.some(function (t) {
        return new RegExp('\\b' + escapeRegex(t), 'i').test(topicBlob);
      });
      const hasTopicAllWords = words.length > 0 && wordRegexes.every(function (re) { return re.test(topicBlob); });

      if (hasTopicPhrase || hasTopicAllWords) {
        score += phraseRe.test(topicBlob) ? 140 : 110;
        matchType = 'topic';
      }

      // 2. Question Stem match
      const hasStemPhrase = primaryTerms.some(function (t) {
        return new RegExp('\\b' + escapeRegex(t), 'i').test(stemBlob);
      });
      const hasStemAllWords = words.length > 0 && wordRegexes.every(function (re) { return re.test(stemBlob); });
      if (hasStemPhrase || hasStemAllWords) {
        score += phraseRe.test(stemBlob) ? 90 : 70;
        if (!matchType) matchType = 'stem';
      }

      // 3. Cross-field (Topic + Stem combined contains all multi-word tokens)
      if (score === 0 && words.length > 1) {
        const combinedCore = topicBlob + ' ' + stemBlob;
        if (wordRegexes.every(function (re) { return re.test(combinedCore); })) {
          score += 55;
          matchType = 'stem';
        }
      }

      // 4. Options / Reference match (only if not strict topic_only)
      if (scope !== 'topic_only') {
        const hasOptsAll = words.length > 0 && wordRegexes.every(function (re) { return re.test(optsBlob); });
        if (hasOptsAll) {
          score += 18;
          if (!matchType) matchType = 'option';
        }
        // 5. Explanation match
        const hasExpAll = words.length > 0 && wordRegexes.every(function (re) { return re.test(expBlob); });
        if (hasExpAll) {
          score += 6;
          if (!matchType) matchType = 'explanation';
        }
      }

      if (score > 0) {
        const clone = Object.assign({}, q);
        clone._searchScore = score;
        clone._searchMatchType = matchType;
        scored.push(clone);
      }
    });

    scored.sort(function (a, b) {
      if (b._searchScore !== a._searchScore) return b._searchScore - a._searchScore;
      return (b.year || 0) - (a.year || 0);
    });
    return scored;
  }

  window.setVaultSearchScope = function (scope) {
    STATE.vaultSearchScope = scope === 'topic_only' ? 'topic_only' : 'smart';
    const smartBtn = document.getElementById('vaultScopeSmartBtn');
    const strictBtn = document.getElementById('vaultScopeStrictBtn');
    if (smartBtn && strictBtn) {
      if (STATE.vaultSearchScope === 'smart') {
        smartBtn.className = 'px-2.5 py-0.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-[10px] cursor-pointer transition';
        strictBtn.className = 'px-2.5 py-0.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white font-semibold text-[10px] cursor-pointer transition';
      } else {
        strictBtn.className = 'px-2.5 py-0.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-[10px] cursor-pointer transition';
        smartBtn.className = 'px-2.5 py-0.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white font-semibold text-[10px] cursor-pointer transition';
      }
    }
    STATE.vaultDisplayedCount = STATE.vaultPageSize;
    renderPyqVault();
  };

  window.applyVaultSuggestion = function (term) {
    const inp = document.getElementById('vaultSearchInput');
    const clr = document.getElementById('clearVaultSearchBtn');
    if (inp) inp.value = term;
    if (clr) clr.classList.remove('hidden');
    STATE.vaultSearchQuery = term;
    STATE.vaultDisplayedCount = STATE.vaultPageSize;
    renderPyqVault();
  };

  function getFilteredMatrixQuestions() {
    let list = STATE.pyqs.slice();

    // Filter by year
    if (STATE.matrixSelectedYear && STATE.matrixSelectedYear !== 'all') {
      const yr = parseInt(STATE.matrixSelectedYear, 10);
      list = list.filter(function (q) { return q.year === yr; });
    }

    // Filter by subject
    if (STATE.matrixSelectedSubject && STATE.matrixSelectedSubject !== 'all') {
      const subLower = STATE.matrixSelectedSubject.toLowerCase();
      list = list.filter(function (q) {
        return q.subject && q.subject.toLowerCase().indexOf(subLower) !== -1;
      });
    }

    // Filter by search query (Topic-First Ranked + Synonym-Aware)
    if (STATE.matrixSearchQuery && STATE.matrixSearchQuery.trim()) {
      list = smartUpscSearch(list, STATE.matrixSearchQuery, { scope: 'smart' });
    }

    return list;
  }

  function renderMatrixLoadingSkeletons() {
    const container = document.getElementById('pyqSearchResultsContainer');
    if (!container) return;
    const skeleton = (
      '<div class="animate-pulse p-4 rounded-2xl bg-white dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 flex flex-col gap-2.5">' +
        '<div class="flex items-center justify-between">' +
          '<div class="flex gap-2">' +
            '<div class="h-4 w-16 bg-slate-200 dark:bg-slate-800 rounded"></div>' +
            '<div class="h-4 w-24 bg-slate-200 dark:bg-slate-800 rounded"></div>' +
          '</div>' +
          '<div class="h-4 w-12 bg-amber-500/20 rounded"></div>' +
        '</div>' +
        '<div class="space-y-1.5">' +
          '<div class="h-3.5 bg-slate-200 dark:bg-slate-800 rounded w-full"></div>' +
          '<div class="h-3.5 bg-slate-200 dark:bg-slate-800 rounded w-3/4"></div>' +
        '</div>' +
      '</div>'
    );
    container.innerHTML = skeleton + skeleton + skeleton;
  }

  function renderMatrixFeed() {
    const container = document.getElementById('pyqSearchResultsContainer');
    const badge = document.getElementById('matrixMatchCountBadge');
    const statusText = document.getElementById('matrixFeedStatusText');
    const clearBtn = document.getElementById('clearTopicSearchBtn');

    if (!container) return;

    if (!STATE.pyqs || STATE.pyqs.length === 0) {
      renderMatrixLoadingSkeletons();
      return;
    }

    if (clearBtn) {
      if (STATE.matrixSearchQuery && STATE.matrixSearchQuery.trim()) {
        clearBtn.classList.remove('hidden');
      } else {
        clearBtn.classList.add('hidden');
      }
    }

    const matches = getFilteredMatrixQuestions();

    if (badge) badge.textContent = matches.length + ' Question' + (matches.length === 1 ? '' : 's') + ' Found';

    if (statusText) {
      let desc = [];
      if (STATE.matrixSelectedYear !== 'all') desc.push('Year ' + STATE.matrixSelectedYear);
      if (STATE.matrixSelectedSubject !== 'all') desc.push(STATE.matrixSelectedSubject);
      if (STATE.matrixSearchQuery) desc.push('"' + STATE.matrixSearchQuery + '"');
      statusText.textContent = desc.length > 0 ? ('Filtering: ' + desc.join(' · ')) : 'Showing 1,600+ authentic questions';
    }

    if (matches.length === 0) {
      container.innerHTML = (
        '<div class="p-6 rounded-2xl bg-slate-950/60 border border-slate-800 text-center flex flex-col items-center gap-2">' +
          '<span class="text-2xl">🔍</span>' +
          '<span class="text-xs font-bold text-slate-300">No questions found matching your filter.</span>' +
          '<span class="text-[11px] text-slate-500">Try searching another topic (e.g. "Monetary Policy", "Preamble", "Article 21") or select "All Years".</span>' +
        '</div>'
      );
      return;
    }

    // Limit initial display to 20 questions for maximum speed
    const maxVisible = 20;
    const visibleMatches = matches.slice(0, maxVisible);

    let html = visibleMatches.map(function (q) {
      const userAns = STATE.answers[q.id];
      let statusBadge = '';
      if (userAns) {
        statusBadge = userAns.isCorrect 
          ? '<span class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[10px] font-bold">Solved Correct ✓</span>'
          : '<span class="px-2 py-0.5 rounded bg-rose-500/20 text-rose-400 text-[10px] font-bold">Mistake Logged ✗</span>';
      }

      return (
        '<div class="matrix-q-item light-card p-4 rounded-2xl bg-white dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 hover:border-amber-500/60 transition-all flex flex-col gap-2.5 cursor-pointer group shadow-xs" data-qid="' + q.id + '">' +
          '<div class="flex items-center justify-between text-xs flex-wrap gap-2">' +
            '<div class="flex items-center gap-1.5 flex-wrap">' +
              '<span class="px-2.5 py-0.5 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30 text-[10px] font-mono font-bold">UPSC ' + (q.year || 'CSE') + '</span>' +
              '<span class="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold">' + (q.subject || 'GS-1') + '</span>' +
              (q.sub_topic ? ('<span class="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 text-[10px]">' + escapeHtml(q.sub_topic) + '</span>') : '') +
              statusBadge +
            '</div>' +
            '<span class="text-amber-600 dark:text-amber-400 text-xs font-bold group-hover:translate-x-1 transition-transform flex items-center gap-1">' +
              '<span>Solve</span> <span>→</span>' +
            '</span>' +
          '</div>' +
          '<p class="text-xs text-slate-700 dark:text-slate-200 line-clamp-2 leading-relaxed">' + escapeHtml(q.question_text) + '</p>' +
        '</div>'
      );
    }).join('');

    if (matches.length > maxVisible) {
      html += (
        '<div class="p-2 text-center">' +
          '<button type="button" id="matrixViewAllInVaultBtn" class="w-full py-2.5 px-3 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-xs font-bold cursor-pointer transition flex items-center justify-center gap-1.5">' +
            '<span>⚡ View all ' + matches.length + ' matching questions in PYQ Vault</span>' +
            '<span>→</span>' +
          '</button>' +
        '</div>'
      );
    }

    container.innerHTML = html;
  }

  // ==========================================================
  // PHASE 4: ADAPTIVE MOCK TEST GENERATOR ENGINE
  // ==========================================================

  // ==========================================================
  // ADVANCED UPSC MOCK TEST GENERATOR ENGINE (FULL CUSTOMIZATION)
  // ==========================================================

  let mockConfigState = {
    format: 'sectional',
    selectedSubjects: new Set(['Polity & Governance', 'Economy']),
    aiMockScope: 'full',
    aiMockCaBlend: 'standard', // 'none' (0%), 'standard' (25%), 'heavy' (50%), 'pure_ca' (100%)
    aiMockQuestionCount: 25,
    topicQuery: '',
    questionCount: 25,
    mode: 'exam'
  };

  function pushModalHistoryState(modalId) {
    if (typeof window !== 'undefined' && window.history && window.history.pushState) {
      try {
        if (!window.history.state || window.history.state.prelimsModal !== modalId) {
          window.history.pushState({ prelimsView: STATE.viewMode || 'dashboard', prelimsModal: modalId }, '', window.location.pathname + window.location.search + window.location.hash);
        }
      } catch (err) {}
    }
  }

  window.openMockGenerator = function (defaultFormat) {
    if (!STATE.user) {
      openFreemiumGateModal('mock');
      return;
    }
    const modal = document.getElementById('mockGeneratorModal');
    if (!modal) return;
    const wasHidden = modal.classList.contains('hidden');
    modal.classList.remove('hidden');
    if (wasHidden) pushModalHistoryState('targetSprintModal');
    if (wasHidden) pushModalHistoryState('mockGeneratorModal');

    const fmt = defaultFormat || mockConfigState.format || 'sectional';
    window.onMockFormatChange(fmt);
  };

  window.closeMockGenerator = function () {
    const modal = document.getElementById('mockGeneratorModal');
    if (modal) modal.classList.add('hidden');
  };

  window.onMockFormatChange = function (format) {
    mockConfigState.format = format;

    // 1. Update Segmented Nav Tabs Styling
    document.querySelectorAll('.mock-tab-btn').forEach(function (btn) {
      if (btn.getAttribute('data-format') === format) {
        btn.classList.add('active');
        btn.setAttribute('aria-selected', 'true');
      } else {
        btn.classList.remove('active');
        btn.setAttribute('aria-selected', 'false');
      }
    });

    // 2. Blueprint / Sectional Containers
    const fullBlueprint = document.getElementById('mockFullExamBlueprint');
    const remedialBlueprint = document.getElementById('mockRemedialBlueprint');
    const customControls = document.getElementById('mockCustomSectionalControls');
    const aiMockControls = document.getElementById('mockAiMockControls');
    const caControls = document.getElementById('mockCurrentAffairsControls');
    const remedialCountEl = document.getElementById('mockRemedialMistakesCount');

    if (format === 'full') {
      if (fullBlueprint) fullBlueprint.classList.remove('hidden');
      if (remedialBlueprint) remedialBlueprint.classList.add('hidden');
      if (customControls) customControls.classList.add('hidden');
      if (aiMockControls) aiMockControls.classList.add('hidden');
      if (caControls) caControls.classList.add('hidden');
      mockConfigState.questionCount = 100;
    } else if (format === 'weakness') {
      if (fullBlueprint) fullBlueprint.classList.add('hidden');
      if (remedialBlueprint) remedialBlueprint.classList.remove('hidden');
      if (customControls) customControls.classList.add('hidden');
      if (aiMockControls) aiMockControls.classList.add('hidden');
      if (caControls) caControls.classList.add('hidden');
      if (remedialCountEl) {
        const mCount = getAllMistakeQuestions().length;
        remedialCountEl.textContent = mCount + (mCount === 1 ? ' Logged Mistake' : ' Logged Mistakes');
      }
      mockConfigState.questionCount = 15;
    } else if (format === 'ai_mock') {
      if (fullBlueprint) fullBlueprint.classList.add('hidden');
      if (remedialBlueprint) remedialBlueprint.classList.add('hidden');
      if (customControls) customControls.classList.add('hidden');
      if (aiMockControls) aiMockControls.classList.remove('hidden');
      if (caControls) caControls.classList.add('hidden');
      mockConfigState.questionCount = mockConfigState.aiMockQuestionCount || 25;
    } else if (format === 'current_affairs') {
      if (fullBlueprint) fullBlueprint.classList.add('hidden');
      if (remedialBlueprint) remedialBlueprint.classList.add('hidden');
      if (customControls) customControls.classList.add('hidden');
      if (aiMockControls) aiMockControls.classList.add('hidden');
      if (caControls) caControls.classList.remove('hidden');
      const activeCaPill = document.querySelector('.mock-ca-qcount-pill.active');
      const count = activeCaPill ? parseInt(activeCaPill.getAttribute('data-count'), 10) : 15;
      mockConfigState.questionCount = count || 15;
    } else {
      // sectional / custom (PYQs)
      if (fullBlueprint) fullBlueprint.classList.add('hidden');
      if (remedialBlueprint) remedialBlueprint.classList.add('hidden');
      if (customControls) customControls.classList.remove('hidden');
      if (aiMockControls) aiMockControls.classList.add('hidden');
      if (caControls) caControls.classList.add('hidden');
      const activeCountBtn = document.querySelector('.mock-qcount-pill.active');
      const count = activeCountBtn ? parseInt(activeCountBtn.getAttribute('data-count'), 10) : 25;
      mockConfigState.questionCount = count || 25;
    }
    window.updateMockLiveSummary();
  };

  // AI Mock Scope Controller (Full Paper vs Sectional vs Topic)
  window.onAiMockScopeChange = function (scope) {
    mockConfigState.aiMockScope = scope;
    document.querySelectorAll('input[name="aiMockScope"]').forEach(function (inp) {
      inp.checked = (inp.value === scope);
    });
    const subjCont = document.getElementById('aiMockSubjectContainer');
    const topicCont = document.getElementById('aiMockTopicContainer');

    if (scope === 'full') {
      if (subjCont) subjCont.classList.add('hidden');
      if (topicCont) topicCont.classList.add('hidden');
      window.setAiMockQuestionCount(100);
    } else if (scope === 'sectional') {
      if (subjCont) subjCont.classList.remove('hidden');
      if (topicCont) topicCont.classList.add('hidden');
      window.setAiMockQuestionCount(25);
    } else if (scope === 'topic') {
      if (subjCont) subjCont.classList.remove('hidden');
      if (topicCont) topicCont.classList.remove('hidden');
      window.setAiMockQuestionCount(15);
    }
    window.updateMockLiveSummary();
  };

  // AI Mock CA Blending Controller
  window.onAiMockCaBlendChange = function (blend) {
    mockConfigState.aiMockCaBlend = blend;
    document.querySelectorAll('input[name="aiMockCaBlend"]').forEach(function (inp) {
      inp.checked = (inp.value === blend);
    });
    const monthsSec = document.getElementById('aiMockCaMonthsSection');
    if (monthsSec) {
      if (blend === 'none') {
        monthsSec.classList.add('hidden');
      } else {
        monthsSec.classList.remove('hidden');
      }
    }
    window.updateMockLiveSummary();
  };

  window.selectAiMockSubjects = function (action) {
    const cbs = document.querySelectorAll('.ai-mock-subj-check');
    cbs.forEach(function (cb) {
      cb.checked = (action === 'all');
    });
    window.updateMockLiveSummary();
  };

  window.selectAiMockMonths = function (action) {
    const cbs = document.querySelectorAll('.ai-mock-month-check');
    cbs.forEach(function (cb, idx) {
      cb.checked = (action === 'all' || (action === 'clear' && idx === 0));
    });
    window.updateMockLiveSummary();
  };

  window.setAiMockQuestionCount = function (count) {
    mockConfigState.aiMockQuestionCount = count;
    mockConfigState.questionCount = count;
    document.querySelectorAll('.ai-mock-qcount-pill').forEach(function (p) {
      if (parseInt(p.getAttribute('data-count'), 10) === count) {
        p.className = 'ai-mock-qcount-pill p-2 rounded-xl border-2 border-purple-500 bg-purple-500/20 text-purple-300 text-xs font-mono font-bold cursor-pointer transition text-center active';
      } else {
        p.className = 'ai-mock-qcount-pill p-2 rounded-xl border border-slate-800 bg-slate-950 text-slate-300 text-xs font-mono font-bold hover:border-purple-500 cursor-pointer transition text-center';
      }
    });
    const cInput = document.getElementById('aiMockCustomCountInput');
    if (cInput) cInput.value = count;
    window.updateMockLiveSummary();
  };

  window.onAiMockCustomCountInput = function (val) {
    let count = parseInt(val, 10);
    if (isNaN(count) || count < 5) count = 5;
    if (count > 100) count = 100;
    mockConfigState.aiMockQuestionCount = count;
    mockConfigState.questionCount = count;
    document.querySelectorAll('.ai-mock-qcount-pill').forEach(function (p) {
      if (parseInt(p.getAttribute('data-count'), 10) === count) {
        p.className = 'ai-mock-qcount-pill p-2 rounded-xl border-2 border-purple-500 bg-purple-500/20 text-purple-300 text-xs font-mono font-bold cursor-pointer transition text-center active';
      } else {
        p.className = 'ai-mock-qcount-pill p-2 rounded-xl border border-slate-800 bg-slate-950 text-slate-300 text-xs font-mono font-bold hover:border-purple-500 cursor-pointer transition text-center';
      }
    });
    window.updateMockLiveSummary();
  };

  
  // ====================================================
  // MULTI-TOPIC PARSER & MATCHER (Upgraded Phase 4)
  // Supports combining multiple topics typed with commas
  // ====================================================
  function parseMultipleTopics(str) {
    if (!str || typeof str !== 'string') return [];
    return str
      .split(/[,;+&|]/)
      .map(function (s) { return s.trim(); })
      .filter(function (s) { return s.length > 0; });
  }

  function matchQuestionMultipleTopics(q, topicList) {
    if (!topicList || topicList.length === 0) return true;
    const searchable = [
      q.sub_topic,
      q.subTopic,
      q.topic,
      q.subject,
      q.question_text,
      q.question,
      q.explanation,
      Array.isArray(q.tags) ? q.tags.join(' ') : ''
    ].filter(Boolean).join(' ').toLowerCase();

    return topicList.some(function (t) {
      return searchable.includes(t.toLowerCase());
    });
  }

  window.toggleMockTopicChip = function (topic) {
    const input = document.getElementById('mockCustomTopicInput');
    if (!input) return;
    let topics = parseMultipleTopics(input.value);
    const existsIdx = topics.findIndex(function (t) { return t.toLowerCase() === topic.toLowerCase(); });
    if (existsIdx !== -1) {
      topics.splice(existsIdx, 1);
    } else {
      topics.push(topic);
    }
    input.value = topics.join(', ');
    window.updateMockLiveSummary();
  };

  window.clearMockTopics = function () {
    const input = document.getElementById('mockCustomTopicInput');
    if (input) input.value = '';
    window.updateMockLiveSummary();
  };

  window.toggleAiMockTopicChip = function (topic) {
    const input = document.getElementById('aiMockTopicInput');
    if (!input) return;
    let topics = parseMultipleTopics(input.value);
    const existsIdx = topics.findIndex(function (t) { return t.toLowerCase() === topic.toLowerCase(); });
    if (existsIdx !== -1) {
      topics.splice(existsIdx, 1);
    } else {
      topics.push(topic);
    }
    input.value = topics.join(', ');
    window.updateMockLiveSummary();
  };

  window.clearAiMockTopics = function () {
    const input = document.getElementById('aiMockTopicInput');
    if (input) input.value = '';
    window.updateMockLiveSummary();
  };

  window.toggleDynamicCaTopicChip = function (topic) {
    const input = document.getElementById('dynamicCaCustomTopicInput');
    if (!input) return;
    let topics = parseMultipleTopics(input.value);
    const existsIdx = topics.findIndex(function (t) { return t.toLowerCase() === topic.toLowerCase(); });
    if (existsIdx !== -1) {
      topics.splice(existsIdx, 1);
    } else {
      topics.push(topic);
    }
    input.value = topics.join(', ');
  };

  window.clearDynamicCaTopics = function () {
    const input = document.getElementById('dynamicCaCustomTopicInput');
    if (input) input.value = '';
  };

  window.setDynamicCaQuestionCount = function (count) {
    const countInput = document.getElementById('dynamicCaCountSelect');
    if (countInput) countInput.value = count;
    document.querySelectorAll('.dyn-ca-qcount-pill').forEach(function (pill) {
      if (parseInt(pill.getAttribute('data-count'), 10) === count) {
        pill.classList.add('active', 'border-amber-500', 'bg-amber-500/20', 'text-amber-300');
        pill.classList.remove('border-slate-800', 'bg-slate-950', 'text-slate-300');
        const sub = pill.querySelector('.font-mono');
        if (sub) { sub.className = 'text-[10px] text-amber-400/80 font-mono'; }
      } else {
        pill.classList.remove('active', 'border-amber-500', 'bg-amber-500/20', 'text-amber-300');
        pill.classList.add('border-slate-800', 'bg-slate-950', 'text-slate-300');
        const sub = pill.querySelector('.font-mono');
        if (sub) { sub.className = 'text-[10px] text-slate-500 font-mono'; }
      }
    });
    const dur = Math.round(count * 1.2);
    const timeEl = document.getElementById('dynamicCaCalculatedTime');
    if (timeEl) timeEl.textContent = '~' + dur + ' Mins (1.2m / Q)';
    const btnText = document.getElementById('startDynamicCaBtnText');
    if (btnText) btnText.textContent = '🚀 Synthesize Dynamic UPSC Questions (' + count + ' Qs · ' + dur + 'm)';
  };

  window.applyAiMockTopicChip = function (topic) {
    const input = document.getElementById('aiMockTopicInput');
    if (input) {
      input.value = topic;
      window.updateMockLiveSummary();
    }
  };

  window.selectMockCaMonths = function (action) {
    const checkboxes = document.querySelectorAll('.mock-ca-month-check');
    if (action === 'all') {
      checkboxes.forEach(function (cb) { cb.checked = true; });
    } else if (action === 'clear') {
      checkboxes.forEach(function (cb, idx) { cb.checked = (idx === 0); });
    }
    window.updateMockLiveSummary();
  };

  window.setMockCaQuestionCount = function (count) {
    mockConfigState.questionCount = count;
    document.querySelectorAll('.mock-ca-qcount-pill').forEach(function (pill) {
      if (parseInt(pill.getAttribute('data-count'), 10) === count) {
        pill.classList.add('active', 'border-emerald-500', 'bg-emerald-500/20', 'text-emerald-300');
        pill.classList.remove('border-slate-800', 'bg-slate-950', 'text-slate-300');
      } else {
        pill.classList.remove('active', 'border-emerald-500', 'bg-emerald-500/20', 'text-emerald-300');
        pill.classList.add('border-slate-800', 'bg-slate-950', 'text-slate-300');
      }
    });
    window.updateMockLiveSummary();
  };

  window.selectMockSubjects = function (preset) {
    const checkboxes = document.querySelectorAll('.mock-subj-check');
    if (preset === 'all') {
      checkboxes.forEach(function (cb) { cb.checked = true; });
    } else if (preset === 'clear') {
      checkboxes.forEach(function (cb) { cb.checked = false; });
    } else if (preset === 'polity_eco') {
      checkboxes.forEach(function (cb) {
        cb.checked = (cb.value === 'Polity & Governance' || cb.value === 'Economy');
      });
    } else if (preset === 'env_geo') {
      checkboxes.forEach(function (cb) {
        cb.checked = (cb.value === 'Environment & Ecology' || cb.value === 'Geography');
      });
    } else if (preset === 'hist_art') {
      checkboxes.forEach(function (cb) {
        cb.checked = (cb.value === 'History & Culture');
      });
    }
    window.updateMockLiveSummary();
  };

  window.applyMockTopicChip = function (topic) {
    const input = document.getElementById('mockCustomTopicInput');
    if (input) {
      input.value = topic;
      window.updateMockLiveSummary();
    }
  };

  window.setMockQuestionCount = function (count) {
    mockConfigState.questionCount = count;
    document.querySelectorAll('.mock-qcount-pill').forEach(function (pill) {
      if (parseInt(pill.getAttribute('data-count'), 10) === count) {
        pill.classList.add('active', 'border-emerald-500', 'bg-emerald-500/20', 'text-emerald-300');
        pill.classList.remove('border-slate-800', 'bg-slate-950', 'text-slate-300');
      } else {
        pill.classList.remove('active', 'border-emerald-500', 'bg-emerald-500/20', 'text-emerald-300');
        pill.classList.add('border-slate-800', 'bg-slate-950', 'text-slate-300');
      }
    });
    const customInput = document.getElementById('mockCustomCountInput');
    if (customInput) customInput.value = count;
    window.updateMockLiveSummary();
  };

  window.onMockCustomCountInput = function (val) {
    let count = parseInt(val, 10);
    if (isNaN(count) || count < 5) count = 5;
    if (count > 100) count = 100;
    mockConfigState.questionCount = count;

    document.querySelectorAll('.mock-qcount-pill').forEach(function (pill) {
      if (parseInt(pill.getAttribute('data-count'), 10) === count) {
        pill.classList.add('active', 'border-emerald-500', 'bg-emerald-500/20', 'text-emerald-300');
        pill.classList.remove('border-slate-800', 'bg-slate-950', 'text-slate-300');
      } else {
        pill.classList.remove('active', 'border-emerald-500', 'bg-emerald-500/20', 'text-emerald-300');
        pill.classList.add('border-slate-800', 'bg-slate-950', 'text-slate-300');
      }
    });
    window.updateMockLiveSummary();
  };

  window.updateMockLiveSummary = function () {
    const format = mockConfigState.format || 'sectional';
    let qCount = mockConfigState.questionCount || 25;
    let durationMins = Math.max(5, Math.round(qCount * 1.2));

    let poolCount = (STATE.pyqs || []).length;

    if (format === 'full') {
      qCount = 100;
      durationMins = 120;
      // Filter by selected exam sources
      const sources = [];
      document.querySelectorAll('.mock-source-check:checked').forEach(function (cb) { sources.push(cb.value); });
      let pPool = (STATE.pyqs || []).concat(STATE.other_pyqs || []);
      if (sources.length > 0) {
        pPool = pPool.filter(function (q) { return sources.includes(q.exam || 'UPSC CSE'); });
      }
      poolCount = pPool.length;
    } else if (format === 'sectional') {
      const checked = [];
      document.querySelectorAll('.mock-subj-check:checked').forEach(function (cb) { checked.push(cb.value); });
      const sources = [];
      document.querySelectorAll('.mock-sec-source-check:checked').forEach(function (cb) { sources.push(cb.value); });
      let pPool = (STATE.pyqs || []).concat(STATE.other_pyqs || []);
      if (sources.length > 0) {
        pPool = pPool.filter(function (q) { return sources.includes(q.exam || 'UPSC CSE'); });
      }
      if (checked.length > 0) {
        pPool = pPool.filter(function (q) {
          return checked.some(function (subj) {
            return q.subject && q.subject.toLowerCase().indexOf(subj.toLowerCase().split('&')[0].trim()) !== -1;
          });
        });
      }
      const topicInput = document.getElementById('mockCustomTopicInput');
      const rawTopics = topicInput ? topicInput.value.trim() : '';
      const topicList = parseMultipleTopics(rawTopics);
      if (topicList.length > 0) {
        pPool = pPool.filter(function (q) {
          return matchQuestionMultipleTopics(q, topicList);
        });
      }
      poolCount = pPool.length;
    } else if (format === 'ai_mock') {
      qCount = mockConfigState.aiMockQuestionCount || 25;
      durationMins = Math.max(5, Math.round(qCount * 1.2));
      const aiPool = (STATE.ai_mock_questions || []).length;
      const caPool = (STATE.ca_pyqs || []).length;
      const staticPool = (STATE.pyqs || []).length;
      poolCount = aiPool + caPool + staticPool;
    } else if (format === 'weakness') {
      qCount = 15;
      durationMins = 20;
      poolCount = getAllMistakeQuestions().length;
    }

    const marks = qCount * 2;
    const qBadge = document.getElementById('mockLiveQuestionsBadge');
    const mBadge = document.getElementById('mockLiveMarksBadge');
    const tBadge = document.getElementById('mockLiveTimeBadge');
    const bankText = document.getElementById('mockLiveMatchingBankText');
    const calcDur = document.getElementById('mockCustomCalcDuration');
    const aiCalcDur = document.getElementById('aiMockCustomCalcDuration');
    const launchBtnText = document.getElementById('startGeneratedMockBtnText');

    if (qBadge) qBadge.textContent = qCount + ' Questions';
    if (mBadge) mBadge.textContent = marks + ' Marks (+2.0 / -0.66)';
    if (tBadge) tBadge.textContent = durationMins + ' Mins';
    if (bankText) bankText.innerHTML = 'Pool: <strong class="text-slate-200">' + poolCount + ' Questions</strong>';
    if (calcDur) calcDur.textContent = '~' + durationMins + ' Mins (1.2m / Q)';
    if (aiCalcDur) aiCalcDur.textContent = '~' + durationMins + ' Mins (1.2m / Q)';

    if (launchBtnText) {
      if (format === 'full') {
        launchBtnText.textContent = 'Launch Full 100-Q PYQ Mock (120m)';
      } else if (format === 'ai_mock') {
        launchBtnText.textContent = 'Launch 2027 Pattern Mock (' + qCount + ' Qs · ' + durationMins + 'm)';
      } else if (format === 'weakness') {
        launchBtnText.textContent = 'Launch Mistake Drill (15 Qs)';
      } else {
        launchBtnText.textContent = 'Launch Sectional Test (' + qCount + ' Qs · ' + durationMins + 'm)';
      }
    }
  };

  window.launchQuickMock = function (type) {
    if (type === 'full') {
      generateAndStartMock('full', ['all'], 'exam', { questionCount: 100, durationMins: 120 });
    } else if (type === 'sectional') {
      window.openMockGenerator('sectional');
    } else if (type === 'ai_mock') {
      window.openMockGenerator('ai_mock');
    } else if (type === 'weakness') {
      generateAndStartMock('weakness', ['adaptive'], 'exam', { questionCount: 15, durationMins: 20 });
    }
  };

  window.launchConfiguredMockTest = function () {
    const format = mockConfigState.format || 'sectional';
    const mode = document.querySelector('input[name="mockMode"]:checked')?.value || 'exam';
    let qCount = mockConfigState.questionCount || 25;
    let durationMins = Math.max(5, Math.round(qCount * 1.2));

    if (format === 'full') {
      qCount = 100;
      durationMins = 120;
      generateAndStartMock('full', ['all'], mode, { questionCount: 100, durationMins: 120 });
    } else if (format === 'ai_mock') {
      const scope = mockConfigState.aiMockScope || 'full';
      const blend = mockConfigState.aiMockCaBlend || 'standard';
      const topicInput = document.getElementById('aiMockTopicInput');
      const topicQuery = topicInput ? topicInput.value.trim() : '';
      qCount = mockConfigState.aiMockQuestionCount || (scope === 'full' ? 100 : 25);
      durationMins = Math.max(5, Math.round(qCount * 1.2));

      let aiSubjects = [];
      document.querySelectorAll('.ai-mock-subj-check:checked').forEach(function (cb) {
        aiSubjects.push(cb.value);
      });
      if (aiSubjects.length === 0) aiSubjects = ['all'];

      generateAndStartMock('ai_mock', aiSubjects, mode, {
        questionCount: qCount,
        durationMins: durationMins,
        scope: scope,
        caBlend: blend,
        topicQuery: topicQuery
      });
    } else if (format === 'weakness') {
      generateAndStartMock('weakness', ['adaptive'], mode, { questionCount: 15, durationMins: 20 });
    } else {
      // sectional (PYQs)
      const topicInput = document.getElementById('mockCustomTopicInput');
      const topicQuery = topicInput ? topicInput.value.trim() : '';
      let selectedSubjects = [];
      document.querySelectorAll('.mock-subj-check:checked').forEach(function (cb) {
        selectedSubjects.push(cb.value);
      });
      if (selectedSubjects.length === 0) selectedSubjects = ['all'];

      generateAndStartMock('sectional', selectedSubjects, mode, {
        questionCount: qCount,
        topicQuery: topicQuery,
        durationMins: durationMins
      });
    }
  };

  function generateAndStartMock(format, subjectFilter, mode, options) {
    format = format || 'sectional';
    mode = mode || 'exam';
    options = options || {};
    closeMockGenerator();

    if (!STATE.pyqs || STATE.pyqs.length === 0) {
      showToast('Questions are still loading, please wait a moment...');
      return;
    }

    const selectedSubjects = Array.isArray(subjectFilter)
      ? subjectFilter
      : (subjectFilter ? [subjectFilter] : ['all']);

    let targetCount = options.questionCount || (format === 'full' ? 100 : (format === 'weakness' ? 15 : 25));
    let durationMins = options.durationMins || Math.max(5, Math.round(targetCount * 1.2));
    let title = 'Custom UPSC Prelims Test';
    let sampleQuestions = [];

    // Support for 1-Click Targeted Remedial Drill
    if (options.customQuestions && options.customQuestions.length > 0) {
      sampleQuestions = options.customQuestions.slice();
      title = options.title || ('Targeted Remedial Drill (' + sampleQuestions.length + ' Qs)');
      targetCount = sampleQuestions.length;
      durationMins = Math.max(5, Math.round(targetCount * 1.2));
    } else if (format === 'ai_mock') {
      title = '2027 Pattern Mock (' + targetCount + ' Qs · ' + durationMins + 'm)';
      const scope = options.scope || 'full';
      const caBlend = options.caBlend || 'standard';
      let caTarget = 0;
      if (caBlend === 'standard') caTarget = Math.round(targetCount * 0.25);
      else if (caBlend === 'heavy') caTarget = Math.round(targetCount * 0.50);
      else if (caBlend === 'pure_ca') caTarget = targetCount;

      const staticTarget = targetCount - caTarget;

      // 1. Collect CA / IR questions if requested
      if (caTarget > 0 && STATE.ca_pyqs && STATE.ca_pyqs.length > 0) {
        const caMonths = [];
        document.querySelectorAll('.ai-mock-month-check:checked').forEach(function (cb) { caMonths.push(cb.value); });
        let filteredCa = STATE.ca_pyqs;
        if (caMonths.length > 0) {
          filteredCa = filteredCa.filter(function (q) { return caMonths.includes(q.month); });
        }
        sampleQuestions = sampleQuestions.concat(shuffleArray(filteredCa.length > 0 ? filteredCa : STATE.ca_pyqs).slice(0, caTarget));
      }

      // 2. Collect Static 2027 Pattern Mock questions calibrated to 2026 GS Paper I structure
      //    (Heavy coded statements & inference stems, max ~2 "how many pairs" questions, 2026 subject mix)
      if (staticTarget > 0) {
        let aiPool = (STATE.ai_mock_questions || []).slice();
        if (scope === 'topic' && options.topicQuery) {
          const topicList = parseMultipleTopics(options.topicQuery);
          if (topicList.length > 0) {
            const tMatches = aiPool.filter(function (q) {
              return matchQuestionMultipleTopics(q, topicList);
            });
            if (tMatches.length > 0) aiPool = tMatches;
          }
        } else if (scope === 'sectional' && selectedSubjects.length > 0 && !selectedSubjects.includes('all')) {
          const sMatches = aiPool.filter(function (q) {
            const qs = (q.subject || '').toLowerCase();
            return selectedSubjects.some(function (s) { return qs.indexOf(s.toLowerCase().split('&')[0].trim()) !== -1; });
          });
          if (sMatches.length > 0) aiPool = sMatches;
        }

        const isHowManyQ = function (q) {
          return /how\s+many\s+of\s+the\s+above/i.test(q.question_text || '');
        };
        const is2026CodedOrInference = function (q) {
          const txt = q.question_text || '';
          return /consider\s+the\s+following\s+statements|statement[- ]i|match\s+list|inference|which\s+of\s+the\s+following\s+conclusions/i.test(txt);
        };

        const nonHowMany = shuffleArray(aiPool.filter(function (q) { return !isHowManyQ(q); }));
        const prioritized = nonHowMany.filter(is2026CodedOrInference).concat(nonHowMany.filter(function (q) { return !is2026CodedOrInference(q); }));
        const cappedHowMany = shuffleArray(aiPool.filter(isHowManyQ)).slice(0, 2);
        const orderedPool = prioritized.concat(cappedHowMany);

        if (scope === 'full') {
          // 2026 GS Paper I subject weights (Economy ~19%, History/Culture ~20%, S&T ~15%, Polity ~12%, Geo ~11%, Env ~9%, IR/CA ~14%)
          const quotas2026 = {
            'History & Culture': Math.round(staticTarget * 0.22),
            'Economy': Math.round(staticTarget * 0.21),
            'Science & Technology': Math.round(staticTarget * 0.17),
            'Polity & Governance': Math.round(staticTarget * 0.15),
            'Geography': Math.round(staticTarget * 0.14),
            'Environment & Ecology': Math.round(staticTarget * 0.11)
          };
          Object.keys(quotas2026).forEach(function (sub) {
            const qNeed = quotas2026[sub];
            const subPool = orderedPool.filter(function (q) {
              return q.subject && q.subject.toLowerCase().indexOf(sub.toLowerCase().split('&')[0].trim()) !== -1 &&
                !sampleQuestions.some(function (sq) { return sq.id === q.id; });
            });
            sampleQuestions = sampleQuestions.concat(subPool.slice(0, qNeed));
          });
        }

        if (sampleQuestions.length < targetCount) {
          const remStatic = targetCount - sampleQuestions.length;
          const extra = orderedPool.filter(function (q) {
            return !sampleQuestions.some(function (sq) { return sq.id === q.id; });
          }).slice(0, remStatic);
          sampleQuestions = sampleQuestions.concat(extra);
        }

        // If more static questions needed to reach targetCount, blend high-yield coded/inference PYQs
        if (sampleQuestions.length < targetCount && STATE.pyqs) {
          const remaining = targetCount - sampleQuestions.length;
          const padPool = shuffleArray(STATE.pyqs.filter(function (q) {
            return !isHowManyQ(q) && !sampleQuestions.some(function (sq) { return sq.id === q.id; });
          }));
          sampleQuestions = sampleQuestions.concat(padPool.slice(0, remaining));
        }
      }
    } else if (format === 'weakness' || (selectedSubjects.length === 1 && selectedSubjects[0] === 'adaptive')) {
      const mistakeList = (STATE.pyqs || []).filter(function (q) {
        return STATE.mistakes && STATE.mistakes.has && STATE.mistakes.has(q.id);
      });
      if (mistakeList.length > 0) {
        title = 'Mistake Remedial Drill (' + targetCount + ' Qs · ' + durationMins + 'm)';
        sampleQuestions = shuffleArray(mistakeList).slice(0, targetCount);
      } else {
        title = 'Diagnostic Weakness Drill (' + targetCount + ' Qs · ' + durationMins + 'm)';
        sampleQuestions = [];
      }
      if (sampleQuestions.length < targetCount) {
        const rem = targetCount - sampleQuestions.length;
        const pad = shuffleArray((STATE.pyqs || []).filter(function (q) {
          return !sampleQuestions.some(function (sq) { return sq.id === q.id; });
        })).slice(0, rem);
        sampleQuestions = sampleQuestions.concat(pad);
      }
    } else if (format === 'full') {
      title = 'Full-Length GS-1 Mock (' + targetCount + ' Qs · 120 Mins)';
      const sources = [];
      document.querySelectorAll('.mock-source-check:checked').forEach(function (cb) { sources.push(cb.value); });
      let candidatePool = (STATE.pyqs || []).concat(STATE.other_pyqs || []);
      if (sources.length > 0) {
        candidatePool = candidatePool.filter(function (q) { return sources.includes(q.exam || 'UPSC CSE'); });
      }

      const staticTarget = targetCount;
      const blueprintQuotas = {
        'History & Culture': Math.round(staticTarget * 0.20),
        'Economy': Math.round(staticTarget * 0.19),
        'Science & Technology': Math.round(staticTarget * 0.16),
        'Polity & Governance': Math.round(staticTarget * 0.15),
        'Geography': Math.round(staticTarget * 0.15),
        'Environment & Ecology': Math.round(staticTarget * 0.15)
      };

      Object.keys(blueprintQuotas).forEach(function (sub) {
        const quota = blueprintQuotas[sub];
        const pool = shuffleArray(candidatePool.filter(function (q) {
          return q.subject && q.subject.toLowerCase().indexOf(sub.toLowerCase().split('&')[0].trim()) !== -1;
        }));
        sampleQuestions = sampleQuestions.concat(pool.slice(0, quota));
      });

      if (sampleQuestions.length < targetCount) {
        const rem = targetCount - sampleQuestions.length;
        const pad = shuffleArray(candidatePool.filter(function (q) {
          return !sampleQuestions.some(function (sq) { return sq.id === q.id; });
        })).slice(0, rem);
        sampleQuestions = sampleQuestions.concat(pad);
      }
    } else {
      // Custom / Sectional Mix (PYQs)
      const subjTitles = selectedSubjects.map(function (s) { return s.split('&')[0].trim(); }).join(' + ');
      title = 'Sectional (PYQs): ' + subjTitles + ' (' + targetCount + ' Qs)';

      const sources = [];
      document.querySelectorAll('.mock-sec-source-check:checked').forEach(function (cb) { sources.push(cb.value); });
      let candidatePool = (STATE.pyqs || []).concat(STATE.other_pyqs || []);
      if (sources.length > 0) {
        candidatePool = candidatePool.filter(function (q) { return sources.includes(q.exam || 'UPSC CSE'); });
      }

      if (selectedSubjects.length > 0 && selectedSubjects[0] !== 'all') {
        candidatePool = candidatePool.filter(function (q) {
          return selectedSubjects.some(function (sub) {
            return q.subject && q.subject.toLowerCase().indexOf(sub.toLowerCase().split('&')[0].trim()) !== -1;
          });
        });
      }

      if (options.topicQuery) {
        const topicList = parseMultipleTopics(options.topicQuery);
        if (topicList.length > 0) {
          const topicMatches = candidatePool.filter(function (q) {
            return matchQuestionMultipleTopics(q, topicList);
          });
          if (topicMatches.length > 0) candidatePool = topicMatches;
        }
      }

      sampleQuestions = shuffleArray(candidatePool).slice(0, targetCount);
    }

    sampleQuestions = shuffleArray(sampleQuestions).slice(0, targetCount);
    if (sampleQuestions.length === 0) {
      showToast('No matching questions found for this configuration.');
      return;
    }

    // Initialize Test Session State
    STATE.isExamMode = (mode === 'exam');
    STATE.isReviewMode = false;
    STATE.testAnswers = {};
    STATE.stagedSelection = null;
    STATE.playerQuestions = sampleQuestions;
    STATE.playerIndex = 0;

    STATE.currentTest = {
      id: 'mock_' + Date.now(),
      title: title,
      format: format,
      subjectFilter: selectedSubjects.join(', '),
      mode: mode,
      totalQuestions: sampleQuestions.length,
      durationSeconds: durationMins * 60,
      remainingSeconds: durationMins * 60,
      startTime: Date.now()
    };

    if (STATE.isExamMode) {
      startExamTimer();
    } else {
      stopExamTimer();
    }

    switchViewMode('player');
    showToast('🚀 ' + title + ' Started!');
  }

  // Shuffle Helper (Fisher-Yates)
  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  // Exam Countdown Timer
  function startExamTimer() {
    stopExamTimer();
    updateTimerDisplay();

    STATE.examTimerInterval = setInterval(function () {
      if (!STATE.currentTest) {
        stopExamTimer();
        return;
      }

      STATE.currentTest.remainingSeconds--;
      updateTimerDisplay();

      if (STATE.currentTest.remainingSeconds <= 0) {
        stopExamTimer();
        showToast('⏱️ Time Up! Submitting your test...');
        window.submitExamSession();
      }
    }, 1000);
  }

  function stopExamTimer() {
    if (STATE.examTimerInterval) {
      clearInterval(STATE.examTimerInterval);
      STATE.examTimerInterval = null;
    }
  }

  function formatTime(totalSecs) {
    const s = Math.max(0, totalSecs);
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;

    const pad = function (n) { return String(n).padStart(2, '0'); };
    if (hrs > 0) {
      return pad(hrs) + ':' + pad(mins) + ':' + pad(secs);
    }
    return pad(mins) + ':' + pad(secs);
  }

  function updateTimerDisplay() {
    const timerEl = document.getElementById('playerExamTimerText');
    if (!timerEl || !STATE.currentTest) return;

    const rem = STATE.currentTest.remainingSeconds;
    timerEl.textContent = formatTime(rem);

    if (rem <= 120) {
      timerEl.parentElement.className = 'flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/20 text-rose-400 border border-rose-500/40 font-mono font-bold text-xs animate-pulse';
    } else if (rem <= 600) {
      timerEl.parentElement.className = 'flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono font-bold text-xs';
    } else {
      timerEl.parentElement.className = 'flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/30 font-mono font-bold text-xs';
    }
  }

  // Pre-submission confirmation modal
  window.openSubmitConfirmModal = function () {
    const modal = document.getElementById('submitConfirmModal');
    if (!modal) return;

    const total = STATE.playerQuestions.length;
    let answered = 0;
    STATE.playerQuestions.forEach(function (q) {
      if (STATE.testAnswers[q.id] !== undefined || (STATE.answers[q.id] && STATE.answers[q.id].selectedIndex !== undefined)) {
        answered++;
      }
    });

    const flagged = STATE.flagged.size;
    const unanswered = Math.max(0, total - answered);

    const ansEl = document.getElementById('confirmAnsweredCount');
    const flagEl = document.getElementById('confirmFlaggedCount');
    const unansEl = document.getElementById('confirmUnansweredCount');
    const timeEl = document.getElementById('confirmTimeRemaining');
    const timeLabelEl = document.getElementById('confirmTimeLabel');
    const titleEl = document.getElementById('confirmModalTitle');
    const descEl = document.getElementById('confirmModalDesc');
    const submitBtnText = document.getElementById('confirmFinalSubmitBtnText');

    if (ansEl) ansEl.textContent = answered;
    if (flagEl) flagEl.textContent = flagged;
    if (unansEl) unansEl.textContent = unanswered;

    const isExam = STATE.isExamMode;
    if (titleEl) {
      titleEl.textContent = isExam ? 'Submit Prelims Mock Test?' : 'Finish Practice Session & View Scorecard?';
    }
    if (descEl) {
      descEl.textContent = isExam
        ? 'Review your attempt status before computing your official UPSC score and forensic report:'
        : 'Analyze your net score (+2.00, -0.66), accuracy rate, subject strengths, and save mistakes to your Notebook:';
    }
    if (submitBtnText) {
      submitBtnText.textContent = isExam ? 'Submit Test & View Report' : 'Finish & View Scorecard';
    }
    updatePlayerExitButton();

    if (timeEl) {
      if (isExam && STATE.currentTest && STATE.currentTest.remainingSeconds !== undefined) {
        if (timeLabelEl) timeLabelEl.textContent = '⏱️ Time Remaining:';
        timeEl.textContent = formatTime(STATE.currentTest.remainingSeconds);
      } else if (STATE.currentTest && STATE.currentTest.startTime) {
        if (timeLabelEl) timeLabelEl.textContent = '⏱️ Practice Time:';
        const elapsed = Math.max(1, Math.round((Date.now() - STATE.currentTest.startTime) / 1000));
        timeEl.textContent = formatTime(elapsed);
      } else {
        if (timeLabelEl) timeLabelEl.textContent = '⏱️ Pace:';
        timeEl.textContent = 'Self-Paced';
      }
    }

    modal.classList.remove('hidden');
  };

  window.closeSubmitConfirmModal = function () {
    const modal = document.getElementById('submitConfirmModal');
    if (modal) modal.classList.add('hidden');
  };

  // Submit and compute official UPSC score & forensic scorecard
  let _lastSubmitExamTs = 0;
  window.submitExamSession = function () {
    const nowTs = Date.now();
    if (nowTs - _lastSubmitExamTs < 400) return;
    _lastSubmitExamTs = nowTs;

    try { window.closeSubmitConfirmModal(); } catch (e) {}
    try { stopExamTimer(); } catch (e) {}
    try { clearInProgressSession(); } catch (e) {}

    const questions = Array.isArray(STATE.playerQuestions) ? STATE.playerQuestions : [];
    const test = STATE.currentTest || {};
    if (!STATE.leakTags || typeof STATE.leakTags !== 'object') STATE.leakTags = {};
    if (!Array.isArray(STATE.mockHistory)) STATE.mockHistory = [];
    let correctCount = 0;
    let wrongCount = 0;
    const wrongQuestions = [];
    const subjectStats = {};

    (STATE.playerQuestions || []).forEach(function (q) {
      const sub = q.subject || 'General';
      if (!subjectStats[sub]) {
        subjectStats[sub] = { total: 0, correct: 0, wrong: 0, attempted: 0 };
      }
      subjectStats[sub].total++;

      let selectedIdx = STATE.testAnswers[q.id];
      if (selectedIdx === undefined && STATE.answers[q.id] && STATE.answers[q.id].selectedIndex !== undefined) {
        selectedIdx = STATE.answers[q.id].selectedIndex;
        STATE.testAnswers[q.id] = selectedIdx;
      }

      if (selectedIdx !== undefined) {
        subjectStats[sub].attempted++;
        const isRight = (selectedIdx === q.correct_index);
        if (isRight) {
          correctCount++;
          subjectStats[sub].correct++;
        } else {
          wrongCount++;
          subjectStats[sub].wrong++;
          wrongQuestions.push(q);
        }
        try {
          if (typeof recordMistakeOutcome === 'function') {
            recordMistakeOutcome(q, isRight, selectedIdx, Boolean(test.isMistakeDrill));
          }
        } catch (mErr) {}
      }
    });

    const attemptedCount = correctCount + wrongCount;

    // GUARD: Only skip scorecard if literally 0 questions were attempted
    if (attemptedCount === 0) {
      showToast('No questions attempted yet. Returning to section.', 'info');
      window.returnToPreviousSection();
      return;
    }

    const grossScore = Number((correctCount * 2.0).toFixed(2));
    const negativeBleed = Number((wrongCount * 0.66).toFixed(2));
    const netScore = Number((grossScore - negativeBleed).toFixed(2));
    const maxMarks = Number((questions.length * 2.0).toFixed(1));

    // Official UPSC Cutoff benchmark (88.0 marks for 100 Qs = 0.88 marks per Q)
    const benchmarkCutoff = Number(((questions.length / 100) * 88.0).toFixed(1));
    const cutoffDelta = Number((netScore - benchmarkCutoff).toFixed(2));
    const isAboveCutoff = cutoffDelta >= 0;

    const accuracy = attemptedCount > 0 ? Math.round((correctCount / attemptedCount) * 100) : 0;
    
    // Time spent calculation (works for both timed exams and self-paced practice)
    let timeSpentSecs = 0;
    if (test.durationSeconds && test.remainingSeconds !== undefined) {
      timeSpentSecs = Math.max(0, test.durationSeconds - test.remainingSeconds);
    } else if (test.startTime) {
      timeSpentSecs = Math.max(1, Math.round((Date.now() - test.startTime) / 1000));
    } else {
      timeSpentSecs = Math.max(1, attemptedCount * 45); // default ~45s per Q
    }

    // Behavioral Leak Estimation from actual student tagging + intelligent heuristic
    let conceptLeaks = 0;
    let sillyLeaks = 0;
    let elimLeaks = 0;
    let memoryLeaks = 0;
    let untaggedWrongs = 0;

    wrongQuestions.forEach(function (q) {
      const tag = STATE.leakTags[q.id];
      if (tag === 'concept') conceptLeaks++;
      else if (tag === 'silly') sillyLeaks++;
      else if (tag === 'elimination') elimLeaks++;
      else if (tag === 'memory') memoryLeaks++;
      else untaggedWrongs++;
    });

    if (untaggedWrongs > 0) {
      const cEst = Math.ceil(untaggedWrongs * 0.35);
      const sEst = Math.ceil(untaggedWrongs * 0.30);
      const eEst = Math.ceil(untaggedWrongs * 0.25);
      const mEst = Math.max(0, untaggedWrongs - (cEst + sEst + eEst));
      conceptLeaks += cEst;
      sillyLeaks += sEst;
      elimLeaks += eEst;
      memoryLeaks += mEst;
    }

    const defaultTitle = (questions.length === 100 ? 'Full Length UPSC Mock Test' : ('UPSC Prelims Practice (' + questions.length + ' Qs)'));
    const sessionTitle = test.title || defaultTitle;

    const result = {
      id: test.id || ('practice_' + Date.now()),
      title: sessionTitle,
      timestamp: Date.now(),
      totalQuestions: questions.length,
      attemptedCount: attemptedCount,
      correctCount: correctCount,
      wrongCount: wrongCount,
      grossScore: grossScore,
      negativeBleed: negativeBleed,
      netScore: netScore,
      maxMarks: maxMarks,
      benchmarkCutoff: benchmarkCutoff,
      cutoffDelta: cutoffDelta,
      isAboveCutoff: isAboveCutoff,
      accuracy: accuracy,
      timeSpentSecs: timeSpentSecs,
      subjectStats: subjectStats,
      wrongQuestions: wrongQuestions,
      leaks: {
        concept: conceptLeaks,
        silly: sillyLeaks,
        elimination: elimLeaks,
        memory: memoryLeaks
      }
    };

    STATE.testResults = result;

    // Save to Mock & Practice History in localStorage safely (never block scorecard rendering)
    try {
      const compactWrongQs = wrongQuestions.map(function (wq) {
        return {
          id: wq.id,
          year: wq.year,
          month: wq.month,
          subject: wq.subject,
          sub_topic: wq.sub_topic,
          difficulty: wq.difficulty,
          question_text: wq.question_text,
          options: wq.options,
          correct_index: wq.correct_index,
          correct_option: wq.correct_option
        };
      });
      const subjList = Object.keys(result.subjectStats || {});
      const topicSet = {};
      (STATE.playerQuestions || []).forEach(function (q) {
        var tp = (q && (q.sub_topic || q.topic || q.section || '')).trim();
        if (tp) topicSet[tp] = true;
      });
      const topicList = Object.keys(topicSet);
      const compactResult = Object.assign({}, result, { wrongQuestions: compactWrongQs });
      const newEntry = {
        id: result.id,
        title: result.title,
        subjects: subjList,
        topics: topicList,
        timestamp: result.timestamp,
        netScore: result.netScore,
        maxMarks: result.maxMarks,
        accuracy: result.accuracy,
        attemptedCount: result.attemptedCount,
        totalQuestions: result.totalQuestions,
        isAboveCutoff: result.isAboveCutoff,
        fullResult: compactResult,
        testAnswers: Object.assign({}, STATE.testAnswers),
        questionIds: questions.map(function (q) { return q.id; })
      };
      STATE.mockHistory = deduplicateMockHistory([newEntry].concat(STATE.mockHistory || []));

      if (STATE.mockHistory.length > 20) STATE.mockHistory = STATE.mockHistory.slice(0, 20);
      persistState();
    } catch (histErr) {
      console.warn('Could not persist mock history:', histErr);
    }

    // Render Forensic Scorecard & switch view
    try {
      renderForensicScorecard(result);
    } catch (renderErr) {
      console.error('renderForensicScorecard error:', renderErr);
    }
    switchViewMode('report');
    showToast('📊 Practice Report Card Generated!');
  };

  // Render Post-Test Scorecard View
  function renderForensicScorecard(res) {
    const titleEl = document.getElementById('reportTestTitle');
    const netEl = document.getElementById('reportNetScore');
    const maxEl = document.getElementById('reportMaxMarks');
    const calloutEl = document.getElementById('reportCutoffCallout');
    const deltaEl = document.getElementById('reportCutoffDeltaText');
    const badgeEl = document.getElementById('reportCutoffBadge');

    const grossEl = document.getElementById('reportGrossScore');
    const correctEl = document.getElementById('reportCorrectCount');
    const bleedEl = document.getElementById('reportNegativeBleed');
    const wrongEl = document.getElementById('reportWrongCount');
    const accEl = document.getElementById('reportAccuracy');
    const attemptEl = document.getElementById('reportAttemptRate');
    const timeEl = document.getElementById('reportTimeSpent');
    const speedEl = document.getElementById('reportSpeedPerQ');

    if (titleEl) titleEl.textContent = res.title;
    if (netEl) netEl.textContent = (res.netScore > 0 ? '+' : '') + res.netScore.toFixed(2);
    if (maxEl) maxEl.textContent = '/ ' + res.maxMarks + ' Marks';

    if (calloutEl && deltaEl && badgeEl) {
      if (res.isAboveCutoff) {
        calloutEl.className = 'p-4 rounded-2xl flex items-center justify-between text-xs sm:text-sm font-bold bg-emerald-500/10 dark:bg-emerald-500/20 border border-emerald-500/40 text-emerald-800 dark:text-emerald-300';
        deltaEl.textContent = '🎉 You scored +' + res.cutoffDelta.toFixed(1) + ' marks ABOVE the cutoff target (' + res.benchmarkCutoff + '). Great job!';
        badgeEl.textContent = 'Passed Cutoff';
        badgeEl.className = 'hidden sm:inline-block px-2.5 py-1 rounded-full bg-emerald-500 text-slate-950 font-black text-xs uppercase';
      } else {
        calloutEl.className = 'p-4 rounded-2xl flex items-center justify-between text-xs sm:text-sm font-bold bg-rose-500/10 dark:bg-rose-500/20 border border-rose-500/40 text-rose-800 dark:text-rose-300';
        deltaEl.textContent = '⚠️ You scored ' + Math.abs(res.cutoffDelta).toFixed(1) + ' marks BELOW the cutoff target (' + res.benchmarkCutoff + '). Avoiding wild guesses will quickly boost your score.';
        badgeEl.textContent = 'Below Target';
        badgeEl.className = 'hidden sm:inline-block px-2.5 py-1 rounded-full bg-rose-500 text-white font-black text-xs uppercase';
      }
    }

    if (grossEl) grossEl.textContent = '+' + res.grossScore.toFixed(1);
    if (correctEl) correctEl.textContent = res.correctCount + ' Correct (+2.00 each)';
    if (bleedEl) bleedEl.textContent = '-' + res.negativeBleed.toFixed(2);
    if (wrongEl) wrongEl.textContent = res.wrongCount + ' Wrong (-0.66 penalty)';
    if (accEl) accEl.textContent = res.accuracy + '%';
    if (attemptEl) attemptEl.textContent = res.attemptedCount + ' / ' + res.totalQuestions + ' Attempted';

    const mins = Math.floor(res.timeSpentSecs / 60);
    const secs = res.timeSpentSecs % 60;
    if (timeEl) timeEl.textContent = mins + 'm ' + secs + 's';
    const speed = res.attemptedCount > 0 ? Math.round(res.timeSpentSecs / res.attemptedCount) : 0;
    if (speedEl) speedEl.textContent = '~' + speed + 's / question';

    // Behavioral Leaks Breakdown
    const totalWrong = Math.max(1, res.wrongCount);
    const conceptPct = Math.round((res.leaks.concept / totalWrong) * 100);
    const sillyPct = Math.round((res.leaks.silly / totalWrong) * 100);
    const elimPct = Math.round((res.leaks.elimination / totalWrong) * 100);
    const memoryPct = Math.max(0, 100 - (conceptPct + sillyPct + elimPct));

    const lConcept = document.getElementById('reportLeakConcept');
    const lSilly = document.getElementById('reportLeakSilly');
    const lElim = document.getElementById('reportLeakElim');
    const lMemory = document.getElementById('reportLeakMemory');

    if (lConcept) lConcept.textContent = res.leaks.concept + ' mistakes (' + conceptPct + '%)';
    if (lSilly) lSilly.textContent = res.leaks.silly + ' mistakes (' + sillyPct + '%)';
    if (lElim) lElim.textContent = res.leaks.elimination + ' mistakes (' + elimPct + '%)';
    if (lMemory) lMemory.textContent = res.leaks.memory + ' mistakes (' + memoryPct + '%)';

    const bConcept = document.getElementById('reportBarConcept');
    const bSilly = document.getElementById('reportBarSilly');
    const bElim = document.getElementById('reportBarElim');
    const bMemory = document.getElementById('reportBarMemory');

    if (bConcept) bConcept.style.width = conceptPct + '%';
    if (bSilly) bSilly.style.width = sillyPct + '%';
    if (bElim) bElim.style.width = elimPct + '%';
    if (bMemory) bMemory.style.width = memoryPct + '%';

    // Subject Breakdown
    const subjContainer = document.getElementById('reportSubjectBreakdownContainer');
    if (subjContainer && res.subjectStats) {
      subjContainer.innerHTML = Object.keys(res.subjectStats).map(function (subName) {
        const s = res.subjectStats[subName];
        const sGross = s.correct * 2.0;
        const sBleed = s.wrong * 0.66;
        const sNet = Number((sGross - sBleed).toFixed(2));
        const sAcc = s.attempted > 0 ? Math.round((s.correct / s.attempted) * 100) : 0;

        return (
          '<div class="p-3 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col gap-1.5">' +
            '<div class="flex items-center justify-between text-xs font-bold">' +
              '<span class="text-white">' + escapeHtml(subName) + '</span>' +
              '<span class="font-mono text-amber-400">' + (sNet > 0 ? '+' : '') + sNet + ' Marks</span>' +
            '</div>' +
            '<div class="flex items-center justify-between text-[11px] text-slate-400">' +
              '<span>' + s.correct + ' Correct · ' + s.wrong + ' Wrong · ' + (s.total - s.attempted) + ' Skipped</span>' +
              '<span class="font-bold ' + (sAcc >= 60 ? 'text-emerald-400' : 'text-rose-400') + '">' + sAcc + '% Accuracy</span>' +
            '</div>' +
            '<div class="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden mt-0.5">' +
              '<div class="h-full bg-amber-500 rounded-full" style="width: ' + sAcc + '%"></div>' +
            '</div>' +
          '</div>'
        );
      }).join('');
    }

    // 2026 Question Format Diagnostic Computation
    let pairTotal = 0, pairCorrect = 0;
    let stmtTotal = 0, stmtCorrect = 0;
    let multiTotal = 0, multiCorrect = 0;

    (STATE.playerQuestions || []).forEach(function (q) {
      const qText = q.question_text || '';
      const selected = STATE.testAnswers[q.id];
      const isRight = (selected !== undefined && selected === q.correct_index);

      if (q.pattern_type === 'pair_matching' || qText.toLowerCase().includes('pair') || qText.includes('Only one') || qText.includes('Only two')) {
        pairTotal++;
        if (isRight) pairCorrect++;
      } else if (q.pattern_type === 'statement_i_ii' || qText.includes('Statement-I') || qText.includes('Statement-II')) {
        stmtTotal++;
        if (isRight) stmtCorrect++;
      } else {
        multiTotal++;
        if (isRight) multiCorrect++;
      }
    });

    const pPairAcc = pairTotal > 0 ? Math.round((pairCorrect / pairTotal) * 100) : 0;
    const pStmtAcc = stmtTotal > 0 ? Math.round((stmtCorrect / stmtTotal) * 100) : 0;
    const pMultiAcc = multiTotal > 0 ? Math.round((multiCorrect / multiTotal) * 100) : 0;

    const elPairAcc = document.getElementById('reportPatternPairAcc');
    const elPairCount = document.getElementById('reportPatternPairCount');
    const elStmtAcc = document.getElementById('reportPatternStmtAcc');
    const elStmtCount = document.getElementById('reportPatternStmtCount');
    const elMultiAcc = document.getElementById('reportPatternMultiAcc');
    const elMultiCount = document.getElementById('reportPatternMultiCount');

    if (elPairAcc) elPairAcc.textContent = pairTotal > 0 ? (pPairAcc + '%') : 'N/A';
    if (elPairCount) elPairCount.textContent = pairCorrect + ' / ' + pairTotal + ' Solved';
    if (elStmtAcc) elStmtAcc.textContent = stmtTotal > 0 ? (pStmtAcc + '%') : 'N/A';
    if (elStmtCount) elStmtCount.textContent = stmtCorrect + ' / ' + stmtTotal + ' Solved';
    if (elMultiAcc) elMultiAcc.textContent = multiTotal > 0 ? (pMultiAcc + '%') : 'N/A';
    if (elMultiCount) elMultiCount.textContent = multiCorrect + ' / ' + multiTotal + ' Solved';

    // 1-Click Targeted Remedial Drill Button Setup
    const reattemptBtn = document.getElementById('reportReattemptWrongsBtn');
    if (reattemptBtn) {
      if (res.wrongCount > 0) {
        reattemptBtn.classList.remove('hidden');
        reattemptBtn.onclick = function () {
          generateAndStartMock('weakness', ['adaptive'], 'exam', {
            customQuestions: res.wrongQuestions,
            questionCount: res.wrongQuestions.length,
            title: 'Targeted Remedial Drill (' + res.wrongQuestions.length + ' Missed Qs)'
          });
        };
      } else {
        reattemptBtn.classList.add('hidden');
      }
    }

    // Save All Mistakes Button Setup
    const saveBtn = document.getElementById('reportSaveMistakesBtn');
    const saveText = document.getElementById('reportSaveMistakesText');
    if (saveBtn && saveText) {
      if (res.wrongCount > 0) {
        saveText.textContent = 'Save ' + res.wrongCount + ' Wrong Answers to Mistakes Notebook';
        saveBtn.disabled = false;
        saveBtn.className = 'mt-2 w-full py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-bold text-xs border border-amber-500/40 transition-all cursor-pointer flex items-center justify-center gap-2';
        saveBtn.onclick = function () {
          res.wrongQuestions.forEach(function (q) {
            STATE.mistakes.add(q.id);
            if (!STATE.pyqMap || !STATE.pyqMap[q.id]) {
              if (!STATE.customMistakes) STATE.customMistakes = {};
              STATE.customMistakes[q.id] = q;
            }
          });
          persistState();
          updateDashboardActivity();
          saveText.textContent = '✓ ' + res.wrongCount + ' Wrong Answers Saved to Notebook!';
          saveBtn.className = 'mt-2 w-full py-2.5 rounded-xl bg-emerald-500/20 text-emerald-300 font-bold text-xs border border-emerald-500/40 cursor-default flex items-center justify-center gap-2';
          showToast('Saved ' + res.wrongCount + ' mistakes to your Mistakes Notebook!');
        };
      } else {
        saveText.textContent = '🎉 100% Accuracy! Zero Mistakes Recorded!';
        saveBtn.disabled = true;
        saveBtn.className = 'mt-2 w-full py-2.5 rounded-xl bg-slate-800/60 text-slate-400 font-bold text-xs border border-slate-700/60 cursor-default flex items-center justify-center gap-2 opacity-70';
        saveBtn.onclick = null;
      }
    }
  }

  // Dashboard Mock Tests & Practice Sessions History Widget
  function buildScorecardHeading(h) {
    var subjects = (h && h.subjects && h.subjects.length) ? h.subjects.slice() : [];
    var topics = (h && h.topics && h.topics.length) ? h.topics.slice() : [];
    if (!subjects.length && h && h.fullResult && h.fullResult.subjectStats) {
      subjects = Object.keys(h.fullResult.subjectStats);
    }
    var pyqMap = STATE.pyqMap || {};
    if ((!subjects.length || !topics.length) && h && Array.isArray(h.questionIds)) {
      var sMap = {}, tMap = {};
      subjects.forEach(function (s) { sMap[s] = true; });
      topics.forEach(function (t) { tMap[t] = true; });
      h.questionIds.forEach(function (qid) {
        var q = pyqMap[qid];
        if (q) {
          if (q.subject) sMap[q.subject] = true;
          var tp = (q.sub_topic || q.topic || q.section || '').trim();
          if (tp) tMap[tp] = true;
        }
      });
      if (!subjects.length) subjects = Object.keys(sMap);
      if (!topics.length) topics = Object.keys(tMap);
    }
    var rawTitle = String((h && h.title) || 'UPSC Mock Test');
    var heading = rawTitle;
    if (subjects.length) {
      var subjStr = subjects.slice(0, 3).join(' • ') + (subjects.length > 3 ? ' +' + (subjects.length - 3) : '');
      var yrMatch = rawTitle.match(/\b(20\d{2}(?:[–-]20\d{2})?)\b/);
      var isCa = /contemporary|current affairs|magazine|ca\b/i.test(rawTitle);
      heading = subjStr + (isCa ? ' (Current Affairs)' : '') + (yrMatch && subjStr.indexOf(yrMatch[1]) === -1 ? ' • ' + yrMatch[1] : '');
    }
    var topicLine = topics.length ? topics.slice(0, 3).join(' · ') + (topics.length > 3 ? ' +' + (topics.length - 3) + ' more' : '') : '';
    return { heading: heading, topicLine: topicLine };
  }

  function deduplicateMockHistory(list) {
    if (!Array.isArray(list)) return [];
    const seenIds = new Set();
    const seenSigs = new Set();
    const out = [];
    list.forEach(function (item) {
      if (!item || typeof item !== 'object') return;
      const id = String(item.id || '').trim();
      const qIds = Array.isArray(item.questionIds) ? item.questionIds.slice(0, 10).join(',') : '';
      const sig = [
        String(item.title || '').trim().toLowerCase(),
        String(item.netScore !== undefined ? item.netScore : ''),
        String(item.attemptedCount !== undefined ? item.attemptedCount : ''),
        String(item.totalQuestions !== undefined ? item.totalQuestions : ''),
        qIds
      ].join('|');
      if (id && seenIds.has(id)) return;
      if (seenSigs.has(sig)) return;
      if (id) seenIds.add(id);
      seenSigs.add(sig);
      out.push(item);
    });
    return out;
  }

  function renderDashboardMockHistory() {
    const badge = document.getElementById('dashMockCountBadge');
    const container = document.getElementById('dashMockHistoryContainer');
    if (!container) return;

    const history = deduplicateMockHistory(STATE.mockHistory || []);
    STATE.mockHistory = history;
    if (badge) badge.textContent = history.length + ' Test' + (history.length === 1 ? '' : 's');

    if (history.length === 0) {
      container.innerHTML = (
        '<div class="p-6 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 text-center flex flex-col items-center gap-3">' +
          '<div class="w-10 h-10 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center text-lg">📊</div>' +
          '<div class="flex flex-col gap-1">' +
            '<span class="text-xs font-bold text-slate-800 dark:text-slate-200">No Scorecards Yet</span>' +
            '<span class="text-[11px] text-slate-500 dark:text-slate-400 max-w-xs leading-relaxed">Complete a practice set of 5+ questions or any timed mock to unlock your score report.</span>' +
          '</div>' +
          '<button type="button" onclick="window.openMockGenerator()" class="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-xs transition cursor-pointer">' +
            '⚡ Start a Quick Mock →' +
          '</button>' +
        '</div>'
      );
      return;
    }

    container.innerHTML = history.map(function (h) {
      const dateStr = new Date(h.timestamp).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      const info = buildScorecardHeading(h);
      const qTotalTxt = h.totalQuestions ? ('/' + h.totalQuestions) : '';
      return (
        '<button type="button" class="mock-history-item w-full text-left p-3.5 rounded-2xl bg-slate-50 hover:bg-amber-500/10 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 hover:border-amber-500/50 flex items-start justify-between gap-2 text-xs cursor-pointer transition-all shadow-xs group" data-mockid="' + escapeHtml(String(h.id)) + '">' +
          '<div class="flex flex-col min-w-0 flex-1">' +
            '<div class="flex items-start justify-between gap-1.5">' +
              '<span class="font-extrabold text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 leading-snug">' + escapeHtml(info.heading) + '</span>' +
              '<span class="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-800 dark:text-amber-300 font-bold shrink-0">Scorecard →</span>' +
            '</div>' +
            (info.topicLine ? '<span class="text-[11px] text-slate-600 dark:text-slate-300 font-medium mt-1 leading-snug">' + escapeHtml(info.topicLine) + '</span>' : '') +
            '<span class="text-[10px] text-slate-500 dark:text-slate-400 font-mono mt-1">' + dateStr + ' · ' + h.accuracy + '% acc · ' + (h.attemptedCount != null ? h.attemptedCount : 'All') + qTotalTxt + ' attempted</span>' +
          '</div>' +
          '<div class="flex flex-col items-end shrink-0 pl-1">' +
            '<span class="font-black font-mono text-sm ' + (h.isAboveCutoff ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400') + '">' + (h.netScore > 0 ? '+' : '') + h.netScore + '</span>' +
            '<span class="text-[9px] font-mono text-slate-400">/ ' + h.maxMarks + ' Marks</span>' +
          '</div>' +
        '</button>'
      );
    }).join('');

    container.querySelectorAll('.mock-history-item').forEach(function (item) {
      item.addEventListener('click', function (e) {
        const mockId = e.currentTarget.getAttribute('data-mockid');
        window.openMockHistoryResult(mockId);
      });
    });
  }

  window.returnFromReportToDashboard = function () {
    STATE.isExamMode = false;
    STATE.isReviewMode = false;
    STATE.currentTest = null;
    stopExamTimer();
    switchViewMode('dashboard');
  };

  // ==========================================================
  // QUESTION PLAYER RENDERING (ZERO-SCROLL 1-AT-A-TIME)
  // ==========================================================

  
  // Helper to check if an option is eliminated by sliced statements
  
  // Option-by-Option Distractor Deep Dive Analysis
  // ==========================================================
  // MULTI-ENGINE FORENSIC DISTRACTOR & COGNITIVE TRAP ANALYZER
  // ==========================================================
  function getDistractorAnalysis(q) {
    if (!q || !q.options) return [];
    const letters = ['A', 'B', 'C', 'D'];
    const correctIdx = q.correct_index;

    // ENGINE 1: Check for pre-computed bespoke option analysis (Array or Object map)
    if (Array.isArray(q.option_analysis) && q.option_analysis.length === q.options.length) {
      return q.option_analysis.map(function (item, idx) {
        const isCorrect = (idx === correctIdx);
        const diagText = item.diagnosis || item.verdict || '';
        const statusLabel = item.label || (isCorrect ? 'Official UPSC Key' : (item.status && item.status !== 'Incorrect' ? item.status : 'Examiner Distractor'));
        return {
          letter: letters[idx] || item.letter || item.option,
          optionText: q.options[idx],
          isCorrect: isCorrect,
          label: statusLabel,
          badgeType: isCorrect ? 'correct' : (item.badge_type || 'trap'),
          diagnosis: diagText,
          examinerCraft: item.examiner_craft || '',
          mentalFilter: item.mental_filter || ''
        };
      });
    }
    if (q.option_analysis && !Array.isArray(q.option_analysis) && typeof q.option_analysis === 'object') {
      return q.options.map(function (optText, idx) {
        const letter = letters[idx] || String.fromCharCode(65 + idx);
        const isCorrect = (idx === correctIdx);
        const rawDiag = q.option_analysis['Option ' + letter] || q.option_analysis[letter] || q.option_analysis['option_' + letter.toLowerCase()] || '';
        if (rawDiag) {
          return {
            letter: letter,
            optionText: optText,
            isCorrect: isCorrect,
            label: isCorrect ? 'Official UPSC Key' : 'Examiner Distractor',
            badgeType: isCorrect ? 'correct' : 'trap',
            diagnosis: String(rawDiag),
            examinerCraft: '',
            mentalFilter: ''
          };
        }
        return null;
      }).filter(Boolean).length === q.options.length ? q.options.map(function (optText, idx) {
        const letter = letters[idx] || String.fromCharCode(65 + idx);
        const isCorrect = (idx === correctIdx);
        const rawDiag = q.option_analysis['Option ' + letter] || q.option_analysis[letter] || q.option_analysis['option_' + letter.toLowerCase()] || '';
        return {
          letter: letter,
          optionText: optText,
          isCorrect: isCorrect,
          label: isCorrect ? 'Official UPSC Key' : 'Examiner Distractor',
          badgeType: isCorrect ? 'correct' : 'trap',
          diagnosis: String(rawDiag),
          examinerCraft: '',
          mentalFilter: ''
        };
      }) : [];
    }

    // Check if question is a statement combination (e.g. "1 and 2 only", "2 and 3", "1, 2 and 3")
    const isStatementComb = q.options.some(function (o) {
      return /^(?:1|2|3|4|only|none|all)/i.test(o.trim()) && /(?:only|and|\d)/i.test(o);
    });

    const rawExpl = q.explanation || '';
    const trapText = q.elimination_trap || '';
    const qText = q.question_text || '';

    // ENGINE 2: Multi-Statement Bundle Contamination & Omission Resolver
    if (isStatementComb) {
      const stmtMap = {};
      const stmtRegex = /(?:^|\n)\s*([1-4])\.\s*([\s\S]*?)(?=(?:\n\s*[1-4]\.|\n\s*Which of the statements|\n\s*Select the correct|$))/g;
      let m;
      while ((m = stmtRegex.exec(qText)) !== null) {
        stmtMap[m[1]] = m[2].trim().replace(/\s+/g, ' ');
      }

      const stmtStatus = {};
      for (let sNum = 1; sNum <= 4; sNum++) {
        const sNumStr = String(sNum);
        const isIncorrectPattern = new RegExp('(?:Statement\\s*' + sNumStr + '|Stmt\\s*' + sNumStr + '|Statement\\s*\\([a-z0-9,\\s]*' + sNumStr + '[a-z0-9,\\s]*\\))\\s*(?:is|are)?\\s*(?:not\\s*correct|incorrect|false|untrue)', 'i');
        const isCorrectPattern = new RegExp('(?:Statement\\s*' + sNumStr + '|Stmt\\s*' + sNumStr + '|Statement\\s*\\([a-z0-9,\\s]*' + sNumStr + '[a-z0-9,\\s]*\\))\\s*(?:is|are)?\\s*(?:correct|true|valid)', 'i');

        if (isIncorrectPattern.test(rawExpl)) {
          stmtStatus[sNumStr] = false;
        } else if (isCorrectPattern.test(rawExpl)) {
          stmtStatus[sNumStr] = true;
        }
      }

      const trapNumMatch = trapText.match(/Statement\s*([1-4])|Stmt\s*([1-4])/i);
      const trapNum = trapNumMatch ? (trapNumMatch[1] || trapNumMatch[2]) : null;
      if (trapNum && stmtStatus[trapNum] === undefined) {
        stmtStatus[trapNum] = false;
      }

      return q.options.map(function (opt, idx) {
        const isCorrect = (idx === correctIdx);
        const letter = letters[idx];

        if (isCorrect) {
          const firstLine = (rawExpl.split('\n')[0] || '').replace(/^[•\-\*]\s*/, '');
          return {
            letter: letter,
            optionText: opt,
            isCorrect: true,
            label: 'Official UPSC Key',
            badgeType: 'correct',
            diagnosis: 'Authentic combination directly ratified by the official UPSC key. ' + firstLine,
            examinerCraft: 'Verifiable statutory, constitutional, and empirical alignment.',
            mentalFilter: 'Confirm all assertions in this bundle independently withstand negative elimination checks.'
          };
        }

        const numsInOpt = [];
        for (let s = 1; s <= 4; s++) {
          const re = new RegExp('(?:^|\\D)' + s + '(?:\\D|$)');
          if (re.test(opt)) numsInOpt.push(String(s));
        }

        const badNum = numsInOpt.find(function (n) { return stmtStatus[n] === false; }) || trapNum;

        if (badNum && numsInOpt.includes(badNum)) {
          const badStmtSnippet = stmtMap[badNum] ? ' ("' + stmtMap[badNum].slice(0, 65) + '...")' : '';
          return {
            letter: letter,
            optionText: opt,
            isCorrect: false,
            label: '🚫 Contaminated by Stmt ' + badNum,
            badgeType: 'trap',
            diagnosis: 'Option collapses because it includes false Statement ' + badNum + badStmtSnippet + '. ' + (trapText ? 'Trap breakdown: ' + trapText : 'Failed validation under official key criteria.'),
            examinerCraft: 'Classic bundle contamination: pairing authentic statements with one subtle error to entrap candidates relying on partial knowledge.',
            mentalFilter: 'Single-cut rule: verifying Statement ' + badNum + ' as false instantly knocks out this option without needing to review remaining statements.'
          };
        }

        return {
          letter: letter,
          optionText: opt,
          isCorrect: false,
          label: '⚠️ Incomplete Bundle (Omission Trap)',
          badgeType: 'omission',
          diagnosis: 'Incomplete combination. Leaves out other valid statements verified by the official key. ' + (trapText ? 'Examine: ' + trapText : ''),
          examinerCraft: 'Omission bait: testing whether candidates confirm the full scope of correct statements or stop prematurely.',
          mentalFilter: 'When statements are independent, ensure the bundle captures every valid assertion.'
        };
      });
    }

    // ENGINE 3: Semantic Heuristic Classifier for Direct Concept Questions
    return q.options.map(function (opt, idx) {
      const isCorrect = (idx === correctIdx);
      const letter = letters[idx];

      if (isCorrect) {
        return {
          letter: letter,
          optionText: opt,
          isCorrect: true,
          label: 'Official UPSC Key',
          badgeType: 'correct',
          diagnosis: rawExpl.replace(/^[•\-\*]\s*/, '') || 'Accurate assertion directly validated by official UPSC key.',
          examinerCraft: 'Statutorily accurate proposition reflecting authentic framework benchmarks.',
          mentalFilter: 'Direct match with core syllabus benchmark.'
        };
      }

      const optLower = opt.toLowerCase();
      let label = 'Examiner Distractor';
      let badgeType = 'trap';
      let diagnosis = '';
      let craft = '';
      let filter = '';

      // Pattern A: Extreme Absolute Qualifier
      const extremeMatch = optLower.match(/\b(exclusively|only|all|never|none|solely|entirely|prohibits? any|mandatory for all|every)\b/);
      if (extremeMatch) {
        label = '⚡ Extreme Absolute Trap ("' + extremeMatch[1] + '")';
        badgeType = 'extreme';
        diagnosis = 'Injects an absolute categorical constraint ("' + extremeMatch[1] + '"). In ' + (q.subject || 'UPSC') + ', institutional mandates and empirical systems rarely operate in unconditional binaries.';
        craft = 'Examiners take a nuanced general application and harden it with an extreme qualifier to force a false boundary.';
        filter = 'The word "' + extremeMatch[1] + '" carries an overwhelmingly high failure rate in UPSC prelims unless grounded in strict constitutional mandates.';
      }
      // Pattern B: Numerical, Metric, or Baseline Year Decoy
      else if (/\b\d+(?:\.\d+)?(?:%|x\d+|(?:\s*(?:years?|months?|days?|mw|g-secs?|bps|crore|billion|trillion|km|meters?)))\b/i.test(opt) || /\b(19\d\d|20\d\d)\b/.test(opt)) {
        const numMatch = opt.match(/\b\d+(?:\.\d+)?(?:%|x\d+|(?:\s*(?:years?|months?|days?|mw|bps|crore|billion|trillion)))/i) || opt.match(/\b(19\d\d|20\d\d)\b/);
        const val = numMatch ? numMatch[0] : 'metric';
        label = '🔢 Numerical Decoy / Threshold Bait (' + val + ')';
        badgeType = 'number';
        diagnosis = 'Manipulates quantitative thresholds or baseline targets (' + val + '). ' + (trapText ? trapText + '. ' : '') + 'Examiners alter numerical deadlines or borrow figures from adjacent current affairs to test memory precision.';
        craft = 'Borrowing numbers from an adjacent topic or inventing false numerical symmetry to bait half-prepared aspirants.';
        filter = 'When numbers repeat across options or mimic the question title, check whether the figure belongs to a completely different convention.';
      }
      // Pattern C: Regulatory or Institutional Authority Swap
      else if (/\b(ministry of|department of|niti aayog|rbi|sebi|unfccc|cbd|who|wto|world bank|imf|oecd|iea)\b/i.test(opt)) {
        const instMatch = opt.match(/\b(ministry of\s+[\w\s]+|department of\s+[\w\s]+|niti aayog|rbi|sebi|unfccc|cbd|who|wto|world bank|imf|oecd|iea)\b/i);
        const inst = instMatch ? instMatch[0] : 'institution';
        label = '🏛️ Nodal Authority Swap (' + inst + ')';
        badgeType = 'authority';
        diagnosis = 'Substitutes "' + inst + '" as the operational authority. UPSC frequently swaps statutory boards, parent ministries, and multilateral agencies to test administrative governance boundaries.';
        craft = 'Replacing the actual implementing body with a high-visibility agency that sounds plausible.';
        filter = 'Always verify the statutory mandate: distinguish autonomous technical boards from parent executive ministries.';
      }
      // Pattern D: Contextual Domain or Category Transposition
      else {
        label = '🔀 Domain / Concept Transposition';
        badgeType = 'trap';
        diagnosis = trapText ? trapText + '. ' + 'Misattributes characteristics of a related concept to ' + (q.sub_topic || q.subject) + '.' : 'Plausible distractor borrowing terminology from related ' + (q.subject || 'GS') + ' topics to test conceptual boundary precision.';
        craft = 'Examiners rarely invent nonsense; they transplant real facts from an adjacent syllabus chapter to make the distractor sound authoritative.';
        filter = 'Anchor the question stem: verify whether the statement belongs to this specific subject matter or is imported from a related topic.';
      }

      return {
        letter: letter,
        optionText: opt,
        isCorrect: false,
        label: label,
        badgeType: badgeType,
        diagnosis: diagnosis,
        examinerCraft: craft,
        mentalFilter: filter
      };
    });
  }

  function getEliminatingStatementNum(optText, slicedMap) {
    if (!slicedMap) return null;
    const slicedNums = Object.keys(slicedMap).filter(function (k) { return slicedMap[k]; });
    if (slicedNums.length === 0) return null;

    for (let i = 0; i < slicedNums.length; i++) {
      const num = slicedNums[i];
      // Check if option text contains statement number (e.g. "1 and 2 only", "2 and 3", "2 only", "1, 2 and 3")
      const regex = new RegExp('(?:^|\\D)' + num + '(?:\\D|$)');
      if (regex.test(optText)) {
        return num;
      }
    }
    return null;
  }


  window.openMockHistoryResult = function (mockId) {
    const item = (STATE.mockHistory || []).find(function (h) { return String(h.id) === String(mockId); });
    if (!item) return;

    const info = buildScorecardHeading(item);
    const displayTitle = info.topicLine ? (info.heading + ' — ' + info.topicLine) : info.heading;

    if (item.fullResult) {
      STATE.testResults = Object.assign({}, item.fullResult, { title: displayTitle });
    } else {
      const qTotal = item.totalQuestions || 25;
      const att = item.attemptedCount || qTotal;
      const acc = item.accuracy || 50;
      const cor = Math.round((acc / 100) * att);
      const wrg = att - cor;
      const gross = cor * 2.0;
      const bleed = Number((wrg * 0.66).toFixed(2));
      const net = item.netScore !== undefined ? item.netScore : Number((gross - bleed).toFixed(2));
      const maxM = item.maxMarks || (qTotal * 2.0);
      const cutoff = Number(((qTotal / 100) * 88.0).toFixed(1));

      STATE.testResults = {
        id: item.id,
        title: item.title,
        timestamp: item.timestamp,
        totalQuestions: qTotal,
        attemptedCount: att,
        correctCount: cor,
        wrongCount: wrg,
        grossScore: gross,
        negativeBleed: bleed,
        netScore: net,
        maxMarks: maxM,
        benchmarkCutoff: cutoff,
        cutoffDelta: Number((net - cutoff).toFixed(2)),
        isAboveCutoff: net >= cutoff,
        accuracy: acc,
        timeSpentSecs: 900,
        subjectStats: {},
        wrongQuestions: [],
        leaks: {
          concept: Math.ceil(wrg * 0.35),
          silly: Math.ceil(wrg * 0.30),
          elimination: Math.ceil(wrg * 0.20),
          memory: Math.max(0, wrg - (Math.ceil(wrg * 0.35) + Math.ceil(wrg * 0.30) + Math.ceil(wrg * 0.20)))
        }
      };
    }

    if (item.questionIds && item.questionIds.length > 0) {
      const pyqMap = STATE.pyqMap || {};
      STATE.playerQuestions = item.questionIds.map(function (id) {
        return pyqMap[id] || STATE.pyqs.find(function (q) { return q.id === id; }) || (STATE.ca_pyqs || []).find(function (q) { return q.id === id; });
      }).filter(Boolean);
    }
    if (!STATE.playerQuestions || STATE.playerQuestions.length === 0) {
      STATE.playerQuestions = STATE.pyqs.slice(0, item.totalQuestions || 25);
    }

    STATE.testAnswers = item.testAnswers || {};
    STATE.currentTest = { title: displayTitle };
    STATE.isExamMode = false;
    STATE.isReviewMode = true;
    STATE.playerIndex = 0;

    renderForensicScorecard(STATE.testResults);
    switchViewMode('report');
    showToast('📊 Loaded Scorecard: ' + info.heading);
  };


  function renderBehavioralTagger(q) {
    const group = document.getElementById('playerDiagTagGroup');
    if (!group || !q) return;

    const currentTag = STATE.leakTags[q.id];
    const tagDefs = [
      { id: 'concept', label: '🔴 Conceptual', color: 'rose' },
      { id: 'silly', label: '🟡 Silly Trap', color: 'amber' },
      { id: 'elimination', label: '🔵 Over-Elim', color: 'blue' },
      { id: 'memory', label: '🟣 Memory', color: 'purple' }
    ];

    group.querySelectorAll('.player-tag-btn').forEach(function (btn) {
      const tag = btn.getAttribute('data-tag');
      const def = tagDefs.find(function (d) { return d.id === tag; });
      if (!def) return;

      if (currentTag === tag) {
        if (tag === 'concept') btn.className = 'player-tag-btn p-2.5 rounded-xl bg-rose-500 text-white font-black border-2 border-rose-300 shadow-md cursor-pointer';
        else if (tag === 'silly') btn.className = 'player-tag-btn p-2.5 rounded-xl bg-amber-500 text-slate-950 font-black border-2 border-amber-300 shadow-md cursor-pointer';
        else if (tag === 'elimination') btn.className = 'player-tag-btn p-2.5 rounded-xl bg-blue-500 text-white font-black border-2 border-blue-300 shadow-md cursor-pointer';
        else if (tag === 'memory') btn.className = 'player-tag-btn p-2.5 rounded-xl bg-purple-500 text-white font-black border-2 border-purple-300 shadow-md cursor-pointer';
        btn.textContent = def.label + ' ✓';
      } else {
        btn.className = 'player-tag-btn p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-semibold hover:border-slate-400 cursor-pointer';
        btn.textContent = def.label;
      }

      btn.onclick = function () {
        if (STATE.leakTags[q.id] === tag) {
          delete STATE.leakTags[q.id];
        } else {
          STATE.leakTags[q.id] = tag;
          STATE.mistakes.add(q.id);
        }
        persistState();
        renderBehavioralTagger(q);
        updateDashboardActivity();
        renderMistakesModal();
      };
    });
  }

  function updateStrategyHUD() {
    const hud = document.getElementById('playerStrategyHUD');
    const strat = STATE.activeStrategy;
    if (!hud) return;

    if (!strat || !strat.isActive) {
      hud.classList.add('hidden');
      return;
    }

    hud.classList.remove('hidden');

    const totalAtt = (strat.counts.sure || 0) + (strat.counts.fifty || 0) + (strat.counts.wild || 0);
    const attText = document.getElementById('playerStrategyAttemptsText');
    const sureBadge = document.getElementById('hudSureBadge');
    const fiftyBadge = document.getElementById('hudFiftyBadge');
    const wildBadge = document.getElementById('hudWildBadge');

    if (attText) attText.textContent = 'Attempts: ' + totalAtt + ' / ' + strat.targetTotal;
    if (sureBadge) sureBadge.textContent = '🟢 Sure: ' + (strat.counts.sure || 0) + ' / ' + strat.targetSure;
    if (fiftyBadge) fiftyBadge.textContent = '🟡 50:50: ' + (strat.counts.fifty || 0) + ' / ' + strat.targetFifty;
    
    if (wildBadge) {
      const wildCount = strat.counts.wild || 0;
      wildBadge.textContent = '🔴 Wild: ' + wildCount + ' / ' + strat.targetWild;
      if (wildCount > strat.targetWild) {
        wildBadge.className = 'px-2 py-0.5 rounded-lg bg-rose-500 text-white font-black border border-rose-400 animate-pulse';
      } else {
        wildBadge.className = 'px-2 py-0.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-400 font-bold border border-slate-300 dark:border-slate-700';
      }
    }
  }

  function setupConfidenceButtons(q) {
    const box = document.getElementById('playerConfidenceBox');
    const warn = document.getElementById('playerWildWarning');
    if (!box || !q) return;

    box.querySelectorAll('.conf-btn').forEach(function (btn) {
      const c = btn.getAttribute('data-conf');
      const isSelected = (STATE.currentConfidence === c);

      if (isSelected) {
        if (c === 'sure') btn.className = 'conf-btn px-2.5 py-1 rounded-lg text-[11px] font-black border cursor-pointer bg-emerald-500 text-white border-emerald-400 shadow-xs';
        else if (c === 'fifty') btn.className = 'conf-btn px-2.5 py-1 rounded-lg text-[11px] font-black border cursor-pointer bg-amber-500 text-slate-950 border-amber-400 shadow-xs';
        else btn.className = 'conf-btn px-2.5 py-1 rounded-lg text-[11px] font-black border cursor-pointer bg-rose-500 text-white border-rose-400 shadow-xs';
      } else {
        btn.className = 'conf-btn px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-all bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-400';
      }

      btn.onclick = function () {
        STATE.currentConfidence = c;
        setupConfidenceButtons(q);

        if (warn) {
          if (c === 'wild') {
            warn.classList.remove('hidden');
          } else {
            warn.classList.add('hidden');
          }
        }
      };
    });
  }

  function renderCurrentPlayerQuestion() {
    const questions = STATE.playerQuestions;
    if (!questions || questions.length === 0) return;

    const idx = STATE.playerIndex;
    const q = questions[idx];
    if (!q) return;

    updateStrategyHUD();
    setupConfidenceButtons(q);

    // Badges & Counters
    const qNumLabel = document.getElementById('playerQNumberLabel');
    const counterText = document.getElementById('playerCounterText');
    const subjBadge = document.getElementById('playerSubjectBadge');
    const yearBadge = document.getElementById('playerYearBadge');
    const diffBadge = document.getElementById('playerDiffBadge');

    if (qNumLabel) qNumLabel.textContent = 'QUESTION #' + (idx + 1) + ' OF ' + questions.length;
    if (counterText) counterText.textContent = 'Q ' + (idx + 1) + ' of ' + questions.length;
    if (subjBadge) subjBadge.textContent = q.subject || 'GS Paper 1';
    
    if (yearBadge) {
      if (q.exam === 'UPSC CDS') {
        yearBadge.innerHTML = '⚔️ UPSC CDS ' + (q.year || '2024');
        yearBadge.className = 'px-2 py-1 rounded-lg bg-blue-500/20 text-blue-300 border border-blue-500/30 text-xs font-mono font-bold';
      } else if (q.exam === 'UPSC CAPF') {
        yearBadge.innerHTML = '🎖️ UPSC CAPF ' + (q.year || '2024');
        yearBadge.className = 'px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-mono font-bold';
      } else if (q.exam === '2026 UPSC AI Mock') {
        yearBadge.innerHTML = '🤖 2026 AI Mock';
        yearBadge.className = 'px-2 py-1 rounded-lg bg-purple-500/20 text-purple-300 border border-purple-500/30 text-xs font-mono font-bold';
      } else if (q.month) {
        yearBadge.innerHTML = '📰 ' + q.month;
        yearBadge.className = 'px-2 py-1 rounded-lg bg-teal-500/20 text-teal-300 border border-teal-500/30 text-xs font-mono font-bold';
      } else {
        yearBadge.innerHTML = '🏆 UPSC CSE ' + (q.year || '2023');
        yearBadge.className = 'px-2 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 text-xs font-mono font-bold';
      }
    }
    const paperSrcBadge = document.getElementById('playerPaperSourceBadge');
    if (paperSrcBadge) {
      if (q.exam === '2026 UPSC AI Mock') {
        paperSrcBadge.textContent = '2026 UPSC Prelims AI Mock';
      } else if (q.month) {
        paperSrcBadge.textContent = '2026 Current Affairs Mock';
      } else if (q.exam === 'UPSC CDS' || q.exam === 'UPSC CAPF') {
        paperSrcBadge.textContent = q.exam + ' Official Paper';
      } else {
        paperSrcBadge.textContent = 'UPSC CSE Official GS Paper 1';
      }
    }
    if (diffBadge) diffBadge.textContent = q.difficulty || 'Moderate';

    const trustBadge = document.getElementById('playerSourceTrustBadge');
    if (trustBadge) {
      const rawTrust = String(q.upsc_official_key || '').trim();
      const leaksAnswer = /\boption\b|\bkey\s*[:(\-]|\banswer\s*[:(\-]|\([A-D]\)|^[A-D]$/i.test(rawTrust);
      if (STATE.isExamMode && !STATE.isReviewMode) {
        trustBadge.classList.add('hidden');
      } else if (rawTrust && !leaksAnswer) {
        trustBadge.classList.remove('hidden');
        trustBadge.textContent = '✓ ' + rawTrust;
      } else if (q.source_tag) {
        trustBadge.classList.remove('hidden');
        trustBadge.textContent = '✓ Sourced: ' + q.source_tag;
      } else {
        trustBadge.classList.remove('hidden');
        trustBadge.textContent = '✓ Verified Official Source';
      }
    }

    // Exam Mode vs Practice Mode Controls Top Bar
    const examControls = document.getElementById('playerExamControlsGroup');
    const practiceControls = document.getElementById('playerPracticeControlsGroup');
    const finishPracticeBtn = document.getElementById('playerFinishPracticeBtn');

    if (examControls) {
      if (STATE.isExamMode && !STATE.isReviewMode) {
        examControls.classList.remove('hidden');
        updateTimerDisplay();
      } else {
        examControls.classList.add('hidden');
      }
    }

    if (practiceControls) {
      if (STATE.isReviewMode) {
        practiceControls.classList.remove('hidden');
        if (finishPracticeBtn) {
          finishPracticeBtn.innerHTML = '<span>📊</span><span>View Scorecard</span>';
          finishPracticeBtn.className = 'px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-md transition-all cursor-pointer flex items-center gap-1.5';
        }
      } else if (!STATE.isExamMode) {
        practiceControls.classList.remove('hidden');
        if (finishPracticeBtn) {
          finishPracticeBtn.innerHTML = '<span>🏁</span><span class="hidden sm:inline">Finish &amp; View</span> <span>Report</span>';
          finishPracticeBtn.className = 'px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs shadow-md transition-all cursor-pointer flex items-center gap-1.5';
        }
      } else {
        practiceControls.classList.add('hidden');
      }
    }

    // Question Statement Text
    const qTextEl = document.getElementById('playerQuestionText');
    const cleanQText = cleanDisplayText(q.question_text || q.question || '');
    if (qTextEl) qTextEl.textContent = cleanQText;

    // Statement Slicer (Numbered Statements)
    const stmtsContainer = document.getElementById('playerStatementsContainer');
    if (stmtsContainer) {
      const statements = parseStatements(cleanQText);
      if (statements.length > 0) {
        stmtsContainer.innerHTML = (
          '<div class="p-3 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col gap-2">' +
            '<span class="text-[10px] font-mono uppercase font-bold text-slate-400">10-Second Statement Slicer (Tap to strike out false assertions):</span>' +
            '<div class="flex flex-col gap-1.5">' +
              statements.map(function (st) {
                const isSliced = STATE.slicedStatements[q.id] && STATE.slicedStatements[q.id][st.num];
                return (
                  '<div class="slice-stmt-row flex items-start gap-2 p-2 rounded-xl text-xs text-slate-300 hover:bg-amber-500/10 dark:hover:bg-slate-800 cursor-pointer transition-all ' + (isSliced ? 'stmt-sliced' : '') + '" data-qid="' + q.id + '" data-snum="' + st.num + '">' +
                    '<span class="font-bold font-mono px-1.5 py-0.2 rounded bg-slate-800 text-amber-400 text-[10px] shrink-0">' + st.num + '</span>' +
                    '<span class="leading-relaxed">' + escapeHtml(cleanDisplayText(st.text)) + '</span>' +
                    '<span class="text-rose-400 text-xs ml-auto shrink-0">' + (isSliced ? '✕ Cut' : 'Slice') + '</span>' +
                  '</div>'
                );
              }).join('') +
            '</div>' +
          '</div>'
        );

        stmtsContainer.querySelectorAll('.slice-stmt-row').forEach(function (row) {
          row.addEventListener('click', function (e) {
            const qId = e.currentTarget.getAttribute('data-qid');
            const sNum = parseInt(e.currentTarget.getAttribute('data-snum'), 10);
            if (!STATE.slicedStatements[qId]) STATE.slicedStatements[qId] = {};
            STATE.slicedStatements[qId][sNum] = !STATE.slicedStatements[qId][sNum];
            renderCurrentPlayerQuestion();
          });
        });
      } else {
        stmtsContainer.innerHTML = '';
      }
    }

    // Options Container (A, B, C, D)
    const optsContainer = document.getElementById('playerOptionsContainer');
    const confirmBox = document.getElementById('playerConfirmBox');
    const clearOptBtn = document.getElementById('playerClearOptionBtn');
    const letters = ['A', 'B', 'C', 'D'];

    // Distinguish between Exam Mode, Review Mode, and Practice Mode
    if (STATE.isExamMode && !STATE.isReviewMode) {
      // EXAM SIMULATION: Options recorded without revealing right/wrong
      const recordedIdx = STATE.testAnswers[q.id];
      const isRecorded = (recordedIdx !== undefined);
      const stagedIdx = STATE.stagedSelection;

      if (clearOptBtn) {
        if (isRecorded) {
          clearOptBtn.classList.remove('hidden');
          clearOptBtn.onclick = function () {
            delete STATE.testAnswers[q.id];
            renderCurrentPlayerQuestion();
            // toast removed
          };
        } else {
          clearOptBtn.classList.add('hidden');
        }
      }

      if (optsContainer) {
        optsContainer.innerHTML = (q.options || []).map(function (opt, oIdx) {
          let optStyle = 'light-inner-box bg-slate-950 border border-slate-800 hover:border-amber-500/50 text-slate-200';
          let statusBadge = '';

          const eliminatedByStmt = getEliminatingStatementNum(opt, STATE.slicedStatements[q.id]);

          if (eliminatedByStmt !== null) {
            optStyle = 'opacity-35 line-through border-dashed border-rose-400/50 bg-rose-500/5 dark:bg-rose-950/20 text-rose-700 dark:text-rose-400 pointer-events-none select-none';
            statusBadge = '<span class="px-2 py-0.5 rounded bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[10px] font-bold uppercase ml-auto">Ruled out (Stmt #' + eliminatedByStmt + ') ✗</span>';
          } else if (isRecorded && recordedIdx === oIdx) {
            optStyle = 'bg-amber-500/20 border-2 border-amber-500 text-amber-300 font-bold shadow-md';
            statusBadge = '<span class="px-2 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-black uppercase ml-auto">Recorded Choice ✓</span>';
          } else if (stagedIdx === oIdx) {
            optStyle = 'bg-amber-500/20 border-2 border-amber-500 text-amber-300 font-bold';
            statusBadge = '<span class="px-2 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-black uppercase ml-auto">Tap Confirm to Lock</span>';
          }

          return (
            '<button type="button" class="player-opt-btn p-3.5 rounded-2xl flex items-center gap-3 transition-all text-left text-xs sm:text-sm cursor-pointer ' + optStyle + '" data-oidx="' + oIdx + '">' +
              '<span class="w-6 h-6 rounded-xl flex items-center justify-center font-bold text-xs bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-white shrink-0 font-mono">' + letters[oIdx] + '</span>' +
              '<span class="leading-relaxed flex-1">' + escapeHtml(cleanDisplayText(opt)) + '</span>' +
              statusBadge +
            '</button>'
          );
        }).join('');

        optsContainer.querySelectorAll('.player-opt-btn').forEach(function (btn) {
          btn.addEventListener('click', function (e) {
            const oIdx = parseInt(e.currentTarget.getAttribute('data-oidx'), 10);
            STATE.stagedSelection = oIdx;
            if (confirmBox) confirmBox.classList.remove('hidden');
            renderCurrentPlayerQuestion();
          });
        });
      }

      if (confirmBox) {
        if (stagedIdx !== null) {
          confirmBox.classList.remove('hidden');
        } else {
          confirmBox.classList.add('hidden');
        }
      }

      // Hide Explanation Box in Exam Mode
      const expBox = document.getElementById('playerExplanationBox');
      if (expBox) expBox.classList.add('hidden');
      const distractorBox = document.getElementById('playerDistractorDeepDiveBox');
      if (distractorBox) distractorBox.innerHTML = '';

    } else if (STATE.isReviewMode) {
      // POST-TEST REVIEW MODE: Show Candidate's Pick vs Official Key
      if (clearOptBtn) clearOptBtn.classList.add('hidden');
      if (confirmBox) confirmBox.classList.add('hidden');

      const userPick = STATE.testAnswers[q.id];
      const isAttempted = (userPick !== undefined);
      const isCorrect = isAttempted && (userPick === q.correct_index);

      if (optsContainer) {
        optsContainer.innerHTML = (q.options || []).map(function (opt, oIdx) {
          let optStyle = 'light-inner-box bg-slate-950 border border-slate-800 opacity-60 text-slate-400';
          let statusBadge = '';

          const isOfficialKey = (oIdx === q.correct_index);
          const isUserSelection = (oIdx === userPick);

          if (isOfficialKey) {
            optStyle = 'bg-emerald-500/20 border-2 border-emerald-500 text-emerald-300 font-bold';
            statusBadge = '<span class="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 text-[10px] font-black uppercase ml-auto">Official Key ✓</span>';
          } else if (isUserSelection && !isCorrect) {
            optStyle = 'bg-rose-500/20 border-2 border-rose-500 text-rose-300 font-bold';
            statusBadge = '<span class="px-2 py-0.5 rounded bg-rose-500 text-slate-950 text-[10px] font-black uppercase ml-auto">Your Pick ✗ (-0.66)</span>';
          }

          return (
            '<div class="p-3.5 rounded-2xl flex items-center gap-3 transition-all text-left text-xs sm:text-sm ' + optStyle + '">' +
              '<span class="w-6 h-6 rounded-xl flex items-center justify-center font-bold text-xs bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-white shrink-0 font-mono">' + letters[oIdx] + '</span>' +
              '<span class="leading-relaxed flex-1">' + escapeHtml(cleanDisplayText(opt)) + '</span>' +
              statusBadge +
            '</div>'
          );
        }).join('');
      }

      // Show Full Explanation & Traps
      const expBox = document.getElementById('playerExplanationBox');
      if (expBox) {
        expBox.classList.remove('hidden');

        const resBanner = document.getElementById('playerResultBanner');
        const resText = document.getElementById('playerResultText');
        const marksDelta = document.getElementById('playerMarksDelta');
        const trapTextEl = document.getElementById('playerTrapText');
        const expTextEl = document.getElementById('playerExplanationText');

        if (!isAttempted) {
          if (resBanner) resBanner.className = 'p-3.5 rounded-2xl flex items-center justify-between text-xs font-bold bg-slate-800/80 text-slate-300 border border-slate-700';
          if (resText) resText.textContent = '⚪ Question Unattempted (0.00 Marks)';
          if (marksDelta) marksDelta.textContent = '0.00 Marks';
        } else if (isCorrect) {
          if (resBanner) resBanner.className = 'p-3.5 rounded-2xl flex items-center justify-between text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
          if (resText) resText.textContent = '✓ Correct Answer (+2.00 Marks)';
          if (marksDelta) marksDelta.textContent = '+2.00 Marks';
        } else {
          if (resBanner) resBanner.className = 'p-3.5 rounded-2xl flex items-center justify-between text-xs font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40';
          if (resText) resText.textContent = '✗ Incorrect Answer (-0.66 Penalty)';
          if (marksDelta) marksDelta.textContent = '-0.66 Marks';
        }

        if (trapTextEl) trapTextEl.textContent = cleanDisplayText(q.elimination_trap || 'UPSC tests subtle word substitutions between statutory requirements and constitutional definitions.');
        if (expTextEl) expTextEl.textContent = cleanDisplayText(q.explanation || 'Official UPSC key validated explanation.');
        const citEl = document.getElementById('playerCitationText');
        if (citEl && q.standard_book_ref) citEl.textContent = 'Standard Reference: ' + q.standard_book_ref;
        renderPlayerDistractorDeepDive(q);
        renderBehavioralTagger(q);
        renderPlayerMainsLinkage(q);
      }

    } else {
      // REGULAR PRACTICE / TUTOR MODE (Immediate feedback)
      if (clearOptBtn) clearOptBtn.classList.add('hidden');
      const userAns = STATE.answers[q.id];
      const isAnswered = !!userAns;
      const stagedIdx = STATE.stagedSelection;

      if (optsContainer) {
        optsContainer.innerHTML = (q.options || []).map(function (opt, oIdx) {
          let optStyle = 'light-inner-box bg-slate-950 border border-slate-800 hover:border-amber-500/50 text-slate-200';
          let statusBadge = '';

          const eliminatedByStmt = (!isAnswered) ? getEliminatingStatementNum(opt, STATE.slicedStatements[q.id]) : null;

          if (eliminatedByStmt !== null) {
            optStyle = 'opacity-35 line-through border-dashed border-rose-400/50 bg-rose-500/5 dark:bg-rose-950/20 text-rose-700 dark:text-rose-400 pointer-events-none select-none';
            statusBadge = '<span class="px-2 py-0.5 rounded bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[10px] font-bold uppercase ml-auto">Ruled out (Stmt #' + eliminatedByStmt + ') ✗</span>';
          } else if (isAnswered) {
            const isCorrectChoice = oIdx === q.correct_index;
            const isUserChoice = oIdx === userAns.selectedIndex;

            if (isCorrectChoice) {
              optStyle = 'bg-emerald-500/20 border-2 border-emerald-500 text-emerald-300 font-bold';
              statusBadge = '<span class="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 text-[10px] font-black uppercase ml-auto">Official Key ✓</span>';
            } else if (isUserChoice && !userAns.isCorrect) {
              optStyle = 'bg-rose-500/20 border-2 border-rose-500 text-rose-300 font-bold';
              statusBadge = '<span class="px-2 py-0.5 rounded bg-rose-500 text-slate-950 text-[10px] font-black uppercase ml-auto">Your Pick ✗</span>';
            } else {
              optStyle = 'bg-slate-950/60 border border-slate-800 opacity-60 text-slate-400';
            }
          } else if (stagedIdx === oIdx) {
            optStyle = 'bg-amber-500/20 border-2 border-amber-500 text-amber-300 font-bold';
            statusBadge = '<span class="px-2 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-black uppercase ml-auto">Selected (Tap Confirm)</span>';
          }

          return (
            '<button type="button" class="player-opt-btn p-3.5 rounded-2xl flex items-center gap-3 transition-all text-left text-xs sm:text-sm cursor-pointer ' + optStyle + '" data-oidx="' + oIdx + '">' +
              '<span class="w-6 h-6 rounded-xl flex items-center justify-center font-bold text-xs bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-white shrink-0 font-mono">' + letters[oIdx] + '</span>' +
              '<span class="leading-relaxed flex-1">' + escapeHtml(cleanDisplayText(opt)) + '</span>' +
              statusBadge +
            '</button>'
          );
        }).join('');

        if (!isAnswered) {
          optsContainer.querySelectorAll('.player-opt-btn').forEach(function (btn) {
            btn.addEventListener('click', function (e) {
              const oIdx = parseInt(e.currentTarget.getAttribute('data-oidx'), 10);
              STATE.stagedSelection = oIdx;
              if (confirmBox) confirmBox.classList.remove('hidden');
              renderCurrentPlayerQuestion();
            });
          });
        }
      }

      if (confirmBox) {
        if (stagedIdx !== null && !isAnswered) {
          confirmBox.classList.remove('hidden');
        } else {
          confirmBox.classList.add('hidden');
        }
      }

      const expBox = document.getElementById('playerExplanationBox');
      if (expBox) {
        if (isAnswered) {
          expBox.classList.remove('hidden');

          const resBanner = document.getElementById('playerResultBanner');
          const resText = document.getElementById('playerResultText');
          const marksDelta = document.getElementById('playerMarksDelta');
          const trapTextEl = document.getElementById('playerTrapText');
          const expTextEl = document.getElementById('playerExplanationText');

          if (userAns.isCorrect) {
            if (resBanner) resBanner.className = 'p-3.5 rounded-2xl flex items-center justify-between text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
            if (resText) resText.textContent = '✓ Correct Answer (+2.00 Marks)';
            if (marksDelta) marksDelta.textContent = '+2.00 Marks';
          } else {
            if (resBanner) resBanner.className = 'p-3.5 rounded-2xl flex items-center justify-between text-xs font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40';
            if (resText) resText.textContent = '✗ Incorrect Answer (-0.66 Penalty)';
            if (marksDelta) marksDelta.textContent = '-0.66 Marks';
          }

          if (trapTextEl) trapTextEl.textContent = q.elimination_trap || 'UPSC tests subtle word substitutions between statutory requirements and constitutional definitions.';
          if (expTextEl) expTextEl.textContent = q.explanation || 'Official UPSC key validated explanation.';
          const citEl = document.getElementById('playerCitationText');
          if (citEl && q.standard_book_ref) citEl.textContent = 'Standard Reference: ' + q.standard_book_ref;
          renderPlayerDistractorDeepDive(q);
          renderBehavioralTagger(q);
          renderPlayerMainsLinkage(q);
        } else {
          expBox.classList.add('hidden');
          const distractorBox = document.getElementById('playerDistractorDeepDiveBox');
          if (distractorBox) distractorBox.innerHTML = '';
        }
      }
    }

    // Bottom Navigation Buttons (Prev / Next / Flag / Finish Early)
    const prevBtn = document.getElementById('playerPrevBtn');
    const nextBtn = document.getElementById('playerNextBtn');
    const flagBtn = document.getElementById('playerFlagBtn');
    const finishEarlyBtn = document.getElementById('playerFinishEarlyBtn');

    if (prevBtn) prevBtn.disabled = (idx === 0);

    const isLastQ = (idx === questions.length - 1);

    if (nextBtn) {
      if (isLastQ) {
        if (STATE.isReviewMode) {
          nextBtn.disabled = false;
          nextBtn.innerHTML = '<span>📊 Back to Scorecard →</span>';
          nextBtn.className = 'px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition-all shadow-md cursor-pointer';
        } else {
          nextBtn.disabled = false;
          nextBtn.innerHTML = '<span>🏁 Finish Practice &amp; View Report Card →</span>';
          nextBtn.className = 'px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 text-xs font-black transition-all shadow-lg shadow-emerald-500/25 ring-2 ring-emerald-400/50 cursor-pointer animate-pulse';
        }
      } else {
        nextBtn.disabled = false;
        nextBtn.innerHTML = '<span>Next Question →</span>';
        nextBtn.className = 'px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition-all shadow-md cursor-pointer';
      }
    }

    if (finishEarlyBtn) {
      const anyAnswered = questions.some(function (quest) {
        return STATE.testAnswers[quest.id] !== undefined || (STATE.answers[quest.id] && STATE.answers[quest.id].selectedIndex !== undefined);
      });
      if (!isLastQ && !STATE.isReviewMode && anyAnswered) {
        finishEarlyBtn.classList.remove('hidden');
      } else {
        finishEarlyBtn.classList.add('hidden');
      }
    }

    if (flagBtn) {
      const isFlagged = STATE.flagged.has(q.id);
      flagBtn.textContent = isFlagged ? '🚩 Flagged' : '🏳️ Flag for Review';
      flagBtn.className = isFlagged 
        ? 'px-4 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold hover:bg-amber-400 transition-all cursor-pointer shadow-md'
        : 'px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-amber-400 text-xs font-bold hover:bg-slate-800 transition-all cursor-pointer';
    }
  }

  // Submit Answer / Lock Response
  function submitStagedAnswer() {
    const q = STATE.playerQuestions[STATE.playerIndex];
    const stagedIdx = STATE.stagedSelection;
    if (!q || stagedIdx === null) return;

    // Freemium Gate (Model A: 5 questions trial for unauthenticated users)
    if (!STATE.user && !STATE.answers[q.id]) {
      const answeredCount = Object.keys(STATE.answers || {}).length;
      if (answeredCount >= 5) {
        openFreemiumGateModal('solve');
        return;
      }
    }

    if (STATE.isExamMode && !STATE.isReviewMode) {
      // Record answer in Exam Session
      STATE.testAnswers[q.id] = stagedIdx;
      STATE.stagedSelection = null;
      renderCurrentPlayerQuestion();
      // toast removed to prevent blocking next button
      return;
    }

    // Regular Practice Mode
    const isCorrect = stagedIdx === q.correct_index;
    STATE.answers[q.id] = {
      selectedIndex: stagedIdx,
      isCorrect: isCorrect,
      confidence: STATE.currentConfidence || 'sure',
      timestamp: Date.now()
    };
    STATE.testAnswers[q.id] = stagedIdx;

    if (STATE.activeStrategy && STATE.activeStrategy.isActive) {
      const conf = STATE.currentConfidence || 'sure';
      if (!STATE.activeStrategy.counts) STATE.activeStrategy.counts = { sure: 0, fifty: 0, wild: 0 };
      STATE.activeStrategy.counts[conf] = (STATE.activeStrategy.counts[conf] || 0) + 1;
      updateStrategyHUD();
    }

    if (!STATE.mistakeStats || typeof STATE.mistakeStats !== 'object') STATE.mistakeStats = {};
    const wasMistake = STATE.mistakes.has(q.id);

    if (isCorrect) {
      if (wasMistake) {
        STATE.mistakes.delete(q.id);
        if (STATE.customMistakes && STATE.customMistakes[q.id]) {
          delete STATE.customMistakes[q.id];
        }
        const prevSt = STATE.mistakeStats[q.id] || {};
        STATE.mistakeStats[q.id] = Object.assign({}, prevSt, {
          correctedCount: (prevSt.correctedCount || 0) + 1,
          lastResult: 'corrected',
          correctedAt: Date.now(),
          lastAttemptedAt: Date.now()
        });
        showToast('✅ Mistake Corrected! Mastered & updated in Mistakes Notebook.');
      }
      STATE.activity.correctCount = (STATE.activity.correctCount || 0) + 1;
    } else {
      STATE.mistakes.add(q.id);
      if (!STATE.pyqMap || !STATE.pyqMap[q.id]) {
        if (!STATE.customMistakes) STATE.customMistakes = {};
        STATE.customMistakes[q.id] = q;
      }
      const prevSt = STATE.mistakeStats[q.id] || {};
      const nextRepeat = (prevSt.repeatCount || 0) + 1;
      STATE.mistakeStats[q.id] = Object.assign({}, prevSt, {
        repeatCount: nextRepeat,
        lastResult: 'wrong',
        lastWrongIndex: stagedIdx,
        lastAttemptedAt: Date.now()
      });
      if (nextRepeat >= 2) {
        showToast('⚠️ Repeated Mistake (' + nextRepeat + 'x) — flagged as High Priority in Notebook!');
      }
    }

    STATE.activity.mcqCount = (STATE.activity.mcqCount || 0) + 1;
    STATE.stagedSelection = null;

    persistState();
    renderCurrentPlayerQuestion();
    updateDashboardActivity();
    updateSubTopicHeatmap();
    saveInProgressSession();
    // toast removed to prevent blocking next button
  }

  // Current active filters for Topic Performance
  STATE.heatmapFilter = STATE.heatmapFilter || 'all';
  STATE.heatmapSubjectFilter = STATE.heatmapSubjectFilter || 'all';

  // Group hyper-granular question sub-topics into meaningful UPSC Macro-Topics
  function resolveMacroTopic(q) {
    if (!q) return { topic: 'General Studies', subject: 'GS-1' };
    const subjRaw = String(q.subject || 'GS-1');
    const subjLow = subjRaw.toLowerCase();
    const txt = (String(q.sub_topic || '') + ' ' + String(q.static_root || '') + ' ' + String(q.question_text || '')).toLowerCase();

    if (subjLow.includes('polity') || subjLow.includes('governance')) {
      if (/\b(?:parliament|lok sabha|rajya sabha|speaker|money bill|ordinance|president|governor|cabinet|council of ministers|supreme court|high court|judiciary|tribunal|collegium|writ)\b/.test(txt)) {
        return { topic: 'Parliament, Executive & Judiciary', subject: subjRaw };
      }
      if (/\b(?:fundamental right|dpsp|directive principle|preamble|citizenship|constitutional|basic structure|amendment|schedule)\b/.test(txt)) {
        return { topic: 'Constitutional Framework & Rights', subject: subjRaw };
      }
      return { topic: 'Federalism, Bodies & Governance', subject: subjRaw };
    }
    if (subjLow.includes('econom') || subjLow.includes('agri')) {
      if (/\b(?:rbi|monetary|inflation|repo|bank|nbfc|sebi|bond|currency|forex|upi|cbdc|credit)\b/.test(txt)) {
        return { topic: 'Monetary Policy, Banking & Markets', subject: subjRaw };
      }
      if (/\b(?:budget|fiscal|tax|gst|finance commission|deficit|devolution|subsidy|disinvestment)\b/.test(txt)) {
        return { topic: 'Fiscal Policy, Budget & Tax', subject: subjRaw };
      }
      if (/\b(?:agri|crop|msp|irrigation|farmer|fertilizer|soil|dairy|tea|pds)\b/.test(txt)) {
        return { topic: 'Agriculture, MSP & Food Security', subject: subjRaw };
      }
      return { topic: 'Growth, Trade & Infrastructure', subject: subjRaw };
    }
    if (subjLow.includes('history') || subjLow.includes('culture') || subjLow.includes('art')) {
      if (/\b(?:national movement|gandhi|congress|non-cooperation|civil disobedience|quit india|1857|revolt|swadeshi|british|act of|viceroy|governor-general|modern)\b/.test(txt)) {
        return { topic: 'Modern History & Freedom Struggle', subject: subjRaw };
      }
      if (/\b(?:medieval|sultanate|mughal|bhakti|sufi|vijayanagara|chola|maratha|ahom|saraighat|akbar|aurangzeb)\b/.test(txt)) {
        return { topic: 'Medieval History & Bhakti-Sufi', subject: subjRaw };
      }
      return { topic: 'Ancient History, Art & Culture', subject: subjRaw };
    }
    if (subjLow.includes('environ') || subjLow.includes('ecology')) {
      if (/\b(?:climate|paris|unfccc|cop|carbon|emission|ozone|montreal|green hydrogen|pollution|aqi|stocktake)\b/.test(txt)) {
        return { topic: 'Climate Change, Treaties & Pollution', subject: subjRaw };
      }
      return { topic: 'Biodiversity, Parks, Ramsar & Forests', subject: subjRaw };
    }
    if (subjLow.includes('geo')) {
      if (/\b(?:river|drainage|monsoon|el nino|cyclone|ocean|plate|volcan|earthquake|geomorph|soil|climate)\b/.test(txt)) {
        return { topic: 'Physical Geography, Rivers & Climate', subject: subjRaw };
      }
      return { topic: 'Indian & World Mapping / Resources', subject: subjRaw };
    }
    if (subjLow.includes('science') || subjLow.includes('tech')) {
      if (/\b(?:space|isro|satellite|navic|orbit|missile|defence|drdo|quantum|nuclear|uranium)\b/.test(txt)) {
        return { topic: 'Space, Defence & Quantum Tech', subject: subjRaw };
      }
      return { topic: 'Biotech, Health, AI & Emerging Tech', subject: subjRaw };
    }
    if (subjLow.includes('international') || subjLow.includes('ir')) {
      return { topic: 'International Orgs, Summits & Treaties', subject: subjRaw };
    }
    return { topic: subjRaw, subject: subjRaw };
  }

  // Compute & Render Categorized Topic Performance (Aggregated by UPSC Macro-Topic)
  function updateSubTopicHeatmap() {
    const listEl = document.getElementById('subTopicHeatmapList');
    const badgeEl = document.getElementById('heatmapThemesCountBadge');
    const adviceBox = document.getElementById('heatmapAdviceBox');
    const adviceText = document.getElementById('heatmapAdviceText');
    const drillBtn = document.getElementById('heatmapDrillGapBtn');
    if (!listEl) return;

    const topicStats = {};
    Object.keys(STATE.answers).forEach(function (qId) {
      const ans = STATE.answers[qId];
      const q = (STATE.pyqMap && STATE.pyqMap[qId])
        || (STATE.pyqs || []).find(function (item) { return item.id === qId; })
        || (STATE.ca_pyqs || []).find(function (item) { return item.id === qId; });
      if (!q) return;

      const macro = resolveMacroTopic(q);
      const topic = macro.topic;
      if (!topicStats[topic]) {
        topicStats[topic] = {
          topic: topic,
          subject: macro.subject,
          total: 0,
          correct: 0,
          incorrect: 0
        };
      }
      topicStats[topic].total++;
      if (ans.isCorrect) topicStats[topic].correct++;
      else topicStats[topic].incorrect++;
    });

    let topics = Object.values(topicStats);
    if (badgeEl) badgeEl.textContent = topics.length + ' Macro-Topic' + (topics.length === 1 ? '' : 's');

    // Sort by lowest accuracy first, then by highest attempts
    topics.sort(function (a, b) {
      const accA = a.correct / a.total;
      const accB = b.correct / b.total;
      if (accA !== accB) return accA - accB;
      return b.total - a.total;
    });

    // Identify priority weak topic (accuracy < 60%)
    let worstTopic = null;
    for (let i = 0; i < topics.length; i++) {
      if ((topics[i].correct / topics[i].total) < 0.6) {
        worstTopic = topics[i];
        break;
      }
    }

    if (adviceBox && adviceText) {
      if (worstTopic) {
        adviceBox.classList.remove('hidden');
        adviceText.innerHTML = '<strong>Needs Focus:</strong> <strong>' + escapeHtml(worstTopic.topic) + '</strong> (' + Math.round((worstTopic.correct / worstTopic.total) * 100) + '% accuracy). Revise this topic next.';
        if (drillBtn) {
          drillBtn.onclick = function () {
            launchThemeDrill(worstTopic.topic);
          };
        }
      } else {
        adviceBox.classList.add('hidden');
      }
    }

    // Apply Subject & Mastery Filter Tabs
    const currentFilter = STATE.heatmapFilter || 'all';
    const currentSubj = STATE.heatmapSubjectFilter || 'all';
    let filteredTopics = topics.filter(function (t) {
      if (currentSubj !== 'all' && (!t.subject || t.subject.toLowerCase().indexOf(currentSubj.toLowerCase()) === -1)) {
        return false;
      }
      const acc = (t.correct / t.total) * 100;
      if (currentFilter === 'bleed') return acc < 50;
      if (currentFilter === 'vulnerable') return acc >= 50 && acc < 75;
      if (currentFilter === 'fortified') return acc >= 75;
      return true;
    });

    if (topics.length === 0) {
      listEl.innerHTML = (
        '<div class="col-span-full p-5 text-center text-xs text-slate-500 bg-slate-50 dark:bg-slate-950/60 rounded-2xl border border-slate-200 dark:border-slate-800/60 flex flex-col items-center gap-2.5">' +
          '<span>Solve questions in Practice or Mock mode to see your topic-by-topic accuracy.</span>' +
          '<button type="button" id="startSampleDiagnosticBtn" class="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer shadow-xs transition-all">' +
            '⚡ Solve 5 Quick Questions' +
          '</button>' +
        '</div>'
      );
      const sampleBtn = document.getElementById('startSampleDiagnosticBtn');
      if (sampleBtn) {
        sampleBtn.onclick = function () {
          window.startPracticeSession('all');
        };
      }
      return;
    }

    if (filteredTopics.length === 0) {
      listEl.innerHTML = (
        '<div class="col-span-full p-5 text-center text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/40 rounded-2xl border border-slate-200 dark:border-slate-800/40">' +
          'No topics match the selected subject and accuracy filter.' +
        '</div>'
      );
      return;
    }

    listEl.innerHTML = filteredTopics.map(function (t) {
      const acc = Math.round((t.correct / t.total) * 100);
      const netMarks = (t.correct * 2.0) - (t.incorrect * 0.66);

      let colorClass = 'text-emerald-700 dark:text-emerald-400 bg-emerald-500/15 border-emerald-500/30';
      let barColor = 'bg-emerald-500';
      let statusLabel = 'Strong';

      if (acc < 50) {
        colorClass = 'text-rose-700 dark:text-rose-400 bg-rose-500/15 border-rose-500/30';
        barColor = 'bg-rose-500';
        statusLabel = 'Weak';
      } else if (acc < 75) {
        colorClass = 'text-amber-700 dark:text-amber-400 bg-amber-500/15 border-amber-500/30';
        barColor = 'bg-amber-500';
        statusLabel = 'Moderate';
      }

      const allPool = (STATE.pyqs || []).concat(STATE.ca_pyqs || []);
      const totalThemeQuestions = allPool.filter(function (q) {
        return resolveMacroTopic(q).topic === t.topic;
      }).length;

      return (
        '<div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800/80 flex flex-col justify-between gap-2.5 text-xs shadow-xs hover:border-amber-500/40 transition-colors">' +
          '<div class="flex flex-col gap-1.5">' +
            '<div class="flex items-start justify-between gap-2">' +
              '<span class="font-bold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2">' + escapeHtml(t.topic) + '</span>' +
              '<span class="px-2 py-0.5 rounded-lg text-[10px] font-bold font-mono border ' + colorClass + ' shrink-0 whitespace-nowrap">' +
                acc + '% &bull; ' + (netMarks >= 0 ? '+' : '') + netMarks.toFixed(1) + 'M' +
              '</span>' +
            '</div>' +
            '<div class="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">' +
              '<span class="px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">' + escapeHtml(t.subject) + '</span>' +
              '<span class="font-mono">' + t.correct + '/' + t.total + ' correct &bull; ' + statusLabel + '</span>' +
            '</div>' +
            '<div class="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden mt-0.5">' +
              '<div class="h-full rounded-full ' + barColor + ' transition-all duration-500" style="width: ' + acc + '%"></div>' +
            '</div>' +
          '</div>' +
          '<div class="flex items-center gap-2 pt-1.5 border-t border-slate-200/70 dark:border-slate-800/70">' +
            '<button type="button" class="theme-drill-btn flex-1 py-1.5 px-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap" data-topic="' + escapeHtml(t.topic) + '">' +
              '<span>▶ Practice (' + totalThemeQuestions + ')</span>' +
            '</button>' +
            '<button type="button" class="theme-vault-btn py-1.5 px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-[11px] transition-all cursor-pointer whitespace-nowrap" data-topic="' + escapeHtml(t.topic) + '">' +
              'Vault' +
            '</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    // Attach click handlers to cards
    listEl.querySelectorAll('.theme-drill-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        const topic = e.currentTarget.getAttribute('data-topic');
        launchThemeDrill(topic);
      });
    });

    listEl.querySelectorAll('.theme-vault-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        const topic = e.currentTarget.getAttribute('data-topic');
        STATE.vaultSearchQuery = topic;
        const vaultSearchInput = document.getElementById('vaultSearchInput');
        if (vaultSearchInput) vaultSearchInput.value = topic;
        switchViewMode('vault');
      });
    });
  }

  function launchThemeDrill(topicName) {
    if (!topicName) return;
    const allPool = (STATE.pyqs || []).concat(STATE.ca_pyqs || []);
    let gapQuestions = allPool.filter(function (q) {
      return resolveMacroTopic(q).topic === topicName || (q.sub_topic && q.sub_topic.toLowerCase() === topicName.toLowerCase());
    });
    gapQuestions.sort(function (a, b) {
      const aAns = STATE.answers[a.id];
      const bAns = STATE.answers[b.id];
      const aPri = !aAns ? 0 : (!aAns.isCorrect ? 1 : 2);
      const bPri = !bAns ? 0 : (!bAns.isCorrect ? 1 : 2);
      return aPri - bPri;
    });
    gapQuestions = gapQuestions.slice(0, 25);
    if (gapQuestions.length > 0) {
      STATE.playerQuestions = gapQuestions;
      STATE.playerIndex = 0;
      STATE.isExamMode = false;
      STATE.isReviewMode = false;
      STATE.currentTest = {
        id: 'drill_' + Date.now(),
        title: 'Focus Drill: ' + topicName + ' (' + gapQuestions.length + ' Qs)',
        mode: 'practice',
        totalQuestions: gapQuestions.length,
        startTime: Date.now()
      };
      STATE.testAnswers = {};
      STATE.stagedSelection = null;
      switchViewMode('player');
      showToast('🎯 Focus Mode: Drilling ' + gapQuestions.length + ' questions on ' + topicName + '!');
    } else {
      showToast('No questions found for ' + topicName);
    }
  }

  // ==========================================================
  // PER-DAY ACTIVITY TRACKING & HISTORICAL DATE SWITCHER
  // ==========================================================
  const DAILY_ACTIVITY_STORAGE_KEY = 'cm_daily_activity_log_v1';
  const DAILY_MISSION_MODE_KEY = 'cm_daily_mission_subject_mode_v1';

  function getLocalDateKey(d) {
    const dt = d ? new Date(d) : new Date();
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function buildDailyActivityMap() {
    const map = {};
    // Compute per-day counts directly from timestamped STATE.answers so today resets at midnight and past days are preserved accurately
    Object.keys(STATE.answers || {}).forEach(function (qId) {
      const ans = STATE.answers[qId];
      if (!ans) return;
      const dKey = ans.timestamp ? getLocalDateKey(ans.timestamp) : getLocalDateKey();
      if (!map[dKey]) {
        map[dKey] = { mcqCount: 0, correctCount: 0, incorrectCount: 0 };
      }
      map[dKey].mcqCount++;
      if (ans.isCorrect) map[dKey].correctCount++;
      else map[dKey].incorrectCount++;
    });

    // Merge with any explicit daily counters saved in scoped localStorage
    try {
      const raw = readScopedStorage(DAILY_ACTIVITY_STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        Object.keys(saved).forEach(function (k) {
          if (!map[k]) map[k] = saved[k];
          else if ((saved[k].mcqCount || 0) > map[k].mcqCount) map[k] = saved[k];
        });
      }
    } catch (e) {}
    return map;
  }

  function recordDailyAnswerInLog(isCorrect) {
    try {
      const todayKey = getLocalDateKey();
      const map = buildDailyActivityMap();
      if (!map[todayKey]) map[todayKey] = { mcqCount: 0, correctCount: 0, incorrectCount: 0 };
      // Re-save snapshot for today
      writeScopedStorage(DAILY_ACTIVITY_STORAGE_KEY, JSON.stringify(map));
    } catch (e) {}
  }

  window.shiftActivityDate = function (deltaDays) {
    const currentKey = STATE.selectedActivityDate || getLocalDateKey();
    const parts = currentKey.split('-').map(Number);
    const dt = new Date(parts[0], parts[1] - 1, parts[2]);
    dt.setDate(dt.getDate() + deltaDays);
    const todayKey = getLocalDateKey();
    const nextKey = getLocalDateKey(dt);
    if (nextKey > todayKey) return; // Do not go into future
    STATE.selectedActivityDate = nextKey;
    updateDashboardActivity();
  };

  window.resetActivityDateToToday = function () {
    STATE.selectedActivityDate = getLocalDateKey();
    updateDashboardActivity();
  };

  // Update Activity Numbers in Dashboard (True Per-Day & Historical Support)
  function updateDashboardActivity() {
    const mcqEl = document.getElementById('actMcqCount');
    const accEl = document.getElementById('actAccuracy');
    const netEl = document.getElementById('actNetScore');
    const mistEl = document.getElementById('actMistakesDayCount');
    const streakSumEl = document.getElementById('actStreakSummary');
    const dateEl = document.getElementById('actTodayDate');
    const nextBtn = document.getElementById('actNextDayBtn');
    const badge = document.getElementById('sidebarMistakesBadge');

    const todayKey = getLocalDateKey();
    const selectedKey = STATE.selectedActivityDate || todayKey;
    STATE.selectedActivityDate = selectedKey;

    if (dateEl) {
      const parts = selectedKey.split('-').map(Number);
      const selDate = new Date(parts[0], parts[1] - 1, parts[2]);
      const formatted = selDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const yest = new Date();
      yest.setDate(yest.getDate() - 1);
      const yestKey = getLocalDateKey(yest);
      if (selectedKey === todayKey) dateEl.textContent = 'Today · ' + formatted;
      else if (selectedKey === yestKey) dateEl.textContent = 'Yesterday · ' + formatted;
      else dateEl.textContent = formatted;
    }

    if (nextBtn) {
      nextBtn.disabled = (selectedKey >= todayKey);
    }

    const dayMap = buildDailyActivityMap();
    const dayStats = dayMap[selectedKey] || { mcqCount: 0, correctCount: 0, incorrectCount: 0 };

    const total = dayStats.mcqCount || 0;
    const correct = dayStats.correctCount || 0;
    const incorrect = dayStats.incorrectCount || Math.max(0, total - correct);
    const acc = total > 0 ? Math.round((correct / total) * 100) : 0;
    const netScore = ((correct * 2.0) - (incorrect * 0.66)).toFixed(1);

    if (mcqEl) mcqEl.textContent = total;
    if (accEl) accEl.textContent = total > 0 ? (acc + '%') : '-';
    if (netEl) netEl.textContent = total > 0 ? ((Number(netScore) > 0 ? '+' : '') + netScore + 'M') : '0.0M';
    if (mistEl) mistEl.textContent = incorrect;

    const activeDaysCount = Object.keys(dayMap).filter(function (k) { return (dayMap[k].mcqCount || 0) > 0; }).length;
    if (streakSumEl) {
      streakSumEl.textContent = activeDaysCount > 0
        ? (activeDaysCount + ' Active Day' + (activeDaysCount === 1 ? '' : 's') + ' Logged')
        : 'Start today\'s first set';
    }

    const mistakeCount = getAllMistakeQuestions().length;
    if (badge) badge.textContent = mistakeCount;

    // Synchronize Daily Streak, Target Sprint & Today's High-Yield Mission
    updateDailyStreak();
    updateTargetSprint();
    updateDailyMissionCard();
  }

  function resolveDailyFocusSubject() {
    let mode = 'auto_daily';
    try {
      mode = readScopedStorage(DAILY_MISSION_MODE_KEY) || 'auto_daily';
    } catch (e) {}

    const subjects = ['Polity & Governance', 'Economy', 'History & Culture', 'Environment & Ecology', 'Geography', 'Science & Technology'];
    const selectEl = document.getElementById('dailyMissionSubjectSelect');
    if (selectEl && selectEl.value !== mode) {
      selectEl.value = mode;
    }

    if (mode === 'auto_sprint') {
      const sprint = getTargetSprintState();
      return { subject: (sprint && sprint.subject) ? sprint.subject : 'Polity & Governance', mode: mode };
    }
    if (mode === 'auto_weakest') {
      const stats = {};
      Object.keys(STATE.answers || {}).forEach(function (qId) {
        const q = (STATE.pyqs || []).find(function (item) { return item.id === qId; });
        if (!q || !q.subject) return;
        if (!stats[q.subject]) stats[q.subject] = { wrong: 0, total: 0 };
        stats[q.subject].total++;
        if (!STATE.answers[qId].isCorrect) stats[q.subject].wrong++;
      });
      let worst = subjects[0];
      let maxW = -1;
      Object.keys(stats).forEach(function (s) {
        if (stats[s].wrong > maxW) { maxW = stats[s].wrong; worst = s; }
      });
      return { subject: worst, mode: mode };
    }
    if (mode === 'auto_daily') {
      // Deterministic daily rotation based on day of year so every new day shifts to the next subject!
      const now = new Date();
      const dayIndex = Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000);
      return { subject: subjects[Math.abs(dayIndex) % subjects.length], mode: mode };
    }
    return { subject: mode, mode: mode };
  }

  // Update Today's Prescribed High-Yield Mission Hero Card
  function updateDailyMissionCard() {
    const daysBadge = document.getElementById('heroDaysToPrelimsBadge');
    const pscoreBadge = document.getElementById('heroPScoreBadge');
    const step1TopicEl = document.getElementById('missionStep1Topic');
    const step1RecoveryEl = document.getElementById('missionStep1Recovery');
    const step2TopicEl = document.getElementById('missionStep2Topic');
    const step2HintEl = document.getElementById('missionStep2Hint');

    // 1. Prelims 2027 Countdown (keep hero badge & streak modal synced)
    const prelimsDate = new Date('2027-05-23T09:30:00');
    const now = new Date();
    const diffDays = Math.max(0, Math.ceil((prelimsDate - now) / (1000 * 60 * 60 * 24)));
    if (daysBadge) daysBadge.textContent = diffDays + ' Days Left';
    const streakCountEl = document.getElementById('prelimsCountdownDays');
    if (streakCountEl) streakCountEl.textContent = diffDays;

    // 2. P-Score
    let correct = 0;
    const answeredKeys = Object.keys(STATE.answers);
    answeredKeys.forEach(function (k) {
      if (STATE.answers[k] && STATE.answers[k].isCorrect) correct++;
    });
    const total = answeredKeys.length;
    const netPScore = Math.max(0, (correct * 2.0) - ((total - correct) * 0.66)).toFixed(1);
    if (pscoreBadge) pscoreBadge.textContent = (netPScore > 0 ? ('+' + netPScore) : netPScore) + 'M P-Score';

    // 3. Worst Bleeding Topic for Step 1
    const topicStats = {};
    answeredKeys.forEach(function (qId) {
      const ans = STATE.answers[qId];
      const q = STATE.pyqs.find(function (item) { return item.id === qId; });
      if (!q || !q.sub_topic) return;
      const t = q.sub_topic;
      if (!topicStats[t]) topicStats[t] = { topic: t, correct: 0, total: 0, wrong: 0 };
      topicStats[t].total++;
      if (ans.isCorrect) topicStats[t].correct++;
      else topicStats[t].wrong++;
    });

    let worstTheme = null;
    let maxWrong = -1;
    Object.values(topicStats).forEach(function (st) {
      if (st.wrong > maxWrong && (st.correct / st.total) < 0.6) {
        maxWrong = st.wrong;
        worstTheme = st;
      }
    });

    if (step1TopicEl) {
      step1TopicEl.textContent = worstTheme ? worstTheme.topic : 'Electoral Ethics & RPA';
    }
    if (step1RecoveryEl) {
      const rec = worstTheme ? (worstTheme.wrong * 2.66).toFixed(1) : '2.4';
      step1RecoveryEl.textContent = '+' + rec + 'M Recovery';
    }

    // 4. Dynamic Focus Subject for Step 2
    const focus = resolveDailyFocusSubject();
    if (step2TopicEl) {
      step2TopicEl.textContent = focus.subject;
    }
    if (step2HintEl) {
      if (focus.mode === 'auto_daily') step2HintEl.textContent = '5 core Qs · Rotates daily';
      else if (focus.mode === 'auto_weakest') step2HintEl.textContent = '5 core Qs · Weakest subject';
      else if (focus.mode === 'auto_sprint') step2HintEl.textContent = '5 core Qs · Synced to goal';
      else step2HintEl.textContent = '5 high-yield core questions';
    }
  }

  // Launch Today's 15-Minute High-Yield Mission in Focus Mode
  function launchDailyMission() {
    if (!STATE.pyqs || STATE.pyqs.length === 0) {
      showToast('Questions are still loading, please wait...');
      return;
    }

    const focus = resolveDailyFocusSubject();
    const sprintSubj = focus.subject || 'Polity & Governance';

    // Step 1: 3 questions from worst topic or error pool
    const step1Topic = document.getElementById('missionStep1Topic')?.textContent || 'Electoral Ethics & RPA';
    let pool1 = STATE.pyqs.filter(function (q) {
      return q.sub_topic && q.sub_topic.toLowerCase().indexOf(step1Topic.toLowerCase().split('&')[0].trim()) !== -1;
    });
    if (pool1.length === 0) {
      pool1 = STATE.pyqs.filter(function (q) { return q.difficulty === 'Tough' || q.difficulty === 'Moderate'; });
    }
    const q1 = shuffleArray(pool1).slice(0, 3);

    // Step 2: 5 questions from active sprint subject
    let pool2 = STATE.pyqs.filter(function (q) {
      return q.subject && q.subject.toLowerCase().indexOf(sprintSubj.toLowerCase().split('&')[0].trim()) !== -1;
    });
    if (pool2.length === 0) pool2 = STATE.pyqs;
    const q2 = shuffleArray(pool2.filter(function (q) { return !q1.find(function (x) { return x.id === q.id; }); })).slice(0, 5);

    // Step 3: 2 50:50 educated guessing / elimination questions
    const q3 = shuffleArray(STATE.pyqs.filter(function (q) {
      return !q1.find(function (x) { return x.id === q.id; }) && !q2.find(function (x) { return x.id === q.id; });
    })).slice(0, 2);

    const missionSet = [].concat(q1, q2, q3);

    if (missionSet.length === 0) {
      showToast('No mission questions could be selected.');
      return;
    }

    STATE.playerQuestions = missionSet;
    STATE.playerIndex = 0;
    STATE.isExamMode = false;
    STATE.isReviewMode = false;
    STATE.currentTest = {
      id: 'mission_' + Date.now(),
      title: "Today's 15-Minute Daily Mission (10 Qs)",
      mode: 'practice',
      totalQuestions: missionSet.length,
      startTime: Date.now()
    };
    STATE.testAnswers = {};
    missionSet.forEach(function (q) {
      if (STATE.answers[q.id] && STATE.answers[q.id].selectedIndex !== undefined) {
        STATE.testAnswers[q.id] = STATE.answers[q.id].selectedIndex;
      }
    });
    switchViewMode('player');
    showToast('🎯 Today\'s 15-Minute Mission Active: 10 curated questions loaded into Focus Mode!');
  }

  // Leaderboard Modal Handlers
  function openTodayLeaderboard() {
    const modal = document.getElementById('todayLeaderboardModal');
    if (!modal) return;
    modal.classList.remove('hidden');

    const total = STATE.activity.mcqCount || Object.keys(STATE.answers).length || 0;
    let correct = 0;
    Object.keys(STATE.answers).forEach(function (k) {
      if (STATE.answers[k] && STATE.answers[k].isCorrect) correct++;
    });
    const acc = total > 0 ? Math.round((correct / total) * 100) : 0;
    const netPScore = Math.max(0, (correct * 2.0) - ((total - correct) * 0.66)).toFixed(1);

    let rankNum = '#34';
    let percentile = 'Top 25%';
    if (total >= 20 && acc >= 75) {
      rankNum = '#4';
      percentile = 'Top 3%';
    } else if (total >= 10 && acc >= 60) {
      rankNum = '#14';
      percentile = 'Top 12%';
    } else if (total >= 5) {
      rankNum = '#22';
      percentile = 'Top 18%';
    }

    const statsEl = document.getElementById('leaderboardUserStats');
    const badgeEl = document.getElementById('leaderboardRankBadge');
    const milestoneEl = document.getElementById('leaderboardNextMilestone');
    const listEl = document.getElementById('leaderboardAspirantsList');

    if (statsEl) {
      statsEl.textContent = percentile + ' · P-Score: ' + netPScore + ' · ' + total + ' MCQs Solved (' + (total > 0 ? (acc + '% Acc') : '0%') + ')';
    }
    if (badgeEl) {
      badgeEl.textContent = 'Rank ' + rankNum;
    }
    if (milestoneEl) {
      milestoneEl.innerHTML = (total < 10) 
        ? ('<strong>Next Milestone:</strong> Practice <strong>' + (10 - total) + ' more MCQs</strong> today with &gt;70% accuracy to climb into the <strong>Top 10%</strong> cohort!') 
        : '<strong>🔥 Elite Consistency:</strong> Maintain accuracy above 75% to cement your place in the <strong>Top 5 All-India</strong> cohort!';
    }

    if (listEl) {
      const cohortAspirants = [
        { rank: '#1', name: 'Aditya S. (AIR Candidate)', score: '+96.0', acc: '94%', solved: '48 MCQs', avatar: '🥇', isUser: false },
        { rank: '#2', name: 'Pooja M. (Delhi Cohort)', score: '+88.0', acc: '89%', solved: '42 MCQs', avatar: '🥈', isUser: false },
        { rank: '#3', name: 'Kavita R. (Bhopal Center)', score: '+82.5', acc: '86%', solved: '38 MCQs', avatar: '🥉', isUser: false },
        { rank: rankNum, name: 'You (' + (STATE.userName || 'Aspirant') + ')', score: (netPScore >= 0 ? '+' : '') + netPScore, acc: acc + '%', solved: total + ' MCQs', avatar: '🎯', isUser: true },
        { rank: '#19', name: 'Rohan V. (Karol Bagh)', score: '+64.0', acc: '78%', solved: '28 MCQs', avatar: '🎖️', isUser: false },
        { rank: '#27', name: 'Ananya D. (Bengaluru Hub)', score: '+52.0', acc: '72%', solved: '22 MCQs', avatar: '🎖️', isUser: false }
      ];

      // Sort display
      cohortAspirants.sort(function (a, b) {
        return parseFloat(b.score) - parseFloat(a.score);
      });

      listEl.innerHTML = cohortAspirants.map(function (asp) {
        const rowClass = asp.isUser
          ? 'bg-amber-500/15 border-amber-500/40 text-amber-200 ring-1 ring-amber-500/30'
          : 'bg-slate-950 border-slate-800/80 text-slate-300';
        return (
          '<div class="p-2.5 rounded-xl border flex items-center justify-between text-xs transition-colors ' + rowClass + '">' +
            '<div class="flex items-center gap-2.5 min-w-0">' +
              '<span class="text-sm shrink-0">' + asp.avatar + '</span>' +
              '<div class="flex flex-col min-w-0">' +
                '<span class="font-bold truncate ' + (asp.isUser ? 'text-amber-400' : 'text-white') + '">' + escapeHtml(asp.name) + '</span>' +
                '<span class="text-[10px] text-slate-400 font-mono">' + asp.rank + ' · ' + asp.solved + '</span>' +
              '</div>' +
            '</div>' +
            '<div class="flex flex-col items-end shrink-0 pl-2">' +
              '<span class="font-mono font-bold ' + (asp.isUser ? 'text-amber-400' : 'text-emerald-400') + '">' + asp.score + '</span>' +
              '<span class="text-[10px] text-slate-400 font-mono">' + asp.acc + ' Acc</span>' +
            '</div>' +
          '</div>'
        );
      }).join('');
    }
  }

  function closeTodayLeaderboard() {
    const modal = document.getElementById('todayLeaderboardModal');
    if (modal) modal.classList.add('hidden');
  }

  // Daily Streak Engine
  function updateDailyStreak() {
    const container = document.getElementById('streakDaysContainer');
    const titleEl = document.getElementById('streakTitle');
    const subtextEl = document.getElementById('streakSubtext');
    if (!container) return;

    let streak = parseInt(localStorage.getItem('cm_daily_drill_streak') || '12', 10);
    const totalToday = STATE.activity.mcqCount || 0;
    const hasPracticedToday = totalToday > 0;

    if (titleEl) titleEl.textContent = streak + '-day streak';
    if (subtextEl) {
      subtextEl.textContent = hasPracticedToday
        ? '🔥 Today\'s streak marked! Superb consistency, keep going!'
        : 'Learn or practice to mark today\'s streak.';
    }

    const today = new Date();
    const currentDayIdx = (today.getDay() + 6) % 7;
    const dayLabels = ['M', 'T', 'W', 'Th', 'F', 'S', 'Su'];

    container.innerHTML = dayLabels.map(function (label, idx) {
      let iconMarkup = '';
      if (idx < currentDayIdx) {
        iconMarkup = '<div class="w-6 h-6 rounded-full bg-amber-500 text-slate-950 font-bold flex items-center justify-center text-[10px] shadow-xs">✓</div>';
      } else if (idx === currentDayIdx) {
        if (hasPracticedToday) {
          iconMarkup = '<div class="w-6 h-6 rounded-full bg-amber-500 text-slate-950 font-bold flex items-center justify-center text-[10px] shadow-xs">✓</div>';
        } else {
          iconMarkup = '<div class="w-6 h-6 rounded-full border-2 border-amber-500 text-amber-500 font-bold flex items-center justify-center text-xs animate-pulse">●</div>';
        }
      } else {
        iconMarkup = '<div class="w-6 h-6 rounded-full border border-slate-700/80 text-slate-600 flex items-center justify-center text-[10px]">○</div>';
      }

      return (
        '<div class="flex flex-col items-center gap-1">' +
          '<span class="text-[10px] text-slate-400 font-semibold">' + label + '</span>' +
          iconMarkup +
        '</div>'
      );
    }).join('');
  }

  function openStreakModal() {
    const modal = document.getElementById('streakDetailsModal');
    if (!modal) return;
    modal.classList.remove('hidden');

    const prelimsDate = new Date('2027-05-23T09:30:00');
    const now = new Date();
    const diffTime = prelimsDate - now;
    const diffDays = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

    const countEl = document.getElementById('prelimsCountdownDays');
    if (countEl) countEl.textContent = diffDays;
  }

  function closeStreakModal() {
    const modal = document.getElementById('streakDetailsModal');
    if (modal) modal.classList.add('hidden');
  }

  // ==========================================================
  // MULTI-TARGET SPRINT, SUB-TOPIC & PENDING TRACKER ENGINE (v2)
  // ==========================================================
  const TARGET_SPRINTS_KEY = 'cm_multi_target_sprints_v2';

  const SUBJECT_TOPIC_CLUSTERS = {
    'Polity & Governance': [
      'Fundamental Rights, DPSP & Basic Structure',
      'Parliament, State Legislature & Executive',
      'Judiciary & Constitutional Bodies',
      'Preamble, Constitutional History & Federalism',
      'Elections, Representation & Governance'
    ],
    'Economy': [
      'Monetary Policy, Inflation & RBI Framework',
      'Banking, Financial Markets & NBFCs',
      'Balance of Payments, Forex & External Trade',
      'Fiscal Policy, Budget, Taxation & Deficits',
      'Agriculture, Industry, Infrastructure & Schemes'
    ],
    'History & Culture': [
      'Modern Freedom Struggle (1857-1947) & British Rule',
      'Ancient India (Vedic, Mauryan, Gupta & Sangam)',
      'Buddhism, Jainism & Indian Philosophies',
      'Art, Architecture, Paintings & Classical Music',
      'Medieval India (Mughals, Sultanate & Bhakti)'
    ],
    'Environment & Ecology': [
      'Protected Areas (National Parks, Sanctuaries, Wetlands)',
      'Biodiversity, Endangered Flora/Fauna & IUCN Status',
      'Climate Treaties, COP Summits, REDD+ & UNFCCC',
      'Pollution, Waste Rules & Environmental Acts'
    ],
    'Geography': [
      'River Basins, Drainage Systems & Water Resources',
      'Geomorphology, Landforms & Peninsular Geology',
      'Indian Climatology, Monsoons & Island Geography',
      'World Mapping, Strategic Chokepoints & Straits'
    ],
    'Science & Technology': [
      'Biotechnology, Genetics, CRISPR & Health',
      'Space Technology, ISRO Missions & Satellites',
      'Defense Systems, Missiles & Stealth Tech',
      'Emerging Tech: AI, Semiconductors & Quantum'
    ]
  };

  function getLocalCalendarDayMs(tsOrDate) {
    const d = tsOrDate ? new Date(tsOrDate) : new Date();
    if (isNaN(d.getTime())) {
      const now = new Date();
      return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    }
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }

  function getTargetSprintsData() {
    try {
      const raw = readScopedStorage(TARGET_SPRINTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        let needsSave = false;
        const todayMs = getLocalCalendarDayMs(Date.now());
        if (parsed && Array.isArray(parsed.targets)) {
          parsed.targets.forEach(function (t) {
            if (!t.daysTotal) {
              t.daysTotal = Math.max(1, parseInt(t.daysLeft || 7, 10));
              needsSave = true;
            }
            if (!t.startDate) {
              t.startDate = todayMs;
              needsSave = true;
            }
          });
          if (needsSave) saveTargetSprintsData(parsed);
        }
        return parsed;
      }
    } catch (e) {}

    // Migration from old single sprint key (ONLY for matching signed-in user, never Guest!)
    let initialSubject = 'History & Culture';
    let initialGoal = 30;
    if (getStorageScopeSuffix() !== 'guest') {
      try {
        const oldRaw = readScopedStorage('cm_target_sprint_v1');
        if (oldRaw) {
          const oldObj = JSON.parse(oldRaw);
          if (oldObj.subject) initialSubject = oldObj.subject;
          if (oldObj.goal) initialGoal = oldObj.goal;
        }
      } catch (e) {}
    }

    const todayMs = getLocalCalendarDayMs(Date.now());
    const defaultData = {
      activeId: 'target_1',
      targets: [
        {
          id: 'target_1',
          subject: initialSubject,
          topic: 'all',
          topicLabel: 'All Topics',
          goal: initialGoal,
          daysLeft: 7,
          daysTotal: 7,
          startDate: todayMs
        }
      ]
    };
    saveTargetSprintsData(defaultData);
    return defaultData;
  }

  function saveTargetSprintsData(data) {
    try {
      writeScopedStorage(TARGET_SPRINTS_KEY, JSON.stringify(data));
    } catch (e) {}
  }

  function getActiveSprint(dataArg) {
    const data = dataArg || getTargetSprintsData();
    let found = (data.targets || []).find(function (t) { return t.id === data.activeId; });
    if (!found && data.targets && data.targets.length > 0) {
      found = data.targets[0];
      data.activeId = found.id;
      saveTargetSprintsData(data);
    }
    return found || {
      id: 'target_1',
      subject: 'History & Culture',
      topic: 'all',
      topicLabel: 'All Topics',
      goal: 30,
      daysLeft: 4,
      daysTotal: 7
    };
  }

  function mutateActiveSprint(mutatorFn, savedLabel) {
    const data = getTargetSprintsData();
    const sprint = getActiveSprint(data);
    mutatorFn(sprint, data);
    saveTargetSprintsData(data);
    updateTargetSprint();
    flashSprintSavedIndicator(savedLabel);
    return { data: data, sprint: sprint };
  }

  let _sprintSavedTimer = null;
  function flashSprintSavedIndicator(label) {
    const badge = document.getElementById('modalSprintSavedBadge');
    const textEl = document.getElementById('modalSprintSavedText');
    const card = document.getElementById('modalSprintPreviewCard');
    if (textEl) textEl.textContent = label || 'Saved Live';
    if (badge) {
      badge.classList.remove('bg-emerald-500/15', 'text-emerald-700', 'dark:text-emerald-300');
      badge.classList.add('bg-emerald-500', 'text-slate-950', 'scale-105');
    }
    if (card) {
      card.classList.add('ring-2', 'ring-emerald-500/40');
    }
    clearTimeout(_sprintSavedTimer);
    _sprintSavedTimer = setTimeout(function () {
      if (textEl) textEl.textContent = 'Auto-Saved';
      if (badge) {
        badge.classList.remove('bg-emerald-500', 'text-slate-950', 'scale-105');
        badge.classList.add('bg-emerald-500/15', 'text-emerald-700', 'dark:text-emerald-300');
      }
      if (card) {
        card.classList.remove('ring-2', 'ring-emerald-500/40');
      }
    }, 900);
  }

  function isAnswerCorrect(ans, q) {
    if (!ans) return false;
    if (typeof ans === 'object') {
      if (ans.isCorrect === true) return true;
      if (q && ans.selectedIndex !== undefined && q.correct_index !== undefined) {
        return ans.selectedIndex === q.correct_index;
      }
      return false;
    }
    return q ? ans === q.correct_index : false;
  }

  function getSprintQuestions(sprint) {
    const subClean = (sprint.subject || '').toLowerCase().split('&')[0].trim();
    return (STATE.pyqs || []).filter(function (q) {
      if (!q.subject || q.subject.toLowerCase().indexOf(subClean) === -1) return false;
      if (!sprint.topic || sprint.topic === 'all') return true;

      const topicLower = sprint.topic.toLowerCase();
      const qSubTopic = (q.sub_topic || '').toLowerCase();
      const qText = (q.question_text || '').toLowerCase();

      const keywords = topicLower.split(/[,&\s/]+/).filter(function (w) { return w.length > 3; });
      return keywords.some(function (kw) {
        return qSubTopic.indexOf(kw) !== -1 || qText.indexOf(kw) !== -1;
      });
    });
  }

  function calculateSprintStats(sprint) {
    const pool = getSprintQuestions(sprint);
    let solved = [];
    let correct = [];
    let unattempted = [];

    pool.forEach(function (q) {
      if (STATE.answers[q.id]) {
        solved.push(q);
        if (isAnswerCorrect(STATE.answers[q.id], q)) correct.push(q);
      } else {
        unattempted.push(q);
      }
    });

    const goal = sprint.goal || 30;
    const completedCount = solved.length;
    const pendingCount = Math.max(0, goal - completedCount);
    const daysTotal = Math.max(1, parseInt(sprint.daysTotal || sprint.daysLeft || 7, 10));
    const startDayMs = getLocalCalendarDayMs(sprint.startDate || sprint.createdAt || Date.now());
    const todayDayMs = getLocalCalendarDayMs(Date.now());
    const elapsedDays = Math.max(0, Math.round((todayDayMs - startDayMs) / 86400000));
    const rawDaysLeft = daysTotal - elapsedDays;
    const daysLeft = Math.max(0, rawDaysLeft);
    const isOverdue = pendingCount > 0 && rawDaysLeft <= 0;
    const overdueDays = isOverdue ? (1 - rawDaysLeft) : 0;
    const pace = pendingCount <= 0 ? 0 : (daysLeft > 0 ? Math.ceil(pendingCount / daysLeft) : pendingCount);
    const accuracy = completedCount > 0 ? Math.round((correct.length / completedCount) * 100) : 0;
    const pct = Math.min(100, Math.round((completedCount / goal) * 100));

    return {
      pool: pool,
      solved: solved,
      correct: correct,
      unattempted: unattempted,
      goal: goal,
      completedCount: completedCount,
      pendingCount: pendingCount,
      unattemptedInPool: unattempted.length,
      daysTotal: daysTotal,
      daysLeft: daysLeft,
      isOverdue: isOverdue,
      overdueDays: overdueDays,
      pace: pace,
      accuracy: accuracy,
      pct: pct
    };
  }

  window.extendSprintDeadline = function (targetId, extraDays) {
    const days = Math.max(1, parseInt(extraDays || 7, 10));
    const data = getTargetSprintsData();
    const target = (data.targets || []).find(function (t) { return t.id === targetId; });
    if (!target) return;
    target.daysTotal = days;
    target.daysLeft = days;
    target.startDate = getLocalCalendarDayMs(Date.now());
    saveTargetSprintsData(data);
    updateTargetSprint();
    if (typeof window.renderProgressTracker === 'function') window.renderProgressTracker();
    if (typeof updateProgressTrackerBadge === 'function') updateProgressTrackerBadge();
    showToast('📅 Extended "' + target.subject.split('&')[0].trim() + '" sprint by ' + days + ' days!');
  };

  function updateTargetSprint() {
    const data = getTargetSprintsData();
    const sprint = getActiveSprint(data);
    const stats = calculateSprintStats(sprint);

    // Render Dashboard Tabs
    const tabsContainer = document.getElementById('targetSprintTabs');
    if (tabsContainer) {
      const tabsHtml = (data.targets || []).map(function (t) {
        const tStats = calculateSprintStats(t);
        const isActive = t.id === sprint.id;
        const activeCls = isActive
          ? 'bg-emerald-500 text-slate-950 font-black shadow-xs'
          : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80';
        const shortSubj = t.subject.split('&')[0].trim();
        const overdueIcon = tStats.isOverdue ? '⚠️ ' : '';
        return (
          '<button type="button" class="sprint-tab-btn px-2.5 py-1 rounded-lg text-[11px] whitespace-nowrap transition cursor-pointer flex items-center gap-1 ' + activeCls + '" data-tid="' + t.id + '">' +
            '<span>' + overdueIcon + '🎯 ' + shortSubj + '</span>' +
            '<span class="text-[9px] font-mono opacity-80">(' + tStats.completedCount + '/' + t.goal + ')</span>' +
          '</button>'
        );
      }).join('');

      const addBtnHtml = (data.targets || []).length < 3
        ? '<button type="button" id="addNewTargetTabBtn" class="px-2 py-1 rounded-lg text-[11px] font-bold text-amber-700 dark:text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 whitespace-nowrap transition cursor-pointer flex items-center gap-1">+ Add Target</button>'
        : '';

      tabsContainer.innerHTML = tabsHtml + addBtnHtml;

      tabsContainer.querySelectorAll('.sprint-tab-btn').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          const tid = e.currentTarget.getAttribute('data-tid');
          const freshData = getTargetSprintsData();
          freshData.activeId = tid;
          saveTargetSprintsData(freshData);
          updateTargetSprint();
        });
      });

      document.getElementById('addNewTargetTabBtn')?.addEventListener('click', function (e) {
        window.openTargetSprintModal(e, true);
      });
    }

    // Dashboard Widget Card Fields
    const subjEl = document.getElementById('targetCardSubject');
    const topicTextEl = document.getElementById('targetCardTopicText');
    const badgeEl = document.getElementById('targetCardBadge');
    const barEl = document.getElementById('targetCardProgressBar');
    const ratioEl = document.getElementById('targetCardRatio');
    const pendingEl = document.getElementById('targetCardPending');
    const daysEl = document.getElementById('targetCardDays');
    const paceEl = document.getElementById('targetSprintPaceText');
    const accEl = document.getElementById('targetSprintAccuracyBadge');
    const btnPendingEl = document.getElementById('btnPendingCount');

    if (subjEl) subjEl.textContent = sprint.subject;
    if (topicTextEl) topicTextEl.textContent = sprint.topicLabel || 'All Topics';
    if (badgeEl) {
      if (stats.completedCount >= stats.goal) {
        badgeEl.textContent = 'Goal Met';
        badgeEl.className = 'text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-bold border border-emerald-500/30';
      } else if (stats.isOverdue) {
        badgeEl.textContent = 'Overdue';
        badgeEl.className = 'text-[10px] font-mono px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-400 font-bold border border-rose-500/30';
      } else {
        badgeEl.textContent = 'Active';
        badgeEl.className = 'text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-bold border border-emerald-500/30';
      }
    }
    if (barEl) barEl.style.width = stats.pct + '%';
    if (ratioEl) ratioEl.textContent = stats.completedCount + ' / ' + stats.goal;
    if (pendingEl) pendingEl.textContent = stats.pendingCount + ' Qs';
    if (daysEl) {
      if (stats.isOverdue) {
        daysEl.textContent = 'Overdue ' + stats.overdueDays + 'd';
        daysEl.className = 'font-bold text-rose-600 dark:text-rose-400';
      } else {
        daysEl.textContent = stats.daysLeft + ' Day' + (stats.daysLeft === 1 ? '' : 's');
        daysEl.className = 'font-bold text-slate-800 dark:text-slate-200';
      }
    }
    if (btnPendingEl) btnPendingEl.textContent = stats.pendingCount;

    if (paceEl) {
      if (stats.completedCount >= stats.goal) {
        paceEl.textContent = '🎉 Goal Completed! Reset or add next sprint!';
        paceEl.className = 'text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold';
      } else if (stats.isOverdue) {
        paceEl.textContent = '⚠️ Deadline crossed (' + stats.overdueDays + 'd overdue) — ' + stats.pendingCount + ' Qs backlog! Clear now or check Progress Tracker.';
        paceEl.className = 'text-[11px] text-rose-600 dark:text-rose-400 font-semibold';
      } else {
        paceEl.textContent = 'Need ' + stats.pace + ' Qs/day to hit goal';
        paceEl.className = 'text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold';
      }
    }
    if (accEl) {
      accEl.textContent = (stats.completedCount > 0 ? stats.accuracy : '--') + '% Acc';
    }

    // Modal elements (always kept in sync live!)
    const mSubj = document.getElementById('modalSprintSubject');
    const mTopic = document.getElementById('modalSprintTopic');
    const mBar = document.getElementById('modalSprintProgressBar');
    const mRatio = document.getElementById('modalSprintRatio');
    const mRem = document.getElementById('modalSprintRemaining');
    const mPace = document.getElementById('modalSprintPace');
    const mDays = document.getElementById('modalSprintDays');
    const mAcc = document.getElementById('modalSprintAcc');
    const mPendingBtnText = document.getElementById('modalPendingCountText');

    if (mSubj) mSubj.textContent = sprint.subject;
    if (mTopic) mTopic.textContent = '📚 ' + (sprint.topicLabel || 'All Topics');
    if (mBar) mBar.style.width = stats.pct + '%';
    if (mRatio) mRatio.textContent = stats.completedCount + ' / ' + stats.goal;
    if (mRem) mRem.textContent = stats.pendingCount + ' Qs';
    if (mPace) mPace.textContent = stats.isOverdue ? (stats.pendingCount + ' Qs Backlog') : (stats.pace + ' Qs / Day');
    if (mDays) mDays.textContent = stats.isOverdue ? ('Overdue ' + stats.overdueDays + 'd') : (stats.daysLeft + ' Day' + (stats.daysLeft === 1 ? '' : 's') + ' Left');
    if (mAcc) mAcc.textContent = 'Accuracy: ' + (stats.completedCount > 0 ? stats.accuracy : 0) + '%';
    if (mPendingBtnText) mPendingBtnText.textContent = stats.pendingCount;
    if (typeof updateProgressTrackerBadge === 'function') updateProgressTrackerBadge();

    // Also update modal target tab label in-place if open
    const activeModalTab = document.querySelector('#modalTargetTabs .modal-target-tab-btn[data-tid="' + sprint.id + '"]');
    if (activeModalTab) {
      const idx = (data.targets || []).findIndex(function (t) { return t.id === sprint.id; });
      activeModalTab.textContent = 'Target ' + (idx + 1) + ': ' + sprint.subject.split('&')[0].trim() + ' (' + stats.completedCount + '/' + sprint.goal + ')';
    }
  }

  function syncGoalAndDurationButtons(sprint) {
    document.querySelectorAll('.sprint-goal-btn').forEach(function (btn) {
      const g = parseInt(btn.getAttribute('data-goal'), 10);
      if (g === sprint.goal) {
        btn.className = 'sprint-goal-btn p-2 rounded-xl border text-xs font-mono font-bold cursor-pointer transition-all border-emerald-500 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 shadow-xs';
      } else {
        btn.className = 'sprint-goal-btn p-2 rounded-xl border text-xs font-mono font-bold cursor-pointer transition-all border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-emerald-500/40';
      }
    });

    document.querySelectorAll('.sprint-duration-btn').forEach(function (btn) {
      const days = parseInt(btn.getAttribute('data-days'), 10);
      if (days === sprint.daysTotal) {
        btn.className = 'sprint-duration-btn px-2.5 py-1 rounded-lg border text-[11px] font-mono cursor-pointer transition border-emerald-500 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold';
      } else {
        btn.className = 'sprint-duration-btn px-2.5 py-1 rounded-lg border text-[11px] font-mono cursor-pointer transition border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-700';
      }
    });
  }

  window.openTargetSprintModal = function (e, createNew) {
    if (e && e.stopPropagation) e.stopPropagation();
    const modal = document.getElementById('targetSprintModal');
    if (!modal) return;
    const wasHidden = modal.classList.contains('hidden');
    modal.classList.remove('hidden');
    if (wasHidden) pushModalHistoryState('targetSprintModal');

    const modalBody = document.getElementById('targetSprintModalBody');
    const prevScrollTop = (!wasHidden && modalBody) ? modalBody.scrollTop : 0;

    const data = getTargetSprintsData();

    if (createNew) {
      if ((data.targets || []).length >= 3) {
        showToast('Maximum 3 concurrent sprint targets supported. Edit or delete an existing target.');
      } else {
        const newId = 'target_' + Date.now();
        const existingSubjects = (data.targets || []).map(function (t) { return t.subject; });
        const allSubjs = Object.keys(SUBJECT_TOPIC_CLUSTERS);
        const nextSubj = allSubjs.find(function (s) { return !existingSubjects.includes(s); }) || allSubjs[0];

        const newTarget = {
          id: newId,
          subject: nextSubj,
          topic: 'all',
          topicLabel: 'All Topics',
          goal: 25,
          daysLeft: 7,
          daysTotal: 7,
          startDate: getLocalCalendarDayMs(Date.now())
        };
        data.targets.push(newTarget);
        data.activeId = newId;
        saveTargetSprintsData(data);
        showToast('🎯 Created new target: ' + nextSubj);
      }
    }

    let sprint = getActiveSprint(data);
    updateTargetSprint();

    // 1. Render Modal Target Tabs
    const modalTabsContainer = document.getElementById('modalTargetTabs');
    if (modalTabsContainer) {
      const mTabsHtml = (data.targets || []).map(function (t, idx) {
        const tStats = calculateSprintStats(t);
        const isActive = t.id === sprint.id;
        const activeCls = isActive
          ? 'bg-emerald-500 text-slate-950 font-black shadow-xs'
          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700';
        return (
          '<button type="button" class="modal-target-tab-btn px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition ' + activeCls + '" data-tid="' + t.id + '">' +
            'Target ' + (idx + 1) + ': ' + t.subject.split('&')[0].trim() + ' (' + tStats.completedCount + '/' + t.goal + ')' +
          '</button>'
        );
      }).join('');

      const mAddHtml = (data.targets || []).length < 3
        ? '<button type="button" id="modalAddTargetBtn" class="px-2.5 py-1 rounded-lg text-xs font-bold text-amber-700 dark:text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 cursor-pointer">+ Add Target</button>'
        : '';

      modalTabsContainer.innerHTML = mTabsHtml + mAddHtml;

      modalTabsContainer.querySelectorAll('.modal-target-tab-btn').forEach(function (btn) {
        btn.addEventListener('click', function (ev) {
          const tid = ev.currentTarget.getAttribute('data-tid');
          const freshData = getTargetSprintsData();
          freshData.activeId = tid;
          saveTargetSprintsData(freshData);
          window.openTargetSprintModal();
        });
      });

      document.getElementById('modalAddTargetBtn')?.addEventListener('click', function () {
        window.openTargetSprintModal(null, true);
      });
    }

    // Delete Target Button
    const deleteBtn = document.getElementById('deleteSprintTargetBtn');
    if (deleteBtn) {
      if ((data.targets || []).length > 1) {
        deleteBtn.classList.remove('hidden');
        deleteBtn.onclick = function () {
          const freshData = getTargetSprintsData();
          freshData.targets = freshData.targets.filter(function (t) { return t.id !== sprint.id; });
          freshData.activeId = freshData.targets[0].id;
          saveTargetSprintsData(freshData);
          window.openTargetSprintModal();
          showToast('🗑️ Target deleted');
        };
      } else {
        deleteBtn.classList.add('hidden');
      }
    }

    // 2. Render Step 1: Subjects Grid
    const availableSubjects = Object.keys(SUBJECT_TOPIC_CLUSTERS);
    const choicesContainer = document.getElementById('sprintSubjectChoices');
    if (choicesContainer) {
      choicesContainer.innerHTML = availableSubjects.map(function (sub) {
        let count = 0;
        let cor = 0;
        const subClean = sub.toLowerCase().split('&')[0].trim();
        Object.keys(STATE.answers).forEach(function (qId) {
          const q = (STATE.pyqs || []).find(function (item) { return item.id === qId; });
          if (q && q.subject && q.subject.toLowerCase().indexOf(subClean) !== -1) {
            count++;
            if (isAnswerCorrect(STATE.answers[qId], q)) cor++;
          }
        });
        const acc = count > 0 ? Math.round((cor / count) * 100) + '% Acc' : 'New';
        const isSelected = subClean === sprint.subject.toLowerCase().split('&')[0].trim();
        const activeClass = isSelected
          ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500 ring-1 ring-emerald-500/30 shadow-xs'
          : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700';

        return (
          '<button type="button" class="sprint-subj-choice-btn p-2.5 rounded-xl border flex flex-col justify-between gap-1 text-left cursor-pointer transition-all ' + activeClass + '" data-subj="' + escapeHtml(sub) + '">' +
            '<span class="font-bold text-[11px] leading-tight flex items-center justify-between gap-1">' +
              '<span>' + escapeHtml(sub) + '</span>' +
              (isSelected ? '<span class="text-emerald-600 dark:text-emerald-400">✓</span>' : '') +
            '</span>' +
            '<span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-400 w-fit">' + acc + '</span>' +
          '</button>'
        );
      }).join('');

      choicesContainer.querySelectorAll('.sprint-subj-choice-btn').forEach(function (btn) {
        btn.addEventListener('click', function (ev) {
          const newSub = ev.currentTarget.getAttribute('data-subj');
          mutateActiveSprint(function (sp) {
            sp.subject = newSub;
            sp.topic = 'all';
            sp.topicLabel = 'All Topics';
          }, 'Subject Updated');
          window.openTargetSprintModal();
          showToast('🎯 Focus subject set to ' + newSub);
        });
      });
    }

    // 3. Render Step 2: Sub-Topics for Current Subject
    const topicContainer = document.getElementById('sprintTopicChoices');
    const topicCountEl = document.getElementById('topicQuestionCount');
    if (topicContainer) {
      const clusters = SUBJECT_TOPIC_CLUSTERS[sprint.subject] || [];
      const isAll = (!sprint.topic || sprint.topic === 'all');

      let topicsHtml = [];

      // "All Topics" Pill
      const allActiveCls = isAll
        ? 'bg-emerald-500 text-slate-950 font-black shadow-xs'
        : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700';
      topicsHtml.push(
        '<button type="button" class="sprint-topic-btn px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition ' + allActiveCls + '" data-topic="all" data-label="All Topics">' +
          '📚 All ' + sprint.subject.split('&')[0].trim() + ' Topics' +
        '</button>'
      );

      // Thematic Clusters
      clusters.forEach(function (cl) {
        const isSel = (sprint.topic === cl);
        const selCls = isSel
          ? 'bg-emerald-500 text-slate-950 font-black shadow-xs'
          : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700';

        // Count how many questions match this cluster
        const clKeywords = cl.toLowerCase().split(/[,&\s/]+/).filter(function (w) { return w.length > 3; });
        const subClean = sprint.subject.toLowerCase().split('&')[0].trim();
        const matchCount = (STATE.pyqs || []).filter(function (q) {
          if (!q.subject || q.subject.toLowerCase().indexOf(subClean) === -1) return false;
          const qSubTopic = (q.sub_topic || '').toLowerCase();
          const qText = (q.question_text || '').toLowerCase();
          return clKeywords.some(function (kw) { return qSubTopic.indexOf(kw) !== -1 || qText.indexOf(kw) !== -1; });
        }).length;

        topicsHtml.push(
          '<button type="button" class="sprint-topic-btn px-2.5 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition flex items-center gap-1 ' + selCls + '" data-topic="' + escapeHtml(cl) + '" data-label="' + escapeHtml(cl) + '">' +
            '<span>' + escapeHtml(cl) + '</span>' +
            '<span class="text-[9px] font-mono px-1 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300">(' + matchCount + ')</span>' +
          '</button>'
        );
      });

      topicContainer.innerHTML = topicsHtml.join('');

      if (topicCountEl) {
        const stats = calculateSprintStats(sprint);
        topicCountEl.textContent = stats.pool.length + ' Qs available (' + stats.unattemptedInPool + ' pending)';
      }

      topicContainer.querySelectorAll('.sprint-topic-btn').forEach(function (btn) {
        btn.addEventListener('click', function (ev) {
          const tVal = ev.currentTarget.getAttribute('data-topic');
          const tLabel = ev.currentTarget.getAttribute('data-label');
          mutateActiveSprint(function (sp) {
            sp.topic = tVal;
            sp.topicLabel = tLabel;
          }, 'Topic Updated');
          window.openTargetSprintModal();
          showToast('🎯 Focused on: ' + tLabel);
        });
      });
    }

    // 4. Step 3: Question Target Buttons & Live Custom Input
    const customInput = document.getElementById('sprintCustomGoalInput');
    if (customInput) {
      if (document.activeElement !== customInput) {
        customInput.value = sprint.goal || 30;
      }
      customInput.oninput = function () {
        const val = parseInt(customInput.value, 10);
        if (!isNaN(val) && val >= 5 && val <= 200) {
          const res = mutateActiveSprint(function (sp) {
            sp.goal = val;
          }, 'Goal Updated');
          syncGoalAndDurationButtons(res.sprint);
        }
      };
      customInput.onchange = function () {
        let val = parseInt(customInput.value, 10);
        if (isNaN(val) || val < 5) val = 5;
        if (val > 200) val = 200;
        customInput.value = val;
        const res = mutateActiveSprint(function (sp) {
          sp.goal = val;
        }, 'Goal Updated');
        syncGoalAndDurationButtons(res.sprint);
      };
    }

    syncGoalAndDurationButtons(sprint);

    document.querySelectorAll('.sprint-goal-btn').forEach(function (btn) {
      const g = parseInt(btn.getAttribute('data-goal'), 10);
      btn.onclick = function () {
        if (customInput) customInput.value = g;
        const res = mutateActiveSprint(function (sp) {
          sp.goal = g;
        }, 'Goal Updated');
        syncGoalAndDurationButtons(res.sprint);
        showToast('🎯 Goal set to ' + g + ' questions!');
      };
    });

    // Duration Buttons & Live Custom Days Input
    const customDaysInput = document.getElementById('sprintCustomDaysInput');
    if (customDaysInput) {
      if (document.activeElement !== customDaysInput) {
        customDaysInput.value = sprint.daysTotal || sprint.daysLeft || 7;
      }
      customDaysInput.oninput = function () {
        const d = parseInt(customDaysInput.value, 10);
        if (!isNaN(d) && d >= 1 && d <= 60) {
          const res = mutateActiveSprint(function (sp) {
            sp.daysTotal = d;
            sp.daysLeft = d;
            sp.startDate = getLocalCalendarDayMs(Date.now());
          }, 'Timeline Updated');
          syncGoalAndDurationButtons(res.sprint);
        }
      };
      customDaysInput.onchange = function () {
        let d = parseInt(customDaysInput.value, 10);
        if (isNaN(d) || d < 1) d = 1;
        if (d > 60) d = 60;
        customDaysInput.value = d;
        const res = mutateActiveSprint(function (sp) {
          sp.daysTotal = d;
          sp.daysLeft = d;
          sp.startDate = getLocalCalendarDayMs(Date.now());
        }, 'Timeline Updated');
        syncGoalAndDurationButtons(res.sprint);
      };
    }

    document.querySelectorAll('.sprint-duration-btn').forEach(function (btn) {
      const days = parseInt(btn.getAttribute('data-days'), 10);
      btn.onclick = function () {
        if (customDaysInput) customDaysInput.value = days;
        const res = mutateActiveSprint(function (sp) {
          sp.daysTotal = days;
          sp.daysLeft = days;
          sp.startDate = getLocalCalendarDayMs(Date.now());
        }, 'Timeline Updated');
        syncGoalAndDurationButtons(res.sprint);
        showToast('🎯 Target timeline set to ' + days + ' day' + (days === 1 ? '' : 's'));
      };
    });

    // Action button in modal to drill pending queue
    const modalPendingBtn = document.getElementById('modalStartPendingSprintBtn');
    if (modalPendingBtn) {
      modalPendingBtn.onclick = function () {
        window.launchSprintFocusMode(true);
      };
    }

    // Restore scroll position when refreshing inside open modal, or reset to top on fresh open
    if (modalBody) {
      modalBody.scrollTop = wasHidden ? 0 : prevScrollTop;
    }
  };

  window.closeTargetSprintModal = function () {
    const modal = document.getElementById('targetSprintModal');
    if (modal) modal.classList.add('hidden');
    updateTargetSprint();
  };

  // Close Target Sprint modal on Escape key
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') {
      const modal = document.getElementById('targetSprintModal');
      if (modal && !modal.classList.contains('hidden')) {
        window.closeTargetSprintModal();
      }
    }
  });

  window.launchSprintFocusMode = function (onlyPending, targetId) {
    const data = getTargetSprintsData();
    let sprint = getActiveSprint(data);
    if (targetId) {
      const match = (data.targets || []).find(function (t) { return t.id === targetId; });
      if (match) sprint = match;
    }

    window.closeTargetSprintModal();

    const sprintSessionId = 'sprint_' + sprint.id;
    const stats = calculateSprintStats(sprint);

    // 1. Continuity Check: If a paused session for this sprint exists and still has unanswered questions, resume it directly!
    const existingPaused = typeof getInProgressSession === 'function' ? getInProgressSession(sprintSessionId) : null;
    if (existingPaused && Array.isArray(existingPaused.questions) && existingPaused.questions.length > 0) {
      const answeredInPaused = Object.keys(existingPaused.testAnswers || {}).length;
      if (answeredInPaused < existingPaused.questions.length) {
        window.resumeInProgressSession(sprintSessionId);
        return;
      }
    }

    if (stats.pool.length === 0) {
      showToast('No questions found matching ' + sprint.subject + ' (' + (sprint.topicLabel || 'All Topics') + ')');
      return;
    }

    let selected = [];
    const targetNeeded = Math.max(1, stats.pendingCount || sprint.goal || 10);

    if (stats.unattempted.length === 0) {
      showToast('🎉 All questions in this target are solved! Launching revision set.');
      selected = shuffleArray(stats.pool).slice(0, Math.min(targetNeeded, stats.pool.length));
    } else {
      // Load the exact pending count needed to complete the user's sprint goal (e.g. 13 pending out of 20)
      selected = stats.unattempted.slice(0, Math.min(targetNeeded, stats.unattempted.length));
      showToast('⚡ Loaded ' + selected.length + ' pending ' + sprint.subject.split('&')[0].trim() + ' questions!');
    }

    STATE.playerQuestions = selected;
    STATE.playerIndex = 0;
    STATE.isExamMode = false;
    STATE.isReviewMode = false;
    STATE.testAnswers = {};
    STATE.flagged = new Set();
    STATE.currentTest = {
      id: sprintSessionId,
      title: sprint.subject + ' Target (' + stats.completedCount + '/' + sprint.goal + ' done · ' + selected.length + ' pending)',
      totalQuestions: selected.length,
      durationSeconds: 0,
      startTime: Date.now()
    };
    switchViewMode('player');
    if (typeof saveInProgressSession === 'function') saveInProgressSession();
  };

  function autoSelectWeakestSubject() {
    const subjStats = {};
    Object.keys(STATE.answers).forEach(function (qId) {
      const ans = STATE.answers[qId];
      const q = (STATE.pyqs || []).find(function (item) { return item.id === qId; });
      if (!q || !q.subject) return;

      const s = q.subject;
      if (!subjStats[s]) subjStats[s] = { total: 0, wrong: 0 };
      subjStats[s].total++;
      if (!isAnswerCorrect(ans, q)) subjStats[s].wrong++;
    });

    let worstSubj = 'History & Culture';
    let maxWrong = -1;
    Object.keys(subjStats).forEach(function (s) {
      if (subjStats[s].wrong > maxWrong) {
        maxWrong = subjStats[s].wrong;
        worstSubj = s;
      }
    });

    mutateActiveSprint(function (sp) {
      sp.subject = worstSubj;
      sp.topic = 'all';
      sp.topicLabel = 'All Topics';
    }, 'Weakest Subject Picked');
    window.openTargetSprintModal();
    showToast('⚡ Auto-selected your highest mark-leak subject: ' + worstSubj);
  }

  // Backward compatibility alias
  function getTargetSprintState() {
    return getActiveSprint();
  }

  // Parse numbered statements helper
  function parseStatements(text) {
    if (!text) return [];
    const lines = text.split('\n');
    const stmts = [];
    const regex = /^(\d+)\.\s+(.*)/;
    lines.forEach(function (line) {
      const match = line.trim().match(regex);
      if (match) {
        stmts.push({ num: parseInt(match[1], 10), text: match[2].trim() });
      }
    });
    return stmts;
  }

  // Debounce Utility for fast input responsiveness
  function debounce(func, wait) {
    let timeout;
    return function () {
      const context = this;
      const args = arguments;
      clearTimeout(timeout);
      timeout = setTimeout(function () {
        func.apply(context, args);
      }, wait);
    };
  }

  // Escape HTML
  function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // Question Palette Modal
  function openPalette() {
    const modal = document.getElementById('paletteModal');
    const grid = document.getElementById('paletteNumberGrid');
    if (!modal || !grid) return;

    const questions = STATE.playerQuestions;
    grid.innerHTML = questions.map(function (q, idx) {
      const isCurrent = idx === STATE.playerIndex;
      let color = 'bg-slate-950 border border-slate-800 text-slate-300';

      if (STATE.isExamMode && !STATE.isReviewMode) {
        const isRecorded = (STATE.testAnswers[q.id] !== undefined);
        const isFlagged = STATE.flagged.has(q.id);

        if (isRecorded && isFlagged) {
          color = 'bg-purple-500 text-white font-black'; // Answered & Marked
        } else if (isRecorded) {
          color = 'bg-emerald-500 text-slate-950 font-black'; // Answered
        } else if (isFlagged) {
          color = 'bg-amber-500 text-slate-950 font-black'; // Marked for Review
        }
      } else if (STATE.isReviewMode) {
        const isAttempted = (STATE.testAnswers[q.id] !== undefined);
        const isCorrect = isAttempted && (STATE.testAnswers[q.id] === q.correct_index);
        if (isAttempted) {
          color = isCorrect ? 'bg-emerald-500 text-slate-950 font-black' : 'bg-rose-500 text-slate-950 font-black';
        }
      } else {
        const ans = STATE.answers[q.id];
        const isFlagged = STATE.flagged.has(q.id);
        if (ans) {
          color = ans.isCorrect ? 'bg-emerald-500 text-slate-950 font-black' : 'bg-rose-500 text-slate-950 font-black';
        } else if (isFlagged) {
          color = 'bg-amber-500 text-slate-950 font-black';
        }
      }

      if (isCurrent) {
        color += ' ring-2 ring-white ring-offset-2 ring-offset-slate-950';
      }

      return (
        '<button type="button" class="palette-q-btn p-2 rounded-xl text-xs font-mono font-bold flex items-center justify-center cursor-pointer transition-all ' + color + '" data-idx="' + idx + '">' +
          (idx + 1) +
        '</button>'
      );
    }).join('');

    grid.querySelectorAll('.palette-q-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        const idx = parseInt(e.currentTarget.getAttribute('data-idx'), 10);
        STATE.playerIndex = idx;
        STATE.stagedSelection = null;
        modal.classList.add('hidden');
        renderCurrentPlayerQuestion();
      });
    });

    modal.classList.remove('hidden');
  }

  function closePalette() {
    const modal = document.getElementById('paletteModal');
    if (modal) modal.classList.add('hidden');
  }

  // Fetch Questions
  async function fetchJsonCdn(localUrl) {
    var cleanPath = String(localUrl || '').split('?')[0];
    var isLocal = /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname || '');
    if (!isLocal && cleanPath.startsWith('/static/')) {
      try {
        var r = await fetch('https://cdn.jsdelivr.net/gh/shivram0711/CookedMains@main' + cleanPath);
        if (r && r.ok) return r;
      } catch (_) {}
    }
    return fetch(localUrl);
  }

  async function initQuestions() {
    if (!STATE.pyqs || STATE.pyqs.length === 0) {
      renderVaultLoadingSkeletons();
      renderMatrixLoadingSkeletons();
    }
    try {
      const [resPyqs, resCa, resOther, resAi] = await Promise.all([
        fetchJsonCdn('/static/data/prelims_pyqs.json?v=1795622969418'),
        fetchJsonCdn('/static/data/current_affairs_pyqs.json?v=20261206'),
        fetchJsonCdn('/static/data/upsc_other_exams_pyqs.json?v=20261123v2'),
        fetchJsonCdn('/static/data/ai_mock_questions_2026.json?v=20261123v2')
      ]);
      STATE.pyqMap = {};
      if (resPyqs.ok) {
        STATE.pyqs = await resPyqs.json();
        STATE.pyqs.forEach(function (q) {
          if (q) {
            if (!q.exam) q.exam = 'UPSC CSE';
            if (q.is_official_key === undefined) q.is_official_key = true;
            if (q.id) STATE.pyqMap[q.id] = q;
          }
        });
      }
      if (resOther && resOther.ok) {
        STATE.other_pyqs = await resOther.json();
        STATE.other_pyqs.forEach(function (q) {
          if (q) {
            if (!q.exam) q.exam = 'UPSC CDS';
            q.is_official_key = true;
            if (q.id) STATE.pyqMap[q.id] = q;
            // Exclude from STATE.pyqs (Vault is strictly 100% UPSC CSE 2011-2026)
            // CDS and CAPF are reserved exclusively in STATE.other_pyqs for mock simulation practice
          }
        });
      }
      if (resAi && resAi.ok) {
        STATE.ai_mock_questions = await resAi.json();
        STATE.ai_mock_questions.forEach(function (q) {
          if (q) {
            if (!q.exam) q.exam = '2026 UPSC AI Mock';
            if (q.id) STATE.pyqMap[q.id] = q;
          }
        });
      }
      if (resCa && resCa.ok) {
        STATE.ca_pyqs = await resCa.json();
        STATE.ca_pyqs.forEach(function (q) {
          if (q) {
            if (!q.exam) q.exam = 'UPSC 2026 CA';
            if (q.id) STATE.pyqMap[q.id] = q;
          }
        });
      }
    } catch (e) {
      console.warn('Could not fetch prelims/CA/CDS/CAPF questions data:', e);
    }

    updateDashboardActivity();
    updateSubTopicHeatmap();
    renderDashboardMockHistory();
    handleUrlQueryParams();

    if (STATE.viewMode === 'vault') {
      renderPyqVault();
    } else if (STATE.viewMode === 'current_affairs') {
      renderCurrentAffairsArena();
    } else if (STATE.viewMode === 'dashboard') {
      renderMatrixFeed();
    }
  }

  function handleUrlQueryParams() {
    try {
      const path = (window.location.pathname || '').toLowerCase();
      const params = new URLSearchParams(window.location.search);
      const qid = params.get('qid');
      const subject = params.get('subject');
      const year = params.get('year');
      const mode = params.get('mode') || params.get('action');
      const kw = params.get('q') || params.get('keyword');

      if (mode === 'current_affairs' || mode === 'ca' || path.includes('/current-affairs')) {
        switchViewMode('current_affairs');
        return;
      }

      if (mode === 'geo_atlas' || mode === 'atlas' || path.includes('/geo-atlas') || path.includes('/places-in-news')) {
        switchViewMode('geo_atlas');
        return;
      }

      if (mode === 'csat' || subject === 'csat' || path.includes('/csat')) {
        switchViewMode('csat');
        return;
      }

      if (mode === 'vault' || path.endsWith('/pyqs')) {
        switchViewMode('vault');
        return;
      }

      if (mode === 'mock') {
        const format = params.get('format') || 'full';
        if (typeof window.openMockGenerator === 'function') {
          window.openMockGenerator(format);
        }
        return;
      }

      if (mode === 'ev') {
        if (typeof window.openEVSimulator === 'function') {
          window.openEVSimulator();
        }
        return;
      }

      if (qid && STATE.pyqs && STATE.pyqs.length > 0) {
        const targetIdx = STATE.pyqs.findIndex(function (q) { return q.id === qid; });
        if (targetIdx !== -1) {
          STATE.playerQuestions = STATE.pyqs;
          STATE.playerIndex = targetIdx;
          STATE.isExamMode = false;
          STATE.isReviewMode = false;
          STATE.currentTest = {
            id: 'practice_' + Date.now(),
            title: 'PYQ Focus Practice (' + STATE.pyqs.length + ' Qs)',
            mode: 'practice',
            totalQuestions: STATE.pyqs.length,
            startTime: Date.now()
          };
          STATE.testAnswers = {};
          STATE.pyqs.forEach(function (q) {
            if (STATE.answers[q.id] && STATE.answers[q.id].selectedIndex !== undefined) {
              STATE.testAnswers[q.id] = STATE.answers[q.id].selectedIndex;
            }
          });
          switchViewMode('player');
          showToast('🎯 Loaded Question in Focus Mode');
          return;
        }
      }

      if (subject && STATE.pyqs && STATE.pyqs.length > 0) {
        if (typeof window.startPracticeSession === 'function') {
          window.startPracticeSession(subject, kw || '');
        }
        return;
      }

      if (year && STATE.pyqs && STATE.pyqs.length > 0) {
        const yrNum = parseInt(year, 10);
        const yrList = STATE.pyqs.filter(function (q) { return q.year === yrNum; });
        if (yrList.length > 0) {
          STATE.playerQuestions = yrList;
          STATE.playerIndex = 0;
          STATE.isExamMode = false;
          STATE.isReviewMode = false;
          STATE.currentTest = {
            id: 'pyq_' + yrNum + '_' + Date.now(),
            title: 'UPSC CSE ' + yrNum + ' Official PYQs (' + yrList.length + ' Qs)',
            mode: 'practice',
            totalQuestions: yrList.length,
            startTime: Date.now()
          };
          STATE.testAnswers = {};
          yrList.forEach(function (q) {
            if (STATE.answers[q.id] && STATE.answers[q.id].selectedIndex !== undefined) {
              STATE.testAnswers[q.id] = STATE.answers[q.id].selectedIndex;
            }
          });
          switchViewMode('player');
          showToast('🎯 Loaded ' + yrList.length + ' questions from UPSC ' + yrNum + '!');
          return;
        }
      }
    } catch (e) {
      console.warn('URL parameter handling error:', e);
    }
  }

  // Setup UI Listeners
  
  // ==========================================================
  // CUTOFF SWEET SPOT & EV SIMULATOR ENGINE
  // ==========================================================
  window.openEVSimulator = function () {
    const modal = document.getElementById('cutoffEVModal');
    if (modal) {
      modal.classList.remove('hidden');
      recalculateEV('total');
    }
  };

  window.closeEVSimulator = function () {
    const modal = document.getElementById('cutoffEVModal');
    if (modal) modal.classList.add('hidden');
  };

  function recalculateEV(source) {
    const totalSlider = document.getElementById('evTotalSlider');
    const sureSlider = document.getElementById('evSureSlider');
    const fiftySlider = document.getElementById('evFiftySlider');
    const wildSlider = document.getElementById('evWildSlider');

    if (!totalSlider || !sureSlider || !fiftySlider || !wildSlider) return;

    let total = parseInt(totalSlider.value, 10);
    let sure = parseInt(sureSlider.value, 10);
    let fifty = parseInt(fiftySlider.value, 10);
    let wild = parseInt(wildSlider.value, 10);

    if (source === 'total') {
      sure = Math.max(20, Math.min(60, Math.round(total * 0.54)));
      fifty = Math.max(5, Math.min(45, Math.round(total * 0.32)));
      wild = Math.max(0, total - sure - fifty);

      sureSlider.value = sure;
      fiftySlider.value = fifty;
      wildSlider.value = wild;
    } else {
      total = sure + fifty + wild;
      totalSlider.value = Math.max(65, Math.min(95, total));
    }

    const totalDisplay = document.getElementById('evTotalDisplay');
    const sureDisplay = document.getElementById('evSureDisplay');
    const fiftyDisplay = document.getElementById('evFiftyDisplay');
    const wildDisplay = document.getElementById('evWildDisplay');

    if (totalDisplay) totalDisplay.textContent = total + ' / 100';
    if (sureDisplay) sureDisplay.textContent = sure + ' questions';
    if (fiftyDisplay) fiftyDisplay.textContent = fifty + ' questions';
    if (wildDisplay) wildDisplay.textContent = wild + ' questions';

    // Mathematical Calculation
    const sureCorrect = sure * 0.90;
    const sureWrong = sure * 0.10;

    const fiftyCorrect = fifty * 0.50;
    const fiftyWrong = fifty * 0.50;

    const wildCorrect = wild * 0.25;
    const wildWrong = wild * 0.75;

    const totalCorrect = sureCorrect + fiftyCorrect + wildCorrect;
    const totalWrong = sureWrong + fiftyWrong + wildWrong;

    const gross = totalCorrect * 2.0;
    const penalty = totalWrong * (2.0 / 3.0);
    const net = gross - penalty;

    const CUTOFF = 88.0;
    const delta = net - CUTOFF;

    const netText = document.getElementById('evNetScoreText');
    const grossText = document.getElementById('evGrossScoreText');
    const penaltyText = document.getElementById('evPenaltyScoreText');
    const verdictPill = document.getElementById('evVerdictPill');
    const deltaNotice = document.getElementById('evCutoffDeltaNotice');
    const deltaText = document.getElementById('evCutoffDeltaText');
    const takeawayText = document.getElementById('evTacticalTakeaway');

    if (netText) netText.textContent = (net > 0 ? '+' : '') + net.toFixed(1);
    if (grossText) grossText.textContent = '+' + gross.toFixed(1);
    if (penaltyText) penaltyText.textContent = '-' + penalty.toFixed(1);

    if (net >= CUTOFF) {
      if (verdictPill) {
        verdictPill.className = 'text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30';
        verdictPill.textContent = 'Safe Zone';
      }
      if (deltaNotice) {
        deltaNotice.className = 'text-[11px] p-2.5 rounded-xl font-semibold flex items-center justify-between bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20';
      }
      if (deltaText) {
        deltaText.textContent = '🎉 Clearing standard 88.0 cutoff by +' + delta.toFixed(1) + ' marks!';
      }
    } else {
      if (verdictPill) {
        verdictPill.className = 'text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30';
        verdictPill.textContent = 'Mark Leak Risk';
      }
      if (deltaNotice) {
        deltaNotice.className = 'text-[11px] p-2.5 rounded-xl font-semibold flex items-center justify-between bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20';
      }
      if (deltaText) {
        deltaText.textContent = '⚠️ Trailing standard 88.0 cutoff by ' + delta.toFixed(1) + ' marks (Negative Bleed Trap!).';
      }
    }

    if (takeawayText) {
      if (wild >= 8) {
        const wildBleed = (wildWrong * (2.0 / 3.0)).toFixed(1);
        const potentialNet = (net + (wildWrong * (2.0 / 3.0)) - (wildCorrect * 2.0)).toFixed(1);
        takeawayText.textContent = '🚨 Negative Bleed: Your ' + wild + ' wild guesses lose -' + wildBleed + ' marks in pure penalties. Eliminating them jumps your Net Score to ' + potentialNet + ' marks!';
      } else if (total < 75) {
        takeawayText.textContent = '⚠️ Under-Attempt Ceiling: At ' + total + ' attempts, even high accuracy caps your score near the cutoff edge (' + net.toFixed(1) + 'M). Push to 80–85 attempts using disciplined 50:50 elimination.';
      } else if (net >= 95) {
        takeawayText.textContent = '💎 Ranker Safe Zone: Net ' + net.toFixed(1) + ' marks (+' + delta.toFixed(1) + ' safe buffer). Eliminating wild guesses ensures you clear the cutoff effortlessly.';
      } else {
        takeawayText.textContent = '🎯 Competitive Threshold: You are at ' + net.toFixed(1) + ' marks. Converting just 3 more 50:50 questions into correct keys with Topper Trap elimination gives you a safe 92+ buffer!';
      }
    }
  }


  // ==========================================================
  // CSAT GS PAPER 2 PRACTICE & QUALIFYING ENGINE
  // ==========================================================
  let csatQuestions = [];
  let csatFilterSec = 'all';

  async function loadCsatQuestions() {
    if (csatQuestions && csatQuestions.length > 0) return csatQuestions;
    try {
      const res = await fetch('/static/data/csat_pyqs.json');
      if (res.ok) {
        csatQuestions = await res.json();
      }
    } catch (e) {
      console.warn('Could not load csat_pyqs.json:', e);
    }
    return csatQuestions;
  }

  function recalculateCsatSimulator() {
    const attemptSlider = document.getElementById('csatAttemptSlider');
    const accuracySlider = document.getElementById('csatAccuracySlider');
    const attemptVal = document.getElementById('csatAttemptVal');
    const accuracyVal = document.getElementById('csatAccuracyVal');
    const netScoreEl = document.getElementById('csatNetScore');
    const verdictBadge = document.getElementById('csatVerdictBadge');
    const correctCountEl = document.getElementById('csatCorrectCount');
    const wrongCountEl = document.getElementById('csatWrongCount');

    if (!attemptSlider || !accuracySlider || !netScoreEl) return;

    const attempts = parseInt(attemptSlider.value, 10);
    const accuracy = parseInt(accuracySlider.value, 10);

    if (attemptVal) attemptVal.textContent = attempts + ' Questions';
    if (accuracyVal) accuracyVal.textContent = accuracy + '%';

    const correct = Math.round(attempts * (accuracy / 100));
    const wrong = attempts - correct;
    const positiveMarks = correct * 2.5;
    const negativeMarks = wrong * (2.5 / 3); // 0.8333
    const net = Math.max(0, positiveMarks - negativeMarks);

    netScoreEl.textContent = net.toFixed(1);

    if (correctCountEl) correctCountEl.textContent = correct + ' Qs (+' + positiveMarks.toFixed(1) + ')';
    if (wrongCountEl) wrongCountEl.textContent = wrong + ' Qs (-' + negativeMarks.toFixed(1) + ')';

    if (verdictBadge) {
      if (net >= 80) {
        verdictBadge.className = 'csat-safe p-3 rounded-xl border text-center text-xs font-black transition-all bg-emerald-100 dark:bg-emerald-950/60 border-emerald-400 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-300';
        verdictBadge.innerHTML = '✅ SAFE QUALIFIED (Above 66.67 Cutoff by +' + (net - 66.67).toFixed(1) + ' buffer)';
        netScoreEl.className = 'text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400';
      } else if (net >= 66.67) {
        verdictBadge.className = 'csat-borderline p-3 rounded-xl border text-center text-xs font-black transition-all bg-amber-100 dark:bg-amber-950/60 border-amber-400 dark:border-amber-800/80 text-amber-900 dark:text-amber-300';
        verdictBadge.innerHTML = '⚠️ BORDERLINE ZONE (' + net.toFixed(1) + ' Marks) — Risky under negative mark variance!';
        netScoreEl.className = 'text-2xl font-black font-mono text-amber-600 dark:text-amber-400';
      } else {
        verdictBadge.className = 'csat-danger p-3 rounded-xl border text-center text-xs font-black transition-all bg-rose-100 dark:bg-rose-950/60 border-rose-400 dark:border-rose-800/80 text-rose-900 dark:text-rose-300';
        verdictBadge.innerHTML = '❌ DANGER: DISQUALIFIED (' + (66.67 - net).toFixed(1) + ' marks below 66.67 Cutoff)';
        netScoreEl.className = 'text-2xl font-black font-mono text-rose-600 dark:text-rose-400';
      }
    }
  }

  async function initCsatPractice() {
    recalculateCsatSimulator();
    await loadCsatQuestions();
    renderCsatQuestions();
  }

  function renderCsatQuestions() {
    const container = document.getElementById('csatQuestionsContainer');
    const badge = document.getElementById('csatQuestionCountBadge');
    if (!container) return;

    let filtered = (csatQuestions || []).slice();
    if (csatFilterSec !== 'all') {
      filtered = filtered.filter(function (q) {
        return q.section === csatFilterSec;
      });
    }

    if (badge) badge.textContent = filtered.length + ' Questions';

    if (filtered.length === 0) {
      container.innerHTML = '<div class="p-8 text-center text-sm text-slate-400 rounded-2xl bg-slate-900 border border-slate-800">No questions found for this section.</div>';
      return;
    }

    const letters = ['A', 'B', 'C', 'D'];
    container.innerHTML = filtered.map(function (q, idx) {
      const secIcon = q.section === 'Quantitative Aptitude' ? '📐' : (q.section === 'Logical Reasoning' ? '🧩' : '📖');
      const diffColor = q.difficulty === 'Tough' ? 'text-rose-400 bg-rose-950/60 border-rose-800/60' : 'text-amber-400 bg-amber-950/60 border-amber-800/60';
      
      const passageHtml = q.passage ? (
        '<div class="p-4 rounded-xl bg-slate-950/90 border border-slate-800 text-xs sm:text-sm text-slate-300 leading-relaxed mb-3 italic">' +
          '<span class="font-bold text-amber-400 not-italic block mb-1">Passage (UPSC CSE Prelims ' + q.year + '):</span>' +
          q.passage +
        '</div>'
      ) : '';

      const optsHtml = (q.options || []).map(function (opt, oIdx) {
        const letter = letters[oIdx] || String(oIdx + 1);
        const isCorrect = (letter === q.correct_option || oIdx === q.correct_index);
        const keyBadge = isCorrect ? '<span class="ml-auto text-[10px] font-bold text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800">UPSC Key (' + q.correct_option + ')</span>' : '';
        return (
          '<div class="flex items-start gap-3 p-3 rounded-xl border border-slate-800 bg-slate-950/50 text-xs sm:text-sm text-slate-200">' +
            '<span class="flex-shrink-0 w-6 h-6 rounded bg-slate-800 font-mono font-bold text-xs flex items-center justify-center text-slate-300">' + letter + '</span>' +
            '<div class="flex-1">' + opt + '</div>' +
            keyBadge +
          '</div>'
        );
      }).join('');

      const trapBlock = q.elimination_trap ? (
        '<div class="p-3 rounded-lg bg-rose-950/40 border border-rose-900/60 text-xs text-rose-200 leading-relaxed">' +
          '<span class="font-bold text-rose-400">⚠️ Elimination Trap:</span> ' + q.elimination_trap +
        '</div>'
      ) : '';

      const shortcutBlock = q.shortcut_technique ? (
        '<div class="p-3 rounded-lg bg-indigo-950/40 border border-indigo-900/60 text-xs text-indigo-200 leading-relaxed">' +
          '<span class="font-bold text-indigo-400">⚡ 10-Second Shortcut Technique:</span> ' + q.shortcut_technique +
        '</div>'
      ) : '';

      return (
        '<article class="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl flex flex-col gap-4" id="' + q.id + '">' +
          '<div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">' +
            '<div class="flex flex-wrap items-center gap-2">' +
              '<span class="px-2.5 py-1 rounded-md text-xs font-bold bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">' + secIcon + ' ' + q.section + '</span>' +
              '<span class="px-2.5 py-1 rounded-md text-xs font-medium bg-slate-800 text-slate-300 border border-slate-700">UPSC ' + q.year + '</span>' +
              '<span class="px-2 py-0.5 rounded text-xs font-semibold border ' + diffColor + '">' + q.difficulty + '</span>' +
            '</div>' +
            '<button type="button" class="csat-solve-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-amber-300 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 transition cursor-pointer" data-qid="' + q.id + '">' +
              '<span>🎯 Solve with Timer</span>' +
              '<span>→</span>' +
            '</button>' +
          '</div>' +
          passageHtml +
          '<p class="text-sm sm:text-base font-medium text-slate-100 leading-relaxed">' +
            '<span class="font-black text-amber-400 mr-1.5">Q' + (idx + 1) + '.</span>' + q.question_text.replace(/\n/g, '<br>') +
          '</p>' +
          '<div class="grid grid-cols-1 gap-2.5">' + optsHtml + '</div>' +
          '<details class="group rounded-xl border border-slate-800 bg-slate-950/60 p-4">' +
            '<summary class="flex items-center justify-between cursor-pointer text-xs sm:text-sm font-semibold text-slate-300 hover:text-amber-400 transition select-none">' +
              '<span class="flex items-center gap-2">' +
                '<span>🧠 Decoded Explanation & UPSC Key</span>' +
                '<span class="text-xs px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">Official Key: ' + q.correct_option + '</span>' +
              '</span>' +
              '<span class="text-slate-500 group-open:rotate-180 transition">▼</span>' +
            '</summary>' +
            '<div class="mt-4 pt-3 border-t border-slate-800 text-xs sm:text-sm text-slate-300 leading-relaxed space-y-3">' +
              '<div>' +
                '<p class="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Step-by-Step Logic</p>' +
                '<p class="leading-relaxed">' + q.explanation.replace(/\n/g, '<br>') + '</p>' +
              '</div>' +
              shortcutBlock +
              trapBlock +
            '</div>' +
          '</details>' +
        '</article>'
      );
    }).join('');

    container.querySelectorAll('.csat-solve-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        const qid = e.currentTarget.getAttribute('data-qid');
        launchCsatFocusMode(qid);
      });
    });
  }

  function launchCsatFocusMode(singleQid) {
    if (!csatQuestions || csatQuestions.length === 0) {
      showToast('Loading CSAT questions...');
      loadCsatQuestions().then(function () {
        launchCsatFocusMode(singleQid);
      });
      return;
    }

    let list = csatQuestions.slice();
    let startIndex = 0;
    if (singleQid) {
      const idx = list.findIndex(function (q) { return q.id === singleQid; });
      if (idx !== -1) startIndex = idx;
    }

    STATE.playerQuestions = list;
    STATE.playerIndex = startIndex;
    STATE.isExamMode = false;
    STATE.isReviewMode = false;
    STATE.currentTest = {
      title: 'CSAT Practice (Paper 2)',
      totalQuestions: list.length,
      timeLimitMinutes: 30
    };
    switchViewMode('player');
    showToast('🚀 CSAT Sprint Loaded into Focus Mode!');
  }


  // ==========================================================
  // OPTION-BY-OPTION DISTRACTOR DEEP DIVE (PLAYER)
  // ==========================================================
function renderPlayerDistractorDeepDive(q) {
    const distractorBox = document.getElementById('playerDistractorDeepDiveBox');
    if (!distractorBox || !q) return;

    const distractors = getDistractorAnalysis(q);
    distractorBox.innerHTML = (
      '<div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">' +
        '<span class="text-xs font-mono uppercase font-black text-amber-600 dark:text-amber-500 tracking-wider">🔬 Forensic Option-by-Option Breakdown & UPSC Decoys:</span>' +
        '<span class="text-[10px] text-slate-500 font-mono">Cognitive Trap Analysis</span>' +
      '</div>' +
      '<div class="grid grid-cols-1 gap-2.5">' +
        distractors.map(function (d) {
          let badgeClass = 'bg-slate-500/15 text-slate-600 dark:text-slate-400 border border-slate-500/30';
          if (d.isCorrect) {
            badgeClass = 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30';
          } else if (d.badgeType === 'extreme') {
            badgeClass = 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30';
          } else if (d.badgeType === 'number') {
            badgeClass = 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30';
          } else if (d.badgeType === 'authority') {
            badgeClass = 'bg-blue-500/15 text-blue-700 dark:text-blue-400 border border-blue-500/30';
          } else {
            badgeClass = 'bg-orange-500/15 text-orange-700 dark:text-orange-400 border border-orange-500/30';
          }

          return (
            '<div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800/80 flex flex-col gap-2 text-xs transition-all hover:border-slate-300 dark:hover:border-slate-700">' +
              '<div class="flex items-center justify-between gap-2 flex-wrap">' +
                '<div class="flex items-center gap-2">' +
                  '<span class="w-6 h-6 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-black flex items-center justify-center text-xs">' + d.letter + '</span>' +
                  '<span class="font-bold text-slate-800 dark:text-slate-200">' + (d.isCorrect ? 'Correct Assertion' : 'Examiner Decoy') + '</span>' +
                '</div>' +
                '<span class="px-2.5 py-0.5 rounded-md text-[10px] font-bold font-mono ' + badgeClass + '">' + escapeHtml(d.label) + '</span>' +
              '</div>' +

              '<p class="text-slate-700 dark:text-slate-300 font-medium pl-8 -mt-0.5 leading-relaxed">' + escapeHtml(d.optionText) + '</p>' +

              '<div class="pl-8 pt-2 border-t border-slate-200/70 dark:border-slate-800/70 flex flex-col gap-1.5 text-[11px] leading-relaxed">' +
                '<div class="text-slate-700 dark:text-slate-300">' +
                  '<strong class="' + (d.isCorrect ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-rose-600 dark:text-rose-400 font-bold') + '">' +
                    (d.isCorrect ? '✓ Verification: ' : '✗ Forensic Reality Check: ') +
                  '</strong>' +
                  '<span>' + escapeHtml(d.diagnosis) + '</span>' +
                '</div>' +

                (!d.isCorrect && d.examinerCraft ? (
                  '<div class="text-amber-800 dark:text-amber-400/90 bg-amber-500/5 dark:bg-amber-500/10 p-2 rounded-lg border border-amber-500/20">' +
                    '<span class="font-bold font-mono uppercase text-[10px] tracking-wider text-amber-700 dark:text-amber-400">🧠 Examiner\'s Decoy Craft: </span>' +
                    '<span>' + escapeHtml(d.examinerCraft) + '</span>' +
                  '</div>'
                ) : '') +

                (!d.isCorrect && d.mentalFilter ? (
                  '<div class="text-slate-600 dark:text-slate-400 italic pt-0.5">' +
                    '<span class="font-semibold not-italic text-slate-700 dark:text-slate-300">💡 Topper\'s Elimination Rule: </span>' +
                    '<span>' + escapeHtml(d.mentalFilter) + '</span>' +
                  '</div>'
                ) : '') +
              '</div>' +
            '</div>'
          );
        }).join('') +
      '</div>'
    );
  }

    // ==========================================================
  // PRELIMS PYQ BRAINSTORMING & ANALYSIS VAULT (2011–2026)
  // ==========================================================

  function getFilteredVaultQuestions() {
    var list = (STATE.vaultMode === 'ca') ? (STATE.ca_pyqs || []) : (STATE.pyqs || []);

    // Filter by mode
    if (STATE.vaultMode === 'subject') {
      if (STATE.vaultSelectedSubject && STATE.vaultSelectedSubject !== 'all') {
        list = list.filter(function (q) {
          return q.subject === STATE.vaultSelectedSubject;
        });
      }
    } else if (STATE.vaultMode === 'year') {
      if (STATE.vaultSelectedYear && STATE.vaultSelectedYear !== 'all') {
        list = list.filter(function (q) {
          return String(q.year) === String(STATE.vaultSelectedYear);
        });
      }
    } else if (STATE.vaultMode === 'ca') {
      if (STATE.vaultSelectedCaMonth && STATE.vaultSelectedCaMonth !== 'all') {
        list = list.filter(function (q) {
          return q.month === STATE.vaultSelectedCaMonth;
        });
      }
    }

    // Filter by Difficulty
    if (STATE.vaultSelectedDifficulty && STATE.vaultSelectedDifficulty !== 'all') {
      list = list.filter(function (q) {
        return (q.difficulty || '').toLowerCase() === STATE.vaultSelectedDifficulty.toLowerCase();
      });
    }

    // Filter by Search Query (Topic-First Ranked + Typo Suggestions)
    if (STATE.vaultSearchQuery) {
      list = smartUpscSearch(list, STATE.vaultSearchQuery, { scope: STATE.vaultSearchScope || 'smart' });
    }

    // Update "Did you mean?" typo suggestions banner in Vault
    var suggBox = document.getElementById('vaultSearchSuggestions');
    if (suggBox) {
      if (STATE.vaultSearchQuery && list.length <= 2) {
        var suggs = getUpscTypoSuggestions(STATE.vaultSearchQuery);
        if (suggs.length > 0) {
          suggBox.innerHTML = '<span class="text-slate-400">Did you mean:</span> ' + suggs.map(function (sg) {
            return '<button type="button" onclick="window.applyVaultSuggestion(\'' + escapeHtml(sg).replace(/'/g, "\\'") + '\')" class="px-2 py-0.5 rounded-md bg-amber-500/15 hover:bg-amber-500/30 border border-amber-500/30 text-amber-300 font-bold cursor-pointer transition">' + escapeHtml(sg) + '</button>';
          }).join(' ');
          suggBox.classList.remove('hidden');
        } else {
          suggBox.classList.add('hidden');
        }
      } else {
        suggBox.classList.add('hidden');
      }
    }

    return list;
  }

  function renderVaultLoadingSkeletons() {
    var container = document.getElementById('vaultQuestionsContainer');
    if (!container) return;
    var skeletonCard = (
      '<div class="animate-pulse rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-md flex flex-col gap-4">' +
        '<div class="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">' +
          '<div class="flex items-center gap-2">' +
            '<div class="h-5 w-20 bg-amber-500/20 rounded-lg"></div>' +
            '<div class="h-5 w-24 bg-slate-200 dark:bg-slate-800 rounded-lg"></div>' +
            '<div class="h-5 w-16 bg-slate-200 dark:bg-slate-800 rounded-lg"></div>' +
          '</div>' +
          '<div class="h-7 w-32 bg-amber-500/20 rounded-xl"></div>' +
        '</div>' +
        '<div class="space-y-2">' +
          '<div class="h-4 bg-slate-200 dark:bg-slate-800 rounded w-11/12"></div>' +
          '<div class="h-4 bg-slate-200 dark:bg-slate-800 rounded w-4/5"></div>' +
          '<div class="h-4 bg-slate-200 dark:bg-slate-800 rounded w-2/3"></div>' +
        '</div>' +
        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">' +
          '<div class="h-12 bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800/80"></div>' +
          '<div class="h-12 bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800/80"></div>' +
          '<div class="h-12 bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800/80"></div>' +
          '<div class="h-12 bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800/80"></div>' +
        '</div>' +
        '<div class="h-4 w-48 bg-amber-500/20 rounded"></div>' +
      '</div>'
    );
    container.innerHTML = skeletonCard + skeletonCard + skeletonCard;
  }

  function renderPyqVault(resetPagination) {
    if (resetPagination !== false) {
      STATE.vaultDisplayedCount = STATE.vaultPageSize;
    }
    var subjectBtn = document.getElementById('vaultModeSubjectBtn');
    var yearBtn = document.getElementById('vaultModeYearBtn');
    var caBtn = document.getElementById('vaultModeCaBtn');
    var subjectFilterRow = document.getElementById('vaultSubjectFilterContainer');
    var yearFilterRow = document.getElementById('vaultYearFilterContainer');
    var caFilterRow = document.getElementById('vaultCaFilterContainer');

    var activeBtnCls = 'px-3.5 py-2 rounded-xl bg-amber-500 text-slate-950 font-black shadow-xs transition-all cursor-pointer flex items-center gap-1.5';
    var inactiveBtnCls = 'px-3.5 py-2 rounded-xl text-slate-400 hover:text-white transition-all cursor-pointer flex items-center gap-1.5';

    if (STATE.vaultMode === 'subject') {
      if (subjectBtn) subjectBtn.className = activeBtnCls;
      if (yearBtn) yearBtn.className = inactiveBtnCls;
      if (caBtn) caBtn.className = inactiveBtnCls;
      if (subjectFilterRow) subjectFilterRow.classList.remove('hidden');
      if (yearFilterRow) yearFilterRow.classList.add('hidden');
      if (caFilterRow) caFilterRow.classList.add('hidden');
    } else if (STATE.vaultMode === 'year') {
      if (subjectBtn) subjectBtn.className = inactiveBtnCls;
      if (yearBtn) yearBtn.className = activeBtnCls;
      if (caBtn) caBtn.className = inactiveBtnCls;
      if (subjectFilterRow) subjectFilterRow.classList.add('hidden');
      if (yearFilterRow) yearFilterRow.classList.remove('hidden');
      if (caFilterRow) caFilterRow.classList.add('hidden');
    } else if (STATE.vaultMode === 'ca') {
      if (subjectBtn) subjectBtn.className = inactiveBtnCls;
      if (yearBtn) yearBtn.className = inactiveBtnCls;
      if (caBtn) caBtn.className = activeBtnCls;
      if (subjectFilterRow) subjectFilterRow.classList.add('hidden');
      if (yearFilterRow) yearFilterRow.classList.add('hidden');
      if (caFilterRow) caFilterRow.classList.remove('hidden');
    }

    renderVaultSubjectPills();
    renderVaultYearPills();
    renderVaultCaPills();

    var filtered = getFilteredVaultQuestions();

    var badge = document.getElementById('vaultTotalCountBadge');
    if (badge) badge.textContent = filtered.length + ' Question' + (filtered.length === 1 ? '' : 's') + ' Available';

    renderVaultAnalytics(filtered);
    renderVaultQuestions(filtered);
  }

  function renderVaultSubjectPills() {
    var container = document.getElementById('vaultSubjectPillsGroup');
    if (!container) return;

    var subjects = [
      { id: 'all', label: 'All Subjects' },
      { id: 'Polity & Governance', label: 'Polity & Governance' },
      { id: 'Economy', label: 'Economy' },
      { id: 'Environment & Ecology', label: 'Environment & Ecology' },
      { id: 'History & Culture', label: 'History & Culture' },
      { id: 'Geography', label: 'Geography' },
      { id: 'Science & Technology', label: 'Sci-Tech' }
    ];

    container.innerHTML = subjects.map(function (s) {
      var count = (s.id === 'all')
        ? STATE.pyqs.length
        : STATE.pyqs.filter(function (q) { return q.subject === s.id; }).length;

      var isActive = (STATE.vaultSelectedSubject === s.id);
      var btnClass = isActive
        ? 'px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-black shadow-xs cursor-pointer text-xs'
        : 'px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:text-amber-500 border border-slate-200 dark:border-slate-800 cursor-pointer text-xs transition-all';

      return (
        '<button type="button" class="vault-subj-pill ' + btnClass + '" data-subj="' + s.id + '" onclick="window.setVaultSubject(\'' + s.id + '\')">' +
          escapeHtml(s.label) + ' <span class="opacity-70 font-mono text-[10px]">(' + count + ')</span>' +
        '</button>'
      );
    }).join('');

    container.querySelectorAll('.vault-subj-pill').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        STATE.vaultSelectedSubject = e.currentTarget.getAttribute('data-subj');
        STATE.vaultDisplayedCount = STATE.vaultPageSize;
        renderPyqVault();
      });
    });
  }

  function renderVaultYearPills() {
    var container = document.getElementById('vaultYearPillsGroup');
    if (!container) return;

    var years = ['all', '2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018', '2017', '2016', '2015', '2014', '2013', '2012', '2011'];

    container.innerHTML = years.map(function (y) {
      var count = (y === 'all')
        ? STATE.pyqs.length
        : STATE.pyqs.filter(function (q) { return String(q.year) === y; }).length;

      var isActive = (String(STATE.vaultSelectedYear) === y);
      var btnClass = isActive
        ? 'px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-black shadow-xs cursor-pointer text-xs'
        : 'px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:text-amber-500 border border-slate-200 dark:border-slate-800 cursor-pointer text-xs font-mono transition-all';

      return (
        '<button type="button" class="vault-year-pill ' + btnClass + '" data-year="' + y + '" onclick="window.setVaultYear(\'' + y + '\')">' +
          (y === 'all' ? 'All Years' : y) + ' <span class="opacity-70 text-[10px]">(' + count + ')</span>' +
        '</button>'
      );
    }).join('');

    container.querySelectorAll('.vault-year-pill').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        STATE.vaultSelectedYear = e.currentTarget.getAttribute('data-year');
        STATE.vaultDisplayedCount = STATE.vaultPageSize;
        renderPyqVault();
      });
    });
  }

  function renderVaultCaPills() {
    var container = document.getElementById('vaultCaPillsGroup');
    if (!container) return;

    var months = [
      { id: 'all', label: 'All 2026 Months' },
      { id: 'January 2026', label: '❄️ Jan 2026' },
      { id: 'February 2026', label: '🌱 Feb 2026' },
      { id: 'March 2026', label: '🌸 Mar 2026' },
      { id: 'April 2026', label: '☀️ Apr 2026' },
      { id: 'May 2026', label: '🔥 May 2026' },
      { id: 'June 2026', label: '🌧️ Jun 2026' },
      { id: 'July 2026', label: '⚡ Jul 2026' }
    ,
      { id: 'August 2026', label: '🌾 Aug 2026' },
      { id: 'September 2026', label: '🍁 Sep 2026' },
      { id: 'October 2026', label: '🍂 Oct 2026' },
      { id: 'November 2026', label: '🏛️ Nov 2026' }
    ];

    container.innerHTML = months.map(function (m) {
      var count = (m.id === 'all')
        ? (STATE.ca_pyqs || []).length
        : (STATE.ca_pyqs || []).filter(function (q) { return q.month === m.id; }).length;

      var isActive = (STATE.vaultSelectedCaMonth === m.id);
      var btnClass = isActive
        ? 'px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 font-black shadow-xs cursor-pointer text-xs'
        : 'px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:text-emerald-400 border border-slate-200 dark:border-slate-800 cursor-pointer text-xs font-mono transition-all';

      return (
        '<button type="button" class="vault-ca-month-pill ' + btnClass + '" data-month="' + m.id + '" onclick="window.setVaultCaMonth(\'' + m.id + '\')">' +
          m.label + ' (' + count + ')' +
        '</button>'
      );
    }).join('');

    container.querySelectorAll('.vault-ca-month-pill').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        STATE.vaultSelectedCaMonth = e.currentTarget.getAttribute('data-month');
        STATE.vaultDisplayedCount = STATE.vaultPageSize;
        renderPyqVault();
      });
    });
  }

  function renderVaultAnalytics(questions) {
    var total = questions.length;
    var easy = 0, mod = 0, hard = 0;
    var multi = 0, pairs = 0, direct = 0;
    var macroFreq = {};
    var yearFreq = {};
    var extremeCount = 0;
    var recentCount = 0;

    questions.forEach(function (q) {
      var diff = (q.difficulty || 'Moderate').toLowerCase();
      if (diff === 'easy') easy++;
      else if (diff === 'hard') hard++;
      else mod++;

      var txt = (q.question_text || '').toLowerCase();
      if (txt.includes('how many of the pairs') || txt.includes('pairs given above')) pairs++;
      else if (txt.includes('1 and 2') || txt.includes('consider the following statements')) multi++;
      else direct++;

      if (/\b(?:only|all|none|exclusively|always|never|solely)\b/.test(txt + ' ' + String(q.elimination_trap || '').toLowerCase())) {
        extremeCount++;
      }

      var yr = parseInt(q.year, 10);
      if (!isNaN(yr)) {
        yearFreq[yr] = (yearFreq[yr] || 0) + 1;
        if (yr >= 2022) recentCount++;
      }

      var macro = resolveMacroTopic(q);
      var mTopic = macro.topic || q.sub_topic || q.subject || 'General';
      macroFreq[mTopic] = (macroFreq[mTopic] || 0) + 1;
    });

    var easyPct = total ? Math.round((easy / total) * 100) : 0;
    var modPct = total ? Math.round((mod / total) * 100) : 0;
    var hardPct = total ? Math.round((hard / total) * 100) : 0;

    var multiPct = total ? Math.round((multi / total) * 100) : 0;
    var pairsPct = total ? Math.round((pairs / total) * 100) : 0;
    var directPct = total ? Math.round((direct / total) * 100) : 0;

    var easyEl = document.getElementById('vaultEasyText');
    var modEl = document.getElementById('vaultModText');
    var hardEl = document.getElementById('vaultHardText');
    if (easyEl) easyEl.textContent = 'Easy: ' + easyPct + '% (' + easy + ')';
    if (modEl) modEl.textContent = 'Moderate: ' + modPct + '% (' + mod + ')';
    if (hardEl) hardEl.textContent = 'Hard: ' + hardPct + '% (' + hard + ')';

    var multiEl = document.getElementById('vaultMultiText');
    var pairsEl = document.getElementById('vaultPairsText');
    var directEl = document.getElementById('vaultDirectText');
    if (multiEl) multiEl.textContent = 'Multi-Stmt: ' + multiPct + '%';
    if (pairsEl) pairsEl.textContent = 'Pairs/New: ' + pairsPct + '%';
    if (directEl) directEl.textContent = 'Direct: ' + directPct + '%';

    // SVG Donut 1: Difficulty
    var diffDonut = document.getElementById('vaultDifficultyDonut');
    if (diffDonut) {
      diffDonut.innerHTML = (
        '<svg viewBox="0 0 36 36" class="w-14 h-14 -rotate-90">' +
          '<circle cx="18" cy="18" r="14" fill="none" stroke="#10b981" stroke-width="4" stroke-dasharray="' + easyPct + ' 100" stroke-dashoffset="0" />' +
          '<circle cx="18" cy="18" r="14" fill="none" stroke="#f59e0b" stroke-width="4" stroke-dasharray="' + modPct + ' 100" stroke-dashoffset="-' + easyPct + '" />' +
          '<circle cx="18" cy="18" r="14" fill="none" stroke="#ef4444" stroke-width="4" stroke-dasharray="' + hardPct + ' 100" stroke-dashoffset="-' + (easyPct + modPct) + '" />' +
        '</svg>' +
        '<div class="absolute text-[10px] font-mono font-bold text-slate-800 dark:text-white">' + total + 'Q</div>'
      );
    }

    // SVG Donut 2: Question Pattern
    var patternDonut = document.getElementById('vaultPatternDonut');
    if (patternDonut) {
      patternDonut.innerHTML = (
        '<svg viewBox="0 0 36 36" class="w-14 h-14 -rotate-90">' +
          '<circle cx="18" cy="18" r="14" fill="none" stroke="#3b82f6" stroke-width="4" stroke-dasharray="' + multiPct + ' 100" stroke-dashoffset="0" />' +
          '<circle cx="18" cy="18" r="14" fill="none" stroke="#a855f7" stroke-width="4" stroke-dasharray="' + pairsPct + ' 100" stroke-dashoffset="-' + multiPct + '" />' +
          '<circle cx="18" cy="18" r="14" fill="none" stroke="#14b8a6" stroke-width="4" stroke-dasharray="' + directPct + ' 100" stroke-dashoffset="-' + (multiPct + pairsPct) + '" />' +
        '</svg>' +
        '<div class="absolute text-[10px] font-mono font-bold text-slate-800 dark:text-white">' + (multiPct + pairsPct) + '%</div>'
      );
    }

    // Dynamic Macro-Topic Weightage & Subject-Aware Examiner Trap Insights
    var sortedMacros = Object.keys(macroFreq).sort(function (a, b) {
      return macroFreq[b] - macroFreq[a];
    });
    var topMacros = sortedMacros.slice(0, 5);

    var peakYear = null, peakCount = 0;
    Object.keys(yearFreq).forEach(function (y) {
      if (yearFreq[y] > peakCount) {
        peakCount = yearFreq[y];
        peakYear = y;
      }
    });

    var insightEl = document.getElementById('vaultKeyInsightText');
    if (insightEl) {
      if (total === 0) {
        insightEl.textContent = 'No questions in current filter. Reset filters or try a broader topic to view PYQ weightage trends.';
      } else {
        var top1 = topMacros[0];
        var top2 = topMacros[1];
        var topShare = top1 ? Math.round(((macroFreq[top1] + (top2 ? macroFreq[top2] : 0)) / total) * 100) : 0;
        var recentShare = Math.round((recentCount / total) * 100);
        var extremeShare = Math.round((extremeCount / total) * 100);

        var subjKey = String(STATE.vaultSelectedSubject || 'all').toLowerCase();
        var trapFocus = 'extreme qualifiers ("only", "all", "exclusively") and institutional swaps';
        if (subjKey.includes('history')) {
          trapFocus = 'chronology shifts, technical/epigraphic terms, and personality/chronicle swaps';
        } else if (subjKey.includes('polity')) {
          trapFocus = 'constitutional vs statutory status, quorum/majority rules, and discretionary powers';
        } else if (subjKey.includes('econom')) {
          trapFocus = 'directional macro-trends (RBI/inflation/deficit) and scheme-ministry pairings';
        } else if (subjKey.includes('environ')) {
          trapFocus = 'species habitat/endemicity, IUCN/CITES schedules, and treaty bindingness';
        } else if (subjKey.includes('geo')) {
          trapFocus = 'river-tributary order, mountain passes/plateaus, and latitudinal/climatic belts';
        } else if (subjKey.includes('science')) {
          trapFocus = 'real-world applications, biological vs synthetic mechanisms, and orbit/spectrum claims';
        }

        var focusHeadline = top1
          ? ('Focus First: <strong>' + escapeHtml(top1) + '</strong>' + (top2 ? (' + <strong>' + escapeHtml(top2) + '</strong>') : '') + ' cover <strong>' + topShare + '%</strong> of these ' + total + ' Qs. ')
          : '';
        var trendMeta = (peakYear ? ('Peak year: <strong>' + peakYear + '</strong> (' + peakCount + ' Qs) · ') : '') +
          '2022–26 share: <strong>' + recentShare + '%</strong> · Trap density: <strong>' + extremeShare + '%</strong>. Watch for ' + trapFocus + '.';
        insightEl.innerHTML = focusHeadline + trendMeta;
      }
    }

    var topTopicsGroup = document.getElementById('vaultTopTopicsPillGroup');
    if (topTopicsGroup) {
      topTopicsGroup.innerHTML = topMacros.map(function (tp) {
        var cnt = macroFreq[tp] || 0;
        var pct = total ? Math.round((cnt / total) * 100) : 0;
        return (
          '<button type="button" onclick="window.drillVaultMacroTrend(\'' + escapeHtml(tp).replace(/'/g, "\\'") + '\')" class="px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/25 font-semibold cursor-pointer transition text-left" title="Click to practice this high-yield macro-topic">' +
            escapeHtml(tp) + ' <span class="font-black">(' + cnt + ' · ' + pct + '%)</span>' +
          '</button>'
        );
      }).join('');
    }
  }

  window.drillVaultMacroTrend = function (macroTopic) {
    if (typeof launchThemeDrill === 'function') {
      launchThemeDrill(macroTopic);
    }
  };

  function renderVaultDrawerContent(q) {
    var letters = ['A', 'B', 'C', 'D'];
    var distractors = getDistractorAnalysis(q);

    return (
      '<div class="flex flex-col gap-3.5 pt-3 border-t border-slate-200 dark:border-slate-800">' +
        
        '<!-- Official Key Pill -->' +
        '<div class="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-between text-xs">' +
          '<span class="font-black text-emerald-700 dark:text-emerald-400">Official UPSC Answer Key:</span>' +
          '<span class="px-2.5 py-0.5 rounded-md bg-emerald-500 text-slate-950 font-mono font-black text-xs">' +
            'Option (' + (letters[q.correct_index] || '?') + ')' +
          '</span>' +
        '</div>' +

        '<!-- Option-by-Option Distractor Deep Dive -->' +
        '<div class="flex flex-col gap-2">' +
          '<span class="text-xs font-mono uppercase font-black text-amber-600 dark:text-amber-500 tracking-wider">🔬 Forensic Option-by-Option Breakdown &amp; Traps:</span>' +
          '<div class="grid grid-cols-1 gap-2.5">' +
            distractors.map(function (d) {
              var badgeClass = 'bg-slate-500/15 text-slate-600 dark:text-slate-400 border border-slate-500/30';
              if (d.isCorrect) {
                badgeClass = 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30';
              } else if (d.badgeType === 'extreme') {
                badgeClass = 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30';
              } else if (d.badgeType === 'number') {
                badgeClass = 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30';
              } else if (d.badgeType === 'authority') {
                badgeClass = 'bg-blue-500/15 text-blue-700 dark:text-blue-400 border border-blue-500/30';
              } else {
                badgeClass = 'bg-orange-500/15 text-orange-700 dark:text-orange-400 border border-orange-500/30';
              }
              return (
                '<div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800/80 flex flex-col gap-1.5 text-xs">' +
                  '<div class="flex items-center justify-between gap-2 flex-wrap">' +
                    '<div class="flex items-center gap-2">' +
                      '<span class="w-5 h-5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-black flex items-center justify-center text-[11px]">' + d.letter + '</span>' +
                      '<span class="font-bold text-slate-800 dark:text-slate-200">' + (d.isCorrect ? 'Correct Assertion' : 'Examiner Decoy') + '</span>' +
                    '</div>' +
                    '<span class="px-2 py-0.5 rounded text-[10px] font-bold font-mono ' + badgeClass + '">' + escapeHtml(d.label) + '</span>' +
                  '</div>' +
                  '<p class="text-slate-700 dark:text-slate-300 font-medium pl-7 leading-relaxed">' + escapeHtml(d.optionText) + '</p>' +
                  '<div class="pl-7 pt-1.5 border-t border-slate-200/70 dark:border-slate-800/70 flex flex-col gap-1 text-[11px] leading-relaxed">' +
                    '<div class="text-slate-700 dark:text-slate-300">' +
                      '<strong class="' + (d.isCorrect ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400') + '">' +
                        (d.isCorrect ? '✓ Verification: ' : '✗ Reality Check: ') +
                      '</strong>' +
                      '<span>' + escapeHtml(d.diagnosis) + '</span>' +
                    '</div>' +
                    (!d.isCorrect && d.examinerCraft ? (
                      '<div class="text-amber-800 dark:text-amber-400/90 bg-amber-500/5 dark:bg-amber-500/10 p-1.5 rounded-lg border border-amber-500/20">' +
                        '<span class="font-bold font-mono uppercase text-[9px] tracking-wider text-amber-700 dark:text-amber-400">🧠 Decoy Craft: </span>' +
                        '<span>' + escapeHtml(d.examinerCraft) + '</span>' +
                      '</div>'
                    ) : '') +
                  '</div>' +
                '</div>'
              );
            }).join('') +
          '</div>' +
        '</div>' +

        '<!-- Topper Elimination Trap -->' +
        '<div class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col gap-1 text-xs">' +
          '<span class="font-bold text-amber-700 dark:text-amber-400 uppercase text-[10px] tracking-wider flex items-center gap-1">' +
            '<span>⚡</span> Topper Elimination Trap' +
          '</span>' +
          '<p class="text-amber-900 dark:text-amber-200 leading-relaxed text-[11px]">' +
            escapeHtml(q.elimination_trap || 'Pay close attention to subtle swaps between constitutional provisions and subordinate legislation.') +
          '</p>' +
        '</div>' +

        '<!-- Forensic Explanation -->' +
        '<div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-col gap-1.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">' +
          '<span class="font-bold text-slate-900 dark:text-white text-xs">Official UPSC Forensic Breakdown:</span>' +
          '<p class="whitespace-pre-line">' + escapeHtml(q.explanation || 'Official UPSC key validated explanation.') + '</p>' +
          (q.standard_book_ref ? '<span class="text-[11px] text-amber-700 dark:text-amber-400 font-mono pt-1">📖 Standard Reference: ' + escapeHtml(q.standard_book_ref) + '</span>' : '') +
        '</div>' +

        (q.mains_linkage && q.mains_linkage.question ? 
          '<div class="p-3 rounded-xl bg-gradient-to-r from-amber-500/10 via-emerald-500/10 to-slate-950 border border-amber-500/30 flex items-center justify-between gap-3 flex-wrap">' +
            '<div class="flex flex-col gap-0.5">' +
              '<span class="text-[10px] font-bold text-amber-400 flex items-center gap-1"><span>✍️</span> GS Mains Linkage (' + escapeHtml(q.mains_linkage.paper || 'GS') + ')</span>' +
              '<p class="text-[11px] text-slate-300 italic line-clamp-1">"' + escapeHtml(q.mains_linkage.question) + '"</p>' +
            '</div>' +
            '<a href="/?paper=' + encodeURIComponent(q.mains_linkage.paper || 'GS1') + '&amp;question=' + encodeURIComponent(q.mains_linkage.question) + '" target="_blank" class="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[10px] transition shrink-0">' +
              'Evaluate Mains Copy →' +
            '</a>' +
          '</div>' : '') +

      '</div>'
    );
  }

  function renderVaultQuestionCard(q) {
    var letters = ['A', 'B', 'C', 'D'];
    var isExpanded = STATE.vaultExpandedQuestions.has(q.id);

    var diffBadgeColor = 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30';
    if ((q.difficulty || '').toLowerCase() === 'easy') diffBadgeColor = 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30';
    if ((q.difficulty || '').toLowerCase() === 'hard') diffBadgeColor = 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30';

    return (
      '<div class="light-card rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-md flex flex-col gap-4" id="vault-card-' + q.id + '">' +
        
        '<!-- Header Badges -->' +
        '<div class="flex items-center justify-between gap-2 flex-wrap border-b border-slate-200 dark:border-slate-800 pb-3">' +
          '<div class="flex items-center gap-2 flex-wrap">' +
            '<span class="px-2.5 py-0.5 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 text-xs font-mono font-bold">UPSC ' + q.year + '</span>' +
            '<span class="px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold">' + escapeHtml(q.subject || 'GS-1') + '</span>' +
            (q.sub_topic ? '<span class="px-2 py-0.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 text-[11px] font-mono">' + escapeHtml(q.sub_topic) + '</span>' : '') +
            '<span class="px-2 py-0.5 rounded-lg border text-[11px] font-bold font-mono ' + diffBadgeColor + '">' + escapeHtml(q.difficulty || 'Moderate') + '</span>' +
            (q._searchMatchType === 'topic' ? '<span class="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-[10px] font-bold">🎯 Core Topic</span>' : '') +
            (q._searchMatchType === 'stem' ? '<span class="px-2 py-0.5 rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/30 text-[10px] font-bold">📝 Question Match</span>' : '') +
            (q._searchMatchType === 'option' ? '<span class="px-2 py-0.5 rounded-lg bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30 text-[10px] font-bold">🔘 In Options</span>' : '') +
            (q._searchMatchType === 'explanation' ? '<span class="px-2 py-0.5 rounded-lg bg-slate-500/15 text-slate-600 dark:text-slate-400 border border-slate-500/30 text-[10px] font-bold">📖 In Explanation</span>' : '') +
          '</div>' +

          '<button type="button" class="vault-solve-one-btn px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs shadow-xs transition-all cursor-pointer flex items-center gap-1 shrink-0" data-qid="' + q.id + '">' +
            '<span>🎯 Solve in Focus Player</span>' +
          '</button>' +
        '</div>' +

        '<!-- Question Statement -->' +
        '<div class="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 leading-relaxed">' +
          '<p class="whitespace-pre-line">' + escapeHtml(q.question_text) + '</p>' +
        '</div>' +

        '<!-- Options List -->' +
        (Array.isArray(q.options) && q.options.length ? (
          '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">' +
            q.options.map(function (opt, oIdx) {
              var letter = letters[oIdx] || String.fromCharCode(65 + oIdx);
              var cleanOpt = String(opt || '').replace(/^\([a-dA-D]\)\s*/, '');
              var isOfficial = isExpanded && (oIdx === q.correct_index);
              var optCardClass = isOfficial
                ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-950 dark:text-emerald-200 font-semibold shadow-xs ring-1 ring-emerald-500/30'
                : 'light-inner-box bg-slate-50 dark:bg-slate-950/70 border-slate-200 dark:border-slate-800/80 text-slate-800 dark:text-slate-200';
              var badgeClass = isOfficial
                ? 'bg-emerald-500 text-slate-950 font-black'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold';
              return (
                '<div class="vault-opt-item p-3 rounded-xl border flex items-start gap-2.5 text-xs sm:text-[13px] leading-relaxed transition-all ' + optCardClass + '" data-oidx="' + oIdx + '">' +
                  '<span class="vault-opt-badge w-5 h-5 rounded-md font-mono text-[11px] flex items-center justify-center shrink-0 mt-0.5 ' + badgeClass + '">' + letter + '</span>' +
                  '<span class="flex-1">' + escapeHtml(cleanOpt) + '</span>' +
                  (isOfficial ? '<span class="vault-official-tag text-[10px] font-black uppercase text-emerald-600 dark:text-emerald-400 bg-emerald-500/20 px-1.5 py-0.5 rounded shrink-0">Official Key ✓</span>' : '') +
                '</div>'
              );
            }).join('') +
          '</div>'
        ) : '') +

        '<!-- Expand / Collapse Brainstorming Drawer -->' +
        '<div class="flex items-center justify-between pt-1">' +
          '<button type="button" class="vault-toggle-card-btn text-xs font-bold text-amber-600 dark:text-amber-500 hover:text-amber-700 dark:hover:text-amber-400 flex items-center gap-1.5 cursor-pointer" data-qid="' + q.id + '">' +
            '<span>' + (isExpanded ? '▲ Hide Forensic Key &amp; Traps' : '▼ 🧠 Brainstorm &amp; Decoded Answer Key') + '</span>' +
          '</button>' +
        '</div>' +

        '<div class="vault-card-drawer ' + (isExpanded ? '' : 'hidden') + '" id="vault-drawer-' + q.id + '">' +
          (isExpanded ? renderVaultDrawerContent(q) : '') +
        '</div>' +

      '</div>'
    );
  }

  function toggleSingleVaultCard(qId) {
    var card = document.getElementById('vault-card-' + qId);
    if (!card) return;

    var isExpanded = STATE.vaultExpandedQuestions.has(qId);
    var q = (STATE.pyqMap && STATE.pyqMap[qId]) || STATE.pyqs.find(function (item) { return item.id === qId; });
    if (!q) return;

    var toggleBtn = card.querySelector('.vault-toggle-card-btn');
    var drawer = document.getElementById('vault-drawer-' + qId);

    if (isExpanded) {
      STATE.vaultExpandedQuestions.delete(qId);
      if (drawer) drawer.classList.add('hidden');
      if (toggleBtn) {
        toggleBtn.innerHTML = '<span>▼ 🧠 Brainstorm &amp; Decoded Answer Key</span>';
      }
      card.querySelectorAll('.vault-opt-item').forEach(function (optEl) {
        optEl.className = 'vault-opt-item p-3 rounded-xl border flex items-start gap-2.5 text-xs sm:text-[13px] leading-relaxed transition-all light-inner-box bg-slate-50 dark:bg-slate-950/70 border-slate-200 dark:border-slate-800/80 text-slate-800 dark:text-slate-200';
        var badge = optEl.querySelector('.vault-opt-badge');
        if (badge) badge.className = 'vault-opt-badge w-5 h-5 rounded-md font-mono text-[11px] flex items-center justify-center shrink-0 mt-0.5 bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold';
        var tag = optEl.querySelector('.vault-official-tag');
        if (tag) tag.remove();
      });
    } else {
      STATE.vaultExpandedQuestions.add(qId);
      if (!drawer) {
        drawer = document.createElement('div');
        drawer.id = 'vault-drawer-' + qId;
        drawer.className = 'vault-card-drawer';
        card.appendChild(drawer);
      }
      drawer.innerHTML = renderVaultDrawerContent(q);
      drawer.classList.remove('hidden');

      if (toggleBtn) {
        toggleBtn.innerHTML = '<span>▲ Hide Forensic Key &amp; Traps</span>';
      }
      card.querySelectorAll('.vault-opt-item').forEach(function (optEl) {
        var oIdx = parseInt(optEl.getAttribute('data-oidx'), 10);
        if (oIdx === q.correct_index) {
          optEl.className = 'vault-opt-item p-3 rounded-xl border flex items-start gap-2.5 text-xs sm:text-[13px] leading-relaxed transition-all bg-emerald-500/10 border-emerald-500/50 text-emerald-950 dark:text-emerald-200 font-semibold shadow-xs ring-1 ring-emerald-500/30';
          var badge = optEl.querySelector('.vault-opt-badge');
          if (badge) badge.className = 'vault-opt-badge w-5 h-5 rounded-md font-mono text-[11px] flex items-center justify-center shrink-0 mt-0.5 bg-emerald-500 text-slate-950 font-black';
          if (!optEl.querySelector('.vault-official-tag')) {
            var tag = document.createElement('span');
            tag.className = 'vault-official-tag text-[10px] font-black uppercase text-emerald-600 dark:text-emerald-400 bg-emerald-500/20 px-1.5 py-0.5 rounded shrink-0';
            tag.textContent = 'Official Key ✓';
            optEl.appendChild(tag);
          }
        }
      });
    }
  }

  function loadMoreVaultQuestions() {
    var filtered = STATE.vaultCurrentFiltered || getFilteredVaultQuestions();
    if (!filtered || STATE.vaultDisplayedCount >= filtered.length) {
      var sentinel = document.getElementById('vaultLoadMoreSentinel');
      if (sentinel) sentinel.remove();
      return;
    }

    var start = STATE.vaultDisplayedCount;
    var nextBatch = filtered.slice(start, start + STATE.vaultPageSize);
    STATE.vaultDisplayedCount += nextBatch.length;

    var container = document.getElementById('vaultQuestionsContainer');
    var sentinel = document.getElementById('vaultLoadMoreSentinel');
    if (!container || nextBatch.length === 0) return;

    var htmlString = nextBatch.map(function (q) {
      return renderVaultQuestionCard(q);
    }).join('');

    if (sentinel) {
      sentinel.insertAdjacentHTML('beforebegin', htmlString);
    } else {
      container.insertAdjacentHTML('beforeend', htmlString);
    }

    var statusText = document.getElementById('vaultFeedStatusText');
    if (statusText) {
      statusText.textContent = 'Showing ' + Math.min(STATE.vaultDisplayedCount, filtered.length) + ' of ' + filtered.length + ' authentic UPSC Prelims Questions';
    }

    if (STATE.vaultDisplayedCount >= filtered.length) {
      if (sentinel) sentinel.remove();
      if (vaultObserver) {
        vaultObserver.disconnect();
        vaultObserver = null;
      }
    } else {
      var loadMoreBtn = document.getElementById('vaultLoadMoreBtn');
      if (loadMoreBtn) {
        var btnSpan = loadMoreBtn.querySelector('span');
        if (btnSpan) {
          btnSpan.textContent = 'Load More Questions (' + Math.min(STATE.vaultDisplayedCount, filtered.length) + ' of ' + filtered.length + ')';
        }
      }
    }
  }

  var vaultObserver = null;

  function setupVaultInfiniteScroll() {
    if (vaultObserver) {
      vaultObserver.disconnect();
      vaultObserver = null;
    }
    var sentinel = document.getElementById('vaultLoadMoreSentinel');
    if (!sentinel || typeof window.IntersectionObserver !== 'function') return;

    vaultObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          loadMoreVaultQuestions();
        }
      });
    }, { rootMargin: '400px' });

    vaultObserver.observe(sentinel);
  }

  function renderVaultQuestions(questions) {
    var container = document.getElementById('vaultQuestionsContainer');
    var statusText = document.getElementById('vaultFeedStatusText');
    if (!container) return;

    STATE.vaultCurrentFiltered = questions;

    if (vaultObserver) {
      vaultObserver.disconnect();
      vaultObserver = null;
    }

    if (!questions || questions.length === 0) {
      if (statusText) statusText.textContent = '0 Questions Found';
      container.innerHTML = (
        '<div class="p-8 text-center rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col items-center gap-2">' +
          '<span class="text-3xl">🔍</span>' +
          '<span class="text-sm font-bold text-slate-800 dark:text-white">No questions found matching your filter</span>' +
          '<span class="text-xs text-slate-500 dark:text-slate-400">Try adjusting your search query, subject, or year filter.</span>' +
        '</div>'
      );
      return;
    }

    var total = questions.length;
    var visibleCount = Math.min(STATE.vaultDisplayedCount || STATE.vaultPageSize, total);
    if (statusText) {
      statusText.textContent = 'Showing ' + visibleCount + ' of ' + total + ' authentic UPSC Prelims Questions';
    }

    var visibleQuestions = questions.slice(0, visibleCount);
    var cardsHtml = visibleQuestions.map(function (q) {
      return renderVaultQuestionCard(q);
    }).join('');

    var sentinelHtml = '';
    if (total > visibleCount) {
      sentinelHtml = (
        '<div id="vaultLoadMoreSentinel" class="pt-4 pb-8 flex flex-col items-center justify-center gap-2">' +
          '<button type="button" id="vaultLoadMoreBtn" class="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs shadow-md cursor-pointer transition-all flex items-center gap-2">' +
            '<span>Load More Questions (' + visibleCount + ' of ' + total + ')</span>' +
            '<span>↓</span>' +
          '</button>' +
          '<span class="text-[11px] text-slate-400">Scroll down or tap to reveal next batch</span>' +
        '</div>'
      );
    }

    container.innerHTML = cardsHtml + sentinelHtml;

    if (total > visibleCount) {
      setupVaultInfiniteScroll();
    }
  }

  // Launch single question in focus player
  window.startPracticeWithSingleQuestion = function (q) {
    if (!q) return;
    STATE.playerQuestions = [q];
    STATE.playerIndex = 0;
    STATE.isExamMode = false;
    STATE.isReviewMode = false;
    STATE.currentTest = null;
    switchViewMode('player');
  };

  // ==========================================================
  // MISTAKES NOTEBOOK & 10-MINUTE MICRO-CORRECTION GENERATOR
  // ==========================================================

  window.openMistakesModal = function () {
    switchViewMode('mistakes');
  };

  window.closeMistakesModal = function () {
    switchViewMode('dashboard');
  };

  window.openEVSimulator = function () {
    switchViewMode('cutoff_ev');
  };

  window.closeEVSimulator = function () {
    switchViewMode('dashboard');
  };

  // ==========================================================
  // RE-ENGINEERED MISTAKES NOTEBOOK & ACTIVE AUTOPSY ENGINE
  // ==========================================================

  // State defaults for Mistakes Notebook
  STATE.mistakesSubjectFilter = 'all';
  STATE.mistakesSort = 'recent';
  STATE.mistakesBlindMode = true; // Default to Active Recall (solutions hidden)
  STATE.mistakesSearchQuery = '';

  function getAllMistakeQuestions() {
    var list = [];
    var seen = new Set();
    if (STATE.mistakes && STATE.mistakes.forEach) {
      STATE.mistakes.forEach(function (id) {
        if (seen.has(id)) return;
        var q = (STATE.pyqMap && STATE.pyqMap[id])
          || (STATE.customMistakes && STATE.customMistakes[id])
          || (STATE.pyqs && STATE.pyqs.find(function (item) { return item.id === id; }))
          || (STATE.ca_pyqs && STATE.ca_pyqs.find(function (item) { return item.id === id; }))
          || (STATE.other_pyqs && STATE.other_pyqs.find(function (item) { return item.id === id; }))
          || (STATE.ai_mock_questions && STATE.ai_mock_questions.find(function (item) { return item.id === id; }));
        if (q) {
          list.push(q);
          seen.add(id);
        }
      });
    }
    return list;
  }

  function syncAndCleanMistakes() {
    if (!STATE.mistakes || STATE.mistakes.size === 0) return 0;
    var validIds = new Set();
    var resolvable = getAllMistakeQuestions();
    resolvable.forEach(function (q) {
      if (q && q.id) validIds.add(q.id);
    });
    if (STATE.mistakes.size !== validIds.size) {
      STATE.mistakes = validIds;
      persistState();
    }
    return validIds.size;
  }

  window.toggleMistakesBlindMode = function () {
    STATE.mistakesBlindMode = !STATE.mistakesBlindMode;
    var btn = document.getElementById('toggleBlindRecallBtn');
    var icon = document.getElementById('blindRecallIcon');
    var txt = document.getElementById('blindRecallText');
    var banner = document.getElementById('activeRecallInfoBanner');
    if (btn) {
      if (STATE.mistakesBlindMode) {
        btn.className = 'px-3.5 py-2.5 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold text-xs border border-amber-500/40 shadow-sm transition-all cursor-pointer flex items-center gap-1.5';
        if (icon) icon.textContent = '🙈';
        if (txt) txt.textContent = 'Hide Solutions (Active Recall)';
        if (banner) banner.classList.remove('hidden');
        showToast('Active Recall ON: Solutions hidden to test your memory.');
      } else {
        btn.className = 'px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs border border-slate-200 dark:border-slate-700 transition-all cursor-pointer flex items-center gap-1.5';
        if (icon) icon.textContent = '👁️';
        if (txt) txt.textContent = 'Show Solutions';
        if (banner) banner.classList.add('hidden');
        showToast('Active Recall OFF: Official solutions and explanations visible.');
      }
    }
    renderMistakesModal();
  };

  window.onMistakesSortChange = function (val) {
    STATE.mistakesSort = val || 'recent';
    renderMistakesModal();
  };

  window.filterMistakesBySubject = function (subj) {
    STATE.mistakesSubjectFilter = subj || 'all';
    renderMistakesModal();
  };

  window.filterMistakesByLeak = function (leak) {
    STATE.mistakesFilter = leak || 'all';
    renderMistakesModal();
  };

  window.clearMistakesSearch = function () {
    STATE.mistakesSearchQuery = '';
    var input = document.getElementById('mistakesSearchInput');
    if (input) input.value = '';
    var clearBtn = document.getElementById('clearMistakesSearchBtn');
    if (clearBtn) clearBtn.classList.add('hidden');
    renderMistakesModal();
  };

  window.setMistakeLeakTag = function (qId, tag) {
    if (!STATE.leakTags) STATE.leakTags = {};
    STATE.leakTags[qId] = tag;
    persistState();
    renderMistakesModal();
    var tagLabels = {
      concept: '🔴 Conceptual',
      silly: '🟡 Misread Question',
      elimination: '🔵 Over-Elimination',
      memory: '🟣 Factual Recall'
    };
    showToast('Updated category: ' + (tagLabels[tag] || 'Categorized'));
  };

  window.testMistakeOptionInline = function (qId, selectedIdx) {
    var question = (STATE.pyqMap && STATE.pyqMap[qId])
      || (STATE.customMistakes && STATE.customMistakes[qId])
      || (STATE.pyqs && STATE.pyqs.find(function (item) { return item.id === qId; }))
      || (STATE.ca_pyqs && STATE.ca_pyqs.find(function (item) { return item.id === qId; }))
      || (STATE.other_pyqs && STATE.other_pyqs.find(function (item) { return item.id === qId; }));
    if (!question) return;

    var isCorrect = (selectedIdx === question.correct_index);
    var feedbackEl = document.getElementById('inlineFeedback_' + qId);
    if (!feedbackEl) return;

    if (isCorrect) {
      feedbackEl.innerHTML = (
        '<div class="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-900 dark:text-emerald-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fade-in">' +
          '<div class="flex items-center gap-2">' +
            '<span class="text-lg">✅</span>' +
            '<span class="font-bold text-xs">Correct! You solved this question correctly.</span>' +
          '</div>' +
          '<button type="button" onclick="window.dismissMistakeGap(\'' + qId + '\')" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-sm cursor-pointer active:scale-95 transition">' +
            'Remove from Notebook' +
          '</button>' +
        '</div>'
      );
    } else {
      try {
        recordMistakeOutcome(question, false, selectedIdx, true);
        persistState();
      } catch (e) {}
      feedbackEl.innerHTML = (
        '<div class="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-800 dark:text-rose-300 flex items-center gap-2 animate-fade-in text-xs">' +
          '<span>❌</span>' +
          '<span>Option ' + ['A','B','C','D'][selectedIdx] + ' is incorrect. Review the explanation below and try again.</span>' +
        '</div>'
      );
    }
  };

  window.dismissMistakeGap = function (qId) {
    STATE.mistakes.delete(qId);
    if (STATE.customMistakes && STATE.customMistakes[qId]) {
      delete STATE.customMistakes[qId];
    }
    persistState();
    renderMistakesModal();
    updateDashboardActivity();
    showToast('Question removed from Mistakes Notebook.');
  };

  function recordMistakeOutcome(q, isCorrect, selectedIdx, isMistakeDrill) {
    if (!q || !q.id) return;
    if (!STATE.mistakeStats || typeof STATE.mistakeStats !== 'object') STATE.mistakeStats = {};
    const prevSt = STATE.mistakeStats[q.id] || {};
    if (isCorrect) {
      if (STATE.mistakes.has(q.id) || isMistakeDrill) {
        STATE.mistakes.delete(q.id);
        if (STATE.customMistakes && STATE.customMistakes[q.id]) {
          delete STATE.customMistakes[q.id];
        }
        STATE.mistakeStats[q.id] = Object.assign({}, prevSt, {
          correctedCount: (prevSt.correctedCount || 0) + 1,
          lastResult: 'corrected',
          correctedAt: Date.now(),
          lastAttemptedAt: Date.now()
        });
      }
    } else {
      STATE.mistakes.add(q.id);
      if (!STATE.pyqMap || !STATE.pyqMap[q.id]) {
        if (!STATE.customMistakes) STATE.customMistakes = {};
        STATE.customMistakes[q.id] = q;
      }
      STATE.mistakeStats[q.id] = Object.assign({}, prevSt, {
        repeatCount: (prevSt.repeatCount || 0) + 1,
        lastResult: 'wrong',
        lastWrongIndex: selectedIdx,
        lastAttemptedAt: Date.now()
      });
    }
  }

  window.revealMistakeAutopsy = function (qId) {
    var el = document.getElementById('autopsyBox_' + qId);
    var btn = document.getElementById('revealAutopsyBtn_' + qId);
    var testBar = document.getElementById('testYourselfBar_' + qId);
    if (el) el.classList.remove('hidden');
    if (btn) btn.classList.add('hidden');
    if (testBar) testBar.classList.add('hidden');
  };

  function renderMistakesModal() {
    var container = document.getElementById('modalMistakesContainer');
    var badge = document.getElementById('modalMistakesCountBadge');
    if (!container) return;

    var allMistakes = getAllMistakeQuestions();
    var totalGaps = allMistakes.length;

    // 1. Update Diagnostic Stats
    var penaltyMarks = (totalGaps * 0.66).toFixed(2);
    var recoverableSwing = (totalGaps * 2.66).toFixed(1);

    var statGaps = document.getElementById('statActiveGapsCount');
    if (statGaps) statGaps.textContent = totalGaps;

    var statDirect = document.getElementById('statDirectPenaltySubtext');
    if (statDirect) statDirect.textContent = '-' + penaltyMarks + ' Marks Penalty (-0.66/Q)';

    var statSwing = document.getElementById('statRecoverableSwingScore');
    if (statSwing) statSwing.textContent = '+' + recoverableSwing;

    var penaltyHeader = document.getElementById('mistakesLivePenaltyText');
    if (penaltyHeader) penaltyHeader.textContent = '-' + penaltyMarks + ' Marks Penalty';

    if (badge) badge.textContent = totalGaps + ' Question' + (totalGaps === 1 ? '' : 's') + ' Recorded';

    // Subject Breakdown
    var subjCounts = {};
    allMistakes.forEach(function (q) {
      var s = q.subject || 'Other Disciplines';
      subjCounts[s] = (subjCounts[s] || 0) + 1;
    });

    var topSubj = 'All Clear';
    var topSubjCount = 0;
    Object.keys(subjCounts).forEach(function (s) {
      if (subjCounts[s] > topSubjCount) {
        topSubjCount = subjCounts[s];
        topSubj = s;
      }
    });

    var statTopSubj = document.getElementById('statTopBleedSubjectName');
    if (statTopSubj) statTopSubj.textContent = topSubjCount > 0 ? topSubj : 'All Clear';

    var statTopSubjShare = document.getElementById('statTopBleedSubjectShare');
    if (statTopSubjShare) {
      statTopSubjShare.textContent = topSubjCount > 0
        ? (topSubjCount + ' Questions (' + Math.round((topSubjCount / totalGaps) * 100) + '% of total)')
        : '0 Questions Recorded';
    }

    // Mistake Cause Categorization
    var trapCounts = { concept: 0, silly: 0, elimination: 0, memory: 0, uncategorized: 0 };
    allMistakes.forEach(function (q) {
      var tag = STATE.leakTags ? STATE.leakTags[q.id] : null;
      if (tag && trapCounts[tag] !== undefined) trapCounts[tag]++;
      else trapCounts.uncategorized++;
    });

    var dominantTrap = 'Uncategorized';
    var dominantTrapMax = trapCounts.uncategorized;
    var trapNames = { concept: 'Conceptual', silly: 'Misread Question', elimination: 'Over-Elimination', memory: 'Factual Recall' };

    ['concept', 'silly', 'elimination', 'memory'].forEach(function (k) {
      if (trapCounts[k] > dominantTrapMax) {
        dominantTrapMax = trapCounts[k];
        dominantTrap = trapNames[k];
      }
    });

    var statTrapName = document.getElementById('statDominantTrapName');
    if (statTrapName) statTrapName.textContent = dominantTrap;

    var statTrapSubtext = document.getElementById('statDominantTrapSubtext');
    if (statTrapSubtext) {
      statTrapSubtext.textContent = dominantTrapMax > 0
        ? (dominantTrapMax + ' Questions categorized')
        : 'Tag errors on cards to track patterns';
    }

    // 2. Render Subject Pills
    var subjContainer = document.getElementById('mistakesSubjectPillsContainer');
    if (subjContainer) {
      var uniqueSubjs = ['all'].concat(Object.keys(subjCounts));
      var currentSubj = STATE.mistakesSubjectFilter || 'all';

      subjContainer.innerHTML = uniqueSubjs.map(function (s) {
        var count = (s === 'all') ? totalGaps : (subjCounts[s] || 0);
        var isActive = (s === currentSubj);
        var label = (s === 'all') ? 'All Subjects' : s;
        var btnClass = isActive
          ? 'px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs shadow-xs cursor-pointer'
          : 'px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:text-amber-500 border border-slate-200 dark:border-slate-800 font-medium text-xs cursor-pointer transition-colors';
        return '<button type="button" onclick="window.filterMistakesBySubject(\'' + escapeHtml(s) + '\')" class="' + btnClass + '">' +
          escapeHtml(label) + ' <span class="opacity-75 font-mono text-[10px]">(' + count + ')</span>' +
        '</button>';
      }).join('');
    }

    // 3. Render Mistake Reason Pills
    var leakContainer = document.getElementById('mistakesLeakFilterBar');
    if (leakContainer) {
      var leaks = [
        { id: 'all', label: 'All Reasons', count: totalGaps },
        { id: 'concept', label: '🔴 Conceptual', count: trapCounts.concept },
        { id: 'silly', label: '🟡 Misread Question', count: trapCounts.silly },
        { id: 'elimination', label: '🔵 Over-Elimination', count: trapCounts.elimination },
        { id: 'memory', label: '🟣 Factual Recall', count: trapCounts.memory }
      ];
      var currentLeak = STATE.mistakesFilter || 'all';

      leakContainer.innerHTML = leaks.map(function (item) {
        var isActive = (item.id === currentLeak);
        var btnClass = isActive
          ? 'px-3 py-1.5 rounded-xl bg-slate-900 text-amber-400 dark:bg-amber-500 dark:text-slate-950 font-bold text-xs shadow-xs cursor-pointer'
          : 'px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:text-amber-500 border border-slate-200 dark:border-slate-800 font-medium text-xs cursor-pointer transition-colors';
        return '<button type="button" onclick="window.filterMistakesByLeak(\'' + item.id + '\')" class="' + btnClass + '">' +
          item.label + ' <span class="opacity-75 font-mono text-[10px]">(' + item.count + ')</span>' +
        '</button>';
      }).join('');
    }

    // 4. Filter and Sort Questions
    var filtered = allMistakes.slice();

    if (STATE.mistakesSubjectFilter && STATE.mistakesSubjectFilter !== 'all') {
      filtered = filtered.filter(function (q) {
        return (q.subject || '') === STATE.mistakesSubjectFilter;
      });
    }

    if (STATE.mistakesFilter && STATE.mistakesFilter !== 'all') {
      filtered = filtered.filter(function (q) {
        return (STATE.leakTags && STATE.leakTags[q.id]) === STATE.mistakesFilter;
      });
    }

    if (STATE.mistakesSearchQuery) {
      var qry = STATE.mistakesSearchQuery.toLowerCase();
      filtered = filtered.filter(function (q) {
        return (q.question_text || '').toLowerCase().includes(qry) ||
               (q.subject || '').toLowerCase().includes(qry) ||
               (q.sub_topic || '').toLowerCase().includes(qry) ||
               (q.explanation || '').toLowerCase().includes(qry) ||
               (q.standard_book_ref || '').toLowerCase().includes(qry) ||
               (q.static_root || '').toLowerCase().includes(qry) ||
               (q.elimination_trap || '').toLowerCase().includes(qry);
      });
    }

    var sortMode = STATE.mistakesSort || 'recent';
    if (sortMode === 'oldest') {
      filtered.reverse();
    } else if (sortMode === 'subject') {
      filtered.sort(function (a, b) { return (a.subject || '').localeCompare(b.subject || ''); });
    } else if (sortMode === 'hardest') {
      var diffWeights = { hard: 3, medium: 2, easy: 1 };
      filtered.sort(function (a, b) {
        var wa = diffWeights[(a.difficulty || '').toLowerCase()] || 2;
        var wb = diffWeights[(b.difficulty || '').toLowerCase()] || 2;
        return wb - wa;
      });
    }

    var practiceCountBadge = document.getElementById('practiceFilteredCountBadge');
    if (practiceCountBadge) practiceCountBadge.textContent = filtered.length + ' Qs';

    // 5. Render Question Cards
    if (filtered.length === 0) {
      container.innerHTML = (
        '<div class="p-12 text-center rounded-3xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center gap-3 my-4">' +
          '<div class="w-16 h-16 rounded-3xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center text-3xl font-black shadow-sm">' +
            '✨' +
          '</div>' +
          '<h3 class="text-base font-bold text-slate-900 dark:text-white">No Mistakes Found</h3>' +
          '<p class="text-xs text-slate-500 dark:text-slate-400 max-w-md leading-relaxed">' +
            (allMistakes.length === 0
              ? 'You do not have any logged mistakes right now. Any questions you answer incorrectly during practice or mocks will automatically be recorded here for revision.'
              : 'No questions match your current filter selection. Try selecting "All Subjects" or clearing your search query.') +
          '</p>' +
          (allMistakes.length > 0 ? (
            '<button type="button" onclick="window.filterMistakesBySubject(\x27all\x27); window.filterMistakesByLeak(\x27all\x27); window.clearMistakesSearch();" class="mt-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition cursor-pointer">' +
              'Reset All Filters' +
            '</button>'
          ) : '') +
        '</div>'
      );
      return;
    }

    var letters = ['A', 'B', 'C', 'D'];

    container.innerHTML = filtered.map(function (q, idx) {
      var userAns = STATE.answers[q.id];
      var userPickText = (userAns && userAns.selectedIndex !== undefined && q.options)
        ? ('Option (' + letters[userAns.selectedIndex] + '): ' + q.options[userAns.selectedIndex])
        : 'Incorrect Attempt';
      var correctText = (q.options && q.correct_index !== undefined)
        ? ('Option (' + letters[q.correct_index] + '): ' + q.options[q.correct_index])
        : 'Official Key';

      var currentTag = (STATE.leakTags && STATE.leakTags[q.id]) || null;
      var tagBadge = currentTag === 'concept' ? '<span class="px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 text-[10px] font-bold">🔴 Conceptual</span>' :
                     currentTag === 'silly' ? '<span class="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 text-[10px] font-bold">🟡 Misread Question</span>' :
                     currentTag === 'elimination' ? '<span class="px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-700 dark:text-blue-400 border border-blue-500/30 text-[10px] font-bold">🔵 Over-Elimination</span>' :
                     currentTag === 'memory' ? '<span class="px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-700 dark:text-purple-400 border border-purple-500/30 text-[10px] font-bold">🟣 Factual Recall</span>' :
                     '<span class="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-[10px] font-medium border border-slate-200 dark:border-slate-700">Uncategorized</span>';

      var firstLine = (q.explanation || '').split('\n')[0] || '';
      var coreConcept = q.static_root || firstLine || q.explanation;
      var trapAntidote = q.elimination_trap || (q.option_analysis ? JSON.stringify(q.option_analysis) : 'Eliminate extreme qualifiers and carefully verify statutory provisions.');

      var isBlind = STATE.mistakesBlindMode;

      return (
        '<div class="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:border-amber-500/40 transition-all flex flex-col gap-4 group">' +
          
          '<!-- Card Top Header -->' +
          '<div class="flex items-start justify-between gap-3 flex-wrap border-b border-slate-100 dark:border-slate-800 pb-3">' +
            '<div class="flex items-center gap-2 flex-wrap">' +
              '<span class="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 border border-slate-200 dark:border-slate-700">' +
                '<span>' + (q.subject && q.subject.includes('Polity') ? '🏛️' : (q.subject && q.subject.includes('Economy') ? '📈' : (q.subject && q.subject.includes('Environment') ? '🌿' : (q.subject && q.subject.includes('History') ? '📜' : (q.subject && q.subject.includes('Geo') ? '🌍' : '🔬'))))) + '</span>' +
                '<span>' + escapeHtml(q.subject || 'GS-1') + (q.year ? ' (' + q.year + ')' : '') + '</span>' +
              '</span>' +
              (q.sub_topic ? '<span class="px-2 py-0.5 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400 text-[11px] font-semibold border border-amber-500/20">' + escapeHtml(q.sub_topic) + '</span>' : '') +
              (q.standard_book_ref ? '<span class="text-[11px] text-slate-500 dark:text-slate-400 font-mono hidden md:inline">📖 ' + escapeHtml(q.standard_book_ref.split(';')[0]) + '</span>' : '') +
            '</div>' +

            '<div class="flex items-center gap-2">' +
              ((STATE.mistakeStats && STATE.mistakeStats[q.id] && STATE.mistakeStats[q.id].repeatCount > 1)
                ? '<span class="px-2 py-0.5 rounded-md bg-rose-500 text-white font-mono font-black text-[10px] shadow-xs">🔁 Repeated ' + STATE.mistakeStats[q.id].repeatCount + 'x</span>'
                : '') +
              tagBadge +
              '<span class="px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 font-mono font-bold text-[10px] border border-rose-500/20">-0.66 Neg.</span>' +
              '<button type="button" onclick="window.dismissMistakeGap(\'' + q.id + '\')" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition cursor-pointer" title="Remove question from notebook">' +
                '✕' +
              '</button>' +
            '</div>' +
          '</div>' +

          '<!-- Question Text -->' +
          '<div class="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 leading-relaxed">' +
            escapeHtml((STATE.language === 'hi' && q.question_text_hi) ? q.question_text_hi : q.question_text) +
          '</div>' +

          (Array.isArray(q.options) && q.options.length > 0 ? (
            '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">' +
              ((STATE.language === 'hi' && Array.isArray(q.options_hi) && q.options_hi.length === q.options.length) ? q.options_hi : q.options).map(function (optText, optIdx) {
                return (
                  '<button type="button" onclick="window.testMistakeOptionInline(\'' + q.id + '\', ' + optIdx + ')" class="text-left px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-950/60 hover:border-amber-500/60 hover:bg-amber-500/5 text-xs text-slate-800 dark:text-slate-200 flex items-start gap-2 transition cursor-pointer">' +
                    '<span class="font-mono font-bold text-amber-600 dark:text-amber-400 shrink-0">(' + letters[optIdx] + ')</span>' +
                    '<span class="leading-snug">' + escapeHtml(optText) + '</span>' +
                  '</button>'
                );
              }).join('') +
            '</div>'
          ) : '') +

          '<!-- Inline Feedback -->' +
          '<div id="inlineFeedback_' + q.id + '"></div>' +

          '<!-- Active Recall Mode Solution Mask -->' +
          (isBlind ? (
            '<div class="p-3.5 rounded-2xl bg-amber-500/5 border border-amber-500/20 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">' +
              '<div class="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-medium">' +
                '<span>🙈</span>' +
                '<span>Active Recall Active: Test yourself using the buttons below, or reveal the solution.</span>' +
              '</div>' +
              '<button type="button" id="revealAutopsyBtn_' + q.id + '" onclick="window.revealMistakeAutopsy(\'' + q.id + '\')" class="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-xs cursor-pointer transition">' +
                '👁️ Reveal Solution' +
              '</button>' +
            '</div>'
          ) : '') +

          '<div id="autopsyBox_' + q.id + '" class="' + (isBlind ? 'hidden ' : '') + 'flex flex-col gap-3.5">' +
            
            '<!-- Split: Your Attempt vs Correct Answer -->' +
            '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">' +
              '<div class="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 flex flex-col gap-1">' +
                '<span class="text-[10px] font-mono font-bold uppercase text-rose-600 dark:text-rose-400 flex items-center gap-1">' +
                  '<span>❌</span> Your Previous Answer:' +
                '</span>' +
                '<span class="font-medium text-slate-800 dark:text-slate-200 text-[11px] leading-relaxed">' + escapeHtml(userPickText) + '</span>' +
              '</div>' +

              '<div class="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 flex flex-col gap-1">' +
                '<span class="text-[10px] font-mono font-bold uppercase text-emerald-600 dark:text-emerald-400 flex items-center gap-1">' +
                  '<span>✅</span> Correct Answer:' +
                '</span>' +
                '<span class="font-medium text-slate-800 dark:text-slate-200 text-[11px] leading-relaxed">' + escapeHtml(correctText) + '</span>' +
              '</div>' +
            '</div>' +

            '<!-- Detailed Explanation & Conceptual Rule -->' +
            '<div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 flex flex-col gap-2.5 text-xs">' +
              '<div class="flex items-center justify-between text-slate-700 dark:text-slate-300 font-bold text-[11px] border-b border-slate-200 dark:border-slate-800 pb-2">' +
                '<span class="flex items-center gap-1.5">' +
                  '<span>💡</span> Explanation &amp; Core Concept' +
                '</span>' +
              '</div>' +
              
              '<div class="text-slate-800 dark:text-slate-200 text-[11px] leading-relaxed">' +
                '<strong>Core Concept:</strong> ' + escapeHtml(coreConcept) +
              '</div>' +

              '<div class="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-950 dark:text-amber-200 text-[11px] leading-relaxed">' +
                '<strong>Distractor &amp; Trap Analysis:</strong> ' + escapeHtml(trapAntidote) +
              '</div>' +

              (q.standard_book_ref ? '<div class="text-[10px] text-slate-500 dark:text-slate-400 font-mono">📖 <strong>Reference Source:</strong> ' + escapeHtml(q.standard_book_ref) + '</div>' : '') +
            '</div>' +

          '</div>' +

          '<!-- Card Footer: Re-Attempt & Categorize -->' +
          '<div class="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">' +
            
            '<!-- Inline Test Options (Active Recall — ONLY visible when solutions are hidden) -->' +
            '<div id="testYourselfBar_' + q.id + '" class="' + (isBlind ? '' : 'hidden ') + 'flex items-center gap-1.5 flex-wrap">' +
              '<span class="text-[10px] font-bold text-slate-400 uppercase mr-1">Test Yourself:</span>' +
              letters.map(function (ltr, ltrIdx) {
                return '<button type="button" onclick="window.testMistakeOptionInline(\'' + q.id + '\', ' + ltrIdx + ')" class="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-700 dark:text-slate-300 font-bold text-xs transition cursor-pointer flex items-center justify-center border border-slate-200 dark:border-slate-700 active:scale-90" title="Click to test option ' + ltr + '">' +
                  ltr +
                '</button>';
              }).join('') +
            '</div>' +

            '<!-- Tag Mistake Reason -->' +
            '<div class="flex items-center gap-1 flex-wrap">' +
              '<span class="text-[10px] text-slate-400 mr-1">Reason:</span>' +
              '<button type="button" onclick="window.setMistakeLeakTag(\'' + q.id + '\', \'concept\')" class="px-2 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer ' + (currentTag === 'concept' ? 'bg-rose-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20') + '">🔴 Concept</button>' +
              '<button type="button" onclick="window.setMistakeLeakTag(\'' + q.id + '\', \'silly\')" class="px-2 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer ' + (currentTag === 'silly' ? 'bg-amber-500 text-slate-950' : 'bg-slate-100 dark:bg-slate-800 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20') + '">🟡 Misread</button>' +
              '<button type="button" onclick="window.setMistakeLeakTag(\'' + q.id + '\', \'elimination\')" class="px-2 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer ' + (currentTag === 'elimination' ? 'bg-blue-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-blue-400 hover:bg-blue-500/20') + '">🔵 Over-Elim</button>' +
              '<button type="button" onclick="window.setMistakeLeakTag(\'' + q.id + '\', \'memory\')" class="px-2 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer ' + (currentTag === 'memory' ? 'bg-purple-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-purple-600 dark:text-purple-400 hover:bg-purple-500/20') + '">🟣 Recall</button>' +
            '</div>' +

          '</div>' +

        '</div>'
      );
    }).join('');

  }

  // 1-Click Mistakes Flash-Sheet Generator & Print
  function generateAndPrintFlashSheet() {
    var mistakeQuestions = getAllMistakeQuestions();
    if (STATE.mistakesSubjectFilter && STATE.mistakesSubjectFilter !== 'all') {
      mistakeQuestions = mistakeQuestions.filter(function (q) { return (q.subject || '') === STATE.mistakesSubjectFilter; });
    }
    if (STATE.mistakesFilter && STATE.mistakesFilter !== 'all') {
      mistakeQuestions = mistakeQuestions.filter(function (q) { return (STATE.leakTags && STATE.leakTags[q.id]) === STATE.mistakesFilter; });
    }

    if (mistakeQuestions.length === 0) {
      showToast('No mistakes logged to export! Great job maintaining accuracy.');
      return;
    }

    var printContainer = document.getElementById('printFlashSheetContainer');
    if (!printContainer) return;

    var letters = ['A', 'B', 'C', 'D'];
    var dateStr = new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });

    printContainer.innerHTML = (
      '<div style="padding: 24px; font-family: ui-sans-serif, system-ui, sans-serif; color: #0f172a; max-width: 800px; margin: 0 auto;">' +
        '<div style="border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 20px;">' +
          '<h1 style="font-size: 20px; font-weight: 900; margin: 0; color: #0f172a;">CookedMains UPSC Prelims 10-Minute Micro-Correction Flash-Sheet</h1>' +
          '<div style="display: flex; justify-content: space-between; font-size: 11px; color: #475569; margin-top: 6px;">' +
            '<span>Target: Active Recall &amp; 100% Mark Leak Recovery</span>' +
            '<span>Generated: ' + dateStr + ' · ' + mistakeQuestions.length + ' High-Yield Gaps</span>' +
          '</div>' +
        '</div>' +

        '<div style="display: flex; flex-direction: column; gap: 16px;">' +
          mistakeQuestions.map(function (q, idx) {
            var correctOpt = (q.options && q.correct_index !== undefined)
              ? ('Option (' + letters[q.correct_index] + '): ' + q.options[q.correct_index])
              : 'Official Key';
            var firstLine = (q.explanation || '').split('\n')[0] || '';

            return (
              '<div style="border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; page-break-inside: avoid;">' +
                '<div style="display: flex; justify-content: space-between; font-size: 10px; font-weight: bold; color: #64748b; margin-bottom: 6px;">' +
                  '<span>GAP #' + (idx + 1) + ' · ' + escapeHtml(q.subject || 'GS') + ' (' + q.year + ')' + (q.sub_topic ? ' · ' + escapeHtml(q.sub_topic) : '') + '</span>' +
                  '<span style="color: #b91c1c;">Mark Penalty: -0.66</span>' +
                '</div>' +
                '<p style="font-size: 12px; font-weight: 600; margin: 0 0 8px 0; line-height: 1.4;">' + escapeHtml(q.question_text) + '</p>' +
                '<div style="background: #f1f5f9; padding: 8px; border-radius: 6px; font-size: 11px; margin-bottom: 6px;">' +
                  '<strong>Official UPSC Answer Key:</strong> ' + escapeHtml(correctOpt) +
                '</div>' +
                '<div style="background: #fffbeb; border-left: 3px solid #f59e0b; padding: 8px; font-size: 11px;">' +
                  '<strong>⚡ Micro-Correction Active Recall Fact:</strong> ' + escapeHtml(firstLine || q.explanation) +
                  (q.standard_book_ref ? '<br><span style="color: #b45309; font-size: 10px;">📖 Reference: ' + escapeHtml(q.standard_book_ref) + '</span>' : '') +
                '</div>' +
              '</div>'
            );
          }).join('') +
        '</div>' +

        '<div style="margin-top: 24px; padding-top: 12px; border-top: 1px solid #cbd5e1; font-size: 10px; color: #94a3b8; text-align: center;">' +
          'CookedMains Radar · UPSC CSE Prelims &amp; Mains Integrated Forensic Engine' +
        '</div>' +
      '</div>'
    );

    window.print();
  }

  /* ====================================================
     CADET AUTHENTICATION & FREEMIUM ACCESS GATE (Model A)
     Unified with CookedMains Mains Copy Evaluation System
     ==================================================== */
  function initAuthSession() {
    try {
      const sessionUser = sessionStorage.getItem("mainsmentor_user") || localStorage.getItem("mainsmentor_user");
      if (sessionUser) {
        STATE.user = JSON.parse(sessionUser);
      } else {
        STATE.user = null;
      }
    } catch (e) {
      STATE.user = null;
    }
    updateAuthUI();
  }

  function updateAuthUI() {
    const avatarEl = document.getElementById('sidebarUserAvatar');
    const onlineIndicator = document.getElementById('sidebarOnlineIndicator');
    const nameEl = document.getElementById('sidebarUserName');
    const subtextEl = document.getElementById('sidebarUserSubtext');
    const actionBtn = document.getElementById('sidebarAuthActionBtn');
    const headerAuth = document.getElementById('headerAuthContainer');

    updateLangUI();

    if (STATE.user && STATE.user.email) {
      syncFromCloudIfLoggedIn();
      const displayName = STATE.user.name || STATE.user.email.split('@')[0];
      const initial = (displayName.charAt(0) || 'A').toUpperCase();

      if (avatarEl) {
        avatarEl.textContent = initial;
        avatarEl.className = 'w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 text-white flex items-center justify-center font-bold text-sm font-mono shadow-xs ring-2 ring-emerald-500/20';
      }
      if (onlineIndicator) {
        onlineIndicator.className = 'absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900';
      }
      if (nameEl) {
        nameEl.textContent = displayName;
        nameEl.title = STATE.user.email;
      }
      if (subtextEl) {
        subtextEl.textContent = 'Mains Cadet • Active';
        subtextEl.className = 'text-[10px] text-emerald-600 dark:text-emerald-400 font-mono font-medium truncate mt-0.5';
      }
      if (actionBtn) {
        actionBtn.textContent = 'Sign Out';
        actionBtn.className = 'shrink-0 px-2.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 font-bold text-[11px] border border-rose-500/20 hover:border-rose-500/40 cursor-pointer transition-all active:scale-95';
      }

      if (headerAuth) {
        headerAuth.innerHTML = `
          <div class="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs shadow-xs">
            <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span class="font-bold text-slate-800 dark:text-white text-[11px]">${escapeHtml(displayName)}</span>
          </div>
          <button onclick="window.signOutUser()" class="text-[11px] text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 font-bold px-2.5 py-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-500/10 transition cursor-pointer">
            Sign Out
          </button>
        `;
      }
    } else {
      const answeredCount = Object.keys(STATE.answers || {}).length;
      const remainingTrial = Math.max(0, 5 - answeredCount);

      if (avatarEl) {
        avatarEl.textContent = '?';
        avatarEl.className = 'w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 to-amber-400 text-slate-950 flex items-center justify-center font-bold text-sm font-mono shadow-xs';
      }
      if (onlineIndicator) {
        onlineIndicator.className = 'absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-500 ring-2 ring-white dark:ring-slate-900';
      }
      if (nameEl) {
        nameEl.textContent = 'Guest Aspirant';
      }
      if (subtextEl) {
        subtextEl.textContent = remainingTrial > 0 ? `${remainingTrial} Free Trials` : 'Trial Limit Reached';
        subtextEl.className = remainingTrial > 0 ? 'text-[10px] text-amber-600 dark:text-amber-400 font-mono font-medium truncate mt-0.5' : 'text-[10px] text-rose-600 dark:text-rose-400 font-mono font-bold truncate mt-0.5';
      }
      if (actionBtn) {
        actionBtn.textContent = 'Sign In';
        actionBtn.className = 'shrink-0 px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] shadow-xs cursor-pointer transition-all active:scale-95';
      }

      if (headerAuth) {
        headerAuth.innerHTML = `
          <button onclick="window.openAuthModal('Sign in to save your Prelims practice history & sync with Mains copy evaluation')" class="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-400 border border-amber-500/30 transition-all cursor-pointer">
            <span>🔑</span>
            <span>Sign In</span>
          </button>
        `;
      }
    }
  }

  function signOutUser() {
    sessionStorage.removeItem("mainsmentor_user");
    localStorage.removeItem("mainsmentor_user");
    _prelimsCloudSyncedEmail = null;
    STATE.user = null;
    resetAndReloadScopedState();
    updateAuthUI();
    showToast("Signed out successfully");
  }

  function openAuthModal(intentMessage) {
    closeFreemiumGateModal();
    const modal = document.getElementById('authModal');
    const intentEl = document.getElementById('authIntentAlertText');
    if (!modal) return;
    if (intentMessage && intentEl) {
      intentEl.textContent = intentMessage;
    }
    modal.classList.remove('hidden');
  }

  function closeAuthModal() {
    const modal = document.getElementById('authModal');
    if (modal) modal.classList.add('hidden');
  }

  function setAuthFormMode(mode) {
    const modeInput = document.getElementById('authModeInput');
    const nameWrap = document.getElementById('authNameFieldWrap');
    const title = document.getElementById('authModalTitle');
    const submitText = document.getElementById('authSubmitBtnText');
    const tabLogin = document.getElementById('authTabLoginBtn');
    const tabRegister = document.getElementById('authTabRegisterBtn');
    const errBox = document.getElementById('authFormError');

    if (errBox) errBox.classList.add('hidden');
    if (modeInput) modeInput.value = mode;

    if (mode === 'register') {
      if (nameWrap) nameWrap.classList.remove('hidden');
      if (title) title.textContent = 'Create Free Account';
      if (submitText) submitText.textContent = 'Create Account →';
      if (tabLogin) tabLogin.className = 'py-1.5 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition cursor-pointer';
      if (tabRegister) tabRegister.className = 'py-1.5 rounded-lg text-xs font-extrabold bg-amber-500 text-slate-950 shadow transition cursor-pointer';
    } else {
      if (nameWrap) nameWrap.classList.add('hidden');
      if (title) title.textContent = 'Sign In to CookedMains';
      if (submitText) submitText.textContent = 'Sign In →';
      if (tabLogin) tabLogin.className = 'py-1.5 rounded-lg text-xs font-extrabold bg-amber-500 text-slate-950 shadow transition cursor-pointer';
      if (tabRegister) tabRegister.className = 'py-1.5 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition cursor-pointer';
    }
  }

  const DEFAULT_GOOGLE_CLIENT_ID = "610996841285-045j5s501e74o7k2088p7lruaap9cca1.apps.googleusercontent.com";
  let authOAuthConfig = {
    google_client_id: DEFAULT_GOOGLE_CLIENT_ID,
    supabase_google_enabled: false,
    supabase_oauth_url: ""
  };

  fetch("/api/auth/config")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (cfg) {
      if (cfg && cfg.google_client_id) {
        authOAuthConfig = cfg;
      }
    })
    .catch(function () {});

  function getOrCreateDeviceId() {
    let devId = localStorage.getItem("cookedmains_device_id");
    if (!devId || devId.length < 12) {
      devId = "dev_" + Date.now().toString(36) + "_" + Math.random().toString(36).substring(2, 12);
      localStorage.setItem("cookedmains_device_id", devId);
    }
    return devId;
  }

  function ensureGoogleGsiLoaded() {
    return new Promise(function (resolve, reject) {
      if (window.google && window.google.accounts && window.google.accounts.oauth2) {
        return resolve(window.google);
      }
      const existingScript = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
      if (!existingScript) {
        const s = document.createElement("script");
        s.src = "https://accounts.google.com/gsi/client";
        s.async = true;
        document.head.appendChild(s);
      }
      let attempts = 0;
      const timer = setInterval(function () {
        attempts++;
        if (window.google && window.google.accounts && window.google.accounts.oauth2) {
          clearInterval(timer);
          resolve(window.google);
        } else if (attempts > 40) {
          clearInterval(timer);
          reject(new Error("Google Sign-In script took too long to load. Please check your internet connection."));
        }
      }, 100);
    });
  }

  async function completeVerifiedGoogleLogin(payload) {
    const errBox = document.getElementById('authFormError');
    const errText = document.getElementById('authFormErrorText');
    if (errBox) errBox.classList.add('hidden');

    try {
      const res = await fetch("/api/auth/google/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.assign({}, payload, { device_id: getOrCreateDeviceId() }))
      });
      if (res.ok) {
        const user = await res.json();
        STATE.user = user;
        sessionStorage.setItem("mainsmentor_user", JSON.stringify(user));
        localStorage.setItem("mainsmentor_user", JSON.stringify(user));
        if (user.email) localStorage.setItem("cookedmains_bound_email", user.email);
        if (user.name) localStorage.setItem("cookedmains_bound_name", user.name);
        resetAndReloadScopedState();
        updateAuthUI();
        closeAuthModal();
        closeFreemiumGateModal();
        showToast("✓ Signed in with Google as " + (user.name || user.email) + "!");
      } else {
        const err = await res.json();
        if (errBox && errText) {
          errBox.classList.remove('hidden');
          errText.textContent = err.detail || err.error || "Google sign-in failed.";
        }
      }
    } catch (e) {
      if (errBox && errText) {
        errBox.classList.remove('hidden');
        errText.textContent = "Google verification error: " + e.message;
      }
    }
  }

  // Check if returning from Supabase Google OAuth redirect (#access_token=...)
  if (window.location.hash && window.location.hash.includes("access_token=")) {
    const hashParams = new URLSearchParams(window.location.hash.substring(1));
    const supaAccessToken = hashParams.get("access_token");
    if (supaAccessToken) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      completeVerifiedGoogleLogin({ supabase_access_token: supaAccessToken });
    }
  }

  function handleGoogleSignInClick() {
    const errBox = document.getElementById('authFormError');
    const errText = document.getElementById('authFormErrorText');
    if (errBox) errBox.classList.add('hidden');

    ensureGoogleGsiLoaded().then(function () {
      const clientId = authOAuthConfig.google_client_id || DEFAULT_GOOGLE_CLIENT_ID;
      const tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: "openid email profile",
        prompt: "select_account",
        callback: function (tokenResponse) {
          if (tokenResponse && tokenResponse.access_token) {
            completeVerifiedGoogleLogin({ access_token: tokenResponse.access_token });
          } else if (tokenResponse && tokenResponse.error) {
            if (errBox && errText) {
              errBox.classList.remove('hidden');
              errText.textContent = "Google login cancelled or failed: " + tokenResponse.error;
            }
          }
        }
      });
      tokenClient.requestAccessToken({ prompt: "select_account" });
    }).catch(function (err) {
      if (authOAuthConfig.supabase_google_enabled && authOAuthConfig.supabase_oauth_url) {
        window.location.href = authOAuthConfig.supabase_oauth_url;
        return;
      }
      if (errBox && errText) {
        errBox.classList.remove('hidden');
        errText.textContent = err.message || "Unable to open Google Sign-In popup.";
      }
    });
  }

  async function handlePrelimsAuthSubmit(e) {
    if (e) e.preventDefault();
    const mode = document.getElementById('authModeInput')?.value || 'login';
    const email = (document.getElementById('authEmailInput')?.value || '').trim();
    const password = document.getElementById('authPasswordInput')?.value || '';
    const name = (document.getElementById('authNameInput')?.value || '').trim();
    const errBox = document.getElementById('authFormError');
    const errText = document.getElementById('authFormErrorText');
    const submitBtn = document.getElementById('authSubmitBtn');
    const submitText = document.getElementById('authSubmitBtnText');

    if (!email || !password) {
      if (errBox && errText) {
        errBox.classList.remove('hidden');
        errText.textContent = 'Please enter both email and password.';
      }
      return;
    }

    if (mode === 'register' && !name) {
      if (errBox && errText) {
        errBox.classList.remove('hidden');
        errText.textContent = 'Please enter your full name.';
      }
      return;
    }

    if (errBox) errBox.classList.add('hidden');
    if (submitBtn) submitBtn.disabled = true;
    if (submitText) submitText.textContent = 'Authenticating...';

    try {
      const res = await fetch('/api/user/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, name, mode })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || data.error || 'Authentication failed');
      }

      const user = data.user || { email, name: name || email.split('@')[0] };
      sessionStorage.setItem("mainsmentor_user", JSON.stringify(user));
      localStorage.setItem("mainsmentor_user", JSON.stringify(user));
      localStorage.setItem("cookedmains_bound_email", user.email);
      if (user.name) localStorage.setItem("cookedmains_bound_name", user.name);
      STATE.user = user;

      closeAuthModal();
      closeFreemiumGateModal();
      resetAndReloadScopedState();
      updateAuthUI();
      showToast(`Welcome ${user.name || user.email}! Unlocked all 1,600 PYQs.`);
    } catch (err) {
      if (errBox && errText) {
        errBox.classList.remove('hidden');
        errText.textContent = err.message;
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
      if (submitText) submitText.textContent = mode === 'register' ? 'Create Account →' : 'Sign In →';
    }
  }

  function openFreemiumGateModal(reason) {
    const modal = document.getElementById('freemiumGateModal');
    const desc = document.getElementById('freemiumGateDescription');
    const title = document.getElementById('freemiumGateTitle');
    if (!modal) return;

    if (reason === 'solve') {
      if (title) title.textContent = 'Trial Limit Reached (5 Free Questions)';
      if (desc) desc.innerHTML = 'You have practiced your 5 free preview questions! Sign in to save your <strong class="text-amber-400">Mistake Notebook</strong>, connect with your <strong class="text-emerald-400">Mains Evaluation</strong> account, and unlock all 1,600+ authentic PYQs.';
    } else if (reason === 'mistakes') {
      if (title) title.textContent = 'Personal Mistake Notebook';
      if (desc) desc.innerHTML = 'Your Mistake Notebook automatically tracks traps you fell for and weak syllabus areas. <strong class="text-amber-400">Sign in for free</strong> to save and review your mistakes across all devices.';
    } else if (reason === 'mock') {
      if (title) title.textContent = 'Full Timed Mock Simulator';
      if (desc) desc.innerHTML = 'Adaptive Mock Tests generate forensic exam-hall scorecards and negative mark analysis. <strong class="text-amber-400">Sign in for free</strong> to access unlimited mock test generation.';
    } else {
      if (title) title.textContent = 'Unlock All 1,600+ Authentic PYQs';
      if (desc) desc.innerHTML = 'Sign in or create a free account to unlock all 16 years (2011–2026), full explanations, and cross-sync with your Mains copy evaluations.';
    }
    modal.classList.remove('hidden');
  }

  function closeFreemiumGateModal() {
    const modal = document.getElementById('freemiumGateModal');
    if (modal) modal.classList.add('hidden');
  }

  function onSidebarUserClick() {
    if (STATE.user) {
      showToast(`Logged in as ${STATE.user.name || STATE.user.email}`);
    } else {
      openAuthModal('Sign in to sync your Prelims practice with your Mains evaluation account.');
    }
  }

  function onSidebarAuthBtnClick() {
    if (STATE.user) {
      signOutUser();
    } else {
      openAuthModal('Sign in to sync your Prelims practice with your Mains evaluation account.');
    }
  }

  function renderPlayerMainsLinkage(q) {
    let box = document.getElementById('playerMainsLinkageBox');
    if (!box) {
      const parent = document.getElementById('playerExplanationBox');
      if (parent) {
        box = document.createElement('div');
        box.id = 'playerMainsLinkageBox';
        parent.appendChild(box);
      }
    }
    if (!box) return;
    if (!q.mains_linkage || !q.mains_linkage.question) {
      box.innerHTML = '';
      box.classList.add('hidden');
      return;
    }
    box.classList.remove('hidden');
    box.className = 'mt-3 p-3 rounded-2xl bg-gradient-to-r from-amber-500/10 via-emerald-500/10 to-slate-900 border border-amber-500/30 flex items-center justify-between gap-3 flex-wrap';
    box.innerHTML = `
      <div class="flex flex-col gap-0.5 flex-1 min-w-[200px]">
        <div class="flex items-center gap-1.5 text-[11px] font-bold text-amber-400">
          <span>✍️ Related Mains Question</span>
          <span class="px-1.5 py-0.5 rounded bg-amber-500/20 text-[10px] font-mono text-amber-300">${escapeHtml(q.mains_linkage.paper || 'GS')}</span>
        </div>
        <p class="text-xs text-slate-300 italic line-clamp-2">"${escapeHtml(q.mains_linkage.question)}"</p>
      </div>
      <a href="/?paper=${encodeURIComponent(q.mains_linkage.paper || 'GS1')}&question=${encodeURIComponent(q.mains_linkage.question)}" target="_blank" class="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition shadow-md shrink-0 flex items-center gap-1.5">
        <span>Evaluate Mains Copy →</span>
      </a>
    `;
  }

  // Expose global handlers to window
  window.openAuthModal = openAuthModal;
  window.closeAuthModal = closeAuthModal;
  window.setAuthFormMode = setAuthFormMode;
  window.handlePrelimsAuthSubmit = handlePrelimsAuthSubmit;
  window.handleGoogleSignInClick = handleGoogleSignInClick;
  window.openFreemiumGateModal = openFreemiumGateModal;
  window.closeFreemiumGateModal = closeFreemiumGateModal;
  window.onSidebarUserClick = onSidebarUserClick;
  window.onSidebarAuthBtnClick = onSidebarAuthBtnClick;
  window.signOutUser = signOutUser;

  function setupListeners() {
    // Google Sign-In Trigger
    document.getElementById('googleSignInBtn')?.addEventListener('click', handleGoogleSignInClick);
    // Mobile Sidebar Drawer
    const openSideBtn = document.getElementById('openMobileSidebarBtn');
    const closeSideBtn = document.getElementById('closeSidebarMobileBtn');
    const sideNav = document.getElementById('sidebarNav');
    const backdrop = document.getElementById('mobileSidebarBackdrop');

    const toggleSidebar = function (open) {
      if (!sideNav || !backdrop) return;
      if (open) {
        sideNav.classList.remove('-translate-x-full');
        backdrop.classList.remove('hidden');
      } else {
        sideNav.classList.add('-translate-x-full');
        backdrop.classList.add('hidden');
      }
    };

    if (openSideBtn) openSideBtn.addEventListener('click', function () { toggleSidebar(true); });
    if (closeSideBtn) closeSideBtn.addEventListener('click', function () { toggleSidebar(false); });
    if (backdrop) backdrop.addEventListener('click', function () { toggleSidebar(false); });

    // Nav Links
    document.getElementById('sideNavHome')?.addEventListener('click', function () {
      switchViewMode('dashboard');
      toggleSidebar(false);
    });
    document.getElementById('sideNavProgressTracker')?.addEventListener('click', function () {
      switchViewMode('progress');
      toggleSidebar(false);
    });
    document.getElementById('sideNavPractice')?.addEventListener('click', function () {
      window.startPracticeSession('all');
      toggleSidebar(false);
    });
    document.getElementById('sideNavMockTests')?.addEventListener('click', function (e) {
      if (e) e.preventDefault();
      window.openMockGenerator();
      toggleSidebar(false);
    });
    document.getElementById('sideNavMistakes')?.addEventListener('click', function () {
      window.openMistakesModal();
      toggleSidebar(false);
    });

    document.getElementById('sideNavCSAT')?.addEventListener('click', function (e) {
      if (e) e.preventDefault();
      switchViewMode('csat');
      toggleSidebar(false);
    });
    document.getElementById('exitCsatBtn')?.addEventListener('click', function () {
      switchViewMode('dashboard');
    });
    document.getElementById('launchCsatSprintBtn')?.addEventListener('click', function () {
      launchCsatFocusMode();
    });
    document.getElementById('csatAttemptSlider')?.addEventListener('input', recalculateCsatSimulator);
    document.getElementById('csatAccuracySlider')?.addEventListener('input', recalculateCsatSimulator);
    document.getElementById('exportCsatDiagnosticBtn')?.addEventListener('click', function () {
      window.print();
    });
    document.querySelectorAll('.csat-filter-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        document.querySelectorAll('.csat-filter-btn').forEach(function (b) {
          b.className = 'csat-filter-btn px-3 py-1.5 rounded-lg font-semibold text-slate-400 hover:text-white transition cursor-pointer';
        });
        e.currentTarget.className = 'csat-filter-btn px-3 py-1.5 rounded-lg font-bold bg-amber-500 text-slate-950 transition cursor-pointer';
        csatFilterSec = e.currentTarget.getAttribute('data-sec') || 'all';
        renderCsatQuestions();
      });
    });

    document.getElementById('closeMistakesModalBtn')?.addEventListener('click', window.closeMistakesModal);
    document.getElementById('startMistakesPracticeBtn')?.addEventListener('click', function () {
      let mistakeList = getAllMistakeQuestions();
      if (STATE.mistakesSubjectFilter && STATE.mistakesSubjectFilter !== 'all') {
        mistakeList = mistakeList.filter(function (q) { return (q.subject || '') === STATE.mistakesSubjectFilter; });
      }
      if (STATE.mistakesFilter && STATE.mistakesFilter !== 'all') {
        mistakeList = mistakeList.filter(function (q) { return (STATE.leakTags && STATE.leakTags[q.id]) === STATE.mistakesFilter; });
      }
      if (mistakeList.length === 0) {
        showToast('No mistakes logged yet! Solve questions to track errors.');
        return;
      }
      window.closeMistakesModal();
      STATE.playerQuestions = mistakeList;
      STATE.playerIndex = 0;
      STATE.isExamMode = false;
      STATE.isReviewMode = false;
      STATE.currentTest = {
        id: 'mistakes_' + Date.now(),
        title: 'Mistakes Notebook Drill (' + mistakeList.length + ' Qs)',
        mode: 'practice',
        isMistakeDrill: true,
        totalQuestions: mistakeList.length,
        startTime: Date.now()
      };
      // Start completely fresh & unanswered so the aspirant genuinely tests themselves
      STATE.testAnswers = {};
      STATE.stagedSelection = null;
      switchViewMode('player');
    });

    document.getElementById('exportMistakesFlashSheetBtn')?.addEventListener('click', generateAndPrintFlashSheet);
    document.getElementById('clearAllMistakesBtn')?.addEventListener('click', function () {
      STATE.mistakes.clear();
      persistState();
      renderMistakesModal();
      updateDashboardActivity();
      showToast('All mistakes cleared.');
    });

    const oldMistakesBlock = null;

    // Theme & Lang
    document.getElementById('sidebarThemeToggle')?.addEventListener('click', toggleTheme);
    document.getElementById('sidebarLangToggle')?.addEventListener('click', function () {
      STATE.language = STATE.language === 'en' ? 'hi' : 'en';
      localStorage.setItem('cm_prelims_lang', STATE.language);
      updateLangUI();
      showToast(STATE.language === 'hi' ? 'भाषा: हिंदी' : 'Language: English');
    });

    
    // Mistakes Notebook Search Listener (Debounced 150ms)
    const mistakesSearchInput = document.getElementById('mistakesSearchInput');
    const clearMistakesSearchBtn = document.getElementById('clearMistakesSearchBtn');
    if (mistakesSearchInput) {
      mistakesSearchInput.addEventListener('input', debounce(function (e) {
        STATE.mistakesSearchQuery = e.target.value.trim();
        if (clearMistakesSearchBtn) {
          if (STATE.mistakesSearchQuery) clearMistakesSearchBtn.classList.remove('hidden');
          else clearMistakesSearchBtn.classList.add('hidden');
        }
        renderMistakesModal();
      }, 150));
    }

    // Topic Search & Matrix Listeners (Debounced 180ms)
    const topicInput = document.getElementById('globalTopicSearchInput');
    const clearTopicBtn = document.getElementById('clearTopicSearchBtn');

    if (topicInput) {
      topicInput.addEventListener('input', debounce(function (e) {
        STATE.matrixSearchQuery = e.target.value.trim();
        renderMatrixFeed();
      }, 180));
    }

    if (clearTopicBtn) {
      clearTopicBtn.addEventListener('click', function () {
        if (topicInput) topicInput.value = '';
        STATE.matrixSearchQuery = '';
        renderMatrixFeed();
      });
    }

    // High-Performance Event Delegation for Matrix Results Container
    const matrixContainer = document.getElementById('pyqSearchResultsContainer');
    if (matrixContainer && !matrixContainer.dataset.delegated) {
      matrixContainer.dataset.delegated = 'true';
      matrixContainer.addEventListener('click', function (e) {
        const viewVaultBtn = e.target.closest('#matrixViewAllInVaultBtn');
        if (viewVaultBtn) {
          e.preventDefault();
          STATE.vaultSearchQuery = STATE.matrixSearchQuery;
          STATE.vaultSelectedSubject = STATE.matrixSelectedSubject;
          STATE.vaultSelectedYear = STATE.matrixSelectedYear;
          const vaultSearchInput = document.getElementById('vaultSearchInput');
          if (vaultSearchInput) vaultSearchInput.value = STATE.vaultSearchQuery;
          switchViewMode('vault');
          return;
        }
        const item = e.target.closest('.matrix-q-item');
        if (item) {
          e.preventDefault();
          const qId = item.getAttribute('data-qid');
          const matches = getFilteredMatrixQuestions();
          const qIdx = matches.findIndex(function (q) { return q.id === qId; });
          STATE.playerQuestions = matches;
          STATE.playerIndex = (qIdx !== -1 ? qIdx : 0);
          STATE.isExamMode = false;
          STATE.isReviewMode = false;
          var subName = matches[0] && matches[0].subject ? matches[0].subject : 'Topic';
          STATE.currentTest = {
            id: 'matrix_' + Date.now(),
            title: (STATE.matrixSearchQuery ? ('"' + STATE.matrixSearchQuery + '"') : subName) + ' Practice (' + matches.length + ' Qs)',
            mode: 'practice',
            totalQuestions: matches.length,
            startTime: Date.now()
          };
          STATE.testAnswers = {};
          matches.forEach(function (q) {
            if (STATE.answers[q.id] && STATE.answers[q.id].selectedIndex !== undefined) {
              STATE.testAnswers[q.id] = STATE.answers[q.id].selectedIndex;
            }
          });
          switchViewMode('player');
        }
      });
    }

    // Dedicated Sidebar Prelims PYQ Vault Nav Link
    document.getElementById('sideNavPyqVault')?.addEventListener('click', function (e) {
      if (e) e.preventDefault();
      switchViewMode('vault');
      toggleSidebar(false);
    });

    // Dedicated Sidebar Current Affairs Arena Nav Link
    document.getElementById('sideNavCurrentAffairs')?.addEventListener('click', function (e) {
      if (e) e.preventDefault();
      switchViewMode('current_affairs');
      toggleSidebar(false);
    });

    // Vault Search Input (Debounced 180ms)
    const vaultSearchInput = document.getElementById('vaultSearchInput');
    const clearVaultSearchBtn = document.getElementById('clearVaultSearchBtn');
    if (vaultSearchInput) {
      vaultSearchInput.addEventListener('input', debounce(function (e) {
        STATE.vaultSearchQuery = e.target.value.trim();
        if (clearVaultSearchBtn) {
          if (STATE.vaultSearchQuery) clearVaultSearchBtn.classList.remove('hidden');
          else clearVaultSearchBtn.classList.add('hidden');
        }
        STATE.vaultDisplayedCount = STATE.vaultPageSize;
        renderPyqVault();
      }, 180));
    }

    if (clearVaultSearchBtn) {
      clearVaultSearchBtn.addEventListener('click', function () {
        if (vaultSearchInput) vaultSearchInput.value = '';
        STATE.vaultSearchQuery = '';
        clearVaultSearchBtn.classList.add('hidden');
        STATE.vaultDisplayedCount = STATE.vaultPageSize;
        renderPyqVault();
      });
    }

    // High-Performance Event Delegation for PYQ Vault Container
    const vaultContainer = document.getElementById('vaultQuestionsContainer');
    if (vaultContainer && !vaultContainer.dataset.delegated) {
      vaultContainer.dataset.delegated = 'true';
      vaultContainer.addEventListener('click', function (e) {
        const toggleBtn = e.target.closest('.vault-toggle-card-btn');
        if (toggleBtn) {
          e.preventDefault();
          const qId = toggleBtn.getAttribute('data-qid');
          if (qId) toggleSingleVaultCard(qId);
          return;
        }
        const solveBtn = e.target.closest('.vault-solve-one-btn');
        if (solveBtn) {
          e.preventDefault();
          const qId = solveBtn.getAttribute('data-qid');
          const question = (STATE.pyqMap && STATE.pyqMap[qId]) || STATE.pyqs.find(function (item) { return item.id === qId; });
          if (question) window.startPracticeWithSingleQuestion(question);
          return;
        }
        const loadMoreBtn = e.target.closest('#vaultLoadMoreBtn');
        if (loadMoreBtn) {
          e.preventDefault();
          loadMoreVaultQuestions();
          return;
        }
      });
    }

    // Vault Mode Switcher (Subject vs Year)
    document.getElementById('vaultModeSubjectBtn')?.addEventListener('click', function () {
      STATE.vaultMode = 'subject';
      STATE.vaultDisplayedCount = STATE.vaultPageSize;
      renderPyqVault();
    });

    document.getElementById('vaultModeYearBtn')?.addEventListener('click', function () {
      STATE.vaultMode = 'year';
      STATE.vaultDisplayedCount = STATE.vaultPageSize;
      renderPyqVault();
    });

    document.getElementById('vaultModeCaBtn')?.addEventListener('click', function () {
      STATE.vaultMode = 'ca';
      STATE.vaultDisplayedCount = STATE.vaultPageSize;
      renderPyqVault();
    });

    // Vault Difficulty Filter Buttons
    document.querySelectorAll('.vault-diff-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        const diff = e.currentTarget.getAttribute('data-diff');
        STATE.vaultSelectedDifficulty = diff;
        STATE.vaultDisplayedCount = STATE.vaultPageSize;
        document.querySelectorAll('.vault-diff-btn').forEach(function (b) {
          b.className = (b.getAttribute('data-diff') === diff)
            ? 'vault-diff-btn px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 font-black cursor-pointer'
            : 'vault-diff-btn px-2 py-0.5 rounded-md text-slate-400 hover:text-white cursor-pointer';
        });
        renderPyqVault();
      });
    });

    // Vault Launch All Filtered in Focus Player
    document.getElementById('vaultLaunchFilteredPracticeBtn')?.addEventListener('click', function () {
      const filtered = getFilteredVaultQuestions();
      if (filtered.length === 0) {
        showToast('No questions in current filter to practice.');
        return;
      }
      STATE.playerQuestions = filtered;
      STATE.playerIndex = 0;
      STATE.isExamMode = false;
      STATE.isReviewMode = false;
      STATE.currentTest = {
        id: 'vault_' + Date.now(),
        title: 'PYQ Vault Filtered Drill (' + filtered.length + ' Qs)',
        mode: 'practice',
        totalQuestions: filtered.length,
        startTime: Date.now()
      };
      STATE.testAnswers = {};
      filtered.forEach(function (q) {
        if (STATE.answers[q.id] && STATE.answers[q.id].selectedIndex !== undefined) {
          STATE.testAnswers[q.id] = STATE.answers[q.id].selectedIndex;
        }
      });
      switchViewMode('player');
    });

    // Vault Expand All Answers Button (Fast In-Place Batch Toggle)
    document.getElementById('vaultToggleAllAnswersBtn')?.addEventListener('click', function () {
      const container = document.getElementById('vaultQuestionsContainer');
      if (!container) return;
      const visibleCards = container.querySelectorAll('.light-card[id^="vault-card-"]');
      if (visibleCards.length === 0) return;

      const firstCardId = visibleCards[0].id.replace('vault-card-', '');
      const shouldCollapse = STATE.vaultExpandedQuestions.has(firstCardId);

      visibleCards.forEach(function (card) {
        const qId = card.id.replace('vault-card-', '');
        if (shouldCollapse) {
          if (STATE.vaultExpandedQuestions.has(qId)) toggleSingleVaultCard(qId);
        } else {
          if (!STATE.vaultExpandedQuestions.has(qId)) toggleSingleVaultCard(qId);
        }
      });

      this.innerHTML = shouldCollapse
        ? '<span>💡 Expand All Answers</span>'
        : '<span>▲ Collapse All Answers</span>';
    });

    // Fallback for Sidebar Search & Matrix Nav Link
    document.getElementById('sideNavSearchMatrix')?.addEventListener('click', function () {
      switchViewMode('vault');
      toggleSidebar(false);
    });

    // Year Buttons
    document.querySelectorAll('.matrix-year-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        const yr = e.currentTarget.getAttribute('data-year');
        STATE.matrixSelectedYear = yr;
        document.querySelectorAll('.matrix-year-btn').forEach(function (b) {
          b.className = (b.getAttribute('data-year') === yr)
            ? 'matrix-year-btn px-3 py-1 rounded-xl bg-amber-500 text-slate-950 font-black cursor-pointer transition-all'
            : 'matrix-year-btn px-2.5 py-1 rounded-xl bg-slate-800 text-slate-300 hover:text-white font-mono cursor-pointer transition-all';
        });
        renderMatrixFeed();
      });
    });

    // Subject Buttons
    document.querySelectorAll('.matrix-subj-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        const sub = e.currentTarget.getAttribute('data-subject');
        STATE.matrixSelectedSubject = sub;
        document.querySelectorAll('.matrix-subj-btn').forEach(function (b) {
          b.className = (b.getAttribute('data-subject') === sub)
            ? 'matrix-subj-btn px-3 py-1 rounded-xl bg-amber-500 text-slate-950 font-black cursor-pointer transition-all'
            : 'matrix-subj-btn px-2.5 py-1 rounded-xl bg-slate-800 text-slate-300 hover:text-white font-semibold cursor-pointer transition-all';
        });
        renderMatrixFeed();
      });
    });

    // High-Yield Quick Chips
    document.querySelectorAll('.matrix-chip-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        const kw = e.currentTarget.getAttribute('data-kw');
        if (topicInput) topicInput.value = kw;
        STATE.matrixSearchQuery = kw;
        renderMatrixFeed();
      });
    });

    // Solve All Filtered Button
    document.getElementById('solveAllFilteredBtn')?.addEventListener('click', function () {
      const matches = getFilteredMatrixQuestions();
      if (matches.length === 0) {
        showToast('No matching questions to solve.');
        return;
      }
      STATE.playerQuestions = matches;
      STATE.playerIndex = 0;
      STATE.isExamMode = false;
      STATE.isReviewMode = false;
      STATE.currentTest = {
        id: 'matrix_' + Date.now(),
        title: 'Matrix Filtered Practice (' + matches.length + ' Qs)',
        mode: 'practice',
        totalQuestions: matches.length,
        startTime: Date.now()
      };
      STATE.testAnswers = {};
      matches.forEach(function (q) {
        if (STATE.answers[q.id] && STATE.answers[q.id].selectedIndex !== undefined) {
          STATE.testAnswers[q.id] = STATE.answers[q.id].selectedIndex;
        }
      });
      switchViewMode('player');
      showToast('🚀 Loaded ' + matches.length + ' questions into Focus Mode!');
    });

    // Subject Grid Cards
    document.querySelectorAll('.subj-grid-card').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        const sub = e.currentTarget.getAttribute('data-subject');
        window.startPracticeSession(sub);
      });
    });

    // Quick Chips
    document.querySelectorAll('.quick-chip-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        const kw = e.currentTarget.getAttribute('data-kw');
        window.startPracticeSession('all', kw);
      });
    });

    // Mock Generator Modal Triggers
    document.getElementById('openMockGenBtn')?.addEventListener('click', window.openMockGenerator);
    document.getElementById('closeMockGenBtn')?.addEventListener('click', window.closeMockGenerator);
    document.getElementById('cancelMockGenBtn')?.addEventListener('click', window.closeMockGenerator);
    const startMockBtn = document.getElementById('startGeneratedMockBtn');
    if (startMockBtn && !startMockBtn.getAttribute('onclick')) {
      startMockBtn.addEventListener('click', window.launchConfiguredMockTest);
    }

    // Player Controls
    document.getElementById('exitPlayerBtn')?.addEventListener('click', function () {
      if (STATE.isReviewMode) {
        switchViewMode('report');
        return;
      }
      var anyAnswered = STATE.playerQuestions && STATE.playerQuestions.some(function (quest) {
        return STATE.testAnswers[quest.id] !== undefined || (STATE.answers[quest.id] && STATE.answers[quest.id].selectedIndex !== undefined);
      });
      if (anyAnswered) {
        window.openSubmitConfirmModal();
      } else {
        window.returnToPreviousSection();
      }
    });

    document.getElementById('playerSubmitExamBtn')?.addEventListener('click', window.openSubmitConfirmModal);
    document.getElementById('playerFinishPracticeBtn')?.addEventListener('click', function () {
      if (STATE.isReviewMode) {
        switchViewMode('report');
      } else {
        window.openSubmitConfirmModal();
      }
    });
    document.getElementById('playerFinishEarlyBtn')?.addEventListener('click', function () {
      window.openSubmitConfirmModal();
    });
    document.getElementById('returnToTestBtn')?.addEventListener('click', window.closeSubmitConfirmModal);
    document.getElementById('confirmExitPracticeBtn')?.addEventListener('click', function () {
      window.closeSubmitConfirmModal();
      stopExamTimer();
      saveInProgressSession();
      showToast('Practice paused & saved. You can resume anytime from Progress Tracker!', 'info');
      window.returnToPreviousSection();
    });
    document.getElementById('confirmFinalSubmitBtn')?.addEventListener('click', window.submitExamSession);

    document.getElementById('playerPrevBtn')?.addEventListener('click', function () {
      if (STATE.playerIndex > 0) {
        STATE.playerIndex--;
        STATE.stagedSelection = null;
        renderCurrentPlayerQuestion();
      }
    });
    document.getElementById('playerNextBtn')?.addEventListener('click', function () {
      if (STATE.playerIndex < STATE.playerQuestions.length - 1) {
        STATE.playerIndex++;
        STATE.stagedSelection = null;
        renderCurrentPlayerQuestion();
      } else {
        // Last question reached!
        if (STATE.isReviewMode) {
          switchViewMode('report');
        } else {
          window.openSubmitConfirmModal();
        }
      }
    });
    document.getElementById('playerFlagBtn')?.addEventListener('click', function () {
      const q = STATE.playerQuestions[STATE.playerIndex];
      if (!q) return;
      if (STATE.flagged.has(q.id)) {
        STATE.flagged.delete(q.id);
        // toast removed
      } else {
        STATE.flagged.add(q.id);
        // toast removed
      }
      persistState();
      renderCurrentPlayerQuestion();
    });

    // Staged Confirmation Buttons
    document.getElementById('playerClearStagedBtn')?.addEventListener('click', function () {
      STATE.stagedSelection = null;
      renderCurrentPlayerQuestion();
    });
    document.getElementById('playerSubmitStagedBtn')?.addEventListener('click', submitStagedAnswer);

    // Palette Modal
    document.getElementById('openPaletteBtn')?.addEventListener('click', openPalette);
    document.getElementById('closePaletteBtn')?.addEventListener('click', closePalette);
    document.getElementById('paletteModal')?.addEventListener('click', function (e) {
      if (e.target.id === 'paletteModal') closePalette();
    });

    
    // Cutoff EV Simulator Triggers
    document.getElementById('sideNavEV')?.addEventListener('click', function (e) {
      if (e) e.preventDefault();
      window.openEVSimulator();
      toggleSidebar(false);
    });
    document.getElementById('closeEVModalBtn')?.addEventListener('click', window.closeEVSimulator);
    document.getElementById('closeEVModalBtn2')?.addEventListener('click', window.closeEVSimulator);
    document.getElementById('cutoffEVModal')?.addEventListener('click', function (e) {
      if (e.target.id === 'cutoffEVModal') window.closeEVSimulator();
    });

    document.getElementById('evTotalSlider')?.addEventListener('input', function () { recalculateEV('total'); });
    document.getElementById('evSureSlider')?.addEventListener('input', function () { recalculateEV('pool'); });
    document.getElementById('evFiftySlider')?.addEventListener('input', function () { recalculateEV('pool'); });
    document.getElementById('evWildSlider')?.addEventListener('input', function () { recalculateEV('pool'); });

    document.getElementById('launchSprintWithEVBtn')?.addEventListener('click', function () {
      const total = parseInt(document.getElementById('evTotalSlider')?.value || 85, 10);
      const sure = parseInt(document.getElementById('evSureSlider')?.value || 45, 10);
      const fifty = parseInt(document.getElementById('evFiftySlider')?.value || 30, 10);
      const wild = parseInt(document.getElementById('evWildSlider')?.value || 10, 10);
      const netText = document.getElementById('evNetScoreText')?.textContent || '+95.0';
      const plannedNet = parseFloat(netText.replace('+', ''));

      STATE.activeStrategy = {
        isActive: true,
        targetTotal: total,
        targetSure: sure,
        targetFifty: fifty,
        targetWild: wild,
        plannedNet: plannedNet,
        counts: { sure: 0, fifty: 0, wild: 0 }
      };

      window.closeEVSimulator();
      window.startPracticeSession('all');
      showToast('🎯 Active Strategy Loaded: Target ' + total + ' attempts (Sure: ' + sure + ', 50:50: ' + fifty + ', Wild: ' + wild + ')');
    });

    // Wire up Dashboard Cutoff EV Card
    document.getElementById('dashboardCutoffEVCard')?.addEventListener('click', function () {
      switchViewMode('cutoff_ev');
    });

    // Exit buttons for integrated views
    document.getElementById('exitMistakesBtn')?.addEventListener('click', function () {
      switchViewMode('dashboard');
    });
    document.getElementById('exitCutoffEVBtn')?.addEventListener('click', function () {
      switchViewMode('dashboard');
    });
    document.getElementById('exitCutoffEVBtn2')?.addEventListener('click', function () {
      switchViewMode('dashboard');
    });

    // Wire up Mistakes Notebook leak filter buttons
    document.querySelectorAll('.mistake-filter-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        STATE.mistakesFilter = e.currentTarget.getAttribute('data-filter');
        renderMistakesModal();
      });
    });

    // Post-Report Buttons
    document.getElementById('reportReviewSolutionsBtn')?.addEventListener('click', function () {
      STATE.isReviewMode = true;
      STATE.playerIndex = 0;
      switchViewMode('player');
    });

    document.getElementById('reportRetakeDrillBtn')?.addEventListener('click', function () {
      const wrong = (STATE.testResults && STATE.testResults.wrongQuestions) ? STATE.testResults.wrongQuestions : [];
      if (wrong.length === 0) {
        showToast('Zero mistakes recorded! Flawless accuracy!');
        return;
      }
      STATE.playerQuestions = shuffleArray(wrong);
      STATE.playerIndex = 0;
      STATE.isExamMode = false;
      STATE.isReviewMode = false;
      STATE.stagedSelection = null;
      STATE.testAnswers = {};
      STATE.currentTest = {
        id: 'remedial_' + Date.now(),
        title: 'Remedial Retest (' + wrong.length + ' Mistakes)',
        mode: 'practice',
        totalQuestions: wrong.length,
        startTime: Date.now()
      };
      switchViewMode('player');
      showToast('🎯 Loaded ' + wrong.length + ' remedial questions to master!');
    });

    // 0. Today's Prescribed High-Yield Mission Launcher & Focus Subject Selector
    document.getElementById('startDailyMissionBtn')?.addEventListener('click', launchDailyMission);
    document.getElementById('dailyMissionSubjectSelect')?.addEventListener('change', function (e) {
      try {
        writeScopedStorage(DAILY_MISSION_MODE_KEY, e.target.value);
      } catch (err) {}
      updateDailyMissionCard();
      const focus = resolveDailyFocusSubject();
      showToast('🎯 Daily Focus Subject set to ' + focus.subject);
    });

    // 1. Topic Performance Subject & Mastery Filter Tabs
    document.querySelectorAll('.heatmap-subj-tab').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        document.querySelectorAll('.heatmap-subj-tab').forEach(function (b) {
          b.className = 'heatmap-subj-tab px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold cursor-pointer whitespace-nowrap transition';
        });
        e.currentTarget.className = 'heatmap-subj-tab px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-bold cursor-pointer whitespace-nowrap transition';
        STATE.heatmapSubjectFilter = e.currentTarget.getAttribute('data-subj') || 'all';
        updateSubTopicHeatmap();
      });
    });

    document.querySelectorAll('.heatmap-filter-tab').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        document.querySelectorAll('.heatmap-filter-tab').forEach(function (b) {
          b.className = 'heatmap-filter-tab px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold cursor-pointer transition-all whitespace-nowrap';
        });
        e.currentTarget.className = 'heatmap-filter-tab px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-black cursor-pointer shadow-xs transition-all whitespace-nowrap';
        STATE.heatmapFilter = e.currentTarget.getAttribute('data-filter') || 'all';
        updateSubTopicHeatmap();
      });
    });

    // 2. Today's Activity & Leaderboard Modal
    document.getElementById('openTodayLeaderboardBtn')?.addEventListener('click', openTodayLeaderboard);
    document.getElementById('closeLeaderboardModalBtn')?.addEventListener('click', closeTodayLeaderboard);
    document.getElementById('todayLeaderboardModal')?.addEventListener('click', function (e) {
      if (e.target.id === 'todayLeaderboardModal') closeTodayLeaderboard();
    });

    // 3. Daily Streak Tracker (Clean display, no intrusive modal)
    document.getElementById('closeStreakModalBtn')?.addEventListener('click', closeStreakModal);
    document.getElementById('streakDetailsModal')?.addEventListener('click', function (e) {
      if (e.target.id === 'streakDetailsModal') closeStreakModal();
    });

    // 4. Target Sprint Inline Controls (Direct on-card interaction)
    const toggleSprintBtn = document.getElementById('toggleSprintChangeBtn');
    const sprintPicker = document.getElementById('sprintInlinePicker');
    const sprintChevron = document.getElementById('sprintChevron');
    if (toggleSprintBtn && sprintPicker) {
      toggleSprintBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        const isHidden = sprintPicker.classList.contains('hidden');
        if (isHidden) {
          sprintPicker.classList.remove('hidden');
          if (sprintChevron) sprintChevron.classList.add('rotate-180');
        } else {
          sprintPicker.classList.add('hidden');
          if (sprintChevron) sprintChevron.classList.remove('rotate-180');
        }
      });
    }

    // Inline Subject Selectors
    document.querySelectorAll('.sprint-subj-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        const newSub = e.currentTarget.getAttribute('data-subject');
        const sprint = getTargetSprintState();
        sprint.subject = newSub;
        saveTargetSprintState(sprint);
        updateTargetSprint();
        if (sprintPicker) sprintPicker.classList.add('hidden');
        if (sprintChevron) sprintChevron.classList.remove('rotate-180');
        showToast('Target subject set to ' + newSub);
      });
    });

    // Inline Goal Selectors
    document.querySelectorAll('.sprint-goal-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        const goal = parseInt(e.currentTarget.getAttribute('data-goal'), 10);
        const sprint = getTargetSprintState();
        sprint.goal = goal;
        saveTargetSprintState(sprint);
        updateTargetSprint();
        showToast('Target set to ' + goal + ' questions');
      });
    });

    // Direct On-Card Practice Buttons
    document.getElementById('cardStartSprintBtn')?.addEventListener('click', function (e) {
      e.stopPropagation();
      launchSprintFocusMode(false);
    });
    document.getElementById('cardSolvePendingBtn')?.addEventListener('click', function (e) {
      e.stopPropagation();
      launchSprintFocusMode(true);
    });

    // Secondary Modal handlers (if opened elsewhere)
    document.getElementById('closeSprintModalBtn')?.addEventListener('click', closeTargetSprintModal);
    document.getElementById('targetSprintModal')?.addEventListener('click', function (e) {
      if (e.target.id === 'targetSprintModal') closeTargetSprintModal();
    });
    document.getElementById('modalStartSprintBtn')?.addEventListener('click', launchSprintFocusMode);
    document.getElementById('autoSetWeakestSubjectBtn')?.addEventListener('click', autoSelectWeakestSubject);
  }

  // ==========================================================
  // DEDICATED MONTHLY CURRENT AFFAIRS & REVERSE-OSMOSIS ARENA (2026)
  // ==========================================================

  const MONTHLY_DOSSIERS_METADATA = [
    {
      month: 'January 2026',
      icon: '❄️',
      color: 'emerald',
      title: 'January 2026 Comprehensive Dossier',
      leadTheme: 'Grasslands C3/C4 & BBNJ Treaty',
      topics: ['Grasslands IYRP 2026 (C3 vs C4)', 'BBNJ High Seas Treaty', 'PESA Rules (Jharkhand)', 'NATGRID GANDIVA AI', 'Sakhya Sagar & Madhav NP', 'Mpemba Effect', 'Bio-Bitumen & Lignin', 'Bharat 6G Terahertz', 'Sovereign Green Bonds', 'PVTGs Criteria', 'Indian Star Tortoise (CITES I)', 'National Quantum Mission', 'Deep Sea Mining (ISA)', 'EU Deforestation Reg (EUDR)'],
      source: 'PIB / FAO / NCERT'
    },
    {
      month: 'February 2026',
      icon: '🌱',
      color: 'amber',
      title: 'February 2026 Comprehensive Dossier',
      leadTheme: '16th Finance Commission & Deepfakes IT Rules',
      topics: ['16th FC Terms of Reference (Art 280)', 'IT Rules 2026 (Deepfakes & Safe Harbor Sec 79)', 'Denotified Tribes & Criminal Tribes Act 1871', 'Battle of Serengsia 1837 (Ho Rebellion)', 'CPI Base Year 2024=100 & Engel\'s Law', 'GDP Base 2022-23 (MCA-21)', 'Project Vault (RBI Post-Quantum)', 'Sawalkot RoR (Chenab River)', 'Graphene Desalination Membranes', 'Great Nicobar Galathea Bay Port', 'Primary Deficit Dynamics', 'Antarctic Treaty Madrid Protocol', 'Rare Earth Permanent Magnets (NdFeB)', 'ONDC Beckn Protocol', 'Hanle Dark Sky Reserve'],
      source: 'PIB / MoF / RBI Bulletin'
    },
    {
      month: 'March 2026',
      icon: '🌸',
      color: 'rose',
      title: 'March 2026 Comprehensive Dossier',
      leadTheme: 'Solid Waste 2026 & Kunming-Montreal Target 3',
      topics: ['Solid Waste Rules 2026 (4-Stream)', 'Kunming-Montreal GBF (30x30 / OECMs)', 'Steppe Eagle CMS COP15', 'OPU-IVF-ET Bovine Genomics', 'e-Sankhyiki Portal (MoSPI)', 'WTO MC14 (Fisheries & Food Stockholding)', 'Solar Radiation Management (SRM / SAI)', 'Battery Waste EPR Recycled Mandates', 'Art 262 Inter-State River Disputes', 'EU CBAM Scope & Non-Discrimination', 'Unified Lending Interface (ULI)', 'Ocean Anoxic Events & Black Shales', 'Art 355 & CAPF Powers', 'CAR-T Cell NexCAR19', 'Sendai Framework & CDRI'],
      source: 'PIB / MoEFCC / CBD'
    },
    {
      month: 'April 2026',
      icon: '☀️',
      color: 'orange',
      title: 'April 2026 Comprehensive Dossier',
      leadTheme: '131st Amendment Delimitation & 500 Yrs Panipat',
      topics: ['131st Amendment (Delimitation Freeze & Art 334A)', 'ECI Art 324 Superintendence vs Art 311', '500 Yrs First Battle of Panipat (Tulughma & Araba)', 'Amaravati Stupa & Satavahanas', 'Elephanta Island 1,500-Yr Stepped Reservoir', 'Lanjia Saora Idital Murals (GI Tag)', 'Adi Shankaracharya & Amnaya Peethas', 'Kelvin Waves & El Niño Teleconnections', '3D Glass Semiconductor Substrates', 'Prototype Fast Breeder Reactor (PFBR Kalpakkam)', 'Nagoya Protocol IRCCs', 'Strait of Malacca & Indo-Pacific Chokepoints', 'Mount Semeru & Sunda Arc', 'Litani River & UNSCR 1701', 'Colorado River Basin Aridification'],
      source: 'PIB / Official Gazette / ASI'
    },
    {
      month: 'May 2026',
      icon: '🔥',
      color: 'red',
      title: 'May 2026 Comprehensive Dossier',
      leadTheme: 'Orbital Data Centres, Gaganyaan ECLSS, GLP-1 & Post-Quantum Cryptography',
      topics: ['Orbital Edge AI (Pathfinder Satellite)', 'Gaganyaan ECLSS (LiOH Scrubbing & Microgravity Fire)', 'Mission Drishti OptoSAR (GalaxEye & NSIL)', 'WASP-94A b & Hot Jupiter Transit Spectroscopy', 'Co-Orbital ASAT Satellites & Space Cybersecurity', 'Chandrayaan-2 DFSAR Lunar South Pole Ice', 'GRAPES-3 Muon Detector (Ooty)', 'GLP-1 Incretin Receptor Agonists (Berobenatide)', 'Biopharma SHAKTI Scheme (Biologics & Biosimilars)', 'Cancer Nanomedicine (Mesoporous Silica & MUC1 Aptamers)', 'Semiconductor Memflation (HBM & TSVs)', 'Post-Quantum Cryptography (PQC & HNDL Threat)', 'Radiation Glitch & Quasiparticle Poisoning in Qubits', 'SACHET Disaster Alerting & Cell Broadcast System', 'Coastal Atmospheric Research Testbed (C-ART)', 'Nuclear Pyroprocessing (Molten Chloride Salts)', 'CLEAR Multiplexed Spatial Proteomics', 'Blue Micromoon & Lunar Eclipses', 'Thousand Pillar Sandbox Foundation', 'AMOC Collapse & Global Monsoon Impacts'],
      source: 'PIB / ISRO / MeitY'
    },
    {
      month: 'June 2026',
      icon: '🌧️',
      color: 'blue',
      title: 'June 2026 Comprehensive Dossier',
      leadTheme: 'FATF Vice-Presidency, Project Kusha, Biochar Carbon Credits & Smart Agri',
      topics: ['FATF Vice-Presidency (2026-27 AML/CFT)', 'Operation RAGEPILL & Captagon Synthetic Drug', 'Phase-II Ballistic Missile Defence & NASM-MR', 'Akashteer Automated Air Defence System (BEL)', 'Quadrangular Security Grid (Territorial Borders)', 'Land Ports Authority (LPAI) & VINIMAY Portal', 'CAPF General Administration Act 2026 & IPS Deputation', 'Fibre-Optic Guided FPV Drones (Anti-Jamming)', 'Project Kusha Long-Range Air Defence (Mission Sudarshan Chakra)', 'Netra AEW&C AESA Radar (DRDO CABS)', 'Fertilizer Trap & Nutrient-Based Subsidy (NBS)', 'Biochar Pyrolysis & VM0042 Carbon Removal Credits', 'Mission for Cotton Productivity (HDPS & Kasturi Cotton)', 'Paraquat Herbicide Ban & Rotterdam Convention', 'Tezpur Litchi GI Export (APEDA)', 'NMSA Rainfed Area Development & Soil Health Card', 'Smart Seed Coating Technology (ICAR-IIOR)', 'Smart Warehousing System (AI/IoT in CWC/FCI)', 'Cold Water Fisheries (Rainbow Trout & Golden Mahseer)', 'Soil Drought Stress & Antimicrobial Resistance (ABR)', 'Great Nicobar Project & Galathea Bay Turtles'],
      source: 'PIB / MHA / ICAR'
    },
    {
      month: 'July 2026',
      icon: '⚡',
      color: 'purple',
      title: 'July 2026 Comprehensive Dossier',
      leadTheme: 'Decolonization Heritage, Vikram-1 & 8 Core Index',
      topics: ['Patrice Lumumba Congo Crisis & Indian UN Peacekeepers', 'India-UK CETA Double Contribution Convention', 'US-Saudi 123 Agreement & Non-Proliferation', 'Index of Services Production (ISP / GST Data)', 'Nifty500 Ahimsa Ethical Index', 'Index of Eight Core Industries Weightages', 'Vikram-1 Rocket (Skyroot Aerospace)', 'eVTOL e200X Urban Air Mobility', 'Qdenga Tetravalent Dengue Vaccine', 'Borophene 2D Allotrope Solid Lubricant', 'Puga Valley Geothermal Power Project (Ladakh)', 'Borjuli Wetland Wild Rice Progenitor', 'Teesta River Tso Lhamo Hydrology', 'Kamarajar Port Landlord Port Model', 'Karlapat Bauxite & Khondalite Topography'],
      source: 'PIB / MoSPI / DGCA / IN-SPACe'
    }
  ,
    {
      month: 'August 2026',
      icon: '🌾',
      color: 'amber',
      title: 'August 2026 Comprehensive Dossier',
      leadTheme: 'MMDR Sec 9D, Samudra Manthan, Glaw Lake Ramsar & NTC',
      topics: ['MMDR Act 2026 (Section 9D vs MADA v. SAIL)', 'Samudra Manthan Offshore Hydrocarbon Scheme', 'Glaw Lake 101st Ramsar & Kamlang TR', 'National Tribunals Commission (NTC)', 'NCDC Amendment Act 2026', 'Zonal Councils & Sec 51 HC Benches', 'SC Judges Strength (Art 124)', 'Registration of Births/Deaths (Concurrent Entry 30)', 'RTI Public Authority Sec 2(h) (NSE Case)', 'MSMED Sec 19 & TReDS Mandate', 'PPVFR Sec 39(1)(iv) Farmers Rights', 'Mecca Joint Defence Agreement (MJDA)', 'Ganges Water Treaty 1996 (Farakka Expiry)', 'Schengen vs EU (Ireland & Cyprus)', 'Ganga Active Floodplain vs Regulated Zone', 'Tamirabharani Legal Personhood', 'SDRF Heatwaves & Lightning Calamities', 'Nancy Grace Roman Space Telescope', 'Vacuum Birefringence & Magnetars', 'Rotating Detonation Engines (RDE)', 'Draft SHANTI Nuclear Liability Rules', 'VIHAAN 64-bit RISC-V Chip'],
      source: 'PIB / MoEFCC / SC Judgments'
    },
    {
      month: 'September 2026',
      icon: '🍁',
      color: 'emerald',
      title: 'September 2026 Comprehensive Dossier',
      leadTheme: 'FCRA Bill 2026, FIT 10-Yr Review, Totalisers & Western DFC',
      topics: ['FCRA Amendment Bill 2026 (Designated Authority)', 'Census Towns Criteria vs Statutory Towns', 'FSSAI FoPL Warning Hexagon & INR Stars', 'EVM Totalisers (Rule 59A Conduct of Elections)', 'RUPPs Delisting vs Deregistration (Sec 29A RPA)', 'High Court Language (Art 348 vs Sec 7 OLA)', 'CBI General Consent (Sec 6 DSPE Act)', 'Flexible Inflation Targeting 10-Yr (Sec 45ZA RBI Act)', 'RBI USD/INR Buy/Sell Forex Swaps & Trilemma', 'Inverted Yield Curve & Fisher Effect', 'Western Dedicated Freight Corridor (Dadri-JNPT)', 'Consumer Protection Dark Patterns (CCPA)', 'Bhu-Aadhaar ULPIN (DILRMP 3.0)', 'Mega Ports (Major Port Authorities Act 2021)', '18th BRICS Summit & Diriyah Principles', 'Equal Earth Cartographic Projection', 'EOS-05 Geostationary Earth Observation', 'AstroRad Stem-Cell Radiation Shielding Vest', 'Quantum Decoherence & Cryogenics (Zero-mK India)', 'UK & EU CBAM Carbon Border Tax', '1.5°C Climate Overshoot & Tipping Points', 'Soft Coral Slumping vs Bleaching', 'UNESCO World Heritage Tentative List (Bagh, Udaigiri, Ginnorgarh)', 'Poompuhar Underwater Archaeology (Silappadikaram)', 'Outer Space Treaty 1967 & Kinetic ASAT Loophole'],
      source: 'PIB / UNEP / RBI Bulletin'
    },
    {
      month: 'October 2026',
      icon: '🍂',
      color: 'indigo',
      title: 'October 2026 Comprehensive Dossier',
      leadTheme: 'Sukhna & Sauj Jheel Ramsar & BNSS 163',
      topics: ['Sukhna Lake & Sauj Jheel (102nd & 103rd Ramsar)', 'Buxa Tiger Reserve Reintroduction', 'Kallakkadal Swell Surge Waves (INCOIS)', 'Himalayan Tahr Hoof Adaptations', 'Sarus Crane Non-Migratory Ecology', 'Black Sea Anoxic Deep Meromictic Basin', 'Caspian Sea Volga Drainage & Littorals', 'Dakhla Oasis Nubian Sandstone Aquifer', 'Section 163 BNSS (CrPC 144 Evolution)', 'Supreme Court Collegium Three Judges Cases', 'SIOFA Southern Indian Ocean Fisheries', 'Eight Core Industries Index Weightages', 'Quantum Key Distribution (QKD) Free-Space', 'UN Declaration on Sea Level Rise & UNCLOS Baselines', 'Kufri Jamunia Anthocyanin Potato'],
      source: 'PIB (Oct 2026) / UNCLOS / NTCA / INCOIS / CPRI'
    },
    {
      month: 'November 2026',
      icon: '🏛️',
      color: 'emerald',
      title: 'November 2026 PIB & Policy Dossier',
      leadTheme: 'NVS-03 NavIC, IndiaAI, COP31 GST-2 & 106th CAA',
      topics: ['NVS-03 / GSLV-F18 NavIC', 'IndiaAI EKA-1 & Dhīr', 'Pralay Quasi-Ballistic Missile', 'Semicon 2.0 & ECMS', 'E20 Ethanol Standards', 'Coal Gasification Round 3', 'Red Sanders CITES II', 'COP31 Second Global Stocktake', 'IBCA & Project Cheetah', 'NBA Access & Benefit Sharing', '106th CAA Women Reservation', 'Constitution in 22 Languages', 'Lachit Borphukan (Saraighat)', 'Critical Minerals & KABIL', '23rd India–ASEAN & EAS', 'ICMR SAMPADA & Lakhpati Didi'],
      source: 'PIB (Nov 2026) / ISRO / MoEFCC / MEA / NCERT'
    }
  ];

  function renderCurrentAffairsArena() {
    var cardsGrid = document.getElementById('caMonthlyCardsGrid');
    if (!cardsGrid) return;

    var caQuestions = STATE.ca_pyqs || [];
    var totalCaCount = caQuestions.length || 370;

    // Dynamically update header badges and labels
    var dossierCount = MONTHLY_DOSSIERS_METADATA.length;
    var badge = document.getElementById('caArenaHeaderBadge');
    if (badge) badge.textContent = dossierCount + ' Monthly Dossiers • ' + totalCaCount + ' Qs';
    var subtext = document.getElementById('caDossiersCountSubtext');
    if (subtext) subtext.textContent = dossierCount + ' Comprehensive Dossiers (' + totalCaCount + ' Authentic Questions)';
    var allBtn = document.getElementById('caMonthPillAll');
    if (allBtn) allBtn.textContent = 'All Months (' + totalCaCount + ' Qs)';

    // Update individual pills with live question counts
    var pills = document.querySelectorAll('.ca-month-pill[data-month]');
    pills.forEach(function (btn) {
      var mId = btn.getAttribute('data-month');
      if (mId && mId !== 'all') {
        var count = caQuestions.filter(function (q) { return q.month === mId; }).length;
        var iconPrefix = btn.textContent.split('(')[0].trim();
        btn.textContent = iconPrefix + ' (' + count + ' Qs)';
      }
    });

    // Render 10 Monthly Dossier Hub Cards
    cardsGrid.innerHTML = MONTHLY_DOSSIERS_METADATA.map(function (meta) {
      var monthCount = caQuestions.filter(function (q) { return q.month === meta.month; }).length;
      return (
        '<div class="light-card p-5 rounded-3xl bg-slate-900 border border-slate-800 shadow-xl flex flex-col justify-between gap-4 transition-all hover:border-emerald-500/50 group">' +
          '<div class="flex flex-col gap-3">' +
            '<div class="flex items-center justify-between gap-2">' +
              '<div class="flex items-center gap-2.5">' +
                '<span class="text-2xl">' + meta.icon + '</span>' +
                '<div>' +
                  '<h3 class="text-sm font-black text-white group-hover:text-emerald-400 transition">' + escapeHtml(meta.month) + '</h3>' +
                  '<span class="text-[10px] text-slate-400 font-mono">' + escapeHtml(meta.leadTheme) + '</span>' +
                '</div>' +
              '</div>' +
              '<span class="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-mono font-bold shrink-0">' + monthCount + ' Qs</span>' +
            '</div>' +

            '<div class="flex items-center gap-1.5 flex-wrap pt-1">' +
              meta.topics.slice(0, 4).map(function (tp) {
                return '<span class="px-2 py-0.5 rounded-md bg-slate-800/80 text-[10px] text-slate-300 font-medium">' + escapeHtml(tp) + '</span>';
              }).join('') +
              (meta.topics.length > 4 ? '<span class="text-[10px] text-slate-400 font-mono">+' + (meta.topics.length - 4) + ' more</span>' : '') +
            '</div>' +
          '</div>' +

          '<div class="pt-3 border-t border-slate-800 flex items-center justify-between gap-2 flex-wrap">' +
            '<button type="button" onclick="window.startMonthlyCaMock(\'' + meta.month + '\', \'exam\')" class="flex-1 py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition shadow-md shadow-emerald-500/10 cursor-pointer flex items-center justify-center gap-1.5 active:scale-95">' +
              '<span>▶️ Timed Mock</span>' +
            '</button>' +
            '<button type="button" onclick="window.startMonthlyCaMock(\'' + meta.month + '\', \'tutor\')" class="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-bold text-xs transition cursor-pointer" title="Tutor Practice Mode with instant explanations">' +
              '<span>💡 Tutor</span>' +
            '</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    renderCaFeedQuestions();
  }

  function renderCaFeedQuestions() {
    var feedList = document.getElementById('caQuestionsFeedList');
    var badge = document.getElementById('caFilteredCountBadge');
    if (!feedList) return;

    var questions = STATE.ca_pyqs || [];

    // Filter by selected month
    if (STATE.caArenaSelectedMonth && STATE.caArenaSelectedMonth !== 'all') {
      questions = questions.filter(function (q) { return q.month === STATE.caArenaSelectedMonth; });
    }

    // Filter by keyword query (Topic-First Ranked + Synonym-Aware)
    if (STATE.caArenaSearchQuery) {
      questions = smartUpscSearch(questions, STATE.caArenaSearchQuery, { scope: 'smart' });
    }

    if (badge) {
      badge.textContent = questions.length + ' Question' + (questions.length === 1 ? '' : 's');
    }

    if (questions.length === 0) {
      feedList.innerHTML = (
        '<div class="p-8 text-center text-slate-400 text-xs font-mono rounded-2xl bg-slate-950 border border-slate-800">' +
          'No matching current affairs questions found. Try resetting month filters or search term.' +
        '</div>'
      );
      return;
    }

    var letters = ['A', 'B', 'C', 'D'];
    if (!STATE.caDisplayedCount) STATE.caDisplayedCount = 30;
    if (!STATE.caSelectedAnswers) STATE.caSelectedAnswers = {};
    if (!STATE.caExpandedQuestions) STATE.caExpandedQuestions = new Set();

    var visibleQuestions = questions.slice(0, STATE.caDisplayedCount);

    feedList.innerHTML = visibleQuestions.map(function (q) {
      var selectedIdx = STATE.caSelectedAnswers[q.id];
      var hasAnswered = (selectedIdx !== undefined && selectedIdx !== null);
      var isExpanded = hasAnswered || STATE.caExpandedQuestions.has(q.id);

      return (
        '<div class="light-card p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-md flex flex-col gap-3.5 transition-all hover:border-slate-300 dark:hover:border-slate-700" id="ca-card-' + q.id + '">' +
          '<div class="flex items-center justify-between gap-2 flex-wrap border-b border-slate-200 dark:border-slate-800/80 pb-2.5">' +
            '<div class="flex items-center gap-2 flex-wrap">' +
              '<span class="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-[10px] font-black uppercase font-mono">' + escapeHtml(q.month) + '</span>' +
              '<span class="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-bold font-mono">' + escapeHtml(q.subject) + '</span>' +
              (q.sub_topic ? '<span class="px-2 py-0.5 rounded bg-blue-500/10 text-blue-700 dark:text-blue-400 text-[10px] font-mono">' + escapeHtml(q.sub_topic) + '</span>' : '') +
              (q.difficulty ? '<span class="px-2 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-400 text-[10px] font-bold font-mono">' + escapeHtml(q.difficulty) + '</span>' : '') +
            '</div>' +
            '<button type="button" data-qid="' + escapeHtml(q.id) + '" class="ca-solve-one-btn px-3 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500 text-emerald-700 dark:text-emerald-300 hover:text-slate-950 text-xs font-bold transition cursor-pointer flex items-center gap-1">' +
              '<span>🎯 Solve in Focus Player →</span>' +
            '</button>' +
          '</div>' +

          '<p class="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-pre-line leading-relaxed">' +
            escapeHtml(q.question_text) +
          '</p>' +

          '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">' +
            (q.options || []).map(function (opt, oIdx) {
              var isOfficial = isExpanded && (oIdx === q.correct_index);
              var isUserWrong = hasAnswered && (oIdx === selectedIdx) && (oIdx !== q.correct_index);
              var optCls = 'light-inner-box bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800/80 text-slate-800 dark:text-slate-300 hover:border-amber-500/60 hover:bg-amber-500/5';
              var badgeCls = 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200';
              var statusPill = '';
              if (isOfficial) {
                optCls = 'bg-emerald-500/10 border-emerald-500/60 text-emerald-950 dark:text-emerald-200 font-semibold ring-1 ring-emerald-500/30';
                badgeCls = 'bg-emerald-500 text-slate-950 font-black';
                statusPill = '<span class="ml-auto text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-400 bg-emerald-500/20 px-1.5 py-0.5 rounded shrink-0">Correct ✓</span>';
              } else if (isUserWrong) {
                optCls = 'bg-rose-500/10 border-rose-500/60 text-rose-950 dark:text-rose-200 ring-1 ring-rose-500/30';
                badgeCls = 'bg-rose-500 text-white font-black';
                statusPill = '<span class="ml-auto text-[10px] font-black uppercase text-rose-700 dark:text-rose-400 bg-rose-500/20 px-1.5 py-0.5 rounded shrink-0">Your Choice ✗</span>';
              }
              return (
                '<button type="button" data-qid="' + escapeHtml(q.id) + '" data-oidx="' + oIdx + '" class="ca-opt-btn text-left p-3 rounded-xl border text-xs flex items-start gap-2.5 transition-all cursor-pointer ' + optCls + '">' +
                  '<span class="w-5 h-5 rounded-md font-mono font-black flex items-center justify-center text-[10px] shrink-0 mt-0.5 ' + badgeCls + '">' + (letters[oIdx] || String.fromCharCode(65 + oIdx)) + '</span>' +
                  '<span class="flex-1 leading-relaxed">' + escapeHtml(opt) + '</span>' +
                  statusPill +
                '</button>'
              );
            }).join('') +
          '</div>' +

          (q.static_root ? (
            '<div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap text-xs">' +
              '<span class="text-amber-700 dark:text-amber-400 font-mono text-[11px] font-bold">🏛️ Static Root Concept:</span>' +
              '<span class="text-slate-700 dark:text-slate-300 text-[11px]">' + escapeHtml(q.static_root) + '</span>' +
            '</div>'
          ) : '') +

          '<div class="flex items-center justify-between gap-2 pt-1">' +
            '<button type="button" data-qid="' + escapeHtml(q.id) + '" class="ca-toggle-exp-btn text-xs font-bold text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300 flex items-center gap-1.5 cursor-pointer">' +
              '<span>' + (isExpanded ? '▲ Hide Answer &amp; Forensic Explanation' : '▼ 🧠 Check Answer &amp; Forensic Explanation') + '</span>' +
            '</button>' +
          '</div>' +

          '<div class="' + (isExpanded ? '' : 'hidden') + ' pt-1" id="ca-drawer-' + escapeHtml(q.id) + '">' +
            (isExpanded ? renderVaultDrawerContent(q) : '') +
          '</div>' +
        '</div>'
      );
    }).join('') + (questions.length > visibleQuestions.length ? (
      '<div class="flex justify-center py-3">' +
        '<button type="button" id="caLoadMoreBtn" class="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-md transition cursor-pointer">' +
          'Load More Questions (' + visibleQuestions.length + ' of ' + questions.length + ')' +
        '</button>' +
      '</div>'
    ) : '');

    if (!feedList.dataset.caBound) {
      feedList.dataset.caBound = '1';
      feedList.addEventListener('click', function (ev) {
        var solveBtn = ev.target.closest('.ca-solve-one-btn');
        if (solveBtn) {
          var qId = solveBtn.getAttribute('data-qid');
          var targetQ = (STATE.pyqMap && STATE.pyqMap[qId]) || (STATE.ca_pyqs || []).find(function (item) { return item.id === qId; });
          if (targetQ) {
            window.startPracticeWithSingleQuestion(targetQ);
          } else {
            showToast('Loading question into Focus Player...');
          }
          return;
        }
        var optBtn = ev.target.closest('.ca-opt-btn');
        if (optBtn) {
          var oqId = optBtn.getAttribute('data-qid');
          var oIdx = parseInt(optBtn.getAttribute('data-oidx'), 10);
          STATE.caSelectedAnswers[oqId] = oIdx;
          STATE.caExpandedQuestions.add(oqId);
          renderCaFeedQuestions();
          return;
        }
        var toggleBtn = ev.target.closest('.ca-toggle-exp-btn');
        if (toggleBtn) {
          var tqId = toggleBtn.getAttribute('data-qid');
          if (STATE.caExpandedQuestions.has(tqId)) {
            STATE.caExpandedQuestions.delete(tqId);
            delete STATE.caSelectedAnswers[tqId];
          } else {
            STATE.caExpandedQuestions.add(tqId);
          }
          renderCaFeedQuestions();
          return;
        }
        var loadMore = ev.target.closest('#caLoadMoreBtn');
        if (loadMore) {
          STATE.caDisplayedCount = (STATE.caDisplayedCount || 30) + 30;
          renderCaFeedQuestions();
        }
      });
    }
  }

  window.filterCaByMonth = function (month) {
    STATE.caArenaSelectedMonth = month;
    document.querySelectorAll('.ca-month-pill').forEach(function (pill) {
      if (pill.getAttribute('data-month') === month) {
        pill.className = 'ca-month-pill px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 shadow-md transition cursor-pointer';
      } else {
        pill.className = 'ca-month-pill px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 text-slate-300 hover:text-white transition cursor-pointer';
      }
    });
    renderCaFeedQuestions();
  };

  window.onCaFeedSearch = function (query) {
    STATE.caArenaSearchQuery = (query || '').trim();
    renderCaFeedQuestions();
  };

  window.startMonthlyCaMock = function (month, mode) {
    mode = mode || 'exam';
    var pool = (STATE.ca_pyqs || []).filter(function (q) { return q.month === month; });
    if (pool.length === 0) {
      showToast('No questions found for ' + month);
      return;
    }
    var targetCount = Math.min(15, pool.length);
    var durationMins = (mode === 'exam') ? 18 : Math.round(targetCount * 1.2);

    STATE.isExamMode = (mode === 'exam');
    STATE.isReviewMode = false;
    STATE.testAnswers = {};
    STATE.playerQuestions = shuffleArray(pool).slice(0, targetCount);
    STATE.playerIndex = 0;
    STATE.currentTest = {
      id: 'ca_mock_' + Date.now(),
      title: month + ' - Official CA Mock (' + targetCount + ' Qs)',
      format: 'current_affairs',
      durationSeconds: durationMins * 60,
      remainingSeconds: durationMins * 60,
      totalQuestions: targetCount,
      startTime: Date.now(),
      mode: mode
    };

    if (STATE.isExamMode) {
      startExamTimer();
    }
    switchViewMode('player');
    showToast('Launched ' + month + ' (' + targetCount + ' Qs · ' + (mode === 'exam' ? 'Exam Mode' : 'Tutor Mode') + ')');
  };

  async function ensureCaQuestionsLoaded() {
    if (STATE.ca_pyqs && STATE.ca_pyqs.length > 0) return STATE.ca_pyqs;
    try {
      const res = await fetchJsonCdn('/static/data/current_affairs_pyqs.json?v=20261206');
      if (res.ok) {
        STATE.ca_pyqs = await res.json();
        if (!STATE.pyqMap) STATE.pyqMap = {};
        STATE.ca_pyqs.forEach(function (q) {
          if (q && q.id) STATE.pyqMap[q.id] = q;
        });
      }
    } catch (e) {
      console.warn('Could not load CA questions:', e);
    }
    return STATE.ca_pyqs || [];
  }

  // Expose to window for resilient direct invocation
  window.switchViewMode = switchViewMode;

  window.switchVaultMode = function (mode) {
    STATE.vaultMode = mode;
    STATE.vaultDisplayedCount = STATE.vaultPageSize;
    if (mode === 'ca' && (!STATE.ca_pyqs || STATE.ca_pyqs.length === 0)) {
      ensureCaQuestionsLoaded().then(function () {
        renderPyqVault();
      });
      return;
    }
    renderPyqVault();
  };

  window.setVaultCaMonth = function (month) {
    STATE.vaultSelectedCaMonth = month;
    STATE.vaultDisplayedCount = STATE.vaultPageSize;
    renderPyqVault();
  };

  window.setVaultSubject = function (subj) {
    STATE.vaultSelectedSubject = subj;
    STATE.vaultDisplayedCount = STATE.vaultPageSize;
    renderPyqVault();
  };

  window.setVaultYear = function (year) {
    STATE.vaultSelectedYear = year;
    STATE.vaultDisplayedCount = STATE.vaultPageSize;
    renderPyqVault();
  };

  window.openCurrentAffairsArena = function (e) {
    if (e && e.preventDefault) e.preventDefault();
    switchViewMode('current_affairs');
    if (!STATE.ca_pyqs || STATE.ca_pyqs.length === 0) {
      ensureCaQuestionsLoaded().then(function () {
        renderCurrentAffairsArena();
      });
    }
  };

  window.__PRELIMS_ATLAS_BRIDGE__ = {
    getPyqMap: function () { return STATE.pyqMap || {}; },
    ensureCaLoaded: function () { return ensureCaQuestionsLoaded(); },
    launchDrill: function (pyqIds, caIds, title) {
      var map = STATE.pyqMap || {};
      var combined = [];
      (caIds || []).forEach(function (id) { if (map[id]) combined.push(map[id]); });
      (pyqIds || []).forEach(function (id) { if (map[id]) combined.push(map[id]); });
      if (combined.length === 0) {
        showToast('No linked questions found for this spot yet.');
        return;
      }
      STATE.playerQuestions = combined;
      STATE.playerIndex = 0;
      STATE.isExamMode = false;
      STATE.isReviewMode = false;
      STATE.currentTest = {
        id: 'atlas_' + Date.now(),
        title: title || 'Geo & Places-in-News Drill (' + combined.length + ' Qs)',
        mode: 'practice',
        totalQuestions: combined.length,
        startTime: Date.now()
      };
      STATE.testAnswers = {};
      combined.forEach(function (q) {
        if (STATE.answers[q.id] && STATE.answers[q.id].selectedIndex !== undefined) {
          STATE.testAnswers[q.id] = STATE.answers[q.id].selectedIndex;
        }
      });
      switchViewMode('player');
      showToast('🗺️ Launched ' + combined.length + ' Map Qs in Focus Mode');
    }
  };

  window.openGeoAtlas = function (e) {
    if (e && e.preventDefault) e.preventDefault();
    var side = document.getElementById('sidebarNav');
    var back = document.getElementById('mobileSidebarBackdrop');
    if (side && window.innerWidth < 768) side.classList.add('-translate-x-full');
    if (back) back.classList.add('hidden');
    switchViewMode('geo_atlas');
  };

  window.openDynamicCaGeneratorModal = function () {
    const modal = document.getElementById('dynamicCaGeneratorModal');
    if (modal) {
      const wasHidden = modal.classList.contains('hidden');
      modal.classList.remove('hidden');
      if (wasHidden) pushModalHistoryState('dynamicCaGeneratorModal');
    }
    const progressBox = document.getElementById('dynamicCaProgressBox');
    if (progressBox) progressBox.classList.add('hidden');
    const startBtn = document.getElementById('startDynamicCaBtn');
    if (startBtn) startBtn.disabled = false;
  };

  window.closeDynamicCaGeneratorModal = function () {
    const modal = document.getElementById('dynamicCaGeneratorModal');
    if (modal) modal.classList.add('hidden');
  };

  window.triggerDynamicCaGeneration = async function () {
    const monthSelect = document.getElementById('dynamicCaMonthSelect');
    const subjectSelect = document.getElementById('dynamicCaSubjectSelect');
    const countSelect = document.getElementById('dynamicCaCountSelect');
    const difficultySelect = document.getElementById('dynamicCaDifficultySelect');
    const topicInput = document.getElementById('dynamicCaCustomTopicInput');
    const progressBox = document.getElementById('dynamicCaProgressBox');
    const progressMsg = document.getElementById('dynamicCaProgressMsg');
    const startBtn = document.getElementById('startDynamicCaBtn');

    const month = monthSelect ? monthSelect.value : 'January 2026';
    const subject = subjectSelect ? subjectSelect.value : 'all';
    const count = countSelect ? parseInt(countSelect.value, 10) : 5;
    const difficulty = difficultySelect ? difficultySelect.value : 'Tough';
    const topic = topicInput ? topicInput.value.trim() : '';

    if (progressBox) progressBox.classList.remove('hidden');
    if (startBtn) startBtn.disabled = true;

    // Animated progress simulation
    const steps = [
      'Analyzing trusted UPSC news triggers (The Hindu, PIB, UNEP)...',
      'Reverse-engineering static roots (NCERT Class 11/12 & standard acts)...',
      'Synthesizing UPSC examiner distractors & Topper elimination traps...',
      'Verifying 4-option forensic keys & Mains linkages...'
    ];
    let stepIdx = 0;
    const progressTimer = setInterval(function () {
      stepIdx = (stepIdx + 1) % steps.length;
      if (progressMsg) progressMsg.textContent = steps[stepIdx];
    }, 2200);

    try {
      const formData = new FormData();
      formData.append('month', month);
      formData.append('subject', subject);
      formData.append('count', String(count));
      formData.append('difficulty', difficulty);
      if (topic) formData.append('topic', topic);

      const res = await fetch('/api/prelims/generate-dynamic-ca', {
        method: 'POST',
        body: formData
      });
      clearInterval(progressTimer);

      if (!res.ok) throw new Error('Server returned status ' + res.status);
      const data = await res.json();

      if (data.status === 'success' && Array.isArray(data.questions) && data.questions.length > 0) {
        if (!STATE.ca_pyqs) STATE.ca_pyqs = [];
        if (!STATE.pyqMap) STATE.pyqMap = {};

        // Prepend new questions
        data.questions.forEach(function (q) {
          STATE.ca_pyqs.unshift(q);
          STATE.pyqMap[q.id] = q;
        });

        window.closeDynamicCaGeneratorModal();
        showToast('Generated ' + data.questions.length + ' authentic UPSC questions dynamically!');
        renderCurrentAffairsArena();
        if (STATE.viewMode === 'vault') renderPyqVault();

        // Optional prompt to solve immediately
        if (confirm('Successfully synthesized ' + data.questions.length + ' fresh UPSC Reverse-Osmosis Questions!\n\nWould you like to practice them right now in the Timed Focus Player?')) {
          STATE.playerQuestions = data.questions;
          STATE.playerIndex = 0;
          STATE.isExamMode = false;
          STATE.isReviewMode = false;
          STATE.currentTest = {
            id: 'dyn_ca_' + Date.now(),
            title: month + ' Dynamic AI Cohort (' + data.questions.length + ' Qs)',
            format: 'current_affairs',
            durationSeconds: data.questions.length * 72,
            remainingSeconds: data.questions.length * 72,
            totalQuestions: data.questions.length,
            startTime: Date.now()
          };
          switchViewMode('player');
        }
      } else {
        alert(data.message || 'Failed to generate dynamic questions. Please verify API key configuration.');
      }
    } catch (err) {
      clearInterval(progressTimer);
      console.error('Error generating dynamic CA:', err);
      alert('Error generating questions: ' + err.message);
    } finally {
      if (progressBox) progressBox.classList.add('hidden');
      if (startBtn) startBtn.disabled = false;
    }
  };

  window.renderCurrentAffairsArena = renderCurrentAffairsArena;
  window.ensureCaQuestionsLoaded = ensureCaQuestionsLoaded;

  function _getPrelimsSessionId() {
    try {
      let sid = sessionStorage.getItem('cm_prelims_sid');
      if (!sid) {
        sid = 'pre_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36);
        sessionStorage.setItem('cm_prelims_sid', sid);
      }
      return sid;
    } catch (e) {
      return 'pre_session';
    }
  }

  function sendPrelimsHeartbeat(viewOverride) {
    try {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const mode = viewOverride || STATE.viewMode || 'dashboard';
      const labelMap = {
        dashboard: 'Prelims Radar: Overview',
        player: 'Prelims Radar: Practice Player',
        report: 'Prelims Radar: Mock Report',
        vault: 'Prelims Radar: 16-Yr PYQ Vault',
        mistakes: 'Prelims Radar: Mistakes Notebook',
        cutoff_ev: 'Prelims Radar: Cutoff EV Simulator',
        csat: 'Prelims Radar: CSAT Practice',
        current_affairs: 'Prelims Radar: Current Affairs',
        geo_atlas: 'Prelims Radar: Geo & Map Atlas',
        progress: 'Prelims Radar: Progress Tracker'
      };
      const payload = {
        email: (STATE.user && STATE.user.email) ? STATE.user.email : null,
        name: (STATE.user && STATE.user.name) ? STATE.user.name : (STATE.userName || null),
        current_view: labelMap[mode] || ('Prelims Radar: ' + mode),
        session_id: _getPrelimsSessionId()
      };
      fetch('/api/presence/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).catch(function () {});
    } catch (e) {}
  }

  // Mobile & Desktop Browser Back Button Seamless Navigation
  function closeTopOpenModalIfAny() {
    const modalIds = [
      'targetSprintModal',
      'mockGeneratorModal',
      'dynamicCaGeneratorModal',
      'questionPaletteModal',
      'submitConfirmModal',
      'exitPracticeConfirmModal',
      'freemiumGateModal'
    ];
    for (let i = 0; i < modalIds.length; i++) {
      const m = document.getElementById(modalIds[i]);
      if (m && !m.classList.contains('hidden')) {
        m.classList.add('hidden');
        return true;
      }
    }
    return false;
  }

  window.addEventListener('popstate', function (e) {
    // 1. If a modal is open, close it cleanly without leaving the current view
    if (closeTopOpenModalIfAny()) {
      return;
    }

    // 2. Navigate back to the exact previous Prelims section seamlessly
    const targetView = (e.state && e.state.prelimsView)
      ? e.state.prelimsView
      : (STATE.viewMode && STATE.viewMode !== 'dashboard' ? getPreviousSectionInfo().id : 'dashboard');

    if (targetView && targetView !== STATE.viewMode) {
      switchViewMode(targetView, true);
    }
  });

  // Initialize
  document.addEventListener('DOMContentLoaded', function () {
    loadPersistedState();
    initTheme();
    setupListeners();
    initQuestions();
    if (window.history && window.history.replaceState) {
      try {
        window.history.replaceState({ prelimsView: STATE.viewMode || 'dashboard' }, '', window.location.pathname + window.location.search);
      } catch (err) {}
    }
    sendPrelimsHeartbeat();
    setInterval(function () { sendPrelimsHeartbeat(); }, 45000);
  });

})();
