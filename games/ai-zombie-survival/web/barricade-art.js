// Physical dress for the three authored 3.0 x 0.4 m defensive positions.
import {fixtureFrame} from './environment-interiors.js';

function plate(f,outline,front,back,paint,edge){
  // Convex sheet-metal or timber profile, including both visible sides.
  for(let i=1;i<outline.length-1;i++){
    const at=(p,z)=>[p[0],p[1],z],a=outline[0],b=outline[i],c=outline[i+1];
    f.triangle(at(a,front),at(b,front),at(c,front),paint);
    f.triangle(at(c,back),at(b,back),at(a,back),paint);
  }
  for(let i=0;i<outline.length;i++){
    const a=outline[i],b=outline[(i+1)%outline.length];
    f.face([a[0],a[1],back],[b[0],b[1],back],[b[0],b[1],front],[a[0],a[1],front],edge);
  }
}
function plank(f,x0,y0,x1,y1,z,width,wood){
  const dx=x1-x0,dy=y1-y0,len=Math.hypot(dx,dy),nx=-dy/len*width/2,ny=dx/len*width/2;
  plate(f,[[x0-nx,y0-ny],[x1-nx,y1-ny],[x1+nx,y1+ny],[x0+nx,y0+ny]],z+.024,z-.024,wood,'#635341');
}
function timberGate(f,condition){
  for(const x of [-1.27,1.23]){
    f.box(x,.072,0,.27,.144,.38,'#68695d');
    f.box(x,.64,-.042,.115,1.20,.11,'#7f6c50');
    f.box(x,.34,-.041,.127,.094,.124,'#676e61');
    f.box(x,1.12,-.041,.127,.067,.124,'#676e61');
  }
  plank(f,-1.42,.43,1.39,condition===2?.33:.44,.042,.19,'#978164');
  plank(f,-1.28,.34,.43,1.03,-.108,.15,'#71624e');
  if(condition<2)plank(f,-1.42,.93,1.44,condition===1?.85:.99,.046,.205,'#8c7457');
  else{
    plank(f,-1.42,.97,-.24,.85,.046,.201,'#8c7457');
    plank(f,-.11,.64,1.42,.90,.045,.177,'#837155');
  }
  plank(f,.42,1.02,1.25,.46,-.105,.117,'#7b7058');
  for(const x of [-1.26,1.22]){
    for(const y of [.42,.96])f.box(x,y,.076,.045,.045,.011,'#5f675e');
  }
  // A fragment of worn municipal hazard strip remains on the salvage rail.
  const offset=condition===2?.73:.34;
  for(let i=0;i<3;i++){
    const x=offset+i*.15;
    f.face([x,.37,.068],[x+.066,.37,.068],[x+.14,.49,.068],[x+.074,.49,.068],i===1?'#676d5d':'#b5a27a');
  }
}
function weldedGate(f,condition){
  const iron='#63716a',edge='#839085',rust='#84634e',top=condition===2?.96:condition===1?1.11:1.22;
  for(const x of [-1.37,1.37]){
    f.box(x,.080,0,.245,.160,.36,'#74776b');
    f.box(x,.70,-.034,.100,1.32,.10,iron);
    f.box(x,1.36,-.034,.118,.05,.122,edge);
    f.box(x,.19,-.034,.118,.14,.114,rust);
  }
  f.rod([-1.30,.29,0],[1.28,.29,0],.037,iron);
  f.rod([-1.30,1.22,0],[.42,1.21,0],.038,iron);
  f.rod([.42,1.21,0],[1.28,top,0],.038,iron);
  for(const x of [-1.30,1.28])f.rod([x,.27,0],[x,x<0?1.22:top,0],.037,iron);
  // An open welded lattice gives the defenders and viewer a sightline.
  for(let i=0;i<9;i++){
    const x=-1.15+i*.283;
    if(condition===2&&i===6)continue;
    const tip=1.18-Math.max(0,x-.42)*(1.21-top)/.86;
    f.rod([x,.30,.025],[x+(condition===2&&i===7?.08:0),tip,.025],.013,edge);
  }
  for(const y of [.51,.75,.98])f.rod([-1.29,y,.027],[1.23,Math.min(y,top-.055),.027],.012,edge);
  f.rod([-1.27,.30,-.045],[1.26,top-.025,-.045],.027,iron);
  for(const y of [.48,1.00])f.box(-1.32,y,.031,.15,.085,.12,rust);
  f.box(1.30,.83,.048,.23,.066,.070,'#8b8c77');
  f.box(-.72,.86,.040,.45,.22,.018,'#9f9475');
}
function flangeWheel(f,x,z,near){
  const y=.248,r=.239,normal=near?1:-1,front=z+normal*.037,back=z-normal*.045;
  for(let j=0;j<12;j++){
    const a=j*Math.PI/6,b=(j+1)*Math.PI/6;
    const point=(t,rad,depth)=>[x+Math.cos(t)*rad,y+Math.sin(t)*rad,depth];
    f.face(point(a,r,back),point(b,r,back),point(b,r,front),point(a,r,front),'#353c37');
    f.face(point(a,r,front),point(b,r,front),point(b,r*.58,front),point(a,r*.58,front),'#454b43');
    f.triangle(point(a,r*.58,front),point(b,r*.58,front),[x,y,front+normal*.014],'#7d8073');
  }
}
function vehicleFlank(f,condition){
  // A recovery crew has stood a crushed utility-van flank on its hubs. Its
  // surviving door, wheel arches and A-pillar keep the donor vehicle readable
  // inside the authoritative 40 cm deep position.
  const paint='#879489',dark='#505f5a',lip='#68796f';
  const z=.075,rail=-.093;
  f.box(0,.221,-.08,2.75,.14,.12,'#525d56');
  for(const x of [-.91,.92]){
    flangeWheel(f,x,.127,true);flangeWheel(f,x,-.120,false);
    f.box(x,.23,-.02,.16,.11,.30,'#656c60');
  }
  for(const [x0,x1] of [[-1.42,-1.175],[-.646,.657],[1.19,1.42]]){
    plate(f,[[x0,.31],[x1,.31],[x1,.71],[x0,.72]],z,rail,paint,lip);
  }
  // Curved arch shoulders expose the wheels instead of painting circles on a box.
  for(const x of [-.91,.92])for(let j=0;j<8;j++){
    const a=j*Math.PI/8,b=(j+1)*Math.PI/8,r=.277;
    const px=t=>x+Math.cos(t)*r,py=t=>.267+Math.sin(t)*r;
    plate(f,[[px(b),py(b)],[px(a),py(a)],[px(a),.711],[px(b),.711]],z,rail,paint,lip);
  }
  const roof=condition===2?.99:condition===1?1.10:1.18;
  plate(f,[[-1.43,.70],[1.43,.70],[1.34,.79],[-1.35,.825]],z,rail,dark,lip);
  plate(f,[[-1.33,.80],[-.99,.81],[-.91,roof],[-1.18,roof-.028]],z,rail,paint,lip);
  plate(f,[[-.91,roof-.071],[.47,roof-.072],[.68,roof-.13],[.49,roof+.009],[-.91,roof+.017]],z,rail,paint,lip);
  plate(f,[[.43,roof-.072],[.55,roof-.055],[1.0,.78],[.86,.79]],z,rail,lip,lip);
  if(condition<2)plate(f,[[-.21,.80],[-.13,.80],[-.13,roof-.052],[-.19,roof-.052]],z,rail,lip,lip);
  f.face([-.89,.82,rail],[-.68,.82,rail],[-.47,roof-.09,rail],[-.88,roof-.08,rail],'#788e89');
  f.box(-.13,.67,.088,.14,.026,.035,'#40514b');
  f.box(-.11,.50,.083,.02,.33,.013,dark);
  f.box(1.345,.65,.060,.13,.089,.19,'#b6b29a');
  f.box(-1.37,.63,.064,.08,.12,.17,'#947565');
  for(const x of [-1.05,.98])f.rod([x,.10,-.17],[x-.10,.73,-.083],.019,'#667168');
  if(condition>0)f.face([-.47,.37,.082],[-.21,.40,.082],[-.14,.63,.082],[-.35,.58,.082],'#8e7964');
}
export function drawBarricade(mesh,bar,state){
  if(!bar||!(bar.hp>0)||!(bar.maxHp>0))return;
  const ratio=bar.hp/bar.maxHp,condition=ratio<.36?2:ratio<.70?1:0;
  const f=fixtureFrame(mesh,bar.x,bar.y,bar.angle);
  if(bar.material==='vehicle')vehicleFlank(f,condition);
  else if(bar.material==='metal')weldedGate(f,condition);
  else timberGate(f,condition);
}
