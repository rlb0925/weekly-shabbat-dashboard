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
    const parsha = parashat?.title?.replace(/^Parashat\s+/i, "").trim() || null;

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

const results = await Promise.all(communities.map(fetchCommunity));
const weekOf = results.find(c => c.localDateLabel)?.localDateLabel || "Current Shabbat";
const output = {
  generatedAt: checkedAt,
  weekOf,
  attribution: "Shabbat times and Torah portions provided by Hebcal.com, CC BY 4.0",
  communities: results
};

await fs.writeFile("data.json", JSON.stringify(output, null, 2) + "\n");
console.log(results.map(c =>
  c.name + ": " + c.status + " | candle " + (c.candleLighting || "missing") +
  " | ends " + (c.shabbatEnds || "missing") +
  " | parsha " + (c.parsha || "missing")
).join("\n"));
