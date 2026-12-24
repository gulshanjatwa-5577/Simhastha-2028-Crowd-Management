/**
 * Interactive Leaflet.js map module for Ujjain Simhastha 2028.
 *
 * Includes a lightweight offline fallback vector/grid layer depicting the
 * Shipra River corridor and coordinate grid so the map panel remains clear
 * and navigable even when OpenStreetMap tiles cannot be fetched offline.
 */
(function (global) {
  "use strict";

  const UJJAIN_CENTER = [23.168, 75.772];
  const DEFAULT_ZOOM = 13;

  // Stylized approximation of the Shipra River path through Ujjain ghats.
  const SHIPRA_RIVER_PATH = [
    [23.133, 75.789],
    [23.1419, 75.7867], // Triveni Ghat
    [23.153, 75.779],
    [23.165, 75.771],
    [23.175, 75.766],
    [23.1806, 75.764], // Narsing Ghat
    [23.1828, 75.7647], // Ram Ghat
    [23.185, 75.7625],
    [23.192, 75.758],
  ];

  const STATUS_COLORS = {
    Green: "#16A34A",
    Yellow: "#D97706",
    Red: "#DC2626",
  };

  let mapInstance = null;
  let zoneLayer = null;
  let sanitationLayer = null;
  let parkingLayer = null;
  let activeFilter = "all";

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /**
   * Draw an offline coordinate grid tile using HTML Canvas so Leaflet never
   * displays a blank grey box when OSM tiles are unreachable.
   */
  function createOfflineGridLayer() {
    const OfflineGrid = L.GridLayer.extend({
      createTile: function (coords) {
        const tile = document.createElement("canvas");
        const size = this.getTileSize();
        tile.width = size.x;
        tile.height = size.y;
        const ctx = tile.getContext("2d");

        ctx.fillStyle = "#F4EFE6";
        ctx.fillRect(0, 0, size.x, size.y);

        ctx.strokeStyle = "rgba(10, 37, 64, 0.08)";
        ctx.lineWidth = 1;
        for (let i = 0; i <= size.x; i += 64) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i, size.y);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(0, i);
          ctx.lineTo(size.x, i);
          ctx.stroke();
        }

        ctx.fillStyle = "rgba(10, 37, 64, 0.16)";
        ctx.font = "10px system-ui, sans-serif";
        ctx.fillText(`z${coords.z} ${coords.x},${coords.y}`, 8, 16);
        return tile;
      },
    });
    return new OfflineGrid({ zIndex: 1, opacity: 1 });
  }

  function initMap(containerId) {
    if (mapInstance || typeof L === "undefined") {
      return mapInstance;
    }

    const container = document.getElementById(containerId);
    if (!container) {
      return null;
    }

    mapInstance = L.map(containerId, {
      center: UJJAIN_CENTER,
      zoom: DEFAULT_ZOOM,
      zoomControl: true,
    });

    // 1. Offline grid sits beneath tiles so offline areas stay legible.
    createOfflineGridLayer().addTo(mapInstance);

    // 2. Stylized Shipra River corridor overlay (always available offline).
    L.polyline(SHIPRA_RIVER_PATH, {
      color: "#3B82F6",
      weight: 10,
      opacity: 0.38,
      lineCap: "round",
      lineJoin: "round",
    })
      .bindTooltip("Shipra River Corridor (Offline Vector)", {
        sticky: true,
      })
      .addTo(mapInstance);

    // 3. OpenStreetMap raster tiles (cached opportunistically by sw.js).
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: "&copy; OpenStreetMap contributors",
      opacity: 0.92,
      zIndex: 2,
    }).addTo(mapInstance);

    zoneLayer = L.layerGroup().addTo(mapInstance);
    sanitationLayer = L.layerGroup().addTo(mapInstance);
    parkingLayer = L.layerGroup().addTo(mapInstance);

    return mapInstance;
  }

  function renderMarkers({ zones = [], sanitation = [], parking = [] }) {
    if (!mapInstance) {
      return;
    }

    zoneLayer.clearLayers();
    sanitationLayer.clearLayers();
    parkingLayer.clearLayers();

    if (activeFilter === "all" || activeFilter === "zones") {
      zones.forEach((zone) => {
        const color = STATUS_COLORS[zone.status] || "#0A2540";
        const marker = L.circleMarker([zone.lat, zone.lng], {
          radius: zone.status === "Red" ? 13 : 11,
          fillColor: color,
          color: "#FFFFFF",
          weight: 3,
          opacity: 1,
          fillOpacity: 0.92,
        });

        marker.bindPopup(
          `<div class="map-popup">
            <strong>${escapeHtml(zone.name)}</strong><br/>
            <span>${escapeHtml(zone.category)} &bull; <b>${escapeHtml(zone.status)}</b></span><br/>
            <span>${Number(zone.current_crowd).toLocaleString()} / ${Number(zone.max_capacity).toLocaleString()} (${escapeHtml(zone.crowd_percentage)}%)</span>
          </div>`
        );
        marker.addTo(zoneLayer);

        // Subtle pulse ring halo for high-crowd zones.
        if (zone.status === "Red") {
          L.circle([zone.lat, zone.lng], {
            radius: 260,
            color: "#DC2626",
            weight: 1.5,
            fillColor: "#DC2626",
            fillOpacity: 0.12,
          }).addTo(zoneLayer);
        }
      });
    }

    if (activeFilter === "all" || activeFilter === "sanitation") {
      sanitation.forEach((pt) => {
        const badge =
          pt.type === "Medical"
            ? { label: "M", color: "#B91C1C" }
            : pt.type === "Water"
            ? { label: "W", color: "#0284C7" }
            : { label: "T", color: "#0F766E" };

        const icon = L.divIcon({
          className: "custom-pin",
          html: `<span style="background:${badge.color}" class="pin-chip">${badge.label}</span>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        });

        L.marker([pt.lat, pt.lng], { icon })
          .bindPopup(
            `<div class="map-popup">
              <strong>${escapeHtml(pt.name)}</strong><br/>
              <span>${escapeHtml(pt.type)} &bull; ${escapeHtml(pt.status)}</span>
            </div>`
          )
          .addTo(sanitationLayer);
      });
    }

    if (activeFilter === "all" || activeFilter === "parking") {
      parking.forEach((slot) => {
        const icon = L.divIcon({
          className: "custom-pin",
          html: `<span style="background:#0A2540;border-color:#D4A017" class="pin-chip">P</span>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        });

        L.marker([slot.lat, slot.lng], { icon })
          .bindPopup(
            `<div class="map-popup">
              <strong>${escapeHtml(slot.name)}</strong><br/>
              <span>Parking &bull; ${escapeHtml(slot.status)}</span><br/>
              <span>${Number(slot.available_slots)} / ${Number(slot.total_capacity)} slots free</span>
            </div>`
          )
          .addTo(parkingLayer);
      });
    }
  }

  function setFilter(filterName, latestData) {
    activeFilter = filterName || "all";
    renderMarkers(latestData);
  }

  function focusLocation(lat, lng, zoom = 15) {
    if (!mapInstance) {
      return;
    }
    mapInstance.setView([lat, lng], zoom, { animate: true });
    setTimeout(() => mapInstance.invalidateSize(), 120);
  }

  function refreshSize() {
    if (mapInstance) {
      setTimeout(() => mapInstance.invalidateSize(), 120);
    }
  }

  global.SimhasthaMap = {
    initMap,
    renderMarkers,
    setFilter,
    focusLocation,
    refreshSize,
  };
})(window);
