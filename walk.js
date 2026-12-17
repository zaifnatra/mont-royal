const light = new T.DirectionalLight(0xffd5a6, 2.2),
  fill = new T.HemisphereLight(0xffe4dc, 0xb68887, 1.62)
light.position.set(-6, 4, -5)
scene.add(light, fill)
const rim = new T.DirectionalLight(0xff9260, 1.1)
rim.position.set(4, 2, 1)
scene.add(rim)
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
function mesh(parent, geo, color, x, y, z) {
  const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness: 0.77 }))
  m.position.set(x, y, z)
  parent.add(m)
  return m
}
function box(parent, color, x, y, z, w, h, d) {
  const m = mesh(parent, cube, color, x, y, z)
  m.scale.set(w, h, d)
  return m
}
const round = new T.SphereGeometry(0.5, 20, 14)
function oval(parent, color, x, y, z, w, h, d) {
  const m = mesh(parent, round, color, x, y, z)
  m.scale.set(w, h, d)
  return m
}
function tube(parent, color, x, y, z, r, h, r2 = r) {
  return mesh(parent, new T.CylinderGeometry(r, r2, h, 32), color, x, y, z)
}
const steel = 0x394054,
  white = 0xe3daca,
  gold = 0xffb128
function ring(r, y, size, color) {
  const m = mesh(scene, new T.TorusGeometry(r, size, 8, 256), color, 0, y, 0)
  m.rotation.x = pi / 2
  return m
}
for (let s of [3.8, 7.89, 7.96]) ring(s, -0.062, 0.073, steel)
ring(7.72, 0.003, 0.023, gold)
ring(7.63, 0.002, 0.007, white)
ring(7.96, -0.12, 0.013, 0xf9a538)
for (let i = 0; i < 192; i++) {
  let a = (tau * i) / 192,
    x = Math.sin(a),
    z = Math.cos(a)
  part(
    cube,
    5.36 * x,
    -0.108,
    5.36 * z,
    0.157,
    0.21,
    3.14,
    pick([0x978479, 0x856e64, 0x948176, 0x7d706b]),
    0,
    a,
  )
  part(cube, 6.65 * x, -0.106, 6.65 * z, 0.204, 0.21, 0.86, pick([0x978479, 0x856e64, 0x948176]), 0, a)
  part(cube, 7.45 * x, -0.107, 7.45 * z, 0.231, 0.21, 0.94, pick([0x917969, 0x998479, 0x92796b]), 0, a)
  part(cube, 7.83 * x, -0.1, 7.83 * z, 0.245, 0.19, 0.126, steel, 0, a)
  part(ball, 7.83 * x, -0.003, 7.83 * z, 0.042, 0.019, 0.042, white)
  if (i % 8 === 0) {
    part(cube, 3.82 * x, 0.525, 3.82 * z, 0.095, 1.15, 0.095, steel)
    part(cube, 3.82 * x, 1.06, 3.82 * z, 0.116, 0.073, 0.116, 0xffb461, 3)
    bar([7.9 * x, -0.24, 7.9 * z], [1.1 * x, -5.5, 1.1 * z], 0.25, steel)
  }
}
tube(scene, steel, 0, -0.245, 0, 7.97, 0.16)
for (let y of [0.29, 0.62, 1.12]) ring(3.82, y, y > 1 ? 0.05 : 0.015, steel)
// Latticework and pearl lights of the cross.
for (let i = -11; i < 5; i++) {
  let y = i * 2
  for (let j of [-1, 1]) {
    bar([j, y, -1], [j, y + 2, 1], 0.087, white)
    bar([j, y, 1], [j, y + 2, -1], 0.087, white)
    bar([-1, y, j], [1, y + 2, j], 0.087, white)
    bar([1, y, j], [-1, y + 2, j], 0.087, white)
    for (let k of [-1, 1]) {
      part(cube, j, y + 1, k, 0.18, 2, 0.18, white)
      for (let l = 0; l < 4; l++) part(ball, j * 1.11, y + l * 0.5, k * 1.11, 0.2, 0.2, 0.2, 0xffefcf, 3)
    }
  }
}
for (let j of [-1, 1]) {
  for (let k = 1; k <= 5; k++) {
    for (let z of [-0.98, 0.98]) {
      const x = j * (k - 0.5) * 1.8
      for (let y of [4, 6]) {
        part(cube, x, y, z, 1.8, 0.14, 0.14, white)
        for (let l = -1; l <= 1; l++) part(ball, x + l * 0.6, y, z * 1.1, 0.22, 0.22, 0.22, 0xffedc8, 3)
      }
      bar([x - 0.9, 4, z], [x + 0.9, 6, z], 0.1, white)
      bar([x - 0.9, 6, z], [x + 0.9, 4, z], 0.1, white)
    }
  }
}
flush()

// The walker faces local -Z. Hips, knees and shoulders pivot independently.
const pivot = group(scene),
  hips = group(pivot),
  torso = group(hips),
  head = group(torso, 0, 0.771, -0.04)
const ink = 0x192237,
  coat = 0xf09716,
  rust = 0xc94321,
  red = 0xd62d21
const legs = [],
  arms = []
for (let s of [-1, 1]) {
  let leg = group(hips, s * 0.115, 0, 0),
    shin = group(leg, 0, -0.4, 0)
  tube(leg, ink, 0, -0.18, 0, 0.114, 0.41, 0.09)
  oval(leg, ink, 0, -0.38, 0, 0.18, 0.18, 0.18)
  tube(shin, ink, 0, -0.175, 0, 0.091, 0.35, 0.075)
  tube(shin, 0x9b5530, 0, -0.315, 0, 0.099, 0.14)
  oval(shin, 0x804029, 0, -0.391, -0.048, 0.205, 0.157, 0.326)
  oval(shin, 0x231e25, 0, -0.44, -0.048, 0.22, 0.082, 0.34)
  legs.push({ leg, shin, s })
  let arm = group(torso, s * 0.246, 0.484, 0)
  oval(arm, coat, 0, -0.13, 0, 0.218, 0.46, 0.215)
  tube(arm, coat, 0, -0.329, -0.02, 0.105, 0.23, 0.081).rotation.x = 0.27
  tube(arm, 0xc96713, 0, -0.446, -0.05, 0.09, 0.054)
  oval(arm, ink, 0, -0.53, -0.08, 0.149, 0.21, 0.158)
  arm.rotation.z = s * 0.11
  arms.push({ arm, s })
}
oval(torso, ink, 0, 0.02, 0, 0.506, 0.29, 0.368)
tube(torso, coat, 0, 0.263, 0, 0.25, 0.531, 0.291).scale.z = 0.77
tube(torso, 0xc66414, 0, 0.026, 0, 0.294, 0.042).scale.z = 0.77
oval(torso, coat, 0, 0.511, 0, 0.58, 0.25, 0.438)
oval(torso, 0xed8112, 0, 0.493, 0.1, 0.61, 0.277, 0.466)
oval(head, 0xb56b4c, 0, 0.005, -0.007, 0.382, 0.42, 0.377)
for (let s of [-1, 1]) {
  oval(head, 0x271e27, s * 0.076, 0.003, -0.176, 0.026, 0.038, 0.025)
  oval(head, 0xb5694d, s * 0.18, -0.014, 0, 0.069, 0.089, 0.058)
}
oval(head, 0x3d2630, 0, 0.032, 0.046, 0.415, 0.371, 0.35)
for (let j = -3; j <= 3; j++)
  oval(head, 0x382431, j * 0.049, -0.043, 0.15 - Math.abs(j) * 0.018, 0.113, 0.212, 0.115)
oval(head, red, 0, 0.157, 0.021, 0.45, 0.383, 0.46)
tube(head, rust, 0, 0.095, 0.015, 0.234, 0.102)
for (let i = 0; i < 36; i++)
  oval(
    head,
    red,
    Math.sin((i * tau) / 36) * 0.23,
    0.095,
    0.015 + Math.cos((i * tau) / 36) * 0.23,
    0.021,
    0.109,
    0.021,
  )
oval(head, 0xffe2c4, 0.012, 0.351, 0.053, 0.122, 0.122, 0.122)
box(head, 0xffe0bd, 0.123, 0.096, 0.216, 0.065, 0.061, 0.013).rotation.y = 0.55
tube(torso, red, 0, 0.611, 0, 0.224, 0.12, 0.233)
const scarf = group(torso, -0.142, 0.606, 0.148)
let end = scarf,
  links = []
for (let i = 0; i < 11; i++) {
  const l = group(end, i ? -0.076 : 0, 0, 0)
  box(l, i === 8 || i === 9 ? 0xffc27d : red, -0.037, 0, 0, 0.083, 0.115, 0.021)
  links.push(l)
  end = l
}
const pack = group(torso, 0, 0.307, 0.247)
for (let s of [-1, 1]) {
  box(torso, 0x463337, s * 0.171, 0.31, 0.035, 0.056, 0.43, 0.35).rotation.z = -s * 0.066
  oval(pack, 0x153238, s * 0.175, -0.069, 0.01, 0.115, 0.222, 0.18)
}
box(pack, 0x193a42, 0, -0.025, 0.031, 0.377, 0.375, 0.223)
oval(pack, 0x26515a, 0, 0.136, 0.032, 0.4, 0.198, 0.26)
box(pack, 0x27545a, 0, 0.089, 0.151, 0.365, 0.153, 0.037)
box(pack, 0x1e4249, 0, -0.119, 0.156, 0.302, 0.138, 0.068)
for (let s of [-1, 1]) {
  box(pack, 0x9e5228, s * 0.119, 0.055, 0.18, 0.038, 0.205, 0.016)
  box(pack, 0xffbc60, s * 0.119, 0.018, 0.193, 0.05, 0.047, 0.018)
}
box(pack, 0xffba5e, 0, 0.094, 0.174, 0.07, 0.067, 0.01).rotation.z = pi / 4
const shadow = oval(pivot, 0x231d26, 0, 0.009, -7, 0.81, 0.01, 0.48)
shadow.material.transparent = true
shadow.material.opacity = 0.45
function pose(t, sit, walk, stride) {
  hips.position.set(0, 0.883 - 0.765 * sit - 0.127 * walk * Math.sin(stride) ** 2, -7.13 - 0.79 * sit)
  shadow.position.z = hips.position.z + 0.13
  torso.rotation.x = -0.045 - 0.105 * sit + 0.016 * Math.sin(t * 1.87)
  torso.rotation.y = 0.12 * walk * Math.sin(stride)
  head.rotation.y = 0.19 * Math.sin(t * 0.78) + 0.32 * sit
  head.rotation.x = 0.035 * Math.sin(t * 1.83)
  legs.forEach(({ leg, shin, s }) => {
    leg.rotation.x = sit * (1.52 + 0.045 * s) + walk * s * 0.58 * Math.sin(stride)
    shin.rotation.x =
      -sit * (1.43 + 0.1 * Math.sin(t * 1.8 + s)) - 0.61 * walk * Math.max(0, s * Math.cos(stride))
  })
  arms.forEach(({ arm, s }) => {
    arm.rotation.x = sit * 0.87 - s * 0.53 * walk * Math.sin(stride)
  })
  links.forEach((l, i) => {
    l.rotation.y = i === 0 ? 0.77 : 0.083 * Math.cos(4 * t - i * 0.65) - 0.041
    l.rotation.z = i === 0 ? 0.49 : 0.14 * Math.sin(4.5 * t - i * 0.58) - 0.018
  })
}

const birds = []
for (let i = 0; i < 12; i++) {
  const bird = group(scene)
  let wings = []
  for (let s of [-1, 1]) {
    let wing = group(bird)
    box(wing, ink, s * 0.45, 0, 0, 0.93, 0.052, 0.24).rotation.y = -s * 0.15
    wings.push(wing)
  }
  birds.push({ bird, wings, phase: rand() * tau })
}
function fly(t) {
  birds.forEach(({ bird, wings, phase }, i) => {
    const a = t * 0.021 + i * 0.041 - 1.04
    bird.position.set(
      Math.sin(a) * 108,
      14 + Math.sin(i * 4) * 3 + Math.cos(t + i) * 0.54,
      -Math.cos(a) * 108,
    )
    bird.rotation.y = -a + 0.73
    wings[0].rotation.z = 0.21 + Math.sin(5 * t + phase) * 0.37
    wings[1].rotation.z = -wings[0].rotation.z
  })
}
