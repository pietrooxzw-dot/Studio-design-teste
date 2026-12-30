// [SIMULADO: Google e Cloudflare falsos] Destinos da arte da IA, no computador e no celular.
const {chromium}=require('playwright');
let pass=0,fail=0;const ok=(c,l,x)=>{c?pass++:fail++;console.log(c?'  PASS':'  FAIL',l,c||x===undefined?'':JSON.stringify(x))};
const U='http://127.0.0.1:8791';
(async()=>{const b=await chromium.launch();
for(const vp of [{width:1500,height:950},{width:390,height:844}]){
 const tag=vp.width<500?'celular: ':'computador: ';
 const c=await b.newContext({viewport:vp,hasTouch:vp.width<500,isMobile:vp.width<500});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(U+'/__mode/ok');await p.goto(U+'/');await p.waitForFunction(()=>window.StudioSafety);await p.evaluate(()=>StudioSafety.ready);
 await p.evaluate(()=>{openStudioEditor();createShape({type:'rectangle',color:'#ff0000',width:'90px',height:'90px',left:'10px',top:'10px'});recordHistory();});
 await p.click('#saveProject');await p.fill('.studio-dialog input','Meu');await p.locator('.studio-dialog-confirm').click();await p.waitForTimeout(800);
 const id=await p.evaluate(()=>currentProjectId);
 await p.evaluate(()=>showDashboardPage('intelligence'));await p.waitForFunction(()=>!document.getElementById('siInput').disabled);
 await p.fill('#siInput','Crie um post para pizzaria');await p.click('#siSend');await p.waitForSelector('#siMessages img',{timeout:15000});await p.waitForTimeout(400);
 const open=async d=>{await p.evaluate(()=>showDashboardPage('intelligence'));await p.getByRole('button',{name:'Abrir no editor'}).click();if(d!==undefined)await p.locator('[data-destination="'+d+'"]').click();await p.waitForTimeout(600);};
 const st=()=>p.evaluate(()=>({n:getOrderedShapes().length,pages:pagesList.length,active:activePageIndex,id:currentProjectId,red:getOrderedShapes().some(s=>s.dataset.color==='#ff0000')}));
 await open('');let s=await st();ok(s.n===1&&s.red&&s.id===id,tag+'cancelar não altera nada',s);
 await open('page');s=await st();ok(s.id===id&&s.pages===2&&s.active===1&&s.n>1&&!s.red,tag+'nova prancheta no mesmo projeto',s);
 await p.evaluate(()=>switchPage(0));s=await st();ok(s.n===1&&s.red,tag+'prancheta original intacta',s);
 await open('replace');s=await st();ok(!s.red&&s.n>1&&s.id===id,tag+'substituir só quando escolhido',s);
 await p.evaluate(()=>undo());await p.waitForTimeout(400);s=await st();ok(s.red&&s.n===1,tag+'Desfazer devolve a prancheta',s);
 await open('project');s=await st();ok(s.id===null&&s.n>1&&!s.red,tag+'novo projeto desvinculado',s);
 ok(await p.evaluate(()=>getSavedProjects()[0].state.shapes.length)===1,tag+'projeto salvo intocado');
 ok(await p.evaluate(()=>{showDashboardPage('intelligence');return !!document.querySelector('#siMessages img')}),tag+'resultado original continua na conversa');
 ok(errs.length===0,tag+'sem erros JS',errs);await c.close();}
await b.close();console.log(pass,'pass',fail,'fail');process.exit(fail?1:0);})();
