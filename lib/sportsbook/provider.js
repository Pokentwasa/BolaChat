// Sportsbook provider abstraction.
//
// Everything that touches "sportsbook truth" (fixtures, odds, placement,
// cashout) goes through a provider. Swap MockSportsbookProvider for
// BolaBetSportsbookProvider without touching the conversation/engine layer.
//
// The read helpers below operate against the seed and the per-session
// `world.oddsOverride`, mirroring what a real getEvents/getOdds call returns.

import { buildEvents, RAW_EVENTS } from "./data";

/* --------------------------- read-side helpers ---------------------------- */
export function eventsFor(world) {
  return buildEvents(world.oddsOverride);
}
export function findEvent(world, id) {
  return eventsFor(world).find((e) => e.id === id);
}
export function findSelection(world, selId) {
  for (const e of eventsFor(world)) {
    const s = e.selections.find((x) => x.id === selId);
    if (s) return { event: e, sel: s };
  }
  return null;
}
export function selectionForTeam(world, teamKey) {
  for (const e of eventsFor(world)) {
    const s = e.selections.find((x) => x.teamKey === teamKey);
    if (s) return { event: e, sel: s };
  }
  return null;
}
export function selKeyFromSel(l) {
  const ev = RAW_EVENTS.find((e) => e[0] === l.eventId);
  if (!ev) return null;
  return l.kind === "HOME" ? ev[2] : l.kind === "AWAY" ? ev[3] : null;
}

/* ----------------------------- Mock provider ------------------------------ */
// The interface the conversation layer relies on. Reads come off the seed;
// the engine performs deterministic validation/execution against `world`.
export class MockSportsbookProvider {
  constructor() { this.id = "mock"; }
  getEvents(world) { return eventsFor(world); }
  getEvent(world, id) { return findEvent(world, id); }
  getSelection(world, selId) { return findSelection(world, selId); }
  getPlayer(world) { return world.user; }
  getBalance(world) { return world.wallet.available; }
  getPromotions() { return null; } // engine reads the seeded PROMOS list
}

/* --------------------------- BolaBet provider ----------------------------- */
// Real integration point. Implement each method against the BolaBet
// sportsbook/PAM API. Keep money movement (placeBet/executeCashout) on
// BolaBet's licensed rails — the chat layer requests, BolaBet executes.
export class BolaBetSportsbookProvider {
  constructor(config = {}) { this.id = "bolabet"; this.config = config; }
  async authenticate() { throw new Error("TODO: BolaBet auth — inject real endpoint + credentials"); }
  async getPlayer() { throw new Error("TODO: GET /player — map BolaBet player to session user"); }
  async getBalance() { throw new Error("TODO: GET /player/balance"); }
  async getEvents() { throw new Error("TODO: GET /events — map to internal event shape"); }
  async getEvent() { throw new Error("TODO: GET /events/:id"); }
  async getMarkets() { throw new Error("TODO: GET /events/:id/markets"); }
  async getOdds() { throw new Error("TODO: GET /odds — canonical prices only, never inferred"); }
  async createBetSlip() { throw new Error("TODO: POST /betslip"); }
  async validateBetSlip() { throw new Error("TODO: POST /betslip/:id/validate — KYC/RG/odds/balance"); }
  async placeBet() { throw new Error("TODO: POST /betslip/:id/place with idempotencyKey"); }
  async getBets() { throw new Error("TODO: GET /bets"); }
  async getCashout() { throw new Error("TODO: GET /bets/:id/cashout"); }
  async executeCashout() { throw new Error("TODO: POST /bets/:id/cashout with idempotencyKey"); }
  async getPromotions() { throw new Error("TODO: GET /promotions — operator eligibility filtered"); }
}

/* ------------------------------- factory ---------------------------------- */
export function getSportsbookProvider() {
  const which = (typeof process !== "undefined" && process.env?.SPORTSBOOK_PROVIDER) || "mock";
  return which === "bolabet" ? new BolaBetSportsbookProvider() : new MockSportsbookProvider();
}
