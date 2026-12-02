import {paintSlab} from './groundfx.js';
import {outline2D} from './outline2d.js';
import {detailedSurface,surfaceKinds as K,surfaceTypes} from './surfaceTerrain.js';
import {surfaceLevelById,surfacePieceById} from './surfaceLibrary.js';

export const SURFACE_SHEET='Mặt đất · Địa hình và đường';
const cache=new WeakMap();
const isRoute=kind=>kind>=K.main&&kind<=K.trail;
const waterKinds=new Set(['sea','river','canal','stream','lake','pond','creek']);
function smoothShape(ctx,shape){
 ctx.beginPath();
 if(shape.oval){const [x,y,rx,ry]=shape.oval;ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);return false;}
 if(shape.box){const [x,y,w,h]=shape.box;ctx.roundRect(x,y,w,h,Math.min(1.5,w/8,h/8));return false;}
 if(shape.loops){
  for(const loop of shape.loops){
   const n=loop.length;if(n<3)continue;
   for(let i=0;i<n;i++){
    const p=loop[i],a=loop[(i+n-1)%n],b=loop[(i+1)%n];
    const entry=[p[0]+(a[0]-p[0])*.08,p[1]+(a[1]-p[1])*.08];
    const exit=[p[0]+(b[0]-p[0])*.08,p[1]+(b[1]-p[1])*.08];
    if(i)ctx.lineTo(...entry);else ctx.moveTo(...entry);
    ctx.quadraticCurveTo(...p,...exit);
   }
   ctx.closePath();
  }
  return false;
 }
 const xy=shape.xy||[];if(xy.length<4)return true;
 ctx.moveTo(xy[0],xy[1]);for(let i=2;i<xy.length;i+=2)ctx.lineTo(xy[i],xy[i+1]);
 return true;
}
function smoothSurfaceShapes(ctx,w,h,spec,geo,palette,uploaded,tunnel,sketch){
 const layout=surfaceLevelById.get(spec.layout);
 const stamps=[...(layout?[{shapes:layout.shapes,bounds:[0,0,w,h]}]:[]),...(spec.patches||[])];
 for(const patch of stamps){
  const piece=surfacePieceById.get(patch.piece),shapes=patch.shapes||piece?.shapes||
   (patch.kind?[{kind:patch.kind,box:[0,0,100,100]}]:[]);
  const [a,b,c,d]=patch.bounds||[0,0,w,h];if(c<=a||d<=b)continue;
  ctx.save();ctx.translate(a,b);ctx.scale((c-a)/100,(d-b)/100);
  ctx.translate(50,50);ctx.rotate((patch.turn||0)*Math.PI/2);ctx.translate(-50,-50);
  for(const shape of shapes){
   if(!waterKinds.has(shape.kind))continue;
   const kind=K[shape.kind];
   ctx.fillStyle=uploaded(shape.kind)||palette[kind];ctx.strokeStyle=ctx.fillStyle;
   const line=smoothShape(ctx,shape);
   if(line){ctx.lineWidth=shape.width||8;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();}
   else{ctx.fill('evenodd');ctx.lineWidth=.15;ctx.stroke();}
  }
  ctx.restore();
 }
 // Reuse the authored tunnel geometry above the water. The tile plan remains
 // responsible for collision, while this path supplies the smooth visible bank.
 for(const patch of stamps){
  const piece=surfacePieceById.get(patch.piece),shapes=patch.shapes||piece?.shapes||[];
  const [a,b,c,d]=patch.bounds||[0,0,w,h];if(c<=a||d<=b)continue;
  ctx.save();ctx.translate(a,b);ctx.scale((c-a)/100,(d-b)/100);
  ctx.translate(50,50);ctx.rotate((patch.turn||0)*Math.PI/2);ctx.translate(-50,-50);
  for(const shape of shapes){
   if(!isRoute(K[shape.kind])&&shape.kind!=='dungeon')continue;
   ctx.fillStyle=uploaded(shape.kind)||(!sketch&&tunnelPattern(ctx,geo,tunnel,1))||palette[K[shape.kind]];
   ctx.strokeStyle=ctx.fillStyle;
   const line=smoothShape(ctx,shape);
   if(line){ctx.lineWidth=shape.width||5;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();}
   else{ctx.fill('evenodd');ctx.lineWidth=.15;ctx.stroke();}
  }
  ctx.restore();
 }
}
function softenTunnel(loop,scale){
 let points=loop;
 const tolerance=Math.max(.8,scale*.24);
 for(let pass=0;pass<3&&points.length>6;pass++){
  const next=points.filter((p,i)=>{
   const a=points[(i+points.length-1)%points.length],b=points[(i+1)%points.length];
   const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)||1;
   return Math.abs(dx*(a[1]-p[1])-dy*(a[0]-p[0]))/length>tolerance;
  });
  if(next.length<4||next.length===points.length)break;
  points=next;
 }
 return points;
}
const tunnelWallCache=new WeakMap();
export function tunnelSurfaceWalls(w,h,spec,angle=false,legacy=false){
 if(!spec||!(spec.preserveTunnelArt||legacy&&spec.baseKind==='void')||w*h>50000)return null;
 let variants=tunnelWallCache.get(spec);
 if(!variants){variants=[];tunnelWallCache.set(spec,variants);}
 if(variants[Number(angle)])return variants[Number(angle)];
 const detail=detailedSurface(w,h,spec).detail,mask=detail.tiles.map(kind=>Number(kind===K.dungeon||kind===K.trail));
 const loops=surfaceContours(mask,detail.w,detail.h)[1].map(loop=>softenTunnel(loop,detail.scale).map(([x,y])=>[x/detail.scale,y/detail.scale]));
 const result=loops.length?outline2D({loops,front:.8,rear:.8,thickness:.12,floorThickness:0},angle):null;
 variants[Number(angle)]=result;
 return result;
}

// Trace the cell borders, maintaining the same boundary for both neighboring regions.
export function surfaceContours(tiles,w,h){
 const stride=w+1,at=(x,y)=>x>=0&&x<w&&y>=0&&y<h?tiles[y*w+x]:-1;
 const groups=surfaceTypes.map(()=>new Map());
 function edge(group,start,end){
  if(!group.has(start))group.set(start,[]);
  group.get(start).push(end);
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const type=at(x,y),p=y*stride+x,group=groups[type];
  if(at(x,y-1)!==type)edge(group,p,p+1);
  if(at(x+1,y)!==type)edge(group,p+1,p+1+stride);
  if(at(x,y+1)!==type)edge(group,p+1+stride,p+stride);
  if(at(x-1,y)!==type)edge(group,p+stride,p);
 }
 return groups.map(group=>{
  const loops=[];
  const turn=(a,b)=>a===1?b===stride:a===stride?b===-1:a===-1?b===-stride:b===1;
  while(group.size){
   const start=group.keys().next().value,loop=[];
   let from=start,last=null;
   do{
    const edges=group.get(from);
    if(!edges)break;
    const right=edges.findIndex(to=>turn(from-last,to-from));
    const [to]=edges.splice(Math.max(0,right),1);
    if(!edges.length)group.delete(from);
    loop.push([from%stride,Math.floor(from/stride)]);
    last=from;from=to;
   }while(from!==start);
   if(from!==start||loop.length<4)continue;
   const simplified=loop.filter(([x,y],i)=>{
    const a=loop[(i+loop.length-1)%loop.length],b=loop[(i+1)%loop.length];
    return x-a[0]!==b[0]-x||y-a[1]!==b[1]-y;
   });
   loops.push(simplified);
  }
  return loops;
 });
}

function trace(ctx,loops,w,h,round=.49){
 ctx.beginPath();
 for(const loop of loops){
  const n=loop.length;
  for(let i=0;i<n;i++){
   const a=loop[(i+n-1)%n],p=loop[i],b=loop[(i+1)%n];
   // Preserve grid-aligned outer limits. Interior corners are rounded by up to half a cell.
   const r=p[0]&&p[1]&&p[0]<w&&p[1]<h?round:0;
   const near=(other)=>{
    const dx=other[0]-p[0],dy=other[1]-p[1],d=Math.hypot(dx,dy);
    const step=Math.min(r,d/2)/(d||1);
    return [p[0]+dx*step,p[1]+dy*step];
   };
   const entry=near(a),exit=near(b);
   if(i)ctx.lineTo(...entry);else ctx.moveTo(...entry);
   ctx.quadraticCurveTo(...p,...exit);
  }
  ctx.closePath();
 }
}

function terrainGeometry(w,h,spec){
 const existing=cache.get(spec);
 if(existing?.w===w&&existing?.h===h)return existing;
 const plan=detailedSurface(w,h,spec);
 const loops=surfaceContours(plan.detail.tiles,plan.detail.w,plan.detail.h);
 if(spec.baseKind==='void'||spec.preserveTunnelArt||spec.layout?.startsWith('terrain-dungeon-'))
  for(const kind of [K.dungeon,K.trail])loops[kind]=loops[kind].map(loop=>softenTunnel(loop,plan.detail.scale));
 const geo={w,h,loops,detail:plan.detail.scale,patterns:new Map()};
 cache.set(spec,geo);
 return geo;
}

const sketchColors=[
 '#728377','#96a68c','#4c6c57','#778189','#a79b7b','#bab2a3','#b5a581','#728979',
 '#d4c4a4','#c3b395','#b7aa87','#ad9e82','#436b80','#4e8698','#528b99','#71a5ab',
 '#5d929d','#5d8992','#ab8866','#a29283',
 '#9ba186','#848c8c','#99939b','#6499a4','#030405'
];
const uploadedImages=new Map();
function uploadedPattern(ctx,geo,url,scale){
 let image=uploadedImages.get(url);
 if(!image){
  image=new Image();uploadedImages.set(url,image);
  image.onload=()=>{geo.bitmap=null;geo.sketchBitmap=null;window.dispatchEvent(new Event('resize'));};
  image.src=url;
 }
 if(!image.complete||!image.naturalWidth)return null;
 const pattern=ctx.createPattern(image,'repeat');
 pattern?.setTransform(new DOMMatrix().scale(scale/Math.max(1,image.naturalWidth)));
 return pattern;
}
function terrainPattern(ctx,geo,kind,sheet,index,scale){
 if(!sheet?.img)return null;
 const id=kind+'|'+sheet.name+'|'+index;
 if(!geo.patterns.has(id)){
  const tile=document.createElement('canvas'),tw=sheet.tw;
  tile.width=tile.height=tw;
  const tc=tile.getContext('2d'),step=tw+(sheet.margin||0);
  const sx=index%sheet.cols*step,sy=Math.floor(index/sheet.cols)*step;
  if(sheet.iso)paintSlab(tc,sheet.img,sx,sy,tw,sheet.cy||0,0,0,tw,0);
  else tc.drawImage(sheet.img,sx,sy,tw,tw,0,0,tw,tw);
  geo.patterns.set(id,tile);
 }
 const tile=geo.patterns.get(id),pattern=ctx.createPattern(tile,'repeat');
 pattern?.setTransform(new DOMMatrix().scale(scale/tile.width));
 return pattern;
}

function tunnelPattern(ctx,geo,sheet,scale){
 if(!sheet?.img)return null;
 const key='tunnel|'+sheet.name;
 if(!geo.patterns.has(key)){
  const tile=document.createElement('canvas'),size=sheet.tw||16,step=size+(sheet.margin||0);
  tile.width=tile.height=size*2;
  const c=tile.getContext('2d');
  for(let y=0;y<2;y++)for(let x=0;x<2;x++){
   const index=y*2+x;
   c.drawImage(sheet.img,index%sheet.cols*step,Math.floor(index/sheet.cols)*step,size,size,x*size,y*size,size,size);
  }
  geo.patterns.set(key,tile);
 }
 const pattern=ctx.createPattern(geo.patterns.get(key),'repeat');
 pattern?.setTransform(new DOMMatrix().scale(scale/(sheet.tw||16)));
 return pattern;
}

function paintTerrain(ctx,w,h,spec,project,{sheets=[],materials=[],sketch=spec.finish===false}={}){
 const geo=terrainGeometry(w,h,spec),scale=geo.detail;
 const [x,y]=project(0,0),[a,b]=project(1,0),[c,d]=project(0,1);
 const built=sheets.find(sh=>sh?.name===SURFACE_SHEET);
 const tunnel=sheets.find(sh=>sh?.name==='Đá Xoáy · phiến đá'&&sh.img);
 const custom=materials.map(name=>sheets.find(sh=>sh?.name===name));
 ctx.save();ctx.transform(a-x,b-y,c-x,d-y,x,y);
 ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
 const palette=sketch?sketchColors:surfaceTypes.map(type=>type[2]);
 ctx.fillStyle=spec.smoothWater?palette[K[spec.baseKind]??K.main]:palette[K.plain];ctx.fillRect(0,0,w,h);
 // Overlap neighboring colors by a fraction of the detail grid to close antialiasing seams.
 const order=[K.plain,...surfaceTypes.map((_,i)=>i).filter(i=>i!==K.plain)];
 for(const kind of order){
  if(spec.smoothWater)continue;
  if(spec.smoothWater&&waterKinds.has(surfaceTypes[kind][0]))continue;
  const loops=geo.loops[kind];
  if(!loops.length)continue;
  const selected=(kind===K.plain||kind===K.meadow||kind===K.plaza)&&custom.length?custom[kind===K.plain?0:kind===K.meadow?1%custom.length:2%custom.length]:null;
  const uploaded=spec.textureByKind?.[surfaceTypes[kind][0]];
  ctx.fillStyle=(uploaded&&uploadedPattern(ctx,geo,uploaded,scale))||
   ((spec.baseKind==='void'||spec.preserveTunnelArt||spec.layout?.startsWith('terrain-dungeon-'))&&
    (kind===K.dungeon||kind===K.trail)&&tunnelPattern(ctx,geo,tunnel,scale))||
   (!sketch&&kind<=K.lot&&terrainPattern(ctx,geo,kind,selected||built,selected?0:kind*4,scale))||palette[kind];
  ctx.strokeStyle=ctx.fillStyle;
  ctx.save();ctx.scale(1/scale,1/scale);
  trace(ctx,loops,w*scale,h*scale,(kind===K.dungeon||kind===K.trail)&&
   (spec.baseKind==='void'||spec.preserveTunnelArt||spec.layout?.startsWith('terrain-dungeon-'))?Math.max(.49,scale*.35):.49);
  ctx.lineWidth=.72;ctx.lineJoin='round';ctx.stroke();ctx.fill('evenodd');
  if(sketch&&kind!==K.plain){
   ctx.strokeStyle=isRoute(kind)?'#f6e0afaa':'#d5e0d76e';
   ctx.lineWidth=.8;ctx.stroke();
  }
  ctx.restore();
 }
 if(spec.smoothWater)smoothSurfaceShapes(ctx,w,h,spec,geo,palette,kind=>{
  const url=spec.textureByKind?.[kind];return url&&uploadedPattern(ctx,geo,url,1);
 },tunnel,sketch);
 ctx.restore();
}

export function drawVisibleTerrain(ctx,bitmap,w,h,project){
 const [x,y]=project(0,0),[a,b]=project(1,0),[c,d]=project(0,1);
 const ux=a-x,uy=b-y,vx=c-x,vy=d-y,det=ux*vy-uy*vx;
 if(Math.abs(det)<1e-8)return;
 const transform=ctx.getTransform(),screenW=ctx.canvas.width/Math.hypot(transform.a,transform.b),screenH=ctx.canvas.height/Math.hypot(transform.c,transform.d);
 const corners=[[0,0],[screenW,0],[screenW,screenH],[0,screenH]].map(([sx,sy])=>{
  const dx=sx-x,dy=sy-y;return [(dx*vy-dy*vx)/det,(dy*ux-dx*uy)/det];
 });
 const left=Math.max(0,Math.floor(Math.min(...corners.map(p=>p[0]))-2)),top=Math.max(0,Math.floor(Math.min(...corners.map(p=>p[1]))-2));
 const right=Math.min(w,Math.ceil(Math.max(...corners.map(p=>p[0]))+2)),bottom=Math.min(h,Math.ceil(Math.max(...corners.map(p=>p[1]))+2));
 if(right<=left||bottom<=top)return;
 const qx=bitmap.width/w,qy=bitmap.height/h;
 ctx.save();ctx.imageSmoothingEnabled=true;ctx.transform(ux,uy,vx,vy,x,y);
 ctx.drawImage(bitmap,left*qx,top*qy,(right-left)*qx,(bottom-top)*qy,left,top,right-left,bottom-top);
 ctx.restore();
}

export function drawSurfaceTerrain(ctx,w,h,spec,project,options={}){
 const geo=terrainGeometry(w,h,spec),key=(options.materials||[]).join('|')+'|'+Object.keys(spec.textureByKind||{}).join('|');
 if(options.sketch){
  if(!geo.sketchBitmap){
   const q=Math.max(2,Math.min(8,Math.floor(Math.sqrt(2e6/(w*h))))),tile=document.createElement('canvas');
   tile.width=w*q;tile.height=h*q;
   paintTerrain(tile.getContext('2d'),w,h,spec,(x,y)=>[x*q,y*q],options);
   geo.sketchBitmap=tile;
  }
  drawVisibleTerrain(ctx,geo.sketchBitmap,w,h,project);return;
 }
 if(!geo.bitmap||geo.skin!==key){
  const q=Math.max(3,Math.min(40,Math.floor(Math.sqrt(8e6/(w*h))))),tile=document.createElement('canvas');
  tile.width=w*q;tile.height=h*q;
  paintTerrain(tile.getContext('2d'),w,h,spec,(x,y)=>[x*q,y*q],options);
  geo.bitmap=tile;geo.skin=key;
 }
 drawVisibleTerrain(ctx,geo.bitmap,w,h,project);
}

export function surfaceTerrainTile(map,sheet){
 if(!map.cfg.outline?.surface)return false;
 if(map.cfg.outline.surface.preserveTunnelArt)return sheet?.name===SURFACE_SHEET;
 return sheet?.name===SURFACE_SHEET||map.cfg.outline.surfaceMaterials?.includes(sheet?.name);
}
