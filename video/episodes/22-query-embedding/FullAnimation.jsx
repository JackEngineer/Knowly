import React from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame} from 'remotion';
import LessonPaperWide from '../../lesson/LessonPaperWide';
import evidence from '../../../lessons/22-query-embedding/实验/实验回读.json';
import story from './story.json';
import timing from './full-build/timing.json';
import motionEvents from './full-build/animation-events.json';
import {Bench, C, Chip, CountdownRing, Panel, Reveal, ScoreBar, mono, move, number} from './MotionWidgets';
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

const columns = {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16};
const threeCols = {display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16};
const row = {display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap'};
const h2 = {fontSize: 28, fontWeight: 850, margin: '0 0 8px', lineHeight: 1.25};
const bigNum = {fontFamily: mono, fontSize: 40, fontWeight: 850, lineHeight: 1.1};

function Shot01({frame, events}) {
  const locked = move(frame, events.docsLocked);
  const addI = move(frame, events.addInstr);
  const flip = move(frame, events.rankFlip);
  const anti = move(frame, events.antiIntuit);
  const drop = move(frame, events.scoreDrop);
  const win = move(frame, events.rankWin);
  const cross = move(frame, events.crossSpace);
  const c021 = move(frame, events.collapse021);
  const greet = move(frame, events.greet);
  const week4 = move(frame, events.week4Open);
  const zh = move(frame, events.titleZh);

  return (
    <Bench>
      <Reveal p={locked}>
        <Panel tone="teal" style={{padding: '12px 20px'}}>
          <div style={row}>
            <Chip tone="teal">资料 0 改动</Chip>
            <Chip tone="teal">索引 0 重算</Chip>
            <Reveal p={addI}><Chip tone="blue">+ 一句官方检索指令</Chip></Reveal>
            <Reveal p={flip}><Chip tone="amber">真实库 Top-1 直接换人</Chip></Reveal>
          </div>
        </Panel>
      </Reveal>

      <div style={{...columns, flex: 1}}>
        <Reveal p={anti} x={-24}>
          <Panel tone="teal" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 12}}>
            <h2 style={h2}>反直觉一：分数微跌，名次反升第 1</h2>
            <ScoreBar
              p={drop}
              label="#53 置顶（0.777 → 0.773）"
              value={PIN_INST_53}
              tone="teal"
              badge={<Chip tone="teal" style={{fontSize: 17, padding: '2px 9px'}}>第 2 → 第 1</Chip>}
            />
            <ScoreBar
              p={win}
              label="#54 搜索+回收站（0.779 → 0.745）"
              value={PIN_INST_54}
              tone="rust"
              badge={<Chip tone="rust" style={{fontSize: 17, padding: '2px 9px'}}>第 1 → 第 2</Chip>}
            />
            <Reveal p={win} style={{marginTop: 'auto', fontSize: 20, color: C.teal}}>
              目标微降 -0.004，干扰项暴跌 -0.034，直接反超登顶
            </Reveal>
          </Panel>
        </Reveal>

        <Reveal p={cross} x={24}>
          <Panel tone="rust" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 12}}>
            <h2 style={{...h2, color: C.rust}}>反直觉二：跨空间 1024 维直接雪崩</h2>
            <ScoreBar p={cross} label="同空间 · #53 余弦相似度" value={PIN_INST_53} tone="teal" />
            <ScoreBar p={c021} label="跨空间（模拟不同模型 1024d）" value={CROSS_53} tone="rust" />
            <Reveal p={c021} style={{marginTop: 'auto'}}>
              <div style={{...bigNum, color: C.rust}}>0.773 → 0.021</div>
              <div style={{fontSize: 19, color: C.rust, marginTop: 4}}>暴跌 -0.752，退化为近乎随机噪声</div>
            </Reveal>
          </Panel>
        </Reveal>
      </div>

      <Reveal p={greet}>
        <Panel tone="blue" style={{padding: '14px 22px'}}>
          <div style={{...row, justifyContent: 'space-between'}}>
            <div style={row}>
              <Chip tone="blue">主讲：吗喽小李</Chip>
              <Reveal p={week4}><Chip tone="amber">第 4 周 · RAG 检索优化开篇</Chip></Reveal>
            </div>
            <Reveal p={zh}><Chip tone="teal" style={{fontSize: 23}}>Query Embedding · 查询嵌入</Chip></Reveal>
          </div>
        </Panel>
      </Reveal>
    </Bench>
  );
}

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
    <Bench>
      <Reveal p={def}>
        <Panel tone="teal" style={{padding: '12px 22px'}}>
          <div style={row}>
            <Chip tone="teal">一句话讲透</Chip>
            <Reveal p={pts}><span>资料是地图上的坐标点</span></Reveal>
            <Reveal p={ask}><Chip tone="amber">提问瞬间</Chip></Reveal>
            <Reveal p={tr}><Chip tone="blue">Query Embedding = 翻译进同一张地图</Chip></Reveal>
          </div>
        </Panel>
      </Reveal>

      <div style={{...columns, flex: 1}}>
        <div style={{display: 'flex', flexDirection: 'column', gap: 14}}>
          <Reveal p={city}>
            <Panel tone="amber">
              <h2 style={h2}>生活隐喻：两张不同比例尺的城市地图</h2>
              <div style={{fontSize: 21, lineHeight: 1.5}}>
                <Reveal p={s1024} style={{display: 'inline'}}>同为 1024 维就像都写着两位小数经纬度，</Reveal>
                <Reveal p={wrong} style={{display: 'inline', color: C.rust, fontWeight: 800}}>
                  把 A 地图坐标点到 B 地图上，导航必然指错路。
                </Reveal>
              </div>
            </Panel>
          </Reveal>

          <Reveal p={src} style={{flex: 1}}>
            <Panel tone="blue" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 10}}>
              <h2 style={h2}>本机 WeKnora 0.9.1 源码实证</h2>
              <div style={{fontFamily: mono, fontSize: 18, padding: '10px 14px', borderRadius: 10, background: C.paper, border: `1.5px solid ${C.blue}60`}}>
                knowledgebase_search.go:39 · GetEmbeddingModel(ctx, kb.EmbeddingModelID)
              </div>
              <Reveal p={bind} style={row}>
                <Chip tone="teal">读取 KB 绑定模型</Chip>
                <Reveal p={dim}><Chip tone="teal">锁死 Dimension = 1024</Chip></Reveal>
              </Reveal>
              <Reveal p={dim} style={{marginTop: 'auto', fontSize: 20, color: C.blue}}>
                把跨空间混排死死挡在检索入口之外
              </Reveal>
            </Panel>
          </Reveal>
        </div>

        <Reveal p={sim} x={24}>
          <Panel tone="teal" style={{height: '100%', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10}}>
            <div style={{...row, justifyContent: 'space-between'}}>
              <h2 style={{...h2, margin: 0, fontSize: 24}}>3D 向量空间：正交旋转模拟跨空间对照</h2>
              <div style={row}>
                <Reveal p={s773}><Chip tone="teal" style={{fontSize: 16, padding: '3px 8px'}}>同空间 0.773</Chip></Reveal>
                <Reveal p={d021}><Chip tone="rust" style={{fontSize: 16, padding: '3px 8px'}}>错位 0.021</Chip></Reveal>
                <Reveal p={noise}><Chip tone="amber" style={{fontSize: 16, padding: '3px 8px'}}>模拟 1024d</Chip></Reveal>
                <Reveal p={b773}><Chip tone="blue" style={{fontSize: 16, padding: '3px 8px'}}>回正 0.773</Chip></Reveal>
              </div>
            </div>
            <div style={{flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
              <VectorSpace3D
                frame={frame}
                width={820}
                height={515}
                events={events}
                scores={{same: PIN_INST_53, cross: CROSS_53, both: BOTH_53}}
              />
            </div>
          </Panel>
        </Reveal>
      </div>
    </Bench>
  );
}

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
  const r54 = move(frame, events.rank54);
  const r53 = move(frame, events.rank53);
  const ir = move(frame, events.irony);

  return (
    <Bench>
      <Reveal p={asym}>
        <Panel tone="amber" style={{padding: '10px 20px'}}>
          <div style={row}>
            <Chip tone="amber">问答不对称</Chip>
            <Reveal p={dvq}><span>陈述段落 ≠ 短小问句</span></Reveal>
            <Reveal p={nd}><Chip tone="rust" style={{fontSize: 18}}>向量形态天然不同</Chip></Reveal>
            <Reveal p={pg}><Chip tone="blue">PG 17 + pgvector</Chip></Reveal>
            <Reveal p={t54}><Chip tone="teal">全库 54 条</Chip></Reveal>
            <Reveal p={fs}><Chip tone="teal">聚焦知笺 6 条</Chip></Reveal>
          </div>
        </Panel>
      </Reveal>

      <Reveal p={f6}>
        <Panel tone="blue" style={{padding: '10px 20px'}}>
          <div style={{...row, justifyContent: 'space-between'}}>
            <Reveal p={mq} style={row}>
              <Chip tone="blue">主例裸问</Chip>
              <strong style={{fontSize: 25}}>{evidence.query_inputs.pinned_bare}</strong>
            </Reveal>
            <Reveal p={oe}><Chip tone="teal">库向量锁定 · Ollama Qwen3-0.6B</Chip></Reveal>
          </div>
        </Panel>
      </Reveal>

      <div style={columns}>
        <Reveal p={c53} x={-20}>
          <Panel tone="teal" style={{minHeight: 162}}>
            <Chip tone="teal">#53 切片（含真正答案）</Chip>
            <div style={{marginTop: 8, fontSize: 20, lineHeight: 1.45}}>
              <span style={{background: '#cbe8d5', padding: '1px 6px', borderRadius: 5}}>长按一篇笔记，再点「置顶」，留在列表顶部。</span>
              <Reveal p={s3} style={{marginTop: 6, color: '#53655e'}}>后半段连着：第三章 搜索笔记</Reveal>
            </div>
          </Panel>
        </Reveal>
        <Reveal p={c54} x={20}>
          <Panel tone="rust" style={{minHeight: 162}}>
            <Chip tone="rust">#54 切片（干扰项）</Chip>
            <div style={{marginTop: 8, fontSize: 20, lineHeight: 1.45}}>
              先进入文件夹，再点搜索。
              <Reveal p={ch4} style={{marginTop: 6, color: C.rust}}>第四章 找回误删的笔记：打开回收站点恢复。</Reveal>
            </div>
          </Panel>
        </Reveal>
      </div>

      <Reveal p={bf} style={{flex: 1}}>
        <Panel tone="rust" style={{height: '100%'}}>
          <div style={{...row, justifyContent: 'space-between'}}>
            <h2 style={{...h2, margin: 0, color: C.rust}}>裸问实测翻车</h2>
            <Reveal p={ir}><Chip tone="rust">问「不用搜索」，第 1 名却教你进文件夹搜索</Chip></Reveal>
          </div>
          <ScoreBar p={r54} label="#54 文件夹搜索 + 回收站" value={PIN_BARE_54} tone="rust" badge={<Chip tone="rust" style={{fontSize: 17, padding: '2px 9px'}}>第 1</Chip>} />
          <ScoreBar p={r53} label="#53 长按置顶（落后 0.002）" value={PIN_BARE_53} tone="teal" badge={<Chip tone="teal" style={{fontSize: 17, padding: '2px 9px'}}>第 2</Chip>} />
        </Panel>
      </Reveal>
    </Bench>
  );
}

function Shot04({frame, events}) {
  const frozen = move(frame, events.keepFrozen);
  const prep = move(frame, events.prependInstr);
  const retr = move(frame, events.retrievePart);
  const qcol = move(frame, events.queryColon);
  const gp = move(frame, events.guessPause);
  const gs = move(frame, events.guessScore);

  return (
    <Bench>
      <Reveal p={frozen}>
        <Panel tone="teal" style={{padding: '14px 22px'}}>
          <div style={row}>
            <Chip tone="teal">资料 0 改动</Chip>
            <Chip tone="teal">索引 0 重算</Chip>
            <Chip tone="blue">Qwen3-Embedding 模型卡官方建议</Chip>
          </div>
        </Panel>
      </Reveal>

      <Reveal p={prep}>
        <Panel tone="blue" style={{padding: '22px 26px', display: 'flex', flexDirection: 'column', gap: 14}}>
          <div style={{fontSize: 22, color: C.blue, fontWeight: 800}}>单变量改动：只在问题前拼装检索指令</div>
          <div style={{padding: '16px 20px', borderRadius: 12, background: C.paper, border: `2px solid ${C.teal}`}}>
            <div style={{fontFamily: mono, fontSize: 20, color: C.teal, fontWeight: 800}}>
              Instruct: Given a web search query,
              <Reveal p={retr} style={{display: 'inline'}}> retrieve relevant passages that answer the query</Reveal>
            </div>
            <div style={{fontSize: 19, color: '#456058', marginTop: 6}}>（给定一条网页搜索查询，检索能回答该查询的相关段落）</div>
          </div>
          <Reveal p={qcol}>
            <div style={{padding: '14px 20px', borderRadius: 12, background: C.paper, border: `2px solid ${C.blue}`}}>
              <span style={{fontFamily: mono, fontSize: 21, color: C.blue, fontWeight: 800}}>Query:</span>
              <span style={{fontSize: 24, marginLeft: 10}}>{evidence.query_inputs.pinned_bare}</span>
            </div>
          </Reveal>
        </Panel>
      </Reveal>

      <Reveal p={gp} style={{flex: 1}}>
        <Panel tone="amber" style={{height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20}}>
          <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>
            <div style={{fontSize: 28, fontWeight: 850, color: C.amber}}>先停 3 秒猜一下：只改问题侧这一行……</div>
            <div style={row}>
              <Chip tone="amber" style={{fontSize: 22}}>① 第一名会换人吗？</Chip>
              <Reveal p={gs}><Chip tone="amber" style={{fontSize: 22}}>② #53 余弦分数是涨还是跌？</Chip></Reveal>
            </div>
          </div>
          <CountdownRing frame={frame} start={events.countdownStart} totalFrames={90} />
        </Panel>
      </Reveal>
    </Bench>
  );
}

function Shot05({frame, events}) {
  const win = move(frame, events.revealWin);
  const d54 = move(frame, events.drop54);
  const dt53 = move(frame, events.delta53);
  const dt54 = move(frame, events.delta54);
  const flip = move(frame, events.marginFlip);
  const f54 = move(frame, events.full54Jump);
  const pit = move(frame, events.pitfallQ);
  const askDoc = move(frame, events.askDocInstr);
  const pol = move(frame, events.docPollute);
  const ddr = move(frame, events.docDrop);
  const qo = move(frame, events.queryOnly);

  return (
    <Bench>
      <Reveal p={win}>
        <Panel tone="teal" style={{padding: '14px 22px'}}>
          <div style={{...row, justifyContent: 'space-between'}}>
            <h2 style={{...h2, margin: 0}}>实测揭晓：加指令后 #53 逆袭登顶</h2>
            <div style={row}>
              <Reveal p={flip}><Chip tone="amber">分差：-0.002 → +0.028</Chip></Reveal>
              <Reveal p={f54}><Chip tone="blue">全库 54 条：第 5 → 第 3</Chip></Reveal>
            </div>
          </div>
          <ScoreBar p={win} label="#53 置顶（0.777 → 0.773）" value={PIN_INST_53} tone="teal" badge={<Chip tone="teal" style={{fontSize: 17, padding: '2px 9px'}}>升第 1</Chip>} />
          <ScoreBar p={d54} label="#54 搜索+回收站（0.779 → 0.745）" value={PIN_INST_54} tone="rust" badge={<Chip tone="rust" style={{fontSize: 17, padding: '2px 9px'}}>跌第 2</Chip>} />
        </Panel>
      </Reveal>

      <div style={columns}>
        <Reveal p={dt53}><Panel tone="blue"><div style={{fontSize: 20}}>含答案 #53 微降</div><div style={{...bigNum, color: C.teal}}>-0.004</div></Panel></Reveal>
        <Reveal p={dt54}><Panel tone="rust"><div style={{fontSize: 20}}>干扰项 #54 暴跌</div><div style={{...bigNum, color: C.rust}}>-0.034</div></Panel></Reveal>
      </div>

      <Reveal p={pit} style={{flex: 1}}>
        <Panel tone="rust" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 10}}>
          <div style={{...row, justifyContent: 'space-between'}}>
            <h2 style={{...h2, margin: 0, color: C.rust}}>
              高频大坑：<Reveal p={askDoc} style={{display: 'inline'}}>资料入库时也拼指令行不行？</Reveal>
            </h2>
            <Reveal p={qo}><Chip tone="rust">指令只加查询侧 · 绝不污染资料侧</Chip></Reveal>
          </div>
          <Reveal p={pol} style={columns}>
            <ScoreBar p={pol} label="正确：仅查询侧加指令（#53）" value={PIN_INST_53} tone="teal" />
            <ScoreBar p={ddr} label="错误：文档侧也混入指令（#53 砸掉 -0.043）" value={DOC_INST_53} tone="rust" />
          </Reveal>
        </Panel>
      </Reveal>
    </Bench>
  );
}

function Shot06({frame, events}) {
  const intro = move(frame, events.noisyIntro);
  const rsp = move(frame, events.realSpoken);
  const ex = move(frame, events.noisyExample);
  const no = move(frame, events.noisyOpen);
  const sc = move(frame, events.shortCompare);
  const st = move(frame, events.shortText);
  const ed = move(frame, events.expectDrop);
  const cr = move(frame, events.counterRise);
  const s800 = move(frame, events.score800);
  const na = move(frame, events.notAbsolute);
  const mi = move(frame, events.moatIntro);
  const ai = move(frame, events.afterInstr);
  const sg = move(frame, events.shortGap);
  const ng = move(frame, events.noisyGap);
  const nn = move(frame, events.noisyNet);

  return (
    <Bench>
      <Reveal p={intro}>
        <Panel tone="blue" style={{padding: '12px 22px'}}>
          <div style={row}>
            <Chip tone="blue">真实用户口语对照</Chip>
            <Reveal p={rsp}><Chip tone="amber" style={{fontSize: 18}}>带客套废话</Chip></Reveal>
            <Reveal p={ex}><span style={{fontSize: 19}}>「你好麻烦问一下，我等会上飞机没网了，</span></Reveal>
            <Reveal p={no}><span style={{fontSize: 19}}>那个附件我没提前下载，现在还能直接打开看吗？谢谢」</span></Reveal>
          </div>
        </Panel>
      </Reveal>

      <Reveal p={sc}>
        <Panel tone="amber" style={{padding: '14px 22px'}}>
          <div style={{...row, justifyContent: 'space-between'}}>
            <h2 style={{...h2, margin: 0}}>
              <Reveal p={ed} style={{display: 'inline'}}>反常识：</Reveal>带口语废话，裸问绝对分反而涨了
            </h2>
            <Reveal p={na}><Chip tone="rust">绝不能凭单条绝对分判好坏</Chip></Reveal>
          </div>
          <div style={columns}>
            <ScoreBar p={st} label="精简原问（裸问 · #56）" value={SHORT_BARE_56} tone="blue" />
            <ScoreBar p={Math.max(cr * 0.4, s800)} label="口语废话版（裸问 · #56 反涨）" value={NOISY_BARE_56} tone="amber" />
          </div>
        </Panel>
      </Reveal>

      <Reveal p={mi} style={{flex: 1}}>
        <Panel tone="teal" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 12}}>
          <div style={{...row, justifyContent: 'space-between'}}>
            <h2 style={{...h2, margin: 0}}>真正决定稳不稳：Top-1 与 Top-2 的分差护城河</h2>
            <Reveal p={ai}><Chip tone="teal">加官方检索指令后全面拉宽</Chip></Reveal>
          </div>
          <div style={columns}>
            <Reveal p={sg}>
              <Panel tone="blue" style={{background: C.paper}}>
                <div style={{fontSize: 21}}>精简问句 Top-1/Top-2 分差</div>
                <div style={{...bigNum, color: C.teal, marginTop: 6}}>{number(SHORT_GAP_BARE, 3)} → {number(SHORT_GAP_INST, 3)}</div>
                <Chip tone="teal" style={{marginTop: 8}}>护城河净扩 +0.071</Chip>
              </Panel>
            </Reveal>
            <Reveal p={ng}>
              <Panel tone="blue" style={{background: C.paper}}>
                <div style={{fontSize: 21}}>口语废话版 Top-1/Top-2 分差</div>
                <div style={{...bigNum, color: C.teal, marginTop: 6}}>{number(NOISY_GAP_BARE, 3)} → {number(NOISY_GAP_INST, 3)}</div>
                <Reveal p={nn}><Chip tone="teal" style={{marginTop: 8}}>护城河净扩 +0.065</Chip></Reveal>
              </Panel>
            </Reveal>
          </div>
        </Panel>
      </Reveal>
    </Bench>
  );
}

function Shot07({frame, events}) {
  const ns = move(frame, events.notSilver);
  const rq = move(frame, events.recQuestion);
  const sp = move(frame, events.split5455);
  const k30 = move(frame, events.keep30);
  const tp = move(frame, events.twoParts);
  const br = move(frame, events.bareRec);
  const ir = move(frame, events.instrRec);
  const s1 = move(frame, events.still1st);
  const s2 = move(frame, events.still2nd);
  const bd = move(frame, events.boundary);
  const cp = move(frame, events.cantPatch);
  const bo = move(frame, events.backOrigin);
  const z2 = move(frame, events.zhijianCh2);
  const o53 = move(frame, events.orig53);
  const o55 = move(frame, events.orig55);
  const ac = move(frame, events.autoClear);

  return (
    <Bench>
      <div style={{...columns, flex: 1}}>
        <Reveal p={ns} x={-22}>
          <Panel tone="rust" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 10}}>
            <div style={row}>
              <Chip tone="rust">能力边界反例</Chip>
              <Reveal p={rq}><strong style={{fontSize: 22}}>{evidence.query_inputs.recovery_bare}</strong></Reveal>
            </div>
            <Reveal p={sp} style={columns}>
              <div style={{padding: 10, borderRadius: 10, background: C.paper, fontSize: 18}}><strong>#54</strong>：打开回收站点恢复</div>
              <div style={{padding: 10, borderRadius: 10, background: C.paper, fontSize: 18}}><Reveal p={k30}><strong>#55</strong>：只保留未满 30 天</Reveal></div>
            </Reveal>
            <Reveal p={tp} style={{fontSize: 18, color: C.rust}}>答案被切成了相邻两段</Reveal>
            <ScoreBar p={br} label="裸问 · #54 (Top-1) vs #55 (0.646)" value={REC_BARE_54} tone="rust" />
            <ScoreBar p={ir} label="加指令 · #54 (Top-1) vs #55 (0.665)" value={REC_INST_54} tone="amber" />
            <Reveal p={s1} style={row}>
              <Chip tone="rust">#54 仍排第 1</Chip>
              <Reveal p={s2}><Chip tone="amber">#55 关键期限依然第 2</Chip></Reveal>
            </Reveal>
            <Reveal p={bd} style={{marginTop: 'auto', fontSize: 19, color: C.rust}}>
              指令能拉宽分差，<Reveal p={cp} style={{display: 'inline', fontWeight: 800}}>但修补不了已经切散的文档</Reveal>
            </Reveal>
          </Panel>
        </Reveal>

        <Reveal p={bo} x={22}>
          <Panel tone="teal" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 12}}>
            <Chip tone="teal">回到开场问题 · 逐字核对原件</Chip>
            <Reveal p={z2}>
              <div style={{padding: 14, borderRadius: 12, background: C.paper, border: `2px solid ${C.teal}`, fontSize: 20, lineHeight: 1.5}}>
                <div style={{color: C.teal, fontWeight: 800, marginBottom: 4}}>《知笺使用说明》第二章 · #53</div>
                <span style={{background: `linear-gradient(90deg, #cbe8d5 ${o53 * 100}%, transparent 0)`}}>
                  长按一篇笔记，再点「置顶」，可以让它留在列表顶部。
                </span>
              </div>
            </Reveal>
            <Reveal p={o55} style={{marginTop: 'auto'}}>
              <div style={{padding: 14, borderRadius: 12, background: C.paper, border: `2px solid ${C.amber}`, fontSize: 20, lineHeight: 1.5}}>
                <div style={{color: C.amber, fontWeight: 800, marginBottom: 4}}>《知笺使用说明》第四章 · #55</div>
                回收站只保留删除未满 30 天的笔记。
                <span style={{background: `linear-gradient(90deg, #f6d265 ${ac * 100}%, transparent 0)`}}>
                  到期后系统会自动清除。
                </span>
              </div>
            </Reveal>
          </Panel>
        </Reveal>
      </div>
    </Bench>
  );
}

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
    <Bench style={{gap: 12}}>
      <Reveal p={tr}>
        <div style={threeCols}>
          <Reveal p={r1}>
            <Panel tone="teal" style={{minHeight: 180}}>
              <Chip tone="teal">铁律 01 · 空间锁死</Chip>
              <div style={{fontSize: 19, marginTop: 8, lineHeight: 1.45}}>
                查询端与入库端死绑同一模型、版本与维度，
                <Reveal p={ncm} style={{display: 'inline', color: C.rust, fontWeight: 800}}>拒绝跨空间混排。</Reveal>
              </div>
            </Panel>
          </Reveal>
          <Reveal p={r2}>
            <Panel tone="blue" style={{minHeight: 180}}>
              <Chip tone="blue">铁律 02 · 指令不污染</Chip>
              <div style={{fontSize: 19, marginTop: 8, lineHeight: 1.45}}>
                接新模型先查模型卡与源码；
                <Reveal p={ndp} style={{display: 'inline', color: C.rust, fontWeight: 800}}>指令只加查询侧，绝不混入资料侧。</Reveal>
              </div>
            </Panel>
          </Reveal>
          <Reveal p={r3}>
            <Panel tone="amber" style={{minHeight: 180}}>
              <Chip tone="amber">铁律 03 · 看排位与分差</Chip>
              <div style={{fontSize: 19, marginTop: 8, lineHeight: 1.45}}>
                <Reveal p={sv} style={{display: 'inline'}}>固定库内向量做单变量对照，</Reveal>
                <Reveal p={nsa} style={{display: 'inline', color: C.amber, fontWeight: 800}}>不迷信单条绝对分。</Reveal>
              </div>
            </Panel>
          </Reveal>
        </div>
      </Reveal>

      <Reveal p={ps}>
        <Panel tone="amber" style={{padding: '10px 20px'}}>
          <div style={row}>
            <Chip tone="amber">置顶评论抄作业</Chip>
            <span style={{fontSize: 21}}>Qwen3-Embedding 查询侧官方模板</span>
            <Reveal p={pgs}><span style={{fontSize: 21}}>+ PostgreSQL 精确对照 SQL</span></Reveal>
            <Reveal p={sc}><Chip tone="teal" style={{fontSize: 17}}>随时收藏</Chip></Reveal>
          </div>
        </Panel>
      </Reveal>

      <div style={{...columns, flex: 1}}>
        <Reveal p={co}>
          <Panel tone="rust" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 8}}>
            <div style={row}>
              <Chip tone="teal" style={{fontSize: 18}}>Top-1 · #54</Chip>
              <span style={{fontSize: 20}}>恢复步骤</span>
              <Reveal p={c55}><Chip tone="amber" style={{fontSize: 18}}>Top-2 · #55 未满 30 天</Chip></Reveal>
            </div>
            <Reveal p={m30} style={{borderTop: `3px dashed ${C.rust}`, paddingTop: 8, color: C.rust, fontSize: 19}}>
              ✂ 只取 Top-1 给大模型 → 直接漏掉 #55 关键期限！
            </Reveal>
          </Panel>
        </Reveal>

        <Reveal p={hmk}>
          <Panel tone="blue" style={{height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 6}}>
            <div style={{fontSize: 19, color: C.blue}}>排完序到底该取前几条？取多取少有什么代价？</div>
            <Reveal p={nl}>
              <div style={{fontSize: 30, fontWeight: 900, color: C.ink}}>下一课 · 第 23 课《Top-K 检索》</div>
            </Reveal>
          </Panel>
        </Reveal>
      </div>

      <Reveal p={dp}>
        <Panel tone="teal" style={{padding: '10px 20px'}}>
          <div style={{...row, justifyContent: 'space-between'}}>
            <div style={row}>
              <Chip tone="rust">A. 裸问直接查</Chip>
              <Chip tone="teal">B. 按模型卡加检索指令</Chip>
            </div>
            <Reveal p={ca}><span style={{fontSize: 21, fontWeight: 800, color: C.teal}}>你的知识库怎么做的？评论区聊聊踩过的坑</span></Reveal>
          </div>
        </Panel>
      </Reveal>
    </Bench>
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
