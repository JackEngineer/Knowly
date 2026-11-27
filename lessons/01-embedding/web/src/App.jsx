import React, { useState } from "react";

const question = "没网时还能查笔记吗？";
const scenes = [
  [
    "定义",
    "文字如何变成向量",
    "Embedding 把一段文字变成一组有顺序的数字。",
    "一句话经过同一个句向量模型，得到一个向量。",
  ],
  [
    "用途",
    "用词不同，意思相近",
    "问题里说「没网」，资料里写「离线」。",
    "即使用词不同，句向量也能帮助我们找回意思相关的资料。",
  ],
  [
    "人工编号",
    "给文字随手编号",
    "如果把「没网」编成 101，把「离线」编成 802，两者就相差 701。",
    "换成 247 和 248，差值变成了 1，两个词的意思却没变。",
  ],
  [
    "训练原理",
    "模型如何学会匹配",
    "训练时，让模型反复比较问题、相关资料和无关资料。",
    "根据匹配误差调整参数，模型逐渐学会把相关表达放得更近。",
  ],
  [
    "句子编码",
    "一句话怎样变成向量",
    "模型把句子拆成文字片段，再结合上下文计算每个片段的表示。",
    "汇总这些表示，就能得到整句话的向量。",
  ],
  [
    "真实向量",
    "看见真实向量",
    "本机中文句向量模型为这句话输出了 640 个数。",
    "这里列出前六项，实际检索会比较完整的 640 项。",
  ],
  [
    "观众预测",
    "你会先选哪两段？",
    "读完三段资料，先猜一猜哪两段会排在前面。",
    "翻到下一页，查看模型给出的排序。",
  ],
  [
    "第一次检索",
    "第一次检索",
    "问题里说「没网」，第一名找回了讲「离线」的笔记 A。",
    "余弦距离越小，排名越靠前。如果只取前两条，就会漏掉 B 的限制条件。",
  ],
  [
    "换问法对照",
    "只换一种问法",
    "把问题改成「断网后能读到笔记正文吗？」。模型和三段资料都保持相同。",
    "B 从第三升到第二。相关性排名会随问法变化，最终答案仍要回到原文核对。",
  ],
  [
    "下一课",
    "换一句话，会变什么？",
    "如果输入换成「我的笔记在哪儿？」，向量的数值和个数，哪些会变？",
    "下一课《向量与维度》，从这个问题开始。",
  ],
];
const notes = [
  "离线时可以查看已下载的笔记。",
  "离线时只能看到笔记标题，打开正文需要联网。",
  "给笔记添加标签，可以按主题整理。",
];
function Details({ index }) {
  if (index === 5)
    return (
      <pre>
        向量长度　640
        <br />
        0.0009　−0.0024　−0.0015
        <br />
        0.0009　−0.0006　 0.0032
      </pre>
    );
  if (index === 6)
    return (
      <dl>
        {notes.map((n, i) => (
          <div key={n}>
            <dt>{"ABC"[i]}</dt>
            <dd>{n}</dd>
          </div>
        ))}
      </dl>
    );
  if (index === 7 || index === 8) {
    const rows =
      index === 7
        ? [
            ["A", "0.3917"],
            ["C", "0.4343"],
            ["B", "0.4400"],
          ]
        : [
            ["A", "0.3917", "0.3065"],
            ["B", "0.4400", "0.3177"],
            ["C", "0.4343", "0.3430"],
          ];
    return (
      <table>
        <caption>余弦距离</caption>
        <thead>
          <tr>
            {(index === 7
              ? ["笔记", "第一次"]
              : ["笔记", "第一次", "换问法后"]
            ).map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, ...values]) => (
            <tr key={label}>
              <th>{label}</th>
              {values.map((v) => (
                <td key={v}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  }
  return (
    <blockquote>
      {
        [
          question,
          "离线时可以查看已下载的笔记。",
          "没网　／　离线",
          "断网后还能读已保存的文章吗？",
          "文字片段 → 上下文 → 整句向量",
          null,
          null,
          null,
          null,
          "我的笔记在哪儿？",
        ][index]
      }
    </blockquote>
  );
}
export function App() {
  const [i, select] = useState(0);
  const [label, title, intro, foot] = scenes[i];
  const number = String(i + 1).padStart(2, "0");
  return (
    <>
      <header>
        <strong>Knowly</strong>
        <span>知识库实战手册</span>
      </header>
      <main>
        <article key={i}>
          <div className="copy">
            <p className="eyebrow">第 01 课　 /　Embedding</p>
            <h1>{title}</h1>
            <p className="intro">{intro}</p>
            <Details index={i} />
            <p className="foot">{foot}</p>
          </div>
          <figure>
            <img
              src={"/frames/shot-" + number + ".webp"}
              alt={"第 " + number + " 镜分镜原图：" + title}
            />
            <figcaption>
              图 {number}　{label}
            </figcaption>
          </figure>
        </article>
        <nav aria-label="分镜导航">
          <button disabled={!i} onClick={() => select(i - 1)}>
            上一镜
          </button>
          <label>
            <span>{number} / 10</span>
            <select
              aria-label="选择分镜"
              value={i}
              onChange={(e) => select(Number(e.target.value))}
            >
              {scenes.map(([name], n) => (
                <option value={n} key={name}>
                  {String(n + 1).padStart(2, "0")}　{name}
                </option>
              ))}
            </select>
          </label>
          <button disabled={i === 9} onClick={() => select(i + 1)}>
            下一镜
          </button>
        </nav>
      </main>
    </>
  );
}
