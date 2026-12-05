# 知识库实战

## 多人知识库

Knowly 选用腾讯开源的 WeKnora，首轮验证固定在 v0.9.1。目标是在团队现有的腾讯服务器上运行官方 Docker Compose，复用工作空间、成员权限、文档解析、检索和带引用的问答。模型优先选团队已获准使用的国内服务。标准部署建议从 4 核 CPU、8 GB 内存起步，本地运行模型另计。部署前核对实例的可用资源。[发行版本](https://github.com/Tencent/WeKnora/releases/tag/v0.9.1) · [部署指南](https://github.com/Tencent/WeKnora/blob/v0.9.1/website-docs/01-getting-started/02-installation.md)

## 本机启动 WeKnora

**在 Knowly 内改源码。** 从仓库根目录进入 [WeKnora](../WeKnora/)。源码以腾讯 v0.9.1（`71c32af`）为起点，通过 Git subtree 纳入 Knowly。日常改动直接在 Knowly 提交，普通克隆就包含源码。已配好的课程 Mac 可双击[启动本地开发.command](../WeKnora/启动本地开发.command)打开开发版。开发版使用自己的数据库，默认地址为 `http://127.0.0.1:5173`。[本机开发说明](../WeKnora/本地开发.md)

**已有第 9 课实验的 Mac。** 直接打开 [本地 WeKnora](http://127.0.0.1:18189)，用原账号进入「第 9 课 · Word 离线功能表」。如果关过实验用的虚拟机，从任意目录运行下面两条命令。第一条启动原来的虚拟机，第二条检查它里面的容器。前端容器名为 `WeKnora-frontend`，映射到本机 18189 端口。

```sh
colima start --profile knowly-weknora --activate=false
docker --context colima-knowly-weknora ps
```

**从新克隆启动。** 安装 Git、Python 3 和带 Compose 2.24.4 或更新版本的 Docker。Mac 可以启动 Docker Desktop，Linux 可以启动 Docker Engine。用 `docker info` 确认本机引擎可用。首次运行需要访问 GitHub 和镜像仓库。

```sh
git clone https://github.com/JackEngineer/Knowly.git
cd Knowly
python3 deploy/weknora/start.py
```

脚本读取仓库中的[标准版 Compose 清单](../WeKnora/docker-compose.yml)，生成本机配置并启动 v0.9.1 官方镜像。看到就绪提示后打开 [登录页](http://127.0.0.1:18189)。从同一目录运行 `python3 deploy/weknora/start.py stop` 可停服务，再运行启动命令可用原账号继续。第一次启动时若 18189 已有其他实例，可以用 `KNOWLY_PORT=18190 python3 deploy/weknora/start.py` 创建独立实例，通过 `http://127.0.0.1:18190` 访问。

**第一次做问答。** 在新实例注册并登录。创建文档知识库，在初始化向导里各选一个对话模型和一个向量模型，测试并保存。向量模型用来查找相关片段，对话模型用这些片段生成回答。可选择已开通的模型服务，或使用宿主机上已安装模型的 Ollama。随后上传[第 9 课 Word 原件](../lessons/09-pdf-word-parsing/实验/输入/新版说明.docx)，等状态显示「已完成」再点「查看分块」。启动网页本身无需填写 OpenAI Key。[上游首次使用指南](https://github.com/Tencent/WeKnora/blob/v0.9.1/website-docs/01-getting-started/03-quickstart.md)

**哪些数据要自己留存。** Git 保存启动入口、Compose 配置和课程原件。新实例在本机 `.knowly/weknora/` 保存运行文件和私有 `.env`，账号、模型配置及上传的文档保存在 Docker 数据卷中。日常启停使用同一个 Docker 引擎。迁移到新引擎时，先备份和恢复原部署的 `.env` 和数据卷，再将其中的 `KNOWLY_ENGINE_ID` 更新为新引擎的 `docker info --format '{{.ID}}'` 输出。

## 第一次实验

**新版笔记应用没网时，能打开正文吗？** 这次实验要查清楚答案来自表格里的哪一格，并验证另一位成员能否查回同一份证据。

1. 打开第 9 课的[新版说明.docx](../lessons/09-pdf-word-parsing/实验/输入/新版说明.docx)。找到「离线功能表」，自己记下版本、列标题和对应的值。也可以在仓库根目录运行 `python3 lessons/09-pdf-word-parsing/实验/read-docx.py` 查看原表行列。
2. 团队实例就绪后，创建文档知识库，只上传这份 Word 原件。解析完成后打开文档，在「分块列表」找出「新版」那一行。检查片段里的「能」和「不能」能否分别对应「能否离线查看标题」和「能否离线打开正文」。[文档操作入口](https://github.com/Tencent/WeKnora/blob/v0.9.1/website-docs/03-features/02-knowledge-base.md)
3. 把知识库共享给另一位成员。请对方用自己的账号选中这个库，输入开头的问句，打开回答的引用，回到原件核对。把问句、找回的片段、回答和引用出处记在一起。
4. 对照两个人看到的原表。如果片段已丢掉行列关系，先检查解析和分块。如果片段完整却没被搜到，检查检索结果。如果引用已有完整证据却答错，再检查回答。每次只改一处，复测同一个问题。[分块指南](https://github.com/Tencent/WeKnora/blob/v0.9.1/website-docs/03-features/04-chunking.md) · [引用指南](https://github.com/Tencent/WeKnora/blob/v0.9.1/website-docs/03-features/18-chat-experience.md)

**原件核对结果。** 「新版」行在「能否离线查看标题」列为「能」，在「能否离线打开正文」列为「不能」。首次平台实验要对照的是回答和这层行列关系。仅答出「不能」不足以确认引用找对了位置。

### 2026 年 12 月 5 日本机实测

在 16 GB Apple 芯片 Mac 上运行官方 WeKnora v0.9.1 标准版。独立的 Colima 虚拟机分配 4 核、8 GB 内存。向量模型 `qwen3-embedding:0.6b` 和回答模型 `gemma4:e2b` 均通过本机 Ollama 运行。这次使用一个账号，知识库内只有第 9 课的这份 Word。

| 核对顺序 | 实际观察 |
| --- | --- |
| 读取平台保存的文档分块 | 正文片段保留了「离线功能表」、两列完整的问题和「新版｜能｜不能」这一行。 |
| 输入本节开头的原问句 | 第一条检索结果是上述正文片段。 |
| 核对回答及引用 | 回答写明「能离线查看标题，但不能离线打开正文」。保存的两条引用分别指向表格正文和自动生成的英文摘要；正文引用带有 DOCX 第 4 个内容块的位置。 |
| 从知识库下载原件 | 下载文件的 SHA-256 与课程 Word 一致。 |

这次实验的账号和回读结果保存在原实验电脑上。使用该实例时，登录后选择「第 9 课 · Word 离线功能表」。在新电脑上可按[本机启动步骤](#本机启动-weknora)复现实验。试问时，只把问句中的「打开正文」换成「查看标题」，先预测答案，再核对引用落在表格哪一列。

用完可运行 `colima stop --profile knowly-weknora` 释放虚拟机内存。下次运行 `colima start --profile knowly-weknora --activate=false`，确认本机 Ollama 正在运行，再打开网页。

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
