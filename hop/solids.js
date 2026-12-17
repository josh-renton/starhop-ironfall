// Shared world geometry for traces, moving projectiles and blast visibility.
// Boxes use their centre on X/Z and their bottom and top on Y.
function surfaces(c,box,minZ,maxZ){
  if(c.solids)for(const b of c.solids){
    if(b.z+b.l/2<minZ||b.z-b.l/2>maxZ)continue
    box(b.x,b.bottom,b.z,b.w,b.top,b.l)
  }
  for(const p of c.platforms){
    if(p.sunk||p.patrol)continue
    const {x,y,z,w,l}=p
    box(x,p.cover?0:y-(p.move?1.7:4),z,w,y,l)
    if(p.piston){
      const low=y+(p.lower??3.96)
      box(x,low,z,w-.42,low+.92,1.69)
      box(x,y+4.57,z,w,y+4.97,1.42)
      for(const s of [-1,1])box(x+s*w*.26,low+.92,z,.49,low+4.08,.49)
    }
    if(p.pulse&&p.ext>.04)box(x,y,z,w,y+2,.16)
    if(p.swing&&p.bobX!=null)box(x+p.bobX,y+p.bobY-.75,z,1.55,y+p.bobY+.75,1.55)
    if(p.spin)box(x,y+.39,z,w,y+.82,.41,null,p.angle)
    if(p.pulse||p.piston)for(const s of [-1,1])box(x+s*(w/2-.18),y,z,.34,y+4.76,.38)
    if(p.check||p.end&&!c.bossOnly){
      const at=p.check?z-2.53:c.goal.z
      for(const s of [-1,1]){
        box(x+s*2.6,y,at,1,y+.24,.9)
        box(x+s*2.6,y+.24,at,.56,y+4.75,.56)
      }
      box(x,y+3.83,at,5.6,y+4.62,.52)
      if(p.end&&!c.boss.dead&&c.boss.hp>0)box(x,y,at,5.2,y+3.84,.16)
    }
  }
  for(const g of c.gates){
    const {p,guard,linked}=g
    if((!guard.dead&&guard.hp>0)||(c.coop&&!linked))box(p.x,p.y,p.z-2.53,p.w,p.y+4,.26)
  }
  for(const b of c.blocks){
    if(b.gone||b.used&&!b.prize)continue
    if(b.lock){
      box(b.x,b.p.y,b.p.z,b.p.w,b.p.y+4.22,.32)
      box(b.x,b.y-.96,b.z+.12,1.92,b.y+.96,.42,b)
    }else box(b.x,b.y-.68,b.z,1.36,b.y+.68,1.36,b)
  }
}

// Slab intersection. A shot starting inside a wall stops at its origin.
export function solidHit(c,a,d,range,ignore){
  let nearest=range,target=null,hit=false
  surfaces(c,(x,bottom,z,w,top,l,block,yaw)=>{
    if(ignore&&block===ignore)return
    let lo=0,hi=nearest
    function clip(q,v,min,max){
      if(Math.abs(v)<1e-9)return q>=min&&q<=max
      const u=(min-q)/v,t=(max-q)/v
      lo=Math.max(lo,Math.min(u,t));hi=Math.min(hi,Math.max(u,t))
      return hi>=lo
    }
    let ax=a.x-x,az=a.z-z,dx=d.x,dz=d.z
    if(yaw){
      const co=Math.cos(yaw),si=Math.sin(yaw)
      const rx=ax*co-az*si,rv=dx*co-dz*si
      az=ax*si+az*co;dz=dx*si+dz*co
      ax=rx;dx=rv
    }
    if(clip(az,dz,-l/2,l/2)&&clip(ax,dx,-w/2,w/2)&&clip(a.y,d.y,bottom,top)){
      nearest=lo;target=block??null;hit=true
    }
  },Math.min(a.z,a.z+d.z*range),Math.max(a.z,a.z+d.z*range))
  return hit?{t:target,d:nearest}:null
}
export function blocked(c,a,b,ignore){
  return !!solidHit(c,a,{x:b.x-a.x,y:b.y-a.y,z:b.z-a.z},.9999,ignore)
}
