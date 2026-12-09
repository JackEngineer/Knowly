import React from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame} from 'remotion';
import LessonPaperWide from '../../lesson/LessonPaperWide';
import evidence from '../../../lessons/21-knowledge-data-model/实验/实验回读.json';
import story from './story.json';
import timing from './full-build/timing.json';
import motionEvents from './full-build/animation-events.json';
import {Bar, Bench, C, Chip, Conveyor, Panel, Reveal, Rows, mono, move, number} from './MotionWidgets';

const writes = evidence.update_amplification;
const storage = evidence.storage_comparison;
const schema = evidence.schema_audit;
const ghost = evidence.orphan_and_cascade;
const upgrade = evidence.model_upgrade;
const query = evidence.join_query_benchmark;
const gain = number(writes.flat_metadata.ms / writes.split_metadata.ms);
const deltaMs = number(query.split.median_ms - query.flat.median_ms, 3);
const deltaUs = number((query.split.median_ms - query.flat.median_ms) * 1000);
const mib = bytes => number(bytes / 1048576, 2);
const size = (value, digits = 2) => number(value, digits);
const columns = {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16};
const horizontal = {display: 'flex', alignItems: 'center', gap: 12};
const headline = {fontSize: 33, fontWeight: 850, margin: '0 0 12px'};
const metric = {fontFamily: mono, fontSize: 46, fontWeight: 850};
const layers = ['knowledge_bases', 'knowledges', 'chunks', 'embeddings'];

function Shot01({frame, events}) {
  const edit = move(frame, events.edit50);
  const storm = move(frame, events.flatExplode, 110);
  const flatTime = move(frame, events.flat748, 40);
  const split = move(frame, events.split035, 52);
  const ratio = move(frame, events.hookRatio);
  const fear = move(frame, events.joinFear);
  const environment = move(frame, events.hookEnvironment);
  const scale = move(frame, events.hookScale);
  const compare = move(frame, events.only4us, 45);
  return <Bench style={{gap:10}}>
    <Reveal p={edit}><Panel tone="blue"><code>UPDATE {writes.split_metadata.rows} docs</code>　修改标题与权限</Panel></Reveal>
    <div style={columns}>
      <Reveal p={storm} x={-30}><Panel tone="rust">
        <h2 style={headline}>单表大宽表</h2>
        <Rows p={storm} tone="rust" />
        <div style={{...metric, color:C.rust, marginTop:14}}>{number(writes.flat_metadata.rows * storm)} 行</div>
        <div style={{fontFamily:mono}}>{number(writes.flat_metadata.accessed_blocks * storm)} blocks</div>
        <Bar p={flatTime} tone="rust" label="更新耗时" detail={`${size(writes.flat_metadata.ms, 1)} ms`} />
      </Panel></Reveal>
      <Reveal p={split} x={30}><Panel>
        <h2 style={headline}>四层模型</h2>
        <Rows p={split / 4} />
        <div style={{...metric, color:C.teal, marginTop:14}}>{number(writes.split_metadata.rows * split)} 行</div>
        <div style={{fontFamily:mono}}>documents</div>
        <Bar p={split} label="更新耗时" detail={`${size(writes.split_metadata.ms, 3)} ms`} ratio={0.08} />
      </Panel></Reveal>
    </div>
    <Reveal p={ratio}><Chip tone="amber">更新快 {gain}×</Chip></Reveal>
    <Reveal p={fear}><Panel tone="blue" style={{padding:'8px 26px'}}>
      <div style={horizontal}><strong>跨表 JOIN 实测</strong>
        <Reveal p={environment}><Chip>PostgreSQL 17.11 + pgvector {schema.pgvector_version}</Chip></Reveal>
        <Reveal p={scale}><Chip>{number(storage.flat.rows)} × 1024 维 · {query.query_count} 次</Chip></Reveal>
      </div>
      <Reveal p={compare} style={{...horizontal, marginTop:12}}>
        <div style={{flex:1}}><Bar p={compare} label="大宽表" detail={`${size(query.flat.median_ms, 3)} ms`} ratio={0.988} /></div>
        <div style={{flex:1}}><Bar p={compare} label="四层 JOIN" detail={`${size(query.split.median_ms, 3)} ms`} /></div>
        <Chip tone="amber">仅差 {deltaUs} 微秒</Chip>
      </Reveal>
    </Panel></Reveal>
  </Bench>;
}

function Shot02({frame, events}) {
  const define = move(frame, events.defineModel);
  const english = move(frame, events.englishModel);
  const four = move(frame, events.fourParts, 112);
  const blueprint = move(frame, events.blueprint);
  const cabinet = move(frame, events.hospitalMetaphor);
  const reject = move(frame, events.rejectStack);
  const link = move(frame, events.caseLink, 70);
  const real = move(frame, events.weknoraReal);
  const steps = [events.layerKbDoc, events.layerDoc, events.layerChunkEmb, events.layerEmb];
  const titles = ['知识库配置','原始文档','文本切片','语义向量'];
  const drawers = ['科室目录','病人总档','化验明细','CT 影像片库'];
  const details = ['模型与切分配置', '来源与文档信息', 'start_at / end_at', '1024 维 halfvec + 检索键'];
  return <Bench>
    <Reveal p={define}><Panel tone="blue" style={horizontal}>知识数据模型 <Reveal p={english}><Chip>Knowledge Data Model</Chip></Reveal></Panel></Reveal>
    <Conveyor p={four} tone="blue" count>{titles.map((title,i) =>
      <Chip key={title} tone={i === 3 ? 'teal' : 'blue'}>{title}</Chip>)}<Reveal p={blueprint}><Chip tone="blue">按键串联</Chip></Reveal></Conveyor>
    <div style={columns}>
      <Reveal p={cabinet}><Panel tone="amber" style={{minHeight:456}}>
        <h2 style={headline}>医院档案柜</h2>
        {drawers.map((label,i) => {
          const p = move(frame, events.hospitalMetaphor + i * 12, 40);
          return <div key={label} style={{...horizontal, marginBottom:10, opacity:p,
            transform:`translateX(${(1-p)*130}px)`, background:C.paper, padding:'11px 16px',
            borderLeft:`16px solid ${C.amber}`, borderBottom:'4px solid #dbc799', borderRadius:8}}>
            <span style={{fontFamily:mono, color:C.amber}}>{String(i+1).padStart(2,'0')}</span>{label}
            <span style={{marginLeft:'auto', width:Math.round(link*100), height:6, background:C.teal}} />
          </div>;
        })}
        <div style={{...horizontal, justifyContent:'space-between'}}>
          <Reveal p={reject}><Chip tone="rust" style={{textDecoration:'line-through'}}>超长病历纸</Chip></Reveal>
          <Reveal p={link}><Chip>病历号串联</Chip></Reveal>
        </div>
      </Panel></Reveal>
      <Reveal p={real}><Panel tone="blue" style={{minHeight:456}}>
        <h2 style={headline}>本机 WeKnora · PostgreSQL</h2>
        {layers.map((layer,i) => {
          const p = move(frame, steps[i], 55);
          return <Reveal p={p} x={25} key={layer} style={{...horizontal, padding:'10px 11px', marginBottom:9,
            background:C.paper, borderRadius:8, borderLeft:`8px solid ${i===3?C.teal:C.blue}`}}>
            <strong style={{fontFamily:mono, fontSize:23}}>{layer}</strong>
            <span style={{color:C.blue}}>{schema.row_counts[layer]} 行</span>
            <span style={{marginLeft:'auto', fontSize:21}}>{details[i]}</span>
          </Reveal>;
        })}
        <Reveal p={move(frame,events.layerEmb,80)}><Chip tone="blue">按关联键回溯四层</Chip></Reveal>
      </Panel></Reveal>
    </div>
  </Bench>;
}

function Shot03({frame, events}) {
  const risks = move(frame,events.threeRisks);
  const setup = move(frame,events.setup20k);
  const count = move(frame,events.total20k);
  const first = move(frame,events.firstRisk);
  const repeat = move(frame,events.repeatTags,62);
  const bulk = move(frame,events.redundant40x,63);
  const saved = move(frame,events.save29mb,75);
  const trigger = move(frame,events.updateTrigger);
  const storm = move(frame,events.updateStorm,115);
  const wideRows = move(frame,events.wideRows,70);
  const wheel = move(frame,events.indexWork,120);
  const blocks = move(frame,events.blocks154w,80);
  const split = move(frame,events.split50Rows,60);
  const finish = move(frame,events.win2128x);
  const speed = move(frame,events.splitTime);
  return <Bench>
    <Panel tone="blue" style={horizontal}>
      <Reveal p={risks}><b>同场对照</b></Reveal>
      <Reveal p={setup}><Chip>{storage.split.tmp_documents.rows} 份文档 × {storage.metadata.max_copies} 个切片</Chip></Reveal>
      <Reveal p={count}><Chip>{number(storage.flat.rows)} × 1024 维 halfvec</Chip></Reveal>
    </Panel>
    <div style={columns}>
      <Reveal p={first}><Panel tone="rust" style={{minHeight:518}}>
        <h2 style={headline}>存储冗余</h2>
        <Conveyor p={repeat} tone="rust" count>{['标题','摘要','来源','权限'].map(label => <Chip key={label} tone="rust">{label}</Chip>)}</Conveyor>
        <div style={{marginTop:25, opacity:bulk}}><Rows p={bulk} tone="rust" count={40} columns={10} /></div>
        <Reveal p={bulk} style={{...metric, color:C.rust, margin:'15px 0'}}>{storage.metadata.repeat_factor}×</Reveal>
        <Bar p={bulk} label="大宽表" detail={`${mib(storage.flat.total_bytes)} MiB`} tone="rust" />
        <Bar p={saved} label="四层模型" detail={`${mib(storage.split_totals.total_bytes)} MiB`}
          ratio={storage.split_totals.total_bytes/storage.flat.total_bytes} />
        <Reveal p={saved} style={{marginTop:15}}><Chip tone="amber">相差 {mib(storage.flat.total_bytes-storage.split_totals.total_bytes)} MiB</Chip></Reveal>
      </Panel></Reveal>
      <Reveal p={trigger}><Panel tone="blue" style={{minHeight:518}}>
        <h2 style={headline}>改 {writes.split_metadata.rows} 份文档 · 更新剖面</h2>
        <Rows p={storm} tone="rust" count={24} />
        <div style={{...horizontal, marginTop:12}}>
          <Chip tone="rust">{number(writes.flat_metadata.rows * wideRows)} 行重写</Chip>
          <Reveal p={wheel}><span style={{display:'inline-block', transform:`rotate(${wheel*720}deg)`, color:C.rust, fontSize:34}}>⚙</span>　HNSW 维护</Reveal>
        </div>
        <Bar p={blocks} tone="rust" label="宽表" detail={`${number(writes.flat_metadata.accessed_blocks)} blocks / ${size(writes.flat_metadata.ms)} ms`} />
        <div style={{...horizontal, marginTop:18}}>
          <Reveal p={split}><Chip>documents · {writes.split_metadata.rows} 行</Chip></Reveal>
          <Reveal p={split}><Chip tone="blue">切片、向量 · 0 写入</Chip></Reveal>
        </div>
        <Bar p={finish} label="分表" detail={`${writes.split_metadata.accessed_blocks} blocks`} ratio={.11} />
        <Reveal p={speed} style={{...horizontal, marginTop:17}}><Chip>{size(writes.split_metadata.ms,3)} ms</Chip><Chip tone="amber">快 {gain}×</Chip></Reveal>
      </Panel></Reveal>
    </div>
  </Bench>;
}

function Shot04({frame, events}) {
  const note = move(frame,events.honestNote);
  const copy = move(frame,events.filterCopy);
  const status = move(frame,events.syncStatus);
  const doc = move(frame,events.syncDocTime);
  const emb = move(frame,events.syncEmbTime,65);
  const rule = move(frame,events.ironRule);
  const scan = move(frame,events.armScan,75);
  const left = move(frame,events.toEmbBin,110);
  const right = move(frame,events.toDocBin,110);
  const shield = move(frame,events.shield);
  return <Bench style={{gap:10}}>
    <Reveal p={note}><Panel tone="amber" style={horizontal}>冗余字段也要同步更新<Reveal p={copy}><Chip tone="amber">doc_status</Chip></Reveal></Panel></Reveal>
    <Reveal p={rule}><Panel tone="blue">
      <div style={{position:'relative', height:88, display:'flex', alignItems:'center', justifyContent:'center',
        background:'repeating-linear-gradient(90deg, #255a8225 0 14px, transparent 14px 44px)', backgroundPositionX: scan*300,
        borderBlock:`3px solid ${C.blue}`}}>
        <div style={{position:'absolute',left:`${12+scan*70}%`,height:'100%',width:5,background:C.teal,opacity:scan}} />
        <Chip tone="blue">字段分拣</Chip>
      </div>
    </Panel></Reveal>
    <div style={columns}>
      <Reveal p={left} x={90}><Panel>
        <h2 style={headline}>向量表 · 常过滤、少修改</h2>
        <Conveyor p={left} reverse count>{['kb_id','tenant_id','doc_status'].map(k => <Chip key={k}>{k}</Chip>)}</Conveyor>
      </Panel></Reveal>
      <Reveal p={right} x={-90}><Panel tone="amber">
        <h2 style={headline}>文档表 · 经常改</h2>
        <Conveyor p={right} tone="amber" count>{['title','author','summary','acl_roles'].map(k => <Chip key={k} tone="amber">{k}</Chip>)}</Conveyor>
        <Reveal p={shield} style={{marginTop:6}}>修改这些字段时，向量层无需更新</Reveal>
      </Panel></Reveal>
    </div>
    <Reveal p={status}><Panel tone="blue">
      <b>同步 {writes.split_document_status.rows} 份文档的状态</b>
      <Bar p={doc} label="documents" detail={`${size(writes.split_document_status.ms)} ms`} ratio={.025} />
      <Bar p={emb} label={`embeddings · ${number(writes.split_embedding_status.rows)} 行`}
        detail={`${size(writes.split_embedding_status.ms)} ms`} tone="rust" />
    </Panel></Reveal>
  </Bench>;
}

function Shot05({frame, events}) {
  const intro = move(frame,events.ghostIntro);
  const fk = move(frame,events.weknoraFk);
  const question = move(frame,events.ghostQuestion);
  const pair = move(frame,events.testPair);
  const claim = move(frame,events.oldClaim);
  const current = move(frame,events.currentLoaded);
  const remove = move(frame,events.deleteUnsafe,54);
  const remains = move(frame,events.ghostRemains,65);
  const top = move(frame,events.ghostTop1);
  const broken = move(frame,events.brokenJoin,65);
  const cascade = move(frame,events.cascadeSql);
  const clean = move(frame,events.cascadeClean,85);
  const win = move(frame,events.real56Win,50);
  return <Bench>
    <Reveal p={intro}><Panel tone="rust" style={horizontal}>
      幽灵向量 <Reveal p={fk}><Chip tone="rust">WeKnora embeddings · foreign_keys = {JSON.stringify(schema.tables.embeddings.foreign_keys)}</Chip></Reveal>
    </Panel></Reveal>
    <Reveal p={question}><Panel tone="blue">「{ghost.question}」</Panel></Reveal>
    <div style={columns}>
      <Reveal p={pair}><Panel tone="rust" style={{minHeight:395}}>
        <h2 style={headline}>无外键对照组</h2>
        <div style={{...horizontal, justifyContent:'space-between'}}>
          <div style={{opacity:1-remove*.65, transform:`translateX(${-34*remove}px)`}}>
            <Chip tone="rust" style={{textDecoration:remove>.7?'line-through':'none'}}>模拟废弃旧版 v1</Chip>
          </div>
          <Reveal p={remove}><Chip tone="rust">旧文档已删</Chip></Reveal>
        </div>
        <Reveal p={claim} style={{margin:'12px 0', fontSize:24, color:C.rust}}>模拟旧稿称「任何附件离线都能直接打开」</Reveal>
        <div style={{height:95, ...horizontal}}>
          <div style={{borderRadius:50,width:76,height:76,display:'grid',placeItems:'center',color:C.paper,background:C.rust,
            opacity:remains, transform:`translateX(${(1-remains)*100}px)`}}>#{ghost.unsafe_after.fixture_id}</div>
          <Reveal p={top}><Chip tone="rust">Top 1 · dist {size(ghost.unsafe_after.distance,4)}</Chip></Reveal>
        </div>
        <Reveal p={broken}><div style={{borderBottom:`3px dashed ${C.rust}`, width:`${broken*70}%`, marginBottom:10}} />
          <Chip tone="rust">JOIN → NULL · 断链</Chip></Reveal>
      </Panel></Reveal>
      <Reveal p={current}><Panel style={{minHeight:395}}>
        <h2 style={headline}>四层模型</h2>
        <Chip>真实 #{ghost.cascade_after.fixture_id} 现行原件 v2</Chip>
        <Reveal p={cascade} style={{margin:'14px 0'}}><Chip tone="blue">ON DELETE CASCADE</Chip></Reveal>
        <div style={{...horizontal, gap:7}}>
          {['documents','chunks','embeddings'].map((layer,i) => {
            const signal = move(frame,events.cascadeClean+i*14,38);
            return <React.Fragment key={layer}>
              {i>0 && <span style={{color:C.teal,opacity:cascade}}>→</span>}
              <Reveal p={cascade}><Chip style={{fontSize:20, background:signal>.85?C.teal:C.paper,
                color:signal>.85?C.paper:C.teal}}>{layer}　{signal>.85?'✓':'·'}</Chip></Reveal>
            </React.Fragment>;
          })}
        </div>
        <Reveal p={clean} style={{marginTop:12}}><Chip>旧切片 {ghost.orphans_after.old_chunks} · 旧向量 {ghost.orphans_after.old_embeddings}</Chip></Reveal>
        <Reveal p={win} style={{marginTop:10}}><Chip>Top 1 · #{ghost.cascade_after.fixture_id} 离线查看附件 · dist {size(ghost.cascade_after.distance,4)}</Chip></Reveal>
      </Panel></Reveal>
    </div>
  </Bench>;
}

function Shot06({frame, events}) {
  const pain = move(frame,events.upgradePain);
  const tied = move(frame,events.tiedColumn);
  const fill = move(frame,events.flatBloat,60);
  const growth = move(frame,events.flatGrows,120);
  const finalSize = move(frame,events.afterSize,60);
  const rewrite = move(frame,events.rewrite20k,70);
  const primary = move(frame,events.compositePk);
  const wings = move(frame,events.twoWings,65);
  const second = move(frame,events.startSecond,75);
  const hashes = move(frame,events.compareHash);
  const unchanged = move(frame,events.zeroRewrite);
  const toggle = move(frame,events.hotSwitch,55);
  const rollback = move(frame,events.rollbackModel,55);
  const matched = move(frame,events.sameTop10);
  const original = upgrade.flat_total_bytes.before;
  const expanded = upgrade.flat_total_bytes.after;
  return <Bench>
    <Reveal p={pain}><Panel tone="blue">升级 Embedding 模型</Panel></Reveal>
    <Reveal p={tied}><Panel tone="rust">
      <div style={horizontal}><h2 style={headline}>大宽表</h2>
        <Chip tone="rust">文档 + 切片 + embedding</Chip>
        <Reveal p={fill}><Chip tone="rust">+ embedding_v2</Chip></Reveal>
        <Reveal p={rewrite}><Chip tone="rust">回填 {number(upgrade.flat_backfill.rows)} 行</Chip></Reveal>
      </div>
      <div style={{height:44, background:'#a5402420', borderRadius:8}}>
        <div style={{background:C.rust, width:`${67+growth*22+finalSize*11}%`,height:'100%',borderRadius:8}} />
      </div>
      <div style={{...horizontal,marginTop:10}}>
        <Chip tone="rust">{mib(original)} MiB</Chip>
        <Reveal p={finalSize}><Chip tone="rust">→ {mib(expanded)} MiB · +{mib(expanded-original)} MiB</Chip></Reveal>
      </div>
    </Panel></Reveal>
    <Reveal p={primary}><Panel>
      <div style={horizontal}><h2 style={headline}>独立向量表</h2><Chip>PRIMARY KEY (chunk_id, model_name)</Chip></div>
      <div style={columns}>
        <div>
          <Reveal p={wings}><Chip>model_v1 · {number(upgrade.version_counts.model_v1)} 条</Chip></Reveal>
          <div style={{marginTop:8}}><Conveyor p={second} count tone="blue" reverse>
            <Chip tone="blue">模拟 model_v2 · {number(upgrade.version_counts.model_v2)} 条</Chip>
          </Conveyor></div>
        </div>
        <div>
          <Reveal p={hashes}><Chip>documents · chunks　比对 MD5</Chip></Reveal>
          <Reveal p={unchanged} style={{marginTop:9}}><Chip>{upgrade.rewritten_rows} 行重写 · 指纹一致</Chip></Reveal>
        </div>
      </div>
      <Reveal p={toggle} style={{...horizontal, marginTop:14}}>
        <Chip tone="blue">WHERE model_name</Chip>
        <div style={{width:260, background:'#255a8236',borderRadius:30,padding:5}}>
          <div style={{width:30,height:30,borderRadius:'50%',background:C.blue,
            marginLeft:230*toggle*(1-rollback)}} />
        </div>
        <Chip>v1 → v2{rollback>.5?' → v1':''}</Chip>
        <Reveal p={matched}><Chip>{upgrade.query_top10.rollback.length}/10 排名一致</Chip></Reveal>
      </Reveal>
    </Panel></Reveal>
  </Bench>;
}

function Shot07({frame, events}) {
  const doubt = move(frame,events.joinDoubt);
  const question = move(frame,events.joinQuestion);
  const fixed = move(frame,events.fixed30);
  const output = move(frame,events.tenWithSource);
  const exact = move(frame,events.exact16ms,70);
  const exactPages = move(frame,events.exactPages);
  const flat = move(frame,events.flat0328,60);
  const flatPages = move(frame,events.flatPages);
  const filter = move(frame,events.pipelineTwoStep,110);
  const lookup = move(frame,events.primaryLookup,110);
  const split = move(frame,events.split0332,60);
  const recall = move(frame,events.splitRecall);
  const worth = move(frame,events.worthIt);
  const benefits = move(frame,events.lookupGains);
  return <Bench style={{gap:8}}>
    <Reveal p={doubt}><Panel tone="blue" style={horizontal}>
      四层 JOIN 延迟实测
      <Reveal p={question}><Chip tone="amber">会拖慢查询吗？</Chip></Reveal>
      <Reveal p={fixed}><Chip>{query.query_count} 次查询</Chip></Reveal>
      <Reveal p={output}><Chip>Top {query.limit} · 正文 + 出处</Chip></Reveal>
    </Panel></Reveal>
    <div style={columns}>
      <Panel tone="blue" style={{minHeight:390,opacity:doubt}}>
        <h2 style={headline}>同条件中位延迟</h2>
        <Bar p={exact} tone="rust" label="精确全扫" detail={`${size(query.exact.median_ms,3)} ms`} />
        <Reveal p={exactPages}><code>{number(query.exact.median_accessed_blocks)} blocks</code></Reveal>
        <Bar p={flat} tone="blue" label="大宽表 HNSW" detail={`${size(query.flat.median_ms,3)} ms`}
          ratio={query.flat.median_ms/query.exact.median_ms} />
        <Reveal p={flatPages}><code>{number(query.flat.median_accessed_blocks)} blocks</code></Reveal>
        <Bar p={split} label="四层 HNSW + JOIN" detail={`${size(query.split.median_ms,3)} ms`}
          ratio={query.split.median_ms/query.exact.median_ms} />
        <Reveal p={split}><code>{number(query.split.median_accessed_blocks)} blocks</code></Reveal>
        <Reveal p={recall} style={{marginTop:12}}><Chip>两种 HNSW · Recall@10 {size(query.split.mean_recall_at_10*100,1)}%</Chip></Reveal>
      </Panel>
      <Reveal p={filter}><Panel style={{minHeight:390}}>
        <h2 style={headline}>先取 Top 10，再按主键查原文</h2>
        <Rows p={filter} count={40} columns={10} />
        <Conveyor p={filter} tone="teal" count>{[1,2,3,4,5,6,7,8,9,10].map(id => <Chip key={id} style={{fontSize:20}}>{id}</Chip>)}</Conveyor>
        <Reveal p={filter}><Chip>embeddings → {query.limit} 个切片 ID</Chip></Reveal>
        <Reveal p={lookup} style={{marginTop:14}}>
          <Conveyor p={lookup} count tone="blue"><Chip>chunks · 正文</Chip><Chip>documents · 出处</Chip></Conveyor>
        </Reveal>
      </Panel></Reveal>
    </div>
    <Reveal p={worth}><Panel tone="amber" style={{...horizontal,padding:'10px 26px'}}>
      <Chip tone="amber">+{deltaMs} ms · {deltaUs} 微秒</Chip><Chip>标题与权限更新快 {gain}×</Chip>
      <Reveal p={benefits}><Chip>级联清零 · 模型可切换</Chip></Reveal>
    </Panel></Reveal>
  </Bench>;
}

function Shot08({frame, events}) {
  const ask = move(frame,events.backToQ);
  const cleared = move(frame,events.clearOld);
  const offset = move(frame,events.offsetTrace,80);
  const found = move(frame,events.find56);
  const positive = move(frame,events.downloaded,55);
  const negative = move(frame,events.notDownloaded,55);
  const week = move(frame,events.week3Wrap);
  const rules = move(frame,events.fourRules);
  const rule1 = move(frame,events.rule12);
  const rule2 = move(frame,events.rule2);
  const rule3 = move(frame,events.rule34);
  const hash = move(frame,events.hashLock);
  const rule4 = move(frame,events.rule4);
  const key = move(frame,events.keyPair);
  const sql = move(frame,events.pinnedDdl);
  const save = move(frame,events.bookmark);
  const debate = move(frame,events.debateEnd);
  const comments = move(frame,events.comments);
  const original = ghost.cascade_after;
  const [title, premise, condition] = original.chunk_content.trim().split(/\n+/);
  const [downloaded,undownloaded] = condition.split('。');
  const principles = [
    [rule1,'01','知识库、文档、切片、向量分层'],
    [rule2,'02','只冗余常过滤、少修改的字段'],
    [rule3,'03','切片和向量用外键级联删除'],
    [rule4,'04','向量按切片 ID 与模型名区分'],
  ];
  return <Bench>
    <Reveal p={ask}><Panel tone="blue" style={horizontal}>「{ghost.question}」
      <Reveal p={week}><Chip tone="blue">第 3 周收官 · 第 15–21 课</Chip></Reveal>
    </Panel></Reveal>
    <div style={columns}>
      <Reveal p={cleared}><Panel tone="teal" style={{minHeight:380}}>
        <div style={horizontal}><Chip>旧版已级联清除</Chip>
          <Reveal p={offset}><Chip>start_at {original.start_at} → end_at {original.end_at}</Chip></Reveal>
        </div>
        <div style={{height:7, background:C.teal,width:`${offset*100}%`,margin:'15px 0'}} />
        <Reveal p={found}><h2 style={headline}>#{original.fixture_id} {title}</h2><p style={{fontSize:24, margin:'0 0 12px'}}>{premise}</p></Reveal>
        <Reveal p={positive} style={{marginBottom:12}}><span style={{background:`linear-gradient(90deg,#f6d265 ${positive*100}%,transparent 0)`}}>{downloaded}。</span></Reveal>
        <Reveal p={negative}><span style={{background:`linear-gradient(90deg,#f6d265 ${negative*100}%,transparent 0)`}}>{undownloaded}。</span></Reveal>
      </Panel></Reveal>
      <Reveal p={rules}><Panel tone="blue" style={{minHeight:380}}>
        <h2 style={headline}>表结构四条原则</h2>
        {principles.map(([p,n,label]) => <Reveal p={p} x={25} style={{...horizontal, margin:'8px 0'}} key={n}>
          <Chip>{n}</Chip><span>{label}</span>
          {n==='03' && <Reveal p={hash}><Chip style={{fontSize:18}}>内容哈希</Chip></Reveal>}
          {n==='04' && <Reveal p={key}><Chip style={{fontSize:18}}>联合主键</Chip></Reveal>}
        </Reveal>)}
      </Panel></Reveal>
    </div>
    <Reveal p={sql}><Panel tone="amber" style={horizontal}>
      <span>置顶评论 · 四层 DDL + Top-10 回表 SQL</span>
      <Reveal p={save}><Chip tone="amber">收藏</Chip></Reveal>
    </Panel></Reveal>
    <Reveal p={debate} style={horizontal}><Chip tone="rust">单表大宽表</Chip><Chip>四层分离</Chip>
      <Reveal p={comments}>你的知识库怎么存？</Reveal>
    </Reveal>
  </Bench>;
}

const SHOTS = [Shot01, Shot02, Shot03, Shot04, Shot05, Shot06, Shot07, Shot08];

function ShotWrapper({segment, meta}) {
  const frame = useCurrentFrame();
  const Scene = SHOTS[meta.id - 1];
  const subtitle = segment.cues.find(cue => frame >= cue.from && frame < cue.to)?.text ?? '';
  return <LessonPaperWide frame={segment.from + frame} fps={timing.fps} shot={meta.id}
    section={meta.section} heading={meta.heading} lessonNumber={story.lessonNumber}
    totalShots={story.shots.length} caption={subtitle} accentRust={[1,3,5].includes(meta.id)}>
    <div style={{position: 'absolute', left: 88, top: 198, width: 1744, height: 682}}>
      <Scene frame={frame} events={motionEvents[String(meta.id)]} />
    </div>
  </LessonPaperWide>;
}

export function Lesson21FullAnimation() {
  return <AbsoluteFill>
    {timing.shots.map((segment, index) => <Sequence key={segment.id} from={segment.from}
      durationInFrames={segment.length}><ShotWrapper segment={segment} meta={story.shots[index]} /></Sequence>)}
  </AbsoluteFill>;
}
