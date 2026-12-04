// The journal map shows remembered observations, never unseen current enemies.
export function mapObservations(game, observerId){
  const observers=observerId?game.survivors.filter(s=>s.id===observerId):game.survivors.filter(s=>s.alive);
  const buildings=new Map(),threats=new Map();
  for(const observer of observers){
    for(const known of observer.memory?.buildings||[])buildings.set(known.id,{...known});
    for(const known of observer.memory?.threats||[])if(game.tick-known.lastSeenTick<300){
      const old=threats.get(known.id);if(!old||known.lastSeenTick>old.lastSeenTick)threats.set(known.id,{...known});
    }
  }
  return {buildings:[...buildings.values()],threats:[...threats.values()]};
}
export function drawTacticalMap(canvas,game,focusX=0,focusZ=0,observerId){
  if(!canvas)return 0;const c=canvas.getContext('2d');if(!c)return 0;
  const w=canvas.width,h=canvas.height;c.clearRect(0,0,w,h);c.fillStyle='#1c2520';c.fillRect(0,0,w,h);
  const px=x=>(x+70)/140*w,pz=z=>(z+56)/112*h;
  const known=mapObservations(game,observerId);
  // The broad road layout is a pre-collapse street map; recent observations are layered over it.
  c.strokeStyle='#5b6152';c.lineWidth=2;
  for(const z of [-8,26]){c.beginPath();c.moveTo(px(-56),pz(z));c.lineTo(px(56),pz(z));c.stroke();}
  for(const x of [-17,17]){c.beginPath();c.moveTo(px(x),pz(-31));c.lineTo(px(x),pz(47));c.stroke();}
  for(const b of known.buildings){c.fillStyle=b.searched?'#888777':'#666e5c';c.fillRect(px(b.x)-3,pz(b.y)-3,6,6);}
  c.fillStyle='#c6ae7c';c.fillRect(px(game.safeHouse.x)-4,pz(game.safeHouse.y)-4,8,8);
  for(const threat of known.threats){c.globalAlpha=Math.max(.25,1-(game.tick-threat.lastSeenTick)/300);c.fillStyle='#bd7b66';c.fillRect(px(threat.x)-1,pz(threat.y)-1,2,2);}
  c.globalAlpha=1;
  for(const survivor of game.survivors)if(survivor.alive){c.fillStyle=survivor.id===observerId?'#eee8ce':'#9fa88b';c.fillRect(px(survivor.x)-2,pz(survivor.y)-2,4,4);}
  c.strokeStyle='#d9d7bd';c.lineWidth=1;c.beginPath();c.arc(px(focusX),pz(focusZ),7,0,Math.PI*2);c.stroke();
  return known.threats.length;
}
