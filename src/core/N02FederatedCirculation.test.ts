import assert from 'node:assert/strict';
import {N02FederatedCirculation} from './N02FederatedCirculation';
(async()=>{
 const called:string[]=[];
 const source=new N02FederatedCirculation(async(kind,msg)=>{called.push(kind);assert.equal(msg.origin,'N02');return {state:'FIXTURE_ONLY'}});
 const p=await source.publish('N01',{value:17});assert.equal(p.sourceSubscriberInvocations,1);assert.equal(p.state,'FIXTURE_ONLY');
 const r=await source.regulate('N03',.5);assert.equal(r.state,'FIXTURE_ONLY');
 assert.deepEqual(called,['EVENT_BUS','VAGUS']);
 assert.equal((await source.regulate('N02',.5)).state,'REJECTED');
 source.dispose();assert.equal((await source.regulate('N01',.5)).state,'REJECTED');
 console.log('PASS N02 source event and independent control dispatch, local fixture only');
})().catch(e=>{console.error(e);process.exitCode=1});
