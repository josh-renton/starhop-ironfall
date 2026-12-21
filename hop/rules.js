// Shared by the simulation and the Wi-Fi host.
import {stockArena} from './arsenal.js'
export const LIVES=3
// Seconds between losing a life and coming back: long enough to see what got
// you and get ready. Courses keep it short because falls are common there.
export const DOWN_TIME={battle:3,zombies:3,course:1.6}
export const downTime=mode=>DOWN_TIME[mode]??DOWN_TIME.course
// How long the last life lost stays on screen before the game moves on.
export const OUT_HOLD=2.4
export const MODES={coop:'Co-op',race:'Race',battle:'Battle',zombies:'Zombies'}
export const VERSION=15
export const arenaTheme=7
export const padX=1.78,padZ=.65,padRadius=1.15
export function onPad(pos,p,side){
  return Math.abs(pos[1]-p.y)<.35&&Math.hypot(pos[0]-p.x-padX*side,pos[2]-p.z-padZ)<=padRadius
}
// Battle spawns: sides 1 and -1 face off down the long axis; 2 and -2 take the
// open corners between the cover blocks. Everyone starts facing the centre.
export const SIDES=[1,-1,2,-2]
export function spawnPoint(side){
  const corner=Math.abs(side)===2,s=Math.sign(side)
  const x=corner?9.4*s:0,z=corner?7.2*s:side*12.2
  return {x,y:0,z,yaw:Math.atan2(x,z)}
}
export function battleWorld(){
  const platforms=[]
  function island(x,y,z,w,l,props={}){
    platforms.push({i:platforms.length,x,x0:x,y,y0:y,z,z0:z,w,l,...props})
  }
  island(0,0,0,23,30,{start:true})
  // Low walls vaultable with a double jump, flanking ledges and two spring islands.
  for(const s of [-1,1]){
    island(-3.7*s,2.65,6.65*s,5.4,2.25,{cover:true})
    island(6.5*s,2.35,3.6*s,3.6,3.4,{cover:true})
    island(2.3*s,3.35,0,2.45,3.6,{cover:true})
    island(15.7*s,.75,.95,4.7,7.6,{spring:true})
    island(9.7*s,1.55,-7.7*s,3.5,5,{cover:true})
  }
  const items=[]
  stockArena(platforms,(p,dx,dz,type)=>items.push({type,p,dx,dz,h:1.2,power:true,arena:true}))
  return {battle:true,platforms,items,foes:[],blocks:[],gates:[],goal:{x:0,y:0,z:-15},
    checkpoint:platforms[0],boss:{hp:0,max:1,dead:true,distance:Infinity,mask:0,stage:1}}
}
// Test a segment against the same solid boxes the renderer and runner use.
export function obstructed(platforms,from,to){
  return platforms.some(p=>{
    if(!p.cover)return false
    let near=0,far=1
    const low=[p.x-p.w/2,0,p.z-p.l/2],high=[p.x+p.w/2,p.y,p.z+p.l/2]
    for(let j=0;j<3;j++){
      const d=to[j]-from[j]
      if(Math.abs(d)<.00001){
        if(from[j]<low[j]||from[j]>high[j])return false
      }else{
        const a=(low[j]-from[j])/d,b=(high[j]-from[j])/d
        near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b))
        if(near>far)return false
      }
    }
    return true
  })
}
