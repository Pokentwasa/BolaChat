// Deterministic intent parser + entity resolution.
// Rule-based on purpose: offline, instant, and cannot hallucinate. In
// production this slots behind the same interface; a model can do the
// language understanding while the engine stays the source of truth.

import { TEAMS } from "../sportsbook/data";

export const AFFIRM = /^(yes|yeah|yep|ya|place( it| bet)?|confirm|do it|sure|go|ok(ay)?|accept( new odds)?|👍)/i;
export const NEGATE = /^(no|nope|cancel|clear|stop|nah|❌)/i;

export function parseStake(text) {
  const words = { fifty: 50, hundred: 100, "two hundred": 200, "five hundred": 500, thousand: 1000 };
  for (const [w, v] of Object.entries(words)) if (text.toLowerCase().includes(w)) return v;
  const kilo = text.match(/(\d+(?:\.\d+)?)\s*k\b/i);
  if (kilo) return Math.round(parseFloat(kilo[1]) * 1000);
  const plain = text.replace(/[, ]/g, "").match(/k?(\d+(?:\.\d+)?)/i);
  if (plain) return parseFloat(plain[1]);
  return null;
}

export function resolveTeam(text) {
  const t = text.toLowerCase();
  // "chiefs" is intentionally ambiguous to demonstrate disambiguation.
  if (/\bchiefs\b/.test(t) && !/kaizer/.test(t)) {
    return {
      ambiguous: true,
      options: [
        { teamKey: "chiefs", label: "Kaizer Chiefs (PSL)" },
        { teamKey: "_kc", label: "Kansas City Chiefs (NFL — no match tonight)" },
      ],
    };
  }
  const hits = [];
  for (const [key, meta] of Object.entries(TEAMS)) {
    const names = [meta.name.toLowerCase(), ...meta.aliases];
    if (names.some((n) => t.includes(n))) hits.push(key);
  }
  const uniq = [...new Set(hits)];
  if (uniq.length === 0) return { none: true };
  if (uniq.length === 1) return { teamKey: uniq[0] };
  return { ambiguous: true, options: uniq.map((k) => ({ teamKey: k, label: TEAMS[k].name })) };
}

function hasStakeOrTeam(t) {
  return !!parseStake(t) || !resolveTeam(t).none;
}

export function classify(text) {
  const t = text.toLowerCase().trim();
  if (/^(hi|hey|hello|start|yo|molo|muli bwanji)\b/.test(t) || t === "menu") return "GREETING";
  if (/\b(help|what can you do|commands)\b/.test(t)) return "HELP";
  if (/\b(balance|how much|my account|wallet|money)\b/.test(t)) return "BALANCE";
  if (/\b(open bets|my bets|pending bets|running bets)\b/.test(t)) return "OPEN_BETS";
  if (/\b(history|last bets|did i win|my results|past bets)\b/.test(t)) return "HISTORY";
  if (/\b(cash ?out)\b/.test(t)) return "CASHOUT";
  if (/\b(promo|promos|offers|bonus|boost)\b/.test(t)) return "PROMOS";
  if (/\b(acca|accumulator|multi|parlay|(\d+)\s*[- ]?leg)\b/.test(t)) return "ACCA";
  if (/\b(what'?s (on|playing)|fixtures|matches|games|today|tonight|whats playing)\b/.test(t) && !hasStakeOrTeam(t)) return "FIXTURES";
  if (/\bodds\b/.test(t)) return "ODDS";
  return "CREATE"; // default: try to build a bet from team + optional stake
}
