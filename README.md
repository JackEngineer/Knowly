# Knowly AI Academy · 从零构建 AI 知识库

Knowly 是一套给初学者的中文实战课。我们用课程原件搭建多人知识库，学习怎样从文档、网页和扫描件中找回能支持回答的证据。

课程按八周、56 个学习日规划。目前已完成 **第 1～3 周共 21 课**，第 4 周的第 23 课《Top-K 检索》已定稿，**第 24 课《BM25》** 已有刘飞 2.0 全片审片。[查看完整课程路线](docs/curriculum.md)

## 课程目录

### 第 1 周 · 知识库与 Embedding 基础

| 课号 | 知识点 | 要解决的问题 | 资料入口 |
| --- | --- | --- | --- |
| 01 | Embedding | 文字如何变成向量？ | [课程目录](lessons/01-embedding/) · [原稿](lessons/01-embedding/课程原稿.md) |
| 02 | 向量与维度 | 什么是向量空间？ | [课程目录](lessons/02-vectors-and-dimensions/) · [原稿](lessons/02-vectors-and-dimensions/课程原稿.md) |
| 03 | 余弦相似度 | 计算机如何比较两句话？ | [课程目录](lessons/03-cosine-similarity/) · [原稿](lessons/03-cosine-similarity/课程原稿.md) |
| 04 | Embedding 模型 | 不同模型有什么区别？ | [课程目录](lessons/04-embedding-models/) · [原稿](lessons/04-embedding-models/课程原稿.md) |
| 05 | 语义检索与关键词检索 | 为什么关键词不同也能搜到？ | [课程目录](lessons/05-semantic-vs-keyword-search/) · [原稿](lessons/05-semantic-vs-keyword-search/课程原稿.md) |
| 06 | Token 与上下文窗口 | 大模型一次能处理多少内容？ | [课程目录](lessons/06-tokens-and-context-window/) · [原稿](lessons/06-tokens-and-context-window/课程原稿.md) |
| 07 | RAG 工作原理 | 知识库如何帮助 AI 回答问题？ | [课程目录](lessons/07-rag-basics/) · [原稿](lessons/07-rag-basics/课程原稿.md) |

### 第 2 周 · 知识数据处理工程

| 课号 | 知识点 | 要解决的问题 | 资料入口 |
| --- | --- | --- | --- |
| 08 | 知识数据来源 | 知识库可以存放哪些东西？ | [课程目录](lessons/08-knowledge-data-sources/) · [原稿](lessons/08-knowledge-data-sources/课程原稿.md) |
| 09 | PDF / Word 解析 | 如何提取文档内容？ | [课程目录](lessons/09-pdf-word-parsing/) · [原稿](lessons/09-pdf-word-parsing/课程原稿.md) |
| 10 | HTML 网页解析 | 如何将网页变成知识？ | [课程目录](lessons/10-html-parsing/) · [原稿](lessons/10-html-parsing/课程原稿.md) |
| 11 | OCR 文本识别 | 图片和扫描件如何读取？ | [课程目录](lessons/11-ocr-text-recognition/) · [原稿](lessons/11-ocr-text-recognition/课程原稿.md) |
| 12 | 数据清洗与去重 | 如何去掉垃圾信息？ | [课程目录](lessons/12-data-cleaning-and-deduplication/) · [原稿](lessons/12-data-cleaning-and-deduplication/课程原稿.md) |
| 13 | Chunking 原理 | 为什么要把文档拆开？ | [课程目录](lessons/13-chunking-basics/) · [原稿](lessons/13-chunking-basics/课程原稿.md) |
| 14 | Chunking 策略 | 如何合理切分知识片段？ | [课程目录](lessons/14-chunking-strategies/) · [原稿](lessons/14-chunking-strategies/课程原稿.md) |

### 第 3 周 · 向量数据库与索引

| 课号 | 知识点 | 要解决的问题 | 资料入口 |
| --- | --- | --- | --- |
| 15 | 向量数据库 | 为什么需要向量数据库？ | [课程目录](lessons/15-vector-databases/) · [原稿](lessons/15-vector-databases/课程原稿.md) |
| 16 | PostgreSQL + pgvector | 如何在数据库中存储向量？ | [课程目录](lessons/16-postgresql-pgvector/) · [原稿](lessons/16-postgresql-pgvector/课程原稿.md) |
| 17 | 向量距离算法 | Cosine、Dot Product、L2 有什么区别？ | [课程目录](lessons/17-vector-distance-metrics/) · [原稿](lessons/17-vector-distance-metrics/课程原稿.md) |
| 18 | 精确搜索与近似搜索 | 为什么不总是遍历所有数据？ | [课程目录](lessons/18-exact-vs-approximate-search/) · [原稿](lessons/18-exact-vs-approximate-search/课程原稿.md) |
| 19 | HNSW 索引 | 如何快速寻找相似向量？ | [课程目录](lessons/19-hnsw-index/) · [原稿](lessons/19-hnsw-index/课程原稿.md) |
| 20 | Metadata 元数据 | 如何根据标签和属性筛选？ | [课程目录](lessons/20-metadata-filtering/) · [原稿](lessons/20-metadata-filtering/课程原稿.md) |
| 21 | 知识数据模型 | 如何设计完整的知识存储结构？ | [课程目录](lessons/21-knowledge-data-model/) · [原稿](lessons/21-knowledge-data-model/课程原稿.md) |

### 第 4 周 · RAG 检索优化（更新中）

| 课号 | 知识点 | 要解决的问题 | 当前进度 |
| --- | --- | --- | --- |
| 22 | Query Embedding | 用户问题如何转换成向量？ | 已完成实测实验与口播稿 · [课程目录](lessons/22-query-embedding/) · [原稿](lessons/22-query-embedding/课程原稿.md) |
| 23 | Top-K 检索 | 取前几段，才能找齐回答需要的证据？ | [观看完整版](dist/Knowly-第23课-TopK检索-刘飞2.0-完整版.mp4) · [原稿](lessons/23-top-k-retrieval/课程原稿.md) · [动画工程](video/episodes/23-top-k-retrieval/README.md) |
| 24 | BM25 | 关键词命中 4 次，怎么输给了只中 2 次的片段？ | [观看刘飞 2.0 精密天平版](dist/Knowly-第24课-BM25-精密天平版-刘飞2.0.mp4) · [画面预览](lessons/24-bm25/审片预览.jpg) · [原稿](lessons/24-bm25/课程原稿.md) · [复算实验](lessons/24-bm25/实验/README.md) · [动画工程](video/episodes/24-bm25/README.md) |

## 从第一课开始

我问「没网时还能查笔记吗？」，说明书里写的却是「离线」。知识库怎么知道该找哪一段？第一课用三段笔记说明做了两次检索。在 04:09 暂停，先挑出你会留下的两段，再看看电脑选了谁。

**[观看第一课视频（6 分 15 秒）](dist/Knowly-第01课-文字如何变成向量-Remotion完整版.mp4)** · [读口播稿](lessons/01-embedding/口播稿.txt) · [中文字幕（SRT）](lessons/01-embedding/中文字幕.srt)

想亲手试一次？把仓库下载到装有 Swift 和系统简体中文句向量模型的 Mac 上，在仓库根目录运行下面这条命令。

```sh
swift lessons/01-embedding/search.swift
```

程序会打印两种问法下三段原文的排名和距离。你也可以在[实验代码](lessons/01-embedding/search.swift)里换成自己的问法，看看哪一段往前移了。

## 动手搭建知识库

**在 Knowly 里二次开发。** WeKnora 源码位于仓库根目录的 `WeKnora/`。在已配好的课程 Mac 上，双击里面的「启动本地开发.command」，浏览器会打开从这份源码运行的开发版。修改界面、知识库逻辑和 Word 解析都在同一个 Knowly 项目里提交。[源码目录](WeKnora/) · [本机开发说明](WeKnora/本地开发.md) · [其他电脑的开发环境配置](WeKnora/website-docs/06-development/01-dev-guide.md)

Knowly 的多人知识库选用腾讯开源的 WeKnora。第一次实验只用一张 Word 表格。你先从原件找出答案，再和另一位成员核对系统找到的片段。仓库里的本地检索工具可以单独运行，用来比较关键词检索结果。[开始 WeKnora 实验](docs/knowledge-base.md#第一次实验) · [运行本地关键词检索](docs/knowledge-base.md#本地关键词检索)

**在新电脑上启动标准版。** 准备好 Git、Python 3 和运行中的 Docker（含 Compose 2.24.4 或更新版本），首次拉取镜像需要联网。在克隆后的 Knowly 仓库根目录运行以下命令。

```sh
python3 deploy/weknora/start.py
```

启动后打开 [本地 WeKnora](http://127.0.0.1:18189) 注册自己的账号。这个入口使用仓库中的 Compose 清单和对应版本的官方镜像，在本机生成部署密钥。已有第 9 课实验的 Mac 可以直接打开同一地址，用原账号登录。[启动、停止与首次模型配置](docs/knowledge-base.md#本机启动-weknora)

## 仓库目录

- `lessons/`：各课课程原稿、口播稿、实测代码、动画脚本、封面设计与七平台发布素材。
- `video/`：全系列共享的 [Remotion 视频工程](video/README.md) 与导出校验脚本。
- `WeKnora/`：课程使用的多人知识库源码与本地开发入口。
- `knowledge_base/`：基于 SQLite FTS5 的本地关键词检索对照工具。
- `docs/`：[课程路线](docs/curriculum.md)、[知识库实验指南](docs/knowledge-base.md)、[课程制作指南](docs/production.md)与[发布判断指南](docs/publishing.md)。
- `scripts/`：仓库结构与链接检查脚本，提交前运行 `python3 scripts/lint_repo_rules.py` 验证。

## 怎么参与

- **反馈听不懂的地方。** 提 Issue 时附上课号、视频时间点或讲稿原句，以及你卡住的问题。
- **补充实验或修正讲解。** 欢迎提交 PR。复现实验时请附问句、运行环境和实际输出，方便其他人对照。
- **一起制作课程。** 从口播稿、动画脚本、分镜或封面中选一项参与。可以先对照第一课的[创作原稿](lessons/01-embedding/课程原稿.md)和[定稿分镜与实验记录](lessons/01-embedding/video-script.md)。全系列的动画都在[共享视频工程](video/README.md)中编辑和预览。制作步骤见[课程制作指南](docs/production.md)，各平台的封面与文案要求见[发布判断指南](docs/publishing.md)。
