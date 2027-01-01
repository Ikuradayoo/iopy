// The grid of points: rings around the tip (0..M) and the surrounding skin (M+1..MX). Used by the engine and by the screen.
export const M=22,JM=66,H=Math.hypot,PI=Math.PI;
export const KO=8,MX=M+KO,cn=[1],st=[0],nd=[[0,0]],T=[],em=new Map();
for(let i=1;i<=MX;i++){st.push(nd.length);cn.push(Math.min(6*i,JM));for(let j=0;j<cn[i];j++)nd.push([i,j/cn[i]]);}
export const NN=nd.length,FR=st[M],NB=FR+JM,FX=st[MX],wa=s=>2*PI*s-.55*Math.sin(2*PI*s);
for(let j=0;j<6;j++)T.push([0,1+j,1+(j+1)%6]);
for(let i=1;i<MX;i++){const n=cn[i],m=cn[i+1];let p=0,q=0;while(p<n||q<m){const u=st[i]+p%n,v=st[i+1]+q%m;if(p>=n||(q<m&&(q+1)/m<=(p+1)/n+(i%2?0:1e-9))){T.push([u,v,st[i+1]+(q+1)%m]);q++;}else{T.push([u,v,st[i]+(p+1)%n]);p++;}}}
T.forEach((t,k)=>[[0,1],[1,2],[2,0]].forEach(([u,v])=>{const x=Math.min(t[u],t[v]),y=Math.max(t[u],t[v]),c=x*NN+y;em.has(c)?em.get(c).push(k):em.set(c,[x,y,k]);}));
export const E=[...em.values()],NT=T.length,NE=E.length,TF=Int32Array.from(T.flat());
// volume enclosed by the triangles
export const vol=P=>{let s=0;for(let t=0;t<NT*3;t+=3){const i=TF[t]*3,j=TF[t+1]*3,k=TF[t+2]*3;s+=P[i]*(P[j+1]*P[k+2]-P[j+2]*P[k+1])+P[i+1]*(P[j+2]*P[k]-P[j]*P[k+2])+P[i+2]*(P[j]*P[k+1]-P[j+1]*P[k]);}return s/6;};
