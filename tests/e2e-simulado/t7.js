// Barra de ferramentas no celular por toque (emulado no Chromium; não é celular físico).
const {chromium}=require('playwright');
let pass=0,fail=0;const ok=(c,l,x)=>{c?pass++:fail++;console.log(c?'  PASS':'  FAIL',l,c||x===undefined?'':JSON.stringify(x))};
(async()=>{const b=await chromium.launch();
for(const [w,h] of [[320,640],[360,740],[390,844],[844,390]]){
 const c=await b.newContext({viewport:{width:w,height:h},hasTouch:true,isMobile:true});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://127.0.0.1:8791/');await p.waitForFunction(()=>window.StudioSafety);await p.evaluate(()=>StudioSafety.ready);await p.evaluate(()=>openStudioEditor());await p.waitForTimeout(500);
 const hidden=()=>p.evaluate(()=>[...document.querySelectorAll('#mobBar .mob-more-tools')].map(a=>a.hidden));
 ok((await hidden()).join()==='true,false',w+'x'+h+' seta indica mais ferramentas',await hidden());
 const tabs=['select','text','shapes','image','library','draw','layers','props','page'];
 const names=await p.evaluate(()=>[...document.querySelectorAll('#mobBar .mob-tab')].map(t=>t.dataset.mob));
 const unreachable=[];
 await p.locator('#mobBar .next').tap();await p.waitForTimeout(600);
 ok((await hidden())[0]===false,w+'x'+h+' toque na seta rola a barra',await hidden());
 for(const n of names){
  await p.evaluate(()=>studioMobile.close());
  await p.evaluate(n=>document.querySelector('#mobBar [data-mob="'+n+'"]').scrollIntoView({inline:'center',block:'nearest'}),n);await p.waitForTimeout(150); // setas atualizam no evento de rolagem
  const hit=await p.evaluate(n=>{const t=document.querySelector('#mobBar [data-mob="'+n+'"]');const r=t.getBoundingClientRect();const e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return r.width>=44&&r.height>=44&&!!e&&t.contains(e)},n);
  if(!hit)unreachable.push(n);
 }
 ok(names.length===9&&unreachable.length===0,w+'x'+h+' as 9 ferramentas são tocáveis',{names,unreachable});
 await p.evaluate(()=>studioMobile.close());await p.locator('#mobBar [data-mob="page"]').tap();await p.waitForTimeout(300);
 ok(await p.locator('#pageAdd').isVisible(),w+'x'+h+' painel Prancheta abre por toque');
 await p.locator('#mobSheetClose').tap();await p.locator('#mobMore').tap();await p.waitForTimeout(300);
 const [d]=await Promise.all([p.waitForEvent('download'),p.locator('#mobMenuSheet button',{hasText:'Backup do projeto'}).tap()]);
 ok(/studio-backup/.test(d.suggestedFilename()),w+'x'+h+' backup pelo menu do celular');
 ok(errs.length===0,w+'x'+h+' sem erros JS',errs);
 if(w===390){await p.evaluate(()=>{studioMobile.close();document.getElementById('mobBar').scrollLeft=0});await p.waitForTimeout(300);await p.screenshot({path:'/tmp/mob-new.png'});}
 await c.close();}
await b.close();console.log(pass,'pass',fail,'fail');process.exit(fail?1:0);})();
