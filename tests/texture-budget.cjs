'use strict'
// Header-only fixtures. No large image is allocated, decoded or rendered.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {spawnSync}=require('node:child_process')
const pack=require.resolve('../.agents/skills/stillwind/scripts/pack.cjs')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sw-pixels-'))
const file=name=>path.join(dir,name)
function check(width,height,count,ok,message){
 const png=Buffer.alloc(33)
 png.write('89504e470d0a1a0a0000000d49484452',0,'hex')
 png.writeUInt32BE(width,16);png.writeUInt32BE(height,20)
 fs.writeFileSync(file('layer.png'),png)
 const textures=Object.fromEntries(Array.from({length:count},(_,i)=>['layer'+i,'layer.png']))
 fs.writeFileSync(file('scene.json'),JSON.stringify({title:'Pixel budget',id:'pixels',width,height,textures,
  controls:{wind:'Wind'},shader:'scene.glsl'}))
 const out=file('scene.html')
 const result=spawnSync(process.execPath,[pack,file('scene.json'),out],{encoding:'utf8',windowsHide:true})
 if(result.error)throw result.error
 assert.equal(result.status,ok?0:1,result.stderr)
 assert.match(result.stderr,message)
 assert.equal(fs.existsSync(out),ok)
 if(ok)fs.unlinkSync(out)
}
try{
 fs.writeFileSync(file('scene.glsl'),'vec3 paint(vec2 p){return vec3(0.);}')
 check(4000,4000,4,true,/^$/)
 check(3840,2160,11,true,/348 MiB/)
 check(10000,10000,2,true,/lower-resolution/)
 check(10000,10001,2,false,/100 million/)
 check(4000,4000,16,true,/lower-resolution/)
 check(4000,4001,16,false,/256 million/)
 console.log('PASS 4K texture estimate and exact per-image and aggregate pixel limits')
}finally{
 for(const name of fs.readdirSync(dir))fs.unlinkSync(file(name))
 fs.rmdirSync(dir)
}
