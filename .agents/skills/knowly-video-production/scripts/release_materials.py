"""七平台文件角色与发布校验，共用一份素材清单。"""
from __future__ import annotations

from dataclasses import dataclass
import re
import struct
from typing import Callable


@dataclass(frozen=True)
class Platform:
    directory: str
    title: str
    body: str
    covers: tuple[str, ...] = ('封面.jpg',)
    tags: str | None = None
    max_title_len: int | None = None


PLATFORMS = (
    Platform('01-抖音', '标题.txt', '整段描述.txt', ('封面.jpg', '横版封面-4比3.jpg')),
    Platform('02-小红书', '标题.txt', '笔记正文.txt', max_title_len=20),
    Platform('03-微信视频号', '短标题.txt', '视频描述.txt', max_title_len=16),
    Platform('04-快手', '标题.txt', '整段描述.txt'),
    Platform('05-B站', '标题.txt', '投稿简介.txt', tags='投稿标签.txt'),
    Platform('06-YouTube', '标题.txt', '视频说明.txt'),
    Platform('07-TikTok', '标题.txt', '整段描述.txt'),
)
COVER_SPECS: dict[str, tuple[tuple[int, int], ...]] = {
    # 竖屏课（第 01–16 课）沿用 3:4 / 9:16 / 4:3；16:9 横屏课（第 17 课起）允许 1920x1080（小红书亦兼容 4:3 1440x1080）
    '发布素材/01-抖音/封面.jpg': ((1080, 1440), (1920, 1080)),
    '发布素材/01-抖音/横版封面-4比3.jpg': ((1200, 900),),
    '发布素材/02-小红书/封面.jpg': ((1080, 1440), (1920, 1080), (1440, 1080)),
    '发布素材/03-微信视频号/封面.jpg': ((1080, 1440), (1920, 1080)),
    '发布素材/04-快手/封面.jpg': ((1080, 1920), (1920, 1080)),
    '发布素材/05-B站/封面.jpg': ((1200, 900), (1920, 1080)),
    # 第 01 课历史 YouTube 封面为 1920x1080，第 02 课起为 3840x2160
    '发布素材/06-YouTube/封面.jpg': ((3840, 2160), (1920, 1080)),
    '发布素材/07-TikTok/封面.jpg': ((1080, 1920), (1920, 1080)),
}
LINKED_TOPIC = re.compile(r'\[#([^\]]+)\]\(https://[^\s)]+\)')


def parse_jpeg_info(data: bytes) -> tuple[int, int, int] | None:
    """用纯标准库解析 JPEG 帧头，返回 (width, height, components)；非有效 JPEG 返回 None。"""
    if not data.startswith(b'\xff\xd8'):
        return None
    idx = 2
    length = len(data)
    while idx + 4 <= length:
        if data[idx] != 0xFF:
            return None
        while idx < length and data[idx] == 0xFF:
            idx += 1
        if idx >= length:
            return None
        marker = data[idx]
        idx += 1
        if marker in (0xD8, 0xD9) or (0xD0 <= marker <= 0xD7) or marker == 0x01:
            continue
        if idx + 2 > length:
            return None
        seg_len = struct.unpack('>H', data[idx:idx + 2])[0]
        if seg_len < 2 or idx + seg_len > length:
            return None
        if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
            if seg_len < 8:
                return None
            _, height, width, components = struct.unpack('>BHHB', data[idx + 2:idx + 8])
            return (width, height, components)
        idx += seg_len
    return None


def material_paths():
    """返回发布素材根目录起算的23个交付文件路径。"""
    paths = []
    for platform in PLATFORMS:
        filenames = [platform.title, platform.body, *platform.covers]
        if platform.tags:
            filenames.append(platform.tags)
        paths.extend(f'发布素材/{platform.directory}/{name}' for name in filenames)
    return tuple(paths)


def has_body_content(lines, topics=()):
    """首行之外须有可阅读内容；排除空白、话题和纯标点。"""
    for line in lines:
        remainder = LINKED_TOPIC.sub('', line).strip()
        tokens = [token for token in remainder.split()
                  if not token.startswith('#') and token not in topics]
        if any(character.isalnum() for character in ' '.join(tokens)):
            return True
    return False


CHAPTER_LINE_RE = re.compile(r'^(\d{1,2}:\d{2}(?::\d{2})?)\s+\S')


def _timestamp_to_seconds(ts: str) -> int:
    parts = [int(part) for part in ts.split(':')]
    return parts[0] * 60 + parts[1] if len(parts) == 2 else parts[0] * 3600 + parts[1] * 60 + parts[2]


def check_chapter_gaps(body: str, min_gap: int = 10) -> list[str]:
    """解析简介中的 MM:SS / HH:MM:SS 章节行，校验时间戳递增且相邻间隔 >= min_gap 秒。"""
    chapters: list[tuple[str, int]] = []
    for line in body.splitlines():
        match = CHAPTER_LINE_RE.match(line.strip())
        if match:
            ts = match.group(1)
            chapters.append((ts, _timestamp_to_seconds(ts)))
    if len(chapters) < 2:
        return []
    errors: list[str] = []
    for (ts_prev, sec_prev), (ts_next, sec_next) in zip(chapters, chapters[1:]):
        gap = sec_next - sec_prev
        if gap < min_gap:
            errors.append(f'章节 {ts_prev} -> {ts_next} 间隔仅 {gap} 秒（须 >= {min_gap} 秒，过短镜应合并）')
    return errors


def validate_materials(read_bytes: Callable[[str], bytes], first_line=None, topics=None,
                       omit_text=(), legacy_linked_xhs_topics=False, include_covers=True,
                       check_cover_specs=False, check_chapter_min_gap: int | None = None,
                       legacy_long_xhs_title=False, require_lesson_number: int | None = None):
    """读取器接收 material_paths() 同格式路径，返回全部可定位错误。

    first_line/topics 省略时可用于课程日常检查；提供时核对确认稿。
    历史文案检查可设 include_covers=False，保留原入口只查文案的范围。
    check_cover_specs=True 时用纯标准库校验每张封面为 3 通道 RGB JPEG 且匹配平台像素尺寸。
    check_chapter_min_gap 不为 None 时校验 B 站/YouTube 章节间隔 >= 该秒数。
    """
    errors = []

    def read(path, text=True):
        try:
            data = read_bytes(path)
            if not data and not text:
                errors.append(f'{path}：文件为空')
            return data.decode('utf-8') if text else data
        except (OSError, KeyError, UnicodeDecodeError) as error:
            errors.append(f'{path}：无法读取文件（{error}）')
            return None

    for platform in PLATFORMS:
        prefix = f'发布素材/{platform.directory}/'
        title_path = prefix + platform.title
        title = read(title_path)
        if title is not None:
            stripped = title.strip()
            if not stripped or len(stripped.splitlines()) != 1:
                errors.append(f'{title_path}：标题须为单行非空文本')
            elif (platform.max_title_len is not None
                  and not (legacy_long_xhs_title and platform.directory == '02-小红书')
                  and len(stripped) > platform.max_title_len):
                errors.append(
                    f'{title_path}：标题长度 {len(stripped)} 超过上限 {platform.max_title_len} 字符'
                )
        tag_topics = []
        if platform.tags:
            tag_path = prefix + platform.tags
            tag_text = read(tag_path)
            if tag_text is not None:
                tag_topics = tag_text.splitlines()
                if not tag_topics or any(not tag.strip() for tag in tag_topics):
                    errors.append(f'{tag_path}：投稿标签须逐行填写非空话题')
                if topics is not None and tag_topics != list(topics):
                    errors.append(f'{tag_path}：话题名称或顺序不符，实际为 {tag_topics}')
        body_path = prefix + platform.body
        body = read(body_path)
        if body is not None:
            lines = body.splitlines()
            if first_line is not None and (lines[:1] != [first_line] or lines.count(first_line) != 1):
                errors.append(f'{body_path}：正文首行与确认稿不符，或该行重复出现')
            if require_lesson_number is not None:
                expected_re = re.compile(rf'^知识库实战学习 · 第 {require_lesson_number:02d} 课《.+》$')
                actual_first = lines[0] if lines else ''
                if not expected_re.match(actual_first):
                    errors.append(
                        f'{body_path}：正文首行须为「知识库实战学习 · 第 {require_lesson_number:02d} 课《课名》」，实际为「{actual_first}」'
                    )
            if not has_body_content(lines[1:], topics or tag_topics):
                errors.append(f'{body_path}：正文除首行和话题外须有实际内容')
            for phrase in omit_text:
                if phrase in body:
                    errors.append(f'{body_path}：仍含已要求删除的文案「{phrase}」')
            if not platform.tags:
                last_line = body.rstrip().rsplit('\n', 1)[-1]
                if (platform.directory == '02-小红书' and legacy_linked_xhs_topics
                        and LINKED_TOPIC.search(last_line)):
                    actual_topics = LINKED_TOPIC.findall(last_line)
                    if LINKED_TOPIC.sub('', last_line).strip() or not actual_topics:
                        errors.append(f'{body_path}：话题行含未识别的内容')
                else:
                    tokens = last_line.split()
                    actual_topics = [tag[1:] for tag in tokens if tag.startswith('#') and len(tag) > 1]
                    if not tokens or len(actual_topics) != len(tokens) or '://' in last_line:
                        errors.append(f'{body_path}：末行须使用空格分隔的纯文本 #话题')
                if topics is not None and actual_topics != list(topics):
                    errors.append(f'{body_path}：话题名称或顺序不符，实际为 {actual_topics}')
            if check_chapter_min_gap is not None and platform.directory in ('05-B站', '06-YouTube'):
                for msg in check_chapter_gaps(body, min_gap=check_chapter_min_gap):
                    errors.append(f'{body_path}：{msg}')
        if include_covers:
            for name in platform.covers:
                cover_path = prefix + name
                raw_cover = read(cover_path, text=False)
                if check_cover_specs and raw_cover:
                    info = parse_jpeg_info(raw_cover)
                    if info is None:
                        errors.append(f'{cover_path}：不是有效的 JPEG 文件')
                    else:
                        width, height, components = info
                        allowed_sizes = COVER_SPECS.get(cover_path, ())
                        if components != 3:
                            errors.append(f'{cover_path}：须为 3 通道 RGB JPEG（当前 {components} 通道）')
                        if (width, height) not in allowed_sizes:
                            errors.append(
                                f'{cover_path}：尺寸 {width}×{height} 不符合平台规格 {allowed_sizes}'
                            )
    return errors
