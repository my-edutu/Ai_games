import * as THREE from './vendor/three.module.js';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
/** Connected joints only. All concealment and interaction inputs are public. */
export function adventureExplorerPose(model){
  const root=model.group,body=root.getObjectByName('breathing torso'),head=root.getObjectByName('curious head');
  const legs=[-1,1].map(side=>({hip:root.getObjectByName(`hip ${side}`),knee:root.getObjectByName(`knee ${side}`),ankle:root.getObjectByName(`ankle ${side}`)}));
  const shoulder=root.getObjectByName('shoulder -1'),elbow=root.getObjectByName('elbow -1');
  const lanternShoulder=root.getObjectByName('shoulder 1'),lanternElbow=root.getObjectByName('elbow 1');
  const lantern=root.getObjectByName('swinging lantern');
  const alertFlare=root.getObjectByName('disclosed threat flare'),lampMaterials=new Set();
  root.getObjectByName('lantern cage').traverse(object=>{if(object.material?.emissiveIntensity>1)lampMaterials.add(object.material);});
  const down=new THREE.Vector3(0,-1,0),forearm=new THREE.Vector3(0,-.15,.025).normalize();
  const target=new THREE.Vector3(),direction=new THREE.Vector3(),pole=new THREE.Vector3(),joint=new THREE.Vector3(),jointDirection=new THREE.Vector3(),lower=new THREE.Vector3(),inverse=new THREE.Quaternion();
  const bendPole=new THREE.Vector3(-1,.3,.8);
  const shoulderRest=new THREE.Quaternion(),elbowRest=new THREE.Quaternion(),shoulderSolved=new THREE.Quaternion(),elbowSolved=new THREE.Quaternion();
  const update=model.update.bind(model);let crouch=0;
  model.update=options=>{
    update(options);
    const recovery=options.recovery&&!options.result?1-clamp(options.recovery.phase,0,1):0;
    const dt=Math.min(1,options.presentationDelta??options.delta??1/60),desired=options.hidden&&!options.result?1:.72*recovery;
    if(options.recovery?.phase===0)crouch=Math.max(crouch,.72);
    crouch+= (desired-crouch)*(options.reducedMotion?1:1-Math.exp(-10*dt));
    alertFlare.visible=false;
    for(const material of lampMaterials)material.emissiveIntensity*=1-.8*crouch;
    if(crouch>.001){
      body.position.y-=.27*crouch;body.position.z+=.06*crouch;body.rotation.x+=.13*crouch;
      head.rotation.x-=.1*crouch;
      if(recovery){head.rotation.z+=.16*recovery;body.rotation.x+=.12*recovery;}
      // Two-link leg solve keeps the existing soles planted while both knees fold.
      const upper=.225,lowerLength=Math.hypot(.17,.035),height=.395-.15*crouch;
      const alpha=Math.acos(clamp((height*height+upper*upper-lowerLength*lowerLength)/(2*height*upper),-1,1));
      const beta=Math.acos(clamp((height*height+lowerLength*lowerLength-upper*upper)/(2*height*lowerLength),-1,1));
      const restAnkle=Math.atan2(.035,.17);
      for(const leg of legs){
        leg.hip.position.y=.51-.15*crouch;
        leg.hip.rotation.set(-alpha,0,0);leg.knee.rotation.set(alpha+beta+restAnkle,0,0);
        if(leg.ankle)leg.ankle.rotation.x=-(leg.hip.rotation.x+leg.knee.rotation.x);
      }
      lanternShoulder.rotation.x=-.65;lanternShoulder.rotation.z=.18;lanternElbow.rotation.x=-.8;
    }else for(const leg of legs){leg.hip.position.y=.51;if(leg.ankle)leg.ankle.rotation.x=-.25*(leg.hip.rotation.x+leg.knee.rotation.x);}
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
    // Preserve the lantern's hanging connection after changing its shoulder pose.
    if(crouch>.001||interaction){lantern.rotation.x=-(lanternShoulder.rotation.x+lanternElbow.rotation.x);lantern.rotation.z=-lanternShoulder.rotation.z;}
  };
  return model;
}
