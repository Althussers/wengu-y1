'use strict';
const $=(q,root=document)=>root.querySelector(q), $$=(q,root=document)=>Array.from(root.querySelectorAll(q));
const panel=$('#panel'),box=$('#lightbox'),courses=BOOK.courses,personal=BOOK.edition==='personal';
const key='wengu-year1-autumn-'+BOOK.edition+'-v1', registry=new Map(), chapters=new Map(), subjects=new Map();
const inline=/\{\{(\d+-\d+)\}\}/g,formula=/\[\[(.*?)\]\]/g;
const plain=s=>String(s||'').replace(inline,'').replace(formula,(_,f)=>f.replace(/\\(?:begin|end)\{[a-z]+\}|\\(?:left|right|quad|,)|[{}\\_^]/g,' ')).replace(/\*\*|==|__/g,'').trim();
const safe=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const num=i=>String(i+1).padStart(2,'0');
const icon=(name,sz=17)=>`<svg aria-hidden="true" width="${sz}" height="${sz}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${({fold:'M3 3l18 18M9.5 5.3A10 10 0 0 1 12 5c5.5 0 9 7 9 7a18 18 0 0 1-2.5 3.6M15 18.6A9 9 0 0 1 12 19c-5.5 0-9-7-9-7a20 20 0 0 1 3.6-4.5M10 10a3 3 0 0 0 4 4',unfold:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',zoom:'M4 9V4h5M15 4h5v5M4 15v5h5M15 20h5v-5',note:'M12 19h8M4 20l1-5L17 3l4 4L9 19zM15 5l4 4',again:'M4 9a8 8 0 1 1 .5 7M4 4v5h5',check:'m4 12 5 5L20 6',down:'m6 9 6 6 6-6'})[name]}"/></svg>`;
for (let c of courses){
 subjects.set(c.id,c);
 c.chapters.forEach((ch,ci)=>{
  chapters.set(ch.id,{c,ch,ci});
  let n=0;
  ch.blocks.forEach((r,i)=>{
   let skip=['head','excerpt','parallel'].includes(r.kind);
   const text=plain([r.t,r.q,r.body,r.ex,r.extra,r.src,...(r.opt||[]),...[].concat(...(r.table||[])),...(r.images||[])].filter(Boolean).join('\n'));
   registry.set(r.id,{c,ch,r,i,ci,number:skip?null:++n,text});
  });
 });
}
const atChapter=id=>chapters.get(id)||registry.get(id);
const bounded=(v,min,max,fallback)=>Number.isFinite(v)?Math.max(min,Math.min(v,max)):fallback;
const validPos=pos=>pos && chapters.has(pos.ch) && (!pos.id||registry.get(pos.id)?.ch.id===pos.ch) && Number.isFinite(pos.offset);
const initial=()=>({version:1,book:BOOK.edition,size:19,night:false,marks:[],repeat:[],drafts:{},checks:{},last:{},modes:{},open:{},details:{},subject:'gu'});
let state=initial(),storeOK=true,saveTimer,toastTimer,subject,ch,sections=[],ready=false,jumpToken=0,frame=0,searchText='',searchScope='all',lastList='marks',zoom=1,zoomStart=0,expandedNote=new Set(),touched=false;
function sanitize(d){
 const o=initial();
 o.size=Math.round(bounded(d?.size,16,27,19));o.night=d?.night===true;
 if(subjects.has(d?.subject))o.subject=d.subject;
 for(const k of ['marks','repeat'])if(Array.isArray(d?.[k]))o[k]=Array.from(new Set(d[k].filter(id=>registry.has(id)&&(k!=='repeat'||registry.get(id).r.hide))));
 for(const [id,{r}] of registry){
  const v=d?.drafts?.[id];
  if(typeof v==='string'&&v.length&&v.length<=6000)o.drafts[id]=v;
  const b=d?.checks?.[id];
  if(r.match&&['yes','no'].includes(b)&&o.drafts[id])o.checks[id]=b;
  if(typeof d?.open?.[id]==='boolean')o.open[id]=d.open[id];
  for(const t of ['photos','raw'])if(d?.details?.[id+'-'+t]===true)o.details[id+'-'+t]=true;
 }
 for(const c of courses){let p=d?.last?.[c.id];if(validPos(p)&&chapters.get(p.ch).c.id===c.id)o.last[c.id]={ch:p.ch,id:p.id||'',offset:p.offset}}
 for(const k of chapters.keys())if(['hide','show'].includes(d?.modes?.[k]))o.modes[k]=d.modes[k];
 return o;
}
try{state=sanitize(JSON.parse(localStorage.getItem(key)||'{}'))}catch{storeOK=false}
function say(t,n=1850){
 clearTimeout(toastTimer);$('[role=status]').textContent=t;
 if(n)toastTimer=setTimeout(()=>{$('[role=status]').textContent=''},n);
}
function flush(){
 clearTimeout(saveTimer);
 try{localStorage.setItem(key,JSON.stringify(state));storeOK=true}catch{if(storeOK)say('浏览器未允许保存，可在 Aa 导出进度。',3400);storeOK=false}
}
function save(soon=false){if(soon)flush();else{clearTimeout(saveTimer);saveTimer=setTimeout(flush,160)}}
function look(){
 document.documentElement.style.setProperty('--size',state.size+'px');
 document.body.classList.toggle('dark',state.night);
 $('meta[name=theme-color]').content=state.night?'#19221f':'#fbfaf6';
}
function buttonsMark(id){
 const yes=state.marks.includes(id);
 return `<button data-mark="${id}" class="flag ${yes?'saved':''}" aria-label="${yes?'取消标记':'标记这一段'}" aria-pressed="${yes}" title="${yes?'取消标记':'标记这一段'}"><svg width="17" height="20" viewBox="0 0 20 23" fill="${yes?'currentColor':'none'}" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round"><path d="M4 3h12v17l-6-4-6 4z"/></svg></button>`;
}
function img(src,label,cls='photo'){
 const data=BOOK.images[src];if(!data)return '';
 const alt=safe(label||'笔记配图');
 const pic=`<img src="${data.url}" width="${data.w}" height="${data.h}" alt="${alt}" loading="lazy" decoding="async">`;
 return `<button type="button" class="${cls}" data-pic="${src}" aria-label="放大查看 · ${alt}" title="点按放大">${pic}${cls==='photo'?'<span>'+icon('zoom',14)+alt+'</span>':''}</button>`;
}
function rich(s){
 const arr=[];
 const text=String(s||'').replace(/\*\*　/g,'** ').replace(formula,(_,expr)=>{arr.push(`<span class="math" tabindex="0">${BOOK.formula[expr]||safe(expr)}</span>`);return '\uE100'+(arr.length-1)+'\uE101'}).replace(inline,(_,src)=>{arr.push(img(src,'构件字形','glyph-small'));return '\uE100'+(arr.length-1)+'\uE101'});
 return safe(text).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/==(.+?)==/g,'<mark>$1</mark>').replace(/__(.+?)__/g,'<u>$1</u>').replace(/\uE100(\d+)\uE101/g,(_,i)=>arr[+i]);
}
function paragraph(v,poem=false){
 if(!v)return '';
 if(poem)return '<div class="poem">'+v.split('\n').map(line=>'<p>'+rich(line)+'</p>').join('')+'</div>';
 return v.split(/\n+/).filter(Boolean).map(line=>{
  const t=line.trim();
  if(/^\*\*[^*]+\*\*$/.test(t)&&t.length<35)return '<h5>'+rich(t)+'</h5>';
  let cl=t.startsWith('[[')?'formula':/^[A-Za-z“‘(]/.test(t)&&t.length>35?'en':'';
  return '<p'+(cl?' class="'+cl+'"':'')+'>'+rich(t)+'</p>'
 }).join('');
}
function grid(rows,title,parallel=false){
 if(!rows?.length)return '';
 if(parallel){
   const [titles,...pairs]=rows;
   return `<div class="compare">${titles.map((v,i)=>`<div><h5>${safe(v)}</h5>${pairs.map(pair=>pair[i]?'<p>'+safe(pair[i]).replace(/\n/g,'<br>')+'</p>':'').join('')}</div>`).join('')}</div>`;
 }
 return `<div class="tablebox" role="region" tabindex="0" aria-label="${safe(title)}"><table><thead><tr>${rows[0].map(v=>'<th scope="col">'+rich(v)+'</th>').join('')}</tr></thead><tbody>${rows.slice(1).map(cols=>'<tr>'+cols.map((v,j)=>!j?'<th scope="row">'+rich(v)+'</th>':'<td>'+rich(v)+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
}
function refList(refs,cls='refs'){
 if(!refs?.length)return '';
 return '<div class="'+cls+'">'+refs.map(([title,to])=>`<a href="#${to}" data-related>${safe(title)}<span> ↗</span></a>`).join('')+'</div>';
}
function external(refs){
 if(!refs?.length)return '';
 return '<div class="sources">'+refs.filter(r=>r[1].startsWith('https://')).map(([name,link])=>`<a href="${safe(link)}" target="_blank" rel="noopener noreferrer">${safe(name)} ↗</a>`).join('')+'</div>';
}
function region(b){
 const gallery=(b.images||[]).map(s=>{const m=s.match(/^\{\{([\d-]+)\}\}\s*(.+)/);return m?img(m[1],m[2]):''}).join('');
 return paragraph(b.body,b.kind==='poem')+grid(b.table,b.t,b.kind==='parallel')+
 (b.ex?'<div class="ex">'+paragraph(b.ex)+'</div>':'')+
 (gallery?`<details class="photos" ${state.details[b.id+'-photos']?'open':''}><summary>${subject.id==='ma'?'查看原图':'对照原图'} <small>${b.images.length} 张</small></summary><div class="gallery">${gallery}</div></details>`:'')+
 (b.extra?'<details class="raw" '+(state.details[b.id+'-raw']?'open':'')+'><summary>对照笔记</summary><div>'+paragraph(b.extra)+'</div></details>':'')+
 (b.src?'<div class="source">'+safe(b.src)+'</div>':'')+external(b.sources)+refList(b.refs);
}
function canFold(b){return !['head','parallel','excerpt'].includes(b.kind)}
function opened(b){
 if(!canFold(b))return true;
 if(typeof state.open[b.id]==='boolean')return state.open[b.id];
 const mode=state.modes[ch.id];
 return mode?mode==='show':!b.hide;
}
function symbols(id){
 if(!['h-sp0','h-sp2'].includes(id))return '';
 return '<div class="ipa" role="group" aria-label="点选音标"><span>点选音标</span>'+
 ['p','t','k','s','ʂ','ɕ','ʰ','m','n','ŋ','ʐ','j'].map(v=>'<button type="button" data-ipa="'+v+'">'+v+'</button>').join('')+
 '<button type="button" data-ipa="" aria-label="删去前一个符号">⌫</button></div>';
}
function addSymbol(button){
 const input=$('input[data-draft],#retryAnswer',button.closest('section,.retry'));
 if(!input)return;
 const symbol=button.dataset.ipa;
 let start=input.selectionStart, end=input.selectionEnd;
 if(!symbol&&start===end&&start>0)start--;
 if(symbol&&start===end&&input.value.length>=input.maxLength)return;
 input.setRangeText(symbol,start,end,'end');
 input.dispatchEvent(new Event('input',{bubbles:true}));
}

function answerControls(b){
 let id=b.id,v=state.drafts[id]||'',yes=state.checks[id],big=id==='x-autumn-test';
 if(!b.hide)return '';
 let input='';
 if(b.opt){
  input='<div class="options" role="group" aria-label="备选项">'+b.opt.map((op,i)=>{
   let k='ABCD'[i],picked=v===k;
   return `<button data-opt="${k}" aria-pressed="${picked}" class="${picked?(yes==='yes'?'right':'picked'):''}"><span>${k}</span><span>${rich(op).replace(/\n/g,'<br>')}</span></button>`;
  }).join('')+'</div>';
 }else if(b.match){
  input=`<div class="entry ${big?'long':''}">${big?`<textarea data-draft="${id}" maxlength="1600" spellcheck="false" aria-label="写下全诗" placeholder="在这里默写全诗" rows="5">${safe(v)}</textarea>`:`<input data-draft="${id}" type="text" autocapitalize="off" autocomplete="off" aria-label="填写答案" placeholder="${b.id.startsWith('g-guess')?'写一个今字':'写下答案'}" maxlength="150" value="${safe(v)}">`}<button data-check>核对</button></div>`;
 }else{
  input=`<div class="essay" ${v||expandedNote.has(id)?'':'hidden'}><textarea data-draft="${id}" aria-label="我的作答" maxlength="6000" placeholder="在这里写下自己的答案，或在纸上作答。" rows="4">${safe(v)}</textarea></div>`;
 }
 return input+symbols(id)+`<div class="feedback" aria-live="polite">${feedback(b)}</div>`;
}
function feedback(b){
 const result=state.checks[b.id];if(!result)return '';
 if(result==='yes')return '<span class="good">'+icon('check',16)+'与参考答案一致</span>';
 if(b.opt)return '<span class="miss">再想想，可换选项或看解析。</span>';
 const a=normalize(b.match[0]),v=normalize(state.drafts[b.id]);
 const pos=Array.from(v).findIndex((x,i)=>x!==Array.from(a)[i]);
 let msg='与参考写法有出入。';
 if(pos>=0&&/[\u3400-\u9fff]/.test(a)&&a.length>2)msg=`第 ${pos+1} 个字起有差异。`;
 else if(v.length<a.length&&a.startsWith(v))msg='前面的字一致，再补全试试。';
 return '<span class="miss">'+msg+(state.repeat.includes(b.id)?'已放进“再练”。':'')+'</span>';
}
function toggleLabel(b,on){return on?(b.hide?'收起答案':'收起'):b.hide?(b.opt?'看解析':b.match?'看答案':'看参考作答'):'看正文'}
function rowHTML(b){
 let rec=registry.get(b.id),id=b.id,on=opened(b),isAsk=b.hide,can=canFold(b);
 if(b.kind==='head')return `<section data-id="${id}" class="subhead"><div><h3>${safe(b.t)}</h3></div></section>`;
 let before=b.before?img(b.before.slice(2,-2),b.hide?'待辨字形':'“'+b.t+'”的笔记字形','glyph'):'';
 let top=`<div class="row-title">${rec.number?'<span class="no">'+num(rec.number-1)+'</span>':''}<h4>${rich(b.t)}</h4></div>`;
 let actions='';
 if(can){
  const fold=`<button data-reveal aria-expanded="${on}" aria-controls="a-${id}"><span>${toggleLabel(b,on)}</span>${icon('down',14)}</button>`;
  let marked=state.repeat.includes(id);
  actions=`<div class="answerbar">${fold}${isAsk&&!b.match?`<button data-write>${icon('note',15)}<span>${state.drafts[id]||expandedNote.has(id)?'收起作答':'写要点'}</span></button>`:''}${isAsk?`<button data-again aria-pressed="${marked}">${icon('again',15)}<span>${marked?'移出再练':'再练'}</span></button>`:''}</div>`;
 }
 return `<section data-id="${id}" class="${isAsk?'task':'read'} ${b.kind||''}${on?' opened':''}">${buttonsMark(id)}<div class="section-body">${b.tag?'<div class="tag">'+safe(b.tag)+'</div>':''}${before}${top}${b.q?'<div class="prompt">'+paragraph(b.q)+'</div>':''}${answerControls(b)}${actions}<div class="answer" id="a-${id}" ${on?'':'hidden'}>${region(b)}</div></div></section>`;
}
function isSticky(){return getComputedStyle($('header')).position==='sticky'}
function line(){return (isSticky()?$('header').offsetHeight:0)+$('.stick').offsetHeight+6}
function position(){
 if(!sections.length)return null;
 let lo=0,hi=sections.length-1,y=line();
 while(lo<hi){
  let mid=Math.ceil((lo+hi)/2);
  if(sections[mid].getBoundingClientRect().top<=y+1)lo=mid;else hi=mid-1;
 }
 let top=sections[lo].getBoundingClientRect().top;
 return scrollY<4||top>y+2?{ch:ch.id,id:'',offset:Math.round(scrollY)}:{ch:ch.id,id:sections[lo].dataset.id,offset:Math.round(y-top)};
}
function progress(){
 const h=document.documentElement.scrollHeight-innerHeight;
 $('.track div').style.transform='scaleX('+Math.max(0,Math.min(1,h>0?scrollY/h:0))+')';
}
function remember(now=false){
 if(!ready||!ch||!sections.length)return;
 state.subject=subject.id;state.last[subject.id]=position();save(now);progress();
}
function saveHistory(){
 if(!ready)return;
 const pos=position();remember(true);
 try{history.replaceState({...history.state,pos},'')}catch{}
}
function place(p,flash=false){
 const el=p.id&&sections[registry.get(p.id)?.i];
 if(!el){scrollTo(0,p.offset||0);return}
 const y=window.scrollY+el.getBoundingClientRect().top-line()+Math.max(0,Math.min(el.offsetHeight-5,p.offset||0));
 scrollTo(0,Math.max(0,y));
 if(flash){el.classList.add('target');setTimeout(()=>el.classList.remove('target'),1600)}
}
function menu(){
 return subject.chapters.map((x,i)=>(x.group?`<div class="groupname">${safe(x.group)}</div>`:'')+`<a ${ch===x?'class="active" aria-current="page"':''} href="#${x.id}"><small>${num(i)}</small><span>${safe(x.title)}</span></a>`).join('');
}
function alignMenu(where){
 const a=$('.active',where);if(!a)return;
 const diff=a.getBoundingClientRect().bottom-where.getBoundingClientRect().bottom;
 if(diff>0)where.scrollTop=Math.max(0,a.offsetTop-where.clientHeight*.4);
}
function refreshFold(){
 const all=ch.blocks.filter(canFold),hidden=all.filter(b=>!opened(b)).length;
 let show=all.length>0&&hidden===all.length;
 $('.fold').hidden=!all.length;$('.fold').dataset.mode=show?'show':'hide';
 $('.fold').innerHTML=icon(show?'unfold':'fold',16)+'<span>'+(show?(ch.practice?'显示答案':'显示正文'):(ch.practice?'遮住答案':'遮住正文'))+'</span>';
 $('.fold').title='本节'+(show?'全部展开':'只看题目')+'（H）';
}
function switchFold(){
 const mode=$('.fold').dataset.mode,was=position();
 state.modes[ch.id]=mode;
 for(let b of ch.blocks)delete state.open[b.id];
 render(near( 
     was.id?{...was,offset:0}:was
 ),false);save(true);
}
function near(p){return validPos(p)?p:{ch:ch.id,id:'',offset:0}}
function setRowOpen(el,on){
 const id=el.dataset.id,b=registry.get(id).r;
 state.open[id]=on;
 $('.answer',el).hidden=!on;
 el.classList.toggle('opened',on);
 const toggle=$('[data-reveal]',el);
 toggle.setAttribute('aria-expanded',String(on));$('span',toggle).textContent=toggleLabel(b,on);
 refreshFold();remember(true);
}
function render(p,flash=false){
 let token=++jumpToken;ready=false;
 if(panel.open)panel.close();if(box.open)box.close();
 const item=chapters.get(p.ch);
 subject=item.c;ch=item.ch;state.subject=subject.id;
 document.title=ch.title+' · '+subject.label+' · 温故大一上';
 $('nav').innerHTML=courses.map(c=>`<a href="#${c.id}" aria-label="${safe(c.label)}" ${subject===c?'class="active" aria-current="page"':''}><span>${c.label}</span><span>${c.short}</span></a>`).join('');
 $('#subject').textContent=subject.label;
 $('aside .toc').innerHTML=menu();
 $('#banner b').textContent='大一上　·　'+subject.title;
 $('#banner h1').textContent=ch.title;
 $('.stick strong').textContent=ch.title;
 $('.quick').innerHTML=subject.quick.map(([t,id])=>`<a href="#${id}">${safe(t)}</a>`).join('');
 $('#lead').innerHTML='<blockquote>'+rich(ch.lead)+'</blockquote>'+(ch.cta?refList([ch.cta],'startquiz'):'');
 $('article').innerHTML=ch.blocks.map(rowHTML).join('');
 sections=$$('article section');
 $('article').classList.toggle('reciting',state.modes[ch.id]==='hide');
 refreshFold();
 $('.credit').innerHTML=`<span>${safe(ch.src||subject.title+' · 复习整理')}</span><button data-scope>本课资料 ↗</button>`;
 let next=subject.chapters[item.ci+1];
 $('footer').innerHTML=`<a href="#${ch.id}">回到开头 ↑</a>${next?'<a href="#'+next.id+'">下一节　'+safe(next.title)+' →</a>':'<button class="menu-open">本课目录</button>'}`;
 $('#return').hidden=!history.state?.back;
 requestAnimationFrame(()=>{
  if(token!==jumpToken)return;
  alignMenu($('aside .toc'));place(p,flash);
  ready=true;remember(true);
 });
}
function route(id,opts={}){
 let result=atChapter(id),course=subjects.get(id)||result?.c||subjects.get(state.subject)||courses[0];
 let p={ch:result?.ch?.id||course.chapters[0].id,id:result?.r?.id||'',offset:0};
 if(opts.stored&&validPos(opts.stored))p=opts.stored;
 else if((!result||opts.reload&&p.ch===state.last[course.id]?.ch)&&validPos(state.last[course.id]))p=state.last[course.id];
 if(registry.has(id)&&canFold(result.r)){
  if(opts.practice&&result.r.hide)state.open[id]=false;
  else if(opts.reveal)state.open[id]=true;
 }
 render(p,!!result?.r&&!opts.stored&&!opts.reload);
}
function go(id,opts={}){
 if(!atChapter(id)&&!subjects.has(id))return;
 saveHistory();
 if(panel.open)panel.close();
 let same=location.hash==='#'+id;
 if(!same){
  try{history.pushState({back:!!opts.back},'','#'+id)}
  catch{location.hash=id;return}
 }
 route(id,opts);
}
function popup(title,body,view=''){
 panel.dataset.view=view;
 $('#dialogTitle').textContent=title;$('#body').innerHTML=body;
 if(!panel.open)panel.showModal();
 panel.scrollTop=0;
}
function openMenu(){
 popup(subject.title,'<div class="toc">'+menu()+'</div>','toc');
 const a=$('#body .active');if(a&&a.getBoundingClientRect().bottom>panel.getBoundingClientRect().bottom)panel.scrollTop=Math.max(0,a.getBoundingClientRect().top-panel.getBoundingClientRect().top-panel.clientHeight*.35);
}
function outline(){
 let p=position();
 const entries=ch.blocks.map(b=>{
  let r=registry.get(b.id);
  return `<a href="#${b.id}" class="${b.kind==='head'?'group ':''}${b.id===p?.id?'current':''}">${r.number?'<small>'+num(r.number-1)+'</small> ':''}${safe(plain(b.t))}</a>`;
 });
 popup('本节定位',`<div class="directory"><a href="#${ch.id}">回到本节开头 ↑</a>${entries.join('')}</div>`,'outline');
}
function scope(){
 const src=subject.sources;
 let s=`<div class="scope"><p>${safe(subject.scope)}</p><div class="directory">${subject.quick.map(([label,id])=>`<a href="#${id}">${safe(label)}<span>→</span></a>`).join('')}</div>${src.length?'<h3>本课底本</h3><ul>'+src.map(t=>'<li>'+safe(t)+'</li>').join('')+'</ul>':''}${subject.ref?.length?'<h3>补充核对</h3>'+external(subject.ref):''}<p class="note">${personal?'往年题保留原题或依题本分段整理。笔记中的说法和补充示范请结合教材判断。资料仅供个人复习。':'本版为独立编写的复习讲解和练习，不含个人资料、课堂原图和整份试卷。'} 资料链接需联网，正文可以离线阅读。</p></div>`;
 popup(subject.label+' · 题型与重点',s,'scope');
}
function hit(rec,q='',kind='search'){
 const {c,ch:cap,r,text}=rec;
 let value=kind==='drafts'?state.drafts[r.id]:(kind==='search'?text:plain(r.t));
 let lower=value.toLowerCase(),pos=q?lower.indexOf(q):-1;
 let start=Math.max(0,pos-20),end=Math.min(value.length,start+Math.max(85,q.length+24));
 let chunk=safe(value.slice(start,end));
 if(pos>=0)chunk=safe(value.slice(start,pos))+'<mark>'+safe(value.slice(pos,pos+q.length))+'</mark>'+safe(value.slice(pos+q.length,end));
 return `<a href="#${r.id}" class="hit" ${kind==='search'?'data-search-hit':''}><small>${safe(c.label)}　/　${safe(cap.title)}${kind==='drafts'?'　·　'+safe(plain(r.t).slice(0,27)):''}</small><div>${start?'…':''}${chunk}${end<value.length?'…':''}</div></a>`;
}
function search(){
 popup('搜索六科',`<input type="search" id="query" autocomplete="off" maxlength="80" placeholder="作品、原句、概念或题目" value="${safe(searchText)}" aria-label="搜索六科"><div class="tabs searchtabs"><button data-filter="all">全部六科</button><button data-filter="here">只看${subject.label}</button></div><div id="hits"></div>`,'search');
 const query=$('#query');
 let limit=36,hits=[];
 function paint(){
  let q=searchText.trim().toLowerCase();
  $$('.searchtabs button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===searchScope)));
  if(!q){$('#hits').innerHTML='<p>从当前科目开始查找。试试下面这些词。</p><div class="suggestions">'+['宾语前置','秋兴','车路','四呼','中介语','分部积分'].map(t=>'<button data-suggest>'+t+'</button>').join('')+'</div>';return}
  $('#hits').innerHTML='<p>'+(hits.length?'找到 '+hits.length+' 处':'没有找到。试试更短的词，或切换到全部六科。')+'</p>'+hits.slice(0,limit).map(rec=>hit(rec,q)).join('')+(hits.length>limit?'<button id="more">继续显示</button>':'');
 }
 function find(){
  searchText=query.value;
  const q=searchText.trim().toLowerCase();limit=36;
  hits=[];
  if(q){
   let found=new Set();
   for (let c of [subject,...courses.filter(c=>c!==subject)]){
    if(searchScope==='here'&&c!==subject)continue;
    let heads=[],body=[];
    for (let ca of c.chapters){
     const cap=ca.title.toLowerCase().includes(q);
     ca.blocks.forEach((b,i)=>{
       const r=registry.get(b.id);
       if(!found.has(b.id)){
        if((!i&&cap)||plain(b.t).toLowerCase().includes(q))heads.push(r);
        else if(r.text.toLowerCase().includes(q))body.push(r);
        else return;
        found.add(b.id);
       }
     });
    }
    hits.push(...heads,...body);
   }
  }
  paint();
 }
 query.oninput=find;query.focus();query.select();
 $('#body').onclick=e=>{
  let el=e.target.closest('button');if(!el||panel.dataset.view!=='search')return;
  if(el.id==='more'){limit+=36;paint()}
  if(el.dataset.filter){searchScope=el.dataset.filter;find()}
  if(el.hasAttribute('data-suggest')){searchScope='all';query.value=el.textContent;find()}
 };
 find();
}
function list(kind=lastList){
 lastList=kind;
 const ids=kind==='drafts'?Object.keys(state.drafts).filter(id=>state.drafts[id].trim()):state[kind];
 const labs={marks:'书签',repeat:'再练',drafts:'我的作答'};
 const empty={marks:'点正文右侧的书签，留下想再读的段落。',repeat:'核对有误的题会自动放在这里。主观题也可以手动点“再练”。',drafts:'在题目下写字或选择选项后，可以在这里找回作答。'};
 const options=Object.keys(labs).map(k=>`<button data-list="${k}" aria-pressed="${k===kind}">${labs[k]} ${k==='drafts'?Object.keys(state.drafts).length:state[k].length}</button>`).join('');
 const body=ids.map(id=>{let h=hit(registry.get(id),'',kind);return kind==='repeat'?h.replace('class="hit"', 'class="hit" data-retry="'+id+'"'):h}).join('');
 popup('我的标记',`<div class="tabs">${options}</div>${kind==='repeat'&&ids.length?'<p>点题目从空白开始，核对一致后自动移出。主观题请自行对照。</p><button id="retryAll">重练这组 →</button>':''}${body||'<p>'+empty[kind]+'</p>'}`,'marks');
}
// Review in a clean copy. A previous answer stays available until the next submission.
let reviewIDs=[],reviewIndex=0;
function startRetry(id){
 reviewIDs=state.repeat.filter(k=>registry.get(k)?.r.hide);
 reviewIndex=Math.max(0,reviewIDs.indexOf(id));
 retry();
}
function retry(){
 if(!reviewIDs.length)return list('repeat');
 const id=reviewIDs[reviewIndex],rec=registry.get(id),r=rec.r;
 const previous=state.drafts[id]||'';
 const figure=r.before?img(r.before.slice(2,-2),'待辨字形','glyph'):'';
 const material=id.startsWith('s-disc')||id==='s-voice'?['s-source','s-t1','s-t2','s-t3']:['g-source','g-translation','g-change','g-dip'].includes(id)?['g-yuan']:id==='d-q8'?['d-poems']:[];
 const read=material.length?'<details class="material"><summary>查看题面材料</summary>'+material.map(k=>region(registry.get(k).r)).join('')+'</details>':'';
 const controls=r.opt?'<div class="options">'+r.opt.map((opt,i)=>`<button data-pick="${'ABCD'[i]}" aria-pressed="false"><span>${'ABCD'[i]}</span><span>${rich(opt).replace(/\n/g,'<br>')}</span></button>`).join('')+'</div>':
  `<textarea id="retryAnswer" aria-label="本次作答" rows="${r.match&&id!=='x-autumn-test'?2:4}" maxlength="${r.match&&id!=='x-autumn-test'?150:6000}" placeholder="${r.match?(id.startsWith('g-guess')?'写一个今字':'再写一次答案'):'写下这次的要点，或在纸上作答'}"></textarea>`;
 const old=previous?'<details class="past"><summary>上次作答</summary><p>'+safe(previous).replace(/\n/g,'<br>')+'</p></details>':'';
 popup('再练　'+(reviewIndex+1)+' / '+reviewIDs.length,`<div class="retry"><small>${rec.c.label}　·　${safe(rec.ch.title)}</small><div class="retry-title">${figure}<h3>${rich(r.t)}</h3></div>${r.q?paragraph(r.q):''}${read}${controls}${symbols(id)}<div id="retryResult" aria-live="polite"></div><div class="retry-buttons">${!r.opt?'<button id="retryCheck">'+(r.match?'核对并保存':'保存作答')+'</button>':''}<button id="retryShow">看参考答案</button></div><div id="retryKey" hidden>${region(r)}</div>${old}<div class="retry-nav"><button id="retryRemove">移出再练</button><a data-related href="#${id}">回到原题 ↗</a><button id="retryNext">${reviewIndex===reviewIDs.length-1?'返回列表':'下一题 →'}</button></div></div>`,'retry');
 function update(){
  $('#retryRemove').textContent=state.repeat.includes(id)?'移出再练':'加入再练';
  reviewButtonForCurrent();save(true);
 }
 function reviewButtonForCurrent(){
  if(rec.ch.id!==ch.id)return;
  const node=sections[rec.i];
 
  const focused=node.querySelector('textarea,input');
  // Synchronize edited answers without remounting other questions or shifting the page.
  if(focused&&state.drafts[id]!==undefined){
   focused.value=state.drafts[id];
   if(!r.match){$('.essay',node).hidden=false;$('[data-write] span',node).textContent='收起作答'}
  }
  if(r.opt){
   for(let option of $$('[data-opt]',node)){
    const picked=option.dataset.opt===state.drafts[id];
    option.setAttribute('aria-pressed',String(picked));
    option.classList.toggle('picked',picked&&state.checks[id]==='no');
    option.classList.toggle('right',picked&&state.checks[id]==='yes');
   }
  }
  $('.feedback',node).innerHTML=feedback(r);reviewButton(node);
 }
 function submit(v){
  if(!(r.match?normalize(v):String(v||'').trim())){$('#retryResult').textContent='写下答案后再保存。';return}
  state.drafts[id]=v;
  if(!r.match){$('#retryResult').textContent='已保存，请自行对照参考答案。';update();return}
  const good=r.match.some(a=>normalize(a)===normalize(v));
  state.checks[id]=good?'yes':'no';putRepeat(id,!good);
  $('#retryResult').innerHTML=good?'<span class="good">'+icon('check',16)+'与参考答案一致，已移出再练。</span>':feedback(r);
  for(let btn of $$('[data-pick]')){
   const selected=btn.dataset.pick===v;
   btn.classList.toggle('picked',selected&&!good);btn.classList.toggle('right',selected&&good);
   btn.setAttribute('aria-pressed',String(selected));
  }
  update();
 }
 $('#retryRemove').textContent=state.repeat.includes(id)?'移出再练':'加入再练';
 for(let opt of $$('[data-pick]'))opt.onclick=()=>submit(opt.dataset.pick);
 if($('#retryCheck'))$('#retryCheck').onclick=()=>submit($('#retryAnswer').value);
 if($('#retryAnswer'))$('#retryAnswer').oninput=()=>{$('#retryResult').textContent=''};
 $('#retryShow').onclick=()=>{let el=$('#retryKey');el.hidden=!el.hidden;$('#retryShow').textContent=el.hidden?'看参考答案':'收起答案'};
 $('#retryRemove').onclick=()=>{
  putRepeat(id,!state.repeat.includes(id));update();
  if($('#retryResult .miss'))$('#retryResult').innerHTML=feedback(r);
 };
 $('#retryNext').onclick=()=>{if(++reviewIndex>=reviewIDs.length)list('repeat');else retry()};
}

function preparePaper(){
 for(let e of $$('.paper-text'))e.remove();
 for(let s of sections){
  if(!s.classList.contains('task'))continue;
  const id=s.dataset.id, b=registry.get(id).r, v=state.drafts[id]||'';
  const node=document.createElement('div');node.className='paper-text';
  if(v.trim()&&!document.body.classList.contains('blank-paper')){
   node.textContent='我的作答　'+v;
  }else if(!b.opt){
   node.classList.add('paper-line');
   if(!b.match)node.classList.add('paper-essay');
   if(id==='x-autumn-test')node.classList.add('paper-poem');
  }
  if(node.textContent||node.classList.contains('paper-line'))$('.answerbar',s).before(node);
 }
}
function finishPaper(){
 document.body.classList.remove('blank-paper');
 for(let e of $$('.paper-text'))e.remove();
}
function printChapter(blank){
 panel.close();
 document.body.classList.toggle('blank-paper',blank);
 preparePaper();requestAnimationFrame(()=>window.print());
}
addEventListener('beforeprint',preparePaper);
addEventListener('afterprint',finishPaper);

function settings(){
 const hasQuiz=ch.blocks.some(b=>b.hide);
 let msg=storeOK?'读到的位置、标记和作答保存在当前浏览器。换设备、换文件位置或清理浏览器数据前，请先导出。':'浏览器存储不可用。本次仍可作答和导出，关闭页面后记录可能丢失。';
 popup('阅读设置',`<div class="row"><b>正文字号</b><div class="stepper"><button id="less" aria-label="减小字号">−</button><span id="size">${state.size}</span><button id="plus" aria-label="增大字号">＋</button></div></div>
 <div class="row"><b>夜间阅读</b><button id="night" aria-pressed="${state.night}">${state.night?'关闭':'开启'}</button></div>
 <div class="row print-row"><b>本节内容</b><div><button id="print">打印本节</button>${hasQuiz?'<button id="blankPrint">打印空卷</button>':''}</div></div>
 <p class="note">按当前展开状态打印，原图和笔记附录除外。${hasQuiz?'空卷保留题面材料，隐藏已填内容和答案。':''}</p>
 <h3>本机进度</h3><p>${msg} 进度不会跨设备自动同步。</p>
 <div class="tabs io"><button id="export">导出进度</button><button id="import">导入进度</button><input hidden id="load" type="file" accept=".json,application/json"></div><div id="ioResult" role="alert"></div>
 <h3>温故 · 大一上${personal?'个人版':'精读版'}</h3><p>${personal?'六门课共 '+chapters.size+' 节。含 199 道自测题。':'六门课共 '+chapters.size+' 节。独立精读版不含原卷和课堂原图。'} <a style="text-decoration:underline" href="plain.html">分科阅读版</a> · 首次打开请联网，图片会分批缓存。按 / 搜索，按 H 切换本节遮挡。</p>`,'settings');
 function resize(n){
  const p=position(),el=registry.get(p.id);
  const ratio=el?p.offset/sections[el.i].offsetHeight:0;
  state.size=bounded(state.size+n,16,27,19);look();$('#size').textContent=state.size;
  if(el)p.offset=sections[el.i].offsetHeight*ratio;place(p);remember(true);
 }
 $('#less').onclick=()=>resize(-1);$('#plus').onclick=()=>resize(1);
 $('#night').onclick=()=>{state.night=!state.night;look();save(true);$('#night').textContent=state.night?'关闭':'开启';$('#night').setAttribute('aria-pressed',String(state.night))};
 $('#print').onclick=()=>printChapter(false);
 if(hasQuiz)$('#blankPrint').onclick=()=>printChapter(true);
 $('#export').onclick=()=>{
  remember(true);
  const url=URL.createObjectURL(new Blob([JSON.stringify({format:'wengu-y1-1',savedAt:new Date().toISOString(),progress:state})],{type:'application/json'}));
  let a=document.createElement('a');a.href=url;a.download='温故大一上-'+(personal?'个人版':'精读版')+'-进度-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
  $('#ioResult').textContent='已生成本版进度文件，包含作答，请妥善保存。';
 };
 $('#import').onclick=()=>$('#load').click();
 $('#load').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
   if(f.size>6000000)throw new Error();
   let data=JSON.parse(await f.text());
   if(data.format!=='wengu-y1-1'||data.progress?.book!==BOOK.edition||data.progress?.version!==1||!Array.isArray(data.progress.marks))throw new Error();
   let restored=sanitize(data.progress);
   if(panel.dataset.view!=='settings')return;
   $('#ioResult').innerHTML=`<p>备份有 ${restored.marks.length} 处书签、${Object.keys(restored.drafts).length} 条作答。恢复会替换本版现有进度，建议先导出当前记录。</p><button id="confirm-restore">确认恢复</button>`;
   $('#confirm-restore').onclick=()=>{state=restored;expandedNote.clear();look();save(true);try{history.replaceState(null,'','#'+state.subject)}catch{}route(state.subject);say('进度已恢复')};
  }catch{if($('#ioResult'))$('#ioResult').textContent='无法读取此文件，请选择本版导出的 JSON 进度文件。'}
  e.target.value='';
 };
}
function reviewButton(el){
 const id=el.dataset.id,b=$('[data-again]',el);if(!b)return;
 const on=state.repeat.includes(id);
 b.setAttribute('aria-pressed',String(on));$('span',b).textContent=on?'移出再练':'再练';
}
function putRepeat(id,on){
 state.repeat=state.repeat.filter(k=>k!==id);if(on)state.repeat.unshift(id);
}
function normalize(v){
 let w=String(v||'').normalize('NFKC').trim().toLowerCase().replace(/−/g,'-');
 if(/^[+-]?\d+(?:\.\d+)?$/.test(w))return String(Number(w));
 return w.replace(/[，、。,.！？；：、“”‘’《》【】()（）!?:;\[\]\s'"·]/gu,'').replace(/−/g,'-');
}
function check(el,value){
 const id=el.dataset.id,b=registry.get(id).r;
 const v=typeof value==='string'?value:$('[data-draft]',el)?.value;
 if(!normalize(v)){if($('[data-draft]',el))$('[data-draft]',el).focus();$('.feedback',el).textContent='先填一个答案，或直接看解析。';return}
 state.drafts[id]=v;
 const ok=b.match.some(a=>normalize(a)===normalize(v));
 state.checks[id]=ok?'yes':'no';putRepeat(id,!ok);
 for(let opt of $$('[data-opt]',el)){
  const active=opt.dataset.opt===v;
  opt.setAttribute('aria-pressed',String(active));
  opt.classList.toggle('picked',active&&!ok);opt.classList.toggle('right',active&&ok);
 }
 $('.feedback',el).innerHTML=feedback(b);
 reviewButton(el);
 const fb=$('.feedback',el).getBoundingClientRect();
 const height=window.visualViewport?.height||innerHeight;
 if(fb.bottom>height-16)scrollBy(0,fb.bottom-height+25);
 remember(true);
}
function picture(b){
 let info=BOOK.images[b.dataset.pic],target=$('img',box);
 target.src=info.url;target.alt=$('img',b).alt;
 $('.viewer-head b',box).textContent=target.alt;
 box.showModal();
 let pan=$('.pan',box);
 zoomStart=Math.min(pan.clientWidth-32,(pan.clientHeight-32)*info.w/info.h,Math.max(550,info.w));
 function magnify(n){
  const old=zoom,wide=target.clientWidth,left=(pan.scrollLeft+pan.clientWidth/2)/Math.max(wide,pan.clientWidth),top=(pan.scrollTop+pan.clientHeight/2)/Math.max(pan.scrollHeight,pan.clientHeight);
  zoom=bounded(n,1,6,1);
  target.style.width=zoomStart*zoom+'px';
  pan.scrollLeft=left*pan.scrollWidth-pan.clientWidth/2;pan.scrollTop=top*pan.scrollHeight-pan.clientHeight/2;
 }
 magnify(1);
 box.onclick=e=>{
  const b=e.target.closest('[data-zoom]');
  if(e.target===target)return magnify(zoom===1?2.3:1);
  if(!b)return;
  const type=b.dataset.zoom;
  if(type==='close')box.close();else magnify(type==='fit'?1:zoom*(type==='in'?1.4:1/1.4));
 };
}
function handleClick(e){
 const t=e.target.closest('button,a,summary');if(!t)return;
 if(t.hasAttribute('data-ipa'))return addSymbol(t);
 if(t.id==='retryAll')return startRetry();
 if(t.hasAttribute('data-retry')){e.preventDefault();return startRetry(t.dataset.retry)}
 if(t.matches('a[href^="#"]')&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.shiftKey){
   let id=t.hash.slice(1);if(!subjects.has(id)&&!atChapter(id))return;
   e.preventDefault();
   const show=t.hasAttribute('data-search-hit')||t.hasAttribute('data-related')||t.closest('dialog[data-view="marks"]')&&lastList==='marks'&&!registry.get(id)?.r.hide;
   return go(id,{reveal:!!show,practice:t.hasAttribute('data-related'),back:t.hasAttribute('data-related')||t.classList.contains('hit')});
 }
 const el=t.closest('article section'),id=el?.dataset.id;
 if(t.matches('[data-mark]')){
   const had=state.marks.includes(id);
   if(had)state.marks=state.marks.filter(k=>k!==id);else state.marks.unshift(id);
   t.outerHTML=buttonsMark(id);save(true);say(had?'已取消标记':'已加到书签',1100);return;
 }
 if(t.matches('[data-pic]'))return picture(t);
 if(t.matches('[data-reveal]')){
   const expand=!el.classList.contains('opened');
   setRowOpen(el,expand);
   if(expand){
     const y=$('.answer',el).getBoundingClientRect().top;
     if(y>innerHeight-105)scrollBy(0,Math.max(0,y-innerHeight*.55));
   }
   return;
 }
 if(t.matches('[data-opt]'))return check(el,t.dataset.opt);
 if(t.matches('[data-check]'))return check(el);
 if(t.matches('[data-again]')){
  const yes=!state.repeat.includes(id);putRepeat(id,yes);reviewButton(el);$('.feedback',el).innerHTML=feedback(registry.get(id).r);save(true);say(yes?'已加入再练':'已移出再练');return;
 }
 if(t.matches('[data-write]')){
  let area=$('.essay',el);area.hidden=!area.hidden;
  if(area.hidden)expandedNote.delete(id);else{expandedNote.add(id);$('textarea',area).focus()}
  $('span',t).textContent=area.hidden?(state.drafts[id]?'我的作答':'写要点'):'收起作答';return;
 }
 if(t.matches('#chapters,.menu-open'))return openMenu();
 if(t.matches('#find'))return search();
 if(t.matches('.outline'))return outline();
 if(t.matches('.marks'))return list();
 if(t.matches('[data-list]'))return list(t.dataset.list);
 if(t.matches('#scope,[data-scope]'))return scope();
 if(t.matches('#type'))return settings();
 if(t.matches('#close'))return panel.close();
 if(t.matches('#return'))return history.back();
 if(t.matches('.fold'))return switchFold();
}
document.addEventListener('click',handleClick);
document.addEventListener('mousedown',e=>{if(e.target.closest('[data-ipa]'))e.preventDefault()});
for(const d of [panel,box])d.addEventListener('click',e=>{
 if(e.target!==d)return;
 const r=d.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();
});
document.addEventListener('input',e=>{
 let t=e.target;if(!t.hasAttribute('data-draft'))return;
 const id=t.dataset.draft;
 if(t.value)state.drafts[id]=t.value;else delete state.drafts[id];
 delete state.checks[id];$('.feedback',t.closest('section')).innerHTML='';save();
});
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.altKey||e.metaKey||e.ctrlKey||box.open)return;
 if(e.key==='Enter'&&e.target.matches('input[data-draft]')){e.preventDefault();check(e.target.closest('section'));return}
 if(e.target.matches('input,textarea')||panel.open)return;
 if(e.key==='/'){e.preventDefault();search()}
 if(e.key.toLowerCase()==='h'){e.preventDefault();switchFold()}
});
try{history.scrollRestoration='manual'}catch{}
let currentURL=location.href;
addEventListener('popstate',e=>{remember(true);currentURL=location.href;route(location.hash.slice(1),{stored:e.state?.pos})});
addEventListener('hashchange',()=>{if(location.href!==currentURL){currentURL=location.href;route(location.hash.slice(1))}});
addEventListener('scroll',()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;remember()})},{passive:true});
addEventListener('pagehide',()=>{remember(true);flush()});
addEventListener('visibilitychange',()=>{if(document.hidden){remember(true);flush()}});
addEventListener('resize',progress);
document.addEventListener('toggle',e=>{
 let t=e.target;if(!t.matches('article details')||!t.isConnected)return;
 const id=t.closest('section').dataset.id+'-'+t.className;
 if(t.open)state.details[id]=true;else delete state.details[id];
 remember(true);
},true);
look();route(location.hash.slice(1),{reload:window.performance?.getEntriesByType?.('navigation')?.[0]?.type==='reload'});
if(!storeOK)say('当前浏览器无法保存，关闭前可从 Aa 导出进度。',4000);
document.getElementById('start')?.remove();
document.body.classList.remove('booting');
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)){
 try {
 navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(()=>navigator.serviceWorker.ready).then(reg=>{
   if(!navigator.connection?.saveData && reg.active) reg.active.postMessage('warm');
 }).catch(()=>{});
 }catch{}
}
