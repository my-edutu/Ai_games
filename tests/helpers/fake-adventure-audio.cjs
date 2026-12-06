'use strict';

// A scheduling/ownership probe, not an audio renderer. Native listening and
// capture-chain measurements cannot be established by this graph stub.
class Parameter {
  constructor(value=0){this.value=value;this.events=[];}
  setValueAtTime(value,at){this.value=value;this.events.push({kind:'set',value,at});return this;}
  linearRampToValueAtTime(value,at){this.value=value;this.events.push({kind:'ramp',value,at});return this;}
  cancelScheduledValues(at){this.events=this.events.filter(event=>event.at<at);return this;}
  cancelAndHoldAtTime(at){return this.cancelScheduledValues(at);}
}
class Node {
  constructor(context,type){this.context=context;this.type=type;this.connections=[];this.disconnected=false;context.nodes.push(this);}
  connect(target){this.connections.push(target);return target;}
  disconnect(){this.connections.length=0;this.disconnected=true;}
}
class Source extends Node {
  constructor(context){super(context,'source');this.playbackRate=new Parameter(1);this.started=false;this.ended=false;this.stopAt=Infinity;}
  start(at=0,offset=0){this.started=true;this.startAt=at;this.offset=offset;this.naturalEnd=this.loop?Infinity:at+(this.buffer.duration-offset)/this.playbackRate.value;}
  stop(at=0){if(this.ended)throw new Error('Source already ended');this.stopAt=at;this.flush();}
  flush(){if(this.started&&!this.ended&&this.context.currentTime>=Math.min(this.stopAt,this.naturalEnd)){
    this.ended=true;this.onended?.();
  }}
}
class FakeAudioContext {
  constructor({sampleRate=48000}={}){
    this.sampleRate=sampleRate;this.currentTime=0;this.state='suspended';this.nodes=[];this.buffers=[];this.listeners=new Map();
    this.destination=new Node(this,'destination');this.destination.channelCount=2;
  }
  createBuffer(channels,length,rate){
    const data=Array.from({length:channels},()=>new Float32Array(length));
    const buffer={length,numberOfChannels:channels,sampleRate:rate,duration:length/rate,getChannelData:channel=>data[channel]};
    this.buffers.push(buffer);return buffer;
  }
  createGain(){const node=new Node(this,'gain');node.gain=new Parameter(1);return node;}
  createBiquadFilter(){const node=new Node(this,'filter');node.frequency=new Parameter();node.Q=new Parameter();return node;}
  createDynamicsCompressor(){const node=new Node(this,'compressor');for(const name of ['threshold','knee','ratio','attack','release'])node[name]=new Parameter();return node;}
  createWaveShaper(){return new Node(this,'waveshaper');}
  createConvolver(){
    const node=new Node(this,'convolver'),context=this;let buffer=null;
    Object.defineProperty(node,'buffer',{get:()=>buffer,set:value=>{
      if(value&&value.sampleRate!==context.sampleRate)throw new Error('Convolver impulse sample-rate mismatch');buffer=value;
    }});return node;
  }
  createStereoPanner(){const node=new Node(this,'panner');node.pan=new Parameter();return node;}
  createBufferSource(){return new Source(this);}
  addEventListener(name,callback){this.listeners.set(name,callback);}
  removeEventListener(name){this.listeners.delete(name);}
  async resume(){this.state='running';this.listeners.get('statechange')?.();}
  async suspend(){this.state='suspended';this.listeners.get('statechange')?.();}
  async close(){this.state='closed';this.listeners.get('statechange')?.();}
  advance(seconds){this.currentTime+=seconds;for(const node of this.nodes)if(node.type==='source')node.flush();}
  activeSources(){return this.nodes.filter(node=>node.type==='source'&&node.started&&!node.ended&&!node.disconnected);}
}
function installAudioStub(t){
  const previous=global.AudioContext,contexts=[];
  global.AudioContext=class extends FakeAudioContext {constructor(options){super(options);contexts.push(this);}};
  t.after(()=>{if(previous===undefined)delete global.AudioContext;else global.AudioContext=previous;});
  return contexts;
}
module.exports={FakeAudioContext,installAudioStub};
