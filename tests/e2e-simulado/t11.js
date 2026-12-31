// Fontes importadas no navegador, sobre o build com service worker. Celular é emulado.
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process');
let pass=0,fail=0;const ok=(c,l,x)=>{c?pass++:fail++;console.log(c?'  PASS':'  FAIL',l,c||x===undefined?'':JSON.stringify(x))};
const root=path.join(__dirname,'..','..');cp.execSync('node scripts/build.mjs',{cwd:root});
const FX=n=>path.join(root,'tests','fixtures','fonts',n);
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((q,s)=>{const u=q.url.split('?')[0];const f=path.join(root,'dist',u==='/'?'index.html':u);fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);return s.end();}s.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});s.end(d);});});
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'sd-f-'));fs.writeFileSync(path.join(tmp,'quebrada.ttf'),fs.readFileSync(FX('bloco-regular.ttf')).subarray(0,300));fs.writeFileSync(path.join(tmp,'texto.otf'),'isto nao e uma fonte, so texto');
// cabeçalho bom com desenho estragado: só o navegador percebe
const bad=Buffer.from(fs.readFileSync(FX('bloco-regular.ttf')));for(let i=0;i<bad.readUInt16BE(4);i++){const at=12+i*16;if(bad.toString('ascii',at,at+4)==='head')bad.fill(0xff,bad.readUInt32BE(at+8),bad.readUInt32BE(at+8)+bad.readUInt32BE(at+12));}fs.writeFileSync(path.join(tmp,'ruim.ttf'),bad);
const launch=(dir,vp)=>chromium.launchPersistentContext(dir,Object.assign({viewport:{width:1366,height:768},acceptDownloads:true},vp));
// fração de pixels escuros do PNG exportado: os blocos da fonte de teste cobrem muito mais que letras comuns
const inkOfExport=p=>p.evaluate(async()=>{const out=await produceExport({format:'png',scale:1,scope:'selection',background:'color',bgColor:'#ffffff',padding:0,quality:92});const bmp=await createImageBitmap(out.blob);const c=new OffscreenCanvas(bmp.width,bmp.height).getContext('2d');c.drawImage(bmp,0,0);const d=c.getImageData(0,0,bmp.width,bmp.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]<128)n++;return n/(bmp.width*bmp.height)});
(async()=>{await new Promise(r=>server.listen(8795,'127.0.0.1',r));const U='http://127.0.0.1:8795/';
const profile=path.join(tmp,'perfil');let c=await launch(profile);let p=c.pages()[0]||await c.newPage();const errs=[];const watch=()=>p.on('pageerror',e=>errs.push(e.message));watch();
const start=async()=>{await p.goto(U);await p.waitForFunction(()=>window.StudioFonts);await p.evaluate(()=>StudioFonts.ready);await p.waitForTimeout(700);const d=p.locator('.studio-dialog-cancel');if(await d.count())await d.first().click();await p.evaluate(()=>openStudioEditor());await p.waitForTimeout(300)};
await start();
// projeto "antigo", sem fontes importadas
await p.evaluate(()=>{const s=createShape({type:'text',text:'MMMM',color:'#000000',width:'auto',height:'auto',left:'400px',top:'300px',fontFamily:'Arial',fontSize:'64'});selectShape(s);recordHistory()});
const arialInk=await inkOfExport(p);
const openManager=async()=>{await p.locator('.menu-btn',{hasText:'Arquivo'}).click();await p.locator('.menu-pop button',{hasText:'Fontes…'}).click();};
const importUI=async files=>{const [chooser]=await Promise.all([p.waitForEvent('filechooser'),p.locator('.fonts-add').click()]);await chooser.setFiles(files);await p.waitForFunction(()=>{const t=document.querySelector('.fonts-status').textContent;return t&&t!=='Importando…'});return p.locator('.fonts-status').textContent()};
await openManager();let msg=await importUI([FX('bloco-regular.ttf'),FX('bloco-bold.ttf'),FX('bloco-cff.otf'),FX('bloco.woff')]);
let list=await p.evaluate(()=>StudioFonts.list().map(f=>f.family+'/'+f.style+'/'+f.format).sort());
ok(list.length===4&&list.join().includes('Bloco CFF/Regular/otf')&&list.join().includes('Bloco Woff-2/Italic/woff'),'importa TTF, OTF e WOFF pela tela',[list,msg]);
ok(await p.locator('.fonts-row').count()===4,'mostra família e estilo de cada uma');
msg=await importUI([FX('bloco-regular.ttf')]);ok(/Já estava importada/.test(msg),'arquivo repetido é avisado',msg);
msg=await importUI([path.join(tmp,'quebrada.ttf'),path.join(tmp,'texto.otf'),path.join(tmp,'ruim.ttf')]);
ok((msg.match(/\.(ttf|otf):/g)||[]).length===3&&await p.locator('.fonts-row').count()===4,'3 arquivos ruins recusados com mensagem',msg);
await p.keyboard.press('Delete');await p.keyboard.press('Escape');ok(await p.locator('.fonts-box').count()===0&&await p.evaluate(()=>getOrderedShapes().length)===1,'Esc fecha e atalhos não agem por trás');
// texto existente
await p.evaluate(()=>selectShape(getOrderedShapes()[0]));
await p.selectOption('#textFont','Bloco Teste');await p.waitForTimeout(300);
const used=()=>p.evaluate(()=>{const s=getOrderedShapes()[0];return{f:s.dataset.fontFamily,w:s.offsetWidth,sel:document.getElementById('textFont').value}});
let u=await used();ok(u.f==='Bloco Teste'&&u.sel==='Bloco Teste'&&Math.abs(u.w-4*64)<30,'aplica em texto que já existia (largura da fonte nova)',u);
const blockInk=await inkOfExport(p);ok(blockInk>arialInk+0.1,'PNG exportado usa a fonte importada',[arialInk,blockInk]);
const svg=await p.evaluate(()=>createSVG());ok(svg.includes("@font-face{font-family:'Bloco Teste'")&&!svg.includes('Bloco CFF'),'SVG leva só a fonte usada');
ok(await p.evaluate(async()=>(await makeProjectThumbnail()).length>500),'miniatura gerada');
// texto novo
await p.click('.tool-rail [data-editor-tool="text"]');await p.waitForTimeout(300);
const n=await p.evaluate(()=>getOrderedShapes().length);await p.evaluate(()=>selectShape(getOrderedShapes().at(-1)));await p.selectOption('#textFont','Bloco CFF');
ok(n===2&&await p.evaluate(()=>getOrderedShapes().at(-1).dataset.fontFamily)==='Bloco CFF','aplica em texto novo');
await p.evaluate(()=>{deleteSelectedShapes?deleteSelectedShapes():null}).catch(()=>{});await p.evaluate(()=>{const s=getOrderedShapes()[1];if(s)s.remove();selectShape(getOrderedShapes()[0]);recordHistory()});
// texto em curvas (rotina já existente)
await p.evaluate(()=>convertTextToOutlines(getOrderedShapes()[0]));await p.waitForTimeout(800);
const curves=await p.evaluate(()=>getOrderedShapes().filter(s=>s.dataset.type==='path').length);ok(curves>=1,'texto em curvas funciona com a fonte importada',curves);
await p.click('#undoButton');await p.waitForTimeout(500);ok(await p.evaluate(()=>getOrderedShapes().length===1&&getOrderedShapes()[0].dataset.type==='text'),'desfazer devolve o texto');
await p.click('#saveProject');await p.locator('.studio-dialog input').fill('Com fonte');await p.locator('.studio-dialog-confirm').click();await p.waitForTimeout(900);
const backup=await p.evaluate(()=>StudioSafety.exportAll());const parsed=JSON.parse(backup);ok(parsed.fonts&&parsed.fonts.length===2,'backup leva os arquivos da família usada',parsed.fonts&&parsed.fonts.map(f=>f.file));
// fecha o navegador e abre sem internet
await c.close();c=await launch(profile);p=c.pages()[0]||await c.newPage();watch();await p.goto(U);await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForTimeout(800);await c.setOffline(true);await new Promise(r=>{server.close(r);server.closeAllConnections()});
await p.reload();await p.evaluate(()=>StudioFonts.ready);await p.waitForTimeout(800);const d=p.locator('.studio-dialog-cancel');if(await d.count())await d.first().click();await p.evaluate(()=>openStudioEditor());await p.waitForTimeout(500);
ok(await p.evaluate(()=>StudioFonts.list().length===4&&document.fonts.check('32px "Bloco Teste"')),'fontes continuam após fechar e abrir sem internet');
await p.evaluate(()=>selectShape(getOrderedShapes()[0]));const off=await inkOfExport(p);ok(Math.abs(off-blockInk)<0.05,'exporta igual sem internet',[off,blockInk]);
await c.close();await new Promise(r=>server.listen(8795,'127.0.0.1',r));
// outro aparelho: restaurar o backup
c=await launch(path.join(tmp,'perfil2'));p=c.pages()[0]||await c.newPage();watch();await start();
await p.evaluate(t=>StudioSafety.importText(t),backup);
ok(await p.evaluate(()=>StudioFonts.list().length===2&&getSavedProjects()[0].name==='Com fonte'),'restaurar o backup traz projeto e fontes');
// remover pela tela
await openManager();await p.locator('.fonts-remove').first().click();ok(/textos usando/.test(await p.locator('.studio-dialog').innerText()),'avisa que a fonte está em uso');
await p.locator('.studio-dialog-confirm').click();await p.waitForTimeout(400);await p.locator('.fonts-remove').first().click();await p.locator('.studio-dialog-confirm').click();await p.waitForTimeout(400);
ok(await p.evaluate(()=>StudioFonts.list().length===0&&!document.querySelector('#textFont [data-imported]')),'remove e tira da lista');
await p.reload();await p.waitForFunction(()=>window.StudioFonts);await p.evaluate(()=>StudioFonts.ready);ok(await p.evaluate(()=>StudioFonts.list().length)===0,'remoção permanece');await p.evaluate(()=>{openStudioEditor();restoreState(JSON.stringify(getSavedProjects()[0].state))});await p.waitForTimeout(500);ok(/Fonte não encontrada neste aparelho: Bloco/.test(await p.locator('body').innerText()),'projeto sem a fonte abre e avisa qual falta');
await c.close();
// celular emulado
c=await launch(path.join(tmp,'perfil3'),{viewport:{width:360,height:740},hasTouch:true,isMobile:true});p=c.pages()[0]||await c.newPage();watch();await start();
await p.locator('#mobMore').tap();await p.locator('#mobMenuSheet button',{hasText:'Fontes'}).tap();await importUI([FX('bloco.woff'),FX('bloco-regular.ttf')]);
const fit=await p.evaluate(()=>[...document.querySelectorAll('.fonts-add,.fonts-close,.fonts-remove')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.height>=44&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}));
ok(fit,'celular: botões cabem e são tocáveis');await p.screenshot({path:'/tmp/fontes-mob.png'});
await p.locator('.fonts-close').tap();await p.locator('#mobBar [data-mob="text"]').tap();await p.waitForTimeout(600);await p.screenshot({path:'/tmp/fontes-mob-texto.png'});
ok(await p.evaluate(()=>[...document.querySelectorAll('#textFont option')].some(o=>o.value==='Bloco Teste')),'celular: fonte na lista');
ok(!errs.length,'sem erros JS',errs);await c.close();server.close();server.closeAllConnections();fs.rmSync(tmp,{recursive:true,force:true});console.log(pass,'pass',fail,'fail');process.exit(fail?1:0);})();
