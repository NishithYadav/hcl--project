# CreaseIQ — IPL Tactical Analytics Studio

A modern, end-to-end **IPL Player Performance & Tactical Analytics Suite** covering **2008–2026** (1,243 matches, 295,557 regular-innings deliveries, 806 players).

Built with a **zero-dependency Python ETL pipeline + SQLite Star Schema + React/Vite/Tailwind/Recharts** broadcast-grade dark stadium interface.

## Highlights
- **Pulse Overview**: Era scoring velocity (average 1st-innings par & boundary %), Intent vs Consistency interactive scatter quadrant, league phase pulse (Powerplay / Middle / Death), and normalized franchise dominance table.
- **Leaderboard Matrix**: Sortable multi-season Batting, Bowling, and All-Rounder rankings with live `RANK()` vs `DENSE_RANK()` tie handling, qualification sliders, instant search, and one-click CSV export.
- **Phase & Matchup Lab**: Powerplay (1–6), Middle (7–15), and Death (16–20) leaders, direct **Batter vs Bowler ball-by-ball rivalry lookup** (4,045 duels in UI, 31,370 in SQLite), stadium scoring profiles, and dismissal mode breakdown.
- **Versus Arena**: Head-to-head scouting radar, mirrored Tale of the Tape divergence bars, direct IPL encounter callout, and season-by-season trajectory duel.
- **Audit & SQL Vault**: Official 5-player verification scorecard (`5/5 PASS`), edge-case `NULL` guards (not-out-only batters, zero-ball batters, zero-wicket bowlers, Super Over exclusions), tied-rank demos, and copyable SQLite queries.
- **Scouting Report Drawer**: Click any player row, dot, or bar anywhere in the app to open a slide-over tactical profile with Impact Index ring, phase splits, setting vs chasing stats, and season bars.

## Project Structure
```text
CreaseIQ/
├── pipeline/
│   └── build_data.py          # Zero-dependency Python ETL -> SQLite + JSON
├── sql/
│   ├── 01_schema.sql          # Star schema DDL (dims + facts)
│   ├── 02_views.sql           # NULLIF-safe ranking & matchup views
│   └── 03_analytics_queries.sql # Analytical SQL showcase queries
├── tests/
│   └── test_creaseiq.py       # Automated data, edge-case & SQL checks
├── data/
│   ├── raw/                   # Raw matches.csv, deliveries.csv, player_metadata.csv
│   └── creaseiq.db            # Built SQLite star-schema database
├── public/data/               # Compact pre-aggregated JSON payloads for UI
└── src/                       # React + Tailwind + Recharts frontend
    ├── components/            # TopBar, PlayerAvatar, PlayerDrawer
    ├── views/                 # PulseOverview, LeaderboardMatrix, PhaseMatchupLab, VersusArena, AuditVault
    └── utils/                 # Formatting, team colors, CSV export helpers
```

## Quickstart
1. **Run the Python ETL & Verification Tests** (already prebuilt!):
   ```powershell
   python pipeline/build_data.py
   python -m unittest tests/test_creaseiq.py -v
   ```
2. **Start the Interactive Dashboard**:
   ```powershell
   npm install
   npm run dev
   ```
3. **Production Build**:
   ```powershell
   npm run build
   ```
