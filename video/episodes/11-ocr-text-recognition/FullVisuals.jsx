import React from 'react';
import {Img, interpolate} from 'remotion';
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

export function Lesson11FullVisuals({shot, frame, cues, ocr}) {
  const seen = (cue) => frame >= cues[cue];
  switch (shot) {
    case 1: return <Opening frame={frame} cues={cues}/>;
    case 2: return <Definition frame={frame} cues={cues} seen={seen}/>;
    case 3: return <ReadSource frame={frame} cues={cues} seen={seen}/>;
    case 8: return <VerifySource frame={frame} cues={cues} seen={seen} ocr={ocr}/>;
    case 9: return <AnswerCustomer frame={frame} cues={cues} seen={seen}/>;
    case 10: return <ImportChecklist frame={frame} cues={cues} seen={seen}/>;
    default: throw new Error(`Unsupported OCR lesson shot: ${shot}`);
  }
}
