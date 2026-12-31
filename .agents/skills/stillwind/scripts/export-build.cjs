'use strict'
// Review is an explicit choice of source project in a separately trusted
// workspace. An HTML comment, adjacent receipt or script from the scene
// directory never participates in establishing which bytes may execute.
const fs=require('node:fs'),path=require('node:path')
const {execFile}=require('node:child_process')
const {promisify}=require('node:util')
const run=promisify(execFile),MiB=1024*1024
const rejectPath='Use a private local project without downloads, links or aliases'
function below(root,name){
 const rel=path.relative(root,name)
 return !path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep)
}
function local(name){
 if(typeof name!=='string'||!path.isAbsolute(name)||name!==path.normalize(name)||
    process.platform==='win32'&&!/^[A-Za-z]:\\/.test(name))throw Error(rejectPath)
 const root=path.parse(name).root
 const parts=name.slice(root.length).split(path.sep)
 if(parts.some(x=>!x||/[. ]$|[\x00-\x1f<>:"|?*]/.test(x)||
   /^(?:downloads|con|nul|prn|aux|com[1-9]|lpt[1-9])(?:\.|$)/i.test(x)))throw Error(rejectPath)
 return name
}
function directory(name){
 local(name)
 let parent=path.parse(name).root
 for(const part of name.slice(parent.length).split(path.sep)){
  parent=path.join(parent,part)
  if(!fs.lstatSync(parent).isDirectory())throw Error(rejectPath)
 }
 if(path.relative(name,fs.realpathSync.native(name))!=='')throw Error(rejectPath)
}
function present(name){return !!fs.lstatSync(name,{throwIfNoEntry:false})}
function identity(name){
 local(name)
 const s=fs.lstatSync(name,{bigint:true})
 if(!s.isFile()||s.nlink!==1n||s.size===0n||path.relative(name,fs.realpathSync.native(name))!==''||
    process.platform==='win32'&&present(name+':Zone.Identifier'))throw Error(rejectPath)
 return s
}
function same(a,b){
 if(['dev','ino','size','ctimeNs','mtimeNs','nlink'].some(k=>a[k]!==b[k]))
  throw Error('Scene changed during review. Check the inputs and rebuild.')
}

// Read a bounded snapshot through one descriptor. Keep the original identity
// for a second check after the builder has finished, including on slow movies.
function snapshot(name,budget,sources,destination){
 const info=identity(name)
 if(info.size>budget)throw Error('Reviewed source exceeds the export size limit')
 const fd=fs.openSync(name,'r')
 try{
  same(info,fs.fstatSync(fd,{bigint:true}))
  const size=Number(info.size),buffer=Buffer.allocUnsafe(destination?Math.min(MiB,size):size)
  const copy=destination?fs.openSync(destination,'wx'):null
  try{
   for(let pos=0;pos<size;){
    const n=fs.readSync(fd,buffer,copy===null?pos:0,Math.min(buffer.length,size-pos))
    if(!n)throw Error('Truncated export input')
    if(copy!==null)fs.writeFileSync(copy,buffer.subarray(0,n))
    pos+=n
   }
  }finally{if(copy!==null)fs.closeSync(copy)}
  same(info,fs.fstatSync(fd,{bigint:true}))
  sources.set(name,info)
  return copy===null?buffer:size
 }finally{fs.closeSync(fd)}
}

function stageAssets(project,root,dir,sources){
 let remaining=512*MiB
 const files=new Map()
 function stage(name){
  if(typeof name!=='string'||!name||/^[\\/]|:/.test(name)||name.split(/[\\/]/).includes('..'))throw Error(rejectPath)
  const source=local(path.resolve(root,name))
  if(!below(root,source))throw Error(rejectPath)
  if(!files.has(source)){
   directory(path.dirname(source))
   if(files.size>=18)throw Error('Too many scene assets')
   // No scene filenames or child-provided executable names in the build cwd.
   const dest='asset-'+files.size+path.extname(source)
   remaining-=snapshot(source,remaining,sources,path.join(dir,dest))
   files.set(source,dest)
  }
  return files.get(source)
 }
 const anime=Object.hasOwn(project,'video')
 if(anime)project.video=stage(project.video)
 if(project.audioMask!==undefined)project.audioMask=stage(project.audioMask)
 const layer=anime?project.layers:project
 if(layer){
  layer.shader=stage(layer.shader)
  for(const [k,value] of Object.entries(layer.textures??{}))layer.textures[k]=stage(value)
 }
 return anime?'anime':'pack'
}

async function reviewedBuild({file,manifest,out,workspace,dir,env,toolDir}){
 const root=path.dirname(local(manifest))
 local(file);local(out)
 const skill=path.resolve(__dirname,'..')
 local(workspace)
 if(!below(workspace,root)||path.relative(root,path.dirname(file))||path.relative(root,path.dirname(out))||
    [dir,toolDir,skill].some(p=>below(workspace,p)||below(p,workspace)))throw Error('Keep the reviewed workspace separate from tools and scratch')
 for(const name of [root,workspace,dir,toolDir,skill])directory(name)
 if(!/\.json$/i.test(manifest)||!/\.html$/i.test(file)||!/\.mp4$/i.test(out)||present(file.slice(0,-5)+'.assets'))
  throw Error('Use a reviewed source JSON and a standalone local build. Inspect unknown HTML with inspect.cjs.')
 if(present(out))throw Error('Use a fresh MP4 name')
 const sources=new Map(),page=snapshot(file,128*MiB,sources)
 const project=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(snapshot(manifest,MiB,sources)))
 const build=fs.mkdtempSync(path.join(dir,'rebuild-'))
 try{
  const input=path.join(build,'input')
  fs.mkdirSync(input)
  const kind=stageAssets(project,root,input,sources)
  const source=path.join(input,'scene.json')
  fs.writeFileSync(source,JSON.stringify(project),{flag:'wx'})
  const html=path.join(build,'trusted.html')
  // env comes from the trusted tool configuration, never process.env or a
  // scene-local package. The builder uses only builtins and skill modules.
  const script=path.join(__dirname,kind+'.cjs')
  try{
   await run(process.execPath,[script,source,kind==='anime'?html.slice(0,-5):html],
    {cwd:build,env,windowsHide:true,maxBuffer:128*1024})
  }catch{throw Error('Local rebuild failed. Check the reviewed sources and required tools.')}
  const rebuilt=snapshot(html,128*MiB,new Map())
  for(const [name,info] of sources)same(info,identity(name))
  if(!page.equals(rebuilt))throw Error('HTML does not match the reviewed local build. Inspect unknown files with inspect.cjs.')
  return rebuilt
 }finally{
  directory(build)
  fs.rmSync(build,{recursive:true,force:true})
 }
}
module.exports={reviewedBuild}
