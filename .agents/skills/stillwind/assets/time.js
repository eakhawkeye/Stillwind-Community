// Shared by standalone wallpapers and the WebView host. No network or location APIs.
(()=>{
 // A new export may already include this controller. Its closure owns the
 // tour and accelerated clock, so the injected copy must leave it in charge.
 if(window.swSuspendTime)return;
 let suspended=false,stopFast,suspendSolar;
 // Install before the guard so older self-contained pages keep their original
 // renderer and H controls. Only the host starts this per-display clock.
 if(!window.swHostTime){
   let config=null,frameId=0,last=-Infinity;
   function advance(now){
     if(!config)return;
     if(now-last>=32&&!document.hidden){
       last=now;
       const c=config,period=c.durationSeconds*1000;
       const m=1440*(((Date.now()-c.startUtcMs)%period+period)%period)/period;
       const dist=Math.min(m-360,1080-m);
       const w=Math.min(1,Math.max(0,.5+dist/c.fade)),d=w*w*(3-2*w);
       window.swSetTime({...c,minute:m,hour:m/60,rising:m<720,
         elevation:-60*Math.cos(m*Math.PI/720),daylight:d,
         phase:d<.02?'Night':d>.98?'Day':m<720?'Dawn':'Dusk',
         brightness:(c.nightLevel+(c.dayLevel-c.nightLevel)*d)/100});
     }
     if(config)frameId=requestAnimationFrame(advance);
   }
   stopFast=()=>{
     if(frameId)cancelAnimationFrame(frameId);
     config=null;frameId=0;
   };
   window.swHostTime=value=>{
     if(suspended)return;
     const fast=value?.source==='Accelerated'&&value.durationSeconds>0;
     if(fast&&config&&config.startUtcMs===value.startUtcMs&&config.durationSeconds===value.durationSeconds){
       config=value;
       return;
     }
     stopFast();
     if(!fast){window.swSetTime(value);return}
     config=value;last=-Infinity;
     advance(performance.now());
     // A temporary H tour can otherwise hide a newly selected display clock.
     const select=document.querySelector('select[aria-label="Time source"]');
     if(select?.value==='tour'&&select.querySelector('option[value=host]')){
       select.value='host';select.dispatchEvent(new Event('change'));
     }
   };
 }
 const q=s=>document.querySelector(s);
 const legacy='sw.day.1.'+(q('body > video[src^="file:"]')?.src||location.pathname);
 const key=window.swPreference?.(legacy)??legacy;
 const clamp=x=>Math.max(0,Math.min(1,x));
 function local(m,source){
   let angle=m*Math.PI/720,elevation=-60*Math.cos(angle);
   let d=clamp(.5+elevation/10);d=d*d*(3-2*d);
   return {minute:m,hour:m/60,daylight:d,rising:m<720,elevation,brightness:1,strength:1,source,
    phase:d<.02?'Night':d>.98?'Day':m<720?'Dawn':'Dusk'};
 }
 // Also installed over older bundled time controls. Scrubbing never writes preferences.
 window.swPreviewMinute=m=>{
   if(suspended)return;
   window.swHostTime(local(m,'Manual'));
   const source=q('select[aria-label="Time source"]');
   if(source?.value==='tour'){
     source.value='host';source.dispatchEvent(new Event('change'));
   }
 };
 window.swApplyManualTime=m=>{
   if(suspended)return false;
   const slider=q('input[aria-label="Time of day"]'),source=q('select[aria-label="Time source"]');
   if(!slider||!source?.querySelector('option[value=manual]')||!Number.isInteger(m)||m<0||m>1439)return false;
   const old=localStorage.getItem(key);
   // Check that the preference is writable before changing the H panel in memory.
   localStorage.setItem(key,JSON.stringify({choice:'manual',minute:m}));
   try{
     window.swPreviewMinute(m);
     window.swHostTime(null);
     slider.value=m;slider.dispatchEvent(new Event('input'));
     const saved=JSON.parse(localStorage.getItem(key));
     if(source.value==='manual'&&Number(slider.value)===m&&saved?.choice==='manual'&&saved.minute===m)return true;
   }catch{}
   if(old===null)localStorage.removeItem(key);else localStorage.setItem(key,old);
   window.swPreviewMinute(m);
   return false;
 };
 // Older exports already own their renderer and H controls. Use the same
 // adapter for them and for the controls created below, without a second clock.
 function installSolar(){
   if(!window.swPreference||window.swSceneSolar)return;
   const mode=q('select[aria-label="Time source"]'),range=q('input[aria-label="Time of day"]');
   const hostOption=mode?.querySelector('option[value=host]');
   if(!hostOption||!range?.oninput||!mode.onchange||mode.querySelector('option[value=solar]'))return;
   const set=window.swSetTime,change=mode.onchange,slide=range.oninput;
   const option=new Option('Solar','solar');
   mode.add(option,mode.querySelector('option[value=manual]'));
   const help=document.createElement('div');
   help.style.cssText='font:12px Segoe UI,sans-serif;margin-top:6px;white-space:normal;max-width:260px';
   range.parentElement.append(help);
   function selected(){
     try{return JSON.parse(localStorage.getItem(key))?.choice==='solar'}catch{return false}
   }
   let enabled=selected(),solar=null,host=null;
   function refresh(){
     const active=enabled&&!host;
     set(host||(active?solar:null));
     if(active){
       if(mode.value!=='tour')mode.value='solar';
       hostOption.hidden=true;
       for(const item of mode.options)item.disabled=false;
       range.disabled=false;
     }
     const hint=host?'To change time here, choose Use H controls under Lighting in Wallpaper settings.':
       active&&!solar?'Set Solar location above to start this wallpaper’s solar clock.':'';
     if(help.textContent!==hint)help.textContent=hint;
     if(help.hidden!==!hint)help.hidden=!hint;
   }
   window.swSceneSolar=value=>{if(!suspended)solar=value};
   window.swSceneSolarSelected=()=>!suspended&&enabled&&mode.value==='solar';
   window.swSetTime=value=>{if(!suspended){host=value;refresh()}};
   mode.onchange=function(e){
     if(suspended)return;
     if(mode.value==='tour'||host){
       if(enabled&&!host)set(null);
       change.call(this,e);return;
     }
     if(mode.value==='solar'){
       try{localStorage.setItem(key,JSON.stringify({choice:'solar',minute:Number(range.value)}))}
       catch{refresh();help.hidden=false;help.textContent='Could not save Solar.';return}
       enabled=true;
       // End a temporary tour without saving the hidden host option.
       if(window.swTime?.source==='Preview'){
         set(solar||local(720,'Manual'));mode.value='host';change.call(this,e);
       }
       refresh();return;
     }
     const value=mode.value;
     if(enabled){enabled=false;set(null);mode.value=value}
     change.call(this,e);help.hidden=true;
   };
   range.oninput=function(e){
     if(suspended)return;
     if(!host&&enabled&&mode.value!=='tour'){
       const value=range.value;enabled=false;set(null);range.value=value;help.hidden=true;
     }
     slide.call(this,e);
   };
   function sync(){if(!suspended){enabled=selected();refresh()}}
   suspendSolar=()=>{host=null;if(suspended)help.hidden=true;else sync()};
   window.addEventListener('storage',e=>{if(e.key===key)sync()});
   window.addEventListener('keydown',e=>{
     if(e.key.toLowerCase()==='r'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey)sync();
   });
   q('aside #reset')?.addEventListener('click',sync);
   if(enabled)refresh();else help.hidden=true;
 }
 if(window.swSetTime){installSolar();return}
 let panel=q('aside');
 if(!panel){
   panel=document.createElement('aside');panel.hidden=true;
   panel.style.cssText='position:fixed;left:3%;bottom:5%;padding:18px;background:#121827ed;color:white;font:14px Segoe UI;border-radius:14px;z-index:99';
   document.body.append(panel);
   window.addEventListener('keydown',e=>{if(!e.repeat&&e.key.toLowerCase()==='h')panel.hidden=!panel.hidden});
 }
 const block=document.createElement('div');
 block.style.cssText='margin:10px 0;padding:12px 0;border-block:1px solid #adc6e234;min-width:200px;font:13px Segoe UI,sans-serif';
 block.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><b>Time of day</b><select aria-label="Time source" style="color:#f1f6ff;background:#252c3a;padding:4px;border-radius:5px"><option value="off">Original</option><option value="clock">System clock</option><option value="manual">Manual</option><option value="tour">Preview day (60s)</option><option value="host" hidden>Stillwind</option></select></div><input type="range" aria-label="Time of day" min="0" max="1439" step="1" style="width:100%;margin:10px 0 4px"><div style="display:flex;justify-content:space-between"><span></span><output></output></div>';
 panel.insertBefore(block,panel.querySelector(':scope > section')||null);
 const mode=block.querySelector('select'),range=block.querySelector('input'),stamp=block.querySelector('output'),label=block.querySelector('span');
 const defaultMode=window.swDefaultTime==='clock'?'clock':'off';
 const original=Number.isInteger(window.swOriginalMinute)&&window.swOriginalMinute>=0&&window.swOriginalMinute<1440?window.swOriginalMinute:1080;
 let host=null,choice=defaultMode,minute=original,touring=false,origin=0,previous=-1,tourFrame=0;
 // Key hours in [0,24). Values cycle across midnight.
 window.swBlend=(hours,h)=>{
   if(!hours.length||hours.some((x,i)=>!Number.isFinite(x)||x<0||x>=24||(i&&x<=hours[i-1])))throw Error('Use increasing key hours');
   h=((h%24)+24)%24;
   let b=hours.findIndex(x=>x>h);if(b<0)b=0;
   const a=(b+hours.length-1)%hours.length;
   const u=((h-hours[a]+24)%24)/((hours[b]-hours[a]+24)%24||24);
   return {from:a,to:b,weight:u*u*(3-2*u)};
 };
 const css=document.createElement('style');document.head.append(css);
 function render(){
   const now=new Date(),m=now.getHours()*60+now.getMinutes()+now.getSeconds()/60;
   let t=suspended?null:touring?local(((performance.now()-origin)*.024)%1440,'Preview'):
    host||(choice==='manual'?local(minute,'Manual'):choice==='clock'?local(m,'Clock'):null);
   mode.querySelector('[value=host]').hidden=!host;
   mode.disabled=suspended;
   mode.value=suspended?'off':touring?'tour':host?'host':choice;
   for(let o of mode.options)o.disabled=!!host&&o.value!=='host'&&o.value!=='tour';
   range.disabled=suspended||!!host&&!touring;
   range.value=t?Math.floor(t.minute):original;
   label.textContent=suspended?'Audio active':t?t.source+' / '+t.phase:'As authored';
   stamp.value=t?String(Math.floor(t.minute/60)).padStart(2,'0')+':'+String(Math.floor(t.minute%60)).padStart(2,'0'):'';
   window.swTime=t;
   const rich=typeof window.swRenderTime==='function';
   if(rich)window.swRenderTime(t);
   const night=t&&!rich?(1-t.daylight)*t.strength:0;
   const tint=t&&!rich?Math.max(0,1-Math.abs(t.elevation)/13)*t.strength:0;
   const level=t?t.brightness:1;
   window.swBrightness?.(level);
   const filter='brightness('+((window.swBrightness?1:level)*(1-.48*night))+') saturate('+(1+.18*tint-.25*night)+') sepia('+(.25*tint)+')';
   const rule=t&&(!rich||(!window.swBrightness&&level!==1))?'body>canvas,body>video,body>main{'+
     (t.source==='Accelerated'||touring?'':'transition:filter 1s linear;')+'filter:'+filter+'}':'';
   if(css.textContent!==rule)css.textContent=rule;
   window.dispatchEvent(new CustomEvent('stillwind:time',{detail:t}));
 }
 function read(){
   try{let s=JSON.parse(localStorage.getItem(key));if(s&&['off','manual','clock'].includes(s.choice)&&Number.isFinite(s.minute)){
     choice=s.choice;minute=Math.min(1439,Math.max(0,s.minute));
   }}catch{}
 }
 function save(){try{localStorage.setItem(key,JSON.stringify({choice,minute}))}catch{}}
 function frame(now){
   if(!touring)return;
   if(now-previous>=32){previous=now;render()}
   if(touring)tourFrame=requestAnimationFrame(frame);
 }
 function stop(){
   if(tourFrame)cancelAnimationFrame(tourFrame);
   tourFrame=0;touring=false;
 }
 mode.onchange=()=>{
   if(suspended)return;
   stop();
   if(mode.value==='tour'){
     touring=true;origin=performance.now();tourFrame=requestAnimationFrame(frame);
   }else if(!host){choice=mode.value;save()}
   render();
 };
 range.oninput=()=>{
   if(suspended)return;
   if(touring){origin=performance.now()-Number(range.value)/.024}
   else if(!host){choice='manual';minute=Number(range.value);save()}
   render();
 };
 window.swSetTime=value=>{if(!suspended){host=value;render()}};
 window.addEventListener('storage',e=>{if(!suspended&&e.key===key){read();render()}});
 function resetTime(){if(!suspended){stop();choice=defaultMode;minute=original;save();render()}}
 window.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='r'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey)resetTime()});
 panel.querySelector('#reset')?.addEventListener('click',resetTime);
 function clockTick(){if(!suspended&&!host&&!touring&&choice==='clock'&&!document.hidden&&!window.swSceneSolarSelected?.())render()}
 let timer=setInterval(clockTick,10000);
 // A null host time normally *restores* the local clock. Audio must instead
 // suppress all of its sources without overwriting the user's time choices.
 if(stopFast)window.swSuspendTime=value=>{
   if(suspended===value)return;
   suspended=value;
   if(value){
     clearInterval(timer);stopFast();stop();host=null;
     suspendSolar?.();render();
   }else{
     timer=setInterval(clockTick,10000);
     read();
     if(suspendSolar)suspendSolar();else render();
   }
 };
 read();render();installSolar();
})();
