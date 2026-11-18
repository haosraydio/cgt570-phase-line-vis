"""Check the committed catalog, clip geometry and both scopes of each card."""

import itertools
import json

from download import OUT


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def main():
    index = load(OUT / "index.json")
    assert len({c["id"] for c in index}) == len(index)
    checked = set()
    for row in index:
        clip = load(OUT / (row["id"] + ".json"))
        assert all(clip[k] == v for k, v in row.items())
        assert 10 <= clip["duration"] <= 30 and len(clip["frames"]) == 51
        assert clip["sign"] in {-1, 1}
        ids = [f["id"] for f in clip["frames"]]
        assert ids == sorted(ids) and len(set(ids)) == 51
        assert all(
            clip["startFrame"] <= e["f"] <= clip["endFrame"] for e in clip["events"]
        )
        for k in ("3", "4"):
            lines = clip["lines"][k]
            members = [i for line in lines for i in line]
            assert len(lines) == int(k) and len(members) == len(set(members)) == 10
            assert all(clip["players"][i]["own"] for i in members)
        for f in clip["frames"]:
            assert len(f["p"]) == len(clip["players"])
            assert all(p is None or (abs(p[0]) < 65 and abs(p[1]) < 45) for p in f["p"])
            if clip["source"] == "SkillCorner":
                assert len(f["det"]) == len(f["p"])
        if clip["source"] == "IDSSE":
            assert (
                clip["events"][-1]["type"] == "SHOT"
                and clip["events"][-1]["f"] == clip["endFrame"]
            )
            assert clip["frames"][-1]["b"][0] > 0
        for p in clip["players"]:
            path = OUT / "players" / clip["statsKey"] / (p["id"] + ".json")
            checked.add(path)
            card = load(path)
            values = [card["frames"][str(i)] for i in ids] + [card["full"]]
            assert all(
                len(v[6]) == 48 and (v[5] is None or v[4] <= v[5]) for v in values
            )
            for a, b in itertools.pairwise(values):
                assert all(a[i] <= b[i] for i in range(5)) and all(
                    x <= y for x, y in zip(a[6], b[6])
                )
    print(f"Validated {len(index)} clips and {len(checked)} player cards.")


if __name__ == "__main__":
    main()
