// A minute over Montréal. Each shot orbits its mapped subject, not a static panorama.
// Name, light, virtual time, bearing, sweep, range, height above subject, rise, vertical FOV.
const shots = [
  ['Croix du mont Royal', 0, '06:04', 105, 22, 48, 1, 7, 26],
  ['Mile End', 0, '06:17', 331, 14, 580, 81, -37, 13],
  ['Le Plateau', 0, '06:28', 27, -15, 550, 90, -50, 13],
  ['Oratoire Saint-Joseph', 0, '06:46', 230, 22, 630, 77, -49, 19],
  ['La Grande Roue', 0.58, '19:25', 95, 15, 750, 115, -65, 13],
  ['Pont Jacques-Cartier', 1, '21:00', 67, -7, 2450, 140, -43, 13],
  ['Place Ville Marie', 1, '21:06', 113, -12, 1080, 99, -83, 17],
  ['Croix du mont Royal', 1, '23:59', 114, -24, 46, 6, -7, 30],
]
const shotDuration = 7.5
let shot = -1,
  elapsed = 0,
  paused = false
function describeShot() {
  const [place, , hour] = shots[shot]
  $('sceneName').textContent = place
  $('sceneTime').textContent =
    '0' +
    (shot + 1) +
    ' / 0' +
    shots.length +
    '    ·    ' +
    hour +
    '    ·    ' +
    (fr ? 'Vue aérienne' : 'Aerial view')
}
function cut(index) {
  shot = (index + shots.length) % shots.length
  elapsed = 0
  night.value = shots[shot][1]
  describeShot()
}
function openPlace(place, level) {
  transition = 1
  dark = night.value = level
  icon('dusk', dark === 1 ? 'sun' : 'moon')
  labels()
  focusOn(sites.find((s) => s.name === place))
  angle = goal
  zoom = mag
  lift = requestedHeight
}
function toggleTour(visit = false) {
  const start = shot < 0
  document.body.classList.toggle('touring', start)
  $('film').hidden = !start
  icon('tour', start ? 'close' : 'play')
  names.tour = start
    ? ['Exit tour (Esc)', 'Quitter la visite (Échap)']
    : ['Play city tour (T)', 'Visite de la ville (T)']
  if (start) {
    if (clean) $('restore').click()
    transition = 1
    walk(0)
    paused = false
    icon('pause', 'pause')
    names.pause = ['Pause', 'Pause']
    cut(0)
    $('pause').focus({ preventScroll: true })
  } else {
    const [place, level] = shots[shot]
    shot = -1
    if (visit) {
      openPlace(place, level)
      $('close').focus({ preventScroll: true })
    } else $('tour').focus({ preventScroll: true })
    night.value = dark
  }
  labels()
}
$('visit').onclick = () => toggleTour(true)
$('rewind').onclick = () => cut(shot - 1)
$('forward').onclick = () => cut(shot + 1)
$('pause').onclick = () => {
  paused = !paused
  icon('pause', paused ? 'play' : 'pause')
  names.pause = paused ? ['Resume', 'Reprendre'] : ['Pause', 'Pause']
  labels()
}
function advanceShot(dt) {
  if (!paused) elapsed += dt
  if (elapsed >= shotDuration) {
    if (shot === shots.length - 1) {
      toggleTour()
      return
    }
    cut(shot + 1)
  }
}
function filmCamera() {
  const [name, , , bearing, sweep, range, height, rise, fov] = shots[shot]
  const pct = elapsed / shotDuration
  $('timeline').style.transform = 'scaleX(' + (shot + pct) / shots.length + ')'
  const u = reduce ? 0 : pct - 0.5
  const arc = (bearing + sweep * u) * rad
  const site = sites.find((s) => s.name === name)
  const close = site === cross
  pivot.visible = railing.visible = close
  const target = site.point || { x: 0, y: 3, z: 0 }
  const r = range * (1 - u * 0.13)
  const h = height + rise * u
  camera.position.set(target.x - r * Math.sin(arc), target.y + h, target.z + r * Math.cos(arc))
  camera.fov = fov * clamp(1.12 / camera.aspect, 1, 1.95)
  camera.near = close ? 0.4 : 3
  const aimBelow = name === 'Oratoire Saint-Joseph' ? 38 : name === 'Pont Jacques-Cartier' ? -54 : 0
  camera.rotation.set(-Math.atan2(h + aimBelow, r) - camera.fov * rad * 0.082, -arc, 0, 'YXZ')
}
