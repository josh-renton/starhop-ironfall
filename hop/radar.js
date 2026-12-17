// North stays at the top of the map. The gold marker follows the next
// objective, including a gate another teammate has already unlocked.
import {blocked} from './solids.js'
function objective(g){
  const c=g.course
  for(const [i,{p,guard,linked}] of c.gates.entries()){
    if(!guard.dead)return [guard,'Eliminate officer']
    if(g.coop&&!linked)return [p,'Link pads']
    if(g.pos.z>p.z-2.53)return [p,'Gate 0'+(i+1)]
  }
  return g.boss.dead?[c.goal,'Extract']:[g.boss,'Eliminate '+g.boss.spec.name]
}
export function radar(canvas,caption){
  const ctx=canvas.getContext('2d')
  let last=-1
  return g=>{
    const [goal,name]=objective(g),p=g.pos,c=g.course
    const now=performance.now()
    if(now-last<60)return
    last=now
    const distance=Math.hypot(goal.x-p.x,goal.z-p.z)
    const heading=Math.atan2(p.x-goal.x,p.z-goal.z)-g.yaw
    const angle=Math.atan2(Math.sin(heading),Math.cos(heading))
    const arrow=angle>1?'‹  ':angle< -1?'  ›':''
    caption.textContent=(angle>0?arrow:'')+name+'  ·  '+Math.round(distance)+' m'+(angle<0?arrow:'')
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
    ctx.translate(p.x,p.z);ctx.rotate(-g.yaw)
    ctx.beginPath();ctx.moveTo(0,-3.1);ctx.lineTo(2.3,2.5);ctx.lineTo(0,1.45);ctx.lineTo(-2.3,2.5);ctx.closePath()
    ctx.lineWidth=.68;ctx.strokeStyle='#080b0e';ctx.stroke();ctx.fillStyle='white';ctx.fill()
  }
}
