-- CreaseIQ Core Analytical SQL Queries
-- Demonstrates GROUP BY, RANK(), DENSE_RANK(), NULLIF(), CTEs, and edge-case auditing

-- 1. Top 10 Run Scorers with NULLIF-safe Average & Strike Rate
SELECT
    runs_rank,
    runs_dense_rank,
    player_name,
    primary_team,
    runs,
    batting_average,
    strike_rate,
    fours,
    sixes
FROM vw_batting_leaderboard
ORDER BY runs DESC, strike_rate DESC
LIMIT 10;

-- 2. Top 10 Wicket Takers showing tied RANK() vs DENSE_RANK()
SELECT
    wickets_rank,
    wickets_dense_rank,
    player_name,
    primary_team,
    overs,
    wickets,
    economy_rate,
    bowling_average
FROM vw_bowling_leaderboard
ORDER BY wickets DESC, economy_rate ASC
LIMIT 15;

-- 3. Official 5-Player Verification Snapshot
SELECT
    p.player_name,
    p.full_name,
    b.runs,
    ROUND(CAST(b.runs AS REAL) / NULLIF(b.dismissals, 0), 2) AS batting_average,
    ROUND((CAST(b.runs AS REAL) * 100.0) / NULLIF(b.balls_faced, 0), 2) AS strike_rate,
    COALESCE(w.wickets, 0) AS wickets,
    ROUND((CAST(w.runs_conceded AS REAL) * 6.0) / NULLIF(w.legal_balls, 0), 2) AS economy_rate
FROM dim_player p
LEFT JOIN fact_batting_career b ON b.player_id = p.player_id
LEFT JOIN fact_bowling_career w ON w.player_id = p.player_id
WHERE p.player_name IN ('V Kohli', 'RG Sharma', 'MS Dhoni', 'YS Chahal', 'JJ Bumrah')
ORDER BY b.runs DESC;

-- 4. Season-by-Season Orange Cap Winners (Window Function)
WITH ranked_batters AS (
    SELECT
        season_year,
        player_name,
        team_code,
        runs,
        ROUND((CAST(runs AS REAL) * 100.0) / NULLIF(balls_faced, 0), 2) AS strike_rate,
        ROW_NUMBER() OVER (
            PARTITION BY season_year
            ORDER BY runs DESC, (CAST(runs AS REAL) / NULLIF(balls_faced, 0)) DESC
        ) AS rn
    FROM fact_player_season
)
SELECT season_year, player_name, team_code, runs, strike_rate
FROM ranked_batters
WHERE rn = 1
ORDER BY season_year ASC;

-- 5. Iconic Batter vs Bowler Rivalries (Most Wickets in H2H Matchups)
SELECT batter, bowler, runs, balls, wickets, strike_rate, average
FROM vw_matchup_summary
WHERE wickets >= 5
ORDER BY wickets DESC, runs ASC
LIMIT 15;

-- 6. Edge-Case Audit: Not-Out-Only Batters & Zero-Ball Batters
SELECT
    SUM(CASE WHEN dismissals = 0 THEN 1 ELSE 0 END) AS not_out_only_batters,
    SUM(CASE WHEN balls_faced = 0 THEN 1 ELSE 0 END) AS zero_balls_faced_batters
FROM fact_batting_career;

SELECT
    SUM(CASE WHEN wickets = 0 THEN 1 ELSE 0 END) AS zero_wicket_bowlers
FROM fact_bowling_career;
