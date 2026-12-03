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
export const bridgeMaterials=[['wood','Gỗ'],['stone','Đá'],['bamboo','Tre'],['iron','Sắt']];
export function bridgeHeightAt(piece,t){
 const from=+piece.startElevation||0,to=+(piece.endElevation??piece.elevation??0);
 return from+(to-from)*t+(t<=0||t>=1?0:(+piece.clearance||0)*Math.sin(Math.PI*t));
}
const bridgePalette={
 wood:{deck:'#b58b58',alternate:'#a77c4b',edge:'#63462c',beam:'#553a25',deep:'#403728',side:'#745338',post:'#684b30',cap:'#b59465'},
 stone:{deck:'#a9a59a',alternate:'#969489',edge:'#696a62',beam:'#666b66',deep:'#4a504e',side:'#82877f',post:'#71776f',cap:'#c6c5b7'},
 bamboo:{deck:'#c3b77b',alternate:'#a9a168',edge:'#6e6745',beam:'#696747',deep:'#424733',side:'#86855c',post:'#74764e',cap:'#d6c78e'},
 iron:{deck:'#7f9196',alternate:'#6b8088',edge:'#34454c',beam:'#37474e',deep:'#29373c',side:'#526b72',post:'#41575f',cap:'#a1b6ba'}
};
export function hillRegionsFromPieces(pieces){
 return pieces.filter(piece=>piece.operation==='hill').map(piece=>({id:piece.id,loops:piece.loops,height:hillHeight(piece.height),layer:terrainLayer(piece.layer||2)}));
}

const summitCache=new WeakMap();
function summitContours(region){
 let contours=summitCache.get(region);
 if(!contours){contours=hillContours(region.loops.map(roundedHillLoop),region.height);summitCache.set(region,contours);}
 return contours;
}
export function hillSummitZones(regions){
 return (regions||[]).flatMap(region=>{
  const top=summitContours(region)[2];
  // At the sharpest mountain setting the top collapses to a point.
  return top.some(loop=>Math.abs(loop.reduce((area,p,i)=>area+p[0]*loop[(i+1)%loop.length][1]-loop[(i+1)%loop.length][0]*p[1],0))/2>=4)?[top]:[];
 });
}

export function hillSummitMarkers(regions){
 return (regions||[]).map(region=>{
  const loops=summitContours(region)[2];
  const outer=loops.reduce((best,loop)=>loop.length>best.length?loop:best,[]);
  const center=outer.reduce(([x,y],p)=>[x+p[0]/outer.length,y+p[1]/outer.length],[0,0]);
  const point=pointInRegions(center,[loops])?center:outer[0];
  return {point,height:hillHeight(region.height),hillId:region.id,walkable:hillSummitZones([region]).length>0};
 });
}

export function drawSummitMarkers(ctx,regions,project,unit=0){
 const markers=hillSummitMarkers(regions);
 if(!markers.length)return;
 ctx.save();ctx.lineWidth=2.5;ctx.font='bold 12px system-ui';
 for(const [index,{point,height,walkable}] of markers.entries()){
  const contours=summitContours(regions[index])[2];
  ctx.beginPath();
  for(const loop of contours){
   for(let i=0;i<loop.length;i++){
    const [x,y0]=project(...loop[i]),y=y0-height*unit;
    if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);
   }
   ctx.closePath();
  }
  ctx.fillStyle='rgba(255,220,102,.14)';ctx.fill('evenodd');ctx.strokeStyle='#ffdc66';ctx.stroke();
  const [x,y0]=project(...point),y=y0-height*unit;
  if(!walkable){ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.stroke();}
  ctx.fillStyle='#fff1b5';ctx.fillText((walkable?'Mặt đỉnh ':'Đỉnh nhọn ')+height+' ô',x+10,y-9);
 }
 ctx.restore();
}

export function elevationWalkZones(pieces,hills=[]){
 const zones=(pieces||[]).filter(piece=>piece.elevation>0||['stair','trail','bridge','ridgeStair'].includes(piece.operation)).map(walkPieceLoops);
 for(const piece of pieces||[]){
  if(!['stair','trail'].includes(piece.operation)||!piece.route)continue;
  const [a,b]=piece.route,dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)||1;
  const extended=[[a[0]-dx/length*1.2,a[1]-dy/length*1.2],[b[0]+dx/length*.8,b[1]+dy/length*.8]];
  zones.push([hillCorridor(extended,Math.max(1,+piece.width||3))]);
 }
 return [...zones,...hillSummitZones(hills)];
}

export function walkPieceLoops(piece){
 return piece?.route&&['stair','trail','bridge','ridgeStair'].includes(piece.operation)
  ?[hillCorridor(piece.route,Math.max(1,+piece.width||3))]:piece?.loops||[];
}

export function walkApproachLoops(piece){
 if(!piece?.route||!['stair','trail'].includes(piece.operation))return walkPieceLoops(piece);
 const [a,b]=piece.route,dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;
 return [hillCorridor([[a[0]-dx/len,a[1]-dy/len],b],Math.max(1,+piece.width||3))];
}

// Only affects paint order. A sprite standing at the foot extends upward over
// the staircase even while its collision point is still on the ground.
export function stairFootForeground(pieces,x,y,angled=false){
 for(const piece of pieces||[]){
  if(!['stair','trail'].includes(piece.operation)||!piece.route)continue;
  const [a,b]=piece.route,dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)||1;
  const forward=((x-a[0])*dx+(y-a[1])*dy)/length;
  const sideways=Math.abs((x-a[0])*dy-(y-a[1])*dx)/length;
  const depth=([px,py])=>angled?py:px+py;
  if(depth(a)<=depth(b)||forward< -2.5||forward>0.35||
     sideways>Math.max(1,+piece.width||3)/2+0.35||depth([x,y])<depth(a)-0.3)continue;
  return Math.max(2,+piece.layer||2);
 }
 return 0;
}

// A ground actor whose feet are in front of the visible hill foot must be
// painted after the hill. Sorting only by the authored terrain layer hides
// the upper half of the sprite behind the entire hill silhouette.
export function foregroundHillLayer(regions,x,y,angled=false){
 let layer=0;
 const horizontal=(px,py)=>angled?px:px-py;
 const depth=(px,py)=>angled?py:px+py;
 const h=horizontal(x,y),d=depth(x,y);
 for(const region of regions||[]){
  if(pointInRegions([x,y],[region.loops]))continue;
  let front=-Infinity;
  for(const loop of region.loops||[])for(let i=0;i<loop.length;i++){
   const a=loop[i],b=loop[(i+1)%loop.length],ha=horizontal(...a),hb=horizontal(...b);
   if(h<Math.min(ha,hb)-1e-6||h>Math.max(ha,hb)+1e-6)continue;
   const t=Math.abs(hb-ha)<1e-8?1:Math.max(0,Math.min(1,(h-ha)/(hb-ha)));
   front=Math.max(front,depth(...a)+(depth(...b)-depth(...a))*t);
  }
  if(Number.isFinite(front)&&d>=front-.6&&d<=front+(angled?3:5))layer=Math.max(layer,terrainLayer(region.layer||2));
 }
 return layer;
}

export function elevationWalkMask(pieces,w,h,hills=[]){
 return rasterWater(elevationWalkZones(pieces,hills),w,h);
}

export function restoreElevationWalkBlocks(blocked,outline,w,h){
 const result=blocked.slice();
 const terrain=rasterWater([...(outline?.waterZones||[]),...(outline?.hillZones||outline?.hillRegions?.map(region=>region.loops)||[])],w,h);
 // The old tile mask is coarse. The continuous polygon boundary below decides
 // walkability, while other object collisions remain in their own zones.
 for(let i=0;i<result.length;i++)if(terrain[i])result[i]=0;
 return result;
}

export function terrainNavigation(outline){
 return {terrain:[...(outline?.waterZones||[]),...(outline?.hillZones||outline?.hillRegions?.map(region=>region.loops)||[])],walk:elevationWalkZones(outline?.elevationPieces,outline?.hillRegions)};
}

export function terrainFootprintFree(outline,x,y,r,navigation=terrainNavigation(outline)){
 const {terrain,walk}=navigation;
 if(!terrain.length)return true;
 const pass=(px,py)=>!pointInRegions([px,py],terrain)||pointInRegions([px,py],walk);
 if(!pass(x,y))return false;
 for(let i=0;i<16;i++){
  const angle=i*Math.PI/8;
  if(!pass(x+Math.cos(angle)*r,y+Math.sin(angle)*r))return false;
 }
 return true;
}

function stairSteps(piece){
 const [a,b]=piece.route||[[0,0],[0,0]];
 const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
 return Math.max(8,Math.ceil(Math.max(length*2,Math.abs((piece.endElevation||piece.elevation||0)-(piece.startElevation||0)))));
}

// The character's feet must use the same upper surface as the visible tread.
export function stairTreadElevation(piece,x,y,region=null){
 const [a,b]=piece.route,dx=b[0]-a[0],dy=b[1]-a[1];
 const t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));
 const end=t===0?0:Math.min(1,(Math.floor(t*stairSteps(piece))+1)/stairSteps(piece));
 const px=a[0]+dx*end,py=a[1]+dy*end;
 return region?hillSurfaceHeight(region,px,py):(piece.startElevation||0)+((piece.endElevation??piece.elevation??0)-(piece.startElevation||0))*end;
}

export function elevationAt(pieces,x,y,regions=[]){
 let height=0;
 for(const region of regions)if(pointInRegions([x,y],hillSummitZones([region])))height=Math.max(height,hillHeight(region.height));
 for(const piece of pieces||[]){
  if(!pointInRegions([x,y],[walkPieceLoops(piece)]))continue;
  if(piece.route){
   const region=['stair','trail'].includes(piece.operation)?regions.find(h=>h.id===piece.hillId)||regions.find(h=>pointInRegions(piece.route[1],[h.loops])):null;
   if(piece.operation==='stair'||piece.operation==='ridgeStair'){
    height=Math.max(height,stairTreadElevation(piece,x,y,region));continue;
   }
   if(region){
    const [[ax,ay],[bx,by]]=piece.route,dx=bx-ax,dy=by-ay;
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));
    height=Math.max(height,hillSurfaceHeight(region,ax+dx*t,ay+dy*t));continue;
   }
   const [[ax,ay],[bx,by]]=piece.route,dx=bx-ax,dy=by-ay;
   const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));
   const from=piece.startElevation||0,to=piece.endElevation??piece.elevation??0;
   height=Math.max(height,piece.operation==='bridge'?bridgeHeightAt(piece,t):from+(to-from)*t);
  }else height=Math.max(height,piece.elevation);
 }
 return height;
}

export function elevationStepAllowed(pieces,regions,fromX,fromY,toX,toY){
 const from=elevationAt(pieces,fromX,fromY,regions),to=elevationAt(pieces,toX,toY,regions);
 if(Math.abs(to-from)<=1.5)return true;
 // Steep but genuine stair risers are traversable along the same stair mesh.
 return (pieces||[]).some(piece=>['stair','ridgeStair'].includes(piece.operation)&&piece.route&&
  pointInRegions([fromX,fromY],[walkPieceLoops(piece)])&&pointInRegions([toX,toY],[walkPieceLoops(piece)]));
}

export function pickElevatedWalk(screenX,screenY,worldAt,project,unit,pieces=[],regions=[]){
 if(!unit)return null;
 const choices=[];
 const check=(height,loops)=>{
  const q=worldAt(screenX,screenY+height*unit);
  if(!pointInRegions([q.x,q.y],[loops]))return;
  const [px,py]=project(q.x,q.y);
  if(Math.hypot(px-screenX,py-height*unit-screenY)>2)return;
  choices.push({x:q.x,y:q.y,height});
 };
 for(const region of regions)for(const loops of hillSummitZones([region]))check(hillHeight(region.height),loops);
 for(const piece of pieces){
  const loops=walkPieceLoops(piece);
  if(!loops.length||!piece.elevation&&!['stair','trail','bridge','ridgeStair'].includes(piece.operation))continue;
  if(piece.route&&['stair','ridgeStair'].includes(piece.operation)){
   const [a,b]=piece.route,dx=b[0]-a[0],dy=b[1]-a[1],length2=dx*dx+dy*dy||1;
   const region=piece.operation==='stair'?regions.find(h=>h.id===piece.hillId)||regions.find(h=>pointInRegions(b,[h.loops])):null;
   const count=stairSteps(piece);
   for(let i=0;i<count;i++){
    const height=stairTreadElevation(piece,a[0]+dx*(i+.5)/count,a[1]+dy*(i+.5)/count,region);
    const q=worldAt(screenX,screenY+height*unit);
    const t=((q.x-a[0])*dx+(q.y-a[1])*dy)/length2;
    if(t<i/count-1e-4||t>(i+1)/count+1e-4||!pointInRegions([q.x,q.y],[loops]))continue;
    choices.push({x:q.x,y:q.y,height,piece});
   }
   continue;
  }
  if(piece.route&&piece.operation==='trail'){
   // Invert the same sloped quads used by drawElevationPiece. Iterating a
   // height against the floor projection can converge to a point beside the
   // visible trail, especially on a steep hillside.
   const [a,b]=piece.route,dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;
   const width=Math.max(1,Math.min(32,+piece.width||3));
   const nx=-dy/len*width/2,ny=dx/len*width/2;
   const region=regions.find(h=>h.id===piece.hillId)||regions.find(h=>pointInRegions(b,[h.loops]));
   const count=Math.max(16,Math.ceil(len*3));
   const world=(t,side)=>[a[0]+dx*t+nx*side,a[1]+dy*t+ny*side];
   const height=t=>region?hillSurfaceHeight(region,a[0]+dx*t,a[1]+dy*t):
    (+piece.startElevation||0)+((piece.endElevation??piece.elevation??0)-(+piece.startElevation||0))*t;
   for(let i=0;i<count;i++){
    const t=i/count,u=(i+1)/count,z0=height(t),z1=height(u);
    const vertices=[world(t,-1),world(t,1),world(u,1),world(u,-1)];
    const projected=vertices.map((p,j)=>{const q=project(...p);return [q[0],q[1]-(j<2?z0:z1)*unit];});
    for(const ids of [[0,1,2],[0,2,3]]){
     const weights=barycentric([screenX,screenY],...ids.map(j=>projected[j]));
     if(!weights)continue;
     const x=ids.reduce((sum,j,k)=>sum+vertices[j][0]*weights[k],0);
     const y=ids.reduce((sum,j,k)=>sum+vertices[j][1]*weights[k],0);
     if(!pointInRegions([x,y],[loops]))continue;
     choices.push({x,y,height:ids.reduce((sum,j,k)=>sum+(j<2?z0:z1)*weights[k],0),piece});
    }
   }
   continue;
  }
  let height=piece.operation==='bridge'?bridgeHeightAt(piece,.5):(+(piece.startElevation||0)+ +(piece.endElevation??piece.elevation??0))/2;
  for(let i=0;i<4;i++){
   const q=worldAt(screenX,screenY+height*unit);
   height=elevationAt([piece],q.x,q.y,regions);
  }
  check(height,loops);
 }
 // Routed surfaces are painted over the hillside and summit. If their screen
 // polygons overlap, use the surface the player actually sees and clicked.
 return choices.sort((a,b)=>Number(!!b.piece?.route)-Number(!!a.piece?.route)||b.height-a.height)[0]||null;
}

export function hillScreenOccludesGround(screenX,screenY,regions,project,unit){
 if(!unit)return false;
 for(const region of regions||[]){
  const contours=summitContours(region),height=hillHeight(region.height)*unit;
  for(let level=0;level<2;level++)for(let ring=0;ring<contours[level].length;ring++){
   const lower=contours[level][ring],upper=contours[level+1][ring];
   for(let i=0;i<lower.length;i++){
    const j=(i+1)%lower.length,z0=height*(level===0?0:.48),z1=height*(level===0?.48:1);
    const face=[...[[lower[i],z0],[lower[j],z0],[upper[j],z1],[upper[i],z1]].map(([p,z])=>{
     const [x,y]=project(...p);return [x,y-z];
    })];
    if(pointInRegions([screenX,screenY],[[face]]))return true;
   }
  }
  const summit=contours[2].map(loop=>loop.map(point=>{const [x,y]=project(...point);return [x,y-height];}));
  if(pointInRegions([screenX,screenY],[summit]))return true;
 }
 return false;
}

// A click belongs to the visible surface, not to its footprint on the floor.
export function pickPlanarWalk(screenX,screenY,worldAt,project,unit,pieces=[],regions=[]){
 const upper=pickElevatedWalk(screenX,screenY,worldAt,project,unit,pieces,regions);
 if(upper)return upper;
 const floor=worldAt(screenX,screenY);
 if(regions.some(region=>pointInRegions([floor.x,floor.y],[region.loops]))||
    hillScreenOccludesGround(screenX,screenY,regions,project,unit))return null;
 return floor;
}

export function layerAt(pieces,regions,x,y){
 let layer=1;
 for(const region of regions||[])if(pointInRegions([x,y],[region.loops]))layer=Math.max(layer,terrainLayer(region.layer||2));
 for(const piece of pieces||[]){
  if(pointInRegions([x,y],[walkApproachLoops(piece)]))layer=Math.max(layer,terrainLayer(piece.layer||1));
 }
 return layer;
}

export function upperHillLanding(region,point){
 const top=summitContours(region)[2];
 let best=null,distance=Infinity;
 for(const loop of top)for(let i=0;i<loop.length;i++){
  const a=loop[i],b=loop[(i+1)%loop.length],dx=b[0]-a[0],dy=b[1]-a[1];
  const t=Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dy)/(dx*dx+dy*dy||1)));
  const q=[a[0]+dx*t,a[1]+dy*t];
  const center=loop.reduce(([x,y],v)=>[x+v[0]/loop.length,y+v[1]/loop.length],[0,0]);
  const candidate=[q[0]*.96+center[0]*.04,q[1]*.96+center[1]*.04];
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
 // Keep the first tread at the foot of the hill; a long exterior landing
 // reads as a freestanding plank instead of a stair cut into the slope.
 const distance=.2;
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

export function drawElevationPiece(ctx,piece,project,unit,regions=[]){
 if(!piece?.loops?.length||!unit)return;
 const h=Math.max(0,Math.min(48,+piece.elevation||0))*unit;
 ctx.save();
 if(piece.route&&['stair','trail','bridge','ridgeStair'].includes(piece.operation)){
  const [a,b]=piece.route,dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;
  const width=Math.max(1,Math.min(32,+piece.width||3));
  const nx=-dy/len*width/2,ny=dx/len*width/2,count=['stair','ridgeStair'].includes(piece.operation)?stairSteps(piece):Math.max(16,Math.ceil(len*3));
  const region=['stair','trail'].includes(piece.operation)?regions.find(h=>h.id===piece.hillId)||regions.find(h=>pointInRegions(b,[h.loops])):null;
  const at=(v,side=0)=>[a[0]+dx*v+nx*side,a[1]+dy*v+ny*side];
  const contours=region?summitContours(region):null;
  const altitudeAt=(x,y)=>region?surfaceHeightAtContours(region,contours,x,y)*unit:0;
  const altitude=v=>region?altitudeAt(...at(v)):(piece.operation==='bridge'?bridgeHeightAt(piece,v):(+piece.startElevation||0)+((piece.endElevation??piece.elevation??0)-(+piece.startElevation||0))*v)*unit;
  const corner=(v,side,z)=>{const p=project(a[0]+dx*v+nx*side,a[1]+dy*v+ny*side);return [p[0],p[1]-z];};
  const face=(points,color,edge)=>{ctx.beginPath();ctx.moveTo(...points[0]);for(const point of points.slice(1))ctx.lineTo(...point);ctx.closePath();ctx.fillStyle=color;ctx.fill();if(edge){ctx.strokeStyle=edge;ctx.lineWidth=.8;ctx.stroke();}};
  if(piece.operation==='bridge'){
   const deck=v=>altitude(v),thickness=Math.max(3,unit*.32),rail=Math.max(18,unit*3.2);
   const material=bridgePalette[piece.material]||bridgePalette.wood;
   const panels=Math.max(6,Math.ceil(len/3)),posts=Math.max(2,Math.ceil(len/5));
   // A continuous load-bearing deck, two longitudinal girders and end abutments.
   for(const side of [-1,1])for(let i=0;i<panels;i++){
    const t=i/panels,u=(i+1)/panels;
    face([corner(t,side,deck(t)),corner(u,side,deck(u)),corner(u,side,deck(u)-thickness),corner(t,side,deck(t)-thickness)],material.beam,material.edge);
    face([corner(t,side*.78,deck(t)-thickness),corner(u,side*.78,deck(u)-thickness),corner(u,side*.78,deck(u)-thickness*1.55),corner(t,side*.78,deck(t)-thickness*1.55)],material.deep);
   }
   for(const v of [0,1])face([corner(v,-1,deck(v)),corner(v,1,deck(v)),corner(v,1,deck(v)-thickness*1.5),corner(v,-1,deck(v)-thickness*1.5)],material.side,material.edge);
   // Closely joined planks remain one walkable surface across the whole span.
   for(let i=0;i<panels;i++){
    const t=i/panels,u=(i+1)/panels;
    face([corner(t,-1,deck(t)),corner(t,1,deck(t)),corner(u,1,deck(u)),corner(u,-1,deck(u))],i%2?material.alternate:material.deck,material.edge);
   }
   // Continuous, opaque side parapets remain readable at the normal game zoom.
   for(const side of [-1,1]){
    for(let i=0;i<panels;i++){const t=i/panels,u=(i+1)/panels;
     face([corner(t,side,deck(t)),corner(u,side,deck(u)),corner(u,side,deck(u)+rail*.72),corner(t,side,deck(t)+rail*.72)],material.side,material.edge);
    }
    for(let i=0;i<=posts;i++){
     const v=i/posts,z=deck(v),w=Math.min(.13,1/posts/4);
     face([corner(Math.max(0,v-w),side,z),corner(Math.min(1,v+w),side,z),corner(Math.min(1,v+w),side,z+rail),corner(Math.max(0,v-w),side,z+rail)],material.post,material.edge);
    }
    for(const fraction of [.55,1]){
     for(let i=0;i<panels;i++){const t=i/panels,u=(i+1)/panels,z0=deck(t)+rail*fraction,z1=deck(u)+rail*fraction;
      face([corner(t,side,z0),corner(u,side,z1),corner(u,side,z1+Math.max(2,unit*.12)),corner(t,side,z0+Math.max(2,unit*.12))],fraction===1?material.cap:material.beam,material.edge);
     }
    }
   }
   ctx.restore();return;
  }
  for(let i=0;i<count;i++){
   const t=i/count,u=(i+1)/count,z0=altitude(t),z1=altitude(u);
   if(piece.operation==='stair'||piece.operation==='ridgeStair'){
    // The cut walls connect each level stone tread to the original hillside.
    if(region)for(const side of [-1,1]){
     const earth0=altitudeAt(...at(t,side)),earth1=altitudeAt(...at(u,side));
     face([corner(t,side,z1),corner(u,side,z1),corner(u,side,earth1),corner(t,side,earth0)],side<0?'#566149':'#4b5740');
    }
    face([corner(t,-1,z0),corner(t,1,z0),corner(t,1,z1),corner(t,-1,z1)],'#3d4937');
    if(!region){
     face([corner(t,-1,z0),corner(u,-1,z0),corner(u,-1,z1),corner(t,-1,z1)],'#566149');
     face([corner(t,1,z0),corner(u,1,z0),corner(u,1,z1),corner(t,1,z1)],'#4b5740');
    }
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

export function drawHillCollision(ctx,zones,elevationPieces,project,regions=[]){
 if(!zones?.length)return;
 const walk=elevationWalkZones(elevationPieces,regions);
 if(!walk.length){drawRegionCollision(ctx,zones,project);return;}
 ctx.save();ctx.beginPath();
 for(const loops of zones)for(const loop of loops){if(!loop.length)continue;ctx.moveTo(...project(...loop[0]));for(const point of loop.slice(1))ctx.lineTo(...project(...point));ctx.closePath();}
 ctx.clip('evenodd');
 ctx.beginPath();ctx.rect(0,0,ctx.canvas.width,ctx.canvas.height);
 const merged=polygonClipping.union(...walk.map(loops=>polygonClipping.xor(...loops.map(loop=>[loop]))));
 for(const polygon of merged)for(const loop of polygon){if(!loop.length)continue;ctx.moveTo(...project(...loop[0]));for(const point of loop.slice(1))ctx.lineTo(...project(...point));ctx.closePath();}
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

export function hillCorridor(route,width){
 const [a,b]=route,dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)||1;
 const nx=-dy/length*width/2,ny=dx/length*width/2;
 return [[a[0]+nx,a[1]+ny],[b[0]+nx,b[1]+ny],[b[0]-nx,b[1]-ny],[a[0]-nx,a[1]-ny]];
}

function barycentric(point,a,b,c){
 const denominator=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
 if(Math.abs(denominator)<1e-9)return null;
 const u=((b[1]-c[1])*(point[0]-c[0])+(c[0]-b[0])*(point[1]-c[1]))/denominator;
 const v=((c[1]-a[1])*(point[0]-c[0])+(a[0]-c[0])*(point[1]-c[1]))/denominator;
 const w=1-u-v;
 return Math.min(u,v,w)>=-1e-5?[u,v,w]:null;
}

function bandHeight(point,quad,lower,upper){
 const [a,b,c,d]=quad;
 const first=barycentric(point,a,b,c);
 if(first)return lower*(first[0]+first[1])+upper*first[2];
 const second=barycentric(point,a,c,d);
 return second?lower*second[0]+upper*(second[1]+second[2]):null;
}

export function hillSurfaceHeight(region,x,y){
 if(!region||!pointInRegions([x,y],[region.loops]))return 0;
 const contours=summitContours(region);
 return surfaceHeightAtContours(region,contours,x,y);
}

function surfaceHeightAtContours(region,contours,x,y){
 if(!pointInRegions([x,y],[region.loops]))return 0;
 const levels=[0,.48,1],height=hillHeight(region.height);
 if(pointInRegions([x,y],[contours[2]]))return height;
 for(let level=1;level>=0;level--)for(let ring=0;ring<contours[level].length;ring++){
  const lower=contours[level][ring],upper=contours[level+1][ring];
  for(let i=0;i<lower.length;i++){
   const j=(i+1)%lower.length;
   const z=bandHeight([x,y],[lower[i],lower[j],upper[j],upper[i]],levels[level],levels[level+1]);
   if(z!==null)return height*z;
  }
 }
 return 0;
}

const hillMeshCache=new WeakMap();
function hillMesh(region,paths){
 const old=hillMeshCache.get(region);
 if(old?.paths===paths)return old;
 const contours=summitContours(region);
 const cuts=paths.filter(p=>['stair','trail'].includes(p.operation)&&p.route&&(p.hillId===region.id||!p.hillId&&pointInRegions(p.route[1],[region.loops])));
 const corridors=cuts.map(cut=>[hillCorridor(cut.route,+cut.width||3)]);
 const levels=[0,1].map(level=>{
  const faces=[];
  for(let ring=0;ring<contours[level].length;ring++){
   const lower=contours[level][ring],upper=contours[level+1][ring];
   for(let i=0;i<lower.length;i++){
    const j=(i+1)%lower.length,quad=[lower[i],lower[j],upper[j],upper[i]];
    const fragments=corridors.length?polygonClipping.difference([quad],...corridors):[[quad]];
    faces.push({quad,fragments});
   }
  }
  const top=corridors.length?polygonClipping.difference(polygonClipping.xor(...contours[level+1].map(loop=>[loop])),...corridors):[contours[level+1]];
  return {faces,top};
 });
 const mesh={paths,contours,levels};hillMeshCache.set(region,mesh);return mesh;
}

export function drawRaisedHills(ctx,regions,project,unit,paths=[]){
 if(!regions?.length||!unit)return;
 ctx.save();
 for(const region of regions){
  const mesh=hillMesh(region,paths),contours=mesh.contours,height=hillHeight(region.height)*unit;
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
   const faces=mesh.levels[level].faces.map(face=>{
     const {quad}=face;
     const a=project(...quad[0]),b=project(...quad[1]);
     const shade=Math.max(-.12,Math.min(.12,(b[0]-a[0])/(Math.hypot(b[0]-a[0],b[1]-a[1])||1)*.12));
     return {...face,depth:(a[1]+b[1])/2,shade};
   });
   faces.sort((a,b)=>a.depth-b.depth);
   for(const {quad,shade,fragments} of faces){
    if(!fragments.length)continue;
    ctx.beginPath();
    for(const polygon of fragments)for(const loop of polygon){
     for(let i=0;i<loop.length;i++){
      const point=loop[i],z=bandHeight(point,quad,elevations[level],elevations[level+1]);
      const p=project(...point),at=[p[0],p[1]-height*(z??elevations[level])];
      if(i)ctx.lineTo(...at);else ctx.moveTo(...at);
     }
     ctx.closePath();
    }
    const light=Math.round((level?40:34)+shade*45);
    ctx.fillStyle=`hsl(73 17% ${light}%)`;ctx.fill('evenodd');
    ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.8;ctx.stroke();
   }
   const upperLevel=level+1;
   ctx.beginPath();
   const top=mesh.levels[level].top;
   for(const polygon of top)for(const loop of polygon){
    for(let i=0;i<loop.length;i++){
     const p=project(...loop[i]),at=[p[0],p[1]-height*elevations[upperLevel]];
     if(i)ctx.lineTo(...at);else ctx.moveTo(...at);
    }
    ctx.closePath();
   }
   ctx.fillStyle=upperLevel===1?'#768065':'#89937a';ctx.fill('evenodd');
   ctx.strokeStyle=upperLevel===1?'#aab091':'#c5c7a5';ctx.lineWidth=1.2;ctx.stroke();
  }
 }
 ctx.restore();
}

// Collision preview follows the visible slope facets, rather than their flat
// footprint below the hill. The same route corridor cuts the visual mesh.
export function drawRaisedHillCollision(ctx,regions,pieces,project,unit){
 if(!regions?.length||!unit)return;
 ctx.save();ctx.fillStyle='rgba(255,40,40,.5)';
 for(const region of regions){
  const contours=hillContours(region.loops.map(roundedHillLoop),region.height);
  const cuts=(pieces||[]).filter(piece=>['stair','trail'].includes(piece.operation)&&piece.route&&(piece.hillId===region.id||!piece.hillId&&pointInRegions(piece.route[1],[region.loops]))).map(piece=>[hillCorridor(piece.route,Math.max(1,+piece.width||3))]);
  for(let level=0;level<2;level++)for(let ring=0;ring<contours[level].length;ring++){
   const lower=contours[level][ring],upper=contours[level+1][ring];
   for(let i=0;i<lower.length;i++){
    const j=(i+1)%lower.length,quad=[lower[i],lower[j],upper[j],upper[i]];
    const fragments=cuts.length?polygonClipping.difference([quad],...cuts):[[quad]];
    ctx.beginPath();
    for(const polygon of fragments)for(const loop of polygon){
     for(let k=0;k<loop.length;k++){
      const point=loop[k],z=bandHeight(point,quad,level===0?0:.48,level===0?.48:1);
      const [x,y]=project(...point),at=[x,y-hillHeight(region.height)*(z??0)*unit];
      if(k)ctx.lineTo(...at);else ctx.moveTo(...at);
     }
     ctx.closePath();
    }
    ctx.fill('evenodd');
   }
  }
 }
 ctx.restore();
}

export function drawElevatedReach(ctx,pieces,regions,reachable,project,unit){
 if(!unit)return;
 ctx.save();ctx.fillStyle='rgba(60,220,110,.45)';
 const face=points=>{ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fill();};
 for(const region of regions||[]){
  const loops=hillSummitZones([region])[0];if(!loops?.length)continue;
  const marker=hillSummitMarkers([region])[0];
  if(!reachable(...marker.point))continue;
  ctx.beginPath();for(const loop of loops){loop.forEach((point,i)=>{const [x,y]=project(...point),p=[x,y-hillHeight(region.height)*unit];i?ctx.lineTo(...p):ctx.moveTo(...p);});ctx.closePath();}ctx.fill('evenodd');
 }
 for(const piece of pieces||[]){
  if(!piece.route||!['stair','trail','bridge','ridgeStair'].includes(piece.operation))continue;
  const [a,b]=piece.route,dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,width=Math.max(1,+piece.width||3),nx=-dy/len*width*.43,ny=dx/len*width*.43;
  const count=['stair','ridgeStair'].includes(piece.operation)?stairSteps(piece):Math.max(8,Math.ceil(len*2));
  const region=['stair','trail'].includes(piece.operation)?regions.find(h=>h.id===piece.hillId)||regions.find(h=>pointInRegions(b,[h.loops])):null;
  for(let i=0;i<count;i++){
   const t=i/count,u=(i+1)/count,m=(t+u)/2,x=a[0]+dx*m,y=a[1]+dy*m;
   if(!reachable(x,y))continue;
   const height=piece.operation==='stair'||piece.operation==='ridgeStair'?stairTreadElevation(piece,x,y,region):elevationAt([piece],x,y,regions);
   const corner=(v,side)=>{const p=project(a[0]+dx*v+nx*side,a[1]+dy*v+ny*side);return [p[0],p[1]-height*unit];};
   face([corner(t,-1),corner(t,1),corner(u,1),corner(u,-1)]);
  }
 }
 ctx.restore();
}
