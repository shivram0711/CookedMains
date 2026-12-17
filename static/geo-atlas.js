(function () {
  'use strict';

  var ATLAS_DATA = { india: null, world: null, places: null, blocs: null, thematic: null, history: null, loaded: false, loading: false, blocsLoading: null, thematicLoading: null, historyLoading: null };
  var LAST_MOUNTED_SCOPE = null;
  var ATLAS_STATE = {
    atlasMode: 'geo',     // 'geo' | 'thematic' | 'history'
    scope: 'india',       // 'india' | 'world'
    layer: 'all',
    thematicTab: 'soils', // 'soils' | 'forests' | 'crops'
    thematicCatId: null,  // legend isolation filter
    historyLayer: 'all',  // 'all' | 'ivc' | 'ashoka' | 'buddhist_jain' | 'temples' | 'freedom'
    monthFilter: 'all',   // 'all' | 'only_news' | 'January 2026' .. 'November 2026'
    heatmapMode: false,
    gridOverlay: false,
    activeParallelId: null,
    activeBlocId: null,
    measureMode: false,
    measurePts: [],
    selectedPlaceId: null,
    selectedStateName: null,
    activeTab: 'facts',   // 'facts' | 'news' | 'pyqs'
    tx: 0,
    ty: 0,
    scale: 1,
    searchQuery: '',
    blindLabels: false,
    revealedIds: {}
  };

  var ATLAS_PROGRESS = (function () {
    try {
      var raw = JSON.parse(localStorage.getItem('cm_atlas_progress_v1') || '{}');
      return { mastered: raw.mastered || {}, revise: raw.revise || {} };
    } catch (_) {
      return { mastered: {}, revise: {} };
    }
  })();

  function saveAtlasProgress() {
    try { localStorage.setItem('cm_atlas_progress_v1', JSON.stringify(ATLAS_PROGRESS)); } catch (_) {}
  }

  var DRILL_STATE = {
    type: 'order',        // 'order' | 'blind' | 'pairs'
    deck: 'india_all',    // 'india_all' | 'peaks_passes' | 'parks_ramsar' | 'world' | 'history'
    score: 0,
    total: 0,
    streak: 0,
    question: null,
    userOrder: [],
    userPairs: {},
    activeLeftIdx: null,
    blindTap: null,
    checked: false
  };

  var LAYER_META = {
    rivers:         { label: 'Rivers',          color: '#0ea5e9', badgeBg: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',       icon: '〰️' },
    parks:          { label: 'Parks & TR',      color: '#10b981', badgeBg: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30', icon: '🐯' },
    ramsar:         { label: 'Ramsar Sites',    color: '#06b6d4', badgeBg: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30',     icon: '🦆' },
    passes:         { label: 'Passes & Ranges', color: '#f59e0b', badgeBg: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',  icon: '⛰️' },
    peaks:          { label: 'Mountain Peaks',  color: '#f97316', badgeBg: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30', icon: '🏔️' },
    ports_minerals: { label: 'Ports & Energy',  color: '#a855f7', badgeBg: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30', icon: '⚓' },
    chokepoints:    { label: 'Chokepoints',     color: '#f43f5e', badgeBg: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',     icon: '🚢' },
    seas_lakes:     { label: 'Seas & Lakes',    color: '#0ea5e9', badgeBg: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',       icon: '🌊' },
    currents:       { label: 'Ocean Currents',  color: '#06b6d4', badgeBg: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30',     icon: '🌀' },
    news_regions:   { label: '2026 News Spots', color: '#f59e0b', badgeBg: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30', icon: '📰' },
    ivc:            { label: 'IVC Sites',       color: '#f59e0b', badgeBg: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30', icon: '🏺' },
    mahajanapadas:  { label: '16 Mahajanapadas', color: '#eab308', badgeBg: 'bg-yellow-500/15 text-yellow-700 dark:text-yellow-300 border-yellow-500/30', icon: '👑' },
    ashoka:         { label: 'Ashokan Edicts',  color: '#0ea5e9', badgeBg: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',       icon: '📜' },
    buddhist_jain:  { label: 'Buddhist & Jain', color: '#10b981', badgeBg: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30', icon: '☸️' },
    temples:        { label: 'Temples & Caves', color: '#ec4899', badgeBg: 'bg-pink-500/15 text-pink-700 dark:text-pink-300 border-pink-500/30',    icon: '🛕' },
    factories:      { label: 'Trading Posts',   color: '#14b8a6', badgeBg: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30',    icon: '⛵' },
    freedom:        { label: 'Freedom Centres', color: '#6366f1', badgeBg: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30', icon: '🇮🇳' }
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function getBridge() {
    return window.__PRELIMS_ATLAS_BRIDGE__ || {
      getPyqMap: function () { return {}; },
      ensureCaLoaded: function () { return Promise.resolve([]); },
      launchDrill: function () {}
    };
  }

  function fetchAtlasCdnJson(localUrl) {
    var cleanPath = String(localUrl || '').split('?')[0];
    var isLocal = /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname || '');
    if (!isLocal && cleanPath.indexOf('/static/') === 0) {
      return fetch('https://cdn.jsdelivr.net/gh/shivram0711/CookedMains@main' + cleanPath)
        .then(function (r) {
          if (r && r.ok) return r.json();
          return fetch(localUrl).then(function (r2) { return r2.json(); });
        })
        .catch(function () {
          return fetch(localUrl).then(function (r2) { return r2.json(); });
        });
    }
    return fetch(localUrl).then(function (r) { return r.json(); });
  }

  async function ensureAtlasData() {
    if (ATLAS_DATA.loaded) return ATLAS_DATA;
    if (ATLAS_DATA.loading) return ATLAS_DATA.loading;

    ATLAS_DATA.loading = (async function () {
      var v = '?v=20261217_m5';
      var res = await Promise.all([
        fetchAtlasCdnJson('/static/data/atlas/india_states.json' + v),
        fetchAtlasCdnJson('/static/data/atlas/world_countries.json' + v),
        fetch('/static/data/atlas/places_atlas.json' + v).then(function (r) { return r.json(); }),
        getBridge().ensureCaLoaded().catch(function () { return []; })
      ]);
      ATLAS_DATA.india = res[0];
      ATLAS_DATA.world = res[1];
      ATLAS_DATA.places = res[2];
      ATLAS_DATA.loaded = true;
      return ATLAS_DATA;
    })();

    return ATLAS_DATA.loading;
  }

  function ensureBlocsData() {
    if (ATLAS_DATA.blocs) return Promise.resolve(ATLAS_DATA.blocs);
    if (ATLAS_DATA.blocsLoading) return ATLAS_DATA.blocsLoading;
    ATLAS_DATA.blocsLoading = fetchAtlasCdnJson('/static/data/atlas/world_blocs.json?v=20261217_m5')
      .then(function (d) { ATLAS_DATA.blocs = d; return d; })
      .catch(function () { ATLAS_DATA.blocsLoading = null; return null; });
    return ATLAS_DATA.blocsLoading;
  }

  function ensureThematicData() {
    if (ATLAS_DATA.thematic) return Promise.resolve(ATLAS_DATA.thematic);
    if (ATLAS_DATA.thematicLoading) return ATLAS_DATA.thematicLoading;
    ATLAS_DATA.thematicLoading = fetch('/static/data/atlas/thematic_india.json?v=20261217_m5')
      .then(function (r) { return r.json(); })
      .then(function (d) { ATLAS_DATA.thematic = d; return d; })
      .catch(function () { ATLAS_DATA.thematicLoading = null; return null; });
    return ATLAS_DATA.thematicLoading;
  }

  function ensureHistoryData() {
    if (ATLAS_DATA.history) return Promise.resolve(ATLAS_DATA.history);
    if (ATLAS_DATA.historyLoading) return ATLAS_DATA.historyLoading;
    ATLAS_DATA.historyLoading = fetch('/static/data/atlas/history_sites.json?v=20261217_m5')
      .then(function (r) { return r.json(); })
      .then(function (d) { ATLAS_DATA.history = d; return d; })
      .catch(function () { ATLAS_DATA.historyLoading = null; return null; });
    return ATLAS_DATA.historyLoading;
  }

  function getFilteredPlaces() {
    if (ATLAS_STATE.atlasMode === 'thematic') return [];
    var q = (ATLAS_STATE.searchQuery || '').trim().toLowerCase();
    if (ATLAS_STATE.atlasMode === 'history') {
      var hList = (ATLAS_DATA.history && ATLAS_DATA.history.places) || [];
      return hList.filter(function (p) {
        if (ATLAS_STATE.historyLayer !== 'all' && p.layer !== ATLAS_STATE.historyLayer) return false;
        if (q) {
          var dimTxt = (p.dimensions || []).map(function (d) { return d.key + ' ' + d.text; }).join(' ');
          var hay = (p.name + ' ' + p.region + ' ' + (p.states || []).join(' ') + ' ' + dimTxt + ' ' + (p.trap || '')).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });
    }
    if (!ATLAS_DATA.places) return [];
    return (ATLAS_DATA.places.places || []).filter(function (p) {
      if (p.scope !== ATLAS_STATE.scope) return false;
      if (ATLAS_STATE.layer !== 'all' && p.layer !== ATLAS_STATE.layer) return false;
      if (ATLAS_STATE.monthFilter === 'only_news') {
        if ((!p.ca_ids || p.ca_ids.length === 0) && (!p.news_months || p.news_months.length === 0) && !p.news_note) return false;
      } else if (ATLAS_STATE.monthFilter === 'only_revise') {
        if (!ATLAS_PROGRESS.revise[p.id]) return false;
      } else if (ATLAS_STATE.monthFilter === 'only_unmastered') {
        if (ATLAS_PROGRESS.mastered[p.id]) return false;
      } else if (ATLAS_STATE.monthFilter !== 'all') {
        if (!p.news_months || p.news_months.indexOf(ATLAS_STATE.monthFilter) === -1) return false;
      }
      if (q) {
        var dimTxt = (p.dimensions || []).map(function (d) { return d.key + ' ' + d.text; }).join(' ');
        var hay = (p.name + ' ' + p.region + ' ' + (p.states || []).join(' ') + ' ' + dimTxt + ' ' + (p.trap || '') + ' ' + (p.news_note || '')).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function getPlaceById(pid) {
    if (!pid) return null;
    if (ATLAS_STATE.atlasMode === 'history' && ATLAS_DATA.history) {
      return (ATLAS_DATA.history.places || []).find(function (p) { return p.id === pid; }) || null;
    }
    if (!ATLAS_DATA.places) return null;
    return (ATLAS_DATA.places.places || []).find(function (p) { return p.id === pid; }) || null;
  }

  function getLayerButtonsHtml() {
    if (ATLAS_STATE.atlasMode === 'drills') {
      var dTypes = [
        { k: 'order', label: 'N→S / W→E Order', icon: '🧭' },
        { k: 'blind', label: 'Blind-Map Tap', icon: '📍' },
        { k: 'pairs', label: 'UPSC Pair Match', icon: '🔗' }
      ];
      var btns = dTypes.map(function (t) {
        var act = DRILL_STATE.type === t.k;
        var cls = act
          ? 'bg-rose-500 text-white font-black border-rose-500 shadow-xs'
          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-rose-500/60';
        return '<button type="button" onclick="window.__GEO_ATLAS__.setDrillType(\'' + t.k + '\')" class="shrink-0 px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ' + cls + '">' +
          '<span>' + t.icon + '</span><span>' + esc(t.label) + '</span></button>';
      }).join('');
      var decks = [
        { k: 'india_all', label: '🇮🇳 Deck: All India' },
        { k: 'peaks_passes', label: '🏔️ Deck: Peaks & Passes' },
        { k: 'parks_ramsar', label: '🐯 Deck: Parks & Ramsar' },
        { k: 'world', label: '🌍 Deck: World Maps' },
        { k: 'history', label: '🏛️ Deck: History Sites' }
      ];
      var deckSel = '<select id="atlasDrillDeckSelect" onchange="window.__GEO_ATLAS__.setDrillDeck(this.value)" class="shrink-0 px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-extrabold border bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700 cursor-pointer">' +
        decks.map(function (dk) {
          return '<option value="' + dk.k + '"' + (DRILL_STATE.deck === dk.k ? ' selected' : '') + '>' + esc(dk.label) + '</option>';
        }).join('') + '</select>';
      return btns + deckSel;
    }
    if (ATLAS_STATE.atlasMode === 'thematic') {
      var tabs = [
        { k: 'soils', label: 'ICAR Soils', icon: '🪨' },
        { k: 'forests', label: 'ISFR Forests', icon: '🌲' },
        { k: 'crops', label: 'Cropping Belts', icon: '🌾' },
        { k: 'minerals', label: 'Critical Minerals', icon: '⛏️' }
      ];
      return tabs.map(function (t) {
        var active = ATLAS_STATE.thematicTab === t.k;
        var cls = active
          ? 'bg-emerald-500 text-slate-950 font-black border-emerald-500 shadow-xs'
          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-500/60';
        return '<button type="button" onclick="window.__GEO_ATLAS__.setThematicTab(\'' + t.k + '\')" class="shrink-0 px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ' + cls + '">' +
          '<span>' + t.icon + '</span><span>' + esc(t.label) + '</span></button>';
      }).join('');
    }
    if (ATLAS_STATE.atlasMode === 'history') {
      var hLayers = ['all', 'ivc', 'mahajanapadas', 'ashoka', 'buddhist_jain', 'temples', 'factories', 'freedom'];
      return hLayers.map(function (lk) {
        var active = ATLAS_STATE.historyLayer === lk;
        var meta = LAYER_META[lk] || { label: 'All History', icon: '🏛️' };
        var cls = active
          ? 'bg-amber-500 text-slate-950 font-black border-amber-500 shadow-xs'
          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-500/60';
        return '<button type="button" onclick="window.__GEO_ATLAS__.setHistoryLayer(\'' + lk + '\')" class="shrink-0 px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ' + cls + '">' +
          '<span>' + meta.icon + '</span><span>' + esc(meta.label) + '</span></button>';
      }).join('');
    }
    var layers = ATLAS_STATE.scope === 'india'
      ? ['all', 'rivers', 'parks', 'ramsar', 'passes', 'peaks', 'ports_minerals']
      : ['all', 'chokepoints', 'seas_lakes', 'peaks', 'currents', 'news_regions'];

    return layers.map(function (lk) {
      var active = ATLAS_STATE.layer === lk;
      var meta = LAYER_META[lk] || { label: 'All Layers', icon: '🗺️' };
      var cls = active
        ? 'bg-amber-500 text-slate-950 font-black border-amber-500 shadow-xs'
        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-500/60';
      return '<button type="button" onclick="window.__GEO_ATLAS__.setLayer(\'' + lk + '\')" class="shrink-0 px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ' + cls + '">' +
        '<span>' + meta.icon + '</span><span>' + esc(meta.label) + '</span></button>';
    }).join('');
  }

  function renderAtlasShell() {
    var root = document.getElementById('geoAtlasView');
    if (!root) return;

    var stats = (ATLAS_DATA.places && ATLAS_DATA.places.stats) || {};
    var monthOpts = [
      'all', 'only_news',
      'November 2026', 'October 2026', 'September 2026', 'August 2026',
      'July 2026', 'June 2026', 'May 2026', 'April 2026',
      'March 2026', 'February 2026', 'January 2026'
    ];

    root.innerHTML =
      '<div class="flex flex-col gap-3 sm:gap-4 min-w-0 w-full">' +
        // Top Header + Controls Bar
        '<div class="light-card min-w-0 w-full p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-3">' +
          '<div class="flex flex-col md:flex-row md:items-center justify-between gap-2.5">' +
            '<div class="flex items-center justify-between gap-2 flex-wrap">' +
              '<div class="flex items-center gap-2">' +
                '<span class="text-xl">🗺️</span>' +
                '<div>' +
                  '<div class="flex items-center gap-2 flex-wrap">' +
                    '<h2 class="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-tight">UPSC Geo &amp; Places-in-News Atlas</h2>' +
                    '<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">' + (stats.total_places || 79) + ' Verified Spots</span>' +
                    '<span id="atlasMasteryBadge" class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">✓ ' + Object.keys(ATLAS_PROGRESS.mastered).length + ' Mastered</span>' +
                  '</div>' +
                  '<p class="text-[11px] text-slate-500 dark:text-slate-400">Survey of India-aligned map • 2011–2026 PYQs + Jan–Nov 2026 Monthly Dossiers</p>' +
                '</div>' +
              '</div>' +
            '</div>' +

            // Mode + Scope + Overlay Switcher
            '<div class="flex items-center gap-1.5 flex-wrap">' +
              '<button type="button" id="atlasScopeIndiaBtn" onclick="window.__GEO_ATLAS__.setScope(\'india\')" class="px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-extrabold border transition cursor-pointer">🇮🇳 India Atlas</button>' +
              '<button type="button" id="atlasScopeWorldBtn" onclick="window.__GEO_ATLAS__.setScope(\'world\')" class="px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-extrabold border transition cursor-pointer">🌍 World</button>' +
              '<button type="button" id="atlasModeThematicBtn" onclick="window.__GEO_ATLAS__.setAtlasMode(\'thematic\')" class="px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-extrabold border transition cursor-pointer" title="ICAR Soils, ISFR Forests & Cropping Belts">🌾 Soils &amp; Forests</button>' +
              '<button type="button" id="atlasModeHistoryBtn" onclick="window.__GEO_ATLAS__.setAtlasMode(\'history\')" class="px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-extrabold border transition cursor-pointer" title="IVC, Ashokan Edicts, Buddhist/Jain, Temples & Freedom Sites">🏛️ History Sites</button>' +
              '<button type="button" id="atlasModeDrillsBtn" onclick="window.__GEO_ATLAS__.setAtlasMode(\'drills\')" class="px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-extrabold border transition cursor-pointer" title="Active-Recall N→S Ordering, Blind-Map Tap & Pair Match Drills">🎯 Map Drills</button>' +
              '<button type="button" id="atlasHeatmapBtn" onclick="window.__GEO_ATLAS__.toggleHeatmap()" class="px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-extrabold border transition cursor-pointer" title="Shade states by 2011–2026 UPSC PYQ density">🔥 Heatmap</button>' +
              '<button type="button" id="atlasGridBtn" onclick="window.__GEO_ATLAS__.toggleGridOverlay()" class="px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-extrabold border transition cursor-pointer" title="Overlay Tropic of Cancer, IST 82.5°E, Equator, IDL & Highlight States/Countries">🧭 Grid</button>' +
              '<select id="atlasBlocSelect" onchange="window.__GEO_ATLAS__.setBloc(this.value)" style="display:none" aria-label="Highlight World Geopolitical Bloc" class="px-2.5 py-1.5 min-h-[38px] rounded-xl text-xs font-extrabold border bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500/50">' +
                '<option value="">🌐 Blocs: Off</option>' +
                '<option value="brics">🌐 BRICS+ (10)</option>' +
                '<option value="quad">🌐 QUAD (4)</option>' +
                '<option value="sco">🌐 SCO (10)</option>' +
                '<option value="bimstec">🌐 BIMSTEC (7)</option>' +
                '<option value="asean">🌐 ASEAN (11)</option>' +
                '<option value="g20">🌐 G20 (+AU)</option>' +
                '<option value="g7">🌐 G7 (7)</option>' +
                '<option value="au">🌐 African Union (55)</option>' +
                '<option value="turkic">🌐 Turkic States (5)</option>' +
              '</select>' +
            '</div>' +
          '</div>' +

          // Search + Month Dossier Filter + Layer Pills
          '<div class="flex flex-col lg:flex-row lg:items-center gap-2">' +
            '<div class="relative flex-1 min-w-0">' +
              '<input id="atlasSearchInput" type="search" oninput="window.__GEO_ATLAS__.onSearch(this.value)" placeholder="Search river, national park, pass, Ramsar site, chokepoint, or state..." class="light-input w-full pl-9 pr-8 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/50">' +
              '<span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none">🔍</span>' +
              '<div id="atlasSearchDropdown" class="hidden absolute left-0 right-0 top-full mt-1 z-30 max-h-64 overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl divide-y divide-slate-100 dark:divide-slate-800"></div>' +
            '</div>' +

            '<div class="flex items-center gap-2 shrink-0">' +
              '<select id="atlasMonthSelect" onchange="window.__GEO_ATLAS__.setMonth(this.value)" class="light-input px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500/50">' +
                '<option value="only_revise">🔖 Revision Queue</option>' +
                '<option value="only_unmastered">🎯 Unmastered Only</option>' +
                monthOpts.map(function (m) {
                  var lbl = m === 'all' ? '📅 All Years + 2026 News' : (m === 'only_news' ? '📰 2026 News Places Only' : '📰 ' + m);
                  return '<option value="' + esc(m) + '"' + (m === 'all' ? ' selected' : '') + '>' + esc(lbl) + '</option>';
                }).join('') +
              '</select>' +
            '</div>' +
          '</div>' +

          // Horizontal Scroll Layer Ribbon (Zero overlap on mobile!)
          '<div id="atlasLayerRibbon" class="flex items-center gap-1.5 w-full min-w-0 overflow-x-auto pb-0.5 scrollbar-none">' +
            getLayerButtonsHtml() +
          '</div>' +
        '</div>' +

        // Main Split Workspace: Map (Left 60% desktop / Top 48dvh mobile) + Docked Forensic Dossier (Right 40% desktop / Bottom mobile)
        '<div class="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 items-stretch min-w-0 w-full">' +
          // Map Viewport Container
          '<div class="lg:col-span-7 min-w-0 w-full relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-sky-50/70 dark:bg-[#071122] shadow-sm h-[48dvh] min-h-[320px] max-h-[540px] lg:h-[min(640px,calc(100vh-15rem))] lg:min-h-[460px] lg:max-h-[640px] select-none">' +
            '<div id="atlasMapStage" class="w-full h-full relative cursor-grab active:cursor-grabbing" style="touch-action: none;">' +
              '<svg id="atlasSvg" class="w-full h-full block" preserveAspectRatio="xMidYMid meet">' +
                '<defs>' +
                  '<filter id="atlasGlow" x="-30%" y="-30%" width="160%" height="160%">' +
                    '<feGaussianBlur stdDeviation="2.5" result="blur"/>' +
                    '<feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>' +
                  '</filter>' +
                '</defs>' +
                '<g id="atlasViewportGroup" transform="translate(0 0) scale(1)">' +
                  '<g id="atlasBasePolygons"></g>' +
                  '<g id="atlasGridLayer"></g>' +
                  '<g id="atlasRiversLayer"></g>' +
                  '<g id="atlasPinsLayer"></g>' +
                  '<g id="atlasLabelsLayer"></g>' +
                  '<g id="atlasMeasureLayer"></g>' +
                '</g>' +
              '</svg>' +
            '</div>' +

            // Top-Left Active Filter Count Chip (compact, never blocks Northeast/J&K)
            '<div id="atlasHudBadge" class="pointer-events-none absolute top-2.5 left-2.5 z-10 px-2.5 py-1 rounded-lg bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-[11px] font-mono font-bold text-slate-700 dark:text-slate-200 shadow-xs backdrop-blur-xs"></div>' +

            // Optional Geodesic Distance Readout Chip (visible only in Measure Mode)
            '<div id="atlasMeasureHud" class="hidden absolute top-11 left-2.5 z-10 px-2.5 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-[11px] font-mono font-black shadow-md flex items-center gap-2"></div>' +

            // Bottom-Left Attribution & Pan Hint Strip
            '<div class="pointer-events-none absolute bottom-2 left-2.5 z-10 px-2 py-0.5 rounded bg-white/85 dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-800 text-[9px] sm:text-[10px] font-mono text-slate-500 dark:text-slate-400">Survey of India POV • Drag or scroll (when zoomed) to pan</div>' +

            // Top-Right Zoom & Distance Ruler Controls (44x44px minimum touch targets with 8px gap)
            '<div class="absolute top-2.5 right-2.5 z-10 flex flex-col gap-2">' +
              '<button type="button" onclick="window.__GEO_ATLAS__.zoomBy(1.4)" aria-label="Zoom in" class="w-11 h-11 rounded-xl bg-white/95 dark:bg-slate-900/95 hover:bg-amber-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-black text-lg shadow-md flex items-center justify-center cursor-pointer active:scale-95 transition">+</button>' +
              '<button type="button" onclick="window.__GEO_ATLAS__.zoomBy(0.72)" aria-label="Zoom out" class="w-11 h-11 rounded-xl bg-white/95 dark:bg-slate-900/95 hover:bg-amber-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-black text-lg shadow-md flex items-center justify-center cursor-pointer active:scale-95 transition">−</button>' +
              '<button type="button" onclick="window.__GEO_ATLAS__.resetView()" aria-label="Reset map view" class="w-11 h-11 rounded-xl bg-white/95 dark:bg-slate-900/95 hover:bg-amber-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-sm shadow-md flex items-center justify-center cursor-pointer active:scale-95 transition" title="Reset View">⤢</button>' +
              '<button type="button" id="atlasMeasureBtn" onclick="window.__GEO_ATLAS__.toggleMeasureMode()" aria-label="Measure geodesic distance" class="w-11 h-11 rounded-xl bg-white/95 dark:bg-slate-900/95 hover:bg-amber-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-base shadow-md flex items-center justify-center cursor-pointer active:scale-95 transition" title="Measure Distance & Bearing (km / nm)">📏</button>' +
              '<button type="button" id="atlasBlindBtn" onclick="window.__GEO_ATLAS__.toggleBlindLabels()" aria-label="Toggle blind map labels" class="w-11 h-11 rounded-xl bg-white/95 dark:bg-slate-900/95 hover:bg-amber-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-base shadow-md flex items-center justify-center cursor-pointer active:scale-95 transition" title="Blind Labels: Hide labels & tap any pin to reveal">👁️</button>' +
              '<button type="button" id="atlasExportBtn" onclick="window.__GEO_ATLAS__.exportMapPng()" aria-label="Export map PNG" class="w-11 h-11 rounded-xl bg-white/95 dark:bg-slate-900/95 hover:bg-amber-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-base shadow-md flex items-center justify-center cursor-pointer active:scale-95 transition" title="Download Current Map View as PNG">📷</button>' +
            '</div>' +
          '</div>' +

          // Docked Forensic Dossier Panel (Never overlaps map!)
          '<div id="atlasDossierPanel" class="lg:col-span-5 min-w-0 w-full light-card rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col overflow-hidden min-h-[440px] max-h-[75dvh] lg:h-[min(780px,calc(100vh-9.5rem))] lg:min-h-[580px] lg:max-h-[820px]"></div>' +
        '</div>' +

        // Crawlable Concise SEO Guide & Internal Linking Strip (Below Fold — Zero Impact on Viewport Workspace)
        '<section id="geoAtlasSeoGuide" class="light-card mt-2 p-4 sm:p-5 rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 space-y-2">' +
          '<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">' +
            '<h3 class="text-sm font-extrabold text-slate-900 dark:text-white">UPSC Prelims Geography Mapping &amp; 2026 Places-in-News Reference</h3>' +
            '<div class="flex flex-wrap gap-2 text-[11px] font-bold">' +
              '<a href="/prelims/geography" class="text-amber-600 dark:text-amber-400 hover:underline">Geography PYQs</a>' +
              '<span>•</span>' +
              '<a href="/prelims/environment" class="text-amber-600 dark:text-amber-400 hover:underline">Environment PYQs</a>' +
              '<span>•</span>' +
              '<a href="/prelims/pyqs" class="text-amber-600 dark:text-amber-400 hover:underline">2011–2026 Vault</a>' +
            '</div>' +
          '</div>' +
          '<p class="leading-relaxed">Master high-yield UPSC CSE Prelims mapping across <strong>31 separate Indian River systems</strong> (with 56 mapped Left/Right bank tributaries), <strong>39 National Parks &amp; Tiger Reserves</strong>, <strong>21 Ramsar Wetlands</strong>, <strong>11 Mountain Passes &amp; Peninsular Ranges</strong>, <strong>12 Ports &amp; Critical Mineral belts</strong>, and <strong>30 World Chokepoints, Seas &amp; 2026 News Hotspots</strong>. Use <strong>Spatial Grid</strong> to highlight Tropic of Cancer (8 states), IST 82°30\'E (5 states), and Equator (13 countries), or inspect geopolitical blocs (BRICS+, QUAD, SCO, BIMSTEC, ASEAN, G20).</p>' +
        '</section>' +
      '</div>';

    LAST_MOUNTED_SCOPE = null;
    bindMapGestures();
  }

  function updateToggleButtons() {
    var inBtn = document.getElementById('atlasScopeIndiaBtn');
    var wdBtn = document.getElementById('atlasScopeWorldBtn');
    var thBtn = document.getElementById('atlasModeThematicBtn');
    var hiBtn = document.getElementById('atlasModeHistoryBtn');
    var drBtn = document.getElementById('atlasModeDrillsBtn');
    var hmBtn = document.getElementById('atlasHeatmapBtn');
    var grBtn = document.getElementById('atlasGridBtn');
    var blSel = document.getElementById('atlasBlocSelect');
    var msBtn = document.getElementById('atlasMeasureBtn');
    var blBtn = document.getElementById('atlasBlindBtn');
    var ribbon = document.getElementById('atlasLayerRibbon');
    var activeCls = 'bg-amber-500 text-slate-950 border-amber-500 shadow-xs';
    var idleCls = 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-500/60';
    var isGeo = ATLAS_STATE.atlasMode === 'geo';
    if (inBtn) inBtn.className = 'px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-extrabold border transition cursor-pointer ' + (isGeo && ATLAS_STATE.scope === 'india' ? activeCls : idleCls);
    if (wdBtn) wdBtn.className = 'px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-extrabold border transition cursor-pointer ' + (isGeo && ATLAS_STATE.scope === 'world' ? activeCls : idleCls);
    if (thBtn) thBtn.className = 'px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-extrabold border transition cursor-pointer ' + (ATLAS_STATE.atlasMode === 'thematic' ? 'bg-emerald-500 text-slate-950 border-emerald-500 shadow-xs' : idleCls);
    if (hiBtn) hiBtn.className = 'px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-extrabold border transition cursor-pointer ' + (ATLAS_STATE.atlasMode === 'history' ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-xs' : idleCls);
    if (drBtn) drBtn.className = 'px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-extrabold border transition cursor-pointer ' + (ATLAS_STATE.atlasMode === 'drills' ? 'bg-rose-500 text-white border-rose-500 shadow-xs' : idleCls);
    if (hmBtn) {
      var hmCls = ATLAS_STATE.heatmapMode
        ? 'bg-rose-500 text-white border-rose-500 shadow-xs'
        : idleCls;
      hmBtn.className = 'px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-extrabold border transition cursor-pointer ' + hmCls;
      hmBtn.style.display = (isGeo && ATLAS_STATE.scope === 'india') ? '' : 'none';
    }
    if (grBtn) {
      var grCls = ATLAS_STATE.gridOverlay
        ? 'bg-sky-500 text-slate-950 border-sky-500 shadow-xs'
        : idleCls;
      grBtn.className = 'px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-extrabold border transition cursor-pointer ' + grCls;
      grBtn.style.display = isGeo ? '' : 'none';
    }
    if (blSel) {
      blSel.style.display = (isGeo && ATLAS_STATE.scope === 'world') ? '' : 'none';
      blSel.value = ATLAS_STATE.activeBlocId || '';
    }
    if (msBtn) {
      msBtn.className = ATLAS_STATE.measureMode
        ? 'w-11 h-11 rounded-xl bg-amber-500 text-slate-950 border border-amber-500 font-bold text-base shadow-md flex items-center justify-center cursor-pointer active:scale-95 transition'
        : 'w-11 h-11 rounded-xl bg-white/95 dark:bg-slate-900/95 hover:bg-amber-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-base shadow-md flex items-center justify-center cursor-pointer active:scale-95 transition';
    }
    if (blBtn) {
      blBtn.className = ATLAS_STATE.blindLabels
        ? 'w-11 h-11 rounded-xl bg-sky-500 text-slate-950 border border-sky-500 font-bold text-base shadow-md flex items-center justify-center cursor-pointer active:scale-95 transition'
        : 'w-11 h-11 rounded-xl bg-white/95 dark:bg-slate-900/95 hover:bg-amber-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-base shadow-md flex items-center justify-center cursor-pointer active:scale-95 transition';
    }
    if (ribbon) ribbon.innerHTML = getLayerButtonsHtml();
  }

  function applyTransform() {
    var vp = document.getElementById('atlasViewportGroup');
    if (vp) {
      vp.setAttribute('transform', 'translate(' + ATLAS_STATE.tx.toFixed(1) + ' ' + ATLAS_STATE.ty.toFixed(1) + ') scale(' + ATLAS_STATE.scale.toFixed(3) + ')');
    }
  }

  function getSvgViewSize() {
    var data = ATLAS_STATE.scope === 'india' ? ATLAS_DATA.india : ATLAS_DATA.world;
    var vb = (data && data.viewBox) || [0, 0, 800, 880];
    return { w: vb[2], h: vb[3] };
  }

  function focusOnPoint(x, y, targetScale) {
    var sz = getSvgViewSize();
    var s = Math.max(1.2, Math.min(4.8, targetScale || 2.3));
    ATLAS_STATE.scale = s;
    ATLAS_STATE.tx = (sz.w / 2) - x * s;
    ATLAS_STATE.ty = (sz.h / 2) - y * s;
    clampTransform();
    applyTransform();
    renderMarkersAndLabels();
  }

  function focusOnBbox(bbox) {
    if (!bbox || bbox.length < 4) return;
    var sz = getSvgViewSize();
    var bw = Math.max(25, bbox[2] - bbox[0]);
    var bh = Math.max(25, bbox[3] - bbox[1]);
    var cx = (bbox[0] + bbox[2]) / 2;
    var cy = (bbox[1] + bbox[3]) / 2;
    var fitScale = Math.min(3.8, Math.max(1.3, Math.min((sz.w * 0.6) / bw, (sz.h * 0.6) / bh)));
    ATLAS_STATE.scale = fitScale;
    ATLAS_STATE.tx = (sz.w / 2) - cx * fitScale;
    ATLAS_STATE.ty = (sz.h / 2) - cy * fitScale;
    clampTransform();
    applyTransform();
    renderMarkersAndLabels();
  }

  function clampTransform() {
    var sz = getSvgViewSize();
    var s = ATLAS_STATE.scale;
    var pad = 160;
    var minTx = sz.w * (1 - s) - pad;
    var maxTx = pad;
    var minTy = sz.h * (1 - s) - pad;
    var maxTy = pad;
    ATLAS_STATE.tx = Math.max(minTx, Math.min(maxTx, ATLAS_STATE.tx));
    ATLAS_STATE.ty = Math.max(minTy, Math.min(maxTy, ATLAS_STATE.ty));
  }

  function getHeatmapFill(stateName, isDark) {
    var hm = (ATLAS_DATA.places && ATLAS_DATA.places.state_heatmap && ATLAS_DATA.places.state_heatmap[stateName]) || { pyqs: 0 };
    var c = hm.pyqs || 0;
    if (c >= 40) return isDark ? '#b45309' : '#f59e0b';
    if (c >= 25) return isDark ? '#92400e' : '#fbbf24';
    if (c >= 12) return isDark ? '#78350f' : '#fde68a';
    if (c >= 1)  return isDark ? '#1e293b' : '#fef3c7';
    return isDark ? '#0f172a' : '#f1f5f9';
  }

  function projLonToX(lon, proj) {
    return ((lon - proj.lonMin) / (proj.lonMax - proj.lonMin)) * proj.w;
  }

  function projLatToY(lat, proj) {
    var rad = (lat * Math.PI) / 180;
    var my = Math.log(Math.tan(Math.PI / 4 + rad / 2));
    return ((proj.myMax - my) / (proj.myMax - proj.myMin)) * proj.h;
  }

  function renderGridOverlay() {
    var gridG = document.getElementById('atlasGridLayer');
    if (!gridG) return;
    if (!ATLAS_STATE.gridOverlay) {
      gridG.innerHTML = '';
      return;
    }

    var data = ATLAS_STATE.scope === 'india' ? ATLAS_DATA.india : ATLAS_DATA.world;
    var proj = data && data.proj;
    if (!proj) { gridG.innerHTML = ''; return; }

    var isDark = document.documentElement.classList.contains('dark');
    var invS = 1 / Math.max(0.8, Math.pow(ATLAS_STATE.scale, 0.65));
    var halo = isDark ? '#071122' : '#ffffff';
    var fs = (9.5 * invS).toFixed(1);
    var fsSm = (8.3 * invS).toFixed(1);
    var sw = (1.5 * invS).toFixed(2);
    var swFine = (1.0 * invS).toFixed(2);
    var dash = (5 * invS).toFixed(1) + ' ' + (4 * invS).toFixed(1);
    var dashFine = (3 * invS).toFixed(1) + ' ' + (4 * invS).toFixed(1);
    var out = [];

    function lineLabel(x, y, txt, col, anchor) {
      return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '"' + (anchor ? ' text-anchor="' + anchor + '"' : '') +
        ' font-size="' + fs + '" font-weight="800" fill="' + col + '" stroke="' + halo + '" stroke-width="' + (2.6 * invS).toFixed(1) + '" paint-order="stroke" class="pointer-events-none select-none">' + esc(txt) + '</text>';
    }

    if (ATLAS_STATE.scope === 'india') {
      var yTropic = projLatToY(23.5, proj);
      var yRajArun = projLatToY(28.0, proj);
      var y10 = projLatToY(10.0, proj);
      var y8 = projLatToY(8.0, proj);
      var y6 = projLatToY(6.2, proj);
      var xIST = projLonToX(82.5, proj);
      var xDelhi = projLonToX(77.21, proj);

      // Tropic of Cancer (23.5°N)
      out.push('<line x1="12" y1="' + yTropic.toFixed(1) + '" x2="' + (proj.w - 14) + '" y2="' + yTropic.toFixed(1) + '" stroke="#f59e0b" stroke-width="' + sw + '" stroke-dasharray="' + dash + '"/>');
      out.push(lineLabel(22, yTropic - 8 * invS, '23°30\'N Tropic of Cancer (8 States W→E)', isDark ? '#fbbf24' : '#b45309'));

      // 28°N Latitude Check (Northern Rajasthan <-> Arunachal Pradesh)
      out.push('<line x1="80" y1="' + yRajArun.toFixed(1) + '" x2="' + (proj.w - 18) + '" y2="' + yRajArun.toFixed(1) + '" stroke="#10b981" stroke-width="' + swFine + '" stroke-dasharray="' + dashFine + '" opacity="0.85"/>');
      out.push(lineLabel(proj.w - 22, yRajArun - 5 * invS, '28°N Lat: N. Rajasthan ↔ Arunachal', isDark ? '#34d399' : '#047857', 'end'));

      // IST 82°30'E Meridian
      out.push('<line x1="' + xIST.toFixed(1) + '" y1="30" x2="' + xIST.toFixed(1) + '" y2="' + (proj.h - 24) + '" stroke="#0ea5e9" stroke-width="' + sw + '" stroke-dasharray="' + dash + '"/>');
      out.push(lineLabel(xIST + 6 * invS, 54, '82°30\'E IST (+5:30) • 5 States', isDark ? '#38bdf8' : '#0369a1'));

      // Delhi–Bhopal–Bengaluru 77.2°E Meridian Alignment
      out.push('<line x1="' + xDelhi.toFixed(1) + '" y1="185" x2="' + xDelhi.toFixed(1) + '" y2="' + (proj.h - 85) + '" stroke="#a855f7" stroke-width="' + swFine + '" stroke-dasharray="' + dashFine + '" opacity="0.9"/>');

      // Intersection marker (Tropic of Cancer × IST in Chhattisgarh)
      out.push('<circle cx="' + xIST.toFixed(1) + '" cy="' + yTropic.toFixed(1) + '" r="' + (4.5 * invS).toFixed(1) + '" fill="#ef4444" stroke="' + halo + '" stroke-width="' + (1.4 * invS).toFixed(1) + '"/>');

      // Maritime Channels (Bay of Bengal & Arabian Sea) — positioned cleanly in open water
      var xAndL = projLonToX(90.3, proj), xAndR = projLonToX(96.6, proj);
      out.push('<line x1="' + xAndL.toFixed(1) + '" y1="' + y10.toFixed(1) + '" x2="' + xAndR.toFixed(1) + '" y2="' + y10.toFixed(1) + '" stroke="#06b6d4" stroke-width="' + sw + '" stroke-dasharray="' + dashFine + '"/>');
      out.push(lineLabel(xAndL - 5 * invS, y10 + 3 * invS, '10° Ch (L. Andaman | Car Nicobar)', isDark ? '#22d3ee' : '#0e7490', 'end'));

      var yDuncan = projLatToY(11.1, proj);
      out.push('<line x1="' + projLonToX(91.0, proj).toFixed(1) + '" y1="' + yDuncan.toFixed(1) + '" x2="' + projLonToX(95.2, proj).toFixed(1) + '" y2="' + yDuncan.toFixed(1) + '" stroke="#06b6d4" stroke-width="' + swFine + '" stroke-dasharray="' + dashFine + '"/>');
      out.push(lineLabel(projLonToX(90.7, proj), yDuncan + 2 * invS, 'Duncan Passage', isDark ? '#67e8f9' : '#0e7490', 'end'));

      out.push('<line x1="' + projLonToX(91.5, proj).toFixed(1) + '" y1="' + y6.toFixed(1) + '" x2="' + projLonToX(96.8, proj).toFixed(1) + '" y2="' + y6.toFixed(1) + '" stroke="#f43f5e" stroke-width="' + sw + '" stroke-dasharray="' + dashFine + '"/>');
      out.push(lineLabel(projLonToX(91.2, proj), y6 + 2 * invS, '6° / Great Ch (Nicobar | Sumatra)', isDark ? '#fb7185' : '#be123c', 'end'));

      var xLakL = projLonToX(70.5, proj), xLakR = projLonToX(75.5, proj);
      out.push('<line x1="' + xLakL.toFixed(1) + '" y1="' + y8.toFixed(1) + '" x2="' + xLakR.toFixed(1) + '" y2="' + y8.toFixed(1) + '" stroke="#06b6d4" stroke-width="' + swFine + '" stroke-dasharray="' + dashFine + '"/>');
      out.push(lineLabel(xLakL - 2 * invS, y8 - 6 * invS, '8° Ch (Minicoy–Maldives) | 9° Ch (Lakshadweep)', isDark ? '#22d3ee' : '#0e7490'));

      // City Longitude Reference Dots & Extreme Compass Points
      var gridPts = [
        { label: 'Delhi 77.2°E', lat: 28.61, lon: 77.21, col: '#a855f7', dx: -8, dy: 3, align: 'end' },
        { label: 'Bhopal 77.4°E', lat: 23.25, lon: 77.41, col: '#a855f7', dx: -8, dy: 3, align: 'end' },
        { label: 'Bengaluru 77.6°E', lat: 12.97, lon: 77.59, col: '#a855f7', dx: -8, dy: 3, align: 'end' },
        { label: 'Hyderabad 78.5°E', lat: 17.38, lon: 78.48, col: '#94a3b8', dx: 8, dy: 3, align: 'start' },
        { label: 'Nagpur 79.1°E', lat: 21.15, lon: 79.09, col: '#94a3b8', dx: 8, dy: 3, align: 'start' },
        { label: 'Ghuar Mota 68.1°E', lat: 23.62, lon: 68.12, col: '#f59e0b', dx: 4, dy: 14, align: 'start' },
        { label: 'Kibithu 97.4°E', lat: 28.28, lon: 97.42, col: '#f59e0b', dx: -6, dy: 12, align: 'end' }
      ];
      gridPts.forEach(function (pt) {
        var px = projLonToX(pt.lon, proj), py = projLatToY(pt.lat, proj);
        out.push('<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="' + (3.6 * invS).toFixed(1) + '" fill="' + pt.col + '" stroke="' + halo + '" stroke-width="' + (1.2 * invS).toFixed(1) + '"/>');
        out.push('<text x="' + (px + pt.dx * invS).toFixed(1) + '" y="' + (py + (pt.dy || 3) * invS).toFixed(1) + '" text-anchor="' + pt.align + '" font-size="' + fsSm + '" font-weight="700" fill="' + (isDark ? '#e2e8f0' : '#1e293b') + '" stroke="' + halo + '" stroke-width="' + (2.3 * invS).toFixed(1) + '" paint-order="stroke" class="pointer-events-none select-none">' + esc(pt.label) + '</text>');
      });
    } else {
      // World Spatial Grid: Equator, Tropics, Arctic Circle, Prime Meridian, IDL (Anadyr vs Nome)
      var yEq = projLatToY(0, proj);
      var yCan = projLatToY(23.5, proj);
      var yCap = projLatToY(-23.5, proj);
      var yArc = projLatToY(66.5, proj);
      var xPM = projLonToX(0, proj);

      out.push('<line x1="0" y1="' + yEq.toFixed(1) + '" x2="' + proj.w + '" y2="' + yEq.toFixed(1) + '" stroke="#f59e0b" stroke-width="' + sw + '" stroke-dasharray="' + dash + '"/>');
      out.push(lineLabel(16, yEq - 5 * invS, '0° Equator (13 Countries • Lake Victoria, Congo ×2)', isDark ? '#fbbf24' : '#b45309'));

      out.push('<line x1="0" y1="' + yCan.toFixed(1) + '" x2="' + proj.w + '" y2="' + yCan.toFixed(1) + '" stroke="#0ea5e9" stroke-width="' + swFine + '" stroke-dasharray="' + dashFine + '" opacity="0.85"/>');
      out.push(lineLabel(16, yCan - 4 * invS, '23°30\'N Tropic of Cancer (June 21 Overhead • Mahi River ×2)', isDark ? '#38bdf8' : '#0369a1'));

      out.push('<line x1="0" y1="' + yCap.toFixed(1) + '" x2="' + proj.w + '" y2="' + yCap.toFixed(1) + '" stroke="#10b981" stroke-width="' + swFine + '" stroke-dasharray="' + dashFine + '" opacity="0.85"/>');
      out.push(lineLabel(16, yCap - 4 * invS, '23°30\'S Tropic of Capricorn (Dec 22 Overhead • Limpopo ×2)', isDark ? '#34d399' : '#047857'));

      out.push('<line x1="0" y1="' + yArc.toFixed(1) + '" x2="' + proj.w + '" y2="' + yArc.toFixed(1) + '" stroke="#94a3b8" stroke-width="' + swFine + '" stroke-dasharray="' + dashFine + '" opacity="0.7"/>');
      out.push(lineLabel(16, yArc - 4 * invS, '66°30\'N Arctic Circle (>24h Sun on June 21)', isDark ? '#cbd5e1' : '#475569'));

      out.push('<line x1="' + xPM.toFixed(1) + '" y1="0" x2="' + xPM.toFixed(1) + '" y2="' + proj.h + '" stroke="#a855f7" stroke-width="' + swFine + '" stroke-dasharray="' + dashFine + '" opacity="0.85"/>');
      out.push(lineLabel(xPM + 6 * invS, 22, '0° Prime Meridian (GMT)', isDark ? '#c084fc' : '#7e22ce'));

      // International Date Line edges (180°E / 180°W): Anadyr vs Nome (2025-q097)
      out.push('<line x1="997" y1="20" x2="997" y2="' + (proj.h - 20) + '" stroke="#f43f5e" stroke-width="' + sw + '" stroke-dasharray="' + dash + '"/>');
      out.push('<line x1="3" y1="20" x2="3" y2="' + (proj.h - 20) + '" stroke="#f43f5e" stroke-width="' + sw + '" stroke-dasharray="' + dash + '"/>');
      out.push(lineLabel(proj.w - 10, projLatToY(64.7, proj) - 6 * invS, '180° IDL: Anadyr (Siberia, +1 Day Ahead)', isDark ? '#fb7185' : '#be123c', 'end'));
      out.push(lineLabel(10, projLatToY(64.5, proj) - 6 * invS, '180° IDL: Nome (Alaska)', isDark ? '#fb7185' : '#be123c'));
    }

    gridG.innerHTML = out.join('');
  }

  function getActiveParallelObj() {
    if (!ATLAS_STATE.activeParallelId || !ATLAS_DATA.blocs || !ATLAS_DATA.blocs.parallels) return null;
    var list = ATLAS_DATA.blocs.parallels[ATLAS_STATE.scope] || [];
    return list.find(function (p) { return p.id === ATLAS_STATE.activeParallelId; }) || null;
  }

  function getActiveBlocObj() {
    if (ATLAS_STATE.scope !== 'world' || !ATLAS_STATE.activeBlocId || !ATLAS_DATA.blocs || !ATLAS_DATA.blocs.blocs) return null;
    return ATLAS_DATA.blocs.blocs.find(function (b) { return b.id === ATLAS_STATE.activeBlocId; }) || null;
  }

  function renderMapGeometry() {
    var svg = document.getElementById('atlasSvg');
    var baseG = document.getElementById('atlasBasePolygons');
    if (!svg || !baseG) return;

    var data = ATLAS_STATE.scope === 'india' ? ATLAS_DATA.india : ATLAS_DATA.world;
    if (!data) return;

    var vb = data.viewBox;
    svg.setAttribute('viewBox', vb.join(' '));
    var isDark = document.documentElement.classList.contains('dark');

    var selectedPlace = getPlaceById(ATLAS_STATE.selectedPlaceId);
    var highlightedStates = (selectedPlace && selectedPlace.states) ? selectedPlace.states : [];
    var activeParallel = getActiveParallelObj();
    var activeBloc = getActiveBlocObj();
    var thematicMap = {};
    if (ATLAS_STATE.scope === 'india' && ATLAS_STATE.atlasMode === 'thematic' && ATLAS_DATA.thematic) {
      var tObj = ATLAS_DATA.thematic[ATLAS_STATE.thematicTab];
      if (tObj && tObj.categories) {
        tObj.categories.forEach(function (cat) {
          (cat.states || []).forEach(function (st) { thematicMap[st] = cat; });
        });
      }
    }

    // Mount SVG polygon DOM nodes ONLY once per scope switch (fast <2ms attribute patching thereafter!)
    if (LAST_MOUNTED_SCOPE !== ATLAS_STATE.scope || baseG.children.length !== (data.features || []).length) {
      baseG.innerHTML = (data.features || []).map(function (f) {
        return '<path d="' + f.d + '" data-unit-name="' + esc(f.name) + '" data-is-india="' + (f.isIndia ? '1' : '0') + '" ' +
          'class="transition-colors duration-200 cursor-pointer hover:opacity-90" ' +
          'onclick="window.__GEO_ATLAS__.selectRegion(\'' + esc(f.name) + '\')"></path>';
      }).join('');
      LAST_MOUNTED_SCOPE = ATLAS_STATE.scope;
    }

    var children = baseG.children;
    for (var i = 0; i < children.length; i++) {
      var el = children[i];
      var fname = el.getAttribute('data-unit-name');
      var isIndiaFeat = el.getAttribute('data-is-india') === '1';
      var isSel = (ATLAS_STATE.selectedStateName && ATLAS_STATE.selectedStateName === fname) ||
                  highlightedStates.indexOf(fname) !== -1;
      var inParallel = activeParallel && activeParallel.units.indexOf(fname) !== -1;
      var inBloc = activeBloc && activeBloc.members_poly.indexOf(fname) !== -1;
      var tCat = thematicMap[fname];

      var fill, stroke;
      if (tCat) {
        var dimmed = ATLAS_STATE.thematicCatId && ATLAS_STATE.thematicCatId !== tCat.id;
        fill = dimmed ? (isDark ? '#0f172a' : '#e2e8f0') : tCat.color;
        stroke = isSel ? '#f59e0b' : (isDark ? '#0f172a' : '#ffffff');
      } else if (isSel) {
        fill = isDark ? 'rgba(245, 158, 11, 0.34)' : '#fed7aa';
        stroke = '#f59e0b';
      } else if (inParallel) {
        fill = isDark ? 'rgba(14, 165, 233, 0.34)' : '#bae6fd';
        stroke = activeParallel.color || '#0ea5e9';
      } else if (inBloc) {
        fill = isDark ? 'rgba(16, 185, 129, 0.34)' : '#a7f3d0';
        stroke = '#10b981';
      } else if (ATLAS_STATE.scope === 'india' && ATLAS_STATE.heatmapMode) {
        fill = getHeatmapFill(fname, isDark);
        stroke = isDark ? '#475569' : '#64748b';
      } else if (ATLAS_STATE.scope === 'world' && isIndiaFeat) {
        fill = isDark ? '#1e3a5f' : '#fef3c7';
        stroke = '#f59e0b';
      } else {
        fill = isDark ? '#132038' : '#ffffff';
        stroke = isDark ? '#334155' : '#94a3b8';
      }

      var sw = ((isSel || inParallel || inBloc) ? 1.45 : 0.7) / Math.sqrt(Math.max(1, ATLAS_STATE.scale));
      el.setAttribute('fill', fill);
      el.setAttribute('stroke', stroke);
      el.setAttribute('stroke-width', sw.toFixed(2));
    }

    renderMarkersAndLabels();
    renderMeasureOverlay();
  }

  function svgToLatLon(x, y, proj) {
    var lon = proj.lonMin + (x / proj.w) * (proj.lonMax - proj.lonMin);
    var my = proj.myMax - (y / proj.h) * (proj.myMax - proj.myMin);
    var lat = (2 * Math.atan(Math.exp(my)) - Math.PI / 2) * (180 / Math.PI);
    return { lat: lat, lon: lon };
  }

  function haversineKm(a, b) {
    var R = 6371;
    var dLat = (b.lat - a.lat) * Math.PI / 180;
    var dLon = (b.lon - a.lon) * Math.PI / 180;
    var lat1 = a.lat * Math.PI / 180;
    var lat2 = b.lat * Math.PI / 180;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  }

  function calcBearingDeg(a, b) {
    var lat1 = a.lat * Math.PI / 180, lat2 = b.lat * Math.PI / 180;
    var dLon = (b.lon - a.lon) * Math.PI / 180;
    var y = Math.sin(dLon) * Math.cos(lat2);
    var x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  }

  function bearingToCompass(deg) {
    var dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    return dirs[Math.round(deg / 22.5) % 16];
  }

  function renderMeasureOverlay() {
    var layer = document.getElementById('atlasMeasureLayer');
    var hud = document.getElementById('atlasMeasureHud');
    if (!layer || !hud) return;
    if (!ATLAS_STATE.measureMode) {
      layer.innerHTML = '';
      hud.classList.add('hidden');
      return;
    }
    hud.classList.remove('hidden');
    var pts = ATLAS_STATE.measurePts || [];
    var invS = 1 / Math.max(0.8, Math.pow(ATLAS_STATE.scale, 0.65));
    if (pts.length === 0) {
      layer.innerHTML = '';
      hud.innerHTML = '<span>📏 Measure: Tap Point A on map</span><button type="button" onclick="window.__GEO_ATLAS__.toggleMeasureMode()" class="px-1.5 py-0.5 rounded bg-slate-950 text-amber-400 text-[10px] cursor-pointer">Done</button>';
      return;
    }

    var out = [];
    var totalKm = 0;
    if (pts.length >= 2) {
      var dStr = 'M' + pts.map(function (pt) { return pt.x.toFixed(1) + ',' + pt.y.toFixed(1); }).join(' L');
      out.push('<path d="' + dStr + '" fill="none" stroke="#f59e0b" stroke-width="' + (2.5 * invS).toFixed(1) + '" stroke-dasharray="' + (5 * invS).toFixed(1) + ' ' + (3 * invS).toFixed(1) + '"/>');
      for (var i = 1; i < pts.length; i++) totalKm += haversineKm(pts[i - 1], pts[i]);
    }
    pts.forEach(function (pt, idx) {
      out.push('<circle cx="' + pt.x.toFixed(1) + '" cy="' + pt.y.toFixed(1) + '" r="' + (4.5 * invS).toFixed(1) + '" fill="#f59e0b" stroke="#0f172a" stroke-width="' + (1.4 * invS).toFixed(1) + '"/>');
      out.push('<text x="' + (pt.x + 6 * invS).toFixed(1) + '" y="' + (pt.y - 5 * invS).toFixed(1) + '" font-size="' + (9.5 * invS).toFixed(1) + '" font-weight="800" fill="#fbbf24" stroke="#071122" stroke-width="' + (2 * invS).toFixed(1) + '" paint-order="stroke">' + (idx + 1) + '</text>');
    });
    layer.innerHTML = out.join('');

    if (pts.length === 1) {
      hud.innerHTML = '<span>📏 Pt 1 (' + pts[0].lat.toFixed(1) + '°, ' + pts[0].lon.toFixed(1) + '°) — Tap Pt 2</span><button type="button" onclick="window.__GEO_ATLAS__.clearMeasure()" class="px-1.5 py-0.5 rounded bg-slate-950 text-amber-400 text-[10px] cursor-pointer">Clear</button>';
    } else {
      var nm = totalKm / 1.852;
      var deg = calcBearingDeg(pts[pts.length - 2], pts[pts.length - 1]);
      hud.innerHTML = '<span>📏 ' + Math.round(totalKm).toLocaleString() + ' km (' + Math.round(nm).toLocaleString() + ' nm) • ' + Math.round(deg) + '° ' + bearingToCompass(deg) + '</span>' +
        '<button type="button" onclick="window.__GEO_ATLAS__.clearMeasure()" class="px-1.5 py-0.5 rounded bg-slate-950 text-amber-400 text-[10px] cursor-pointer">Clear</button>';
    }
  }

  function buildSmoothPath(pts) {
    if (!pts || pts.length < 2) return '';
    if (pts.length === 2) return 'M' + pts[0][0] + ',' + pts[0][1] + ' L' + pts[1][0] + ',' + pts[1][1];
    var d = 'M' + pts[0][0] + ',' + pts[0][1];
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[i > 0 ? i - 1 : i];
      var p1 = pts[i];
      var p2 = pts[i + 1];
      var p3 = pts[i + 2 < pts.length ? i + 2 : i + 1];
      var cp1x = p1[0] + (p2[0] - p0[0]) / 6;
      var cp1y = p1[1] + (p2[1] - p0[1]) / 6;
      var cp2x = p2[0] - (p3[0] - p1[0]) / 6;
      var cp2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += ' C' + cp1x.toFixed(1) + ',' + cp1y.toFixed(1) + ' ' + cp2x.toFixed(1) + ',' + cp2y.toFixed(1) + ' ' + p2[0] + ',' + p2[1];
    }
    return d;
  }

  function buildFlowArrow(pts, col, invS, opacity) {
    if (!pts || pts.length < 2) return '';
    var a = pts[pts.length - 2], b = pts[pts.length - 1];
    var dx = b[0] - a[0], dy = b[1] - a[1];
    var len = Math.hypot(dx, dy);
    if (len < 1) return '';
    var ux = dx / len, uy = dy / len;
    var sz = 5.2 * invS;
    var wx = -uy * (sz * 0.62), wy = ux * (sz * 0.62);
    var p1x = b[0] - ux * sz + wx, p1y = b[1] - uy * sz + wy;
    var p2x = b[0] - ux * sz - wx, p2y = b[1] - uy * sz - wy;
    return '<path d="M' + p1x.toFixed(1) + ',' + p1y.toFixed(1) + ' L' + b[0].toFixed(1) + ',' + b[1].toFixed(1) + ' L' + p2x.toFixed(1) + ',' + p2y.toFixed(1) +
      '" fill="none" stroke="' + col + '" stroke-width="' + (1.7 * invS).toFixed(1) + '" stroke-linecap="round" stroke-linejoin="round"' + (opacity ? ' opacity="' + opacity + '"' : '') + '/>';
  }

  function getMapShortLabel(rawName) {
    var s = String(rawName || '').split(' (')[0].split(' — ')[0].split(' – ')[0].trim();
    if (s.indexOf(':') !== -1) s = s.split(':')[0].trim();
    for (var pass = 0; pass < 2; pass++) {
      s = s
        .replace(/(?:\s*[,&]\s*|\s+)(?:National Parks?|Tiger Reserves?|Wildlife Sanctuar(?:y|ies)|Biosphere Reserves?|Bird Sanctuar(?:y|ies)|Elephant Reserves?|Conservation Reserves?|Community Reserves?|River Systems?|Ramsar Sites?|Ramsar Wetlands?|Wetland Complex|Biosphere|BR|NP|WLS|TR)\b/gi, '')
        .replace(/[,&\s]+$/, '')
        .trim();
    }
    return s || String(rawName || '').trim();
  }

  function renderMarkersAndLabels() {
    renderGridOverlay();
    var riversG = document.getElementById('atlasRiversLayer');
    var pinsG = document.getElementById('atlasPinsLayer');
    var labelsG = document.getElementById('atlasLabelsLayer');
    var hud = document.getElementById('atlasHudBadge');
    if (!riversG || !pinsG || !labelsG) return;

    var isDark = document.documentElement.classList.contains('dark');
    var invS = 1 / Math.max(0.8, Math.pow(ATLAS_STATE.scale, 0.65));

    if (ATLAS_STATE.atlasMode === 'drills') {
      renderDrillsOverlay(riversG, pinsG, labelsG, hud, isDark, invS);
      return;
    }

    var places = getFilteredPlaces();

    if (hud) {
      var labelScope = ATLAS_STATE.scope === 'india' ? 'India' : 'World';
      hud.textContent = labelScope + ' • ' + places.length + ' hotspots' + (ATLAS_STATE.heatmapMode ? ' • PYQ Heatmap' : '') + (ATLAS_STATE.gridOverlay ? ' • Spatial Grid' : '') + (ATLAS_STATE.blindLabels ? ' • Blind Labels' : '');
    }

    // 1. Render Tributary Sub-Branches + Smooth River & Mountain-Arc Curves
    var riverHtml = [];
    var activeBranches = [];

    // Pass 1A: Subtle tributary veins & secondary ridges for unselected features so basin/range depth is visible
    places.forEach(function (p) {
      if (!p.sub_paths || !p.sub_paths.length) return;
      var isSel = ATLAS_STATE.selectedPlaceId === p.id;
      if (isSel) return;
      p.sub_paths.forEach(function (sb) {
        if (!sb.path_xy || sb.path_xy.length < 2) return;
        var sd = buildSmoothPath(sb.path_xy);
        var isMtn = p.layer !== 'rivers';
        var tribCol = isMtn ? (isDark ? '#f59e0b' : '#d97706') : (isDark ? '#38bdf8' : '#0284c7');
        var dashAttr = isMtn ? (' stroke-dasharray="' + (4.5 * invS).toFixed(1) + ' ' + (3.2 * invS).toFixed(1) + '"') : '';
        riverHtml.push(
          '<path d="' + sd + '" fill="none" stroke="' + tribCol + '" stroke-width="' + ((isMtn ? 1.55 : 1.05) * invS).toFixed(2) + '"' + dashAttr + ' stroke-linecap="round" stroke-linejoin="round" opacity="' + (isMtn ? '0.62' : '0.40') + '" class="cursor-pointer" onclick="event.stopPropagation();window.__GEO_ATLAS__.selectPlace(\'' + p.id + '\')"/>'
        );
      });
    });

    // Pass 1B: Main smooth river trunks + Mountain arcs (selected drawn last on top)
    var sortedRivers = places.filter(function (p) { return p.path_xy && p.path_xy.length >= 2; }).sort(function (a, b) {
      if (a.id === ATLAS_STATE.selectedPlaceId) return 1;
      if (b.id === ATLAS_STATE.selectedPlaceId) return -1;
      return 0;
    });

    sortedRivers.forEach(function (p) {
      var d = buildSmoothPath(p.path_xy);
      var isSel = ATLAS_STATE.selectedPlaceId === p.id;
      var isCur = p.layer === 'currents';
      var isMtn = !isCur && p.layer !== 'rivers';
      var baseCol = isCur
        ? (p.temp_type === 'warm' ? '#fb7185' : '#22d3ee')
        : (p.layer === 'rivers' ? '#0ea5e9' : ((LAYER_META[p.layer] && LAYER_META[p.layer].color) || '#f59e0b'));
      var col = isSel ? '#f59e0b' : baseCol;
      var visW = (isSel ? 3.8 : (isCur ? 2.6 : (isMtn ? 2.5 : 2.1))) * invS;
      var hitW = 14 * invS;
      var mtnDash = (!isSel && isMtn)
        ? (' stroke-dasharray="' + (6 * invS).toFixed(1) + ' ' + (3.5 * invS).toFixed(1) + '"')
        : ((!isSel && isCur) ? (' stroke-dasharray="' + (7 * invS).toFixed(1) + ' ' + (3 * invS).toFixed(1) + '"') : '');

      riverHtml.push(
        '<g class="cursor-pointer" onclick="event.stopPropagation();window.__GEO_ATLAS__.selectPlace(\'' + p.id + '\')">' +
          '<path d="' + d + '" fill="none" stroke="transparent" stroke-width="' + hitW.toFixed(1) + '" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + visW.toFixed(1) + '"' + mtnDash + ' stroke-linecap="round" stroke-linejoin="round" ' +
            (isSel ? 'filter="url(#atlasGlow)" pathLength="100" stroke-dasharray="100" stroke-dashoffset="0" style="animation: atlasDrawPath 0.65s cubic-bezier(0.22,1,0.36,1);"' : 'opacity="0.90"') +
          '/>' +
          ((p.layer === 'rivers' || isCur) ? buildFlowArrow(p.path_xy, col, invS, isSel ? null : '0.92') : '') +
        '</g>'
      );

      // Highlight selected river's Left-Bank (emerald) vs Right-Bank (cyan) tributaries OR selected mountain sub-ranges (warm amber)
      if (isSel && p.sub_paths && p.sub_paths.length) {
        p.sub_paths.forEach(function (sb) {
          if (!sb.path_xy || sb.path_xy.length < 2) return;
          var sd = buildSmoothPath(sb.path_xy);
          var bCol = isMtn ? '#fb923c' : (sb.bank === 'L' ? '#10b981' : '#06b6d4');
          var subDash = isMtn ? (' stroke-dasharray="' + (5 * invS).toFixed(1) + ' ' + (3 * invS).toFixed(1) + '"') : '';
          riverHtml.push(
            '<path d="' + sd + '" fill="none" stroke="' + bCol + '" stroke-width="' + (2.5 * invS).toFixed(1) + '"' + subDash + ' stroke-linecap="round" stroke-linejoin="round" opacity="0.95" class="pointer-events-none"/>' +
            (p.layer === 'rivers' ? buildFlowArrow(sb.path_xy, bCol, invS * 0.85, '0.95') : '')
          );
          activeBranches.push({ sb: sb, isMtn: isMtn });
        });
      }
    });
    riversG.innerHTML = riverHtml.join('');

    // 2. Zoom-Gated Clustering for point markers so dense clusters never collide on mobile!
    var pointPlaces = places.filter(function (p) { return !p.path_xy || p.path_xy.length < 2; });
    var riverPins = places.filter(function (p) { return p.path_xy && p.path_xy.length >= 2; });
    var useClustering = (ATLAS_STATE.scale < 1.48) && (pointPlaces.length > 26);

    var clusters = [];
    var singles = [];
    if (useClustering) {
      var byCluster = {};
      pointPlaces.forEach(function (p) {
        var key = p.cluster_region || p.region;
        if (!byCluster[key]) byCluster[key] = [];
        byCluster[key].push(p);
      });
      Object.keys(byCluster).forEach(function (k) {
        var list = byCluster[k];
        if (list.length >= 3) {
          var sx = 0, sy = 0;
          list.forEach(function (it) { sx += it.xy[0]; sy += it.xy[1]; });
          clusters.push({
            name: k,
            count: list.length,
            x: Math.round((sx / list.length) * 10) / 10,
            y: Math.round((sy / list.length) * 10) / 10,
            items: list
          });
        } else {
          list.forEach(function (it) { singles.push(it); });
        }
      });
    } else {
      singles = pointPlaces;
    }

    var pinHtml = [];
    var labelBoxes = [];
    var labelHtml = [];

    function tryPlaceLabel(x, y, text, isSel, priorityColor) {
      var fontSize = (isSel ? 11.5 : 9.8) * invS;
      var w = Math.min(185, text.length * 5.8 + 10) * invS;
      var h = 15 * invS;
      var flipLeft = (ATLAS_STATE.scope === 'world' && x > 880) || (ATLAS_STATE.scope === 'india' && x > 690);
      var lx = flipLeft ? (x - 9 * invS) : (x + 9 * invS);
      var ly = y + 3.5 * invS;
      var box = flipLeft ? [lx - w, ly - h, lx, ly + 2] : [lx, ly - h, lx + w, ly + 2];

      if (!isSel) {
        for (var i = 0; i < labelBoxes.length; i++) {
          var b = labelBoxes[i];
          if (!(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3])) {
            return; // Collision avoided!
          }
        }
      }
      labelBoxes.push(box);
      var txtFill = isSel ? '#b45309' : (isDark ? '#e2e8f0' : '#0f172a');
      if (isSel && isDark) txtFill = '#fbbf24';
      var haloFill = isDark ? '#071122' : '#ffffff';
      labelHtml.push(
        '<text x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '"' + (flipLeft ? ' text-anchor="end"' : '') + ' font-size="' + fontSize.toFixed(1) + '" font-weight="' + (isSel ? '800' : '600') + '" ' +
        'fill="' + txtFill + '" stroke="' + haloFill + '" stroke-width="' + (2.6 * invS).toFixed(1) + '" paint-order="stroke" ' +
        'class="pointer-events-none select-none">' + esc(text) + '</text>'
      );
    }

    // Draw selected place first for top label priority
    var orderedSingles = singles.concat(riverPins).sort(function (a, b) {
      if (a.id === ATLAS_STATE.selectedPlaceId) return -1;
      if (b.id === ATLAS_STATE.selectedPlaceId) return 1;
      return (b.pyq_ids.length + b.ca_ids.length) - (a.pyq_ids.length + a.ca_ids.length);
    });

    orderedSingles.forEach(function (p) {
      var x = p.xy[0], y = p.xy[1];
      var isSel = ATLAS_STATE.selectedPlaceId === p.id;
      var meta = LAYER_META[p.layer] || { color: '#f59e0b' };
      var hasNews = (p.ca_ids && p.ca_ids.length > 0) || (p.news_months && p.news_months.length > 0);
      var rVis = (isSel ? 7.5 : 5.2) * invS;
      var rHit = 20 * invS; // >44px touch target equivalent

      var ringHtml = '';
      if (isSel || hasNews) {
        ringHtml = '<circle cx="' + x + '" cy="' + y + '" r="' + (rVis + 3.8 * invS).toFixed(1) + '" fill="none" stroke="' + (isSel ? '#f59e0b' : '#10b981') + '" stroke-width="' + (1.4 * invS).toFixed(1) + '" opacity="' + (isSel ? '0.95' : '0.65') + '"/>';
      }

      var markerShapeHtml = '';
      if (p.layer === 'peaks') {
        var sTri = (isSel ? 8.6 : 6.4) * invS;
        var triPts = x.toFixed(1) + ',' + (y - sTri).toFixed(1) + ' ' +
          (x + sTri * 0.92).toFixed(1) + ',' + (y + sTri * 0.72).toFixed(1) + ' ' +
          (x - sTri * 0.92).toFixed(1) + ',' + (y + sTri * 0.72).toFixed(1);
        markerShapeHtml = '<polygon points="' + triPts + '" fill="' + (isSel ? '#f59e0b' : meta.color) + '" stroke="' + (isDark ? '#0f172a' : '#ffffff') + '" stroke-width="' + (1.5 * invS).toFixed(1) + '" stroke-linejoin="round"/>';
      } else {
        markerShapeHtml = '<circle cx="' + x + '" cy="' + y + '" r="' + rVis.toFixed(1) + '" fill="' + (isSel ? '#f59e0b' : meta.color) + '" stroke="' + (isDark ? '#0f172a' : '#ffffff') + '" stroke-width="' + (1.6 * invS).toFixed(1) + '"/>';
      }

      pinHtml.push(
        '<g class="cursor-pointer" onclick="event.stopPropagation();window.__GEO_ATLAS__.selectPlace(\'' + p.id + '\')">' +
          '<circle cx="' + x + '" cy="' + y + '" r="' + rHit.toFixed(1) + '" fill="transparent"/>' +
          ringHtml +
          markerShapeHtml +
        '</g>'
      );

      // Show label if selected, river pin, high PYQ hotspot, or zoomed in (respecting Blind Labels mode)
      if (ATLAS_STATE.blindLabels) {
        if (isSel || ATLAS_STATE.revealedIds[p.id]) {
          tryPlaceLabel(x, y, getMapShortLabel(p.name), isSel, meta.color);
        }
      } else if (isSel || orderedSingles.length <= 24 || ATLAS_STATE.scale >= 1.55 || (p.pyq_ids.length + p.ca_ids.length) >= 3) {
        tryPlaceLabel(x, y, getMapShortLabel(p.name), isSel, meta.color);
      }
    });

    // Draw Cluster Bubbles (when zoomed out on multi-layer view)
    clusters.forEach(function (cl) {
      var rCl = 13 * invS;
      var rHit = 22 * invS;
      pinHtml.push(
        '<g class="cursor-pointer" onclick="event.stopPropagation();window.__GEO_ATLAS__.focusCluster(' + cl.x + ',' + cl.y + ')">' +
          '<circle cx="' + cl.x + '" cy="' + cl.y + '" r="' + rHit.toFixed(1) + '" fill="transparent"/>' +
          '<circle cx="' + cl.x + '" cy="' + cl.y + '" r="' + rCl.toFixed(1) + '" fill="' + (isDark ? '#f59e0b' : '#0f172a') + '" stroke="' + (isDark ? '#0f172a' : '#f59e0b') + '" stroke-width="' + (2 * invS).toFixed(1) + '"/>' +
          '<text x="' + cl.x + '" y="' + (cl.y + 3.8 * invS).toFixed(1) + '" text-anchor="middle" font-size="' + (10 * invS).toFixed(1) + '" font-weight="900" fill="' + (isDark ? '#020617' : '#ffffff') + '">' + cl.count + '</text>' +
        '</g>'
      );
      tryPlaceLabel(cl.x + 6 * invS, cl.y, cl.name, false, '#f59e0b');
    });

    // Also render clean map labels for all highlighted tributaries / sub-ranges of the selected feature
    if (activeBranches.length) {
      activeBranches.forEach(function (item) {
        var sb = item.sb, isMtn = item.isMtn;
        var pt = sb.path_xy[0];
        var bCol = isMtn
          ? (isDark ? '#fb923c' : '#c2410c')
          : (sb.bank === 'L' ? (isDark ? '#34d399' : '#047857') : (isDark ? '#22d3ee' : '#0e7490'));
        var fontSize = 9.0 * invS;
        var bText = isMtn ? sb.name : (sb.name + ' (' + sb.bank + ')');
        var w = Math.min(165, bText.length * 5.2 + 8) * invS;
        var h = 13 * invS;
        var flipLeft = pt[0] > 660;
        var lx = flipLeft ? (pt[0] - 5 * invS) : (pt[0] + 5 * invS);
        var ly = pt[1] + 2.5 * invS;
        var box = flipLeft ? [lx - w, ly - h, lx, ly + 2] : [lx, ly - h, lx + w, ly + 2];
        var hitCollision = false;
        for (var i = 0; i < labelBoxes.length; i++) {
          var b = labelBoxes[i];
          if (!(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3])) { hitCollision = true; break; }
        }
        if (!hitCollision) {
          labelBoxes.push(box);
          var haloFill = isDark ? '#071122' : '#ffffff';
          labelHtml.push(
            '<text x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '"' + (flipLeft ? ' text-anchor="end"' : '') + ' font-size="' + fontSize.toFixed(1) + '" font-weight="800" fill="' + bCol + '" stroke="' + haloFill + '" stroke-width="' + (2.3 * invS).toFixed(1) + '" paint-order="stroke" class="pointer-events-none select-none">' + esc(bText) + '</text>'
          );
        }
      });
    }

    pinsG.innerHTML = pinHtml.join('');
    labelsG.innerHTML = labelHtml.join('');
  }

  function renderBulletHtml(text, textCls, dotCls) {
    var lines = String(text || '').split(/\n+/).map(function (s) {
      return s.replace(/^[•\-]\s*/, '').trim();
    }).filter(Boolean);
    if (!lines.length) return '';
    var tc = textCls || 'text-xs sm:text-[13px] text-slate-800 dark:text-slate-200 leading-snug';
    var dc = dotCls || 'text-amber-500';
    return '<ul class="space-y-1.5 ' + tc + '">' +
      lines.map(function (ln) {
        return '<li class="flex items-start gap-1.5"><span class="' + dc + ' font-black shrink-0">•</span><span>' + esc(ln) + '</span></li>';
      }).join('') + '</ul>';
  }

  function renderDossierPanel() {
    var panel = document.getElementById('atlasDossierPanel');
    if (!panel) return;

    var place = getPlaceById(ATLAS_STATE.selectedPlaceId);
    if (!place) {
      renderEmptyOrStateDossier(panel);
      return;
    }

    var meta = LAYER_META[place.layer] || { label: place.layer, badgeBg: 'bg-amber-500/15 text-amber-700', icon: '📍' };
    var pyqMap = getBridge().getPyqMap() || {};
    var pyqObjs = (place.pyq_ids || []).map(function (id) { return pyqMap[id]; }).filter(Boolean);
    var caObjs = (place.ca_ids || []).map(function (id) { return pyqMap[id]; }).filter(Boolean);

    var totalDrillCount = pyqObjs.length + caObjs.length;

    // Header (compact sticky bar; metadata/actions live inside scrollable body)
    var headerHtml =
      '<div class="p-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 shrink-0">' +
        '<div class="flex items-start justify-between gap-2">' +
          '<div class="min-w-0">' +
            '<div class="flex items-center gap-1.5 flex-wrap mb-1">' +
              '<span class="px-2 py-0.5 rounded-md text-[10px] font-bold border ' + meta.badgeBg + '">' + meta.icon + ' ' + esc(meta.label) + '</span>' +
              '<span class="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">' + esc(place.region) + '</span>' +
              (pyqObjs.length ? '<span class="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">' + pyqObjs.length + ' PYQs</span>' : '') +
              ((caObjs.length || (place.news_months && place.news_months.length)) ? '<span class="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">2026 News</span>' : '') +
            '</div>' +
            '<h3 class="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-snug">' + esc(place.name) + '</h3>' +
          '</div>' +
          '<button type="button" onclick="window.__GEO_ATLAS__.clearSelection()" class="w-7 h-7 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-bold shrink-0 cursor-pointer" title="Back to Overview">✕</button>' +
        '</div>' +

        // 3 Forensic Tabs
        '<div class="grid grid-cols-3 gap-1.5 mt-2">' +
          '<button type="button" onclick="window.__GEO_ATLAS__.setTab(\'facts\')" class="py-1.5 px-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ' + (ATLAS_STATE.activeTab === 'facts' ? 'bg-amber-500 text-slate-950 border-amber-500' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700') + '">📍 Facts</button>' +
          '<button type="button" onclick="window.__GEO_ATLAS__.setTab(\'news\')" class="py-1.5 px-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ' + (ATLAS_STATE.activeTab === 'news' ? 'bg-amber-500 text-slate-950 border-amber-500' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700') + '">📰 News (' + caObjs.length + ')</button>' +
          '<button type="button" onclick="window.__GEO_ATLAS__.setTab(\'pyqs\')" class="py-1.5 px-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ' + (ATLAS_STATE.activeTab === 'pyqs' ? 'bg-amber-500 text-slate-950 border-amber-500' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700') + '">📚 PYQs (' + pyqObjs.length + ')</button>' +
        '</div>' +
      '</div>';

    var metaActionStripHtml =
      '<div class="pb-2.5 border-b border-slate-200/80 dark:border-slate-800/80 space-y-1.5">' +
        '<div class="text-[11px] font-mono text-slate-500 dark:text-slate-400">' + Math.abs(place.lat).toFixed(2) + '°' + (place.lat >= 0 ? 'N' : 'S') + ', ' + Math.abs(place.lon).toFixed(2) + '°' + (place.lon >= 0 ? 'E' : 'W') + ' • ' + esc(place.source) + '</div>' +
        (place.ncert ? '<div class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/10 border border-sky-500/25 text-[10px] font-bold text-sky-700 dark:text-sky-300">📘 ' + esc(place.ncert) + '</div>' : '') +
        '<div class="flex items-center gap-1.5 flex-wrap">' +
          '<button type="button" onclick="window.__GEO_ATLAS__.toggleMastered(\'' + place.id + '\')" class="px-2.5 py-1 rounded-lg text-[10px] font-extrabold border transition cursor-pointer ' + (ATLAS_PROGRESS.mastered[place.id] ? 'bg-emerald-500 text-slate-950 border-emerald-500' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-500/60') + '">' + (ATLAS_PROGRESS.mastered[place.id] ? '✓ Mastered' : '○ Mark Mastered') + '</button>' +
          '<button type="button" onclick="window.__GEO_ATLAS__.toggleRevise(\'' + place.id + '\')" class="px-2.5 py-1 rounded-lg text-[10px] font-extrabold border transition cursor-pointer ' + (ATLAS_PROGRESS.revise[place.id] ? 'bg-amber-500 text-slate-950 border-amber-500' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-500/60') + '">' + (ATLAS_PROGRESS.revise[place.id] ? '🔖 In Revision Queue' : '🔖 Revise Later') + '</button>' +
        '</div>' +
      '</div>';

    var ep = place.exam_probability || { score: 65, tier: 'High Yield Core', tested_dims: [], reason: 'High-yield UPSC static + current linkage' };
    var epScore = Number(ep.score || 65);
    var epBarCls = epScore >= 78 ? 'bg-gradient-to-r from-amber-500 to-rose-500' : (epScore >= 60 ? 'bg-emerald-500' : 'bg-sky-500');
    var epBadgeCls = epScore >= 78
      ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
      : (epScore >= 60 ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' : 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30');

    var TONE_MAP = {
      sky:     { border: 'border-l-sky-500',     label: 'text-sky-700 dark:text-sky-300',         bg: 'bg-sky-50/60 dark:bg-sky-950/25' },
      emerald: { border: 'border-l-emerald-500', label: 'text-emerald-700 dark:text-emerald-300', bg: 'bg-emerald-50/60 dark:bg-emerald-950/25' },
      amber:   { border: 'border-l-amber-500',   label: 'text-amber-700 dark:text-amber-300',     bg: 'bg-amber-50/60 dark:bg-amber-950/25' },
      teal:    { border: 'border-l-teal-500',    label: 'text-teal-700 dark:text-teal-300',       bg: 'bg-teal-50/60 dark:bg-teal-950/25' }
    };

    // Tab Body
    var bodyHtml = '';
    if (ATLAS_STATE.activeTab === 'facts') {
      var statesPills = (place.states || []).map(function (st) {
        return '<button type="button" onclick="window.__GEO_ATLAS__.selectRegion(\'' + esc(st) + '\')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/25 hover:bg-amber-500/20 cursor-pointer">' + esc(st) + '</button>';
      }).join('');

      var dimTagsHtml = (ep.tested_dims || []).map(function (dt) {
        return '<span class="px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-[10px] font-mono font-bold text-slate-700 dark:text-slate-300">' + esc(dt) + '</span>';
      }).join('');

      var bd = ep.breakdown || null;
      var mbd = ep.max_breakdown || { pyq: 35, ca: 35, core: 20, cycle: 10 };
      var breakdownHtml = bd
        ? '<div class="grid grid-cols-4 gap-1 pt-1">' +
            '<div class="px-1.5 py-1 rounded bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center"><div class="text-[9px] font-mono text-slate-500">PYQ</div><div class="text-[10px] font-mono font-black text-amber-700 dark:text-amber-300">' + bd.pyq + '/' + mbd.pyq + '</div></div>' +
            '<div class="px-1.5 py-1 rounded bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center"><div class="text-[9px] font-mono text-slate-500">2026 CA</div><div class="text-[10px] font-mono font-black text-emerald-700 dark:text-emerald-300">' + bd.ca + '/' + mbd.ca + '</div></div>' +
            '<div class="px-1.5 py-1 rounded bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center"><div class="text-[9px] font-mono text-slate-500">CORE</div><div class="text-[10px] font-mono font-black text-sky-700 dark:text-sky-300">' + bd.core + '/' + mbd.core + '</div></div>' +
            '<div class="px-1.5 py-1 rounded bg-white/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center"><div class="text-[9px] font-mono text-slate-500">CYCLE</div><div class="text-[10px] font-mono font-black text-rose-700 dark:text-rose-300">' + bd.cycle + '/' + mbd.cycle + '</div></div>' +
          '</div>'
        : '';

      var probCardHtml =
        '<div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 space-y-2">' +
          '<div class="flex items-center justify-between gap-2 flex-wrap">' +
            '<span class="text-[10px] font-mono font-black uppercase tracking-wider text-slate-600 dark:text-slate-400">🎯 Prelims 2027 Yield Index</span>' +
            '<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-black border ' + epBadgeCls + '">' + epScore + '/100 • ' + esc(ep.tier) + '</span>' +
          '</div>' +
          '<div class="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">' +
            '<div class="h-full rounded-full transition-all duration-500 ' + epBarCls + '" style="width:' + epScore + '%"></div>' +
          '</div>' +
          breakdownHtml +
          '<div class="text-[11px] text-slate-700 dark:text-slate-300 leading-snug">' + esc(ep.reason) + '</div>' +
          '<div class="text-[9px] text-slate-500 dark:text-slate-400">Evidence-weighted from 2011–26 PYQs, 2026 CA dossiers & UPSC syllabus core — for prioritization, not a guarantee.</div>' +
          (dimTagsHtml ? '<div class="pt-1 flex items-center gap-1 flex-wrap"><span class="text-[10px] font-mono font-bold text-slate-500 mr-1">PYQ Angles:</span>' + dimTagsHtml + '</div>' : '') +
        '</div>';

      var yearsStripHtml = (place.pyq_years && place.pyq_years.length)
        ? '<div class="px-3 py-2 rounded-xl bg-amber-500/8 dark:bg-amber-950/25 border border-amber-500/20 flex items-center gap-1.5 flex-wrap">' +
            '<span class="text-[10px] font-mono font-black uppercase tracking-wider text-amber-700 dark:text-amber-300 mr-1">📅 Asked in UPSC:</span>' +
            place.pyq_years.slice().sort(function (a, b) { return b - a; }).map(function (yr) {
              return '<span class="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-amber-500/30 text-[10px] font-mono font-extrabold text-amber-800 dark:text-amber-300">' + esc(yr) + '</span>';
            }).join('') +
          '</div>'
        : '';

      var dims = (place.dimensions && place.dimensions.length)
        ? place.dimensions
        : (place.facts || []).map(function (ft, idx) { return { key: 'Key Fact ' + (idx + 1), icon: '📌', tone: 'sky', text: ft }; });

      var dimsHtml = dims.map(function (d) {
        var st = TONE_MAP[d.tone] || TONE_MAP.sky;
        return '<div class="p-3 rounded-xl border border-slate-200 dark:border-slate-800 border-l-4 ' + st.border + ' ' + st.bg + ' space-y-1.5">' +
          '<div class="text-[11px] font-mono font-black uppercase tracking-wide flex items-center gap-1.5 ' + st.label + '">' +
            '<span>' + esc(d.icon || '📌') + '</span><span>' + esc(d.key) + '</span>' +
          '</div>' +
          renderBulletHtml(d.text) +
        '</div>';
      }).join('');

      var extraFactsHtml = (place.dimensions && place.dimensions.length && place.facts && place.facts.length)
        ? '<div class="p-3 rounded-xl border border-slate-200 dark:border-slate-800 border-l-4 border-l-amber-500 bg-amber-500/5 space-y-1.5">' +
            '<div class="text-[11px] font-mono font-black uppercase tracking-wide text-amber-700 dark:text-amber-300 flex items-center gap-1.5"><span>⚡</span><span>Quick Revision Bullets</span></div>' +
            renderBulletHtml(place.facts.join('\n')) +
          '</div>'
        : '';

      var trapHtml = place.trap
        ? '<div class="p-3.5 rounded-xl bg-rose-500/10 dark:bg-rose-950/30 border border-rose-500/30 border-l-4 border-l-rose-500 space-y-1.5">' +
            '<div class="text-[11px] font-mono font-black uppercase tracking-wide text-rose-700 dark:text-rose-300 flex items-center gap-1.5"><span>⚠️</span><span>Classic UPSC Examiner Trap</span></div>' +
            renderBulletHtml(place.trap, 'text-xs text-slate-800 dark:text-slate-200 leading-snug font-medium', 'text-rose-500') +
          '</div>'
        : '';

      var isMtnPlace = place.layer === 'passes';
      var subPills = (place.sub_paths || []).map(function (sb) {
        if (isMtnPlace) {
          return '<span class="px-2 py-0.5 rounded-lg text-[10px] font-bold border bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30">⛰️ ' + esc(sb.name) + '</span>';
        }
        var bCls = sb.bank === 'L'
          ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
          : 'bg-cyan-500/12 text-cyan-700 dark:text-cyan-300 border-cyan-500/30';
        return '<span class="px-2 py-0.5 rounded-lg text-[10px] font-bold border ' + bCls + '">' + esc(sb.name) + ' (' + esc(sb.bank) + '-Bank)</span>';
      }).join('');

      bodyHtml =
        '<div class="space-y-3">' +
          probCardHtml +
          yearsStripHtml +
          '<div class="space-y-2.5">' + dimsHtml + '</div>' +
          extraFactsHtml +
          trapHtml +
          (subPills ? '<div class="pt-1"><div class="text-[10px] font-mono uppercase font-bold text-slate-500 dark:text-slate-400 mb-1.5 flex items-center gap-2"><span>' + (isMtnPlace ? 'Mapped Hill Ridges on Map' : 'Mapped Tributaries on Map') + '</span>' + (isMtnPlace ? '' : '<span class="text-emerald-600 dark:text-emerald-400">● L-Bank</span><span class="text-cyan-600 dark:text-cyan-400">● R-Bank</span>') + '</div><div class="flex flex-wrap gap-1.5">' + subPills + '</div></div>' : '') +
          (statesPills ? '<div class="pt-1"><div class="text-[10px] font-mono uppercase font-bold text-slate-500 dark:text-slate-400 mb-1.5">States / UTs Traversed</div><div class="flex flex-wrap gap-1.5">' + statesPills + '</div></div>' : '') +
          (place.news_note ? '<div class="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-slate-800 dark:text-slate-200"><div class="font-extrabold text-emerald-700 dark:text-emerald-400 mb-0.5">📰 2026 Current Affairs Trigger</div>' + esc(place.news_note) + '</div>' : '') +
        '</div>';
    } else if (ATLAS_STATE.activeTab === 'news') {
      var monthsChips = (place.news_months || []).map(function (m) {
        return '<span class="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[10px] font-mono font-bold">' + esc(m) + '</span>';
      }).join('');
      bodyHtml = '<div class="space-y-3">' +
        (place.news_note ? '<div class="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs leading-relaxed text-slate-800 dark:text-slate-200"><div class="flex items-center justify-between gap-2 mb-1"><span class="font-extrabold text-emerald-700 dark:text-emerald-400">Monthly Dossier Summary</span><div class="flex gap-1 flex-wrap">' + monthsChips + '</div></div>' + esc(place.news_note) + '</div>' : '') +
        (caObjs.length ? caObjs.map(renderMiniQuestionCard).join('') : '<div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">No 2026 monthly MCQ linked to this static feature yet. Check the PYQs tab for historical UPSC coverage.</div>') +
      '</div>';
    } else {
      bodyHtml = '<div class="space-y-3">' +
        (pyqObjs.length ? pyqObjs.slice(0, 12).map(renderMiniQuestionCard).join('') : '<div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">No direct word-match in 2011–2026 PYQs for this specific pin—high probability target for Prelims 2027 due to recent news visibility.</div>') +
      '</div>';
    }

    var footerHtml = totalDrillCount > 0
      ? '<div class="p-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/80 shrink-0">' +
          '<button type="button" onclick="window.__GEO_ATLAS__.drillSelected()" class="w-full py-2 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm shadow-sm transition cursor-pointer flex items-center justify-center gap-2">' +
            '<span>🎯 Practice All ' + totalDrillCount + ' Linked Qs in Focus Mode</span><span>→</span>' +
          '</button>' +
        '</div>'
      : '';

    panel.innerHTML =
      headerHtml +
      '<div class="flex-1 overflow-y-auto p-3.5 space-y-3">' + metaActionStripHtml + bodyHtml + '</div>' +
      footerHtml;
  }

  function renderMiniQuestionCard(q) {
    var letters = ['A', 'B', 'C', 'D'];
    var badge = q.month ? esc(q.month) : ('UPSC ' + esc(q.year || ''));
    var ansOpt = q.correct_option || (typeof q.correct_index === 'number' && q.correct_index >= 0 ? letters[q.correct_index] : '?');
    var optsHtml = (q.options || []).map(function (op, idx) {
      var isC = (idx === q.correct_index || letters[idx] === ansOpt);
      var cls = isC
        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-900 dark:text-emerald-200 font-bold'
        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300';
      return '<div class="px-2.5 py-1.5 rounded-lg border text-[11px] leading-snug ' + cls + '"><span class="font-mono font-bold mr-1">' + (letters[idx] || idx + 1) + '.</span>' + esc(op) + '</div>';
    }).join('');

    return '<details class="group rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-3">' +
      '<summary class="cursor-pointer list-none flex flex-col gap-1.5">' +
        '<div class="flex items-center justify-between gap-2">' +
          '<span class="px-2 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 font-mono text-[10px] font-bold">' + badge + '</span>' +
          '<span class="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400">Key: ' + esc(ansOpt) + ' ▾</span>' +
        '</div>' +
        '<p class="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-relaxed whitespace-pre-line">' + esc(q.question_text || q.question || '') + '</p>' +
      '</summary>' +
      '<div class="mt-2.5 pt-2.5 border-t border-slate-200 dark:border-slate-800 space-y-2">' +
        '<div class="space-y-1">' + optsHtml + '</div>' +
        (q.elimination_trap ? '<div class="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-slate-800 dark:text-slate-200"><strong class="text-amber-700 dark:text-amber-400">Trap: </strong>' + esc(q.elimination_trap) + '</div>' : '') +
        (q.explanation ? '<p class="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">' + esc(q.explanation) + '</p>' : '') +
      '</div>' +
    '</details>';
  }

  function renderEmptyOrStateDossier(panel) {
    var places = getFilteredPlaces();
    var stateTitle = ATLAS_STATE.selectedStateName;
    if (stateTitle) {
      var stPlaces = places.filter(function (p) {
        return (p.states && p.states.indexOf(stateTitle) !== -1) || p.region.indexOf(stateTitle) !== -1;
      });
      var hm = (ATLAS_DATA.places && ATLAS_DATA.places.state_heatmap && ATLAS_DATA.places.state_heatmap[stateTitle]) || { pyqs: 0, ca: 0 };
      var borderInfo = ATLAS_DATA.blocs && ATLAS_DATA.blocs.india_borders && ATLAS_DATA.blocs.india_borders[stateTitle];
      var bordersHtml = '';
      if (borderInfo) {
        var nbChips = (borderInfo.neighbors || []).map(function (nb) {
          return '<button type="button" onclick="window.__GEO_ATLAS__.selectRegion(\'' + esc(nb) + '\')" class="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/25 hover:bg-amber-500/20 cursor-pointer">' + esc(nb) + '</button>';
        }).join('');
        bordersHtml =
          '<div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2 mb-2">' +
            '<div class="text-[10px] font-mono font-bold uppercase text-slate-500 dark:text-slate-400">Bordering States / UTs (' + (borderInfo.neighbors || []).length + ')</div>' +
            (nbChips ? '<div class="flex flex-wrap gap-1.5">' + nbChips + '</div>' : '<div class="text-xs text-slate-600 dark:text-slate-300">Island Territory (No land state borders)</div>') +
            (borderInfo.intl ? '<div class="text-[11px] text-slate-700 dark:text-slate-300 pt-1 border-t border-slate-200/70 dark:border-slate-800"><strong class="text-sky-700 dark:text-sky-400">Intl / Coast: </strong>' + esc(borderInfo.intl) + '</div>' : '') +
          '</div>';
      }
      panel.innerHTML =
        '<div class="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex items-center justify-between gap-2 shrink-0">' +
          '<div>' +
            '<span class="text-[10px] font-mono font-bold uppercase text-amber-700 dark:text-amber-400">Selected Region Telemetry</span>' +
            '<h3 class="text-lg font-black text-slate-900 dark:text-white">' + esc(stateTitle) + '</h3>' +
            '<div class="text-xs font-mono text-slate-600 dark:text-slate-300 mt-0.5">' + hm.pyqs + ' PYQ Mentions (2011–2026) • ' + hm.ca + ' Monthly CA Mentions</div>' +
          '</div>' +
          '<button type="button" onclick="window.__GEO_ATLAS__.clearSelection()" class="px-2.5 py-1.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">Reset</button>' +
        '</div>' +
        '<div class="flex-1 overflow-y-auto p-4 space-y-2">' +
          bordersHtml +
          '<div class="text-[11px] font-mono font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">Mapped Features in ' + esc(stateTitle) + ' (' + stPlaces.length + ')</div>' +
          (stPlaces.length ? stPlaces.map(renderHotspotRow).join('') : '<p class="text-xs text-slate-500 dark:text-slate-400">Tap any nearby river or pin on the map, or browse all high-yield hotspots below.</p>') +
        '</div>';
      return;
    }

    var activeBloc = getActiveBlocObj();
    if (activeBloc) {
      renderBlocDossier(panel, activeBloc);
      return;
    }

    if (ATLAS_STATE.gridOverlay) {
      renderGridDossier(panel);
      return;
    }

    if (ATLAS_STATE.atlasMode === 'thematic') {
      renderThematicDossier(panel);
      return;
    }

    if (ATLAS_STATE.atlasMode === 'drills') {
      renderDrillsDossier(panel);
      return;
    }

    var ranked = places.slice().sort(function (a, b) {
      var sa = (a.exam_probability && a.exam_probability.score) || 0;
      var sb = (b.exam_probability && b.exam_probability.score) || 0;
      if (sb !== sa) return sb - sa;
      return (b.pyq_ids.length * 2 + b.ca_ids.length * 3) - (a.pyq_ids.length * 2 + a.ca_ids.length * 3);
    }).slice(0, 20);

    panel.innerHTML =
      '<div class="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 shrink-0">' +
        '<div class="text-[10px] font-mono font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">Tap Any Pin, River, or State on Map</div>' +
        '<h3 class="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-0.5">Highest-Probability UPSC 2027 Hotspots</h3>' +
        '<p class="text-xs text-slate-600 dark:text-slate-400 mt-0.5">Ranked by 2011–2026 PYQ dimensions + 2026 Monthly Dossier triggers.</p>' +
      '</div>' +
      '<div class="flex-1 overflow-y-auto p-3.5 space-y-2">' +
        ranked.map(renderHotspotRow).join('') +
      '</div>';
  }

  function getGridPyqIds() {
    return ATLAS_STATE.scope === 'india'
      ? ['2026-q036', '2025-q082', '2018-q029', '2018-q085', '2017-q012', '2017-q098', '2015-q006', '2014-q003', '2012-q043']
      : ['2025-q043', '2025-q097', '2024-q015', '2022-q029', '2019-q020', '2013-q014'];
  }

  function getDrillPool() {
    var dk = DRILL_STATE.deck;
    if (dk === 'history') {
      return ((ATLAS_DATA.history && ATLAS_DATA.history.places) || []).filter(function (p) { return p.xy && p.lat != null && p.lon != null; });
    }
    var all = (ATLAS_DATA.places && ATLAS_DATA.places.places) || [];
    return all.filter(function (p) {
      if (!p.xy || p.lat == null || p.lon == null) return false;
      if (dk === 'world') return p.scope === 'world';
      if (p.scope !== 'india') return false;
      if (dk === 'peaks_passes') return p.layer === 'peaks' || p.layer === 'passes';
      if (dk === 'parks_ramsar') return p.layer === 'parks' || p.layer === 'ramsar';
      return true;
    });
  }

  function shuffleArr(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  function generateDrillQuestion() {
    var pool = getDrillPool();
    DRILL_STATE.checked = false;
    DRILL_STATE.blindTap = null;
    DRILL_STATE.activeLeftIdx = null;
    DRILL_STATE.userPairs = {};
    DRILL_STATE.userOrder = [];
    DRILL_STATE.question = null;
    if (!pool.length) return;

    if (DRILL_STATE.type === 'blind') {
      var hi = pool.filter(function (p) { return ((p.exam_probability && p.exam_probability.score) || 0) >= 75; });
      var cand = hi.length ? hi : pool;
      var target = cand[Math.floor(Math.random() * cand.length)];
      DRILL_STATE.question = { type: 'blind', target: target };
      return;
    }

    if (DRILL_STATE.type === 'order') {
      var axis = Math.random() < 0.5 ? 'NS' : 'WE';
      var minGap = DRILL_STATE.deck === 'world' ? 5.0 : 1.3;
      var picked = [];
      var shuffled = shuffleArr(pool);
      for (var i = 0; i < shuffled.length && picked.length < 4; i++) {
        var c = shuffled[i];
        var ok = picked.every(function (x) {
          return axis === 'NS' ? Math.abs(x.lat - c.lat) >= minGap : Math.abs(x.lon - c.lon) >= minGap;
        });
        if (ok) picked.push(c);
      }
      if (picked.length < 4) picked = shuffled.slice(0, 4);
      var correct = picked.slice().sort(function (a, b) {
        return axis === 'NS' ? (b.lat - a.lat) : (a.lon - b.lon);
      });
      var mixed = shuffleArr(correct);
      if (mixed.map(function (x) { return x.id; }).join(',') === correct.map(function (x) { return x.id; }).join(',') && mixed.length > 1) {
        var t0 = mixed[0]; mixed[0] = mixed[1]; mixed[1] = t0;
      }
      DRILL_STATE.userOrder = mixed.map(function (x) { return x.id; });
      DRILL_STATE.question = {
        type: 'order',
        axis: axis,
        items: picked,
        correctIds: correct.map(function (x) { return x.id; })
      };
      return;
    }

    // Pairs mode: 4 distinct places with 4 distinct states/regions
    var pairItems = [];
    var usedAttr = {};
    var shuf = shuffleArr(pool);
    for (var k = 0; k < shuf.length && pairItems.length < 4; k++) {
      var pk = shuf[k];
      var attr = (pk.states && pk.states.length === 1) ? pk.states[0] : (pk.region || (pk.states && pk.states[0]) || '');
      if (!attr || usedAttr[attr]) continue;
      usedAttr[attr] = true;
      pairItems.push({ place: pk, attr: attr });
    }
    if (pairItems.length < 4) {
      pairItems = shuf.slice(0, 4).map(function (pk) {
        return { place: pk, attr: pk.region || (pk.states && pk.states[0]) || 'India' };
      });
    }
    var rightOpts = shuffleArr(pairItems.map(function (it, idx) { return { origIdx: idx, label: it.attr }; }));
    DRILL_STATE.question = {
      type: 'pairs',
      items: pairItems,
      rightOpts: rightOpts
    };
  }

  function handleBlindMapTap(mx, my, lat, lon) {
    var q = DRILL_STATE.question;
    if (!q || q.type !== 'blind' || DRILL_STATE.checked) return;
    var t = q.target;
    var distKm = haversineKm({ lat: lat, lon: lon }, { lat: t.lat, lon: t.lon });
    var passKm = ATLAS_STATE.scope === 'world' ? 900 : 220;
    var bullKm = ATLAS_STATE.scope === 'world' ? 350 : 90;
    var ok = distKm <= passKm;
    DRILL_STATE.blindTap = { x: mx, y: my, lat: lat, lon: lon, distKm: distKm, ok: ok, bull: distKm <= bullKm };
    DRILL_STATE.checked = true;
    DRILL_STATE.total += 1;
    if (ok) { DRILL_STATE.score += 1; DRILL_STATE.streak += 1; } else { DRILL_STATE.streak = 0; }
    renderMarkersAndLabels();
    renderDossierPanel();
  }

  function renderDrillsOverlay(riversG, pinsG, labelsG, hud, isDark, invS) {
    riversG.innerHTML = '';
    var q = DRILL_STATE.question;
    if (hud) {
      var scLbl = ATLAS_STATE.scope === 'india' ? 'India' : 'World';
      hud.textContent = scLbl + ' • Active-Recall Drill (' + DRILL_STATE.score + '/' + DRILL_STATE.total + ')';
    }
    if (!q) { pinsG.innerHTML = ''; labelsG.innerHTML = ''; return; }

    var pinHtml = [];
    var lblHtml = [];

    if (q.type === 'blind') {
      if (DRILL_STATE.checked && DRILL_STATE.blindTap) {
        var bt = DRILL_STATE.blindTap;
        var tx = q.target.xy[0], ty = q.target.xy[1];
        pinHtml.push('<line x1="' + bt.x.toFixed(1) + '" y1="' + bt.y.toFixed(1) + '" x2="' + tx.toFixed(1) + '" y2="' + ty.toFixed(1) + '" stroke="' + (bt.ok ? '#10b981' : '#f43f5e') + '" stroke-width="' + (2.2 * invS).toFixed(1) + '" stroke-dasharray="' + (5 * invS).toFixed(1) + ' ' + (3.5 * invS).toFixed(1) + '"/>');
        pinHtml.push('<circle cx="' + bt.x.toFixed(1) + '" cy="' + bt.y.toFixed(1) + '" r="' + (6 * invS).toFixed(1) + '" fill="#f43f5e" stroke="#ffffff" stroke-width="' + (1.5 * invS).toFixed(1) + '"/>');
        pinHtml.push('<circle cx="' + tx.toFixed(1) + '" cy="' + ty.toFixed(1) + '" r="' + (11 * invS).toFixed(1) + '" fill="none" stroke="#10b981" stroke-width="' + (1.8 * invS).toFixed(1) + '"/>');
        pinHtml.push('<circle cx="' + tx.toFixed(1) + '" cy="' + ty.toFixed(1) + '" r="' + (6.5 * invS).toFixed(1) + '" fill="#10b981" stroke="#ffffff" stroke-width="' + (1.6 * invS).toFixed(1) + '"/>');
        var shortNm = getMapShortLabel(q.target.name);
        lblHtml.push('<text x="' + (tx + 9 * invS).toFixed(1) + '" y="' + (ty + 3.5 * invS).toFixed(1) + '" font-size="' + (11 * invS).toFixed(1) + '" font-weight="900" fill="' + (isDark ? '#6ee7b7' : '#065f46') + '" stroke="' + (isDark ? '#020617' : '#ffffff') + '" stroke-width="' + (3 * invS).toFixed(1) + '" paint-order="stroke">' + esc(shortNm) + '</text>');
      }
      pinsG.innerHTML = pinHtml.join('');
      labelsG.innerHTML = lblHtml.join('');
      return;
    }

    var items = q.type === 'order' ? q.items : q.items.map(function (it) { return it.place; });
    if (DRILL_STATE.checked && q.type === 'order') {
      var ordPts = q.correctIds.map(function (cid) {
        return items.find(function (p) { return p.id === cid; });
      }).filter(Boolean);
      if (ordPts.length >= 2) {
        var dStr = 'M' + ordPts.map(function (p) { return p.xy[0].toFixed(1) + ',' + p.xy[1].toFixed(1); }).join(' L');
        pinHtml.push('<path d="' + dStr + '" fill="none" stroke="#f59e0b" stroke-width="' + (2 * invS).toFixed(1) + '" stroke-dasharray="' + (5 * invS).toFixed(1) + ' ' + (3.5 * invS).toFixed(1) + '" opacity="0.85"/>');
      }
      ordPts.forEach(function (p, idx) {
        var r = 10.5 * invS;
        pinHtml.push('<circle cx="' + p.xy[0] + '" cy="' + p.xy[1] + '" r="' + r.toFixed(1) + '" fill="#f59e0b" stroke="' + (isDark ? '#020617' : '#ffffff') + '" stroke-width="' + (1.6 * invS).toFixed(1) + '"/>');
        pinHtml.push('<text x="' + p.xy[0] + '" y="' + (p.xy[1] + 3.6 * invS).toFixed(1) + '" text-anchor="middle" font-size="' + (10 * invS).toFixed(1) + '" font-weight="900" fill="#020617">' + (idx + 1) + '</text>');
        var sn = getMapShortLabel(p.name);
        lblHtml.push('<text x="' + (p.xy[0] + 13 * invS).toFixed(1) + '" y="' + (p.xy[1] + 3.5 * invS).toFixed(1) + '" font-size="' + (10.5 * invS).toFixed(1) + '" font-weight="800" fill="' + (isDark ? '#fde68a' : '#78350f') + '" stroke="' + (isDark ? '#020617' : '#ffffff') + '" stroke-width="' + (3 * invS).toFixed(1) + '" paint-order="stroke">' + (idx + 1) + '. ' + esc(sn) + '</text>');
      });
    } else {
      items.forEach(function (p) {
        var col = DRILL_STATE.checked ? '#10b981' : '#64748b';
        pinHtml.push('<circle cx="' + p.xy[0] + '" cy="' + p.xy[1] + '" r="' + (6.2 * invS).toFixed(1) + '" fill="' + col + '" stroke="' + (isDark ? '#020617' : '#ffffff') + '" stroke-width="' + (1.5 * invS).toFixed(1) + '"/>');
        if (DRILL_STATE.checked) {
          var sn = getMapShortLabel(p.name);
          lblHtml.push('<text x="' + (p.xy[0] + 9 * invS).toFixed(1) + '" y="' + (p.xy[1] + 3.5 * invS).toFixed(1) + '" font-size="' + (10.5 * invS).toFixed(1) + '" font-weight="800" fill="' + (isDark ? '#e2e8f0' : '#0f172a') + '" stroke="' + (isDark ? '#020617' : '#ffffff') + '" stroke-width="' + (3 * invS).toFixed(1) + '" paint-order="stroke">' + esc(sn) + '</text>');
        }
      });
    }
    pinsG.innerHTML = pinHtml.join('');
    labelsG.innerHTML = lblHtml.join('');
  }

  function renderDrillsDossier(panel) {
    if (!DRILL_STATE.question) generateDrillQuestion();
    var q = DRILL_STATE.question;
    var header =
      '<div class="p-4 border-b border-slate-200 dark:border-slate-800 shrink-0 flex items-center justify-between gap-2">' +
        '<div>' +
          '<div class="text-[10px] font-black uppercase tracking-wider text-rose-500">Active-Recall Spatial Drill</div>' +
          '<h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white">' +
            (DRILL_STATE.type === 'order' ? '🧭 Ordering Sprint' : (DRILL_STATE.type === 'blind' ? '📍 Blind-Map Pinpoint' : '🔗 UPSC Pair Match')) +
          '</h3>' +
        '</div>' +
        '<div class="flex items-center gap-1.5 shrink-0">' +
          '<span class="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[11px] font-mono font-black">' + DRILL_STATE.score + '/' + DRILL_STATE.total + '</span>' +
          (DRILL_STATE.streak > 0 ? '<span class="px-2 py-1 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[11px] font-mono font-black">🔥 ' + DRILL_STATE.streak + '</span>' : '') +
        '</div>' +
      '</div>';

    if (!q) {
      panel.innerHTML = header + '<div class="p-6 text-center text-xs text-slate-500">Loading drill deck…</div>';
      return;
    }

    var body = '';
    var footer = '';

    if (q.type === 'order') {
      var axisTitle = q.axis === 'NS' ? 'Arrange NORTH → SOUTH (Highest Lat first)' : 'Arrange WEST → EAST (Lowest Lon first)';
      var byId = {};
      q.items.forEach(function (p) { byId[p.id] = p; });
      var rowsHtml = DRILL_STATE.userOrder.map(function (pid, idx) {
        var p = byId[pid];
        var isRight = DRILL_STATE.checked && q.correctIds[idx] === pid;
        var cardCls = DRILL_STATE.checked
          ? (isRight ? 'border-emerald-500 bg-emerald-500/10' : 'border-rose-500 bg-rose-500/10')
          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900';
        var coordBadge = DRILL_STATE.checked
          ? '<span class="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">' + (q.axis === 'NS' ? p.lat.toFixed(1) + '°N' : p.lon.toFixed(1) + '°E') + '</span>'
          : '';
        return '<div class="p-2.5 rounded-xl border flex items-center justify-between gap-2 ' + cardCls + '">' +
          '<div class="flex items-center gap-2 min-w-0">' +
            '<span class="w-6 h-6 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 font-mono font-black text-xs flex items-center justify-center shrink-0">' + (idx + 1) + '</span>' +
            '<div class="min-w-0">' +
              '<div class="text-xs font-extrabold text-slate-900 dark:text-white truncate">' + esc(p.name) + '</div>' +
              '<div class="text-[10px] text-slate-500 dark:text-slate-400 truncate">' + esc(p.region || (p.states && p.states[0]) || '') + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="flex items-center gap-1 shrink-0">' +
            coordBadge +
            (!DRILL_STATE.checked ? (
              '<button type="button" onclick="window.__GEO_ATLAS__.moveDrillOrder(' + idx + ',-1)" ' + (idx === 0 ? 'disabled' : '') + ' class="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-black disabled:opacity-30 cursor-pointer">▲</button>' +
              '<button type="button" onclick="window.__GEO_ATLAS__.moveDrillOrder(' + idx + ',1)" ' + (idx === DRILL_STATE.userOrder.length - 1 ? 'disabled' : '') + ' class="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-black disabled:opacity-30 cursor-pointer">▼</button>'
            ) : '') +
          '</div>' +
        '</div>';
      }).join('');

      var ordBanner = '';
      if (DRILL_STATE.checked) {
        var allOk = DRILL_STATE.userOrder.every(function (pid, i) { return q.correctIds[i] === pid; });
        var ansNames = q.correctIds.map(function (cid, i) { return (i + 1) + '. ' + getMapShortLabel(byId[cid].name); }).join(' → ');
        ordBanner = '<div class="p-3 rounded-xl border ' + (allOk ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-800 dark:text-emerald-200' : 'bg-rose-500/10 border-rose-500/40 text-rose-800 dark:text-rose-200') + ' text-xs space-y-1">' +
          '<div class="font-black">' + (allOk ? '✅ Exact Spatial Order!' : '❌ Correct ' + (q.axis === 'NS' ? 'North → South' : 'West → East') + ' Order:') + '</div>' +
          '<div class="font-semibold">' + esc(ansNames) + '</div>' +
        '</div>';
      }

      body = '<div class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs font-black text-amber-800 dark:text-amber-300">' + axisTitle + '</div>' +
        '<div class="space-y-2">' + rowsHtml + '</div>' + ordBanner;
      footer = DRILL_STATE.checked
        ? '<button type="button" onclick="window.__GEO_ATLAS__.nextDrill()" class="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm cursor-pointer">Next Ordering Challenge →</button>'
        : '<button type="button" onclick="window.__GEO_ATLAS__.checkDrillOrder()" class="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm cursor-pointer">Check Spatial Order ✓</button>';
    } else if (q.type === 'blind') {
      var t = q.target;
      var meta = LAYER_META[t.layer] || { label: t.layer, icon: '📍' };
      var bt = DRILL_STATE.blindTap;
      body =
        '<div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2">' +
          '<div class="text-[10px] font-mono font-bold uppercase text-rose-500">' + esc(meta.icon + ' ' + meta.label) + '</div>' +
          '<div class="text-sm sm:text-base font-black text-slate-900 dark:text-white">Tap on the map: <span class="text-amber-600 dark:text-amber-400">' + esc(t.name) + '</span></div>' +
          '<p class="text-[11px] text-slate-500 dark:text-slate-400">Labels are hidden. Click directly on the map canvas where you think this feature lies.</p>' +
        '</div>' +
        (bt ? (
          '<div class="p-3.5 rounded-xl border space-y-1.5 ' + (bt.ok ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-900 dark:text-emerald-200' : 'bg-rose-500/10 border-rose-500/40 text-rose-900 dark:text-rose-200') + '">' +
            '<div class="text-xs font-black">' + (bt.bull ? '🎯 Bullseye! ' : (bt.ok ? '✅ Close Enough! ' : '📍 Missed! ')) + Math.round(bt.distKm) + ' km from true location</div>' +
            '<div class="text-[11px] font-semibold">Region: ' + esc(t.region || (t.states && t.states.join(', ')) || '') + ' (' + t.lat.toFixed(2) + '°, ' + t.lon.toFixed(2) + '°)</div>' +
            (t.trap ? '<div class="pt-1 border-t border-black/10 dark:border-white/10 text-[11px]">' + renderBulletHtml(t.trap, 'text-[11px] leading-snug', 'text-rose-500') + '</div>' : '') +
          '</div>'
        ) : '');
      footer = bt
        ? '<button type="button" onclick="window.__GEO_ATLAS__.nextDrill()" class="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm cursor-pointer">Next Blind-Map Target →</button>'
        : '<button type="button" onclick="window.__GEO_ATLAS__.nextDrill()" class="w-full py-2.5 px-4 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer">Skip Target →</button>';
    } else {
      // Pairs mode
      var leftHtml = q.items.map(function (it, idx) {
        var pairedR = DRILL_STATE.userPairs[idx];
        var isAct = DRILL_STATE.activeLeftIdx === idx;
        var isOk = DRILL_STATE.checked && pairedR !== undefined && q.rightOpts[pairedR].origIdx === idx;
        var cls = DRILL_STATE.checked
          ? (isOk ? 'border-emerald-500 bg-emerald-500/10' : 'border-rose-500 bg-rose-500/10')
          : (isAct ? 'border-amber-500 bg-amber-500/15 ring-1 ring-amber-400' : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900');
        var badge = pairedR !== undefined
          ? '<span class="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 font-mono text-[10px] font-black shrink-0">→ ' + (pairedR + 1) + '</span>'
          : '';
        return '<button type="button" onclick="window.__GEO_ATLAS__.tapDrillPairLeft(' + idx + ')" class="w-full text-left p-2.5 rounded-xl border flex items-center justify-between gap-1.5 transition cursor-pointer ' + cls + '">' +
          '<span class="text-[11px] font-extrabold text-slate-900 dark:text-white leading-tight">' + esc((idx + 1) + '. ' + getMapShortLabel(it.place.name)) + '</span>' +
          badge +
        '</button>';
      }).join('');

      var rightHtml = q.rightOpts.map(function (ro, rIdx) {
        return '<button type="button" onclick="window.__GEO_ATLAS__.tapDrillPairRight(' + rIdx + ')" class="w-full text-left p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 hover:border-sky-400 flex items-center gap-1.5 transition cursor-pointer">' +
          '<span class="w-5 h-5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 font-mono font-black text-[10px] flex items-center justify-center shrink-0">' + (rIdx + 1) + '</span>' +
          '<span class="text-[11px] font-bold text-slate-800 dark:text-slate-200 leading-tight">' + esc(ro.label) + '</span>' +
        '</button>';
      }).join('');

      var pairRes = '';
      if (DRILL_STATE.checked) {
        var okCnt = q.items.filter(function (it, i) {
          var r = DRILL_STATE.userPairs[i];
          return r !== undefined && q.rightOpts[r].origIdx === i;
        }).length;
        pairRes = '<div class="p-3 rounded-xl border ' + (okCnt === 4 ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-800 dark:text-emerald-200' : 'bg-amber-500/10 border-amber-500/40 text-amber-800 dark:text-amber-200') + ' text-xs space-y-1">' +
          '<div class="font-black">' + okCnt + ' / 4 Pairs Correctly Matched</div>' +
          '<div class="text-[11px]">' + q.items.map(function (it) { return getMapShortLabel(it.place.name) + ' → ' + it.attr; }).join(' • ') + '</div>' +
        '</div>';
      }

      body = '<div class="text-[11px] font-bold text-slate-600 dark:text-slate-300">Tap a Place on the left, then tap its matching State / Region on the right:</div>' +
        '<div class="grid grid-cols-2 gap-2">' +
          '<div class="space-y-1.5">' + leftHtml + '</div>' +
          '<div class="space-y-1.5">' + rightHtml + '</div>' +
        '</div>' + pairRes;
      var readyPairs = Object.keys(DRILL_STATE.userPairs).length === 4;
      footer = DRILL_STATE.checked
        ? '<button type="button" onclick="window.__GEO_ATLAS__.nextDrill()" class="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm cursor-pointer">Next Pair-Match Challenge →</button>'
        : '<button type="button" onclick="window.__GEO_ATLAS__.checkDrillPairs()" ' + (readyPairs ? '' : 'disabled') + ' class="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 font-black text-xs sm:text-sm cursor-pointer">Check Pairs (' + Object.keys(DRILL_STATE.userPairs).length + '/4) ✓</button>';
    }

    panel.innerHTML = header +
      '<div class="flex-1 overflow-y-auto p-3.5 space-y-3">' + body + '</div>' +
      '<div class="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/80 shrink-0">' + footer + '</div>';
  }

  function renderThematicDossier(panel) {
    var tRoot = ATLAS_DATA.thematic;
    if (!tRoot) {
      panel.innerHTML = '<div class="p-6 text-center text-xs text-slate-500">Loading Thematic India layers…</div>';
      return;
    }
    var tData = tRoot[ATLAS_STATE.thematicTab] || tRoot.soils;
    if (!tData) return;

    var pyqMap = getBridge().getPyqMap();
    var pyqObjs = (tData.pyqs || []).map(function (id) { return pyqMap[id]; }).filter(Boolean);
    var cats = tData.categories || [];
    var selCatId = ATLAS_STATE.thematicCatId;

    var selStateCat = null;
    if (ATLAS_STATE.selectedStateName) {
      selStateCat = cats.find(function (c) {
        return (c.states || []).indexOf(ATLAS_STATE.selectedStateName) !== -1;
      }) || null;
    }

    var stateBanner = ATLAS_STATE.selectedStateName ? (
      '<div class="mb-3 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-center justify-between gap-2">' +
        '<div class="text-[11px] text-amber-900 dark:text-amber-200">' +
          '<span class="font-black">' + esc(ATLAS_STATE.selectedStateName) + '</span>' +
          (selStateCat ? ' — <span class="font-bold">' + esc(selStateCat.label) + '</span>' : '') +
        '</div>' +
        '<button type="button" onclick="window.__GEO_ATLAS__.clearSelection()" class="text-[10px] font-bold px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 cursor-pointer shrink-0">Clear</button>' +
      '</div>'
    ) : '';

    var cardsHtml = cats.map(function (c) {
      var isAct = selCatId === c.id;
      var isDim = selCatId && !isAct;
      var stateChips = (c.states || []).map(function (st) {
        var stAct = ATLAS_STATE.selectedStateName === st;
        return '<button type="button" onclick="event.stopPropagation();window.__GEO_ATLAS__.selectRegion(\'' + esc(st).replace(/'/g, "\\'") + '\')" ' +
          'class="px-2 py-0.5 rounded-md text-[10px] font-semibold border transition cursor-pointer ' +
          (stAct
            ? 'bg-amber-500 text-slate-950 border-amber-500'
            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-400') +
          '">' + esc(st) + '</button>';
      }).join('');

      return '<div onclick="window.__GEO_ATLAS__.setThematicCat(\'' + esc(c.id) + '\')" ' +
        'class="p-3 rounded-xl border transition cursor-pointer ' +
        (isAct
          ? 'bg-slate-50 dark:bg-slate-800/80 border-amber-500 ring-1 ring-amber-400/50 shadow-sm'
          : 'bg-white dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700') +
        (isDim ? ' opacity-55' : '') + '">' +
        '<div class="flex items-center justify-between gap-2">' +
          '<div class="flex items-center gap-2 min-w-0">' +
            '<span class="w-3.5 h-3.5 rounded-full shrink-0 border border-black/15" style="background:' + esc(c.color) + '"></span>' +
            '<span class="text-xs font-extrabold text-slate-900 dark:text-white truncate">' + esc(c.label) + '</span>' +
          '</div>' +
          '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">' + (c.states || []).length + ' States</span>' +
        '</div>' +
        (isAct || (!selCatId && selStateCat && selStateCat.id === c.id) ? (
          '<div class="mt-2.5 pt-2.5 border-t border-slate-200 dark:border-slate-700 space-y-2">' +
            renderBulletHtml(c.facts, 'text-[11px] leading-snug text-slate-700 dark:text-slate-200', 'text-emerald-500') +
            (c.trap ? '<div class="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/50 text-[11px] text-rose-800 dark:text-rose-200 space-y-1"><div class="font-black">⚠️ Examiner Trap</div>' + renderBulletHtml(c.trap, 'text-[11px] leading-snug text-rose-800 dark:text-rose-200', 'text-rose-500') + '</div>' : '') +
            '<div class="flex flex-wrap gap-1 pt-0.5">' + stateChips + '</div>' +
          '</div>'
        ) : '') +
      '</div>';
    }).join('');

    var pyqSection = pyqObjs.length ? (
      '<div class="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800">' +
        '<div class="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">Linked UPSC Prelims PYQs (' + pyqObjs.length + ')</div>' +
        '<div class="space-y-2">' + pyqObjs.map(renderMiniQuestionCard).join('') + '</div>' +
      '</div>'
    ) : '';

    panel.innerHTML =
      '<div class="p-4 border-b border-slate-200 dark:border-slate-800 shrink-0">' +
        '<div class="flex items-start justify-between gap-2">' +
          '<div>' +
            '<div class="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Thematic India Choropleth</div>' +
            '<h3 class="text-sm sm:text-base font-black text-slate-900 dark:text-white leading-snug">' + esc(tData.title) + '</h3>' +
            '<p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">' + esc(tData.subtitle || '') + '</p>' +
          '</div>' +
          (selCatId ? '<button type="button" onclick="window.__GEO_ATLAS__.setThematicCat(\'' + esc(selCatId) + '\')" class="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-400/40 text-[10px] font-extrabold shrink-0 cursor-pointer">Show All</button>' : '') +
        '</div>' +
      '</div>' +
      '<div class="flex-1 overflow-y-auto p-3.5 space-y-2.5">' +
        stateBanner +
        cardsHtml +
        pyqSection +
      '</div>' +
      (pyqObjs.length ? '<div class="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/80 shrink-0"><button type="button" onclick="window.__GEO_ATLAS__.drillThematicPyqs()" class="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm shadow-sm transition cursor-pointer flex items-center justify-center gap-2"><span>🌾 Practice ' + pyqObjs.length + ' Thematic PYQs</span><span>→</span></button></div>' : '');
  }

  function renderGridDossier(panel) {
    var pyqMap = getBridge().getPyqMap() || {};
    var gridIds = getGridPyqIds();
    var gridPyqs = gridIds.map(function (id) { return pyqMap[id]; }).filter(Boolean);
    var isIndia = ATLAS_STATE.scope === 'india';

    var cards = isIndia
      ? [
          {
            title: '23°30\'N Tropic of Cancer (8 States W→E) & 82°30\'E IST',
            tone: 'border-l-amber-500 bg-amber-50/60 dark:bg-amber-950/25',
            lblCls: 'text-amber-700 dark:text-amber-300',
            text: 'Tropic of Cancer crosses 8 states: Gujarat -> Rajasthan -> MP -> Chhattisgarh -> Jharkhand -> West Bengal -> Tripura -> Mizoram (Mahi River cuts it TWICE!). IST 82°30\'E crosses 5 states N->S: UP -> MP -> Chhattisgarh -> Odisha -> Andhra Pradesh. Both intersect in Koriya / Surajpur (Chhattisgarh).'
          },
          {
            title: 'City Longitudes & Parallel Trap (2018-q029 / 2012-q043)',
            tone: 'border-l-purple-500 bg-purple-50/60 dark:bg-purple-950/25',
            lblCls: 'text-purple-700 dark:text-purple-300',
            text: 'Delhi (77.2°E) aligns almost vertically with Bhopal (77.4°E) & Bengaluru (77.6°E) — Bengaluru is closest to Delhi\'s longitude (NOT Hyderabad 78.5°E or Nagpur 79.1°E!). Latitude 28°N of Northern Rajasthan aligns directly with Arunachal Pradesh (~28°N).'
          },
          {
            title: 'Maritime Channels (6° / 8° / 9° / 10° / Duncan)',
            tone: 'border-l-cyan-500 bg-cyan-50/60 dark:bg-cyan-950/25',
            lblCls: 'text-cyan-700 dark:text-cyan-300',
            text: 'Arabian Sea: 8° Ch separates Minicoy–Maldives; 9° Ch separates Minicoy–Lakshadweep. Bay of Bengal N->S: Duncan Passage (South Andaman | Little Andaman) -> 10° Channel (Little Andaman | Car Nicobar, 2014-q003) -> 6° / Great Channel (Great Nicobar | Sumatra, 2017-q098).'
          },
          {
            title: 'State Borders & Extreme Bounds (2026-q036 / 2015-q006)',
            tone: 'border-l-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/25',
            lblCls: 'text-emerald-700 dark:text-emerald-300',
            text: 'UP borders maximum Indian units (8 States + Delhi). Trap (2026-q036): Rajasthan does NOT have the longest international border (West Bengal > Rajasthan!); Meghalaya ALSO borders just 1 Indian state (Assam) alongside Sikkim (West Bengal)! Extents: Ghuar Mota 68°7\'E (Gujarat) to Kibithu 97°25\'E (Arunachal, ~2h sun lag).'
          }
        ]
      : [
          {
            title: '0° Equator — 13 Nations & Lake Traps (2025-q043)',
            tone: 'border-l-amber-500 bg-amber-50/60 dark:bg-amber-950/25',
            lblCls: 'text-amber-700 dark:text-amber-300',
            text: 'Crosses 13 countries: Ecuador, Colombia, Brazil; Sao Tome & Principe, Gabon, Congo, DRC, Uganda, Kenya, Somalia; Maldives (water), Indonesia, Kiribati. Lake Victoria sits ON Equator (Congo River crosses twice). Trap (2025-q043): Equator crosses NONE of Lake Tanganyika, Tonle Sap, or Patos Lagoon!'
          },
          {
            title: 'Solstices & Daylight Rules (2024-q015 / 2019-q020)',
            tone: 'border-l-sky-500 bg-sky-50/60 dark:bg-sky-950/25',
            lblCls: 'text-sky-700 dark:text-sky-300',
            text: 'On June 21 (Summer Solstice), Sun is overhead at 23.5°N Tropic of Cancer: Equator gets ~12h+ daylight, Tropic of Cancer & Arctic Circle get >12h and 24h daylight (2024-q015!). Tropic of Capricorn & Antarctic Circle do not set/rise inverted on Dec 22.'
          },
          {
            title: '180° International Date Line: Anadyr vs Nome (2025-q097)',
            tone: 'border-l-rose-500 bg-rose-50/60 dark:bg-rose-950/25',
            lblCls: 'text-rose-700 dark:text-rose-300',
            text: 'Separated by Bering Strait near 180° IDL: Anadyr (Siberia, Russia — west of IDL) is in the Eastern Hemisphere UTC+12 and starts Monday morning ~21 hours AHEAD of Nome (Alaska, USA — east of IDL, Sunday)!'
          },
          {
            title: 'Rivers Crossing Major Parallels Twice',
            tone: 'border-l-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/25',
            lblCls: 'text-emerald-700 dark:text-emerald-300',
            text: 'Mahi River (India) crosses Tropic of Cancer twice (MP -> Rajasthan -> Gujarat). Congo / Zaire River crosses the Equator twice. Limpopo River (Southern Africa) crosses Tropic of Capricorn twice.'
          }
        ];

    var parallelList = (ATLAS_DATA.blocs && ATLAS_DATA.blocs.parallels && ATLAS_DATA.blocs.parallels[ATLAS_STATE.scope]) || [];
    var parallelBar = parallelList.length
      ? '<div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2">' +
          '<div class="text-[10px] font-mono font-black uppercase tracking-wider text-sky-700 dark:text-sky-400">Tap a Line to Highlight Passed ' + (isIndia ? 'States' : 'Countries') + ' on Map</div>' +
          '<div class="flex flex-wrap gap-1.5">' +
            parallelList.map(function (pr) {
              var isAct = ATLAS_STATE.activeParallelId === pr.id;
              var cls = isAct ? 'bg-sky-500 text-slate-950 border-sky-500 font-black' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-sky-500/60 font-bold';
              return '<button type="button" onclick="window.__GEO_ATLAS__.setParallel(\'' + pr.id + '\')" class="px-2.5 py-1 rounded-lg text-[11px] border transition cursor-pointer ' + cls + '">' + esc(pr.label) + '</button>';
            }).join('') +
          '</div>' +
          (getActiveParallelObj() ? '<p class="text-xs text-slate-800 dark:text-slate-200 pt-1 border-t border-slate-200 dark:border-slate-800">' + esc(getActiveParallelObj().note) + '</p>' : '') +
        '</div>'
      : '';

    panel.innerHTML =
      '<div class="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex items-center justify-between gap-2 shrink-0">' +
        '<div>' +
          '<span class="text-[10px] font-mono font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">Spatial Overlay Active</span>' +
          '<h3 class="text-base sm:text-lg font-black text-slate-900 dark:text-white">' + (isIndia ? '🇮🇳 India Spatial Grid, Borders & Channels' : '🌍 Global Lat/Long, Solstice & IDL Grid') + '</h3>' +
          '<div class="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">' + gridPyqs.length + ' Uncovered UPSC PYQs (2012–2026) Mapped</div>' +
        '</div>' +
        '<button type="button" onclick="window.__GEO_ATLAS__.toggleGridOverlay()" class="px-2.5 py-1.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0">Hide Grid</button>' +
      '</div>' +
      '<div class="flex-1 overflow-y-auto p-4 space-y-3">' +
        parallelBar +
        cards.map(function (c) {
          return '<div class="p-3 rounded-xl border border-slate-200 dark:border-slate-800 border-l-4 ' + c.tone + ' space-y-1">' +
            '<div class="text-[11px] font-mono font-black uppercase tracking-wide ' + c.lblCls + '">' + esc(c.title) + '</div>' +
            '<p class="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">' + esc(c.text) + '</p>' +
          '</div>';
        }).join('') +
        (gridPyqs.length ? '<div class="pt-1 space-y-2"><div class="text-[10px] font-mono font-bold uppercase text-slate-500 dark:text-slate-400">Linked Spatial Grid PYQs (' + gridPyqs.length + ')</div>' + gridPyqs.map(renderMiniQuestionCard).join('') + '</div>' : '') +
      '</div>' +
      (gridPyqs.length ? '<div class="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/80 shrink-0"><button type="button" onclick="window.__GEO_ATLAS__.drillGridPyqs()" class="w-full py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs sm:text-sm shadow-sm transition cursor-pointer flex items-center justify-center gap-2"><span>🧭 Practice All ' + gridPyqs.length + ' Spatial Grid PYQs</span><span>→</span></button></div>' : '');
  }

  function renderBlocDossier(panel, bloc) {
    var pyqMap = getBridge().getPyqMap() || {};
    var pyqObjs = (bloc.pyqs || []).map(function (id) { return pyqMap[id]; }).filter(Boolean);
    var caObjs = (bloc.cas || []).map(function (id) { return pyqMap[id]; }).filter(Boolean);
    var allQs = pyqObjs.concat(caObjs);

    panel.innerHTML =
      '<div class="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex items-center justify-between gap-2 shrink-0">' +
        '<div>' +
          '<span class="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Geopolitical Bloc Highlighted</span>' +
          '<h3 class="text-base sm:text-lg font-black text-slate-900 dark:text-white">🌐 ' + esc(bloc.name) + '</h3>' +
          '<div class="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">' + esc(bloc.hq) + '</div>' +
        '</div>' +
        '<button type="button" onclick="window.__GEO_ATLAS__.setBloc(\'\')" class="px-2.5 py-1.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0">Clear</button>' +
      '</div>' +
      '<div class="flex-1 overflow-y-auto p-4 space-y-3">' +
        '<div class="p-3 rounded-xl border border-slate-200 dark:border-slate-800 border-l-4 border-l-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/25 space-y-1">' +
          '<div class="text-[11px] font-mono font-black uppercase text-emerald-700 dark:text-emerald-300">Member Composition</div>' +
          '<p class="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">' + esc(bloc.members_note) + '</p>' +
        '</div>' +
        '<div class="p-3 rounded-xl border border-rose-500/30 border-l-4 border-l-rose-500 bg-rose-500/10 dark:bg-rose-950/30 space-y-1">' +
          '<div class="text-[11px] font-mono font-black uppercase text-rose-700 dark:text-rose-300">⚠️ Classic UPSC Examiner Trap</div>' +
          '<p class="text-xs text-slate-800 dark:text-slate-200 leading-relaxed font-medium">' + esc(bloc.trap) + '</p>' +
        '</div>' +
        (allQs.length ? '<div class="pt-1 space-y-2"><div class="text-[10px] font-mono font-bold uppercase text-slate-500 dark:text-slate-400">Linked IR &amp; Bloc Questions (' + allQs.length + ')</div>' + allQs.map(renderMiniQuestionCard).join('') + '</div>' : '') +
      '</div>' +
      (allQs.length ? '<div class="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/80 shrink-0"><button type="button" onclick="window.__GEO_ATLAS__.drillBloc()" class="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm shadow-sm transition cursor-pointer flex items-center justify-center gap-2"><span>🎯 Practice ' + allQs.length + ' ' + esc(bloc.name) + ' Questions</span><span>→</span></button></div>' : '');
  }

  function renderHotspotRow(p) {
    var meta = LAYER_META[p.layer] || { icon: '📍', label: p.layer, badgeBg: '' };
    var epScore = (p.exam_probability && p.exam_probability.score) || 50;
    var probCls = epScore >= 78
      ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/25'
      : 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/25';
    return '<button type="button" onclick="window.__GEO_ATLAS__.selectPlace(\'' + p.id + '\')" class="w-full text-left p-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 hover:bg-amber-50 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-800 hover:border-amber-500/50 transition cursor-pointer flex items-center justify-between gap-2">' +
      '<div class="min-w-0">' +
        '<div class="text-xs font-extrabold text-slate-900 dark:text-white truncate">' + meta.icon + ' ' + esc(p.name) + '</div>' +
        '<div class="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">' + esc(p.region) + '</div>' +
      '</div>' +
      '<div class="flex items-center gap-1 shrink-0">' +
        '<span class="px-1.5 py-0.5 rounded font-mono text-[10px] font-black ' + probCls + '">' + epScore + '%</span>' +
        (p.pyq_ids.length ? '<span class="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400 font-mono text-[10px] font-bold">' + p.pyq_ids.length + 'P</span>' : '') +
        (p.ca_ids.length ? '<span class="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-mono text-[10px] font-bold">' + p.ca_ids.length + 'C</span>' : '') +
      '</div>' +
    '</button>';
  }

  function bindMapGestures() {
    var stage = document.getElementById('atlasMapStage');
    var svg = document.getElementById('atlasSvg');
    if (!stage || !svg) return;

    var pointers = new Map();
    var dragStart = null;
    var didDrag = false;
    var suppressClickUntil = 0;
    var pinchStartDist = 0;
    var pinchStartScale = 1;
    var rafPending = false;
    var smoothWheelRaf = 0;
    var targetTx = ATLAS_STATE.tx;
    var targetTy = ATLAS_STATE.ty;
    var velX = 0;
    var velY = 0;
    var lastMoveTime = 0;
    var lastClientX = 0;
    var lastClientY = 0;
    var inertiaRaf = 0;

    function getSvgMetrics() {
      var rect = svg.getBoundingClientRect();
      var sz = getSvgViewSize();
      var uScale = Math.min((rect.width || sz.w) / sz.w, (rect.height || sz.h) / sz.h);
      var offsetX = ((rect.width || sz.w) - sz.w * uScale) / 2;
      var offsetY = ((rect.height || sz.h) - sz.h * uScale) / 2;
      return { rect: rect, sz: sz, uScale: uScale || 1, offsetX: offsetX, offsetY: offsetY };
    }

    function clientToSvg(clientX, clientY, m) {
      return {
        x: (clientX - m.rect.left - m.offsetX) / m.uScale,
        y: (clientY - m.rect.top - m.offsetY) / m.uScale
      };
    }

    function dist(p1, p2) {
      return Math.hypot(p2.clientX - p1.clientX, p2.clientY - p1.clientY);
    }

    function scheduleUpdate() {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(function () {
        rafPending = false;
        clampTransform();
        applyTransform();
      });
    }

    function stopMotion() {
      if (inertiaRaf) { cancelAnimationFrame(inertiaRaf); inertiaRaf = 0; }
      if (smoothWheelRaf) { cancelAnimationFrame(smoothWheelRaf); smoothWheelRaf = 0; }
    }

    // Critical: prevent drag-release from triggering clicks; handle Geodesic Distance Ruler taps cleanly
    stage.addEventListener('click', function (e) {
      if (Date.now() < suppressClickUntil) {
        e.stopPropagation();
        e.preventDefault();
        suppressClickUntil = 0;
        return;
      }
      if (ATLAS_STATE.measureMode) {
        e.stopPropagation();
        e.preventDefault();
        var m = getSvgMetrics();
        var viewPt = clientToSvg(e.clientX, e.clientY, m);
        var mapX = (viewPt.x - ATLAS_STATE.tx) / ATLAS_STATE.scale;
        var mapY = (viewPt.y - ATLAS_STATE.ty) / ATLAS_STATE.scale;
        var data = ATLAS_STATE.scope === 'india' ? ATLAS_DATA.india : ATLAS_DATA.world;
        if (data && data.proj) {
          var ll = svgToLatLon(mapX, mapY, data.proj);
          ATLAS_STATE.measurePts.push({ x: mapX, y: mapY, lat: ll.lat, lon: ll.lon });
          renderMeasureOverlay();
        }
        return;
      }
      if (ATLAS_STATE.atlasMode === 'drills' && DRILL_STATE.type === 'blind' && !DRILL_STATE.checked && DRILL_STATE.question) {
        e.stopPropagation();
        e.preventDefault();
        var m2 = getSvgMetrics();
        var vp2 = clientToSvg(e.clientX, e.clientY, m2);
        var mx2 = (vp2.x - ATLAS_STATE.tx) / ATLAS_STATE.scale;
        var my2 = (vp2.y - ATLAS_STATE.ty) / ATLAS_STATE.scale;
        var d2 = ATLAS_STATE.scope === 'india' ? ATLAS_DATA.india : ATLAS_DATA.world;
        if (d2 && d2.proj) {
          var ll2 = svgToLatLon(mx2, my2, d2.proj);
          handleBlindMapTap(mx2, my2, ll2.lat, ll2.lon);
        }
      }
    }, true);

    stage.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
      stopMotion();
      pointers.set(e.pointerId, e);
      didDrag = false;
      velX = 0; velY = 0;
      lastMoveTime = performance.now();
      lastClientX = e.clientX;
      lastClientY = e.clientY;
      if (pointers.size === 1) {
        dragStart = { x: e.clientX, y: e.clientY, tx: ATLAS_STATE.tx, ty: ATLAS_STATE.ty };
      } else if (pointers.size === 2) {
        var pts = Array.from(pointers.values());
        pinchStartDist = dist(pts[0], pts[1]);
        pinchStartScale = ATLAS_STATE.scale;
      }
    });

    stage.addEventListener('pointermove', function (e) {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, e);
      var m = getSvgMetrics();

      if (pointers.size === 1 && dragStart) {
        var rawDx = e.clientX - dragStart.x;
        var rawDy = e.clientY - dragStart.y;
        if (Math.hypot(rawDx, rawDy) > 5) {
          didDrag = true;
          var now = performance.now();
          var dt = Math.max(8, now - lastMoveTime);
          velX = ((e.clientX - lastClientX) / m.uScale) / dt * 16;
          velY = ((e.clientY - lastClientY) / m.uScale) / dt * 16;
          lastMoveTime = now;
          lastClientX = e.clientX;
          lastClientY = e.clientY;

          ATLAS_STATE.tx = dragStart.tx + (rawDx / m.uScale);
          ATLAS_STATE.ty = dragStart.ty + (rawDy / m.uScale);
          scheduleUpdate();
        }
      } else if (pointers.size === 2 && pinchStartDist > 0) {
        didDrag = true;
        var pts = Array.from(pointers.values());
        var curDist = dist(pts[0], pts[1]);
        var mid = clientToSvg((pts[0].clientX + pts[1].clientX) / 2, (pts[0].clientY + pts[1].clientY) / 2, m);
        var nextScale = Math.max(1, Math.min(5, pinchStartScale * (curDist / pinchStartDist)));
        var wx = (mid.x - ATLAS_STATE.tx) / ATLAS_STATE.scale;
        var wy = (mid.y - ATLAS_STATE.ty) / ATLAS_STATE.scale;
        ATLAS_STATE.scale = nextScale;
        ATLAS_STATE.tx = mid.x - wx * nextScale;
        ATLAS_STATE.ty = mid.y - wy * nextScale;
        scheduleUpdate();
      }
    });

    function runInertia() {
      if (Math.abs(velX) < 0.35 && Math.abs(velY) < 0.35) {
        renderMarkersAndLabels();
        return;
      }
      ATLAS_STATE.tx += velX;
      ATLAS_STATE.ty += velY;
      velX *= 0.88;
      velY *= 0.88;
      clampTransform();
      applyTransform();
      inertiaRaf = requestAnimationFrame(runInertia);
    }

    function endPtr(e) {
      var wasDragging = didDrag;
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinchStartDist = 0;
      if (pointers.size === 0) {
        dragStart = null;
        if (wasDragging) {
          suppressClickUntil = Date.now() + 260;
          if ((performance.now() - lastMoveTime) < 80 && (Math.abs(velX) > 1.2 || Math.abs(velY) > 1.2)) {
            inertiaRaf = requestAnimationFrame(runInertia);
          } else {
            renderMarkersAndLabels();
          }
        }
      }
    }
    stage.addEventListener('pointerup', endPtr);
    stage.addEventListener('pointercancel', endPtr);
    window.addEventListener('pointerup', function () {
      if (pointers.size > 0) { pointers.clear(); dragStart = null; }
    });

    // Double-click / double-tap zoom smoothly towards pointer
    stage.addEventListener('dblclick', function (e) {
      e.preventDefault();
      var m = getSvgMetrics();
      var pt = clientToSvg(e.clientX, e.clientY, m);
      var nextScale = Math.min(5, ATLAS_STATE.scale * 1.6);
      var wx = (pt.x - ATLAS_STATE.tx) / ATLAS_STATE.scale;
      var wy = (pt.y - ATLAS_STATE.ty) / ATLAS_STATE.scale;
      ATLAS_STATE.scale = nextScale;
      ATLAS_STATE.tx = pt.x - wx * nextScale;
      ATLAS_STATE.ty = pt.y - wy * nextScale;
      clampTransform();
      applyTransform();
      renderMarkersAndLabels();
    });

    function tickSmoothWheel() {
      var dx = targetTx - ATLAS_STATE.tx;
      var dy = targetTy - ATLAS_STATE.ty;
      if (Math.abs(dx) < 0.3 && Math.abs(dy) < 0.3) {
        ATLAS_STATE.tx = targetTx;
        ATLAS_STATE.ty = targetTy;
        clampTransform();
        applyTransform();
        smoothWheelRaf = 0;
        renderMarkersAndLabels();
        return;
      }
      ATLAS_STATE.tx += dx * 0.28;
      ATLAS_STATE.ty += dy * 0.28;
      clampTransform();
      applyTransform();
      smoothWheelRaf = requestAnimationFrame(tickSmoothWheel);
    }

    // Smooth Wheel behavior:
    // - Ctrl/Meta + Wheel (laptop trackpad pinch) -> zoom cleanly at cursor
    // - When zoomed in (> 1.02x), normal two-finger scroll / mouse wheel pans smoothly up/down/left/right!
    // - At 1.0x unzoomed, normal wheel lets the outer page scroll naturally unless scrolling horizontally.
    stage.addEventListener('wheel', function (e) {
      var m = getSvgMetrics();
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        stopMotion();
        var pt = clientToSvg(e.clientX, e.clientY, m);
        var factor = e.deltaY < 0 ? 1.15 : 0.87;
        var nextScale = Math.max(1, Math.min(5, ATLAS_STATE.scale * factor));
        var wx = (pt.x - ATLAS_STATE.tx) / ATLAS_STATE.scale;
        var wy = (pt.y - ATLAS_STATE.ty) / ATLAS_STATE.scale;
        ATLAS_STATE.scale = nextScale;
        ATLAS_STATE.tx = pt.x - wx * nextScale;
        ATLAS_STATE.ty = pt.y - wy * nextScale;
        clampTransform();
        applyTransform();
        renderMarkersAndLabels();
        return;
      }

      if (ATLAS_STATE.scale > 1.02) {
        e.preventDefault();
        if (!smoothWheelRaf) {
          targetTx = ATLAS_STATE.tx;
          targetTy = ATLAS_STATE.ty;
        }
        var panSpeed = 0.85 / m.uScale;
        targetTx -= (e.deltaX || 0) * panSpeed;
        targetTy -= (e.deltaY || 0) * panSpeed;
        var sz = m.sz;
        var s = ATLAS_STATE.scale;
        var pad = 160;
        targetTx = Math.max(sz.w * (1 - s) - pad, Math.min(pad, targetTx));
        targetTy = Math.max(sz.h * (1 - s) - pad, Math.min(pad, targetTy));
        if (!smoothWheelRaf) {
          smoothWheelRaf = requestAnimationFrame(tickSmoothWheel);
        }
      }
    }, { passive: false });
  }

  // Inject single draw animation style once
  if (!document.getElementById('atlasDrawCss')) {
    var st = document.createElement('style');
    st.id = 'atlasDrawCss';
    st.textContent = '@keyframes atlasDrawPath { from { stroke-dashoffset: 100; } to { stroke-dashoffset: 0; } } @media (prefers-reduced-motion: reduce) { #atlasRiversLayer path { animation: none !important; } }';
    document.head.appendChild(st);
  }

  window.__GEO_ATLAS__ = {
    init: async function () {
      var root = document.getElementById('geoAtlasView');
      if (root && !ATLAS_DATA.loaded) {
        root.innerHTML = '<div class="light-card p-10 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-sm font-bold text-slate-600 dark:text-slate-300">Loading Verified UPSC Geo &amp; Places-in-News Atlas...</div>';
      }
      await ensureAtlasData();
      renderAtlasShell();
      updateToggleButtons();
      applyTransform();
      renderMapGeometry();
      renderDossierPanel();
    },
    refreshTheme: function () {
      if (ATLAS_DATA.loaded) renderMapGeometry();
    },
    setScope: function (scope) {
      if (ATLAS_STATE.scope === scope && ATLAS_STATE.atlasMode === 'geo') return;
      ATLAS_STATE.atlasMode = 'geo';
      ATLAS_STATE.scope = scope;
      ATLAS_STATE.layer = 'all';
      ATLAS_STATE.selectedPlaceId = null;
      ATLAS_STATE.selectedStateName = null;
      ATLAS_STATE.activeParallelId = null;
      ATLAS_STATE.activeBlocId = null;
      ATLAS_STATE.measurePts = [];
      ATLAS_STATE.tx = 0; ATLAS_STATE.ty = 0; ATLAS_STATE.scale = 1;
      if (scope === 'world') ensureBlocsData().then(function () { renderMapGeometry(); renderDossierPanel(); });
      updateToggleButtons();
      applyTransform();
      renderMapGeometry();
      renderDossierPanel();
    },
    setAtlasMode: function (mode) {
      var targetScope = (mode === 'drills' && DRILL_STATE.deck === 'world') ? 'world' : 'india';
      if (ATLAS_STATE.atlasMode === mode && ATLAS_STATE.scope === targetScope) return;
      ATLAS_STATE.atlasMode = mode;
      ATLAS_STATE.scope = targetScope;
      ATLAS_STATE.selectedPlaceId = null;
      ATLAS_STATE.selectedStateName = null;
      ATLAS_STATE.activeParallelId = null;
      ATLAS_STATE.activeBlocId = null;
      ATLAS_STATE.heatmapMode = false;
      ATLAS_STATE.gridOverlay = false;
      ATLAS_STATE.measureMode = false;
      ATLAS_STATE.measurePts = [];
      ATLAS_STATE.tx = 0; ATLAS_STATE.ty = 0; ATLAS_STATE.scale = 1;
      if (mode === 'drills') {
        if (DRILL_STATE.deck === 'history') {
          ensureHistoryData().then(function () {
            generateDrillQuestion();
            updateToggleButtons(); applyTransform(); renderMapGeometry(); renderMarkersAndLabels(); renderDossierPanel();
          });
          return;
        }
        generateDrillQuestion();
      }
      updateToggleButtons();
      applyTransform();
      renderMapGeometry();
      renderMarkersAndLabels();
      renderDossierPanel();
      if (mode === 'thematic') {
        ensureThematicData().then(function () {
          if (ATLAS_STATE.atlasMode === 'thematic') {
            renderMapGeometry();
            renderMarkersAndLabels();
            renderDossierPanel();
          }
        });
      } else if (mode === 'history') {
        ensureHistoryData().then(function () {
          if (ATLAS_STATE.atlasMode === 'history') {
            renderMapGeometry();
            renderMarkersAndLabels();
            renderDossierPanel();
          }
        });
      }
    },

    setDrillType: function (t) {
      DRILL_STATE.type = t;
      generateDrillQuestion();
      updateToggleButtons();
      renderMarkersAndLabels();
      renderDossierPanel();
    },

    setDrillDeck: function (dk) {
      DRILL_STATE.deck = dk;
      ATLAS_STATE.scope = (dk === 'world') ? 'world' : 'india';
      ATLAS_STATE.tx = 0; ATLAS_STATE.ty = 0; ATLAS_STATE.scale = 1;
      if (dk === 'history' && !ATLAS_DATA.history) {
        ensureHistoryData().then(function () {
          generateDrillQuestion();
          updateToggleButtons(); applyTransform(); renderMapGeometry(); renderMarkersAndLabels(); renderDossierPanel();
        });
        return;
      }
      generateDrillQuestion();
      updateToggleButtons(); applyTransform(); renderMapGeometry(); renderMarkersAndLabels(); renderDossierPanel();
    },

    nextDrill: function () {
      generateDrillQuestion();
      renderMarkersAndLabels();
      renderDossierPanel();
    },

    moveDrillOrder: function (idx, delta) {
      if (DRILL_STATE.checked) return;
      var ni = idx + delta;
      var arr = DRILL_STATE.userOrder;
      if (ni < 0 || ni >= arr.length) return;
      var tmp = arr[idx]; arr[idx] = arr[ni]; arr[ni] = tmp;
      renderDossierPanel();
    },

    checkDrillOrder: function () {
      var q = DRILL_STATE.question;
      if (!q || q.type !== 'order' || DRILL_STATE.checked) return;
      DRILL_STATE.checked = true;
      var ok = DRILL_STATE.userOrder.every(function (pid, i) { return q.correctIds[i] === pid; });
      DRILL_STATE.total += 1;
      if (ok) { DRILL_STATE.score += 1; DRILL_STATE.streak += 1; } else { DRILL_STATE.streak = 0; }
      renderMarkersAndLabels();
      renderDossierPanel();
    },

    tapDrillPairLeft: function (idx) {
      if (DRILL_STATE.checked) return;
      DRILL_STATE.activeLeftIdx = (DRILL_STATE.activeLeftIdx === idx) ? null : idx;
      renderDossierPanel();
    },

    tapDrillPairRight: function (rIdx) {
      if (DRILL_STATE.checked || DRILL_STATE.activeLeftIdx === null) return;
      DRILL_STATE.userPairs[DRILL_STATE.activeLeftIdx] = rIdx;
      DRILL_STATE.activeLeftIdx = null;
      renderDossierPanel();
    },

    checkDrillPairs: function () {
      var q = DRILL_STATE.question;
      if (!q || q.type !== 'pairs' || DRILL_STATE.checked) return;
      DRILL_STATE.checked = true;
      var okCnt = q.items.filter(function (it, i) {
        var r = DRILL_STATE.userPairs[i];
        return r !== undefined && q.rightOpts[r].origIdx === i;
      }).length;
      DRILL_STATE.total += 1;
      if (okCnt >= 3) { DRILL_STATE.score += 1; DRILL_STATE.streak += 1; } else { DRILL_STATE.streak = 0; }
      renderMarkersAndLabels();
      renderDossierPanel();
    },

    setThematicTab: function (tab) {
      if (ATLAS_STATE.thematicTab === tab) return;
      ATLAS_STATE.thematicTab = tab;
      ATLAS_STATE.thematicCatId = null;
      ATLAS_STATE.selectedStateName = null;
      updateToggleButtons();
      renderMapGeometry();
      renderDossierPanel();
    },

    setThematicCat: function (cid) {
      ATLAS_STATE.thematicCatId = (ATLAS_STATE.thematicCatId === cid) ? null : cid;
      renderMapGeometry();
      renderDossierPanel();
    },

    setHistoryLayer: function (lk) {
      ATLAS_STATE.historyLayer = lk;
      ATLAS_STATE.selectedPlaceId = null;
      updateToggleButtons();
      renderMapGeometry();
      renderMarkersAndLabels();
      renderDossierPanel();
    },

    drillThematicPyqs: function () {
      var tRoot = ATLAS_DATA.thematic;
      var tData = tRoot && (tRoot[ATLAS_STATE.thematicTab] || tRoot.soils);
      if (!tData || !(tData.pyqs || []).length) return;
      getBridge().launchDrill(tData.pyqs || [], [], tData.title + ' — UPSC PYQ Drill');
    },

    setLayer: function (lk) {
      ATLAS_STATE.layer = lk;
      updateToggleButtons();
      renderMapGeometry();
      renderDossierPanel();
    },
    setMonth: function (m) {
      ATLAS_STATE.monthFilter = m;
      renderMapGeometry();
      renderDossierPanel();
    },
    toggleHeatmap: function () {
      ATLAS_STATE.heatmapMode = !ATLAS_STATE.heatmapMode;
      if (ATLAS_STATE.heatmapMode) {
        ATLAS_STATE.selectedPlaceId = null;
        ATLAS_STATE.selectedStateName = null;
        ATLAS_STATE.activeParallelId = null;
        ATLAS_STATE.tx = 0; ATLAS_STATE.ty = 0; ATLAS_STATE.scale = 1;
        applyTransform();
      }
      updateToggleButtons();
      renderMapGeometry();
      renderDossierPanel();
    },
    toggleGridOverlay: function () {
      ATLAS_STATE.gridOverlay = !ATLAS_STATE.gridOverlay;
      ensureBlocsData().then(function () {
        if (ATLAS_STATE.gridOverlay) renderDossierPanel();
      });
      if (ATLAS_STATE.gridOverlay) {
        ATLAS_STATE.selectedPlaceId = null;
        ATLAS_STATE.selectedStateName = null;
        ATLAS_STATE.activeBlocId = null;
        ATLAS_STATE.tx = 0; ATLAS_STATE.ty = 0; ATLAS_STATE.scale = 1;
        applyTransform();
      } else {
        ATLAS_STATE.activeParallelId = null;
      }
      updateToggleButtons();
      renderMapGeometry();
      renderDossierPanel();
    },
    setParallel: function (pid) {
      ATLAS_STATE.activeParallelId = (ATLAS_STATE.activeParallelId === pid) ? null : pid;
      ATLAS_STATE.activeBlocId = null;
      ATLAS_STATE.heatmapMode = false;
      ensureBlocsData().then(function () {
        updateToggleButtons();
        renderMapGeometry();
        renderDossierPanel();
      });
    },
    setBloc: function (bid) {
      ATLAS_STATE.activeBlocId = bid || null;
      if (ATLAS_STATE.activeBlocId) {
        ATLAS_STATE.selectedPlaceId = null;
        ATLAS_STATE.selectedStateName = null;
        ATLAS_STATE.activeParallelId = null;
        ATLAS_STATE.heatmapMode = false;
        ATLAS_STATE.tx = 0; ATLAS_STATE.ty = 0; ATLAS_STATE.scale = 1;
        applyTransform();
      }
      ensureBlocsData().then(function () {
        updateToggleButtons();
        renderMapGeometry();
        renderDossierPanel();
      });
    },
    drillBloc: function () {
      var b = getActiveBlocObj();
      if (!b) return;
      getBridge().launchDrill(b.pyqs || [], b.cas || [], b.name + ' Drill');
    },
    toggleMeasureMode: function () {
      ATLAS_STATE.measureMode = !ATLAS_STATE.measureMode;
      if (!ATLAS_STATE.measureMode) ATLAS_STATE.measurePts = [];
      updateToggleButtons();
      renderMeasureOverlay();
    },
    clearMeasure: function () {
      ATLAS_STATE.measurePts = [];
      renderMeasureOverlay();
    },
    drillGridPyqs: function () {
      var title = ATLAS_STATE.scope === 'india' ? 'India Spatial Grid, Borders & Channels PYQs' : 'Global Lat/Long, Solstice & IDL PYQs';
      getBridge().launchDrill(getGridPyqIds(), [], title);
    },
    onSearch: function (val) {
      ATLAS_STATE.searchQuery = val || '';
      var dd = document.getElementById('atlasSearchDropdown');
      var q = ATLAS_STATE.searchQuery.trim().toLowerCase();
      if (!dd) return;
      if (!q) {
        dd.classList.add('hidden');
        renderMapGeometry();
        renderDossierPanel();
        return;
      }
      var allPlaces = ATLAS_STATE.atlasMode === 'history'
        ? ((ATLAS_DATA.history && ATLAS_DATA.history.places) || [])
        : ((ATLAS_DATA.places && ATLAS_DATA.places.places) || []);
      var hits = allPlaces.filter(function (p) {
        var dimTxt = (p.dimensions || []).map(function (d) { return d.key + ' ' + d.text; }).join(' ');
        return (p.name + ' ' + p.region + ' ' + (p.states || []).join(' ') + ' ' + dimTxt + ' ' + (p.trap || '')).toLowerCase().indexOf(q) !== -1;
      }).slice(0, 8);

      if (hits.length === 0) {
        dd.innerHTML = '<div class="p-3 text-xs text-slate-500">No mapped place matches "' + esc(val) + '"</div>';
      } else {
        dd.innerHTML = hits.map(function (p) {
          var meta = LAYER_META[p.layer] || { icon: '📍', label: p.layer };
          return '<button type="button" onclick="window.__GEO_ATLAS__.jumpToPlace(\'' + p.id + '\')" class="w-full text-left px-3 py-2 hover:bg-amber-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2 text-xs cursor-pointer">' +
            '<span class="font-bold text-slate-900 dark:text-white truncate">' + meta.icon + ' ' + esc(p.name) + '</span>' +
            '<span class="text-[10px] font-mono text-slate-500 shrink-0">' + (p.scope === 'india' ? '🇮🇳' : '🌍') + ' ' + esc(p.region) + '</span>' +
          '</button>';
        }).join('');
      }
      dd.classList.remove('hidden');
    },
    jumpToPlace: function (pid) {
      var p = getPlaceById(pid);
      var dd = document.getElementById('atlasSearchDropdown');
      var inp = document.getElementById('atlasSearchInput');
      if (dd) dd.classList.add('hidden');
      if (inp) inp.value = '';
      ATLAS_STATE.searchQuery = '';
      if (!p) return;
      if (p.scope !== ATLAS_STATE.scope) {
        ATLAS_STATE.scope = p.scope;
        ATLAS_STATE.layer = 'all';
        updateToggleButtons();
      }
      this.selectPlace(pid);
    },
    selectPlace: function (pid) {
      var p = getPlaceById(pid);
      if (!p) return;
      ATLAS_STATE.selectedPlaceId = pid;
      ATLAS_STATE.revealedIds[pid] = true;
      ATLAS_STATE.selectedStateName = null;
      ATLAS_STATE.activeTab = 'facts';
      focusOnPoint(p.xy[0], p.xy[1], ATLAS_STATE.scope === 'india' ? 2.2 : 2.6);
      renderMapGeometry();
      renderDossierPanel();
    },
    toggleMastered: function (pid) {
      if (!pid) return;
      if (ATLAS_PROGRESS.mastered[pid]) delete ATLAS_PROGRESS.mastered[pid];
      else {
        ATLAS_PROGRESS.mastered[pid] = true;
        delete ATLAS_PROGRESS.revise[pid];
      }
      saveAtlasProgress();
      var badge = document.getElementById('atlasMasteryBadge');
      if (badge) badge.textContent = '✓ ' + Object.keys(ATLAS_PROGRESS.mastered).length + ' Mastered';
      renderMarkersAndLabels();
      renderDossierPanel();
    },
    toggleRevise: function (pid) {
      if (!pid) return;
      if (ATLAS_PROGRESS.revise[pid]) delete ATLAS_PROGRESS.revise[pid];
      else ATLAS_PROGRESS.revise[pid] = true;
      saveAtlasProgress();
      renderMarkersAndLabels();
      renderDossierPanel();
    },
    toggleBlindLabels: function () {
      ATLAS_STATE.blindLabels = !ATLAS_STATE.blindLabels;
      if (!ATLAS_STATE.blindLabels) ATLAS_STATE.revealedIds = {};
      updateToggleButtons();
      renderMarkersAndLabels();
    },
    exportMapPng: function () {
      var svgEl = document.getElementById('atlasSvg');
      if (!svgEl) return;
      var sz = getSvgViewSize();
      var clone = svgEl.cloneNode(true);
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clone.setAttribute('width', sz.w * 2);
      clone.setAttribute('height', sz.h * 2);
      clone.setAttribute('viewBox', '0 0 ' + sz.w + ' ' + sz.h);
      var isDark = document.documentElement.classList.contains('dark');
      var bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      bg.setAttribute('x', '0'); bg.setAttribute('y', '0');
      bg.setAttribute('width', String(sz.w)); bg.setAttribute('height', String(sz.h));
      bg.setAttribute('fill', isDark ? '#071122' : '#f0f9ff');
      clone.insertBefore(bg, clone.firstChild);
      var wm = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      wm.setAttribute('x', '16'); wm.setAttribute('y', String(sz.h - 14));
      wm.setAttribute('font-size', '12'); wm.setAttribute('font-weight', '700');
      wm.setAttribute('font-family', 'system-ui, sans-serif');
      wm.setAttribute('fill', isDark ? '#94a3b8' : '#475569');
      wm.textContent = 'CookedMains Geo Atlas • cookedmains.com' + (ATLAS_STATE.blindLabels ? ' (Blind Practice)' : '');
      clone.appendChild(wm);
      var xml = new XMLSerializer().serializeToString(clone);
      var blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var img = new Image();
      img.onload = function () {
        var canvas = document.createElement('canvas');
        canvas.width = sz.w * 2;
        canvas.height = sz.h * 2;
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        URL.revokeObjectURL(url);
        var a = document.createElement('a');
        a.download = 'cookedmains-atlas-' + ATLAS_STATE.scope + (ATLAS_STATE.blindLabels ? '-blind' : '') + '.png';
        a.href = canvas.toDataURL('image/png');
        document.body.appendChild(a);
        a.click();
        a.remove();
      };
      img.src = url;
    },
    selectRegion: function (name) {
      ATLAS_STATE.selectedStateName = name;
      ATLAS_STATE.selectedPlaceId = null;
      var data = ATLAS_STATE.scope === 'india' ? ATLAS_DATA.india : ATLAS_DATA.world;
      var feat = (data && data.features || []).find(function (f) { return f.name === name; });
      if (feat && feat.bbox) focusOnBbox(feat.bbox);
      renderMapGeometry();
      renderDossierPanel();
      if (!ATLAS_DATA.blocs) {
        ensureBlocsData().then(function () {
          if (ATLAS_STATE.selectedStateName === name) renderDossierPanel();
        });
      }
    },
    focusCluster: function (cx, cy) {
      focusOnPoint(cx, cy, Math.max(2.1, ATLAS_STATE.scale * 1.65));
    },
    clearSelection: function () {
      ATLAS_STATE.selectedPlaceId = null;
      ATLAS_STATE.selectedStateName = null;
      renderMapGeometry();
      renderDossierPanel();
    },
    setTab: function (tab) {
      ATLAS_STATE.activeTab = tab;
      renderDossierPanel();
    },
    zoomBy: function (factor) {
      var sz = getSvgViewSize();
      var cx = sz.w / 2, cy = sz.h / 2;
      var nextScale = Math.max(1, Math.min(5, ATLAS_STATE.scale * factor));
      var wx = (cx - ATLAS_STATE.tx) / ATLAS_STATE.scale;
      var wy = (cy - ATLAS_STATE.ty) / ATLAS_STATE.scale;
      ATLAS_STATE.scale = nextScale;
      ATLAS_STATE.tx = cx - wx * nextScale;
      ATLAS_STATE.ty = cy - wy * nextScale;
      clampTransform();
      applyTransform();
      renderMarkersAndLabels();
    },
    resetView: function () {
      ATLAS_STATE.tx = 0; ATLAS_STATE.ty = 0; ATLAS_STATE.scale = 1;
      applyTransform();
      renderMapGeometry();
    },
    drillSelected: function () {
      var p = getPlaceById(ATLAS_STATE.selectedPlaceId);
      if (!p) return;
      getBridge().launchDrill(p.pyq_ids || [], p.ca_ids || [], p.name + ' Map Drill');
    }
  };
})();
