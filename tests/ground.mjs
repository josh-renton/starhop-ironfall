import assert from 'node:assert/strict'
import {Game} from '../hop/game.js'
import {courses,platformCount} from '../hop/levels.js'
import {blocked} from '../hop/solids.js'

// An independent metre grid checks paths around trucks and through doorways.
// The route is then driven with the game's stick, aim and fire controls.
function streets(c){
  const stride=128,id=(x,z)=>64+x+(8-z)*stride,free=new Set()
  for(let z=5;z>=c.goal.z;z--)for(let x=1-c.level.width/2;x<c.level.width/2;x++){
    if(c.walls.every(b=>Math.abs(x-b.x)>b.w/2+.5||Math.abs(z-b.z)>b.l/2+.5))free.add(id(x,z))
  }
  return (from,x,z)=>{
    const start=id(Math.round(from.x),Math.round(from.z)),end=id(Math.round(x),Math.round(z))
    const queue=[start],prev=new Map([[start,null]])
    for(const v of queue){
      if(v===end)break
      for(const offset of [-stride,stride,1,-1]){
        const q=v+offset
        if(!prev.has(q)&&free.has(q)){queue.push(q);prev.set(q,v)}
      }
    }
    assert.ok(prev.has(end),c.level.name+' has no path to '+[x,z])
    const path=[]
    for(let i=end;i!==start;i=prev.get(i))path.push([i%stride-64,8-Math.floor(i/stride)])
    return path.reverse()
  }
}

for(let i=platformCount;i<courses.length;i++){
  const g=new Game({load(){},spray(){},pulse(){}},{setLevel(){},play(){}},()=>{})
  g.load(i)
  g.active=true
  const c=g.course,p=g.pos,path=streets(c)
  const dist=f=>Math.hypot(f.x-p.x,f.z-p.z)
  for(const f of c.foes)assert.ok(c.walls.every(b=>Math.abs(f.x-b.x)>b.w/2+1.4||Math.abs(f.z-b.z)>b.l/2+.52))
  for(const a of c.items)path(p,a.p.x+a.dx,a.p.z+a.dz)
  for(const [x,d] of c.level.buildings)path(p,x,-d)
  function step(x=p.x,z=p.z,priority){
    const origin={x:p.x,y:1.95,z:p.z}
    const f=priority||c.foes.filter(f=>!f.spec&&!f.dead&&dist(f)<23&&
      !blocked(c,origin,{x:f.x,y:f.r,z:f.z})).sort((a,b)=>dist(a)-dist(b))[0]
    g.down.fire=!!f
    if(f){
      const t=f.orbs?.find(o=>f.mask&(1<<o.orb))||f
      g.yaw=Math.atan2(p.x-t.x,p.z-t.z)
      g.pitch=Math.atan2(t.y+(t.r||0)-1.95,dist(t))
    }
    const u=x-p.x,v=z-p.z,cos=Math.cos(g.yaw),sin=Math.sin(g.yaw)
    g.stick.x=(u*cos-v*sin)*1.8;g.stick.y=(u*sin+v*cos)*1.8
    if(g.weapon)g.select(0)
    // This drives the route and the objectives. guards.mjs covers the fighting.
    if(!g.boss.awake&&g.respawn!==g.boss.p)g.iFrames=1
    g.step(1/60)
    assert.equal(g.pos.y,0)
    assert.ok(!g.out&&!g.delay,c.level.name+' life lost at '+p.toArray())
  }
  function walk(x,z){
    for(const [u,v] of path(p,x,z)){
      let steps=0
      while(!g.won&&Math.hypot(u-p.x,v-p.z)>.18){
        assert.ok(steps++<60,'stuck at '+[p.x,p.z]+' en route to '+[u,v])
        step(u,v)
      }
    }
  }
  for(const [j,{guard,p:gate}] of c.gates.entries()){
    const [x,d]=c.level.gems[j]
    walk(x,-d)
    // Officers move about now: go to where this one is, not to where they started.
    for(let tries=0;tries<12&&!guard.dead;tries++){
      const [x,z]=path(p,guard.x,guard.z).slice(0,-3).at(-1)??[Math.round(p.x),Math.round(p.z)]
      walk(x,z)
      for(let k=0;k<200&&!guard.dead;k++)step(p.x,p.z,blocked(c,{x:p.x,y:1.95,z:p.z},{x:guard.x,y:1,z:guard.z})?undefined:guard)
    }
    assert.ok(guard.dead,'officer '+j+' eliminated')
    walk(gate.x,Math.round(gate.z)-5)
    assert.equal(g.respawn,gate)
  }
  const [x,d]=c.level.gems[2]
  walk(x,-d)
  assert.equal(g.gems,3)
  walk(5,g.boss.p.z+9) // Pick up armor before entering the firing lane.
  walk(0,g.boss.p.z+8)
  for(let k=0;k<1400&&!g.boss.dead;k++)step(4*Math.sin(k/50),g.boss.p.z+8,g.boss)
  assert.ok(g.boss.dead)
  walk(0,c.goal.z)
  assert.ok(g.won)
  console.log('Cleared',c.level.name,'on foot with three crystals and',g.pops,'kills')
}
