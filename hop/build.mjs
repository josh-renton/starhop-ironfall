// Builds Starhop.html: solo, Boss Rush and the multiplayer lobby in one page.
// Opened as a file it plays solo offline. Served by hop/online/server.mjs it adds rooms.
import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
const here=new URL('./',import.meta.url)
const read=(name,encoding='utf8')=>readFile(new URL(name,here),encoding)
const bundle=await build({entryPoints:[fileURLToPath(new URL('main.js',here))],loader:{'.png':'dataurl','.jpg':'dataurl'},bundle:true,format:'iife',minify:true,write:false,legalComments:'inline'})
// Type comes from condensed system fonts, so nothing is embedded.
let css=await read('style.css')+'\n'+await read('online/style.css')
const shell=(await read('shell.html')).replace('<div id="overlay"',await read('online/lobby.html')+'<div id="overlay"')
const doc=shell.replace('/*css*/',()=>css)
  .replace('/*js*/',()=>bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
await writeFile(new URL('../Starhop.html',here),doc)
console.log('Starhop.html built ('+Math.round(doc.length/1024)+' KB)')
// Local preview with multiplayer rooms on this Mac only.
if(process.argv.includes('--serve')){
  const {host}=await import('./online/server.mjs')
  const server=await host({online:false,address:'127.0.0.1',port:4174})
  console.log('Preview at '+server.url)
}
