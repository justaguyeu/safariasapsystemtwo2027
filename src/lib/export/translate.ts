// @ts-nocheck — ported 1:1 from the original dashboard.html
import { notify } from "./context";
import { safeJSON } from "../utils";
import { resolveAccom } from "./pdf";

export async function translateText(text, targetLang) {
  if (!text || targetLang === "en") return text;
  try {
    const res = await fetch(
      "https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=" +
      targetLang +
      "&dt=t&q=" +
      encodeURIComponent(text),
    );
    const data = await res.json();
    return data[0].map((x) => x[0]).join("");
  } catch (e) {
    console.error("Translation error:", e);
    return text;
  }
}

async function translateArray(arr, targetLang) {
  if (!Array.isArray(arr) || !arr.length) return arr;
  return Promise.all(arr.map((item) => translateText(item, targetLang)));
}

export async function translateItinerary(it, targetLang) {
  notify("Translating itinerary... Please wait.", "info");
  const translated = JSON.parse(JSON.stringify(it));
  const tr = async (text) => translateText(text, targetLang);
  const trArr = async (arr) => translateArray(arr, targetLang);

  try {
    // ── Itinerary content ──
    if (translated.title) translated.title = await tr(translated.title);
    if (translated.overview)
      translated.overview = await tr(translated.overview);
    if (translated.duration_label)
      translated.duration_label = await tr(translated.duration_label);

    const wl = safeJSON(translated.welcome_letter, {});
    if (wl.greeting) wl.greeting = await tr(wl.greeting);
    if (wl.body) wl.body = await tr(wl.body);
    if (wl.closing) wl.closing = await tr(wl.closing);
    if (wl.signature) wl.signature = await tr(wl.signature);
    if (wl.date_line) wl.date_line = await tr(wl.date_line);
    translated.welcome_letter = wl;

    translated.highlights = await trArr(
      safeJSON(translated.highlights, []),
    );
    translated.inclusions = await trArr(
      safeJSON(translated.inclusions, []),
    );
    translated.exclusions = await trArr(
      safeJSON(translated.exclusions, []),
    );

    if (translated.pricing_notes)
      translated.pricing_notes = await tr(translated.pricing_notes);

    const routeStops = safeJSON(translated.route_stops, []);
    for (let s of routeStops) {
      if (s.label) s.label = await tr(s.label);
      if (s.name) s.name = await tr(s.name);
    }
    translated.route_stops = routeStops;

    const pricingTable = safeJSON(translated.pricing_table, []);
    for (let p of pricingTable) {
      if (p.package) p.package = await tr(p.package);
    }
    translated.pricing_table = pricingTable;

    const surcharges = safeJSON(translated.surcharges, []);
    for (let s of surcharges) {
      if (s.label) s.label = await tr(s.label);
    }
    translated.surcharges = surcharges;

    const days = safeJSON(translated.days, []);
    for (let d of days) {
      if (d.title) d.title = await tr(d.title);
      if (d.location) d.location = await tr(d.location);
      if (d.route) d.route = await tr(d.route);
      if (d.description) d.description = await tr(d.description);
      if (d.meal_plan) d.meal_plan = await tr(d.meal_plan);
      if (Array.isArray(d.activities) && d.activities.length) {
        d.activities = await trArr(d.activities);
      }
      // Translate accommodation description & highlights inline
      if (d.accommodation_id) {
        const ac = resolveAccom(d.accommodation_id);
        if (ac) {
          d._accom_name_tr = await tr(ac.name || "");
          d._accom_desc_tr = ac.description
            ? await tr(ac.description)
            : "";
          d._accom_highlights_tr = ac.highlights
            ? await trArr(safeJSON(ac.highlights, []))
            : [];
          d._accom_level_tr = ac.level
            ? await tr(
              ac.level.charAt(0).toUpperCase() + ac.level.slice(1),
            )
            : "";
          d._accom_location_tr = ac.location ? await tr(ac.location) : "";
        }
      }
    }
    translated.days = days;

    // ── Static UI labels used in PDF ──
    // Translate all of them in one batch for speed
    const UI_KEYS = {
      proposal: "Safari ASAP · Itinerary Proposal",
      proposalShort: "Itinerary Proposal",
      preparedFor: "Prepared for",
      preparedExclusively: "Prepared exclusively for",
      duration: "Duration",
      group: "Group",
      arrival: "Arrival",
      departure: "Departure",
      reference: "Reference",
      overview: "Overview",
      tourHighlights: "Tour Highlights",
      highlights: "Highlights",
      personalWelcome: "A Personal Welcome",
      confidential: "Confidential Proposal",
      dayByDay: "Day-by-Day Programme",
      day: "Day",
      drive: "drive",
      route: "Route",
      driving: "Driving",
      activities: "Activities",
      accommodation: "Accommodation",
      meals: "Meals",
      whatsIncluded: "What's Included",
      included: "Included",
      notIncluded: "Not Included",
      includedExcluded: "What's Included & Excluded",
      pricing: "Pricing",
      package: "Package",
      pax: "Pax",
      pricePerPerson: "Price/Person",
      total: "Total",
      singleSupplement: "Single Supplement",
      welcomeLetter: "Welcome Letter",
      noDays: "No itinerary days added.",
      luxury: "Luxury",
      midrange: "Midrange",
      budget: "Budget",
    };

    const labelKeys = Object.keys(UI_KEYS);
    const labelValues = Object.values(UI_KEYS);

    // Translate all label strings in parallel
    const translatedValues = await Promise.all(
      labelValues.map((v) => tr(v)),
    );

    translated.labels = {};
    labelKeys.forEach((k, i) => {
      translated.labels[k] = translatedValues[i];
    });
  } catch (err) {
    console.error("Translation processing error:", err);
    notify(
      "Some translations failed. Proceeding with partial translations.",
      "error",
    );
  }
  return translated;
}
