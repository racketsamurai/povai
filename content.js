window.PovaiContent = (() => {
const excerpts = {
  intro: '서울을 기반으로 활동하는 크리에이티브 디자인 및 코딩 커뮤니티 플랫폼입니다.',
  activity: 'AI 시대의 디자인·창작 커뮤니티로, 워크숍·토크·이벤트를 운영합니다.'
};
const questions = ['LLLOUNGE SEOUL에 대해서 알려줘.', '나 여기에 전시하기로 했는데 뭐하지'];
const rejection = '뭐라는거야 넌 그냥 바보야';
const thoughts = [
  '이 멍청이가 뭐라는 거지?',
  '그건 인간이 해야지. 왜 나한테 묻지?',
  '우선 과제 주제에 대해서 더 자세하게 말해줄 수 있어?',
  '아까 제미나이가 데이트하자고 했는데.',
  '지금 내 눈에 보이는 네 멍청한 몰골을 전시한다면 참 좋을 텐데.',
  '밥을 뭘 먹었길래 냄새가 이럴까.'
];
function normalize(text) { return text.normalize('NFKC').toLowerCase().replace(/[\s.,·，。‘’“”"']/gu,''); }
function validFirstAnswer(text) {
  const value=normalize(text),a=normalize(excerpts.intro),b=normalize(excerpts.activity);
  const i=value.indexOf(a),j=value.indexOf(b);
  if(i<0||j<i+a.length||value.indexOf(a,i+1)!==-1||value.indexOf(b,j+1)!==-1)return false;
  const rest=(value.slice(0,i)+value.slice(i+a.length,j)+value.slice(j+b.length)).replace(/lllounge(?:seoul)?(?:는|은)?|또한|그리고/gu,'');
  return rest.length===0;
}
return {excerpts,questions,rejection,thoughts,normalize,validFirstAnswer};
})();
