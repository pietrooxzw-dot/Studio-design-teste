// Texto em curvas com os contornos reais das fontes (sem IA). Precisa do server.cjs (porta 8791).
// Os casos de fontes do sistema dependem das fontes instaladas na máquina que roda o teste.
const {chromium}=require('playwright');const fs=require('fs'),zlib=require('zlib'),cp=require('child_process'),os=require('os'),path=require('path');
let pass=0,fail=0;const ok=(c,l,x)=>{c?pass++:fail++;console.log(c?'  PASS':'  FAIL',l,c&&x===undefined?'':x===undefined?'':JSON.stringify(x))};
const U='http://127.0.0.1:8791/';
const file=n=>cp.execFileSync('fc-match',['-f','%{file}',n]).toString();
// TTF -> WOFF 1.0 (para testar o formato com uma fonte de verdade)
function woff(ttf){const n=ttf.readUInt16BE(4),head=Buffer.alloc(44),dir=Buffer.alloc(n*20),parts=[];let at=44+n*20,sfnt=12+n*16;
 for(let i=0;i<n;i++){const e=12+i*16,off=ttf.readUInt32BE(e+8),len=ttf.readUInt32BE(e+12),raw=ttf.subarray(off,off+len),z=zlib.deflateSync(raw),data=z.length<len?z:raw,pad=(4-data.length%4)%4;
  ttf.copy(dir,i*20,e,e+4);dir.writeUInt32BE(at,i*20+4);dir.writeUInt32BE(data.length,i*20+8);dir.writeUInt32BE(len,i*20+12);ttf.copy(dir,i*20+16,e+4,e+8);parts.push(data,Buffer.alloc(pad));at+=data.length+pad;sfnt+=(len+3)&~3;}
 head.write('wOFF');ttf.copy(head,4,0,4);head.writeUInt32BE(at,8);head.writeUInt16BE(n,12);head.writeUInt32BE(sfnt,16);return Buffer.concat([head,dir,...parts]);}

// compara o desenho da prancheta antes e depois, tolerando 1 px nas bordas
const COMPARE=async o=>{
 getOrderedShapes().forEach(s=>s.remove());selectShape(null);
 const s=createShape(Object.assign({type:'text',color:'#000000',width:'auto',height:'auto',left:'400px',top:'400px'},o));
 if(o.rotation){s.dataset.rotation=o.rotation;s.style.setProperty('--rotation',o.rotation+'deg')}
 if(o.textMode){s.style.width='600px';s.style.height='300px';s.dataset.textGeom=JSON.stringify({closed:false,nodes:[{x:0,y:.8,o:[.3,-.8]},{x:1,y:.8,i:[-.3,-.8]}]})}
 applyAllTextStyles(s);await document.fonts.ready;await new Promise(r=>setTimeout(r,250));selectShape(s);recordHistory();
 const draw=async()=>{const img=await loadImageElement('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(await embedExternalImages(createSVG())));await new Promise(r=>setTimeout(r,150));const W=parseInt(canvas.dataset.artboardWidth||canvas.clientWidth),H=parseInt(canvas.dataset.artboardHeight||canvas.clientHeight);const g=new OffscreenCanvas(W,H).getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,W,H);g.drawImage(img,0,0,W,H);return g.getImageData(0,0,W,H)};
 const a=await draw();let done=false;const run=convertTextToOutlines(s).then(()=>done=true);for(let i=0;i<300&&!done&&!document.querySelector('.studio-dialog');i++)await new Promise(r=>setTimeout(r,100));
 const made=getOrderedShapes();if(!made.length||made[0].dataset.type!=='path'){const d=document.querySelector('.studio-dialog');const t=d?d.innerText:'';const x=document.querySelector('.studio-dialog-cancel,.studio-dialog-confirm');if(x)x.click();await run;return{err:t||'não converteu'}}
 const z=await draw(),W=a.width,D=(d,i)=>d.data[i*4+1]<128;let ink=0,far=0;
 for(let i=W+1;i<a.data.length/4-W-1;i++){if(D(a,i))ink++;if(D(a,i)!==D(z,i)){const v=D(a,i);if(![-1,1,-W,W,-W-1,-W+1,W-1,W+1].some(k=>D(z,i+k)===v))far++}}
 return{ink,far:+(far/Math.max(1,ink)*100).toFixed(2),n:made.length}};
const faithful=r=>!r.err&&r.ink>200&&r.far<0.5;

(async()=>{const b=await chromium.launch();const errs=[];
const open=async(opts={},init)=>{const c=await b.newContext(Object.assign({viewport:{width:1366,height:768}},opts));if(init)await c.addInitScript(init);const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(U);await p.waitForFunction(()=>window.StudioFonts&&window.StudioSafety);await p.evaluate(()=>StudioFonts.ready);await p.evaluate(()=>StudioSafety.ready);await p.evaluate(()=>{openStudioEditor();logoPreview.style.display='none'});return[c,p]};

console.log('Fontes do sistema');let[c,p]=await open();await c.grantPermissions(['local-fonts']);
const PT='Ação ÇÃO é ü — “aspas” @#&%€';
for(const [nome,o] of [
 ['TrueType, acentos e símbolos',{fontFamily:'Liberation Sans',fontSize:'48',text:PT}],
 ['OTF (CFF) com sublinhado',{fontFamily:'TeX Gyre Pagella',fontSize:'80',underline:'true',text:'Pão & Açaí'}],
 ['variável com peso e espaçamento',{fontFamily:'Lora',fontSize:'72',fontWeight:'700',letterSpacing:'6',text:'Coração'}],
 ['variável com tamanho óptico',{fontFamily:'DM Sans',fontSize:'48',textAlign:'left',text:'ig 123 # @\nMaçã não'}],
 ['rotação',{fontFamily:'Inter',fontSize:'56',rotation:'33',text:'Rotação'}],
 ['tamanho pequeno',{fontFamily:'Liberation Serif',fontSize:'18',text:'Pequeno, mas fiel: ãõç'}],
 ['tamanho grande',{fontFamily:'Poppins',fontSize:'200',text:'Áç'}],
 ['texto em caminho',{fontFamily:'Liberation Sans',fontSize:'36',textMode:'path',text:'Texto em arco à mão'}],
 ['texto grande, várias linhas',{fontFamily:'Liberation Sans',fontSize:'20',text:Array(8).fill('Programação em português é fácil').join('\n')}],
]){const r=await p.evaluate(COMPARE,o);ok(faithful(r),nome,r)}

console.log('Nós, desfazer, exportação e persistência');
await p.evaluate(COMPARE,{fontFamily:'Liberation Sans',fontSize:'120',text:'oã'});
const snap=()=>p.evaluate(()=>getOrderedShapes().map(s=>s.dataset.type+':'+(s.dataset.path||s.dataset.text)).join('|'));
const curves=await snap();await p.click('#undoButton');await p.waitForTimeout(400);
ok(await p.evaluate(()=>getOrderedShapes().length===1&&getOrderedShapes()[0].dataset.type==='text'&&getOrderedShapes()[0].dataset.text==='oã'),'um desfazer devolve o texto editável');
await p.click('#redoButton');await p.waitForTimeout(400);ok(await snap()===curves,'refazer devolve as mesmas curvas');
// arrasta um nó do furo do "o" (contorno secundário)
await p.evaluate(()=>{const s=getOrderedShapes()[0];selectShape(s);enterVectorEdit(s)});
const sub=await p.evaluate(()=>parsePath(getOrderedShapes()[0]).sub.length);ok(sub===1,'furo da letra é um contorno editável',sub);
const dot=p.locator('[data-kind="subnode"]').first(),bx=await dot.boundingBox();
const before=await p.evaluate(()=>getOrderedShapes()[0].dataset.path);
await p.mouse.move(bx.x+bx.width/2,bx.y+bx.height/2);await p.mouse.down();await p.mouse.move(bx.x+14,bx.y+14,{steps:5});await p.mouse.up();
await p.evaluate(()=>exitVectorEdit());const edited=await p.evaluate(()=>getOrderedShapes()[0].dataset.path);ok(edited!==before,'nó do furo pode ser arrastado');
const o=await p.evaluate(()=>{const s=getOrderedShapes()[0],q=parsePath(s);return{sub:(q.sub||[]).length,rule:s.dataset.fillRule}});ok(o.sub===1&&o.rule==='nonzero','edição mantém o furo',o);
const svg=await p.evaluate(()=>createSVG());ok(!/<text/.test(svg)&&/<path[^>]+fill-rule="nonzero"/.test(svg)&&/ C /.test(svg.replace(/([MCLZ])/g,' $1 ')),'SVG exporta caminhos vetoriais, sem texto');
const pdf=await p.evaluate(async()=>{const r=await produceExport({format:'pdf',scale:1,scope:'page',background:'color',bgColor:'#ffffff',padding:0,quality:92});return{size:r.blob.size,head:await r.blob.slice(0,5).text(),text:/<text/.test(r.svg)}});ok(pdf.head==='%PDF-'&&pdf.size>1000&&!pdf.text,'PDF gerado a partir das curvas (o PDF do Studio ainda é imagem)',pdf);
const saved=await snap();await p.click('#saveProject');await p.fill('.studio-dialog input','Curvas');await p.locator('.studio-dialog-confirm').click();await p.waitForTimeout(900);
await p.reload();await p.waitForFunction(()=>window.StudioSafety);await p.evaluate(()=>StudioSafety.ready);await p.waitForTimeout(900);const d=p.locator('.studio-dialog-cancel');if(await d.count())await d.first().click();await p.evaluate(()=>openStudioEditor());await p.waitForTimeout(500);
const again=await p.evaluate(()=>({t:getOrderedShapes().map(s=>s.dataset.type+':'+(s.dataset.path||s.dataset.text)).join('|'),r:getOrderedShapes()[0]&&getOrderedShapes()[0].dataset.fillRule}));
ok(again.t===saved&&again.r==='nonzero','salvar e reabrir preserva os nós',again.r);
// projeto antigo: caminho sem fill-rule continua par-ímpar
const old=await p.evaluate(()=>{const s=createPathShapeFromPixels({closed:true,nodes:[{x:10,y:10},{x:90,y:10},{x:90,y:90}]},{color:'#000000',silent:true});renderPathShape(s);return{rule:s.dataset.fillRule||null,drawn:s.querySelector('path').getAttribute('fill-rule')}});
ok(old.rule===null&&old.drawn==='evenodd','caminhos de projetos antigos não mudam',old);
await c.close();

console.log('Fontes importadas, sem acesso às fontes do sistema (como no Android)');
[c,p]=await open({viewport:{width:390,height:844},isMobile:true,hasTouch:true},()=>{delete window.queryLocalFonts;Object.defineProperty(window,'queryLocalFonts',{value:undefined})});
ok(await p.evaluate(()=>!window.queryLocalFonts),'ambiente sem queryLocalFonts');
const imports=[['TTF','Lora.ttf',fs.readFileSync(file('Lora:style=Regular'))],['OTF','Pagella.otf',fs.readFileSync(file('TeX Gyre Pagella:style=Regular'))],['WOFF','Caladea.woff',woff(fs.readFileSync(file('Caladea:style=Regular')))]];
for(const [tipo,nome,buf] of imports){
 const fam=await p.evaluate(async([n,d])=>{const bytes=Uint8Array.from(atob(d),x=>x.charCodeAt(0));const before=StudioFonts.list().map(f=>f.family);await StudioFonts.importFiles([new File([bytes],n)]);return StudioFonts.list().map(f=>f.family).find(f=>!before.includes(f))},[nome,buf.toString('base64')]);
 const r=fam?await p.evaluate(COMPARE,{fontFamily:fam,fontSize:'48',text:'Açúcar é bom'}):{err:'não importou'};ok(faithful(r),tipo+' importada vira curvas fiéis',Object.assign({fam},r))}
const keep=await p.evaluate(()=>createSVG());await p.evaluate(async()=>{for(const f of StudioFonts.list())await StudioFonts.remove(f.id)});
const gone=await p.evaluate(()=>({fonts:StudioFonts.list().length,svg:createSVG()}));ok(gone.fonts===0&&gone.svg===keep,'remover a fonte depois não altera as curvas');
let r=await p.evaluate(COMPARE,{fontFamily:'Lora',fontSize:'48',text:'sem acesso'});ok(/não tem acesso ao arquivo/.test(r.err||''),'sem o arquivo da fonte: explica e não converte',r.err);
ok(await p.evaluate(()=>getOrderedShapes()[0].dataset.type==='text'),'o texto permanece intacto');
ok(await p.locator('#textToOutlines').count()===1,'o botão continua sendo o mesmo, sem ferramenta duplicada');
await c.close();

console.log('Erros seguros');[c,p]=await open();await c.grantPermissions(['local-fonts']);
r=await p.evaluate(COMPARE,{fontFamily:'Liberation Sans',fontSize:'48',text:'Oi 😀'});ok(/não tem o desenho de/.test(r.err||'')&&await p.evaluate(()=>getOrderedShapes()[0].dataset.type==='text'),'caractere sem desenho: avisa e não altera',r.err);
await c.close();
ok(errs.length===0,'sem erros de JavaScript',errs.slice(0,3));
await b.close();console.log(`\n${pass} PASS, ${fail} FAIL`);process.exit(fail?1:0)})();
