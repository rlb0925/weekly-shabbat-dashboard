import fs from "node:fs/promises";

const communities = JSON.parse(await fs.readFile("communities.json", "utf8"));
const checkedAt = new Date().toISOString();

function localTime(iso, timezone) {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: timezone
  }).format(date);
}

function getEvent(items, category) {
  return items.find(item => item.category === category);
}

async function fetchCommunity(community) {
  const base = {
    id: community.id,
    name: community.name,
    place: community.place,
    timezone: community.timezone,
    source: community.source,
    sourceLabel: "Hebcal Public API",
    status: "pending",
    candleLighting: null,
    shabbatEnds: null,
    parsha: null,
    localDateLabel: null,
    checkedAt
  };

  try {
    const response = await fetch(community.source, {
      headers: { "user-agent": "ShabbatTogether/1.0 (weekly community schedule)" },
      signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) throw new Error("HTTP " + response.status);

    const payload = await response.json();
    const items = Array.isArray(payload.items) ? payload.items : [];
    const candles = getEvent(items, "candles");
    const havdalah = getEvent(items, "havdalah");
    const parashat = getEvent(items, "parashat");

    const candleLighting = localTime(candles?.date, community.timezone);
    const shabbatEnds = localTime(havdalah?.date, community.timezone);
    const parsha = parashat?.title?.replace(/^Parashat\\s+/i, "").trim() || null;

    const dateForLabel = candles?.date || havdalah?.date;
    const localDateLabel = dateForLabel
      ? new Intl.DateTimeFormat("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
          timeZone: community.timezone
        }).format(new Date(dateForLabel))
      : null;

    const complete = Boolean(candleLighting && shabbatEnds && parsha);

    return {
      ...base,
      candleLighting,
      shabbatEnds,
      parsha,
      localDateLabel,
      status: complete ? "available" : "pending",
      note: complete
        ? "Times and Torah portion retrieved from Hebcal. Standard settings: 18-minute candle lighting and nightfall Havdalah."
        : "Hebcal responded, but one or more required Shabbat details were missing."
    };
  } catch (error) {
    return {
      ...base,
      note: "Could not retrieve Hebcal data: " + error.message
    };
  }
}

async function fetchJewishYear(year) {
  const params = new URLSearchParams({
    v: "1",
    cfg: "json",
    year: String(year),
    month: "x",
    d: "on",
    maj: "on",
    min: "on",
    mod: "on",
    nx: "on",
    mf: "on",
    ss: "on",
    s: "on",
    o: "on",
    mvch: "on",
    i: "off"
  });
  const url = "https://www.hebcal.com/hebcal?" + params.toString();
  const response = await fetch(url, {
    headers: { "user-agent": "ShabbatTogether/1.0 (annual Jewish calendar)" },
    signal: AbortSignal.timeout(30000)
  });
  if (!response.ok) throw new Error("Hebcal calendar request failed for " + year + ": HTTP " + response.status);
  const payload = await response.json();
  if (!Array.isArray(payload.items)) throw new Error("Hebcal returned no calendar items for " + year);

  const items = payload.items
    .filter(item => item.date && item.category)
    .map(item => ({
      date: item.date.slice(0, 10),
      title: item.title || "",
      hdate: item.hdate || "",
      category: item.category,
      subcat: item.subcat || null,
      link: item.link || null,
      memo: item.memo || null
    }));

  const hebrewDateCount = items.filter(item => item.category === "hebdate").length;
  if (hebrewDateCount < 350) {
    throw new Error("Hebcal returned an incomplete Hebrew date range for " + year + " (" + hebrewDateCount + " dates)");
  }
  return { items, hebrewDateCount };
}

const results = await Promise.all(communities.map(fetchCommunity));
const weekOf = results.find(c => c.localDateLabel)?.localDateLabel || "Current Shabbat";
const output = {
  generatedAt: checkedAt,
  weekOf,
  attribution: "Shabbat times and Torah portions provided by Hebcal.com, CC BY 4.0",
  communities: results
};
await fs.writeFile("data.json", JSON.stringify(output, null, 2) + "\n");

const currentYear = new Date().getUTCFullYear();
const years = {};
for (const year of [currentYear - 1, currentYear, currentYear + 1]) {
  years[String(year)] = await fetchJewishYear(year);
}
const calendarOutput = {
  generatedAt: checkedAt,
  source: "Hebcal.com Jewish Calendar REST API",
  license: "CC BY 4.0",
  calendarMode: "Diaspora",
  years
};
await fs.writeFile("calendar.json", JSON.stringify(calendarOutput, null, 2) + "\n");

console.log(results.map(c =>
  c.name + ": " + c.status + " | candle " + (c.candleLighting || "missing") +
  " | ends " + (c.shabbatEnds || "missing") +
  " | parsha " + (c.parsha || "missing")
).join("\n"));
for (const [year, data] of Object.entries(years)) {
  console.log("Jewish calendar " + year + ": " + data.hebrewDateCount + " Hebrew dates, " + data.items.length + " total calendar entries");
}