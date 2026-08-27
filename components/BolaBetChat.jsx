"use client";
import React, { useState, useRef, useEffect } from "react";
import {
  Send, Check, CheckCheck, Ticket, ShieldCheck, ShieldAlert, RotateCcw, Sparkles,
  MessageSquare, LayoutDashboard, Mic, TrendingUp, ChevronRight, Clock, AlertTriangle,
  Gift, Radio,
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell } from "recharts";
import {
  money, odds, num, uid, now, combinedOdds, potential,
} from "../lib/sportsbook/data";
import { engine, makeWorld } from "../lib/engine/engine";

/* ---------------------------------- theme --------------------------------- */
const T = {
  bg: "#0A0D0A", panel: "#111710", panelSoft: "#161D14", card: "#192116",
  line: "#26301F", lineSoft: "#1E2719",
  em: "#33C06E", emDim: "#1D3A26", emText: "#CFF5DC",
  gold: "#E7B94B", goldDim: "#3A2F12",
  hi: "#F1F5EE", mid: "#9FAC97", dim: "#66735E",
  danger: "#E5574C", dangerDim: "#3A1B18",
  outBubble: "#123021", inBubble: "#171E15", chatBg: "#080C08",
};
const boldify = (s) =>
  s.split("*").map((part, i) => (i % 2 ? <b key={i} style={{ color: T.hi }}>{part}</b> : <span key={i}>{part}</span>));

/* ------------------------------- messages --------------------------------- */
function Bubble({ m, onChip }) {
  const mine = m.from === "user";
  return (
    <div style={{ display: "flex", justifyContent: mine ? "flex-end" : "flex-start", marginBottom: 8 }}>
      <div className="bb-in" style={{
        maxWidth: "82%", padding: "8px 11px", borderRadius: 12,
        borderTopRightRadius: mine ? 3 : 12, borderTopLeftRadius: mine ? 12 : 3,
        background: mine ? T.outBubble : T.inBubble, color: mine ? T.emText : T.hi,
        fontSize: 14.5, lineHeight: 1.4, boxShadow: "0 1px 1px rgba(0,0,0,.25)",
      }}>
        {m.text && <div style={{ whiteSpace: "pre-wrap" }}>{boldify(m.text)}</div>}
        {m.fixtures && <Fixtures events={m.fixtures} onChip={onChip} />}
        {m.oddsCard && <OddsCard e={m.oddsCard} highlight={m.highlight} onChip={onChip} />}
        {m.betslip && <BetslipCard slip={m.betslip} onChip={onChip} />}
        {m.receipt && <Receipt r={m.receipt} />}
        {m.promos && <Promos promos={m.promos} />}
        {m.bets && <BetList bets={m.bets} />}
        {m.cashout && <CashoutCard c={m.cashout} />}
        {m.blocked && <div style={inlineNote(T.dangerDim, T.danger)}><ShieldAlert size={13} /> Compliance block</div>}
        {m.kyc && <div style={inlineNote(T.goldDim, T.gold)}><ShieldCheck size={13} /> Verification required</div>}
        {m.chips && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 9 }}>
            {m.chips.map((c) => <button key={c} onClick={() => onChip(c)} style={chipStyle}>{c}</button>)}
          </div>
        )}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 3, marginTop: 3, fontSize: 10.5, color: mine ? "rgba(207,245,220,.55)" : T.dim, ...num }}>
          {m.ts}{mine && <CheckCheck size={13} style={{ color: T.em }} />}
        </div>
      </div>
    </div>
  );
}
const inlineNote = (bg, fg) => ({ display: "inline-flex", alignItems: "center", gap: 5, marginTop: 8, padding: "3px 8px", borderRadius: 6, background: bg, color: fg, fontSize: 11.5, fontWeight: 600 });
const chipStyle = { background: "rgba(51,192,110,.12)", color: T.em, border: `1px solid ${T.emDim}`, borderRadius: 999, padding: "5px 11px", fontSize: 12.5, cursor: "pointer", fontWeight: 600 };

function Fixtures({ events, onChip }) {
  return (
    <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 6 }}>
      {events.map((e) => (
        <button key={e.id} onClick={() => onChip(`${e.home} odds`)} style={{ textAlign: "left", background: T.card, border: `1px solid ${T.line}`, borderRadius: 10, padding: "9px 11px", cursor: "pointer" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 10.5, color: T.gold, fontWeight: 700, letterSpacing: .4 }}>{e.comp}</span>
            <span style={{ fontSize: 10.5, color: T.dim, display: "flex", alignItems: "center", gap: 3, ...num }}><Clock size={11} />{e.kickoff}</span>
          </div>
          <div style={{ color: T.hi, fontSize: 14, fontWeight: 600, marginTop: 3 }}>{e.home} <span style={{ color: T.dim, fontWeight: 400 }}>v</span> {e.away}</div>
          <div style={{ display: "flex", gap: 6, marginTop: 7 }}>
            {e.selections.map((s) => (
              <span key={s.id} style={oddsPill}>{s.kind === "DRAW" ? "X" : s.kind === "HOME" ? "1" : "2"} <b style={{ color: T.gold, ...num }}>{odds(s.odds)}</b></span>
            ))}
          </div>
        </button>
      ))}
    </div>
  );
}
const oddsPill = { flex: 1, textAlign: "center", background: T.panelSoft, border: `1px solid ${T.line}`, borderRadius: 7, padding: "5px 4px", fontSize: 11.5, color: T.mid, fontWeight: 600 };

function OddsCard({ e, highlight, onChip }) {
  return (
    <div style={{ marginTop: 8, background: T.card, border: `1px solid ${T.line}`, borderRadius: 10, padding: 10 }}>
      <div style={{ fontSize: 10.5, color: T.gold, fontWeight: 700 }}>MATCH WINNER</div>
      <div style={{ display: "flex", gap: 7, marginTop: 8 }}>
        {e.selections.map((s) => {
          const hot = s.teamKey && s.teamKey === highlight;
          return (
            <button key={s.id} onClick={() => onChip(`${s.name} to win`)} style={{
              flex: 1, background: hot ? "rgba(231,185,75,.12)" : T.panelSoft,
              border: `1px solid ${hot ? T.gold : T.line}`, borderRadius: 8, padding: "8px 4px", cursor: "pointer",
            }}>
              <div style={{ fontSize: 11.5, color: T.mid, fontWeight: 600, marginBottom: 3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.name}</div>
              <div style={{ fontSize: 16, color: T.gold, fontWeight: 800, ...num }}>{odds(s.odds)}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
function BetslipCard({ slip, onChip }) {
  const co = combinedOdds(slip.legs);
  const pot = slip.stake ? potential(slip.legs, slip.stake) : null;
  const multi = slip.legs.length > 1;
  return (
    <div style={{ marginTop: 8, background: T.card, border: `1px solid ${T.gold}`, borderRadius: 12, overflow: "hidden" }}>
      <div style={{ background: T.goldDim, padding: "7px 11px", display: "flex", alignItems: "center", gap: 6 }}>
        <Ticket size={14} style={{ color: T.gold }} />
        <span style={{ color: T.gold, fontWeight: 800, fontSize: 12.5, letterSpacing: .4 }}>{multi ? `${slip.legs.length}-LEG ACCUMULATOR` : "BET SLIP"}</span>
      </div>
      <div style={{ padding: 11 }}>
        {slip.legs.map((l, i) => (
          <div key={l.selId} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0", borderBottom: i < slip.legs.length - 1 ? `1px solid ${T.lineSoft}` : "none" }}>
            <div>
              <div style={{ color: T.hi, fontSize: 13.5, fontWeight: 600 }}>{l.label} <span style={{ color: T.dim, fontWeight: 400, fontSize: 12 }}>to win</span></div>
              <div style={{ color: T.dim, fontSize: 11 }}>{l.event}</div>
            </div>
            <span style={{ color: T.gold, fontWeight: 700, ...num }}>{odds(l.odds)}</span>
          </div>
        ))}
        <Row label={multi ? "Combined odds" : "Odds"} value={odds(co)} />
        <Row label="Stake" value={slip.stake ? money(slip.stake) : "—"} />
        <Row label="Potential return" value={pot ? money(pot) : "—"} strong />
      </div>
      <div style={{ display: "flex", gap: 7, padding: "0 11px 11px" }}>
        <button onClick={() => onChip("place bet")} style={{ flex: 1, background: T.em, color: "#04140A", border: "none", borderRadius: 8, padding: "9px", fontWeight: 800, fontSize: 13, cursor: "pointer" }}>Place bet</button>
        <button onClick={() => onChip("cancel")} style={{ background: "transparent", color: T.mid, border: `1px solid ${T.line}`, borderRadius: 8, padding: "9px 13px", fontWeight: 600, fontSize: 13, cursor: "pointer" }}>Cancel</button>
      </div>
    </div>
  );
}
const Row = ({ label, value, strong }) => (
  <div style={{ display: "flex", justifyContent: "space-between", marginTop: 7 }}>
    <span style={{ color: T.mid, fontSize: 12.5 }}>{label}</span>
    <span style={{ color: strong ? T.em : T.hi, fontSize: strong ? 15 : 13, fontWeight: strong ? 800 : 700, ...num }}>{value}</span>
  </div>
);
function Receipt({ r }) {
  return (
    <div style={{ marginTop: 8, background: T.card, border: `1px solid ${T.emDim}`, borderRadius: 12, overflow: "hidden" }}>
      <div style={{ background: T.emDim, padding: "8px 11px", display: "flex", alignItems: "center", gap: 6 }}>
        <Check size={15} style={{ color: T.em }} /><span style={{ color: T.em, fontWeight: 800, fontSize: 13 }}>Bet placed</span>
      </div>
      <div style={{ padding: 11 }}>
        {r.legs.map((l) => (
          <div key={l.selId} style={{ display: "flex", justifyContent: "space-between", padding: "3px 0" }}>
            <span style={{ color: T.hi, fontSize: 13 }}>{l.label} to win</span>
            <span style={{ color: T.gold, fontWeight: 700, ...num }}>{odds(l.odds)}</span>
          </div>
        ))}
        <Row label="Stake" value={money(r.stake)} />
        <Row label="Potential return" value={money(r.pot)} strong />
        <div style={{ marginTop: 9, paddingTop: 8, borderTop: `1px solid ${T.lineSoft}`, display: "flex", justifyContent: "space-between", color: T.dim, fontSize: 11.5, ...num }}>
          <span>Bet ID {r.betId}</span><span>Good luck ⚽</span>
        </div>
      </div>
    </div>
  );
}
function Promos({ promos }) {
  return (
    <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 6 }}>
      {promos.map((p) => (
        <div key={p.id} style={{ background: T.card, border: `1px solid ${T.line}`, borderRadius: 10, padding: "9px 11px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}><Gift size={13} style={{ color: T.gold }} /><span style={{ color: T.hi, fontWeight: 700, fontSize: 13.5 }}>{p.name}</span></div>
          <div style={{ color: T.mid, fontSize: 12.5, marginTop: 3 }}>{p.desc}</div>
          <div style={{ color: T.dim, fontSize: 10.5, marginTop: 4 }}>{p.terms}</div>
        </div>
      ))}
    </div>
  );
}
function BetList({ bets }) {
  const sc = { OPEN: T.gold, WON: T.em, LOST: T.danger, CASHED_OUT: T.mid, VOID: T.dim };
  return (
    <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 6 }}>
      {bets.map((b) => (
        <div key={b.id} style={{ background: T.card, border: `1px solid ${T.line}`, borderRadius: 10, padding: "9px 11px" }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: T.hi, fontSize: 13, fontWeight: 600 }}>{b.legs.map((l) => l.label).join(" + ")}</span>
            <span style={{ color: sc[b.status], fontSize: 10.5, fontWeight: 800 }}>{b.status.replace("_", " ")}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 5, color: T.mid, fontSize: 11.5, ...num }}>
            <span>{money(b.stake)} @ {odds(b.combinedOdds)}</span>
            <span>{b.status === "CASHED_OUT" ? `paid ${money(b.payout)}` : `→ ${money(b.potential)}`}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
function CashoutCard({ c }) {
  return (
    <div style={{ marginTop: 8, background: T.card, border: `1px solid ${T.gold}`, borderRadius: 10, padding: 11 }}>
      <div style={{ color: T.mid, fontSize: 12 }}>{c.bet.legs.map((l) => l.label).join(" + ")}</div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 6 }}>
        <span style={{ color: T.dim, fontSize: 11.5, ...num }}>Stake {money(c.bet.stake)}</span>
        <span style={{ color: T.gold, fontSize: 20, fontWeight: 800, ...num }}>{money(c.offer)}</span>
      </div>
    </div>
  );
}
function Typing() {
  return (
    <div style={{ display: "flex", justifyContent: "flex-start", marginBottom: 8 }}>
      <div style={{ background: T.inBubble, borderRadius: 12, borderTopLeftRadius: 3, padding: "11px 14px", display: "flex", gap: 4 }}>
        {[0, 1, 2].map((i) => <span key={i} className="td" style={{ animationDelay: `${i * 0.18}s` }} />)}
      </div>
    </div>
  );
}

/* ------------------------------- right rail ------------------------------- */
function Rail({ world, tab, setTab }) {
  const open = world.bets.filter((b) => b.status === "OPEN");
  return (
    <div style={{ width: 300, borderLeft: `1px solid ${T.line}`, background: T.panel, display: "flex", flexDirection: "column", minHeight: 0 }}>
      <div style={{ display: "flex", borderBottom: `1px solid ${T.line}` }}>
        {["Account", "Slip"].map((t) => (
          <button key={t} onClick={() => setTab(t)} style={{ flex: 1, padding: "11px 0", background: "transparent", border: "none", borderBottom: tab === t ? `2px solid ${T.em}` : "2px solid transparent", color: tab === t ? T.hi : T.dim, fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}>{t}</button>
        ))}
      </div>
      <div style={{ padding: 14, overflowY: "auto", flex: 1 }}>
        {tab === "Account" ? (
          <>
            <div style={{ background: `linear-gradient(135deg, ${T.card}, ${T.panelSoft})`, border: `1px solid ${T.line}`, borderRadius: 14, padding: 15 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ width: 34, height: 34, borderRadius: 999, background: T.emDim, display: "grid", placeItems: "center", color: T.em, fontWeight: 800 }}>{world.user.firstName[0]}</div>
                <div>
                  <div style={{ color: T.hi, fontWeight: 700, fontSize: 13.5 }}>{world.user.firstName} {world.user.surname}</div>
                  <div style={{ color: T.dim, fontSize: 11, ...num }}>{world.user.phone} · {world.user.country}</div>
                </div>
              </div>
              <div style={{ marginTop: 14, color: T.dim, fontSize: 11, fontWeight: 600, letterSpacing: .5 }}>AVAILABLE BALANCE</div>
              <div style={{ color: T.hi, fontSize: 27, fontWeight: 800, ...num }}>{money(world.wallet.available)}</div>
              <div style={{ display: "flex", gap: 6, marginTop: 12 }}>
                <Badge icon={<ShieldCheck size={12} />} text={`KYC ${world.user.kyc}`} c={world.user.kyc === "VERIFIED" ? T.em : T.gold} />
                <Badge icon={world.restricted ? <ShieldAlert size={12} /> : <Radio size={12} />} text={world.restricted ? "RESTRICTED" : "ACTIVE"} c={world.restricted ? T.danger : T.em} />
              </div>
            </div>
            <div style={{ color: T.dim, fontSize: 11, fontWeight: 700, letterSpacing: .5, margin: "18px 0 8px" }}>RECENT ACTIVITY</div>
            {world.txns.length === 0 && <div style={{ color: T.dim, fontSize: 12.5 }}>No transactions yet.</div>}
            {world.txns.slice(0, 8).map((t) => (
              <div key={t.id} style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderBottom: `1px solid ${T.lineSoft}` }}>
                <span style={{ color: T.mid, fontSize: 12.5 }}>{t.type}</span>
                <span style={{ color: t.amount < 0 ? T.danger : T.em, fontSize: 12.5, fontWeight: 700, ...num }}>{t.amount < 0 ? "" : "+"}{money(Math.abs(t.amount))}</span>
              </div>
            ))}
          </>
        ) : (
          <>
            {world.convo.draft ? <BetslipCard slip={world.convo.draft} onChip={() => {}} />
              : <div style={{ color: T.dim, fontSize: 12.5, textAlign: "center", marginTop: 20 }}>No active slip.<br />Say <span style={{ color: T.em }}>&quot;K100 on Arsenal&quot;</span> to build one.</div>}
            <div style={{ color: T.dim, fontSize: 11, fontWeight: 700, letterSpacing: .5, margin: "18px 0 8px" }}>OPEN BETS ({open.length})</div>
            {open.length === 0 ? <div style={{ color: T.dim, fontSize: 12.5 }}>None running.</div> : <BetList bets={open} />}
          </>
        )}
      </div>
    </div>
  );
}
const Badge = ({ icon, text, c }) => (
  <span style={{ display: "inline-flex", alignItems: "center", gap: 4, background: T.panelSoft, border: `1px solid ${T.line}`, color: c, borderRadius: 7, padding: "3px 7px", fontSize: 10.5, fontWeight: 700 }}>{icon}{text}</span>
);

/* -------------------------------- dashboard ------------------------------- */
function Dashboard({ world }) {
  const s = world.metricsSession;
  const agg = {
    conversations: 1284 + 1, intents: 3910 + s.intents, betslips: 947 + s.betslips,
    confirms: 812 + s.confirms, placed: 731 + s.placed, turnover: 214380 + s.turnover,
  };
  const funnel = [
    { name: "Conversations", v: agg.conversations }, { name: "Bet intents", v: agg.intents },
    { name: "Betslips", v: agg.betslips }, { name: "Confirmations", v: agg.confirms },
    { name: "Bets placed", v: agg.placed },
  ];
  const conv = ((agg.placed / agg.conversations) * 100).toFixed(1);
  const avg = agg.placed ? agg.turnover / agg.placed : 0;
  const topIntents = countIntents(world.audit);
  return (
    <div style={{ flex: 1, overflowY: "auto", padding: 22, background: T.bg }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
        <span style={{ color: T.hi, fontSize: 19, fontWeight: 800 }}>Conversational Betting</span>
        <span style={{ background: T.emDim, color: T.em, fontSize: 10.5, fontWeight: 800, padding: "2px 8px", borderRadius: 999 }}>LIVE</span>
      </div>
      <div style={{ color: T.dim, fontSize: 12.5, marginBottom: 18 }}>All-time figures are sample data. Your live session activity folds into every metric.</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12, marginBottom: 20 }}>
        <Stat label="Active users" value="1,284" />
        <Stat label="Bets placed" value={agg.placed.toLocaleString()} accent />
        <Stat label="Turnover" value={money(agg.turnover)} />
        <Stat label="Conversion" value={conv + "%"} accent />
        <Stat label="Betslips created" value={agg.betslips.toLocaleString()} />
        <Stat label="Avg stake" value={money(avg)} />
        <Stat label="Bet intents" value={agg.intents.toLocaleString()} />
        <Stat label="Session bets" value={String(s.placed)} accent />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 16 }}>
        <Panel title="Conversation → bet funnel">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={funnel} layout="vertical" margin={{ left: 8, right: 20 }}>
              <XAxis type="number" hide />
              <YAxis type="category" dataKey="name" width={104} tick={{ fill: T.mid, fontSize: 11.5 }} axisLine={false} tickLine={false} />
              <Bar dataKey="v" radius={[0, 6, 6, 0]} barSize={22}>
                {funnel.map((_, i) => <Cell key={i} fill={i === funnel.length - 1 ? T.em : T.gold} fillOpacity={0.35 + (i / funnel.length) * 0.6} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Panel>
        <Panel title="Top intents (this session)">
          {topIntents.length === 0 ? <div style={{ color: T.dim, fontSize: 12.5 }}>Send a few messages in Chat to populate.</div> :
            topIntents.map(([k, v]) => (
              <div key={k} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 9 }}>
                <span style={{ color: T.mid, fontSize: 12.5, width: 96 }}>{k}</span>
                <div style={{ flex: 1, height: 7, background: T.panelSoft, borderRadius: 999, overflow: "hidden" }}>
                  <div style={{ width: `${(v / topIntents[0][1]) * 100}%`, height: "100%", background: T.em }} />
                </div>
                <span style={{ color: T.hi, fontSize: 12, fontWeight: 700, ...num }}>{v}</span>
              </div>
            ))}
        </Panel>
      </div>
      <Panel title="Audit log" style={{ marginTop: 16 }}>
        <div style={{ maxHeight: 180, overflowY: "auto", fontFamily: "ui-monospace, monospace", fontSize: 11.5 }}>
          {world.audit.length === 0 ? <span style={{ color: T.dim }}>No events yet.</span> :
            world.audit.map((a) => (
              <div key={a.id} style={{ display: "flex", gap: 10, padding: "2px 0", color: T.mid }}>
                <span style={{ color: auditColor(a.action), fontWeight: 700, minWidth: 190 }}>{a.action}</span>
                <span style={{ color: T.dim }}>{JSON.stringify(a.meta)}</span>
              </div>
            ))}
        </div>
      </Panel>
    </div>
  );
}
function auditColor(a) {
  if (a.includes("BLOCKED") || a.includes("INSUFFICIENT")) return T.danger;
  if (a.includes("PLACED") || a.includes("CONFIRMED") || a.includes("CASHOUT_EXECUTED")) return T.em;
  return T.gold;
}
function countIntents(audit) {
  const c = {};
  audit.filter((a) => a.action === "AI_INTENT_DETECTED").forEach((a) => { c[a.meta.intent] = (c[a.meta.intent] || 0) + 1; });
  return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 6);
}
const Stat = ({ label, value, accent }) => (
  <div style={{ background: T.panel, border: `1px solid ${T.line}`, borderRadius: 12, padding: "13px 15px" }}>
    <div style={{ color: T.dim, fontSize: 11, fontWeight: 600 }}>{label}</div>
    <div style={{ color: accent ? T.em : T.hi, fontSize: 20, fontWeight: 800, marginTop: 3, ...num }}>{value}</div>
  </div>
);
const Panel = ({ title, children, style }) => (
  <div style={{ background: T.panel, border: `1px solid ${T.line}`, borderRadius: 14, padding: 16, ...style }}>
    <div style={{ color: T.hi, fontSize: 13.5, fontWeight: 700, marginBottom: 14 }}>{title}</div>
    {children}
  </div>
);

/* ---------------------------------- app ----------------------------------- */
const makeGreeting = () => ({
  id: uid("m"), from: "bot", ts: now(),
  text: "👋 Welcome to BolaBet Chat. Tell me what you want to bet on and I'll help you build it.",
  chips: ["What's playing tonight?", "K100 on Arsenal", "Build me a 3-leg acca", "My balance"],
});

export default function BolaBetChat() {
  const [world, setWorld] = useState(makeWorld);
  const [messages, setMessages] = useState(() => [makeGreeting()]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [view, setView] = useState("chat");
  const [railTab, setRailTab] = useState("Account");
  const scrollRef = useRef(null);
  const worldRef = useRef(world);
  worldRef.current = world;

  useEffect(() => { scrollRef.current?.scrollTo({ top: 9e9, behavior: "smooth" }); }, [messages, typing]);

  const send = (raw) => {
    const text = (raw ?? input).trim();
    if (!text) return;
    setInput("");
    setMessages((m) => [...m, { id: uid("m"), from: "user", text, ts: now() }]);
    setTyping(true);
    if (/slip|acca|arsenal|bet|place|K\d/i.test(text)) setRailTab("Slip");
    setTimeout(() => {
      const { world: nw, messages: bot } = engine(worldRef.current, text);
      setWorld(nw);
      setTyping(false);
      bot.forEach((bm, i) => setTimeout(() => setMessages((m) => [...m, bm]), i * 480));
    }, 520 + Math.random() * 320);
  };

  const scenarios = [
    ["Simple bet", "K5000 on Arsenal"],
    ["Accumulator", "Build me a 3-leg acca for K100"],
    ["Odds search", "Chelsea odds"],
    ["Ambiguous team", "K50 on Chiefs"],
    ["Insufficient funds", "K9000 on Liverpool"],
    ["Balance", "What's my balance?"],
    ["Open bets", "Show my open bets"],
    ["Cash out", "Cash out my Arsenal bet"],
  ];
  const reset = () => { setWorld(makeWorld()); setMessages([makeGreeting()]); setView("chat"); };
  const toggleRestrict = () => setWorld((w) => ({ ...structuredClone(w), restricted: !w.restricted }));
  const bumpOdds = () => setWorld((w) => { const n = structuredClone(w); n.oddsOverride["E1-H"] = 1.65; return n; });

  return (
    <div style={{ height: "100vh", background: T.bg, color: T.hi, display: "flex", flexDirection: "column", fontFamily: "'Segoe UI', system-ui, -apple-system, sans-serif", overflow: "hidden" }}>
      <style>{`
        .bb-in{animation:pop .18s ease-out}
        @keyframes pop{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
        .td{width:6px;height:6px;border-radius:99px;background:${T.dim};display:inline-block;animation:td 1s infinite}
        @keyframes td{0%,60%,100%{opacity:.3;transform:translateY(0)}30%{opacity:1;transform:translateY(-3px)}}
        *::-webkit-scrollbar{width:8px;height:8px}*::-webkit-scrollbar-thumb{background:${T.line};border-radius:8px}
        @media (prefers-reduced-motion: reduce){.bb-in,.td{animation:none}}
      `}</style>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 16px", height: 54, borderBottom: `1px solid ${T.line}`, background: T.panel, flexShrink: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 2, fontWeight: 900, fontSize: 17, letterSpacing: -.3 }}>
            <span style={{ color: T.em }}>Bola</span><span style={{ color: T.gold }}>Bet</span>
            <span style={{ color: T.mid, fontWeight: 600, marginLeft: 6, fontSize: 14 }}>Chat</span>
          </div>
          <span style={{ background: T.goldDim, color: T.gold, fontSize: 10, fontWeight: 800, padding: "2px 7px", borderRadius: 999, letterSpacing: .5 }}>DEMO MODE · SIMULATED</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ display: "flex", background: T.panelSoft, borderRadius: 999, padding: 3, border: `1px solid ${T.line}` }}>
            {[["chat", "Chat", MessageSquare], ["dash", "Dashboard", LayoutDashboard]].map(([k, l, Ic]) => (
              <button key={k} onClick={() => setView(k)} style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 13px", borderRadius: 999, border: "none", cursor: "pointer", fontWeight: 700, fontSize: 12.5, background: view === k ? T.em : "transparent", color: view === k ? "#04140A" : T.mid }}><Ic size={14} />{l}</button>
            ))}
          </div>
          <button onClick={reset} title="Reset demo" style={{ display: "flex", alignItems: "center", gap: 5, background: "transparent", border: `1px solid ${T.line}`, color: T.mid, borderRadius: 8, padding: "6px 10px", cursor: "pointer", fontSize: 12, fontWeight: 600 }}><RotateCcw size={13} />Reset</button>
        </div>
      </div>

      {view === "dash" ? (
        <div style={{ flex: 1, display: "flex", minHeight: 0 }}><Dashboard world={world} /></div>
      ) : (
        <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
          <div style={{ width: 210, borderRight: `1px solid ${T.line}`, background: T.panel, padding: 14, overflowY: "auto", flexShrink: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, color: T.gold, fontSize: 11, fontWeight: 800, letterSpacing: .5, marginBottom: 10 }}><Sparkles size={13} />DEMO SCENARIOS</div>
            {scenarios.map(([label, cmd]) => (
              <button key={label} onClick={() => { setView("chat"); send(cmd); }} style={{ width: "100%", textAlign: "left", background: T.panelSoft, border: `1px solid ${T.line}`, borderRadius: 9, padding: "9px 10px", marginBottom: 7, cursor: "pointer" }}>
                <div style={{ color: T.hi, fontSize: 12.5, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "space-between" }}>{label}<ChevronRight size={13} style={{ color: T.dim }} /></div>
                <div style={{ color: T.dim, fontSize: 10.5, marginTop: 2 }}>&quot;{cmd}&quot;</div>
              </button>
            ))}
            <div style={{ color: T.dim, fontSize: 11, fontWeight: 800, letterSpacing: .5, margin: "16px 0 8px" }}>INJECT STATE</div>
            <button onClick={toggleRestrict} style={devBtn(world.restricted, T.danger)}><AlertTriangle size={12} />{world.restricted ? "Lift restriction" : "Restrict player"}</button>
            <button onClick={bumpOdds} style={devBtn(false, T.gold)}><TrendingUp size={12} />Drift Arsenal odds</button>
            <div style={{ marginTop: 14, color: T.dim, fontSize: 10.5, lineHeight: 1.5 }}>Restrict, then place a bet → compliance block. Drift odds, build an Arsenal slip, then place → revalidation prompt.</div>
          </div>

          <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0, background: T.chatBg, backgroundImage: `radial-gradient(circle at 20% 15%, rgba(51,192,110,.04), transparent 40%), radial-gradient(circle at 85% 70%, rgba(231,185,75,.03), transparent 45%)` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "9px 16px", borderBottom: `1px solid ${T.line}`, background: T.panel }}>
              <div style={{ width: 34, height: 34, borderRadius: 999, background: `linear-gradient(135deg,${T.em},${T.gold})`, display: "grid", placeItems: "center", color: "#04140A", fontWeight: 900, fontSize: 15 }}>B</div>
              <div>
                <div style={{ color: T.hi, fontWeight: 700, fontSize: 14 }}>BolaBet Assistant</div>
                <div style={{ color: T.em, fontSize: 11, display: "flex", alignItems: "center", gap: 4 }}><span style={{ width: 6, height: 6, borderRadius: 99, background: T.em, display: "inline-block" }} />online</div>
              </div>
            </div>
            <div ref={scrollRef} style={{ flex: 1, overflowY: "auto", padding: "16px 18px" }}>
              {messages.map((m) => <Bubble key={m.id} m={m} onChip={send} />)}
              {typing && <Typing />}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "11px 16px", borderTop: `1px solid ${T.line}`, background: T.panel }}>
              <button title="Voice note (architecture-ready)" style={{ background: "transparent", border: "none", color: T.dim, cursor: "pointer" }}><Mic size={19} /></button>
              <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()}
                placeholder="Message BolaBet…  e.g. K100 on Arsenal"
                style={{ flex: 1, background: T.panelSoft, border: `1px solid ${T.line}`, borderRadius: 999, padding: "11px 16px", color: T.hi, fontSize: 14, outline: "none" }} />
              <button onClick={() => send()} style={{ background: T.em, border: "none", borderRadius: 999, width: 40, height: 40, display: "grid", placeItems: "center", cursor: "pointer", color: "#04140A" }}><Send size={17} /></button>
            </div>
          </div>

          <Rail world={world} tab={railTab} setTab={setRailTab} />
        </div>
      )}
    </div>
  );
}
const devBtn = (active, c) => ({ width: "100%", display: "flex", alignItems: "center", gap: 6, background: active ? "rgba(229,87,76,.12)" : T.panelSoft, border: `1px solid ${active ? c : T.line}`, color: active ? c : T.mid, borderRadius: 9, padding: "8px 10px", marginBottom: 7, cursor: "pointer", fontSize: 12, fontWeight: 700 });
