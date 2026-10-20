(() => {
'use strict';
const {excerpts,questions,rejection,thoughts,validFirstAnswer,normalize} = window.PovaiContent;

const $ = id => document.getElementById(id);
const idle=$('idle-video'),reject=$('reject-video'),answer=$('answer');
let state='loading',generation=0,extracting=false,articleSelected=false,selectedThought=null,controller=new AbortController(),watchdog;
const visible=(id,show)=>$(id).hidden=!show;
const setState=next=>{state=next;document.body.dataset.state=next;};
function wait(ms,token=generation){return new Promise((resolve,rejectPromise)=>{
  const signal=controller.signal;
  if(token!==generation||signal.aborted){rejectPromise(new Error('cancelled'));return;}
  const timer=setTimeout(()=>{signal.removeEventListener('abort',abort);token===generation?resolve():rejectPromise(new Error('cancelled'));},ms);
  function abort(){clearTimeout(timer);rejectPromise(new Error('cancelled'));}
  signal.addEventListener('abort',abort,{once:true});
});}
function run(operation){Promise.resolve().then(operation).catch(error=>{if(error.message!=='cancelled')showError(error.message);});}
function showError(message){
  clearInterval(watchdog);controller.abort();generation++;setState('error');idle.pause();reject.pause();
  $('blackout').classList.remove('dark');$('error-message').textContent=message;
  visible('error',true);$('send').disabled=true;
}
function videoReady(video){
  if(video.readyState>=2)return Promise.resolve();
  return new Promise((resolve,rejectPromise)=>{
    const cleanup=()=>{clearTimeout(timer);video.removeEventListener('loadeddata',done);video.removeEventListener('error',fail);};
    const done=()=>{cleanup();resolve();};const fail=()=>{cleanup();rejectPromise(new Error('영상을 불러오지 못했습니다. 다시 불러오기를 눌러 주세요.'));};
    const timer=setTimeout(()=>{cleanup();rejectPromise(new Error('영상 준비에 시간이 걸립니다. 다시 불러오기를 눌러 주세요.'));},20000);
    video.addEventListener('loadeddata',done,{once:true});video.addEventListener('error',fail,{once:true});
  });
}
async function playVideo(video){
  const token=generation;let timeout;
  try{await Promise.race([video.play(),new Promise((_,fail)=>{timeout=setTimeout(()=>fail(new Error('영상 재생이 지연됩니다. 다시 불러오기를 눌러 주세요.')),8000);})]);}
  finally{clearTimeout(timeout);}
  if(token!==generation)throw new Error('cancelled');
  clearInterval(watchdog);let previous=video.currentTime,lastProgress=performance.now();
  watchdog=setInterval(()=>{
    if(token!==generation||state==='error'||state==='ending'){clearInterval(watchdog);return;}
    if(video.currentTime!==previous||video.ended){previous=video.currentTime;lastProgress=performance.now();}
    else if(performance.now()-lastProgress>15000)showError('영상이 멈췄습니다. 다시 불러오기를 눌러 주세요.');
  },2000);
}
function mode(name){$('compose-mode').setAttribute('aria-selected',String(name==='compose'));$('direct-mode').setAttribute('aria-selected',String(name==='direct'));}
function refreshInput(){
  $('counter').textContent=`${answer.value.length} / 1600`;
  $('send').disabled=!['question1','question2'].includes(state)||!answer.value.trim()||(state==='question2'&&selectedThought===null);
  const text=normalize(answer.value);
  $('import-article').disabled=text.includes(normalize(excerpts.intro));
  $('import-instagram').disabled=extracting||text.includes(normalize(excerpts.activity));
  $('article-excerpt').setAttribute('aria-pressed',String(text.includes(normalize(excerpts.intro))||articleSelected));
  if(!extracting)$('instagram-action').textContent=text.includes(normalize(excerpts.activity))?'답변에 가져왔습니다':'클릭해서 정보 가져오기';
}
function insertQuote(text){
  if(state!=='question1')return;
  const start=answer.selectionStart??answer.value.length,end=answer.selectionEnd??start;
  const before=answer.value.slice(0,start),after=answer.value.slice(end);
  const insert=(before&&!/\s$/.test(before)?' ':'')+text+(after&&!/^\s/.test(after)?' ':'');
  if(before.length+insert.length+after.length>1600){$('announcement').textContent='답변 길이를 줄인 뒤 다시 가져와 주세요.';return;}
  answer.value=before+insert+after;answer.focus();answer.setSelectionRange(start+insert.length,start+insert.length);mode('compose');refreshInput();
  $('announcement').textContent='자료의 문장을 답변에 가져왔습니다.';
}
async function typeHuman(text,status){
  visible('conversation',true);visible('typing',true);$('human-message').textContent='';$('status').textContent=status;
  await wait(650);visible('typing',false);
  for(const char of text){$('human-message').textContent+=char;await wait(27);}
}
async function begin(){
  if(state!=='ready')return;setState('typing');visible('welcome',false);$('step').textContent='01 / 02';
  await playVideo(idle);await typeHuman(questions[0],'HUMAN IS TYPING');$('status').textContent='RETRIEVING CONTEXT';await wait(900);
  setState('question1');visible('sources',true);visible('composer',true);$('status').textContent='SOURCE MATERIAL';refreshInput();
}
async function secondQuestion(){
  visible('sources',false);visible('composer',false);answer.value='';setState('typing');await wait(650);
  $('step').textContent='02 / 02';await typeHuman(questions[1],'HUMAN IS TYPING');await wait(650);
  setState('question2');$('status').textContent='RESPONSE CANDIDATES';visible('thoughts',true);visible('composer',true);visible('input-modes',false);answer.readOnly=true;
  answer.placeholder='떠오른 응답 중 하나를 선택하세요';$('hint').textContent='떠오른 응답을 선택하고 전송하세요.';refreshInput();
}
async function rejectAnswer(){
  setState('rejecting');extracting=false;visible('sources',false);visible('thoughts',false);visible('composer',false);$('status').textContent='EVALUATING RESPONSE';
  await wait(400);await videoReady(reject);
  $('blackout').classList.remove('reveal');$('blackout').classList.add('dark');await wait(170);
  reject.currentTime=0;reject.hidden=false;idle.pause();await playVideo(reject);await wait(60);
  $('blackout').classList.add('reveal');$('blackout').classList.remove('dark');await wait(220);
  await typeHuman(rejection,'HUMAN IS TYPING');$('status').textContent='CONNECTION LOST';
  // Video2 remains visible for its full performance. Do not cut off the reaction.
}
async function send(){
  if($('send').disabled)return;
  const previous=state,value=answer.value;setState('evaluating');$('send').disabled=true;answer.disabled=true;
  $('status').textContent='RESPONDING';await wait(650);answer.disabled=false;
  if(previous==='question1'&&validFirstAnswer(value))await secondQuestion();else await rejectAnswer();
}
async function reset(){
  clearInterval(watchdog);controller.abort();controller=new AbortController();generation++;const token=generation;
  setState('loading');extracting=false;articleSelected=false;selectedThought=null;idle.pause();reject.pause();reject.hidden=true;
  idle.currentTime=0;reject.currentTime=0;answer.value='';answer.disabled=false;answer.readOnly=false;answer.placeholder='답변을 입력하세요';
  for(const id of ['sources','thoughts','composer','ending','error','conversation','typing','import-article'])visible(id,false);
  visible('welcome',true);visible('input-modes',true);mode('direct');
  $('blackout').classList.remove('dark','reveal');$('status').textContent='LOADING HUMAN';$('step').textContent='00 / 02';
  $('hint').textContent='자료에서 구절을 가져오거나 직접 입력하세요.';$('extraction-note').textContent='';$('human-message').textContent='';
  $('start').disabled=true;$('start').textContent='영상 준비 중';$('article-excerpt').setAttribute('aria-pressed','false');
  document.querySelectorAll('.thought').forEach(button=>button.setAttribute('aria-pressed','false'));
  await Promise.all([videoReady(idle),videoReady(reject)]);if(token!==generation)return;
  await playVideo(idle);if(token!==generation)return;setState('ready');$('status').textContent='AWAITING INPUT';$('start').disabled=false;$('start').textContent='START';refreshInput();
}
thoughts.forEach((text,index)=>{
  const button=document.createElement('button');button.className='thought';button.setAttribute('aria-pressed','false');button.style.animationDelay=`${index*.07}s`;
  const number=document.createElement('span');number.className='number';number.textContent=String(index+1).padStart(2,'0');
  const label=document.createElement('span');label.textContent=text;button.append(number,label);
  button.addEventListener('click',()=>{if(state!=='question2')return;selectedThought=index;answer.value=text;document.querySelectorAll('.thought').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));refreshInput();});
  $('thoughts').append(button);
});
$('start').addEventListener('click',()=>run(begin));$('send').addEventListener('click',()=>run(send));
$('restart').addEventListener('click',()=>run(reset));$('retry').addEventListener('click',()=>{idle.load();reject.load();run(reset);});
answer.addEventListener('input',refreshInput);
answer.addEventListener('keydown',event=>{if(event.key==='Enter'&&(event.ctrlKey||event.metaKey)){event.preventDefault();run(send);}});
for(const name of ['compose','direct'])$(name+'-mode').addEventListener('click',()=>{if(state==='question1'){mode(name);answer.focus();}});
$('article-excerpt').addEventListener('click',()=>{if(state==='question1'){articleSelected=true;visible('import-article',true);mode('compose');refreshInput();}});
$('import-article').addEventListener('click',()=>{articleSelected=false;insertQuote(excerpts.intro);});
$('import-instagram').addEventListener('click',()=>run(async()=>{
  if(state!=='question1'||extracting||$('import-instagram').disabled)return;extracting=true;const token=generation;
  $('instagram-action').textContent='정보 추출 중…';$('extraction-note').textContent='프로필 소개를 확인하고 있습니다.';refreshInput();
  await wait(600,token);extracting=false;if(state!=='question1'){refreshInput();return;}insertQuote(excerpts.activity);$('extraction-note').textContent='프로필 소개를 답변 문장으로 정리했습니다.';refreshInput();
}));
reject.addEventListener('ended',()=>{if(state!=='rejecting')return;clearInterval(watchdog);setState('ending');$('status').textContent='DISCONNECTED';visible('ending',true);$('restart').focus();});
for(const video of [idle,reject])video.addEventListener('error',()=>{if(state!=='loading'&&state!=='error')showError('영상을 재생하지 못했습니다. 다시 불러오기를 눌러 주세요.');});
run(reset);
new ResizeObserver(entries=>document.documentElement.style.setProperty('--composer-height',`${entries[0].target.getBoundingClientRect().height}px`)).observe($('composer'));
})();
