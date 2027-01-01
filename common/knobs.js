// The simple controls: every knob is a change from a starting shape (usually a preset), from -1 to 1, and moves several inputs.
// How far each input goes is an assumption, chosen by the change it makes at the average shape.
export const KNOBS=[
{id:'size',label:'大きさ',left:'小さい',right:'大きい'},
{id:'spread',label:'開き具合',left:'内寄り',right:'外向き'},
{id:'soft',label:'柔らかさ',left:'しっかり',right:'柔らかい'},
{id:'lift',label:'ハリ',left:'下がり気味',right:'上向き'},
{id:'top',label:'上のふくらみ',left:'すっきり',right:'ふっくら'},
{id:'point',label:'形',left:'丸い',right:'とがった'}];
export const KNOB_INPUTS=['v','r','d','C','W','e','J','S','G','x','U','B','A','K','T'];
// base: the 39 inputs of the starting shape; k: position of the knobs; items: params.json items, for the limits
export const applyKnobs=(base,k,items)=>{const o={...base},pow=(b,x)=>Math.exp(x*Math.log(b)),g=i=>k[i]||0,s=g('size'),f=pow(s>0?3:2,s),l=g('lift'),p=g('point');
if(s){o.v*=f;o.r*=Math.pow(f,.143);}
o.d+=3*g('spread');o.C+=25*g('spread');o.W+=1.5*g('spread');
o.e*=pow(2.2,-g('soft'));o.J*=pow(1.6,-g('soft'));
if(l>0){o.S+=25*l;o.G+=l;}else{o.S+=40*l;o.G*=pow(4,l);o.x-=20*l;}
o.U-=2*g('top');o.B+=27*g('top');
o.A+=25*p;o.K+=4*p;if(p>0)o.T-=1.2*p;
for(const i of items)if(KNOB_INPUTS.includes(i.id))o[i.id]=Math.max(i.min,Math.min(i.max,o[i.id]));
return o;};
