#!/usr/bin/env python3
"""仅离线准备第08课07—10镜刘飞2.0样片；不生成语音、不联网、不轮询。

根代理把原始 request.json / 完整 CLI stdout response.json 及其 local_path 音频
放入 assets/voice-source/{07,08,09,10}/ 后运行本文件。无参数才构建；
--check-inputs 只读检查文件/请求/服务端词覆盖，--self-test 只做内存逻辑测试。
输入未齐或不可验证时立即非零退出，不生成占位、猜测词时标或改写原始文件。

只替换 assets/sample-07-10/ 下 OUTPUT_NAMES 所列八个产物。完整源音频一次
解码到48k/16bit/mono PCM，不裁首尾、不拉伸；09在源末尾与服务端末词的
较晚者向上对齐帧，再额外插入120帧全零PCM。RMS只留诊断，绝不据此裁音。
词内没有子词时标时只允许保守延后到该服务端词末，不按字等分。
所有时标均尚非真实phonetic听审；脚本从不将其标为已听审。
"""

from __future__ import annotations

import argparse
import array
from dataclasses import dataclass
from decimal import Decimal, ROUND_CEILING
from fractions import Fraction
import hashlib
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata
import wave

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
LESSON = ROOT / "lessons/08-knowledge-data-sources"
BOARD = LESSON / "分镜"
EXPERIMENT = LESSON / "实验"
VOICE = HERE / "assets/voice-source"
OUTPUT = HERE / "assets/sample-07-10"
IDS = (7, 8, 9, 10)
FPS = 30
RATE = 48000
SAMPLES_PER_FRAME = RATE // FPS  # 恰好1600，不使用浮点长度。
BYTES_PER_SAMPLE = 2
BYTES_PER_FRAME = SAMPLES_PER_FRAME * BYTES_PER_SAMPLE
PAUSE_FRAMES = 120
RMS_WINDOW_SAMPLES = RATE // 100
RMS_THRESHOLD_DBFS = -50
AAC_PAUSE_MAX_RMS_DBFS = -60
# 严重超界可能是毫秒误当秒：报错，不自动换算或给音轨补数秒空白。
MAX_SERVICE_OVERRUN_SECONDS = 1
MODEL = "doubao-seed-tts-2.0"
SPEAKER = "zh_male_liufei_uranus_bigtts"
OUTPUT_NAMES = (
    "timing.json", "source.json", "narration.wav", "narration.m4a",
    "subtitles.srt", "B-文字层.png", "B-纯图像.png", "prep-verification.json",
)
# 已审真实原页的字节锁；两文件相同是本次同文同页对照的真实结果。
REVIEWED_PAGE_SHA256 = {
    "B-文字层.png": "c3348502b0ca464eb446de96362ae5855017bc3be8fef39b092d92e858aef037",
    "B-纯图像.png": "c3348502b0ca464eb446de96362ae5855017bc3be8fef39b092d92e858aef037",
}

# 每组为1—2行意群字幕，完整覆盖已审原句；不用分镜的静态caption字段。
# 两个结果意群另与对应揭晓事件共用帧，禁止提前显示答案。
CAPTION_LINES = {
    7: [
        ["继续用上节课的", "虚构笔记应用。"],
        ["新版说明 B 写着："],
        ["“离线时只能看到笔记标题，"],
        ["打开正文需要联网。”"],
        ["我把同一句原文", "做成两份 PDF。"],
    ],
    8: [
        ["一份保留可提取的文字，"],
        ["也就是文字层；"],
        ["另一份把整页变成图片，"],
        ["模拟没有文字层的扫描页。"],
        ["打开看，", "两份都能读到这句话。"],
    ],
    9: [
        ["我用程序按同一种方法", "读取两份 PDF："],
        ["只取文件里已有的文字，"],
        ["不识别图片里的字。"],
        ["你觉得两份都能取出原句吗？"],
    ],
    10: [
        ["实际运行后，"],
        ["保留文字的那份"],
        ["取出了完整原句。"],
        ["只存图片的那份，"],
        ["没有取到文字。"],
        ["这不代表页面没有内容，"],
        ["只是当前这一步"],
        ["没有识别图片里的字。"],
    ],
}
# (镜号, 唯一上下文, 起音锚点)。完整原句比“取出”更保守，绝不提前揭晓。
CUE_TEXT = {
    "quote": (7, "离线时只能看到笔记标题", "离线"),
    "formats": (7, "我把同一句原文做成两份PDF", "两份PDF"),
    "method": (9, "只取文件里已有的文字", "只取"),
    "noOcr": (9, "不识别图片里的字", "不识别"),
    "question": (9, "你觉得两份都能取出原句吗", "你觉得"),
    "textResult": (10, "保留文字的那份取出了完整原句", "完整原句"),
    "imageResult": (10, "只存图片的那份没有取到文字", "没有"),
    "caveat": (10, "这不代表页面没有内容", "这不代表"),
}
CAPTION_GATES = {(10, 2): "textResult", (10, 4): "imageResult"}
RESPONSE_FIELDS = {"local_path", "audio_bytes", "log_id", "usage", "subtitles"}


class PrepError(Exception):
    def __init__(self, code, message, **details):
        super().__init__(message)
        self.code, self.details = code, details


def require(condition, message, code="validation_failed", **details):
    if not condition:
        raise PrepError(code, message, **details)


def label(path):
    path = Path(path)
    try:
        return path.relative_to(ROOT).as_posix()
    except ValueError:
        return str(path)


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def file_sha(path):
    return sha256(Path(path).read_bytes())


def load_json(path):
    def invalid_constant(value):
        raise ValueError(f"JSON不允许非有限数字：{value}")
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"), parse_constant=invalid_constant)
    except (UnicodeError, ValueError) as exc:
        raise PrepError("invalid_json", f"原始JSON不可解析：{label(path)}", detail=str(exc)) from exc


def dump_json(path, value):
    Path(path).write_text(json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + "\n",
                          encoding="utf-8")


def normalized(text):
    # 仅做NFKC、大小写、空白/标点归一；不擅自把字母或数字改成发音文本。
    return "".join(c for c in unicodedata.normalize("NFKC", text).upper() if c.isalnum())


def no_space(text):
    return re.sub(r"\s+", "", text)


def ceil_frame(seconds):
    return int((Decimal(str(seconds)) * FPS).to_integral_value(rounding=ROUND_CEILING))


def frames_for_samples(samples):
    return (samples + SAMPLES_PER_FRAME - 1) // SAMPLES_PER_FRAME


def numeric(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def unwrap_response(stdout, scene_id):
    require(isinstance(stdout, dict), f"{scene_id:02d} response须为完整CLI stdout对象",
            code="unsupported_response_schema")
    require(stdout.get("success") is not False, f"{scene_id:02d} CLI stdout报告失败")
    at_root = RESPONSE_FIELDS <= stdout.keys()
    data = stdout.get("data")
    in_data = isinstance(data, dict) and RESPONSE_FIELDS <= data.keys()
    require(not (at_root and in_data), f"{scene_id:02d} 根层和data均有音频字段，拒绝猜测",
            code="ambiguous_response_schema")
    if at_root:
        return stdout, "$"
    if in_data:
        return data, "$.data"  # 唯一明确支持的包裹；保留完整原stdout不改写。
    raise PrepError("unsupported_response_schema", f"{scene_id:02d} 返回字段不符合已声明契约",
                    expected=sorted(RESPONSE_FIELDS), actual_root_keys=sorted(stdout),
                    actual_data_keys=sorted(data) if isinstance(data, dict) else None)


@dataclass(frozen=True)
class Word:
    text: str
    char_from: int
    char_to: int
    start: float
    end: float
    confidence: float


def parse_words(subtitles, narration, scene_id):
    require(isinstance(subtitles, list) and subtitles, f"{scene_id:02d} 缺服务端subtitles数组",
            code="unverified_word_coverage")
    words, raw_words, transcript, sentence_texts = [], [], "", []
    previous_start, previous_end = -1, -1
    for sentence_index, sentence in enumerate(subtitles):
        require(isinstance(sentence, dict) and isinstance(sentence.get("text"), str)
                and isinstance(sentence.get("words"), list) and sentence["words"],
                f"{scene_id:02d} 第{sentence_index}段缺text或words", code="unverified_word_coverage")
        sentence_plain = ""
        for word_index, raw in enumerate(sentence["words"]):
            where = f"{scene_id:02d}.subtitles[{sentence_index}].words[{word_index}]"
            require(isinstance(raw, dict) and {"word", "startTime", "endTime", "confidence"} <= raw.keys(),
                    f"{where} 缺已声明词字段", code="unsupported_word_schema")
            text, start, end, confidence = (raw[k] for k in ("word", "startTime", "endTime", "confidence"))
            require(isinstance(text, str) and numeric(start) and numeric(end) and numeric(confidence),
                    f"{where} 的词/秒时标/confidence类型无效")
            require(0 <= start <= end and 0 <= confidence <= 1, f"{where} 的时标或置信度越界")
            require(start >= previous_start and end >= previous_end, f"{where} 服务端词时标倒退")
            previous_start, previous_end = start, end
            token = normalized(text)
            if token:
                require(end > start, f"{where} 非空词没有有效时长", code="unverified_word_coverage")
                words.append(Word(text, len(transcript), len(transcript) + len(token), start, end, confidence))
            raw_words.append(raw)
            sentence_plain += token
            transcript += token
        require(sentence_plain == normalized(sentence["text"]),
                f"{scene_id:02d} 第{sentence_index}段词覆盖不全；不等分、不瞎补",
                code="unverified_word_coverage", expected=normalized(sentence["text"]), actual=sentence_plain)
        sentence_texts.append(sentence["text"])
    expected = normalized(narration)
    require(normalized("".join(sentence_texts)) == expected and transcript == expected and words,
            f"{scene_id:02d} 服务端字幕/词未完整匹配已审口播", code="unverified_word_coverage",
            expected=expected, actual=transcript)
    return words, raw_words


def boundary_at(words, char_index):
    """不产生任何字内估计。词内锚点退到整词末，明确记录其延后性质。"""
    for word in words:
        if word.char_from <= char_index < word.char_to:
            exact = char_index == word.char_from
            return (word.start if exact else word.end), {
                "rule": "service_word_start" if exact else "containing_service_word_end_conservative",
                "word": word.text, "startTime": word.start, "endTime": word.end,
                "confidence": word.confidence, "normalized_char_offset_in_word": char_index - word.char_from,
                "phonetic_onset_verified": False,
            }
    raise PrepError("unverified_word_coverage", "锚点不在已覆盖的服务端词中", normalized_char_index=char_index)


def cue_boundary(take, phrase, anchor):
    plain, phrase, anchor = normalized(take["narration"]), normalized(phrase), normalized(anchor)
    pos = plain.find(phrase)
    require(pos >= 0 and plain.find(phrase, pos + 1) < 0 and phrase.count(anchor) == 1,
            f"{take['id']:02d} 事件短语或锚点不能唯一定位", phrase=phrase, anchor=anchor)
    return boundary_at(take["words"], pos + phrase.index(anchor))


def load_evidence(*, include_voice_files=True):
    paths = [BOARD / "镜头数据.json", BOARD / "校验记录.json", LESSON / "口播稿.txt",
             EXPERIMENT / "来源记录.json", EXPERIMENT / "实验输出.json", EXPERIMENT / "教学原文.txt"]
    paths += [BOARD / "素材" / name for name in REVIEWED_PAGE_SHA256]
    if include_voice_files:
        for scene_id in IDS:
            paths += [VOICE / f"{scene_id:02d}" / name for name in ("request.json", "response.json")]
    missing = [label(path) for path in paths if not path.is_file()]
    empty = [label(path) for path in paths if path.is_file() and path.stat().st_size == 0]
    require(not missing and not empty, "原始输入缺失或仍为空文件；未运行ffmpeg、未写任何样片产物，也不会轮询。",
            code="missing_inputs", missing=missing, empty=empty)
    input_hashes = {label(path): file_sha(path) for path in paths}
    board = load_json(BOARD / "镜头数据.json")
    review = load_json(BOARD / "校验记录.json")
    scenes = {s["id"]: s for s in board["scenes"]}
    require(len(scenes) == len(board["scenes"]) and all(i in scenes for i in IDS), "镜头编号重复或缺07—10")
    require(review["source_data_sha256"] == file_sha(BOARD / "镜头数据.json"), "镜头数据不匹配静帧审查哈希")
    require(review["narration_sha256"] == file_sha(LESSON / "口播稿.txt"), "确认口播不匹配静帧审查哈希")
    require(no_space("".join(s["narration"] for s in board["scenes"]))
            == no_space((LESSON / "口播稿.txt").read_text(encoding="utf-8")), "拆镜未逐字覆盖确认口播")
    for scene_id in IDS:
        text = "".join("".join(lines) for lines in CAPTION_LINES[scene_id])
        require(text == scenes[scene_id]["narration"], f"{scene_id:02d} 意群字幕与已审原句不逐字相同")
        require(scenes[scene_id]["pause_after_narration_seconds"] == (4 if scene_id == 9 else 0),
                f"{scene_id:02d} 分镜停顿约定改变")
        require(all(1 <= len(lines) <= 2 and all(0 < len(line) <= 21 for line in lines)
                    for lines in CAPTION_LINES[scene_id]), "字幕行数/行宽超约定")
    source_record = load_json(EXPERIMENT / "来源记录.json")
    experiment = load_json(EXPERIMENT / "实验输出.json")
    quote = (EXPERIMENT / "教学原文.txt").read_text(encoding="utf-8").rstrip("\r\n")
    require(experiment["checks_passed"] is True and experiment["expected_text"] == quote, "实验原句/校验结果不符")
    require(experiment["method"] == "PDFKit.PDFPage.string；不调用OCR", "读取方法已改变，须重新审查")
    require(source_record["source_id"] == "B" and len(source_record["representations"]) == 2, "不是已审同源B对照")
    require(source_record["original_text_file"] == "教学原文.txt" and
            all(isinstance(source_record[key], str) and source_record[key].strip()
                for key in ("title", "creator", "app_version", "relationship")), "来源登记字段缺失或原句路径改变")
    records = {record["file"]: record for record in experiment["records"]}
    require(len(records) == 2, "实验记录必须是已审的两份PDF")
    counts, positions = {}, []
    for key, suffix in (("text", "文字层"), ("image", "纯图像")):
        filename = f"输入/新版说明-{suffix}.pdf"
        require(filename in records, f"实验缺{filename}")
        record = records[filename]
        pdf = EXPERIMENT / filename
        require(pdf.is_file(), "实验PDF原件缺失", code="missing_inputs", missing=[label(pdf)])
        pdf_hash = file_sha(pdf)
        require(pdf_hash == record["sha256"], "PDF原件不匹配实测SHA", file=label(pdf))
        input_hashes[label(pdf)] = pdf_hash
        require(record["source_id"] == "B" and record["page"] == record["page_count"] == 1, "PDF来源或页码改变")
        raw = record["raw_text"]
        require(record["raw_text_was_nil"] == (raw is None), "nil与原始字符串记录相矛盾")
        require(raw is None or isinstance(raw, str), "实验raw_text类型无效")
        plain = no_space(raw) if raw is not None else ""
        require(plain == record["text_without_whitespace"] and len(plain) == record["non_whitespace_character_count"],
                "实验字符数/归一化检查值不符")
        require((plain == quote and raw is not None and record["matches_expected_text"] is True) if key == "text"
                else (raw is None and record["matches_expected_text"] is False), "实验实际结果已改变")
        counts[key] = len(plain)
        representation = [r for r in source_record["representations"] if r["file"] == filename]
        require(len(representation) == 1 and representation[0]["locator"] == "第1页", "来源页码记录不一致")
        positions.append(representation[0]["locator"])
        paths.append(pdf)
    require(counts == {"text": 21, "image": 0}, "本次实测不再是21/0，禁止沿用旧结果")
    for name, expected_sha in REVIEWED_PAGE_SHA256.items():
        require(file_sha(BOARD / "素材" / name) == expected_sha, "真实原页不匹配已审素材SHA", file=name)
    source = {"id": source_record["source_id"], "title": source_record["title"], "quote": quote,
              "creator": source_record["creator"], "version": source_record["app_version"],
              "position": positions[0], "counts": counts, "countUnit": "去空白字符数（含标点），不是Token数",
              "experiment": {"method": experiment["method"], "records": experiment["records"],
                             "ocrRun": False, "relationship": source_record["relationship"]}}
    return scenes, source, paths, input_hashes


def resolve_audio(raw_path, request_dir):
    require(isinstance(raw_path, str) and raw_path.strip() and not re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*://", raw_path),
            "local_path必须是本地文件路径，不下载、不请求网络", code="unsupported_audio_path")
    path = Path(raw_path).expanduser()
    candidates = [path.resolve()] if path.is_absolute() else list(dict.fromkeys(
        ((request_dir / path).resolve(), (ROOT / path).resolve())))
    existing = [p for p in candidates if p.is_file()]
    require(existing, "response已存在，但local_path音频缺失；不轮询。", code="missing_inputs",
            missing=[label(p) for p in candidates])
    require(len(existing) == 1, "相对local_path有两个有效文件，拒绝猜测", candidates=[label(p) for p in existing])
    require(not existing[0].is_relative_to(OUTPUT.resolve()), "禁止用上次派生音轨充当原始TTS再次重编")
    return existing[0], "absolute" if path.is_absolute() else ("request_directory" if existing[0] == candidates[0] else "repository_root")


def load_takes(scenes):
    takes, profiles = [], set()
    for scene_id in IDS:
        directory = VOICE / f"{scene_id:02d}"
        request, stdout = load_json(directory / "request.json"), load_json(directory / "response.json")
        require(isinstance(request, dict), f"{scene_id:02d} request须为对象")
        required = {"scene_id", "narration", "model", "speaker", "sample_rate", "output_format", "profile"}
        require(required <= request.keys(), f"{scene_id:02d} request缺必需字段", missing=sorted(required - request.keys()))
        value = request["scene_id"]
        require((type(value) is int and value == scene_id) or
                (isinstance(value, str) and value in (str(scene_id), f"{scene_id:02d}")), f"{scene_id:02d} scene_id不符")
        narration = scenes[scene_id]["narration"]
        require(request["narration"] == narration, f"{scene_id:02d} request旁白与已审原句不逐字相同")
        digest = sha256(narration.encode("utf-8"))
        hash_keys = [key for key in ("narration_sha256", "narrationSha256") if key in request]
        require(hash_keys and all(request[key] == digest for key in hash_keys), f"{scene_id:02d} 旁白SHA缺失或不符",
                expected_utf8_sha256=digest, accepted_fields=["narration_sha256", "narrationSha256"])
        require(request["model"] == MODEL and request["speaker"] == SPEAKER, f"{scene_id:02d} 不是已授权刘飞2.0")
        require(type(request["sample_rate"]) is int and request["sample_rate"] > 0, f"{scene_id:02d} sample_rate须为正整数")
        require(isinstance(request["output_format"], str) and request["output_format"], f"{scene_id:02d} output_format无效")
        require(isinstance(request["profile"], str) and request["profile"].strip(), f"{scene_id:02d} profile须为非空名称")
        profiles.add(request["profile"])
        response, payload_path = unwrap_response(stdout, scene_id)
        require(type(response["audio_bytes"]) is int and response["audio_bytes"] > 0,
                f"{scene_id:02d} audio_bytes应为实际文件字节数整数；未推断base64或其他含义",
                code="unsupported_response_schema", actual_type=type(response["audio_bytes"]).__name__)
        require(isinstance(response["log_id"], (str, int)) and not isinstance(response["log_id"], bool)
                and str(response["log_id"]).strip(), f"{scene_id:02d} log_id无效")
        audio_path, path_rule = resolve_audio(response["local_path"], directory)
        require(audio_path.stat().st_size == response["audio_bytes"], f"{scene_id:02d} audio_bytes不匹配实际返回文件大小",
                declared=response["audio_bytes"], actual=audio_path.stat().st_size)
        words, raw_words = parse_words(response["subtitles"], narration, scene_id)
        takes.append({"id": scene_id, "request": request, "response": response, "payload_path": payload_path,
                      "hash_keys": hash_keys, "narration": narration, "narration_sha256": digest,
                      "audio_path": audio_path, "audio_sha256": file_sha(audio_path),
                      "path_rule": path_rule, "words": words, "raw_words": raw_words})
    require(len(profiles) == 1, "四镜profile不一致，须根代理核对，不自动混用")
    return takes


def run(command, *, cwd=None, input_bytes=None, strict_error_stderr=False):
    # 仅由固定-loglevel error的解码入口启用；普通命令的合法stderr不因此失败。
    try:
        result = subprocess.run(command, cwd=cwd, input=input_bytes, stdout=subprocess.PIPE,
                                stderr=subprocess.PIPE, timeout=180, check=False)
    except (OSError, subprocess.TimeoutExpired) as exc:
        raise PrepError("local_tool_failed", "本地媒体命令未完成；没有网络或重试回退。",
                        command=command, detail=str(exc),
                        stderr=(getattr(exc, "stderr", None) or b"").decode("utf-8", errors="replace")) from exc
    stderr = (result.stderr or b"").decode("utf-8", errors="replace")
    require(result.returncode == 0, "本地媒体命令失败；不改参数重试、不替代编码器。", code="local_tool_failed",
            command=command, exit_code=result.returncode, stderr=stderr)
    require(not strict_error_stderr or not stderr.strip(),
            "解码虽返回0但仍有error级stderr，拒绝把可能不完整的PCM作为完整源。", code="local_tool_failed",
            command=command, exit_code=result.returncode, stderr=stderr)
    return result.stdout


def probe(path):
    value = json.loads(run(["ffprobe", "-v", "error", "-protocol_whitelist", "file,pipe",
                            "-show_streams", "-show_format", "-of", "json", str(path)]))
    streams = [s for s in value["streams"] if s.get("codec_type") == "audio"]
    require(len(streams) == 1, "原始/输出文件须恰有一条音轨", file=label(path))
    stream = streams[0]
    return {"codec_name": stream["codec_name"], "sample_rate": int(stream["sample_rate"]),
            "channels": stream["channels"], "format_name": value["format"]["format_name"],
            "time_base": stream["time_base"], "duration_ts": stream.get("duration_ts"),
            "duration": stream.get("duration"), "start_time": stream.get("start_time")}


def decode_command(path):
    return ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-xerror",
            "-protocol_whitelist", "file,pipe", "-i", str(path), "-map", "0:a:0",
            "-vn", "-sn", "-dn", "-ac", "1", "-ar", str(RATE), "-c:a", "pcm_s16le",
            "-fflags", "+bitexact", "-flags:a", "+bitexact", "-f", "s16le", "pipe:1"]


def decode_pcm(path):
    pcm = run(decode_command(path), strict_error_stderr=True)
    require(pcm and len(pcm) % BYTES_PER_SAMPLE == 0, "源文件未解码成完整16bit PCM", file=label(path))
    return pcm


def pcm_samples(pcm):
    samples = array.array("h")
    samples.frombytes(pcm)
    if sys.byteorder != "little":
        samples.byteswap()
    return samples


def rms_stats(samples):
    require(len(samples) > 0, "RMS窗口为空")
    energy = sum(int(s) ** 2 for s in samples) / len(samples)
    return {"samples": len(samples), "peak_abs_int16": max(abs(s) for s in samples),
            "rms_dbfs": 10 * math.log10(energy / (32768 ** 2)) if energy else None,
            "all_zero": energy == 0}


def envelope(pcm):
    samples = pcm_samples(pcm)
    threshold = (32768 ** 2) * 10 ** (RMS_THRESHOLD_DBFS / 10)
    last_active = None
    for start in range(0, len(samples), RMS_WINDOW_SAMPLES):
        end = min(start + RMS_WINDOW_SAMPLES, len(samples))
        window = samples[start:end]
        energy = sum(int(s) ** 2 for s in window) / len(window)
        if energy >= threshold:
            last_active = {"from_sample": start, "to_sample": end,
                           "from_seconds": start / RATE, "to_seconds": end / RATE,
                           "rms_dbfs": 10 * math.log10(energy / (32768 ** 2))}
    tail_start = max(0, len(samples) - RMS_WINDOW_SAMPLES)
    return {"window_samples": RMS_WINDOW_SAMPLES, "window_seconds": 0.01,
            "threshold_dbfs": RMS_THRESHOLD_DBFS, "last_window_above_threshold": last_active,
            "final_10ms_window": {"from_sample": tail_start, "to_sample": len(samples),
                                  **rms_stats(samples[tail_start:])},
            "meaning": "仅10ms能量诊断；弱读尾音可能低于阈值；不等于实际音素收音，绝不据此裁音。"}


def decode_takes(takes):
    format_codecs = {"mp3": {"mp3"}, "wav": None, "m4a": {"aac"}, "aac": {"aac"},
                     "flac": {"flac"}, "ogg": {"vorbis", "opus"}, "opus": {"opus"}}
    format_containers = {"mp3": {"mp3"}, "wav": {"wav"}, "m4a": {"mov", "mp4", "m4a"},
                         "aac": {"aac", "mov", "mp4", "m4a"}, "flac": {"flac"},
                         "ogg": {"ogg"}, "opus": {"ogg"}}
    for take in takes:
        metadata = probe(take["audio_path"])
        request = take["request"]
        declared = request["output_format"].lower()
        require(declared in format_codecs, "未支持的原始output_format；不猜PCM位宽或容器", output_format=declared)
        require(metadata["sample_rate"] == request["sample_rate"], f"{take['id']:02d} 实际采样率不匹配request",
                declared=request["sample_rate"], actual=metadata["sample_rate"])
        allowed = format_codecs[declared]
        require(bool(set(metadata["format_name"].split(",")) & format_containers[declared]),
                f"{take['id']:02d} 实际容器不匹配output_format", declared=declared, actual=metadata)
        require(metadata["codec_name"] in allowed if allowed is not None else "wav" in metadata["format_name"].split(","),
                f"{take['id']:02d} 实际编码不匹配output_format", declared=declared, actual=metadata)
        pcm = decode_pcm(take["audio_path"])
        count = len(pcm) // BYTES_PER_SAMPLE
        last_end = max(w["endTime"] for w in take["raw_words"])
        require(take["words"][-1].start < count / RATE and last_end <= count / RATE + MAX_SERVICE_OVERRUN_SECONDS,
                f"{take['id']:02d} 词秒时标严重超出完整源PCM，拒绝自动猜时间单位",
                source_seconds=count / RATE, last_service_end_seconds=last_end)
        rms = envelope(pcm)
        require(rms["last_window_above_threshold"] is not None, f"{take['id']:02d} 未检出高于诊断阈值的窗口，须人工核查")
        take.update(pcm=pcm, sample_count=count, metadata=metadata, rms=rms,
                    last_service_end=last_end, full_frames=max(frames_for_samples(count), ceil_frame(last_end)))


def make_plan(takes, scenes):
    shots, captions, events, cue_evidence, caption_evidence, blocks = [], [], {}, {}, [], []
    cursor = 0
    for take in takes:
        scene_id = take['id']
        duration = take["full_frames"] + (PAUSE_FRAMES if scene_id == 9 else 0)
        shot = {"id": scene_id, "from": cursor, "to": cursor + duration,
                "title": scenes[scene_id]["title"], "section": scenes[scene_id]["section"]}
        shots.append(shot)
        take["shot"] = shot
        padded = take["pcm"] + bytes(duration * BYTES_PER_FRAME - len(take["pcm"]))
        require(len(padded) == duration * BYTES_PER_FRAME and padded[:len(take["pcm"])] == take["pcm"],
                "完整源PCM未逐样本保留")
        blocks.append(padded)
        for name, (cue_id, phrase, anchor) in CUE_TEXT.items():
            if cue_id != scene_id:
                continue
            seconds, evidence = cue_boundary(take, phrase, anchor)
            events[name] = cursor + ceil_frame(seconds)
            cue_evidence[name] = {"scene_id": scene_id, "phrase": phrase, "anchor": anchor,
                                  "source_seconds": seconds, "absolute_frame": events[name], **evidence}
        cursor += duration
    by_id = {s["id"]: s for s in shots}
    take9 = next(t for t in takes if t["id"] == 9)
    events.update(originals=by_id[8]["from"], pauseStart=by_id[9]["from"] + take9["full_frames"],
                  pauseEnd=by_id[10]["from"])
    for take in takes:
        scene_id, shot, offset, local = take['id'], take["shot"], 0, []
        for index, lines in enumerate(CAPTION_LINES[scene_id]):
            text = "".join(lines)
            seconds, evidence = boundary_at(take["words"], offset)
            start = shot["from"] + ceil_frame(seconds)
            gate = CAPTION_GATES.get((scene_id, index))
            if gate:
                start = max(start, events[gate])
            local.append({"from": start, "lines": lines})
            caption_evidence.append({"scene_id": scene_id, "text": text, "from": start,
                                     "source_boundary_seconds": seconds, "gate": gate, **evidence})
            offset += len(normalized(text))
        require(offset == len(normalized(take["narration"])), "字幕覆盖索引不完整")
        for index, caption in enumerate(local):
            caption["to"] = local[index + 1]["from"] if index + 1 < len(local) else shot["to"]
            require(shot["from"] <= caption["from"] < caption["to"] <= shot["to"],
                    "服务端词边界不足以区分本次意群字幕；须复核/合并意群，不做字级等分",
                    code="unverified_caption_boundary", scene_id=scene_id, caption=caption)
        captions.extend(local)
    timing = {"fps": FPS, "durationInFrames": cursor, "shots": shots, "captions": captions, "events": events}
    pcm = b"".join(blocks)
    validate_plan(timing, pcm, takes)
    return timing, pcm, cue_evidence, caption_evidence


def validate_plan(timing, pcm, takes):
    shots, captions, events = (timing[k] for k in ("shots", "captions", "events"))
    require([s["id"] for s in shots] == list(IDS) and shots[0]["from"] == 0, "样片必须仅有07—10连续镜头")
    require(all(a["to"] == b["from"] for a, b in zip(shots, shots[1:])), "镜头不连续")
    require(shots[-1]["to"] == timing["durationInFrames"] and len(pcm) == timing["durationInFrames"] * BYTES_PER_FRAME,
            "PCM长度必须严格等于durationInFrames×1600采样")
    require(all(type(v) is int and 0 <= v < timing["durationInFrames"] for v in events.values()), "事件不是片内绝对整数帧")
    by_id = {s["id"]: s for s in shots}
    require(by_id[7]["from"] <= events["quote"] <= events["formats"] < by_id[7]["to"], "07引用/形态事件越界")
    require(events["originals"] <= by_id[8]["from"], "两份原页未在08起点展齐")
    require(by_id[9]["from"] <= events["method"] < events["noOcr"] < events["question"] < events["pauseStart"],
            "09方法/无OCR/问题/收音边界顺序无效")
    require(events["pauseEnd"] == by_id[9]["to"] == by_id[10]["from"]
            and events["pauseEnd"] - events["pauseStart"] == PAUSE_FRAMES, "额外停顿不是完整120帧/4秒")
    require(by_id[10]["from"] <= events["textResult"] < events["imageResult"] < events["caveat"] < by_id[10]["to"],
            "10两个结果及解释的事件顺序无效")
    previous_to = 0
    for caption in captions:
        require(previous_to <= caption["from"] < caption["to"] <= timing["durationInFrames"], "字幕重叠或越界")
        require(1 <= len(caption["lines"]) <= 2, "字幕必须1—2行")
        previous_to = caption["to"]
    question = [c for c in captions if "".join(c["lines"]) == CAPTION_LINES[9][-1][0]]
    require(len(question) == 1 and question[0]["from"] <= events["pauseStart"]
            and question[0]["to"] == events["pauseEnd"], "问句字幕未覆盖整个停顿")
    pause = pcm[events["pauseStart"] * BYTES_PER_FRAME:events["pauseEnd"] * BYTES_PER_FRAME]
    require(len(pause) == PAUSE_FRAMES * BYTES_PER_FRAME and not any(pause), "停顿PCM不是精确4秒全零")
    for take in takes:
        offset = take["shot"]["from"] * BYTES_PER_FRAME
        require(pcm[offset:offset + len(take["pcm"])] == take["pcm"], "源PCM被裁切/重采样后再改动")
        end = (offset + len(take["pcm"])) // BYTES_PER_SAMPLE
        require((take["shot"]["from"] + take["full_frames"]) * SAMPLES_PER_FRAME >= end, "源音频尾部被切断")
    take9 = next(t for t in takes if t["id"] == 9)
    local_pause = events["pauseStart"] - by_id[9]["from"]
    require(local_pause >= frames_for_samples(take9["sample_count"]) and local_pause >= ceil_frame(take9["last_service_end"]),
            "09停顿早于源文件末尾或末服务端词终点")


def srt_milliseconds(frame, *, end=False):
    require(type(frame) is int and frame >= 0, "SRT边界须为非负整数帧", code="invalid_srt_boundary")
    # 起点ceil不抢先；终点floor不越过精确帧末尾（包括最终片尾）。
    return (frame * 1000 + (0 if end else FPS - 1)) // FPS


def srt_time(frame, *, end=False):
    ms = srt_milliseconds(frame, end=end)
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"


def srt_text(captions):
    chunks, previous_to = [], 0
    for index, caption in enumerate(captions, 1):
        start_frame, end_frame = caption["from"], caption["to"]
        start_ms = srt_milliseconds(start_frame)
        end_ms = srt_milliseconds(end_frame, end=True)
        require(previous_to <= start_ms < end_ms, "SRT字幕毫秒区间无效或重叠", code="invalid_srt_boundary",
                caption_index=index, from_ms=start_ms, to_ms=end_ms, previous_to_ms=previous_to)
        chunks.append(f"{index}\n{srt_time(start_frame)} --> {srt_time(end_frame, end=True)}\n"
                      + "\n".join(caption["lines"]) + "\n")
        previous_to = end_ms
    return "\n".join(chunks)


def output_scope():
    # 不接受任意输出参数、不经过符号链接写出授权范围、不清理目录中其他文件。
    require(not (HERE / "assets").is_symlink() and not OUTPUT.is_symlink(), "输出目录不得为符号链接")
    require(OUTPUT.resolve() == HERE / "assets/sample-07-10", "输出路径超出固定授权范围")
    for name in OUTPUT_NAMES:
        target = OUTPUT / name
        require(not target.is_symlink() and (not target.exists() or target.is_file()), "不能替换符号链接/目录", file=label(target))


def take_report(take):
    shot = take["shot"]
    end_frame = shot["from"] + take["full_frames"]
    return {"scene_id": take['id'], "request": label(VOICE / f"{take['id']:02d}" / "request.json"),
            "response": label(VOICE / f"{take['id']:02d}" / "response.json"),
            "response_payload_path": take["payload_path"], "narration_sha256": take["narration_sha256"],
            "request_sha_fields": take["hash_keys"], "request_profile": take["request"]["profile"],
            "requested_model": take["request"]["model"], "requested_speaker": take["request"]["speaker"],
            "requested_sample_rate": take["request"]["sample_rate"], "requested_format": take["request"]["output_format"],
            "original_audio": label(take["audio_path"]),
            "audio_path_resolution": take["path_rule"], "original_audio_sha256": take["audio_sha256"],
            "audio_bytes": take["response"]["audio_bytes"], "log_id": take["response"]["log_id"],
            "usage": take["response"]["usage"], "actual_source_metadata": take["metadata"],
            "decode_command_repository_root_relative": decode_command(label(take["audio_path"])),
            "decoded_pcm_sha256": sha256(take["pcm"]), "decoded_pcm_samples": take["sample_count"],
            "full_source_end_seconds": take["sample_count"] / RATE,
            "last_service_word": take["raw_words"][-1], "max_service_word_end_seconds": take["last_service_end"],
            "rms_diagnostic": take["rms"], "absolute_pcm_from_sample": shot["from"] * SAMPLES_PER_FRAME,
            "absolute_pcm_to_sample": shot["from"] * SAMPLES_PER_FRAME + take["sample_count"],
            "conservative_close_absolute_frame": end_frame,
            "post_source_zero_padding_samples": take["full_frames"] * SAMPLES_PER_FRAME - take["sample_count"],
            "added_pause_frames": PAUSE_FRAMES if take['id'] == 9 else 0,
            "all_source_pcm_preserved": True, "trimmed_samples": 0, "time_stretch": False,
            "phonetic_review_performed": False}


def build_outputs(takes, scenes, source, input_paths, input_hashes):
    require(shutil.which("ffmpeg") and shutil.which("ffprobe"), "需要本地ffmpeg和ffprobe，不自动安装", code="missing_local_tool")
    all_input_paths = list(dict.fromkeys(input_paths + [Path(__file__).resolve()] + [t["audio_path"] for t in takes]))
    input_hashes = dict(input_hashes)
    input_hashes[label(Path(__file__).resolve())] = file_sha(Path(__file__).resolve())
    input_hashes.update({label(t["audio_path"]): t["audio_sha256"] for t in takes})
    require(all(file_sha(path) == input_hashes[label(path)] for path in all_input_paths),
            "读取/验证期间原始输入改变；未生成产物")
    decode_takes(takes)
    timing, pcm, cue_evidence, caption_evidence = make_plan(takes, scenes)
    output_scope()
    OUTPUT.mkdir(parents=True, exist_ok=True)
    # 临时文件也只位于授权目录；全部验证成功后才逐项原子替换。只清理本上下文新建的目录。
    with tempfile.TemporaryDirectory(prefix=".prepare-sample-", dir=OUTPUT) as directory:
        stage = Path(directory)
        require(stage.resolve().parent == OUTPUT.resolve() and stage.name.startswith(".prepare-sample-"), "临时目录越界")
        dump_json(stage / "timing.json", timing)
        dump_json(stage / "source.json", source)
        (stage / "subtitles.srt").write_text(srt_text(timing["captions"]), encoding="utf-8")
        for name, expected_sha in REVIEWED_PAGE_SHA256.items():
            shutil.copyfile(BOARD / "素材" / name, stage / name)
            require(file_sha(stage / name) == expected_sha, "复制后的原页不匹配已审SHA", file=name)
        with wave.open(str(stage / "narration.wav"), "wb") as wav:
            wav.setnchannels(1)
            wav.setsampwidth(BYTES_PER_SAMPLE)
            wav.setframerate(RATE)
            wav.writeframes(pcm)
        with wave.open(str(stage / "narration.wav"), "rb") as wav:
            require((wav.getnchannels(), wav.getsampwidth(), wav.getframerate(), wav.getnframes())
                    == (1, 2, RATE, timing["durationInFrames"] * SAMPLES_PER_FRAME)
                    and wav.readframes(wav.getnframes()) == pcm, "WAV头或逐采样回读校验失败")
        # 唯一AAC编码：从组装后的PCM WAV一次编码；不经任何中间AAC/MP3。
        encode_command = ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
                          "-protocol_whitelist", "file,pipe", "-i", "narration.wav", "-map", "0:a:0",
                          "-map_metadata", "-1", "-c:a", "aac", "-aac_pns", "0", "-b:a", "144k",
                          "-threads", "1", "-fflags", "+bitexact", "-flags:a", "+bitexact",
                          "-movie_timescale", str(RATE), "-movflags", "+faststart", "narration.m4a"]
        run(encode_command, cwd=stage)
        aac_metadata = probe(stage / "narration.m4a")
        require((aac_metadata["codec_name"], aac_metadata["sample_rate"], aac_metadata["channels"]) == ("aac", RATE, 1),
                "输出不是48k/mono AAC")
        require(aac_metadata["duration_ts"] is not None and
                Fraction(aac_metadata["duration_ts"]) * Fraction(aac_metadata["time_base"])
                == Fraction(timing["durationInFrames"], FPS), "M4A编辑时间线长度不匹配帧时间线", actual=aac_metadata)
        decoded_aac = decode_pcm(stage / "narration.m4a")
        require(len(decoded_aac) >= len(pcm), "AAC解码短于完整PCM")
        events = timing["events"]
        pause_slice = slice(events["pauseStart"] * BYTES_PER_FRAME, events["pauseEnd"] * BYTES_PER_FRAME)
        aac_pause = rms_stats(pcm_samples(decoded_aac[pause_slice]))
        require(aac_pause["rms_dbfs"] is None or aac_pause["rms_dbfs"] <= AAC_PAUSE_MAX_RMS_DBFS,
                "AAC停顿能量超过诊断上限；须人工核查，不重试重编", actual=aac_pause)
        hashes = {name: file_sha(stage / name) for name in OUTPUT_NAMES if name != "prep-verification.json"}
        delayed = [name for name, value in cue_evidence.items() if value["rule"] != "service_word_start"]
        verification = {
            "schema_version": 1, "status": "local_preparation_verified_not_listened",
            "scope": "第08课07—10镜样片；非全片；没有TTS/ASR/网络调用",
            "fps": FPS, "durationInFrames": timing["durationInFrames"], "sample_rate": RATE,
            "channels": 1, "pcm_bits_per_sample": 16, "samples_per_frame": SAMPLES_PER_FRAME,
            "pcm_samples": len(pcm) // BYTES_PER_SAMPLE, "assembled_pcm_sha256": sha256(pcm),
            "input_sha256": input_hashes,
            "output_sha256": hashes,
            "verification_self_hash": "为避免递归自哈希，本文件实际SHA-256只在成功stdout的output_sha256中记录。",
            "takes": [take_report(take) for take in takes],
            "response_adaptations": [{"scene_id": t["id"], "payload_path": t["payload_path"]}
                                     for t in takes if t["payload_path"] != "$"],
            "events": cue_evidence, "caption_boundaries": caption_evidence,
            "word_alignment": "服务端完整词覆盖匹配已审文本；词内锚点保守取整词末；没有字级等分或伪造子词时标。",
            "delayed_event_boundaries_requiring_review": delayed,
            "pause": {"from": events["pauseStart"], "to": events["pauseEnd"], "frames": PAUSE_FRAMES,
                      "seconds": PAUSE_FRAMES / FPS, "pcm_samples": PAUSE_FRAMES * SAMPLES_PER_FRAME,
                      "pcm_all_zero": not any(pcm[pause_slice]),
                      "rule": "max(09完整解码源末尾,09全部服务端词终点)向上到帧，再额外追加120帧零PCM",
                      "aac_decoded_diagnostic": aac_pause, "aac_max_rms_dbfs": AAC_PAUSE_MAX_RMS_DBFS},
            "aac": {"encoder": "ffmpeg native aac", "pns": False, "encode_count_from_assembled_pcm": 1,
                    "encode_command": encode_command, "actual_metadata": aac_metadata,
                    "decoded_samples_including_codec_tail_padding": len(decoded_aac) // BYTES_PER_SAMPLE,
                    "note": "帧精确长度以PCM WAV及M4A编辑时间线验证；AAC有损解码可能有尾部编码填充及静音边缘振铃，不宣称逐采样全零。"},
            "tools": {name: run([name, "-version"]).decode("utf-8").splitlines()[0] for name in ("ffmpeg", "ffprobe")},
            "checks": {"narration_utf8_sha256": True, "full_server_word_coverage": True,
                       "all_full_source_pcm_preserved": True, "pcm_exact_duration_frames_times_1600": True,
                       "caption_overlap_free": True, "question_caption_until_pauseEnd": True,
                       "result_captions_gated_by_result_events": True, "pause_120_frames_zero_pcm": True,
                       "reviewed_original_pages_copied_and_hashed": True, "experiment_counts_from_output": source["counts"]},
            "phonetic_review": {"performed": False,
                                "distinction": "服务端词边界和10ms RMS窗只作对齐/能量证据；完整保留源音频提供保守收音边界，不能代替真实音素起止听审。",
                                "remaining": ["根代理/主公真实听审四镜读音、轻读句尾及接缝",
                                              "结合原声核查textResult、imageResult及答案字幕起音；本脚本未做phonetic听审",
                                              "按事件前一帧/出现帧及4秒停顿检查实际导出画面"]},
            "raw_inputs_modified": False, "rebuild": "同一输入与同一ffmpeg/Python环境离线重跑；仅覆盖固定八个产物，不清理其他文件。",
        }
        dump_json(stage / "prep-verification.json", verification)
        # 提交前再核对原始文件，避免根代理换音时混成前后两份输入。
        require(all(file_sha(path) == verification["input_sha256"][label(path)] for path in all_input_paths),
                "构建期间原始输入改变；未替换旧产物")
        output_scope()
        for name in OUTPUT_NAMES:
            staged, target = stage / name, OUTPUT / name
            require(staged.resolve().parent == stage.resolve() and target.parent.resolve() == OUTPUT.resolve(), "产物替换路径越界")
            os.replace(staged, target)
    # manifest不能含其自身真实SHA；成功stdout是含全部八项的完整校验账本。
    return {"status": "prepared_not_listened", "fps": FPS, "durationInFrames": timing["durationInFrames"],
            "output_directory": label(OUTPUT), "output_sha256": {name: file_sha(OUTPUT / name) for name in OUTPUT_NAMES},
            "pause": {"from": timing["events"]["pauseStart"], "to": timing["events"]["pauseEnd"],
                      "frames": PAUSE_FRAMES, "seconds": PAUSE_FRAMES / FPS},
            "response_adaptations": verification["response_adaptations"],
            "phonetic_review_performed": False}


def self_test():
    """只测试内存文本/算术，无音频、无占位文件、无ffmpeg、无原始输入读取。"""
    require(FPS == 30 and SAMPLES_PER_FRAME == 1600 and PAUSE_FRAMES == 4 * FPS, "固定规格错误")
    require(ceil_frame(0.1) == 3 and ceil_frame(0.100000001) == 4 and frames_for_samples(1601) == 2, "向上取帧错误")
    # 此处只有内存词边界测试，非音源或媒体产物。
    words, _ = parse_words([{"text": "完整。", "words": [
        {"word": "完整", "startTime": 1, "endTime": 2, "confidence": 1}]}], "完整。", 10)
    require(boundary_at(words, 0)[0] == 1 and boundary_at(words, 1)[0] == 2, "错误产生字内插值")
    try:
        parse_words([{"text": "完整原句", "words": [
            {"word": "完整", "startTime": 1, "endTime": 2, "confidence": 1}]}], "完整原句", 10)
    except PrepError as exc:
        require(exc.code == "unverified_word_coverage", "错误覆盖应报明确错误")
    else:
        raise PrepError("self_test_failed", "词覆盖不全未被拦截")
    payload = {key: None for key in RESPONSE_FIELDS}
    require(unwrap_response({"data": payload}, 7)[1] == "$.data", "单层data适配错误")
    require(unwrap_response(payload, 7)[1] == "$", "根层适配错误")
    require(srt_time(1) == "00:00:00,034" and srt_time(120) == "00:00:04,000", "SRT舍入错误")
    require(srt_time(1, end=True) == "00:00:00,033" and srt_time(121, end=True) == "00:00:04,033",
            "SRT终点不应越过精确帧末尾")
    for frame in range(122):
        require(srt_milliseconds(frame) * FPS >= frame * 1000 >= srt_milliseconds(frame, end=True) * FPS,
                "SRT起止边界越过原始帧区间")
    adjacent = [{"from": i, "to": i + 1, "lines": ["内存边界自检"]} for i in range(3)]
    text = srt_text(adjacent)
    require("00:00:00,000 --> 00:00:00,033" in text and "00:00:00,034 --> 00:00:00,066" in text,
            "SRT相邻字幕未按起ceil/终floor导出")
    try:
        srt_text([{"from": 0, "to": 2, "lines": ["甲"]}, {"from": 1, "to": 3, "lines": ["乙"]}])
    except PrepError as exc:
        require(exc.code == "invalid_srt_boundary", "SRT重叠应报明确错误")
    else:
        raise PrepError("self_test_failed", "SRT重叠未被拦截")
    return {"status": "self_test_ok", "checks": ["30fps/1600samples", "ceil_not_round",
            "no_subword_interpolation", "missing_word_coverage_rejected", "explicit_data_wrapper", "srt_no_earlier",
            "srt_end_not_later", "srt_non_overlapping"],
            "files_written": [], "media_generated": False}


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check-inputs", action="store_true", help="只读检查本地输入与词覆盖；不运行ffmpeg、不生成产物")
    mode.add_argument("--self-test", action="store_true", help="只运行内存文字/算术自检；不读音源、不写文件")
    args = parser.parse_args()
    if args.self_test:
        return self_test()
    scenes, source, inputs, input_hashes = load_evidence()
    takes = load_takes(scenes)
    if args.check_inputs:
        return {"status": "inputs_present_and_text_matched_not_audio_verified", "files_written": [],
                "scene_ids": list(IDS), "audio_paths": [label(t["audio_path"]) for t in takes],
                "response_payload_paths": {str(t["id"]): t["payload_path"] for t in takes},
                "remaining": "未解码/未构建/未听审；由根代理执行无参数构建后审阅。"}
    return build_outputs(takes, scenes, source, inputs, input_hashes)


if __name__ == "__main__":
    try:
        result = main()
    except PrepError as exc:
        print(json.dumps({"status": "not_prepared", "error": exc.code, "message": str(exc), **exc.details,
                          "no_polling": True, "raw_inputs_modified": False}, ensure_ascii=False, indent=2), file=sys.stderr)
        sys.exit(2)
    except (OSError, KeyError, TypeError, ValueError) as exc:
        print(json.dumps({"status": "not_prepared", "error": "invalid_local_input_or_io",
                          "message": str(exc), "no_polling": True, "raw_inputs_modified": False},
                         ensure_ascii=False, indent=2), file=sys.stderr)
        sys.exit(2)
    else:
        print(json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False))
