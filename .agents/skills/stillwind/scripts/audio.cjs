'use strict'
// Shared declarations, local listener and H controls for both packers.
const fs=require('node:fs'),path=require('node:path')
module.exports=function audio({audio,audioMask}){
 if(audio===undefined){
  if(audioMask!==undefined)throw Error('An audio mask requires an audio mode')
  return {meta:'',script:'',controls:{}}
 }
 if(!['level','bands'].includes(audio))throw Error('Use audio "level" or "bands", or omit audio')
 const bands=audio==='bands'
 return {
  meta:'<meta name="stillwind-audio" content="level-v1">'+
   (bands?'\n<meta name="stillwind-spectrum" content="bands-v1">':''),
  script:fs.readFileSync(path.join(__dirname,'../assets/audio.js'),'utf8'),
  controls:bands?{swBass:'Bass',swMids:'Mids',swTreble:'Treble'}:{swLevel:'Audio pulse'}
 }
}
