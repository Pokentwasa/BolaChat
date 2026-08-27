// Seed sportsbook data + pure helpers. No React, no state.

/* -------------------------------- utils ---------------------------------- */
export const money = (n) =>
  "K" + Number(n).toLocaleString("en-ZM", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const odds = (n) => Number(n).toFixed(2);
export const num = { fontVariantNumeric: "tabular-nums" };
export const now = () => {
  const d = new Date();
  return d.getHours().toString().padStart(2, "0") + ":" + d.getMinutes().toString().padStart(2, "0");
};
let _id = 0;
export const uid = (p = "id") => `${p}_${++_id}`;

/* ------------------------------ seed teams -------------------------------- */
export const TEAMS = {
  arsenal: { name: "Arsenal", aliases: ["gunners", "arsenal fc"] },
  newcastle: { name: "Newcastle", aliases: ["magpies", "toon", "newcastle united"] },
  liverpool: { name: "Liverpool", aliases: ["reds", "lfc", "the reds"] },
  mancity: { name: "Man City", aliases: ["city", "citizens", "mcfc", "manchester city"] },
  chelsea: { name: "Chelsea", aliases: ["blues", "cfc"] },
  manutd: { name: "Man United", aliases: ["man u", "united", "man utd", "red devils", "manchester united", "mufc"] },
  chiefs: { name: "Kaizer Chiefs", aliases: ["kaizer chiefs", "amakhosi", "khosi"] },
  sundowns: { name: "Mamelodi Sundowns", aliases: ["sundowns", "downs", "brazilians", "masandawana"] },
  pirates: { name: "Orlando Pirates", aliases: ["pirates", "bucs", "buccaneers", "orlando"] },
  supersport: { name: "SuperSport Utd", aliases: ["supersport", "matsatsantsa"] },
  zesco: { name: "Zesco United", aliases: ["zesco", "ba mighty"] },
  nkana: { name: "Nkana", aliases: ["nkana", "kalampa"] },
  barcelona: { name: "Barcelona", aliases: ["barca", "blaugrana", "fcb"] },
  bayern: { name: "Bayern", aliases: ["bayern munich", "fc bayern"] },
};

// [id, comp, home, away, kickoff, homeOdds, drawOdds, awayOdds]
export const RAW_EVENTS = [
  ["E1", "EPL", "arsenal", "newcastle", "20:30", 1.72, 3.8, 4.6],
  ["E2", "EPL", "liverpool", "mancity", "21:00", 2.4, 3.5, 2.75],
  ["E3", "EPL", "chelsea", "manutd", "19:45", 2.1, 3.3, 3.4],
  ["E4", "PSL", "chiefs", "sundowns", "20:00", 3.1, 3.2, 2.2],
  ["E5", "PSL", "pirates", "supersport", "17:30", 1.85, 3.25, 4.2],
  ["E6", "ZSL", "zesco", "nkana", "15:00", 1.65, 3.4, 5.0],
  ["E7", "UCL", "barcelona", "bayern", "22:00", 2.3, 3.6, 2.9],
];

export const COMP_LABEL = {
  EPL: "Premier League", PSL: "DStv Premiership", ZSL: "Zambian Super League", UCL: "Champions League",
};

export const PROMOS = [
  { id: "P1", name: "Weekend Acca Boost", desc: "Up to +35% on 4+ leg accumulators", terms: "Football only. Min odds 1.40/leg." },
  { id: "P2", name: "EPL Odds Boost", desc: "Selected Premier League markets boosted tonight", terms: "Single bets. Max stake K500." },
  { id: "P3", name: "Deposit Match K100", desc: "100% match on your next deposit up to K100", terms: "1x wagering. New deposits only." },
];

/* ------------------------------ derivations ------------------------------- */
export function buildEvents(oddsOverride = {}) {
  return RAW_EVENTS.map(([id, comp, h, a, ko, ho, dr, ao]) => ({
    id, comp, kickoff: ko,
    home: TEAMS[h].name, away: TEAMS[a].name, homeKey: h, awayKey: a,
    selections: [
      { id: `${id}-H`, teamKey: h, name: TEAMS[h].name, kind: "HOME", odds: oddsOverride[`${id}-H`] ?? ho },
      { id: `${id}-D`, teamKey: null, name: "Draw", kind: "DRAW", odds: oddsOverride[`${id}-D`] ?? dr },
      { id: `${id}-A`, teamKey: a, name: TEAMS[a].name, kind: "AWAY", odds: oddsOverride[`${id}-A`] ?? ao },
    ],
  }));
}

/* -------------------------------- bet math -------------------------------- */
export const combinedOdds = (legs) => legs.reduce((a, l) => a * l.odds, 1);
export const potential = (legs, stake) => +(combinedOdds(legs) * stake).toFixed(2);
export const legFromSelection = (res) => ({
  eventId: res.event.id, selId: res.sel.id, label: res.sel.name,
  event: `${res.event.home} v ${res.event.away}`, kind: res.sel.kind, odds: res.sel.odds,
});
