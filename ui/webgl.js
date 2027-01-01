// Draws the faces of the model with WebGL2 into a canvas of its own; render() in draw.js copies it and draws the rest on top.
// Without WebGL2, or when it would only be emulated on the processor, render() draws the faces itself as before.
const GLR=(()=>{const how=(location.search.match(/[?&]draw=(\w+)/)||[])[1];if(how=='2d')return null;
const cv=document.createElement('canvas'),g=cv.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true,failIfMajorPerformanceCaveat:how!='webgl'});if(!g)return null;
const VS=`#version 300 es
in vec3 p;in float hue;uniform mat4 m;uniform vec3 size;uniform float side,near;out vec3 q;out float h;
void main(){vec3 s=(m*vec4(p.x*side,p.yz,1.)).xyz;q=vec3(s.xy,s.z*size.z);h=hue;gl_Position=vec4(s.x/size.x*2.-1.,1.-s.y/size.y*2.,-(s.z+near)/250.,1.);}`;
// the light comes from above on the left; every face has one brightness, as in the other way of drawing
const FS=`#version 300 es
precision highp float;in vec3 q;in float h;uniform vec3 dark,light;uniform float alpha;uniform int kind;out vec4 o;
const vec3 T[5]=vec3[5](vec3(72,64,160),vec3(150,62,150),vec3(214,84,96),vec3(244,150,66),vec3(255,226,120));
void main(){if(kind==2){o=vec4(dark/255.*alpha,alpha);return;}vec3 n=normalize(cross(dFdx(q),dFdy(q)));if(n.z<0.)n=-n;float l=clamp(dot(n,vec3(-.35,-.55,.75)),0.,1.);vec3 c=mix(dark,light,l);
if(kind==1){float u=clamp(h,0.,.99975)*4.;int i=int(u);c=mix(T[i],T[i+1],u-float(i))*(.62+.38*l);}o=vec4(c/255.*alpha,alpha);}`;
const prog=g.createProgram();for(const[t,s]of[[g.VERTEX_SHADER,VS],[g.FRAGMENT_SHADER,FS]]){const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS)){console.warn('WebGL:',g.getShaderInfoLog(o));return null;}g.attachShader(prog,o);}
g.bindAttribLocation(prog,0,'p');g.bindAttribLocation(prog,1,'hue');g.linkProgram(prog);if(!g.getProgramParameter(prog,g.LINK_STATUS))return null;g.useProgram(prog);
const U=Object.fromEntries(['m','size','side','near','dark','light','alpha','kind'].map(n=>[n,g.getUniformLocation(prog,n)])),buf=()=>g.createBuffer(),B={body:buf(),cap:[buf(),buf()],pos:[buf(),buf()],hue:[buf(),buf()],breast:buf(),areola:buf(),skin:buf(),lines:buf()},count={};
const index=(b,a)=>{g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,b);g.bufferData(g.ELEMENT_ARRAY_BUFFER,new Uint16Array(a),g.STATIC_DRAW);return a.length;},data=(b,a,u)=>{g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,a,u);};
count.skin=index(B.skin,T.filter(t=>Math.max(...t)>=NB).flat());count.lines=index(B.lines,E.filter(e=>Math.max(e[0],e[1])<NB).flatMap(e=>[e[0],e[1]]));
let bodyOf=null,areolaOf='',zOf=null,lost=false;cv.addEventListener('webglcontextlost',()=>{lost=true;setTimeout(draw,0);});
const tone={body:[[125,125,125],[215,215,215]],skin:[[112,110,128],[208,206,222]],breast:[[83,74,183],[214,211,250]],areola:[[15,110,86],[159,225,203]]};
const use=(b,hue)=>{g.bindBuffer(g.ARRAY_BUFFER,b);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,3,g.FLOAT,false,0,0);if(hue){g.bindBuffer(g.ARRAY_BUFFER,hue);g.enableVertexAttribArray(1);g.vertexAttribPointer(1,1,g.FLOAT,false,0,0);}else{g.disableVertexAttribArray(1);g.vertexAttrib1f(1,0);}};
const paint=(t,alpha,kind,near)=>{g.uniform3fv(U.dark,t[0]);g.uniform3fv(U.light,t[1]||t[0]);g.uniform1f(U.alpha,alpha);g.uniform1i(U.kind,kind);g.uniform1f(U.near,near);};
return{canvas:cv,ok:()=>!lost&&!g.isContextLost(),
// P: points of both sides; f: place of a model point on the screen [x,y,depth], which is affine, so four points give the matrix
faces(P,f,w,h,r,s,see,lines){const W=Math.round(w*r),Hh=Math.round(h*r);if(cv.width!=W||cv.height!=Hh){cv.width=W;cv.height=Hh;}
if(bodyOf!==body){bodyOf=body;data(B.body,new Float32Array(body.flatMap(([a,b,c,d])=>[...a,...b,...c,...a,...c,...d])),g.STATIC_DRAW);count.body=body.length*6;cap.forEach((c,i)=>{data(B.cap[i],new Float32Array(c.flat()),g.STATIC_DRAW);count.cap=c.length;});}
const marked=af!=1&&RZ&&$('arc').checked,key=marked+' '+ar0;if(zOf!==RZ||areolaOf!==key){zOf=RZ;areolaOf=key;const a=[],b=[];for(const t of T)if(Math.max(...t)<NB)(marked&&(RZ[t[0]]+RZ[t[1]]+RZ[t[2]])/3<ar0?a:b).push(...t);count.areola=index(B.areola,a);count.breast=index(B.breast,b);}
const o=f(0,0,0),x=f(1,0,0),y=f(0,1,0),z=f(0,0,1),col=v=>[v[0]-o[0],v[1]-o[1],v[2]-o[2],0];
g.viewport(0,0,W,Hh);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.depthMask(true);g.enable(g.CULL_FACE);g.cullFace(g.BACK);g.frontFace(g.CCW);g.disable(g.BLEND);g.uniformMatrix4fv(U.m,false,[...col(x),...col(y),...col(z),o[0],o[1],o[2],1]);g.uniform3f(U.size,w,h,s);g.uniform1f(U.side,1);
use(B.body);paint(tone.body,1,0,0);g.drawArrays(g.TRIANGLES,0,count.body);g.disable(g.CULL_FACE);for(const c of B.cap){use(c);g.drawArrays(g.TRIANGLE_FAN,0,count.cap);}g.enable(g.CULL_FACE);
const mirrored=[1,-1];P.forEach((p,k)=>{data(B.pos[k],Float32Array.from(p),g.DYNAMIC_DRAW);if(HUE){const a=new Float32Array(NN);for(let i=0;i<NB;i++)a[i]=HUE(k,[i,i,i]);data(B.hue[k],a,g.DYNAMIC_DRAW);}});
const each=fn=>mirrored.forEach((m,k)=>{g.uniform1f(U.side,m);g.frontFace(m>0?g.CCW:g.CW);use(B.pos[k],HUE?B.hue[k]:null);fn();}),tri=b=>{g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,B[b]);g.drawElements(g.TRIANGLES,count[b],g.UNSIGNED_SHORT,0);};
each(()=>{paint(tone.skin,1,0,.1);tri('skin');});
// seen through: the breast is a thin veil over the trunk, and its own front side hides the faces behind it
const veil=see?.2:1;if(see){g.colorMask(false,false,false,false);each(()=>{paint(tone.breast,1,0,.15);tri('breast');tri('areola');});g.colorMask(true,true,true,true);}
g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);each(()=>{for(const b of['breast','areola']){paint(tone[b],veil,HUE?1:0,.15);tri(b);}if(lines){paint([[60,52,137]],.13*veil,2,.25);g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,B.lines);g.drawElements(g.LINES,count.lines,g.UNSIGNED_SHORT,0);}});
return g.getError()==0;}};})();
let glWorks=!!GLR;
