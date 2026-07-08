import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "./utils/cn";

/* ---------------- API ---------------- */

// The official panel serves /api/players etc. from its own origin.
// We hit the same backend directly. (Requires CORS "*" on the server;
// if not, the UI falls back to an empty state.)
const API_BASE = "https://roblox-panel-mdlz.onrender.com";
const POLL_INTERVAL = 1000;
const ONLINE_THRESHOLD_MS = 15000;

type RawPlayer = {
  user_id: string | number;
  username?: string;
  display_name?: string;
  executor?: string;
  game_name?: string;
  avatar_url?: string;
  brainrots?: { title?: string; cash?: string }[];
  lastHeartbeat?: number;
  online?: boolean;
  [k: string]: unknown;
};

type Player = RawPlayer & { online: boolean };

type CommandState = { fps_limit: boolean; lag_n: boolean; lag_c: boolean };

async function fetchPlayers(): Promise<RawPlayer[]> {
  try {
    const res = await fetch(API_BASE + "/api/players");
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.players) ? data.players : [];
  } catch {
    return [];
  }
}

async function fetchCommandState(userId: string | number): Promise<CommandState | null> {
  try {
    const res = await fetch(
      API_BASE + "/api/command_state?user_id=" + encodeURIComponent(String(userId))
    );
    if (!res.ok) return null;
    const data = await res.json();
    return {
      fps_limit: !!data?.fps_limit,
      lag_n: !!data?.lag_n,
      lag_c: !!data?.lag_c,
    };
  } catch {
    return null;
  }
}

async function sendCommand(
  userId: string | number,
  payload: Record<string, unknown>
): Promise<boolean> {
  try {
    const res = await fetch(API_BASE + "/api/command", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: userId, ...payload }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function fetchLoaderText(): Promise<string> {
  return `loadstring(game:HttpGet("${API_BASE}/loader.lua"))()`;
}

/* ---------------- Icons ---------------- */

const StarIcon = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M12 2l2.39 6.96L21.5 9.5l-5.5 4.27L18 21l-6-4-6 4 2-7.23L2.5 9.5l7.11-.54L12 2z" />
  </svg>
);
const LoaderIcon = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M4 4h10l4 4v12H4z" />
    <path d="M14 4v4h4" />
    <path d="M8 13h8M8 17h6" />
  </svg>
);
const ClockIcon = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);
const DiamondIcon = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M12 2l10 10-10 10L2 12z" />
  </svg>
);
const GearIcon = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06A1.65 1.65 0 009 4.6a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z" />
  </svg>
);
const KickIcon = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <circle cx="12" cy="12" r="10" opacity="0.25" />
    <path d="M8 8l8 8M16 8l-8 8" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
  </svg>
);
const CrashIcon = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" />
  </svg>
);
const CopyIcon = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect x="9" y="9" width="13" height="13" rx="2" />
    <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
  </svg>
);
const CloseIcon = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

/* ---------------- Toggle ---------------- */

function Toggle({
  on,
  onChange,
  disabled,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={cn(
        "relative inline-flex h-[18px] w-[34px] shrink-0 items-center rounded-full transition-colors duration-200",
        disabled ? "cursor-not-allowed opacity-50" : "",
        on ? "bg-violet-500/80" : "bg-zinc-700/60"
      )}
    >
      <span
        className={cn(
          "inline-block h-[12px] w-[12px] transform rounded-full bg-zinc-200 shadow transition-transform duration-200",
          on ? "translate-x-[18px]" : "translate-x-[3px]"
        )}
      />
    </button>
  );
}

/* ---------------- Player Card ---------------- */

function PlayerCard({
  player,
  selected,
  onSelect,
}: {
  player: Player;
  selected: boolean;
  onSelect: () => void;
}) {
  const avatar = player.avatar_url || "";
  const initial = (player.username || "?")[0].toUpperCase();
  const gameTag = player.game_name ? player.game_name.substring(0, 14) : "?";
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "group relative flex w-full items-center gap-3 rounded-xl border bg-[#14151d] p-3 text-left transition-all",
        selected
          ? "border-violet-500/60 ring-1 ring-violet-500/30"
          : "border-[#22232c] hover:border-[#2c2d38]",
        !player.online && "opacity-60"
      )}
    >
      <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full bg-[#1c1d26] ring-1 ring-[#26272f]">
        {avatar ? (
          <img
            src={avatar}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover"
            onError={(e) => ((e.currentTarget.style.display = "none"))}
          />
        ) : null}
        <div
          className={cn(
            "absolute inset-0 flex items-center justify-center text-sm font-semibold text-zinc-400",
            avatar ? "hidden" : ""
          )}
        >
          {initial}
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-zinc-100" title={player.username}>
          {player.username || "Unknown"}
        </div>
        <div className="mt-1 flex items-center gap-1.5">
          <span className="truncate rounded bg-[#1c1d26] px-1.5 py-0.5 text-[10px] text-zinc-400">
            {player.executor || "?"}
          </span>
          <span className="truncate rounded bg-[#1c1d26] px-1.5 py-0.5 text-[10px] text-zinc-400" title={player.game_name}>
            {gameTag}
          </span>
        </div>
      </div>
      <span
        className={cn(
          "h-2 w-2 shrink-0 rounded-full",
          player.online
            ? "bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]"
            : "bg-zinc-600"
        )}
      />
    </button>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
      <span className="text-violet-400">▸</span>
      {children}
    </div>
  );
}

/* ---------------- App ---------------- */

export default function App() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | number | null>(null);
  const [search, setSearch] = useState("");
  const [uptime, setUptime] = useState(0);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());

  const [cmdState, setCmdState] = useState<CommandState>({
    fps_limit: false,
    lag_n: false,
    lag_c: false,
  });

  const [loaderOpen, setLoaderOpen] = useState(false);
  const [loaderText, setLoaderText] = useState("");
  const [toast, setToast] = useState<{ msg: string; icon: string } | null>(null);

  const toastTimer = useRef<number | null>(null);
  const autoSelectedRef = useRef(false);
  const selectedRef = useRef<string | number | null>(null);
  selectedRef.current = selectedUserId;

  const showToast = useCallback((msg: string, icon = "✓") => {
    setToast({ msg, icon });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2700);
  }, []);

  // uptime
  useEffect(() => {
    const t = window.setInterval(() => setUptime((u) => u + 1), 1000);
    return () => window.clearInterval(t);
  }, []);

  // poll players
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      const raw = await fetchPlayers();
      if (!alive) return;
      const now = Date.now();
      const next: Player[] = raw.map((p) => ({
        ...p,
        online: (now - (p.lastHeartbeat || 0)) < ONLINE_THRESHOLD_MS,
      }));
      setPlayers(next);
      setLastUpdate(new Date());

      // auto-select first online after first poll
      if (!autoSelectedRef.current && !selectedRef.current) {
        const first = next.find((p) => p.online);
        if (first) {
          autoSelectedRef.current = true;
          selectPlayer(first.user_id);
        }
      }
      // drop selection if player gone
      if (selectedRef.current && !next.some((p) => p.user_id === selectedRef.current)) {
        setSelectedUserId(null);
      }
    };
    poll();
    const id = window.setInterval(poll, POLL_INTERVAL);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectPlayer = useCallback(async (userId: string | number) => {
    setSelectedUserId(userId);
    const st = await fetchCommandState(userId);
    if (st && selectedRef.current === userId) {
      setCmdState(st);
    }
  }, []);

  const selected = useMemo(
    () => players.find((p) => p.user_id === selectedUserId) ?? null,
    [players, selectedUserId]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return players;
    return players.filter((p) => {
      const mu = (p.username || "").toLowerCase().includes(q);
      const md = (p.display_name || "").toLowerCase().includes(q);
      const mb = (p.brainrots || []).some((b) =>
        (b.title || "").toLowerCase().includes(q)
      );
      return mu || md || mb;
    });
  }, [players, search]);

  const sorted = useMemo(() => {
    const online = filtered.filter((p) => p.online);
    const offline = filtered.filter((p) => !p.online);
    return [...online, ...offline];
  }, [filtered]);

  const onlineCount = filtered.filter((p) => p.online).length;

  const updated = lastUpdate.toLocaleTimeString();

  const onToggle = async (
    key: keyof CommandState,
    next: boolean
  ) => {
    if (!selected || !selected.online) return;
    const prev = cmdState[key];
    setCmdState((s) => ({ ...s, [key]: next }));
    const ok = await sendCommand(selected.user_id, { [key]: next });
    if (ok) showToast(`${key} → ${next ? "ON" : "OFF"}`, "✓");
    else {
      setCmdState((s) => ({ ...s, [key]: prev }));
      showToast("command failed", "✗");
    }
  };

  const onKick = async () => {
    if (!selected || !selected.online) return;
    if (!window.confirm(`Kick ${selected.username || "player"}?`)) return;
    const ok = await sendCommand(selected.user_id, { kick: true });
    if (ok) showToast(`kicked ${selected.username}`, "⛔");
    else showToast("kick failed", "✗");
  };

  const onCrash = async () => {
    if (!selected || !selected.online) return;
    if (!window.confirm(`Crash ${selected.username || "player"}?`)) return;
    const ok = await sendCommand(selected.user_id, { crash: true });
    if (ok) showToast(`crash sent to ${selected.username}`, "💥");
    else showToast("crash failed", "✗");
  };

  const openLoader = async () => {
    if (!loaderText) setLoaderText(await fetchLoaderText());
    setLoaderOpen(true);
  };

  const copyLoader = async () => {
    try {
      await navigator.clipboard.writeText(loaderText);
    } catch {
      // ignore
    }
    showToast("Loader copied!", "⎘");
    setLoaderOpen(false);
  };

  const selOnline = !!selected?.online;

  return (
    <div className="min-h-screen bg-[#0a0b0f] px-6 py-6 font-sans text-zinc-200 antialiased">
      <div className="mx-auto max-w-[1400px] space-y-5">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1c1d26] bg-[#101118] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <StarIcon className="h-5 w-5 text-violet-400" />
            <span className="text-lg font-semibold tracking-wide text-white">XENO</span>
            <span className="rounded-md border border-[#2a2b38] bg-[#181922] px-2 py-0.5 text-[11px] font-medium text-zinc-400">
              v3 · grey
            </span>
          </div>
          <div className="flex items-center gap-5 text-sm">
            <button
              type="button"
              onClick={openLoader}
              className="flex items-center gap-2 rounded-lg border border-[#26272f] bg-[#16171f] px-3 py-1.5 text-zinc-200 transition-colors hover:bg-[#1b1c25]"
            >
              <LoaderIcon className="h-4 w-4 text-zinc-400" />
              Loader
            </button>
            <div className="flex items-center gap-2 text-zinc-300">
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  onlineCount > 0
                    ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]"
                    : "bg-emerald-500/70"
                )}
              />
              <span className="font-semibold text-white">{onlineCount}</span>
              <span className="text-zinc-500">online</span>
            </div>
            <div className="flex items-center gap-1.5 text-zinc-400">
              <ClockIcon className="h-4 w-4" />
              <span className="font-semibold text-zinc-200">{uptime}s</span>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_380px]">
          {/* Players panel */}
          <section className="rounded-2xl border border-[#1c1d26] bg-[#101118] p-5">
            <div className="flex items-center justify-between border-b border-[#1c1d26] pb-3">
              <div className="flex items-center gap-2">
                <DiamondIcon className="h-3.5 w-3.5 text-violet-400" />
                <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-zinc-100">Players</h2>
                <span className="rounded-full bg-[#1c1d26] px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                  {players.length}
                </span>
              </div>
              <span className="text-[11px] text-zinc-500">updated {updated}</span>
            </div>

            <div className="pt-4">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="filter by name, display, brainrot..."
                className="w-full rounded-lg border border-[#1f2029] bg-[#0c0d12] px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600 focus:border-violet-500/50 focus:outline-none focus:ring-1 focus:ring-violet-500/30"
              />

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {sorted.map((p) => (
                  <PlayerCard
                    key={String(p.user_id)}
                    player={p}
                    selected={p.user_id === selectedUserId}
                    onSelect={() => selectPlayer(p.user_id)}
                  />
                ))}
                {sorted.length === 0 && (
                  <div className="col-span-full flex flex-col items-center justify-center gap-2 py-14 text-center text-zinc-600">
                    <div className="text-3xl text-zinc-700">◈</div>
                    <div className="text-sm text-zinc-500">
                      {players.length === 0 ? "waiting for clients" : "no players match"}
                    </div>
                    <div className="text-[11px] text-zinc-600">
                      {players.length === 0
                        ? "execute loader to see players"
                        : "try different keyword"}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Control panel */}
          <aside className="rounded-2xl border border-[#1c1d26] bg-[#101118] p-5">
            <div className="flex items-center gap-2 border-b border-[#1c1d26] pb-3">
              <GearIcon className="h-4 w-4 text-zinc-300" />
              <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-zinc-100">Control</h2>
              <span className="text-zinc-600">—</span>
            </div>
            <div className="mt-1 truncate text-[12px]">
              {selected ? (
                <>
                  <span className="text-zinc-300">{selected.username}</span>
                  <span className="ml-2 text-[11px]">
                    {selOnline ? (
                      <span className="text-emerald-300">
                        ● online · {selected.executor || "unknown"}
                      </span>
                    ) : (
                      <span className="text-zinc-500">○ offline</span>
                    )}
                  </span>
                </>
              ) : (
                <span className="text-zinc-500">no player selected</span>
              )}
            </div>

            <div className="mt-5 space-y-5">
              <div className="space-y-2">
                <SectionLabel>Performance</SectionLabel>
                <div className="flex items-center justify-between rounded-lg bg-[#0c0d12] px-3 py-2">
                  <span className="text-[13px] text-zinc-300">FPS Limit</span>
                  <div className="flex items-center gap-2">
                    <Toggle
                      on={cmdState.fps_limit}
                      onChange={(v) => onToggle("fps_limit", v)}
                      disabled={!selOnline}
                    />
                    <span className="w-7 text-right text-[10px] font-semibold text-zinc-500">
                      {cmdState.fps_limit ? "ON" : "OFF"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <SectionLabel>Lag Engine</SectionLabel>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center justify-between rounded-lg bg-[#0c0d12] px-3 py-2">
                    <span className="text-[12px] text-zinc-300">Lag (N)</span>
                    <div className="flex items-center gap-1.5">
                      <Toggle
                        on={cmdState.lag_n}
                        onChange={(v) => onToggle("lag_n", v)}
                        disabled={!selOnline}
                      />
                      <span className="text-[10px] font-semibold text-zinc-500">
                        {cmdState.lag_n ? "ON" : "OFF"}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-[#0c0d12] px-3 py-2">
                    <span className="text-[12px] text-zinc-300">Lag (C)</span>
                    <div className="flex items-center gap-1.5">
                      <Toggle
                        on={cmdState.lag_c}
                        onChange={(v) => onToggle("lag_c", v)}
                        disabled={!selOnline}
                      />
                      <span className="text-[10px] font-semibold text-zinc-500">
                        {cmdState.lag_c ? "ON" : "OFF"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <SectionLabel>Actions</SectionLabel>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!selOnline}
                    onClick={onKick}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-[13px] font-medium transition-colors",
                      selOnline
                        ? "border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                        : "cursor-not-allowed border-rose-500/20 bg-rose-500/5 text-rose-400/60"
                    )}
                  >
                    <KickIcon className="h-3.5 w-3.5" />
                    Kick
                  </button>
                  <button
                    type="button"
                    disabled={!selOnline}
                    onClick={onCrash}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-[13px] font-medium transition-colors",
                      selOnline
                        ? "border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                        : "cursor-not-allowed border-rose-500/20 bg-rose-500/5 text-rose-400/60"
                    )}
                  >
                    <CrashIcon className="h-3.5 w-3.5" />
                    Crash
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                    <span className="h-2 w-2 rounded-full bg-pink-400" />
                    Brainrots
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    {selected?.brainrots?.length ?? 0} items
                  </span>
                </div>
                {selected && (selected.brainrots?.length ?? 0) > 0 ? (
                  <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                    {(selected.brainrots || []).map((b, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between rounded-md bg-[#0c0d12] px-2.5 py-1.5 text-[12px]"
                      >
                        <span className="truncate text-zinc-200">{b.title || "Unknown"}</span>
                        <span className="ml-2 shrink-0 text-zinc-500">{b.cash || "?"}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-[#1f2029] bg-[#0c0d12]/60 py-6 text-center text-[12px] italic text-zinc-600">
                    no brainrots found
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Loader modal */}
      {loaderOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLoaderOpen(false);
          }}
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#26272f] bg-[#101118] p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <LoaderIcon className="h-4 w-4 text-violet-400" />
                <span className="text-sm font-semibold text-zinc-100">Loader</span>
              </div>
              <button
                onClick={() => setLoaderOpen(false)}
                className="rounded-md p-1 text-zinc-500 hover:bg-[#1c1d26] hover:text-zinc-200"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-3 text-[12px] text-zinc-500">
              Paste this in your executor to connect to the panel:
            </p>
            <pre
              onClick={copyLoader}
              className="cursor-pointer overflow-x-auto rounded-lg border border-[#1f2029] bg-[#0c0d12] p-3 text-[12px] text-emerald-300 transition-colors hover:border-violet-500/40"
            >
              {loaderText}
            </pre>
            <div className="mt-3 flex justify-end">
              <button
                onClick={copyLoader}
                className="flex items-center gap-2 rounded-lg border border-[#26272f] bg-[#16171f] px-3 py-1.5 text-[12px] text-zinc-200 hover:bg-[#1b1c25]"
              >
                <CopyIcon className="h-3.5 w-3.5" />
                Copy
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2">
          <div className="flex items-center rounded-lg border border-[#26272f] bg-[#16171f] px-4 py-2 text-[12px] text-zinc-200 shadow-lg">
            <span className="mr-2">{toast.icon}</span>
            {toast.msg}
          </div>
        </div>
      )}
    </div>
  );
}
