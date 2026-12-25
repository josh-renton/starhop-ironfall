import {blocked} from './solids.js'
// Arena numbers are shared with the lobby. Zero stays the original Crucible.
export const arenas=[
  {name:'The Crucible',theme:7,detail:'Spring islands'},
  {name:'Freight Yard',theme:6,detail:'Long lanes between cargo stacks'},
  {name:'Cold Relay',theme:3,detail:'Open court and flanking routes'}
]
export function deployment(side,zombies){
  const s=Math.sign(side),corner=Math.abs(side)===2
  if(zombies)return {x:(corner?3:1)*s,y:0,z:16,yaw:0}
  const x=corner?21*s:0,z=corner?5*s:25*s
  return {x,y:0,z,yaw:Math.atan2(x,z)}
}
export function field(map,players,zombies){
  const platforms=[],items=[]
  function slab(x,z,w,l,y,edge=false){
    platforms.push({x,y,z,w,l,i:platforms.length,cover:y>0,start:!y,edge})
  }
  slab(0,0,50,60,0)
  const base=platforms[0]
  for(const s of [-1,1]){
    slab(24.5*s,0,1,60,5,true);slab(0,29.5*s,48,1,5,true)
    if(map===1){
      slab(7*s,9*s,3,13,3.4);slab(-16*s,13*s,3,10,4.8)
      slab(-9*s,22*s,10,3,3.4);slab(15*s,0,8,3,3.4)
      slab(5*s,-6*s,5,3,2.6)
    }else{
      slab(10*s,0,4,8,5);slab(6*s,10*s,5,3,3)
      slab(15*s,16*s,7,4,4);slab(-15*s,16*s,4,7,4)
      slab(7*s,23*s,4,3,3)
    }
    // In Zombies, weapons and armor only arrive by airdrop.
    if(!zombies)for(const [dx,dz,type] of [[3,19,'scatter'],[20,10,'shield'],[-11,3,'lance'],[0,5,'rocket']]){
      items.push({p:base,dx:dx*s,dz:dz*s,h:1.2,type,power:true,arena:true})
    }
  }
  if(map===2)for(const a of items)if(a.type==='lance')a.dx*=1.5
  if(zombies)for(let i=0;i<SPARE_CRATES;i++)items.push(crate(base))
  const c={map,flat:true,battle:!zombies,platforms,items,checkpoint:base,foes:[],blocks:[],gates:[],
    goal:{x:0,y:0,z:-30},boss:{hp:0,max:1,dead:true,distance:Infinity,mask:0,stage:1}}
  if(!zombies)return c
  c.horde={wave:1,kills:0,left:0,wait:0,players,serial:0,clock:0,touches:0,since:0,grade:0,dropped:0,drops:0,
    boss:0,time:0,shots:0,spits:[],blasts:[]}
  c.horde.left=quota(c.horde)
  // A fixed pool bounds both rendering cost and frame size, even late in a run:
  // the common dead, a few spitters and exploders, and one boss.
  const pool=[...Array.from({length:24},(_,i)=>i%6===5?2:i%3===2?1:0),3,3,3,3,4,4,4,4,5]
  for(const [i,type] of pool.entries()){
    const z=ZOMBIES[type]
    c.foes.push({kind:'zombie',type,p:base,x:0,y:0,z:0,phase:i*1.73,hp:0,dead:true,
      name:z.name,tip:z.tip,r:z.r,generation:0,flash:0,charge:0})
  }
  return c
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
// The horde. Every fifth wave is led by an Abomination, with half the usual escort.
export const ZOMBIES=[
  {name:'Walker',tip:'Keep moving',r:.93,hp:2,speed:2.85,climb:2.6,bite:2},
  {name:'Runner',tip:'Fast pursuit',r:.82,hp:2,speed:4.65,climb:3.4,bite:2},
  {name:'Brute',tip:'Heavy armor',r:1.15,hp:6,speed:2.3,climb:2,bite:3},
  {name:'Spitter',tip:'Spits acid from range',r:.88,hp:3,speed:2.6,climb:2.6,bite:1},
  {name:'Exploder',tip:'Bursts up close · shoot it near the horde',r:1,hp:2,speed:3.6,climb:2.4,bite:0},
  {name:'Abomination',tip:'Boss · ground slam',r:1.9,hp:0,speed:2.45,climb:1.5,bite:3}
]
// How big each kind is drawn, relative to a walker.
export const ZOMBIE_SCALE=[1,.9,1.25,.95,1.15,2.1]
export const BOSS=5,BOSS_EVERY=5
// After a respawn the horde gives you a moment to get your bearings: nothing
// can hurt you, and the dead hang back outside a ring around you. Firing ends it.
export const SAFE={time:4,radius:6.5}
export const bossWave=wave=>wave%BOSS_EVERY===0
const quota=h=>{
  const n=5+3*h.wave+4*(h.players-1)
  return bossWave(h.wave)?Math.ceil(n/2):n
}
// Acid lobbed by spitters and blasts from exploders and the boss's slam. The host
// launches them; each player works out for themself whether they were caught.
export const SPIT={gravity:14,speed:14,damage:1,radius:.62}
export const BLAST=[{radius:3.4,damage:2,zombies:4},{radius:4.4,damage:2,zombies:0}]
const FUSE=.8,SLAM=.9
export const ageOf=(h,o)=>o.age??h.time-o.born
const sight=(c,f,t)=>!blocked(c,{x:f.x,y:(f.y||0)+1.6,z:f.z},{x:t.x,y:(t.y??0)+1.2,z:t.z})
function spit(c,f,t){
  const h=c.horde
  const from={x:f.x+Math.sin(f.yaw)*.55,y:(f.y||0)+1.55,z:f.z+Math.cos(f.yaw)*.55}
  const dx=t.x-from.x,dy=(t.y??0)+1.1-from.y,dz=t.z-from.z
  const time=.4+Math.hypot(dx,dz)/SPIT.speed
  h.spits.push({id:++h.shots,x:from.x,y:from.y,z:from.z,vx:dx/time,vy:dy/time+.5*SPIT.gravity*time,vz:dz/time,born:h.time})
}
// An exploder bursts: it hurts nearby players and tears into the horde around it,
// setting off any other exploder it kills.
export function detonate(c,f){
  const h=c.horde
  if(!h||f.type!==4||f.burst===f.generation)return
  f.burst=f.generation
  const y=(f.y||0)+1
  h.blasts.push({id:++h.shots,x:f.x,y,z:f.z,kind:0,born:h.time})
  f.hp=0;f.dead=true;f.charge=0;f.fuse=0
  const b=BLAST[0]
  for(const o of c.foes){
    if(o===f||!o.hp)continue
    if(Math.hypot(o.x-f.x,(o.y||0)-(f.y||0),o.z-f.z)-o.r*.5>b.radius)continue
    if(blocked(c,{x:f.x,y,z:f.z},{x:o.x,y:(o.y||0)+1,z:o.z}))continue
    o.hp=Math.max(0,o.hp-b.zombies);o.flash=.14
    if(!o.hp){o.dead=true;h.kills++;detonate(c,o)}
  }
}

// Airdrops, Worms style. Not every wave earns one: a fast, clean clear makes a
// drop likely and fills it with better crates. Crates parachute in and wait
// on the ground until someone runs out to grab them.
export const LANDED=1.05
// A crate on the ground is never taken away: it stays until someone opens it.
// Opened ones are refilled for later drops, and more are made when none is spare.
const SPARE_CRATES=7
const crate=p=>({p,dx:0,dz:0,h:LANDED,floor:LANDED,type:'drop',drop:true,cache:false,got:true,back:0,kind:0,amount:0,serial:0})
function spare(c){
  let a=c.items.find(a=>a.drop&&a.got)
  if(!a)c.items.push(a=crate(c.platforms[0]))
  return a
}
const DROP_HEIGHT=24,FALL_SPEED=4.2
export const CRATES=['','health','ammo','armor','scatter','lance','rocket','cache']
// Nobody on full hearts uses up a health crate: it waits until someone is hurt.
export const unneeded=(a,heart)=>!!a.drop&&CRATES[a.kind]==='health'&&heart>=3
// A fallen player's weapons are packed into one number: shotgun, lance, rocket.
export const SPECIALS=['scatter','lance','rocket']
export const packStock=stock=>SPECIALS.reduce((n,w,i)=>n+Math.max(0,Math.min(99,stock?.[w]|0))*100**i,0)
export const unpackStock=n=>Object.fromEntries(SPECIALS.map((w,i)=>[w,Math.floor(n/100**i)%100]))
// Where you fall, your special weapons stay behind in a crate for your next life
// (or for a teammate). It sits on whatever surface was under you.
export function cache(c,pos,stock){
  const amount=packStock(stock)
  if(!amount||!c.horde)return null
  const a=spare(c)
  const x=Math.max(-23,Math.min(23,pos.x)),z=Math.max(-28,Math.min(28,pos.z))
  const floor=terrain(c).floor(x,z,Math.max(0,pos.y??0)+.1)+LANDED
  Object.assign(a,{cache:true,dx:x,dz:z,h:floor,floor,kind:CRATES.indexOf('cache'),amount,got:false,back:0,pending:0,serial:++c.horde.drops})
  return a
}
export const GRADES=['','Bronze','Silver','Gold']
// How well a wave went: quicker than par and nobody reached is a gold.
export function grade(h,quota){
  const par=10+quota*1.7
  const pace=par/Math.max(1,h.clock)
  const score=pace*1.6-h.touches*.45/Math.max(1,h.players)
  return score>=1.5?3:score>=.85?2:1
}
function rewards(g,roll){
  const pick=(...a)=>a[Math.floor(roll()*a.length)]
  if(g===3)return [[1,3],[3,1],[pick(6,5),1]]
  if(g===2)return [roll()<.5?[1,2]:[2,36],[pick(4,5,3),1]]
  return [roll()<.5?[1,1]:[2,24]]
}
function airdrop(c,team,g,roll=Math.random){
  const h=c.horde,walls=c.platforms.filter(p=>p.cover)
  const mid={x:team.reduce((s,p)=>s+p.x,0)/team.length,z:team.reduce((s,p)=>s+p.z,0)/team.length}
  const crates=rewards(g,roll)
  // Room to the nearest crate still waiting, so none lands on top of another.
  const room=s=>c.items.reduce((n,b)=>b.drop&&!b.got?Math.min(n,Math.hypot(b.dx-s.x,b.dz-s.z)):n,Infinity)
  const open=s=>!walls.some(q=>inside(q,s.x,s.z,1.4))
  crates.forEach(([kind,amount],i)=>{
    let spot=null
    for(let tries=0;tries<60&&!spot;tries++){
      const s={x:(roll()*2-1)*20,z:(roll()*2-1)*25}
      const d=distance(s,mid)
      if(d>=5&&d<=20&&open(s)&&room(s)>=4)spot=s
    }
    // A crowded yard: take whichever open spot is furthest from the others.
    if(!spot){
      let best=-1
      for(let x=-20;x<=20;x+=2)for(let z=-25;z<=25;z+=2.5){
        const s={x,z},n=Math.min(room(s),12)
        if(n>best&&open(s)&&distance(s,mid)>=3){best=n;spot=s}
      }
    }
    Object.assign(spare(c),{cache:false,dx:spot.x,dz:spot.z,h:DROP_HEIGHT+i*3,floor:LANDED,kind,amount,got:false,back:0,pending:0,serial:++h.drops})
  })
  return crates.length
}
// Crates drift down under their parachutes.
function descend(c,dt){
  for(const a of c.items)if(a.drop&&!a.got&&a.h>a.floor)a.h=Math.max(a.floor,a.h-FALL_SPEED*dt)
}
// Shortest paths between expanded corners are computed only once per layout.
// At runtime a zombie can walk straight towards its target or turn at a corner.
const routes=new Map()
function navigation(c){
  if(routes.has(c.map))return routes.get(c.map)
  const walls=c.platforms.filter(p=>p.cover&&!p.edge)
  const nodes=[]
  for(const p of walls)for(const s of [-1,1])for(const t of [-1,1])
    nodes.push({x:p.x+s*(p.w/2+.69),z:p.z+t*(p.l/2+.69)})
  function clear(a,b,pad=.54){
    const dx=b.x-a.x||1e-9,dz=b.z-a.z||1e-9
    for(const p of walls){
      const x=(p.x-a.x)/dx,z=(p.z-a.z)/dz
      const w=(p.w/2+pad)/Math.abs(dx),l=(p.l/2+pad)/Math.abs(dz)
      if(Math.max(0,x-w,z-l)<=Math.min(1,x+w,z+l))return false
    }
    return true
  }
  const lengths=nodes.map(a=>nodes.map(b=>clear(a,b)?distance(a,b):Infinity))
  for(const k of nodes.keys())for(const row of lengths)for(const j of nodes.keys())
    row[j]=Math.min(row[j],row[k]+lengths[k][j])
  function corner(f,target){
    if(clear(f,target,.18))return null
    const costs=nodes.map(a=>clear(a,target,.18)?distance(a,target):Infinity)
    let best=Infinity,next=null
    for(const [i,a] of nodes.entries()){
      const d=distance(f,a)
      if(d<.08||d>=best||!clear(f,a,.18))continue
      for(const j of nodes.keys()){
        const cost=d+lengths[i][j]+costs[j]
        if(cost<best){best=cost;next=a}
      }
    }
    return next
  }
  const nav={clear,corner}
  routes.set(c.map,nav)
  return nav
}
const entries=[[0,-24],[-21,-19],[21,-19],[21,6],[-21,6],[-18,25],[18,25],[0,26],[-21,-6],[21,-6],[5,-18],[-5,-18]]
function pick(h){
  if(h.boss===1)return BOSS
  const s=h.serial
  if(h.wave>=3&&s%7===3)return 4
  if(h.wave>=2&&s%5===4)return 3
  return h.wave>=2&&s%6===5?2:s%3===2?1:0
}
function spawn(c,team){
  const h=c.horde
  const preferred=pick(h)
  const slot=c.foes.find(f=>!f.hp&&f.type===preferred)||c.foes.find(f=>!f.hp&&f.type<=Math.min(2,h.wave))
  if(!slot)return
  for(let i=0;i<entries.length;i++){
    const [x,z]=entries[(h.serial+i)%entries.length],spot={x,z}
    if(team.some(p=>distance(p,spot)<10)||c.foes.some(f=>f.hp&&distance(f,spot)<1.8))continue
    const hp=slot.type===BOSS?30+10*h.wave/BOSS_EVERY+12*(h.players-1):ZOMBIES[slot.type].hp+Math.min(6,Math.floor((h.wave-1)/3))
    Object.assign(slot,{x,z,y:0,vy:0,climb:0,wall:null,hp,max:hp,dead:false,generation:++h.serial,routeTime:0,flash:0,
      charge:0,fuse:0,slam:0,rest:1.5,spit:1.2})
    if(slot.type===BOSS)h.boss=2
    h.left--;h.wait=Math.max(.22,1.06-.068*h.wave-.12*(team.length-1))
    break
  }
}
// Zombies climb: anyone standing on cover or a wall gets scaled and followed.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const inside=(q,x,z,pad=0)=>Math.abs(x-q.x)<=q.w/2+pad&&Math.abs(z-q.z)<=q.l/2+pad
export const CLIMB_SPEED=ZOMBIES.map(z=>z.climb)
function terrain(c){
  const walls=c.platforms.filter(p=>p.cover)
  return {
    walls,
    // The block a player is standing on, if they are up on one.
    perch:t=>(t.y??0)>.3?walls.find(q=>inside(q,t.x,t.z,.3)&&Math.abs(t.y-q.y)<.4)??null:null,
    // Highest surface under a point that is not above the given height.
    floor:(x,z,y)=>walls.reduce((top,q)=>q.y<=y+.05&&q.y>top&&inside(q,x,z,-.05)?q.y:top,0),
    // A wall taller than the given height in the way of this point.
    solid:(x,z,y)=>walls.some(q=>q.y>y+.05&&inside(q,x,z,.18)),
    // The block a zombie is standing on top of.
    under:(x,z,y)=>walls.find(q=>Math.abs(q.y-y)<.05&&inside(q,x,z,0))??null,
    // Push a zombie out of any wall taller than its feet, onto the nearest side,
    // so one that drops off a block or is jostled into one never gets wedged.
    free(f){
      for(const q of walls){
        if(q.y<=f.y+.05||!inside(q,f.x,f.z,.24))continue
        const gaps=[[f.x-(q.x-q.w/2),-1,0],[q.x+q.w/2-f.x,1,0],[f.z-(q.z-q.l/2),0,-1],[q.z+q.l/2-f.z,0,1]]
        const [,sx,sz]=gaps.reduce((a,b)=>a[0]<b[0]?a:b)
        if(sx)f.x=q.x+sx*(q.w/2+.25)
        else f.z=q.z+sz*(q.l/2+.25)
        f.routeTime=0
      }
    }
  }
}
export function advance(c,dt,team){
  if(!team.length||dt<=0)return
  const h=c.horde,nav=navigation(c),land=terrain(c)
  h.wait-=dt;h.time+=dt
  // Acid and blasts only need to reach players for a moment.
  h.spits=h.spits.filter(o=>h.time-o.born<2.6)
  h.blasts=h.blasts.filter(o=>h.time-o.born<1)
  descend(c,dt)
  if(!h.left&&!c.foes.some(f=>f.hp)){
    if(!h.rest){
      h.rest=true;h.wait=5
      // Score the wave, then maybe call in a drop. A long dry spell guarantees one,
      // and beating a boss always earns a gold drop.
      const boss=bossWave(h.wave)
      h.grade=boss?3:grade(h,quota(h));h.since++
      const chance=[0,.3,.65,1][h.grade]
      h.dropped=boss||Math.random()<chance||h.since>=3?airdrop(c,team,h.grade):0
      if(h.dropped){h.since=0;h.wait=7}
    }
    if(h.wait>0)return
    h.wave++;h.rest=false;h.players=team.length;h.left=quota(h);h.clock=0;h.touches=0
    h.boss=bossWave(h.wave)?1:0
  }
  h.clock+=dt
  // Count every time a zombie gets its hands on someone, at most once a second each.
  for(const f of c.foes){
    if(!f.hp)continue
    f.grip=Math.max(0,(f.grip||0)-dt)
    if(!f.grip&&team.some(p=>!p.safe&&distance(p,f)<f.r+.6&&Math.abs((p.y??0)-(f.y||0))<1.6)){h.touches++;f.grip=1}
  }
  if(h.left&&h.wait<=0)spawn(c,team)
  for(const f of c.foes){
    if(!f.hp)continue
    f.y??=0
    const reach=p=>distance(p,f)+Math.abs((p.y??0)-f.y)
    // Go after whoever is fair game. If everyone has just come back, wait for them.
    const open=team.filter(p=>!p.safe)
    const target=(open.length?open:team).reduce((a,b)=>reach(a)<reach(b)?a:b)
    // Scaling a wall: hands over the lip, then up onto the top.
    if(f.climb){
      const q=f.wall
      f.y=Math.min(q.y,f.y+CLIMB_SPEED[f.type]*dt)
      if(f.y>=q.y){
        f.climb=0;f.wall=null
        f.x=clamp(f.x,q.x-q.w/2+.3,q.x+q.w/2-.3);f.z=clamp(f.z,q.z-q.l/2+.3,q.z+q.l/2-.3)
      }
      continue
    }
    // Off an edge: fall to whatever is below, clear of the wall it came off.
    const below=land.floor(f.x,f.z,f.y)
    if(f.y>below){
      f.vy=(f.vy||0)-16*dt;f.y=Math.max(below,f.y+f.vy*dt)
      if(f.y===below){f.vy=0;land.free(f)}
      continue
    }else f.vy=0
    land.free(f)
    if(special(c,f,target,team,dt))continue
    if(target.safe&&distance(f,target)<SAFE.radius+.5){hold(f,target,nav,dt);continue}
    let goal=target
    const perch=land.perch(target)
    if(perch&&perch.y>f.y+.3){
      // Head for the nearest side of the target's block and climb it.
      const px=clamp(f.x,perch.x-perch.w/2,perch.x+perch.w/2),pz=clamp(f.z,perch.z-perch.l/2,perch.z+perch.l/2)
      const gap=Math.hypot(f.x-px,f.z-pz)
      if(gap<.95&&f.y===below){
        f.climb=1;f.wall=perch;f.corner=null;f.yaw=Math.atan2(px-f.x,pz-f.z)
        continue
      }
      const n=gap||1
      goal={x:px+(f.x-px)/n*.75,z:pz+(f.z-pz)/n*.75}
    }
    if(f.y>.3){
      // Up on a block: go straight for the target and drop off the edge if needed.
      const d=distance(f,goal)
      if(d<.85)continue
      const dx=(goal.x-f.x)/d,dz=(goal.z-f.z)/d,step=Math.min(d,ZOMBIES[f.type].speed*dt)
      const x=clamp(f.x+dx*step,-24.9,24.9),z=clamp(f.z+dz*step,-29.9,29.9)
      if(!land.solid(x,z,f.y)){f.x=x;f.z=z;f.yaw=Math.atan2(dx,dz)}
      else if(!land.solid(x,f.z,f.y)){f.x=x;f.yaw=Math.atan2(dx,0)}
      else if(!land.solid(f.x,z,f.y)){f.z=z;f.yaw=Math.atan2(0,dz)}
      else{
        // Boxed in by something taller: walk off the nearest edge of this block.
        const q=land.under(f.x,f.z,f.y)
        if(q){
          const ex=f.x-q.x,ez=f.z-q.z
          const sx=Math.abs(ex)/q.w>Math.abs(ez)/q.l
          const ox=sx?Math.sign(ex)||1:0,oz=sx?0:Math.sign(ez)||1
          f.x+=ox*step;f.z+=oz*step;f.yaw=Math.atan2(ox,oz)
        }
      }
      continue
    }
    f.routeTime-=dt
    if(f.routeTime<=0||f.corner&&distance(f,f.corner)<.085){
      f.corner=nav.corner(f,goal);f.routeTime=.29
    }
    const aim=f.corner||goal,d=distance(f,aim)
    const speed=ZOMBIES[f.type].speed+(f.type===BOSS?0:Math.min(2.8,(h.wave-1)*.17))
    let step=Math.min(speed*dt,d)
    // Stop short of a player on the ground, but walk right up to a wall to climb it.
    if((!f.corner&&d<(goal===target?.85:.05))||!d)continue
    let dx=(aim.x-f.x)/d,dz=(aim.z-f.z)/d
    for(const other of c.foes){
      if(other===f||!other.hp)continue
      const gap=distance(f,other)
      if(gap>0&&gap<1.15){
        dx+=(f.x-other.x)*(1.15-gap)/gap
        dz+=(f.z-other.z)*(1.15-gap)/gap
      }
    }
    step/=Math.max(1,Math.hypot(dx,dz))
    const next={x:Math.max(-23.7,Math.min(23.7,f.x+dx*step)),z:Math.max(-28.7,Math.min(28.7,f.z+dz*step))}
    if(nav.clear(f,next,.18)){
      f.x=next.x;f.z=next.z
    }else f.routeTime=0
    f.yaw=Math.atan2(dx,dz)
  }
}
// Hang back from someone who has just come back, shuffling away while inside
// the ring and watching them from its edge.
function hold(f,t,nav,dt){
  const d=distance(f,t)
  if(d>.01)f.yaw=Math.atan2(t.x-f.x,t.z-f.z)
  if(d>=SAFE.radius||f.y>.3)return
  const n=d||1,step=ZOMBIES[f.type].speed*.8*dt
  const next={x:clamp(f.x+(f.x-t.x)/n*step,-23.7,23.7),z:clamp(f.z+(f.z-t.z)/n*step,-28.7,28.7)}
  if(nav.clear(f,next,.18)){f.x=next.x;f.z=next.z}
}
// What spitters, exploders and the boss do instead of walking this tick.
// Returns true when the zombie holds its ground.
function special(c,f,target,team,dt){
  const h=c.horde,near=r=>team.some(p=>!p.safe&&distance(p,f)<r&&Math.abs((p.y??0)-(f.y||0))<2)
  f.charge=0
  if(f.type===3){
    // Spitters stop at range and lob acid at anyone in sight.
    f.spit=Math.max(0,(f.spit??1)-dt)
    const d=distance(f,target)
    if(target.safe||d>=13||d<=1.7||!sight(c,f,target))return false
    f.yaw=Math.atan2(target.x-f.x,target.z-f.z)
    if(f.spit<.45)f.charge=1-f.spit/.45
    if(!f.spit){spit(c,f,target);f.spit=2.2+Math.random()*.9}
    return true
  }
  if(f.type===4){
    // Exploders lit by someone close stop, swell up and burst.
    if(!f.fuse&&!near(1.9))return false
    f.fuse=(f.fuse||0)+dt;f.charge=Math.min(1,f.fuse/FUSE)
    if(f.fuse>=FUSE)detonate(c,f)
    return true
  }
  if(f.type===BOSS){
    // The boss rears up and slams the ground around it.
    f.rest=Math.max(0,(f.rest??2)-dt)
    if(!f.slam&&(f.rest||!near(3.7)))return false
    f.slam=(f.slam||0)+dt;f.charge=Math.min(1,f.slam/SLAM)
    if(f.slam>=SLAM){
      f.slam=0;f.rest=3.2;f.charge=0
      h.blasts.push({id:++h.shots,x:f.x,y:f.y||0,z:f.z,kind:1,born:h.time})
    }
    return true
  }
  return false
}
export function swarmFrame(c){
  const h=c.horde,{wave,kills,left,wait,rest,grade,dropped}=h
  const age=o=>Math.round((h.time-o.born)*100)
  const spits=h.spits.map(o=>[o.id,...[o.x,o.y,o.z,o.vx,o.vy,o.vz].map(n=>Math.round(n*100)),age(o)])
  const blasts=h.blasts.map(o=>[o.id,...[o.x,o.y,o.z].map(n=>Math.round(n*100)),o.kind,age(o)])
  const drops=[]
  c.items.forEach((a,i)=>{if(a.drop&&!a.got)drops.push([i,a.kind,a.amount,Math.round(a.dx*100),Math.round(a.dz*100),Math.round(a.h*100),a.serial,Math.round(a.floor*100)])})
  const active=[]
  c.foes.forEach((f,i)=>{
    if(f.hp)active.push([i,f.generation,Math.round(f.x*100),Math.round(f.z*100),Math.round(f.yaw*100)||0,f.hp,Math.round((f.y||0)*100),f.climb?1:0,Math.round((f.charge||0)*100)])
  })
  return {wave,kills,left,rest:rest?Math.ceil(wait):0,grade:rest?grade:0,dropped:rest?dropped:0,drops,active,spits,blasts}
}
export function syncSwarm(c,frame){
  const {wave,kills,left,rest,active,grade=0,dropped=0,drops=[],spits=[],blasts=[]}=frame
  Object.assign(c.horde,{wave,kills,left,rest,wait:rest,grade,dropped})
  // Each carries its age when sent, so a late arrival is caught up to where it is now.
  c.horde.spits=spits.map(([id,x,y,z,vx,vy,vz,age])=>({id,x:x/100,y:y/100,z:z/100,vx:vx/100,vy:vy/100,vz:vz/100,age:age/100}))
  c.horde.blasts=blasts.map(([id,x,y,z,kind,age])=>({id,x:x/100,y:y/100,z:z/100,kind,age:age/100}))
  const live=new Set()
  for(const [i,kind,amount,x,z,h,serial,floor=LANDED*100] of drops){
    while(c.items.length<=i)c.items.push(crate(c.platforms[0]))
    const a=c.items[i]
    if(!a?.drop)continue
    live.add(a)
    // A crate this player just claimed stays hidden until the host agrees.
    if(a.got&&a.serial===serial)continue
    if(a.serial!==serial)Object.assign(a,{h:h/100,pending:0})
    Object.assign(a,{got:false,kind,amount,dx:x/100,dz:z/100,th:h/100,floor:floor/100,serial})
  }
  for(const a of c.items)if(a.drop&&!live.has(a)&&!a.pending)a.got=true
  for(const f of c.foes){f.was=f.dead?0:f.hp;f.dead=true;f.hp=0}
  for(const [i,id,x,z,yaw,hp,y=0,climb=0,charge=0] of active){
    const f=c.foes[i]
    if(f.generation!==id)Object.assign(f,{x:x/100,z:z/100,y:y/100,generation:id,max:hp,flash:0,was:hp})
    // A wound from a blast or another player's shot still shows as a hit.
    else if(hp<f.was)f.flash=Math.max(f.flash||0,.14)
    Object.assign(f,{dead:false,hp,tx:x/100,tz:z/100,ty:y/100,yaw:yaw/100,climb,charge:charge/100})
  }
}
