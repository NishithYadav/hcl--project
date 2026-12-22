import React, { useMemo, useState } from 'react'
import { Download, ArrowUpDown, Search, SlidersHorizontal } from 'lucide-react'
import PlayerAvatar from '../components/PlayerAvatar'
import { exportToCsv, fmtDec, fmtInt, getTeamColor } from '../utils/format'

export default function LeaderboardMatrix({
  players,
  filteredBat,
  filteredBowl,
  selectedTeam,
  setSelectedTeam,
  selectedRole,
  setSelectedRole,
  teams,
  seasonRange,
  onSelectPlayer,
}) {
  const [mode, setMode] = useState('batting')
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('runs')
  const [sortDir, setSortDir] = useState('desc')
  const [minThreshold, setMinThreshold] = useState(0)

  const playerMap = useMemo(() => {
    const m = new Map()
    players.forEach((p) => m.set(p.name, p))
    return m
  }, [players])

  const switchMode = (next) => {
    setMode(next)
    setMinThreshold(0)
    if (next === 'batting') {
      setSortBy('runs')
      setSortDir('desc')
    } else if (next === 'bowling') {
      setSortBy('wkts')
      setSortDir('desc')
    } else {
      setSortBy('impact')
      setSortDir('desc')
    }
  }

  const toggleSort = (col) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))
    } else {
      setSortBy(col)
      setSortDir(col === 'econ' || col === 'bowlAvg' ? 'asc' : 'desc')
    }
  }

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    let list = []
    if (mode === 'batting') {
      list = filteredBat.filter((r) => r.balls >= minThreshold)
    } else if (mode === 'bowling') {
      list = filteredBowl.filter((r) => r.legalBalls >= minThreshold * 6)
    } else {
      // Combine batting & bowling for true all-rounders
      const bMap = new Map(filteredBat.map((r) => [r.name, r]))
      const wMap = new Map(filteredBowl.map((r) => [r.name, r]))
      const names = new Set([...bMap.keys(), ...wMap.keys()])
      names.forEach((n) => {
        const b = bMap.get(n)
        const w = wMap.get(n)
        const p = playerMap.get(n)
        if (!p || !b || !w) return
        if (b.runs < 100 || w.wkts < 8) return
        list.push({
          name: n,
          fullName: p.fullName,
          teamCode: b.teamCode || w.teamCode || p.teamCode,
          role: p.role,
          matches: Math.max(b.matches, w.matches),
          runs: b.runs,
          sr: b.sr,
          avg: b.avg,
          wkts: w.wkts,
          econ: w.econ,
          impact: p.impact,
          rank: p.bat.rank,
          denseRank: p.bat.denseRank,
        })
      })
    }

    if (q) {
      list = list.filter((r) => {
        const full = (playerMap.get(r.name)?.fullName || '').toLowerCase()
        return (
          r.name.toLowerCase().includes(q) ||
          full.includes(q) ||
          (r.teamCode || '').toLowerCase().includes(q)
        )
      })
    }

    list = [...list].sort((a, b) => {
      const av = a[sortBy]
      const bv = b[sortBy]
      if (av === null || av === undefined) return 1
      if (bv === null || bv === undefined) return -1
      return sortDir === 'desc' ? bv - av : av - bv
    })
    return list.slice(0, 60)
  }, [mode, filteredBat, filteredBowl, minThreshold, search, sortBy, sortDir, playerMap])

  const handleExport = () => {
    if (mode === 'batting') {
      exportToCsv(
        `creaseiq_batting_${seasonRange[0]}_${seasonRange[1]}.csv`,
        ['Rank', 'DenseRank', 'Player', 'Team', 'Matches', 'Innings', 'NotOuts', 'Runs', 'Balls', 'HS', 'Avg', 'SR', '4s', '6s'],
        rows.map((r) => [r.rank, r.denseRank, r.name, r.teamCode, r.matches, r.inns, r.no, r.runs, r.balls, r.hs, r.avg ?? 'NULL', r.sr ?? 'NULL', r.f4, r.f6])
      )
    } else if (mode === 'bowling') {
      exportToCsv(
        `creaseiq_bowling_${seasonRange[0]}_${seasonRange[1]}.csv`,
        ['Rank', 'DenseRank', 'Player', 'Team', 'Matches', 'Overs', 'RunsConceded', 'Wickets', 'Econ', 'Avg', 'SR', 'Best'],
        rows.map((r) => [r.rank, r.denseRank, r.name, r.teamCode, r.matches, r.overs, r.rc, r.wkts, r.econ ?? 'NULL', r.avg ?? 'NULL', r.sr ?? 'NULL', r.best])
      )
    } else {
      exportToCsv(
        `creaseiq_allrounders_${seasonRange[0]}_${seasonRange[1]}.csv`,
        ['Player', 'Team', 'Matches', 'Runs', 'BatSR', 'Wickets', 'Econ', 'Impact'],
        rows.map((r) => [r.name, r.teamCode, r.matches, r.runs, r.sr ?? 'NULL', r.wkts, r.econ ?? 'NULL', r.impact])
      )
    }
  }

  const SortTh = ({ col, label, align = 'right' }) => (
    <th
      onClick={() => toggleSort(col)}
      className={`px-3 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400 cursor-pointer hover:text-[#14F1C6] select-none transition-colors ${
        align === 'left' ? 'text-left' : 'text-right'
      }`}
    >
      <span className={`inline-flex items-center gap-1 ${align === 'right' ? 'justify-end' : ''}`}>
        {label}
        <ArrowUpDown className={`w-3 h-3 ${sortBy === col ? 'text-[#14F1C6]' : 'text-slate-600'}`} />
      </span>
    </th>
  )

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header & Mode Switch */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-extrabold text-white tracking-wide">
            LEADERBOARD <span className="text-[#14F1C6]">MATRIX</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Live multi-season aggregation ({seasonRange[0]}–{seasonRange[1]}) with SQL-equivalent{' '}
            <span className="font-mono text-slate-200">RANK()</span> &{' '}
            <span className="font-mono text-slate-200">DENSE_RANK()</span> tie handling. Click any row to scout.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex p-1 rounded-xl bg-slate-900/80 border border-slate-800">
            {[
              { id: 'batting', label: 'Batting' },
              { id: 'bowling', label: 'Bowling' },
              { id: 'allround', label: 'All-Rounders' },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => switchMode(m.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  mode === m.id
                    ? 'bg-[#14F1C6] text-[#051019] shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <button
            onClick={handleExport}
            className="px-3.5 py-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#14F1C6]" /> Export CSV
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="glass-card rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950/70 border border-slate-800 min-w-[210px] flex-1">
          <Search className="w-3.5 h-3.5 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by player or team code…"
            className="bg-transparent text-xs text-slate-100 placeholder-slate-500 focus:outline-none w-full"
          />
        </div>

        <select
          value={selectedTeam}
          onChange={(e) => setSelectedTeam(e.target.value)}
          className="px-3 py-2 rounded-xl bg-slate-950/70 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-[#14F1C6]/60 cursor-pointer"
        >
          <option value="ALL">All Franchises</option>
          {teams.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select
          value={selectedRole}
          onChange={(e) => setSelectedRole(e.target.value)}
          className="px-3 py-2 rounded-xl bg-slate-950/70 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-[#14F1C6]/60 cursor-pointer"
        >
          <option value="ALL">All Roles</option>
          <option value="Batter">Batter</option>
          <option value="Bowler">Bowler</option>
          <option value="All-Rounder">All-Rounder</option>
        </select>

        {mode !== 'allround' && (
          <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-950/70 border border-slate-800 text-xs">
            <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-slate-400 whitespace-nowrap">
              {mode === 'batting' ? `Min ${minThreshold} balls` : `Min ${minThreshold} ov`}
            </span>
            <input
              type="range"
              min={0}
              max={mode === 'batting' ? 1000 : 120}
              step={mode === 'batting' ? 50 : 10}
              value={minThreshold}
              onChange={(e) => setMinThreshold(Number(e.target.value))}
              className="w-24 accent-[#14F1C6]"
            />
          </div>
        )}
      </div>

      {/* Data Table */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead className="bg-slate-950/70 border-b border-slate-800/90">
              {mode === 'batting' && (
                <tr>
                  <th className="px-3 py-3 text-center text-[10px] font-semibold uppercase tracking-wider text-slate-400 w-16">
                    RK / DRK
                  </th>
                  <th className="px-3 py-3 text-left text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Player
                  </th>
                  <SortTh col="matches" label="Mat" />
                  <SortTh col="inns" label="Inn" />
                  <SortTh col="no" label="NO" />
                  <SortTh col="runs" label="Runs" />
                  <SortTh col="hs" label="HS" />
                  <SortTh col="avg" label="Avg" />
                  <SortTh col="sr" label="SR" />
                  <SortTh col="f4" label="4s" />
                  <SortTh col="f6" label="6s" />
                  <SortTh col="f50" label="50/100" />
                </tr>
              )}
              {mode === 'bowling' && (
                <tr>
                  <th className="px-3 py-3 text-center text-[10px] font-semibold uppercase tracking-wider text-slate-400 w-16">
                    RK / DRK
                  </th>
                  <th className="px-3 py-3 text-left text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Player
                  </th>
                  <SortTh col="matches" label="Mat" />
                  <SortTh col="inns" label="Inn" />
                  <SortTh col="legalBalls" label="Overs" />
                  <SortTh col="rc" label="Runs" />
                  <SortTh col="wkts" label="Wkts" />
                  <SortTh col="econ" label="Econ" />
                  <SortTh col="avg" label="Avg" />
                  <SortTh col="sr" label="SR" />
                  <th className="px-3 py-3 text-right text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Best
                  </th>
                </tr>
              )}
              {mode === 'allround' && (
                <tr>
                  <th className="px-3 py-3 text-left text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Player
                  </th>
                  <SortTh col="matches" label="Mat" />
                  <SortTh col="runs" label="Runs" />
                  <SortTh col="avg" label="Bat Avg" />
                  <SortTh col="sr" label="Bat SR" />
                  <SortTh col="wkts" label="Wkts" />
                  <SortTh col="econ" label="Econ" />
                  <SortTh col="impact" label="Impact" />
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-6 py-12 text-center text-slate-500">
                    No players match the current filters.
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const pObj = playerMap.get(r.name)
                  const tColor = getTeamColor(r.teamCode)
                  return (
                    <tr
                      key={r.name}
                      onClick={() => pObj && onSelectPlayer(pObj)}
                      className="hover:bg-slate-800/45 transition-colors cursor-pointer group"
                    >
                      {mode !== 'allround' && (
                        <td className="px-3 py-2.5 text-center font-mono whitespace-nowrap">
                          <span className="text-slate-100 font-semibold tabular-nums">
                            {r.rank}
                          </span>
                          <span className="text-slate-600 mx-1">/</span>
                          <span className="text-slate-400 text-[11px] tabular-nums">
                            {r.denseRank}
                          </span>
                        </td>
                      )}

                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <PlayerAvatar
                            name={r.name}
                            fullName={pObj?.fullName}
                            img={pObj?.img}
                            teamCode={r.teamCode}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-100 group-hover:text-[#14F1C6] transition-colors truncate">
                              {pObj?.fullName || r.name}
                            </div>
                            <div className="text-[10px] text-slate-500 flex items-center gap-1.5">
                              <span style={{ color: tColor }} className="font-semibold">
                                {r.teamCode}
                              </span>
                              <span>•</span>
                              <span>{pObj?.role || 'Player'}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {mode === 'batting' && (
                        <>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums">{r.matches}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums">{r.inns}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-400 tabular-nums">{r.no}</td>
                          <td className="px-3 py-2.5 text-right font-display text-lg font-bold text-amber-400 tabular-nums">{fmtInt(r.runs)}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-200 tabular-nums">{r.hs}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-200 tabular-nums">{fmtDec(r.avg)}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-[#14F1C6] font-semibold tabular-nums">{fmtDec(r.sr)}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-400 tabular-nums">{fmtInt(r.f4)}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-sky-300 tabular-nums">{fmtInt(r.f6)}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums whitespace-nowrap">
                            {r.f50} / <span className="text-amber-300">{r.f100}</span>
                          </td>
                        </>
                      )}

                      {mode === 'bowling' && (
                        <>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums">{r.matches}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums">{r.inns}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums">{r.overs}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-400 tabular-nums">{fmtInt(r.rc)}</td>
                          <td className="px-3 py-2.5 text-right font-display text-lg font-bold text-purple-300 tabular-nums">{fmtInt(r.wkts)}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-[#14F1C6] font-semibold tabular-nums">{fmtDec(r.econ)}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-200 tabular-nums">{fmtDec(r.avg)}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums">{fmtDec(r.sr)}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-amber-300 tabular-nums">{r.best}</td>
                        </>
                      )}

                      {mode === 'allround' && (
                        <>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums">{r.matches}</td>
                          <td className="px-3 py-2.5 text-right font-display text-lg font-bold text-amber-400 tabular-nums">{fmtInt(r.runs)}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-200 tabular-nums">{fmtDec(r.avg)}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-sky-300 tabular-nums">{fmtDec(r.sr)}</td>
                          <td className="px-3 py-2.5 text-right font-display text-lg font-bold text-purple-300 tabular-nums">{fmtInt(r.wkts)}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-200 tabular-nums">{fmtDec(r.econ)}</td>
                          <td className="px-3 py-2.5 text-right font-display text-lg font-extrabold text-[#14F1C6] tabular-nums">{r.impact}</td>
                        </>
                      )}
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
