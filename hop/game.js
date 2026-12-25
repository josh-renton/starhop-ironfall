import {Vector3,Ray,Sphere,Euler,MathUtils} from 'three'
import {solidHit,blocked} from './solids.js'
import {advance,deployment,cache,unpackStock,unneeded,CRATES,GRADES,ZOMBIES,ZOMBIE_SCALE,BOSS,bossWave,detonate,ageOf,SPIT,BLAST,SAFE} from './survival.js'
import {creaturePose,creatureAttack,reinforce} from './creatures.js'
import {advanceGuards} from './guards.js'
import {HORROR} from './sound.js'
import {LIVES,spawnPoint,downTime} from './rules.js'
// Hearts lost to a zombie bite, by type. Exploders don't bite: they burst.
const BITE=ZOMBIES.map(z=>z.bite)
import {generate,courses} from './levels.js'
import {platforms,encounter} from './obstacles.js'
import {strike,bossPose,duel,stepZones} from './duel.js'
import {WEAPONS,weaponIndex,SHIELD,RESPAWN} from './arsenal.js'
const clamp=MathUtils.clamp, approach=(v,end,max)=>v+clamp(end-v,-max,max)
const V=Vector3,dir=new V(),vec=new V(),ray=new Ray(),ball=new Sphere(),aimEuler=new Euler(),spreadEuler=new Euler()
const inside=(o,p,pad=.21)=>Math.abs(o.x-p.x)<p.w/2+pad&&Math.abs(o.z-p.z)<p.l/2+pad
const boxHit=(o,b,ext=.88)=>Math.abs(o.x-b.x)<ext&&Math.abs(o.z-b.z)<ext
// Effect palettes: brass and sparks, steel shards, and bloody impacts.
const gold=[0xd6a03c,0xffe0a0,0x8a6420],cyan=[0x9aa6ad,0xd8d2c4,0x4c5257],pink=[0x8e1a14,0xc23a24,0x3a0b08],dust=[0xcfc6b4,0x8b8375,0xffc46a]
const acid=[0x9cff3a,0x5fd11a,0xd8ff7a,0x2f6b0c]
const tints={shield:[0x9cc4d4,0xd8d2c4,0x5f7f8f],scatter:[0x7d8a4a,0xd8d2c4,0xd6a03c],
  lance:[0x9b6be0,0xe4d8f0,0x4c2c8a],rocket:[0xff7a1a,0xffd27a,0x2a2826]}
export const CAPACITY=18
// The rifle carries a limited reserve. Scrap, crystals, supply crates and
// checkpoints top it up, and a fresh life starts with the standard issue.
export const RESERVE=36,RESERVE_MAX=72
// Scrap pays out one round per five pieces collected.
export const SCRAP_ROUNDS=1,SCRAP_EVERY=5,GEM_ROUNDS=6,CRATE_ROUNDS=9
// With nothing left to shoot, the fire button swings the rifle butt instead.
export const PUNCH={range:2.7,power:2,cool:.48}
// Who or what took your last heart, for the death screen.
function killer(from){
  const name=from?.spec?.name??from?.name
  if(!name)return null
  return 'Killed by '+(from.spec?name:(/^[AEIOU]/.test(name)?'an ':'a ')+name)
}
// Headshots triple a round's damage, up to the most one hit can do. The
// Abomination's thick skull only doubles it. Rockets and fists don't count.
export const HEADSHOT={times:3,boss:2,most:5}
// Where the head starts above the feet, for anything that has one: the dead,
// soldiers on the ground missions and other players. Creatures and bosses don't.
export function headFrom(f){
  if(f?.kind==='zombie')return 1.38*ZOMBIE_SCALE[f.type]
  if(f?.soldier)return 1.42*(f.kind==='gunner'||f.keeper?1.12:1)
  if(f?.player!=null)return 1.42
  return null
}
// A shot is a headshot when its line passes the target's upright axis at head
// height and close to the middle. Aim assistance can still land a body hit
// on a near miss, but never a headshot.
export function headshot(f,from,to,base=f){
  const low=headFrom(f)
  if(low==null)return false
  const scale=low/1.4,y0=base.y||0
  const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z,flat=dx*dx+dz*dz
  if(flat<1e-6)return to.y-y0>=low
  const t=((base.x-from.x)*dx+(base.z-from.z)*dz)/flat
  const y=from.y+dy*t-y0,miss=Math.hypot(from.x+dx*t-base.x,from.z+dz*t-base.z)
  const range=Math.hypot(base.x-from.x,base.z-from.z)
  return y>=low&&y<=low+.78*scale&&miss<.36*scale+Math.min(.22,.008*range)
}
export const headPower=(f,power)=>Math.min(HEADSHOT.most,power*(f.type===BOSS&&f.kind==='zombie'?HEADSHOT.boss:HEADSHOT.times))
// Sprinting: double-tap W (or hold Shift) while moving forward. Stamina runs
// out after a few seconds and comes back once you stop running for a moment.
// Run it dry and you are winded until it has partly refilled: no sprinting, and
// you trudge at a fraction of your walking speed.
export const STAMINA={time:4.5,refill:5.5,delay:.8,winded:.3,tap:.3,trudge:.68}
// Your own breathing: seconds per breath at rest and when exhausted.
export const BREATH={rest:3.6,spent:.9}
// A dry rifle in a live boss fight gets a magazine dropped in every few seconds.
export const DROP=8
export class Game {
  constructor(view,sound,event){
    this.view=view;this.sound=sound;this.event=event
    this.keys=new Set();this.pos=new V();this.vel=new V()
    this.stick={x:0,y:0};this.down={}
  }
  // run: {seed, tier, carry}. A seed reshapes the course, the tier toughens it,
  // and carry is the loadout brought over from the previous course.
  load(index,bossOnly=false,mode='solo',players=1,side=1,run={}){
    this.mode=mode;this.side=side;this.battle=mode==='battle';this.coop=mode==='coop'
    this.zombies=mode==="zombies";this.wave=1;this.drop=0;this.graded=false
    // Where recent hits came from, acid in flight, and the horde attacks already handled.
    this.threats=[];this.spits=[];this.seen=new Set();this.bossUp=false
    this.volley=0
    this.lives=LIVES;this.out=false;this.downAt=-99;this.downFall=false
    this.seed=this.battle?0:run.seed||0;this.tier=this.battle?0:run.tier||0
    this.heat=index+.4*this.tier
    this.index=index;this.course=generate(index,players,mode,{seed:this.seed,tier:this.tier,map:run.map})
    this.flat=!!this.course.flat;this.course.bossOnly=bossOnly
    this.boss=this.course.boss;this.respawn=null;this.hazardHint=""
    this.bossMessage=false;this.post=bossOnly;this.active=false;this.won=false
    this.bossOnly=bossOnly
    if(bossOnly){
      this.respawn=this.boss.p
      this.course.items=this.course.items.filter(a=>a.power&&a.p===this.boss.p);this.course.gates=[]
      this.course.foes=[this.boss]
    }
    this.shots=[];this.coins=0;this.gems=0;this.pops=0;this.score=0
    this.chain=0;this.chainTimer=0;this.elapsed=0;this.time=0;this.falls=0
    this.total=this.course.items.filter(o=>o.type==='coin').length+3*this.course.blocks.filter(b=>b.prize).length
    this.reset();this.patrol(0)
    if(run.carry)this.equip(run.carry)
    this.sound.setLevel(this.zombies?HORROR:this.course.level?.themeIndex??index);this.view.load(this)
  }
  // The weapons, armour and rifle rounds that travel to the next course.
  loadout(){
    return {stock:{...this.stock},shield:this.shield,reserve:this.reserve,weapon:this.weapon}
  }
  equip(kit){
    for(const w of WEAPONS.slice(1))this.stock[w.id]=Math.min(w.max,Math.max(0,kit.stock?.[w.id]|0))
    this.shield=Math.min(SHIELD,Math.max(0,kit.shield|0))
    this.reserve=Math.min(RESERVE_MAX,Math.max(RESERVE,kit.reserve|0))
    this.weapon=this.shown=this.owned(kit.weapon|0)?kit.weapon|0:0
  }
  resupply(dt){
    const fight=this.zombies||!this.battle&&this.respawn===this.boss.p&&!this.boss.dead&&!this.out
    if(!fight||this.ammo||this.reserve){this.drop=0;return}
    this.drop=(this.drop||0)+dt
    if(this.drop<DROP)return
    this.drop=0;this.rounds(CAPACITY);this.sound.play('reload')
    this.event('notice','Ammo drop  ·  +'+CAPACITY+' rounds',1.1)
  }
  rounds(n){this.reserve=Math.min(RESERVE_MAX,this.reserve+n);this.dry=false}
  release(){
    this.down={};this.keys.clear();this.stick.x=this.stick.y=0;this.dashing=false
    this.jumpBuffer=0;this.fireBuffer=false
  }
  reset(){
    const p=this.respawn??(this.post?this.course.checkpoint:this.course.platforms[0])
    // A rush duel must be won on three hearts. During a full course the
    // boss keeps its damage, including in a shared race.
    if(this.bossOnly){
      Object.assign(this.boss,{hp:this.boss.max,mask:0,stage:1,cycle:0,awake:false})
    }
    this.zones=[];this.hazardHint=''
    this.boss.cool=1.9;this.boss.charge=0;this.boss.alert=''
    this.sound.setBoss?.(0)
    this.lastFloor=p.y;this.ground=this.below=p;this.pos.set(p.x,p.y,p.end?p.z+7.85:this.post?p.z-.36:0)
    this.vel.set(0,0,0);this.yaw=0;this.pitch=this.course.operation?-.04:p.end?.08:-.13
    if(this.battle||this.zombies){
      const spot=this.flat?deployment(this.side,this.zombies):spawnPoint(this.side)
      this.pos.set(spot.x,spot.y,spot.z);this.yaw=spot.yaw;this.pitch=-.045
    }
    this.iceTime=0;this.heart=3;this.ammo=CAPACITY;this.reserve=RESERVE;this.dry=false;this.bash=0;this.rush=0;this.spare=true;this.cool=0
    this.chain=0;this.chainTimer=0;this.squish=0;this.delay=0;this.iFrames=1.3;this.grab=0;this.spawned=this.time
    this.aim=this.sprint=this.reload=this.walk=this.tilt=this.hit=this.hurtFlash=this.land=this.shot=0
    this.cause=null;this.headHit=0;this.stamina=1;this.winded=false;this.dashing=false;this.rested=0;this.safe=0;this.effort=0;this.breath=0
    this.shots=[];this.coyote=.12;this.jumpBuffer=0;this.fireBuffer=false;this.tap=null
    // Losing a life costs the shield and special weapons. Their pickups return.
    this.weapon=this.shown=this.last=0;this.swap=0;this.shield=0;this.shieldFlash=0;this.rockets=[]
    this.stock={scatter:0,lance:0,rocket:0}
    if(!this.net)for(const a of this.course.items)if(a.power){a.got=false;a.back=0}
    for(const a of this.course.items)a.pending=0
    for(const f of this.course.foes)f.cool=Math.max(f.cool,1.34)
  }
  look(x,y){
    this.yaw-=x;this.pitch=clamp(this.pitch-y,-1.41,1.34)
  }
  jump(){
    if(this.delay||this.won)return
    this.jumpBuffer=.155
  }
  // Fill the rifle's magazine from the reserve.
  topUp(){
    const take=Math.min(CAPACITY-this.ammo,this.reserve)
    this.ammo+=take;this.reserve-=take
  }
  refill(manual=false){
    if(this.won||this.weapon||this.reload||this.delay||this.ammo===CAPACITY)return
    if(!this.reserve){
      if(manual&&!this.ammo)this.event('notice',this.zombies?'Ammo drop incoming':this.battle?'Grab a weapon or use melee':'Out of rounds  ·  grab scrap or a crate',1.1)
      return
    }
    this.sound.play('reload');this.reload=1
  }
  owned(i){return i===0||this.stock[WEAPONS[i].id]>0}
  select(i){
    if(i===this.weapon||this.won||this.out||this.delay||!WEAPONS[i])return false
    if(!this.owned(i)){
      this.event('notice','No '+WEAPONS[i].name+' yet',.8);this.sound.play('empty');return false
    }
    this.last=this.weapon;this.weapon=i;this.swap=1;this.reload=0;this.cool=Math.max(this.cool,.12)
    this.sound.play('swap')
    return true
  }
  cycle(step){
    for(let n=1;n<WEAPONS.length;n++){
      const i=(this.weapon+step*n+WEAPONS.length*4)%WEAPONS.length
      if(this.owned(i))return this.select(i)
    }
    return false
  }
  quick(){return this.owned(this.last)&&this.last!==this.weapon?this.select(this.last):this.cycle(1)}
  collect(a){
    const type=a.type
    this.view.spray(a.p.x+a.dx,a.p.y+a.h,a.p.z+a.dz,14,tints[type],.55)
    this.sound.play('powerup')
    if(type==='shield'){
      this.shield=SHIELD;this.shieldFlash=1
      this.event('notice','Armor Plate!  Blocks '+SHIELD+' hits',1.4)
      return
    }
    const i=weaponIndex[type],w=WEAPONS[i],had=this.stock[type]
    this.stock[type]=Math.min(w.max,had+w.give)
    this.event('notice',had?w.short+' ammo  +'+w.give:w.name+'!   Press '+(i+1),1.5)
    if(!had&&this.weapon!==i)this.select(i)
  }
  // Opening an airdrop crate.
  loot(a){
    const kind=CRATES[a.kind]
    if(kind==='health'){
      this.heart=Math.min(3,Math.max(0,this.heart)+a.amount)
      this.view.spray(a.dx,1.2,a.dz,16,[0xff3040,0xffffff],.6);this.sound.play('powerup')
      this.event('notice','Health crate  ·  +'+a.amount+(a.amount>1?' hearts':' heart'),1.5)
    }else if(kind==='ammo'){
      this.rounds(a.amount)
      this.view.spray(a.dx,1.2,a.dz,16,[0xffc040,0x8a6a33],.6);this.sound.play('reload')
      this.event('notice','Ammo crate  ·  +'+a.amount+' rounds',1.5)
    }else if(kind==='cache'){
      // Picking your fallen weapons back up, ammo and all.
      const found=unpackStock(a.amount),names=[]
      for(const [type,n] of Object.entries(found)){
        if(!n)continue
        const i=weaponIndex[type],w=WEAPONS[i]
        this.stock[type]=Math.min(w.max,this.stock[type]+n);names.push(w.short+' '+n)
      }
      const best=['rocket','lance','scatter'].find(t=>found[t])
      if(best&&!this.weapon)this.select(weaponIndex[best])
      this.view.spray(a.dx,a.h,a.dz,16,[0xff7a1a,0xffffff],.6);this.sound.play('powerup')
      this.event('notice','Weapons recovered  ·  '+names.join('  ·  '),1.8)
    }else if(kind)this.collect({...a,type:kind==='armor'?'shield':kind,h:1.2})
  }
  die(fall,confirmed=false){
    if(this.delay||this.won||this.out)return
    if(!confirmed&&this.net)this.net.lost(fall)
    // Zombies: your special weapons stay where you fell. Online the host places the crate.
    else if(this.zombies&&!this.net&&cache(this.course,this.pos,this.stock))this.event('notice','Your weapons are where you fell',1.6)
    this.heart=0;this.lives=Math.max(0,this.lives-1)
    this.falls++;this.sound.play(fall?'fall':'hurt')
    this.hurtFlash=1;this.release()
    // The death screen reads these: when it happened and what did it.
    this.downAt=this.time;this.downFall=fall
    if(fall)this.cause='Off the edge'
    if(!this.lives){
      this.out=true;this.active=false;this.sound.setBoss?.(0)
      this.event('over');return
    }
    this.delay=downTime(this.mode)
  }
  // Armor soaks up one whole hit, however hard it is.
  // from: where the hit came from, for the red arrow on screen.
  hurt(amount=1,grace=1.55,guard=1.1,from=null){
    if(this.iFrames>0||this.delay||this.won||this.out)return false
    this.warn(from)
    if(this.shield>0){
      this.shield--;this.iFrames=guard;this.shieldFlash=1;this.sound.play('shieldHit')
      this.event('notice',this.shield?'Armor  ·  '+this.shield+' left':'Armor broken!',.75)
      return false
    }
    this.iFrames=grace;this.hurtFlash=1;this.chainTimer=0
    if((this.heart-=amount)<=0){this.cause=killer(from);this.die(false)}
    else this.sound.play('hurt')
    return true
  }
  // Remember where an attack came from. Repeat hits from the same spot refresh one arrow.
  warn(from){
    if(!from||!Number.isFinite(from.x))return
    const near=this.threats.find(t=>Math.hypot(t.x-from.x,t.z-from.z)<2.5)
    if(near)Object.assign(near,{x:from.x,z:from.z,t:1})
    else{this.threats.push({x:from.x,z:from.z,t:1});if(this.threats.length>4)this.threats.shift()}
  }
  // Where a shot met an enemy, so the hit shows at the wound rather than the middle.
  mark(f,to,from){
    if(!f?.kind)return
    vec.subVectors(to,from).normalize()
    f.lastHit={x:to.x,y:to.y,z:to.z,dx:vec.x,dy:vec.y,dz:vec.z,at:this.time}
  }
  wound(f,kill){
    // Zombies and soldiers bleed and fall: the renderer's gore effects do that.
    if(this.zombies||f.soldier)return
    const at=f.lastHit&&this.time-f.lastHit.at<1.5?f.lastHit:null
    f.lastHit=null
    if(this.view.impact)this.view.impact(f,at,kill)
    else this.view.spray(f.x,f.y+f.r,f.z,kill?24:6,kill?undefined:cyan,kill?1:.42)
  }
  damage(f,stomp=false,reply=null,orb=-1,power=1,pierce=false){
    if(f.dead||(!reply&&this.out))return
    if(!reply&&!pierce&&f.closed&&(!stomp||f.kind!=='shell')){this.sound.play('shield');return}
    if(f===this.boss&&!reply){
      if(this.coop&&orb>=0&&this.net?.shieldTurn()){
        this.event('notice','Let a teammate hit the next crystal',.85);return
      }
      if(f.distance>21.6){this.event('notice','Get closer to the arena',.64);return}
      if(f.mask&&orb<0){this.sound.play('shield');return}
    }
    if(this.net&&!reply)return this.net.damage(f,stomp,orb,power)
    const stage=f.stage,mask=f.mask
    if(reply){
      f.hp=reply.hp
      if(f.spec){f.stage=reply.stage;f.mask=reply.mask;orb=reply.orb}
    }else if(!strike(f,stomp,orb,power))return
    if(f.keeper&&f.hp<=0){
      this.sound.play('checkpoint')
      const status=this.coop?(this.net?.alone?.()?'Stand on a pad':'Stand on both pads'):'Gate open'
      this.event('notice',(f.soldier?'Officer':'Keeper')+' down! '+status,1.4)
    }
    if(f.spec){
      if(f.hp<=0){
        this.shots=[];this.zones=[]
        this.sound.setBoss?.(0);this.sound.play('bossDown')
        if(!this.bossOnly)this.event('notice','Gate open!',1.65)
      }else if(stage!==f.stage){
        this.sound.play('phase')
        f.cool=1.64;f.alert='';f.charge=0
        this.event('notice','Phase '+f.stage,1.05)
        this.view.spray(f.x,f.y+1,f.z,24,gold)
      }
      if(orb>=0&&mask){
        const q=f.orbs[orb]
        if(q)this.view.spray(q.x,q.y,q.z,17,cyan)
        this.sound.play('break')
        if(!reply||reply.mine){this.hit=.16;this.popped=false}
        if(!f.mask)this.event('notice','Shield down!',.8)
        return
      }
    }
    if(reply&&!reply.mine){
      f.flash=.14
      if(f.hp<=0){
        // Zombie blood and bodies come from the renderer's gore effects.
        f.dead=true;this.wound(f,true)
        if(f===this.boss){this.shots=[];this.event('notice','Gate open!',1.6)}
      }else this.wound(f,false)
      return
    }
    f.flash=.14;this.hit=.155
    this.popped=f.hp<=0
    if(!this.popped){
      this.sound.play(this.zombies||f.soldier?'flesh':'hit')
      this.wound(f,false)
      return
    }
    f.dead=true;this.pops++
    if(f.soldier)this.rounds(3)
    if(this.zombies){
      this.rounds(3)
      // A shot exploder still bursts, catching the horde around it. Online the host does this.
      if(!this.net){this.course.horde.kills++;detonate(this.course,f)}
    }
    if(this.chainTimer<=0)this.chain=0
    this.chain=Math.min(5,this.chain+1);this.chainTimer=4.25
    const head=!stomp&&!!f.head&&f.head.generation===f.generation&&this.time-f.head.at<1.5
    const pts=f===this.boss?1500:Math.round((stomp?150:100)*this.chain*(head?1.5:1))
    this.score+=pts
    this.event('points','+'+pts+(stomp?'  STOMP':(head?'  HEADSHOT':'')+(this.chain>1?'  ×'+this.chain:'')))
    this.sound.play(this.zombies||f.soldier?'splatter':stomp?'stomp':'pop')
    if(f===this.boss)this.view.spray(f.x,f.y+f.r,f.z,96,undefined,1.6)
    this.wound(f,true)
    if(this.chain===3&&f!==this.boss){
      // Adrenaline: rapid fire and quick reloads, starting with an instant one.
      // It makes you faster, but every round still comes out of what you carry.
      this.rush=6;this.reload=0;this.topUp()
      this.sound.play('bonus');this.event('notice','Adrenaline!',1.15)
    }
    if(f===this.boss){
      if(this.bossOnly)this.finish()
      else this.event('notice','Gate open! Run through',2.2)
      this.shots=[]
    }
  }
  bonus(b,reply=null){
    if(b.used||b.gone)return
    if(this.net&&!reply)return this.net.block(b)
    if(b.lock){
      b.gone=true;this.sound.play('break');this.view.spray(b.x,b.y,b.z,27,cyan)
      if(!reply||reply.mine){this.score+=125;this.event('points','+125  OPEN')}
      return
    }
    if(reply&&!reply.mine){
      if(b.prize)b.used=true
      else b.gone=true
      this.view.spray(b.x,b.y,b.z,12,gold)
      return
    }
    if(!b.prize){
      b.gone=true;this.sound.play('pop')
      this.view.spray(b.x,b.y,b.z,21,[0xd54815,0xeb6c2f,0xffad5e])
    }else{
      b.used=true;b.bump=1;this.sound.play('bonus')
      this.coins+=3;this.score+=150;this.heart=Math.min(3,this.heart+1);this.rounds(CRATE_ROUNDS)
      this.event('points','+3 SCRAP  +'+CRATE_ROUNDS+' ROUNDS');this.view.spray(b.x,b.y+.3,b.z,27,gold)
    }
  }
  // Every surface, toy, enemy and incoming bubble the ray crosses, nearest first.
  trace(from,direction,range){
    ray.set(from,direction)
    const hits=[]
    const scan=t=>{
      if(!ray.intersectSphere(ball,vec))return
      const d=vec.distanceTo(from)
      if(d<range&&!blocked(this.course,from,ball.center))hits.push({t,d})
    }
    const wall=solidHit(this.course,from,direction,range)
    if(wall){hits.push(wall);range=wall.d}
    // Aim assistance enlarges distant targets. Never let that enlarged
    // silhouette reach the player through the face of a wall.
    const center=ball.center
    for(const f of this.course.foes){
      if(f.dead)continue
      if(f.mask)for(const o of f.orbs){
        if(f.mask&(1<<o.orb)){
          ball.set(center.set(o.x,o.y,o.z),.81+.014*from.distanceTo(center))
          scan(o)
        }
      }
      ball.set(center.set(f.x,f.y+f.r,f.z),f.r+.19+Math.min(.44,.021*from.distanceTo(center)))
      scan(f)
    }
    for(const shot of this.shots){
      if(shot.dead||shot.tracer)continue
      ball.set(shot.pos,.49)
      scan(shot)
    }
    if(this.net)for(const racer of this.net.targets()){
      for(const h of [.48,1.39]){
        ball.set(vec.set(racer.pos.x,racer.pos.y+h,racer.pos.z),h>1?.57:.44)
        scan(racer)
      }
    }
    return hits.sort((a,b)=>a.d-b.d)
  }
  // Did this shot take a target in the head? If so it rings out at once, before
  // the host confirms the hit, and the kill that follows is scored as one.
  aimedHead(t,from,to){
    if(!t||!headshot(t,from,to,t.player!=null?t.pos:t))return false
    if(t.kind)t.head={at:this.time,generation:t.generation}
    this.headHit=1;this.sound.play('headshot')
    return true
  }
  popShot(shot,at){
    shot.dead=true;this.sound.play('hit');this.hit=.135;this.popped=false
    this.view.spray(at.x,at.y,at.z,9,pink,.6)
  }
  // A tap on a touch screen shoots at the tapped spot. The shot leaves along that
  // direction while the view stays where it is.
  tapShot(direction){
    this.tap={yaw:Math.atan2(-direction.x,-direction.z),pitch:Math.asin(clamp(direction.y,-1,1))}
    this.fireBuffer=true
  }
  fire(){
    const tap=this.tap
    if(!tap)return this.shoot()
    const {yaw,pitch}=this
    this.yaw=tap.yaw;this.pitch=tap.pitch+this.tilt
    this.shoot()
    this.yaw=yaw;this.pitch=pitch
    if(!this.fireBuffer)this.tap=null
  }
  shoot(){
    if(this.out||this.cool>0||this.delay||this.won||this.swap>.3)return
    this.unprotect()
    const w=WEAPONS[this.weapon]
    if(!this.weapon){
      if(this.reload)return
      if(!this.ammo){
        // Dry rifle: fall back to any special weapon that still has ammo, then fists.
        if(!this.reserve){
          if(this.cycle(1))return
          return this.punch()
        }
        this.sound.play('empty')
        this.refill(true);return
      }
      this.ammo--
      this.cool=this.rush?.094:.142
    }else{
      if(!this.stock[w.id]){this.select(0);return}
      this.stock[w.id]--
      this.cool=w.cool*(this.rush?.7:1)
    }
    this.shot=1;this.fireBuffer=false
    this.sound.play(this.weapon?w.id:'shoot')
    aimEuler.set(this.pitch-this.tilt,this.yaw,0,'YXZ')
    dir.set(0,0,-1).applyEuler(aimEuler)
    const from=this.pos.clone();from.y+=1.95
    const barrel=new V(.46*(1-this.aim),-.27+.15*this.aim,-.94).applyEuler(aimEuler).add(from)
    if(blocked(this.course,from,barrel))barrel.copy(from)
    if(w.id==='rocket'){
      // Launch along the sight line so the rocket lands under the reticle.
      this.rockets.push({pos:from.clone(),from:from.clone(),v:dir.clone().multiplyScalar(w.speed),life:w.range/w.speed})
      this.vel.addScaledVector(dir,-1.6)
      return
    }
    if(w.id==='scatter')return this.scatter(from,barrel,w)
    if(w.id==='lance')return this.lance(from,barrel,w)
    const [first]=this.trace(from,dir,w.range),target=first?.t
    const to=ray.at(first?.d??w.range,new V())
    const head=this.aimedHead(target,from,to)
    this.view.pulse(barrel,to)
    this.net?.blast(from,to,target?.player,head?2:1,'bubble')
    if(target?.player!=null)return
    if(target?.orb!=null)this.damage(this.boss,false,null,target.orb)
    else if(target?.kind){this.mark(target,to,from);this.damage(target,false,null,-1,head?headPower(target,1):1)}
    else if(target?.pos)this.popShot(target,to)
    else if(target)this.bonus(target)
    else if(first)this.view.spray(to.x,to.y,to.z,5,cyan,.37)
  }
  punch(){
    this.cool=PUNCH.cool;this.bash=1;this.fireBuffer=false
    if(!this.dry){this.dry=true;this.event('notice','Out of rounds  ·  melee strikes',1.2)}
    this.sound.play('punch')
    aimEuler.set(this.pitch-this.tilt,this.yaw,0,'YXZ')
    dir.set(0,0,-1).applyEuler(aimEuler)
    const from=this.pos.clone();from.y+=1.7
    const [first]=this.trace(from,dir,PUNCH.range),target=first?.t
    const to=ray.at(first?.d??PUNCH.range,new V())
    if(!first)return
    this.net?.blast(from,to,target?.player,1,'punch')
    if(target?.player!=null)return
    this.hit=.135
    if(target?.orb!=null)this.damage(this.boss,false,null,target.orb)
    else if(target?.kind){this.mark(target,to,from);this.damage(target,false,null,-1,PUNCH.power,true)}
    else if(target?.pos)this.popShot(target,to)
    else if(target)this.bonus(target)
    this.view.spray(to.x,to.y,to.z,8,[0x8a8178,0xd8cfc0,0x4a4440],.45)
  }
  scatter(from,barrel,w){
    const tally=new Map(),blocks=new Set()
    let orb=null,player=null,onPlayer=0,heads=0
    const centre=new V(),pellet=new V()
    for(let i=0;i<w.pellets;i++){
      // One pellet down the sight line, the rest in a jittered ring around it.
      const a=i*2*Math.PI/(w.pellets-1)+Math.random()*.6,r=i?w.spread*(.55+.45*Math.random())*(1-.4*this.aim):0
      spreadEuler.set(this.pitch-this.tilt+Math.sin(a)*r,this.yaw+Math.cos(a)*r,0,'YXZ')
      pellet.set(0,0,-1).applyEuler(spreadEuler)
      const [first]=this.trace(from,pellet,w.range),t=first?.t
      const to=ray.at(first?.d??w.range,new V())
      if(!i)centre.copy(to)
      this.view.pulse(barrel,to,'scatter')
      if(t?.player!=null){player=t;onPlayer++}
      else if(t?.orb!=null)orb??=t.orb
      else if(t?.kind){
        if(!tally.has(t))this.mark(t,to,from)
        const head=headshot(t,from,to)
        if(head){heads++;t.head={at:this.time,generation:t.generation}}
        tally.set(t,(tally.get(t)||0)+(head?headPower(t,w.power):w.power))
      }
      else if(t?.pos){if(!t.dead)this.popShot(t,to)}
      else if(t)blocks.add(t)
      else if(first)this.view.spray(to.x,to.y,to.z,2,tints.scatter,.3)
    }
    if(heads){this.headHit=1;this.sound.play('headshot')}
    for(const [f,n] of tally)this.damage(f,false,null,-1,Math.min(w.cap,n))
    if(orb!=null)this.damage(this.boss,false,null,orb)
    for(const b of blocks)this.bonus(b)
    this.net?.blast(from,player?player.pos.clone().setY(player.pos.y+1):centre,player?.player,onPlayer>=4?w.pvp:1,'scatter')
  }
  lance(from,barrel,w){
    let end=w.range,player=null,orb=false
    for(const {t,d} of this.trace(from,dir,w.range)){
      const at=ray.at(d,new V())
      if(t===null){end=d;break}
      if(t.player!=null){player=t;end=d;this.aimedHead(t,from,at);break}
      if(t.orb!=null){if(!orb){orb=true;this.damage(this.boss,false,null,t.orb)}}
      else if(t.kind){
        const head=this.aimedHead(t,from,at)
        this.mark(t,at,from);this.damage(t,false,null,-1,head?headPower(t,w.power):w.power,true)
      }
      else if(t.pos)this.popShot(t,at)
      else{this.bonus(t);end=d;break}
    }
    const to=ray.at(end,new V())
    this.view.beam?.(barrel,to,w.color)
    this.view.spray(to.x,to.y,to.z,8,tints.lance,.5)
    this.net?.blast(from,to,player?.player,w.pvp,'lance')
  }
  flyRockets(dt){
    if(!this.rockets.length)return
    for(const r of this.rockets){
      const speed=r.v.length(),step=Math.min(dt,r.life)*speed
      const [first]=this.trace(r.pos,dir.copy(r.v).normalize(),step)
      r.pos.addScaledVector(dir,first?Math.max(0,first.d-.015):step)
      r.life-=dt
      if(first||r.life<=0)this.explode(r,first?.t)
    }
    this.rockets=this.rockets.filter(r=>!r.dead)
  }
  explode(r,direct){
    r.dead=true
    const w=WEAPONS[weaponIndex.rocket],R=w.radius,at=r.pos
    const clear=(o,h=0,ignore)=>!blocked(this.course,at,{x:o.x,y:o.y+h,z:o.z},ignore)
    this.view.boom?.(at.x,at.y,at.z,R)
    this.view.spray(at.x,at.y,at.z,34,tints.rocket,1.15)
    this.sound.play('boom')
    for(const f of this.course.foes){
      if(f.dead)continue
      if(f===this.boss&&f.mask){
        let best=-1,near=R+.3
        f.orbs.forEach((q,i)=>{
          const d=Math.hypot(at.x-q.x,at.y-q.y,at.z-q.z)
          if(f.mask&(1<<i)&&d<near&&clear(q)){near=d;best=i}
        })
        if(best>=0)this.damage(f,false,null,best)
        continue
      }
      if(Math.hypot(at.x-f.x,at.y-f.y-f.r,at.z-f.z)-f.r<R&&clear(f,f.r))this.damage(f,false,null,-1,w.power+(f===direct?1:0))
    }
    // Finish all visibility checks before breaking any cover.
    const breakable=this.course.blocks.filter(b=>!b.gone&&!b.used&&
      Math.hypot(at.x-b.x,at.y-b.y,at.z-b.z)<R+.5&&clear(b,0,b))
    for(const s of this.shots)if(!s.dead&&!s.tracer&&s.pos.distanceTo(at)<R&&clear(s.pos)){s.dead=true;this.view.spray(s.pos.x,s.pos.y,s.pos.z,6,pink,.5)}
    // Rocket jump: a blast near your feet throws you up without hurting you.
    const d=Math.hypot(at.x-this.pos.x,at.y-this.pos.y-.9,at.z-this.pos.z)
    if(d<R&&!this.delay&&!this.won&&clear(this.pos,.9)){
      const push=1-Math.max(0,d-.8)/R
      vec.set(this.pos.x-at.x,0,this.pos.z-at.z)
      if(vec.lengthSq()>.0001)this.vel.addScaledVector(vec.normalize(),5.5*push)
      this.launch(Math.max(this.vel.y,8+6.2*push))
      if(push>.5)this.event('points','ROCKET JUMP')
    }
    const target=this.net?.targets().find(t=>Math.hypot(at.x-t.pos.x,at.y-t.pos.y-1,at.z-t.pos.z)<R&&clear(t.pos,1))
    this.net?.blast(r.from,at,target?.player,w.pvp,'rocket')
    for(const b of breakable)this.bonus(b)
  }
  survival(dt){
    const c=this.course,h=c.horde
    if(!this.net)advance(c,dt,[{x:this.pos.x,y:this.pos.y,z:this.pos.z,safe:this.safe>0}])
    // No free refills between waves: supplies only come in airdrops.
    if(this.wave!==h.wave){
      this.wave=h.wave;this.sound.play('checkpoint');this.graded=false
      if(bossWave(this.wave)){
        this.event('notice','Wave '+this.wave+'  ·  Boss wave!',2.2);this.sound.play('roar')
      }else this.event('notice','Wave '+this.wave,1.6)
    }
    if(h.rest&&h.grade&&!this.graded){
      this.graded=true
      const g=GRADES[h.grade],n=h.dropped
      this.event('notice',(bossWave(this.wave)?'Boss beaten':'Wave cleared')+'  ·  '+g+(n?'  ·  Airdrop! '+n+(n>1?' crates':' crate')+' incoming':'  ·  No drop this time'),2.6)
      if(n)this.sound.play('powerup')
    }
    this.track(dt)
    for(const f of c.foes){
      if(f.dead)continue
      // A zombie that has climbed up to you can reach you there too.
      const fy=f.y||0,p=this.pos
      if(f.climb||p.y>=fy+f.r*1.92||p.y+1.2<=fy)continue
      let dx=p.x-f.x,dz=p.z-f.z
      const gap=Math.hypot(dx,dz)
      if(gap>=f.r+.51)continue
      if(blocked(c,{x:f.x,y:fy+1,z:f.z},{x:p.x,y:p.y+1,z:p.z}))continue
      if(gap>.001){dx/=gap;dz/=gap}else{dx=Math.sin(this.yaw);dz=Math.cos(this.yaw)}
      // Bodies are solid: no running through the horde.
      this.shove(f.x,f.z,f.r+.42,fy,fy+f.r*1.92)
      if(!BITE[f.type])continue
      // A bite: two hearts from most of the dead, three from a brute or the boss.
      const armor=this.shield
      if(this.hurt(BITE[f.type],.85,.7,f)){
        this.sound.play('bite');this.grab=.55
        this.vel.x+=dx*7.5;this.vel.z+=dz*7.5
        this.event('notice',this.heart>0?'Bitten!':'Torn apart',.8)
      }else if(this.shield<armor){
        // Armor took it, but the shove still lands.
        this.vel.x+=dx*5;this.vel.z+=dz*5
      }
    }
    this.grab=Math.max(0,(this.grab||0)-dt)
  }
  // Everything the horde does that shows on screen. This keeps running while a
  // fallen player watches their team.
  track(dt){
    const c=this.course,p=this.pos
    for(const a of c.items){
      if(!a.drop||a.got)continue
      if(this.net&&a.th!=null)a.h+=(a.th-a.h)*(1-Math.exp(-10*dt))
      if(a.h<=a.floor+.01&&!a.landed){a.landed=true;if(a.kind!==7)this.view.spray(a.dx,a.floor-.85,a.dz,14,[0x6b5a3c,0x8a7a5a,0x4a4030],.5)}
      if(a.h>a.floor+.5)a.landed=false
    }
    let boss=null
    for(const f of c.foes){
      if(f.dead){f.lit=false;continue}
      if(this.net&&f.tx!=null){
        const t=1-Math.exp(-28*dt)
        f.x+=(f.tx-f.x)*t;f.z+=(f.tz-f.z)*t;f.y+=((f.ty??0)-(f.y??0))*t
      }
      f.flash=Math.max(0,f.flash-dt)
      if(f.type===BOSS)boss=f
      // A hiss as an exploder lights up, a growl as the boss rears for a slam.
      if(f.charge>0&&!f.lit){
        f.lit=true
        if(Math.hypot(f.x-p.x,f.z-p.z)<24)this.sound.play(f.type===4?'fuse':f.type===BOSS?'growl':'spit')
      }else if(!f.charge)f.lit=false
    }
    if(!!boss!==this.bossUp){
      this.bossUp=!!boss;this.sound.setBoss?.(boss?2:0)
      if(!boss&&!this.out){this.sound.play('bossDown');this.event('notice','Abomination down!',1.8)}
    }
    this.hazards(dt)
  }
  // Acid and blasts launched by the horde. Each is handled once, however late it arrives.
  hazards(dt){
    const h=this.course.horde,p=this.pos,safe=()=>!this.delay&&!this.out&&!this.won
    for(const o of h.spits){
      if(this.seen.has('s'+o.id))continue
      this.seen.add('s'+o.id)
      const age=Math.min(1.5,Math.max(0,ageOf(h,o)))
      const s={pos:new V(o.x,o.y,o.z),v:new V(o.vx,o.vy,o.vz),from:{x:o.x,z:o.z},life:3}
      // Catch a late arrival up to where it is along its arc.
      s.pos.addScaledVector(s.v,age);s.pos.y-=.5*SPIT.gravity*age*age;s.v.y-=SPIT.gravity*age
      this.spits.push(s)
    }
    for(const s of this.spits){
      s.v.y-=SPIT.gravity*dt;s.life-=dt
      const wall=solidHit(this.course,s.pos,s.v,dt)
      s.pos.addScaledVector(s.v,wall?.d??dt)
      if(safe()&&Math.hypot(s.pos.x-p.x,s.pos.z-p.z)<SPIT.radius&&s.pos.y>p.y-.1&&s.pos.y<p.y+2.05){
        s.dead=true
        if(this.hurt(SPIT.damage,1.1,.8,s.from))this.event('notice','Acid!',.7)
      }else if(wall||s.pos.y<-1||s.life<=0)s.dead=true
      if(s.dead){
        this.view.spray(s.pos.x,s.pos.y,s.pos.z,12,acid,.55)
        this.view.acid?.(s.pos.x,Math.max(0,s.pos.y),s.pos.z,!!wall)
        if(Math.hypot(s.pos.x-p.x,s.pos.z-p.z)<22)this.sound.play('acid')
      }
    }
    if(this.spits.length)this.spits=this.spits.filter(s=>!s.dead)
    for(const b of h.blasts){
      if(this.seen.has('b'+b.id))continue
      this.seen.add('b'+b.id)
      const age=ageOf(h,b),spec=BLAST[b.kind]
      this.view.blast?.(b.x,b.y,b.z,b.kind)
      this.sound.play(b.kind?'slam':'boom')
      if(age>.6||!safe())continue
      const d=Math.hypot(b.x-p.x,b.y-(p.y+.9),b.z-p.z)
      if(d>=spec.radius)continue
      // A slam only travels along the ground, so a well-timed jump clears it.
      if(b.kind&&(p.y-b.y>.7||b.y-p.y>1.2))continue
      if(blocked(this.course,{x:b.x,y:b.y+.4,z:b.z},{x:p.x,y:p.y+.9,z:p.z}))continue
      const push=1-d/spec.radius
      vec.set(p.x-b.x,0,p.z-b.z)
      if(vec.lengthSq()<1e-4)vec.set(Math.sin(this.yaw),0,Math.cos(this.yaw))
      this.vel.addScaledVector(vec.normalize(),6+8*push);this.launch(Math.max(this.vel.y,4+4*push))
      if(this.hurt(b.kind||push>.45?spec.damage:1,1.1,.8,b))this.event('notice',b.kind?'Ground slam!':'Caught in the blast!',.8)
    }
  }
  patrol(dt){
    if(this.zombies){
      if(this.active&&dt)this.survival(dt)
      return
    }
    if(!this.net&&this.active&&dt)reinforce(this.course,this.elapsed,[this.pos])
    if(this.course.guards)this.soldiers(this.active?dt:0)
    for(const f of this.course.foes){
      if(f.dead)continue
      const boss=f===this.boss
      if(boss)bossPose(this,f)
      else if(!f.soldier)creaturePose(f,this.time)
      f.flash=Math.max(0,(f.flash||0)-dt)
      if(!this.active||!dt)continue
      const horiz=Math.hypot(f.x-this.pos.x,f.z-this.pos.z)
      if(horiz<f.r+.27&&this.pos.y<f.y+f.r*1.92&&this.pos.y+1.7>f.y){
        if(this.vel.y<0&&this.pos.y>=f.y+f.r*1.05){
          this.damage(f,true);this.launch(10.5)
        }else if(!f.soldier)this.hurt(1,undefined,undefined,f)
      }
      // Enemies are solid to anyone on foot. In mid-air you pass by (and still take
      // the hit), so a creature in the way of a jump can't bounce you into a pit,
      // and you can always land a stomp from above.
      if(!f.dead&&this.ground&&this.pos.y<f.y+f.r*1.05)this.shove(f.x,f.z,f.r+.2,f.y,f.y+f.r*1.92)
      if(boss){duel(this,f,dt);continue}
      if(!f.soldier)creatureAttack(this,f,dt,horiz)
    }
    for(const o of this.shots) {
      if(o.dead)continue
      if(o.seek&&o.life>1.48){
        vec.copy(this.pos).sub(o.pos);vec.y+=1
        o.v.lerp(vec.normalize().multiplyScalar(o.speed),dt*1.45).normalize().multiplyScalar(o.speed)
      }
      const wall=solidHit(this.course,o.pos,o.v,dt)
      o.pos.addScaledVector(o.v,wall?.d??dt);o.life-=dt
      if(wall){
        o.dead=true
      }else if(Math.hypot(o.pos.x-this.pos.x,o.pos.z-this.pos.z)<.55&&o.pos.y>this.pos.y-.22&&o.pos.y<this.pos.y+2.02){
        o.dead=true
        if(this.hurt(1,undefined,undefined,{name:o.name,x:o.pos.x-o.v.x,z:o.pos.z-o.v.z})&&o.ice&&!this.delay)this.iceTime=1.4
      }
      if(o.dead)this.view.spray(o.pos.x,o.pos.y,o.pos.z,o.tracer?4:7,o.tracer?dust:pink,o.tracer?.35:.5)
    }
    stepZones(this,dt)
    if(this.shots.length)this.shots=this.shots.filter(o=>o.life>0&&!o.dead)
  }
  // Keep the player out of a solid body standing at (x, z) between heights y0 and y1.
  // The overlap is pushed out on the next move, where walls still apply. It is not
  // added to velocity, which on ice would keep sliding you long after the bump.
  shove(x,z,radius,y0,y1){
    const p=this.pos
    if(p.y>=y1||p.y+1.8<=y0)return false
    let dx=p.x-x,dz=p.z-z
    const gap=Math.hypot(dx,dz)
    if(gap>=radius)return false
    if(gap>.001){dx/=gap;dz/=gap}else{dx=Math.sin(this.yaw);dz=Math.cos(this.yaw)}
    const into=this.vel.x*dx+this.vel.z*dz
    if(into<0){this.vel.x-=into*dx;this.vel.z-=into*dz}
    this.nudge??={x:0,z:0}
    this.nudge.x+=dx*(radius-gap);this.nudge.z+=dz*(radius-gap)
    return true
  }
  // Two quick taps of W start a sprint that lasts while W stays down.
  press(code){
    if(code!=='KeyW')return
    if(this.time-(this.tapW??-9)<STAMINA.tap)this.dashing=true
    this.tapW=this.time
  }
  // Breathing follows effort: barely there at rest, quick and heavy in a sprint,
  // ragged when spent, then settling slowly as stamina comes back.
  breathe(run,dt){
    const spent=1-this.stamina,goal=this.winded?1:run?.45+.55*spent:.7*spent
    this.effort=approach(this.effort,goal,dt*(goal>this.effort?1.1:.35))
    const period=BREATH.rest+(BREATH.spent-BREATH.rest)*Math.sqrt(this.effort)
    this.breath+=dt/period
    if(this.breath<1)return
    this.breath-=1;this.sound.play('breath',this.effort,period)
  }
  // Zombies: a fresh life gets a few seconds to look around. Firing ends it.
  // The guards on a ground mission. Solo thinks for them here; online the host
  // does, and this only follows. Everyone's own bullets are judged on their screen.
  soldiers(dt){
    const c=this.course,p=this.pos
    if(!this.net&&dt)advanceGuards(c,dt,[{id:0,x:p.x,y:p.y,z:p.z,safe:this.safe>0}])
    for(const f of c.foes){
      if(!f.soldier||f.dead)continue
      if(this.net&&f.tx!=null&&dt){
        const k=1-Math.exp(-18*dt),turn=f.tyaw-f.yaw
        f.x+=(f.tx-f.x)*k;f.z+=(f.tz-f.z)*k
        f.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*k
      }
      if(!dt)continue
      // Legs keep pace with the ground covered.
      const moved=Math.min(8,Math.hypot(f.x-(f.ox??f.x),f.z-(f.oz??f.z))/dt)
      f.ox=f.x;f.oz=f.z
      f.run+=(moved-f.run)*(1-Math.exp(-12*dt))
      f.stride=Math.min(.8,f.run*.19);f.step+=dt*(3+1.6*f.run)
      f.firing=Math.max(0,f.firing-dt*9)
    }
    for(const s of c.guards.shots){
      if(s.id<=this.volley)continue
      this.volley=s.id
      const f=c.foes[s.i],gap=Math.hypot(s.x-p.x,s.z-p.z)
      f.firing=1
      if(gap<50)this.sound.play('gunfire',Math.max(.12,1-gap/52))
      const shot={pos:new V(s.x,s.y,s.z),v:new V(s.vx,s.vy,s.vz),life:2.2,tracer:true,name:f.name}
      // Catch up with a round that has already been in the air for a moment.
      const late=s.age||0,wall=late&&solidHit(c,shot.pos,shot.v,late)
      if(wall)continue
      shot.pos.addScaledVector(shot.v,late);shot.life-=late
      this.shots.push(shot)
    }
  }
  protect(){
    this.safe=SAFE.time;this.iFrames=SAFE.time
    this.event('notice','Get your bearings  ·  '+(this.zombies?'the horde holds back':'guards hold their fire'),1.8)
  }
  unprotect(){
    if(this.safe<=0)return
    this.safe=0;this.iFrames=Math.min(this.iFrames,.3)
  }
  launch(speed){
    this.vel.y=speed;this.ground=null;this.spare=true;this.coyote=this.jumpBuffer=0
  }
  move(dt){
    const k=this.keys,p=this.pos,v=this.vel,c=this.course
    const key=(code)=>+k.has(code)
    this.look((key('ArrowRight')-key('ArrowLeft'))*dt*(2.16-this.aim*1.18),(key('ArrowDown')-key('ArrowUp'))*dt*1.56)
    let x=key('KeyD')-key('KeyA')+this.stick.x,z=key('KeyS')-key('KeyW')+this.stick.y
    const size=Math.max(1,Math.hypot(x,z));x/=size;z/=size
    const want=(k.has('ShiftLeft')||k.has('ShiftRight')||this.dashing)&&z<-.22&&!this.down.aim&&!this.down.fire&&!this.reload
    if(this.winded&&this.stamina>=STAMINA.winded)this.winded=false
    const run=want&&!this.winded
    if(run){
      this.rested=0;this.stamina=Math.max(0,this.stamina-dt/STAMINA.time)
      if(!this.stamina){this.winded=true;this.dashing=false;this.breath=-.25;this.sound.play('winded')}
    }else if((this.rested+=dt)>=STAMINA.delay)this.stamina=Math.min(1,this.stamina+dt/STAMINA.refill)
    this.sprint=approach(this.sprint,+run,dt*6)
    this.breathe(run,dt)
    // Winded: a trudge until you get your breath back. On the island courses a
    // jump still carries its full distance, so it can't strand you mid-gap.
    const tired=this.winded&&(this.flat||this.ground)?STAMINA.trudge:1
    // A zombie's grip drags at you for a moment after a bite.
    const speed=(run?9.85:7.25-this.aim*3.05)*tired*(this.iceTime>0?.66:1)*(this.grab>0?.45:1)
    const dx=(x*Math.cos(this.yaw)+z*Math.sin(this.yaw))*speed
    const dz=(z*Math.cos(this.yaw)-x*Math.sin(this.yaw))*speed
    const accel=this.ground?.ice?10:this.ground?48:27
    v.x=approach(v.x,dx,dt*accel);v.z=approach(v.z,dz,dt*accel)
    this.walk+=Math.hypot(v.x,v.z)*dt*1.42
    if(this.jumpBuffer>0&&(this.coyote>0||this.spare)){
      const second=this.coyote<=0
      this.launch(second?9.35:10.05);this.spare=!second
      this.sound.play('jump')
      if(second)this.view.spray(p.x,p.y,p.z,10,cyan,.7)
    }
    this.jumpBuffer-=dt;this.coyote-=dt
    for(const b of c.blocks)if(b.bump)b.bump=Math.max(0,b.bump-dt*3.6)
    const prev=p.y,was=this.ground
    v.y=Math.max(-32,v.y-dt*23.8)
    for(const axis of ['x','z']){
      const old=p[axis];p[axis]+=v[axis]*dt+(this.nudge?.[axis]??0)
      for(const q of c.platforms){
        if(q.sunk||(!q.edge&&q.y<=p.y+.07)||p.y<(q.cover?-.4:q.y-2.12)||!inside(p,q))continue
        const radius=.21+(axis==='x'?q.w:q.l)*.5
        if(Math.abs(old-q[axis])>=radius-.001){p[axis]=q[axis]+Math.sign(old-q[axis])*(radius+.0001);v[axis]=0}
      }
      if(c.solids)for(const q of c.solids){
        if(!inside(p,q)||p.y+1.96<=q.bottom||(p.y>=q.top&&q.style!=='edge'))continue
        const radius=.21+(axis==='x'?q.w:q.l)*.5
        if(Math.abs(old-q[axis])>=radius-.001){p[axis]=q[axis]+Math.sign(old-q[axis])*(radius+.0001);v[axis]=0}
      }
      for(const b of c.blocks){
        if(b.lock||b.gone||!boxHit(p,b)||p.y>=b.y+.67||p.y+1.96<=b.y-.68)continue
        if(Math.abs(old-b[axis])>=.8799){p[axis]=b[axis]+Math.sign(old-b[axis])*.8801;v[axis]=0}
      }
    }
    this.nudge=null
    p.y+=dt*v.y
    this.ground=null;this.below=null
    for(const b of c.blocks){
      if(b.lock||b.gone||!boxHit(p,b))continue
      if(v.y>0&&prev+1.96<=b.y-.675&&p.y+1.96>b.y-.68){
        this.bonus(b);p.y=b.y-2.641;v.y=-.85
      }
      if(prev>=b.y+.674&&p.y<=b.y+.68&&v.y<=0){
        this.ground=b;p.y=b.y+.68
      }
    }
    // Land on cover and roofs, and stop at the undersides of lintels and ceilings.
    if(c.solids)for(const q of c.solids){
      if(!inside(p,q))continue
      if(v.y>0&&prev+1.96<=q.bottom&&p.y+1.96>q.bottom){
        p.y=q.bottom-1.961;v.y=0
      }
      if(v.y<=0&&prev>=q.top&&p.y<=q.top){
        this.ground=q;p.y=q.top
      }
      if(q.top<=p.y&&(!this.below||q.top>this.below.y))this.below=q
    }
    for(const q of c.platforms){
      if(q.sunk||!inside(p,q))continue
      if(prev>=q.y-.075&&p.y<=q.y+.006&&v.y<=0){this.ground=q;p.y=q.y}
      if(q.y<=p.y+.012&&(!this.below||q.y>this.below.y))this.below=q
    }
    if(this.ground){
      const q=this.ground
      if(!was&&v.y<-3){this.land=1;this.sound.play('land')}
      v.y=0;this.coyote=.12;this.spare=true
      if(q.spring&&Math.abs(p.x-q.x)<1.11&&Math.abs(p.z-q.z+.95)<1.17){
        this.pad=q;this.squish=1;this.launch(18.3)
        this.sound.play('spring');this.view.spray(p.x,p.y+.2,p.z,17,gold)
      }
      if(q.end&&this.respawn!==q){
        this.respawn=q;this.heart=3;this.reserve=Math.max(this.reserve,RESERVE)
      }
      if(q.check&&(!this.respawn||q.i>this.respawn.i)){
        this.respawn=q
        this.post=true;this.heart=3;this.ammo=CAPACITY;this.reserve=Math.max(this.reserve,RESERVE);this.sound.play('checkpoint')
        this.event('notice','Checkpoint!',1.8)
        this.view.spray(q.x,q.y+3,q.z,46)
      }
      this.lastFloor=p.y
    }
    encounter(this)
    if(this.delay)return
    const gate=c.goal
    if(c.operation&&!this.boss.dead&&p.z<gate.z+.32){
      p.z=gate.z+.32;v.z=Math.max(0,v.z)
    }
    if(!this.battle&&!this.zombies&&!this.bossOnly&&Math.abs(p.x-gate.x)<2.54&&p.z<=gate.z+.68&&p.z>gate.z-1.1&&p.y>=gate.y-.2&&p.y<gate.y+3.8){
      if(!this.boss||this.boss.dead){this.finish();return}
      if(!this.bossMessage){this.event('notice','Defeat '+this.boss.spec.name+'!',2);this.bossMessage=true}
    }
    if(p.y<(c.flat?0:this.lastFloor??0)-6.7){this.die(true);return}
    for(const a of c.items){
      const radius=a.p.start||a.p.move?1.27:1.04
      if(a.got&&a.back&&this.time>=a.back){a.got=false;a.back=0}
      // An unanswered claim lapses, so a dropped message can't hide a pickup for good.
      if(a.pending&&this.time-a.pending>1.5)a.pending=0
      if(a.p.sunk||a.got||a.pending||Math.abs(a.p.z+a.dz-p.z)>radius)continue
      const ax=a.p.x+a.dx,ay=a.p.y+a.h,az=a.p.z+a.dz
      if(Math.hypot(ax-p.x,az-p.z)>radius||p.y>ay+1.3||p.y+2.35<ay)continue
      if(c.operation&&blocked(c,{x:p.x,y:p.y+1,z:p.z},{x:ax,y:ay,z:az}))continue
      if(unneeded(a,this.heart)){
        // Say why once each time you step up to it.
        if(!(this.time-a.passed<1))this.event('notice','Hearts full  ·  health crate saved for later',1.4)
        a.passed=this.time;continue
      }
      // In Wi-Fi play the host decides who reached a shared pickup first.
      if(this.net){a.pending=this.time;this.net.item(a);continue}
      this.take(a)
    }
  }
  take(a){
    const ax=a.p.x+a.dx,ay=a.p.y+a.h,az=a.p.z+a.dz
    a.got=true;a.pending=0
    if(a.drop){this.loot(a);return}
    if(a.power){
      a.back=this.time+(this.battle?RESPAWN.battle:a.arena?RESPAWN.arena:RESPAWN.course)
      this.collect(a);return
    }
    if(a.type==='gem'){
      this.gems++;this.score+=500;this.heart=3;this.rounds(GEM_ROUNDS)
      this.event('notice','Crystal '+this.gems+' / 3',1.35)
    }else{
      this.coins++;this.score+=50
      if(this.coins%SCRAP_EVERY===0)this.rounds(SCRAP_ROUNDS)
      if(this.coins%5===0)this.heart=Math.min(3,this.heart+1)
    }
    this.sound.play(a.type)
    this.view.spray(ax,ay,az,a.type==='gem'?26:9,a.type==='gem'?pink:gold,.7)
  }
  finish(){
    if(this.won||this.out||this.battle||this.zombies)return
    this.won=true;this.release()
    this.sound.play(this.index===courses.length-1?'win':'clear')
    const q=this.course.goal
    for(const x of [-2,0,2])this.view.spray(q.x+x,q.y+2.3,q.z-2,70,undefined,1.7)
    this.event('finish')
  }
  step(dt){
    this.time+=dt
    for(const t of this.threats)t.t-=dt/1.6
    if(this.threats.length&&this.threats[0].t<=0)this.threats=this.threats.filter(t=>t.t>0)
    // Out of lives in team Zombies: the horde keeps moving while you watch.
    if(this.out&&this.zombies&&this.net)this.track(dt)
    if(this.won||this.out)return
    if(this.delay>0){
      if((this.delay-=dt)<=0){
        this.reset();this.sound.play('respawn')
        if(this.zombies||this.course.guards&&this.respawn!==this.boss.p)this.protect()
      }
      return
    }
    platforms(this,dt)
    if(!this.active){this.patrol(0);return}
    this.iceTime=Math.max(0,this.iceTime-dt)
    this.elapsed+=dt;this.rush=Math.max(0,this.rush-dt)
    this.shot=Math.max(0,this.shot-dt/.2);this.land=Math.max(0,this.land-dt/.25)
    this.hit=Math.max(0,this.hit-dt);this.hurtFlash=Math.max(0,this.hurtFlash-dt*2)
    this.headHit=Math.max(0,this.headHit-dt/.45);this.safe=Math.max(0,this.safe-dt)
    this.squish=Math.max(0,this.squish-dt*2);this.iFrames-=dt;this.chainTimer-=dt
    this.cool-=dt
    this.swap=Math.max(0,this.swap-dt/.34);if(this.swap<.5)this.shown=this.weapon
    this.resupply(dt)
    this.shieldFlash=Math.max(0,this.shieldFlash-dt*2.4);this.bash=Math.max(0,(this.bash||0)-dt/.32)
    if(this.reload>0){
      this.reload=Math.max(0,this.reload-dt/1.05*(this.rush?2:1))
      if(!this.reload)this.topUp()
    }
    if(this.weapon&&!this.stock[WEAPONS[this.weapon].id]&&this.cool<=0){
      this.event('notice',WEAPONS[this.weapon].short+' empty',.8);this.select(0)
    }
    if(!this.weapon&&!this.ammo&&this.cool<=0)this.refill()
    this.aim=approach(this.aim,this.down.aim&&!this.reload?1:0,dt*6.4)
    this.tilt=approach(this.tilt,!this.ground&&!this.aim&&this.vel.y<4?.145:0,dt*.68)
    if(this.down.fire||this.fireBuffer)this.fire()
    if(!this.won)this.move(dt)
    // Other players are solid too. Right after a respawn you can pass through,
    // so everyone appearing on the same checkpoint isn't shoved off it.
    if(this.net&&!this.won&&!this.delay&&this.time-(this.spawned??-9)>1.5)
      for(const q of this.net.bodies?.()??[])this.shove(q.x,q.z,.82,q.y,q.y+1.9)
    if(!this.won&&!this.out&&!this.delay)this.flyRockets(dt)
    if(!this.won&&!this.out&&!this.delay)this.patrol(dt)
  }
}
