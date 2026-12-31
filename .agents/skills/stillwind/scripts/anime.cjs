'use strict'
// node anime.cjs scene.json output-stem
const fs=require('node:fs'),path=require('node:path')
const {execFileSync}=require('node:child_process')
const [manifest,base]=process.argv.slice(2)
if(!manifest||!base)throw Error('Usage: node anime.cjs scene.json output-stem')
const m=JSON.parse(fs.readFileSync(manifest,'utf8').replace(/^\uFEFF/,''))
const {title,id,trimStart=0,trimEnd=0,theme='neutral',passthrough=false}=m
if(typeof title!=='string'||!title.trim()||typeof id!=='string'||!/^[a-z0-9-]+$/.test(id))throw Error('Supply title and lowercase URL-safe id')
if(!['coast','neutral'].includes(theme))throw Error('Use coast or neutral')
if(![trimStart,trimEnd].every(x=>Number.isInteger(x)&&x>=0))throw Error('Trims count whole frames')
if(typeof passthrough!=='boolean'||passthrough&&(trimStart||trimEnd))throw Error('Use passthrough: true only for a finished MP4 without trims')
if(m.daylight&&!m.layers)throw Error('Provide scene-specific daylight layers')
const local=require('./paths.cjs')(manifest)
const src=local(m.video),stem=path.resolve(base)
const html=stem+'.html',mp4=stem+'.mp4'
for(const name of [mp4,html,stem+'.assets'])if(fs.existsSync(name))throw Error('Use a fresh output stem: '+name)
const asset=name=>fs.readFileSync(path.join(__dirname,'../assets',name),'utf8')
// Restrict the input to self-contained video containers. Avoid following playlists.
const {ffmpeg,ffprobe,options}=require('./export-tools.cjs').mediaTools()
const args=['-v','error','-protocol_whitelist','file','-format_whitelist','mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,avi,mpeg,mpegts,ogg']
const entries='stream=codec_type,codec_name,width,height,nb_frames,avg_frame_rate,duration,pix_fmt,sample_aspect_ratio,color_transfer:stream_side_data=rotation:format=format_name:format_tags=major_brand'
const probe=f=>JSON.parse(execFileSync(ffprobe,[...args,'-show_entries',entries,'-of','json',f],options))
const run=(...cmd)=>execFileSync(ffmpeg,['-nostdin','-xerror',...args,...cmd],{...options,maxBuffer:64*1024*1024})
const source=probe(src),input=source.streams.find(s=>s.codec_type==='video')
if(!input)throw Error('No video stream')
if(input.side_data_list?.some(s=>s.rotation)||input.sample_aspect_ratio&&input.sample_aspect_ratio!=='1:1')
 throw Error('Bake rotation and square pixels into the source first')
if(['smpte2084','arib-std-b67'].includes(input.color_transfer))throw Error('Tone-map HDR to SDR before packing')
if((m.width===undefined)!==(m.height===undefined))throw Error('Specify both width and height or omit both')
const {width=input.width,height=input.height}=m
if(![width,height].every(x=>Number.isInteger(x)&&x>=2&&x<=16384))throw Error('Use integer dimensions from 2 to 16384')
const right=width%2,bottom=height%2,encodedWidth=width+right,encodedHeight=height+bottom
let count=Number(input.nb_frames)
if(!Number.isInteger(count))count=Number(execFileSync(ffprobe,[...args,'-count_frames','-select_streams','v:0','-show_entries','stream=nb_read_frames','-of','csv=p=0',src],options))
const total=count-trimStart-trimEnd
if(!Number.isSafeInteger(total)||total<2)throw Error('Check frame count and trims')
function verify({streams,format}){
 const out=streams[0]
 if(streams.length!==1||!format.format_name.split(',').includes('mp4')||format.tags?.major_brand?.trim()==='qt'||
  out.codec_type!=='video'||out.codec_name!=='h264'||out.pix_fmt!=='yuv420p'||out.width!==encodedWidth||out.height!==encodedHeight||
  out.sample_aspect_ratio&&out.sample_aspect_ratio!=='1:1'||Number(out.nb_frames)!==total)
  throw Error('Expected one silent '+encodedWidth+'x'+encodedHeight+' square-pixel H.264 yuv420p MP4 with '+total+' frames')
 return out
}
console.log('Source',input,'Visible canvas',width,height,'Right/bottom pad',right,bottom)
if(passthrough)verify(source)
else{
 const coverage=(input.width/input.height)/(width/height),loss=1-Math.min(coverage,1/coverage)
 console.log('Center crop %',(100*loss).toFixed(2))
 if(loss>.05&&m.acceptCrop!==true)throw Error('Check framing. Match the source aspect or explicitly accept the crop.')
}
const template=asset('anime.html').split('__MOVIE__')
if(template.length!==2)throw Error('Missing movie slot')
const audio=require('./audio.cjs')(m),layers=require('./layers.cjs')(m,manifest)
let mask=''
if(m.audioMask!==undefined){
 const png=fs.readFileSync(local(m.audioMask))
 if(png.length<24||png.toString('hex',0,8)!=='89504e470d0a1a0a'||png.readUInt32BE(16)!==width||png.readUInt32BE(20)!==height)
   throw Error('Expected an audioMask PNG matching the visible canvas')
 mask='mask-image:url(data:image/png;base64,'+png.toString('base64')+');mask-mode:luminance;mask-size:100% 100%;mask-repeat:no-repeat'
}
fs.mkdirSync(path.dirname(stem),{recursive:true})
if(passthrough)fs.copyFileSync(src,mp4,fs.constants.COPYFILE_EXCL)
else{
 // Crop at full chroma resolution. Extend only the right/bottom edges for 4:2:0.
 const vf=['trim=start_frame='+trimStart+':end_frame='+(count-trimEnd),'setpts=PTS-STARTPTS',
  'scale='+width+':'+height+':force_original_aspect_ratio=increase:flags=lanczos','format=yuv444p',
  'crop='+width+':'+height+':exact=1']
 if(right||bottom)vf.push('pad='+encodedWidth+':'+encodedHeight+':0:0','fillborders=right='+right+':bottom='+bottom+':mode=smear')
 vf.push('setsar=1','format=yuv420p')
 run('-n','-i',src,'-map','0:v:0','-vf',vf.join(','),'-fps_mode','passthrough','-an','-map_metadata','-1','-map_metadata:s:v:0','-1','-map_chapters','-1',
   '-c:v','libx264','-preset','medium','-crf','16','-g','96','-pix_fmt','yuv420p','-movflags','+faststart','-metadata','title='+title,mp4)
}
const out=verify(probe(mp4))
console.log('Export',out)
const poster=run('-i',mp4,'-frames:v','1','-q:v','2','-f','image2pipe','-c:v','mjpeg','-')
// Bound memory even for long takes. Preserve the scene's aspect for seam diagnostics.
const scale=Math.min(192/Math.max(width,height),Math.sqrt(48*1024*1024/(total*width*height)))
const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale)),size=w*h
const raw=run('-i',mp4,'-vf','scale='+w+':'+h+',format=gray','-fps_mode','passthrough','-f','rawvideo','-')
if(raw.length!==size*total)throw Error('Check decoded frame count')
function delta(i,j){
 let d=0
 for(let k=0;k<size;k++)d+=Math.abs(raw[i*size+k]-raw[j*size+k])
 return Number((d/size).toFixed(3))
}
const ds=Array.from({length:total-1},(_,i)=>delta(i,i+1))
console.log('Mean luma changes (0-255)',{tail:ds.slice(-4),wrap:delta(total-1,0),head:ds.slice(0,4),p95:ds.slice().sort((a,b)=>a-b)[Math.floor(ds.length*.95)]})
const tokens={LAYERS:layers,TIME:asset('time.js'),META:audio.meta,AUDIO:audio.script,
 METER:m.audio?'stillwindAudio()':'null',CONTROLS:JSON.stringify(audio.controls),MASK:mask,
 TITLE:title.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),ID:id,
 COASTAL:String(theme==='coast'),VW:width*100/height,WIDTH:width,HEIGHT:height,
 VIDEOX:encodedWidth*100/width,VIDEOY:encodedHeight*100/height,POSTER:poster.toString('base64')}
const parts=template.map(part=>part.replace(/__([A-Z]+)__/g,(_,key)=>{
 if(!Object.hasOwn(tokens,key))throw Error('Unknown template token '+key)
 return tokens[key]
}))
if(!poster.length||!parts[0].includes(tokens.POSTER))throw Error('Missing embedded poster')
// Multiples of three bytes keep the base64 stream continuous without a second movie-sized string.
const bytes=fs.statSync(mp4).size,encoded=Math.ceil(bytes/3)*4
const expected=Buffer.byteLength(parts[0])+encoded+Buffer.byteLength(parts[1])
if(expected>128*1024*1024)
 throw Error('HTML would be '+(expected/1048576).toFixed(2)+' MiB. Stillwind allows 128 MiB. Compress the movie or textures and rebuild with a fresh stem. Kept '+mp4)
const chunk=Buffer.alloc(3*1024*1024)
const output=fs.openSync(html,'wx')
try{
 fs.writeFileSync(output,parts[0])
 const input=fs.openSync(mp4,'r')
 try{
   for(let i=0;i<bytes;i+=chunk.length){
     const n=Math.min(chunk.length,bytes-i)
     if(fs.readSync(input,chunk,0,n,i)!==n)throw Error('Truncated video at byte '+i)
     fs.writeFileSync(output,chunk.toString('base64',0,n))
   }
 }finally{fs.closeSync(input)}
 fs.writeFileSync(output,parts[1])
}finally{fs.closeSync(output)}
if(fs.statSync(html).size!==expected)throw Error('Unexpected HTML length')
console.log(html,mp4)
