// Example for a locked sunset shot with the subject on the right.
// Refit the keys, silhouettes, horizon and reflection to your own footage.
// The moon follows an artistic path. Only solar elevation is astronomical.
const float horizon=.607;
const vec3 luma=vec3(.299,.587,.114);
float sat(float x){return clamp(x,0.,1.);}
float glow(float x){return exp(-x*x);}
float random2(vec2 p){
 vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
 a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
 vec2 ip=floor(p),q=fract(p);q=q*q*(3.-2.*q);
 return mix(mix(random2(ip),random2(ip+vec2(1,0)),q.x),mix(random2(ip+vec2(0,1)),random2(ip+1.),q.x),q.y);
}
float stars(vec2 p,float n){
 vec2 cell=floor(p*n);float k=random2(cell);
 if(k<.64)return 0.;
 vec2 z=fract(p*n)-.15-.7*vec2(random2(cell+18.),random2(cell+28.));
 float d=dot(z,z);
 return (.4+.6*k)*(.75+.25*sin(6.283185*(3.*seconds/loopSeconds+k*9.)))*(exp(-d*190.)+.09*exp(-d*16.));
}
// Color key with garbage mattes to distinguish lit locks from similarly colored clouds.
float subject(vec2 p,vec3 c){
 float x=p.x,y=p.y;
 if(x<.58)return 0.;
 float h=smoothstep(.01,.10,c.g-c.b)+1.-smoothstep(.24,.41,c.g);
 h=max(h,smoothstep(.10,.24,c.r-c.g)*(1.-smoothstep(-.055,.045,c.b-c.g)));
 float head=1.-smoothstep(.95,1.,length((p-vec2(.705,.204))/vec2(.052,.102)));
 float tie=1.-smoothstep(.86,1.,length((p-vec2(.735,.152))/vec2(.045,.054)));
 float body=(1.-smoothstep(.035,.038,abs(x-.687)))*smoothstep(.34,.39,y)*(1.-smoothstep(.51,.54,y));
 body=max(body,(1.-smoothstep(.022,.025,abs(x-.683)))*smoothstep(.35,.39,y));
 body=max(body,(1.-smoothstep(.010,.014,abs(x-.705)))*smoothstep(.233,.275,y)*(1.-smoothstep(.34,.39,y)));
 float skirt=smoothstep(.68,.702,y)*(1.-smoothstep(.046,.05,abs(x-.69)));
 skirt=max(skirt,smoothstep(.713,.755,y)*(1.-smoothstep(.056,.06,abs(x-.685))));
 skirt=max(skirt,1.-smoothstep(.88,1.,length((p-vec2(.611,.8))/vec2(.013,.037))));
 float key=max(max(head,tie),max(body,skirt));
 if(y<.12||x>.748||x<.635)h*=max(1.-smoothstep(.42,.58,c.g),smoothstep(.095,.19,c.g-c.b));
 if(y>.593)h=mix(h,max(smoothstep(.015,.11,c.r-c.b),1.-smoothstep(.17,.25,c.g)),smoothstep(.593,.61,y));
 if(y>.725)h=mix(h,max(smoothstep(.012,.073,c.g-c.b),1.-smoothstep(.20,.30,c.g)),smoothstep(.725,.77,y));
 if(y>.69)h*=1.-smoothstep(.75,.775,x);
 // The pale fabric shares colors with the sky. Follow the first sunlit
 // contour on each scanline and keep everything inside it opaque, including
 // lavender shadows. Restrict the search to this shot's moving silhouette.
 if(x>.6192&&x<.6483&&y>.3993&&y<.5521){
   float edge=.6388,dx=1./resolution.x;
   if(x<.63925){
     float stepX=max(dx,.018/128.);
     for(int i=0;i<128;i++){
       float sx=.621+stepX*float(i);
       if(sx>.6388||sx>x+4.*dx)break;
       if(sampleFilm(vec2(sx,y)).g>.65){
         edge=sx;break;
       }
     }
   }
   float cover=smoothstep(edge-4.*dx,edge-dx,x);
   float blend=smoothstep(.3993,.4167,y)*(1.-smoothstep(.5347,.5521,y));
   blend*=smoothstep(.6192,.6221,x)*(1.-smoothstep(.6424,.6483,x));
   return mix(sat(max(key,h)),cover,blend);
 }
 return sat(max(key,h*smoothstep(.588,.60,x)));
}
vec3 character(vec3 c,float day,float warm,float rim,float dawn){
 float v=dot(c,luma);
 float high=smoothstep(.65,.99,c.r)*smoothstep(.40,.85,c.g);
 vec3 midnight=c*vec3(.19,.33,.58)+v*vec3(.07,.09,.20)+vec3(.013,.018,.072);
 midnight+=high*vec3(.15,.22,.33)*rim;
 vec3 sunlit=c*vec3(1.,1.08,1.17)+vec3(.0,.025,.024);
 vec3 dusk=c*mix(vec3(.91,.77,.83),vec3(.99,.85,1.),dawn);
 return mix(mix(midnight,sunlit,day),dusk,warm);
}
vec3 paint(vec2 p,vec3 c){
 float x=p.x,y=p.y;
 float phase=hour*.26179939;
 float e=altitude;
 float noon=smoothstep(3.,24.,e);
 float day=smoothstep(-8.,14.,e)*.7+.30*daylight;
 float gold=smoothstep(-10.,3.,e)*(1.-smoothstep(4.,22.,e));
 float afterglow=smoothstep(-16.,-1.,e)*(1.-smoothstep(2.,12.,e));
 float night=1.-smoothstep(-16.,-4.,e);
 float dawn=smoothstep(-.35,.35,sin(phase));
 float aspect=resolution.x/resolution.y;
 vec2 light=vec2(.315+.023*dawn+.029*cos(phase),horizon-e*.013);
 vec2 moon=vec2(.315+.03*sin(phase),horizon+e*.008);
 vec2 ratio=vec2(aspect,1.);
 float d=length((p-light)*ratio);
 float md=length((p-moon)*ratio);
 float v=dot(c,luma);
 float mask=subject(p,c);
 float twilight=gold*.78+afterglow*.22;
 vec3 fg=character(c,day,twilight,.94-.45*dawn,dawn);
 if(mask>=.999)return mix(fg,c,smoothstep(-1.,3.,e)*(1.-smoothstep(5.,16.,e))*(1.-dawn));
 vec3 col;
 float cloudDrift=.006*sin(6.283185*seconds/loopSeconds);
 if(y<horizon){
   // Upper sky and an unlit bank of painted cumulus. Sample outside the subject's motion envelope.
   vec2 source=vec2(clamp(x+cloudDrift,.003,.578),y);
   vec3 cloud=sampleFilm(source).rgb;
   if(x>.42)cloud=mix(cloud,sampleFilm(vec2(.017+.78*(x-.42)+cloudDrift,
     y*.84+.047+.032*sin(11.*x))).rgb,smoothstep(.42,.59,x+.034*sin(13.*y)));
   float h=sat(y/horizon);
   vec3 zenith=mix(vec3(.017,.032,.118),vec3(.116,.49,.88),day);
   vec3 edge=mix(vec3(.185,.23,.42),vec3(.72,.914,.983),day);
   zenith=mix(zenith,vec3(.227,.212,.488),afterglow);
   edge=mix(edge,mix(vec3(1.,.395,.243),vec3(1.,.64,.55),dawn),afterglow);
   vec3 sky=mix(zenith,edge,h*(.55+.45*h));
   float cloudKey=cloud.r-cloud.b+.28-.42*pow(h,2.6);
   float cloudMask=smoothstep(.045,.26,cloudKey)*(1.-smoothstep(.68,.94,h));
   float edgeLight=smoothstep(.06,.43,cloud.r-cloud.b);
   float diffuse=smoothstep(.38,.86,dot(cloud,luma));
   vec3 shaded=mix(vec3(.079,.102,.211),vec3(.57,.738,.924),day);
   vec3 lit=mix(vec3(.226,.289,.502),vec3(1.,.99,.956),day);
   lit=mix(lit,vec3(1.,.68,.44),afterglow);
   vec3 clouds=mix(shaded,lit,sat(diffuse*.76+edgeLight*.32));
   vec2 uv=p*ratio;
   sky+=vec3(.74,.85,1.)*(stars(uv,33.)+stars(uv+7.1,68.)*.42)*night*(1.-h*h);
   sky+=vec3(.26,.48,.74)*night*(.48*exp(-md*9.)+.18*exp(-md*31.));
   if(md<.032){
     float maria=noise(uv*100.)*.09+noise(uv*285.)*.055;
     sky=mix(sky,vec3(.91,.975,1.)-maria,night*(1.-smoothstep(.029,.031,md)));
   }
   sky+=vec3(1.,.72,.32)*(.2*exp(-d*4.)+.44*exp(-d*13.))*smoothstep(-8.,2.,e);
   sky=mix(sky,vec3(1.,1.,.88),1.-smoothstep(.036,.039,d));
   col=mix(sky,clouds,.89*cloudMask);
   // Original distant headland silhouette.
   if(x<.273&&y>.48){
      float island=(1.-smoothstep(.53,.68,c.r))*smoothstep(.49,.52,y)*(1.-smoothstep(.238,.28,x));
      col=mix(col,mix(vec3(.024,.044,.122)+v*.13,vec3(.045,.194,.287)+v*.59,day),island);
   }
 }else{
   // Retain moving foam but remove the baked amber reflection before relighting it.
   float depth=(y-horizon)/.393;
   float land=smoothstep(.88-.16*x,.927-.16*x,y);
   float goldKey=smoothstep(.02,.33,c.r-c.b)*(1.-smoothstep(.049,.143,abs(x-.315)));
   float waterLum=v-goldKey*.33;
   float spark=smoothstep(.72,.99,v)*(1.-goldKey);
   float wave=sat((waterLum-.24)*1.75);
   vec3 sea=mix(vec3(.017,.073,.166),vec3(.044,.21,.398),wave);
   vec3 blue=mix(vec3(.019,.282,.49),vec3(.18,.80,.807),wave);
   vec3 water=mix(sea,blue,day);
   water+=wave*wave*mix(vec3(.11,.156,.228),vec3(.68,.39,.28),day);
   vec3 sand=mix(vec3(.067,.085,.194)+waterLum*vec3(.075,.091,.116),
     vec3(.41,.295,.239)+waterLum*vec3(.78,.87,.93),day);
   col=mix(water,sand,land);
   col+=spark*vec3(.31,.34,.38);
   float shimmer=sat((v-.44)*3.9);
   float shine=glow((x-moon.x)/(.012+.043*depth))*night;
   col+=vec3(.49,.717,.91)*shine*(.18+.82*shimmer);
   float sunpath=glow((x-light.x)/(.03+.082*depth))*smoothstep(-3.,4.,e);
   col+=mix(vec3(1.,.62,.24),vec3(.835,.937,1.),noon)*sunpath*(.094+.58*shimmer);
   col+=vec3(.35,.08,.057)*afterglow;
   // For daylight, recover the original wave luminance and use its
   // painted glints as a warm-white specular layer. Keep the water between
   // glints blue, and leave dusk, moonlight and the dry beach alone.
   float sunlit=smoothstep(6.,21.,e)*(1.-land)*(1.-smoothstep(.083,.16,abs(x-.315)));
   if(sunlit>0.){
     float amber=smoothstep(.015,.32,c.r-c.b);
     float w=sat((v-.24-.20*max(0.,c.r-c.b))*1.75);
     vec3 base=mix(vec3(.019,.282,.49),vec3(.18,.80,.807),w)
        +w*w*vec3(.68,.39,.28);
     float gleam=smoothstep(.44,.87,v)*(.40+.60*amber);
     float halo=sunpath*(.10+.20*shimmer);
     float spec=1.-(1.-gleam)*(1.-halo);
     vec3 silver=mix(base,vec3(1.03,1.005,.964),spec);
     col=mix(col,silver,sunlit*max(amber,smoothstep(.0,.35,sunpath)));
   }
   if(y>.84&&(x<.14||x>.85)){
      float grass=(1.-smoothstep(.23,.44,v))*smoothstep(.84,.93,y);
      col=mix(col,mix(c*vec3(.1,.19,.39),c*vec3(.47,.93,.62),day),grass);
   }
 }
 col=mix(col,fg,mask);
 // Recover the hand-painted sunset. Replace its fixed disk with adjacent sky
 // before compositing the moving sun so the two never overlap or ghost.
 float match=smoothstep(-1.,3.,e)*(1.-smoothstep(5.,16.,e))*(1.-dawn);
 if(match>0.&&y<horizon){
   float fixedDisk=length((p-vec2(.313,.544))*ratio);
   if(fixedDisk<.065){
     vec3 beside=.5*(sampleFilm(vec2(.29,y)).rgb+sampleFilm(vec2(.337,y)).rgb);
     c=mix(beside,c,smoothstep(.043,.065,fixedDisk));
   }
   c=mix(c,vec3(1.,1.,.86),1.-smoothstep(.036,.039,d));
 }
 return mix(col,c,match);
}
