import React, { useMemo } from 'react'
import { X, Swords, Trophy, Flame, Target, TrendingUp } from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'
import PlayerAvatar from './PlayerAvatar'
import { fmtDec, fmtInt, getTeamColor } from '../utils/format'

const PHASE_LABELS = {
  pp: { label: 'Powerplay', overs: '1–6', color: '#14F1C6' },
  mid: { label: 'Middle', overs: '7–15', color: '#38BDF8' },
  death: { label: 'Death', overs: '16–20', color: '#F59E0B' },
}

function ImpactRing({ score, color }) {
  const r = 28
  const c = 2 * Math.PI * r
  const offset = c - (Math.min(100, Math.max(0, score)) / 100) * c
  return (
    <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
      <svg className="w-16 h-16 -rotate-90" viewBox="0 0 68 68">
        <circle cx="34" cy="34" r={r} stroke="rgba(148,163,184,0.16)" strokeWidth="5" fill="none" />
        <circle
          cx="34"
          cy="34"
          r={r}
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          fill="none"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-lg font-extrabold text-white leading-none tabular-nums">
          {score}
        </span>
        <span className="text-[8px] uppercase tracking-widest text-slate-400">IDX</span>
      </div>
    </div>
  )
}

export default function PlayerDrawer({ player, seasonRows, onClose, onCompare }) {
  const color = player ? getTeamColor(player.teamCode) : '#14F1C6'

  const playerSeasons = useMemo(() => {
    if (!player) return []
    return seasonRows
      .filter((r) => r.p === player.name)
      .sort((a, b) => a.y - b.y)
      .map((r) => ({
        year: r.y,
        runs: r.r,
        wickets: r.w,
        team: r.t,
        sr: r.bf > 0 ? Number(((r.r * 100) / r.bf).toFixed(1)) : 0,
        econ: r.lb > 0 ? Number(((r.rc * 6) / r.lb).toFixed(2)) : 0,
      }))
  }, [player, seasonRows])

  if (!player) return null

  const isBowlerPrimary = player.role === 'Bowler' && player.bowl.wkts >= 20
  const maxBatPhaseSr = Math.max(
    180,
    ...['pp', 'mid', 'death'].map((k) => player.phBat?.[k]?.sr || 0)
  )
  const maxBowlPhaseEc = Math.max(
    11,
    ...['pp', 'mid', 'death'].map((k) => player.phBowl?.[k]?.ec || 0)
  )
  const disEntries = Object.entries(isBowlerPrimary ? player.disBowl : player.disBat)

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-black/65 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <aside className="relative w-full max-w-lg h-full bg-[#0B1120] border-l border-slate-800 shadow-2xl overflow-y-auto animate-drawer-in flex flex-col">
        {/* Sticky Top Header */}
        <div
          className="sticky top-0 z-10 p-5 border-b border-slate-800/80 backdrop-blur-xl"
          style={{
            background: `linear-gradient(135deg, ${color}22 0%, rgba(11,17,32,0.96) 65%)`,
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <PlayerAvatar
                name={player.name}
                fullName={player.fullName}
                img={player.img}
                teamCode={player.teamCode}
                size="lg"
                ring
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider"
                    style={{ background: `${color}22`, color, border: `1px solid ${color}44` }}
                  >
                    {player.teamCode}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800/80 text-slate-300 border border-slate-700/60">
                    {player.role}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">
                    {player.seasons[0]}–{player.seasons[1]}
                  </span>
                </div>
                <h2 className="font-display text-3xl font-extrabold text-white tracking-wide truncate mt-0.5">
                  {player.fullName}
                </h2>
                <div className="text-xs text-slate-400 flex items-center gap-2">
                  <span>{player.matches} matches</span>
                  <span>•</span>
                  <span className="flex items-center gap-1 text-amber-400">
                    <Trophy className="w-3 h-3" /> {player.pom} POTM
                  </span>
                  {player.bat.rank && (
                    <>
                      <span>•</span>
                      <span className="font-mono text-[#14F1C6]">Bat #{player.bat.rank}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <ImpactRing score={player.impact} color={color} />
              <button
                onClick={onClose}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors"
                aria-label="Close drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <button
            onClick={() => onCompare(player.name)}
            className="mt-4 w-full py-2 rounded-lg bg-[#14F1C6]/15 hover:bg-[#14F1C6]/25 border border-[#14F1C6]/35 text-[#14F1C6] text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <Swords className="w-3.5 h-3.5" />
            Load in Versus Arena
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5 flex-1">
          {/* Core KPI Strip */}
          <div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-slate-400 mb-2.5 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-amber-400" /> Career Telemetry
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { label: 'Runs', value: fmtInt(player.bat.runs), sub: `HS ${player.bat.hs}${player.bat.hsNo ? '*' : ''}` },
                { label: 'Bat Avg', value: fmtDec(player.bat.avg), sub: `${player.bat.no} not outs` },
                { label: 'Strike Rate', value: fmtDec(player.bat.sr), sub: `${player.bat.fifties}×50 • ${player.bat.hundreds}×100` },
                { label: 'Wickets', value: fmtInt(player.bowl.wkts), sub: `Best ${player.bowl.best}` },
                { label: 'Economy', value: fmtDec(player.bowl.econ), sub: `${player.bowl.overs} overs` },
                { label: 'Bowl Avg', value: fmtDec(player.bowl.avg), sub: `${player.bowl.dotPct ?? '—'}% dots` },
              ].map((m) => (
                <div
                  key={m.label}
                  className="p-3 rounded-xl bg-slate-900/75 border border-slate-800/80"
                >
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    {m.label}
                  </div>
                  <div className="font-display text-2xl font-bold text-white leading-tight mt-0.5 tabular-nums">
                    {m.value}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono truncate">{m.sub}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Phase Splits */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/80">
            <div className="text-[10px] uppercase tracking-[0.2em] text-slate-400 mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-[#14F1C6]" />
                {isBowlerPrimary ? 'Bowling Phase Economy' : 'Batting Phase Strike Rate'}
              </span>
              <span className="text-slate-500 font-mono">PP • MID • DEATH</span>
            </div>
            <div className="space-y-3">
              {(['pp', 'mid', 'death']).map((ph) => {
                const meta = PHASE_LABELS[ph]
                const stat = isBowlerPrimary ? player.phBowl[ph] : player.phBat[ph]
                const pct = isBowlerPrimary
                  ? stat?.ec
                    ? Math.min(100, (stat.ec / maxBowlPhaseEc) * 100)
                    : 0
                  : stat?.sr
                    ? Math.min(100, (stat.sr / maxBatPhaseSr) * 100)
                    : 0
                return (
                  <div key={ph}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-slate-300 font-medium">
                        {meta.label}{' '}
                        <span className="text-slate-500 font-mono text-[10px]">({meta.overs})</span>
                      </span>
                      {isBowlerPrimary ? (
                        <span className="font-mono text-[11px] tabular-nums">
                          <span className="text-white font-semibold">
                            {stat?.ec !== null ? `Econ ${fmtDec(stat.ec)}` : '—'}
                          </span>
                          <span className="text-slate-500 ml-2">{stat?.w || 0} wkts</span>
                        </span>
                      ) : (
                        <span className="font-mono text-[11px] tabular-nums">
                          <span className="text-white font-semibold">
                            {stat?.sr !== null ? `SR ${fmtDec(stat.sr, 1)}` : '—'}
                          </span>
                          <span className="text-slate-500 ml-2">{stat?.r || 0} runs</span>
                        </span>
                      )}
                    </div>
                    <div className="h-2 rounded-full bg-slate-800/90 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${pct}%`, background: meta.color }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Setting vs Chasing */}
          {player.bat.inns >= 5 && (
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { key: 'set', title: '1st Inn • Setting', accent: '#38BDF8' },
                { key: 'chase', title: '2nd Inn • Chasing', accent: '#14F1C6' },
              ].map((item) => {
                const s = player.innSplit[item.key]
                return (
                  <div
                    key={item.key}
                    className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800/80"
                  >
                    <div
                      className="text-[10px] font-semibold uppercase tracking-wider mb-1.5"
                      style={{ color: item.accent }}
                    >
                      {item.title}
                    </div>
                    <div className="font-display text-2xl font-bold text-white tabular-nums">
                      {fmtInt(s.r)} <span className="text-xs font-sans text-slate-400">runs</span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-0.5 tabular-nums">
                      Avg {fmtDec(s.avg, 1)} • SR {fmtDec(s.sr, 1)}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* Season Trajectory Chart */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/80">
            <div className="text-[10px] uppercase tracking-[0.2em] text-slate-400 mb-3 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
              Season-by-Season {isBowlerPrimary ? 'Wickets' : 'Runs'}
            </div>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={playerSeasons} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" vertical={false} />
                  <XAxis
                    dataKey="year"
                    tick={{ fill: '#94A3B8', fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#94A3B8', fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: '#0F172A',
                      border: '1px solid rgba(148,163,184,0.2)',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                    formatter={(val) => [val, isBowlerPrimary ? 'Wickets' : 'Runs']}
                    labelFormatter={(lbl) => `Season ${lbl}`}
                  />
                  <Bar
                    dataKey={isBowlerPrimary ? 'wickets' : 'runs'}
                    fill={color}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Dismissal Modes */}
          {disEntries.length > 0 && (
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/80">
              <div className="text-[10px] uppercase tracking-[0.2em] text-slate-400 mb-2.5">
                {isBowlerPrimary ? 'Wicket Methods Claimed' : 'Dismissal Vulnerability Profile'}
              </div>
              <div className="flex flex-wrap gap-2">
                {disEntries.map(([kind, count]) => (
                  <span
                    key={kind}
                    className="px-2.5 py-1 rounded-lg bg-slate-800/80 border border-slate-700/70 text-[11px] flex items-center gap-1.5"
                  >
                    <span className="capitalize text-slate-300">{kind}</span>
                    <span className="font-mono font-semibold text-amber-400 tabular-nums">
                      {count}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  )
}
