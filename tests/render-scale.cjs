'use strict'
// node tests/render-scale.cjs with the same Playwright and FFmpeg setup as render.cjs.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {execFileSync,spawnSync}=require('node:child_process')
const scripts=path.resolve(__dirname,'../.agents/skills/stillwind/scripts')
const {tools,environment}=require(path.join(scripts,'export-tools.cjs'))
const {openBrowser}=require(path.join(scripts,'export-browser.cjs'))
const {reviewedBuild}=require(path.join(scripts,'export-build.cjs'))

function fixture(dir,config,options){
 const scene={title:'Scale test',id:'scale-test',width:161,height:91,seconds:.5,
  textures:{plate:'white.png',mask:'white.png'},controls:{gain:'Gain'},shader:'scene.glsl'}
 execFileSync(config.ffmpeg,['-nostdin','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s','161x91',
  '-i','pipe:0','-frames:v','1',path.join(dir,'white.png')],{...options,input:Buffer.alloc(161*91*3,255)})
 // Only the requested supersampled buffer produces a ramp. At 100% it renders black.
 fs.writeFileSync(path.join(dir,'scene.glsl'),`
vec3 paint(vec2 p){
 vec2 uv=p/size;
 float white=texture(plate,uv).r*texture(mask,uv).r;
 if(any(notEqual(swBuffer,vec2(242.,137.))))return vec3(0.);
 return vec3(white*gain*(uv.x+uv.y)*(.375+.125*cos(t)));
}`)
 function pack(name,overrides,valid=true){
  const file=path.join(dir,name+'.html'),input=path.join(dir,name+'.json')
  fs.writeFileSync(input,JSON.stringify({...scene,...overrides}))
  const result=spawnSync(process.execPath,[path.join(scripts,'pack.cjs'),input,file],options)
  if(result.error)throw result.error
  assert.equal(result.status,valid?0:1,name+' '+result.stderr)
  assert.equal(fs.existsSync(file),valid,name)
  return {file,manifest:input,out:path.join(dir,name+'-loop.mp4')}
 }
 for(const value of [null,true,'150',99,137.5,151,225])
  pack('invalid-'+value,{renderScale:value},false)
 const controls=Object.fromEntries(Array.from({length:14},(_,i)=>['control'+i,'Control '+i]))
 pack('legacy-full',{controls})
 pack('overflow',{controls,renderScale:150},false)
 delete controls.control13
 pack('full',{controls,renderScale:150})
 pack('collision',{controls:{swRenderScale:'Custom'},renderScale:150},false)
 pack('texture-collision',{textures:{plate:'white.png',swRenderScale:'white.png'},renderScale:150},false)
 for(const value of [100,125,175,200])pack('scale-'+value,{renderScale:value})
 return {legacy:pack('legacy',{}),scaled:pack('scaled',{renderScale:150})}
}

// Simulate the host's saved preferences in memory. The real export sandbox
// never exposes persistent storage, even when the same fixture is reopened.
function host(saved,delayed){
 window.values=saved
 Object.defineProperty(window,'localStorage',{value:{
  getItem:key=>saved[key]??null,setItem:(key,value)=>{saved[key]=String(value)}
 }})
 window.swRegisterProperties=(_,controls)=>{window.properties=controls.map(c=>c.key)}
 if(delayed){
  const decode=Image.prototype.decode
  const resume=new Promise(resolve=>{window.finishLoading=resolve})
  Image.prototype.decode=async function(){await resume;return decode.call(this)}
 }
}

async function playback({legacy,scaled},config,scratch,env){
 let browser,page,slider
 try{
  async function load(fixture,delayed=false){
   const saved=page?await page.evaluate(()=>window.values):{}
   if(browser)await browser.close()
   const snapshot=await reviewedBuild({...config,...fixture,dir:scratch,env})
   // This harness only adds fixed test hooks to the two synthetic fixtures.
   const setup='('+host.toString()+')('+JSON.stringify(saved).replace(/</g,'\\u003c')+','+delayed+');'
   const html=Buffer.from(snapshot.toString('utf8').replace('<script>',()=>'<script>'+setup))
   const {chromium}=require(config.chromiumPath)
   browser=await openBrowser({chromium,executablePath:config.browser,dir:scratch,env,html})
   assert.ok(browser.evidence.sandbox)
   page=browser.page
   slider=page.locator('input[aria-label="Render scale"]')
   if(delayed)return
   await page.waitForFunction(()=>window.ready||window.swError)
   assert.equal(await page.evaluate(()=>window.swError||''),'')
  }
  async function check(percent,width,height){
   const info=await page.evaluate(()=>{
    window.swSeek(0)
    const canvas=document.querySelector('[data-sw-frame]'),gl=canvas.getContext('webgl2')
    return [+canvas.dataset.swWidth,+canvas.dataset.swHeight,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.getError()]
   })
   assert.deepEqual(info,[161,91,width,height,0])
   if(percent)assert.equal(await slider.inputValue(),String(percent))
   else assert.equal(await slider.count(),0)
  }
  await load(legacy)
  await check(null,161,91)
  await load(scaled)
  await page.keyboard.press('h')
  assert.ok(await slider.isVisible())
  assert.ok(await page.evaluate(()=>window.properties.includes('swRenderScale')))
  await check(150,242,137)
  for(const [percent,width,height] of [[100,161,91],[125,201,114],[175,282,159],[200,322,182]]){
   await slider.fill(String(percent))
   await check(percent,width,height)
  }
  await load(scaled)
  await check(200,322,182)
  await page.keyboard.press('r')
  await check(150,242,137)
  // A host can cap playback. An impossible buffer request should back off by one step.
  await page.evaluate(()=>{
   window.swRenderSize=()=>[81,46]
   dispatchEvent(new Event('stillwind:resize'))
  })
  await check(150,81,46)
  await page.evaluate(()=>{
   window.swRenderSize=(w,h)=>w>201?[1e6,1e6]:[w,h]
   dispatchEvent(new Event('stillwind:resize'))
  })
  await check(125,201,114)
  // A player can set a saved value while the embedded artwork is still decoding.
  await load(scaled,true)
  await page.evaluate(()=>{
   const input=document.querySelector('input[aria-label="Render scale"]')
   input.value='175'
   input.dispatchEvent(new Event('input'))
   window.finishLoading()
  })
  await page.waitForFunction(()=>window.ready||window.swError)
  await check(175,282,159)
 }finally{if(browser)await browser.close()}
}

function movie({file,out:output,manifest},config,options,hostEnv){
 execFileSync(process.execPath,[path.join(scripts,'render.cjs'),file,output,'--reviewed',manifest,'--fps','8'],{...options,env:hostEnv})
 const report=JSON.parse(execFileSync(process.execPath,[path.join(scripts,'inspect.cjs'),output,
  '--size','162x92','--frames','4','--silent'],options))
 assert.equal(report.avgFrameRate,'8/1')
 const gray=execFileSync(config.ffmpeg,['-nostdin','-v','error','-i',output,'-frames:v','1',
  '-pix_fmt','gray','-f','rawvideo','pipe:1'],{...options,encoding:'buffer'})
 // Check both ends and the center. This catches a native-only render or a cropped buffer.
 for(const [x,y] of [[5,5],[80,45],[155,85]]){
  const expected=255*((x+.5)/161+(y+.5)/91)/2
  assert.ok(Math.abs(gray[y*162+x]-expected)<9,'Unexpected gradient at '+x+','+y)
 }
}

async function main(){
 const config=tools()
 const dir=fs.mkdtempSync(path.join(config.workspace,'stillwind-scale-'))
 const scratch=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'stillwind-browser-'))
 try{
  const env=environment(config,scratch)
  const hostEnv={...process.env,PATH:path.dirname(config.ffmpeg)}
  process.env.TMP=process.env.TEMP=process.env.TMPDIR=scratch
  const options={cwd:config.toolDir,env,windowsHide:true,encoding:'utf8',timeout:120000}
  const files=fixture(dir,config,options)
  await playback(files,config,scratch,env)
  movie(files.scaled,config,options,hostEnv)
  console.log('Render scale, simulated preferences and supersampled export passed')
 }finally{
  for(const folder of [scratch,dir])fs.rmSync(folder,{recursive:true,force:true,maxRetries:5})
 }
}
main().catch(error=>{console.error(error);process.exitCode=1})
