// Coordinates in metres, with the north wall at z = -5.5. The third element
// is the height of the investigation marker, not the height of the floor.
const positions = {
  gym: [
    ['g_outline', 2.65, -.15, .3], ['g_wall', -.4, -5.18, 1.8],
    ['g_rack', -4.65, -.9, 1.7], ['g_tech', -1.65, .3, .85],
    ['g_door', 4.25, -5.14, 1.7],
  ],
  store: [['s_window', -3, -4.6, 1.6], ['s_coffee', 3, -.9, 1.37]],
  river: [['r_van', 4, -2.9, 1.8], ['r_tech', .15, -2.7, 2.1],
    ['r_cctv', -5.3, -4, 2.72], ['r_phone', -3.3, .65, .44]],
  office: [
    ['o2_board o2_board_done h_board h_board_done n_board q_board h11_compare h14_jo', -1.35, -5, 2.15],
    ['o2_files h_texts q_texts h11_list h12_texts h14_letter', .65, -.6, 1.1],
    ['o3_monitor n9_video h11_monitor h12_video h14_families', 4.65, -2.45, 1.6],
    ['h11_file', -4.7, -.72, 1.25], ['h11_call', -2, -.7, 1.1],
    ['n_quote', 4.2, -2.45, 1.4], ['n9_food', .18, -.55, 1.12],
  ],
  restaurant: [['m_grill m14_grill', -.3, -.7, 1.1], ['m_soju', 2.5, -.7, 1.4], ['m_bday', -4.45, -3.1, 1.38]],
  motel: [['mo_stairs', -.6, -2.9, 1.34], ['mo_tablet', 4.1, -.7, 1.45], ['mo_file', -4.1, .15, 1.1]],
  home: [['h5_ask', 2.9, -1, 2.1], ['h5_samples', 1, -.65, 1.1], ['h5_award', -4.4, -5.12, 1.7], ['h5_clock', 4.2, -5.1, 2.7]],
  printshop: [['p_shelf', 4.75, -4.5, 1.8], ['p_press', -4.3, -1.15, 1.6], ['p_owner', -.2, -2, 2.14]],
  bookshop: [['y_photo p10_photo', 2.4, -5, 2.18], ['y_drawer y10_booklet', 4.1, -.65, 1.16],
    ['y_letters', -3.8, -.65, 1.26], ['y10_stock', -.48, -1.96, 2.1]],
  eunha: [['e_board', -3.2, -5, 2.12], ['e_ask', -3, -.2, 2.12], ['e_window', 3.4, -3.5, 2.1]],
  bookstore: [['b_talk', 3.7, -1.72, 2.1], ['b_window', -4.3, -4.92, 1.8], ['b_shelf', .55, -4.7, 1.9]],
  broker: [['k_ask', -.7, -1.65, 2.15], ['k_calendar', 3.4, -5, 1.85], ['k_chair', 4, .26, 1.34]],
  car: [['c9_phone', -2.35, -.2, 1.15], ['c9_nav', 2.05, -2.45, 1.55]],
  training: [['s9_car', -3.8, -.55, 1.58], ['s9_cctv', 5.65, -3.75, 2.65], ['s9_door', .45, -4.97, 1.68]],
  interview: [['j10_ask r13_ask', 1.3, -2.35, 2.05], ['r13_record', -1.45, -.6, 1.16]],
  rainStation: [['r14_bag', -1, -.95, 1.07]],
};

export function spot(scene, id) {
  const entry = positions[scene.bg]?.find(([ids]) => ids.split(' ').includes(id));
  if (!entry) throw Error('Missing field position for ' + id);
  const [, x, z, y] = entry;
  return { x, z, y };
}

export const distance = (a,b) => Math.hypot(a.x-b.x, a.z-b.z);
export const reach = 2.06;
export const start = {x:0, z:3.1};

// A small navigation grid per room. Copied into neither the save nor the DOM.
// The walls and furniture use the same measurements as their rendered meshes.
export function navigation(blocks) {
  const free = (x,z) => Math.abs(x) <= 7.05 && Math.abs(z) <= 5 &&
    blocks.every(([cx,cz,w,d]) => Math.abs(cx-x) >= w/2+.235 || Math.abs(cz-z) >= d/2+.235);
  // Intersect the entire line segment against each expanded obstacle.
  // Sampling only points along the segment can miss a thin corner.
  const clear = (a,b) => blocks.every(([x,z,w,d]) => {
    let lo=0,hi=1;
    for(const [offset,delta,r] of [[a.x-x,b.x-a.x,w/2+.235],[a.z-z,b.z-a.z,d/2+.235]]) {
      if (delta===0) { if(Math.abs(offset)>=r)return true; continue; }
      const u=(-r-offset)/delta, v=(r-offset)/delta;
      lo=Math.max(lo,Math.min(u,v)); hi=Math.min(hi,Math.max(u,v));
    }
    return hi<=lo;
  });
  // The camera stands to the south. For a clue on a car, a press or a desk, a
  // place on its far side would hide the detective behind it.
  const hidden = (p,to) => blocks.some(([x,z,w,d]) =>
    Math.abs(to.x-x)<=w/2 && Math.abs(to.z-z)<=d/2 && p.z<z-d/2 && Math.abs(p.x-x)<w/2);
  function route(from, to, stop=0) {
    const w=57, h=41, prev=new Int32Array(w*h).fill(-1);
    const at = id => ({x:(id%w-28)/4, z:(Math.floor(id/w)-20)/4});
    const first = (Math.round(from.z*4)+20)*w+28+Math.round(from.x*4);
    const q=[first];
    prev[first]=first;
    let best=first, min=Infinity;
    for (let i=0;i<q.length;i++) {
      // Hidden places count as further away: used only when nothing else is in reach.
      const id=q[i], a=at(id), d=distance(a,to)+(stop && hidden(a,to) ? reach : 0);
      if (d<min && free(a.x,a.z)) { best=id; min=d; }
      if (min<=stop) break;
      for (const delta of [1,-1,w,-w]) {
        const next=id+delta;
        if (prev[next]!==-1) continue;
        const b=at(next);
        if (Math.abs(a.x-b.x)>1 || !free(b.x,b.z) || (id===first && !clear(from,b))) continue;
        prev[next]=id;
        q.push(next);
      }
    }
    const path=[];
    for(let id=best;id!==first;id=prev[id]) path.push(at(id));
    path.reverse();
    if (stop===0 && free(to.x,to.z) && clear(path.at(-1)||from,to)) path.push(to);
    const result=[];
    for(let i=0; i<path.length;) {
      let j=path.length-1;
      while(j>i && !clear(result.at(-1)||from,path[j])) j--;
      result.push(path[j]);
      i=j+1;
    }
    return result;
  }
  return {free,route,hidden};
}
