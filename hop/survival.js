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
    for(const [dx,dz,type] of [[3,19,'scatter'],[20,10,'shield'],[-11,3,'lance'],[0,5,'rocket']]){
      items.push({p:base,dx:dx*s,dz:dz*s,h:1.2,type,power:true,arena:true})
    }
  }
  if(map===2)for(const a of items)if(a.type==='lance')a.dx*=1.5
  const c={map,flat:true,battle:!zombies,platforms,items,checkpoint:base,foes:[],blocks:[],gates:[],
    goal:{x:0,y:0,z:-30},boss:{hp:0,max:1,dead:true,distance:Infinity,mask:0,stage:1}}
  if(!zombies)return c
  c.horde={wave:1,kills:0,left:0,wait:0,players,serial:0}
  c.horde.left=quota(c.horde)
  // A fixed pool bounds both rendering cost and frame size, even late in a run.
  for(let i=0;i<24;i++){
    const type=i%6===5?2:i%3===2?1:0
    c.foes.push({kind:'zombie',type,p:base,x:0,y:0,z:0,phase:i*1.73,hp:0,dead:true,
      name:['Walker','Runner','Brute'][type],tip:['Keep moving','Fast pursuit','Heavy armor'][type],
      r:[.93,.82,1.15][type],generation:0,flash:0})
  }
  return c
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const quota=h=>5+3*h.wave+4*(h.players-1)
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
function spawn(c,team){
  const h=c.horde
  const preferred=h.wave>=2&&h.serial%6===5?2:h.serial%3===2?1:0
  const slot=c.foes.find(f=>!f.hp&&f.type===preferred)||c.foes.find(f=>!f.hp&&f.type<=h.wave)
  if(!slot)return
  for(let i=0;i<entries.length;i++){
    const [x,z]=entries[(h.serial+i)%entries.length],spot={x,z}
    if(team.some(p=>distance(p,spot)<10)||c.foes.some(f=>f.hp&&distance(f,spot)<1.8))continue
    const hp=[2,2,6][slot.type]+Math.min(6,Math.floor((h.wave-1)/3))
    Object.assign(slot,{x,z,hp,max:hp,dead:false,generation:++h.serial,routeTime:0,flash:0})
    h.left--;h.wait=Math.max(.22,1.06-.068*h.wave-.12*(team.length-1))
    break
  }
}
export function advance(c,dt,team){
  if(!team.length||dt<=0)return
  const h=c.horde,nav=navigation(c)
  h.wait-=dt
  if(!h.left&&!c.foes.some(f=>f.hp)){
    if(!h.rest){h.rest=true;h.wait=5}
    if(h.wait>0)return
    h.wave++;h.rest=false;h.players=team.length;h.left=quota(h)
  }
  if(h.left&&h.wait<=0)spawn(c,team)
  for(const f of c.foes){
    if(!f.hp)continue
    const target=team.reduce((a,b)=>distance(a,f)<distance(b,f)?a:b)
    f.routeTime-=dt
    if(f.routeTime<=0||f.corner&&distance(f,f.corner)<.085){
      f.corner=nav.corner(f,target);f.routeTime=.29
    }
    const aim=f.corner||target,d=distance(f,aim)
    const speed=[2.85,4.65,2.3][f.type]+Math.min(2.8,(h.wave-1)*.17)
    let step=Math.min(speed*dt,d)
    if((!f.corner&&d<.85)||!d)continue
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
export function swarmFrame(c){
  const {wave,kills,left,wait,rest}=c.horde
  const active=[]
  c.foes.forEach((f,i)=>{
    if(f.hp)active.push([i,f.generation,Math.round(f.x*100),Math.round(f.z*100),Math.round(f.yaw*100)||0,f.hp])
  })
  return {wave,kills,left,rest:rest?Math.ceil(wait):0,active}
}
export function syncSwarm(c,frame){
  const {wave,kills,left,rest,active}=frame
  Object.assign(c.horde,{wave,kills,left,rest,wait:rest})
  for(const f of c.foes){f.dead=true;f.hp=0}
  for(const [i,id,x,z,yaw,hp] of active){
    const f=c.foes[i]
    if(f.generation!==id)Object.assign(f,{x:x/100,z:z/100,generation:id,max:hp,flash:0})
    Object.assign(f,{dead:false,hp,tx:x/100,tz:z/100,yaw:yaw/100})
  }
}
