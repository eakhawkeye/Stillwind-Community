'use strict'
// Check an HTML snapshot without rendering, inspect a PNG header or decode an MP4 loop.
const fs=require('node:fs'),path=require('node:path')
const {execFileSync,spawn,spawnSync}=require('node:child_process')
const {parseArgs}=require('node:util')
const usage='Usage: node inspect.cjs scene.html [--stillwind ABSOLUTE_EXE_PATH]\n'+
 '       node inspect.cjs file.png|file.mp4 [--size WIDTHxHEIGHT] [--frames COUNT] [--silent]'
const policy='sw-html-1'
const states=['review','blocked','incomplete']

function incomplete(reason){
 return {policy,status:'incomplete',findings:[{rule:'TOOL-01',severity:'incomplete',source:'',line:0,column:0,reason,
  repair:'Use a trusted Stillwind build with offline HTML inspection. Keep this file inactive until review.'}]}
}

function inspectionResult(result){
 if(result.error||result.signal||!Number.isInteger(result.status)||!states[result.status])
  return incomplete('The HTML check failed or timed out.')
 try{
  const report=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(result.stdout))
  const {status,findings}=report
  if(report.policy===policy&&status===states[result.status]&&Array.isArray(findings)&&
   (status!=='review'||typeof report.digest==='string'&&/^[A-F0-9]{64}$/.test(report.digest))&&
   findings.every(f=>['blocked','incomplete','warning','info'].includes(f.severity)&&
    [f.rule,f.source,f.reason,f.repair].every(v=>typeof v==='string')&&f.rule&&f.reason&&
    [f.line,f.column].every(n=>Number.isInteger(n)&&n>=0))){
   const blocked=findings.some(f=>f.severity==='blocked')
   const partial=findings.some(f=>f.severity==='incomplete')
   if(status===(blocked?'blocked':partial?'incomplete':'review'))return report
  }
 }catch{}
 return incomplete('Stillwind returned a missing or incompatible inspection report.')
}

function html(file,override){
 // Keep the scene directory out of executable and working-directory resolution.
 const local=p=>/^[a-z]:[\\/]/i.test(p)
 if(process.platform!=='win32'||!local(file))return incomplete('Use a local Windows drive for inspection.')
 const exe=override??(process.env.LOCALAPPDATA&&path.join(process.env.LOCALAPPDATA,'Programs','Stillwind','Stillwind.exe'))
 try{
  if(exe&&local(exe)&&path.basename(exe).toLowerCase()==='stillwind.exe'&&
   path.normalize(exe).toLowerCase()===fs.realpathSync.native(exe).toLowerCase()&&fs.lstatSync(exe).isFile()&&
   path.relative(path.dirname(exe),path.dirname(file))&&fs.lstatSync(exe).nlink===1){
   return inspectionResult(spawnSync(exe,['--inspect-html',file],{
    cwd:path.dirname(exe),shell:false,windowsHide:true,stdio:['ignore','pipe','pipe'],timeout:25000,maxBuffer:2*1024*1024
   }))
  }
 }catch{}
 return incomplete('The local Stillwind inspection executable is unavailable.')
}

function png(file){
 const bytes=Buffer.alloc(33),fd=fs.openSync(file,'r')
 try {
  if(fs.readSync(fd,bytes)!==bytes.length||bytes.subarray(0,16).toString('hex')!=='89504e470d0a1a0a0000000d49484452')
   throw Error('Invalid PNG header')
 } finally {fs.closeSync(fd)}
 const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20)
 if(!width||!height)throw Error('Invalid PNG dimensions')
 return {format:'png',width,height}
}

function delta(a,b){
 let sum=0
 for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-b[i])
 return Number((sum/a.length).toFixed(3))
}

async function movie(file){
 const {ffmpeg,ffprobe,options}=require('./export-tools.cjs').mediaTools()
 const input=['-v','error','-protocol_whitelist','file','-f','mov','-i',file]
 const fields='stream=index,codec_type,codec_name,width,height,avg_frame_rate,duration:stream_disposition=attached_pic'
 const {streams}=JSON.parse(execFileSync(ffprobe,[...input,'-show_entries',fields,'-of','json'],options))
 const video=streams.find(s=>s.codec_type==='video'&&!s.disposition?.attached_pic)
 if(!video)throw Error('No video stream')
 const audioStreams=streams.filter(s=>s.codec_type==='audio').length
 // Keep the first and most recent thumbnails only. Preserve even repeated frames.
 const scale=192/Math.max(video.width,video.height)
 const w=Math.max(1,Math.round(video.width*scale)),h=Math.max(1,Math.round(video.height*scale)),size=w*h,changes=[]
 const child=spawn(ffmpeg,['-nostdin','-xerror',...input,'-map','0:'+video.index,
  '-vf','scale='+w+':'+h+',format=gray','-fps_mode','passthrough','-f','rawvideo','pipe:1'],
  {...options,stdio:['ignore','pipe','inherit']})
 let frames=0,first,last,rest=Buffer.alloc(0)
 await new Promise((resolve,reject)=>{
  child.once('error',reject)
  child.once('close',code=>code===0?resolve():reject(Error('FFmpeg decode failed')))
  child.stdout.on('data',chunk=>{
   const data=rest.length?Buffer.concat([rest,chunk]):chunk
   let offset=0
   for(;offset+size<=data.length;offset+=size){
    const frame=data.subarray(offset,offset+size)
    if(last)changes.push(delta(last,frame))
    else first=frame
    last=frame
    frames++
   }
   rest=data.subarray(offset)
  })
 })
 if(rest.length||frames<2)throw Error('Expected at least two complete video frames')
 const lumaChange={tail:changes.slice(-4),wrap:delta(last,first),head:changes.slice(0,4),
  p95:changes.sort((a,b)=>a-b)[Math.floor(changes.length*.95)]}
 return {format:'mp4',codec:video.codec_name,width:video.width,height:video.height,
  avgFrameRate:video.avg_frame_rate,frames,durationSeconds:Number(video.duration),audioStreams,lumaChange}
}

async function main(){
 const {positionals,values}=parseArgs({allowPositionals:true,options:{
  size:{type:'string'},frames:{type:'string'},silent:{type:'boolean'},stillwind:{type:'string'}
 }})
 if(positionals.length!==1)throw Error(usage)
 const file=path.resolve(positionals[0]),ext=path.extname(file).toLowerCase()
 if(ext==='.html'||ext==='.htm'){
  const report=values.size!==undefined||values.frames!==undefined||values.silent?
   incomplete('Size, frame and audio track checks apply only to media files.'):html(file,values.stillwind)
  console.log(JSON.stringify(report))
  process.exitCode=states.indexOf(report.status)
  return
 }
 if(values.stillwind!==undefined)throw Error(usage)
 if(!['.png','.mp4'].includes(ext)||!fs.statSync(file).isFile())throw Error(usage)
 if(values.size!==undefined&&!/^[1-9]\d*x[1-9]\d*$/.test(values.size))throw Error(usage)
 if(values.frames!==undefined&&!/^[1-9]\d*$/.test(values.frames))throw Error(usage)
 if(ext==='.png'&&(values.frames||values.silent))throw Error('--frames and --silent require MP4')
 const report=ext==='.png'?png(file):await movie(file)
 const failures=[]
 if(values.size&&values.size!==report.width+'x'+report.height)failures.push('Expected '+values.size)
 if(values.frames&&Number(values.frames)!==report.frames)failures.push('Expected '+values.frames+' frames')
 if(values.silent&&report.audioStreams)failures.push('Expected no audio streams')
 console.log(JSON.stringify({...report,failures},null,2))
 if(failures.length)process.exitCode=1
}
if(require.main===module)main().catch(error=>{
 if(process.argv.slice(2).some(a=>/\.html?$/i.test(a)))console.log(JSON.stringify(incomplete(usage.split('\n')[0])))
 else console.error(error.message)
 process.exitCode=2
})
else module.exports=inspectionResult
