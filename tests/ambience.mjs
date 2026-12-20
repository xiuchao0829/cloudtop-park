import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const p=await browser.newPage({viewport:{width:880,height:600}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{
   const connect=AudioNode.prototype.connect
   window.channels=[]
   AudioNode.prototype.connect=function(dest,...rest){
     if(dest instanceof AudioDestinationNode){
       window.meter=this.context.createAnalyser()
       connect.call(this,window.meter)
     }
     if(dest instanceof StereoPannerNode&&this instanceof GainNode&&channels.length<5)channels.push(this)
     return connect.call(this,dest,...rest)
   }
 })
 await p.goto(new URL('../index.html',import.meta.url).href)
 await p.waitForSelector('body.ready')
 await p.keyboard.press('m')
 for(const [key,channel] of [['8',1],['2',3],['9',2]]){
   await p.keyboard.press(key)
   await p.waitForTimeout(1800)
   const levels=await p.evaluate(()=>channels.map(n=>n.gain.value))
   console.log(key,levels)
   assert(levels[channel]>.016)
 }
 const level=()=>p.evaluate(()=>{
   const data=new Float32Array(meter.fftSize)
   meter.getFloatTimeDomainData(data)
   return Math.max(...data.map(Math.abs))
 })
 assert(await level()>.001)
 await p.keyboard.press('m')
 await p.waitForTimeout(600)
 const muted=await level()
 console.log('静音后峰值',muted)
 assert(muted<.002)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
