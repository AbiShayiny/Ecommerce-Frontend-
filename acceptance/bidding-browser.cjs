// Standalone test runner; the parent owns the synthetic database and read-only bridge.
const fs=require('fs'),os=require('os'),path=require('path'),{spawn}=require('child_process');
const config=JSON.parse(process.env.BIDLIFY_CROSS_LAYER), origin=config.url;
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bidlify-recovery-chrome-'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const chrome=spawn(process.env.BIDLIFY_CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--no-proxy-server','--disable-background-networking','--disable-component-update','--no-first-run','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'],{windowsHide:true,stdio:'ignore'});
(async()=>{
 let data;for(let i=0;i<100;i++){if(fs.existsSync(path.join(profile,'DevToolsActivePort'))){data=fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8');break;}await sleep(100);}if(!data)throw Error('Chrome startup failed');
 const [port,endpoint]=data.trim().split(/\r?\n/),ws=new WebSocket(`ws://127.0.0.1:${port}${endpoint}`);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 let seq=0;const pending=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}};
 const call=(method,params={},sessionId)=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})}));});
 const target=await call('Target.createTarget',{url:'about:blank'}), attached=await call('Target.attachToTarget',{targetId:target.targetId,flatten:true}),s=attached.sessionId;
 await call('Page.enable',{},s);await call('Runtime.enable',{},s);
 const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},s);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 const navigate=async()=>{await call('Page.navigate',{url:origin+'/acceptance'},s);for(let i=0;i<100;i++){await sleep(100);if(await evaluate('typeof globalThis.bidlifyAcceptance!=="undefined"'))return;}throw Error('Browser entry did not load');};
 const configure=()=>evaluate(`bidlifyAcceptance.configure(${JSON.stringify(config)})`);
 const check=async(name,expr)=>{if(!await evaluate(`(async()=>(${expr}))()`))throw Error(`${name} failed`);console.log(`${name}: passed`);};
 await navigate();await configure();await evaluate('bidlifyAcceptance.seed()');await navigate();await configure();
 await check('reload recovery',`bidlifyAcceptance.present() && (await bidlifyAcceptance.recover())==='confirmed' && !bidlifyAcceptance.present()`);
 await evaluate('(async()=>{await bidlifyAcceptance.seed();bidlifyAcceptance.useForeign()})()');await check('foreign ownership','bidlifyAcceptance.foreign()');
 await check('account switch retains marker',`(await bidlifyAcceptance.recover())==='unresolved' && bidlifyAcceptance.present()`);
 await evaluate('bidlifyAcceptance.useOwner()');await check('conflicting intent','bidlifyAcceptance.conflict()');
 await check('stale session response','bidlifyAcceptance.stale()');await check('switch during lookup','bidlifyAcceptance.stale(true)');await check('legacy marker','bidlifyAcceptance.legacy()');
 await check('no automatic dispatch','bidlifyAcceptance.calls()===0');ws.close();
})().catch(e=>{console.error(e.stack||e);process.exitCode=1;}).finally(async()=>{
 if(chrome.exitCode===null){const exited=new Promise(resolve=>chrome.once('exit',resolve));chrome.kill();await exited;}
 fs.rmSync(profile,{recursive:true,force:true});
});
