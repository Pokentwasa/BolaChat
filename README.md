# BolaBet Chat

**Conversational sportsbook — your BolaBet, in conversation.**

A production-shaped prototype of a WhatsApp-style conversational betting interface
that sits *on top of* a licensed sportsbook. Customers talk naturally ("K100 on
Arsenal", "build me a 3-leg acca", "cash out my Arsenal bet") and the system builds
the bet, confirms it, and places it — with a live operator dashboard behind it.

English-first, ZMW (Kwacha), with EPL + DStv Premiership + Zambian Super League on
the card.

---

## Run it

```bash
npm install
npm run dev
# open http://localhost:3000
```

Build for production: `npm run build && npm start`.

No API keys needed to run — it ships with a mock sportsbook so the whole flow works
offline.

---

## The one rule the architecture is built around

**The language layer is not the sportsbook.** The parser interprets what the user
means; the deterministic engine is the single source of truth for odds, balances and
bet IDs. Nothing places a bet without an explicit confirmation, placement is
idempotent, and compliance is enforced in code — never by a prompt.

```
user text
  → intent parser        (lib/engine/intent.js — interprets language)
  → engine               (lib/engine/engine.js — owns truth + validation)
  → sportsbook provider  (lib/sportsbook/provider.js — swappable adapter)
  → deterministic placement (revalidate KYC / RG / odds / balance → execute)
```

## What's real vs mocked

| Real in this prototype | Deliberately mocked |
|---|---|
| Betslip construction (singles + accas) | Money movement (simulated wallet) |
| Explicit confirmation + idempotency guard | The LLM (parser is rule-based here) |
| Deterministic compliance / RG / KYC gates | Live odds feed (odds are seeded, persisted) |
| Odds revalidation on placement | Real WhatsApp Cloud API transport |
| Wallet ledger, bet history, cashout | |
| Audit log feeding the operator funnel | |

Rule-based parsing is a *feature* for a stakeholder demo: it's instant, offline, and
cannot hallucinate. In production a model does the language understanding behind the
same interface while the engine stays the source of truth.

---

## File map

```
app/                     Next.js app-router entry
components/BolaBetChat.jsx   All UI (chat, betslip cards, account rail, dashboard)
lib/sportsbook/data.js      Seed fixtures, teams/aliases, promos, formatting, bet math
lib/sportsbook/provider.js  MockSportsbookProvider + BolaBetSportsbookProvider (stub)
lib/engine/intent.js        Deterministic intent parser + entity resolution
lib/engine/engine.js        World state, message pipeline, placement + cashout
```

---

## Going live — the integration seams

Everything sportsbook-truth flows through `lib/sportsbook/provider.js`. To move from
prototype to pilot you implement `BolaBetSportsbookProvider` against the real BolaBet
sportsbook/PAM API and flip `SPORTSBOOK_PROVIDER=bolabet` in `.env`. The conversation
layer does not change.

Each method in `BolaBetSportsbookProvider` carries a `TODO` marking the exact endpoint
to wire: auth, player, balance, events, markets, odds, betslip, validate, place,
bets, cashout, promotions.

**Keep money on BolaBet's licensed rails.** The chat layer should *request* placement
and cashout; BolaBet executes them. Money movement should not happen inside the WhatsApp
thread itself — the compliant channel is conversation + betslip + confirmation, with the
actual transaction on the operator's regulated infrastructure.

### WhatsApp transport (next component)

The web app uses the same message pipeline a WhatsApp webhook would. To add the real
channel, build a `POST /api/webhooks/whatsapp` route that feeds `engine()` and replies
via the WhatsApp Cloud API, using the `WHATSAPP_*` vars in `.env.example`. Both surfaces
call the same engine — no duplicated betting logic.

---

## Demo script (for a stakeholder walkthrough)

1. "What's playing tonight?" → fixtures
2. "K100 on Arsenal" → betslip → "place bet" → receipt, wallet drops, funnel ticks up
3. "Build me a 3-leg acca for K200" → accumulator
4. "K50 on Chiefs" → disambiguation (Kaizer vs Kansas City)
5. **Inject state → Restrict player**, then place a bet → compliance block
6. **Inject state → Drift Arsenal odds**, build an Arsenal slip, place → revalidation prompt
7. Switch to **Dashboard** → conversation→bet funnel, top intents, audit log

> Demo mode is simulated end to end. Use **Reset** to clear balance, bets and history.
