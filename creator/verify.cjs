'use strict'
// Standalone, offline verifier. Do not import modules from the distribution.
// Verify this file against your trusted release record before running it.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const sha=data=>crypto.createHash('sha256').update(data).digest('hex')
const hashPattern=/^[a-f0-9]{64}$/
const tools='scripts/export-tools/'
function check(ok,message){if(!ok)throw Error(message)}

function directory(name){
 const root=path.parse(name).root
 let here=root
 for(const part of name.slice(root.length).split(path.sep).filter(Boolean)){
  here=path.join(here,part)
  const s=fs.lstatSync(here)
  check(s.isDirectory()&&!s.isSymbolicLink(),'Expected ordinary directories without links')
 }
 check(!path.relative(name,fs.realpathSync.native(name)),'Unexpected directory alias')
}
function read(name,max){
 const info=fs.lstatSync(name)
 check(info.isFile()&&info.nlink===1&&info.size<=max&&!path.relative(name,fs.realpathSync.native(name)),
  'Unexpected file type, link or size for '+path.basename(name))
 const fd=fs.openSync(name,'r')
 try{
  const s=fs.fstatSync(fd)
  check(s.ino===info.ino&&s.dev===info.dev&&s.size===info.size&&s.nlink===1,'File changed')
  const bytes=Buffer.alloc(s.size+1)
  let n=0
  while(n<bytes.length){
   const count=fs.readSync(fd,bytes,n,bytes.length-n)
   if(!count)break
   n+=count
  }
  check(n===s.size,'Size changed')
  return bytes.subarray(0,n)
 }finally{fs.closeSync(fd)}
}
function release(manifest,expected){
 check(hashPattern.test(expected),'Supply the approved manifest SHA-256')
 const raw=read(manifest,65536)
 check(sha(raw)===expected,'Manifest digest mismatch')
 const m=JSON.parse(raw.toString('utf8'))
 check(sha(read(__filename,65536))===m.verifierSha256,'Verifier differs from the approved release')
 check(m.format===1&&m.version==='1.0.0'&&m.repository==='eakhawkeye/Stillwind-Community'&&
  /^[0-9a-f]{40}$/.test(m.commit)&&m.policy==='sw-html-1'&&m.root==='.agents/skills/stillwind'&&
  Array.isArray(m.files)&&m.files.length>0&&m.files.length<=128,'Wrong release format or identity')
 const files=new Map(),folders=new Set([''])
 let total=0
 for(const entry of m.files){
  const parts=entry.path.split('/')
  check(parts.length<=8&&parts.every(p=>/^[A-Za-z0-9_.-]+$/.test(p)&&!p.endsWith('.')&&
    !/^(con|prn|nul|aux|lpt\d|com\d)(\.|$)/i.test(p))&&!files.has(entry.path)&&
    Number.isSafeInteger(entry.bytes)&&entry.bytes>0&&entry.bytes<=1024*1024&&hashPattern.test(entry.sha256),
    'Invalid manifest entry')
  total+=entry.bytes
  files.set(entry.path,entry)
  for(let i=1;i<parts.length;i++)folders.add(parts.slice(0,i).join('/'))
 }
 check(total<=4*1024*1024&&files.has('SKILL.md')&&files.has('scripts/pack.cjs')&&files.has('scripts/inspect.cjs'),
  'Incomplete or oversized release')
 return {files,folders,commit:m.commit}
}

// Only for an already configured installation. The private configuration digest
// is a second pin recorded locally at setup, never part of the public manifest.
function configured(root,pin,verified){
 const dir=path.join(root,tools)
 const config=read(path.join(dir,'local.json'),8192)
 check(hashPattern.test(pin)&&sha(config)===pin,'Local configuration differs from the recorded setup')
 const {pins}=JSON.parse(config)
 check(pins.length===6&&pins.every(p=>hashPattern.test(p))&&
  sha(read(path.join(dir,'ExportJob.exe'),1024*1024))===pins[4]&&
  sha(verified.get(tools+'ExportJob.cs'))===pins[5],'Export helper or source changed')
 const modules=path.join(dir,'node_modules')
 directory(modules)
 check(fs.readdirSync(modules).sort().join('/')==='.package-lock.json/playwright-core','Unexpected dependency')
 const metadata=read(path.join(modules,'.package-lock.json'),16384)
 check(['0a1c8e30528856f6e60e78e0a5b84d0b2e1d955f5d30c734cb2fc156080bb021',
  'fee80b47b8833475395e70e6ddb306b31933ca06c18c8d91e94bbf6fe856f273'].includes(sha(metadata)),
  'Unexpected dependency metadata')
 const installed=JSON.parse(metadata)
 const lock=JSON.parse(verified.get(tools+'package-lock.json'))
 const key='node_modules/playwright-core'
 check(Object.keys(installed.packages).join()===key&&['version','resolved','integrity'].every(k=>
  installed.packages[key][k]===lock.packages[key][k]),'Unexpected local dependency lock')
 const h=crypto.createHash('sha256')
 let count=0,remaining=32*1024*1024
 function visit(folder,prefix){
  directory(folder)
  const items=fs.readdirSync(folder).sort()
  check(items.length>0,'Unexpected empty dependency directory')
  for(const name of items){
   const full=path.join(folder,name)
   check(++count<=512,'Unexpected dependency size')
   if(fs.lstatSync(full).isDirectory())visit(full,prefix+name+'/')
   else{
    const body=read(full,remaining)
    remaining-=body.length
    h.update(prefix+name+'\0'+sha(body)+'\n')
   }
  }
 }
 visit(path.join(modules,'playwright-core'),'')
 check(h.digest('hex')==='d88b499581040c96162f56a054456c074baff09ee93429543670bfb126d379aa','Playwright contents changed')
}
function snapshot(root,m,pin){
 directory(root)
 const verified=new Map()
 function visit(folder,prefix){
  for(const name of fs.readdirSync(folder)){
   const key=prefix+name,full=path.join(folder,name)
   if(pin&&prefix===tools){
    if(['local.json','ExportJob.exe','node_modules'].includes(name))continue
    if(name==='scratch'){
     directory(full)
     check(!fs.readdirSync(full).length,'Expected empty scratch directory')
     continue
    }
   }
   if(m.folders.has(key)){directory(full);visit(full,key+'/');continue}
   const item=m.files.get(key)
   check(item,'Unexpected skill entry '+key)
   const bytes=read(full,item.bytes)
   check(bytes.length===item.bytes&&sha(bytes)===item.sha256,'Digest mismatch for '+key)
   verified.set(key,bytes)
  }
 }
 visit(root,'')
 for(const key of m.files.keys())check(verified.has(key),'Missing skill file '+key)
 if(pin)configured(root,pin,verified)
 return verified
}
function install(root,dest,m,files){
 const parent=path.dirname(dest),rel=path.relative(root,dest)
 check(rel==='..'||rel.startsWith('..'+path.sep)||path.isAbsolute(rel),'Choose a target outside the source')
 directory(parent)
 // Exclusive creation, no merge or replacement. Write only the verified bytes.
 fs.mkdirSync(dest,{mode:0o700})
 try{
  for(const key of m.folders)if(key)fs.mkdirSync(path.join(dest,key),{mode:0o700})
  for(const [key,bytes] of files)fs.writeFileSync(path.join(dest,key),bytes,{flag:'wx',mode:0o600})
  snapshot(dest,m)
 }catch(err){throw Error('Incomplete installation. Do not use this directory. '+err.message)}
}
function main(args){
 const [manifest,digest,folder,option,value]=args
 check(args.length===3||args.length===5&&['--install','--configured'].includes(option)&&value,
  'Usage: node verify.cjs MANIFEST APPROVED_SHA256 SKILL [--install NEW_DIRECTORY | --configured LOCAL_JSON_SHA256]')
 check(!process.env.NODE_OPTIONS&&!process.env.NODE_PATH,'Clear Node overrides before starting')
 const m=release(path.resolve(manifest),digest),root=path.resolve(folder)
 const files=snapshot(root,m,option==='--configured'?value:null)
 if(option==='--install')install(root,path.resolve(value),m,files)
 console.log((option==='--install'?'Installed and verified':'Verified')+' Stillwind creator 1.0.0 / '+m.commit+' / '+files.size+' files')
}
try{main(process.argv.slice(2))}
catch(err){console.error('Stopped. '+err.message);process.exitCode=1}
