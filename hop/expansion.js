// Geometry is authored in jump-sized sections. Each row gives the horizontal
// centre, landing height, gap, length, width and features of the next island.
function trek(name,theme,rows,detours){
  const path=[[0,-5,6,0,11,{start:true}]]
  let d=6
  for(const [x,y,gap,len,w,features={}] of rows){
    const from=d+gap
    d=from+len
    path.push([x,from,d,y,w,features])
  }
  const [x,,,y]=path.at(-1)
  path.push([x*.45,d+4.4,d+23,y+.1,15,{end:true}])
  const extras=[],gems=[]
  for(const [i,offset,rise] of detours){
    const [cx,a,b,h]=path[i],z=(a+b)/2
    extras.push([cx+offset,z-1.92,z+1.92,h+rise,3.66,{block:0}])
    gems.push([path.length+extras.length-1,0,0])
  }
  const checkpoint=path.findIndex(row=>row[5]?.check)
  return {name,theme,path,checkpoint,extras,gems,blocks:[[-3.65,6.5,3.32,true]]}
}
export const moreCourses=[
  trek('Frostbite Pass','Glacier',[
    [0,.5,3.5,7,7,{ice:true}],
    [-3,1,3.7,5,5,{foe:'sprout'}],
    [-5.6,1,3.2,6,5.3,{lift:1.32}],
    [-2,2.3,3.6,7,7,{ice:true,foe:'bee',block:2.25}],
    [2,2,3.4,5,4.5,{crumble:true}],
    [4.4,1.4,3.8,5,4.3,{crumble:true}],
    [3,2,4.3,8,9,{check:true}],
    [0,2.7,3.7,7,6.2,{spikes:true}],
    [-3,3.1,3.6,6,5,{spring:true}],
    [-6,6.6,5.5,7,6,{ice:true,foe:'sprout'}],
    [-2,6,4,4.5,4.6,{move:1.8,crumble:true}],
    [2.5,5,3.7,6.4,6.7,{foe:'bee',block:-2.1}],
    [4,6,4,5,4.6,{lift:1.55}],
    [2,6.4,3.5,7,6.5,{ice:true,spikes:true}],
    [0,6,3.8,8,8.8,{check:true}]
  ],[[2,-6.8,.6],[8,7.4,1.1],[12,7.5,1]]),
  trek('Foundry Climb','Foundry',[
    [0,.25,3.4,8,7.6,{spin:1.6}],
    [3,1.4,3.7,6,5.5,{belt:2.45}],
    [5.4,2.6,3.8,6,6.3,{foe:'sprout',lock:true}],
    [1,3.6,3.6,5,5,{lift:1.4}],
    [-2.6,4.7,3.8,8,7,{piston:true,block:-2.4}],
    [-5,5.5,3.6,4.8,4.5,{move:2.3}],
    [-3,6.6,3.5,8,9,{check:true}],
    [.4,7.6,3.5,7,6.6,{spin:-2.15,foe:'bee'}],
    [4.2,8.5,3.8,6,4.8,{spring:true}],
    [5.3,12.65,5.35,6,6,{belt:-2.8}],
    [1,13.5,3.6,5,4.6,{slide:1.28}],
    [-3,14.25,3.3,8,7,{piston:true,lock:true}],
    [-5.2,15.3,3.6,6,5.8,{lift:1.42,foe:'bee'}],
    [-1.7,16.35,3.7,6,5.3,{belt:3.2}],
    [2.1,17.6,3.4,7.5,7.3,{spin:2.55}],
    [2.8,17.9,3.9,8,9,{check:true}]
  ],[[3,7,.85],[8,-7.25,1],[12,-7.3,.94]]),
  trek('Stormbreak Reef','Storm',[
    [0,.5,3.6,7.5,7,{gust:2.6}],
    [-4,1.45,4,5,5.1,{slide:1.32}],
    [-6.2,.6,3.9,7,6.8,{swing:1.44,foe:'sprout'}],
    [-1.8,.35,4,5.5,5.3,{move:2.1}],
    [2.5,1.6,3.8,7.2,6.3,{jet:true,block:2}],
    [6,2.2,4,4.5,4.4,{crumble:true}],
    [5.8,2.1,4.5,5.7,5.6,{spring:true}],
    [1.7,5.8,5.25,8.3,9.2,{check:true}],
    [-2,5,3.8,6,5.2,{gust:-3.65,foe:'bee'}],
    [-6,4.4,3.5,6.4,6.8,{jet:true}],
    [-2,3.6,4,6.8,6,{swing:1.85}],
    [2,4.4,3.75,5.5,5,{lift:1.5}],
    [5,5.7,3.9,7.8,6.5,{jet:true,lock:true}],
    [2.65,5.36,3.7,4,4.4,{crumble:true}],
    [-1.5,5.7,4.25,5.2,5.2,{gust:3.5}],
    [-5.8,6.1,3.65,6.9,7,{swing:2.03,foe:'bee'}],
    [-3.8,5.7,4.2,8.2,9,{check:true}]
  ],[[3,-6.9,1],[5,7.4,.4],[11,-7,.7]]),
  trek('Cinder Caldera','Volcano',[
    [0,.65,3.75,6.4,6.5,{jet:true}],
    [3.6,1.5,3.6,4.2,4.4,{crumble:true}],
    [5.7,2.4,3.9,4.2,4.2,{crumble:true}],
    [2,3.1,4.3,7,6.4,{spikes:true,foe:'bee'}],
    [-2.2,4.25,3.8,7,6.6,{lock:true}],
    [-5,4.7,3.9,5,4.8,{spring:true}],
    [-5.4,9.2,5.4,6.2,6,{jet:true}],
    [-.86,8.8,3.8,8,9,{check:true}],
    [3.8,8.2,4.1,7.3,7.1,{spin:-2.7}],
    [6.2,7.5,4,4.9,4,{move:2.2}],
    [2.6,7.2,4,6.2,5.9,{jet:true,foe:'bee'}],
    [-1,6.2,4,5,5,{belt:-3.5}],
    [-4.4,6.9,3.8,7,6.7,{piston:true}],
    [-6,7.5,4,4.1,4.3,{crumble:true}],
    [-2.6,8.2,4,4.25,4.2,{crumble:true}],
    [1.2,9.15,4,7.2,6.6,{jet:true,block:-2.1}],
    [4,9.2,4,6.8,6.6,{swing:2.1,foe:'bee'}],
    [2,9.85,4.1,8,9,{check:true}]
  ],[[4,7.5,.65],[9,7.5,1.1],[13,-7.6,1.2]]),
  trek('Blackout Grid','Arcade',[
    [0,.45,3.8,7.3,7,{lock:true}],
    [-3.65,1.1,4.25,5.5,4.85,{belt:-3.6}],
    [-5.85,1.2,4.1,6,5.23,{pulse:true}],
    [-1.65,2.4,3.85,6.9,6.7,{spin:2.6,foe:'bee'}],
    [2.8,2.4,4.25,4.5,4.5,{slide:1.65}],
    [6,2.2,4,5,4.7,{pulse:true}],
    [2.6,3.1,3.95,7.5,7,{belt:3.4,spikes:true}],
    [-1.35,3.4,4.3,8.2,9.2,{check:true}],
    [-5.55,4.65,3.9,4.8,4.3,{move:2.5}],
    [-4.5,5,4,5.1,5.2,{spring:true}],
    [0,8.85,5.4,7.7,7,{spin:-2.8}],
    [4,8,4.2,6,5.6,{pulse:true}],
    [5.8,7.5,4,6.9,6.6,{lock:true,swing:2}],
    [1.9,7.2,4,4.6,4.1,{move:2.45,crumble:true}],
    [-1.85,6.5,3.7,5.6,5.45,{belt:-4.2}],
    [-5.7,6.2,4.05,5.6,5.6,{pulse:true}],
    [-2,7.1,4,7,6.5,{piston:true,foe:'bee'}],
    [2.45,7.4,3.92,6.7,6.55,{spin:3.15}],
    [3,7.3,4.3,8,9,{check:true}]
  ],[[4,-7.5,1],[11,-7.7,.8],[13,7.05,.65]]),
  trek('Eclipse Citadel','Cosmos',[
    [0,.5,3.9,7,6.9,{spin:2.65}],
    [4,1.6,3.85,4.4,4.2,{crumble:true}],
    [6.3,2.3,4,4.3,4.1,{crumble:true}],
    [2.35,3,4.1,7,6.9,{jet:true,lock:true}],
    [-2.2,3.4,4.1,5.3,5,{lift:1.5}],
    [-6.2,4.2,3.9,6,5.4,{pulse:true}],
    [-2.35,5.5,4,6.6,6.2,{swing:2.25,foe:'bee'}],
    [1.2,6,4.2,8.2,9,{check:true}],
    [5.5,6.7,4.2,5,4.95,{gust:-3.1}],
    [4.15,6,3.95,5.1,4.5,{slide:1.65}],
    [.2,5.8,4.15,6.6,6.5,{belt:3.75,spikes:true}],
    [-4,6.35,3.95,7,6.5,{piston:true,lock:true}],
    [-6.6,7,3.9,5.1,4.9,{spring:true}],
    [-2.4,11.4,5.6,6.55,6.1,{ice:true}],
    [2.15,11.6,3.75,5.2,4.8,{pulse:true}],
    [6.25,12.45,4.1,6.65,6.5,{spin:-3.05,foe:'bee'}],
    [2.3,12.2,4.2,4.6,4.1,{crumble:true,move:2.3}],
    [-1.6,12.65,4.1,5.8,5.65,{jet:true}],
    [-5.85,13.3,4.2,6.65,6.5,{swing:2.45}],
    [-2,13.6,4.05,6,5.7,{pulse:true,foe:'bee'}],
    [1.8,14.55,4,7,6.75,{spin:3.35,lock:true}],
    [1.5,14.7,4.25,8,9.2,{check:true}]
  ],[[4,7.5,1],[12,-7.75,.95],[16,6.9,1.05]])
]
export const champions=[
  ['queen','Hive Matriarch',16,'Ashfield','Easy','Sidestep her wide stinger volleys.'],
  ['crab','Ironclaw',23,'Docks','Normal','Jump the shock waves.'],
  ['captain','Warlord Bramm',30,'Searchlight','Hard','Sidestep his triple shots.'],
  ['frost','Frostfang',34,'Pass','Hard','Keep moving when the ice falls.'],
  ['gear','Gearhulk',39,'Foundry','Hard','Time your jumps between pulses.'],
  ['manta','Riptide',42,'Reef','Expert','Shoot down the homing mines.'],
  ['ember','Cinderjaw',46,'Caldera','Expert','Escape the marked blast zones.'],
  ['neon','Overload',50,'Grid','Extreme','Weave through the shifting gaps.'],
  ['eclipse','Umbra',60,'Citadel','Extreme','Watch the ground and the sky.']
]
