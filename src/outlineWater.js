import {rasterOutline} from './mapCollision.js';
import {computeModulePlacements,drawModulePlacements} from './outline2d.js';
import {computeTilePlacements,drawTilePlacements} from './outlineTile.js';

// A map saved before water pieces could carry a material stores `waterZones` as bare
// loop arrays (Array<loops>); newer saves use Array<{loops,material}>. Accept either, so an
// older project's water keeps blocking movement and rendering instead of crashing.
export function waterZoneLoops(zone){return Array.isArray(zone)?zone:zone?.loops;}

export function waterZonesFromPieces(pieces){
 return pieces.filter(piece=>piece.operation==='water').map(piece=>({loops:piece.loops,material:piece.material}));
}

export function hillZonesFromPieces(pieces){
 return pieces.filter(piece=>piece.operation==='hill').map(piece=>piece.loops);
}

export const hillHeight=value=>Math.max(1,Math.min(48,Number(value)||4));
export function hillRegionsFromPieces(pieces){
 return pieces.filter(piece=>piece.operation==='hill').map(piece=>({loops:piece.loops,height:hillHeight(piece.height),material:piece.material}));
}

// A chosen material is stored as a name only (never as a resolved sprite — a copy of a
// map.cfg.outline.wallModules entry never carries sheetData, the same way a wall's own
// wallMaterial/wallModules never do until outlineWallImage() resolves them against the
// live `sheets` at draw time). Mirror that here instead of storing resolved modules on pieces.
function resolveMaterialModules(material,wallModules,sheets){
 if(!material)return [];
 return (wallModules||[]).filter(module=>module.sheet===material)
  .map(module=>({...module,sheetData:(sheets||[]).find(sheet=>sheet?.name===module.sheet)}))
  .filter(module=>module.sheetData?.img);
}

export function elevationWalkMask(pieces,w,h){
 return rasterWater((pieces||[]).filter(piece=>piece.elevation>0||['stair','trail'].includes(piece.operation)).map(piece=>piece.loops),w,h);
}

export function elevationAt(pieces,x,y,hillRegions=[]){
 let height=0;
 for(const piece of pieces||[]){
  if(!piece.elevation||!pointInRegions([x,y],[piece.loops]))continue;
  if(piece.route){
   const [[ax,ay],[bx,by]]=piece.route,dx=bx-ax,dy=by-ay;
   const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));
   const target=hillRegions.find(region=>pointInRegions(piece.route[1],[region.loops]));
   const targetEndHeight=target?hillHeightAtPoint(target,piece.route[1]):0;
   if(target&&targetEndHeight>0)height=Math.max(height,hillHeightAtPoint(target,[ax+dx*t,ay+dy*t])/targetEndHeight*piece.elevation);
   else height=Math.max(height,t*piece.elevation);
  }else height=Math.max(height,piece.elevation);
 }
 return height;
}

// The height at any point on a hill's own slope, following the same per-loop
// contour-shrink factors `hillContours` uses to draw it (so a stair's own
// height-at-t can match the real slope instead of climbing linearly).
export function hillHeightAtPoint(region,point){
 const H=hillHeight(region.height),loops=region.loops;
 const loopIndex=loops.findIndex(loop=>insideLoop(point,loop));
 if(loopIndex<0)return 0;
 const loop=loops[loopIndex];
 const centroid=[loop.reduce((n,p)=>n+p[0],0)/loop.length,loop.reduce((n,p)=>n+p[1],0)/loop.length];
 const dx0=point[0]-centroid[0],dy0=point[1]-centroid[1],P=Math.hypot(dx0,dy0);
 if(P<1e-9)return H;
 const dirX=dx0/P,dirY=dy0/P;
 let B=Infinity;
 for(let i=0;i<loop.length;i++){
  const a=loop[i],b=loop[(i+1)%loop.length];
  const ex=b[0]-a[0],ey=b[1]-a[1];
  const rx=a[0]-centroid[0],ry=a[1]-centroid[1];
  const denom=ex*dirY-ey*dirX;
  if(Math.abs(denom)<1e-12)continue;
  const s=(ex*ry-ey*rx)/denom,u=(dirX*ry-dirY*rx)/denom;
  // Only a crossing beyond the point itself (s>=P) is the boundary this point is measured
  // against — a nearer crossing (s<P) exists only for concave loops, where the ray re-enters
  // after clipping a notch, and would otherwise understate how far out the point really is.
  if(s>=P-1e-9&&u>=-1e-9&&u<=1+1e-9&&s<B)B=s;
 }
 if(!Number.isFinite(B)||B<=0)return H;
 const ratio=Math.max(0,Math.min(1,P/B));
 const peak=Math.max(0,Math.min(1,(H-4)/44));
 const holes=loops.map((other,i)=>loops.reduce((count,sibling,j)=>count+(i!==j&&insideLoop(other[0],sibling)?1:0),0)%2===1);
 const scaleAt=scale=>holes[loopIndex]?(2-scale)*(1-peak)+scale*peak:scale;
 const r1=scaleAt(.88-.52*peak),r2=scaleAt(.72-.712*peak);
 if(ratio<=r2)return H;
 if(ratio>=1)return 0;
 if(ratio>=r1)return (1-ratio)/(1-r1)*(.48*H);
 return .48*H+(r1-ratio)/(r1-r2)*(H-.48*H);
}

export function piecesOnRegion(region,pieces){
 return (pieces||[]).filter(piece=>['stair','trail'].includes(piece.operation)&&piece.route&&pointInRegions(piece.route[1],[region.loops]));
}

// A single click on a hill chooses the nearest shoreline as the lower landing.
// The clicked point is the upper landing; height comes from that hill.
export function autoHillRoute(regions,point,width=3,bounds=null){
 const region=(regions||[]).find(item=>pointInRegions(point,[item.loops]));
 if(!region)return null;
 let nearest=null,dist=Infinity;
 for(const loop of region.loops)for(let i=0;i<loop.length;i++){
  const a=loop[i],b=loop[(i+1)%loop.length],dx=b[0]-a[0],dy=b[1]-a[1];
  const t=Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dy)/(dx*dx+dy*dy||1)));
  const edge=[a[0]+dx*t,a[1]+dy*t],d=Math.hypot(point[0]-edge[0],point[1]-edge[1]);
  if(d<dist){dist=d;nearest={edge,a,b,loop};}
 }
 if(!nearest)return null;
 let vx=point[0]-nearest.edge[0],vy=point[1]-nearest.edge[1];
 if(Math.hypot(vx,vy)<.1){
  const center=nearest.loop.reduce(([x,y],q)=>[x+q[0]/nearest.loop.length,y+q[1]/nearest.loop.length],[0,0]);
  vx=center[0]-nearest.edge[0];vy=center[1]-nearest.edge[1];
 }
 const length=Math.hypot(vx,vy)||1;vx/=length;vy/=length;
 const distance=Math.max(1.5,Math.min(4,width));
 let start=[nearest.edge[0]-vx*distance,nearest.edge[1]-vy*distance];
 if(bounds)start=[Math.max(0,Math.min(bounds[0],start[0])),Math.max(0,Math.min(bounds[1],start[1]))];
 if(pointInRegions(start,[region.loops])){
  const dx=nearest.b[0]-nearest.a[0],dy=nearest.b[1]-nearest.a[1],l=Math.hypot(dx,dy)||1;
  const normal=[-dy/l,dx/l];
  const q=[nearest.edge[0]+normal[0]*distance,nearest.edge[1]+normal[1]*distance];
  start=pointInRegions(q,[region.loops])?[nearest.edge[0]-normal[0]*distance,nearest.edge[1]-normal[1]*distance]:q;
  if(bounds)start=[Math.max(0,Math.min(bounds[0],start[0])),Math.max(0,Math.min(bounds[1],start[1]))];
 }
 return {start,end:[...point],height:hillHeight(region.height),region};
}

export function drawElevationPiece(ctx,piece,project,unit,hillRegions=[],sheets=[],wallModules=[]){
 if(!piece?.loops?.length||!unit)return;
 const h=Math.max(0,Math.min(48,+piece.elevation||0))*unit;
 ctx.save();
 if(piece.route&&['stair','trail'].includes(piece.operation)){
  const [a,b]=piece.route,dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;
  const width=Math.max(1,Math.min(32,+piece.width||3));
  const nx=-dy/len*width/2,ny=dx/len*width/2,count=piece.operation==='stair'?Math.max(8,Math.ceil(len*2)):Math.max(16,Math.ceil(len*3));
  const target=hillRegions.find(region=>pointInRegions(b,[region.loops]));
  // Follow the hill's real slope SHAPE, but still always reach exactly the piece's own
  // configured elevation at its own endpoint — a stair deliberately set to stop partway up
  // a taller hill must stop there, not get pulled up to the hill's full height.
  const targetEndHeight=target?hillHeightAtPoint(target,b):0;
  const rawHeightAt=v=>{
   if(!target)return v*(piece.elevation||0);
   if(!(targetEndHeight>0))return 0;
   return hillHeightAtPoint(target,[a[0]+dx*v,a[1]+dy*v])/targetEndHeight*(piece.elevation||0);
  };
  const zAt=v=>{
   const raw=rawHeightAt(v);
   if(piece.operation!=='stair'||!(piece.elevation>0))return raw*unit;
   return Math.floor(raw/piece.elevation*count)/count*h;
  };
  for(let i=0;i<count;i++){
   const t=i/count,u=(i+1)/count,z0=zAt(t),z1=zAt(u);
   const corner=(v,side,z)=>{const p=project(a[0]+dx*v+nx*side,a[1]+dy*v+ny*side);return [p[0],p[1]-z];};
   const quad=[corner(t,-1,z0),corner(t,1,z0),corner(u,1,z1),corner(u,-1,z1)];
   ctx.beginPath();ctx.moveTo(...quad[0]);for(const p of quad.slice(1))ctx.lineTo(...p);ctx.closePath();
   ctx.fillStyle=piece.operation==='stair'?(i%2?'#c9b69a':'#e4d1ae'):(i%3?'#a59a72':'#b8a882');ctx.fill();
   ctx.strokeStyle=piece.operation==='stair'?'#695d4a':'#777057';ctx.lineWidth=piece.operation==='stair'?1:.35;ctx.stroke();
  }
  const resolvedModules=resolveMaterialModules(piece.material,wallModules,sheets);
  if(resolvedModules.length){
   const placements=computeModulePlacements({a,b,phase:0,thickness:width,inward:[0,0],heightUnits:piece.elevation||0},resolvedModules);
   drawModulePlacements(ctx,project,unit,placements,resolvedModules);
  }
 }else{
  ctx.beginPath();for(const loop of piece.loops){if(!loop.length)continue;const first=project(...loop[0]);ctx.moveTo(first[0],first[1]-h);
   for(const point of loop.slice(1)){const p=project(...point);ctx.lineTo(p[0],p[1]-h);}ctx.closePath();}
  ctx.fillStyle='#b9af94';ctx.fill('evenodd');ctx.strokeStyle='#e2d4ad';ctx.lineWidth=1.4;ctx.stroke();
 }
 ctx.restore();
}

export function rasterWater(zones,w,h){
 const water=new Uint8Array(w*h);
 for(const loops of zones||[]){
  const mask=rasterOutline(loops,w,h);
  for(let i=0;i<water.length;i++)if(mask[i])water[i]=1;
 }
 return water;
}

// The tile mask is for pathfinding; the debug overlay must use the authored contours.
export function collisionOverlayMask(outline,w,h){
 const water=rasterWater(outline?.waterZones?.map(waterZoneLoops),w,h);
 const hills=rasterWater(outline?.hillZones||outline?.hillRegions?.map(region=>region.loops),w,h);
 return water.map((value,i)=>value||hills[i]?1:0);
}

export function drawRegionCollision(ctx,zones,project){
 if(!zones?.length)return;
 ctx.save();ctx.fillStyle='rgba(255,40,40,.42)';ctx.strokeStyle='#ff8a8a';ctx.lineWidth=1;
 for(const loops of zones){
  ctx.beginPath();
  for(const loop of loops){
   if(!loop.length)continue;
   ctx.moveTo(...project(...loop[0]));
   for(const point of loop.slice(1))ctx.lineTo(...project(...point));
   ctx.closePath();
  }
  ctx.fill('evenodd');ctx.stroke();
 }
 ctx.restore();
}

export function drawHillCollision(ctx,zones,elevationPieces,project){
 if(!zones?.length)return;
 const walk=(elevationPieces||[]).filter(piece=>piece.elevation>0||['stair','trail'].includes(piece.operation));
 if(!walk.length){drawRegionCollision(ctx,zones,project);return;}
 ctx.save();ctx.beginPath();
 for(const loops of zones)for(const loop of loops){if(!loop.length)continue;ctx.moveTo(...project(...loop[0]));for(const point of loop.slice(1))ctx.lineTo(...project(...point));ctx.closePath();}
 ctx.clip('evenodd');
 ctx.beginPath();ctx.rect(0,0,ctx.canvas.width,ctx.canvas.height);
 for(const piece of walk)for(const loop of piece.loops){if(!loop.length)continue;ctx.moveTo(...project(...loop[0]));for(const point of loop.slice(1))ctx.lineTo(...project(...point));ctx.closePath();}
 ctx.clip('evenodd');drawRegionCollision(ctx,zones,project);ctx.restore();
}

export function fullCollisionTile(floor,x,y){
 if(!floor)return true;
 return [[.01,.01],[.99,.01],[.99,.99],[.01,.99]].every(([dx,dy])=>floor.fits(x+dx,y+dy,0));
}

export function drawOutlineWater(ctx,zones,project,unit,sheets=[]){
 if(!zones?.length)return;
 ctx.save();
 for(const zone of zones){
  const loops=waterZoneLoops(zone);
  if(!loops)continue;
  ctx.beginPath();
  for(const loop of loops){
   if(!loop.length)continue;
   ctx.moveTo(...project(...loop[0]));
   for(const point of loop.slice(1))ctx.lineTo(...project(...point));
   ctx.closePath();
  }
  ctx.fillStyle='#287b9c';ctx.fill('evenodd');
  ctx.strokeStyle='#9bc8c0';ctx.lineWidth=1.5;ctx.stroke();
  const tile=zone.material&&unit?sheets.find(sheet=>sheet?.name===zone.material&&sheet.img):null;
  if(tile){
   ctx.save();ctx.clip('evenodd');
   drawTilePlacements(ctx,project,unit,computeTilePlacements(loops),tile);
   ctx.restore();
  }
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

function insideLoop([x,y],loop){
 let inside=false;
 for(let i=0,j=loop.length-1;i<loop.length;j=i++){
  const a=loop[i],b=loop[j];
  if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }
 return inside;
}

export function pointInRegions(point,zones){
 return (zones||[]).some(loops=>loops.reduce((inside,loop)=>inside!==insideLoop(point,loop),false));
}

export function hillCoversWall(wall,zones){
 const x=(wall.a[0]+wall.b[0])/2,y=(wall.a[1]+wall.b[1])/2;
 const [nx,ny]=wall.inward||[0,0];
 return [0,.2,.5,.8,1].some(t=>{
  const p=[wall.a[0]+(wall.b[0]-wall.a[0])*t,wall.a[1]+(wall.b[1]-wall.a[1])*t];
  return pointInRegions(p,zones)||pointInRegions([p[0]+nx*.12,p[1]+ny*.12],zones)||pointInRegions([p[0]-nx*.12,p[1]-ny*.12],zones);
 });
}

// Round each corner without changing the contour topology or its holes.
export function roundedHillLoop(loop){
 if(loop.length<3)return loop;
 const result=[];
 for(let i=0;i<loop.length;i++){
  const prev=loop[(i+loop.length-1)%loop.length],p=loop[i],next=loop[(i+1)%loop.length];
  const start=[p[0]*.75+prev[0]*.25,p[1]*.75+prev[1]*.25];
  const end=[p[0]*.75+next[0]*.25,p[1]*.75+next[1]*.25];
  for(let n=0;n<4;n++){
   const t=n/4,u=1-t;
   result.push([u*u*start[0]+2*u*t*p[0]+t*t*end[0],u*u*start[1]+2*u*t*p[1]+t*t*end[1]]);
  }
 }
 return result;
}

// Preserve the footprint; higher contours retreat toward the centre to form a slope.
export function hillContours(loops,height=4){
 const peak=Math.max(0,Math.min(1,(hillHeight(height)-4)/44));
 const holes=loops.map((loop,i)=>loops.reduce((count,other,j)=>count+(i!==j&&insideLoop(loop[0],other)?1:0),0)%2===1);
 return [1,.88-.52*peak,.72-.712*peak].map(scale=>loops.map((loop,i)=>{
  const cx=loop.reduce((n,p)=>n+p[0],0)/loop.length,cy=loop.reduce((n,p)=>n+p[1],0)/loop.length;
  const factor=holes[i]?(2-scale)*(1-peak)+scale*peak:scale;
  return loop.map(([x,y])=>[cx+(x-cx)*factor,cy+(y-cy)*factor]);
 }));
}

export function drawRaisedHills(ctx,regions,project,unit,elevationPieces=[],sheets=[],wallModules=[]){
 if(!regions?.length||!unit)return;
 ctx.save();
 // Clip out a cutout piece's footprint at a given screen-space z-offset, matching whichever
 // level's quads are about to be drawn (the footprint itself has no height, but the pixels it
 // must exclude move up the screen exactly as far as that level's own quads do).
 const clipExcluding=(cutouts,contourLoops,zOffset)=>{
  if(!cutouts.length)return false;
  ctx.save();
  ctx.beginPath();
  for(const loop of contourLoops){
   if(!loop.length)continue;
   const first=project(...loop[0]);ctx.moveTo(first[0],first[1]-zOffset);
   for(const point of loop.slice(1)){const p=project(...point);ctx.lineTo(p[0],p[1]-zOffset);}
   ctx.closePath();
  }
  for(const piece of cutouts)for(const loop of piece.loops){
   if(!loop.length)continue;
   const first=project(...loop[0]);ctx.moveTo(first[0],first[1]-zOffset);
   for(const point of loop.slice(1)){const p=project(...point);ctx.lineTo(p[0],p[1]-zOffset);}
   ctx.closePath();
  }
  ctx.clip('evenodd');
  return true;
 };
 for(const region of regions){
  const contours=hillContours(region.loops.map(roundedHillLoop),region.height),height=hillHeight(region.height)*unit;
  const elevations=[0,.48,1];
  const cutouts=piecesOnRegion(region,elevationPieces);
  const resolvedModules=resolveMaterialModules(region.material,wallModules,sheets);
  const flatTile=!resolvedModules.length&&region.material?sheets.find(sheet=>sheet?.name===region.material&&sheet.img):null;
  ctx.save();
  const clipped0=clipExcluding(cutouts,contours[0],0);
  // An opaque footprint keeps water and the background from showing between slope facets.
  ctx.beginPath();
  for(const loop of contours[0]){
   if(!loop.length)continue;
   ctx.moveTo(...project(...loop[0]));
   for(const point of loop.slice(1))ctx.lineTo(...project(...point));
   ctx.closePath();
  }
  ctx.fillStyle='#4d563c';ctx.fill('evenodd');
  if(flatTile){ctx.save();ctx.clip('evenodd');drawTilePlacements(ctx,project,unit,computeTilePlacements(contours[0]),flatTile);ctx.restore();}
  if(clipped0)ctx.restore();
  for(let level=0;level<2;level++){
   const faces=[];
   for(let ring=0;ring<contours[level].length;ring++){
    const lower=contours[level][ring],upper=contours[level+1][ring];
    let phase=0;
    for(let i=0;i<lower.length;i++){
     const j=(i+1)%lower.length;
     const a=project(...lower[i]),b=project(...lower[j]),c=project(...upper[j]),d=project(...upper[i]);
     const shade=Math.max(-.12,Math.min(.12,(b[0]-a[0])/(Math.hypot(b[0]-a[0],b[1]-a[1])||1)*.12));
     const segLength=Math.hypot(lower[j][0]-lower[i][0],lower[j][1]-lower[i][1]);
     faces.push({a,b,c,d,depth:(a[1]+b[1])/2,shade,worldA:lower[i],worldB:lower[j],phase});
     phase+=segLength;
    }
   }
   faces.sort((a,b)=>a.depth-b.depth);
   const heightUnits=(elevations[level+1]-elevations[level])*hillHeight(region.height);
   const clippedFace=clipExcluding(cutouts,contours[0],height*elevations[level]);
   for(const {a,b,c,d,shade,worldA,worldB,phase} of faces){
    ctx.beginPath();ctx.moveTo(a[0],a[1]-height*elevations[level]);
    ctx.lineTo(b[0],b[1]-height*elevations[level]);
    ctx.lineTo(c[0],c[1]-height*elevations[level+1]);
    ctx.lineTo(d[0],d[1]-height*elevations[level+1]);ctx.closePath();
    const light=Math.round((level?40:34)+shade*45);
    ctx.fillStyle=`hsl(73 17% ${light}%)`;ctx.fill();
    ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.8;ctx.stroke();
    if(resolvedModules.length){
     const placements=computeModulePlacements({a:worldA,b:worldB,phase,thickness:0,inward:[0,0],heightUnits},resolvedModules);
     drawModulePlacements(ctx,project,unit,placements,resolvedModules);
    }
   }
   if(clippedFace)ctx.restore();
   const upperLevel=level+1;
   const clippedUpper=clipExcluding(cutouts,contours[0],height*elevations[upperLevel]);
   ctx.beginPath();
   for(const loop of contours[upperLevel]){
    if(!loop.length)continue;
    const first=project(...loop[0]);ctx.moveTo(first[0],first[1]-height*elevations[upperLevel]);
    for(const point of loop.slice(1)){
     const p=project(...point);ctx.lineTo(p[0],p[1]-height*elevations[upperLevel]);
    }
    ctx.closePath();
   }
   ctx.fillStyle=upperLevel===1?'#768065':'#89937a';ctx.fill('evenodd');
   ctx.strokeStyle=upperLevel===1?'#aab091':'#c5c7a5';ctx.lineWidth=1.2;ctx.stroke();
   if(flatTile&&upperLevel===2){
    ctx.save();ctx.clip('evenodd');
    drawTilePlacements(ctx,(x,y)=>{const p=project(x,y);return [p[0],p[1]-height*elevations[upperLevel]];},unit,computeTilePlacements(contours[upperLevel]),flatTile);
    ctx.restore();
   }
   if(clippedUpper)ctx.restore();
  }
  ctx.restore();
 }
 ctx.restore();
}
