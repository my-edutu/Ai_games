import * as THREE from './vendor/three.module.js';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const ease=x=>{const t=clamp(x,0,1);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
const wins=new Set(['escaped','escape','won','win','success']);
/** Connected acting from public travel, task, guardian mode and arrived result. */
export function adventureExplorerPose(model){
  const root=model.group,body=root.getObjectByName('breathing torso'),head=root.getObjectByName('curious head');
  const legs=[-1,1].map(side=>({hip:root.getObjectByName('hip '+side),knee:root.getObjectByName('knee '+side),ankle:root.getObjectByName('ankle '+side)}));
  const shoulder=root.getObjectByName('shoulder -1'),elbow=root.getObjectByName('elbow -1');
  const lanternShoulder=root.getObjectByName('shoulder 1'),lanternElbow=root.getObjectByName('elbow 1');
  const lantern=root.getObjectByName('swinging lantern'),scarf=root.getObjectByName('scarf tail');
  const eyes=[root.getObjectByName('eye -1'),root.getObjectByName('eye 1')];
  const alertFlare=root.getObjectByName('disclosed threat flare'),lampMaterials=new Set();
  root.getObjectByName('lantern cage').traverse(object=>{if(object.material?.emissiveIntensity>1)lampMaterials.add(object.material);});
  const down=new THREE.Vector3(0,-1,0),forearm=new THREE.Vector3(0,-.15,.025).normalize();
  const target=new THREE.Vector3(),direction=new THREE.Vector3(),pole=new THREE.Vector3(),joint=new THREE.Vector3(),jointDirection=new THREE.Vector3(),lower=new THREE.Vector3();
  const inverse=new THREE.Quaternion(),rootHeading=new THREE.Quaternion(),bendPole=new THREE.Vector3(-1,.3,.8);
  const shoulderRest=new THREE.Quaternion(),elbowRest=new THREE.Quaternion(),shoulderSolved=new THREE.Quaternion(),elbowSolved=new THREE.Quaternion();
  const lastGripShoulder=new THREE.Quaternion(),lastGripElbow=new THREE.Quaternion();
  const reachCorrection=new THREE.Vector3();
  const update=model.update.bind(model);
  let crouch=0,lastRecovery=false,lastWin=false,resultAge=0,lastMode=null,noticeAge=4,hideAge=0;
  let lastMoving=false,hadMotion=false,stopAge=1,lastWeight=0,turnLag=0,lastGrip=false,releaseAge=1;

  function hangLantern(walk,cycle,reduced){
    root.updateMatrixWorld(true);lantern.parent.getWorldQuaternion(inverse).invert();root.getWorldQuaternion(rootHeading);
    lantern.quaternion.copy(inverse.multiply(rootHeading));
    if(walk&&!reduced)lantern.rotateX(Math.sin(cycle+.35)*.09);
  }
  function fitReach(worldTarget){
    root.updateMatrixWorld(true);target.copy(worldTarget);body.worldToLocal(target);target.sub(shoulder.position);
    const excess=target.length()-(.21+Math.hypot(.15,.025)-.002);
    if(excess>0){
      // The chest yields within the existing planted stance before the arm
      // reaches its limit. Neither link is stretched and the actor root stays
      // fixed. This uses the same current, physically moving public grip.
      reachCorrection.copy(target).normalize().multiplyScalar(Math.min(.14,excess)).applyQuaternion(body.quaternion);
      body.position.add(reachCorrection);
      for(const leg of legs){leg.hip.position.x+=reachCorrection.x*.35;leg.hip.position.z+=reachCorrection.z*.35;}
    }
  }
  function holdGrip(worldTarget,strength){
    shoulderRest.copy(shoulder.quaternion);elbowRest.copy(elbow.quaternion);
    root.updateMatrixWorld(true);target.copy(worldTarget);body.worldToLocal(target);target.sub(shoulder.position);
    const a=.21,b=Math.hypot(.15,.025),distance=clamp(target.length(),.04,a+b-.001);
    direction.copy(target).normalize();pole.copy(bendPole).addScaledVector(direction,-bendPole.dot(direction)).normalize();
    const cosine=clamp((a*a+distance*distance-b*b)/(2*a*distance),-1,1);
    joint.copy(direction).multiplyScalar(a*cosine).addScaledVector(pole,a*Math.sqrt(1-cosine*cosine));
    shoulder.quaternion.setFromUnitVectors(down,jointDirection.copy(joint).normalize());
    lower.copy(direction).multiplyScalar(distance).sub(joint);inverse.copy(shoulder.quaternion).invert();lower.applyQuaternion(inverse).normalize();
    elbow.quaternion.setFromUnitVectors(forearm,lower);
    shoulderSolved.copy(shoulder.quaternion);elbowSolved.copy(elbow.quaternion);
    shoulder.quaternion.slerpQuaternions(shoulderRest,shoulderSolved,strength);
    elbow.quaternion.slerpQuaternions(elbowRest,elbowSolved,strength);
  }

  model.update=(options={})=>{
    const previousHeading=root.rotation.y;
    update(options);
    const dt=clamp(options.presentationDelta??options.delta??1/60,0,1),reduced=!!options.reducedMotion,time=options.time??0;
    const result=typeof options.result==='string'?options.result:options.result?.reason??options.result?.status??options.result?.outcome;
    const won=wins.has(result),hidden=!!options.hidden&&!result,contacts=model.groundContacts;
    alertFlare.visible=false;contacts?.advance(options);
    if(result&&!won){
      crouch=0;lastRecovery=false;lastWin=false;resultAge=0;lastGrip=false;releaseAge=1;lastMode=null;
      contacts?.clearStance();
      for(let i=0;i<legs.length;i++)legs[i].hip.position.set(i===0?-.16:.16,.51,0);
      contacts?.solve();body.position.y-=contacts?.supportDrop??0;hangLantern(false,0,reduced);return;
    }

    const recovering=!!options.recovery&&!result,recoveryPhase=clamp(options.recovery?.phase??1,0,1);
    const recovery=recovering?1-ease((recoveryPhase-.18)/.72):0;
    const hasMode=Object.hasOwn(options,'guardianMode');
    const mode=!result&&(hasMode?options.guardianMode:(Number(options.attentionStrength)>0?'pursue':null));
    const noticed=!!mode&&mode!=='patrol'&&Number.isFinite(options.attentionHeading);
    if(noticed&&mode!==lastMode)noticeAge=0;else noticeAge=Math.min(4,noticeAge+dt);
    lastMode=mode;hideAge=hidden?hideAge+dt:0;
    if(hideAge>5.25)hideAge=1.05+(hideAge-1.05)%4.2;
    const notice=noticed&&!reduced?1-ease(noticeAge/.85):0;
    const bearing=noticed?clamp(angle(options.attentionHeading-root.rotation.y),-.9,.9):0;
    const alert=noticed?(mode==='pursue'?1:mode==='investigate'?.6:.4):0;
    // A low held watch alternates with a short look along Pip's already
    // presented route heading. The torso never stands to perform the peek.
    const peekPhase=(Math.max(0,hideAge-1.05)%4.2)/4.2;
    const peek=hidden&&noticed&&mode!=='pursue'&&!reduced&&hideAge>1.05
      ?ease((peekPhase-.12)/.18)*(1-ease((peekPhase-.54)/.18)):0;
    if(recovering)crouch=Math.max(hidden?1:0,.88*recovery);
    else if(lastRecovery&&!hidden)crouch=0;
    else crouch+=(Number(hidden)-crouch)*(reduced?1:1-Math.exp(-8*dt));
    if(result)crouch=0;
    lastRecovery=recovering;
    const cycle=(contacts?.phase??0)*Math.PI*2,walk=contacts?.moving?1:0;
    const weight=-Math.cos(cycle-.64*Math.PI)*walk;
    if(walk){hadMotion=true;lastWeight=weight;stopAge=1;}else if(lastMoving)stopAge=0;else stopAge=Math.min(1,stopAge+dt);
    const stop=!reduced&&!walk&&hadMotion?1-ease(stopAge/.58):0;lastMoving=!!walk;
    const turned=angle(root.rotation.y-previousHeading);
    turnLag=reduced?0:mix(turnLag,clamp(-turned*.65,-.55,.55),1-Math.exp(-7*dt));
    const breath=reduced||result||hidden?0:Math.sin(time*2.4)*.006;
    let pelvisX=weight*.065+lastWeight*.04*stop,pelvisZ=.045*stop;
    let hipHeight=.51-walk*.060-crouch*.16-stop*.06-recovery*.015;
    body.position.set(pelvisX,.78+breath-walk*.060-crouch*.32-stop*.08-notice*.075,.07*crouch+pelvisZ);
    body.rotation.set(walk*.13+crouch*.25+stop*.25+recovery*.12-notice*.12,turnLag,-weight*.105+recovery*.055-notice*.075);
    head.rotation.set(-.045+crouch*(.12-.24*peek)+recovery*.27-notice*.08,-turnLag*.85+bearing*(1-peek*.88),-body.rotation.z*.65-crouch*.045);
    shoulder.rotation.set(-Math.sin(cycle)*.36*walk-alert*.28-notice*.85,0,-.16-notice*.42);
    elbow.rotation.set(-.22-alert*.22-notice*.44,0,0);
    lanternShoulder.rotation.set(-.26+Math.sin(cycle)*.12*walk-alert*.36-notice*.45,0,.28+notice*.18);
    lanternElbow.rotation.set(-.43-alert*.20-notice*.30,0,0);
    for(let i=0;i<eyes.length;i++){
      eyes[i].position.x=(i===0?-1:1)*.145+clamp(bearing*(1-peek),-.8,.8)*.030;
      eyes[i].scale.y=noticed?1.10-notice*.04:reduced?1:(Math.pow(Math.max(0,Math.cos(time*.83)),60)>.88?.12:1);
    }
    for(const material of lampMaterials)material.emissiveIntensity*=1-.8*crouch;
    if(crouch>.001){
      shoulder.rotation.set(-.55*crouch,0,-.12);elbow.rotation.x=-.22-.95*crouch;
      lanternShoulder.rotation.set(-.26-.62*crouch,0,.28-.14*crouch);lanternElbow.rotation.x=-.43-.65*crouch;
      body.position.x+=peek*.035;body.rotation.y+=bearing*.12*crouch;
      for(const eye of eyes)eye.scale.y=Math.min(eye.scale.y,.77+peek*.20+recovery*.20);
    }
    scarf.rotation.set(-walk*.22-crouch*.18-recovery*.07,0,-weight*.055+turnLag*.20);

    const interaction=options.interaction&&!result&&!recovering?options.interaction:null;
    const operating=interaction&&!interaction.approaching;
    const pushing=operating&&interaction.kind==='push';
    let contactStrength=0,gripTarget=null;
    if(pushing){
      const p=clamp(interaction.phase,0,1),brace=reduced?1:ease(p/.32),unload=ease((p-.86)/.14);
      const load=brace*(1-unload*.72),support=weight*.050*load;
      // A wheeled load is pushed with the left glove. The measured root
      // travel supplies every step; phase alone cannot make the feet walk.
      // Keep the chest forward through the roll while the pelvis alternates
      // over the planted legs and the occupied lantern arm balances outside.
      pelvisX=-.025*load+support;pelvisZ=.018*load;
      hipHeight=.51-.095*load-walk*.030*load;
      // Keep the helmet above the real rear handrail; the deeper load comes
      // from the knees/pelvis rather than folding the face through the bar.
      body.position.set(pelvisX,.78-.08*load-walk*.010*load,.15*load);
      body.rotation.set(.43*load,-.10*load+turnLag*.3,-.075*load-weight*.065*load);
      head.rotation.set(-.12*load-body.rotation.x*.22,-body.rotation.y*.7,-body.rotation.z*.6);
      shoulder.rotation.set(-1.05*load,0,-.20);elbow.rotation.set(-.35-.24*load,0,0);
      lanternShoulder.rotation.set(-.28-.25*load+Math.sin(cycle)*.06*walk,0,.32+.29*load);
      lanternElbow.rotation.set(-.42-.22*load,0,0);
      const footing=Math.min(clamp(p/.32,0,1),hadMotion?ease(stopAge/.32):1);
      if(!walk)contacts?.poseStance('push',.235,.115,reduced?1:footing);
      else contacts?.clearStance();
      contactStrength=interaction.hold?1:clamp(p/.28,0,1);
      if(interaction.target&&contactStrength>.01)gripTarget=interaction.target;
      scarf.rotation.set(-.10*load,0,-weight*.035*load);
    }else if(operating){
      const p=clamp(interaction.phase,0,1),tuning=interaction.kind==='tune'||interaction.kind==='return';
      const brace=reduced?1:ease(p/.32),pull=tuning?ease((p-.40)/.46):0,unload=tuning?ease((p-.86)/.14):ease((p-.48)/.28);
      pelvisX=tuning?(-.055*brace+.125*pull)*(1-.6*unload):-.035*brace;
      pelvisZ=tuning?.035*brace-.04*pull:.035*brace;
      hipHeight=.51-.08*brace-.04*pull+.03*unload;
      body.position.set(pelvisX,.78-.10*brace-.03*pull+.075*unload,.12*brace-.13*pull+.04*unload);
      body.rotation.set(.30*brace-.44*pull+.12*unload,-.12*brace+.23*pull-.09*unload,.07*brace-.17*pull+.09*unload);
      head.rotation.set(.10*brace-body.rotation.x*.65,body.rotation.y*-.65,body.rotation.z*-.7);
      shoulder.rotation.set(-.72*brace,0,-.18);elbow.rotation.set(-.68*brace-.2,0,0);
      // The right glove still carries the lantern. Keep it outboard as a
      // counterweight, leaving the left contact hand and crank unobstructed.
      lanternShoulder.rotation.set(-.40-.20*brace+.12*unload,0,.30+.40*brace-.10*unload);
      lanternElbow.rotation.set(-.48-.20*brace,0,0);
      if(!walk)contacts?.poseStance(tuning?(interaction.kind==='return'?'return':'wheel'):'inscription',tuning?.265:.225,tuning?.15:.08,reduced?1:clamp(p/.32,0,1));
      else contacts?.clearStance();
      contactStrength=interaction.hold?1:clamp(p/.28,0,1);
      if(interaction.target&&contactStrength>.01)gripTarget=interaction.target;
      scarf.rotation.x=.10*brace-.18*pull;
    }else if(hidden&&!walk)contacts?.poseStance('conceal',.235,.075,reduced?1:ease(hideAge/.48),.035);
    else if(!walk&&stopAge<.7&&!recovering&&!won)contacts?.poseStance('stop',.20,.035,ease(stopAge/.40),.035);
    else if(!won)contacts?.clearStance();
    if(interaction?.approaching){
      // Anticipate the known task while retaining the measured walk and its
      // support transfer. A target becomes a physical grip only after arrival.
      shoulder.rotation.x-=.22;elbow.rotation.x-=.14;
      lanternShoulder.rotation.z+=.10;head.rotation.x+=.04;
    }

    if(won){
      resultAge=reduced?1.8:lastWin?Math.min(1.8,resultAge+dt):0;
      const phase=reduced?1:clamp(Number.isFinite(options.arrivalPhase)?options.arrivalPhase:resultAge/1.8,0,1);
      const recognize=ease(phase/.25),release=ease((phase-.25)/.40),settle=ease((phase-.65)/.35);
      body.position.set(-.025*recognize+.025*release,.65+.20*release-.10*settle,.035-.055*release+.035*settle);
      body.rotation.set(.22-.34*release+.20*settle,-.34*recognize*(1-release),.07*recognize-.12*release+.07*settle);
      head.rotation.set(.04-.25*release+.27*settle,-.66*recognize*(1-release),-.10*release+.07*settle);
      shoulder.rotation.set(-.45-.95*release+1.22*settle,0,-.25-.65*release+.60*settle);
      elbow.rotation.set(-.75-.35*release+.80*settle,0,0);
      lanternShoulder.rotation.set(-.75-.35*release+.90*settle,0,.25+.36*release-.30*settle);
      lanternElbow.rotation.set(-.80-.12*release+.62*settle,0,0);
      hipHeight=.42+.07*release-.035*settle;pelvisX=body.position.x;pelvisZ=0;
      contacts?.poseStance('arrival',.235,.07,reduced?1:ease(phase/.20),.035);
      for(const eye of eyes)eye.scale.y=1.12-.44*settle;
      scarf.rotation.set(.10*release-.15*settle,0,0);
      lastGrip=false;releaseAge=1;
    }else resultAge=0;
    lastWin=won;
    for(let i=0;i<legs.length;i++)legs[i].hip.position.set((i===0?-.16:.16)+pelvisX,hipHeight+(operating?(i===0?.012:-.012)*(pushing?weight:1):0),pelvisZ);
    if(gripTarget)fitReach(gripTarget);
    contacts?.solve();
    if(!operating&&!won)body.position.y-=contacts?.supportDrop??0;
    if(gripTarget){
      holdGrip(gripTarget,contactStrength);lastGripShoulder.copy(shoulder.quaternion);lastGripElbow.copy(elbow.quaternion);releaseAge=1;
    }else if(!won&&!recovering&&!hidden){
      if(lastGrip)releaseAge=0;else releaseAge=Math.min(1,releaseAge+dt);
      if(releaseAge<.38){
        shoulderRest.copy(shoulder.quaternion);elbowRest.copy(elbow.quaternion);
        shoulder.quaternion.slerpQuaternions(lastGripShoulder,shoulderRest,ease(releaseAge/.38));
        elbow.quaternion.slerpQuaternions(lastGripElbow,elbowRest,ease(releaseAge/.38));
      }
    }else releaseAge=1;
    lastGrip=!!gripTarget;
    hangLantern(walk,cycle,reduced);
  };
  return model;
}
