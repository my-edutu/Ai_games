const POLL_MS = 15000;
const FETCH_TIMEOUT_MS = 7000;
const COMPARISON_START_TIMEOUT_MS = 5000;
const MAX_AUDIT_LINKS = 1000;
const byId = id => document.getElementById(id);
const allowedStates = new Set(['rejected', 'pending', 'scoped', 'historical']);
let currentRecord = null;
let currentFingerprint = '';
let selectedTake = null;
let pendingRecord = null;
let timer = 0;
let activeRequest = null;
let stopped = false;
let selectedComparison = null;
let comparisonPlayers = [];
let comparisonGeneration = 0;
let comparisonStartup = null;
let comparisonListeners = [];

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value !== undefined && value !== null) node.textContent = String(value);
  if (className) node.className = className;
  return node;
}

function safeUrl(value, localOnly = false) {
  if (typeof value !== 'string' || !value) return null;
  try {
    const url = new URL(value, location.href);
    if (localOnly) return url.origin === location.origin && url.pathname.startsWith('/maze/') ? url.href : null;
    return url.protocol === 'https:' || (url.origin === location.origin && url.protocol === location.protocol) ? url.href : null;
  } catch { return null; }
}

function link(label, href, className, localOnly = false) {
  const url = safeUrl(href, localOnly);
  if (!url) return element('span', label, className);
  const node = element('a', label, className);
  node.href = url;
  node.target = '_blank';
  node.rel = 'noopener noreferrer';
  return node;
}

function timeLabel(value, short = false) {
  if (!value || !Number.isFinite(Date.parse(value))) return 'Time not recorded';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', ...(short ? {} : { hour: '2-digit', minute: '2-digit' }), timeZone: 'Africa/Lagos' }).format(new Date(value)) + (short ? '' : ' WAT');
}

function badge(label, state) {
  return element('span', label, `status-tag status-${allowedStates.has(state) ? state : 'pending'}`);
}

function listOf(value, max = 20) { return Array.isArray(value) ? value.slice(0, max) : []; }

function setStatus(message) {
  const node = byId('refresh-status');
  if (node.textContent !== message) node.textContent = message;
}

function thumbnail(take) {
  const frame = element('span', null, 'take-thumbnail');
  const source = ['available', 'archived'].includes(take.availability) ? safeUrl(take.poster, true) : null;
  if (!source) {
    frame.append(element('span', take.availability === 'archived' ? 'Archived recording' : take.availability === 'pending' ? 'Not yet recorded' : 'Still unavailable', 'thumbnail-empty'));
    return frame;
  }
  const img = element('img');
  img.src = source;
  img.alt = '';
  img.loading = 'lazy';
  img.addEventListener('error', () => frame.replaceChildren(element('span', 'Still unavailable', 'thumbnail-empty')), { once: true });
  frame.append(img);
  return frame;
}

function renderSelector(captures) {
  const nodes = captures.map(take => {
    const button = element('button', null, 'take-button');
    button.type = 'button';
    button.dataset.take = take.id;
    button.setAttribute('aria-pressed', String(take.id === selectedTake));
    button.setAttribute('aria-controls', 'evidence-player');
    const copy = element('span', null, 'take-copy');
    const takeStatus = `${take.availability === 'archived' ? 'Archived · ' : ''}${take.statusShort || take.statusLabel}`;
    copy.append(element('span', take.eyebrow, 'label'), element('span', take.shortTitle, 'take-title'), element('span', takeStatus, `take-status ${take.state === 'pending' ? 'pending' : ''}`));
    button.append(thumbnail(take), copy);
    button.addEventListener('click', () => {
      if (selectedTake === take.id) return;
      byId('evidence-player').querySelector('video')?.pause();
      selectedTake = take.id;
      for (const item of byId('take-selector').querySelectorAll('button')) item.setAttribute('aria-pressed', String(item.dataset.take === selectedTake));
      renderPlayer(take);
    });
    return button;
  });
  byId('take-selector').replaceChildren(...nodes);
}

function renderPlayer(take) {
  const main = element('div', null, 'player-main');
  const videoSource = take.availability === 'available' ? safeUrl(take.video, true) : null;
  const stillSource = ['available', 'archived'].includes(take.availability) ? safeUrl(take.poster, true) : null;
  if (videoSource) {
    const frame = element('div', null, 'media-frame');
    const video = element('video');
    video.controls = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.setAttribute('aria-label', `${take.title}. ${take.audioNote || 'Audio coverage is not recorded.'}`);
    video.setAttribute('aria-describedby', 'current-recording-description');
    if (stillSource) video.poster = stillSource;
    let unavailable = false;
    const showUnavailable = () => {
      if (unavailable) return;
      unavailable = true;
      const message = element('p', 'The recording could not be loaded. This is unavailable evidence, not a reviewed playback.', 'media-error');
      message.setAttribute('role', 'status');
      main.append(message);
    };
    const failedSources = new Set();
    const sources=[{url:videoSource,type:take.videoType},...(take.videoAlternates||[]).slice(0,3)];
    for(const item of sources){
      const url=safeUrl(item.url,true);if(!url)continue;
      const source=element('source');source.src=url;
      source.type=item.type||(url.endsWith('.mp4')?'video/mp4':'video/webm');
      source.addEventListener('error', () => {
        failedSources.add(source);
        if (failedSources.size === video.querySelectorAll('source').length) showUnavailable();
      }, { once: true });
      video.append(source);
    }
    video.append(element('p', 'Your browser cannot play this recording. Use the original recording link below.'));
    video.addEventListener('play', () => { setStatus('Record refreshes quietly; playing footage is preserved.'); });
    video.addEventListener('ended', () => { if (pendingRecord) setStatus('New evidence is available. Use “Load new evidence” to update.'); });
    video.addEventListener('error', showUnavailable, { once: true });
    frame.append(video);
    main.append(frame);
    const caption = element('div', null, 'player-caption');
    caption.append(element('span', take.mediaLabel || 'Original browser recording'));
    const mediaLinks = element('span');
    mediaLinks.append(link(take.videoLinkLabel || 'Open recording ↗', take.video, null, true));
    if (stillSource) mediaLinks.append(document.createTextNode(' · '), link('Full frame ↗', take.poster, null, true));
    if (take.originalUrl) mediaLinks.append(document.createTextNode(' · '), link('Private original ↗', take.originalUrl));
    caption.append(mediaLinks);
    main.append(caption);
    if (take.encodingNote) {
      const encoding = element('p', take.encodingNote, 'media-copy-note');
      if (take.transcodeManifest) encoding.append(document.createTextNode(' '), link('Copy provenance ↗', take.transcodeManifest, null, true));
      main.append(encoding);
    }
  } else if (take.availability === 'archived') {
    if (stillSource) {
      const frame = element('div', null, 'media-frame');
      const still = element('img');
      still.src = stillSource;
      still.alt = take.posterAlt || `Retained original still from ${take.title}. The recording is archived.`;
      frame.append(still);
      main.append(frame);
    }
    const archive = element('div', null, 'media-archive');
    archive.append(element('p', 'Archived recording', 'label'), element('h3', 'Original footage preserved.'),
      element('p', take.archiveNote || 'This recording is preserved in the private original archive. Its historical verdict and capture limitations still apply.'));
    if (take.originalUrl) archive.append(link('Open the original archive ↗', take.originalUrl, 'text-link'));
    if (stillSource) archive.append(link('Open the retained full frame ↗', take.poster, 'text-link', true));
    const media = listOf(take.archivedMedia, 4);
    if (media.length) {
      const identities = element('details', null, 'archived-identities');
      identities.append(element('summary', 'Preserved file identities'));
      for (const item of media) identities.append(element('p', `${item.filename} · SHA-256 ${item.sha256}${item.bytes ? ` · ${item.bytes.toLocaleString('en-GB')} bytes` : ''}`));
      archive.append(identities);
    }
    main.append(archive);
  } else {
    const empty = element('div', null, 'media-empty');
    if (take.availability === 'pending') empty.append(element('p', 'Capture pending', 'label'), element('h3', 'Recording not yet available.'), element('p', 'This source still needs an actual recording before its appearance or movement can be assessed.'));
    else empty.append(element('p', 'Recording unavailable here', 'label'), element('h3', 'The recording could not be loaded.'), element('p', 'This does not change its recorded history or review status. Check its manifest and original archive below.'));
    if (take.originalUrl) empty.append(link('Open the original archive ↗', take.originalUrl, 'text-link'));
    main.append(empty);
  }
  const info = element('div', null, 'player-info');
  info.append(badge(take.statusLabel, take.state), element('h3', take.title));
  const description = element('p', take.summary);
  description.id = 'current-recording-description';
  info.append(description);
  if (take.audioNote) info.append(element('p', take.audioNote));
  const provenance = element('p', take.provenance, 'player-provenance');
  if (take.recordedAt) provenance.append(document.createElement('br'), element('span', `Recorded ${timeLabel(take.recordedAt)}.`));
  info.append(provenance);
  if (take.manifest) info.append(link('Read the capture manifest ↗', take.manifest, 'text-link', true));
  if (take.review) info.append(link(take.reviewLinkLabel || 'Read the retained verdict ↗', take.review, 'text-link', true));
  byId('evidence-player').replaceChildren(main, info);
}

function renderReviews(reviews) {
  byId('reviews').replaceChildren(...listOf(reviews, 32).map(review => {
    const card = element('article', null, 'review-card');
    card.append(badge(review.verdict, review.state), element('h3', review.title), element('p', review.summary), element('p', review.provenance, 'review-provenance'));
    if (review.source) card.append(link(review.sourceLabel || 'Inspect the source ↗', review.source, 'text-link'));
    const sources = listOf(review.links, 4);
    if (sources.length) {
      const extra = element('div', null, 'review-links');
      extra.append(...sources.map(source => link(`${source.title} ↗`, source.url)));
      card.append(extra);
    }
    return card;
  }));
}

function listenToComparison(node, type, listener) {
  node.addEventListener(type, listener);
  comparisonListeners.push(() => node.removeEventListener(type, listener));
}

function clearComparison() {
  comparisonStartup?.finish(false);
  comparisonPlayers.forEach(({video}) => video.pause());
  comparisonListeners.forEach(remove => remove());
  comparisonListeners = [];
  comparisonPlayers = [];
  byId('comparison-play').disabled = false;
}

function unavailableComparisonSource(player) {
  if (!comparisonPlayers.includes(player)) return;
  player.sourceFailed = true;
  const message = 'A comparison source is unavailable. Both excerpts are paused. Open the sources or choose another sequence.';
  if (comparisonStartup) comparisonStartup.finish(false, message);
  else {
    comparisonPlayers.forEach(({video}) => video.pause());
    byId('comparison-play').disabled = false;
    byId('comparison-play-status').textContent = message;
  }
}

function startComparison() {
  comparisonStartup?.finish(false);
  const players = [...comparisonPlayers], generation = comparisonGeneration;
  const button = byId('comparison-play'), status = byId('comparison-play-status');
  const started = new Set(), removeListeners = [];
  let finished = false, succeeded = false, deadline = 0;
  const attempt = {
    finish(success, message) {
      if (finished) return;
      finished = true;
      succeeded = success;
      clearTimeout(deadline);
      removeListeners.forEach(remove => remove());
      if (!success) players.forEach(({video}) => video.pause());
      if (comparisonStartup === attempt) {
        comparisonStartup = null;
        button.disabled = false;
        if (message && generation === comparisonGeneration && !stopped) status.textContent = message;
      }
    }
  };
  comparisonStartup = attempt;
  button.disabled = true;
  status.textContent = 'Starting both excerpts. Both will pause if a source is unavailable or cannot start within five seconds.';
  const fail = message => attempt.finish(false, message);
  const checkStarted = () => {
    if (finished || comparisonStartup !== attempt || generation !== comparisonGeneration || stopped) return;
    if (players.every(player => started.has(player) && player.video.readyState >= 3 && !player.video.paused && !player.video.seeking)) {
      attempt.finish(true, 'Playing at original speed. These are corresponding situations, not frame-locked performances.');
    }
  };
  if (players.length !== 2 || players.some(player => player.sourceFailed || player.video.error)) {
    fail('Both excerpts could not start because a source is unavailable. Open the sources or choose another sequence.');
    return;
  }
  deadline = window.setTimeout(() => fail('Both excerpts could not start within five seconds. Both are paused. Open the sources or choose another sequence.'), COMPARISON_START_TIMEOUT_MS);
  byId('evidence-player').querySelector('video')?.pause();
  for (const player of players) {
    const {video, start} = player;
    player.startupAttempt = attempt;
    for (const event of ['canplay', 'playing', 'seeked']) {
      video.addEventListener(event, checkStarted);
      removeListeners.push(() => video.removeEventListener(event, checkStarted));
    }
    try {
      video.pause();
      video.currentTime = start;
      video.playbackRate = 1;
      Promise.resolve(video.play()).then(() => {
        if (finished || comparisonStartup !== attempt || generation !== comparisonGeneration || stopped) {
          if (!succeeded && player.startupAttempt === attempt) video.pause();
          return;
        }
        started.add(player);
        checkStarted();
      }, () => {
        if (!finished) fail('Both excerpts could not start. Both are paused. Use the individual controls or open the sources.');
      });
    } catch {
      fail('Both excerpts could not start. Both are paused. Use the individual controls or open the sources.');
    }
    if (finished) break;
  }
}

function renderComparison(pair) {
  comparisonGeneration++;
  clearComparison();
  const panes=[];
  for(const side of [pair.left,pair.right]){
    const figure=element('figure',null,'comparison-pane'),source=safeUrl(side?.video,true);
    figure.append(element('h4',side?.title||'Source unavailable'));
    if(source){
      const video=element('video');video.controls=true;video.playsInline=true;video.muted=true;video.preload='metadata';
      const sources=[{url:source,type:side.videoType},...listOf(side.videoAlternates,3)],mediaSources=[];
      for(const item of sources){
        const url=safeUrl(item.url,true);if(!url)continue;
        const mediaSource=element('source');mediaSource.src=url;
        mediaSource.type=item.type||(url.endsWith('.mp4')?'video/mp4':'video/webm');
        mediaSources.push(mediaSource);
        video.append(mediaSource);
      }
      video.append(element('p','Your browser cannot play these sources. Use the original source or viewing-copy link below.'));
      video.setAttribute('aria-label',`${side.title}. ${side.note||'See comparison method.'}`);
      for(const event of ['play','pointerdown','keydown'])listenToComparison(video,event,()=>video.dataset.engaged='true');
      const start=Number.isFinite(side.start)&&side.start>=0?side.start:0,end=Number.isFinite(side.end)&&side.end>start?side.end:null;
      const viableSources=mediaSources.filter(item=>!item.type||video.canPlayType(item.type)!==''),failedSources=new Set();
      const player={video,start,end,sourceFailed:viableSources.length===0};comparisonPlayers.push(player);
      for(const item of mediaSources)listenToComparison(item,'error',()=>{
        failedSources.add(item);
        if(viableSources.every(candidate=>failedSources.has(candidate)))unavailableComparisonSource(player);
      });
      listenToComparison(video,'loadedmetadata',()=>{if(start<video.duration)video.currentTime=start;});
      listenToComparison(video,'timeupdate',()=>{if(end!==null&&video.currentTime>=end&&!video.paused)video.pause();});
      listenToComparison(video,'error',()=>unavailableComparisonSource(player));
      figure.append(video);
      const caption=element('figcaption',side.note||'');caption.append(document.createTextNode(' '),link('Open original source ↗',side.video,null,true));
      for(const alternate of listOf(side.videoAlternates,3))caption.append(document.createTextNode(' · '),link('Open WebM viewing copy ↗',alternate.url,null,true));
      if(side.transcodeManifest)caption.append(document.createTextNode(' · '),link('Copy provenance ↗',side.transcodeManifest,null,true));
      figure.append(caption);
    }else figure.append(element('p','This source is not available.','media-error'));
    panes.push(figure);
  }
  byId('comparison-pair').replaceChildren(...panes);
  byId('comparison-method').textContent=pair.method;
  byId('comparison-play-status').textContent='Both players begin muted. Their original playback speeds are retained.';
  const unavailable=comparisonPlayers.find(player=>player.sourceFailed);
  if(unavailable)unavailableComparisonSource(unavailable);
}

function renderComparisons(pairs) {
  const items=listOf(pairs,24);byId('comparison-viewer').hidden=!items.length;
  if(!items.length){comparisonGeneration++;clearComparison();return;}
  if(!items.some(item=>item.id===selectedComparison))selectedComparison=items[0].id;
  const select=byId('comparison-select');select.replaceChildren(...items.map(item=>{const option=element('option',item.title);option.value=item.id;return option;}));
  select.value=selectedComparison;
  select.onchange=()=>{selectedComparison=select.value;const pair=items.find(item=>item.id===selectedComparison);if(pair)renderComparison(pair);};
  renderComparison(items.find(item=>item.id===selectedComparison));
}

function renderPerformance(performance) {
  byId('performance-summary').textContent = performance.summary;
  byId('performance-limit').textContent = performance.limit;
  byId('performance-rows').replaceChildren(...listOf(performance.records, 16).map(record => {
    const row = element('tr');
    const name = element('th');
    name.scope = 'row';
    name.append(link(record.title, record.manifest, null, true), element('span', record.note, 'row-note'));
    row.append(name, ...['p50', 'p95', 'p99'].map(key => element('td', `${record[key]} ms`)), element('td', record.samples));
    return row;
  }));
}

function renderReferences(references) {
  byId('reference-list').replaceChildren(...listOf(references, 8).map(reference => {
    const row = element('div', null, 'reference-row');
    const coverage = element('div', null, 'reference-coverage');
    coverage.append(element('p', reference.coverage));
    const sources = listOf(reference.sources, 4);
    if (sources.length) {
      const sourceLinks = element('div', null, 'reference-sources');
      sourceLinks.append(...sources.map(source => link(`${source.label} ↗`, source.url)));
      coverage.append(sourceLinks);
    }
    row.append(link(`${reference.title} ↗`, reference.url, 'reference-name'), element('p', reference.focus, 'reference-focus'), coverage);
    return row;
  }));
}

function renderRecord(data) {
  const captures = listOf(data.captures, 32);
  if (!selectedTake) selectedTake = data.featuredCapture || 'round-1';
  if (!captures.some(take => take.id === selectedTake)) selectedTake = captures.find(take => take.availability === 'available')?.id || captures[0]?.id;
  byId('overall-status').textContent = data.status.title;
  byId('overall-summary').textContent = data.status.summary;
  byId('next-evidence').textContent = data.status.nextEvidence;
  byId('updated-at').textContent = timeLabel(data.updatedAt);
  byId('updated-at').dateTime = data.updatedAt;
  byId('comparison-note').textContent = data.comparisonNote;
  renderSelector(captures);
  if (captures.length) renderPlayer(captures.find(take => take.id === selectedTake));
  renderComparisons(data.comparisons);
  renderReviews(data.reviews);
  byId('wait-summary').textContent = data.authority.waitSummary || 'The newer paired audit uses a conventional median; the earlier upper-order waiting statistic remains a separate historical calculation.';
  byId('authority-method').replaceChildren(...listOf(data.authority.method).map(item => element('p', item)));
  renderPerformance(data.performance);
  renderReferences(data.references);
  byId('reference-evidence').replaceChildren(...listOf(data.referenceEvidence, 6).map(item => link(`${item.title} ↗`, item.url)));
  byId('gaps').replaceChildren(...listOf(data.gaps, 10).map(gap => {
    const row = element('li');
    row.append(element('h3', gap.title), element('p', gap.summary), element('span', gap.nextEvidence, 'gap-owner'));
    return row;
  }));
  byId('source-status').textContent = data.audit.sourceStatus;
  byId('publication-status').textContent = data.audit.publicationStatus || 'Publication state is recorded separately from source and capture identity. See the publication receipts in the evidence list.';
  byId('preview-note').textContent = data.audit.previewNote || 'Each visitor starts an independent expedition in the private browser preview.';
  const gameUrl = safeUrl(data.audit.gameUrl);
  for (const gameLink of document.querySelectorAll('[data-game-link]')) {
    gameLink.hidden = !gameUrl;
    if (gameUrl) {
      gameLink.href = gameUrl;
      gameLink.title = 'The private browser preview starts an independent expedition for each visitor.';
    }
    else gameLink.removeAttribute('href');
  }
  const pr = byId('current-pr');
  pr.replaceChildren(data.audit.currentPr ? link(data.audit.currentPr.label, data.audit.currentPr.url) : element('span', 'Current pull-request record unavailable.'));
  const auditTotal = Array.isArray(data.audit.links) ? data.audit.links.length : 0;
  const auditLinks = listOf(data.audit.links, MAX_AUDIT_LINKS);
  byId('audit-links').replaceChildren(...auditLinks.map(item => link(`${item.title} ↗`, item.url)));
  byId('audit-link-count').textContent = `(${auditLinks.length} of ${auditTotal})`;
  if(auditTotal>auditLinks.length)byId('audit-links').append(link(`Open the complete JSON evidence index for all ${auditTotal} records ↗`,'/maze/progress.json',null,true));
  const originals = listOf(data.audit.archivedRecordings, MAX_AUDIT_LINKS);
  const archive = byId('original-recordings');
  archive.replaceChildren();
  if (originals.length) {
    archive.append(element('h3', 'Private original recordings'));
    const list = element('ul', null, 'original-recording-list');
    for (const original of originals) {
      const item = element('li');
      item.append(link(`${original.title} ↗`, original.url), element('p', original.note));
      list.append(item);
    }
    archive.append(list);
    if (data.audit.archiveIndex) archive.append(link(`${data.audit.archiveIndex.title} ↗`, data.audit.archiveIndex.url, 'text-link'));
  }
  currentRecord = data;
  currentFingerprint = JSON.stringify(data);
  pendingRecord = null;
  byId('apply-update').hidden = true;
}

function isValidRecord(data) {
  return data?.version === 2 && typeof data.updatedAt === 'string' && data.status && Array.isArray(data.captures) && data.captures.length > 0 && data.authority && data.performance && data.audit;
}

function scheduleRefresh() {
  clearTimeout(timer);
  if (!stopped && !document.hidden) timer = window.setTimeout(refresh, POLL_MS);
}

async function refresh() {
  if (stopped || activeRequest || document.hidden) return;
  clearTimeout(timer);
  activeRequest = new AbortController();
  const timeout = window.setTimeout(() => activeRequest?.abort(), FETCH_TIMEOUT_MS);
  byId('refresh-button').disabled = true;
  try {
    const response = await fetch('/maze/progress.json', { cache: 'no-store', signal: activeRequest.signal, credentials: 'same-origin' });
    if (!response.ok) throw new Error('Evidence response unavailable');
    const data = await response.json();
    if (!isValidRecord(data)) throw new Error('Unrecognized evidence record');
    const fingerprint = JSON.stringify(data);
    if (fingerprint !== currentFingerprint) {
      const activeMedia = [...document.querySelectorAll('video')].some(video=>(video.closest('#comparison-viewer')?video.dataset.engaged==='true':!video.paused||video.currentTime>0)&&!video.ended);
      const focusInsideContent = ['evidence-player', 'comparison-viewer', 'take-selector', 'reviews', 'authority-method', 'performance-rows', 'reference-list', 'gaps', 'audit-links', 'original-recordings'].some(id => byId(id).contains(document.activeElement));
      if (currentRecord && (activeMedia || focusInsideContent)) {
        pendingRecord = data;
        byId('apply-update').hidden = false;
        setStatus('New evidence available; your current view is preserved.');
      } else {
        renderRecord(data);
        setStatus('Current record loaded · checks every 15 seconds');
      }
    } else if (!pendingRecord) setStatus('Current record loaded · checks every 15 seconds');
  } catch (error) {
    if (!stopped) setStatus(currentRecord ? 'Refresh unavailable · showing the last loaded record' : 'Evidence record unavailable · current status cannot be refreshed');
  } finally {
    clearTimeout(timeout);
    activeRequest = null;
    byId('refresh-button').disabled = false;
    scheduleRefresh();
  }
}

byId('refresh-button').addEventListener('click', refresh);
byId('apply-update').addEventListener('click', () => {
  if (!pendingRecord) return;
  byId('evidence-player').querySelector('video')?.pause();
  renderRecord(pendingRecord);
  setStatus('New evidence loaded.');
  byId('refresh-button').focus();
});
byId('comparison-play').addEventListener('click',startComparison);
byId('comparison-pause').addEventListener('click',()=>{comparisonStartup?.finish(false);comparisonPlayers.forEach(({video})=>video.pause());byId('comparison-play-status').textContent='Both excerpts paused.';});
document.addEventListener('visibilitychange', () => {
  clearTimeout(timer);
  if (!document.hidden) refresh();
});
window.addEventListener('pagehide', () => { stopped = true; clearTimeout(timer); activeRequest?.abort(); comparisonGeneration++; clearComparison(); });
window.addEventListener('pageshow', () => { if (stopped) { stopped = false; if(currentRecord)renderComparisons(currentRecord.comparisons); refresh(); } });
refresh();
