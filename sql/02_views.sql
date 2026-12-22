-- CreaseIQ Reporting Views

CREATE VIEW IF NOT EXISTS vw_batting_leaderboard AS
SELECT
    p.player_name,
    p.full_name,
    p.primary_team,
    p.primary_role,
    b.innings,
    b.not_outs,
    b.dismissals,
    b.runs,
    b.balls_faced,
    b.highest_score,
    b.fours,
    b.sixes,
    b.fifties,
    b.hundreds,
    ROUND(CAST(b.runs AS REAL) / NULLIF(b.dismissals, 0), 2) AS batting_average,
    ROUND((CAST(b.runs AS REAL) * 100.0) / NULLIF(b.balls_faced, 0), 2) AS strike_rate,
    RANK() OVER (ORDER BY b.runs DESC) AS runs_rank,
    DENSE_RANK() OVER (ORDER BY b.runs DESC) AS runs_dense_rank
FROM fact_batting_career b
JOIN dim_player p ON p.player_id = b.player_id;

CREATE VIEW IF NOT EXISTS vw_bowling_leaderboard AS
SELECT
    p.player_name,
    p.full_name,
    p.primary_team,
    w.innings,
    w.overs,
    w.runs_conceded,
    w.wickets,
    w.dot_balls,
    ROUND(CAST(w.runs_conceded AS REAL) / NULLIF(w.wickets, 0), 2) AS bowling_average,
    ROUND((CAST(w.runs_conceded AS REAL) * 6.0) / NULLIF(w.legal_balls, 0), 2) AS economy_rate,
    ROUND(CAST(w.legal_balls AS REAL) / NULLIF(w.wickets, 0), 2) AS bowling_strike_rate,
    RANK() OVER (ORDER BY w.wickets DESC) AS wickets_rank,
    DENSE_RANK() OVER (ORDER BY w.wickets DESC) AS wickets_dense_rank
FROM fact_bowling_career w
JOIN dim_player p ON p.player_id = w.player_id;

CREATE VIEW IF NOT EXISTS vw_matchup_summary AS
SELECT
    batter,
    bowler,
    runs,
    balls,
    wickets,
    fours,
    sixes,
    dots,
    ROUND((CAST(runs AS REAL) * 100.0) / NULLIF(balls, 0), 2) AS strike_rate,
    ROUND(CAST(runs AS REAL) / NULLIF(wickets, 0), 2) AS average,
    ROUND((CAST(dots AS REAL) * 100.0) / NULLIF(balls, 0), 1) AS dot_pct
FROM fact_matchup
WHERE balls >= 18;
