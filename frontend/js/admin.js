/**
 * Admin Command & Control Portal controller for Ujjain Simhastha 2028.
 *
 * Security notes:
 *  - No passwords, tokens, or CCTV_API_KEY values are stored in frontend code.
 *  - Bearer token lives exclusively in sessionStorage (cleared on tab close).
 *  - Any 401/403 from an authenticated endpoint triggers graceful logout.
 */
(function () {
  "use strict";

  const TOKEN_KEY = "simhastha_admin_token";
  const POLL_INTERVAL_MS = 15000;

  const state = {
    token: null,
    user: null,
    zones: [],
    summary: null,
    sanitation: [],
    parking: [],
    lostFound: [],
    volunteers: [],
    riverAlerts: [],
    pollTimer: null,
    riverFormDirty: false,
  };

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message, type = "ok") {
    const container = document.getElementById("toast-container");
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    window.setTimeout(() => toast.remove(), 3500);
  }

  function getStoredToken() {
    try {
      return window.sessionStorage.getItem(TOKEN_KEY);
    } catch (_err) {
      return null;
    }
  }

  function setStoredToken(token) {
    try {
      if (token) {
        window.sessionStorage.setItem(TOKEN_KEY, token);
      } else {
        window.sessionStorage.removeItem(TOKEN_KEY);
      }
    } catch (_err) {
      // Ignore storage errors.
    }
  }

  function stopPolling() {
    if (state.pollTimer) {
      window.clearInterval(state.pollTimer);
      state.pollTimer = null;
    }
  }

  function startPolling() {
    stopPolling();
    const toggle = document.getElementById("auto-refresh-toggle");
    if (!toggle || !toggle.checked) {
      return;
    }
    state.pollTimer = window.setInterval(() => {
      if (state.token && toggle.checked) {
        refreshAllData();
      }
    }, POLL_INTERVAL_MS);
  }

  function showLoginView(errorMessage = "") {
    stopPolling();
    state.token = null;
    state.user = null;
    setStoredToken(null);

    document.getElementById("dashboard-view").classList.add("hidden");
    document.getElementById("login-view").classList.remove("hidden");
    document.getElementById("logout-btn").classList.add("hidden");
    document.getElementById("admin-user-pill").classList.add("hidden");

    const errEl = document.getElementById("login-error");
    if (errorMessage) {
      errEl.textContent = errorMessage;
      errEl.classList.remove("hidden");
    } else {
      errEl.classList.add("hidden");
      errEl.textContent = "";
    }
  }

  function showDashboardView() {
    document.getElementById("login-view").classList.add("hidden");
    document.getElementById("dashboard-view").classList.remove("hidden");
    document.getElementById("logout-btn").classList.remove("hidden");

    const pill = document.getElementById("admin-user-pill");
    pill.textContent = `${state.user.username} (${state.user.role})`;
    pill.classList.remove("hidden");

    if (window.SimhasthaMap) {
      window.SimhasthaMap.initMap("admin-map");
      window.SimhasthaMap.refreshSize();
    }
    startPolling();
  }

  /**
   * Fetch wrapper that attaches Bearer auth for protected endpoints and logs
   * out gracefully on 401/403 responses.
   */
  async function adminFetch(url, options = {}) {
    const headers = Object.assign(
      { "Content-Type": "application/json" },
      options.headers || {}
    );
    if (state.token) {
      headers.Authorization = `Bearer ${state.token}`;
    }

    const response = await fetch(url, {
      cache: "no-store",
      ...options,
      headers,
    });

    let data = {};
    try {
      data = await response.json();
    } catch (_err) {
      data = {};
    }

    if (response.status === 401 || response.status === 403) {
      showLoginView(
        data.error || "Session expired or unauthorized. Please sign in again."
      );
      throw new Error(data.error || "Unauthorized");
    }

    if (!response.ok) {
      throw new Error(data.error || `Request failed (${response.status})`);
    }
    return data;
  }

  async function verifyExistingSession() {
    const token = getStoredToken();
    if (!token) {
      showLoginView();
      return;
    }
    state.token = token;
    try {
      const data = await adminFetch("/api/auth/me", { method: "GET" });
      if (!data.user || data.user.role !== "Admin") {
        showLoginView("Admin privileges are required to access this portal.");
        return;
      }
      state.user = data.user;
      showDashboardView();
      await refreshAllData();
    } catch (_err) {
      // showLoginView already invoked by adminFetch on 401/403.
      if (!document.getElementById("login-view").classList.contains("hidden")) {
        return;
      }
      showLoginView("Could not verify session. Please sign in again.");
    }
  }

  async function handleLoginSubmit(event) {
    event.preventDefault();
    const username = document.getElementById("login-username").value.trim();
    const password = document.getElementById("login-password").value;
    const errEl = document.getElementById("login-error");
    const submitBtn = document.getElementById("login-submit-btn");

    errEl.classList.add("hidden");
    submitBtn.disabled = true;

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ username, password }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Invalid credentials.");
      }
      if (!data.user || data.user.role !== "Admin") {
        throw new Error("Admin role is required for the Command Center.");
      }

      state.token = data.token;
      state.user = data.user;
      setStoredToken(data.token);
      event.target.reset();

      showDashboardView();
      await refreshAllData();
      showToast(`Welcome, ${state.user.username}. Command Center ready.`);
    } catch (err) {
      errEl.textContent = err.message || "Unable to sign in.";
      errEl.classList.remove("hidden");
    } finally {
      submitBtn.disabled = false;
    }
  }

  async function refreshAllData() {
    try {
      const [z, s, p, lf, v, r] = await Promise.all([
        fetch("/api/zones", { cache: "no-store" }).then((res) => res.json()),
        fetch("/api/sanitation", { cache: "no-store" }).then((res) => res.json()),
        fetch("/api/parking", { cache: "no-store" }).then((res) => res.json()),
        fetch("/api/lost-found", { cache: "no-store" }).then((res) => res.json()),
        fetch("/api/volunteers", { cache: "no-store" }).then((res) => res.json()),
        fetch("/api/river-alerts", { cache: "no-store" }).then((res) => res.json()),
      ]);

      state.zones = z.zones || [];
      state.summary = z.summary || null;
      state.sanitation = s.sanitation_points || [];
      state.parking = p.parking_slots || [];
      state.lostFound = lf.reports || [];
      state.volunteers = v.volunteers || [];
      state.riverAlerts = r.river_alerts || [];

      document.getElementById("last-updated-text").textContent =
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });

      renderAll();
    } catch (_err) {
      showToast("Failed to refresh live data from backend.", "err");
    }
  }

  function statusBadgeClass(status) {
    const s = String(status || "").toLowerCase();
    if (["green", "safe", "functional", "available", "found", "active"].includes(s)) {
      return "green";
    }
    if (["yellow", "warning", "needs cleaning", "limited", "standby"].includes(s)) {
      return "yellow";
    }
    if (["red", "danger", "empty", "full", "missing", "off duty"].includes(s)) {
      return "red";
    }
    return "navy";
  }

  function renderKpis() {
    const sum = state.summary || {
      total_zones: state.zones.length,
      green: 0,
      yellow: 0,
      red: 0,
      total_crowd: 0,
      total_capacity: 0,
    };

    const pct = sum.total_capacity
      ? ((sum.total_crowd / sum.total_capacity) * 100).toFixed(1)
      : "0.0";

    document.getElementById("kpi-crowd").textContent =
      `${Number(sum.total_crowd).toLocaleString()} / ${Number(sum.total_capacity).toLocaleString()}`;
    document.getElementById("kpi-occupancy").textContent = `${pct}% overall occupancy`;

    document.getElementById("kpi-green").textContent = `${sum.green} Green`;
    document.getElementById("kpi-yellow").textContent = `${sum.yellow} Yellow`;
    document.getElementById("kpi-red").textContent = `${sum.red} Red`;
    document.getElementById("kpi-total-zones").textContent = `${sum.total_zones} monitored zones`;

    const missingCount = state.lostFound.filter((r) => r.status === "Missing").length;
    document.getElementById("kpi-missing").textContent = missingCount;
    document.getElementById("kpi-reports-total").textContent =
      `${state.lostFound.length} total consented reports`;

    const latestRiver = state.riverAlerts[0];
    const riverCard = document.getElementById("kpi-river-card");
    if (latestRiver) {
      const lvl = latestRiver.alert_level.toLowerCase();
      riverCard.className = `kpi-card ${lvl}`;
      document.getElementById("kpi-river-status").textContent = latestRiver.alert_level;
      document.getElementById("kpi-river-level").textContent =
        `${Number(latestRiver.water_level_meters).toFixed(1)} m water level`;
    }
  }

  function renderCrowdPanel() {
    const grid = document.getElementById("crowd-grid");
    grid.innerHTML = state.zones
      .map((z) => {
        const cls = z.status.toLowerCase();
        const widthPct = Math.min(100, Math.max(0, Number(z.crowd_percentage) || 0));
        return `
          <article class="zone-sim-card status-${cls}" data-zone-card="${z.id}">
            <div class="zone-sim-top">
              <div>
                <h3>${escapeHtml(z.name)}</h3>
                <span class="zone-sim-meta">${escapeHtml(z.category)} &bull; Max ${Number(z.max_capacity).toLocaleString()}</span>
              </div>
              <span class="badge ${cls}">${escapeHtml(z.status)} (${escapeHtml(z.crowd_percentage)}%)</span>
            </div>

            <div class="progress-track">
              <div class="progress-fill ${cls}" style="width:${widthPct}%"></div>
            </div>

            <div class="slider-row">
              <input
                type="range"
                class="crowd-slider"
                min="0"
                max="${z.max_capacity}"
                step="10"
                value="${z.current_crowd}"
                data-zone-slider="${z.id}"
                aria-label="Crowd count for ${escapeHtml(z.name)}"
              />
              <span class="slider-val" id="slider-val-${z.id}">${Number(z.current_crowd).toLocaleString()}</span>
            </div>

            <div class="sim-actions">
              <span id="slider-pct-${z.id}">Preview: ${escapeHtml(z.crowd_percentage)}%</span>
              <button type="button" class="small-btn accent" data-apply-zone="${z.id}">Apply</button>
            </div>
          </article>`;
      })
      .join("");

    grid.querySelectorAll("[data-zone-slider]").forEach((slider) => {
      const zoneId = Number(slider.getAttribute("data-zone-slider"));
      const zone = state.zones.find((z) => z.id === zoneId);
      slider.addEventListener("input", () => {
        const val = Number(slider.value);
        const pct = zone && zone.max_capacity ? ((val / zone.max_capacity) * 100).toFixed(1) : "0.0";
        document.getElementById(`slider-val-${zoneId}`).textContent = val.toLocaleString();
        document.getElementById(`slider-pct-${zoneId}`).textContent = `Preview: ${pct}%`;
      });
    });

    grid.querySelectorAll("[data-apply-zone]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const zoneId = Number(btn.getAttribute("data-apply-zone"));
        const slider = grid.querySelector(`[data-zone-slider="${zoneId}"]`);
        const currentCrowd = Number.parseInt(slider.value, 10);

        btn.disabled = true;
        try {
          const result = await adminFetch("/api/admin/simulate-crowd", {
            method: "POST",
            body: JSON.stringify({
              zone_id: zoneId,
              current_crowd: currentCrowd,
            }),
          });
          showToast(
            `${result.zone.name} updated to ${result.zone.current_crowd.toLocaleString()} (${result.zone.status}).`
          );
          await refreshAllData();
        } catch (err) {
          showToast(err.message, "err");
        } finally {
          btn.disabled = false;
        }
      });
    });
  }

  function renderRiverPanel() {
    const latest = state.riverAlerts[0];
    const badge = document.getElementById("river-current-badge");
    const summary = document.getElementById("river-current-summary");

    if (!latest) {
      badge.className = "badge navy";
      badge.textContent = "No Data";
      summary.textContent = "No river alerts recorded yet. Submit the form below to create one.";
      return;
    }

    badge.className = `badge ${statusBadgeClass(latest.alert_level)}`;
    badge.textContent = latest.alert_level;
    summary.innerHTML = `
      <strong>${escapeHtml(latest.river_name)}</strong> &bull;
      ${Number(latest.water_level_meters).toFixed(1)} m &bull;
      ${escapeHtml(latest.weather_note || "No advisory note")}
    `;

    // Avoid overwriting user edits mid-typing during background polling.
    if (!state.riverFormDirty) {
      document.getElementById("river-water-level").value = latest.water_level_meters;
      document.getElementById("river-alert-level").value = latest.alert_level;
      document.getElementById("river-weather-note").value = latest.weather_note || "";
    }
  }

  function renderLostFoundTable() {
    const tbody = document.getElementById("lost-found-tbody");
    if (!state.lostFound.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-cell">No consented lost-and-found reports yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = state.lostFound
      .map((rep) => {
        const nextStatus = rep.status === "Missing" ? "Found" : "Missing";
        const btnLabel = rep.status === "Missing" ? "Mark Found" : "Reopen Missing";
        return `
          <tr>
            <td><strong>${escapeHtml(rep.person_name)}</strong></td>
            <td>${rep.age ?? "—"}</td>
            <td>${escapeHtml(rep.last_seen)}</td>
            <td>${escapeHtml(rep.description || "—")}</td>
            <td><span class="badge ${statusBadgeClass(rep.status)}">${escapeHtml(rep.status)}</span></td>
            <td>
              <button type="button" class="small-btn accent" data-lf-id="${rep.id}" data-lf-next="${nextStatus}">
                ${btnLabel}
              </button>
            </td>
          </tr>`;
      })
      .join("");

    tbody.querySelectorAll("[data-lf-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = Number(btn.getAttribute("data-lf-id"));
        const nextStatus = btn.getAttribute("data-lf-next");
        btn.disabled = true;
        try {
          await adminFetch(`/api/lost-found/${id}`, {
            method: "PATCH",
            body: JSON.stringify({ status: nextStatus }),
          });
          showToast(`Report #${id} marked as ${nextStatus}.`);
          await refreshAllData();
        } catch (err) {
          showToast(err.message, "err");
        } finally {
          btn.disabled = false;
        }
      });
    });
  }

  function renderSanitationPanel() {
    const list = document.getElementById("sanitation-admin-list");
    list.innerHTML = state.sanitation
      .map((pt) => `
        <div class="mgmt-row">
          <div class="mgmt-row-info">
            <strong>${escapeHtml(pt.name)}</strong>
            <span>${escapeHtml(pt.type)} &bull; <b class="badge ${statusBadgeClass(pt.status)}">${escapeHtml(pt.status)}</b></span>
          </div>
          <div class="mgmt-row-controls">
            <select data-san-select="${pt.id}" aria-label="Status for ${escapeHtml(pt.name)}">
              <option value="Functional" ${pt.status === "Functional" ? "selected" : ""}>Functional</option>
              <option value="Needs Cleaning" ${pt.status === "Needs Cleaning" ? "selected" : ""}>Needs Cleaning</option>
              <option value="Empty" ${pt.status === "Empty" ? "selected" : ""}>Empty</option>
            </select>
            <button type="button" class="small-btn accent" data-san-save="${pt.id}">Update</button>
          </div>
        </div>`)
      .join("");

    list.querySelectorAll("[data-san-save]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = Number(btn.getAttribute("data-san-save"));
        const select = list.querySelector(`[data-san-select="${id}"]`);
        btn.disabled = true;
        try {
          await adminFetch(`/api/sanitation/${id}`, {
            method: "PATCH",
            body: JSON.stringify({ status: select.value }),
          });
          showToast(`Sanitation point updated to ${select.value}.`);
          await refreshAllData();
        } catch (err) {
          showToast(err.message, "err");
        } finally {
          btn.disabled = false;
        }
      });
    });
  }

  function renderParkingPanel() {
    const list = document.getElementById("parking-admin-list");
    list.innerHTML = state.parking
      .map((slot) => `
        <div class="mgmt-row">
          <div class="mgmt-row-info">
            <strong>${escapeHtml(slot.name)}</strong>
            <span>Capacity ${slot.total_capacity} &bull; <b class="badge ${statusBadgeClass(slot.status)}">${escapeHtml(slot.status)}</b></span>
          </div>
          <div class="mgmt-row-controls">
            <input
              type="number"
              min="0"
              max="${slot.total_capacity}"
              value="${slot.available_slots}"
              data-park-input="${slot.id}"
              aria-label="Available slots for ${escapeHtml(slot.name)}"
            />
            <button type="button" class="small-btn accent" data-park-save="${slot.id}">Save</button>
          </div>
        </div>`)
      .join("");

    list.querySelectorAll("[data-park-save]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = Number(btn.getAttribute("data-park-save"));
        const input = list.querySelector(`[data-park-input="${id}"]`);
        const available = Number.parseInt(input.value, 10);
        btn.disabled = true;
        try {
          const result = await adminFetch(`/api/parking/${id}`, {
            method: "PATCH",
            body: JSON.stringify({ available_slots: available }),
          });
          showToast(
            `${result.parking_slot.name}: ${result.parking_slot.available_slots} free (${result.parking_slot.status}).`
          );
          await refreshAllData();
        } catch (err) {
          showToast(err.message, "err");
        } finally {
          btn.disabled = false;
        }
      });
    });
  }

  function renderVolunteersTable() {
    const tbody = document.getElementById("volunteers-tbody");
    if (!state.volunteers.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-cell">No volunteers deployed yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = state.volunteers
      .map((v) => `
        <tr>
          <td><strong>${escapeHtml(v.name)}</strong></td>
          <td>${escapeHtml(v.phone)}</td>
          <td><input type="text" value="${escapeHtml(v.current_zone)}" data-vol-zone="${v.id}" aria-label="Zone for ${escapeHtml(v.name)}" /></td>
          <td><input type="text" value="${escapeHtml(v.active_task)}" data-vol-task="${v.id}" aria-label="Task for ${escapeHtml(v.name)}" /></td>
          <td>
            <select data-vol-status="${v.id}" aria-label="Status for ${escapeHtml(v.name)}">
              <option value="Active" ${v.status === "Active" ? "selected" : ""}>Active</option>
              <option value="Standby" ${v.status === "Standby" ? "selected" : ""}>Standby</option>
              <option value="Off Duty" ${v.status === "Off Duty" ? "selected" : ""}>Off Duty</option>
            </select>
          </td>
          <td>
            <div class="row-actions">
              <button type="button" class="small-btn accent" data-vol-save="${v.id}">Save</button>
              <button type="button" class="small-btn danger" data-vol-del="${v.id}">Remove</button>
            </div>
          </td>
        </tr>`)
      .join("");

    tbody.querySelectorAll("[data-vol-save]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = Number(btn.getAttribute("data-vol-save"));
        const zone = tbody.querySelector(`[data-vol-zone="${id}"]`).value.trim();
        const task = tbody.querySelector(`[data-vol-task="${id}"]`).value.trim();
        const status = tbody.querySelector(`[data-vol-status="${id}"]`).value;
        btn.disabled = true;
        try {
          await adminFetch(`/api/volunteers/${id}`, {
            method: "PATCH",
            body: JSON.stringify({
              current_zone: zone,
              active_task: task,
              status,
            }),
          });
          showToast("Volunteer assignment updated.");
          await refreshAllData();
        } catch (err) {
          showToast(err.message, "err");
        } finally {
          btn.disabled = false;
        }
      });
    });

    tbody.querySelectorAll("[data-vol-del]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = Number(btn.getAttribute("data-vol-del"));
        btn.disabled = true;
        try {
          await adminFetch(`/api/volunteers/${id}`, { method: "DELETE" });
          showToast("Volunteer removed.");
          await refreshAllData();
        } catch (err) {
          showToast(err.message, "err");
        } finally {
          btn.disabled = false;
        }
      });
    });
  }

  function renderMap() {
    if (!window.SimhasthaMap) return;
    window.SimhasthaMap.renderMarkers({
      zones: state.zones,
      sanitation: state.sanitation,
      parking: state.parking,
    });
  }

  function renderAll() {
    renderKpis();
    renderCrowdPanel();
    renderRiverPanel();
    renderLostFoundTable();
    renderSanitationPanel();
    renderParkingPanel();
    renderVolunteersTable();
    renderMap();
  }

  async function handleRiverSubmit(event) {
    event.preventDefault();
    const waterLevel = Number.parseFloat(
      document.getElementById("river-water-level").value
    );
    const alertLevel = document.getElementById("river-alert-level").value;
    const weatherNote = document.getElementById("river-weather-note").value.trim();
    const latest = state.riverAlerts[0];

    try {
      if (latest) {
        await adminFetch(`/api/river-alerts/${latest.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            water_level_meters: waterLevel,
            alert_level: alertLevel,
            weather_note: weatherNote || null,
          }),
        });
      } else {
        await adminFetch("/api/river-alerts", {
          method: "POST",
          body: JSON.stringify({
            river_name: "Shipra",
            water_level_meters: waterLevel,
            alert_level: alertLevel,
            weather_note: weatherNote || null,
          }),
        });
      }
      state.riverFormDirty = false;
      showToast(`Shipra River alert updated to ${alertLevel}.`);
      await refreshAllData();
    } catch (err) {
      showToast(err.message, "err");
    }
  }

  async function handleAddVolunteer(event) {
    event.preventDefault();
    const payload = {
      name: document.getElementById("vol-name").value.trim(),
      phone: document.getElementById("vol-phone").value.trim(),
      current_zone: document.getElementById("vol-zone").value.trim(),
      active_task: document.getElementById("vol-task").value.trim(),
      status: document.getElementById("vol-status").value,
    };

    try {
      await adminFetch("/api/volunteers", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      event.target.reset();
      showToast(`Volunteer ${payload.name} added.`);
      await refreshAllData();
    } catch (err) {
      showToast(err.message, "err");
    }
  }

  function bindEvents() {
    document.getElementById("login-form").addEventListener("submit", handleLoginSubmit);
    document.getElementById("logout-btn").addEventListener("click", () => {
      showLoginView();
      showToast("Signed out safely.");
    });

    document.getElementById("manual-refresh-btn").addEventListener("click", () => {
      refreshAllData();
    });

    document.getElementById("auto-refresh-toggle").addEventListener("change", () => {
      startPolling();
    });

    document.getElementById("river-form").addEventListener("submit", handleRiverSubmit);
    ["river-water-level", "river-alert-level", "river-weather-note"].forEach((id) => {
      document.getElementById(id).addEventListener("input", () => {
        state.riverFormDirty = true;
      });
      document.getElementById(id).addEventListener("change", () => {
        state.riverFormDirty = true;
      });
    });

    document.getElementById("volunteer-add-form").addEventListener("submit", handleAddVolunteer);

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
  }

  function init() {
    bindEvents();
    verifyExistingSession();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
