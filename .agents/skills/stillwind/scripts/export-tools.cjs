'use strict'
// Only the reviewed skill tree and explicit local configuration are trusted.
// Never search the project, cwd, NODE_PATH or PATH for browser or media dependencies.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {execFileSync}=require('node:child_process')
const toolDir=path.join(__dirname,'export-tools')
const config=path.join(toolDir,'local.json'),job=path.join(toolDir,'ExportJob.exe')
const core=path.join(toolDir,'node_modules','playwright-core')
const chromiumPath=path.join(core,'index.js')
const buffer=Buffer.allocUnsafe(1024*1024)
function digest(file){
 const hash=crypto.createHash('sha256'),fd=fs.openSync(file,'r')
 try{
  for(let n;(n=fs.readSync(fd,buffer))>0;)hash.update(buffer.subarray(0,n))
  return hash.digest('hex')
 }finally{fs.closeSync(fd)}
}
function fingerprint(){
 const h=crypto.createHash('sha256')
 function visit(dir){
  const names=fs.readdirSync(dir).sort()
  if(!names.length)throw Error('Unexpected empty directory in Playwright Core')
  for(const name of names){
   const file=path.join(dir,name),s=fs.lstatSync(file)
   if(s.isDirectory())visit(file)
   else if(s.isFile()&&s.nlink===1)h.update(path.relative(core,file).split(path.sep).join('/')+'\0'+digest(file)+'\n')
   else throw Error('Unexpected link in Playwright Core')
  }
 }
 visit(core)
 return h.digest('hex')
}
function local(file,folder=false){
 if(typeof file!=='string'||!/^[a-z]:\\/i.test(file)||file!==path.normalize(file)||/[:<>"|?*\x00-\x1f]/.test(file.slice(2))||
  file.slice(3).split('\\').some(p=>!p||/[. ]$/.test(p)||/^downloads$/i.test(p))||
  path.relative(file,fs.realpathSync.native(file))||!(folder?fs.lstatSync(file).isDirectory():fs.lstatSync(file).isFile()))
  throw Error('Expected a canonical local tool path outside Downloads')
 if(!folder&&fs.lstatSync(file).nlink!==1)throw Error('Expected an unlinked tool file')
 return file
}
function inside(root,file){
 const rel=path.relative(root,file)
 return !path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep)
}
function inventory(configured){
 const modules=local(path.dirname(core),true)
 local(core,true)
 const expected=['.gitignore','ExportJob.cs','package.json','package-lock.json']
 if(configured)expected.push('local.json','ExportJob.exe')
 const names=fs.readdirSync(toolDir)
 if(names.includes('scratch')){
  if(fs.readdirSync(local(path.join(toolDir,'scratch'),true)).length)throw Error('Empty scratch before use')
  names.splice(names.indexOf('scratch'),1)
 }
 if(names.sort().join('\n')!==[...expected,'node_modules'].sort().join('\n')||
    fs.readdirSync(modules).sort().join('\n')!=='.package-lock.json\nplaywright-core')
  throw Error('Unexpected or missing export tools. Check the reviewed installation')
 for(const name of expected)local(path.join(toolDir,name))
 // Both reviewed npm metadata files describe the same locked files and archive.
 if(!['fee80b47b8833475395e70e6ddb306b31933ca06c18c8d91e94bbf6fe856f273',
      '0a1c8e30528856f6e60e78e0a5b84d0b2e1d955f5d30c734cb2fc156080bb021']
    .includes(digest(local(path.join(modules,'.package-lock.json')))))
  throw Error('Unexpected Playwright installation metadata')
 if(fingerprint()!=='d88b499581040c96162f56a054456c074baff09ee93429543670bfb126d379aa')throw Error('Playwright Core differs from the reviewed 1.66.1 installation')
}
function validate({workspace,browser,ffmpeg,ffprobe},configured){
 const [major,minor]=process.versions.node.split('.').map(Number)
 if(process.platform!=='win32'||process.arch!=='x64'||!process.release.lts||major!==24||minor<16)
  throw Error('Configured tools require Windows x64 and reviewed Node 24 LTS (24.16.0 or later in that line)')
 if(process.env.STILLWIND_BROWSER||process.env.NODE_OPTIONS||process.env.NODE_PATH||process.env.PLAYWRIGHT_BROWSERS_PATH)
  throw Error('Remove browser and Node overrides before exporting')
 local(workspace,true)
 const skill=local(path.dirname(__dirname),true)
 for(const dir of [toolDir,core,skill]){
  local(dir,true)
  if(inside(workspace,dir)||inside(dir,workspace))throw Error('Keep the private workspace separate from the skill')
 }
 for(const exe of [browser,ffmpeg,ffprobe,process.execPath]){
  local(exe)
  if(inside(skill,exe)||inside(workspace,exe)||inside(path.dirname(exe),workspace))throw Error('Keep tools outside the skill and workspace')
 }
 if(!/^chrome\.exe$/i.test(path.basename(browser))||path.basename(ffmpeg).toLowerCase()!=='ffmpeg.exe'||
    path.basename(ffprobe).toLowerCase()!=='ffprobe.exe'||path.dirname(ffmpeg)!==path.dirname(ffprobe))
  throw Error('Select installed Chrome and one reviewed FFmpeg bin directory')
 inventory(configured)
}
function pins(c){
 return [process.execPath,c.browser,c.ffmpeg,c.ffprobe,job,path.join(toolDir,'ExportJob.cs')].map(file=>digest(local(file)))
}
function tools(){
 if(!fs.existsSync(config))throw Error('Missing private tool configuration. See references/toolchain.md')
 const c=JSON.parse(fs.readFileSync(local(config),'utf8'))
 if(Object.keys(c).sort().join(',')!=='browser,ffmpeg,ffprobe,pins,workspace')throw Error('Unexpected local tool settings')
 validate(c,true)
 if(JSON.stringify(c.pins)!==JSON.stringify(pins(c)))throw Error('Tool changed. Review the new version and configure again')
 return {...c,chromiumPath,toolDir,job}
}
function environment(c,dir){
 return {SystemRoot:process.env.SystemRoot,WINDIR:process.env.SystemRoot,PATH:path.dirname(c.ffmpeg),
  TEMP:dir,TMP:dir,TMPDIR:dir,USERPROFILE:dir,LOCALAPPDATA:dir,APPDATA:dir}
}
function mediaTools(){
 const c=tools()
 return {ffmpeg:c.ffmpeg,ffprobe:c.ffprobe,options:{env:environment(c,c.toolDir),cwd:c.toolDir,windowsHide:true}}
}
function main(){
 const [action,workspace,browser,ffmpeg,ffprobe,...rest]=process.argv.slice(2)
 if(action==='verify'&&process.argv.length===3){
  tools()
  console.log('Verified local tool pins and Playwright installation.')
  return
 }
 if(action!=='configure'||rest.length||!ffprobe||path.relative(process.cwd(),toolDir))
  throw Error('From export-tools run node ../export-tools.cjs configure WORKSPACE CHROME_EXE FFMPEG_EXE FFPROBE_EXE')
 if(fs.existsSync(config))throw Error('A local configuration already exists. Review and retire it before reconfiguring.')
 const c={workspace,browser,ffmpeg,ffprobe}
 validate(c,false)
 const compiler=path.join(process.env.SystemRoot,'Microsoft.NET','Framework64','v4.0.30319','csc.exe')
 execFileSync(compiler,['/nologo','/platform:x64','/target:exe','/out:'+job,path.join(toolDir,'ExportJob.cs')],
  {cwd:toolDir,windowsHide:true,stdio:'inherit'})
 fs.writeFileSync(config,JSON.stringify({...c,pins:pins(c)}),{flag:'wx'})
 console.log('Configured private workspace and pinned export tools. Keep local.json private.')
}
if(require.main===module)main()
module.exports={tools,mediaTools,environment,fingerprint}
