// The trunk: a table of rounded cross sections. fn is 1 on its surface and larger outside; frontZ is the front of the chest.
export const TZ0=-95,TDZ=.25,TN=520,tA=new Float64Array(TN),tC=new Float64Array(TN),tB=new Float64Array(TN),tP=new Float64Array(TN);
export const fn=(x,y,z)=>{let u=(z-TZ0)/TDZ;u=u<0?0:u>TN-2?TN-2:u;const i=u|0,f=u-i,e=1-f,p=e*tP[i]+f*tP[i+1],X=Math.abs(x)/(e*tA[i]+f*tA[i+1]),Y=Math.abs(y-e*tC[i]-f*tC[i+1])/(e*tB[i]+f*tB[i+1]);return Math.pow(Math.pow(X,p)+Math.pow(Y,p),2/p);};
export const frontZ=(x,z)=>{const u=Math.max(0,Math.min(TN-2,(z-TZ0)/TDZ)),i=u|0,f=u-i,e=1-f,p=e*tP[i]+f*tP[i+1],X=Math.min(1,Math.abs(x)/(e*tA[i]+f*tA[i+1]));return e*tC[i]+f*tC[i+1]+(e*tB[i]+f*tB[i+1])*Math.pow(1-Math.pow(X,p),1/p);};
