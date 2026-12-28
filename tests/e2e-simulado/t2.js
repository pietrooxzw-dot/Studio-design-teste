const {chromium}=require('playwright');
let pass=0,fail=0;const ok=(c,l,x)=>{c?pass++:fail++;console.log(c?'  PASS':'  FAIL',l,c||x===undefined?'':JSON.stringify(x))};
const U='http://127.0.0.1:8791';
(async()=>{const b=await chromium.launch();
for(const [mode,exp] of [['truncated',{img:0,err:/limite de tokens|parou antes/i}],['fail',{img:0,err:/HTTP 500|provedor|erro/i}],['schema',{img:1,notice:/modo JSON simples/}],['invalid',{img:0,err:/composição retornada não é válida/}]]){
 const p=await b.newPage({viewport:{width:1500,height:950}});await p.goto(U+'/__mode/'+mode);await p.goto(U+'/');await p.waitForTimeout(400);
 await p.evaluate(()=>showDashboardPage('intelligence'));await p.waitForFunction(()=>!document.getElementById('siInput').disabled);
 await p.fill('#siInput','Crie um logo');await p.click('#siSend');await p.waitForTimeout(3500);
 const txt=await p.evaluate(()=>document.getElementById('siMessages').innerText);const img=await p.locator('#siMessages img').count();
 console.log('  ['+mode+']',JSON.stringify(txt.slice(0,300)));
 ok(img===exp.img,mode+': imagem='+exp.img,img);
 if(exp.err)ok(exp.err.test(txt)&&await p.locator('.is-error').count()===1&&await p.getByRole('button',{name:'Abrir no editor'}).count()===0,mode+': erro real exibido, sem sucesso falso, sem botão');
 if(exp.notice)ok(exp.notice.test(txt),mode+': aviso de fallback exibido');
 await p.close();}
await b.close();console.log(pass,'pass',fail,'fail');})();
