import React from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame} from 'remotion';
import LessonPaperWide from '../../lesson/LessonPaperWide';
import evidence from '../../../lessons/22-query-embedding/实验/实验回读.json';
import story from './story.json';
import timing from './full-build/timing.json';
import motionEvents from './full-build/animation-events.json';
import {ActStage, C, Chip, CountdownRing, Panel, Reveal, ScoreBar, mono, move, number} from './MotionWidgets';
import {VectorSpace3D} from './VectorSpace3D';

const simOf = (resKey, docId) => evidence.results[resKey].ranking.find(r => r.id === docId).similarity;
const topGap = resKey => {
  const r = evidence.results[resKey].ranking;
  return r[0].similarity - r[1].similarity;
};

const PIN_BARE_54 = simOf('pinned_bare', 54);
const PIN_BARE_53 = simOf('pinned_bare', 53);
const PIN_INST_53 = simOf('pinned_instructed', 53);
const PIN_INST_54 = simOf('pinned_instructed', 54);
const CROSS_53 = simOf('cross_space', 53);
const BOTH_53 = simOf('both_rotated', 53);
const DOC_INST_53 = simOf('document_instructed', 53);

const SHORT_BARE_56 = simOf('short_bare', 56);
const NOISY_BARE_56 = simOf('noisy_bare', 56);
const SHORT_GAP_BARE = topGap('short_bare');
const SHORT_GAP_INST = topGap('short_instructed');
const NOISY_GAP_BARE = topGap('noisy_bare');
const NOISY_GAP_INST = topGap('noisy_instructed');

const REC_BARE_54 = simOf('recovery_bare', 54);
const REC_INST_54 = simOf('recovery_instructed', 54);

const columns = {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22};
const threeCols = {display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 20};
const row = {display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap'};
const h2 = {fontSize: 34, fontWeight: 850, margin: '0 0 12px', lineHeight: 1.25};
const heroNum = {fontFamily: mono, fontSize: 72, fontWeight: 900, lineHeight: 1.05};

/** 第 01 镜：3 幕切换（指令翻转 → 跨空间雪崩 → 课程片头定版） */
function Shot01({frame, events}) {
  const locked = move(frame, events.docsLocked);
  const addI = move(frame, events.addInstr);
  const flip = move(frame, events.rankFlip);
  const anti = move(frame, events.antiIntuit);
  const drop = move(frame, events.scoreDrop, 34);
  const win = move(frame, events.rankWin, 32);

  const cross = move(frame, events.crossSpace);
  const c021 = move(frame, events.collapse021, 34);

  const greet = move(frame, events.greet);
  const week4 = move(frame, events.week4Open);
  const zh = move(frame, events.titleZh);

  const s53 = PIN_BARE_53 + (PIN_INST_53 - PIN_BARE_53) * drop;
  const s54 = PIN_BARE_54 + (PIN_INST_54 - PIN_BARE_54) * flip;

  return (
    <div style={{position: 'relative', width: '100%', height: '100%'}}>
      {/* Act 1：指令翻转（动态位置互换，占满主舞台） */}
      <ActStage frame={frame} start={0} exitAt={events.crossSpace - 10}>
        <Reveal p={locked} style={row}>
          <Chip tone="teal" style={{fontSize: 24}}>资料 0 改动</Chip>
          <Chip tone="teal" style={{fontSize: 24}}>向量索引 0 重算</Chip>
          <Reveal p={addI}><Chip tone="blue" style={{fontSize: 24}}>+ 一句检索指令</Chip></Reveal>
          <Reveal p={flip}><Chip tone="amber" style={{fontSize: 24}}>真实库 Top-1 直接换人</Chip></Reveal>
        </Reveal>

        <Panel tone="teal" style={{padding: '32px 38px'}}>
          <div style={{...row, justifyContent: 'space-between', marginBottom: 18}}>
            <h2 style={{...h2, margin: 0}}>真实知识库 Top-2 实时排位翻转</h2>
            <Reveal p={anti}><Chip tone="amber" style={{fontSize: 23}}>反直觉：分数微跌，名次反升第 1</Chip></Reveal>
          </div>

          <div style={{position: 'relative', height: 268}}>
            <div style={{
              position: 'absolute', left: 0, right: 0,
              top: 138 * (1 - win),
              padding: '22px 28px', borderRadius: 16,
              background: C.paper, border: `3px solid ${C.teal}`,
            }}>
              <div style={{...row, justifyContent: 'space-between'}}>
                <div style={row}>
                  <Chip tone="teal" style={{fontSize: 24}}>{win > 0.5 ? '第 1 名' : '第 2 名'}</Chip>
                  <strong style={{fontSize: 30}}>#53 置顶答案切片</strong>
                </div>
                <span style={{fontFamily: mono, fontSize: 44, fontWeight: 900, color: C.teal}}>{number(s53, 3)}</span>
              </div>
              <Reveal p={drop} style={{marginTop: 8, fontSize: 22, color: C.amber}}>
                0.777 → 0.773（微降 -0.004，却反超登顶）
              </Reveal>
            </div>

            <div style={{
              position: 'absolute', left: 0, right: 0,
              top: 138 * win,
              padding: '22px 28px', borderRadius: 16,
              background: C.rustTint, border: `2.5px solid ${C.rust}90`,
            }}>
              <div style={{...row, justifyContent: 'space-between'}}>
                <div style={row}>
                  <Chip tone="rust" style={{fontSize: 24}}>{win > 0.5 ? '第 2 名' : '第 1 名'}</Chip>
                  <strong style={{fontSize: 30}}>#54 搜索 + 回收站（干扰项）</strong>
                </div>
                <span style={{fontFamily: mono, fontSize: 44, fontWeight: 900, color: C.rust}}>{number(s54, 3)}</span>
              </div>
              <div style={{marginTop: 8, fontSize: 22, color: C.rust}}>
                0.779 → 0.745（骤降 -0.034）
              </div>
            </div>
          </div>
        </Panel>
      </ActStage>

      {/* Act 2：跨空间雪崩（独立焦点，超大数字震撼） */}
      <ActStage frame={frame} start={events.crossSpace - 6} exitAt={events.greet - 10}>
        <Panel tone="rust" style={{padding: '44px 52px', display: 'flex', flexDirection: 'column', gap: 24}}>
          <div style={row}>
            <Chip tone="rust" style={{fontSize: 24}}>跨空间致命灾难</Chip>
            <Chip tone="amber" style={{fontSize: 24}}>同样都是 1024 维</Chip>
          </div>
          <div style={{...heroNum, color: C.rust}}>
            {number(PIN_INST_53, 3)} → {number(PIN_INST_53 + (CROSS_53 - PIN_INST_53) * c021, 3)}
          </div>
          <ScoreBar p={cross} label="同向量空间 · #53 余弦相似度" value={PIN_INST_53} tone="teal" barHeight={24} />
          <ScoreBar p={c021} label="查询与入库不在同一空间（模拟不同 1024d 模型）" value={CROSS_53} tone="rust" barHeight={24} />
        </Panel>
      </ActStage>

      {/* Act 3：课程定版片头（干净大气居中） */}
      <ActStage frame={frame} start={events.greet - 6}>
        <Panel tone="teal" style={{padding: '54px 60px', display: 'flex', flexDirection: 'column', gap: 26}}>
          <div style={row}>
            <Chip tone="blue" style={{fontSize: 25}}>主讲：吗喽小李</Chip>
            <Reveal p={week4}><Chip tone="amber" style={{fontSize: 25}}>第 4 周 · RAG 检索优化开篇</Chip></Reveal>
            <Chip tone="teal" style={{fontSize: 25}}>知识库实战学习 · 第 22 课</Chip>
          </div>
          <div style={{fontFamily: mono, fontSize: 84, fontWeight: 900, color: C.teal, letterSpacing: '-0.02em'}}>
            Query Embedding
          </div>
          <Reveal p={zh} style={row}>
            <span style={{fontSize: 44, fontWeight: 900, color: C.ink}}>中文名：查询嵌入</span>
            <Chip tone="blue" style={{fontSize: 26}}>专治最容易被忽略的检索盲区</Chip>
          </Reveal>
        </Panel>
      </ActStage>
    </div>
  );
}

/** 第 02 镜：3 幕切换（双地图隐喻 → 全宽 3D 向量空间 → WeKnora 源码双锁） */
function Shot02({frame, events}) {
  const def = move(frame, events.defineQE);
  const pts = move(frame, events.mapPoints);
  const ask = move(frame, events.askMoment);
  const tr = move(frame, events.translateQ);
  const city = move(frame, events.cityMaps);
  const s1024 = move(frame, events.same1024);
  const wrong = move(frame, events.wrongNav);

  const sim = move(frame, events.simRotate);
  const s773 = move(frame, events.same773);
  const d021 = move(frame, events.drop021);
  const noise = move(frame, events.nearNoise);
  const b773 = move(frame, events.back773);

  const src = move(frame, events.weknoraSrc);
  const bind = move(frame, events.bindModel);
  const dim = move(frame, events.lockDim);

  return (
    <div style={{position: 'relative', width: '100%', height: '100%'}}>
      {/* Act 1：一句话定义 + 双城市地图错位隐喻 */}
      <ActStage frame={frame} start={0} exitAt={events.simRotate - 12}>
        <Reveal p={def}>
          <Panel tone="teal" style={{padding: '22px 32px'}}>
            <div style={row}>
              <Chip tone="teal" style={{fontSize: 24}}>一句话讲透</Chip>
              <Reveal p={pts}><span style={{fontSize: 28}}>文档 = 语义地图上的坐标点</span></Reveal>
              <Reveal p={ask}><Chip tone="amber" style={{fontSize: 23}}>提问瞬间</Chip></Reveal>
              <Reveal p={tr}><Chip tone="blue" style={{fontSize: 24}}>把问题实时翻译进同一张地图</Chip></Reveal>
            </div>
          </Panel>
        </Reveal>

        <Reveal p={city}>
          <div style={columns}>
            <Panel tone="blue" style={{padding: '32px 36px', minHeight: 340}}>
              <Chip tone="blue" style={{fontSize: 24}}>城市地图 A（入库模型）</Chip>
              <div style={{fontSize: 30, fontWeight: 850, marginTop: 18}}>比例尺 A · 正北朝向</div>
              <Reveal p={s1024} style={{marginTop: 16, fontFamily: mono, fontSize: 25, color: C.blue}}>
                1024 维坐标 · (31.23, 121.47, ...)
              </Reveal>
              <div style={{marginTop: 24, fontSize: 24, color: '#456058'}}>资料已按地图 A 的坐标系标好位置</div>
            </Panel>

            <Panel tone="rust" style={{padding: '32px 36px', minHeight: 340}}>
              <Chip tone="rust" style={{fontSize: 24}}>城市地图 B（不同模型）</Chip>
              <div style={{fontSize: 30, fontWeight: 850, marginTop: 18, color: C.rust}}>比例尺 B · 旋转错位</div>
              <Reveal p={s1024} style={{marginTop: 16, fontFamily: mono, fontSize: 25, color: C.rust}}>
                同样 1024 维 · 坐标系完全不同
              </Reveal>
              <Reveal p={wrong} style={{marginTop: 24, fontSize: 26, fontWeight: 850, color: C.rust}}>
                把 A 坐标点到 B 地图上 → 导航必然指错路！
              </Reveal>
            </Panel>
          </div>
        </Reveal>
      </ActStage>

      {/* Act 2：Three.js 真 3D 向量空间占满主舞台（1580×560 大画幅！） */}
      <ActStage frame={frame} start={events.simRotate - 6} exitAt={events.weknoraSrc - 12} style={{gap: 10}}>
        <div style={{...row, justifyContent: 'space-between'}}>
          <div style={row}>
            <Chip tone="teal" style={{fontSize: 22}}>Three.js 3D 向量空间</Chip>
            <Chip tone="amber" style={{fontSize: 22}}>正交旋转模拟不同 1024 维模型空间</Chip>
          </div>
          <div style={row}>
            <Reveal p={s773}><Chip tone="teal" style={{fontSize: 21}}>同空间 0.773</Chip></Reveal>
            <Reveal p={d021}><Chip tone="rust" style={{fontSize: 21}}>跨空间雪崩 0.021</Chip></Reveal>
            <Reveal p={noise}><Chip tone="rust" style={{fontSize: 21}}>近乎随机噪声</Chip></Reveal>
            <Reveal p={b773}><Chip tone="blue" style={{fontSize: 21}}>两端对齐 0.773</Chip></Reveal>
          </div>
        </div>
        <Reveal p={sim} style={{display: 'flex', justifyContent: 'center'}}>
          <VectorSpace3D
            frame={frame}
            width={1680}
            height={585}
            events={events}
            scores={{same: PIN_INST_53, cross: CROSS_53, both: BOTH_53}}
          />
        </Reveal>
      </ActStage>

      {/* Act 3：本机 WeKnora 0.9.1 源码同空间双锁 */}
      <ActStage frame={frame} start={events.weknoraSrc - 6}>
        <Panel tone="blue" style={{padding: '44px 52px', display: 'flex', flexDirection: 'column', gap: 26}}>
          <div style={row}>
            <Chip tone="blue" style={{fontSize: 25}}>本机源码实证</Chip>
            <h2 style={{...h2, margin: 0}}>WeKnora 0.9.1 如何把跨空间混排挡在门外？</h2>
          </div>
          <Reveal p={src}>
            <div style={{
              fontFamily: mono, fontSize: 27, padding: '24px 30px', borderRadius: 16,
              background: C.paper, border: `2.5px solid ${C.blue}`, lineHeight: 1.5,
            }}>
              WeKnora/internal/application/service/knowledgebase_search.go:39<br />
              <strong style={{color: C.teal}}>embeddingModel, err = s.modelService.GetEmbeddingModel(ctx, kb.EmbeddingModelID)</strong>
            </div>
          </Reveal>
          <div style={columns}>
            <Reveal p={bind}>
              <Panel tone="teal" style={{padding: '24px 30px'}}>
                <Chip tone="teal" style={{fontSize: 23}}>安全锁 01 · 绑定同一模型</Chip>
                <div style={{fontSize: 26, marginTop: 12}}>每次查询先读知识库绑定的 EmbeddingModelID</div>
              </Panel>
            </Reveal>
            <Reveal p={dim}>
              <Panel tone="teal" style={{padding: '24px 30px'}}>
                <Chip tone="teal" style={{fontSize: 23}}>安全锁 02 · 锁死维度 1024</Chip>
                <div style={{fontSize: 26, marginTop: 12}}>embedder.go:130 强制核验 Dimension = 1024</div>
              </Panel>
            </Reveal>
          </div>
        </Panel>
      </ActStage>
    </div>
  );
}

/** 第 03 镜：3 幕切换（问答不对称与底座 → #53/#54 原文剖面 → 裸问翻车大赛道） */
function Shot03({frame, events}) {
  const asym = move(frame, events.asymIntro);
  const dvq = move(frame, events.docVsQuery);
  const nd = move(frame, events.naturalDiff);
  const pg = move(frame, events.pgBase);
  const t54 = move(frame, events.total54);
  const fs = move(frame, events.focusSix);
  const f6 = move(frame, events.fixSix);
  const oe = move(frame, events.ollamaEnc);

  const mq = move(frame, events.mainQ);
  const c53 = move(frame, events.chunk53);
  const s3 = move(frame, events.sec3);
  const c54 = move(frame, events.chunk54);
  const ch4 = move(frame, events.ch4Del);

  const bf = move(frame, events.bareFlip);
  const r54 = move(frame, events.rank54, 34);
  const r53 = move(frame, events.rank53, 34);
  const ir = move(frame, events.irony);

  return (
    <div style={{position: 'relative', width: '100%', height: '100%'}}>
      {/* Act 1：问答不对称 + 真实实验底座 */}
      <ActStage frame={frame} start={0} exitAt={events.mainQ - 12}>
        <Reveal p={asym}>
          <Panel tone="amber" style={{padding: '28px 36px'}}>
            <h2 style={h2}>同空间只是底线：真正暗中翻车的是「问答不对称」</h2>
            <div style={{...columns, marginTop: 14}}>
              <Reveal p={dvq}>
                <Panel tone="teal" style={{background: C.paper}}>
                  <Chip tone="teal">库内资料</Chip>
                  <div style={{fontSize: 26, marginTop: 10}}>完整的陈述段落（提供事实与操作）</div>
                </Panel>
              </Reveal>
              <Reveal p={nd}>
                <Panel tone="blue" style={{background: C.paper}}>
                  <Chip tone="blue">用户提问</Chip>
                  <div style={{fontSize: 26, marginTop: 10}}>短小、带找答案意图的问句（向量形态天然不同）</div>
                </Panel>
              </Reveal>
            </div>
          </Panel>
        </Reveal>

        <Reveal p={pg}>
          <Panel tone="blue" style={{padding: '24px 32px'}}>
            <div style={row}>
              <Chip tone="blue" style={{fontSize: 23}}>PostgreSQL 17 + pgvector 0.8.4</Chip>
              <Reveal p={t54}><Chip tone="teal" style={{fontSize: 23}}>全库 11 库 · 54 条 1024d 真实向量</Chip></Reveal>
              <Reveal p={fs}><Chip tone="amber" style={{fontSize: 23}}>聚焦知笺库 6 条切片</Chip></Reveal>
              <Reveal p={f6}><Chip tone="teal" style={{fontSize: 23}}>库内向量一行不动</Chip></Reveal>
              <Reveal p={oe}><Chip tone="blue" style={{fontSize: 23}}>Ollama qwen3-embedding:0.6b</Chip></Reveal>
            </div>
          </Panel>
        </Reveal>
      </ActStage>

      {/* Act 2：主例问句 + #53/#54 原文放大剖面 */}
      <ActStage frame={frame} start={events.mainQ - 6} exitAt={events.bareFlip - 12}>
        <Reveal p={mq}>
          <Panel tone="blue" style={{padding: '22px 32px'}}>
            <div style={row}>
              <Chip tone="blue" style={{fontSize: 24}}>主例问句</Chip>
              <strong style={{fontSize: 34}}>{evidence.query_inputs.pinned_bare}</strong>
            </div>
          </Panel>
        </Reveal>

        <div style={columns}>
          <Reveal p={c53} x={-26}>
            <Panel tone="teal" style={{padding: '30px 34px', minHeight: 330}}>
              <Chip tone="teal" style={{fontSize: 24}}>#53 切片（真正含答案）</Chip>
              <div style={{marginTop: 18, fontSize: 27, lineHeight: 1.6}}>
                <span style={{background: '#cbe8d5', padding: '4px 8px', borderRadius: 8}}>
                  长按一篇笔记，再点「置顶」，可以让它留在列表顶部。
                </span>
              </div>
              <Reveal p={s3} style={{marginTop: 22, fontSize: 23, color: '#53655e'}}>
                后半段连着：第三章 搜索笔记……
              </Reveal>
            </Panel>
          </Reveal>

          <Reveal p={c54} x={26}>
            <Panel tone="rust" style={{padding: '30px 34px', minHeight: 330}}>
              <Chip tone="rust" style={{fontSize: 24}}>#54 切片（干扰项）</Chip>
              <div style={{marginTop: 18, fontSize: 27, lineHeight: 1.6}}>
                如果结果太多，可以先进入文件夹，再点搜索。
              </div>
              <Reveal p={ch4} style={{marginTop: 22, fontSize: 24, color: C.rust}}>
                第四章 找回误删的笔记：打开回收站，点「恢复」。
              </Reveal>
            </Panel>
          </Reveal>
        </div>
      </ActStage>

      {/* Act 3：裸问翻车大赛道 */}
      <ActStage frame={frame} start={events.bareFlip - 6}>
        <Panel tone="rust" style={{padding: '38px 46px', display: 'flex', flexDirection: 'column', gap: 18}}>
          <div style={{...row, justifyContent: 'space-between'}}>
            <h2 style={{...h2, margin: 0, color: C.rust}}>裸问句直接查库：实测翻车！</h2>
            <Chip tone="rust" style={{fontSize: 23}}>未加检索指令</Chip>
          </div>
          <ScoreBar p={r54} label="#54 文件夹搜索 + 回收站" value={PIN_BARE_54} tone="rust" barHeight={26} badge={<Chip tone="rust" style={{fontSize: 22}}>第 1 名</Chip>} />
          <ScoreBar p={r53} label="#53 长按置顶（落后 0.002）" value={PIN_BARE_53} tone="teal" barHeight={26} badge={<Chip tone="teal" style={{fontSize: 22}}>第 2 名</Chip>} />
          <Reveal p={ir} style={{marginTop: 14}}>
            <Panel tone="amber" style={{padding: '18px 26px', fontSize: 28, fontWeight: 850, color: C.rust}}>
              问的是「不用搜索」，排第一的却在教你进文件夹搜索！
            </Panel>
          </Reveal>
        </Panel>
      </ActStage>
    </div>
  );
}

/** 第 04 镜：2 幕切换（单变量指令拼装 → 3 秒思考预测挑战台） */
function Shot04({frame, events}) {
  const frozen = move(frame, events.keepFrozen);
  const prep = move(frame, events.prependInstr);
  const retr = move(frame, events.retrievePart);
  const qcol = move(frame, events.queryColon);
  const gp = move(frame, events.guessPause);
  const gs = move(frame, events.guessScore);

  return (
    <div style={{position: 'relative', width: '100%', height: '100%'}}>
      <ActStage frame={frame} start={0} exitAt={events.guessPause - 10}>
        <Reveal p={frozen} style={row}>
          <Chip tone="teal" style={{fontSize: 24}}>资料 0 改动</Chip>
          <Chip tone="teal" style={{fontSize: 24}}>索引 0 重算</Chip>
          <Chip tone="blue" style={{fontSize: 24}}>Qwen3-Embedding 模型卡官方建议</Chip>
        </Reveal>

        <Reveal p={prep}>
          <Panel tone="blue" style={{padding: '36px 42px', display: 'flex', flexDirection: 'column', gap: 22}}>
            <h2 style={{...h2, margin: 0}}>单变量改动：只在问题前拼上这一行指令</h2>
            <div style={{padding: '24px 28px', borderRadius: 16, background: C.paper, border: `2.5px solid ${C.teal}`}}>
              <div style={{fontFamily: mono, fontSize: 26, color: C.teal, fontWeight: 850, lineHeight: 1.45}}>
                Instruct: Given a web search query,
                <Reveal p={retr} style={{display: 'inline'}}> retrieve relevant passages that answer the query</Reveal>
              </div>
              <div style={{fontSize: 23, color: '#456058', marginTop: 10}}>
                （给定一条网页搜索查询，检索能回答该查询的相关段落）
              </div>
            </div>
            <Reveal p={qcol}>
              <div style={{padding: '20px 28px', borderRadius: 16, background: C.paper, border: `2.5px solid ${C.blue}`}}>
                <span style={{fontFamily: mono, fontSize: 26, color: C.blue, fontWeight: 850}}>Query:</span>
                <span style={{fontSize: 30, fontWeight: 800, marginLeft: 12}}>{evidence.query_inputs.pinned_bare}</span>
              </div>
            </Reveal>
          </Panel>
        </Reveal>
      </ActStage>

      <ActStage frame={frame} start={events.guessPause - 6}>
        <Panel tone="amber" style={{padding: '50px 56px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 36}}>
          <div style={{display: 'flex', flexDirection: 'column', gap: 24}}>
            <div style={{fontSize: 40, fontWeight: 900, color: C.amber}}>只改问题侧这一行，猜一下：</div>
            <Reveal p={gp}><Chip tone="amber" style={{fontSize: 30, padding: '12px 22px'}}>① 第一名会换人吗？</Chip></Reveal>
            <Reveal p={gs}><Chip tone="amber" style={{fontSize: 30, padding: '12px 22px'}}>② #53 的余弦分数是涨还是跌？</Chip></Reveal>
          </div>
          <CountdownRing frame={frame} start={events.countdownStart} totalFrames={90} />
        </Panel>
      </ActStage>
    </div>
  );
}

/** 第 05 镜：2 幕切换（反转揭晓与全库跃升 → 文档侧污染避坑实测） */
function Shot05({frame, events}) {
  const win = move(frame, events.revealWin, 32);
  const d54 = move(frame, events.drop54, 32);
  const dt53 = move(frame, events.delta53);
  const dt54 = move(frame, events.delta54);
  const flip = move(frame, events.marginFlip);
  const f54 = move(frame, events.full54Jump);

  const pit = move(frame, events.pitfallQ);
  const askDoc = move(frame, events.askDocInstr);
  const pol = move(frame, events.docPollute, 32);
  const ddr = move(frame, events.docDrop, 32);
  const qo = move(frame, events.queryOnly);

  return (
    <div style={{position: 'relative', width: '100%', height: '100%'}}>
      <ActStage frame={frame} start={0} exitAt={events.pitfallQ - 12}>
        <Panel tone="teal" style={{padding: '32px 40px'}}>
          <div style={{...row, justifyContent: 'space-between'}}>
            <h2 style={{...h2, margin: 0}}>实测揭晓：#53 逆袭登顶第 1！</h2>
            <div style={row}>
              <Reveal p={flip}><Chip tone="amber" style={{fontSize: 23}}>分差：-0.002 → +0.028</Chip></Reveal>
              <Reveal p={f54}><Chip tone="blue" style={{fontSize: 23}}>全库 54 条：第 5 → 第 3</Chip></Reveal>
            </div>
          </div>
          <ScoreBar p={win} label="#53 置顶（0.777 → 0.773）" value={PIN_INST_53} tone="teal" barHeight={24} badge={<Chip tone="teal" style={{fontSize: 21}}>升第 1</Chip>} />
          <ScoreBar p={d54} label="#54 搜索+回收站（0.779 → 0.745）" value={PIN_INST_54} tone="rust" barHeight={24} badge={<Chip tone="rust" style={{fontSize: 21}}>跌第 2</Chip>} />
        </Panel>

        <div style={columns}>
          <Reveal p={dt53}>
            <Panel tone="blue" style={{padding: '24px 32px'}}>
              <div style={{fontSize: 24}}>含答案 #53 微降</div>
              <div style={{...heroNum, fontSize: 58, color: C.teal, marginTop: 6}}>-0.004</div>
            </Panel>
          </Reveal>
          <Reveal p={dt54}>
            <Panel tone="rust" style={{padding: '24px 32px'}}>
              <div style={{fontSize: 24}}>干扰项 #54 暴跌</div>
              <div style={{...heroNum, fontSize: 58, color: C.rust, marginTop: 6}}>-0.034</div>
            </Panel>
          </Reveal>
        </div>
      </ActStage>

      <ActStage frame={frame} start={events.pitfallQ - 6}>
        <Panel tone="rust" style={{padding: '42px 50px', display: 'flex', flexDirection: 'column', gap: 22}}>
          <div style={row}>
            <Chip tone="rust" style={{fontSize: 24}}>高频大坑避雷</Chip>
            <Reveal p={askDoc}><h2 style={{...h2, margin: 0, color: C.rust}}>资料入库时也拼上这句指令行不行？</h2></Reveal>
          </div>
          <ScoreBar p={pol} label="正确做法：仅查询侧加指令（#53）" value={PIN_INST_53} tone="teal" barHeight={26} />
          <ScoreBar p={ddr} label="错误做法：文档侧也混入指令（#53 砸掉 -0.043）" value={DOC_INST_53} tone="rust" barHeight={26} />
          <Reveal p={qo} style={{marginTop: 12}}>
            <Panel tone="amber" style={{padding: '20px 28px', fontSize: 30, fontWeight: 900, color: C.rust}}>
              铁律：检索指令只能加在查询侧，绝不能污染资料侧！
            </Panel>
          </Reveal>
        </Panel>
      </ActStage>
    </div>
  );
}

/** 第 06 镜：2 幕切换（口语废话绝对分反涨 → Top-1/Top-2 分差护城河） */
function Shot06({frame, events}) {
  const intro = move(frame, events.noisyIntro);
  const rsp = move(frame, events.realSpoken);
  const ex = move(frame, events.noisyExample);
  const no = move(frame, events.noisyOpen);
  const sc = move(frame, events.shortCompare);
  const st = move(frame, events.shortText);
  const ed = move(frame, events.expectDrop);
  const cr = move(frame, events.counterRise);
  const s800 = move(frame, events.score800, 32);
  const na = move(frame, events.notAbsolute);

  const mi = move(frame, events.moatIntro);
  const ai = move(frame, events.afterInstr);
  const sg = move(frame, events.shortGap, 32);
  const ng = move(frame, events.noisyGap, 32);
  const nn = move(frame, events.noisyNet);

  return (
    <div style={{position: 'relative', width: '100%', height: '100%'}}>
      <ActStage frame={frame} start={0} exitAt={events.moatIntro - 12}>
        <Reveal p={intro}>
          <Panel tone="blue" style={{padding: '24px 32px'}}>
            <div style={row}>
              <Chip tone="blue" style={{fontSize: 23}}>真实用户口语提问</Chip>
              <Reveal p={rsp}><Chip tone="amber" style={{fontSize: 22}}>满嘴客套废话</Chip></Reveal>
            </div>
            <div style={{fontSize: 27, marginTop: 14, lineHeight: 1.5}}>
              <Reveal p={ex} style={{display: 'inline'}}>「你好麻烦问一下，我等会上飞机没网了，</Reveal>
              <Reveal p={no} style={{display: 'inline'}}>那个附件我没提前下载，现在还能直接打开看吗？谢谢」</Reveal>
            </div>
          </Panel>
        </Reveal>

        <Reveal p={sc}>
          <Panel tone="amber" style={{padding: '30px 38px'}}>
            <div style={{...row, justifyContent: 'space-between'}}>
              <h2 style={{...h2, margin: 0}}>
                <Reveal p={ed} style={{display: 'inline'}}>反常识实测：</Reveal>废话越多，裸问绝对分反而暴涨！
              </h2>
              <Reveal p={na}><Chip tone="rust" style={{fontSize: 23}}>别拿单条绝对分判好坏</Chip></Reveal>
            </div>
            <ScoreBar p={st} label="精简原问（裸问 · #56）" value={SHORT_BARE_56} tone="blue" barHeight={24} />
            <ScoreBar p={Math.max(cr * 0.4, s800)} label="口语废话版（裸问 · #56 反涨至 0.800）" value={NOISY_BARE_56} tone="amber" barHeight={24} />
          </Panel>
        </Reveal>
      </ActStage>

      <ActStage frame={frame} start={events.moatIntro - 6}>
        <Panel tone="teal" style={{padding: '40px 46px', display: 'flex', flexDirection: 'column', gap: 26}}>
          <div style={{...row, justifyContent: 'space-between'}}>
            <h2 style={{...h2, margin: 0}}>真正决定稳不稳：Top-1 与 Top-2 的分差护城河</h2>
            <Reveal p={ai}><Chip tone="teal" style={{fontSize: 24}}>加官方检索指令后全面拉宽</Chip></Reveal>
          </div>
          <div style={columns}>
            <Reveal p={sg}>
              <Panel tone="blue" style={{background: C.paper, padding: '32px 36px'}}>
                <div style={{fontSize: 26, color: C.blue}}>精简问句 · 分差护城河</div>
                <div style={{...heroNum, fontSize: 60, color: C.teal, marginTop: 14}}>
                  {number(SHORT_GAP_BARE, 3)} → {number(SHORT_GAP_INST, 3)}
                </div>
                <Chip tone="teal" style={{marginTop: 18, fontSize: 26}}>护城河净扩 +0.071</Chip>
              </Panel>
            </Reveal>
            <Reveal p={ng}>
              <Panel tone="blue" style={{background: C.paper, padding: '32px 36px'}}>
                <div style={{fontSize: 26, color: C.blue}}>口语废话版 · 分差护城河</div>
                <div style={{...heroNum, fontSize: 60, color: C.teal, marginTop: 14}}>
                  {number(NOISY_GAP_BARE, 3)} → {number(NOISY_GAP_INST, 3)}
                </div>
                <Reveal p={nn}><Chip tone="teal" style={{marginTop: 18, fontSize: 26}}>护城河净扩 +0.065</Chip></Reveal>
              </Panel>
            </Reveal>
          </div>
        </Panel>
      </ActStage>
    </div>
  );
}

/** 第 07 镜：2 幕切换（切散文档边界反例 → 回到开场双原件核对） */
function Shot07({frame, events}) {
  const ns = move(frame, events.notSilver);
  const rq = move(frame, events.recQuestion);
  const sp = move(frame, events.split5455);
  const k30 = move(frame, events.keep30);
  const tp = move(frame, events.twoParts);
  const br = move(frame, events.bareRec, 32);
  const ir = move(frame, events.instrRec, 32);
  const s1 = move(frame, events.still1st);
  const s2 = move(frame, events.still2nd);
  const bd = move(frame, events.boundary);
  const cp = move(frame, events.cantPatch);

  const bo = move(frame, events.backOrigin);
  const z2 = move(frame, events.zhijianCh2);
  const o53 = move(frame, events.orig53, 32);
  const o55 = move(frame, events.orig55);
  const ac = move(frame, events.autoClear, 32);

  return (
    <div style={{position: 'relative', width: '100%', height: '100%'}}>
      <ActStage frame={frame} start={0} exitAt={events.backOrigin - 12}>
        <Panel tone="rust" style={{padding: '32px 40px', display: 'flex', flexDirection: 'column', gap: 16}}>
          <div style={{...row, justifyContent: 'space-between'}}>
            <div style={row}>
              <Chip tone="rust" style={{fontSize: 24}}>能力边界反例</Chip>
              <Reveal p={rq}><strong style={{fontSize: 32}}>{evidence.query_inputs.recovery_bare}</strong></Reveal>
            </div>
            <Reveal p={tp}><Chip tone="amber" style={{fontSize: 22}}>答案被切成了相邻两段</Chip></Reveal>
          </div>

          <Reveal p={sp} style={columns}>
            <div style={{padding: '16px 22px', borderRadius: 14, background: C.paper, fontSize: 24}}>
              <strong>#54</strong>：打开回收站，选中误删笔记，再点「恢复」
            </div>
            <div style={{padding: '16px 22px', borderRadius: 14, background: C.paper, border: `2px solid ${C.amber}`, fontSize: 24}}>
              <Reveal p={k30}><strong>#55</strong>：回收站只保留删除未满 30 天的笔记</Reveal>
            </div>
          </Reveal>

          <ScoreBar p={br} label="裸问 · #54 (Top-1) vs #55 (0.646)" value={REC_BARE_54} tone="rust" barHeight={22} />
          <ScoreBar p={ir} label="加指令 · #54 (Top-1) vs #55 (0.665)" value={REC_INST_54} tone="amber" barHeight={22} />

          <div style={{...row, justifyContent: 'space-between', marginTop: 8}}>
            <Reveal p={s1} style={row}>
              <Chip tone="rust" style={{fontSize: 22}}>#54 仍排第 1</Chip>
              <Reveal p={s2}><Chip tone="amber" style={{fontSize: 22}}>#55 关键期限依然第 2</Chip></Reveal>
            </Reveal>
            <Reveal p={bd} style={{fontSize: 23, color: C.rust, fontWeight: 850}}>
              能拉宽分差，<Reveal p={cp} style={{display: 'inline'}}>但修补不了切散文档</Reveal>
            </Reveal>
          </div>
        </Panel>
      </ActStage>

      <ActStage frame={frame} start={events.backOrigin - 6}>
        <Reveal p={bo} style={row}>
          <Chip tone="teal" style={{fontSize: 25}}>回到开场两道真实问题 · 逐字核对原件</Chip>
        </Reveal>
        <div style={columns}>
          <Reveal p={z2}>
            <Panel tone="teal" style={{padding: '34px 38px', minHeight: 390, display: 'flex', flexDirection: 'column', gap: 18}}>
              <Chip tone="teal" style={{fontSize: 23}}>《知笺使用说明》第二章 · #53</Chip>
              <div style={{fontSize: 24, color: '#456058'}}>问：怎样不用搜索就直接找到重要笔记？</div>
              <div style={{padding: '22px 26px', borderRadius: 14, background: C.paper, border: `2px solid ${C.teal}`, fontSize: 28, lineHeight: 1.6}}>
                <span style={{background: `linear-gradient(90deg, #cbe8d5 ${o53 * 100}%, transparent 0)`}}>
                  长按一篇笔记，再点「置顶」，可以让它留在列表顶部。
                </span>
              </div>
            </Panel>
          </Reveal>

          <Reveal p={o55}>
            <Panel tone="amber" style={{padding: '34px 38px', minHeight: 390, display: 'flex', flexDirection: 'column', gap: 18}}>
              <Chip tone="amber" style={{fontSize: 23}}>《知笺使用说明》第四章 · #55</Chip>
              <div style={{fontSize: 24, color: '#5c4b23'}}>问：笔记误删几天还能恢复？</div>
              <div style={{padding: '22px 26px', borderRadius: 14, background: C.paper, border: `2px solid ${C.amber}`, fontSize: 28, lineHeight: 1.6}}>
                回收站只保留删除未满 30 天的笔记。
                <span style={{background: `linear-gradient(90deg, #f6d265 ${ac * 100}%, transparent 0)`}}>
                  到期后系统会自动清除。
                </span>
              </div>
            </Panel>
          </Reveal>
        </div>
      </ActStage>
    </div>
  );
}

/** 第 08 镜：3 幕切换（三条工程铁律 → 置顶抄作业模板 → 下课悬念与选型站队） */
function Shot08({frame, events}) {
  const tr = move(frame, events.threeRules);
  const r1 = move(frame, events.rule1);
  const ncm = move(frame, events.noCrossMix);
  const r2 = move(frame, events.rule2);
  const ndp = move(frame, events.noDocPollute);
  const r3 = move(frame, events.rule3);
  const sv = move(frame, events.singleVar);
  const nsa = move(frame, events.noSingleAbs);

  const ps = move(frame, events.pinnedSql);
  const pgs = move(frame, events.pgSql);
  const sc = move(frame, events.saveCopy);

  const co = move(frame, events.carryOver);
  const c55 = move(frame, events.chunk55Sec);
  const m30 = move(frame, events.miss30);
  const hmk = move(frame, events.howManyK);
  const nl = move(frame, events.nextLesson);
  const dp = move(frame, events.debatePick);
  const ca = move(frame, events.commentAsk);

  return (
    <div style={{position: 'relative', width: '100%', height: '100%'}}>
      {/* Act 1：三条工程铁律占满主舞台 */}
      <ActStage frame={frame} start={0} exitAt={events.pinnedSql - 12}>
        <Reveal p={tr}><h2 style={{...h2, fontSize: 36}}>自己搭知识库 · Query Embedding 三条铁律</h2></Reveal>
        <div style={threeCols}>
          <Reveal p={r1}>
            <Panel tone="teal" style={{minHeight: 380, padding: '30px 32px', display: 'flex', flexDirection: 'column', gap: 16}}>
              <Chip tone="teal" style={{fontSize: 24}}>铁律 01 · 空间锁死</Chip>
              <div style={{fontSize: 26, lineHeight: 1.6}}>
                查询端与入库端死绑同一模型、版本与维度，
                <Reveal p={ncm} style={{display: 'inline', color: C.rust, fontWeight: 900}}>拒绝跨空间混排。</Reveal>
              </div>
            </Panel>
          </Reveal>
          <Reveal p={r2}>
            <Panel tone="blue" style={{minHeight: 380, padding: '30px 32px', display: 'flex', flexDirection: 'column', gap: 16}}>
              <Chip tone="blue" style={{fontSize: 24}}>铁律 02 · 指令不污染</Chip>
              <div style={{fontSize: 26, lineHeight: 1.6}}>
                接新模型先查模型卡与源码；
                <Reveal p={ndp} style={{display: 'inline', color: C.rust, fontWeight: 900}}>指令只加查询侧，绝不混入资料侧。</Reveal>
              </div>
            </Panel>
          </Reveal>
          <Reveal p={r3}>
            <Panel tone="amber" style={{minHeight: 380, padding: '30px 32px', display: 'flex', flexDirection: 'column', gap: 16}}>
              <Chip tone="amber" style={{fontSize: 24}}>铁律 03 · 看排位与分差</Chip>
              <div style={{fontSize: 26, lineHeight: 1.6}}>
                <Reveal p={sv} style={{display: 'inline'}}>固定库内向量做单变量对照，</Reveal>
                <Reveal p={nsa} style={{display: 'inline', color: C.amber, fontWeight: 900}}>不迷信单条绝对分。</Reveal>
              </div>
            </Panel>
          </Reveal>
        </div>
      </ActStage>

      {/* Act 2：置顶评论抄作业代码卡 */}
      <ActStage frame={frame} start={events.pinnedSql - 6} exitAt={events.carryOver - 12}>
        <Panel tone="amber" style={{padding: '40px 48px', display: 'flex', flexDirection: 'column', gap: 22}}>
          <div style={{...row, justifyContent: 'space-between'}}>
            <Chip tone="amber" style={{fontSize: 26}}>置顶评论 · 随时收藏抄作业</Chip>
            <Reveal p={sc}><Chip tone="teal" style={{fontSize: 24}}>已备好直接复制</Chip></Reveal>
          </div>
          <Reveal p={ps}>
            <div style={{fontFamily: mono, fontSize: 24, padding: '22px 26px', borderRadius: 14, background: C.paper, border: `2px solid ${C.teal}`}}>
              Instruct: Given a web search query, retrieve relevant passages that answer the query<br />
              Query: 怎样不用搜索就直接找到重要笔记？
            </div>
          </Reveal>
          <Reveal p={pgs}>
            <div style={{fontFamily: mono, fontSize: 24, padding: '22px 26px', borderRadius: 14, background: C.paper, border: `2px solid ${C.blue}`}}>
              SELECT id, 1 - (embedding::vector(1024) &lt;=&gt; $1::vector(1024)) AS sim FROM embeddings ORDER BY 2 DESC;
            </div>
          </Reveal>
        </Panel>
      </ActStage>

      {/* Act 3：下课悬念 + 评论区选型站队 */}
      <ActStage frame={frame} start={events.carryOver - 6}>
        <div style={columns}>
          <Reveal p={co}>
            <Panel tone="rust" style={{padding: '32px 36px', minHeight: 300, display: 'flex', flexDirection: 'column', gap: 16}}>
              <div style={row}><Chip tone="teal" style={{fontSize: 23}}>Top-1 · #54</Chip><strong style={{fontSize: 26}}>恢复步骤</strong></div>
              <Reveal p={m30} style={{borderTop: `3px dashed ${C.rust}`, paddingTop: 12, color: C.rust, fontSize: 24, fontWeight: 850}}>
                ✂ 只取第 1 条给大模型 → 关键期限直接漏掉！
              </Reveal>
              <Reveal p={c55}><Chip tone="amber" style={{fontSize: 23}}>Top-2 · #55 未满 30 天期限</Chip></Reveal>
            </Panel>
          </Reveal>

          <Reveal p={hmk}>
            <Panel tone="blue" style={{padding: '32px 36px', minHeight: 300, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 14}}>
              <div style={{fontSize: 25, color: C.blue}}>排完序到底该取前几条？取多取少有什么代价？</div>
              <Reveal p={nl}>
                <div style={{fontSize: 44, fontWeight: 900, color: C.ink}}>下一课 · 第 23 课</div>
                <div style={{fontSize: 48, fontWeight: 900, color: C.teal, marginTop: 4}}>《Top-K 检索》</div>
              </Reveal>
            </Panel>
          </Reveal>
        </div>

        <Reveal p={dp}>
          <Panel tone="teal" style={{padding: '20px 30px'}}>
            <div style={{...row, justifyContent: 'space-between'}}>
              <div style={row}>
                <Chip tone="rust" style={{fontSize: 24}}>A. 裸问直接查</Chip>
                <Chip tone="teal" style={{fontSize: 24}}>B. 按模型卡加检索指令</Chip>
              </div>
              <Reveal p={ca}><span style={{fontSize: 26, fontWeight: 900, color: C.teal}}>你的知识库怎么做的？评论区聊聊踩过的坑</span></Reveal>
            </div>
          </Panel>
        </Reveal>
      </ActStage>
    </div>
  );
}

const SHOTS = [Shot01, Shot02, Shot03, Shot04, Shot05, Shot06, Shot07, Shot08];

function ShotWrapper({segment, meta}) {
  const frame = useCurrentFrame();
  const Scene = SHOTS[meta.id - 1];
  const subtitle = segment.cues.find(cue => frame >= cue.from && frame < cue.to)?.text ?? '';
  return (
    <LessonPaperWide
      frame={segment.from + frame}
      fps={timing.fps}
      shot={meta.id}
      section={meta.section}
      heading={meta.heading}
      lessonNumber={story.lessonNumber}
      totalShots={story.shots.length}
      caption={subtitle}
      accentRust={[1, 3, 5, 7].includes(meta.id)}
    >
      <div style={{position: 'absolute', left: 88, top: 198, width: 1744, height: 682}}>
        <Scene frame={frame} events={motionEvents[String(meta.id)]} />
      </div>
    </LessonPaperWide>
  );
}

export function Lesson22FullAnimation() {
  return (
    <AbsoluteFill>
      {timing.shots.map((segment, index) => (
        <Sequence key={segment.id} from={segment.from} durationInFrames={segment.length}>
          <ShotWrapper segment={segment} meta={story.shots[index]} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}
