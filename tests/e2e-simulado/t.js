const {chromium}=require('playwright');
let pass=0,fail=0;const ok=(c,l,x)=>{c?pass++:fail++;console.log(c?'  PASS':'  FAIL',l,c||x===undefined?'':JSON.stringify(x))};
const U='http://127.0.0.1:8791';
(async()=>{
 const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:1500,height:950},acceptDownloads:true})).newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
 await p.goto(U+'/');await p.waitForTimeout(500);
 const ask=async(txt)=>{await p.evaluate(()=>showDashboardPage('intelligence'));await p.waitForFunction(()=>!document.getElementById('siInput').disabled,null,{timeout:8000});
  await p.evaluate(()=>{document.getElementById('siMessages').textContent=''});await p.fill('#siInput',txt);await p.click('#siSend');
  await p.waitForFunction(()=>!document.querySelector('.is-pending')&&!document.getElementById('siSend').dataset.busy,null,{timeout:15000});await p.waitForTimeout(600);};
 // 1 sucesso
 await ask('Crie um logo para Aurora');
 ok(await p.locator('#siMessages img').count()>=1,'arte aparece no chat como imagem');
 const btn=p.getByRole('button',{name:'Abrir no editor'});ok(await btn.count()===1,'botão Abrir no editor presente');
 // svg válido
 const svg=await p.evaluate(()=>{const i=document.querySelector('#siMessages img');return fetch(i.src).then(r=>r.text())});
 ok(/^<svg/.test(svg.trim())&&!/<script|javascript:/i.test(svg),'SVG recebido, sem script');
 const tpl=await p.evaluate(async()=>{const i=document.querySelector('#siMessages img');const s=await fetch(i.src).then(r=>r.text());const t=window.StudioIntelligenceArt.svgToTemplate({svg:s,title:'x',kind:'logo',width:1080,height:1080});return {n:t.template.items.length,types:t.template.items.map(i=>i.type),w:t.template.size,warn:t.warnings,bg:t.template.bg,tr:t.transparent}});
 console.log('  template',JSON.stringify(tpl));
 ok(tpl.n>=7,'conversor gera itens para todos os elementos',tpl);
 ok(!tpl.warn||tpl.warn.length===0,'sem avisos de elementos não convertidos',tpl.warn);
 await btn.click();await p.waitForSelector('.studio-dialog-confirm');await p.locator('.studio-dialog-confirm').click();await p.waitForTimeout(800);
 const ed=await p.evaluate(()=>({types:getOrderedShapes().map(s=>s.dataset.type),vis:document.getElementById('editorPage')?!document.getElementById('editorPage').hidden:null}));
 console.log('  editor',JSON.stringify(ed));
 ok(ed.types.length>=7,'elementos criados no editor',ed);
 ok(ed.types.includes('text')&&ed.types.includes('circle')||ed.types.includes('path'),'tipos texto e formas presentes',ed);
 await p.screenshot({path:'editor.png'});
 // edição: selecionar e mover primeiro elemento, desfazer
 const h0=await p.evaluate(()=>historyIndex);
 await p.evaluate(()=>{const s=getOrderedShapes()[1];s.click&&s.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}));});
 await p.keyboard.press('ArrowRight');await p.waitForTimeout(200);
 // export PNG e SVG
 await p.click('#exportOpen');await p.waitForSelector('#exportDialog');
 const dl=async(fmt)=>{await p.evaluate(f=>{const e=document.getElementById('expFormat');e.value=f;e.dispatchEvent(new Event('change',{bubbles:true}))},fmt);const [d]=await Promise.all([p.waitForEvent('download',{timeout:20000}),p.click('#expGo')]);const f='/tmp/exp_'+Date.now()+'.'+fmt;await d.saveAs(f);return f};
 const png=await dl('png');const fs=require('fs');const buf=fs.readFileSync(png);
 ok(buf.slice(1,4).toString()==='PNG'&&buf.length>2000,'export PNG da arte gerada',buf.length);
 await p.waitForTimeout(500);if(!(await p.locator('#exportDialog').isVisible().catch(()=>false)))await p.click('#exportOpen');
 const sv=await dl('svg');const st=fs.readFileSync(sv,'utf8');
 ok(/<svg/.test(st)&&/AURORA/.test(st)&&!/NaN|undefined/.test(st),'export SVG contém o texto e é válido');
 // 2 truncado
 await b.close().catch(()=>{});
 console.log('errs',errs);ok(errs.length===0,'sem erros JS',errs);
 console.log(pass,'pass',fail,'fail');
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
