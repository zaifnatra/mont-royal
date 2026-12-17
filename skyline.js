const T = THREE,
  pi = Math.PI,
  tau = 2 * pi,
  rad = pi / 180
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(45, 1, 0.19, 18000)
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
function loadMap(bytes, type) {
  const tex = new T.TextureLoader().load('data:image/' + type + ';base64,' + bytes)
  tex.wrapS = T.RepeatWrapping
  return tex
}
const sky = new T.Mesh(
  new T.SphereGeometry(12500, 64, 32),
  shader(
    `
 varying vec3 v;
 void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`,
    `
 uniform sampler2D clouds;
 varying vec3 v;
 void main(){
 vec3 d=normalize(v);
 float y=max(0.,d.y);
 vec2 uv=vec2(atan(d.x,-d.z)/6.2831853+.357+sin(t*.012)*.002,asin(y)/1.5707963);
 vec3 sky=texture2D(clouds,uv).rgb;
 float sun=length(d-normalize(vec3(.995,.042,.103)));
 float glow=exp(-sun*3.);
 vec3 day=pow(sky,vec3(1.32,1.5,1.56))*vec3(1.11,1.01,.98);
 day+=vec3(.115,.06,.012)*glow;
 day=mix(day,vec3(1.,.813,.636),.39*exp(-y*38.));
 day+=vec3(1.,.83,.51)*exp(-sun*48.);
 day=mix(day,vec3(1.,1.,.93),1.-smoothstep(.010,.011,sun));
 vec3 dark=mix(vec3(.31,.225,.33),vec3(.007,.015,.061),smoothstep(-.05,.21,y));
 dark+=sky*.09;
 vec2 st=vec2(atan(d.x,-d.z),asin(d.y))*325.;
 float star=texture2D(noiseMap,(floor(st)+.5)/256.).r;
 dark+=smoothstep(.976,1.,star)*(1.-smoothstep(.0,.28,length(fract(st)-.5)))*(.68+.32*sin(t*2.+st.x))*smoothstep(.035,.21,y);
 float moon=length(d-normalize(vec3(.99,.101,.192)));
 dark+=.26*exp(-moon*23.)+1.-smoothstep(.011,.0116,moon);
 vec3 haze=mix(vec3(.91,.68,.598),vec3(.165,.15,.26),n);
 gl_FragColor=vec4(mix(haze,mix(day,dark,n),smoothstep(-.019,.012,d.y)),1.);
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
 if(k>4.5){
   vec2 grid=abs(fract(uvM*vec2(25.,12.))-.5);
   float metal=max(smoothstep(.32,.43,grid.x),smoothstep(.43,.49,grid.y));
   base*=.32+.51*mix(metal,.37,smoothstep(5.,13.,length(cameraPosition-pos)))+.065*flags.y;
 }
 vec3 bright=vec3(0.);
 float chapel=1.-smoothstep(7.,12.,distance(pos.xz,vec2(789.,-491.)));
 bright+=chapel*smoothstep(-171.,-159.,pos.y)*base*vec3(1.,.89,.66);
 if(k>2.5 && k<4.5)bright=base*(k>3.5?.54:1.6);
 vec3 col=mix(base,base*vec3(.19,.23,.39)+bright*.86,n);
 float fog=1.-exp(-dist*.000118);
 vec3 haze=mix(vec3(.895,.69,.61),vec3(.19,.17,.335),n);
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
const deckElevation = 241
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
    const radius = 11600 + 150 * band
    for (let j = 0; j <= 4096; j++) {
      const a = (j * tau) / 4096,
        k = j * 2
      const slope = ridge[band * 4096 + (j % 4096)] / 12000
      for (const h of [slope * radius, -640]) pts.push(Math.sin(a) * radius, h, -Math.cos(a) * radius)
      if (j) indices.push(k - 2, k - 1, k, k - 1, k, k + 1)
    }
    g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    g.setIndex(indices)
    const mat = shader(
      `
   varying float height;
   void main(){height=position.y;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}
  `,
      `
   varying float height;
   uniform float layer;
   void main(){
    vec3 day=mix(vec3(.798,.604,.547),vec3(.90,.66,.58),layer);
    vec3 night=mix(vec3(.097,.10,.19),vec3(.15,.14,.25),layer);
    vec3 haze=mix(vec3(.91,.68,.598),vec3(.165,.15,.26),n);
    gl_FragColor=vec4(mix(haze,mix(day,night,n),smoothstep(-340.,-80.,height)),1.);
   }`,
    )
    mat.uniforms.layer = { value: band / 3 }
    mat.side = T.DoubleSide
    scene.add(new T.Mesh(g, mat))
  }
}
addHorizon()
const grid = Array.from({ length: 321 }, (_, i) => Math.round((i - 160) * (9 + 42 * ((i - 160) / 160) ** 2)))
const heights = unpack(atlas.terrain)
function axisIndex(v) {
  let lo = 0,
    hi = 320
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
    i = Math.floor(b) * 321 + Math.floor(a)
  const row = (j) => T.MathUtils.lerp(heights[j], heights[j + 1], a % 1)
  return T.MathUtils.lerp(row(i), row(i + 321), b % 1) / 10 - deckElevation
}
const terrain = new T.PlaneGeometry(1, 1, 320, 320)
for (let i = 0; i < heights.length; i++)
  terrain.attributes.position.setXYZ(
    i,
    grid[i % 321],
    heights[i] / 10 - deckElevation,
    grid[Math.floor(i / 321)],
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
 uniform sampler2D cityMap,detailMap,shadeMap;
 float shadowAt(vec2 xz,float height){
   float occluder=texture2D(shadeMap,.5+xz/4096.).r*255.;
   return smoothstep(0.,3.,occluder-height)*(1.-smoothstep(1880.,2048.,max(abs(xz.x),abs(xz.y))));
 }
 vec4 aerialAt(vec2 xz){
   vec2 nearUV=(xz-vec2(600.,-330.))/1536.;
   vec2 uv=xz/4915.2;
   float inset=1.-smoothstep(.44,.5,max(abs(nearUV.x),abs(nearUV.y)));
   vec3 rgb=mix(texture2D(cityMap,uv+.5).rgb,texture2D(detailMap,nearUV+.5).rgb,inset);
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
 uniform sampler2D streets,paths;
 varying vec3 p;
 varying float light;
 void main(){
 vec3 map=texture2D(streets,.5+p.xz/16384.).rgb;
 float dist=length(p.xz);
 float grain=texture2D(noiseMap,p.xz*.004).r;
 float water=max((1.-smoothstep(-234.1,-233.3,p.y))*smoothstep(2150.,2400.,dist),step(1.82,map.g+map.b));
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
 float shimmer=texture2D(noiseMap,p.xz*vec2(.001,.008)+t*.001).r;
 vec3 river=mix(vec3(.38,.47,.61),vec3(1.,.85,.69),shimmer*.67);
 vec3 day=mix(rock,river,water);
 vec3 lit=vec3(1.,.53,.24)*road*(.12+.18*grain);
 vec3 dark=mix(rock*vec3(.13,.18,.31)+lit,vec3(.037,.094,.19)*(.5+shimmer),water);
 gl_FragColor=vec4(mix(mix(day,dark,n),mix(vec3(.91,.68,.598),vec3(.165,.15,.26),n),mix(1.-exp(-dist*.00016),1.,smoothstep(4800.,8100.,dist))),1.);
 }`,
)
surface.uniforms.paths = { value: summitPaths() }
surface.uniforms.streets = { value: loadMap(atlas.surface, 'png') }
surface.uniforms.streets.value.flipY = false
scene.add(new T.Mesh(terrain, surface))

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
      gl_FragColor=vec4(color,n*(.9*exp(-24.*d)+.25*exp(-7.*d)));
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
 varying vec3 p,c;
 varying vec4 v;
 uniform sampler2D facades;
 void main(){
  float dist=length(p.xz);
  vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
  float sun=max(0.,dot(normal,normalize(vec3(1.,.48,-.33))));
  float rand=fract(v.z*17.1);
  float glass=step(1.,v.z);
  float roof=step(.8,normal.y);
  float hospital=step(620.,p.x)*step(p.x,855.)*step(-660.,p.z)*step(p.z,-375.)*(1.-glass);
  float floors=max(1.,floor(v.w/mix(3.18,3.87,hospital)+.36));
  vec2 coord=mix(v.xy/vec2(2.25,3.88),vec2(v.x/(2.36+rand*.52+hospital*.78),v.y*floors/v.w),1.-glass);
  vec2 q=fract(coord);
  float window=step(.14,q.x)*step(.28,q.y)*(1.-roof);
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
  vec3 reflection=mix(vec3(.095,.145,.196),vec3(.54,.62,.72),sky)*(.68+.27*normal.z)+vec3(.55,.21,.09)*sun;
  vec3 reflectedSky=mix(vec3(.38,.49,.67),vec3(.99,.73,.54),smoothstep(.75,.96,sky));
  reflection+=reflectedSky*sky*sky*(.61*rand+.12)*(.81-.42*normal.z);
  reflection+=.09*cell+.04*floorLight;
  reflection=mix(reflection,reflection*vec3(.53,.66,.72),style);
  reflection*=.82+.24*rand-.23*marble;
  float band=step(.94,fract(v.y/38.));
  reflection*=1.-.46*band*style;
  vec3 day=mix(wall,mix(wall*.49,reflection,glass),window);
  day+=glass*.07*step(.89,q.y);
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
  house*=vec3(.665,.689,.74)+.17*hospital-.12*normal.z-.065*normal.x+vec3(.77,.44,.17)*sun;
  house*=1.-.27*step(top,1.)*(1.-smoothstep(.6,1.,top));
  // Apartment balconies and pale spandrels break up the glass towers.
  float apartment=glass*(1.-marble)*step(.59,rand);
  float lip=step(.88,q.y);
  vec3 slab=mix(c*.17,c*(.7+.24*normal.z),lip+step(q.x,.09)*(1.-lip));
  slab+=reflection*.45*step(.22,q.y)*(1.-lip);
  slab*=1.-.58*step(.73,q.y)*(1.-lip);
  day=mix(house,mix(day,slab,apartment),glass);
  window=mix(sash*(1.-roof),window,glass);
  vec4 photo=aerialAt(p.xz);
  vec3 tar=vec3(.225,.224,.233)+.225*rand;
  vec3 rooftop=mix(tar,photo.rgb,photo.a*(.87-.64*glass));
  day=mix(day,rooftop,roof);
  vec2 samplePoint=p.xz+normal.xz*1.32;
  float shadeLevel=shadowAt(samplePoint,v.y);
  day*=mix(vec3(1.08,1.025,.98),vec3(.55,.61,.79),shadeLevel);
  ao=mix(.71+.29*smoothstep(0.,v.w,v.y),ao,glass);
  float room=smoothstep(.64,.92,.7*cell+.3*floorLight)*window;
  vec3 light=mix(vec3(1.,.63,.28),vec3(.69,.89,1.),step(.7,rand));
  vec3 dark=wall*vec3(.12,.17,.3)+room*light;
  dark+=glass*vec3(.035,.045,.081)*sky;
  dark+=hospital*house*vec3(.34,.23,.135)*smoothstep(.3,.95,v.y/v.w);
  dark+=marble*mullion*vec3(.65,.41,.19)*sky;
  dark+=glass*step(.96,q.y)*band*mix(vec3(.08,.25,.55),vec3(.86,.43,.19),style);
  vec3 col=mix(day*ao,dark,n);
  vec3 fog=mix(vec3(.91,.68,.598),vec3(.165,.15,.26),n);
  gl_FragColor=vec4(mix(col,fog,mix(1.-exp(-dist*.000156),1.,smoothstep(3650.,6800.,dist))),1.);
 }`,
)
facade.side = T.DoubleSide
for (const [key, bytes] of [
  ['cityMap', imagery.city],
  ['detailMap', imagery.close],
]) {
  const texture = loadMap(bytes, 'jpeg')
  texture.flipY = false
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
  const sectors = Array.from({ length: 48 }, () => ({ xyz: [], detail: [], colors: [], idx: [] }))
  const records = unpack(atlas.walls)
  for (let i = 0; i < records.length; ) {
    const count = records[i++],
      h = records[i++],
      base = records[i++]
    const ring = []
    let x = 0,
      z = 0
    for (let j = 0; j < count; j++) {
      const v = new T.Vector2(records[i++], records[i++])
      x += v.x / count
      z += v.y / count
      ring.push(v)
    }
    if (h <= base) continue
    const y = ground(x, z),
      top = y + h,
      bottom = y + (base || -7)
    const batch = sectors[Math.floor((Math.atan2(x, -z) / tau + 1) * 48) % 48]
    const high = h > 48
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
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(ring, []))
      batch.idx.push(first + 4 * a, first + 4 * b, first + 4 * c)
    if (h > 41 && base === 0 && h < 145 && kind % 1 < 0.6) {
      const w = 5 + rand() * 9
      part(cube, x, top + 1.1, z, w, 2.2, w * 0.84, 0x484649, 0, -0.59)
      part(cube, x, top + 2.35, z, w + 0.3, 0.3, w * 0.84 + 0.3, 0x878587, 0, -0.59)
    }
  }
  for (const b of sectors) {
    if (!b.idx.length) continue
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(b.xyz, 3))
    g.setAttribute('detail', new T.Float32BufferAttribute(b.detail, 4))
    g.setAttribute('tint', new T.Uint8BufferAttribute(b.colors, 3, true))
    g.setIndex(b.idx)
    scene.add(new T.Mesh(g, facade))
  }
}
buildCity()
// Model the landmarks that cannot be represented by flat extrusions.
const sites = []
function site(name, x, y, z, description, fr) {
  sites.push({ name, point: new T.Vector3(x, y, z), angle: Math.atan2(x, -z), description, fr })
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
// Main span of the Jacques-Cartier Bridge, from the Montréal approach to Île Sainte-Hélène.
function bridge(j, h = 0) {
  return [2700 + j * 46, -177 + h, -1840 + j * 17.7]
}
for (let j = 0; j < 29; j++) {
  const a = bridge(j),
    b = bridge(j + 1)
  bar(a, b, 13, 0x405a63)
  bar(bridge(j, 8), bridge(j + 1, 8), 2.5, 0xfeba73, 3)
  if (j % 3 === 0) bar(a, bridge(j, -65), 11, 0x737076)
  const top = (k) => 10 + Math.max(0, 58 - 13 * Math.min(Math.abs(k - 12), Math.abs(k - 18)))
  if (j >= 8 && j < 22) {
    bar(bridge(j, top(j)), bridge(j + 1, top(j + 1)), 4, 0x40989a, 3)
    bar(bridge(j, 9), bridge(j, top(j)), 3, 0x509998, 3)
    bar(bridge(j, 9), bridge(j + 1, top(j + 1)), 3, 0x579991, 3)
  }
}
for (let j = 0; j < 42; j++) {
  const pt = (k) => [
    3070 + 14 * Math.cos((k * tau) / 42),
    -202 + 29 * Math.sin((k * tau) / 42),
    12 + 25 * Math.cos((k * tau) / 42),
  ]
  bar(pt(j), pt(j + 1), 1.65, 0xffecd2, 3)
  part(ball, ...pt(j), 2.4, 2.4, 2.4, 0xff7745, 3)
  if (j % 3 === 0) bar([3070, -202, 12], pt(j), 0.65, 0xffe9dc)
}
for (let s of [-1, 1]) bar([3070, -202, 12], [3070 + s * 6, -234, 12 + s * 10], 2.4, 0xffe9dc)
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
const domeBase = ground(-2252, 1931)
part(cube, -2252, domeBase + 19, 1931, 62, 38, 86, 0xcdbaa6)
part(new T.CylinderGeometry(0.49, 0.5, 1, 28), -2252, domeBase + 49, 1931, 44, 30, 44, 0xc8b8a2)
part(new T.SphereGeometry(0.5, 24, 18), -2252, domeBase + 63, 1931, 42, 58, 42, 0x477973, 4)
part(cone, -2252, domeBase + 92, 1931, 9, 14, 9, 0x3b6b69)
bar([-2252, domeBase + 97, 1931], [-2252, domeBase + 103, 1931], 1, 0xffd884, 3)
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
  -2252,
  domeBase + 103,
  1931,
  'The copper dome looks out over Côte-des-Neiges. Pilgrims climb 283 steps from street level.',
  'Le dôme de cuivre domine le versant de Côte-des-Neiges. De la rue, les pèlerins gravissent 283 marches.',
)
site(
  'Mile End',
  -512,
  -204,
  -1785,
  'Beyond the mountain, wood-fired ovens on Fairmount and Saint-Viateur turn out Montréal bagels around the clock.',
  'Au-delà du mont, les fours à bois de Fairmount et de Saint-Viateur cuisent des bagels jour et nuit.',
)
site(
  'Le Plateau',
  917,
  -184,
  -1583,
  'The outdoor staircases of the Plateau leave more room for living inside its long, narrow homes.',
  'Les escaliers extérieurs du Plateau libèrent de l’espace dans ses logements longs et étroits.',
)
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
  gl_FragColor=vec4(mix(mix(day,dark,n),mix(vec3(.96,.68,.55),vec3(.17,.16,.26),n),1.-exp(-length(p.xz)*.00024)),1.);
 }`,
)
foliage.side = T.DoubleSide
function trees() {
  const geo = new T.PlaneGeometry(1, 1),
    count = 23500 + streetTrees.length / 3
  const crowns = new T.InstancedMesh(geo, foliage, count)
  const shades = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3)
  for (let i = 0; i < count; i++) {
    const a = rand() * tau,
      r = 18 + Math.sqrt(rand()) * (i < 2200 ? 144 : 682)
    const j = (i - 23500) * 3
    const x = j < 0 ? Math.sin(a) * r : streetTrees[j]
    const z = j < 0 ? -Math.cos(a) * r : streetTrees[j + 1]
    const y = ground(x, z)
    const size =
      i < 23500 ? 8 + rand() * 10 : 5 + Math.sqrt(Math.max(0, streetTrees[j + 2])) * 1.31 + rand() * 2
    const color = new T.Color(
      pick([0x51512c, 0x313b24, 0x444928, 0x222f24, 0x806337, 0x7a452b, 0x443921, 0x50592b, 0x2e412c]),
    ).convertLinearToSRGB()
    shades.setXYZ(i, color.r + rand() * 0.04, color.g + rand() * 0.06, color.b)
    matrix.makeScale(size, size, size).setPosition(x, y + size * 0.42, z)
    crowns.setMatrixAt(i, matrix)
    if (j >= 0 && Math.hypot(x, z) < 1500)
      part(cube, x, y + size * 0.15, z, 0.32, size * 0.36, 0.32, 0x382b28)
  }
  geo.setAttribute('treeColor', shades)
  scene.add(crowns)
}
trees()
flush()
// Place Ville Marie's four moving beams and summer fireworks over the bridge.
const beams = new T.Group()
beams.position.set(1506, pvm + 4, 806)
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
  lampsAlongRoads.visible = night.value > 0.01
  beams.rotation.y = t * 0.23
  sparks.forEach((s, i) => {
    const phase = (t * 0.21 + i * 0.31) % 1
    s.visible = night.value > 0.05 && phase < 0.58
    s.scale.setScalar(1 - Math.exp(-6 * phase))
    s.position.set(3900, 150 + 105 * i - 670 * phase * phase, -2010 + i * 370)
    s.rotation.y = 1.12
    s.material.opacity = night.value * (1 - phase / 0.58)
  })
}
