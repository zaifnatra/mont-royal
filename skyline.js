// Montréal, compressed in depth like a telephoto landscape. Bearings are scenic, not survey data.
const T = THREE,
  pi = Math.PI,
  tau = 2 * pi,
  rad = pi / 180
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(45, 1, 0.05, 18000)
const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
document.body.prepend(renderer.domElement)
let seed = 514
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
const pick = (a) => a[Math.floor(rand() * a.length)]
const time = { value: 0 },
  night = { value: 0 }
const pixels = Uint8Array.from({ length: 256 ** 2 }, () => rand() * 256)
const noise = new T.DataTexture(pixels, 256, 256, T.RedFormat)
noise.wrapS = noise.wrapT = T.RepeatWrapping
noise.magFilter = noise.minFilter = T.LinearFilter
noise.needsUpdate = true

function shader(vertexShader, fragmentShader) {
  return new T.ShaderMaterial({
    uniforms: { t: time, n: night, noiseMap: { value: noise } },
    vertexShader,
    fragmentShader: 'uniform float t,n; uniform sampler2D noiseMap;\n' + fragmentShader,
  })
}
const sky = new T.Mesh(
  new T.SphereGeometry(13000, 48, 32),
  shader(
    `
varying vec3 v;
void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`,
    `
varying vec3 v;
float noise2(vec2 p){return texture2D(noiseMap,p/256.).r;}
float clouds(vec2 p){
 float f=0.;
 for(int i=0;i<6;i++){ f+=noise2(p)*pow(.55,float(i));p=p*2.08+3.2;}
 return f*.46;
}
void main(){
 vec3 d=normalize(v);
 float y=max(d.y,0.);
 vec3 sun=normalize(vec3(-.32,.095,-1.));
 float a=distance(d,sun);
 vec3 col=mix(vec3(1.,.69,.51),vec3(.99,.56,.55),smoothstep(0.,.16,y));
 col=mix(col,vec3(.22,.41,.69),smoothstep(.105,.39,y));
 col=mix(col,vec3(.038,.16,.36),smoothstep(.32,.86,y));
 col+=vec3(.18,.18,.06)*exp(-3.4*a);
 vec3 dark=mix(vec3(.31,.21,.38),vec3(.046,.074,.21),smoothstep(-.04,.26,y));
 dark=mix(dark,vec3(.012,.024,.092),smoothstep(.17,.6,y));
 vec2 st=vec2(atan(d.x,-d.z),asin(d.y))*270.;
 float star=noise2(floor(st)+.5);
 dark+=smoothstep(.976,1.,star)*(1.-smoothstep(.0,.28,length(fract(st)-.5)))*(.68+.32*sin(t*2.+st.x))*smoothstep(.01,.23,y);
 vec2 p=d.xz/(y+.062)*vec2(2.,5.)+vec2(t*.008,0.);
 float f=clouds(p);
 float c=smoothstep(.495,.665,f)*smoothstep(.015,.12,y);
 vec3 cloud=mix(vec3(1.,.82,.64),vec3(.86,.49,.54),smoothstep(.52,.64,f));
 cloud=mix(cloud,vec3(.52,.40,.55),smoothstep(.04,.55,y)*smoothstep(.55,.74,f));
 col=mix(col,cloud,c*.86);
 dark=mix(dark,vec3(.14,.13,.26),c*.55);
 col+=vec3(.32,.26,.08)*exp(-9.*a)+vec3(.2,.23,.15)*exp(-33.*a);
 float disk=1.-smoothstep(.039,.040,a);
 col=mix(col,vec3(1.,1.,.91),disk*(1.-c*.4));
 dark+=vec3(.22,.33,.55)*exp(-12.*a);
 dark=mix(dark,vec3(.95,.98,1.),disk);
 gl_FragColor=vec4(mix(col,dark,n),1.);
}`,
  ),
)
sky.material.side = T.BackSide
scene.add(sky)

// One instanced batch per primitive, including the forest and the lit façades.
const cube = new T.BoxGeometry(),
  ball = new T.IcosahedronGeometry(0.56),
  cone = new T.ConeGeometry(0.5, 1, 8)
const matrix = new T.Matrix4(),
  quat = new T.Quaternion(),
  vector = new T.Vector3(),
  scale = new T.Vector3()
let batches = new Map()
function part(shape, x, y, z, w, h, d, color, kind = 0, rotation = 0) {
  const key = shape.id + ':' + Math.floor(x / 420) + ':' + Math.floor(z / 420)
  if (!batches.has(key)) batches.set(key, { shape, items: [] })
  if (typeof rotation === 'number') quat.setFromAxisAngle(new T.Vector3(0, 1, 0), rotation)
  else quat.copy(rotation)
  matrix.compose(vector.set(x, y, z), quat, scale.set(w, h, d))
  batches.get(key).items.push([matrix.clone(), new T.Color(color).convertLinearToSRGB(), kind, rand()])
}
function bar(a, b, r, color, kind = 0) {
  const v = new T.Vector3(...b).sub(new T.Vector3(...a))
  const mid = v
    .clone()
    .multiplyScalar(0.5)
    .add(new T.Vector3(...a))
  part(
    cube,
    mid.x,
    mid.y,
    mid.z,
    r,
    v.length(),
    r,
    color,
    kind,
    new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()),
  )
}
const cityShader = shader(
  `
attribute vec2 data;
varying vec2 uvM, flags;
varying vec3 tint, pos;
varying float face;
void main(){
 vec4 q=instanceMatrix*vec4(position,1.);
 pos=q.xyz;
 vec3 norm=normalize(mat3(instanceMatrix)*normal);
 float light=max(dot(norm,normalize(vec3(-.8,.45,-.55))),0.);
 face=abs(normal.y);
 uvM=uv*vec2(length(instanceMatrix[0].xyz)*abs(normal.z)+length(instanceMatrix[2].xyz)*abs(normal.x),length(instanceMatrix[1].xyz));
 tint=instanceColor*(.72+.16*norm.x+.25*max(0.,norm.y))+light*vec3(.45,.243,.135);
 flags=data;
 gl_Position=projectionMatrix*viewMatrix*q;
}`,
  `
varying vec2 uvM,flags;
varying vec3 tint,pos;
varying float face;
void main(){
 float dist=length(pos.xz),k=flags.x;
 vec3 base=tint;
 vec3 bright=vec3(0.);
 if(k>.5 && k<2.5 && face<.5){
   vec2 w=uvM/vec2(3.55,4.3);
   vec2 u=fract(w);
   float cell=texture2D(noiseMap,(floor(w)+floor(flags.y*253.)+.5)/256.).r;
   base*=.56+.44*smoothstep(0.,52.,uvM.y);\n   float window=step(.15,u.x)*step(.23,u.y);
   float glass=step(1.5,k);
   base*=.99-.32*window*(1.-glass)+glass*(cell-.7)*.26;
   base+=glass*vec3(.22,.13,.1)*smoothstep(-140.,50.,pos.y);
   float intensity=smoothstep(.665,.96,cell)*(.48+.52*flags.y);
   bright=mix(vec3(1.,.52,.21),vec3(.76,.89,1.),step(.78,flags.y))*intensity*window;
   bright=mix(bright,vec3(.26,.13,.06),smoothstep(1.4,4.,fwidth(w.y)));
   base=mix(base,bright,.14*bright.r);
 }
 if(k>.5 && k<2.5 && face>.5)base*=.76;\n if(k>2.5)bright=base*(k>3.5?.54:1.6);
 vec3 col=mix(base,base*vec3(.19,.23,.39)+bright*.86,n);
 float fog=1.-exp(-dist*.000245);
 vec3 haze=mix(vec3(.91,.54,.56),vec3(.19,.17,.335),n);
 col=mix(col,haze,fog*.91);
 gl_FragColor=vec4(col,1.);
}`,
)
function flush() {
  for (const { shape, items } of batches.values()) {
    const g = shape.clone(),
      mesh = new T.InstancedMesh(g, cityShader, items.length)
    const data = new T.InstancedBufferAttribute(new Float32Array(items.length * 2), 2)
    items.forEach(([m, c, k, s], i) => {
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, c)
      data.setXY(i, k, s)
    })
    g.setAttribute('data', data)
    scene.add(mesh)
  }
  batches.clear()
}
const river = new T.Mesh(
  new T.PlaneGeometry(20000, 20000),
  shader(
    `
varying vec3 p;
void main(){vec4 q=modelMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,
    `
varying vec3 p;
void main(){
 float l=texture2D(noiseMap,p.xz*vec2(.0008,.011)+t*.003).r;
 float f=abs(normalize(p.xz).x+.305);
 vec3 col=mix(vec3(.63,.52,.62),vec3(1.,.81,.59),exp(-f*6.));
 col+=l*.1+smoothstep(.42,.76,l)*exp(-f*14.)*.6;
 gl_FragColor=vec4(mix(col,vec3(.06,.09,.22)+l*.06+exp(-f*18.)*l*.48,n),1.);
}`,
  ),
)
river.rotation.x = -pi / 2
river.position.y = -256
scene.add(river)
for (let i = 0; i < 3; i++) {
  const geo = new T.BufferGeometry(),
    p = [],
    idx = []
  for (let j = 0; j <= 600; j++) {
    let a = (j * tau) / 600,
      r = 6400 + 1900 * i,
      h = -160 + 80 * i + Math.sin(a * 8 + i * 12) * 93 + Math.sin(a * 23 + i) * 41 + rand() * 31
    for (let y of [h, -520]) p.push(Math.sin(a) * r, y, -Math.cos(a) * r)
    let b = j * 2
    if (j) idx.push(b - 2, b - 1, b, b, b - 1, b + 1)
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setIndex(idx)
  let mat = shader(
    'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    'void main(){gl_FragColor=vec4(mix(vec3(.66,.43,.51),vec3(.094,.103,.216),n)+' +
      (i * 0.065).toFixed(3) +
      ',1.);}',
  )
  mat.side = T.DoubleSide
  scene.add(new T.Mesh(geo, mat))
}
part(cube, 0, -270, 1650, 12500, 50, 9250, 0x39384a)
part(cube, 0, -270, -5200, 12500, 50, 2350, 0x655461)
const walls = [0x555267, 0x897272, 0xa48476, 0x464958, 0x6a6072, 0x995f4b, 0x585772]
function building(x, z, w, d, h, color, kind = 1, y = -245) {
  part(cube, x, y + h * 0.5, z, w, h, d, color, kind)
  if (h > 65) {
    part(cube, x, y + h, z, w + 1, 3, d + 1, 0x928184)
    part(cube, x, y + h + 4, z, w * 0.54, 7, d * 0.57, 0x606070)
  }
}
for (let i = -35; i <= 35; i++) {
  for (let j = -27; j <= 36; j++) {
    const x = i * 105,
      z = j * 108
    if (Math.hypot(x, z) < 455) continue
    if (Math.abs(x) > 2700 || z > 2600) {
      building(x, z, 86, 88, rand() * 95, pick(walls))
      continue
    }
    if (j % 3 === 0) part(cube, x, -244, z + 53, 78, 0.8, 1.5, 0xffa04d, 3)
    if (i % 4 === 0) part(cube, x + 52, -244, z, 1.5, 0.8, 90, 0xffae59, 3)
    for (let s of [-1, 1])
      for (let v of [-1, 1]) {
        let X = x + s * 22,
          Z = z + v * 22,
          H = 10 + rand() ** 1.45 * 42
        const downtown = Math.hypot(X - 130, (Z + 1490) * 1.36)
        if (downtown < 980) H += rand() ** 2 * (1 - downtown / 1000) * 205
        else if (rand() < 0.019) H += rand() * 95
        if (Z < 0 && X / Z > 0.36 && X / Z < 0.82 && Z > -2640) H = Math.min(H, 32)
        let w = 27 + rand() * 15,
          d = 28 + rand() * 14
        building(X, Z, w, d, H, pick(walls), H > 88 ? 2 : 1)
        if (H < 65 && Math.abs(X) + Math.abs(Z) < 2600) {
          part(cube, X + 7, -245 + H, Z - 6, 8, 5, 11, 0x544d58)
          part(cube, X - 5, -245 + H, Z + 6, 5, 4, 5, 0x918178)
        }
      }
  }
}
for (let i = 0; i < 1200; i++)
  building(rand() * 9000 - 4500, -4100 - rand() * 1000, 66, 63, rand() * 92, pick(walls))
const sites = []
function site(name, x, y, z, description, fr) {
  sites.push({ name, point: new T.Vector3(x, y, z), angle: Math.atan2(x, -z), description, fr })
}
// Downtown: the illuminated cross plan, stepped crown and paired antennae.
for (const [w, d] of [
  [141, 48],
  [48, 141],
])
  building(30, -1360, w, d, 306, 0x9a9590, 1)
for (let j = -1; j <= 1; j += 2) part(cube, 30 + j * 22, -90, -1288, 4, 300, 4, 0xfbc883, 3)
part(cube, 30, 78, -1360, 4, 27, 4, 0xffcc92, 3)
site(
  'Place Ville Marie',
  30,
  92,
  -1360,
  'Look for the cruciform tower. Its rotating beacon sweeps four beams over the city at night.',
  'Repérez la tour cruciforme. La nuit, son phare balaie la ville de quatre faisceaux.',
)
building(416, -1560, 118, 106, 292, 0xaa887e, 2)
for (let side of [-1, 1]) part(cube, 416 + side * 49, -100, -1506, 18, 292, 11, 0x9a736a, 1)
part(new T.ConeGeometry(0.706, 1, 4), 416, 95, -1560, 120, 95, 111, 0x638186, 0, pi / 4)
part(cube, 416, 147, -1560, 3, 15, 3, 0xffc08d, 3)
site(
  'Le 1000 de la Gauchetière',
  416,
  154,
  -1560,
  'A skating rink fills the atrium of this postmodern skyscraper, even in July.',
  'Même en juillet, on peut patiner dans l’atrium de ce gratte-ciel postmoderne.',
)
building(-312, -1720, 120, 80, 283, 0x353850, 2)
for (let x of [-372, -252]) part(cube, x, -86, -1678, 7, 310, 8, 0x414256)
for (let j = 0; j < 3; j++) part(cube, -312, -167 + j * 91, -1678, 120, 8, 4, 0x242537)
for (let [x, z, h] of [
  [-840, -1830, 107],
  [-181, -1600, 243],
  [180, -1410, 201],
  [801, -1290, 234],
  [676, -1310, 216],
  [1040, -1560, 213],
  [920, -1440, 275],
  [1180, -980, 206],
])
  building(x, z, 86, 80, h, pick(walls), 2)
// Jacques-Cartier Bridge
for (let j = 0; j < 18; j++) {
  let x = -2850 + j * 101,
    z = -2900 - j * 66
  let a = [x, -153, z],
    b = [x + 101, -153, z - 66]
  bar(a, b, 15, 0x486364)
  bar([x, -145, z], [x + 101, -145, z - 66], 3, 0xffc177, 3)
  if (j % 3 === 0) bar(a, [x, -260, z], 29, 0x706167)
  let h = j < 5 || j > 12 ? 22 : 110 - Math.abs(j - 9) * 18
  let peak = [x + 51, -150 + h, z - 33]
  bar(a, peak, 7, 0x48bcbd, 3)
  bar(b, peak, 7, 0x48bcbd, 3)
  if (j === 6 || j === 12) bar(a, [x, 14, z], 16, 0x549fbd, 3)
}
site(
  'Pont Jacques-Cartier',
  -1900,
  20,
  -3500,
  'On summer fireworks nights, the bridge closes to cars and becomes a grandstand over the Saint Lawrence.',
  'Les soirs de feux d’artifice, le pont ferme aux voitures et devient une tribune au-dessus du fleuve.',
)
function wheel(x, y, z, r) {
  for (let i = 0; i < 40; i++) {
    let pt = (a) => [x + Math.cos(a) * r, y + Math.sin(a) * r, z]
    let a = pt((i * tau) / 40)
    bar(a, pt(((i + 1) * tau) / 40), 3, 0xffecd2, 3)
    bar([x, y, z], a, 1, 0xffe9dc)
    part(ball, ...a, 7, 8, 8, 0xff7954, 3)
  }
  for (let s of [-1, 1]) bar([x, y, z], [x + s * 35, -245, z], 6, 0xffefdf)
}
wheel(-1080, -77, -2470, 100)
site(
  'La Grande Roue',
  -1080,
  23,
  -2470,
  'The white wheel marks the Old Port. Its cabins turn above the water of the Bonsecours Basin.',
  'La roue blanche du Vieux-Port surplombe le bassin Bonsecours.',
)
// The Olympic Park and its leaning tower.
part(ball, -2100, -188, -180, 450, 158, 292, 0xdbcbc1)
for (let i = 0; i < 24; i++) {
  let a = (tau * i) / 24
  bar(
    [-2100 + 225 * Math.cos(a), -240, -180 + 146 * Math.sin(a)],
    [-2100 + 150 * Math.cos(a), -125, -180 + 100 * Math.sin(a)],
    10,
    0xede3d6,
  )
}
bar([-2100, -223, -389], [-2100, 92, -248], 68, 0xefe2cf, 4)
for (let i = -4; i <= 4; i++) bar([-2100, 80, -248], [-2100 + i * 24, -121, -117], 3, 0xffe8cc, 3)
site(
  'Stade olympique',
  -2100,
  122,
  -248,
  'The leaning tower of the Big O rises at a 45° angle. Montréal hosted the summer games here in 1976.',
  'La tour du Stade s’incline à 45°. Montréal a accueilli les Jeux d’été ici en 1976.',
)
function dome(x, z) {
  building(x, z, 164, 140, 121, 0xc4ab95, 1, -180)
  part(cube, x, -30, z, 98, 61, 98, 0xbba493)
  part(ball, x, 8, z, 140, 142, 140, 0x51867d, 4)
  part(cone, x, 88, z, 30, 49, 30, 0x437573)
  bar([x, 108, z], [x, 144, z], 4, 0xffd884, 3)
  bar([x - 11, 133, z], [x + 11, 133, z], 3, 0xffd884, 3)
}
dome(1280, 910)
site(
  'Oratoire Saint-Joseph',
  1280,
  146,
  910,
  'The copper dome looks out over Côte-des-Neiges. Pilgrims climb 283 steps from street level.',
  'Le dôme de cuivre domine le versant de Côte-des-Neiges. De la rue, les pèlerins gravissent 283 marches.',
)
for (let j = 0; j < 2; j++) {
  const x = -615 + j * 70
  building(x, 1370, 41, 50, 169, 0x927e75)
  part(cone, x, -29, 1370, 55, 103, 55, 0x4a716a)
}
site(
  'Mile End',
  -580,
  36,
  1370,
  'Beyond the mountain, wood-fired ovens on Fairmount and Saint-Viateur turn out Montréal bagels around the clock.',
  'Au-delà du mont, les fours à bois de Fairmount et de Saint-Viateur cuisent des bagels jour et nuit.',
)
site(
  'Le Plateau',
  -1230,
  -103,
  673,
  'The outdoor staircases of the Plateau leave more room for living inside its long, narrow homes.',
  'Les escaliers extérieurs du Plateau libèrent de l’espace dans ses logements longs et étroits.',
)
// Autumn canopy on the slopes of Mount Royal.
const leaves = [0x532839, 0xbd4921, 0xcc6527, 0xd46022, 0xcf8428, 0x8b5634, 0x484833, 0x162b33, 0x7e352f]
for (let j = 0; j < 2800; j++) {
  let a = rand() * tau,
    r = 19 + rand() * 500,
    x = r * Math.sin(a),
    z = -r * Math.cos(a)
  let y = -35 - 0.42 * r + 6 * Math.sin(a * 6 + r * 0.03),
    h = 12 + rand() * 19
  part(ball, x, y, z, h, h * 1.25, h, pick(leaves), 0, a)
  if (j % 3 === 0) part(cone, x + 4, y + 4, z, 13, 39, 13, 0x263e39)
}
part(cone, 0, -277, 0, 1080, 482, 1080, 0x402f28)
flush()

// Place Ville Marie's four moving beams and summer fireworks over the bridge.
const beams = new T.Group()
beams.position.set(30, 92, -1360)
scene.add(beams)
const beamMaterial = shader(
  `
 varying vec2 v;
 void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`,
  `
 varying vec2 v;
 void main(){gl_FragColor=vec4(.75,.86,1.,n*pow(1.-v.y,2.)*.28);}
`,
)
beamMaterial.transparent = true
beamMaterial.depthWrite = false
beamMaterial.blending = T.AdditiveBlending
for (let i = 0; i < 4; i++) {
  const g = new T.CylinderGeometry(62, 1, 1200, 12, 1, true)
  g.translate(0, 600, 0)
  g.rotateZ(pi * 0.486)
  g.rotateY((i * pi) / 2)
  beams.add(new T.Mesh(g, beamMaterial))
}
const sparks = []
for (let i = 0; i < 3; i++) {
  const geo = new T.BufferGeometry(),
    p = []
  for (let j = 0; j < 144; j++) {
    const a = rand() * tau,
      r = rand() ** 0.34 * 230
    for (let k = 0; k < 6; k++)
      p.push(r * Math.cos(a) * (1 - k * 0.037), r * Math.sin(a) * (1 - k * 0.037), rand() * 3)
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  const particles = new T.Points(
    geo,
    new T.PointsMaterial({
      size: 10,
      transparent: true,
      depthWrite: false,
      color: [0xff7247, 0x6eeaff, 0xffcc71][i],
      blending: T.AdditiveBlending,
    }),
  )
  scene.add(particles)
  sparks.push(particles)
}
function lights(t) {
  beams.rotation.y = t * 0.23
  sparks.forEach((s, i) => {
    const phase = (t * 0.21 + i * 0.31) % 1
    s.visible = night.value > 0.05 && phase < 0.58
    s.scale.setScalar(1 - Math.exp(-6 * phase))
    s.position.set(-2480 + i * 342, 365 + 145 * i - 790 * phase * phase, -3300)
    s.material.opacity = night.value * (1 - phase / 0.58)
  })
}
