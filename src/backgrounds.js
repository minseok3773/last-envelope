// Every background is an SVG drawn in a 1600x900 frame. Hotspot rects in story.js use the same coordinates.

const svg = (inner, defs = '') => `<svg viewBox="0 0 1600 900" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
<defs>${defs}
<radialGradient id="vig" cx=".5" cy=".5" r=".78"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".72"/></radialGradient>
</defs>${inner}<rect width="1600" height="900" fill="url(#vig)" pointer-events="none"/></svg>`;

const vgrad = (id, a, b) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const glow = (id, color, op) => `<radialGradient id="${id}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;

function tubes(xs, y, color = '#e9f3f6') {
  return xs.map((x) => `<ellipse cx="${x + 120}" cy="${y + 30}" rx="330" ry="210" fill="url(#tubeglow)"/>
    <rect x="${x}" y="${y}" width="240" height="14" rx="4" fill="${color}"/>`).join('');
}

function floorLines(y0, color, vx = 800, vy = 470) {
  let s = '';
  for (let i = -8; i <= 8; i++) {
    const xb = 800 + i * 230;
    const t = (y0 - vy) / (900 - vy);
    s += `<line x1="${vx + (xb - vx) * t}" y1="${y0}" x2="${xb}" y2="900" stroke="${color}" stroke-width="2"/>`;
  }
  for (const y of [y0 + 30, y0 + 80, y0 + 150, y0 + 240]) s += `<line x1="0" y1="${y}" x2="1600" y2="${y}" stroke="${color}" stroke-width="2"/>`;
  return s;
}

// Photo files for the case board. Anyone missing here gets a grey silhouette.
const BOARD_PHOTOS = {
  문태경: 'assets/board/v_moon.jpg',
  고정완: 'assets/board/v_go.jpg',
  장시우: 'assets/board/v_jang.jpg',
  배규현: 'assets/board/v_bae.jpg',
  조현식: 'assets/portraits/hyeonsik.jpg',
};

function photo(x, y, name, age) {
  const pic = BOARD_PHOTOS[name]
    ? `<image href="${BOARD_PHOTOS[name]}" x="8" y="8" width="134" height="140" preserveAspectRatio="xMidYMin slice"/>`
    : `<rect x="8" y="8" width="134" height="140" fill="#8f979d"/>
    <circle cx="75" cy="66" r="30" fill="#5c646a"/>
    <path d="M24 148 C 30 106, 120 106, 126 148 Z" fill="#5c646a"/>`;
  return `<g transform="translate(${x} ${y})">
    <rect width="150" height="186" fill="#e9e9e4"/>
    ${pic}
    <text x="75" y="172" font-size="18" text-anchor="middle" fill="#2b2b2b" font-family="Noto Sans KR, sans-serif">${name} ${age}</text>
    <circle cx="75" cy="-2" r="7" fill="#b63a3a"/>
  </g>`;
}

// What is pinned on the case board: victim photos, red strings, sticky notes,
// and the quote card taped to the monitor. Same coordinates as the board in office.jpg.
function boardItems(o) {
  const people = [['문태경', 45], ['고정완', 48], ['장시우', 39], ['배규현', 51]].slice(0, o.photos || 0);
  if (o.suspect) people.push(['조현식', 46]);
  const n = people.length;
  const step = n >= 4 ? 190 : 230;
  const x0 = n >= 4 ? 330 : 360;
  const photos = people.map(([nm, a], i) => photo(x0 + i * step, 200, nm, a)).join('')
    + (o.suspect && o.mark !== false ? `<text x="${x0 + 3 * step + 120}" y="250" font-size="72" font-weight="700" fill="#b63a3a" font-family="Noto Sans KR, sans-serif">?</text>` : '');
  const lines = o.lines && n >= 2
    ? `<g stroke="#b63a3a" stroke-width="4" fill="none">${Array.from({ length: Math.min(n, o.suspect ? 3 : 4) - 1 }, (_, i) => {
      const a = x0 + i * step + 150; const b = x0 + (i + 1) * step;
      return `<path d="M${a} 300 Q ${(a + b) / 2} 360 ${b} 300"/>`;
    }).join('')}</g>`
    : '';
  const notes = n >= 4 ? '' : `<g fill="#e8d36a"><rect x="1000" y="190" width="90" height="80" transform="rotate(4 1045 230)"/><rect x="980" y="400" width="100" height="80" transform="rotate(-5 1030 440)"/></g>
    <g stroke="#3a3d40" stroke-width="3"><line x1="996" y1="220" x2="1070" y2="222"/><line x1="996" y1="240" x2="1050" y2="242"/><line x1="992" y1="430" x2="1062" y2="424"/></g>`;
  const quote = o.quote ? `<g transform="rotate(-2 1260 520)"><rect x="1170" y="470" width="160" height="60" fill="#f4efe0"/><line x1="1182" y1="490" x2="1316" y2="490" stroke="#8a8478" stroke-width="3"/><line x1="1182" y1="508" x2="1290" y2="508" stroke="#8a8478" stroke-width="3"/></g>` : '';
  const empty = n === 0 ? '<g stroke="#5a6064" stroke-width="3"><line x1="380" y1="240" x2="760" y2="240"/><line x1="380" y1="290" x2="700" y2="290"/></g>' : '';
  return photos + lines + notes + empty + quote;
}

// A rendered picture (assets/bg/*.jpg, 1600x900) used as the whole background.
const picture = (file) => svg(`<image href="assets/bg/${file}" width="1600" height="900" preserveAspectRatio="xMidYMid slice"/>`);

export const BG = {
  black: () => svg('<rect width="1600" height="900" fill="#000"/>'),

  title: () => svg(`
    <rect width="1600" height="900" fill="url(#sky)"/>
    <g fill="#0b1119">
      <rect x="0" y="260" width="220" height="460"/><rect x="200" y="330" width="180" height="390"/>
      <rect x="370" y="210" width="160" height="510"/><rect x="1240" y="240" width="200" height="480"/>
      <rect x="1420" y="300" width="180" height="420"/>
    </g>
    <g fill="#e9c77b" opacity=".55">
      <rect x="40" y="320" width="18" height="24"/><rect x="120" y="400" width="18" height="24"/><rect x="420" y="280" width="18" height="24"/>
      <rect x="470" y="380" width="18" height="24"/><rect x="1290" y="300" width="18" height="24"/><rect x="1470" y="360" width="18" height="24"/>
    </g>
    <rect y="720" width="1600" height="180" fill="url(#road)"/>
    <ellipse cx="1120" cy="790" rx="260" ry="40" fill="#e9c77b" opacity=".12"/>
    <path d="M1110 330 L960 760 L1280 760 Z" fill="url(#cone)"/>
    <rect x="1104" y="300" width="12" height="460" fill="#141a20"/>
    <rect x="1080" y="296" width="60" height="16" rx="6" fill="#20272e"/>
    <circle cx="1110" cy="318" r="10" fill="#ffe2a0"/>
    <g transform="translate(860 600)">
      <path d="M-60 0 Q0 -54 60 0 Z" fill="#111820"/>
      <rect x="-2" y="0" width="4" height="40" fill="#111820"/>
      <rect x="-18" y="10" width="36" height="96" rx="12" fill="#111820"/>
      <rect x="-16" y="100" width="12" height="54" fill="#111820"/><rect x="4" y="100" width="12" height="54" fill="#111820"/>
    </g>
    <rect y="878" width="1600" height="22" fill="#05080b"/>`,
    vgrad('sky', '#0d1a28', '#1d2b38') + vgrad('road', '#1a232c', '#070a0d') +
    `<linearGradient id="cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".35"/><stop offset="1" stop-color="#ffe2a0" stop-opacity="0"/></linearGradient>`),

  // 체육관 지하: Blender 렌더 (blender/gym_basement.blend)
  gym: () => picture('gym.jpg'),

  // 사용자가 만들어 준 배경 사진 (assets/bg/*.jpg). 예전 SVG 그림은 *Svg 이름으로 남겨 둠.
  home: () => picture('home.jpg'),
  printshop: () => picture('printshop.jpg'),
  bookshop: () => picture('bookshop.jpg'),
  eunha: () => picture('eunha.jpg'),
  car: () => picture('car.jpg'),
  training: () => picture('training.jpg'),
  broker: () => picture('broker.jpg'),
  store: () => picture('store.jpg'),
  river: () => picture('river.jpg'),
  restaurant: () => picture('restaurant.jpg'),
  motel: () => picture('motel.jpg'),
  bookstore: () => picture('bookstore.jpg'),
  // 경찰서 면담실과 은하의집 면담실(warm)은 서로 다른 사진.
  interview: (o = {}) => picture(o.warm ? 'interview_warm.jpg' : 'interview.jpg'),
  // 마지막 장면: 비 오는 밤, 경찰서 앞 버스정류장 벤치에 놓인 민석의 가방
  rainStation: () => picture('station_rain.jpg'),

  // 렌더로 바꾸기 전의 SVG 그림. 예비용으로 남겨 둠.
  gymSvg: () => svg(`
    <rect width="1600" height="640" fill="url(#wall)"/>
    <rect y="0" width="1600" height="54" fill="#141a20"/>
    <g stroke="#3a444e" stroke-width="10"><line x1="0" y1="30" x2="1600" y2="30"/></g>
    <g stroke="#27303a" stroke-width="6"><line x1="0" y1="46" x2="1600" y2="46"/></g>
    ${tubes([240, 740, 1240], 70)}
    <rect y="440" width="1600" height="26" fill="#3b4652"/>
    <rect y="466" width="1600" height="174" fill="#20272f"/>
    <rect x="690" y="230" width="150" height="200" fill="#34404c"/>
    <rect x="706" y="250" width="118" height="20" fill="#4d5b68"/><rect x="706" y="284" width="90" height="10" fill="#4d5b68"/><rect x="706" y="304" width="104" height="10" fill="#4d5b68"/>
    <rect x="880" y="260" width="180" height="150" fill="#2f3a45"/>
    <rect y="640" width="1600" height="260" fill="url(#floor)"/>
    <g opacity=".6">${floorLines(640, '#2b3338')}</g>
    <!-- weight rack -->
    <g>
      <rect x="170" y="380" width="18" height="320" fill="#4a5056"/><rect x="440" y="380" width="18" height="320" fill="#4a5056"/>
      <rect x="150" y="452" width="330" height="10" fill="#8a9095"/><rect x="150" y="566" width="330" height="10" fill="#8a9095"/>
      <circle cx="160" cy="457" r="52" fill="#15181b" stroke="#3a3f44" stroke-width="4"/><circle cx="470" cy="457" r="52" fill="#15181b" stroke="#3a3f44" stroke-width="4"/>
      <circle cx="160" cy="571" r="40" fill="#15181b" stroke="#3a3f44" stroke-width="4"/><circle cx="470" cy="571" r="40" fill="#15181b" stroke="#3a3f44" stroke-width="4"/>
      <rect x="150" y="694" width="330" height="14" fill="#2b2f33"/>
    </g>
    <!-- bench -->
    <rect x="560" y="606" width="200" height="26" rx="8" fill="#5a2328"/>
    <rect x="580" y="632" width="12" height="64" fill="#3a3f44"/><rect x="728" y="632" width="12" height="64" fill="#3a3f44"/>
    <!-- back door -->
    <rect x="1170" y="240" width="220" height="470" fill="#151b21"/>
    <rect x="1186" y="256" width="188" height="454" fill="#4a5762" stroke="#2a333b" stroke-width="4"/>
    <rect x="1240" y="300" width="80" height="100" fill="#0d1317" stroke="#6b767e" stroke-width="4"/>
    <rect x="1200" y="482" width="160" height="18" rx="6" fill="#9aa3a8"/>
    <line x1="1376" y1="258" x2="1376" y2="708" stroke="#a9c0cc" stroke-width="3" opacity=".5"/>
    <rect x="1220" y="188" width="120" height="40" rx="4" fill="#1f8f4e"/>
    <text x="1280" y="216" font-size="24" text-anchor="middle" fill="#fff" font-family="Noto Sans KR, sans-serif" font-weight="700">비상구</text>
    <!-- chalk outline -->
    <g fill="none" stroke="#ecebe2" stroke-width="4" opacity=".85" stroke-dasharray="14 6">
      <circle cx="905" cy="760" r="24"/>
      <path d="M930 752 C 980 728, 1040 734, 1090 742 C 1120 746, 1150 760, 1158 776 C 1130 790, 1090 786, 1060 790 C 1020 800, 990 812, 950 798 C 936 792, 930 776, 930 768 Z"/>
    </g>
    <g font-family="Noto Sans KR, sans-serif" font-weight="700" font-size="20" text-anchor="middle">
      <polygon points="860,830 880,790 900,830" fill="#f2c230"/><text x="880" y="826" fill="#111">1</text>
      <polygon points="1170,820 1190,780 1210,820" fill="#f2c230"/><text x="1190" y="816" fill="#111">2</text>
    </g>
    <!-- forensic officer -->
    <g>
      <rect x="548" y="560" width="30" height="140" rx="8" fill="#cfd4d7"/><rect x="584" y="560" width="30" height="140" rx="8" fill="#c6cbce"/>
      <rect x="536" y="400" width="92" height="180" rx="30" fill="#e3e7e9"/>
      <circle cx="582" cy="370" r="36" fill="#eef1f2"/>
      <ellipse cx="582" cy="378" rx="22" ry="24" fill="#d1ab8a"/>
      <rect x="564" y="384" width="36" height="16" rx="6" fill="#cfe0e8"/>
      <rect x="612" y="460" width="34" height="26" rx="4" fill="#1d2226"/>
    </g>`,
    vgrad('wall', '#2c3742', '#1a2129') + vgrad('floor', '#20262a', '#0b0e10') + glow('tubeglow', '#cfe3ea', 0.22)),

  storeSvg: () => svg(`
    <rect width="1600" height="900" fill="url(#in)"/>
    ${tubes([300, 800, 1250], 40, '#f6f8f2')}
    <!-- window to the rainy street -->
    <rect x="20" y="110" width="500" height="540" fill="url(#night)"/>
    <ellipse cx="300" cy="300" rx="110" ry="110" fill="url(#lamp)"/>
    <g stroke="#8aa1b4" stroke-width="2" opacity=".35">
      <line x1="60" y1="140" x2="50" y2="220"/><line x1="160" y1="300" x2="150" y2="380"/><line x1="380" y1="180" x2="370" y2="260"/>
      <line x1="460" y1="420" x2="450" y2="500"/><line x1="250" y1="480" x2="240" y2="560"/><line x1="110" y1="520" x2="100" y2="600"/>
    </g>
    <rect x="20" y="110" width="500" height="540" fill="none" stroke="#b9bdb6" stroke-width="14"/>
    <line x1="270" y1="110" x2="270" y2="650" stroke="#b9bdb6" stroke-width="10"/>
    <rect y="650" width="1600" height="250" fill="url(#tile)"/>
    <g opacity=".35">${floorLines(650, '#9aa09a')}</g>
    <!-- shelves -->
    ${[0, 1, 2, 3].map((r) => `<rect x="920" y="${190 + r * 120}" width="660" height="12" fill="#8b8f8a"/>
      ${Array.from({ length: 11 }, (_, i) => `<rect x="${930 + i * 58}" y="${130 + r * 120}" width="44" height="60" rx="4" fill="${['#c8523f', '#e1b742', '#4c8f6b', '#3e6fa8', '#d9d9d0', '#a8478a'][(i + r) % 6]}" opacity=".85"/>`).join('')}`).join('')}
    <!-- counter -->
    <rect x="420" y="560" width="500" height="210" fill="#5b5f63"/>
    <rect x="410" y="548" width="520" height="22" rx="4" fill="#8e9398"/>
    <rect x="490" y="420" width="110" height="130" rx="10" fill="#2a2e31"/>
    <rect x="510" y="440" width="70" height="40" rx="4" fill="#6fb6d9" opacity=".7"/>
    <g>
      <rect x="650" y="500" width="40" height="50" rx="6" fill="#f2ead8"/><rect x="646" y="494" width="48" height="10" rx="3" fill="#5a3a26"/>
      <rect x="710" y="500" width="40" height="50" rx="6" fill="#f2ead8"/><rect x="706" y="494" width="48" height="10" rx="3" fill="#5a3a26"/>
    </g>
    <rect x="800" y="470" width="90" height="80" rx="6" fill="#1d2124"/><rect x="808" y="478" width="74" height="44" fill="#8fc0a8" opacity=".6"/>`,
    vgrad('in', '#d3d9d4', '#a9b0ab') + vgrad('night', '#0f1a26', '#1d2a36') + vgrad('tile', '#bfc4be', '#8f958f') +
    glow('lamp', '#ffd68a', 0.5) + glow('tubeglow', '#ffffff', 0.18)),

  // 수사실 / 수사본부: Blender 렌더(blender/office.blend) 위에 사건판 내용만 그려 얹는다.
  office: (o = {}) => {
    const shade = o.night ? '<rect x="300" y="140" width="820" height="420" fill="#0b1118" opacity=".35"/>' : '';
    // o.cctv: the monitor shows black-and-white footage of the training-center lot (screen is 1155,435 240x165)
    const cctv = o.cctv ? `<g clip-path="url(#scr)">
        <rect x="1155" y="435" width="240" height="165" fill="#0c0f12"/>
        <image href="assets/bg/training.jpg" x="1130" y="420" width="290" height="163" preserveAspectRatio="xMidYMid slice" filter="url(#cam)"/>
        <g fill="#000" opacity=".18">${Array.from({ length: 41 }, (_, i) => `<rect x="1155" y="${435 + i * 4}" width="240" height="1.5"/>`).join('')}</g>
        <rect x="1155" y="583" width="240" height="17" fill="#000" opacity=".55"/>
        <text x="1161" y="595.5" font-size="10.5" fill="#e8f0e8" font-family="Consolas, monospace">CAM 03  창고 동측  21:47:12</text>
        <text x="1161" y="449" font-size="10" fill="#ff5a4a" font-family="Consolas, monospace">● REC  ×0.25</text>
      </g>
      <rect x="1155" y="435" width="240" height="165" fill="url(#scrglow)"/>` : '';
    return svg(`<image href="assets/bg/${o.night ? (o.kimbap ? 'office_night_kimbap.jpg' : 'office_night.jpg') : 'office.jpg'}" width="1600" height="900" preserveAspectRatio="xMidYMid slice"/>
      <g filter="url(#pin)">${boardItems(o)}</g>${shade}${cctv}`,
    '<filter id="pin" x="-5%" y="-5%" width="110%" height="115%"><feDropShadow dx="2" dy="4" stdDeviation="3" flood-opacity=".45"/></filter>'
    + '<clipPath id="scr"><rect x="1155" y="435" width="240" height="165"/></clipPath>'
    + '<filter id="cam"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="1.25" intercept="-.06"/><feFuncG type="linear" slope="1.3" intercept="-.04"/><feFuncB type="linear" slope="1.2" intercept="-.06"/></feComponentTransfer><feGaussianBlur stdDeviation=".6"/></filter>'
    + '<radialGradient id="scrglow" cx="50%" cy="50%" r="70%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".45"/></radialGradient>');
  },

  // 렌더로 바꾸기 전의 SVG 그림. 예비용으로 남겨 둠.
  officeSvg: (o = {}) => {
    const people = [['문태경', 45], ['고정완', 48], ['장시우', 39], ['배규현', 51]].slice(0, o.photos || 0);
    if (o.suspect) people.push(['조현식', 46]);
    const n = people.length;
    const step = n >= 4 ? 190 : 230;
    const x0 = n >= 4 ? 330 : 360;
    const photos = people.map(([nm, a], i) => photo(x0 + i * step, 200, nm, a)).join('')
      + (o.suspect && o.mark !== false ? `<text x="${x0 + 3 * step + 120}" y="250" font-size="72" font-weight="700" fill="#b63a3a" font-family="Noto Sans KR, sans-serif">?</text>` : '');
    const lines = o.lines && n >= 2
      ? `<g stroke="#b63a3a" stroke-width="4" fill="none">${Array.from({ length: Math.min(n, o.suspect ? 3 : 4) - 1 }, (_, i) => {
        const a = x0 + i * step + 150; const b = x0 + (i + 1) * step;
        return `<path d="M${a} 300 Q ${(a + b) / 2} 360 ${b} 300"/>`;
      }).join('')}</g>`
      : '';
    const notes = n >= 4 ? '' : `<g fill="#e8d36a"><rect x="1000" y="190" width="90" height="80" transform="rotate(4 1045 230)"/><rect x="980" y="400" width="100" height="80" transform="rotate(-5 1030 440)"/></g>
      <g stroke="#3a3d40" stroke-width="3"><line x1="996" y1="220" x2="1070" y2="222"/><line x1="996" y1="240" x2="1050" y2="242"/><line x1="992" y1="430" x2="1062" y2="424"/></g>`;
    const quote = o.quote ? `<g transform="rotate(-2 1260 520)"><rect x="1170" y="470" width="160" height="60" fill="#f4efe0"/><line x1="1182" y1="490" x2="1316" y2="490" stroke="#8a8478" stroke-width="3"/><line x1="1182" y1="508" x2="1290" y2="508" stroke="#8a8478" stroke-width="3"/></g>` : '';
    const wall = o.night ? ['#232c37', '#161c23'] : ['#34404d', '#26303a'];
    return svg(`
      <rect width="1600" height="900" fill="url(#w)"/>
      ${tubes([200, 700, 1200], 30)}
      <!-- window -->
      <rect x="1240" y="110" width="300" height="320" fill="${o.night ? '#0b121b' : '#7f909c'}"/>
      ${Array.from({ length: 14 }, (_, i) => `<rect x="1240" y="${116 + i * 22}" width="300" height="10" fill="#c2c8cc" opacity="${o.night ? 0.25 : 0.55}"/>`).join('')}
      <rect x="1240" y="110" width="300" height="320" fill="none" stroke="#596470" stroke-width="10"/>
      <!-- board -->
      <rect x="300" y="140" width="820" height="420" fill="#e4e5df" stroke="#6d7074" stroke-width="12"/>
      ${photos}${lines}${notes}
      ${n === 0 ? '<g stroke="#9aa0a4" stroke-width="3"><line x1="380" y1="240" x2="760" y2="240"/><line x1="380" y1="290" x2="700" y2="290"/></g>' : ''}
      <!-- filing cabinet -->
      <rect x="40" y="380" width="190" height="330" fill="#4f5962"/>
      ${[0, 1, 2].map((i) => `<rect x="54" y="${396 + i * 104}" width="162" height="90" fill="#5d6871" stroke="#3b444c" stroke-width="3"/><rect x="110" y="${430 + i * 104}" width="50" height="10" rx="4" fill="#9aa3aa"/>`).join('')}
      <!-- desk -->
      <rect y="660" width="1600" height="240" fill="url(#desk)"/>
      <rect y="652" width="1600" height="14" fill="#6b5442"/>
      <rect x="1150" y="430" width="250" height="180" rx="8" fill="#1a1e22"/>
      <rect x="1164" y="444" width="222" height="146" fill="url(#screen)"/>
      <g stroke="#cfe6f5" stroke-width="3" opacity=".6"><line x1="1180" y1="470" x2="1340" y2="470"/><line x1="1180" y1="494" x2="1300" y2="494"/><line x1="1180" y1="518" x2="1360" y2="518"/><line x1="1180" y1="542" x2="1280" y2="542"/></g>
      <rect x="1250" y="610" width="50" height="46" fill="#1a1e22"/>
      <g transform="rotate(-6 700 720)"><rect x="580" y="680" width="200" height="140" fill="#f2f1ea"/><g stroke="#9a9a92" stroke-width="3"><line x1="600" y1="710" x2="760" y2="710"/><line x1="600" y1="734" x2="740" y2="734"/><line x1="600" y1="758" x2="750" y2="758"/></g></g>
      <g transform="rotate(8 820 740)"><rect x="740" y="690" width="160" height="120" fill="#e9e7dc"/></g>
      <rect x="960" y="690" width="50" height="60" rx="6" fill="#f2ead8"/><ellipse cx="985" cy="692" rx="25" ry="6" fill="#4a3020"/>
      <rect x="300" y="700" width="140" height="70" rx="10" fill="#202428"/><rect x="314" y="712" width="40" height="46" rx="6" fill="#3a3f44"/>${quote}`,
      vgrad('w', wall[0], wall[1]) + vgrad('desk', '#4a3a2e', '#241b15') + vgrad('screen', '#4c7ea3', '#24435a') + glow('tubeglow', '#d8e8ef', o.night ? 0.12 : 0.2));
  },

  riverSvg: () => svg(`
    <rect width="1600" height="560" fill="url(#sky)"/>
    <g fill="#727b80"><rect x="0" y="330" width="120" height="100"/><rect x="110" y="300" width="80" height="130"/><rect x="200" y="350" width="140" height="80"/>
      <rect x="980" y="310" width="90" height="120"/><rect x="1060" y="340" width="160" height="90"/><rect x="1230" y="290" width="100" height="140"/><rect x="1330" y="330" width="270" height="100"/></g>
    <rect y="420" width="1600" height="70" fill="#5c6a70"/>
    <g stroke="#90a0a6" stroke-width="3" opacity=".5"><line x1="100" y1="440" x2="260" y2="440"/><line x1="500" y1="462" x2="700" y2="462"/><line x1="1000" y1="446" x2="1180" y2="446"/><line x1="1300" y1="470" x2="1480" y2="470"/></g>
    <path d="M0 490 L1600 490 L1600 560 L0 570 Z" fill="#4d5a46"/>
    <rect y="560" width="1600" height="340" fill="url(#asphalt)"/>
    <g stroke="#d8d8d0" stroke-width="6" opacity=".55"><line x1="120" y1="900" x2="300" y2="600"/><line x1="460" y1="900" x2="560" y2="600"/><line x1="1180" y1="900" x2="1110" y2="600"/><line x1="1500" y1="900" x2="1380" y2="600"/></g>
    <!-- van -->
    <g>
      <rect x="640" y="470" width="420" height="220" rx="26" fill="#d6d6cf"/>
      <rect x="660" y="490" width="120" height="80" rx="10" fill="#33414b"/><rect x="800" y="490" width="240" height="80" rx="6" fill="#3a4852"/>
      <rect x="640" y="620" width="420" height="20" fill="#b9b9b1"/>
      <circle cx="730" cy="694" r="40" fill="#1b1d1f"/><circle cx="730" cy="694" r="16" fill="#6b6e70"/>
      <circle cx="980" cy="694" r="40" fill="#1b1d1f"/><circle cx="980" cy="694" r="16" fill="#6b6e70"/>
    </g>
    <!-- evidence table -->
    <rect x="290" y="650" width="180" height="16" fill="#8d9296"/><rect x="300" y="666" width="8" height="60" fill="#5d6266"/><rect x="452" y="666" width="8" height="60" fill="#5d6266"/>
    <rect x="340" y="620" width="70" height="34" rx="4" fill="#dfe8ec" opacity=".85"/><rect x="356" y="626" width="36" height="22" rx="3" fill="#1d2226"/>
    <!-- police tape -->
    <path d="M150 640 L1500 608" stroke="#f2c230" stroke-width="16"/>
    <g font-family="Noto Sans KR, sans-serif" font-size="12" font-weight="700" fill="#111">
      ${[220, 520, 820, 1120, 1380].map((x) => `<text x="${x}" y="${640 - (x - 150) * 0.0237 + 4}" transform="rotate(-1.4 ${x} 630)">출입금지 POLICE LINE</text>`).join('')}
    </g>
    <g fill="#e46b2a"><polygon points="180,700 200,640 220,700"/><polygon points="1460,690 1480,630 1500,690"/></g>
    <!-- cctv -->
    <rect x="1320" y="170" width="18" height="560" fill="#55595c"/>
    <rect x="1290" y="170" width="110" height="34" rx="6" fill="#d9dcdd"/><rect x="1392" y="178" width="18" height="18" fill="#2a2e31"/>
    <circle cx="1310" cy="187" r="5" fill="#d23a3a"/>
    <!-- forensic officer -->
    <g>
      <rect x="1100" y="560" width="24" height="120" rx="8" fill="#cfd4d7"/><rect x="1130" y="560" width="24" height="120" rx="8" fill="#c6cbce"/>
      <rect x="1090" y="440" width="76" height="140" rx="26" fill="#e3e7e9"/>
      <circle cx="1128" cy="418" r="30" fill="#eef1f2"/><ellipse cx="1128" cy="424" rx="18" ry="20" fill="#d1ab8a"/>
      <rect x="1112" y="430" width="32" height="14" rx="6" fill="#cfe0e8"/>
    </g>`,
    vgrad('sky', '#8a9399', '#c3c7c6') + vgrad('asphalt', '#45494c', '#1f2224')),

  restaurantSvg: () => svg(`
    <rect width="1600" height="900" fill="url(#w)"/>
    ${Array.from({ length: 20 }, (_, i) => `<rect x="${i * 80}" y="0" width="4" height="560" fill="#2c1b11" opacity=".5"/>`).join('')}
    <g font-family="Noto Serif KR, serif" font-weight="700" fill="#f0e2c0" font-size="38">
      ${[['삼겹살', 150], ['목살', 420], ['된장찌개', 640], ['공기밥', 940], ['소주', 1180]].map(([t, x]) => `<rect x="${x - 20}" y="70" width="${t.length * 40 + 40}" height="80" fill="#2a1a10"/><text x="${x}" y="125">${t}</text>`).join('')}
    </g>
    ${[340, 800, 1260].map((x) => `<line x1="${x}" y1="0" x2="${x}" y2="200" stroke="#1a110b" stroke-width="4"/><path d="M${x - 50} 250 L${x + 50} 250 L${x + 26} 200 L${x - 26} 200 Z" fill="#2b1a10"/><ellipse cx="${x}" cy="420" rx="260" ry="240" fill="url(#lampglow)"/>`).join('')}
    <!-- back table with a birthday -->
    <rect x="1240" y="520" width="320" height="24" fill="#6b4a33"/>
    <g fill="#24160e"><circle cx="1290" cy="440" r="30"/><rect x="1262" y="470" width="56" height="60" rx="16"/><circle cx="1500" cy="436" r="30"/><rect x="1472" y="466" width="56" height="64" rx="16"/></g>
    <rect x="1370" y="476" width="70" height="44" rx="6" fill="#f3e6d2"/>
    ${[1384, 1404, 1424].map((x) => `<rect x="${x}" y="456" width="5" height="22" fill="#f6c0c0"/><ellipse cx="${x + 2.5}" cy="450" rx="5" ry="9" fill="#ffcf6a"/>`).join('')}
    <!-- our table -->
    <rect x="300" y="610" width="1000" height="290" fill="url(#table)"/>
    <rect x="300" y="600" width="1000" height="18" fill="#7c5a40"/>
    <ellipse cx="800" cy="710" rx="190" ry="76" fill="#232323"/>
    <ellipse cx="800" cy="706" rx="160" ry="60" fill="url(#coal)"/>
    <g stroke="#555" stroke-width="4">${Array.from({ length: 9 }, (_, i) => `<line x1="${660 + i * 35}" y1="660" x2="${660 + i * 35}" y2="752"/>`).join('')}</g>
    <g fill="#c98a6f" stroke="#8e5a45" stroke-width="3">
      <rect x="700" y="676" width="80" height="26" rx="8" transform="rotate(-8 740 689)"/><rect x="800" y="690" width="84" height="26" rx="8" transform="rotate(6 842 703)"/>
      <rect x="740" y="720" width="80" height="24" rx="8" fill="#7a4d38"/>
    </g>
    <g><ellipse cx="460" cy="680" rx="60" ry="22" fill="#ece5d6"/><ellipse cx="460" cy="676" rx="44" ry="14" fill="#c4452f"/>
      <ellipse cx="560" cy="790" rx="60" ry="22" fill="#ece5d6"/><ellipse cx="560" cy="786" rx="44" ry="14" fill="#5e8a3a"/>
      <ellipse cx="1150" cy="790" rx="60" ry="22" fill="#ece5d6"/><ellipse cx="1150" cy="786" rx="44" ry="14" fill="#d7b56a"/></g>
    <rect x="1050" y="560" width="54" height="130" rx="14" fill="#3f8f55" opacity=".9"/><rect x="1064" y="530" width="26" height="40" rx="6" fill="#3f8f55"/>
    <rect x="1066" y="610" width="22" height="40" fill="#e9f0e6" opacity=".8"/>
    <rect x="980" y="650" width="34" height="40" rx="4" fill="#dfe8ec" opacity=".7"/><rect x="1120" y="660" width="34" height="40" rx="4" fill="#dfe8ec" opacity=".7"/>
    <rect x="640" y="820" width="10" height="70" fill="#c8b48a" transform="rotate(-20 645 855)"/><rect x="660" y="820" width="10" height="70" fill="#c8b48a" transform="rotate(-16 665 855)"/>`,
    vgrad('w', '#5d3b26', '#2c1b12') + vgrad('table', '#6b4a33', '#3a271a') + glow('lampglow', '#ffcf86', 0.28) + glow('coal', '#ff8a3a', 0.85)),

  motelSvg: () => svg(`
    <rect width="1600" height="900" fill="url(#w)"/>
    <g fill="#3a413b" opacity=".6"><rect x="520" y="120" width="90" height="60" rx="20"/><rect x="980" y="520" width="120" height="50" rx="18"/><rect x="1360" y="200" width="80" height="90" rx="24"/></g>
    <!-- stairs going up to the right -->
    ${Array.from({ length: 12 }, (_, i) => {
      const x = 380 + i * 80; const y = 820 - i * 50;
      return `<rect x="${x}" y="${y}" width="${1600 - x}" height="50" fill="${i % 2 ? '#3d4440' : '#353b37'}"/><rect x="${x}" y="${y}" width="${1600 - x}" height="6" fill="#59615b"/>`;
    }).join('')}
    <path d="M400 640 L1340 60" stroke="#6f6a5e" stroke-width="10"/>
    ${Array.from({ length: 10 }, (_, i) => `<line x1="${430 + i * 94}" y1="${622 - i * 58}" x2="${430 + i * 94}" y2="${770 - i * 50}" stroke="#6f6a5e" stroke-width="6"/>`).join('')}
    <rect y="820" width="1600" height="80" fill="#2a2f2c"/>
    <!-- door -->
    <rect x="150" y="250" width="240" height="470" fill="#151917"/>
    <rect x="166" y="266" width="208" height="454" fill="#4a524c"/>
    <rect x="340" y="480" width="20" height="40" rx="6" fill="#a7aaa4"/>
    <rect x="190" y="200" width="160" height="40" rx="4" fill="#1f8f4e"/>
    <text x="270" y="228" font-size="24" text-anchor="middle" fill="#fff" font-family="Noto Sans KR, sans-serif" font-weight="700">비상구</text>
    <!-- clipboard on a box -->
    <rect x="420" y="740" width="160" height="80" fill="#6b5a42"/>
    <rect x="440" y="700" width="110" height="70" fill="#eee9da" transform="rotate(-6 495 735)"/>
    <rect x="478" y="694" width="34" height="12" fill="#555" transform="rotate(-6 495 700)"/>
    <!-- tablet on the landing -->
    <rect x="1090" y="580" width="160" height="70" rx="8" fill="#0f1214" transform="rotate(-4 1170 615)"/>
    <rect x="1100" y="588" width="140" height="54" fill="#9aa6a8" opacity=".85" transform="rotate(-4 1170 615)"/>
    <g stroke="#57605f" stroke-width="3" transform="rotate(-4 1170 615)"><rect x="1150" y="600" width="24" height="30" fill="none"/><line x1="1110" y1="636" x2="1230" y2="636"/></g>
    <!-- flashlight beams -->
    <path d="M1600 900 L760 420 L900 300 Z" fill="url(#beam)"/>
    <path d="M1500 900 L560 640 L620 520 Z" fill="url(#beam)" opacity=".7"/>`,
    vgrad('w', '#2b312d', '#141816') +
    `<linearGradient id="beam" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fffbe6" stop-opacity=".34"/><stop offset="1" stop-color="#fffbe6" stop-opacity="0"/></linearGradient>`),

  // 문태경의 집 식탁
  homeSvg: () => svg(`
    <rect width="1600" height="900" fill="url(#w)"/>
    <rect x="160" y="150" width="360" height="310" fill="#9fb2bd"/>
    <rect x="160" y="150" width="360" height="310" fill="none" stroke="#e9e2d2" stroke-width="12"/>
    <line x1="340" y1="150" x2="340" y2="460" stroke="#e9e2d2" stroke-width="8"/>
    <path d="M130 130 L250 130 C 230 260, 220 380, 170 500 L130 500 Z" fill="#b98d6a"/><path d="M550 130 L430 130 C 450 260, 460 380, 510 500 L550 500 Z" fill="#b98d6a"/>
    <circle cx="1300" cy="220" r="56" fill="#efe9dc" stroke="#6b5442" stroke-width="8"/>
    <line x1="1300" y1="220" x2="1300" y2="184" stroke="#2a2420" stroke-width="5"/><line x1="1300" y1="220" x2="1326" y2="232" stroke="#2a2420" stroke-width="4"/>
    <rect x="1080" y="480" width="400" height="120" fill="#5a4636"/>
    <rect x="1110" y="400" width="80" height="80" fill="#d8cdb6" stroke="#3a2e24" stroke-width="5"/><rect x="1220" y="380" width="100" height="100" fill="#cbbfa7" stroke="#3a2e24" stroke-width="5"/>
    <rect x="1350" y="410" width="80" height="70" fill="#d8cdb6" stroke="#3a2e24" stroke-width="5"/>
    <rect y="600" width="1600" height="300" fill="#3a2c22"/>
    <rect x="260" y="610" width="1080" height="290" fill="url(#cloth)"/>
    <rect x="250" y="600" width="1100" height="20" rx="4" fill="#efe8da"/>
    <g transform="rotate(-4 610 690)"><rect x="520" y="640" width="180" height="120" fill="#f7f2e3" stroke="#c9a74a" stroke-width="5"/><text x="610" y="690" font-size="24" text-anchor="middle" fill="#7a5a1a" font-family="Noto Serif KR, serif" font-weight="700">상 장</text><line x1="550" y1="718" x2="670" y2="718" stroke="#b9ad92" stroke-width="3"/></g>
    <rect x="880" y="650" width="70" height="120" rx="10" fill="#1d2124"/><rect x="886" y="660" width="58" height="96" rx="4" fill="#8fb0c6"/>
    ${[0, 1, 2].map((i) => `<rect x="${960 + i * 70}" y="${670 + (i % 2) * 14}" width="60" height="40" fill="${['#efe4c8', '#ffffff', '#e8dfcf'][i]}" stroke="#a69a80" stroke-width="2"/>`).join('')}
    <path d="M974 702 q4 -4 8 0 t8 0" stroke="#4a7fb0" stroke-width="2.5" fill="none"/>
    <rect x="360" y="700" width="60" height="70" rx="8" fill="#e9e3d6"/><rect x="1220" y="700" width="60" height="70" rx="8" fill="#e9e3d6"/>`,
    vgrad('w', '#5a4a3c', '#2e251e') + vgrad('cloth', '#d9cdb5', '#a8987b')),

  // 작은 인쇄소
  printshopSvg: () => svg(`
    <rect width="1600" height="900" fill="url(#w)"/>
    ${tubes([300, 900], 40)}
    <rect x="120" y="360" width="500" height="360" rx="14" fill="#55605c"/>
    <rect x="150" y="390" width="440" height="90" rx="8" fill="#3c4542"/><rect x="170" y="410" width="120" height="40" fill="#8fd0a8" opacity=".6"/>
    <rect x="160" y="520" width="420" height="30" fill="#e9e6dc"/><rect x="180" y="550" width="380" height="120" fill="#2e3532"/>
    ${[0, 1, 2, 3].map((r) => `<rect x="1000" y="${230 + r * 100}" width="520" height="10" fill="#6a6f6b"/>
      ${Array.from({ length: 8 }, (_, i) => `<rect x="${1010 + i * 63}" y="${170 + r * 100}" width="54" height="58" fill="${['#efe4c8', '#ffffff', '#e2d6bd', '#dfe6ea', '#f1e1d6'][(i + r) % 5]}" stroke="#a69a80" stroke-width="2"/>`).join('')}`).join('')}
    <rect y="720" width="1600" height="180" fill="#2b2d2b"/>
    <rect x="620" y="560" width="400" height="200" fill="#6b5a46"/><rect x="610" y="548" width="420" height="20" rx="4" fill="#8c7760"/>
    <rect x="760" y="500" width="130" height="52" rx="4" fill="#3a2e24"/>
    ${[0, 1, 2, 3, 4].map((i) => `<rect x="${770 + i * 22}" y="${488 - (i % 2) * 6}" width="18" height="30" fill="#f2efe6"/>`).join('')}
    <g transform="rotate(-6 960 540)"><rect x="920" y="510" width="90" height="54" fill="#efe4c8" stroke="#a69a80" stroke-width="2"/><path d="M930 552 q5 -5 10 0 t10 0" stroke="#4a7fb0" stroke-width="3" fill="none"/></g>`,
    vgrad('w', '#4b5551', '#272d2b') + glow('tubeglow', '#e8f0ea', 0.2)),

  // 여울 기록모임 책방 안쪽
  bookshopSvg: () => svg(`
    <rect width="1600" height="900" fill="url(#w)"/>
    ${[0, 1].map((side) => [0, 1, 2, 3, 4].map((r) => {
      const x0 = side ? 1240 : 40;
      return `<rect x="${x0}" y="${140 + r * 120}" width="320" height="10" fill="#5a422e"/>` +
        Array.from({ length: 12 }, (_, i) => `<rect x="${x0 + 6 + i * 26}" y="${150 + r * 120 - 70 - ((i * 7 + r * 3) % 4) * 6}" width="22" height="${70 + ((i * 7 + r * 3) % 4) * 6}" fill="${['#8a5a44', '#4f6a7a', '#c9b48a', '#6b7a52', '#a8644e', '#e2d6bd'][(i + r + side) % 6]}"/>`).join('');
    }).join('')).join('')}
    <rect x="600" y="150" width="400" height="250" fill="#3a2e24"/>
    <rect x="616" y="166" width="368" height="218" fill="#c9bb9c"/>
    ${Array.from({ length: 13 }, (_, i) => `<g fill="#6d604a"><circle cx="${650 + (i % 7) * 50}" cy="${i < 7 ? 260 : 320}" r="13"/><rect x="${640 + (i % 7) * 50}" y="${i < 7 ? 274 : 334}" width="20" height="34" rx="6"/></g>`).join('')}
    <circle cx="1000" cy="320" r="0"/>
    <rect y="640" width="1600" height="260" fill="#6b5442"/>
    <rect x="1040" y="520" width="380" height="250" fill="#7a5d44"/><rect x="1030" y="508" width="400" height="20" rx="4" fill="#9a7a5c"/>
    <rect x="1070" y="560" width="320" height="80" fill="#6b5039" stroke="#4a3626" stroke-width="3"/><circle cx="1230" cy="600" r="9" fill="#c9a74a"/><rect x="1227" y="600" width="6" height="14" fill="#c9a74a"/>
    <rect x="1070" y="660" width="320" height="80" fill="#6b5039" stroke="#4a3626" stroke-width="3"/>
    <rect x="1120" y="470" width="50" height="40" rx="6" fill="#efe9dc"/>
    ${[0, 1, 2, 3].map((i) => `<rect x="${200 + i * 30}" y="${640 - i * 22}" width="200" height="22" fill="${['#efe4c8', '#e2d6bd', '#efe4c8', '#d9cdb5'][i]}" stroke="#a69a80" stroke-width="2"/>`).join('')}
    <path d="M220 654 q5 -5 10 0 t10 0" stroke="#4a7fb0" stroke-width="3" fill="none"/>`,
    vgrad('w', '#cdbb98', '#8f7a5c')),

  // 은하의집 프로그램실
  eunhaSvg: () => svg(`
    <rect width="1600" height="900" fill="url(#w)"/>
    <rect x="1050" y="140" width="400" height="330" fill="#cfe2ea"/>
    <rect x="1050" y="140" width="400" height="330" fill="none" stroke="#f4f1ea" stroke-width="14"/>
    <line x1="1250" y1="140" x2="1250" y2="470" stroke="#f4f1ea" stroke-width="10"/>
    <path d="M1080 140 C 1180 120, 1260 300, 1380 470" stroke="#a6c8a0" stroke-width="40" opacity=".35" fill="none"/>
    <rect x="1040" y="470" width="420" height="20" fill="#e9e3d6"/>
    <rect x="1290" y="420" width="50" height="50" fill="#b9754e"/><circle cx="1300" cy="400" r="26" fill="#6a9a5a"/><circle cx="1330" cy="392" r="22" fill="#7aaa66"/>
    <rect x="200" y="180" width="340" height="280" fill="#c9a77e"/><rect x="214" y="194" width="312" height="252" fill="#f3efe4"/>
    <text x="370" y="236" font-size="24" text-anchor="middle" fill="#4a4a42" font-family="Noto Sans KR, sans-serif" font-weight="700">이번 주 일정</text>
    ${['월 산책 10:00', '수 낭독회 14:00', '금 식사 당번 3층'].map((t, i) => `<text x="240" y="${290 + i * 46}" font-size="22" fill="#5a5a52" font-family="Noto Sans KR, sans-serif">${t}</text>`).join('')}
    <rect y="620" width="1600" height="280" fill="#b8a98e"/>
    <ellipse cx="800" cy="720" rx="420" ry="120" fill="#e9dfca"/>
    <ellipse cx="800" cy="712" rx="404" ry="108" fill="#f3ead6"/>
    ${[['#e46b5a', 560, 690], ['#f2c230', 640, 740], ['#5a9ad0', 760, 680], ['#6aaa66', 900, 730], ['#c98ad0', 1000, 690]].map(([c, x, y]) => `<rect x="${x}" y="${y}" width="70" height="50" fill="${c}" transform="rotate(${(x % 7) - 3} ${x} ${y})"/>`).join('')}
    ${[0, 1, 2].map((i) => `<rect x="${840 + i * 30}" y="${640 + i * 6}" width="18" height="60" rx="3" fill="#efe4c8" stroke="#a69a80" stroke-width="2"/>`).join('')}
    <path d="M700 760 l40 -10 M700 770 l40 10" stroke="#555" stroke-width="5"/>`,
    vgrad('w', '#e7ddc8', '#c9bba0')),

  // 정은별이 일하는 서점
  bookstoreSvg: () => svg(`
    <rect width="1600" height="900" fill="url(#w)"/>
    <rect x="900" y="120" width="650" height="440" fill="url(#street)"/>
    <g fill="#5a6168" opacity=".7"><circle cx="1050" cy="400" r="16"/><rect x="1038" y="416" width="24" height="70" rx="8"/><circle cx="1320" cy="390" r="16"/><rect x="1308" y="406" width="24" height="76" rx="8"/></g>
    <rect x="900" y="480" width="650" height="80" fill="#9aa0a4" opacity=".5"/>
    <rect x="900" y="120" width="650" height="440" fill="none" stroke="#3a3027" stroke-width="16"/>
    <line x1="1225" y1="120" x2="1225" y2="560" stroke="#3a3027" stroke-width="10"/>
    ${[0, 1, 2, 3, 4].map((r) => `<rect x="60" y="${150 + r * 110}" width="700" height="10" fill="#4a3a2c"/>` +
      Array.from({ length: 24 }, (_, i) => `<rect x="${66 + i * 28}" y="${160 + r * 110 - 74}" width="24" height="74" fill="${['#c9b48a', '#6a7f8c', '#a8644e', '#e2d6bd', '#5f7550', '#d9a35c'][(i + r) % 6]}"/>`).join('')).join('')}
    <rect y="680" width="1600" height="220" fill="#7a6248"/>
    <rect x="480" y="600" width="400" height="20" rx="4" fill="#9a7d5e"/><rect x="500" y="620" width="16" height="200" fill="#5a4636"/><rect x="844" y="620" width="16" height="200" fill="#5a4636"/>
    <rect x="560" y="550" width="40" height="52" rx="4" fill="#dfe8ec" opacity=".8"/><rect x="760" y="550" width="40" height="52" rx="4" fill="#dfe8ec" opacity=".8"/>
    <rect x="640" y="576" width="80" height="24" fill="#efe4c8"/>`,
    vgrad('w', '#d9ccb2', '#a89679') + vgrad('street', '#dfe6ea', '#b9c3c9')),

  // 수사 차량 안 (예전 그림: 막힌 고가도로 아래)
  carSvg: () => svg(`
    <rect width="1600" height="620" fill="url(#sky)"/>
    <g fill="#4a4048"><rect x="0" y="250" width="160" height="230"/><rect x="150" y="300" width="200" height="180"/><rect x="1260" y="240" width="160" height="240"/><rect x="1410" y="290" width="190" height="190"/></g>
    <rect x="0" y="200" width="1600" height="50" fill="#3a3238"/><rect x="300" y="250" width="40" height="230" fill="#3a3238"/><rect x="1180" y="250" width="40" height="230" fill="#3a3238"/>
    <rect y="470" width="1600" height="160" fill="#5a5258"/>
    ${[[520, 430, 1], [880, 420, 0.9], [700, 470, 1.3], [1060, 460, 1.2]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-80" y="-36" width="160" height="60" rx="14" fill="#2c2a2e"/><rect x="-60" y="-62" width="120" height="34" rx="10" fill="#2c2a2e"/><rect x="-74" y="-10" width="26" height="12" rx="4" fill="#ff5a4a"/><rect x="48" y="-10" width="26" height="12" rx="4" fill="#ff5a4a"/></g>`).join('')}
    <path d="M0 0 L1600 0 L1600 120 C 1200 90, 400 90, 0 120 Z" fill="#141416"/>
    <path d="M0 600 C 400 560, 1200 560, 1600 600 L1600 900 L0 900 Z" fill="#1b1c1f"/>
    <rect x="0" y="0" width="70" height="900" fill="#141416"/><rect x="1530" y="0" width="70" height="900" fill="#141416"/>
    <circle cx="380" cy="820" r="210" fill="none" stroke="#2a2b2f" stroke-width="42"/>
    <rect x="700" y="620" width="240" height="140" rx="12" fill="#0e0f11"/><rect x="714" y="634" width="212" height="112" rx="6" fill="#3d6a8a"/>
    <path d="M730 720 L790 690 L850 700 L910 660" stroke="#f2c230" stroke-width="5" fill="none"/><circle cx="910" cy="660" r="9" fill="#e46b5a"/>
    <rect x="1080" y="630" width="110" height="190" rx="16" fill="#0e0f11"/><rect x="1090" y="644" width="90" height="160" rx="8" fill="#a9c4d6"/>
    <g stroke="#5a7a8e" stroke-width="4"><line x1="1102" y1="680" x2="1166" y2="680"/><line x1="1102" y1="704" x2="1150" y2="704"/><line x1="1102" y1="728" x2="1160" y2="728"/></g>`,
    vgrad('sky', '#7a5a6a', '#d9906a')),

  // 폐업한 연수원 옆 주차장
  trainingSvg: () => svg(`
    <rect width="1600" height="900" fill="url(#sky)"/>
    <rect x="200" y="200" width="760" height="400" fill="#5e5a52"/>
    ${Array.from({ length: 12 }, (_, i) => `<rect x="${240 + (i % 6) * 120}" y="${240 + Math.floor(i / 6) * 150}" width="80" height="90" fill="${i % 5 === 2 ? '#1a1a1a' : '#3a4048'}" stroke="#77736a" stroke-width="4"/>`).join('')}
    <path d="M640 390 l20 30 l-30 20" stroke="#8a867c" stroke-width="3" fill="none"/>
    <rect x="480" y="470" width="200" height="130" fill="#2a2d30"/><rect x="500" y="490" width="160" height="30" fill="#e9e3d6" opacity=".55" transform="rotate(-4 580 505)"/>
    <text x="580" y="186" font-size="34" text-anchor="middle" fill="#3e3a33" font-family="Noto Sans KR, sans-serif" font-weight="700" opacity=".7">○○ 연 수 원</text>
    <rect x="1180" y="330" width="380" height="270" fill="#6a6e70"/><rect x="1200" y="420" width="160" height="180" fill="#4e5254"/>
    <rect x="1420" y="350" width="80" height="24" rx="4" fill="#d9dcdd"/><circle cx="1430" cy="362" r="4" fill="#d23a3a"/>
    <rect y="590" width="1600" height="310" fill="url(#ground)"/>
    ${Array.from({ length: 26 }, (_, i) => `<path d="M${(i * 67) % 1600} ${620 + (i * 37) % 260} l12 -40 l8 36 l10 -30 l6 34" stroke="#5f7048" stroke-width="5" fill="none"/>`).join('')}
    <g transform="translate(820 640)"><rect x="0" y="40" width="340" height="90" rx="22" fill="#3c4650"/><path d="M50 40 L90 -10 L250 -10 L300 40 Z" fill="#3c4650"/><path d="M76 34 L102 0 L240 0 L268 34 Z" fill="#20262c"/>
      <circle cx="70" cy="134" r="34" fill="#141618"/><circle cx="270" cy="134" r="34" fill="#141618"/></g>
    <path d="M100 720 L1540 700" stroke="#f2c230" stroke-width="14"/>
    <ellipse cx="200" cy="640" rx="90" ry="30" fill="#e46b5a" opacity=".18"/>`,
    vgrad('sky', '#4a4a64', '#b88a7a') + vgrad('ground', '#4a4a40', '#1d1e1a')),

  // 면담실 (경찰서 / 은하의집)
  interviewSvg: (o = {}) => svg(`
    <rect width="1600" height="900" fill="url(#w)"/>
    ${tubes([680], 30, o.warm ? '#fff6e2' : '#e9f3f6')}
    ${o.warm
      ? `<rect x="1060" y="140" width="380" height="320" fill="#cfe2ea"/><rect x="1060" y="380" width="380" height="80" fill="#9ab88e"/>
         ${[1110, 1200, 1300, 1380].map((x, i) => `<rect x="${x}" y="${400 - (i % 2) * 10}" width="36" height="40" fill="#b9754e"/><circle cx="${x + 18}" cy="${388 - (i % 2) * 10}" r="22" fill="#6a9a5a"/>`).join('')}
         <rect x="1060" y="140" width="380" height="320" fill="none" stroke="#f4f1ea" stroke-width="14"/><line x1="1250" y1="140" x2="1250" y2="460" stroke="#f4f1ea" stroke-width="10"/>
         <rect x="180" y="220" width="200" height="460" fill="#a88a68"/><circle cx="360" cy="460" r="9" fill="#d9c08a"/>`
      : `<rect x="120" y="160" width="520" height="300" fill="#1a2026"/><rect x="120" y="160" width="520" height="300" fill="url(#mirror)"/><rect x="120" y="160" width="520" height="300" fill="none" stroke="#5a6470" stroke-width="12"/>
         <rect x="1180" y="200" width="220" height="460" fill="#4a535c"/><circle cx="1220" cy="440" r="9" fill="#9aa3aa"/>`}
    <rect y="660" width="1600" height="240" fill="${o.warm ? '#a8977c' : '#3c4248'}"/>
    <rect x="420" y="560" width="760" height="30" rx="6" fill="${o.warm ? '#efe8da' : '#6a7178'}"/>
    <rect x="440" y="590" width="20" height="220" fill="#2a2e32"/><rect x="1140" y="590" width="20" height="220" fill="#2a2e32"/>
    <rect x="560" y="520" width="46" height="44" rx="5" fill="#dfe8ec" opacity=".8"/><rect x="1000" y="520" width="46" height="44" rx="5" fill="#dfe8ec" opacity=".8"/>
    <g transform="rotate(-3 780 545)"><rect x="700" y="526" width="170" height="34" fill="#f2f1ea"/><line x1="712" y1="540" x2="850" y2="540" stroke="#9a9a92" stroke-width="3"/></g>
    ${o.warm ? '<rect x="900" y="520" width="70" height="44" rx="4" fill="#f4f1ea"/><path d="M915 520 q20 -26 40 0" fill="#fff"/>' : '<rect x="880" y="500" width="60" height="64" rx="6" fill="#1d2124"/><circle cx="910" cy="524" r="6" fill="#d23a3a"/>'}
    <path d="M300 900 L340 640 L520 640 L540 900 Z" fill="${o.warm ? '#6b5a46' : '#262a2e'}"/><path d="M1060 900 L1080 640 L1260 640 L1300 900 Z" fill="${o.warm ? '#6b5a46' : '#262a2e'}"/>`,
    vgrad('w', o.warm ? '#e4d9c3' : '#5a636c', o.warm ? '#c4b598' : '#3a4048') +
    `<linearGradient id="mirror" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a6a78" stop-opacity=".35"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#5a6a78" stop-opacity=".2"/></linearGradient>` +
    glow('tubeglow', o.warm ? '#fff3d6' : '#d8e8ef', 0.18)),

  // 건설장비 중개 사무실
  brokerSvg: () => svg(`
    <rect width="1600" height="900" fill="url(#w)"/>
    ${tubes([500], 40)}
    <rect x="900" y="140" width="560" height="320" fill="url(#yard)"/>
    <g transform="translate(1080 260)"><rect x="0" y="80" width="200" height="70" rx="10" fill="#e0a92a"/><rect x="40" y="20" width="110" height="70" rx="8" fill="#e0a92a"/><rect x="56" y="34" width="70" height="40" fill="#3a4852"/>
      <path d="M180 90 L300 10 L340 40 L360 100" stroke="#c9921f" stroke-width="22" fill="none" stroke-linejoin="round"/><rect x="-10" y="146" width="220" height="30" rx="14" fill="#2a2a2a"/></g>
    <rect x="900" y="140" width="560" height="320" fill="none" stroke="#c7c9c4" stroke-width="14"/>
    <rect x="180" y="160" width="220" height="280" fill="#f2f0e8"/><rect x="180" y="160" width="220" height="50" fill="#b63a3a"/>
    <text x="290" y="196" font-size="26" text-anchor="middle" fill="#fff" font-family="Noto Sans KR, sans-serif" font-weight="700">작업 일정</text>
    <g stroke="#9a9890" stroke-width="2">${Array.from({ length: 5 }, (_, i) => `<line x1="190" y1="${250 + i * 40}" x2="390" y2="${250 + i * 40}"/>`).join('')}</g>
    <rect y="640" width="1600" height="260" fill="#4a4c48"/>
    <rect x="420" y="560" width="620" height="200" fill="#6e6f6a"/><rect x="410" y="548" width="640" height="20" rx="4" fill="#8a8b86"/>
    <g transform="rotate(-5 640 520)"><rect x="560" y="500" width="160" height="50" fill="#f2f1ea"/></g>
    <rect x="880" y="470" width="120" height="80" rx="6" fill="#1d2124"/>
    <g transform="rotate(-38 1180 700)"><rect x="1120" y="620" width="120" height="20" rx="6" fill="#2f3338"/><rect x="1120" y="640" width="20" height="110" fill="#2f3338"/><rect x="1220" y="640" width="12" height="80" fill="#2f3338"/></g>`,
    vgrad('w', '#8d918c', '#5f625d') + vgrad('yard', '#c9cfd2', '#9aa29a') + glow('tubeglow', '#ffffff', 0.15)),
};
