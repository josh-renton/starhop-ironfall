// Push-to-talk voice chat, carried over the game's own WebSocket.
// The microphone is captured only after the player turns voice chat on. While
// they hold the talk key it is downsampled to 16 kHz and packed as 8-bit
// mu-law (G.711): 16 KB/s, small enough to relay through the game server, so
// it works on any network the game itself works on.
const RATE=16000

// G.711 mu-law: one byte per sample, with finer steps for quiet sounds.
function encode(sample){
  let x=Math.round(Math.max(-1,Math.min(1,sample))*32767)
  const sign=x<0?0x80:0
  x=Math.min(32635,Math.abs(x))+0x84
  let exp=7
  for(let mask=0x4000;!(x&mask)&&exp>0;exp--,mask>>=1){}
  return ~(sign|exp<<4|(x>>(exp+3))&0x0f)&0xff
}
const decoded=new Float32Array(256)
for(let i=0;i<256;i++){
  const u=~i&0xff,exp=u>>4&7,x=(((u&0x0f)<<3)+0x84<<exp)-0x84
  decoded[i]=(u&0x80?-x:x)/32768
}
export const mulaw={encode,decode:byte=>decoded[byte]}

export function createVoice(){
  let ctx=null,out=null,stream=null,capture=null,send=null
  let enabled=false,live=false,volume=1,muted=false
  // Box-filter downsampler state, carried across capture blocks.
  let phase=0,sum=0,count=0
  const peers=new Map()
  const supported=()=>!!(globalThis.isSecureContext&&navigator.mediaDevices?.getUserMedia)
  function audio(){
    if(!ctx){
      const Audio=globalThis.AudioContext||globalThis.webkitAudioContext
      if(!Audio)return null
      ctx=new Audio();out=ctx.createGain();out.connect(ctx.destination);level()
    }
    if(ctx.state!=='running')ctx.resume().catch(()=>{})
    return ctx
  }
  function level(){
    if(out)out.gain.setTargetAtTime(muted?0:volume*volume,ctx.currentTime,.02)
  }
  function block(input){
    if(!live||!send)return
    const ratio=ctx.sampleRate/RATE,bytes=[]
    for(const s of input){
      sum+=s;count++;phase++
      if(phase>=ratio){phase-=ratio;bytes.push(encode(sum/count));sum=count=0}
    }
    if(bytes.length)send(Uint8Array.from(bytes))
  }
  // Ask for the microphone. Resolves to '' on success or a reason it failed.
  async function enable(){
    if(enabled)return ''
    if(!supported())return 'Voice chat needs the secure (https) site.'
    if(!audio())return 'This browser cannot play voice chat.'
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}})
    }catch(e){
      return e?.name==='NotAllowedError'?'Microphone access was blocked. Allow it in the browser to use voice chat.':'No microphone was found.'
    }
    const source=ctx.createMediaStreamSource(stream)
    // A script processor runs on every browser without loading a worklet file;
    // it has to reach the destination to run, so it goes through a silent gain.
    capture=ctx.createScriptProcessor(2048,1,1)
    const silent=ctx.createGain();silent.gain.value=0
    capture.onaudioprocess=e=>block(e.inputBuffer.getChannelData(0))
    source.connect(capture);capture.connect(silent);silent.connect(ctx.destination)
    enabled=true
    return ''
  }
  function disable(){
    enabled=live=false
    if(capture){capture.onaudioprocess=null;capture.disconnect();capture=null}
    for(const t of stream?.getTracks()??[])t.stop()
    stream=null
    for(const p of peers.values())p.gain.disconnect()
    peers.clear()
  }
  function talk(on){
    on=on&&enabled
    if(on&&!live){phase=sum=count=0;audio()}
    live=on
  }
  // A frame from the server: the speaker's id, then mu-law samples.
  function receive(buffer){
    const data=new Uint8Array(buffer)
    if(!enabled||data.length<2||!audio())return
    const id=data[0]
    let peer=peers.get(id)
    if(!peer){
      peer={gain:ctx.createGain(),at:0,heard:0}
      peer.gain.connect(out);peers.set(id,peer)
    }
    const clip=ctx.createBuffer(1,data.length-1,RATE),pcm=clip.getChannelData(0)
    for(let i=1;i<data.length;i++)pcm[i-1]=decoded[data[i]]
    const src=ctx.createBufferSource()
    src.buffer=clip;src.connect(peer.gain)
    // A small jitter buffer: restart it if playback ran dry or fell too far behind.
    const now=ctx.currentTime
    if(peer.at<now+.02||peer.at>now+.5)peer.at=now+.09
    src.start(peer.at);peer.at+=clip.duration
    peer.heard=performance.now()
  }
  return {
    enable,disable,talk,receive,supported,
    attach(fn){send=fn},
    unlock(){if(enabled)audio()},
    talking:id=>performance.now()-(peers.get(id)?.heard??-Infinity)<350,
    setVolume(v){volume=Math.max(0,Math.min(1,+v||0));level()},
    setMuted(m){muted=!!m;level()},
    get enabled(){return enabled},
    get live(){return live}
  }
}
