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
const round = new T.SphereGeometry(0.5, 16, 10)
function oval(parent, color, x, y, z, w, h, d) {
  const m = mesh(parent, round, color, x, y, z)
  m.scale.set(w, h, d)
  return m
}
function tube(parent, color, x, y, z, r, h, r2 = r) {
  return mesh(parent, new T.CylinderGeometry(r, r2, h, 18), color, x, y, z)
}
const steel = 0x394054,
  white = 0xe3daca
function ring(r, y, size, color) {
  const m = mesh(scene, new T.TorusGeometry(r, size, 8, 256), color, 0, y, 0)
  m.rotation.x = pi / 2
  return m
}
// Suspended steel annulus and trusses. This catwalk is fictional.
const crossHeading = 104 * rad,
  structure = group(scene)
structure.rotation.y = -crossHeading
for (const r of [6.08, 7.89, 7.96]) ring(r, -0.058, 0.072, steel)
ring(7.88, -0.09, 0.055, 0x6b574a)
ring(7.76, 0.013, 0.022, 0xb18857)
ring(7.93, -0.151, 0.014, 0x965e32)
const railing = group(scene)
for (let i = 0; i < 256; i++) {
  const a = (i * tau) / 256,
    x = Math.sin(a),
    z = Math.cos(a)
  for (let j = 0; j < 4; j++) {
    const r = 6.3 + j * 0.444
    const panel = [0x9298a0, 0xa5a6ab, 0x9ca0a9, 0x868d99][(Math.floor(i / 4) + j * 3) % 4]
    part(cube, r * x, -0.064, r * z, r * 0.025, 0.113, 0.44, panel, 5, a)
  }
  part(cube, x * 7.845, -0.081, z * 7.845, 0.199, 0.163, 0.15, 0x4e5863, 0, a)
  if (i % 2 === 0) part(ball, 7.83 * x, 0.003, 7.83 * z, 0.035, 0.021, 0.035, white)
  if (i % 4 !== 0) part(cube, 7.66 * x, 0.003, 7.66 * z, 0.141, 0.013, 0.042, 0xc8ae79, 0, a)
  if (i % 8 === 0) {
    // Flush expansion ribs and low, shielded amber markers at each structural bay.
    part(cube, 6.92 * x, 0.001, 6.92 * z, 0.052, 0.023, 1.62, 0x626672, 0, a)
    part(cube, 7.88 * x, -0.058, 7.88 * z, 0.13, 0.073, 0.086, 0x3d3c45, 0, a)
    part(cube, 7.932 * x, -0.056, 7.932 * z, 0.094, 0.022, 0.015, 0xffbb65, 3, a)
    part(cube, 7 * x, -0.14, 7 * z, 0.08, 0.29, 1.84, steel, 0, a)
    bar([7.9 * x, -0.23, 7.9 * z], [1 * x, -4.1, z], 0.135, steel)
    bar([6.1 * x, -0.23, 6.1 * z], [1 * x, -0.23, z], 0.19, steel)
    bar([2 * x, -3.52, 2 * z], [4.7 * x, -0.27, 4.7 * z], 0.09, steel)
  }
}
flush()
for (let j = 0; j < 32; j++) {
  const a = (j * tau) / 32,
    x = Math.sin(a),
    z = Math.cos(a)
  part(cube, 6.11 * x, 0.534, 6.11 * z, 0.062, 1.13, 0.062, steel)
  part(cube, 6.11 * x, 0.038, 6.11 * z, 0.154, 0.078, 0.144, 0x555968, 0, a)
  part(cube, 6.133 * x, 0.961, 6.133 * z, 0.084, 0.058, 0.061, steel, 0, a)
  part(cube, 6.17 * x, 0.958, 6.17 * z, 0.047, 0.026, 0.018, 0xffbc78, 3, a)
}
flush(railing)
for (const y of [0.25, 0.52, 0.79, 1.1]) railing.add(ring(6.11, y, y > 1 ? 0.044 : 0.009, steel))
// 31.4 m cross with a narrow, double-braced lattice and perimeter lamps.
const lamps = []
function bulb(x, y, z) {
  part(cube, x, y, z * 0.945, 0.105, 0.114, 0.105, 0x575764)
  part(ball, x, y, z, 0.102, 0.102, 0.102, 0xffecce, 3)
  lamps.push(x, y, z)
}
const zinc = 0x777b83
for (let j = 0; j < 22; j++) {
  const y = -21.4 + j * 1.425
  for (const s of [-1, 1]) {
    for (const side of [-1, 1]) {
      bar([s * 0.72, y, side * 0.72], [s * 0.72, y + 1.425, -side * 0.72], 0.044, zinc)
      bar([s * 0.72, y, side * 0.72], [-s * 0.72, y + 1.425, side * 0.72], 0.044, zinc)
      part(cube, s * 0.72, y + 0.7125, side * 0.72, 0.095, 1.425, 0.095, 0x545867)
      part(cube, s * 0.72, y, side * 0.72, 0.149, 0.22, 0.149, 0x686b75)
      for (let i = 0; i < 4; i++) bulb(s * 0.795, y + i * 0.35625, side * 0.8)
    }
    part(cube, 0, y, s * 0.72, 1.5, 0.063, 0.064, zinc)
    part(cube, s * 0.72, y, 0, 0.064, 0.063, 1.5, zinc)
  }
}
for (const s of [-1, 1]) {
  for (let j = 0; j < 3; j++) {
    const x = s * (1.43 + j * 1.43)
    for (const side of [-1, 1]) {
      const z = side * 0.72
      for (const y of [4.25, 5.675]) {
        part(cube, x, y, z, 1.44, 0.098, 0.098, 0x545867)
        for (let l = -2; l < 2; l++) bulb(x + l * 0.356, y, z * 1.13)
        part(cube, x + s * 0.715, y, 0, 0.071, 0.071, 1.5, zinc)
      }
      part(cube, x + s * 0.715, 4.96, z, 0.08, 1.43, 0.08, zinc)
      bar([x - 0.716, 4.25, z], [x + 0.716, 5.675, z], 0.05, zinc)
      bar([x + 0.716, 4.25, z], [x - 0.716, 5.675, z], 0.05, zinc)
    }
  }
}
flush(structure)
const halos = shader(
  `
 void main(){
  vec4 mv=modelViewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(235.*projectionMatrix[1][1]/-mv.z,3.,86.);
 }`,
  `
 void main(){
  float r=length(gl_PointCoord-.5);
  float falloff=(1.-smoothstep(.26,.5,r))*(1.85*exp(-20.*r)+.18*exp(-7.*r));
  gl_FragColor=vec4(1.,.83,.69,(.09+.91*n)*falloff);
 }`,
)
halos.depthWrite = false
halos.depthTest = false
halos.transparent = true
halos.blending = T.AdditiveBlending
const bulbs = new T.BufferGeometry()
bulbs.setAttribute('position', new T.Float32BufferAttribute(lamps, 3))
structure.add(new T.Points(bulbs, halos))

// Local -Z is forward. Bake clothing details into one mesh per moving joint.
const pivot = group(scene),
  hips = group(pivot),
  torso = group(hips),
  head = group(torso, 0, 0.733, -0.023)
const ink = 0x243643,
  denim = 0x394952,
  boot = 0x784631,
  coat = 0xd6713c,
  seam = 0x8b3e2b,
  yoke = 0x8d3d30,
  oat = 0xf4d5a2,
  plum = 0x862c4a,
  berry = 0xac3f5a,
  pine = 0x456456,
  moss = 0x607d60,
  leather = 0xb48152,
  skin = 0xbe815e,
  hair = 0x392828
const knit = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 })
function bakeJoint(joint) {
  const pieces = joint.children.filter((piece) => piece.isMesh)
  const pos = [],
    norm = [],
    rgb = [],
    indices = []
  for (const piece of pieces) {
    piece.updateMatrix()
    const geo = piece.geometry.clone()
    geo.applyMatrix4(piece.matrix)
    const p = geo.attributes.position,
      n = geo.attributes.normal,
      c = piece.material.color
    const offset = pos.length / 3,
      index = geo.index
    for (let i = 0; i < (index ? index.count : p.count); i++)
      indices.push(offset + (index ? index.getX(i) : i))
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i))
      norm.push(n.getX(i), n.getY(i), n.getZ(i))
      rgb.push(c.r, c.g, c.b)
    }
    geo.dispose()
    piece.material.dispose()
    joint.remove(piece)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new T.Float32BufferAttribute(norm, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  geo.setIndex(indices)
  joint.add(new T.Mesh(geo, knit))
}
function profile(parent, color, points, depth = 1) {
  const m = mesh(
    parent,
    new T.LatheGeometry(
      points.map(([r, y]) => new T.Vector2(r, y)),
      24,
    ),
    color,
    0,
    0,
    0,
  )
  m.scale.z = depth
  return m
}
const legs = [],
  arms = []
for (const s of [-1, 1]) {
  const leg = group(hips, s * 0.119),
    shin = group(leg, 0, -0.39),
    foot = group(shin, 0, -0.39)
  oval(leg, ink, 0, -0.077, 0, 0.252, 0.27, 0.259)
  tube(leg, denim, 0, -0.203, 0, 0.119, 0.32, 0.095)
  oval(shin, 0x35434a, 0, 0, -0.009, 0.198, 0.2, 0.2)
  tube(shin, denim, 0, -0.15, 0, 0.095, 0.31, 0.077)
  oval(leg, 0x495854, s * 0.097, -0.135, 0.013, 0.082, 0.172, 0.178)
  box(leg, ink, s * 0.127, -0.09, 0.01, 0.018, 0.035, 0.132)
  oval(foot, boot, 0, 0.042, -0.061, 0.199, 0.176, 0.33)
  oval(foot, 0x543931, 0, 0.018, -0.143, 0.2, 0.108, 0.165)
  tube(foot, boot, 0, 0.072, 0.019, 0.094, 0.144).scale.z = 1.06
  tube(foot, ink, 0, 0.142, 0.019, 0.096, 0.037)
  oval(foot, leather, 0, -0.022, -0.064, 0.208, 0.057, 0.345)
  oval(foot, 0x26252a, 0, -0.04, -0.063, 0.212, 0.053, 0.35)
  for (let j = 0; j < 5; j++) {
    box(foot, oat, 0, 0.112 - j * 0.007, -0.043 - j * 0.02, 0.097, 0.012, 0.008).rotation.y =
      (j % 2 ? 1 : -1) * 0.24
    box(foot, 0x28252a, s * 0.089, -0.052, 0.04 - j * 0.045, 0.034, 0.028, 0.029)
  }
  legs.push({ leg, shin, foot, s })

  const arm = group(torso, s * 0.237, 0.455),
    elbow = group(arm, 0, -0.235)
  oval(arm, yoke, 0, -0.038, 0, 0.236, 0.239, 0.233)
  oval(arm, coat, 0, -0.164, 0, 0.222, 0.23, 0.218)
  oval(elbow, seam, 0, -0.006, 0, 0.186, 0.13, 0.19)
  oval(elbow, coat, 0, -0.101, -0.006, 0.185, 0.212, 0.198)
  tube(elbow, seam, 0, -0.192, -0.006, 0.082, 0.043)
  oval(elbow, ink, 0, -0.256, -0.007, 0.137, 0.164, 0.129)
  oval(elbow, denim, -s * 0.051, -0.236, -0.037, 0.065, 0.09, 0.073)
  if (s === -1) {
    oval(arm, oat, -0.109, -0.097, 0.019, 0.016, 0.079, 0.071)
    oval(arm, plum, -0.118, -0.097, 0.019, 0.006, 0.057, 0.05)
  }
  arms.push({ arm, elbow, s })
}
oval(hips, ink, 0, 0.012, 0, 0.489, 0.23, 0.347)
const quilting = [
  [0, -0.039],
  [0.245, -0.039],
  [0.258, 0.008],
]
for (let j = 0; j < 4; j++) {
  const y = 0.018 + j * 0.119,
    w = 0.269 - 0.008 * Math.sin(j)
  quilting.push([w, y], [w + 0.016, y + 0.049], [w + 0.009, y + 0.088], [w - 0.004, y + 0.109])
}
quilting.push([0.252, 0.487], [0.207, 0.554], [0, 0.58])
profile(torso, coat, quilting, 0.77)
oval(torso, yoke, 0, 0.448, 0.006, 0.55, 0.23, 0.421)
oval(torso, seam, 0, 0.517, 0.139, 0.476, 0.194, 0.289)
oval(torso, yoke, 0, 0.553, 0.151, 0.458, 0.161, 0.289)
box(torso, seam, 0, 0.253, -0.212, 0.022, 0.487, 0.024)
box(torso, oat, 0, 0.438, -0.225, 0.018, 0.043, 0.01)
for (const s of [-1, 1]) {
  const pocket = box(torso, yoke, s * 0.154, 0.148, -0.184, 0.021, 0.112, 0.021)
  pocket.rotation.z = s * 0.61
  oval(torso, ink, s * 0.166, 0.315, -0.113, 0.053, 0.424, 0.169)
}

// Keep the face simple, with a cap brim, freckles and a small smile instead of white eyes.
oval(head, skin, 0, -0.007, -0.021, 0.335, 0.365, 0.327)
oval(head, 0xcd8c65, 0, -0.034, -0.177, 0.075, 0.063, 0.068)
oval(head, hair, 0, 0.043, 0.066, 0.375, 0.345, 0.319)
const smile = mesh(head, new T.TorusGeometry(0.033, 0.004, 6, 12, 1.7), 0x824a3e, 0, -0.077, -0.161)
smile.rotation.z = 3.86
for (const s of [-1, 1]) {
  oval(head, skin, s * 0.163, -0.028, -0.019, 0.054, 0.076, 0.045)
  oval(head, 0x482d2e, s * 0.067, -0.006, -0.168, 0.019, 0.026, 0.015)
  for (let j = 0; j < 3; j++)
    oval(head, 0xa56850, s * (0.081 + j * 0.013), -0.04 + j * 0.004, -0.167 + j * 0.008, 0.008, 0.007, 0.008)
}
for (let j = -3; j <= 3; j++)
  oval(
    head,
    hair,
    j * 0.048,
    -0.058 + 0.014 * Math.cos(j * 2),
    0.135 - Math.abs(j) * 0.016,
    0.101,
    0.173,
    0.104,
  )
oval(head, berry, -0.012, 0.162, 0.021, 0.388, 0.325, 0.397).rotation.z = 0.09
const cuff = group(head, 0, 0.087, 0.018)
cuff.rotation.z = 0.075
profile(
  cuff,
  plum,
  [
    [0.175, -0.049],
    [0.203, -0.047],
    [0.208, -0.034],
    [0.207, 0.036],
    [0.193, 0.05],
  ],
  0.98,
)
for (let i = 0; i < 40; i++) {
  const a = (i * tau) / 40
  oval(cuff, berry, 0.205 * Math.sin(a), 0.003, 0.201 * Math.cos(a), 0.015, 0.085, 0.015)
}
for (let i = 0; i < 11; i++) {
  const a = (i * tau) / 11
  oval(
    head,
    i % 3 === 0 ? leather : oat,
    -0.034 + 0.035 * Math.sin(a),
    0.319 + 0.022 * Math.sin(i * 2.4),
    0.057 + 0.035 * Math.cos(a),
    0.056,
    0.06,
    0.055,
  )
}
box(cuff, oat, 0.121, -0.003, 0.164, 0.06, 0.04, 0.009).rotation.y = 0.66
oval(torso, plum, 0, 0.608, 0, 0.413, 0.163, 0.416)
oval(torso, oat, 0, 0.647, -0.005, 0.394, 0.054, 0.4)
const links = []
let tail = group(torso, -0.145, 0.604, 0.141)
for (let i = 0; i < 8; i++) {
  const link = group(tail, i ? -0.071 : 0)
  box(link, [plum, plum, berry, plum, oat, pine, oat, plum][i], -0.035, 0, 0, 0.078, 0.115 - i * 0.003, 0.023)
  if (i === 7)
    for (let j = -2; j <= 2; j++)
      box(link, j % 2 ? berry : oat, -0.086, j * 0.016, 0, 0.03, 0.007, 0.009).rotation.z = j * 0.065
  links.push(link)
  tail = link
}

const pack = group(torso, 0, 0.295, 0.227)
oval(pack, pine, 0, -0.01, 0.052, 0.403, 0.405, 0.272)
oval(pack, moss, 0, 0.111, 0.098, 0.408, 0.222, 0.262)
oval(pack, 0x334d49, 0, -0.103, 0.161, 0.332, 0.182, 0.153)
box(pack, leather, 0, 0.207, 0.049, 0.101, 0.026, 0.062)
box(pack, oat, 0, -0.068, 0.237, 0.214, 0.011, 0.006)
box(pack, boot, -0.086, -0.085, 0.241, 0.014, 0.034, 0.01).rotation.z = 0.24
for (const s of [-1, 1]) {
  box(pack, boot, s * 0.123, 0.035, 0.205, 0.027, 0.211, 0.025).rotation.x = -0.18
  box(pack, leather, s * 0.123, -0.012, 0.225, 0.043, 0.041, 0.017)
  box(pack, ink, s * 0.123, -0.013, 0.235, 0.024, 0.018, 0.007)
}
oval(pack, pine, 0.18, -0.064, 0.06, 0.133, 0.222, 0.151)
tube(pack, 0xc69149, 0.187, 0.047, 0.066, 0.048, 0.185)
tube(pack, ink, 0.187, 0.149, 0.066, 0.04, 0.038)
// Trail patch: two embroidered summits on a rounded canvas badge.
oval(pack, boot, 0, 0.11, 0.228, 0.108, 0.085, 0.014)
oval(pack, oat, 0, 0.11, 0.236, 0.095, 0.071, 0.01)
const patchMountain = new T.ConeGeometry(1, 1, 3)
for (const [x, y, w, h] of [
  [-0.015, 0.111, 0.028, 0.045],
  [0.02, 0.105, 0.02, 0.029],
]) {
  mesh(pack, patchMountain, pine, x, y, 0.244).scale.set(w, h, 0.002)
}
for (const joint of [
  hips,
  torso,
  head,
  cuff,
  pack,
  ...links,
  ...legs.flatMap(({ leg, shin, foot }) => [leg, shin, foot]),
  ...arms.flatMap(({ arm, elbow }) => [arm, elbow]),
])
  bakeJoint(joint)

const shadow = new T.Mesh(
  new T.PlaneGeometry(1.3, 1.06),
  shader(
    `varying vec2 st; void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    `varying vec2 st; void main(){float d=2.*length(st-.5);gl_FragColor=vec4(.074,.049,.074,.48*pow(max(0.,1.-d*d),2.));}`,
  ),
)
shadow.rotation.x = -pi / 2
shadow.material.transparent = true
shadow.material.depthWrite = false
pivot.add(shadow)
function pose(t, sit, walk, stride) {
  // Each foot sweeps back at constant speed on the deck, then lifts on the return.
  const step = walk * (1 - sit),
    bob = 0.048 * step * (0.5 + 0.5 * Math.cos(2 * stride))
  const standY = 0.826 - bob
  hips.position.set(
    0.018 * step * Math.sin(stride) + 0.026 * sit,
    lerp(standY, 0.128, sit),
    -7.13 - 0.725 * sit,
  )
  shadow.position.set(0, 0.018, hips.position.z + 0.23 * sit)
  torso.rotation.set(
    -0.055 + 0.13 * sit - 0.12 * step + 0.017 * Math.sin(t * 1.8),
    0.1 * step * Math.sin(stride) - 0.049 * sit,
    0.04 * sit - 0.048 * step * Math.cos(stride),
  )
  head.rotation.set(
    0.036 * Math.sin(t * 1.65) + 0.038 * sit,
    0.29 * Math.sin(t * 0.62) + 0.2 * sit,
    -0.033 * Math.sin(t * 0.75),
  )
  pack.rotation.x = 0.036 * step * Math.sin(2 * stride) + 0.014 * Math.sin(t * 1.8)
  for (const { leg, shin, foot, s } of legs) {
    const phase = ((stride / tau + (s > 0 ? 0.5 : 0)) % 1) * 2
    const swing = Math.max(0, phase - 1),
      lift = step * 0.158 * Math.sin(pi * swing)
    const z = 0.318 * step * (phase < 1 ? 2 * phase - 1 : Math.cos(pi * swing))
    const down = standY - 0.067 - lift
    const knee = -2 * Math.acos(Math.min(1, Math.hypot(down, z) / 0.78))
    const thigh = Math.atan2(-z, down) - knee * 0.5
    leg.rotation.x = lerp(thigh, 1.63 + s * 0.063, sit)
    shin.rotation.x = lerp(knee, -1.54 + 0.105 * Math.sin(t * 1.36 + s * 1.3), sit)
    foot.rotation.x = lerp(-thigh - knee, -0.22 + 0.08 * Math.sin(t * 1.36 + s), sit)
    foot.rotation.y = -s * (0.09 + 0.11 * sit)
  }
  for (const { arm, elbow, s } of arms) {
    arm.rotation.x = 0.13 + 0.43 * sit + s * 0.43 * step * Math.cos(stride)
    arm.rotation.z = s * (0.16 - 0.25 * sit + 0.034 * Math.sin(t * 1.5 + s))
    elbow.rotation.x = 0.16 + 0.7 * sit + step * (0.17 + s * 0.11 * Math.cos(stride))
  }
  links.forEach((link, i) => {
    link.rotation.y = i === 0 ? 0.67 + 0.22 * step : 0.12 * Math.cos(3.1 * t - i * 0.61) - 0.068
    link.rotation.z = i === 0 ? 0.72 - 0.32 * step : 0.16 * Math.sin(3.7 * t - i * 0.62) + 0.021
    link.rotation.x = 0.078 * Math.sin(3.1 * t - i * 0.87)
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
    const a = t * 0.021 + i * 0.041 + 1.45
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
