// Inline once in a scene with a draw loop. Only Stillwind selects the output.
function stillwindAudio(releaseMs=0){
 const bands=Array(32).fill(0)
 let level=0,levelUntil=0,bandsUntil=0,previous={},last=0
 function reset(){
  level=levelUntil=bandsUntil=0
  previous={};last=0
  bands.fill(0)
 }
 window.addEventListener('stillwind-level',e=>{
  const value=e.detail?.level
  if(document.hidden||window.swTime!=null||!Number.isFinite(value))return
  level=Math.max(0,Math.min(1,value))
  levelUntil=performance.now()+300
 })
 window.addEventListener('stillwind-spectrum',e=>{
  const values=e.detail?.bands
  if(document.hidden||window.swTime!=null||!Array.isArray(values)||values.length!==32)return
  // Validate the entire frame before replacing any live value.
  for(const n of values)if(!Number.isFinite(n)||n<0||n>1)return
  for(let i=0;i<32;i++)bands[i]=values[i]
  bandsUntil=performance.now()+300
 })
 window.addEventListener('stillwind:time',e=>{if(e.detail!=null)reset()})
 document.addEventListener('visibilitychange',reset)
 window.addEventListener('pagehide',reset)
 return {
  reset,
  get level(){return performance.now()<levelUntil?level:0},
  peak(first,end){
   if(performance.now()>=bandsUntil)return 0
   if(!Number.isInteger(first)||!Number.isInteger(end)||first<0||end>32)return 0
   let value=0
   for(let i=first;i<end;i++)value=Math.max(value,bands[i])
   return value
  },
  // H amounts are normalized fractions. A missing control disables that channel.
  sample(amounts){
   const now=performance.now(),keep=releaseMs>0?Math.exp((last-now)/releaseMs):0
   last=now
   function scale(key,value){
    const amount=amounts[key]??0
    // Ease falling peaks. Silence, expired readings and zero sliders clear immediately.
    const tail=keep*Math.max(0,(previous[key]??0)-value)
    previous[key]=value&&amount?value+tail:0
    return previous[key]*amount
   }
   return {
    level:scale('swLevel',this.level),
    bass:scale('swBass',this.peak(0,11)**2),
    mids:scale('swMids',this.peak(11,25)**2),
    treble:scale('swTreble',this.peak(25,32)**2)
   }
  }
 }
}
