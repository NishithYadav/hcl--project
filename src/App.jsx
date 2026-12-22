import React, { useEffect, useMemo, useState } from 'react'
import TopBar from './components/TopBar'
import PlayerDrawer from './components/PlayerDrawer'
import PulseOverview from './views/PulseOverview'
import LeaderboardMatrix from './views/LeaderboardMatrix'
import PhaseMatchupLab from './views/PhaseMatchupLab'
import VersusArena from './views/VersusArena'
import AuditVault from './views/AuditVault'
import { fmtOvers, safeDiv } from './utils/format'

function assignRanks(items, key, desc = true) {
  const sorted = [...items].sort((a, b) => (desc ? b[key] - a[key] : a[key] - b[key]))
  let prev = null
  let rank = 0
  let dense = 0
  sorted.forEach((item, idx) => {
    const val = item[key]
    if (val !== prev) {
      rank = idx + 1
      dense += 1
      prev = val
    }
    item.rank = rank
    item.denseRank = dense
  })
}

export default function App() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [activeTab, setActiveTab] = useState('pulse')
  const [seasonRange, setSeasonRange] = useState([2008, 2026])
  const [selectedTeam, setSelectedTeam] = useState('ALL')
  const [selectedRole, setSelectedRole] = useState('ALL')
  const [activePlayer, setActivePlayer] = useState(null)
  const [playerAName, setPlayerAName] = useState('V Kohli')
  const [playerBName, setPlayerBName] = useState('RG Sharma')

  useEffect(() => {
    let alive = true
    Promise.all([
      fetch('/data/summary.json').then((r) => r.json()),
      fetch('/data/players.json').then((r) => r.json()),
      fetch('/data/seasons.json').then((r) => r.json()),
      fetch('/data/matchups.json').then((r) => r.json()),
      fetch('/data/venues.json').then((r) => r.json()),
      fetch('/data/verification.json').then((r) => r.json()),
    ])
      .then(([summary, players, seasons, matchups, venues, verification]) => {
        if (!alive) return
        setData({ summary, players, seasons, matchups, venues, verification })
        const yrs = summary.totals.seasons
        if (yrs?.length) setSeasonRange([yrs[0], yrs[yrs.length - 1]])
      })
      .catch((err) => {
        if (alive) setError(err.message || 'Failed to load IPL dataset')
      })
    return () => {
      alive = false
    }
  }, [])

  const roleMap = useMemo(() => {
    const m = new Map()
    data?.players.forEach((p) => m.set(p.name, p.role))
    return m
  }, [data])

  const teamCodes = useMemo(() => {
    if (!data) return []
    return data.summary.franchises.map((f) => f.code).sort()
  }, [data])

  // Dynamic season/team/role aggregation
  const { filteredBat, filteredBowl } = useMemo(() => {
    if (!data) return { filteredBat: [], filteredBowl: [] }
    const [sy, ey] = seasonRange
    const batAgg = new Map()
    const bowlAgg = new Map()

    for (let i = 0; i < data.seasons.length; i++) {
      const r = data.seasons[i]
      if (r.y < sy || r.y > ey) continue
      if (selectedTeam !== 'ALL' && r.t !== selectedTeam) continue
      if (selectedRole !== 'ALL' && roleMap.get(r.p) !== selectedRole) continue

      if (r.bi > 0) {
        let b = batAgg.get(r.p)
        if (!b) {
          b = { name: r.p, teamCode: r.t, matches: 0, inns: 0, no: 0, outs: 0, runs: 0, balls: 0, f4: 0, f6: 0, hs: 0, f50: 0, f100: 0 }
          batAgg.set(r.p, b)
        }
        b.teamCode = r.t
        b.matches += r.m
        b.inns += r.bi
        b.no += r.no
        b.outs += r.o
        b.runs += r.r
        b.balls += r.bf
        b.f4 += r.f4
        b.f6 += r.f6
        b.f50 += r.f50
        b.f100 += r.f100
        if (r.hs > b.hs) b.hs = r.hs
      }

      if (r.wi > 0) {
        let w = bowlAgg.get(r.p)
        if (!w) {
          w = { name: r.p, teamCode: r.t, matches: 0, inns: 0, legalBalls: 0, rc: 0, wkts: 0, dots: 0, bbW: -1, bbRc: 9999 }
          bowlAgg.set(r.p, w)
        }
        w.teamCode = r.t
        w.matches += r.m
        w.inns += r.wi
        w.legalBalls += r.lb
        w.rc += r.rc
        w.wkts += r.w
        w.dots += r.d
        if (r.bb && r.bb !== '-') {
          const [bw, brc] = r.bb.split('/').map(Number)
          if (bw > w.bbW || (bw === w.bbW && brc < w.bbRc)) {
            w.bbW = bw
            w.bbRc = brc
          }
        }
      }
    }

    const batList = Array.from(batAgg.values()).map((b) => ({
      ...b,
      avg: safeDiv(b.runs, b.outs, 1, 2),
      sr: safeDiv(b.runs, b.balls, 100, 2),
      rank: null,
      denseRank: null,
    }))
    assignRanks(batList, 'runs', true)
    batList.sort((a, b) => b.runs - a.runs || (b.sr || 0) - (a.sr || 0))

    const bowlList = Array.from(bowlAgg.values()).map((w) => ({
      ...w,
      overs: fmtOvers(w.legalBalls),
      econ: safeDiv(w.rc, w.legalBalls, 6, 2),
      avg: safeDiv(w.rc, w.wkts, 1, 2),
      sr: safeDiv(w.legalBalls, w.wkts, 1, 2),
      best: w.bbW >= 0 ? `${w.bbW}/${w.bbRc}` : '-',
      rank: null,
      denseRank: null,
    }))
    assignRanks(bowlList, 'wkts', true)
    bowlList.sort((a, b) => b.wkts - a.wkts || (a.econ || 99) - (b.econ || 99))

    return { filteredBat: batList, filteredBowl: bowlList }
  }, [data, seasonRange, selectedTeam, selectedRole, roleMap])

  const handleLoadInVersus = (playerName) => {
    if (playerName !== playerAName) {
      setPlayerBName(playerAName)
      setPlayerAName(playerName)
    }
    setActivePlayer(null)
    setActiveTab('versus')
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center">
        <div className="glass-card rounded-2xl p-8 max-w-md border border-rose-500/40">
          <div className="font-display text-2xl font-bold text-rose-400 mb-2">
            Failed to Load CreaseIQ Data
          </div>
          <p className="text-xs text-slate-400 mb-4">{error}</p>
          <p className="text-[11px] font-mono text-slate-500">
            Run <span className="text-slate-200">python pipeline/build_data.py</span> to rebuild JSON bundles.
          </p>
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <div className="w-12 h-12 rounded-2xl border-2 border-[#14F1C6]/30 border-t-[#14F1C6] animate-spin" />
        <div className="font-display text-xl tracking-[0.2em] text-slate-300 uppercase">
          Booting CreaseIQ Telemetry…
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col">
      <TopBar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        players={data.players}
        onSelectPlayer={setActivePlayer}
        seasons={data.summary.totals.seasons}
        seasonRange={seasonRange}
        setSeasonRange={setSeasonRange}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'pulse' && (
          <PulseOverview
            summary={data.summary}
            players={data.players}
            filteredBat={filteredBat}
            filteredBowl={filteredBowl}
            seasonRange={seasonRange}
            onSelectPlayer={setActivePlayer}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'leaderboards' && (
          <LeaderboardMatrix
            players={data.players}
            filteredBat={filteredBat}
            filteredBowl={filteredBowl}
            selectedTeam={selectedTeam}
            setSelectedTeam={setSelectedTeam}
            selectedRole={selectedRole}
            setSelectedRole={setSelectedRole}
            teams={teamCodes}
            seasonRange={seasonRange}
            onSelectPlayer={setActivePlayer}
          />
        )}

        {activeTab === 'lab' && (
          <PhaseMatchupLab
            players={data.players}
            matchups={data.matchups}
            venues={data.venues}
            summary={data.summary}
            onSelectPlayer={setActivePlayer}
          />
        )}

        {activeTab === 'versus' && (
          <VersusArena
            players={data.players}
            seasonRows={data.seasons}
            matchups={data.matchups}
            playerAName={playerAName}
            setPlayerAName={setPlayerAName}
            playerBName={playerBName}
            setPlayerBName={setPlayerBName}
            onSelectPlayer={setActivePlayer}
          />
        )}

        {activeTab === 'audit' && <AuditVault verification={data.verification} />}
      </main>

      <footer className="border-t border-slate-800/70 py-4 px-6 mt-8">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <div>
            <span className="font-display font-bold text-slate-300 tracking-wider">CREASEIQ</span>{' '}
            • IPL Tactical Analytics Studio (2008–2026)
          </div>
          <div className="font-mono">
            {data.summary.totals.matches.toLocaleString()} matches •{' '}
            {data.summary.totals.deliveries.toLocaleString()} balls • SQLite Star Schema + React/Recharts
          </div>
        </div>
      </footer>

      <PlayerDrawer
        player={activePlayer}
        seasonRows={data.seasons}
        onClose={() => setActivePlayer(null)}
        onCompare={handleLoadInVersus}
      />
    </div>
  )
}
