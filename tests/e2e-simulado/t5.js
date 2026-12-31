// Salvamento automático, recuperação, versões e backup no navegador real (Chromium). Sem IA.
const {chromium}=require('playwright');const fs=require('fs');
let pass=0,fail=0;const ok=(c,l,x)=>{c?pass++:fail++;console.log(c?'  PASS':'  FAIL',l,c||x===undefined?'':JSON.stringify(x))};
const U=process.env.URL_APP||'http://127.0.0.1:8791';
const PNG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpIvQAAAABJRU5ErkJggg==';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1500,height:950},acceptDownloads:true});const errs=[];
const open=async()=>{const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(U+'/');await p.waitForFunction(()=>window.StudioSafety);await p.waitForTimeout(700);return p;};
const rect=(p,c)=>p.evaluate(c=>{createShape({type:'rectangle',color:c,width:'120px',height:'80px',left:'100px',top:'100px'});recordHistory();},c);
const shapes=p=>p.evaluate(()=>getOrderedShapes().map(s=>s.dataset.color));
const snaps=p=>p.evaluate(()=>window.StudioSafety.snapshots());
const dialog=p=>p.locator('.studio-dialog-confirm');
let p=await open();await p.evaluate(()=>StudioSafety.ready);
ok((await snaps(p)).length===0,'editor intocado não grava nada');
await p.evaluate(()=>openStudioEditor());await rect(p,'#ff0000');await p.evaluate(()=>StudioSafety.capture());
ok((await snaps(p)).length===1,'mudança gera uma cópia');
const t1=(await snaps(p))[0].updatedAt;await p.waitForTimeout(3500);
ok((await snaps(p))[0].updatedAt===t1,'sem mudança, sem nova gravação');
await p.close();p=await open();
ok(await dialog(p).count()===1,'após fechar sem salvar, pergunta antes de recuperar');
ok((await shapes(p)).length===0,'nada é restaurado sem confirmação');
await dialog(p).click();await p.waitForTimeout(500);
ok((await shapes(p)).join()==='#ff0000','trabalho recuperado',await shapes(p));
// salvar, editar, fechar
await p.click('#saveProject');await p.fill('.studio-dialog input','Logo A');await dialog(p).click();await p.waitForTimeout(900);
await rect(p,'#00ff00');await p.evaluate(()=>StudioSafety.capture());await p.close();
p=await open();ok(await dialog(p).count()===1,'alteração não salva de projeto salvo é oferecida');
await p.locator('.studio-dialog-cancel').click();await p.waitForTimeout(300);
ok((await shapes(p)).join()==='#ff0000','"Agora não" mantém o projeto salvo',await shapes(p));
await p.close();p=await open();ok(await dialog(p).count()===0,'não pergunta de novo pela mesma cópia');
await p.evaluate(()=>showDashboardPage('projects'));await p.waitForTimeout(500);
await p.getByRole('button',{name:'Versões'}).click();await p.waitForSelector('.safety-row');
ok(await p.locator('.safety-row').count()>=1,'versões listadas no projeto');
await p.locator('.safety-row button').first().click();await p.waitForTimeout(700);
ok((await shapes(p)).join()==='#ff0000,#00ff00','versão abre com o conteúdo',await shapes(p));
ok(await p.evaluate(()=>currentProjectId)===null,'abre como cópia, sem vínculo');
ok(await p.evaluate(()=>getSavedProjects()[0].state.shapes.length)===1,'projeto salvo intocado');
// conflito: projeto salvo mudou depois da cópia
await p.evaluate(()=>showDashboardPage('projects'));await p.waitForTimeout(400);
await p.getByRole('button',{name:'Abrir projeto'}).first().click();if(await dialog(p).count())await dialog(p).click();await p.waitForTimeout(600);
await rect(p,'#0000ff');await p.evaluate(()=>StudioSafety.capture());
const other=await ctx.newPage();await other.goto(U+'/');await other.waitForTimeout(900);
ok(await other.locator('.studio-dialog-confirm').count()===0,'outra aba aberta não "recupera" o trabalho da aba viva');
await other.close();
await p.evaluate(async()=>{const s=getSavedProjects()[0];const st=JSON.parse(JSON.stringify(s.state));st.shapes[0].color='#123456';await Store.save(Object.assign({},s,{state:st}));});
await p.evaluate(()=>{createShape({type:'circle',color:'#999999',width:'50px',height:'50px',left:'10px',top:'10px'});recordHistory();return StudioSafety.capture();});
await p.evaluate(()=>StudioSafety.snapshots().then(l=>{window.__n=l.length}));
ok(await p.evaluate(()=>window.__n)>=3,'versões anteriores preservadas');
// imagem + backup
await p.evaluate((src)=>{createShape({type:'image',src,width:'40px',height:'40px',left:'5px',top:'5px'});recordHistory();},PNG);
await p.click('#saveProject');await p.locator('.studio-dialog-confirm').click();await p.waitForTimeout(900);
let [d]=await Promise.all([p.waitForEvent('download'),p.evaluate(()=>{StudioSafety.exportAll()})]);await d.saveAs('/tmp/bk.json');
const bk=JSON.parse(fs.readFileSync('/tmp/bk.json','utf8'));
ok(bk.format==='studio-design-backup'&&bk.projects.length===1&&Object.keys(bk.images).length===1,'backup de todos com imagens');
[d]=await Promise.all([p.waitForEvent('download'),p.evaluate(()=>{StudioSafety.exportCurrent()})]);
ok(/studio-backup-/.test(d.suggestedFilename()),'backup do projeto atual',d.suggestedFilename());
const imp=t=>p.evaluate(t=>StudioSafety.importText(t).then(r=>r,e=>({error:e.message})),t);
let r=await imp(fs.readFileSync('/tmp/bk.json','utf8'));ok(r.added===0&&r.skipped===1,'restaurar duplicado não repete',r);
await p.evaluate(()=>Store.remove(getSavedProjects()[0].id));
ok((await snaps(p)).every(s=>!s.projectId),'excluir projeto apaga as versões dele');
r=await imp(fs.readFileSync('/tmp/bk.json','utf8'));ok(r.added===1,'restaura projeto excluído',r);
ok(await p.evaluate(async()=>{const s=getSavedProjects()[0];await Store.prepareToOpen(s);restoreState(JSON.stringify(s.state));return getOrderedShapes().some(x=>x.dataset.type==='image'&&x.dataset.src.startsWith('data:image/png'))}),'imagem volta junto');
const before=await p.evaluate(()=>JSON.stringify(getSavedProjects()));
const bad={vazio:'',texto:'abc',outro:'{"a":1}',truncado:fs.readFileSync('/tmp/bk.json','utf8').slice(0,200),
 markup:JSON.stringify({...bk,projects:[bk.projects[0],{name:'x',state:{shapes:[{type:'rectangle',color:'"><script>'}]}}]}),
 semImagem:JSON.stringify({...bk,images:{}}),tipo:JSON.stringify({...bk,projects:[{name:'x',state:{shapes:[{type:'iframe'}]}}]})};
for(const k in bad){r=await imp(bad[k]);ok(!!r.error,'recusa arquivo '+k,r);}
ok(await p.evaluate(()=>JSON.stringify(getSavedProjects()))===before,'arquivos inválidos não mexem nos projetos');
[d]=[null];const [chooser]=await Promise.all([p.waitForEvent('filechooser'),p.evaluate(()=>{StudioSafety.chooseBackup()})]);
await chooser.setFiles({name:'x.json',mimeType:'application/json',buffer:Buffer.from('lixo')});await p.waitForSelector('.studio-dialog');
ok(/Nada foi alterado/.test(await p.locator('.studio-dialog').innerText()),'aviso claro ao usuário');
// casos apontados na revisão
await p.locator('.studio-dialog-confirm').click().catch(()=>{});await p.evaluate(()=>showDashboardPage('projects'));await p.waitForTimeout(500);
await p.evaluate(()=>openStudioEditor());await rect(p,'#abcdef');
await p.evaluate(()=>showDashboardPage('projects'));await p.click('#projectsCreateButton');await dialog(p).click();await p.waitForTimeout(500);
ok((await snaps(p)).some(s=>s.state.includes('#abcdef')),'"Novo projeto" guarda a última edição');
const tpl=await p.evaluate(async()=>{const bad=[];for(const t of LIBRARY_TEMPLATES){applyLibraryTemplate(t);try{StudioBackup.parseBackup(JSON.stringify(StudioBackup.buildBackup([{name:t.title,state:JSON.parse(serializeState())}],k=>imageRegistry.get(k))));}catch(e){bad.push(t.id+': '+e.message)}}return {n:LIBRARY_TEMPLATES.length,bad}});
ok(tpl.n>0&&tpl.bad.length===0,'todos os '+tpl.n+' modelos passam no exame do backup',tpl.bad.slice(0,5));
ok(errs.length===0,'sem erros JS',errs);
// renomear em outra aba não apaga a recuperação; recuperar e fechar na hora não perde a oferta
const A=await open();await A.locator('.studio-dialog-cancel').click().catch(()=>{});await A.evaluate(()=>StudioSafety.ready);
await A.evaluate(()=>{openStudioEditor()});await rect(A,'#111111');await A.click('#saveProject');await A.locator('.studio-dialog input').fill('Aba');await dialog(A).click();await A.waitForTimeout(800);
await rect(A,'#222222');await A.evaluate(()=>StudioSafety.capture());
const Bp=await open();await Bp.evaluate(async()=>{const s=getSavedProjects().find(x=>x.name==='Aba');await Store.save(Object.assign({},s,{name:'Aba 2'}),{keepPosition:true});});
await A.close();await Bp.close();
let C=await open();ok(await dialog(C).count()===1,'renomear em outra aba não cancela a recuperação');
await dialog(C).click();await C.waitForTimeout(600);await C.close();
C=await open();ok(await dialog(C).count()===1,'fechar logo após recuperar ainda oferece de novo');
await b.close();console.log(pass,'pass',fail,'fail');process.exit(fail?1:0);})();
