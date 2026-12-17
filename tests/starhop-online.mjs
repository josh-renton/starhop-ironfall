import {VERSION,spawnPoint,padX,padZ} from '../hop/rules.js'
// Exercise the actual network protocol on a disposable loopback-only host.
import assert from 'node:assert/strict'
import {on, once} from 'node:events'
import {createRequire} from 'node:module'
import {request} from 'node:http'
import {host, CODE} from '../hop/online/server.mjs'
import {courses, generate} from '../hop/levels.js'
import {strike} from '../hop/duel.js'

const WebSocket = createRequire(new URL('../hop/online/package.json', import.meta.url))('ws')
const server = await host({online: false, address: '127.0.0.1', port: 0})
const origin = new URL(server.url).origin
const endpoint = new URL('/play', origin)
endpoint.protocol = 'ws:'
const sockets = []
// Clients join one room unless told otherwise: the first creates it.
let roomCode = 'NEW'

function socket(from = origin) {
  const ws = new WebSocket(endpoint, {origin: from, handshakeTimeout: 2000})
  sockets.push(ws)
  return ws
}

async function connect(name, token, version = VERSION, room = roomCode) {
  const ws = socket()
  // Queue messages immediately so a single TCP read can contain both 'you'
  // and the updated room. No sleeps or assumptions about packet boundaries.
  const stream = on(ws, 'message', {close: ['close'], signal: AbortSignal.timeout(150000)})
  const send = (type, fields) => ws.send(JSON.stringify({type, ...fields}))
  async function receive(type, matches = () => true) {
    for (;;) {
      const {value, done} = await stream.next()
      assert.ok(!done, name + ' lost connection waiting for ' + type)
      if (value[1]) continue // voice frames are binary
      const msg = JSON.parse(value[0])
      if (msg.type === 'error' && type !== 'error') assert.fail(name + ' received ' + msg.message)
      if (msg.type === type && matches(msg)) return msg
    }
  }
  await once(ws, 'open')
  send('join', {v: version, name, token, room})
  return {ws, send, receive, room: test => receive('room', test)}
}

async function join(name, token, room) {
  const client = await connect(name, token, VERSION, room)
  const you = await client.receive('you')
  assert.ok(you.id != null && you.token)
  assert.match(you.room, CODE)
  if (roomCode === 'NEW' && room === undefined) roomCode = you.room
  return {...client, id: you.id, token: you.token, code: you.room}
}

// Raw HTTP so the Host header can be set, which fetch() doesn't allow.
function get(port, path, headers = {}) {
  return new Promise((resolve, reject) => {
    request({host: '127.0.0.1', port, path, headers}, res => {
      res.resume();res.on('end', () => resolve(res.statusCode))
    }).on('error', reject).end()
  })
}

// The server processes WebSocket commands in order. A pong is a barrier for
// checking that a rejected command didn't publish an update before it.
async function expectIgnored(client, type, fields, unexpected) {
  const updates = []
  function watch(raw) {
    const message = JSON.parse(raw)
    if (unexpected(message)) updates.push(message)
  }
  client.ws.on('message', watch)
  client.send(type, fields)
  client.send('ping', {echo: type})
  await client.receive('pong', m => m.echo === type)
  client.ws.off('message', watch)
  assert.deepEqual(updates, [], type + ' should have been refused')
}

async function defeatBoss(racers, round, boss, i) {
  // Follow the solo game's authoritative phase rules. Each player should see
  // the same sequence, including shields that stop attacks right at a boundary.
  let turn = 0
  const shields = []
  while (boss.hp > 0) {
    const client = racers[turn++ % racers.length]
    if (boss.mask && shields.length < boss.stage - 1) {
      shields.push(boss.mask)
      await expectIgnored(client, 'damage', {round, i, stomp: false, orb: -1}, m => m.type === 'damage')
    }
    const orb = [0, 1, 2].findIndex(n => boss.mask & (1 << n))
    const stomp = orb < 0 && turn % 3 !== 0
    assert.ok(strike(boss, stomp, orb))
    client.send('damage', {round, i, stomp, orb})
    for (const c of racers) {
      const hit = await c.receive('damage')
      assert.deepEqual([hit.round, hit.id, hit.i, hit.orb, hit.hp, hit.stage, hit.mask],
        [round, client.id, i, orb, boss.hp, boss.stage, boss.mask])
    }
  }
  assert.deepEqual(shields, [3, 7], 'Umbra should raise two crystals, then three')
}

async function race(racers, {round, course, start, seed, tier, boss: initialBoss}) {
  const [first, second, third, fourth] = racers
  // Every client rebuilds the same random map from the room's seed.
  assert.ok(seed > 0, 'race rounds use a random map')
  const {gates, platforms, goal, foes, boss} = generate(course, racers.length, 'race', {seed, tier})
  const bossIndex = foes.indexOf(boss)
  assert.ok(goal.z < -240, 'Exercise the extended course distance')
  assert.ok(boss.max > courses[course].boss.hp)
  assert.deepEqual([initialBoss.max, initialBoss.stage, initialBoss.mask], [boss.max, 1, 0])
  const move = (client, platform) => client.send('move', {
    round, pos: [platform.x, platform.y, platform.z], ground: true,
    yaw: 0, pitch: 0, aim: 0, speed: 1, heart: 3, points: 50
  })
  const frame = test => first.receive('frame', f => f.round === round && test(f))
  const ready = await frame(f => f.now >= start)
  assert.equal(ready.racers.length, racers.length)

  // A shared hit and a bonus block should reach every player, including
  // their initiators. The harmless bubble should reach its target too.
  const nearby = foes.findIndex(f => f.p.i === 1)
  assert.notEqual(nearby, -1)
  third.send('damage', {round, i: nearby, stomp: false, orb: -1})
  for (const c of racers) {
    const hit = await c.receive('damage')
    assert.deepEqual([hit.round, hit.id, hit.i, hit.hp], [round, third.id, nearby, foes[nearby].hp - 1])
  }
  fourth.send('block', {round, i: 0})
  for (const c of racers) {
    const block = await c.receive('block')
    assert.deepEqual([block.round, block.id, block.i], [round, fourth.id, 0])
  }
  const spawn = c => ready.racers.find(p => p.id === c.id).pos
  first.send('blast', {round, from: spawn(first), to: spawn(second), target: second.id})
  const blast = await second.receive('blast')
  assert.deepEqual([blast.id, blast.target], [first.id, null])

  // Send actual checkpoint and arena positions. The solo test covers
  // movement between islands, while this one exercises shared milestones.
  await expectIgnored(first, 'damage', {round, i: bossIndex, stomp: false, orb: -1}, m => m.type === 'damage')
  for(const {guard} of gates){
    move(first,guard.p)
    for(let n=0;n<guard.hp;n++){
      first.send('damage',{round,i:foes.indexOf(guard)})
      await Promise.all(racers.map(c=>c.receive('damage',m=>m.i===foes.indexOf(guard))))
    }
  }
  for (const platform of platforms.filter(p => p.check || p.end)) {
    for (const c of racers) move(c, platform)
    const arrival = await frame(f => f.racers.length === 4 && f.racers.every(p => p.pos[2] === platform.z))
    assert.ok(arrival.racers.every(p => p.points === 50))
  }
  move(first, goal)
  await expectIgnored(first, 'finish', {round}, m => m.type === 'room' && m.players.some(p => p.finish !== null))
  move(first, boss.p)
  await defeatBoss(racers, round, boss, bossIndex)
  const order = [third, first, fourth, second]
  for (const c of order) {
    move(c, goal)
    c.send('finish', {round})
    const room = await first.room(r => r.players.some(p => p.id === c.id && p.finish !== null))
    assert.ok(room.players.every(p => p.check && p.post === boss.p.i))
    assert.equal(room.hp[nearby], foes[nearby].hp - 1)
    assert.equal(room.hp[bossIndex], 0)
    assert.deepEqual([room.boss.max, room.boss.stage, room.boss.mask], [boss.max, 3, 0])
    assert.equal(room.used[0], true)
    if (c !== order.at(-1)) {
      assert.equal(room.phase, 'racing')
      // Separate finish times using server ticks, never wall-clock sleeps.
      await frame(f => f.now > room.now)
    } else {
      assert.equal(room.phase, 'results')
      assert.ok(room.players.every(p => Number.isFinite(p.finish) && p.finish >= 0))
      for (const client of racers) {
        const result = client === first ? room : await client.room(r => r.phase === 'results')
        const ranking = result.players.sort((a, b) => a.finish - b.finish).map(p => p.id)
        assert.deepEqual(ranking, order.map(p => p.id))
      }
    }
  }
  console.log('Passed Eclipse Citadel checkpoints, shared damage, shields, gate and finish order')
}

try {
  assert.equal(endpoint.hostname, '127.0.0.1')
  const page = await fetch(server.url)
  assert.equal(page.status, 200)
  assert.match(await page.text(), /Starhop/i)
  const invite = await fetch(new URL('/invite.svg?room=BCDF', origin))
  assert.equal(invite.status, 200)
  assert.match(invite.headers.get('content-type'), /image\/svg\+xml/)
  assert.match(await invite.text(), /<svg\b/)
  assert.equal((await fetch(new URL('/healthz', origin))).status, 200)
  const missing = await fetch(new URL('/unlisted.txt', origin), {redirect: 'manual'})
  assert.equal(missing.status, 404)
  await missing.body?.cancel()
  const foreign = socket('https://other.invalid')
  await assert.rejects(once(foreign, 'open'), /Unexpected server response: 403/)
  console.log('Passed game page, invite SVG, unknown route and WebSocket origin checks')

  const outdated = await connect('Old page', undefined, 1)
  assert.match((await outdated.receive('error')).message, /refresh/i)
  outdated.ws.close()
  const first = await join('Sky')
  const initial = await first.room(r => r.players.length === 1)
  assert.equal(initial.host, first.id)
  assert.equal(initial.phase, 'lobby')
  const second = await join('Pip')
  const third = await join('Kit')
  const fourth = await join('Sol')
  const full = await first.room(r => r.players.length === 4)
  assert.equal(new Set(full.players.map(p => p.id)).size, 4)
  assert.ok(full.players.every(p => p.connected))
  assert.deepEqual(full.players.map(p => p.name).sort(), ['Kit', 'Pip', 'Sky', 'Sol'])
  const extra = await connect('Moss')
  assert.ok((await extra.receive('error')).message)

  // Closing the same connection after non-host controls gives an ordered
  // marker for checking that neither command changed the room.
  fourth.send('select', {course: (initial.course + 1) % courses.length, tags: !initial.tags})
  fourth.send('start')
  fourth.ws.close()
  const offline = await first.room(r => r.players.some(p => p.id === fourth.id && !p.connected))
  assert.equal(offline.phase, 'lobby')
  assert.equal(offline.course, initial.course)
  assert.equal(offline.tags, initial.tags)
  const resumed = await join('Sol', fourth.token)
  assert.equal(resumed.id, fourth.id)
  await first.room(r => r.players.length === 4 && r.players.every(p => p.connected))
  console.log('Passed four-player cap, guest permissions and token reconnect')

  // Rooms are private: a second room has its own players and host, a wrong
  // code finds nothing, and a seat token only works in its own room.
  assert.equal(first.code.length, 12, 'invite codes are long enough not to guess')
  const peek = await connect('Peeker', undefined, VERSION, 'ZZZZZZZZZZZZ')
  const nothing = await peek.receive('missing')
  assert.deepEqual([nothing.code, nothing.join], [undefined, true])
  peek.send('peek', {v: VERSION, room: first.code})
  const preview = await peek.receive('room')
  assert.equal(preview.code, first.code)
  assert.equal(preview.players.length, 4)
  peek.ws.close()
  const loner = await join('Lone', resumed.token, 'NEW')
  assert.notEqual(loner.code, first.code)
  assert.notEqual(loner.token, resumed.token)
  const own = await loner.room(r => r.code === loner.code)
  assert.deepEqual([own.players.length, own.host, own.visibility], [1, loner.id, 'private'])
  assert.ok(server.rooms.has(loner.code))
  // A room can be played alone: co-op starts with one player.
  loner.send('start')
  const solo = await loner.room(r => r.phase === 'racing')
  assert.equal(solo.mode, 'coop')
  const late = await connect('Late', undefined, VERSION, loner.code)
  assert.match((await late.receive('error')).message, /under way/)
  late.ws.close()
  loner.send('return')
  await loner.room(r => r.phase === 'lobby')
  loner.send('leave')
  await loner.receive('left')
  assert.ok(!server.rooms.has(loner.code), 'An empty room should close')
  assert.ok(server.rooms.has(first.code))
  // Guessing codes gets a socket closed.
  const prober = await connect('Probe', undefined, VERSION, 'BBBBBBBBBBBB')
  await prober.receive('missing')
  const closed = new Promise(r => prober.ws.once('close', r))
  for (let i = 0; i < 14; i++) prober.ws.send(JSON.stringify({type: 'peek', v: VERSION, room: 'BBBBBBBBBBB' + 'CDFGHJKLMNPQRS'[i]}))
  await closed
  console.log('Passed private link-only rooms, solo start, probing limit, separate rooms and closing empty rooms')

  // Voice chat is opt-in: frames are relayed, tagged with the speaker, only
  // between players who turned it on, and a flood is trimmed, not fatal.
  const talker = await join('Talker', undefined, 'NEW')
  const listener = await join('Listener', undefined, talker.code)
  const bystander = await join('Bystander', undefined, talker.code)
  const heard = c => {const got = []; c.ws.on('message', (d, binary) => binary && got.push(d)); return got}
  const toListener = heard(listener), toBystander = heard(bystander), toTalker = heard(talker)
  const settle = async c => {c.send('ping', {echo: 'voice'}); await c.receive('pong', m => m.echo === 'voice')}
  talker.ws.send(Buffer.alloc(640, 7))
  await settle(talker)
  assert.equal(toListener.length, 0, 'no voice before anyone opts in')
  talker.send('voice', {on: true})
  listener.send('voice', {on: true})
  const voiced = await bystander.room(r => r.players.filter(p => p.voice).length === 2)
  assert.deepEqual(voiced.players.filter(p => p.voice).map(p => p.id).sort(), [talker.id, listener.id].sort())
  const clip = Buffer.from(Array.from({length: 640}, (_, i) => i % 256))
  talker.ws.send(clip)
  await settle(talker);await settle(listener);await settle(bystander)
  assert.equal(toListener.length, 1)
  assert.equal(toListener[0][0], talker.id, 'frames carry the speaker id')
  assert.ok(toListener[0].subarray(1).equals(clip))
  assert.equal(toBystander.length, 0, 'voice skips players who left it off')
  assert.equal(toTalker.length, 0, 'speakers do not hear themselves')
  talker.ws.send(Buffer.alloc(1500, 1))
  for (let i = 0; i < 80; i++) talker.ws.send(Buffer.alloc(1000, 2))
  await settle(talker);await settle(listener)
  assert.equal(talker.ws.readyState, 1, 'a voice flood is trimmed without closing the socket')
  assert.ok(toListener.length > 10 && toListener.length < 40, 'flood trimmed to the voice budget: ' + toListener.length)
  assert.ok(toListener.every(f => f.length <= 1201), 'oversized frames are dropped')
  listener.send('voice', {on: false})
  await talker.room(r => r.players.filter(p => p.voice).length === 1)
  const before = toListener.length
  talker.ws.send(clip)
  await settle(talker);await settle(listener)
  assert.equal(toListener.length, before, 'turning voice off stops it')
  for (const c of [talker, listener, bystander]) c.ws.close()
  console.log('Passed opt-in voice relay, speaker tags, budget and switching voice off')

  first.send('select', {mode:'race',course: 8, tags: false})
  await first.room(r => r.course === 8 && r.tags === false)
  first.send('start')
  const racers = [first, second, third, resumed]
  const starts = await Promise.all(racers.map(c => c.room(r => r.phase === 'racing')))
  for (const r of starts) {
    assert.equal(r.course, 8)
    assert.equal(r.tags, false)
    assert.equal(r.round, starts[0].round)
    assert.equal(r.start, starts[0].start)
    assert.ok(r.start - r.now > 2000 && r.start - r.now < 4000)
  }
  await race(racers, starts[0])
  first.send('return')
  await Promise.all(racers.map(c => c.room(r => r.phase === 'lobby')))
  first.send('leave')
  const transfer = await second.room(r => !r.players.some(p => p.id === first.id))
  assert.equal(transfer.players.length, 3)
  const next = racers.slice(1).find(c => c.id === transfer.host)
  assert.ok(next, 'A remaining player should become host')
  next.send('select', {course: 2, tags: true})
  await second.room(r => r.course === 2 && r.tags === true)
  const replacement = await join('Moss')
  const lobby = await replacement.room(r => r.players.length === 4)
  assert.equal(lobby.host, next.id)
  assert.equal(lobby.phase, 'lobby')
  console.log('Passed shared start, return to lobby, host transfer and replacement')
  // Battle takes the whole squad: four separate spawns, last one standing wins.
  next.send('select',{mode:'battle'})
  await next.room(r=>r.mode==='battle')
  next.send('start')
  const brawl=await next.room(r=>r.phase==='racing'&&r.mode==='battle')
  assert.deepEqual(brawl.players.map(p=>p.side).sort((a,b)=>a-b),[-2,-1,1,2])
  assert.equal(new Set(brawl.players.map(p=>{const s=spawnPoint(p.side);return s.x+','+s.z})).size,4)
  const losers=[second,third,resumed,replacement].filter(c=>c.id!==next.id)
  assert.equal(losers.length,3)
  const brawlFrame=test=>next.receive('frame',f=>f.round===brawl.round&&test(f))
  await brawlFrame(f=>f.now>=brawl.start)
  for(let lives=3;lives>0;lives--){
    for(const c of losers)c.send('lost',{round:brawl.round,lives,fall:true})
    const update=await next.room(r=>losers.every(c=>r.players.find(p=>p.id===c.id).lives===lives-1))
    if(lives>1){
      assert.equal(update.phase,'racing')
      await brawlFrame(f=>losers.every(c=>f.now>update.players.find(p=>p.id===c.id).ready))
    }else{
      assert.equal(update.phase,'results')
      assert.equal(update.result.winner,next.id)
    }
  }
  next.send('return')
  await next.room(r=>r.phase==='lobby')
  console.log('Passed four-player battle spawns and last soldier standing')
  resumed.send('leave')
  replacement.send('leave')
  await next.room(r=>r.players.length===2)
  await teamAndBattle(next,next===second?third:second)

  // Hosted mode answers any address but only under its public name.
  const hosted = await host({online: true, address: '127.0.0.1', port: 0, publicOrigin: 'https://starhop.test'})
  try {
    const at = hosted.port
    assert.equal(await get(at, '/', {host: 'starhop.test'}), 200)
    assert.equal(await get(at, '/', {host: '127.0.0.1:' + at}), 403)
    assert.equal(await get(at, '/healthz', {host: 'anything'}), 200)
    assert.equal(hosted.url, 'https://starhop.test/')
  } finally { await hosted.close() }
  console.log('Passed hosted mode public address lock and health check')
} finally {
  for (const ws of sockets) ws.terminate()
  await server.close()
}

async function teamAndBattle(a,b){
  let round
  const move=(c,pos,heart=3)=>c.send('move',{round,pos,ground:true,heart,points:50,yaw:0,pitch:0,aim:0,speed:0})
  const frame=predicate=>a.receive('frame',m=>m.round===round&&predicate(m))
  const start=async(mode,again=false)=>{
    if(!again){
      a.send('select',{mode,course:0})
      await a.room(r=>r.mode===mode&&r.course===0)
    }
    a.send(again?'again':'start')
    const r=await a.room(r=>r.phase==='racing'&&r.mode===mode)
    round=r.round
    await frame(f=>f.now>=r.start)
    return r
  }
  const first=await start('coop')
  assert.equal(first.tags,false)
  assert.ok(first.seed>0)
  assert.equal(first.tier,0)
  const world=generate(0,2,'coop',{seed:first.seed,tier:first.tier})
  const gate=world.gates[0]
  const {guard,p}=gate
  const pad=side=>[p.x+side*padX,p.y,p.z+padZ]
  const tap=(c,f,orb=-1)=>c.send('damage',{round,i:world.foes.indexOf(f),orb})
  const arrive=(c,p)=>move(c,[p.x,p.y,p.z])
  // Coins are shared: the first claim wins and late claims are told it's gone.
  const coin=world.items.findIndex(x=>x.type==='coin'),c0=world.items[coin]
  const at=[c0.p.x+c0.dx,c0.p.y,c0.p.z+c0.dz]
  move(a,at);move(b,at)
  await frame(f=>f.racers.every(r=>r.pos[2]===at[2]))
  a.send('item',{round,i:coin})
const taken=await b.receive('item',m=>m.round===round&&m.i===coin)
  assert.deepEqual([taken.id,taken.back],[a.id,0])
  b.send('item',{round,i:coin})
const gone=await b.receive('item',m=>m.round===round&&m.i===coin)
  assert.deepEqual([gone.id,gone.got],[null,true])
  move(a,pad(-1))
  move(b,pad(1),1)
const blocked=await a.room(r=>r.gates[0].pads===3)
  assert.equal(blocked.gates[0].linked,false)
  assert.equal(blocked.items[coin],-1,'rejoining players see the coin as taken')
  a.send('blast',{round,from:pad(-1),to:pad(1),target:b.id})
  const heal=await b.receive('blast',m=>m.round===round)
  assert.ok(heal.heal)
  assert.equal(heal.heart,2)
  move(b,pad(-1))
  await a.room(r=>r.gates[0].pads===1)
  for(let i=guard.hp;i>0;i--){
    tap(a,guard)
    const hit=await a.receive('damage',m=>m.round===round)
    assert.equal(hit.hp,i-1)
  }
  await expectIgnored(a,'damage',{round,i:world.foes.indexOf(world.boss)},m=>m.type==='damage')
  const holding=setInterval(()=>{move(a,pad(-1));move(b,pad(1),2)},70)
  try{await a.room(r=>r.gates[0].linked)}finally{clearInterval(holding)}
  for(const c of [a,b])arrive(c,world.boss.p)
  await frame(f=>f.racers.every(r=>r.pos[2]===world.boss.p.z))
  const boss=world.boss
  while(boss.hp){
    if(boss.mask){
      tap(a,boss,0)
      assert.equal((await a.receive('damage')).mask,2)
      await expectIgnored(a,'damage',{round,i:world.foes.indexOf(boss),orb:1},m=>m.type==='damage')
      tap(b,boss,1)
      assert.equal((await a.receive('damage')).mask,0)
      boss.mask=0
    }
    tap(a,boss)
    strike(boss)
    assert.equal((await a.receive('damage')).hp,boss.hp)
  }
  for(const c of [a,b]){
    arrive(c,world.goal)
    c.send('finish',{round})
    const state=await a.room(r=>r.players.find(p=>p.id===c.id).finish!==null)
    assert.equal(state.phase,c===a?'racing':'results')
    if(c===a)assert.equal(state.end,0)
    else assert.equal(state.result.win,true)
  }
  const next=await start('coop',true)
  assert.equal(next.course,1)
  assert.equal(next.tier,1,'a co-op clear raises the threat tier')
  assert.notEqual(next.seed,first.seed,'each round gets a new map')
  for(let lives=3;lives>0;lives--){
    b.send('lost',{round,lives,fall:true})
    const update=await a.room(r=>r.players.find(p=>p.id===b.id).lives===lives-1)
    assert.equal(update.phase,lives===1?'results':'racing')
    if(lives>1)await frame(f=>f.now>update.players.find(p=>p.id===b.id).ready)
    else assert.equal(update.result.win,false)
  }
  console.log('Passed keeper, separate pads, healing, shield turns, team finish, progression, threat tier and shared loss')
  a.send('return')
  await a.room(r=>r.phase==='lobby')
  const duel=await start('battle')
  assert.deepEqual(duel.hp,[])
  assert.equal(duel.tags,true)
  const side=duel.players.find(p=>p.id===a.id).side
  const pos=s=>[0,0,spawnPoint(s).z]
  const from=pos(side),to=pos(-side)
  await frame(f=>f.now>duel.start+1200)
  // The central pillar blocks this shot.
  move(a,[2.3,0,from[2]]);move(b,[2.3,0,to[2]])
  await frame(f=>f.racers.every(p=>p.pos[0]===2.3))
  a.send('blast',{round,from:[2.3,1.3,from[2]],to:[2.3,1.3,to[2]],target:b.id})
  assert.equal((await a.receive('blast',m=>m.round===round)).target,null)
  move(a,from);move(b,to)
  await frame(f=>f.racers.every(p=>!p.pos[0])&&f.now>duel.start+1400)
  for(let lives=3;lives>0;lives--){
    for(let heart=2;heart>=0;heart--){
      a.send('blast',{round,from:[0,1.95,from[2]],to:[0,1.28,to[2]],target:b.id})
      const hit=await a.receive('blast')
      assert.equal(hit.target,b.id)
      assert.equal(hit.heart,heart)
      if(heart)await frame(f=>f.now>f.racers.find(p=>p.id===b.id).safeUntil)
    }
    const state=await a.room(r=>r.players.find(p=>p.id===b.id).lives===lives-1)
    if(lives===1){
      assert.equal(state.phase,'results')
      assert.equal(state.result.winner,a.id)
    }else{
      await frame(f=>f.now>state.players.find(p=>p.id===b.id).ready)
      move(b,to)
      await frame(f=>f.now>f.racers.find(p=>p.id===b.id).safeUntil)
    }
  }
  console.log('Passed arena cover, hit cooldown, three battle lives and two-player winner')
  // Rematch with power-ups. The host owns battle shields and caps weapon damage.
  const rematch=await start('battle',true)
  const arena=generate(0,2,'battle')
  const bSpot=pos(rematch.players.find(p=>p.id===b.id).side),aSpot=pos(-rematch.players.find(p=>p.id===b.id).side)
  const shieldIndex=arena.items.findIndex(x=>x.type==='shield')
  const item=arena.items[shieldIndex],near=[item.p.x+item.dx,item.p.y,item.p.z+item.dz]
  const racer=(f,id)=>f.racers.find(p=>p.id===id)
  await frame(f=>f.now>rematch.start+1300)
  move(a,aSpot);move(b,bSpot)
  await frame(f=>racer(f,b.id).pos[2]===bSpot[2]&&racer(f,a.id).pos[2]===aSpot[2])
  b.send('item',{round,i:shieldIndex})
  const far=await b.receive('item',m=>m.round===round)
  assert.deepEqual([far.id,far.got],[null,false],'a distant shield grab must be refused')
  move(b,near)
  await frame(f=>racer(f,b.id).pos[0]===near[0])
  b.send('item',{round,i:shieldIndex})
  const grabbed=await a.receive('item',m=>m.round===round&&m.i===shieldIndex)
  assert.equal(grabbed.id,b.id)
  assert.ok(grabbed.back>4)
  await frame(f=>racer(f,b.id).shield===3)
  move(a,near)
  await frame(f=>racer(f,a.id).pos[0]===near[0])
  a.send('item',{round,i:shieldIndex})
  const late=await a.receive('item',m=>m.round===round&&m.i===shieldIndex)
  assert.deepEqual([late.id,late.got],[null,true],'a taken shield is gone for the rival too')
  assert.equal(racer(await frame(()=>true),a.id).shield,0)
  move(a,aSpot)
  await frame(f=>racer(f,a.id).pos[2]===aSpot[2])
  move(b,bSpot)
  await frame(f=>racer(f,b.id).pos[2]===bSpot[2])
  for(let shield=2;shield>=0;shield--){
    a.send('blast',{round,from:[0,1.95,aSpot[2]],to:[0,1.28,bSpot[2]],target:b.id,power:2,kind:'lance'})
    const hit=await a.receive('blast',m=>m.round===round)
    assert.deepEqual([hit.target,hit.absorbed,hit.shield,hit.heart,hit.kind],[b.id,true,shield,3,'lance'])
    await frame(f=>f.now>racer(f,b.id).safeUntil)
  }
  a.send('blast',{round,from:[0,1.95,aSpot[2]],to:[0,1.28,bSpot[2]],target:b.id,power:9,kind:'rocket'})
  const blast=await a.receive('blast',m=>m.round===round)
  assert.deepEqual([blast.target,blast.absorbed,blast.heart,blast.kind],[b.id,false,1,'rocket'])
  console.log('Passed shared coins and power-ups, battle shields, weapon power cap and rocket blasts')
}
