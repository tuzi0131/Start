// Local WebGL 2 renderer, adapted from the approved Start motion preview.
// No external assets, API calls or historical-frame accumulation.
let introSeen = false;
export function mountBlackHole(root) {
const canvas=root.querySelector('canvas');
const scene=canvas.parentElement;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const events=new AbortController();
let disposed=false,visible=true,running=!reduced.matches,ready=false,raf=0,last=0;
let time=0,frames=0,sampleTime=0,sampleFrames=0;
let fieldEnabled=true,heatEnabled=true,pluckTime=-100;
let uField,uHeat,uPluck,blurProgram,displayProgram,sceneBuffer,sceneTexture,bloomBuffer,bloomTexture,postWidth=0,postHeight=0;
let program,geometryProgram,geometryBuffer,geometryTextures=[],uTime,uStrength,uCamera;
let introActive=!reduced.matches&&!introSeen,introStart=0,gpuFence=null,lastDrawTime=0;
let cameraDistance=introActive?11.8:9.1,cameraTarget=9.1,cachedCamera=-1,cachedWidth=0,cachedHeight=0;
let speed=1,strength=1;
const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'high-performance'});
const resources=[];
function track(kind,object){resources.push([kind,object]);return object;}
function on(target,name,fn,options={}){target.addEventListener(name,fn,{...options,signal:events.signal});}
Object.assign(canvas.dataset,{renderer:'original-image-fallback',frame:'0',visualTime:'0',fps:'0'});
function queueFrame(){if(!disposed&&visible&&!document.hidden&&!raf)raf=requestAnimationFrame(render);}
function stopFrame(){cancelAnimationFrame(raf);raf=0;last=0;}
function fallback(){
  ready=false;running=false;stopFrame();scene.classList.remove('ready');scene.dataset.mode='still';
  canvas.dataset.renderer='original-image-fallback';
}
on(reduced,'change',()=>{
  stopFrame();introActive=false;cameraDistance=cameraTarget=9.1;
  running=!reduced.matches;
  if(reduced.matches)scene.dataset.mode='still';
  else if(!ready)init();
  else{scene.dataset.mode='motion';queueFrame();}
});
on(document,'visibilitychange',()=>{stopFrame();if(ready&&running)queueFrame();});
function compile(type,source){
  const shader=track('Shader',gl.createShader(type));gl.shaderSource(shader,source);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
  return shader;
}

const fragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 fragColor;
uniform sampler2D entry1, exit1, entry2, exit2;
uniform sampler2D tangentIn1, tangentOut1, tangentIn2, tangentOut2;
uniform float visualTime;
uniform float cameraDistance;
uniform float strength;
uniform float fieldAmount;
uniform float heatAmount;
uniform float pluckStart;
uniform sampler2D noiseMap;

// Continuous, tileable 3D value noise. Adjacent z layers are packed into RG.
float noise3(vec3 p){
  vec3 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);
  vec2 q=i.xy+vec2(37.,17.)*i.z+f.xy;
  vec2 n=texture(noiseMap,(q+.5)/256.).rg;
  return mix(n.r,n.g,f.z);
}
float turbulence(vec3 p){return .57*noise3(p)+.28*noise3(p*2.03+11.7)+.15*noise3(p*4.07+27.3);}

// A transverse travelling wave, with a tapered, decaying local wave packet.
// It modifies the 3D strand field only; neither the image nor camera shakes.
float stringPacket(float theta,float age,float phase){
  if(age<0.||age>6.)return 0.;
  float d=mod(theta+age*.86+phase+3.14159265,6.2831853)-3.14159265;
  float envelope=exp(-d*d/0.42)*exp(-age*.66)*smoothstep(0.,.10,age)*(1.-smoothstep(4.,6.,age));
  return envelope*sin(theta*27.+age*25.+phase*2.);
}
float stringWave(float theta,float r,float t){
  if(fieldAmount<.5||r<1.40||r>6.)return 0.;
  float age=mod(t+r*.12,5.8);
  float automatic=stringPacket(theta,age,r*.32);
  float plucked=stringPacket(theta,t-pluckStart,r*.23);
  float standing=.010*sin(theta*8.+t*11.2+r*1.3)+.005*sin(theta*15.+t*21.8-r*1.8);
  return fieldAmount*smoothstep(1.40,2.05,r)*(standing+.028*automatic+.080*plucked);
}

// A rotating, finite-thickness 3D disc. Differential orbital speed shears
// the filaments. All rolling deformation is in the material's 3D frame.
vec2 mediumLayer(vec3 p,float foregroundLayer){
  float r=length(p.xz);
  if(r<1.02||r>7.5||abs(p.y)>.17)return vec2(0.);
  float t=visualTime;
  float phi=atan(p.z,p.x)+t*.50+.18*sin(r*2.1-t*.31);
  vec2 orbit=vec2(cos(phi),sin(phi));
  float large=turbulence(vec3(orbit*r*1.7,p.y*6.)+vec3(0.,0.,t*.075));
  float roll=sin(phi*11.+r*5.2+t*.22);
  float roll2=sin(phi*19.-r*3.4-t*.18);
  float nearSide=max(foregroundLayer,smoothstep(-.1,.9,p.z));
  float core=1.-smoothstep(1.32,mix(2.42,2.65,foregroundLayer),r);
  float height=(.020+.012*large+core*.029)*mix(1.,.76,foregroundLayer);
  float vibration=stringWave(atan(p.z,p.x),r,t);
  float centerY=(.025*roll+.016*roll2)*strength*mix(1.,.22,core)+vibration*.32;
  float y=(p.y-centerY)/height;
  if(abs(y)>2.5)return vec2(0.);
  float envelope=exp(-y*y*1.7);
  float warpedR=r-vibration+.15*(large-.5)*strength*mix(1.,.58,foregroundLayer)+.024*sin(phi*17.+p.y*23.+r*7.1)*strength;
  float ridgeNoise=noise3(vec3(warpedR*24.,orbit*9.+p.y*20.));
  float fine=noise3(vec3(warpedR*48.,orbit*12.+p.y*23.));
  float filaments=pow(max(0.,1.-abs(ridgeNoise-.49)*4.4),4.0)*(.38+.62*fine);
  float edge=smoothstep(1.02,1.24,r)*(1.-smoothstep(mix(5.0,3.2,foregroundLayer),mix(7.5,5.0,foregroundLayer),r));
  float wingTaper=mix(1.,exp(-pow(p.z/(1.35+.23*r),2.)),smoothstep(3.2,5.4,r));
  float base=mix(.012+core*1.3,.10+core*.48,foregroundLayer);
  float stringBand=exp(-pow(sin((r-1.49-vibration)*17.45)/.16,2.));
  float strings=stringBand*exp(-pow(p.y/.025,2.))*smoothstep(1.45,1.90,r)*(1.-smoothstep(4.6,6.,r));
  float density=(base+filaments*mix(5.8,3.8,foregroundLayer))*(.65+large*large*2.)*envelope*edge*mix(wingTaper,1.,foregroundLayer);
  float heat=mix(pow(1.35/r,2.7)*(1.+core*1.1)+.045*smoothstep(2.,4.,r),pow(1.65/r,1.55)*.90,foregroundLayer);
  density+=fieldAmount*strings*1.25*edge;
  // Incandescent streaks follow the same orbital direction. No global flash.
  float sparks=pow(max(0.,sin(phi*18.+r*3.8+t*4.2)),12.);
  float hotRidge=pow(max(0.,1.-abs(ridgeNoise-.48)*4.7),7.);
  float hotShoulder=exp(-pow((r-2.25)/.62,2.));
  heat*=1.+heatAmount*(core*.60+hotShoulder*(.60+3.2*sparks+.80*hotRidge));
  return vec2(density,heat);
}
vec2 medium(vec3 p){return mediumLayer(p,0.);}

// Endpoint tangents retain the strong curvature where the foreground disc
// meets the lensed ring. A chord + clamped bend skipped the emitting volume
// here and produced two black triangular holes.
vec2 traceVolume(vec4 entry,vec4 leave,vec3 inDirection,vec3 outDirection,float startTrans){
  if(entry.w<.01||leave.w<=0.)return vec2(0.,startTrans);
  vec3 m0=inDirection*leave.w, m1=outDirection*leave.w;
  vec3 a=2.*entry.xyz-2.*leave.xyz+m0+m1;
  vec3 b=-3.*entry.xyz+3.*leave.xyz-2.*m0-m1;
  float light=0., trans=startTrans;
  float pathLength=leave.w*.5*(length(inDirection)+length(outDirection));
  float steps=clamp(ceil(pathLength/.018),12.,144.);
  for(int i=0;i<144;i++){
    if(float(i)>=steps||trans<.015)break;
    float f=(float(i)+.5)/steps;
    vec3 p=((a*f+b)*f+m0)*f+entry.xyz;
    float ds=length((3.*a*f+2.*b)*f+m0)/steps;
    vec2 d=medium(p);
    float opacity=1.-exp(-d.x*ds*2.2);
    light+=trans*opacity*d.y*3.8*entry.w;
    trans*=1.-opacity;
  }
  return vec2(light,trans);
}
// The broad near-side half-disc has its own depth and opacity. Perspective
// rays integrate the complete annulus, so the camera reveals a curved surface.
vec2 traceForeground(vec2 film){
  float scale=8./cameraDistance;
  if(film.y>.20*scale||film.y<-1.8*scale||abs(film.x)>6.*scale)return vec2(0.,1.);
  vec3 forward=normalize(vec3(0.,-.135,-1.));
  vec3 up=normalize(vec3(0.,1.,-.135));
  vec3 ro=-forward*cameraDistance;
  vec3 rd=normalize(forward*8.+vec3(film.x,0.,0.)+up*film.y);
  float light=0.,trans=1.;
  const float dz=5.8/160.;
  for(int i=0;i<160;i++){
    float z=5.8-(float(i)+.5)*dz;
    float rayT=(z-ro.z)/rd.z;
    if(rayT<0.)continue;
    vec3 p=ro+rd*rayT;
    vec2 d=mediumLayer(p,1.);
    float opacity=1.-exp(-d.x*dz/max(abs(rd.z),.1)*3.2);
    light+=trans*opacity*d.y*3.5;
    trans*=1.-opacity;
    if(trans<.008)break;
  }
  return vec2(light,trans);
}
vec2 lensedDisc(vec2 at){
  vec2 first=traceVolume(texture(entry1,at),texture(exit1,at),texture(tangentIn1,at).xyz,texture(tangentOut1,at).xyz,1.);
  vec2 second=traceVolume(texture(entry2,at),texture(exit2,at),texture(tangentIn2,at).xyz,texture(tangentOut2,at).xyz,first.y);
  return vec2(first.x+second.x*.55,second.y);
}
void main(){
  vec2 center=vec2(.495,.475);
  vec2 film=(uv-center)*vec2(3.,1.)*3.75;
  vec2 tilted=mat2(.978148,.207912,-.207912,.978148)*film;
  vec2 worldFilm=tilted*cameraDistance/8.;
  // The upper crown naturally flares into the far side of the disc.
  // There is no circular cutout or separately drawn luminous outline.
  float upper=lensedDisc(uv).x*smoothstep(-.20,.08,worldFilm.y)*smoothstep(1.23,1.27,length(worldFilm));
  float lower=0.;
  if(worldFilm.y<-.35&&abs(worldFilm.x)<1.4){
    vec2 lowerPoint=worldFilm+vec2(0.,.32);
    vec2 lowerSample=lowerPoint*1.24*8./cameraDistance;
    lowerSample=mat2(.978148,-.207912,.207912,.978148)*lowerSample;
    vec2 lowerUV=center+lowerSample/(vec2(3.,1.)*3.75);
    float lowerShape=exp(-pow((length(lowerPoint)*1.24-1.43)/.07,2.));
    lowerShape*=smoothstep(.28,.60,-lowerPoint.y)*(1.-smoothstep(.80,1.2,abs(lowerPoint.x)));
    if(lowerShape>.003)lower=lensedDisc(lowerUV).x*lowerShape*.30;
  }
  vec2 front=traceForeground(tilted);
  float light=front.x+front.y*(upper+lower);
  light*=exp(-pow(max(abs(film.y)-1.52,0.)*1.35,2.));
  float edgeFade=smoothstep(0.,.025,uv.x)*smoothstep(0.,.025,1.-uv.x);
  fragColor=vec4(vec3(light)*edgeFade,1.);
}
`;

// HDR glare is derived from this frame's hottest light, not from prior frames.
const blurFragment=`#version 300 es
precision highp float;
in vec2 uv;out vec4 fragColor;
uniform sampler2D radiance;
uniform vec2 stepSize;
vec3 hot(vec2 p){vec3 v=texture(radiance,p).rgb;return max(v-vec3(1.65),vec3(0.))/(1.+v*.20);}
void main(){
  vec3 v=hot(uv)*.227027;
  v+=(hot(uv+stepSize*1.384615)+hot(uv-stepSize*1.384615))*.316216;
  v+=(hot(uv+stepSize*3.230769)+hot(uv-stepSize*3.230769))*.070270;
  fragColor=vec4(v,1.);
}`;
const displayFragment=`#version 300 es
precision highp float;
in vec2 uv;out vec4 fragColor;
uniform sampler2D radiance;uniform sampler2D glare;
uniform vec2 stepSize;uniform float heatAmount;
void main(){
  vec3 g=texture(glare,uv).rgb*.227027;
  g+=(texture(glare,uv+stepSize*1.384615).rgb+texture(glare,uv-stepSize*1.384615).rgb)*.316216;
  g+=(texture(glare,uv+stepSize*3.230769).rgb+texture(glare,uv-stepSize*3.230769).rgb)*.070270;
  vec3 light=texture(radiance,uv).rgb+g*heatAmount*.68;
  fragColor=vec4(pow(1.-exp(-light*1.05),vec3(.94)),1.);
}`;

const geometryFragment=`#version 300 es
precision highp float;
in vec2 uv;
layout(location=0) out vec4 entry1;
layout(location=1) out vec4 exit1;
layout(location=2) out vec4 entry2;
layout(location=3) out vec4 exit2;
uniform int captureTangents;
uniform float cameraDistance;
void main(){
  vec2 film=(uv-vec2(.495,.475))*vec2(3.,1.)*3.75;
  float angle=.2094395;
  film=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*film;
  vec3 forward=normalize(vec3(0.,-.135,-1.));
  vec3 up=normalize(vec3(0.,1.,-.135));
  vec3 p=-forward*cameraDistance;
  vec3 v=normalize(forward*8.+vec3(film.x,0.,0.)+up*film.y);
  float h2=dot(cross(p,v),cross(p,v));
  float travelled=0., entryTravel=0.;
  const float rs=.46;
  bool inside=false;
  int hits=0;
  vec4 ti1=vec4(0.),to1=vec4(0.),ti2=vec4(0.),to2=vec4(0.);
  entry1=vec4(0.);exit1=vec4(0.);entry2=vec4(0.);exit2=vec4(0.);
  for(int i=0;i<420;i++){
    float r=length(p),rr=length(p.xz);
    bool inDisc=abs(p.y)<.13&&rr>.96&&rr<7.52;
    if(inDisc&&!inside){
      hits++;entryTravel=travelled;
      float brightness=mix(1.,.32,smoothstep(-.1,.5,v.z));
      if(hits==1){entry1=vec4(p,brightness);ti1=vec4(v,1.);}
      if(hits==2){entry2=vec4(p,brightness);ti2=vec4(v,1.);}
    }
    if(inside){
      if(hits==1){exit1=vec4(p,travelled-entryTravel);to1=vec4(v,1.);}
      if(hits==2){exit2=vec4(p,travelled-entryTravel);to2=vec4(v,1.);}
    }
    inside=inDisc;
    if(r<rs*1.01||travelled>18.||hits>2)break;
    float ds=clamp(r*.04,.012,.15);
    if(abs(p.y)<.20&&rr>.9&&rr<7.6)ds=.025;
    vec3 a=-1.5*rs*h2*p/pow(r,5.);
    p+=v*ds+a*(.5*ds*ds);
    vec3 a2=-1.5*rs*h2*p/pow(length(p),5.);
    v+=(a+a2)*(ds*.5);
    travelled+=ds;
  }
  if(captureTangents==1){entry1=ti1;exit1=to1;entry2=ti2;exit2=to2;}
}
`;
const vertexSource='#version 300 es\nin vec2 position;out vec2 uv;void main(){uv=position*.5+.5;gl_Position=vec4(position,0.,1.);}';
function link(fragmentSource){
  const p=track('Program',gl.createProgram());
  gl.attachShader(p,compile(gl.VERTEX_SHADER,vertexSource));
  gl.attachShader(p,compile(gl.FRAGMENT_SHADER,fragmentSource));
  gl.bindAttribLocation(p,0,'position');gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
  return p;
}
function cacheGeometry(w,h){
  gl.bindFramebuffer(gl.FRAMEBUFFER,geometryBuffer);
  for(let i=0;i<8;i++){
    gl.activeTexture(gl.TEXTURE1+i);gl.bindTexture(gl.TEXTURE_2D,geometryTextures[i]);
    if(w!==cachedWidth||h!==cachedHeight)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,null);
  }
  gl.useProgram(geometryProgram);
  gl.uniform1f(gl.getUniformLocation(geometryProgram,"cameraDistance"),cameraDistance);
  for(let pass=0;pass<2;pass++){
    for(let i=0;i<4;i++)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,geometryTextures[pass*4+i],0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1,gl.COLOR_ATTACHMENT2,gl.COLOR_ATTACHMENT3]);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('Geometry framebuffer incomplete');
    gl.uniform1i(gl.getUniformLocation(geometryProgram,'captureTangents'),pass);
    gl.drawArrays(gl.TRIANGLES,0,6);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(program);
  cachedWidth=w;cachedHeight=h;cachedCamera=cameraDistance;
}

function init(){
  resources.length=0;
  if(!gl){fallback();return;}
  try{
    if(!gl.getExtension('EXT_color_buffer_float'))throw new Error('Floating-point rendering not available');
    program=link(fragment);geometryProgram=link(geometryFragment);
    blurProgram=link(blurFragment);displayProgram=link(displayFragment);
    sceneBuffer=track('Framebuffer',gl.createFramebuffer());bloomBuffer=track('Framebuffer',gl.createFramebuffer());
    function postTexture(){
      const tex=track('Texture',gl.createTexture());gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      return tex;
    }
    gl.activeTexture(gl.TEXTURE9);sceneTexture=postTexture();gl.activeTexture(gl.TEXTURE10);bloomTexture=postTexture();
    postWidth=0;postHeight=0;
    gl.useProgram(blurProgram);gl.uniform1i(gl.getUniformLocation(blurProgram,'radiance'),9);
    gl.useProgram(displayProgram);gl.uniform1i(gl.getUniformLocation(displayProgram,'radiance'),9);gl.uniform1i(gl.getUniformLocation(displayProgram,'glare'),10);
    geometryBuffer=track('Framebuffer',gl.createFramebuffer());geometryTextures=[];
    gl.useProgram(program);
    for(let i=0;i<8;i++){
      const tex=track('Texture',gl.createTexture());geometryTextures.push(tex);
      gl.activeTexture(gl.TEXTURE1+i);gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.uniform1i(gl.getUniformLocation(program,['entry1','exit1','entry2','exit2','tangentIn1','tangentOut1','tangentIn2','tangentOut2'][i]),i+1);
    }
    const buffer=track('Buffer',gl.createBuffer());gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
    const position=gl.getAttribLocation(program,'position');gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
    const base=new Uint8Array(256*256),data=new Uint8Array(256*256*4);
    let seed=74103;
    for(let i=0;i<base.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;base[i]=seed>>>24;}
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const i=(y*256+x)*4;data[i]=base[y*256+x];data[i+1]=base[((y+17)&255)*256+((x+37)&255)];data[i+3]=255;
    }
    const texture=track('Texture',gl.createTexture());gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
    gl.uniform1i(gl.getUniformLocation(program,'noiseMap'),0);
    uTime=gl.getUniformLocation(program,'visualTime');uStrength=gl.getUniformLocation(program,'strength');uCamera=gl.getUniformLocation(program,'cameraDistance');uField=gl.getUniformLocation(program,'fieldAmount');uHeat=gl.getUniformLocation(program,'heatAmount');uPluck=gl.getUniformLocation(program,'pluckStart');
    gpuFence=null;cachedWidth=0;cachedHeight=0;cachedCamera=-1;canvas.width=1; // Rebuild cached rays after initialisation or context restoration.
    ready=true;
    Object.assign(canvas.dataset,{renderer:'3d-perspective-volumetric-disc',flowDirection:'front-right,rear-left,upper-right-to-left,lower-left-to-right'});
    draw();scene.classList.add('ready');scene.dataset.mode=running?'motion':'still';if(running)queueFrame();
  }catch(error){
    canvas.dataset.error=String(error.message);fallback();console.error('Start black hole:',error);
  }
}
function resizePost(w,h){
  if(w===postWidth&&h===postHeight)return;
  const targets=[[sceneTexture,sceneBuffer,9,w,h],[bloomTexture,bloomBuffer,10,Math.ceil(w/4),Math.ceil(h/4)]];
  for(const [tex,buffer,unit,tw,th] of targets){
    gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,tw,th,0,gl.RGBA,gl.HALF_FLOAT,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('HDR framebuffer incomplete');
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);postWidth=w;postHeight=h;
}
function displayFrame(w,h){
  const bw=Math.ceil(w/4),bh=Math.ceil(h/4);
  gl.bindFramebuffer(gl.FRAMEBUFFER,bloomBuffer);gl.viewport(0,0,bw,bh);gl.useProgram(blurProgram);
  gl.uniform2f(gl.getUniformLocation(blurProgram,'stepSize'),1.65/bw,0.);gl.drawArrays(gl.TRIANGLES,0,6);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.useProgram(displayProgram);
  gl.uniform2f(gl.getUniformLocation(displayProgram,'stepSize'),0.,1.65/bh);
  gl.uniform1f(gl.getUniformLocation(displayProgram,'heatAmount'),heatEnabled?1:0);gl.drawArrays(gl.TRIANGLES,0,6);
}
function draw(){
  const width=canvas.clientWidth,dpr=Math.min(Math.max(devicePixelRatio||1,1.5),2);
  const moving=introActive||Math.abs(cameraTarget-cameraDistance)>.002;
  const w=Math.max(1,Math.min(moving?960:1600,Math.round(width*dpr))),h=Math.max(1,Math.round(w/3));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);}
  if(w!==cachedWidth||h!==cachedHeight||Math.abs(cameraDistance-cachedCamera)>.0005)cacheGeometry(w,h);
  resizePost(w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,sceneBuffer);gl.viewport(0,0,w,h);gl.useProgram(program);
  gl.uniform1f(uField,fieldEnabled?1:0);gl.uniform1f(uHeat,heatEnabled?1:0);gl.uniform1f(uPluck,pluckTime);
  gl.uniform1f(uTime,time);gl.uniform1f(uStrength,strength);gl.uniform1f(uCamera,cameraDistance);gl.drawArrays(gl.TRIANGLES,0,6);
  displayFrame(w,h);
  gpuFence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
  canvas.dataset.frame=String(++frames);canvas.dataset.visualTime=time.toFixed(3);canvas.dataset.cameraDistance=cameraDistance.toFixed(3);canvas.dataset.cameraTarget=cameraTarget.toFixed(3);canvas.dataset.stringField=fieldEnabled?'on':'off';canvas.dataset.incandescence=heatEnabled?'on':'off';canvas.dataset.pluckTime=pluckTime.toFixed(3);
}
function render(now){
  raf=0;
  if(disposed||!ready||scene.dataset.mode!=='motion'||document.hidden||!visible)return;
  if(gpuFence){
    const status=gl.clientWaitSync(gpuFence,0,0);
    if(status===gl.TIMEOUT_EXPIRED){queueFrame();return;}
    gl.deleteSync(gpuFence);gpuFence=null;
  }
  const moving=introActive||Math.abs(cameraTarget-cameraDistance)>.002;
  if(moving&&now-lastDrawTime<33){queueFrame();return;}
  lastDrawTime=now;
  const dt=last?Math.min((now-last)/1000,.12):0;last=now;
  if(running)time+=dt*speed;
  if(introActive){
    if(!introStart)introStart=now;
    const p=Math.min(1,(now-introStart)/1900);
    const eased=p*p*p*(p*(p*6.-15.)+10.);
    cameraDistance=11.8+(9.1-11.8)*eased;
    if(p===1){introActive=false;cameraTarget=9.1;}
  }else if(Math.abs(cameraTarget-cameraDistance)>.001){
    cameraDistance+=(cameraTarget-cameraDistance)*(1.-Math.exp(-dt*7.));
  }else cameraDistance=cameraTarget;
  draw();sampleFrames++;
  if(now-sampleTime>1000){canvas.dataset.fps=(sampleFrames*1000/(now-sampleTime)).toFixed(1);sampleTime=now;sampleFrames=0;}
  if(running||introActive||Math.abs(cameraTarget-cameraDistance)>.001)queueFrame();
}
function moveCamera(value){
  introActive=false;cameraTarget=Math.max(6.3,Math.min(13.2,value));
  if(ready&&scene.dataset.mode==='motion')queueFrame();
}
on(root,'wheel',event=>{
  if(!ready||scene.dataset.mode!=='motion'||event.ctrlKey||event.target.closest('button,input,select,textarea'))return;
  const box=root.getBoundingClientRect();
  const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?box.height:1);
  if(!delta)return;
  // At either limit let the page scroll normally instead of trapping the wheel.
  if((delta>0&&cameraTarget<=6.3)||(delta<0&&cameraTarget>=13.2))return;
  event.preventDefault();
  if(introActive){introActive=false;cameraTarget=cameraDistance;}
  moveCamera(cameraTarget-Math.sign(delta)*Math.min(Math.abs(delta),80)*.0045);
},{passive:false});
on(canvas,'webglcontextlost',event=>{
  event.preventDefault();ready=false;stopFrame();scene.classList.remove('ready');
  canvas.dataset.renderer='original-image-fallback';
});
on(canvas,'webglcontextrestored',()=>{if(!disposed){init();if(!running)stopFrame();}});
const resize=new ResizeObserver(()=>{if(ready){stopFrame();queueFrame();}});resize.observe(canvas);
const intersection=new IntersectionObserver(entries=>{
  visible=entries[0].isIntersecting;stopFrame();if(visible&&ready)queueFrame();
});intersection.observe(root);
if(running){introSeen=true;init();}else scene.dataset.mode='still';
return()=>{
  disposed=true;stopFrame();events.abort();resize.disconnect();intersection.disconnect();
  if(gl){
    if(gpuFence)gl.deleteSync(gpuFence);
    for(const [kind,object] of resources)gl['delete'+kind](object);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  resources.length=0;
};
}
