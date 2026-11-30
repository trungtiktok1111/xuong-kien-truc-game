import {outlineLevels} from './outlineLevels.js';
// Coordinates are authored on a 100 × 100 planning grid and scaled to the map.
const oval=(kind,x,y,rx,ry)=>({kind,oval:[x,y,rx,ry]});
const box=(kind,x,y,w,h)=>({kind,box:[x,y,w,h]});
const naturalPaths=new Set(['river','stream','trail']);
function path(kind,width,...points){
 if(!naturalPaths.has(kind)||points.length<6)return {kind,width,xy:points};
 const xy=points.slice(0,2);
 for(let i=2;i<points.length-2;i+=2){
  const x=points[i],y=points[i+1];
  const [ax,ay,bx,by]=[points[i-2],points[i-1],points[i+2],points[i+3]];
  const before=Math.min(.32,9/Math.hypot(x-ax,y-ay)),after=Math.min(.32,9/Math.hypot(x-bx,y-by));
  const l=x+(ax-x)*before,m=y+(ay-y)*before,r=x+(bx-x)*after,n=y+(by-y)*after;
  for(let step=0;step<=6;step++){
   const t=step/6,u=1-t;
   xy.push(u*u*l+2*u*t*x+t*t*r,u*u*m+2*u*t*y+t*t*n);
  }
 }
 xy.push(...points.slice(-2));
 return {kind,width,xy};
}
const main=(...xy)=>path('main',5,...xy);
const branch=(...xy)=>path('branch',3,...xy);
const forest=(...args)=>oval('forest',...args);
const mountain=(...args)=>oval('mountain',...args);
const river=(...xy)=>path('river',8,...xy);
const stream=(...xy)=>path('stream',3,...xy);
const plaza=(...args)=>box('plaza',...args);
const farm=(...args)=>box('farm',...args);

function group(group,profile,rows){
 return rows.map(([id,name,w,h,shapes,lots=[]])=>({id,name,group,profile,w,h,shapes,lots}));
}

const legacySurfaceLevels=[
 ...group('Đồng bằng và rừng','plain',[
  ['doi-co','Đồi Cỏ Ba Lối',72,64,[oval('meadow',52,46,34,34),forest(16,17,24,19),forest(74,87,17,17),main(0,52,33,52,63,44,86,54,100,54),branch(33,52,38,20,61,10),path('trail',2,63,44,65,66,83,77)]],
  ['rung-cua','Rừng Cửa Bắc',76,72,[forest(50,46,58,53),oval('meadow',40,49,30,21),main(50,0,50,27,38,48,50,73,50,100),path('trail',2,38,48,11,55,15,76,50,73)]],
  ['dong-gio','Đồng Gió và Rặng Trúc',80,60,[oval('meadow',40,57,43,39),forest(77,63,20,37),farm(6,8,50,18),main(0,74,31,74,61,36,88,27,100,27),branch(31,74,24,25)]],
  ['bai-trong','Bãi Trống Giữa Rừng',72,72,[forest(49,49,58,57),oval('meadow',48,51,31,27),main(0,52,100,52),path('trail',2,22,52,34,34,62,34,77,52,62,69,35,69,22,52)]],
  ['dong-ven-ruong','Đồng Cỏ Ven Ruộng',76,64,[farm(3,7,63,31),farm(49,64,49,31),forest(87,45,17,18),main(15,100,15,62,36,49,75,49,88,17,100,17),branch(36,49,36,27),branch(75,49,63,82)]],
 ]),
 ...group('Núi và tông môn','temple',[
  ['ai-da','Ải Đá Hai Vách',84,70,[forest(50,49,45,48),mountain(37,22,28,22),mountain(58,80,36,22),main(0,51,25,51,55,43,79,51,100,51),plaza(74,48,20,16)],[[80,55]]],
  ['son-mon','Sơn Môn Ba Sân',80,84,[mountain(15,14,22,29),mountain(86,17,18,34),forest(56,47,43,44),plaza(31,15,38,16),plaza(35,42,30,14),plaza(27,69,46,15),main(50,100,50,0)],[[38,19],[55,72],[37,73]]],
  ['dai-tren-ho','Đài Đá Bên Hồ',80,70,[mountain(10,20,22,30),forest(56,14,25,17),oval('lake',73,59,22,30),plaza(52,14,26,19),main(0,70,35,70,50,55,50,20,65,20),path('trail',2,50,55,48,83,76,88)],[[56,24],[68,24]]],
  ['doi-bac','Đồi Bắc Đường Chữ Chi',84,76,[mountain(24,21,26,22),mountain(72,67,33,29),forest(33,71,29,28),main(13,100,13,76,48,58,28,42,76,33,86,14,100,14),plaza(76,8,18,17)],[[81,19]]],
  ['thung-lung','Thung Lũng Nối Hai Cổng',86,72,[mountain(50,1,45,27),mountain(49,95,41,24),forest(73,44,27,26),stream(26,0,34,35,28,58,43,100),main(0,31,24,31,44,53,68,53,85,68,100,68),plaza(49,56,17,14)],[[52,59]]],
 ]),
 ...group('Thôn trang','village',[
  ['thon-lua','Thôn Lúa Hai Bờ',82,66,[farm(3,5,39,31),farm(61,68,36,28),stream(50,0,54,39,48,72,53,100),main(0,46,100,46),branch(30,46,30,87),branch(72,46,72,14),oval('pond',24,74,9,11)],[[15,49],[33,63],[68,30],[76,51]]],
  ['xom-ao','Xóm Ao Sen',74,66,[oval('pond',48,47,19,24),farm(59,75,35,21),forest(13,15,17,16),main(0,59,27,59,35,77,60,77,72,59,100,59),branch(27,59,25,25,62,24,72,59)],[[31,25],[69,28],[80,62]]],
  ['ruong-bac','Xóm Ruộng Bậc',86,68,[forest(24,14,25,17),farm(7,34,46,19),farm(16,58,39,15),farm(29,77,34,19),main(0,78,22,78,59,52,59,21,100,21),branch(59,52,90,53)],[[65,24],[77,25],[75,55]]],
  ['bo-muong','Làng Bờ Mương',76,72,[path('canal',4,0,56,56,56,56,100),farm(3,62,47,30),farm(62,8,34,35),main(13,100,13,42,45,42,71,20,100,20),branch(45,42,45,79,83,79)],[[21,34],[37,45],[56,45],[75,23]]],
  ['cho-thon','Chợ Thôn Ngã Ba',78,64,[farm(5,7,37,30),forest(77,76,24,21),plaza(40,32,24,29),main(0,48,100,48),branch(50,48,50,100),path('lane',2,61,36,80,25,88,48)],[[42,36],[56,36],[52,55],[57,68]]],
  ['thanh-thon-dong-lua','Thành Thôn Đồng Lúa',96,78,[farm(2,4,32,30),farm(4,67,34,29),farm(65,5,32,28),farm(65,68,31,28),forest(50,12,13,15),forest(53,88,15,13),stream(48,0,52,28,49,53,53,78,50,100),main(0,50,100,50),branch(34,50,34,23),branch(65,50,65,77),path('bridge',7,48,50,54,50)],[[24,39],[28,61],[71,38],[75,63]]],
 ]),
 ...group('Thành thị','city',[
  ['pho-ban-co','Phố Bàn Cờ',90,76,[plaza(13,12,74,76),main(0,50,100,50),main(50,0,50,100),...[25,75].map(y=>branch(18,y,82,y)),...[25,75].map(x=>branch(x,20,x,80))],[[29,27],[59,29],[35,61],[62,64],[77,55]]],
  ['tran-hai-cau','Trấn Hai Cầu',88,76,[river(52,0,49,36,55,64,53,100),plaza(13,18,26,48),plaza(64,36,22,48),main(0,30,80,30,80,69,100,69),branch(22,30,22,69,80,69)],[[28,34],[30,58],[66,34],[83,58]]],
  ['cho-duong-vong','Chợ Đường Vòng',86,74,[plaza(30,26,40,49),main(0,50,20,50,30,22,73,22,81,50,100,50),main(20,50,30,76,73,76,81,50),branch(51,22,51,76)],[[40,35],[56,35],[38,60],[60,59]]],
  ['pho-kenh','Phố Kênh Vuông',92,80,[plaza(13,13,71,73),path('canal',5,0,21,67,21,67,79,100,79),main(0,39,44,39,44,61,100,61),branch(23,12,23,81),branch(81,20,81,91)],[[27,28],[27,46],[46,46],[71,49],[83,66]]],
  ['quan-thanh','Quảng Trường Bốn Ngả',80,80,[forest(10,10,17,19),forest(92,91,18,18),plaza(30,27,40,46),main(0,50,100,50),main(50,0,50,100),branch(15,73,85,73),branch(15,28,85,28)],[[34,33],[59,34],[35,61],[59,61]]],
  ['pho-co-san-sat','Phố Cổ San Sát Bờ Kênh',112,88,[plaza(10,11,80,78),main(0,48,100,48),main(50,0,50,100),...[25,75].map(y=>branch(12,y,88,y)),...[20,40,60,80].map(x=>branch(x,12,x,88)),path('canal',4,0,90,100,90),path('bridge',8,46,90,54,90)],[... [18,31,44,57,70,83].flatMap(x=>[[x,18],[x,34],[x,58],[x,76]])]],
  ['kinh-thanh-hao-nuoc','Kinh Thành Hào Nước',108,92,[forest(8,8,18,20),forest(92,8,18,20),forest(8,92,18,20),forest(92,92,18,20),plaza(25,23,50,54),path('canal',5,4,16,96,16,96,84,4,84,4,16),main(0,50,25,50,75,50,100,50),main(50,0,50,23,50,77,50,100),path('bridge',8,4,50,25,50),path('bridge',8,75,50,96,50),path('bridge',8,50,4,50,23),path('bridge',8,50,77,50,96)],[[31,31],[41,31],[59,31],[69,31],[31,69],[41,69],[59,69],[69,69]]],
  ['ben-cho-song','Bến Chợ Hai Bờ',104,82,[plaza(8,15,28,66),plaza(64,15,28,66),river(48,0,50,24,47,48,51,76,49,100),main(0,47,43,47,57,47,100,47),branch(20,15,20,85),branch(80,15,80,85),path('bridge',9,43,47,57,47),path('lane',3,46,36,42,31,38,27),path('lane',3,57,62,61,68,65,73)],[[18,22],[28,28],[18,66],[28,74],[70,22],[82,30],[70,65],[82,75]]],
 ]),
 ...group('Sông, hồ và đầm','plain',[
  ['ho-dao','Hồ Đảo Giữa',84,72,[oval('lake',50,50,32,34),oval('meadow',51,49,10,13),main(0,50,100,50),path('trail',2,16,50,17,79,44,91,77,84,85,50)]],
  ['nga-song','Ngã Ba Sông',84,74,[river(61,0,60,37,53,66,58,100),river(0,79,24,75,53,66),main(0,36,33,36,76,36,76,65,100,65),branch(33,36,33,92),forest(17,15,20,17)]],
  ['dam-lau','Đầm Lau Nhiều Ao',80,72,[oval('wetland',53,47,40,45),oval('pond',33,32,10,15),oval('pond',57,36,9,19),oval('pond',68,72,15,12),main(0,56,40,56,54,65,79,38,100,38),path('trail',2,40,56,29,77,18,88)]],
  ['suoi-go','Suối Uốn Qua Gò',74,82,[forest(24,27,25,26),mountain(21,24,10,13),stream(60,0,62,24,43,37,57,68,42,100),main(26,0,26,48,80,48,81,100),path('trail',2,26,48,29,76,56,76,81,85)]],
  ['kenh-doc','Kênh Dọc Đồng Mía',82,68,[farm(4,7,37,52),farm(63,35,35,59),path('canal',5,49,0,49,100),path('canal',3,49,58,77,58,77,100),main(0,71,61,71,61,23,100,23),branch(29,71,29,28)]],
 ]),
 ...group('Ven biển','coast',[
  ['bai-cat-dai','Bãi Cát Dài',85,68,[box('sand',69,0,31,100),box('sea',81,0,19,100),forest(22,21,23,24),main(0,55,68,55,70,82),path('lane',2,74,8,74,92)],[[49,48],[59,59]]],
  ['cua-song','Cửa Sông Bến Chài',90,72,[box('sand',71,0,29,100),box('sea',85,0,15,100),river(40,0,41,29,47,50,86,63),main(0,26,70,26,70,80),branch(19,26,19,77,70,77)],[[56,29],[74,31],[73,73]]],
  ['vinh-cat','Vịnh Cát Lưỡi Liềm',86,76,[oval('sand',94,53,48,39),oval('sea',99,53,45,31),forest(22,33,22,25),main(0,35,38,35,43,55,38,77,20,88),path('trail',2,43,55,55,35,74,16)],[[32,39],[26,78]]],
  ['mui-da','Mũi Đá và Đường Ven Bờ',88,74,[box('sea',83,0,17,100),oval('sand',76,60,17,25),mountain(70,23,21,24),forest(42,19,16,17),main(0,37,35,37,51,54,75,54,76,76)],[[57,57],[66,57]]],
  ['dam-pha','Đầm Phá Sau Cồn Cát',86,80,[box('sand',75,0,25,100),box('sea',90,0,10,100),oval('wetland',54,45,32,46),oval('lake',58,45,24,32),main(0,50,28,50,28,81,78,81,78,65),path('lane',3,18,31,18,11,80,11,80,66)],[[22,56],[81,66]]],
  ['lang-chai-cua-song','Làng Chài Cửa Sông',100,80,[box('sand',70,0,30,100),box('sea',84,0,16,100),river(45,0,48,26,56,51,82,70,88,100),main(0,50,42,50,56,50,76,67,83,88),branch(15,50,15,22),branch(32,50,32,78),path('bridge',8,42,50,56,50),path('lane',3,56,50,70,35,85,34)],[[17,32],[28,32],[16,69],[30,68],[62,28],[72,27],[62,45],[72,48]]],
 ]),
 ...group('Biển','coast',[
  ['sea-cape','Mũi đất giữa biển',92,76,[box('sea',74,0,26,100),oval('sand',45,50,27,31),path('trail',5,0,50,59,50)]],
  ['sea-inlet','Vịnh biển ôm bờ',92,76,[box('sand',0,0,100,100),oval('sea',99,50,69,34),path('trail',3,10,20,26,35,26,65,10,80)]],
 ]),
 ...group('Sông','plain',[
  ['river-isle','Sông vòng quanh cù lao',90,76,[path('river',21,47,0,39,25,34,50,47,100),path('river',21,47,0,60,25,66,50,47,100),oval('meadow',49,40,16,17),path('bridge',9,0,48,100,48)]],
  ['river-forks','Hợp lưu ba nhánh',90,76,[path('river',17,0,19,43,45,68,78,100,78),path('river',17,100,8,63,33,43,45),path('trail',3,10,19,22,67,92,76)]],
 ]),
 ...group('Hồ','plain',[
  ['lake-twins','Hai hồ nối nhau',86,74,[oval('lake',29,43,22,28),oval('lake',72,57,24,31),path('stream',10,37,47,64,53),path('trail',3,0,50,100,50)]],
  ['lake-ring','Hồ và đường vòng bờ',86,74,[oval('lake',50,50,29,32),path('trail',3,0,50,18,20,50,10,82,20,100,50)]],
 ]),
 ...group('Suối','plain',[
  ['stream-valley','Suối qua thung lũng',86,74,[mountain(20,18,22,19),mountain(79,81,22,19),stream(0,12,30,27,45,53,66,72,100,85),path('trail',3,0,52,100,52)]],
  ['stream-branches','Suối ba nhánh',86,74,[stream(50,0,48,49,52,100),stream(0,28,25,33,48,49),stream(100,25,76,35,48,49),path('trail',3,0,50,100,50)]],
 ]),
 ...group('Kênh','village',[
  ['canal-grid','Kênh ngang dọc',88,72,[path('canal',12,50,0,50,100),path('canal',12,0,31,100,31),path('bridge',10,0,50,100,50)]],
  ['canal-lock','Kênh qua bến',88,72,[path('canal',15,0,30,67,30,67,100),plaza(16,40,27,29),plaza(70,45,24,26),path('bridge',9,0,70,100,70)]],
 ]),
 ...group('Rạch','plain',[
  ['creek-delta','Rạch nhỏ vùng châu thổ',88,72,[path('canal',7,0,21,32,35,60,56,100,75),path('canal',6,32,35,29,76,0,92),path('canal',6,60,56,85,31,100,22),path('trail',3,0,50,100,50)]],
  ['creek-grove','Rạch xuyên rừng',88,72,[forest(25,24,27,22),forest(76,75,26,23),path('canal',6,48,0,31,32,66,68,53,100),path('trail',3,0,50,100,50)]],
 ]),
 ...group('Núi','temple',[
  ['mountain-gate','Lối qua hai vách núi',90,76,[mountain(49,11,51,27),mountain(51,89,51,26),path('trail',5,0,50,50,50,100,50)]],
  ['mountain-pass','Đèo uốn qua ba núi',90,76,[mountain(24,20,22,19),mountain(71,28,25,20),mountain(48,81,26,17),path('trail',12,0,80,29,65,45,45,69,43,100,19)]],
 ]),
 ...group('Rừng','plain',[
  ['forest-loop','Rừng có đường vòng',88,74,[forest(50,50,49,47),oval('meadow',52,49,17,18),path('trail',8,0,50,29,25,72,25,100,50),path('trail',8,29,25,52,49,72,25)]],
  ['forest-crossing','Rừng bốn lối mòn',88,74,[forest(50,50,50,48),path('trail',5,0,50,100,50),path('trail',5,50,0,50,100)]],
 ]),
 ...group('Đồi','plain',[
  ['hill-road','Đường men triền đồi',86,74,[oval('mountain',28,27,24,20),oval('meadow',71,73,26,22),path('trail',5,0,80,34,65,53,43,100,20)]],
  ['hill-valley','Thung lũng giữa đồi',86,74,[oval('mountain',50,5,48,28),oval('mountain',50,95,47,29),oval('meadow',50,50,34,21),path('trail',5,0,50,100,50)]],
 ]),
 ...group('Đảo','coast',[
  ['island-bay','Đảo có vịnh và bến',90,76,[box('sea',0,0,100,8),box('sea',0,92,100,8),box('sea',0,0,8,100),box('sea',92,0,8,100),oval('sand',50,50,41,39),oval('sea',81,50,25,17),forest(31,36,19,17),path('trail',8,18,50,48,58,67,30)]],
  ['island-twins','Hai đảo nhỏ',90,76,[box('sea',0,0,100,10),box('sea',0,90,100,10),box('sea',0,0,10,100),box('sea',90,0,10,100),box('sea',45,10,10,80),oval('sand',25,50,21,29),oval('sand',74,50,22,28),path('bridge',14,43,50,57,50)]],
 ]),
];

const pieceGroup=(group,rows)=>rows.map(([id,name,...shapes])=>({id,name,group,shapes}));
const legacySurfacePieces=[
 ...pieceGroup('Đất và công trình',[
  ['meadow','Bãi cỏ tròn',oval('meadow',50,50,48,42)],
  ['plain','Đồng bằng',box('plain',0,0,100,100)],
  ['grove','Rừng hai cụm',forest(32,42,32,37),forest(67,59,31,38)],
  ['clearing','Rừng có bãi trống',forest(50,50,50,49),oval('meadow',50,51,24,23),path('trail',13,50,50,50,100)],
  ['cliff','Vách núi',mountain(46,51,46,36)],
  ['mountains','Hai đỉnh núi',forest(50,55,50,43),mountain(25,39,23,31),mountain(70,60,29,35)],
  ['farm','Ruộng chia luống',farm(3,5,43,90),farm(53,5,44,90)],
  ['plaza','Quảng trường',plaza(5,8,90,84)],
  ['lot','Lô xây dựng',box('lot',10,12,80,76)],
  ['wetland','Bãi đất ngập nước',oval('wetland',50,50,48,42)],
 ]),
 ...pieceGroup('Nước và bờ',[
  ['coast','Biển và bãi cát',box('sand',45,0,55,100),box('sea',62,0,38,100)],
  ['bay','Vịnh cong',oval('sand',99,50,81,50),oval('sea',100,50,70,39)],
  ['river','Sông thẳng',path('river',36,50,0,50,100)],
  ['river-bend','Khúc sông cong',path('river',27,50,0,51,33,73,49,100,50)],
  ['river-fork','Ngã ba sông',path('river',23,50,0,50,100),path('river',20,50,52,100,50)],
  ['canal','Kênh chữ L',path('canal',18,50,0,50,50,100,50)],
  ['canal-straight','Kênh thẳng',path('canal',18,50,0,50,100)],
  ['stream','Suối uốn',path('stream',11,50,0,65,26,32,57,50,82,50,100)],
  ['lake','Hồ dài',oval('lake',50,50,49,36)],
  ['island','Hồ có đảo',oval('lake',50,50,49,44),oval('plain',50,50,17,16)],
  ['pond','Ao tròn',oval('pond',50,50,37,39)],
  ['estuary','Cửa sông ra biển',box('sand',67,0,33,100),box('sea',82,0,18,100),path('river',25,0,50,57,58,86,62)],
 ]),
 ...pieceGroup('Đường và cầu',[
  ['main','Đường lớn',path('main',28,0,50,100,50)],
  ['branch','Đường nhánh',path('branch',20,0,50,100,50)],
  ['lane','Đường nhỏ',path('lane',13,0,50,100,50)],
  ['trail','Đường mòn uốn',path('trail',10,0,50,32,34,61,70,100,50)],
  ['bend','Góc đường',path('branch',20,0,50,38,50,50,62,50,100)],
  ['junction','Ngã ba',path('main',22,0,50,100,50),path('branch',16,50,50,50,100)],
  ['cross','Ngã tư',path('main',22,0,50,100,50),path('main',22,50,0,50,100)],
  ['bridge','Cầu nối hai bờ',path('bridge',22,0,50,100,50)],
 ]),
 ...pieceGroup('Biển',[
  ['sea-band','Dải biển',box('sea',0,0,100,100)],
  ['sea-shore','Bờ biển thẳng',box('sand',0,0,55,100),box('sea',55,0,45,100)],
  ['sea-cove','Vịnh biển cong',oval('sand',50,50,50,50),oval('sea',96,50,48,37)],
 ]),
 ...pieceGroup('Sông',[
  ['river-wide','Sông rộng',path('river',40,50,0,50,100)],
  ['river-s-turn','Sông chữ S',path('river',23,50,0,25,25,75,75,50,100)],
  ['river-cross','Sông hợp lưu',path('river',22,50,0,50,100),path('river',18,0,50,100,50)],
 ]),
 ...pieceGroup('Hồ',[
  ['lake-round','Hồ tròn',oval('lake',50,50,41,42)],
  ['lake-crescent','Hồ lưỡi liềm',oval('lake',50,50,46,42),oval('plain',70,42,30,27)],
  ['lake-linked','Hai hồ nối dòng',oval('lake',25,38,21,28),oval('lake',75,61,22,29),path('stream',10,38,45,62,55)],
 ]),
 ...pieceGroup('Suối',[
  ['stream-straight','Suối thẳng',path('stream',12,50,0,50,100)],
  ['stream-turn','Suối cong',path('stream',10,0,50,40,50,50,62,50,100)],
  ['stream-fork','Suối phân nhánh',path('stream',10,50,0,50,100),path('stream',9,50,50,100,50)],
 ]),
 ...pieceGroup('Kênh',[
  ['canal-wide','Kênh thẳng rộng',path('canal',25,50,0,50,100)],
  ['canal-corner','Kênh góc vuông',path('canal',16,0,50,50,50,50,100)],
  ['canal-junction','Kênh ngã tư',path('canal',15,50,0,50,100),path('canal',15,0,50,100,50)],
 ]),
 ...pieceGroup('Rạch',[
  ['creek-thin','Rạch nhỏ thẳng',path('canal',7,50,0,50,100)],
  ['creek-meander','Rạch uốn quanh',path('canal',7,50,0,24,28,76,71,50,100)],
  ['creek-branch','Rạch chia nhánh',path('canal',7,50,0,50,100),path('canal',6,50,50,100,70)],
 ]),
 ...pieceGroup('Núi',[
  ['mountain-range','Dãy núi chắn ngang',mountain(50,50,50,32)],
  ['mountain-gap','Khe núi có đường',mountain(25,50,23,45),mountain(75,50,23,45),path('trail',8,50,0,50,100)],
  ['mountain-peak','Đỉnh núi đơn',mountain(50,50,35,40)],
 ]),
 ...pieceGroup('Rừng',[
  ['forest-dense','Rừng rậm',forest(50,50,48,46)],
  ['forest-trail','Lối mòn xuyên rừng',forest(50,50,48,46),path('trail',9,0,50,50,50,100,50)],
  ['forest-clearing','Bãi trống trong rừng',forest(50,50,48,46),oval('meadow',50,50,22,21)],
 ]),
 ...pieceGroup('Đồi',[
  ['hill-round','Đồi tròn',oval('mountain',50,50,35,29)],
  ['hill-twins','Hai gò đồi',oval('mountain',30,43,25,26),oval('mountain',73,60,24,25)],
  ['hill-path','Đường men chân đồi',oval('mountain',50,33,44,29),path('trail',7,0,78,50,75,100,78)],
 ]),
 ...pieceGroup('Đảo',[
  ['island-small','Đảo nhỏ giữa biển',box('sea',0,0,100,100),oval('sand',50,50,31,30)],
  ['island-forest','Đảo rừng',box('sea',0,0,100,100),oval('sand',50,50,42,40),forest(50,50,24,22)],
  ['island-cove','Đảo có vịnh',box('sea',0,0,100,100),oval('sand',48,50,46,43),oval('sea',88,51,29,18)],
 ]),
];

// Each new map is a single named terrain. Old mixed layouts remain readable in saved maps.
const terrainCatalog=[
 ['plain','Đồng bằng'],['forest','Rừng'],['mountain','Núi'],['hill','Đồi'],
 ['dungeon','Hầm'],['palace','Địa cung'],['sea','Biển'],['lake','Hồ'],
 ['pond','Ao'],['river','Sông'],['stream','Suối'],['canal','Kênh'],['creek','Rạch']
];
const pureShape=(kind,form)=>form==='full'?box(kind,0,0,100,100):
 form==='oval'?oval(kind,50,50,43,39):form==='strip'?box(kind,40,0,20,100):
 form==='corner'?box(kind,0,0,50,55):path(kind,20,50,0,36,32,64,67,50,100);
const pureSurfaceLevels=terrainCatalog.flatMap(([kind,name])=>{
 const full={id:'terrain-'+kind+'-full',name:name+' · Toàn vùng',group:name,profile:'plain',terrain:kind,
  w:80,h:64,shapes:[pureShape(kind,'full')],lots:[]};
 return kind==='plain'?[full]:[full,{id:'terrain-'+kind+'-oval',name:name+' · Vùng tự do',
  group:name,profile:'plain',terrain:kind,w:80,h:64,shapes:[pureShape(kind,'oval')],lots:[]}];
});
const pureSurfacePieces=terrainCatalog.flatMap(([kind,name])=>[
 {id:'terrain-piece-'+kind+'-oval',name:name+' · Mảng tròn',group:name,terrain:kind,shapes:[pureShape(kind,'oval')]},
 {id:'terrain-piece-'+kind+'-strip',name:name+' · Dải dài',group:name,terrain:kind,shapes:[pureShape(kind,'strip')]},
 {id:'terrain-piece-'+kind+'-corner',name:name+' · Góc',group:name,terrain:kind,shapes:[pureShape(kind,'corner')]}
]);
const waterKinds=new Set(['sea','lake','pond','river','stream','canal','creek']);
const waterLevels=pureSurfaceLevels.filter(level=>waterKinds.has(level.terrain)).map(level=>({...level,waterTemplate:true}));
const waterPieces=pureSurfacePieces.filter(piece=>waterKinds.has(piece.terrain));
const geometryPieces=[
 {id:'water-geometry-circle',name:'Hình tròn',shapes:[oval('pond',50,50,43,43)]},
 {id:'water-geometry-ellipse',name:'Hình elip',shapes:[oval('pond',50,50,46,29)]},
 {id:'water-geometry-square',name:'Hình vuông',shapes:[box('pond',12,12,76,76)]},
 {id:'water-geometry-rectangle',name:'Hình chữ nhật',shapes:[box('pond',6,28,88,44)]},
 {id:'water-geometry-triangle',name:'Hình tam giác',shapes:[{kind:'pond',loops:[[[50,6],[96,92],[4,92]]]}]},
 {id:'water-geometry-hexagon',name:'Hình lục giác',shapes:[{kind:'pond',loops:[Array.from({length:6},(_,i)=>[50+44*Math.cos(i*Math.PI/3),50+44*Math.sin(i*Math.PI/3)])]}]}
].map(piece=>({...piece,group:'Hình học',geometry:true}));
// Tunnel outlines are reusable floor-plan masks. They never create a separate game screen.
const tunnelShapes=(level,kind)=>[{kind,loops:level.loops.map(loop=>loop.map(([x,y])=>[x*100/level.w,y*100/level.h]))}];
const tunnelLevels=outlineLevels.filter(level=>level.group==='Hầm ngục'||level.group==='Bố cục phức tạp');
export const surfaceLevels=[{id:'water-road-base',name:'Hình thoi · Nền đường đi được',group:'Nền đường',
 profile:'blank',baseKind:'main',waterTemplate:true,w:80,h:64,shapes:[],lots:[]},...waterLevels,...tunnelLevels.map(level=>({
 id:'terrain-tunnel-'+level.id,name:level.name+' · Đường hầm',group:'Đường hầm',
 profile:'plain',baseKind:'void',terrain:'dungeon',w:level.w,h:level.h,
 shapes:tunnelShapes(level,'dungeon'),lots:[]
}))];
export const surfacePieces=[...waterPieces,...geometryPieces,...tunnelLevels.map(level=>({
 id:'terrain-piece-tunnel-'+level.id,name:level.name+' · Lối đi',group:'Đường hầm',
 terrain:'trail',clearWater:true,shapes:tunnelShapes(level,'trail')
}))];
const byId=list=>new Map(list.map(item=>[item.id,item]));
export const surfaceLevelById=byId([...legacySurfaceLevels,...pureSurfaceLevels,...surfaceLevels]);
export const surfacePieceById=byId([...legacySurfacePieces,...pureSurfacePieces,...surfacePieces]);

export function inSurfaceShape(shape,x,y){
 if(shape.loops){
  let inside=false;
  for(const loop of shape.loops){
   let hit=false;
   for(let i=0,j=loop.length-1;i<loop.length;j=i++){
    const [ax,ay]=loop[i],[bx,by]=loop[j];
    if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)hit=!hit;
   }
   if(hit)inside=!inside;
  }
  return inside;
 }
 if(shape.box){
  const [a,b,w,h]=shape.box;
  return x>=a&&y>=b&&x<a+w&&y<b+h;
 }
 if(shape.oval){
  const [a,b,rx,ry]=shape.oval;
  return ((x-a)/rx)**2+((y-b)/ry)**2<=1;
 }
 const {xy,width}=shape,r=width/2;
 for(let i=0;i<xy.length-2;i+=2){
  const ax=xy[i],ay=xy[i+1],bx=xy[i+2],by=xy[i+3];
  if(x<Math.min(ax,bx)-r||x>Math.max(ax,bx)+r||y<Math.min(ay,by)-r||y>Math.max(ay,by)+r)continue;
  const dx=bx-ax,dy=by-ay;
  if(dx===0&&dy===0)continue;
  const along=Math.min(1,Math.max(0,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));
  if((x-ax-along*dx)**2+(y-ay-along*dy)**2<=r*r)return true;
 }
 return false;
}
