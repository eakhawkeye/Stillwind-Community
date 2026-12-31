'use strict'
// Static checks only. Never open a wallpaper, execute its code or grant consent.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {spawnSync}=require('node:child_process')
const {policy,cases}=require('./cases.json')
const scripts=path.resolve(__dirname,'../../.agents/skills/stillwind/scripts')
const [exe,option,...rest]=process.argv.slice(2)
if(process.platform!=='win32'||!exe||!/^[a-z]:[\\/]/i.test(exe)||path.basename(exe).toLowerCase()!=='stillwind.exe'||
   path.relative(exe,fs.realpathSync.native(exe))||!fs.lstatSync(exe).isFile()||rest.length||option&&option!=='--full')
 throw Error('Supply an absolute path to the trusted Stillwind.exe and optionally --full')
if(process.env.NODE_OPTIONS||process.env.NODE_PATH)throw Error('Remove Node overrides before running compatibility tests')

function run(command,args,options={}){
 const result=spawnSync(command,args,{cwd:scripts,windowsHide:true,stdio:['ignore','pipe','pipe'],
  timeout:30000,maxBuffer:2*1024*1024,...options})
 assert.ifError(result.error)
 assert.equal(result.signal,null)
 return result
}
function build(command,args,options){
 const result=run(command,args,options)
 assert.equal(result.status,0,result.stderr.toString())
}
function check(file,test){
 const direct=run(exe,['--inspect-html',file],{cwd:path.dirname(exe)})
 const creator=run(process.execPath,[path.join(scripts,'inspect.cjs'),file,'--stillwind',exe])
 const expected=['review','blocked','incomplete'].indexOf(test.status)
 assert.notEqual(expected,-1)
 const parse=child=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(child.stdout))
 const report=parse(direct)
 assert.equal(report.policy,policy,test.name)
 assert.equal(report.status,test.status,test.name+' '+JSON.stringify(report.findings))
 assert.equal(direct.status,expected,test.name)
 assert.equal(creator.status,expected,test.name)
 assert.deepEqual(parse(creator),report,test.name+' creator report differs')
 const rules=report.findings.map(f=>f.severity+':'+f.rule)
 assert.deepEqual([...new Set(rules)].sort(),[...new Set(test.rules)].sort(),test.name+' rules')
 // Distinguish one declaration from simultaneous level and band support.
 const declarations=list=>list.filter(r=>r.endsWith(':DATA-01')).sort()
 assert.deepEqual(declarations(rules),declarations(test.rules),test.name+' declarations')
 return report
}

function generated(dir,kind,file,tools){
 const local=name=>path.join(dir,name)
 const manifest=local('project.json')
 const project={title:'Swatch',id:'swatch'}
 if(kind==='classic'){
  const png='iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAC0lEQVR4nGNgQAYAAA4AAamRc7EAAAAASUVORK5CYII='
  fs.writeFileSync(local('plate.png'),Buffer.from(png,'base64'))
  fs.writeFileSync(local('paint.glsl'),'vec3 paint(vec2 p){return texture(plate,p/size).rgb*gain + texture(mask,p/size).rgb*swLevel;}')
  fs.writeFileSync(manifest,JSON.stringify({...project,textures:{plate:'plate.png',mask:'plate.png'},
   controls:{gain:'Gain'},shader:'paint.glsl',audio:'level',daylight:true,renderScale:150}))
  build(process.execPath,[path.join(scripts,'pack.cjs'),manifest,file])
  return
 }
 const {environment}=require(path.join(scripts,'export-tools.cjs'))
 const options={cwd:tools.toolDir,env:environment(tools,dir)}
 build(tools.ffmpeg,['-nostdin','-n','-v','error','-f','lavfi','-i','color=white:s=96x54:r=8:d=1',
  '-an','-c:v','libx264','-pix_fmt','yuv420p',local('tile.mp4')],options)
 if(kind==='hybrid'){
  fs.writeFileSync(local('light.glsl'),'vec3 paint(vec2 uv,vec3 src){return src*(.2+.5*daylight);}')
  Object.assign(project,{layers:{shader:'light.glsl'},daylight:true,audio:'bands'})
 }
 fs.writeFileSync(manifest,JSON.stringify({...project,video:'tile.mp4',passthrough:true}))
 build(process.execPath,[path.join(scripts,'anime.cjs'),manifest,file.slice(0,-5)],options)
}

function materialize(test,dir,file,assets,tools){
 if(['classic','anime','hybrid'].includes(test.generate)){
  generated(dir,test.generate,file,tools)
  return
 }
 const html=test.html??'<!doctype html><title>Swatch</title>'
 const n=test.amount
 fs.writeFileSync(file,test.generate==='utf8'?Buffer.from([0xc3,0x28]):html)
 if(test.generate==='text'){
  assert.ok(n<=2097153)
  fs.writeFileSync(file,html.padEnd(n,' '))
 }
 if(test.assets||['entries','depth','bytes'].includes(test.generate))fs.mkdirSync(assets)
 for(const [name,data] of Object.entries(test.assets??{})){
  assert.ok(name.split('/').every(p=>/^[a-z0-9_-]+(?:\.[a-z]+)?$/.test(p)))
  const dest=path.join(assets,name)
  fs.mkdirSync(path.dirname(dest),{recursive:true})
  fs.writeFileSync(dest,data,{flag:'wx'})
 }
 if(test.generate==='depth'){
  assert.ok(n<=13)
  fs.mkdirSync(path.join(assets,'a/'.repeat(n)),{recursive:true})
 }
 if(test.generate==='entries'){
  assert.ok(n<=513)
  for(let i=0;i<n;i++)fs.writeFileSync(path.join(assets,i+'.txt'),'')
 }
 if(test.generate==='bytes'){
  assert.ok(n<=134217729)
  // Empty ISO media boxes provide a type signature and padding only. No decoder runs.
  const bytes=n-Buffer.byteLength(html),header=Buffer.alloc(28)
  header.writeUInt32BE(20,0);header.write('ftypisom',4);header.write('isom',16)
  header.writeUInt32BE(bytes-20,20);header.write('free',24)
  const asset=path.join(assets,'padding.mp4')
  fs.writeFileSync(asset,header)
  fs.truncateSync(asset,bytes)
 }
}

function exercise(test,tools){
 const root=tools&&['hybrid','anime'].includes(test.generate)?tools.workspace:os.tmpdir()
 const dir=fs.mkdtempSync(path.join(root,'sw-spec-'))
 const file=path.join(dir,'Scene.html'),assets=path.join(dir,'Scene.assets')
 try{
  materialize(test,dir,file,assets,tools)
  const report=check(file,test)
  if(test.generate==='inventory'){
   for(const name of Object.keys(test.assets)){
    const entry=report.inventory.find(e=>e.Path==='Scene.assets/'+name)
    const ignored=/\.(txt|html)$/.test(name)
    assert.equal(entry.Kind,ignored?'ignored':'asset',name)
    assert.equal(entry.Bytes,ignored?0:Buffer.byteLength(test.assets[name]))
   }
   fs.appendFileSync(path.join(assets,'notes.txt'),' changed')
   assert.equal(check(file,test).digest,report.digest)
   fs.appendFileSync(path.join(assets,'lib','color.mjs'),'\n')
   assert.notEqual(check(file,test).digest,report.digest)
  }
  if(test.generate==='bytes'&&test.status==='review')
   assert.equal(report.inventory.reduce((sum,e)=>sum+e.Bytes,0),test.amount)
  if(test.generate==='entries'&&test.status==='review')
   assert.equal(report.inventory.filter(e=>e.Kind==='ignored').length,test.amount)
  console.log('PASS',test.name,test.status,...test.rules)
 }finally{
  fs.rmSync(dir,{recursive:true,force:true})
 }
}
const full=option==='--full'
const tools=full?require(path.join(scripts,'export-tools.cjs')).tools():null
const selected=cases.filter(test=>!test.full||full)
assert.equal(policy,'sw-html-1')
assert.equal(new Set(cases.map(test=>test.name)).size,cases.length)
for(const test of selected)exercise(test,tools)
console.log('PASS',policy,selected.length,'desktop and creator cases',full?'(full)':'(core, use --full for all cases)')
