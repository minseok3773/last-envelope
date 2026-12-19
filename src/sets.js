// Match the 1600x900 reference camera to each set. At rest the game projects
// these world-space surfaces back to the exact coordinates used in story.js.
// Distances are in metres along the optical axis. Y points down.
const FOCAL = 1180;
function point(x, y, z) {
  return [(x - 800) * z / FOCAL, (y - 450) * z / FOCAL, z];
}

// [back wall distance, floor junction, near floor distance, left and right walls]
// The same locations are used again in later chapters.
const sets = {
  gym: [7, 592, 2.2, 90, 1525],
  office: [4.9, 646, 1.35, 271, 1380],
  home: [5, 650, 1.45, 290, 1290],
  store: [13, 540, 1.3, 0, 1275],
  river: [35, 415, 1.8, 0, 1600],
  restaurant: [8, 525, 1.1, 0, 1540],
  motel: [6, 365, 1.65, 380, 1070],
  bookstore: [10, 590, 1.8, 580, 1040],
  bookshop: [7, 558, 1.6, 350, 1120],
  printshop: [7, 584, 1.6, 415, 1200],
  car: [15, 428, 1.4, 0, 1600],
  training: [42, 477, 3.2, 0, 1600],
  interview: [4.3, 610, 1.6, 240, 1330],
  broker: [5.5, 625, 1.4, 235, 1300],
  eunha: [5.2, 605, 1.5, 145, 1410],
  rainStation: [24, 529, 2, 0, 1600],
};

export function geometry(name, opts = {}) {
  const [far, seam, near, left, right] = sets[name] || sets.home;
  const vertices = [];
  function quad(a, b, c, d) {
    vertices.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  // A floor or table with a shared horizontal vanishing line.
  function plane(x, y, w, h, back, front = back) {
    quad(point(x,y,back), point(x+w,y,back), point(x+w,y+h,front), point(x,y+h,front));
  }
  function side(x, edge, back, front) {
    quad(point(x,0,back), point(edge,0,front), point(edge,900,front), point(x,900,back));
  }
  // A solid with front and back faces parallel to the projection plane.
  function box(x, y, w, h, z, depth) {
    const corners = [point(x,y,z), point(x+w,y,z), point(x+w,y+h,z), point(x,y+h,z)];
    const back = corners.map(([a,b]) => [a,b,z+depth]);
    quad(...corners);
    quad(...back);
    for (let i=0; i<4; i++) {
      const j = (i+1)%4;
      quad(corners[i], corners[j], back[j], back[i]);
    }
  }
  // Upright cup or lamp, with a circular section in XZ.
  function cylinder(x, top, bottom, radius, z) {
    const [cx,cy] = point(x,top,z), by = point(x,bottom,z)[1];
    const r = radius*z/FOCAL;
    const ring = (i,y) => [cx+r*Math.sin(i*Math.PI/16),y,z+r*Math.cos(i*Math.PI/16)];
    for (let i=0; i<32; i++) {
      quad(ring(i,cy),ring(i+1,cy),ring(i+1,by),ring(i,by));
      vertices.push(cx,cy,z, ...ring(i,cy), ...ring(i+1,cy));
    }
  }

  plane(0,0,1600,900,far);
  plane(0,seam,1600,900-seam,far,near);
  if (left) side(left,0,far,far*0.44);
  if (right<1600) side(right,1600,far,far*0.44);
  switch (name) {
    case 'gym':
      plane(0,0,1600,134,2.6,far);
      box(1216,184,263,418,6.86,.12); // recessed exit frame
      box(908,218,259,215,6.91,.07);
      box(181,0,39,859,2.12,.18); // uprights and bench
      box(454,70,19,487,3.42,.12);
      box(213,574,272,51,2.68,.57);
      box(498,564,133,103,3.15,.16);
      box(530,678,163,52,2.94,.24);
      cylinder(1500,507,597,20,6.25);
      break;
    case 'office':
      box(289,126,852,430,4.8,.06);
      box(0,228,136,325,2.5,.61);
      plane(0,644,1600,160,2.52,1.54); // desk top and front edge
      box(0,804,1600,38,1.53,.3);
      box(1222,403,267,178,2.4,.08);
      box(88,657,220,92,1.84,.17);
      box(348,618,126,78,2.03,.12);
      cylinder(1068,605,704,33,1.96);
      break;
    case 'store':
      plane(0,674,1272,226,3.4,1.21);
      side(1274,1600,4,2.6);
      cylinder(1167,649,821,62,1.26);
      cylinder(1314,675,866,63,1.16);
      break;
    case 'river':
      box(871,223,370,335,9,.8);
      box(140,0,163,446,4.2,.15);
      plane(0,665,688,235,2.55,1.23);
      break;
    case 'restaurant':
      plane(0,489,1600,411,2.52,1.04);
      cylinder(1331,327,652,58,1.66);
      cylinder(842,0,347,112,2.24);
      break;
    case 'motel':
      for (let i=0; i<7; i++) {
        const y=330+62*i;
        const z=5.3-i*.43;
        plane(337,y,731,35,z,z-.39);
        plane(337,y+35,731,27,z-.39);
      }
      box(1300,269,274,207,2.3,.075);
      break;
    case 'training':
      box(309,524,548,206,7,1.55);
      box(1365,0,235,900,4,1.5);
      break;
    case 'bookshop':
      plane(400,493,727,190,3.18,2.36);
      box(0,65,184,653,2.26,.35);
      break;
    case 'bookstore':
      plane(0,624,691,276,2.39,1.24);
      box(89,543,284,143,1.87,.27);
      break;
    case 'interview':
      if (opts.warm) plane(391,675,854,225,2.3,1.15);
      else plane(290,513,1097,262,3.03,1.55);
      break;
    case 'car':
      plane(0,442,1600,458,1.62,.86);
      box(726,383,257,125,1.38,.04);
      break;
    case 'rainStation':
      cylinder(276,0,785,12,2.94); // street light
      box(217,250,16,503,3.5,.06);
      plane(306,187,539,81,5.3,3.1);
      box(378,526,350,93,4.1,.08);
      plane(396,615,421,25,4.02,3.45);
      box(572,541,110,85,3.68,.20); // bag on bench
      break;
    case 'printshop': box(0,259,528,501,2.5,.87); break;
    case 'eunha': plane(0,543,625,357,3.2,1.4); break;
    case 'broker': plane(247,636,605,264,3.04,1.42); break;
    case 'home': box(0,443,564,389,2.3,.75); break;
  }
  return new Float32Array(vertices);
}
