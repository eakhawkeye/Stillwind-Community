'use strict'
// node tests/inspect-html.cjs [ABSOLUTE_PATH_TO_STILLWIND_EXE [additional-scene...]]
// No HTML is rendered. Without an executable, exercise only the wrapper and protocol.
// Additional files should be reviewable. Prefix a negative case with blocked: or incomplete:.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {spawnSync}=require('node:child_process')
const inspect=path.resolve(__dirname,'../.agents/skills/stillwind/scripts/inspect.cjs')
const inspectionResult=require(inspect)
const [exe,...additional]=process.argv.slice(2)
const states=['review','blocked','incomplete']

function checkProtocol(){
 const review={policy:'sw-html-1',status:'review',digest:'A'.repeat(64),findings:[]}
 const finding={rule:'TEST-01',severity:'blocked',source:'test.html',line:1,column:1,reason:'Test',repair:'Test'}
 const blocked={...review,status:'blocked',findings:[finding]}
 const partial={...review,status:'incomplete',digest:null,findings:[{...finding,severity:'incomplete'}]}
 const read=(report,status=0)=>inspectionResult({status,stdout:Buffer.from(JSON.stringify(report))})
 for(const [i,item] of [review,blocked,partial].entries())assert.deepEqual(read(item,i),item)
 for(const report of [null,{},blocked,{...review,policy:'unknown'},{...review,digest:null},
  {...review,findings:[finding]},{...review,findings:[null]},{...review,findings:[{...finding,severity:'unknown'}]}])
  assert.equal(read(report).status,'incomplete')
 for(const result of [{status:null,signal:'SIGTERM'},{status:0,stdout:Buffer.from('{')},
  {status:0,error:Error('timeout'),stdout:Buffer.from(JSON.stringify(review))}])
  assert.equal(inspectionResult(result).status,'incomplete')
}

function run(command,args,env=process.env){
 const child=spawnSync(command,args,{stdio:['ignore','pipe','pipe'],windowsHide:true,env,
  timeout:30000,maxBuffer:2*1024*1024})
 assert.ifError(child.error)
 assert.equal(child.signal,null)
 const report=JSON.parse(child.stdout.toString('utf8').replace(/^\uFEFF/,''))
 assert.equal(report.policy,'sw-html-1')
 assert.ok(states.includes(report.status))
 assert.equal(child.status,states.indexOf(report.status))
 return report
}

function compare(file,expected){
 const direct=run(exe,['--inspect-html',file])
 const wrapped=run(process.execPath,[inspect,file,'--stillwind',exe])
 assert.deepEqual(wrapped,direct,path.basename(file))
 assert.equal(wrapped.status,expected,path.basename(file)+' '+JSON.stringify(wrapped.findings))
 console.log(path.basename(file),wrapped.status)
}

function main(){
 checkProtocol()
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'stillwind-inspection-'))
 const files=[],assets=path.join(dir,'Local.assets')
 const write=(name,text)=>{
  const file=path.join(dir,name)
  fs.writeFileSync(file,text,{flag:'wx'})
  files.push(file)
  return file
 }
 try{
  const test=write('Météo #1.htm','<!doctype html><meta charset="utf-8"><p>Offline</p>')
  const absent=path.join(dir,'Stillwind.exe')
  for(const args of [[test],[test,'--stillwind',absent],[test,'--stillwind','Stillwind.exe'],
   [test,'--stillwind'],[test,'--frames','2']]){
   const report=run(process.execPath,[inspect,...args],{...process.env,LOCALAPPDATA:dir})
   assert.equal(report.status,'incomplete')
   assert.equal(report.findings[0].rule,'TOOL-01')
  }
  console.log('Inspection protocol and unavailable checker passed')
  if(!exe)return
  assert.ok(/^[a-z]:[\\/]/i.test(exe)&&path.basename(exe).toLowerCase()==='stillwind.exe',
   'Supply the absolute path to a trusted Stillwind.exe')
  compare(test,'review')
  fs.mkdirSync(assets)
  write('Local.assets/light.mjs','export const light = 0.5')
  write('Local.assets/base.css','body { color: black }')
  compare(write('Local.html','<!doctype html><meta charset="utf-8"><title>Local</title>'+
   '<style>@import "Local.assets/base.css";</style><canvas></canvas>'+
   '<script type="module">import {light} from "./Local.assets/light.mjs";'+
   '/* No remote requests. */ document.title=String(light)</script>'),'review')
  compare(write('Remote.html','<!doctype html><img src="https://example.invalid/sky.png">'),'blocked')
  compare(write('Bad encoding.html',Buffer.from([0xc3,0x28])),'blocked')
  compare(write('Syntax.html','<!doctype html><script>const light = ;</script>'),'incomplete')
  for(const scene of additional){
   const state=states.find(s=>scene.startsWith(s+':'))
   compare(path.resolve(state?scene.slice(state.length+1):scene),state??'review')
  }
  console.log('Direct and creator HTML reports match')
 }finally{
  for(const file of files)fs.unlinkSync(file)
  if(fs.existsSync(assets))fs.rmdirSync(assets)
  fs.rmdirSync(dir)
 }
}
main()
