// Capture the gallery from the live scene, not illustrations or stock photos.
const { chromium } = require('playwright-core')
const { join } = require('node:path')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs')
async function capture() {
  const b = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  try {
    const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' })
    p.on('pageerror', console.error)
    p.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text().slice(-450))
    })
    await p.addInitScript(() => {
      window.requestAnimationFrame = () => 0
    })
    await p.goto(pathToFileURL(join(__dirname, 'index.html')).href + '?capture')
    await p.waitForFunction(() => typeof frame === 'function' && renderer.info.render.frame > 0, null, {
      polling: 150,
      timeout: 30000,
    })
    fs.mkdirSync(join(__dirname, 'photos'), { recursive: true })
    for (const [name, hour, bearing, tilt, fov, lift = 0, t = 5] of [
      ['cross', 0.58],
      ['old-port', 0.58, 92.2, 3, 5.2],
      ['north', 0, 330.7, 4.5, 5.1],
      ['oratoire', 0, 'Oratoire Saint-Joseph'],
      ['saint-viateur', 0, 'Mile End'],
      ['wheel', 0.58, 'La Grande Roue'],
      ['fireworks', 1, 'Pont Jacques-Cartier', 0, 0, 0, 12],
      ['beacon', 1, 115, 1.4, 10, 0, 12],
      ['bridge', 0.58, 65.2, 2.8, 8.6, 0, 4.8],
      ['plateau', 0, 26, 7.6, 5.2, 30],
      ['midnight', 1, undefined, 0, 0, 0, 12],
      ['deck', 0.58],
      ['portrait', 0.58],
    ]) {
      if (name === 'portrait') await p.setViewportSize({ width: 1080, height: 1920 })
      const images = await p.evaluate(
        ([hour, bearing, tilt, fov, height, t, name]) => {
          resize()
          transition = 0
          sitting = true
          dark = hour
          time.value = t
          frame()
          if (typeof bearing === 'string') {
            cut(shots.findIndex((s) => s[0] === bearing))
            filmCamera()
            lights(t)
            shot = -1
          } else if (name === 'deck') {
            angle = 111 * rad
            transition = 1
            sitting = false
            frame()
          } else if (Number.isFinite(bearing)) {
            pivot.visible = railing.visible = false
            camera.position.set(0, 1.7 + height, -8).applyAxisAngle(axis, -bearing * rad)
            camera.rotation.set(-tilt * rad, -bearing * rad, 0, 'YXZ')
            camera.fov = fov
            camera.near = 3
            camera.updateProjectionMatrix()
          }
          renderer.render(scene, camera)
          const small = document.createElement('canvas')
          small.width = 320
          small.height = 180
          const ctx = small.getContext('2d')
          ctx.imageSmoothingQuality = 'high'
          ctx.drawImage(canvas, 0, 0, 320, 180)
          return [canvas.toDataURL('image/jpeg', 0.94), small.toDataURL('image/jpeg', 0.86)]
        },
        [hour, bearing, tilt, fov, lift, t, name],
      )
      for (const i of [0, 1]) {
        if (i && !['north', 'bridge', 'old-port', 'beacon'].includes(name)) continue
        fs.writeFileSync(
          join(__dirname, 'photos', name + (i ? '-small' : '') + '.jpg'),
          Buffer.from(images[i].split(',')[1], 'base64'),
        )
      }
    }
  } finally {
    await b.close()
  }
}
capture().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
