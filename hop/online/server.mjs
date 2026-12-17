// Serves Starhop: Ironfall on the public web and hosts its private rooms.
//
//   node hop/online/server.mjs         Public hosting: binds to PORT (default 8080) on every interface.
//   node hop/online/server.mjs --wifi  Home use: binds to this Mac's private address, local devices only.
//
// Every room is private. A player creates one and invites others with its link;
// there is no public room list and codes are too long to guess.
//
// Settings (environment variables):
//   PORT           Port to listen on.
//   PUBLIC_ORIGIN  Public address, e.g. https://starhop.example.com. Locks the Host and Origin
//                  headers to it and is used for invite links. Recommended in production.
//                  On Render it defaults to the service's own address (RENDER_EXTERNAL_URL).
//   TRUST_PROXY=1  Behind a TLS proxy or load balancer: read X-Forwarded-For and X-Forwarded-Proto.
//   MAX_ROOMS, MAX_SOCKETS, MAX_PER_IP  Capacity limits (defaults 300, 1200, 16).
import {createServer} from 'node:http'
import {randomInt} from 'node:crypto'
import {networkInterfaces} from 'node:os'
import {pathToFileURL} from 'node:url'
import {readFile} from 'node:fs/promises'
import {WebSocketServer} from 'ws'
import QR from 'qrcode-generator'
import {VERSION} from '../rules.js'
import {createRoom} from './room.mjs'

const isPrivate=ip=>/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)
const ipv4=ip=>ip.split('.').reduce((n,b)=>(n<<8)|Number(b),0)
const interfaces=()=>Object.entries(networkInterfaces()).filter(([id])=>/^en\d+$/.test(id))
  .sort(([a],[b])=>Number(a.slice(2))-Number(b.slice(2)))
  .flatMap(([,a])=>a.filter(x=>x.family==='IPv4'&&!x.internal&&isPrivate(x.address)))
const send=(ws,data)=>{if(ws?.readyState===1)ws.send(JSON.stringify(data))}
// Rooms are private: the invite link carries a 12-character code (about 58 bits),
// far too many to guess. Vowels are left out so codes never spell words.
const ALPHABET='BCDFGHJKLMNPQRSTVWXZ23456789'
export const CODE_LENGTH=12
export const CODE=new RegExp('^['+ALPHABET+']{'+CODE_LENGTH+'}$')
const makeCode=()=>Array.from({length:CODE_LENGTH},()=>ALPHABET[randomInt(ALPHABET.length)]).join('')
// A socket that keeps asking for rooms that don't exist is probing for codes.
const MAX_MISSES=12
// Voice arrives as binary frames of 16 kHz mu-law audio (16 KB/s while talking).
// Each socket may send up to 24 KB/s with a short burst; extra frames are dropped.
const VOICE_FRAME=1200,VOICE_RATE=24,VOICE_BURST=24000
const gamePage=new URL('../../Starhop.html',import.meta.url)

export async function host({online=true,address,port,publicOrigin,trustProxy=false,
  maxRooms=300,maxSockets=1200,maxPerIp=16}={}){
  address??=online?'0.0.0.0':interfaces()[0]?.address
  port??=online?8080:4175
  const loopback=address==='127.0.0.1'
  const nic=interfaces().find(n=>n.address===address)
  if(!online&&!loopback&&!nic)throw Error('Connect to Wi-Fi with a private IPv4 address, then start Starhop again.')
  const lanAllowed=ip=>loopback?ip===address:isPrivate(ip)&&((ipv4(ip)&ipv4(nic.netmask))===(ipv4(address)&ipv4(nic.netmask)))
  const html=await readFile(gamePage)
  let lanHost
  const fixedHost=()=>publicOrigin?new URL(publicOrigin).host:online?null:lanHost
  const clientIp=req=>{
    const raw=trustProxy?String(req.headers['x-forwarded-for']??'').split(',')[0].trim():''
    return (raw||req.socket.remoteAddress||'').replace(/^::ffff:/,'')
  }
  // Wi-Fi play only answers devices on the same network. Online play answers
  // anyone, but only under the configured public address when one is set.
  const permitted=req=>{
    const ip=req.socket.remoteAddress?.replace(/^::ffff:/,'')
    if(!online&&!lanAllowed(ip))return false
    const fixed=fixedHost()
    return !fixed||req.headers.host===fixed
  }
  const originOf=req=>{
    if(publicOrigin)return publicOrigin.replace(/\/$/,'')
    const proto=trustProxy&&req.headers['x-forwarded-proto']==='https'?'https':'http'
    return proto+'://'+req.headers.host
  }
  const qrCache=new Map()
  function invite(link){
    if(!qrCache.has(link)){
      if(qrCache.size>500)qrCache.clear()
      const code=QR(0,'M');code.addData(link);code.make()
      qrCache.set(link,code.createSvgTag({cellSize:6,margin:24,scalable:true}))
    }
    return qrCache.get(link)
  }
  const http=createServer((req,res)=>{
    const host=req.headers.host??''
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Content-Security-Policy',"default-src 'none'; connect-src 'self' ws://"+host+" wss://"+host+"; img-src 'self' data:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
    res.setHeader('Referrer-Policy','no-referrer')
    if(publicOrigin?.startsWith('https:'))res.setHeader('Strict-Transport-Security','max-age=31536000')
    const path=req.url.split('?')[0]
    if(path==='/healthz'){res.writeHead(200,{'Content-Type':'text/plain'});return res.end('ok')}
    if(!permitted(req)){res.writeHead(403);return res.end()}
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end()}
    if(path==='/'||path==='/index.html'){
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html)
    }else if(path==='/invite.svg'){
      const code=new URLSearchParams(req.url.split('?')[1]??'').get('room')??''
      res.writeHead(200,{'Content-Type':'image/svg+xml'})
      res.end(invite(originOf(req)+'/'+(CODE.test(code)?'?room='+code:'')))
    }else{res.writeHead(404);res.end()}
  })

  const rooms=new Map(),perIp=new Map()
  function openRoom(){
    if(rooms.size>=maxRooms)return null
    let code
    do code=makeCode();while(rooms.has(code))
    const room=createRoom(code,{onEmpty:()=>{rooms.delete(code);room.close()}})
    rooms.set(code,room)
    return room
  }
  const sockets=new WebSocketServer({noServer:true,maxPayload:2048,perMessageDeflate:false})
  http.on('upgrade',(req,sock,head)=>{
    const ip=clientIp(req)
    let origin=null
    try{origin=new URL(req.headers.origin)}catch{}
    // Same-origin only: a page on another site can't open a socket as this game.
    const sameSite=origin&&origin.host===req.headers.host&&(!publicOrigin||origin.origin===new URL(publicOrigin).origin)
    if(!permitted(req)||req.url!=='/play'||!sameSite||sockets.clients.size>=maxSockets||(perIp.get(ip)??0)>=maxPerIp){
      sock.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');return
    }
    sockets.handleUpgrade(req,sock,head,ws=>{
      ws.ip=ip;perIp.set(ip,(perIp.get(ip)??0)+1)
      sockets.emit('connection',ws,req)
    })
  })
  function route(ws,m){
    if(!m||typeof m!=='object')return
    const error=message=>send(ws,{type:'error',message})
    if(m.type==='ping')return send(ws,{type:'pong',echo:m.echo,now:Date.now()})
    if(m.type==='peek'||m.type==='join'){
      if(m.v!==VERSION){ws.outdated=true;return error('A new version of Starhop is out. Refresh this page.')}
      const code=String(m.room??'').toUpperCase().slice(0,CODE_LENGTH)
      if(m.type==='join'&&ws.player)return
      let room=rooms.get(code)
      if(m.type==='join'&&code==='NEW'){
        room=openRoom()
        if(!room)return error('Every room is busy right now. Try again in a minute.')
      }
      if(!room){
        if(ws.room)ws.room.unwatch(ws)
        if(++ws.misses>MAX_MISSES){ws.close(1008);return}
        return send(ws,{type:'missing',join:m.type==='join'})
      }
      room.watch(ws)
      if(m.type==='join')room.join(ws,m)
      return
    }
    ws.room?.handle(ws,m)
  }
  sockets.on('connection',ws=>{
    ws.alive=true;ws.misses=0;ws.on('pong',()=>ws.alive=true)
    ws.on('error',()=>ws.terminate())
    let budget=160,last=Date.now(),voice=VOICE_BURST,voiceAt=Date.now()
    ws.on('message',(raw,binary)=>{
      const now=Date.now()
      if(binary){
        voice=Math.min(VOICE_BURST,voice+(now-voiceAt)*VOICE_RATE)-Math.max(200,raw.length);voiceAt=now
        if(raw.length<=VOICE_FRAME&&voice>=0)ws.room?.voice(ws,raw)
        return
      }
      budget=Math.min(160,budget+(now-last)*.095)-1;last=now
      if(budget<0){ws.close(1008);return}
      let data
      try{data=JSON.parse(raw.toString())}catch{ws.close(1007);return}
      route(ws,data)
    })
    ws.on('close',()=>{
      const left=(perIp.get(ws.ip)??1)-1
      if(left>0)perIp.set(ws.ip,left);else perIp.delete(ws.ip)
      ws.room?.unwatch(ws)
    })
  })
  const frames=setInterval(()=>{for(const room of rooms.values())room.tick()},40)
  const heartbeat=setInterval(()=>{
    for(const s of sockets.clients){
      if(!s.alive)s.terminate()
      else if(s.readyState===1){s.alive=false;s.ping()}
    }
  },8000)
  const stop=()=>{clearInterval(heartbeat);clearInterval(frames)}
  await new Promise((resolve,reject)=>{
    http.once('error',e=>{stop();reject(e)})
    http.listen(port,address,resolve)
  })
  const bound=http.address().port
  lanHost=address+':'+bound
  const url=publicOrigin?publicOrigin.replace(/\/$/,'')+'/':online?'http://localhost:'+bound+'/':'http://'+lanHost+'/'
  return {url,port:bound,rooms,close:async()=>{
    stop()
    for(const room of rooms.values())room.close()
    rooms.clear()
    for(const s of sockets.clients)s.terminate()
    sockets.close();http.closeAllConnections()
    await new Promise(r=>http.close(r))
  }}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  // Public hosting is the default; --online is still accepted for older scripts.
  const online=!process.argv.includes('--wifi')
  const env=process.env,number=(v,d)=>Number.isInteger(+v)&&+v>0?+v:d
  try{
    const publicOrigin=env.PUBLIC_ORIGIN||env.RENDER_EXTERNAL_URL||undefined
    const server=await host(online?{online,port:number(env.PORT,8080),publicOrigin,
      trustProxy:env.TRUST_PROXY==='1',maxRooms:number(env.MAX_ROOMS,300),maxSockets:number(env.MAX_SOCKETS,1200),
      maxPerIp:number(env.MAX_PER_IP,16)}:{})
    if(online&&!publicOrigin)console.warn('PUBLIC_ORIGIN is not set. Set it to the public https address so invite links and origin checks use it.')
    console.log(online?'Starhop is online at '+server.url:
      'Starhop is running. Open this address on each device on your Wi-Fi.\n\n  '+server.url+'\n\nKeep this window open while playing. Press Control-C to stop.')
    const close=()=>server.close().then(()=>process.exit())
    process.once('SIGINT',close);process.once('SIGTERM',close)
  }catch(e){
    console.error(e.code==='EADDRINUSE'?'That port is already in use. Check whether Starhop is already running.':e.message)
    process.exitCode=1
  }
}
