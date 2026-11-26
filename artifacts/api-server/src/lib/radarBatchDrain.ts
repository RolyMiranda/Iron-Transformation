/** Each batch claims persisted work under a database lock; never keep an in-memory-only cursor. */
export async function drainRadarBatches(
  runBatch:(force:boolean)=>Promise<{started:boolean;checked?:number}>,
  force=false,
  pause:()=>Promise<void>=()=>new Promise(resolve=>setTimeout(resolve,1000)),
) {
  let checked=0;
  for(let batch=0;;batch++) {
    const result=await runBatch(force&&batch===0);
    if(!result.started || !result.checked)break;
    checked+=result.checked;
    await pause();
  }
  return checked;
}
