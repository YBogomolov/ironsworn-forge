/* Delve mode: the 70 x 121 mm Ironsworn: Delve theme and domain cards. */
'use strict';
const DelveMode=(()=>{
const smart=s=>String(s??'').replace(/(^|[\s(\[“])"/g,'$1“').replace(/"/g,'”').replace(/(^|[\s(\[“])'/g,'$1‘').replace(/'/g,'’');
/* A Delve site joins one theme and one domain. The theme owns the low rolls and the domain owns the high rolls. */
const RANGES={
 Theme:{features:['1-4','5-8','9-12','13-16','17-20'],dangers:['1-5','6-10','11-12','13-14','15-16','17-18','19-20','21-22','23-24','25-26','27-28','29-30'],from:{features:1,dangers:1},to:{features:20,dangers:30}},
 Domain:{features:['21-43','44-56','57-64','65-68','69-72','73-76','77-80','81-84','85-88','89-98','99','00'],dangers:['31-33','34-36','37-39','40-42','43-45'],from:{features:21,dangers:31},to:{features:100,dangers:45}}};
const LAST=['Something unusual or unexpected','You transition into a new theme','You transition into a new domain'];
const LISTS=['features','dangers'];
function rows(kind,list,texts=[]){const n=RANGES[kind][list].length;return RANGES[kind][list].map((r,i)=>({r,t:texts[i]??(kind==='Domain'&&list==='features'&&i>=n-3?LAST[i-n+3]:'')}))}
const blank=(kind='Domain')=>({id:uid(),kind,label:'',title:kind==='Theme'?'Unnamed':'New domain',tagline:'',features:rows(kind,'features'),dangers:rows(kind,'dangers'),own:false,icon:ICON0(),copies:1});
const START={name:'Big Hunt Delve',backWord:'Big Hunt',backIcon:'lorc/wyvern',backOwn:null,paper:'A4',backs:false,backBorder:true,credits:true,cards:[
 {...blank(),title:'Ancient forest',tagline:'One giant tree, and all that feeds on it.',icon:{...ICON0(),ref:'delapouite/forest'},
  features:rows('Domain','features',['Winding trail between giant roots','Dense undergrowth','Hollow trunk','Ledge of tangled vines','Sunlit clearing','Stream with shallow pools','Walkway high in the canopy','Wyvern nest','Abandoned hunter camp']),
  dangers:rows('Domain','dangers',['Monster strikes from above','Natural dam ready to burst','Toxic plants or toads','Angry parent guards the nest','Rotten branches give way'])},
 {...blank('Theme'),title:'Contested',tagline:'Two apex monsters claim this place.',icon:{...ICON0(),ref:'lorc/crossed-claws'},
  features:rows('Theme','features',['Fresh claw marks and tracks','Broken trees or shattered rock','Scales, blood or torn hide','Herds in flight','Silence where life belongs']),
  dangers:rows('Theme','dangers',['Monster tests your strength','Monster charges without warning','The rival arrives','The fight blocks your path','You stand between two monsters','Wounded monster turns savage','Scavengers gather for the loser','Ground collapses under the fight','Monster drives you from its turf','Smaller monsters stampede','The invader follows your trail','The winner turns on you'])}]};
function norm(d){ // accept older or hand-written files
 if(!d||!Array.isArray(d.cards)||d.cards.some(c=>!Array.isArray(c.features)||!Array.isArray(c.dangers)))throw Error('This file is not a Delve deck.');
 const n=normDeck(d,START);
 n.cards=d.cards.map(c=>{const kind=c.kind==='Theme'?'Theme':'Domain',b=blank(kind),L=l=>c[l].map((x,i)=>typeof x==='string'?{r:RANGES[kind][l][i]||'',t:x}:{r:String(x.r??''),t:String(x.t??'')});
  return{...b,...c,kind,id:uid(),title:String(c.title??''),tagline:String(c.tagline??''),label:String(c.label??''),features:L('features'),dangers:L('dangers'),own:!!c.own,icon:normIcon(c.icon),copies:normCopies(c.copies)}});
 if(!n.cards.length)n.cards=[blank()];
 // the first version called the sample theme "Turf war"; a theme name is an adjective
 for(const c of n.cards)if(c.kind==='Theme'&&c.title==='Turf war'&&c.tagline===START.cards[1].tagline)c.title='Contested';
 return n}

/* ================= Baselines ================= */
const BL={};
function calibrate(){
 const m=(k,font)=>BL[k]=baseline(font);
 const T='"Asset Title",Impact,sans-serif',E='"Asset Track","Arial Black",sans-serif';
 m('type','9pt/12pt '+T);m('title','13pt/15pt '+T);m('head','8pt/10pt '+T);m('word','17pt/20pt '+E);m('cat','28.6pt/25pt '+T);
 BL.text=fs=>{const k='t'+fs;if(!(k in BL))m(k,`${fs}pt/14.1pt "Asset Text",serif`);return BL[k]};
 for(const k in BL)if(/^t[\d.]/.test(k))delete BL[k]}

/* ================= Card rendering ================= */
const cv=document.createElement('canvas').getContext('2d');cv.fontKerning='normal';
/* One line of body text in a fixed width. First tighter tracking (the official cards do this too), then a smaller size. */
function fitLine(s,avail){
 cv.font='96px "Asset Text",serif';const w1=cv.measureText(s).width/96,n=[...s].length||1;
 for(let fs=9.6;fs>=8.39;fs-=.2){const t=Math.min(0,(avail-w1*fs)/(n*fs));if(t>=-.03)return{fs:+fs.toFixed(1),t}}
 return{fs:8.4,t:-.03,bad:true}}
function line(s,x,y,avail,cls){const f=fitLine(s,avail);
 return{f,h:`<div class="${cls}" style="left:${x}pt;transform:translateY(${(y-BL.text(f.fs)).toFixed(2)}pt);font-size:${f.fs}pt;letter-spacing:${f.t.toFixed(4)}em">${esc(s)}</div>`}}
const TOP=73.45, ROW=14.103, END=332.6;
function render(c){
 const el=document.createElement('div');el.className='card delve front';const nf=c.features.length,nd=c.dangers.length;
 const rest=nf===5&&nd===12?18.96:17.24; // space for the second heading: the themes have a little more air
 const rh=Math.min(ROW,(END-TOP-rest)/Math.max(1,nf+nd)),long={features:[],dangers:[]};let small=0,h='',bands='',y=TOP;
 const tag=line(smart(c.tagline),10.8,52.98,176.4,'tag');
 LISTS.forEach((l,k)=>{
  if(k)y+=rest;
  h+=`<div class="head" style="transform:translateY(${(y-4.32-BL.head).toFixed(2)}pt)">${l}</div>`;
  c[l].forEach((r,i)=>{const base=y+rh/2+3.16;
   if(i%2===0)bands+=`M10.8 ${y.toFixed(3)}h176.4v${rh.toFixed(3)}h-176.4z`;
   h+=`<div class="n" style="transform:translateY(${(base-BL.text(9.6)).toFixed(2)}pt)">${esc(r.r)}</div>`;
   const t=line(smart(r.t),42.48,base,144.1,'t');if(t.f.bad)long[l].push(i);if(t.f.fs<9.6)small++;h+=t.h;y+=rh})});
 el.innerHTML=`<div class="bar"></div><div class="type" style="top:${16.27-BL.type}pt">${esc(c.label.trim()||c.kind)}</div><div class="title" style="top:${39.3-BL.title}pt">${esc(smart(c.title))}</div><svg class="bands" viewBox="0 0 198 342"><path fill="#dcddde" d="${bands}"/></svg>${tag.h}${h}${iconSvg(c.icon,18.36,16.56)}<div class="edge"></div>`;
 $('#lab').append(el);for(const[s,max]of[['.title',138],['.type',138]]){const t=$(s,el),w=t.getBoundingClientRect().width/PT;if(w>max)t.style.transform=`scaleX(${max/w})`}el.remove();
 el.fit={long,tag:!!tag.f.bad,small,rh,tight:rh<11.4,bad:!!(long.features.length+long.dangers.length||tag.f.bad||rh<11.4),empty:[...c.features,...c.dangers].filter(r=>!r.t.trim()).length};
 return el}
function renderBack(c){ // same design as the backs of the Asset Forge, 10% larger
 const el=document.createElement('div');el.className='card delve back';const Y=116,name=c.label.trim()||c.kind;let L=[name];
 cv.font='286px "Asset Title",Impact,sans-serif';const w=s=>cv.measureText(s.toUpperCase()).width/10;
 if(w(name)>180&&/\s/.test(name)){const x=name.split(/\s+/);L=x.map((_,i)=>[x.slice(0,i).join(' '),x.slice(i).join(' ')]).slice(1).sort((a,b)=>Math.max(...a.map(w))-Math.max(...b.map(w)))[0]}
 const cat=L.map((s,i)=>`<div class="cat" style="top:${(Y+39.3+25.3*i-BL.cat).toFixed(2)}pt"><span style="transform:scale(${Math.min(1,176/w(s))});transform-origin:50% 60%">${esc(s)}</span></div>`).join('');
 cv.font='170px "Asset Track","Arial Black",sans-serif';const ww=cv.measureText(D.backWord.toUpperCase()).width/10;
 el.innerHTML=`<div class="word" style="top:${(Y-18.9-BL.word).toFixed(2)}pt"><span style="transform:scale(${Math.min(1,176/ww)})">${esc(D.backWord)}</span></div><div class="ln" style="left:9.9pt;top:${Y-.5}pt"></div><div class="ln" style="left:113.8pt;top:${Y-.5}pt"></div>${iconSvg({ref:D.backIcon,...D.backOwn,scale:88},11.76,11.76).replace('class="icon"',`class="icon" style="top:${Y-11.76}pt"`)}${cat}${D.backBorder===false?'':'<div class="edge"></div><div class="in"></div>'}`;
 return el}
/* ================= Roll ranges ================= */
function parseRange(s){const m=String(s).trim().match(/^(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?$/);if(!m)return null;const v=x=>/^0+$/.test(x)?100:+x,a=v(m[1]),b=m[2]?v(m[2]):a;return b>=a&&b<=100&&a>=1?[a,b]:null}
function checkRanges(c,l){const R=RANGES[c.kind];let next=R.from[l];
 for(const r of c[l]){const p=parseRange(r.r);if(!p)return`"${r.r}" is not a roll range. Use a form such as 21-43.`;
  if(p[0]!==next)return p[0]>next?`No row covers ${next}${p[0]-1>next?'-'+(p[0]-1):''}.`:`The range ${r.r} repeats a number or is not in order.`;next=p[1]+1}
 const e=R.to[l];return next-1===e?'':next-1<e?`No row covers ${next}${e>next?'-'+(e===100?'00':e):''}.`:`A ${c.kind.toLowerCase()} stops at ${e===100?'00':e} in this table.`}

/* ================= Editor ================= */
function fitText(x,c){
 const n=x.long.features.length+x.long.dangers.length;
 const msg=[];if(x.tag)msg.push('The description is too long.');if(n)msg.push(`${n} ${n===1?'row is':'rows are'} too long. Shorten the marked ${n===1?'row':'rows'}.`);if(x.tight)msg.push('The card has too many rows.');
 if(!x.bad&&x.small)msg.push(`${x.small} long ${x.small===1?'row uses':'rows use'} smaller text.`);if(x.empty)msg.push(`${x.empty} ${x.empty===1?'row is':'rows are'} empty.`);
 for(const l of LISTS){document.querySelectorAll(`#form [data-t="${l}"]`).forEach((e,i)=>e.classList.toggle('long',x.long[l].includes(i)));const w=$('#w-'+l);if(w)w.textContent=c.own?checkRanges(c,l):''}
 return msg.join(' ')||'All rows fit.'}
const stripRoll=s=>s.replace(/^\s*(?:[-•*]\s+|\d{1,3}(?:\s*[-–]\s*\d{1,3})?[\s.:)\t]+)/,'').trim();
function form(){
 const c=card(),F=$('#form');
 const table=l=>`<h2>${l==='features'?'Features':'Dangers'}</h2><div class="tab ${c.own?'own':''}">${c[l].map((r,i)=>`${c.own?`<input type="text" data-r="${l}" value="${esc(r.r)}" aria-label="Roll range ${i+1}">`:`<output>${esc(r.r)}</output>`}<input type="text" data-t="${l}" value="${esc(r.t)}" aria-label="${l==='features'?'Feature':'Danger'} ${esc(r.r)}"><button data-up="${l}" data-j="${i}" aria-label="Move the text of row ${i+1} up" ${i?'':'disabled'}>↑</button>${c.own?`<button data-x="${l}" data-j="${i}" aria-label="Remove row ${i+1}">✕</button>`:''}`).join('')}</div><p class="warn" id="w-${l}" role="status"></p>${c.own?`<div class="btns" style="margin-top:7px"><button data-add="${l}">Add row</button></div>`:''}`;
 F.innerHTML=`<div class="two"><label class="f">Title<input type="text" id="cTitle" value="${esc(c.title)}" placeholder="${c.kind==='Theme'?'An adjective: Haunted':'A place: Sea cave'}"></label><div class="two"><label class="f">Card kind<select id="cKind"><option>Domain</option><option>Theme</option></select></label><label class="f">Header label<input type="text" id="cLabel" value="${esc(c.label)}" placeholder="${c.kind}"></label></div></div>
 <label class="f">Description<input type="text" id="cTag" value="${esc(c.tagline)}" placeholder="${c.kind==='Theme'?'Restless spirits are bound to this place.':'A place of stone and darkness.'}"></label>
 ${table('features')}${table('dangers')}
 <p class="hint" style="margin-top:14px">Paste a list into a row to fill the rows below it. Roll numbers at the start of a line are removed. The first rows have the best chance to occur.</p>
 <label style="display:block;margin-top:10px"><input type="checkbox" id="cOwn" ${c.own?'checked':''}> Use my own roll ranges and number of rows</label>`;
 const on=(id,k)=>{$('#'+id).oninput=e=>{c[k]=e.target.value;changed()}};on('cTitle','title');on('cLabel','label');on('cTag','tagline');
 $('#cKind').value=c.kind;$('#cKind').onchange=e=>{const k=e.target.value,old=c.kind;if(k===old)return;
  for(const l of LISTS){const t=c[l].map(r=>r.t).filter((s,i)=>!(old==='Domain'&&l==='features'&&LAST.includes(s)));const n=RANGES[k][l].length-(k==='Domain'&&l==='features'?3:0);c[l]=rows(k,l,t.slice(0,n))}
  c.kind=k;c.own=false;commit();form();draw()};
 $('#cOwn').onchange=e=>{c.own=e.target.checked;if(!c.own)for(const l of LISTS)c[l]=RANGES[c.kind][l].map((r,i)=>({r,t:c[l][i]?.t??''}));commit();form();draw()};
 const idx=e=>[...F.querySelectorAll(`[data-t="${e.dataset.t}"]`)].indexOf(e);
 F.querySelectorAll('[data-t]').forEach(e=>{const l=e.dataset.t;
  e.oninput=()=>{c[l][idx(e)].t=e.value;changed()};
  e.onkeydown=k=>{const all=[...F.querySelectorAll('[data-t]')],i=all.indexOf(e),n=k.key==='Enter'||k.key==='ArrowDown'?i+1:k.key==='ArrowUp'?i-1:-1;if(k.isComposing||!(k.key==='Enter'||k.key==='ArrowDown'||k.key==='ArrowUp'))return;k.preventDefault();all[n]?.focus()};
  e.onpaste=p=>{const L=p.clipboardData.getData('text').split(/\r?\n/).map(stripRoll).filter(Boolean);if(L.length<2)return;p.preventDefault();const i=idx(e);L.forEach((s,j)=>{if(c[l][i+j])c[l][i+j].t=s});commit();form();draw();
   const left=L.length-(c[l].length-i);if(left>0)$('#fit').textContent=`${left} ${left===1?'line':'lines'} of the list did not fit in the table.`}});
 F.querySelectorAll('[data-r]').forEach(e=>e.oninput=()=>{c[e.dataset.r][[...F.querySelectorAll(`[data-r="${e.dataset.r}"]`)].indexOf(e)].r=e.value.trim();changed()});
 F.onclick=e=>{const b=e.target.closest('button');if(!b)return;const{up,x,add}=b.dataset,j=+b.dataset.j;
  if(up)[c[up][j].t,c[up][j-1].t]=[c[up][j-1].t,c[up][j].t];else if(x)c[x].splice(j,1);else if(add){const p=parseRange(c[add].at(-1)?.r||''),n=p?p[1]+1:RANGES[c.kind].from[add];c[add].push({r:n>100?'':n===100?'00':String(n),t:''})}else return;
  commit();form();draw();if(up)$(`[data-up="${up}"][data-j="${j-1}"]`,F)?.focus()}}

return{
 id:'delve',hash:'delve',name:'Delve',key:'delve-forge-v1',START,norm,blank,calibrate,render,renderBack,fitText,form,
 fonts:['Minion Pro','Modesto Poster','Modesto Expanded'],
 w:198,h:342,zoom:1.5,
 sub:c=>c.label.trim()||c.kind,
 add:[['New domain',()=>blank()],['New theme',()=>blank('Theme')]],
 templates:[...DELVE_TEMPLATES].sort((a,b)=>a.kind<b.kind?-1:a.kind>b.kind?1:0),fromTemplate:t=>({...blank(t.kind),...structuredClone(t),official:true}),
 templateSub:t=>t.kind,templateHint:'Search the 20 official domains and themes',
 iconHint:'cave',
 chips:['forest','tree','cave','mountain','desert','volcano','swamp','ice','ruin','castle','tower','nest','wave','leaf','crystal','bone','skull','fire','claw','dragon','eye','camp'],
 creditOfficial:'Includes text from the Ironsworn: Delve theme and domain cards by Shawn Tomkin, tomkinpress.com, CC BY 4.0, with possible changes.',
 creditLayout:'Card layout after Ironsworn: Delve by Shawn Tomkin, tomkinpress.com, CC BY 4.0.',
 cols:2,rows:2,gap:10,
 marks(W,H,ox,oy){let g='';
  for(let i=0;i<2;i++)for(const e of[.5,-.5]){const x=ox+208*i+(e>0?e:198+e),y=oy+352*i+(e>0?e:342+e);g+=`<path d="M${x} 12V${H-12}"/><path d="M0 ${y}H${W}"/>`}return g},
 markStyle:'stroke="#b1b3b6" stroke-dasharray="3 2"'}
})();
