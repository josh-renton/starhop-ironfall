// Run after "node hop/build.mjs" with Chrome installed, or use --webkit
// with the matching Playwright WebKit browser installed.
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {chromium, webkit} from 'playwright-core'
import {host} from '../hop/online/server.mjs'
import {generate} from '../hop/levels.js'

async function until(test, message) {
  const deadline = Date.now() + 15000
  while (!test() && Date.now() < deadline) await wait(50)
  assert.ok(test(), message)
}

async function client(browser, url, id, errors) {
  const page = await browser.newPage({viewport: {width: 680, height: 440}})
  page.setDefaultTimeout(15000)
  const stats = {page, moves: 0, frames: 0}
  page.on('pageerror', error => errors.push('Player ' + id + ': ' + error.message))
  page.on('websocket', socket => {
    socket.on('framereceived', ({payload}) => {
      const msg = JSON.parse(payload)
      if (msg.type === 'room' && msg.phase === 'racing') stats.room = msg
      if (msg.type === 'frame') {
        stats.frames++
        stats.armor = msg.racers.find(r => r.id === 0)?.shield
      }
    })
    socket.on('framesent', ({payload}) => {
      const msg = JSON.parse(payload)
      if (msg.type === 'move') { stats.moves++; stats.last = msg }
    })
  })
  await page.addInitScript(() => {
    window.AudioContext = window.webkitAudioContext = undefined
    window.WebSocket = class extends WebSocket {
      constructor(...args) { super(...args); window.testSocket = this }
    }
  })
  await page.goto(url)
  await page.waitForSelector('#boot', {state: 'detached'})
  if (!id) await page.click('#multiplayer')
  await page.fill('#nickname', 'Test' + id)
  await page.click(id ? '#join' : '#create')
  await page.waitForSelector('#waiting')
  return stats
}

async function check(browser, url, mode) {
  const errors = []
  const owner = await client(browser, url, 0, errors)
  const invite = await owner.page.locator('#addr').inputValue()
  const players = [owner, await client(browser, invite, 1, errors), await client(browser, invite, 2, errors)]
  const page = owner.page
  await page.waitForFunction(() => document.querySelectorAll('#slots > div').length === 3)
  await page.click('[data-mode="' + mode + '"]')
  await page.waitForSelector('[data-mode="' + mode + '"][aria-pressed=true]')
  if (mode === 'coop') {
    // This course stocks armor before its first locked checkpoint.
    await page.click('[data-stage="7"]')
    await page.waitForSelector('[data-stage="7"].selected')
  }
  await page.click('#startRace')
  await until(() => players.every(p => p.moves >= 4), 'All three clients must enter play')

  // Script only the pickup on the local host. All three pages run the real bundle,
  // receive the shared state and render their remote players as usual.
  const {course, seed, tier, round} = owner.room
  const {items} = generate(course, 3, mode, {seed, tier})
  const i = items.findIndex(a => a.type === 'shield')
  const {p, dx, dz} = items[i]
  await page.evaluate(({last, pos, round, i}) => {
    for (const msg of [{...last, pos}, {type: 'item', round, i}, last])
      window.testSocket.send(JSON.stringify(msg))
  }, {last: owner.last, pos: [p.x + dx, p.y, p.z + dz], round, i})
  await until(() => players.every(p => p.armor > 0), 'Armor must reach all players')
  const before = players.map(s => ({...s}))
  try {
    await Promise.all(players.map(s => s.page.keyboard.down('w')))
    await until(() => errors.length || players.every((s, i) =>
      s.frames > before[i].frames && s.moves >= before[i].moves + 3 &&
      Math.abs(s.last.pos[2] - before[i].last.pos[2]) > .1
    ), 'All clients must continue sending movement after armor pickup')
    assert.deepEqual(errors, [])
    console.log('Passed three-player armor pickup and movement in ' + mode)
  } finally {
    await Promise.all(players.map(s => s.page.close()))
  }
}

const browser = process.argv.includes('--webkit')
  ? await webkit.launch()
  : await chromium.launch({channel: 'chrome', args: ['--mute-audio', '--enable-unsafe-swiftshader']})
try {
  const server = await host({online: false, address: '127.0.0.1', port: 0})
  try {
    for (const mode of ['battle', 'coop']) await check(browser, server.url, mode)
  } finally { await server.close() }
} finally { await browser.close() }
