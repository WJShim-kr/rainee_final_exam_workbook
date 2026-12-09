(() => {
  "use strict";
  const bank = window.PRACTICE_BANK || [];
  const byId = new Map(bank.map(q => [q.id,q]));
  const pick = ids => ids.map(id => byId.get(id)).filter(Boolean);
  const exam1 = ["l3-2","l4-2","l5-2","l3-4","l4-3","l5-4","l3-5","l4-7","l5-5","l3-8","l4-9","l5-8","l3-10","l4-10","l5-11","l3-16","l4-14","l5-12","l5-20","l3-21","l4-25","l5-23","l3-24","l4-26","l5-28"];
  const exam2 = ["l3-6","l4-5","l5-3","l3-7","l4-6","l5-6","l3-9","l4-8","l5-7","l3-11","l4-11","l5-9","l3-17","l4-13","l5-14","l3-18","l4-16","l5-15","l5-19","l3-25","l4-27","l5-24","l3-28","l4-28","l5-30"];
  const sets = [
    {id:"lesson3",title:"3과 실전 변형",section:"과별 실전",items:bank.filter(q=>q.unit===3&&!q.focus)},
    {id:"lesson4",title:"4과 실전 변형",section:"과별 실전",items:bank.filter(q=>q.unit===4&&!q.focus)},
    {id:"lesson5",title:"5과 실전 변형",section:"과별 실전",items:bank.filter(q=>q.unit===5&&!q.focus)},
    {id:"suneung",title:"수특 1~7 실전 변형",section:"외부지문 실전",items:bank.filter(q=>q.unit==="suneung")},
    {id:"mock",title:"6월 학평 실전 변형",section:"외부지문 실전",items:bank.filter(q=>q.unit==="mock")},
    {id:"grammar",title:"어법 집중",section:"유형별 훈련",items:bank.filter(q=>q.focus==="grammar")},
    {id:"writing",title:"서술형 집중",section:"유형별 훈련",items:bank.filter(q=>q.focus==="writing")},
    {id:"exam1",title:"통합 실전 모의고사 1회",section:"실전 시험",exam:true,items:pick(exam1)},
    {id:"exam2",title:"통합 실전 모의고사 2회",section:"실전 시험",exam:true,items:pick(exam2)},
    {id:"wrong",title:"오답 다시 풀기",section:"나만의 복습",dynamic:"wrong"},
    {id:"bookmark",title:"북마크 문제",section:"나만의 복습",dynamic:"bookmark"}
  ];
  let ctx=null, p=null, activeId="lesson3", index=0, dynamicItems=[];
  const esc = v => String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
  const normal = v => String(v??"").normalize("NFKC").toLowerCase().replace(/[’‘]/g,"'").replace(/[.,!?;:"“”]/g,"").replace(/\s+/g," ").trim();
  const sourceLabel = q => q.sourceLabel || "교과서 "+q.unit+"과 p."+q.page;
  const getSet = () => sets.find(s=>s.id===activeId) || sets[0];
  const itemsFor = s => s.dynamic==="wrong" ? bank.filter(q=>p.latest[q.id]?.status==="wrong") : s.dynamic==="bookmark" ? bank.filter(q=>p.bookmarks[q.id]) : s.items;
  const currentItems = () => getSet().dynamic ? dynamicItems : getSet().items;
  function state(s){return p.sets[s.id] || (p.sets[s.id]={answers:{},submitted:false,index:0});}
  function attempt(s,q){return state(s).answers[q.id] || (state(s).answers[q.id]={});}
  function save(){ctx.saveStore();}
  function hasDraft(a){return a && a.draft!==undefined && a.draft!==null && String(a.draft).trim()!=="";}
  function order(q,s) {
    const result=q.options.map((_,i)=>i);
    let seed=2166136261;
    for(const c of q.id+"-"+s.id){seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;}
    for(let i=result.length-1;i>0;i--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const j=seed%(i+1);[result[i],result[j]]=[result[j],result[i]];}
    return result;
  }
  function grade(q,a){
    if(!hasDraft(a)) return "wrong";
    if(q.kind==="m") return q.options[Number(a.draft)]?.correct ? "correct" : "wrong";
    if(q.answers.some(v=>normal(v)===normal(a.draft))) return "correct";
    return q.kind==="w" ? "pending" : "wrong";
  }
  function setStatus(q,a,status){
    a.status=status;a.checked=true;a.checkedAt=Date.now();
    p.latest[q.id]={status,at:a.checkedAt};
  }
  function stats(s,items){
    const a=state(s).answers;
    let done=0, correct=0, pending=0, drafted=0;
    for(const q of items){const x=a[q.id]||{};if(hasDraft(x))drafted++;if(x.checked){done++;if(x.status==="correct")correct++;if(x.status==="pending")pending++;}}
    return {done,correct,pending,drafted,total:items.length};
  }
  function nav(){
    let last="";
    ctx.lessonList.innerHTML=sets.map(s=>{
      const items=s.id===activeId && s.dynamic ? dynamicItems : itemsFor(s);
      const sc=stats(s,items);
      const h=last===s.section?"":'<div class="lesson-section">'+esc(s.section)+'</div>';
      last=s.section;
      const info=s.dynamic ? items.length+"문항" : (s.exam&&!state(s).submitted?sc.drafted:sc.done)+" / "+sc.total+" · "+(s.exam?"시험":"학습");
      return h+'<button type="button" class="lesson-btn '+(s.id===activeId?"active":"")+'" data-practice-set="'+s.id+'">'+esc(s.title)+'<span class="mini">'+esc(info)+'</span></button>';
    }).join("");
    ctx.lessonList.querySelectorAll("[data-practice-set]").forEach(b=>b.addEventListener("click",()=>select(b.dataset.practiceSet)));
  }
  function select(id){
    activeId=id;
    const s=getSet();
    if(s.dynamic)dynamicItems=itemsFor(s).slice();
    index=Math.min(state(s).index||0, Math.max(0,currentItems().length-1));
    p.activeId=activeId;save();render();window.scrollTo({top:0,behavior:"smooth"});
  }
  function typeStats(){
    const groups={};
    for(const q of bank){const a=p.latest[q.id];if(!a||a.status==="pending")continue;const v=groups[q.type]||(groups[q.type]={right:0,total:0});v.total++;if(a.status==="correct")v.right++;}
    const values=Object.entries(groups);
    if(!values.length)return '<p class="meta">채점한 문제부터 유형별 정답률이 표시됩니다.</p>';
    return '<div class="pr-type-grid">'+values.map(([t,v])=>'<div><b>'+esc(t)+'</b><span>'+v.right+'/'+v.total+' · '+Math.round(v.right/v.total*100)+'%</span><div class="progress-track"><div class="progress-fill" style="width:'+Math.round(v.right/v.total*100)+'%"></div></div></div>').join("")+'</div>';
  }
  function explanation(q,s,a) {
    if(!a.checked||(s.exam&&!state(s).submitted))return "";
    const status=a.status;
    const statusLabel=status==="correct"?"정답입니다":status==="pending"?"서술형 — 인정 기준으로 확인하세요":!hasDraft(a)?"미응답":"오답입니다";
    let body='<div class="pr-explain"><div class="pr-result '+(status==="correct"?"pr-good":status==="pending"?"pr-neutral":"pr-bad")+'">'+esc(statusLabel)+'</div><p class="meta">출제 근거 · '+esc(sourceLabel(q))+' · 새로 제작한 변형문항</p>';
    if(q.kind==="m"){
      const ord=order(q,s), correctIdx=q.options.findIndex(o=>o.correct), correctNumber=ord.indexOf(correctIdx)+1;
      body+='<h4>정답 · '+correctNumber+'번</h4><div class="pr-answer">'+esc(q.options[correctIdx].text)+'</div><h4>정답 근거 및 해설</h4><p>'+esc(q.options[correctIdx].why)+'</p><h4>선지별 해설</h4><div class="pr-rationales">';
      body+=ord.map((v,i)=>'<div class="'+(q.options[v].correct?"pr-right":"")+'"><b>'+String(i+1)+'. '+esc(q.options[v].text)+'</b><p>'+esc(q.options[v].why)+'</p></div>').join("");
      body+='</div>';
    }else{
      body+='<h4>모범답안</h4><div class="pr-answer">'+esc(q.answers[0])+'</div>';
      if(q.answers.length>1)body+='<h4>다른 인정 답안 예시</h4>'+q.answers.slice(1).map(v=>'<div class="pr-alternative">'+esc(v)+'</div>').join("");
      body+='<h4>문장 구조 및 정답 근거</h4><p>'+esc(q.explain)+'</p><h4>채점 기준</h4><p>'+esc(q.rubric)+'</p>';
      if(q.kind==="w"&&hasDraft(a))body+='<p class="meta">자동 채점은 등록된 예시 답안과 비교합니다. 표현이 달라도 채점 기준을 모두 충족하면 아래에서 직접 인정할 수 있습니다.</p><div class="pr-actions"><button type="button" class="filter-btn" data-self="correct">인정 답안으로 표시</button><button type="button" class="filter-btn" data-self="wrong">오답으로 표시</button></div>';
    }
    if(!s.exam)body+='<div class="pr-actions"><button type="button" class="filter-btn" data-pr-retry>이 문제 다시 풀기</button></div>';
    return body+'</div>';
  }
  function render(){
    const s=getSet(), list=currentItems(), st=state(s);
    index=Math.max(0,Math.min(index,Math.max(0,list.length-1)));
    st.index=index;
    nav();
    const sc=stats(s,list), visibleScore=!s.exam||st.submitted, count=visibleScore?sc.done:sc.drafted;
    const pct=sc.total?Math.round(count/sc.total*100):0;
    const desc=s.exam ? (st.submitted?"제출 완료 · 문제별 해설을 열어 오답을 정리하세요.":"실전 모드: 모든 답을 선택·입력한 후 마지막에 제출하세요. 제출 전에는 정답과 해설이 숨겨집니다. 두 회차는 문제은행을 중복 없이 재배치했습니다.") : s.dynamic ? "저장된 문제를 다시 풀 수 있습니다. 복습 기록은 자동 저장됩니다." : "시험범위 원문을 바탕으로 만든 내신 변형문제입니다. 문제를 풀고 확인하면 상세 해설이 열립니다.";
    let html='<section class="lesson-head pr-head"><div class="kicker"><span class="pill">내신 실전 대비</span><span class="pill source">'+esc(s.id==="suneung"?"수특 1~7":s.id==="mock"?"6월 학평 29·30·31·32·35":s.exam||s.id==="grammar"||s.id==="writing"||s.id.startsWith("lesson")?"교과서 3·4·5과":"전체 시험범위")+'</span></div><h2>'+esc(s.title)+'</h2><p class="meta">'+esc(desc)+'</p><div class="pr-summary"><div><b>'+count+' / '+sc.total+'</b><span>'+(visibleScore?"채점 진행":"답안 작성")+'</span></div>'+(visibleScore?'<div><b>'+sc.correct+' / '+sc.total+'</b><span>정답'+(sc.pending?" · 자가채점 "+sc.pending+"개":"")+'</span></div>':'')+'<div><b>'+pct+'%</b><span>진행률</span></div></div><div class="progress-track"><div class="progress-fill" style="width:'+pct+'%"></div></div><div class="pr-actions pr-head-actions"><button type="button" class="filter-btn" data-pr-reset>이 세트 다시 시작</button>'+(s.exam&&!st.submitted&&list.length?'<button type="button" class="primary-btn" data-pr-submit>모의고사 제출</button>':'')+'</div></section>';
    if(!list.length){
      html+='<section class="stage"><div class="empty">'+(s.id==="wrong"?"아직 저장된 오답이 없습니다. 문제를 풀고 채점하면 여기에 모입니다.":"아직 북마크한 문제가 없습니다. 각 문항의 북마크 버튼으로 저장하세요.")+'</div></section>';
    }else{
      html+='<section class="stage pr-jump"><div class="meta">문제 번호 · '+(s.exam&&!st.submitted?"작성 여부만 표시":"초록: 정답 · 빨강: 오답 · 노랑: 자가채점 대기")+'</div><div class="pr-number-grid">'+list.map((q,i)=>{
        const a=st.answers[q.id]||{};const v=visibleScore&&a.checked?" pr-"+a.status:hasDraft(a)?" pr-drafted":"";
        return '<button type="button" class="pr-num'+v+(i===index?" pr-active":"")+'" data-pr-index="'+i+'" aria-label="'+(i+1)+'번 문제">'+(i+1)+'</button>';
      }).join("")+'</div></section>';
      const q=list[index], a=attempt(s,q), locked=s.exam?st.submitted:a.checked, bookmarked=!!p.bookmarks[q.id];
      html+='<section class="stage pr-question"><div class="kicker"><span class="pill">'+(index+1)+' / '+list.length+'</span><span class="pill source">'+esc(q.sourceLabel || q.unit+'과')+' · '+esc(q.type)+'</span><span class="pill source">난이도 '+esc(q.level)+'</span><span class="generated">변형문항</span><button class="filter-btn pr-bookmark" type="button" data-pr-bookmark aria-pressed="'+bookmarked+'">'+(bookmarked?"★ 북마크됨":"☆ 북마크")+'</button></div><p class="pr-prompt">'+esc(q.prompt)+'</p>';
      if(!s.exam||st.submitted)html+='<div class="meta pr-source">출제 범위 · '+esc(sourceLabel(q))+'</div>';
      if(q.kind==="m"){
        html+='<div class="options pr-options">'+order(q,s).map((k,i)=>{
          let cls="option";
          if(locked&&q.options[k].correct)cls+=" correct";
          else if(locked&&Number(a.draft)===k&&hasDraft(a))cls+=" wrong";
          else if(!locked&&hasDraft(a)&&Number(a.draft)===k)cls+=" pr-selected";
          return '<button type="button" class="'+cls+'" data-pr-option="'+k+'" aria-pressed="'+(hasDraft(a)&&Number(a.draft)===k)+'" '+(locked?"disabled":"")+'><b>'+(i+1)+'.</b> '+esc(q.options[k].text)+'</button>';
        }).join("")+'</div>';
      }else{
        html+='<textarea class="answer-input pr-writing" rows="'+(q.kind==="w"?4:2)+'" data-pr-input autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="'+(q.kind==="w"?"조건에 맞춰 완전한 영어 문장으로 작성하세요.":"정답을 입력하세요.")+'" '+(locked?"readonly":"")+'>'+esc(a.draft??"")+'</textarea>';
      }
      if(!s.exam&&!a.checked)html+='<div class="pr-actions"><button type="button" class="primary-btn" data-pr-check '+(!hasDraft(a)?"disabled":"")+'>정답 확인 · 해설 보기</button></div>';
      if(s.exam&&!st.submitted)html+='<div class="meta">답안은 자동 저장됩니다. 정답은 전체 시험 제출 후 확인할 수 있습니다.</div>';
      html+=explanation(q,s,a);
      html+='<div class="pr-pagination"><button type="button" class="filter-btn" data-pr-prev '+(index===0?"disabled":"")+'>← 이전</button><span class="meta">'+(index+1)+' / '+list.length+'</span><button type="button" class="primary-btn" data-pr-next '+(index===list.length-1?"disabled":"")+'>다음 →</button></div></section>';
      if(s.exam&&!st.submitted)html+='<section class="stage"><button type="button" class="primary-btn" data-pr-submit>전체 답안 제출 · 채점하기</button></section>';
    }
    html+='<section class="stage"><h3>유형별 정답률</h3><p class="meta">최근 채점 결과 기준 · 서술형 인정 여부는 직접 수정 가능</p>'+typeStats()+'</section><section class="stage"><h3>이용 안내</h3><p class="meta">교과서 120문항 + 수특 35문항 + 학평 25문항 = 총 180개 신규 문제. 교과서 통합 모의고사 2회(각 25문항)는 기존 문제은행에서 재구성한 복습용 세트이며, 두 모의고사끼리는 문항이 겹치지 않습니다. 총 230개 학습 슬롯. 기존 워크북 기록과 실전 학습 기록은 함께 이 브라우저에 저장됩니다.</p></section>';
    ctx.lessonRoot.innerHTML=html;
    const root=ctx.lessonRoot;
    root.querySelectorAll("[data-pr-index]").forEach(b=>b.onclick=()=>jump(Number(b.dataset.prIndex)));
    root.querySelector("[data-pr-reset]")?.addEventListener("click",()=>{
      if(!confirm("이 세트의 답안을 초기화할까요? 다른 세트와 기존 교과서 진도는 그대로 유지됩니다."))return;
      p.sets[s.id]={answers:{},submitted:false,index:0};
      index=0;save();render();
    });
    root.querySelectorAll("[data-pr-submit]").forEach(b=>b.onclick=()=>{
      const blanks=list.filter(q=>!hasDraft(st.answers[q.id])).length;
      if(!confirm(blanks?"미응답 "+blanks+"문항이 있습니다. 그래도 제출하고 해설을 확인할까요?":"전체 답안을 제출하고 해설을 확인할까요?"))return;
      st.submitted=true;
      for(const q of list){const a=attempt(s,q);setStatus(q,a,grade(q,a));}
      save();render();ctx.showToast("채점이 완료되었습니다.");
    });
    if(!list.length)return;
    const q=list[index],a=attempt(s,q);
    root.querySelector("[data-pr-bookmark]")?.addEventListener("click",()=>{if(p.bookmarks[q.id])delete p.bookmarks[q.id];else p.bookmarks[q.id]=true;save();render();});
    root.querySelectorAll("[data-pr-option]").forEach(b=>b.addEventListener("click",()=>{a.draft=Number(b.dataset.prOption);save();render();}));
    root.querySelector("[data-pr-input]")?.addEventListener("input",e=>{
      a.draft=e.target.value;save();
      const check=root.querySelector("[data-pr-check]");if(check)check.disabled=!hasDraft(a);
    });
    root.querySelector("[data-pr-check]")?.addEventListener("click",()=>{
      if(!hasDraft(a))return;setStatus(q,a,grade(q,a));save();render();
    });
    root.querySelectorAll("[data-self]").forEach(b=>b.onclick=()=>{setStatus(q,a,b.dataset.self);save();render();});
    root.querySelector("[data-pr-retry]")?.addEventListener("click",()=>{delete st.answers[q.id];save();render();});
    root.querySelector("[data-pr-prev]")?.addEventListener("click",()=>jump(index-1));
    root.querySelector("[data-pr-next]")?.addEventListener("click",()=>jump(index+1));
  }
  function jump(i){
    index=Math.max(0,Math.min(i,currentItems().length-1));
    state(getSet()).index=index;save();render();
    ctx.lessonRoot.querySelector(".pr-question")?.scrollIntoView({behavior:"smooth",block:"start"});
  }
  window.WORKBOOK_PRACTICE = {
    mount(context){
      ctx=context;
      p=ctx.store.practice||(ctx.store.practice={sets:{},bookmarks:{},latest:{},activeId:"lesson3"});
      p.sets=p.sets||{};p.bookmarks=p.bookmarks||{};p.latest=p.latest||{};
      activeId=sets.some(s=>s.id===p.activeId)?p.activeId:"lesson3";
      const s=getSet();
      if(s.dynamic)dynamicItems=itemsFor(s).slice();
      index=state(s).index||0;
      render();
    },
    audit(){
      return {bank:bank.length,unique:new Set(bank.map(q=>q.id)).size,sets:sets.filter(s=>!s.dynamic).map(s=>({id:s.id,count:s.items.length})),examOverlap:exam1.filter(id=>exam2.includes(id)),invalid:bank.filter(q=>!q.prompt||!q.page||(q.kind==="m"?(q.options.filter(o=>o.correct).length!==1||q.options.some(o=>!o.why||!o.text)):(!q.answers?.length||!q.explain||!q.rubric))).map(q=>q.id)};
    }
  };
})();