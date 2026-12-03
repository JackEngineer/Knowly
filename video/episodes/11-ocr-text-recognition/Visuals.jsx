import React from 'react';
import {Img, useVideoConfig} from 'remotion';
import clearPage from '../../../lessons/11-ocr-text-recognition/实验/输入/导出链接-清晰.png';
import blurPage from '../../../lessons/11-ocr-text-recognition/实验/输入/导出链接-模糊.png';
import memberPage from '../../../lessons/11-ocr-text-recognition/实验/输入/会员续费说明.png';

const INK = '#203c34';
const GREEN = '#17685c';
const MUTED = '#52695f';
const RUST = '#a54024';
const LINE = '#c9d3c4';
const SHEET = '#fffdfa';
const SOFT = '#e7efe4';
const WARM = '#f3e4d6';
const FONT = '"Hiragino Sans GB", "PingFang SC", sans-serif';
const PAGE_RECT = {left: 108, top: 460, width: 864, height: 472};
const MEMBER_RECT = {left: 142, top: 452, width: 796, height: 379};
const BODY_RECT = {left: 108, top: 455, width: 864, height: 202};
const EXPORT_WIDTH = 860;
const EXPORT_HEIGHT = 470;
const MEMBER_WIDTH = 860;
const BODY_CROP = {left: 52, top: 220, width: 748};
const BODY_SCALE = BODY_RECT.width / BODY_CROP.width;
const position = (left, top, width, height) => ({position: 'absolute', left, top, width, height});

function Text({x = 142, y, width = 796, size = 42, color = INK, bold = false, center = false, children, ...attrs}) {
  return <div {...attrs} style={{
    ...position(x, y, width), color, fontFamily: FONT, fontSize: size, fontWeight: bold ? 700 : 450,
    lineHeight: 1.32, textAlign: center ? 'center' : 'left',
  }}>{children}</div>;
}

function Label({y = 398, children}) {
  return <Text x={112} y={y} size={32} color={GREEN} bold>{children}</Text>;
}

function Card({y, height, title, fill = SHEET, measured = false, children, ...attrs}) {
  return <div {...attrs}>
    <div style={{
      ...position(108, y, 864, height), background: fill, borderRadius: 16,
      boxShadow: `inset 0 0 0 2px ${LINE}`,
    }}/>
    <Text y={y + 22} width={680} size={34} color={GREEN} bold>{title}</Text>
    {measured && <Text x={798} y={y + 29} width={140} size={24} color={MUTED} center>本次实测</Text>}
    {children}
  </div>;
}

function Photo({src, rect, children, ...attrs}) {
  return <div {...attrs} style={{position: 'absolute', ...rect, overflow: 'hidden',
    borderRadius: 2, backgroundColor: '#fff'}}>
    {src && <Img src={src} style={position(0, 0, rect.width, rect.height)}/>}
    <div style={{position: 'absolute', inset: 0, boxShadow: `inset 0 0 0 2px ${LINE}`}}/>
    {children}
  </div>;
}

function Outline({x, y, width, height, color = RUST, ...attrs}) {
  return <div {...attrs} style={{
    ...position(x, y, width, height), border: `4px solid ${color}`,
    boxSizing: 'border-box', borderRadius: 6, pointerEvents: 'none',
  }}/>;
}

function Arrow({y}) {
  return <div aria-hidden="true" style={{
    ...position(528, y, 24, 66), color: RUST, display: 'grid', justifyItems: 'center',
    gridTemplateRows: '47px 16px',
  }}>
    <div style={{width: 4, height: 48, background: 'currentColor'}}/>
    <div style={{width: 0, height: 0, borderTop: '16px solid currentColor',
      borderLeft: '12px solid transparent', borderRight: '12px solid transparent'}}/>
  </div>;
}

function ImageOnly({seen}) {
  return <>
    {seen('image') && <>
      <Label>{seen('pdf') ? '扫描 PDF · 第 1 页 · 只有图片' : '说明页 · 图片'}</Label>
      <Photo src={clearPage} rect={PAGE_RECT}/>
    </>}
    {seen('glyphs') && <>
      <Outline x={161} y={691} width={584} height={145}/>
      <Text x={112} y={966} size={36} bold>看见的字是图片的一部分</Text>
    </>}
    {seen('direct') && <Card y={1056} height={386} title="直接取字" fill={WARM} measured>
      <Text y={1147} size={40}>只读取 PDF 里已经保存的文字</Text>
      {seen('result') && <>
        <Text data-pdf-extraction-empty y={1244} size={66} color={RUST} bold center>（无文字）</Text>
        <Text y={1363} size={34} color={MUTED}>这一页只保存了图片</Text>
      </>}
    </Card>}
  </>;
}

function CleanOcr({seen, clear}) {
  return <>
    <Label>{seen('extract') ? '从 PDF 取出的图片' : '扫描 PDF · 第 1 页'}</Label>
    <Photo src={clearPage} rect={PAGE_RECT}>
      {seen('verify') && <Outline x={53} y={231} width={566} height={144} color={GREEN}/>}
    </Photo>
    {seen('ocr') && <>
      <Text y={951} size={42} bold color={GREEN} center>↓  OCR 文本识别  ↓</Text>
      <Card y={1060} height={438} title="清晰图识别结果" fill={SOFT} measured>
        {seen('output') && clear.map((value, index) => <Text data-output-line={index + 1}
          key={value} y={1159 + index * 75} size={42} bold={seen('verify') && index >= 2}
          color={seen('verify') && index >= 2 ? GREEN : INK}>{value}</Text>)}
      </Card>
    </>}
  </>;
}

function QuestionMarker({countdown, children}) {
  return <>
    <Text y={1190} size={42} bold center>{children}</Text>
    <Text y={1280} size={76} color={RUST} bold center data-answer-pending>？</Text>
    {countdown !== null && <Text x={818} y={1300} width={107} size={48}
      color={RUST} center data-countdown={countdown}>{countdown}</Text>}
  </>;
}

function BlurPrediction({seen, countdown}) {
  const replaced = seen('swap');
  return <>
    <Label>{replaced ? '同一页 · 模糊副本' : '同一页 · 清晰原图'}</Label>
    <Photo rect={PAGE_RECT} data-comparison-box data-comparison-variant={replaced ? 'blur' : 'clear'}>
      <Img src={clearPage} style={{...position(0, 0, PAGE_RECT.width, PAGE_RECT.height), opacity: replaced ? 0 : 1}}/>
      <Img src={blurPage} style={{...position(0, 0, PAGE_RECT.width, PAGE_RECT.height), opacity: replaced ? 1 : 0}}/>
    </Photo>
    {seen('resize') && <Text x={112} y={969} width={864} size={35} color={MUTED} center>
      文件缩小，再放回原尺寸
    </Text>}
    {seen('control') && <Card y={1070} height={355} title="同一程序 · 同一设置">
      {seen('question') && <QuestionMarker countdown={countdown}>这回还能认出四十八吗？</QuestionMarker>}
    </Card>}
  </>;
}

function DigitBox({sourceX, width, ...attrs}) {
  return <Outline {...attrs}
    x={(sourceX - BODY_CROP.left) * BODY_SCALE} y={21 * BODY_SCALE}
    width={width * BODY_SCALE} height={41 * BODY_SCALE}/>;
}

function BlurResult({seen, blur}) {
  const [beforeValue, afterValue] = blur[2].split('4B');
  const answer = seen('reveal');
  return <>
    <Label>模糊输入 · 正文局部</Label>
    <Photo rect={BODY_RECT} data-blurred-input-detail>
      <Img src={blurPage} style={position(-BODY_CROP.left * BODY_SCALE, -BODY_CROP.top * BODY_SCALE,
        EXPORT_WIDTH * BODY_SCALE, EXPORT_HEIGHT * BODY_SCALE)}/>
      {seen('four') && !answer && <DigitBox sourceX={434} width={24} color={GREEN} data-input-digit-four/>}
      {answer && <DigitBox sourceX={458} width={28} data-input-digit-eight/>}
    </Photo>
    <Arrow y={694}/>
    <Card y={800} height={488} title="模糊图 OCR 输出" fill={SOFT} measured>
      {seen('title') && <>
        <Text data-output-line="1" y={900} size={42}>{blur[0]}</Text>
        <Text data-output-line="2" y={980} size={42} bold>{blur[1]}</Text>
      </>}
      {seen('focus') && <Text data-output-line="3" y={1060} size={42} bold>
        {beforeValue}<span style={{textDecoration: seen('four') && !answer ? `underline ${GREEN}` : 'none',
          textUnderlineOffset: 6}}>4</span>{answer ? <span data-result-reveal style={{position: 'relative'}}>
          B<Outline x={-4} y={-2} width={36} height={56} data-output-digit-b/>
        </span> : <span style={{display: 'inline-block', width: '0.78em', height: '0.88em',
          background: '#c9d3c4', verticalAlign: '-0.08em', borderRadius: 4}}/>}{afterValue}
      </Text>}
      {seen('last') && <Text data-output-line="4" y={1140} size={42}>{blur[3]}</Text>}
    </Card>
    {seen('original') && <Text y={1350} size={68} color={answer ? RUST : GREEN} bold center>
      {answer ? '48  →  4B' : '原图上的数字是 48'}
    </Text>}
  </>;
}

function Practice({seen, countdown, reveal}) {
  const answer = reveal && seen('reveal');
  const sourceVisible = reveal || seen('original');
  const scale = MEMBER_RECT.width / MEMBER_WIDTH;
  return <>
    {sourceVisible && <>
      <Label>《会员续费说明》· 原图</Label>
      <Photo src={memberPage} rect={MEMBER_RECT} data-practice-source>
        {answer && <Outline x={498 * scale} y={238 * scale}
          width={46 * scale} height={47 * scale} data-practice-reveal/>}
      </Photo>
    </>}
    {(reveal || seen('hypothesis')) && <Card y={872} height={180} title="假设识别结果" fill={WARM}
      data-practice-hypothesis>
      <Text y={941} size={40}>关闭自动续费后，到期时会自动扣费。</Text>
    </Card>}
    {(reveal || seen('user')) && <Card y={1082} height={180} title="用户问" data-practice-user>
      <Text y={1151} size={38}>我已经关了自动续费，到期还会扣费吗？</Text>
    </Card>}
    {(!reveal && seen('question') || reveal && !answer) &&
      <Card y={1292} height={150} title="哪个字决定了答案？" fill={SOFT}>
        <Text data-answer-pending y={1342} size={62} color={RUST} bold center>？</Text>
        {countdown !== null && <Text x={818} y={1349} width={107} size={43} color={RUST}
          center data-countdown={countdown}>{countdown}</Text>}
      </Card>}
    {answer && <Card y={1292} height={150} title={seen('answer') ? '按原图回答' : '对照原图'} fill={SOFT}>
      <Text y={1354} size={39} color={GREEN} bold>
        {seen('answer') ? '关闭自动续费后，到期时不会自动扣费。'
          : seen('reason') ? '少一个“不”，意思就反过来了。' : '“不会”的“不”'}
      </Text>
    </Card>}
    {reveal && seen('notes') && <>
      <Photo src={clearPage} rect={{left: 142, top: 1465, width: 130, height: 71}}/>
      <Photo src={memberPage} rect={{left: 292, top: 1465, width: 130, height: 62}}/>
      <Text x={450} y={1462} width={490} size={31} color={GREEN} bold>课程笔记 · 两页说明</Text>
    </>}
    {reveal && seen('next') && <Text x={450} y={1503} width={490} size={31} color={MUTED}>
      下一课 · 数据清洗与去重
    </Text>}
  </>;
}

export function Lesson11Visuals({shot, frame, cues, ocr}) {
  const {fps} = useVideoConfig();
  const seen = (name) => frame >= cues[name];
  const countdown = seen('hold') && frame < cues.hold + 4 * fps
    ? 4 - Math.floor((frame - cues.hold) / fps)
    : null;
  switch (shot) {
    case 4: return <ImageOnly seen={seen}/>;
    case 5: return <CleanOcr seen={seen} clear={ocr.clear}/>;
    case 6: return <BlurPrediction seen={seen} countdown={countdown}/>;
    case 7: return <BlurResult seen={seen} blur={ocr.blur}/>;
    case 11: return <Practice seen={seen} countdown={countdown} reveal={false}/>;
    case 12: return <Practice seen={seen} countdown={null} reveal/>;
    default: throw new Error(`Unsupported OCR sample shot: ${shot}`);
  }
}

export {Arrow, Card, Label, Outline, Photo, Text, position, clearPage, GREEN, LINE, MUTED, RUST,
  SHEET, SOFT, WARM};
