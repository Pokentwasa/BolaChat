// Core conversation engine and deterministic betting logic.
//
// Contract: the parser interprets language; THIS module is the source of
// truth for odds, balances and bet IDs. No bet is placed without an explicit
// confirmation, placement is idempotent, and compliance is enforced here —
// not by any prompt.

import {
  money, odds, uid, now, COMP_LABEL, PROMOS, combinedOdds, potential, legFromSelection,
} from "../sportsbook/data";
import {
  eventsFor, findSelection, selectionForTeam, selKeyFromSel,
} from "../sportsbook/provider";
import { AFFIRM, NEGATE, parseStake, resolveTeam, classify } from "./intent";

/* ------------------------------ world state ------------------------------- */
export function makeWorld() {
  return {
    user: {
      playerId: "BB-CHANDA", firstName: "Chanda", surname: "Mwale",
      phone: "+2609XXXXXXX", country: "ZM", currency: "ZMW",
      kyc: "VERIFIED", accountStatus: "ACTIVE",
      favouriteTeam: "arsenal", typicalStake: 100,
    },
    wallet: { available: 5000, reserved: 0 },
    oddsOverride: {},
    restricted: false,
    txns: [],
    bets: [],
    audit: [],
    convo: { awaiting: null, draft: null, pendingStakeSel: null, disambig: null, cashoutBetId: null },
    placedKeys: {},
    metricsSession: { intents: 0, betslips: 0, confirms: 0, placed: 0, turnover: 0 },
  };
}

function audit(world, action, meta = {}) {
  world.audit = [{ id: uid("aud"), action, meta, ts: Date.now() }, ...world.audit].slice(0, 200);
}

/* ================================ engine ================================== */
export function engine(prev, text) {
  const world = structuredClone(prev);
  const out = [];
  const say = (t, extra = {}) => out.push({ id: uid("m"), from: "bot", text: t, ts: now(), ...extra });
  const c = world.convo;

  /* ---- contextual states first ---- */
  if (c.awaiting === "disambiguate" && c.disambig) {
    const pick = c.disambig.options.find((o) =>
      text.toLowerCase().includes(o.teamKey === "_kc" ? "kansas" : o.label.split(" (")[0].toLowerCase()));
    if (pick && pick.teamKey === "_kc") {
      c.awaiting = null; c.disambig = null;
      say("Kansas City Chiefs aren't playing tonight — no NFL on the card. Want a football match instead?");
      return { world, messages: out };
    }
    if (pick) {
      const keptStake = c.disambig?.stake;
      c.awaiting = null; c.disambig = null;
      return addLegAndAsk(world, out, pick.teamKey, keptStake);
    }
    say("Which one — Kaizer Chiefs or Kansas City?");
    return { world, messages: out };
  }

  if (c.awaiting === "stake" && c.pendingStakeSel) {
    const stake = parseStake(text);
    if (stake && stake > 0) {
      const leg = legFromSelection(c.pendingStakeSel);
      c.draft = { legs: [leg], stake };
      c.pendingStakeSel = null; c.awaiting = "confirm_bet";
      world.metricsSession.betslips++;
      audit(world, "BETSLIP_CREATED", { legs: 1, stake });
      return { world, messages: [betslipMsg(world)] };
    }
    say("How much would you like to stake? e.g. K100");
    return { world, messages: out };
  }

  if (c.awaiting === "confirm_bet" && c.draft) {
    if (AFFIRM.test(text)) return placeBet(world, out);
    if (NEGATE.test(text)) { c.awaiting = null; c.draft = null; say("No worries — betslip cleared. 👍"); return { world, messages: out }; }
    const st = parseStake(text);
    const rt = resolveTeam(text);
    if (rt.teamKey && !rt.ambiguous) return addLegToDraft(world, out, rt.teamKey, st);
    if (st && !rt.teamKey) { c.draft.stake = st; audit(world, "BETSLIP_UPDATED", { stake: st }); return { world, messages: [betslipMsg(world)] }; }
    say("Reply *place bet* to confirm, *cancel* to clear, or tell me another team to add.");
    return { world, messages: out };
  }

  if (c.awaiting === "confirm_cashout" && c.cashoutBetId) {
    if (AFFIRM.test(text)) return doCashout(world, out);
    if (NEGATE.test(text)) { c.awaiting = null; c.cashoutBetId = null; say("Kept the bet running. Good luck ⚽"); return { world, messages: out }; }
    say("Reply *cash out* to take the offer, or *keep bet* to let it ride.");
    return { world, messages: out };
  }

  /* ---- fresh intent ---- */
  const intent = classify(text);
  world.metricsSession.intents++;
  audit(world, "AI_INTENT_DETECTED", { intent, text });

  switch (intent) {
    case "GREETING":
      say(`👋 Hey ${world.user.firstName}! I'm your BolaBet assistant. Tell me what you're backing and I'll build the bet.`,
        { chips: ["What's playing tonight?", "Arsenal to win", "Build me a 3-leg acca", "My balance"] });
      return { world, messages: out };
    case "HELP":
      say("You can just talk to me naturally. Try:", {
        chips: ["What's playing tonight?", "K100 on Arsenal", "Chelsea odds", "Build a 3-leg acca", "My open bets", "Cash out my Arsenal bet", "Any promos?"],
      });
      return { world, messages: out };
    case "BALANCE":
      say(`💰 Your available balance is *${money(world.wallet.available)}*.`, { chips: ["What's playing tonight?", "Any promos?"] });
      return { world, messages: out };
    case "FIXTURES":
      say("⚽ Here's what's coming up tonight:", { fixtures: eventsFor(world) });
      return { world, messages: out };
    case "PROMOS":
      say("🎁 Today's BolaBet offers:", { promos: PROMOS });
      return { world, messages: out };
    case "OPEN_BETS": {
      const open = world.bets.filter((b) => b.status === "OPEN");
      if (!open.length) { say("You've no open bets right now. Want to place one?", { chips: ["What's playing tonight?", "Arsenal to win"] }); return { world, messages: out }; }
      say("🎟️ Your open bets:", { bets: open });
      return { world, messages: out };
    }
    case "HISTORY":
      if (!world.bets.length) { say("No bets yet this session. Let's change that 👇", { chips: ["Arsenal to win", "Build a 3-leg acca"] }); return { world, messages: out }; }
      say("📜 Your recent bets:", { bets: world.bets });
      return { world, messages: out };
    case "CASHOUT": {
      const rt = resolveTeam(text);
      let bet;
      if (rt.teamKey && !rt.ambiguous) bet = world.bets.find((b) => b.status === "OPEN" && b.legs.some((l) => l.teamKey === rt.teamKey));
      if (!bet) bet = world.bets.find((b) => b.status === "OPEN");
      if (!bet) { say("You've no open bets to cash out."); return { world, messages: out }; }
      const offer = +(bet.stake + (bet.potential - bet.stake) * 0.45).toFixed(2);
      c.cashoutBetId = bet.id; c.cashoutBetId_offer = offer; c.awaiting = "confirm_cashout";
      audit(world, "CASHOUT_REQUESTED", { betId: bet.id, offer });
      say(`Your cashout offer on *${bet.legs.map((l) => l.label).join(" + ")}* is *${money(offer)}*.`, {
        cashout: { bet, offer }, chips: ["Cash out", "Keep bet"],
      });
      return { world, messages: out };
    }
    case "ODDS": {
      const rt = resolveTeam(text);
      if (rt.none) { say("Which match? Tell me a team, e.g. *Arsenal odds*.", { chips: ["What's playing tonight?"] }); return { world, messages: out }; }
      if (rt.ambiguous) return askDisambig(world, out, rt, null);
      const found = selectionForTeam(world, rt.teamKey);
      if (!found) { say(`I can't see that team on tonight's card.`, { chips: ["What's playing tonight?"] }); return { world, messages: out }; }
      say(`${found.event.home} v ${found.event.away} — *${COMP_LABEL[found.event.comp]}*, kick-off ${found.event.kickoff}:`, {
        oddsCard: found.event, highlight: rt.teamKey,
      });
      return { world, messages: out };
    }
    case "ACCA": {
      const legKeys = [world.user.favouriteTeam, "liverpool", "zesco", "pirates"].filter(Boolean);
      const wanted = (text.match(/(\d+)\s*[- ]?leg/) || [])[1];
      const n = Math.min(Math.max(parseInt(wanted || "3", 10), 2), 4);
      const legs = [];
      for (const k of legKeys) {
        if (legs.length >= n) break;
        const f = selectionForTeam(world, k);
        if (f && !legs.some((l) => l.eventId === f.event.id)) legs.push(legFromSelection(f));
      }
      const stake = parseStake(text) || null;
      c.draft = { legs, stake };
      world.metricsSession.betslips++;
      audit(world, "BETSLIP_CREATED", { legs: legs.length, acca: true });
      c.awaiting = "confirm_bet";
      if (stake) return { world, messages: [betslipMsg(world)] };
      out.push(betslipMsg(world));
      say("How much do you want on it? e.g. K100");
      return { world, messages: out };
    }
    case "CREATE":
    default: {
      const rt = resolveTeam(text);
      const stake = parseStake(text);
      if (rt.none) {
        say("I'm not sure what you want to back. Try *Arsenal to win* or *what's playing tonight?*", {
          chips: ["What's playing tonight?", "Any promos?"],
        });
        return { world, messages: out };
      }
      if (rt.ambiguous) return askDisambig(world, out, rt, stake);
      if (c.draft) return addLegToDraft(world, out, rt.teamKey, stake);
      return addLegAndAsk(world, out, rt.teamKey, stake);
    }
  }
}

/* ------------------------------- helpers ---------------------------------- */
function askDisambig(world, out, rt, stake) {
  world.convo.awaiting = "disambiguate";
  world.convo.disambig = { options: rt.options, stake };
  out.push({ id: uid("m"), from: "bot", ts: now(),
    text: `I found more than one "${rt.options[0].label.split(" (")[0]}". Which did you mean?`,
    chips: rt.options.map((o) => o.label.split(" (")[0]) });
  return { world, messages: out };
}
function addLegAndAsk(world, out, teamKey, stake) {
  const found = selectionForTeam(world, teamKey);
  if (!found) {
    out.push({ id: uid("m"), from: "bot", ts: now(), text: `That team isn't on tonight's card. Want to see what's on?`, chips: ["What's playing tonight?"] });
    return { world, messages: out };
  }
  const leg = legFromSelection(found);
  if (stake && stake > 0) {
    world.convo.draft = { legs: [leg], stake };
    world.convo.awaiting = "confirm_bet";
    world.metricsSession.betslips++;
    audit(world, "BETSLIP_CREATED", { legs: 1, stake });
    return { world, messages: [betslipMsg(world)] };
  }
  world.convo.pendingStakeSel = found;
  world.convo.awaiting = "stake";
  out.push({ id: uid("m"), from: "bot", ts: now(),
    text: `Nice 👌 *${found.sel.name} to win* is available at *${odds(found.sel.odds)}*.\nHow much would you like to stake?`,
    chips: ["K50", "K100", "K200"] });
  return { world, messages: out };
}
function addLegToDraft(world, out, teamKey, stake) {
  const found = selectionForTeam(world, teamKey);
  if (!found) { out.push({ id: uid("m"), from: "bot", ts: now(), text: `That team isn't on tonight's card.` }); return { world, messages: out }; }
  if (world.convo.draft.legs.some((l) => l.eventId === found.event.id)) {
    out.push({ id: uid("m"), from: "bot", ts: now(), text: "That match is already on your slip — can't add two selections from the same game." });
    return { world, messages: out };
  }
  world.convo.draft.legs.push(legFromSelection(found));
  if (stake) world.convo.draft.stake = stake;
  world.convo.awaiting = "confirm_bet";
  audit(world, "BETSLIP_UPDATED", { legs: world.convo.draft.legs.length });
  return { world, messages: [betslipMsg(world)] };
}
function betslipMsg(world) {
  const d = world.convo.draft;
  return { id: uid("m"), from: "bot", ts: now(), betslip: { legs: d.legs, stake: d.stake } };
}

/* ----------- deterministic placement: revalidate, then execute ----------- */
function placeBet(world, out) {
  const say = (t, extra = {}) => out.push({ id: uid("m"), from: "bot", ts: now(), text: t, ...extra });
  const d = world.convo.draft;
  const stake = d.stake;
  const key = `${d.legs.map((l) => l.selId).join("|")}@${stake}`;

  if (world.placedKeys[key]) {
    audit(world, "IDEMPOTENT_REPLAY", { key });
    say("That bet's already been placed — I won't duplicate it.");
    world.convo.awaiting = null; world.convo.draft = null;
    return { world, messages: out };
  }
  if (world.restricted) {
    audit(world, "COMPLIANCE_BLOCKED", { reason: "account restriction" });
    world.convo.awaiting = null;
    say("I can't place this bet — your account currently has a betting restriction in place. Please contact support or check your responsible-gambling settings.", { blocked: true });
    return { world, messages: out };
  }
  if (world.user.kyc !== "VERIFIED") {
    audit(world, "COMPLIANCE_BLOCKED", { reason: "kyc" });
    world.convo.awaiting = null;
    say("Before you can place a bet you'll need to finish verification.", { kyc: true, chips: ["Complete verification"] });
    return { world, messages: out };
  }
  const drift = d.legs.filter((l) => {
    const cur = findSelection(world, l.selId);
    return cur && Math.abs(cur.sel.odds - l.odds) > 0.001;
  });
  if (drift.length) {
    const l = drift[0];
    const cur = findSelection(world, l.selId).sel;
    say(`The odds on *${l.label}* have changed since you built this slip.\nWas ${odds(l.odds)} → now *${odds(cur.odds)}*. Want to accept the new price?`, {
      chips: ["Accept new odds", "Cancel"],
    });
    l.odds = cur.odds;
    audit(world, "ODDS_REVALIDATED", { selId: l.selId, newOdds: cur.odds });
    return { world, messages: out };
  }
  if (stake > world.wallet.available) {
    audit(world, "INSUFFICIENT_BALANCE", { stake, available: world.wallet.available });
    say(`You don't have enough for that stake.\nAvailable: *${money(world.wallet.available)}*\nRequested: *${money(stake)}*`, {
      chips: [`K${Math.floor(world.wallet.available)}`, "My balance"],
    });
    return { world, messages: out };
  }

  const co = +combinedOdds(d.legs).toFixed(2);
  const pot = potential(d.legs, stake);
  const before = world.wallet.available;
  world.wallet.available = +(before - stake).toFixed(2);
  const betId = "BB-" + Math.floor(100000 + Math.random() * 899999);
  const txId = "TX-" + Math.floor(100000 + Math.random() * 899999);
  world.txns.unshift({ id: txId, type: "STAKE", amount: -stake, before, after: world.wallet.available, ref: betId, ts: Date.now() });
  world.bets.unshift({
    id: betId, legs: d.legs.map((l) => ({ ...l, teamKey: selKeyFromSel(l) })), stake, combinedOdds: co,
    potential: pot, status: "OPEN", placedAt: Date.now(),
  });
  world.placedKeys[key] = betId;
  world.metricsSession.confirms++;
  world.metricsSession.placed++;
  world.metricsSession.turnover += stake;
  audit(world, "BET_CONFIRMED", { betId });
  audit(world, "BET_PLACED", { betId, stake, odds: co });
  audit(world, "WALLET_DEBITED", { amount: stake, ref: betId });

  world.convo.awaiting = null; world.convo.draft = null;
  out.push({ id: uid("m"), from: "bot", ts: now(), receipt: { betId, legs: d.legs, stake, co, pot } });
  return { world, messages: out };
}

function doCashout(world, out) {
  const bet = world.bets.find((b) => b.id === world.convo.cashoutBetId);
  const offer = world.convo.cashoutBetId_offer;
  if (!bet) { world.convo.awaiting = null; return { world, messages: [{ id: uid("m"), from: "bot", ts: now(), text: "That bet's no longer available." }] }; }
  const before = world.wallet.available;
  world.wallet.available = +(before + offer).toFixed(2);
  bet.status = "CASHED_OUT"; bet.payout = offer;
  world.txns.unshift({ id: "TX-" + Math.floor(100000 + Math.random() * 899999), type: "CASHOUT", amount: offer, before, after: world.wallet.available, ref: bet.id, ts: Date.now() });
  audit(world, "CASHOUT_EXECUTED", { betId: bet.id, amount: offer });
  world.convo.awaiting = null; world.convo.cashoutBetId = null;
  out.push({ id: uid("m"), from: "bot", ts: now(),
    text: `✅ Cashed out for *${money(offer)}*. It's in your balance now (${money(world.wallet.available)}).` });
  return { world, messages: out };
}
