import { test } from 'node:test';
import assert from 'node:assert/strict';
import { picture, draw, sceneParts, camera, pose, group, limb, ball, box, disc, add, sub, mul, norm, LINE, DEPTH } from '../js/pictos.js';
import { SCENES } from '../js/scenes.js';

// Cámara de frente: mira hacia −z, así que z mayor = más cerca. En pantalla, 1 m = 100.
const front = camera({ yaw: 0, pitch: 0 });
const wall = group('wall', 'e', [box([0, 0, 0], [0.5, 0, 0], [0, 0.5, 0], [0, 0, 0.05])]); // cara de adelante en z = 0.05

// Qué se ve en un punto de pantalla y si ahí hay línea (y qué pieza la causa).
function look(pic, sx, sy) {
  const [px, py] = pic.pixelOf(sx, sy).map(Math.floor);
  return { id: pic.idAt(px, py), line: pic.lineAt(px, py) };
}

// Ancho de la línea (en unidades del dibujo) bajo el borde de abajo de la pieza id, en la columna x.
function widthBelow(pic, id, sx, fromY) {
  let [px, py] = pic.pixelOf(sx, fromY).map(Math.floor);
  while (pic.idAt(px, py) === id) py++;
  let n = 0;
  while (pic.lineAt(px, py + n)) n++;
  return n / pic.res;
}

const anyLine = (pic) => pic.line.some((v) => v > 0);

test('the nearer piece is the one seen where two pieces overlap, whatever the input order', () => {
  const near = group('near', 'b', [ball([0.05, 0, 0.5], 0.2)]);
  const far = group('far', 'b', [ball([0, 0, 0], 0.2)]);
  assert.equal(look(picture([near, far], front, { res: 2 }), 5, 0).id, 'near');
  assert.equal(look(picture([far, near], front, { res: 2 }), 5, 0).id, 'near');
});

test('a piece floating in front of another leaves a line on the one behind, around its edge', () => {
  const bar = group('bar', 'b', [limb([-0.3, 0, 0.4], [0.3, 0, 0.4], 0.05)]);
  const pic = picture([wall, bar], front, { res: 4 });
  const below = look(pic, 0, 5.3); // justo debajo del borde de la barra (y de pantalla 5)
  assert.equal(below.id, 'wall');
  assert.equal(below.line, 'bar');
  assert.equal(look(pic, 0, 15).line, null); // lejos del borde no hay línea
});

test('a piece closer than DEPTH to what is behind it leaves no line', () => {
  const r = DEPTH * 0.6;
  const bar = group('bar', 'b', [limb([-0.3, 0, 0.05 + r], [0.3, 0, 0.05 + r], r)]); // apoyada en la pared
  assert.equal(anyLine(picture([wall, bar], front, { res: 4 })), false);
});

test('two bones meeting at a joint leave no line', () => {
  const arm = group('arm', 'b', [limb([0, 0, 0], [0.3, 0, 0], 0.058), limb([0.3, 0, 0], [0.3, 0.29, 0.05], 0.05)]);
  assert.equal(anyLine(picture([arm], front, { res: 4 })), false);
});

test('the line has the same width all along the edge', () => {
  const bar = group('bar', 'b', [limb([-0.3, 0, 0.4], [0.3, 0, 0.4], 0.05)]);
  const pic = picture([wall, bar], front, { res: 4 });
  for (const x of [-25, -12, 0, 9, 22]) {
    const w = widthBelow(pic, 'bar', x, 0);
    assert.ok(Math.abs(w - LINE) <= 2 / pic.res, `x ${x}: ancho ${w}, esperado ${LINE}`);
  }
});

test('where the gap closes the line stops instead of thinning', () => {
  // Una barra que sale de la pared y se aleja de ella: sin línea en la base, línea entera en el resto.
  const rod = group('rod', 'e', [limb([-0.3, 0, 0.08], [0.3, 0, 0.45], 0.03)]);
  const pic = picture([wall, rod], front, { res: 4 });
  const widths = [];
  for (let x = -29; x <= 27; x += 0.5) widths.push([x, widthBelow(pic, 'rod', x, 0)]);
  assert.equal(widths[0][1], 0, 'la base toca la pared');
  const start = widths.find(([, w]) => w > 0)[0];
  const cap = LINE / pic.k + 1; // la punta redondeada de la línea, en unidades de pantalla
  for (const [x, w] of widths.filter(([x]) => x > start + cap)) {
    assert.ok(Math.abs(w - LINE) <= 2 / pic.res, `x ${x}: ancho ${w}, esperado ${LINE}`);
  }
});

test('a sliver of a piece that barely peeks out from behind another is dropped', () => {
  const far = group('far', 'b', [limb([-0.3, 0, 0], [0.3, 0, 0], 0.05)]);
  const sliver = picture([far, group('near', 'b', [limb([-0.3, 0.015, 0.4], [0.3, 0.015, 0.4], 0.05)])], front, { res: 4 });
  const [px, py] = sliver.pixelOf(0, 4.7).map(Math.floor); // por debajo de la cercana y de su línea
  assert.equal(sliver.idAt(px, py), 'far');
  assert.equal(sliver.drawnAt(px, py), null);
  // Si asoma bastante, se dibuja.
  const plenty = picture([far, group('near', 'b', [limb([-0.3, 0.06, 0.4], [0.3, 0.06, 0.4], 0.05)])], front, { res: 4 });
  assert.equal(plenty.drawnAt(...plenty.pixelOf(0, 4.7).map(Math.floor)), 'far');
});

test('thin pieces such as a bar between two lines are kept', () => {
  const back = group('back', 'b', [box([0, 0, 0], [0.4, 0, 0], [0, 0.4, 0], [0, 0, 0.05])]);
  const rod = group('rod', 'e', [limb([-0.3, -0.1, 0.12], [0.3, -0.1, 0.12], 0.012)]);
  const arm = group('arm', 'b', [limb([0, -0.35, 0.4], [0, 0.35, 0.4], 0.05)]);
  const pic = picture([back, rod, arm], front, { res: 4 });
  for (const x of [-20, 20]) assert.equal(pic.drawnAt(...pic.pixelOf(x, 10).map(Math.floor)), 'rod', `x ${x}`);
});

test('a plate shows its ring as a line of the same width', () => {
  const plate = group('plate', 'w', [disc([0, 0, 0], [0, 0, 1], 0.22, 0.05, 0.7)]);
  const pic = picture([plate], front, { res: 4 });
  const ringAt = (r) => pic.lineAt(...pic.pixelOf(r * 100, 0).map(Math.floor));
  assert.equal(ringAt(0.22 * 0.7), 'plate');
  assert.equal(ringAt(0.22 * 0.4), null);
  assert.equal(ringAt(0.22 * 0.9), null);
  let n = 0;
  const [, py] = pic.pixelOf(0, 0).map(Math.floor);
  for (let px = Math.floor(pic.pixelOf(0, 0)[0]); px < pic.width; px++) if (pic.lineAt(px, py)) n++;
  assert.ok(Math.abs(n / pic.res - LINE) <= 2 / pic.res, `ancho ${n / pic.res}`);
});

test('every scene draws body and equipment without NaN', () => {
  for (const [key, scene] of Object.entries(SCENES)) {
    const { paths } = draw(scene, { res: 1.5 });
    assert.ok(paths.b.length > 100, `${key}: sin cuerpo`);
    assert.ok(paths.e.length > 50, `${key}: sin aparato`);
    assert.ok(!Object.values(paths).join('').includes('NaN'), `${key} tiene NaN`);
  }
});

test('in the bench presses the head is in sight', () => {
  for (const key of ['press-plano', 'press-inclinado-smith']) {
    const { groups, project } = sceneParts(SCENES[key]);
    const pic = picture(groups, project, { res: 2 });
    const head = groups.find((g) => g.id === 'head').shapes[0];
    let shown = 0;
    for (let py = 0; py < pic.height; py++) for (let px = 0; px < pic.width; px++) if (pic.drawnAt(px, py) === 'head') shown++;
    const full = Math.PI * (head.r * 100 * pic.k * pic.res) ** 2;
    assert.ok(shown / full > 0.5, `${key}: se ve ${(100 * shown / full).toFixed(0)} % de la cabeza`);
  }
});

test('the bar shows over the far plate and its near end shows over the near plate', () => {
  for (const key of ['press-plano', 'press-inclinado-smith', 'deadlift']) {
    const { groups, project } = sceneParts(SCENES[key]);
    const pic = picture(groups, project, { res: 3 });
    const center = (id) => groups.find((g) => g.id === id).shapes[0].c;
    const depth = (id) => project(center(id))[2];
    const [far, near] = depth('plateL') < depth('plateR') ? ['L', 'R'] : ['R', 'L'];
    // Un punto de la barra a 8 cm de cada disco: hacia adentro en el de atrás, hacia afuera en el de adelante.
    // En la Smith el carro tapa la barra justo delante del disco de atrás, así que ahí no se mira.
    const toward = (from, to, d) => add(center(from), mul(norm(sub(center(to), center(from))), d));
    const seen = (p) => look(pic, ...project(p)).id;
    if (key !== 'press-inclinado-smith') assert.equal(seen(toward(`plate${far}`, `plate${near}`, 0.08)), 'bar', `${key}: disco de atrás`);
    assert.equal(seen(toward(`plate${near}`, `plate${far}`, -0.08)), `sleeve${near}`, `${key}: disco de adelante`);
  }
});

test('a one-arm pose moves only that arm', () => {
  const base = { pelvis: [0, 0.5, 0], upper: [0, -1, 0], fore: [0, -1, 0], thigh: [0, -1, 0], shin: [0, -1, 0] };
  const both = pose(base);
  const one = pose({ ...base, right: { upper: [0, -1, 0], fore: [0, 0, 1] } });
  assert.deepEqual(one.handL, both.handL);
  assert.ok(one.handR[2] > both.handR[2] + 0.2);
});

test('the camera puts higher points higher on screen', () => {
  const cam = camera({ yaw: 40, pitch: 25 });
  assert.ok(cam([0, 1, 0])[1] < cam([0, 0, 0])[1]);
});
