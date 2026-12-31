'use strict'
// Input is the exact locally rebuilt snapshot. No scene path or tool selection
// crosses the browser boundary. The parent owns the disposable scratch tree.
const path=require('node:path'),fs=require('node:fs')
const url='https://export.stillwind.invalid/'
const policy="sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; "+
 "media-src blob:; img-src data:; connect-src 'none'; worker-src 'none'; frame-src 'none'; "+
 "base-uri 'none'; object-src 'none'; form-action 'none'; frame-ancestors 'none'"
const blockedDefaults=['--disable-popup-blocking','--enable-unsafe-swiftshader','--disable-ipc-flooding-protection',
 '--disable-hang-monitor','--unsafely-disable-devtools-self-xss-warnings']

// Require positive evidence from the browser's own Windows sandbox page for
// every live renderer, including the already-created, inert export document.
async function sandbox(browser,dir){
 const cdp=await browser.newBrowserCDPSession()
 const command=(await cdp.send('Browser.getBrowserCommandLine')).arguments
 const profile=command.find(arg=>arg.startsWith('--user-data-dir='))
 const relative=profile&&path.relative(fs.realpathSync(dir),fs.realpathSync(profile.slice('--user-data-dir='.length)))
 if(!relative||relative.startsWith('..')||path.isAbsolute(relative)||
  command.some(arg=>/^--(?:no-sandbox|disable-\S*sandbox|single-process|disable-web-security|no-zygote|enable-unsafe-swiftshader)(?:=|$)/.test(arg)))
  throw Error('Export requires Chromium sandboxing and a fresh isolated profile')
 const diagnostics=await browser.newContext({offline:true,serviceWorkers:'block',acceptDownloads:false})
 try{
  const status=await diagnostics.newPage()
  for(let attempt=0;attempt<4;attempt++){
   await status.goto('chrome://sandbox/',{timeout:5000})
   await status.waitForSelector('#sandbox-status tr:nth-child(2)',{timeout:3000})
   if(status.url()!=='chrome://sandbox/')break
   const rows=await status.evaluate(()=>Array.from(document.querySelectorAll('#sandbox-status tr'),
    row=>Array.from(row.cells,c=>c.textContent.trim())).filter(c=>c[1]==='Renderer'))
   const {processInfo}=await cdp.send('SystemInfo.getProcessInfo')
   const ids=processInfo.filter(p=>p.type==='renderer').map(p=>p.id)
   if(ids.length>=2&&ids.every(id=>rows.some(r=>Number(r[0])===id&&r[3]==='Renderer'&&
    r[4]==='Lockdown'&&r[5]==='S-1-16-0 Untrusted')))return ids.length
  }
  throw Error('Could not verify Chromium renderer sandbox status')
 }finally{await diagnostics.close();await cdp.detach()}
}

async function openBrowser({chromium,executablePath,dir,html,env,onViolation}){
 if(process.platform!=='win32'||process.arch!=='x64')throw Error('Export requires a verified Windows x64 sandbox')
 // Keep the host's tool PATH, overrides and profile variables out of Chrome.
 // Playwright creates the browser's own profile in the worker's private TMP.
 const browserEnv={SystemRoot:env.SystemRoot,WINDIR:env.WINDIR,TEMP:dir,TMP:dir,TMPDIR:dir}
 const browser=await chromium.launch({headless:true,chromiumSandbox:true,executablePath,env:browserEnv,timeout:20000,
  ignoreDefaultArgs:blockedDefaults,downloadsPath:path.join(dir,'downloads'),
  args:['--enable-automation','--lang=en-US','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND','--disable-quic',
   '--force-webrtc-ip-handling-policy=disable_non_proxied_udp']})
 const evidence={version:browser.version(),sandbox:false,renderers:0,denied:0}
 let closing,violation
 const stop=()=>closing??=browser.close()
 function deny(){
  evidence.denied++
  if(violation)return
  violation=Error('Export stopped due to a forbidden browser action')
  stop().catch(()=>{})
  onViolation?.(violation)
 }
 async function close(){await stop();if(violation)throw violation}
 try{
  if(!/^159\.\d+\.\d+\.\d+$/.test(evidence.version)||
     env.STILLWIND_CHROME_VERSION&&env.STILLWIND_CHROME_VERSION!==evidence.version)
   throw Error('Expected a reviewed Chrome 159 build matching the configured executable')
  const context=await browser.newContext({offline:true,serviceWorkers:'block',permissions:[],acceptDownloads:false,
   deviceScaleFactor:1,locale:'en-US',viewport:{width:640,height:360}})
  const page=await context.newPage()
  context.on('page',deny)
  context.on('serviceworker',deny)
  for(const name of ['popup','download','filechooser','websocket','worker','frameattached','dialog','crash','pageerror'])page.on(name,deny)
  const audit=await context.newCDPSession(page)
  audit.on('Audits.issueAdded',({issue})=>{
   if(issue.code==='ContentSecurityPolicyIssue')deny()
  })
  await audit.send('Audits.enable')
  await context.routeWebSocket('**/*',deny)
  let served=false
  await context.route('**/*',async route=>{
   const request=route.request()
   if(served||request.url()!==url||!request.isNavigationRequest()||request.frame()!==page.mainFrame()||request.method()!=='GET'){
    await route.abort().catch(()=>{});deny();return
   }
   served=true
   await route.fulfill({status:200,headers:{'Content-Security-Policy':policy,'Cache-Control':'no-store',
    'Content-Type':'text/html; charset=utf-8','Referrer-Policy':'no-referrer','X-DNS-Prefetch-Control':'off',
    'Permissions-Policy':'camera=(), microphone=(), geolocation=(), display-capture=(), usb=(), payment=(), fullscreen=()'},
    body:'<!doctype html><title>Stillwind export</title>'})
  })
  await page.goto(url,{timeout:10000})
  if(!served||page.url()!==url||await page.evaluate(()=>self.origin)!=='null')throw Error('Missing export content sandbox')
  page.on('framenavigated',deny)
  evidence.renderers=await sandbox(browser,dir)
  evidence.sandbox=true
  // document.write in this same empty document retains the response sandbox.
  // Never navigate to input HTML, file: URLs or a scene-selected origin.
  await page.setContent(html.toString('utf8'),{waitUntil:'domcontentloaded',timeout:30000})
  if(violation)throw violation
  return {page,close,evidence}
 }catch(error){
  await stop().catch(()=>{})
  throw violation||error
 }
}
module.exports={openBrowser}
