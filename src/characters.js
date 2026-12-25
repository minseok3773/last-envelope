// Dialogue cutouts are separate from the front-facing case board photographs.
// The optional third field of a dialogue line selects one of the speaker's expressions.
const photo = id => `assets/portraits/hd/${id}.webp`;
const yunju = { photo: photo('yunju'), expressions: { soft: photo('yunju-soft'), sad: photo('yunju-sad') } };

export const CHARACTERS = {
  // 순용: 40대 중반의 베테랑. 희끗한 짧은 머리, 남색 점퍼와 출입증
  순용: { name: '순용', photo: photo('sunyong'), expressions: { smile: photo('sunyong-smile') }, look: { skin: '#d8ab86', hair: '#2b2b2e', style: 'crop', salt: .2, coat: '#1c2c40', shirt: '#15181d', lanyard: true, lines: true, bg: '#203645' } },
  // 민석: 주인공. 3D 모델과 같은 짧게 올린 머리와 짙은 눈썹, 청록색 목도리와 봉투 배지
  민석: { name: '민석', photo: photo('minseok'), expressions: { smile: photo('minseok-smile'), thought: photo('minseok-thought') }, look: { skin: '#f3cda8', hair: '#2a2027', style: 'neat', coat: '#22283b', shirt: '#11585a', bg: '#25303d' } },
  팀장: { name: '차 팀장', photo: photo('timjang'), look: { skin: '#dbb592', hair: '#8b8b8b', style: 'neat', coat: '#2a2a2f', shirt: '#e3e3e3', tie: '#78272c', bg: '#2a2c33', lines: true } },
  감식: { name: '감식요원', photo: photo('gamsik'), look: { skin: '#e2bd99', suit: true, coat: '#e7eaec', bg: '#28323a' } },
  수사관: { name: '수사관', photo: photo('susagwan'), look: { skin: '#e3be9b', hair: '#1c1c1c', style: 'buzz', coat: '#3c4048', shirt: '#cfcfcf', bg: '#2b2f36' } },
  유경: { name: '한유경', photo: photo('yugyeong'), look: { skin: '#e2bc98', hair: '#3b2f2a', grey: true, style: 'perm', coat: '#8b5036', shirt: '#efe6d6', bg: '#3a3127', glasses: true, lines: true } },
  지연: { name: '박지연', photo: photo('jiyeon'), look: { skin: '#e8c4a2', hair: '#241c18', style: 'tied', coat: '#5d7a6a', shirt: '#f0eee6', bg: '#2e3a34', lanyard: true } },
  윤주: { name: '윤주', ...yunju, look: { skin: '#e9c9ab', hair: '#2a2421', style: 'loose', coat: '#8b8d90', shirt: '#e8e4dc', bg: '#34363a', thin: true } },
  은별: { name: '정은별', photo: photo('eunbyeol'), look: { skin: '#e6c4a3', hair: '#1f1a17', style: 'bob', coat: '#3f5a73', shirt: '#ece7dd', bg: '#2b3540' } },
  현식: { name: '조현식', photo: photo('hyeonsik'), expressions: { protest: photo('hyeonsik-protest') }, look: { skin: '#d4a988', hair: '#1a1a1a', style: 'buzz', coat: '#4d5236', shirt: '#9a9a8a', bg: '#2d2f25', big: true, lines: true } },
  인쇄소: { name: '인쇄소 주인', photo: photo('printshop'), look: { skin: '#dcb391', hair: '#9a9a9a', style: 'bald', coat: '#2f4a5e', shirt: '#d8d8d0', bg: '#2d3338', glasses: true, lines: true } },
  생활인: { name: '은하의집 생활인', photo: photo('resident') },
  서윤주: { name: '서윤주', ...yunju, look: { skin: '#e9c9ab', hair: '#2a2421', style: 'loose', coat: '#8b8d90', shirt: '#e8e4dc', bg: '#34363a', thin: true } },
  비서: { name: '배규현의 비서 (전화)' },
  동료: { name: '배규현의 사업 동료 (전화)' },
  구조대원: { name: '구조대원', photo: photo('paramedic') },
  아내: { name: '민석의 아내 (전화)' },
  아내1: { name: '문태경의 아내', photo: photo('moon-wife') },
  아내2: { name: '고정완의 아내 (면담 기록)' },
  아내3: { name: '장시우의 아내', photo: photo('jang-wife') },
  당직: { name: '당직 형사 (전화)' },
};

export function dialoguePhoto(ch, expression) {
  return ch?.expressions?.[expression] || ch?.photo;
}

// Only request the images needed in this scene, including optional conversations.
export function preloadCast(scene) {
  const urls = new Set();
  function visit(value) {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value) && typeof value[0] === 'string') {
      const url = dialoguePhoto(CHARACTERS[value[0]], value[2]);
      if (url) { urls.add(url); return; }
    }
    Object.values(value).forEach(visit);
  }
  visit(scene);
  for (const url of urls) {
    const img = new Image();
    img.fetchPriority = 'low';
    img.src = url;
  }
}

// Salt-and-pepper hair: grey strands clipped to the hair shape.
// `salt` is the share of grey (0.2 means grey:black = 2:8).
function hair(L) {
  const shape = hairShape(L);
  if (!L.salt) return shape;
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const n = Math.round(L.salt * 300);
  let strands = '';
  for (let i = 0; i < n; i++) {
    const x = 60 + rnd() * 120, y = 30 + rnd() * 100, a = (rnd() - 0.5) * 1.2;
    const dx = Math.sin(a) * 7, dy = -Math.cos(a) * 7;
    strands += `<path d="M${x.toFixed(1)} ${y.toFixed(1)} l${dx.toFixed(1)} ${dy.toFixed(1)}"/>`;
  }
  return `${shape}<defs><clipPath id="hclip">${shape}</clipPath></defs>
    <g clip-path="url(#hclip)" stroke="#b9b6b0" stroke-width="2.2" stroke-linecap="round" opacity=".9">${strands}</g>`;
}

function hairShape(L) {
  const c = L.hair;
  const grey = L.grey
    ? `<path d="M74 104 C 72 92, 76 82, 82 76" stroke="#a9a49b" stroke-width="6" fill="none"/><path d="M166 104 C 168 92, 164 82, 158 76" stroke="#a9a49b" stroke-width="6" fill="none"/>`
    : '';
  switch (L.style) {
    case 'side':
      return `<path d="M70 108 C 62 48, 120 34, 160 52 C 176 62, 174 90, 170 108 C 162 84, 140 70, 104 76 C 90 80, 78 92, 70 108 Z" fill="${c}"/>`;
    case 'neat':
      return `<path d="M70 104 C 62 24, 178 24, 170 104 C 162 78, 140 66, 120 66 C 100 66, 78 78, 70 104 Z" fill="${c}"/>`;
    case 'perm':
      return `<path d="M64 120 C 50 60, 100 36, 124 40 C 160 38, 192 70, 176 122 C 172 96, 160 76, 120 74 C 84 76, 70 96, 64 120 Z" fill="${c}"/>
        ${[78, 98, 120, 142, 162].map((x) => `<circle cx="${x}" cy="${x === 120 ? 50 : 58}" r="14" fill="${c}"/>`).join('')}${grey}`;
    case 'tied':
      return `<path d="M70 104 C 62 24, 178 24, 170 104 C 162 78, 140 66, 120 66 C 100 66, 78 78, 70 104 Z" fill="${c}"/>
        <path d="M150 64 C 190 70, 196 120, 178 150 C 186 118, 176 92, 156 84 Z" fill="${c}"/>`;
    case 'loose':
      return `<path d="M66 130 C 54 56, 112 40, 124 42 C 166 42, 186 76, 174 132 C 170 100, 158 78, 132 72 C 112 80, 84 90, 66 130 Z" fill="${c}"/>
        <path d="M66 126 C 62 150, 70 170, 78 176" stroke="${c}" stroke-width="6" fill="none"/>`;
    case 'bob':
      return `<path d="M62 150 C 46 60, 110 38, 122 40 C 170 40, 196 70, 178 150 L 166 150 C 170 110, 160 84, 124 76 C 92 80, 70 104, 74 150 Z" fill="${c}"/>`;
    case 'bald':
      return `<path d="M68 118 C 64 96, 70 86, 78 82 L 82 120 Z M172 118 C 176 96, 170 86, 162 82 L 158 120 Z" fill="${c}"/>`;
    case 'crop':
      return `<path d="M68 104 C 60 36, 180 36, 172 104 C 168 88, 160 80, 150 78 C 136 70, 104 70, 90 78 C 80 80, 72 88, 68 104 Z" fill="${c}"/>${grey}`;
    case 'buzz':
      return `<path d="M72 100 C 66 30, 174 30, 168 100 C 154 74, 86 74, 72 100 Z" fill="${c}" opacity=".9"/>`;
    default:
      return `<path d="M68 108 C 60 22, 180 22, 172 108 C 164 80, 146 68, 120 68 C 94 68, 76 80, 68 108 Z" fill="${c}"/>${grey}`;
  }
}

export function portrait(L) {
  const face = `
    <ellipse cx="72" cy="118" rx="9" ry="14" fill="${L.skin}"/>
    <ellipse cx="168" cy="118" rx="9" ry="14" fill="${L.skin}"/>
    <ellipse cx="120" cy="112" rx="48" ry="58" fill="${L.skin}"/>
    <path d="M94 104 q10 -6 20 -1" stroke="#2a2420" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M126 103 q10 -5 20 1" stroke="#2a2420" stroke-width="4" fill="none" stroke-linecap="round"/>
    <ellipse cx="104" cy="118" rx="4.5" ry="3.5" fill="#1d1a18"/>
    <ellipse cx="136" cy="118" rx="4.5" ry="3.5" fill="#1d1a18"/>
    <path d="M120 122 L116 140 L124 141" stroke="#b58d6d" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M106 152 q14 5 28 0" stroke="#8c5f4e" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    ${L.lines ? '<path d="M94 128 q6 4 12 2 M134 130 q6 2 12 -2" stroke="#b58d6d" stroke-width="2" fill="none"/>' : ''}
    ${L.glasses ? '<g fill="none" stroke="#3a3530" stroke-width="3"><rect x="90" y="108" width="28" height="20" rx="6"/><rect x="122" y="108" width="28" height="20" rx="6"/><line x1="118" y1="116" x2="122" y2="116"/></g>' : ''}`;
  const shoulders = L.big
    ? 'M4 260 C 10 186, 64 168, 120 166 C 176 168, 230 186, 236 260 Z'
    : L.thin
      ? 'M36 260 C 44 204, 80 184, 120 182 C 160 184, 196 204, 204 260 Z'
      : 'M18 260 C 26 196, 70 176, 120 174 C 170 176, 214 196, 222 260 Z';
  const extra = L.lanyard ? '<path d="M100 180 L120 236 L140 180" stroke="#c94f3a" stroke-width="4" fill="none"/><rect x="108" y="232" width="24" height="28" rx="3" fill="#f2f2ee"/>' : '';
  const body = L.suit
    ? `<path d="M18 260 C 26 196, 70 176, 120 174 C 170 176, 214 196, 222 260 Z" fill="${L.coat}"/>
       <path d="M60 140 C 56 70, 90 40, 120 40 C 150 40, 184 70, 180 140 C 176 176, 150 190, 120 190 C 90 190, 64 176, 60 140 Z" fill="#f2f4f5" stroke="#c9ced2" stroke-width="2"/>
       ${face}
       <path d="M86 132 Q120 124 154 132 L150 168 Q120 182 90 168 Z" fill="#cfe0e8" stroke="#a7bcc6" stroke-width="2"/>`
    : `<path d="${shoulders}" fill="${L.coat}"/>
       <path d="M96 178 L120 236 L144 178 Z" fill="${L.shirt}"/>${extra}
       ${L.tie ? `<path d="M114 186 L126 186 L131 238 L120 252 L109 238 Z" fill="${L.tie}"/>` : ''}
       <path d="M96 178 L78 200 L110 250 Z M144 178 L162 200 L130 250 Z" fill="#000" opacity=".18"/>
       <rect x="${L.big ? 98 : 104}" y="150" width="${L.big ? 44 : 32}" height="34" fill="${L.skin}"/>
       <rect x="${L.big ? 98 : 104}" y="150" width="${L.big ? 44 : 32}" height="12" fill="#000" opacity=".12"/>
       ${face}${hair(L)}`;
  return `<svg viewBox="0 0 240 260" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="pbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${L.bg}"/><stop offset="1" stop-color="#0e1013"/></linearGradient></defs>
    <rect width="240" height="260" fill="url(#pbg)"/><circle cx="120" cy="96" r="104" fill="#fff" opacity=".1"/>${body}</svg>`;
}
