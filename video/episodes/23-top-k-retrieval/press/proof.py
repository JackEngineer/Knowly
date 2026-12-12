import json
from audio import root

data = json.loads((root / "lessons/22-query-embedding/实验/实验回读.json").read_text())


def ranking(key):
    return [r["id"] for r in data["results"][key + "_instructed"]["ranking"]]


order = ranking("recovery")
offline = ranking("short")
body = {
    int(k): v["input"].split("\n", 1)[1]
    for k, v in data["document_variants"]["reencoded_bare"].items()
}
sizes = [len(body[k]) for k in order]


def hits(k):
    return sum(target in row[:k] for target, row in [(55, order), (56, offline)])


assert order == [54, 55, 52, 53, 51, 56] and offline[0] == 56
assert (
    "再点「恢复」" in body[54]
    and "未满 30 天" in body[55]
    and "未下载的附件要联网后再打开" in body[56]
)
assert sizes[1] == 30 and sum(sizes[:2]) == 101 and sum(sizes) == 443
assert [hits(k) for k in (1, 2, 6)] == [1, 2, 2]
if __name__ == "__main__":
    for k in range(1, 7):
        print(k, order[:k], sum(sizes[:k]), hits(k))

for doc in data["database"]["documents"]:
    if doc["id"] in body:
        assert doc["text"].strip() == body[doc["id"]]
absent = [k for k in order if k != 55][:6]
assert absent == [54, 52, 53, 51, 56]
assert all("未满 30 天" not in body[k] for k in absent)
