"use client";

import { useState, useEffect, useCallback } from "react";

// ─── Types ────────────────────────────────────────────────────────────

interface PacketEntry {
  id: string;
  timestamp: string;
  type: "bot-frontrun" | "user-tx" | "bot-backrun" | "encrypted" | "probe" | "blocked";
  from: string;
  label: string;
  value?: string;
  status: "pending" | "confirmed" | "blocked";
}

interface SimulationState {
  phase: "idle" | "broadcasting" | "bot-detected" | "executing" | "complete";
  leftPackets: PacketEntry[];
  rightPackets: PacketEntry[];
  leftStats: { probes: number; exploits: number; extracted: string };
  rightStats: { probes: number; exploits: number; extracted: string };
  userExpectedPrice: string;
  userActualPriceLeft: string;
  userActualPriceRight: string;
}

const BOT_ADDRESSES = [
  "0xdead...b07a",
  "0xbabe...f33d",
  "0x1337...ac3d",
];

const INITIAL_STATE: SimulationState = {
  phase: "idle",
  leftPackets: [],
  rightPackets: [],
  leftStats: { probes: 0, exploits: 0, extracted: "$0.00" },
  rightStats: { probes: 0, exploits: 0, extracted: "$0.00" },
  userExpectedPrice: "$2,847.32",
  userActualPriceLeft: "",
  userActualPriceRight: "",
};

// ─── Component ────────────────────────────────────────────────────────

export function AttackSimulator() {
  const [sim, setSim] = useState<SimulationState>(INITIAL_STATE);
  const [running, setRunning] = useState(false);

  const now = () => {
    const d = new Date();
    return d.toISOString().slice(11, 23);
  };

  const runSimulation = useCallback(async () => {
    setRunning(true);
    setSim(INITIAL_STATE);

    const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

    // Phase 1: User broadcasts tx
    setSim((s) => ({
      ...s,
      phase: "broadcasting",
      leftPackets: [
        {
          id: "l1",
          timestamp: now(),
          type: "user-tx",
          from: "0xuser...1234",
          label: "SWAP 1.5 MON → USDC | slippage: 0.5%",
          value: "$4,271.00",
          status: "pending",
        },
      ],
      rightPackets: [
        {
          id: "r1",
          timestamp: now(),
          type: "encrypted",
          from: "0xuser...1234",
          label: "ENCRYPTED PAYLOAD | Unlink SDK v0.1.7",
          value: "██████████",
          status: "pending",
        },
      ],
    }));

    await delay(1500);

    // Phase 2: Bot detection (left side)
    setSim((s) => ({
      ...s,
      phase: "bot-detected",
      leftPackets: [
        ...s.leftPackets,
        {
          id: "l2",
          timestamp: now(),
          type: "bot-frontrun",
          from: BOT_ADDRESSES[0],
          label: "FRONT-RUN: BUY 2.3 MON → USDC | gas: 500 gwei",
          value: "$6,534.50",
          status: "pending",
        },
      ],
      rightPackets: [
        ...s.rightPackets,
        {
          id: "r2",
          timestamp: now(),
          type: "probe",
          from: BOT_ADDRESSES[0],
          label: "MEMPOOL SCAN — No exploitable intent found",
          status: "blocked",
        },
      ],
      rightStats: { ...s.rightStats, probes: 1 },
    }));

    await delay(1200);

    // Phase 3: User tx executes
    setSim((s) => ({
      ...s,
      phase: "executing",
      leftPackets: s.leftPackets.map((p) =>
        p.id === "l1" ? { ...p, status: "confirmed" as const } : p
      ),
      rightPackets: s.rightPackets.map((p) =>
        p.id === "r1" ? { ...p, status: "confirmed" as const } : p
      ),
    }));

    await delay(1000);

    // Phase 4: Bot back-run (left side) + more probes (right side)
    setSim((s) => ({
      ...s,
      leftPackets: [
        ...s.leftPackets.map((p) =>
          p.id === "l2" ? { ...p, status: "confirmed" as const } : p
        ),
        {
          id: "l3",
          timestamp: now(),
          type: "bot-backrun",
          from: BOT_ADDRESSES[0],
          label: "BACK-RUN: SELL 2.3 USDC → MON | extracted: $340",
          value: "-$340.00",
          status: "confirmed",
        },
      ],
      rightPackets: [
        ...s.rightPackets,
        {
          id: "r3",
          timestamp: now(),
          type: "probe",
          from: BOT_ADDRESSES[1],
          label: "SIGNATURE ANALYSIS — Encrypted, cannot decode",
          status: "blocked",
        },
        {
          id: "r4",
          timestamp: now(),
          type: "probe",
          from: BOT_ADDRESSES[2],
          label: "TIMING CORRELATION — No match found",
          status: "blocked",
        },
      ],
      rightStats: { probes: 3, exploits: 0, extracted: "$0.00" },
    }));

    await delay(1500);

    // Phase 5: Complete
    setSim((s) => ({
      ...s,
      phase: "complete",
      leftStats: { probes: 1, exploits: 1, extracted: "$340.00" },
      leftPackets: s.leftPackets.map((p) => ({ ...p, status: "confirmed" as const })),
      rightPackets: s.rightPackets.map((p) => ({
        ...p,
        status: p.type === "probe" ? ("blocked" as const) : ("confirmed" as const),
      })),
      userActualPriceLeft: "$2,507.32",
      userActualPriceRight: "$2,847.32",
    }));

    setRunning(false);
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 rounded-full bg-accent-amber animate-pulse" />
          <h2 className="text-lg font-bold tracking-wider">LIVE ATTACK SIMULATOR</h2>
          <span className="text-xs text-text-muted">/ SIDE-BY-SIDE COMPARISON</span>
        </div>
        <button
          onClick={runSimulation}
          disabled={running}
          className="px-6 py-2 text-xs font-bold bg-accent-amber/15 text-accent-amber border border-accent-amber/40 rounded hover:bg-accent-amber/25 disabled:opacity-50 transition-all tracking-wide"
        >
          {running ? "SIMULATION RUNNING..." : "LAUNCH SIMULATION"}
        </button>
      </div>

      {/* Side by side panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* LEFT — Unprotected */}
        <SimPanel
          title="UNPROTECTED"
          subtitle="Standard Mempool Broadcast"
          variant="danger"
          packets={sim.leftPackets}
          stats={sim.leftStats}
          phase={sim.phase}
          expectedPrice={sim.userExpectedPrice}
          actualPrice={sim.userActualPriceLeft}
        />

        {/* RIGHT — Protected */}
        <SimPanel
          title="PROTECTED (CHAINSENTINEL)"
          subtitle="Unlink Encrypted Routing"
          variant="safe"
          packets={sim.rightPackets}
          stats={sim.rightStats}
          phase={sim.phase}
          expectedPrice={sim.userExpectedPrice}
          actualPrice={sim.userActualPriceRight}
        />
      </div>

      {/* Final verdict */}
      {sim.phase === "complete" && (
        <div className="bg-bg-card border border-accent-green/30 rounded-lg p-6 glow-green">
          <div className="text-center">
            <div className="text-xs text-text-muted tracking-widest mb-2">
              SIMULATION VERDICT
            </div>
            <div className="text-xl font-bold text-accent-green mb-2">
              CHAINSENTINEL PROTECTION: $340.00 VALUE SAVED
            </div>
            <p className="text-sm text-text-secondary max-w-2xl mx-auto">
              The unprotected transaction was sandwich attacked, losing $340 to MEV bots.
              The protected transaction executed at fair market price with zero information
              leakage. 3 MEV probes attempted, 0 successful.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Sub-Components ───────────────────────────────────────────────────

function SimPanel({
  title,
  subtitle,
  variant,
  packets,
  stats,
  phase,
  expectedPrice,
  actualPrice,
}: {
  title: string;
  subtitle: string;
  variant: "danger" | "safe";
  packets: PacketEntry[];
  stats: { probes: number; exploits: number; extracted: string };
  phase: SimulationState["phase"];
  expectedPrice: string;
  actualPrice: string;
}) {
  const isDanger = variant === "danger";
  const borderColor = isDanger ? "border-accent-red/30" : "border-accent-green/30";
  const glowClass = isDanger ? "glow-red" : "glow-green";
  const headerBg = isDanger ? "bg-accent-red/10" : "bg-accent-green/10";
  const accentColor = isDanger ? "text-accent-red" : "text-accent-green";

  return (
    <div className={`bg-bg-card border ${borderColor} rounded-lg overflow-hidden ${phase === "complete" ? glowClass : ""}`}>
      {/* Panel header */}
      <div className={`${headerBg} px-4 py-3 border-b ${borderColor}`}>
        <div className="flex items-center justify-between">
          <div>
            <h3 className={`text-sm font-bold tracking-wider ${accentColor}`}>
              {title}
            </h3>
            <p className="text-[10px] text-text-muted">{subtitle}</p>
          </div>
          <div className={`w-2.5 h-2.5 rounded-full ${isDanger ? "bg-accent-red" : "bg-accent-green"} ${phase !== "idle" ? "animate-pulse" : ""}`} />
        </div>
      </div>

      {/* Packet capture area */}
      <div className="p-3 min-h-[280px]">
        <div className="text-[9px] text-text-muted tracking-widest mb-2 flex gap-4 border-b border-border-default pb-1">
          <span className="w-20">TIME</span>
          <span className="w-12">TYPE</span>
          <span className="flex-1">DETAILS</span>
          <span className="w-16 text-right">STATUS</span>
        </div>

        <div className="space-y-1">
          {packets.map((p, i) => (
            <PacketRow key={p.id} packet={p} index={i} />
          ))}

          {phase === "idle" && (
            <div className="text-center py-12 text-xs text-text-muted">
              Awaiting simulation launch...
              <div className="cursor-blink mt-1 text-accent-blue">_</div>
            </div>
          )}

          {phase !== "idle" && phase !== "complete" && (
            <div className="flex items-center gap-2 mt-2 text-[10px] text-text-muted animate-pulse">
              <span className="w-1.5 h-1.5 rounded-full bg-accent-blue" />
              Monitoring...
            </div>
          )}
        </div>
      </div>

      {/* Stats footer */}
      <div className={`border-t ${borderColor} px-4 py-3 flex gap-6 text-xs`}>
        <div>
          <span className="text-text-muted">Probes: </span>
          <span className="text-text-primary font-bold">{stats.probes}</span>
        </div>
        <div>
          <span className="text-text-muted">Exploits: </span>
          <span className={`font-bold ${stats.exploits > 0 ? "text-accent-red" : "text-accent-green"}`}>
            {stats.exploits}
          </span>
        </div>
        <div>
          <span className="text-text-muted">Extracted: </span>
          <span className={`font-bold ${stats.extracted !== "$0.00" ? "text-accent-red" : "text-accent-green"}`}>
            {stats.extracted}
          </span>
        </div>
        {actualPrice && (
          <div className="ml-auto">
            <span className="text-text-muted">Exec Price: </span>
            <span className={`font-bold ${actualPrice !== expectedPrice ? "text-accent-red" : "text-accent-green"}`}>
              {actualPrice}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function PacketRow({ packet, index }: { packet: PacketEntry; index: number }) {
  const typeColors: Record<PacketEntry["type"], string> = {
    "bot-frontrun": "text-accent-red bg-accent-red/10",
    "user-tx": "text-accent-blue bg-accent-blue/10",
    "bot-backrun": "text-accent-red bg-accent-red/10",
    encrypted: "text-accent-green bg-accent-green/10",
    probe: "text-accent-amber bg-accent-amber/10",
    blocked: "text-text-muted bg-bg-primary",
  };

  const typeLabels: Record<PacketEntry["type"], string> = {
    "bot-frontrun": "BOT",
    "user-tx": "USER",
    "bot-backrun": "BOT",
    encrypted: "ENC",
    probe: "SCAN",
    blocked: "BLKD",
  };

  const statusColors: Record<PacketEntry["status"], string> = {
    pending: "text-accent-amber",
    confirmed: "text-accent-green",
    blocked: "text-accent-red",
  };

  return (
    <div
      className="flex items-center gap-4 text-[11px] py-1.5 px-1 rounded hover:bg-bg-card-hover transition-colors"
      style={{ animationDelay: `${index * 0.1}s` }}
    >
      <span className="w-20 text-text-muted font-mono">{packet.timestamp}</span>
      <span className={`w-12 px-1.5 py-0.5 rounded text-[9px] font-bold text-center ${typeColors[packet.type]}`}>
        {typeLabels[packet.type]}
      </span>
      <span className="flex-1 text-text-secondary truncate">
        <span className="text-text-muted">{packet.from}</span>{" "}
        {packet.label}
      </span>
      <span className={`w-16 text-right text-[10px] font-bold ${statusColors[packet.status]}`}>
        {packet.status.toUpperCase()}
      </span>
    </div>
  );
}
