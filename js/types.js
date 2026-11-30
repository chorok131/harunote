// 블록 종류·색·프리셋 정의 (데이터만, 화면 그리기는 blocks.js)

export const MAX_H = 16; // 블록 최대 세로 칸

export const TYPES = {
  text:  { name: '글',        icon: 'text',  desc: '배운 것, 생각, 일기 — 자유롭게', title: '메모',         w: 4, h: 4, hint: true,
           empty: d => !d?.text?.trim() },
  check: { name: '체크리스트', icon: 'list',  desc: '오늘 할 일, 지킨 습관',          title: '체크리스트',   w: 2, h: 3, hint: false,
           // 전날에서 이어온 항목(carried)은 체크하거나 고치기 전까지 '채움'으로 치지 않는다
           empty: d => !d?.items?.some(i => i.text?.trim() && (i.done || !i.carried)) },
  photo: { name: '사진',      icon: 'image', desc: '오늘의 한 컷 (최대 4장)',        title: '오늘의 한 컷', w: 2, h: 2, hint: false,
           empty: d => !(d?.images?.length || d?.caption?.trim()) },
  link:  { name: '스크랩',    icon: 'link',  desc: '링크 하나와 소감',               title: '오늘의 스크랩', w: 4, h: 3, hint: true,
           empty: d => !(d?.url?.trim() || d?.note?.trim() || d?.title?.trim()) },
  mood:  { name: '기분',      icon: 'smile', desc: '오늘의 컨디션 한눈에',           title: '오늘의 기분',   w: 2, h: 2, hint: false,
           empty: d => d?.value == null && !d?.note?.trim() },
};

export const isEmpty = (b, d) => (TYPES[b.type] || TYPES.text).empty(d);

export const COLORS = ['none', 'yellow', 'green', 'blue', 'pink', 'purple', 'orange'];
export const COLOR_NAMES = { none: '기본', yellow: '노랑', green: '초록', blue: '파랑', pink: '분홍', purple: '보라', orange: '주황' };

export const MOODS = [
  { v: 1, e: '😣', t: '힘듦' },
  { v: 2, e: '😕', t: '별로' },
  { v: 3, e: '😐', t: '보통' },
  { v: 4, e: '🙂', t: '좋음' },
  { v: 5, e: '😆', t: '최고' },
];

// 처음 시작할 때 고르는 장 구성
export const PRESETS = [
  {
    key: 'study', name: '하루 한 장 공부', desc: '한 장에 밀도 있게. 오늘 마지막으로 보고 덮어요.',
    blocks: [
      { type: 'text', title: '오늘의 한 장', w: 4, h: 9, hint: '오늘 공부한 핵심을 이 한 장에만 담아보세요.' },
    ],
  },
  {
    key: 'growth', name: '성장 일지', desc: '배운 것 · 실수한 것 · 미래의 나에게',
    blocks: [
      { type: 'text', title: '오늘 배운 것', w: 2, h: 4, color: 'green', hint: '새로 알게 된 것' },
      { type: 'text', title: '오늘 실수한 것', w: 2, h: 4, color: 'pink', hint: '다음엔 이렇게' },
      { type: 'text', title: '미래를 위한 노트', w: 4, h: 4, color: 'blue', hint: '내일의 나에게 남기는 말', prev: true },
      { type: 'mood', title: '오늘의 컨디션', w: 4, h: 1, color: 'yellow' },
    ],
  },
  {
    key: 'diary', name: '하루 일기', desc: '사진 한 장, 일기, 오늘의 스크랩',
    blocks: [
      { type: 'photo', title: '오늘의 한 컷', w: 4, h: 3 },
      { type: 'mood', title: '기분', w: 4, h: 1, color: 'yellow' },
      { type: 'text', title: '일기', w: 4, h: 4, hint: '오늘 하루는 어땠나요?' },
      { type: 'link', title: '오늘의 스크랩', w: 4, h: 3, color: 'purple', hint: '왜 담았는지 한 줄 소감' },
    ],
  },
  { key: 'blank', name: '빈 장', desc: '처음부터 내 마음대로 꾸미기', blocks: [] },
];

// '블록 추가'에서 바로 넣을 수 있는 추천 블록
export const SUGGEST = [
  { type: 'text', title: '오늘 배운 것', w: 2, h: 4, color: 'green' },
  { type: 'text', title: '오늘 실수한 것', w: 2, h: 4, color: 'pink' },
  { type: 'text', title: '미래를 위한 노트', w: 4, h: 4, color: 'blue', prev: true },
  { type: 'text', title: '어제보다 나아진 점', w: 4, h: 3, color: 'green' },
  { type: 'text', title: '감사한 일 세 가지', w: 4, h: 3, color: 'yellow' },
  { type: 'check', title: '매일 습관', w: 2, h: 4, carry: true },
  { type: 'check', title: '오늘 할 일', w: 2, h: 4 },
  { type: 'photo', title: '오늘의 한 컷', w: 2, h: 2 },
  { type: 'link', title: '오늘의 스크랩', w: 4, h: 3, color: 'purple', hint: '왜 담았는지 한 줄 소감' },
  { type: 'mood', title: '오늘의 컨디션', w: 4, h: 1, color: 'yellow' },
];
