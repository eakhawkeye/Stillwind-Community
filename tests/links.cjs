'use strict'
// node tests/links.cjs [--wiki ../wiki] [--online]
// GitHub Markdown used here: inline links/images, reference definitions, autolinks,
// literal installation URLs and ATX headings. No shell, browser or GitHub login.
const fs=require('node:fs'),path=require('node:path')
const {execFileSync}=require('node:child_process')
const {setTimeout:delay}=require('node:timers/promises')
const {values}=require('node:util').parseArgs({options:{wiki:{type:'string'},online:{type:'boolean'}}})
const project='eakhawkeye/Stillwind-Community',site='https://github.com/'+project
const targets=new Map()
let errors=0,links=0,skipped=0
function fail(location,message){
 console.error(location+' — '+message)
 errors++
}

function index(root,wiki){
 root=fs.realpathSync.native(root)
 const list=execFileSync('git',['-C',root,'ls-files','-z','--cached','--others','--exclude-standard'],
  {encoding:'utf8',timeout:15000,maxBuffer:8*1024*1024,windowsHide:true})
 const files=new Set(),dirs=new Set(['.']),docs=new Map()
 for(const file of list.split('\0')){
  if(!file||file.split('/').includes('node_modules'))continue
  const full=path.join(root,file)
  if(!fs.lstatSync(full).isFile()||path.relative(root,fs.realpathSync.native(full)).replaceAll('\\','/')!==file)
   throw Error('Expected a regular file at '+file)
  files.add(file)
  for(let d=path.posix.dirname(file);!dirs.has(d);d=path.posix.dirname(d))dirs.add(d)
  if(!/\.md$/i.test(file)||!wiki&&!/^((?:README|SECURITY)\.md$|docs\/|creator\/|tests\/|\.agents\/skills\/stillwind\/)/.test(file))continue
  if(fs.statSync(full).size>2*1024*1024)throw Error('Markdown too large: '+file)
  const ids=new Set(),lines=[]
  let fence=''
  for(const line of fs.readFileSync(full,'utf8').split(/\r?\n/)){
   const delimiter=line.match(/^ {0,3}(\x60{3,}|~{3,})/)
   if(delimiter){
    if(!fence)fence=delimiter[1]
    else if(delimiter[1].startsWith(fence))fence=''
   }
   // Include the literal public URLs inside the copyable installation prompt.
   const plain=fence?line.match(/https:\/\/(?:github\.com|raw\.githubusercontent\.com)\/[^\s<>\x60]+/g)?.join(' ')||'':line.replace(/(\x60+).*?\1/g,'')
   lines.push(plain)
   const heading=!fence&&line.match(/^ {0,3}#{1,6}\s+(.+)$/)?.[1]
   if(!heading)continue
   const base=heading.replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/\s+#+\s*$/,'').trim()
    .toLowerCase().replace(/[^\p{L}\p{M}\p{N}_ -]/gu,'').replaceAll(' ','-')
   let id=base
   for(let i=1;ids.has(id);i++)id=base+'-'+i
   ids.add(id)
  }
  docs.set(file,{lines,ids})
 }
 if(!docs.has(wiki?'Home.md':'README.md'))throw Error('Unexpected repository at '+root)
 return {wiki,files,dirs,docs}
}
const repo=index(path.resolve(__dirname,'..'),false)
const wiki=values.wiki===undefined?null:index(path.resolve(values.wiki),true)

const hosts=new Set(['developer.microsoft.com','learn.microsoft.com','docs.wallpaperengine.io','help.wallpaperengine.io',
 'store.steampowered.com','steamcommunity.com','docs.github.com','nodejs.org','www.google.com','ffmpeg.org','docs.npmjs.com','www.gyan.dev'])
const projects=[project,'xinntao/Real-ESRGAN','nodejs/node','microsoft/playwright','microsoft/winget-pkgs']
function checkPublic(url){
 const {protocol,username,password,port,hostname,pathname}=url
 const allowed=hostname==='github.com'?projects.some(name=>pathname==='/'+name||pathname.startsWith('/'+name+'/')):
  ['raw.githubusercontent.com','codeload.github.com'].includes(hostname)?pathname.startsWith('/'+project+'/'):hosts.has(hostname)
 if(!allowed||protocol!=='https:'||username||password||port)throw Error('Unapproved public URL or redirect on '+hostname)
 if(hostname==='github.com'&&/\/wiki\/.*_(?:new|edit)(?:\/|$)/.test(pathname))throw Error('Missing wiki page')
}

function local(book,file,id){
 if(!book){skipped++;return}
 if(!book.files.has(file)&&!book.dirs.has(file))throw Error('Missing or wrong case: '+file)
 if(id&&!book.docs.get(file)?.ids.has(id))throw Error('Missing heading: '+file+'#'+id)
}
function resolve(book,file,target){
 if(target.includes('\\')||target.startsWith('/'))throw Error('Use a relative path or an absolute HTTPS URL')
 if(!/^[a-z][\w+.-]*:/i.test(target)){
  const [name,fragment='']=target.split('#',2)
  const relative=decodeURIComponent(name.split('?')[0])
  let dest=relative?path.posix.join(path.posix.dirname(file),relative).replace(/\/$/,''):file
  if(book.wiki&&!dest.endsWith('.md'))dest+='.md'
  local(book,dest,decodeURIComponent(fragment))
  const route=book.wiki?'wiki/'+dest.slice(0,-3):(book.dirs.has(dest)?'tree/':'blob/')+'main/'+dest
  return new URL(site+'/'+route.split('/').map(encodeURIComponent).join('/')+'#'+fragment)
 }
 const url=new URL(target)
 checkPublic(url)
 const suffix=decodeURIComponent(url.pathname).slice(project.length+1).replace(/\/$/,'')
 const id=decodeURIComponent(url.hash.slice(1))
 if(url.hostname==='github.com'&&(url.pathname==='/'+project||url.pathname.startsWith('/'+project+'/'))){
  const page=suffix.match(/^\/wiki(?:\/(.+))?$/)
  const item=suffix.match(/^\/(?:tree|blob)\/(?:main|[a-f0-9]{40})\/(.+)$/)
  if(page)local(wiki,(page[1]||'Home')+'.md',id)
  else if(item)local(repo,item[1],id)
  else if(!suffix)local(repo,'README.md',id)
  else if(!/^\/(?:issues(?:\/new)?|security\/advisories|archive\/(?:refs\/heads\/main|[a-f0-9]{40})\.zip)$/.test(suffix))
   throw Error('Unknown public page or revision: '+suffix)
 }else if(url.hostname==='raw.githubusercontent.com'){
  const raw=suffix.match(/^\/(?:main|[a-f0-9]{40})\/(.+)$/)
  if(!raw)throw Error('Expected a public raw file path')
  local(repo,raw[1],id)
 }
 return url
}
for(const book of [repo,wiki].filter(Boolean)){
 for(const [file,{lines}] of book.docs){
  lines.forEach((line,index)=>{
   const where=(book.wiki?'wiki/':'')+file+':'+(index+1)
   const pattern=/\]\(\s*<?([^>\s)]+)|^\s*\[[^\]]+\]:\s*<?([^>\s]+)|\b(?:src|href)=["']([^"']+)["']|(https?:\/\/[^\s<>)\x60"'\]]+)/gi
   for(const [,inline,ref,html,bare] of line.matchAll(pattern)){
    links++
    try{
     const url=resolve(book,file,inline||ref||html||bare.replace(/[.,;:]$/,''))
     checkPublic(url)
     const fragment=decodeURIComponent(url.hash.slice(1))
     url.hash=''
     if(!targets.has(url.href))targets.set(url.href,{where,ids:new Set()})
     if(fragment)targets.get(url.href).ids.add(fragment)
    }catch(error){fail(where,error.message)}
   }
  })
 }
}
const throttled=new Set()
const reporting=site+'/security/advisories'
// No cookies, GitHub API token, submission or following a sign-in redirect.
async function checkIntake(page){
 const form=new URL(reporting+'/new')
 if(!page.includes('href="'+form.pathname+'"')||!page.includes('Report a vulnerability'))
  throw Error('Private reporting action unavailable to a visitor')
 const r=await fetch(form,{redirect:'manual',credentials:'omit',signal:AbortSignal.timeout(15000)})
 try{
  const target=new URL(r.headers.get('location')||'',form)
  if(![302,303].includes(r.status)||target.origin!==form.origin||target.pathname!=='/login'||
     ![form.href,form.pathname].includes(target.searchParams.get('return_to')))
   throw Error('Unexpected sign-in boundary for private report')
  console.log('PASS signed-out reporting action and GitHub sign-in boundary. No submission or receipt test.')
 }finally{if(r.body)await r.body.cancel()}
}
async function online(address,ids){
 let url=new URL(address)
 for(let hop=0;hop<=5;hop++){
  checkPublic(url)
  if(throttled.has(url.host))throw Error('Rate limited on '+url.host)
  await delay(500)
  const response=await fetch(url,{redirect:'manual',credentials:'omit',signal:AbortSignal.timeout(15000),
   method:address.endsWith('.zip')?'HEAD':'GET',headers:{'User-Agent':'Stillwind-Public-Link-Check/1'}})
  try{
   if(response.status===429||response.status===403)throttled.add(url.host)
   if([301,302,303,307,308].includes(response.status)&&response.headers.has('location')){
    url=new URL(response.headers.get('location'),url)
    continue
   }
   if(!response.ok)throw Error('HTTP '+response.status)
   if(ids.size||address===reporting){
    const chunks=[]
    let bytes=0
    for await(const chunk of response.body){
     bytes+=chunk.byteLength
     if(bytes>4*1024*1024)throw Error('Page too large for fragment check')
     chunks.push(chunk)
    }
    const page=Buffer.concat(chunks).toString()
    if(address===reporting)await checkIntake(page)
    const anchors=new Set([...page.matchAll(/\b(?:id|name)=["']([^"']+)["']/gi)].map(m=>m[1]))
    for(const id of ids)if(!anchors.has(id)&&!anchors.has('user-content-'+id))throw Error('Missing online heading #'+id)
   }
   return
  }finally{if(response.body&&!response.body.locked)await response.body.cancel()}
 }
 throw Error('Too many redirects')
}
async function main(){
 if(!repo.docs.has('SECURITY.md')||!targets.has(reporting))throw Error('Missing public security policy or reporting route')
 console.log(repo.docs.size+(wiki?.docs.size||0)+' documents, '+links+' links, '+targets.size+' distinct URLs')
 if(skipped)console.log(skipped+' wiki references without local page checks. Supply --wiki PATH for offline wiki checks.')
 if(values.online){
  if(targets.size>150)throw Error('Too many URLs')
  for(const [address,{where,ids}] of targets){
   try{await online(address,ids)}
   catch(error){fail(where,address.split('?')[0]+' — '+error.message)}
  }
 }
 console.log((values.online?'Online and offline':'Offline')+' link check: '+errors+' errors')
 if(errors)process.exitCode=1
}
main().catch(error=>{console.error(error.message);process.exitCode=1})
