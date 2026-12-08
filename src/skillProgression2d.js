const integer=(value,min,max,fallback)=>Number.isFinite(+value)?Math.max(min,Math.min(max,Math.floor(+value))):fallback;

export function skillEntries(states,authored=[]){
  const byState=new Map((Array.isArray(authored)?authored:[]).filter(x=>x&&typeof x.state==='string').map(x=>[x.state,x]));
  return states.map(state=>{
    const data=byState.get(state);
    return data?{state,authored:true,name:String(data.name||state).slice(0,48),requiredLevel:integer(data.requiredLevel,1,99,1),maxRank:integer(data.maxRank,1,20,1),initialRank:integer(data.initialRank,0,20,0),damagePerRank:integer(data.damagePerRank,0,999,0),prerequisite:data.prerequisite&&data.prerequisite!==state?String(data.prerequisite):'',icon:data.icon}:{state,authored:false,name:state,maxRank:1,initialRank:1,damagePerRank:0,requiredLevel:1,prerequisite:''};
  });
}

export function initialSkills(entries){return Object.fromEntries(entries.map(e=>[e.state,Math.min(e.maxRank,e.initialRank)]));}
export function canTrain(entry,level,points,ranks){
  if(!entry?.authored)return 'Kỹ năng chưa được thiết lập để nâng cấp';
  if(integer(points,0,9999,0)<1)return 'Không còn điểm kỹ năng';
  if(integer(level,1,99,1)<entry.requiredLevel)return 'Chưa đủ cấp '+entry.requiredLevel;
  if((ranks?.[entry.state]||0)>=entry.maxRank)return 'Đã đạt cấp kỹ năng tối đa';
  if(entry.prerequisite&&(ranks?.[entry.prerequisite]||0)<1)return 'Cần học '+entry.prerequisite;
  return null;
}
export function trainedDamage(base,entry,rank){return Math.max(0,(+base||0)+(entry?.authored?entry.damagePerRank*Math.max(0,+rank||0):0));}
