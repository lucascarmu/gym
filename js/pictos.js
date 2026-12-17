// Motor de los pictogramas: cada ejercicio es una escena 3D simple (cápsulas, cajas y discos) que
// se fotografía con una cámara ortográfica en vista 3/4, como un render 3D: por cada punto de la
// imagen se busca qué pieza queda más cerca de la cámara. Todas las piezas de un tono van del mismo
// color, así el cuerpo queda como una sola silueta.
// Las líneas que separan piezas tienen siempre el mismo ancho y van solo donde la superficie que se
// ve salta de distancia: del lado de lo que queda atrás, pegadas al borde de lo que está adelante.
// Donde las piezas están a la misma distancia (hombro, codo, rodilla) no hay línea. La regla mira
// solo la imagen 3D, así que vale igual para cualquier pose o modelo.
// La foto se pasa a vector (trazos SVG) y se guarda ya hecha en js/dibujos.js (tools/dibujos.mjs).
//
// Ejes: x = costado de la persona, y = arriba, z = hacia donde mira. Medidas en metros.

const RAD = Math.PI / 180;
const EPS = 1e-9;
export const FRAME = [330, 200]; // tamaño de todos los dibujos (unidades del SVG): misma escala de línea en todos
export const LINE = 3; // ancho de las líneas, en unidades del SVG
export const DEPTH = 0.05; // salto de distancia a la cámara (m) desde el que va una línea
export const RES = 5; // píxeles por unidad del SVG al sacar la foto
const MARGIN = 5;
const TONES = ['e', 'w', 'b']; // orden en que se pintan los tonos

// ---------- Vectores ----------
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const mix = (a, b, t) => add(a, mul(sub(b, a), t));
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export function norm(a) {
  const l = len(a);
  return l < EPS ? [0, 0, 0] : mul(a, 1 / l);
}
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// ---------- Cámara ----------
// Devuelve una función que lleva un punto 3D a [x, y] de pantalla y su profundidad
// (mayor = más cerca de la cámara). project.view apunta hacia la cámara.
export function camera({ yaw = 40, pitch = 25 } = {}) {
  const cy = Math.cos(yaw * RAD), sy = Math.sin(yaw * RAD);
  const cp = Math.cos(pitch * RAD), sp = Math.sin(pitch * RAD);
  const right = [cy, 0, sy];
  const up = [sp * sy, cp, -sp * cy];
  const view = [-cp * sy, sp, cp * cy];
  const project = (p) => [dot(p, right) * 100, -dot(p, up) * 100, dot(p, view)];
  project.view = view;
  // Punto 3D que cae en (x, y) de pantalla con profundidad 0. Sumándole view · d se recorre la visual.
  project.at = (x, y) => add(mul(right, x / 100), mul(up, -y / 100));
  return project;
}

// ---------- Piezas ----------
export const limb = (a, b, r) => ({ kind: 'limb', a, b, r }); // cápsula de a a b
export const ball = (c, r) => ({ kind: 'ball', a: c, b: c, r });
// Caja: centro y tres semiejes perpendiculares entre sí (vectores).
export const box = (c, hx, hy, hz) => ({ kind: 'box', c, axes: [hx, hy, hz] });
// Disco (discos de pesas, poleas): centro, eje, radio, espesor y, si lleva, el aro grabado en la
// cara (fracción del radio).
export const disc = (c, axis, radius, thick, ring = 0) => ({ kind: 'disc', c, axis: norm(axis), radius, thick, ring });
// Grupo: nombre y tono de un conjunto de piezas. tone: b = cuerpo, e = máquina, w = peso.
export const group = (id, tone, shapes) => ({ id, tone, shapes });

// ---------- Visuales ----------
// Tramo de la visual que entra en la pieza: [profundidad de la cara de atrás, de la de adelante].
function sphereSpan(o, v, c, r) {
  const oc = sub(o, c);
  const b = dot(oc, v);
  const h = b * b - (dot(oc, oc) - r * r);
  if (h < 0) return null;
  const s = Math.sqrt(h);
  return [-b - s, -b + s];
}

function cylinderSpan(o, v, base, axis, length, r) {
  const oc = sub(o, base);
  const da = dot(v, axis), oa = dot(oc, axis);
  const dp = sub(v, mul(axis, da)), op = sub(oc, mul(axis, oa));
  const A = dot(dp, dp), B = 2 * dot(op, dp), C = dot(op, op) - r * r;
  let lo = -Infinity, hi = Infinity;
  if (A < 1e-12) {
    if (C > 0) return null;
  } else {
    const d = B * B - 4 * A * C;
    if (d < 0) return null;
    const s = Math.sqrt(d);
    lo = (-B - s) / (2 * A);
    hi = (-B + s) / (2 * A);
  }
  if (Math.abs(da) < 1e-12) {
    if (oa < 0 || oa > length) return null;
  } else {
    const t0 = -oa / da, t1 = (length - oa) / da;
    lo = Math.max(lo, Math.min(t0, t1));
    hi = Math.min(hi, Math.max(t0, t1));
  }
  return lo <= hi ? [lo, hi] : null;
}

function boxSpan(o, v, s) {
  const oc = sub(o, s.c);
  let lo = -Infinity, hi = Infinity;
  for (const h of s.axes) {
    const e = len(h);
    const oi = dot(oc, h) / e, di = dot(v, h) / e;
    if (Math.abs(di) < 1e-12) {
      if (Math.abs(oi) > e) return null;
      continue;
    }
    const t0 = (-e - oi) / di, t1 = (e - oi) / di;
    lo = Math.max(lo, Math.min(t0, t1));
    hi = Math.min(hi, Math.max(t0, t1));
    if (lo > hi) return null;
  }
  return [lo, hi];
}

function union(spans) {
  let out = null;
  for (const s of spans) if (s) out = out ? [Math.min(out[0], s[0]), Math.max(out[1], s[1])] : s;
  return out;
}

// La visual que pasa por (x, y) de pantalla, ¿entra en la pieza? Devuelve [atrás, adelante] o null.
function span(s, x, y, project) {
  const o = project.at(x, y);
  const v = project.view;
  if (s.kind === 'ball') return sphereSpan(o, v, s.a, s.r);
  if (s.kind === 'limb') {
    const ab = sub(s.b, s.a);
    const l = len(ab);
    if (l < 1e-6) return sphereSpan(o, v, s.a, s.r);
    return union([cylinderSpan(o, v, s.a, mul(ab, 1 / l), l, s.r), sphereSpan(o, v, s.a, s.r), sphereSpan(o, v, s.b, s.r)]);
  }
  if (s.kind === 'box') return boxSpan(o, v, s);
  return cylinderSpan(o, v, sub(s.c, mul(s.axis, s.thick / 2)), s.axis, s.thick, s.radius);
}

// ---------- Contornos de pantalla (para saber qué zona de la imagen ocupa cada pieza) ----------
function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const build = (list) => {
    const out = [];
    for (const q of list) {
      while (out.length >= 2 && turn(out.at(-2), out.at(-1), q) <= 0) out.pop();
      out.push(q);
    }
    return out.slice(0, -1);
  };
  return build(p).concat(build(p.reverse()));
}

function ring(c, axis, r, steps = 32) {
  const helper = Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = norm(cross(axis, helper));
  const v = cross(axis, u);
  return Array.from({ length: steps }, (_, i) => {
    const a = (i / steps) * Math.PI * 2;
    return add(c, add(mul(u, r * Math.cos(a)), mul(v, r * Math.sin(a))));
  });
}

const corners = (s) => [-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [-1, 1].map((k) =>
  add(s.c, add(mul(s.axes[0], i), add(mul(s.axes[1], j), mul(s.axes[2], k)))))));

const around = ([x, y], r, n) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2;
  return [x + r * Math.cos(a), y + r * Math.sin(a)];
});

const faces = (s) => [add(s.c, mul(s.axis, s.thick / 2)), sub(s.c, mul(s.axis, s.thick / 2))];

function outline(s, project) {
  if (s.kind === 'ball') return around(project(s.a), s.r * 100, 64);
  if (s.kind === 'limb') return hull([...around(project(s.a), s.r * 100, 48), ...around(project(s.b), s.r * 100, 48)]);
  if (s.kind === 'box') return hull(corners(s).map(project));
  return hull(faces(s).flatMap((f) => ring(f, s.axis, s.radius, 48)).map(project));
}

function bounds(points) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of points) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
}

// ---------- Persona ----------
// Largos de cada segmento (m) y grosor de cada parte. Iguales en todos los ejercicios.
export const BODY = { spine: 0.46, neck: 0.3, shoulder: 0.19, hip: 0.1, upper: 0.29, fore: 0.29, thigh: 0.44, shin: 0.43, foot: 0.14 };
const THICK = { torso: 0.14, shoulders: 0.075, hips: 0.085, head: 0.115, upper: 0.058, fore: 0.05, thigh: 0.08, shin: 0.064, foot: 0.045 };
const X = [1, 0, 0];
const ARM = ['upper', 'fore', 'hand', 'handOnTorso', 'elbow'];
const LEG = ['thigh', 'shin', 'ankle', 'knee', 'foot'];

// Dos huesos que llegan a un objetivo (brazo a la barra, pierna al piso). pole = hacia dónde dobla el codo o la rodilla.
function reach(root, target, l1, l2, pole) {
  const d = sub(target, root);
  const u = len(d) < EPS ? [0, -1, 0] : norm(d);
  const dist = clamp(len(d), Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3);
  const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  let side = norm(sub(pole, mul(u, dot(pole, u))));
  if (len(side) < 0.5) side = norm(cross(u, X));
  return [add(root, add(mul(u, l1 * cosA), mul(side, l1 * sinA))), add(root, mul(u, dist))];
}

// Arma las articulaciones a partir de los parámetros de una pose:
//   pelvis (punto), spine (dirección de la columna), look (dirección del cuello),
//   brazos: hand + elbow (mano a un punto) | handOnTorso [costado, arriba, adelante] + elbow | upper + fore (direcciones),
//   piernas: ankle + knee (tobillo a un punto) | thigh + shin (direcciones); foot = dirección del pie.
// Los parámetros sueltos son del lado derecho (x positivo) y se reflejan solos al izquierdo.
// Para un ejercicio a un brazo o una pierna, left / right traen los de ese lado, ya en coordenadas
// reales (sin reflejar), y reemplazan al brazo o la pierna entera de ese lado.
export function pose(P) {
  const spine = norm(P.spine ?? [0, 1, 0]);
  const front = cross(X, spine);
  const pelvis = P.pelvis;
  const chest = add(pelvis, mul(spine, BODY.spine));
  const j = { pelvis, chest, head: add(chest, mul(norm(P.look ?? spine), BODY.neck)) };
  for (const s of [1, -1]) {
    const k = s > 0 ? 'R' : 'L';
    const own = (s > 0 ? P.right : P.left) ?? {};
    const mirror = (v) => v && [v[0] * s, v[1], v[2]];
    const pick = (keys) => keys.some((key) => key in own)
      ? Object.fromEntries(keys.map((key) => [key, own[key]]))
      : Object.fromEntries(keys.map((key) => [key, mirror(P[key])]));
    const arm = pick(ARM);
    const leg = pick(LEG);
    const shoulder = add(chest, [s * BODY.shoulder, 0, 0]);
    const hip = add(pelvis, [s * BODY.hip, 0, 0]);
    let elbow, hand, knee, ankle;
    if (arm.upper) {
      elbow = add(shoulder, mul(norm(arm.upper), BODY.upper));
      hand = add(elbow, mul(norm(arm.fore), BODY.fore));
    } else {
      const [side, up, ahead] = arm.handOnTorso ?? [0, 0, 0];
      const target = arm.hand ?? add(chest, add([side, 0, 0], add(mul(spine, up), mul(front, ahead))));
      [elbow, hand] = reach(shoulder, target, BODY.upper, BODY.fore, arm.elbow ?? [0.3 * s, -1, -0.3]);
    }
    if (leg.thigh) {
      knee = add(hip, mul(norm(leg.thigh), BODY.thigh));
      ankle = add(knee, mul(norm(leg.shin), BODY.shin));
    } else {
      [knee, ankle] = reach(hip, leg.ankle, BODY.thigh, BODY.shin, leg.knee ?? [0, 0, 1]);
    }
    const toe = add(ankle, mul(norm(leg.foot ?? [0, 0, 1]), BODY.foot));
    Object.assign(j, {
      [`shoulder${k}`]: shoulder, [`elbow${k}`]: elbow, [`hand${k}`]: hand,
      [`hip${k}`]: hip, [`knee${k}`]: knee, [`ankle${k}`]: ankle, [`toe${k}`]: toe,
    });
  }
  return j;
}

export function person(j) {
  const arm = (k) => group(`arm${k}`, 'b', [
    limb(j[`shoulder${k}`], j[`elbow${k}`], THICK.upper),
    limb(j[`elbow${k}`], j[`hand${k}`], THICK.fore),
  ]);
  const leg = (k) => group(`leg${k}`, 'b', [
    limb(j[`hip${k}`], j[`knee${k}`], THICK.thigh),
    limb(j[`knee${k}`], j[`ankle${k}`], THICK.shin),
    limb(j[`ankle${k}`], j[`toe${k}`], THICK.foot),
  ]);
  return [
    group('torso', 'b', [limb(j.pelvis, j.chest, THICK.torso), limb(j.shoulderL, j.shoulderR, THICK.shoulders), limb(j.hipL, j.hipR, THICK.hips)]),
    group('head', 'b', [ball(j.head, THICK.head)]),
    arm('L'), arm('R'), leg('L'), leg('R'),
  ];
}


// Piezas de una escena: la cámara, las articulaciones de la persona y todos los grupos.
export function sceneParts(scene) {
  const project = camera(scene.camera);
  const joints = pose(scene.pose);
  return { project, joints, groups: [...scene.props(joints), ...person(joints)] };
}

// ---------- Foto ----------
// Por cada píxel: qué pieza se ve (la más cercana a la cámara), a qué distancia está su cara de
// adelante y la mitad del tramo que la visual recorre adentro de ella (en una cápsula o una bola,
// la distancia de su eje; en el borde de la pieza, la distancia de ese borde).
// El dibujo entra centrado en FRAME, con la misma escala de línea para todos.
export function picture(groups, project, { res = RES } = {}) {
  const parts = groups.flatMap((g) => g.shapes.map((s) => ({ s, id: g.id, tone: g.tone, box: bounds(outline(s, project)) })));
  const [minX, minY, maxX, maxY] = bounds(parts.flatMap(({ box: b }) => [[b[0], b[1]], [b[2], b[3]]]));
  const [FW, FH] = FRAME;
  const k = Math.min((FW - 2 * MARGIN) / (maxX - minX), (FH - 2 * MARGIN) / (maxY - minY)); // unidades del SVG por unidad de pantalla
  const ox = FW / 2 - ((minX + maxX) / 2) * k;
  const oy = FH / 2 - ((minY + maxY) / 2) * k;
  const W = Math.round(FW * res), H = Math.round(FH * res);
  const front = new Float32Array(W * H).fill(-Infinity);
  const mid = new Float32Array(W * H);
  const owner = new Int16Array(W * H).fill(-1);
  parts.forEach((P, i) => {
    const x0 = Math.max(0, Math.floor((P.box[0] * k + ox) * res)), x1 = Math.min(W - 1, Math.ceil((P.box[2] * k + ox) * res));
    const y0 = Math.max(0, Math.floor((P.box[1] * k + oy) * res)), y1 = Math.min(H - 1, Math.ceil((P.box[3] * k + oy) * res));
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const sp = span(P.s, ((px + 0.5) / res - ox) / k, ((py + 0.5) / res - oy) / k, project);
        const q = py * W + px;
        if (sp && sp[1] > front[q]) {
          front[q] = sp[1];
          mid[q] = (sp[0] + sp[1]) / 2;
          owner[q] = i;
        }
      }
    }
  });
  const toPixel = (p) => {
    const [x, y] = project(p);
    return [(x * k + ox) * res, (y * k + oy) * res];
  };
  const line = lines(W, H, res, owner, front, mid);
  engrave(parts, project, toPixel, W, res, owner, line);
  const gone = debris(parts, project, W, H, res, k, owner, line);
  const at = (px, py) => (px >= 0 && py >= 0 && px < W && py < H ? py * W + px : -1);
  return {
    width: W, height: H, res, k, ox, oy, parts, owner, front, line, gone,
    pixelOf: (sx, sy) => [(sx * k + ox) * res, (sy * k + oy) * res],
    idAt: (px, py) => (at(px, py) >= 0 && owner[at(px, py)] >= 0 ? parts[owner[at(px, py)]].id : null),
    lineAt: (px, py) => (at(px, py) >= 0 && line[at(px, py)] ? parts[line[at(px, py)] - 1].id : null),
    // Lo que queda dibujado en ese píxel (sin líneas ni restos sueltos).
    drawnAt: (px, py) => {
      const q = at(px, py);
      return q >= 0 && owner[q] >= 0 && !line[q] && !gone[q] ? parts[owner[q]].id : null;
    },
  };
}

// Aro grabado en la cara de los discos que lo llevan: una línea del mismo ancho que las demás,
// solo donde esa cara está a la vista.
function engrave(parts, project, toPixel, W, res, owner, line) {
  const half = (LINE * res) / 2;
  parts.forEach((P, i) => {
    const s = P.s;
    if (s.kind !== 'disc' || !s.ring) return;
    const face = dot(s.axis, project.view) >= 0 ? add(s.c, mul(s.axis, s.thick / 2)) : sub(s.c, mul(s.axis, s.thick / 2));
    const curve = ring(face, s.axis, s.radius * s.ring, 96).map(toPixel);
    const [x0, y0, x1, y1] = bounds(curve);
    for (let py = Math.max(0, Math.floor(y0 - half)); py <= Math.ceil(y1 + half); py++) {
      for (let px = Math.max(0, Math.floor(x0 - half)); px <= Math.min(W - 1, Math.ceil(x1 + half)); px++) {
        const q = py * W + px;
        if (owner[q] !== i || line[q]) continue;
        const c = [px + 0.5, py + 0.5];
        if (curve.some((a, n) => toSegment(c, a, curve[(n + 1) % curve.length]) <= half)) line[q] = i + 1;
      }
    }
  });
}

// Ancho natural de una pieza en pantalla (en píxeles): el grosor de una cápsula o una bola, o el
// lado más angosto de la silueta de una caja o un disco.
function naturalWidth(s, project, k, res) {
  if (s.kind === 'limb' || s.kind === 'ball') return 2 * s.r * 100 * k * res;
  const poly = outline(s, project);
  let best = Infinity;
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let far = 0;
    for (const p of poly) far = Math.max(far, Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / l);
    best = Math.min(best, far);
  });
  return best * k * res;
}

// Restos sueltos: un pedazo de una pieza que asoma apenas entre líneas o detrás de otra (mucho más
// angosto que la pieza, y además finito o chico) se saca; quedaría como una astilla. Las piezas
// finas de por sí (barras, cables) no son restos: su pedazo es tan ancho como ellas.
function debris(parts, project, W, H, res, k, owner, line) {
  const n = W * H;
  const tone = new Int8Array(n).fill(-1);
  for (let q = 0; q < n; q++) if (owner[q] >= 0 && !line[q]) tone[q] = TONES.indexOf(parts[owner[q]].tone);
  // Distancia (aproximada) de cada píxel al borde de su zona.
  const dist = new Float32Array(n);
  for (let q = 0; q < n; q++) dist[q] = tone[q] >= 0 ? 1e9 : 0;
  for (const s of [1, -1]) {
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        const x = s > 0 ? i : W - 1 - i, y = s > 0 ? j : H - 1 - j, q = y * W + x;
        if (!dist[q]) continue;
        for (const [dx, dy, c] of [[-s, 0, 1], [0, -s, 1], [-s, -s, Math.SQRT2], [s, -s, Math.SQRT2]]) {
          const nx = x + dx, ny = y + dy;
          const m = ny * W + nx;
          const d = nx < 0 || ny < 0 || nx >= W || ny >= H || tone[m] !== tone[q] ? c : dist[m] + c;
          if (d < dist[q]) dist[q] = d;
        }
      }
    }
  }
  const natural = parts.map((P) => naturalWidth(P.s, project, k, res));
  const gone = new Uint8Array(n);
  const seen = new Uint8Array(n);
  for (let q0 = 0; q0 < n; q0++) {
    if (tone[q0] < 0 || seen[q0]) continue;
    const piece = [q0];
    seen[q0] = 1;
    let deepest = 0, widest = 0;
    for (let i = 0; i < piece.length; i++) {
      const q = piece[i];
      deepest = Math.max(deepest, dist[q]);
      widest = Math.max(widest, natural[owner[q]]);
      const x = q % W, y = (q - x) / W;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const m = ny * W + nx;
          if (!seen[m] && tone[m] === tone[q0]) {
            seen[m] = 1;
            piece.push(m);
          }
        }
      }
    }
    const width = 2 * deepest;
    if (width < 0.4 * widest && (width < 1.5 * LINE * res || piece.length < 50 * res * res)) for (const q of piece) gone[q] = 1;
  }
  return gone;
}

// Líneas: donde un píxel de una pieza toca a otro de otra pieza que está adelante por más de DEPTH,
// ese píxel es el arranque de una línea. La línea ocupa todo lo que queda atrás de esa pieza de
// adelante a menos de LINE de su borde: siempre el mismo ancho, y se corta en seco donde el salto
// de distancia baja de DEPTH. Los arranques sueltos más cortos que una vez y media el ancho se
// descartan (serían muescas). Devuelve, por píxel, 1 + la pieza que causa la línea (0 = sin línea).
function lines(W, H, res, owner, front, mid) {
  const n = W * H;
  const reachD = new Float32Array(n);
  const by = new Int16Array(n).fill(-1);
  const seeds = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const q = y * W + x;
      const o = owner[q];
      if (o < 0) continue;
      let best = -Infinity, who = -1;
      for (const a of [x > 0 ? q - 1 : -1, x < W - 1 ? q + 1 : -1, y > 0 ? q - W : -1, y < H - 1 ? q + W : -1]) {
        if (a < 0 || owner[a] < 0 || owner[a] === o || front[a] <= front[q]) continue;
        if (mid[a] - front[q] > DEPTH && mid[a] > best) {
          best = mid[a];
          who = owner[a];
        }
      }
      if (who >= 0) {
        reachD[q] = best;
        by[q] = who;
        seeds.push(q);
      }
    }
  }
  const r = LINE * res - 0.5;
  const keep = new Uint8Array(n);
  const seen = new Uint8Array(n);
  for (const s of seeds) {
    if (seen[s]) continue;
    const piece = [s];
    seen[s] = 1;
    for (let i = 0; i < piece.length; i++) {
      const q = piece[i];
      const x = q % W, y = (q - x) / W;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const m = ny * W + nx;
          if (by[m] >= 0 && !seen[m]) {
            seen[m] = 1;
            piece.push(m);
          }
        }
      }
    }
    if (piece.length >= 1.5 * r) for (const q of piece) keep[q] = 1;
  }
  const R = Math.ceil(r);
  const disk = [];
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) if (dx * dx + dy * dy <= r * r) disk.push([dx, dy]);
  const line = new Int16Array(n);
  for (const s of seeds) {
    if (!keep[s]) continue;
    const sx = s % W, sy = (s - sx) / W;
    const limit = reachD[s] - DEPTH;
    for (const [dx, dy] of disk) {
      const x = sx + dx, y = sy + dy;
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const q = y * W + x;
      if (line[q] || owner[q] < 0 || owner[q] === by[s] || front[q] >= limit) continue;
      line[q] = by[s] + 1;
    }
  }
  return line;
}

// ---------- De la foto al vector ----------
// Cada tono es una máscara (sus píxeles sin las líneas) que se suaviza apenas y se recorre con
// marching squares para sacar sus contornos. Cada tono se extiende un píxel por debajo de los tonos
// que se pintan después, así no aparece una rendija donde dos tonos se tocan.
function trace(pic) {
  const { width: W, height: H, res, owner, line, gone, parts } = pic;
  const tone = new Int8Array(W * H).fill(-1);
  for (let q = 0; q < W * H; q++) if (owner[q] >= 0 && !line[q] && !gone[q]) tone[q] = TONES.indexOf(parts[owner[q]].tone);
  const paths = {};
  TONES.forEach((t, i) => {
    const mask = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const q = y * W + x;
        if (tone[q] === i) mask[q] = 1;
        else if (tone[q] > i) {
          for (let dy = -1; dy <= 1 && !mask[q]; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const nx = x + dx, ny = y + dy;
              if (nx >= 0 && ny >= 0 && nx < W && ny < H && tone[ny * W + nx] === i) { mask[q] = 1; break; }
            }
          }
        }
      }
    }
    paths[t] = pathOf(contours(blur(mask, W, H), W, H).map((loop) => loop.map(([x, y]) => [(x - 0.5) / res, (y - 0.5) / res])));
  });
  return paths;
}

function blur(src, W, H) {
  const k = [0.0545, 0.2442, 0.4026, 0.2442, 0.0545]; // gaussiana de 0.8 píxeles
  const tmp = new Float32Array(W * H), out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let v = 0;
      for (let i = -2; i <= 2; i++) v += k[i + 2] * src[y * W + clamp(x + i, 0, W - 1)];
      tmp[y * W + x] = v;
    }
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let v = 0;
      for (let i = -2; i <= 2; i++) v += k[i + 2] * tmp[clamp(y + i, 0, H - 1) * W + x];
      out[y * W + x] = v;
    }
  }
  return out;
}

// Contornos cerrados de la zona donde f > 0.5 (marching squares). La grilla se rodea de ceros, así
// todos los contornos cierran. Los puntos salen en coordenadas de la grilla rodeada (píxel x → x + 1).
function contours(f, W, H) {
  const PW = W + 2, PH = H + 2;
  const val = (i, j) => (i < 1 || j < 1 || i > W || j > H ? 0 : f[(j - 1) * W + (i - 1)]);
  const point = (e) => {
    const c = e >> 1, i = c % PW, j = (c - i) / PW;
    if (e & 1) {
      const a = val(i, j), b = val(i, j + 1);
      return [i, j + (0.5 - a) / (b - a)];
    }
    const a = val(i, j), b = val(i + 1, j);
    return [i + (0.5 - a) / (b - a), j];
  };
  const segA = [], segB = [];
  for (let j = 0; j < PH - 1; j++) {
    for (let i = 0; i < PW - 1; i++) {
      const tl = val(i, j), tr = val(i + 1, j), br = val(i + 1, j + 1), bl = val(i, j + 1);
      const c = (tl > 0.5 ? 8 : 0) | (tr > 0.5 ? 4 : 0) | (br > 0.5 ? 2 : 0) | (bl > 0.5 ? 1 : 0);
      if (c === 0 || c === 15) continue;
      const top = 2 * (j * PW + i), bottom = 2 * ((j + 1) * PW + i), left = 2 * (j * PW + i) + 1, right = 2 * (j * PW + i + 1) + 1;
      const center = (tl + tr + br + bl) / 4 > 0.5;
      const add2 = (a, b) => { segA.push(a); segB.push(b); };
      switch (c) {
        case 1: case 14: add2(left, bottom); break;
        case 2: case 13: add2(bottom, right); break;
        case 3: case 12: add2(left, right); break;
        case 4: case 11: add2(top, right); break;
        case 6: case 9: add2(top, bottom); break;
        case 7: case 8: add2(left, top); break;
        case 5:
          if (center) { add2(left, top); add2(bottom, right); } else { add2(top, right); add2(left, bottom); }
          break;
        case 10:
          if (center) { add2(top, right); add2(left, bottom); } else { add2(left, top); add2(bottom, right); }
          break;
      }
    }
  }
  const byEdge = new Map();
  segA.forEach((a, s) => {
    for (const e of [a, segB[s]]) {
      const list = byEdge.get(e);
      if (list) list.push(s); else byEdge.set(e, [s]);
    }
  });
  const used = new Uint8Array(segA.length);
  const loops = [];
  for (let s0 = 0; s0 < segA.length; s0++) {
    if (used[s0]) continue;
    const loop = [];
    let s = s0, e = segA[s0];
    while (s !== undefined && !used[s]) {
      used[s] = 1;
      loop.push(point(e));
      e = segA[s] === e ? segB[s] : segA[s];
      const [p, q] = byEdge.get(e);
      s = p === s ? q : p;
    }
    if (loop.length > 2) loops.push(loop);
  }
  return loops;
}

const area2 = (poly) => poly.reduce((acc, [x, y], i) => {
  const [x2, y2] = poly[(i + 1) % poly.length];
  return acc + x * y2 - x2 * y;
}, 0);

// Distancia de p al segmento a-b.
function toSegment([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 ? clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

// Simplifica una línea abierta (Ramer–Douglas–Peucker) sin recursión.
function simplify(points, tol) {
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let far = 0, at = -1;
    for (let i = a + 1; i < b; i++) {
      const d = toSegment(points[i], points[a], points[b]);
      if (d > far) { far = d; at = i; }
    }
    if (far > tol) {
      keep[at] = 1;
      stack.push([a, at], [at, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

// Contornos → trazo SVG (en décimas de unidad, con movimientos relativos para que pese poco).
function pathOf(loops) {
  const num = (t) => {
    const s = (Math.abs(t) / 10).toString().replace(/^0\./, '.');
    return t < 0 ? `-${s}` : s;
  };
  const pair = (dx, dy) => {
    const a = num(dx), b = num(dy);
    return a + (b.startsWith('-') ? '' : ' ') + b;
  };
  let d = '';
  for (const loop of loops) {
    if (Math.abs(area2(loop)) < 0.8) continue; // motas sueltas
    const far = loop.reduce((best, p, i) => (Math.hypot(p[0] - loop[0][0], p[1] - loop[0][1]) > Math.hypot(loop[best][0] - loop[0][0], loop[best][1] - loop[0][1]) ? i : best), 0);
    const pts = [...simplify(loop.slice(0, far + 1), 0.06), ...simplify([...loop.slice(far), loop[0]], 0.06).slice(1, -1)]
      .map(([x, y]) => [Math.round(x * 10), Math.round(y * 10)]);
    let [px, py] = pts[0];
    let part = `M${num(px)} ${num(py)}l`;
    let moved = 0;
    for (const [x, y] of pts.slice(1)) {
      if (x === px && y === py) continue;
      const p = pair(x - px, y - py);
      part += moved && !p.startsWith('-') ? ` ${p}` : p;
      px = x; py = y; moved++;
    }
    if (moved >= 2) d += `${part}z`;
  }
  return d;
}

// Dibujo de una escena: el encuadre (igual para todos) y un trazo por tono.
export function draw(scene, opts) {
  const { groups, project } = sceneParts(scene);
  const pic = picture(groups, project, opts);
  return { viewBox: `0 0 ${FRAME[0]} ${FRAME[1]}`, paths: trace(pic), picture: pic };
}
