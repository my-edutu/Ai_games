const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

// This exercises the actual journal script with controlled media promises/events.
// It does not establish native decoding, browser playback, layout or listening.
const scriptPath = process.env.MAZE_JOURNAL_TEST_SOURCE || path.resolve(__dirname, '../../public/ai-maze-escape/progress.js');
const script = fs.readFileSync(scriptPath, 'utf8');
const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

function harness() {
  let now = 0, nextTimer = 1;
  const timers = new Map();
  const setTimer = (callback, delay = 0) => {
    const id = nextTimer++;
    timers.set(id, { at: now + delay, callback });
    return id;
  };
  const clearTimer = id => timers.delete(id);
  class Node {
    constructor(tag = 'div') {
      this.tagName = tag.toUpperCase(); this.children = []; this.listeners = new Map();
      this.dataset = {}; this.attributes = {}; this.textContent = ''; this.disabled = false;
      this.paused = true; this.ended = false; this.seeking = false; this.readyState = 0; this.error = null;
      this.currentTime = 0; this.duration = 200; this.playbackRate = 1; this.currentSrc = '';
      this.playCalls = []; this.pauseCalls = 0; this.loadCalls = 0;
    }
    append(...nodes) {
      for (const node of nodes) { node.parentElement = this; this.children.push(node); }
    }
    replaceChildren(...nodes) {
      for (const node of this.children) node.parentElement = null;
      this.children = []; this.append(...nodes);
    }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    removeAttribute(name) { delete this.attributes[name]; }
    getAttribute(name) { return this.attributes[name] ?? null; }
    addEventListener(type, fn, options) {
      if (options?.signal?.aborted) return;
      const list = this.listeners.get(type) || [];
      list.push({ fn, once: Boolean(options?.once) }); this.listeners.set(type, list);
      options?.signal?.addEventListener('abort', () => this.removeEventListener(type, fn), { once: true });
    }
    removeEventListener(type, fn) {
      this.listeners.set(type, (this.listeners.get(type) || []).filter(item => item.fn !== fn));
    }
    emit(type) {
      for (const item of [...(this.listeners.get(type) || [])]) {
        if (item.once) this.removeEventListener(type, item.fn);
        item.fn({ type, target: this, currentTarget: this });
      }
    }
    click() { if (!this.disabled) this.emit('click'); }
    querySelectorAll(selector) {
      const result = [];
      for (const child of this.children) {
        if (child.tagName?.toLowerCase() === selector) result.push(child);
        result.push(...child.querySelectorAll(selector));
      }
      return result;
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
    canPlayType(type) { return type.startsWith('video/mp4') ? '' : 'probably'; }
    play() {
      const pending = deferred(); this.playCalls.push(pending); this.paused = false;
      this.emit('play'); return pending.promise;
    }
    pause() { this.pauseCalls++; this.paused = true; }
    load() { this.loadCalls++; }
    contains(node) { return node === this || this.children.some(child => child.contains(node)); }
    closest() { return null; }
    focus() {}
  }
  const nodes = new Map();
  const byId = id => {
    if (!nodes.has(id)) nodes.set(id, new Node());
    return nodes.get(id);
  };
  const document = new Node('document'); document.hidden = true;
  document.getElementById = byId;
  document.createElement = tag => new Node(tag);
  document.createTextNode = text => { const node = new Node('#text'); node.textContent = text; return node; };
  const window = new Node('window'); window.setTimeout = setTimer; window.clearTimeout = clearTimer;
  const context = vm.createContext({ document, window, URL, console, AbortController,
    location: { href: 'http://journal.test/maze/progress.html', origin: 'http://journal.test', protocol: 'http:' },
    setTimeout: setTimer, clearTimeout: clearTimer,
    fetch: () => { throw new Error('A hidden test document must not fetch.'); }
  });
  vm.runInContext(script, context, { filename: scriptPath });
  function render(id = 'reference') {
    context.testPair = { id, method: 'Unchanged source speed.',
      left: { title: 'Game', video: '/maze/evidence/game.webm', start: 33, end: 41 },
      right: { title: 'Reference', video: `/maze/evidence/${id}.mp4`, videoType: 'video/mp4', start: 0, end: 4.4,
        videoAlternates: [{ url: `/maze/evidence/${id}.webm`, type: 'video/webm; codecs="vp8"' }] }
    };
    vm.runInContext('renderComparison(testPair)', context);
    return byId('comparison-pair').querySelectorAll('video');
  }
  async function advance(ms) {
    const target = now + ms;
    for (let guard = 0; guard < 1000; guard++) {
      const due = [...timers].filter(([, timer]) => timer.at <= target).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      now = due[1].at; timers.delete(due[0]); due[1].callback(); await flush();
      assert.notEqual(guard, 999, 'Timer loop must remain bounded.');
    }
    now = target; await flush();
  }
  async function succeed(videos) {
    for (const video of videos) {
      video.readyState = 4; video.paused = false; video.emit('canplay'); video.emit('playing');
      video.playCalls.at(-1)?.resolve();
    }
    await flush();
  }
  return { render, byId, window, timers, advance, succeed,
    renderTake: take => { context.testTake = take; vm.runInContext('renderPlayer(testTake)', context); return byId('evidence-player'); },
    renderRecord: record => { context.testRecord = record; vm.runInContext('renderRecord(testRecord)', context); },
    rememberRecord: () => vm.runInContext('currentRecord = { comparisons: [testPair] };', context),
    status: () => byId('comparison-play-status').textContent };
}

function assertStopped(h, videos) {
  assert.equal(h.byId('comparison-play').disabled, false, 'The pair button must become usable.');
  assert.ok(videos.every(video => video.paused), 'Both panes must be paused.');
  assert.match(h.status(), /unavailable|could not|cannot|failed|timed out|did not|unable/i, 'Failure must be explicit.');
}

test('exhausted source elements fail before play without starting a lone pane', async () => {
  const h = harness(), videos = h.render();
  for (const source of videos[1].querySelectorAll('source')) source.emit('error');
  h.byId('comparison-play').click(); await flush();
  assertStopped(h, videos);
});

const nodeText = node => [node.textContent, ...node.children.map(nodeText)].join(' ');

test('a standalone source load failure explicitly marks the recording unavailable without relying on video.error', () => {
  const h = harness(), view = h.renderTake({ availability: 'available', title: 'Recorded take',
    video: '/maze/evidence/game.webm', originalUrl: 'https://chatgpt.com/library?file_id=original&account_id=personal' });
  const video = view.querySelector('video');
  video.querySelector('source').emit('error');
  assert.match(nodeText(view), /unavailable evidence, not a reviewed playback/i);
  video.emit('error');
  assert.equal((nodeText(view).match(/unavailable evidence/g) || []).length, 1);
  assert.ok(view.querySelectorAll('a').some(node => node.href.includes('file_id=original')));
});

test('a standalone failed primary source keeps a successful alternate available', () => {
  const h = harness(), view = h.renderTake({ availability: 'available', title: 'Recorded take',
    video: '/maze/evidence/game.mp4', videoAlternates: [{ url: '/maze/evidence/game.webm' }] });
  const video = view.querySelector('video'), sources = video.querySelectorAll('source');
  sources[0].emit('error'); video.readyState = 4; video.emit('canplay');
  assert.doesNotMatch(nodeText(view), /unavailable evidence/i);
  sources[1].emit('error');
  assert.match(nodeText(view), /unavailable evidence/i);
});

test('archived recordings retain their poster, original link and rejected verdict without claiming no capture exists', () => {
  const h = harness(), originalUrl = 'https://chatgpt.com/library?file_id=test-original&account_id=personal';
  const view = h.renderTake({ id: 'older', availability: 'archived', state: 'rejected', title: 'Earlier failed capture',
    statusLabel: 'Capture failed', summary: 'The surviving recording remains incomplete.', provenance: 'Original bytes retained.',
    poster: '/maze/evidence/earlier.png', originalUrl, manifest: '/maze/evidence/earlier-failure.json',
    review: '/maze/evidence/earlier-rejection.md', archivedMedia: [{ filename: 'earlier.webm', sha256: 'a'.repeat(64) }] });
  assert.equal(view.querySelectorAll('video').length, 0);
  assert.equal(view.querySelector('img')?.src, 'http://journal.test/maze/evidence/earlier.png');
  assert.match(nodeText(view), /archived recording/i);
  assert.match(nodeText(view), /capture failed/i);
  assert.doesNotMatch(nodeText(view), /not yet recorded|not yet available|latest integrated candidate/i);
  assert.ok(view.querySelectorAll('a').some(node => node.href === originalUrl));
  assert.ok(view.querySelectorAll('a').some(node => node.href.endsWith('/earlier-rejection.md')));
});

test('a known unavailable recording is not mislabeled as an unrecorded candidate', () => {
  const h = harness(), view = h.renderTake({ availability: 'available', state: 'rejected', title: 'Recorded take',
    statusLabel: 'Rejected', video: 'javascript:bad', summary: 'Recorded earlier.', provenance: 'Preserved.' });
  assert.equal(view.querySelectorAll('video').length, 0);
  assert.match(nodeText(view), /unavailable/i);
  assert.doesNotMatch(nodeText(view), /not yet available|must be captured|latest integrated candidate/i);
});

test('private original navigation includes archives beyond the previous twelve-item limit', () => {
  const h = harness(), record = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../public/ai-maze-escape/progress.json'), 'utf8'));
  record.audit.archivedRecordings = Array.from({ length: 20 }, (_, i) => ({ title: `Preserved original ${i + 1}`,
    url: `https://chatgpt.com/library?file_id=archive-${i + 1}&account_id=personal`, note: 'Original failed evidence retained.' }));
  h.renderRecord(record);
  assert.equal(h.byId('original-recordings').querySelectorAll('li').length, 20);
  assert.match(nodeText(h.byId('original-recordings')), /Preserved original 20/);
});

test('source exhaustion during unresolved play stops both and restores controls', async () => {
  const h = harness(), videos = h.render(); h.byId('comparison-play').click();
  videos[0].readyState = 4; videos[0].emit('playing'); videos[0].playCalls.at(-1).resolve();
  for (const source of videos[1].querySelectorAll('source')) source.emit('error');
  await flush(); assertStopped(h, videos);
});

test('a failed first candidate permits its usable alternate to start normally', async () => {
  const h = harness(), videos = h.render(); h.byId('comparison-play').click();
  videos[1].querySelectorAll('source')[0].emit('error'); await flush();
  assert.equal(h.byId('comparison-play').disabled, true, 'The alternate still has time to start.');
  await h.succeed(videos);
  assert.equal(h.byId('comparison-play').disabled, false);
  assert.ok(videos.every(video => !video.paused));
  assert.match(h.status(), /playing at original speed/i);
  assert.equal(h.timers.size, 0, 'Successful start clears its deadline.');
});

test('unsettled play promises are bounded by a startup deadline', async () => {
  const h = harness(), videos = h.render(); h.byId('comparison-play').click();
  await h.advance(6000); assertStopped(h, videos);
  assert.equal(h.timers.size, 0, 'A failed attempt must not retain its deadline.');
});

test('resolved promises and playing events cannot approve unready media', async () => {
  const h = harness(), videos = h.render(); h.byId('comparison-play').click();
  for (const video of videos) { video.readyState = 2; video.emit('playing'); video.playCalls.at(-1).resolve(); }
  await flush();
  assert.doesNotMatch(h.status(), /^Playing at original speed/i);
  assert.equal(h.byId('comparison-play').disabled, true);
  await h.advance(6000); assertStopped(h, videos);
});

test('one rejected play fails promptly even if the other promise never settles', async () => {
  const h = harness(), videos = h.render(); h.byId('comparison-play').click();
  videos[0].playCalls.at(-1).reject(new Error('Media play rejected.'));
  await flush(); assertStopped(h, videos);
});

test('resolved play waits for later ready media before reporting success', async () => {
  const h = harness(), videos = h.render(); h.byId('comparison-play').click();
  for (const video of videos) { video.readyState = 2; video.playCalls.at(-1).resolve(); }
  await flush();
  assert.doesNotMatch(h.status(), /^Playing at original speed/i);
  videos[0].readyState = 4; videos[0].emit('canplay'); await flush();
  assert.equal(h.byId('comparison-play').disabled, true, 'Both panes must be ready.');
  videos[1].readyState = 4; videos[1].emit('canplay'); await flush();
  assert.equal(h.byId('comparison-play').disabled, false);
  assert.match(h.status(), /playing at original speed/i);
  assert.ok(videos.every(video => !video.paused));
  assert.equal(h.timers.size, 0);
});

test('switching comparison cancels the old attempt and ignores late old events', async () => {
  const h = harness(), old = h.render(); h.byId('comparison-play').click();
  const current = h.render('next');
  assert.ok(old.every(video => video.paused));
  for (const video of old) {
    for (const node of [video, ...video.querySelectorAll('source')]) {
      assert.equal([...node.listeners.values()].flat().length, 0, 'Detached media/source listeners must be removed.');
    }
  }
  assert.equal(h.byId('comparison-play').disabled, false);
  const initialStatus = h.status();
  for (const video of old) { video.emit('error'); for (const source of video.querySelectorAll('source')) source.emit('error'); }
  await flush(); assert.equal(h.status(), initialStatus);
  h.byId('comparison-play').click(); await h.succeed(current);
  const playingStatus = h.status();
  for (const video of old) video.playCalls.at(-1)?.resolve();
  await h.advance(6000);
  assert.equal(h.status(), playingStatus);
  assert.ok(old.every(video => video.paused));
  assert.ok(current.every(video => !video.paused));
  assert.equal(h.byId('comparison-play').disabled, false);
});

test('Pause cancels startup and late promise resolution cannot announce playing', async () => {
  const h = harness(), videos = h.render(); h.byId('comparison-play').click();
  h.byId('comparison-pause').click();
  assert.ok(videos.every(video => video.paused));
  assert.equal(h.byId('comparison-play').disabled, false);
  const pausedStatus = h.status();
  for (const video of videos) { video.readyState = 4; video.playCalls.at(-1)?.resolve(); }
  await h.advance(6000);
  assert.equal(h.status(), pausedStatus);
  assert.ok(videos.every(video => video.paused));
  assert.equal(h.timers.size, 0);
});

test('pagehide stops a pending pair and cancels its deadline and late callbacks', async () => {
  const h = harness(), videos = h.render(); h.byId('comparison-play').click();
  h.window.emit('pagehide');
  assert.ok(videos.every(video => video.paused));
  assert.equal(h.byId('comparison-play').disabled, false);
  const status = h.status();
  for (const video of videos) { video.emit('error'); video.playCalls.at(-1)?.resolve(); }
  await h.advance(6000);
  assert.equal(h.status(), status);
  assert.equal(h.timers.size, 0);
});

test('a usable sequence can start after an earlier attempt timed out', async () => {
  const h = harness(), failed = h.render(); h.byId('comparison-play').click();
  await h.advance(6000); assertStopped(h, failed);
  const good = h.render('recovered'); h.byId('comparison-play').click(); await h.succeed(good);
  assert.equal(h.byId('comparison-play').disabled, false);
  assert.match(h.status(), /playing at original speed/i);
  assert.ok(good.every(video => !video.paused));
  assert.ok(failed.every(video => video.paused));
});

test('a same-mode retry ignores late promises belonging to the timed-out attempt', async () => {
  const h = harness(), videos = h.render(); h.byId('comparison-play').click();
  const earlier = videos.map(video => video.playCalls.at(-1));
  await h.advance(6000); assertStopped(h, videos);
  h.byId('comparison-play').click(); await h.succeed(videos);
  const status = h.status(), pauses = videos.map(video => video.pauseCalls);
  for (const pending of earlier) pending.resolve();
  await h.advance(6000);
  assert.equal(h.status(), status);
  assert.deepEqual(videos.map(video => video.pauseCalls), pauses, 'An old request must not pause a newer successful attempt.');
  assert.ok(videos.every(video => !video.paused));
  assert.equal(h.byId('comparison-play').disabled, false);
  assert.equal(h.timers.size, 0);
});

test('pageshow reconstructs comparison controls after pagehide and accepts a new start', async () => {
  const h = harness(), old = h.render(); h.rememberRecord(); h.byId('comparison-play').click();
  h.window.emit('pagehide'); h.window.emit('pageshow');
  const current = h.byId('comparison-pair').querySelectorAll('video');
  assert.equal(current.length, 2);
  assert.notEqual(current[0], old[0], 'Reopening must reconstruct the disposed comparison listeners.');
  h.byId('comparison-play').click(); await h.succeed(current);
  const status = h.status();
  for (const video of old) { video.emit('error'); video.playCalls.at(-1)?.resolve(); }
  await h.advance(6000);
  assert.match(status, /playing at original speed/i);
  assert.equal(h.status(), status);
  assert.ok(old.every(video => video.paused));
  assert.ok(current.every(video => !video.paused));
  assert.equal(h.byId('comparison-play').disabled, false);
  assert.equal(h.timers.size, 0);
});
