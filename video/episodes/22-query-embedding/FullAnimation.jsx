import React from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame} from 'remotion';
import LessonPaperWide from '../../lesson/LessonPaperWide';
import evidence from '../../../lessons/22-query-embedding/实验/数据库回读.json';
import story from './story.json';
import timing from './full-build/timing.json';
import motionEvents from './full-build/animation-events.json';
import {Bench, C, Chip, CountdownRing, Panel, Reveal, ScoreBar, VectorStrip, mono, move, number} from './MotionWidgets';

const byId = Object.fromEntries(evidence.queries.map(q => [q.id, q]));
const docById = Object.fromEntries(evidence.documents.map(d => [d.embedding_id, d]));
const scoreOf = (queryId, embId) => byId[queryId].ranking.find(r => r.embedding_id === embId).cosine_similarity;

const PIN_BARE_54 = scoreOf('pinned', 54);
const PIN_BARE_53 = scoreOf('pinned', 53);
const PIN_INST_53 = scoreOf('pinned_instructed', 53);
const PIN_INST_54 = scoreOf('pinned_instructed', 54);

const REC_BARE_54 = scoreOf('recovery', 54);
const REC_BARE_55 = scoreOf('recovery', 55);
const REC_INST_54 = scoreOf('recovery_instructed', 54);
const REC_INST_55 = scoreOf('recovery_instructed', 55);

const ATT_BARE_56 = scoreOf('attachment', 56);
const ATT_INST_56 = scoreOf('attachment_instructed', 56);

const columns = {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18};
const threeCols = {display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16};
const row = {display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap'};
const h2 = {fontSize: 30, fontWeight: 850, margin: '0 0 10px', lineHeight: 1.25};
const bigNum = {fontFamily: mono, fontSize: 44, fontWeight: 850, lineHeight: 1.1};

function Shot01({frame, events}) {
  const locked = move(frame, events.docsLocked);
  const instr = move(frame, events.insertInstr, 34);
  const changed = move(frame, events.rankChanged, 30);
  const counter = move(frame, events.counterIntuitive, 30);
  const drop = move(frame, events.scoreDrop, 36);
  const rise = move(frame, events.rankRise, 34);

  const s53 = PIN_BARE_53 + (PIN_INST_53 - PIN_BARE_53) * drop;
  const s54 = PIN_BARE_54 + (PIN_INST_54 - PIN_BARE_54) * changed;

  return (
    <Bench>
      <Reveal p={locked} style={row}>
        <Panel tone="teal" style={{flex: 1, padding: '14px 22px'}}>
          <div style={row}>
            <Chip tone="teal">资料 0 改动</Chip>
            <Chip tone="teal">向量索引 0 重算</Chip>
            <span style={{fontSize: 23}}>只改查询侧一句话，真实知识库排第一的资料直接换人</span>
          </div>
        </Panel>
      </Reveal>

      <div style={{...columns, flex: 1}}>
        <Reveal p={instr} x={-28}>
          <Panel tone="blue" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 14}}>
            <h2 style={h2}>问题前置指令插槽</h2>
            <div style={{padding: '14px 16px', borderRadius: 12, background: C.paper, border: `2px dashed ${C.teal}`}}>
              <div style={{fontFamily: mono, fontSize: 19, color: C.teal, fontWeight: 800}}>+ Instruct:</div>
              <div style={{fontFamily: mono, fontSize: 18, color: C.ink, marginTop: 6, lineHeight: 1.45}}>
                {evidence.instruction}
              </div>
            </div>
            <div style={{padding: '14px 16px', borderRadius: 12, background: C.paper, border: `1.5px solid ${C.line}`}}>
              <div style={{fontFamily: mono, fontSize: 19, color: C.blue, fontWeight: 800}}>Query:</div>
              <div style={{fontSize: 24, marginTop: 4}}>{byId.pinned.question}</div>
            </div>
            <Reveal p={counter} style={{marginTop: 'auto'}}>
              <Panel tone="amber" style={{padding: '12px 16px'}}>
                <div style={{fontSize: 22, color: C.amber}}>反直觉现象：真正含答案的 #53 分数微跌，却反超登顶</div>
              </Panel>
            </Reveal>
          </Panel>
        </Reveal>

        <Reveal p={changed} x={28}>
          <Panel tone="rust" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 14}}>
            <div style={{...row, justifyContent: 'space-between'}}>
              <h2 style={{...h2, margin: 0}}>真实库 Top-2 实时排位</h2>
              <Reveal p={rise}><Chip tone="teal">Top-1 已翻转</Chip></Reveal>
            </div>

            <div style={{position: 'relative', height: 220, marginTop: 6}}>
              <div style={{
                position: 'absolute', left: 0, right: 0,
                top: 112 * (1 - rise),
                padding: '14px 18px', borderRadius: 14,
                background: C.tealTint, border: `2.5px solid ${C.teal}`,
              }}>
                <div style={{...row, justifyContent: 'space-between'}}>
                  <div style={row}>
                    <Chip tone="teal">{rise > 0.5 ? '第 1 名' : '第 2 名'}</Chip>
                    <strong>#53 长按置顶（含答案）</strong>
                  </div>
                  <span style={{...bigNum, fontSize: 34, color: C.teal}}>{number(s53, 3)}</span>
                </div>
                <Reveal p={drop} style={{marginTop: 6, fontSize: 20, color: C.amber}}>
                  分数变化：{number(PIN_BARE_53, 3)} → {number(PIN_INST_53, 3)}（-0.004）
                </Reveal>
              </div>

              <div style={{
                position: 'absolute', left: 0, right: 0,
                top: 112 * rise,
                padding: '14px 18px', borderRadius: 14,
                background: C.paper, border: `2px solid ${C.rust}80`,
              }}>
                <div style={{...row, justifyContent: 'space-between'}}>
                  <div style={row}>
                    <Chip tone="rust">{rise > 0.5 ? '第 2 名' : '第 1 名'}</Chip>
                    <strong>#54 文件夹搜索 + 回收站</strong>
                  </div>
                  <span style={{...bigNum, fontSize: 34, color: C.rust}}>{number(s54, 3)}</span>
                </div>
                <div style={{marginTop: 6, fontSize: 20, color: C.rust}}>
                  裸问 {number(PIN_BARE_54, 3)} → 加指令 {number(PIN_INST_54, 3)}（-0.034）
                </div>
              </div>
            </div>
          </Panel>
        </Reveal>
      </div>
    </Bench>
  );
}

function Shot02({frame, events}) {
  const greet = move(frame, events.greet, 24);
  const en = move(frame, events.titleEn, 28);
  const zh = move(frame, events.titleZh, 28);
  const week4 = ['22 Query Embedding', '23 Top-K 检索', '24 BM25', '25 Dense vs Sparse', '26 Hybrid + RRF', '27 Rerank', '28 Query Rewrite'];

  return (
    <Bench style={{justifyContent: 'space-between'}}>
      <Reveal p={greet} style={row}>
        <Chip tone="teal">知识库实战学习 · 第 22 课</Chip>
        <Chip tone="blue">主讲：吗喽小李</Chip>
        <Chip tone="amber">第 4 周 · RAG 检索优化</Chip>
      </Reveal>

      <Panel tone="teal" style={{padding: '44px 48px', display: 'flex', flexDirection: 'column', gap: 18}}>
        <Reveal p={en} y={24}>
          <div style={{fontFamily: mono, fontSize: 72, fontWeight: 900, color: C.teal, letterSpacing: '-0.02em'}}>
            Query Embedding
          </div>
        </Reveal>
        <Reveal p={zh} y={18} style={row}>
          <span style={{fontSize: 42, fontWeight: 850, color: C.ink}}>中文名：查询嵌入</span>
          <Chip tone="amber" style={{fontSize: 24}}>用户问题如何进入同一张语义地图</Chip>
        </Reveal>
        <VectorStrip p={en} count={24} tone="teal" offset={2} />
      </Panel>

      <Reveal p={zh}>
        <Panel tone="blue" style={{padding: '16px 22px'}}>
          <div style={{display: 'flex', gap: 10, flexWrap: 'wrap'}}>
            {week4.map((item, idx) => (
              <Chip key={item} tone={idx === 0 ? 'teal' : 'blue'} style={{
                fontSize: 19,
                background: idx === 0 ? C.teal : C.paper,
                color: idx === 0 ? C.paper : C.blue,
              }}>
                {item}
              </Chip>
            ))}
          </div>
        </Panel>
      </Reveal>
    </Bench>
  );
}

function Shot03({frame, events}) {
  const encode = move(frame, events.encodeQuery, 30);
  const dist = move(frame, events.calcDist, 32);
  const map = move(frame, events.sameMap, 28);
  const spaces = move(frame, events.twoSpaces, 32);
  const code = move(frame, events.weknoraCode, 28);
  const readModel = move(frame, events.readBoundModel, 26);
  const dim = move(frame, events.checkDim, 26);
  const multi = move(frame, events.multiKbCheck, 28);
  const prevent = move(frame, events.preventMix, 28);

  return (
    <Bench>
      <div style={{...columns, flex: 1}}>
        <Reveal p={encode} x={-24}>
          <Panel tone="teal" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 16}}>
            <h2 style={h2}>什么是查询嵌入（Query Embedding）？</h2>
            <div style={{padding: '14px 18px', borderRadius: 12, background: C.paper, border: `1.5px solid ${C.teal}60`}}>
              <div style={{fontSize: 22, color: C.teal}}>用户问题 → 编码器 → 有序 1024 维数字向量</div>
              <div style={{marginTop: 10}}><VectorStrip p={encode} count={18} tone="teal" offset={1} /></div>
            </div>
            <Reveal p={dist}>
              <Panel tone="blue" style={{padding: '16px 20px'}}>
                <div style={{...row, justifyContent: 'space-between'}}>
                  <span>语义坐标地图 · 算距离排候选</span>
                  <Reveal p={map}><Chip tone="teal">同一张语义地图</Chip></Reveal>
                </div>
                <svg width="100%" height="190" viewBox="0 0 680 190" style={{marginTop: 10}}>
                  <rect x="4" y="4" width="672" height="182" rx="12" fill={C.paper} stroke={C.blue} strokeWidth="2" />
                  <line x1="160" y1="95" x2="420" y2="54" stroke={C.teal} strokeWidth="3" strokeDasharray="8 6" opacity={dist} />
                  <line x1="160" y1="95" x2="500" y2="110" stroke={C.blue} strokeWidth="2.5" strokeDasharray="8 6" opacity={dist} />
                  <line x1="160" y1="95" x2="585" y2="150" stroke={C.line} strokeWidth="2" strokeDasharray="6 6" opacity={dist} />
                  <circle cx="160" cy="95" r="16" fill={C.amber} />
                  <text x="160" y="138" textAnchor="middle" fontSize="20" fontWeight="800" fill={C.amber}>Query 向量</text>
                  <circle cx="420" cy="54" r="13" fill={C.teal} />
                  <text x="420" y="34" textAnchor="middle" fontSize="19" fontWeight="750" fill={C.teal}>#53 最近</text>
                  <circle cx="500" cy="110" r="12" fill={C.blue} />
                  <text x="500" y="142" textAnchor="middle" fontSize="19" fill={C.blue}>#54 候选</text>
                  <circle cx="585" cy="150" r="10" fill="#7c8b84" />
                  <text x="585" y="176" textAnchor="middle" fontSize="18" fill="#5e6e67">#56 较远</text>
                </svg>
              </Panel>
            </Reveal>
          </Panel>
        </Reveal>

        <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
          <Reveal p={spaces} x={24}>
            <Panel tone="rust">
              <div style={{...row, justifyContent: 'space-between'}}>
                <h2 style={{...h2, margin: 0, color: C.rust}}>同为 1024 维 ≠ 同一向量空间</h2>
                <Chip tone="rust">禁止跨空间混排</Chip>
              </div>
              <div style={{...columns, marginTop: 12}}>
                <div style={{padding: 12, borderRadius: 10, background: C.paper, border: `1.5px solid ${C.blue}70`}}>
                  <div style={{fontFamily: mono, fontSize: 19, color: C.blue}}>Model A · 1024d</div>
                  <div style={{fontSize: 19, marginTop: 4}}>坐标系 A（入库向量）</div>
                </div>
                <div style={{padding: 12, borderRadius: 10, background: C.paper, border: `1.5px solid ${C.rust}70`}}>
                  <div style={{fontFamily: mono, fontSize: 19, color: C.rust}}>Model B · 1024d</div>
                  <div style={{fontSize: 19, marginTop: 4}}>坐标系 B（不可直接比距离）</div>
                </div>
              </div>
            </Panel>
          </Reveal>

          <Reveal p={code} x={24} style={{flex: 1}}>
            <Panel tone="blue" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 12}}>
              <h2 style={h2}>本机 WeKnora 源码校验闸门</h2>
              <div style={{fontFamily: mono, fontSize: 20, padding: '12px 16px', borderRadius: 10, background: C.paper, border: `1.5px solid ${C.blue}60`}}>
                GetQueryEmbedding(ctx, kbID, query)
              </div>
              <Reveal p={readModel} style={row}>
                <Chip tone="teal">1. 读取 KB 绑定模型</Chip>
                <Reveal p={dim}><Chip tone="teal">2. 校验输出维度 = 1024</Chip></Reveal>
              </Reveal>
              <Reveal p={multi} style={{marginTop: 6}}>
                <div style={{fontSize: 22, marginBottom: 8}}>多库联合检索三项核对：</div>
                <div style={row}>
                  <Chip tone="blue">模型名一致</Chip>
                  <Chip tone="blue">服务地址一致</Chip>
                  <Chip tone="blue">维度一致</Chip>
                  <Reveal p={prevent}><Chip tone="amber">拦截跨空间混排</Chip></Reveal>
                </div>
              </Reveal>
            </Panel>
          </Reveal>
        </div>
      </div>
    </Bench>
  );
}

function Shot04({frame, events}) {
  const asym = move(frame, events.asymIntro, 26);
  const shortVs = move(frame, events.shortVsDoc, 30);
  const flag = move(frame, events.flagMark, 28);
  const remote = move(frame, events.remoteSplit, 28);
  const ollama = move(frame, events.ollamaDirect, 30);
  const noAuto = move(frame, events.noAutoPrefix, 28);
  const localQwen = move(frame, events.localQwen, 28);
  const bare = move(frame, events.bareQuery, 30);

  return (
    <Bench>
      <Reveal p={asym}>
        <Panel tone="amber" style={{padding: '16px 24px'}}>
          <div style={{...row, justifyContent: 'space-between'}}>
            <h2 style={{...h2, margin: 0}}>问答不对称：查询和资料长得不一样</h2>
            <Reveal p={shortVs} style={row}>
              <Chip tone="blue">问题：短 + 找答案意图</Chip>
              <span style={{fontSize: 24}}>≠</span>
              <Chip tone="teal">资料：陈述段落</Chip>
            </Reveal>
          </div>
        </Panel>
      </Reveal>

      <Reveal p={flag} style={row}>
        <Panel tone="blue" style={{flex: 1, padding: '14px 22px'}}>
          <div style={row}>
            <Chip tone="teal">WeKnora 上下文标记</Chip>
            <span style={{fontFamily: mono, fontSize: 23, color: C.blue}}>ctx = WithIsEmbedQuery(ctx, true)</span>
          </div>
        </Panel>
      </Reveal>

      <div style={{...columns, flex: 1}}>
        <Reveal p={remote} x={-26}>
          <Panel tone="teal" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 14}}>
            <div style={{...row, justifyContent: 'space-between'}}>
              <h2 style={{...h2, margin: 0}}>远程协议接口通道</h2>
              <Chip tone="teal">读取标记</Chip>
            </div>
            <div style={{padding: 16, borderRadius: 12, background: C.paper, border: `2px solid ${C.teal}70`}}>
              <div style={{fontSize: 23, fontWeight: 750, color: C.teal}}>区分 Query / Document 角色</div>
              <div style={{fontSize: 20, marginTop: 8}}>服务端或协议字段显式区分「查询」与「文档」编码模式</div>
            </div>
          </Panel>
        </Reveal>

        <Reveal p={ollama} x={26}>
          <Panel tone="rust" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 12}}>
            <div style={{...row, justifyContent: 'space-between'}}>
              <h2 style={{...h2, margin: 0, color: C.rust}}>本机 OllamaEmbedder 通道</h2>
              <Chip tone="rust">直通裸发</Chip>
            </div>
            <div style={{padding: 14, borderRadius: 12, background: C.paper, border: `2px solid ${C.rust}70`, fontFamily: mono, fontSize: 20}}>
              POST /api/embed  {"{"} prompt: 原文直接发送 {"}"}
            </div>
            <Reveal p={noAuto}>
              <Chip tone="amber">不会按 IsEmbedQuery 自动拼接指令</Chip>
            </Reveal>
            <Reveal p={localQwen} style={{marginTop: 'auto'}}>
              <Panel tone="amber" style={{padding: '12px 16px'}}>
                <div style={{fontSize: 21}}>本机 Ollama 跑 <strong>Qwen3-Embedding</strong></div>
                <Reveal p={bare} style={{marginTop: 6, fontSize: 22, color: C.rust, fontWeight: 800}}>
                  不手动处理问题侧格式 → 发出去的就是裸问句
                </Reveal>
              </Panel>
            </Reveal>
          </Panel>
        </Reveal>
      </div>
    </Bench>
  );
}

function Shot05({frame, events}) {
  const pg = move(frame, events.pgSetup, 26);
  const ro = move(frame, events.readOnlyCtrl, 26);
  const six = move(frame, events.sixChunks, 32);
  const half = move(frame, events.halfvec, 26);
  const fix = move(frame, events.fixSix, 28);
  const exact = move(frame, events.pgExact, 28);
  const sort = move(frame, events.cosineSort, 28);
  const off = move(frame, events.isolateOff, 28);
  const only = move(frame, events.onlyObserve, 28);

  const chunks = [
    ['#51', '知笺使用说明 · Ch1 创建笔记'],
    ['#52', '知笺使用说明 · Ch2 整理移动'],
    ['#53', '知笺使用说明 · 置顶 + Ch3 搜索'],
    ['#54', '知笺使用说明 · 文件夹搜索 + Ch4 恢复'],
    ['#55', '知笺使用说明 · 回收站未满 30 天'],
    ['#56', '离线附件说明 · 断网前已下载条件'],
  ];

  return (
    <Bench>
      <Reveal p={pg} style={row}>
        <Panel tone="blue" style={{flex: 1, padding: '14px 22px'}}>
          <div style={row}>
            <Chip tone="blue">PostgreSQL 17.11</Chip>
            <Chip tone="teal">pgvector {evidence.pgvector_version}</Chip>
            <Reveal p={ro}><Chip tone="amber">6 条真实 WeKnora 向量 · 只读对照</Chip></Reveal>
          </div>
        </Panel>
      </Reveal>

      <div style={{...columns, flex: 1}}>
        <Reveal p={six} x={-22}>
          <Panel tone="teal" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 8}}>
            <div style={{...row, justifyContent: 'space-between'}}>
              <h2 style={{...h2, margin: 0}}>库内已存 6 条向量（锁定不变）</h2>
              <Reveal p={half}><Chip tone="teal">halfvec(1024)</Chip></Reveal>
            </div>
            {chunks.map(([id, text], idx) => (
              <div key={id} style={{
                display: 'flex', alignItems: 'center', gap: 10, padding: '7px 12px',
                borderRadius: 10, background: C.paper, border: `1.5px solid ${idx === 5 ? C.blue : C.teal}55`,
                fontSize: 20,
              }}>
                <Chip tone={idx === 5 ? 'blue' : 'teal'} style={{fontSize: 18, padding: '3px 9px'}}>{id}</Chip>
                <span>{text}</span>
              </div>
            ))}
          </Panel>
        </Reveal>

        <div style={{display: 'flex', flexDirection: 'column', gap: 14}}>
          <Reveal p={fix} x={22}>
            <Panel tone="blue">
              <h2 style={h2}>唯一变量：查询侧编码</h2>
              <div style={row}>
                <Chip tone="blue">Ollama {evidence.model.tag}</Chip>
                <Chip tone="teal">1024 维</Chip>
              </div>
              <Reveal p={exact} style={{marginTop: 12, fontSize: 22}}>
                PostgreSQL 统一按 1024 维向量计算
                <Reveal p={sort} style={{marginTop: 8}}>
                  <Chip tone="teal">余弦距离 · 精确排序（无近似误差）</Chip>
                </Reveal>
              </Reveal>
            </Panel>
          </Reveal>

          <Reveal p={off} x={22} style={{flex: 1}}>
            <Panel tone="amber" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 12}}>
              <h2 style={{...h2, margin: 0}}>严格隔离其它环节</h2>
              <div style={row}>
                <Chip tone="rust">OFF 端到端接口</Chip>
                <Chip tone="rust">OFF 关键词融合</Chip>
                <Chip tone="rust">OFF 大模型生成</Chip>
              </div>
              <Reveal p={only} style={{marginTop: 'auto'}}>
                <Chip tone="teal" style={{fontSize: 23}}>ON 只观察 Query Embedding 这一步</Chip>
              </Reveal>
            </Panel>
          </Reveal>
        </div>
      </div>
    </Bench>
  );
}

function Shot06({frame, events}) {
  const q = move(frame, events.mainQuestion, 26);
  const c53 = move(frame, events.chunk53, 28);
  const stayTop = move(frame, events.stayTop, 26);
  const s3 = move(frame, events.sec3Search, 26);
  const c54 = move(frame, events.chunk54, 28);
  const bare = move(frame, events.bareRun, 34);
  const sec = move(frame, events.chunk53Second, 32);
  const irony = move(frame, events.ironyCallout, 28);

  return (
    <Bench>
      <Reveal p={q}>
        <Panel tone="blue" style={{padding: '14px 24px'}}>
          <div style={row}>
            <Chip tone="blue">主例问句</Chip>
            <span style={{fontSize: 28, fontWeight: 850}}>{byId.pinned.question}</span>
          </div>
        </Panel>
      </Reveal>

      <div style={columns}>
        <Reveal p={c53} x={-22}>
          <Panel tone="teal" style={{minHeight: 205}}>
            <div style={{...row, justifyContent: 'space-between'}}>
              <Chip tone="teal">#53 切片（含真正答案）</Chip>
              <Chip tone="teal">答案所在</Chip>
            </div>
            <div style={{marginTop: 12, fontSize: 21, lineHeight: 1.5}}>
              <span style={{background: `linear-gradient(90deg, #cbe8d5 ${stayTop * 100}%, transparent 0)`, padding: '2px 6px', borderRadius: 6}}>
                长按一篇笔记，再点「置顶」，可以让它留在列表顶部。
              </span>
              <Reveal p={s3} style={{marginTop: 8, color: '#53655e'}}>
                后半段连着：第三章 搜索笔记……
              </Reveal>
            </div>
          </Panel>
        </Reveal>

        <Reveal p={c54} x={22}>
          <Panel tone="rust" style={{minHeight: 205}}>
            <div style={{...row, justifyContent: 'space-between'}}>
              <Chip tone="rust">#54 切片（干扰项）</Chip>
              <Chip tone="rust">不含置顶</Chip>
            </div>
            <div style={{marginTop: 12, fontSize: 21, lineHeight: 1.5}}>
              如果结果太多，可以先进入文件夹，再点搜索。
              <div style={{marginTop: 8, color: C.rust}}>第四章 找回误删的笔记：打开回收站，点「恢复」。</div>
            </div>
          </Panel>
        </Reveal>
      </div>

      <Reveal p={bare} style={{flex: 1}}>
        <Panel tone="amber" style={{height: '100%'}}>
          <div style={{...row, justifyContent: 'space-between'}}>
            <h2 style={{...h2, margin: 0}}>裸问句直接查库结果</h2>
            <Reveal p={irony}><Chip tone="rust">问「不用搜索」，第一名却在讲搜索和回收站</Chip></Reveal>
          </div>
          <ScoreBar
            p={bare}
            label="#54 文件夹搜索 + 回收站"
            value={PIN_BARE_54}
            tone="rust"
            badge={<Chip tone="rust" style={{fontSize: 18, padding: '3px 10px'}}>第 1 名</Chip>}
          />
          <ScoreBar
            p={sec}
            label="#53 长按置顶（落后 0.002）"
            value={PIN_BARE_53}
            tone="teal"
            badge={<Chip tone="teal" style={{fontSize: 18, padding: '3px 10px'}}>第 2 名</Chip>}
          />
        </Panel>
      </Reveal>
    </Bench>
  );
}

function Shot07({frame, events}) {
  const frozen = move(frame, events.keepFrozen, 26);
  const prep = move(frame, events.prependInstr, 28);
  const retr = move(frame, events.retrieveRelevant, 26);
  const qcol = move(frame, events.queryColon, 28);
  const guess = move(frame, events.guessTwo, 28);

  return (
    <Bench>
      <Reveal p={frozen} style={row}>
        <Panel tone="teal" style={{flex: 1, padding: '14px 22px'}}>
          <div style={row}>
            <Chip tone="teal">资料与索引不动</Chip>
            <Chip tone="blue">Qwen3-Embedding 模型卡官方建议</Chip>
            <span>只改问题侧前缀这一行</span>
          </div>
        </Panel>
      </Reveal>

      <Reveal p={prep}>
        <Panel tone="blue" style={{padding: '22px 28px', display: 'flex', flexDirection: 'column', gap: 14}}>
          <div style={{fontSize: 22, color: C.blue, fontWeight: 800}}>问题侧拼装模板（单变量改动）</div>
          <div style={{padding: '16px 20px', borderRadius: 12, background: C.paper, border: `2px solid ${C.teal}`}}>
            <div style={{fontFamily: mono, fontSize: 21, color: C.teal, fontWeight: 800}}>
              Instruct: Given a web search query,
              <Reveal p={retr} style={{display: 'inline'}}> retrieve relevant passages that answer the query</Reveal>
            </div>
            <div style={{fontSize: 20, color: '#456058', marginTop: 6}}>
              （给定一条网页搜索查询，检索能回答该查询的相关段落）
            </div>
          </div>
          <Reveal p={qcol}>
            <div style={{padding: '14px 20px', borderRadius: 12, background: C.paper, border: `2px solid ${C.blue}`}}>
              <span style={{fontFamily: mono, fontSize: 22, color: C.blue, fontWeight: 800}}>Query:</span>
              <span style={{fontSize: 24, marginLeft: 10}}>{byId.pinned.question}</span>
            </div>
          </Reveal>
        </Panel>
      </Reveal>

      <Reveal p={guess} style={{flex: 1}}>
        <Panel tone="amber" style={{height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24}}>
          <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>
            <div style={{fontSize: 28, fontWeight: 850, color: C.amber}}>先猜一下：只改这一行……</div>
            <div style={row}>
              <Chip tone="amber" style={{fontSize: 23}}>① 第一名会换吗？</Chip>
              <Chip tone="amber" style={{fontSize: 23}}>② #53 分数是涨还是跌？</Chip>
            </div>
          </div>
          <CountdownRing frame={frame} start={events.countdownStart} totalFrames={90} />
        </Panel>
      </Reveal>
    </Bench>
  );
}

function Shot08({frame, events}) {
  const win = move(frame, events.revealWin, 32);
  const d54 = move(frame, events.drop54, 30);
  const delta = move(frame, events.dropDelta, 28);
  const dist54 = move(frame, events.dist54Drop, 28);
  const flip = move(frame, events.marginFlip, 32);
  const notAcc = move(frame, events.notAccuracy, 26);
  const look = move(frame, events.lookRankGap, 26);
  const notSingle = move(frame, events.notSingleScore, 26);
  const thresh = move(frame, events.thresholdCalib, 28);

  return (
    <Bench>
      <Reveal p={win}>
        <Panel tone="teal" style={{padding: '18px 24px'}}>
          <div style={{...row, justifyContent: 'space-between'}}>
            <h2 style={{...h2, margin: 0}}>实测揭晓：加指令后排位翻转</h2>
            <Reveal p={flip}><Chip tone="amber">分差：-0.002 → +0.028</Chip></Reveal>
          </div>
          <ScoreBar
            p={win}
            label="#53 长按置顶（0.777 → 0.773）"
            value={PIN_INST_53}
            tone="teal"
            badge={<Chip tone="teal" style={{fontSize: 18, padding: '3px 10px'}}>升至第 1</Chip>}
          />
          <ScoreBar
            p={d54}
            label="#54 搜索+回收站（0.779 → 0.745）"
            value={PIN_INST_54}
            tone="rust"
            badge={<Chip tone="rust" style={{fontSize: 18, padding: '3px 10px'}}>跌至第 2</Chip>}
          />
        </Panel>
      </Reveal>

      <div style={columns}>
        <Reveal p={delta} x={-20}>
          <Panel tone="blue">
            <div style={{fontSize: 22}}>含答案 #53 微降</div>
            <div style={{...bigNum, color: C.teal, marginTop: 6}}>-0.004</div>
            <div style={{fontFamily: mono, fontSize: 20, marginTop: 4}}>0.777 → 0.773</div>
          </Panel>
        </Reveal>
        <Reveal p={dist54} x={20}>
          <Panel tone="rust">
            <div style={{fontSize: 22}}>干扰项 #54 骤降</div>
            <div style={{...bigNum, color: C.rust, marginTop: 6}}>-0.034</div>
            <div style={{fontFamily: mono, fontSize: 20, marginTop: 4}}>0.779 → 0.745（拉开 0.028 领先）</div>
          </Panel>
        </Reveal>
      </div>

      <div style={{...columns, flex: 1}}>
        <Reveal p={notAcc}>
          <Panel tone="amber" style={{height: '100%'}}>
            <div style={{fontSize: 25, fontWeight: 850, color: C.amber}}>余弦分数 ≠ 正确率</div>
            <Reveal p={look} style={{marginTop: 8, fontSize: 21}}>验收看目标排位与相对分差</Reveal>
            <Reveal p={notSingle} style={{marginTop: 6, fontSize: 20, color: C.rust}}>不能凭单条绝对分数涨跌判好坏</Reveal>
          </Panel>
        </Reveal>
        <Reveal p={thresh}>
          <Panel tone="blue" style={{height: '100%'}}>
            <div style={{fontSize: 25, fontWeight: 850, color: C.blue}}>线上分数阈值怎么定？</div>
            <div style={{marginTop: 8, fontSize: 21}}>是否设阈值、阈值定多少，必须用真实业务样本单独校准</div>
          </Panel>
        </Reveal>
      </div>
    </Bench>
  );
}

function Shot09({frame, events}) {
  const notSilver = move(frame, events.notSilver, 26);
  const split = move(frame, events.split5455, 26);
  const keep30 = move(frame, events.keep30Days, 26);
  const adj = move(frame, events.adjacentSplit, 24);
  const bare5455 = move(frame, events.bare5455, 28);
  const instr5455 = move(frame, events.instr5455, 28);
  const still = move(frame, events.stillSecond, 26);
  const retest = move(frame, events.retest56, 26);
  const same56 = move(frame, events.sameChunk56, 26);
  const scores56 = move(frame, events.scores56, 28);
  const boundary = move(frame, events.boundaryWrap, 26);
  const align = move(frame, events.alignIntent, 26);
  const cannot = move(frame, events.cannotFix, 28);

  return (
    <Bench>
      <div style={{...columns, flex: 1}}>
        <Reveal p={notSilver} x={-22}>
          <Panel tone="rust" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 10}}>
            <div style={{...row, justifyContent: 'space-between'}}>
              <Chip tone="rust">反例 · 切散文档</Chip>
              <span style={{fontSize: 22, fontWeight: 800}}>{byId.recovery.question}</span>
            </div>
            <Reveal p={split} style={columns}>
              <div style={{padding: 10, borderRadius: 10, background: C.paper, border: `1.5px solid ${C.rust}60`, fontSize: 19}}>
                <strong>#54</strong>：打开回收站，点「恢复」
              </div>
              <div style={{padding: 10, borderRadius: 10, background: C.paper, border: `1.5px solid ${C.amber}80`, fontSize: 19}}>
                <Reveal p={keep30}><strong>#55</strong>：只保留删除未满 30 天</Reveal>
              </div>
            </Reveal>
            <Reveal p={adj} style={{fontSize: 19, color: C.rust}}>相邻两段被切开，答案拆散在 #54 与 #55</Reveal>

            <Reveal p={bare5455}>
              <ScoreBar p={bare5455} label="裸问 · #54 (Top-1) vs #55 (0.646)" value={REC_BARE_54} tone="rust" />
            </Reveal>
            <Reveal p={instr5455}>
              <ScoreBar p={instr5455} label="加指令 · #54 (Top-1) vs #55 (0.665)" value={REC_INST_54} tone="amber" />
            </Reveal>
            <Reveal p={still} style={{marginTop: 'auto'}}>
              <Chip tone="rust">加指令后 #54 仍第 1，含期限的 #55 依然第 2</Chip>
            </Reveal>
          </Panel>
        </Reveal>

        <Reveal p={retest} x={22}>
          <Panel tone="teal" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 12}}>
            <div style={{...row, justifyContent: 'space-between'}}>
              <Chip tone="teal">复测 · 完整单段</Chip>
              <span style={{fontSize: 20, fontWeight: 800}}>附件没提前下载，飞机上能开吗？</span>
            </div>
            <Reveal p={same56}>
              <div style={{padding: 14, borderRadius: 12, background: C.paper, border: `2px solid ${C.teal}70`, fontSize: 20, lineHeight: 1.45}}>
                <strong>#56 离线附件说明</strong>：离线说明与「断网前已下载」适用条件完整保存在同一条切片里
              </div>
            </Reveal>
            <Reveal p={scores56}>
              <ScoreBar p={scores56} label="裸问 · #56 排第 1" value={ATT_BARE_56} tone="blue" />
              <ScoreBar p={scores56} label="加指令 · #56 排第 1" value={ATT_INST_56} tone="teal" />
            </Reveal>
            <Reveal p={scores56} style={{marginTop: 'auto'}}>
              <Chip tone="teal">两组均稳居 Top-1（0.711 → 0.721）</Chip>
            </Reveal>
          </Panel>
        </Reveal>
      </div>

      <Reveal p={boundary}>
        <Panel tone="blue" style={{padding: '14px 22px'}}>
          <div style={{...row, justifyContent: 'space-between'}}>
            <Reveal p={align}><Chip tone="teal">能做：对齐问答意图、拉开相近候选分差</Chip></Reveal>
            <Reveal p={cannot}><Chip tone="rust">不能做：改不了切散文档 · 代替不了多段召回</Chip></Reveal>
          </div>
        </Panel>
      </Reveal>
    </Bench>
  );
}

function Shot10({frame, events}) {
  const back = move(frame, events.backOrigin, 24);
  const o53 = move(frame, events.orig53, 28);
  const longPress = move(frame, events.longPressPin, 26);
  const pin = move(frame, events.pinTop, 28);
  const o55 = move(frame, events.orig55, 28);
  const clear = move(frame, events.autoClear, 28);

  return (
    <Bench>
      <Reveal p={back}>
        <Panel tone="teal" style={{padding: '14px 24px'}}>
          <div style={row}>
            <Chip tone="teal">回到开场问题 · 逐字核对原件</Chip>
            <span>结论必须回到原始文档条款验证</span>
          </div>
        </Panel>
      </Reveal>

      <div style={{...columns, flex: 1}}>
        <Reveal p={o53} x={-24}>
          <Panel tone="teal" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 14}}>
            <div style={row}>
              <Chip tone="teal">主例原件 · #53</Chip>
              <span style={{fontFamily: mono, fontSize: 19}}>{docById[53].title} · 第二章</span>
            </div>
            <div style={{fontSize: 22, color: '#456058'}}>问：怎样不用搜索就直接找到重要笔记？</div>
            <div style={{padding: 20, borderRadius: 14, background: C.paper, border: `2px solid ${C.teal}`, fontSize: 24, lineHeight: 1.6}}>
              从首页打开文件夹，可以查看里面的笔记。
              <span style={{background: `linear-gradient(90deg, #d8efe0 ${longPress * 100}%, transparent 0)`}}>
                长按一篇笔记，
              </span>
              <span style={{background: `linear-gradient(90deg, #cbe8d5 ${pin * 100}%, transparent 0)`}}>
                再点「置顶」，可以让它留在列表顶部。
              </span>
            </div>
            <Reveal p={pin} style={{marginTop: 'auto'}}><Chip tone="teal">核对结论：长按笔记 → 点「置顶」</Chip></Reveal>
          </Panel>
        </Reveal>

        <Reveal p={o55} x={24}>
          <Panel tone="amber" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 14}}>
            <div style={row}>
              <Chip tone="amber">反例原件 · #55</Chip>
              <span style={{fontFamily: mono, fontSize: 19}}>{docById[55].title} · 第四章</span>
            </div>
            <div style={{fontSize: 22, color: '#5c4b23'}}>问：笔记误删几天还能恢复？</div>
            <div style={{padding: 20, borderRadius: 14, background: C.paper, border: `2px solid ${C.amber}`, fontSize: 24, lineHeight: 1.6}}>
              回收站只保留删除未满 30 天的笔记。
              <span style={{background: `linear-gradient(90deg, #f6d265 ${clear * 100}%, transparent 0)`}}>
                到期后系统会自动清除。
              </span>
            </div>
            <Reveal p={clear} style={{marginTop: 'auto'}}><Chip tone="amber">核对结论：未满 30 天可恢复，到期自动清除</Chip></Reveal>
          </Panel>
        </Reveal>
      </div>
    </Bench>
  );
}

function Shot11({frame, events}) {
  const intro = move(frame, events.threeIntro, 24);
  const r1 = move(frame, events.rule1Bind, 28);
  const r2 = move(frame, events.rule2Card, 28);
  const r2c = move(frame, events.rule2DocClean, 28);
  const r3 = move(frame, events.rule3Eval, 28);
  const sv = move(frame, events.singleVarTest, 26);
  const r3m = move(frame, events.rule3Metric, 28);

  return (
    <Bench>
      <Reveal p={intro}>
        <Panel tone="blue" style={{padding: '14px 24px'}}>
          <div style={row}>
            <Chip tone="blue">工程落地</Chip>
            <span style={{fontSize: 28, fontWeight: 850}}>自己搭知识库 · Query Embedding 三条可落地做法</span>
          </div>
        </Panel>
      </Reveal>

      <div style={{...threeCols, flex: 1}}>
        <Reveal p={r1} y={24}>
          <Panel tone="teal" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 14}}>
            <Chip tone="teal">01 · 同源绑定</Chip>
            <h2 style={h2}>查询与入库空间一致</h2>
            <div style={{fontSize: 21, lineHeight: 1.55}}>
              查询端和入库端严格绑定同一模型、版本与维度；多库联合检索前先核对向量空间一致。
            </div>
            <div style={{...row, marginTop: 'auto'}}>
              <Chip tone="teal" style={{fontSize: 18}}>模型一致</Chip>
              <Chip tone="teal" style={{fontSize: 18}}>版本一致</Chip>
              <Chip tone="teal" style={{fontSize: 18}}>维度一致</Chip>
            </div>
          </Panel>
        </Reveal>

        <Reveal p={r2} y={24}>
          <Panel tone="blue" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 14}}>
            <Chip tone="blue">02 · 核对模型卡与源码</Chip>
            <h2 style={h2}>查清是否区分查询/文档</h2>
            <div style={{fontSize: 21, lineHeight: 1.55}}>
              接新模型前查模型卡官方建议与客户端源码，确认要不要在问题侧手动拼指令。
            </div>
            <Reveal p={r2c} style={{marginTop: 'auto'}}>
              <Chip tone="rust" style={{fontSize: 19}}>资料侧禁止混入查询指令</Chip>
            </Reveal>
          </Panel>
        </Reveal>

        <Reveal p={r3} y={24}>
          <Panel tone="amber" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 14}}>
            <Chip tone="amber">03 · 单变量对照验收</Chip>
            <h2 style={h2}>固定库向量测真实问题</h2>
            <div style={{fontSize: 21, lineHeight: 1.55}}>
              上线或改模板前固定库内向量，拿标注目标切片的真实问题<Reveal p={sv} style={{display: 'inline'}}>做单变量对照</Reveal>。
            </div>
            <Reveal p={r3m} style={{marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 8}}>
              <Chip tone="teal" style={{fontSize: 18}}>看排位与相对分差</Chip>
              <Chip tone="amber" style={{fontSize: 18}}>阈值用真实样本单独校准</Chip>
            </Reveal>
          </Panel>
        </Reveal>
      </div>
    </Bench>
  );
}

function Shot12({frame, events}) {
  const carry = move(frame, events.carryOver, 26);
  const c55 = move(frame, events.chunk55Second, 26);
  const miss = move(frame, events.top1Miss, 30);
  const howMany = move(frame, events.howManyTopK, 28);
  const next = move(frame, events.nextLesson, 30);

  return (
    <Bench>
      <div style={{...columns, flex: 1}}>
        <Reveal p={carry} x={-24}>
          <Panel tone="rust" style={{height: '100%', display: 'flex', flexDirection: 'column', gap: 14}}>
            <h2 style={h2}>顺着反例往下看：只取第 1 条够吗？</h2>
            <div style={{padding: '14px 18px', borderRadius: 12, background: C.paper, border: `2px solid ${C.teal}`}}>
              <div style={row}>
                <Chip tone="teal">Top-1 · #54</Chip>
                <span>打开回收站，点「恢复」</span>
              </div>
            </div>
            <Reveal p={miss}>
              <div style={{borderTop: `3px dashed ${C.rust}`, paddingTop: 8, color: C.rust, fontSize: 21, fontWeight: 800}}>
                ✂ Top-1 截断线：只交给大模型第 1 条 → 漏掉关键期限！
              </div>
            </Reveal>
            <Reveal p={c55}>
              <div style={{
                padding: '14px 18px', borderRadius: 12, background: C.paper,
                border: `2px solid ${C.amber}`, opacity: 1 - 0.35 * miss,
              }}>
                <div style={row}>
                  <Chip tone="amber">Top-2 · #55</Chip>
                  <span>回收站只保留删除未满 30 天</span>
                </div>
              </div>
            </Reveal>
          </Panel>
        </Reveal>

        <Reveal p={howMany} x={24}>
          <Panel tone="teal" style={{height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between'}}>
            <div>
              <Chip tone="amber">下一课悬念</Chip>
              <h2 style={{...h2, fontSize: 34, marginTop: 14}}>排完序到底该取前几条？</h2>
              <div style={{fontSize: 23, lineHeight: 1.6, marginTop: 8}}>
                取少了漏掉关键条件，取多了塞满上下文并引入噪声，到底有什么代价？
              </div>
            </div>

            <Reveal p={next}>
              <Panel tone="blue" style={{padding: '20px 24px'}}>
                <div style={{fontSize: 20, color: C.blue}}>知识库实战学习 · 第 23 课</div>
                <div style={{fontSize: 36, fontWeight: 900, color: C.ink, marginTop: 6}}>《Top-K 检索》</div>
                <div style={{fontSize: 21, color: C.teal, marginTop: 8}}>继续在本机真实数据库里验证 →</div>
              </Panel>
            </Reveal>
          </Panel>
        </Reveal>
      </div>
    </Bench>
  );
}

const SHOTS = [
  Shot01, Shot02, Shot03, Shot04, Shot05, Shot06,
  Shot07, Shot08, Shot09, Shot10, Shot11, Shot12,
];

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
      accentRust={[1, 4, 6, 9, 12].includes(meta.id)}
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
