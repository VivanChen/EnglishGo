import { WIDTH, HEIGHT } from './portfolioLayout.js';

// Draw the cover art once per edition. Its PDF image is shared by every page.
export function essayPaper(style) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(WIDTH * 3);
  canvas.height = Math.round(HEIGHT * 3);
  const ctx = canvas.getContext('2d');
  ctx.scale(3, 3);
  ctx.fillStyle = style === 'flight' ? '#fffdf7' : '#ffffff';
  ctx.fillRect(0, 0, 596, 843);
  ctx.lineCap = ctx.lineJoin = 'round';
  function path(d, fill, stroke, thickness = 1) {
    const p = new Path2D(d);
    if (fill) { ctx.fillStyle = fill; ctx.fill(p); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = thickness; ctx.stroke(p); }
  }
  function circle(x, y, r, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const green = '#225849';
  path('M137 41 V55', null, style === 'flight' ? '#8bb4a6' : '#9ba9ae');
  if (style !== 'flight') {
    path('M52 28H543 M52 31H543', null, '#41505a', 0.65);
    return canvas;
  }
  // A folded paper plane, climbing past the sun.
  path('M0 0H596V118Q505 60 434 38T219 0Z', '#e3f3ed');
  circle(484, 84, 47, '#ffda80');
  path('M370 65c0-9 8-12 14-10 5-19 29-15 30 0 10-2 16 4 15 10Z', '#f0f6f3');
  path('M509 112q2-10 14-9c6-14 23-10 26 0 7-2 13 3 13 9Z', '#f0f6f3');
  ctx.setLineDash([3, 5]);
  path('M400 138C424 148 447 137 433 118C422 102 397 142 442 137Q459 135 478 110', null, '#368874', 1.8);
  ctx.setLineDash([]);
  path('M420 84L551 42 501 127 478 104Z', '#ffffff', green, 2);
  path('M420 84L551 42 472 99Z', '#d0f0e5', green, 1.7);
  path('M472 99L551 42 480 106 469 120Z', '#65c6aa', green, 1.7);
  path('M469 120L480 106 487 113Z', '#2a917b', green, 1.3);
  path('M416 28v10m-5-5h10 M552 125v10m-5-5h10', null, '#efad45', 1.8);
  // Rolling hills and a tiny cottage form the footer.
  path('M0 735Q50 700 133 749T325 747Q423 688 493 725T596 722V843H0Z', '#e4f2e8');
  path('M0 765Q82 740 150 762T330 763Q470 748 596 714V843H0Z', '#b7e2d3');
  path('M0 755Q111 695 291 767Q383 798 597 743V844H0Z', '#d3ebdb');
  path('M500 843Q390 797 271 792Q158 781 193 760Q122 784 271 804Q353 815 393 843Z', '#fff9e7');
  for (const [x, y, scale] of [[61,741,.9],[86,739,.65],[202,757,.56],[485,750,.8],[515,744,1.03],[546,741,.55]]) {
    ctx.save(); ctx.translate(x,y); ctx.scale(scale,scale);
    path('M0 -48 Q-22 -16 -12 -10 Q0 -4 12 -10 Q22 -16 0 -48Z', x % 2 ? '#388575' : '#68b296');
    path('M0 -28V0M0 -18l-6 -6', null, green, 1.6);
    ctx.restore();
  }
  path('M111 744V724L126 711 142 725V746Z', '#fff9dc', green, 1.2);
  path('M126 711L157 714 173 728 142 725Z', '#e99866', green, 1.2);
  path('M142 725L173 728V751L142 746Z', '#fff0c2', green, 1.2);
  path('M106 727L126 709 144 725', null, green, 2.5);
  path('M121 745V733H131V745 M151 733h7v7h-7Z', green);
  path('M336 724q5 -5 12 1q2 -7 9 -7 M365 709q5 -2 9 2q2 -6 7 -6', null, '#4b8875', 1.4);
  for (const [x,y] of [[35,768],[44,762],[227,778],[325,789],[345,784],[426,820],[481,773],[491,770],[564,815]]) {
    circle(x,y,2.4,'#fffdf2'); circle(x+5,y-3,1.6,'#e7b861');
  }
  return canvas;
}
