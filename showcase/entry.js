import {play2D} from '../src/play2d.js';
import {unzipSync} from 'fflate';

const image=url=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('Không nạp được '+url));img.src=url;});
const tile=(sid,idx=0)=>1+((sid*4096+idx)*8);
async function main(){
  const floor=await (await fetch('../nen/thieu-lam.json')).json();
  const floorImage=await image(floor.atlas);
  const sheets=Array.from({length:4},(_,i)=>({name:'Trống '+i,tw:16,margin:0,cols:1,rows:1}));
  sheets.push({name:'Nền đá Thiếu Lâm',img:floorImage,tw:256,margin:0,cols:8,rows:4,iso:2,cy:64});
  for(const [name,file] of [['Kiếm khách','hero.png'],['Đình','pavilion.png'],['Trúc','bamboo.png'],['Kiếm','sword.png']]){
    const original=await image('../demo-wuxia/'+file),canvas=document.createElement('canvas');canvas.width=canvas.height=512;
    const ctx=canvas.getContext('2d'),scale=Math.min(490/original.width,490/original.height),w=original.width*scale,h=original.height*scale;
    ctx.drawImage(original,(512-w)/2,512-h-4,w,h);
    const img=await image(canvas.toDataURL('image/png'));sheets.push({name,img,tw:512,margin:0,cols:1,rows:1});
  }
  const archive=unzipSync(new Uint8Array(await (await fetch('../assets/kenney-dungeon-demo.zip')).arrayBuffer()));
  const props={};
  for(const name of ['stoneWall_E','stoneWall_W','stoneWallArchway_E','stoneWallCorner_E','stoneColumn_E','barrelsStacked_E','woodenCrates_E','stairs_E']){
    const file=archive['Isometric/'+name+'.png'];if(!file)throw Error('Thiếu mảnh '+name);
    const url=URL.createObjectURL(new Blob([file],{type:'image/png'}));
    try{const source=await image(url),canvas=document.createElement('canvas');canvas.width=canvas.height=512;
      const ctx=canvas.getContext('2d');
      if(name.startsWith('stoneWall')){
        // These PNGs carry wide, asymmetric transparent margins. Normalize the actual masonry
        // into a common ground anchored frame so adjacent one-cell segments meet visually.
        const srcX=name==='stoneWall_W'?95:0;
        ctx.drawImage(source,srcX,227,161,237,106,70,300,442);
      }else ctx.drawImage(source,128,0);
      const img=await image(canvas.toDataURL('image/png'));
      props[name]=sheets.length;sheets.push({name,img,tw:512,margin:0,cols:1,rows:1});
    }finally{URL.revokeObjectURL(url);}
  }
  const W=24,H=24,layers=Array.from({length:4},()=>new Array(W*H).fill(0));
  // A stone square, grass verges and two roads share the same 2:1 tile grid.
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
    const plaza=x>=7&&x<=17&&y>=6&&y<=17;
    const road=Math.abs(x-12)<=1||Math.abs(y-12)<=1;
    const idx=plaza?((x+y)%7===0?4:0):road?((x+y)%5===0?7:3):((x*7+y*3)%9===0?6:2);
    layers[0][y*W+x]=tile(4,idx);
  }
  const deco=(id,x,y,sid,sc,walk=false)=>({id,t:'deco',x,y,name:id,tile:{sid,idx:0},placedProp:true,sc,fx:2,fy:2,walk,flat:false});
  const stone=(name,x,y,kind,sc=2)=>({...deco(name,x,y,props[kind],sc),fx:1,fy:1});
  const walls=[];
  for(let x=7;x<=17;x++)walls.push(stone('Tường Bắc '+x,x,5,x===12?'stoneWallArchway_E':'stoneWall_E'));
  for(let y=6;y<=11;y++)walls.push(stone('Tường Tây '+y,6,y,'stoneWall_W'));
  for(const [x,y] of [[7,6],[17,6],[7,11],[16,14]])walls.push(stone('Cột đá '+x+'-'+y,x,y,'stoneColumn_E',1.35));
  walls.push(stone('Thùng hàng',16,9,'barrelsStacked_E',1.3),stone('Kiện hàng',17,10,'woodenCrates_E',1.3));
  const actor=(id,t,name,x,y,extra={})=>({id,t,name,x,y,tile:{sid:5,idx:0},visualScale:.78,...extra});
  const ents=[{id:'start',t:'start',x:11,y:10},deco('Đình Thanh Trúc',5,5,6,2.2),
    ...walls,
    ...[[3,8],[5,11],[4,15],[7,18],[19,5],[21,9],[18,18],[20,16]].map(([x,y],i)=>deco('Trúc '+i,x,y,7,1.7)),
    actor('companion','npc','Đồng đội Thanh Lam',10,12,{partyMember:true,text:'Lên đường thôi.'}),
    actor('merchant','npc','Thương nhân',15,8,{text:'Cửa hàng chưa có hệ mua bán.'}),
    actor('guardA','npc','Hộ vệ Bắc Môn',8,8,{text:'Sân luyện ở phía Đông.'}),
    actor('guardB','npc','Hộ vệ Nam Môn',16,13,{text:'Hãy đi theo lối lát đá.'}),
    actor('master','npc','Sư phụ Thanh Trúc',12,7,{text:'Rèn luyện võ công trước khi giao đấu.'}),
    actor('discipleA','npc','Đệ tử A',9,16,{text:'Đang luyện kiếm.'}),
    actor('discipleB','npc','Đệ tử B',14,16,{text:'Đang luyện kiếm.'}),
    actor('boss','enemy','Thủ lĩnh trấn',17,15,{boss:true,hp:24,dmg:1,spd:0,ai:'still'}),
    actor('enemy2','enemy','Kiếm khách lạ',18,11,{hp:8,dmg:1,spd:0,ai:'still'}),
    actor('enemy3','enemy','Kiếm khách lạ',19,14,{hp:8,dmg:1,spd:0,ai:'still'}),
    {id:'chest',t:'chest',name:'Rương',x:8,y:15,gives:'coin',amt:3}];
  const anim={id:'kiem-khach-tinh',name:'Kiếm khách (ảnh tĩnh)',visualScale:1,st:{idle:{src:['Kiếm khách'],n:1,dirs:1,fps:1},atk:{src:['Kiếm khách'],n:1,dirs:1,fps:1},atk2:{src:['Kiếm khách'],n:1,dirs:1,fps:1}}};
  const cfg={view:'iso',presentation:'rpg',heroName:'Kiếm khách',hero:{sid:5,idx:0},heroAnim:anim.id,anims:[anim],hp:120,dmg:3,spd:4,rng:1.6,win:'explore',cameraZoom:1.05,
    autoObjectCollision:true,heroLevel:30,skillPoints:3,skillTree:[{state:'atk',name:'Kiếm thức',icon:{sid:8,idx:0},requiredLevel:1,maxRank:3,initialRank:1,damagePerRank:2},{state:'atk2',name:'Kiếm khí',icon:{sid:8,idx:0},requiredLevel:20,maxRank:3,initialRank:1,damagePerRank:3,prerequisite:'atk'}],
    equipment:{weapon:{name:'Thanh kiếm',damage:2,icon:{sid:8,idx:0},tile:{sid:8,idx:0}},body:{name:'Đạo bào',hp:15}}};
  const M={name:'Sân Thanh Trúc · cảnh kiểm chứng',format:'thk-map-1',w:W,h:H,layers,blk:new Array(W*H).fill(0),ents,cfg};
  document.getElementById('load').remove();
  play2D({M,sheets,published:true,escapeExit:false});
}
main().catch(error=>{document.getElementById('load').textContent='Lỗi cảnh mẫu: '+error.message;console.error(error);});
