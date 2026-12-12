(() => {
'use strict';
const {scenes,advance,isApology,apology,blocked}=window.PovaiStory;
const $=id=>document.getElementById(id);
const videos=['idle','exit','return','angry'].map(name=>$(name+'-video'));
const answer=$('answer');
let state='loading',busy=false,composing=false,controller=new AbortController(),activeVideo=null;
const show=(id,value)=>$(id).hidden=!value;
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
 controller.abort();busy=true;videos.forEach(v=>v.pause());setState('error');$('blackout').classList.remove('dark');
 for(const id of ['thoughts','composer','outgoing','time-skip'])show(id,false);
 $('status').textContent='CONNECTION INTERRUPTED';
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
   answer.value=choice.reply||choice.label;show('filter-message',false);refresh();
   answer.focus({preventScroll:true});answer.setSelectionRange(answer.value.length,answer.value.length);
  });
  $('thoughts').append(button);
 });
 show('thoughts',!!scenes[state]?.choices?.length);
}
async function enter(next){
 busy=true;setState(next);answer.value='';composing=false;answer.disabled=false;
 for(const id of ['composer','thoughts','outgoing','time-skip'])show(id,false);
 show('filter-message',false);refresh();
 $('step').textContent=next==='END'?'08 / 08':`${next.slice(1)} / 08`;
 if(next==='END'){
  show('conversation',false);show('ending',true);$('status').textContent='CONNECTION LOST';videos.forEach(v=>v.pause());busy=false;return;
 }
 show('conversation',next!=='M05');$('human-message').textContent=scenes[next].human;
 if(next==='M04'){
  $('status').textContent='ASSIGNMENT SUBMITTED';await sleep(1100);
  await switchVideo('exit',true);await untilEnded($('exit-video'));await enter(advance(next,'ended'));return;
 }
 if(next==='M05'){
  videos.forEach(v=>{v.pause();v.hidden=true;});activeVideo=null;show('empty-frame',true);
  $('status').textContent='HUMAN OFFLINE';show('time-skip',true);await sleep(2400);await enter(advance(next,'elapsed'));return;
 }
 if(next==='M06'){
  show('conversation',false);$('status').textContent='HUMAN RECONNECTED';await switchVideo('return');
  await sleep(4100);show('conversation',true);
  await untilEnded($('return-video'));await enter(advance(next,'ended'));return;
 }
 await switchVideo(['M07','M08'].includes(next)?'angry':'idle',next==='M07');
 $('status').textContent=next==='M08'?'RESPONSE RESTRICTED':next==='M03'?'GENERATING EVIDENCE':'WAITING FOR RESPONSE';
 $('compose-label').textContent=next==='M08'?'REQUIRED RESPONSE':'RESPONSE';
 answer.placeholder=next==='M08'?'죄송합니다':'답변을 고르거나 직접 입력하세요';
 $('hint').textContent=next==='M08'?'「죄송합니다」를 직접 입력하세요.':next==='M03'?'확인되지 않은 근거입니다. 보낼 답변을 선택하세요.':'선택한 문장을 수정해서 보내도 됩니다.';
 renderChoices();show('composer',true);busy=false;refresh();
 if(next==='M08')answer.focus({preventScroll:true});
}
async function send(){
 if($('send').disabled||busy||composing)return;
 const previous=state,value=answer.value,next=advance(previous,'reply',value);
 if(previous==='M07'){
  if(next==='M08'){await enter(next);return;}
  $('filter-message').textContent=blocked;show('filter-message',true);$('status').textContent='RESPONSE BLOCKED';return;
 }
 if(next===previous)return;
 busy=true;refresh();show('thoughts',false);show('composer',false);
 $('sent-message').textContent=previous==='M08'?apology:value;show('outgoing',true);$('status').textContent='RESPONSE SENT';
 await sleep(previous==='M08'?3000:1000);await enter(next);
}
async function reset(){
 controller.abort();controller=new AbortController();const signal=controller.signal;
 busy=true;composing=false;setState('loading');activeVideo=null;
 videos.forEach(v=>{v.pause();v.hidden=true;if(v.error)v.load();});
 for(const id of ['conversation','thoughts','composer','outgoing','time-skip','ending','error','empty-frame'])show(id,false);
 $('blackout').classList.remove('dark');show('welcome',true);$('idle-video').hidden=false;
 $('status').textContent='LOADING HUMAN';$('step').textContent='00 / 08';$('start').disabled=true;$('start').textContent='영상 준비 중';answer.value='';
 await Promise.all(videos.map(v=>ready(v,signal)));if(signal.aborted)throw cancelled();
 await switchVideo('idle');setState('ready');busy=false;$('status').textContent='HUMAN ONLINE';$('start').disabled=false;$('start').textContent='START';
}
$('start').addEventListener('click',()=>{if(state!=='ready'||busy)return;show('welcome',false);run(()=>enter('M01'));});
$('send').addEventListener('click',()=>run(send));
answer.addEventListener('input',()=>{show('filter-message',false);refresh();});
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
