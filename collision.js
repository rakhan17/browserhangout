// const world = createWorld(await (await fetch('collision.json')).json());
// player = world.move(player.x, player.y, dx, dy, radius);
export function createWorld(data, cell = 400) {
  const grid = new Map();
  const add = (o, x1, y1, x2, y2) => {
    for (let i = Math.floor(x1 / cell); i <= Math.floor(x2 / cell); i++)
      for (let j = Math.floor(y1 / cell); j <= Math.floor(y2 / cell); j++) {
        const k = i + ',' + j;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(o);
      }
  };
  data.rects.forEach(o => {
    const m = o.a ? Math.hypot(o.w, o.h) / 2 : 0, cx = o.x + o.w / 2, cy = o.y + o.h / 2;
    add(o, m ? cx - m : o.x, m ? cy - m : o.y, m ? cx + m : o.x + o.w, m ? cy + m : o.y + o.h);
  });
  data.circles.forEach(o => add(o, o.x - o.r, o.y - o.r, o.x + o.r, o.y + o.r));

  function blocked(x, y, r) {
    if (x < r || y < r || x > data.width - r || y > data.height - r) return true;
    for (let i = Math.floor((x - r) / cell); i <= Math.floor((x + r) / cell); i++)
      for (let j = Math.floor((y - r) / cell); j <= Math.floor((y + r) / cell); j++)
        for (const o of grid.get(i + ',' + j) || []) {
          if (o.r !== undefined) {
            if (Math.hypot(x - o.x, y - o.y) < r + o.r) return true;
          } else {
            // putar titik ke sumbu lokal kotak (untuk rumah yang miring)
            const cx = o.x + o.w / 2, cy = o.y + o.h / 2, a = -(o.a || 0) * Math.PI / 180;
            const lx = (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a);
            const ly = (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a);
            const ex = Math.max(Math.abs(lx) - o.w / 2, 0), ey = Math.max(Math.abs(ly) - o.h / 2, 0);
            if (Math.hypot(ex, ey) < r) return true;
          }
        }
    return false;
  }

  // Dipecah jadi langkah kecil (anti tembus) dan per sumbu (bisa meluncur di tembok)
  function move(x, y, dx, dy, r = 20) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 8));
    for (let s = 0; s < steps; s++) {
      if (!blocked(x + dx / steps, y, r)) x += dx / steps;
      if (!blocked(x, y + dy / steps, r)) y += dy / steps;
    }
    return { x, y };
  }
  return { move, blocked, spawn: data.spawn };
}
