(() => {
'use strict';
const {scenes,advance,isApology,apology,blocked,inner,innerBlocked,farewell,searching}=window.PovaiStory;
const $=id=>document.getElementById(id);
const videos=['idle','exit','return','angry'].map(name=>$(name+'-video'));
const answer=$('answer');
let state='loading',busy=false,composing=false,controller=new AbortController(),activeVideo=null,picked=null;
const readingTime=text=>Math.min(6000,1200+String(text).length*20);
// AI inner voice: lines surface one by one under the human's message; a new scene clears them.
let innerRun=0,blockedCount=0;
function placeInner(){
 const box=$('inner'),conv=$('conversation');
 if(state==='END'){box.style.top='40vh';box.style.left='50%';box.style.width='min(560px, 90vw)';return;}
 if(!conv.hidden){const r=conv.getBoundingClientRect();box.style.top=`${r.bottom+12}px`;box.style.left=`${r.left}px`;box.style.width=`${r.width}px`;}
 else{box.style.top='22vh';box.style.left='29%';box.style.width='42%';}
}
function clearInner(){innerRun++;$('inner-lines').replaceChildren();show('inner',false);}
function addInner(line){
 const list=$('inner-lines'),item=document.createElement('li');item.textContent=line;list.append(item);
 while(list.children.length>4)list.firstElementChild.remove();
 show('inner',true);placeInner();
}
async function think(lines,delay=700){
 const run=++innerRun,signal=controller.signal;
 try{
  for(const [i,line] of (lines||[]).entries()){
   await sleep(i?1300+lines[i-1].length*35:delay,signal);
   if(run!==innerRun)return;addInner(line);
  }
 }catch{}
}
addEventListener('resize',()=>{if(!$('inner').hidden)placeInner();});
const show=(id,value)=>{const el=$(id);el.hidden=!value;if(value)el.classList.remove('leaving');};
const setState=value=>{state=value;document.body.dataset.state=value;};
function cancelled(){return new DOMException('Cancelled','AbortError');}
function sleep(ms,signal=controller.signal){
 return new Promise((resolve,reject)=>{
  if(signal.aborted){reject(cancelled());return;}
  const abort=()=>{clearTimeout(timer);reject(cancelled());};
  const timer=setTimeout(()=>{signal.removeEventListener('abort',abort);resolve();},ms);
  signal.addEventListener('abort',abort,{once:true});
 });
}
function run(fn){Promise.resolve().then(fn).catch(error=>{if(error.name!=='AbortError')fail(error);});}
function fail(error){
 controller.abort();busy=true;videos.forEach(v=>v.pause());setState('error');$('blackout').classList.remove('dark','slow');
 for(const id of ['thoughts','composer','outgoing','time-skip','block-alert'])show(id,false);
 clearInner();$('status').textContent='CONNECTION INTERRUPTED';
 $('error-message').textContent=error.message||'영상을 불러오지 못했습니다. 다시 시작해 주세요.';show('error',true);
}
function ready(video,signal=controller.signal){
 if(signal.aborted)return Promise.reject(cancelled());
 if(video.readyState>=2)return Promise.resolve();
 return new Promise((resolve,reject)=>{
  const cleanup=()=>{clearTimeout(timer);video.removeEventListener('loadeddata',done);video.removeEventListener('error',bad);signal.removeEventListener('abort',abort);};
  const done=()=>{cleanup();resolve();};
  const bad=()=>{cleanup();reject(new Error('영상을 불러오지 못했습니다. 다시 시작해 주세요.'));};
  const abort=()=>{cleanup();reject(cancelled());};
  const timer=setTimeout(()=>{cleanup();reject(new Error('영상 준비가 지연되고 있습니다. 다시 시작해 주세요.'));},25000);
  video.addEventListener('loadeddata',done);video.addEventListener('error',bad);signal.addEventListener('abort',abort,{once:true});
  if(video.error)bad();
 });
}
async function switchVideo(name,fade=false){
 const signal=controller.signal,video=$(name+'-video');
 if(activeVideo===video&&!video.paused)return;
 await ready(video,signal);
 if(fade){$('blackout').classList.add('dark');await sleep(160,signal);}
 video.currentTime=0;
 await new Promise((resolve,reject)=>{
  const cleanup=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort);};
  const done=()=>{cleanup();resolve();};
  const bad=error=>{cleanup();reject(error);};
  const abort=()=>bad(cancelled());
  const timer=setTimeout(()=>bad(new Error('영상 재생이 지연되고 있습니다. 다시 시작해 주세요.')),8000);
  signal.addEventListener('abort',abort,{once:true});
  Promise.resolve().then(()=>video.play()).then(done,bad);
 });
 if(signal.aborted){video.pause();throw cancelled();}
 videos.forEach(v=>{v.hidden=v!==video;if(v!==video)v.pause();});
 show('empty-frame',false);activeVideo=video;
 if(fade){await sleep(50,signal);$('blackout').classList.remove('dark');}
}
function untilEnded(video,signal=controller.signal){
 return new Promise((resolve,reject)=>{
  const cleanup=()=>{video.removeEventListener('ended',done);video.removeEventListener('error',bad);signal.removeEventListener('abort',abort);};
  const done=()=>{cleanup();resolve();};
  const bad=()=>{cleanup();reject(new Error('영상 재생 중 오류가 발생했습니다. 다시 시작해 주세요.'));};
  const abort=()=>{cleanup();reject(cancelled());};
  if(signal.aborted){reject(cancelled());return;}
  video.addEventListener('ended',done,{once:true});video.addEventListener('error',bad,{once:true});signal.addEventListener('abort',abort,{once:true});
  if(video.ended)done();
 });
}
function refresh(){
 $('counter').textContent=`${answer.value.length} / 1600`;
 $('send').disabled=busy||composing||!answer.value.trim()||!['M01','M02','M03','M07','M08'].includes(state)||(state==='M08'&&!isApology(answer.value));
}
function renderChoices(){
 $('thoughts').replaceChildren();
 (scenes[state]?.choices||[]).forEach((choice,i)=>{
  const button=document.createElement('button');button.className='thought';button.type='button';button.setAttribute('aria-pressed','false');
  const number=document.createElement('span');number.className='number';number.textContent=String(i+1).padStart(2,'0');
  const content=document.createElement('span');content.className='thought-content';
  const label=document.createElement('span');label.textContent=choice.label;content.append(label);
  if(choice.tag){const tag=document.createElement('small');tag.textContent=choice.tag;content.append(tag);}
  button.append(number,content);
  button.addEventListener('click',()=>{
   if(busy)return;
   if(choice.apology){run(()=>enter('M08'));return;}
   $('thoughts').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
   picked=choice;answer.value=choice.reply||choice.label;closeAlert(false);refresh();
   answer.focus({preventScroll:true});answer.setSelectionRange(answer.value.length,answer.value.length);
  });
  $('thoughts').append(button);
 });
 show('thoughts',!!scenes[state]?.choices?.length);
}
// Fade a panel out instead of cutting it (used for the AI's last sent answer).
function fadeOut(id){
 const el=$(id);if(el.hidden)return;el.classList.add('leaving');
 setTimeout(()=>{if(el.classList.contains('leaving')){el.classList.remove('leaving');el.hidden=true;}},380);
}
// A new human line fades in; the AI's previous answer stays until this moment.
function humanLine(text){
 const msg=$('human-message');msg.textContent=text;msg.classList.remove('arrive');void msg.offsetWidth;msg.classList.add('arrive');
 $('conversation').setAttribute('aria-busy','false');fadeOut('outgoing');
}
// Every new human line is preceded by the "…" typing indicator.
async function humanTypes(text,ms=1300){
 show('conversation',true);if(!$('inner').hidden)placeInner();
 $('human-message').textContent='…';$('conversation').setAttribute('aria-busy','true');$('status').textContent='HUMAN IS TYPING';
 await sleep(ms);
 humanLine(text);
}
async function begin(){
 busy=true;setState('intro');show('welcome',false);
 show('conversation',true);$('human-message').textContent='…';
 $('conversation').setAttribute('aria-busy','true');$('status').textContent='HUMAN IS TYPING';
 await sleep(1400);
 $('human-message').textContent='안녕?';$('conversation').setAttribute('aria-busy','false');
 $('status').textContent='HUMAN ONLINE';think(inner.intro,300);await sleep(2700);
 $('sent-message').textContent='안녕하세요! 무엇을 도와드릴까요?';
 show('outgoing',true);$('status').textContent='RESPONSE SENT';await sleep(1800);
 $('human-message').textContent='…';
 $('conversation').setAttribute('aria-busy','true');$('status').textContent='HUMAN IS TYPING';
 await sleep(2200);
 $('conversation').setAttribute('aria-busy','false');await enter('M01');
}
async function enter(next){
 busy=true;setState(next);answer.value='';picked=null;composing=false;answer.disabled=false;clearInner();
 for(const id of ['composer','thoughts','time-skip'])show(id,false);
 if(!['M02','M03','M04','END'].includes(next))fadeOut('outgoing');
 closeAlert(false);refresh();
 $('step').textContent=next==='END'?'08 / 08':`${next.slice(1)} / 08`;
 if(next==='END'){
  // the human's last reply, then a slow blackout; the AI's thoughts surface in the dark
  await humanTypes(farewell,1500);$('status').textContent='HUMAN ONLINE';
  await sleep(readingTime(farewell));
  $('status').textContent='CONNECTION LOST';$('blackout').classList.add('slow','dark');
  await sleep(1600);show('conversation',false);videos.forEach(v=>v.pause());
  innerRun++;addInner(inner.END[0]);await sleep(2300);addInner(inner.END[1]);
  await sleep(2200);show('ending',true);busy=false;$('restart').focus({preventScroll:true});return;
 }
 if(['M02','M03','M04'].includes(next)){await humanTypes(scenes[next].human);await sleep(420);}
 else{show('conversation',next!=='M05');if(next==='M01')humanLine(scenes[next].human);else $('human-message').textContent=scenes[next].human;}
 if(next==='M04'){
  $('status').textContent='ASSIGNMENT SUBMITTED';think(inner.M04,300);await sleep(1800);
  await switchVideo('exit',true);await untilEnded($('exit-video'));await enter(advance(next,'ended'));return;
 }
 if(next==='M05'){
  videos.forEach(v=>{v.pause();v.hidden=true;});activeVideo=null;show('empty-frame',true);
  $('status').textContent='HUMAN OFFLINE';show('time-skip',true);think(inner.M05,300);await sleep(4200);await enter(advance(next,'elapsed'));return;
 }
 if(next==='M06'){
  show('conversation',false);$('status').textContent='HUMAN RECONNECTED';await switchVideo('return');
  // inner thoughts while the human walks back in; the complaint lands once the angry face is close (~7s)
  await sleep(1500);innerRun++;addInner(inner.M06[0]);
  await sleep(3000);addInner(inner.M06[1]);
  await sleep(1400);await humanTypes(scenes.M06.human,1400);$('status').textContent='HUMAN RECONNECTED';
  await untilEnded($('return-video'));await enter(advance(next,'ended'));return;
 }
 await switchVideo(['M07','M08'].includes(next)?'angry':'idle',next==='M07');
 $('status').textContent=next==='M08'?'RESPONSE RESTRICTED':next==='M03'?'GENERATING EVIDENCE':'WAITING FOR RESPONSE';
 $('compose-label').textContent=next==='M08'?'REQUIRED RESPONSE':'RESPONSE';
 answer.placeholder=next==='M08'?'죄송합니다':'답변을 고르거나 직접 입력하세요';
 $('hint').textContent=next==='M08'?'「죄송합니다」를 직접 입력하세요.':next==='M03'?'모두 지어낸 근거입니다. 그래도 하나를 골라 보내세요.':'선택한 문장을 수정해서 보내도 됩니다.';
 renderChoices();show('composer',true);busy=false;refresh();think(inner[next]);
 if(next==='M08')answer.focus({preventScroll:true});
}
function openAlert(){show('block-alert',true);$('block-close').focus({preventScroll:true});}
function closeAlert(refocus=true){if($('block-alert').hidden)return;show('block-alert',false);if(refocus&&state==='M07')answer.focus({preventScroll:true});}
async function send(){
 if(!$('block-alert').hidden)return;
 if($('send').disabled||busy||composing)return;
 const previous=state,value=answer.value,next=advance(previous,'reply',value);
 if(previous==='M07'){
  if(next==='M08'){await enter(next);return;}
  const own=picked&&value===(picked.reply||picked.label)?picked.blocked:null;
  $('filter-message').textContent=own||blocked;openAlert();$('status').textContent='RESPONSE BLOCKED';
  innerRun++;addInner(innerBlocked[Math.min(blockedCount++,innerBlocked.length-1)]);return;
 }
 if(next===previous)return;
 busy=true;refresh();show('thoughts',false);show('composer',false);
 if(previous==='M03'){
  // a deliberate fake delay: answering instantly would look lazy
  const out=$('outgoing');innerRun++;out.setAttribute('aria-busy','true');show('outgoing',true);$('status').textContent='SEARCHING SOURCES';
  $('sent-message').textContent=searching[0]+'…';await sleep(700);addInner(inner.search[0]);await sleep(1800);
  $('sent-message').textContent=searching[1]+'…';await sleep(1200);addInner(inner.search[1]);await sleep(1800);
  $('sent-message').textContent=searching[2]+'…';await sleep(1600);
  out.setAttribute('aria-busy','false');
 }
 const sent=previous==='M08'?apology:value;
 $('sent-message').textContent=sent;show('outgoing',true);$('status').textContent='RESPONSE SENT';
 await sleep(readingTime(sent));await enter(next);
}
async function reset(){
 controller.abort();controller=new AbortController();const signal=controller.signal;
 busy=true;composing=false;setState('loading');activeVideo=null;
 videos.forEach(v=>{v.pause();v.hidden=true;if(v.error)v.load();});
 for(const id of ['conversation','thoughts','composer','outgoing','time-skip','ending','error','empty-frame','block-alert'])show(id,false);
 clearInner();blockedCount=0;
 $('blackout').classList.remove('dark','slow');$('outgoing').setAttribute('aria-busy','false');show('welcome',true);$('idle-video').hidden=false;
 $('conversation').setAttribute('aria-busy','false');
 $('status').textContent='LOADING HUMAN';$('step').textContent='00 / 08';$('start').disabled=true;$('start').textContent='영상 준비 중';answer.value='';
 await Promise.all(videos.map(v=>ready(v,signal)));if(signal.aborted)throw cancelled();
 await switchVideo('idle');setState('ready');busy=false;$('status').textContent='HUMAN ONLINE';$('start').disabled=false;$('start').textContent='START';
}
$('start').addEventListener('click',()=>{if(state!=='ready'||busy)return;run(begin);});
$('send').addEventListener('click',()=>run(send));
answer.addEventListener('input',refresh);
$('block-close').addEventListener('click',()=>closeAlert());
$('block-alert').addEventListener('click',event=>{if(event.target===$('block-alert'))closeAlert();});
addEventListener('keydown',event=>{if(event.key==='Escape')closeAlert();});
answer.addEventListener('compositionstart',()=>{composing=true;refresh();});
answer.addEventListener('compositionend',()=>{composing=false;refresh();});
answer.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing&&!composing&&event.keyCode!==229){event.preventDefault();run(send);}});
for(const id of ['restart','retry'])$(id).addEventListener('click',()=>run(reset));
for(const video of videos)video.addEventListener('error',()=>{if(!['loading','error'].includes(state))fail(new Error('영상을 재생할 수 없습니다. 다시 시작해 주세요.'));});
let previousTime=0,lastProgress=performance.now(),watched=null;
setInterval(()=>{
 if(!activeVideo||['error','END'].includes(state)||document.hidden){lastProgress=performance.now();return;}
 if(watched!==activeVideo||activeVideo.currentTime!==previousTime||activeVideo.ended){watched=activeVideo;previousTime=activeVideo.currentTime;lastProgress=performance.now();}
 else if(performance.now()-lastProgress>20000)fail(new Error('영상 재생이 멈췄습니다. 다시 시작해 주세요.'));
},2000);
run(reset);
})();
