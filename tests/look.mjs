import {chromium} from 'playwright-core'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
try{
 const [width,height]=process.argv.slice(2,4).map(Number)
 const p=await browser.newPage({viewport:{width:width||1440,height:height||900},deviceScaleFactor:1})
 p.on('console',m=>console.log(m.type(),m.text().slice(0,800)))
 p.on('pageerror',e=>console.error(e))
 p.setDefaultTimeout(14000)
 await p.goto(new URL('../index.html',import.meta.url).href)
 await p.waitForFunction(()=>window.ok||document.body.classList.contains('ready'))
 await p.waitForTimeout(500)
 console.log('loaded')
 for(const arg of process.argv.slice(4).length?process.argv.slice(4):['view']){
    const [name,key,wait]=arg.split(':')
    if(key)await p.keyboard.press(key)
    if(wait||key)await p.waitForTimeout(+wait||1400)
    await p.screenshot({path:'preview/'+name+'.jpg',quality:94})
    console.log(name)
 }
}finally{await browser.close()}
