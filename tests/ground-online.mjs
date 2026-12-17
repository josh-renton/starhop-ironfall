import assert from 'node:assert/strict'
import {on,once} from 'node:events'
import {createRequire} from 'node:module'
import {VERSION,padX,padZ} from '../hop/rules.js'
import {platformCount,generate,courses} from '../hop/levels.js'
import {strike} from '../hop/duel.js'
const WebSocket=createRequire(new URL('../hop/online/package.json',import.meta.url))('ws')

// Same test runs against the in-process server in CI or the local Docker image.
export async function groundRooms(origin){
  const endpoint=new URL('/play',origin)
  endpoint.protocol='ws:'
  const sockets=[]
  async function join(room){
    const ws=new WebSocket(endpoint,{origin})
    sockets.push(ws)
    const events=on(ws,'message',{signal:AbortSignal.timeout(60000),close:['close']})
    await once(ws,'open')
    const send=(type,fields)=>ws.send(JSON.stringify({type,...fields}))
    const read=async(type,match=()=>true)=>{
      for(;;){
        const {value,done}=await events.next()
        assert.ok(!done,'unexpected disconnect')
        const data=JSON.parse(value[0])
        assert.notEqual(data.type,'error',data.message)
        if(data.type===type&&match(data))return data
      }
    }
    send('join',{v:VERSION,name:'Ground'+sockets.length,room})
    return {...await read('you'),read,send}
  }
  try{
    const a=await join('NEW'),b=await join(a.room),c=await join(a.room)
    const team=[a,b,c]
    await a.read('room',r=>r.players.length===3)
    for(const mode of ['coop','race'])for(let course=platformCount;course<courses.length;course++){
      a.send('select',{mode,course,tags:false})
      await a.read('room',r=>r.mode===mode&&r.course===course)
      a.send('start')
      const {round,start,seed}=await a.read('room',r=>r.phase==='racing')
      const world=generate(course,3,mode,{seed})
      const move=(client,x,z,y=0)=>client.send('move',{round,pos:[x,y,z],heart:3,speed:0,points:0,yaw:0,pitch:0,aim:0,ground:y===0})
      await a.read('frame',f=>f.round===round&&f.now>=start)
      move(a,0,-1,3.6)
      await b.read('frame',f=>f.round===round&&f.racers.some(r=>r.id===a.id&&!r.ground&&r.pos[1]===3.6))
      // Send milestone positions here. The solo driver exercises movement.
      let turn=0
      async function clear(f){
        const i=world.foes.indexOf(f)
        while(f.hp){
          const orb=[0,1,2].findIndex(j=>f.mask&(1<<j))
          const shooter=team[turn++%3]
          shooter.send('damage',{round,i,power:4,orb})
          assert.ok(strike(f,false,orb,4))
          for(const player of team){
            const hit=await player.read('damage',m=>m.round===round)
            assert.deepEqual([hit.id,hit.i,hit.hp,hit.mask],[shooter.id,i,f.hp,f.mask])
          }
        }
      }
      for(const [index,{guard,p}] of world.gates.entries()){
        for(const client of team)move(client,guard.p.x,guard.p.z+3)
        await a.read('frame',f=>f.racers.every(r=>r.pos[2]===guard.p.z+3))
        await clear(guard)
        const arrive=()=>team.forEach((client,k)=>move(client,p.x+(k-1)*padX,p.z+padZ))
        arrive()
        if(mode==='coop'){
          const hold=setInterval(arrive,90)
          try{await a.read('room',r=>r.gates[index].linked)}finally{clearInterval(hold)}
        }else await a.read('frame',f=>f.racers.every(r=>r.pos[2]===p.z+padZ))
      }
      for(const client of team)move(client,0,world.boss.p.z+7)
      await a.read('frame',f=>f.racers.every(r=>r.pos[2]===world.boss.p.z+7))
      await clear(world.boss)
      for(const client of team){
        move(client,0,world.goal.z)
        client.send('finish',{round})
        await a.read('room',r=>r.players.some(p=>p.id===client.id&&p.finish!==null))
      }
      const result=await b.read('room',r=>r.round===round&&r.phase==='results')
      assert.ok(result.result.win)
      if(mode==='race')assert.equal(result.result.winner,a.id)
      console.log('Passed three-player',mode,courses[course].name,'from start to extraction')
      a.send('return')
      await a.read('room',r=>r.phase==='lobby')
    }
  }finally{for(const ws of sockets)ws.terminate()}
}
