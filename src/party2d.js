export function partyMembers(npcs){return npcs.filter(n=>n.partyMember).slice(0,6);}

export function companionTarget(leader,index){
  const row=Math.floor(index/2)+1,side=index%2?1:-1;
  return {x:leader.x+side*row*.65,y:leader.y+row*.65};
}

export function eventLine(kind,name,value){
  const label=String(name||'').trim().slice(0,36);
  if(kind==='talk')return label+' · '+String(value||'').trim().slice(0,160);
  if(kind==='kill')return 'Hạ '+(label||'đối thủ');
  if(kind==='chest')return 'Mở rương · '+String(value||'').slice(0,80);
  return String(value||'').slice(0,160);
}
