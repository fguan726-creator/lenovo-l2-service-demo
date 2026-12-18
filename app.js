const storageKey='lenovo-l2-inbox-v2';
let localOnly=false;
function read(){
  try{
    const value=JSON.parse(localStorage.getItem(storageKey));
    if(Array.isArray(value)&&value.length&&value.every(s=>s&&Object.hasOwn(L2.scenarios,s.scene)))return value;
  }catch{localOnly=true}
}
function save(next){
  if(!localOnly)try{localStorage.setItem(storageKey,JSON.stringify(next))}catch{localOnly=true}
  if(localOnly||location.protocol==='file:')$('#mock').textContent='离线模拟 · 同屏体验';
}
const params=new URLSearchParams(location.search);
let sessions=read();
if(!sessions){sessions=addGroup();save(sessions)}
let active=Number(params.get('client'))||0;
if(!sessions[active])active=0;
let state=sessions[active];
const drafts=new Map();
const narrow=matchMedia('(max-width:1050px)');
let desired=params.get('view');
if(!['user','desk','both'].includes(desired))desired='both';
let tab='assist',panel='assist',pending,timer,noticeTimer;
const view=()=>desired==='both'&&narrow.matches?'user':desired;
document.querySelectorAll('i[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
if(localOnly||location.protocol==='file:')document.querySelectorAll('[data-pop]').forEach(el=>el.hidden=true);
function notify(text){
  $('#notice').textContent=text;$('#notice').hidden=false;
  clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('#notice').hidden=true,3000);
}
function scrollEnd(el){el.scrollTop=el.scrollHeight}
function display(){
  document.body.dataset.view=view();document.body.dataset.tab=tab;
  for(const [key,selected] of [['view',view()],['tab',tab],['panel',panel]]){
    document.querySelectorAll('[data-'+key+']:not(body)').forEach(el=>{
      el.classList.toggle('active',el.dataset[key]===selected);
      el.setAttribute('aria-pressed',el.dataset[key]===selected);
    });
  }
  $('#tip').textContent=guidance(state,L2.scenarios[state.scene],view());
}
function drawWork(keep=false){
  const el=$('#work'),scroll=el.scrollTop;
  el.innerHTML=workView(state,L2.scenarios[state.scene],panel);
  el.scrollTop=keep?scroll:0;
  updateClocks();
}
function render(prev){
  const c=L2.scenarios[state.scene],reset=state.session!==prev?.session;
  if(reset){
    const saved=drafts.get(state.session)||{};
    document.querySelectorAll('form').forEach(f=>{
      f.querySelector('textarea').value=(f.id==='agent-form'&&state.owner!=='human')?'':saved[f.id]||'';
    });
    $('#progress').open=false;$('#progress').dataset.warned='';
    panel=tab='assist';$('#modal').close();$('#notice').hidden=true;
  }
  if(!reset&&state.owner!==prev.owner)$('#agent-form textarea').value='';
  $('#scene').value=state.scene;
  display();chatHeads(state,c);
  if(reset||state.chat.length!==prev.chat.length){
    for(const key of ['client','desk']){
      const el=$('#'+key+'-log');
      el.innerHTML=timeline(state,c,key==='client');scrollEnd(el);
    }
  }
  drawWork(!reset&&prev.request?.id===state.request?.id&&state.job?.status===prev.job?.status);
}
function pick(i){
  if(!sessions[i])return;
  $('#alert').hidden=true;$('#modal').close();
  if(i!==active){
    drafts.set(state.session,Object.fromEntries([...document.forms].map(f=>[f.id,f.querySelector('textarea').value])));
    const old=state;active=i;state=sessions[i];render(old);
    if(location.protocol!=='file:'){
      const url=new URL(location.href);url.searchParams.set('client',i);history.replaceState(null,'',url);
    }
  }
  tab=state.owner==='human'&&!state.job?'chat':'assist';panel='assist';
  showQueue();revealEntry();switchView();drawWork();
}
function schedule(){
  clearTimeout(timer);
  const running=sessions.filter(s=>s.job?.status==='running');
  if(!running.length)return;
  const next=running.reduce((a,b)=>a.job.due<b.job.due?a:b);
  timer=setTimeout(()=>dispatch({type:'finish',id:next.job.id},sessions.indexOf(next)),Math.max(0,next.job.due-Date.now()+12));
}
function accept(next){
  if(!next)return;
  const prev=state,old=sessions;
  sessions=next;
  if(!sessions[active])active=0;
  state=sessions[active];
  if(prev.session!==state.session||prev.revision!==state.revision){
    if($('#modal').open&&['authorize','advise','switchAI'].includes($('#modal').dataset.kind)&&
        (state.request?.id!==prev.request?.id||state.job?.id!==prev.job?.id)){
      $('#modal').close();notify('任务状态已变化，请重新核对。');
    }
    render(prev);
  }
  const incoming=[];
  sessions.forEach((s,i)=>{
    const before=old[i]&&ticket(old[i]),now=ticket(s);
    if(now[2]&&(!before||before[1]!==now[1]||before[2]!==now[2]))incoming.push(i);
    if(old[i]&&old[i].session!==s.session)drafts.delete(old[i].session);
  });
  showQueue();schedule();
  if(incoming.length)remind(incoming);
  else if(prev.session!==state.session||ticket(prev)[1]!==ticket(state)[1])$('#alert').hidden=true;
}
function dispatch(action,i=active){
  const ref=sessions[i];
  if(!ref)return;
  function apply(){
    const list=(!localOnly&&read())||sessions;
    if(action.type==='batch'){
      if(list.length>=people.length){notify('已达到 12 位模拟用户，请在重置中恢复初始队列。');return}
      const next=addGroup(list);save(next);accept(next);return;
    }
    if(action.type==='allReset'){
      const next=addGroup();save(next);active=0;accept(next);revealEntry();return;
    }
    const latest=list[i];
    if(!latest||latest.session!==ref.session||
        (['publish','cancel','retry'].includes(action.type)&&latest.job?.id!==ref.job?.id)||
        (action.type==='publish'&&latest.owner!==ref.owner)||
        (['main','extra'].includes(action.type)&&latest.seq!==ref.seq)||
        (['take','resumeAI'].includes(action.type)&&latest.waiting?.since!==ref.waiting?.since)){
      accept(list);return;
    }
    const next=action.type==='reset'?L2.fresh(action.scene,action.started,Date.now(),latest.name):L2.step(latest,action);
    if(next!==latest){
      const updated=[...list];updated[i]=next;
      save(updated);accept(updated);
    }else accept(list);
  }
  if(navigator.locks&&!localOnly)return navigator.locks.request(storageKey,apply);
  apply();
}
window.addEventListener('storage',e=>{if(e.key===storageKey)accept(read())});
window.addEventListener('pageshow',()=>{if(!localOnly)accept(read())});
function switchView(){
  display();
  if(view()==='user'){$('#alert').hidden=true;document.title='联想官方客服 · 本地模拟'}
  for(const el of document.querySelectorAll('.log'))scrollEnd(el);
  revealEntry();
}
narrow.addEventListener('change',switchView);
function dialog(type,scene){
  pending=scene;
  const modal=$('#modal');
  modal.dataset.kind=type;
  if(type==='switchAI')modal.innerHTML=`<h2 id="dialog-title">接下来由谁接待？</h2>
    <p>小张会继续为您服务。您也可以选择乐享 AI，之前的对话和处理进度都会保留。</p>
    <div class="actions">${button('dismiss','继续由小张接待','primary')}${button('resumeAI','改由乐享接待','outline')}</div>`;
  else if(type==='inbox')listTickets();
  else if(type==='authorize'||type==='advise'){
    if(!state.request)return;
    modal.dataset.request=state.request.id;
    modal.innerHTML=decisionForm(state,type);
  }else if(type==='help')modal.innerHTML=`<h2 id="dialog-title">体验协助与转人工</h2>
  <p>紫色的 AI 求助允许坐席提供判断或一次授权，乐享继续接待。橙色的转人工表示用户在排队，坐席接入前 AI 暂停回复。</p>
  <p>点击「模拟并发」增加三位客户。点击「待办」查看等待时间。超过一分钟会再次提醒。点击会话切换双端，其他客户的委托照常运行。</p>
  <p>重置当前会话后可从第一条消息开始。这里仅模拟预设场景，请勿输入真实资料。</p>
  <label><input id="fail" type="checkbox" ${state.failNext?'checked':''}>模拟当前客户下次委托失败</label>
  <div class="actions">${button('dismiss','知道了','primary')}</div>`;
  else if(type==='allReset')modal.innerHTML=`<h2 id="dialog-title">恢复初始三位客户？</h2><p>所有窗口的模拟任务、对话和草稿都会清除。</p><div class="actions">${button('dismiss','取消','outline')}${button('clearAll','确认恢复','primary')}</div>`;
  else modal.innerHTML=`<h2 id="dialog-title">${type==='restart'?'重新体验':'切换到'+L2.scenarios[scene].title}？</h2>
  <p>只重置${esc(state.name)}的对话与委托，保留其他客户的记录。</p>
  <div class="actions">${button('dismiss','取消','outline')}${button('start','从头咨询','outline')}${button('resume','从协助请求开始','primary')}</div>
  ${type==='restart'?button('allReset','恢复初始三位客户','reset-all'):''}`;
  if(!modal.open)modal.showModal();
}
$('#scene').onchange=e=>{const scene=e.target.value;e.target.value=state.scene;dialog('scene',scene)};
$('#modal').onchange=e=>{if(e.target.id==='fail')dispatch({type:'fail',value:e.target.checked})};
function fill(id,value){
  const ta=$('#'+id+'-form textarea');ta.value=value;ta.dispatchEvent(new Event('input'));ta.focus();
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;
  const d=b.dataset,c=L2.scenarios[state.scene];
  if(d.choice){
    const alt=d.choice==='check',op=L2.operations[state.scene];
    $('#internal-advice').value=alt?op.check:op.opinion;
    $('#advice').value=alt?op.ask:c.answer;
    return;
  }
  if(d.pick!=null){pick(Number(d.pick));return}
  if(d.view){desired=d.view;switchView();showQueue();return}
  if(d.pop){
    if(localOnly)return notify('存储不可用，请使用双端联动。');
    const url=new URL(location.href);url.searchParams.set('view',d.pop);url.searchParams.set('client',active);
    window.open(url,'_blank','noopener');return;
  }
  if(d.tab){tab=d.tab;switchView();return}
  if(d.panel){panel=d.panel;display();drawWork(false);return}
  switch(d.act){
    case 'batch':dispatch({type:'batch'});if(view()==='user'){desired='desk';switchView()}break;
    case 'mute':$('#alert').hidden=true;break;
    case 'clearAll':$('#modal').close();dispatch({type:'allReset'});break;
    case 'inbox':case 'allReset':case 'help':case 'restart':case 'advise':case 'authorize':dialog(d.act,state.scene);break;
    case 'dismiss':$('#modal').close();break;
    case 'resume':case 'start':$('#modal').close();dispatch({type:'reset',scene:pending,started:d.act==='resume'});break;
    case 'open':case 'follow':case 'askHuman':
      dispatch({type:'ask',text:{open:c.opening,follow:c.follow,askHuman:'请转人工客服'}[d.act]});break;
    case 'fill':fill('agent',L2.suggested(state));break;
    case 'wait':fill('agent','我已收到您之前提供的信息，正在为您核实，请稍候。');break;
    case 'confirmAdvice':{
      const text=$('#advice').value.trim();
      if(!text){$('#advice').setCustomValidity('请先填写乐享对客回复');$('#advice').reportValidity();$('#advice').oninput=()=>$('#advice').setCustomValidity('');return}
      const internal=$('#internal-advice').value;
      $('#modal').close();
      dispatch({type:'advise',text,internal,requestId:$('#modal').dataset.request});break;
    }
    case 'approve':
      $('#modal').close();dispatch({type:'authorize',requestId:$('#modal').dataset.request});break;
    case 'unresolved':dispatch({type:'unresolved'});break;
    case 'rateGood':case 'rateMid':case 'rateBad':dispatch({type:'rate',score:b.textContent});break;
    case 'withdraw':dispatch({type:'withdraw'});break;
    case 'choose':dispatch({type:'choose',id:+d.id,index:+d.index});break;
    case 'switchAI':dialog('switchAI');break;
    case 'resumeAI':$('#modal').close();dispatch({type:'resumeAI',confirmed:true});break;
    case 'take':case 'main':case 'extra':case 'retry':case 'cancel':case 'publish':case 'resolve':
      if(d.act==='take')tab='chat';

      dispatch({type:d.act});break;
  }
});
for(const form of document.forms){
  const input=form.querySelector('textarea'),send=form.querySelector('button');
  input.oninput=()=>send.disabled=input.disabled||!input.value.trim();
  input.onkeydown=e=>{
    if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit()}
  };
  form.onsubmit=e=>{
    e.preventDefault();const text=input.value.trim();if(!text||input.disabled)return;
    let type;
    if(form.id==='bot-form'){
      const shop=state.scene==='shop';
      if((shop?/库存|有货/:/保修|在保/).test(text))type='extra';
      else if((shop?/优惠|价格|券|算价|到手|多少钱|比价/:/取件|预约|上门|送修/).test(text))type='main';
      else return notify('本场景支持'+L2.scenarios[state.scene].prompt);
      if(type==='main'&&(state.offer||state.receipt))return notify('方案已经发送，无需重复办理。');
    }else type=form.id==='user-form'?'ask':'say';
    input.value='';send.disabled=true;dispatch({type,text});
  };
}
render();showQueue();revealEntry();schedule();
if(tasks().length)remind(tasks().map(t=>t.i),false,true);
setInterval(checkWaiting,1000);
