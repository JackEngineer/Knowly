# Knowly AI Academy · 从零构建 AI 知识库

Knowly 是一套给初学者的中文实战课。我们用课程原件搭建多人知识库，学习怎样从文档、网页和扫描件中找回能支持回答的证据。

课程按八周、56 个学习日规划。目前可以学习第 01 课《文字如何变成向量》。[查看完整课程路线](docs/curriculum.md)

## 动手搭建知识库

**在 Knowly 里二次开发。** WeKnora 源码位于仓库根目录的 `WeKnora/`。在已配好的课程 Mac 上，双击里面的「启动本地开发.command」，浏览器会打开从这份源码运行的开发版。修改界面、知识库逻辑和 Word 解析都在同一个 Knowly 项目里提交。[源码目录](WeKnora/) · [本机开发说明](WeKnora/本地开发.md) · [其他电脑的开发环境配置](WeKnora/website-docs/06-development/01-dev-guide.md)

Knowly 的多人知识库选用腾讯开源的 WeKnora。第一次实验只用一张 Word 表格。你先从原件找出答案，再和另一位成员核对系统找到的片段。仓库里的本地检索工具可以单独运行，用来比较关键词检索结果。[开始 WeKnora 实验](docs/knowledge-base.md#第一次实验) · [运行本地关键词检索](docs/knowledge-base.md#本地关键词检索)

**在新电脑上启动标准版。** 准备好 Git、Python 3 和运行中的 Docker（含 Compose 2.24.4 或更新版本），首次拉取镜像需要联网。在克隆后的 Knowly 仓库根目录运行以下命令。

```sh
python3 deploy/weknora/start.py
```

启动后打开 [本地 WeKnora](http://127.0.0.1:18189) 注册自己的账号。这个入口使用仓库中的 Compose 清单和对应版本的官方镜像，在本机生成部署密钥。已有第 9 课实验的 Mac 可以直接打开同一地址，用原账号登录。[启动、停止与首次模型配置](docs/knowledge-base.md#本机启动-weknora)

## 从第一课开始

我问「没网时还能查笔记吗？」，说明书里写的却是「离线」。知识库怎么知道该找哪一段？第一课用三段笔记说明做了两次检索。在 04:09 暂停，先挑出你会留下的两段，再看看电脑选了谁。

**[观看第一课视频（6 分 15 秒）](dist/Knowly-第01课-文字如何变成向量-Remotion完整版.mp4)** · [读口播稿](lessons/01-embedding/口播稿.txt) · [中文字幕（SRT）](lessons/01-embedding/中文字幕.srt)

想亲手试一次？把仓库下载到装有 Swift 和系统简体中文句向量模型的 Mac 上，在仓库根目录运行下面这条命令。

```sh
swift lessons/01-embedding/search.swift
```

程序会打印两种问法下三段原文的排名和距离。你也可以在[实验代码](lessons/01-embedding/search.swift)里换成自己的问法，看看哪一段往前移了。

## 怎么参与

- **反馈听不懂的地方。** 提 Issue 时附上课号、视频时间点或讲稿原句，以及你卡住的问题。
- **补充实验或修正讲解。** 欢迎提交 PR。复现实验时请附问句、运行环境和实际输出，方便其他人对照。
- **一起制作课程。** 从口播稿、分镜或封面中选一项参与。可以先对照第一课的[创作原稿](lessons/01-embedding/课程原稿.md)和[定稿分镜与实验记录](lessons/01-embedding/video-script.md)。全系列的动画都在[共享视频工程](video/README.md)中编辑和预览。制作步骤和第一课复盘见[课程制作指南](docs/production.md)，各平台的封面与文案要求见[发布指南](docs/publishing.md)。
