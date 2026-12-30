import {randomUUID} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {sendTo,type NucleusId} from '../api/soul-mesh/peer-client';
import {N02FederatedCirculation} from '../src/core/N02FederatedCirculation';
const targets=['N01','N03','N04','N05','N06','N07','SARA','CCRO','JEV'];
const rows:Record<string,unknown>[]=[];
const output=process.env.N02_THREE_PROOF_OUTPUT!;
const save=async(target:string,mechanism:string,result:Record<string,unknown>)=>{rows.push({origin:'N02',target,mechanism,...result});await writeFile(output,JSON.stringify(rows,null,2));console.log(target,mechanism,result.state,result.detail??'')};
const pair={request:{state:{fixture:'N02 local contract'},model:'fixture',questions:{route:{type:'choice',instructions:'route',criteria:{one:'first',two:null}}}},response:{model:'fixture',answers:{route:{type:'choice',choice:'one',probabilities:{one:.9,two:.1}}}}};
const native=async(target:NucleusId,cap:string,p:unknown,corr:string)=>{const r=await sendTo(target,cap,p,8000,0,corr);if(r.kind!=='response')throw new Error('N02_MESH_REMOTE_ERROR');return r.payload as any;};
const sara=async(cap:string,p:unknown,corr:string)=>{const r=await native('N01',cap,p,corr);if(r.owner!=='SARA'||r.gateway!=='N01'||r.correlationId!==corr||r.upstreamCorrelationVerified!==true)throw new Error('SARA_MESH_RECEIPT_INVALID');return r.payload;};
const source=new N02FederatedCirculation(async(kind,msg)=>{
 const corr=msg.correlationId??msg.causationId!;
 if(msg.target==='SARA'||msg.target==='CCRO'){
   const response=await sara('sara.vagus.publish@1.0.0',{vagus_version:'1.0',message_id:msg.eventId??msg.commandId,correlation_id:corr,source:'N02',target:msg.target==='CCRO'?'CCRODomainAdapter':'SARA',priority:kind==='EVENT_BUS'?50:85,ttl:30000,type:kind==='EVENT_BUS'?'soul.event.observation@1.0.0':'soul.vagus.calm@1.0.0',payload:kind==='EVENT_BUS'?msg.data:{command:msg.command,commandId:msg.commandId,processingRateFactor:msg.processingRateFactor}},corr);
   return {state:'UNCONFIRMED',detail:'OWNER_EFFECT_NOT_ESTABLISHED',evidence:response};
 }
 const p=await native((msg.target==='JEV'?'N07':msg.target) as NucleusId,kind==='EVENT_BUS'?'soul.event.deliver@1.0.0':'soul.vagus.regulate@1.0.0',msg,corr);
 // Baseline deliberately has no dedicated N02 authorization at destinations.
 return {state:'UNCONFIRMED',detail:'N02_OWNER_PROOF_NOT_ESTABLISHED',evidence:p};
});
(async()=>{
try{
 for(const target of targets){
  const corr=randomUUID();
  try{
   let p:any;
   if(target==='SARA'){p=await sara('sara.audit@1.0.0',{input:'autonomia transparência consentimento integridade'},corr);if(p.operation!=='audit')throw new Error('SARA_AUDIT_UNCONFIRMED')}
   else if(target==='CCRO'){p=await sara('sara.ccro.validate@1.0.0',{},corr);if(p.result?.valid!==true)throw new Error('CCRO_VALIDATION_UNCONFIRMED')}
   else if(target==='JEV'){p=await native('N07','jev.guardrail.validate@1.0.0',pair,corr);const j=JSON.parse(p.metadata.jev_evidence_json);if(!j.valid||j.provider_executed!==false)throw new Error('JEV_VALIDATION_UNCONFIRMED')}
   else {p=await native(target as NucleusId,'mesh.ping',{source:'N02',purpose:'three-channel-baseline'},corr);if(p.ok!==true||!(p.nucleus===target||target==='N03'&&p.handler==='N03.mesh.ping'))throw new Error('MESH_RECEIPT_UNCONFIRMED')}
   await save(target,'MESH',{state:target.startsWith('N0')?'AUTHENTICATED_TRANSPORT_RECEIVED':'BOUNDED_NATIVE_OPERATION_VERIFIED',correlationId:corr,evidence:p});
  }catch(e){await save(target,'MESH',{state:'FAILED',detail:String((e as Error)?.message??e)})}
  try{const p=await source.publish(target,{origin:'N02',fixture:true,value:17});await save(target,'EVENT_BUS',p)}catch(e){await save(target,'EVENT_BUS',{state:'FAILED',detail:String(e)})}
  await save(target,'VAGUS',await source.regulate(target,.5));
 }
}finally{source.dispose()}
})().catch(e=>{console.error(e);process.exitCode=1});
