import test from 'node:test';
import assert from 'node:assert/strict';
import {rasterWater,waterZonesFromPieces,hillZonesFromPieces,hillRegionsFromPieces,hillContours,drawRaisedHills,drawRaisedHillCollision,drawElevatedReach,hillCoversWall,hillHeight,roundedHillLoop,collisionOverlayMask,drawRegionCollision,drawHillCollision,fullCollisionTile,elevationWalkMask,elevationAt,elevationStepAllowed,stairTreadElevation,drawElevationPiece,autoHillRoute,pointInRegions,layerAt,stairFootForeground,foregroundHillLayer,walkPieceLoops,walkApproachLoops,hillCorridor,hillSurfaceHeight,hillSummitZones,hillSummitMarkers,drawSummitMarkers,upperHillLanding,restoreElevationWalkBlocks,terrainNavigation,terrainFootprintFree,pickElevatedWalk,pickPlanarWalk,hillScreenOccludesGround,bridgeMaterials,bridgeHeightAt} from '../src/outlineWater.js';
import {rasterOutline,mapCollision} from '../src/mapCollision.js';

const rect=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d]];

test('nhấp theo hình đang thấy: sườn chặn, đỉnh bằng nhận đúng, đất ngoài đồi giữ vị trí',()=>{
 const hill={id:'hill',loops:[rect(0,0,20,20)],height:12,layer:2};
 const project=(x,y)=>[(x-y)*10,(x+y)*5+100];
 const worldAt=(sx,sy)=>({x:((sx/10)+(sy-100)/5)/2,y:(((sy-100)/5)-(sx/10))/2});
 assert.equal(hillScreenOccludesGround(0,256,[hill],project,4),true);
 assert.equal(pickPlanarWalk(0,256,worldAt,project,4,[],[hill]),null,'nhấp sườn phía trước không chạy lên mặt đỉnh ở hình chiếu đáy');
 const summit=pickPlanarWalk(0,152,worldAt,project,4,[],[hill]);
 assert.ok(summit&&Math.abs(summit.x-10)<.01&&Math.abs(summit.y-10)<.01);
 assert.equal(pickPlanarWalk(0,230,worldAt,project,4,[],[hill]),null,'vết chiếu dưới nền của đỉnh không phải đích đi');
 const ground=pickPlanarWalk(250,200,worldAt,project,4,[],[hill]);
 assert.deepEqual(ground,worldAt(250,200));
});

test('cầu qua nước có mặt vòm cao hơn nước và chân hai bờ vẫn nối nền',()=>{
 const bridge={operation:'bridge',loops:[rect(1,3,19,5)],route:[[1,4],[19,4]],width:2,startElevation:0,endElevation:0,clearance:2,layer:2};
 assert.equal(bridgeHeightAt(bridge,0),0);
 assert.equal(bridgeHeightAt(bridge,1),0);
 assert.equal(elevationAt([bridge],10,4),2);
 assert.equal(elevationAt([bridge],2,4)>0,true);
 assert.equal(elevationStepAllowed([bridge],[],.8,4,1.2,4),true);
 assert.equal(pointInRegions([10,4],[walkPieceLoops(bridge)]),true);
});

test('mặt nước giữ hình học riêng, không biến sàn thành lỗ',()=>{
 const floor=rasterOutline([rect(0,0,8,8)],8,8);
 const pieces=[{operation:'add',loops:[rect(0,0,8,8)]},
  {operation:'water',loops:[rect(2,2,6,6)]}];
 const zones=waterZonesFromPieces(pieces);
 const water=rasterWater(zones,8,8,floor);
 assert.equal(zones.length,1);
 assert.equal(floor[3*8+3],1);
 assert.equal(water[3*8+3],1);
 assert.equal(water[0],0);
});

test('mặt nước đặt được cả ngoài sàn và trong vùng sàn đã khoét',()=>{
 const floor=rasterOutline([rect(0,0,5,5),rect(2,2,4,4)],8,8);
 const water=rasterWater([[rect(1,1,7,7)]],8,8);
 assert.equal(water[1*8+1],1);
 assert.equal(floor[2*8+2],0);
 assert.equal(water[2*8+2],1);
 assert.equal(floor[6*8+6],0);
 assert.equal(water[6*8+6],1);
 assert.equal(water[0],0);
});

test('đồi núi là vùng riêng, đặt được trên lỗ khoét và ngoài sàn',()=>{
 const floor=rasterOutline([rect(0,0,5,5),rect(2,2,4,4)],8,8);
 const pieces=[{operation:'hill',loops:[rect(1,1,7,7)]}];
 const hills=rasterWater(hillZonesFromPieces(pieces),8,8);
 assert.equal(waterZonesFromPieces(pieces).length,0);
 assert.equal(floor[2*8+2],0);
 assert.equal(hills[2*8+2],1);
 assert.equal(floor[6*8+6],0);
 assert.equal(hills[6*8+6],1);
});

test('đồi núi giữ chân hình và lỗ, đỉnh thu vào theo chiều cao riêng',()=>{
 const outer=rect(0,0,10,10),hole=rect(3,3,7,7);
 const [base,middle,top]=hillContours([outer,hole]);
 assert.deepEqual(base,[outer,hole]);
 assert.ok(middle[0][0][0]>outer[0][0]);
 assert.ok(top[0][0][0]>middle[0][0][0]);
 assert.ok(top[1][0][0]>hole[0][0]);
 const regions=hillRegionsFromPieces([{operation:'hill',loops:[outer,hole],height:7}]);
 assert.equal(regions[0].height,7);
 let highest=Infinity;
 const ctx={save(){},restore(){},beginPath(){},moveTo(x,y){highest=Math.min(highest,y);},lineTo(x,y){highest=Math.min(highest,y);},closePath(){},fill(){},stroke(){}};
 drawRaisedHills(ctx,regions,(x,y)=>[x,y],2);
 assert.ok(highest<-8,'chiều cao làm mặt trên nhô lên trên mặt bằng');
});

test('đỉnh cao nhất thu thành mũi nhọn, chiều cao vượt thang cũ',()=>{
 const shape=[rect(0,0,12,12)];
 const top=hillContours(shape,48)[2][0];
 assert.equal(hillHeight(100),48);
 assert.ok(Math.hypot(top[0][0]-top[1][0],top[0][1]-top[1][1])<.15);
 assert.deepEqual(hillContours(shape,48)[0],shape);
});

test('đoạn tường nằm trong vùng núi bị ẩn, ngoài vùng vẫn giữ',()=>{
 const zones=[[rect(0,0,5,5)]];
 assert.equal(hillCoversWall({a:[2,0],b:[3,0],inward:[0,1]},zones),true);
 assert.equal(hillCoversWall({a:[7,0],b:[8,0],inward:[0,1]},zones),false);
 assert.equal(hillCoversWall({a:[-1,2],b:[2,2],inward:[0,1]},zones),true,'tường cắt chân núi vẫn bị che');
});

test('chân núi phủ kín mặt nước và các tầng dùng đường biên bo tròn',()=>{
 const original=rect(0,0,8,8),smooth=roundedHillLoop(original);
 assert.equal(smooth.length,original.length*4);
 assert.ok(smooth[1][0]>smooth[0][0]);
 const fills=[];
 const ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(rule){fills.push({rule,color:this.fillStyle});},stroke(){}};
 drawRaisedHills(ctx,[{loops:[original],height:12}],(x,y)=>[x,y],1);
 assert.deepEqual(fills[0],{rule:'evenodd',color:'#4d563c'});
});

test('lớp va chạm dùng đường bao vùng nước và núi thay cho răng cưa ô lưới',()=>{
 const water=rect(0,0,2,2),hill=rect(3,0,5,2);
 const mask=collisionOverlayMask({waterZones:[[water]],hillRegions:[{loops:[hill],height:8}]},6,3);
 assert.equal(mask[0],1);
 assert.equal(mask[3],1);
 assert.equal(mask[2],0);
 const commands=[];
 const ctx={save(){},restore(){},beginPath(){},moveTo(x,y){commands.push(['move',x,y]);},lineTo(x,y){commands.push(['line',x,y]);},closePath(){},fill(rule){commands.push(['fill',rule]);},stroke(){}};
 drawRegionCollision(ctx,[[water,rect(.5,.5,1,1)]],(x,y)=>[x,y]);
 assert.deepEqual(commands.filter(cmd=>cmd[0]==='fill'),[['fill','evenodd']]);
 assert.equal(commands.filter(cmd=>cmd[0]==='move').length,2,'lỗ trong vùng không bị tô kín');
 const floor={fits:(x,y)=>x+y<2};
 assert.equal(fullCollisionTile(floor,0,0),true);
 assert.equal(fullCollisionTile(floor,1,0),false,'ô cắt qua mép sàn phải nhường đường bao chính xác');
});

test('cầu thang và đường mòn mở lối lên đồi, sàn tầng trên giữ cao độ',()=>{
 const ramp={operation:'stair',loops:[rect(1,1,3,3)],route:[[1,2],[3,2]],width:2,elevation:8};
 const platform={operation:'add',loops:[rect(3,1,5,3)],elevation:8};
 const mask=elevationWalkMask([ramp,platform],6,4);
 assert.equal(mask[2*6+2],1);
 assert.equal(mask[2*6+4],1);
 assert.equal(mask[0],0);
 assert.equal(elevationAt([ramp],1.5,2),3);
 assert.equal(elevationAt([ramp,platform],4,2),8);
 const ys=[];
 const ctx={save(){},restore(){},beginPath(){},moveTo(x,y){ys.push(y);},lineTo(x,y){ys.push(y);},closePath(){},fill(){},stroke(){}};
 drawElevationPiece(ctx,ramp,(x,y)=>[x,y],2);
 assert.ok(Math.min(...ys)<-10,'đầu trên được nâng cao trong cảnh isometric');
 const clips=[];
 const overlay={canvas:{width:320,height:240},save(){},restore(){},beginPath(){},rect(){},moveTo(){},lineTo(){},closePath(){},clip(rule){clips.push(rule);},fill(){},stroke(){}};
 drawHillCollision(overlay,[[rect(0,0,6,4)]],[ramp],(x,y)=>[x,y]);
 assert.deepEqual(clips,['evenodd','evenodd'],'lối đi được khoét khỏi vùng chặn núi');
});

test('một cú nhấp trên đồi tự chọn chân đồi và chiều cao của chính đồi đó',()=>{
 const hills=[{loops:[rect(4,4,12,12)],height:17},{loops:[rect(16,4,24,12)],height:32}];
 const first=autoHillRoute(hills,[6,8],3,[28,16]);
 assert.equal(first.height,17);
 assert.equal(pointInRegions(first.end,[hillContours(hills[0].loops,17)[2]]),true);
 assert.equal(pointInRegions(first.start,[hills[0].loops]),false);
 const second=autoHillRoute(hills,[19,8],3,[28,16]);
 assert.equal(second.height,32);
 assert.equal(pointInRegions(second.end,[hillContours(hills[1].loops,32)[2]]),true);
 assert.equal(pointInRegions(second.start,[hills[1].loops]),false);
 assert.equal(autoHillRoute(hills,[14,8],3,[28,16]),null);
});

test('cầu nối mở lối qua nước và nội suy cao độ theo hai đầu',()=>{
 const bridge={operation:'bridge',loops:[rect(1,1,9,3)],route:[[1,2],[9,2]],width:2,layer:4,startElevation:6,endElevation:8,elevation:8};
 const walk=elevationWalkMask([bridge],10,4);
 assert.equal(walk[2*10+5],1);
 assert.equal(elevationAt([bridge],5,2),7);
 assert.equal(layerAt([bridge],[],5,2),4);
 const fills=[],ys=[];
 const ctx={save(){},restore(){},beginPath(){},moveTo(x,y){ys.push(y);},lineTo(x,y){ys.push(y);},closePath(){},fill(){fills.push(this.fillStyle);},stroke(){}};
 drawElevationPiece(ctx,bridge,(x,y)=>[x,y],2);
 assert.ok(fills.includes('#403728'),'cầu có dầm chịu lực dưới mặt ván');
 assert.ok(fills.includes('#684b30'),'cầu có trụ lan can');
 assert.ok(fills.includes('#b59465'),'cầu có tay vịn liên tục');
 assert.ok(Math.min(...ys)<-18,'lan can cao hơn mặt cầu');
 assert.ok(bridgeMaterials.length>=4);
 for(const [material] of bridgeMaterials){
  const colors=[];
  const painted={...ctx,fill(){colors.push(this.fillStyle);}};
  drawElevationPiece(painted,{...bridge,material},(x,y)=>[x,y],2);
  assert.ok(colors.length>20,material+' có mặt cầu và thành cầu');
  if(material!=='wood')assert.notEqual(colors[0],fills[0],material+' có màu dầm riêng');
 }
});

test('lối đi qua cầu vượt vùng cấm, nhân vật không đi được cạnh cầu',()=>{
 const w=20,h=12,water=rasterWater([[rect(6,0,14,12)]],w,h);
 const bridge={operation:'bridge',loops:[rect(4,4,16,8)],route:[[4,6],[16,6]],width:4,elevation:5};
 const walk=elevationWalkMask([bridge],w,h),blk=water.map((v,i)=>v&&!walk[i]?1:0);
 const collision=mapCollision({w,h,blk,cfg:{outline:{loops:[rect(0,0,w,h)],floorCollision:true}}});
 assert.equal(collision.free(5,6,.28),true,'bờ thứ nhất đi được');
 for(let x=5;x<=15;x+=.2)assert.equal(collision.free(x,6,.28),true,'đi suốt mặt cầu');
 assert.equal(collision.free(15,6,.28),true,'bờ thứ hai đi được');
 assert.equal(collision.free(10,2,.28),false,'mặt nước ngoài cầu bị chặn');
});

test('nhân vật đi theo bậc từ chân đồi, qua mặt đỉnh bằng và cầu sang đồi khác',()=>{
 const w=60,h=30,hills=[{id:'a',loops:[rect(5,5,21,21)],height:22,layer:2},{id:'b',loops:[rect(35,5,51,21)],height:22,layer:2}];
 const a=autoHillRoute(hills,[13,20],3,[w,h]),b=autoHillRoute(hills,[43,20],3,[w,h]);
 const stairs=[a,b].map((route,i)=>({operation:'stair',hillId:hills[i].id,route:[route.start,route.end],loops:[hillCorridor([route.start,route.end],3)],width:3,elevation:22}));
 const [left,right]=hillSummitMarkers(hills);
 const bridge={operation:'bridge',route:[left.point,right.point],loops:[hillCorridor([left.point,right.point],3)],width:3,startElevation:22,endElevation:22,elevation:22};
 const walk=elevationWalkMask([...stairs,bridge],w,h,hills),blocked=rasterWater(hills.map(region=>region.loops),w,h);
 const blk=blocked.map((v,i)=>v&&!walk[i]?1:0);
 const restored=restoreElevationWalkBlocks(blocked,{hillRegions:hills,hillZones:hills.map(region=>region.loops),elevationPieces:[...stairs,bridge]},w,h);
 assert.equal(restored[13*w+13],0,'màn cũ mở lại mặt đỉnh khi chơi thử');
 assert.equal(blocked[13*w+13],1,'bản lưu cũ từng chặn mặt đỉnh');
 assert.equal(restored[13*w+13],0,'mặt đỉnh của bản lưu cũ nay đi được');
 const navigation=terrainNavigation({hillRegions:hills,hillZones:hills.map(region=>region.loops),elevationPieces:[...stairs,bridge]});
 for(const path of [...stairs,bridge])for(let i=0;i<=50;i++){
  const t=i/50,x=path.route[0][0]*(1-t)+path.route[1][0]*t,y=path.route[0][1]*(1-t)+path.route[1][1]*t;
  assert.equal(terrainFootprintFree(null,x,y,.28,navigation),true,'vùng đi bộ bám sát tâm bậc và cầu');
 }
 assert.equal(terrainFootprintFree(null,9,13,.28,navigation),false,'sườn đồi cạnh bậc vẫn chặn');
 const collision=mapCollision({w,h,blk,cfg:{outline:{loops:[rect(0,0,w,h)],floorCollision:true}}});
 const routeFree=(start,end)=>{for(let i=0;i<=100;i++){const t=i/100;assert.equal(collision.free(start[0]+(end[0]-start[0])*t,start[1]+(end[1]-start[1])*t,.28),true,'đường đi liên tục');}};
 routeFree(...stairs[0].route);routeFree(stairs[0].route[1],left.point);
 routeFree(...bridge.route);routeFree(right.point,stairs[1].route[1]);routeFree(...stairs[1].route);
 assert.equal(elevationAt([...stairs,bridge],...left.point,hills),22,'nhân vật đứng đúng cao độ trên đỉnh bằng');
 assert.equal(elevationAt(stairs,...stairs[0].route[0],hills),0,'chân cầu thang cùng cao độ nền');
 assert.equal(collision.free(9,13,.28),false,'sườn đồi ngoài cầu thang bị chặn');
 assert.equal(hillSummitZones([{loops:[rect(5,5,21,21)],height:48}]).length,0,'đỉnh nhọn không thành mặt sàn đi bộ');
 const project=(x,y)=>[300+(x-y)*8,100+(x+y)*4],worldAt=(sx,sy)=>{const a=(sx-300)/8,b=(sy-100)/4;return {x:(a+b)/2,y:(b-a)/2};};
 for(const point of [left.point,[28,13],right.point]){
  const [sx,sy]=project(...point),picked=pickElevatedWalk(sx,sy-22*3,worldAt,project,3,[...stairs,bridge],hills);
  assert.ok(picked&&Math.hypot(picked.x-point[0],picked.y-point[1])<.1,'nhấp trên mặt cao chọn đúng tọa độ đi');
 }
});

test('nhân vật ở chân cầu thang phía gần camera được vẽ trước bậc',()=>{
 const stair={operation:'stair',route:[[10,20],[10,10]],width:3,layer:2};
 assert.equal(stairFootForeground([stair],10,21.8),2);
 assert.equal(stairFootForeground([stair],12,21.8),0,'ngoài mép thang không được ưu tiên');
 assert.equal(stairFootForeground([stair],10,23),0,'xa chân thang không được ưu tiên');
 assert.equal(stairFootForeground([{...stair,route:[[10,10],[10,20]]}],10,9),0,'thang phía sau đồi vẫn che đúng');
});

test('nhân vật trên nền trước chân đồi hiện nguyên thân, phía sau vẫn bị đồi che',()=>{
 const hill={loops:[rect(4,4,24,24)],layer:2,height:20};
 assert.equal(foregroundHillLayer([hill],14,25),2,'đứng trước mép đồi phải được vẽ sau đồi');
 assert.equal(foregroundHillLayer([hill],25,14),2,'mép chéo bên hông cũng phải đúng');
 assert.equal(foregroundHillLayer([hill],14,3),0,'đứng phía sau đồi vẫn bị che');
 assert.equal(foregroundHillLayer([hill],14,29),0,'ở xa đồi không cần ưu tiên');
 assert.equal(foregroundHillLayer([hill],35,14),0,'ngoài hình chiếu đồi không đổi tầng vẽ');
});

test('nhấp trên mặt đường mòn nghiêng chọn đúng tuyến đi thay vì hình chiếu dưới đồi',()=>{
 const hill={id:'trail-hill',loops:[rect(4,4,24,24)],height:20,layer:2};
 const trail={operation:'trail',hillId:hill.id,route:[[14,23],[14,10]],width:3,elevation:20,layer:2};
 const t=.62,x=14,y=23-13*t,height=hillSurfaceHeight(hill,x,y);
 const project=(px,py)=>[300+(px-py)*8,100+(px+py)*4];
 const worldAt=(sx,sy)=>{const a=(sx-300)/8,b=(sy-100)/4;return {x:(a+b)/2,y:(b-a)/2};};
 const [sx,sy]=project(x,y);
 const picked=pickElevatedWalk(sx,sy-height*3,worldAt,project,3,[trail],[hill]);
 assert.ok(picked&&Math.hypot(picked.x-x,picked.y-y)<.25,'mặt đường hiển thị phải chọn được');
 assert.ok(Math.abs(elevationAt([trail],picked.x,picked.y,[hill])-picked.height)<1,'độ cao di chuyển khớp mặt đường');
 assert.equal(terrainFootprintFree({hillRegions:[hill],elevationPieces:[trail]},picked.x,picked.y,.28),true);
 for(const fraction of [.15,.35,.65,.85]){
  const ry=23-13*fraction,rh=hillSurfaceHeight(hill,14,ry),[px,py]=project(14,ry);
  const hit=pickElevatedWalk(px,py-rh*3,worldAt,project,3,[trail],[hill]);
  assert.ok(hit&&Math.hypot(hit.x-14,hit.y-ry)<.35,'mọi đoạn trên đường mòn đều chọn được');
 }
});

test('mặt đường mòn ở góc isometric thực tế phải chọn và đi được suốt tuyến',()=>{
 const hill={id:'slope',loops:[rect(4,4,24,24)],height:20,layer:2};
 const route=autoHillRoute([hill],[14,23],3,[30,30]);
 const trail={operation:'trail',hillId:hill.id,route:[route.start,route.end],width:3,elevation:route.height,layer:2};
 const outline={hillRegions:[hill],hillZones:[hill.loops],elevationPieces:[trail]};
 const project=(x,y)=>[500+(x-y)*12,100+(x+y)*6],unit=7.04;
 const worldAt=(sx,sy)=>{const a=(sx-500)/12,b=(sy-100)/6;return {x:(a+b)/2,y:(b-a)/2};};
 for(let i=1;i<=100;i++){
  const a=(i-1)/100,b=i/100,point=t=>[route.start[0]+(route.end[0]-route.start[0])*t,route.start[1]+(route.end[1]-route.start[1])*t];
  const from=point(a),to=point(b);
  assert.equal(terrainFootprintFree(outline,...to,.28),true,'liên tục dọc đường mòn '+i);
  assert.equal(elevationStepAllowed([trail],[hill],...from,...to),true,'cao độ liên tục '+i);
 }
 for(let i=1;i<20;i++)for(const offset of [-.85,0,.85]){
  const t=i/20,x=route.start[0]+(route.end[0]-route.start[0])*t,y=route.start[1]+(route.end[1]-route.start[1])*t;
  const dx=route.end[0]-route.start[0],dy=route.end[1]-route.start[1],len=Math.hypot(dx,dy);
  const px=x-dy/len*offset,py=y+dx/len*offset;
  const [sx,sy]=project(px,py),z=hillSurfaceHeight(hill,x,y);
  const hit=pickPlanarWalk(sx,sy-z*unit,worldAt,project,unit,[trail],[hill]);
  assert.ok(hit&&Math.hypot(hit.x-px,hit.y-py)<.5,'nhấp trên đoạn '+i+' mép '+offset);
  assert.equal(hit.piece,trail,'ưu tiên mặt đường đang hiển thị');
  assert.equal(terrainFootprintFree(outline,hit.x,hit.y,.28),true,'đoạn '+i+' phải đi được');
 }
});

test('bản đồ lưu hình mẫu lệch tuyến vẫn đi và đứng đúng trên bậc thang thật',()=>{
 const hill={id:'h',loops:[rect(4,4,24,24)],height:20,layer:2};
 const route=autoHillRoute([hill],[14,22],3,[30,30]);
 const stair={operation:'stair',hillId:'h',route:[route.start,route.end],loops:[rect(1,1,3,3)],width:3,elevation:20,layer:2};
 const outline={hillRegions:[hill],hillZones:[hill.loops],elevationPieces:[stair]};
 const middle=stair.route[0].map((v,i)=>(v+stair.route[1][i])/2);
 assert.ok(!pointInRegions(middle,[stair.loops]),'hình mẫu cũ không trùng tuyến thang');
 assert.ok(pointInRegions(middle,[walkPieceLoops(stair)]),'vùng đi dùng chân thang thật');
 assert.equal(terrainFootprintFree(outline,...middle,.28),true);
 assert.ok(elevationAt([stair],...middle,[hill])>0,'chân nhân vật nằm trên mặt bậc');
 assert.equal(layerAt([stair],[hill],...middle),2);
 const approach=[route.start[0]+(route.start[0]-route.end[0])*.05,route.start[1]+(route.start[1]-route.end[1])*.05];
 assert.ok(pointInRegions(approach,[walkApproachLoops(stair)]));
 assert.equal(layerAt([stair],[hill],...approach),2,'người ở chân bậc được vẽ trước cầu thang');
 assert.equal(terrainFootprintFree(outline,6,14,.28),false,'sườn núi ngoài tuyến bị chặn');
 const project=(x,y)=>[300+(x-y)*8,100+(x+y)*4],worldAt=(sx,sy)=>{const a=(sx-300)/8,b=(sy-100)/4;return {x:(a+b)/2,y:(b-a)/2};};
 const [sx,sy]=project(...middle),height=elevationAt([stair],...middle,[hill]);
 const picked=pickElevatedWalk(sx,sy-height*3,worldAt,project,3,[stair],[hill]);
 assert.ok(picked&&Math.hypot(picked.x-middle[0],picked.y-middle[1])<1,'nhấp lên bậc chọn tọa độ trên thang');
 for(let i=1;i<40;i++){
  const t=(i+.35)/40,point=stair.route[0].map((v,j)=>v+(stair.route[1][j]-v)*t);
  const z=elevationAt([stair],...point,[hill]),[px,py]=project(...point);
  const target=pickElevatedWalk(px,py-z*3,worldAt,project,3,[stair],[hill]);
  assert.ok(target&&Math.hypot(target.x-point[0],target.y-point[1])<.45,'nhấp đúng bậc '+i);
  assert.equal(terrainFootprintFree(outline,target.x,target.y,.28),true,'đi được ở bậc '+i);
 }
 for(let i=0;i<39;i++){
  const a=(i+.35)/40,b=(i+1.35)/40;
  const from=stair.route[0].map((v,j)=>v+(stair.route[1][j]-v)*a),to=stair.route[0].map((v,j)=>v+(stair.route[1][j]-v)*b);
  assert.equal(elevationStepAllowed([stair],[hill],...from,...to),true,'bậc liên tục '+i);
 }
 const top=hillSummitMarkers([hill])[0].point;
 assert.equal(elevationStepAllowed([stair],[hill],top[0],top[1],top[0]+.08,top[1]),true,'mặt đỉnh đi ngang được');
 const side=[middle[0]+2,middle[1]];
 if(!pointInRegions(side,[walkPieceLoops(stair)]))assert.equal(elevationStepAllowed([stair],[hill],...side,...middle),false,'không bước ngang từ sườn lên thang ở giữa đồi');
 let raised=false;
 const ctx={save(){},restore(){},beginPath(){},moveTo(x,y){if(y<0)raised=true;},lineTo(x,y){if(y<0)raised=true;},closePath(){},fill(){}};
 drawRaisedHillCollision(ctx,[hill],[stair],(x,y)=>[x,y],2);
 assert.ok(raised,'vùng chặn được vẽ trên sườn nâng cao thay vì hình chiếu phẳng');
 let up=false,walkFaces=0;
 const reachCtx={save(){},restore(){},beginPath(){},moveTo(x,y){if(y<0)up=true;},lineTo(x,y){if(y<0)up=true;},closePath(){},fill(){walkFaces++;}};
 drawElevatedReach(reachCtx,[stair],[hill],()=>true,(x,y)=>[x,y],2);
 assert.ok(up&&walkFaces>5,'vùng đi được chiếu lên mặt từng bậc và mặt đỉnh');
});

test('viền đánh dấu toàn mặt đỉnh và điểm nối giữ nguyên mép do người thiết kế chọn',()=>{
 const hill={id:'a',loops:[rect(4,4,24,24)],height:22};
 const top=hillSummitZones([hill])[0],left=upperHillLanding(hill,[5,14]),right=upperHillLanding(hill,[23,14]);
 assert.ok(left[0]<12&&right[0]>16,'hai mép mặt đỉnh là hai đầu cầu khác nhau');
 assert.ok(pointInRegions(left,[top])&&pointInRegions(right,[top]));
 let moves=0,lines=0,labels=0;
 const ctx={save(){},restore(){},beginPath(){},moveTo(){moves++;},lineTo(){lines++;},closePath(){},fill(){},stroke(){},fillText(){labels++;}};
 drawSummitMarkers(ctx,[hill],(x,y)=>[x,y],1);
 assert.ok(moves>=1&&lines>=12&&labels===1,'đường viền bao toàn bộ đỉnh thay vì chỉ vẽ vòng ở tâm');
 const route=autoHillRoute([hill],[14,23],3,[30,30]),piece={operation:'stair',route:[route.start,route.end],loops:[hillCorridor([route.start,route.end],3)],width:3,elevation:22};
 const walk=elevationWalkMask([piece],30,30,[hill]);
 assert.equal(walk[22*30+14],1,'lối đi mở rộng qua chân bậc vào nền thường');
});

test('cầu thang nối hai đỉnh khác cao độ vẫn là một tuyến đi liên tục',()=>{
 const w=55,h=25,hills=[{id:'low',loops:[rect(4,4,18,20)],height:12},{id:'high',loops:[rect(36,4,50,20)],height:24}];
 const [left,right]=hillSummitMarkers(hills),stairs={operation:'ridgeStair',route:[left.point,right.point],loops:[hillCorridor([left.point,right.point],3)],width:3,startElevation:12,endElevation:24,elevation:24};
 const walk=elevationWalkMask([stairs],w,h,hills),hillBlock=rasterWater(hills.map(hill=>hill.loops),w,h);
 const blk=hillBlock.map((v,i)=>v&&!walk[i]?1:0),collision=mapCollision({w,h,blk,cfg:{outline:{loops:[rect(0,0,w,h)],floorCollision:true}}});
 for(let i=0;i<=100;i++){
  const t=i/100,x=left.point[0]+(right.point[0]-left.point[0])*t,y=left.point[1]+(right.point[1]-left.point[1])*t;
  assert.equal(collision.free(x,y,.28),true);
 }
 assert.equal(elevationAt([stairs],...left.point,hills),12);
 assert.equal(elevationAt([stairs],...right.point,hills),24);
});

test('cầu thang khoét hình chiếu của sườn đồi và chạm mặt trên',()=>{
 const hill={id:'hill-1',loops:[rect(0,0,20,20)],height:10,layer:2};
 const route=autoHillRoute([hill],[4,10],2,[20,20]);
 const stair={operation:'stair',hillId:hill.id,route:[route.start,route.end],width:2,loops:[rect(0,8,6,12)],elevation:10};
 let cuts=0,high=Infinity;
 const fills=[];
 const ctx={canvas:{width:400,height:400},save(){},restore(){},beginPath(){},rect(){},moveTo(x,y){high=Math.min(high,y);},lineTo(x,y){high=Math.min(high,y);},closePath(){},clip(){cuts++;},fill(){fills.push(this.fillStyle);},stroke(){}};
 drawRaisedHills(ctx,[hill],(x,y)=>[x,y],2,[stair]);
 assert.equal(cuts,0,'các mặt núi được cắt hình học, không che bằng mặt nạ màn hình');
 assert.ok(fills.includes('#4d563c'),'chân núi vẫn có vật liệu đá bên dưới bậc');
 assert.ok(high<0);
 assert.equal(pointInRegions(route.end,[hillContours(hill.loops,hill.height)[2]]),true);
 assert.equal(hillSurfaceHeight(hill,...route.end),hill.height,'đầu trên chạm mặt cao nhất');
 assert.equal(hillSurfaceHeight(hill,...route.start),0,'đầu dưới chạm nền');
 assert.equal(hillCorridor(stair.route,stair.width).length,4);
});

test('bậc được đục ngang bằng vào núi, không còn là tấm dốc nghiêng',()=>{
 const stair={operation:'stair',loops:[rect(0,0,10,4)],route:[[0,2],[10,2]],width:2,elevation:10,endElevation:10};
 let points=[],faces=[];
 const ctx={save(){},restore(){},beginPath(){points=[];},moveTo(x,y){points.push([x,y]);},lineTo(x,y){points.push([x,y]);},closePath(){},fill(){faces.push({points:[...points],color:this.fillStyle});},stroke(){}};
 drawElevationPiece(ctx,stair,(x,y)=>[x,0],1);
 const treads=faces.filter(face=>face.color==='#7e896a'||face.color==='#899477');
 assert.equal(treads.length,20);
 for(const tread of treads)assert.equal(new Set(tread.points.map(point=>point[1])).size,1,'mỗi mặt bậc phải nằm ngang');
 assert.equal(treads.at(-1).points[0][1],-10,'bậc cuối ngang với đỉnh núi');
 assert.deepEqual(hillCorridor(stair.route,2),[[0,3],[10,3],[10,1],[0,1]]);
 for(let i=0;i<20;i++){
  const x=(i+.5)/2;
  assert.equal(elevationAt([stair],x,2),stairTreadElevation(stair,x,2),'chân nhân vật ở đúng mặt bậc '+i);
  assert.equal(elevationAt([stair],x,2),10*(i+1)/20,'không nội suy độ cao theo hình chiếu đáy');
 }
});
