// Run with Node and playwright-core available, using installed Chrome.
const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const { join } = require('node:path')

async function test() {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  try {
    const page = await browser.newPage({ viewport: { width: 760, height: 520 }, reducedMotion: 'reduce' })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    // Keep the controls test offline. Spotify playback belongs to its own player.
    await page.route('https://open.spotify.com/**', (route) =>
      route.fulfill({ body: '', contentType: 'text/html' }),
    )
    await page.goto(process.env.WALK_URL || pathToFileURL(join(__dirname, 'index.html')).href)
    assert.equal(await page.evaluate(() => typeof THREE), 'undefined')
    await page.click('#gallery')
    const photo = await page.getAttribute('#album img', 'src')
    await page.keyboard.press('ArrowRight')
    assert.notEqual(await page.getAttribute('#album img', 'src'), photo)
    await page.keyboard.press('Escape')
    await page.click('#sound')
    assert.match(await page.getAttribute('#embed iframe', 'title'), /Leonard Cohen/)
    await page.click('#minimize')
    assert.equal(await page.isVisible('#player'), false)
    assert.equal(await page.locator('#embed iframe').count(), 1)
    await page.click('#sound')
    await page.click('#stop')
    assert.equal(await page.locator('#embed iframe').count(), 0)
    await page.click('#start')
    await page.waitForSelector('.marker:visible')
    await page.waitForFunction(() =>
      [
        facade.uniforms.facades,
        ...['nw', 'ne', 'sw', 'se', 'region'].map((key) => surface.uniforms[key]),
        surface.uniforms.land,
        surface.uniforms.detailMap,
        surface.uniforms.shadeMap,
      ].every(({ value }) => value.image?.naturalWidth > 0),
    )
    await page.keyboard.press('h')
    assert.equal(await page.isVisible('main'), false)
    await page.click('#restore')
    assert.equal(await page.isVisible('main'), true)
    await page.click('#compass')
    await page.fill('#atlasSearch', 'oratoire')
    await page.click('.atlas-results li:visible button')
    assert.equal(await page.textContent('#info h2'), 'Oratoire Saint-Joseph')
    await page.keyboard.press('t')
    await page.click('#pause')
    await page.keyboard.press('ArrowRight')
    assert.equal(await page.textContent('#sceneName'), 'Mile End')
    await page.click('#visit')
    assert.equal(await page.textContent('#info h2'), 'Mile End')
    await page.click('#gallery')
    await page.click('#newer')
    await page.click('#goPhoto')
    assert.equal(await page.textContent('#info h2'), 'La Grande Roue')
    // Cast from each camera to the stop, allowing the target's own facade.
    const blocked = await page.evaluate(() => {
      const solid = scene.children.filter((m) => m.material === facade || m.material === surface)
      return sites
        .filter((s) => {
          if (!s.point) return false
          const eye = new T.Vector3(0, s.lift + 1.7, 0)
          const ray = new T.Raycaster(
            eye,
            s.point.clone().sub(eye).normalize(),
            18,
            eye.distanceTo(s.point) - 50,
          )
          return ray.intersectObjects(solid, false).length > 0
        })
        .map((s) => s.name)
    })
    assert.deepEqual(blocked, [])
    // Independently check the stadium sightline from the mapped cross, not the UI's own yaw.
    const stadium = await page.evaluate(() => {
      const s = sites.find((site) => site.name === 'Stade olympique')
      focusOn(s)
      return { range: Math.hypot(s.point.x, s.point.z), bearing: (s.angle * 180) / Math.PI }
    })
    assert.ok(stadium.range > 6000 && stadium.range < 6600)
    assert.ok(stadium.bearing > 24 && stadium.bearing < 30)
    await page.waitForFunction(() => document.getElementById('compass').textContent.includes('027°'))
    await page.click('#close')
    await page.keyboard.press('l')
    assert.equal(await page.getAttribute('#down', 'aria-pressed'), 'true')
    await page.keyboard.press('l')
    const heading = () => page.textContent('#compass')
    const before = await heading()
    await page.keyboard.down('d')
    await page.waitForFunction((old) => document.getElementById('compass').textContent !== old, before)
    await page.keyboard.up('d')
    await page.click('#places')
    const site = await page.textContent('#info h2')
    await page.click('#next')
    assert.notEqual(await page.textContent('#info h2'), site)
    await page.selectOption('#destinations', { label: 'Mile End' })
    await page.waitForFunction(() => document.getElementById('compass').textContent.includes('NW'))
    assert.equal(await page.textContent('#info h2'), 'Mile End')
    await page.click('#lang')
    assert.equal(await page.getAttribute('html', 'lang'), 'fr')
    await page.click('#close')
    await page.click('#dusk')
    await page.waitForFunction(() => night.value === 1)
    await page.click('#play')
    const station = await page.textContent('#tune')
    await page.click('#skip')
    assert.notEqual(await page.textContent('#tune'), station)
    await page.click('#play')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.evaluate(() => (location.hash = encodeURIComponent('Le Plateau')))
    await page.waitForFunction(() => document.querySelector('#info h2').textContent === 'Le Plateau')
    assert.equal(await page.evaluate(() => selected.lift), 0)
    await page.focus('#altitude')
    await page.keyboard.press('End')
    await page.waitForFunction(() => !selected && camera.position.y > 790)
    const tilt = await page.evaluate(() => camera.rotation.x)
    await page.dispatchEvent('canvas', 'wheel', { deltaY: -900 })
    await page.waitForFunction(() => zoom === 10)
    assert.equal(await page.evaluate(() => camera.rotation.x), tilt)
    await page.mouse.move(180, 360)
    await page.mouse.down()
    await page.mouse.move(300, 360)
    await page.mouse.up()
    assert.ok(await page.evaluate(() => camera.position.y > 790))
    await page.click('#sit')
    await page.waitForFunction(() => camera.position.y < 3)
    await page.click('#view')
    await page.click('#summit')
    assert.equal(await page.textContent('#info h2'), 'Croix du mont Royal')
    await page.click('#photo')
    await page.waitForSelector('dialog[open]')
    const download = page.waitForEvent('download')
    await page.click('#save')
    assert.equal(await (await download).failure(), null)
    await page.click('#back')
    assert.deepEqual(errors, [])
    console.log('Gallery, atlas, tour, walk, landmarks, French, night, radio, mobile and postcard passed.')
  } finally {
    await browser.close()
  }
}
test().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
