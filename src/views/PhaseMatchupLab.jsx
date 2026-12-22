import React, { useMemo, useState } from 'react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  PieChart,
  Pie,
} from 'recharts'
import { Crosshair, Flame, MapPin, ShieldAlert, Zap } from 'lucide-react'
import PlayerAvatar from '../components/PlayerAvatar'
import { fmtDec, fmtInt, getTeamColor } from '../utils/format'

const PHASES = [
  { id: 'pp', label: 'Powerplay', overs: 'Overs 1–6', color: '#14F1C6', minBalls: 350, minBowlBalls: 300 },
  { id: 'mid', label: 'Middle', overs: 'Overs 7–15', color: '#38BDF8', minBalls: 450, minBowlBalls: 360 },
  { id: 'death', label: 'Death', overs: 'Overs 16–20', color: '#F59E0B', minBalls: 250, minBowlBalls: 240 },
]

const PIE_COLORS = ['#14F1C6', '#38BDF8', '#F59E0B', '#F43F5E', '#A78BFA', '#FB923C', '#64748B']

export default function PhaseMatchupLab({ players, matchups, venues, summary, onSelectPlayer }) {
  const [phase, setPhase] = useState('death')
  const [phaseMode, setPhaseMode] = useState('batting')
  const [batFilter, setBatFilter] = useState('V Kohli')
  const [bowlFilter, setBowlFilter] = useState('JJ Bumrah')

  const playerMap = useMemo(() => {
    const m = new Map()
    players.forEach((p) => m.set(p.name, p))
    return m
  }, [players])

  const phaseMeta = PHASES.find((p) => p.id === phase) || PHASES[2]

  const phaseLeaders = useMemo(() => {
    if (phaseMode === 'batting') {
      return players
        .filter((p) => (p.phBat?.[phase]?.b || 0) >= phaseMeta.minBalls && p.phBat[phase].sr !== null)
        .map((p) => ({
          name: p.name,
          fullName: p.fullName,
          teamCode: p.teamCode,
          value: p.phBat[phase].sr,
          runs: p.phBat[phase].r,
          balls: p.phBat[phase].b,
          sixes: p.phBat[phase].f6,
          raw: p,
        }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 10)
    }
    return players
      .filter((p) => (p.phBowl?.[phase]?.b || 0) >= phaseMeta.minBowlBalls && p.phBowl[phase].ec !== null)
      .map((p) => ({
        name: p.name,
        fullName: p.fullName,
        teamCode: p.teamCode,
        value: p.phBowl[phase].ec,
        wkts: p.phBowl[phase].w,
        balls: p.phBowl[phase].b,
        dotPct: p.phBowl[phase].dp,
        raw: p,
      }))
      .sort((a, b) => a.value - b.value)
      .slice(0, 10)
  }, [players, phase, phaseMode, phaseMeta])

  const matchupBatters = useMemo(() => {
    const s = new Set()
    matchups.forEach((m) => s.add(m[0]))
    return Array.from(s).sort()
  }, [matchups])

  const matchupBowlers = useMemo(() => {
    const s = new Set()
    matchups.forEach((m) => s.add(m[1]))
    return Array.from(s).sort()
  }, [matchups])

  const activeDuel = useMemo(() => {
    const row = matchups.find((m) => m[0] === batFilter && m[1] === bowlFilter)
    if (!row) return null
    const [bat, bowl, runs, balls, wkts, f4, f6, dots] = row
    return {
      bat,
      bowl,
      runs,
      balls,
      wkts,
      f4,
      f6,
      dots,
      sr: balls > 0 ? Number(((runs * 100) / balls).toFixed(1)) : 0,
      avg: wkts > 0 ? Number((runs / wkts).toFixed(1)) : null,
      dotPct: balls > 0 ? Number(((dots * 100) / balls).toFixed(1)) : 0,
    }
  }, [matchups, batFilter, bowlFilter])

  const topRivalries = useMemo(() => {
    return [...matchups]
      .filter((m) => m[3] >= 30 && m[4] >= 3)
      .sort((a, b) => b[4] - a[4] || a[2] - b[2])
      .slice(0, 10)
      .map((m) => ({
        bat: m[0],
        bowl: m[1],
        runs: m[2],
        balls: m[3],
        wkts: m[4],
        f4: m[5],
        f6: m[6],
        dots: m[7],
        sr: m[3] > 0 ? Number(((m[2] * 100) / m[3]).toFixed(1)) : 0,
      }))
  }, [matchups])

  const dismissalsTop = useMemo(() => {
    return summary.dismissals.slice(0, 6)
  }, [summary.dismissals])

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#14F1C6] font-semibold mb-1">
            <Crosshair className="w-3.5 h-3.5" /> Signature Tactical Module
          </div>
          <h1 className="font-display text-4xl font-extrabold text-white tracking-wide">
            PHASE & <span className="text-amber-400">MATCHUP LAB</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Ball-by-ball situational splits across Powerplay, Middle, and Death overs, direct batter-vs-bowler rivalries, and stadium scoring DNA.
          </p>
        </div>
      </div>

      {/* Phase Explorer Card */}
      <section className="glass-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2 flex-wrap">
            {PHASES.map((ph) => {
              const active = phase === ph.id
              return (
                <button
                  key={ph.id}
                  onClick={() => setPhase(ph.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all border ${
                    active
                      ? 'text-[#051019] border-transparent shadow-md'
                      : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                  style={active ? { background: ph.color } : undefined}
                >
                  {ph.label} <span className="opacity-70 font-mono ml-1">{ph.overs}</span>
                </button>
              )
            })}
          </div>

          <div className="flex p-1 rounded-xl bg-slate-900/80 border border-slate-800">
            <button
              onClick={() => setPhaseMode('batting')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                phaseMode === 'batting' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Top Strike Rates
            </button>
            <button
              onClick={() => setPhaseMode('bowling')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                phaseMode === 'bowling' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Best Economies
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-8 h-[330px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[...phaseLeaders].reverse()}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" horizontal={false} />
                <XAxis
                  type="number"
                  domain={phaseMode === 'batting' ? ['dataMin - 15', 'dataMax + 8'] : ['dataMin - 0.6', 'dataMax + 0.4']}
                  tick={{ fill: '#94A3B8', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={108}
                  tick={{ fill: '#E2E8F0', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(148,163,184,0.06)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null
                    const d = payload[0].payload
                    return (
                      <div className="px-3 py-2 rounded-xl bg-[#0C1220] border border-slate-700 text-xs">
                        <div className="font-bold text-white">{d.fullName}</div>
                        <div className="text-[10px] mb-1" style={{ color: getTeamColor(d.teamCode) }}>
                          {d.teamCode} • {phaseMeta.label}
                        </div>
                        {phaseMode === 'batting' ? (
                          <div className="font-mono text-slate-300 tabular-nums">
                            SR: <span className="text-[#14F1C6] font-bold">{d.value}</span> • {fmtInt(d.runs)} runs ({d.balls} balls) • {d.sixes} sixes
                          </div>
                        ) : (
                          <div className="font-mono text-slate-300 tabular-nums">
                            Econ: <span className="text-amber-400 font-bold">{d.value}</span> • {d.wkts} wkts • {d.dotPct}% dots
                          </div>
                        )}
                      </div>
                    )
                  }}
                />
                <Bar
                  dataKey="value"
                  radius={[0, 6, 6, 0]}
                  barSize={20}
                  onClick={(d) => d?.raw && onSelectPlayer(d.raw)}
                  className="cursor-pointer"
                >
                  {[...phaseLeaders].reverse().map((entry, idx) => (
                    <Cell key={idx} fill={getTeamColor(entry.teamCode)} fillOpacity={0.85} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="lg:col-span-4 space-y-2.5">
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80">
              <div className="text-[10px] uppercase tracking-[0.2em] text-slate-400 mb-2">
                League {phaseMeta.label} Benchmarks
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-[10px] text-slate-500">Avg Run Rate</div>
                  <div className="font-display text-3xl font-extrabold tabular-nums" style={{ color: phaseMeta.color }}>
                    {summary.leaguePhase[phase].rpo}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Dot Ball %</div>
                  <div className="font-display text-3xl font-extrabold text-white tabular-nums">
                    {summary.leaguePhase[phase].dotPct}%
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Boundary %</div>
                  <div className="font-display text-2xl font-bold text-amber-400 tabular-nums">
                    {summary.leaguePhase[phase].bndPct}%
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Wkts / Over</div>
                  <div className="font-display text-2xl font-bold text-rose-400 tabular-nums">
                    {summary.leaguePhase[phase].wktsPerOver}
                  </div>
                </div>
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-900/50 border border-slate-800/70 text-[11px] text-slate-400 leading-relaxed">
              Minimum qualification applied: <span className="font-mono text-slate-200">{phaseMode === 'batting' ? `${phaseMeta.minBalls} balls faced` : `${Math.round(phaseMeta.minBowlBalls / 6)} overs bowled`}</span> in {phaseMeta.label} overs to eliminate small-sample noise. Click any bar to open scouting report.
            </div>
          </div>
        </div>
      </section>

      {/* Head-to-Head Batter vs Bowler Matchup Explorer */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 glass-card rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-white tracking-wide flex items-center gap-2">
                  <Zap className="w-5 h-5 text-[#14F1C6]" />
                  BATTER VS BOWLER
                </h2>
                <p className="text-xs text-slate-400">
                  Direct ball-by-ball rivalry lookup ({fmtInt(matchups.length)} significant duels)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
              <div>
                <label className="text-[10px] uppercase tracking-wider text-slate-400 block mb-1">
                  Batter
                </label>
                <select
                  value={batFilter}
                  onChange={(e) => setBatFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-[#14F1C6]"
                >
                  {matchupBatters.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-wider text-slate-400 block mb-1">
                  Bowler
                </label>
                <select
                  value={bowlFilter}
                  onChange={(e) => setBowlFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                >
                  {matchupBowlers.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {activeDuel ? (
              <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900/90 to-[#0C1426] border border-slate-700/70">
                <div className="flex items-center justify-between gap-3 mb-5">
                  <button
                    onClick={() => playerMap.get(batFilter) && onSelectPlayer(playerMap.get(batFilter))}
                    className="flex items-center gap-2.5 text-left group"
                  >
                    <PlayerAvatar
                      name={batFilter}
                      fullName={playerMap.get(batFilter)?.fullName}
                      img={playerMap.get(batFilter)?.img}
                      teamCode={playerMap.get(batFilter)?.teamCode}
                      size="md"
                      ring
                    />
                    <div>
                      <div className="text-[10px] uppercase text-[#14F1C6]">Batter</div>
                      <div className="font-display text-xl font-bold text-white group-hover:text-[#14F1C6] transition-colors">
                        {batFilter}
                      </div>
                    </div>
                  </button>

                  <span className="font-display text-lg font-extrabold text-slate-600 px-2">VS</span>

                  <button
                    onClick={() => playerMap.get(bowlFilter) && onSelectPlayer(playerMap.get(bowlFilter))}
                    className="flex items-center gap-2.5 text-right flex-row-reverse group"
                  >
                    <PlayerAvatar
                      name={bowlFilter}
                      fullName={playerMap.get(bowlFilter)?.fullName}
                      img={playerMap.get(bowlFilter)?.img}
                      teamCode={playerMap.get(bowlFilter)?.teamCode}
                      size="md"
                      ring
                    />
                    <div>
                      <div className="text-[10px] uppercase text-amber-400">Bowler</div>
                      <div className="font-display text-xl font-bold text-white group-hover:text-amber-400 transition-colors">
                        {bowlFilter}
                      </div>
                    </div>
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                    <div className="text-[10px] uppercase text-slate-400">Runs / Balls</div>
                    <div className="font-display text-3xl font-extrabold text-white tabular-nums mt-0.5">
                      {activeDuel.runs}
                      <span className="text-base text-slate-500"> ({activeDuel.balls})</span>
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                    <div className="text-[10px] uppercase text-slate-400">Dismissals</div>
                    <div className="font-display text-3xl font-extrabold text-rose-400 tabular-nums mt-0.5">
                      {activeDuel.wkts}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                    <div className="text-[10px] uppercase text-slate-400">Strike Rate</div>
                    <div className="font-display text-3xl font-extrabold text-[#14F1C6] tabular-nums mt-0.5">
                      {activeDuel.sr}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 mt-3 text-center font-mono text-[11px]">
                  <div className="py-2 rounded-lg bg-slate-900/70 text-slate-300">
                    Avg <span className="text-white font-semibold">{activeDuel.avg ?? '∞'}</span>
                  </div>
                  <div className="py-2 rounded-lg bg-slate-900/70 text-slate-300">
                    4s <span className="text-sky-300 font-semibold">{activeDuel.f4}</span>
                  </div>
                  <div className="py-2 rounded-lg bg-slate-900/70 text-slate-300">
                    6s <span className="text-amber-300 font-semibold">{activeDuel.f6}</span>
                  </div>
                  <div className="py-2 rounded-lg bg-slate-900/70 text-slate-300">
                    Dots <span className="text-slate-100 font-semibold">{activeDuel.dotPct}%</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-8 rounded-2xl bg-slate-950/50 border border-dashed border-slate-700 text-center text-xs text-slate-400">
                Less than 18 deliveries recorded between <span className="text-white font-semibold">{batFilter}</span> and{' '}
                <span className="text-white font-semibold">{bowlFilter}</span>. Click any iconic rivalry on the right to inspect immediately.
              </div>
            )}
          </div>
        </div>

        {/* Iconic Rivalries Table */}
        <div className="lg:col-span-6 glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-white tracking-wide flex items-center gap-2">
                <Flame className="w-5 h-5 text-rose-400" />
                MOST LETHAL RIVALRIES
              </h2>
              <p className="text-xs text-slate-400">
                Highest bowler wickets vs a single batter (min. 30 balls) • Click to load
              </p>
            </div>
          </div>
          <div className="divide-y divide-slate-800/60">
            {topRivalries.map((r, i) => (
              <button
                key={`${r.bat}-${r.bowl}`}
                onClick={() => {
                  setBatFilter(r.bat)
                  setBowlFilter(r.bowl)
                }}
                className="w-full py-2.5 px-2 flex items-center justify-between gap-2 hover:bg-slate-800/45 rounded-lg transition-colors text-xs text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono text-[10px] text-slate-500 w-4">{i + 1}</span>
                  <div className="truncate">
                    <span className="font-semibold text-white">{r.bowl}</span>
                    <span className="text-slate-500 mx-1.5">vs</span>
                    <span className="text-slate-300">{r.bat}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3 font-mono text-[11px] shrink-0 tabular-nums">
                  <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 font-semibold">
                    {r.wkts}W
                  </span>
                  <span className="text-slate-300 w-16 text-right">
                    {r.runs} ({r.balls})
                  </span>
                  <span className="text-[#14F1C6] w-12 text-right">SR {r.sr}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Venues + Dismissal Donut */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 glass-card rounded-2xl p-5">
          <h2 className="font-display text-2xl font-bold text-white tracking-wide flex items-center gap-2 mb-1">
            <MapPin className="w-5 h-5 text-sky-400" />
            STADIUM SCORING PROFILES
          </h2>
          <p className="text-xs text-slate-400 mb-4">
            Par 1st-innings totals, chasing win rate, and boundary friendliness across IPL venues
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="py-2 text-left">Stadium</th>
                  <th className="py-2 text-right">Matches</th>
                  <th className="py-2 text-right">Avg 1st</th>
                  <th className="py-2 text-right">Avg 2nd</th>
                  <th className="py-2 text-right">Chase Win %</th>
                  <th className="py-2 text-right">6s / Match</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {venues.slice(0, 10).map((v) => (
                  <tr key={v.venue} className="hover:bg-slate-800/35">
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-slate-100">{v.venue}</div>
                      <div className="text-[10px] text-slate-500">{v.city}</div>
                    </td>
                    <td className="py-2.5 text-right font-mono text-slate-300 tabular-nums">{v.matches}</td>
                    <td className="py-2.5 text-right font-mono text-amber-300 font-semibold tabular-nums">{v.avg1st}</td>
                    <td className="py-2.5 text-right font-mono text-slate-300 tabular-nums">{v.avg2nd}</td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <div className="w-16 h-1.5 rounded-full bg-slate-800 overflow-hidden hidden sm:block">
                          <div
                            className="h-full rounded-full bg-[#14F1C6]"
                            style={{ width: `${v.chaseWinPct}%` }}
                          />
                        </div>
                        <span className="font-mono text-[#14F1C6] tabular-nums w-11 text-right">
                          {v.chaseWinPct}%
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 text-right font-mono text-sky-300 tabular-nums">{v.sixesPerMatch}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-4 glass-card rounded-2xl p-5 flex flex-col">
          <h2 className="font-display text-2xl font-bold text-white tracking-wide flex items-center gap-2 mb-1">
            <ShieldAlert className="w-5 h-5 text-amber-400" />
            DISMISSAL MODES
          </h2>
          <p className="text-xs text-slate-400 mb-3">
            Distribution across all regular-innings IPL wickets
          </p>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={dismissalsTop}
                  dataKey="count"
                  nameKey="kind"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={2}
                  stroke="none"
                >
                  {dismissalsTop.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: '#0C1220',
                    border: '1px solid rgba(148,163,184,0.22)',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-1.5 mt-2">
            {dismissalsTop.map((d, idx) => (
              <div key={d.kind} className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-900/70 text-[11px]">
                <span className="flex items-center gap-1.5 text-slate-300 truncate">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ background: PIE_COLORS[idx % PIE_COLORS.length] }}
                  />
                  {d.kind}
                </span>
                <span className="font-mono text-white font-semibold tabular-nums">
                  {fmtInt(d.count)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
