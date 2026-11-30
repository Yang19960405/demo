import test from 'node:test';
import assert from 'node:assert/strict';
import {successfulReceipt} from '../../scripts/delivery/release.mjs';
test('only an exact trusted deployment receipt counts as production success',()=>{
 const sha='a'.repeat(40),id='ledger-2-'+sha.slice(0,12),deployment={sha,environment:'production',payload:{releaseId:id}},status={state:'success',environment:'production',description:`ledger:${id};sha:${sha};step:healthy`};
 assert.equal(successfulReceipt(deployment,status,sha,id),true);
 for(const patch of [{state:'queued'},{state:'error'},{environment:'staging'},{description:`ledger:${id};sha:${'b'.repeat(40)};step:healthy`}])assert.equal(successfulReceipt(deployment,{...status,...patch},sha,id),false);
 assert.equal(successfulReceipt({...deployment,sha:'b'.repeat(40)},status,sha,id),false);
 assert.equal(successfulReceipt(deployment,status,sha,'ledger-3-'+sha.slice(0,12)),false);
});
