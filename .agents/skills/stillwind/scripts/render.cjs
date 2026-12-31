'use strict'
// Export runs JavaScript. Only a fresh, exact rebuild of reviewed input may run.
const path=require('node:path'),{parseArgs}=require('node:util')
const {spawn}=require('node:child_process')
const {tools,environment}=require('./export-tools.cjs')
const usage='Usage: node render.cjs scene.html output.mp4 --reviewed source.json [--fps 24] [--minute 480 | --tour]'
function main(){
 const {positionals,values}=parseArgs({allowPositionals:true,options:{
  reviewed:{type:'string'},fps:{type:'string',default:'24'},minute:{type:'string'},tour:{type:'boolean'}
 }})
 if(!values.reviewed)throw Error('Export executes code. Supply --reviewed source.json for a trusted build. Use inspect.cjs for unknown HTML.')
 if(positionals.length!==2||!(/\.html$/i.test(positionals[0])&&/\.mp4$/i.test(positionals[1]))||
   !/^[1-9]\d{0,6}(\/[1-9]\d{0,6})?$/.test(values.fps))throw Error(usage)
 const [file,out,manifest]=[...positionals,values.reviewed].map(p=>path.resolve(p))
 const minute=values.minute===undefined?undefined:Number(values.minute)
 if(minute!==undefined&&(values.tour||!/^\d{1,4}$/.test(values.minute)||minute>1439))throw Error(usage)
 const [a,b=1]=values.fps.split('/').map(Number)
 if(a/b<1||a/b>240)throw Error(usage)
 const c=tools()
 const request={file,out,manifest,fps:values.fps,minute,tour:values.tour}
 const env=environment(c,c.toolDir)
 delete env.APPDATA;delete env.USERPROFILE;delete env.LOCALAPPDATA
 // Keep the supervisor outside Node's own terminate-on-exit job. Closing
 // this pipe must let it reap the worker and remove its disposable files.
 const supervisor=spawn(c.job,[process.execPath,c.workspace,c.browser,out,c.ffmpeg],{
  env,cwd:c.toolDir,windowsHide:true,detached:true,stdio:['pipe','inherit','inherit']
 })
 let cancelled=false
 function cancel(){cancelled=true;supervisor.stdin.end()}
 process.on('SIGINT',cancel);process.on('SIGTERM',cancel)
 supervisor.on('error',e=>{console.error(e.message);process.exitCode=1})
 supervisor.stdin.on('error',()=>{process.exitCode=1})
 supervisor.on('close',code=>{
  if(code!==0||cancelled)process.exitCode=1
  else console.log('Verified export complete')
 })
 supervisor.stdin.write(JSON.stringify(request)+'\n')
}
try{main()}catch(error){console.error(error.message);process.exitCode=1}
