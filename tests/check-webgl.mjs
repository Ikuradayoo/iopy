// Draws the same states with WebGL and with the older way (Canvas) in one page and compares the pictures and the time.
//   node tests/check-webgl.mjs [file for a sheet of both pictures]
import fs from 'node:fs';
import { withPage } from './compare-pages.mjs';
const T = `(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms));while(!SDONE)await wait(50);if(!GLR)return JSON.stringify({none:true});const g=GLR.canvas.getContext('webgl2'),e=g.getExtension('WEBGL_debug_renderer_info'),card=e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):'?',c=$('c'),out=[],sheet=document.createElement('canvas'),k=.5,cols=6;
const shots=[],snap=()=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;const q=document.createElement('canvas');q.width=c.width;q.height=c.height;q.getContext('2d').drawImage(c,0,0);return[d,q];};
const both=name=>{glWorks=true;draw();if(!glWorks)throw new Error('WebGL did not draw: '+name);const[a,A]=snap();glWorks=false;draw();const[b,B]=snap();glWorks=true;let edge=0,on=0,sum=0,far=0;for(let i=0;i<a.length;i+=4){const p=a[i+3]>127,q=b[i+3]>127;if(p!=q)edge++;if(p&&q){on++;const d=(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]))/3;sum+=d;if(d>40)far++;}}out.push({name,on,edge,mean:sum/on,far});shots.push([name,A,B]);};
const look=(y,p)=>{yaw=y*PI/180;pit=p*PI/180;};
look(35,17);both('standard');look(0,0);both('front');look(90,0);both('side');look(180,0);both('back');look(0,90);both('above');look(20,-50);both('below');look(35,17);zm=2.4;both('near');zm=1;$('mh').click();both('no lines');$('mh').click();$('arc').click();both('no green');$('arc').click();$('gh').click();both('outline');$('gh').click();
$('sl').click();$('sg').click();both('seen through');look(0,0);both('seen through, front');$('sl').click();$('sg').click();look(35,17);
await chestModel.set({q:40,p:20});both('leaning');await chestModel.preset('下垂型');await chestModel.set({q:0,p:0,v:2500});both('large');await chestModel.reset();await chestModel.move('run');EX.play=false;for(const u of[.1,.6]){EX.u=u;const old=draw;EX.paint();both('run '+u);}EX.g&&$('xx').click();
// time of one drawing, forced to finish by reading one pixel
const time=(w,n)=>{glWorks=w;const t=performance.now();for(let i=0;i<n;i++){yaw+=.02;draw();c.getContext('2d').getImageData(0,0,1,1);}return(performance.now()-t)/n;};time(true,10);const ms=[time(true,60),time(false,12)];glWorks=true;
// losing the graphics card in the middle must not leave an empty picture
g.getExtension('WEBGL_lose_context').loseContext();await wait(200);draw();const[d]=snap();let drawn=0;for(let i=3;i<d.length;i+=4)if(d[i])drawn++;const after=!glWorks&&drawn>5000;
sheet.width=c.width*k*cols;const rows=Math.ceil(shots.length*2/cols);sheet.height=c.height*k*rows;const x=sheet.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,sheet.width,sheet.height);shots.flatMap(([n,A,B])=>[[n+' WebGL',A],[n+' Canvas',B]]).forEach(([n,q],i)=>{const X=(i%cols)*c.width*k,Y=Math.floor(i/cols)*c.height*k;x.drawImage(q,X,Y,c.width*k,c.height*k);x.fillStyle='#c00';x.font='13px sans-serif';x.fillText(n,X+5,Y+c.height*k-6);});
return JSON.stringify({card,out,ms,after,png:sheet.toDataURL()});})()`;
const r = JSON.parse(await withPage('docs/index.html?draw=webgl', T)); if (r.none) { console.log('no WebGL2 in this browser'); process.exit(1); }
console.log(r.card); let bad = 0;
for (const o of r.out) { const ok = o.edge / o.on < 0.02 && o.mean < 9 && o.far / o.on < 0.02; if (!ok) bad++; console.log(ok ? 'ok    ' : 'DIFFERS', o.name.padEnd(20), 'outline', (100 * o.edge / o.on).toFixed(2) + ' %', '| colour', o.mean.toFixed(1), 'of 255 on average | clearly different', (100 * o.far / o.on).toFixed(2) + ' %'); }
console.log('one drawing: WebGL', r.ms[0].toFixed(1), 'ms, Canvas', r.ms[1].toFixed(1), 'ms'); if (!r.after) { bad++; console.log('FAILED after losing the graphics card'); }
// without permission for an emulated WebGL the page must still draw, one way or the other
const plain = JSON.parse(await withPage('docs/index.html', `(async()=>{while(!SDONE)await new Promise(r=>setTimeout(r,50));const d=$('c').getContext('2d').getImageData(0,0,$('c').width,$('c').height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i])n++;return JSON.stringify([n,$('sp').textContent]);})()`)), two = JSON.parse(await withPage('docs/index.html?draw=2d', `(async()=>{while(!SDONE)await new Promise(r=>setTimeout(r,50));return JSON.stringify($('sp').textContent);})()`));
console.log('normal page:', plain[1], '| ?draw=2d:', two); if (plain[0] < 5000 || !/Canvas/.test(two)) bad++;
if (process.argv[2]) fs.writeFileSync(process.argv[2], Buffer.from(r.png.split(',')[1], 'base64')); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
