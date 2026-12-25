// North stays at the top of the map. The gold marker follows the next
// objective, including a gate another teammate has already unlocked.
import {blocked} from './solids.js'
import {CRATES,BOSS,unneeded} from './survival.js'
import {WEAPONS,weaponIndex} from './arsenal.js'
import {crateTint} from './pickup-art.js'
function objective(g){
  const c=g.course
  for(const [i,{p,guard,linked}] of c.gates.entries()){
    if(!guard.dead)return [guard,'Eliminate officer']
    if(g.coop&&!linked)return [p,'Link pads']
    if(g.pos.z>p.z-2.53)return [p,'Gate 0'+(i+1)]
  }
  return g.boss.dead?[c.goal,'Extract']:[g.boss,'Eliminate '+g.boss.spec.name]
}
// Which way to turn for something, as arrows either side of its label.
function bearing(g,o,name){
  const p=g.pos,heading=Math.atan2(p.x-o.x,p.z-o.z)-g.yaw
  const angle=Math.atan2(Math.sin(heading),Math.cos(heading))
  const label=name+'  ·  '+Math.round(Math.hypot(o.x-p.x,o.z-p.z))+' m'
  return angle>1?'‹  '+label:angle< -1?label+'  ›':label
}
function arrow(ctx,g){
  ctx.translate(g.pos.x,g.pos.z);ctx.rotate(-g.yaw)
  ctx.beginPath();ctx.moveTo(0,-3.1);ctx.lineTo(2.3,2.5);ctx.lineTo(0,1.45);ctx.lineTo(-2.3,2.5);ctx.closePath()
  ctx.lineWidth=.68;ctx.strokeStyle='#080b0e';ctx.stroke();ctx.fillStyle='white';ctx.fill()
}
const crateName=kind=>kind==='cache'?'Dropped weapons':(WEAPONS[weaponIndex[kind]]?.short??kind[0].toUpperCase()+kind.slice(1))+' crate'
// Zombies: the whole yard at once. Every zombie shows, so the last few of a wave
// are easy to find, and so does every crate that is still waiting.
export const YARD={width:220,height:264,scale:4.3}
function yard(ctx,caption,g){
  const c=g.course,{width:w,height:h,scale:k}=YARD
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#0e161b';ctx.fillRect(0,0,w,h)
  ctx.setTransform(k,0,0,k,w/2,h/2)
  ctx.fillStyle='#778c961e'
  for(let i=-24;i<=24;i+=8)ctx.fillRect(i,-30,.17,60)
  for(let i=-24;i<=24;i+=8)ctx.fillRect(-25,i,50,.17)
  for(const b of c.platforms)if(b.cover){
    ctx.fillStyle=b.edge?'#c6c9bb':'#5b6b73';ctx.fillRect(b.x-b.w/2,b.z-b.l/2,b.w,b.l)
  }
  // The caption leads to the nearest crate you can use, or failing that any crate.
  let near=null,gap=Infinity
  for(const a of c.items){
    if(!a.drop||a.got||a.pending)continue
    const kind=CRATES[a.kind],d=Math.hypot(a.dx-g.pos.x,a.dz-g.pos.z)+(unneeded(a,g.heart)?1e3:0)
    if(d<gap){gap=d;near=[{x:a.dx,z:a.dz},crateName(kind)]}
    // White plates with the same mark as the crate itself, faint until they land.
    ctx.globalAlpha=a.h>a.floor+.5?.6:1
    ctx.fillStyle='#080b0e';ctx.fillRect(a.dx-1.85,a.dz-1.85,3.7,3.7)
    ctx.fillStyle='#f2eee2';ctx.fillRect(a.dx-1.45,a.dz-1.45,2.9,2.9)
    ctx.fillStyle='#'+crateTint(kind).toString(16).padStart(6,'0')
    if(kind==='health'){ctx.fillRect(a.dx-1.15,a.dz-.4,2.3,.8);ctx.fillRect(a.dx-.4,a.dz-1.15,.8,2.3)}
    else ctx.fillRect(a.dx-1.45,a.dz-.8,2.9,1.6)
    ctx.globalAlpha=1
  }
  const dot=(o,color,r)=>{
    ctx.beginPath();ctx.arc(o.x,o.z,r,0,2*Math.PI)
    ctx.lineWidth=.45;ctx.strokeStyle='#080b0e';ctx.stroke();ctx.fillStyle=color;ctx.fill()
  }
  for(const f of c.foes)if(!f.dead)dot(f,'#ff4b3d',f.type===BOSS?2.1:.65+.35*f.r)
  for(const o of g.net?.allies()??[])dot(o,'#69deff',1.25)
  if(!g.out)arrow(ctx,g)
  caption.textContent=near?bearing(g,...near):'No crates waiting'
}
export function radar(canvas,caption){
  const ctx=canvas.getContext('2d')
  let last=-1
  return g=>{
    const now=performance.now()
    if(now-last<60)return
    last=now
    const size=g.zombies?YARD:{width:288,height:216}
    if(canvas.width!==size.width)Object.assign(canvas,{width:size.width,height:size.height})
    if(g.zombies){yard(ctx,caption,g);return}
    const [goal,name]=objective(g),p=g.pos,c=g.course
    caption.textContent=bearing(g,goal,name)
    const k=4,h=canvas.height/2,w=canvas.width/2
    ctx.setTransform(k,0,0,k,w-k*p.x,h-k*p.z)
    ctx.fillStyle='#0e161bea';ctx.fillRect(p.x-w/k,p.z-h/k,2*w/k,2*h/k)
    for(const [x,d,a,b] of c.level.buildings){
      ctx.fillStyle='#39474d';ctx.fillRect(x-a/2,-d-b/2,a,b)
    }
    ctx.fillStyle='#778c961e'
    for(let i=-40;i<=40;i+=8)ctx.fillRect(i,-260,.17,270)
    for(let i=0;i<=260;i+=8)ctx.fillRect(-40,-i,80,.17)
    for(const b of c.walls){
      if(Math.abs(b.z-p.z)>h/k+b.l/2)continue
      ctx.fillStyle=b.style==='wall'||b.style==='bunker'?'#c6c9bb':'#819198'
      const a=Math.max(.65,b.w),l=Math.max(.65,b.l)
      ctx.fillRect(b.x-a/2,b.z-l/2,a,l)
    }
    for(const gate of c.gates){
      ctx.fillStyle=!gate.guard.dead||g.coop&&!gate.linked?'#fa5243':'#31ffad'
      ctx.fillRect(gate.p.x-2.6,gate.p.z-2.94,5.2,.88)
    }
    function dot(o,color,r){
      ctx.beginPath();ctx.arc(o.x,o.z,r,0,2*Math.PI)
      ctx.fillStyle=color;ctx.fill()
    }
    for(const f of c.foes){
      if(f.dead||Math.hypot(f.x-p.x,f.z-p.z)>24)continue
      if(!blocked(c,{x:p.x,y:p.y+1.9,z:p.z},{x:f.x,y:f.y+f.r,z:f.z}))dot(f,'#ff4b3d',.96)
    }
    if(g.coop)for(const o of g.net?.allies()??[])dot(o,'#69deff',1.21)
    ctx.save()
    const shrink=Math.max(1,Math.abs(goal.x-p.x)*k/(w-13),Math.abs(goal.z-p.z)*k/(h-13))
    ctx.translate(p.x+(goal.x-p.x)/shrink,p.z+(goal.z-p.z)/shrink)
    ctx.rotate(Math.PI/4);ctx.fillStyle='#ffbb24';ctx.fillRect(-1.74,-1.74,3.48,3.48)
    ctx.fillStyle='#34281a';ctx.fillRect(-.79,-.79,1.58,1.58)
    ctx.restore()
    arrow(ctx,g)
  }
}
