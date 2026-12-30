'use strict'
const fs=require('node:fs'),path=require('node:path')
module.exports=(manifest,filename)=>{
 if(!manifest.layers)return ''
 const {shader,textures={}}=manifest.layers
 const local=require('./paths.cjs')(filename),read=f=>fs.readFileSync(local(f))
 const code=read(shader).toString('utf8').replace(/^\uFEFF/,'')
 if(!/\bvec3\s+paint\s*\(/.test(code))throw Error('Expected a vec3 paint function in the layer shader')
 const assets={},reserved=['film','resolution','swBuffer','swEncoded','hour','altitude','daylight','amount','seconds','loopSeconds','result','paint','main','sampleFilm']
 if(Object.keys(textures).length>15)throw Error('Use up to 15 layer textures')
 for(const [k,f] of Object.entries(textures)){
   if(!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(k)||k.startsWith('gl_')||reserved.includes(k))throw Error('Invalid texture name '+k)
   const png=read(f)
   if(png.toString('hex',0,8)!=='89504e470d0a1a0a')throw Error('Expected a PNG for '+k)
   assets[k]='data:image/png;base64,'+png.toString('base64')
 }
 const script=fs.readFileSync(path.join(__dirname,'../assets/layers.js'),'utf8')
 return 'try{'+script.replace(/__SHADER__|__IMAGES__/g,k=>JSON.stringify(k==='__SHADER__'?code:assets).replace(/</g,'\\u003c'))+
 '}catch(e){window.swLayerError=String(e);console.error(e)}'
}
