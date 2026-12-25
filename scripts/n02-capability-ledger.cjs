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
const catalogIds=idsFrom(source('data/capabilities.ts'));
const meshIds=idsFrom(source('src/soul-mesh/SoulMeshCapabilities.ts'));
const bridgeSource=source('src/soul-mesh/N02AIProviderBridge.ts');
const handlerIds=[...new Set(quotedKeys(bridgeSource))];
const personaIds=['mpvs','neural_forge','asc','bnc_v2','einstein_code'].filter(id=>source('services/geminiService.ts').includes("'"+id+"'"));
const aliases={bnc_v2:'neural.bnc_v2',csae:'cognitive.csae',dcrs:'resource.dcrs'};
const specialRoutes=['mesh.handshake','mesh.describe','mesh.ping','mesh.health','mesh.peer.ping','octacore.execute','clareira.ingest','clareira.metrics'];
const conditionalRoutes=['ai.generate.ollama'];
const behaviorTestMarkers={
  cot_arhd:/new CotArhdHandler\(\)\.handle/,
  cot_area:/new CotAreaHandler\(\)\.handle/,
};
const sourceMentions=(id)=>[...text.entries()].filter(([p,s])=>s.includes(id)).map(([p])=>p).slice(0,40);
const testEvidence=(id)=>{
  const refs=[...text.entries()].filter(([p,s])=>/\.(test|spec)\./.test(p)&&s.includes(id)).map(([p])=>p);
  const behavioral=behaviorTestMarkers[id]&&refs.some(p=>behaviorTestMarkers[id].test(source(p)));
  return {level:behavioral?'UNIT_BEHAVIOR_TESTED':refs.length?'TEST_REFERENCE_ONLY':'NO_TEST_EVIDENCE_FOUND',files:refs};
};
const catalog=catalogIds.map(id=>{
  const runtimeId=aliases[id]||id;
  const declared=meshIds.includes(runtimeId);
  const handler=handlerIds.includes(runtimeId);
  const special=specialRoutes.includes(id);
  const persona=personaIds.includes(id);
  const tests=testEvidence(id);
  const providerWrapped=bridgeSource.includes("'"+runtimeId+"': createExternalProvider");
  let state='CATALOG_ONLY';
  if(handler)state='HANDLER_REGISTERED';
  else if(conditionalRoutes.includes(id))state='CONDITIONAL_ROUTE_NOT_VERIFIED';
  else if(special)state='SPECIAL_ROUTE_PRESENT_NOT_VERIFIED';
  else if(declared)state='DECLARED_NO_HANDLER';
  else if(persona)state='PERSONA_ONLY';
  return {
    id,runtimeId,state,declared,handlerRegistered:handler,specialRoute:special,persona,
    providerStatus:providerWrapped?'GEMINI_WRAPPER_CONFIG_NOT_VERIFIED':'NOT_VERIFIED',
    testEvidence:tests.level,testFiles:tests.files,
    liveE2EStatus:'PENDING_NOT_INFERRED_FROM_HANDLER',
    validated:false,
    mentionCount:sourceMentions(id).length,
    files:sourceMentions(id),
  };
});
function git(args){try{return execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();}catch{return '';}}
const refs=git(['for-each-ref','--format=%(refname)','refs/heads','refs/remotes/origin','refs/tags']).split('\n').filter(Boolean);
const suspiciousMathRandomTelemetry=[];
for(const [p,s] of text){if(!s.includes('Math.random'))continue;const lower=s.toLowerCase();if(/metric|cpu|memory|latency|score|status|plasticity|density|bandwidth|cognitive/.test(lower))suspiciousMathRandomTelemetry.push({file:p,reason:'Math.random appears in a file containing operational or telemetry terms'});}
const explicitSimulationMarkers=[];
for(const [p,s] of text){if(/simulate|fake entropy|random metric|fabricated telemetry|synthetic success/i.test(s))explicitSimulationMarkers.push({file:p});}
const meshHandlerGaps=meshIds.filter(id=>!handlerIds.includes(id)&&!specialRoutes.includes(id)&&!conditionalRoutes.includes(id));
const summary={
  generatedAt:new Date().toISOString(),
  branch:git(['branch','--show-current']),
  head:git(['rev-parse','HEAD']),
  totalFilesScanned:textFiles.length,
  catalogCapabilities:catalog,
  mesh:{declared:meshIds,handlerKeys:handlerIds,declaredWithoutDirectHandler:meshHandlerGaps},
  git:{refsFound:refs.length},
  suspiciousMathRandomTelemetry,
  explicitSimulationMarkers,
};
fs.mkdirSync('artifacts',{recursive:true});
fs.writeFileSync('artifacts/n02-capability-ledger.json',JSON.stringify(summary,null,2));
console.log(JSON.stringify({
  totalFilesScanned:summary.totalFilesScanned,
  catalogCount:catalog.length,
  handlerRegistered:catalog.filter(x=>x.state==='HANDLER_REGISTERED').length,
  specialRoutePresentNotVerified:catalog.filter(x=>x.state==='SPECIAL_ROUTE_PRESENT_NOT_VERIFIED').length,
  conditionalRouteNotVerified:catalog.filter(x=>x.state==='CONDITIONAL_ROUTE_NOT_VERIFIED').length,
  declaredNoHandler:catalog.filter(x=>x.state==='DECLARED_NO_HANDLER').length,
  unitBehaviorTested:catalog.filter(x=>x.testEvidence==='UNIT_BEHAVIOR_TESTED').length,
  testReferenceOnly:catalog.filter(x=>x.testEvidence==='TEST_REFERENCE_ONLY').length,
  noTestEvidence:catalog.filter(x=>x.testEvidence==='NO_TEST_EVIDENCE_FOUND').length,
  liveE2EPending:catalog.length,
  meshDeclaredWithoutDirectHandler:meshHandlerGaps.length,
  suspiciousMathRandomTelemetry:suspiciousMathRandomTelemetry.length,
  explicitSimulationMarkers:explicitSimulationMarkers.length,
},null,2));
