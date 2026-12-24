import {garrison} from './guards.js'
// Distances in the plans run down the street, along -Z. Each district has a
// designated officer, two alternate approaches and a shared extraction lane.
// The browser and room host construct identical doorways, windows and cover.
export const operations=[
  {
    name:'Port Meridian',short:'Meridian',operation:'harbor',themeIndex:4,difficulty:'Regular',
    detail:'Cargo lanes and loading bays',width:68,finish:198,
    boss:{kind:'gear',name:'Gearhulk',hp:29,tip:'Sidestep its volleys and use the blast walls.'},
    // x, distance, width, depth, roof height, sign
    buildings:[
      [-16,23,22,26,10,'WAREHOUSE 04'],[19,20,16,20,7,'DISPATCH'],
      [13,49,26,20,12,'CUSTOMS'],[-20,51,14,14,6,'WEIGH IN'],
      [0,92,32,24,12,'TRANSIT HALL'],[23,116,14,18,7,'FUEL'],
      [-16,121,24,22,9,'DRY DOCK'],[16,160,20,22,9,'STORES'],
      [-19,159,16,24,8,'EXPORT']
    ],
    // Cover types and their actual footprints.
    cover:[
      ['truck',5,16,3,8],['crate',-2,27,3,2],['cargo',-14,40,12,3],
      ['cargo',-6,51,3,12],['bar',5,33,5,1],['bar',-20,65,7,1],
      ['cargo',-23,90,3,12],['truck',22,91,3,8],['bar',7,109,6,1],
      ['cargo',4,122,3,11],['crate',12,128,3,3],['truck',-5,156,3,8],
      ['cargo',4,166,3,10],['bar',-6,171,5,1]
    ],
    sections:[
      {gate:[-10,70],guard:[13,49],patrol:[[-16,22],[1,21],[19,20,'gunner'],[-14,33],[9,35],[-20,51],[-3,61]]},
      {gate:[12,140],guard:[-16,121],patrol:[[-9,77],[0,92,'gunner'],[22,80],[-20,101],[11,99],[23,116],[1,113,'gunner'],[11,131]]},
      {patrol:[[10,148],[-19,159],[16,160,'gunner'],[0,166],[-10,176]]}
    ],
    gems:[[-16,27],[23,116],[-19,165]],
    supplies:[[-1,7,'scatter'],[19,24,'shield'],[-20,56,'lance'],[0,97,'rocket'],[22,98,'shield'],[-11,112,'scatter'],[16,155,'lance']]
  },{
    name:'Whiteout Base',short:'Whiteout',operation:'arctic',themeIndex:3,difficulty:'Veteran',
    detail:'Snowfields and research labs',width:76,finish:223,
    boss:{kind:'frost',name:'Frostfang',hp:34,tip:'Strafe out of the icefall and shoot down incoming darts.'},
    buildings:[
      [0,24,28,28,8,'RESEARCH 01'],[-25,29,14,30,7,'MEDICAL'],
      [26,43,16,26,10,'UPLINK'],[-12,59,32,22,8,'BIO LAB'],
      [20,104,24,24,10,'SATCOM'],[-20,105,24,24,8,'HABITAT'],
      [0,136,40,26,11,'REACTOR 02'],[25,178,18,22,6,'AIRLOCK'],
      [-21,181,20,32,9,'POWER'],[0,181,14,22,7,'SECURITY']
    ],
    cover:[
      ['truck',21,14,3,8],['bar',-20,8,6,1],['bar',6,44,7,1],
      ['crate',15,62,3,3],['truck',-32,58,3,8],['bar',-3,74,6,1],
      ['truck',0,105,3,8],['crate',-8,89,3,3],['bar',16,120,6,1],
      ['truck',28,134,3,8],['bar',-25,139,6,1],['crate',-16,153,3,3],
      ['bar',9,167,6,1],['truck',11,187,3,8],['crate',-5,197,3,3]
    ],
    sections:[
      {gate:[13,80],guard:[-12,59],patrol:[[1,20],[-25,29],[20,25,'gunner'],[-6,36],[26,43],[-7,51,'gunner'],[9,62],[-18,72]]},
      {gate:[-10,159],guard:[0,136],patrol:[[17,90],[-20,105],[20,104,'gunner'],[4,111],[-8,119],[28,126],[-11,136,'gunner'],[11,136],[-24,150]]},
      {patrol:[[-9,168],[25,178,'gunner'],[0,181],[-21,181,'gunner'],[7,195],[-17,201]]}
    ],
    gems:[[-25,36],[20,108],[25,184]],
    supplies:[[2,6,'lance'],[1,29,'shield'],[26,48,'scatter'],[-19,63,'rocket'],[-20,109,'shield'],[20,98,'lance'],[-9,136,'scatter'],[-21,188,'shield']]
  },{
    name:'Neon District',short:'District',operation:'city',themeIndex:7,difficulty:'Elite',
    detail:'Hotel lobbies and backstreets',width:72,finish:246,
    boss:{kind:'neon',name:'Overload',hp:39,tip:'Watch for tracking shots. Destroy the shield nodes first.'},
    buildings:[
      [-15,19,20,26,19,'HOTEL VELA'],[17,22,22,30,14,'ARCADE'],
      [-21,52,18,24,12,'METRO'],[11,61,32,30,22,'GRAND PLAZA'],
      [-19,107,24,24,16,'PALACE'],[18,109,20,22,10,'RAMEN'],
      [-5,139,24,24,20,'CLUB 72'],[20,147,18,28,16,'TOWER'],
      [-25,148,10,26,9,'MARKET'],[-16,197,24,32,16,'EXCHANGE'],
      [19,190,20,22,22,'HOTEL ION'],[15,214,18,16,12,'TRANSIT']
    ],
    cover:[
      ['truck',0,21,3,7],['bar',-11,36,6,1],['crate',1,41,3,3],
      ['bar',-24,72,6,1],['truck',-10,61,3,7],['crate',31,53,3,3],
      ['bar',7,94,6,1],['truck',2,115,3,8],['bar',-20,124,6,1],
      ['crate',15,127,3,3],['truck',-9,162,3,7],['bar',22,165,6,1],
      ['truck',3,192,3,8],['bar',0,205,6,1],['crate',-12,218,3,3]
    ],
    sections:[
      {gate:[-18,86],guard:[11,61],patrol:[[-3,14],[17,22,'gunner'],[-15,19],[4,32],[-21,52,'gunner'],[18,41],[-1,59],[30,68,'gunner'],[-7,77]]},
      {gate:[16,172],guard:[-5,139],patrol:[[-17,94],[18,109],[-19,107,'gunner'],[-4,116],[2,125,'gunner'],[-25,148],[20,147,'gunner'],[7,154],[0,163]]},
      {patrol:[[14,182],[0,187,'gunner'],[-16,197],[19,190],[-9,210,'gunner'],[15,214],[-1,220]]}
    ],
    gems:[[17,29],[-25,154],[-16,204]],
    supplies:[[-2,6,'scatter'],[-15,25,'lance'],[-21,57,'shield'],[11,69,'rocket'],[18,114,'shield'],[-19,113,'lance'],[20,153,'rocket'],[-16,190,'shield'],[19,195,'scatter']]
  }
]

// Each ground floor has four entrances and open firing windows. Boxes above
// head height still stop bullets. No separate invisible building colliders.
export const doorHalfWidth=(level,d)=>level.operation==='arctic'&&d===24?3.15:2.1
function architecture(level){
  const solids=[]
  const add=(style,x,d,w,l,top,bottom=0)=>solids.push({style,x,z:-d,w,l,top,bottom,y:top})
  const width=level.width,length=level.finish+14
  for(const s of [-1,1])add('edge',s*(width/2+.5),length/2-7,1,length,5)
  for(const d of [-7,level.finish+7])add('edge',0,d,width,1,5)
  for(const [x,d,w,l,h] of level.buildings){
    add('upper',x,d,w+.48,l+.48,h,4.3)
    for(const side of [-1,1]){
      for(const across of [true,false]){
        const size=across?w:l,offset=side*(across?l:w)/2
        const wall=(start,end,bottom,top)=>{
          const mid=(start+end)/2
          add('wall',x+(across?mid:offset),d+(across?offset:mid),
            across?end-start:.48,across?.48:end-start,top,bottom)
        }
        const edge=size/2+.24,gap=across?doorHalfWidth(level,d):1.65
        wall(-edge,edge,3.25,4.3)
        for(const s of [-1,1]){
          const panel=(a,b,lo=0,hi=3.25)=>wall(s<0?-b:a,s<0?-a:b,lo,hi)
          if(size<14)panel(gap,edge)
          else{
            const center=(gap+edge)/2
            panel(gap,center-1.38);panel(center+1.38,edge)
            panel(center-1.38,center+1.38,0,1.08)
            panel(center-1.38,center+1.38,2.61,3.25)
          }
        }
      }
      // Offset work bays break up long lines of sight inside.
      add('desk',x+side*w*.25,d+side*l*.22,Math.min(5,w*.28),1.5,1.23)
      if(w>=20)add('rack',x+side*w*.32,d-side*l*.24,1.6,l*.24,3.1)
    }
  }
  for(const [style,x,d,w,l] of level.cover)
    add(style,x,d,w,l,{cargo:3.5,crate:2.5,truck:2.85,bar:1.16}[style])
  const openings=level.sections.filter(s=>s.gate).map(s=>s.gate).concat([[0,level.finish]])
  for(const [x,d] of openings){
    for(const s of [-1,1]){
      const edge=s*width/2,post=x+s*2.6
      add('bunker',(edge+post)/2,d,Math.abs(edge-post),1.05,6)
    }
    add('bunker',x,d,5.2,1.05,6,3.88)
  }
  for(const s of [-1,1]){
    add('crate',s*8,level.finish-16,3,3,2.5)
    add('bar',s*13,level.finish-7,6,1,1.16)
  }
  return solids
}

export function operationWorld(level,players,mode,seed,tier,tough){
  const solids=architecture(level),platforms=[],items=[],gates=[],foes=[]
  function anchor(x,d,w,l,flags){
    const p={i:platforms.length,x,y:0,z:-d,w,l,...flags}
    platforms.push(p)
    return p
  }
  const base=anchor(0,level.finish/2,level.width+2,level.finish+16,{start:true})
  function soldier(x,d,kind='rifleman'){
    const p=anchor(x,d,3.5,3.5,{patrol:true})
    const keeper=kind==='officer',heavy=kind==='gunner'
    const hp=Math.round((keeper?6+players:heavy?5:3)*tough.foe)
    const f={kind,keeper,soldier:true,p,x,y:0,z:-d,dx:0,dz:0,hp,max:hp,r:1,phase:p.i*1.77+seed%11,
      cool:1.1,cycle:0,charge:0,name:keeper?'Officer':heavy?'Gunner':'Rifleman',
      tip:keeper?'Eliminate to unlock the gate':heavy?'Break line of sight when it opens up':'Keep moving, use cover'}
    foes.push(f)
    return f
  }
  for(const section of level.sections){
    for(const spec of section.patrol)soldier(...spec)
    if(!section.gate)break
    const guard=soldier(...section.guard,'officer')
    const [x,d]=section.gate,p=anchor(x,d-2.53,5.2,6.3,{check:true})
    gates.push({p,guard,linked:false,pads:0})
  }
  const arena=anchor(0,level.finish-10,38,28,{end:true})
  const goal={x:0,y:0,z:-level.finish}
  const spec=level.boss,max=Math.round(spec.hp*(1+.42*(players-1))*tough.boss)
  const boss={team:mode==='coop',kind:'captain',p:arena,spec,x:0,y:0,z:arena.z,phase:0,
    r:1.44,hp:max,max,stage:1,mask:0,orbs:[],cool:1.45,charge:0,cycle:0}
  foes.push(boss)
  const loot=(x,d,type,p=base)=>items.push({p,dx:x-p.x,dz:-d-p.z,h:1.15,type,
    power:type!=='coin'&&type!=='gem',arena:p===arena})
  for(const [x,d] of level.gems)loot(x,d,'gem')
  for(const item of level.supplies)loot(...item)
  for(const [x,d,type] of [[-5,19,'rocket'],[5,19,'shield'],[13,12,'lance'],[-13,12,'scatter']])
    loot(x,level.finish-d,type,arena)
  for(const {p} of gates)for(const dz of [1,2.5,4])loot(p.x,-p.z-dz,'coin')
  for(const [x,d] of level.buildings)for(const side of [-1,1])loot(x+side*2,d,'coin')
  const world={level,operation:level.operation,flat:true,coop:mode==='coop',seed,tier,platforms,items,
    gates,foes,boss,checkpoint:gates[0].p,goal,blocks:[],solids,walls:solids.filter(b=>b.bottom<2)}
  garrison(world,seed)
  return world
}
