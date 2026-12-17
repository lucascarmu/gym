// Escenas de cada ejercicio: cámara, pose de la persona y aparatos. La persona mira hacia +z.
// Los parámetros de pose se describen en pictos.js; los del lado derecho (x positivo) se
// reflejan solos al izquierdo, salvo los que van en left / right (ejercicios a un brazo).
import { limb, ball, box, disc, group, add, sub, mul, mix, norm, cross } from './pictos.js';

const X = [1, 0, 0];
const mid = (a, b) => mix(a, b, 0.5);
const post = (id, a, b, r = 0.03) => group(id, 'e', [limb(a, b, r)]);
const block = (id, c, w, h, d) => group(id, 'e', [box(c, [w, 0, 0], [0, h, 0], [0, 0, d])]);
// Caja inclinada: ancho en x, largo a lo largo de "along", espesor hacia "normal" (ambos en el plano y-z).
function tilted(id, c, w, along, length, thick, tone = 'e') {
  const u = norm(along);
  const n = cross(X, u);
  return group(id, tone, [box(c, [w, 0, 0], mul(u, length), mul(n, thick))]);
}
// Un par de piezas iguales, una de cada lado.
const pair = (fn) => [fn(-1, 'L'), fn(1, 'R')];

export function barbell(c, { length = 2, plate = 0.22, at = 0.78, thick = 0.07 } = {}) {
  const pL = sub(c, [at, 0, 0]);
  const pR = add(c, [at, 0, 0]);
  return [
    group('bar', 'e', [limb(pL, pR, 0.016)]),
    group('plateL', 'w', [disc(pL, X, plate, thick, 0.66)]),
    group('plateR', 'w', [disc(pR, X, plate, thick, 0.66)]),
    group('sleeveL', 'e', [limb(sub(pL, [thick / 2, 0, 0]), sub(c, [length / 2, 0, 0]), 0.02)]),
    group('sleeveR', 'e', [limb(add(pR, [thick / 2, 0, 0]), add(c, [length / 2, 0, 0]), 0.02)]),
  ];
}

function dumbbell(id, c, axis, { radius = 0.07, length = 0.2 } = {}) {
  const a = mul(norm(axis), length / 2);
  return group(id, 'w', [limb(sub(c, a), add(c, a), 0.017), disc(sub(c, a), axis, radius, 0.05), disc(add(c, a), axis, radius, 0.05)]);
}

// Máquina Smith: dos rieles, travesaño, patas y los carros que corren con la barra.
function smith(z, barY, { width = 0.72, height = 2.1 } = {}) {
  return [
    ...pair((s, k) => post(`rail${k}`, [s * width, 0, z], [s * width, height, z], 0.032)),
    post('railTop', [-width, height, z], [width, height, z], 0.032),
    ...pair((s, k) => post(`railFoot${k}`, [s * width, 0.02, z - 0.35], [s * width, 0.02, z + 0.35], 0.035)),
    ...pair((s, k) => block(`carriage${k}`, [s * width, barY, z], 0.045, 0.06, 0.045)),
  ];
}

// Sentado derecho, pies en el piso y manos sobre los muslos (base para ejercicios sentados).
const SEATED = {
  pelvis: [0, 0.57, 0], spine: [0, 1, -0.03], look: [0, 1, 0.08],
  hand: [0.16, 0.69, 0.3], elbow: [0.6, -0.2, -1],
  ankle: [0.19, 0.08, 0.47], knee: [0.15, 0.3, 1], foot: [0.12, 0, 1],
};

// Banco plano corto que se extiende hacia atrás desde z = back + 0.5.
const flatBench = (back) => [
  block('bench', [0, 0.405, back], 0.16, 0.025, 0.5),
  block('benchLegFront', [0, 0.19, back + 0.38], 0.12, 0.19, 0.03),
  block('benchLegBack', [0, 0.19, back - 0.38], 0.12, 0.19, 0.03),
];

// Torre de polea: columna, pie, guías y la pila de pesas (del lado stackSide en z).
function tower(id, x, z, height, { stackSide = -1 } = {}) {
  const back = z + stackSide * 0.17;
  return [
    post(`${id}Column`, [x, 0, z], [x, height, z], 0.05),
    post(`${id}Foot`, [x, 0.02, z - 0.3], [x, 0.02, z + 0.3], 0.04),
    ...pair((s, k) => post(`${id}Guide${k}`, [x + s * 0.1, 0, back], [x + s * 0.1, height * 0.75, back], 0.012)),
    group(`${id}Stack`, 'w', [box([x, 0.3, back], [0.13, 0, 0], [0, 0.17, 0], [0, 0, 0.06])]),
  ];
}

export const SCENES = {
  'press-plano': {
    camera: { yaw: 40, pitch: 32 },
    pose: {
      pelvis: [0, 0.6, 0.2], spine: [0, 0.03, -1], look: [0, 0.5, -0.87], // cabeza apenas levantada: si no, la tapa el pecho
      hand: [0.38, 1.15, -0.26], elbow: [0.925, -0.37, 0.092],
      ankle: [0.28, 0.08, 0.72], knee: [0.276, 0.921, 0.276], foot: [0.1, 0, 0.995],
    },
    props: (j) => [
      ...pair((s, k) => post(`upright${k}`, [s * 0.55, 0, -0.66], [s * 0.55, 1.3, -0.66])),
      ...pair((s, k) => post(`hook${k}`, [s * 0.55, 1.2, -0.66], [s * 0.55, 1.2, -0.56], 0.022)),
      post('rackBase', [-0.55, 0.02, -0.66], [0.55, 0.02, -0.66]),
      block('bench', [0, 0.42, -0.15], 0.16, 0.04, 0.6),
      block('benchLegHead', [0, 0.2, -0.55], 0.12, 0.19, 0.03),
      block('benchLegFoot', [0, 0.2, 0.32], 0.12, 0.19, 0.03),
      ...barbell(mid(j.handL, j.handR)),
    ],
  },

  'press-inclinado-smith': {
    camera: { yaw: 40, pitch: 26 },
    pose: {
      pelvis: [0, 0.6, 0.22], spine: [0, 0.616, -0.788], look: [0, 0.92, -0.39],
      hand: [0.38, 1.42, -0.08], elbow: [0.88, -0.44, -0.176],
      ankle: [0.26, 0.08, 0.76], knee: [0.276, 0.921, 0.276], foot: [0.1, 0, 0.995],
    },
    props: (j) => {
      const bar = mid(j.handL, j.handR);
      return [
        ...smith(-0.08, bar[1]),
        tilted('backPad', [0, 0.63, -0.11], 0.16, [0, 0.616, -0.788], 0.36, 0.04),
        block('seat', [0, 0.44, 0.3], 0.16, 0.03, 0.17),
        post('seatPost', [0, 0.02, 0.3], [0, 0.41, 0.3]),
        post('benchBase', [0, 0.02, -0.42], [0, 0.02, 0.55]),
        post('padStrut', [0, 0.02, -0.38], [0, 0.55, -0.15]),
        ...barbell(bar, { length: 1.86, plate: 0.2, at: 0.84, thick: 0.06 }),
      ];
    },
  },

  'aperturas-polea-arrodillado': {
    camera: { yaw: 62, pitch: 18 },
    pose: {
      pelvis: [0, 0.51, 0.3], spine: [0, 0.724, 0.69], look: [0, -0.148, 0.989],
      hand: [0.4, 0.834, 0.636], elbow: [0.691, -0.659, -0.296],
      thigh: [0.059, -0.991, 0.119], shin: [0, 0, -1], foot: [0, -0.287, -0.958],
    },
    props: (j) => [
      ...pair((s, k) => post(`tower${k}`, [s * 0.85, 0, 0], [s * 0.85, 2.1, 0], 0.05)),
      post('beam', [-0.85, 2.1, 0], [0.85, 2.1, 0], 0.045),
      ...pair((s, k) => post(`towerFoot${k}`, [s * 0.85, 0.02, -0.28], [s * 0.85, 0.02, 0.28], 0.04)),
      ...pair((s, k) => group(`pulley${k}`, 'e', [limb([s * 0.85, 1.98, 0], [s * 0.78, 1.95, 0.05], 0.02), disc([s * 0.78, 1.95, 0.05], [0.3, 0, 1], 0.075, 0.035)])),
      ...pair((s, k) => group(`cable${k}`, 'w', [limb([s * 0.78, 1.9, 0.06], j[`hand${k}`], 0.009), ball(j[`hand${k}`], 0.032)])),
    ],
  },

  'sillon-cuadriceps': {
    camera: { yaw: 74, pitch: 18 },
    pose: {
      pelvis: [0, 0.62, -0.08], spine: [0, 0.993, -0.119], look: [0, 0.999, 0.05],
      hand: [0.3, 0.56, 0.02], elbow: [0.287, 0, -0.958],
      thigh: [0.04, -0.02, 0.999], shin: [0, -0.232, 0.973], foot: [0, 0.973, 0.232],
    },
    props: (j) => {
      const shin = norm(sub(j.ankleR, j.kneeR));
      const ahead = cross(shin, X);
      const roller = add(add(j.ankleR, mul(shin, -0.06)), mul(ahead, 0.12));
      return [
        block('seat', [0, 0.47, 0.05], 0.2, 0.035, 0.25),
        tilted('backrest', [0, 0.83, -0.28], 0.2, [0, 1, -0.12], 0.28, 0.035),
        post('seatPost', [0, 0.02, 0.05], [0, 0.44, 0.05], 0.04),
        post('base', [0, 0.02, -0.4], [0, 0.02, 0.5], 0.04),
        ...pair((s, k) => post(`handle${k}`, [s * 0.3, 0.56, -0.1], [s * 0.3, 0.56, 0.12], 0.02)),
        post('pivot', [0.31, 0.47, 0.32], [0.31, j.kneeR[1], j.kneeR[2]], 0.03),
        post('lever', [0.31, j.kneeR[1], j.kneeR[2]], [0.31, roller[1], roller[2]], 0.025),
        group('roller', 'w', [limb([-0.31, roller[1], roller[2]], [0.31, roller[1], roller[2]], 0.055)]),
      ];
    },
  },

  'prensa': {
    camera: { yaw: 105, pitch: 22 },
    pose: {
      pelvis: [0, 0.48, 0], spine: [0, 0.622, -0.783], look: [0, 0.943, -0.333],
      hand: [0.3, 0.42, 0.05], elbow: [0.365, 0.183, -0.913],
      ankle: [0.17, 0.859, 0.499], knee: [0.226, 0.904, -0.362], foot: [0.15, 0.708, -0.691],
    },
    props: (j) => {
      const r = norm([0, 1, 1]); // hacia donde corre el carro
      const up = norm([0, 1, -1]); // sobre la plataforma, hacia los dedos
      const plate = add(add(mid(j.ankleL, j.ankleR), mul(r, 0.075)), mul(up, 0.07));
      const back = add(plate, mul(r, 0.1));
      const peg = add(add(plate, mul(r, 0.16)), mul(up, -0.16));
      const railFrom = add([0, 0.711, 0.351], mul(r, -0.25));
      const railTo = add([0, 0.98, 0.62], mul(r, 0.55));
      return [
        tilted('seatBack', [0, 0.52, -0.33], 0.2, [0, 0.62, -0.78], 0.36, 0.035),
        tilted('seatBottom', [0, 0.33, 0.08], 0.2, [0, 0.25, 0.97], 0.18, 0.035),
        post('seatPost', [0, 0.02, 0], [0, 0.3, 0.05], 0.04),
        ...pair((s, k) => post(`handle${k}`, [s * 0.3, 0.42, -0.08], [s * 0.3, 0.42, 0.15], 0.02)),
        ...pair((s, k) => post(`rail${k}`, add(add(railFrom, [s * 0.24, 0, 0]), mul(up, -0.2)), add(add(railTo, [s * 0.24, 0, 0]), mul(up, -0.2)), 0.03)),
        ...pair((s, k) => post(`frame${k}`, [s * 0.24, 0.02, -0.25], [s * 0.24, 0.02, 1.2], 0.035)),
        ...pair((s, k) => post(`leg${k}`, add(add(railTo, [s * 0.24, 0, 0]), mul(up, -0.2)), [s * 0.24, 0.02, add(railTo, mul(up, -0.2))[2]], 0.03)),
        tilted('platform', plate, 0.3, up, 0.26, 0.03),
        tilted('sled', back, 0.24, up, 0.3, 0.05),
        ...pair((s, k) => post(`horn${k}`, add(peg, [s * 0.24, 0, 0]), add(peg, [s * 0.48, 0, 0]), 0.02)),
        ...pair((s, k) => group(`plate${k}`, 'w', [disc(add(peg, [s * 0.36, 0, 0]), X, 0.17, 0.06, 0.66)])),
      ];
    },
  },

  'squat-guiado': {
    camera: { yaw: 40, pitch: 18 },
    pose: {
      pelvis: [0, 0.727, -0.192], spine: [0, 0.951, 0.309], look: [0, 0.955, 0.295],
      handOnTorso: [0.46, 0.05, -0.16], elbow: [0.249, -0.83, -0.498],
      ankle: [0.17, 0.08, 0.08], knee: [0.148, 0, 0.989], foot: [0.177, 0, 0.984],
    },
    props: (j) => {
      const bar = mid(j.handL, j.handR);
      return [...smith(-0.19, bar[1]), ...barbell(bar, { length: 1.86, plate: 0.2, at: 0.84, thick: 0.06 })];
    },
  },

  'deadlift': {
    camera: { yaw: 45, pitch: 18 },
    pose: {
      pelvis: [0, 0.57, -0.24], spine: [0, 0.5, 0.866], look: [0, 0.482, 0.876],
      hand: [0.27, 0.225, 0.15], elbow: [0, 0, -1],
      ankle: [0.15, 0.08, -0.02], knee: [0.146, 0.194, 0.97], foot: [0.119, 0, 0.993],
    },
    props: (j) => barbell(mid(j.handL, j.handR), { plate: 0.225 }),
  },

  'dorsalera': {
    camera: { yaw: 240, pitch: 14 },
    pose: {
      pelvis: [0, 0.62, 0], spine: [0, 0.984, -0.177], look: [0, 0.999, 0.05],
      hand: [0.48, 1.345, 0.06], elbow: [0.473, -0.788, -0.394],
      ankle: [0.2, 0.08, 0.5], knee: [0.188, 0.941, 0.282], foot: [0.1, 0, 0.995],
    },
    props: (j) => {
      const c = mid(j.handL, j.handR);
      return [
        block('seat', [0, 0.47, 0], 0.2, 0.035, 0.2),
        post('seatPost', [0, 0.02, 0], [0, 0.44, 0], 0.04),
        post('base', [0, 0.02, -0.3], [0, 0.02, 0.95], 0.04),
        group('thighPad', 'e', [limb([-0.24, 0.76, 0.36], [0.24, 0.76, 0.36], 0.05)]),
        post('padArm', [0, 0.76, 0.36], [0, 0.76, 0.78], 0.025),
        post('column', [0, 0, 0.8], [0, 2.02, 0.8], 0.06),
        post('topArm', [0, 2.02, 0.8], [0, 2.02, 0.02], 0.05),
        group('pulley', 'e', [disc([0, 1.94, 0.05], X, 0.07, 0.035)]),
        ...pair((s, k) => post(`guide${k}`, [s * 0.1, 0, 0.98], [s * 0.1, 1.6, 0.98], 0.015)),
        group('stack', 'w', [box([0, 0.43, 0.98], [0.14, 0, 0], [0, 0.17, 0], [0, 0, 0.07])]),
        group('cable', 'w', [limb([0, 1.88, 0.05], c, 0.009)]),
        group('bar', 'e', [
          limb(sub(c, [0.5, 0, 0]), add(c, [0.5, 0, 0]), 0.018),
          limb(sub(c, [0.5, 0, 0]), add(c, [-0.62, -0.07, 0]), 0.018),
          limb(add(c, [0.5, 0, 0]), add(c, [0.62, -0.07, 0]), 0.018),
        ]),
      ];
    },
  },

  // Pecho apoyado en un banco inclinado, boca abajo: las mancuernas suben hacia el cuerpo con
  // los codos abiertos hacia los costados.
  'posterior-mancuernas': {
    camera: { yaw: 140, pitch: 35 },
    pose: {
      pelvis: [0, 0.78, -0.05], spine: [0, 0.643, 0.766], look: [0, 0.55, 0.835],
      upper: [0.85, 0.5, -0.15], fore: [0, -1, 0],
      ankle: [0.16, 0.1, -0.55], knee: [0.05, 0.2, 1], foot: [0.1, -0.45, 1],
    },
    props: (j) => [
      tilted('pad', [0, 0.8, 0.23], 0.17, [0, 0.643, 0.766], 0.4, 0.025),
      post('padPost', [0, 0.02, 0.36], [0, 0.74, 0.32], 0.035),
      post('strut', [0, 0.02, -0.12], [0, 0.56, 0.0], 0.03),
      post('base', [0, 0.02, -0.25], [0, 0.02, 0.62], 0.035),
      ...pair((s, k) => dumbbell(`db${k}`, j[`hand${k}`], X)),
    ],
  },

  'biceps-scott': {
    camera: { yaw: 60, pitch: 20 },
    pose: {
      pelvis: [0, 0.66, -0.12], spine: [0, 0.993, 0.119], look: [0, 0.894, 0.447],
      upper: [0.1, -0.55, 0.829], fore: [0.048, 0.207, 0.977],
      ankle: [0.2, 0.08, 0.42], knee: [0.188, 0.941, 0.282], foot: [0.1, 0, 0.995],
    },
    props: (j) => [
      tilted('pad', [0, 0.865, 0.138], 0.26, [0, -0.553, 0.833], 0.13, 0.04),
      post('padPost', [0, 0.02, 0.32], [0, 0.78, 0.24], 0.035),
      post('padBase', [-0.3, 0.02, 0.32], [0.3, 0.02, 0.32], 0.035),
      block('seat', [0, 0.5, -0.12], 0.18, 0.035, 0.16),
      post('seatPost', [0, 0.02, -0.12], [0, 0.47, -0.12], 0.035),
      post('seatBase', [0, 0.02, -0.4], [0, 0.02, 0.32], 0.035),
      ...barbell(mid(j.handL, j.handR), { length: 1.2, plate: 0.13, at: 0.45, thick: 0.04 }),
    ],
  },

  // Sentado en un banco, un brazo: el otro descansa sobre el muslo.
  'curl-biceps': {
    camera: { yaw: 60, pitch: 12 }, // del lado del brazo que trabaja
    pose: {
      ...SEATED,
      left: { upper: [-0.08, -1, 0.12], fore: [-0.05, 0.62, 0.78] },
    },
    props: (j) => [...flatBench(-0.25), dumbbell('db', j.handL, X)],
  },

  // De pie al lado de la torre, polea baja del otro lado: el cable cruza por delante del cuerpo.
  'hombro-polea': {
    camera: { yaw: -30, pitch: 12 },
    pose: {
      pelvis: [0, 0.93, 0], spine: [0, 1, 0], look: [0, 1, 0.03],
      ankle: [0.13, 0.08, 0], knee: [0, 0, 1], foot: [0.15, 0, 1],
      right: { upper: [1, -0.12, 0.2], fore: [1, -0.05, 0.12] },
      left: { hand: [-0.47, 1.15, -0.04], elbow: [-0.3, -1, -0.3] },
    },
    props: (j) => [
      ...tower('tower', -0.55, -0.1, 2.1),
      group('pulley', 'e', [disc([-0.5, 0.15, 0.17], [0, 0, 1], 0.05, 0.03)]),
      group('cable', 'w', [limb([-0.47, 0.17, 0.2], j.handR, 0.009), ball(j.handR, 0.032)]),
    ],
  },

  // Sentado en un banco de espaldas a la polea baja: un brazo por encima de la cabeza estira hacia arriba.
  'triceps-uni': {
    camera: { yaw: -62, pitch: 12 },
    pose: {
      ...SEATED,
      right: { upper: [0.12, 1, 0.08], fore: [0.03, 0.7, -0.7] },
    },
    props: (j) => [
      ...flatBench(-0.3),
      ...tower('tower', 0, -1.05, 1.9),
      group('pulley', 'e', [disc([0, 0.15, -0.92], X, 0.06, 0.03)]),
      group('cable', 'w', [limb([0, 0.2, -0.9], j.handR, 0.009), ball(j.handR, 0.032)]),
    ],
  },

  // De pie frente a la polea alta: codos pegados al cuerpo, la barra baja hasta los muslos.
  'triceps-polea': {
    camera: { yaw: 75, pitch: 12 },
    pose: {
      pelvis: [0, 0.93, -0.05], spine: [0, 1, 0.1], look: [0, 0.95, 0.3],
      upper: [0.08, -1, -0.08], fore: [0, -0.7, 0.72],
      ankle: [0.14, 0.08, -0.02], knee: [0, 0, 1], foot: [0.12, 0, 1],
    },
    props: (j) => {
      const c = mid(j.handL, j.handR);
      return [
        ...tower('tower', 0, 0.52, 2.1, { stackSide: 1 }),
        post('topArm', [0, 2.06, 0.52], [0, 2.06, 0.38], 0.04),
        group('pulley', 'e', [disc([0, 1.99, 0.39], X, 0.06, 0.03)]),
        group('cable', 'w', [limb([0, 1.93, 0.39], c, 0.009)]),
        group('bar', 'e', [limb(sub(c, [0.28, 0, 0]), add(c, [0.28, 0, 0]), 0.018)]),
      ];
    },
  },

  // Sentado en la máquina de press de hombros, un brazo arriba; el otro descansa sobre el muslo.
  'press-militar-uni': {
    camera: { yaw: -38, pitch: 10 },
    pose: {
      ...SEATED,
      pelvis: [0, 0.62, -0.02], spine: [0, 1, -0.05], look: [0, 1, 0.05],
      ankle: [0.18, 0.08, 0.42],
      right: { upper: [0.35, 0.94, 0.05], fore: [0.05, 1, 0.05] },
    },
    props: (j) => {
      const grip = j.handR;
      const rear = [0.33, 1.7, -0.62];
      return [
        block('seat', [0, 0.445, 0.02], 0.18, 0.035, 0.2),
        post('seatPost', [0, 0.02, 0.02], [0, 0.41, 0.02], 0.04),
        tilted('backrest', [0, 0.92, -0.21], 0.18, [0, 1, -0.05], 0.3, 0.03),
        post('frame', [0, 0, -0.4], [0, 1.75, -0.4], 0.045),
        post('base', [0, 0.02, -0.75], [0, 0.02, 0.4], 0.04),
        post('crossbar', [-0.36, 1.75, -0.4], [0.36, 1.75, -0.4], 0.035),
        post('grip', sub(grip, [0, 0, 0.08]), add(grip, [0, 0, 0.08]), 0.02),
        post('lever', sub(grip, [0, 0, 0.08]), rear, 0.03),
        post('horn', rear, add(rear, [0.18, 0, 0]), 0.022),
        group('plate', 'w', [disc(add(rear, [0.1, 0, 0]), X, 0.17, 0.06, 0.66)]),
      ];
    },
  },

  // Sentado en la máquina, rodillo detrás de los tobillos: los talones van hacia abajo y atrás.
  'sillon-isquios': {
    camera: { yaw: 74, pitch: 18 },
    pose: {
      pelvis: [0, 0.62, -0.08], spine: [0, 0.96, -0.28], look: [0, 1, 0.05],
      hand: [0.3, 0.56, 0.02], elbow: [0.287, 0, -0.958],
      thigh: [0.04, -0.02, 1], shin: [0, -0.82, -0.57], foot: [0, 0.25, 1],
    },
    props: (j) => {
      const shin = norm(sub(j.ankleR, j.kneeR));
      const ahead = cross(shin, X);
      const roller = add(add(j.ankleR, mul(shin, -0.06)), mul(ahead, -0.11));
      const pad = [0, j.kneeR[1] + 0.13, j.kneeR[2] - 0.05];
      return [
        block('seat', [0, 0.47, 0.05], 0.2, 0.035, 0.25),
        tilted('backrest', [0, 0.85, -0.33], 0.2, [0, 0.96, -0.28], 0.28, 0.035),
        post('seatPost', [0, 0.02, 0.05], [0, 0.44, 0.05], 0.04),
        post('base', [0, 0.02, -0.45], [0, 0.02, 0.5], 0.04),
        ...pair((s, k) => post(`handle${k}`, [s * 0.3, 0.56, -0.1], [s * 0.3, 0.56, 0.12], 0.02)),
        group('thighPad', 'e', [limb(sub(pad, [0.24, 0, 0]), add(pad, [0.24, 0, 0]), 0.05)]),
        post('padArm', add(pad, [0.3, 0, 0]), [0.3, 0.5, 0.05], 0.025),
        post('pivot', [0.31, 0.47, 0.32], [0.31, j.kneeR[1], j.kneeR[2]], 0.03),
        post('lever', [0.31, j.kneeR[1], j.kneeR[2]], [0.31, roller[1], roller[2]], 0.025),
        group('roller', 'w', [limb([-0.31, roller[1], roller[2]], [0.31, roller[1], roller[2]], 0.055)]),
      ];
    },
  },

  // Colgado de una barra con los brazos estirados: las piernas suben rectas hasta quedar horizontales.
  'elevacion-piernas-colgado': {
    camera: { yaw: 62, pitch: 8 },
    pose: {
      pelvis: [0, 1.2, 0], spine: [0, 1, -0.12], look: [0, 1, 0.1],
      hand: [0.27, 2.22, 0.02], elbow: [0.5, 0, -0.5],
      thigh: [0.05, -0.05, 1], shin: [0.02, 0.02, 1], foot: [0, 1, 0.25],
    },
    props: () => [
      ...pair((s, k) => post(`post${k}`, [s * 0.62, 0, -0.05], [s * 0.62, 2.32, -0.05], 0.04)),
      ...pair((s, k) => post(`foot${k}`, [s * 0.62, 0.02, -0.4], [s * 0.62, 0.02, 0.3], 0.035)),
      ...pair((s, k) => post(`arm${k}`, [s * 0.62, 2.22, -0.05], [s * 0.62, 2.22, 0.02], 0.03)),
      group('bar', 'e', [limb([-0.66, 2.22, 0.02], [0.66, 2.22, 0.02], 0.02)]),
    ],
  },

  // Sentado frente a la polea baja, pies en la plataforma: un brazo tira de la manija hacia la cintura.
  'remo-uni-polea': {
    camera: { yaw: -70, pitch: 16 },
    pose: {
      pelvis: [0, 0.52, 0], spine: [0, 1, 0.05], look: [0, 1, 0.1],
      hand: [0.14, 0.7, 0.4], elbow: [0.6, -0.2, -1],
      ankle: [0.15, 0.38, 0.78], knee: [0, 1, 0.2], foot: [0.05, 1, 0.15],
      right: { hand: [0.22, 0.72, 0.1], elbow: [0.3, 0, -1] },
    },
    props: (j) => [
      block('bench', [0, 0.36, 0.2], 0.15, 0.025, 0.55),
      ...[[-0.25], [0.65]].map(([z], i) => block(`benchLeg${i}`, [0, 0.17, z], 0.11, 0.17, 0.03)),
      tilted('footplate', [0, 0.42, 0.88], 0.22, [0, 1, 0.25], 0.18, 0.02),
      post('footPost', [0, 0.02, 0.92], [0, 0.3, 0.92], 0.035),
      ...tower('tower', 0, 1.15, 1.7, { stackSide: 1 }),
      group('pulley', 'e', [disc([0, 0.3, 1.05], X, 0.06, 0.03)]),
      group('cable', 'w', [limb([0, 0.3, 1.0], j.handR, 0.009), ball(j.handR, 0.032)]),
    ],
  },
};
