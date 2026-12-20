import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'

const chrome=process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'}
const browser=await chromium.launch({...chrome,headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  // Drive the built page at fixed intervals. Read WebGL immediately after each
  // render, before the compositor can discard the drawing buffer.
  await page.addInitScript(()=>{
    const queue=[]
    let clock=0
    window.requestAnimationFrame=fn=>queue.push(fn)
    window.stepFrame=ms=>{
      if(!queue.length)throw new Error('渲染循环已停止')
      clock+=ms
      for(const fn of queue.splice(0))fn(clock)
    }
    window.framePending=()=>queue.length>0
  })
  await page.goto(new URL('../index.html',import.meta.url).href)
  await page.waitForFunction(()=>window.framePending(),null,{polling:40})
  await page.evaluate(()=>window.stepFrame(0))
  assert(await page.locator('body.ready').count(),'页面初始化失败')

  async function sample(boxes,frames,ms){
    return page.evaluate(({boxes,frames,ms})=>{
      const gl=document.querySelector('#park').getContext('webgl2')
      const probes=boxes.map(([x,y,w,h])=>{
        const pixels=new Uint8Array(w*h*4)
        return ()=>{
          gl.readPixels(x,gl.drawingBufferHeight-y-h,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
          let sum=0
          for(let j=0;j<pixels.length;j+=4)sum+=pixels[j]+2*pixels[j+1]+pixels[j+2]
          return sum/pixels.length
        }
      })
      return Array.from({length:frames},()=>{
        window.stepFrame(ms)
        return probes.map(read=>read())
      })
    },{boxes,frames,ms})
  }
  // The entrance, pair of windows below the balcony and two roof dormers.
  const castle=[[742,336],[727,289],[754,289],[715,214],[766,214]].map(([x,y])=>[x,y,30,20])
  const still=await sample(castle,30,1000/60)
  await page.keyboard.down('ArrowLeft')
  const turn=await sample(castle,60,.27)
  await page.keyboard.up('ArrowLeft')
  await page.keyboard.press('5')
  await page.evaluate(()=>{window.stepFrame(16);window.stepFrame(16)})
  assert.equal(await page.locator('body').getAttribute('data-ride'),'chairs')
  await page.keyboard.down('Space')
  await sample([],60,1000/30)
  // This patch stays inside the blue backrest through a full revolution.
  const flying=await sample([[436,604,111,90]],440,1000/60)
  await page.keyboard.up('Space')
  assert.deepEqual(errors,[])

  const failures=[]
  function check(name,rows,limit){
    let change=0
    for(let i=1;i<rows.length;i++)rows[i].forEach((v,j)=>{
      assert(v>10&&v<254,name+' 取样为空或过曝')
      change=Math.max(change,Math.abs(v-rows[i-1][j]))
    })
    console.log(name+' 相邻帧区域平均亮度最大变化 '+change.toFixed(2)+'/255')
    if(change>=limit)failures.push(name+' 亮度跳变过大')
  }
  check('城堡门窗静止',still,1)
  check('城堡门窗慢转',turn,2)
  check('彩虹飞椅前座',flying,12)
  assert(turn[0].some((v,i)=>Math.abs(v-turn.at(-1)[i])>.2),'全景未旋转')
  const levels=flying.flat()
  assert(Math.max(...levels)-Math.min(...levels)>5,'飞椅未经过明暗交界')
  assert.deepEqual(failures,[])
}finally{await browser.close()}
