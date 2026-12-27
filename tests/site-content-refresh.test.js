import { setImmediate } from "node:timers";
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSiteContentStore } from '../src/utils/siteContentStore.js';
import { reviewSection, googleReviewUrl } from '../src/utils/reviewContent.js';
const settle = () => new Promise(resolve => setImmediate(resolve));
function environment() {
  const browser = new EventTarget();
  const page = new EventTarget();
  page.hidden = false;
  browser.navigator = { onLine:true };
  let timer, clears = 0, intervals = 0;
  browser.setInterval = callback => { timer = callback; intervals++; return 1; };
  browser.clearInterval = () => { clears++; };
  browser.localStorage = { setItem() {} };
  return { browser,page,tick:() => timer(),counts:() => ({clears,intervals}) };
}
test('shared polling refreshes edits and additions for all consumers and cleans up', async () => {
  const env = environment();
  let version = { title:'Original',items:[{name:'First',rating:5}] }, calls = 0;
  const store = createSiteContentStore({ ...env,defaults:{},load:async () => {calls++;return {reviews:version};} });
  let notifications = 0;
  const off1 = store.subscribe(() => notifications++), off2 = store.subscribe(() => notifications++);
  await settle();
  assert.equal(calls,1);
  assert.equal(env.counts().intervals,1);
  version = {title:'Edited',items:[{name:'First edited',rating:4},{name:'Added',rating:5}]};
  env.tick(); await settle();
  assert.deepEqual(store.getSnapshot().reviews,version);
  assert.equal(notifications,4);
  env.page.hidden = true; env.tick(); await settle(); assert.equal(calls,2);
  env.page.hidden = false; env.page.dispatchEvent(new Event('visibilitychange')); await settle(); assert.equal(calls,3);
  off1(); assert.equal(env.counts().clears,0);
  off2(); assert.equal(env.counts().clears,1);
});
test('saving during an old request forces a fresh load after it finishes', async () => {
  const env = environment(); let resolveOld, calls = 0;
  const store = createSiteContentStore({ ...env,defaults:{},load:() => ++calls === 1 ? new Promise(resolve => {resolveOld=resolve;}) : Promise.resolve({title:'Newly saved'}) });
  const off = store.subscribe(() => {}); await settle();
  const saved = store.notifySaved(); resolveOld({title:'Stale response'}); await saved;
  assert.equal(store.getSnapshot().title,'Newly saved'); assert.equal(calls,2); off();
});
test('temporary failure retains the last successful content; focus retries', async () => {
  const env = environment(); let fail = false;
  const store = createSiteContentStore({ ...env,defaults:{},load:async () => {if(fail) throw Error('offline');return {title:'Saved content'};} });
  const off = store.subscribe(() => {}); await settle();fail=true;env.tick();await settle();assert.equal(store.getSnapshot().title,'Saved content');
  fail=false;env.browser.dispatchEvent(new Event('focus'));await settle();assert.equal(store.getSnapshot().isLoaded,true);off();
});
test('hidden and deleted reviews do not reappear; source links cannot execute scripts', () => {
  assert.deepEqual(reviewSection({items:[]}).items,[]);
  const section = reviewSection({items:[{name:'Hidden',rating:5,enabled:false},{name:'Visible',rating:4,source:'customer',profileUrl:'javascript:alert(1)'}]});
  assert.equal(section.items.length,1);assert.equal(section.items[0].rating,4);assert.equal(section.items[0].profileUrl,'');
  assert.equal(googleReviewUrl('https://google.com.evil.test/maps'),'');
});
