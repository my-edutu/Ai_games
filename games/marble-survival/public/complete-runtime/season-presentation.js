'use strict';
(() => {
  const key='marble-survival.favourite.v1';let favourite=null;
  try{const value=localStorage.getItem(key);if(value!==null&&Number.isSafeInteger(Number(value)))favourite=Number(value);}catch{}
  window.marbleFavouriteId=favourite;
  const follow=document.getElementById('favourite-racer'),note=document.getElementById('studio-career-note');
  const card=document.createElement('aside');card.className='series-card';card.hidden=true;card.setAttribute('aria-label','Championship series standings');
  const heading=document.createElement('h2');heading.textContent='CHAMPIONSHIP SERIES';const list=document.createElement('ol');
  const caption=document.createElement('p');caption.textContent='Ranked by titles, then rounds qualified.';card.append(heading,list,caption);document.querySelector('.stage-grid').append(card);
  function current(){const id=Number(document.querySelector('#studio-roster button[aria-pressed="true"]')?.dataset.id);return window.marbleLatestSnapshot?.marbles.find(m=>m.id===id);}
  let seriesKey='';
  function refresh(){const live=window.marbleLatestSnapshot;if(!live)return;
    const frame=document.querySelector('.broadcast-shell.webgl-ready')?window.marbleRenderFrame:null;
    const s=frame?.snapshot||live;
    const m=current();if(m){const titles=m.career?.championships||0,starts=m.career?.tournaments||0,qualified=m.career?.qualifications||0;
      follow.setAttribute('aria-pressed',String(m.id===favourite));follow.textContent=m.id===favourite?'Following this marble':'Follow this marble';
      note.textContent=`${titles} championship${titles===1?'':'s'} · ${qualified} rounds qualified · ${starts} completed event${starts===1?'':'s'}.`;
    }
    for(const row of document.querySelectorAll('#leaderboard [data-marble-id]'))row.dataset.favourite=String(Number(row.dataset.marbleId)===favourite);
    card.hidden=!['tournament-result','intermission'].includes(s.lifecycle)||Boolean(frame?.replay);
    if(card.hidden){seriesKey='';return;}
    const nextKey=JSON.stringify([s.season?.id,s.runIndex,s.tick,s.lifecycle,favourite,s.season?.completedTournaments]);
    if(nextKey===seriesKey)return;seriesKey=nextKey;
    const ordered=[...s.marbles].sort((a,b)=>(b.career?.championships||0)-(a.career?.championships||0)||(b.career?.qualifications||0)-(a.career?.qualifications||0)||a.number-b.number).slice(0,5);
    list.replaceChildren(...ordered.map(m=>{const li=document.createElement('li');const name=document.createElement('span');name.textContent=`${m.id===favourite?'★ ':''}#${m.number} ${m.name}`;const wins=document.createElement('b');wins.textContent=`${m.career?.championships||0} titles`;li.append(name,wins);return li;}));
  }
  follow?.addEventListener('click',()=>{const m=current();if(!m)return;favourite=favourite===m.id?null:m.id;window.marbleFavouriteId=favourite;try{if(favourite===null)localStorage.removeItem(key);else localStorage.setItem(key,String(favourite));}catch{}refresh();});
  document.getElementById('studio-roster')?.addEventListener('click',()=>queueMicrotask(refresh));
  document.getElementById('studio-roster')?.addEventListener('keydown',()=>queueMicrotask(refresh));
  document.getElementById('open-racer-studio')?.addEventListener('click',()=>requestAnimationFrame(refresh));
  window.addEventListener('marble-snapshot',refresh);window.addEventListener('marble-frame-submitted',refresh);window.addEventListener('marble-render-unavailable',refresh);
})();
