"""Count plain-text tokens and reproduce the lesson's context budget."""

from importlib.metadata import version

import tiktoken


SAMPLE = "知识库"
INSTRUCTIONS = "规则：只根据资料回答。资料不足就说无法确认。"
HISTORY = "上一轮：我用的是新版笔记应用。"
QUESTION = "问题：没网时能打开笔记正文吗？"
PASSAGES = {
    "A": "旧版说明：离线时可以查看已下载的笔记。",
    "B": "新版说明：离线时只能看到笔记标题，打开正文需要联网。",
    "C": "标签说明：给笔记添加标签，可以按主题整理。",
}
WINDOW = 100
OUTPUT_RESERVE = 25


def main():
    print(f"tiktoken {version('tiktoken')}")
    print(f"同一段文字｜{SAMPLE}｜{len(SAMPLE)} 个字")
    for name in ("cl100k_base", "o200k_base"):
        encoding = tiktoken.get_encoding(name)
        tokens = encoding.encode(SAMPLE)
        print(f"{name}｜{len(tokens)} Token｜ID {tokens}")
        print(f"字节｜{encoding.decode_tokens_bytes(tokens)}")
        assert encoding.decode(tokens) == SAMPLE

    encoding = tiktoken.get_encoding("o200k_base")
    input_limit = WINDOW - OUTPUT_RESERVE
    print(f"\n教学窗口｜{WINDOW}｜回答预留 {OUTPUT_RESERVE}｜输入上限 {input_limit}")
    for names in ("ABC", "AC", "B"):
        request = "\n".join(
            [INSTRUCTIONS, HISTORY, *(PASSAGES[name] for name in names), QUESTION]
        )
        input_tokens = len(encoding.encode(request))
        remainder = WINDOW - input_tokens
        status = "符合预算" if input_tokens <= input_limit else "超出预算"
        evidence = "有新版原文" if "B" in names else "缺新版原文"
        print(f"\n资料 {names}")
        print(request)
        print(f"输入 {input_tokens}｜窗口余量 {remainder}｜{status}｜{evidence}")


if __name__ == "__main__":
    main()
