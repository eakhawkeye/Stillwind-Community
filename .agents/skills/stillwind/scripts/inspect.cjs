'use strict'
// Inspect a local PNG header or decode an MP4 loop. Dimensions alone cannot establish provenance.
const fs=require('node:fs'),path=require('node:path')
const {execFileSync,spawn}=require('node:child_process')
const {parseArgs}=require('node:util')
const usage='Usage: node inspect.cjs file.png|file.mp4 [--size WIDTHxHEIGHT] [--frames COUNT] [--silent]'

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
 const input=['-v','error','-protocol_whitelist','file','-f','mov','-i',file]
 const fields='stream=index,codec_type,codec_name,width,height,avg_frame_rate,duration:stream_disposition=attached_pic'
 const {streams}=JSON.parse(execFileSync('ffprobe',[...input,'-show_entries',fields,'-of','json'],{windowsHide:true}))
 const video=streams.find(s=>s.codec_type==='video'&&!s.disposition?.attached_pic)
 if(!video)throw Error('No video stream')
 const audioStreams=streams.filter(s=>s.codec_type==='audio').length
 // Keep the first and most recent thumbnails only. Preserve even repeated frames.
 const scale=192/Math.max(video.width,video.height)
 const w=Math.max(1,Math.round(video.width*scale)),h=Math.max(1,Math.round(video.height*scale)),size=w*h,changes=[]
 const child=spawn('ffmpeg',['-nostdin','-xerror',...input,'-map','0:'+video.index,
  '-vf','scale='+w+':'+h+',format=gray','-fps_mode','passthrough','-f','rawvideo','pipe:1'],
  {stdio:['ignore','pipe','inherit'],windowsHide:true})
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
  size:{type:'string'},frames:{type:'string'},silent:{type:'boolean'}
 }})
 if(positionals.length!==1)throw Error(usage)
 const file=path.resolve(positionals[0]),ext=path.extname(file).toLowerCase()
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
main().catch(error=>{console.error(error.message);process.exitCode=2})
