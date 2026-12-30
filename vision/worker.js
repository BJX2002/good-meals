/* All requests are for static, versioned assets on this site. Photos never go into fetch or CacheStorage. */
'use strict';
const assets={
  "wasm": [
    {
      "file": "data/wasm-0-3b2840db3a.bin",
      "length": 1691050,
      "raw": 5800000,
      "hash": "3b2840db3a227d8b1f97f60baf93b864d66a176e9ba743516d9337d343bc5daa",
      "gzip": true
    },
    {
      "file": "data/wasm-1-b66904c62a.bin",
      "length": 1204485,
      "raw": 5410254,
      "hash": "b66904c62a5d72d0ebb6c0afcecb3c4c4cbdc447542ef0473ec0367376de67e3",
      "gzip": true
    }
  ],
  "plate": [
    {
      "file": "data/plate-0-2e8f4c25cb.bin",
      "length": 1555451,
      "raw": 2700000,
      "hash": "2e8f4c25cb0d739fd5a05a22e1370bb5ef61fc0f75fa81589b773f1706e68be9",
      "gzip": true
    },
    {
      "file": "data/plate-1-ded875f9f4.bin",
      "length": 1843665,
      "raw": 2700000,
      "hash": "ded875f9f4925b6457c263b0750d9bcb56feb6cc16c98a3c76cc95bf989f1e95",
      "gzip": true
    },
    {
      "file": "data/plate-2-d19ecdf402.bin",
      "length": 2111372,
      "raw": 2700000,
      "hash": "d19ecdf4020086c57caa7cb4680be656c5a1a60eef8bac5d45c8e1599ad71442",
      "gzip": true
    },
    {
      "file": "data/plate-3-abdd9cd2bd.bin",
      "length": 2140040,
      "raw": 2700000,
      "hash": "abdd9cd2bdff6a46855890064b48a75faf04effbf1d3f413766968b9e08b0de3",
      "gzip": true
    },
    {
      "file": "data/plate-4-2dd4d3c5fd.bin",
      "length": 2137276,
      "raw": 2700000,
      "hash": "2dd4d3c5fddcb0bfcda5ce18bcdb4ed49d2ee856ad02fc02c3d27a7a7e561a9e",
      "gzip": true
    },
    {
      "file": "data/plate-5-a9dc674eef.bin",
      "length": 2137426,
      "raw": 2700000,
      "hash": "a9dc674eef85497ef30b60b3ac927e917d4bc74c22b23760249069b620e065da",
      "gzip": true
    },
    {
      "file": "data/plate-6-731ba7abaf.bin",
      "length": 2153488,
      "raw": 2700000,
      "hash": "731ba7abaf8785937aa2d2af225711333ef186c7dbc4cddffe6e5ea5f5e2fbfd",
      "gzip": true
    },
    {
      "file": "data/plate-7-e086ed3626.bin",
      "length": 2156728,
      "raw": 2700000,
      "hash": "e086ed36262bfa117a2f2ecf97df9be7a58ff7a6444202723d5dd23d4e67a2b2",
      "gzip": true
    },
    {
      "file": "data/plate-8-d589e95819.bin",
      "length": 2160898,
      "raw": 2700000,
      "hash": "d589e958199a630758029c846f619652d6e06ab2b90a3c6adefbcfdb9b05ab5c",
      "gzip": true
    },
    {
      "file": "data/plate-9-e05a42d88c.bin",
      "length": 2171574,
      "raw": 2700000,
      "hash": "e05a42d88c0f8ab9e777c7e2e8be9d3673304cbea46ffdc15e6bb25f3ddd62d5",
      "gzip": true
    },
    {
      "file": "data/plate-10-e4b0f4bb7c.bin",
      "length": 2172811,
      "raw": 2700000,
      "hash": "e4b0f4bb7ca9cc5bfa5268a9671aa55daad312e14d0070d9b438d2eeae37c6ff",
      "gzip": true
    },
    {
      "file": "data/plate-11-1498814049.bin",
      "length": 2153451,
      "raw": 2700000,
      "hash": "1498814049e0028b0f1d211e2769234ffc1b3a5413f28e309c1803812684c0e8",
      "gzip": true
    },
    {
      "file": "data/plate-12-0598158c06.bin",
      "length": 2161760,
      "raw": 2700000,
      "hash": "0598158c0618239e0a91b06f5bd93d2abd20c5aa3c1444952f1aa9ba9d70c024",
      "gzip": true
    },
    {
      "file": "data/plate-13-29274b5626.bin",
      "length": 2171883,
      "raw": 2700000,
      "hash": "29274b56268adcced020ac2573a1c7b5cfb6b18a49e5683bf8ef28af86352a62",
      "gzip": true
    },
    {
      "file": "data/plate-14-f10e4f0674.bin",
      "length": 2151636,
      "raw": 2700000,
      "hash": "f10e4f06742dd742f5de8172f30e102f3124aeca3ce2243fa2e6b12aa97470d8",
      "gzip": true
    },
    {
      "file": "data/plate-15-18603969c3.bin",
      "length": 48497,
      "raw": 122640,
      "hash": "18603969c3e7d7bb758e72f776a28218c548c421a6a42b5f811458a501534dcb",
      "gzip": true
    }
  ],
  "foods": [
    {
      "file": "data/foods-0-4bc8caadb5.bin",
      "length": 1012448,
      "raw": 1089536,
      "hash": "4bc8caadb54ca97219eb13cb029829e40dbaa06372c1f7f16eba742f90f6b549",
      "gzip": true
    }
  ],
  "labels": [
    {
      "file": "data/labels-0-7625e463b8.bin",
      "length": 1752,
      "raw": 4701,
      "hash": "7625e463b8fd613a839cb32666be1e4aab1eb2de191964e349aa873646b43bc9",
      "gzip": true
    }
  ],
  "det": [
    {
      "file": "data/det-0-1564d0e9e4.bin",
      "length": 2515322,
      "raw": 2700000,
      "hash": "1564d0e9e42fc0deaaf24cb4c3ef30a427f286f4c573403578076fa69bde37a7",
      "gzip": true
    },
    {
      "file": "data/det-1-f252e6db5c.bin",
      "length": 1867454,
      "raw": 2045517,
      "hash": "f252e6db5c15b2a83102f5f039291fe4be2bb075e5917a27c8b002eebbd4fe16",
      "gzip": true
    }
  ],
  "rec": [
    {
      "file": "data/rec-0-f9ded9c019.bin",
      "length": 2520403,
      "raw": 2700000,
      "hash": "f9ded9c0192e5fe0b39ee80ec0959f4ae4ff856344b9d37e55dfb231eb45e5c3",
      "gzip": true
    },
    {
      "file": "data/rec-1-f77194ef44.bin",
      "length": 2480634,
      "raw": 2700000,
      "hash": "f77194ef448c907d1be61f6fc16de1d36f371d9af92b99c1017a28fa52f12eed",
      "gzip": true
    },
    {
      "file": "data/rec-2-f17f2b325d.bin",
      "length": 2507350,
      "raw": 2700000,
      "hash": "f17f2b325dc75a8fadd9a4e102bf2da010bc800cedd46173f87240a27611234a",
      "gzip": true
    },
    {
      "file": "data/rec-3-5c3bf8f36b.bin",
      "length": 2447066,
      "raw": 2700000,
      "hash": "5c3bf8f36b8eb7ea158280aa419575c71d8e0c45aa0bc0f19fcfe64218823d23",
      "gzip": true
    },
    {
      "file": "data/rec-4-5a3fa992b3.bin",
      "length": 23854,
      "raw": 57958,
      "hash": "5a3fa992b3eb36c35bdd37d0be119af39951211e92906e2a2d8871c0074ca630",
      "gzip": true
    }
  ],
  "dictionary": [
    {
      "file": "data/dictionary-0-1e264fc829.bin",
      "length": 18103,
      "raw": 46130,
      "hash": "1e264fc82966491a55ebccba6241b21ce5f68f5c86c1ea6976b2c5cddc315e21",
      "gzip": true
    }
  ]
};
const here=name=>new URL(name,self.location.href).href;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let analyze, ticket;
const report=(stage,done,total)=>self.postMessage({ticket,stage,done,total});
let cachePromise=null;
function modelCache(){
  return cachePromise ||= (async()=>{
    try {return await self.caches.open('good-meals-model-parts-v1');}
    catch {return null;}
  })();
}
async function valid(data,part){
  if(data.byteLength!==part.length)return false;
  if(!self.crypto?.subtle)return true;
  const digest=new Uint8Array(await self.crypto.subtle.digest('SHA-256',data));
  return digest.every((v,i)=>v===parseInt(part.hash.slice(i*2,i*2+2),16));
}
async function decode(data,part){
  if(!(await valid(data,part)))throw Error('partial asset');
  if(!part.gzip)return data;
  let raw;
  if(self.DecompressionStream){
    try{
      const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
      raw=new Uint8Array(await new Response(stream).arrayBuffer());
    }catch{}
  }
  if(!raw){
    if(!self.fflate)importScripts(here('inflate.js'));
    raw=self.fflate.gunzipSync(data);
  }
  if(raw.length!==part.raw)throw Error('unexpected model size');
  return raw;
}
async function download(part,progress,retry){
  const abort=new AbortController();
  let timer;
  const restart=()=>{
    clearTimeout(timer);
    timer=setTimeout(()=>abort.abort(),30000);
  };
  restart();
  try{
    const response=await fetch(here(part.file),{
      credentials:'omit',referrerPolicy:'no-referrer',mode:'same-origin',
      signal:abort.signal,cache:retry?'reload':'force-cache'
    });
    if(!response.ok || response.headers.get('content-type')?.includes('text/html'))throw Error('unavailable');
    if(!response.body?.getReader)return new Uint8Array(await response.arrayBuffer());
    const reader=response.body.getReader(),bytes=new Uint8Array(part.length);
    let at=0,last=0;
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      restart();
      bytes.set(value,at);at+=value.byteLength;
      if(at-last>=131072){progress(at);last=at;}
    }
    if(at!==part.length)throw Error('interrupted download');
    return bytes;
  } finally {clearTimeout(timer);}
}
async function read(part,progress){
  const cache=await modelCache(),link=here(part.file);
  if(cache)try{
    const prev=await cache.match(link);
    if(prev)return await decode(new Uint8Array(await prev.arrayBuffer()),part);
  }catch{}
  for(let i=0;i<3;i++){
    try{
      const packed=await download(part,progress,i>0);
      const raw=await decode(packed,part);
      if(cache)try{await cache.put(link,new Response(packed));}catch{}
      return raw;
    }catch(err){
      if(i===2)throw err;
      progress(0,'retrying');
      await pause(650*(i+1));
    }
  }
}
async function loadFiles(names){
  const buffers={},queue=[];
  for(const name of names){
    const parts=assets[name];
    buffers[name]=new Uint8Array(parts.reduce((n,x)=>n+x.raw,0));
    let offset=0;
    for(const part of parts){
      queue.push({name,part,offset,done:0});
      offset+=part.raw;
    }
  }
  const total=queue.reduce((n,t)=>n+t.part.length,0);
  let cursor=0;
  report('preparing',0,total);
  async function consume(){
    while(cursor<queue.length){
      const task=queue[cursor++];
      const show=(done,stage='preparing')=>{
        task.done=done;
        report(stage,queue.reduce((n,t)=>n+t.done,0),total);
      };
      const raw=await read(task.part,show);
      buffers[task.name].set(raw,task.offset);
      show(task.part.length);
    }
  }
  await Promise.all([consume(),consume(),consume(),consume()]);
  return buffers;
}
async function model(buffer,keepShape=false) {
  const session=await ort.InferenceSession.create(buffer,{executionProviders:['wasm'],graphOptimizationLevel:'all'});
  return async(data,dims)=>{
    const out=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',data,dims)});
    const result=out[session.outputNames[0]];
    return keepShape ? result : result.data;
  };
}
const parse=bytes=>JSON.parse(new TextDecoder().decode(bytes));
async function start(mode){
  importScripts(here('ort.wasm.min.js'),here('engine.js?v=order10'));
  ort.env.wasm.numThreads=1;
  ort.env.wasm.proxy=false;
  ort.env.logLevel='error';
  ort.env.wasm.wasmPaths={mjs:here('ort-wasm-simd-threaded.js')};
  const files=await loadFiles(mode==='plate'?['wasm','plate','foods','labels']:['wasm','det','rec','dictionary']);
  report('starting');
  ort.env.wasm.wasmBinary=files.wasm;
  if(mode==='plate'){
    const infer=await model(files.plate);
    const labels=parse(files.labels),vectors=new Float32Array(files.foods.buffer);
    return (im,focus)=>VisionEngine.classify(im,infer,labels,vectors,report,focus);
  }
  const det=await model(files.det),rec=await model(files.rec,true),dict=parse(files.dictionary);
  return im=>VisionEngine.recognize(im,det,rec,dict,report);
}
self.onmessage=async({data})=>{
  ticket=data.ticket;
  try{
    if(!analyze){
      analyze=await start(data.mode);
      ort.env.wasm.wasmBinary=undefined;
    }
    report('scanning');
    const result=await analyze(data.im,data.focus);
    self.postMessage({ticket,result});
  }catch{
    self.postMessage({ticket,failed:true});
  }
};
