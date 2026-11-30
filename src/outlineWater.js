import {rasterOutline} from './mapCollision.js';

export function waterZonesFromPieces(pieces){
 return pieces.filter(piece=>piece.operation==='water').map(piece=>piece.loops);
}

export function hillZonesFromPieces(pieces){
 return pieces.filter(piece=>piece.operation==='hill').map(piece=>piece.loops);
}

export function rasterWater(zones,w,h){
 const water=new Uint8Array(w*h);
 for(const loops of zones||[]){
  const mask=rasterOutline(loops,w,h);
  for(let i=0;i<water.length;i++)if(mask[i])water[i]=1;
 }
 return water;
}

export function drawOutlineWater(ctx,zones,project){
 if(!zones?.length)return;
 ctx.save();
 for(const loops of zones){
  ctx.beginPath();
  for(const loop of loops){
   if(!loop.length)continue;
   ctx.moveTo(...project(...loop[0]));
   for(const point of loop.slice(1))ctx.lineTo(...project(...point));
   ctx.closePath();
  }
  ctx.fillStyle='#287b9c';ctx.fill('evenodd');
  ctx.strokeStyle='#9bc8c0';ctx.lineWidth=1.5;ctx.stroke();
 }
 ctx.restore();
}

export function drawOutlineHills(ctx,zones,project){
 if(!zones?.length)return;
 ctx.save();
 for(const loops of zones){
  ctx.beginPath();
  for(const loop of loops){
   if(!loop.length)continue;
   ctx.moveTo(...project(...loop[0]));
   for(const point of loop.slice(1))ctx.lineTo(...project(...point));
   ctx.closePath();
  }
  ctx.fillStyle='#718269';ctx.fill('evenodd');
  ctx.strokeStyle='#b6ba91';ctx.lineWidth=2;ctx.stroke();
 }
 ctx.restore();
}
