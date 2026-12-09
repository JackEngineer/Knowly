import React, {useLayoutEffect, useRef} from 'react';
import {cancelRender, continueRender, delayRender} from 'remotion';
import * as THREE from 'three';

const TEAL = '#17685c';
const BLUE = '#255a82';
const RUST = '#a54024';
const AMBER = '#85520a';

const DOCUMENTS = [
  {id: '#51', position: [-2.25, 0.52, -0.62]},
  {id: '#52', position: [-1.74, 1.58, 0.27]},
  {id: '#53', position: [2.16, 1.03, 0.45], answer: true},
  {id: '#54', position: [1.52, 1.69, -1.03]},
  {id: '#55', position: [-0.46, 0.61, 1.91]},
  {id: '#56', position: [0.15, 2.34, -1.42]},
];
const ANSWER = DOCUMENTS.find(({answer}) => answer);
const ORIGIN = new THREE.Vector3();
const ANSWER_POSITION = new THREE.Vector3(...ANSWER.position);
const QUERY_DIRECTION = ANSWER_POSITION.clone().normalize();
const QUERY_LENGTH = 1.55;

// 旋转轴位于 XY 平面且垂直于答案方向，使查询向量完整转过 88°。
const ROTATION_AXIS = new THREE.Vector3(-QUERY_DIRECTION.y, QUERY_DIRECTION.x, 0).normalize();
const CROSS_ANGLE = THREE.MathUtils.degToRad(88);
const PHASES = [
  {anchor: 'same773', text: '同一空间', color: TEAL},
  {anchor: 'drop021', text: '查询空间错位', color: RUST},
  {anchor: 'nearNoise', text: '近乎噪声', color: RUST},
  {anchor: 'back773', text: '两端重新对齐', color: TEAL},
];

let renderer;

function getRenderer() {
  if (!renderer) {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(2);
  }
  return renderer;
}

function createGrid(color, opacity) {
  const points = [];
  for (let i = -3; i <= 3; i += 1) {
    points.push(i, 0, -3, i, 0, 3, -3, 0, i, 3, 0, i);
  }
  points.push(0, 0, 0, 0, 2.95, 0);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  return new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    color, transparent: true, opacity, depthWrite: false,
  }));
}

function createScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
  const documents = new THREE.Group();
  const query = new THREE.Group();
  scene.add(documents, query, new THREE.HemisphereLight('#fff9e8', '#9eb8b2', 2.2));
  const light = new THREE.DirectionalLight('#fff6dc', 2.3);
  light.position.set(-3, 8, 5);
  scene.add(light);

  documents.add(createGrid(TEAL, 0.25));
  const axes = [
    [new THREE.Vector3(1, 0, 0), 3, TEAL],
    [new THREE.Vector3(0, 1, 0), 2.95, BLUE],
    [new THREE.Vector3(0, 0, 1), 3, TEAL],
  ];
  for (const [direction, length, color] of axes) {
    documents.add(new THREE.ArrowHelper(direction, ORIGIN, length, color, 0.15, 0.09));
  }

  const sphere = new THREE.SphereGeometry(1, 32, 24);
  for (const {position, answer} of DOCUMENTS) {
    const node = new THREE.Mesh(sphere, new THREE.MeshStandardMaterial({
      color: answer ? '#178969' : BLUE,
      roughness: 0.36,
    }));
    node.scale.setScalar(answer ? 0.235 : 0.125);
    node.position.set(...position);
    documents.add(node);
  }

  const queryGrid = createGrid(RUST, 0);
  query.add(queryGrid);
  const arrow = new THREE.ArrowHelper(QUERY_DIRECTION, ORIGIN, QUERY_LENGTH, AMBER, 0.25, 0.17);
  // 原生 ArrowHelper 的线段在远处很细，用实体圆柱加粗箭杆。
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.033, 0.033, QUERY_LENGTH - 0.23, 16),
    new THREE.MeshBasicMaterial({color: AMBER}),
  );
  shaft.position.copy(QUERY_DIRECTION).multiplyScalar((QUERY_LENGTH - 0.23) / 2);
  shaft.quaternion.copy(arrow.quaternion);
  query.add(arrow, shaft);

  const warningGeometry = new THREE.BufferGeometry().setFromPoints([ORIGIN, ORIGIN]);
  warningGeometry.setAttribute('lineDistance', new THREE.Float32BufferAttribute([0, 0], 1));
  const warning = new THREE.Line(warningGeometry, new THREE.LineDashedMaterial({
    color: RUST, dashSize: 0.14, gapSize: 0.084, transparent: true, depthWrite: false,
  }));
  warning.frustumCulled = false;
  const link = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 1, 16),
    new THREE.MeshBasicMaterial({color: '#158e75', transparent: true, depthWrite: false}),
  );
  scene.add(link, warning);
  return {scene, camera, documents, query, queryGrid, link, warning};
}

function smoothProgress(frame, start, duration) {
  const t = THREE.MathUtils.clamp((frame - start) / Math.max(1, duration), 0, 1);
  return t * t * (3 - 2 * t);
}

function getPose(frame, events, scores) {
  const turn = smoothProgress(frame, events.drop021, Math.min(24, events.nearNoise - events.drop021));
  const align = smoothProgress(frame, events.back773, 24);
  const mismatch = turn * (1 - align);
  const score = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(scores.same, scores.cross, turn),
    scores.both,
    align,
  );
  const phase = PHASES.findLast(({anchor}) => frame >= events[anchor]);
  return {mismatch, align, score, phase};
}

function renderFrame(engine, canvas, labels, frame, width, height, events, {mismatch, align}) {
  const {scene, camera, documents, query, queryGrid, link, warning} = engine;
  const orbit = smoothProgress(frame, events.same773 - 120, events.back773 - events.same773 + 240);
  const azimuth = THREE.MathUtils.degToRad(19 - 28 * orbit);
  const distance = 13 * Math.max(1, 1.5 * height / width);
  camera.aspect = width / height;
  camera.position.set(distance * Math.sin(azimuth), 6.5, distance * Math.cos(azimuth));
  camera.lookAt(0, 0.7, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);

  documents.rotation.y = -0.14 * Math.sin(Math.PI * align);
  query.quaternion.copy(documents.quaternion).multiply(
    new THREE.Quaternion().setFromAxisAngle(ROTATION_AXIS, CROSS_ANGLE * mismatch),
  );
  queryGrid.material.opacity = 0.6 * mismatch;

  scene.updateMatrixWorld(true);
  const queryTip = query.localToWorld(QUERY_DIRECTION.clone().multiplyScalar(QUERY_LENGTH));
  const answer = documents.localToWorld(ANSWER_POSITION.clone());
  const midpoint = queryTip.clone().lerp(answer, 0.5);
  const delta = answer.clone().sub(queryTip);
  link.position.copy(midpoint);
  link.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.clone().normalize());
  link.scale.set(0.035, delta.length(), 0.035);
  link.material.opacity = 1 - mismatch;
  link.visible = mismatch < 1;

  const positions = warning.geometry.attributes.position;
  positions.setXYZ(0, queryTip.x, queryTip.y, queryTip.z);
  positions.setXYZ(1, answer.x, answer.y, answer.z);
  positions.needsUpdate = true;
  const lineDistance = warning.geometry.attributes.lineDistance;
  lineDistance.setX(1, delta.length());
  lineDistance.needsUpdate = true;
  warning.material.opacity = mismatch;
  warning.visible = mismatch > 0;

  const webgl = getRenderer();
  if (webgl.domElement.width !== canvas.width || webgl.domElement.height !== canvas.height) {
    webgl.setSize(width, height, false);
  }
  webgl.render(scene, camera);
  webgl.getContext().flush();
  // 共享 GPU 上下文，每个挂载实例保留自己的帧，避免转场时互相抢占画布。
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(webgl.domElement, 0, 0);

  const place = (id, world, offsetY = 0) => {
    const label = labels.querySelector(`[data-vector-label="${id}"]`);
    const projected = world.project(camera);
    label.style.left = `${(projected.x + 1) * width / 2}px`;
    label.style.top = `${(1 - projected.y) * height / 2 + offsetY}px`;
  };
  for (const {id, position} of DOCUMENTS) {
    place(id, documents.localToWorld(new THREE.Vector3(...position)), -19);
  }
  place('query', queryTip, 23);
  place('score', midpoint, 70);

  // 将顶部舞台锚点反投影到世界空间，再统一通过投影放置 HTML 铭牌。
  const stageAnchor = new THREE.Vector3(0, 1 - 66 / height, 0).unproject(camera);
  place('stage', stageAnchor);
}

const labelStyle = {
  position: 'absolute',
  transform: 'translate(-50%, -50%)',
  whiteSpace: 'nowrap',
  borderRadius: 7,
  padding: '3px 8px',
  background: '#fffcf3',
  fontSize: 16,
  fontWeight: 750,
  lineHeight: 1.15,
};

export function VectorSpace3D({frame, width = 840, height = 560, events, scores}) {
  const canvasRef = useRef(null);
  const labelsRef = useRef(null);
  const sceneRef = useRef(null);
  const {phase, score, mismatch, align} = getPose(frame, events, scores);

  useLayoutEffect(() => {
    const handle = delayRender('VectorSpace3D WebGL frame sync');
    try {
      sceneRef.current ??= createScene();
      renderFrame(sceneRef.current, canvasRef.current, labelsRef.current, frame, width, height, events, {mismatch, align});
    } catch (error) {
      cancelRender(error);
    } finally {
      continueRender(handle);
    }
  }, [frame, width, height, events, mismatch, align]);

  useLayoutEffect(() => () => {
    const scene = sceneRef.current?.scene;
    if (!scene) return;
    const resources = new Set();
    scene.traverse(({geometry, material}) => {
      if (geometry) resources.add(geometry);
      if (material) resources.add(material);
    });
    for (const resource of resources) resource.dispose();
    sceneRef.current = null;
  }, []);

  return (
    <div style={{
      position: 'relative', width, height, overflow: 'hidden', borderRadius: 16,
      background: 'linear-gradient(180deg, #fffcf4, #f0e8d7)',
      boxShadow: 'inset 0 0 0 1px #dfd6c3',
    }}>
      <canvas ref={canvasRef} width={Math.floor(width * 2)} height={Math.floor(height * 2)}
        style={{display: 'block', width, height}} />
      <div ref={labelsRef} style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
        {DOCUMENTS.map(({id, answer}) => (
          <span key={id} data-vector-label={id} style={{
            ...labelStyle, color: answer ? '#fffdf5' : BLUE,
            background: answer ? TEAL : labelStyle.background,
          }}>{id}{answer ? ' 置顶答案' : ''}</span>
        ))}
        <span data-vector-label="query" style={{...labelStyle, color: AMBER}}>Query 向量</span>
        <span data-vector-label="score" style={{
          ...labelStyle, color: '#fffdf5', fontSize: 23,
          fontVariantNumeric: 'tabular-nums',
          background: mismatch > 0.5 ? RUST : TEAL,
          visibility: phase ? 'visible' : 'hidden',
        }}>{score.toFixed(3)}</span>
        <span data-vector-label="stage" style={{
          ...labelStyle, color: phase?.color, fontSize: 18, padding: '6px 12px',
          visibility: phase ? 'visible' : 'hidden',
        }}>{phase?.text}</span>
      </div>
    </div>
  );
}
