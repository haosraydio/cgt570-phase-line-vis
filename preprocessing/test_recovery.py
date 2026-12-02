"""Exercise source eligibility, deterministic cap and the optical sampling grid."""

import unittest
from xml.etree.ElementTree import Element

from recovery_clips import dfl_recovery, sample_frames, sc_recovery, select


class RecoveryTest(unittest.TestCase):
    def test_skillcorner_possession(self):
        row = dict(
            event_type="player_possession",
            start_type="recovery",
            first_player_possession_in_team_possession="True",
            game_interruption_before="",
        )
        for kind in ("recovery", "pass_interception"):
            self.assertTrue(sc_recovery({**row, "start_type": kind}))
        for field, value in (
            ("event_type", "off_ball_run"),
            ("start_type", "pass"),
            ("first_player_possession_in_team_possession", "False"),
            ("game_interruption_before", "throw_in"),
        ):
            self.assertFalse(sc_recovery({**row, field: value}))

    def test_dfl_claims_and_won_tackles(self):
        self.assertEqual(
            dfl_recovery(Element("BallClaiming", Team="A", Type="InterceptedBall")),
            ("A", "InterceptedBall"),
        )
        attributes = dict(
            WinnerTeam="B",
            WinnerRole="withoutBallControl",
            PossessionChange="true",
            WinnerResult="ballClaimed",
        )
        self.assertEqual(
            dfl_recovery(Element("TacklingGame", attributes)), ("B", "TacklingGame")
        )
        for field in ("WinnerRole", "PossessionChange", "WinnerResult"):
            self.assertIsNone(
                dfl_recovery(Element("TacklingGame", {**attributes, field: "other"}))
            )

    def test_selection(self):
        events = [
            dict(half=h, team=t, frame=i, id=str(i))
            for h in (1, 2)
            for t in ("A", "B")
            for i in range(10)
        ]
        events.append({**events[0], "id": "duplicate"})
        result = select(reversed(events))
        self.assertEqual(result, select(events))
        for h in (1, 2):
            for t in ("A", "B"):
                self.assertEqual(
                    [e["frame"] for e in result if (e["half"], e["team"]) == (h, t)],
                    [0, 3, 6, 9],
                )

    def test_sample_grid(self):
        for rate in (10, 25):
            frames = sample_frames(950, rate)
            self.assertEqual(len(set(frames)), 201)
            self.assertEqual(
                [frames[i] for i in (0, 50, 200)],
                [950 - 5 * rate, 950, 950 + 15 * rate],
            )
            self.assertTrue(
                all(
                    abs(n - 950 - (i - 50) * rate / 10) <= 0.5
                    for i, n in enumerate(frames)
                )
            )
        self.assertEqual(sample_frames(950, 25)[49:52], [947, 950, 952])


if __name__ == "__main__":
    unittest.main()
