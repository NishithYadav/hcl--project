-- CreaseIQ — IPL Tactical Analytics Studio
-- Star Schema Reference DDL (SQLite / ANSI SQL compatible)

CREATE TABLE IF NOT EXISTS dim_player (
    player_id       INTEGER PRIMARY KEY,
    player_name     TEXT UNIQUE NOT NULL,
    full_name       TEXT NOT NULL,
    primary_role    TEXT NOT NULL,
    primary_team    TEXT NOT NULL,
    image_url       TEXT
);

CREATE TABLE IF NOT EXISTS dim_team (
    team_code       TEXT PRIMARY KEY,
    team_name       TEXT NOT NULL,
    is_active       INTEGER NOT NULL,
    titles          INTEGER NOT NULL,
    matches_played  INTEGER NOT NULL,
    wins            INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS dim_season (
    season_year     INTEGER PRIMARY KEY,
    matches         INTEGER NOT NULL,
    total_runs      INTEGER NOT NULL,
    total_sixes     INTEGER NOT NULL,
    total_wickets   INTEGER NOT NULL,
    avg_rpo         REAL
);

CREATE TABLE IF NOT EXISTS dim_match (
    match_id        TEXT PRIMARY KEY,
    season_year     INTEGER NOT NULL,
    match_date      TEXT,
    venue           TEXT,
    city            TEXT,
    match_type      TEXT,
    team1           TEXT,
    team2           TEXT,
    winner          TEXT,
    result          TEXT,
    player_of_match TEXT,
    FOREIGN KEY (season_year) REFERENCES dim_season(season_year)
);

CREATE TABLE IF NOT EXISTS fact_batting_career (
    player_id       INTEGER PRIMARY KEY,
    innings         INTEGER NOT NULL,
    not_outs        INTEGER NOT NULL,
    dismissals      INTEGER NOT NULL,
    runs            INTEGER NOT NULL,
    balls_faced     INTEGER NOT NULL,
    highest_score   INTEGER NOT NULL,
    fours           INTEGER NOT NULL,
    sixes           INTEGER NOT NULL,
    fifties         INTEGER NOT NULL,
    hundreds        INTEGER NOT NULL,
    batting_average REAL,
    strike_rate     REAL,
    boundary_pct    REAL,
    runs_rank       INTEGER,
    runs_dense_rank INTEGER,
    FOREIGN KEY (player_id) REFERENCES dim_player(player_id)
);

CREATE TABLE IF NOT EXISTS fact_bowling_career (
    player_id           INTEGER PRIMARY KEY,
    innings             INTEGER NOT NULL,
    legal_balls         INTEGER NOT NULL,
    overs               TEXT NOT NULL,
    runs_conceded       INTEGER NOT NULL,
    wickets             INTEGER NOT NULL,
    dot_balls           INTEGER NOT NULL,
    bowling_average     REAL,
    economy_rate        REAL,
    bowling_strike_rate REAL,
    wickets_rank        INTEGER,
    wickets_dense_rank  INTEGER,
    FOREIGN KEY (player_id) REFERENCES dim_player(player_id)
);

CREATE TABLE IF NOT EXISTS fact_player_season (
    season_year     INTEGER NOT NULL,
    player_name     TEXT NOT NULL,
    team_code       TEXT NOT NULL,
    matches         INTEGER NOT NULL,
    bat_innings     INTEGER NOT NULL,
    not_outs        INTEGER NOT NULL,
    dismissals      INTEGER NOT NULL,
    runs            INTEGER NOT NULL,
    balls_faced     INTEGER NOT NULL,
    fours           INTEGER NOT NULL,
    sixes           INTEGER NOT NULL,
    highest_score   INTEGER NOT NULL,
    bowl_innings    INTEGER NOT NULL,
    legal_balls     INTEGER NOT NULL,
    runs_conceded   INTEGER NOT NULL,
    wickets         INTEGER NOT NULL,
    PRIMARY KEY (season_year, player_name),
    FOREIGN KEY (season_year) REFERENCES dim_season(season_year)
);

CREATE TABLE IF NOT EXISTS fact_matchup (
    batter          TEXT NOT NULL,
    bowler          TEXT NOT NULL,
    runs            INTEGER NOT NULL,
    balls           INTEGER NOT NULL,
    wickets         INTEGER NOT NULL,
    fours           INTEGER NOT NULL,
    sixes           INTEGER NOT NULL,
    dots            INTEGER NOT NULL,
    PRIMARY KEY (batter, bowler)
);
