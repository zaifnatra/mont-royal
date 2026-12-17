;(() => {
  // North-up, metres from the cross. Same extent as build_streets.py.
  const span = 11000
  const pointStyle = (el, x, z) => {
    el.style.left = `${(100 * (x + 5300)) / span}%`
    el.style.top = `${(100 * (z + 6200)) / span}%`
  }
  const normalize = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  const dialog = document.createElement('dialog')
  dialog.id = 'atlasDialog'
  dialog.setAttribute('aria-labelledby', 'atlasTitle')
  dialog.innerHTML = `
    <div class="atlas-shell">
      <div class="atlas-head">
        <div><span class="atlas-kicker">MONT ROYAL / 45.51° N</span><h2 id="atlasTitle"></h2></div>
        <button type="button" class="atlas-close" autofocus><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
      </div>
      <div class="atlas-body">
        <div class="atlas-cartography">
          <div class="atlas-map">
            <div class="atlas-viewport" role="region" tabindex="0">
              <div class="atlas-plane">
                <svg class="atlas-cone" viewBox="0 0 11000 11000" aria-hidden="true"><path/></svg>
                <div class="atlas-pins"></div>
              </div>
            </div>
            <div class="atlas-north" aria-hidden="true">N<svg viewBox="0 0 24 24"><path d="M12 3 6 20l6-4 6 4zM12 4v12"/></svg></div>
            <div class="atlas-zoom">
              <button type="button" class="atlas-in">+</button>
              <button type="button" class="atlas-out">−</button>
            </div>
            <div class="atlas-scale" aria-hidden="true">1 km</div>
          </div>
          <div class="atlas-key">
            <span><b aria-hidden="true">+</b> <span class="atlas-origin"></span></span>
            <span><i aria-hidden="true"></i> <span class="atlas-facing"></span></span>
            <a class="atlas-credit" href="SOURCES.md" target="_blank" rel="noopener">© OpenStreetMap · ESA WorldCover</a>
          </div>
        </div>
        <div class="atlas-directory">
          <label for="atlasSearch" class="atlas-search-label"></label>
          <input id="atlasSearch" type="search" autocomplete="off" spellcheck="false" />
          <div class="atlas-count" aria-live="polite"></div>
          <ul class="atlas-results"></ul>
        </div>
      </div>
    </div>`
  document.body.append(dialog)

  const find = (selector) => dialog.querySelector(selector)
  const viewport = find('.atlas-viewport')
  const plane = find('.atlas-plane')
  const pins = find('.atlas-pins')
  const search = find('#atlasSearch')
  const results = find('.atlas-results')
  const close = find('.atlas-close')
  const zoomIn = find('.atlas-in')
  const zoomOut = find('.atlas-out')
  const cone = find('.atlas-cone path')
  const scale = find('.atlas-scale')
  let zoom = 1,
    animation
  const mapLabels = [
    [-3960, -4080, 'VILLERAY'],
    [580, -4260, 'ROSEMONT'],
    [960, -2790, 'PLATEAU'],
    [-970, 440, 'MONT ROYAL'],
    [1640, 2380, 'GRIFFINTOWN'],
    [4210, 1470, 'SAINT-LAURENT'],
  ]
  for (const [x, z, name] of mapLabels) {
    const label = document.createElement('span')
    label.className = 'atlas-map-label'
    label.textContent = name
    label.setAttribute('aria-hidden', 'true')
    pointStyle(label, x, z)
    plane.append(label)
  }

  const stops = [...sites]
    .sort((a, b) => a.name.localeCompare(b.name, 'fr-CA'))
    .map((site) => {
      const pin = document.createElement('button')
      const title = document.createElement('span')
      const row = document.createElement('li')
      const jump = document.createElement('button')
      const measure = document.createElement('small')
      const { x = 0, z = 0 } = site.point || {}
      const distance = Math.hypot(x, z) / 1000
      const bearing = (Math.round((Math.atan2(x, -z) * 180) / Math.PI) + 360) % 360
      const go = () => {
        dialog.close()
        focusOn(site)
      }
      pin.type = jump.type = 'button'
      pin.className = 'atlas-pin'
      title.textContent = site.name
      pin.append(title)
      jump.onclick = go
      pin.classList.toggle('atlas-cross', site === cross)
      pin.classList.toggle('atlas-pin-west', x < -3000)
      pin.classList.toggle('atlas-pin-east', x > 3400)
      pin.classList.toggle('atlas-pin-north', z < -4400)
      pointStyle(pin, x, z)
      pins.append(pin)
      jump.append(document.createTextNode(site.name), measure)
      row.append(jump)
      results.append(row)
      return { site, pin, row, measure, distance, bearing, go }
    })

  pins.onclick = (event) => {
    const target = event.target.closest('button')
    if (!target) return
    if (!event.detail) {
      stops.find(({ pin }) => pin === target)?.go()
      return
    }
    // Hit areas overlap downtown. Pick the nearest visible dot, not the top button.
    let nearest,
      best = Infinity
    for (const stop of stops) {
      if (stop.pin.hidden) continue
      const { x, y, width, height } = stop.pin.getBoundingClientRect()
      const distance = Math.hypot(x + width / 2 - event.clientX, y + height / 2 - event.clientY)
      if (distance >= best) continue
      nearest = stop
      best = distance
    }
    nearest?.go()
  }

  function filter() {
    const query = normalize(search.value.trim())
    let count = 0
    for (const { site, pin, row } of stops) {
      const match = normalize(`${site.name} ${fr ? site.fr : site.description}`).includes(query)
      pin.hidden = row.hidden = !match
      if (match) count++
    }
    find('.atlas-count').textContent = count
      ? fr
        ? `${count} lieu${count > 1 ? 'x' : ''}`
        : `${count} place${count > 1 ? 's' : ''}`
      : fr
        ? 'Aucun lieu trouvé'
        : 'No places found'
    results.scrollTop = 0
  }

  function sizeMap(reset = false) {
    const { clientWidth: width, clientHeight: height } = viewport
    if (!width || !height) return
    const oldSize = plane.offsetWidth || 1
    const x = (viewport.scrollLeft + width / 2 - plane.offsetLeft) / oldSize
    const y = (viewport.scrollTop + height / 2 - plane.offsetTop) / oldSize
    const size = Math.min(width, height) * zoom
    plane.style.width = `${size}px`
    viewport.scrollLeft = plane.offsetLeft + (reset ? 0.5 : x) * size - width / 2
    viewport.scrollTop = plane.offsetTop + (reset ? 0.5 : y) * size - height / 2
    scale.style.width = `${(size * 1000) / span}px`
    zoomIn.disabled = zoom === 4
    zoomOut.disabled = zoom === 1
  }
  new ResizeObserver(() => sizeMap()).observe(viewport)
  zoomIn.onclick = () => {
    zoom *= 2
    sizeMap()
  }
  zoomOut.onclick = () => {
    zoom /= 2
    sizeMap()
  }
  search.oninput = filter
  close.onclick = () => dialog.close()

  // Native touch scrolling pans the zoomed map. Mouse users can also drag it.
  viewport.onpointerdown = (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest('button') || zoom === 1)
      return
    const { clientX, clientY, pointerId } = event
    const { scrollLeft, scrollTop } = viewport
    viewport.setPointerCapture(pointerId)
    viewport.onpointermove = (e) => {
      viewport.scrollLeft = scrollLeft + clientX - e.clientX
      viewport.scrollTop = scrollTop + clientY - e.clientY
    }
  }
  viewport.onlostpointercapture = () => {
    viewport.onpointermove = null
  }

  // Keep modal input from reaching walk shortcuts on window. Keep native Tab and search behavior.
  dialog.addEventListener('keydown', (event) => {
    event.stopPropagation()
    if (event.key === 'Escape') {
      event.preventDefault()
      dialog.close()
    }
  })
  dialog.addEventListener('keyup', (event) => event.stopPropagation())

  function updateBearing() {
    if (!dialog.open) return
    const heading = -camera.rotation.y
    const half = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect)
    const tip = (yaw) => `${5300 + 4000 * Math.sin(yaw)} ${6200 - 4000 * Math.cos(yaw)}`
    cone.setAttribute('d', `M5300 6200 L${tip(heading - half)} A4000 4000 0 0 1 ${tip(heading + half)} Z`)
    const degrees = ((Math.round((heading * 180) / Math.PI) % 360) + 360) % 360
    const text = `${fr ? 'Cap de la vue' : 'View bearing'} · ${String(degrees).padStart(3, '0')}°`
    const legend = find('.atlas-facing')
    if (legend.textContent !== text) legend.textContent = text
    animation = requestAnimationFrame(updateBearing)
  }
  dialog.addEventListener('close', () => {
    if (!dialog.open) cancelAnimationFrame(animation)
  })

  window.openAtlas = () => {
    if (dialog.open) return
    if (typeof walk === 'function') walk(0)
    const t = (en, french) => (fr ? french : en)
    dialog.lang = fr ? 'fr' : 'en'
    find('#atlasTitle').textContent = t('Montréal atlas', 'Atlas de Montréal')
    find('.atlas-origin').textContent = t('Cross · origin', 'Croix · origine')
    find('.atlas-search-label').textContent = t('Find a place', 'Trouver un lieu')
    search.placeholder = t('Search the city…', 'Chercher dans la ville…')
    viewport.setAttribute('aria-label', t('Street map, north up', 'Carte des rues, nord en haut'))
    close.setAttribute('aria-label', t('Close atlas', 'Fermer l’atlas'))
    zoomIn.setAttribute('aria-label', t('Zoom in', 'Agrandir la carte'))
    zoomOut.setAttribute('aria-label', t('Zoom out', 'Réduire la carte'))
    for (const { site, measure, distance, bearing } of stops) {
      measure.textContent =
        site === cross
          ? t('Origin', 'Origine')
          : `${distance.toLocaleString(fr ? 'fr-CA' : 'en-CA', { maximumFractionDigits: 1 })} km · ${bearing}°`
    }
    search.value = ''
    filter()
    zoom = 1
    dialog.showModal()
    sizeMap(true)
    cancelAnimationFrame(animation)
    updateBearing()
  }
})()
