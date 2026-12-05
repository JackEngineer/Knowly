"""七平台文件角色与发布校验，共用一份素材清单。"""
from __future__ import annotations

from dataclasses import dataclass
import re
from typing import Callable


@dataclass(frozen=True)
class Platform:
    directory: str
    title: str
    body: str
    covers: tuple[str, ...] = ('封面.jpg',)
    tags: str | None = None


PLATFORMS = (
    Platform('01-抖音', '标题.txt', '整段描述.txt', ('封面.jpg', '横版封面-4比3.jpg')),
    Platform('02-小红书', '标题.txt', '笔记正文.txt'),
    Platform('03-微信视频号', '短标题.txt', '视频描述.txt'),
    Platform('04-快手', '标题.txt', '整段描述.txt'),
    Platform('05-B站', '标题.txt', '投稿简介.txt', tags='投稿标签.txt'),
    Platform('06-YouTube', '标题.txt', '视频说明.txt'),
    Platform('07-TikTok', '标题.txt', '整段描述.txt'),
)
LINKED_TOPIC = re.compile(r'\[#([^\]]+)\]\(https://[^\s)]+\)')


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


def validate_materials(read_bytes: Callable[[str], bytes], first_line=None, topics=None,
                       omit_text=(), legacy_linked_xhs_topics=False, include_covers=True):
    """读取器接收 material_paths() 同格式路径，返回全部可定位错误。

    first_line/topics 省略时可用于课程日常检查；提供时核对确认稿。
    历史文案检查可设 include_covers=False，保留原入口只查文案的范围。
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
        if title is not None and (not title.strip() or len(title.strip().splitlines()) != 1):
            errors.append(f'{title_path}：标题须为单行非空文本')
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
        if include_covers:
            for name in platform.covers:
                read(prefix + name, text=False)
    return errors
