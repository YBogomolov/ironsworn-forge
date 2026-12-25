/* Asset mode: the 63.5 x 88.9 mm Ironsworn asset cards. */
'use strict';
const AssetMode=(()=>{
const blank=()=>({id:uid(),type:'Combat Talent',title:'New asset',fields:[],preamble:'',abilities:[{on:true,text:''},{on:false,text:''},{on:false,text:''}],track:null,icon:ICON0(),copies:1});
const START={name:'Big Hunt',backWord:'Big Hunt',backIcon:'lorc/wyvern',paper:'A4',backs:true,credits:true,autoMoves:true,moves:'',cards:[
 {...blank(),type:'Combat Talent',title:'Long sword',preamble:'If you wield a long sword...',icon:{...ICON0(),ref:'delapouite/katana'},track:{kind:'numbers',max:3,cells:4},abilities:[
  {on:true,text:'When you Strike or Clash and score a strong hit, take +1 gauge. When you Strike, you may add +gauge (decide before rolling). If you do, reset your gauge to 0.'},
  {on:false,text:'When you Face Danger +edge by stepping through a monster’s attack, add +1 and take +1 gauge on a hit.'},
  {on:false,text:'When you Clash while your gauge is at +3, reroll any dice.'}]},
 {...blank(),type:'Companion',title:'Palico',fields:['Name'],preamble:'Your Palico has your back, and your lunch.',icon:{...ICON0(),ref:'lorc/cat'},track:{kind:'numbers',max:3,cells:6},abilities:[
  {on:false,text:'**Forager:** When you Resupply by sending your Palico to gather, add +1 and take +1 momentum on a hit.'},
  {on:false,text:'**Plunderer:** When you Secure an Advantage by having your Palico harry a monster, add +1. On a strong hit, also take +1 supply.'},
  {on:false,text:'**Loyal:** When you Endure Harm in the company of your Palico, add +1.'}]}]};
function norm(d){ // accept older or hand-written files
 const n=normDeck(d,START);
 n.autoMoves=n.autoMoves!==false;n.moves=String(n.moves??'');
 n.cards=d.cards.map(c=>{const b=blank();return{...b,...c,id:uid(),type:String(c.type??b.type),title:String(c.title??b.title),preamble:String(c.preamble??''),fields:[...(c.fields||[])].map(String),
  abilities:(c.abilities||[]).map(a=>({on:!!a.on,text:String(a.text??'')})),track:normTrack(c.track),icon:normIcon(c.icon),copies:normCopies(c.copies)}});
 if(!n.cards.length)n.cards=[blank()];
 return n}
function normTrack(t){
 if(t?.kind==='options')return{kind:'options',options:(Array.isArray(t.options)?t.options:[]).map(String).slice(0,4)};
 if(t?.kind!=='numbers')return null;
 const max=Math.round(num(t.max,5,1,8));return{kind:'numbers',max,cells:Math.round(num(t.cells,max+1,2,9))}}

/* ================= Baselines ================= */
const BL={};
function calibrate(){
 const m=(k,font)=>BL[k]=baseline(font);
 m('type','9pt/12pt "Asset Title",Impact,sans-serif');m('title','12pt/14pt "Asset Title",Impact,sans-serif');
 m('track','10pt/12pt "Asset Track","Arial Black",sans-serif');m('opt','8pt/8pt "Asset Track","Arial Black",sans-serif');
 m('word','15.5pt/18pt "Asset Track","Arial Black",sans-serif');m('cat','26pt/23pt "Asset Title",Impact,sans-serif');
 BL.body=(fs,lh)=>{m('b',`${fs}pt/${lh}pt "Asset Text",serif`);return BL.b}}

/* ================= Text markup ================= */
const MOVES=['Face Danger','Secure an Advantage','Gather Information','Heal','Resupply','Make Camp','Undertake a Journey','Reach Your Destination','Compel','Sojourn','Draw the Circle','Forge a Bond','Test Your Bond','Aid Your Ally','Write Your Epilogue','Enter the Fray','Strike','Clash','Turn the Tide','End the Fight','Battle','Companion Endure Harm','Endure Harm','Face Death','Endure Stress','Face Desolation','Out of Supply','Face a Setback','Swear an Iron Vow','Reach a Milestone','Fulfill Your Vow','Forsake Your Vow','Advance','Pay the Price','Ask the Oracle','Check Your Gear'];
let moveRe=null;
function buildMoves(){
 const l=[...MOVES,...String(D.moves||'').split(/[\n,]/).map(s=>s.trim()).filter(Boolean)].sort((a,b)=>b.length-a.length);
 const q=s=>esc(s).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const many=l.filter(s=>/\s/.test(s)).map(q),one=l.filter(s=>!/\s/.test(s)).map(q);
 // A one-word move counts only after a lower-case word or comma, so that "Strike" at the start of a sentence stays roman.
 moveRe=new RegExp(`\\b(?:${many.join('|')})\\b|(?<=[a-z,)*] )(?:${one.join('|')})\\b(?! [A-Z])`,'g')}
function inline(s){
 s=String(s).replace(/(^|[\s(\[“])"/g,'$1“').replace(/"/g,'”').replace(/(^|[\s(\[“])'/g,'$1‘').replace(/'/g,'’');
 s=esc(s);
 return s.split(/(\*\*.+?\*\*|\*.+?\*)/g).map(t=>
  /^\*\*.+\*\*$/.test(t)?`<b>${t.slice(2,-2)}</b>`:/^\*.+\*$/.test(t)?`<em>${t.slice(1,-1)}</em>`:
  D.autoMoves?t.replace(moveRe,'<em>$&</em>'):t).join('')}
const RING='<svg class="dot" viewBox="0 0 1480 1480" style="top:{t}pt;left:{l}pt"><path fill="#231f20" fill-rule="evenodd" d="M740 0a740 740 0 1 0 .1 0ZM740 {r}a{s} {s} 0 1 1-.1 0Z"/></svg>';
function ring(on,left,base){ // Wingdings circle: 1480/2048 em wide, stands on the baseline
 const r=on?0:148,s=740-r;let h=RING.replace('{t}',(base-6.94).toFixed(3)).replace('{l}',left).replace('{r}',r).replaceAll('{s}',s);
 return on?h.replace(/ZM740 0a740.*?Z/,'Z'):h}
function abilityHtml(a,first,base,fs){
 let h='',prevSub=false;
 const lines=String(a.text||'').split('\n').filter(l=>l.trim());if(!lines.length)lines.push('');
 lines.forEach((l,i)=>{let m;const lead=i?'':ring(a.on,.79-13.04+13.04-.75,base);
  if((m=l.match(/^\s*[-•]\s+(.*)/))&&i)h+=`<p class="sub"><span class="dot" style="left:1.2pt">•</span>${inline(m[1])}</p>`,prevSub=true;
  else if((m=l.match(/^\s*o\s+(.*)/))&&i)h+=`<p class="sub circ" style="margin-top:0">${ring(false,1.75,base)}${inline(m[1])}</p>`,prevSub=false;
  else if((m=l.match(/^(.*?):?\s*_{2,}\s*$/)))h+=`<p class="fill">${inline(m[1])}:<i style="top:${(base+2.38).toFixed(2)}pt"></i></p>`,prevSub=false;
  else h+=`<p${i?'':' style="position:static"'}>${inline(l)}</p>`,prevSub=false;
  if(!i)h=`<div class="lead" style="position:absolute;left:0;margin-top:0">${lead}</div>`+h});
 return{html:h,sub:prevSub}}


/* ================= Card rendering ================= */
function trackHtml(t){ // one SVG draws all lines; coordinates are card points
 if(!t)return'';let d='',h='',top,bot;const xs=[],T=(x,w,y,txt,k)=>`<div class="tt ${k}" style="left:${x.toFixed(2)}pt;width:${w.toFixed(2)}pt;top:${(y-BL[k]).toFixed(2)}pt">${esc(txt)}</div>`;
 if(t.kind==='options'){const o=(t.options||[]).filter(s=>s.trim()),n=o.length||1,w=161/n;top=217.19;bot=242.85;
  for(let i=0;i<=n;i++)xs.push(9.5+w*i);
  o.forEach((s,i)=>{const L=wrapOpt(s,w-8);L.forEach((x,j)=>h+=T(9.5+w*i,w,232.85-(L.length-1)*4+j*8,x,'opt'))})}
 else{const n=Math.max(2,Math.min(9,t.cells||6)),max=Math.min(n-1,t.max??n-1),w=161/n;top=220.82;bot=242.5;
  for(let i=0;i<=n;i++)xs.push(9.5+w*i);
  for(let i=0;i<n;i++)if(i<=max)h+=T(9.5+w*i,w,236.2,i?'+'+i:'0','track');else d+=`M${xs[i]} ${bot}L${xs[i+1]} ${top}`}
 d+=`M9 ${top}H171M9 ${bot}H171`+xs.map(x=>`M${x} ${top}V${bot}`).join('');
 return`<svg class="lines" viewBox="0 0 180 252"><path d="${d}" fill="none" stroke="#6d6e71"/></svg>`+h}
const cv=document.createElement('canvas').getContext('2d');
function wrapOpt(s,w){cv.font='80px "Asset Track","Arial Black",sans-serif';const L=[];
 for(const x of s.toUpperCase().split(/\s+/)){const t=L.length?L[L.length-1]+' '+x:x;if(L.length&&(cv.measureText(t).width/10<=w))L[L.length-1]=t;else L.push(x)}
 if(L.length===2){const x=s.toUpperCase().trim().split(/\s+/),m=x.map((_,i)=>[x.slice(0,i).join(' '),x.slice(i).join(' ')]).slice(1),W=a=>Math.max(...a.map(t=>cv.measureText(t).width));return m.sort((a,b)=>W(a)-W(b))[0]}
 return L}
/* Fit steps. The official cards use tracking down to about -0.05 em and leading from 11.52 down to 11.0 pt. */
const STEPS=[[0,11.52,9.6]];
for(const t of[.005,.01,.015,.02])STEPS.push([-t,11.52,9.6]);
STEPS.push([-.02,11.25,9.6],[-.02,11,9.6],[-.03,11,9.6],[-.035,11,9.6],[-.04,11,9.6],[-.05,11,9.6]);const OFFICIAL=STEPS.length;
for(let f=9.4;f>=8;f-=.2)STEPS.push([-.03,+(f*11/9.6).toFixed(2),+f.toFixed(1)]);
function render(c){
 const el=document.createElement('div');el.className='card asset front';
 const nf=c.fields.length,b0=nf?71.16+17.08*(nf-1):52.9,limit=c.track?(c.track.kind==='options'?212:215.5):243.8;
 el.innerHTML=`<div class="bar"></div><div class="type" style="top:${16.38-BL.type}pt">${esc(c.type)}</div><div class="title" style="top:${38.5-BL.title}pt">${esc(c.title).replace(/&#39;/g,'’')}</div>`+
  c.fields.map((f,i)=>`<div style="left:9pt;top:${(54.2+17.08*i-BL.body(9.6,11.52)).toFixed(2)}pt">${inline(f)}:</div><div class="rule" style="left:9pt;width:162pt;top:${57.02+17.08*i}pt"></div>`).join('')+
  `<div class="body"></div>`+trackHtml(c.track)+iconSvg(c.icon,18.36,16.56)+'<div class="edge"></div>';
 $('#lab').append(el);const body=$('.body',el);let step=0,over=0;
 for(;step<STEPS.length;step++){const[t,lh,fs]=STEPS[step],bl=BL.body(fs,lh);
  body.style.cssText=`top:${b0-bl}pt;font-size:${fs}pt;line-height:${lh}pt;letter-spacing:${t}em`;
  let sub=false;
  body.innerHTML=(c.preamble.trim()?`<p class="pre">${inline(c.preamble)}</p>`:'')+c.abilities.map((a,i)=>{const r=abilityHtml(a,!i,bl,fs);const h=`<div class="ab- ${i?'':'first'} ${sub?'x':''}" style="position:relative">${r.html}</div>`;sub=r.sub;return h}).join('');
  const last=b0-bl+body.getBoundingClientRect().height/PT-(lh-bl);over=last-limit;
  if(over<=.05)break}
 // a title that reaches the icon shrinks
 const T=$('.title',el),w=T.getBoundingClientRect().width/PT;if(w>123)T.style.transform=`scaleX(${123/w})`,T.style.transformOrigin='0 0';
 const Y=$('.type',el),yw=Y.getBoundingClientRect().width/PT;if(yw>123)Y.style.transform=`scaleX(${123/yw})`,Y.style.transformOrigin='0 0';
 el.remove();
 el.fit=step>=STEPS.length?{bad:true,lines:Math.ceil(over/9.2)}:{step,fs:STEPS[step][2]};
 return el}
function renderBack(c){
 const el=document.createElement('div');el.className='card asset back';
 let L=[c.type];cv.font='260px "Asset Title",Impact,sans-serif';const w=s=>cv.measureText(s.toUpperCase()).width/10;
 if(w(c.type)>164&&/\s/.test(c.type.trim())){const x=c.type.trim().split(/\s+/),m=x.map((_,i)=>[x.slice(0,i).join(' '),x.slice(i).join(' ')]).slice(1).sort((a,b)=>Math.max(...a.map(w))-Math.max(...b.map(w)));L=m[0]}
 el.innerHTML=`<div class="word" style="top:${64.21-BL.word}pt"><span style="position:static;display:inline-block">${esc(D.backWord)}</span></div><div class="ln" style="left:9pt"></div><div class="ln" style="left:103.41pt"></div>${iconSvg({ref:D.backIcon,...D.backOwn,scale:88},10.69,10.69)}`+
  L.map((s,i)=>`<div class="cat" style="top:${117.13+23.01*i-BL.cat}pt"><span style="position:static;display:inline-block;transform:scale(${Math.min(1,160/w(s))});transform-origin:50% 60%">${esc(s)}</span></div>`).join('')+(D.backBorder===false?'':'<div class="edge"></div><div class="in"></div>');
 cv.font='155px "Asset Track","Arial Black",sans-serif';const ww=cv.measureText(D.backWord.toUpperCase()).width/10;
 if(ww>160)$('.word span',el).style.transform=`scale(${160/ww})`;
 return el}

/* ================= Editor ================= */
function fitText(x){return x.bad?`The text is too long. Remove about ${x.lines} ${x.lines===1?'line':'lines'}.`:x.step===0?'The text fits at the standard spacing.':x.step<OFFICIAL?'The text fits with tighter spacing, as on the dense official cards.':`The text fits at ${x.fs} pt. The official size is 9.6 pt.`}
function form(){
 const c=card(),t=c.track,F=$('#form');
 F.innerHTML=`<div class="two"><label class="f">Title<input type="text" id="cTitle" value="${esc(c.title)}"></label><label class="f">Asset type<input type="text" id="cType" list="types" value="${esc(c.type)}"></label></div>
 <label class="f">Write-in fields, separated by commas<input type="text" id="cFields" value="${esc(c.fields.join(', '))}" placeholder="Name"></label>
 <label class="f">Opening line<input type="text" id="cPre" value="${esc(c.preamble)}" placeholder="If you wield a..."></label>
 <h2>Abilities</h2>
 ${c.abilities.map((a,i)=>`<div class="ab" data-a="${i}"><div class="btns"><label><input type="checkbox" ${a.on?'checked':''}> Marked at the start</label><button data-k="b" title="Bold"><b>B</b></button><button data-k="i" title="Italic"><i>I</i></button><button data-k="-" title="Add a bullet option">• Option</button><button data-k="o" title="Add an option with a circle">○ Option</button><button data-k="_" title="Add a write-in line">Line</button><button data-k="up" aria-label="Move ability up">↑</button><button data-k="x" aria-label="Remove ability">✕</button></div><textarea aria-label="Ability ${i+1}" rows="2">${esc(a.text)}</textarea></div>`).join('')}
 <div class="btns"><button id="abAdd">Add ability</button></div>
 <p class="hint">**Name:** gives bold and *text* gives italic. Start a line with “- ” or “o ” for an option. Move names become italic automatically.</p>
 <h2>Track</h2>
 <div class="two"><label class="f">Kind<select id="tk"><option value="">None</option><option value="numbers">Numbers</option><option value="options">Named states</option></select></label>
 ${t?.kind==='numbers'?`<div class="two"><label class="f">Highest value<input type="number" id="tm" min="1" max="8" value="${t.max}"></label><label class="f">Boxes<input type="number" id="tc" min="2" max="9" value="${t.cells}"></label></div>`:t?.kind==='options'?`<label class="f">States, separated by commas<input type="text" id="to" value="${esc(t.options.join(', '))}"></label>`:''}</div>
 ${t?.kind==='numbers'?'<p class="hint">Boxes above the highest value get a slash, as on the companion cards.</p>':''}`;
 const on=(id,fn)=>{const e=$('#'+id);if(e)e.oninput=()=>{fn(e.value);changed()}};
 const list=v=>v.split(',').map(s=>s.trim()).filter(Boolean);
 on('cTitle',v=>c.title=v);on('cType',v=>c.type=v);on('cPre',v=>c.preamble=v);on('cFields',v=>c.fields=list(v).slice(0,3).map(s=>s.replace(/:$/,'')));
 on('to',v=>t.options=list(v).slice(0,4));
 on('tm',v=>{t.max=Math.max(1,Math.min(8,+v||1));if(t.cells<=t.max){t.cells=t.max+1;$('#tc').value=t.cells}});
 on('tc',v=>{t.cells=Math.max(2,Math.min(9,+v||2));if(t.max>=t.cells){t.max=t.cells-1;$('#tm').value=t.max}});
 $('#tk').value=t?.kind||'';$('#tk').onchange=e=>{c.track=e.target.value==='numbers'?{kind:'numbers',max:5,cells:6}:e.target.value?{kind:'options',options:['Sheathed','Drawn']}:null;commit();form();draw()};
 $('#abAdd').onclick=()=>{c.abilities.push({on:false,text:''});commit();form();draw();$$ta().at(-1).focus()};
 const $$ta=()=>[...F.querySelectorAll('.ab textarea')];
 for(const box of F.querySelectorAll('.ab')){const i=+box.dataset.a,a=c.abilities[i],ta=$('textarea',box);
  const grow=()=>{ta.style.height='auto';ta.style.height=ta.scrollHeight+4+'px'};grow();
  ta.oninput=()=>{a.text=ta.value;grow();changed()};$('input',box).onchange=e=>{a.on=e.target.checked;changed()};
  box.onclick=e=>{const k=e.target.closest('[data-k]')?.dataset.k;if(!k)return;
   if(k==='x'){c.abilities.splice(i,1);commit();form();draw();return}
   if(k==='up'){if(i){c.abilities.splice(i-1,0,c.abilities.splice(i,1)[0]);commit();form();draw()}return}
   const s=ta.selectionStart,z=ta.selectionEnd,v=ta.value,sel=v.slice(s,z);
   const ins=k==='b'?`**${sel||'Name:'}**`:k==='i'?`*${sel||'text'}*`:'\n'+(k==='_'?'Label: ___':k+' '+(sel||'Option'));
   ta.focus();ta.setRangeText(ins,k==='b'||k==='i'?s:sel?s:z,z,'end');ta.dispatchEvent(new Event('input'))}}}

return{
 id:'asset',hash:'assets',name:'Assets',key:'asset-forge-v1',START,norm,blank,calibrate,render,renderBack,fitText,form,before:buildMoves,
 fonts:['Minion Pro','Minion Pro Italic','Minion Pro Bold','Modesto Poster','Modesto Expanded'],
 w:180,h:252,zoom:1.7,
 sub:c=>c.type,
 add:[['New card',()=>({...blank(),type:card().type})]],
 templates:ASSET_TEMPLATES,fromTemplate:t=>({...blank(),...structuredClone(t),official:true}),
 templateSub:t=>t.type,templateHint:'Search the 78 official assets',
 iconHint:'axe',
 chips:['sword','bow','hammer','lance','axe','shield','gun','horn','dragon','dinosaur','claw','fang','wing','feather','trap','bomb','potion','meat','mushroom','insect','armor','camp'],
 optionsHtml:()=>`<br><label><input type="checkbox" id="oM" ${D.autoMoves?'checked':''}> Make move names italic automatically</label>
 <label class="f" style="margin-top:10px">Your own move names, separated by commas<input type="text" id="oX" value="${esc(D.moves)}" placeholder="Track the Quarry, Carve"></label>`,
 optionsWire(){$('#oX').oninput=e=>{D.moves=e.target.value;changed()};$('#oM').onchange=e=>{D.autoMoves=e.target.checked;changed()}},
 merge(n){ // the added cards can need the move names of their own deck
  const l=[D.moves,n.moves].flatMap(s=>s.split(/[\n,]/)).map(s=>s.trim()).filter(Boolean);D.moves=[...new Set(l)].join(', ')},
 creditOfficial:'Includes text from Ironsworn Assets by Shawn Tomkin, tomkinpress.com, CC BY 4.0, with possible changes.',
 creditLayout:'Card layout after Ironsworn Assets by Shawn Tomkin, CC BY 4.0.',
 creditBottom:()=>D.paper==='A4'?'18pt':'5pt',
 cols:3,rows:3,gap:0,
 marks(W,H,ox,oy){const l=(x1,y1,x2,y2)=>`<path d="M${x1} ${y1}L${x2} ${y2}"/>`;let g='';
  for(let i=0;i<4;i++){const x=ox+180*i,y=oy+252*i;g+=l(x,0,x,oy)+l(x,H-oy,x,H)+l(0,y,ox,y)+l(W-ox,y,W,y)}return g},
 markStyle:'stroke="#636466" stroke-width=".7" stroke-dasharray="2.1 1.4"'}
})();
