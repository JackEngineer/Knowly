import React from 'react';
import {Img, interpolate} from 'remotion';
import memberPage from '../../../lessons/11-ocr-text-recognition/实验/输入/会员续费说明.png';
import {
  Arrow, Card, Label, Outline, Photo, Text, position, clearPage, GREEN, LINE, MUTED, RUST,
  SHEET, SOFT, WARM,
} from './Visuals';

const CLEAR_PAGE = {left: 108, top: 460, width: 864, height: 472};
const SOURCE_TITLE = '《导出链接使用说明》';
const SOURCE = `${SOURCE_TITLE} · 第 1 页`;
const QUESTION = '刚生成的笔记导出链接，多久会过期？';
const BODY_SCALE = 864 / 748;

function Show({frame, at, children}) {
  if (frame < at) return null;
  const opacity = interpolate(frame, [at - 1, at + 6], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });
  return <div style={{opacity}}>{children}</div>;
}

function Rule({x, y, width, color = LINE, height = 3, ...attrs}) {
  return <div {...attrs} style={{...position(x, y, width, height), background: color}}/>;
}

function Excerpt({top, children, ...attrs}) {
  return <Photo {...attrs} rect={{left: 108, top, width: 864, height: 202}}>
    <Img src={clearPage} style={position(-52 * BODY_SCALE, -220 * BODY_SCALE,
      860 * BODY_SCALE, 470 * BODY_SCALE)}/>
    {children}
  </Photo>;
}

function Opening({frame, cues}) {
  return <>
    <Show frame={frame} at={cues.question}>
      <Card y={408} height={242} title="用户 · 笔记导出链接" fill={SOFT}>
        <Text y={500} size={47} bold>刚生成的笔记导出链接，<br/>多久会过期？</Text>
      </Card>
    </Show>
    <Show frame={frame} at={cues.document}>
      <Card y={690} height={420} title="客服手里的扫描版说明">
        <Text x={824} y={721} width={113} size={27} color={MUTED} center>第 1 页</Text>
        <Photo src={clearPage} rect={{left: 142, top: 798, width: 430, height: 235}} data-opening-document/>
        <Text x={610} y={846} width={322} size={44} bold>《导出链接<br/>使用说明》</Text>
      </Card>
    </Show>
    <Show frame={frame} at={cues.task}>
      <Arrow y={1136}/>
      <Card y={1234} height={231} title="读进知识库" fill={WARM}>
        <Text y={1320} size={55} bold color={RUST}>图片里的字 → ？</Text>
      </Card>
    </Show>
  </>;
}

function Definition({frame, cues, seen}) {
  const example = seen('photo');
  return <>
    <Show frame={frame} at={cues.lesson}>
      <Card y={410} height={226} title="第十一课 · OCR 文本识别" fill={SOFT}>
        {seen('name') && <Text y={500} size={57} bold>光学字符识别</Text>}
      </Card>
    </Show>
    <Show frame={frame} at={cues.convert}>
      <Card y={678} height={290} title={example ? '照片里的纸质通知 · 示意' : '图片里的字'}>
        <div style={{
          ...position(150, 771, 360, 150), background: '#fff',
          boxShadow: `inset 0 0 0 2px ${LINE}`,
        }}/>
        <Text x={150} y={817} width={360} size={45} center>{example ? '通知日期' : '图片中的字'}</Text>
        <Text x={552} y={806} width={370} size={51} color={GREEN} bold>→ OCR</Text>
      </Card>
      <Arrow y={989}/>
      <Card y={1082} height={382} title="可以复制和搜索的文字" fill={WARM}>
        <Text y={1174} size={49} bold>
          {seen('search') ? <span style={{background: SOFT, color: GREEN}}>通知日期</span>
            : example ? '通知日期' : '识别出的文字'}
        </Text>
        {seen('search') && <>
          <div style={{
            ...position(142, 1285, 796, 107), background: SHEET, borderRadius: 12,
            boxShadow: `inset 0 0 0 3px ${GREEN}`,
          }}/>
          <Text x={170} y={1312} width={740} size={40} color={GREEN} bold>搜索：通知日期</Text>
        </>}
      </Card>
    </Show>
  </>;
}

function ReadSource({frame, cues, seen}) {
  return <Show frame={frame} at={cues.original}>
    <Label>清晰原件 · 第 1 页</Label>
    <Photo src={clearPage} rect={CLEAR_PAGE} data-example-source/>
    {seen('duration') && <>
      <Text x={112} y={990} size={32} color={GREEN} bold>原图正文 · 放大</Text>
      <Excerpt top={1059} data-body-excerpt>
        <Rule x={11 * BODY_SCALE} y={69 * BODY_SCALE} width={547 * BODY_SCALE}
          color={RUST} height={4} data-first-line/>
        {seen('renew') && <Rule x={11 * BODY_SCALE} y={154 * BODY_SCALE} width={472 * BODY_SCALE}
          color={RUST} height={4} data-second-line/>}
      </Excerpt>
    </>}
  </Show>;
}

function VerifySource({frame, cues, ocr, seen}) {
  return <>
    <Show frame={frame} at={cues.hypothetical}>
      <Card y={398} height={236} title="假如存入知识库" fill={WARM}>
        <Text data-hypothetical-ocr y={478} size={42} color={RUST} bold>{ocr.blur[2]}</Text>
        {seen('question') && <Text y={550} size={38}>这个有效期到底是多少？</Text>}
      </Card>
    </Show>
    <Show frame={frame} at={cues.source}>
      <Card y={664} height={165} title="这条文字来自">
        <Text y={737} size={41}>{SOURCE}</Text>
      </Card>
    </Show>
    <Show frame={frame} at={cues.original}>
      <Text x={112} y={855} size={32} color={GREEN} bold>打开清晰原件核对</Text>
      <Excerpt top={912} data-verification-source>
        {seen('verified') && <Outline x={(433 - 52) * BODY_SCALE} y={19 * BODY_SCALE}
          width={54 * BODY_SCALE} height={46 * BODY_SCALE} color={GREEN} data-verified-value/>}
      </Excerpt>
    </Show>
    <Show frame={frame} at={cues.pending}>
      <Card y={1171} height={310} title="只有模糊图，数字看不清时" fill={SOFT}>
        <Text data-verification-pending y={1282} size={53} color={GREEN} bold>有效期：待核对</Text>
      </Card>
    </Show>
  </>;
}

function AnswerCustomer({frame, cues, seen}) {
  return <>
    <Show frame={frame} at={cues.question}>
      <Card y={398} height={180} title="用户 · 笔记导出链接">
        <Text y={483} size={40} bold>{QUESTION}</Text>
      </Card>
    </Show>
    <Show frame={frame} at={cues.answer}>
      <Card y={614} height={277} title="客服回复" fill={SOFT}>
        <Text data-customer-reply y={706} size={43} bold>按照这份说明，有效期是 48 小时，</Text>
        {seen('renew') && <Text y={784} size={43} bold>过期后可以重新生成。</Text>}
      </Card>
    </Show>
    <Show frame={frame} at={cues.store}>
      <Card y={926} height={175} title="已核对资料 · 出处">
        {seen('source') && <Text data-source-reference y={1003} size={41} color={GREEN} bold>{SOURCE}</Text>}
      </Card>
    </Show>
    <Show frame={frame} at={cues.return}>
      <Arrow y={1123}/>
      <Excerpt top={1209} data-source-return/>
    </Show>
  </>;
}

function ImportChecklist({frame, cues, seen}) {
  return <>
    <Show frame={frame} at={cues.imageOnly}>
      <Card y={398} height={359} title="扫描 PDF">
        <Text y={479} width={365} size={32} color={MUTED} bold>本课这一份 · 只有图片</Text>
        <Photo src={clearPage} rect={{left: 142, top: 535, width: 363, height: 198}}/>
        {seen('searchable') && <>
          <Rule x={539} y={486} width={2} height={247}/>
          <Text x={573} y={479} width={365} size={32} color={MUTED} bold>有些扫描件 · 示意</Text>
          <div style={{...position(573, 542, 365, 78), background: SHEET,
            boxShadow: `inset 0 0 0 2px ${LINE}`}}/>
          <Text x={573} y={555} width={365} size={35} center>图片</Text>
          <div style={{...position(573, 627, 365, 78), background: SOFT}}/>
          <Text x={573} y={639} width={365} size={35} bold center>可搜索文字</Text>
        </>}
      </Card>
    </Show>
    <Show frame={frame} at={cues.extract}>
      <Card y={785} height={306} title="先直接取字" fill={SOFT}>
        {seen('compare') && <Text y={867} size={38}>
          对照原页，看有没有读错或漏掉
        </Text>}
        {seen('fallback') && <Text y={962} size={36} color={GREEN} bold>
          关键内容只在图片里 → 对这部分做 OCR
        </Text>}
      </Card>
    </Show>
    <Show frame={frame} at={cues.check}>
      <Card y={1124} height={333} title="识别后，回原图核对" fill={WARM}>
        {seen('date') && <Text y={1211} size={43} bold>日期</Text>}
        {seen('amount') && <Text y={1284} size={43} bold>金额</Text>}
        {seen('negation') && <Text y={1357} size={43} bold>“能”还是“不能”</Text>}
      </Card>
    </Show>
  </>;
}

const MEMBER_PAGE = {left: 108, top: 900, width: 864, height: 412};
const MEMBER_SCALE = MEMBER_PAGE.width / 860;

function RenewalNotes({frame, cues}) {
  return <>
    <Card y={398} height={599} title="课程笔记 · 两页说明" fill={SOFT}>
      <Text x={142} y={488} width={380} size={32} bold>导出链接使用说明</Text>
      <Text x={556} y={488} width={382} size={32} bold>会员续费说明</Text>
      <Photo src={clearPage} rect={{left: 142, top: 553, width: 380, height: 208}}
        data-renewal-notes-export/>
      <Photo src={memberPage} rect={{left: 556, top: 553, width: 382, height: 182}}
        data-renewal-notes-member/>
      <Text y={837} size={45} color={GREEN} bold center>自己跑一遍 → 对照图片</Text>
      <Text y={918} size={32} color={MUTED} center>识别出的文字，回到原图核对</Text>
    </Card>
    <Show frame={frame} at={cues.nextLesson}>
      <Card y={1041} height={420} title="下一课" fill={WARM}>
        <Text y={1133} size={56} bold>数据清洗与去重</Text>
        <Rule x={142} y={1228} width={796}/>
        <Text y={1276} size={43}>找出资料里的重复和杂项</Text>
        <Text y={1360} size={43} color={GREEN} bold>再看看怎么处理</Text>
      </Card>
    </Show>
  </>;
}

function RenewalCorrection({frame, cues, seen}) {
  if (seen('notes')) return <RenewalNotes frame={frame} cues={cues}/>;
  const opened = seen('original');
  const compared = seen('compare');
  const missing = seen('missingNot');
  const corrected = seen('correctedAnswer');
  return <>
    <Show frame={frame} at={cues.ocr}>
      <Card y={398} height={194} title="假设 OCR 识别结果" fill={WARM}
        data-renewal-ocr>
        <Text y={478} size={40} bold={compared}>
          关闭自动续费后，到期时<span style={{color: compared ? RUST : undefined,
            textDecoration: compared ? 'underline' : 'none', textUnderlineOffset: 7}}>
            会自动扣费。</span>
        </Text>
        {missing && <Text y={545} size={27} color={RUST} bold data-renewal-missing>
          OCR 漏掉了“不会”的“不”
        </Text>}
      </Card>
    </Show>
    <Show frame={frame} at={cues.wrongAnswer}>
      <div style={{opacity: corrected ? 0.6 : 1}}>
        <Card y={622} height={194} title="只看 OCR 的错误答复" fill={WARM}
          data-renewal-wrong-answer>
          <Text y={697} size={58} color={RUST} bold center>到期还会自动扣费</Text>
        </Card>
      </div>
    </Show>
    {seen('hold') && !opened && <Text y={899} size={51} color={RUST} bold center
      data-renewal-wait>先等等，翻回原图</Text>}
    {opened && <>
      <Label y={849}>《会员续费说明》· 原图</Label>
      <Photo src={memberPage} rect={MEMBER_PAGE} data-renewal-original>
        {compared && <Rule x={62 * MEMBER_SCALE} y={286 * MEMBER_SCALE}
          width={695 * MEMBER_SCALE} height={4} color={GREEN} data-renewal-source-line/>}
        {missing && <div data-renewal-not-circle style={{
          ...position(498 * MEMBER_SCALE, 238 * MEMBER_SCALE,
            46 * MEMBER_SCALE, 47 * MEMBER_SCALE),
          border: `5px solid ${RUST}`, borderRadius: '50%', boxSizing: 'border-box',
        }}/>}
      </Photo>
    </>}
    <Show frame={frame} at={cues.correctedAnswer}>
      <Card y={1340} height={205} title="核对后的正确答复" fill={SOFT}
        data-renewal-correct-answer>
        <Text y={1410} size={45} color={GREEN} bold>关闭自动续费后，<br/>到期时不会自动扣费。</Text>
      </Card>
    </Show>
  </>;
}

export function Lesson11FullVisuals({shot, frame, cues, ocr}) {
  const seen = (cue) => frame >= cues[cue];
  switch (shot) {
    case 1: return <Opening frame={frame} cues={cues}/>;
    case 2: return <Definition frame={frame} cues={cues} seen={seen}/>;
    case 3: return <ReadSource frame={frame} cues={cues} seen={seen}/>;
    case 8: return <VerifySource frame={frame} cues={cues} seen={seen} ocr={ocr}/>;
    case 9: return <AnswerCustomer frame={frame} cues={cues} seen={seen}/>;
    case 10: return <ImportChecklist frame={frame} cues={cues} seen={seen}/>;
    case 12: return <RenewalCorrection frame={frame} cues={cues} seen={seen}/>;
    default: throw new Error(`Unsupported OCR lesson shot: ${shot}`);
  }
}
