// Original retained environment art for the existing survival world.
// Footprints, streets and cutaways come from authority. Wear, vegetation and
// objects are visual only, deterministic and generated only on a static rebuild.
// Locally bundled CC0 surface scans are applied by the world shader.
import {fixtureFrame,paintLegend,furnishGroundFloor,furnishWorksYard} from './environment-interiors.js';
const PALETTE={asphalt:'#393c39',curb:'#6d6b5f',concrete:'#77766a',gravel:'#53564a',
  wood:'#65513a',rust:'#6a4731',iron:'#353c38',dark:'#1b2524',glass:'#293c3c',leaf:'#394d32',
  dry:'#666246',cloth:'#595d4b',sand:'#85816b'};
const hash=(n)=>{const x=Math.sin(n*127.1+311.7)*43758.5453123;return x-Math.floor(x);};
const idHash=id=>String(id).split('').reduce((a,c)=>Math.imul(a^c.charCodeAt(0),16777619),2166136261)>>>0;
const rgb=c=>typeof c==='string'?[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255):c;
// Material IDs share the retained color attribute's unused high range.
// 0 paint, 1 road, 2 floor, 3 plaster/concrete, 4 brick; decoded before lighting.
const surface=(c,id)=>{const value=rgb(c);return [value[0]+id*2,value[1],value[2]];};
const shade=(c,f)=>rgb(c).map(x=>Math.max(0,Math.min(1,x*f)));
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const normal=(a,b,c)=>{const u=sub(b,a),v=sub(c,a),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],len=Math.hypot(...n)||1;return n.map(x=>x/len);};
const tri=(m,a,b,c,col)=>m.tri(a,b,c,normal(a,b,c),rgb(col));
function quad(m,a,b,c,d,col){
  let n=normal(a,b,c);
  // Horizontal custom surfaces in this module are exposed roof/hood/awning
  // faces; preserve their upward-facing normals independent of vertex winding.
  if(n[1]<0&&Math.abs(n[1])>Math.max(Math.abs(n[0]),Math.abs(n[2])))n=n.map(v=>-v);
  m.tri(a,b,c,n,rgb(col));m.tri(a,c,d,n,rgb(col));
}
const section=(m,id,bounds,draw)=>m.section?m.section(id,bounds,draw):draw();
const box=(m,x,y,z,w,h,d,c,yaw=0)=>m.box(x,y,z,w,h,d,c,yaw);
function point(x,z,yaw,dx,y,dz){const c=Math.cos(yaw),s=Math.sin(yaw);return [x+dx*c+dz*s,y,z-dx*s+dz*c];}
function insideBuilding(x,z,buildings,pad=.5){return buildings.some(b=>Math.abs(x-b.x)<b.w*.5+pad&&Math.abs(z-b.y)<b.h*.5+pad);}
function onRoad(x,z,pad=0){return Math.abs(z+8)<3.6+pad||Math.abs(z-26)<3.6+pad||Math.abs(x+17)<3.6+pad||Math.abs(x-17)<3.6+pad;}

function leaf(m,x,y,z,size,angle,color,pitch=.3){
  const c=Math.cos(angle),s=Math.sin(angle),dx=c*size,dz=s*size,wx=-s*size*.27,wz=c*size*.27;
  const a=[x-dx*.26,y-pitch*size*.17,z-dz*.26],b=[x+wx,y+size*.10,z+wz],
    d=[x-wx,y+size*.10,z-wz],tip=[x+dx,y+pitch*size,z+dz],ridge=[x+dx*.36,y+size*.18,z+dz*.36];
  tri(m,a,b,ridge,color);tri(m,b,tip,ridge,shade(color,1.07));tri(m,tip,d,ridge,shade(color,.93));tri(m,d,a,ridge,color);
}
export function drawGroundWeeds(m,x,z,seed=0,{height=.35,density=7}={}){
  const colors=['#4f5b3b','#5b6340','#6a6948','#48573a'];
  for(let i=0;i<density;i++){
    const n=seed+i*1.93,angle=hash(n)*Math.PI*2,r=hash(n+17)*.28;
    const px=x+Math.sin(angle)*r,pz=z+Math.cos(angle)*r,h=height*(.5+hash(n+4)*.7),lean=(hash(n+8)-.5)*.15;
    const width=.015+hash(n+11)*.02;
    const dx=Math.cos(angle)*width,dz=-Math.sin(angle)*width;
    tri(m,[px-dx,.12,pz-dz],[px+dx,.12,pz+dz],[px+lean,h+.12,pz+lean*.4],colors[i%4]);
    if(i%3===0)leaf(m,px,h*.55+.12,pz,h*.38,angle+.6,colors[(i+1)%4],.7);
  }
}
export function drawBranchingTree(m,x,z,{height=5.1,seed=0,dead=false}={}){
  const bark=['#504b3b','#5a4d3a','#625540'];
  for(let i=0;i<11;i++){
    const edge=(j)=>{
      const index=j%11,angle=index*2*Math.PI/11,r=.76+hash(seed+index)*.43;
      return [x+Math.sin(angle)*r,.036,z+Math.cos(angle)*r*.76];
    };
    tri(m,[x,.036,z],edge(i),edge(i+1),surface('#626c54',6));
  }
  const lean=(hash(seed)-.5)*.38;
  // A bent tapering trunk, with roots meeting the ground and forks of different lengths.
  const sections=[[x,.06,z],[x+lean*.18,height*.32,z-.07],[x+lean*.68,height*.64,z+.09],[x+lean,height*.94,z+.16]];
  for(let i=0;i<sections.length-1;i++)m.bone(sections[i],sections[i+1],.13-i*.027,bark[i]);
  for(let i=0;i<4;i++){
    const angle=i*1.57+seed*.13;
    m.bone([x,.22,z],[x+Math.sin(angle)*.50,.04,z+Math.cos(angle)*.50],.055,bark[0]);
  }
  for(let i=0;i<7;i++){
    const n=seed+i*2.13,angle=i*2.399+hash(n)*.5,level=.43+hash(n+3)*.40;
    const reach=.85+hash(n+7)*.95,base=[x+lean*level,height*level,z+.08];
    const joint=[base[0]+Math.sin(angle)*reach*.65,base[1]+height*.09,base[2]+Math.cos(angle)*reach*.65];
    const tip=[base[0]+Math.sin(angle)*reach,base[1]+height*(.12+hash(n+5)*.09),base[2]+Math.cos(angle)*reach];
    m.bone(base,joint,.047+(1-level)*.03,bark[i%3]);m.bone(joint,tip,.024,bark[(i+1)%3]);
    if(dead)continue;
    for(let k=0;k<6;k++){
      const q=n+k*3.7,t=.22+.14*k,a=angle+(k%2===0?-1:1)*(.55+hash(q+3)*.51);
      const start=tip.map((value,index)=>joint[index]+(value-joint[index])*t);
      const span=.57+hash(q+10)*.46;
      const end=[start[0]+Math.sin(a)*span,start[1]+.19+hash(q+22)*.24,start[2]+Math.cos(a)*span];
      // Fine branchlets support paired alder leaves all the way out to the tip.
      const side=[Math.cos(a)*.013,0,-Math.sin(a)*.013];
      tri(m,start.map((v,j)=>v-side[j]),start.map((v,j)=>v+side[j]),end,'#665e47');
      for(let j=0;j<4;j++)for(const flank of [-1,1]){
        const s=.18+j*.22,base=start.map((v,n)=>v+(end[n]-v)*s),phi=a+flank*(.75+hash(q+j)*.40);
        const length=.20+hash(q+j+31)*.21,width=length*.30;
        const dx=Math.sin(phi),dz=Math.cos(phi),tip=[base[0]+dx*length,base[1]+length*.20,base[2]+dz*length];
        const mid=[base[0]+dx*length*.45,base[1]+length*.17,base[2]+dz*length*.45];
        const c=['#435a43','#54694a','#65754f','#68754d'][(j+k)%4];
        tri(m,base,[mid[0]-dz*width,mid[1],mid[2]+dx*width],tip,c);
        tri(m,base,tip,[mid[0]+dz*width,mid[1]-.027,mid[2]-dx*width],shade(c,.88));
      }
    }
  }
}

const BUILDING_FINISHES={
  apartment:{wall:'#a49785',base:'#827e70',interior:'#b2a78f',trim:'#686c61',accent:'#866f60'},
  supermarket:{wall:'#a9b0a1',base:'#809183',interior:'#b4b4a3',trim:'#63776d',accent:'#526f68'},
  shop:{wall:'#ac9984',base:'#897364',interior:'#b2a78f',trim:'#655a4f',accent:'#94694f'},
  warehouse:{wall:'#8b9997',base:'#766e5f',interior:'#989e91',trim:'#596460',accent:'#697977'},
  hospital:{wall:'#c1c2b3',base:'#899c90',interior:'#c4c9b9',trim:'#8a9b8c',accent:'#678a84'},
  police:{wall:'#a6a393',base:'#777e76',interior:'#a9afa1',trim:'#868b7d',accent:'#526568'},
  fuel:{wall:'#a8a399',base:'#827e70',interior:'#a9a899',trim:'#826851',accent:'#a87651'}
};
const wallDepth=.21;
function skin(f,low,high,bottom,top,v,color,inside=false){
  if(high-low<.0001||top-bottom<.0001)return;
  const a=[low,bottom,v],b=[high,bottom,v],c=[high,top,v],d=[low,top,v];
  if(inside)f.face(b,a,d,c,color);else f.face(a,b,c,d,color);
}
function wallFinish(b,key){
  const palette=BUILDING_FINISHES[b.kind]||BUILDING_FINISHES.warehouse;
  const vary=.92+hash(key+12)*.14;
  const brick=b.kind==='apartment'&&key%4!==2 || b.kind==='shop'&&key%3===1 || b.kind==='police'&&key%3===2 || b.kind==='warehouse'&&key%3===0;
  return {...palette,outer:surface(shade(palette.wall,vary),brick?4:3),
    lower:surface(shade(palette.base,.96+hash(key+6)*.07),b.kind==='warehouse'?4:3),
    inner:surface(palette.interior,3)};
}
function recessedSoffit(f,l,r,lo,hi,depth,finish){
  const v=-depth;
  f.face([l,lo,0],[l,hi,0],[l,hi,v],[l,lo,v],finish);
  f.face([r,lo,v],[r,hi,v],[r,hi,0],[r,lo,0],finish);
  f.face([l,hi,0],[r,hi,0],[r,hi,v],[l,hi,v],'#707a70');
  f.face([l,lo,v],[l,lo,.10],[r,lo,.10],[r,lo,v],surface('#8d8e7e',3));
}
function loadingDock(f,p){
  const l=p.center-p.width/2,r=p.center+p.width/2,lo=p.bottom,hi=p.top,depth=.72;
  const shop='#76847c',dark='#525e57',rust='#836c56';
  recessedSoffit(f,l,r,lo,hi,depth,surface('#979a8a',3));
  // The platform is within the envelope. The dock face coincides with the
  // authoritative north wall, and the adjacent south entrance remains level.
  f.box(p.center,lo/2,-.30,p.width,lo,.70,surface('#878a7e',3));
  f.box(p.center,lo+.006,-.25,p.width+.06,.065,.73,surface('#939482',3));
  for(const u of [l+.19,r-.19]){
    f.box(u,lo*.63,.088,.15,lo*.57,.13,'#3e4840');
    f.box(u,lo*.65,.155,.06,.16,.013,'#686d5d');
  }
  // Corrugated rolling shutter. Its inset casting, tracks and folded slats all
  // catch light from different directions at viewing distance.
  skin(f,l,r,lo,hi,-depth,'#5b6761');
  const h=hi-lo,rows=15;
  for(let j=0;j<rows;j++){
    const bottom=lo+j*h/rows,top=lo+(j+1)*h/rows;
    skin(f,l+.044,r-.044,bottom+.015,top-.010,-depth+.022,j%5===2?'#7e8a80':shop);
    f.face([l+.044,top-.022,-depth+.024],[r-.044,top-.022,-depth+.024],
      [r-.044,top+.008,-depth+.047],[l+.044,top+.008,-depth+.047],j%3?'#919a8b':'#8a9184');
  }
  for(const x of [l+.026,r-.026])f.box(x,(hi+lo)/2,-depth+.029,.094,h,.13,dark);
  f.box(p.center,hi-.065,-depth+.11,p.width-.08,.13,.29,shop);
  f.box(p.center,lo+.074,-depth+.08,p.width-.12,.10,.142,'#555f53');
  // Protective sheet hood and drainage flange follow the actual opening.
  f.face([l-.18,hi+.19,0],[l-.18,hi+.09,.47],[r+.18,hi+.09,.47],[r+.18,hi+.19,0],'#8b968d');
  f.box(p.center,hi+.067,.46,p.width+.36,.10,.085,dark);
  for(const u of [l+.14,r-.14])f.rod([u,hi-.26,.02],[u,hi+.07,.43],.034,rust);
  for(let i=0;i<4;i++){
    const u=l+.22+i*(p.width-.44)/4;
    f.face([u,lo+.040,.092],[u+.18,lo+.040,.092],[u+.10,lo+.040,-.01],[u-.075,lo+.040,-.01],'#b4a47c');
  }
  // Parked hand truck on the dock, tipped onto a pair of wheels against the jamb.
  const u=r-.37;
  for(const offset of [-.155,.155]){
    f.rod([u+offset,lo+.13,-.18],[u+offset,lo+1.00,-.38],.027,'#8c795d');
    f.box(u+offset,lo+.11,-.19,.11,.14,.12,'#49524b');
  }
  f.rod([u-.155,lo+1.0,-.38],[u+.155,lo+1.0,-.38],.025,shop);
  f.rod([u-.14,lo+.48,-.27],[u+.14,lo+.48,-.27],.017,shop);
  f.box(u,lo+.08,-.078,.43,.045,.34,'#8b8b76');
}
function tidewayDispenser(f,u,base,number){
  const blue=number===1?'#587a7a':'#a07c60',metal='#717c73',black='#39413d',v=-.28;
  f.box(u,base+.060,v,.61,.12,.46,surface('#8a8d7e',3));
  f.box(u,base+.49,v,.45,.77,.32,blue);
  f.box(u,base+1.075,v,.55,.42,.36,'#aeb1a1');
  f.box(u,base+1.31,v,.57,.064,.38,'#7f8d85');
  f.box(u,base+.89,v,.57,.045,.37,metal);
  f.box(u,base+1.13,v+.189,.38,.154,.018,black);
  // The mechanical register is dark. It displays no live price or fuel stock.
  for(let i=0;i<4;i++)f.box(u-.13+i*.087,base+1.13,v+.201,.061,.088,.008,'#aeb5a4');
  f.box(u,base+.69,v+.169,.16,.15,.015,'#b9ad8a');
  f.box(u,base+.697,v+.180,.08,.055,.010,metal);
  const hoseX=u+.30;
  const hose=[[u+.217,base+1.14,v+.08],[hoseX+.045,base+.97,v+.11],[hoseX+.092,base+.49,v+.11],
    [hoseX+.075,base+.25,v+.12],[hoseX-.039,base+.21,v+.12],[hoseX-.067,base+.46,v+.13],[u+.21,base+.82,v+.15]];
  for(let i=1;i<hose.length;i++)f.rod(hose[i-1],hose[i],.024,black);
  f.rod([u+.20,base+.82,v+.15],[u+.25,base+.92,v+.10],.038,metal);
  paintLegend(f,String(number),u,base+.607,v+.184,.085,.12,'#e3d9bd');
}
function fuelBay(f,p){
  const l=p.center-p.width/2,r=p.center+p.width/2,hi=p.top,lo=p.bottom,depth=.76;
  recessedSoffit(f,l,r,lo,hi,depth,surface('#9ca096',3));
  skin(f,l,r,lo,hi,-depth,surface('#9aa399',3));
  skin(f,l,r,.99,1.12,-depth+.012,'#a37553');
  f.box(p.center,lo*.5,-.27,p.width,lo,.70,surface('#888d80',3));
  const centers=[p.center-p.width*.22,p.center+p.width*.22];
  centers.forEach((u,i)=>tidewayDispenser(f,u,lo+.02,i+1));
  for(const x of [l+.16,r-.16]){
    f.tube(x,lo+.30,.004,.040,.58,'#9f8b66',7);
    f.tube(x,lo+.54,.004,.046,.083,'#6b7367',7);
  }
  f.box(p.center,hi+.11,.07,p.width+.28,.14,.33,'#a98162');
  for(let j=0;j<3;j++)skin(f,l+.21,l+.66,lo+.24+j*.072,lo+.276+j*.072,-depth+.016,'#697970');
  const plateWidth=Math.min(1.03,p.width*.25);
  f.box(p.center,hi-.38,-depth+.027,plateWidth,.30,.055,'#8d9c91');
  paintLegend(f,'DIESEL',p.center,hi-.45,-depth+.060,.13,plateWidth-.08,'#3e5855');
}
function utilitySide(f,b,width,height,key){
  const left=-width/2,sign=key%2===0?1:-1;
  if(b.kind==='warehouse'){
    // A masonry machine hall with a visibly paired supply/return line and
    // intake louvers, instead of a second street-shop facade.
    const bay=String(b.id).match(/\d+$/)?.[0]||'1',u=left+.63;
    for(let i=0;i<(sign<0?1:2);i++){
      const xx=u+i*.24,y=1.43+i*.15;
      f.rod([xx,.22,.106],[xx,y-.08,.106],.065,i?'#83786a':'#768780');
      f.rod([xx,y-.08,.106],[xx+.083,y,.106],.061,i?'#83786a':'#768780');
      f.rod([xx+.083,y,.106],[xx+.69,y,.106],.060,i?'#83786a':'#768780');
      f.box(xx+.66,y,.084,.14,.17,.16,'#757d70');
      f.box(xx,.48,.066,.194,.050,.155,'#646d62');
    }
    const ventX=width*.22;
    if(sign<0){
      f.box(ventX,1.13,.032,width*.31,.84,.086,'#5a665f');
      for(let j=0;j<7;j++){
        const y=.795+j*.102;
        f.face([ventX-width*.146,y,.089],[ventX+width*.146,y,.089],
          [ventX+width*.146,y+.069,.057],[ventX-width*.146,y+.069,.057],j%2?'#859185':'#7c897d');
      }
      f.box(ventX,1.61,.075,width*.33,.074,.17,'#989d8c');
    }
    f.box(left+.54,2.71,.021,.64,.47,.047,'#767c6a');
    paintLegend(f,bay,left+.54,2.58,.049,.23,.55,'#d8c9a4');
    // Folded zinc attached above the window heads, with seams and strip repairs.
    const low=2.88,high=Math.min(height-.06,3.54);
    if(high>low){
      const sections=Math.ceil(width/.31);
      for(let i=0;i<sections;i++){
        const x0=left+.10+i*(width-.2)/sections,x1=left+.10+(i+1)*(width-.2)/sections;
        skin(f,x0+.018,x1,low,high,.014,i%7===0?'#839188':'#7b8b83');
        f.face([x0,low,.030],[x0+.025,low,.014],[x0+.025,high,.014],[x0,high,.030],'#909c8f');
      }
    }
  }else{
    const x=sign*width*.26,y=1.06;
    f.box(x,y,.031,.76,.63,.085,'#7e8a7d');
    for(const dx of [-.21,0,.21]){
      f.box(x+dx,y,.083,.15,.23,.029,'#5c6c63');
      f.box(x+dx,y+.032,.103,.082,.049,.027,'#9d9f8c');
    }
    f.rod([x+.26,y+.33,.101],[x+.26,2.57,.101],.032,'#859482');
    f.rod([x+.26,2.57,.101],[x+.53,2.57,.101],.032,'#859482');
    f.box(0,2.66,.014,width-.25,.19,.038,'#a18065');
  }
}

function groundOpenings(b,width,front,back,key){
  const industrial=b.kind==='warehouse',fuel=b.kind==='fuel',store=['shop','supermarket'].includes(b.kind);
  const result=[];
  if(back&&(industrial||fuel)){
    const bayWidth=industrial?Math.min(3.74,width-.91):Math.min(3.74,width-.83);
    return [{center:industrial?width*.045:0,width:bayWidth,bottom:industrial?.70:.19,
      top:industrial?2.82:2.39,service:industrial?'dock':'fuel'}];
  }
  if(front)result.push({center:0,width:1.60,bottom:0,top:2.22,door:true});
  let centers=front||back?[-width*.30,width*.30]:[-width*.26,width*.26];
  if(!front&&(industrial||fuel)&&width<5.6)centers=[0];
  for(const [index,center] of centers.entries()){
    const max=front?Math.min(2*(Math.abs(center)-.93),width-2*Math.abs(center)-.38):width*(centers.length===1?.60:.37);
    const broad=store||industrial||fuel||b.kind==='hospital';
    const apertureWidth=Math.min(max,broad?(industrial?2.32:1.90):.98);
    const sill=industrial?1.71:fuel?1.10:store&&front?.70:b.kind==='hospital'?1.12:.94;
    result.push({center,width:apertureWidth,bottom:sill,top:industrial?2.50:2.18,
      ground:true,style:industrial?'steel':store&&front?'shopfront':b.kind==='hospital'?'band':'sash',
      missing:hash(key+index+33)<.18+b.damage*.60,board:b.damage>.36&&hash(key+index+22)>.64});
  }
  return result;
}
function drawOpening(f,opening,trim,key,lit){
  if(opening.service==='dock'){loadingDock(f,opening);return;}
  if(opening.service==='fuel'){fuelBay(f,opening);return;}
  const {center:u,width:w,bottom:lo,top:hi,door}=opening,l=u-w/2,r=u+w/2,t=wallDepth;
  // The complete jamb, lintel and sill return into the real wall thickness.
  f.face([l,lo,0],[l,hi,0],[l,hi,-t],[l,lo,-t],trim);
  f.face([r,lo,-t],[r,hi,-t],[r,hi,0],[r,lo,0],trim);
  f.face([l,hi,0],[r,hi,0],[r,hi,-t],[l,hi,-t],trim);
  if(door){
    for(const x of [l-.047,r+.047])f.box(x,hi/2,.021,.085,hi,.074,trim);
    f.box(0,hi+.044,.028,w+.21,.093,.105,trim);
    // The door is held fully open against its return, clear of the 1.6 m portal.
    const hinge=l-.057;
    f.box(hinge,1.10,-.50,.041,2.04,.81,'#68746a');
    f.box(hinge+.024,1.55,-.46,.012,.48,.45,'#344b49');
    f.box(hinge+.046,1.01,-.81,.055,.17,.03,'#a4a599');
    f.box(0,.065,.16,1.62,.052,.57,surface('#929487',2));
    return;
  }
  f.face([l,lo,-t],[r,lo,-t],[r,lo,0],[l,lo,0],trim);
  f.box(u,lo-.029,.018,w+.14,.070,.20,'#85877a');
  const height=hi-lo;
  const columns=opening.style==='steel'?Math.max(2,Math.round(w/.63)):opening.style==='band'||opening.style==='shopfront'||w>1.4?2:1;
  const spandrel=opening.style==='steel'?.46:opening.style==='shopfront'?.79:.54;
  const rails=[lo,lo+height*spandrel,hi],glazing=['#708781','#637c7c','#6e817c','#819089'];
  for(let i=0;i<columns;i++){
    const x0=l+i*w/columns,x1=l+(i+1)*w/columns;
    for(let j=0;j<2;j++){
      const y0=rails[j],y1=rails[j+1];
      const glass=lit?'#a19678':glazing[(key+i*3+j)%glazing.length];
      const variation=hash(key+i*13+j*43),paneW=x1-x0,paneH=y1-y0;
      const empty=(opening.missing&&i===key%columns&&j===0)||
        (opening.ground&&!opening.board&&(j===0||opening.style==='shopfront')&&variation>.31);
      if(empty){
        if(opening.missing&&variation>.55){
          const corner=variation>.80?x1:x0,sign=corner===x1?-1:1;
          const shard=[corner+sign*paneW*(.12+variation*.22),y1,-.13];
          const bottom=[corner,y1-paneH*(.18+.34*variation),-.13];
          if(sign>0)f.triangle(bottom,shard,[corner,y1,-.13],glass);
          else f.triangle(bottom,[corner,y1,-.13],shard,glass);
        }
      }else{
        skin(f,x0+.022,x1-.022,y0+.018,y1-.018,-.13,glass);
        // Every film/reflection is coplanar in orientation with the glazing.
        // A reverse-facing repeated wedge shaded black in the old daylight view.
        if(variation>.79){
          const lower=y0+paneH*(.44+.21*hash(key+j+8)),slant=paneH*(.04+.09*variation);
          f.face([x0+.029,lower,-.125],[x1-.028,lower+slant,-.125],[x1-.028,lower+slant+.019,-.125],[x0+.029,lower+.019,-.125],shade(glass,1.10));
        }else if(!opening.ground&&variation<.23){
          skin(f,x0+.029,x1-.033,y1-paneH*(.29+.33*variation),y1-.024,-.126,variation<.09?'#9c9682':'#87988d');
        }
      }
    }
    if(i>0)skin(f,x0-.019,x0+.019,lo,hi,-.084,trim);
  }
  for(const y of rails)skin(f,l,r,y-.022,y+.023,-.078,trim);
  for(const x of [l+.025,r-.025])skin(f,x-.024,x+.024,lo,hi,-.078,trim);
  if(opening.board){
    const y=lo+height*.32,tilt=(hash(key+4)-.5)*.20;
    f.face([l-.07,y-.054,.071],[r+.07,y+tilt-.055,.071],[r+.07,y+tilt+.083,.071],[l-.07,y+.081,.071],'#8a7760');
  }
}
// Build continuous wall faces around disjoint physical openings. A facade with
// three windows therefore has neither an overlaid flat texture nor a duplicate
// solid box behind the apertures.
function drawElevation(f,b,width,height,part,finish,key,lit){
  const front=part===0,back=part===2,openings=groundOpenings(b,width,front,back,key);
  const levels=b.floors>=4?2:b.floors>=2?1:0;
  if(levels){
    for(let row=0;row<levels;row++){
      const mid=3.26+(row+.5)*(height-3.32)/levels;
      const cols=width>7.1&&b.kind!=='warehouse'?3:2;
      const span=b.kind==='warehouse'||b.kind==='hospital'?Math.min(1.77,width/(cols+1)*.78):.9;
      for(let i=0;i<cols;i++){
        const center=(i-(cols-1)/2)*width/(cols+.48);
        openings.push({center,width:span,bottom:mid-.48,top:mid+.49,style:b.kind==='warehouse'?'steel':'sash',
          missing:b.damage>.38&&hash(key+row*11+i)<.41,board:b.kind==='apartment'&&b.damage>.46&&i===0&&row===0});
      }
    }
  }
  const limits=new Set([0,.44,height]);
  for(const opening of openings){limits.add(opening.bottom);limits.add(opening.top);}
  const bands=[...limits].sort((a,b)=>a-b),lo=-width/2,hi=width/2;
  for(let row=0;row+1<bands.length;row++){
    const bottom=bands[row],top=bands[row+1],mid=(top+bottom)/2;
    if(top<=bottom||top>height)continue;
    const holes=openings.filter(p=>p.bottom<mid&&p.top>mid).sort((a,b)=>a.center-b.center);
    let left=lo;
    for(const opening of [...holes,null]){
      const right=opening?opening.center-opening.width/2:hi;
      const facade=mid<.45?finish.lower:finish.outer;
      skin(f,left,right,bottom,top,0,facade);
      skin(f,left,right,bottom,top,-wallDepth,mid<.45?finish.base:finish.inner,true);
      if(opening)left=opening.center+opening.width/2;
    }
  }
  for(let i=0;i<openings.length;i++)drawOpening(f,openings[i],finish.trim,key+i*7,lit&&hash(key+i)>.60);
  masonryWear(f,b,width,part,key,finish);
  if(b.kind==='warehouse'){
    // Rolled steel over the masonry plinth, with upright seams only on piers.
    for(const u of [lo+.16,hi-.16])f.box(u,height*.5,.026,.11,height,.068,'#68726e');
  }
  if(part===1||back){
    // Salt tide and dirty rain leave an uneven band at the foot of the wall.
    for(let i=0;i<4;i++){
      const a=lo+.07+i*(width-.14)/4,c=lo+.07+(i+1)*(width-.14)/4;
      const tide=u=>.47+.055*Math.sin(u*2.10+key%19)+.03*Math.sin(u*7);
      f.face([a,.435,.006],[c,.435,.006],[c,tide(c),.006],[a,tide(a),.006],shade(finish.base,.88));
    }
    const u=lo+.32;
    f.rod([u,.23,.095],[u,height-.18,.095],.047,'#747b70');
    f.rod([u,.23,.095],[u+.07,.13,.20],.045,metalPipe);
    for(const y of [.64,2.24])f.box(u,y,.067,.141,.040,.12,'#666c62');
  }
}
const metalPipe='#69716a';
function addLegend(f,text,width,y,color,bg){
  f.box(0,y, .042,width,.41,.075,bg);
  paintLegend(f,text,0,y-.122,.083,.239,width-.25,color);
}
function storeCanopy(f,width,projection,cloth){
  const height=2.57;
  for(let i=0;i<6;i++){
    const l=-width/2+i*width/6,r=l+width/6;
    f.face([l,height+.12,0],[l,height-.12,projection],[r,height-.12,projection],[r,height+.12,0],shade(cloth,i%3===0?.91:1));
    f.face([l,height-.24,projection],[r,height-.24,projection],[r,height-.12,projection],[l,height-.12,projection],shade(cloth,.76));
  }
  for(const u of [-width*.43,width*.43])f.rod([u,2.02,.045],[u,height-.13,projection-.04],.024,metalPipe);
}
function facadeIdentity(f,b,finish,key,height){
  const w=b.w;
  if(b.kind==='supermarket'){
    f.box(0,2.80,.035,w+.04,.58,.16,finish.accent);
    paintLegend(f,key%3===0?'MARKET HALL':'CO-OP MARKET',0,2.65,.122,.28,w-.6,'#ede0bd');
    f.box(0,2.50,.30,w+.11,.10,.77,'#838c7c');
    f.box(0,3.10,.048,w+.12,.09,.15,'#b4ab92');
  }else if(b.kind==='shop'){
    const names=['DRY GOODS','PORT STORES','GROCER','HARBOUR SUPPLY'];
    addLegend(f,names[key%4],w*.86,2.86,'#e1d2ad',key%2?'#766655':'#617871');
    if(key%3!==0)storeCanopy(f,w*.82,.72,key%3===1?'#9e8568':'#7b8776');
    else f.box(0,2.34,.14,1.89,.09,.38,'#8c8572');
  }else if(b.kind==='hospital'){
    f.box(0,2.84,.06,w*.91,.54,.14,'#8daba0');
    f.box(-w*.32,2.84,.139,.10,.33,.016,'#e3dac2');
    f.box(-w*.32,2.84,.143,.34,.10,.017,'#e3dac2');
    paintLegend(f,'CLINIC',w*.06,2.70,.139,.27,w*.53,'#304d4d');
    f.box(0,2.39,.27,2.45,.12,.69,'#a1aa98');
    for(const u of [-1.03,1.03])f.rod([u,2.15,.03],[u,2.39,.49],.023,metalPipe);
  }else if(b.kind==='warehouse'){
    f.box(0,2.91,.048,w-.28,.49,.10,finish.accent);
    paintLegend(f,key%2?'PUMP WORKS':'PORT ENGINEERING',0,2.78,.109,.25,w-.62,'#d6cbb0');
    f.box(0,2.36,.14,1.96,.079,.43,'#7b8a80');
    const loadingBay=w*.30,bayWidth=Math.min(1.55,(w-2.08)*.40);
    f.box(loadingBay,1.04,.017,bayWidth,1.13,.03,'#6e7b73');
    f.box(loadingBay,1.65,.055,bayWidth+.12,.13,.15,'#829085');
    for(let slat=0;slat<8;slat++)skin(f,loadingBay-bayWidth/2,loadingBay+bayWidth/2,.53+slat*.137,.552+slat*.137,.036,'#59675f');
    f.box(loadingBay,.455,.071,bayWidth+.12,.091,.28,surface('#8d9184',3));
    for(const u of [-w/2+.15,w/2-.15])f.box(u,height*.5+.18,.06,.16,height-.36,.15,'#69736e');
  }else if(b.kind==='apartment'){
    const lining='#8a8170';
    f.box(0,2.32,.08,1.92,.14,.22,lining);
    for(const u of [-.92,.92])f.box(u,1.20,.045,.15,2.27,.16,lining);
    f.box(1.09,1.54,.045,.29,.21,.052,'#576762');
    paintLegend(f,String(10+key%80),1.09,1.48,.079,.115,.21,'#d7cbb0');
    if(b.floors>=3&&key%3!==1){
      const y=b.floors===4?3.71:4.0;
      f.box(-w*.22,y,.32,1.59,.12,.70,'#777b70');
      for(const u of [-.70,-.29,.12,.68])f.box(-w*.22+u,y+.35,.62,.033,.63,.034,metalPipe);
      f.box(-w*.22,y+.67,.62,1.52,.045,.047,metalPipe);
      for(const u of [-.71,.71])f.box(-w*.22+u,y+.67,.32,.045,.044,.61,metalPipe);
    }
  }else if(b.kind==='police'){
    f.box(0,2.74,.063,w*.78,.40,.16,'#71817c');
    paintLegend(f,'HARBOUR POLICE',0,2.65,.152,.19,w*.70,'#e0d7bf');
    f.box(0,2.48,.13,w*.81,.12,.33,'#989c8e');
    for(const u of [-1.03,1.03])f.box(u,1.20,.055,.23,2.27,.17,'#8f9182');
  }else{
    f.box(0,2.80,.079,w+.08,.49,.18,'#a17655');
    paintLegend(f,'TIDEWAY FUEL',0,2.68,.177,.23,w-.52,'#eee0bd');
    const reach=1.09;
    f.box(0,2.48,reach/2,w+.16,.10,reach,'#919991');
    for(const u of [-w*.37,w*.37])f.rod([u,2.05,.035],[u,2.44,reach-.05],.034,metalPipe);
  }
}
function roofFurniture(f,x,z,eave,wide){
  const w=wide?1.45:.89,h=wide?.54:.42;
  f.box(x,eave+.12,z,w+.16,.19,.77,'#757a70');
  f.box(x,eave+.18+h/2,z,w,h,.65,'#87928a');
  f.box(x,eave+.19+h,z,w+.06,.055,.71,'#9b9e90');
  for(let i=0;i<5;i++)f.box(x-w*.40+i*w*.20,eave+.15+h*.58,z+.334,.043,h*.62,.020,'#45544e');
  f.rod([x+w*.47,eave+.28,z],[x+w*.76,eave+.27,z],.065,'#90988a');
  f.rod([x+w*.76,eave+.27,z],[x+w*.76,eave+.05,z+.012],.057,'#828777');
}
function machineHallRoof(f,b,height,key){
  const w=b.w+.21,d=b.h+.22,base=height+.095;
  if(key%3===2){
    // A shallow riveted barrel roof spans the concrete pump house. Eight curves
    // continue down to the actual end walls and form a single supported roof.
    const profile=i=>{const u=(i/8-.5)*2;return [u*w*.5,base+.82*Math.sqrt(Math.max(0,1-u*u))];};
    for(let i=0;i<8;i++){
      const a=profile(i),c=profile(i+1);
      f.face([a[0],a[1],-d/2],[a[0],a[1],d/2],[c[0],c[1],d/2],[c[0],c[1],-d/2],i<4?'#828e87':'#75857f');
      for(const v of [-d/2,d/2]){
        const p=[0,base,v],q=[a[0],a[1],v],r=[c[0],c[1],v];
        if(v>0)f.triangle(p,r,q,'#85918b');else f.triangle(p,q,r,'#798780');
      }
      for(let j=1;j<5;j++){
        const v=-d/2+j*d/5;
        f.face([a[0],a[1]+.014,v-.020],[a[0],a[1]+.014,v+.020],[c[0],c[1]+.014,v+.020],[c[0],c[1]+.014,v-.020],'#9ba195');
      }
    }
  }else{
    // Brick repair shed with a high monitor letting daylight onto the benches.
    const crestX=-w*.105,crestY=base+.69;
    f.face([-w/2,base,-d/2],[-w/2,base,d/2],[crestX,crestY,d/2],[crestX,crestY,-d/2],'#837d6d');
    f.face([crestX,crestY,-d/2],[crestX,crestY,d/2],[w/2,base,d/2],[w/2,base,-d/2],'#777563');
    f.triangle([-w/2,base,d/2],[w/2,base,d/2],[crestX,crestY,d/2],surface('#927d68',4));
    f.triangle([w/2,base,-d/2],[-w/2,base,-d/2],[crestX,crestY,-d/2],surface('#897562',4));
    f.box(crestX,crestY+.027,0,.13,.07,d+.07,'#8d8d7c');
    const center=w*.16,roofY=base+.38,span=d*.45;
    f.box(center,roofY+.20,-d*.09,.68,.41,span,'#657a75');
    f.box(center,roofY+.425,-d*.09,.80,.046,span+.12,'#92998a');
    for(let i=0;i<4;i++)f.box(center+.344,roofY+.21,-d*.09-span*.43+i*span*.287,.026,.34,.035,'#9ba396');
  }
}
function masonryWear(f,b,width,part,key,finish){
  const front=part===0,left=-width/2;
  // Chipped render exposes the course beneath and concentrates at the lower
  // corner, where a downpipe and a material change explain its position.
  if(b.damage>.26&&part!==2&&(key%3===0||front&&b.kind==='warehouse')){
    const x=left+.19,y=.24,w=.40+hash(key+11)*.43,h=.15+hash(key+19)*.33;
    const points=[[x,y],[x+w*.76,y+.031],[x+w,y+h*.38],[x+w*.72,y+h*.46],
      [x+w*.63,y+h],[x+w*.38,y+h*.72],[x+w*.14,y+h*.81],[x,y+h*.55]];
    for(let i=1;i<points.length-1;i++)f.triangle([points[0][0],points[0][1],.010],
      [points[i][0],points[i][1],.010],[points[i+1][0],points[i+1][1],.010],surface('#8f7869',4));
    f.face([x+.008,y+h*.56,.014],[x+w*.12,y+h*.80,.014],[x+w*.12,y+h*.86,.014],[x-.016,y+h*.60,.014],'#b4b0a0');
  }
  if(part===1||part===2){
    const u=left+.32;
    for(let i=0;i<3;i++){
      const a=u-.018+i*.048,w=.021+i*.009,base=.22+hash(key+i+9)*.24,top=1.28+i*.128;
      f.face([a,base,.009],[a+w,base+.04,.009],[a+w*.66,top,.009],[a-.012,top,.009],shade(finish.wall,.76+i*.042));
    }
    f.face([u-.15,.042,.11],[u-.11,.042,.44],[u+.33,.042,.36],[u+.22,.042,.09],surface('#766f5f',2));
  }
}

function drawBuildingRoof(f,b,height,key){
  const w=b.w,d=b.h;
  f.box(0,height+.028,0,w+.13,.075,d+.13,'#676d63');
  if(b.kind==='warehouse'&&key%3!==1){
    machineHallRoof(f,b,height,key);
  }else if(b.kind==='warehouse'){
    // Two unequal northlights. The glazed risers and sheet slopes share gables.
    const left=-w/2-.07,right=w/2+.07,back=-d/2-.10,front=d/2+.10,high=height+.91,low=height+.10;
    for(let i=0;i<2;i++){
      const edge=left+(right-left)*i/2,next=left+(right-left)*(i+1)/2,crest=edge+(next-edge)*.73;
      f.face([edge,low,back],[edge,low,front],[crest,high,front],[crest,high,back],i?'#82908a':'#78867f');
      f.face([crest,high,back],[crest,high,front],[next,low,front],[next,low,back],'#607977');
      for(const v of [back,front]){
        if(v===front)f.triangle([edge,low,v],[next,low,v],[crest,high,v],'#75827b');
        else f.triangle([next,low,v],[edge,low,v],[crest,high,v],'#697774');
      }
      for(let j=0;j<6;j++){
        const v=back+(front-back)*j/5;
        f.rod([crest,high+.014,v],[next,low+.014,v],.022,'#87948a');
      }
      f.box(crest,high+.022,0,.087,.061,d+.23,'#a0a393');
    }
    if(key%2===0){
      f.tube(-w*.34,height+.82,-d*.24,.16,1.28,'#726b5d',10);
      f.tube(-w*.34,height+1.46,-d*.24,.196,.060,'#75766a',10);
    }
  }else if(b.kind==='fuel'){
    f.box(0,height+.109,0,w+.19,.15,d+.19,'#8b9990');
    for(const sign of [-1,1]){
      f.box(sign*w/2,height+.17,0,.18,.18,d+.23,'#a17d61');
      f.box(0,height+.17,sign*d/2,w+.23,.18,.18,'#a17d61');
    }
    f.box(0,height+.224,0,w-.20,.045,d-.20,'#7c8376');
    for(const q of [-.16,.16]){
      f.tube(w*.29+q,height+.52,-d*.27,.056,.62,'#8a9285',7);
      f.tube(w*.29+q,height+.846,-d*.27,.09,.055,'#6d7b71',7);
    }
  }else if(b.kind==='apartment'){
    const pitch=height+(key%3===1?.69:1.04),ridgeOffset=(hash(key+74)-.5)*w*.12;
    const y=height+.11,l=-w/2-.14,r=w/2+.14,back=-d/2-.14,front=d/2+.14;
    f.face([l,y,back],[l,y,front],[ridgeOffset,pitch,front],[ridgeOffset,pitch,back],key%2?'#827364':'#707b77');
    f.face([ridgeOffset,pitch,back],[ridgeOffset,pitch,front],[r,y,front],[r,y,back],key%2?'#776a5c':'#65716d');
    f.triangle([l,y,front],[r,y,front],[ridgeOffset,pitch,front],'#9d9584');
    f.triangle([r,y,back],[l,y,back],[ridgeOffset,pitch,back],'#918a79');
    f.box(ridgeOffset,pitch+.022,0,.135,.084,d+.29,'#8b8879');
    for(let i=1;i<8;i++){
      const v=back+i*(front-back)/8;
      f.rod([l,y+.014,v],[ridgeOffset,pitch+.014,v],.016,'#88877b');
      f.rod([ridgeOffset,pitch+.014,v],[r,y+.014,v],.016,'#797b70');
    }
    const cx=w*.25,cz=-d*.26;
    f.box(cx,height+.75,cz,.48,1.16,.45,surface('#897464',4));
    f.box(cx,height+1.36,cz,.57,.11,.54,'#8c8778');
    f.tube(cx,height+1.51,cz,.105,.25,'#927560',8);
  }else{
    const isCivic=b.kind==='police'||b.kind==='hospital',lip=isCivic?.24:.15;
    f.box(0,height+.066,0,w-.08,.058,d-.08,'#72776d');
    for(const sign of [-1,1]){
      f.box(sign*(w/2-.04),height+.10+lip/2,0,.13,lip,d+.07,'#919487');
      f.box(0,height+.10+lip/2,sign*(d/2-.045),w+.10,lip,.13,'#929486');
      if(isCivic)f.box(0,height+.12+lip,sign*(d/2-.04),w+.18,.062,.19,'#a09f8f');
    }
    roofFurniture(f,-w*.23,-d*.22,height+.10,b.kind==='supermarket'||b.kind==='hospital');
    if(b.kind==='hospital'){
      f.box(w*.24,height+.34,d*.21,.94,.45,1.26,'#87958c');
      for(let i=0;i<5;i++)f.box(w*.24,height+.582,d*.21-.45+i*.22,.78,.027,.094,'#556962');
    }else if(b.kind==='police'){
      f.rod([w*.25,height+.11,-d*.2],[w*.25,height+1.25,-d*.2],.023,'#7b8075');
      f.rod([w*.25-.38,height+1.14,-d*.2],[w*.25+.38,height+1.14,-d*.2],.017,'#787d73');
    }else{
      f.tube(w*.28,height+.40,d*.18,.11,.63,'#7f8274',8);
      f.tube(w*.28,height+.72,d*.18,.16,.073,'#858c7d',8);
    }
  }
}
function drawFloorFinish(f,b,key){
  const w=b.w-.43,d=b.h-.43,left=-w/2,back=-d/2;
  const deck=(x0,x1,z0,z1,y,tint)=>f.face([x0,y,z0],[x0,y,z1],[x1,y,z1],[x1,y,z0],tint);
  if(['hospital','supermarket','police','fuel'].includes(b.kind)){
    const hospital=b.kind==='hospital',shop=b.kind==='supermarket';
    const nx=Math.round(w/(hospital?.46:.63)),nz=Math.round(d/(hospital?.46:.63)),gap=.011;
    const tileColors=hospital?['#9cafa9','#a3b1a8','#b0b9aa','#acb9ae']:
      shop?['#a99f89','#aca48f','#a39e88','#b6ad96']:['#8a948d','#969c90','#92988f','#89948d'];
    deck(left,w/2,back,d/2,.0859,'#787d70');
    for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
      const a=left+x*w/nx,c=back+z*d/nz,roll=hash(key+x*19+z*7);
      const tile=tileColors[Math.floor(roll*tileColors.length)];
      const shadeTile=shop&&(x===1||x===nx-2)?'#8d998b':tile;
      deck(a+gap,a+w/nx-gap,c+gap,c+d/nz-gap,.087,surface(shadeTile,3));
    }
    return;
  }
  if(b.kind==='apartment'||b.kind==='shop'){
    deck(left,w/2,back,d/2,.0859,'#685d50');
    const nx=Math.round(w/.21);
    for(let x=0;x<nx;x++){
      let z=back;
      for(let j=0;z<d/2-.022;j++){
        const length=(j===0?.46+1.14*hash(key+x*7):1.05+1.05*hash(key+x*13+j*3)),end=Math.min(d/2,z+length);
        const low=left+x*w/nx+.006,high=left+(x+1)*w/nx-.006;
        const wood=shade(b.kind==='shop'?'#958570':'#9b8772',.92+.14*hash(key+x*5+j));
        deck(low,high,z+.008,end-.008,.087,wood);
        if((x+j)%2===0&&end-z>.5){
          const center=low+(high-low)*(.26+.45*hash(key+x+j));
          f.triangle([center,.089,z+.06],[center+.012,.089,z+.12],[center+.006,.089,end-.12],shade(wood,.84));
        }
        z=end;
      }
    }
    return;
  }
  for(const sign of [-1,1]){
    const x=sign*(w*.50-.59);
    deck(x-.029,x+.029,back+.29,d/2-.23,.088,'#a39b76');
  }
  for(const u of [-w*.27,.02,w*.28])deck(u-.009,u+.009,back+.02,d/2-.02,.088,'#7c7b6f');
  for(let i=0;i<3;i++)deck(left+.04,w/2-.04,back+.42+i*d*.32,back+.435+i*d*.32,.088,'#807e73');
}

export function drawGroundedBuilding(m,b,state,{retainedVegetation=false}={}){
  if(b.kind==='safehouse'){furnishWorksYard(m,b,state,surface);return;}
  const height=2.7+b.floors*1.25,key=idHash(b.id),finish=wallFinish(b,key);
  const f=fixtureFrame(m,b.x,b.y),w=b.w,d=b.h,ceiling=b.kind==='warehouse'?3.02:2.78;
  f.box(0,.001,0,w+.50,.065,d+.60,surface('#92958a',2));
  f.box(0,.052,0,w,.066,d,surface('#919187',2));
  drawFloorFinish(f,b,key);
  // A shallow ground floor ceiling is present even when an occupant hides the
  // overview roof flag. The hero camera can enter a room without a stage cut.
  f.box(0,ceiling+.035,0,w-.32,.071,d-.32,surface('#a9ac9c',3));
  for(const u of [-w*.31,w*.31]){
    f.box(u,ceiling-.052,0,b.kind==='warehouse'?.11:.08,.11,d-.38,b.kind==='warehouse'?'#718078':'#9b9b8d');
    if(b.kind!=='apartment'){
      f.box(u,ceiling-.134,-d*.06,.20,.06,1.10,'#737f75');
      f.box(u,ceiling-.17,-d*.06,.136,.018,.94,'#c9c8ad');
    }
  }
  furnishGroundFloor(m,b);
  const faces=[f.child(0,d/2),f.child(w/2,0,Math.PI/2),f.child(0,-d/2,Math.PI),f.child(-w/2,0,-Math.PI/2)];
  faces.forEach((face,index)=>drawElevation(face,b,index%2?d:w,height,index,finish,key+index*29,state.time?.phase==='night'&&b.interiorLit));
  facadeIdentity(faces[0],b,finish,key,height);
  if(b.kind==='warehouse'||b.kind==='fuel'){
    utilitySide(faces[1],b,d,height,key);utilitySide(faces[3],b,d,height,key+1);
    const rear=faces[2];
    if(b.kind==='warehouse'){
      const bay=String(b.id).match(/\d+$/)?.[0]||'1';
      rear.box(-w*.36,3.17,.045,1.03,.39,.071,'#64736b');
      paintLegend(rear,'BAY '+bay,-w*.36,3.08,.085,.17,.89,'#d5c9a9');
    }else{
      for(const face of [faces[1],rear,faces[3]])face.box(0,3.13,.046,(face===rear?w:d)+.02,.205,.14,'#9a795d');
      paintLegend(rear,'TIDEWAY',0,2.74,.042,.21,1.91,'#8a7661');
    }
  }else if(b.kind==='supermarket'||b.kind==='hospital'){
    const rear=faces[2];
    rear.box(0,2.85,.017,w*.71,.35,.055,finish.accent);
    paintLegend(rear,b.kind==='hospital'?'CLINIC':'DELIVERIES',0,2.75,.049,.19,w*.65,'#dbd0b0');
  }
  drawBuildingRoof(f,b,height,key);
  // Growth follows the downpipe and the building/sidewalk joint, not a uniform
  // random scatter around every front door.
  const side=key%2===0?-1:1;
  if(!retainedVegetation)for(let i=0;i<3;i++)drawGroundWeeds(m,b.x+side*(w*.49+.08),b.y-d*.37+i*.62,key+i,{height:.22+hash(key+i)*.19,density:5});
}

export function drawWreckedCar(m,x,z,yaw=0,{seed=0,color='#566257',retainedVegetation=false}={}){
  const at=(dx,y,dz)=>point(x,z,yaw,dx,y,dz),key=seed;
  m.contactShadow(x+.13,z-.08,2.2,1.06,'#293a2d',.017);
  const sections=[[-1.88,.52,.60],[-1.65,.74,.79],[-.75,.83,.83],[.70,.80,.82],[1.57,.65,.75],[1.86,.50,.60]];
  for(let i=0;i<sections.length-1;i++){
    const a=sections[i],b=sections[i+1];
    quad(m,at(a[0],a[1],-a[2]),at(b[0],b[1],-b[2]),at(b[0],b[1],b[2]),at(a[0],a[1],a[2]),shade(color,.91+hash(key+i)*.12));
    for(const side of [-1,1])quad(m,at(a[0],.36,side*a[2]),at(b[0],.36,side*b[2]),at(b[0],b[1],side*b[2]),at(a[0],a[1],side*a[2]),shade(color,side===1?1:.80));
  }
  quad(m,at(-.73,1.31,-.63),at(.38,1.38,-.62),at(.38,1.38,.62),at(-.73,1.31,.63),shade(color,.86));
  quad(m,at(-1.03,.84,-.80),at(-.73,1.31,-.63),at(-.73,1.31,.63),at(-1.03,.84,.80),'#2c3d3b');
  quad(m,at(.38,1.38,-.62),at(.85,.87,-.79),at(.85,.87,.79),at(.38,1.38,.62),'#263937');
  for(const side of [-1,1]){
    quad(m,at(-.98,.88,side*.79),at(-.70,1.29,side*.63),at(.34,1.35,side*.62),at(.79,.88,side*.78),'#23352f');
    m.bone(at(-.27,.85,side*.80),at(-.25,1.34,side*.63),.034,'#596455');
    m.bone(at(-.99,.87,side*.80),at(-.71,1.31,side*.63),.027,'#566252');
    m.bone(at(.36,1.37,side*.63),at(.83,.86,side*.80),.035,'#566252');
    m.bone(at(-.95,.83,side*.825),at(.89,.82,side*.825),.018,'#8a8974');
  }
  for(const sx of [-1,1]){
    const xx=sx*1.22;
    for(const sz of [-1,1]){
      const zz=sz*.80,segments=12;
      for(let i=0;i<segments;i++){
        const a=i*Math.PI*2/segments,b=(i+1)*Math.PI*2/segments;
        const p=(t,d,r=.33)=>at(xx+Math.sin(t)*r,.35+Math.cos(t)*r,zz+d*sz);
        quad(m,p(a,-.11),p(b,-.11),p(b,.11),p(a,.11),'#202a22');
        quad(m,p(a,.115),p(b,.115),p(b,.12,.16),p(a,.12,.16),'#303b30');
        tri(m,at(xx,.35,zz+.122*sz),p(a,.125,.16),p(b,.125,.16),'#6a7162');
      }
    }
  }
  for(const end of [-1,1]){
    m.bone(at(end*1.77,.44,-.65),at(end*1.77,.44,.65),.055,'#566454');
    for(const side of [-1,1])quad(m,at(end*1.81,.56,side*.60),at(end*1.82,.56,side*.31),at(end*1.82,.68,side*.31),at(end*1.81,.67,side*.60),end===1?'#a9a58a':'#694e37');
  }
  // Missing trim and worn panels are deterministic, subtle and asymmetrical.
  for(let i=0;i<4;i++){
    const xx=-1.3+hash(key+i+5)*2.6;
    quad(m,at(xx,.55,.832),at(xx+.17,.59,.832),at(xx+.23,.72,.832),at(xx+.01,.69,.832),'#5e4c32');
  }
  if(!retainedVegetation)drawGroundWeeds(m,x+1.2,z+.7,key+20,{height:.27,density:5});
}

function drawWaterPlant(m,x,z){
  const f=fixtureFrame(m,x,z,-.19);
  const steel='#636f69',shadow='#505d5a',galv='#87948b',span=2.75;
  // The municipal standpipe sits on four battered iron trusses with a circular
  // maintenance walk and an inlet running continuously from the ground.
  for(const u of [-1,1])for(const v of [-1,1]){
    f.box(u*span,.24,v*span,1.0,.48,1.0,surface('#898a78',3));
    f.rod([u*span,.42,v*span],[u*2.0,7.75,v*2.0],.13,steel);
  }
  for(const s of [-1,1]){
    f.rod([-span,.64,s*span],[2.02,7.59,s*2.02],.068,shadow);
    f.rod([span,.64,s*span],[-2.02,7.59,s*2.02],.068,shadow);
    f.rod([s*span,.64,-span],[s*2.02,7.59,2.02],.068,shadow);
    f.rod([s*span,.64,span],[s*2.02,7.59,-2.02],.068,shadow);
  }
  f.tube(0,4.07,0,.28,8.06,'#79827a',12);
  f.tube(0,7.87,0,3.05,.29,steel,20);
  f.tube(0,9.50,0,2.75,3.17,'#81958d',20);
  for(const y of [8.10,9.54,10.99])f.tube(0,y,0,2.78,.087,'#637972',20);
  for(let i=0;i<20;i++){
    const a=i*Math.PI/10,b=(i+1)*Math.PI/10;
    const at=(rad,y,angle)=>[Math.cos(angle)*rad,y,Math.sin(angle)*rad];
    f.triangle(at(2.82,11.09,b),at(2.82,11.09,a),[0,11.88,0],i%4===0?galv:'#91a095');
    f.rod(at(3.0,8.02,a),at(3.0,8.55,a),.017,steel);f.rod(at(3.0,8.55,a),at(3.0,8.55,b),.022,steel);
  }
  f.tube(0,11.97,0,.10,.24,steel,8);
  for(const u of [-.20,.20])f.rod([u,.13,2.83],[u,8.51,2.83],.023,steel);
  for(let i=0;i<20;i++)f.rod([-.20,.32+i*.403,2.83],[.20,.32+i*.403,2.83],.017,galv);
}
function drawQuayCrane(m,x,z,yaw){
  const f=fixtureFrame(m,x,z,yaw),paint='#8d7966',shade='#786d60';
  const w=2.65;
  for(const u of [-w,w])for(const v of [-2.0,2.0]){
    f.box(u,.22,v,.85,.45,.85,'#7a8176');
    f.rod([u,.32,v],[u*.52,7.9,v*.50],.125,paint);
  }
  for(const v of [-1,1]){
    f.rod([-w,.66,v*2],[w*.52,7.82,v],.065,shade);
    f.rod([w,.66,v*2],[-w*.52,7.82,v],.066,shade);
  }
  f.box(0,7.98,0,3.31,.34,2.72,shade);
  f.box(-.72,8.74,.20,1.23,1.26,1.34,'#8a998d');
  f.box(-.72,8.90,.878,.97,.45,.022,'#586a66');
  for(const v of [-.52,.52]){
    f.rod([-2.56,8.14,v],[1.10,12.80,v],.11,paint);
    f.rod([1.10,12.80,v],[8.34,14.73,v],.103,paint);
    f.rod([-.41,8.25,v],[8.34,14.73,v],.118,paint);
    for(let i=0;i<6;i++){
      const s=i/6,t=(i+1)/6;
      const a=[-.41+8.75*s,8.25+6.48*s,v],c=[-.41+8.75*t,8.25+6.48*t,v];
      const upper=[1.10+7.24*s,12.80+1.93*s,v];
      f.rod(a,upper,.048,shade);f.rod(upper,c,.041,shade);
    }
  }
  f.box(-2.06,8.38,0,1.56,.67,1.65,'#6f7971');
  f.rod([8.30,14.68,0],[8.30,7.19,0],.018,'#555e58');
  f.rod([8.30,7.18,0],[8.08,6.90,0],.043,'#67736a');
}
function drawTerrainAndQuay(m){
  // The playable streets end above a tidal channel. Low hills surround the
  // basin, with two physical harbor installations set back across the water.
  section(m,'outer-estuary',null,()=>{
    const ground=fixtureFrame(m,0,0);
    ground.box(0,-.52,0,292,.67,266,surface('#707c6e',6));
    ground.box(0,-.151,-73,173,.041,27,'#778d87');
    for(let row=0;row<5;row++)for(let j=0;j<11;j++){
      const u=-77+j*14+hash(row*13+j)*7,v=-86+row*5.1+hash(row*11+j+6)*2.5;
      ground.face([u,-.123,v],[u+.65,-.122,v+.09],[u+2.0,-.121,v+.06],[u+3.20,-.120,v-.025],'#8c9e94');
    }
    // Three continuous low ridges with a gap for the river mouth, individually
    // shaped by broad landforms and lithology. The nearer slopes meet the ground.
    const count=108;
    const ring=(layer,i)=>{
      const a=2*Math.PI*(i%count)/count,cut=.34+.66*(1-Math.pow(Math.max(0,Math.cos(a-2.65)),8));
      const rough=hash((i%count)*2.74+layer*17);
      const ridge=(4.2+3.9*Math.sin(2*a+.54)**2+4.7*Math.cos(3*a-.92)**2+2.0*Math.sin(7*a+.18)**2)*cut;
      const r=[75,94,113,127,145][layer]+2.4*Math.cos(a*4+layer*.38)+1.4*rough;
      const y=[-.21,ridge*.38+.50*rough,ridge*.29,ridge*1.13+rough*1.25,ridge*1.37+rough*2][layer];
      return [Math.cos(a)*r,y,Math.sin(a)*r];
    };
    const colors=['#66796c','#6c7c70','#778a80','#82948c'];
    for(let i=0;i<count;i++)for(let layer=0;layer<4;layer++){
      const a=ring(layer,i),b=ring(layer+1,i),c=ring(layer+1,i+1),d=ring(layer,i+1);
      const tint=shade(colors[layer],.97+.044*hash(i+3*layer));
      quad(m,a,d,c,b,layer===0?surface(tint,6):tint);
    }
  });
  section(m,'estuary-waterworks',{x:-38,y:6,z:-65,radius:10},()=>drawWaterPlant(m,-38,-65));
  section(m,'quay-lifting-gear',{x:43,y:7.3,z:-74,radius:14},()=>drawQuayCrane(m,43,-74,-.33));
  section(m,'quay-deck',{x:5,y:.5,z:-61,radius:60},()=>{
    const f=fixtureFrame(m,4,-60);
    f.box(0,-.13,0,100,.52,2.46,surface('#777b72',2));
    for(let i=0;i<16;i++){
      const u=-47+i*6.15;
      f.tube(u,-.80,-1.12,.18,2.04,'#605e50',8);
      if(i%3===0){f.tube(u,.28,-.85,.13,.39,'#686e65',8);f.tube(u,.48,-.85,.19,.07,'#798077',8);}
    }
  });
}
function drawWindbreak(m){
  for(let cluster=0;cluster<22;cluster++){
    const angle=cluster*Math.PI*2/22+.10*hash(cluster+1),range=73+hash(cluster+8)*11;
    const x=Math.cos(angle)*range,z=Math.sin(angle)*range;
    if(z< -55)continue;
    section(m,'old-windbreak-'+cluster,{x,y:3.0,z,radius:10},()=>{
      for(let tree=0;tree<9;tree++){
        const key=cluster*11+tree,dx=(hash(key+111)-.5)*11,dz=(hash(key+139)-.5)*6,height=3.55+hash(key+222)*3.1;
        const pos=[x+dx,z+dz],base=Math.max(0,(range-74)*.15)-.23,bend=(hash(key+311)-.5)*.55;
        const shadeLeaf=['#566d61','#617566','#62776c','#6c7c6b'][key%4];
        m.cylinder(pos[0],base+height*.28,pos[1],.073,height*.56,'#686e60',6);
        for(let upper=0;upper<3;upper++){
          const belly=.25+upper*.20,peak=.67+upper*.15,spread=height*(.20-upper*.039);
          for(let branch=0;branch<8;branch++){
            const a=branch*Math.PI/4+upper*.44,b=(branch+1)*Math.PI/4+upper*.44;
            const edge=(v,j)=>[pos[0]+bend*belly+Math.cos(v)*spread*(.70+hash(key+j)*.45),
              base+height*(belly+(j%2)*.055),pos[1]+Math.sin(v)*spread*(.72+hash(key+j+8)*.44)];
            tri(m,edge(b,branch+1),edge(a,branch),[pos[0]+bend*peak,base+height*peak,pos[1]],shade(shadeLeaf,.94+branch%3*.045));
          }
        }
      }
    });
  }
}

function drawDistrictGround(m,state){
  box(m,0,-.23,0,142,.40,112,surface('#7c8773',5));
  for(const district of state.districts||[]){
    const paved=['commercial','industrial','civic'].includes(district.kind);
    if(paved)box(m,district.x,-.013,district.y,district.w,.041,district.h,surface('#797c79',1));
  }
  // The former wash apron meets the street asphalt and both pump workshops.
  box(m,0,.002,-.35,25,.022,13.06,surface('#747770',1));
  // Fractured sidewalks, courtyard wear and small grass islands soften the
  // edges of the public pavement. No separate flat green district plates.
  for(const b of state.buildings||[]){
    if(b.kind==='safehouse')continue;
    const f=fixtureFrame(m,b.x,b.y),w=b.w,d=b.h;
    const front=d/2;
    f.box(0,.037,front+.57,w+.64,.045,1.13,surface('#8e9187',2));
    for(let i=0;i<4;i++){
      const u=-w/2+i*(w+.18)/3;
      f.box(u,.062,front+.57,.012,.006,1.0,'#73776d');
    }
  }
}
function drawUtilityLine(m,state){
  const points=[];
  for(const [i,u] of [-56,-42,-28,-9,9,29,46,58].entries()){
    const z=-11.71+(i%2)*.2;
    if(insideBuilding(u,z,state.buildings,.06))continue;
    const f=fixtureFrame(m,u,z),height=5.45+(i%3)*.18;
    section(m,'line-pole-'+i,{x:u,y:2.8,z,radius:3.5},()=>{
      f.tube(0,height*.36,0,.098,height*.72,'#736958',8);
      f.tube(0,height*.83,0,.079,height*.38,'#817766',8);
      f.box(0,height-.18,0,.145,.12,1.91,'#756852');
      for(const v of [-.76,0,.76]){
        f.tube(0,height-.034,v,.042,.18,'#6c736a',7);
        f.tube(0,height+.066,v,.074,.061,'#afb0a0',7);
      }
      if(i===3||i===6){
        f.box(0,height-.82,.32,.43,.08,.61,'#747d72');
        f.tube(0,height-.56,.42,.23,.54,'#9ca39a',10);
        f.tube(0,height-.274,.42,.25,.052,'#7a8175',10);
        f.rod([0,height-.24,.41],[.05,height+.03,.03],.014,'#46504a');
      }
    });
    points.push([u,height+.102,z]);
  }
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    section(m,'overhead-line-'+i,{x:(a[0]+b[0])/2,y:5.45,z:(a[2]+b[2])/2,radius:(b[0]-a[0])/2+1},()=>{
      const f=fixtureFrame(m,0,0);
      for(const v of [-.76,0,.76]){
        let previous=[a[0],a[1],a[2]+v];
        for(let j=1;j<=5;j++){
          const t=j/5,next=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-2.0*t*(1-t),a[2]+(b[2]-a[2])*t+v];
          f.rod(previous,next,.014,'#525b54');previous=next;
        }
      }
    });
  }
}

function drawRoads(m){
  for(const z of [-8,26]){
    box(m,0,.012,z,112,.03,7,surface(PALETTE.asphalt,1));
    for(const side of [-1,1]){
      for(const [left,right] of [[-56,-21],[-13,13],[21,56]]){
        box(m,(left+right)/2,.065,z+side*3.56,right-left,.13,.18,PALETTE.curb);
        box(m,(left+right)/2,.071,z+side*4.18,right-left,.14,1.1,surface('#75766a',2));
      }
    }
    for(let i=0;i<17;i++){
      const x=-50+i*6.2;
      box(m,x,.034,z,2.1+hash(i+2)*.5,.006,.075,'#9c9578');
      for(let k=0;k<2;k++)box(m,x-.6+k*.9,.039,z,.12,.005,.09,'#464b40');
      box(m,x+.6,.035,z+(hash(i+4)-.5)*4.9,.02,.004,.4+hash(i+7),i%2?'#282f28':'#30372d',hash(i+8)*3);
    }
  }
  for(const x of [-17,17]){
    box(m,x,.018,8,7,.035,78,surface(PALETTE.asphalt,1));
    for(const side of [-1,1]){
      for(const [back,front] of [[-31,-12],[-4,22],[30,47]]){
        box(m,x+side*3.56,.067,(back+front)/2,.18,.13,front-back,PALETTE.curb);
        box(m,x+side*4.18,.075,(back+front)/2,1.1,.14,front-back,surface('#75766a',2));
      }
    }
    for(let i=0;i<11;i++)box(m,x,.043,-26+i*6.8,.07,.006,2.45,'#a09a7c');
  }
  for(let i=-3;i<=3;i++)box(m,i*.75,.046,-8,.34,.008,4.9,'#a4a18c');
  // Storm drains and repaired asphalt expose a neglected material history.
  for(const [x,z] of [[-19.7,-11.1],[14.3,22.8],[19.7,-4.9],[-14.3,29.2]]){
    box(m,x,.05,z,.65,.025,.46,'#29382d');
    for(let i=0;i<5;i++)box(m,x-.24+i*.12,.067,z,.027,.012,.39,'#606757');
  }
}
export function buildGroundedEnvironment(m,state,{retainedVegetation=false}={}){
  drawTerrainAndQuay(m);
  if(!retainedVegetation)drawWindbreak(m);
  drawDistrictGround(m,state);
  drawUtilityLine(m,state);
  drawRoads(m);
  for(const building of state.buildings||[]){
    const height=building.kind==='safehouse'?5.5:3.7+building.floors*1.25;
    section(m,building.id,{x:building.x,y:height*.5,z:building.y,radius:Math.hypot(building.w*.5+2,height*.5+1,building.h*.5+2)},()=>drawGroundedBuilding(m,building,state,{retainedVegetation}));
  }
  const cars=[[-24,-8,.05],[-8,-8,.19],[26,-8,-.16],[-17,13,1.51],[17,1,1.62],[17,31,1.48],[-2,26,-.12]];
  cars.forEach(([x,z,yaw],i)=>section(m,'car-'+i,{x,y:.7,z,radius:2.6},()=>drawWreckedCar(m,x,z,yaw,{seed:i*19,retainedVegetation,color:['#566257','#6c6250','#5c6661'][i%3]})));
  // A small number of irregular mature trees, with ground growth concentrated
  // around curb cracks and disused plots. No uniformly spaced ball crowns.
  let trees=0;
  for(let i=0;!retainedVegetation&&i<76&&trees<30;i++){
    const x=-54+hash(i+1)*108,z=-39+hash(i+84)*82;
    if(insideBuilding(x,z,state.buildings,1.0)||onRoad(x,z,.9)||Math.hypot(x-state.safeHouse.x,z-state.safeHouse.y)<8)continue;
    const height=3.6+hash(i+4)*3.1;
    section(m,'tree-'+i,{x,y:height*.5,z,radius:height*.6+2},()=>drawBranchingTree(m,x,z,{height,seed:i*11,dead:i%6===0}));trees++;
  }
  for(let i=0;i<160;i++){
    const x=-52+hash(i+192)*104,z=-38+hash(i+340)*80;
    if(insideBuilding(x,z,state.buildings,.3)||onRoad(x,z,-.2)||Math.hypot(x-state.safeHouse.x,z-state.safeHouse.y)<5)continue;
    if(!retainedVegetation)drawGroundWeeds(m,x,z,i+100,{height:.20+hash(i+52)*.43,density:5});
    if(i%4===0)for(let j=0;j<3;j++)box(m,x+(hash(i+j+2)-.5)*.6,.10,z+(hash(i+j+9)-.5)*.6,.12+hash(i+j+33)*.20,.10,.13+hash(i+j+91)*.18,'#6d6c56',hash(i+j)*3);
  }
  // Street poles, rusted fence sections and utility boxes establish distance.
  for(const [i,[x,z]] of [[-20,-15],[20,18],[-20,32],[20,-24],[0,34]].entries()){
    m.cylinder(x,2.55,z,.045,5.1,'#414b3f',7);
    m.bone([x,5.0,z],[x+.62,5.1,z+.14],.04,'#414b3f');
    box(m,x+.64,5.09,z+.14,.40,.10,.23,'#3a463a');
    box(m,x+.65,5.03,z+.14,.29,.025,.16,state.time.phase==='night'?'#a99c72':'#858c76');
    box(m,x+.80,.44,z+.28,.60,.85,.35,'#5e6a57');
  }
  for(let i=0;i<7;i++){
    const x=-45+i*14;
    for(const side of [-1,1]){
      m.bone([x-2,.6,side*42],[x+2,.6,side*42],.032,'#5c624c');
      m.bone([x-2,1.2,side*42],[x+2,1.2,side*42],.026,'#59604b');
      for(const dx of [-2,0,2])m.bone([x+dx,.04,side*42],[x+dx,1.53,side*42],.046,'#4f5947');
    }
  }
  return {trees,buildings:state.buildings?.length||0,vehicles:cars.length};
}
