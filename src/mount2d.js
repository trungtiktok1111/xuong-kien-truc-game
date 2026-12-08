export function mountMetrics(mount){
  if(!mount?.tile&&!mount?.anim)return null;
  const clamp=(value,min,max,fallback)=>Number.isFinite(+value)?Math.max(min,Math.min(max,+value)):fallback;
  return {radius:clamp(mount.radius,.32,.8,.44),seat:clamp(mount.seat,.25,1.5,.65),scale:clamp(mount.scale,.6,2.5,1.5)};
}
