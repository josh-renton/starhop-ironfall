import {operations,operationWorld} from './operations.js'
import {field} from './survival.js'
import {populate} from './creatures.js'
import {battleWorld} from './rules.js'
import {moreCourses,champions} from "./expansion.js"
import {stockCourse} from './arsenal.js'
// Course distances run forward along -Z. Height is always the walkable surface.
export const courses = [
  {
    name:'Ashfield Ridge', theme:'Meadow', checkpoint:5,
    path:[
      // centre x, near edge, far edge, height, width, special features
      [0,-5,6,0,11,{start:true}],
      [0,9.25,16,.5,8,{foe:'sprout'}],
      [2.4,18.5,24,1.38,6.4,{block:-1.9}],
      [4,26.5,33,1.85,6.6,{foe:'sprout'}],
      [1.5,36,41,1.25,5.6],
      [0,44,55,1,9.6,{tree:1,block:-3}],
      [-1.7,57.5,64,1.3,6.5,{spring:true}],
      [-2,69,76,4.7,7.5,{foe:'bee',tree:-1}],
      [1.6,78.75,84,4.3,5.6],
      [3,87,94,3.6,7,{foe:'sprout',block:2.1}],
      [0,97,109,3.7,10,{end:true}]
    ],
    extras:[[9.9,27.5,31.5,2.65,3.6],[-8,70,74,5.45,3.6]],
    gems:[[11,0,0],[5,2.65,-2.2],[12,0,0]],
    blocks:[[-3.31,7.6,3.16,true]],
  },{
    name:'Rustwater Docks', theme:'Tropics', checkpoint:6,
    path:[
      [0,-5,6,0,10,{start:true}],
      [0,9,14,.5,6,{foe:'bee'}],
      [-3.5,17,22.5,1.2,5,{move:1.9}],
      [-6,25.5,31,2,6,{foe:'sprout',block:-1.7}],
      [-4.9,34,39,2,4.6,{spring:true}],
      [-1,44,50,5.2,6.8,{foe:'bee'}],
      [2,53,64,4.75,9.5,{tree:-1}],
      [4.2,67,71,4,4.8,{move:2.4}],
      [5,74,80,3.4,6.5,{block:2,foe:'sprout'}],
      [1,83.5,88,3.7,5.6,{foe:'bee'}],
      [-2.8,91,97,4.1,5.8,{spring:true}],
      [-4,102,108,7.8,6.6,{foe:'bee'}],
      [-.5,111,116,7.2,5.1,{move:2.1}],
      [1,119,131,6.7,10,{end:true}]
    ],
    extras:[[-12.25,26.5,30,2.75,3.5],[11.1,75.1,79.1,4.3,3.7]],
    gems:[[14,0,0],[15,0,0],[11,-2,1.5]],
    blocks:[[2.7,8,3.1,true]]
  },{
    name:'Searchlight Run', theme:'Carnival', checkpoint:7,
    path:[
      [0,-5,6,0,10,{start:true}],
      [0,9.25,14.75,.5,6.1,{block:1.8,foe:'sprout'}],
      [3.1,18,22,1.4,4.6,{move:2.2}],
      [6.6,25.5,30,2.3,4.7,{foe:'bee'}],
      [4.2,33.25,38,2.45,5.5,{spring:true}],
      [0,43,48,5.9,6.8,{tree:-1}],
      [-3.5,51.2,55.8,5.7,5.3,{move:2.5,foe:'bee'}],
      [-4,59,69,5.1,9,{tree:1,block:-2.9}],
      [-6.3,72.4,77,5.4,5.2,{foe:'sprout'}],
      [-3.5,80.5,85,6.3,4.4,{move:2}],
      [1,88,93,6,5.2,{spring:true}],
      [3,99,105,9.7,6.7,{foe:'bee'}],
      [.5,108.5,112.5,9,4.8,{move:2.4}],
      [-3,116,120.5,8.75,5,{foe:'sprout'}],
      [-1.5,124,128.5,9.25,5.3,{foe:'bee',move:1.5}],
      [2.3,132,144,9.5,10,{end:true}]
    ],
    extras:[[12.3,25.9,29.5,3,3.5],[-12,72.7,76.2,6.1,3.6],[-8.5,116.7,120.3,9.6,3.6]],
    gems:[[16,0,0],[17,0,0],[18,0,0]],
    blocks:[[-2.65,7.75,3.3,true]]
  }
]


courses.push(...moreCourses)
for(const [i,c] of courses.entries()){
  const [kind,name,hp,short,difficulty,tip]=champions[i]
  Object.assign(c,{short,difficulty,boss:{kind,name,hp,tip}})
  if(i<3){
    const last=c.path.at(-1)
    last[2]=last[1]+18.6;last[4]=15
  }
}
// Teach a single hazard before it reappears in a harder combination.
Object.assign(courses[0].path[4][5]??={}, {spin:1.32})
Object.assign(courses[1].path[3][5],{spikes:true})
Object.assign(courses[1].path[9][5],{spin:-1.85})
Object.assign(courses[2].path[3][5],{crumble:true})
Object.assign(courses[2].path[8][5],{lock:true})
Object.assign(courses[2].path[13][5],{spin:2.2})
export const platformCount=courses.length
courses.push(...operations)
export const courseNumber=i=>(1+Math.floor(i/3))+'-'+(i%3+1)

// Seeded randomness so every player in a room builds the same map from one number.
export function rng(seed){
  let a=seed>>>0
  return ()=>{
    a=(a+0x6D2B79F5)>>>0
    let t=Math.imul(a^a>>>15,a|1)
    t^=t+Math.imul(t^t>>>7,t|61)
    return ((t^t>>>14)>>>0)/4294967296
  }
}
export const newSeed=()=>1+Math.floor(Math.random()*2147483646)
// Each cleared course in a run raises the threat tier.
export const toughness=tier=>({foe:1+.05*tier,boss:1+.06*tier})

// Reshape the authored route within safe limits: islands drift sideways, rise or
// sink a little, widen and stretch into the gaps, so jumps never get harder than
// designed by more than a small margin. Anchors (start, checkpoints, springs,
// lifts and the arena) keep their place.
function reshape(level,platforms,r){
  const last=level.path.length-1,route=platforms.slice(0,last+1)
  // Moving, pushing or spinning islands keep their authored shape and place.
  const kinetic=p=>['move','slide','swing','gust','belt','spin','piston','pulse','jet','lift','surge'].some(k=>p[k])
  const pinned=p=>p.start||p.end||p.check||kinetic(p)
  // The first island stays lined up with the start, under the opening crates.
  const dx=route.map(p=>pinned(p)||p.i===1?0:(r()*2-1)*1.15)
  const dy=route.map((p,i)=>pinned(p)||p.spring||route[i-1]?.spring?0:(r()*2-1)*.5)
  // A climb may grow by at most .2 and a side step by at most .8 between neighbours.
  for(let pass=0;pass<3;pass++){
    for(let i=1;i<=last;i++){
      dy[i]=Math.min(dy[i],dy[i-1]+.2)
      dx[i]=Math.max(dx[i-1]-.8,Math.min(dx[i-1]+.8,dx[i]))
    }
    for(let i=last;i>0;i--){
      dy[i-1]=Math.max(dy[i-1],dy[i]-.2)
      dx[i-1]=Math.max(dx[i]-.8,Math.min(dx[i]+.8,dx[i-1]))
    }
    for(const [i,p] of route.entries())if(pinned(p)){dx[i]=0;dy[i]=0}
    dx[1]=0
  }
  for(const [i,p] of route.entries()){
    p.x=p.x0=p.x+dx[i];p.y=p.y0=p.y+dy[i]
    if(!pinned(p)){
      p.w+=r()*1.2
      // Grow into the gaps on either side, never shrink.
      const near=r()*.45,far=r()*.45
      p.l+=near+far;p.z=p.z0=p.z+(near-far)/2
    }
  }
  // Side islands follow the route island they sit beside.
  for(const p of platforms.slice(last+1)){
    const host=route.reduce((a,b)=>Math.abs(b.z-p.z)<Math.abs(a.z-p.z)?b:a)
    const i=host.i
    p.x=p.x0=p.x+dx[i]+(r()*2-1)*.5;p.y=p.y0=p.y+Math.max(-.25,dy[i]+(r()*2-1)*.15)
  }
  // One or two bonus islands with a supply crate and scrap, placed clear of everything else.
  const spots=route.filter(p=>!pinned(p)&&!p.spring&&!p.crumble&&p.i>1)
  const bonus=[],wanted=1+Math.floor(r()*2)
  for(let tries=0;tries<24&&bonus.length<wanted&&spots.length;tries++){
    const host=spots[Math.floor(r()*spots.length)]
    const side=Math.abs(host.x)>1.5?-Math.sign(host.x):r()<.5?-1:1
    for(const s of [side,-side]){
      const x=host.x+s*(host.w/2+3.1+1.8),z=host.z+(r()*2-1)*.8
      const clear=Math.abs(x)<10.5&&platforms.concat(bonus).every(q=>
        Math.abs(q.z-z)>(q.l+3.6)/2+1.2||Math.abs(q.x-x)>(q.w+3.6)/2+1.2)
      if(!clear)continue
      bonus.push({x,x0:x,y:host.y+.3,y0:host.y+.3,w:3.6,l:3.6,z,z0:z,extra:true,bonus:true})
      break
    }
  }
  for(const p of bonus){p.i=platforms.length;platforms.push(p)}
}

// Scrap on a reshaped island: a random pattern somewhere on its surface, with
// about as many pieces as the authored line so ammo from scrap stays the same.
function scatterCoins(p,r,add){
  const base=p.l<5||p.foe?2:3
  const count=Math.max(1,Math.min(p.l<5?3:4,base+Math.floor(r()*3)-1))
  const hx=Math.max(0,p.w/2-.8),hz=Math.max(0,p.l/2-.8)
  const span=Math.min(hz,(count-1)*.76),across=Math.min(hx,(count-1)*.8)
  const within=(v,h)=>Math.max(-h,Math.min(h,v))
  const pattern=['line','row','diagonal','arc'][Math.floor(r()*4)]
  const cx=(r()*2-1)*Math.max(0,hx-(pattern==='row'||pattern==='diagonal'?across:0))
  const cz=(r()*2-1)*Math.max(0,hz-(pattern==='row'?0:span))
  for(let j=0;j<count;j++){
    const t=count>1?j/(count-1)*2-1:0
    let dx=cx,dz=cz,h=1.03
    if(pattern==='line')dz+=t*span
    else if(pattern==='row')dx+=t*across
    else if(pattern==='diagonal'){dx+=t*across;dz+=t*span}
    else{dz+=t*span;h+=(1-t*t)*.75}
    add(p,within(dx,hx),within(dz,hz),'coin',h)
  }
}
// Crystals on a reshaped course: each authored crystal may stay or move to
// another safe spot in the same third of the course, so they stay spread out.
// Side islands take a crystal in the middle; route islands near one edge.
function placeGems(level,platforms,r,kinetic){
  const last=level.path.length-1,goal=platforms[last].z
  const third=z=>Math.min(2,Math.max(0,Math.floor(z/goal*3)))
  const safe=p=>!p.start&&!p.end&&!p.check&&!p.spring&&!p.crumble&&!p.lock&&!kinetic(p)&&p.w>=2.4&&p.i>1
  // No edge crystals on ice, where reaching for one slides you off.
  const spots=platforms.filter(p=>safe(p)&&(p.extra||!p.ice)).map(p=>p.extra?[p.i,0,(r()*2-1)*Math.max(0,p.l/2-1)]:
    [p.i,(r()<.5?-1:1)*Math.max(0,p.w/2-1),(r()*2-1)*Math.max(0,p.l/2-1)])
  const used=new Set()
  return level.gems.map(gem=>{
    const band=third(platforms[gem[0]].z)
    const options=spots.filter(([i])=>!used.has(i)&&third(platforms[i].z)===band)
    const pick=r()<.3||!options.length?gem:options[Math.floor(r()*options.length)]
    used.add(pick[0])
    return pick
  })
}

export function generate(index,players=1,mode='solo',{seed=0,tier=0,map=0}={}) {
  if(mode==='zombies'||mode==='battle'&&map)return field(map||1,players,mode==='zombies')
  if(mode==='battle')return battleWorld()
  const level=courses[index]
  if(level.operation)return operationWorld(level,players,mode,seed,tier,toughness(tier))
  const last=level.path.length-1
  const platforms=[...level.path,...level.extras].map(([x,from,to,y,w,opts],i)=>({
    i,x,x0:x,y,y0:y,w,z:-(from+to)/2,z0:-(from+to)/2,l:to-from,
    extra:i>last,check:i===level.checkpoint,...opts
  }))
  const r=seed?rng(seed):null
  if(r)reshape(level,platforms,r)
  // Pickups draw from their own stream so the same seed always gives the same map.
  const loot=seed?rng(seed^0x5bd1e995):null
  const kinetic=p=>['move','slide','swing','gust','belt','spin','piston','pulse','jet','lift','surge'].some(k=>p[k])
  const items=[],blocks=[],foes=[]
  const add=(p,dx,dz,type='coin',h=1.03)=>items.push({type,p,dx,dz,h})
  function block(x,d,y,pair=false) {
    blocks.push({x,y,z:-d,prize:true})
    if(pair)for(const s of [-1,1])blocks.push({x:x+1.395*s,y,z:-d,prize:false})
  }
  for(const spec of level.blocks)block(...spec)
  for(const p of platforms) {
    if(p.start){
      for(const [d,x,y] of [[3.1,-1.1,.82],[4.77,-.82,.99],[6.52,-.46,1.35]])add(p,x,-d-p.z,'coin',y)
    }else if(!p.extra){
      if(p.check||p.end){
        for(const dz of [3.8,2.35,1])add(p,0,dz)
      }else if(loot&&p.i>1&&!p.spring&&!kinetic(p)){
        scatterCoins(p,loot,add)
      }else{
        const count=p.spring||p.l<5||p.foe?2:3
        const offset=p.i===1?-.3:p.foe?.65:0
        for(let j=0;j<count;j++)add(p,offset,(count-1-2*j)*.76+(p.spring?1:0))
      }
    }
    if(p.foe)foes.push({p,kind:p.foe,x:p.x,y:p.y,z:p.z-1,phase:p.i*2.65})
    if(p.lock){
      p.switch={x:p.x,y:p.y+2.08,z:p.z+.55,lock:true,p}
      blocks.push(p.switch)
    }
    if(p.block)block(p.x+p.block,-p.z,2.87+p.y)
    if(p.bonus){
      blocks.push({x:p.x,y:p.y+2.87,z:p.z,prize:true})
      for(const dz of [-1,0,1])add(p,0,dz*.85)
    }
  }
  for(const [i,x,z] of loot?placeGems(level,platforms,loot,kinetic):level.gems)add(platforms[i],x,z,'gem',1.27)
  stockCourse(index,platforms,(p,dx,dz,type,arena=false)=>items.push({type,p,dx,dz,h:1.2,power:true,arena}),loot)
  const patrols=[
    [[2,1.8,-1.3],[5,2.2,2.8],[6,-2,0],[8,-1.6,0]],
    [[3,2,-.2],[5,-2,0],[6,-2,2],[7,1,0],[10,-1.8,1.4],[12,0,-1]],
    [[2,-1,1],[4,1.8,0],[5,2,-1],[7,2.5,2],[9,-1,0],[10,1.8,0],[11,-2,2],[13,1.8,-1]]
  ]
  // No surprise ambushes on collapsing or airborne launch pads.
  const guards=patrols[index]??platforms.filter(p=>!p.extra&&!p.start&&!p.end&&!p.check&&!p.crumble&&!p.spring&&!p.foe&&!p.lock)
    .map(p=>[p.i,(p.i%2?1:-1)*(p.w/2-1),-.85])
  for(const [i,dx,dz] of guards){
    const p=platforms[i],kind=p.foe==='bee'||(index>2&&i%3===1)?'sprout':'bee'
    foes.push({kind,p,dx,dz,x:p.x+dx,y:p.y,z:p.z+dz,phase:i*1.288+dx})
  }
  const gates=populate(index,foes,platforms,players)
  const arena=platforms[last],spec=level.boss
  const tough=toughness(tier)
  for(const f of foes){f.hp=f.max=Math.round(f.max*tough.foe)}
  const max=Math.round(spec.hp*(1+.42*(players-1))*tough.boss)
  const boss={team:mode==='coop',kind:'captain',p:arena,spec,x:arena.x,y:arena.y,z:arena.z,phase:0,
    r:spec.kind==='captain'?1.24:1.44,hp:max,max,stage:1,mask:0,orbs:[],cool:1.45,charge:0,cycle:0}
  foes.push(boss)
  return {coop:mode==='coop',gates,platforms,items,blocks,foes,boss,goal:{...arena,z:arena.z-5.2},checkpoint:platforms[level.checkpoint],level,seed,tier}
}
