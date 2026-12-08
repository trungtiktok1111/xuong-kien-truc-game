const depth=entry=>entry.k!=null?entry.k:entry.x+entry.y;

export function sortSceneDepth(entries,iso,raised=false){
 return entries.sort(raised?
  (a,b)=>a.sceneLayer-b.sceneLayer||depth(a)-depth(b):
  iso?(a,b)=>depth(a)-depth(b):(a,b)=>a.y-b.y);
}
