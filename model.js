// Purely local demonstration. The customer timeline and internal log are separate.
const L2 = (() => {
  const scenarios = {
    shop: {
      title:'国补与优惠', topic:'国补未抵扣', service:'商城咨询', model:'ThinkBook 16+ 2026',
      detail:'32GB + 1TB', price:'¥8,999', product:'thinkbook-16-2026.jpg',
      opening:'这台电脑显示支持国补，为什么结算时没有抵扣？',
      ack:'这款电脑支持国补，但订单没有抵扣记录。我正在核实原因，您无需重复说明。',
      context:'领券地为北京，收货地为上海', question:'请确认未抵扣的原因，并给出可行方案。',
      answer:'这张国补券限北京使用，当前收货地是上海。可以帮您查询其他可用优惠。',
      command:'查优惠并算价', waiting:'正在核对会员券与商品价格', result:'会员券可减 300 元',
      summary:'原价 ¥8,999，使用会员券后预计 ¥8,699。本方案不叠加国补。',
      confirm:['使用会员券'], receipt:'已选用 300 元会员券，模拟到手价 ¥8,699。未提交订单。',
      other:'查库存', extra:'上海仓有货，当前配置为 32GB + 1TB。', follow:'还有其他优惠吗？',
      prompt:'委托乐享查优惠、算价或查库存', short:'查询可用优惠'
    },
    repair: {
      title:'故障与送修',topic:'反复黑屏',service:'售后服务',model:'拯救者 Y9000P 2026',
      detail:'已购设备 · 保修期内',price:'',product:'y9000p-2026.png',
      opening:'电脑又黑屏了，重启和更新驱动都试过了，怎么办？',
      ack:'我已记录您做过的排查，正在核实是否需要送修，您不用再试一遍。',
      context:'重启、更新驱动后仍黑屏',question:'请判断是否送修，确认后可委托乐享安排取件。',
      answer:'黑屏反复出现，建议安排送修检测。您可以选择上门取件时间。',
      command:'安排取件',waiting:'正在查询可预约的取件时段',result:'可预约上门取件',
      summary:'请确认送修并选择取件时段，送修前请备份数据。',
      confirm:['明天 9–12 点','明天 14–17 点'],receipt:'取件预约成功。维修进度将在本会话更新。',other:'查保修',extra:'设备仍在保修期内，具体维修方案以检测为准。',
      follow:'能帮我预约取件吗？',prompt:'委托乐享查保修或安排取件',short:'查询取件时段'
    }
  };
  const operations={
    shop:{check:'需进一步确认用户希望使用优惠的地区。',ask:'请问您准备在哪个地区收货？我可以帮您核对当地可用的优惠。',reason:'领券地与收货地不一致，需要专员核实适用规则。',scope:'查询会员券、计算到手价并发送优惠方案',limit:'不代领券、不下单、不支付',opinion:'国补券限北京使用，可向客户说明地区限制。'},
    repair:{check:'先确认黑屏发生时外接显示器的表现。',ask:'请问黑屏时外接显示器还能正常显示吗？如果手边没有显示器，也可以直接告诉我。',reason:'常规排查未解决，是否送修需要专员判断。',scope:'查询可用取件时段并发送送修选项',limit:'不自动预约，客户选择时段后才确认',opinion:'常规排查已完成，建议送修检测。'}
  };
  const time = now => new Date(now).toTimeString().slice(0,5);
  function message(s,role,text,now,extra={}) {
    s.chat.push({role,text,time:time(now),...extra});
  }
  function note(s,text,now){s.history.unshift({text,time:time(now)})}
  function fresh(scene='shop',started=true,now=Date.now(),name='林雨晴',direct=false){
    const c=scenarios[scene];
    const s={scene,name,waiting:null,revision:0,session:crypto.randomUUID(),owner:'ai',chat:[],history:[],request:null,job:null,
      decision:false,offer:null,receipt:'',closed:false,failNext:false,seq:0};
    note(s,'乐享开始接待',now);
    if(started) ask(s,direct?c.opening+' 请直接转人工。':c.opening,now);
    return s;
  }
  function wantsHuman(text){
    // Only explicit requests enter the queue. A complaint alone warrants an offer.
    return text.split(/[，。！；,;!]/).some(part=>
      !/(?:不想|不用|不必|无需|不要|不需要|别|先不|暂不|不转).{0,8}(?:人工|真人|专员)/.test(part)&&
      /^(?:人工|真人)[？? ]*$|转.{0,4}人工|人工客服|找.{0,4}人工|人工服务|人工接待|真人|接.{0,2}人工|找.{0,3}专员|换.{0,3}人工/.test(part.trim()));
  }
  function ask(s,text,now){
    const c=scenarios[s.scene],first=!s.chat.length;
    message(s,'user',text,now,{product:first});
    s.incoming=now;
    if(!wantsHuman(text)&&text!==c.opening&&!/^(你好|您好|在吗|谢谢|好的)[！!？?。]*$/.test(text)){
      s.latest=text;
      if(s.scene==='repair'&&/取件|有空|方便|上门/.test(text)){
        if(/上午|下午/.test(text)&&!/不方便|不行|不要|均可|都可以|都行|不能|没空/.test(text)){
          s.preference=text.includes('下午')?'下午':'上午';
        }else s.preference='';
      }
    }
    if(s.owner==='human'||s.waiting)return;
    if(wantsHuman(text)){
      s.waiting={since:now,prior:s.request};s.request=null;
      if(s.job)s.job.auto=false;
      message(s,'event','已进入人工队列。您可以继续补充信息，接待专员会看到之前的对话。',now);
      note(s,'客户要求转人工，等待坐席接入',now);return;
    }
    if(!s.request&&!s.receipt&&!s.offer&&!s.job&&/^(你好|您好|在吗|嗨|hello)[！!？?。]*$/i.test(text)){
      message(s,'ai','您好，请问您需要了解'+(s.scene==='shop'?'国补优惠还是库存':'设备故障还是保修')+'？',now);return;
    }
    if(!s.request&&!s.job&&!s.offer&&!s.receipt&&(s.scene==='shop'?/库存|有货/:/保修|在保/).test(text)){
      message(s,'ai',c.extra,now);return;
    }
    if(s.request){
      s.request.followups=(s.request.followups||0)+1;
      if(s.request.followups>=2||/不满|投诉|太慢|烦|没解决|没用|别再|没回答|失望|好几次/.test(text)){
        if(!s.request.escalate){
          s.request.escalate=true;
          message(s,'ai','抱歉让您反复说明。您可以直接找人工客服，之前的记录会一并保留。',now);
          note(s,'客户需要进一步帮助，请优先处理',now);
        }
      }else message(s,'ai','收到，我会结合这条信息一起核实。',now);
    }else if(s.receipt){
      if(/^(谢谢|好的|明白了)[！!。]*$/.test(text))message(s,'ai','不客气，有需要随时告诉我。',now);
      else{
        s.request={id:crypto.randomUUID(),since:now,text,initial:false,escalate:true};
        message(s,'ai','我会沿用这次的办理记录，帮您继续核实。',now);
      }
    }else if(s.offer){
      message(s,'ai','请在上方方案中确认。需要修改时，可以转人工继续处理。',now);
    }else if(s.job?.status==='failed'){
      message(s,'ai','这次查询暂未成功，已通知坐席继续跟进。',now);
    }else if(s.job?.status==='running'){
      message(s,'ai','正在办理，请稍候。',now);
    }else if(s.decision && (s.scene==='shop'?/券|优惠|算价|多少钱|便宜/:/预约|取件|送修/).test(text)){
      if(s.job?.status==='ready') message(s,'ai','方案正在核对中，确认后会发给您。',now);
      else startJob(s,'main',now);
    }else{
      const known=(s.scene==='shop'?/国补|抵扣|优惠券/:/黑屏|故障|送修/).test(text);
      s.request={text:known?c.question:'客户追问「'+text+'」，请协助判断。',initial:known,since:now,id:crypto.randomUUID()};
      note(s,'乐享发起协助请求，等待坐席判断',now);
      message(s,'ai',known?c.ack:'我正在核实，稍后会在这里回复您。',now);
    }
  }
  function transfer(s,to,now){
    if(s.owner===to)return;
    s.owner=to;s.request=null;s.waiting=null;
    if(s.job)s.job.auto=false;
    const text=to==='human'?'人工客服小张已接入，之前的沟通记录已保留。':'您已选择由乐享继续接待。';
    message(s,'event',text,now);note(s,text,now);

  }
  function startJob(s,kind,now,instruction=''){
    if(s.waiting || !s.chat.length || s.job || (kind==='main'&&(s.offer||s.receipt)))return;
    const c=scenarios[s.scene],title=kind==='main'?c.command:c.other;
    s.issue='';
    s.job={id:++s.seq,kind,status:'running',due:now+2600,fail:s.failNext,title,instruction};
    s.failNext=false;
    note(s,'委托乐享 · '+(instruction||title),now);
  }
  function publish(s,now){
    if(s.waiting||s.job?.status!=='ready')return;
    const c=scenarios[s.scene];
    if(s.job.kind==='main'){
      s.request=null;
      s.offer={id:s.job.id};
      message(s,s.owner,'',now,{offer:s.job.id});
    }else message(s,s.owner,c.extra,now);
    note(s,'已向客户发送 · '+s.job.title,now);
    s.job=null;
  }
  function step(prev,a,now=Date.now()){
    const s=structuredClone(prev),c=scenarios[s.scene],text=a.text?.trim().slice(0,300);
    if(s.closed&&a.type==='rate'&&!s.rating&&['满意','一般','不满意'].includes(a.score)){
      s.revision++;s.rating=a.score;return s;
    }
    if(s.closed&&a.type==='unresolved'){
      s.closed=false;s.rating=null;
    }
    if(s.closed||s.waiting&&!['take','ask','withdraw','finish','cancel','fail'].includes(a.type))return prev;
    if(a.requestId&&a.requestId!==s.request?.id)return prev;
    s.revision++;
    switch(a.type){
      case 'ask':if(text)ask(s,text,now);break;
      case 'withdraw':
        if(!s.waiting)return prev;
        s.needsHelp=false;s.request=s.waiting.prior;s.waiting=null;
        message(s,'event','已取消排队，乐享继续接待',now);
        note(s,'用户撤回转人工请求',now);break;
      case 'authorize':
        if(!s.request?.initial||s.owner!=='ai'||s.job||s.offer||s.receipt)return prev;
        s.request=null;s.decision=true;
        note(s,'坐席单次授权 · '+operations[s.scene].scope,now);
        startJob(s,'main',now);
        s.job.auto=true;
        message(s,'ai',s.scene==='shop'?'已核实领券地与收货地不同。我来帮您计算其他优惠。':'专员建议送修检测，我来查询取件时段。',now);break;
      case 'take':transfer(s,'human',now);break;
      case 'resumeAI':
        if(s.owner!=='human'||!a.confirmed||s.job||s.needsHelp)return prev;
        transfer(s,'ai',now);break;
      case 'say':
        if(s.owner==='human'&&text){message(s,'human',text,now);s.needsHelp=false;s.decision=true}
        break;
      case 'advise':
        if(s.owner==='ai'&&s.request&&text){
          s.request=null;s.decision=true;
          note(s,'坐席答复乐享，乐享继续接待'+(a.internal?' · 内部意见：'+a.internal.trim().slice(0,260):''),now);
          message(s,'ai',text,now);
        }break;
      case 'main':case 'extra':startJob(s,a.type,now,text);break;
      case 'finish':
        if(s.job?.status!=='running'||a.id!==s.job.id||now<s.job.due)return prev;
        s.job.status=s.job.fail?'failed':'ready';
        if(s.job.fail)s.issue='failed';
        if(s.job.auto&&!s.job.fail&&s.owner==='ai'&&!s.waiting){
          note(s,'乐享完成已授权操作，本次授权已用完',now);
          publish(s,now);
        }else{
          s.job.auto=false;
          note(s,s.job.fail?'模拟查询超时，等待人工处理':'乐享已返回结果，待确认发送',now);
        }break;
      case 'cancel':
        if(s.job){s.issue=s.job.auto||s.issue?'manual':'';s.job=null;note(s,'坐席已取消本次委托',now)}break;
      case 'retry':
        if(s.job?.status==='failed'){const j=s.job;s.job=null;startJob(s,j.kind,now,j.instruction)}break;
      case 'publish':publish(s,now);break;
      case 'choose':
        if(s.offer&&s.offer.id===a.id&&c.confirm[a.index]){
          const choice=c.confirm[a.index];
          s.receipt=(s.scene==='repair'?choice+'，':'')+c.receipt;
          message(s,'user',choice,now);
          message(s,'event',s.receipt,now);
          s.offer=null;note(s,'收到模拟业务回执 · '+s.receipt,now);
        }break;
      case 'unresolved':
        if(!s.receipt||s.job||s.waiting||s.request||s.needsHelp)return prev;
        s.needsHelp=true;s.incoming=now;
        message(s,'user','还需要帮助，请继续跟进。',now);
        note(s,'用户仍需帮助，请沿用原记录继续处理。',now);
        if(s.owner==='ai'){
          s.waiting={since:now,prior:null};
          message(s,'event','已保留办理记录，正在为您联系人工客服。',now);
        }
        break;
      case 'resolve':
        if(!s.receipt||s.job||s.request||s.needsHelp)return prev;
        s.closed=true;message(s,'event',s.scene==='repair'?'本次咨询结束，取件已预约，维修待跟进。':'客户已确认，本次会话结束',now);
        note(s,'客户确认本次咨询已解决，业务结果单独记录。',now);break;
      case 'fail':s.failNext=a.value;break;
    }
    return s;
  }
  function suggested(s){
    if(s.receipt)return '我已看到您的办理记录，接下来由我继续跟进。请告诉我还有哪里需要帮助。';
    if(s.scene==='repair'){
      const preference=s.preference?'我会优先帮您查看'+s.preference+'的取件时段。':'我可以帮您查一下上门取件时间。';
      return '您已经重启并更新过驱动，不用再试一遍。建议送修检测，'+preference;
    }
    return '我已看到您的国补问题。'+scenarios.shop.answer;
  }
  return {fresh,step,scenarios,operations,suggested};
})();
