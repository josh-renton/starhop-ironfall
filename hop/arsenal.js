// Weapons and power-ups shared by the simulation, the HUD and the Wi-Fi host.
// Slot 0 is the starting blaster. The others use limited ammo from pickups.
export const WEAPONS=[
  {id:'bubble',name:'Service Rifle',short:'Rifle',color:0xff3719,css:'#ff6a2c',range:41,
    tip:'Rapid fire · Reload with R'},
  {id:'scatter',name:'Breacher',short:'Breacher',color:0x2fd34b,css:'#43e05f',range:17,
    give:8,max:16,cool:.58,pellets:8,spread:.072,power:1,cap:5,pvp:2,
    tip:'Close-range spread · Up to 5 damage'},
  {id:'lance',name:'Arc Lance',short:'Lance',color:0x9b4dff,css:'#b277ff',range:48,
    give:6,max:12,cool:.7,power:3,pvp:2,pierce:true,
    tip:'Piercing beam · Cuts through bunkers and shades'},
  {id:'rocket',name:'Rocket Launcher',short:'Launcher',color:0x2c7dff,css:'#4f9bff',range:44,
    give:5,max:10,cool:.92,power:4,pvp:2,speed:25,radius:2.9,
    tip:'Splash damage · Blast your feet to rocket-jump'}
]
export const weaponIndex=Object.fromEntries(WEAPONS.map((w,i)=>[w.id,i]))
export const SHIELD=3
export const POWERUPS=new Set(['shield','scatter','lance','rocket'])
// Respawn delays in seconds. Arena pickups come back quickly for long fights.
export const RESPAWN={course:28,arena:12,battle:11}

// Weapons arrive in a rotating order so every course introduces a new pairing.
const rotation=['scatter','lance','rocket']
// With a random stream r, the order, island, side and spot all vary per map.
export function stockCourse(index,platforms,add,r=null){
  const safe=platforms.filter(p=>!p.extra&&!p.start&&!p.end&&!p.check&&!p.crumble&&!p.spring&&
    !p.lock&&!p.spin&&!p.swing&&!p.jet&&!p.pulse&&!p.piston&&p.w>=4.2)
  const side=(p,s)=>s*Math.min(p.w/2-.95,2.3)*(r?.35+.65*r():1)
  const flip=s=>r&&r()<.5?-s:s
  const depth=p=>r?(r()*2-1)*Math.max(0,p.l/2-1.2):.4
  const taken=new Set()
  const at=(fraction,type,s)=>{
    const f=r?Math.max(.05,Math.min(.95,fraction+(r()*2-1)*.1)):fraction
    let k=Math.min(safe.length-1,Math.floor(safe.length*f))
    // Two weapons never share an island.
    while(r&&taken.has(k)&&k<safe.length-1)k++
    const p=safe[k]
    if(p){taken.add(k);add(p,side(p,flip(s)),depth(p),type)}
  }
  const order=rotation.map((_,i)=>rotation[(index+i)%3])
  if(r)for(let i=order.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
  const [a,b,c]=order
  at(.22,a,1)
  at(.5,'shield',-1)
  at(.74,b,1)
  // The last checkpoint before the boss restocks the second weapon.
  const checks=platforms.filter(p=>p.check)
  const last=checks.at(-1)
  if(last)add(last,side(last,flip(-1)),1.6,b)
  // Arena: a shield and the third weapon on either flank, back from the gate.
  const arena=platforms.find(p=>p.end)
  if(arena){
    const dx=Math.min(arena.w/2-1.3,5.4)*flip(1)
    add(arena,-dx,arena.l/2-3.2,'shield',true)
    add(arena,dx,arena.l/2-3.2,c,true)
  }
}
// Prism Plaza: mirrored pickups so neither spawn has the advantage.
export function stockArena(platforms,add){
  const floor=platforms[0]
  add(floor,-8.2,8.4,'scatter');add(floor,8.2,-8.4,'scatter')
  for(const p of platforms){
    if(p.spring)add(p,0,2.6,'rocket')
    else if(p.cover&&Math.abs(p.z)<.1)add(p,0,0,'lance')
    else if(p.cover&&Math.abs(p.z)>7)add(p,0,0,'shield')
  }
}
