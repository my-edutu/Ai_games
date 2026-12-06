import * as THREE from './vendor/three.module.js';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const ease=x=>{const t=clamp(x,0,1);return t*t*(3-2*t);};
const wins=new Set(['escaped','escape','won','win','success']);
/** Connected joints only. All concealment and interaction inputs are public. */
export function adventureExplorerPose(model){
  const root=model.group,body=root.getObjectByName('breathing torso'),head=root.getObjectByName('curious head');
  const legs=[-1,1].map(side=>({hip:root.getObjectByName(`hip ${side}`),knee:root.getObjectByName(`knee ${side}`),ankle:root.getObjectByName(`ankle ${side}`)}));
  const shoulder=root.getObjectByName('shoulder -1'),elbow=root.getObjectByName('elbow -1');
  const lanternShoulder=root.getObjectByName('shoulder 1'),lanternElbow=root.getObjectByName('elbow 1');
  const lantern=root.getObjectByName('swinging lantern');
  const scarf=root.getObjectByName('scarf tail'),eyes=[root.getObjectByName('eye -1'),root.getObjectByName('eye 1')];
  const alertFlare=root.getObjectByName('disclosed threat flare'),lampMaterials=new Set();
  root.getObjectByName('lantern cage').traverse(object=>{if(object.material?.emissiveIntensity>1)lampMaterials.add(object.material);});
  const down=new THREE.Vector3(0,-1,0),forearm=new THREE.Vector3(0,-.15,.025).normalize();
  const target=new THREE.Vector3(),direction=new THREE.Vector3(),pole=new THREE.Vector3(),joint=new THREE.Vector3(),jointDirection=new THREE.Vector3(),lower=new THREE.Vector3(),inverse=new THREE.Quaternion();
  const bendPole=new THREE.Vector3(-1,.3,.8);
  const shoulderRest=new THREE.Quaternion(),elbowRest=new THREE.Quaternion(),shoulderSolved=new THREE.Quaternion(),elbowSolved=new THREE.Quaternion();
  const rootHeading=new THREE.Quaternion();
  const update=model.update.bind(model);let crouch=0,lastRecovery=false,lastWin=false,resultAge=0;
  model.update=(options={})=>{
    update(options);
    const dt=clamp(options.presentationDelta??options.delta??1/60,0,1),reduced=!!options.reducedMotion;
    const result=typeof options.result==='string'?options.result:options.result?.reason??options.result?.status??options.result?.outcome;
    const won=wins.has(result),hidden=!!options.hidden&&!result;
    if(result&&!won){
      // Keep the original truthful loss expression. A checkpoint recovery
      // is a different input and cannot replace a terminal outcome.
      crouch=0;lastRecovery=false;lastWin=false;resultAge=0;alertFlare.visible=false;
      model.groundContacts?.advance(options);
      for(let i=0;i<legs.length;i++)legs[i].hip.position.set(i===0?-.16:.16,.51,0);
      model.groundContacts?.solve();body.position.y-=model.groundContacts?.supportDrop??0;
      root.updateMatrixWorld(true);lantern.parent.getWorldQuaternion(inverse).invert();root.getWorldQuaternion(rootHeading);
      lantern.quaternion.copy(inverse.multiply(rootHeading));
      return;
    }
    const recovering=!!options.recovery&&!result,phase=clamp(options.recovery?.phase??1,0,1);
    // A checkpoint is already authoritative. A brief held reorientation,
    // followed by one supported rise, acknowledges that relocation without
    // inventing a blow, fall or journey from the previous room.
    const recovery=recovering?1-ease((phase-.18)/.72):0;
    if(recovering)crouch=Math.max(hidden?1:0,.88*recovery);
    else if(lastRecovery&&!hidden)crouch=0;
    else crouch+=(Number(hidden)-crouch)*(reduced?1:1-Math.exp(-10*dt));
    if(result)crouch=0;
    lastRecovery=recovering;
    model.groundContacts?.advance(options);
    const cycle=(model.groundContacts?.phase??0)*Math.PI*2,walk=model.groundContacts?.moving?1:0;
    const alert=!result?clamp(Number(options.attentionStrength)||0,0,1):0;
    const breath=reduced||result?0:Math.sin((options.time??0)*2.4)*.006;
    const weight=Math.sin(cycle)*walk;
    body.position.set(weight*.022,.78+breath-walk*.035-crouch*.27-alert*.045,.06*crouch-alert*.035);
    body.rotation.x=walk*.07+crouch*.14+recovery*.12-alert*.06;
    body.rotation.z=-weight*.035+recovery*.055;
    head.rotation.x=-.045+crouch*.04+recovery*.27;
    head.rotation.z=-body.rotation.z*.55-crouch*.045;
    if(hidden&&Number.isFinite(options.attentionHeading)){
      const bearing=Math.atan2(Math.sin(options.attentionHeading-root.rotation.y),Math.cos(options.attentionHeading-root.rotation.y));
      head.rotation.y=clamp(bearing,-.75,.75)*.7;
    }
    shoulder.rotation.set(-weight*.31-alert*.35,-.04*alert,-.14-alert*.10);
    elbow.rotation.set(-.20-alert*.25,0,0);
    lanternShoulder.rotation.set(-.26+weight*.10-alert*.57,0,.25+alert*.14);
    lanternElbow.rotation.set(-.43-alert*.26,0,0);
    alertFlare.visible=false;
    for(const material of lampMaterials)material.emissiveIntensity*=1-.8*crouch;
    if(crouch>.001){
      // The free arm closes toward the chest while the lantern stays tucked
      // inside the silhouette. The head keeps the supplied public bearing.
      shoulder.rotation.set(-.52*crouch,0,-.12);elbow.rotation.x=-.20-.86*crouch;
      lanternShoulder.rotation.set(-.26-.48*crouch,0,.25-.11*crouch);lanternElbow.rotation.x=-.43-.53*crouch;
      for(const eye of eyes)eye.scale.y=Math.min(eye.scale.y,.86+recovery*.12);
    }
    for(let i=0;i<legs.length;i++){
      legs[i].hip.position.set(i===0?-.16:.16,.51-.15*crouch-walk*.035,0);
    }
    model.groundContacts?.solve();
    if(!options.interaction)body.position.y-=model.groundContacts?.supportDrop??0;
    scarf.rotation.x=-walk*.18-crouch*.14-recovery*.07;scarf.rotation.z=-weight*.035;
    if(won){
      resultAge=reduced?2.5:lastWin?Math.min(2.5,resultAge+dt):0;
      const release=ease((resultAge-.28)/.78),settle=ease((resultAge-1.08)/1.10);
      body.position.set(0,.745+.06*release-.025*settle,0);
      body.rotation.set(.07-.11*release+.025*settle,0,-.025*release);
      head.rotation.set(.12-.33*release+.10*settle,0,-.055*release);
      shoulder.rotation.set(-.24-.65*release+.48*settle,0,-.16-.22*release+.10*settle);
      elbow.rotation.set(-.40-.30*release+.12*settle,0,0);
      lanternShoulder.rotation.set(-.40-.55*release+.26*settle,0,.20+.15*release-.07*settle);
      lanternElbow.rotation.set(-.54-.28*release+.20*settle,0,0);
      for(const eye of eyes)eye.scale.y=.98-.15*settle;
      scarf.rotation.set(-.05*release,0,0);
    }else resultAge=0;
    lastWin=won;
    const interaction=options.interaction;
    if(interaction&&!options.result){
      const strength=options.reducedMotion?1:Math.sin(Math.PI*clamp(interaction.phase,0,1));
      body.rotation.x+=.08*strength;head.rotation.x+=.18*strength;
      lanternShoulder.rotation.x=-.95*strength;lanternShoulder.rotation.z=.30;lanternElbow.rotation.x=-.55;
      const contactStrength=interaction.hold?1:clamp(interaction.phase/.28,0,1);
      if(interaction.target&&contactStrength>.01){
        shoulderRest.copy(shoulder.quaternion);elbowRest.copy(elbow.quaternion);
        body.rotation.y=0;root.updateMatrixWorld(true);
        target.copy(interaction.target);body.worldToLocal(target);target.sub(shoulder.position);
        const a=.21,b=Math.hypot(.15,.025),distance=clamp(target.length(),.04,a+b-.001);
        direction.copy(target).normalize();
        pole.copy(bendPole).addScaledVector(direction,-bendPole.dot(direction)).normalize();
        const cosine=clamp((a*a+distance*distance-b*b)/(2*a*distance),-1,1);
        joint.copy(direction).multiplyScalar(a*cosine).addScaledVector(pole,a*Math.sqrt(1-cosine*cosine));
        shoulder.quaternion.setFromUnitVectors(down,jointDirection.copy(joint).normalize());
        lower.copy(direction).multiplyScalar(distance).sub(joint);
        inverse.copy(shoulder.quaternion).invert();lower.applyQuaternion(inverse).normalize();
        elbow.quaternion.setFromUnitVectors(forearm,lower);
        // Reach into contact; keep the actual handle through consecutive turns.
        shoulderSolved.copy(shoulder.quaternion);elbowSolved.copy(elbow.quaternion);
        shoulder.quaternion.slerpQuaternions(shoulderRest,shoulderSolved,contactStrength);
        elbow.quaternion.slerpQuaternions(elbowRest,elbowSolved,contactStrength);
      }
    }
    // Gravity acts in world space even while the torso leans. The actual
    // handle remains attached to the glove; only a small walking lag remains.
    root.updateMatrixWorld(true);lantern.parent.getWorldQuaternion(inverse).invert();root.getWorldQuaternion(rootHeading);
    lantern.quaternion.copy(inverse.multiply(rootHeading));
    if(walk&&!reduced)lantern.rotateX(Math.sin(cycle+.35)*.065);
  };
  return model;
}
