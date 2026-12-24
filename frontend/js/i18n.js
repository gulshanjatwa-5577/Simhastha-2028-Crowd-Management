/**
 * Multi-language translation dictionary for Ujjain Simhastha 2028 Pilgrim PWA.
 * Supports English (en), Hindi (hi), Marathi (mr), and Gujarati (gu).
 */
(function (global) {
  "use strict";

  const STORAGE_KEY = "simhastha_lang";

  const TRANSLATIONS = {
    en: {
      appTitle: "Ujjain Simhastha 2028",
      appSubtitle: "Crowd Management & Offline Pilgrim Safety System",
      govtTag: "PILGRIM SAFETY PORTAL • SHIPRA GHAT NETWORK",
      heroTitle: "Safe Snan, Smooth Darshan",
      heroDesc: "Live ghat crowd alerts, offline-ready Ujjain map, sanitation points, and instant SOS support.",
      online: "Online",
      offline: "Offline Mode",
      lastSynced: "Last synced",
      neverSynced: "Not synced yet",
      installApp: "Install App",
      searchPlaceholder: "Search ghats, water, toilets, medical, parking...",
      alertTitle: "High Crowd Alert",
      saferAltPrefix: "Safer alternative:",
      viewOnMap: "View on Map",
      riverSafety: "Shipra River Safety",
      waterLevel: "Water Level",
      summaryTotalCrowd: "Total Pilgrims",
      summarySafe: "Safe (Green)",
      summaryModerate: "Moderate (Yellow)",
      summaryCritical: "High (Red)",
      liveGhatsTitle: "Live Ghat & Temple Crowd Status",
      autoRefreshNote: "Auto-refreshes every 15s when online",
      mapTitle: "Ujjain Offline Map",
      mapNotice: "Offline notice: OpenStreetMap tiles show areas previously viewed online. The stylized Shipra River & coordinate grid stay visible offline.",
      filterAll: "All",
      filterZones: "Ghats & Temples",
      filterSanitation: "Sanitation & Aid",
      filterParking: "Parking",
      sosTitle: "Emergency SOS",
      sosSubtitle: "Tap the button below to read your GPS location and prepare an offline SMS emergency alert.",
      sosButton: "SEND SOS",
      sosReadingGps: "Reading GPS location...",
      sosSendSms: "Open Prefilled SOS SMS",
      sosHelplines: "Emergency Helplines",
      sosDemoBadge: "Demo Placeholder",
      servicesTitle: "Pilgrim Services & Lost/Found",
      sanitationTitle: "Sanitation, Water & Medical Points",
      parkingTitle: "Live Satellite Parking Slots",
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
      navHome: "Home",
      navMap: "Map",
      navSos: "SOS",
      navServices: "Services",
      navAdmin: "Admin",
      statusGreen: "Safe",
      statusYellow: "Moderate",
      statusRed: "Crowded",
      noResults: "No matching items found.",
      capacityLabel: "capacity",
      slotsAvailable: "slots available",
      refreshNow: "Refresh",
    },
    hi: {
      appTitle: "उज्जैन सिंहस्थ 2028",
      appSubtitle: "भीड़ प्रबंधन एवं ऑफ़लाइन श्रद्धालु सुरक्षा प्रणाली",
      govtTag: "श्रद्धालु सुरक्षा पोर्टल • शिप्रा घाट नेटवर्क",
      heroTitle: "सुरक्षित स्नान, सुगम दर्शन",
      heroDesc: "लाइव घाट भीड़ अलर्ट, ऑफ़लाइन उज्जैन मानचित्र, स्वच्छता बिंदु और त्वरित SOS सहायता।",
      online: "ऑनलाइन",
      offline: "ऑफ़लाइन मोड",
      lastSynced: "अंतिम सिंक",
      neverSynced: "अभी तक सिंक नहीं",
      installApp: "ऐप इंस्टॉल करें",
      searchPlaceholder: "घाट, पानी, शौचालय, चिकित्सा, पार्किंग खोजें...",
      alertTitle: "अधिक भीड़ चेतावनी",
      saferAltPrefix: "सुरक्षित विकल्प:",
      viewOnMap: "मानचित्र पर देखें",
      riverSafety: "शिप्रा नदी सुरक्षा",
      waterLevel: "जल स्तर",
      summaryTotalCrowd: "कुल श्रद्धालु",
      summarySafe: "सुरक्षित (हरा)",
      summaryModerate: "मध्यम (पीला)",
      summaryCritical: "अधिक (लाल)",
      liveGhatsTitle: "लाइव घाट और मंदिर भीड़ स्थिति",
      autoRefreshNote: "ऑनलाइन होने पर हर 15 सेकंड में स्वतः अपडेट",
      mapTitle: "उज्जैन ऑफ़लाइन मानचित्र",
      mapNotice: "ऑफ़लाइन सूचना: OSM टाइल्स केवल पहले देखे गए क्षेत्र दिखाएंगी। शिप्रा नदी और ग्रिड मानचित्र ऑफ़लाइन भी उपलब्ध रहेगा।",
      filterAll: "सभी",
      filterZones: "घाट एवं मंदिर",
      filterSanitation: "स्वच्छता एवं चिकित्सा",
      filterParking: "पार्किंग",
      sosTitle: "आपातकालीन SOS",
      sosSubtitle: "अपना GPS स्थान पढ़ने और ऑफ़लाइन SMS अलर्ट तैयार करने के लिए नीचे बटन दबाएँ।",
      sosButton: "SOS भेजें",
      sosReadingGps: "GPS स्थान पढ़ा जा रहा है...",
      sosSendSms: "तैयार SOS SMS खोलें",
      sosHelplines: "आपातकालीन हेल्पलाइन",
      sosDemoBadge: "डेमो नंबर",
      servicesTitle: "श्रद्धालु सेवाएँ एवं खोया-पाया",
      sanitationTitle: "शौचालय, पेयजल एवं चिकित्सा केंद्र",
      parkingTitle: "लाइव पार्किंग उपलब्धता",
      lostFoundTitle: "खोया-पाया सहायता केंद्र",
      lfSubmitTitle: "लापता व्यक्ति की सूचना दें",
      lfNameLabel: "व्यक्ति का पूरा नाम",
      lfAgeLabel: "आयु (वैकल्पिक)",
      lfLastSeenLabel: "अंतिम बार देखा गया स्थान",
      lfDescLabel: "कपड़े / पहचान विवरण",
      lfConsentLabel: "मैं इस व्यक्ति को खोजने में मदद के लिए यह रिपोर्ट सार्वजनिक रूप से प्रदर्शित करने की स्पष्ट सहमति देता/देती हूँ।",
      lfSubmitBtn: "रिपोर्ट जमा करें",
      lfRecentTitle: "सक्रिय रिपोर्ट",
      lfOfflineHint: "नई रिपोर्ट जमा करने के लिए इंटरनेट आवश्यक है। पुरानी रिपोर्ट ऑफ़लाइन देखी जा सकती हैं।",
      navHome: "होम",
      navMap: "मैप",
      navSos: "SOS",
      navServices: "सेवाएँ",
      navAdmin: "एडमिन",
      statusGreen: "सुरक्षित",
      statusYellow: "मध्यम",
      statusRed: "भीड़ अधिक",
      noResults: "कोई परिणाम नहीं मिला।",
      capacityLabel: "क्षमता",
      slotsAvailable: "स्थान खाली",
      refreshNow: "रीफ़्रेश",
    },
    mr: {
      appTitle: "उज्जैन सिंहस्थ 2028",
      appSubtitle: "गर्दी व्यवस्थापन आणि ऑफलाइन भाविक सुरक्षा प्रणाली",
      govtTag: "भाविक सुरक्षा पोर्टल • शिप्रा घाट नेटवर्क",
      heroTitle: "सुरक्षित स्नान, सुलभ दर्शन",
      heroDesc: "थेट घाट गर्दी सूचना, ऑफलाइन उज्जैन नकाशा, स्वच्छता केंद्रे आणि तातडीची SOS मदत.",
      online: "ऑनलाइन",
      offline: "ऑफलाइन मोड",
      lastSynced: "शेवटचे सिंक",
      neverSynced: "अद्याप सिंक नाही",
      installApp: "अ‍ॅप इन्स्टॉल करा",
      searchPlaceholder: "घाट, पाणी, स्वच्छतागृह, वैद्यकीय, पार्किंग शोधा...",
      alertTitle: "जास्त गर्दीचा इशारा",
      saferAltPrefix: "सुरक्षित पर्याय:",
      viewOnMap: "नकाशावर पहा",
      riverSafety: "शिप्रा नदी सुरक्षा",
      waterLevel: "पाण्याची पातळी",
      summaryTotalCrowd: "एकूण भाविक",
      summarySafe: "सुरक्षित (हिरवा)",
      summaryModerate: "मध्यम (पिवळा)",
      summaryCritical: "जास्त (लाल)",
      liveGhatsTitle: "थेट घाट आणि मंदिर गर्दी स्थिती",
      autoRefreshNote: "ऑनलाइन असताना दर 15 सेकंदांनी अद्ययावत",
      mapTitle: "उज्जैन ऑफलाइन नकाशा",
      mapNotice: "ऑफलाइन सूचना: OSM टाइल्स फक्त आधी पाहिलेले भाग दाखवतील. शिप्रा नदी आणि ग्रिड नकाशा ऑफलाइनही दिसेल.",
      filterAll: "सर्व",
      filterZones: "घाट व मंदिरे",
      filterSanitation: "स्वच्छता व मदत",
      filterParking: "पार्किंग",
      sosTitle: "आपत्कालीन SOS",
      sosSubtitle: "तुमचे GPS स्थान मिळवण्यासाठी आणि ऑफलाइन SMS अलर्ट तयार करण्यासाठी खालील बटण दाबा.",
      sosButton: "SOS पाठवा",
      sosReadingGps: "GPS स्थान वाचले जात आहे...",
      sosSendSms: "तयार SOS SMS उघडा",
      sosHelplines: "आपत्कालीन हेल्पलाइन",
      sosDemoBadge: "डेमो क्रमांक",
      servicesTitle: "भाविक सेवा आणि हरवले-सापडले",
      sanitationTitle: "स्वच्छतागृह, पिण्याचे पाणी व वैद्यकीय केंद्रे",
      parkingTitle: "थेट पार्किंग जागा",
      lostFoundTitle: "हरवले-सापडले मदत केंद्र",
      lfSubmitTitle: "हरवलेल्या व्यक्तीची तक्रार",
      lfNameLabel: "व्यक्तीचे पूर्ण नाव",
      lfAgeLabel: "वय (पर्यायी)",
      lfLastSeenLabel: "शेवटचे पाहिलेले ठिकाण",
      lfDescLabel: "कपडे / ओळख तपशील",
      lfConsentLabel: "या व्यक्तीचा शोध घेण्यासाठी ही माहिती सार्वजनिकरित्या दाखवण्यास माझी स्पष्ट संमती आहे.",
      lfSubmitBtn: "तक्रार नोंदवा",
      lfRecentTitle: "सक्रिय नोंदी",
      lfOfflineHint: "नवीन तक्रार नोंदवण्यासाठी इंटरनेट आवश्यक आहे.",
      navHome: "होम",
      navMap: "नकाशा",
      navSos: "SOS",
      navServices: "सेवा",
      navAdmin: "अ‍ॅडमिन",
      statusGreen: "सुरक्षित",
      statusYellow: "मध्यम",
      statusRed: "जास्त गर्दी",
      noResults: "कोणतेही निकाल आढळले नाहीत.",
      capacityLabel: "क्षमता",
      slotsAvailable: "जागा उपलब्ध",
      refreshNow: "रिफ्रेश",
    },
    gu: {
      appTitle: "ઉજ્જૈન સિંહસ્થ 2028",
      appSubtitle: "ભીડ વ્યવસ્થાપન અને ઓફલાઇન યાત્રી સુરક્ષા પ્રણાલી",
      govtTag: "યાત્રી સુરક્ષા પોર્ટલ • શિપ્રા ઘાટ નેટવર્ક",
      heroTitle: "સુરક્ષિત સ્નાન, સુગમ દર્શન",
      heroDesc: "લાઇવ ઘાટ ભીડ એલર્ટ, ઓફલાઇન ઉજ્જૈન નકશો, સ્વચ્છતા સુવિધાઓ અને ત્વરિત SOS સહાય.",
      online: "ઓનલાઇન",
      offline: "ઓફલાઇન મોડ",
      lastSynced: "છેલ્લે સિંક",
      neverSynced: "હજી સિંક નથી થયું",
      installApp: "એપ ઇન્સ્ટોલ કરો",
      searchPlaceholder: "ઘાટ, પાણી, શૌચાલય, તબીબી, પાર્કિંગ શોધો...",
      alertTitle: "વધુ ભીડની ચેતવણી",
      saferAltPrefix: "સુરક્ષિત વિકલ્પ:",
      viewOnMap: "નકશા પર જુઓ",
      riverSafety: "શિપ્રા નદી સુરક્ષા",
      waterLevel: "પાણીનું સ્તર",
      summaryTotalCrowd: "કુલ યાત્રીઓ",
      summarySafe: "સુરક્ષિત (લીલો)",
      summaryModerate: "મધ્યમ (પીળો)",
      summaryCritical: "વધુ (લાલ)",
      liveGhatsTitle: "લાઇવ ઘાટ અને મંદિર ભીડ સ્થિતિ",
      autoRefreshNote: "ઓનલાઇન હોય ત્યારે દર 15 સેકન્ડે અપડેટ",
      mapTitle: "ઉજ્જૈન ઓફલાઇન નકશો",
      mapNotice: "ઓફલાઇન સૂચના: OSM ટાઇલ્સ ફક્ત પહેલાં જોયેલા વિસ્તારો બતાવશે. શિપ્રા નદી અને ગ્રીડ ઓફલાઇન પણ ઉપલબ્ધ રહેશે.",
      filterAll: "બધા",
      filterZones: "ઘાટ અને મંદિર",
      filterSanitation: "સ્વચ્છતા અને સહાય",
      filterParking: "પાર્કિંગ",
      sosTitle: "તાત્કાલિક SOS",
      sosSubtitle: "તમારું GPS સ્થાન મેળવવા અને ઓફલાઇન SMS એલર્ટ તૈયાર કરવા નીચેનું બટન દબાવો.",
      sosButton: "SOS મોકલો",
      sosReadingGps: "GPS સ્થાન મેળવી રહ્યા છીએ...",
      sosSendSms: "તૈયાર SOS SMS ખોલો",
      sosHelplines: "કટોકટી હેલ્પલાઇન",
      sosDemoBadge: "ડેમો નંબર",
      servicesTitle: "યાત્રી સેવાઓ અને ખોવાયેલા-મળેલા",
      sanitationTitle: "શૌચાલય, પીવાનું પાણી અને તબીબી કેન્દ્રો",
      parkingTitle: "લાઇવ પાર્કિંગ જગ્યા",
      lostFoundTitle: "ખોવાયેલા-મળેલા સહાય કેન્દ્ર",
      lfSubmitTitle: "ગુમ થયેલ વ્યક્તિની જાણ કરો",
      lfNameLabel: "વ્યક્તિનું પૂરું નામ",
      lfAgeLabel: "ઉંમર (વૈકલ્પિક)",
      lfLastSeenLabel: "છેલ્લે જોયાનું સ્થળ",
      lfDescLabel: "કપડાં / ઓળખની વિગત",
      lfConsentLabel: "આ વ્યક્તિને શોધવામાં મદદ માટે હું આ માહિતી જાહેરમાં દર્શાવવાની સ્પષ્ટ સંમતિ આપું છું.",
      lfSubmitBtn: "રિપોર્ટ સબમિટ કરો",
      lfRecentTitle: "સક્રિય રિપોર્ટ",
      lfOfflineHint: "નવો રિપોર્ટ સબમિટ કરવા માટે ઇન્ટરનેટ જરૂરી છે.",
      navHome: "હોમ",
      navMap: "નકશો",
      navSos: "SOS",
      navServices: "સેવાઓ",
      navAdmin: "એડમિન",
      statusGreen: "સુરક્ષિત",
      statusYellow: "મધ્યમ",
      statusRed: "ભીડ વધુ",
      noResults: "કોઈ પરિણામ મળ્યું નથી.",
      capacityLabel: "ક્ષમતા",
      slotsAvailable: "જગ્યા ઉપલબ્ધ",
      refreshNow: "રિફ્રેશ",
    },
  };

  function getSavedLanguage() {
    try {
      const saved = global.localStorage.getItem(STORAGE_KEY);
      if (saved && TRANSLATIONS[saved]) {
        return saved;
      }
    } catch (_err) {
      // Ignore storage errors.
    }
    return "en";
  }

  function setLanguage(lang) {
    const code = TRANSLATIONS[lang] ? lang : "en";
    try {
      global.localStorage.setItem(STORAGE_KEY, code);
    } catch (_err) {
      // Ignore storage errors.
    }
    document.documentElement.lang = code;
    applyTranslations(code);
    return code;
  }

  function t(key, lang) {
    const code = lang || getSavedLanguage();
    return (
      (TRANSLATIONS[code] && TRANSLATIONS[code][key]) ||
      TRANSLATIONS.en[key] ||
      key
    );
  }

  function applyTranslations(lang) {
    const code = TRANSLATIONS[lang] ? lang : getSavedLanguage();
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      el.textContent = t(key, code);
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const key = el.getAttribute("data-i18n-placeholder");
      el.setAttribute("placeholder", t(key, code));
    });
    const selector = document.getElementById("lang-select");
    if (selector && selector.value !== code) {
      selector.value = code;
    }
  }

  global.SimhasthaI18n = {
    TRANSLATIONS,
    getSavedLanguage,
    setLanguage,
    applyTranslations,
    t,
  };
})(window);
