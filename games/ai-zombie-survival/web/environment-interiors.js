// Original architectural fixtures for the municipal waterfront. Local coordinates
// are metres: x runs across the work surface and +z faces the person using it.
const metal = '#4f5957', steel = '#7e8580', zinc = '#a3a69a', iron = '#303a39';
const oak = '#8e7254', chalk = '#dbd2b7', enamel = '#547775';
const colorValue = color => Array.isArray(color) ? color : [1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255);
const vector = (a,b) => a.map((v,i)=>v-b[i]);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

export function fixtureFrame(mesh,x,z,yaw=0){
  const cs=Math.cos(yaw),sn=Math.sin(yaw);
  const point=([u,y,v])=>[x+u*cs+v*sn,y,z-u*sn+v*cs];
  function triangle(a,b,c,color){
    const p=point(a),q=point(b),r=point(c),n=cross(vector(q,p),vector(r,p)),length=Math.hypot(...n);
    if(length>1e-8)mesh.tri(p,q,r,n.map(v=>v/length),colorValue(color));
  }
  return {
    point,triangle,
    face(a,b,c,d,color){triangle(a,b,c,color);triangle(a,c,d,color);},
    box(u,y,v,w,h,d,color,turn=0){mesh.box(...point([u,y,v]),w,h,d,color,yaw+turn);},
    tube(u,y,v,r,h,color,sides=8){mesh.cylinder(...point([u,y,v]),r,h,color,sides);},
    rod(a,b,r,color){
      const p=point(a),q=point(b),delta=vector(q,p);
      if(Math.abs(delta[1])<.031){
        const length=Math.hypot(delta[0],delta[2]);
        if(length>.001)mesh.box((p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2,length,r*1.64,r*1.64,color,-Math.atan2(delta[2],delta[0]));
      }else mesh.bone(p,q,r,color);
    },
    child(u,v,turn=0){const pos=point([u,0,v]);return fixtureFrame(mesh,pos[0],pos[2],yaw+turn);}
  };
}

// A hand-drawn single-stroke signwriter's alphabet. Marks are planar paint on a
// physical fascia, without a texture atlas, billboarding or an emissive overlay.
const strokes={
 A:'06 20 46|14 34', B:'06 00 30 41 42 33 03|33 44 45 36 06',
 C:'41 30 10 01 05 16 36 45', D:'06 00 20 41 45 26 06',
 E:'40 00 06 46|03 33', F:'06 00 40|03 33', G:'41 30 10 01 05 16 36 45 43 23',
 H:'00 06|40 46|03 43', I:'00 40|20 26|06 46', J:'10 40 45 36 16 05',
 K:'00 06|40 03 46', L:'00 06 46', M:'06 00 23 40 46', N:'06 00 46 40',
 O:'10 30 41 45 36 16 05 01 10', P:'06 00 30 41 42 33 03',
 Q:'10 30 41 45 36 16 05 01 10|24 46', R:'06 00 30 41 42 33 03|23 46',
 S:'41 30 10 01 02 13 33 44 45 36 16 05', T:'00 40|20 26',
 U:'00 05 16 36 45 40', V:'00 26 40', W:'00 16 23 36 40', X:'00 46|40 06',
 Y:'00 23 40|23 26', Z:'00 40 06 46',
 0:'10 30 41 45 36 16 05 01 10',1:'02 20 26|06 46',2:'01 10 30 41 42 06 46',
 3:'00 30 41 42 33 23|33 44 45 36 06',4:'35 30 04 44|34 36',5:'40 00 03 33 44 45 36 06',
 6:'40 10 01 05 16 36 45 44 33 03',7:'00 40 16',8:'10 30 41 42 33 13 02 01 10|13 04 05 16 36 45 44 33',
 9:'43 13 02 01 10 30 41 45 36 06','-':'13 33'
};
const letters=Object.fromEntries(Object.entries(strokes).map(([letter,paths])=>[letter,paths.split('|').map(path=>path.split(' ').map(pair=>[+pair[0],6-(+pair[1])]))]));
export function paintLegend(frame,text,cx,y,z,height,maxWidth,color=chalk){
  const unit=Math.min(height/6,maxWidth/Math.max(1,text.length*5.5-1.5)),halfStroke=unit*.43;
  let cursor=cx-(text.length*5.5-1.5)*unit/2;
  for(const letter of text){
    for(const path of letters[letter]||[]){
      for(let i=1;i<path.length;i++){
        const a=path[i-1],b=path[i],x0=cursor+a[0]*unit,x1=cursor+b[0]*unit,y0=y+a[1]*unit,y1=y+b[1]*unit;
        const dx=x1-x0,dy=y1-y0,length=Math.hypot(dx,dy);
        if(!length)continue;
        const nx=-dy/length*halfStroke,ny=dx/length*halfStroke;
        frame.face([x0-nx,y0-ny,z],[x1-nx,y1-ny,z],[x1+nx,y1+ny,z],[x0+nx,y0+ny,z],color);
      }
    }
    cursor+=5.5*unit;
  }
}

function cushion(f,x,y,z,w,h,d,cloth){
  // Chamfered and tucked at the four corners, with a slightly rounded top.
  const corner=Math.min(w,d)*.12;
  const contour=[[-w/2+corner,-d/2],[-w/2,-d/2+corner],[-w/2,d/2-corner],[-w/2+corner,d/2],
    [w/2-corner,d/2],[w/2,d/2-corner],[w/2,-d/2+corner],[w/2-corner,-d/2]];
  for(let i=0;i<contour.length;i++){
    const a=contour[i],b=contour[(i+1)%contour.length],point=(p,level,scale)=>[x+p[0]*scale,y+h*level,z+p[1]*scale];
    f.face(point(b,0,.90),point(a,0,.90),point(a,.45,1),point(b,.45,1),cloth);
    f.face(point(b,.45,1),point(a,.45,1),point(a,1,.92),point(b,1,.92),cloth);
    f.triangle([x,y+h*1.07,z],point(a,1,.92),point(b,1,.92),cloth);
  }
}
function legs(f,w,d,height,color){
  for(const u of [-w/2,w/2])for(const v of [-d/2,d/2])f.box(u,.09+height/2,v,.045,height,.045,color);
}
function campBed(f,medical){
  const top=medical?.62:.49;
  for(const u of [-.39,.39]){
    f.rod([u,top,-.91],[u,top,.91],.035,metal);
    for(const v of [-.65,.65]){
      f.rod([u,top,v],[u*.76,.10,v+(v>0?-.14:.14)],.030,steel);
      f.box(u*.76,.105,v+(v>0?-.14:.14),.10,.045,.10,iron);
    }
  }
  cushion(f,0,top,-.01,.77,.105,1.76,medical?'#c9c4b0':'#777c66');
  cushion(f,.025,top+.11,-.58,.55,.095,.35,medical?'#dad4c2':'#b0a58e');
  const hem=top+.212;
  f.face([-.39,hem,-.18],[-.39,hem,.80],[.39,hem,.80],[.39,hem,-.18],medical?'#819b99':'#8b7761');
  f.face([-.39,hem,-.18],[.39,hem,-.18],[.42,hem-.12,-.16],[-.40,hem-.12,-.17],medical?'#697e7c':'#796853');
  for(const side of [-1,1])f.face([side*.39,hem,-.17],[side*.39,hem,.80],[side*.42,hem-.16,.77],[side*.42,hem-.14,-.14],medical?'#718986':'#766650');
  if(medical){
    for(const u of [-.46,.46])f.rod([u,top+.03,.75],[u,top+.28,.75],.022,steel);
    f.rod([-.46,top+.28,.75],[.46,top+.28,.75],.024,steel);
  }
}
function infusionStand(f){
  f.tube(0,1.12,0,.022,2.02,zinc,6);
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3;
    f.rod([0,.18,0],[Math.cos(a)*.26,.13,Math.sin(a)*.26],.022,metal);
  }
  f.rod([-.16,2.11,0],[.17,2.11,0],.018,zinc);
  f.box(.14,1.91,0,.15,.26,.065,'#b6c9be');
  f.box(.14,1.825,.036,.11,.05,.008,'#8f9e91');
  f.rod([.14,1.78,0],[.10,.74,.05],.009,'#899c8e');
}
function openCarton(f,x,y,z,w=.39,h=.26,d=.32){
  const paper='#9b8466',edge='#b39e7e';
  f.box(x,y+.013,z,w,.026,d,'#6a5a49');
  f.box(x-w/2,y+h/2,z,.016,h,d,paper);f.box(x+w/2,y+h/2,z,.016,h,d,paper);
  f.box(x,y+h/2,z-d/2,w,h,.018,paper);
  f.box(x,y+h*.36,z+d/2,w,h*.72,.018,paper);
  f.face([x-w/2,y+h,z-d/2],[x+w/2,y+h,z-d/2],[x+w/2,y+h+.029,z-d/2-.091],[x-w/2,y+h+.029,z-d/2-.09],edge);
}
function stackRack(f,shelfWidth,market){
  const depth=market?.44:.61,top=market?1.62:1.74;
  const width=shelfWidth;
  for(const u of [-width/2,width/2])for(const v of [-depth*.43,depth*.43])f.box(u,(top+.09)/2,v,.041,top-.09,.041,market?steel:metal);
  f.rod([-width/2,.23,-depth*.44],[width/2,top,-depth*.44],.019,metal);
  for(let j=0;j<3;j++){
    const y=.30+j*(top-.39)/2;
    f.box(0,y,0,width+.06,.044,depth,market?'#aaa99a':oak);
    f.box(0,y-.035,depth/2,width+.06,.074,.021,market?'#9a8a69':metal);
    if(market){
      if(j!==1)openCarton(f,-width*.27+j*.08,y+.025,-.015,.32,.17,.27);
      if(j===1){
        for(let i=0;i<3;i++){
          const xx=width*.09+i*.16;
          f.tube(xx,y+.119,0,.055,.19,'#828b7b',8);
          f.tube(xx,y+.206,0,.055,.012,zinc,8);
        }
      }
    }else if(j<2)openCarton(f,width*(j===0?-.24:.26),y+.026,0,.48,.28,.42);
  }
}
function workBench(f,width){
  f.box(0,.91,0,width,.10,.57,oak);
  legs(f,width-.15,.40,.76,metal);
  f.box(0,.32,-.025,width-.08,.05,.45,'#756449');
  f.box(-width*.29,1.055,.02,.30,.16,.20,'#526a68');
  f.box(-width*.29,1.159,.024,.32,.052,.23,zinc);
  f.rod([-width*.29,.998,.09],[-width*.29,.99,.29],.022,iron);
  f.box(width*.19,.992,0,.42,.07,.25,'#715f48');
  // Hanging spanners and a coiled line on a shadow board attached to the worktop.
  f.box(0,1.45,-.27,width*.90,.82,.067,'#6b6555');
  for(let i=0;i<4;i++){
    const u=-width*.32+i*.20,lower=1.24+(i%2)*.07;
    f.rod([u,lower,-.215],[u+.035,1.64,-.215],.023,steel);
    f.rod([u+.035,1.64,-.215],[u-.015,1.70,-.215],.018,zinc);
    f.rod([u+.035,1.64,-.215],[u+.085,1.69,-.215],.018,zinc);
  }
}
function counter(f,width,service){
  const base=service?enamel:'#736349';
  f.box(0,.57,-.04,width,.88,.58,base);
  f.box(0,1.045,0,width+.10,.075,.70,service?zinc:'#afa58b');
  f.box(0,.185,.256,width*.98,.12,.021,iron);
  for(const u of [-width*.25,width*.25]){
    f.box(u,.62,.26,width*.43,.61,.026,service?'#6b827c':'#857358');
    f.box(u+width*.09,.79,.28,.095,.027,.029,steel);
  }
  f.box(width*.17,1.12,0,.30,.065,.23,iron);
  f.rod([width*.17,1.13,0],[width*.17,1.28,-.026],.026,metal);
  f.box(width*.17,1.38,-.04,.34,.22,.065,'#555d55');
  f.box(width*.17,1.38,-.003,.26,.15,.012,'#222e2d');
}
function lockers(f){
  f.box(0,1.02,-.05,1.50,1.84,.39,'#707b78');
  for(let i=0;i<3;i++){
    const u=(i-1)*.49;
    f.box(u,1.04,.155,.455,1.70,.032,'#83908a');
    for(let j=0;j<3;j++)f.box(u,1.68-j*.06,.174,.24,.023,.008,'#424f4d');
    f.box(u+.155,1.05,.189,.028,.11,.038,steel);
    f.box(u,1.45,.176,.13,.064,.009,'#c4beab');
  }
}
function seat(f){
  for(const u of [-.20,.20])for(const v of [-.17,.17])f.rod([u*.82,.56,v],[u,.10,v*1.18],.026,metal);
  cushion(f,0,.52,-.015,.49,.09,.45,'#7e7562');
  for(const u of [-.19,.19])f.rod([u,.48,-.15],[u,.98,-.23],.025,metal);
  f.box(0,.91,-.22,.45,.23,.071,'#8f836a');
}
function sofa(f){
  for(const u of [-.71,.71])for(const v of [-.24,.24])f.box(u,.19,v,.075,.21,.075,'#584b3b');
  f.box(0,.34,0,1.72,.21,.72,'#716457');
  cushion(f,-.42,.43,.05,.77,.17,.57,'#9b8c75');cushion(f,.38,.43,.06,.76,.16,.57,'#968770');
  cushion(f,0,.49,-.29,1.65,.46,.21,'#887b69');
  for(const u of [-.83,.83])cushion(f,u,.42,0,.17,.26,.69,'#837762');
}
function pipeValve(f,u,y,v,r){
  let previous=[u+r,y,v];
  for(let i=1;i<=12;i++){
    const angle=i*Math.PI/6,next=[u+Math.cos(angle)*r,y+Math.sin(angle)*r,v];
    f.rod(previous,next,.018,'#975f47');previous=next;
  }
  for(let i=0;i<3;i++){const a=i*Math.PI*2/3;f.rod([u,y,v],[u+Math.cos(a)*r,y+Math.sin(a)*r,v],.013,'#805844');}
}
function drum(f,u,v,color){
  f.tube(u,.51,v,.25,.82,color,12);
  for(const y of [.12,.34,.69,.92])f.tube(u,y,v,.263,.025,metal,12);
  f.tube(u+.13,.942,v,.034,.020,'#3c4441',7);
}

export function furnishGroundFloor(mesh,b){
  const halfW=b.w/2,halfD=b.h/2;
  const left=fixtureFrame(mesh,b.x-halfW+.56,b.y,Math.PI/2);
  const right=fixtureFrame(mesh,b.x+halfW-.57,b.y,-Math.PI/2);
  const rear=fixtureFrame(mesh,b.x,b.y-halfD+.25);
  // The real loot points straddle x=0 at z=+.3. The southern doorway and
  // this entire central corridor remain free of furniture in every footprint.
  if(b.kind==='hospital'){
    campBed(fixtureFrame(mesh,b.x-halfW+.98,b.y-.34),true);
    infusionStand(fixtureFrame(mesh,b.x-halfW+.50,b.y-1.38));
    counter(right.child(.10,0),1.90,true);
    rear.box(0,1.50,0,b.w-.50,.38,.032,'#7b9c96');
    rear.box(0,1.47,.027,.16,.55,.032,'#cfcebc');
    rear.box(0,1.47,.032,.54,.15,.024,'#cfcebc');
    rear.box(-halfW+1.12,1.10,.04,.80,.54,.14,'#a3b4a7');
    paintLegend(rear,'TRIAGE',halfW*.47,1.43,.022,.17,b.w*.31,'#e1d8bf');
  }else if(b.kind==='supermarket'){
    stackRack(left.child(.11,0),Math.min(3.1,b.h-.9),true);
    stackRack(right.child(-.30,0),Math.min(2.64,b.h-1.22),true);
    rear.box(0,1.40,.01,b.w-.48,.24,.035,'#657e70');
    paintLegend(rear,'PRODUCE',0,1.33,.042,.13,2.25);
  }else if(b.kind==='shop'){
    counter(right.child(-.19,0),1.79,false);
    stackRack(left.child(.08,0),2.30,true);
    rear.box(0,1.38,.01,1.06,.70,.043,'#776650');
    for(const [rx,ry] of [[-.29,.03],[.17,.09],[-.03,-.18]]){
      rear.box(rx,1.38+ry,.039,.25,.29,.011,'#c7bda2');
      for(let k=0;k<3;k++)rear.box(rx,1.44+ry-k*.044,.046,.16-k*.018,.008,.004,'#94917c');
    }
  }else if(b.kind==='apartment'){
    sofa(left);counter(rear.child(halfW-.99,.34),1.13,false);
    seat(right.child(.56,0,-.19));
    rear.box(-halfW+.77,1.62,.02,.87,.62,.045,oak);
    rear.box(-halfW+.77,1.62,.047,.75,.50,.019,'#aaa186');
    rear.face([-halfW+.38,1.39,.06],[-halfW+.60,1.64,.06],[-halfW+.85,1.48,.06],[-halfW+1.14,1.39,.06],'#72817a');
    // A threadbare runner lies flush with the floor and can be walked over.
    rear.box(0,.091,halfD-.11,1.28,.008,Math.min(2.04,b.h*.42),'#8a7564');
    for(const u of [-.53,.53])rear.box(u,.097,halfD-.11,.037,.005,Math.min(1.96,b.h*.40),'#b2a386');
  }else if(b.kind==='police'){
    lockers(rear.child(halfW-1.13,.16));counter(left,1.95,true);seat(right.child(.61,0,-.15));
    rear.box(-halfW+1.12,1.47,.015,1.25,.67,.041,'#786b57');
    rear.box(-halfW+1.24,1.50,.040,.58,.36,.009,'#c6bca0');
    paintLegend(rear,'DESK',0,1.61,.04,.17,.90,metal);
  }else if(b.kind==='fuel'){
    workBench(left,1.94);
    drum(right,-.58,0,'#9c7255');drum(right,.04,0,'#758786');
    rear.rod([-halfW+.45,1.91,.14],[halfW-.45,1.91,.14],.07,'#807467');
    rear.rod([halfW-.7,.22,.14],[halfW-.7,1.90,.14],.065,steel);
    pipeValve(rear,halfW-.7,1.10,.27,.18);
  }else{
    workBench(left,2.37);
    stackRack(right.child(.20,0),Math.min(2.85,b.h-.95),false);
    rear.rod([-halfW+.36,2.02,.09],[halfW-.36,2.02,.09],.065,'#79796a');
    rear.rod([-halfW+.58,.21,.14],[-halfW+.58,2.02,.14],.068,'#828678');
    pipeValve(rear,-halfW+.58,1.20,.23,.17);
    rear.box(halfW*.27,1.55,.045,1.14,.42,.063,'#6e7972');
    const bay=String(b.id).match(/\d+$/)?.[0]||'1';
    paintLegend(rear,'BAY '+bay,halfW*.27,1.44,.084,.19,1.0);
  }
}

function awningFrame(f,w,d){
  const edge=v=>2.72-(v/d)*.34;
  // Galvanized folded metal sheets, including a visible underside and drip edge.
  const profile=[.010,.010,.043,.043,.010],pitch=.18,steps=Math.ceil(w/pitch),step=w/steps;
  for(let i=0;i<steps;i++){
    for(let k=0;k<4;k++){
      const x0=-w/2+(i+k/4)*step,x1=x0+step/4;
      const points=(xx,idx)=>[[xx,edge(-d/2)+profile[idx],-d/2],[xx,edge(d/2)+profile[idx],d/2]];
      const a=points(x0,k),b=points(x1,k+1);
      f.face(a[0],a[1],b[1],b[0],['#67736e','#737f77','#80877c','#636f67'][k]);
    }
  }
  for(const v of [-d/2+.09,d/2-.09])f.box(0,edge(v)-.062,v,w,.105,.092,metal);
  for(const u of [-w*.41,w*.41]){
    const back=-d/2+.14,front=d/2-.14;
    f.box(u,edge(back)*.5,back,.072,edge(back),.072,metal);
    f.box(u,edge(front)*.5,front,.07,edge(front),.07,metal);
    f.rod([u,edge(back)-.08,back],[u,edge(front)-.08,front],.058,metal);
    f.rod([u,edge(back)-.54,back],[u,edge(back)-.07,back+.42],.033,steel);
    f.rod([u,edge(front)-.48,front],[u,edge(front)-.09,front-.39],.031,steel);
  }
  f.box(0,edge(d/2)-.04,d/2+.018,w+.07,.11,.065,'#778277');
}
function pallet(f){
  for(const u of [-.40,0,.40])f.box(u,.15,0,.14,.13,.71,'#66523d');
  for(let i=0;i<5;i++)f.box(-.38+i*.19,.243,0,.16,.06,.77,oak);
  for(const u of [-.24,.23]){
    f.box(u,.45,.05,.42,.35,.55,u<0?'#8a7558':'#8c8770');
    f.box(u+.03,.626,.05,.047,.006,.53,'#c2af8a');
    f.box(u+.03,.46,.329,.046,.33,.011,'#c2af8a');
  }
}
function generator(f){
  f.box(0,.19,0,.82,.12,.59,metal);
  for(const u of [-.39,.39]){
    for(const v of [-.25,.25])f.rod([u,.22,v],[u,.73,v],.031,metal);
    f.rod([u,.72,-.25],[u,.72,.25],.031,metal);
  }
  f.box(-.16,.48,0,.29,.40,.37,'#777b70');f.box(.14,.50,0,.28,.30,.36,'#9b865f');
  for(let i=0;i<4;i++)f.box(-.17,.37+i*.071,.193,.27,.035,.034,'#434e49');
  f.box(0,.67,-.02,.59,.12,.32,'#9c8054');f.tube(.14,.749,-.01,.062,.032,metal,8);
}
function gardenBed(f){
  f.box(0,.20,0,1.32,.17,.51,oak);
  f.box(0,.294,0,1.21,.022,.43,'#544a36');
  for(let i=0;i<6;i++){
    const x=(i-2.5)*.19;
    for(let j=0;j<5;j++){
      const a=j*Math.PI*2/5+i*1.59,dx=Math.cos(a)*.14,dz=Math.sin(a)*.13;
      f.triangle([x,.31,0],[x+dx*.38-dz*.45,.44,dz*.38+dx*.45],[x+dx,.51+(i%2)*.05,dz],'#65784e');
      f.triangle([x,.31,0],[x+dx,.51+(i%2)*.05,dz],[x+dx*.38+dz*.45,.42,dz*.38-dx*.45],'#87945d');
    }
  }
}
function groundPatch(f,points,y,color){
  for(let i=1;i<points.length-1;i++){
    const a=points[0],b=points[i],c=points[i+1],crossY=(b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1]);
    if(crossY>0)f.triangle([a[0],y,a[1]],[b[0],y,b[1]],[c[0],y,c[1]],color);
    else f.triangle([a[0],y,a[1]],[c[0],y,c[1]],[b[0],y,b[1]],color);
  }
}
function floorStencil(f,text,cx,cz,height,maxWidth,color){
  const painter={face(a,b,c,d,tint){
    const map=p=>[cx+p[0],.098,cz-p[1]];
    f.face(map(a),map(b),map(c),map(d),tint);
  }};
  paintLegend(painter,text,0,0,0,height,maxWidth,color);
}
function intakeDesk(f){
  // Folding salvage trestle, register, field telephone and the paperwork used
  // by the receiving point. No sheets claim a rescue, intake count or inventory.
  f.box(0,.867,0,1.24,.062,.47,'#917c61');
  for(const u of [-.48,.48]){
    f.rod([u,.84,-.17],[u+.071,.099,.19],.026,metal);
    f.rod([u,.84,.17],[u-.071,.099,-.19],.026,metal);
  }
  f.rod([-.49,.31,-.045],[.49,.31,-.045],.021,steel);
  f.box(-.16,.912,.012,.38,.024,.28,'#6f6954');
  f.box(-.25,.930,.012,.17,.015,.25,'#d3c6a8');
  f.box(-.071,.932,.012,.16,.017,.25,'#c8bca1');
  for(let j=0;j<4;j++)f.box(-.25,.940,.095-j*.046,.121,.004,.007,'#97967b');
  f.box(.295,.950,-.03,.21,.11,.15,'#49584d');
  f.box(.284,1.035,-.035,.23,.054,.075,'#3d4b41');
  f.rod([.36,.98,-.043],[.43,1.23,-.072],.009,steel);
  f.tube(-.477,.95,.067,.047,.098,'#9ca399',8);
}
function receivingBoard(f){
  for(const u of [-.48,.48])f.rod([u,1.89,-.01],[u,2.71,-.01],.020,steel);
  f.box(0,1.57,0,1.14,.69,.045,'#737565');
  f.box(0,1.83,.030,1.07,.16,.021,'#4c6c65');
  paintLegend(f,'INTAKE',0,1.77,.044,.106,.87,'#dbcfac');
  f.box(-.18,1.49,.032,.57,.41,.016,'#c5bea4');
  f.box(.32,1.50,.033,.25,.32,.017,'#bcac8c');
  for(let i=0;i<3;i++)f.box(.32,1.59-i*.055,.046,.18-i*.012,.012,.006,'#898a73');
  f.face([-.42,1.39,.043],[-.32,1.39,.043],[-.13,1.65,.043],[-.18,1.65,.043],'#8d9f94');
  f.box(-.18,1.51,.047,.45,.021,.006,'#8c8772');
}
function dressReceivingApron(f,b,canopy,surface){
  const halfW=b.w/2,halfD=b.h/2,worn='#b5a880',dark='#7c8173';
  const shelteredLeft=-halfW+.035,shelteredRight=canopy.x-b.x+canopy.depth/2;
  groundPatch(f,[[shelteredLeft,-halfD+.05],[shelteredRight-.09,-halfD+.12],[shelteredRight+.045,-1.61],
    [shelteredRight-.07,.97],[shelteredRight+.035,halfD-.11],[shelteredLeft,halfD-.08]],.0847,surface('#a29e8e',2));
  for(const [x,z,dx,dz] of [[-1.99,2.00,.58,.29],[1.99,2.00,-.58,.29],[-1.99,3.69,.58,-.29],[1.99,3.69,-.58,-.29]]){
    f.box(x+dx/2,.094,z,Math.abs(dx),.007,.045,worn);
    f.box(x,.094,z+dz/2,.045,.007,Math.abs(dz),worn);
  }
  floorStencil(f,'STORES',0,3.61,.18,1.26,worn);
  // The arrival marks lead from the walkable bay to the register under cover.
  // Their paint has broken up in the wheel and boot paths.
  for(const [x,z] of [[-2.11,.71],[-2.48,.62],[-2.83,.54],[-3.19,.45]]){
    f.box(x,.094,z,.22,.006,.038,'#a9a183',-.22);
  }
  for(const z of [.02,.72])f.box(-3.32,.094,z,.32,.007,.040,worn);
  for(let i=0;i<8;i++){
    const u=-2.92-i*.13,v=.96+Math.sin(i*1.48)*.12;
    groundPatch(f,[[u,v],[u+.115,v-.011],[u+.23,v-.078],[u+.057,v-.056]],.095,i%3===0?'#8d8a78':dark);
  }
  const drainX=halfW-.44;
  f.box(drainX,.092,.01,.39,.011,2.59,'#454e48');
  for(const x of [drainX-.177,drainX+.177])f.box(x,.100,.01,.029,.014,2.60,steel);
  for(let i=0;i<19;i++)f.box(drainX,.101,-1.20+i*.137,.328,.013,.041,'#737d72');
  for(const v of [-1.04,-.25,.54,1.10]){
    groundPatch(f,[[drainX-.198,v],[drainX-.45,v+.046],[drainX-.37,v+.087],[drainX-.18,v+.096]],.093,surface('#767e73',2));
  }
  // Discarded folded packing paper settles against the supplier's pallet.
  for(let i=0;i<3;i++){
    const x=-halfW+1.31+i*.105,z=-halfD+1.06+(i%2)*.17;
    f.triangle([x,.091,z],[x+.106,.116,z+.021],[x+.14,.093,z+.087],i===1?'#a99c7e':'#bdad87');
    f.triangle([x,.091,z],[x+.14,.093,z+.087],[x+.008,.096,z+.098],'#9d8c70');
  }
}

const worksCanopy = b => ({ x: b.x - b.w / 2 + .79, z: b.y, length: b.h - .32, depth: 1.86 });
export function worksYardCameraVolumes(b){
  const c=worksCanopy(b);
  return [{min:[c.x-c.depth/2-.10,2.14,c.z-c.length/2-.06],
    max:[c.x+c.depth/2+.10,2.97,c.z+c.length/2+.06]}];
}
export function furnishWorksYard(mesh,b,state,surface){
  const f=fixtureFrame(mesh,b.x,b.y),halfW=b.w/2,halfD=b.h/2;
  const features=state.safeHouse?.features||[];
  f.box(0,.041,0,b.w,.084,b.h,surface('#96978b',2));
  // Flush expansion joints and a drain for the old municipal wash apron.
  for(const u of [-b.w*.25,0,b.w*.25])f.box(u,.085,0,.018,.007,b.h-.12,'#686d61');
  for(const v of [-b.h*.24,b.h*.24])f.box(0,.086,v,b.w-.11,.006,.019,'#666a60');
  for(const sign of [-1,1]){
    const v=sign*(halfD-.12);
    for(const u of [-halfW+1.12,halfW-1.12]){
      f.box(u,.083,v,1.80,.135,.19,surface('#858576',3));
      f.box(u,.154,v,1.76,.012,.045,'#a29672');
    }
  }
  // Both usable edges and diagonal tracks converge on the centre. Equipment
  // stays at the western work bays so the cross-street approach remains open.
  // A single municipal wash-bay canopy spans the two working ends. The
  // middle is open for the east/west route; sign, structure and gutters attach
  // to the same frame rather than freestanding stations being scattered around.
  const canopy=worksCanopy(b),shelter=f.child(canopy.x-b.x,canopy.z-b.y,Math.PI/2),canopyLength=canopy.length,canopyDepth=canopy.depth;
  dressReceivingApron(f,b,canopy,surface);
  awningFrame(shelter,canopyLength,canopyDepth);
  intakeDesk(f.child(-halfW+.13,.01,Math.PI/2));
  receivingBoard(shelter.child(-.03,-.80));
  seat(f.child(-halfW+.13,.96,Math.PI/2-.14));
  shelter.box(0,2.34,canopyDepth/2+.025,3.67,.36,.06,'#516c67');
  paintLegend(shelter,'PORT WORKS',0,2.24,canopyDepth/2+.061,.215,3.28,'#d7ccad');
  for(const u of [-canopyLength*.23,canopyLength*.23]){
    shelter.rod([u,2.76,-.67],[u,2.55,.68],.05,metal);
    shelter.box(u,2.53,-.04,.72,.064,.12,'#79877d');
  }
  const stores=f.child(-halfW+.92,-halfD+.84);
  pallet(stores);
  const rest=f.child(-halfW+.83,halfD-.98,Math.PI/2);
  if(features.includes('medical-cot')){
    campBed(rest,true);
    shelter.box(-canopyLength*.36,2.35,canopyDepth/2+.023,.74,.31,.057,enamel);
    paintLegend(shelter,'AID',-canopyLength*.36,2.27,canopyDepth/2+.056,.15,.60);
  }else campBed(rest,false);
  if(features.includes('generator'))generator(f.child(-halfW+.31,-halfD+2.02,Math.PI/2));
  if(features.includes('rain-catchment')){
    const tank=f.child(-halfW+.02,-halfD+.20);
    tank.tube(0,.66,0,.35,1.13,'#758c87',14);
    for(const y of [.19,.65,1.12])tank.tube(0,y,0,.357,.030,metal,14);
    tank.tube(0,1.25,0,.32,.062,'#666f65',14);
    tank.rod([.075,1.27,0],[.075,2.47,0],.041,zinc);
    tank.rod([.075,2.47,0],[1.74,2.55,0],.045,zinc);
  }
  if(features.includes('garden'))gardenBed(f.child(-halfW+.58,halfD+.22));
  if(features.includes('expanded-storage'))pallet(f.child(-halfW+1.80,-halfD+.64));
  if(features.includes('floodlights')){
    for(const u of [-.70,.70]){
      shelter.box(u*4,2.94,.70,.049,.71,.05,metal);
      shelter.box(u*4,3.30,.70,.28,.15,.14,iron);
      shelter.box(u*4,3.29,.778,.24,.108,.017,'#d6ccaf');
    }
  }
}
