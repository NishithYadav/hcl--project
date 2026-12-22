import React, { useMemo } from 'react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ScatterChart,
  Scatter,
  ZAxis,
  Cell,
} from 'recharts'
import {
  Flame,
  Trophy,
  Zap,
  Target,
  Activity,
  ArrowUpRight,
  Crown,
} from 'lucide-react'
import PlayerAvatar from '../components/PlayerAvatar'
import { fmtDec, fmtInt, getTeamColor } from '../utils/format'

export default function PulseOverview({
  summary,
  players,
  filteredBat,
  filteredBowl,
  seasonRange,
  onSelectPlayer,
  onNavigate,
}) {
  const isFullEra =
    seasonRange[0] === summary.totals.seasons[0] &&
    seasonRange[1] === summary.totals.seasons[summary.totals.seasons.length - 1]

  const eraFiltered = useMemo(
    () =>
      summary.eraTrends.filter(
        (d) => d.year >= seasonRange[0] && d.year <= seasonRange[1]
      ),
    [summary.eraTrends, seasonRange]
  )

  const kpis = useMemo(() => {
    const matches = eraFiltered.reduce((s, d) => s + d.matches, 0)
    const runs = eraFiltered.reduce((s, d) => s + d.runs, 0)
    const sixes = eraFiltered.reduce((s, d) => s + d.sixes, 0)
    const wickets = eraFiltered.reduce((s, d) => s + d.wickets, 0)
    const avgRpo =
      eraFiltered.length > 0
        ? eraFiltered.reduce((s, d) => s + d.rpo, 0) / eraFiltered.length
        : 0
    return { matches, runs, sixes, wickets, avgRpo }
  }, [eraFiltered])

  const heroLeader = useMemo(() => {
    if (isFullEra) return players[0]
    const topName = filteredBat[0]?.name
    return players.find((p) => p.name === topName) || players[0]
  }, [isFullEra, players, filteredBat])

  const scatterBatters = useMemo(() => {
    return players
      .filter((p) => p.bat.runs >= 1200 && p.bat.sr && p.bat.avg)
      .slice(0, 65)
      .map((p) => ({
        name: p.name,
        fullName: p.fullName,
        teamCode: p.teamCode,
        sr: p.bat.sr,
        avg: p.bat.avg,
        runs: p.bat.runs,
        impact: p.impact,
        raw: p,
      }))
  }, [players])

  const topBatPreview = filteredBat.slice(0, 5)
  const topBowlPreview = filteredBowl.slice(0, 5)
  const maxRun = topBatPreview[0]?.runs || 1
  const maxWkt = topBowlPreview[0]?.wkts || 1

  const phaseCards = [
    {
      key: 'pp',
      name: 'Powerplay',
      overs: 'Overs 1–6',
      color: '#14F1C6',
      tag: 'Fielding Restrictions',
    },
    {
      key: 'mid',
      name: 'Middle Overs',
      overs: 'Overs 7–15',
      color: '#38BDF8',
      tag: 'Consolidation & Spin',
    },
    {
      key: 'death',
      name: 'Death Overs',
      overs: 'Overs 16–20',
      color: '#F59E0B',
      tag: 'Acceleration Zone',
    },
  ]

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Hero Spotlight */}
      <section className="relative rounded-2xl overflow-hidden border border-slate-800/80 stadium-grid bg-gradient-to-br from-[#10192D] via-[#0B1120] to-[#0E1627]">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#14F1C6]/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-16 w-80 h-80 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />

        <div className="relative p-6 sm:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#14F1C6]/10 border border-[#14F1C6]/25 text-[#14F1C6] text-[11px] font-semibold tracking-wider uppercase mb-3">
              <span className="w-1.5 h-1.5 rounded-full bg-[#14F1C6] animate-pulse" />
              IPL Telemetry Archive • {seasonRange[0]}–{seasonRange[1]}
            </div>
            <h1 className="font-display text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-[0.95]">
              DECODING EVERY BALL.
              <br />
              <span className="bg-gradient-to-r from-[#14F1C6] via-sky-300 to-amber-300 bg-clip-text text-transparent">
                NINETEEN SEASONS OF IPL.
              </span>
            </h1>
            <p className="text-slate-400 text-sm sm:text-base mt-3 max-w-xl leading-relaxed">
              Full ball-by-ball intelligence across{' '}
              <span className="text-slate-200 font-semibold tabular-nums">
                {fmtInt(summary.totals.deliveries)}
              </span>{' '}
              regular-innings deliveries — complete with phase splits, batter-vs-bowler
              rivalries, venue biases, and SQL-verified official records.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 mt-5">
              <button
                onClick={() => onNavigate('lab')}
                className="px-4 py-2.5 rounded-xl bg-[#14F1C6] hover:bg-[#10d9b2] text-[#051019] font-semibold text-xs tracking-wide flex items-center gap-2 transition-colors shadow-lg shadow-[#14F1C6]/20"
              >
                <Zap className="w-3.5 h-3.5" /> Open Phase & Matchup Lab
              </button>
              <button
                onClick={() => onNavigate('versus')}
                className="px-4 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 text-slate-100 font-semibold text-xs tracking-wide flex items-center gap-2 transition-colors"
              >
                Compare Icons Head-to-Head <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Spotlight Player Card */}
          {heroLeader && (
            <button
              onClick={() => onSelectPlayer(heroLeader)}
              className="w-full lg:w-[340px] shrink-0 text-left p-5 rounded-2xl bg-slate-900/75 border border-slate-700/70 hover:border-[#14F1C6]/50 transition-all group backdrop-blur-md"
            >
              <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-amber-400 mb-3">
                <span className="flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5" />
                  {isFullEra ? 'Peak Impact Index' : 'Window Run Leader'}
                </span>
                <span className="text-slate-500 group-hover:text-[#14F1C6] transition-colors">
                  Inspect →
                </span>
              </div>
              <div className="flex items-center gap-3.5">
                <PlayerAvatar
                  name={heroLeader.name}
                  fullName={heroLeader.fullName}
                  img={heroLeader.img}
                  teamCode={heroLeader.teamCode}
                  size="lg"
                  ring
                />
                <div className="min-w-0">
                  <div className="font-display text-2xl font-extrabold text-white truncate">
                    {heroLeader.fullName}
                  </div>
                  <div className="text-xs text-slate-400 flex items-center gap-1.5">
                    <span
                      className="font-semibold"
                      style={{ color: getTeamColor(heroLeader.teamCode) }}
                    >
                      {heroLeader.teamCode}
                    </span>
                    <span>•</span>
                    <span>{heroLeader.role}</span>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 mt-4 pt-3.5 border-t border-slate-800">
                <div>
                  <div className="text-[10px] uppercase text-slate-500">Runs</div>
                  <div className="font-display text-xl font-bold text-white tabular-nums">
                    {fmtInt(heroLeader.bat.runs)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-500">Avg / SR</div>
                  <div className="font-display text-xl font-bold text-[#14F1C6] tabular-nums">
                    {fmtDec(heroLeader.bat.avg, 1)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-500">Impact</div>
                  <div className="font-display text-xl font-bold text-amber-400 tabular-nums">
                    {heroLeader.impact}
                  </div>
                </div>
              </div>
            </button>
          )}
        </div>
      </section>

      {/* KPI Bento Row */}
      <section className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: 'Matches Analysed', value: fmtInt(kpis.matches), sub: `${eraFiltered.length} seasons`, icon: Activity, color: '#14F1C6' },
          { label: 'Aggregate Runs', value: fmtInt(kpis.runs), sub: 'Super Overs excluded', icon: Flame, color: '#F59E0B' },
          { label: 'Total Wickets', value: fmtInt(kpis.wickets), sub: 'All dismissal modes', icon: Target, color: '#F43F5E' },
          { label: 'Maximums (6s)', value: fmtInt(kpis.sixes), sub: `${fmtDec(kpis.sixes / Math.max(1, kpis.matches), 1)} per match`, icon: Zap, color: '#38BDF8' },
          { label: 'Avg Scoring Rate', value: fmtDec(kpis.avgRpo, 2), sub: 'Runs per over', icon: Trophy, color: '#A78BFA' },
        ].map((item) => {
          const Icon = item.icon
          return (
            <div key={item.label} className="glass-card glass-card-hover rounded-2xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] uppercase tracking-[0.16em] text-slate-400 font-medium">
                  {item.label}
                </span>
                <div
                  className="w-7 h-7 rounded-lg flex items-center justify-center"
                  style={{ background: `${item.color}18` }}
                >
                  <Icon className="w-3.5 h-3.5" style={{ color: item.color }} />
                </div>
              </div>
              <div className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight tabular-nums leading-none">
                {item.value}
              </div>
              <div className="text-[11px] text-slate-500 mt-1.5">{item.sub}</div>
            </div>
          )
        })}
      </section>

      {/* Main Analytics Row: Era Scoring Velocity + Impact Quadrant */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Era Velocity Area Chart */}
        <div className="lg:col-span-7 glass-card rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-white tracking-wide">
                ERA SCORING VELOCITY
              </h2>
              <p className="text-xs text-slate-400">
                Average first-innings par score & runs-per-over evolution ({seasonRange[0]}–{seasonRange[1]})
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="flex items-center gap-1.5 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-[#14F1C6]" /> Avg 1st Inn
              </span>
              <span className="flex items-center gap-1.5 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Boundary %
              </span>
            </div>
          </div>
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={eraFiltered} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradInn1" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#14F1C6" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#14F1C6" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="gradBnd" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" vertical={false} />
                <XAxis
                  dataKey="year"
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="left"
                  domain={['dataMin - 12', 'dataMax + 10']}
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[10, 26]}
                  hide
                />
                <Tooltip
                  contentStyle={{
                    background: '#0C1220',
                    border: '1px solid rgba(148,163,184,0.22)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                  formatter={(value, name) => {
                    if (name === 'avg1st') return [`${value} runs`, 'Avg 1st Inn Score']
                    if (name === 'bndRate') return [`${value}%`, 'Boundary Rate']
                    return [value, name]
                  }}
                />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="avg1st"
                  stroke="#14F1C6"
                  strokeWidth={2.5}
                  fill="url(#gradInn1)"
                />
                <Area
                  yAxisId="right"
                  type="monotone"
                  dataKey="bndRate"
                  stroke="#F59E0B"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  fill="url(#gradBnd)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Scatter Quadrant: Consistency vs Intent */}
        <div className="lg:col-span-5 glass-card rounded-2xl p-5">
          <div className="mb-4">
            <h2 className="font-display text-2xl font-bold text-white tracking-wide">
              INTENT VS CONSISTENCY
            </h2>
            <p className="text-xs text-slate-400">
              Top 65 batters (1,200+ runs) • Click any node to scout player
            </p>
          </div>
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 12, bottom: 10, left: -18 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" />
                <XAxis
                  type="number"
                  dataKey="sr"
                  name="Strike Rate"
                  domain={[112, 168]}
                  tick={{ fill: '#94A3B8', fontSize: 10 }}
                  label={{ value: 'Strike Rate', position: 'insideBottom', offset: -6, fill: '#64748B', fontSize: 10 }}
                />
                <YAxis
                  type="number"
                  dataKey="avg"
                  name="Batting Avg"
                  domain={[18, 50]}
                  tick={{ fill: '#94A3B8', fontSize: 10 }}
                />
                <ZAxis type="number" dataKey="runs" range={[55, 360]} name="Runs" />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3', stroke: '#475569' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null
                    const d = payload[0].payload
                    return (
                      <div className="px-3 py-2 rounded-xl bg-[#0C1220] border border-slate-700 shadow-xl text-xs">
                        <div className="font-bold text-white">{d.fullName}</div>
                        <div className="text-[10px] mb-1" style={{ color: getTeamColor(d.teamCode) }}>
                          {d.teamCode} • {fmtInt(d.runs)} runs
                        </div>
                        <div className="font-mono text-slate-300 tabular-nums">
                          Avg: <span className="text-white">{fmtDec(d.avg, 1)}</span> • SR:{' '}
                          <span className="text-[#14F1C6]">{fmtDec(d.sr, 1)}</span>
                        </div>
                      </div>
                    )
                  }}
                />
                <Scatter
                  data={scatterBatters}
                  onClick={(pt) => pt?.raw && onSelectPlayer(pt.raw)}
                  className="cursor-pointer"
                >
                  {scatterBatters.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={getTeamColor(entry.teamCode)}
                      fillOpacity={0.78}
                      stroke="#080C14"
                      strokeWidth={1}
                    />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Top Leaders Quick Duel + League Phase Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Orange & Purple Snapshots */}
        <div className="lg:col-span-4 glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3.5">
            <h3 className="font-display text-xl font-bold text-white tracking-wide flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              TOP RUN SCORERS
            </h3>
            <button
              onClick={() => onNavigate('leaderboards')}
              className="text-[11px] text-[#14F1C6] hover:underline"
            >
              Full Table →
            </button>
          </div>
          <div className="space-y-2.5">
            {topBatPreview.map((row, idx) => {
              const pObj = players.find((p) => p.name === row.name)
              const pct = (row.runs / maxRun) * 100
              return (
                <button
                  key={row.name}
                  onClick={() => pObj && onSelectPlayer(pObj)}
                  className="w-full text-left group p-2 rounded-xl hover:bg-slate-800/50 transition-colors"
                >
                  <div className="flex items-center gap-2.5 mb-1">
                    <span className="font-mono text-[11px] text-slate-500 w-4">{idx + 1}</span>
                    <PlayerAvatar
                      name={row.name}
                      fullName={pObj?.fullName}
                      img={pObj?.img}
                      teamCode={row.teamCode}
                      size="sm"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-slate-100 truncate group-hover:text-[#14F1C6] transition-colors">
                        {pObj?.fullName || row.name}
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        SR {fmtDec(row.sr, 1)} • Avg {fmtDec(row.avg, 1)}
                      </div>
                    </div>
                    <div className="font-display text-xl font-extrabold text-amber-400 tabular-nums">
                      {fmtInt(row.runs)}
                    </div>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800/80 overflow-hidden ml-6">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <div className="lg:col-span-4 glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3.5">
            <h3 className="font-display text-xl font-bold text-white tracking-wide flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-purple-400" />
              TOP WICKET TAKERS
            </h3>
            <button
              onClick={() => onNavigate('leaderboards')}
              className="text-[11px] text-[#14F1C6] hover:underline"
            >
              Full Table →
            </button>
          </div>
          <div className="space-y-2.5">
            {topBowlPreview.map((row, idx) => {
              const pObj = players.find((p) => p.name === row.name)
              const pct = (row.wkts / maxWkt) * 100
              return (
                <button
                  key={row.name}
                  onClick={() => pObj && onSelectPlayer(pObj)}
                  className="w-full text-left group p-2 rounded-xl hover:bg-slate-800/50 transition-colors"
                >
                  <div className="flex items-center gap-2.5 mb-1">
                    <span className="font-mono text-[11px] text-slate-500 w-4">{idx + 1}</span>
                    <PlayerAvatar
                      name={row.name}
                      fullName={pObj?.fullName}
                      img={pObj?.img}
                      teamCode={row.teamCode}
                      size="sm"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-slate-100 truncate group-hover:text-[#14F1C6] transition-colors">
                        {pObj?.fullName || row.name}
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        Econ {fmtDec(row.econ, 2)} • Avg {fmtDec(row.avg, 1)}
                      </div>
                    </div>
                    <div className="font-display text-xl font-extrabold text-purple-300 tabular-nums">
                      {fmtInt(row.wkts)}
                    </div>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800/80 overflow-hidden ml-6">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-purple-500 to-fuchsia-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* League Phase Pulse */}
        <div className="lg:col-span-4 glass-card rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="font-display text-xl font-bold text-white tracking-wide mb-1">
              LEAGUE PHASE PULSE
            </h3>
            <p className="text-xs text-slate-400 mb-3.5">
              All-time IPL scoring tempo across match phases
            </p>
            <div className="space-y-3">
              {phaseCards.map((pc) => {
                const stat = summary.leaguePhase[pc.key]
                return (
                  <div
                    key={pc.key}
                    className="p-3 rounded-xl bg-slate-900/75 border border-slate-800/80 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ background: pc.color }}
                        />
                        <span className="text-xs font-semibold text-white">{pc.name}</span>
                        <span className="text-[10px] font-mono text-slate-500">
                          {pc.overs}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-1">
                        Dot {stat.dotPct}% • Boundary {stat.bndPct}%
                      </div>
                    </div>
                    <div className="text-right">
                      <div
                        className="font-display text-2xl font-extrabold leading-none tabular-nums"
                        style={{ color: pc.color }}
                      >
                        {fmtDec(stat.rpo, 2)}
                      </div>
                      <div className="text-[9px] uppercase tracking-wider text-slate-500 mt-0.5">
                        RPO
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Franchise Dominance Strip */}
      <section className="glass-card rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-white tracking-wide">
              FRANCHISE POWER TABLE
            </h2>
            <p className="text-xs text-slate-400">
              Normalized team names across eras (e.g. Daredevils → DC, Kings XI → PBKS, Bangalore → RCB)
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {summary.franchises.slice(0, 10).map((f) => (
            <div
              key={f.code}
              className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800/80 hover:border-slate-600/80 transition-colors"
            >
              <div className="flex items-center justify-between mb-2">
                <span
                  className="px-2 py-0.5 rounded text-[11px] font-display font-bold tracking-wider"
                  style={{ background: `${f.color}22`, color: f.color, border: `1px solid ${f.color}44` }}
                >
                  {f.code}
                </span>
                {f.titles > 0 && (
                  <span className="flex items-center gap-1 text-[11px] font-mono text-amber-400 font-semibold">
                    <Trophy className="w-3 h-3" /> {f.titles}
                  </span>
                )}
              </div>
              <div className="font-display text-2xl font-extrabold text-white tabular-nums leading-none">
                {fmtDec(f.winPct, 1)}%
              </div>
              <div className="text-[10px] text-slate-500 mt-1 font-mono">
                {f.wins}W / {f.matches}M • Win Rate
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden mt-2">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.min(100, f.winPct)}%`, background: f.color }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
