// Atualização contínua: publica versões novas na MESMA origem (build em dist/, servidor próprio). Não é Windows/Android real.
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process');
let pass=0,fail=0;const ok=(c,l,x)=>{c?pass++:fail++;console.log(c?'  PASS':'  FAIL',l,c||x===undefined?'':JSON.stringify(x))};
const root=path.join(__dirname,'..','..');cp.execSync('node scripts/build.mjs',{cwd:root});
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sd-up-'));fs.cpSync(path.join(root,'dist'),dir,{recursive:true});
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
let expired=false;const seen=[];
const server=http.createServer((q,s)=>{const u=q.url.split('?')[0];seen.push(q.url);
 if(expired&&!q.url.includes('entrar')){s.writeHead(302,{location:'http://localhost:1/login'});return s.end();}
 const f=path.join(dir,u==='/'?'index.html':u);fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);return s.end();}s.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream','cache-control':'public, max-age=0, must-revalidate'});s.end(d);});});
const publish=v=>{const sw=path.join(dir,'sw.js');fs.writeFileSync(sw,fs.readFileSync(sw,'utf8').replace(/BUILD_ID = "[^"]+"/,'BUILD_ID = "'+v+'"'));fs.writeFileSync(path.join(dir,'style.css'),fs.readFileSync(path.join(root,'dist/style.css'),'utf8')+'\n:root{--versao:'+v+'}\n');};
(async()=>{await new Promise(r=>server.listen(8794,'127.0.0.1',r));const U='http://127.0.0.1:8794/';const b=await chromium.launch();
for(const mobile of [false,true]){
 expired=false;fs.cpSync(path.join(root,'dist'),dir,{recursive:true});const L=(mobile?'celular emulado: ':'computador: ');
 const c=await b.newContext(mobile?{viewport:{width:390,height:844},hasTouch:true,isMobile:true}:{viewport:{width:1366,height:768}});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(U);await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForFunction(()=>navigator.serviceWorker.controller);await p.evaluate(()=>StudioSafety.ready);
 const menu=async()=>{if(mobile){await p.locator('#mobMore').tap();await p.locator('#mobMenuSheet button',{hasText:'Verificar atualizações'}).tap();}else{await p.locator('.menu-btn',{hasText:'Ajuda'}).click();await p.locator('.menu-pop button',{hasText:'Verificar atualizações'}).click();}await p.waitForTimeout(900)};
 const ver=()=>p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--versao').trim());
 await p.evaluate(()=>{openStudioEditor();createShape({type:'rectangle',color:'#ff0000',width:'100px',height:'100px',left:'20px',top:'20px'});recordHistory();localStorage.setItem('teste-config','mantida');});
 await p.click(mobile?'#mobSave':'#saveProject').catch(()=>p.evaluate(()=>document.getElementById('saveProject').click()));await p.fill('.studio-dialog input','Antes da atualização');await p.locator('.studio-dialog-confirm').click();await p.waitForTimeout(700);
 await menu();ok(await p.locator('#updateBar').count()===0&&/versão mais recente/.test(await p.locator('body').innerText()),L+'sem versão nova, avisa que está atualizado');
 publish('v2v2v2v2v2v2');await menu();await p.waitForSelector('#updateBar',{timeout:10000});ok(await ver()==='',L+'detecta a versão e não troca sozinho');
 await p.locator('#updateBar .later').click();publish('v3v3v3v3v3v3');await menu();await p.waitForTimeout(1500);
 ok(await p.locator('#updateBar button',{hasText:'Atualizar agora'}).count()===1,L+'"Depois" e nova verificação oferecem de novo');
 await p.evaluate(()=>{createShape({type:'circle',color:'#00ff00',width:'50px',height:'50px',left:'200px',top:'20px'});recordHistory();});
 await Promise.all([p.waitForEvent('load'),p.locator('#updateBar button',{hasText:'Atualizar agora'}).click()]);await p.waitForTimeout(1500);
 ok(await ver()==='v3v3v3v3v3v3',L+'vai direto para a versão mais nova',await ver());
 const data=await p.evaluate(async()=>{return{n:getSavedProjects().map(x=>x.name),s:getSavedProjects()[0].state.shapes.length,cfg:localStorage.getItem('teste-config'),k:await caches.keys()}});
 ok(data.n.join()==='Antes da atualização'&&data.s===1&&data.cfg==='mantida',L+'projeto e configurações mantidos',data);
 ok(data.k.length===1&&data.k[0].endsWith('v3v3v3v3v3v3'),L+'só o cache novo',data.k);
 ok(await p.locator('.studio-dialog-confirm').count()===1,L+'trabalho não salvo oferecido após atualizar');
 await c.setOffline(true);await p.reload();await p.waitForTimeout(1500);ok(await ver()==='v3v3v3v3v3v3'&&await p.evaluate(()=>getSavedProjects().length===1),L+'funciona sem internet depois de atualizar');
 await c.setOffline(false);
 // abre de novo após publicação: detecta sozinho, sem menu
 publish('v4v4v4v4v4v4');await p.reload();await p.waitForSelector('#updateBar',{timeout:15000});ok(true,L+'ao abrir o app, detecta sozinho');await p.waitForTimeout(900);const dlg=async()=>{const x=p.locator('.studio-dialog-cancel');if(await x.count()){await x.first().click();await p.waitForTimeout(400)}};await dlg();
 await p.locator('#updateBar .later').click();
 expired=true;await p.evaluate(()=>openStudioEditor());await dlg();await menu();
 ok(/Entre novamente/.test(await p.locator('#updateBar').innerText()),L+'sessão vencida é avisada');
 seen.length=0;await dlg();await Promise.all([p.waitForEvent('load'),p.locator('#updateBar button',{hasText:'Entrar'}).click()]);
 ok(seen.some(u=>u==='/?entrar=1'),L+'"Entrar" vai à rede, não ao cache',seen.slice(0,5));
 ok(!errs.length,L+'sem erros JS',errs);await c.close();}
await b.close();server.close();server.closeAllConnections();fs.rmSync(dir,{recursive:true,force:true});console.log(pass,'pass',fail,'fail');process.exit(fail?1:0);})();
