/**
 * Main application controller for Ujjain Simhastha 2028 Pilgrim Offline PWA.
 *
 * Responsibilities:
 *  - Register Service Worker (/sw.js) and handle optional PWA install prompt.
 *  - Fetch live data from Flask /api/* endpoints every 15s while online.
 *  - Cache every successful payload in IndexedDB (SimhasthaDB) and seamlessly
 *    fall back to cached snapshots when offline or when fetch fails.
 *  - Render Home KPIs, Red-alert crowd banner with Haversine Green alternatives,
 *    Shipra River safety strip, Leaflet map pins, Services, Lost & Found form
 *    (with mandatory consent), and GPS-powered Emergency SOS panel.
 */
(function () {
  "use strict";

  const POLL_INTERVAL_MS = 15000;
  const DEMO_SOS_NUMBER = "+917340000100";

  const state = {
    zones: [],
    summary: null,
    sanitation: [],
    parking: [],
    riverAlerts: [],
    lostFound: [],
    searchQuery: "",
    sanitationFilter: "all",
    usingCachedData: false,
    lastSynced: null,
    pollTimer: null,
    deferredInstallPrompt: null,
  };

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function t(key) {
    return window.SimhasthaI18n ? window.SimhasthaI18n.t(key) : key;
  }

  function formatSyncTime(isoString) {
    if (!isoString) {
      return t("neverSynced");
    }
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) {
      return t("neverSynced");
    }
    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  }

  function haversineKm(lat1, lng1, lat2, lng2) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function findNearestGreenAlternative(redZone) {
    const greens = state.zones.filter((z) => z.status === "Green");
    if (!greens.length) {
      return null;
    }
    return greens.reduce((best, candidate) => {
      const dist = haversineKm(
        redZone.lat,
        redZone.lng,
        candidate.lat,
        candidate.lng
      );
      if (!best || dist < best.dist) {
        return { zone: candidate, dist };
      }
      return best;
    }, null);
  }

  function updateConnectionUI(isBackendLive) {
    const badge = document.getElementById("connection-badge");
    const text = document.getElementById("connection-text");
    const offlineBanner = document.getElementById("offline-banner");
    const lfWarning = document.getElementById("lf-offline-warning");
    const lfBtn = document.getElementById("lf-submit-btn");
    const lastSyncedEl = document.getElementById("last-synced-text");

    badge.className = `connection-badge ${isBackendLive ? "online" : "offline"}`;
    text.textContent = isBackendLive ? t("online") : t("offline");
    offlineBanner.classList.toggle("hidden", isBackendLive);
    lfWarning.classList.toggle("hidden", isBackendLive);
    if (lfBtn) {
      lfBtn.disabled = !isBackendLive;
    }
    lastSyncedEl.textContent = formatSyncTime(state.lastSynced);
  }

  /**
   * Probe /api/health (strictly network-only in sw.js) so connectivity reflects
   * real backend reachability rather than flaky navigator.onLine state.
   */
  async function probeBackendHealth() {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeoutId = controller
      ? window.setTimeout(() => controller.abort(), 4500)
      : null;

    try {
      const response = await fetch("/api/health", {
        method: "GET",
        cache: "no-store",
        signal: controller ? controller.signal : undefined,
      });
      return response.ok && response.headers.get("X-From-SW-Cache") !== "1";
    } catch (_err) {
      return false;
    } finally {
      if (timeoutId) {
        window.clearTimeout(timeoutId);
      }
    }
  }

  async function fetchJsonWithCache(url, cacheKey) {
    try {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const servedFromSwCache = response.headers.get("X-From-SW-Cache") === "1";
      const data = await response.json();
      if (!servedFromSwCache) {
        await window.SimhasthaDB.saveSnapshot(cacheKey, data);
      }
      return { data, fromCache: servedFromSwCache };
    } catch (_err) {
      const cached = await window.SimhasthaDB.loadSnapshot(cacheKey);
      if (cached && cached.payload) {
        return { data: cached.payload, fromCache: true, updatedAt: cached.updatedAt };
      }
      return { data: null, fromCache: true };
    }
  }

  async function loadCachedInitialState() {
    const [z, s, p, r, lf, lastSync] = await Promise.all([
      window.SimhasthaDB.loadSnapshot("zones"),
      window.SimhasthaDB.loadSnapshot("sanitation"),
      window.SimhasthaDB.loadSnapshot("parking"),
      window.SimhasthaDB.loadSnapshot("river_alerts"),
      window.SimhasthaDB.loadSnapshot("lost_found"),
      window.SimhasthaDB.loadLastSynced(),
    ]);

    if (z?.payload) {
      state.zones = z.payload.zones || [];
      state.summary = z.payload.summary || null;
    }
    if (s?.payload) state.sanitation = s.payload.sanitation_points || [];
    if (p?.payload) state.parking = p.payload.parking_slots || [];
    if (r?.payload) state.riverAlerts = r.payload.river_alerts || [];
    if (lf?.payload) state.lostFound = lf.payload.reports || [];
    if (lastSync) state.lastSynced = lastSync;

    if (state.zones.length) {
      renderAll();
    }
  }

  async function syncAllData() {
    const healthPromise = probeBackendHealth();
    const resultsPromise = Promise.all([
      fetchJsonWithCache("/api/zones", "zones"),
      fetchJsonWithCache("/api/sanitation", "sanitation"),
      fetchJsonWithCache("/api/parking", "parking"),
      fetchJsonWithCache("/api/river-alerts", "river_alerts"),
      fetchJsonWithCache("/api/lost-found", "lost_found"),
    ]);

    const [healthOk, results] = await Promise.all([healthPromise, resultsPromise]);
    const [zRes, sRes, pRes, rRes, lfRes] = results;

    if (zRes.data) {
      state.zones = zRes.data.zones || [];
      state.summary = zRes.data.summary || null;
    }
    if (sRes.data) state.sanitation = sRes.data.sanitation_points || [];
    if (pRes.data) state.parking = pRes.data.parking_slots || [];
    if (rRes.data) state.riverAlerts = rRes.data.river_alerts || [];
    if (lfRes.data) state.lostFound = lfRes.data.reports || [];

    // Consider app Online (Live) whenever the health probe succeeds OR live
    // /api/zones data returned straight from the Flask backend (not SW cache).
    // This prevents a single transient secondary error or stale navigator.onLine
    // from locking the entire app into Offline Mode.
    const isLive = healthOk || (!zRes.fromCache && zRes.data !== null);
    if (isLive) {
      const nowIso = new Date().toISOString();
      state.lastSynced = nowIso;
      await window.SimhasthaDB.saveLastSynced(nowIso);
    }

    state.usingCachedData = !isLive;
    updateConnectionUI(isLive);
    renderAll();
  }

  function translateCategory(cat) {
    if (cat === "Ghat") return t("categoryGhat");
    if (cat === "Temple") return t("categoryTemple");
    return cat;
  }

  function translateSanitationType(type) {
    if (type === "Toilet") return t("typeToilet");
    if (type === "Water") return t("typeWater");
    if (type === "Medical") return t("typeMedical");
    return type;
  }

  function translateSanitationStatus(status) {
    if (status === "Functional") return t("sanFunctional");
    if (status === "Needs Cleaning") return t("sanNeedsCleaning");
    if (status === "Empty") return t("sanEmpty");
    return status;
  }

  function translateParkingStatus(status) {
    if (status === "Available") return t("parkAvailable");
    if (status === "Limited") return t("parkLimited");
    if (status === "Full") return t("parkFull");
    return status;
  }

  function translateRiverStatus(status) {
    if (status === "Safe") return t("riverSafe");
    if (status === "Warning") return t("riverWarning");
    if (status === "Danger") return t("riverDanger");
    return status;
  }

  function translateLostFoundStatus(status) {
    if (status === "Found") return t("lfFound");
    if (status === "Missing") return t("lfMissing");
    return status;
  }

  function matchesSearch(fields) {
    const q = state.searchQuery.trim().toLowerCase();
    if (!q) return true;
    return fields.some((f) => String(f ?? "").toLowerCase().includes(q));
  }

  function getStatusLabel(status) {
    if (status === "Green") return t("statusGreen");
    if (status === "Yellow") return t("statusYellow");
    if (status === "Red") return t("statusRed");
    return status;
  }

  function renderCrowdAlertBanner() {
    const banner = document.getElementById("crowd-alert-banner");
    const redZones = state.zones.filter((z) => z.status === "Red");

    if (!redZones.length) {
      banner.classList.add("hidden");
      banner.innerHTML = "";
      return;
    }

    const rows = redZones
      .map((rz) => {
        const alt = findNearestGreenAlternative(rz);
        const altHtml = alt
          ? `<button type="button" class="alert-alt-btn" data-focus-lat="${alt.zone.lat}" data-focus-lng="${alt.zone.lng}">
               ${escapeHtml(t("saferAltPrefix"))} ${escapeHtml(alt.zone.name)} (${alt.dist.toFixed(1)} km)
             </button>`
          : "";
        return `
          <div class="alert-item">
            <span><strong>${escapeHtml(rz.name)}</strong> — ${escapeHtml(rz.crowd_percentage)}% ${escapeHtml(t("fullLabel"))} (${Number(rz.current_crowd).toLocaleString()} / ${Number(rz.max_capacity).toLocaleString()})</span>
            ${altHtml}
          </div>`;
      })
      .join("");

    banner.innerHTML = `
      <div class="alert-banner-title">⚠ ${escapeHtml(t("alertTitle"))}</div>
      ${rows}
    `;
    banner.classList.remove("hidden");
    bindFocusButtons(banner);
  }

  function renderRiverAlert() {
    const strip = document.getElementById("river-alert-strip");
    const noteEl = document.getElementById("river-note");
    const levelEl = document.getElementById("river-level");
    const badgeEl = document.getElementById("river-badge");

    const latest = state.riverAlerts[0];
    if (!latest) {
      noteEl.textContent = "No river alert data available.";
      return;
    }

    const lvl = String(latest.alert_level || "Safe").toLowerCase();
    strip.className = `river-strip ${lvl}`;
    noteEl.textContent =
      latest.weather_note || `${latest.river_name} river monitoring active.`;
    levelEl.textContent = `${Number(latest.water_level_meters).toFixed(1)} m`;

    const pillClass =
      lvl === "danger"
        ? "status-red"
        : lvl === "warning"
        ? "status-yellow"
        : "status-green";
    badgeEl.className = `status-pill ${pillClass}`;
    badgeEl.textContent = translateRiverStatus(latest.alert_level);
  }

  function renderSummary() {
    const s = state.summary || {
      total_crowd: state.zones.reduce((acc, z) => acc + z.current_crowd, 0),
      green: state.zones.filter((z) => z.status === "Green").length,
      yellow: state.zones.filter((z) => z.status === "Yellow").length,
      red: state.zones.filter((z) => z.status === "Red").length,
    };

    document.getElementById("sum-total-crowd").textContent = Number(
      s.total_crowd || 0
    ).toLocaleString();
    document.getElementById("sum-green").textContent = s.green ?? 0;
    document.getElementById("sum-yellow").textContent = s.yellow ?? 0;
    document.getElementById("sum-red").textContent = s.red ?? 0;
  }

  function renderZones() {
    const container = document.getElementById("zones-list");
    const filtered = state.zones.filter((z) =>
      matchesSearch([z.name, z.category, z.status])
    );

    if (!filtered.length) {
      container.innerHTML = `<div class="card empty-state">${escapeHtml(t("noResults"))}</div>`;
      return;
    }

    container.innerHTML = filtered
      .map((z) => {
        const cls = z.status.toLowerCase();
        const widthPct = Math.min(100, Math.max(0, Number(z.crowd_percentage) || 0));
        return `
          <article class="card">
            <div class="card-top">
              <div>
                <h3 class="card-title">${escapeHtml(z.name)}</h3>
                <div class="card-meta">${escapeHtml(translateCategory(z.category))}</div>
              </div>
              <span class="status-pill status-${cls}">${escapeHtml(getStatusLabel(z.status))}</span>
            </div>
            <div class="progress-track" aria-hidden="true">
              <div class="progress-fill ${cls}" style="width:${widthPct}%"></div>
            </div>
            <div class="card-stats">
              <span><strong>${Number(z.current_crowd).toLocaleString()}</strong> / ${Number(z.max_capacity).toLocaleString()} ${escapeHtml(t("capacityLabel"))}</span>
              <strong>${escapeHtml(z.crowd_percentage)}%</strong>
            </div>
            <button type="button" class="card-link-btn" data-focus-lat="${z.lat}" data-focus-lng="${z.lng}">
              ${escapeHtml(t("viewOnMap"))}
            </button>
          </article>`;
      })
      .join("");

    bindFocusButtons(container);
  }

  function renderSanitation() {
    const container = document.getElementById("sanitation-list");
    const filtered = state.sanitation.filter((pt) => {
      const typeOk =
        state.sanitationFilter === "all" || pt.type === state.sanitationFilter;
      return typeOk && matchesSearch([pt.name, pt.type, pt.status]);
    });

    if (!filtered.length) {
      container.innerHTML = `<div class="card empty-state">${escapeHtml(t("noResults"))}</div>`;
      return;
    }

    container.innerHTML = filtered
      .map((pt) => {
        const pillClass =
          pt.status === "Functional"
            ? "status-green"
            : pt.status === "Needs Cleaning"
            ? "status-yellow"
            : "status-red";
        return `
          <article class="card">
            <div class="card-top">
              <div>
                <h3 class="card-title">${escapeHtml(pt.name)}</h3>
                <div class="card-meta">${escapeHtml(translateSanitationType(pt.type))}</div>
              </div>
              <span class="status-pill ${pillClass}">${escapeHtml(translateSanitationStatus(pt.status))}</span>
            </div>
            <button type="button" class="card-link-btn" data-focus-lat="${pt.lat}" data-focus-lng="${pt.lng}">
              ${escapeHtml(t("viewOnMap"))}
            </button>
          </article>`;
      })
      .join("");

    bindFocusButtons(container);
  }

  function renderParking() {
    const container = document.getElementById("parking-list");
    const filtered = state.parking.filter((slot) =>
      matchesSearch([slot.name, slot.status, "parking"])
    );

    if (!filtered.length) {
      container.innerHTML = `<div class="card empty-state">${escapeHtml(t("noResults"))}</div>`;
      return;
    }

    container.innerHTML = filtered
      .map((slot) => {
        const pillClass =
          slot.status === "Available"
            ? "status-green"
            : slot.status === "Limited"
            ? "status-yellow"
            : "status-red";
        const pct = slot.total_capacity
          ? Math.round((slot.available_slots / slot.total_capacity) * 100)
          : 0;
        return `
          <article class="card">
            <div class="card-top">
              <div>
                <h3 class="card-title">${escapeHtml(slot.name)}</h3>
                <div class="card-meta">${Number(slot.available_slots)} / ${Number(slot.total_capacity)} ${escapeHtml(t("slotsAvailable"))}</div>
              </div>
              <span class="status-pill ${pillClass}">${escapeHtml(translateParkingStatus(slot.status))}</span>
            </div>
            <div class="progress-track" aria-hidden="true">
              <div class="progress-fill ${pillClass.replace("status-", "")}" style="width:${pct}%"></div>
            </div>
            <button type="button" class="card-link-btn" data-focus-lat="${slot.lat}" data-focus-lng="${slot.lng}">
              ${escapeHtml(t("viewOnMap"))}
            </button>
          </article>`;
      })
      .join("");

    bindFocusButtons(container);
  }

  function renderLostFound() {
    const container = document.getElementById("lost-found-list");
    const filtered = state.lostFound.filter((rep) =>
      matchesSearch([rep.person_name, rep.last_seen, rep.description, rep.status])
    );

    if (!filtered.length) {
      container.innerHTML = `<div class="card empty-state">${escapeHtml(t("lfEmpty"))}</div>`;
      return;
    }

    container.innerHTML = filtered
      .map((rep) => {
        const pillClass = rep.status === "Found" ? "status-green" : "status-red";
        const ageText = rep.age !== null && rep.age !== undefined ? `${t("lfAgePrefix")} ${rep.age} • ` : "";
        return `
          <article class="card">
            <div class="card-top">
              <div>
                <h3 class="card-title">${escapeHtml(rep.person_name)}</h3>
                <div class="card-meta">${escapeHtml(ageText)}${escapeHtml(t("lfLastSeenPrefix"))} ${escapeHtml(rep.last_seen)}</div>
              </div>
              <span class="status-pill ${pillClass}">${escapeHtml(translateLostFoundStatus(rep.status))}</span>
            </div>
            ${rep.description ? `<p class="card-meta">${escapeHtml(rep.description)}</p>` : ""}
          </article>`;
      })
      .join("");
  }

  function renderMap() {
    if (!window.SimhasthaMap) return;
    window.SimhasthaMap.renderMarkers({
      zones: state.zones.filter((z) => matchesSearch([z.name, z.category, z.status])),
      sanitation: state.sanitation.filter((p) =>
        matchesSearch([p.name, p.type, p.status])
      ),
      parking: state.parking.filter((slot) =>
        matchesSearch([slot.name, slot.status, "parking"])
      ),
    });
  }

  function renderAll() {
    renderCrowdAlertBanner();
    renderRiverAlert();
    renderSummary();
    renderZones();
    renderSanitation();
    renderParking();
    renderLostFound();
    renderMap();
  }

  function switchTab(tabName) {
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === `tab-${tabName}`);
    });
    document.querySelectorAll(".bottom-nav button[data-tab]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-tab") === tabName);
    });
    if (tabName === "map" && window.SimhasthaMap) {
      window.SimhasthaMap.refreshSize();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function bindFocusButtons(root) {
    root.querySelectorAll("[data-focus-lat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const lat = parseFloat(btn.getAttribute("data-focus-lat"));
        const lng = parseFloat(btn.getAttribute("data-focus-lng"));
        switchTab("map");
        if (window.SimhasthaMap) {
          window.SimhasthaMap.focusLocation(lat, lng, 16);
        }
      });
    });
  }

  function handleSosTrigger() {
    const statusEl = document.getElementById("sos-status");
    const actionsEl = document.getElementById("sos-actions");
    const smsLink = document.getElementById("sos-sms-link");

    statusEl.textContent = t("sosReadingGps");
    actionsEl.classList.add("hidden");

    const buildSms = (coordsText) => {
      const body = `EMERGENCY SOS (Ujjain Simhastha 2028): Need urgent help. Location: ${coordsText}`;
      smsLink.href = `sms:${DEMO_SOS_NUMBER}?body=${encodeURIComponent(body)}`;
      actionsEl.classList.remove("hidden");
    };

    if (!("geolocation" in navigator)) {
      statusEl.textContent =
        "GPS is not supported on this device. Use the prefilled SOS SMS or dial 112 directly.";
      buildSms("GPS unavailable — please share nearest ghat or landmark.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(5);
        const lng = pos.coords.longitude.toFixed(5);
        statusEl.textContent = `GPS locked: ${lat}, ${lng} (±${Math.round(pos.coords.accuracy)} m). Tap below to send SOS SMS.`;
        buildSms(`${lat},${lng} https://maps.google.com/?q=${lat},${lng}`);
      },
      (err) => {
        const reason =
          err.code === err.PERMISSION_DENIED
            ? "Location permission denied."
            : "Unable to acquire GPS signal right now.";
        statusEl.textContent = `${reason} You can still open the offline SOS SMS template or call 112 immediately.`;
        buildSms("GPS unavailable — please describe nearest ghat/pillar.");
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
    );
  }

  async function handleLostFoundSubmit(event) {
    event.preventDefault();
    const feedback = document.getElementById("lf-feedback");
    const submitBtn = document.getElementById("lf-submit-btn");

    const personName = document.getElementById("lf-name").value.trim();
    const ageRaw = document.getElementById("lf-age").value.trim();
    const lastSeen = document.getElementById("lf-last-seen").value.trim();
    const description = document.getElementById("lf-description").value.trim();
    const consentGiven = document.getElementById("lf-consent").checked;

    feedback.className = "form-feedback";
    if (!consentGiven) {
      feedback.classList.add("err");
      feedback.textContent = "Please check the consent box before submitting.";
      return;
    }

    const payload = {
      person_name: personName,
      last_seen: lastSeen,
      description: description || null,
      consent_given: true,
    };
    if (ageRaw !== "") {
      payload.age = Number.parseInt(ageRaw, 10);
    }

    submitBtn.disabled = true;
    try {
      const response = await fetch("/api/lost-found", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Could not submit report.");
      }

      event.target.reset();
      feedback.classList.add("ok");
      feedback.textContent = "Report submitted successfully to the Lost & Found desk.";
      await syncAllData();
    } catch (err) {
      feedback.classList.add("err");
      feedback.textContent =
        err.message || "Offline or server unavailable. Please retry when online.";
    } finally {
      submitBtn.disabled = state.usingCachedData;
    }
  }

  function registerServiceWorker() {
    if ("serviceWorker" in navigator) {
      let refreshingForNewSw = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!refreshingForNewSw) {
          refreshingForNewSw = true;
          syncAllData();
        }
      });

      window.addEventListener("load", () => {
        navigator.serviceWorker
          .register("/sw.js", { scope: "/" })
          .then((reg) => {
            reg.update().catch(() => {});
          })
          .catch((err) => console.warn("[PWA] Service Worker registration failed:", err));
      });
    }
  }

  function setupInstallPrompt() {
    const installBtn = document.getElementById("install-btn");
    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault();
      state.deferredInstallPrompt = event;
      installBtn.classList.remove("hidden");
    });

    installBtn.addEventListener("click", async () => {
      if (!state.deferredInstallPrompt) return;
      state.deferredInstallPrompt.prompt();
      await state.deferredInstallPrompt.userChoice;
      state.deferredInstallPrompt = null;
      installBtn.classList.add("hidden");
    });
  }

  function bindEvents() {
    // Bottom nav tab switching
    document.querySelectorAll(".bottom-nav button[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.getAttribute("data-tab")));
    });

    // Hero quick-action pills
    document.querySelectorAll("[data-quick-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.getAttribute("data-quick-tab")));
    });
    document.querySelectorAll("[data-quick-scroll]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = document.getElementById(btn.getAttribute("data-quick-scroll"));
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });

    // Language selector
    const langSelect = document.getElementById("lang-select");
    langSelect.addEventListener("change", () => {
      window.SimhasthaI18n.setLanguage(langSelect.value);
      updateConnectionUI(!state.usingCachedData);
      renderAll();
    });

    // Manual refresh
    document.getElementById("refresh-btn").addEventListener("click", () => {
      syncAllData();
    });

    // Global search
    const searchInput = document.getElementById("global-search");
    const searchClear = document.getElementById("search-clear");
    searchInput.addEventListener("input", () => {
      state.searchQuery = searchInput.value;
      searchClear.classList.toggle("hidden", !state.searchQuery);
      renderAll();
    });
    searchClear.addEventListener("click", () => {
      searchInput.value = "";
      state.searchQuery = "";
      searchClear.classList.add("hidden");
      renderAll();
    });

    // Map layer filter chips
    document.querySelectorAll("[data-map-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-map-filter]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        window.SimhasthaMap.setFilter(btn.getAttribute("data-map-filter"), {
          zones: state.zones,
          sanitation: state.sanitation,
          parking: state.parking,
        });
      });
    });

    // Sanitation type chips
    document.querySelectorAll("[data-san-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-san-filter]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.sanitationFilter = btn.getAttribute("data-san-filter");
        renderSanitation();
      });
    });

    // SOS button & Lost/Found form
    document.getElementById("sos-trigger-btn").addEventListener("click", handleSosTrigger);
    document.getElementById("lost-found-form").addEventListener("submit", handleLostFoundSubmit);

    // Online / offline lifecycle events
    window.addEventListener("online", () => syncAllData());
    window.addEventListener("offline", () => {
      // Confirm with backend probe instead of trusting flaky browser flag alone.
      syncAllData();
    });
  }

  async function init() {
    const savedLang = window.SimhasthaI18n.getSavedLanguage();
    window.SimhasthaI18n.setLanguage(savedLang);

    window.SimhasthaMap.initMap("ujjain-map");
    bindEvents();
    registerServiceWorker();
    setupInstallPrompt();

    // Paint cached IndexedDB snapshot immediately before hitting network.
    await loadCachedInitialState();
    await syncAllData();

    // Auto-refresh every 15 seconds unconditionally so localhost/VPN recovery works.
    state.pollTimer = window.setInterval(() => {
      syncAllData();
    }, POLL_INTERVAL_MS);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
