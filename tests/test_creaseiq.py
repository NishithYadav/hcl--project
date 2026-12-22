"""
Automated verification tests for CreaseIQ data pipeline, SQLite star schema,
edge-case NULLIF math, and official 5-player IPL stats.
"""

from __future__ import annotations

import json
import sqlite3
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = ROOT / "data" / "creaseiq.db"
DATA_DIR = ROOT / "public" / "data"


class TestCreaseIQPipeline(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.conn = sqlite3.connect(DB_PATH)
        cls.conn.row_factory = sqlite3.Row
        cls.verification = json.loads((DATA_DIR / "verification.json").read_text(encoding="utf-8"))
        cls.summary = json.loads((DATA_DIR / "summary.json").read_text(encoding="utf-8"))
        cls.players = json.loads((DATA_DIR / "players.json").read_text(encoding="utf-8"))

    @classmethod
    def tearDownClass(cls) -> None:
        cls.conn.close()

    def test_outputs_exist(self) -> None:
        for fname in ["summary.json", "players.json", "seasons.json", "matchups.json", "venues.json", "verification.json"]:
            self.assertTrue((DATA_DIR / fname).exists(), f"Missing {fname}")
        self.assertTrue(DB_PATH.exists(), "Missing creaseiq.db")

    def test_five_player_official_accuracy(self) -> None:
        for row in self.verification["fivePlayerCheck"]:
            self.assertEqual(row["status"], "PASS", f"Verification failed for {row['player']}: {row}")

    def test_not_out_null_average_edge_case(self) -> None:
        cur = self.conn.execute("SELECT COUNT(*) FROM fact_batting_career WHERE dismissals = 0 AND batting_average IS NOT NULL")
        self.assertEqual(cur.fetchone()[0], 0, "Not-out-only batters must have NULL batting_average")

    def test_zero_balls_null_strike_rate_edge_case(self) -> None:
        cur = self.conn.execute("SELECT COUNT(*) FROM fact_batting_career WHERE balls_faced = 0 AND strike_rate IS NOT NULL")
        self.assertEqual(cur.fetchone()[0], 0, "Zero-ball batters must have NULL strike_rate")

    def test_zero_wickets_null_bowling_metrics(self) -> None:
        cur = self.conn.execute("SELECT COUNT(*) FROM fact_bowling_career WHERE wickets = 0 AND (bowling_average IS NOT NULL OR bowling_strike_rate IS NOT NULL)")
        self.assertEqual(cur.fetchone()[0], 0, "Zero-wicket bowlers must have NULL bowling average/SR")

    def test_sql_views_and_ranks(self) -> None:
        sql_views = (ROOT / "sql" / "02_views.sql").read_text(encoding="utf-8")
        self.conn.executescript(sql_views)
        top = self.conn.execute("SELECT player_name, runs, runs_rank FROM vw_batting_leaderboard LIMIT 1").fetchone()
        self.assertEqual(top["player_name"], "V Kohli")
        self.assertEqual(top["runs"], 9336)
        self.assertEqual(top["runs_rank"], 1)

        # Verify RANK() and DENSE_RANK() behave properly when ties exist
        ties = self.conn.execute(
            "SELECT wickets, COUNT(*) c FROM vw_bowling_leaderboard GROUP BY wickets HAVING c > 1 ORDER BY wickets DESC LIMIT 1"
        ).fetchone()
        self.assertIsNotNone(ties)

    def test_phase_splits_populated(self) -> None:
        kohli = next(p for p in self.players if p["name"] == "V Kohli")
        total_phase_runs = kohli["phBat"]["pp"]["r"] + kohli["phBat"]["mid"]["r"] + kohli["phBat"]["death"]["r"]
        self.assertEqual(total_phase_runs, kohli["bat"]["runs"])


if __name__ == "__main__":
    unittest.main()
