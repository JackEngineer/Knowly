import hashlib
import json
import sys
import wave
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from sample.prepare import FPS, FRAME_BYTES, SAMPLE_RATE, load_shot, prepare_shot, timecode

LESSON = HERE.parents[3] / "lessons/09-pdf-word-parsing"
SHOTS = {
    "opening": (1, 2, 3, 4, 5, 6),
    "word": (7, 8, 9, 10),
    "bridge": (11, 12),
    "practice": (13, 14),
}
LINES = {
    1: ["新版笔记应用没网时，能打开正文吗？",
        "客服手里的说明书有答案。",
        "可要把这份文档放进知识库，", "程序能把答案一起读进去吗？"],
    2: ["大家好，我是吗喽小李。", "今天是《知识库实战学习》第九课，",
        "《PDF 和 Word 解析》。", "文档解析，就是让程序读出文件里的",
        "文字、", "段落和", "表格，", "再把这些内容整理成可以搜索的资料。"],
    3: ["接着上节课的例子，客服翻到《新版说明》，",
        "上面写着“离线时只能看到笔记标题，", "打开正文需要联网。”",
        "为了下次好查，客服把这句话", "整理成了一张离线功能表。",
        "看“新版”这一行，", "标题能看，", "正文打不开。"],
    4: ["我把这张表放进 Word，", "再从 Word 导出一份 PDF。",
        "先打开 PDF。", "这里的字可以选中，", "我们就让程序从第一页直接取字。"],
    5: ["说明书的名字读出来了，", "表头也读出来了。",
        "看最后一行，“新版、能、不能”。", "三个格子里的字都在。",
        "对照原页，你能顺着格线看出", "哪个答案对应标题，哪个对应正文。",
        "程序这次给的是一整页的文字，", "没记下这些字各在哪一格。"],
    6: ["要把格子也保留下来，可以照着原页的格线，",
        "让程序每次读一个格子，", "再按原来的行和列排好。",
        "这样，我们就能把“新版”这一行", "和表头对起来。",
        "能离线查看标题，", "不能离线打开正文。", "再记下文件名和页码，",
        "以后就能翻回原表核对。"],
    11: ["回到开头那位用户。", "客服这次可以答，", "“新版没网时能看笔记标题。",
         "打开正文需要联网。”", "如果用户想核对，", "客服就能带他翻回《新版说明》的",
         "离线功能表，", "找到“新版”这一行", "和“能否离线打开正文”这一列。",
         "保存答案时，把这几个位置也记下来。"],
    12: ["刚才 PDF 分格用的是这张表的格线。", "碰到另一种排版，",
         "要重新确认格子在哪儿。", "有两栏文字时，也要翻回原页，",
         "核对句子的先后顺序。"],
}
ANCHORS = {
    1: {"question": 0, "manual": 1, "import": 2, "task": 3},
    2: {"title": 2, "definition": 3, "text": 4, "paragraph": 5, "table": 6, "searchable": 7},
    3: {"question": 0, "quote": 1, "bodyClause": 2, "organize": 4, "newRow": 5, "titleCell": 6, "bodyCell": 7},
    4: {"word": 0, "pdf": 1, "open": 2, "select": 3, "extract": 4},
    5: {"table": 0, "title": 0, "header": 1, "last": 2, "noCells": 7},
    6: {"source": 0, "select": 1, "row": 3, "header": 4, "title": 5, "body": 6, "citation": 7, "verify": 8},
    11: {"user": 0, "answerTitle": 2, "answerBody": 3, "source": 4, "file": 5,
         "table": 6, "row": 7, "column": 8, "save": 9},
    12: {"original": 0, "changed": 1, "realign": 2, "columns": 3, "order": 4, "extracted": 4},
}
SAMPLES = {
    "word": ("Knowly-第09课-Word漏读与读回-带声样片.mp4",
             "20bdba6b969cd383b2ac2aa95473cee5570b3bbaf7dba64fe98c188ae1bb06fd"),
    "practice": ("Knowly-第09课-导出功能表练习-带声样片.mp4",
                 "ce796aadb05d825328bd2724b508cc424141837e05014822556099cb07611bdc"),
}


def from_voice(scene, text):
    if scene not in LINES:
        return load_shot(scene, text)
    source = HERE / "voice" / f"{scene:02d}.mp3"
    shot, audio = prepare_shot(scene, text, LINES[scene], ANCHORS[scene], source)
    cues = shot["events"]
    if scene == 5:
        span = cues["header"] - cues["title"]
        cues["description"] = cues["title"] + span // 3
        cues["name"] = cues["title"] + 2 * span // 3
    if scene == 6:
        span = cues["row"] - cues["select"]
        for cell in range(6):
            cues[f"cell{cell // 3}{cell % 3}"] = cues["select"] + cell * span // 6
    return shot, audio


def main():
    script = (LESSON / "口播稿.txt").read_text().strip().split("\n\n")
    sample_times = json.loads((HERE.parent / "sample/timing.json").read_text())
    sample_dir = LESSON.parents[1] / "dist/样片/第09课"
    build = HERE / ".build"
    build.mkdir(exist_ok=True)
    captions, chapters, parts = [], [], {}
    pcm = bytearray()
    for kind, ids in SHOTS.items():
        if kind in SAMPLES:
            filename, digest = SAMPLES[kind]
            assert hashlib.sha256((sample_dir / filename).read_bytes()).hexdigest() == digest
        start = len(pcm) // FRAME_BYTES
        shots = []
        for number in ids:
            chapter = len(pcm) // FRAME_BYTES
            shot, audio = from_voice(number, script[number - 1])
            shot["from"] = chapter - start
            shot["to"] = shot["from"] + shot["length"]
            for cue in shot["cues"]:
                begin, end = (timecode(chapter + cue[k]) for k in ("from", "to"))
                captions.append(f"{len(captions)+1}\n{begin} --> {end}\n{cue['text']}\n")
            chapters.append({"id": number, "from": chapter, "to": chapter + shot["length"]})
            shots.append(shot)
            pcm.extend(audio)
        end = len(pcm) // FRAME_BYTES
        if kind in sample_times:
            assert shots == sample_times[kind]["shots"]
        parts[kind] = {"from": start, "length": end - start, "shots": shots}
    assert [c["id"] for c in chapters] == list(range(1, len(script) + 1))
    with wave.open(str(build / "narration.wav"), "wb") as output:
        output.setparams((1, 2, SAMPLE_RATE, 0, "NONE", "not compressed"))
        output.writeframes(pcm)
    parts["opening"]["gridStart"] = -parts["opening"]["length"]
    bridge = parts["bridge"]
    period = int(FPS * 5.5)
    bridge["gridStart"] = parts["word"]["length"]
    next_cycle = round((bridge["gridStart"] + bridge["length"]) / period) * period
    bridge["gridSpeed"] = (next_cycle - bridge["gridStart"]) / bridge["length"]
    timeline = {"fps": FPS, "durationInFrames": len(pcm) // FRAME_BYTES,
                "parts": parts, "chapters": chapters, "approved": SAMPLES}
    (HERE / "timing.json").write_text(json.dumps(timeline, ensure_ascii=False, indent=2) + "\n")
    (LESSON / "中文字幕-完整审片.srt").write_text("\n".join(captions))


if __name__ == "__main__":
    main()
