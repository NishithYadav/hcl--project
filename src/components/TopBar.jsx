import React, { useState, useMemo, useRef, useEffect } from 'react'
import {
  Activity,
  BarChart3,
  Crosshair,
  Swords,
  ShieldCheck,
  Search,
  X,
  CalendarRange,
} from 'lucide-react'
import PlayerAvatar from './PlayerAvatar'
import { getTeamColor } from '../utils/format'

const TABS = [
  { id: 'pulse', label: 'Pulse', icon: Activity },
  { id: 'leaderboards', label: 'Leaderboards', icon: BarChart3 },
  { id: 'lab', label: 'Phase & Matchup Lab', icon: Crosshair },
  { id: 'versus', label: 'Versus Arena', icon: Swords },
  { id: 'audit', label: 'Audit & SQL', icon: ShieldCheck },
]

export default function TopBar({
  activeTab,
  setActiveTab,
  players,
  onSelectPlayer,
  seasons,
  seasonRange,
  setSeasonRange,
}) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const searchRef = useRef(null)

  useEffect(() => {
    const onDocClick = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault()
        searchRef.current?.querySelector('input')?.focus()
      }
    }
    document.addEventListener('mousedown', onDocClick)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDocClick)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return players.slice(0, 6)
    return players
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.fullName.toLowerCase().includes(q) ||
          p.teamCode.toLowerCase().includes(q) ||
          p.team.toLowerCase().includes(q)
      )
      .slice(0, 8)
  }, [query, players])

  const minY = seasons[0] || 2008
  const maxY = seasons[seasons.length - 1] || 2026

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#080C14]/85 backdrop-blur-xl">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <button
          onClick={() => setActiveTab('pulse')}
          className="flex items-center gap-3 shrink-0 group text-left"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#14F1C6] to-[#0EA5E9] p-[1px] shadow-lg shadow-[#14F1C6]/15">
            <div className="w-full h-full rounded-[11px] bg-[#0B1120] flex items-center justify-center">
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
                <path
                  d="M4 18L9 13L13 16L20 7"
                  stroke="#14F1C6"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="20" cy="7" r="2.2" fill="#F59E0B" />
                <path d="M5 20H19" stroke="#334155" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
          <div className="leading-tight hidden sm:block">
            <div className="font-display text-2xl font-extrabold tracking-wide text-white flex items-center gap-1.5">
              CREASE<span className="text-[#14F1C6]">IQ</span>
            </div>
            <div className="text-[10px] uppercase tracking-[0.22em] text-slate-400 -mt-1">
              IPL Tactical Studio
            </div>
          </div>
        </button>

        {/* Nav Rail */}
        <nav className="hidden lg:flex items-center gap-1 p-1 rounded-xl bg-slate-900/75 border border-slate-800/80">
          {TABS.map((t) => {
            const Icon = t.icon
            const active = activeTab === t.id
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold tracking-wide transition-all ${
                  active
                    ? 'bg-[#14F1C6]/15 text-[#14F1C6] shadow-inner shadow-[#14F1C6]/20 border border-[#14F1C6]/35'
                    : 'text-slate-400 hover:text-slate-100 border border-transparent hover:bg-slate-800/50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            )
          })}
        </nav>

        {/* Right Controls: Season Filter + Instant Search */}
        <div className="flex items-center gap-2.5 flex-1 lg:flex-initial justify-end">
          {/* Season Window */}
          <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900/80 border border-slate-800/90 text-xs">
            <CalendarRange className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <select
              value={seasonRange[0]}
              onChange={(e) => {
                const v = Number(e.target.value)
                setSeasonRange([v, Math.max(v, seasonRange[1])])
              }}
              aria-label="Start season"
              className="bg-transparent text-slate-200 font-mono text-xs focus:outline-none cursor-pointer"
            >
              {seasons.map((y) => (
                <option key={y} value={y} className="bg-slate-900">
                  {y}
                </option>
              ))}
            </select>
            <span className="text-slate-600">—</span>
            <select
              value={seasonRange[1]}
              onChange={(e) => {
                const v = Number(e.target.value)
                setSeasonRange([Math.min(seasonRange[0], v), v])
              }}
              aria-label="End season"
              className="bg-transparent text-slate-200 font-mono text-xs focus:outline-none cursor-pointer"
            >
              {seasons.map((y) => (
                <option key={y} value={y} className="bg-slate-900">
                  {y}
                </option>
              ))}
            </select>
            {(seasonRange[0] !== minY || seasonRange[1] !== maxY) && (
              <button
                onClick={() => setSeasonRange([minY, maxY])}
                className="text-slate-500 hover:text-amber-400 ml-0.5"
                title="Reset season filter"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Search Box */}
          <div ref={searchRef} className="relative w-full max-w-[230px]">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900/90 border border-slate-700/70 focus-within:border-[#14F1C6]/60 transition-colors">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="text"
                value={query}
                onFocus={() => setOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setOpen(true)
                }}
                placeholder="Scout player…  (/)"
                className="w-full bg-transparent text-xs text-slate-100 placeholder-slate-500 focus:outline-none"
              />
              {query && (
                <button onClick={() => setQuery('')} className="text-slate-500 hover:text-slate-200">
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {open && (
              <div className="absolute right-0 mt-2 w-72 rounded-xl bg-[#0D1424] border border-slate-700/80 shadow-2xl shadow-black/60 overflow-hidden z-50">
                <div className="px-3 py-1.5 text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-800/80">
                  {query ? `Matches (${matches.length})` : 'Top Impact Players'}
                </div>
                {matches.length === 0 ? (
                  <div className="px-3 py-4 text-xs text-slate-500 text-center">No players found</div>
                ) : (
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/50">
                    {matches.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => {
                          onSelectPlayer(p)
                          setOpen(false)
                          setQuery('')
                        }}
                        className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-800/60 transition-colors text-left"
                      >
                        <PlayerAvatar
                          name={p.name}
                          fullName={p.fullName}
                          img={p.img}
                          teamCode={p.teamCode}
                          size="sm"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold text-slate-100 truncate">
                            {p.fullName}
                          </div>
                          <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                            <span style={{ color: getTeamColor(p.teamCode) }}>{p.teamCode}</span>
                            <span>•</span>
                            <span>{p.role}</span>
                          </div>
                        </div>
                        <div className="text-right font-mono">
                          <div className="text-[11px] font-semibold text-[#14F1C6] tabular-nums">
                            {p.impact}
                          </div>
                          <div className="text-[9px] text-slate-500">IDX</div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Nav */}
      <div className="lg:hidden flex overflow-x-auto gap-1 px-4 pb-2.5 no-scrollbar">
        {TABS.map((t) => {
          const Icon = t.icon
          const active = activeTab === t.id
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold shrink-0 transition-all ${
                active
                  ? 'bg-[#14F1C6]/15 text-[#14F1C6] border border-[#14F1C6]/35'
                  : 'text-slate-400 border border-slate-800 bg-slate-900/50'
              }`}
            >
              <Icon className="w-3 h-3" />
              {t.label}
            </button>
          )
        })}
      </div>
    </header>
  )
}
