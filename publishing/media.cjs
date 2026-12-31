'use strict'
// Offline publication gate for reviewed Stillwind outputs. Preserve pixel/sample
// bytes and display information. Unknown metadata can include required credits,
// profiles or orientation, so hold it for review instead of guessing.
const {crc32}=require('node:zlib')
function check(ok){if(!ok)throw Error('Media needs publication review')}
function zeros(bytes){return bytes.every(b=>b===0)}
function approved(bytes,title,encoding){
 check(typeof title==='string'&&title.trim()&&!/[\x00-\x1f\x7f]/.test(title)&&
  bytes.toString(encoding)===title&&Buffer.from(title,encoding).equals(bytes))
}

const renderKeys=new Set(['File','Date','Time','Frame','Camera','Scene','RenderTime',
 'cycles.ViewLayer.samples','cycles.ViewLayer.total_time','cycles.ViewLayer.render_time',
 'cycles.ViewLayer.synchronization_time','Creation Time','Software'])
const pngSize={pHYs:9,sRGB:1,gAMA:4,cHRM:32,cICP:4,mDCV:24,cLLI:8}
function png(bytes,title){
 check(bytes.toString('hex',0,8)==='89504e470d0a1a0a')
 let i=8,count=0,data=false,ended=false
 const keep=[bytes.subarray(0,8)]
 while(i<bytes.length){
  const n=bytes.readUInt32BE(i),kind=bytes.toString('latin1',i+4,i+8),end=i+12+n
  check(++count<=65536&&end<=bytes.length&&crc32(bytes.subarray(i+4,end-4))===bytes.readUInt32BE(end-4))
  const body=bytes.subarray(i+8,end-4)
  let drop=false
  if(count===1)check(kind==='IHDR'&&n===13&&body.readUInt32BE(0)&&body.readUInt32BE(4))
  else if(kind==='IDAT')data=true
  else if(kind==='IEND'){
   check(n===0&&end===bytes.length)
   ended=true
  }else if(kind==='tEXt'||kind==='iTXt'||kind==='zTXt'){
   const split=body.indexOf(0)
   check(split>=1&&split<=79)
   const key=body.toString('latin1',0,split)
   // Drop known render fields whole, without inflating compressed metadata.
   if(key==='Title'&&kind==='tEXt')approved(body.subarray(split+1),title,'latin1')
   else{check(renderKeys.has(key));drop=true}
  }else if(kind==='tIME'){check(n===7);drop=true}
  else if(kind==='PLTE')check(n>=3&&n<=768&&n%3===0)
  else if(kind==='tRNS')check(n>=1&&n<=256)
  else if(kind==='bKGD')check([1,2,6].includes(n))
  else if(kind==='sBIT')check(n>=1&&n<=4)
  else check(Object.hasOwn(pngSize,kind)&&n===pngSize[kind])
  if(!drop)keep.push(bytes.subarray(i,end))
  i=end
 }
 check(data&&ended)
 return keep.length===count+1?bytes:Buffer.concat(keep)
}

function jpeg(bytes){
 check(bytes.readUInt16BE(0)===0xffd8)
 const keep=[]
 let i=2,start=0,frame=false,scans=0,markers=0
 // Inspect markers between scans as well as before the first one.
 while(i<bytes.length){
  const marker=i
  check(++markers<=16384&&bytes[i++]===0xff)
  while(bytes[i]===0xff)i++
  const code=bytes[i++]
  if(code===0xd9){
   check(scans&&i===bytes.length)
   return start?Buffer.concat([...keep,bytes.subarray(start)]):bytes
  }
  const size=bytes.readUInt16BE(i),end=i+size
  check(size>=2&&end<=bytes.length)
  const body=bytes.subarray(i+2,end)
  if(code===0xe0){
   // JFIF without a thumbnail. Other APP markers, including Exif, ICC and XMP,
   // require review so no profile, rotation or rights text is silently lost.
   check(body.length===14&&body.toString('latin1',0,5)==='JFIF\0'&&body.readUInt16BE(12)===0)
  }else if(code===0xee)check(body.length===12&&body.toString('latin1',0,5)==='Adobe')
  else if(code===0xfe){
   check(body.length<=32&&/^Lavc\d{1,3}\.\d{1,3}\.\d{1,3}\0?$/.test(body.toString('latin1')))
   keep.push(bytes.subarray(start,marker))
   start=end
  }else if([0xc0,0xc1,0xc2].includes(code)){
   check(!frame&&body.length===6+3*body[5]&&body[5]&&body.readUInt16BE(1)&&body.readUInt16BE(3))
   frame=true
  }else if(code===0xda){
   check(frame&&body[0]&&body.length===4+2*body[0])
   scans++
   i=end
   while(i<bytes.length){
    i=bytes.indexOf(0xff,i)
    check(i>=0)
    if(bytes[i+1]===0||bytes[i+1]>=0xd0&&bytes[i+1]<=0xd7)i+=2
    else break
   }
   continue
  }else check([0xc4,0xdb,0xdd].includes(code))
  i=end
 }
 check(false)
}

// Only the single-track, self-contained AVC MP4 layout used by Stillwind.
// Check container metadata, not coded picture data or in-band codec messages.
// Fixed-size edits keep all offsets, timing, display matrices and samples intact.
function mp4(bytes,title){
 let out=bytes
 function clear(start,end){
  if(zeros(bytes.subarray(start,end)))return
  if(out===bytes)out=Buffer.from(bytes)
  out.fill(0,start,end)
 }
 function children(i,end,required,optional=[]){
  const boxes=new Map()
  while(i<end){
   const n=bytes.readUInt32BE(i),name=bytes.toString('latin1',i+4,i+8)
   check(n>=8&&i+n<=end&&!boxes.has(name)&&(required.includes(name)||optional.includes(name)))
   const body=bytes.subarray(i+8,i+n)
   if(name==='free')check(zeros(body))
   boxes.set(name,{start:i+8,end:i+n,body})
   i+=n
  }
  for(const name of required)check(boxes.has(name))
  return Object.fromEntries(boxes)
 }
 const inside=(box,required,optional,skip=0)=>children(box.start+skip,box.end,required,optional)
 const file=children(0,bytes.length,['ftyp','mdat','moov'],['free'])
 const brands=file.ftyp.body
 check(brands.length>=8&&brands.length%4===0&&brands.length<=64&&file.mdat.body.length>0)
 for(let i=0;i<brands.length;i+=4)if(i!==4)
  check(['isom','iso2','iso4','iso5','iso6','avc1','mp41','mp42'].includes(brands.toString('latin1',i,i+4)))
 const movie=inside(file.moov,['mvhd','trak'],['udta'])
 const track=inside(movie.trak,['tkhd','mdia'],['edts'])
 const media=inside(track.mdia,['mdhd','hdlr','minf'])
 // Creation and modification times vary in width with the full-box version.
 for(const [box,size] of [[movie.mvhd,100],[track.tkhd,84],[media.mdhd,24]]){
  const version=box.body[0]
  check((version===0||version===1)&&box.body.length===size+12*version)
  clear(box.start+4,box.start+12+8*version)
 }
 if(track.edts){
  const edit=inside(track.edts,['elst']).elst.body
  check(edit[0]<=1&&edit.length===8+edit.readUInt32BE(4)*(edit[0]?20:12))
 }
 const handler=media.hdlr.body
 check(handler.length>=24&&handler.length<=37&&handler.toString('latin1',8,12)==='vide'&&
  /^(?:VideoHandler)?\0?$/.test(handler.toString('latin1',24)))
 const info=inside(media.minf,['vmhd','dinf','stbl'])
 check(info.vmhd.body.length===12)
 const refs=inside(info.dinf,['dref']).dref
 check(refs.body.readUInt32BE(4)===1&&inside(refs,['url '],[],8)['url '].body.toString('hex')==='00000001')
 const tables=inside(info.stbl,['stsd','stts','stsc','stsz','stco'],['stss','ctts'])
 for(const [name,width] of [['stco',4],['stss',4],['stts',8],['ctts',8],['stsc',12]])if(tables[name]){
  const table=tables[name].body
  check(table.length===8+width*table.readUInt32BE(4))
 }
 const sizes=tables.stsz.body
 check(sizes.readUInt32BE(8)>0&&sizes.length===12+(sizes.readUInt32BE(4)?0:4*sizes.readUInt32BE(8)))
 check(tables.stsd.body.readUInt32BE(4)===1)
 const video=inside(tables.stsd,['avc1'],[],8).avc1
 check(video.body.length>=78&&video.body.readUInt16BE(24)&&video.body.readUInt16BE(26))
 const label=video.body.subarray(42,74)
 check(label[0]<=31&&zeros(label.subarray(1+label[0]))&&
  /^(?:Lavc\d{1,3}\.\d{1,3}\.\d{1,3} libx264)?$/.test(label.toString('latin1',1,1+label[0])))
 clear(video.start+42,video.start+74)
 const codec=inside(video,['avcC'],['pasp','btrt','colr','clap'],78)
 check(codec.avcC.body.length>=7&&codec.avcC.body[0]===1)
 for(const [name,n] of [['pasp',8],['btrt',12],['clap',32]])if(codec[name])check(codec[name].body.length===n)
 if(codec.colr){
  const body=codec.colr.body,kind=body.toString('latin1',0,4)
  check(kind==='nclx'&&body.length===11||kind==='nclc'&&body.length===10)
 }
 if(movie.udta){
  const meta=inside(movie.udta,['meta']).meta
  check(meta.body.readUInt32BE(0)===0)
  const {hdlr,ilst}=inside(meta,['hdlr','ilst'],[],4)
  check(hdlr.body.length===25&&hdlr.body.toString('latin1',8,16)==='mdirappl'&&
   zeros(hdlr.body.subarray(0,8))&&zeros(hdlr.body.subarray(16)))
  const tags=inside(ilst,[],['©nam','©too','free'])
  for(const name of ['©nam','©too'])if(tags[name]){
   const item=tags[name],body=inside(item,['data']).data.body
   check(body.readUInt32BE(0)===1&&body.readUInt32BE(4)===0)
   if(name==='©nam')approved(body.subarray(8),title,'utf8')
   else{
    check(!tags.free&&body.length<=40&&/^Lavf\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(body.toString('latin1',8)))
    clear(item.start-4,item.end)
    out.write('free',item.start-4,'latin1')
   }
  }
 }
 return out
}

function cleanMedia(bytes,type,{title}={}){
 try{
  check(Buffer.isBuffer(bytes))
  if(type==='image/png')return png(bytes,title)
  if(type==='image/jpeg')return jpeg(bytes)
  if(type==='video/mp4')return mp4(bytes,title)
 }catch{
  // Never expose raw parser exceptions, filenames or metadata.
 }
 throw Error('Media needs publication review')
}
module.exports={cleanMedia}
