/** Viewer copy derives only from the current public discoveries and the
 * actually presented mechanism phase. No unseen load, socket or solution is
 * added merely because the chapter's generator contains it.
 */
export function ballastPresentation(snapshot,status={}) {
  const b=snapshot?.adventure?.ballast;if(!b)return null;
  const action=snapshot.adventure.activity,current=action?.tick===snapshot.tick;
  const pending=status.ballastPending===true;
  const studying=status.readingPending===true&&b.winch?.cell===snapshot.currentCell;
  const instructionsRead=b.winch?.instructionsRead===true&&!studying;
  const loads=b.trolleys??[],plates=b.plates??[],notes=[];
  let goal='Explore the ballast works',detail='Find a route through the old goods hall. Study what the rails once carried.';
  if(loads.length||(b.railCells?.length??0)>0){goal='Understand the loading rails';detail='Follow the branches and look for the machinery that controls the way onward.';}
  if(instructionsRead){goal='Match the load markings';detail='Find pushing room around the trolleys. The return winch can undo a mistaken push.';}
  if(studying){goal='Study the return winch';detail='Pip is examining the worn instructions beside the crank.';}
  if(pending){goal=action?.kind==='return'?'Undo the last push':'Move the ballast into place';
    detail=action?.kind==='return'?'The tether is drawing one trolley back along its rail.':'Pip is moving a load one rail section. The pressure bed must settle before it answers.';}
  if(instructionsRead)notes.push({title:'The return winch',copy:'The diagram pairs single- and double-stone loads with matching pressure beds. Turning the winch reverses the last push.'});
  for(const load of loads)notes.push({title:`${load.mass===1?'Single':'Double'}-stone trolley`,copy:'Pip has observed this load on the rail.'});
  for(const plate of plates)notes.push({title:`${plate.requiredMass===1?'Single':'Double'}-stone pressure bed`,
    copy:plate.engaged&&!pending?'This bed is carrying its matching load.':'Its cut markings show the load it was built to carry.'});
  const matched=plates.filter(p=>p.engaged).length;
  const mechanismState=pending?(action?.kind==='return'?'The return winch is drawing the tether':'A ballast load is moving')
    :matched?`${matched} observed pressure bed${matched===1?'':'s'} matched`
    :plates.length?`${plates.length} pressure bed${plates.length===1?'':'s'} discovered`:'The machinery is silent';
  const clueCount=instructionsRead?'The return-winch instructions are understood'
    :loads.length?`${loads.length} load marking${loads.length===1?'':'s'} discovered`:'No load markings studied';
  const intent=studying?'Studying the markings beside the winch':pending&&action?.kind==='return'?'Cranking the return winch'
    :pending?'Putting weight behind the trolley':instructionsRead?'Looking for room to move the loads':'Investigating the goods hall';
  const completionCaption=!current||pending||studying?null:action.kind==='push'?'The trolley has rolled one rail section.'
    :action.kind==='return'?'The tether has returned a trolley to its previous rail position.'
    :action.kind==='read'&&instructionsRead?'The winch diagram shows how the loads and pressure beds work.':null;
  return{goal,detail,intent,clueCount,mechanismState,notes,instructionsRead,completionCaption};
}
