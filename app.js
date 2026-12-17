const $ = (id) => document.getElementById(id)
const icons = {
  down: 'M5 5l7 7 7-7M5 12l7 7 7-7',
  eye: 'M1 12Q12-4 23 12 12 28 1 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  moon: 'M20.6 14A9 9 0 0 1 10 3.4 9 9 0 1 0 20.6 14Z M17 3v5m-2.5-2.5h5',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  mute: 'M11 4 5 9H2v6h3l6 5Z M16 9l6 6m0-6-6 6',
  volume: 'M11 4 5 9H2v6h3l6 5Z M15 8q4 4 0 8m3-11q7 7 0 14',
  expand: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  shrink: 'M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6',
  arrow: 'M3 12h18m-7-7 7 7-7 7',
  height: 'M5 21V3m-3 3 3-3 3 3M2 18l3 3 3-3m2 0 5-10 7 10Z',
  wind: 'M2 8h10a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M2 16h10a3 3 0 1 1-3 3',
  play: 'M7 4 20 12 7 20Z',
  pause: 'M8 5v14M16 5v14',
  skip: 'M4 5l11 7-11 7ZM19 5v14',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  close: 'M5 5l14 14M5 19 19 5',
  pin: 'M20 10q0 5-8 12-8-7-8-12a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  sit: 'M13 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0M9 8l-1 6h9l2 7M4 9l1 8h8m-6 0v4m2-12 4 2h3',
  stand: 'M12 6a2 2 0 1 1 0-4 2 2 0 1 1 0 4M6 14l3-5h6l3 5m-8-5v6l-2 6m6-12v6l2 6',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  save: 'M12 3v13m-5-5 5 5 5-5M3 16v5h18v-5',
  share: 'M12 16V2m-5 5 5-5 5 5M7 11H4v10h16V11h-3',
}
function icon(id, key) {
  const el = typeof id === 'string' ? $(id) : id
  el.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + icons[key] + '"/></svg>'
}
document.querySelectorAll('[data-icon]').forEach((el) => icon(el, el.dataset.icon))
const canvas = renderer.domElement,
  main = document.querySelector('main')
const clamp = T.MathUtils.clamp,
  lerp = T.MathUtils.lerp,
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
let lookingDown = false,
  firstPerson = false,
  active = false,
  fr = false,
  dark = false,
  sitting = true,
  selected = null
const cityBearing = 118 * rad
let angle = cityBearing,
  look = 0,
  pitch = 0,
  zoom = 1,
  lift = 0,
  dragX = 0,
  dragY = 0,
  mag = 1
let pressTime = 0,
  transition = 0,
  sit = 1,
  speed = 0,
  stride = 0,
  direction = 0,
  goal = 0
let clock = new T.Clock(),
  tipTimer
function resize() {
  renderer.setPixelRatio(Math.min(2, devicePixelRatio, 1900 / Math.max(innerWidth, innerHeight)))
  renderer.setSize(innerWidth, innerHeight)
  camera.aspect = innerWidth / innerHeight
}
resize()
addEventListener('resize', resize)
$('tune').textContent = stations[0]
$('play').onclick = $('sound').onclick = () => tune(!playing)
$('skip').onclick = () => {
  station = (station + 1) % stations.length
  beat = 0
  tune(true)
}
$('dusk').onclick = () => {
  dark = !dark
  icon('dusk', dark ? 'sun' : 'moon')
  labels()
}
$('full').hidden = !document.fullscreenEnabled
$('full').onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
document.onfullscreenchange = () => icon('full', document.fullscreenElement ? 'shrink' : 'expand')
const names = {
  altitude: ['Fly above the deck (metres)', 'Vol au-dessus de la passerelle (mètres)'],
  down: ['Look down (L)', 'Regarder en bas (L)'],
  view: ['First person (V)', 'Vue subjective (V)'],
  summit: ['Mount Royal cross', 'Croix du mont Royal'],
  full: ['Full screen', 'Plein écran'],
  sound: ['Toggle audio', 'Activer ou couper le son'],
  lang: ['Français', 'English'],
  play: ['Play or pause', 'Lecture ou pause'],
  skip: ['Next station', 'Station suivante'],
  destinations: ['All places', 'Tous les lieux'],
  places: ['Landmarks', 'Repères'],
  photo: ['Take a postcard', 'Prendre une photo'],
  close: ['Close', 'Fermer'],
  back: ['Close', 'Fermer'],
  share: ['Share', 'Partager'],
  next: ['Next', 'Suivant'],
  prev: ['Previous', 'Précédent'],
  left: ['Walk left (A)', 'Marcher à gauche (A)'],
  right: ['Walk right (D)', 'Marcher à droite (D)'],
}
function labels() {
  names.sit = sitting ? ['Stand up (S)', 'Se lever (S)'] : ['Sit down (S)', 'S’asseoir (S)']
  names.dusk = dark ? ['Sunrise (N)', 'Aube (N)'] : ['Night (N)', 'Nuit (N)']
  for (let [id, pair] of Object.entries(names)) {
    $(id).title = pair[+fr]
    $(id).setAttribute('aria-label', pair[+fr])
  }
}
$('lang').onclick = () => {
  fr = !fr
  document.documentElement.lang = fr ? 'fr' : 'en'
  $('lang').textContent = fr ? 'EN' : 'FR'
  document.querySelectorAll('[data-fr]').forEach((el) => {
    el.dataset.en ??= el.textContent
    el.textContent = fr ? el.dataset.fr : el.dataset.en
  })
  labels()
  if (selected) describe()
}
labels()
function seat(value) {
  sitting = value
  icon('sit', value ? 'stand' : 'sit')
  labels()
}
$('start').onclick = () => {
  active = true
  seat(false)
  $('summit').disabled = false
  document.body.classList.add('active')
  main.hidden = false
  $('intro').hidden = true
  tipTimer = setTimeout(() => ($('tip').style.opacity = 0), 5500)
}
$('sit').onclick = () => {
  closeInfo()
  seat(!sitting)
  resetLook()
}
$('down').onclick = () => {
  const next = !lookingDown
  closeInfo()
  resetLook()
  lookingDown = next
  $('down').setAttribute('aria-pressed', String(next))
}
const altitude = $('altitude')
let requestedHeight = 0
function setAltitude(m) {
  requestedHeight = m
  altitude.value = m
  $('level').textContent = '+' + altitude.value + ' m'
}
altitude.oninput = () => {
  const prev = requestedHeight
  if (selected?.point) releaseTarget()
  closeInfo()
  lookingDown = false
  $('down').setAttribute('aria-pressed', 'false')
  setAltitude(+altitude.value)
  // Keep the view near the same city block while climbing.
  dragY = clamp(dragY + Math.atan(prev / 2600) - Math.atan(+altitude.value / 2600), -1.44, 1.4)
}
function resetLook() {
  setAltitude(0)
  lookingDown = false
  $('down').setAttribute('aria-pressed', 'false')
  dragX = 0
  dragY = 0
  mag = 1
}
function closeInfo() {
  selected = null
  $('info').hidden = true
  $('places').setAttribute('aria-pressed', 'false')
}
sites.sort((a, b) => a.angle - b.angle)
const cross = {
  name: 'Croix du mont Royal',
  angle: 0,
  description:
    'The steel cross has watched over Montréal since 1924. This circular walk is imaginary. Try switching on the night sky.',
  fr: 'La croix d’acier veille sur Montréal depuis 1924. Cette passerelle circulaire est imaginaire. Essayez la vue de nuit.',
}
sites.push(cross)
const destinations = $('destinations')
for (const s of [...sites].sort((a, b) => a.name.localeCompare(b.name, 'fr-CA')))
  destinations.add(new Option(s.name, sites.indexOf(s)))
destinations.onchange = () => {
  focusOn(sites[destinations.value])
  destinations.blur()
}
for (let s of sites) {
  if (s === cross) continue
  let btn = document.createElement('button')
  btn.className = 'marker'
  btn.textContent = s.name
  btn.onclick = () => focusOn(s)
  $('markers').append(btn)
  s.btn = btn
}
function describe() {
  const { point, angle } = selected
  const distance = point
    ? (Math.hypot(point.x, point.z) / 1000).toLocaleString(fr ? 'fr-CA' : 'en-CA', {
        maximumFractionDigits: 1,
      }) + ' km'
    : ''
  const bearing = (Math.round(angle / rad) + 360) % 360
  const aerialLabel = selected.lift ? (fr ? ' · Vue aérienne +' : ' · Aerial +') + selected.lift + ' m' : ''
  $('counter').textContent = point ? bearing + '° · ' + distance + aerialLabel : '45.50884° N · 73.58790° W'
  destinations.value = sites.indexOf(selected)
  $('info').querySelector('h2').textContent = selected.name
  $('info').querySelector('p').textContent = fr ? selected.fr : selected.description
}
function focusOn(s) {
  resetLook()
  selected = s
  setAltitude(s.lift || 0)
  describe()
  clearTimeout(tipTimer)
  $('tip').style.opacity = 0
  $('info').hidden = false
  $('places').setAttribute('aria-pressed', 'true')
  goal = s === cross ? angle : s.angle
  dragY = 0.035
  dragX = 0
  const range = s.point ? Math.hypot(s.point.x, s.point.z) : 0
  mag = (innerWidth < 700 ? 0.74 : 1) * clamp(2.6 + range / 690, 3, 6.5)
}
function nearest() {
  return sites
    .filter((s) => s !== cross)
    .reduce((a, b) =>
      Math.abs(wrap(a.angle - angle - look)) < Math.abs(wrap(b.angle - angle - look)) ? a : b,
    )
}
$('view').onclick = () => {
  firstPerson = !firstPerson
  $('view').setAttribute('aria-pressed', String(firstPerson))
  closeInfo()
  resetLook()
}
$('summit').onclick = () => (selected === cross ? $('close').click() : focusOn(cross))
$('places').onclick = () => (selected ? $('close').click() : focusOn(nearest()))
$('prev').onclick = () => focusOn(sites[(sites.indexOf(selected) + sites.length - 1) % sites.length])
$('next').onclick = () => focusOn(sites[(sites.indexOf(selected) + 1) % sites.length])
$('close').onclick = () => {
  closeInfo()
  resetLook()
}
function pins() {
  const taken = []
  const facing = -camera.rotation.y
  // Give the centre of the view priority when several labels overlap.
  const ranked = sites
    .filter((s) => s !== cross)
    .sort((a, b) => Math.abs(wrap(a.angle - facing)) - Math.abs(wrap(b.angle - facing)))
  for (const s of ranked) {
    const v = s.point.clone().project(camera)
    let x = ((v.x + 1) * innerWidth) / 2,
      y = ((1 - v.y) * innerHeight) / 2
    let half = s.name.length * (innerWidth < 786 ? 3.6 : 4.2) + 18
    let show =
      taken.length < (innerWidth < 786 ? 2 : 5) &&
      transition > 0.92 &&
      !selected &&
      v.z < 1 &&
      v.z > 0 &&
      x > half &&
      x < innerWidth - half &&
      y > 124 &&
      y < innerHeight - 137
    let length = 46
    if (show) {
      for (let i = 0; i < 3; i++) {
        if (!taken.some((b) => Math.abs(b.x - x) < half + b.half && Math.abs(y - length - b.top) < 41)) break
        length += 44
      }
      show = y - length > 92 && length < 170
    }
    s.btn.hidden = !show
    if (show) {
      taken.push({ x, half, top: y - length })
      s.btn.style.cssText = 'left:' + x + 'px;top:' + (y - length) + 'px;--line:' + length + 'px'
    }
  }
}
function walk(d) {
  direction = d
  if (d) {
    seat(false)
    closeInfo()
    resetLook()
  }
  $('left').classList.toggle('held', d < 0)
  $('right').classList.toggle('held', d > 0)
}
for (const [id, d] of [
  ['left', -1],
  ['right', 1],
]) {
  const button = $(id)
  button.onpointerdown = (e) => {
    button.setPointerCapture(e.pointerId)
    pressTime = performance.now()
    walk(d)
  }
  button.onlostpointercapture = () => {
    if (direction === d && performance.now() - pressTime < 140) speed = d
    walk(0)
  }
  button.onclick = (e) => {
    if (!e.detail) {
      walk(d)
      setTimeout(() => walk(0), 240)
    }
  }
}
addEventListener('blur', () => walk(0))
const keys = { ArrowLeft: -1, ArrowRight: 1, a: -1, d: 1 }
addEventListener('keydown', (e) => {
  if (e.target === destinations || (e.target === altitude && e.key.startsWith('Arrow'))) return
  if (e.metaKey || e.ctrlKey || e.altKey || $('postcard').open) return
  let k = e.key.length === 1 ? e.key.toLowerCase() : e.key
  if (!active) {
    if (k === 'Enter' && e.target === document.body) $('start').click()
    return
  }
  if (Object.hasOwn(keys, k)) {
    e.preventDefault()
    if (!e.repeat) walk(keys[k])
    return
  }
  if (e.repeat) return
  const action = { l: 'down', v: 'view', s: 'sit', n: 'dusk', m: 'sound', p: 'photo', Escape: 'close' }[k]
  if (typeof action === 'string') $(action).click()
})
addEventListener('keyup', (e) => {
  if (Object.hasOwn(keys, e.key.toLowerCase()) || Object.hasOwn(keys, e.key)) walk(0)
})
const pointers = new Map()
function span() {
  const [a, b] = pointers.values()
  return Math.hypot(a.x - b.x, a.y - b.y)
}
canvas.onpointerdown = (e) => {
  if (!active) return
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId, e)
}
canvas.onlostpointercapture = (e) => pointers.delete(e.pointerId)
function releaseTarget() {
  dragY = pitch = camera.rotation.x + 0.109
  dragX = look = -camera.rotation.y - angle
}
canvas.onpointermove = (e) => {
  let old = pointers.get(e.pointerId)
  if (!old) return
  if (lookingDown) resetLook()
  let distance = pointers.size === 2 ? span() : 0
  pointers.set(e.pointerId, e)
  if (distance) {
    mag = clamp((mag * span()) / distance, 0.72, 10)
    return
  }
  if (selected?.point) releaseTarget()
  closeInfo()
  dragX -= ((e.x - old.x) * 1.68) / innerHeight / mag
  dragY = clamp(dragY + ((e.y - old.y) * 1.5) / innerHeight / mag, -1.44, 1.4)
}
canvas.onwheel = (e) => {
  if (active) {
    e.preventDefault()
    mag = clamp(mag * Math.exp(-e.deltaY * 0.0012), 0.72, 10)
  }
}
canvas.ondblclick = () => {
  closeInfo()
  resetLook()
}
$('photo').onclick = async () => {
  walk(0)
  renderer.render(scene, camera)
  const card = document.createElement('canvas')
  card.width = canvas.width
  card.height = canvas.height
  const ctx = card.getContext('2d')
  ctx.drawImage(canvas, 0, 0)
  const size = Math.min(card.width, card.height) * 0.067
  ctx.font = size + 'px Display'
  ctx.fillStyle = 'white'
  ctx.shadowColor = '#13141f'
  ctx.shadowBlur = 10
  ctx.fillText('Montréal', size * 0.62, card.height - size * 0.68)
  ctx.font = Math.max(11, size * 0.22) + 'px Sans'
  ctx.textAlign = 'right'
  ctx.fillText(
    '© Gouvernement du Québec · Ville de Montréal (CC BY 4.0) · NRCan · ESA WorldCover · © OpenStreetMap contributors',
    card.width - 12,
    card.height - 12,
    card.width - 24,
  )
  const blob = await new Promise((resolve) => card.toBlob(resolve, 'image/jpeg', 0.95))
  const file = new File([blob], 'Mont-Royal.jpg', { type: 'image/jpeg' })
  const link = URL.createObjectURL(blob)
  $('save').href = link
  $('postcard').querySelector('img').src = link
  $('share').hidden = !navigator.canShare?.({ files: [file] })
  $('share').onclick = () => navigator.share({ files: [file] }).catch(() => {})
  $('postcard').onclose = () => URL.revokeObjectURL(link)
  $('postcard').showModal()
}
$('back').onclick = () => $('postcard').close()

const axis = new T.Vector3(0, 1, 0)
function frame() {
  let dt = Math.min(0.12, clock.getDelta()),
    smooth = reduce ? 1 : 1 - Math.exp(-dt * 8)
  time.value += dt * (reduce ? 0.08 : 1)
  const t = time.value
  night.value = lerp(night.value, +dark, reduce ? 1 : 1 - Math.exp(-dt * 3))
  const n = night.value
  light.intensity = 2.2 - n * 1.38
  fill.intensity = 1.62 - n * 0.93
  fill.color.setRGB(1 - 0.69 * n, 0.77 - 0.36 * n, 0.69 + 0.21 * n)
  rim.intensity = 1.1 - n * 0.46
  if (active) transition = reduce ? 1 : Math.min(1, transition + dt / 2.35)
  sit = lerp(sit, +sitting, smooth)
  speed = lerp(speed, direction, smooth)
  if (selected) angle += wrap(goal - angle) * smooth * 0.62
  else angle += speed * dt * 0.32
  stride += Math.abs(speed) * dt * 9
  look = lerp(look, dragX, smooth)
  pitch = lerp(pitch, dragY, smooth)
  zoom = lerp(zoom, mag, smooth)
  lift = lerp(lift, requestedHeight, smooth)
  const mobile = clamp((1.15 - camera.aspect) * 1.55, 0, 1)
  const e = T.MathUtils.smootherstep(transition, 0, 1),
    orbit = angle + look
  const introBearing = (111 - 4 * mobile) * rad
  const startAngle = introBearing - pi * 0.49
  pivot.rotation.y = -lerp(startAngle, angle, e)
  hips.rotation.y = lerp(-0.07, -speed * pi * 0.5, e)
  pose(t, sit, Math.abs(speed), stride)
  fly(t)
  lights(t)
  // Sweep around, rather than through, the steel lattice on the way to the deck.
  const drift = reduce ? 0 : Math.sin(t * 0.19)
  const radius = 45 + drift * 1.1 + mobile * 4
  const offset = lerp(-Math.min(9.55, 8.65 * camera.aspect - 5.45), -2.3, mobile)
  const from = Math.atan2(offset, -radius) + introBearing
  const to = angle - Math.atan2(1.08, 3.13)
  const arc = from + (to - from) * e
  const r = lerp(Math.hypot(offset, radius), 2.65, 1 - (1 - e) ** 2)
  camera.position.set(r * Math.sin(arc), lerp(4.4 + drift * 0.21, 2.09 - sit * 0.4, e), -r * Math.cos(arc))
  const yaw = lerp(introBearing, orbit + 0.043 + 0.14 * mobile, e)
  const tilt = lerp(-0.018 - mobile * 0.085, -0.144 + pitch, e)
  camera.rotation.set(tilt, -yaw, 0, 'YXZ')
  camera.fov = lerp(23 + mobile * 22, (43 + mobile * 14) / zoom, e)
  const eyes = firstPerson || zoom > 1.3 || lift > 0.5
  pivot.visible = selected === cross || (!eyes && !lookingDown && !selected)
  railing.visible = selected === cross || eyes || lookingDown || e < 0.89
  if (selected === cross) {
    camera.position.set(4, 5, 27 + mobile * 13).applyAxisAngle(axis, -crossHeading)
    camera.rotation.set(-0.14, -crossHeading, 0, 'YXZ')
    camera.fov = 43 + mobile * 15
  } else if (eyes || lookingDown || selected) {
    camera.position.set(0, 1.7 + lift - sit * 0.8, lookingDown ? -8.21 : -7.87).applyAxisAngle(axis, -angle)
    const elevation = selected
      ? Math.atan2(
          selected.point.y - camera.position.y,
          Math.hypot(selected.point.x, selected.point.z) - 7.87,
        )
      : 0
    const focusTilt = elevation - (0.072 + mobile * 0.14) / zoom
    const pan = selected && innerWidth > 786 ? 0.12 / zoom : 0
    camera.rotation.set(
      lookingDown ? -1.32 : selected ? focusTilt : -0.109 + pitch,
      selected ? -angle + pan : -orbit,
      0,
      'YXZ',
    )
    camera.fov = lookingDown ? 78 : (46 + mobile * 13) / zoom
  }
  // Protect sub-metre features against depth flicker on telephoto views.
  camera.near = eyes && zoom > 2 && pitch > -0.45 && !lookingDown && selected !== cross ? 3 : 0.19
  camera.updateProjectionMatrix()
  renderer.render(scene, camera)
  if (active) {
    pins()
    const deg = ((Math.round(-camera.rotation.y / rad) % 360) + 360) % 360
    const compass = (
      fr ? ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'] : ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
    )[Math.round(deg / 45) % 8]
    $('compass').textContent = compass + ' · ' + String(deg).padStart(3, '0') + '°'
  }
  requestAnimationFrame(frame)
}
// A local link can open any stop without a server.
function openStop() {
  const stop = sites.find((s) => '#' + encodeURIComponent(s.name) === location.hash)
  if (!stop) return
  if (!active) $('start').click()
  transition = 1
  focusOn(stop)
  angle = goal
  zoom = mag
  lift = stop.lift || 0
}
addEventListener('hashchange', openStop)
openStop()
frame()
