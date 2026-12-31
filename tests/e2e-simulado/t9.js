// Cliques reais nas ferramentas (como usuário): painéis visíveis, inserção, destaque único e renomear.
// Roda sobre o build (dist/) com service worker; a 2ª rodada é sem internet.
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path'),cp=require('child_process');
let pass=0,fail=0;const ok=(c,l,x)=>{c?pass++:fail++;console.log(c?'  PASS':'  FAIL',l,c||x===undefined?'':JSON.stringify(x))};
const root=path.join(__dirname,'..','..');cp.execSync('node scripts/build.mjs',{cwd:root});
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((q,s)=>{const u=q.url.split('?')[0];fs.readFile(path.join(root,'dist',u==='/'?'index.html':u),(e,d)=>{if(e){s.writeHead(404);return s.end();}s.writeHead(200,{'content-type':types[path.extname(u==='/'?'x.html':u)]||'application/octet-stream'});s.end(d);});});
// clique no centro do elemento só se ele estiver mesmo à vista (o click do Playwright rolaria painéis cortados)
async function hit(p,sel){const pt=await p.evaluate(s=>{const t=document.querySelector(s);if(!t)return null;const r=t.getBoundingClientRect();const x=r.x+r.width/2,y=r.y+r.height/2;const e=document.elementFromPoint(x,y);return r.width&&e&&t.contains(e)?{x,y}:null},sel);if(!pt)return false;await p.mouse.click(pt.x,pt.y);await p.waitForTimeout(150);return true;}
const active=p=>p.evaluate(()=>[...document.querySelectorAll('.tool-rail-button.active')].map(b=>b.id||b.dataset.editorTool));
const count=p=>p.evaluate(()=>getOrderedShapes().length);
(async()=>{await new Promise(r=>server.listen(8793,'127.0.0.1',r));const b=await chromium.launch();
for(const [w,h,offline] of [[1920,960,false],[1366,650,false],[900,600,false],[1366,650,true]]){
 const L=w+'x'+h+(offline?' offline':'')+' ';const c=await b.newContext({viewport:{width:w,height:h}});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://127.0.0.1:8793/');await p.evaluate(()=>StudioSafety.ready);
 if(offline){await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForFunction(()=>navigator.serviceWorker.controller);await c.setOffline(true);await p.reload();await p.evaluate(()=>StudioSafety.ready);}
 await p.evaluate(()=>openStudioEditor());await p.waitForTimeout(400);
 const rail=async n=>{const s='.tool-rail [data-editor-tool="'+n+'"]';await p.evaluate(s=>document.querySelector(s).scrollIntoView({block:'nearest'}),s);return hit(p,s)}; // o trilho rola em telas baixas
 const bad=[];
 for(const [attr,n] of [...['circle','square','rectangle','star','line','arrow','hexagon'].map(n=>['shape',n]),...['triangle','diamond','pentagon','heart'].map(n=>['path',n])]){
  const before=await count(p);if(!await hit(p,'#railShapesButton')){bad.push(n+':botão');continue}
  if((await active(p)).join()!=='railShapesButton')bad.push(n+':destaque-aberto');
  if(!await hit(p,'[data-rail-'+attr+'="'+n+'"]')){bad.push(n+':item oculto');await p.keyboard.press('Escape');continue}
  if(await count(p)!==before+1)bad.push(n+':não criou');if((await active(p)).join()!=='select')bad.push(n+':destaque '+await active(p));
 }
 ok(!bad.length,L+'11 formas criadas por clique',bad);
 let n=await count(p);ok(await hit(p,'#railLibraryButton')&&(await active(p)).join()==='railLibraryButton',L+'biblioteca abre e é a única destacada',await active(p));
 ok(await hit(p,'#libraryContent button')&&await count(p)>n,L+'ícone da biblioteca inserido');
 if(await p.evaluate(()=>document.getElementById('libraryFlyout').hidden))await hit(p,'#railLibraryButton');
 ok(await hit(p,'[data-library-tab="palettes"]'),L+'aba Paletas');
 const snap=()=>p.evaluate(()=>serializeState());const s0=await snap();
 ok(await hit(p,'#libraryContent button')&&await snap()!==s0,L+'paleta aplica cor');
 if(!await p.evaluate(()=>document.getElementById('libraryFlyout').hidden))await hit(p,'#railLibraryButton');
 const wrong=[];for(const t of ['pencil','lasso','eraser','eyedropper','hand','pen','select','zoom-in','zoom-out','select']){
  if(!await rail(t)){wrong.push(t+':oculto');continue}const a=await active(p);if(a.length!==1||(!t.startsWith('zoom')&&a[0]!==t))wrong.push(t+':'+a)}
 ok(!wrong.length,L+'só uma ferramenta destacada',wrong);
 await rail('pencil');await hit(p,'#railShapesButton');ok((await active(p)).join()==='railShapesButton',L+'painel aberto substitui o destaque',await active(p));
 await hit(p,'#railShapesButton');ok((await active(p)).join()==='pencil',L+'fechou o painel: volta o lápis',await active(p));await rail('select');
 // renomear no salvamento, com teclado
 const title=()=>p.locator('#topTitle').textContent();const names=()=>p.evaluate(()=>getSavedProjects().map(x=>x.name));
 const save=async(text,confirm=true)=>{await p.click('#saveProject');const i=p.locator('.studio-dialog input');await i.waitFor();await i.press('Control+a');await p.keyboard.type(text,{delay:60});await p.keyboard.press(confirm?'Enter':'Escape');await p.waitForTimeout(700)};
 await save('Primeiro nome');ok((await names()).join()==='Primeiro nome'&&await title()==='Primeiro nome',L+'nome no 1º salvamento e no título',[await names(),await title()]);
 await save('Nome novo');ok((await names()).join()==='Nome novo'&&await title()==='Nome novo',L+'renomeia sem duplicar',[await names(),await title()]);
 await save('Descartado',false);ok((await names()).join()==='Nome novo',L+'cancelar não renomeia',await names());
 await p.reload();await p.evaluate(()=>StudioSafety.ready);await p.waitForTimeout(400);ok((await names()).join()==='Nome novo'&&await title()==='Nome novo',L+'nome permanece após recarregar',[await names(),await title()]);
 ok(!errs.length,L+'sem erros JS',errs);if(w===1366&&!offline){await p.evaluate(()=>openStudioEditor());await hit(p,'#railShapesButton');await p.screenshot({path:'/tmp/shapes.png'});}
 await c.close();}
await b.close();server.close();server.closeAllConnections();console.log(pass,'pass',fail,'fail');process.exit(fail?1:0);})();
