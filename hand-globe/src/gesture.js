// 손 관절 21개 좌표로 "잡기"(주먹 또는 엄지·검지 집기)를 판정한다.
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function isGrab(p, was) {
  const size = d(p[0], p[9]) || 1;
  // 접힌 손가락은 끝이 가운데 마디보다 손목에 가깝다
  const curled = [8, 12, 16, 20].filter(t => d(p[t], p[0]) < d(p[t - 2], p[0]) * (was ? 1.15 : 1)).length;
  const pinch = d(p[4], p[8]) / size < (was ? 0.42 : 0.26);
  return curled >= 3 || pinch;
}

export const palm = p => ({ x: (p[0].x + p[5].x + p[17].x) / 3, y: (p[0].y + p[5].y + p[17].y) / 3 });
