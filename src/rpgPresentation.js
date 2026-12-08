export function rpgStatus(hp,maxHp,skills,active){
 const cap=Math.max(1,Number.isFinite(maxHp)?maxHp:1);
 return {hp:Math.max(0,Math.min(cap,Number.isFinite(hp)?hp:0)),maxHp:cap,
  percent:Math.max(0,Math.min(100,Math.round((Number.isFinite(hp)?hp:0)/cap*100))),
  slots:skills.slice(0,9).map((state,index)=>({state,index,selected:index===active}))};
}

export function rpgNameplate(entity,kind){
 const name=String(entity?.name||'').trim();
 if(!name)return null;
 return {name:name.slice(0,36),color:kind==='enemy'?'#ffd3a8':'#b4f0c0'};
}
