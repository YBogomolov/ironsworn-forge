/* The app that all modes share: decks, history, fonts, icons, editor frame, files and print.
   A mode (mode-*.js) supplies the card format: data model, rendering, form and sheet layout. */
'use strict';
/* ================= Modes ================= */
const MODES=[AssetMode,DelveMode,StarMode,IslesMode];
let M,D,cur=0,hist=[],hp=0,ht;                  // the active mode, its deck, the selected card and the history
const card=()=>D.cards[cur];
function load(m){
 M=m;
 if(!m.session){let d;try{d=m.norm(JSON.parse(localStorage.getItem(m.key)))}catch{d=m.norm(structuredClone(m.START))}m.session={D:d,cur:0,hist:[JSON.stringify(d)],hp:0}}
 ({D,cur,hist,hp}=m.session);
 document.body.dataset.mode=m.id;
 for(const a of document.querySelectorAll('#modes a'))a.hash==='#'+m.hash?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current');
 $('#qI').value=$('#qT').value='';$('#qI').placeholder=`Search game-icons.net, for example: ${m.iconHint}`;$('#qT').placeholder=m.templateHint;
 if(m.types)$('#types').innerHTML=m.types.map(t=>`<option>${t}`).join('');
 $('#chips').innerHTML=m.chips.map(c=>`<button>${c}</button>`).join('');
 document.title=`${m.name} · Ironsworn Forge`;
 try{localStorage.setItem('ironsworn-forge-mode',m.id)}catch{}}
function setMode(m){
 if(m===M)return;
 commit();M.session={D,cur,hist,hp};
 for(const d of document.querySelectorAll('dialog[open]'))d.close();
 load(m);fontBar();all();loadSubs()}
const fromHash=()=>MODES.find(m=>'#'+m.hash===location.hash);
addEventListener('hashchange',()=>{const m=fromHash();if(m)setMode(m)});

/* ================= History and storage ================= */
function store(){try{localStorage.setItem(M.key,JSON.stringify(D))}catch{$('#fit').textContent='The browser storage is full. Use Save deck.'}}
function commit(){clearTimeout(ht);const j=JSON.stringify(D);if(j!==hist[hp]){hist=hist.slice(Math.max(0,hp-80),hp+1);hist.push(j);hp=hist.length-1}store();hb()}
function changed(){draw();clearTimeout(ht);ht=setTimeout(commit,500)}
function hb(){$('#undo').disabled=hp<1;$('#redo').disabled=hp>=hist.length-1}
function go(n){commit();hp=Math.min(hist.length-1,Math.max(0,hp+n));D=JSON.parse(hist[hp]);cur=Math.min(cur,D.cards.length-1);store();all()}
$('#undo').onclick=()=>go(-1);$('#redo').onclick=()=>go(1);

/* ================= Fonts ================= */
const FONTS=[
 ['Asset Text',{},'Minion Pro',['MinionPro-Regular','Minion Pro','Minion Pro Regular'],/minion.*pro(?!.*(bold|it|semi|med|cond|disp|capt|subh))/i],
 ['Asset Text',{style:'italic'},'Minion Pro Italic',['MinionPro-It','Minion Pro Italic'],/minion.*pro.*it(?!.*bold)/i],
 ['Asset Text',{weight:'700'},'Minion Pro Bold',['MinionPro-Bold','Minion Pro Bold'],/minion.*pro.*bold(?!.*(it|cond|disp|capt|subh))/i],
 ['Asset Title',{},'Modesto Poster',['ModestoPoster-Regular','Modesto Poster','Modesto Poster Regular'],/modesto.*poster/i],
 ['Asset Track',{},'Modesto Expanded',['ModestoExpanded-Regular','Modesto Expanded Regular','Modesto Expanded'],/modesto.*expanded/i],
 ['Star Text',{},'Proxima Nova Condensed',['ProximaNovaCond-Regular','ProximaNovaCondensed-Regular','Proxima Nova Cond Regular','Proxima Nova Condensed Regular','Proxima Nova Condensed','Proxima Nova Cond'],/proxima.*cond(?!.*(bold|bld|it|semi|light|thin|med|black))/i,'9pt "Star Text Sub"'],
 ['Star Text',{style:'italic'},'Proxima Nova Condensed Italic',['ProximaNovaCond-RegularIt','ProximaNovaCondensed-RegularItalic','Proxima Nova Cond Regular It','Proxima Nova Cond It','Proxima Nova Condensed Italic'],/proxima.*cond(?!.*(bold|bld|semi|light|thin|med|black)).*it/i,'italic 9pt "Star Text Sub"'],
 ['Star Text',{weight:'700'},'Proxima Nova Condensed Bold',['ProximaNovaCond-Bold','ProximaNovaCondensed-Bold','Proxima Nova Cond Bold','Proxima Nova Condensed Bold'],/proxima.*cond.*bold(?!.*it)(?<!semi.?bold)/i,'bold 9pt "Star Text Sub"'],
 ['Star Title',{},'Poster Gothic Round Heavy',['PosterGothicRoundATF-Heavy','Poster Gothic Round ATF Heavy'],/poster.*gothic.*round(?!.*cond).*heavy/i,'9pt "Star Title Sub"'],
 ['Star Label',{},'Poster Gothic Round Bold',['PosterGothicRoundATF-Bold','Poster Gothic Round ATF Bold'],/poster.*gothic.*round(?!.*cond).*bold/i,'9pt "Star Label Sub"']];
const FKEY=SHARED+'-font-';let missing=[];
async function loadFonts(){
 const miss=[];
 for(const [fam,desc,label,loc] of FONTS){
  let ok=false;const srcs=[];
  try{const s=localStorage.getItem(FKEY+label);if(s)srcs.push(`url(${s})`)}catch{}
  srcs.push(...loc.map(l=>`local("${l}")`));
  for(const s of srcs){try{const f=new FontFace(fam,s,desc);await f.load();document.fonts.add(f);ok=true;break}catch{}}
  if(!ok)miss.push(label)}
 missing=miss;for(const m of MODES)m.calibrate();fontBar();all();await loadSubs()}
async function loadSubs(){ // the free substitutes of the missing fonts, only for the mode that uses them. Then measure and draw again
 const need=FONTS.filter(f=>f[5]&&missing.includes(f[2])&&M.fonts.includes(f[2])&&!document.fonts.check(f[5]));if(!need.length)return;
 const m=M;await Promise.race([Promise.allSettled(need.map(f=>document.fonts.load(f[5]))),new Promise(r=>setTimeout(r,8000))]);
 if(M===m){m.calibrate();if($('#stage .back'))showBack();else draw()}}
function fontBar(){ // each mode asks only for the fonts that its cards use
 const miss=missing.filter(l=>M.fonts.includes(l));
 const b=$('#fontbar');b.hidden=!miss.length;
 if(miss.length&&miss.every(l=>FONTS.find(f=>f[2]===l)[5])){
  b.innerHTML=`<b>Fonts not found: ${esc(miss.join(', '))}.</b> The cards use similar free fonts instead. For an exact match, install the fonts and reload, or <button>Load the font files</button>`;
  $('button',b).onclick=()=>$('#fontFile').click()}
 else if(miss.length){const only=miss.length===1&&miss[0]==='Minion Pro Bold';
  b.innerHTML=only?`<b>Minion Pro Bold is not installed.</b> The browser thickens the regular style for ability names. For an exact match, install the bold style and reload, or <button>Load the font file</button>`
   :`<b>Fonts not found: ${esc(miss.join(', '))}.</b> Use Chrome or Edge, because Safari hides the fonts that you install. As an alternative, <button>Load the font files</button>`;
  $('button',b).onclick=()=>$('#fontFile').click()}}
$('#fontFile').onchange=async e=>{
 const no=[];
 for(const f of e.target.files){const m=FONTS.find(x=>x[4].test(f.name.replace(/\.\w+$/,'')));
  if(!m){no.push(f.name);continue}
  const u=await new Promise(r=>{const q=new FileReader;q.onload=()=>r(q.result);q.readAsDataURL(f)});
  try{localStorage.setItem(FKEY+m[2],u)}catch{no.push(f.name+' (too large to keep)')}}
 e.target.value='';await loadFonts();
 if(no.length){$('#fontbar').hidden=false;$('#fontbar').append(' Not used: '+no.join(', ')+'.')}};
/* The distance from the top of a line box to its baseline differs per font file. Measure it, so that baselines land exactly. */
function baseline(font){const d=document.createElement('div');d.style.cssText=`position:absolute;font:${font};white-space:nowrap;text-rendering:geometricPrecision`;
 d.innerHTML='H<span style="display:inline-block;width:1px;height:0"></span>';$('#lab').append(d);
 const y=($('span',d).getBoundingClientRect().bottom-d.getBoundingClientRect().top)/PT;d.remove();return y}

/* ================= game-icons.net ================= */
/* The icons come from the official library of game-icons.net, github.com/game-icons/icons, through the public jsDelivr API.
   (The game-icons.net site itself does not let other sites read its files.) The index loads at the first search.
   A card stores only "author/name". The browser keeps the shapes of the icons that you use, so a deck also works offline later. */
const LIB={index:'https://data.jsdelivr.com/v1/packages/gh/game-icons/icons@master?structure=flat',file:r=>`https://cdn.jsdelivr.net/gh/game-icons/icons@master/${r}.svg`};
const REF=/^[a-z0-9-]+\/[a-z0-9-]+$/, ICACHE='ironsworn-forge-icons';
let SHAPES=new Map;                             // "author/name" -> path data
try{for(const[r,d]of Object.entries(JSON.parse(localStorage.getItem(ICACHE))||{}))if(typeof d==='string')SHAPES.set(r,d)}catch{}
const pending=new Map;
function loadShape(r){ // gives false if the icon did not load
 if(SHAPES.has(r))return Promise.resolve(true);
 if(!REF.test(r))return Promise.resolve(false);
 if(!pending.has(r))pending.set(r,(async()=>{
  try{const q=await fetch(LIB.file(r));if(!q.ok)return false;
   const d=[...parseSvg(await q.text()).querySelectorAll('path[fill="#fff"]')].map(e=>e.getAttribute('d')).join('');
   if(!d)return false;
   SHAPES.set(r,d);try{localStorage.setItem(ICACHE,JSON.stringify(Object.fromEntries(SHAPES)))}catch{}
   return true}catch{return false}finally{pending.delete(r)}})());
 return pending.get(r)}
const deckRefs=()=>[...new Set([...D.cards.filter(c=>!c.icon.data).map(c=>c.icon.ref),D.backOwn?'':D.backIcon])].filter(Boolean);
async function loadDeckIcons(){ // draws again if an icon arrived; gives the icons that did not load
 const refs=deckRefs(),fresh=refs.some(r=>!SHAPES.has(r));if(!fresh)return[];
 const ok=await Promise.all(refs.map(loadShape));
 if($('#stage .back'))showBack();else draw();
 return refs.filter((r,i)=>!ok[i])}
let INDEX=null,indexJob=null;                   // [[author, name], ...]
function loadIndex(){return indexJob??=(async()=>{
 try{const q=await fetch(LIB.index);if(!q.ok)throw Error();
  // "badges" has no named author, and the licence needs one
  INDEX=(await q.json()).files.map(f=>f.name.match(/^\/([a-z0-9-]+)\/([a-z0-9-]+)\.svg$/)).filter(m=>m&&m[1]!=='badges').map(m=>[m[1],m[2]]);return true}
 catch{indexJob=null;return false}})()}
function searchIcons(q){ // each word must occur in the name or the author; complete words come first
 const w=q.toLowerCase().split(/[\s-]+/).filter(Boolean);if(!w.length)return[];
 const rank=([a,n])=>{const p=n.split('-');return w.every(x=>p.includes(x))?p.length:w.every(x=>p.some(y=>y.startsWith(x)))?20+p.length:w.every(x=>n.includes(x))?40:60};
 return INDEX.filter(([a,n])=>w.every(x=>n.includes(x)||a.includes(x))).map(e=>[rank(e),e]).sort((x,y)=>x[0]-y[0]||(x[1][1]<y[1][1]?-1:1)).map(x=>x[1])}

/* ================= Icons ================= */
let cid=0;
function iconInner(ic){
 if(ic.data){const b=ic.fit,im=`<image href="${esc(ic.data)}" width="512" height="512"/>`;
  return b?`<g transform="translate(256 256) scale(${b[2]}) translate(${-b[0]} ${-b[1]})">${im}</g>`:im}
 const d=SHAPES.get(ic.ref);return d?`<path fill="#fff" d="${esc(d)}"/>`:''}
function iconSvg(ic,outer,inner){ // radii in points; no white ring when the two are equal
 const id='c'+(++cid),k=inner*2/512*(ic.scale??80)/100;
 return`<svg class="icon" viewBox="${-outer} ${-outer} ${outer*2} ${outer*2}"><clipPath id="${id}"><circle r="${inner}"/></clipPath>${outer>inner?`<circle r="${outer}" fill="#fff"/>`:''}<circle r="${inner}" fill="#414042"/><g clip-path="url(#${id})"><g transform="translate(${(ic.x||0)*inner/50} ${(ic.y||0)*inner/50}) rotate(${ic.rot||0}) scale(${ic.flip?-k:k} ${k}) translate(-256 -256)">${iconInner(ic)}</g></g></svg>`}

/* ================= Editor frame ================= */
function show(el){const z=M.zoom,box=document.createElement('div');box.style.cssText=`width:${M.w*z}pt;height:${M.h*z}pt;position:relative`;
 el.style.transform=`scale(${z})`;el.style.transformOrigin='0 0';box.append(el);$('#stage').replaceChildren(box)}
function draw(){
 M.before?.();const c=card(),el=M.render(c),x=el.fit,f=$('#fit');show(el);
 f.className=x.bad?'bad':'';f.textContent=M.fitText(x,c);
 const r=$(`#deck .row:nth-child(${cur+1})`);
 if(r){$('b',r).textContent=c.title||'Untitled';const s=$('span',r);s.textContent=x.bad?'Text too long':M.sub(c);s.className=x.bad?'bad':''}}
function showBack(){show(M.renderBack(card()));$('#fit').className='';$('#fit').textContent='This is the back of the card.'}
function deckUi(){
 const p=$('#deck');p.innerHTML=D.cards.map((c,i)=>`<div class="row ${i===cur?'on':''}"><button data-i="${i}" ${i===cur?'aria-current="true"':''}><b>${esc(c.title||'Untitled')}</b><span>${esc(M.sub(c))}</span></button><input type="number" min="0" max="99" value="${c.copies}" data-n="${i}" aria-label="Copies of ${esc(c.title)}" title="Copies to print"></div>`).join('')+
  `<div class="btns">${M.add.map(([l],i)=>`<button data-add="${i}">${l}</button>`).join('')}<button id="tpl">From official</button><button id="dup">Duplicate</button><button id="mvU" aria-label="Move card up">↑</button><button id="mvD" aria-label="Move card down">↓</button><button id="del">Delete</button></div>`;
 p.onclick=e=>{const b=e.target.closest('[data-i]');if(b){commit();cur=+b.dataset.i;all()}};
 p.oninput=e=>{if(e.target.dataset.n!=null){D.cards[e.target.dataset.n].copies=Math.max(0,Math.min(99,+e.target.value||0));changed();deckInfo()}};
 const ins=c=>{D.cards.splice(cur+1,0,c);cur++;commit();all();$('#cTitle').select()};
 for(const b of p.querySelectorAll('[data-add]'))b.onclick=()=>ins(M.add[b.dataset.add][1]());$('#dup').onclick=()=>ins({...structuredClone(card()),id:uid()});
 $('#tpl').onclick=()=>{$('#dlgT').showModal();listT()};
 const mv=n=>{const j=cur+n;if(j<0||j>=D.cards.length)return;[D.cards[cur],D.cards[j]]=[D.cards[j],D.cards[cur]];cur=j;commit();all()};
 $('#mvU').onclick=()=>mv(-1);$('#mvD').onclick=()=>mv(1);
 $('#del').onclick=()=>{D.cards.splice(cur,1);if(!D.cards.length)D.cards=[M.blank()];cur=Math.max(0,cur-1);commit();all();$('#fit').textContent='Card deleted. Use Undo to get it back.'};
 deckUi.ins=ins}
function iconUi(){
 const ic=card().icon,u=$('#iconUi');
 u.innerHTML=`<h2>Icon</h2><div class="btns" style="margin-bottom:8px"><button id="pick">Choose icon</button><button id="flip">Flip</button><button id="ireset">Reset position</button></div>`+
  (ic.src?`<label class="f">Style<select id="ist">${Object.entries(STYLES).map(([k,l])=>`<option value="${k}" ${k===ic.style?'selected':''}>${l}</option>`).join('')}</select></label>`:'')+
  [['scale','Size',30,160],['x','Left/right',-50,50],['y','Up/down',-50,50],['rot','Rotate',-180,180]].map(([k,l,a,b])=>`<label class="sl">${l}<input type="range" min="${a}" max="${b}" value="${ic[k]}" data-k="${k}"><output>${ic[k]}${k==='rot'?'°':k==='scale'?'%':''}</output></label>`).join('');
 const st=$('#ist');if(st)st.onchange=async()=>{ic.style=st.value;Object.assign(ic,await bake(ic));commit();draw()};
 u.oninput=e=>{const k=e.target.dataset.k;if(!k)return;ic[k]=+e.target.value;e.target.nextElementSibling.value=ic[k]+(k==='rot'?'°':k==='scale'?'%':'');changed()};
 $('#pick').onclick=()=>openIcons('card');$('#flip').onclick=()=>{ic.flip=!ic.flip;changed()};
 $('#ireset').onclick=()=>{Object.assign(ic,{scale:80,x:0,y:0,rot:0,flip:false});commit();iconUi();draw()}}
function deckInfo(){const n=D.cards.reduce((a,c)=>a+c.copies,0),s=Math.ceil(n/(M.cols*M.rows)),mm=v=>Math.round(v/72*25.4),e=$('#count');
 if(e)e.textContent=`${n} ${n===1?'card':'cards'}, ${s} ${s===1?'sheet':'sheets'} of paper. Each card is ${mm(M.w)} × ${mm(M.h)} mm.`}
function deckOpts(){
 const u=$('#deckUi');u.innerHTML=`<h2>Deck and print</h2><div class="two"><label class="f">Paper<select id="oP"><option>A4</option><option>Letter</option></select></label><label class="f">Word on the back<input type="text" id="oW" value="${esc(D.backWord)}"></label></div>
 <div class="btns" style="margin-bottom:8px"><button id="oI">Choose back icon</button><button id="oS">Show the back</button></div>
 <label><input type="checkbox" id="oB" ${D.backs?'checked':''}> Print card backs (two-sided, flip on the long edge)</label><br>
 <label><input type="checkbox" id="oE" ${D.backBorder===false?'':'checked'}> Print borders and cut marks on the backs</label><br>
 <label><input type="checkbox" id="oC" ${D.credits?'checked':''}> Print credits in the sheet margin</label>${M.optionsHtml?.()??''}<p class="hint" id="count"></p>`;
 $('#oP').value=D.paper;$('#oP').onchange=e=>{D.paper=e.target.value;changed()};
 $('#oW').oninput=e=>{D.backWord=e.target.value;changed();showBack()};$('#oW').onfocus=showBack;$('#oW').onblur=draw;
 $('#oB').onchange=e=>{D.backs=e.target.checked;changed()};$('#oE').onchange=e=>{D.backBorder=e.target.checked;changed();showBack()};$('#oC').onchange=e=>{D.credits=e.target.checked;changed()};
 $('#oI').onclick=()=>openIcons('back');$('#oS').onclick=e=>{if($('#stage .back'))draw();else showBack()};M.optionsWire?.();deckInfo()}
function all(){$('#deckName').value=D.name;deckUi();M.form();iconUi();deckOpts();draw();hb();loadDeckIcons()}
$('#deckName').oninput=e=>{D.name=e.target.value;changed()};

/* ================= Icon library and templates ================= */
let target='card',searchTimer;
$('#chips').onclick=e=>{if(e.target.tagName==='BUTTON'){$('#qI').value=e.target.textContent;listI()}};
function openIcons(t){target=t;readMine();$('#msgI').textContent='';$('#dlgI').showModal();listI();$('#qI').focus()}
async function listI(max=120){
 const q=$('#qI').value.trim(),L=$('#dlgI .list'),words=q.toLowerCase().split(/[\s-]+/).filter(Boolean);
 let r=[],note='';
 if(!q)note='Type a word or click a subject to search the icons of game-icons.net.';
 else{if(!INDEX){L.innerHTML='<p class="note">The search loads.</p>';const ok=await loadIndex();if($('#qI').value.trim()!==q)return; // a newer search took over
   if(!ok)note='The connection to the icon library failed. Search again to try again. You can still use your own icons.'}
  if(INDEX){r=searchIcons(q);if(!r.length)note='No icon matches. Try a shorter word, or add your own icons.'}}
 const own=MINE.map((m,i)=>[m,i]).filter(([m])=>words.every(w=>m.name.toLowerCase().includes(w)));
 L.innerHTML=(own.length?`<h3>My icons <button id="clr">Remove all my icons</button></h3>`+own.map(([m,i])=>`<button class="ic" data-m="${i}" title="${esc(m.name)}"><svg viewBox="-90 -90 692 692">${iconInner(m)}</svg>${esc(m.name)}</button>`).join('')+'<h3>game-icons.net</h3>':'')+
  r.slice(0,max).map(([a,n])=>`<button class="ic" data-r="${a}/${n}" title="${n} by ${AUTH(a)}"><span><img src="${LIB.file(a+'/'+n)}" alt="" loading="lazy" width="42" height="42"></span>${n.replace(/-/g,' ')}</button>`).join('')+(r.length>max?`<button id="more">Show more of ${r.length}</button>`:'')+(note?`<p class="note">${note}</p>`:'');
 if(max===120)L.scrollTop=0;const m=$('#more');if(m)m.onclick=()=>listI(max+240);
 const c=$('#clr');if(c)c.onclick=()=>{MINE=[];saveMine();listI();$('#msgI').textContent='Your icons are removed from this list, for all modes. Cards that use them do not change.'}}
$('#qI').oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(listI,200)};
$('#dlgI .list').onclick=e=>{const b=e.target.closest('[data-r],[data-m]');if(!b)return;
 const r=b.dataset.r,m=r?null:MINE[b.dataset.m];$('#dlgI').close();
 if(target==='back'){D.backIcon=r||'';D.backOwn=m?{data:m.data,fit:m.fit}:null;commit();showBack();loadDeckIcons();return}
 const ic=card().icon;for(const k of['data','fit','src','style'])delete ic[k];
 if(m)Object.assign(ic,{ref:'',src:m.src,style:m.style,data:m.data,fit:m.fit});else ic.ref=r;commit();iconUi();draw();
 if(r)loadShape(r).then(ok=>{if(ok)loadDeckIcons(),draw();else{$('#fit').className='bad';$('#fit').textContent='The icon did not load. Check your connection, then choose it again.'}})};

/* ================= Own icons ================= */
/* An own icon keeps its cleaned source (src). bake() recolours it for the dark disc and returns {data, fit}.
   SVG stays vector. fit = [centre x, centre y, scale] of the light pixels in a 512 box. */
const STYLES={two:'Two tones, more detail',full:'Two tones, fuller shapes',tones:'Shades of grey',solid:'Solid white shape',invert:'Two tones, inverted'};
let MINE=[];function readMine(){try{MINE=JSON.parse(localStorage.getItem(SHARED+'-mine'))||MINE}catch{}}readMine();
function saveMine(){try{localStorage.setItem(SHARED+'-mine',JSON.stringify(MINE));return true}catch{return false}}
const DARK=[65,64,66];
function mapLuma(l,style){ // luma 0..1 -> RGB on the disc
 const t=style==='solid'?1:style==='tones'?l:style==='invert'?+(l<.45):+(l>=(style==='full'?.2:.45));return DARK.map(d=>Math.round(d+(255-d)*t))}
const px=document.createElement('canvas');px.width=px.height=1;const pg=px.getContext('2d',{willReadFrequently:true});
function parseColour(v){ // null: not a plain colour (none, url(), var(), inherit)
 v=v.trim();if(!v||/^(none|transparent|inherit|initial|unset|currentcolor|context-|url|var)/i.test(v)||!CSS.supports('color',v))return null;
 pg.clearRect(0,0,1,1);pg.fillStyle='#000';pg.fillStyle=v;pg.fillRect(0,0,1,1);const d=pg.getImageData(0,0,1,1).data;
 return d[3]?{l:(d[0]*.299+d[1]*.587+d[2]*.114)/255,a:d[3]/255}:null}
const PAINT=['fill','stroke','stop-color','color'];
const DECL=/(^|[;{\s])(fill|stroke|stop-color|color)(\s*:\s*)([^;}!]+)/gi;
function eachColour(root,fn){ // fn(value) returns a new value, or undefined to keep the old one
 const swap=t=>t.replace(DECL,(m,a,b,c,v)=>{const n=fn(v);return n===undefined?m:a+b+c+n});
 for(const e of[root,...root.querySelectorAll('*')]){
  if(e.closest('mask'))continue;                 // a mask uses luma as data
  if(e.localName==='style'){e.textContent=swap(e.textContent);continue}
  for(const p of PAINT)if(e.hasAttribute(p)){const n=fn(e.getAttribute(p));if(n!==undefined)e.setAttribute(p,n)}
  if(e.hasAttribute('style'))e.setAttribute('style',swap(e.getAttribute('style')))}}
function parseSvg(t){const d=new DOMParser().parseFromString(t,'image/svg+xml');
 if(d.querySelector('parsererror')||d.documentElement.localName!=='svg')throw Error('not a valid SVG');return d.documentElement}
function cleanSvg(text){
 const r=parseSvg(text),SVG='http://www.w3.org/2000/svg';
 for(const e of[...r.querySelectorAll('*')])if(e.namespaceURI!==SVG||/^(metadata|script|foreignObject|title|desc|animate.*|set)$/.test(e.localName))e.remove();
 for(const e of[r,...r.querySelectorAll('*')])for(const a of[...e.attributes]){
  if(/^on/i.test(a.name)||(a.prefix&&!/^(xlink|xml|xmlns)$/.test(a.prefix))||(a.prefix==='xmlns'&&a.localName!=='xlink'))e.removeAttributeNode(a)}
 const w=document.createTreeWalker(r,NodeFilter.SHOW_COMMENT),cs=[];while(w.nextNode())cs.push(w.currentNode);cs.forEach(c=>c.remove());
 if(!r.getAttribute('viewBox')){const n=k=>parseFloat(r.getAttribute(k))||0;r.setAttribute('viewBox',`0 0 ${n('width')||512} ${n('height')||512}`)}
 r.setAttribute('width','512');r.setAttribute('height','512');r.removeAttribute('preserveAspectRatio');
 return new XMLSerializer().serializeToString(r).replace(/>\s+</g,'><')}
function recolourSvg(src,style){
 const r=parseSvg(src),hex=l=>'#'+mapLuma(l,style).map(v=>v.toString(16).padStart(2,'0')).join('');
 eachColour(r,v=>{const c=parseColour(v);return c?hex(c.l)+(c.a<.995?Math.round(c.a*255).toString(16).padStart(2,'0'):''):undefined});
 // shapes without a colour are black in SVG
 for(const k of['fill','color'])if(!r.getAttribute(k))r.setAttribute(k,hex(0));
 return'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(r))}
async function pixels(url){const im=new Image;im.src=url;await im.decode();const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d',{willReadFrequently:true}),w=im.naturalWidth||512,h=im.naturalHeight||512,k=512/Math.max(w,h);
 g.drawImage(im,(512-w*k)/2,(512-h*k)/2,w*k,h*k);return{c,g,p:g.getImageData(0,0,512,512)}}
function fitBox(d){ // centre and radius of the light pixels
 let x0=512,x1=0,y0=512,y1=0;const on=i=>d[i+3]>40&&d[i]>150;
 for(let i=0,n=0;n<262144;n++,i+=4)if(on(i)){const x=n&511,y=n>>9;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
 if(x1<x0)return null;const cx=(x0+x1+1)/2,cy=(y0+y1+1)/2;let r=0;
 for(let i=0,n=0;n<262144;n++,i+=4)if(on(i))r=Math.max(r,Math.hypot((n&511)-cx,(n>>9)-cy));
 return[cx,cy,+(288/Math.max(r,8)).toFixed(4)]}
const isSvg=s=>!s.startsWith('data:');
async function bake({src,style}){
 let data;
 if(isSvg(src))data=recolourSvg(src,style);
 else{const{c,g,p}=await pixels(src),d=p.data;for(let i=0;i<d.length;i+=4)if(d[i+3]){const m=mapLuma((d[i]*.299+d[i+1]*.587+d[i+2]*.114)/255,style);d[i]=m[0];d[i+1]=m[1];d[i+2]=m[2]}g.putImageData(p,0,0);data=c.toDataURL('image/png')}
 return{data,fit:fitBox((await pixels(data)).p.data)}}
async function autoStyle(src){ // art that is all dark, or all light, has no inner contrast: use its shape
 const{p}=await pixels(isSvg(src)?'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(src):src),d=p.data;let hi=0,lo=0,n=0,edge=0;
 for(let i=0,k=0;i<d.length;i+=4,k++)if(d[i+3]>128){n++;const l=(d[i]*.299+d[i+1]*.587+d[i+2]*.114)/255;if(l>=.45){hi++;const x=k&511,y=k>>9;if(x<3||y<3||x>508||y>508)edge++}else lo++}
 if(!n)throw Error('the image is empty');
 if(edge>1200&&lo)return'invert';                // dark art on a light background
 return hi/n<.04||lo/n<.005?'solid':'two'}
async function importIcon(f){
 let src;
 if(/\.svg$/i.test(f.name)||f.type==='image/svg+xml')src=cleanSvg(await f.text());
 else{const u=URL.createObjectURL(f);try{src=(await pixels(u)).c.toDataURL('image/png')}finally{URL.revokeObjectURL(u)}}
 const style=await autoStyle(src);return{src,style,...await bake({src,style})}}
function shortNames(files){ // drop the words that all files of one batch share at the start and at the end
 const W=files.map(f=>f.name.replace(/\.\w+$/,'').split(/[\s_-]+/).filter(Boolean));
 if(W.length>1)for(const[at,cut]of[[a=>a[0],a=>a.shift()],[a=>a.at(-1),a=>a.pop()]])while(W.every(a=>a.length>1&&at(a)===at(W[0])))W.forEach(cut);
 return W.map(a=>a.join(' ')||'Icon')}
async function addFiles(list){readMine();
 const files=[...list],names=shortNames(files),bad=[];let ok=0;$('#msgI').textContent='The import runs.';
 for(const[i,f]of files.entries())try{const m={name:names[i],...await importIcon(f)},j=MINE.findIndex(x=>x.name===m.name);if(j<0)MINE.push(m);else MINE[j]=m;ok++}catch(e){bad.push(`${f.name}: ${e.message||'the browser cannot read it'}`)}
 const kept=saveMine();$('#qI').value='';listI();
 $('#msgI').textContent=`${ok} ${ok===1?'icon':'icons'} added. Click an icon to use it.`+(bad.length?` Not added: ${bad.join('; ')}.`:'')+(kept?'':' The browser storage is full, so this list lasts only until you close the page.')}
$('#up').onclick=()=>$('#img').click();
$('#img').onchange=e=>{const l=[...e.target.files];e.target.value='';if(l.length)addFiles(l)};
$('#dlgI').ondragover=e=>e.preventDefault();
$('#dlgI').ondrop=e=>{e.preventDefault();if(e.dataTransfer.files.length)addFiles(e.dataTransfer.files)};
function listT(){const q=$('#qT').value.toLowerCase();$('#dlgT .list').innerHTML=M.templates.map((t,i)=>[t,i]).filter(([t])=>(t.title+' '+M.templateSub(t)).toLowerCase().includes(q)).map(([t,i])=>`<button data-t="${i}">${esc(t.title)}<span>${esc(M.templateSub(t))}</span></button>`).join('')||'<p>No card matches.</p>'}
$('#qT').oninput=listT;
$('#dlgT .list').onclick=e=>{const i=e.target.closest('[data-t]')?.dataset.t;if(i==null)return;$('#dlgT').close();deckUi.ins(M.fromTemplate(M.templates[i]))};
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();

/* ================= Files and print ================= */
$('#save').onclick=()=>{commit();const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(D,null,1)],{type:'application/json'}));a.download=(D.name.replace(/[^\p{L}\p{N} _-]/gu,'').trim()||'deck')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
let append=false;                               // what to do with the chosen file: replace the deck, or add its cards to it
$('#open').onclick=()=>{append=false;$('#file').click()};
$('#append').onclick=()=>{append=true;$('#file').click()};
$('#file').onchange=async e=>{const f=e.target.files[0],add=append;e.target.value='';if(!f)return;
 try{const d=JSON.parse(await f.text()),m=add&&M.accepts?.(d)?M:modeOf(d),n=m.norm(d);
  if(add&&!d.cards.length)throw Error('The file has no cards.');
  if(m!==M){setMode(m);location.hash=m.hash} // a deck opens in its own mode
  commit();
  if(!add){D=n;cur=0;commit();all();return}
  cur=D.cards.length;D.cards.push(...n.cards);M.merge?.(n);commit();all();await loadDeckIcons();
  $('#fit').textContent=`${n.cards.length} ${n.cards.length===1?'card':'cards'} added to the end of the deck. Use Undo to remove ${n.cards.length===1?'it':'them'}.`
 }catch(x){$('#fit').className='bad';$('#fit').textContent='The deck did not open. '+(x instanceof SyntaxError?'The file is not valid JSON.':x.message)}};
const AUTH=s=>s.split('-').map(w=>w[0].toUpperCase()+w.slice(1)).join(' ');
function credits(){
 const used=D.cards.filter(c=>c.copies),a=new Set(used.filter(c=>!c.icon.data).map(c=>c.icon.ref.split('/')[0]));if(D.backs&&!D.backOwn)a.add(D.backIcon.split('/')[0]);a.delete('');
 return[a.size?`Icons made by ${[...a].map(AUTH).join(', ')}, from game-icons.net, CC BY 3.0.`:'',used.some(c=>c.official)?M.creditOfficial:M.creditLayout].filter(Boolean).join(' ')}
function sheets(){
 M.before?.();const[W,H]=D.paper==='A4'?[595.276,841.89]:[612,792],{cols,rows,gap}=M,PX=M.w+gap,PY=M.h+gap,ox=(W-PX*cols+gap)/2,oy=(H-PY*rows+gap)/2,o=$('#sheets');o.replaceChildren();
 let ps=$('#pageSize');if(!ps){ps=document.createElement('style');ps.id='pageSize';document.head.append(ps)}ps.textContent=`@page{size:${D.paper==='A4'?'A4':'letter'};margin:0}`;
 const L=D.cards.flatMap(c=>Array(c.copies).fill(c));
 const page=(marks=true)=>{const s=document.createElement('div');s.className='sheet '+M.id;s.style.cssText=`width:${W}pt;height:${H-.6}pt`;
  s.innerHTML=`<svg style="left:0;top:0;width:${W}pt;height:${H}pt" viewBox="0 0 ${W} ${H}" ${M.markStyle}>${marks?M.marks(W,H,ox,oy):''}</svg>`;o.append(s);return s};
 const put=(s,el,col,row)=>{el.style.left=ox+PX*col+'pt';el.style.top=oy+PY*row+'pt';s.append(el)};
 for(let i=0;i<L.length;i+=cols*rows){const q=L.slice(i,i+cols*rows),s=page();
  q.forEach((c,j)=>put(s,M.render(c),j%cols,j/cols|0));
  if(D.credits){const p=document.createElement('p');p.innerHTML=`<span>${esc(credits())}</span>`;if(M.creditBottom)p.style.bottom=M.creditBottom();s.append(p)}
  if(D.backs){const b=page(D.backBorder!==false);q.forEach((c,j)=>put(b,M.renderBack(c),cols-1-j%cols,j/cols|0))}}
 return L.length}
$('#print').onclick=async()=>{commit();const lost=await loadDeckIcons();
 if(lost.length&&!confirm(`These icons did not load: ${lost.join(', ')}. Print without them?`))return;
 if(!sheets()){$('#fit').textContent='No cards to print. Set the number of copies.';return}
 const t=document.title;document.title=D.name||M.name;window.print();document.title=t};
addEventListener('beforeprint',()=>{if(!$('#sheets').children.length)sheets()});addEventListener('afterprint',()=>$('#sheets').replaceChildren());
addEventListener('beforeunload',()=>{clearTimeout(ht);store()});

/* ================= Start ================= */
async function start(){
 let last;try{last=localStorage.getItem('ironsworn-forge-mode')}catch{}
 load(fromHash()||MODES.find(m=>m.id===last)||MODES[0]);
 if(!fromHash())history.replaceState(null,'','#'+M.hash);
 new ResizeObserver(()=>document.documentElement.style.setProperty('--head',$('header').offsetHeight+'px')).observe($('header'));
 await loadFonts();window.ready=true}
start();
