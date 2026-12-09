import unittest
from xml.etree.ElementTree import fromstring

from match_stats import dfl_counts, metrica_counts, shares, skillcorner_corners


class MatchStatsTest(unittest.TestCase):
    def test_shares_and_zero_pair(self):
        self.assertEqual(shares(2, 1), [66.67, 33.33])
        self.assertEqual(shares(0, 4), [0, 100])
        self.assertIsNone(shares(0, 0))

    def test_periods_stoppages_and_fouls(self):
        events = [(1, 0, "H", "PASS", ""), (1, 20, "H", "SHOT", "ON TARGET-SAVED"),
                  (1, 45, "A", "RECOVERY", ""), (1, 55, "A", "FAULT RECEIVED", ""),
                  (2, 0, "H", "SET PIECE", "CORNER KICK"), (2, 10, "H", "BALL OUT", "")]
        result = metrica_counts(events, ["H", "A"])
        self.assertEqual(result["possession"], [75, 25])
        self.assertEqual(result["shots"], [1, 0])
        self.assertEqual(result["onTarget"], [1, 0])
        self.assertEqual(result["corners"], [1, 0])
        self.assertEqual(result["fouls"], [1, 0])
        self.assertNotIn("accuracy", result)
        self.assertNotIn("possession", metrica_counts([], ["H", "A"]))

    def test_corner_beneficiary_and_duplicate_types(self):
        possession = dict(event_type="player_possession", team_id="H", game_interruption_after="corner_against")
        passing_option = {**possession, "event_type":"passing_option"}
        own_corner = {**possession, "game_interruption_after":"corner_for"}
        self.assertEqual(skillcorner_corners([possession, passing_option, own_corner], ["A","H"]), [1, 1])

    def test_dfl_nested_restart_and_home_order(self):
        event = fromstring('<Event><CornerKick Team="A"><Play Team="A"><Cross/></Play></CornerKick></Event>')
        caution = fromstring('<Event><Caution Team="H" CardColor="yellow"/></Event>')
        self.assertEqual(dfl_counts([event, caution], ["H", "A"]), {"passes":[0, 1], "yellow":[1, 0]})


if __name__ == "__main__":
    unittest.main()
