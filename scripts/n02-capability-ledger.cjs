const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=process.cwd();
const skip=new Set(['.git','node_modules','dist','build','coverage']);
const files=[];
function walk(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){if(skip.has(entry.name))continue;const full=path.join(dir,entry.name);if(entry.isDirectory())walk(full);else files.push(path.relative(root,full));}}
walk(root);
const textFiles=files.filter(f=>!/[.]?(png|jpe?g|gif|webp|ico|pdf|zip|gz|woff2?|ttf)$/i.test(f));
const text=new Map();
for(const f of textFiles){try{text.set(f,fs.readFileSync(path.join(root,f),'utf8'));}catch{}}
const source=(p)=>text.get(p)||'';
const idsFrom=(s)=>[...s.matchAll(/id:\s*['"]([^'"]+)['"]/g)].map(m=>m[1]);
const quotedKeys=(s)=>[...s.matchAll(/['"]([^'"]+)['"]\s*:/g)].map(m=>m[1]);
const evidence=JSON.parse(fs.readFileSync(path.join(root,'data/n02-capability-evidence.json'),'utf8'));
const catalogIds=idsFrom(source('data/capabilities.ts'));
const manifestIds=evidence.capabilities.map(x=>x.id);
const meshIds=idsFrom(source('src/soul-mesh/SoulMeshCapabilities.ts'));
const bridgeSource=source('src/soul-mesh/N02AIProviderBridge.ts');
const bridgeMatch=bridgeSource.match(/createN02AIProviderBridge[\s\S]*?=>\s*\(\s*\{([\s\S]*?)\n\}\);/);
const bridgeObject=bridgeMatch?.[1]||'';
const handlerIds=[...new Set(quotedKeys(bridgeObject))];
const runtimeSource=source('src/soul-mesh/N02CapabilityRuntime.ts');
const runtimeRegistrationPresent=runtimeSource.includes('Object.entries(handlers)')&&runtimeSource.includes('n02CapabilityRuntime.register(capability');
const aliases={bnc_v2:'neural.bnc_v2',csae:'cognitive.csae',dcrs:'resource.dcrs'};
const specialExecutable=['mesh.handshake','mesh.describe','mesh.ping','mesh.health','mesh.peer.ping','octacore.execute','clareira.ingest','clareira.metrics'];
const sourceMentions=(id)=>[...text.entries()].filter(([p,s])=>s.includes(id)).map(([p])=>p).slice(0,40);
const catalog=evidence.capabilities.map(record=>{
  const runtimeId=record.runtime_id||aliases[record.id]||record.id;
  const declared=meshIds.includes(runtimeId);
  const handler=handlerIds.includes(runtimeId);
  const handlerRegistered=declared&&handler&&runtimeRegistrationPresent;
  const behaviorTested=['DIRECT_BEHAVIOR','STUBBED_PROVIDER_BEHAVIOR'].includes(record.behavior_test);
  const e2eValidated=record.e2e_validated===true;
  const state=!handlerRegistered?'NO_HANDLER':e2eValidated?'E2E_VALIDATED':record.behavior_test==='DIRECT_BEHAVIOR'?'DIRECT_BEHAVIOR_TESTED':record.behavior_test==='STUBBED_PROVIDER_BEHAVIOR'?'STUBBED_PROVIDER_BEHAVIOR_TESTED':'HANDLER_REGISTERED_UNVERIFIED';
  const mentions=sourceMentions(record.id);
  return {...record,declared,handlerKeyPresent:handler,handlerRegistered,runtimeRegistrationPresent,behaviorTested,e2eValidated,state,providerConfiguration:'RUNTIME_ENV_NOT_INSPECTED',providerConnection:'NOT_PROBED',authMode:'RUNTIME_ENV_NOT_INSPECTED',mentionCount:mentions.length,files:mentions};
});
const manifestMissingFromCatalog=manifestIds.filter(id=>!catalogIds.includes(id));
const catalogMissingFromManifest=catalogIds.filter(id=>!manifestIds.includes(id));
function git(args){try{return execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();}catch{return '';}}
const refs=git(['for-each-ref','--format=%(refname)','refs/heads','refs/remotes/origin','refs/tags']).split('\n').filter(Boolean);
const suspiciousMathRandomTelemetry=[];
for(const [p,s] of text){
  if(p==='scripts/n02-capability-ledger.cjs'||!/[.](ts|tsx|js|jsx|mjs|cjs)$/i.test(p))continue;
  const sourceLines=s.split('\n');
  for(let i=0;i<sourceLines.length;i++){
    const line=sourceLines[i];
    if(/Math[.]random\s*\(/.test(line)&&/(metric|cpu|memory|latency|score|status|plasticity|density|bandwidth|cognitive)/i.test(line)&&!/randomUUID|Date[.]now|jitter/i.test(line)){
      suspiciousMathRandomTelemetry.push({file:p,line:i+1,reason:'Math.random contributes directly to an operational-metric line'});
    }
  }
}
const explicitFabricationMarkers=[];
for(const [p,s] of text){
  if(p==='scripts/n02-capability-ledger.cjs'||!/[.](ts|tsx|js|jsx|mjs|cjs)$/i.test(p))continue;
  const sourceLines=s.split('\n');
  for(let i=0;i<sourceLines.length;i++){
    const line=sourceLines[i];
    const context=sourceLines.slice(Math.max(0,i-2),i+1).join(' ');
    const fabricationMarker = /\b(fake entropy|random metric|fabricated telemetry|synthetic success|mock provider response|fabricated success)\b/i;
    const explicitNegation = /\b(no|not|never|without|refus(?:e|es|ed|ing)|avoid(?:s|ed|ing)?|prevent(?:s|ed|ing)?|reject(?:s|ed|ing)|deny(?:s|ied|ing)?)\b.{0,160}\b(fake entropy|random metric|fabricated telemetry|synthetic success|mock provider response|fabricated success)\b/i;
    if(fabricationMarker.test(line)&&!explicitNegation.test(context)){
      explicitFabricationMarkers.push({file:p,line:i+1});
    }
  }
}
const meshHandlerGaps=meshIds.filter(id=>!handlerIds.includes(id)&&!specialExecutable.includes(id)&&id!=='ai.generate.ollama');
const counts=catalog.reduce((a,item)=>(a[item.state]=(a[item.state]||0)+1,a),{});
const providerCounts=evidence.capabilities.reduce((a,item)=>(a[item.provider]=(a[item.provider]||0)+1,a),{});
const handlerRegisteredCount=catalog.filter(x=>x.handlerRegistered).length;
const behaviorTestedCount=catalog.filter(x=>['DIRECT_BEHAVIOR','STUBBED_PROVIDER_BEHAVIOR'].includes(x.behavior_test)).length;
const directBehaviorTestedCount=catalog.filter(x=>x.behavior_test==='DIRECT_BEHAVIOR').length;
const stubbedProviderBehaviorTestedCount=catalog.filter(x=>x.behavior_test==='STUBBED_PROVIDER_BEHAVIOR').length;
const registrationBoundaryCount=evidence.capabilities.filter(x=>x.registration_and_agent_boundary_tested===true).length;
const e2eValidatedCount=catalog.filter(x=>x.e2eValidated).length;
const upstreamIntegratedCount=catalog.filter(x=>x.upstream_integrated).length;
const localProviderCount=Object.entries(providerCounts).filter(([provider])=>provider!=='GEMINI').reduce((sum,[,count])=>sum+count,0);
const gateFailures=[];
if(catalogIds.length!==evidence.historical_counts.total)gateFailures.push('UI_CATALOG_COUNT_MISMATCH');
if(manifestMissingFromCatalog.length||catalogMissingFromManifest.length)gateFailures.push('MANIFEST_CATALOG_ID_MISMATCH');
if(!runtimeRegistrationPresent)gateFailures.push('RUNTIME_REGISTRATION_LOOP_NOT_FOUND');
if(handlerRegisteredCount!==evidence.current_counts.handler_registered_expected)gateFailures.push('HANDLER_REGISTRATION_COUNT_MISMATCH');
if(directBehaviorTestedCount!==evidence.current_counts.direct_behavior_tested)gateFailures.push('DIRECT_BEHAVIOR_TEST_COUNT_MISMATCH');
if(behaviorTestedCount!==evidence.current_counts.behavior_tested_total)gateFailures.push('TOTAL_BEHAVIOR_TEST_COUNT_MISMATCH');
if(stubbedProviderBehaviorTestedCount!==evidence.current_counts.stubbed_provider_behavior_tested)gateFailures.push('STUBBED_PROVIDER_BEHAVIOR_TEST_COUNT_MISMATCH');
if(registrationBoundaryCount!==evidence.current_counts.registration_and_agent_boundary_tested)gateFailures.push('REGISTRATION_BOUNDARY_TEST_COUNT_MISMATCH');
if(e2eValidatedCount!==evidence.current_counts.live_provider_e2e_validated)gateFailures.push('E2E_VALIDATION_COUNT_MISMATCH');
if(upstreamIntegratedCount!==evidence.current_counts.upstream_integrated)gateFailures.push('UPSTREAM_INTEGRATION_COUNT_MISMATCH');
if(providerCounts.GEMINI!==evidence.current_counts.gemini_dependent||localProviderCount!==evidence.current_counts.local)gateFailures.push('PROVIDER_COUNT_MISMATCH');
if(catalog.some(x=>!x.handlerRegistered))gateFailures.push('CAPABILITY_HANDLER_MISSING');
if(suspiciousMathRandomTelemetry.length>0)gateFailures.push('SUSPICIOUS_RANDOM_TELEMETRY');
if(explicitFabricationMarkers.length>0)gateFailures.push('EXPLICIT_FABRICATION_MARKERS');
const summary={generatedAt:new Date().toISOString(),branch:git(['branch','--show-current']),head:git(['rev-parse','HEAD']),totalFilesScanned:textFiles.length,historicalCounts:evidence.historical_counts,counts,providerCounts,catalogCapabilities:catalog,catalogReconciliation:{catalogCount:catalogIds.length,manifestCount:manifestIds.length,manifestMissingFromCatalog,catalogMissingFromManifest},mesh:{declared:meshIds,handlerKeys:handlerIds,declaredWithoutDirectHandler:meshHandlerGaps,runtimeRegistrationPresent},git:{refsFound:refs.length},suspiciousMathRandomTelemetry,explicitFabricationMarkers,gateFailures};
fs.mkdirSync('artifacts',{recursive:true});
fs.writeFileSync('artifacts/n02-capability-ledger.json',JSON.stringify(summary,null,2));
console.log(JSON.stringify({totalFilesScanned:summary.totalFilesScanned,catalogCount:catalog.length,handlerRegistered:handlerRegisteredCount,behaviorTested:behaviorTestedCount,directBehaviorTested:directBehaviorTestedCount,stubbedProviderBehaviorTested:stubbedProviderBehaviorTestedCount,registrationAndAgentBoundaryTested:registrationBoundaryCount,e2eValidated:e2eValidatedCount,upstreamIntegrated:upstreamIntegratedCount,providerCounts,catalogMismatch:manifestMissingFromCatalog.length+catalogMissingFromManifest.length,meshDeclaredWithoutDirectHandler:meshHandlerGaps.length,gateFailures,suspiciousMathRandomTelemetry:suspiciousMathRandomTelemetry.length,explicitFabricationMarkers:explicitFabricationMarkers.length},null,2));
if(gateFailures.length>0)process.exitCode=1;
