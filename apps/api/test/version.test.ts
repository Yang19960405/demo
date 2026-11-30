import 'reflect-metadata';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
test('public version endpoint exposes only immutable source identity and bypasses maintenance without leaking configuration', async t => {
 const config=loadConfig({NODE_ENV:'test',DATABASE_URL:'mysql://synthetic:never-return-this@127.0.0.1/test',MAINTENANCE_MODE:'true'});
 const app=await createApp(config,{databaseCheck:async()=>{}});t.after(()=>app.close());await app.listen(0,'127.0.0.1');const r=await fetch((await app.getUrl())+'/api/v1/health/version');
 assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');const body=await r.json();assert.deepEqual(Object.keys(body.data),['sha']);assert.ok(body.data.sha===null||/^[a-f0-9]{40}$/.test(body.data.sha));assert.ok(!JSON.stringify(body).includes('never-return-this'));
});
