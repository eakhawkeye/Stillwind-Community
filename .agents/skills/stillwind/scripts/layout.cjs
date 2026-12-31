'use strict'
// Read a Stillwind export or verified rectangles. Render the display preview from the finished loop.
const fs=require('node:fs'),path=require('node:path')
const {execFileSync,spawn}=require('node:child_process')
const usage='Usage: node layout.cjs read template.png|manual.json [layout.json]\n'+
 '       node layout.cjs preview layout.json finished.mp4 display-preview.mp4'
const limit=16384

function file(name,ext){
 const resolved=path.resolve(name)
 if(path.extname(resolved).toLowerCase()!==ext)throw Error(usage)
 return resolved
}

function local(name,ext){
 const source=file(name,ext)
 if(!fs.statSync(source).isFile())throw Error('Expected a regular local file')
 return source
}

function canvas(width,height){
 if(![width,height].every(n=>Number.isInteger(n)&&n>0&&n<=limit))
  throw Error('Canvas width and height must be integers from 1 to '+limit)
}

// WallpaperTemplate.Bounds rounds each shared edge to the nearest even integer on ties.
function edge(n){
 const floor=Math.floor(n)
 return n-floor===.5&&floor%2===0?floor:Math.round(n)
}

function normalize({width,height,displays}){
 canvas(width,height)
 if(!Array.isArray(displays)||!displays.length)throw Error('Expected at least one display')
 const boxes=[]
 for(const rect of displays){
  const {x,y,width:w,height:h}=rect||{}
  if(![x,y,w,h].every(Number.isFinite)||x<0||y<0||w<=0||h<=0)throw Error('Invalid display coordinates')
  const left=edge(x),top=edge(y),right=edge(x+w),bottom=edge(y+h)
  if(right<=left||bottom<=top||right>width||bottom>height)throw Error('Empty or out-of-bounds display')
  if(boxes.some(b=>left<b.x+b.width&&right>b.x&&top<b.y+b.height&&bottom>b.y))
   throw Error('Displays overlap')
  boxes.push({x:left,y:top,width:right-left,height:bottom-top})
 }
 return {width,height,displays:boxes}
}

function readJson(input){
 return normalize(JSON.parse(fs.readFileSync(local(input,'.json'),'utf8').replace(/^\uFEFF/,'')))
}

// Keep a one-byte map of the exporter's two exact outline colors, even on large canvases.
async function outlines(input,width,height){
 const pixels=new Uint8Array(width*height)
 const {ffmpeg,options}=require('./export-tools.cjs').mediaTools()
 const child=spawn(ffmpeg,['-nostdin','-v','error','-xerror','-protocol_whitelist','file',
  '-f','png_pipe','-i',input,'-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','pipe:1'],
  {...options,stdio:['ignore','pipe','inherit']})
 let count=0,rest=Buffer.alloc(0)
 await new Promise((resolve,reject)=>{
  child.once('error',reject)
  child.once('close',code=>code===0?resolve():reject(Error('PNG decode failed')))
  child.stdout.on('data',chunk=>{
   const data=rest.length?Buffer.concat([rest,chunk]):chunk
   let i=0
   for(;i+2<data.length;i+=3){
    const color=data.readUIntBE(i,3)
    pixels[count++]=color===0xb54c24?1:color===0x0d777b?2:0
   }
   rest=data.subarray(i)
  })
 })
 if(rest.length||count!==pixels.length)throw Error('Incomplete PNG frame')
 return pixels
}

async function readPng(input){
 const header=Buffer.alloc(24),fd=fs.openSync(input,'r')
 try {
  if(fs.readSync(fd,header)!==header.length||header.subarray(0,16).toString('hex')!=='89504e470d0a1a0a0000000d49484452')
   throw Error('Invalid PNG header')
 } finally {fs.closeSync(fd)}
 const width=header.readUInt32BE(16),height=header.readUInt32BE(20)
 canvas(width,height)
 const pixels=await outlines(input,width,height),displays=[]
 const at=(x,y)=>pixels[y*width+x]
 const invalid=()=>{throw Error('Unclear display borders. Use the original Stillwind PNG or verified manual JSON.')}
 let line
 // Removing an entire verified rectangle also removes its lettering and crosshair.
 // The next remaining outline starts at a top-left corner, even for touching displays.
 for(let i=0;i<pixels.length;i++){
  const color=pixels[i]
  if(!color)continue
  const x=i%width,y=Math.floor(i/width)
  if(!line)line=at(x+1,y+1)===color?3:1
  if(x+2*line>=width||y+2*line>=height||at(x+line,y+line))invalid()
  let right=x+line,bottom=y+line
  while(right<width&&!at(right,y+line))right++
  while(bottom<height&&!at(x+line,bottom))bottom++
  right+=line
  bottom+=line
  if(right>width||bottom>height)invalid()
  for(let k=0;k<line;k++){
   for(let u=x;u<right;u++)if(at(u,y+k)!==color||at(u,bottom-1-k)!==color)invalid()
   for(let v=y;v<bottom;v++)if(at(x+k,v)!==color||at(right-1-k,v)!==color)invalid()
  }
  if(line===3&&at(Math.floor((x+right)/2),Math.floor((y+bottom)/2))!==color)invalid()
  displays.push({x,y,width:right-x,height:bottom-y})
  for(let v=y;v<bottom;v++)pixels.fill(0,v*width+x,v*width+right)
 }
 // The exporter normalizes the origin and rounds the whole canvas up. A missing
 // outer monitor would otherwise look like a large, intentional empty margin.
 if(!displays.some(b=>b.x===0)||!displays.some(b=>b.y===0)||
  !displays.some(b=>b.x+b.width>=width-1)||!displays.some(b=>b.y+b.height>=height-1))invalid()
 return normalize({width,height,displays})
}

function preview(layout,input,output){
 const target=file(output,'.mp4')
 if(fs.lstatSync(target,{throwIfNoEntry:false}))throw Error('Output file already exists')
 const source=['-v','error','-protocol_whitelist','file','-f','mov','-i',local(input,'.mp4')]
 const fields='stream=codec_type,width,height,sample_aspect_ratio:stream_disposition=attached_pic:stream_side_data=rotation'
 const {ffmpeg,ffprobe,options}=require('./export-tools.cjs').mediaTools()
 const {streams}=JSON.parse(execFileSync(ffprobe,[...source,'-show_entries',fields,'-of','json'],options))
 const video=streams[0]
 if(streams.length!==1||video.codec_type!=='video'||video.disposition?.attached_pic)
  throw Error('Expected one video stream and no audio or other tracks')
 if(video.side_data_list?.some(s=>s.rotation)||!['1:1','N/A',undefined].includes(video.sample_aspect_ratio))
  throw Error('Use square pixels and bake rotation before making a preview')
 const {width,height,displays}=layout
 const w=width+width%2,h=height+height%2
 if(![width,w].includes(video.width)||![height,h].includes(video.height))
  throw Error('Video must match the canvas with at most one even-padding pixel on the right or bottom')
 // Work at full chroma resolution so an odd display edge never snaps to the chroma grid.
 const filters=['format=yuv444p','pad='+w+':'+h+':0:0:black']
 const rows=[...new Set([0,h,...displays.flatMap(b=>[b.y,b.y+b.height])])].sort((a,b)=>a-b)
 for(let i=1;i<rows.length;i++){
  const y=rows[i-1],bottom=rows[i]
  let x=0
  const mask=right=>{
   if(right>x)filters.push('drawbox='+[x,y,right-x,bottom-y,'black','fill'].join(':'))
  }
  for(const box of displays.filter(b=>b.y<=y&&b.y+b.height>=bottom).sort((a,b)=>a.x-b.x)){
   mask(box.x)
   x=box.x+box.width
  }
  mask(w)
 }
 execFileSync(ffmpeg,['-nostdin','-n','-xerror',...source,'-map','0:v:0','-an','-map_metadata','-1',
  '-map_chapters','-1','-vf',filters.join(','),'-fps_mode','passthrough','-c:v','libx264',
  '-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',target],
  {...options,stdio:['ignore','ignore','inherit']})
}

async function main([action,...args]){
 const [input,second,third]=args
 if(action==='read'&&(args.length===1||args.length===2)){
  const layout=path.extname(input).toLowerCase()==='.png'?await readPng(local(input,'.png')):readJson(input)
  const json=JSON.stringify(layout,null,2)+'\n'
  if(second!==undefined)fs.writeFileSync(file(second,'.json'),json,{flag:'wx'})
  process.stdout.write(json)
 }else if(action==='preview'&&args.length===3)preview(readJson(input),second,third)
 else throw Error(usage)
}
main(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1})
