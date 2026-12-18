// Shared model for independent clients. View selection and editor drafts remain window-local.
const people=['林雨晴','陈先生','张晓薇','顾晨','王女士','周敏','李轩','许先生','方宁','赵女士','何宇','郑先生'];
function addGroup(list=[]){
  const last=list.length;
  const shopFirst=last%2===0;
  const batch=people.slice(last,last+3).map((name,n)=>
    L2.fresh((n===1)===shopFirst?'repair':'shop',true,Date.now(),name,n===2));
  return list.concat(batch);
}
function ticket(s){
  if(s.closed)return ['done','已结束'];
  if(s.waiting)return ['transfer','转人工',s.waiting.since];
  if(s.needsHelp)return ['transfer','继续跟进',s.incoming];
  if(s.request?.escalate)return ['transfer','优先协助',s.request.since];
  if(s.request)return ['assist','AI 求助',s.request.since];
  if(s.job?.status==='failed')return ['transfer','待重试',s.job.due];
  if(s.job?.status==='ready')return ['assist','待发送',s.job.due];
  if(s.job)return ['live','执行中'];
  if(s.owner==='human'&&s.chat.at(-1)?.role==='user')return ['transfer','待回复',s.incoming];
  if(s.owner==='human')return ['live','人工接待'];
  return ['done',s.offer?'待确认':s.receipt?'已办理':'AI 接待'];
}
const tasks=()=>sessions.map((s,i)=>({i,item:ticket(s)})).filter(t=>t.item[2]).sort((a,b)=>a.item[2]-b.item[2]);
function queueEntry(i,detail=false){
  const s=sessions[i],[key,label,since]=ticket(s);
  const desc=L2.scenarios[s.scene].topic;
  const more=since?'<time data-since="'+since+'"></time>':'';
  return `<button data-pick="${i}" aria-pressed="${i===active}" class="entry ${key}">
    <strong>${esc(s.name)}</strong><span>${label}</span>
    ${detail?'<small>'+desc+'</small>'+more:''}</button>`;
}
function updateClocks(){
  document.querySelectorAll('[data-since]').forEach(el=>{
    const seconds=Math.max(0,Math.floor((Date.now()-Number(el.dataset.since))/1000));
    const pad=n=>String(n).padStart(2,'0');
    el.textContent='已等待 '+pad(Math.floor(seconds/60))+':'+pad(seconds%60);
    el.classList.toggle('overdue',seconds>=60);
  });
}
function showQueue(){
  const count=tasks().length,queue=$('#queue');
  const left=queue.scrollLeft;
  queue.innerHTML=sessions.map((_,i)=>queueEntry(i)).join('');
  queue.scrollLeft=left;
  $('#who').textContent='· '+state.name;
  $('#nav-count').textContent=count||'';
  $('#inbox').innerHTML=icon('Bell')+'待办 '+count;
  $('#all').innerHTML=icon('UsersRound')+'全部 '+sessions.length;
  $('#all').title='查看全部会话及待办';
  document.title=(count&&view()!=='user'?'('+count+') ':'')+'联想 · L2 人机协同体验';
  if($('#modal').open&&$('#modal').dataset.kind==='inbox')listTickets();
  updateClocks();
}
function revealEntry(){
  const entry=$('#queue [aria-pressed=true]');
  if(entry)entry.scrollIntoView({block:'nearest',inline:'nearest'});
}
function listTickets(){
  const pending=tasks().map(x=>x.i);
  const rest=sessions.map((_,i)=>i).filter(i=>!pending.includes(i));
  const items=ids=>ids.map(i=>queueEntry(i,true)).join('');
  $('#modal').innerHTML=`<div class="row"><h2 id="dialog-title">会话与待办</h2>${button('dismiss','关闭')}</div>
    <p>待处理 · ${pending.length}</p>${items(pending)||'<p class="hint">暂无待处理请求</p>'}
    ${rest.length?'<p>其他会话 · '+rest.length+'</p>'+items(rest):''}`;
  updateClocks();
}
let alertTimer;
function remind(ids,late=false,initial=false){
  const el=$('#alert');
  if(!ids.length||view()==='user')return;
  const i=ids[0],s=sessions[i],label=ticket(s)[1];
  const title=ids.length>1?ids.length+' 条'+(late?'等待超过 1 分钟':initial?'待办，请及时处理':'新待办'):esc(s.name)+' · '+label+(late?'已等待 1 分钟':'');
  el.innerHTML=icon('Bell')+'<strong>'+title+'</strong>'+(ids.length===1?'<button data-pick="'+i+'">查看</button>':button('inbox','查看待办'))+'<button aria-label="忽略提醒" data-act="mute">'+icon('X')+'</button>';
  el.hidden=false;clearTimeout(alertTimer);alertTimer=setTimeout(()=>el.hidden=true,5500);
}
const warned=new Set();
function checkWaiting(){
  updateClocks();
  const ids=[];
  if(view()==='user')return;
  for(const {i,item} of tasks()){
    const key=sessions[i].session+':'+item[2];
    if(Date.now()-item[2]>=60000&&!warned.has(key)){ids.push(i);warned.add(key)}
  }
  if(ids.length)remind(ids,true);
}
function decisionForm(s,kind){
  const c=L2.scenarios[s.scene],op=L2.operations[s.scene];
  const head='<h2 id="dialog-title">'+(kind==='advise'?'回复乐享':'授权乐享执行')+' · '+esc(s.name)+'</h2>';
  const cancel=button('dismiss','取消','outline');
  if(kind==='authorize')return head+`<p>${c.model} · ${c.topic}</p>
    <div class="scope"><b>仅限本次任务</b><p>${op.scope}。</p><p>${op.limit}。</p></div>
    <p>乐享继续接待，执行成功后自动发送方案。接管或失败后需要人工核对结果。</p>
    <div class="actions">${cancel}${button('approve','确认授权一次','primary','ShieldCheck')}</div>`;
  return head+`<p>${esc(s.request.text)}</p>
    ${s.request.initial?'<div class="actions"><button class="outline" data-choice="ok">确认建议方案</button><button class="outline" data-choice="check">让乐享补问</button></div>':''}
    <label for="internal-advice">内部判断 · 仅工作台可见</label>
    <textarea id="internal-advice" rows="2" maxlength="260">${s.request.initial?op.opinion:''}</textarea>
    <label for="advice">乐享对客回复预览 · 可编辑</label>
    <textarea id="advice" rows="3" maxlength="260">${s.request.initial?c.answer:''}</textarea>
    <p class="hint">本地演示使用预设答复。只发送预览中的内容，乐享继续接待。</p>
    <div class="actions">${cancel}${button('confirmAdvice','交给乐享回复','primary','Sparkles')}</div>`;
}
