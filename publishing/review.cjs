'use strict'
// Offline asset checks for reviewed Stillwind builder output. No HTML evaluation,
// browser, network, external tools or in-place changes. Keep diagnostic text fixed.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {cleanMedia}=require('./media.cjs')
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex')
const formats={'.html':'text/html','.htm':'text/html','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.mp4':'video/mp4'}
const limit=128*1024*1024
const meta=new Set(['<meta charset="utf-8">','<meta name="viewport" content="width=device-width,initial-scale=1">',
 '<meta name="stillwind-audio" content="level-v1">','<meta name="stillwind-spectrum" content="bands-v1">'])
function check(ok){if(!ok)throw Error('Publication review required')}
function invalid(){throw Error('Unsupported or ambiguous builder output')}
function cleanHtml(bytes,processAsset){
 const html=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)
 check(!html.includes('\0')&&/^<!doctype html>/i.test(html)&&/<\/html>\s*$/i.test(html))
 // Match only the exact encodings the Classic and Anime builders emit. The
 // film is a raw base64 script payload, separate from its JPEG poster.
 const film='<script type="text/plain" id="film">'
 const tokens=/data:|<script\b|<meta\b/ig,parts=[]
 let cursor=0,assets=0,movie=false,poster=false,match
 while((match=tokens.exec(html))){
  const start=match.index
  let i=tokens.lastIndex,type,stop
  if(match[0].toLowerCase()==='<meta'){
   const end=html.indexOf('>',i)
   if(end===-1||end-i>180)invalid()
   if(!meta.has(html.slice(start,end+1)))invalid()
   continue
  }
  if(match[0].toLowerCase()==='<script'){
   if(html.startsWith('<script>',start))continue
   if(movie||!html.startsWith(film,start))invalid()
   type='video/mp4';stop='</script>';movie=true;i=start+film.length
  }else{
   const header=/^data:(image\/png|image\/jpeg|video\/mp4);base64,/.exec(html.slice(start,start+40))
   if(!header)invalid()
   type=header[1];i=start+header[0].length
   const ch=html[start-1]
   if(ch==='('&&html.slice(start-4,start)==='url(')stop=')'
   else if(ch==='"'||ch==="'")stop=ch
   else invalid()
   if(html.slice(start-8,start)==='poster="')poster=true
  }
  const end=html.indexOf(stop,i)
  check(end>i&&(end-i)%4===0&&++assets<=512)
  const encoded=html.slice(i,end),original=Buffer.from(encoded,'base64')
  check(original.toString('base64')===encoded)
  const clean=processAsset(original,type)
  parts.push(html.slice(cursor,i),clean.toString('base64'))
  cursor=end;tokens.lastIndex=end+stop.length
 }
 check(assets>0&&(!movie||poster))
 // Reject detached companions and unhandled literal payloads. A static page
 // inspection and direct source review are still required for executable code.
 const remainder=parts.filter((_,i)=>i%2===0).join(' ')+html.slice(cursor)
 check(!/base64|iVBORw0KGgo|\/9j\/|[A-Za-z0-9+/]{256}|(?:src|href|srcset)\s*=\s*["']|\.assets[\\/]|\\(?:x3a|u003a)/i.test(
  remainder.replace(/data:(?:image\/png|image\/jpeg|video\/mp4);base64,/g,'')))
 return Buffer.from(parts.join('')+html.slice(cursor),'utf8')
}
function review(bytes,type,approval={}){
 const assets=[]
 function processAsset(original,format){
  const clean=cleanMedia(original,format,approval)
  // Reparse every result, even if the original did not need cleaning.
  check(cleanMedia(clean,format,approval).equals(clean))
  assets.push({type:format,changed:!original.equals(clean),sha256:sha(clean)})
  return clean
 }
 const output=type==='text/html'?cleanHtml(bytes,processAsset):processAsset(bytes,type)
 return {output,record:{schema:1,type,originalSha256:sha(bytes),sha256:sha(output),bytes:output.length,
  assets,rights:'pending',approval:'required'}}
}
function fileType(file){
 if(process.platform==='win32')check(/^[A-Za-z]:\\/.test(file)&&!file.slice(2).includes(':'))
 const ext=path.extname(file).toLowerCase()
 check(Object.hasOwn(formats,ext))
 return formats[ext]
}
function ordinary(file){
 check(!path.relative(file,fs.realpathSync.native(file)))
 const stat=fs.lstatSync(file)
 check(stat.isFile()&&stat.nlink===1&&stat.size>0&&stat.size<=limit)
 const fd=fs.openSync(file,'r')
 try{
  const now=fs.fstatSync(fd)
  check(now.dev===stat.dev&&now.ino===stat.ino&&now.size===stat.size&&now.nlink===1)
  const bytes=Buffer.alloc(stat.size+1)
  let n=0
  while(n<bytes.length){
   const read=fs.readSync(fd,bytes,n,bytes.length-n)
   if(!read)break
   n+=read
  }
  check(n===stat.size)
  return bytes.subarray(0,n)
 }finally{fs.closeSync(fd)}
}
function noCompanion(file){
 const ext=path.extname(file)
 const folder=file.slice(0,-ext.length)+'.assets'
 check(!fs.lstatSync(folder,{throwIfNoEntry:false}))
}
function main(argv){
 const [mode,source,...args]=argv
 check((mode==='check'||mode==='prepare')&&source)
 const input=path.resolve(source),type=fileType(input),target=mode==='prepare'?path.resolve(args.shift()):null
 if(target)check(fileType(target)===type)
 check(!args.length||args.length===2&&args[0]==='--title'&&args[1].trim()&&args[1].length<=180)
 if(type==='text/html')noCompanion(input)
 const approval={title:args[1]},bytes=ordinary(input),{output,record}=review(bytes,type,approval)
 if(target){
  const parent=path.dirname(target)
  check(fs.lstatSync(parent).isDirectory()&&!path.relative(parent,fs.realpathSync.native(parent)))
  if(type==='text/html')noCompanion(target)
  fs.writeFileSync(target,output,{flag:'wx',mode:0o600})
  check(ordinary(target).equals(output))
 }else check(bytes.equals(output))
 console.log(JSON.stringify(record))
}
if(require.main===module)try{main(process.argv.slice(2))}
catch{
 console.error('HOLD. Check the input, metadata, size and destination. Do not share partial files. See the publishing guide.')
 process.exitCode=1
}
module.exports={review}
