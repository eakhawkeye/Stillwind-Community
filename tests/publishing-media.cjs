'use strict'
// node tests/publishing-media.cjs [--tools]
// --tools adds real JPEG and MP4 round trips on a verified creator toolchain.
const assert=require('node:assert/strict')
const {deflateSync,inflateSync,crc32}=require('node:zlib')
const {cleanMedia}=require('../publishing/media.cjs')
const {review}=require('../publishing/review.cjs')
const canary='PrivateMetadataFixture83'
function blocked(bytes,type,options){
 const before=Buffer.from(bytes)
 assert.throws(()=>cleanMedia(bytes,type,options),{message:'Media needs publication review'})
 assert.deepEqual(bytes,before)
}
function clean(bytes,type,options){
 const before=Buffer.from(bytes),after=cleanMedia(bytes,type,options)
 assert.deepEqual(bytes,before)
 assert.ok(!after.includes(canary))
 assert.deepEqual(cleanMedia(after,type,options),after)
 return after
}
function chunk(name,body){
 const b=Buffer.alloc(body.length+12)
 b.writeUInt32BE(body.length)
 b.write(name,4)
 body.copy(b,8)
 b.writeUInt32BE(crc32(b.subarray(4,-4)),b.length-4)
 return b
}
const signature=Buffer.from('89504e470d0a1a0a','hex')
const expected=Buffer.from([0,200,30,80,70,50,30,0,10,20,30,40,50,60])
const header=chunk('IHDR',Buffer.from('00000002000000020802000000','hex'))
const profile=[chunk('sRGB',Buffer.from([0])),chunk('sBIT',Buffer.from([8,8,8])),chunk('pHYs',Buffer.from('00000ec400000ec401','hex'))]
const data=chunk('IDAT',deflateSync(expected)),end=chunk('IEND',Buffer.alloc(0))
const text=(key,value)=>chunk('tEXt',Buffer.from(key+'\0'+value,'latin1'))
const png=(...fields)=>Buffer.concat([signature,header,...profile,...fields,data,end])
const fields=['File','Camera','Date','Frame','Time','Scene','RenderTime','cycles.ViewLayer.samples',
 'cycles.ViewLayer.render_time','cycles.ViewLayer.total_time','cycles.ViewLayer.synchronization_time'].map(k=>text(k,canary))
fields.push(chunk('iTXt',Buffer.from('File\0\0\0\0\0'+canary)),chunk('tIME',Buffer.alloc(7)),
 chunk('zTXt',Buffer.concat([Buffer.from('File\0\0'),deflateSync(canary)])))
const cleanPng=clean(png(...fields),'image/png')
assert.deepEqual(cleanPng,png())
assert.equal(cleanPng.readUInt32BE(16),2)
assert.equal(cleanPng.readUInt32BE(20),2)
const offset=cleanPng.indexOf('IDAT')
assert.deepEqual(inflateSync(cleanPng.subarray(offset+4,offset+4+cleanPng.readUInt32BE(offset-4))),expected)
const title='Approved title'
assert.deepEqual(clean(png(text('Title',title),...fields),'image/png',{title}),png(text('Title',title)))
for(const name of ['Copyright','Author','Description','XML:com.adobe.xmp','Title'])
 blocked(png(text(name,canary)),'image/png',{title})
for(const name of ['eXIf','iCCP','abcd'])blocked(png(chunk(name,Buffer.from(canary))),'image/png')
const bad=png()
bad[bad.length-2]^=1
for(const invalid of [bad,png().subarray(0,-1),Buffer.concat([png(),Buffer.from(canary)])])
 blocked(invalid,'image/png')
blocked(png(),'image/jpeg')
blocked(png(),'image/webp')

function jpegField(marker,bytes){
 const h=Buffer.from([255,marker,0,0])
 h.writeUInt16BE(bytes.length+2,2)
 return Buffer.concat([h,bytes])
}
// Synthetic marker layout. Include a stuffed byte and a late comment.
const soi=Buffer.from('ffd8','hex'),eoi=Buffer.from('ffd9','hex')
const scan=Buffer.from('ffc0000b080001000101011100ffda0008010100003f0022ff0033','hex')
const encoder=jpegField(0xfe,Buffer.from('Lavc62.29.101\0'))
const jpeg=(...fields)=>Buffer.concat([soi,encoder,scan,...fields,eoi])
assert.deepEqual(clean(jpeg(encoder),'image/jpeg'),Buffer.concat([soi,scan,eoi]))
for(const [marker,value] of [[0xe1,'Exif\0\0'],[0xe2,'ICC_PROFILE\0'],[0xfe,''],[0xed,'Photoshop']])
 blocked(jpeg(jpegField(marker,Buffer.from(value+canary))),'image/jpeg')
blocked(Buffer.concat([jpeg(),Buffer.from(canary)]),'image/jpeg')
blocked(jpeg().subarray(0,-1),'image/jpeg')
console.log('PASS render fields, PNG pixels and color, titles, rights holds, JPEG markers and truncated media')

function finalFiles(){
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
 const {spawnSync,execFileSync}=require('node:child_process')
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'stillwind-publish-'))
 const file=n=>path.join(dir,n)
 const cli=path.resolve(__dirname,'../publishing/review.cjs')
 const encoded=b=>b.toString('base64')
 const raw=png(...fields)
 function run(status,...args){
  const result=spawnSync(process.execPath,[cli,...args],{cwd:dir,encoding:'utf8',windowsHide:true,timeout:15000})
  assert.ifError(result.error)
  assert.equal(result.status,status,result.stderr)
  for(const secret of [canary,dir])assert.ok(!(result.stdout+result.stderr).includes(secret))
  if(status){assert.match(result.stderr,/HOLD/);assert.equal(result.stdout,'');return}
  return JSON.parse(result.stdout)
 }
 try{
  fs.writeFileSync(file(canary+'.png'),raw)
  run(1,'check',canary+'.png')
  run(0,'prepare',canary+'.png','flat.png')
  run(0,'check','flat.png')
  const scene={title:'Fixture',id:'fixture',width:2,height:2,shader:'flat.glsl',
   textures:{plate:canary+'.png',mask:canary+'.png'},controls:{gain:'Gain'}}
  fs.writeFileSync(file('flat.glsl'),'vec3 paint(vec2 p){return texture(plate,p/size).rgb;}')
  fs.writeFileSync(file('project.json'),JSON.stringify(scene))
  execFileSync(process.execPath,[path.resolve(__dirname,'../.agents/skills/stillwind/scripts/pack.cjs'),
   file('project.json'),file('scene.html')],{cwd:dir,windowsHide:true})
  const original=fs.readFileSync(file('scene.html'),'utf8')
  run(1,'check','scene.html')
  const entry=run(0,'prepare','scene.html','clean.html')
  assert.equal(entry.assets.length,2)
  assert.ok(entry.assets.every(a=>a.changed))
  assert.equal(run(0,'check','clean.html').sha256,entry.sha256)
  assert.equal(fs.readFileSync(file('clean.html'),'utf8'),original.replaceAll(encoded(raw),encoded(cleanPng)))
  run(1,'prepare','scene.html','clean.html')
  run(1,'prepare','scene.html','scene.html')
  assert.equal(fs.readFileSync(file('scene.html'),'utf8'),original)
  fs.mkdirSync(file('scene.assets'))
  run(1,'prepare','scene.html','another.html')
  assert.ok(!fs.existsSync(file('another.html')))
  const poster='poster="data:image/jpeg;base64,'+encoded(jpeg())+'"'
  const mask='mask-image:url(data:image/png;base64,'+encoded(raw)+')'
  const page='<!doctype html><html><style>'+mask+'</style><video '+poster+'></video></html>'
  const converted=review(Buffer.from(page),'text/html')
  assert.equal(converted.record.assets.length,2)
  assert.ok(converted.output.includes(encoded(cleanPng)))
  for(const dirty of [page.replace(encoded(jpeg()),encoded(jpeg(jpegField(0xfe,Buffer.from(canary))))),
   page.replace(encoded(raw),encoded(png(text('Copyright',canary)))),page.replace('image/png','image/webp'),
   page.replace(encoded(raw),'####'),page.replace('<html>','<html><meta name="author" content="private">'),
   page.replace('poster=', 'src="other.png" poster=')])
   assert.throws(()=>review(Buffer.from(dirty),'text/html'))
  console.log('PASS final Classic HTML, mask, poster, flattened file, clean-only check, no overwrite or companion, sanitized records')
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
finalFiles()

function realMedia(){
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
 const {execFileSync}=require('node:child_process')
 const scripts=path.resolve(__dirname,'../.agents/skills/stillwind/scripts')
 const {ffmpeg,ffprobe,options}=require(path.join(scripts,'export-tools.cjs')).mediaTools()
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'stillwind-metadata-'))
 const file=name=>path.join(dir,name)
 const make=(...args)=>execFileSync(ffmpeg,['-nostdin','-v','error','-f','lavfi','-i','testsrc2=s=96x54:r=8:d=1',...args],options)
 const pixels=name=>execFileSync(ffmpeg,['-nostdin','-v','error','-i',file(name),'-pix_fmt','rgb24','-f','rawvideo','-'],options)
 const probe=name=>JSON.parse(execFileSync(ffprobe,['-v','error','-show_streams','-show_format','-of','json',file(name)],options))
 try{
  const jpeg=make('-frames:v','1','-c:v','mjpeg','-f','image2pipe','-')
  fs.writeFileSync(file('before.jpg'),jpeg)
  fs.writeFileSync(file('after.jpg'),clean(jpeg,'image/jpeg'))
  assert.deepEqual(pixels('before.jpg'),pixels('after.jpg'))
  blocked(Buffer.concat([soi,jpegField(0xe1,Buffer.from('Exif\0\0'+canary)),jpeg.subarray(2)]),'image/jpeg')
  const args=['-an','-c:v','libx264','-pix_fmt','yuv420p','-colorspace','bt709']
  make(...args,'-movflags','+faststart','-metadata','title='+title,'-metadata','creation_time=2020-05-06T01:02:03Z',file('before.mp4'))
  const movie=fs.readFileSync(file('before.mp4'))
  blocked(movie,'video/mp4')
  blocked(movie,'video/mp4',{title:'Different title'})
  const after=clean(movie,'video/mp4',{title})
  assert.equal(after.length,movie.length)
  fs.writeFileSync(file('after.mp4'),after)
  const cleanInfo=probe('after.mp4')
  assert.equal(cleanInfo.streams.length,1)
  const [stream]=cleanInfo.streams
  assert.deepEqual([stream.codec_type,stream.width,stream.height,stream.color_space,stream.nb_frames,Number(stream.duration)],
   ['video',96,54,'bt709','8',1])
  assert.equal(cleanInfo.format.tags.title,title)
  assert.equal(cleanInfo.format.tags.creation_time,undefined)
  assert.equal(stream.tags.creation_time,undefined)
  assert.equal(cleanInfo.format.tags.encoder,undefined)
  assert.equal(stream.tags.encoder,undefined)
  assert.deepEqual(pixels('before.mp4'),pixels('after.mp4'))
  make(...args,file('flat.mp4'))
  clean(fs.readFileSync(file('flat.mp4')),'video/mp4')
  make(...args,'-metadata','comment='+canary,file('private.mp4'))
  const privateMovie=fs.readFileSync(file('private.mp4'))
  assert.ok(privateMovie.includes(canary))
  blocked(privateMovie,'video/mp4')
  fs.writeFileSync(file('scene.json'),JSON.stringify({title,id:'publish',video:'private.mp4',passthrough:true}))
  execFileSync(process.execPath,[path.join(scripts,'anime.cjs'),file('scene.json'),file('copy')],{windowsHide:true})
  const copy=fs.readFileSync(file('copy.mp4'))
  assert.deepEqual(copy,privateMovie)
  assert.ok(fs.readFileSync(file('copy.html'),'utf8').includes(copy.toString('base64')))
  blocked(copy,'video/mp4')
  assert.throws(()=>review(fs.readFileSync(file('copy.html')),'text/html'),/Media needs publication review/)
  fs.writeFileSync(file('good.json'),JSON.stringify({title,id:'approved',video:'before.mp4',passthrough:true}))
  execFileSync(process.execPath,[path.join(scripts,'anime.cjs'),file('good.json'),file('good')],{windowsHide:true})
  const page=fs.readFileSync(file('good.html'))
  assert.throws(()=>review(page,'text/html'))
  const ready=review(page,'text/html',{title})
  assert.deepEqual(ready.record.assets.map(a=>a.type),['image/jpeg','video/mp4'])
  assert.ok(ready.output.includes(after.toString('base64')))
  assert.ok(review(ready.output,'text/html',{title}).output.equals(ready.output))
  make(...args,'-metadata','copyright='+canary,file('rights.mp4'))
  blocked(fs.readFileSync(file('rights.mp4')),'video/mp4')
  blocked(Buffer.concat([after,Buffer.from(canary)]),'video/mp4',{title})
  blocked(after.subarray(0,-1),'video/mp4',{title})
  console.log('PASS decoded JPEG and MP4 pixels, silent duration, color, approved title, time removal and passthrough holds')
 }finally{
  // Only the directory created above by this test.
  fs.rmSync(dir,{recursive:true,force:true})
 }
}
if(process.argv[2]==='--tools')realMedia()
