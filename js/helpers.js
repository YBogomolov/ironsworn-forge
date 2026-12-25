/* Helpers and deck file checks. The modes and the app use them, so this file loads first. */
'use strict';
/* ================= Helpers ================= */
const $=(s,r=document)=>r.querySelector(s), PT=96/72;
const SHARED='asset-forge-v1';                  // storage prefix of the fonts and own icons, kept from the first version
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,10);
const curly=s=>String(s).replace(/(^|[\s(\[“])"/g,'$1“').replace(/"/g,'”').replace(/(^|[\s(\[“])'/g,'$1‘').replace(/'/g,'’');
function moveRegex(names,own){ // finds the move names in escaped text. "own" is the list that the user wrote
 const l=[...names,...String(own||'').split(/[\n,]/).map(s=>s.trim()).filter(Boolean)].sort((a,b)=>b.length-a.length);
 const q=s=>esc(s).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const many=l.filter(s=>/\s/.test(s)).map(q),one=l.filter(s=>!/\s/.test(s)).map(q);
 // A one-word move counts only after a lower-case word or comma, so that "Strike" at the start of a sentence stays plain.
 return new RegExp(`\\b(?:${many.join('|')})\\b|(?<=[a-z,)*] )(?:${one.join('|')})\\b(?! [A-Z])`,'g')}
const joinMoves=(a,b)=>[...new Set([a,b].flatMap(s=>s.split(/[\n,]/)).map(s=>s.trim()).filter(Boolean))].join(', ');
const ICON0=()=>({ref:'',scale:80,x:0,y:0,rot:0,flip:false});

/* ================= Deck files ================= */
/* A deck file can come from another person. Make each value the correct type, because numbers go into HTML without escape. */
const num=(v,d,lo,hi)=>{v=+(v??d);return Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):d};
const normCopies=v=>Math.round(num(v,1,0,99));
function normArt(o){ // the picture of an own icon
 if(typeof o?.data!=='string'||!/^data:image\//.test(o.data))return{};
 const f=o.fit;return{data:o.data,fit:Array.isArray(f)&&f.length===3&&f.every(Number.isFinite)?f:null}}
function normIcon(i){
 const art=normArt(i),ic={ref:String(i?.ref??''),scale:num(i?.scale,80,1,1000),x:num(i?.x,0,-500,500),y:num(i?.y,0,-500,500),rot:num(i?.rot,0,-360,360),flip:!!i?.flip,...art};
 if(art.data&&typeof i.src==='string'&&(isSvg(i.src)||/^data:image\//.test(i.src)))Object.assign(ic,{src:i.src,style:Object.hasOwn(STYLES,i.style)?i.style:'two'});
 return ic}
function normDeck(d,start){
 if(!d||!Array.isArray(d.cards))throw Error('This file is not a deck.');
 const n={...start,...d},own=normArt(d.backOwn);
 for(const k of['name','backWord','backIcon'])n[k]=String(n[k]??'');
 n.paper=n.paper==='Letter'?'Letter':'A4';n.backOwn=own.data?own:null;return n}
function modeOf(d){ // which mode does a deck file belong to?
 const g=MODES.find(m=>m.game&&m.game===d?.game);if(g)return g;
 const has=(...k)=>Array.isArray(d?.cards)&&d.cards.some(c=>k.some(x=>Array.isArray(c?.[x])));
 return has('features','dangers')?DelveMode:has('abilities')?AssetMode:M}
