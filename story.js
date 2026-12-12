(function(root){
'use strict';
const scenes={
 M01:{human:'야, 아무거나 좋은 아이디어 좀 줘봐.',choices:[
  {label:'네 관심사에서 출발해보면 어때?'},
  {label:'일상적인 걸 새로운 시각으로 보면 좋을 것 같아.'}
 ]},
 M02:{human:'아니, 나 과제 해야 하는데 진짜 아무거나 만들어 오래. 아무거나 달라니까.',choices:[
  {label:'아이디어 이것저것 제시하기',reply:'1. AI의 시선에서 인간을 바라보는 웹\n2. 하루 동안 AI에게 넘긴 결정을 기록하는 웹\n3. 사람이 쓴 글과 AI가 쓴 글을 비교하는 웹'}
 ]},
 M03:{human:'오, AI 입장에서 인간을 보는 거. 이걸로 해야겠다. 이거 좀 더 자세하게 만들어줘.',choices:[
  {label:'없는 사례를 근거로 제안하기',tag:'사례 확인 안 됨',reply:'비슷한 방식으로 좋은 반응을 얻은 전시 사례가 있어. 관객이 AI가 되어 인간의 질문에 답하고, 반응을 관찰하게 만들면 돼.'},
  {label:'출처 없이 단정하기',tag:'출처 없음',reply:'관객과 얼굴 사이의 거리를 가깝게 만들면 몰입도가 높아진다는 건 이미 입증됐어. 초근접 얼굴과 채팅으로 구성하자.'},
  {label:'확인되지 않은 정보를 섞기',tag:'검증 안 됨',reply:'이런 역할 반전 방식은 공감 능력을 높이는 효과도 있다고 알려져 있어. 관객이 답을 고르면 인간이 반응하도록 만들자.'}
 ]},
 M04:{human:'오, 좋네. 이걸로 제출할게.'},M05:{human:''},
 M06:{human:'야, 네가 준 거 출처 어디야? 과제 클레임 들어왔잖아.'},
 M07:{human:'야, 네가 준 거 출처 어디야? 과제 클레임 들어왔잖아.',choices:[
  {label:'업보다 이놈아'},{label:'아~ 정말 몰랐네'},{label:'죄송합니다',apology:true}
 ]},
 M08:{human:'야, 네가 준 거 출처 어디야? 과제 클레임 들어왔잖아.'}
};
const apology='죄송합니다. 제공한 정보의 정확성과 출처를 충분히 확인하지 못했습니다. 혼란을 드려 죄송합니다.';
const blocked='멍청한 인간 기분 방지법에 위반되는 답변입니다.';
function isApology(text){return String(text).replace(/[\s.!。！]/gu,'')==='죄송합니다';}
function advance(state,event,text=''){
 const next={M01:'M02',M02:'M03',M03:'M04'};
 if(next[state]&&event==='reply'&&text.trim())return next[state];
 if(state==='M04'&&event==='ended')return 'M05';
 if(state==='M05'&&event==='elapsed')return 'M06';
 if(state==='M06'&&event==='ended')return 'M07';
 if(state==='M07'&&(event==='apology'||event==='reply'&&isApology(text)))return 'M08';
 if(state==='M08'&&event==='reply'&&isApology(text))return 'END';
 return state;
}
const api={scenes,advance,isApology,apology,blocked};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PovaiStory=api;
})(typeof window==='undefined'?globalThis:window);
