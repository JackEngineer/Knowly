# 第 24 课检索复算

从仓库根目录执行。第一条命令只用 Python 3 标准库，重新计算 BM25 并读取 PostgreSQL 归档结果。第二条另外启动一次临时 PostgreSQL，核对分词位置、命中列表和分数。

```sh
python3 -B lessons/24-bm25/实验/replay.py
python3 -B lessons/24-bm25/实验/replay.py --postgres
python3 -B -m unittest discover -s lessons/24-bm25/实验
```

实测环境为 Python 3.12.7、PostgreSQL 16.13。复跑数据库需要非 root 用户、`en_US.UTF-8` 语言环境及 PATH 中的 `initdb`、`pg_ctl`、`psql`。临时库只监听私有目录内的 Unix 套接字，运行结束即停止并清理。仅在有意更新[实验回读](实验回读.json)时加 `--record`。

## 对照方法

1. 从[第 22 课快照](../../22-query-embedding/实验/实验回读.json)取目标库中 51 至 56 号原文，逐段对照[知笺使用说明](../../13-chunking-basics/实验/原件/知笺使用说明.txt)与[离线附件说明](../../13-chunking-basics/实验/原件/离线附件说明.txt)。[手工分词](分词.txt)保留标题、数字和虚词，去除标点与空白后必须拼回原文。每行第一列是编号，不参与计分。
2. 用空格隔开的同一组词运行两种检索。主查询命中「笔记」「回收站」之一就入选，不做同义扩展。按各自分数降序，同分按编号升序。56 号不命中，计算全库词项统计和平均段长时仍计入。另用「垃圾箱」单独检查零命中。
3. [PostgreSQL 基线](baseline.sql)使用 `simple`、`@@` 和默认 [ts_rank](https://www.postgresql.org/docs/16/textsearch-controls.html#TEXTSEARCH-RANKING)。[Python 实现](replay.py)采用 [Lucene 文档中的正值 IDF 及默认参数](https://lucene.apache.org/core/9_10_0/core/org/apache/lucene/search/similarities/BM25Similarity.html)，保留常数因子 `k1 + 1`，使用精确词数。只对比名次，分值不跨实现比较。

```text
N = 6    avgdl = 222 / 6 = 37    k1 = 1.2    b = 0.75
IDF = ln(1 + (N - df + 0.5) / (df + 0.5))
每词贡献 = IDF × tf × (k1 + 1) / (tf + k1 × (1 - b + b × dl / avgdl))
```

`df` 是含该词的片段数，`tf` 是这段里该词出现的次数，`dl` 是该段词数。每段各查询词贡献相加，按原始精度排序，最后保留六位小数。

- `main` 记录实际原文的排序。把 `b` 单独改成零得到 `b_zero`，观察关闭长度修正后谁排第一。
- `tf_at_avgdl` 是假设对照。固定全库统计与段长 37 词，只将「笔记」词频设为 1、2、3。
- `bin_at_33_and_15` 是 54、55 号里「回收站」各命中一次的单词贡献，其他词的贡献未计入这两项。
