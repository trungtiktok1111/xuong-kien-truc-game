# Vật liệu xây cho địa hình + bậc thang khắc vào sườn đồi — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make stairs/trails climb a hill's real slope (reaching the true flat peak, not a linear guess), stop the hill's slope fill from drawing over a stair's footprint, and let hill slopes, stairs/trails, and water each independently use a real repeating-block material (same mechanism walls already use) instead of a hardcoded flat color.

**Architecture:** Two small, pure, unit-testable geometry helpers (module placement along a line segment, and cell placement for tiling a flat polygon) are extracted/added once and reused by hill slopes, stair risers/treads, and water. A third pure helper computes a stair's real height at any point along its route from the target hill's own contour shrink factors (replacing today's linear-in-route-length guess). All three plug into the existing render functions in `src/outlineWater.js` / `src/outline2d.js` without changing their call signature more than adding parameters.

**Tech Stack:** Vanilla JS (ESM), esbuild bundle, `node:test` + `node:assert/strict`.

**Spec:** `docs/superpowers/specs/2026-12-01-terrain-material-and-stair-slope-design.md`

## Global Constraints

- Must reuse the exact image catalog and picker pattern walls already use for materials (`map.cfg.outline.wallMaterials`/`wallModules`, the per-id `<select>` pattern at `src/outlineEditor.js:990-1031`) — no new pack/category classification in `scenePacks.js`.
- No true 3D mesh; stays isometric 2D, height is a screen-space vertical offset.
- Old maps with no new material fields must render with identical color/material to before (backward compatible). The stair height-curve geometry fix is NOT covered by this guarantee — it applies to old maps too, confirmed with the user.
- `hillContours`'s existing contour-generation algorithm (`src/outlineWater.js`) must not change shape; only how surfaces atop it are filled/measured changes.

## Review Focus

- A stair/trail piece whose target hill was deleted or resized after the stair was placed (no matching region found at render time) — must not throw, should degrade to the old linear-height behavior.
- A hill region with holes (a ring-shaped hill, `holes[i]` true in `hillContours`) — the height-at-point ray-cast must not return a nonsensical value (negative, >height, NaN) for a point inside the ring.
- A point placement whose computed segment length is 0 or the module list is empty — module placement must return an empty array, not throw or divide by zero.
- A polygon with a bounding box of 0 width or height (degenerate water/flat piece) passed to the tile-fill helper — must return an empty cell list, not loop forever or throw.
- Picking "Mặc định" (no material) for hill/stair/water after previously picking one — must clear back to flat-color rendering, not leave a stale module/tile reference.

---

### Task 1: Pure module-placement helper (extracted from `stoneWall`'s moduleWall branch)

**Files:**
- Modify: `src/outline2d.js:166-202` (the `moduleWall` branch inside `stoneWall`)
- Test: `tests/outline2d-modules.test.js` (create)

**Interfaces:**
- Produces: `export function computeModulePlacements(seg, modules)` where
  `seg = {a:[number,number], b:[number,number], phase:number, thickness:number, inward:[number,number], heightUnits:number}`
  (`heightUnits` = target height in world units, i.e. what the old code called `targetHigh = high/unit`),
  `modules: Array<{bodyHeight:number, aspect:number, bounds:[number,number,number,number], sheetData:{img,tw:number,margin?:number,cols?:number}}>`.
  Returns `Array<{point:[number,number], moduleIndex:number, widthUnits:number, heightUnits:number}>` (`point` already offset by `inward*setback`, in world coordinates, one entry per placed block along `seg`).
- Produces: `export function drawModulePlacements(cx, project, unit, placements, modules)` — thin loop, no return value, draws each placement via `cx.drawImage` exactly as the old inline code did (`cx.save(); cx.translate(...project(point)); cx.drawImage(sheet.img, ..., -widthUnits*unit/2, -heightUnits*unit, widthUnits*unit, heightUnits*unit); cx.restore();`).
- Consumes (later tasks 5 & 6 call `computeModulePlacements`/`drawModulePlacements` directly for hill slope segments and stair risers).

- [ ] **Step 1: Write the failing test** for `computeModulePlacements`

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import {computeModulePlacements} from '../src/outline2d.js';

test('computeModulePlacements places blocks only within [phase, phase+length)',()=>{
 const seg={a:[0,0],b:[4,0],phase:0,thickness:.3,inward:[0,-1],heightUnits:1};
 const modules=[{bodyHeight:1,aspect:1,bounds:[0,0,1,1],sheetData:{img:{},tw:64,margin:0,cols:1}}];
 const placements=computeModulePlacements(seg,modules);
 assert.ok(placements.length>0);
 for(const p of placements){
  assert.ok(p.point[0]>=0-0.01&&p.point[0]<=4.01);
  assert.equal(p.moduleIndex,0);
  assert.ok(p.widthUnits>0&&p.heightUnits>0);
 }
});

test('computeModulePlacements returns nothing for a zero-length segment',()=>{
 const seg={a:[2,2],b:[2,2],phase:0,thickness:.3,inward:[0,-1],heightUnits:1};
 const modules=[{bodyHeight:1,aspect:1,bounds:[0,0,1,1],sheetData:{img:{},tw:64,margin:0,cols:1}}];
 assert.deepEqual(computeModulePlacements(seg,modules),[]);
});

test('computeModulePlacements returns nothing when modules is empty',()=>{
 const seg={a:[0,0],b:[4,0],phase:0,thickness:.3,inward:[0,-1],heightUnits:1};
 assert.deepEqual(computeModulePlacements(seg,[]),[]);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx node --test tests/outline2d-modules.test.js`
Expected: FAIL with `computeModulePlacements is not a function` (not yet exported).

- [ ] **Step 3: Implement `computeModulePlacements` and `drawModulePlacements` in `src/outline2d.js`**

Move the width/pitch/loop math from the existing `moduleWall` branch (lines ~174-199) into `computeModulePlacements`, unchanged except: read `seg.a/b/phase/thickness/inward/heightUnits` instead of `wall.*`/`targetHigh`, guard `length===0` or `modules.length===0` by returning `[]` immediately, and return the placement array instead of calling `cx.drawImage` inline. Move the `cx.save()/translate/drawImage/restore()` lines into `drawModulePlacements`.

- [ ] **Step 4: Rewire `stoneWall`'s `moduleWall` branch to call the two new functions**

Replace the inline loop at `src/outline2d.js:180-201` with:
```js
const placements=computeModulePlacements({a:wall.a,b:wall.b,phase:wall.phase||0,thickness:wall.thickness??WALL_THICKNESS,inward:wall.inward||[0,0],heightUnits:targetHigh},modules);
drawModulePlacements(cx,project,unit,placements,modules);
return;
```
Keep everything above it (the `widths`/`blockWidth`/`pitch` comment block can move into `computeModulePlacements` as-is) unchanged in behavior.

- [ ] **Step 5: Run test to verify it passes**

Run: `npx node --test tests/outline2d-modules.test.js`
Expected: PASS (all 3 tests)

- [ ] **Step 6: Run the full suite to confirm no wall regression**

Run: `npm test`
Expected: PASS (existing wall/outline2d tests unaffected — `stoneWall`'s observable behavior for walls is unchanged, only internally restructured)

- [ ] **Step 7: Commit**

```bash
git add src/outline2d.js tests/outline2d-modules.test.js
git commit -m "refactor: extract pure module-placement helper from stoneWall"
```

---

### Task 2: Pure flat-polygon tile-fill helper (for water, flat hill terraces, stair treads)

**Files:**
- Create: `src/outlineTile.js`
- Test: `tests/outline-tile.test.js` (create)

**Interfaces:**
- Produces: `export function computeTilePlacements(loops, cellSize=1)` where `loops: Array<Array<[number,number]>>` (same loop format as everywhere else in the codebase — outer + hole loops, even-odd rule). Returns `Array<{cx:number, cy:number}>`, the world-space center of every grid cell (of side `cellSize`, grid anchored at world origin `(0,0)` so adjacent pieces tile seamlessly) whose center falls inside the polygon per the even-odd rule (reuse `insideLoop`/the same nesting test `outlineWater.js` already uses — import or duplicate `insideLoop`-equivalent logic; prefer importing if it becomes exported, otherwise a local copy is fine since it's a 6-line pure function).
- Produces: `export function drawTilePlacements(cx, project, unit, placements, sheet)` — thin loop: for each placement, `cx.drawImage(sheet.img, 0, 0, sheet.tw, sheet.tw, ...)` centered at `project(cx,cy)`, sized `cellSize*unit` square (no rotation, no perspective shear — matches how floor tiles already billboard in this engine).
- Consumes (tasks 5/6/7 call `computeTilePlacements`/`drawTilePlacements` for hill flats, stair treads, and water).

- [ ] **Step 1: Write the failing test**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import {computeTilePlacements} from '../src/outlineTile.js';

test('computeTilePlacements fills a simple square',()=>{
 const loops=[[[0,0],[4,0],[4,4],[0,4]]];
 const placements=computeTilePlacements(loops,1);
 assert.equal(placements.length,16);
 assert.ok(placements.every(p=>p.cx>=0&&p.cx<=4&&p.cy>=0&&p.cy<=4));
});

test('computeTilePlacements excludes a hole loop',()=>{
 const loops=[[[0,0],[4,0],[4,4],[0,4]],[[1,1],[3,1],[3,3],[1,3]]];
 const placements=computeTilePlacements(loops,1);
 assert.ok(placements.length<16);
 assert.ok(!placements.some(p=>p.cx>1.4&&p.cx<2.6&&p.cy>1.4&&p.cy<2.6));
});

test('computeTilePlacements returns empty for a degenerate (zero-area) polygon',()=>{
 assert.deepEqual(computeTilePlacements([[[2,2],[2,2],[2,2]]],1),[]);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx node --test tests/outline-tile.test.js`
Expected: FAIL with "Cannot find module '../src/outlineTile.js'"

- [ ] **Step 3: Implement `computeTilePlacements`/`drawTilePlacements` in `src/outlineTile.js`**

Compute the loops' combined bounding box; for each integer-ish grid cell center `(x+.5, y+.5)*cellSize` within the bounding box, test even-odd containment against `loops` (same two-loop, "count crossings, flip inside flag per loop" rule already used by `insideLoop`/`pointInRegions` in `src/outlineWater.js` — a local equivalent is fine here to keep this file dependency-free). Cap the loop count so a degenerate/zero-size bounding box yields `[]` immediately rather than iterating.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx node --test tests/outline-tile.test.js`
Expected: PASS (all 3 tests)

- [ ] **Step 5: Commit**

```bash
git add src/outlineTile.js tests/outline-tile.test.js
git commit -m "feat: add pure flat-polygon tile-placement helper"
```

---

### Task 3: Stair/trail height matches the hill's real slope (ray-cast from centroid)

**Files:**
- Modify: `src/outlineWater.js` (add `hillHeightAtPoint`; change `elevationAt` and `drawElevationPiece`)
- Modify: `src/ed2d.js:224` (pass hill regions into `drawElevationPiece`)
- Modify: `src/play2d.js:452-454,477,483` (compute hill regions local; pass into `elevationAt`/`drawElevationPiece`)
- Test: `tests/outline-water-slope.test.js` (create)

**Interfaces:**
- Produces: `export function hillHeightAtPoint(region, point)` — `region:{loops:Array<Array<[number,number]>>, height:number}` (same shape `hillRegionsFromPieces` produces), `point:[number,number]` assumed already inside the region. Returns a number in `[0, hillHeight(region.height)]`.
- Modifies: `elevationAt(pieces, x, y, hillRegions)` — new 4th parameter `hillRegions: Array<{loops, height}>` (defaults to `[]` if omitted, so existing callers that haven't been updated yet don't crash mid-refactor).
- Modifies: `drawElevationPiece(ctx, piece, project, unit, hillRegions)` — new 5th parameter, same shape, defaults to `[]`.

- [ ] **Step 1: Write the failing test** for `hillHeightAtPoint` using a square hill (clean arithmetic)

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import {hillHeightAtPoint} from '../src/outlineWater.js';

const square={loops:[[[0,0],[10,0],[10,10],[0,10]]],height:4}; // height=4 -> peak=0, contour factors [1,.88,.72]

test('hillHeightAtPoint is full height at the centroid',()=>{
 assert.equal(hillHeightAtPoint(square,[5,5]),4);
});
test('hillHeightAtPoint is zero at the base boundary',()=>{
 assert.ok(Math.abs(hillHeightAtPoint(square,[5,0])-0)<1e-6);
});
test('hillHeightAtPoint is full height at the inner (peak) contour boundary',()=>{
 // peak ring sits at radius 0.72 * (distance from centroid to base along this ray = 5)
 assert.ok(Math.abs(hillHeightAtPoint(square,[5,5-5*.72])-4)<1e-6);
});
test('hillHeightAtPoint is half of the mid-tier height partway between the mid and base rings',()=>{
 // mid ring at radius .88*5=4.4 (height .48*4=1.92), base ring at radius 5 (height 0)
 // ratio .94 is halfway between .88 and 1 -> height = .5 * 1.92
 assert.ok(Math.abs(hillHeightAtPoint(square,[5,5-5*.94])-.96)<1e-6);
});
test('hillHeightAtPoint stays within [0,height] and finite for a point inside a ring-shaped (holed) hill',()=>{
 const ring={loops:[[[0,0],[10,0],[10,10],[0,10]],[[3,3],[7,3],[7,7],[3,7]]],height:4};
 for(const point of [[1.5,5],[5,1.5],[8.5,5],[5,8.5]]){
  const h=hillHeightAtPoint(ring,point);
  assert.ok(Number.isFinite(h)&&h>=0&&h<=4,`height ${h} out of range at ${point}`);
 }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx node --test tests/outline-water-slope.test.js`
Expected: FAIL with "hillHeightAtPoint is not a function"

- [ ] **Step 3: Implement `hillHeightAtPoint` in `src/outlineWater.js`**

Algorithm (ray-cast from the owning loop's own centroid, matching `hillContours`'s per-loop scaling):
1. Find the loop in `region.loops` that directly contains `point` (reuse the `insideLoop` helper already in this file); if none, return 0.
2. `centroid = loop.reduce(...)` — same vertex-average formula `hillContours` uses.
3. Cast a ray from `centroid` through `point`; intersect it against that same loop's edges to find the boundary distance `B` (the first edge crossing in the point's direction, at distance `>= |point-centroid|`). `P = |point-centroid|`, `ratio = P/B` (clamp to `[0,1]`).
4. `peak = Math.max(0,Math.min(1,(hillHeight(region.height)-4)/44))` (copy from `hillContours`); compute the two inner-ring ratios the same way `hillContours` does (`[.88-.52*peak, .72-.712*peak]`, applying the same `holes[i]` flip if this loop is a hole — reuse that formula verbatim).
5. With ring ratios `r0=1 > r1 > r2` and ring heights `[0, .48*H, H]` (H=`hillHeight(region.height)`), linearly interpolate `ratio` between whichever two consecutive rings it falls between; `ratio<=r2` returns `H`, `ratio>=r0` returns `0`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx node --test tests/outline-water-slope.test.js`
Expected: PASS (all 4 tests)

- [ ] **Step 5: Write the failing test for the `elevationAt` stair-follows-slope fix**

```js
test('elevationAt follows the hill slope under a stair instead of a flat linear ramp',()=>{
 const hill={loops:square.loops,height:4};
 const stair={operation:'stair',route:[[5,0],[5,5]],elevation:4,loops:[[[4.5,0],[5.5,0],[5.5,5],[4.5,5]]]};
 // Stair runs from the base edge (5,0) to the centroid (5,5). Its own linear-in-t guess
 // would give height=2 at the midpoint (5,2.5); the real hill slope there is much higher
 // because most of the "height gain" on a hill happens near the peak, not spread evenly.
 const flatGuess=2.5/5*4; // what the OLD linear formula gives at t=.5
 const real=elevationAt([stair],5,2.5,[hill]);
 assert.ok(Math.abs(real-flatGuess)>0.3);
});
test('elevationAt falls back to the old linear guess when the stair\'s target hill is missing',()=>{
 const stair={operation:'stair',route:[[5,0],[5,5]],elevation:4,loops:[[[4.5,0],[5.5,0],[5.5,5],[4.5,5]]]};
 const flatGuess=2.5/5*4;
 assert.ok(Math.abs(elevationAt([stair],5,2.5,[])-flatGuess)<1e-6);
});
```

- [ ] **Step 6: Run test to verify it fails**

Run: `npx node --test tests/outline-water-slope.test.js`
Expected: FAIL (current `elevationAt` gives exactly the flat linear guess)

- [ ] **Step 7: Implement the fix in `elevationAt` and `drawElevationPiece`**

In `elevationAt(pieces,x,y,hillRegions=[])`: inside the `if(piece.route)` branch, after computing `t` as today, also compute the world point on the route at `t` (`[ax+dx*t, ay+dy*t]`), find `hillRegions.find(region=>pointInRegions(piece.route[1],[region.loops]))` (the hill the stair's upper landing sits in), and if found use `hillHeightAtPoint(region, worldPoint)` instead of `t*piece.elevation`; otherwise keep the old `t*piece.elevation` fallback. Apply the identical substitution in `drawElevationPiece(ctx,piece,project,unit,hillRegions=[])`'s per-step `z0`/`z1` computation (sample `hillHeightAtPoint` at each step's `t` and `u` instead of `Math.floor(t*count)/count*h`/`Math.floor(u*count)/count*h`; still floor to the step boundary for the stair case, i.e. `Math.floor(hillHeightAtPoint(...)/h*count)/count*h`, so steps remain discrete).

- [ ] **Step 8: Update the three call sites**

`src/ed2d.js:224`: pass the already-computed `raisedHills` local (defined at `src/ed2d.js:209`) as the 5th argument: `drawElevationPiece(cx,it.elevated,g2s,S*.44,raisedHills)`.

`src/play2d.js`: add `const hillRegions=CF.outline?.hillRegions||CF.outline?.hillZones?.map(loops=>({loops,height:4}))||[];` next to the existing `elevatedPieces` local (line 452), then pass `hillRegions` as the 4th/5th argument at lines 454, 477, and 483.

- [ ] **Step 9: Run test to verify it passes**

Run: `npx node --test tests/outline-water-slope.test.js`
Expected: PASS (all tests)

- [ ] **Step 10: Run full suite**

Run: `npm test`
Expected: PASS

- [ ] **Step 11: Commit**

```bash
git add src/outlineWater.js src/ed2d.js src/play2d.js tests/outline-water-slope.test.js
git commit -m "fix: stair/trail elevation follows the target hill's real slope"
```

---

### Task 4: Hill slope fill stops under a stair/trail footprint (no visual seam, correct depth order)

**Files:**
- Modify: `src/outlineWater.js` (`drawRaisedHills`)
- Modify: `src/ed2d.js` (call site(s) of `drawRaisedHills`)
- Modify: `src/play2d.js` (call site(s) of `drawRaisedHills`)
- Test: `tests/outline-water-slope.test.js` (add to)

**Interfaces:**
- Produces: `export function piecesOnRegion(region, pieces)` — pure helper, returns the subset of `pieces` whose `operation` is `'stair'` or `'trail'` and whose `route[1]` (upper landing) falls inside `region.loops` (reuses `pointInRegions`). Used both to decide which pieces' footprints to clip out of the hill fill, and (interleaving) to draw their module/step quads at the right point in the hill's existing depth-sorted face loop.
- Modifies: `drawRaisedHills(ctx, regions, project, unit, elevationPieces=[])` — new 5th parameter, defaults to `[]` (old call sites keep compiling and behaving as today until Step 8 updates them).

- [ ] **Step 1: Write the failing test** for `piecesOnRegion`

```js
test('piecesOnRegion finds only stairs/trails landing inside this region',()=>{
 const hillA={loops:[[[0,0],[10,0],[10,10],[0,10]]],height:4};
 const hillB={loops:[[[20,0],[30,0],[30,10],[20,10]]],height:4};
 const stairA={operation:'stair',route:[[5,0],[5,5]]};
 const stairB={operation:'trail',route:[[25,0],[25,5]]};
 const addPiece={operation:'add',route:null};
 assert.deepEqual(piecesOnRegion(hillA,[stairA,stairB,addPiece]),[stairA]);
 assert.deepEqual(piecesOnRegion(hillB,[stairA,stairB,addPiece]),[stairB]);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx node --test tests/outline-water-slope.test.js`
Expected: FAIL with "piecesOnRegion is not a function"

- [ ] **Step 3: Implement `piecesOnRegion`**

One-line filter + `pointInRegions`, as described above.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx node --test tests/outline-water-slope.test.js`
Expected: PASS

- [ ] **Step 5: Wire the clip into `drawRaisedHills`**

For each `region`, before filling each slope face quad in the existing `faces.sort(...)` loop, if `piecesOnRegion(region, elevationPieces)` is non-empty, clip out each such piece's footprint polygon (`piece.loops`, projected) from the fill path for that region's faces (even-odd `ctx.clip()` with the hill's own contour path as the first subpath and each stair's footprint as an additional subpath, inside a `save()/restore()` around that region's draw only — do not affect other regions). This directly addresses the Review Focus/Task-4 visual bug: today a stair and its hill are two independent entries in the outer scene depth-sort, so one can be drawn entirely in front of or behind the other; excluding the stair's own footprint from the hill's fill means the stair's own draw (Task 3's existing `drawElevationPiece` call, still a separate depth-sort entry) is never fighting the hill's slope color for the same pixels.

- [ ] **Step 6: Update call sites to pass `elevationPieces`**

`src/ed2d.js`: find the `drawRaisedHills(cx,...)` call (around line 223, `if(it.hill){drawRaisedHills(cx,[it.hill],g2s,S*.44);continue;}`) and pass the scene's elevation pieces (`M.cfg.outline?.elevationPieces||[]`) as the 5th argument.

`src/play2d.js`: find the `drawRaisedHills(cx,[n.hill],...)` call (around line 477) and pass `elevatedPieces` (the local already defined at line 452) as the 5th argument.

- [ ] **Step 7: Manual verification (no canvas-pixel unit test exists in this codebase for render functions — same as `stoneWall`/the rest of `outlineWater.js` today)**

Build (`bash build.sh`), open the outline editor, place a hill and a stair reaching its peak, and visually confirm (screenshot) the hill's slope color no longer shows through between the stair's steps.

- [ ] **Step 8: Run full suite**

Run: `npm test`
Expected: PASS

- [ ] **Step 9: Commit**

```bash
git add src/outlineWater.js src/ed2d.js src/play2d.js tests/outline-water-slope.test.js
git commit -m "fix: hill slope fill no longer draws over a stair's own footprint"
```

---

### Task 5: Hill material (slopes + flat chân/đỉnh terraces)

**Files:**
- Modify: `src/outlineWater.js` (`drawRaisedHills` reads `region.material`/`region.modules`)
- Modify: `src/outlineEditor.js` (hill piece gains a `material` field + a "Vật liệu xây" `<select>` in `hillHeightPanel`, mirroring `wallMaterialSelect` at lines 990-1030; `hillRegionsFromPieces`/`outlineData()` carry `material`/`modules` through)
- Test: `tests/outline-water-slope.test.js` (add to)

**Interfaces:**
- Consumes: `computeModulePlacements`/`drawModulePlacements` (Task 1), `computeTilePlacements`/`drawTilePlacements` (Task 2).
- Modifies: `hillRegionsFromPieces(pieces)` (`src/outlineWater.js`) — each returned region gains `material: string|undefined` and `modules: Array|undefined`, copied straight from the source piece (same pattern as `wallOverrides`/`wall.material` already does for walls).
- Modifies: `drawRaisedHills(ctx, regions, project, unit, elevationPieces=[])` — when `region.modules?.length`, for each slope face (per contour ring segment) call `computeModulePlacements`/`drawModulePlacements` with that segment's world-space endpoints instead of the flat `ctx.fill()`; when the region has no modules but has a chosen flat material, use `computeTilePlacements`/`drawTilePlacements` for the base/peak flat terraces (contour level 0 and level 2 fills) instead of the flat color fill. No material selected keeps today's flat-color behavior exactly (Global Constraint).

- [ ] **Step 1: Write the failing test** — a region with `modules` set produces module placements for its slope, and a region without `modules`/`material` behaves exactly as before (regression)

```js
test('hillRegionsFromPieces carries material/modules through from the hill piece',()=>{
 const pieces=[{id:'h1',operation:'hill',loops:square.loops,height:4,material:'Đá xám',modules:[{bodyHeight:1,aspect:1,bounds:[0,0,1,1],sheetData:{img:{},tw:64}}]}];
 const [region]=hillRegionsFromPieces(pieces);
 assert.equal(region.material,'Đá xám');
 assert.equal(region.modules.length,1);
});
test('hillRegionsFromPieces leaves material/modules undefined when the piece has none (back-compat)',()=>{
 const pieces=[{id:'h1',operation:'hill',loops:square.loops,height:4}];
 const [region]=hillRegionsFromPieces(pieces);
 assert.equal(region.material,undefined);
 assert.equal(region.modules,undefined);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx node --test tests/outline-water-slope.test.js`
Expected: FAIL (fields not yet copied)

- [ ] **Step 3: Implement the `hillRegionsFromPieces` change**

Add `material:piece.material,modules:piece.modules` to the mapped object in `src/outlineWater.js`'s `hillRegionsFromPieces`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx node --test tests/outline-water-slope.test.js`
Expected: PASS

- [ ] **Step 5: Wire `drawRaisedHills` to use modules/tile-fill when present**

Per the Interfaces note above. Keep the existing flat-fill code path as the `else` branch (no behavior change when `region.modules`/`region.material` are both undefined).

- [ ] **Step 6: Add the UI picker**

In `src/outlineEditor.js`, add a `hillMaterialSelect` next to `hillHeightInput` inside `hillHeightPanel` (same visual row as "Cao"), populated from the same name pool `refreshWallControls` already builds (`map.cfg.outline?.wallMaterials`/`wallModules`, see lines 1020-1024) so the user picks from assets already loaded for walls — on change, write `piece.material`/`piece.modules` (looked up from `map.cfg.outline.wallModules` by matching `sheet` name) onto the currently-picked hill piece, the same way `hillHeightInput.onchange` already mutates `pieces` at line 213-220.

- [ ] **Step 7: Thread `material`/`modules` through `outlineData()`'s piece serialization**

Confirm pieces (including their new `material`/`modules` fields) already round-trip through whatever existing serialization writes `pieces` into the saved outline (no special-casing needed if pieces are already serialized generically — verify by reading how `outlineData()` emits `pieces` today; add the two fields only if something there enumerates piece fields explicitly rather than spreading the whole object).

- [ ] **Step 8: Manual verification**

Build, pick a wall material already loaded, assign it to a hill via the new picker, confirm the slope renders with repeating blocks and the flat top/base show the tiled version; confirm an untouched hill still renders in flat color; then pick "Mặc định" back on the hill you just assigned and confirm it returns to flat color (no stale module/tile reference left behind).

- [ ] **Step 9: Run full suite**

Run: `npm test`
Expected: PASS

- [ ] **Step 10: Commit**

```bash
git add src/outlineWater.js src/outlineEditor.js tests/outline-water-slope.test.js
git commit -m "feat: hills can use a real repeating-block material"
```

---

### Task 6: Stair/trail material (risers + treads)

**Files:**
- Modify: `src/outlineWater.js` (`drawElevationPiece` reads `piece.material`/`piece.modules`)
- Modify: `src/outlineEditor.js` (stair/trail piece gains a `material` picker, mirroring Task 5's hill picker, placed next to `elevationInput`'s row)
- Test: `tests/outline-water-slope.test.js` (add to)

**Interfaces:**
- Consumes: `computeModulePlacements`/`drawModulePlacements` (Task 1), `computeTilePlacements`/`drawTilePlacements` (Task 2), `hillHeightAtPoint` (Task 3).
- Modifies: `drawElevationPiece(ctx, piece, project, unit, hillRegions=[])` — when `piece.modules?.length`, draw each riser as a module-placed strip (segment = the riser's two world-space corner points at `z0`/`z1`) instead of the flat quad fill; treads (the short near-horizontal top edge of each step) use `computeTilePlacements`/`drawTilePlacements` with `piece.material` when modules aren't the right fit for a tread's small size — or, simpler and consistent with the "default suggests the hill's own material" idea from the approved design doc, the implementer may default a new stair's `material` to its target hill's `material` at creation time in `autoHillRoute`'s call site, while keeping it independently overridable.

- [ ] **Step 1: Write the failing test** for the default-inherits-but-overridable behavior described in the design doc ("mặc định có thể gợi ý giống đồi... nhưng bạn đổi tuỳ ý")

```js
test('a new stair piece defaults its material to the target hill\'s material when one exists',()=>{
 const hill={id:'h1',operation:'hill',loops:square.loops,height:4,material:'Đá xám'};
 const route=autoHillRoute(hillRegionsFromPieces([hill]),[5,2],3,[40,40]);
 assert.ok(route);
 // the editor's stair-creation code path (src/outlineEditor.js) is expected to read
 // route.region.material when stamping a new stair piece's own `material` field.
 assert.equal(route.region.material,'Đá xám');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx node --test tests/outline-water-slope.test.js`
Expected: FAIL (`autoHillRoute`'s returned `region` doesn't carry `material` yet, since it comes from `hillRegionsFromPieces` before Task 5's field addition reaches this call — re-run after confirming Task 5 is merged; if already passing because Task 5 lands first, note that in the PR and move to Step 3 for the UI-default wiring instead)

- [ ] **Step 3: Implement**

In `src/outlineEditor.js`, wherever a new stair/trail piece is stamped from `autoHillRoute`'s result (around line 571-575), copy `route.region.material`/`route.region.modules` onto the new piece's `material`/`modules` fields as the initial value (still editable afterward via the new per-piece picker added in this task, same UI pattern as Task 5's hill picker).

Implement the `drawElevationPiece` module/tile rendering per the Interfaces note.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx node --test tests/outline-water-slope.test.js`
Expected: PASS

- [ ] **Step 5: Manual verification**

Build, place a hill with a material, drag a stair onto it, confirm the stair's material picker starts pre-filled with the hill's material and the risers render with modules; change it to a different material and confirm it updates independently of the hill; then pick "Mặc định" on the stair and confirm only the stair reverts to flat color while the hill keeps its own material.

- [ ] **Step 6: Run full suite**

Run: `npm test`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add src/outlineWater.js src/outlineEditor.js tests/outline-water-slope.test.js
git commit -m "feat: stairs/trails can use a real repeating-block material, independent of the hill's"
```

---

### Task 7: Water material

**Files:**
- Modify: `src/outlineWater.js` (`drawOutlineWater` reads `material` per water piece/zone)
- Modify: `src/outlineEditor.js` (water piece gains a "Vật liệu xây" picker, same pattern as Tasks 5/6)
- Test: `tests/outline-water-slope.test.js` (add to)

**Interfaces:**
- Consumes: `computeTilePlacements`/`drawTilePlacements` (Task 2) — water has no slope, so it never needs `computeModulePlacements`.
- Modifies: `waterZonesFromPieces(pieces)` (`src/outlineWater.js`) — today returns `pieces.filter(...).map(piece=>piece.loops)`; change to return `{loops, material}` objects so `drawOutlineWater` can read per-zone material (check and update the few call sites that destructure this return value as a bare loops array — grep `waterZonesFromPieces` usages before changing the shape).
- Modifies: `drawOutlineWater(ctx, zones, project, unit)` — new 4th parameter `unit` (needed to size tiles consistently with the other tile-fill call sites); when a zone's `material` is set, fill via `computeTilePlacements`/`drawTilePlacements` instead of the flat `#287b9c` fill.

- [ ] **Step 1: Write the failing test** for the `waterZonesFromPieces` shape change (regression-safe: existing consumers must still get loops out)

```js
test('waterZonesFromPieces carries material alongside loops',()=>{
 const pieces=[{operation:'water',loops:square.loops,material:'Đá xanh'}];
 const [zone]=waterZonesFromPieces(pieces);
 assert.deepEqual(zone.loops,square.loops);
 assert.equal(zone.material,'Đá xanh');
});
test('waterZonesFromPieces leaves material undefined when the piece has none',()=>{
 const pieces=[{operation:'water',loops:square.loops}];
 const [zone]=waterZonesFromPieces(pieces);
 assert.equal(zone.material,undefined);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx node --test tests/outline-water-slope.test.js`
Expected: FAIL (current shape is a bare loops array, `zone.loops` is undefined)

- [ ] **Step 3: Implement the shape change and update every call site**

`grep -rn "waterZonesFromPieces" src` first to find every consumer (at minimum `src/outlineEditor.js`'s own `drawOutlineWater` call, and `src/ed2d.js`/`src/play2d.js` wherever `M.cfg.outline?.waterZones`-style data is read) and update each to the new `{loops,material}` shape — anywhere that only needs geometry (e.g. collision rasterization via `rasterWater`) should map `.map(zone=>zone.loops)` at the call site rather than changing `rasterWater` itself.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx node --test tests/outline-water-slope.test.js`
Expected: PASS

- [ ] **Step 5: Wire `drawOutlineWater` to use tile-fill when a zone has a material**

Per the Interfaces note; keep the flat `#287b9c` fill as the fallback when no material is set.

- [ ] **Step 6: Add the UI picker**

In `src/outlineEditor.js`, add a `waterMaterialSelect` next to wherever the water piece's own controls live (there is currently no per-water-piece floating panel like `hillHeightPanel` — follow whatever control row water pieces already expose, or add one following the same `hillHeightPanel` pattern if none exists), same name-pool reuse as Tasks 5/6.

- [ ] **Step 7: Manual verification**

Build, draw a water piece, assign a material, confirm it tiles instead of flat-filling; confirm an untouched water piece still renders the flat `#287b9c` fill; then pick "Mặc định" back on the piece you assigned and confirm it returns to the flat fill.

- [ ] **Step 8: Run full suite**

Run: `npm test`
Expected: PASS

- [ ] **Step 9: Commit**

```bash
git add src/outlineWater.js src/outlineEditor.js tests/outline-water-slope.test.js
git commit -m "feat: water can use a real repeating-block material"
```
