import {createHash,randomUUID} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {sendTo,type NucleusId} from '../api/soul-mesh/peer-client';
import {N02FederatedCirculation} from '../src/core/N02FederatedCirculation';
import {signOrigin,verifyOwnerReceipt} from '../src/core/OriginCirculationWire';
const targets=(process.env.N02_V3_TARGETS??'N01,N03,N04,N05,N06').split(',');
const rows:Record<string,unknown>[]=[];
const output=process.env.N02_THREE_PROOF_OUTPUT!;
const save=async(target:string,mechanism:string,result:Record<string,unknown>)=>{rows.push({origin:'N02',target,mechanism,...result});await writeFile(output,JSON.stringify(rows,null,2));console.log(target,mechanism,result.state)};
const source=new N02FederatedCirculation(async(kind,msg)=>{
 const corr=msg.correlationId??msg.causationId!,cap=kind==='EVENT_BUS'?'soul.event.deliver@1.0.0':'soul.vagus.regulate@1.0.0',key=process.env['SOUL_CIRCULATION_N02_'+msg.target+'_KEY']!;
 const packet=signOrigin('N02',msg.target,cap,corr,msg,key);
 const response=await sendTo(msg.target as NucleusId,cap,packet,8000,0,corr);
 const r=verifyOwnerReceipt('N02',msg.target,cap,corr,response.payload,key);
 if(kind==='EVENT_BUS'){assert.equal(r.eventId,msg.eventId);assert.equal(r.state,'CONSUMED');assert.equal(r.dataSha256,createHash('sha256').update(JSON.stringify(msg.data)).digest('hex'))}
 else{assert.equal(r.commandId,msg.commandId);assert.equal(r.after,Math.max(1,Math.floor(8*msg.processingRateFactor!)));assert.ok(r.state==='APPLIED'||r.state==='NO_EFFECT');}
 return {state:String(r.state),evidence:r};
});
(async()=>{try{
 for(const target of targets){
  const corr=randomUUID();
  const ping=await sendTo(target as NucleusId,'mesh.ping',{source:'N02',purpose:'v3-native'},8000,0,corr);const p=ping.payload as any;assert.ok(p.ok===true&&(p.nucleus===target||target==='N03'&&p.handler==='N03.mesh.ping'));
  await save(target,'MESH',{state:'AUTHENTICATED_TRANSPORT_RECEIVED',correlationId:corr,evidence:p});
  const e=await source.publish(target,{origin:'N02',fixture:true,value:17});assert.equal(e.state,'CONSUMED');await save(target,'EVENT_BUS',e);
  const c=await source.regulate(target,.5);assert.equal(c.state,'APPLIED');assert.equal((c.evidence as any).before,8);
  const admitted=[];for(let i=0;i<4;i++){const r=await source.publish(target,{index:i});assert.equal(r.state,'CONSUMED');admitted.push(r.eventId)}
  const refused=await source.publish(target,{index:4});assert.equal(refused.state,'FAILED');assert.match(refused.detail??'',/SOUL_MESH_REMOTE_ERROR/);
  const repeat=await source.regulate(target,.5);assert.equal(repeat.state,'NO_EFFECT');
  const again=await source.publish(target,{index:5});assert.equal(again.state,'FAILED');assert.match(again.detail??'',/SOUL_MESH_REMOTE_ERROR/);
  await save(target,'VAGUS',{...c,admitted,refused,repeat,again});
 }
}finally{source.dispose()}})().catch(e=>{console.error(e);process.exitCode=1});
