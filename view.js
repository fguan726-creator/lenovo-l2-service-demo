const $ = selector => document.querySelector(selector);
const esc = value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
function icon(key){
  const content=icons[key].map(([tag,attrs])=>'<'+tag+' '+Object.entries(attrs).map(([k,v])=>k+'="'+esc(v)+'"').join(' ')+'/>').join('');
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+content+'</svg>';
}
const button=(type,label,cl='',glyph='')=>`<button type="button" data-act="${type}" class="${cl}">${glyph?icon(glyph):''}${label}</button>`;
const avatar=role=>role==='ai'?'<img class="avatar" src="assets/lexiang-bot-avatar.png" alt="">':role==='user'?'<img class="avatar" src="assets/avatar.png" alt="">':'<span class="avatar agent">'+icon('Headset')+'</span>';
function customer(s){
  return s.name==='林雨晴'?avatar('user'):'<span class="avatar">'+esc(s.name[0])+'</span>';
}
const nameOf={user:'林雨晴',ai:'乐享 AI',human:'小张 · 人工客服'};
const device=c=>`<div class="product"><img src="assets/${c.product}" alt=""><div><b>${c.model}</b><small>${c.detail}</small><strong>${c.price}</strong></div></div>`;
const field=(key,value)=>`<div class="field"><span>${key}</span><div>${esc(value)}</div></div>`;
function timeline(s,c,client){
  if(!s.chat.length)return '<div class="event">'+(client?'点击下方快捷问题，开始咨询。':'等待客户发起咨询')+'</div>';
  return s.chat.map(m=>{
    if(m.role==='event')return '<div class="event">'+esc(m.text)+'</div>';
    const mine=(m.role==='user')===client;
    let content=esc(m.text);
    if(m.offer){
      const choices=c.confirm.map((v,i)=>`<button data-act="choose" data-index="${i}" data-id="${m.offer}">${v}${s.preference&&i===(s.preference==='下午'?1:0)?' · 偏好':''}</button>`).join('');
      content=`<div class="result"><b>${c.result}</b><p>${c.summary}</p>${s.receipt?'已确认':client?'<div class="actions">'+choices+'</div>':'等待用户确认'}</div>`;
    }else content='<div class="bubble">'+content+'</div>';
    return `<div class="msg ${mine?'mine':''} ${m.role==='human'?'agent':''}">${mine&&client?'':m.role==='user'?customer(s):avatar(m.role)}<div><div class="who">${mine&&client?'':m.role==='user'?esc(s.name):nameOf[m.role]}<time>${m.time}</time></div>${m.product?device(c):''}${content}</div></div>`;
  }).join('');
}
function progressInfo(s,c){
  if(s.closed)return [s.scene==='repair'?'已预约 · 待取件':'已选券 · 未下单',s.receipt];
  if(s.waiting)return ['正在排队','您之前的消息已保留，等待期间也可以补充信息。'];
  if(s.issue==='failed')return ['暂时未能查到结果',s.owner==='human'?'小张会继续核实，您无需再次提交。':'已提醒专员继续核实，您也可以直接转人工。'];
  if(s.issue==='manual')return ['等待核实','已保留您的需求，专员会继续跟进。'];
  if(s.needsHelp)return ['小张继续跟进',s.receipt];
  if(s.receipt)return [s.scene==='repair'?'已预约 · 待取件':'已选券 · 未下单',s.receipt];
  if(s.offer)return ['待您确认','请在对话中确认方案。'];
  if(s.job?.status==='ready')return ['核对结果中','查询已有结果，核对后会在这里发给您。'];
  if(s.job)return [s.job.kind==='main'?c.short:c.other,'查询完成后会在当前对话中通知您。'];
  if(s.request)return ['正在核实','正在核实您遇到的问题，您可以继续补充信息。'];
  return s.owner==='human'?['小张跟进中','小张已收到您的咨询和处理进度，将继续为您服务。']:['咨询中','可继续在这里咨询。'];
}
function chatHeads(s,c){
  const human=s.owner==='human';
  const progress=$('#progress');
  progress.hidden=!s.chat.length;
  const [step,detail]=progressInfo(s,c);
  const blocked=!!s.issue&&!s.waiting&&!s.closed;
  progress.classList.toggle('blocked',blocked);
  if(blocked&&!progress.dataset.warned)progress.open=true;
  progress.dataset.warned=blocked?'1':'';
  progress.querySelector('summary').innerHTML=icon(blocked?'TriangleAlert':'ClipboardList')+c.topic+'<span>'+step+'</span>'+icon('ChevronDown');
  progress.querySelector('p').textContent=blocked?detail:c.model+' · '+detail;
  if(human&&!s.closed&&!s.job&&!s.needsHelp)progress.querySelector('p').insertAdjacentHTML('beforeend',button('switchAI','切换接待方式','inline-action'));
  const status=s.waiting?'正在等待人工客服':s.closed?'本次咨询已结束':human?'小张 · 人工客服':'乐享 AI 正在接待';
  $('#client-head').innerHTML=`<div class="identity">${avatar(s.owner)}<div><strong>联想官方客服</strong><small>${status}</small></div></div>${s.waiting?button('withdraw','取消排队','outline'):s.closed?'':human?'':button('askHuman','转人工','outline','Headset')}`;
  $('#desk-head').innerHTML=`<div class="identity">${customer(s)}<div><strong>${esc(s.name)}</strong><small>${c.service} · ${s.waiting?'等待接入':s.closed?'已结束':human?'我接待中':'乐享接待中'}</small></div></div>${s.closed?'':human?'<span class="tag">您负责跟进</span>':button('take',s.waiting?'接入会话':'接管会话','primary','Headset')}`;
  const done=s.receipt&&!s.job&&!s.request&&!s.needsHelp;
  const quick=$('#user-quick');
  $('#user-form').hidden=s.closed;
  quick.classList.toggle('survey',s.closed);
  if(s.closed){
    quick.innerHTML=(s.rating?'<b>感谢您的反馈</b>':'<b>这次服务您满意吗？</b><div class="row">'+button('rateGood','满意','outline')+button('rateMid','一般','outline')+button('rateBad','不满意','outline')+'</div>')+
      button('unresolved','继续原咨询','inline-action');
  }else if(s.waiting||s.needsHelp||s.request&&s.receipt)quick.innerHTML='';
  else if(done)quick.innerHTML=button('resolve','本次咨询已解决','outline','CircleCheck')+button('unresolved','还需帮助','outline','Headset');
  else if(s.receipt||s.offer)quick.innerHTML='';
  else if(s.request?.escalate)quick.innerHTML=button('askHuman','请人工客服接入','outline','Headset');
  else quick.innerHTML=!s.chat.length?button('open',c.topic+'，帮我看看'):button('follow',c.follow);
  $('#desk-quick').innerHTML=s.closed?'':human?button('fill','填写建议回复','','MessageSquareText')+button('wait','请稍候','','Clock3'):'<span class="private row">'+icon('LockKeyhole')+'接管会话后可直接回复客户</span>';
  if(s.waiting)$('#desk-quick').innerHTML='<span class="private row">接入后由您直接回复客户</span>';
  for(const [id,locked] of [['user',s.closed],['agent',s.closed||!human],['bot',s.waiting||s.closed||!!s.job||!s.chat.length]]){
    const input=$('#'+id+'-form textarea');
    input.disabled=locked;
    input.placeholder=s.closed?'已结束':id==='user'?'请输入消息':id==='agent'?human?'回复'+s.name:s.waiting?'等待人工接入':'乐享接待中':s.job?'请先处理当前委托':c.prompt;
    input.form.querySelector('button').disabled=locked||!input.value.trim();
  }
}
function jobView(s,c){
  const j=s.job;
  if(!j)return '';
  const main=j.kind==='main';
  let actions=button('cancel',j.status==='running'?'取消委托':'丢弃','outline');
  let status=main?c.waiting:'乐享正在'+c.other;
  let details=j.auto?'已授权本次操作，乐享完成后将自动发送方案。':'可继续与客户沟通，结果仅坐席可见。';
  if(j.status==='failed'){
    status='查询超时';details='尚未提交业务。重试成功后，请先确认结果再发送。';
    actions+=button('retry','重试','primary','RefreshCw');
  }
  if(j.status==='ready'){
    status=main?c.result:c.other+'结果';
    details=main?c.summary:c.extra;
    actions+=button('publish',s.owner==='ai'?'由乐享发送':'发送给客户','primary','Send');
  }
  return `<section class="request"><div class="row">${icon(j.status==='failed'?'TriangleAlert':'Sparkles')}<h3>${status}</h3></div>${j.instruction?'<p class="hint">指令 · '+esc(j.instruction)+'</p>':''}<p>${details}</p><div class="actions">${actions}</div></section>`;
}
function requestView(s,c){
  if(s.closed)return '<section class="record"><h3>本次咨询已结束</h3><p>可在协作记录中查看处理过程。</p>'+button('restart','重新体验','outline')+'</section>';
  if(s.request){
    const canAuthorize=s.request.initial&&!s.job&&!s.receipt&&!s.offer;
    return `<section class="request"><div class="row">${icon('Sparkles')}<h3>乐享请求协助</h3><small data-since="${s.request.since}"></small></div>
      <p>${esc(s.request.text)}</p>
      <p class="hint">${s.request.initial?L2.operations[s.scene].reason:'现有记录不足以直接作答，请先核实信息。'}</p>
      <div class="actions">${button('advise','回复乐享','primary','MessageSquareText')}${canAuthorize?button('authorize','授权执行','outline','ShieldCheck'):''}</div>
      <p class="hint">乐享继续接待。需要亲自沟通时可${button('take','接管会话','inline-action')}。</p></section>`;
  }
  if(s.job)return '';
  if(s.receipt||s.offer)return `<section class="request"><h3>${s.receipt?'收到业务回执':'等待用户确认'}</h3><p>${s.receipt?esc(s.receipt):'已发送方案。请在用户端选择并确认。'}</p></section>`;
  if(!s.chat.length)return '<section class="record">用户发起咨询后，乐享将在这里同步处理进度。</section>';
  return `<section class="request"><div class="row">${icon('Sparkles')}<h3>委托乐享办理</h3></div><p>${s.owner==='human'?'您可以继续接待客户，同时让乐享在后台办理。':'乐享正在接待，您可以在后台安排下一步。'}</p><div class="actions">${button('main',c.command,'primary',s.scene==='shop'?'TicketPercent':'CalendarDays')}</div><p class="hint">结果先返回工作台，确认后再发给客户。</p></section>`;
}
function workView(s,c,panel){
  $('.internal').hidden=panel!=='assist'||s.closed||!!s.waiting;
  $('#commands').innerHTML=s.job||s.closed||!s.chat.length?'':(s.request&&!s.receipt&&!s.offer?button('main',c.command,'','Sparkles'):'')+button('extra',c.other,'','Search');
  if(panel==='history')return s.history.map(h=>`<section class="record"><time>${h.time}</time><p>${esc(h.text)}</p></section>`).join('');
  if(panel==='profile')return `<section class="task"><div class="row"><h3>${esc(s.name)}</h3><span class="tag">钻石会员</span></div>${field('来源','联想商城')}${field('服务类型',c.service)}${field('当前接待',s.waiting?'等待人工':s.closed?'已结束':nameOf[s.owner])}</section>${device(c)}<div class="record"><h3>服务背景</h3><p>${c.context}</p></div>`;
  const state=s.waiting?'人工排队':s.needsHelp?'继续跟进':s.closed?'咨询结束':!s.chat.length?'待咨询':s.job?{ready:'结果待确认',failed:'待重试',running:'委托处理中'}[s.job.status]:s.request?'待协助':s.receipt?'已办理':s.offer?'待客户确认':'处理中';
  const task=`<section class="task"><div class="row">${icon('ClipboardList')}<h3>共享任务</h3><span class="tag">${state}</span></div>${field('诉求',c.topic)}${field('设备',c.model)}${field('已核实',s.chat.length?c.context:'等待咨询')}${s.latest?field('客户补充',s.latest):''}${s.preference?field('取件偏好',s.preference+'，待客户确认'):''}</section>`;
  if(s.waiting)return task+`<section class="request transfer"><div class="row">${icon('Headset')}<h3>客户要求转人工</h3><small data-since="${s.waiting.since}"></small></div><p>乐享已暂停对客回复。接入后，由您负责本次会话，已有记录会保留。</p><div class="actions">${button('take','接入会话','primary','Headset')}</div></section>`;
  return task+jobView(s,c)+requestView(s,c)+'<div class="private row">'+icon('LockKeyhole')+'内部协作内容仅坐席可见</div>';
}
function guidance(s,c,view){
  if(s.waiting)return view==='user'?'等待坐席接入，期间可继续补充信息。':'客户已要求转人工，点击「接入会话」开始人工接待。';
  if(s.closed)return '评价自愿填写。还有疑问，随时可以继续原咨询。';
  if(s.needsHelp)return '请在原会话中继续跟进，用户无需重新描述问题。';
  if(!s.chat.length)return '从用户端发送快捷问题，观察乐享如何发起协助。';
  if(view==='user')return s.offer?'请在对话中确认方案。':s.receipt?'请在下方确认处理结果。':'可直接输入问题，或切到客服端继续体验。';
  if(s.job?.auto)return '乐享正在执行一次性授权，完成后会自动发送方案。';
  if(s.job)return {running:'乐享正在办理。人工接管后可以同时回复客户。',failed:'可重试或取消委托。',ready:'确认结果后发送到用户端。内部指令不会发给客户。'}[s.job.status];
  if(s.request)return '回复乐享或授权执行，AI 继续接待。接管会话后由您回复客户。';
  if(s.receipt||s.offer)return s.owner==='human'?'由小张持续跟进，等待用户确认。如有疑问可继续沟通。':'请在用户端确认'+(s.offer?'方案。':'处理结果。');
  return '在「乐享协作」中点击「'+c.command+'」，查看内部结果，再发送给客户。';
}
