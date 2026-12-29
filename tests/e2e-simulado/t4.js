// [SIMULADO] Tela inicial: IA integrada, menu sem a entrada da IA, atalhos, celular e desktop.
const {chromium}=require('playwright');
let pass=0,fail=0;const ok=(c,l,x)=>{c?pass++:fail++;console.log(c?'  PASS':'  FAIL',l,c||x===undefined?'':JSON.stringify(x))};
const U='http://127.0.0.1:8791';
(async()=>{const b=await chromium.launch();
for(const [name,w,h] of [['desktop',1440,900],['tablet',900,1100],['celular',390,844]]){
 console.log('== '+name);
 const p=await (await b.newContext({viewport:{width:w,height:h},hasTouch:name!=='desktop',isMobile:name==='celular'})).newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(U+'/__mode/ok');await p.goto(U+'/');await p.waitForFunction(()=>!document.getElementById('siInput').disabled,null,{timeout:8000});
 const home=()=>p.evaluate(()=>showDashboardPage('home'));
 ok(await p.locator('#homePage #studioAi #siInput').isVisible(),'barra da IA na tela inicial');
 ok(await p.locator('[data-page="intelligence"],[data-bottom="intelligence"],#intelligencePage').count()===0,'menu sem entrada da IA e sem página isolada');
 ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'sem rolagem horizontal');
 await p.locator('[data-si-suggest]').first().click();
 ok((await p.inputValue('#siInput')).length>10,'sugestão preenche o campo');
 await p.click('#siSend');await p.waitForSelector('#siMessages img',{timeout:15000});
 ok(await p.locator('#siMessages img').isVisible(),'arte aparece na própria tela inicial');
 ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'sem rolagem horizontal com a conversa');
 await p.screenshot({path:'/tmp/'+name+'-chat.png'});
 await p.evaluate(()=>showDashboardPage('projects'));await home();await p.waitForTimeout(500);
 ok(await p.locator('#siMessages img').count()===1,'conversa preservada ao navegar');
 await p.click('#siNewChat');ok(!(await p.locator('.si-conversation').isVisible()),'nova conversa limpa o bloco');
 await p.click('[data-home-action="models"]');ok(await p.locator('#modelsPage').isVisible(),'atalho Usar um modelo');await home();
 await p.click('[data-home-action="ai"]');ok(await p.evaluate(()=>document.activeElement.id==='siInput'),'atalho Gerar com IA foca o campo');
 await p.click('[data-home-action="new"]');await p.locator('.studio-dialog-confirm').click();await p.waitForTimeout(500);
 ok(!(await p.locator('#dashboardView').isVisible()),'atalho Criar do zero abre o editor');
 await p.goto(U+'/');await p.waitForTimeout(500);
 const [fc]=await Promise.all([p.waitForEvent('filechooser',{timeout:4000}).catch(()=>null),p.click('[data-home-action="image"]')]);
 ok(!!fc&&!(await p.locator('#dashboardView').isVisible()),'atalho Importar imagem abre editor e seletor');
 await p.goto(U+'/');await p.waitForTimeout(500);
 const n0=await p.evaluate(()=>getOrderedShapes().length);await p.click('[data-home-action="text"]');await p.waitForTimeout(300);
 ok(await p.evaluate(()=>getOrderedShapes().length)===n0+1,'atalho Adicionar texto cria um texto no editor');
 await p.screenshot({path:'/tmp/'+name+'-editor.png'});
 ok(errs.length===0,'sem erros JS',errs);
}
await b.close();console.log(pass,'pass',fail,'fail');})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
