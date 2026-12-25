import assert from 'node:assert/strict'
import {Game, CAPACITY, RESERVE, RESERVE_MAX, SCRAP_ROUNDS, SCRAP_EVERY, PUNCH, DROP, headshot, headPower, STAMINA, BREATH} from '../hop/game.js'
import {SAFE, CRATES, advance as horde, cache, swarmFrame, syncSwarm} from '../hop/survival.js'
import {createRoom} from '../hop/online/room.mjs'
import {courses, platformCount, generate} from '../hop/levels.js'
import {WEAPONS, SHIELD, RESPAWN} from '../hop/arsenal.js'
import {strike} from '../hop/duel.js'

// Use the real simulation with a fixed clock. Only rendering, sound and
// notifications are replaced. The driver uses the same controls as a player.
const cues = [], events = [], phases = []
const view = { load() {}, pulse() {}, spray() {} }
const sound = {
  setLevel() {},
  play(name) { cues.push(name) },
  setBoss(n) { if (phases.at(-1) !== n) phases.push(n) }
}
const game = new Game(view, sound, name => events.push(name))
const hz = 120, secondJump = Math.round(.4 * hz)
function frame() { game.step(1 / hz) }
function advance() {
  frame()
  if (game.delay) assert.fail(game.course.level.name + ' lost a life at ' + game.pos.toArray())
}
function start(level, run = {}) {
  game.release()
  game.load(level, false, 'solo', 1, 1, run)
  game.active = true
  cues.length = events.length = phases.length = 0
}

function lookAt(x, y, z) {
  const dx = x - game.pos.x, dz = z - game.pos.z
  const pitch = Math.atan2(y - game.pos.y - 1.95, Math.hypot(dx, dz))
  game.look(game.yaw - Math.atan2(-dx, -dz), game.pitch - pitch - game.tilt)
}

// Seconds the driver spends on one target before moving on.
let patience = 3.2
function clearPath(platform) {
  const floor = game.ground
  if (!floor) return
  // Shoot the lock before aiming through the gate. Use short bursts on
  // surfaces that move us sideways or disappear underneath us.
  const targets = game.course.foes.filter(f => f.p === platform && f !== game.boss)
  if (platform.switch) targets.unshift(platform.switch)
  for (const f of targets) {
    game.down.aim = true
    const budget = floor.crumble ? .58 : floor.gust || floor.belt ? .37 : patience
    // On steady ground, time spent changing magazines doesn't count as aiming.
    const steady = !floor.crumble && !floor.gust && !floor.belt
    let reloading = 0
    for (let i = 0; i < budget * hz + reloading && !f.dead && !f.gone; i++) {
      if (game.reload && steady && reloading < 1.2 * hz) reloading++
      game.down.fire = !f.closed
      if (floor.gust) game.keys.add(floor.gust > 0 ? 'KeyA' : 'KeyD')
      lookAt(f.x, f.y + (f.r ?? 0), f.z)
      advance()
    }
    game.release()
  }
}

function landingZ(p) {
  if (p.end) return p.z + 5.65
  if (p.spring) return p.z - .8
  // Land beyond the centre of a hazardous platform.
  if (p.spin || p.spikes || p.pulse || p.piston || p.swing || p.jet) return p.z - 1.6
  return p.z
}

function travel(target) {
  let jumpedAt = null
  for (let i = 0; i < hz * 5; i++) {
    const p = game.pos
    const z = landingZ(target)
    const dist = Math.hypot(target.x - p.x, z - p.z)
    const launched = target.spring && game.pad === target && game.squish
    if ((!target.spring && game.ground === target) || launched) {
      game.release()
      return
    }
    // Track the moving island, sprint over the gap and brake before landing.
    lookAt(target.x, target.y + 1, z)
    if (dist > .65) game.keys.add('KeyW')
    else game.keys.delete('KeyW')
    if (dist > 4) game.keys.add('ShiftLeft')
    else game.keys.delete('ShiftLeft')
    const from = game.ground
    // Lean into a crosswind instead of drifting off the edge before the jump.
    const wind = from?.gust || (Math.abs(p.z - (from ?? target).z) < 6 && game.below?.gust) || 0
    game.keys.delete('KeyA'); game.keys.delete('KeyD')
    if (wind) game.keys.add(wind > 0 ? 'KeyA' : 'KeyD')
    if (from && from !== target) {
      const nearEdge = Math.abs(p.x - from.x) > from.w / 2 - .7 ||
        Math.abs(p.z - from.z) > from.l / 2 - .7
      if (dist < 8.8 || nearEdge) {
        game.jump()
        jumpedAt = i
      }
    }
    if (jumpedAt !== null && i - jumpedAt === secondJump) game.jump()
    advance()
  }
  assert.fail('Stuck approaching island ' + target.i + ' at ' + game.pos.toArray())
}

function visit(target) {
  clearPath(target)
  // Clear a second landing from a safe perch before short hops onto hazards.
  const floor = game.ground
  const next = game.course.platforms[target.i+1]
  if (next && !next.end && !next.extra && floor &&
      !['crumble','belt','gust','swing','spin','piston','pulse','jet','spikes'].some(k=>floor[k])) {
    clearPath(next)
  }
  travel(target)
  clearPath(target)
  if (target.switch) assert.ok(target.switch.gone, 'Gate still closed on island ' + target.i)
  if (target.end) return
  for (const gem of game.course.items.filter(o => !o.got && o.type === 'gem')) {
    const reach = () => {
      for (let i = 0; i < hz && !gem.got; i++) {
        lookAt(gem.p.x + gem.dx, gem.p.y + 1, gem.p.z + gem.dz)
        game.keys.add('KeyW')
        advance()
      }
      game.release()
    }
    if (gem.p === target) reach()
    else if (gem.p.extra && Math.abs(gem.p.z - target.z) < 2) {
      travel(gem.p)
      reach()
      assert.ok(gem.got, 'Missed side crystal on island ' + gem.p.i)
      // Give a crumbling island time to reappear while we take the detour.
      if (target.crumble) {
        for (let i = 0; i < 2 * hz; i++) advance()
      }
      travel(target)
    }
  }
}

function dangerClose() {
  if (game.shots.some(o => o.pos.distanceTo(game.pos) < 4)) return true
  return game.zones.some(o => {
    if (o.type !== 'wave' || o.age < 0) return false
    const gap = Math.hypot(game.pos.x - o.x, game.pos.z - o.z) - o.radius
    return gap > 1.1 && gap < 3.3
  })
}

function fight() {
  const b = game.boss
  // The ammo economy has its own checks below; here the bot fights at full reserve.
  game.reserve = RESERVE_MAX
  let boostFrame = -1
  game.down.fire = game.down.aim = true
  for (let i = 0; i < hz * 30 && !b.dead; i++) {
    const orb = b.orbs.find(o => b.mask & (1 << o.orb))
    if (orb) lookAt(orb.x, orb.y, orb.z)
    else lookAt(b.x, b.y + b.r, b.z)

    // Keep strafing across the near side of the arena while aiming at the
    // rotating crystals. The virtual stick is relative to the camera.
    const strafeRate = !game.bossOnly && b.spec.kind === 'ember' ? 1.1 : !game.bossOnly && b.spec.kind === 'eclipse' ? 1.35 : 1.2
    const x = b.p.x + 4 * Math.sin(i / hz * strafeRate) - game.pos.x
    const z = b.p.z + 5.8 - game.pos.z
    const c = Math.cos(game.yaw), s = Math.sin(game.yaw)
    const length = Math.max(1, Math.hypot(x, z))
    game.stick.x = (x * c - z * s) / length
    game.stick.y = (z * c + x * s) / length

    // Double jump over a marked impact, single jump over a spreading wave.
    if (game.ground && game.zones.some(o => o.type === 'drop' && o.age < -.63 && o.age > -.74)) {
      game.jump()
      boostFrame = i + secondJump
    } else if (i === boostFrame) game.jump()
    else if (game.ground && dangerClose()) game.jump()
    advance()
  }
  game.release()
  assert.ok(b.dead, 'Failed to defeat ' + b.spec.name)
  assert.equal(b.mask, 0)
  const gate = game.course.goal
  for (let i = 0; i < hz * 4 && !game.won; i++) {
    lookAt(gate.x, gate.y + 1, gate.z)
    game.keys.add('KeyW')
    advance()
  }
  assert.ok(game.won)
}

// Fire continuously until empty. The magazine refills even after releasing.
start(0)
game.down.fire = true
for (let i = 0; i < hz * 5 && game.ammo; i++) frame()
game.release()
assert.equal(game.ammo, 0)
assert.equal(cues.filter(c => c === 'shoot').length, CAPACITY)
for (let i = 0; i < hz / 2; i++) frame()
assert.ok(game.reload > 0)
for (let i = 0; i < hz; i++) frame()
assert.equal(game.ammo, CAPACITY)
assert.equal(game.reload, 0)
assert.equal(cues.filter(c => c === 'reload').length, 1)

// Walk off the checkpoint island. Respawning must preserve collected loot.
start(0)
const post = game.course.checkpoint
for (const island of game.course.platforms.slice(1, post.i + 1)) visit(island)
assert.ok(game.post)
const {score, coins, gems} = game
lookAt(game.pos.x + 8, game.pos.y, game.pos.z)
game.keys.add('KeyW')
for (let i = 0; i < hz * 3 && !game.falls; i++) frame()
game.release()
assert.equal(game.falls, 1)
// The death screen holds for a moment before you come back.
assert.ok(game.delay > 1.5 && !cues.includes('respawn'))
for (let i = 0; i < 1.7 * hz; i++) frame()
assert.ok(cues.includes('respawn'))
assert.equal(game.ground, post)
assert.deepEqual([game.score, game.coins, game.gems], [score, coins, gems])
assert.deepEqual([game.heart, game.ammo], [3, CAPACITY])
console.log('Passed automatic reload and checkpoint recovery')

// One uninterrupted run per course, collecting every crystal and clearing
// every island. Route and enemy positions guide the simulated controls.
assert.equal(platformCount, 9)
assert.equal(courses.length, 12)
const islands = courses.slice(0, platformCount)
// Patrols return at the game's own pace.
for (const [index, course] of islands.entries()) {
  start(index)
  for (const island of game.course.platforms.slice(1, course.path.length)) visit(island)
  fight()
  assert.equal(game.falls, 0)
  assert.equal(game.gems, 3)
  assert.ok(game.coins > 0)
  assert.equal(game.pops, game.course.foes.reduce((n,f) => n + (f.generation || 0) + Number(!!f.dead), 0))
  assert.ok(game.course.foes.every(f => f.dead || f.generation), "every original patrol defeated")
  assert.deepEqual(phases, [1, 2, 3, 0])
  assert.equal(cues.filter(c => c === 'phase').length, 2)
  const ending = index === courses.length - 1 ? 'win' : 'clear'
  for (const cue of ['jump', 'spring', 'checkpoint', 'hit', 'danger', 'bossDown', ending]) {
    assert.ok(cues.includes(cue), course.name + ' missing sound ' + cue)
  }
  assert.equal(events.filter(e => e === 'finish').length, 1)
  console.log(course.name, game.gems, 'crystals,', game.coins, 'coins,', game.pops, 'pops, defeated', game.boss.spec.name)
}
// Rush retries start a fresh three-heart duel, with the clock still running.
game.load(8,true)
game.active = true
game.damage(game.boss)
game.die(false)
for(let i=0;i<1.7*hz;i++)frame()
assert.equal(game.boss.hp,game.boss.max)
assert.equal(game.heart,3)
assert.equal(game.ground,game.boss.p)
for (const index of islands.keys()){
  game.release()
  game.load(index,true)
  game.active = true
  fight()
  assert.equal(game.pops,1)
  assert.equal(game.falls,0)
}
console.log('Passed Boss Rush retries and all nine duels')

// A third death ends the attempt, even after reaching a checkpoint.
start(0)
game.post=true
game.respawn=game.course.checkpoint
for (let lives=2;lives>=0;lives--){
  if(lives===1) {
    for(let h=0;h<3;h++){game.iFrames=0;game.hurt()}
  }else game.die(true)
  for(let i=0;i<2*hz;i++)frame()
  assert.equal(game.lives,lives)
  assert.equal(game.out,lives===0)
  if(lives)assert.equal(game.ground,game.respawn)
}
game.die(true)
game.finish()
assert.equal(game.heart,0)
assert.equal(game.won,false)
assert.equal(events.filter(x=>x==='over').length,1)
start(0)
assert.equal(game.lives,3)
assert.equal(game.post,false)
console.log('Passed three-life limit and clean restart')

// Power-ups: every course and the battle arena stock a shield and all three weapons.
for (const [index, course] of courses.entries()) {
  start(index)
  const stock = game.course.items.filter(a => a.power)
  for (const kind of ['shield', 'scatter', 'lance', 'rocket'])
    assert.ok(stock.some(a => a.type === kind), course.name + ' has no ' + kind)
  for (const a of stock) assert.ok(Math.abs(a.dx) < a.p.w / 2 && Math.abs(a.dz) < a.p.l / 2, course.name + ' pickup off its island')
  assert.ok(stock.some(a => a.arena && a.p.end), course.name + ' arena has no pickups')
}
game.load(7, false, 'battle', 2, 1)
assert.deepEqual([...new Set(game.course.items.map(a => a.type))].sort(), ['lance', 'rocket', 'scatter', 'shield'])
game.load(4, true)
assert.ok(game.course.items.length >= 2 && game.course.items.every(a => a.power && a.p === game.boss.p))

start(0)
for (const gate of game.course.gates) gate.guard.dead = true
function grab(type) {
  const a = game.course.items.find(x => x.type === type)
  game.pos.set(a.p.x + a.dx, a.p.y, a.p.z + a.dz)
  game.vel.set(0, 0, 0); game.ground = a.p; game.lastFloor = a.p.y
  frame()
  assert.ok(a.got, type + ' was not collected')
  return a
}
const shield = grab('shield')
assert.equal(game.shield, SHIELD)
assert.ok(cues.includes('powerup'))
for (let i = 0; i < SHIELD; i++) { game.iFrames = 0; assert.equal(game.hurt(), false) }
assert.deepEqual([game.shield, game.heart], [0, 3])
game.iFrames = 0; game.hurt()
assert.equal(game.heart, 2)
assert.ok(shield.back > game.time)
game.pos.set(0, 0, 0); game.ground = game.course.platforms[0]; game.lastFloor = 0
game.time = shield.back; frame()
assert.equal(shield.got, false, 'shield pickup should respawn')

// Splash Scatter: up close, the pellets stack up to the five-damage cap.
grab('scatter')
assert.equal(game.weapon, 1, 'a new weapon is equipped on pickup')
for (let i = 0; i < hz * .4; i++) frame()
const foe = game.course.foes.find(f => f.kind === 'sprout' || f.kind === 'bee')
function faceFoe(distance) {
  game.pos.set(foe.x, foe.p.y, foe.z + distance); game.ground = foe.p; game.lastFloor = foe.p.y
  game.vel.set(0, 0, 0); game.cool = 0; game.iFrames = 9
  lookAt(foe.x, foe.y + foe.r, foe.z)
}
foe.hp = foe.max = 12
faceFoe(3)
game.fire()
assert.equal(foe.hp, 12 - WEAPONS[1].cap)
assert.equal(game.stock.scatter, WEAPONS[1].give - 1)

// Star Lance: three damage per bolt and it cuts through closed shells.
grab('lance')
for (let i = 0; i < hz * .4; i++) frame()
assert.equal(game.weapon, 2)
foe.hp = 12
faceFoe(9)
foe.closed = true
game.damage(foe)
assert.equal(foe.hp, 12, 'closed creatures shrug off bubbles')
game.fire()
assert.equal(foe.hp, 12 - WEAPONS[2].power)
foe.closed = false

// Fizz Rocket: splash damage, and a blast at your feet launches you upward.
grab('rocket')
for (let i = 0; i < hz * .4; i++) frame()
assert.equal(game.weapon, 3)
foe.hp = 12
faceFoe(6)
game.fire()
for (let i = 0; i < hz && game.rockets.length; i++) frame()
assert.ok(foe.hp <= 12 - WEAPONS[3].power, 'rocket splash missed')
assert.ok(cues.includes('boom'))
const floor = game.course.platforms[1]
game.pos.set(floor.x, floor.y, floor.z); game.ground = floor; game.lastFloor = floor.y
game.vel.set(0, 0, 0); game.cool = 0
lookAt(floor.x, floor.y - 6, floor.z - .2)
const hearts = game.heart
game.fire()
let peak = 0
for (let i = 0; i < hz / 3; i++) { frame(); peak = Math.max(peak, game.vel.y) }
assert.ok(peak > 11, 'rocket jump only reached ' + peak)
assert.equal(game.heart, hearts)

// Switching: 1–4 pick owned weapons, Q returns to the last one, empty weapons fall back.
game.cool = 0
assert.equal(game.select(0), true)
for (let i = 0; i < hz * .4; i++) frame()
game.quick()
assert.equal(game.weapon, 3)
for (let i = 0; i < hz * .4; i++) frame()
game.stock.rocket = 1; game.cool = 0
game.fire()
for (let i = 0; i < hz * 1.2; i++) frame()
assert.equal(game.weapon, 0, 'empty weapon should switch back to the blaster')
assert.equal(game.owned(3), false)

// Losing a life drops special weapons and the shield. Their pickups return.
grab('scatter'); game.shield = 2
game.iFrames = 9
game.die(true)
for (let i = 0; i < 2 * hz; i++) frame()
assert.deepEqual([game.weapon, game.shield, game.stock.scatter, game.stock.lance], [0, 0, 0, 0])
assert.ok(game.course.items.filter(a => a.power).every(a => !a.got))
assert.equal(strike({hp: 12, max: 12}, false, -1, 99).valueOf(), true)
const capped = {hp: 12, max: 12}; strike(capped, false, -1, 99)
assert.equal(capped.hp, 7, 'shared damage rule caps weapon power at five')
// Wi-Fi play: touching a pickup only claims it. The reward waits for the host.
start(0)
const claims = []
game.net = {item: a => claims.push(a), targets: () => [], lost() {}, shieldTurn: () => false, blast() {}, damage() {}}
const coin = game.course.items.find(a => a.type === 'coin')
game.pos.set(coin.p.x + coin.dx, coin.p.y, coin.p.z + coin.dz); game.ground = coin.p
frame(); frame()
assert.deepEqual([claims.length, game.coins, coin.got], [1, 0, undefined])
assert.ok(coin.pending)
game.take(coin)
assert.deepEqual([game.coins, coin.got, coin.pending], [1, true, 0])
const spare = game.course.items.find(a => a.power)
spare.got = true; spare.back = 0
game.iFrames = 0; game.die(true)
for (let i = 0; i < 2 * hz; i++) frame()
assert.equal(spare.got, true, 'shared pickups do not reset when one player respawns')
game.net = null
console.log('Passed pickups, shields, four weapons, rocket jumps and loadout reset')

// Limited rifle ammo: the reserve drains, runs dry, and pickups top it up.
game.load(0)
game.active = true
assert.equal(game.reserve, RESERVE)
game.reserve = 0; game.ammo = 0; game.cool = 0
game.fire(); for (let i = 0; i < hz * 2; i++) frame()
assert.equal(game.ammo, 0, 'no reload without reserve rounds')
const scrap = game.course.items.filter(a => a.type === 'coin').slice(0, SCRAP_EVERY)
for (const a of scrap.slice(0, -1)) game.take(a)
assert.equal(game.reserve, 0, 'single scrap pieces give no rounds')
game.take(scrap.at(-1))
assert.equal(game.reserve, SCRAP_ROUNDS)
for (let i = 0; i < hz * 2; i++) frame()
assert.deepEqual([game.ammo, game.reserve], [SCRAP_ROUNDS, 0])
game.reserve = RESERVE; game.ammo = 4; game.refill(true)
for (let i = 0; i < hz * 2; i++) frame()
assert.deepEqual([game.ammo, game.reserve], [CAPACITY, RESERVE - (CAPACITY - 4)])
// Bone dry: the fire button swings the rifle butt for close-range damage.
game.ammo = game.reserve = 0; game.cool = 0
const brute = game.course.foes.find(f => f.kind === 'sprout' || f.kind === 'bee')
brute.dead = false; brute.hp = brute.max = 5; brute.closed = false
game.pos.set(brute.x, brute.y + brute.r - 1.7, brute.z + 1.6)
game.yaw = 0; game.pitch = 0; game.tilt = 0
game.fire()
assert.equal(brute.hp, 5 - PUNCH.power, 'punch lands')
assert.ok(game.bash > 0 && game.cool > 0)
game.cool = 0; game.pos.z += 6; game.fire()
assert.equal(brute.hp, 5 - PUNCH.power, 'punch has short reach')
// Arenas resupply: arriving tops the reserve up, and a dry rifle gets a magazine drop.
game.load(0, true)
game.active = true
assert.equal(game.respawn, game.boss.p)
game.ammo = game.reserve = 0; game.drop = 0
for (let i = 0; i < hz * (DROP + .5); i++) { game.iFrames = 9; frame() }
assert.ok(game.ammo + game.reserve >= CAPACITY, 'ammo drop in a dry boss fight')
console.log('Passed limited rifle ammo, refills, melee punch and arena ammo drops')
{
  // Adrenaline is about speed. It never adds rounds, and every shot still spends one.
  game.load(0,false,'zombies',1,1,{map:1});game.active=true
  const c=game.course,h=c.horde
  h.left=0;h.wait=1e9;h.rest=true;game.iFrames=1e9
  const total=()=>game.ammo+game.reserve
  const kill=()=>{
    const f=c.foes.find(f=>f.type===0);Object.assign(f,{hp:1,dead:false,generation:f.generation+1,x:20,y:0,z:-25});game.damage(f)
  }
  game.ammo=4;game.reserve=30;game.chain=0;game.chainTimer=0
  kill();kill();assert.equal(game.rush,0)
  kill()
  assert.ok(game.rush>5.9,'three quick kills start Adrenaline')
  assert.deepEqual([game.ammo,total()],[CAPACITY,34+9],'an instant reload from the reserve, plus three rounds a kill')
  const before=total();game.yaw=Math.PI
  game.down.fire=true
  let shots=0,last=game.ammo,time=0
  while(game.ammo&&time<4){frame();time+=1/hz;if(game.ammo<last)shots++;last=game.ammo;assert.ok(game.ammo<=CAPACITY)}
  game.down.fire=false
  assert.equal(shots,CAPACITY,'the magazine empties one round at a time')
  assert.equal(total(),before-CAPACITY)
  assert.ok(time<18*.142-.3,'and faster than usual: '+time.toFixed(2)+'s')
  let wait=0;while(!game.ammo&&wait<2){frame();wait+=1/hz}
  assert.ok(game.rush>0&&wait<.65,'reloads at twice the speed: '+wait.toFixed(2)+'s')
  assert.equal(total(),before-CAPACITY)
  game.stock.lance=5;game.select(2);for(let i=0;i<hz&&game.swap;i++)frame()
  game.rush=3;game.down.fire=true;for(let i=0;i<hz&&game.stock.lance===5;i++)frame();game.down.fire=false
  assert.equal(game.stock.lance,4,'special weapons spend their ammo too')
  console.log('Passed Adrenaline: faster shots and reloads, no free ammo')
}

// A campaign run on random maps: every course reshaped by its own seed, the
// threat tier rising and the loadout carried from course to course.
const plain = generate(0)
let changed = 0
for (const seed of [7, 99, 4242]) {
  const a = generate(0, 1, 'solo', {seed}), b = generate(0, 1, 'solo', {seed})
  assert.deepEqual(a.platforms.map(p => [p.x, p.y, p.z, p.w, p.l]), b.platforms.map(p => [p.x, p.y, p.z, p.w, p.l]), 'same seed, same map')
  changed += a.platforms.some((p, i) => plain.platforms[i] && Math.abs(p.x - plain.platforms[i].x) > .05)
}
assert.equal(changed, 3, 'seeds reshape the course')
// Pickups move with the seed too: scrap patterns, crystal spots and weapon spots.
const spot = w => w.items.map(a => a.type + a.p.i + ':' + a.dx.toFixed(2) + ',' + a.dz.toFixed(2)).join(' ')
assert.equal(spot(generate(3, 1, 'solo', {seed: 5})), spot(generate(3, 1, 'solo', {seed: 5})), 'same seed, same pickups')
const layouts = new Set([5, 6, 7, 8].map(seed => spot(generate(3, 1, 'solo', {seed}))))
assert.equal(layouts.size, 4, 'each seed places pickups differently')
const moved = [5, 6, 7, 8, 9, 10].filter(seed => {
  const w = generate(3, 1, 'solo', {seed})
  return w.items.filter(a => a.type === 'gem').some((a, k) => a.p.i !== courses[3].gems[k][0])
}).length
assert.ok(moved >= 4, 'crystals usually move to new spots')
const tough = generate(4, 1, 'solo', {tier: 5})
assert.ok(tough.boss.max > generate(4).boss.max, 'threat raises boss health')
// These routes were timed with a shorter look at each target.
patience = 2.4
for (const seed of [31337, 8086, 2718]) {
  let carry = null
  for (const [index, course] of islands.entries()) {
    // This run checks the reshaped maps can be crossed and finished; the bot's
    // dodging is not under test, so only falls count against it.
    start(index, {seed: seed + index, tier: index, carry})
    game.hurt = () => false
    if (carry) assert.equal(game.stock.rocket, carry.stock.rocket, 'loadout carried')
    for (const island of game.course.platforms.slice(1, course.path.length)) visit(island)
    fight()
    delete game.hurt
    assert.equal(game.falls, 0, course.name + ' seed ' + (seed + index) + ' fell')
    assert.equal(game.gems, 3, course.name + ' seed ' + (seed + index) + ' crystals ' +
      game.course.items.filter(o => o.type === 'gem' && !o.got).map(o => o.p.i))
    const alive = game.course.foes.filter(f => !f.dead).map(f => f.kind + '@' + f.p.i + ' hp' + f.hp)
    // Tougher foes can outlast the bot's short bursts; gate keepers and the boss must fall.
    assert.ok(game.course.gates.every(g => g.guard.dead), course.name + ' seed ' + (seed + index) + ' left ' + alive)
    assert.equal(events.filter(e => e === 'finish').length, 1)
    game.stock.rocket = Math.max(1, game.stock.rocket)
    carry = game.loadout()
  }
  console.log('Passed random campaign run, seed', seed)
}

// Closed rails block even the inflated aim-assist volume of a nearby target.
// Opening the gate must immediately allow the very same shot.
for (const weapon of [0,1,2,3]) {
  start(0)
  const c = game.course, gate = c.gates[0], p = gate.p
  const z = p.z - 2.53
  const enemy = {x:p.x, y:p.y+1, z:z-.54, kind:'bee', r:.95, hp:20, max:20}
  c.foes = [enemy]
  game.pos.set(p.x,p.y,z+1.6)
  game.pitch = game.yaw = 0
  game.weapon = weapon
  if (weapon) game.stock[WEAPONS[weapon].id] = 3
  const attack = () => {
    game.cool = 0
    game.fire()
    game.flyRockets(.16)
  }
  attack()
  assert.equal(enemy.hp,20,WEAPONS[weapon].name+' went through a closed rail')
  gate.guard.dead = true
  c.coop = true
  attack()
  assert.equal(enemy.hp,20,'unlinked co-op gate must still block shots')
  gate.linked = true
  attack()
  assert.ok(enemy.hp<20,WEAPONS[weapon].name+' missed through an open rail')
}
{
  const {blocked} = await import('../hop/solids.js')
  start(0)
  const c = game.course, g = c.goal
  const across = (p,dx=0) => blocked(c,{x:p.x+dx,y:p.y+1.5,z:p.z+2},{x:p.x+dx,y:p.y+1.5,z:p.z-2})
  assert.ok(across(g))
  c.boss.dead = true
  assert.ok(!across(g))
  assert.ok(across(g,2.6),'gate posts remain solid')
  const press = {x:0,y:0,z:10,w:6,l:4,piston:true,lower:1}
  c.platforms.push(press)
  assert.ok(across(press))
  press.lower = 3.96
  assert.ok(!across(press))
  const panel = {p:press,x:0,y:2,z:10.55,lock:true}
  c.blocks.push(panel)
  assert.ok(across(press,1.6))
  const pos=game.pos.clone().set(1.6,1,8)
  game.shots=[{pos,v:pos.clone().set(0,0,30),life:2}]
  game.active=false
  game.patrol(.15)
  assert.equal(game.shots.length,0,'enemy projectile skipped thin gate')
  panel.gone=true
  assert.ok(!across(press,1.6))
}
console.log('Passed all weapons, blast cover, enemy shots, pressure doors, checkpoint and boss gates')

for (const mode of ['solo','coop','race']) {
  const {reinforce} = await import('../hop/creatures.js')
  const c = generate(0,1,mode)
  const guard=c.gates[0].guard
  for(const f of c.foes){f.dead=true;f.hp=0}
  // None before 25 seconds, then one every 16 seconds for a lone soldier.
  assert.ok(!reinforce(c,24.9,[{x:0,z:0}]),'no reinforcements in the first 25 seconds')
  for(const time of [25,41,57]){
    assert.ok(!reinforce(c,time-.5,[{x:0,z:0}])||time===25,'reinforcements wait out the gap')
    const data=reinforce(c,time,[{x:0,z:0}])
    assert.ok(data)
    const f=c.foes[data[0]]
    assert.ok(f.hp&&!f.dead&&f!==guard&&f!==c.boss)
    f.dead=true;f.hp=0
  }
  assert.ok(guard.dead&&c.boss.dead)
}

// Every spawn uses the same jump impulses and permits exactly one midair boost.
function checkJumps(){
  game.active=true
  game.jump()
  for(let i=0;i<secondJump;i++)frame()
  assert.ok(game.pos.y>2&&!game.ground)
  game.jump()
  for(let i=0;i<secondJump;i++)frame()
  assert.ok(game.pos.y>3.75&&!game.spare)
  game.jump()
  frame()
  assert.ok(game.vel.y<0,'third jump should not launch')
  for(let i=0;i<hz;i++)frame()
  assert.ok(game.ground&&game.spare)
}
for(const index of courses.keys()){
  start(index)
  checkJumps()
}
game.load(0,false,'battle')
checkJumps()
for(const map of [1,2]){
  for(const mode of ['battle','zombies']){
    game.load(0,false,mode,1,1,{map})
    checkJumps()
    game.stock.rocket=2;game.weapon=3;game.pitch=-1.4
    game.fire()
    for(let i=0;i<hz/2;i++)frame()
    assert.ok(game.pos.y>3,'rocket jump disabled')
    assert.ok(game.course.platforms.every(p=>!p.spring))
    for(const a of game.course.items)assert.ok(!game.course.platforms.some(p=>p.cover&&
      Math.abs(p.x-a.dx)<p.w/2+.25&&Math.abs(p.z-a.dz)<p.l/2+.25),'unreachable pickup')
  }
  game.load(0,false,'zombies',1,1,{map});game.active=true
  const c=game.course
  game.heart=1;game.reserve=0
  for(let i=0;i<16*hz&&game.wave===1;i++){
    frame()
    for(const f of c.foes)if(!f.dead)game.damage(f,false,null,-1,5)
  }
  assert.equal(game.wave,2)
  assert.equal(c.horde.kills,9)
  // No free refill between waves: supplies only come by airdrop.
  assert.equal(game.heart,1)
  assert.equal(game.reserve,3*c.horde.kills,'only the three rounds each kill pays')
  for(let i=0;i<65*hz&&!game.out;i++)frame()
  assert.ok(game.out&&game.lives===0,'zombies must find an idle player and end the run')
  assert.ok(c.foes.some(f=>f.type===2&&f.hp))
  assert.equal(c.foes.length,33)
}
{
  // A fast, untouched clear earns a gold airdrop: three crates that parachute
  // in, land, and are opened by walking up to them.
  game.load(0,false,'zombies',1,1,{map:1});game.active=true
  const c=game.course
  assert.ok(!c.items.some(a=>a.power),'weapons and armor only come by airdrop')
  game.heart=1;game.shield=0;game.reserve=0;game.iFrames=1e9
  for(let i=0;i<2*hz&&!c.horde.rest;i++){
    frame()
    for(const f of c.foes)if(!f.dead)game.damage(f,false,null,-1,5)
    if(c.horde.left)c.horde.wait=0
  }
  c.horde.clock=Math.min(c.horde.clock,1)
  for(let i=0;i<hz*.2&&!c.horde.rest;i++)frame()
  assert.ok(c.horde.rest,'wave should be cleared')
  const crates=c.items.filter(a=>a.drop&&!a.got)
  assert.equal(c.horde.grade,3)
  assert.equal(crates.length,3)
  assert.ok(crates.every(a=>a.h>10),'crates start high in the sky')
  for(const a of crates){
    assert.ok(Math.abs(a.dx)<=21&&Math.abs(a.dz)<=26)
    assert.ok(!c.platforms.some(q=>q.cover&&Math.abs(q.x-a.dx)<q.w/2+1&&Math.abs(q.z-a.dz)<q.l/2+1),'crate landed on a block')
  }
  for(let i=0;i<10*hz&&crates.some(a=>a.h>1.06);i++){frame();for(const f of c.foes)if(!f.dead)game.damage(f,false,null,-1,5)}
  assert.ok(crates.every(a=>a.h<=1.06),'crates land')
  for(const a of crates){
    game.pos.set(a.dx,0,a.dz);game.vel.set(0,0,0);frame()
    assert.ok(a.got,'walking into a crate opens it')
  }
  assert.equal(game.heart,3)
  assert.equal(game.shield,SHIELD)
  assert.ok(game.stock.rocket>0||game.stock.lance>0)
  console.log('Passed zombie airdrops: wave grade, parachute fall and crate rewards')
}
{
  // A health crate is only used up by someone who is hurt. Everything else opens as usual.
  game.load(0,false,'zombies',1,1,{map:1});game.active=true
  const c=game.course,h=c.horde,said=[],event=game.event
  h.left=0;h.wait=1e9;h.rest=true;game.iFrames=1e9
  game.event=(name,...rest)=>{if(name==='notice')said.push(rest[0]);event(name,...rest)}
  const put=(kind,amount,x,z)=>Object.assign(c.items.find(a=>a.drop&&a.got),{kind:CRATES.indexOf(kind),amount,dx:x,dz:z,h:1.05,floor:1.05,got:false,serial:++h.drops})
  const stand=a=>{game.pos.set(a.dx,0,a.dz);game.vel.set(0,0,0);frame()}
  const small=put('health',1,-3,16),big=put('health',3,3,16),ammo=put('ammo',24,0,12)
  for(let i=0;i<3*hz;i++)stand(small)
  assert.ok(!small.got,'full hearts leave the crate alone')
  assert.equal(said.filter(t=>/Hearts full/.test(t)).length,1,'and it says why, once')
  stand(ammo);assert.ok(ammo.got,'other crates still open at full hearts')
  game.heart=2;stand(small)
  assert.ok(small.got&&game.heart===3,'one lost heart is enough to use it')
  stand(big);assert.ok(!big.got,'the next one waits again')
  game.heart=1;stand(big);assert.ok(big.got&&game.heart===3)
  game.event=event
  console.log('Passed health crates: saved until someone is hurt')
}
{
  // Crates nobody opens stay for good. Ten gold drops leave thirty on the ground,
  // each where it landed, and a late joiner sees every one of them.
  for(const map of [1,2]){
    const c=generate(0,2,'zombies',{map}),h=c.horde,team=[{id:0,x:0,y:0,z:16}],landed=new Map()
    const waiting=()=>c.items.filter(a=>a.drop&&!a.got)
    for(let n=1;n<=10;n++){
      h.left=0;h.rest=false;h.clock=1;h.touches=0;h.wait=0
      for(const f of c.foes){f.hp=0;f.dead=true}
      horde(c,1/30,team)
      assert.equal(h.dropped,3)
      if(n===4)cache(c,{x:3,y:0,z:3},{scatter:4})
      for(let i=0;i<8*30;i++){h.wait=9;horde(c,1/30,team)}
      assert.equal(waiting().length,3*n+(n>=4?1:0),'drop '+n+' keeps every earlier crate')
      for(const a of waiting()){
        const was=landed.get(a.serial),now=[a.kind,a.amount,a.dx,a.dz]
        if(was)assert.deepEqual(now,was,'an old crate stays put')
        else{
          assert.ok(!c.platforms.some(q=>q.cover&&Math.abs(q.x-a.dx)<q.w/2+1&&Math.abs(q.z-a.dz)<q.l/2+1)||a.cache)
          for(const b of waiting())if(b!==a&&!b.cache&&!a.cache)assert.ok(Math.hypot(a.dx-b.dx,a.dz-b.dz)>1.9,'crates never overlap')
          landed.set(a.serial,now)
        }
      }
    }
    // An opened crate's place is reused, without touching the others.
    const total=c.items.length,opened=waiting()[5]
    opened.got=true
    cache(c,{x:-3,y:0,z:-3},{lance:9})
    assert.equal(c.items.length,total,'an opened crate is reused')
    assert.equal(waiting().length,31)
    const late=generate(0,2,'zombies',{map})
    syncSwarm(late,JSON.parse(JSON.stringify(swarmFrame(c))))
    assert.deepEqual(late.items.filter(a=>!a.got).map(a=>[a.serial,a.kind]),waiting().map(a=>[a.serial,a.kind]))
  }
  console.log('Passed permanent crates: ten uncollected airdrops, dropped weapons and late joiners')
}
{
  // Dying leaves your special weapons in a crate where you fell, up on a block
  // if that is where you were. The next life can walk back and pick them up.
  game.load(0,false,'zombies',1,1,{map:1})
  const c=game.course,block=c.platforms.find(q=>q.cover&&!q.edge)
  game.active=true;game.lives=3
  Object.assign(game.stock,{scatter:6,lance:0,rocket:3});game.shield=0
  game.pos.set(block.x,block.y,block.z);game.iFrames=0;game.heart=1
  game.hurt(5)
  const crate=c.items.find(a=>a.cache&&!a.got)
  assert.ok(crate,'weapons crate dropped')
  assert.ok(Math.abs(crate.h-crate.floor)<1e-9&&Math.abs(crate.floor-(block.y+1.05))<1e-6,'crate sits on the block')
  for(let i=0;i<4*hz&&game.delay;i++)frame()
  assert.deepEqual([game.stock.scatter,game.stock.rocket],[0,0])
  game.pos.set(crate.dx,block.y,crate.dz);game.vel.set(0,0,0);frame()
  assert.ok(crate.got,'walking into the crate recovers it')
  assert.deepEqual([game.stock.scatter,game.stock.lance,game.stock.rocket],[6,0,3])
  console.log('Passed zombie weapon crates left where a player falls')
}
{
  // The new dead and the boss. Each test sets up one zombie in the open near
  // a player who stands still, with nothing else spawning.
  const setup=()=>{
    game.load(0,false,'zombies',1,1,{map:1});game.active=true
    const c=game.course,h=c.horde
    h.left=0;h.wait=1e9;h.rest=false
    Object.assign(game,{heart:3,shield:0,iFrames:0,lives:3})
    game.pos.set(1,0,16);game.vel.set(0,0,0);game.yaw=0
    return c
  }
  const place=(c,type,x,z,hp)=>{
    const f=c.foes.find(f=>f.type===type&&!f.hp)
    Object.assign(f,{x,z,y:0,vy:0,hp:hp??f.r,max:hp??2,dead:false,generation:++c.horde.serial,climb:0,wall:null,
      routeTime:0,flash:0,charge:0,fuse:0,slam:0,rest:0,spit:.5,yaw:0})
    return f
  }
  // A spitter keeps its distance and lobs acid that costs a heart. An arrow
  // points back to it.
  let c=setup()
  const spitter=place(c,3,1,7,3)
  for(let i=0;i<3*hz&&game.heart===3;i++)frame()
  assert.equal(game.heart,2,'acid should cost a heart')
  assert.ok(Math.hypot(spitter.x-1,spitter.z-16)>5,'a spitter stays at range')
  const t=game.threats.at(-1)
  assert.ok(t&&Math.abs(t.x-spitter.x)<1.5&&t.z<12,'the arrow points back at the spitter')
  // An exploder that reaches you swells, then bursts: two hearts up close,
  // and it tears apart the walker standing next to it.
  c=setup()
  const bomb=place(c,4,1,14.6,2),walker=place(c,0,2.6,13.4,2)
  for(let i=0;i<2*hz&&!bomb.dead;i++)frame()
  assert.ok(bomb.dead&&c.horde.blasts.length,'the exploder bursts')
  assert.ok(walker.dead,'the blast kills the walker beside it')
  for(let i=0;i<hz*.2;i++)frame()
  assert.equal(game.heart,1,'a close burst costs two hearts')
  // Shooting an exploder sets it off too, catching the horde around it.
  c=setup()
  const far=place(c,4,1,4,2),near=place(c,1,2,3,2)
  game.damage(far,false,null,-1,5)
  assert.ok(far.dead&&near.dead,'a shot exploder takes its neighbours with it')
  for(let i=0;i<hz*.2;i++)frame()
  assert.equal(game.heart,3,'a distant burst does not reach you')
  // Every fifth wave brings an Abomination with half the escort. Beating it
  // always calls in a gold airdrop.
  c=setup()
  const h=c.horde
  Object.assign(h,{wave:4,left:0,wait:0,rest:false})
  game.iFrames=1e9
  for(let i=0;i<12*hz&&!c.foes.some(f=>f.type===5&&f.hp);i++){
    frame();if(h.left)h.wait=0
    for(const f of c.foes)if(f.hp&&f.type!==5&&Math.hypot(f.x-1,f.z-16)<30)game.damage(f,false,null,-1,5)
  }
  const boss=c.foes.find(f=>f.type===5&&f.hp)
  assert.equal(h.wave,5)
  assert.ok(boss&&boss.hp===40,'the boss arrives with forty health')
  assert.equal(h.left+c.foes.filter(f=>f.hp).length<=10,true,'a boss wave has half the escort')
  assert.ok(cues.includes('roar'))
  // Its slam hits anyone on the ground beside it.
  game.iFrames=0;game.heart=3;game.pos.set(boss.x+3,0,boss.z);game.vel.set(0,0,0);boss.rest=0
  for(let i=0;i<2*hz&&game.heart===3;i++){game.pos.set(boss.x+3,0,boss.z);frame()}
  assert.equal(game.heart,1,'the ground slam costs two hearts')
  game.iFrames=1e9
  for(let i=0;i<30*hz&&!h.rest;i++){
    frame();if(h.left)h.wait=0
    for(const f of c.foes)if(f.hp)game.damage(f,false,null,-1,5)
  }
  assert.ok(h.rest&&h.grade===3&&h.dropped===3,'beating the boss earns a gold airdrop')
  console.log('Passed spitters, exploders, boss waves and hit direction arrows')

  // Headshots. The line of fire has to cross the head, not just the enlarged
  // target around it, and a near miss over the top is still only a body hit.
  const eye={x:0,y:1.95,z:0},at=(x,y,z)=>({x,y,z})
  const rifleman={kind:'rifleman',soldier:true,x:0,y:0,z:-12},officer={...rifleman,kind:'officer',keeper:true}
  assert.ok(headshot(rifleman,eye,at(0,1.7,-11)),'level shot at a soldier\'s head')
  assert.ok(!headshot(rifleman,eye,at(0,1.05,-11)),'chest shot')
  assert.ok(!headshot(rifleman,eye,at(0,2.7,-11)),'over the helmet')
  assert.ok(!headshot(rifleman,eye,at(.9,1.7,-11)),'beside the head')
  assert.ok(!headshot(officer,eye,at(0,1.5,-11)),'an officer is taller')
  assert.ok(headshot({player:2},eye,at(0,1.8,-11),{x:0,y:0,z:-12}),'another player\'s head')
  assert.ok(!headshot({kind:'hare',x:0,y:0,z:-12,r:.69},eye,at(0,1.4,-11)),'creatures have no weak spot')
  // From up on a block, a shot down into the chest is not a headshot.
  assert.ok(!headshot({kind:'zombie',type:0,x:0,y:0,z:-8},at(0,5.35,0),at(0,1.2,-8)))
  assert.equal(headPower({kind:'zombie',type:0},1),3)
  assert.equal(headPower({kind:'zombie',type:5},1),2,'the boss only takes double')
  assert.equal(headPower({kind:'zombie',type:2},3),5,'never more than 5 from one hit')
  // In play: one rifle round to the head drops a walker that takes three to the body.
  c=setup()
  const aim=(f,y)=>{lookAt(f.x,y,f.z);game.cool=0;game.swap=0;game.ammo=CAPACITY;game.shoot()}
  const body=place(c,0,1,8,3)
  cues.length=0;aim(body,1.05)
  assert.equal(body.hp,2,'a body shot does 1');assert.ok(!cues.includes('headshot'))
  aim(body,1.68)
  assert.ok(body.dead,'a headshot does 3');assert.ok(cues.includes('headshot')&&game.headHit>0)
  const brute=place(c,2,-1,7,8)
  aim(brute,1.25*1.68)
  assert.equal(brute.hp,5,'a brute\'s head is higher')
  console.log('Passed headshots: rifle, line of fire, soldiers, players and the boss')

  // After losing a life the horde gives you four seconds. A walker standing on
  // the drop point backs off to the edge of the ring and waits, then comes.
  c=setup()
  const lurker=place(c,0,1.4,15,2)
  game.heart=1;game.hurt(5)
  for(let i=0;i<4*hz&&game.delay;i++)frame()
  assert.ok(!game.delay&&game.safe>3.9&&cues.includes('respawn'))
  const gap=()=>Math.hypot(lurker.x-game.pos.x,lurker.z-game.pos.z)
  for(let i=0;i<3.5*hz;i++)frame()
  assert.equal(game.heart,3,'nothing bites while protected')
  assert.ok(gap()>SAFE.radius-.6,'the walker hangs back: '+gap().toFixed(2))
  for(let i=0;i<4*hz&&game.heart===3;i++)frame()
  assert.ok(game.heart<3,'once protection ends the walker comes for you')
  // Firing ends it early.
  game.heart=1;game.iFrames=0;game.hurt(5)
  for(let i=0;i<4*hz&&game.delay;i++)frame()
  assert.ok(game.safe>3)
  game.cool=0;game.shoot()
  assert.ok(!game.safe&&game.iFrames<=.3,'shooting ends protection')
  // The shared simulation: a spitter holds its acid while its target is protected.
  c=setup()
  const sniper=place(c,3,1,8,3)
  for(let i=0;i<3*hz;i++)horde(c,1/hz,[{x:1,y:0,z:16,safe:true}])
  assert.equal(c.horde.spits.length,0,'no acid at a protected player')
  horde(c,1,[{x:1,y:0,z:16}])
  for(let i=0;i<3*hz&&!c.horde.spits.length;i++)horde(c,1/hz,[{x:1,y:0,z:16}])
  assert.ok(c.horde.spits.length,'acid once protection ends')
  console.log('Passed zombie respawn protection')
}
{
  // Online the host only honours protection just after a player comes back.
  let now=Date.now();const clock=Date.now;Date.now=()=>now
  const frames=[];let lobby
  const ws={readyState:1,bufferedAmount:0,send(t){const m=JSON.parse(t);if(m.type==='frame')frames.push(m);if(m.type==='room')lobby=m}}
  const room=createRoom('SAFETESTROOM');room.watch(ws);room.join(ws,{name:'Tester'})
  room.handle(ws,{type:'select',mode:'zombies',map:1});room.handle(ws,{type:'start'})
  now+=4000 // past the countdown
  const move=(extra)=>{now+=50;room.handle(ws,{type:'move',round:lobby.round,pos:[1,0,16],yaw:0,pitch:0,speed:0,aim:0,heart:3,points:0,ground:true,down:false,shield:0,weapon:0,...extra});room.tick()}
  const safe=()=>frames.at(-1).racers[0].safe
  move({safe:true});assert.equal(safe(),false,'no protection without a respawn')
  room.handle(ws,{type:'lost',round:lobby.round,fall:false,lives:2});now+=900
  move({down:true,safe:false});move({safe:true})
  assert.equal(safe(),true,'protection right after coming back')
  now+=SAFE.time*1000+1600;move({safe:true})
  assert.equal(safe(),false,'and only for a few seconds')
  Date.now=clock
  console.log('Passed host checks on respawn protection')
}
{
  // Sprint: double-tap W and hold it. Stamina runs out and you are winded
  // until it partly refills. One slow tap after another does not sprint.
  game.load(0,false,'zombies',1,1,{map:1});game.active=true
  const h=game.course.horde;h.left=0;h.wait=1e9;h.rest=false;h.wave=1
  game.iFrames=1e9
  const go=()=>{game.pos.set(1,0,20);game.vel.set(0,0,0);game.yaw=0}
  const speed=()=>Math.hypot(game.vel.x,game.vel.z)
  const hold=s=>{for(let i=0;i<s*hz;i++)frame()}
  go();game.keys.add('KeyW');game.press('KeyW');hold(.5);game.press('KeyW');hold(.5)
  assert.ok(!game.dashing&&Math.abs(speed()-7.25)<.05,'slow taps walk')
  game.keys.delete('KeyW');game.dashing=false;hold(.2)
  go();game.keys.add('KeyW');game.press('KeyW');hold(.1);game.press('KeyW');hold(.5)
  assert.ok(game.dashing&&Math.abs(speed()-9.85)<.05,'a double tap sprints')
  assert.ok(Math.abs(game.stamina-(1-.5/STAMINA.time))<.02)
  for(let i=0;i<5*hz&&!game.winded;i++){if(game.pos.z<-20)game.pos.z=20;frame()}
  assert.ok(game.winded&&!game.dashing&&!game.stamina&&cues.includes('winded'),'stamina runs out')
  go();game.press('KeyW');hold(.05);game.press('KeyW');game.keys.add('ShiftLeft');hold(.4)
  assert.ok(Math.abs(speed()-7.25*STAMINA.trudge)<.05,'winded: slower than a walk, even with Shift')
  game.keys.clear();game.dashing=false;hold(STAMINA.delay+STAMINA.winded*STAMINA.refill+.1)
  assert.ok(game.stamina>=STAMINA.winded)
  go();game.keys.add('ShiftLeft');game.keys.add('KeyW');hold(.4)
  assert.ok(!game.winded&&Math.abs(speed()-9.85)<.05,'Shift sprints again after a rest')
  game.keys.clear();hold(STAMINA.delay+STAMINA.refill)
  assert.equal(game.stamina,1,'a full rest refills it')
  go();game.keys.add('KeyW');hold(.4)
  assert.ok(Math.abs(speed()-7.25)<.05,'back to a normal walk')
  // Breathing: slow at rest, several times faster by the end of a sprint.
  const breaths=s=>{cues.length=0;hold(s);return cues.filter(c=>c==='breath').length}
  game.keys.clear();hold(4);go()
  const calm=breaths(BREATH.rest*2)
  assert.ok(calm===2,'two breaths at rest, heard '+calm)
  game.keys.add('KeyW');game.keys.add('ShiftLeft');hold(2)
  const hard=breaths(2.4)
  assert.ok(hard>=2&&game.effort>.8,'panting in a sprint, heard '+hard)
  // On the island courses, a jump taken while winded still covers the gap.
  game.load(0);game.active=true;game.stamina=.1;game.winded=true;game.effort=1
  game.keys.clear();game.keys.add('KeyW');hold(.2)
  assert.ok(Math.abs(speed()-7.25*STAMINA.trudge)<.05)
  game.jump();hold(.25)
  assert.ok(!game.ground&&Math.abs(speed()-7.25)<.05,'full distance in the air')
  game.release()
  console.log('Passed double-tap sprint and stamina')
}
console.log('Passed recurring patrols, ground combat, waves, resupply, pursuit and three-life survival')

await import('./ground.mjs')
await import('./guards.mjs')
