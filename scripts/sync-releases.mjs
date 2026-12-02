import { clients,readIndex,INDEX_FILE } from './runtime.mjs';
import { syncAll,saveIndex } from './mirror.mjs';
import { appendFile } from 'node:fs/promises';

let outcome='FAILED';
try {
  const ctx=await clients({source:true});
  const summary=await syncAll({...ctx,previous:await readIndex(),writeIndex:index=>saveIndex(INDEX_FILE,index)});
  for(const row of summary)console.log(JSON.stringify(row));
  const failures=summary.filter(row=>row.status==='ERROR');
  outcome=failures.some(row=>row.projectId==='INDEX')?'FAILED':failures.length?'PARTIAL':'SUCCESS';
} catch(e) {
  console.error(e.message);
}
console.log('SYNC_OUTCOME='+outcome);
if(process.env.GITHUB_OUTPUT)await appendFile(process.env.GITHUB_OUTPUT,'result='+outcome+'\n');
if(process.env.GITHUB_STEP_SUMMARY)await appendFile(process.env.GITHUB_STEP_SUMMARY,'### Release sync: '+outcome+'\n');
process.exitCode=outcome==='SUCCESS'?0:outcome==='PARTIAL'?2:1;
