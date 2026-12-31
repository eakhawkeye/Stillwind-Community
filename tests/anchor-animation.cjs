'use strict'
// node tests/anchor-animation.cjs. Synthetic media events, no files or browser.
const assert=require('node:assert/strict')
const {setImmediate:tick}=require('node:timers/promises')
const createAnchorPlayer=require('../.agents/skills/stillwind/assets/anchor.js')

function scene(extended=false){
 const playing=new Set()
 function clip(id,every){
  const video=Object.assign(new EventTarget(),{
   paused:true,ended:false,readyState:4,duration:15,seeking:false,
   play(){
    this.paused=this.ended=false
    playing.add(id)
    assert.equal(playing.size,1,'Only one clip may run')
    return Promise.resolve()
   },
   pause(){this.paused=true;playing.delete(id)},
   finish(){
    this.currentTime=this.duration
    this.ended=true
    this.pause()
    this.dispatchEvent(new Event('ended'))
   }
  })
  let time=0
  Object.defineProperty(video,'currentTime',{
   get(){return time},
   set(value){time=value;this.ended=value>=this.duration}
  })
  return {id,video,every}
 }
 const entries=[clip('idle'),clip('hair',4),clip('wisp',7)]
 if(extended)entries.push(clip('wave',2))
 return entries
}

async function finish(player,id){
 player.video.finish()
 await tick()
 assert.equal(player.id,id)
 assert.equal(player.video.currentTime,0)
 assert.equal(player.video.paused,false)
}

async function cadence(){
 const player=createAnchorPlayer(scene())
 await player.start()
 // The two deadlines collide at 28. One more idle precedes the overdue wisp.
 for(let n=1;n<=29;n++){
  const next=n%4===0?'hair':n%7===0||n===29?'wisp':'idle'
  await finish(player,next)
  if(next!=='idle')await finish(player,'idle')
  assert.equal(player.completed,n)
 }
}

async function controls(){
 const player=createAnchorPlayer(scene(true))
 await player.start()
 player.setEvery('hair',0)
 player.setEvery('wisp',3)
 await player.setPaused(true)
 assert.ok(player.paused&&player.video.paused)
 await player.setPaused(false)
 player.request('hair') // Off disables automatic plays only. Audition at the join.
 assert.equal(player.id,'idle')
 await finish(player,'hair')
 await finish(player,'idle')
 await finish(player,'wave')
 await finish(player,'idle')
 await finish(player,'wisp')
 await player.reset()
 assert.equal(player.completed,0)
 assert.equal(player.id,'idle')
 await player.setPaused(false)
 for(const id of ['idle','wave','idle','wisp','idle','wave'])await finish(player,id)
}

async function delayedFrame(){
 const entries=scene()
 const [home,action]=entries.map(entry=>entry.video)
 action.readyState=0
 const player=createAnchorPlayer(entries)
 await player.start()
 player.setEvery('hair',1)
 home.finish()
 await tick()
 assert.equal(player.video,home)
 assert.ok(home.paused&&action.paused)
 player.setEvery('hair',2)
 const pause=player.setPaused(true)
 action.readyState=2
 action.dispatchEvent(new Event('loadeddata'))
 await pause
 assert.equal(player.video,action)
 assert.ok(action.paused)
 assert.equal(player.completed,1)
 await player.setPaused(false)
 await finish(player,'idle')
 await finish(player,'idle')
 await finish(player,'hair')
}

async function cancelAndRecover(){
 const entries=scene(),player=createAnchorPlayer(entries)
 const [home,action]=entries.map(entry=>entry.video)
 action.readyState=0
 await player.start()
 player.request('hair')
 home.finish()
 await player.reset()
 action.readyState=2
 action.dispatchEvent(new Event('loadeddata'))
 await tick()
 assert.equal(player.id,'idle')
 assert.equal(player.completed,0)
 assert.ok(action.paused&&!home.paused)

 action.error=Error('Missing clip')
 player.request('hair')
 const log=console.error
 try{
  console.error=(message,error)=>assert.equal(error,action.error)
  home.finish()
  await tick()
 }finally{console.error=log}
 assert.equal(player.error,action.error)
 assert.ok(player.paused)
 await assert.rejects(player.setPaused(false),/Missing clip/)
 assert.equal(player.completed,1)
 player.setEvery('hair',0)
 await player.reset()
 assert.equal(player.error,null)
 assert.ok(player.paused)
 await player.setPaused(false)
 await finish(player,'idle')
 assert.equal(player.completed,1)
}

async function extension(){
 const entries=scene(true)
 entries[3].every=9
 const player=createAnchorPlayer(entries)
 await player.start()
 for(let n=1;n<=45;n++){
  const next=n%4===0?'hair':n%7===0||n===29?'wisp':n%9===0||n===37?'wave':'idle'
  await finish(player,next)
  if(next!=='idle')await finish(player,'idle')
 }
 player.setEvery('wave',0)
 for(let n=46;n<=54;n++){
  const next=n%4===0?'hair':n%7===0?'wisp':'idle'
  await finish(player,next)
  if(next!=='idle')await finish(player,'idle')
 }
}

async function main(){
 const entries=scene()
 assert.throws(()=>createAnchorPlayer([]))
 assert.throws(()=>createAnchorPlayer([...entries,scene()[1]]))
 assert.throws(()=>createAnchorPlayer([...entries,{...entries[1],id:'wave'}]))
 assert.throws(()=>createAnchorPlayer([entries[1],entries[0]]))
 const player=createAnchorPlayer(entries)
 assert.throws(()=>player.setEvery('hair',-1))
 assert.throws(()=>player.setEvery('wisp',1.5))
 assert.throws(()=>player.request('unknown'))
 await cadence()
 await controls()
 await delayedFrame()
 await cancelAndRecover()
 await extension()
 console.log('Anchor animation tests passed')
}
main().catch(error=>{console.error(error);process.exitCode=1})
