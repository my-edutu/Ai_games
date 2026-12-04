'use strict';

// These opt-in observers belong ONLY to dedicated diagnostic browser runs.
// Never install them in the uninstrumented latency/cadence acceptance cases.
async function installGlAudit(page){
  await page.addInitScript(()=>{
    const prototype=WebGL2RenderingContext.prototype,nativeError=prototype.getError;
    const contexts=new WeakMap(),reports=[];let activeCanvas=null;
    const stateFor=gl=>{
      let state=contexts.get(gl);if(state)return state;
      state={canvasId:gl.canvas.id,generation:0,phase:'initial',operation:0,pendingErrors:[],errors:[],expectedLossErrors:0,recent:[],handles:new WeakMap(),handleId:0};
      contexts.set(gl,state);reports.push(state);
      gl.canvas.addEventListener('webglcontextlost',()=>{state.phase='lost';},true);
      gl.canvas.addEventListener('webglcontextrestored',()=>{state.phase='restored';state.generation++;},true);
      return state;
    };
    const describe=(state,value)=>{
      if(value===null||typeof value!=='object')return value;
      if(ArrayBuffer.isView(value))return{type:value.constructor.name,length:value.length};
      if(state.handles.has(value))return state.handles.get(value);
      return{type:value.constructor?.name||'object'};
    };
    const noteError=(state,error,operation,args)=>{
      if(error===0x9242&&state.phase==='lost'){state.expectedLossErrors++;return;}
      if(!state.pendingErrors.includes(error))state.pendingErrors.push(error);
      if(state.errors.length<16)state.errors.push({error,operation,arguments:args.map(value=>describe(state,value)),
        generation:state.generation,phase:state.phase,at:performance.now(),stack:new Error().stack,recent:state.recent.slice()});
    };
    for(const method of Object.getOwnPropertyNames(prototype)){
      if(['constructor','getError','isContextLost'].includes(method))continue;
      const descriptor=Object.getOwnPropertyDescriptor(prototype,method);
      if(typeof descriptor?.value!=='function')continue;
      const original=descriptor.value;
      Object.defineProperty(prototype,method,{...descriptor,value:function(...args){
        const result=Reflect.apply(original,this,args),state=stateFor(this);
        if(/^create/.test(method)&&result&&typeof result==='object')state.handles.set(result,{type:result.constructor?.name,id:++state.handleId,generation:state.generation});
        if(this.canvas.id!==activeCanvas)return result;
        const operation={method,index:++state.operation};state.recent.push(operation);if(state.recent.length>24)state.recent.shift();
        const error=Reflect.apply(nativeError,this,[]);
        if(error!==0)noteError(state,error,operation,args);
        return result;
      }});
    }
    // Preserve errors for application getError callers as well as the sticky
    // report. Observation must not turn an invalid render into a passing one.
    prototype.getError=function(){const state=stateFor(this);return state.pendingErrors.length?state.pendingErrors.shift():Reflect.apply(nativeError,this,[]);};
    window.__marbleGlAudit={arm(canvasId){
      const gl=document.getElementById(canvasId).getContext('webgl2'),state=stateFor(gl);
      activeCanvas=canvasId;const prior=Reflect.apply(nativeError,gl,[]);
      if(prior!==0)noteError(state,prior,{method:'pre-existing-before-arm',index:0},[]);
    },report(){return{instrumented:true,performanceAcceptance:false,errorsPreservedForApplication:true,
      contexts:reports.map(({handles,...state})=>({...state,firstError:state.errors[0]||null}))};}};
  });
}

async function installProfile(page){
  await page.addInitScript(()=>{
    const records=[],api={},slowCalls=[],states=new Map();
    const boundedPush=(list,value,limit)=>{list.push(value);if(list.length>limit)list.shift();};
    const record=(name,data)=>boundedPush(records,{name,at:performance.now(),...data},360);
    for(const method of ['compileShader','linkProgram','getProgramParameter','getShaderParameter','texImage2D','texStorage2D','bufferData']){
      const original=WebGL2RenderingContext.prototype[method];
      WebGL2RenderingContext.prototype[method]=function(...args){
        const start=performance.now(),result=Reflect.apply(original,this,args),durationMs=performance.now()-start;
        const key=this.canvas.id+':'+method,entry=api[key]||(api[key]={calls:0,totalMs:0,maxMs:0});
        entry.calls++;entry.totalMs+=durationMs;entry.maxMs=Math.max(entry.maxMs,durationMs);
        if(durationMs>=5)boundedPush(slowCalls,{canvasId:this.canvas.id,method,durationMs,at:start},64);
        return result;
      };
    }
    const stateFor=id=>{
      let state=states.get(id);if(state)return state;
      const gl=document.getElementById(id).getContext('webgl2');
      state={gl,id,ext:gl.getExtension('EXT_disjoint_timer_query_webgl2'),pending:[],activeQuery:null,dropped:0};states.set(id,state);
      gl.canvas.addEventListener('webglcontextlost',()=>{
        for(const item of state.pending){gl.deleteSync(item.sync);if(item.query)gl.deleteQuery(item.query);}
        if(state.activeQuery)gl.deleteQuery(state.activeQuery);state.pending=[];state.activeQuery=null;
      });
      gl.canvas.addEventListener('webglcontextrestored',()=>{state.ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');});
      return state;
    };
    const poll=()=>{
      for(const state of states.values()){
        const {gl,ext}=state;if(gl.isContextLost())continue;
        for(let i=state.pending.length-1;i>=0;i--){
          const item=state.pending[i],status=gl.clientWaitSync(item.sync,0,0);
          if(status===gl.TIMEOUT_EXPIRED)continue;
          let gpuMs=null,disjoint=null;
          if(item.query&&ext){
            disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT);
            if(!disjoint&&gl.getQueryParameter(item.query,gl.QUERY_RESULT_AVAILABLE))gpuMs=gl.getQueryParameter(item.query,gl.QUERY_RESULT)/1e6;
            gl.deleteQuery(item.query);
          }
          gl.deleteSync(item.sync);state.pending.splice(i,1);
          record('gpu.queue',{canvasId:state.id,fenceObservedMs:performance.now()-item.at,gpuMs,disjoint,
            waitFailed:status===gl.WAIT_FAILED,pollIncludesMainThreadScheduling:true,gpuDisplayCompletionMeasured:false});
        }
      }
      requestAnimationFrame(poll);
    };
    window.__marbleBrowserProfile={record,
      beforeRender(id){
        const state=stateFor(id),{gl,ext}=state;
        if(state.pending.length>=8){state.dropped++;return;}
        if(ext){state.activeQuery=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,state.activeQuery);}
      },afterRender(id){
        const state=stateFor(id),{gl,ext}=state;
        const query=state.activeQuery;state.activeQuery=null;if(query&&ext)gl.endQuery(ext.TIME_ELAPSED_EXT);
        if(state.pending.length>=8){if(query)gl.deleteQuery(query);return;}
        const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
        state.pending.push({sync,query,at:performance.now()});
      },report(){return{instrumented:true,performanceAcceptance:false,records:records.slice(),api,slowCalls:slowCalls.slice(),
        gpuContexts:[...states.values()].map(state=>({canvasId:state.id,timerQueryAvailable:!!state.ext,pending:state.pending.length,dropped:state.dropped})),
        interpretation:'CPU phase/API timings and optional GPU timer queries; fence latency includes polling/main-thread scheduling, never display completion'};}};
    requestAnimationFrame(poll);
  });
}

module.exports={installGlAudit,installProfile};
