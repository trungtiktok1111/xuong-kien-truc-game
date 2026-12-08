import {play2D} from '../src/play2d.js';

const image=url=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('Không nạp được '+url));img.src=url;});
const tile=(sid,idx=0)=>1+((sid*4096+idx)*8);
async function main(){
  const floor=await (await fetch('../nen/kenney-nong-trai.json')).json();
  const floorImage=await image(floor.atlas);
  const sheets=Array.from({length:4},(_,i)=>({name:'Trống '+i,tw:16,margin:0,cols:1,rows:1}));
  sheets.push({name:'Nền đất Kenney',img:floorImage,tw:256,margin:0,cols:8,rows:6,iso:2,cy:64});
  for(const [name,file] of [['Kiếm khách','hero.png'],['Đình','pavilion.png'],['Trúc','bamboo.png'],['Kiếm','sword.png']]){
    const original=await image('../demo-wuxia/'+file),canvas=document.createElement('canvas');canvas.width=canvas.height=512;
    const ctx=canvas.getContext('2d'),scale=Math.min(490/original.width,490/original.height),w=original.width*scale,h=original.height*scale;
    ctx.drawImage(original,(512-w)/2,512-h-4,w,h);
    const img=await image(canvas.toDataURL('image/png'));sheets.push({name,img,tw:512,margin:0,cols:1,rows:1});
  }
  const W=24,H=24,layers=Array.from({length:4},()=>new Array(W*H).fill(0));
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)layers[0][y*W+x]=tile(4,((x+y)%11===0)?8:4);
  const deco=(id,x,y,sid,sc,walk=false)=>({id,t:'deco',x,y,name:id,tile:{sid,idx:0},placedProp:true,sc,fx:2,fy:2,walk,flat:false});
  const ents=[{id:'start',t:'start',x:11,y:10},deco('Đình Thanh Trúc',6,5,6,1.5),
    ...[[4,9],[7,13],[17,6],[19,12],[5,18],[15,19]].map(([x,y],i)=>deco('Trúc '+i,x,y,7,1.4)),
    {id:'companion',t:'npc',name:'Đồng đội Thanh Lam',x:10,y:12,tile:{sid:5,idx:0},partyMember:true,text:'Lên đường thôi.'},
    {id:'merchant',t:'npc',name:'Thương nhân',x:14,y:8,tile:{sid:5,idx:0},text:'Cửa hàng còn thiếu hệ giao dịch.'},
    {id:'boss',t:'enemy',name:'Thủ lĩnh trấn',boss:true,x:17,y:15,hp:24,dmg:1,spd:0,ai:'still',tile:{sid:5,idx:0}},
    {id:'enemy2',t:'enemy',name:'Kiếm khách',x:18,y:11,hp:8,dmg:1,spd:0,ai:'still',tile:{sid:5,idx:0}},
    {id:'chest',t:'chest',name:'Rương',x:8,y:15,gives:'coin',amt:3}];
  const anim={id:'kiem-khach-tinh',name:'Kiếm khách (ảnh tĩnh)',visualScale:.06,st:{idle:{src:['Kiếm khách'],n:1,dirs:1,fps:1},atk:{src:['Kiếm khách'],n:1,dirs:1,fps:1},atk2:{src:['Kiếm khách'],n:1,dirs:1,fps:1}}};
  const cfg={view:'iso',presentation:'rpg',heroName:'Kiếm khách',hero:{sid:5,idx:0},heroAnim:anim.id,anims:[anim],hp:120,dmg:3,spd:4,rng:1.6,win:'explore',cameraZoom:1.05,
    autoObjectCollision:false,heroLevel:30,skillPoints:3,skillTree:[{state:'atk',name:'Kiếm thức',requiredLevel:1,maxRank:3,initialRank:1,damagePerRank:2},{state:'atk2',name:'Kiếm khí',requiredLevel:20,maxRank:3,initialRank:1,damagePerRank:3,prerequisite:'atk'}],
    equipment:{weapon:{name:'Thanh kiếm',damage:2,icon:{sid:8,idx:0},tile:{sid:8,idx:0}},body:{name:'Đạo bào',hp:15}}};
  const M={name:'Sân Thanh Trúc · cảnh kiểm chứng',format:'thk-map-1',w:W,h:H,layers,blk:new Array(W*H).fill(0),ents,cfg};
  document.getElementById('load').remove();
  play2D({M,sheets,published:true,escapeExit:false});
}
main().catch(error=>{document.getElementById('load').textContent='Lỗi cảnh mẫu: '+error.message;console.error(error);});
