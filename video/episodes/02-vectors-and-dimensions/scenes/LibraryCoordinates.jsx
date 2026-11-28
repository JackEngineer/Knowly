import React from 'react';
import {Easing, Img, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import libraryIllustration from '../../../../lessons/02-vectors-and-dimensions/分镜/图书馆插画.png';

const ink = 'var(--k2-ink)';
const red = 'var(--k2-red)';
const green = 'var(--k2-green)';
const line = 'var(--k2-line)';
const paper = 'var(--k2-paper)';
const serif = 'var(--k2-serif)';
const sans = 'var(--k2-sans)';
const readingA = {right: 2, forward: 5, color: red};
const readingB = {right: 5, forward: 2, color: green};
const mapView = {x: 165, y: 515, step: 71};
const planeView = {x: 390, y: 407, step: 57};
const positiveTicks = [1, 2, 3, 4, 5, 6];
const negativeX = [-4, -3, -2, -1];
const negativeY = [-3, -2, -1];

const frameStyle = {
  border: `2px solid ${line}`,
  borderRadius: 8,
  background: '#fff8e94f',
  boxShadow: '0 8px 22px #533d2113',
  overflow: 'hidden',
};

function useSceneTime() {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return frame / fps;
}

function ramp(time, start, end) {
  return interpolate(time, [start, Math.max(start + 0.01, end)], [0, 1], {
    easing: Easing.inOut(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
}

const appear = (time, start) => ramp(time, start, start + 0.42);
const blend = (a, b, amount) => a + (b - a) * amount;

function Heading({topic, children}) {
  return <header className="k2-heading">
    <div>{topic}</div>
    <h1>{children}</h1>
  </header>;
}

function RuleStrip({children}) {
  return <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    gap: 12, height: 76, padding: '0 16px', fontSize: 33,
    borderTop: `2px solid ${line}`, borderBottom: `2px solid ${line}`, marginBottom: 17}}>
    {children}
  </div>;
}

function Arrowhead({x, y, direction, color = ink}) {
  const points = {
    right: `M${x - 15} ${y - 8} L${x} ${y} L${x - 15} ${y + 8}`,
    up: `M${x - 8} ${y + 15} L${x} ${y} L${x + 8} ${y + 15}`,
  };
  return <path d={points[direction]} fill="none" stroke={color} strokeWidth="3.8"
    strokeLinecap="round" strokeLinejoin="round"/>;
}

function Dot({x, y, color, radius = 10}) {
  return <circle cx={x} cy={y} r={radius} fill={color} stroke={paper} strokeWidth="3"/>;
}

function Grid({view, expansion = 0, emphasis = 0, floorplan = 0, origin = 1, signed = false}) {
  const {x, y, step} = view;
  const plotX = (index) => x + index * step;
  const plotY = (index) => y - index * step;
  const left = plotX(-4 * expansion);
  const bottom = plotY(-3 * expansion);
  const top = plotY(6);
  const right = plotX(6);
  const axisRight = right + 36;
  const axisTop = top - 33;
  const showNegative = (value, count) => Math.max(0, Math.min(1, (count * expansion + value + 0.6) / 0.6));
  return <g>
    <g fill="none" stroke={line} strokeWidth="1.6" opacity=".66">
      {positiveTicks.map((tick) => <React.Fragment key={tick}>
        <path d={`M${plotX(tick)} ${bottom} V${top}`}/>
        <path d={`M${left} ${plotY(tick)} H${right}`}/>
      </React.Fragment>)}
      {negativeX.map((tick) => <path key={tick} opacity={showNegative(tick, 4)}
        d={`M${plotX(tick)} ${bottom} V${top}`}/>)}
      {negativeY.map((tick) => <path key={tick} opacity={showNegative(tick, 3)}
        d={`M${left} ${plotY(tick)} H${right}`}/>)}
    </g>
    <g opacity={floorplan}>
      <path d={`M${x} ${y} V${top} H${right} V${y} H${x + 23}`} fill="none"
        stroke={green} strokeOpacity=".28" strokeWidth="3"/>
      <g fill={green} opacity=".12">
        <rect x={plotX(0.42)} y={plotY(5.65)} width={step * 0.47} height={step * 1.33} rx="5"/>
        <rect x={plotX(2.88)} y={plotY(5.65)} width={step * 0.47} height={step * 1.33} rx="5"/>
        <rect x={plotX(5.4)} y={plotY(5.65)} width={step * 0.45} height={step * 1.33} rx="5"/>
        <rect x={plotX(3)} y={plotY(2.88)} width={step * 0.47} height={step * 1.3} rx="5"/>
      </g>
    </g>
    <g fill="none" stroke={ink} strokeWidth="3.7" strokeLinecap="round">
      <path d={`M${left - 16 * expansion} ${y} H${axisRight}`}/>
      <path d={`M${x} ${bottom + 16 * expansion} V${axisTop}`}/>
    </g>
    <Arrowhead x={axisRight} y={y} direction="right"/>
    <Arrowhead x={x} y={axisTop} direction="up"/>
    <g fill={ink} fontSize="28" fontWeight="580">
      {positiveTicks.map((tick) => <React.Fragment key={tick}>
        <text x={plotX(tick)} y={y + 33} textAnchor="middle">{tick}</text>
        <text x={x - 23} y={plotY(tick) + 10} textAnchor="end">{tick}</text>
      </React.Fragment>)}
      {negativeX.map((tick) => <text key={tick} opacity={showNegative(tick, 4)}
        x={plotX(tick)} y={y + 33} textAnchor="middle">{tick}</text>)}
      {negativeY.map((tick) => <text key={tick} opacity={showNegative(tick, 3)}
        x={x - 23} y={plotY(tick) + 10} textAnchor="end">{tick}</text>)}
      <text x={signed ? x + 16 : x - 23} y={signed ? y - 13 : y + 33}
        textAnchor={signed ? 'start' : 'end'}>0</text>
    </g>
    <g fill={ink} fontSize="35" fontWeight="650">
      <text x={axisRight + 24} y={y + 12}>右</text>
      <text x={x + 24} y={axisTop + 9}>前</text>
    </g>
    <g fill={red} fontSize="32" fontWeight="740" opacity={emphasis}>
      <text x={axisRight + 65} y={y + 12}>+</text>
      <text x={x + 67} y={axisTop + 9}>+</text>
    </g>
    <Dot x={x} y={y} color={ink} radius={11}/>
    <text x={x} y={y + 79} textAnchor="middle" fontWeight="640" fontSize="32" fill={ink}
      opacity={origin}>入口</text>
  </g>;
}

function Route({view, reading, horizontal, vertical, label, opacity = 1, dashed = false}) {
  if (horizontal <= 0) return null;
  const {x, y, step} = view;
  const turnX = x + reading.right * step;
  const endY = y - reading.forward * step;
  const headX = blend(x, turnX, horizontal);
  const headY = blend(y, endY, vertical);
  return <g opacity={opacity}>
    <path d={`M${x} ${y} H${headX} V${headY}`} fill="none" stroke={reading.color}
      strokeWidth={dashed ? 8 : 10} strokeLinecap="round" strokeLinejoin="round"
      strokeDasharray={dashed ? '13 11' : undefined}/>
    <Dot x={headX} y={headY} color={reading.color} radius={vertical === 1 ? 13 : 11}/>
    <text x={turnX + 21} y={endY - 14} opacity={label} fill={reading.color}
      stroke={paper} strokeWidth="7" paintOrder="stroke" fontSize="43" fontWeight="730">
      ({reading.right}, {reading.forward})
    </text>
  </g>;
}

function Plot({children, label}) {
  return <div style={frameStyle}>
    <svg width="100%" height="622" viewBox="0 0 900 622" style={{display: 'block', fontFamily: sans}}
      role="img" aria-label={label}>
      {children}
    </svg>
  </div>;
}

function RouteCard({reading, opacity, horizontal, vertical, horizontalEmphasis, verticalEmphasis}) {
  return <div style={{opacity, minHeight: 117, padding: '9px 19px 14px',
    color: ink, background: '#eee0bd49', borderTop: `4px solid ${reading.color}`}}>
    <div style={{color: reading.color, font: `700 49px/1.18 ${serif}`}}>({reading.right}, {reading.forward})</div>
    <div style={{fontSize: 30, fontWeight: 600}}>
      <span style={{opacity: horizontal}}>向右 <strong style={{color: horizontalEmphasis ? reading.color : ink}}>{reading.right}</strong> 米</span>
      <span style={{opacity: vertical}}>，再往前 <strong style={{color: verticalEmphasis ? reading.color : ink}}>{reading.forward}</strong> 米</span>
    </div>
  </div>;
}

export function LibraryRoutes({timing}) {
  const now = useSceneTime();
  const ax = ramp(now, timing['right-a'] + 0.25, timing['forward-a'] - 0.07);
  const ay = ramp(now, timing['forward-a'] + 0.25, timing['pair-b'] - 0.12);
  const bx = ramp(now, timing['right-b'] + 0.25, timing['forward-b'] - 0.07);
  const by = ramp(now, timing['forward-b'] + 0.25, timing.different - 0.1);
  const firstRule = now >= timing['first-rule'] && now < timing['second-rule'];
  const secondRule = now >= timing['second-rule'] && now < timing.positive;
  const currentA = now < timing['pair-b'] || now >= timing.different;
  return <section>
    <Heading topic="图书馆平面图">数字换顺序，位置就变</Heading>
    <RuleStrip>
      <strong style={{opacity: appear(now, timing.entrance)}}>入口为起点</strong>
      <div style={{display: 'flex', gap: 20, fontSize: 29, fontWeight: 650}}>
        <span style={{opacity: appear(now, timing['first-rule']), color: firstRule ? red : ink}}>第 1 项左右</span>
        <span style={{opacity: appear(now, timing['second-rule']), color: secondRule ? red : ink}}>第 2 项前后</span>
      </div>
    </RuleStrip>
    <Plot label="同一张地图从图书馆入口到右二前五、右五前二两个位置">
      <Grid view={mapView} floorplan={0.8} origin={appear(now, timing.entrance)}
        emphasis={appear(now, timing.positive) * (1 - appear(now, timing['pair-a']))}/>
      <Route view={mapView} reading={readingA} horizontal={ax} vertical={ay}
        label={ramp(ay, 0.82, 1)} opacity={currentA ? 1 : 0.8}/>
      <Route view={mapView} reading={readingB} horizontal={bx} vertical={by}
        label={ramp(by, 0.82, 1)} dashed/>
      <Dot x={mapView.x} y={mapView.y} color={ink} radius={11}/>
    </Plot>
    <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22, marginTop: 20}}>
      <RouteCard reading={readingA} opacity={appear(now, timing['pair-a'])}
        horizontal={appear(now, timing['right-a'])}
        vertical={appear(now, timing['forward-a'])}
        horizontalEmphasis={ax > 0 && ax < 1} verticalEmphasis={ay > 0 && ay < 1}/>
      <RouteCard reading={readingB} opacity={appear(now, timing['pair-b'])}
        horizontal={appear(now, timing['right-b'])}
        vertical={appear(now, timing['forward-b'])}
        horizontalEmphasis={bx > 0 && bx < 1} verticalEmphasis={by > 0 && by < 1}/>
    </div>
  </section>;
}

const morePoints = [[1.1, 3.32], [4.25, 4.3], [3, -2], [-3, -1.8], [-1.45, 1.25]];

export function CoordinatePlane({timing}) {
  const now = useSceneTime();
  const spread = ramp(now, timing.free + 0.3, timing.point - 0.15);
  const focus = ramp(now, timing.point + 0.2, timing.plane - 0.1);
  const view = Object.fromEntries(Object.keys(mapView)
    .map((key) => [key, blend(mapView[key], planeView[key], spread)]));
  const px = (right) => view.x + right * view.step;
  const py = (forward) => view.y - forward * view.step;
  const sampleX = px(-2);
  const sampleY = py(3);
  return <section>
    <Heading topic="从地图到平面">什么是二维向量空间？</Heading>
    <RuleStrip>
      <strong>左右、前后都可取值</strong>
      <span style={{fontSize: 29}}>坐标示意</span>
    </RuleStrip>
    <Plot label="坐标平面包括正值与负值，仍保留右二前五和右五前二两个落点">
      <Grid view={view} expansion={spread} floorplan={0.8 * (1 - spread)} origin={1 - spread} signed/>
      {[readingA, readingB].map(({right, forward, color}, index) => <React.Fragment key={color}>
        <Route view={view} reading={{right, forward, color}} horizontal={1} vertical={1}
          label={0} opacity={1 - spread} dashed={index === 1}/>
        <Dot x={px(right)} y={py(forward)} color={color} radius={11}/>
        <text x={px(right) + 20 - (index === 1 ? 15 * spread : 0)}
          y={py(forward) - 17} fill={color} stroke={paper} strokeWidth="6" paintOrder="stroke"
          fontSize="40" fontWeight="730">({right}, {forward})</text>
      </React.Fragment>)}
      <g opacity={focus}>
        <path d={`M${sampleX} ${view.y} V${sampleY} H${view.x}`} fill="none" stroke={green}
          strokeWidth="3" strokeOpacity=".65" strokeDasharray="7 8"/>
        <Dot x={sampleX} y={sampleY} color={green} radius={13}/>
        <text x={sampleX - 25} y={sampleY - 20} textAnchor="end" fill={green}
          stroke={paper} strokeWidth="6" paintOrder="stroke" fontSize="41" fontWeight="740">(−2, 3)</text>
      </g>
      {morePoints.map(([right, forward], index) =>
        <g key={right} opacity={appear(now, timing.plane + 0.09 * index)}>
          <Dot x={px(right)} y={py(forward)} color="#747d67" radius={8}/>
        </g>)}
    </Plot>
    <div style={{opacity: appear(now, timing.point + 0.3), marginTop: 26, textAlign: 'center',
      font: `700 43px/1.22 ${serif}`}}>每组坐标，都能在平面上标出一个点</div>
  </section>;
}

const floorOrigin = {x: 122, y: 389};
function locate(right, forward, height) {
  return {
    x: floorOrigin.x + 67 * right + 30 * forward,
    y: floorOrigin.y - 33 * forward - 54 * height,
  };
}

function HeightPlot({base, height, motion, readable, axis}) {
  const ground = locate(2, 5, 0);
  const raised = locate(2, 5, 3 * motion);
  const turn = locate(2, 0, 0);
  const across = locate(7, 0, 0);
  const ahead = locate(0, 6, 0);
  const farCorner = locate(7, 6, 0);
  const active = [ink, ink, ink].map((color, index) => axis === index ? red : color);
  return <div style={{...frameStyle, opacity: base}}>
    <svg viewBox="0 0 900 445" width="100%" height="445" role="img"
      aria-label="三维坐标示意，地面上的右二前五与正上方三米的书架共享水平坐标"
      style={{display: 'block', fontFamily: sans}}>
      <path d={`M${floorOrigin.x} ${floorOrigin.y} L${across.x} ${across.y} L${farCorner.x} ${farCorner.y}
        L${ahead.x} ${ahead.y} Z`} fill="#e2e2ca3b" stroke={line} strokeWidth="2.5"/>
      <path d={`M${floorOrigin.x} ${floorOrigin.y} H655`} fill="none" stroke={active[0]} strokeWidth="3.8"/>
      <Arrowhead x={655} y={floorOrigin.y} direction="right" color={active[0]}/>
      <path d={`M${floorOrigin.x} ${floorOrigin.y} L${ahead.x} ${ahead.y}
        M${ahead.x - 17} ${ahead.y + 5} L${ahead.x} ${ahead.y} L${ahead.x - 3} ${ahead.y + 17}`}
        fill="none" stroke={active[1]} strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round"/>
      <g opacity={height}>
        <path d={`M${floorOrigin.x} ${floorOrigin.y} V54`} fill="none" stroke={active[2]} strokeWidth="3.8"/>
        <Arrowhead x={floorOrigin.x} y={54} direction="up" color={active[2]}/>
        <text x={floorOrigin.x - 23} y="41" textAnchor="middle" fill={active[2]} fontSize="34"
          fontWeight="650">高度</text>
      </g>
      <text x="680" y={floorOrigin.y + 13} fill={active[0]} fontSize="34" fontWeight="650">左右</text>
      <text x={ahead.x - 19} y={ahead.y - 15} textAnchor="end" fill={active[1]} fontSize="34"
        fontWeight="650">前后</text>
      <path d={`M${floorOrigin.x} ${floorOrigin.y} H${turn.x} L${ground.x} ${ground.y}`}
        fill="none" stroke={green} strokeWidth="4.5" strokeLinecap="round" strokeDasharray="8 8"/>
      <Dot x={floorOrigin.x} y={floorOrigin.y} color={ink} radius={10}/>
      <text x={floorOrigin.x - 24} y={floorOrigin.y + 34} fill={ink} fontSize="27">0</text>
      <Dot x={ground.x} y={ground.y} color={green} radius={13}/>
      <text x={ground.x + 30} y={ground.y + 16} opacity={1 - height}
        fill={green} fontSize="43" fontWeight="720">(2, 5)</text>
      <text x={ground.x + 30} y={ground.y + 16} opacity={height}
        fill={green} fontSize="43" fontWeight="720">(2, 5, 0)</text>
      <g opacity={height}>
        <path d={`M${ground.x} ${ground.y} V${raised.y}`}
          fill="none" stroke={red} strokeWidth="6" strokeDasharray="9 8" strokeLinecap="round"/>
        <Dot x={ground.x} y={raised.y} color={red} radius={12}/>
        <text x={ground.x + 29} y={raised.y + 14} opacity={readable} fill={red}
          fontSize="45" fontWeight="750">(2, 5, 3)</text>
        <text x={ground.x + 31} y={blend(ground.y, raised.y, 0.5) + 11} opacity={readable}
          fill={red} fontSize="33" fontWeight="650">离地 3 米</text>
      </g>
    </svg>
  </div>;
}

export function LibraryHeight({timing}) {
  const now = useSceneTime();
  const base = appear(now, timing.upstairs + 0.55);
  const height = appear(now, timing.height);
  const raise = ramp(now, timing.height + 0.38, timing.axes - 0.34);
  const axisStarts = [0.59, 0.73, 0.86].map((beat) => blend(timing.axes, timing.three, beat));
  const axis = now < timing.three ? axisStarts.findLastIndex((start) => now >= start) : -1;
  return <section>
    <Heading topic="第三个坐标">楼上的书架怎么找？</Heading>
    <div style={{height: 283, display: 'grid', placeItems: 'center', margin: '-12px 0 7px'}}>
      <Img src={libraryIllustration} style={{width: 515, height: 312, objectFit: 'contain',
        opacity: appear(now, Math.max(0, timing.upstairs - 0.2)), mixBlendMode: 'multiply',
        maskImage: 'radial-gradient(ellipse, black 47%, transparent 75%)'}}/>
    </div>
    <RuleStrip>
      <strong style={{opacity: height}}>第 3 项记录离地高度</strong>
      <span style={{fontSize: 28, opacity: base}}>坐标示意</span>
    </RuleStrip>
    <HeightPlot base={base} height={height} motion={raise} readable={ramp(raise, 0.72, 1)} axis={axis}/>
    <div style={{display: 'flex', justifyContent: 'center', alignItems: 'baseline', gap: 25,
      marginTop: 20, fontSize: 34, fontWeight: 630, color: ink}}>
      {['左右', '前后', '高度'].map((name, index) => <span key={name}
        style={{opacity: appear(now, axisStarts[index]), color: axis === index ? red : ink}}>
        {index ? '·　' : ''}{name}
      </span>)}
      <strong style={{opacity: appear(now, timing.three), color: red,
        font: `700 42px/1 ${serif}`}}>3 个维度</strong>
    </div>
  </section>;
}
