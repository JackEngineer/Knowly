import React, {useLayoutEffect, useRef} from 'react';
import {continueRender, delayRender} from 'remotion';
import * as THREE from 'three';
import {C, clamp, mono, springProgress} from './MotionWidgets';

/**
 * HNSW 四层空间规格表（从顶层高铁枢纽到底层全量精细近邻网）。
 * searchRadius 逐层收敛，直观呈现跳表式范围收紧。
 */
export const LAYER_SPECS = [
  {
    level: 3,
    y: 3.05,
    title: 'Layer 3 · 高铁枢纽',
    nodesText: '~5 节点',
    colorHex: '#b84325',
    slabHex: '#f6ddd3',
    edgeHex: '#c65a3c',
    searchRadius: 2.15,
    nodeRadius: 0.205,
  },
  {
    level: 2,
    y: 1.02,
    title: 'Layer 2 · 城际快线',
    nodesText: '~78 节点',
    colorHex: '#c47b19',
    slabHex: '#f8ead0',
    edgeHex: '#cf8e32',
    searchRadius: 1.35,
    nodeRadius: 0.145,
  },
  {
    level: 1,
    y: -1.02,
    title: 'Layer 1 · 市内地铁',
    nodesText: '~1,250 节点',
    colorHex: '#17685c',
    slabHex: '#dceee6',
    edgeHex: '#2b8879',
    searchRadius: 0.84,
    nodeRadius: 0.105,
  },
  {
    level: 0,
    y: -3.05,
    title: 'Layer 0 · 街道步行',
    nodesText: '20,000 全量',
    colorHex: '#203c34',
    slabHex: '#e4ece7',
    edgeHex: '#4c6b60',
    searchRadius: 0.50,
    nodeRadius: 0.068,
  },
];

const LAYER_BY_LEVEL = Object.fromEntries(LAYER_SPECS.map(spec => [spec.level, spec]));
const SLAB_W = 8.8;
const SLAB_D = 5.3;

/** 确定性伪随机数生成器（Mulberry32），确保任意帧与重渲染节点坐标恒定一致 */
function createSeededRng(seed) {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 构建满足 HNSW 跨层同坐标不变量（maxLayer >= L 的节点在 0..L 每层拥有完全相同的 x, z）的确定性节点集：
 * - Layer 3: 5 个枢纽节点
 * - Layer 2: 22 个代表节点（含 L3 的 5 个）
 * - Layer 1: 58 个代表节点（含 L2 的 22 个）
 * - Layer 0: 152 个密集节点（含 L1 的 58 个）
 */
function buildHnswNodes() {
  const nodes = [
    // Layer 3：5 个顶层长程枢纽
    {id: 'L3_0', x: -3.55, z: -0.45, maxLayer: 3, role: 'entry'},
    {id: 'L3_1', x: -0.35, z: -1.28, maxLayer: 3, role: 'pivot'},
    {id: 'L3_2', x: 2.28, z: -0.32, maxLayer: 3, role: 'pivot'},
    {id: 'L3_3', x: -2.05, z: 1.52, maxLayer: 3, role: 'background'},
    {id: 'L3_4', x: 0.68, z: 1.68, maxLayer: 3, role: 'background'},

    // Layer 2：搜索路径中转枢纽
    {id: 'L2_0', x: 3.28, z: 0.52, maxLayer: 2, role: 'pivot'},

    // Layer 1：目标片区核心入口枢纽
    {id: 'L1_0', x: 2.78, z: 1.30, maxLayer: 1, role: 'pivot'},

    // Layer 0：黄金目标近邻与局部距离比对候选簇
    {id: 'L0_TARGET', x: 3.44, z: 1.58, maxLayer: 0, role: 'target'},
    {id: 'L0_NB_0', x: 2.26, z: 1.04, maxLayer: 0, role: 'neighbor'},
    {id: 'L0_NB_1', x: 2.50, z: 1.84, maxLayer: 0, role: 'neighbor'},
    {id: 'L0_NB_2', x: 3.12, z: 0.88, maxLayer: 0, role: 'neighbor'},
    {id: 'L0_NB_3', x: 3.74, z: 1.12, maxLayer: 0, role: 'neighbor'},
    {id: 'L0_NB_4', x: 3.10, z: 1.94, maxLayer: 0, role: 'neighbor'},
  ];

  const rng = createSeededRng(20261902);
  const samplePoints = (count, maxLayer, minDist, prefix) => {
    let added = 0;
    let guard = 0;
    while (added < count && guard < 12000) {
      guard += 1;
      const x = (rng() * 2 - 1) * 3.95;
      const z = (rng() * 2 - 1) * 2.22;
      let tooClose = false;
      for (let i = 0; i < nodes.length; i += 1) {
        const dx = nodes[i].x - x;
        const dz = nodes[i].z - z;
        if (dx * dx + dz * dz < minDist * minDist) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) {
        nodes.push({
          id: `${prefix}_${added + 1}`,
          x: Number(x.toFixed(3)),
          z: Number(z.toFixed(3)),
          maxLayer,
          role: 'background',
        });
        added += 1;
      }
    }
  };

  // L2 补齐至 22 个，L1 补齐至 58 个，L0 补齐至 152 个
  samplePoints(16, 2, 0.92, 'L2_BG');
  samplePoints(35, 1, 0.56, 'L1_BG');
  samplePoints(88, 0, 0.33, 'L0_BG');

  return nodes;
}

export const HNSW_NODES = buildHnswNodes();
const NODE_BY_ID = Object.fromEntries(HNSW_NODES.map(n => [n.id, n]));

/**
 * 表驱动的跨层搜索轨迹段：全部由 Shot 02 口播锚点驱动，零硬编码零帧抢跑。
 */
export const SEARCH_SEGMENTS = [
  {
    id: 'l3-hop-1',
    kind: 'hop',
    fromNodeId: 'L3_0',
    toNodeId: 'L3_1',
    fromLayer: 3,
    toLayer: 3,
    startAnchor: 'layer3',
    startOffset: 18,
    endAnchor: 'jumpRegion',
    endOffset: -6,
    colorHex: '#c84320',
    archHeight: 0.42,
  },
  {
    id: 'l3-hop-2',
    kind: 'hop',
    fromNodeId: 'L3_1',
    toNodeId: 'L3_2',
    fromLayer: 3,
    toLayer: 3,
    startAnchor: 'jumpRegion',
    startOffset: 0,
    endAnchor: 'layer21',
    endOffset: -20,
    colorHex: '#dc5628',
    archHeight: 0.40,
  },
  {
    id: 'descend-3-2',
    kind: 'descend',
    fromNodeId: 'L3_2',
    toNodeId: 'L3_2',
    fromLayer: 3,
    toLayer: 2,
    startAnchor: 'layer21',
    startOffset: 0,
    endAnchor: 'layer21',
    endOffset: 28,
    colorHex: '#d48317',
    archHeight: 0,
  },
  {
    id: 'l2-hop-1',
    kind: 'hop',
    fromNodeId: 'L3_2',
    toNodeId: 'L2_0',
    fromLayer: 2,
    toLayer: 2,
    startAnchor: 'layer21',
    startOffset: 30,
    endAnchor: 'layer21',
    endOffset: 76,
    colorHex: '#c47b19',
    archHeight: 0.28,
  },
  {
    id: 'descend-2-1',
    kind: 'descend',
    fromNodeId: 'L2_0',
    toNodeId: 'L2_0',
    fromLayer: 2,
    toLayer: 1,
    startAnchor: 'narrowDown',
    startOffset: 0,
    endAnchor: 'narrowDown',
    endOffset: 16,
    colorHex: '#1b8573',
    archHeight: 0,
  },
  {
    id: 'l1-hop-1',
    kind: 'hop',
    fromNodeId: 'L2_0',
    toNodeId: 'L1_0',
    fromLayer: 1,
    toLayer: 1,
    startAnchor: 'narrowDown',
    startOffset: 17,
    endAnchor: 'narrowDown',
    endOffset: 34,
    colorHex: '#17685c',
    archHeight: 0.22,
  },
  {
    id: 'descend-1-0',
    kind: 'descend',
    fromNodeId: 'L1_0',
    toNodeId: 'L1_0',
    fromLayer: 1,
    toLayer: 0,
    startAnchor: 'layer0',
    startOffset: 0,
    endAnchor: 'layer0',
    endOffset: 20,
    colorHex: '#0e7d6a',
    archHeight: 0,
  },
  {
    id: 'l0-hop-target',
    kind: 'hop',
    fromNodeId: 'L1_0',
    toNodeId: 'L0_TARGET',
    fromLayer: 0,
    toLayer: 0,
    startAnchor: 'layer0',
    startOffset: 34,
    endAnchor: 'layer0',
    endOffset: 56,
    colorHex: '#e59a12',
    archHeight: 0.16,
  },
];

/** 为指定层构建确定性的无向小世界近邻边集合，并强制包含实际搜索路径边 */
function buildEdgesForLayer(level) {
  const layerNodes = HNSW_NODES.filter(n => n.maxLayer >= level);
  const edgeMap = new Map();
  const addEdge = (a, b) => {
    if (!a || !b || a.id === b.id) return;
    const key = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
    if (!edgeMap.has(key)) edgeMap.set(key, [a, b]);
  };

  if (level === 3) {
    // 顶层 5 枢纽长程高速网
    addEdge(NODE_BY_ID.L3_0, NODE_BY_ID.L3_1);
    addEdge(NODE_BY_ID.L3_1, NODE_BY_ID.L3_2);
    addEdge(NODE_BY_ID.L3_0, NODE_BY_ID.L3_3);
    addEdge(NODE_BY_ID.L3_3, NODE_BY_ID.L3_4);
    addEdge(NODE_BY_ID.L3_1, NODE_BY_ID.L3_4);
    addEdge(NODE_BY_ID.L3_4, NODE_BY_ID.L3_2);
    addEdge(NODE_BY_ID.L3_3, NODE_BY_ID.L3_1);
  } else {
    const k = level === 2 ? 3 : level === 1 ? 3 : 4;
    const maxDist = level === 2 ? 3.8 : level === 1 ? 2.1 : 1.25;
    for (let i = 0; i < layerNodes.length; i += 1) {
      const src = layerNodes[i];
      const ranked = [];
      for (let j = 0; j < layerNodes.length; j += 1) {
        if (i === j) continue;
        const dst = layerNodes[j];
        const dist = Math.hypot(src.x - dst.x, src.z - dst.z);
        if (dist <= maxDist) ranked.push({dst, dist});
      }
      ranked.sort((a, b) => a.dist - b.dist);
      for (let m = 0; m < Math.min(k, ranked.length); m += 1) {
        addEdge(src, ranked[m].dst);
      }
    }
  }

  // 确保搜索跳跃边与底层候选检测边必然存在于图拓扑中
  for (const seg of SEARCH_SEGMENTS) {
    if (seg.kind === 'hop' && seg.fromLayer === level) {
      addEdge(NODE_BY_ID[seg.fromNodeId], NODE_BY_ID[seg.toNodeId]);
    }
  }
  if (level === 0) {
    const pivot0 = NODE_BY_ID.L1_0;
    for (const n of HNSW_NODES) {
      if (n.role === 'neighbor' || n.role === 'target') {
        addEdge(pivot0, n);
      }
    }
  }

  return Array.from(edgeMap.values());
}

const LAYER_EDGES = Object.fromEntries(LAYER_SPECS.map(s => [s.level, buildEdgesForLayer(s.level)]));

const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / Math.max(1e-5, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

/** 计算某一段搜索轨迹在当前帧的推进进度 [0, 1] */
function getSegmentProgress(seg, frame, events) {
  const startF = (events[seg.startAnchor] ?? 0) + seg.startOffset;
  const endF = (events[seg.endAnchor] ?? startF + 24) + seg.endOffset;
  const span = Math.max(6, endF - startF);
  return smoothstep(startF, startF + span, frame);
}

/** 为轨迹段生成静态 3D 曲线（层内跳跃采用微拱抛物线，跨层下钻采用垂直直线） */
function buildSegmentCurve(seg) {
  const fromNode = NODE_BY_ID[seg.fromNodeId];
  const toNode = NODE_BY_ID[seg.toNodeId];
  const y1 = LAYER_BY_LEVEL[seg.fromLayer].y + 0.08;
  const y2 = LAYER_BY_LEVEL[seg.toLayer].y + 0.08;
  const p1 = new THREE.Vector3(fromNode.x, y1, fromNode.z);
  const p2 = new THREE.Vector3(toNode.x, y2, toNode.z);
  if (seg.kind === 'descend') {
    return new THREE.LineCurve3(p1, p2);
  }
  const mid = new THREE.Vector3(
    (p1.x + p2.x) * 0.5,
    Math.max(y1, y2) + seg.archHeight,
    (p1.z + p2.z) * 0.5
  );
  return new THREE.QuadraticBezierCurve3(p1, mid, p2);
}

/**
 * 摄像机确定性运镜函数：
 * 在 31.3s（939 帧）内平滑水平环绕约 22°，并随探针从顶层向底层目标簇推进而轻柔下移焦点，
 * 同时将四层沙盘稳稳框在左侧 74% 视野内，把右侧留给高清 2D HUD 层级标签。
 */
function applyCameraChoreography(camera, frame, fps, events, width, height) {
  const totalFrames = 938;
  const u = clamp(frame / totalFrames, 0, 1);
  const easeU = u * u * (3 - 2 * u);

  const pL21 = springProgress(frame, events.layer21 ?? 680, fps);
  const pNarrow = springProgress(frame, events.narrowDown ?? 795, fps);
  const pL0 = springProgress(frame, events.layer0 ?? 838, fps);
  const descentTrack = 0.34 * pL21 + 0.33 * pNarrow + 0.33 * pL0;

  // 水平方位角从 -14.5° 平滑环绕 +22° 至 +7.5°
  const azimuthDeg = -14.5 + 22.0 * easeU;
  const elevationDeg = 22.5 - 3.2 * descentTrack;
  const radius = 17.6 - 1.35 * descentTrack;

  const az = (azimuthDeg * Math.PI) / 180;
  const el = (elevationDeg * Math.PI) / 180;

  // 焦点偏右（+1.42 ~ +1.68），使 3D 层板自然居左、右侧 HUD 铭牌绝不挤压裁切
  const targetX = 1.42 + 0.24 * descentTrack;
  const targetY = 0.14 - 0.52 * descentTrack;
  const targetZ = 0.05 + 0.22 * descentTrack;

  const horiz = radius * Math.cos(el);
  camera.aspect = width / height;
  camera.fov = 33.5;
  camera.near = 0.5;
  camera.far = 60;
  camera.position.set(
    targetX + horiz * Math.sin(az),
    targetY + radius * Math.sin(el),
    targetZ + horiz * Math.cos(az)
  );
  camera.lookAt(targetX, targetY, targetZ);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}

const TUBULAR_SEGMENTS = 80;
const RADIAL_SEGMENTS = 12;
const INDICES_PER_RING = RADIAL_SEGMENTS * 6;

/** 创建层板内部刻度网格几何体 */
function createSlabGridGeometry(w, d, cols = 8, rows = 5) {
  const positions = [];
  const hw = w * 0.5;
  const hd = d * 0.5;
  for (let i = 1; i < cols; i += 1) {
    const x = -hw + (w * i) / cols;
    positions.push(x, 0, -hd, x, 0, hd);
  }
  for (let j = 1; j < rows; j += 1) {
    const z = -hd + (d * j) / rows;
    positions.push(-hw, 0, z, hw, 0, z);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

/** 模块级持久化单例渲染引擎，避免 Remotion 多帧渲染产生 WebGL 上下文泄漏 */
let sharedEngine = null;

function getSharedEngine(width, height) {
  if (!sharedEngine) {
    const canvas = document.createElement('canvas');
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(2);
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(33.5, width / height, 0.5, 60);

    // 三点建筑沙盘布光：温润高对比且保留球体清晰高光反射
    const ambient = new THREE.AmbientLight(0xfffaf0, 1.55);
    const hemi = new THREE.HemisphereLight(0xfffdf8, 0xd7cebe, 0.85);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.85);
    keyLight.position.set(8.5, 14.5, 11.0);
    const rimLight = new THREE.DirectionalLight(0xd9f2ea, 0.75);
    rimLight.position.set(-10.0, 6.0, -8.5);
    const probeLight = new THREE.PointLight(0xffb340, 0, 5.2, 1.0);
    scene.add(ambient, hemi, keyLight, rimLight, probeLight);

    // 共享基础几何体
    const unitSphereGeo = new THREE.SphereGeometry(1, 20, 16);
    const slabBoxGeo = new THREE.BoxGeometry(SLAB_W, 0.10, SLAB_D);
    const slabEdgesGeo = new THREE.EdgesGeometry(slabBoxGeo);
    const slabGridGeo = createSlabGridGeometry(SLAB_W, SLAB_D, 8, 5);
    const collarRingGeo = new THREE.RingGeometry(0.065, 0.125, 24);
    collarRingGeo.rotateX(-Math.PI / 2);

    // 1. 构建四层玻璃/暖纸层板、网格、层内边与各层节点球体
    const layerGroups = {};
    for (const spec of LAYER_SPECS) {
      const group = new THREE.Group();
      group.position.y = spec.y;

      const slabMat = new THREE.MeshPhongMaterial({
        color: new THREE.Color(spec.slabHex),
        specular: new THREE.Color('#ffffff'),
        shininess: 65,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      const slabMesh = new THREE.Mesh(slabBoxGeo, slabMat);

      const borderMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(spec.colorHex),
        transparent: true,
        opacity: 0.55,
      });
      const borderLines = new THREE.LineSegments(slabEdgesGeo, borderMat);

      const gridMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(spec.edgeHex),
        transparent: true,
        opacity: 0.16,
      });
      const gridLines = new THREE.LineSegments(slabGridGeo, gridMat);
      gridLines.position.y = 0.054;

      group.add(slabMesh, borderLines, gridLines);

      // 层内小世界网络连线（拆分为局部搜索口袋与外围 99% 区域以便在精搜时形成明暗对比）
      const edges = LAYER_EDGES[spec.level];
      const pocketPositions = [];
      const outerPositions = [];
      const yEdge = 0.064;
      for (const [a, b] of edges) {
        const inPocket =
          spec.level === 0 &&
          Math.hypot((a.x + b.x) * 0.5 - 3.05, (a.z + b.z) * 0.5 - 1.38) < 1.35;
        const targetArr = inPocket ? pocketPositions : outerPositions;
        targetArr.push(a.x, yEdge, a.z, b.x, yEdge, b.z);
      }

      const outerEdgeGeo = new THREE.BufferGeometry();
      outerEdgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(outerPositions, 3));
      const outerEdgeMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(spec.edgeHex),
        transparent: true,
        opacity: 0.25,
      });
      const outerEdgeLines = new THREE.LineSegments(outerEdgeGeo, outerEdgeMat);
      group.add(outerEdgeLines);

      let pocketEdgeLines = null;
      let pocketEdgeMat = null;
      if (pocketPositions.length > 0) {
        const pocketEdgeGeo = new THREE.BufferGeometry();
        pocketEdgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(pocketPositions, 3));
        pocketEdgeMat = new THREE.LineBasicMaterial({
          color: new THREE.Color('#0f8a73'),
          transparent: true,
          opacity: 0.3,
        });
        pocketEdgeLines = new THREE.LineSegments(pocketEdgeGeo, pocketEdgeMat);
        group.add(pocketEdgeLines);
      }

      // Layer 3 枢纽长程边额外叠加立体细连杆，强化顶层稀疏骨干质感
      const hubStrutMats = [];
      if (spec.level === 3) {
        for (const [a, b] of edges) {
          const pA = new THREE.Vector3(a.x, 0.07, a.z);
          const pB = new THREE.Vector3(b.x, 0.07, b.z);
          const dir = new THREE.Vector3().subVectors(pB, pA);
          const len = dir.length();
          const strutGeo = new THREE.CylinderGeometry(0.022, 0.022, len, 8);
          const strutMat = new THREE.MeshPhongMaterial({
            color: new THREE.Color('#c85a3b'),
            emissive: new THREE.Color('#7a2410'),
            emissiveIntensity: 0.2,
            transparent: true,
            opacity: 0.42,
          });
          const strut = new THREE.Mesh(strutGeo, strutMat);
          strut.position.copy(pA).add(pB).multiplyScalar(0.5);
          strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
          group.add(strut);
          hubStrutMats.push(strutMat);
        }
      }

      // Layer 0 局部精搜聚光圆盘（直观区分明亮搜索小口袋 vs 99% 未触达暗区）
      let pocketDiscMat = null;
      let pocketRingMat = null;
      if (spec.level === 0) {
        const discGeo = new THREE.CircleGeometry(1.22, 40);
        discGeo.rotateX(-Math.PI / 2);
        pocketDiscMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color('#fff1b8'),
          transparent: true,
          opacity: 0,
          depthWrite: false,
        });
        const discMesh = new THREE.Mesh(discGeo, pocketDiscMat);
        discMesh.position.set(3.05, 0.058, 1.40);

        const pRingGeo = new THREE.RingGeometry(1.18, 1.26, 48);
        pRingGeo.rotateX(-Math.PI / 2);
        pocketRingMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color('#14836f'),
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const pRingMesh = new THREE.Mesh(pRingGeo, pocketRingMat);
        pRingMesh.position.set(3.05, 0.062, 1.40);
        group.add(discMesh, pRingMesh);
      }

      // 该层可见的所有 3D 节点球体（严格满足 maxLayer >= spec.level 同 x, z 坐标）
      const nodeEntries = [];
      const visibleNodes = HNSW_NODES.filter(n => n.maxLayer >= spec.level);
      for (const node of visibleNodes) {
        const isRouteKey = node.role === 'entry' || node.role === 'pivot' || node.role === 'target';
        const mat = new THREE.MeshPhongMaterial({
          color: new THREE.Color(spec.colorHex),
          emissive: new THREE.Color('#000000'),
          specular: new THREE.Color('#ffffff'),
          shininess: isRouteKey ? 95 : 55,
          transparent: true,
          opacity: 0.85,
        });
        const mesh = new THREE.Mesh(unitSphereGeo, mat);
        const baseR =
          node.role === 'target' && spec.level === 0
            ? 0.16
            : node.role === 'entry' && spec.level === 3
              ? 0.24
              : spec.nodeRadius;
        mesh.position.set(node.x, 0.075 + baseR * 0.45, node.z);
        mesh.scale.setScalar(baseR);
        group.add(mesh);

        const inLocalPocket =
          spec.level === 0 && Math.hypot(node.x - 3.05, node.z - 1.40) < 1.32;
        nodeEntries.push({node, mesh, mat, baseR, inLocalPocket});
      }

      scene.add(group);
      layerGroups[spec.level] = {
        spec,
        group,
        slabMat,
        borderMat,
        gridMat,
        outerEdgeMat,
        pocketEdgeMat,
        pocketEdgeLines,
        hubStrutMats,
        pocketDiscMat,
        pocketRingMat,
        nodeEntries,
      };
    }

    // 2. 构建跨层同坐标垂直 3D 电梯光柱（CylinderGeometry），连接 Layer 0..maxLayer
    const elevatorPillars = [];
    const yBottom = LAYER_BY_LEVEL[0].y + 0.06;
    for (const node of HNSW_NODES) {
      if (node.maxLayer < 1) continue;
      const yTop = LAYER_BY_LEVEL[node.maxLayer].y + 0.06;
      const heightSpan = yTop - yBottom;
      const isHero = node.role === 'entry' || node.role === 'pivot';
      const radius = isHero ? 0.036 : node.maxLayer >= 2 ? 0.018 : 0.012;
      const cylGeo = new THREE.CylinderGeometry(radius, radius, heightSpan, isHero ? 14 : 8);
      const cylMat = new THREE.MeshPhongMaterial({
        color: new THREE.Color(isHero ? '#d48317' : '#6c8d82'),
        emissive: new THREE.Color(isHero ? '#9a4b08' : '#1b3830'),
        emissiveIntensity: isHero ? 0.35 : 0.1,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const pillar = new THREE.Mesh(cylGeo, cylMat);
      pillar.position.set(node.x, (yTop + yBottom) * 0.5, node.z);
      scene.add(pillar);

      // 核心跳表电梯柱在穿过各层层板处增加精致金属光圈垫片
      const collars = [];
      if (isHero) {
        for (let lv = 0; lv <= node.maxLayer; lv += 1) {
          const cMat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(LAYER_BY_LEVEL[lv].colorHex),
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          const cMesh = new THREE.Mesh(collarRingGeo, cMat);
          cMesh.position.set(node.x, LAYER_BY_LEVEL[lv].y + 0.062, node.z);
          scene.add(cMesh);
          collars.push(cMat);
        }
      }

      elevatorPillars.push({node, isHero, cylMat, collars});
    }

    // 3. 构建 8 段发光 3D 搜索轨迹管道（核心实心管 + 柔光外罩管，通过 setDrawRange 零分配生长）
    const segmentTubes = SEARCH_SEGMENTS.map(seg => {
      const curve = buildSegmentCurve(seg);
      const coreRadius = seg.kind === 'descend' ? 0.062 : 0.058;
      const haloRadius = seg.kind === 'descend' ? 0.115 : 0.105;

      const coreGeo = new THREE.TubeGeometry(curve, TUBULAR_SEGMENTS, coreRadius, RADIAL_SEGMENTS, false);
      const haloGeo = new THREE.TubeGeometry(curve, TUBULAR_SEGMENTS, haloRadius, RADIAL_SEGMENTS, false);
      coreGeo.setDrawRange(0, 0);
      haloGeo.setDrawRange(0, 0);

      const coreMat = new THREE.MeshPhongMaterial({
        color: new THREE.Color(seg.colorHex),
        emissive: new THREE.Color(seg.colorHex),
        emissiveIntensity: 0.65,
        specular: new THREE.Color('#ffffff'),
        shininess: 90,
        transparent: true,
        opacity: 0.96,
      });
      const haloMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(seg.colorHex),
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      });

      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      const haloMesh = new THREE.Mesh(haloGeo, haloMat);
      scene.add(haloMesh, coreMesh);

      return {seg, curve, coreGeo, haloGeo, coreMat, haloMat, coreMesh, haloMesh};
    });

    // 4. 领航脉冲探测球 + 逐层收敛搜索雷达环
    const probeGroup = new THREE.Group();
    const probeCoreMat = new THREE.MeshPhongMaterial({
      color: new THREE.Color('#fff9db'),
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 0.95,
      specular: new THREE.Color('#ffffff'),
      shininess: 100,
    });
    const probeCore = new THREE.Mesh(unitSphereGeo, probeCoreMat);
    probeCore.scale.setScalar(0.19);

    const probeShellMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#f6b93b'),
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const probeShell = new THREE.Mesh(unitSphereGeo, probeShellMat);
    probeShell.scale.setScalar(0.32);
    probeGroup.add(probeShell, probeCore);
    probeGroup.visible = false;
    scene.add(probeGroup);

    // 水平雷达扫描圈（贴合探针当前高度并随层级收缩半径）
    const radarGroup = new THREE.Group();
    const radarTorusGeo = new THREE.TorusGeometry(1, 0.024, 12, 64);
    radarTorusGeo.rotateX(Math.PI / 2);
    const radarTorusMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#c84320'),
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const radarTorus = new THREE.Mesh(radarTorusGeo, radarTorusMat);

    const radarFillGeo = new THREE.CircleGeometry(1, 48);
    radarFillGeo.rotateX(-Math.PI / 2);
    const radarFillMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#f6d265'),
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
    });
    const radarFill = new THREE.Mesh(radarFillGeo, radarFillMat);
    radarGroup.add(radarFill, radarTorus);
    radarGroup.visible = false;
    scene.add(radarGroup);

    // 5. Layer 3 入口立柱底座环 + Layer 0 近邻距离检测脉冲光束 + 黄金目标 3D 双光环
    const entryBeaconGeo = new THREE.TorusGeometry(0.34, 0.03, 12, 40);
    entryBeaconGeo.rotateX(Math.PI / 2);
    const entryBeaconMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#c84320'),
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const entryBeacon = new THREE.Mesh(entryBeaconGeo, entryBeaconMat);
    const entryNode = NODE_BY_ID.L3_0;
    entryBeacon.position.set(entryNode.x, LAYER_BY_LEVEL[3].y + 0.08, entryNode.z);
    scene.add(entryBeacon);

    // Layer 0 距离比对脉冲细束（从 L1_0 辐射到 5 个 neighbor 与 L0_TARGET）
    const candidateNodes = HNSW_NODES.filter(n => n.role === 'neighbor' || n.role === 'target');
    const pivotL0 = NODE_BY_ID.L1_0;
    const yL0Beam = LAYER_BY_LEVEL[0].y + 0.10;
    const distanceBeams = candidateNodes.map((cand, idx) => {
      const pA = new THREE.Vector3(pivotL0.x, yL0Beam, pivotL0.z);
      const pB = new THREE.Vector3(cand.x, yL0Beam, cand.z);
      const dir = new THREE.Vector3().subVectors(pB, pA);
      const len = dir.length();
      const beamGeo = new THREE.CylinderGeometry(0.02, 0.02, len, 8);
      const beamMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(cand.role === 'target' ? '#f59e0b' : '#159982'),
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.copy(pA).add(pB).multiplyScalar(0.5);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      scene.add(beam);
      return {cand, idx, beam, beamMat};
    });

    // Layer 0 黄金目标节点 3D 双层光环（Halo Rings）
    const targetNode = NODE_BY_ID.L0_TARGET;
    const targetHaloGroup = new THREE.Group();
    targetHaloGroup.position.set(targetNode.x, LAYER_BY_LEVEL[0].y + 0.16, targetNode.z);

    const outerHaloGeo = new THREE.TorusGeometry(0.42, 0.036, 14, 48);
    outerHaloGeo.rotateX(Math.PI / 2);
    const outerHaloMat = new THREE.MeshPhongMaterial({
      color: new THREE.Color('#f59e0b'),
      emissive: new THREE.Color('#d97706'),
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0,
    });
    const outerHalo = new THREE.Mesh(outerHaloGeo, outerHaloMat);

    const innerHaloGeo = new THREE.TorusGeometry(0.28, 0.026, 12, 40);
    innerHaloGeo.rotateX(Math.PI / 2.4);
    const innerHaloMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#10b981'),
      transparent: true,
      opacity: 0,
    });
    const innerHalo = new THREE.Mesh(innerHaloGeo, innerHaloMat);
    targetHaloGroup.add(outerHalo, innerHalo);
    scene.add(targetHaloGroup);

    sharedEngine = {
      canvas,
      renderer,
      scene,
      camera,
      probeLight,
      layerGroups,
      elevatorPillars,
      segmentTubes,
      probeGroup,
      probeCore,
      probeShell,
      radarGroup,
      radarTorus,
      radarTorusMat,
      radarFill,
      radarFillMat,
      entryBeacon,
      entryBeaconMat,
      distanceBeams,
      targetHaloGroup,
      outerHalo,
      outerHaloMat,
      innerHalo,
      innerHaloMat,
      width: 0,
      height: 0,
    };
  }

  if (sharedEngine.width !== width || sharedEngine.height !== height) {
    sharedEngine.renderer.setPixelRatio(2);
    sharedEngine.renderer.setSize(width, height, false);
    sharedEngine.canvas.style.width = `${width}px`;
    sharedEngine.canvas.style.height = `${height}px`;
    sharedEngine.canvas.style.display = 'block';
    sharedEngine.width = width;
    sharedEngine.height = height;
  }

  return sharedEngine;
}

/**
 * 根据当前帧 frame 与 Shot 02 全量锚点同步更新 Three.js 场景状态。
 */
function updateSceneForFrame(engine, frame, fps, events, width, height) {
  applyCameraChoreography(engine.camera, frame, fps, events, width, height);

  const pWhy = springProgress(frame, events.whyFast ?? 3, fps);
  const pOne = springProgress(frame, events.oneSentence ?? 132, fps);
  const pName = springProgress(frame, events.hnswName ?? 194, fps);
  const pTransit = springProgress(frame, events.transit ?? 360, fps);
  const pM16 = springProgress(frame, events.m16Example ?? 451, fps);
  const pL3 = springProgress(frame, events.layer3 ?? 538, fps);
  const pJump = springProgress(frame, events.jumpRegion ?? 618, fps);
  const pL21 = springProgress(frame, events.layer21 ?? 680, fps);
  const pNarrow = springProgress(frame, events.narrowDown ?? 795, fps);
  const pL0 = springProgress(frame, events.layer0 ?? 838, fps);

  // 各层高亮激活权重
  const layerFocus = {
    3: clamp(pL3 - 0.35 * pL21, 0.25 * pL3, 1),
    2: clamp(pL21 - 0.35 * pNarrow, 0.25 * pL21, 1),
    1: clamp(0.45 * smoothstep((events.layer21 ?? 680) + 52, events.narrowDown ?? 795, frame) + pNarrow - 0.3 * pL0, 0.25 * pNarrow, 1),
    0: pL0,
  };

  // 搜索进入精搜阶段后，压暗 99% 无关背景区域以凸显局部精搜口袋
  const dimIrrelevant = clamp(0.35 * pJump + 0.65 * pL0, 0, 1);

  for (const spec of LAYER_SPECS) {
    const lg = engine.layerGroups[spec.level];
    const focus = layerFocus[spec.level];
    const introLift = (1 - pWhy) * (0.45 * (spec.level - 1.5));
    lg.group.position.y = spec.y + introLift;

    const baseSlabOp = 0.30 + 0.14 * pTransit + 0.18 * focus;
    lg.slabMat.opacity = clamp(baseSlabOp * pWhy, 0, 0.72);
    lg.borderMat.opacity = clamp((0.38 + 0.22 * pTransit + 0.40 * focus) * pWhy, 0, 1);
    lg.gridMat.opacity = clamp((0.11 + 0.08 * pOne + 0.14 * focus) * pWhy, 0, 0.45);

    // 外围边线 vs Layer 0 局部精搜口袋边线
    const outerDimFactor = spec.level === 0 ? 1 - 0.62 * pL0 : spec.level === 3 ? 1 : 1 - 0.28 * pL0;
    lg.outerEdgeMat.opacity = clamp((0.18 + 0.15 * pTransit + 0.26 * focus) * outerDimFactor * pWhy, 0.05, 0.68);
    if (lg.pocketEdgeMat) {
      lg.pocketEdgeMat.opacity = clamp((0.22 + 0.68 * pL0) * pWhy, 0, 0.92);
    }
    for (const sMat of lg.hubStrutMats) {
      sMat.opacity = clamp((0.26 + 0.22 * pTransit + 0.44 * pL3) * pWhy, 0, 0.92);
    }
    if (lg.pocketDiscMat && lg.pocketRingMat) {
      lg.pocketDiscMat.opacity = 0.34 * pL0;
      lg.pocketRingMat.opacity = 0.78 * pL0;
    }

    // 逐个更新层内 3D 节点球状态
    for (const item of lg.nodeEntries) {
      const {node, mesh, mat, baseR, inLocalPocket} = item;
      let scale = baseR;
      let opacity = (0.52 + 0.22 * pM16 + 0.26 * focus) * pWhy;
      let emissiveHex = '#000000';
      let emissiveInt = 0;
      let colorHex = spec.colorHex;

      if (spec.level === 3 && (node.role === 'entry' || node.role === 'pivot')) {
        scale = baseR * (1 + 0.22 * pL3);
        opacity = clamp((0.72 + 0.28 * pL3) * pWhy, 0, 1);
        colorHex = node.role === 'entry' ? '#c84320' : '#d96b1f';
        emissiveHex = '#a53816';
        emissiveInt = 0.25 + 0.45 * pL3;
      } else if (node.role === 'pivot' && ((spec.level === 2 && pL21 > 0.05) || (spec.level === 1 && pNarrow > 0.05))) {
        const act = spec.level === 2 ? pL21 : pNarrow;
        scale = baseR * (1 + 0.28 * act);
        opacity = 0.98;
        emissiveHex = spec.colorHex;
        emissiveInt = 0.5 * act;
      } else if (spec.level === 0 && node.role === 'target') {
        const hitBoost = smoothstep((events.layer0 ?? 838) + 40, (events.layer0 ?? 838) + 62, frame);
        const pulse = hitBoost > 0 ? 1 + 0.12 * Math.sin((frame - (events.layer0 ?? 838)) * 0.26) * hitBoost : 1;
        scale = (baseR + 0.095 * pL0) * pulse;
        opacity = clamp((0.7 + 0.3 * pL0) * pWhy, 0, 1);
        colorHex = pL0 > 0.15 ? '#f59e0b' : spec.colorHex;
        emissiveHex = '#d97706';
        emissiveInt = 0.85 * pL0;
      } else if (spec.level === 0 && node.role === 'neighbor') {
        const candPulse = smoothstep((events.layer0 ?? 838) + 16, (events.layer0 ?? 838) + 38, frame);
        scale = baseR * (1 + 0.42 * candPulse);
        opacity = clamp((0.6 + 0.4 * candPulse) * pWhy, 0, 1);
        colorHex = candPulse > 0.1 ? '#12947f' : spec.colorHex;
        emissiveHex = '#0e7463';
        emissiveInt = 0.55 * candPulse;
      } else if (spec.level === 0 && !inLocalPocket) {
        // 底层 99% 无关区域节点在搜索落底时明显退暗，突出局部精搜
        opacity = clamp((0.50 + 0.18 * pM16) * (1 - 0.58 * dimIrrelevant) * pWhy, 0.12, 0.72);
        colorHex = dimIrrelevant > 0.3 ? '#6c7f77' : spec.colorHex;
      } else if (spec.level < 3 && !inLocalPocket && node.role === 'background') {
        opacity = clamp(opacity * (1 - 0.32 * pL0), 0.2, 0.9);
      }

      mat.color.set(colorHex);
      mat.emissive.set(emissiveHex);
      mat.emissiveIntensity = emissiveInt;
      mat.opacity = opacity;
      mesh.scale.setScalar(scale);
    }
  }

  // 更新跨层同坐标电梯柱（在 hnswName 开始显现跨层映射结构，在电梯下钻时高亮发光）
  const pillarBaseReveal = clamp(0.30 * pWhy + 0.45 * pName + 0.25 * pTransit, 0, 1);
  for (const item of engine.elevatorPillars) {
    const {node, isHero, cylMat, collars} = item;
    let activeBoost = 0;
    if (node.id === 'L3_0') activeBoost = 0.5 * pL3;
    if (node.id === 'L3_2') activeBoost = pL21;
    if (node.id === 'L2_0') activeBoost = pNarrow;
    if (node.id === 'L1_0') activeBoost = pL0;

    const op = isHero
      ? clamp(0.18 * pillarBaseReveal + 0.24 * pName + 0.52 * activeBoost, 0, 0.92)
      : clamp(0.14 * pillarBaseReveal * (1 - 0.35 * pL0), 0, 0.22);
    cylMat.opacity = op;
    cylMat.emissiveIntensity = isHero ? 0.25 + 0.65 * activeBoost : 0.1;
    for (const cMat of collars) {
      cMat.opacity = clamp(0.22 * pillarBaseReveal + 0.65 * activeBoost, 0, 0.9);
    }
  }

  // 更新 8 段搜索轨迹 3D 发光管道与实时探测球坐标
  let activePos = null;
  let activeColor = '#c84320';
  let activeRadius = LAYER_BY_LEVEL[3].searchRadius;

  if (pL3 > 0.04) {
    const entry = NODE_BY_ID.L3_0;
    activePos = new THREE.Vector3(entry.x, LAYER_BY_LEVEL[3].y + 0.08, entry.z);
    activeColor = '#c84320';
    activeRadius = LAYER_BY_LEVEL[3].searchRadius;
  }

  for (const tube of engine.segmentTubes) {
    const segP = getSegmentProgress(tube.seg, frame, events);
    const ringCount = Math.round(segP * TUBULAR_SEGMENTS);
    const drawCount = ringCount * INDICES_PER_RING;
    tube.coreGeo.setDrawRange(0, drawCount);
    tube.haloGeo.setDrawRange(0, drawCount);
    tube.coreMesh.visible = drawCount > 0;
    tube.haloMesh.visible = drawCount > 0;

    if (segP > 0) {
      activePos = tube.curve.getPointAt(clamp(segP, 0, 1));
      activeColor = tube.seg.colorHex;
      const rFrom = LAYER_BY_LEVEL[tube.seg.fromLayer].searchRadius;
      const rTo = LAYER_BY_LEVEL[tube.seg.toLayer].searchRadius;
      activeRadius = rFrom + (rTo - rFrom) * segP;
    }
  }

  // 入口信标光圈
  engine.entryBeacon.visible = pL3 > 0.02;
  engine.entryBeaconMat.opacity = clamp(0.85 * pL3, 0, 0.85);
  const entryScale = 0.85 + 0.25 * pL3 + 0.06 * Math.sin(frame * 0.18);
  engine.entryBeacon.scale.setScalar(entryScale);

  // 领航探测球与逐层收敛雷达圈
  if (activePos) {
    engine.probeGroup.visible = true;
    engine.probeGroup.position.copy(activePos);
    const pulse = 1 + 0.14 * Math.sin(frame * 0.28);
    engine.probeCore.scale.setScalar(0.18 * pulse);
    engine.probeShell.scale.setScalar(0.31 * (1 + 0.2 * Math.sin(frame * 0.28 + 0.8)));

    engine.probeLight.position.set(activePos.x, activePos.y + 0.35, activePos.z);
    engine.probeLight.intensity = 2.6 * clamp(pL3, 0, 1);

    engine.radarGroup.visible = true;
    engine.radarGroup.position.set(activePos.x, activePos.y - 0.01, activePos.z);
    const radarIntro = clamp(pL3 * 1.15, 0, 1);
    const finalShrink = smoothstep((events.layer0 ?? 838) + 36, (events.layer0 ?? 838) + 60, frame);
    const rNow = Math.max(0.34, activeRadius * (1 - 0.26 * finalShrink)) * radarIntro;
    engine.radarTorus.scale.setScalar(rNow);
    engine.radarFill.scale.setScalar(rNow);
    engine.radarTorusMat.color.set(activeColor);
    engine.radarTorusMat.opacity = 0.68 * radarIntro;
    engine.radarFillMat.opacity = 0.13 * radarIntro;
  } else {
    engine.probeGroup.visible = false;
    engine.radarGroup.visible = false;
    engine.probeLight.intensity = 0;
  }

  // Layer 0 候选近邻距离检测脉冲光束
  const l0Start = events.layer0 ?? 838;
  for (const item of engine.distanceBeams) {
    const delay = item.idx * 2.5;
    const appear = smoothstep(l0Start + 15 + delay, l0Start + 25 + delay, frame);
    const settle = smoothstep(l0Start + 44 + delay, l0Start + 62 + delay, frame);
    const keep = item.cand.role === 'target' ? 0.85 : 0.28;
    const op = appear * (1 - (1 - keep) * settle);
    item.beam.visible = op > 0.01;
    item.beamMat.opacity = op;
  }

  // Layer 0 黄金目标节点 3D 双光环锁定
  const targetLock = smoothstep(l0Start + 42, l0Start + 64, frame);
  engine.targetHaloGroup.visible = targetLock > 0.01;
  if (targetLock > 0.01) {
    engine.outerHaloMat.opacity = 0.92 * targetLock;
    engine.innerHaloMat.opacity = 0.85 * targetLock;
    const haloScale = 0.72 + 0.28 * targetLock + 0.05 * Math.sin(frame * 0.22);
    engine.targetHaloGroup.scale.setScalar(haloScale);
    engine.outerHalo.rotation.z = frame * 0.04;
    engine.innerHalo.rotation.y = frame * 0.06;
  }
}

/** 将 3D 世界坐标通过当前帧相机矩阵精确投影为 2D 容器像素坐标 */
function projectTo2D(worldVec, camera, width, height) {
  const v = worldVec.clone().project(camera);
  return {
    x: (v.x * 0.5 + 0.5) * width,
    y: (-v.y * 0.5 + 0.5) * height,
  };
}

/**
 * HNSW 四层可导航小世界图 Three.js 3D 舞台组件（带高清 HTML 2D 实时投影标签叠层）。
 */
export default function HnswLayers3D({frame, fps, events, width = 1050, height = 585}) {
  const hostRef = useRef(null);

  // 用独立轻量相机实例在渲染阶段同步计算零帧差 2D HUD 投影坐标
  const hudCameraRef = useRef(null);
  if (!hudCameraRef.current) {
    hudCameraRef.current = new THREE.PerspectiveCamera(33.5, width / height, 0.5, 60);
  }
  applyCameraChoreography(hudCameraRef.current, frame, fps, events, width, height);

  const pWhy = springProgress(frame, events.whyFast ?? 3, fps);
  const pName = springProgress(frame, events.hnswName ?? 194, fps);
  const pTransit = springProgress(frame, events.transit ?? 360, fps);
  const pM16 = springProgress(frame, events.m16Example ?? 451, fps);
  const pL3 = springProgress(frame, events.layer3 ?? 538, fps);
  const pJump = springProgress(frame, events.jumpRegion ?? 618, fps);
  const pL21 = springProgress(frame, events.layer21 ?? 680, fps);
  const pNarrow = springProgress(frame, events.narrowDown ?? 795, fps);
  const pL0 = springProgress(frame, events.layer0 ?? 838, fps);

  const layerActiveMap = {
    3: pL3,
    2: pL21,
    1: pNarrow,
    0: pL0,
  };

  // 计算每层右前侧锚点的 2D 投影坐标
  const hudBadges = LAYER_SPECS.map(spec => {
    const introLift = (1 - pWhy) * (0.45 * (spec.level - 1.5));
    const anchor3D = new THREE.Vector3(SLAB_W * 0.5 + 0.08, spec.y + introLift, 0.25);
    const pt = projectTo2D(anchor3D, hudCameraRef.current, width, height);
    return {
      ...spec,
      anchorX: pt.x,
      anchorY: pt.y,
      badgeX: clamp(Math.max(pt.x + 22, width - 278), width - 292, width - 256),
      badgeY: clamp(pt.y, 44, height - 44),
      active: layerActiveMap[spec.level],
    };
  });

  // 黄金目标节点 2D 投影坐标（用于 pL0 > 0.3 时弹出命中徽章）
  const targetNode = NODE_BY_ID.L0_TARGET;
  const targetPt = projectTo2D(
    new THREE.Vector3(targetNode.x, LAYER_BY_LEVEL[0].y + 0.22, targetNode.z),
    hudCameraRef.current,
    width,
    height
  );

  // 左下角实时阶段状态指示文案
  let stageCaption = '四层同坐标立体跳表骨架';
  let stageAccent = C.teal;
  if (pL0 > 0.25) {
    stageCaption = 'Layer 0 局部口袋精搜 · 跳过 99% 无关暗区';
    stageAccent = '#b4690e';
  } else if (pNarrow > 0.2) {
    stageCaption = 'Layer 1 区域地铁收圈 · 搜索半径继续收缩';
    stageAccent = C.teal;
  } else if (pL21 > 0.2) {
    stageCaption = '垂直电梯同坐标下钻 → Layer 2 城际逼近';
    stageAccent = '#c47b19';
  } else if (pJump > 0.15) {
    stageCaption = 'Layer 3 高铁跨城大跳 · 一步越过下方无关区';
    stageAccent = C.rust;
  } else if (pL3 > 0.15) {
    stageCaption = 'Layer 3 顶层 5 枢纽点亮 · 锁定入口起点';
    stageAccent = C.rust;
  } else if (pM16 > 0.2) {
    stageCaption = 'm = 16 指数衰减分层：5 → 78 → 1,250 → 20,000';
    stageAccent = C.teal;
  } else if (pTransit > 0.2) {
    stageCaption = '高铁 → 城际 → 地铁 → 步行 四级立体交通网';
    stageAccent = C.teal;
  } else if (pName > 0.2) {
    stageCaption = '垂直光柱连接同一向量在各层的跳表投影';
    stageAccent = C.teal;
  }

  // 在 useLayoutEffect 中使用 delayRender / continueRender 同步刷写 WebGL 帧缓冲
  useLayoutEffect(() => {
    const handle = delayRender('HnswLayers3D WebGL frame sync');
    try {
      const engine = getSharedEngine(width, height);
      const host = hostRef.current;
      if (host && engine.canvas.parentNode !== host) {
        host.innerHTML = '';
        host.appendChild(engine.canvas);
      }
      updateSceneForFrame(engine, frame, fps, events, width, height);
      engine.renderer.render(engine.scene, engine.camera);
      const gl = engine.renderer.getContext();
      if (gl && typeof gl.flush === 'function') {
        gl.flush();
      }
    } finally {
      continueRender(handle);
    }
  }, [frame, fps, events, width, height]);

  const targetReveal = clamp((pL0 - 0.3) / 0.45, 0, 1);
  const targetBadgeLeft = clamp(targetPt.x - 195, 24, width - 485);
  const targetBadgeTop = clamp(targetPt.y - 62, 24, height - 78);

  return (
    <div
      style={{
        width,
        height,
        position: 'relative',
        borderRadius: 16,
        overflow: 'hidden',
        background: 'linear-gradient(180deg, #faf5e8 0%, #efe7d4 100%)',
        border: '1.5px solid #dfd6c3',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.85)',
      }}
    >
      {/* WebGL 画布挂载层 */}
      <div
        ref={hostRef}
        style={{
          position: 'absolute',
          inset: 0,
          width,
          height,
        }}
      />

      {/* 3D 锚点到右侧 2D 层级铭牌的精准引导连线 */}
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}
      >
        {hudBadges.map(b => {
          const isLit = b.active > 0.2;
          return (
            <g key={b.level} opacity={clamp(0.45 + 0.55 * Math.max(pTransit, b.active), 0, 1) * pWhy}>
              <circle
                cx={b.anchorX}
                cy={b.anchorY}
                r={isLit ? 4.5 : 3.2}
                fill={isLit ? b.colorHex : '#7b8e85'}
              />
              <path
                d={`M ${b.anchorX.toFixed(1)} ${b.anchorY.toFixed(1)} L ${(b.badgeX - 6).toFixed(1)} ${b.badgeY.toFixed(1)}`}
                fill="none"
                stroke={isLit ? b.colorHex : '#9aa9a0'}
                strokeWidth={isLit ? 2.2 : 1.4}
                strokeDasharray={isLit ? 'none' : '4 3'}
              />
            </g>
          );
        })}

        {/* 黄金目标节点指向浮动徽章的引线 */}
        {pL0 > 0.3 && (
          <g opacity={targetReveal}>
            <line
              x1={targetBadgeLeft + 178}
              y1={targetBadgeTop + 26}
              x2={targetPt.x - 8}
              y2={targetPt.y - 6}
              stroke="#d97706"
              strokeWidth="2.5"
            />
            <circle cx={targetPt.x} cy={targetPt.y} r="4.5" fill="#f59e0b" stroke="#fffdf7" strokeWidth="1.5" />
          </g>
        )}
      </svg>

      {/* 右侧四层 2D 投影高清 HTML 铭牌 */}
      {hudBadges.map(b => {
        const isLit = b.active > 0.2;
        const bg = isLit
          ? b.level === 3
            ? '#fdeee8'
            : b.level === 2
              ? '#fef3d6'
              : '#e2f1ea'
          : 'rgba(255, 253, 247, 0.88)';
        return (
          <div
            key={b.level}
            style={{
              position: 'absolute',
              left: b.badgeX,
              top: b.badgeY,
              transform: 'translateY(-50%)',
              width: 244,
              padding: '7px 12px',
              borderRadius: 11,
              background: bg,
              border: `${isLit ? 2.2 : 1.5}px solid ${isLit ? b.colorHex : '#c9d3c4'}`,
              boxShadow: isLit ? '0 4px 12px rgba(32, 60, 52, 0.10)' : 'none',
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
              opacity: clamp(0.62 + 0.38 * Math.max(pTransit, b.active), 0, 1) * pWhy,
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                fontSize: 16,
                fontWeight: 900,
                color: isLit ? b.colorHex : C.ink,
                lineHeight: 1.25,
                whiteSpace: 'nowrap',
              }}
            >
              {b.title}
            </div>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <span
                style={{
                  fontFamily: mono,
                  fontSize: 14,
                  fontWeight: 850,
                  color: pM16 > 0.2 || isLit ? b.colorHex : C.muted,
                }}
              >
                ({b.nodesText})
              </span>
              <span
                style={{
                  fontFamily: mono,
                  fontSize: 12,
                  fontWeight: 800,
                  color: isLit ? '#fff' : C.muted,
                  background: isLit ? b.colorHex : '#eae4d3',
                  padding: '1px 7px',
                  borderRadius: 99,
                }}
              >
                R={b.searchRadius.toFixed(1)}
              </span>
            </div>
          </div>
        );
      })}

      {/* 目标近邻命中浮动 2D 投影徽章（pL0 > 0.3 显现） */}
      {pL0 > 0.3 && (
        <div
          style={{
            position: 'absolute',
            left: targetBadgeLeft,
            top: targetBadgeTop,
            transform: `scale(${0.86 + 0.14 * targetReveal})`,
            opacity: targetReveal,
            padding: '7px 14px',
            borderRadius: 99,
            background: '#fff8dc',
            border: `2.5px solid ${C.rust}`,
            boxShadow: '0 6px 16px rgba(165, 64, 36, 0.18)',
            fontSize: 18,
            fontWeight: 950,
            color: C.rust,
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
          }}
        >
          ★ 命中目标近邻
        </div>
      )}

      {/* 左下角实时跳表阶段胶囊 */}
      <div
        style={{
          position: 'absolute',
          left: 14,
          bottom: 12,
          padding: '6px 14px',
          borderRadius: 10,
          background: 'rgba(255, 253, 247, 0.92)',
          border: `1.8px solid ${stageAccent}`,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          opacity: pWhy,
          pointerEvents: 'none',
        }}
      >
        <span
          style={{
            width: 9,
            height: 9,
            borderRadius: 99,
            background: stageAccent,
            display: 'inline-block',
          }}
        />
        <span style={{fontSize: 15, fontWeight: 850, color: C.ink}}>{stageCaption}</span>
      </div>
    </div>
  );
}
