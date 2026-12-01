import {rasterOutline} from './mapCollision.js';
import polygonClipping from 'polygon-clipping';

export function waterZonesFromPieces(pieces){
 return pieces.filter(piece=>piece.operation==='water').map(piece=>piece.loops);
}

export function hillZonesFromPieces(pieces){
 return pieces.filter(piece=>piece.operation==='hill').map(piece=>piece.loops);
}

export const hillHeight=value=>Math.max(1,Math.min(48,Number(value)||4));
export const terrainLayer=value=>Math.max(1,Math.min(64,Math.round(Number(value)||1)));
export function hillRegionsFromPieces(pieces){
 return pieces.filter(piece=>piece.operation==='hill').map(piece=>({id:piece.id,loops:piece.loops,height:hillHeight(piece.height),layer:terrainLayer(piece.layer||2)}));
}

export function elevationWalkMask(pieces,w,h){
 return rasterWater((pieces||[]).filter(piece=>piece.elevation>0||['stair','trail','bridge'].includes(piece.operation)).map(piece=>piece.loops),w,h);
}

export function elevationAt(pieces,x,y){
 let height=0;
 for(const piece of pieces||[]){
  if(!pointInRegions([x,y],[piece.loops]))continue;
  if(piece.route){
   const [[ax,ay],[bx,by]]=piece.route,dx=bx-ax,dy=by-ay;
   const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));
   const from=piece.startElevation||0,to=piece.endElevation??piece.elevation??0;
   height=Math.max(height,from+(to-from)*t);
  }else height=Math.max(height,piece.elevation);
 }
 return height;
}

export function layerAt(pieces,regions,x,y){
 let layer=1;
 for(const region of regions||[])if(pointInRegions([x,y],[region.loops]))layer=Math.max(layer,terrainLayer(region.layer||2));
 for(const piece of pieces||[])if(pointInRegions([x,y],[piece.loops]))layer=Math.max(layer,terrainLayer(piece.layer||1));
 return layer;
}

export function upperHillLanding(region,point){
 const top=hillContours(region.loops,region.height)[2];
 let best=null,distance=Infinity;
 for(const loop of top)for(let i=0;i<loop.length;i++){
  const a=loop[i],b=loop[(i+1)%loop.length],q=[(a[0]+b[0])/2,(a[1]+b[1])/2];
  const center=loop.reduce(([x,y],v)=>[x+v[0]/loop.length,y+v[1]/loop.length],[0,0]);
  const candidate=[q[0]*.99+center[0]*.01,q[1]*.99+center[1]*.01];
  if(!pointInRegions(candidate,[region.loops])||!pointInRegions(candidate,[top]))continue;
  const d=Math.hypot(candidate[0]-point[0],candidate[1]-point[1]);
  if(d<distance){best=candidate;distance=d;}
 }
 return best||point;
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
 return {start,end:upperHillLanding(region,point),height:hillHeight(region.height),region};
}

export function drawElevationPiece(ctx,piece,project,unit){
 if(!piece?.loops?.length||!unit)return;
 const h=Math.max(0,Math.min(48,+piece.elevation||0))*unit;
 ctx.save();
 if(piece.route&&['stair','trail','bridge'].includes(piece.operation)){
  const [a,b]=piece.route,dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;
  const width=Math.max(1,Math.min(32,+piece.width||3));
  const nx=-dy/len*width/2,ny=dx/len*width/2,count=piece.operation==='stair'?Math.max(8,Math.ceil(Math.max(len*2,(piece.endElevation||piece.elevation||0)-(piece.startElevation||0)))):Math.max(16,Math.ceil(len*3));
  const corner=(v,side,z)=>{const p=project(a[0]+dx*v+nx*side,a[1]+dy*v+ny*side);return [p[0],p[1]-z];};
  const face=(points,color,edge)=>{ctx.beginPath();ctx.moveTo(...points[0]);for(const point of points.slice(1))ctx.lineTo(...point);ctx.closePath();ctx.fillStyle=color;ctx.fill();if(edge){ctx.strokeStyle=edge;ctx.lineWidth=.8;ctx.stroke();}};
  for(let i=0;i<count;i++){
   const t=i/count,u=(i+1)/count,from=(piece.startElevation||0)*unit,to=(piece.endElevation??piece.elevation??0)*unit,z0=from+(to-from)*t,z1=from+(to-from)*u;
   if(piece.operation==='stair'){
    // Carved treads are level. The vertical riser belongs to the hillside,
    // while both exposed edges are the same rock as its cut slope.
    face([corner(t,-1,z0),corner(t,1,z0),corner(t,1,z1),corner(t,-1,z1)],'#3d4937');
    face([corner(t,-1,z0),corner(u,-1,z0),corner(u,-1,z1),corner(t,-1,z1)],'#566149');
    face([corner(t,1,z0),corner(u,1,z0),corner(u,1,z1),corner(t,1,z1)],'#4b5740');
    face([corner(t,-1,z1),corner(t,1,z1),corner(u,1,z1),corner(u,-1,z1)],i%3?'#7e896a':'#899477','#384535');
   }else{
    const quad=[corner(t,-1,z0),corner(t,1,z0),corner(u,1,z1),corner(u,-1,z1)];
    face(quad,piece.operation==='bridge'?(i%2?'#98734b':'#b18a59'):(i%3?'#757858':'#8b8964'),piece.operation==='bridge'?'#513d2d':'#49513c');
   }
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
 const water=rasterWater(outline?.waterZones,w,h);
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
  const factor=scale;
  return loop.map(([x,y])=>[cx+(x-cx)*factor,cy+(y-cy)*factor]);
 }));
}

export function hillCutPolygon(route,width,height,project,depth=Math.min(height*.16,12)){
 const [a,b]=route,dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)||1;
 const nx=-dy/length*width*.56,ny=dx/length*width*.56;
 const points=[];
 for(const [p,base] of [[a,0],[b,height]])for(const side of [-1,1])for(const z of [base-depth,base+depth]){
  const q=project(p[0]+nx*side,p[1]+ny*side);points.push([q[0],q[1]-z]);
 }
 points.sort((p,q)=>p[0]-q[0]||p[1]-q[1]);
 const cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
 const lower=[],upper=[];
 for(const p of points){while(lower.length>1&&cross(lower.at(-2),lower.at(-1),p)<=0)lower.pop();lower.push(p);}
 for(const p of [...points].reverse()){while(upper.length>1&&cross(upper.at(-2),upper.at(-1),p)<=0)upper.pop();upper.push(p);}
 return [...lower.slice(0,-1),...upper.slice(0,-1)];
}

export function drawRaisedHills(ctx,regions,project,unit,paths=[]){
 if(!regions?.length||!unit)return;
 ctx.save();
 for(const region of regions){
  const contours=hillContours(region.loops.map(roundedHillLoop),region.height),height=hillHeight(region.height)*unit;
  ctx.save();
  const cuts=paths.filter(p=>['stair','trail'].includes(p.operation)&&p.route&&(p.hillId===region.id||!p.hillId&&pointInRegions(p.route[1],[region.loops])));
  let excavated=null;
  if(cuts.length&&ctx.canvas&&ctx.rect&&ctx.clip){
   ctx.beginPath();ctx.rect(-100000,-100000,200000,200000);
   const polygons=cuts.map(cut=>[hillCutPolygon(cut.route,+cut.width||3,height,project,unit*2)]);
   excavated=polygonClipping.union(...polygons);
   for(const polygon of excavated)for(const ring of polygon){
    ctx.moveTo(...ring[0]);for(const p of ring.slice(1))ctx.lineTo(...p);ctx.closePath();
   }
   ctx.clip('evenodd');
  }
  const elevations=[0,.48,1];
  // An opaque footprint keeps water and the background from showing between slope facets.
  ctx.beginPath();
  for(const loop of contours[0]){
   if(!loop.length)continue;
   ctx.moveTo(...project(...loop[0]));
   for(const point of loop.slice(1))ctx.lineTo(...project(...point));
   ctx.closePath();
  }
  ctx.fillStyle='#4d563c';ctx.fill('evenodd');
  for(let level=0;level<2;level++){
   const faces=[];
   for(let ring=0;ring<contours[level].length;ring++){
    const lower=contours[level][ring],upper=contours[level+1][ring];
    for(let i=0;i<lower.length;i++){
     const j=(i+1)%lower.length;
     const a=project(...lower[i]),b=project(...lower[j]),c=project(...upper[j]),d=project(...upper[i]);
     const shade=Math.max(-.12,Math.min(.12,(b[0]-a[0])/(Math.hypot(b[0]-a[0],b[1]-a[1])||1)*.12));
     faces.push({a,b,c,d,depth:(a[1]+b[1])/2,shade});
    }
   }
   faces.sort((a,b)=>a.depth-b.depth);
   for(const {a,b,c,d,shade} of faces){
    ctx.beginPath();ctx.moveTo(a[0],a[1]-height*elevations[level]);
    ctx.lineTo(b[0],b[1]-height*elevations[level]);
    ctx.lineTo(c[0],c[1]-height*elevations[level+1]);
    ctx.lineTo(d[0],d[1]-height*elevations[level+1]);ctx.closePath();
    const light=Math.round((level?40:34)+shade*45);
    ctx.fillStyle=`hsl(73 17% ${light}%)`;ctx.fill();
    ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.8;ctx.stroke();
   }
   const upperLevel=level+1;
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
  }
  ctx.restore();
  if(excavated){
   ctx.beginPath();
   for(const polygon of excavated)for(const ring of polygon){
    ctx.moveTo(...ring[0]);for(const p of ring.slice(1))ctx.lineTo(...p);ctx.closePath();
   }
   ctx.fillStyle='#49543f';ctx.fill('evenodd');
  }
 }
 ctx.restore();
}
