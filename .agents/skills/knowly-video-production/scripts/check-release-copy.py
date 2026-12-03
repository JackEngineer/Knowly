import argparse
import re
from pathlib import Path
from zipfile import BadZipFile, ZipFile


BODY_FILES = (
    "01-抖音/整段描述.txt",
    "02-小红书/笔记正文.txt",
    "03-微信视频号/视频描述.txt",
    "04-快手/整段描述.txt",
    "05-B站/投稿简介.txt",
    "06-YouTube/视频说明.txt",
    "07-TikTok/整段描述.txt",
)
LINKED_TOPIC = re.compile(r"\[#([^\]]+)\]\(https://[^\s)]+\)")


def main():
    parser = argparse.ArgumentParser(description="核对七平台 ZIP 内的正文首行和话题顺序")
    parser.add_argument("archive", type=Path)
    parser.add_argument("--first-line", required=True, help="本课确认的正文首行")
    parser.add_argument("--topics", nargs="+", required=True, help="按确认顺序传入不带 # 的话题名")
    parser.add_argument("--omit-text", action="append", default=[], help="正文中已要求删除的原句，可重复指定")
    parser.add_argument("--legacy-linked-xhs-topics", action="store_true", help="复验使用链接话题的老版小红书正文")
    args = parser.parse_args()
    errors = []

    try:
        with ZipFile(args.archive) as package:
            for body_file in BODY_FILES:
                text = package.read(f"发布素材/{body_file}").decode("utf-8")
                lines = text.splitlines()
                if lines[:1] != [args.first_line] or lines.count(args.first_line) != 1:
                    errors.append(f"{body_file}：正文首行与确认稿不符，或该行重复出现")
                for phrase in args.omit_text:
                    if phrase in text:
                        errors.append(f"{body_file}：仍含已要求删除的文案「{phrase}」")

                source = body_file
                last_line = text.rstrip().rsplit("\n", 1)[-1]
                if body_file.startswith("05-B站/"):
                    source = "05-B站/投稿标签.txt"
                    topics = package.read(f"发布素材/{source}").decode("utf-8").splitlines()
                elif body_file.startswith("02-小红书/") and args.legacy_linked_xhs_topics:
                    topics = LINKED_TOPIC.findall(last_line)
                    if LINKED_TOPIC.sub("", last_line).strip():
                        errors.append(f"{source}：话题行含未识别的内容")
                else:
                    tokens = last_line.split()
                    topics = [tag[1:] for tag in tokens if tag.startswith("#")]
                    if len(topics) != len(tokens) or "://" in last_line:
                        errors.append(f"{source}：末行须使用空格分隔的纯文本 #话题")
                if topics != args.topics:
                    errors.append(f"{source}：话题名称或顺序不符，实际为 {topics}")
    except (OSError, KeyError, UnicodeDecodeError, BadZipFile) as error:
        parser.exit(1, f"无法核对发布包：{error}\n")

    if errors:
        parser.exit(1, "\n".join(errors) + "\n")
    print(f"已核对 {len(BODY_FILES)} 个平台的正文首行和 {len(args.topics)} 个话题")


if __name__ == "__main__":
    main()
