export const EQUIPMENT_SLOTS=[['weapon','Vũ khí'],['head','Đầu'],['body','Áo giáp'],['feet','Giày'],['accessory','Trang sức']];

export function equipmentStats(items){
  const equipped=EQUIPMENT_SLOTS.map(([slot,label])=>{
    const item=items?.[slot];
    if(!item||typeof item!=='object')return {slot,label,item:null,hp:0,damage:0};
    const bonus=value=>Math.max(0,Math.min(999,Number.isFinite(+value)?Math.floor(+value):0));
    return {slot,label,item:{name:String(item.name||label).slice(0,48),tile:item.tile},hp:bonus(item.hp),damage:bonus(item.damage)};
  });
  return {equipped,hp:equipped.reduce((n,e)=>n+e.hp,0),damage:equipped.reduce((n,e)=>n+e.damage,0)};
}
