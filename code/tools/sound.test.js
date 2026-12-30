import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync as read } from 'node:fs'
import { createHash } from 'node:crypto'
import { build } from 'esbuild'
import { resolve } from 'node:path'
const check = (file, sha) => assert.equal(createHash('sha256').update(read(file)).digest('hex'), sha, file)
test('the audio masters and player match the checked-in manifests', () => {
  const { samples } = JSON.parse(read('code/sounds/Sources.json'))
  for (const s of Object.values(samples)) check('code/sounds/' + s.path, s.sha256)
  const lock = JSON.parse(read('code/kit/sound.json'))
  for (const [file, sha] of Object.entries(lock.files)) check('code/kit/' + file, sha)
})
test('the three road directions match the projected painting, pause and fixed listening', async () => {
  const result = await build({
    entryPoints: ['code/sound.js'],
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
    alias: { three: resolve('code/vendor/three/build/three.module.js') },
  })
  const { parkSoundState } = await import(
    'data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64')
  )
  const frame = {
    t: 0,
    day: { key: '2027-08-05', noon: 0, sunrise: -21600000 },
    blue: 0,
    closing: 0,
    rain: 0,
    snow: 0,
    winter: 0,
    autumn: 0,
    clouds: 0,
  }
  const state = (t, moving, follow) =>
    parkSoundState(
      { frame: { ...frame, seconds: t }, admits: () => true, moving, turn: -0.5, zoom: 1.17 },
      follow
    )
  const seen = new Set()
  for (let t = 0; t < 90; t += 0.25) {
    const s = state(t, true, true)
    for (const car of s.cars) {
      if (Math.abs(car.eta) > 0.15) continue
      const i = Number(car.id.split('@')[0])
      seen.add(i)
      if (i < 5) assert(car.x < car.to)
      else if (i < 10) assert(car.x > car.to)
      else assert(car.to < car.x && car.x < 0)
    }
  }
  assert.equal(seen.size, 13)
  const sparse = {
    frame: { ...frame, seconds: 21 },
    admits: (type, id) => type === 'walk' && id < 3,
    moving: true,
    turn: 0,
    zoom: 1,
  }
  const quiet = parkSoundState(sparse, true)
  assert(quiet.activity.walkers <= 3)
  assert.equal(quiet.cars.length, 0)
  const empty = parkSoundState({ ...sparse, admits: () => false }, true)
  assert.equal(empty.activity.walkers, 0)
  assert.equal(empty.feet, 0)
  const street = { ...sparse, admits: () => true, viewport: { x: 0, y: 0, w: 0.12, h: 1 } }
  assert(parkSoundState(street, true).activity.walkers < parkSoundState(street, false).activity.walkers)
  for (let index = 0; index < 13; index++) {
    const pass = Array.from({ length: 90 }, (_, t) =>
      state(t, true, true).cars.find((c) => c.id.startsWith(index + '@') && Math.abs(c.eta) < 0.55)
    ).find(Boolean)
    assert(pass && pass.presence > 0, 'closest approach belongs in the picture')
  }
  assert.equal(state(3, false, true).cars.length, 0)
  assert.equal(state(3, true, false).turn, 0)
  assert.equal(state(3, true, false).zoom, 0)
  assert(state(3, true, true).zoom > 0.99)
})
