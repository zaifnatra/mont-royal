const T = THREE,
  pi = Math.PI,
  tau = 2 * pi,
  rad = pi / 180
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(45, 1, 0.19, 46000)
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

// Sky, terrain and distant geometry share one horizon palette. x is the eastward bearing.
const atmosphere = `
 const vec3 sunDir=vec3(.994,.042,.103);
 const vec3 moonDir=vec3(.977,.100,.190);
 float blueHour(){return smoothstep(0.,.58,n)*(1.-smoothstep(.58,1.,n));}
 vec3 horizon(float x){
   float warm=smoothstep(-.65,1.,x);
   vec3 day=mix(vec3(.59,.65,.70),vec3(.88,.755,.65),warm);
   vec3 dusk=mix(vec3(.34,.39,.50),vec3(.94,.556,.334),warm);
   vec3 dark=mix(vec3(.077,.092,.123),vec3(.184,.150,.172),warm);
   return mix(mix(day,dark,n),dusk,blueHour());
 }
`
function shader(vertexShader, fragmentShader) {
  return new T.ShaderMaterial({
    uniforms: { t: time, n: night, noiseMap: { value: noise } },
    vertexShader,
    fragmentShader: 'uniform float t,n; uniform sampler2D noiseMap;\n' + fragmentShader,
  })
}
const textures = []
function loadMap(bytes, type) {
  const tex = new T.Texture()
  const img = new Image()
  img.src = bytes.startsWith('assets/') ? bytes : 'data:image/' + type + ';base64,' + bytes
  textures.push(
    img.decode().then(() => {
      tex.image = img
      tex.needsUpdate = true
    }),
  )
  tex.wrapS = T.RepeatWrapping
  return tex
}
const sky = new T.Mesh(
  new T.SphereGeometry(41000, 64, 32),
  shader(
    `
 varying vec3 v;
 void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`,
    `
 ${atmosphere}
 uniform sampler2D clouds;
 varying vec3 v;
 void main(){
 vec3 d=normalize(v-cameraPosition);
 float y=max(0.,d.y), az=atan(d.x,-d.z), el=asin(y);
 vec2 uv=vec2(az/6.2831853+.357,el/1.5707963);
 vec3 photo=texture2D(clouds,uv).rgb;
 float luma=dot(photo,vec3(.2126,.7152,.0722));
 float sun=length(d-sunDir), hot=exp(-sun*3.5);
 vec3 haze=horizon(d.x);
 // Preserve the photographed cloud edges while allowing colour to vary by elevation.
 vec3 scatter=mix(vec3(.55,.59,.65),vec3(.28,.43,.63),1.-exp(-y*2.9));
 vec3 day=scatter+(luma-.50)*.91+(photo-luma)*mix(.58,.87,hot);
 day+=hot*vec3(.11,.076,.029)+exp(-sun*39.)*vec3(.22,.16,.09);
 day=mix(day,vec3(.96,.936,.894),smoothstep(.83,1.26,max(day.r,max(day.g,day.b)))*.76);
 vec3 twilight=mix(vec3(.59,.36,.51),vec3(.025,.088,.295),1.-exp(-y*8.));
 twilight+=vec3(.18,.065,.093)*exp(-abs(y-.092)*15.);
 twilight+=(luma-.50)*mix(.39,.69,hot)+(photo-luma)*.56;
 twilight+=vec3(.58,.308,.048)*exp(-sun*7.5)*exp(-y*6.);
 twilight+=vec3(.58,.39,.13)*exp(-sun*39.);
 vec3 dark=mix(vec3(.081,.086,.123),vec3(.012,.018,.034),1.-exp(-y*9.));
 dark+=(luma-.50)*vec3(.094,.109,.149);
 vec2 st=vec2(az,asin(d.y))*290.;
 float star=texture2D(noiseMap,(floor(st)+.5)/256.).r;
 vec2 offset=vec2(star,fract(star*29.))*.56+.22;
 float pin=1.-smoothstep(.027,.23,length(fract(st)-offset));
 dark+=vec3(.67,.78,1.)*.54*smoothstep(.978,1.,star)*pin*smoothstep(.045,.24,y)*(1.-smoothstep(.52,.75,luma));
 float moon=length(d-moonDir);
 dark+=vec3(.29,.34,.43)*exp(-moon*29.);
 dark+=vec3(.038,.035,.069)*exp(-y*6.);
 if(moon<.0105){
   float maria=texture2D(noiseMap,(d.xz-moonDir.xz)*1.7+.3).r;
   dark=mix(dark,vec3(.78,.80,.81)+.18*maria,1.-smoothstep(.0096,.0105,moon));
 }
 vec3 dome=mix(mix(day,dark,n),twilight,blueHour());
 dome=mix(haze,dome,smoothstep(-.013,.048,d.y));
 dome=mix(dome,vec3(1.,.974,.91),(1.-smoothstep(.0065,.0085,sun))*(1.-smoothstep(.58,.75,n)));
 // Sub-LSB dither prevents long gradient contours in the default framebuffer.
 float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 gl_FragColor=vec4(max(vec3(0.),dome+(grain-.5)/255.),1.);
 }`,
  ),
)
sky.material.uniforms.clouds = { value: loadMap(atlas.sky, 'jpeg') }
sky.material.side = T.BackSide
scene.add(sky)
// Shared instancing for steelwork and landmark details.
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
void main(){
 vec4 q=modelMatrix*instanceMatrix*vec4(position,1.);
 pos=q.xyz;
 vec3 norm=normalize(mat3(modelMatrix*instanceMatrix)*normal);
 float light=max(dot(norm,normalize(vec3(-.8,.45,-.55))),0.);
 uvM=uv*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));
 tint=instanceColor*(.72+.16*norm.x+.25*max(0.,norm.y))+light*vec3(.45,.243,.135);
 if(q.x>590. && q.x<855. && q.z< -360. && q.z> -680.){
   vec3 dir=normalize(vec3(1.,.48,-.33));
   tint=instanceColor*(vec3(.59,.63,.72)+.26*norm.y+.075*norm.z+vec3(.66,.39,.15)*max(0.,dot(norm,dir)));
 }
 flags=data;
 gl_Position=projectionMatrix*viewMatrix*q;
}`,
  `
${atmosphere}
varying vec2 uvM,flags;
varying vec3 tint,pos;
void main(){
 float dist=length(pos.xz),k=flags.x;
 vec3 base=tint;
 if(pos.x>590. && pos.x<855. && pos.z< -360. && pos.z> -680.){
   float patchNoise=texture2D(noiseMap,(pos.xz+pos.y*.4)*.005).r;
   base*=.78+.34*patchNoise;
   float rib=fract(atan(pos.z+491.,pos.x-789.)*3.82);
   if(length(pos.xz-vec2(789.,-491.))<7.2 && pos.y> -156.)base*=.84+.16*smoothstep(.02,.2,rib);
 }
 if(k>4.5 && k<5.5){
   vec2 grid=abs(fract(uvM*vec2(25.,12.))-.5);
   float metal=max(smoothstep(.32,.43,grid.x),smoothstep(.43,.49,grid.y));
   base*=.32+.51*mix(metal,.37,smoothstep(5.,13.,length(cameraPosition-pos)))+.065*flags.y;
 }
 vec3 bright=vec3(0.);
 float chapel=1.-smoothstep(7.,12.,distance(pos.xz,vec2(789.,-491.)));
 bright+=chapel*smoothstep(-171.,-159.,pos.y)*base*vec3(1.,.89,.66);
 if(k>2.5 && k<4.5)bright=base*(k>3.5?.54:1.6);
 if(k>5.5){
   // A slow, fictional light sequence on the Jacques-Cartier steelwork.
   float phase=sin(pos.x*.012-t*.38);
   bright=mix(vec3(.24,.94,.89),vec3(.68,.38,1.),smoothstep(-.85,.92,phase));
   bright*=.92+.31*max(0.,cos(pos.x*.072-t*1.5));
 }
 vec3 col=mix(base,base*vec3(.19,.23,.39)+bright*.86,n);
 float fog=1.-exp(-dist*.000118);
 vec3 haze=horizon(pos.x/max(1.,dist));
 col=mix(col,haze,fog*.91);
 gl_FragColor=vec4(col,1.);
}`,
)
function flush(parent = scene) {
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
    parent.add(mesh)
  }
  batches.clear()
}
// Local coordinates in metres from the cross. +X east, +Z south, Y relative to the catwalk.
const deckElevation = 244
function unpack(s) {
  return new Int16Array(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer)
}
// Four horizon bands sampled at 4096 bearings, with Earth curvature included.
function addHorizon() {
  const ridge = unpack(ridgelines)
  for (let band = 0; band < 4; band++) {
    const g = new T.BufferGeometry(),
      pts = [],
      indices = []
    const radius = 35000 + 400 * band
    for (let j = 0; j <= 4096; j++) {
      const a = (j * tau) / 4096,
        k = j * 2
      const slope = ridge[band * 4096 + (j % 4096)] / 12000
      for (const h of [slope * radius, -2500]) pts.push(Math.sin(a) * radius, h, -Math.cos(a) * radius)
      if (j) indices.push(k - 2, k - 1, k, k - 1, k, k + 1)
    }
    g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    g.setIndex(indices)
    const mat = shader(
      `
   varying vec3 p;
   void main(){p=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}
  `,
      `
   ${atmosphere}
   varying vec3 p;
   uniform float layer;
   void main(){
    vec3 haze=horizon(p.x/length(p.xz));
    vec3 ridge=haze*mix(.81,.96,layer)+vec3(-.015,-.005,.010)*(1.-.42*n);
    gl_FragColor=vec4(mix(haze,ridge,smoothstep(-980.,-240.,p.y)),1.);
   }`,
    )
    mat.uniforms.layer = { value: band / 3 }
    mat.side = T.DoubleSide
    scene.add(new T.Mesh(g, mat))
  }
}
addHorizon()
const grid = Array.from({ length: 673 }, (_, i) => {
  const v = i - 336
  return Math.abs(v) <= 240
    ? Math.round(v * (5 + 29 * (v / 240) ** 2))
    : Math.sign(v) * (8160 + 165 * (Math.abs(v) - 240))
})
const heights = unpack(atlas.terrain)
function axisIndex(v) {
  let lo = 0,
    hi = grid.length - 1
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1
    if (grid[m] > v) hi = m
    else lo = m
  }
  return lo + T.MathUtils.clamp((v - grid[lo]) / (grid[hi] - grid[lo]), 0, 0.99999)
}
function ground(x, z) {
  const a = axisIndex(x),
    b = axisIndex(z),
    i = Math.floor(b) * grid.length + Math.floor(a)
  const row = (j) => T.MathUtils.lerp(heights[j], heights[j + 1], a % 1)
  return T.MathUtils.lerp(row(i), row(i + grid.length), b % 1) / 10 - deckElevation
}
const terrain = new T.PlaneGeometry(1, 1, grid.length - 1, grid.length - 1)
for (let i = 0; i < heights.length; i++)
  terrain.attributes.position.setXYZ(
    i,
    grid[i % grid.length],
    heights[i] / 10 - deckElevation,
    grid[Math.floor(i / grid.length)],
  )
terrain.computeVertexNormals()
// Summit footways relative to the cross, traced from the same OSM extract.
function summitPaths() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d')
  ctx.setTransform(8, 0, 0, 8, 512, 512)
  ctx.strokeStyle = 'white'
  ctx.lineCap = ctx.lineJoin = 'round'
  function path(width, points) {
    ctx.beginPath()
    ctx.lineWidth = width
    for (const [x, z] of points) ctx.lineTo(x, z)
    ctx.stroke()
  }
  path(2.2, [
    [-50, 17],
    [-38, 10],
    [-26, -2],
    [-20, 5],
    [-11, 10],
    [-3, 12],
    [0, 12],
    [6, 10],
    [11, 7],
    [13, 3],
    [13, -5],
    [10, -13],
    [11, -16],
    [18, -15],
    [30, -11],
    [40, -3],
    [45, 8],
  ])
  path(1.8, [
    [-26, -2],
    [-24, -6],
    [-16, -13],
    [-11, -15],
    [1, -16],
    [11, -16],
  ])
  path(1.3, [
    [-3, 12],
    [-3, 22],
    [3, 34],
    [12, 41],
    [18, 45],
  ])
  path(1.3, [
    [-3, -4],
    [-6, -7],
    [-16, -13],
    [-21, -19],
    [-36, -32],
  ])
  path(1.2, [
    [5, -4],
    [12, -8],
  ])
  path(1.2, [
    [-20, 5],
    [-12, 3],
    [-4, 3],
  ])
  path(3.2, [
    [5, 64],
    [18, 45],
    [28, 40],
    [47, 31],
    [61, 16],
    [62, 3],
    [56, -16],
    [41, -28],
    [18, -33],
    [-29, -31],
    [-68, -44],
  ])
  const texture = new T.CanvasTexture(canvas)
  texture.flipY = false
  return texture
}
// The two Québec orthomosaics use the same east/south coordinates as the footprints.
const aerial = `
 uniform sampler2D region,nw,ne,sw,se,detailMap,shadeMap;
 float shadowAt(vec2 xz,float height){
   float occluder=texture2D(shadeMap,.5+xz/8192.).r*255.;
   return smoothstep(0.,3.,occluder-height)*(1.-smoothstep(3740.,4096.,max(abs(xz.x),abs(xz.y))));
 }
 vec4 aerialAt(vec2 xz){
   vec2 nearUV=(xz-vec2(600.,-330.))/1536.;
   vec2 uv=xz/13107.2;
   vec2 quadrant=xz/3379.2;
   vec2 dx=dFdx(quadrant),dy=dFdy(quadrant);
   vec2 local=quadrant+vec2(1.)-step(vec2(0.),quadrant);
   vec3 tile;
   if(xz.y<0.)tile=xz.x<0.?textureGrad(nw,local,dx,dy).rgb:textureGrad(ne,local,dx,dy).rgb;
   else tile=xz.x<0.?textureGrad(sw,local,dx,dy).rgb:textureGrad(se,local,dx,dy).rgb;
   vec3 city=mix(tile,texture2D(region,uv+.5).rgb,smoothstep(.92,1.,max(abs(quadrant.x),abs(quadrant.y))));
   float inset=1.-smoothstep(.44,.5,max(abs(nearUV.x),abs(nearUV.y)));
   vec3 rgb=mix(city,texture2D(detailMap,nearUV+.5).rgb,inset);
   return vec4(rgb*vec3(1.2,1.04,.94),1.-smoothstep(.44,.5,max(abs(uv.x),abs(uv.y))));
 }
`
const surface = shader(
  `
 varying vec3 p;
 varying float light;
 void main(){p=position;light=dot(normal,normalize(vec3(1.,.4,-.35)));gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}
`,
  `
 ${aerial}
 ${atmosphere}
 uniform sampler2D streets,paths,land;
 varying vec3 p;
 varying float light;
 void main(){
 vec3 map=texture2D(streets,.5+p.xz/16384.).rgb;
 float dist=length(p.xz);
 float grain=texture2D(noiseMap,p.xz*.004).r;
 vec3 cover=texture2D(land,.5+p.xz/49152.).rgb;
 float regional=smoothstep(6700.,8040.,dist);
 float water=max(smoothstep(.25,.72,cover.b),step(1.82,map.g+map.b)*(1.-regional));
 float road=map.b;
 vec3 rock=mix(vec3(.26,.23,.24),vec3(.56,.52,.49),map.r);
 rock=mix(rock,vec3(.133,.155,.097),map.g);
 rock=mix(rock,vec3(.27,.24,.235),road);
 rock*=.64+.46*grain+.31*light;
 vec4 photo=aerialAt(p.xz);
 rock=mix(rock,photo.rgb*(.91+.19*light),photo.a);
 rock*=mix(vec3(1.),vec3(.47,.55,.72),shadowAt(p.xz,0.));
 float path=texture2D(paths,.5+p.xz/128.).r;
 float grit=texture2D(noiseMap,p.xz*.12).r;
 float turf=texture2D(noiseMap,p.xz*.011).r;
 vec3 lawn=mix(vec3(.12,.14,.073),vec3(.38,.29,.115),turf);
 lawn=mix(lawn,vec3(.64,.53,.42),path);
 lawn*=.5+.43*grit+.21*grain+.15*light;
 lawn*=.75+.25*smoothstep(0.,2.,abs(p.x-.72*p.z));
 rock=mix(lawn,rock,smoothstep(40.,64.,dist));
 vec3 haze=horizon(p.x/max(1.,dist));
 float lots=texture2D(noiseMap,p.xz*.00029).r;
 vec3 suburbs=mix(vec3(.34,.32,.23),vec3(.16,.19,.11),cover.g);
 suburbs=mix(suburbs,vec3(.53,.45,.39),smoothstep(.03,.4,cover.r));
 rock=mix(rock,suburbs*(.36+.55*grain+.5*lots),regional);
 vec3 lit=mix(vec3(1.,.62,.34)*road*(.055+.20*grain*grain),
              vec3(1.,.66,.34)*cover.r*(.28+1.46*pow(lots,4.)),regional);
 vec3 col=mix(rock,rock*vec3(.108,.138,.203)+lit,n);
 if(water>.001){
   vec3 ray=normalize(p-cameraPosition);
   // Two advected, anisotropic bands approximate reflected sky without a second scene pass.
   vec2 waves=vec2(dot(p.xz,vec2(.91,.41)),dot(p.xz,vec2(-.41,.91)));
   float broad=texture2D(noiseMap,waves*vec2(.00071,.0043)+vec2(t*.0015,-t*.0007)).r;
   float fine=texture2D(noiseMap,waves.yx*vec2(.0046,.0011)+vec2(-t*.0019,t*.0011)).r;
   float ripple=.64*broad+.36*fine;
   float fresnel=pow(1.-abs(ray.y),5.);
   vec3 river=mix(mix(vec3(.115,.22,.257),vec3(.026,.052,.089),n),haze,fresnel*mix(.68,.46,n));
   float streak=abs(ray.z-mix(sunDir.z,moonDir.z,smoothstep(.58,1.,n)));
   float glint=exp(-streak*(17.+20.*abs(ray.y)))*step(0.,ray.x)*smoothstep(.51,.93,ripple);
   river*=.81+.36*ripple;
   river+=glint*mix(vec3(.52,.38,.205),vec3(.13,.15,.20),n);
   col=mix(col,river,water);
 }
 gl_FragColor=vec4(mix(col,haze,mix(1.-exp(-dist*mix(.000105,.000070,n)),1.,smoothstep(17200.,23800.,dist))),1.);
 }`,
)
surface.uniforms.land = { value: loadMap(atlas.region, 'png') }
surface.uniforms.land.value.flipY = false
surface.uniforms.paths = { value: summitPaths() }
surface.uniforms.streets = { value: loadMap(atlas.surface, 'png') }
surface.uniforms.streets.value.flipY = false
// Share vertices and normals across patches. A telephoto shot only needs a few of them.
const patchSize = 48
for (let row = 0; row < grid.length - 1; row += patchSize) {
  for (let col = 0; col < grid.length - 1; col += patchSize) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', terrain.attributes.position)
    g.setAttribute('normal', terrain.attributes.normal)
    const indices = new Uint32Array(patchSize * patchSize * 6)
    const bounds = new T.Box3()
    for (let j = 0; j < patchSize; j++) {
      const start = ((row + j) * (grid.length - 1) + col) * 6
      indices.set(terrain.index.array.subarray(start, start + patchSize * 6), j * patchSize * 6)
    }
    for (let j = row; j <= row + patchSize; j++)
      for (let i = col; i <= col + patchSize; i++)
        bounds.expandByPoint(vector.fromBufferAttribute(terrain.attributes.position, j * grid.length + i))
    g.boundingSphere = bounds.getBoundingSphere(new T.Sphere())
    g.setIndex(new T.BufferAttribute(indices, 1))
    scene.add(new T.Mesh(g, surface))
  }
}

function streetLights() {
  const coords = unpack(atlas.lamps)
  const points = []
  for (let i = 0; i < coords.length; i += 2) {
    const x = coords[i],
      z = coords[i + 1]
    points.push(x, ground(x, z) + 6, z)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  const lamp = shader(
    `
    varying float warmth;
    void main(){
      vec4 eye=viewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*eye;
      gl_PointSize=clamp(2100.*projectionMatrix[1][1]/max(1.,-eye.z),3.,64.);
      warmth=fract(dot(position.xz,vec2(.043,.072)));
    }`,
    `
    varying float warmth;
    void main(){
      float d=length(gl_PointCoord-.5);
      vec3 color=mix(vec3(1.,.58,.19),vec3(1.,.86,.68),warmth);
      gl_FragColor=vec4(color,smoothstep(.12,.71,n)*(.99*exp(-24.*d)+.34*exp(-7.*d)));
    }`,
  )
  lamp.transparent = true
  lamp.depthWrite = false
  lamp.blending = T.AdditiveBlending
  return new T.Points(g, lamp)
}
const lampsAlongRoads = streetLights()
scene.add(lampsAlongRoads)

// Batch the footprint extrusions by bearing so only the visible sectors are submitted.
const facade = shader(
  `
 attribute vec4 detail;
 attribute vec3 tint;
 varying vec3 p,c;
 varying vec4 v;
 void main(){
  p=position;v=detail;c=tint;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
 }`,
  `
 ${aerial}
 ${atmosphere}
 varying vec3 p,c;
 varying vec4 v;
 uniform sampler2D facades;
 void main(){
  float dist=length(p.xz);
  vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
  float sun=max(0.,dot(normal,normalize(vec3(1.,.48,-.33))));
  float rand=fract(v.z*17.1);
  float glass=step(1.,v.z);
  float roof=step(.36,normal.y);
  float factory=(1.-glass)*step(15.,v.w)*step(p.z,-1790.)*step(-2540.,p.z)*step(-1220.,p.x)*step(p.x,-300.);
  float hospital=step(620.,p.x)*step(p.x,855.)*step(-660.,p.z)*step(p.z,-375.)*(1.-glass);
  float floors=max(1.,floor(v.w/mix(3.18,3.87,hospital)+.36));
  vec2 coord=mix(v.xy/vec2(2.25,3.88),vec2(v.x/(2.36+rand*.52+hospital*.78),v.y*floors/v.w),1.-glass);
  vec2 q=fract(coord);
  vec2 footprint=fwidth(coord);
  float resolve=1.-smoothstep(.35,1.25,max(footprint.x,footprint.y));
  float window=mix(.62,step(.14,q.x)*step(.28,q.y),resolve)*(1.-roof);
  float cell=texture2D(noiseMap,(floor(coord)+floor(rand*245.)+.5)/256.).r;
  float floorLight=texture2D(noiseMap,vec2(rand,(floor(coord.y)+.5)/256.)).r;
  float ao=.6+.4*smoothstep(0.,30.,v.y);
  float sky=smoothstep(-180.,0.,p.y);
  vec3 wall=c*(.5+.31*normal.z+.11*normal.x)+sun*vec3(.53,.275,.14);
  float mullion=step(.9,q.x);
  float style=step(.45,rand);
  float marble=step(2.,v.z);
  float spine=step(3.,v.z);
  window*=1.-.19*mullion;
  wall=mix(wall,vec3(.69,.675,.63)*(.74+.25*normal.z),marble);
  wall=mix(wall,vec3(.26,.23,.24),spine);
  vec3 view=normalize(p-cameraPosition);
  vec3 ray=reflect(view,normal);
  float fresnel=pow(1.-abs(dot(view,normal)),4.);
  float reflectedSky=smoothstep(-.13,.14,ray.y+.10*sky);
  vec3 reflection=mix(vec3(.087,.103,.126),vec3(.43,.52,.62),reflectedSky)*(.67+.29*fresnel);
  reflection+=vec3(.29,.18,.105)*sun*(.32+.68*fresnel);
  float panesAcross=texture2D(noiseMap,vec2((floor(coord.x)+.5)/256.,rand)).r;
  float skylineEdge=texture2D(noiseMap,vec2(floor(ray.z*35.)/256.,rand)).r;
  float reflectedTower=1.-smoothstep(-.02,.004,ray.y+.12-.155*skylineEdge);
  reflection*=1.-.49*reflectedTower;
  reflection+=.064*cell+.025*floorLight+.062*panesAcross;
  float shine=pow(max(0.,dot(ray,sunDir)),96.);
  reflection+=vec3(1.,.57,.21)*shine*(.23+.53*panesAcross);
  reflection+=vec3(.061,.052,.037)*smoothstep(.7,.96,sky)*step(.6,panesAcross);
  reflection=mix(reflection,reflection*vec3(.53,.66,.72),style);
  reflection*=.82+.24*rand-.23*marble;
  float band=step(.94,fract(v.y/38.));
  reflection*=1.-.46*band*style;
  vec3 day=mix(wall,mix(wall*.49,reflection,glass),window);
  day+=glass*.047*mix(.11,step(.89,q.y),resolve);
  day=mix(day,vec3(.7,.68,.64),mullion*marble*.62);
  day*=1.-.33*spine*step(.87,fract(v.y/49.));
  // Limestone lintels, tall sash windows, balcony rails and a projecting cornice.
  float top=v.w-v.y;
  vec2 pane=abs(q-vec2(.5,.515));
  float width=.15+.079*rand-.03*hospital;
  float frame=step(pane.x,width+.042)*step(pane.y,.324);
  float sash=step(pane.x,width)*step(pane.y,.274);
  float sill=step(pane.x,width+.085)*step(abs(q.y-.19),.035);
  float bar=max(step(pane.x,.012),step(abs(q.y-.61),.015));
  vec3 stone=mix(c,vec3(.697,.635,.565),hospital);
  float course=step(.88,fract(v.y*3.7))*(1.-smoothstep(.2,.9,fwidth(v.y)));
  float division=fract(coord.x/3.);
  stone*=.9+.17*texture2D(noiseMap,vec2((floor(coord.x/3.)+.5)/256.,rand)).r;
  vec3 trim=mix(vec3(.22,.21,.21),vec3(.91,.888,.835),max(hospital,step(.52,rand)));
  vec3 shade=mix(vec3(.072,.098,.134),vec3(.56,.58,.60),cell*cell);
  vec3 house=mix(stone*(1.-.13*course),trim,frame);
  house=mix(house,shade,sash*(1.-bar*.48));
  house=mix(house,stone*.71,step(.91,rand)*(1.-hospital)*step(.64,abs(normal.x)));
  house*=1.-.21*step(.83,q.y)*step(.83,rand);
  house=mix(house,vec3(.87,.824,.738),sill);
  float balcony=step(.57,rand)*(1.-hospital)*step(2.8,v.y)*step(.29,division)*step(division,.73);
  house*=1.-balcony*.61*step(q.y,.16);
  house=mix(house,vec3(.145,.137,.138),balcony*max(step(abs(q.y-.18),.036),step(abs(q.y-.43),.022)));
  house*=1.-.48*step(top,.61);
  house+=vec3(.38,.33,.285)*step(top,.21);
  // Rectified street photos. Use unwrapped gradients so panel boundaries
  // do not select the lowest mip level and blur different storeys together.
  float row=floor(rand*4.);
  if(hospital>.5){
    row=v.w<18. ? (rand>.5?6.:7.) : (length(p.xz-vec2(700.,-540.))<42.?4.:5.);
  }
  float bays=row==4.?5.:row==5.?6.:row==6.?2.:3.;
  vec2 panel=vec2(coord.x/bays,(floors-coord.y)/(row==2.?1.:2.));
  vec2 tiles=vec2(1.,.125);
  vec2 panelUV=(vec2(0.,row)+clamp(fract(panel),.016,.984))*tiles;
  vec3 masonry=textureGrad(facades,panelUV,dFdx(panel)*tiles,dFdy(panel)*tiles).rgb;
  masonry*=mix(vec3(.54)+.64*c,vec3(1.13,1.09,1.01),hospital);
  masonry*=.88+.23*cell;
  float coverage=max(hospital,step(rand,.84))*smoothstep(.1,.48,top);
  house=mix(house,masonry,coverage*(.73+.15*hospital));
  // Mile End garment lofts: continuous banks of steel sash and brick piers.
  vec2 grid=fract(vec2(coord.x*3.,q.y*5.));
  vec3 loft=mix(vec3(.56,.294,.195),vec3(.77,.675,.54),step(.55,rand));
  vec3 panes=mix(vec3(.105,.137,.19),vec3(.73,.72,.64),cell*.9);
  panes*=.61+.39*step(.08,min(grid.x,grid.y));
  house=mix(house,mix(loft,panes,step(.14,q.x)*step(.27,q.y)*step(q.y,.89)),factory);
  // Arched church windows and masonry in place of residential balconies.
  float michael=1.-step(30.,distance(p.xz,vec2(-989.,-1757.)));
  float baptiste=1.-step(36.,distance(p.xz,vec2(661.,-1376.)));
  float nave=step(23.,v.w)*step(v.w,27.)*max(michael,baptiste);
  vec2 slot=vec2((fract(v.x/5.)-.5)*5.,v.y-19.);
  vec2 rose=vec2(dot(p.xz-vec2(-989.,-1757.),vec2(.541,-.841)),v.y-14.);
  float radial=length(rose);
  float arch=length(vec2(slot.x,max(0.,slot.y)));
  vec3 church=mix(vec3(.672,.59,.494),vec3(.55,.323,.206),michael);
  church=mix(church,vec3(.88,.826,.744),step(arch,1.6)*step(-9.,slot.y));
  church=mix(church,vec3(.118,.135,.18),step(arch,1.21)*step(-8.7,slot.y));
  church=mix(church,vec3(.86,.805,.704),step(top,1.25));
  if(michael>.5 && radial<9.5){
    church=vec3(.84,.777,.676);
    if(radial<7.5)church=vec3(.48,.263,.164);
    if(radial<6.25)church=vec3(.87,.83,.74);
    if(radial<4.5 && abs(sin(atan(rose.y,rose.x)*10.))>.27 && abs(radial-2.2)>.23) church=vec3(.18,.20,.24);
  }
  church*=.95+.07*cell-.1*step(.9,fract(v.y*1.7));
  house=mix(house,church,nave);
  house*=vec3(.665,.689,.74)+.17*hospital-.12*normal.z-.065*normal.x+vec3(.77,.44,.17)*sun;
  house*=1.-.27*step(top,1.)*(1.-smoothstep(.6,1.,top));
  // Apartment balconies and pale spandrels break up the glass towers.
  float apartment=glass*(1.-marble)*step(.59,rand);
  float lip=step(.88,q.y);
  vec3 slab=mix(c*.17,c*(.7+.24*normal.z),lip+step(q.x,.09)*(1.-lip));
  slab+=reflection*.45*step(.22,q.y)*(1.-lip);
  slab*=1.-.58*step(.73,q.y)*(1.-lip);
  // Exposed concrete balconies on residential slabs outside the office core.
  float residential=glass*(1.-marble)*step(v.w,120.)*step(700.,length(p.xz-vec2(1510.,900.)));
  float rail=step(.46,q.y)*step(q.y,.52);
  vec3 concrete=mix(vec3(.84,.774,.689),vec3(.66,.43,.303),step(.64,rand))*(.76+.36*sun+.14*normal.z);
  vec3 condos=mix(concrete,reflection*.93+.067,step(.18,q.y)*step(q.y,.78)*step(.1,q.x));
  condos=mix(condos,concrete*.69,rail);
  condos*=1.-.52*step(.68,q.y)*step(q.y,.79);
  day=mix(house,mix(mix(day,slab,apartment),condos,residential),glass);
  window=mix(sash*(1.-roof),window,glass);
  vec4 photo=aerialAt(p.xz);
  vec3 tar=vec3(.225,.224,.233)+.225*rand;
  vec3 rooftop=mix(tar,photo.rgb,photo.a*(.87-.64*glass));
  rooftop*=mix(.62+.68*sun,.99,smoothstep(.75,1.,normal.y));
  day=mix(day,rooftop,roof);
  vec2 samplePoint=p.xz+normal.xz*1.32;
  float shadeLevel=shadowAt(samplePoint,v.y);
  day*=mix(vec3(1.08,1.025,.98),vec3(.55,.61,.79),shadeLevel);
  ao=mix(.71+.29*smoothstep(0.,v.w,v.y),ao,glass);
  float office=step(.78, floorLight)*glass;
  float room=smoothstep(.61,.94,.64*cell+.36*floorLight+.17*office)*window;
  float edge=step(top,1.3)*step(86.,v.w)*glass*(1.-roof);
  float blue=blueHour();
  vec3 light=mix(vec3(1.,.67,.36),vec3(.72,.84,1.),smoothstep(.51,.87,.65*rand+.35*floorLight));
  float interior=(.46+.54*cell)*mix(.8,.56+.44*smoothstep(.29,.56,q.y),resolve);
  vec3 dark=day*ao*vec3(.167,.196,.258)+room*light*interior*(1.-roof);
  dark+=glass*vec3(.035,.045,.081)*sky;
  dark+=hospital*house*vec3(.34,.23,.135)*smoothstep(.3,.95,v.y/v.w);
  dark+=marble*mullion*vec3(.65,.41,.19)*sky;
  dark+=glass*step(.96,q.y)*band*mix(vec3(.08,.25,.55),vec3(.86,.43,.19),style);
  dark+=edge*mix(vec3(.35,.58,.8),vec3(.99,.65,.24),style)*step(.4,rand);
  dark+=vec3(.079,.055,.021)*room*office;
  vec3 col=mix(day*ao,dark,n);
  col+=blue*(day*ao*vec3(-.096,-.037,.11)+room*light*interior*.24);
  col+=glass*window*blue*sky*mix(vec3(.058,.069,.109),vec3(.24,.133,.083),shine);
  vec3 fog=horizon(p.x/max(1.,dist));
  gl_FragColor=vec4(mix(col,fog,mix(1.-exp(-dist*mix(.000105,.000070,n)),1.,smoothstep(17200.,23800.,dist))),1.);
 }`,
)
facade.side = T.DoubleSide
for (const [key, bytes] of [
  ...['region', 'nw', 'ne', 'sw', 'se'].map((key) => [key, imagery[key]]),
  ['detailMap', imagery.close],
]) {
  const texture = loadMap(bytes, 'jpeg')
  texture.flipY = false
  texture.wrapS = T.ClampToEdgeWrapping
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  surface.uniforms[key] = facade.uniforms[key] = { value: texture }
}
facade.uniforms.facades = { value: loadMap(imagery.facades, 'jpeg') }
facade.uniforms.facades.value.flipY = false
facade.uniforms.facades.value.anisotropy = 4
const shadeMap = loadMap(atlas.shade, 'png')
shadeMap.flipY = false
shadeMap.generateMipmaps = false
shadeMap.minFilter = T.LinearFilter
surface.uniforms.shadeMap = facade.uniforms.shadeMap = { value: shadeMap }
const streetTrees = unpack(imagery.trees)
function buildCity() {
  let sector = -1,
    batch
  function finish(b) {
    if (!b?.idx.length) return
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(b.xyz, 3))
    g.setAttribute('detail', new T.Float32BufferAttribute(b.detail, 4))
    g.setAttribute('tint', new T.Uint8BufferAttribute(b.colors, 3, true))
    g.setIndex(b.idx)
    scene.add(new T.Mesh(g, facade))
  }
  const records = unpack(atlas.walls)
  for (let i = 0; i < records.length; ) {
    const next = records[i++]
    if (next !== sector) {
      finish(batch)
      batch = { xyz: [], detail: [], colors: [], idx: [] }
      sector = next
    }
    const count = records[i++],
      h = records[i++],
      base = records[i++],
      rise = records[i++]
    const ring = []
    let x = 0,
      z = 0
    for (let j = 0; j < count; j++) {
      const v = new T.Vector2(records[i++], records[i++])
      x += v.x / count
      z += v.y / count
      ring.push(v)
    }
    if (h <= base || (Math.abs(x - 3458) < 55 && Math.abs(z - 997) < 120 && h === 39 && count > 40)) continue
    const y = ground(x, z),
      top = y + h,
      bottom = y + (base || -7)
    const high = h > 48 && !(Math.abs(x + 2111) < 14 && Math.abs(z - 679) < 16)
    const color = pick(
      high
        ? [0x82939f, 0x98a5ae, 0x474958, 0xc7b59e, 0xb7ac9a]
        : [0x945446, 0x7a706c, 0xa79a88, 0xb9b0a2, 0x695859, 0xb48571],
    )
    const pvm = h > 160 && Math.hypot(x - 1506, z - 806) < 20
    const victoria = h > 150 && Math.hypot(x - 2040, z - 908) < 25
    const kind = (victoria ? 3 : pvm ? 2 : high ? 1 : 0) + rand()
    function vertex(a, height, u) {
      batch.xyz.push(a.x, height, a.y)
      batch.detail.push(u, height - y, kind, h)
      batch.colors.push(color >> 16, (color >> 8) & 255, color & 255)
    }
    const first = batch.xyz.length / 3
    for (let j = 0; j < count; j++) {
      const a = ring[j],
        b = ring[(j + 1) % count],
        width = a.distanceTo(b),
        k = batch.xyz.length / 3
      vertex(a, top, 0)
      vertex(a, bottom, 0)
      vertex(b, bottom, width)
      vertex(b, top, width)
      batch.idx.push(k, k + 1, k + 2, k, k + 2, k + 3)
    }
    if (rise) {
      const j = ring[0].distanceTo(ring[1]) > ring[1].distanceTo(ring[2]) ? 0 : 1
      const [a, b, c, d] = [0, 1, 2, 3].map((i) => first + 4 * ((i + j) % 4))
      const k = batch.xyz.length / 3
      for (const i of [j, j + 2]) {
        const midpoint = ring[i].clone().lerp(ring[(i + 3) % 4], 0.5)
        vertex(midpoint.lerp(new T.Vector2(x, z), 0.42), top + rise, 0)
      }
      batch.idx.push(a, b, k, b, k + 1, k, b, c, k + 1, c, d, k + 1, d, k, k + 1, d, a, k)
    } else
      for (const [a, b, c] of T.ShapeUtils.triangulateShape(ring, []))
        batch.idx.push(first + 4 * a, first + 4 * b, first + 4 * c)
    if (!base && !rise && h <= 20 && count === 4 && Math.hypot(x, z) < 2600 && kind < 0.53) {
      const p = ring[0].clone().lerp(ring[1], 0.29).lerp(new T.Vector2(x, z), 0.17)
      part(cube, p.x, top + 0.59, p.y, 1.05, 1.3, 0.73, 0x73463b, 0, -0.57)
      part(cube, p.x, top + 1.31, p.y, 1.18, 0.16, 0.82, 0xc1b7aa, 0, -0.57)
    }
    if (h > 41 && base === 0 && h < 145 && kind % 1 < 0.6) {
      const w = 5 + rand() * 9
      part(cube, x, top + 1.1, z, w, 2.2, w * 0.84, 0x484649, 0, -0.59)
      part(cube, x, top + 2.35, z, w + 0.3, 0.3, w * 0.84 + 0.3, 0x878587, 0, -0.59)
    }
  }
  finish(batch)
}
buildCity()
// Beyond the detailed mesh, keep the actual footprint orientation and roof height.
// Sort order is by bearing, so only the visible sectors need to be drawn.
const distantWalls = shader(
  `
  varying vec3 p;
  varying float exposure,seed;
  void main(){
    p=(instanceMatrix*vec4(position,1.)).xyz;
    vec3 norm=normalize(mat3(instanceMatrix)*normal);
    exposure=dot(norm,normalize(vec3(1.,.64,-.34)));
    seed=fract(dot(instanceMatrix[3].xz,vec2(.437,.091)));
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`,
  `
  ${atmosphere}
  varying vec3 p;
  varying float exposure,seed;
  void main(){
    float dist=length(p.xz);
    vec3 day=mix(vec3(.36,.31,.29),vec3(.61,.56,.49),seed)*(.74+.36*exposure);
    vec3 night=day*vec3(.12,.15,.28);
    float lit=texture2D(noiseMap,vec2(p.x+p.z,p.y)/720.).r;
    night+=vec3(.94,.62,.26)*smoothstep(.79,.96,lit)*step(.54,seed);
    vec3 haze=horizon(p.x/max(1.,dist));
    gl_FragColor=vec4(mix(mix(day,night,n),haze,1.-exp(-dist*mix(.000105,.000070,n))),1.);
  }`,
)
// Spatial batches keep long strips running away from the camera out of the frustum.
function patches(data, stride, size) {
  const groups = new Map()
  for (let i = 0; i < data.length; i += stride) {
    const key = Math.floor(data[i] / size) * 256 + Math.floor(data[i + 1] / size)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(i)
  }
  return groups.values()
}
function suburbs() {
  const blocks = unpack(atlas.outer)
  for (const patch of patches(blocks, 6, 1450)) {
    const mesh = new T.InstancedMesh(cube, distantWalls, patch.length)
    for (let j = 0; j < mesh.count; j++) {
      const i = patch[j],
        x = blocks[i],
        z = blocks[i + 1],
        h = blocks[i + 4]
      matrix.makeRotationY(-blocks[i + 5] / 1000)
      matrix.scale(scale.set(blocks[i + 2], h + 4, blocks[i + 3]))
      matrix.setPosition(x, ground(x, z) + (h - 4) / 2, z)
      mesh.setMatrixAt(j, matrix)
    }
    scene.add(mesh)
  }
}
suburbs()
// Model the landmarks that cannot be represented by flat extrusions.
const sites = []
function site(name, x, y, z, description, fr, lift = 0) {
  sites.push({ name, point: new T.Vector3(x, y, z), angle: Math.atan2(x, -z), description, fr, lift })
}
// Hôtel-Dieu: fitted to the hospital wings, not a generic downtown tower.
function hotelDieu() {
  const copper = 0x8eb6a5,
    stone = 0xb4a492,
    slate = 0x394145
  const drum = new T.CylinderGeometry(0.5, 0.5, 1, 32)
  const cap = new T.SphereGeometry(0.5, 32, 16, 0, tau, 0, pi / 2)
  const x = 789,
    z = -491,
    y = ground(x, z)
  const tier = (dy, d, h, color) => part(drum, x, y + dy, z, d, h, d, color)
  tier(24, 13, 13, stone)
  for (const dy of [22, 24, 30, 31]) tier(dy, 14, 0.4, slate)
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16
    part(cube, x + Math.sin(a) * 6.57, y + 27, z + Math.cos(a) * 6.57, 1.1, 3.7, 0.42, slate, 0, a)
  }
  part(cap, x, y + 31, z, 14, 17, 14, copper)
  tier(41, 2.5, 4, slate)
  part(cap, x, y + 43, z, 3.2, 3.6, 3.2, copper)
  part(cube, x, y + 45.5, z, 0.18, 3, 0.18, stone)
  part(cube, x, y + 46, z, 0.18, 0.18, 1.6, stone)
  const shape = new T.Shape()
  shape.moveTo(-0.5, 0)
  shape.lineTo(0, 1)
  shape.lineTo(0.5, 0)
  const gable = new T.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5)
  function wing(ax, az, bx, bz, w, eaves, color) {
    const angle = Math.atan2(bx - ax, bz - az),
      length = Math.hypot(bx - ax, bz - az)
    const height = y + eaves - 0.3
    part(cube, (ax + bx) / 2, height, (az + bz) / 2, w + 0.35, 0.68, length + 0.25, slate, 0, angle)
    part(gable, (ax + bx) / 2, height + 0.3, (az + bz) / 2, w, 5, length, color, 0, angle)
    bar([ax, height + 5.3, az], [bx, height + 5.3, bz], 0.32, slate)
    for (let j = 3; j < length - 2; j += 4.5) {
      for (const sign of [-1, 1]) {
        const u = ax + j * Math.sin(angle) + sign * (w / 2 - 1.65) * Math.cos(angle)
        const v = az + j * Math.cos(angle) - sign * (w / 2 - 1.65) * Math.sin(angle)
        part(cube, u, height + 1.25, v, 1.55, 2.5, 1.6, stone, 0, angle)
        part(
          cube,
          u + 0.86 * sign * Math.cos(angle),
          height + 1.52,
          v - 0.86 * sign * Math.sin(angle),
          1,
          1.5,
          0.16,
          slate,
          0,
          angle,
        )
        part(gable, u, height + 2.5, v, 2, 0.75, 2, color, 0, angle)
      }
    }
  }
  wing(721, -453, 793, -406, 17, 13, copper)
  wing(786, -490, 757, -439, 15, 13, slate)
  wing(789, -490, 821, -470, 16, 14, copper)
  wing(787, -385, 807, -419, 17, 13, copper)
  wing(789, -490, 825, -543, 14, 17, slate)
  wing(789, -487, 749, -513, 16, 20, slate)
  // Penthouse, parapet and mechanical volumes above the hospital wards.
  for (const [rx, rz, h, w, d] of [
    [686, -618, 27, 29, 10],
    [709, -634, 27, 9, 25],
    [762, -588, 26, 10, 47],
    [628, -600, 11, 24, 7],
  ]) {
    const level = ground(rx, rz) + h
    part(cube, rx, level + 0.65, rz, w, 3.7, d, stone, 0, -0.566)
    for (let j = 1; j < w; j += 2.8) {
      const u = (j - w / 2) * 0.844 - d * 0.273
      const v = (j - w / 2) * 0.536 + d * 0.432
      part(cube, rx + u, level + 1.24, rz + v, 1.5, 1.67, 0.35, slate, 0, -0.566)
    }
    part(cube, rx, level + 2.65, rz, w + 0.8, 0.55, d + 0.8, copper, 0, -0.566)
    for (let i = 0; i < 3; i++)
      part(cube, rx + i * 2.4, level + 3.6, rz + i * 1.5, 1.8, 1.5, 2, slate, 0, -0.566)
  }
  // Curved balconies on the garden side of Le Royer.
  const b = ground(700, -539)
  part(cube, 700, b + 23.4, -541, 75, 1.6, 15, slate, 0, -0.565)
  part(cube, 700, b + 24, -541, 77, 1, 16, slate, 0, -0.565)
  part(cube, 700, b + 24.7, -541, 76, 0.45, 15, 0x74797b, 0, -0.565)
  part(drum, 698, b + 12, -535, 11, 24, 11, 0x252932)
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12
    part(cube, 698 + Math.sin(a) * 5.45, b + 12, -535 + Math.cos(a) * 5.45, 0.2, 24, 0.22, stone)
  }
  for (let i = 1; i <= 6; i++) part(drum, 698, b + 4 * i, -535, 12, 0.46, 12, stone)
  part(cap, 698, b + 24, -535, 12, 4, 12, copper)
  // The convent garden is enclosed by a stone wall along Parc and Pins.
  const perimeter = [
    [584, -589],
    [660, -541],
    [632, -488],
    [784, -391],
    [811, -431],
  ]
  for (let i = 1; i < perimeter.length; i++) {
    const [ax, az] = perimeter[i - 1],
      [bx, bz] = perimeter[i]
    const length = Math.hypot(bx - ax, bz - az),
      steps = Math.ceil(length / 5)
    for (let k = 0; k < steps; k++) {
      const x = ax + ((bx - ax) * (k + 0.5)) / steps,
        z = az + ((bz - az) * (k + 0.5)) / steps
      part(
        cube,
        x,
        ground(x, z) + 0.86,
        z,
        0.6,
        3.1,
        length / steps + 0.06,
        stone,
        0,
        Math.atan2(bx - ax, bz - az),
      )
    }
  }
}
hotelDieu()
site(
  'Hôtel-Dieu de Montréal',
  789,
  ground(789, -491) + 32,
  -491,
  'Look for the green dome above the hospital gardens. Montréal’s first hospital moved here from Old Montréal in 1861.',
  'Repérez le dôme vert au-dessus des jardins. Le premier hôpital de Montréal a quitté le Vieux-Montréal pour ce site en 1861.',
)
const pvm = ground(1506, 806) + 188
part(cube, 1506, pvm + 2, 806, 6, 4, 6, 0xffe2b4, 3)
const roof = ground(1687, 1179) + 163
part(new T.ConeGeometry(0.707, 1, 4), 1687, roof + 21, 1179, 49, 42, 49, 0x446865, 4, pi / 4 - 0.596)
part(cube, 1687, roof + 43, 1179, 1, 3, 1, 0xff7954, 3)
for (const s of [-1, 1]) {
  const x = 2028 + s * 19,
    z = 927 + s * 11.5
  part(cube, x, -122, z, 4, 191, 5, 0x3d3940, 0, -0.57)
}
bar([1394, -9, 1304], [1394, 23, 1304], 1.35, 0xc4c6c7)
part(ball, 1394, 23, 1304, 2, 2, 2, 0xff5633, 3)
// Jacques-Cartier: paired cantilevers on masonry piers, with a suspended center span.
{
  const step = Math.hypot(46, 17.7),
    bearing = Math.atan2(46, 17.7)
  const steel = 0x416e72,
    chord = 0x478e9a,
    web = 0x437e8b,
    stone = 0x817a71
  function bridge(j, h = 0, side = 0) {
    return [2700 + j * 46 - (side * 17.7) / step, -177 + h, -1840 + j * 17.7 + (side * 46) / step]
  }
  const slab = (a, b, h, width, depth, color) =>
    part(cube, ...bridge((a + b) / 2, h), width, depth, (b - a) * step, color, 0, bearing)
  slab(0, 29, 5.2, 24, 2.6, 0x3c4148) // 73.5 m ASL, as in traffic.js.
  for (let j = 0; j < 29; j++) {
    bar(bridge(j, 8), bridge(j + 1, 8), 2.5, 0xfeba73, 3)
    for (const s of [-1, 1]) {
      bar(bridge(j, 8, s * 11.9), bridge(j + 1, 8, s * 11.9), 0.65, steel)
      bar(bridge(j, 3.7, s * 10.8), bridge(j + 1, 3.7, s * 10.8), 1.3, steel)
      for (let k = 0; k < 4; k++) {
        const a = j + k / 4,
          b = a + 0.25,
          side = s * 9.4
        bar(bridge(a, k % 2 ? -5 : 3.7, side), bridge(b, k % 2 ? 3.7 : -5, side), 0.72, steel)
      }
    }
  }
  for (const s of [-9.4, 9.4]) bar(bridge(0, -5, s), bridge(29, -5, s), 1.2, steel)

  // The 334 m opening between the two main piers has a shallow, nearly level center chord.
  const peaks = [11.8, 11.8 + 334 / step],
    ends = [8, peaks[1] + 3.8]
  const nodes = []
  function panels(a, b, count, height) {
    for (let i = nodes.length ? 1 : 0; i <= count; i++) {
      const t = i / count
      nodes.push([a + (b - a) * t, height(t)])
    }
  }
  const rise = (t) => 15 + 45 * t ** 1.45
  const inner = (t) => 23 + 37 * t ** 1.8
  const center = (peaks[0] + peaks[1]) / 2
  panels(ends[0], peaks[0], 10, rise)
  panels(peaks[0], center - 1.1, 7, (t) => inner(1 - t))
  panels(center - 1.1, center + 1.1, 7, () => 23)
  panels(center + 1.1, peaks[1], 7, inner)
  panels(peaks[1], ends[1], 10, (t) => rise(1 - t))
  for (const [i, [j, h]] of nodes.entries()) {
    const next = nodes[i + 1],
      tower = peaks.some((p) => Math.abs(p - j) < 0.001)
    for (const s of [-9.4, 9.4]) {
      bar(bridge(j, 3.7, s), bridge(j, h, s), tower ? 2.4 : 1.05, web, 6)
      if (!next) continue
      const [k, y] = next
      bar(bridge(j, h, s), bridge(k, y, s), 1.6, chord, 6)
      const rising = h < y || (h === y && i % 2 === 0)
      bar(bridge(j, rising ? 3.7 : h, s), bridge(k, rising ? y : 3.7, s), 1.25, web, 6)
      if (Math.max(h, y) > 31)
        bar(bridge(j, rising ? h : 3.7, s), bridge(k, rising ? 3.7 : y, s), 0.85, web, 6)
    }
    bar(bridge(j, h, -9.4), bridge(j, h, 9.4), 1.1, steel)
    bar(bridge(j, -5, -9.4), bridge(j, -5, 9.4), 1.05, steel)
    if (next) {
      const s = i % 2 ? -9.4 : 9.4
      bar(bridge(j, h, s), bridge(next[0], next[1], -s), 0.78, steel)
    }
    if (tower) {
      bar(bridge(j, 14, -9.4), bridge(j, h, 9.4), 1.3, web, 6)
      bar(bridge(j, 14, 9.4), bridge(j, h, -9.4), 1.3, web, 6)
      for (const s of [-9.4, 9.4]) part(cone, ...bridge(j, h + 2.8, s), 2.6, 5.6, 2.6, chord, 6)
    }
  }

  const shaft = new T.CylinderGeometry(0.75, 1, 1, 4, 1, false, Math.PI / 4)
  const pier = (j, width, length) => {
    const [x, y, z] = bridge(j)
    const base = Math.min(-45, ground(x, z) - y - 2)
    part(
      shaft,
      ...bridge(j, (base - 8) / 2),
      width * Math.SQRT2,
      -8 - base,
      length * Math.SQRT2,
      stone,
      0,
      bearing,
    )
    part(cube, ...bridge(j, -9), width * 0.9, 2, length * 0.9, 0x9a9085, 0, bearing)
    part(cube, ...bridge(j, -6.8), 22, 2.4, length * 0.83, stone, 0, bearing)
    part(cube, ...bridge(j, base + 4), width * 1.04, 8, length * 1.04, 0x686765, 0, bearing)
  }
  for (const j of peaks) pier(j, 24, 14)
  for (const j of ends) pier(j, 22, 11)
  for (const j of [0, 2, 4, 6, 24.5, 26.7, 28.6]) {
    for (const s of [-8, 8]) {
      const [x, , z] = bridge(j, 0, s)
      bar([x, Math.min(-222, ground(x, z) - 2), z], bridge(j, -5, s), 3.8, stone)
      bar(bridge(j, -24, -s), bridge(j, -6, s), 1.3, steel)
    }
    part(cube, ...bridge(j, -6), 22, 3.3, 5, stone, 0, bearing)
  }
}
// River crossings: simplified OSM centre lines and estimated deck levels in metres ASL.
function crossing(points, width, truss = false) {
  for (let i = 1; i < points.length; i++) {
    const [x, y, z] = points[i - 1],
      [u, v, w] = points[i]
    const n = Math.ceil(Math.hypot(u - x, w - z) / (truss ? 95 : 115))
    const point = (k, h = 0) => [
      x + ((u - x) * k) / n,
      y + ((v - y) * k) / n - deckElevation + h,
      z + ((w - z) * k) / n,
    ]
    for (let j = 0; j < n; j++) {
      const a = point(j),
        b = point(j + 1)
      part(
        cube,
        (a[0] + b[0]) / 2,
        (a[1] + b[1]) / 2,
        (a[2] + b[2]) / 2,
        width,
        5,
        Math.hypot(u - x, w - z) / n + 1,
        0x68676a,
        0,
        Math.atan2(u - x, w - z),
      )
      bar(point(j, 3), point(j + 1, 3), 1.25, 0xffbd75, 3)
      if (x !== 6414 || j !== 1) bar(a, [a[0], -240, a[2]], 7, 0x898380)
      if (truss) {
        bar(point(j, 16), point(j + 1, 16), 2.4, 0x484444)
        for (let k = 0; k < 6; k++)
          bar(point(j + k / 6, k % 2 ? 16 : 3), point(j + (k + 1) / 6, k % 2 ? 3 : 16), 1.8, 0x554b48)
      }
    }
  }
}
crossing(
  [
    [4034, 67, -1327],
    [4268, 59, -1329],
    [4945, 41, -1411],
    [5331, 31, -1457],
  ],
  22,
)
crossing(
  [
    [3425, 24, 683],
    [3850, 37, 383],
    [4302, 25, 63],
  ],
  24,
)
crossing(
  [
    [3700, 26, 2334],
    [4809, 32, 1809],
    [5576, 23, 1420],
  ],
  27,
  true,
)
crossing(
  [
    [4046, 23, 4282],
    [4710, 40, 4306],
    [5800, 55, 4424],
    [6414, 55, 4498],
    [6654, 55, 4531],
    [7491, 20, 4670],
  ],
  57,
)
for (const side of [-1, 1]) {
  const peak = [6414, -76, 4498 + side * 13]
  bar([6414, -236, 4498 + side * 30], peak, 8, 0xbdbcb2)
  for (let j = 1; j <= 14; j++)
    for (const d of [-1, 1]) {
      const offset = d * (32 + 13 * j)
      bar(
        [6414, -76 - 2.5 * j, peak[2]],
        [6414 + offset, -187, 4498 + side * 24 + offset * 0.13],
        1.3,
        0xd6d4cb,
      )
    }
}
// La Grande Roue: rotate the two rims around the axle, keeping the cabins upright.
flush()
const wheel = new T.Group(),
  rimGroup = new T.Group(),
  cabins = new T.Group()
wheel.position.set(3070, -202, 12)
wheel.rotation.y = -Math.atan2(25, 14)
scene.add(wheel)
wheel.add(rimGroup, cabins)
const rimPoint = (a, z, r = 28) => [r * Math.cos(a), r * Math.sin(a), z]
for (const side of [-1, 1]) {
  for (let j = 0; j < 42; j++) {
    const a = (j * tau) / 42,
      b = ((j + 1) * tau) / 42,
      z = side * 1.7
    bar(rimPoint(a, z), rimPoint(b, z), 0.48, 0xffefd7, 3)
    bar(rimPoint(a, z, 26.7), rimPoint(b, z, 26.7), 0.27, 0xffeedd, 3)
    bar(rimPoint(a, z), rimPoint(b, z, 26.7), 0.19, 0xffecd2)
    if (j % 3 === 0) bar([0, 0, z], rimPoint(a, z), 0.28, 0xf7ebde, 4)
    if (side === 1) bar(rimPoint(a, z), rimPoint(a, -z), 0.2, 0xffeedd)
  }
}
flush(rimGroup)
for (let i = 0; i < 42; i++) {
  const a = (i * tau) / 42
  part(cube, ...rimPoint(a, 0), 2.4, 2.2, 3.2, 0xffd597, 3)
}
flush(cabins)
for (const s of [-1, 1]) {
  for (const d of [-1, 1]) bar([0, 0, s * 2.5], [d * 12, -32, s * 6], 1.1, 0xffeee0, 4)
  bar([-12, -32, s * 6], [12, -32, s * 6], 1.7, 0xffe6cb, 3)
}
part(cube, 0, -32.5, 0, 30, 1.8, 15, 0x55444a)
part(ball, 0, 0, 0, 3, 3, 7, 0xffb76a, 3)
flush(wheel)
function turnWheel(t) {
  const spin = (t * tau) / 300
  rimGroup.rotation.z = spin
  const mesh = cabins.children[0]
  for (let i = 0; i < mesh.count; i++) {
    const a = (i * tau) / 42 + spin
    matrix.makeScale(2.4, 2.2, 3.2).setPosition(28 * Math.cos(a), 28 * Math.sin(a) - 0.8, 0)
    mesh.setMatrixAt(i, matrix)
  }
  mesh.instanceMatrix.needsUpdate = true
}
part(new T.SphereGeometry(0.5, 28, 16), 2834, -187, -5453, 234, 77, 270, 0xe7e2dc, 4)
for (let j = 0; j < 34; j++) {
  const a = (j * tau) / 34
  bar(
    [2834 + 120 * Math.cos(a), -210, -5453 + 145 * Math.sin(a)],
    [2834 + 92 * Math.cos(a), -157, -5453 + 108 * Math.sin(a)],
    6,
    0xd4d7d6,
    4,
  )
}
bar([2820, -210, -5627], [2820, -46, -5540], 36, 0xe1ddd5, 4)
for (let i = -4; i <= 4; i++) bar([2820, -52, -5540], [2834 + i * 20, -153, -5460], 2, 0xffeddd, 3)
// Peaks located in the HRDEM surface. Dimensions of the small architectural details are approximate.
function neighbourhoods() {
  const cap = new T.SphereGeometry(0.5, 24, 12, 0, tau, 0, pi / 2)
  const drum = new T.CylinderGeometry(0.5, 0.5, 1, 20)
  const stone = 0xc9b7a1,
    copper = 0x669589,
    slate = 0x40454e,
    brick = 0x865440
  function lantern(x, z, base, d, h, finish) {
    part(drum, x, base + h * 0.5, z, d, h, d, stone, 4)
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12
      part(
        cube,
        x + Math.sin(a) * d * 0.505,
        base + h * 0.52,
        z + Math.cos(a) * d * 0.505,
        d * 0.136,
        h * 0.71,
        0.36,
        slate,
        0,
        a,
      )
    }
    part(drum, x, base + h, z, d * 1.13, 0.6, d * 1.13, slate)
    part(cap, x, base + h, z, d * 1.11, d * 1.18, d * 1.11, finish, 4)
  }
  function finial(x, z, y) {
    part(cube, x, y + 1.5, z, 0.24, 3, 0.24, stone)
    part(cube, x, y + 2, z, 1.8, 0.26, 0.26, stone)
  }
  const y = ground(-989, -1757)
  // Saint-Michel-Archange and its freestanding-looking bell tower.
  part(drum, -989, y + 24, -1757, 25, 6, 25, brick)
  part(drum, -989, y + 27, -1757, 26, 1, 26, stone)
  part(cap, -989, y + 27, -1757, 25, 18, 25, slate, 4)
  for (let i = 0; i < 24; i++) {
    const a = (i * tau) / 24
    part(cube, -989 + Math.sin(a) * 12.15, y + 29, -1757 + Math.cos(a) * 12.15, 1.1, 2.1, 0.56, stone, 0, a)
  }
  finial(-989, -1757, y + 36)
  part(drum, -1003, y + 18, -1777, 6.6, 36, 6.6, brick)
  for (const h of [25, 27, 35]) part(drum, -1003, y + h, -1777, 7.5, 1, 7.5, stone)
  lantern(-1003, -1777, y + 35, 7, 8, copper)
  finial(-1003, -1777, y + 47)
  const naveY = ground(659, -1379) + 26
  for (const sign of [-1, 1])
    part(
      cube,
      659 + sign * 2.66,
      naveY + 1.15,
      -1379 - sign * 4.25,
      54,
      0.42,
      10.9,
      slate,
      new T.Quaternion().setFromEuler(new T.Euler(sign * 0.25, -0.56, 0, 'YXZ')),
    )
  for (let j = -4; j <= 4; j++) {
    const x = 659 + j * 4.95 - 5.52,
      z = -1379 + j * 3.1 + 8.8
    part(cube, x, naveY - 3.6, z, 1.8, 5, 0.45, slate, 0, -0.56)
  }
  // Saint-Jean-Baptiste, Saint-Enfant-Jésus and the parish towers on both sides of the ridge.
  for (const [x, z, h, w] of [
    [691, -1375, 38, 8],
    [675, -1353, 38, 8],
    [-277, -1603, 31, 7],
    [-863, -889, 46, 7],
    [-37, -2111, 33, 7],
    [539, -2659, 38, 6],
    [527, -2643, 37, 6],
    [-1957, -1281, 44, 7],
    [-2093, -305, 41, 7],
    [2717, -1067, 55, 6],
    [2831, -1291, 50, 6],
    [2375, -2555, 41, 6],
    [-227, -3661, 38, 6],
    [-1011, -3361, 37, 6],
  ]) {
    const floor = ground(x, z)
    part(cube, x, floor + (h - 10) / 2, z, w, h - 10, w, stone, 0, -0.56)
    part(cube, x, floor + h - 10, z, w + 1, 0.9, w + 1, slate, 0, -0.56)
    for (const level of [h - 12, h - 20])
      part(cube, x, floor + level, z, w + 0.75, 0.65, w + 0.75, 0x9e9184, 0, -0.56)
    for (let i = 0; i < 4; i++) {
      const a = (i * pi) / 2 - 0.56
      for (const sign of [-1, 1]) {
        const dx = Math.sin(a) * (w / 2 + 0.08) + sign * w * 0.154 * Math.cos(a)
        const dz = Math.cos(a) * (w / 2 + 0.08) - sign * w * 0.154 * Math.sin(a)
        part(cube, x + dx, floor + h - 16, z + dz, 1.3, 5.4, 0.24, 0x373435, 0, a)
      }
    }
    lantern(x, z, floor + h - 10, w * 0.9, 6, copper)
    finial(x, z, floor + h)
  }
  for (const [x, z] of [
    [2441, 483],
    [2461, 453],
  ]) {
    const y = ground(x, z)
    part(cube, x, y + 29, z, 11, 58, 11, 0x998e86, 0, -0.57)
    for (const h of [34, 46, 57]) part(cube, x, y + h, z, 12, 1, 12, stone, 0, -0.57)
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        part(cube, x + i * 4.2 - j * 2.7, y + 57, z + i * 2.7 + j * 4.2, 2, 13, 2, stone, 0, -0.57)
      }
  }
  const u = ground(-2111, 679)
  part(cube, -2111, u + 47, 679, 14, 52, 15, 0xd4b992, 4, -0.32)
  for (let i = -2; i <= 2; i++)
    part(cube, -2104 + i * 0.74, u + 55, 681 - i * 2.3, 0.48, 31, 1, slate, 0, -0.32)
  part(cube, -2111, u + 74, 679, 15, 2, 16, stone, 0, -0.32)
  part(drum, -2111, u + 77, 679, 12, 5, 12, slate)
  part(cap, -2111, u + 79, 679, 12, 8, 12, copper)
  // The chalet's long roof runs parallel to the lookout terrace.
  const hall = ground(30, 546)
  const roofSection = new T.Shape()
  roofSection.moveTo(-15, 0)
  roofSection.lineTo(-5, 7)
  roofSection.lineTo(5, 7)
  roofSection.lineTo(15, 0)
  const roofShape = new T.ExtrudeGeometry(roofSection, { depth: 56, bevelEnabled: false }).translate(
    0,
    0,
    -28,
  )
  part(roofShape, 31, hall + 9, 548, 1, 1, 1, slate, 0, -0.93)
  for (const sign of [-1, 1]) part(cube, 31 + sign * 14, hall + 14, 548 - sign * 10, 3, 9, 3, stone, 0, -0.93)
  const market = ground(2845, -13)
  lantern(2845, -13, market + 20, 15, 10, 0xdedbd6)
  finial(2845, -13, market + 19 + 20)
  // Habitat 67: three stepped clusters. Relative floor counts follow the
  // LiDAR cross-sections, not a survey of each individual apartment.
  for (const [x, z] of [
    [3455, 888],
    [3448, 979],
    [3439, 1082],
  ]) {
    const y = ground(x, z)
    for (let level = 0; level < 12; level++) {
      const spread = 5 - Math.floor(level / 3)
      for (let i = -spread; i <= spread; i++) {
        const dx = 6 * Math.abs(i) + ((i + level) % 3) * 2
        const px = x + dx,
          pz = z + 9 * i
        part(cube, px, y + 1.7 + 3.35 * level, pz, 14, 3.25, 9, 0xd9cbb7, 0, -0.16)
        part(cube, px - 7, y + 1.85 + 3.35 * level, pz - 1.1, 0.18, 1.9, 6, slate, 0, -0.16)
      }
    }
  }
  // Buckminster Fuller's Expo 67 sphere, open lattice rather than an opaque extrusion.
  const sphere = new T.IcosahedronGeometry(38, 10)
  const cage = new T.LineSegments(
    new T.WireframeGeometry(sphere),
    new T.LineBasicMaterial({ color: 0xaab2ba, transparent: true, opacity: 0.55 }),
  )
  cage.position.set(4411, ground(4411, -586) + 23, -586)
  scene.add(cage)
  part(cube, 4411, cage.position.y - 9, -586, 33, 23, 19, 0x72899c, 4, -0.62)
}
neighbourhoods()
const domeBase = ground(-2237, 1883)
{
  // Local +Z follows the basilica axis downhill toward the entrance.
  const bearing = -2.17,
    c = Math.cos(bearing),
    s = Math.sin(bearing)
  const world = (x, y, z) => [-2237 + c * x + s * z, domeBase + y, 1883 - s * x + c * z]
  const set = (shape, x, y, z, w, h, d, color, angle = 0, kind = 0) =>
    part(shape, ...world(x, y, z), w, h, d, color, kind, bearing + angle)
  const stone = 0xc4beb0,
    ashlar = 0xb8b0a1,
    trim = 0xded3bd,
    reveal = 0x968a78,
    glass = 0x3e494b,
    roof = 0x6e625d,
    copper = 0x5b8272
  const box = (x, y, z, w, h, d, color = stone, angle = 0) => set(cube, x, y, z, w, h, d, color, angle)
  const octagon = new T.CylinderGeometry(0.5, 0.5, 1, 8, 1, false, pi / 8)
  const column = new T.CylinderGeometry(0.44, 0.5, 1, 12)
  const triangle = new T.Shape().moveTo(-0.5, 0).lineTo(0.5, 0).lineTo(0, 1).closePath()
  const gable = new T.ExtrudeGeometry(triangle, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5)
  const opening = new T.Shape()
    .moveTo(-0.5, 0)
    .lineTo(0.5, 0)
    .lineTo(0.5, 0.66)
    .absellipse(0, 0.66, 0.5, 0.34, 0, pi)
    .closePath()
  const arch = new T.ShapeGeometry(opening, 8)
  const lunette = new T.ShapeGeometry(new T.Shape().absellipse(0, 0, 0.5, 1, 0, pi).closePath(), 12)
  function window(x, y, z, w, h, angle, shape = arch, bars = 1) {
    const dx = Math.sin(angle),
      dz = Math.cos(angle)
    set(shape, x, y - 0.4, z, w + 0.9, h + 0.9, 1, trim, angle)
    set(shape, x + dx * 0.09, y, z + dz * 0.09, w, h, 1, glass, angle)
    box(x + dx * 0.14, y - 0.16, z + dz * 0.14, w + 1.2, 0.35, 0.7, trim, angle)
    for (let i = 1; i <= bars; i++) {
      const offset = w * (i / (bars + 1) - 0.5)
      box(
        x + dx * 0.16 + dz * offset,
        y + h * 0.41,
        z + dz * 0.16 - dx * offset,
        0.19,
        h * 0.82,
        0.18,
        ashlar,
        angle,
      )
    }
  }
  function masonry(x, z, w, d, bottom, top) {
    box(x, (top + bottom) / 2, z, w, top - bottom, d)
    for (let y = bottom + 2.1; y < top - 1; y += 2.1) box(x, y, z, w + 0.05, 0.11, d + 0.05, ashlar)
    for (const [dy, lip, h, color] of [
      [-1.25, 0.5, 0.65, reveal],
      [-0.48, 2.1, 0.9, trim],
      [0.2, 1.4, 0.44, ashlar],
    ])
      box(x, top + dy, z, w + lip, h, d + lip, color)
  }
  function pitched(x, y, z, w, rise, length, angle) {
    set(gable, x, y, z, w, rise, length, stone, angle)
    // Roof planes and a ridge cap over the stone gable.
    const half = w / 2 + 0.55,
      pitch = Math.atan2(rise, half)
    for (const side of [-1, 1]) {
      const offset = (side * half) / 2
      const rotation = new T.Quaternion()
        .setFromAxisAngle(new T.Vector3(0, 1, 0), bearing + angle)
        .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), -side * pitch))
      const slope = Math.hypot(half, rise)
      const px = x + offset * Math.cos(angle),
        pz = z - offset * Math.sin(angle)
      part(cube, ...world(px, y + rise / 2, pz), slope + 0.35, 0.52, length + 1.5, roof, 0, rotation)
      for (let seam = 2 - length / 2; seam < length / 2; seam += 2.6)
        part(
          cube,
          ...world(px + seam * Math.sin(angle), y + rise / 2 + 0.29, pz + seam * Math.cos(angle)),
          slope,
          0.24,
          0.17,
          0x887970,
          0,
          rotation,
        )
    }
    box(x, y + rise, z, 0.7, 0.65, length + 1.5, roof, angle)
  }

  // Crypt and terrace, nave and side aisles, and the projecting transepts.
  masonry(0, 28, 63, 58, -7, 10)
  masonry(0, 13, 47, 61, 8, 29)
  masonry(0, 14, 33, 57, 27, 43)
  pitched(0, 43, 14, 34, 7, 59, 0)
  masonry(0, 0, 62, 30, 5, 38)
  pitched(0, 38, 0, 30.5, 7.5, 62, pi / 2)
  masonry(0, -22, 36, 26, 1, 34)
  pitched(0, 34, -23, 37, 7, 28, 0)
  for (const side of [-1, 1]) {
    const angle = (side * pi) / 2
    for (const z of [19, 28, 37]) {
      window(side * 23.6, 17, z, 2.2, 7.3, angle)
      window(side * 16.6, 32, z, 2.1, 7.4, angle)
      box(side * 23.7, 19.1, z + 4.3, 1.7, 18, 1.2, ashlar)
    }
    for (const z of [-13.4, 13.4]) {
      box(side * 31, 22, z, 2.5, 31, 2.6, ashlar)
      box(side * 31, 37.2, z, 3.2, 0.8, 3.35, trim)
    }
    for (let z = -12; z <= 12; z += 1.6) box(side * 31.1, 37.3, z, 0.9, 0.56, 0.58, trim)
    window(side * 31.15, 25.5, 0, 14, 9.2, angle, lunette, 3)
    box(side * 31.2, 24.4, 0, 1.2, 0.85, 23.4, trim)
    box(side * 31.16, 19.5, 0, 0.72, 0.58, 25.6, ashlar)
    for (const z of [-8, 0, 8]) window(side * 31.1, 10.5, z, 2.7, 6, angle)
    for (const z of [-28, -20]) window(side * 18.1, 17, z, 2.3, 9.5, angle)
  }
  window(0, 23.4, -35.12, 13.8, 8.6, pi, lunette, 3)
  for (const x of [-13, -6.5, 0, 6.5, 13]) window(x, 11, -35.1, 2.4, 6.8, pi)

  // Renaissance entrance: triangular pediment, lunette and four-column porch.
  masonry(0, 43, 31, 6, 9, 47.4)
  pitched(0, 47.4, 43, 32, 6.7, 7.2, 0)
  window(0, 32.2, 46.14, 16.4, 10.4, 0, lunette, 3)
  box(0, 30.65, 47.2, 23, 1.3, 3.6, trim)
  box(0, 29.54, 47.1, 21.7, 0.9, 3, ashlar)
  for (const x of [-8.8, -3, 3, 8.8]) {
    set(column, x, 20.9, 48.5, 1.65, 15.8, 1.65, trim)
    box(x, 28.2, 48.5, 2.2, 0.75, 2.2, trim)
    box(x, 13.2, 48.5, 2.3, 0.68, 2.3, ashlar)
  }
  for (const x of [-6, 0, 6]) window(x, 13.3, 46.15, 3.2, 6.7, 0)
  for (const x of [-18.7, 18.7]) {
    set(octagon, x, 34, 36, 8.9, 21, 8.9, stone)
    set(octagon, x, 44.55, 36, 9.7, 1.1, 9.7, trim)
    set(cone, x, 49.35, 36, 9.6, 9, 9.6, 0x856759, pi / 8)
    for (const side of [-1, 1]) window(x + side * 4.17, 36.5, 36, 1.55, 4.6, (side * pi) / 2)
    window(x, 36.5, 40.17, 1.55, 4.6, 0)
  }
  for (const x of [-21, -10.5, 0, 10.5, 21]) window(x, -5, 57.1, 4.4, 12.5, 0)
  for (let i = 0; i < 9; i++) box(0, 10.15 + i * 0.32, 54 - i * 0.55, 24, 0.58, 1.15, trim)

  // Octagonal limestone drum: three arched lights per face, between corner piers.
  set(octagon, 0, 49.7, 0, 45, 25, 45, stone)
  for (const [y, d, h, color] of [
    [44.4, 45.8, 0.8, reveal],
    [45.2, 47, 1, trim],
    [59.4, 46.4, 0.7, ashlar],
    [61, 47.5, 1.3, trim],
    [62.4, 46, 1.25, stone],
  ])
    set(octagon, 0, y, 0, d, h, d, color)
  for (let i = 0; i < 8; i++) {
    const a = (i * pi) / 4,
      dx = Math.sin(a),
      dz = Math.cos(a)
    for (const u of [-5.15, 0, 5.15]) window(dx * 20.85 + dz * u, 46.1, dz * 20.85 - dx * u, 2.7, 11.7, a)
    for (let j = -4; j <= 4; j++) {
      const u = j * 1.72
      box(dx * 21.55 + dz * u, 61.7, dz * 21.55 - dx * u, 0.64, 1.7, 0.85, trim, a)
    }
    const corner = a + pi / 8
    box(22.15 * Math.sin(corner), 53.8, 22.15 * Math.cos(corner), 1.55, 18.5, 1.7, trim, corner)
  }

  // Curve eight broad copper panels from the octagonal springline to the lantern.
  const shell = new T.SphereGeometry(1, 64, 20, 0, tau, 0, pi / 2)
  const vertices = shell.attributes.position
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      y = vertices.getY(i),
      z = vertices.getZ(i)
    const a = Math.atan2(x, z),
      face = a - (Math.round(a / (pi / 4)) * pi) / 4
    const oct = 1 - (1 - Math.cos(pi / 8) / Math.cos(face)) * (1 - y)
    vertices.setXYZ(i, x * oct, y, z * oct)
  }
  shell.computeVertexNormals()
  set(shell, 0, 62.6, 0, 22.3, 29.4, 22.3, copper, 0, 4)
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * pi) / 4
    const rib = (j) => {
      const t = (j * pi) / 32,
        r = 22.48 * Math.cos(t)
      return world(r * Math.sin(a), 62.6 + 29.4 * Math.sin(t), r * Math.cos(a))
    }
    for (let j = 0; j < 15; j++) bar(rib(j), rib(j + 1), 0.48, 0x45695d)
  }
  set(octagon, 0, 91.8, 0, 7.3, 1.3, 7.3, 0x496455)
  set(octagon, 0, 93.8, 0, 6.1, 3.2, 6.1, glass)
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * pi) / 4
    box(2.92 * Math.sin(a), 93.8, 2.92 * Math.cos(a), 0.5, 3.2, 0.54, trim, a)
  }
  set(cone, 0, 96.5, 0, 7.6, 4.6, 7.6, 0x546a58, pi / 8)
  bar(world(-1.65, 101.2, 0), world(1.65, 101.2, 0), 0.55, 0xffd884, 3)
  bar([-2237, domeBase + 97, 1883], [-2237, domeBase + 103, 1883], 0.65, 0xffd884, 3)
}
site(
  'Place Ville Marie',
  1506,
  pvm + 4,
  806,
  'Look for the cruciform tower. Its rotating beacon sweeps four beams over the city at night.',
  'Repérez la tour cruciforme. La nuit, son phare balaie la ville de quatre faisceaux.',
)
site(
  'Tour de la Bourse',
  2040,
  -21,
  908,
  'Four corner columns frame the dark glass tower above Square Victoria. The Montréal Exchange moved here in 1965.',
  'Quatre piliers encadrent la tour de verre sombre qui domine le square Victoria. La Bourse de Montréal s’y est installée en 1965.',
  110,
)
site(
  '1250 René-Lévesque',
  1394,
  23,
  1304,
  'The antenna marks the west end of the downtown skyline. The tower has a curved glass face on one side and a flat granite wall on the other.',
  'L’antenne marque l’ouest du centre-ville. La façade vitrée en courbe contraste avec le mur plat de granit.',
)
site(
  'Le 1000 de la Gauchetière',
  1687,
  roof + 43,
  1179,
  'A skating rink fills the atrium of this postmodern skyscraper, even in July.',
  'Même en juillet, on peut patiner dans l’atrium de ce gratte-ciel postmoderne.',
)
site(
  'Pont Jacques-Cartier',
  3390,
  -106,
  -1575,
  'On summer fireworks nights, the bridge closes to cars and becomes a grandstand over the Saint Lawrence.',
  'Les soirs de feux d’artifice, le pont ferme aux voitures et devient une tribune au-dessus du fleuve.',
)
site(
  'La Grande Roue',
  3070,
  -172,
  12,
  'The white wheel marks the Old Port. Its cabins turn above the water of the Bonsecours Basin.',
  'La roue blanche du Vieux-Port surplombe le bassin Bonsecours.',
)
site(
  'Stade olympique',
  2820,
  -46,
  -5540,
  'The leaning tower of the Big O rises at a 45° angle. Montréal hosted the summer games here in 1976.',
  'La tour du Stade s’incline à 45°. Montréal a accueilli les Jeux d’été ici en 1976.',
)
site(
  'Oratoire Saint-Joseph',
  -2237,
  domeBase + 95,
  1883,
  'The copper dome looks out over Côte-des-Neiges. Pilgrims climb 283 steps from street level.',
  'Le dôme de cuivre domine le versant de Côte-des-Neiges. De la rue, les pèlerins gravissent 283 marches.',
  176,
)
site(
  'Mile End',
  -989,
  ground(-989, -1757) + 34,
  -1757,
  'The dome and slender bell tower mark Saint-Michel-Archange on Saint-Viateur. The long brick blocks beyond it once housed garment factories.',
  'Le dôme et le clocher élancé de Saint-Michel-Archange marquent la rue Saint-Viateur. Les longs immeubles de brique abritaient des ateliers de confection.',
)
site(
  'Le Plateau',
  670,
  ground(670, -1376) + 29,
  -1376,
  'The twin towers of Saint-Jean-Baptiste rise above rue Rachel. Behind them, rows of narrow homes stretch toward avenue du Mont-Royal.',
  'Les deux clochers de Saint-Jean-Baptiste dominent la rue Rachel. Derrière eux, les rangées de maisons étroites s’étendent jusqu’à l’avenue du Mont-Royal.',
)
// The extra height is a virtual aerial camera, never the deck elevation.
for (const [name, x, z, h, lift, en, fr] of [
  [
    'Parc Jeanne-Mance',
    459,
    -581,
    3,
    65,
    'The playing fields stretch along avenue du Parc. Across the street, the Tam-Tams gather by the Cartier monument.',
    'Les terrains de sport longent l’avenue du Parc. En face, les Tam-Tams se réunissent au pied du monument à Cartier.',
  ],
  [
    'Parc du Portugal',
    336,
    -1163,
    8,
    20,
    'This little square on Saint-Laurent is a landmark of Montréal’s Portuguese community.',
    'Ce petit square du boulevard Saint-Laurent est un lieu de rencontre de la communauté portugaise.',
  ],
  [
    'Avenue du Parc',
    -1072,
    -1427,
    18,
    28,
    'The former Church of the Ascension now houses the Mordecai-Richler Library.',
    'L’ancienne église de l’Ascension abrite aujourd’hui la bibliothèque Mordecai-Richler.',
  ],
  [
    'La Petite-Patrie',
    -1284,
    -2942,
    14,
    60,
    'Low brick homes and tree-lined back lanes fill the blocks around rue Beaubien.',
    'Des maisons basses en brique et des ruelles bordées d’arbres entourent la rue Beaubien.',
  ],
  [
    'Notre-Dame-de-Grâce',
    -2061,
    4016,
    10,
    220,
    'The park at Girouard and Sherbrooke sits west of the Décarie Expressway.',
    'Le parc au coin de Girouard et de Sherbrooke se trouve à l’ouest de l’autoroute Décarie.',
  ],
  [
    'Bois Summit',
    -1324,
    1724,
    15,
    95,
    'The wooded Westmount summit is one of Mount Royal’s three peaks.',
    'Le sommet boisé de Westmount est l’une des trois collines du mont Royal.',
  ],
  [
    'Saint-Henri',
    120,
    3201,
    12,
    220,
    'The neighbourhood spreads out between the railway and the Lachine Canal.',
    'Le quartier s’étend entre la voie ferrée et le canal de Lachine.',
  ],
  [
    'Griffintown',
    1946,
    2133,
    22,
    440,
    'New residential blocks line the former industrial basins on the north bank of the canal.',
    'Des immeubles résidentiels bordent les anciens bassins industriels sur la rive nord du canal.',
  ],
  [
    'Centre Bell',
    1458,
    1426,
    38,
    620,
    'The Canadiens moved from the Forum to this arena beside Windsor Station in 1996.',
    'Les Canadiens ont quitté le Forum en 1996 pour cet aréna voisin de la gare Windsor.',
  ],
  [
    'Quartier chinois',
    2202,
    43,
    12,
    575,
    'The northern gate stands on boulevard Saint-Laurent near René-Lévesque.',
    'La porte nord se dresse sur le boulevard Saint-Laurent, près du boulevard René-Lévesque.',
  ],
  [
    'Marché Bonsecours',
    2846,
    -18,
    38,
    220,
    'A silver dome crowns the long market hall facing the Old Port.',
    'Un dôme argenté surmonte les longues halles du marché face au Vieux-Port.',
  ],
  [
    'Cité du Havre',
    3458,
    997,
    30,
    340,
    'The stacked apartments of Habitat 67 face the Old Port across the water.',
    'Les appartements superposés d’Habitat 67 font face au Vieux-Port, de l’autre côté de l’eau.',
  ],

  [
    'Parc La Fontaine',
    1462,
    -1934,
    12,
    121,
    'The long ponds follow a hollow in the park between the north and south ends of the Plateau.',
    'Les étangs suivent un creux du terrain au cœur du Plateau.',
  ],
  [
    'Rosemont',
    1921,
    -4563,
    15,
    0,
    'The brick workshops at Angus once served Canadian Pacific trains. Homes and offices now share the site.',
    'Aux ateliers Angus, on entretenait les trains du Canadien Pacifique. Logements et bureaux se partagent aujourd’hui le site.',
  ],
  [
    'Parc Laurier',
    -61,
    -2591,
    13,
    0,
    'This long patch of green sits between the Plateau’s narrow residential blocks and the railway.',
    'Cette bande de verdure sépare les îlots résidentiels du Plateau de la voie ferrée.',
  ],
  [
    'Petite Italie',
    -1828,
    -2895,
    25,
    0,
    'Notre-Dame-de-la-Défense stands on rue Dante, a few blocks from the Jean-Talon Market.',
    'Notre-Dame-de-la-Défense se dresse rue Dante, à quelques rues du marché Jean-Talon.',
  ],
  [
    'Parc Jarry',
    -3205,
    -2906,
    12,
    35,
    'The Montréal Expos played their first home games here, before moving to the Olympic Stadium.',
    'Les Expos de Montréal ont joué leurs premiers matchs à domicile ici avant de déménager au Stade olympique.',
  ],
  [
    'Outremont',
    -863,
    -889,
    40,
    235,
    'The bell tower of Saint-Viateur rises above the trees on the north side of the mountain.',
    'Le clocher de Saint-Viateur dépasse la cime des arbres sur le versant nord de la montagne.',
  ],
  [
    'Ville de Mont-Royal',
    -4377,
    -867,
    15,
    85,
    'The railway runs through the middle of the garden city. The streets radiate out from the station.',
    'Le chemin de fer traverse le centre de la cité-jardin. Les rues rayonnent autour de la gare.',
  ],
  [
    'Côte-des-Neiges',
    -2111,
    679,
    74,
    170,
    'The Art Deco tower of the Roger-Gaudry building marks the Université de Montréal campus.',
    'La tour Art déco du pavillon Roger-Gaudry marque le campus de l’Université de Montréal.',
  ],
  [
    'Cimetière Mont-Royal',
    -969,
    -127,
    10,
    90,
    'Winding paths cut across the wooded slopes of this garden cemetery, which opened in 1852.',
    'Des sentiers sinueux parcourent les pentes boisées de ce cimetière-jardin ouvert en 1852.',
  ],
  [
    'Lac aux Castors',
    -735,
    1130,
    1,
    193,
    'The small lake lies in a clearing between the mountain’s summits. Its pavilion stands on the west shore.',
    'Le lac occupe une clairière entre les sommets de la montagne. Son pavillon se trouve sur la rive ouest.',
  ],
  [
    'Westmount',
    -742,
    3157,
    14,
    205,
    'Westmount Park sits below the hillside homes. Sherbrooke Street runs along its upper edge.',
    'Au pied des maisons à flanc de colline, la rue Sherbrooke longe le haut du parc Westmount.',
  ],
  [
    'Chalet du Mont-Royal',
    26,
    546,
    12,
    69,
    'The Kondiaronk lookout in front of the chalet is the public viewpoint over downtown.',
    'Devant le chalet, le belvédère Kondiaronk offre au public une vue sur le centre-ville.',
  ],
  [
    'Shaughnessy Village',
    314,
    2178,
    35,
    82,
    'Apartment towers rise around Atwater station, where Sainte-Catherine meets the edge of Westmount.',
    'Les tours d’habitation entourent la station Atwater, là où la rue Sainte-Catherine rejoint Westmount.',
  ],
  [
    'Canal de Lachine',
    1145,
    3325,
    9,
    355,
    'The canal runs between Griffintown and the Atwater Market here. A cycle path follows the old industrial corridor.',
    'Le canal relie ici Griffintown au marché Atwater. Une piste cyclable suit cet ancien corridor industriel.',
  ],
  [
    'McGill',
    707,
    675,
    22,
    36,
    'The campus climbs from Sherbrooke Street to the wooded slopes of Mount Royal.',
    'Le campus s’étend de la rue Sherbrooke jusqu’aux pentes boisées du mont Royal.',
  ],
  [
    'Stade Percival-Molson',
    544,
    -151,
    4,
    52,
    'The Alouettes play on the mountainside just above avenue des Pins.',
    'Les Alouettes jouent à flanc de montagne, juste au-dessus de l’avenue des Pins.',
  ],
  [
    'Square Saint-Louis',
    1399,
    -897,
    12,
    0,
    'Colourful Victorian houses surround the square just west of Saint-Denis.',
    'Des maisons victoriennes colorées bordent le square à l’ouest de la rue Saint-Denis.',
  ],
  [
    'Le Village',
    2717,
    -1067,
    48,
    158,
    'The spire of Saint-Pierre-Apôtre marks the eastern end of rue de la Gauchetière.',
    'La flèche de Saint-Pierre-Apôtre domine l’extrémité est de la rue de la Gauchetière.',
  ],
  [
    'Vieux-Montréal',
    2451,
    468,
    55,
    530,
    'The twin towers of Notre-Dame face Place d’Armes. The Old Port lies behind the basilica.',
    'Les deux tours de Notre-Dame font face à la place d’Armes. Le Vieux-Port se trouve derrière la basilique.',
  ],
  [
    'Île Sainte-Hélène',
    4411,
    -586,
    45,
    115,
    'The Biosphère’s steel lattice was the United States pavilion at Expo 67.',
    'Le treillis d’acier de la Biosphère formait le pavillon des États-Unis à Expo 67.',
  ],
  [
    'Mile End · Est',
    -277,
    -1603,
    27,
    0,
    'Saint-Enfant-Jésus stands by Lahaie Park, where Saint-Laurent meets Saint-Joseph.',
    'L’église Saint-Enfant-Jésus borde le parc Lahaie, au croisement des boulevards Saint-Laurent et Saint-Joseph.',
  ],
])
  site(name, x, ground(x, z) + h, z, en, fr, lift)

// Multi-scale leaf clusters cut out the silhouette of each tree crown.
const foliage = shader(
  `
 attribute vec3 treeColor;
 varying vec2 v;
 varying vec3 c,p;
 void main(){
  v=uv;c=treeColor;
  vec3 origin=instanceMatrix[3].xyz;
  vec3 right=normalize(vec3(-origin.z,0.,origin.x));
  p=origin+(position.x*right+position.y*vec3(0.,1.,0.))*instanceMatrix[0].x;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
  `
 varying vec2 v;
 varying vec3 c,p;
 float leaf(vec2 xy){return texture2D(noiseMap,xy/256.).r;}
 void main(){
  vec2 u=v-.5;
  vec2 xy=v*10.+c.xy*1000.;
  float a=leaf(xy)*.45+leaf(xy*2.6)*.27+leaf(xy*6.3)*.17+leaf(xy*15.)*.11;
  float edge=.38+.5*(a-.5)-length(u*vec2(1.09,.95));
  if(edge<0.)discard;
  float sunlight=smoothstep(.38,.91,a+u.y*.54-u.x*.39);
  float canopy=.54+.39*leaf(p.xz*.028);
  canopy*=.63+.43*smoothstep(-.22,.16,u.y+.5*a-.21);
  canopy*=.84+.33*leaf(xy*28.);
  vec3 day=c*(.28+.59*a+sunlight*.63)*canopy+sunlight*vec3(.124,.057,.018);
  day+=vec3(.025,.035,.061);
  vec3 dark=day*vec3(.11,.16,.28);
  gl_FragColor=vec4(mix(mix(day,dark,n),mix(vec3(.96,.68,.55),vec3(.17,.16,.26),n),1.-exp(-length(p.xz)*.000151)),1.);
 }`,
)
foliage.side = T.DoubleSide
function trees(patch) {
  const count = patch.length
  const geo = new T.PlaneGeometry(1, 1)
  const crowns = new T.InstancedMesh(geo, foliage, count)
  const shades = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3)
  for (let i = 0; i < count; i++) {
    const j = patch[i],
      x = streetTrees[j],
      z = streetTrees[j + 1]
    const y = ground(x, z)
    const h = streetTrees[j + 2]
    const size = h * (0.75 + rand() * 0.35)
    const color = new T.Color(
      pick([0x51512c, 0x313b24, 0x444928, 0x222f24, 0x806337, 0x7a452b, 0x443921, 0x50592b, 0x2e412c]),
    ).convertLinearToSRGB()
    shades.setXYZ(i, color.r + rand() * 0.04, color.g + rand() * 0.06, color.b)
    matrix.makeScale(size, size, size).setPosition(x, y + h - size * 0.376, z)
    crowns.setMatrixAt(i, matrix)
    if (Math.hypot(x, z) < 1400) part(cube, x, y + h * 0.28, z, 0.32, h * 0.56, 0.32, 0x382b28)
  }
  geo.setAttribute('treeColor', shades)
  scene.add(crowns)
}
for (const patch of patches(streetTrees, 3, 650)) trees(patch)
flush()
// Place Ville Marie's four moving beams and summer fireworks over the bridge.
const beams = new T.Group()
beams.position.set(1506, pvm + 4, 806)
scene.add(beams)
const beamMaterial = shader(
  `
 varying vec3 eyePos,beamNormal;
 varying float falloff;
 void main(){
   vec4 eye=modelViewMatrix*vec4(position,1.);
   eyePos=eye.xyz;
   beamNormal=normalMatrix*normal;
   falloff=1.-uv.y;
   gl_Position=projectionMatrix*eye;
 }
`,
  `
 varying vec3 eyePos,beamNormal;
 varying float falloff;
 void main(){
   float chord=abs(dot(normalize(eyePos),normalize(beamNormal)));
   float opacity=smoothstep(.38,.94,n)*pow(falloff,1.75)*.23*smoothstep(.035,.89,chord);
   gl_FragColor=vec4(.72,.83,1.,opacity);
 }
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
// Summer nights over Île Sainte-Hélène. Each spark carries its own trail
// samples; the GPU expands them with drag and gravity in a single draw.
function summerLights() {
  const g = new T.BufferGeometry(),
    centres = [],
    directions = [],
    trails = []
  for (let i = 0; i < 6; i++) {
    const offset = [-171, 132, -44, 238, -221, 41][i]
    for (let j = 0; j < 126; j++) {
      const a = rand() * tau,
        z = rand() * 2 - 1,
        r = Math.sqrt(1 - z * z)
      const size = (58 + 9 * i) * (0.35 + 0.65 * rand() ** 0.35)
      const sparkle = rand()
      for (let k = 0; k < 15; k++) {
        centres.push(3930 + offset * 0.37, [-25, 38, 81, 7, 23, 15][i], -1820 + offset * 0.93)
        directions.push(r * Math.sin(a) * size, z * size, r * Math.cos(a) * size)
        trails.push(i, k / 14, sparkle)
      }
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(centres, 3))
  g.setAttribute('drift', new T.Float32BufferAttribute(directions, 3))
  g.setAttribute('trail', new T.Float32BufferAttribute(trails, 3))
  g.computeBoundingSphere()
  g.boundingSphere.radius += 180
  const mat = shader(
    `
    attribute vec3 drift,trail;
    uniform float t;
    varying vec4 glow;
    void main(){
      float i=trail.x, delay=trail.y, seed=trail.z;
      float age=mod(t+8.4-i*1.4,8.4)-delay*.36;
      float life=2.15+seed*1.25;
      float phase=max(age,0.);
      vec3 p=position+drift*(1.-exp(-phase*1.85));
      p.y-=8.*phase*phase;
      vec4 eye=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*eye;
      float fade=step(0.,age)*(1.-smoothstep(.33,life,age))*(1.-delay);
      vec3 hue=mod(i,3.)<.5?vec3(1.,.23,.12):mod(i,3.)<1.5?vec3(.27,.73,1.):vec3(1.,.62,.23);
      glow=vec4(mix(hue,vec3(1.,.95,.82),.55*exp(-phase*2.)+.24*fade),fade*(.8+.2*sin(seed*220.+t*18.)));
      gl_PointSize=clamp(2600.*projectionMatrix[1][1]/-eye.z,2.,14.)*(1.-.5*delay);
    }`,
    `
    varying vec4 glow;
    void main(){
      float d=length(gl_PointCoord-.5);
      gl_FragColor=vec4(glow.rgb,glow.a*(exp(-14.*d)+.16*exp(-6.*d))*smoothstep(.56,.86,n));
    }`,
  )
  mat.transparent = true
  mat.depthWrite = false
  mat.blending = T.AdditiveBlending
  const points = new T.Points(g, mat)
  scene.add(points)
  return points
}
const sparks = summerLights()
function lights(t) {
  turnWheel(t)
  lampsAlongRoads.visible = night.value > 0.01
  beams.rotation.y = t * 0.23
  sparks.visible = night.value > 0.56
}
