import { unzipSync } from 'fflate';
import pack from '../assets/kenney-dungeon-demo.zip';

// Kenney Dungeon Pack: the floor is a 256 x 128 isometric diamond inside
// a 256 x 512 transparent PNG. World positions refer to feet on that floor.
const SIZE = 10, TW = 172, TH = 86, SCALE = TW / 256;
const props = [
  { x: 2, y: 3, key: 'tableRoundChairs_E', radius: .35 },
  { x: 6, y: 2, key: 'woodenCrates_E', radius: .35 },
  { x: 3, y: 6, key: 'barrelsStacked_E', radius: .36 },
  { x: 7, y: 5, key: 'tableShortChairs_W', radius: .35 },
  { x: 6, y: 7, key: 'woodenPile_E', radius: .32 },
  { x: 8, y: 3, key: 'stoneColumn_E', radius: .3 },
];
const chests = [
  { x: 2, y: 7, open: false },
  { x: 5, y: 4, open: false },
  { x: 8, y: 7, open: false },
];
const blocked = new Set(props.map(p => `${p.x},${p.y}`));
const keyOf = (x, y) => `${x},${y}`;
const inBounds = (x, y) => x >= .25 && y >= .25 && x <= SIZE - 1.25 && y <= SIZE - 1.25;
const canStand = (x, y) => inBounds(x, y) && !props.some(p => Math.hypot(x - p.x, y - p.y) < p.radius + .19);

function pathTo(start, end) {
  const target = [Math.round(end.x), Math.round(end.y)];
  if (!inBounds(...target) || blocked.has(keyOf(...target))) return [];
  const origin = [Math.round(start.x), Math.round(start.y)];
  const queue = [{ x: origin[0], y: origin[1], score: 0 }], best = new Map([[keyOf(...origin), 0]]), parent = new Map();
  const dirs = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  while (queue.length) {
    queue.sort((a,b) => a.score - b.score);
    const now = queue.shift(), id = keyOf(now.x, now.y);
    if (id === keyOf(...target)) {
      const points = [];
      for (let at = id; at !== keyOf(...origin); at = parent.get(at)) {
        const [x,y] = at.split(',').map(Number); points.unshift({ x, y });
      }
      return points;
    }
    for (const [dx,dy] of dirs) {
      const x = now.x + dx, y = now.y + dy, next = keyOf(x,y), cost = best.get(id) + Math.hypot(dx,dy);
      if (!inBounds(x,y) || blocked.has(next) || (dx && dy && (blocked.has(keyOf(now.x+dx,now.y)) || blocked.has(keyOf(now.x,now.y+dy))))) continue;
      if (cost >= (best.get(next) ?? Infinity)) continue;
      best.set(next,cost); parent.set(next,id);
      queue.push({x,y,score:cost+Math.hypot(target[0]-x,target[1]-y)});
    }
  }
  return [];
}

let cache;
async function images() {
  if (cache) return cache;
  const files = unzipSync(pack), result = {};
  await Promise.all(Object.entries(files).filter(([name]) => name.endsWith('.png')).map(async ([name, bytes]) => {
    const image = new Image(), url = URL.createObjectURL(new Blob([bytes], { type:'image/png' }));
    try { image.src = url; await image.decode(); result[name.split('/').at(-1).slice(0,-4)] = image; }
    finally { URL.revokeObjectURL(url); }
  }));
  return cache = result;
}

export async function openKenneyGame() {
  if (document.querySelector('#kenney-game')) return;
  const dialog = document.createElement('div'); dialog.id = 'kenney-game';
  dialog.style.cssText = 'position:fixed;inset:0;z-index:3000;background:#221d18;color:white;font:15px system-ui;display:flex;flex-direction:column;touch-action:none';
  dialog.innerHTML = '<div style="display:flex;align-items:center;gap:12px;padding:8px 12px;background:#241d19"><strong>🏰 Sân đá Kenney · Chơi thử</strong><span id="kenney-count" style="margin-left:auto">Rương: 0/3</span><button id="kenney-exit" type="button">Đóng</button></div><canvas style="flex:1;width:100%;min-height:0;touch-action:none"></canvas><div style="padding:6px 12px;background:#241d19;display:flex;align-items:center;gap:12px"><span id="kenney-hint">WASD / mũi tên để đi · chạm sân để tự đi · đến sát rương để mở</span><button id="kenney-restart" type="button" style="margin-left:auto">Chơi lại</button></div><div id="kenney-pad" style="position:absolute;bottom:55px;left:15px;display:grid;grid-template-columns:repeat(3,42px);grid-template-rows:repeat(3,42px);gap:2px;opacity:.78"><button data-dir="up" style="grid-column:2">▲</button><button data-dir="left" style="grid-column:1;grid-row:2">◀</button><button data-dir="down" style="grid-column:2;grid-row:2">▼</button><button data-dir="right" style="grid-column:3;grid-row:2">▶</button></div>';
  document.body.append(dialog);
  const canvas = dialog.querySelector('canvas'), ctx = canvas.getContext('2d');
  const count = dialog.querySelector('#kenney-count'), hint = dialog.querySelector('#kenney-hint');
  let art, raf = 0, previous = 0, frame = 0, dir = 3, pickup = 0, won = false;
  const hero = { x: 4, y: 7 }, keys = new Set(), route = [];
  const world = (x,y) => ({x:(x-y)*TW/2,y:(x+y)*TH/2});
  const resize = () => { const dpr = Math.min(devicePixelRatio || 1,2); canvas.width = Math.round(canvas.clientWidth*dpr); canvas.height = Math.round(canvas.clientHeight*dpr); };
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();
  const stop = () => { cancelAnimationFrame(raf);ro.disconnect();document.removeEventListener('keydown',down,true);document.removeEventListener('keyup',up,true);dialog.remove(); };
  dialog.querySelector('#kenney-exit').onclick = stop;
  dialog.querySelector('#kenney-restart').onclick = () => { hero.x=4;hero.y=7;chests.forEach(c=>c.open=false);route.length=0;pickup=0;won=false;count.textContent='Rương: 0/3';hint.textContent='WASD / mũi tên để đi · chạm sân để tự đi · đến sát rương để mở'; };
  const down = e => { if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d','W','A','S','D','Escape'].includes(e.key)) { e.preventDefault();e.stopPropagation(); if(e.key==='Escape')stop();else {keys.add(e.key.toLowerCase());route.length=0;} } };
  const up = e => { keys.delete(e.key.toLowerCase()); };
  document.addEventListener('keydown',down,true);document.addEventListener('keyup',up,true);
  for (const button of dialog.querySelectorAll('[data-dir]')) {
    const k = button.dataset.dir;
    button.onpointerdown = e => {e.preventDefault();button.setPointerCapture(e.pointerId);keys.add(k);route.length=0;};
    button.onpointerup = button.onpointercancel = () => keys.delete(k);
  }
  canvas.onpointerdown = e => {
    const rect = canvas.getBoundingClientRect(), dpr = canvas.width/rect.width, cam = world(hero.x,hero.y);
    const zoom = Math.min(dpr,canvas.width/1250,canvas.height/700);
    const sx=((e.clientX-rect.left)*dpr-canvas.width/2)/zoom+cam.x;
    const sy=((e.clientY-rect.top)*dpr-canvas.height/2)/zoom+cam.y;
    const wx=(sx/(TW/2)+sy/(TH/2))/2, wy=(sy/(TH/2)-sx/(TW/2))/2;
    route.splice(0,route.length,...pathTo(hero,{x:wx,y:wy}));
  };
  try { art = await images(); } catch(e) { hint.textContent='Không tải được ảnh Kenney: '+e.message;return; }
  const draw = (name,x,y,scale) => { const image=art[name]; if(image)ctx.drawImage(image,x-128*scale,y-512*scale,256*scale,512*scale); };
  function tick(t) {
    const dt=Math.min((t-previous)/1000 || 0,.05);previous=t;frame+=dt;
    let sx=(keys.has('arrowright')||keys.has('d')||keys.has('right')?1:0)-(keys.has('arrowleft')||keys.has('a')||keys.has('left')?1:0);
    let sy=(keys.has('arrowdown')||keys.has('s')||keys.has('down')?1:0)-(keys.has('arrowup')||keys.has('w')||keys.has('up')?1:0);
    let mx=0,my=0;
    if(sx||sy){const len=Math.hypot(sx,sy);sx/=len;sy/=len;mx=sx+sy;my=sy-sx;route.length=0;}
    else if(route.length){const target=route[0],dx=target.x-hero.x,dy=target.y-hero.y,dist=Math.hypot(dx,dy);if(dist<.09)route.shift();else{mx=dx/dist;my=dy/dist;}}
    const moving=!!(mx||my);
    if(moving&&!won){const speed=2*dt/(Math.hypot(mx,my)||1),nx=hero.x+mx*speed,ny=hero.y+my*speed;
      if(canStand(nx,hero.y))hero.x=nx;if(canStand(hero.x,ny))hero.y=ny;
      const screen=world(mx,my);dir=(Math.round(Math.atan2(screen.y,screen.x)/(Math.PI/4))+1+8)%8;
    }
    pickup=Math.max(0,pickup-dt);
    for(const chest of chests)if(!chest.open&&Math.hypot(hero.x-chest.x,hero.y-chest.y)<.72){chest.open=true;pickup=.7;route.length=0;const done=chests.filter(c=>c.open).length;count.textContent=`Rương: ${done}/3`;if(done===3){won=true;hint.textContent='Bạn đã mở đủ 3 rương! Bấm Chơi lại để khám phá lần nữa.';}}
    const dpr=canvas.width/canvas.clientWidth, cam=world(hero.x,hero.y), k=Math.min(dpr,Math.min(canvas.width/1250,canvas.height/700));
    ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#d3b18e';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.setTransform(k,0,0,k,canvas.width/2-cam.x*k,canvas.height/2-cam.y*k);
    for(let sum=0;sum<=18;sum++)for(let x=0;x<SIZE;x++){const y=sum-x;if(y<0||y>=SIZE)continue;const p=world(x,y);draw((x*7+y*11)%13===0?'stoneTile_E':(x+3*y)%17===0?'stoneUneven_E':'stone_E',p.x,p.y,SCALE);}
    const objects=[];const add=(name,x,y,depth=x+y)=>objects.push({name,x,y,depth});
    for(let j=0;j<8;j++)add(j===3?'stoneWallRound_W':j===5?'stoneWallBroken_W':'stoneWall_W',0,j);
    for(let i=0;i<9;i++)add(i===4?'stoneWallArchway_E':i===7?'stoneWallWindow_E':'stoneWall_E',i,0);
    add('stoneWallCorner_E',0,0);add('stoneWallGateOpen_W',0,8);add('stoneWallBroken_N',8,0);
    for(const [name,x,y] of [['stoneWallStructure_E',3,3],['woodenSupports_W',6,1],['woodenSupportBeams_E',7,2],['woodenSupports_E',2,6],['stairs_E',5,3],['stairsCorner_S',6,3],['planksBroken_E',7,4],['barrel_W',4,5],['woodenCrate_E',2,8],['tableRoundChairs_N',7,6],['stoneWallHalf_E',9,4],['stoneWallBroken_W',7,9],['stoneWallHalf_N',9,8]])add(name,x,y);
    for(const p of props)add(p.key,p.x,p.y);
    for(const chest of chests)add(chest.open?'chestOpen_E':'chestClosed_E',chest.x,chest.y);
    objects.push({hero:true,x:hero.x,y:hero.y,depth:hero.x+hero.y});
    objects.sort((a,b)=>a.depth-b.depth);
    for(const o of objects){const p=world(o.x,o.y);if(o.hero){const state=pickup?'Pickup'+Math.min(9,Math.floor((.7-pickup)*14)):moving&&!won?'Run'+Math.floor(frame*12)%10:'Idle0';
        draw(`Male_${dir}_${state}`,p.x,p.y+54*SCALE*1.55,SCALE*1.55);}
      else draw(o.name,p.x,p.y,SCALE);}
    raf=requestAnimationFrame(tick);
  }
  raf=requestAnimationFrame(tick);
}
