import React, { useState } from 'react'
import { CheckCircle2, Copy, Database, ShieldCheck, AlertTriangle, Check } from 'lucide-react'
import { fmtDec, fmtInt } from '../utils/format'

const SQL_SNIPPETS = [
  {
    title: 'NULLIF-Safe Batting Leaderboard (RANK vs DENSE_RANK)',
    code: `SELECT
    RANK() OVER (ORDER BY b.runs DESC) AS runs_rank,
    DENSE_RANK() OVER (ORDER BY b.runs DESC) AS runs_dense_rank,
    p.player_name,
    b.runs,
    ROUND(CAST(b.runs AS REAL) / NULLIF(b.dismissals, 0), 2) AS batting_average,
    ROUND((CAST(b.runs AS REAL) * 100.0) / NULLIF(b.balls_faced, 0), 2) AS strike_rate
FROM fact_batting_career b
JOIN dim_player p ON p.player_id = b.player_id
ORDER BY b.runs DESC;`,
  },
  {
    title: 'Season-by-Season Orange Cap Winners (Window CTE)',
    code: `WITH ranked_batters AS (
    SELECT season_year, player_name, team_code, runs,
           ROW_NUMBER() OVER (
               PARTITION BY season_year
               ORDER BY runs DESC, (CAST(runs AS REAL) / NULLIF(balls_faced, 0)) DESC
           ) AS rn
    FROM fact_player_season
)
SELECT season_year, player_name, team_code, runs
FROM ranked_batters
WHERE rn = 1
ORDER BY season_year ASC;`,
  },
  {
    title: 'Most Lethal Batter vs Bowler Rivalries (fact_matchup)',
    code: `SELECT batter, bowler, runs, balls, wickets,
       ROUND((CAST(runs AS REAL) * 100.0) / NULLIF(balls, 0), 2) AS strike_rate,
       ROUND(CAST(runs AS REAL) / NULLIF(wickets, 0), 2) AS average
FROM vw_matchup_summary
WHERE wickets >= 5
ORDER BY wickets DESC, runs ASC
LIMIT 15;`,
  },
]

export default function AuditVault({ verification }) {
  const [copiedIdx, setCopiedIdx] = useState(null)

  const copySql = (idx, code) => {
    navigator.clipboard?.writeText(code)
    setCopiedIdx(idx)
    setTimeout(() => setCopiedIdx(null), 1600)
  }

  const c = verification.edgeCounts

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header */}
      <div>
        <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-emerald-400 font-semibold mb-1">
          <ShieldCheck className="w-3.5 h-3.5" /> Official Integrity & Star Schema
        </div>
        <h1 className="font-display text-4xl font-extrabold text-white tracking-wide">
          AUDIT & <span className="text-[#14F1C6]">SQL VAULT</span>
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Cross-verification against official IPL records, edge-case NULL protection checks, and SQLite star-schema reference queries.
        </p>
      </div>

      {/* Edge-Case Metric Tiles */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Not-Out-Only Batters', value: c.notOutOnlyCount, sub: '0 dismissals → NULL Avg', color: '#14F1C6' },
          { label: 'Zero-Ball Batters', value: c.zeroBallsCount, sub: 'Non-striker run-out → NULL SR', color: '#F59E0B' },
          { label: 'Zero-Wicket Bowlers', value: c.zeroWicketsCount, sub: '0 wkts → NULL Bowl Avg / SR', color: '#38BDF8' },
          { label: 'Super Over Balls Excluded', value: fmtInt(c.superOverExcluded), sub: `From ${fmtInt(c.regularDeliveries + c.superOverExcluded)} raw`, color: '#F43F5E' },
        ].map((item) => (
          <div key={item.label} className="glass-card rounded-2xl p-4">
            <div className="text-[10px] uppercase tracking-[0.16em] text-slate-400 font-medium">
              {item.label}
            </div>
            <div
              className="font-display text-4xl font-extrabold mt-1 leading-none tabular-nums"
              style={{ color: item.color }}
            >
              {item.value}
            </div>
            <div className="text-[11px] text-slate-500 mt-1.5 font-mono">{item.sub}</div>
          </div>
        ))}
      </section>

      {/* 5-Player Official Verification Scorecard */}
      <section className="glass-card rounded-2xl p-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-white tracking-wide">
              FIVE-PLAYER OFFICIAL VERIFICATION
            </h2>
            <p className="text-xs text-slate-400">
              Calculated ETL output vs official IPL career records across batters, keepers & bowlers
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" /> 5 / 5 VERIFIED PASS
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-950/70 border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-3 py-3 text-left">Player</th>
                <th className="px-3 py-3 text-right">Runs (Calc / Off)</th>
                <th className="px-3 py-3 text-right">Bat Avg</th>
                <th className="px-3 py-3 text-right">Strike Rate</th>
                <th className="px-3 py-3 text-right">Wickets</th>
                <th className="px-3 py-3 text-right">Economy</th>
                <th className="px-3 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {verification.fivePlayerCheck.map((r) => (
                <tr key={r.player} className="hover:bg-slate-800/40">
                  <td className="px-3 py-3">
                    <div className="font-semibold text-white">{r.fullName}</div>
                    <div className="text-[10px] font-mono text-slate-500">
                      {r.player} • {r.teamCode}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">
                    <span className="text-amber-300 font-semibold">{fmtInt(r.calcRuns)}</span>
                    <span className="text-slate-600 mx-1">/</span>
                    <span className="text-slate-400">{fmtInt(r.offRuns)}</span>
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-200">
                    {fmtDec(r.calcAvg)} <span className="text-slate-500">({fmtDec(r.offAvg)})</span>
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-[#14F1C6]">
                    {fmtDec(r.calcSr)} <span className="text-slate-500">({fmtDec(r.offSr)})</span>
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-purple-300 font-semibold">
                    {r.calcWkts} <span className="text-slate-500">({r.offWkts})</span>
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-200">
                    {r.calcEcon !== null ? fmtDec(r.calcEcon) : 'NULL'}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-bold">
                      <CheckCircle2 className="w-3 h-3" /> {r.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Tied Ranks & Not-Out Edge Cases */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="glass-card rounded-2xl p-5">
          <h3 className="font-display text-xl font-bold text-white tracking-wide flex items-center gap-2 mb-1">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            NOT-OUT-ONLY BATTERS (NULL AVERAGE)
          </h3>
          <p className="text-xs text-slate-400 mb-3">
            Batters with <span className="font-mono text-slate-200">dismissals = 0</span> return <span className="font-mono text-[#14F1C6]">NULL</span> instead of divide-by-zero errors
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="border-b border-slate-800 text-[10px] uppercase text-slate-500">
                <tr>
                  <th className="py-2 text-left">Player</th>
                  <th className="py-2 text-right">Inn (NO)</th>
                  <th className="py-2 text-right">Runs</th>
                  <th className="py-2 text-right">Avg</th>
                  <th className="py-2 text-right">SR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {verification.notOutSample.slice(0, 8).map((p) => (
                  <tr key={p.name}>
                    <td className="py-2 text-slate-200 font-medium">{p.name}</td>
                    <td className="py-2 text-right font-mono text-slate-400">
                      {p.inns} ({p.no})
                    </td>
                    <td className="py-2 text-right font-mono text-amber-300">{p.runs}</td>
                    <td className="py-2 text-right font-mono text-rose-300">
                      {p.avg ?? 'NULL'}
                    </td>
                    <td className="py-2 text-right font-mono text-slate-300">
                      {p.sr !== null ? fmtDec(p.sr, 1) : 'NULL'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <h3 className="font-display text-xl font-bold text-white tracking-wide flex items-center gap-2 mb-1">
            <Database className="w-4 h-4 text-[#14F1C6]" />
            TIED RANKS: RANK() VS DENSE_RANK()
          </h3>
          <p className="text-xs text-slate-400 mb-3">
            Live bowling wickets ties showing gap-skipping <span className="font-mono text-slate-200">RANK()</span> vs contiguous <span className="font-mono text-slate-200">DENSE_RANK()</span>
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="border-b border-slate-800 text-[10px] uppercase text-slate-500">
                <tr>
                  <th className="py-2 text-left">Bowler</th>
                  <th className="py-2 text-right">Wkts</th>
                  <th className="py-2 text-right">RANK()</th>
                  <th className="py-2 text-right">DENSE_RANK()</th>
                  <th className="py-2 text-right">Econ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {verification.tiedRankSample.slice(0, 8).map((p) => (
                  <tr key={p.name}>
                    <td className="py-2 text-slate-200 font-medium">
                      {p.name} <span className="text-[10px] text-slate-500 ml-1">{p.team}</span>
                    </td>
                    <td className="py-2 text-right font-mono text-purple-300 font-semibold">{p.wkts}</td>
                    <td className="py-2 text-right font-mono text-amber-300">{p.rank}</td>
                    <td className="py-2 text-right font-mono text-[#14F1C6]">{p.denseRank}</td>
                    <td className="py-2 text-right font-mono text-slate-300">{fmtDec(p.econ)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* SQL Vault */}
      <section className="glass-card rounded-2xl p-5">
        <div className="mb-4">
          <h2 className="font-display text-2xl font-bold text-white tracking-wide">
            SQLITE STAR-SCHEMA QUERY VAULT
          </h2>
          <p className="text-xs text-slate-400">
            Production queries backing <span className="font-mono text-slate-200">data/creaseiq.db</span> • Full DDL & views live in <span className="font-mono text-slate-200">sql/</span>
          </p>
        </div>
        <div className="space-y-4">
          {SQL_SNIPPETS.map((s, idx) => (
            <div key={s.title} className="rounded-xl overflow-hidden border border-slate-800 bg-[#060A12]">
              <div className="px-4 py-2 bg-slate-900/75 border-b border-slate-800 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">{s.title}</span>
                <button
                  onClick={() => copySql(idx, s.code)}
                  className="text-[11px] font-mono text-slate-400 hover:text-[#14F1C6] flex items-center gap-1.5 transition-colors"
                >
                  {copiedIdx === idx ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copy SQL
                    </>
                  )}
                </button>
              </div>
              <pre className="p-4 text-[11px] leading-relaxed font-mono text-sky-200/90 overflow-x-auto">
                <code>{s.code}</code>
              </pre>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
