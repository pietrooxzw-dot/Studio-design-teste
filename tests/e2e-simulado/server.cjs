// [SIMULADO] servidor estático + handler cloud REAL + provedor Gemini REAL; apenas o Google é falso.
const http=require('http'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'..','..');
const cloud=require(R+'/studio-design/intelligence/server/cloud.js');
const SAMPLE=JSON.parse(fs.readFileSync(R+'/tests/fixtures/sample-art.json','utf8'));
const mode={v:'ok'};const realFetch=globalThis.fetch;
const rep=(v,fr='STOP')=>({candidates:[{content:{parts:[{text:JSON.stringify(v)}]},finishReason:fr}]});
globalThis.fetch=async(u,o)=>{
  if(String(u).startsWith('https://api.cloudflare.com/'))return mode.v==='imagefail'?new Response('{}',{status:500}):new Response(JSON.stringify({success:true,result:{image:'iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAAeElEQVR4nO3PQQkAMAzAwIqd2MmqiD2OQSACLjP3/J0XNKAFDWhBA1rQgBY0oAUNaEEDWtCAFjSgBQ1oQQNa0IAWNKAFDWhBA1rQgBY0oAUNaEEDWtCAFjSgBQ1oQQNa0IAWNKAFDWhBA1rQgBY0oAUNaEEDWvDWAnKUwQ9ZAN4gAAAAAElFTkSuQmCC'}}),{headers:{'content-type':'application/json'}}); // Cloudflare FALSA
  if(!String(u).startsWith('https://generativelanguage.googleapis.com/'))return realFetch(u,o);
  const b=JSON.parse(o.body);const art=!!(b.generationConfig&&b.generationConfig.maxOutputTokens>=16000);
  const J=(s,x)=>new Response(JSON.stringify(x),{status:s,headers:{'content-type':'application/json'}});
  if(!art)return J(200,rep({scope:'design',action:'logo'}));
  if(mode.v==='image'||mode.v==='imagefail')return J(200,rep({...SAMPLE,elements:SAMPLE.elements.map(e=>JSON.stringify(e)),imagePrompt:'test image',imageBox:''}));
  if(mode.v==='truncated')return J(200,{candidates:[{content:{parts:[]},finishReason:'MAX_TOKENS'}]});
  if(mode.v==='fail')return J(500,{error:{code:500,message:'Internal error',status:'INTERNAL'}});
  if(mode.v==='schema'&&b.generationConfig.responseJsonSchema)return J(400,{error:{code:400,message:'The specified schema produces a constraint that has too many states for serving',status:'INVALID_ARGUMENT'}});
  if(mode.v==='invalid')return J(200,rep({...SAMPLE,elements:[JSON.stringify({type:'text',x:1,y:20,text:'a',fontSize:40,fontWeight:'bold'})]}));
  return J(200,rep({...SAMPLE,elements:SAMPLE.elements.map(e=>JSON.stringify(e))}));
};
const h=cloud.createCloudHandler({env:{GEMINI_API_KEY:'AIza'+'x'.repeat(35),SI_IMAGES:'on',CLOUDFLARE_ACCOUNT_ID:'a'.repeat(32),CLOUDFLARE_API_TOKEN:'falso'}});
http.createServer((q,s)=>{
  if(q.url.startsWith('/__mode/')){mode.v=q.url.slice(8);return s.end('ok');}
  if(q.url.startsWith('/api/v1/')){const u=new URL(q.url,'http://x');q.url='/api/intelligence?route='+u.pathname.slice(8);return h(q,s);}
  let f=path.join(R,'studio-design',q.url.split('?')[0]==='/'?'index.html':q.url.split('?')[0]);
  fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);return s.end();}const t={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'}[path.extname(f)]||'application/octet-stream';s.writeHead(200,{'content-type':t});s.end(d);});
}).listen(8791,'127.0.0.1',()=>console.log('up'));
