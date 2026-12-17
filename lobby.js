const $ = (id) => document.getElementById(id)
const icons = {
  minus: 'M5 12h14',
  music: 'M9 17V5l12-3v15M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  gallery: 'M3 4h18v16H3z M3 16l5-5 4 4 3-3 6 6 M15 8h.5',
  clean: 'M3 9V4h5m8 0h5v5m0 6v5h-5M8 20H3v-5M9 12h6',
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

let fr = false,
  sitting = true,
  selected = null,
  dark = 0.58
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
  sound: ['Radio 514 (M)', 'Radio 514 (M)'],
  compass: ['City map (G)', 'Carte de la ville (G)'],
  tour: ['Play city tour (T)', 'Visite de la ville (T)'],
  rewind: ['Previous scene', 'Scène précédente'],
  forward: ['Next scene', 'Scène suivante'],
  pause: ['Pause', 'Pause'],
  visit: ['Explore this place', 'Explorer ce lieu'],
  minimize: ['Minimize radio', 'Réduire la radio'],
  goPhoto: ['Explore this place in 3D', 'Explorer ce lieu en 3D'],
  gallery: ['Photo gallery', 'Galerie photo'],
  stop: ['Stop radio', 'Arrêter la radio'],
  dismiss: ['Close', 'Fermer'],
  older: ['Previous photo', 'Photo précédente'],
  newer: ['Next photo', 'Photo suivante'],
  clean: ['Hide controls (H)', 'Masquer les commandes (H)'],
  restore: ['Show controls (H)', 'Afficher les commandes (H)'],
  lang: ['Français', 'English'],
  play: ['Radio 514', 'Radio 514'],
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
  names.dusk =
    dark === 1
      ? ['Sunrise (N)', 'Aube (N)']
      : dark === 0
        ? ['Blue hour (N)', 'Heure bleue (N)']
        : ['Night (N)', 'Nuit (N)']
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
  if (!$('film').hidden) describeShot()
}
labels()

const photos = [
  ['cross', 'Mont Royal · 244 m', 'Croix du mont Royal', 0.58],
  ['old-port', 'Vieux-Port · La Grande Roue', 'La Grande Roue', 0.58],
  ['north', 'Mile End · Saint-Michel-Archange', 'Mile End', 0],
  ['beacon', 'Place Ville Marie', 'Place Ville Marie', 1],
  ['bridge', 'Pont Jacques-Cartier', 'Pont Jacques-Cartier', 0.58],
  ['plateau', 'Le Plateau · Saint-Jean-Baptiste', 'Le Plateau', 0],
  ['saint-viateur', 'Mile End · Saint-Viateur', 'Mile End', 0],
  ['oratoire', 'Oratoire Saint-Joseph', 'Oratoire Saint-Joseph', 0],
  ['wheel', 'La Grande Roue · Bassin Bonsecours', 'La Grande Roue', 0.58],
  ['deck', 'Mont Royal · 244 m', 'Croix du mont Royal', 0.58],
  ['fireworks', 'Pont Jacques-Cartier · Les feux', 'Pont Jacques-Cartier', 1],
  ['midnight', 'Mont Royal · Minuit', 'Croix du mont Royal', 1],
]
let slide = 0
function showPhoto(i) {
  slide = (i + photos.length) % photos.length
  const [id, name] = photos[slide]
  const img = $('album').querySelector('img')
  img.src = 'photos/' + id + '.jpg'
  img.alt = name
  $('caption').textContent = String(slide + 1).padStart(2, '0') + ' / ' + photos.length + '　' + name
  if (!$('album').open) $('album').showModal()
}
for (const i of [1, 2, 3, 4]) {
  const thumb = document.createElement('button')
  const img = new Image()
  img.src = 'photos/' + photos[i][0] + '-small.jpg'
  img.alt = photos[i][1]
  thumb.append(img)
  thumb.onclick = () => showPhoto(i)
  $('roll').append(thumb)
}
$('gallery').onclick = () => showPhoto(0)
$('goPhoto').onclick = async () => {
  const [, , place, level] = photos[slide]
  $('album').close()
  if (!$('start').disabled) await launch()
  if (!$('error').hidden) return
  openPlace(place, level)
}
$('dismiss').onclick = () => $('album').close()
$('older').onclick = () => showPhoto(slide - 1)
$('newer').onclick = () => showPhoto(slide + 1)
$('album').onkeydown = (e) => {
  if (e.key === 'ArrowLeft') $('older').click()
  if (e.key === 'ArrowRight') $('newer').click()
}
$('album').onclick = (e) => {
  if (e.target === $('album')) $('album').close()
}
initRadio()

// Keep the photo gallery and radio usable without downloading the 3D city.
const capture = new URLSearchParams(location.search).has('capture')
async function launch(touring = false) {
  const start = $('start')
  if (start.disabled) return
  start.disabled = $('tour').disabled = $('goPhoto').disabled = true
  start.textContent = fr ? 'Chargement…' : 'Loading…'
  try {
    if (!document.createElement('canvas').getContext('webgl2')) throw Error('WebGL 2')
    await Promise.all(
      ['three.min', 'ridges', 'map', 'imagery', 'skyline', 'walk', 'traffic', 'app', 'tour', 'atlas-ui'].map(
        (name) =>
          new Promise((resolve, reject) => {
            const script = document.createElement('script')
            script.async = false
            script.onload = resolve
            script.onerror = () => reject(Error(name))
            script.src = name + '.js'
            document.body.append(script)
          }),
      ),
    )
    let decoded = 0
    await Promise.all(
      textures.map(async (texture) => {
        await texture
        start.textContent =
          (fr ? 'Chargement ' : 'Loading ') + Math.round((++decoded / textures.length) * 100) + '%'
      }),
    )
    if (!capture) startWalk()
    openStop()
    $('tour').disabled = $('goPhoto').disabled = false
    if (touring || location.hash === '#tour') toggleTour()
    frame()
  } catch (error) {
    console.error(error)
    $('error').hidden = false
    if (error.message !== 'WebGL 2')
      $('error').textContent = fr
        ? 'Chargement impossible. Rechargez la page.'
        : 'Could not load the city. Reload to try again.'
  }
}
$('start').onclick = () => launch()
$('tour').onclick = () => ($('start').disabled ? toggleTour() : launch(true))
if (capture || location.hash) launch()
else
  addEventListener(
    'hashchange',
    () => {
      if (!$('start').disabled) launch()
    },
    { once: true },
  )
