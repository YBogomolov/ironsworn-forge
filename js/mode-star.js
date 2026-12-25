/* Starforged and Sundered Isles modes: 63.5 x 88.9 mm asset cards.
   Both games use the same card skeleton. starMode() makes one mode for each game.
   All values are measured from the official print-and-play sheets, in points. */
'use strict';
/* The moves of the Starforged playkit. The text of the cards underlines them. */
const STAR_MOVES=['Begin a Session','Set a Flag','Change Your Fate','Take a Break','End a Session',
 'Face Danger','Secure an Advantage','Gather Information','Compel','Aid Your Ally','Check Your Gear',
 'Swear an Iron Vow','Reach a Milestone','Fulfill Your Vow','Forsake Your Vow',
 'Make a Connection','Develop Your Relationship','Test Your Relationship','Forge a Bond',
 'Undertake an Expedition','Explore a Waypoint','Make a Discovery','Confront Chaos','Finish an Expedition','Set a Course',
 'Enter the Fray','Gain Ground','React Under Fire','Strike','Clash','Take Decisive Action','Face Defeat','Battle',
 'Lose Momentum','Endure Harm','Endure Stress','Companion Takes a Hit','Sacrifice Resources','Withstand Damage',
 'Face Death','Face Desolation','Overcome Destruction','Sojourn','Heal','Hearten','Resupply','Repair',
 'Earn Experience','Advance','Continue a Legacy','Ask the Oracle','Pay the Price'];
/* Colours of the asset types: type name, light, middle and strong tint */
const TINTS={
 command:['Command vehicle, grey','#9aa3ae','#dcdde1','#c3c7cd','#abb2bc'],
 module:['Module, purple','#7f5a90','#cec2d6','#ae97b8','#9274a1'],
 support:['Support vehicle, indigo','#4a5790','#bdbcd4','#9090b7','#696ea0'],
 path:['Path, blue','#3f7faa','#c1cedf','#93adca','#6991b7'],
 companion:['Companion, teal','#3d8b8a','#c1d1d2','#94b5b5','#689d9c'],
 deed:['Deed, green','#4b974f','#c1d0b8','#95b389','#6c9b60']};
const INKS={outline:'White with an outline',dark:'Dark',white:'White'};

function starMode(G){
const isles=G.id==='isles',INK='#231f20',FAINT='#b5bac2',SPARE='#9aa3ae';
const TITLE='"Star Title","Star Title Sub",Impact,sans-serif',LABEL='"Star Label","Star Label Sub","Arial Black",sans-serif',TEXT='"Star Text","Star Text Sub","Arial Narrow",sans-serif';
const blank=()=>({id:uid(),type:'Path',title:'New asset',fields:[],preamble:'',abilities:[{on:true,text:''},{on:false,text:''},{on:false,text:''}],track:null,colour:'',ink:'outline',icon:ICON0(),copies:1});
const START={game:G.game,name:G.name,backWord:G.name,paper:'A4',backs:false,credits:true,autoMoves:true,moves:'',backIcon:G.backIcon,cards:G.cards.map(c=>({...blank(),...c,icon:{...ICON0(),ref:c.icon}}))};
function normTrack(t){
 if(t?.kind==='options')return{kind:'options',options:(Array.isArray(t.options)?t.options:[]).map(String).slice(0,4)};
 if(t?.kind!=='numbers')return null;
 const max=Math.round(num(t.max,5,1,8));
 return{kind:'numbers',max,spare:Math.round(num(t.spare,0,0,max)),conditions:(Array.isArray(t.conditions)?t.conditions:[]).map(String).slice(0,2)}}
function norm(d){
 const n=normDeck(d,START);
 n.game=G.game;n.autoMoves=n.autoMoves!==false;n.moves=String(n.moves??'');
 n.cards=d.cards.map(c=>{const b=blank();return{...b,...c,id:uid(),type:String(c?.type??b.type),title:String(c?.title??b.title),preamble:String(c?.preamble??''),fields:(Array.isArray(c?.fields)?c.fields:[]).map(String).slice(0,3),
  abilities:(Array.isArray(c?.abilities)?c.abilities:[]).map(a=>({on:!!a?.on,text:String(a?.text??'')})),track:normTrack(c?.track),colour:Object.hasOwn(TINTS,c?.colour)||/^#[0-9a-f]{6}$/i.test(c?.colour)?c.colour:'',ink:Object.hasOwn(INKS,c?.ink)?c.ink:'outline',icon:normIcon(c?.icon),copies:normCopies(c?.copies)}});
 if(!n.cards.length)n.cards=[blank()];
 return n}

/* ================= Colours ================= */
function tint(c){ // [type name, light, middle, strong]
 if(c.colour[0]==='#'){const v=[1,3,5].map(i=>parseInt(c.colour.slice(i,i+2),16)),mix=k=>'#'+v.map(x=>Math.round(255-(255-x)*k).toString(16).padStart(2,'0')).join('');return[c.colour,mix(.32),mix(.58),mix(.82)]}
 const t=c.type.toLowerCase();
 return TINTS[c.colour||(/command|incidental/.test(t)?'command':/vehicle/.test(t)?'support':Object.keys(TINTS).find(k=>t.includes(k)))||'path'].slice(1)}

/* ================= Text ================= */
const cv=document.createElement('canvas').getContext('2d');
const wide=(s,font,size)=>{cv.font=`${size*10}px ${font}`;return cv.measureText(s).width/10};
const T=(x,y,s,size,font,fill,more='')=>`<text x="${x}" y="${y}" font-family='${font}' font-size="${size}" fill="${fill}" ${more}>${esc(s)}</text>`;
function fitT(x,y,s,size,font,fill,max,mid,gap=0){ // text that is too wide becomes narrower
 const w=wide(s,font,size)+gap*s.length,k=Math.min(1,max/w);
 return T(0,0,s,size,font,fill,`transform="translate(${x} ${y}) scale(${k} 1)"${mid?' text-anchor="middle"':''}${gap?` letter-spacing="${gap}"`:''}`)}
function split(s,font,size,max){ // one line, or two lines of about the same width
 s=curly(s).trim().toUpperCase();const w=s.split(/\s+/);if(w.length<2||wide(s,font,size)<=max)return[s];
 const W=a=>Math.max(...a.map(t=>wide(t,font,size)));
 return w.slice(1).map((_,i)=>[w.slice(0,i+1).join(' '),w.slice(i+1).join(' ')]).sort((a,b)=>W(a)-W(b))[0]}
let moveRe=null;
const before=()=>{moveRe=moveRegex(STAR_MOVES,D.moves)};
const at=(r,a)=>[(r*Math.cos(a)).toFixed(2),(r*Math.sin(a)).toFixed(2)];
function clock(n,col){
 n=Math.max(2,Math.min(12,n));const r=isles?19.5:18.4,d=[...Array(n)].map((_,i)=>'M0 0L'+at(r,-Math.PI/2+i*2*Math.PI/n).join(' ')).join('');
 return`<svg class="clock" viewBox="-20.2 -20.2 40.4 40.4"><g fill="${isles?col[1]:'#fff'}" stroke="${INK}" stroke-width="${isles?1:1.3}"><circle r="${r}"/><path d="${d}"/></g></svg>`}
const BOX='<svg class="tally" viewBox="0 0 77 59"><rect x="2" y="2" width="75" height="57" rx="3" fill="#231f20"/><rect x=".5" y=".5" width="74.7" height="57" rx="3" fill="#fff" stroke="#231f20"/></svg>';
const CHECK='<svg class="check" viewBox="0 0 18.5 18.6"><rect x="1" y="1" width="17.5" height="17.6" rx="3" fill="#231f20"/><rect x=".5" y=".5" width="16.5" height="16.5" rx="2.6" fill="#fff" stroke="#231f20"/></svg>';
function inline(s,col){
 return esc(curly(s)).split(/(\*\*.+?\*\*|\*.+?\*|_[^_]+_|\[clock \d+\] ?|\[box\] ?)/gi).map((t,i)=>{
  if(!(i%2))t=t.replace(/(^|[\s(])-(?=\w)/g,'$1-\u2060'); // no line break after a minus sign
  if(!(i%2))return D.autoMoves?t.replace(moveRe,'<u>$&</u>'):t;
  if(t[0]==='[')return/clock/i.test(t)?clock(+t.match(/\d+/)[0],col):BOX;
  return t[0]==='_'?`<u>${t.slice(1,-1)}</u>`:t[1]==='*'?`<b>${t.slice(2,-2)}</b>`:`<em>${t.slice(1,-1)}</em>`}).join('')}
const HEX=(x,y,r)=>'M'+[0,1,2,3,4,5].map(i=>{const[a,b]=at(r,-Math.PI/2+i*Math.PI/3);return(x+ +a).toFixed(2)+' '+(y+ +b).toFixed(2)}).join('L')+'Z';
function marker(on,base){
 return isles?`<svg class="mk" style="top:${base-7.6}pt" viewBox="-5 -5 10 10"><circle r="4.15" fill="${on?INK:'#fff'}" stroke="${INK}" stroke-width="1.1"/></svg>`
  :`<svg class="mk" style="top:${base-8.1}pt" viewBox="-5 -5 10 10"><path d="${HEX(0,0,4.35)}" fill="${on?INK:'#fff'}" stroke="${INK}" stroke-width="1.25"/></svg>`}
const STAR=`<svg class="st" viewBox="-3 -3 6 6"><path d="${[0,1,2,3].map(i=>{const a=at(2.3,i*Math.PI/4);return`M${a.join(' ')}L${-a[0]} ${-a[1]}`}).join('')}" stroke="${INK}" stroke-width=".6"/></svg>`;
function lines(text,base,col){ // paragraphs, options, write-in lines and choice rows
 const L=String(text||'').split('\n').filter(l=>l.trim());let sub=false;
 return(L.length?L:['']).map((l,i)=>{let m;const was=sub;sub=false;
  if(m=l.match(/^\s*[-•]\s+(.*)/)){sub=true;return`<p class="sub">${STAR.replace('class="st"',`class="st" style="top:${(base-5.6).toFixed(2)}pt"`)}${inline(m[1],col)}</p>`}
  if(m=l.match(/^\s*o\s+(.*)/)){const[a,...b]=m[1].split('|');
   return`<p class="pick" style="background:${col[1]}"><i></i><span>${inline(a.trim(),col)}</span><span>${inline(b.join('|').trim(),col)}</span></p>`}
  if(m=l.match(/^(.*?):?\s*_{2,}\s*(\[\s*\])?\s*$/))return`<p class="fill"><span>${esc(m[1])}</span>${m[2]?CHECK:''}</p>`;
  return`<p${was?' class="after"':''}>${inline(l,col)}</p>`}).join('')}

/* ================= Frame, icon and track ================= */
let cid=0;
function icon(ic,ink,x,y,r,col){ // the icon in its hexagon or circle
 const id='s'+G.id+(++cid),shape=isles?`<circle cx="${x}" cy="${y}" r="${r}"`:`<path d="${HEX(x,y,r)}"`,inner=isles?r:r*.866,k=inner*2/512*(ic.scale??80)/100;
 const d=!ic.data&&SHAPES.get(ic.ref),sw=(1.1*r/20/k).toFixed(1);
 const art=ic.data?iconInner(ic):!d?'':ink==='outline'?`<path fill="#fff" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round" paint-order="stroke" d="${esc(d)}"/>`:`<path fill="${ink==='dark'?INK:'#fff'}" d="${esc(d)}"/>`;
 return`<clipPath id="${id}">${shape}/></clipPath>${shape} fill="${col[1]}"/><g clip-path="url(#${id})"><g transform="translate(${x+(ic.x||0)*inner/50} ${y+(ic.y||0)*inner/50}) rotate(${ic.rot||0}) scale(${ic.flip?-k:k} ${k}) translate(-256 -256)">${art}</g></g>${shape} fill="none" stroke="${INK}" stroke-width="${(1.12*r/20).toFixed(2)}"/>`}
const CELLS=[[116.7,2.7,1],[128,2.7,1],[122.36,12.6,2],[133.68,12.6,3],[116.7,22.5,2],[128,22.5,3],[176.35,37.3,3],[170.7,47.2,3],[182,47.2,2],[176.35,57.1,1]];
function compass(x,y,k,col,full){ // the compass ring: the lower part fades on the front of a card
 const deg=Math.PI/180,arc=(r,a,b)=>`M${at(r,a*deg).join(' ')}A${r} ${r} 0 0 1 ${at(r,b*deg).join(' ')}`;
 const pt=(a,r0,r1,w,c)=>`<g transform="rotate(${a})"><path d="M${r0} ${-w}L${r1} 0L${r0} ${w}Z" fill="#fff" stroke="${c}" stroke-width=".55" stroke-linejoin="round"/><path d="M${r0} 0H${r1}L${r0} ${w}Z" fill="${c}"/></g>`;
 const ticks=[...Array(72)].map((_,i)=>i*5).filter(a=>full||a>=175||a<=5).map(a=>`M${at(20.9,a*deg).join(' ')}L${at(23.2,a*deg).join(' ')}`).join('');
 const low=full?[[5,40],[50,85],[95,130],[140,175]]:[[8,40],[140,172]];
 return`<g transform="translate(${x} ${y}) scale(${k})" fill="none"><path d="${ticks}" stroke="${col[2]}" stroke-width=".25"/><circle r="23.8" stroke="${col[0]}" stroke-width=".95"${full?'':' stroke-dasharray="100.5 49.04" transform="rotate(159.5)"'}/>
  <g stroke="${col[2]}" stroke-width=".8">${[[188,220],[230,262],[278,310],[320,352]].map(([a,b])=>`<path d="${arc(26,a,b)}"/>`).join('')}${low.map(([a,b])=>`<path d="${arc(26,a,b)}"${full?'':' opacity=".45"'}/>`).join('')}</g>
  ${[225,315,...(full?[45,135]:[])].map(a=>pt(a,26.2,31.6,2,col[2])).join('')}${[180,270,0,...(full?[90]:[])].map(a=>pt(a,23.9,34.3,2.5,col[0])).join('')}</g>`}
function frame(c,col){
 return isles?compass(143.3,29.2,1,col)+icon(c.icon,c.ink,143.3,29.2,19.8,col)
  :CELLS.map(([x,y,t])=>`<path d="${HEX(x,y,5.9)}" fill="${col[t]}"/>`).join('')+icon(c.icon,c.ink,152.23,29.78,20.14,col)}
function track(t){
 if(!t)return'';let h='';const S=(c=INK)=>`fill="#fff" stroke="${c}" stroke-width="1.31"`;
 const bar=(x,w,y,b,a,z,c)=>isles? // the outer ends of a row are round
   `<path d="M${x+(a?2.95:0)} ${y}H${x+w-(z?2.95:0)}${z?`a2.95 2.95 0 0 1 2.95 2.95V${b-2.95}a2.95 2.95 0 0 1-2.95 2.95`:`V${b}`}H${x+(a?2.95:0)}${a?`a2.95 2.95 0 0 1-2.95-2.95V${y+2.95}a2.95 2.95 0 0 1 2.95-2.95`:''}Z" ${S(c)}/>`
  :`<path d="M${x+Math.min(8.37,w/2)} ${y}L${x} ${y+4.83}V${b-4.83}L${x+Math.min(8.37,w/2)} ${b}H${x+w-Math.min(8.37,w/2)}L${x+w} ${b-4.83}V${y+4.83}L${x+w-Math.min(8.37,w/2)} ${y}Z" ${S(c)}/>`;
 if(t.kind==='options'){const o=t.options.filter(s=>s.trim()),n=o.length||1,w=160.7/n;
  for(let i=0;i<n;i++)h+=bar(9.65+w*i,w,226,242.34,!i,i===n-1);
  return h+o.map((s,i)=>fitT(9.65+w*(i+.5),237.1,s.toUpperCase(),8,LABEL,SPARE,w-6,true)).join('')}
 const n=t.max+1,step=isles?16.705:16.79,x=i=>9.65+step*i,end=x(n-1)+16.73,grey=[],ink=[];
 for(let i=0;i<n;i++)(i<t.spare?grey:ink).push(bar(x(i),16.73,isles?222.83:222.93,isles?242.34:242.24,!i,i===n-1,i<t.spare?SPARE:INK));
 h=grey.join('')+ink.join('')+[...Array(n)].map((_,i)=>T((x(i)+8.36).toFixed(2),236.1,String(t.max-i),9,LABEL,FAINT,'text-anchor="middle"')).join('');
 const q=t.conditions.map(s=>s.trim().toUpperCase()).filter(Boolean);
 const pill=(s,mx,px,tx,y,base,my)=>{const w=wide(s,LABEL,7.5),z=tx+w+2.9;
  return`<path d="M${px} ${y}H${z-3.6}a3.6 3.6 0 0 1 3.6 3.6v1.93a3.6 3.6 0 0 1-3.6 3.6H${px}Z" fill="${INK}"/>`+(isles?`<rect x="${mx}" y="${my}" width="9.8" height="10.2" rx="2" fill="#fff" stroke="${INK}"/>`:`<path d="${HEX(mx+4.51,my+5.21,5.21)}" fill="#fff" stroke="${INK}"/>`)+T(tx,base,s,7.5,LABEL,'#fff')};
 const P=isles?(q.length>1?[[-.9,4.5,10.45,222.51,229.81,222.04],[-.9,4.5,10.45,233.46,240.76,232.91]]:[[-.9,4.5,10.45,233.46,240.76,232.91]])
  :q.length>1?[[-4.58,0,5.05,220.57,227.86,219.99],[-1.4,2.6,8.54,232.65,239.94,232]]:[[-2.93,1.9,7.8,228,235.3,227.4]];
 const far=Math.max(end,...q.map((s,i)=>end+P[i][2]+wide(s,LABEL,7.5)+2.9)),k=Math.min(1,162/(far-9));
 h+=q.map((s,i)=>pill(s,end+P[i][0],end+P[i][1],end+P[i][2],...P[i].slice(3))).join('');
 return k<1?`<g transform="translate(9 242.9) scale(${k}) translate(-9 -242.9)">${h}</g>`:h}

/* ================= Card rendering ================= */
const BL={};
function calibrate(){for(const k in BL)delete BL[k]}
const bodyBase=(fs,lh)=>BL[fs+'/'+lh]??=baseline(`${fs}pt/${lh}pt ${TEXT}`);
/* Fit steps: [tracking, leading, font size]. The official cards use 9 pt with a leading of 10.0 to 10.5 pt. */
const STEPS=[[0,10.4,9],[0,10.2,9],[0,10,9],[-.005,10,9],[-.01,10,9],[-.015,9.9,9],[-.02,9.8,9]],OFFICIAL=STEPS.length;
for(let f=8.8;f>=7.4;f-=.2)STEPS.push([-.01,+(f*1.1).toFixed(2),+f.toFixed(1)]);
function render(c){
 const el=document.createElement('div'),col=tint(c);el.className='card star '+G.id;
 const tl=split(c.title,TITLE,13,G.titleMax),two=tl.length>1,nf=c.fields.length;
 const rules=nf===1?[two?51.8:isles?44:46]:c.fields.map((_,i)=>38.5+12.5*i+(two?11:0));
 const ends=isles?[[40,115],[45,121.7],[52,130],[56,146]]:[[39,129.2],[47,135.4],[52,146.2]],top=nf?rules.at(-1)+(nf===1?14:13):0;
 const limit=c.track?(c.track.kind==='options'?218.5:219):242.3,pre=c.preamble.trim();
 el.innerHTML=`<svg class="art" viewBox="0 0 180 252">${frame(c,col)}${fitT(9,15.04,curly(c.type).toUpperCase(),8,LABEL,col[0],101,false,.37)}${tl.map((s,i)=>fitT(9,26.4+12*i,s,13,TITLE,INK,G.titleMax+4,false,.11)).join('')}
  ${c.fields.map((f,i)=>{const y=rules[i];return T(9,y-1.6,curly(f).toUpperCase(),7.5,LABEL,FAINT)+`<path d="M9 ${y}H${(ends.find(e=>y<e[0])||[0,171])[1]}" stroke="${INK}"/>`}).join('')}${track(c.track)}</svg><div class="body"></div><div class="edge"></div>`;
 $('#lab').append(el);const body=$('.body',el),H=e=>e.getBoundingClientRect().height/PT;let step=0,over=0;
 for(;step<STEPS.length;step++){const[t,lh,fs]=STEPS[step],bl=bodyBase(fs,lh);
  let start=top||58;
  body.style.cssText=`font-size:${fs}pt;line-height:${lh}pt;letter-spacing:${t}em`;
  body.innerHTML=(pre?`<div class="pre"></div>`:'')+c.abilities.map(a=>`<div class="ab-">${marker(a.on,bl)}${lines(a.text,bl,col)}</div>`).join('');
  if(pre){const p=$('.pre',body),html=lines(pre,bl,col);
   for(const s of top?[top]:[43.1,40,37.1].map(v=>v+(two?10:0))){ // more lines start higher
    start=s;p.innerHTML=(top?isles?'':`<div class="gap" style="width:16pt;height:${64-s}pt"></div>`:`<div class="gap" style="width:${isles?56:44}pt;height:${52.5-s}pt"></div>`)+html;
    if(H(p)<=lh*([43.1,40].indexOf(s-(two?10:0))+1||9)+.5)break}
   if(c.abilities.length)p.style.paddingBottom=Math.max(58-start-H(p),3.2)+'pt'}
  body.style.top=start-bl+'pt';
  over=start-bl+H(body)-(lh-bl)-limit;if(over<=.05)break}
 el.remove();
 el.fit=step>=STEPS.length?{bad:true,lines:Math.ceil(over/8.2)}:{step,fs:STEPS[step][2]};
 return el}
function renderBack(c){
 const el=document.createElement('div'),col=tint(c),ic={...ICON0(),ref:D.backIcon,...D.backOwn},x=90,y=118;el.className='card star back '+G.id;
 const word=split(D.backWord,TITLE,19,150),type=split(c.type,LABEL,14,150);
 const cells=[[-3,-1,1],[-2,-1.0,2],[2,-1,3],[3,-1,1],[-2.5,0,2],[2.5,0,2],[-3,1,1],[-2,1,3],[2,1,2],[3,1,1]];
 el.innerHTML=`<svg class="art" viewBox="0 0 180 252">${isles?compass(x,y,1.75,col,true)+icon(ic,'outline',x,y,34.6,col)
   :cells.map(([a,b,t])=>`<path d="${HEX(x+a*22.4,y+b*19.4,11.7)}" fill="${col[t]}"/>`).join('')+icon(ic,'outline',x,y,38,col)}
  ${word.map((s,i)=>fitT(x,(word.length>1?34:44)+18*i,s,19,TITLE,INK,154,true)).join('')}${type.map((s,i)=>fitT(x,204+15*i,s,14,LABEL,col[0],154,true)).join('')}</svg>`+(D.backBorder===false?'':'<div class="edge"></div>');
 return el}

/* ================= Editor ================= */
function fitText(x){return x.bad?`The text is too long. Remove about ${x.lines} ${x.lines===1?'line':'lines'}.`:x.step===0?'The text fits at the standard spacing.':x.step<OFFICIAL?'The text fits with tighter spacing.':`The text fits at ${x.fs} pt. The official size is 9 pt.`}
function form(){
 const c=card(),t=c.track,F=$('#form'),own=c.colour[0]==='#';
 const opt=(o,v)=>o.map(([k,l])=>`<option value="${k}" ${k===v?'selected':''}>${l}</option>`).join('');
 F.innerHTML=`<div class="two"><label class="f">Title<input type="text" id="cTitle" value="${esc(c.title)}"></label><label class="f">Asset type<input type="text" id="cType" list="types" value="${esc(c.type)}"></label></div>
 <div class="two"><label class="f">Colour<select id="cCol">${opt([['','Automatic, from the type'],...Object.entries(TINTS).map(([k,v])=>[k,v[0]]),['own','Your own colour']],own?'own':c.colour)}</select></label><label class="f">Icon drawing<select id="cInk">${opt(Object.entries(INKS),c.ink)}</select></label></div>
 ${own?`<label class="f">Your own colour<input type="color" id="cOwn" value="${c.colour}"></label>`:''}
 <label class="f">Write-in fields, separated by commas<input type="text" id="cFields" value="${esc(c.fields.join(', '))}" placeholder="Name"></label>
 <label class="f">Opening text<textarea id="cPre" rows="1" placeholder="If you wield a...">${esc(c.preamble)}</textarea></label>
 <h2>Abilities</h2>
 ${c.abilities.map((a,i)=>`<div class="ab" data-a="${i}"><div class="btns"><label><input type="checkbox" ${a.on?'checked':''}> Marked at the start</label><button data-k="u" title="Underline, for a move name"><u>U</u></button><button data-k="i" title="Italic"><i>I</i></button><button data-k="b" title="Bold"><b>B</b></button><button data-k="-" title="Add an option">✶ Option</button><button data-k="_" title="Add a write-in line">Line</button><button data-k="c" title="Add a clock at the cursor">Clock</button><button data-k="t" title="Add a tally box at the cursor">Box</button><button data-k="up" aria-label="Move ability up">↑</button><button data-k="x" aria-label="Remove ability">✕</button></div><textarea aria-label="Ability ${i+1}" rows="2">${esc(a.text)}</textarea></div>`).join('')}
 <div class="btns"><button id="abAdd">Add ability</button></div>
 <p class="hint">_Text_ gives an underline, *text* gives italic and **text** gives bold. Start a line with “- ” for an option. “o Heavy | 5 integrity” gives a coloured choice row. “[clock 6]” gives a clock with 6 segments, and the text flows around it. “Name: ___ [ ]” gives a write-in line with a box. Move names get an underline automatically.</p>
 <h2>Track</h2>
 <div class="two"><label class="f">Kind<select id="tk">${opt([['','None'],['numbers','Numbers'],['options','Named states']],t?.kind||'')}</select></label>
 ${t?.kind==='numbers'?`<div class="two"><label class="f">Highest value<input type="number" id="tm" min="1" max="8" value="${t.max}"></label><label class="f">Grey boxes<input type="number" id="ts" min="0" max="8" value="${t.spare}"></label></div>`:t?.kind==='options'?`<label class="f">States, separated by commas<input type="text" id="to" value="${esc(t.options.join(', '))}"></label>`:''}</div>
 ${t?.kind==='numbers'?`<label class="f">Conditions, separated by commas<input type="text" id="tq" list="conds" value="${esc(t.conditions.join(', '))}" placeholder="Battered, Cursed"></label><datalist id="conds"><option>Out of action<option>Battered<option>Battered, Cursed</datalist><p class="hint">Grey boxes are for values that a later ability unlocks. A track can have two conditions.</p>`:''}`;
 const on=(id,fn)=>{const e=$('#'+id);if(e)e.oninput=()=>{fn(e.value,e);changed()}};
 const list=v=>v.split(',').map(s=>s.trim()).filter(Boolean),again=()=>{commit();form();draw()};
 const grow=e=>{e.style.height='auto';e.style.height=e.scrollHeight+4+'px'};
 on('cTitle',v=>c.title=v);on('cType',v=>c.type=v);on('cPre',(v,e)=>{c.preamble=v;grow(e)});grow($('#cPre'));on('cFields',v=>c.fields=list(v).slice(0,3).map(s=>s.replace(/:$/,'')));
 on('cOwn',v=>c.colour=v);on('cInk',v=>c.ink=v);
 $('#cCol').onchange=e=>{c.colour=e.target.value==='own'?tint(c)[0]:e.target.value;again()};
 on('to',v=>t.options=list(v).slice(0,4));on('tq',v=>t.conditions=list(v).slice(0,2));
 on('tm',v=>{t.max=Math.max(1,Math.min(8,Math.round(+v)||1));if(t.spare>t.max)$('#ts').value=t.spare=t.max});
 on('ts',v=>t.spare=Math.max(0,Math.min(t.max,Math.round(+v)||0)));
 $('#tk').onchange=e=>{const v=e.target.value;c.track=v==='numbers'?{kind:'numbers',max:/companion/i.test(c.type)?4:5,spare:0,conditions:/companion/i.test(c.type)?['Out of action']:/vehicle/i.test(c.type)?['Battered']:[]}:v?{kind:'options',options:['Fine','Fair','Foul']}:null;again()};
 $('#abAdd').onclick=()=>{c.abilities.push({on:!c.abilities.length,text:''});again();[...F.querySelectorAll('.ab textarea')].at(-1).focus()};
 for(const box of F.querySelectorAll('.ab')){const i=+box.dataset.a,a=c.abilities[i],ta=$('textarea',box);grow(ta);
  ta.oninput=()=>{a.text=ta.value;grow(ta);changed()};$('input',box).onchange=e=>{a.on=e.target.checked;changed()};
  box.onclick=e=>{const k=e.target.closest('[data-k]')?.dataset.k;if(!k)return;
   if(k==='x'){c.abilities.splice(i,1);again();return}
   if(k==='up'){if(i){c.abilities.splice(i-1,0,c.abilities.splice(i,1)[0]);again()}return}
   const s=ta.selectionStart,z=ta.selectionEnd,sel=ta.value.slice(s,z),wrap={u:'_',i:'*',b:'**'}[k];
   const ins=wrap?wrap+(sel||(k==='u'?'Move':'text'))+wrap:k==='c'?'[clock 4] ':k==='t'?'[box] ':'\n'+(k==='_'?'Name: ___':'- '+(sel||'Option'));
   ta.focus();ta.setRangeText(ins,wrap||sel&&k==='-'?s:z,z,'end');ta.dispatchEvent(new Event('input'))}}}

return{
 id:G.id,hash:G.hash,name:G.name,key:G.key,game:G.game,START,norm,blank,calibrate,render,renderBack,fitText,form,before,
 fonts:['Proxima Nova Condensed','Poster Gothic Round Heavy','Poster Gothic Round Bold'],
 w:180,h:252,zoom:1.7,types:G.types,moves:STAR_MOVES,
 accepts:d=>MODES.some(m=>m.game&&m.game===d?.game), // the two games share the card data, so one can take the cards of the other
 sub:c=>c.type,
 add:[['New card',()=>({...blank(),type:card().type,colour:card().colour})]],
 templates:G.templates,fromTemplate:t=>({...blank(),...structuredClone(t),official:true}),
 templateSub:t=>t.type,templateHint:`Search the ${G.templates.length} official assets`,
 iconHint:G.iconHint,chips:G.chips,
 optionsHtml:()=>`<br><label><input type="checkbox" id="oM" ${D.autoMoves?'checked':''}> Underline move names automatically</label>
 <label class="f" style="margin-top:10px">Your own move names, separated by commas<input type="text" id="oX" value="${esc(D.moves)}" placeholder="Hack the Mainframe"></label>`,
 optionsWire:AssetMode.optionsWire,merge:AssetMode.merge,
 creditOfficial:G.creditOfficial,creditLayout:G.creditLayout,
 creditBottom:AssetMode.creditBottom,cols:3,rows:3,gap:0,marks:AssetMode.marks,markStyle:AssetMode.markStyle}}

const StarMode=starMode({id:'starforged',hash:'starforged',name:'Starforged',game:'starforged',key:'starforged-forge-v1',titleMax:101,backIcon:'lorc/ringed-planet',
 types:['Command Vehicle','Module','Support Vehicle','Path','Companion','Deed'],templates:STAR_TEMPLATES,iconHint:'rocket',
 chips:['spaceship','rocket','robot','laser','planet','star','helmet','satellite','radar','engine','gear','circuit','alien','gun','shield','crystal','skull','eye','brain','dna','medical','wrench'],
 creditOfficial:'Includes text from Ironsworn: Starforged Assets by Shawn Tomkin, tomkinpress.com, CC BY 4.0, with possible changes.',
 creditLayout:'Card layout after Ironsworn: Starforged Assets by Shawn Tomkin.',
 cards:[
  {type:'Companion',title:'Salvage drone',icon:'delapouite/delivery-drone',fields:['Name'],track:{kind:'numbers',max:3,spare:0,conditions:['Out of action']},abilities:[
   {on:true,text:'Your drone sorts the wreckage of the Forge. When you Resupply or Gather Information by sending it into a derelict, add +1 and take +1 momentum on a hit.'},
   {on:false,text:'When you Check Your Gear for a spare part, you may roll +its health. On a strong hit with a match, the part has a history; envision who comes looking for it.'},
   {on:false,text:'When you Repair with the help of the drone, choose one.\n- Careful: Take +1 repair point.\n- Quick: Take +2 momentum on a hit.'}]},
  {type:'Path',title:'Storm chaser',icon:'lorc/lightning-storm',preamble:'If you fly into the storms that others avoid...',abilities:[
   {on:true,text:'When you Set a Course through a dangerous storm, add +1. On a strong hit, take +1 momentum.'},
   {on:false,text:'[clock 6] When you Face Danger inside a storm and score a miss, you may fill one segment of a six-segment clock and reroll any dice. When the clock is filled, the storm finds you; Pay the Price.'},
   {on:false,text:'When you Finish an Expedition that crossed a storm, mark 1 extra tick on your discoveries legacy track.'}]}]});
const IslesMode=starMode({id:'isles',hash:'sundered-isles',name:'Sundered Isles',game:'sundered-isles',key:'sundered-isles-forge-v1',titleMax:100,backIcon:'lorc/compass',
 types:['Command Vehicle','Incidental Vehicle','Module','Support Vehicle','Path','Companion','Deed'],templates:ISLES_TEMPLATES,iconHint:'anchor',
 chips:['ship','anchor','sail','cannon','compass','map','sword','pistol','skull','kraken','fish','shark','bird','island','wave','treasure','coin','rope','flag','ghost','moon','storm'],
 creditOfficial:'Includes text from Sundered Isles Assets by Shawn Tomkin, tomkinpress.com, CC BY-NC-SA 4.0, with possible changes. Not for sale.',
 creditLayout:'Card layout after Sundered Isles Assets by Shawn Tomkin.',
 cards:[
  {type:'Companion',title:'Ship’s cat',icon:'lorc/cat',fields:['Name'],track:{kind:'numbers',max:3,spare:0,conditions:['Out of action']},abilities:[
   {on:true,text:'Your cat walks the ship as if it were the captain. When you Hearten or Sojourn in its company, add +1.'},
   {on:false,text:'When you Gather Information below decks, the cat finds what does not belong. Roll +its health, and take +1 momentum on a hit.'},
   {on:false,text:'When you Endure Stress at sea, you may roll +its health. On a strong hit with a match, the crew takes it as a good omen; take +2 momentum.'}]},
  {type:'Path',title:'Lamplighter',icon:'lorc/lantern-flame',abilities:[
   {on:true,text:'You keep the old lights. When you Undertake an Expedition by night, choose one.\n- Burn bright: Add +1.\n- Burn low: Take +1 momentum on a hit.'},
   {on:false,text:'When you Explore a Waypoint that has a ruined light, you may Repair it. If you do, mark 1 tick on your discoveries legacy track.'},
   {on:false,text:'When you Swear an Iron Vow by the flame, reroll any dice. Name the flame.\nName: ___ [ ]'}]}]});
