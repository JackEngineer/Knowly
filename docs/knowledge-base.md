# 知识库实战

## 多人知识库

Knowly 选用腾讯开源的 WeKnora，首轮验证固定在 v0.9.1。目标是在团队现有的腾讯服务器上运行官方 Docker Compose，复用工作空间、成员权限、文档解析、检索和带引用的问答。模型优先选团队已获准使用的国内服务。标准部署建议从 4 核 CPU、8 GB 内存起步，本地运行模型另计。部署前核对实例的可用资源。[发行版本](https://github.com/Tencent/WeKnora/releases/tag/v0.9.1) · [部署指南](https://github.com/Tencent/WeKnora/blob/v0.9.1/website-docs/01-getting-started/02-installation.md)

## 第一次实验

**新版笔记应用没网时，能打开正文吗？** 这次实验要查清楚答案来自表格里的哪一格，并验证另一位成员能否查回同一份证据。

1. 打开第 9 课的[新版说明.docx](../lessons/09-pdf-word-parsing/实验/输入/新版说明.docx)。找到「离线功能表」，自己记下版本、列标题和对应的值。也可以在仓库根目录运行 `python3 lessons/09-pdf-word-parsing/实验/read-docx.py` 查看原表行列。
2. 团队实例就绪后，创建文档知识库，只上传这份 Word 原件。解析完成后打开文档，在「分块列表」找出「新版」那一行。检查片段里的「能」和「不能」能否分别对应「能否离线查看标题」和「能否离线打开正文」。[文档操作入口](https://github.com/Tencent/WeKnora/blob/v0.9.1/website-docs/03-features/02-knowledge-base.md)
3. 把知识库共享给另一位成员。请对方用自己的账号选中这个库，输入开头的问句，打开回答的引用，回到原件核对。把问句、找回的片段、回答和引用出处记在一起。
4. 对照两个人看到的原表。如果片段已丢掉行列关系，先检查解析和分块。如果片段完整却没被搜到，检查检索结果。如果引用已有完整证据却答错，再检查回答。每次只改一处，复测同一个问题。[分块指南](https://github.com/Tencent/WeKnora/blob/v0.9.1/website-docs/03-features/04-chunking.md) · [引用指南](https://github.com/Tencent/WeKnora/blob/v0.9.1/website-docs/03-features/18-chat-experience.md)

**原件核对结果。** 「新版」行在「能否离线查看标题」列为「能」，在「能否离线打开正文」列为「不能」。首次平台实验要对照的是回答和这层行列关系。仅答出「不能」不足以确认引用找对了位置。

## 本地关键词检索

准备带 SQLite FTS5 的 Python 3.10 或更新版本。在仓库根目录运行以下命令，导入 `lessons/` 下各课的 `课程原稿.md`，再用第 07 课的问题查找原文。

```sh
python3 -m knowledge_base build
python3 -m knowledge_base search '检索漏证 组装漏证' --top 3
```

每条结果会显示原文片段、文件路径和起止行号。在编辑器中打开文件，跳到对应行核对。本地工具按空行分段，用 Markdown 标题记录章节，并完整保留围栏代码块。检索使用 SQLite FTS5，把相邻两个汉字作为索引词项，再按 BM25 排序。

每次 `build` 都会以这次选中的文件重建索引。修改或移走资料后，再执行一次 `build`。

用 `--source` 指定要导入的 UTF-8 Markdown 或纯文本文件。每增加一份文件，就再写一个 `--source`。用 `--db` 为自己的资料指定索引路径，以便保留默认索引。

```sh
python3 -m knowledge_base --db .knowly/personal.sqlite3 build --source '我的资料.md'
python3 -m knowledge_base --db .knowly/personal.sqlite3 search '会议纪要'
```

默认索引保存在 `.knowly/index.sqlite3`。导入和检索在本机完成。

## 用固定问题核对检索结果

对默认索引逐条执行 `python3 -m knowledge_base search '<问题>' --top 3`。只有前三条包含表中指定的证据，才记为命中。找回课程里的误答、错字或其他版本的说明时，仍需回到原文确认适用条件。

用 Python 3.12.7 和 SQLite 3.45.3 导入 12 份课稿后，5 道有证据的问题中，有 3 道在前三条里找到指定原文。最后一题超出语料范围，仍搜出了无关段落。用这组结果对照后续的切分和排序改动。

| 问题 | 要找的原文 | 首次找到指定原文 |
| --- | --- | --- |
| 课程示例里的同步错误 4120 是什么意思，应该怎么办？ | 示例中表示登录失效，需要重新登录。[第 05 课第 41 行](../lessons/05-semantic-vs-keyword-search/课程原稿.md#L41) | 第 1 条 |
| 我换了一个句向量模型，原来存好的那些坐标还能直接拿来搜吗？ | 不兼容时要用新模型重新计算资料向量。[第 04 课第 15 行](../lessons/04-embedding-models/课程原稿.md#L15) · [第 02 课第 13 行](../lessons/02-vectors-and-dimensions/课程原稿.md#L13) | 前三条无指定原文 |
| 第十二课里，我用旧版，昨天上午十点生成的导出链接，到今天中午十二点还能用吗？ | 旧版有效期为 24 小时，今天上午十点到期。[第 12 课第 109 行](../lessons/12-data-cleaning-and-deduplication/课程原稿.md#L109) | 第 2 条 |
| 第十一课里图片被识别成“4B小时”，导出链接实际多久过期？ | 导出链接有效期为 48 小时。[第 11 课第 15 行](../lessons/11-ocr-text-recognition/课程原稿.md#L15) | 第 3 条 |
| Word 表格里只取出了一个“不能”，怎样存下来，之后才知道说的是什么、还能查回原处？ | 一起保留列标题、行名、文档名、表名与行列。[第 09 课第 19 行](../lessons/09-pdf-word-parsing/课程原稿.md#L19) | 前三条无指定原文 |
| 怎么把 PostgreSQL 和 pgvector 部署到生产服务器？ | 本轮导入的课稿没有部署依据。 | 返回了 3 条无关结果 |

运行命令行回归测试可以检查自选资料、原文和行号、重建以及无命中的行为。

```sh
python3 -m unittest knowledge_base.test_cli
```

## 后续实验

第 05 课适合比较关键词和语义检索，第 11 课可以拿扫描件中的「48 小时」核对识别结果，第 12 课可以检查回答是否引用了正确版本。先在 WeKnora 中复现实例，再决定是否调整配置。需要二开时，保留能复现问题的原件、问句和预期证据，改完后用同一组材料复测。
