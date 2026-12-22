"""
CreaseIQ — IPL Tactical Analytics Studio
Zero-dependency Python ETL pipeline that processes raw IPL match & ball-by-ball CSVs
into:
  1. A normalized SQLite star-schema database (data/creaseiq.db)
  2. Compact pre-aggregated JSON payloads for the React frontend (public/data/*.json)
  3. Data quality & 5-player official verification metrics
"""

from __future__ import annotations

import csv
import json
import math
import sqlite3
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
DB_PATH = ROOT / "data" / "creaseiq.db"
OUT_DIR = ROOT / "public" / "data"

TEAM_NAME_MAP = {
    "Royal Challengers Bangalore": "Royal Challengers Bengaluru",
    "Delhi Daredevils": "Delhi Capitals",
    "Kings XI Punjab": "Punjab Kings",
    "Rising Pune Supergiants": "Rising Pune Supergiant",
}

TEAM_META = {
    "Chennai Super Kings": {"code": "CSK", "active": True, "color": "#F59E0B", "accent": "#FEF08A"},
    "Deccan Chargers": {"code": "DCH", "active": False, "color": "#64748B", "accent": "#94A3B8"},
    "Delhi Capitals": {"code": "DC", "active": True, "color": "#38BDF8", "accent": "#F43F5E"},
    "Gujarat Lions": {"code": "GL", "active": False, "color": "#FB923C", "accent": "#FED7AA"},
    "Gujarat Titans": {"code": "GT", "active": True, "color": "#2DD4BF", "accent": "#99F6E4"},
    "Kochi Tuskers Kerala": {"code": "KTK", "active": False, "color": "#C084FC", "accent": "#E9D5FF"},
    "Kolkata Knight Riders": {"code": "KKR", "active": True, "color": "#A78BFA", "accent": "#F59E0B"},
    "Lucknow Super Giants": {"code": "LSG", "active": True, "color": "#22D3EE", "accent": "#A5F3FC"},
    "Mumbai Indians": {"code": "MI", "active": True, "color": "#3B82F6", "accent": "#FBBF24"},
    "Pune Warriors": {"code": "PW", "active": False, "color": "#94A3B8", "accent": "#CBD5E1"},
    "Punjab Kings": {"code": "PBKS", "active": True, "color": "#F43F5E", "accent": "#FECDD3"},
    "Rajasthan Royals": {"code": "RR", "active": True, "color": "#EC4899", "accent": "#93C5FD"},
    "Rising Pune Supergiant": {"code": "RPS", "active": False, "color": "#A855F7", "accent": "#D8B4FE"},
    "Royal Challengers Bengaluru": {"code": "RCB", "active": True, "color": "#EF4444", "accent": "#F59E0B"},
    "Sunrisers Hyderabad": {"code": "SRH", "active": True, "color": "#F97316", "accent": "#FDBA74"},
}

NON_BOWLER_DISMISSALS = {
    "run out",
    "retired hurt",
    "retired out",
    "obstructing the field",
}

OFFICIAL_FIVE = [
    {"player_name": "V Kohli", "full_name": "Virat Kohli", "runs": 9336, "bat_avg": 40.42, "sr": 134.80, "wkts": 4, "econ": 8.80},
    {"player_name": "RG Sharma", "full_name": "Rohit Sharma", "runs": 7329, "bat_avg": 29.91, "sr": 132.92, "wkts": 15, "econ": 8.02},
    {"player_name": "MS Dhoni", "full_name": "MS Dhoni", "runs": 5439, "bat_avg": 38.30, "sr": 137.45, "wkts": 0, "econ": None},
    {"player_name": "YS Chahal", "full_name": "Yuzvendra Chahal", "runs": 37, "bat_avg": 5.29, "sr": 43.02, "wkts": 233, "econ": 8.05},
    {"player_name": "JJ Bumrah", "full_name": "Jasprit Bumrah", "runs": 75, "bat_avg": 9.38, "sr": 87.21, "wkts": 187, "econ": 7.34},
]

# Known broken/mismatched external Wikipedia images in raw metadata
IMAGE_BLOCKLIST_PLAYERS = {"AC Thomas"}


def norm_team(name: str) -> str:
    s = (name or "").strip()
    return TEAM_NAME_MAP.get(s, s)


def to_int(val: str) -> int:
    if not val:
        return 0
    try:
        return int(float(val))
    except ValueError:
        return 0


def safe_div(num: float, den: float, scale: float = 1.0, decimals: int = 2) -> float | None:
    if den is None or den <= 0:
        return None
    return round((num * scale) / den, decimals)


def fmt_overs(legal_balls: int) -> str:
    return f"{legal_balls // 6}.{legal_balls % 6}"


def phase_of_over(over_idx: int) -> str:
    if over_idx <= 5:
        return "pp"
    if over_idx <= 14:
        return "mid"
    return "death"


def parse_year(season_str: str, date_str: str) -> int:
    if date_str and len(date_str) >= 4 and date_str[:4].isdigit():
        return int(date_str[:4])
    for i in range(len(season_str) - 3):
        chunk = season_str[i : i + 4]
        if chunk.isdigit():
            return int(chunk)
    return 0


def clean_venue_name(venue: str) -> str:
    v = (venue or "Unknown").strip()
    if "," in v:
        parts = [p.strip() for p in v.split(",")]
        return parts[0]
    return v


def normalize_venue_canonical(venue: str) -> str:
    short = clean_venue_name(venue)
    mapping = {
        "Feroz Shah Kotla": "Arun Jaitley Stadium",
        "Punjab Cricket Association Stadium": "IS Bindra Stadium (Mohali)",
        "Punjab Cricket Association IS Bindra Stadium": "IS Bindra Stadium (Mohali)",
        "M.Chinnaswamy Stadium": "M Chinnaswamy Stadium",
        "MA Chidambaram Stadium": "MA Chidambaram Stadium",
        "Wankhede Stadium": "Wankhede Stadium",
        "Rajiv Gandhi International Stadium": "Rajiv Gandhi Intl Stadium",
        "Sardar Patel Stadium": "Narendra Modi Stadium",
        "Brabourne Stadium": "Brabourne Stadium",
        "Dr DY Patil Sports Academy": "DY Patil Sports Academy",
        "Subrata Roy Sahara Stadium": "MCA Stadium (Pune)",
        "Maharashtra Cricket Association Stadium": "MCA Stadium (Pune)",
        "Vidarbha Cricket Association Stadium": "VCA Stadium (Nagpur)",
        "Himachal Pradesh Cricket Association Stadium": "HPCA Stadium (Dharamsala)",
    }
    return mapping.get(short, short)


def assign_ranks(items: list[dict[str, Any]], key: str, rank_field: str, dense_field: str, desc: bool = True) -> None:
    """Assign SQL-equivalent RANK() and DENSE_RANK()."""
    sorted_items = sorted(items, key=lambda x: x[key], reverse=desc)
    prev_val = None
    rank = 0
    dense = 0
    for idx, item in enumerate(sorted_items, start=1):
        val = item[key]
        if val != prev_val:
            rank = idx
            dense += 1
            prev_val = val
        item[rank_field] = rank
        item[dense_field] = dense


def infer_role(runs: int, balls_faced: int, legal_balls: int, wickets: int) -> str:
    if wickets >= 20 and runs >= 500:
        return "All-Rounder"
    if legal_balls >= 240 and runs >= 350 and (wickets / max(1, runs / 100)) >= 2.2:
        return "All-Rounder"
    if runs >= 120 and wickets >= 10 and abs(balls_faced - legal_balls) <= max(balls_faced, legal_balls) * 0.55:
        return "All-Rounder"
    if legal_balls > balls_faced * 1.45 and legal_balls >= 60:
        return "Bowler"
    if runs >= 500 or balls_faced >= legal_balls:
        return "Batter"
    if wickets >= 1 or legal_balls >= 24:
        return "Bowler"
    return "Batter"


def compute_impact_score(
    runs: int,
    bat_avg: float | None,
    sr: float | None,
    wickets: int,
    econ: float | None,
    matches: int,
    fifties: int,
    hundreds: int,
) -> float:
    """Composite CreaseIQ Impact Index (0-100 scale, balanced across batters/bowlers/all-rounders)."""
    bat_volume = min(38.0, (runs / 7500.0) * 32.0 + math.log1p(runs) * 0.9)
    bat_quality = 0.0
    if runs >= 100:
        avg_part = min(14.0, ((bat_avg or 0.0) / 42.0) * 10.0)
        sr_part = min(14.0, (max(0.0, (sr or 0.0) - 95.0) / 70.0) * 12.0)
        milestone = min(8.0, fifties * 0.14 + hundreds * 0.9)
        bat_quality = avg_part + sr_part + milestone
    bat_score = bat_volume + bat_quality

    bowl_volume = min(38.0, (wickets / 190.0) * 32.0 + math.log1p(wickets) * 0.9)
    bowl_quality = 0.0
    if wickets >= 8:
        econ_part = min(18.0, max(0.0, (10.5 - (econ or 10.5)) / 4.2) * 18.0)
        bowl_quality = econ_part
    bowl_score = bowl_volume + bowl_quality

    longevity = min(10.0, math.log1p(matches) * 1.8)
    raw = max(bat_score, bowl_score) + 0.34 * min(bat_score, bowl_score) + longevity
    return round(min(99.5, max(5.0, raw)), 1)


def main() -> None:
    print("CreaseIQ ETL Pipeline — starting...")
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)

    # 1. Load Player Metadata
    player_meta: dict[str, dict[str, str]] = {}
    with (RAW_DIR / "player_metadata.csv").open(encoding="utf-8") as f:
        for row in csv.DictReader(f):
            p = row["player_name"].strip()
            img = (row.get("image_url") or "").strip()
            if p in IMAGE_BLOCKLIST_PLAYERS:
                img = ""
            player_meta[p] = {
                "full_name": (row.get("full_name") or p).strip(),
                "image_url": img,
            }

    # 2. Load Matches
    matches: dict[str, dict[str, Any]] = {}
    season_set: set[int] = set()
    team_wins_season: dict[tuple[int, str], int] = defaultdict(int)
    team_matches_season: dict[tuple[int, str], int] = defaultdict(int)
    team_toss_wins: Counter[str] = Counter()
    team_toss_and_match_wins: Counter[str] = Counter()
    team_titles: Counter[str] = Counter()
    venue_matches: dict[str, dict[str, Any]] = defaultdict(
        lambda: {
            "matches": 0,
            "cities": Counter(),
            "chase_wins": 0,
            "defend_wins": 0,
            "toss_field_wins": 0,
            "inn1_runs": 0,
            "inn1_count": 0,
            "inn2_runs": 0,
            "inn2_count": 0,
            "fours": 0,
            "sixes": 0,
            "balls": 0,
            "wickets": 0,
            "teams_hosted": Counter(),
        }
    )

    with (RAW_DIR / "matches.csv").open(encoding="utf-8") as f:
        for row in csv.DictReader(f):
            mid = row["match_id"].strip()
            if mid in matches:
                continue
            yr = parse_year(row.get("season", ""), row.get("date", ""))
            season_set.add(yr)
            t1 = norm_team(row.get("team1", ""))
            t2 = norm_team(row.get("team2", ""))
            tw = norm_team(row.get("toss_winner", ""))
            winner = norm_team(row.get("winner", ""))
            res = (row.get("result") or "no result").strip().lower()
            mtype = (row.get("match_type") or "League").strip()
            venue_canon = normalize_venue_canonical(row.get("venue", ""))
            city = (row.get("city") or "Unknown").strip()
            pom = (row.get("player_of_match") or "").strip()
            mdate = (row.get("date") or "").strip()

            matches[mid] = {
                "match_id": mid,
                "season_year": yr,
                "season_label": (row.get("season") or str(yr)).strip(),
                "match_date": mdate,
                "city": city,
                "venue": venue_canon,
                "raw_venue": (row.get("venue") or "").strip(),
                "match_type": mtype,
                "team1": t1,
                "team2": t2,
                "toss_winner": tw,
                "toss_decision": (row.get("toss_decision") or "").strip().lower(),
                "winner": winner,
                "result": res,
                "player_of_match": pom,
                "super_over": (row.get("super_over") or "N").strip().upper(),
            }

            team_matches_season[(yr, t1)] += 1
            team_matches_season[(yr, t2)] += 1
            if winner:
                team_wins_season[(yr, winner)] += 1
            if tw:
                team_toss_wins[tw] += 1
                if winner == tw:
                    team_toss_and_match_wins[tw] += 1
            if mtype.lower() == "final" and winner:
                team_titles[winner] += 1

            vm = venue_matches[venue_canon]
            vm["matches"] += 1
            if city and city != "Unknown":
                vm["cities"][city] += 1
            if res == "wickets":
                vm["chase_wins"] += 1
            elif res == "runs":
                vm["defend_wins"] += 1
            if tw == winner and (row.get("toss_decision") or "").strip().lower() == "field":
                vm["toss_field_wins"] += 1
            vm["teams_hosted"][t1] += 1
            vm["teams_hosted"][t2] += 1

    # 3. Single-pass stream over deliveries.csv
    def empty_phase_bat() -> dict[str, int]:
        return {"runs": 0, "balls": 0, "fours": 0, "sixes": 0, "dots": 0, "outs": 0}

    def empty_phase_bowl() -> dict[str, int]:
        return {"runs": 0, "balls": 0, "wkts": 0, "dots": 0, "fours": 0, "sixes": 0}

    # Player-level accumulators
    all_players: set[str] = set()
    p_pom: Counter[str] = Counter()
    for m in matches.values():
        if m["player_of_match"]:
            p_pom[m["player_of_match"]] += 1

    # Per (match, player) batting & bowling
    bat_match: dict[tuple[str, str], dict[str, Any]] = {}
    bowl_match: dict[tuple[str, str], dict[str, Any]] = {}

    # Phase splits (career)
    p_phase_bat: dict[str, dict[str, dict[str, int]]] = defaultdict(
        lambda: {"pp": empty_phase_bat(), "mid": empty_phase_bat(), "death": empty_phase_bat()}
    )
    p_phase_bowl: dict[str, dict[str, dict[str, int]]] = defaultdict(
        lambda: {"pp": empty_phase_bowl(), "mid": empty_phase_bowl(), "death": empty_phase_bowl()}
    )

    # Innings splits (setting=1, chasing=2)
    p_inn_bat: dict[str, dict[str, dict[str, int]]] = defaultdict(
        lambda: {
            "1": {"runs": 0, "balls": 0, "outs": 0, "inns": 0},
            "2": {"runs": 0, "balls": 0, "outs": 0, "inns": 0},
        }
    )
    p_inn_bat_seen: set[tuple[str, str, int]] = set()

    # Dismissal kinds per batter & bowler
    p_bat_dismissals: dict[str, Counter[str]] = defaultdict(Counter)
    p_bowl_dismissals: dict[str, Counter[str]] = defaultdict(Counter)
    league_dismissals: Counter[str] = Counter()

    # Matchups (batter vs bowler)
    matchups: dict[tuple[str, str], dict[str, int]] = defaultdict(
        lambda: {"runs": 0, "balls": 0, "wkts": 0, "fours": 0, "sixes": 0, "dots": 0}
    )

    # League phase aggregates & season aggregates
    league_phase: dict[str, dict[str, int]] = {
        "pp": {"runs": 0, "balls": 0, "wkts": 0, "fours": 0, "sixes": 0, "dots": 0},
        "mid": {"runs": 0, "balls": 0, "wkts": 0, "fours": 0, "sixes": 0, "dots": 0},
        "death": {"runs": 0, "balls": 0, "wkts": 0, "fours": 0, "sixes": 0, "dots": 0},
    }
    season_totals: dict[int, dict[str, Any]] = defaultdict(
        lambda: {"runs": 0, "balls": 0, "fours": 0, "sixes": 0, "wkts": 0, "dots": 0, "matches": set(), "inn1_runs": 0, "inn1_count": 0}
    )
    match_inn_runs: dict[tuple[str, int], int] = defaultdict(int)
    match_inn_venue: dict[str, str] = {mid: m["venue"] for mid, m in matches.items()}

    # Track teams played by player
    p_teams: dict[str, Counter[str]] = defaultdict(Counter)
    p_matches_all: dict[str, set[str]] = defaultdict(set)
    p_seasons_all: dict[str, set[int]] = defaultdict(set)
    p_season_team_counts: dict[tuple[int, str], Counter[str]] = defaultdict(Counter)

    regular_deliveries = 0
    super_over_deliveries = 0

    with (RAW_DIR / "deliveries.csv").open(encoding="utf-8") as f:
        for row in csv.DictReader(f):
            is_so = (row.get("is_super_over") or "False").strip().lower() == "true"
            inning = to_int(row.get("inning", "0"))
            if is_so or inning not in (1, 2):
                super_over_deliveries += 1
                continue
            mid = row["match_id"].strip()
            m = matches.get(mid)
            if not m:
                continue
            regular_deliveries += 1

            yr = m["season_year"]
            over_idx = to_int(row.get("over", "0"))
            ph = phase_of_over(over_idx)

            batter = row["batter"].strip()
            bowler = row["bowler"].strip()
            bat_team = norm_team(row.get("batting_team", ""))
            bowl_team = norm_team(row.get("bowling_team", ""))
            bat_runs = to_int(row.get("batsman_runs", "0"))
            total_runs = to_int(row.get("total_runs", "0"))
            wide = to_int(row.get("wide_runs", "0"))
            noball = to_int(row.get("noball_runs", "0"))
            is_wkt = to_int(row.get("is_wicket", "0"))
            p_dis = (row.get("player_dismissed") or "").strip()
            dk = (row.get("dismissal_kind") or "").strip().lower()

            is_ball_faced = 1 if wide == 0 else 0
            is_legal = 1 if (wide == 0 and noball == 0) else 0
            conceded = bat_runs + wide + noball
            is_four = 1 if (bat_runs == 4 and is_ball_faced == 1) else 0
            is_six = 1 if (bat_runs == 6 and is_ball_faced == 1) else 0
            is_dot_bat = 1 if (is_ball_faced == 1 and bat_runs == 0) else 0
            is_dot_bowl = 1 if (is_legal == 1 and conceded == 0) else 0
            is_bowler_wkt = 1 if (is_wkt == 1 and dk not in NON_BOWLER_DISMISSALS and dk != "") else 0
            is_official_out = 1 if (is_wkt == 1 and p_dis and dk != "retired hurt" and dk != "") else 0

            # Track players & teams
            all_players.add(batter)
            all_players.add(bowler)
            p_teams[batter][bat_team] += 1
            p_teams[bowler][bowl_team] += 1
            p_matches_all[batter].add(mid)
            p_matches_all[bowler].add(mid)
            p_seasons_all[batter].add(yr)
            p_seasons_all[bowler].add(yr)
            p_season_team_counts[(yr, batter)][bat_team] += 1
            p_season_team_counts[(yr, bowler)][bowl_team] += 1

            # Match innings totals
            match_inn_runs[(mid, inning)] += total_runs

            # Venue & season totals
            vm = venue_matches[m["venue"]]
            vm["fours"] += is_four
            vm["sixes"] += is_six
            vm["balls"] += is_legal
            vm["wickets"] += is_wkt

            st = season_totals[yr]
            st["runs"] += total_runs
            st["balls"] += is_legal
            st["fours"] += is_four
            st["sixes"] += is_six
            st["wkts"] += is_wkt
            st["dots"] += is_dot_bowl
            st["matches"].add(mid)

            lp = league_phase[ph]
            lp["runs"] += total_runs
            lp["balls"] += is_legal
            lp["wkts"] += is_wkt
            lp["fours"] += is_four
            lp["sixes"] += is_six
            lp["dots"] += is_dot_bowl

            # Batting match record
            bk = (mid, batter)
            bm = bat_match.get(bk)
            if bm is None:
                bm = {"yr": yr, "team": bat_team, "opp": bowl_team, "runs": 0, "balls": 0, "fours": 0, "sixes": 0, "dots": 0, "out": 0}
                bat_match[bk] = bm
            bm["runs"] += bat_runs
            bm["balls"] += is_ball_faced
            bm["fours"] += is_four
            bm["sixes"] += is_six
            bm["dots"] += is_dot_bat

            # Batting phase
            pb = p_phase_bat[batter][ph]
            pb["runs"] += bat_runs
            pb["balls"] += is_ball_faced
            pb["fours"] += is_four
            pb["sixes"] += is_six
            pb["dots"] += is_dot_bat

            # Batting innings split (1st vs 2nd)
            inn_key = str(inning)
            if (mid, batter, inning) not in p_inn_bat_seen:
                p_inn_bat_seen.add((mid, batter, inning))
                p_inn_bat[batter][inn_key]["inns"] += 1
            p_inn_bat[batter][inn_key]["runs"] += bat_runs
            p_inn_bat[batter][inn_key]["balls"] += is_ball_faced

            # Bowling match record
            wk = (mid, bowler)
            wm = bowl_match.get(wk)
            if wm is None:
                wm = {"yr": yr, "team": bowl_team, "opp": bat_team, "balls": 0, "rc": 0, "wkts": 0, "dots": 0, "fours": 0, "sixes": 0}
                bowl_match[wk] = wm
            wm["balls"] += is_legal
            wm["rc"] += conceded
            wm["wkts"] += is_bowler_wkt
            wm["dots"] += is_dot_bowl
            wm["fours"] += is_four
            wm["sixes"] += is_six

            # Bowling phase
            pw = p_phase_bowl[bowler][ph]
            pw["runs"] += conceded
            pw["balls"] += is_legal
            pw["wkts"] += is_bowler_wkt
            pw["dots"] += is_dot_bowl
            pw["fours"] += is_four
            pw["sixes"] += is_six

            # Matchup (batter vs bowler)
            mu = matchups[(batter, bowler)]
            mu["runs"] += bat_runs
            mu["balls"] += is_ball_faced
            mu["wkts"] += is_bowler_wkt
            mu["fours"] += is_four
            mu["sixes"] += is_six
            mu["dots"] += is_dot_bat

            # Dismissals
            if is_wkt == 1 and dk:
                league_dismissals[dk] += 1
            if is_official_out == 1:
                all_players.add(p_dis)
                p_teams[p_dis][bat_team] += 0
                p_matches_all[p_dis].add(mid)
                p_seasons_all[p_dis].add(yr)
                dk_key = (mid, p_dis)
                dbm = bat_match.get(dk_key)
                if dbm is None:
                    # Non-striker run out without facing a ball!
                    dbm = {"yr": yr, "team": bat_team, "opp": bowl_team, "runs": 0, "balls": 0, "fours": 0, "sixes": 0, "dots": 0, "out": 0}
                    bat_match[dk_key] = dbm
                    p_season_team_counts[(yr, p_dis)][bat_team] += 0
                dbm["out"] = 1
                p_phase_bat[p_dis][ph]["outs"] += 1
                p_inn_bat[p_dis][inn_key]["outs"] += 1
                p_bat_dismissals[p_dis][dk] += 1
                if is_bowler_wkt == 1:
                    p_bowl_dismissals[bowler][dk] += 1

    # Populate venue & season 1st/2nd innings averages
    for (mid, inn), r in match_inn_runs.items():
        v = match_inn_venue[mid]
        vm = venue_matches[v]
        yr = matches[mid]["season_year"]
        if inn == 1:
            vm["inn1_runs"] += r
            vm["inn1_count"] += 1
            season_totals[yr]["inn1_runs"] += r
            season_totals[yr]["inn1_count"] += 1
        elif inn == 2:
            vm["inn2_runs"] += r
            vm["inn2_count"] += 1

    # 4. Aggregate Career & Season Player Stats
    p_bat: dict[str, dict[str, Any]] = defaultdict(
        lambda: {"inns": 0, "outs": 0, "not_outs": 0, "runs": 0, "balls": 0, "fours": 0, "sixes": 0, "dots": 0, "hs": 0, "hs_no": False, "fifties": 0, "hundreds": 0, "ducks": 0}
    )
    p_bowl: dict[str, dict[str, Any]] = defaultdict(
        lambda: {"inns": 0, "balls": 0, "rc": 0, "wkts": 0, "dots": 0, "fours": 0, "sixes": 0, "four_w": 0, "five_w": 0, "bb_w": -1, "bb_rc": 9999}
    )

    ps_agg: dict[tuple[int, str], dict[str, Any]] = defaultdict(
        lambda: {
            "matches": set(),
            "bat_inns": 0,
            "outs": 0,
            "not_outs": 0,
            "runs": 0,
            "balls": 0,
            "fours": 0,
            "sixes": 0,
            "hs": 0,
            "fifties": 0,
            "hundreds": 0,
            "bowl_inns": 0,
            "legal_balls": 0,
            "rc": 0,
            "wkts": 0,
            "dots": 0,
            "bb_w": -1,
            "bb_rc": 9999,
        }
    )

    for (mid, p), d in bat_match.items():
        yr = d["yr"]
        pb = p_bat[p]
        pb["inns"] += 1
        pb["outs"] += d["out"]
        pb["not_outs"] += 1 - d["out"]
        pb["runs"] += d["runs"]
        pb["balls"] += d["balls"]
        pb["fours"] += d["fours"]
        pb["sixes"] += d["sixes"]
        pb["dots"] += d["dots"]
        if d["runs"] > pb["hs"] or (d["runs"] == pb["hs"] and d["out"] == 0):
            pb["hs"] = d["runs"]
            pb["hs_no"] = d["out"] == 0
        if d["runs"] >= 100:
            pb["hundreds"] += 1
        elif d["runs"] >= 50:
            pb["fifties"] += 1
        elif d["runs"] == 0 and d["out"] == 1:
            pb["ducks"] += 1

        ps = ps_agg[(yr, p)]
        ps["matches"].add(mid)
        ps["bat_inns"] += 1
        ps["outs"] += d["out"]
        ps["not_outs"] += 1 - d["out"]
        ps["runs"] += d["runs"]
        ps["balls"] += d["balls"]
        ps["fours"] += d["fours"]
        ps["sixes"] += d["sixes"]
        if d["runs"] > ps["hs"]:
            ps["hs"] = d["runs"]
        if d["runs"] >= 100:
            ps["hundreds"] += 1
        elif d["runs"] >= 50:
            ps["fifties"] += 1

    for (mid, p), d in bowl_match.items():
        yr = d["yr"]
        pw = p_bowl[p]
        pw["inns"] += 1
        pw["balls"] += d["balls"]
        pw["rc"] += d["rc"]
        pw["wkts"] += d["wkts"]
        pw["dots"] += d["dots"]
        pw["fours"] += d["fours"]
        pw["sixes"] += d["sixes"]
        if d["wkts"] >= 5:
            pw["five_w"] += 1
        elif d["wkts"] >= 4:
            pw["four_w"] += 1
        if d["wkts"] > pw["bb_w"] or (d["wkts"] == pw["bb_w"] and d["rc"] < pw["bb_rc"]):
            pw["bb_w"] = d["wkts"]
            pw["bb_rc"] = d["rc"]

        ps = ps_agg[(yr, p)]
        ps["matches"].add(mid)
        ps["bowl_inns"] += 1
        ps["legal_balls"] += d["balls"]
        ps["rc"] += d["rc"]
        ps["wkts"] += d["wkts"]
        ps["dots"] += d["dots"]
        if d["wkts"] > ps["bb_w"] or (d["wkts"] == ps["bb_w"] and d["rc"] < ps["bb_rc"]):
            ps["bb_w"] = d["wkts"]
            ps["bb_rc"] = d["rc"]

    # Build final players list
    players_out: list[dict[str, Any]] = []
    bat_rank_pool: list[dict[str, Any]] = []
    bowl_rank_pool: list[dict[str, Any]] = []

    for idx, p in enumerate(sorted(all_players), start=1):
        meta = player_meta.get(p, {"full_name": p, "image_url": ""})
        b = p_bat[p]
        w = p_bowl[p]
        matches_played = len(p_matches_all[p])
        bat_avg = safe_div(b["runs"], b["outs"])
        sr = safe_div(b["runs"], b["balls"], 100.0)
        boundary_pct = safe_div(b["fours"] * 4 + b["sixes"] * 6, b["runs"], 100.0, 1)
        dot_pct_bat = safe_div(b["dots"], b["balls"], 100.0, 1)

        econ = safe_div(w["rc"], w["balls"], 6.0)
        bowl_avg = safe_div(w["rc"], w["wkts"])
        bowl_sr = safe_div(w["balls"], w["wkts"])
        dot_pct_bowl = safe_div(w["dots"], w["balls"], 100.0, 1)

        top_teams = [t for t, _ in p_teams[p].most_common(3)]
        primary_team = top_teams[0] if top_teams else "Unknown"
        primary_code = TEAM_META.get(primary_team, {}).get("code", "IPL")
        role = infer_role(b["runs"], b["balls"], w["balls"], w["wkts"])
        impact = compute_impact_score(b["runs"], bat_avg, sr, w["wkts"], econ, matches_played, b["fifties"], b["hundreds"])

        # Phase snapshots
        ph_bat = {}
        ph_bowl = {}
        for ph in ("pp", "mid", "death"):
            pb = p_phase_bat[p][ph]
            ph_bat[ph] = {
                "r": pb["runs"],
                "b": pb["balls"],
                "sr": safe_div(pb["runs"], pb["balls"], 100.0, 1),
                "avg": safe_div(pb["runs"], pb["outs"], 1.0, 1),
                "f4": pb["fours"],
                "f6": pb["sixes"],
                "dp": safe_div(pb["dots"], pb["balls"], 100.0, 1),
            }
            pw = p_phase_bowl[p][ph]
            ph_bowl[ph] = {
                "w": pw["wkts"],
                "b": pw["balls"],
                "rc": pw["runs"],
                "ec": safe_div(pw["runs"], pw["balls"], 6.0, 2),
                "sr": safe_div(pw["balls"], pw["wkts"], 1.0, 1),
                "dp": safe_div(pw["dots"], pw["balls"], 100.0, 1),
            }

        # Chasing vs Setting
        i1 = p_inn_bat[p]["1"]
        i2 = p_inn_bat[p]["2"]
        inn_split = {
            "set": {"inns": i1["inns"], "r": i1["runs"], "avg": safe_div(i1["runs"], i1["outs"], 1.0, 1), "sr": safe_div(i1["runs"], i1["balls"], 100.0, 1)},
            "chase": {"inns": i2["inns"], "r": i2["runs"], "avg": safe_div(i2["runs"], i2["outs"], 1.0, 1), "sr": safe_div(i2["runs"], i2["balls"], 100.0, 1)},
        }

        seasons_sorted = sorted(p_seasons_all[p])
        rec: dict[str, Any] = {
            "id": idx,
            "name": p,
            "fullName": meta["full_name"],
            "img": meta["image_url"],
            "role": role,
            "team": primary_team,
            "teamCode": primary_code,
            "teams": [TEAM_META.get(t, {}).get("code", t[:3].upper()) for t in top_teams],
            "matches": matches_played,
            "pom": p_pom[p],
            "seasons": [seasons_sorted[0], seasons_sorted[-1]] if seasons_sorted else [2008, 2008],
            "seasonCount": len(seasons_sorted),
            "impact": impact,
            "bat": {
                "inns": b["inns"],
                "no": b["not_outs"],
                "outs": b["outs"],
                "runs": b["runs"],
                "balls": b["balls"],
                "avg": bat_avg,
                "sr": sr,
                "hs": b["hs"],
                "hsNo": b["hs_no"],
                "fours": b["fours"],
                "sixes": b["sixes"],
                "fifties": b["fifties"],
                "hundreds": b["hundreds"],
                "ducks": b["ducks"],
                "bndPct": boundary_pct,
                "dotPct": dot_pct_bat,
                "rank": None,
                "denseRank": None,
            },
            "bowl": {
                "inns": w["inns"],
                "balls": w["balls"],
                "overs": fmt_overs(w["balls"]),
                "rc": w["rc"],
                "wkts": w["wkts"],
                "dots": w["dots"],
                "econ": econ,
                "avg": bowl_avg,
                "sr": bowl_sr,
                "dotPct": dot_pct_bowl,
                "fourW": w["four_w"],
                "fiveW": w["five_w"],
                "best": f"{w['bb_w']}/{w['bb_rc']}" if w["bb_w"] >= 0 else "-",
                "rank": None,
                "denseRank": None,
            },
            "phBat": ph_bat,
            "phBowl": ph_bowl,
            "innSplit": inn_split,
            "disBat": dict(p_bat_dismissals[p].most_common(6)),
            "disBowl": dict(p_bowl_dismissals[p].most_common(6)),
        }
        players_out.append(rec)
        if b["inns"] > 0:
            bat_rank_pool.append(rec["bat"])
        if w["inns"] > 0:
            bowl_rank_pool.append(rec["bowl"])

    assign_ranks(bat_rank_pool, "runs", "rank", "denseRank", desc=True)
    assign_ranks(bowl_rank_pool, "wkts", "rank", "denseRank", desc=True)
    players_out.sort(key=lambda x: x["impact"], reverse=True)

    # 5. Build Season-Player compact array rows
    season_rows_by_year: dict[int, list[dict[str, Any]]] = defaultdict(list)
    for (yr, p), s in ps_agg.items():
        tc = p_season_team_counts[(yr, p)]
        t_name = tc.most_common(1)[0][0] if tc else "Unknown"
        t_code = TEAM_META.get(t_name, {}).get("code", "IPL")
        season_rows_by_year[yr].append(
            {
                "y": yr,
                "p": p,
                "t": t_code,
                "m": len(s["matches"]),
                "bi": s["bat_inns"],
                "no": s["not_outs"],
                "o": s["outs"],
                "r": s["runs"],
                "bf": s["balls"],
                "f4": s["fours"],
                "f6": s["sixes"],
                "hs": s["hs"],
                "f50": s["fifties"],
                "f100": s["hundreds"],
                "wi": s["bowl_inns"],
                "lb": s["legal_balls"],
                "rc": s["rc"],
                "w": s["wkts"],
                "d": s["dots"],
                "bb": f"{s['bb_w']}/{s['bb_rc']}" if s["bb_w"] >= 0 else "-",
            }
        )

    seasons_compact: list[dict[str, Any]] = []
    cap_leaders: list[dict[str, Any]] = []
    for yr in sorted(season_rows_by_year.keys()):
        rows = season_rows_by_year[yr]
        top_bat = max(rows, key=lambda x: (x["r"], safe_div(x["r"], x["bf"], 100.0) or 0))
        top_bowl = max(rows, key=lambda x: (x["w"], -(safe_div(x["rc"], x["lb"], 6.0) or 99)))
        cap_leaders.append(
            {
                "year": yr,
                "orange": {
                    "player": top_bat["p"],
                    "team": top_bat["t"],
                    "runs": top_bat["r"],
                    "avg": safe_div(top_bat["r"], top_bat["o"]),
                    "sr": safe_div(top_bat["r"], top_bat["bf"], 100.0),
                },
                "purple": {
                    "player": top_bowl["p"],
                    "team": top_bowl["t"],
                    "wickets": top_bowl["w"],
                    "econ": safe_div(top_bowl["rc"], top_bowl["lb"], 6.0),
                    "best": top_bowl["bb"],
                },
            }
        )
        seasons_compact.extend(rows)

    # 6. Build Matchups payload (pairs with >= 15 balls faced OR >= 3 dismissals for rich tactical lookup)
    matchups_out: list[list[Any]] = []
    for (bat, bowl), m in matchups.items():
        if m["balls"] >= 18 or (m["wkts"] >= 3 and m["balls"] >= 12):
            # [batter, bowler, runs, balls, wkts, fours, sixes, dots]
            matchups_out.append([bat, bowl, m["runs"], m["balls"], m["wkts"], m["fours"], m["sixes"], m["dots"]])
    matchups_out.sort(key=lambda x: x[3], reverse=True)

    # 7. Build Venues payload
    venues_out = []
    for v, vm in venue_matches.items():
        if vm["matches"] < 8:
            continue
        city = vm["cities"].most_common(1)[0][0] if vm["cities"] else "Unknown"
        decided = vm["chase_wins"] + vm["defend_wins"]
        venues_out.append(
            {
                "venue": v,
                "city": city,
                "matches": vm["matches"],
                "avg1st": safe_div(vm["inn1_runs"], vm["inn1_count"], 1.0, 1) or 0,
                "avg2nd": safe_div(vm["inn2_runs"], vm["inn2_count"], 1.0, 1) or 0,
                "chaseWinPct": safe_div(vm["chase_wins"], decided, 100.0, 1) or 50.0,
                "rpo": safe_div(vm["inn1_runs"] + vm["inn2_runs"], vm["balls"], 6.0, 2) or 0,
                "sixesPerMatch": safe_div(vm["sixes"], vm["matches"], 1.0, 1) or 0,
                "wicketsPerMatch": safe_div(vm["wickets"], vm["matches"], 1.0, 1) or 0,
                "topTeam": TEAM_META.get(vm["teams_hosted"].most_common(1)[0][0], {}).get("code", "IPL") if vm["teams_hosted"] else "IPL",
            }
        )
    venues_out.sort(key=lambda x: x["matches"], reverse=True)

    # 8. Build Era Trends & Franchise Summary
    era_trends = []
    for yr in sorted(season_totals.keys()):
        st = season_totals[yr]
        era_trends.append(
            {
                "year": yr,
                "matches": len(st["matches"]),
                "runs": st["runs"],
                "sixes": st["sixes"],
                "fours": st["fours"],
                "wickets": st["wkts"],
                "rpo": safe_div(st["runs"], st["balls"], 6.0, 2) or 0,
                "avg1st": safe_div(st["inn1_runs"], st["inn1_count"], 1.0, 1) or 0,
                "bndRate": safe_div(st["fours"] + st["sixes"], st["balls"], 100.0, 1) or 0,
                "dotPct": safe_div(st["dots"], st["balls"], 100.0, 1) or 0,
            }
        )

    franchises_out = []
    all_teams = sorted(TEAM_META.keys())
    for t in all_teams:
        meta = TEAM_META[t]
        played = sum(v for (yr, tm), v in team_matches_season.items() if tm == t)
        won = sum(v for (yr, tm), v in team_wins_season.items() if tm == t)
        if played == 0:
            continue
        franchises_out.append(
            {
                "name": t,
                "code": meta["code"],
                "active": meta["active"],
                "color": meta["color"],
                "accent": meta["accent"],
                "matches": played,
                "wins": won,
                "winPct": safe_div(won, played, 100.0, 1) or 0,
                "titles": team_titles[t],
                "tossWinConv": safe_div(team_toss_and_match_wins[t], team_toss_wins[t], 100.0, 1) or 0,
            }
        )
    franchises_out.sort(key=lambda x: (x["titles"], x["winPct"]), reverse=True)

    # 9. Verification & Edge-Case Audit
    p_by_name = {x["name"]: x for x in players_out}
    five_check = []
    for ref in OFFICIAL_FIVE:
        rec = p_by_name[ref["player_name"]]
        c_runs = rec["bat"]["runs"]
        c_avg = rec["bat"]["avg"]
        c_sr = rec["bat"]["sr"]
        c_wkts = rec["bowl"]["wkts"]
        c_econ = rec["bowl"]["econ"]
        ok = (
            c_runs == ref["runs"]
            and c_avg == ref["bat_avg"]
            and c_sr == ref["sr"]
            and c_wkts == ref["wkts"]
            and c_econ == ref["econ"]
        )
        five_check.append(
            {
                "player": ref["player_name"],
                "fullName": ref["full_name"],
                "teamCode": rec["teamCode"],
                "calcRuns": c_runs,
                "offRuns": ref["runs"],
                "calcAvg": c_avg,
                "offAvg": ref["bat_avg"],
                "calcSr": c_sr,
                "offSr": ref["sr"],
                "calcWkts": c_wkts,
                "offWkts": ref["wkts"],
                "calcEcon": c_econ,
                "offEcon": ref["econ"],
                "status": "PASS" if ok else "CHECK",
            }
        )

    not_out_only = [
        {"name": x["name"], "inns": x["bat"]["inns"], "no": x["bat"]["no"], "runs": x["bat"]["runs"], "avg": x["bat"]["avg"], "sr": x["bat"]["sr"]}
        for x in players_out
        if x["bat"]["inns"] > 0 and x["bat"]["outs"] == 0
    ]
    not_out_only.sort(key=lambda x: x["runs"], reverse=True)

    zero_balls = [
        {"name": x["name"], "inns": x["bat"]["inns"], "outs": x["bat"]["outs"], "runs": x["bat"]["runs"], "balls": x["bat"]["balls"], "sr": x["bat"]["sr"]}
        for x in players_out
        if x["bat"]["inns"] > 0 and x["bat"]["balls"] == 0
    ]

    zero_wkts = [
        {"name": x["name"], "inns": x["bowl"]["inns"], "overs": x["bowl"]["overs"], "rc": x["bowl"]["rc"], "wkts": x["bowl"]["wkts"], "econ": x["bowl"]["econ"], "avg": x["bowl"]["avg"]}
        for x in players_out
        if x["bowl"]["inns"] > 0 and x["bowl"]["wkts"] == 0
    ]
    zero_wkts.sort(key=lambda x: x["rc"], reverse=True)

    # Tied ranks demonstration from wickets leaderboard
    wkts_sorted = sorted([x for x in players_out if x["bowl"]["inns"] > 0], key=lambda x: (-x["bowl"]["wkts"], x["bowl"]["econ"] or 99))
    tied_sample = [
        {"name": x["name"], "team": x["teamCode"], "wkts": x["bowl"]["wkts"], "rank": x["bowl"]["rank"], "denseRank": x["bowl"]["denseRank"], "econ": x["bowl"]["econ"]}
        for x in wkts_sorted
        if x["bowl"]["rank"] is not None and 2 <= x["bowl"]["rank"] <= 14
    ]

    verification_out = {
        "fivePlayerCheck": five_check,
        "edgeCounts": {
            "notOutOnlyCount": len(not_out_only),
            "zeroBallsCount": len(zero_balls),
            "zeroWicketsCount": len(zero_wkts),
            "superOverExcluded": super_over_deliveries,
            "regularDeliveries": regular_deliveries,
            "totalMatches": len(matches),
            "totalPlayers": len(players_out),
        },
        "notOutSample": not_out_only[:12],
        "zeroBallsSample": zero_balls[:12],
        "zeroWktsSample": zero_wkts[:12],
        "tiedRankSample": tied_sample[:12],
    }

    summary_out = {
        "generatedAt": "2026",
        "totals": {
            "matches": len(matches),
            "players": len(players_out),
            "deliveries": regular_deliveries,
            "superOverExcluded": super_over_deliveries,
            "runs": sum(st["runs"] for st in season_totals.values()),
            "wickets": sum(st["wkts"] for st in season_totals.values()),
            "sixes": sum(st["sixes"] for st in season_totals.values()),
            "fours": sum(st["fours"] for st in season_totals.values()),
            "seasons": sorted(season_set),
        },
        "leaguePhase": {
            ph: {
                "rpo": safe_div(d["runs"], d["balls"], 6.0, 2),
                "sr": safe_div(d["runs"], d["balls"], 100.0, 1),
                "dotPct": safe_div(d["dots"], d["balls"], 100.0, 1),
                "bndPct": safe_div(d["fours"] + d["sixes"], d["balls"], 100.0, 1),
                "wktsPerOver": safe_div(d["wkts"], d["balls"], 6.0, 2),
                "runs": d["runs"],
                "wickets": d["wkts"],
                "sixes": d["sixes"],
            }
            for ph, d in league_phase.items()
        },
        "dismissals": [{"kind": k.title(), "count": v} for k, v in league_dismissals.most_common()],
        "eraTrends": era_trends,
        "capLeaders": cap_leaders,
        "franchises": franchises_out,
    }

    # 10. Write JSON outputs
    def write_json(filename: str, payload: Any) -> None:
        path = OUT_DIR / filename
        with path.open("w", encoding="utf-8") as f:
            json.dump(payload, f, separators=(",", ":"))
        kb = path.stat().st_size / 1024
        print(f"  wrote {filename} ({kb:,.1f} KB)")

    write_json("summary.json", summary_out)
    write_json("players.json", players_out)
    write_json("seasons.json", seasons_compact)
    write_json("matchups.json", matchups_out)
    write_json("venues.json", venues_out)
    write_json("verification.json", verification_out)

    # 11. Build SQLite Star-Schema Database (data/creaseiq.db)
    if DB_PATH.exists():
        DB_PATH.unlink()
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()

    cur.executescript(
        """
        PRAGMA journal_mode=WAL;
        CREATE TABLE dim_player (
            player_id INTEGER PRIMARY KEY,
            player_name TEXT UNIQUE NOT NULL,
            full_name TEXT NOT NULL,
            primary_role TEXT NOT NULL,
            primary_team TEXT NOT NULL,
            image_url TEXT
        );
        CREATE TABLE dim_team (
            team_code TEXT PRIMARY KEY,
            team_name TEXT NOT NULL,
            is_active INTEGER NOT NULL,
            titles INTEGER NOT NULL,
            matches_played INTEGER NOT NULL,
            wins INTEGER NOT NULL
        );
        CREATE TABLE dim_season (
            season_year INTEGER PRIMARY KEY,
            matches INTEGER NOT NULL,
            total_runs INTEGER NOT NULL,
            total_sixes INTEGER NOT NULL,
            total_wickets INTEGER NOT NULL,
            avg_rpo REAL
        );
        CREATE TABLE dim_match (
            match_id TEXT PRIMARY KEY,
            season_year INTEGER NOT NULL,
            match_date TEXT,
            venue TEXT,
            city TEXT,
            match_type TEXT,
            team1 TEXT,
            team2 TEXT,
            winner TEXT,
            result TEXT,
            player_of_match TEXT,
            FOREIGN KEY (season_year) REFERENCES dim_season(season_year)
        );
        CREATE TABLE fact_batting_career (
            player_id INTEGER PRIMARY KEY,
            innings INTEGER NOT NULL,
            not_outs INTEGER NOT NULL,
            dismissals INTEGER NOT NULL,
            runs INTEGER NOT NULL,
            balls_faced INTEGER NOT NULL,
            highest_score INTEGER NOT NULL,
            fours INTEGER NOT NULL,
            sixes INTEGER NOT NULL,
            fifties INTEGER NOT NULL,
            hundreds INTEGER NOT NULL,
            batting_average REAL,
            strike_rate REAL,
            boundary_pct REAL,
            runs_rank INTEGER,
            runs_dense_rank INTEGER,
            FOREIGN KEY (player_id) REFERENCES dim_player(player_id)
        );
        CREATE TABLE fact_bowling_career (
            player_id INTEGER PRIMARY KEY,
            innings INTEGER NOT NULL,
            legal_balls INTEGER NOT NULL,
            overs TEXT NOT NULL,
            runs_conceded INTEGER NOT NULL,
            wickets INTEGER NOT NULL,
            dot_balls INTEGER NOT NULL,
            bowling_average REAL,
            economy_rate REAL,
            bowling_strike_rate REAL,
            wickets_rank INTEGER,
            wickets_dense_rank INTEGER,
            FOREIGN KEY (player_id) REFERENCES dim_player(player_id)
        );
        CREATE TABLE fact_player_season (
            season_year INTEGER NOT NULL,
            player_name TEXT NOT NULL,
            team_code TEXT NOT NULL,
            matches INTEGER NOT NULL,
            bat_innings INTEGER NOT NULL,
            not_outs INTEGER NOT NULL,
            dismissals INTEGER NOT NULL,
            runs INTEGER NOT NULL,
            balls_faced INTEGER NOT NULL,
            fours INTEGER NOT NULL,
            sixes INTEGER NOT NULL,
            highest_score INTEGER NOT NULL,
            bowl_innings INTEGER NOT NULL,
            legal_balls INTEGER NOT NULL,
            runs_conceded INTEGER NOT NULL,
            wickets INTEGER NOT NULL,
            PRIMARY KEY (season_year, player_name),
            FOREIGN KEY (season_year) REFERENCES dim_season(season_year)
        );
        CREATE TABLE fact_matchup (
            batter TEXT NOT NULL,
            bowler TEXT NOT NULL,
            runs INTEGER NOT NULL,
            balls INTEGER NOT NULL,
            wickets INTEGER NOT NULL,
            fours INTEGER NOT NULL,
            sixes INTEGER NOT NULL,
            dots INTEGER NOT NULL,
            PRIMARY KEY (batter, bowler)
        );
        """
    )

    cur.executemany(
        "INSERT INTO dim_player VALUES (?, ?, ?, ?, ?, ?)",
        [(x["id"], x["name"], x["fullName"], x["role"], x["team"], x["img"]) for x in players_out],
    )
    cur.executemany(
        "INSERT INTO dim_team VALUES (?, ?, ?, ?, ?, ?)",
        [(x["code"], x["name"], 1 if x["active"] else 0, x["titles"], x["matches"], x["wins"]) for x in franchises_out],
    )
    cur.executemany(
        "INSERT INTO dim_season VALUES (?, ?, ?, ?, ?, ?)",
        [(x["year"], x["matches"], x["runs"], x["sixes"], x["wickets"], x["rpo"]) for x in era_trends],
    )
    cur.executemany(
        "INSERT INTO dim_match VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            (m["match_id"], m["season_year"], m["match_date"], m["venue"], m["city"], m["match_type"], m["team1"], m["team2"], m["winner"], m["result"], m["player_of_match"])
            for m in matches.values()
        ],
    )
    cur.executemany(
        "INSERT INTO fact_batting_career VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            (
                x["id"],
                x["bat"]["inns"],
                x["bat"]["no"],
                x["bat"]["outs"],
                x["bat"]["runs"],
                x["bat"]["balls"],
                x["bat"]["hs"],
                x["bat"]["fours"],
                x["bat"]["sixes"],
                x["bat"]["fifties"],
                x["bat"]["hundreds"],
                x["bat"]["avg"],
                x["bat"]["sr"],
                x["bat"]["bndPct"],
                x["bat"]["rank"],
                x["bat"]["denseRank"],
            )
            for x in players_out
            if x["bat"]["inns"] > 0
        ],
    )
    cur.executemany(
        "INSERT INTO fact_bowling_career VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            (
                x["id"],
                x["bowl"]["inns"],
                x["bowl"]["balls"],
                x["bowl"]["overs"],
                x["bowl"]["rc"],
                x["bowl"]["wkts"],
                x["bowl"]["dots"],
                x["bowl"]["avg"],
                x["bowl"]["econ"],
                x["bowl"]["sr"],
                x["bowl"]["rank"],
                x["bowl"]["denseRank"],
            )
            for x in players_out
            if x["bowl"]["inns"] > 0
        ],
    )
    cur.executemany(
        "INSERT INTO fact_player_season VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            (
                r["y"],
                r["p"],
                r["t"],
                r["m"],
                r["bi"],
                r["no"],
                r["o"],
                r["r"],
                r["bf"],
                r["f4"],
                r["f6"],
                r["hs"],
                r["wi"],
                r["lb"],
                r["rc"],
                r["w"],
            )
            for r in seasons_compact
        ],
    )
    cur.executemany(
        "INSERT INTO fact_matchup VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [(bat, bowl, m["runs"], m["balls"], m["wkts"], m["fours"], m["sixes"], m["dots"]) for (bat, bowl), m in matchups.items()],
    )
    conn.commit()
    conn.close()
    print(f"  wrote creaseiq.db ({DB_PATH.stat().st_size / (1024 * 1024):.2f} MB)")

    # Print quick verification summary
    all_pass = all(r["status"] == "PASS" for r in five_check)
    print(f"5-Player Official Verification: {'ALL PASS' if all_pass else 'CHECK NEEDED'}")
    for r in five_check:
        print(f"  [{r['status']}] {r['player']:10s} | Runs: {r['calcRuns']:4d} (off {r['offRuns']}) | Avg: {r['calcAvg']} | SR: {r['calcSr']} | Wkts: {r['calcWkts']:3d} | Econ: {r['calcEcon']}")
    print(f"Matchups exported (JSON): {len(matchups_out):,} | Total in SQLite: {len(matchups):,}")


if __name__ == "__main__":
    main()
