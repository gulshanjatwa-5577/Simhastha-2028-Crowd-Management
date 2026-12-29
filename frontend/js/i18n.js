/**
 * Multi-language i18n engine for Ujjain Simhastha 2028 Pilgrim Offline PWA.
 *
 * Supports English plus all 22 Scheduled Languages of India (23 total):
 *   en, hi, bn, mr, te, ta, gu, ur, kn, or, ml, pa, as,
 *   mai, sat, ks, ne, sd, kok, doi, mni, brx, sa.
 *
 * Automatically handles:
 *  - Right-to-Left (RTL) layout for Urdu (ur), Kashmiri (ks), and Sindhi (sd),
 *    while keeping the Leaflet map container strictly LTR.
 *  - Populating the accessible language selector dropdown with native script
 *    alongside English name.
 *  - Automatic English fallback so no key ever renders blank or undefined.
 */
(function (global) {
  "use strict";

  const STORAGE_KEY = "simhastha_lang";

  const LANGUAGES = [
    { code: "en", native: "English", english: "English", dir: "ltr" },
    { code: "hi", native: "हिन्दी", english: "Hindi", dir: "ltr" },
    { code: "bn", native: "বাংলা", english: "Bengali", dir: "ltr" },
    { code: "mr", native: "मराठी", english: "Marathi", dir: "ltr" },
    { code: "te", native: "తెలుగు", english: "Telugu", dir: "ltr" },
    { code: "ta", native: "தமிழ்", english: "Tamil", dir: "ltr" },
    { code: "gu", native: "ગુજરાતી", english: "Gujarati", dir: "ltr" },
    { code: "ur", native: "اردو", english: "Urdu", dir: "rtl" },
    { code: "kn", native: "ಕನ್ನಡ", english: "Kannada", dir: "ltr" },
    { code: "or", native: "ଓଡ଼ିଆ", english: "Odia", dir: "ltr" },
    { code: "ml", native: "മലയാളം", english: "Malayalam", dir: "ltr" },
    { code: "pa", native: "ਪੰਜਾਬੀ", english: "Punjabi", dir: "ltr" },
    { code: "as", native: "অসমীয়া", english: "Assamese", dir: "ltr" },
    { code: "mai", native: "मैथिली", english: "Maithili", dir: "ltr" },
    { code: "sat", native: "ᱥᱟᱱᱛᱟᱲᱤ", english: "Santali", dir: "ltr" },
    { code: "ks", native: "کٲشُر", english: "Kashmiri", dir: "rtl" },
    { code: "ne", native: "नेपाली", english: "Nepali", dir: "ltr" },
    { code: "sd", native: "سنڌي", english: "Sindhi", dir: "rtl" },
    { code: "kok", native: "कोंकणी", english: "Konkani", dir: "ltr" },
    { code: "doi", native: "डोगरी", english: "Dogri", dir: "ltr" },
    { code: "mni", native: "ꯃꯩꯇꯩꯂꯣꯟ", english: "Manipuri", dir: "ltr" },
    { code: "brx", native: "बड़ो", english: "Bodo", dir: "ltr" },
    { code: "sa", native: "संस्कृतम्", english: "Sanskrit", dir: "ltr" },
  ];

  const LANG_META = Object.fromEntries(LANGUAGES.map((item) => [item.code, item]));

  // Complete English baseline — every missing key in any locale falls back here.
  const ENGLISH_BASE = {
    appTitle: "Ujjain Simhastha 2028",
    appSubtitle: "Crowd Management & Offline Pilgrim Safety System",
    govtTag: "PILGRIM SAFETY PORTAL • SHIPRA GHAT NETWORK",
    heroTitle: "Safe Snan, Smooth Darshan",
    heroDesc: "Live ghat crowd alerts, offline-ready Ujjain map, sanitation points, and instant SOS support.",
    online: "Online (Live)",
    offline: "Offline (Cached Data)",
    offlineBannerStrong: "Offline Mode Active:",
    offlineBannerBody: "Showing the latest saved data from device storage.",
    lastSynced: "Last synced",
    neverSynced: "Not synced yet",
    installApp: "Install App",
    refreshNow: "Refresh",
    searchPlaceholder: "Search ghats, water, toilets, medical, parking...",
    alertTitle: "High Crowd Alert",
    saferAltPrefix: "Safer alternative:",
    fullLabel: "full",
    viewOnMap: "View on Map",
    riverSafety: "Shipra River Safety",
    riverLoading: "Loading river safety status...",
    riverSafe: "Safe",
    riverWarning: "Warning",
    riverDanger: "Danger",
    summaryTotalCrowd: "Total Pilgrims",
    summarySafe: "Safe (Green)",
    summaryModerate: "Moderate (Yellow)",
    summaryCritical: "High (Red)",
    liveGhatsTitle: "Live Ghat & Temple Crowd Status",
    autoRefreshNote: "Auto-refreshes every 15s when online",
    loadingGhats: "Loading Ujjain ghats...",
    categoryGhat: "Ghat",
    categoryTemple: "Temple",
    capacityLabel: "capacity",
    statusGreen: "Safe",
    statusYellow: "Moderate",
    statusRed: "Crowded",
    mapTitle: "Ujjain Offline Map",
    mapNotice: "Offline notice: OpenStreetMap tiles show areas previously viewed online. The stylized Shipra River & coordinate grid stay visible offline.",
    filterAll: "All",
    filterZones: "Ghats & Temples",
    filterSanitation: "Sanitation & Aid",
    filterParking: "Parking",
    legendSafe: "Safe (<70%)",
    legendModerate: "Moderate (70–90%)",
    legendCrowded: "Crowded (>90%)",
    legendWater: "Water",
    legendToilet: "Toilet",
    legendMedical: "Medical",
    legendParking: "Parking",
    sosTitle: "Emergency SOS",
    sosSubtitle: "Tap the button below to read your GPS location and prepare an offline SMS emergency alert.",
    sosButton: "SEND SOS",
    sosReadingGps: "Reading GPS location...",
    sosSendSms: "Open Prefilled SOS SMS",
    sosHelplines: "Emergency Helplines",
    sosDemoBadge: "Demo Placeholder",
    sosCall: "Call",
    helpline112Desc: "National Emergency Response (Police / Fire / Rescue)",
    helpline108Desc: "Ambulance & Medical Emergency",
    helplineMelaDesc: "Simhastha Mela Control Room (Replace with official number)",
    servicesTitle: "Pilgrim Services & Lost/Found",
    sanitationTitle: "Sanitation, Water & Medical Points",
    typeToilet: "Toilet",
    typeWater: "Water",
    typeMedical: "Medical",
    sanFunctional: "Functional",
    sanNeedsCleaning: "Needs Cleaning",
    sanEmpty: "Empty",
    parkingTitle: "Live Satellite Parking Slots",
    parkAvailable: "Available",
    parkLimited: "Limited",
    parkFull: "Full",
    slotsAvailable: "slots available",
    lostFoundTitle: "Lost & Found Helpdesk",
    lfSubmitTitle: "Report Missing Person",
    lfNameLabel: "Person's Full Name",
    lfAgeLabel: "Age (optional)",
    lfLastSeenLabel: "Last Seen Location",
    lfDescLabel: "Clothing / Identifying Details",
    lfConsentLabel: "I give explicit consent to display this report publicly on the Simhastha Lost & Found desk to help locate this person.",
    lfSubmitBtn: "Submit Missing Report",
    lfRecentTitle: "Active Consented Reports",
    lfOfflineHint: "Internet is required to submit a new report. Saved reports remain viewable offline.",
    lfEmpty: "No active missing-person reports yet.",
    lfMissing: "Missing",
    lfFound: "Found",
    lfLastSeenPrefix: "Last seen:",
    lfAgePrefix: "Age",
    navHome: "Home",
    navMap: "Map",
    navSos: "SOS",
    navServices: "Services",
    navAdmin: "Admin",
    noResults: "No matching items found.",
    selectLanguageLabel: "Select Language",
  };

  // Start with English and merge locale packs registered via registerLocales().
  const TRANSLATIONS = { en: ENGLISH_BASE };

  function registerLocales(localeMap) {
    if (!localeMap || typeof localeMap !== "object") {
      return;
    }
    Object.keys(localeMap).forEach((code) => {
      TRANSLATIONS[code] = Object.assign({}, TRANSLATIONS[code] || {}, localeMap[code]);
    });
  }

  function populateLanguageSelector() {
    const selector = document.getElementById("lang-select");
    if (!selector) {
      return;
    }
    // Avoid rebuilding if already populated with all 23 options.
    if (selector.options.length === LANGUAGES.length) {
      return;
    }
    selector.innerHTML = "";
    LANGUAGES.forEach((lang) => {
      const option = document.createElement("option");
      option.value = lang.code;
      option.textContent =
        lang.code === "en" ? lang.english : `${lang.native} (${lang.english})`;
      option.setAttribute("dir", lang.dir);
      selector.appendChild(option);
    });
  }

  function getSavedLanguage() {
    try {
      const saved = global.localStorage.getItem(STORAGE_KEY);
      if (saved && LANG_META[saved]) {
        return saved;
      }
    } catch (_err) {
      // Ignore storage errors.
    }
    return "en";
  }

  function getDirection(lang) {
    const meta = LANG_META[lang];
    return meta ? meta.dir : "ltr";
  }

  function setLanguage(lang) {
    const code = LANG_META[lang] ? lang : "en";
    try {
      global.localStorage.setItem(STORAGE_KEY, code);
    } catch (_err) {
      // Ignore storage errors.
    }

    const dir = getDirection(code);
    document.documentElement.lang = code;
    document.documentElement.dir = dir;

    // Keep the interactive Leaflet map container strictly LTR for controls/tiles.
    const mapEl = document.getElementById("ujjain-map");
    if (mapEl) {
      mapEl.setAttribute("dir", "ltr");
    }

    applyTranslations(code);
    return code;
  }

  function t(key, lang) {
    const code = lang || getSavedLanguage();
    const dict = TRANSLATIONS[code];
    if (dict && typeof dict[key] === "string" && dict[key].length > 0) {
      return dict[key];
    }
    return ENGLISH_BASE[key] || key;
  }

  function applyTranslations(lang) {
    populateLanguageSelector();
    const code = LANG_META[lang] ? lang : getSavedLanguage();

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      el.textContent = t(key, code);
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const key = el.getAttribute("data-i18n-placeholder");
      el.setAttribute("placeholder", t(key, code));
    });
    document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
      const key = el.getAttribute("data-i18n-aria");
      el.setAttribute("aria-label", t(key, code));
    });

    const selector = document.getElementById("lang-select");
    if (selector && selector.value !== code) {
      selector.value = code;
    }
  }

  global.SimhasthaI18n = {
    LANGUAGES,
    TRANSLATIONS,
    registerLocales,
    populateLanguageSelector,
    getSavedLanguage,
    getDirection,
    setLanguage,
    applyTranslations,
    t,
  };
})(window);
