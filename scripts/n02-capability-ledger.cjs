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
const returnStart=bridgeSource.lastIndexOf('return {');
const returnEnd=bridgeSource.indexOf('\n  };',returnStart);
const returnBlock=returnStart>=0&&returnEnd>returnStart?bridgeSource.slice(returnStart,returnEnd+5):'';
const handlerIds=[...new Set(quotedKeys(returnBlock))];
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
  const behaviorTested=record.behavior_test==='DIRECT_BEHAVIOR';
  const e2eValidated=record.e2e_validated===true;
  const state=!handlerRegistered?'NO_HANDLER':e2eValidated?'E2E_VALIDATED':behaviorTested?'BEHAVIOR_TESTED':'HANDLER_REGISTERED_UNVERIFIED';
  const mentions=sourceMentions(record.id);
  return {...record,declared,handlerKeyPresent:handler,handlerRegistered,runtimeRegistrationPresent,behaviorTested,e2eValidated,state,providerConfiguration:'RUNTIME_ENV_NOT_INSPECTED',providerConnection:'NOT_PROBED',authMode:'RUNTIME_ENV_NOT_INSPECTED',mentionCount:mentions.length,files:mentions};
});
const manifestMissingFromCatalog=manifestIds.filter(id=>!catalogIds.includes(id));
const catalogMissingFromManifest=catalogIds.filter(id=>!manifestIds.includes(id));
function git(args){try{return execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();}catch{return '';}}
const refs=git(['for-each-ref','--format=%(refname)','refs/heads','refs/remotes/origin','refs/tags']).split('\n').filter(Boolean);
const suspiciousMathRandomTelemetry=[];
for(const [p,s] of text){if(!s.includes('Math.random'))continue;const lower=s.toLowerCase();if(/metric|cpu|memory|latency|score|status|plasticity|density|bandwidth|cognitive/.test(lower))suspiciousMathRandomTelemetry.push({file:p,reason:'Math.random appears in a file containing operational or telemetry terms'});}
const explicitSimulationMarkers=[];
for(const [p,s] of text){if(/simulate|fake entropy|random metric|fabricated telemetry|synthetic success/i.test(s))explicitSimulationMarkers.push({file:p});}
const meshHandlerGaps=meshIds.filter(id=>!handlerIds.includes(id)&&!specialExecutable.includes(id)&&id!=='ai.generate.ollama');
const counts=catalog.reduce((a,item)=>(a[item.state]=(a[item.state]||0)+1,a),{});
const providerCounts=evidence.capabilities.reduce((a,item)=>(a[item.provider]=(a[item.provider]||0)+1,a),{});
const summary={generatedAt:new Date().toISOString(),branch:git(['branch','--show-current']),head:git(['rev-parse','HEAD']),totalFilesScanned:textFiles.length,historicalCounts:evidence.historical_counts,counts,providerCounts,catalogCapabilities:catalog,catalogReconciliation:{catalogCount:catalogIds.length,manifestCount:manifestIds.length,manifestMissingFromCatalog,catalogMissingFromManifest},mesh:{declared:meshIds,handlerKeys:handlerIds,declaredWithoutDirectHandler:meshHandlerGaps,runtimeRegistrationPresent},git:{refsFound:refs.length},suspiciousMathRandomTelemetry,explicitSimulationMarkers};
fs.mkdirSync('artifacts',{recursive:true});
fs.writeFileSync('artifacts/n02-capability-ledger.json',JSON.stringify(summary,null,2));
console.log(JSON.stringify({totalFilesScanned:summary.totalFilesScanned,catalogCount:catalog.length,handlerRegistered:catalog.filter(x=>x.handlerRegistered).length,behaviorTested:catalog.filter(x=>x.behaviorTested).length,e2eValidated:catalog.filter(x=>x.e2eValidated).length,upstreamIntegrated:catalog.filter(x=>x.upstream_integrated).length,providerCounts,catalogMismatch:manifestMissingFromCatalog.length+catalogMissingFromManifest.length,meshDeclaredWithoutDirectHandler:meshHandlerGaps.length,suspiciousMathRandomTelemetry:suspiciousMathRandomTelemetry.length,explicitSimulationMarkers:explicitSimulationMarkers.length},null,2));
