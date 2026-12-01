function insideLoop([x,y],loop){
 let inside=false;
 for(let i=0,j=loop.length-1;i<loop.length;j=i++){
  const a=loop[i],b=loop[j];
  if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }
 return inside;
}

function insideLoops(point,loops){
 let inside=false;
 for(const loop of loops)if(loop.length>=3&&insideLoop(point,loop))inside=!inside;
 return inside;
}

export function computeTilePlacements(loops,cellSize=1){
 const points=loops.flat();
 if(!points.length)return [];
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
 const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
 if(!(maxX-minX>0)||!(maxY-minY>0))return [];
 const placements=[];
 const startCol=Math.floor(minX/cellSize),endCol=Math.ceil(maxX/cellSize);
 const startRow=Math.floor(minY/cellSize),endRow=Math.ceil(maxY/cellSize);
 for(let row=startRow;row<endRow;row++){
  for(let col=startCol;col<endCol;col++){
   const cx=(col+.5)*cellSize,cy=(row+.5)*cellSize;
   if(insideLoops([cx,cy],loops))placements.push({cx,cy});
  }
 }
 return placements;
}

export function drawTilePlacements(cx,project,unit,placements,sheet){
 const size=unit;
 for(const {cx:x,cy:y} of placements){
  const [px,py]=project(x,y);
  cx.drawImage(sheet.img,0,0,sheet.tw,sheet.tw,px-size/2,py-size/2,size,size);
 }
}
