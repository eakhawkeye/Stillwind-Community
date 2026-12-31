'use strict'
// Only the reviewed skill tree and explicit local configuration are trusted.
// Never search the project, cwd, NODE_PATH or PATH for browser dependencies.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {execFileSync}=require('node:child_process')
const toolDir=path.join(__dirname,'export-tools')
const config=path.join(toolDir,'local.json'),job=path.join(toolDir,'ExportJob.exe')
const core=path.join(toolDir,'node_modules','playwright-core')
const chromiumPath=path.join(core,'index.js')
const digest=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
function fingerprint(){
 const h=crypto.createHash('sha256')
 function visit(dir){
  for(const name of fs.readdirSync(dir).sort()){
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
 return file
}
function inside(root,file){
 const rel=path.relative(root,file)
 return !path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep)
}
function validate({workspace,browser,ffmpeg,ffprobe}){
 if(process.platform!=='win32'||process.arch!=='x64'||Number(process.versions.node.split('.')[0])<22)
  throw Error('Sandboxed export requires Windows x64 and Node 22 or newer')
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
  if(inside(workspace,exe)||inside(path.dirname(exe),workspace))throw Error('Tools and workspace must be separate')
 }
 if(!/^chrome\.exe$/i.test(path.basename(browser))||path.basename(ffmpeg).toLowerCase()!=='ffmpeg.exe'||
    path.basename(ffprobe).toLowerCase()!=='ffprobe.exe'||path.dirname(ffmpeg)!==path.dirname(ffprobe))
  throw Error('Select installed Chrome and one reviewed FFmpeg bin directory')
 if(fingerprint()!=='d88b499581040c96162f56a054456c074baff09ee93429543670bfb126d379aa')throw Error('Playwright Core differs from the reviewed 1.66.1 installation')
}
function pins(c){
 return [process.execPath,c.browser,c.ffmpeg,c.ffprobe,job,path.join(toolDir,'ExportJob.cs')].map(file=>digest(local(file)))
}
function tools(){
 const c=JSON.parse(fs.readFileSync(local(config),'utf8'))
 validate(c)
 if(JSON.stringify(c.pins)!==JSON.stringify(pins(c)))throw Error('Tool changed. Review the new version and configure again')
 return {...c,chromiumPath,toolDir,job}
}
function environment(c,dir){
 return {SystemRoot:process.env.SystemRoot,WINDIR:process.env.SystemRoot,PATH:path.dirname(c.ffmpeg),
  TEMP:dir,TMP:dir,TMPDIR:dir,USERPROFILE:dir,LOCALAPPDATA:dir,APPDATA:dir}
}
if(require.main===module){
 const [action,workspace,browser,ffmpeg,ffprobe,...rest]=process.argv.slice(2)
 if(action!=='configure'||rest.length||!ffprobe||path.relative(process.cwd(),toolDir))
  throw Error('From export-tools run node ../export-tools.cjs configure WORKSPACE CHROME_EXE FFMPEG_EXE FFPROBE_EXE')
 if(fs.existsSync(config))throw Error('A local configuration already exists. Review and retire it before reconfiguring.')
 const c={workspace,browser,ffmpeg,ffprobe}
 validate(c)
 const compiler=path.join(process.env.SystemRoot,'Microsoft.NET','Framework64','v4.0.30319','csc.exe')
 execFileSync(compiler,['/nologo','/platform:x64','/target:exe','/out:'+job,path.join(toolDir,'ExportJob.cs')],
  {cwd:toolDir,windowsHide:true,stdio:'inherit'})
 fs.writeFileSync(config,JSON.stringify({...c,pins:pins(c)}),{flag:'wx'})
 console.log('Configured private workspace and pinned export tools. Keep local.json private.')
}
module.exports={tools,environment,fingerprint}
