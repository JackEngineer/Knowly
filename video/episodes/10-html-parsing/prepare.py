import hashlib
import json
import math
import subprocess
import wave
from pathlib import Path

HERE = Path(__file__).resolve().parent
LESSON = HERE.parents[2] / "lessons/10-html-parsing"
FPS, SAMPLE_RATE = 30, 48000
FRAME_BYTES = SAMPLE_RATE // FPS * 2
SAMPLES = {"reversal": (3, 4, 5), "full": tuple(range(1, 14))}
PAUSES = {4: 3, 12: 4}
REVEALS = {5: "旧版那句也在。", 13: "这句话在专业版那一框。"}
LINES = {
    1: [
        "新版笔记应用没网时，能打开正文吗？", "这一回，", "答案写在官网帮助中心的一个网页上。",
        "把这个网页放进知识库，", "程序能把答案读对吗？",
    ],
    2: [
        "大家好，我是吗喽小李。", "今天是《知识库实战学习》第十课，", "《HTML 网页解析》。",
        "HTML 的中文名叫超文本标记语言，", "我们看到的每个网页，", "背后都是一份 HTML。", "网页解析，",
        "就是让程序从这份 HTML 里找出正文，", "记下每句话属于页面的哪一部分，", "再整理成可以搜索的资料。",
    ],
    6: [
        "选中新版的时候，", "浏览器里看不到旧版那句，", "程序怎么也读到了？", "打开 HTML 看一看。",
        "每段文字都包在一对标签里，", "h1 是标题，", "p 是段落，", "nav 是导航，", "footer 是页脚。",
        "旧版那一框的标签上多写了一个 hidden，", "意思是先藏起来。", "浏览器照着它把这一框藏住，",
        "程序去掉标签，", "字就全留下了。",
    ],
    7: [
        "读到旧版那句，本身不是坏事。", "麻烦在版本。", "回到刚才的结果，", "“新版”“旧版”两个字挨在一起，",
        "排在两句话前面。", "两句话里都没写版本。", "单看这份结果，", "你能确定哪句说的是新版吗？",
        "要是把这些句子一条条存进知识库，", "“离线时可以查看已下载的笔记”这一句，", "就可能被拿去回答新版用户。",
    ],
    8: [
        "换一种读法。", "先只读标着 main 的那一块，", "也就是文章正文，", "导航、相关文章和页脚都跳过。",
        "再看两个框。", "每个框的标签上都写着，", "它属于哪一个按钮。", "程序顺着找到按钮上的字，",
        "把版本名接到句子前面。", "这回得到两条记录。", "第一条：", "“离线功能说明，新版：",
        "离线时只能看到笔记标题，", "打开正文需要联网。”", "第二条：", "“离线功能说明，旧版：",
        "离线时可以查看已下载的笔记。”",
    ],
    9: [
        "每条记录后面，", "再存上网页的网址。", "网址末尾加了一小段，", "叫锚点，", "指向这一页里的那个框。",
        "以后要核对，", "打开网址，", "选中对应的按钮，", "就能看到原句。",
    ],
    10: [
        "回到开头那位用户。", "客服这次可以答：", "“新版没网时只能看到笔记标题，", "打开正文需要联网。”",
        "出处是帮助中心《离线功能说明》", "的新版那一框。", "旧版那句也留在库里，",
        "只是带上了“旧版”两个字，", "不会再拿去答新版用户。",
    ],
    11: [
        "这个读法认的是这一页的写法。", "别的网站，", "按钮和导航可能用别的标签，", "换一个网站，",
        "先打开 HTML 对一对。", "还有的网页，", "要等浏览器运行完页面里的脚本，", "正文才出现。",
        "这种网页，", "直接拿到的 HTML 里可能找不到答案，", "就得等页面显示出来再读。",
    ],
    12: [
        "换一个网页，你来试试。", "这是《导出功能说明》，", "也有两个按钮。", "基础版这一框写着：",
        "“可以导出单篇笔记，", "不能一次导出全部笔记。”", "点开专业版，", "写着：“可以一次导出全部笔记。”",
        "现在用户说，", "我用的是基础版，", "能一次导出全部笔记吗？", "假设知识库找回的记录只有一句：",
        "“可以一次导出全部笔记。”", "没带版本。", "这句话能回答他吗？", "你会翻回哪一框核对？",
    ],
    13: [
        "不能用它回答。", "这句话在专业版那一框。", "翻回基础版那一框，", "答案是：",
        "基础版不能一次导出全部笔记，", "可以导出单篇。", "课程笔记里有这两个网页和读取程序，",
        "你可以自己跑一遍，", "再打开网页核对。", "下一课，", "我们看看图片和扫描件里的字，", "怎么读出来。",
    ],
    3: [
        "先在浏览器里打开这一页。", "最上面一排是导航，", "首页、帮助中心、下载、登录。",
        "中间是文章《离线功能说明》，", "下面有两个按钮，“新版”和“旧版”。", "现在选中的是新版，",
        "框里写着：", "“离线时只能看到笔记标题，", "打开正文需要联网。”", "点一下“旧版”，",
        "框里马上换成：", "“离线时可以查看已下载的笔记。”", "这两句话，", "都是我们前几课见过的原句。",
    ],
    4: [
        "现在切回新版，", "让程序来读。", "这次的读法最简单。", "程序不点按钮，",
        "直接拿到这一页的 HTML，", "把标签全部去掉，", "只留下文字。", "你猜，",
        "读出来的字里，有旧版那句话吗？",
    ],
    5: [
        "结果出来了。", "开头是导航，", "首页、帮助中心、下载、登录。",
        "接着是标题和“请先选择你使用的版本。”", "然后是两个按钮上的字，", "“新版”“旧版”。",
        "再往下，", "新版那句在，", "旧版那句也在。", "最后还跟着相关文章和页脚。",
    ],
}
EVENTS = {
    1: {"page": 2, "task": 3},
    2: {"name": 3, "source": 5, "item1": 7, "item2": 8, "item3": 9},
    6: {"code": 3, "h1": 5, "p": 6, "nav": 7, "footer": 8, "hidden": 9, "browser": 11, "program": 12},
    7: {"tabs": 3, "marks": 5, "store": 8, "user": 10},
    8: {"main": 1, "skip": 3, "link": 6, "record1": 10, "record2": 14},
    9: {"url": 1, "anchor": 2, "point": 4, "old": 6},
    10: {"reply": 1, "source": 4, "old": 6},
    11: {"tags": 1, "check": 3, "script": 5, "shown": 7, "wait": 10},
    12: {"basic": 3, "pro": 6, "user": 8, "record": 11, "question": 14},
    13: {"pro": 1, "basic": 2, "answer": 4, "notes": 6, "next": 9},
    3: {"nav": 1, "title": 3, "tabs": 4, "selected": 5, "newText": 7, "click": 9, "recap": 12},
    4: {"read": 1, "noClick": 3, "html": 4, "strip": 5, "text": 6, "question": 7},
    5: {"nav": 1, "title": 3, "tabs": 4, "new": 7, "old": 8, "tail": 9},
}


def letters(text):
    return "".join(char.casefold() for char in text if char.isalnum())


def frame_at(seconds):
    return math.ceil(seconds * FPS)


def timecode(frame):
    total_ms = math.ceil(frame * 1000 / FPS)
    minutes, millis = divmod(total_ms, 60000)
    hours, minutes = divmod(minutes, 60)
    seconds, millis = divmod(millis, 1000)
    return f"{hours:02}:{minutes:02}:{seconds:02},{millis:03}"


def prepare_shot(scene, narration):
    source = HERE / "voice" / f"{scene:02d}.mp3"
    meta = json.loads(source.with_suffix(".json").read_text())
    lines = LINES[scene]
    assert meta["scene"] == scene and meta["narration"] == narration == "".join(lines)
    assert meta["sha256"] == hashlib.sha256(source.read_bytes()).hexdigest()
    assert meta["model"] == "doubao-seed-tts-2.0" and meta["speaker"] == "zh_male_liufei_uranus_bigtts"

    raw = subprocess.check_output(["ffmpeg", "-nostdin", "-v", "error", "-i", str(source),
                                   "-ac", "1", "-ar", str(SAMPLE_RATE), "-f", "s16le", "pipe:1"])
    heard, by_char = "", []
    previous_start = 0
    for token in meta["words"]:
        start, end = token["startTime"], token["endTime"]
        assert previous_start <= start <= end, (scene, token)
        previous_start = start
        word = letters(token["word"])
        if word:
            heard += word
            by_char.extend([(start, True)] + [(end, False)] * (len(word) - 1))
    assert heard == letters(narration), f"第 {scene} 镜服务端词时标与确认口播不一致"
    body_frames = max(math.ceil(len(raw) / FRAME_BYTES), frame_at(max(w["endTime"] for w in meta["words"])))
    pause_frames = PAUSES.get(scene, 0) * FPS
    length = body_frames + pause_frames

    character = 0
    cues = []
    for line in lines:
        timestamp, at_word_start = by_char[character]
        if REVEALS.get(scene) == line:
            assert at_word_start, f"第 {scene} 镜揭晓需用词起音"
        cues.append({"from": frame_at(timestamp), "text": line})
        character += len(letters(line))
    for index, cue in enumerate(cues):
        cue["to"] = cues[index + 1]["from"] if index + 1 < len(cues) else length
        assert cue["from"] < cue["to"], (scene, cue)
    events = {event: cues[index]["from"] for event, index in EVENTS[scene].items()}
    return {"id": scene, "length": length, "speechEnd": body_frames, "pauseFrames": pause_frames,
            "cues": cues, "events": events}, raw.ljust(length * FRAME_BYTES, b"\0")


def load_page(name):
    lab = LESSON / "实验"
    result = json.loads((lab / f"{name}实测.json").read_text())
    assert hashlib.sha256((lab / result["file"]).read_bytes()).hexdigest() == result["sha256"]
    panels = [block for block in result["main_blocks"] if "tab" in block]
    return {"host": result["url"].removeprefix("https://"), "title": result["main_blocks"][0]["text"],
            "tabs": [block["tab"] for block in panels], "sentences": [block["text"] for block in panels],
            "allText": result["all_text"], "records": result["records"]}


def main():
    script = (LESSON / "口播稿.txt").read_text().strip().split("\n\n")
    build = HERE / ".build"
    build.mkdir(exist_ok=True)
    pack = {"page": load_page("网页"), "practice": load_page("练习")}
    for key, scene_ids in SAMPLES.items():
        pcm, shots, captions = bytearray(), [], []
        for scene in scene_ids:
            shot, waveform = prepare_shot(scene, script[scene - 1])
            start = len(pcm) // FRAME_BYTES
            shot["from"] = start
            shot["to"] = start + shot["length"]
            if shot["pauseFrames"]:
                silence = waveform[shot["speechEnd"] * FRAME_BYTES:]
                assert len(silence) == shot["pauseFrames"] * FRAME_BYTES and not any(silence)
            pcm.extend(waveform)
            shots.append(shot)
            for cue in shot["cues"]:
                begin, end = (timecode(start + cue[k]) for k in ("from", "to"))
                captions.append(f"{len(captions) + 1}\n{begin} --> {end}\n{cue['text']}\n")
        with wave.open(str(build / f"{key}.wav"), "wb") as output:
            output.setparams((1, 2, SAMPLE_RATE, 0, "NONE", "not compressed"))
            output.writeframes(pcm)
        (HERE / f"{key}.srt").write_text("\n".join(captions))
        if key == "full":
            (LESSON / "中文字幕-完整审片.srt").write_text("\n".join(captions))
        pack[key] = {"fps": FPS, "durationInFrames": len(pcm) // FRAME_BYTES, "shots": shots}
    (HERE / "timing.json").write_text(json.dumps(pack, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    main()
