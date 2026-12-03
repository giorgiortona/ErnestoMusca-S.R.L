/* Ernesto Musca — scena 3D dell'hero.
   All'arrivo il marchio si crea al centro: il contorno si disegna, si riempie di rosso e prende spessore.
   Scorrendo, il marchio va a destra e i prodotti entrano composti intorno a lui; poi l'insieme ruota piano,
   come su un piatto girevole. site.js scrive window.EMheroProgress (0 → 1 lungo l'hero).
   Questo è il sorgente: dist/hero3d.js si genera con  npm run build  (three.js incluso, minificato).
   Su telefono, da fermo, la scena va a 30 fotogrammi (la fluttuazione del marchio), a 60 quando si scorre;
   fuori dallo schermo non disegna nulla. */
import * as THREE from '../vendor/three/three.module.js';
import { RoomEnvironment } from '../vendor/three/addons/environments/RoomEnvironment.js';
import { SVGLoader } from '../vendor/three/addons/loaders/SVGLoader.js';

const canvas = document.querySelector('.hero-canvas');
const hero = document.getElementById('hero');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(pointer: coarse)').matches;
const still = reduced || touch;   // niente animazione continua: si disegna solo quando qualcosa cambia
// per le prove: index.html?h3dt=1.2 ferma l'ingresso del marchio a 1,2 secondi
const debugT = (q => q == null ? null : +q)(new URLSearchParams(location.search).get('h3dt'));

function fail() { document.documentElement.classList.add('no-webgl'); if (canvas) canvas.remove(); }

const clamp01 = v => Math.min(1, Math.max(0, v));
const seg = (v, a, b) => clamp01((v - a) / (b - a));
const ease = k => 1 - Math.pow(1 - k, 3);
const easeIO = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const lerp = (a, b, k) => a + (b - a) * k;

async function init() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) { return fail(); }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x15120f, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x15120f, 15, 28);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 14);

  // luce da studio: una chiave calda morbida, un controluce appena rosato, niente bagliori colorati
  const key = new THREE.DirectionalLight(0xfff3e6, 2.1); key.position.set(-6, 7, 9); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffd9cc, .9); rim.position.set(6, 2, -6); scene.add(rim);
  const top = new THREE.DirectionalLight(0xffffff, .8); top.position.set(1, 9, 4); scene.add(top);
  scene.add(new THREE.HemisphereLight(0xfff6ec, 0x1a1512, .35));

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const canvasTex = (w, h, draw) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
    return t;
  };
  const markImg = await new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = 'assets/mark.svg'; });
  try { await document.fonts.ready; } catch (e) {}
  const SANS = '"Hanken Grotesk", Arial, sans-serif';
  const fibres = (g, w, h, base, n, alpha) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      g.fillStyle = `rgba(${i % 2 ? '255,240,220' : '60,35,15'},${Math.random() * alpha})`;
      g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1);
    }
  };
  // la firma sui prodotti: il marchio piccolo e il nome in maiuscolo spaziato, nient'altro
  const signature = (g, x, y, size, color) => {
    if (markImg) g.drawImage(markImg, x, y, size, size * 756 / 734);
    g.fillStyle = color; g.font = `500 ${Math.round(size * .3)}px ${SANS}`;
    if ('letterSpacing' in g) g.letterSpacing = `${Math.round(size * .06)}px`;
    g.fillText('ERNESTO MUSCA', x + size * 1.25, y + size * .62);
    if ('letterSpacing' in g) g.letterSpacing = '0px';
  };

  /* Materiali: avorio, cartone, inchiostro; il rosso solo sul marchio */
  const kraftTex = canvasTex(1024, 768, (g, w, h) => { fibres(g, w, h, '#b88a5c', 7000, .12); signature(g, w * .12, h * .38, 120, 'rgba(42,29,18,.8)'); });
  const kraftPlain = canvasTex(512, 512, (g, w, h) => fibres(g, w, h, '#b3855a', 3000, .12));
  const kraft = new THREE.MeshStandardMaterial({ map: kraftTex, roughness: .9 });
  const kraftSide = new THREE.MeshStandardMaterial({ map: kraftPlain, roughness: .92 });
  const ivory = new THREE.MeshStandardMaterial({ color: 0xf1ece3, roughness: .7 });
  const inkMat = new THREE.MeshStandardMaterial({ color: 0x1f1b18, roughness: .5 });
  const markMat = new THREE.MeshPhysicalMaterial({ color: 0x9c1710, roughness: .3, metalness: 0, clearcoat: .9, clearcoatRoughness: .08, specularIntensity: .5, envMapIntensity: .6, transparent: true, opacity: 0 });

  const cluster = new THREE.Group(); scene.add(cluster);
  const items = [];
  const add = (obj, pos, rot, i) => {
    obj.position.copy(pos); obj.rotation.set(rot.x, rot.y, rot.z);
    obj.userData = { base: pos.clone(), rot: rot.clone(), phase: i * 1.3 };
    cluster.add(obj); items.push(obj); return obj;
  };

  /* 1 · Il marchio: il contorno (per il disegno iniziale) e la forma estrusa */
  const mark = new THREE.Group(); cluster.add(mark);
  const markBody = new THREE.Group(); mark.add(markBody);
  let markMesh = null; const outlines = [];
  try {
    const svgText = await fetch('assets/logo-vector.svg').then(r => r.text());
    const svg = new SVGLoader().parse(svgText);
    const shapes = [], contours = [];
    const flip = arr => arr.map(v => new THREE.Vector2(v.x, -v.y));
    svg.paths.forEach(p => SVGLoader.createShapes(p).forEach(s => {
      const pts = s.extractPoints(24);
      const shape = new THREE.Shape(flip(pts.shape));
      pts.holes.forEach(hp => shape.holes.push(new THREE.Path(flip(hp))));
      shapes.push(shape);
      contours.push(flip(pts.shape)); pts.holes.forEach(hp => contours.push(flip(hp)));
    }));
    // misure in proporzione alla larghezza del disegno: spessore circa un decimo, smusso sottile e morbido
    const W0 = (() => { const b = new THREE.Box2(); shapes.forEach(sh => sh.getPoints().forEach(v => b.expandByPoint(v))); return b.max.x - b.min.x; })();
    const DEPTH = W0 * .09, BEV = W0 * .012;
    const geo = new THREE.ExtrudeGeometry(shapes, { depth: DEPTH, bevelEnabled: true, bevelThickness: BEV, bevelSize: W0 * .008, bevelSegments: 8, curveSegments: 24 });
    geo.computeBoundingBox();
    const c = geo.boundingBox.getCenter(new THREE.Vector3());
    geo.translate(-c.x, -c.y, -c.z);
    const s = 2.7 / W0; geo.scale(s, s, s);
    geo.computeVertexNormals();
    markMesh = new THREE.Mesh(geo, markMat); markBody.add(markMesh);
    // il contorno sulla faccia davanti, come una linea sottile che si traccia
    const lineMat = new THREE.LineBasicMaterial({ color: 0xf5efe6, transparent: true, opacity: .9 });
    const zFront = (DEPTH / 2 + BEV) * s + .002;
    contours.forEach(pts => {
      const arr = pts.concat([pts[0]]).map(v => new THREE.Vector3((v.x - c.x) * s, (v.y - c.y) * s, zFront));
      const g = new THREE.BufferGeometry().setFromPoints(arr);
      const line = new THREE.Line(g, lineMat); line.userData.n = arr.length;
      mark.add(line); outlines.push(line);
    });
    mark.userData.lineMat = lineMat;
  } catch (e) { /* senza marchio la scena resta comunque valida */ }

  /* 2 · Scatola in cartone */
  const box = new THREE.Group();
  const BW = 1.9, BH = 1.35, BD = 1.45;
  box.add(new THREE.Mesh(new THREE.BoxGeometry(BW, BH, BD), [kraftSide, kraftSide, kraftSide, kraftSide, kraft, kraftSide]));
  const flaps = [];
  const makeFlap = (w, d, pivot, axis, dir, dy) => {
    const g = new THREE.BoxGeometry(axis === 'x' ? w : d, .018, axis === 'x' ? d : w);
    if (axis === 'x') g.translate(0, 0, -dir * d / 2); else g.translate(-dir * d / 2, 0, 0);
    const p = new THREE.Group(); p.position.set(pivot.x, pivot.y + dy, pivot.z); p.add(new THREE.Mesh(g, kraftSide)); box.add(p);
    flaps.push({ p, axis, dir });
  };
  makeFlap(BW, BD / 2, new THREE.Vector3(0, BH / 2, BD / 2), 'x', 1, .012);
  makeFlap(BW, BD / 2, new THREE.Vector3(0, BH / 2, -BD / 2), 'x', -1, .012);
  makeFlap(BD, BW / 2 - .05, new THREE.Vector3(BW / 2, BH / 2, 0), 'z', 1, 0);
  makeFlap(BD, BW / 2 - .05, new THREE.Vector3(-BW / 2, BH / 2, 0), 'z', -1, 0);
  add(box, new THREE.Vector3(2.75, -1.95, -.7), new THREE.Euler(.28, -.6, 0), 0);

  /* 3 · Bicchieri in carta, avorio opaco con la firma */
  const cupTex = canvasTex(1024, 256, (g, w, h) => { g.fillStyle = '#f3eee6'; g.fillRect(0, 0, w, h); signature(g, w * .36, h * .36, 64, 'rgba(31,27,24,.75)'); });
  const cupOuter = new THREE.MeshStandardMaterial({ map: cupTex, roughness: .62 });
  const cupInner = new THREE.MeshStandardMaterial({ color: 0xe9e2d7, roughness: .7, side: THREE.BackSide });
  const makeCup = () => {
    const c = new THREE.Group();
    const geo = new THREE.CylinderGeometry(.46, .33, 1.15, 64, 1, true);
    c.add(new THREE.Mesh(geo, cupOuter), new THREE.Mesh(geo, cupInner));
    const rimR = new THREE.Mesh(new THREE.TorusGeometry(.46, .02, 12, 64), ivory); rimR.rotation.x = Math.PI / 2; rimR.position.y = .575; c.add(rimR);
    return c;
  };
  const cups = new THREE.Group();
  for (let i = 0; i < 3; i++) { const c = makeCup(); c.position.y = i * .2; cups.add(c); }
  add(cups, new THREE.Vector3(-2.5, 1.65, .2), new THREE.Euler(.12, .5, -.08), 1);

  /* 4 · Flacone: avorio, etichetta inchiostro, tappo inchiostro */
  const bottle = new THREE.Group();
  const prof = [[0, 0], [.4, 0], [.46, .06], [.47, .2], [.47, 1.25], [.44, 1.4], [.3, 1.56], [.2, 1.64], [.2, 1.72], [0, 1.72]].map(p => new THREE.Vector2(p[0], p[1]));
  bottle.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 72), new THREE.MeshPhysicalMaterial({ color: 0xefe9df, roughness: .36, clearcoat: .4, clearcoatRoughness: .3 })));
  const labelTex = canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#1f1b18'; g.fillRect(0, 0, w, h); signature(g, 330, 210, 84, 'rgba(244,240,232,.85)'); });
  const label = new THREE.Mesh(new THREE.CylinderGeometry(.475, .475, .78, 72, 1, true), new THREE.MeshStandardMaterial({ map: labelTex, roughness: .55 }));
  label.position.y = .68; bottle.add(label);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(.23, .24, .36, 48), inkMat); cap.position.y = 1.86; bottle.add(cap);
  add(bottle, new THREE.Vector3(2.6, 1.55, -.5), new THREE.Euler(0, -.7, .08), 2);

  /* 5 · Rotolo di carta */
  const roll = new THREE.Group();
  const rollTex = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#f6f2eb'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(120,100,80,.08)';
    for (let x = 6; x < w; x += 14) for (let y = 6; y < h; y += 14) { g.beginPath(); g.arc(x + (y / 14 % 2) * 7, y, 2, 0, 7); g.fill(); }
  });
  rollTex.wrapS = rollTex.wrapT = THREE.RepeatWrapping; rollTex.repeat.set(3, 2);
  roll.add(new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, 1.05, 72, 1, true), new THREE.MeshStandardMaterial({ map: rollTex, roughness: .88 })));
  const endTex = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#f1ebe1'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(110,90,70,.14)';
    for (let r = 84; r < 256; r += 4) { g.lineWidth = .3 + (r % 3) * .4; g.beginPath(); g.arc(256, 256, r, 0, 7); g.stroke(); }
  });
  const ends = new THREE.MeshStandardMaterial({ map: endTex, roughness: .9, side: THREE.DoubleSide });
  [-1, 1].forEach(sg => { const e = new THREE.Mesh(new THREE.RingGeometry(.2, .62, 72), ends); e.rotation.x = sg * Math.PI / 2; e.position.y = sg * .525; roll.add(e); });
  roll.add(new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, 1.05, 32, 1, true), new THREE.MeshStandardMaterial({ map: kraftPlain, roughness: .9, side: THREE.BackSide })));
  add(roll, new THREE.Vector3(.1, -2.9, .9), new THREE.Euler(Math.PI / 2, 0, .35), 3);

  /* 6 · Cartone pizza: avorio con il marchio, nient'altro */
  const lidTex = canvasTex(1024, 1024, (g, w, h) => { fibres(g, w, h, '#f1ebe0', 5000, .05); if (markImg) g.drawImage(markImg, w / 2 - 90, h / 2 - 93, 180, 185); });
  const pizza = new THREE.Mesh(new THREE.BoxGeometry(2.1, .26, 2.1), [ivory, ivory, new THREE.MeshStandardMaterial({ map: lidTex, roughness: .8 }), ivory, ivory, ivory]);
  add(pizza, new THREE.Vector3(-2.7, -1.85, -1.2), new THREE.Euler(.85, .35, -.1), 4);

  /* Layout: dove sta la composizione finita (a destra su pc, in alto su telefono) */
  let layout = { x: 3.3, y: 0, s: .95, wide: true };
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const visH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    const visW = visH * camera.aspect;
    if (camera.aspect > 1.15) layout = { x: visW * .24, y: -.05, s: Math.min(.9, visW / 17), wide: true };
    else layout = { x: 0, y: visH * .24, s: Math.min(.75, visW / 7.2, visH * .36 / 6), wide: false };
  }
  window.addEventListener('resize', resize); resize();

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('pointermove', e => { mouse.tx = e.clientX / innerWidth - .5; mouse.ty = e.clientY / innerHeight - .5; }, { passive: true });

  let visible = true, running = false, t0 = performance.now(), sp = 0;
  const MARK_ROT = new THREE.Euler(-.06, -.38, .03);

  function render(now) {
    const t = (now - t0) / 1000;
    const p = window.EMheroProgress || 0;
    sp += (p - sp) * (reduced ? 1 : .06);   // smorzato: lo scroll arriva morbido, mai a scatti
    mouse.x += (mouse.tx - mouse.x) * .04; mouse.y += (mouse.ty - mouse.y) * .04;

    /* l'ingresso del marchio (secondi da quando la scena è pronta) */
    const ti = debugT != null ? debugT : reduced ? 10 : t - .3;
    const draw = easeIO(seg(ti, 0, 1.7));       // il contorno si traccia
    const fill = ease(seg(ti, 1.3, 2.1));       // la faccia si riempie
    const depth = easeIO(seg(ti, 1.9, 3.1));    // prende spessore e si gira di tre quarti
    outlines.forEach(l => l.geometry.setDrawRange(0, Math.max(2, Math.round(l.userData.n * draw))));
    if (mark.userData.lineMat) mark.userData.lineMat.opacity = .9 * (1 - seg(ti, 2.2, 3));
    outlines.forEach(l => { l.visible = ti < 3.1; });
    markMat.opacity = fill;
    if (fill >= 1 && markMat.transparent) { markMat.transparent = false; markMat.needsUpdate = true; }
    markBody.scale.set(1, 1, lerp(.02, 1, depth));
    const idle = reduced ? 0 : Math.sin(t * .45) * .05;
    const bob = reduced ? 0 : Math.sin(t * .9) * .07 * depth;     // su e giù
    const tilt = reduced ? 0 : Math.sin(t * .7 + 1) * .035 * depth; // un'inclinazione appena
    
    /* lo scroll: dal marchio da solo al centro alla composizione */
    const a = easeIO(seg(sp, .03, .26));
    const introScale = layout.wide ? 1.25 : .9;
    const away = layout.wide ? ease(seg(sp, .6, .82)) : 0;   // per la seconda frase la composizione si sposta ancora a destra
    cluster.position.set(lerp(0, layout.x, a) + away * layout.x * .28, lerp(0, layout.y, a), -sp * 1.6 - away * 1.2);
    cluster.scale.setScalar(lerp(introScale, layout.s, a));
    // piatto girevole: una rotazione lenta e continua lungo tutto l'hero, più il mouse appena
    cluster.rotation.set(.06 + mouse.y * .08 * a, lerp(0, -.25, a) + mouse.x * .14 * a + ease(seg(sp, .2, 1)) * .75, 0);
    // il marchio resta quasi di fronte mentre gli oggetti gli girano intorno
    const turn = cluster.rotation.y;

    mark.rotation.set(MARK_ROT.x * depth + tilt, MARK_ROT.y * depth + idle * depth - turn * .75, MARK_ROT.z * depth + tilt * .4);
    mark.position.y = bob;
    items.forEach((o, i) => {
      const u = o.userData;
      const k = ease(seg(a, .15 + i * .1, .65 + i * .08));
      const fl = still ? 0 : Math.sin(t * .6 + u.phase) * .06;
      const out = 1 + (1 - k) * .9;
      o.position.set(u.base.x * out, u.base.y * out + fl, u.base.z * out - (1 - k) * 2);
      o.scale.setScalar(Math.max(.001, k));
      o.rotation.set(u.rot.x, u.rot.y + (1 - k) * .8, u.rot.z);
    });

    // la scatola si apre mentre la composizione gira
    const open = easeIO(seg(sp, .35, .7));
    flaps.forEach((f, i) => {
      const ang = .1 + open * (i < 2 ? 2.1 : 1.9);
      if (f.axis === 'x') f.p.rotation.x = f.dir * ang; else f.p.rotation.z = -f.dir * ang;
    });

    renderer.render(scene, camera);
    const settling = Math.abs(p - sp) > .0002 || Math.abs(mouse.tx - mouse.x) > .001 || Math.abs(mouse.ty - mouse.y) > .001;
    busy = settling || ti < 3.2;
    return !reduced;
  }
  let busy = true, lastDraw = 0;
  function loop(now) {
    if (!visible) { running = false; return; }
    if (touch && !busy && now - lastDraw < 31) { requestAnimationFrame(loop); return; }
    lastDraw = now;
    if (render(now)) requestAnimationFrame(loop); else running = false;
  }
  function start() { if (!running && visible) { running = true; requestAnimationFrame(loop); } }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) start(); }).observe(hero);
  }
  // lo scroll e il ridimensionamento rimettono in moto il ciclo, se si era fermato
  window.addEventListener('scroll', () => start(), { passive: true });
  window.addEventListener('resize', () => start());
  if (reduced) {
    const once = () => render(performance.now());
    window.addEventListener('scroll', () => requestAnimationFrame(once), { passive: true });
    window.addEventListener('resize', once);
    once();
  } else { t0 = performance.now(); start(); }
  canvas.classList.add('is-on');
  document.documentElement.classList.add('h3d-live');
}

if (canvas && hero) init().catch(err => { console.warn('Hero 3D non disponibile:', err); fail(); });
