// Upload each decoded frame once. A lighting change can reuse it while paused.
((shader,images)=>{
 const video=document.querySelector('video'),canvas=document.createElement('canvas');
 const width=Number(video.parentElement.dataset.swWidth),height=Number(video.parentElement.dataset.swHeight);
 canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:fill;pointer-events:none';
 canvas.hidden=true;video.after(canvas);
 const gl=canvas.getContext('webgl2',{alpha:false,depth:false,antialias:false,stencil:false});
 if(!gl)throw Error('WebGL 2 unavailable');
 let ready=false,epoch=0,queued=0,frame=0,stamp=-1,seconds=0,lighting=null,previous=null,changed=0,uniforms,buffer;
 function fallback(err){
   ready=window.swLayerReady=false;epoch++;
   if(queued)cancelAnimationFrame(queued);
   queued=0;canvas.hidden=true;video.style.opacity='1';
   window.swLayerError=String(err);
 }
 function upload(frame){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,frame)}
 function check(){
   const code=gl.getError();
   if(code!==gl.NO_ERROR)throw Error('WebGL error '+code);
 }
 function draw(){
   queued=0;
   if(!ready||video.readyState<2||document.hidden||gl.isContextLost())return;
   try{
     const initial=stamp<0;
     if(frame!==stamp){upload(video);stamp=frame;}
     let t=lighting;
     if(previous){
       const w=Math.min(1,(performance.now()-changed)/9500);
       const dh=((t.hour-previous.hour+36)%24)-12;
       t={...t,hour:(previous.hour+w*dh+24)%24,
         elevation:previous.elevation+w*(t.elevation-previous.elevation),
         daylight:previous.daylight+w*(t.daylight-previous.daylight)};
       if(w===1)previous=null;
     }
     const values=[t?t.hour:18,t?t.elevation:0,t?t.daylight:.5,t?t.strength:0,seconds,video.duration];
     for(let i=0;i<values.length;i++)gl.uniform1f(uniforms[i],values[i]);
     gl.drawArrays(gl.TRIANGLES,0,3);
     if(initial)check();
     if(canvas.hidden){canvas.hidden=false;video.style.opacity='0';window.swLayerReady=true}
     window.swRendered?.();
   }catch(err){fallback(err)}
 }
 function schedule(){
   if(ready&&!queued&&!document.hidden)queued=requestAnimationFrame(draw);
 }
 function refresh(){
   frame++;seconds=video.currentTime;schedule();
 }
 function tick(now,info){
   if(info){
     frame++;seconds=info.mediaTime;
     if(window.swFps||queued)schedule();else draw();
     video.requestVideoFrameCallback(tick);
   }else{
     if(seconds!==video.currentTime)refresh();
     requestAnimationFrame(tick);
   }
 }
 window.swRenderTime=t=>{
   previous=t&&lighting&&t.source===lighting.source&&['Clock','Solar'].includes(t.source)
     &&Math.abs(t.elevation-lighting.elevation)<.1&&!video.paused?lighting:null;
   changed=performance.now();lighting=t;schedule();
 };
 window.swDefaultTime='clock';
 function resize(){
   [canvas.width,canvas.height]=window.swRenderSize?.(width,height)??[width,height];
   if(gl.drawingBufferWidth!==canvas.width||gl.drawingBufferHeight!==canvas.height)throw Error('WebGL buffer unavailable at requested size');
   gl.viewport(0,0,canvas.width,canvas.height);
   gl.uniform2f(buffer,canvas.width,canvas.height);
 }
 async function setup(){
   const generation=++epoch;
   try{
     if(video.videoWidth!==width+width%2||video.videoHeight!==height+height%2)throw Error('Unexpected film dimensions');
     const program=gl.createProgram();
     function compile(type,source){
       const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);
       if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
       gl.attachShader(program,sh);gl.deleteShader(sh);
     }
     compile(gl.VERTEX_SHADER,'#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}');
     compile(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;\nprecision highp sampler2D;\nuniform sampler2D film;\n'+
       Object.keys(images).map(k=>'uniform sampler2D '+k+';').join('\n')+
       '\nuniform vec2 resolution,swBuffer,swEncoded;\nuniform float hour,altitude,daylight,amount,seconds,loopSeconds;\nout vec4 result;\n'+
       'vec4 sampleFilm(vec2 uv){return texture(film,clamp(uv*resolution,vec2(.5),resolution-.5)/swEncoded);}\n'+shader+
       '\nvoid main(){vec2 uv=gl_FragCoord.xy/swBuffer;uv.y=1.-uv.y;vec3 src=sampleFilm(uv).rgb;'+
       'result=vec4(amount>0.?mix(src,paint(uv,src),amount):src,1.);}');
     gl.linkProgram(program);
     if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
     gl.useProgram(program);
     const at=k=>gl.getUniformLocation(program,k);
     uniforms=['hour','altitude','daylight','amount','seconds','loopSeconds'].map(at);
     gl.uniform2f(at('resolution'),width,height);
     gl.uniform2f(at('swEncoded'),video.videoWidth,video.videoHeight);
     buffer=at('swBuffer');
     function bind(name,j){
       const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0+j);gl.bindTexture(gl.TEXTURE_2D,tex);
       gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
       for(let p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
       gl.uniform1i(at(name),j);
     }
     const maps=await Promise.all(Object.entries(images).map(async([k,url])=>{
       const im=new Image();im.src=url;await im.decode();return [k,im];
     }));
     if(epoch!==generation||gl.isContextLost())return;
     maps.forEach(([k,im],j)=>{bind(k,j+1);upload(im)});
     bind('film',0);resize();check();
     stamp=-1;ready=true;delete window.swLayerError;refresh();
   }catch(err){if(epoch===generation)fallback(err)}
 }
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback('WebGL context lost')});
 canvas.addEventListener('webglcontextrestored',setup);
 addEventListener('stillwind:resize',()=>{
   if(ready)try{resize();draw()}catch(err){fallback(err)}
 });
 if(video.videoWidth)setup();else video.addEventListener('loadedmetadata',setup,{once:true});
 video.addEventListener('loadeddata',refresh);
 video.addEventListener('seeked',refresh);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
 if(video.requestVideoFrameCallback)video.requestVideoFrameCallback(tick);
 else requestAnimationFrame(tick);
})(__SHADER__,__IMAGES__);
