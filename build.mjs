import {build} from 'esbuild'
import {readFileSync,writeFileSync,watch} from 'node:fs'
import {createServer} from 'node:http'
import {gzipSync} from 'node:zlib'
const read=p=>readFileSync(p,'utf8')
function icon(name,style='regular'){
  return read('node_modules/@phosphor-icons/core/assets/'+style+'/'+name+(style==='regular'?'':'-'+style)+'.svg').replace('<svg ','<svg aria-hidden="true" ')
}
let gzip
async function compile(){
  const js=(await build({
    entryPoints:['src/main.js'],format:'iife',bundle:true,write:false,minify:true,
    legalComments:'inline',loader:{'.png':'dataurl','.webp':'dataurl'}
  })).outputFiles[0].text
  const credits=read('assets/clouds-license.txt')+'\n'+['three','@phosphor-icons/core'].map(n=>n+'\n'+read('node_modules/'+n+'/LICENSE')).join('\n')
  const favicon='data:image/svg+xml;base64,'+Buffer.from(icon('rainbow-cloud','duotone').replace('currentColor','#ee8ba9')).toString('base64')
  const html=read('src/page.html').replace(/{{([\w-]+)(?::([a-z]+))?}}/g,(_,key,style)=>{
    if(key==='favicon')return favicon
    if(key==='css')return read('src/style.css')
    if(key==='credits')return credits.replaceAll('--','- -')
    if(key==='js')return js.replace(/<\/script/gi,'<\\/script')
    return icon(key,style)
  })
  writeFileSync('index.html',html)
  gzip=gzipSync(html)
  console.log('云端游乐园  ·  index.html  ·  '+Math.round(Buffer.byteLength(html)/1024)+' KB')
}
await compile()
if(process.argv.includes('--serve')){
  let timer
  watch('src',()=>{clearTimeout(timer);timer=setTimeout(()=>compile().catch(console.error),160)})
  createServer((req,res)=>{
    if(!['/','/index.html'].includes(req.url.split('?')[0]))return res.writeHead(404).end()
    res.writeHead(200,{'Content-Type':'text/html;charset=utf-8','Content-Encoding':'gzip','Cache-Control':'no-store'}).end(gzip)
  }).listen(5239,'127.0.0.1',()=>console.log('http://127.0.0.1:5239/'))
}
