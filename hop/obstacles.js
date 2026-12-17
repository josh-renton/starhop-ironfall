// Visuals and collision share these poses. All periodic motion uses the race clock.
const clamp=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n))
const tau=Math.PI*2
export function platforms(g,dt){
  const t=g.time
  for(const p of g.course.platforms){
    const a=t*1.26+p.i*.6,ox=p.x,oy=p.y,oz=p.z
    if(p.move)p.x=p.x0+p.move*Math.sin(a)
    if(p.lift)p.y=p.y0+p.lift*Math.sin(t*1.57+p.i)
    if(p.slide)p.z=p.z0+p.slide*Math.sin(t*1.43+p.i)
    p.sunk=false
    if(p.crumble&&p.touched!=null){
      const age=t-p.touched
      p.sunk=age>1.08&&age<3.86
      if(age>3.86)p.touched=null
    }
    if(g.ground===p){
      if(p.sunk){
        g.ground=null;g.coyote=.14
        g.sound.play('break');g.view.spray(p.x,p.y,p.z,18)
      }else{
        g.pos.x+=p.x-ox;g.pos.y+=p.y-oy;g.pos.z+=p.z-oz
        if(g.active&&p.belt)g.pos.x+=p.belt*dt
      }
    }
    if(p.gust&&Math.abs(g.pos.z-p.z)<p.l*.5+1.35&&Math.abs(g.pos.x-p.x)<p.w*.5+1.2&&g.active){
      g.pos.x+=dt*p.gust*(.76+.24*Math.sin(t*3))
    }
    if(p.spin)p.angle=t*p.spin+.7*p.i
    if(p.swing){
      p.angle=Math.sin(t*p.swing+p.i)*.967
      p.bobX=3.52*Math.sin(p.angle)
      p.bobY=4.35-3.52*Math.cos(p.angle)
    }
    if(p.spikes||p.pulse||p.jet||p.piston){
      const duration=p.jet?2.65:p.pulse?2.25:p.piston?3:2.9
      const u=(t/duration+p.i*.312)%1
      p.warn=u>.37&&u<=.58
      p.ext=clamp(Math.min((u-.58)*10,(1-u)*7))
      p.lower=3.96-p.ext*3.86
      p.surge=1+.22*Math.sin(t*tau*2)
    }
  }
}
export function encounter(g){
  const {pos:v,course:c}=g
  let hint=''
  for(const p of c.platforms){
    const x=v.x-p.x,y=v.y-p.y,z=v.z-p.z
    if(z>12||z< -p.l*.6||p.sunk)continue
    if(p.switch&&!p.switch.gone){
      if(z>=0)hint='Shoot the bullseye to open the gate'
      if(z<1.68&&z>-.12){v.z=p.z+1.68;g.vel.z=Math.max(0,g.vel.z)}
    }
    if(p.crumble&&p===g.ground&&p.touched==null){
      p.touched=g.time;g.sound.play('warn')
    }
    if(!hint&&z>-.55&&z<9){
      if(p.piston)hint='Cross when the press lifts'
      if(p.swing)hint='Dodge the pendulum'
      if(p.gust)hint=p.gust<0?'Wind pushes left':'Wind pushes right'
      if(p.jet)hint='Avoid the eruption'
      if(p.belt)hint=p.belt<0?'Belt moves left':'Belt moves right'
      if(p.crumble)hint='Crumbling floor • Keep moving'
      if(p.ice)hint='Ice • Brake early'
      if(p.spin)hint='Jump the spinning bar'
      if(p.spikes)hint='Jump the spikes'
      if(p.pulse)hint='Cross on green'
    }
    if(y< -1.9||Math.abs(x)>p.w*.5+.12)continue
    if(p.spin&&y<.92&&y> -1.35){
      const cos=Math.cos(p.angle),sin=Math.sin(p.angle)
      if(Math.abs(z*cos+x*sin)<.39&&Math.abs(x*cos-z*sin)<p.w*.51)g.hurt()
    }
    if(p.swing&&Math.hypot(x-p.bobX,z)<.99&&y<p.bobY+.76&&y+1.9>p.bobY-.76)g.hurt()
    if(p.piston&&p.ext>.03&&Math.abs(z)<1.04&&y+1.8>p.lower&&y<p.lower+.86)g.hurt()
    if(p.ext>.08){
      if(p.spikes&&Math.abs(z)<.76&&y<p.ext*.95)g.hurt()
      if(p.jet&&Math.hypot(x,z)<1.3&&y<p.ext*3.7)g.hurt()
      if(p.pulse&&Math.abs(z)<.32&&y<1.91&&p.ext>.45)g.hurt()
    }
  }
  for(const {p,guard,linked,pads} of c.gates){
    if(guard.dead&&(!g.coop||linked))continue
    const dz=v.z-p.z
    if(dz< -2){v.z=p.z-2;g.vel.z=Math.max(g.vel.z,0)}
    if(dz<11){
      if(!guard.dead)hint=(guard.z>v.z?'Behind you • ':'')+'Defeat '+guard.name+' to unlock'
      else hint=pads===3||(pads&&g.net?.alone?.())?'Charging the gate…':g.net?.alone?.()?'Stand on a pad':'Stand on separate pads together'
      break
    }
  }
  g.hazardHint=hint
}
