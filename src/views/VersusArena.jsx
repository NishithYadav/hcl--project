import React, { useMemo } from 'react'
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'
import { ArrowLeftRight, Swords, Trophy } from 'lucide-react'
import PlayerAvatar from '../components/PlayerAvatar'
import { fmtDec, fmtInt, getTeamColor } from '../utils/format'

export default function VersusArena({
  players,
  seasonRows,
  matchups,
  playerAName,
  setPlayerAName,
  playerBName,
  setPlayerBName,
  onSelectPlayer,
}) {
  const playerMap = useMemo(() => {
    const m = new Map()
    players.forEach((p) => m.set(p.name, p))
    return m
  }, [players])

  const sortedNames = useMemo(
    () => [...players].sort((a, b) => b.impact - a.impact).map((p) => p.name),
    [players]
  )

  const pA = playerMap.get(playerAName) || players[0]
  const pB = playerMap.get(playerBName) || players[1]

  const colorA = '#14F1C6'
  const colorB = '#F59E0B'

  const radarData = useMemo(() => {
    if (!pA || !pB) return []
    const norm = (val, max) => Math.min(100, Math.round(((val || 0) / max) * 100))
    return [
      { metric: 'Runs', A: norm(pA.bat.runs, 9336), B: norm(pB.bat.runs, 9336) },
      { metric: 'Avg', A: norm(pA.bat.avg, 45), B: norm(pB.bat.avg, 45) },
      { metric: 'Strike Rate', A: norm(pA.bat.sr, 165), B: norm(pB.bat.sr, 165) },
      { metric: 'Sixes', A: norm(pA.bat.sixes, 360), B: norm(pB.bat.sixes, 360) },
      { metric: 'Wickets', A: norm(pA.bowl.wkts, 233), B: norm(pB.bowl.wkts, 233) },
      { metric: 'Impact', A: Math.round(pA.impact), B: Math.round(pB.impact) },
    ]
  }, [pA, pB])

  const seasonDuel = useMemo(() => {
    if (!pA || !pB) return []
    const years = new Set()
    const mapA = new Map()
    const mapB = new Map()
    seasonRows.forEach((r) => {
      if (r.p === pA.name) {
        years.add(r.y)
        mapA.set(r.y, r.r)
      }
      if (r.p === pB.name) {
        years.add(r.y)
        mapB.set(r.y, r.r)
      }
    })
    return Array.from(years)
      .sort((a, b) => a - b)
      .map((y) => ({
        year: y,
        A: mapA.get(y) ?? null,
        B: mapB.get(y) ?? null,
      }))
  }, [pA, pB, seasonRows])

  const tapeMetrics = useMemo(() => {
    if (!pA || !pB) return []
    return [
      { label: 'Career Runs', a: pA.bat.runs, b: pB.bat.runs, fmt: (v) => fmtInt(v) },
      { label: 'Batting Avg', a: pA.bat.avg || 0, b: pB.bat.avg || 0, fmt: (v) => fmtDec(v) },
      { label: 'Strike Rate', a: pA.bat.sr || 0, b: pB.bat.sr || 0, fmt: (v) => fmtDec(v) },
      { label: 'Boundary Sixes', a: pA.bat.sixes, b: pB.bat.sixes, fmt: (v) => fmtInt(v) },
      { label: '50s / 100s Total', a: pA.bat.fifties + pA.bat.hundreds, b: pB.bat.fifties + pB.bat.hundreds, fmt: (v) => fmtInt(v) },
      { label: 'Career Wickets', a: pA.bowl.wkts, b: pB.bowl.wkts, fmt: (v) => fmtInt(v) },
      { label: 'POTM Awards', a: pA.pom, b: pB.pom, fmt: (v) => fmtInt(v) },
      { label: 'CreaseIQ Impact', a: pA.impact, b: pB.impact, fmt: (v) => fmtDec(v, 1) },
    ]
  }, [pA, pB])

  const directMatchup = useMemo(() => {
    if (!pA || !pB) return null
    const ab = matchups.find((m) => m[0] === pA.name && m[1] === pB.name)
    const ba = matchups.find((m) => m[0] === pB.name && m[1] === pA.name)
    if (!ab && !ba) return null
    return { ab, ba }
  }, [matchups, pA, pB])

  const swap = () => {
    setPlayerAName(playerBName)
    setPlayerBName(playerAName)
  }

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-amber-400 font-semibold mb-1">
            <Swords className="w-3.5 h-3.5" /> Head-to-Head Scouting
          </div>
          <h1 className="font-display text-4xl font-extrabold text-white tracking-wide">
            VERSUS <span className="text-[#14F1C6]">ARENA</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Side-by-side radar profile, mirrored Tale of the Tape, and career trajectory duel.
          </p>
        </div>

        {/* Preset Rivalries */}
        <div className="flex flex-wrap gap-1.5">
          {[
            ['V Kohli', 'RG Sharma'],
            ['MS Dhoni', 'AB de Villiers'],
            ['JJ Bumrah', 'YS Chahal'],
            ['DA Warner', 'S Dhawan'],
          ].map(([a, b]) => (
            <button
              key={`${a}-${b}`}
              onClick={() => {
                setPlayerAName(a)
                setPlayerBName(b)
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 transition-colors"
            >
              {a} vs {b}
            </button>
          ))}
        </div>
      </div>

      {/* Selector Banner */}
      <section className="glass-card rounded-2xl p-5 grid grid-cols-1 md:grid-cols-11 gap-4 items-center">
        {/* Player A */}
        <div className="md:col-span-5 flex items-center gap-3.5">
          <button onClick={() => onSelectPlayer(pA)} className="shrink-0">
            <PlayerAvatar
              name={pA.name}
              fullName={pA.fullName}
              img={pA.img}
              teamCode={pA.teamCode}
              size="xl"
              ring
            />
          </button>
          <div className="flex-1 min-w-0">
            <div className="text-[10px] uppercase tracking-[0.2em] text-[#14F1C6] font-semibold mb-1">
              Corner A • {pA.role}
            </div>
            <select
              value={playerAName}
              onChange={(e) => setPlayerAName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950/80 border border-[#14F1C6]/40 text-sm font-semibold text-white focus:outline-none"
            >
              {sortedNames.map((n) => (
                <option key={n} value={n}>
                  {n} — {playerMap.get(n)?.fullName}
                </option>
              ))}
            </select>
            <div className="text-xs text-slate-400 mt-1.5 flex items-center gap-2">
              <span style={{ color: getTeamColor(pA.teamCode) }} className="font-semibold">
                {pA.teamCode}
              </span>
              <span>•</span>
              <span>{pA.matches} matches</span>
              <span>•</span>
              <span className="text-amber-400 flex items-center gap-1">
                <Trophy className="w-3 h-3" /> {pA.pom}
              </span>
            </div>
          </div>
        </div>

        {/* Swap Button */}
        <div className="md:col-span-1 flex justify-center">
          <button
            onClick={swap}
            className="w-10 h-10 rounded-full bg-slate-900 border border-slate-700 hover:border-[#14F1C6] text-slate-300 hover:text-[#14F1C6] flex items-center justify-center transition-colors"
            title="Swap players"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>
        </div>

        {/* Player B */}
        <div className="md:col-span-5 flex items-center gap-3.5 md:flex-row-reverse md:text-right">
          <button onClick={() => onSelectPlayer(pB)} className="shrink-0">
            <PlayerAvatar
              name={pB.name}
              fullName={pB.fullName}
              img={pB.img}
              teamCode={pB.teamCode}
              size="xl"
              ring
            />
          </button>
          <div className="flex-1 min-w-0">
            <div className="text-[10px] uppercase tracking-[0.2em] text-amber-400 font-semibold mb-1">
              Corner B • {pB.role}
            </div>
            <select
              value={playerBName}
              onChange={(e) => setPlayerBName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950/80 border border-amber-400/40 text-sm font-semibold text-white focus:outline-none"
            >
              {sortedNames.map((n) => (
                <option key={n} value={n}>
                  {n} — {playerMap.get(n)?.fullName}
                </option>
              ))}
            </select>
            <div className="text-xs text-slate-400 mt-1.5 flex items-center md:justify-end gap-2">
              <span style={{ color: getTeamColor(pB.teamCode) }} className="font-semibold">
                {pB.teamCode}
              </span>
              <span>•</span>
              <span>{pB.matches} matches</span>
              <span>•</span>
              <span className="text-amber-400 flex items-center gap-1">
                <Trophy className="w-3 h-3" /> {pB.pom}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Optional Direct Ball-by-Ball Matchup Callout */}
      {directMatchup && (
        <div className="rounded-xl p-3.5 bg-gradient-to-r from-[#14F1C6]/10 via-slate-900/90 to-amber-500/10 border border-slate-700/70 flex flex-wrap items-center justify-center gap-6 text-xs">
          <span className="text-[10px] uppercase tracking-[0.2em] text-slate-400 font-semibold">
            Direct IPL Encounters
          </span>
          {directMatchup.ab && (
            <span className="font-mono text-slate-200">
              <strong className="text-[#14F1C6]">{pA.name}</strong> vs{' '}
              <strong className="text-amber-400">{pB.name}</strong>:{' '}
              {directMatchup.ab[2]} runs ({directMatchup.ab[3]} balls),{' '}
              <span className="text-rose-400">{directMatchup.ab[4]} outs</span>
            </span>
          )}
          {directMatchup.ba && (
            <span className="font-mono text-slate-200">
              <strong className="text-amber-400">{pB.name}</strong> vs{' '}
              <strong className="text-[#14F1C6]">{pA.name}</strong>:{' '}
              {directMatchup.ba[2]} runs ({directMatchup.ba[3]} balls),{' '}
              <span className="text-rose-400">{directMatchup.ba[4]} outs</span>
            </span>
          )}
        </div>
      )}

      {/* Radar + Tale of the Tape */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 glass-card rounded-2xl p-5">
          <h2 className="font-display text-2xl font-bold text-white tracking-wide mb-1">
            NORMALIZED SKILL RADAR
          </h2>
          <p className="text-xs text-slate-400 mb-2">
            Scaled 0–100 against all-time IPL ceilings
          </p>
          <div className="h-[310px]">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} outerRadius="72%">
                <PolarGrid stroke="rgba(148,163,184,0.18)" />
                <PolarAngleAxis dataKey="metric" tick={{ fill: '#CBD5E1', fontSize: 11 }} />
                <Radar
                  name={pA.name}
                  dataKey="A"
                  stroke={colorA}
                  fill={colorA}
                  fillOpacity={0.22}
                  strokeWidth={2}
                />
                <Radar
                  name={pB.name}
                  dataKey="B"
                  stroke={colorB}
                  fill={colorB}
                  fillOpacity={0.22}
                  strokeWidth={2}
                />
                <Tooltip
                  contentStyle={{
                    background: '#0C1220',
                    border: '1px solid rgba(148,163,184,0.22)',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-center gap-6 text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-[#14F1C6]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#14F1C6]" /> {pA.fullName}
            </span>
            <span className="flex items-center gap-1.5 font-semibold text-amber-400">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> {pB.fullName}
            </span>
          </div>
        </div>

        {/* Tale of the Tape Mirrored Divergence */}
        <div className="lg:col-span-7 glass-card rounded-2xl p-5">
          <h2 className="font-display text-2xl font-bold text-white tracking-wide mb-1">
            TALE OF THE TAPE
          </h2>
          <p className="text-xs text-slate-400 mb-4">
            Head-to-head career metric dominance bars
          </p>
          <div className="space-y-3.5">
            {tapeMetrics.map((m) => {
              const total = Math.max(0.001, m.a + m.b)
              const aPct = Math.round((m.a / total) * 100)
              const bPct = 100 - aPct
              const aWin = m.a > m.b
              const bWin = m.b > m.a
              return (
                <div key={m.label}>
                  <div className="grid grid-cols-3 items-baseline text-xs mb-1">
                    <span
                      className={`font-display text-xl font-bold tabular-nums ${
                        aWin ? 'text-[#14F1C6]' : 'text-slate-400'
                      }`}
                    >
                      {m.fmt(m.a)}
                    </span>
                    <span className="text-center text-[10px] uppercase tracking-widest text-slate-400 font-semibold">
                      {m.label}
                    </span>
                    <span
                      className={`text-right font-display text-xl font-bold tabular-nums ${
                        bWin ? 'text-amber-400' : 'text-slate-400'
                      }`}
                    >
                      {m.fmt(m.b)}
                    </span>
                  </div>
                  <div className="flex h-2 rounded-full overflow-hidden bg-slate-800/80 gap-0.5">
                    <div
                      className="h-full rounded-l-full transition-all duration-500"
                      style={{
                        width: `${aPct}%`,
                        background: aWin ? colorA : 'rgba(20,241,198,0.35)',
                      }}
                    />
                    <div
                      className="h-full rounded-r-full transition-all duration-500"
                      style={{
                        width: `${bPct}%`,
                        background: bWin ? colorB : 'rgba(245,158,11,0.35)',
                      }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Season-by-Season Run Trajectory */}
      <section className="glass-card rounded-2xl p-5">
        <h2 className="font-display text-2xl font-bold text-white tracking-wide mb-1">
          SEASON-BY-SEASON RUN TRAJECTORY
        </h2>
        <p className="text-xs text-slate-400 mb-4">
          Year-over-year batting volume comparison across overlapping & solo seasons
        </p>
        <div className="h-[290px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={seasonDuel} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" vertical={false} />
              <XAxis dataKey="year" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  background: '#0C1220',
                  border: '1px solid rgba(148,163,184,0.22)',
                  borderRadius: '10px',
                  fontSize: '12px',
                }}
                formatter={(val, key) => [
                  val !== null ? `${val} runs` : '—',
                  key === 'A' ? pA.fullName : pB.fullName,
                ]}
              />
              <Line
                type="monotone"
                dataKey="A"
                stroke={colorA}
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: colorA }}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="B"
                stroke={colorB}
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: colorB }}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  )
}
