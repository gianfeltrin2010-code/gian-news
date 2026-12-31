/* Wärmebild des Tages: jede Rubrik ist eine Wärmequelle, ihre Grösse zeigt, wie viel dort läuft */
const VS='attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FS=`precision mediump float;uniform vec2 R;uniform float T;uniform vec3 B[6];uniform float L;uniform float S;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R.x;vec2 q=p+(vec2(n(p*5./S+T*.22),n(p*5./S+9.-T*.19))-.5)*.11*S;float f=0.;for(int i=0;i<6;i++){vec2 d=q-B[i].xy;f+=B[i].z*B[i].z/(dot(d,d)+.0009);}
f=f/(1.+f);f+=(n(p*11./S-T*.3)-.5)*.05*f;vec3 c=mix(vec3(.13,.03,.2),vec3(.36,.05,.45),smoothstep(.16,.36,f));c=mix(c,vec3(.74,.09,.38),smoothstep(.32,.5,f));c=mix(c,vec3(1.,.3,.17),smoothstep(.47,.64,f));c=mix(c,vec3(1.,.64,.16),smoothstep(.63,.8,f));c=mix(c,vec3(1.,.94,.74),smoothstep(.8,.97,f));
float a=smoothstep(mix(.1,.3,L),mix(.36,.44,L),f);gl_FragColor=vec4(c*a,a);}`;
export function field(cv,blobs,light){const box=cv.parentElement,gl=cv.getContext('webgl',{alpha:true,antialias:false,powerPreference:'low-power',premultipliedAlpha:true});if(!gl){box.classList.add('nogl')}
 let u={};if(gl){const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);return x},pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);gl.useProgram(pr);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const a=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);for(const k of ['R','T','B','L','S'])u[k]=gl.getUniformLocation(pr,k)}
 let W=0,H=0,raf=0,last=0,on=true,dead=false,t0=performance.now(),px=0,py=0;const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const size=()=>{W=box.clientWidth;H=box.clientHeight;const k=W>900?.3:.42;cv.width=Math.round(W*k);cv.height=Math.round(H*k);gl?.viewport(0,0,cv.width,cv.height)};size();
 const buf=new Float32Array(18);
 const frame=now=>{raf=0;if(dead)return;if(on&&!calm)raf=requestAnimationFrame(frame);if(now-last<30&&!calm)return;last=now;const T=(now-t0)/1000,grow=calm?1:1-Math.pow(1-Math.min(1,T/1.1),3);
  blobs.forEach((b,i)=>{const x=(b.x+Math.sin(T*b.f+i*2.1)*.022)*W+px*b.r*30,y=(b.y+Math.cos(T*b.f*.8+i*1.7)*.02)*H+py*b.r*30;b.el.style.transform=`translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;buf[i*3]=x/W;buf[i*3+1]=y/W;buf[i*3+2]=b.r*grow*(W>900?.42:1)*(1+Math.sin(T*1.3+i)*.03)});
  if(gl){gl.uniform2f(u.R,cv.width,cv.height);gl.uniform1f(u.T,T);gl.uniform1f(u.L,light?1:0);gl.uniform1f(u.S,W>900?.45:1);gl.uniform3fv(u.B,buf);gl.drawArrays(gl.TRIANGLES,0,3)}};
 const run=()=>{if(!raf&&!dead)raf=requestAnimationFrame(frame)};
 const io=new IntersectionObserver(e=>{on=e[0].isIntersecting&&!document.hidden;if(on)run()}),vis=()=>{on=!document.hidden&&box.getBoundingClientRect().bottom>0;if(on)run()},mv=e=>{const r=box.getBoundingClientRect();px=(e.clientX-r.left)/r.width-.5;py=(e.clientY-r.top)/r.height-.5};io.observe(box);document.addEventListener('visibilitychange',vis);const ro=new ResizeObserver(()=>{size();run()});ro.observe(box);if(matchMedia('(hover:hover)').matches)box.addEventListener('pointermove',mv);frame(performance.now());
 return()=>{dead=true;cancelAnimationFrame(raf);io.disconnect();ro.disconnect();document.removeEventListener('visibilitychange',vis);gl?.getExtension('WEBGL_lose_context')?.loseContext()}}
