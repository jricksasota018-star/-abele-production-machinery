let DATA=[];
const $=id=>document.getElementById(id);
const STORAGE='abele_pm_progress_v1';
const SESSION='abele_pm_session_v1';
const THEME_KEY='abele_pm_theme_v1';
let P={answered:0,correct:0,stats:{},history:[]};
let S={items:[],pos:0,mode:'mixed'};

function loadP(){try{P=JSON.parse(localStorage.getItem(STORAGE))||P}catch(e){}}
function saveP(){localStorage.setItem(STORAGE,JSON.stringify(P));renderStats()}
function saveS(){localStorage.setItem(SESSION,JSON.stringify(S))}
function shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function uniq(a){return [...new Set(a)]}
function scoreOf(id){return P.stats[id]||{right:0,wrong:0,streak:0}}
function weakScore(e){let s=scoreOf(e.id);return s.wrong*3-s.right-s.streak*0.5}
function cats(){return [...new Set(DATA.map(x=>x.category))].sort()}
function renderStats(){let mast=0,miss=0;Object.values(P.stats).forEach(s=>{if(s.right>=3&&s.streak>=2)mast++;if(s.wrong>s.right)miss++});$('answered').textContent=P.answered;$('accuracy').textContent=P.answered?Math.round(P.correct/P.answered*100)+'%':'0%';$('mastered').textContent=mast;$('missed').textContent=miss;let h=P.history.slice(-6).reverse();$('history').innerHTML=h.length?h.map(x=>`<div>${x.date}: ${x.score}/${x.total} (${x.mode})</div>`).join(''):'<div class="tiny">No completed sets yet.</div>'}
function tokenize(s){return (s||'').toLowerCase().replace(/[^a-z0-9\s]/g,' ').split(/\s+/).filter(w=>w&&w.length>2)}
function titleScope(e){let parts=(e.standard||'').split('–');return parts.slice(1).join('–').trim()||e.standard}
function similarity(a,b){
  let ta=tokenize([a.term,a.definition,titleScope(a)].join(' ')), tb=tokenize([b.term,b.definition,titleScope(b)].join(' '));
  let sb=new Set(tb), common=0; ta.forEach(x=>{if(sb.has(x))common++});
  let score=common;
  if(a.category===b.category)score+=4;
  if(a.standard_code===b.standard_code)score+=6;
  let pa=(a.standard_code||'').split(':')[0], pb=(b.standard_code||'').split(':')[0]; if(pa===pb)score+=1;
  let sa=titleScope(a).toLowerCase(), sbt=titleScope(b).toLowerCase();
  if(sa.includes('methods of test') && sbt.includes('methods of test'))score+=2;
  if(sa.includes('specifications') && sbt.includes('specifications'))score+=2;
  if(sa.includes('terminology') && sbt.includes('terminology'))score+=2;
  return score;
}
function hardDistractors(e,count=8){
  let others=DATA.filter(x=>x.id!==e.id).map(x=>({x,score:similarity(e,x)}));
  others.sort((a,b)=>b.score-a.score);
  return others.slice(0,Math.max(count,20)).map(o=>o.x.id);
}
function distractorIds(e){return uniq([...(e.distractors||[]),...hardDistractors(e,12)]).filter(id=>DATA[id]&&id!==e.id)}
function standardOptions(e,ds){
  let all=ds.map(id=>DATA[id]).filter(Boolean);
  all.sort((a,b)=>similarity(e,b)-similarity(e,a));
  let chosen=[];
  for(let cand of all){
    if(cand.standard_code!==e.standard_code && !chosen.includes(cand.standard_code)) chosen.push(cand.standard_code);
    if(chosen.length>=3) break;
  }
  while(chosen.length<3){
    let extra=shuffle(DATA).find(x=>x.standard_code!==e.standard_code && !chosen.includes(x.standard_code));
    if(!extra) break; chosen.push(extra.standard_code)
  }
  return shuffle([e.standard_code,...chosen.slice(0,3)]);
}
function buildQuestion(e,mode){
  if(mode==='mixed')mode=shuffle(['def2term','term2def','term2std'])[0];
  let ds=distractorIds(e);
  if(mode==='def2term'){
    let opts=uniq([e.term,...ds.map(id=>DATA[id].term)]).slice(0,10);
    opts=shuffle(opts).slice(0,4); if(!opts.includes(e.term)) opts[3]=e.term;
    return {type:'Definition → Term',q:`Which term BEST matches this definition? “${e.definition}”`,answer:e.term,opts:shuffle(opts)};
  }
  if(mode==='term2def'){
    let pool=ds.map(id=>DATA[id].definition).filter(Boolean);
    pool.sort((a,b)=>b.length-a.length);
    let opts=uniq([e.definition,...pool]).slice(0,12);
    opts=shuffle(opts).slice(0,4); if(!opts.includes(e.definition)) opts[3]=e.definition;
    return {type:'Term → Definition',q:`Which is the MOST accurate definition of “${e.term}”?`,answer:e.definition,opts:shuffle(opts)};
  }
  return {type:'Term → Standard',q:`The term “${e.term}” belongs to which PAES/PNS standard in your reviewer?`,answer:e.standard_code,opts:standardOptions(e,ds)};
}
function start(){
  let mode=$('mode').value,topic=$('topic').value;
  let pool=DATA.filter(x=>topic==='all'||x.category===topic);
  if(mode==='weak'){
    pool=pool.filter(x=>{let s=scoreOf(x.id);return s.wrong>s.right||s.wrong>0});
    if(!pool.length){alert('Wala ka pang weak items. Sagutan muna ang mixed set.');return}
    pool.sort((a,b)=>weakScore(b)-weakScore(a));
  } else pool=shuffle(pool);
  let chosen=pool.slice(0,Math.min(20,pool.length));
  S={items:chosen.map(e=>({id:e.id,q:buildQuestion(e,mode==='weak'?'mixed':mode),chosen:null,done:false})),pos:0,mode};
  saveS(); render();
}
function resume(){try{let x=JSON.parse(localStorage.getItem(SESSION));if(x&&x.items&&x.items.length){S=x;render()}else alert('Wala pang saved session.')}catch(e){alert('Wala pang saved session.')}}
function choose(val){let it=S.items[S.pos];if(it.done)return;it.done=true;it.chosen=val;let e=DATA[it.id],ok=val===it.q.answer;P.answered++;if(ok)P.correct++;let st=scoreOf(e.id);if(ok){st.right++;st.streak++}else{st.wrong++;st.streak=0}st.last=Date.now();P.stats[e.id]=st;saveP();saveS();render()}
function explainByType(e,qtype){
  let scope=titleScope(e), lower=e.definition.toLowerCase();
  let lead=`According to ${e.standard_code}, this term is under “${scope}.”`;
  if(qtype==='Term → Standard') return `${lead} The key clue is the scope of the standard itself. Match whether the term belongs to terminology, specifications, or methods of test before focusing on the exact standard code.`;
  if(lower.includes('ratio')) return `${lead} This is a ratio-type concept, so be careful with the exact numerator and denominator.`;
  if(lower.includes('power')) return `${lead} Focus on where the power is measured or required. Pre-board traps often interchange input power, output power, and power requirement.`;
  if(lower.includes('distance')) return `${lead} First identify the two reference points being measured, then choose the term.`;
  if(lower.includes('component')||lower.includes('part')) return `${lead} This is a component/function item, so connect the part name with its exact role in the machine.`;
  if(lower.includes('rate')) return `${lead} “Rate” questions usually mean quantity per unit time or area, often contrasting actual/effective versus theoretical values.`;
  return `${lead} Focus on the exact function and scope of the term, not just familiar keywords.`;
}
function googleImageHref(e){return 'https://www.google.com/search?tbm=isch&q='+encodeURIComponent(e.term+' agricultural machinery')}
function googlePaesHref(e){return 'https://www.google.com/search?q='+encodeURIComponent(e.standard_code+' '+e.term+' '+titleScope(e))}
function visualFor(e){
  let t=e.term.toLowerCase();
  if(t.includes('field efficiency')) return {html:`<svg viewBox="0 0 620 200"><rect x="55" y="52" width="200" height="76" rx="16" fill="#182235" stroke="#4b667d"/><text x="155" y="85" fill="#f8fafc" text-anchor="middle" font-size="18">THEORETICAL</text><text x="155" y="109" fill="#cbd5e1" text-anchor="middle" font-size="14">ideal capacity</text><rect x="365" y="52" width="200" height="76" rx="16" fill="#182235" stroke="#4b667d"/><text x="465" y="85" fill="#f8fafc" text-anchor="middle" font-size="18">EFFECTIVE</text><text x="465" y="109" fill="#cbd5e1" text-anchor="middle" font-size="14">actual field capacity</text><text x="310" y="170" fill="#bbf7d0" text-anchor="middle" font-size="16">Field efficiency = Effective ÷ Theoretical</text></svg>`,caption:'Quick visual cue for actual vs ideal field performance.'};
  if(t.includes('four-stroke')) return {html:`<svg viewBox="0 0 620 160">${['INTAKE','COMPRESSION','POWER','EXHAUST'].map((x,i)=>`<rect x="${16+i*150}" y="45" width="130" height="56" rx="12" fill="#182235" stroke="#4b667d"/><text x="${81+i*150}" y="79" fill="#f8fafc" text-anchor="middle" font-size="16">${x}</text>`).join('')}<text x="310" y="135" fill="#fde68a" text-anchor="middle" font-size="18">I → C → P → E</text></svg>`,caption:'Memory hook for the four piston events in one cycle.'};
  if(t.includes('ground clearance')) return {html:`<svg viewBox="0 0 620 190"><circle cx="200" cy="118" r="44" fill="none" stroke="#f8fafc" stroke-width="6"/><circle cx="420" cy="118" r="44" fill="none" stroke="#f8fafc" stroke-width="6"/><rect x="182" y="66" width="256" height="30" rx="10" fill="#182235" stroke="#4b667d"/><line x1="70" y1="162" x2="548" y2="162" stroke="#94a3b8" stroke-width="3"/><line x1="310" y1="96" x2="310" y2="161" stroke="#f59e0b" stroke-width="4"/><text x="322" y="131" fill="#fde68a" font-size="15">ground clearance</text></svg>`,caption:'Distance from the supporting surface to the tractor’s lowest point.'};
  if(t.includes('roll-over protective structure')||t.includes('rops')) return {html:`<svg viewBox="0 0 620 190"><path d="M215 150V54H405V150" fill="none" stroke="#f8fafc" stroke-width="10"/><rect x="255" y="114" width="110" height="28" rx="6" fill="#182235" stroke="#4b667d"/><circle cx="310" cy="94" r="16" fill="#94a3b8"/><text x="310" y="30" fill="#f8fafc" text-anchor="middle" font-size="18">ROPS frame</text><text x="310" y="175" fill="#bbf7d0" text-anchor="middle" font-size="14">Protects the operator during overturning</text></svg>`,caption:'Simplified protective frame view.'};
  if(t.includes('furrower')||t.includes('lister')||t.includes('bedder')||t.includes('ridger')) return {html:`<svg viewBox="0 0 620 190"><path d="M310 62L175 132L310 112L445 132Z" fill="#182235" stroke="#f8fafc" stroke-width="3"/><line x1="310" y1="36" x2="310" y2="112" stroke="#f8fafc" stroke-width="5"/><text x="194" y="156" fill="#cbd5e1" font-size="13">left moldboard</text><text x="353" y="156" fill="#cbd5e1" font-size="13">right moldboard</text><text x="310" y="24" fill="#f8fafc" text-anchor="middle" font-size="16">Double-moldboard concept</text></svg>`,caption:'Useful for remembering ridge/bed/trench formation.'};
  if(t.includes('float-assist tiller')) return {html:`<svg viewBox="0 0 620 190"><path d="M70 150Q150 120 230 150T390 150T550 150" fill="none" stroke="#38bdf8" stroke-width="5"/><ellipse cx="330" cy="118" rx="120" ry="28" fill="#182235" stroke="#4b667d"/><circle cx="195" cy="106" r="46" fill="none" stroke="#f8fafc" stroke-width="5"/>${[0,45,90,135].map(a=>`<line x1="195" y1="106" x2="${195+42*Math.cos(a*Math.PI/180)}" y2="${106+42*Math.sin(a*Math.PI/180)}" stroke="#f8fafc" stroke-width="3"/>`).join('')}<text x="330" y="124" fill="#f8fafc" text-anchor="middle" font-size="13">float / hull</text><text x="195" y="35" fill="#f8fafc" text-anchor="middle" font-size="13">front tilling wheel</text></svg>`,caption:'Key identifiers: front tilling wheel + flotation structure.'};
  if(t.includes('bore')) return {html:`<svg viewBox="0 0 620 190"><ellipse cx="310" cy="60" rx="118" ry="34" fill="none" stroke="#f8fafc" stroke-width="4"/><path d="M192 60V152M428 60V152" stroke="#f8fafc" stroke-width="4"/><line x1="198" y1="60" x2="422" y2="60" stroke="#f59e0b" stroke-width="5"/><text x="310" y="44" fill="#fde68a" text-anchor="middle" font-size="16">BORE = inner diameter</text></svg>`,caption:'Cylinder dimension memory cue.'};
  if(t.includes('sprayer')||t.includes('pump')||t.includes('tractor')||t.includes('engine')||t.includes('plow')||t.includes('harrow')||t.includes('seeder')||t.includes('incubator')) return {html:`<svg viewBox="0 0 620 170"><rect x="45" y="34" width="530" height="100" rx="18" fill="#182235" stroke="#4b667d"/><text x="310" y="72" fill="#f8fafc" text-anchor="middle" font-size="19">Visual review card</text><text x="310" y="100" fill="#fde68a" text-anchor="middle" font-size="16">Use the buttons below for Google image or PAES/PNS source search</text></svg>`,caption:'For this item, use the external buttons for more realistic references while online.'};
  return {html:'',caption:''};
}
function hintText(e,qType){
  let style=$('showHint').value;
  if(style==='never') return '';
  if(style==='always') return e.standard;
  if(qType==='Term → Standard') return 'No standard clue shown yet. Answer first, then the PAES/PNS source will appear.';
  return 'Source clue: '+e.standard_code+' • '+titleScope(e);
}
function render(){
  if(!S.items.length)return;
  let it=S.items[S.pos], e=DATA[it.id], hint=hintText(e,it.q.type);
  $('cat').textContent=e.category; $('qtype').textContent=it.q.type; $('count').textContent=`${S.pos+1}/${S.items.length}`; $('std').textContent=hint; $('q').textContent=it.q.q; $('choices').innerHTML='';
  it.q.opts.forEach((o,i)=>{let b=document.createElement('button');b.className='choice';b.textContent=String.fromCharCode(65+i)+'. '+o;if(it.done){b.disabled=true;if(o===it.q.answer)b.classList.add('good');if(o===it.chosen&&o!==it.q.answer)b.classList.add('bad')}b.onclick=()=>choose(o);$('choices').appendChild(b)});
  let vis=visualFor(e); $('visual').innerHTML=vis.html?vis.html+`<div class="caption">${vis.caption}</div>`:''; $('visual').classList.toggle('hidden',!vis.html);
  if(it.done){
    $('fb').classList.remove('hidden');
    $('result').textContent=it.chosen===it.q.answer?'✓ Correct':'✗ Correct answer: '+it.q.answer;
    $('sourceTitle').textContent='PAES/PNS source: '+e.standard;
    $('exact').textContent='PAES-based definition in your reviewer: '+e.definition;
    $('tl').textContent='Tagalog mini-explanation: '+(e.tagalog||('Tandaan: '+e.term+' = '+e.definition));
    $('why').textContent=explainByType(e,it.q.type);
    $('imgLink').href=googleImageHref(e);
    $('paesLink').href=googlePaesHref(e);
  } else $('fb').classList.add('hidden');
  $('bar').style.width=((S.pos+1)/S.items.length*100)+'%'; $('prev').disabled=S.pos===0; $('next').textContent=S.pos===S.items.length-1?'Finish Set':'Next →';
}
function applyTheme(theme){document.body.classList.remove('theme-green','theme-blue','theme-purple');document.body.classList.add('theme-'+theme);localStorage.setItem(THEME_KEY,theme);document.querySelectorAll('.swatch').forEach(x=>x.classList.toggle('active',x.dataset.theme===theme))}
$('start').onclick=start; $('resume').onclick=resume; $('prev').onclick=()=>{if(S.pos>0){S.pos--;saveS();render()}}; $('next').onclick=()=>{if(!S.items.length)return;if(S.pos<S.items.length-1){S.pos++;saveS();render()}else{let done=S.items.filter(x=>x.done),sc=done.filter(x=>x.chosen===x.q.answer).length;P.history.push({date:new Date().toLocaleDateString(),score:sc,total:done.length,mode:S.mode||'mixed'});if(P.history.length>50)P.history=P.history.slice(-50);saveP();alert(`Set complete: ${sc}/${done.length}. Your progress is saved on this device.`)}};
$('resetBtn').onclick=()=>{if(confirm('Reset all saved scores, mastery, and history?')){localStorage.removeItem(STORAGE);localStorage.removeItem(SESSION);P={answered:0,correct:0,stats:{},history:[]};S={items:[],pos:0};renderStats();location.reload()}};
$('exportBtn').onclick=()=>{let blob=new Blob([JSON.stringify(P,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='ABELE_Progress_Backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)};
document.querySelectorAll('.swatch').forEach(x=>x.onclick=()=>applyTheme(x.dataset.theme));
fetch('data.json').then(r=>r.json()).then(d=>{DATA=d;loadP();cats().forEach(c=>{let o=document.createElement('option');o.value=c;o.textContent=c;$('topic').appendChild(o)});renderStats();applyTheme(localStorage.getItem(THEME_KEY)||'green');$('offline').textContent=navigator.onLine?'Online • offline cache ready after first load':'Offline mode';let saved=localStorage.getItem(SESSION);$('resume').disabled=!saved;if('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>{});window.addEventListener('online',()=>{$('offline').textContent='Online'});window.addEventListener('offline',()=>{$('offline').textContent='Offline mode'});}).catch(()=>{$('q').textContent='Could not load reviewer data. Reopen once while online so the app can cache all files.';applyTheme(localStorage.getItem(THEME_KEY)||'green')});
