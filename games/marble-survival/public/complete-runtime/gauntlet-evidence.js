'use strict';
// Bounded data-only progress updates. Every candidate points to an actual capture.
fetch('/gauntlet-candidates.json',{cache:'no-store'}).then(r=>r.ok?r.json():[]).then(candidates=>{
  const root=document.getElementById('candidate-updates');
  for(const c of candidates.slice(-8)){
    const article=document.createElement('article');article.className='candidate';
    const title=document.createElement('h3');title.textContent=c.title;article.append(title);
    const video=document.createElement('video');video.controls=true;video.preload='metadata';video.playsInline=true;video.src=c.video;video.poster=c.poster;article.append(video);
    const description=document.createElement('p');description.textContent=c.description;article.append(description);
    if(c.report){const link=document.createElement('a');link.href=c.report;link.textContent='Raw capture evidence';article.append(link);}
    root.append(article);
  }
}).catch(()=>{});
