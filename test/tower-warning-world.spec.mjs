import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as FP from '../src/world/floorplan.js';
import * as PROPS from '../src/game/props.js';
import {conservatory} from '../src/data/floorplan/conservatory.js';
import {TOWER_WARNING as W} from '../src/data/tower-warning.js';
import {F} from '../src/data/floorplan/legend.js';
import {EXTERIOR_COLLISION_GEOMETRY} from '../src/data/generated/exterior-collision.js';
import {exteriorFacadeCanStep} from '../src/world/exterior-facade-collision.js';
import {parseCharacterAsset,sampleCharacterPose} from '../src/render/character-asset.js';
import {installTowerWarningFigure,towerWarningInstances,TOWER_WARNING_SOURCE_MESH,TOWER_WARNING_MESH} from '../src/render/tower-warning.js';
import {towerWarningOccluded} from '../src/game/tower-warning.js';

FP.compile(conservatory.levels,conservatory);PROPS.propsInit(FP);
const placed=PROPS.renderInstances({inscriptions:false});
const at=p=>FP.logicalAtPhysical(p.x*2-.5,p.z*2-.5,{group:'ground',floor:p.y});
const bytes=fs.readFileSync(new URL('../public/assets/tower-warning-missing-man.glb',import.meta.url));
const asset=parseCharacterAsset(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));

// The hide box is the Lyric's retained rear range (data/tower-warning.js).
const REAR=W.occluders[0];
const walkStopped=(from,to)=>{
  const count=Math.ceil(Math.hypot(to.x-from.x,to.z-from.z)/.1);let prev={...from,y:0};
  for(let i=1;i<=count;i++){const t=i/count,p={x:from.x+(to.x-from.x)*t,y:0,z:from.z+(to.z-from.z)*t};
    const hit=exteriorFacadeCanStep({from:{...prev,feet:0},to:{...p,feet:0},height:1.8,radius:.2,stepUp:.25},placed);
    if(!hit.ok)return hit.hit;prev=p;}
  return null;
};

test('he waits on the yard paving in front of the Lyric, at its south corner',()=>{
  const front=placed.find(p=>p.id==='pub-complete-frontage');
  assert.ok(front,'the Lyric frontage is placed');
  assert.ok(W.position.x<front.x&&front.x-W.position.x<3,'in front of the shopfront, a step or two out');
  assert.ok(W.position.z>REAR.minZ&&W.position.z<REAR.minZ+3,'beside the corner he leaves round');
  const cell=at(W.position);
  assert.ok(cell&&!FP.isSolid(cell.x,cell.y)&&FP.flagsAt(cell.x,cell.y)&F.SKY,'outdoors, on paving');
  assert.ok(Math.abs(W.approach.x-W.position.x)>2&&Math.cos(W.approach.yaw-Math.PI/2)>.99,'the approach faces him across the yard');
});

test('the warning walks real paving round the Lyric, then into its retained rear range',()=>{
  const samples=[W.position],paved=W.route.findIndex(p=>p.masonry);
  assert.ok(paved>1,'some of the walk is on actual paving before the wall');
  for(let n=1;n<paved;n++){
    const a=W.route[n-1],b=W.route[n],count=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.08);
    for(let i=1;i<=count;i++){const t=i/count;samples.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t});}
  }
  for(const route of[samples,[...samples].reverse()])for(let i=0;i<route.length;i++){
    const p=route[i],logical=at(p),from=route[Math.max(0,i-1)];
    assert.ok(logical,`missing physical floor at ${p.x},${p.z}`);
    assert.equal(FP.isSolid(logical.x,logical.y),false);
    const previous=at(from);
    assert.equal(FP.canStep(previous.x,previous.y,logical.x,logical.y,{keys:new Set()}).ok,true,'ordinary movement reaches the same paving');
    assert.ok(FP.flagsAt(logical.x,logical.y)&F.SKY,'the passage remains outdoors');
    assert.ok(Math.abs(FP.floorAt(logical.x,logical.y)-p.y)<.00001,'the body follows the visible paving');
    const hit=exteriorFacadeCanStep({from:{...from,feet:from.y},to:{...p,feet:p.y},
      height:W.bodyHeight,radius:W.bodyRadius,stepUp:.05},placed);
    assert.equal(hit.ok,true,JSON.stringify(hit.hit));
  }
  // From the first masonry leg on he is walking into the wall: the last legs
  // cross the facade that ordinary movement cannot, and end deep inside it.
  assert.ok(W.route.slice(paved).every(p=>p.masonry),'once in the wall, every later leg is in the wall');
  const end=W.route.at(-1);
  assert.ok(end.x>REAR.minX+W.bodyRadius&&end.x<REAR.maxX-W.bodyRadius&&end.z>REAR.minZ+W.bodyRadius,'the endpoint is deep inside the range');
  const stop=walkStopped(W.route[paved-1],end);
  assert.ok(stop&&stop.mesh==='yard_rehearsal_range','ordinary movement cannot follow him: the range facade stops a body at the face');
  assert.ok(W.pier.x-W.bodyRadius>REAR.minX&&W.pier.x+W.bodyRadius<REAR.maxX,'he enters the end wall of the solid range, clear of the bar');
});

test('the hide authority is the Lyric\'s retained rear range, sealed on every side',()=>{
  assert.equal(W.occluders.length,1);assert.equal(REAR.mesh,'yard_rehearsal_range');
  assert.equal(W.occluders.some(o=>o.mesh==='exterior_pub_frontage'),false,'not the shopfront: the bar behind it is open and lit');
  // The face he walks through is an actual collision wall of the range.
  const p=placed.find(p=>p.id==='yard-rehearsal-annex'),walls=EXTERIOR_COLLISION_GEOMETRY[p.mesh].walls;
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw),world=(x,z)=>[p.x+x*c-z*s,p.z+x*s+z*c];
  assert.ok(walls.some(w=>{const a=world(w[0],w[1]),b=world(w[2],w[3]);
    return Math.abs(a[1]-REAR.minZ)<1e-6&&Math.abs(b[1]-REAR.minZ)<1e-6&&Math.min(a[0],b[0])<=W.pier.x-W.bodyRadius&&Math.max(a[0],b[0])>=W.pier.x+W.bodyRadius;
  }),'the end face is real facade collision where he goes through it');
  // Nobody can walk in after him: from the passage, the bar, the yard behind or the north end.
  const mid={x:(REAR.minX+REAR.maxX)/2,z:(REAR.minZ+REAR.maxZ)/2};
  for(const[name,from]of[['passage',{x:W.pier.x,z:REAR.minZ-1}],['bar',{x:REAR.minX-.8,z:30}],['east yard',{x:REAR.maxX+1.5,z:mid.z}]]){
    const stop=walkStopped(from,mid);assert.ok(stop,`${name}: a body is stopped before the range`);
  }
  for(const q of W.route.filter(q=>!q.masonry))assert.ok(!W.occluders.some(o=>q.x>o.minX&&q.x<o.maxX&&q.z>o.minZ&&q.z<o.maxZ));
  assert.ok(W.occluders.some(o=>{const q=W.route.at(-1);return q.x>o.minX&&q.x<o.maxX&&q.z>o.minZ&&q.z<o.maxZ;}),'the walk ends inside the hide authority');
  assert.equal(towerWarningOccluded({x:38.5,y:1.65,z:30},W.route.at(-1)),true,'from the bar, the back wall hides him too');
});

test('the dedicated Missing Man keeps real skinned garments, isolated opaque core materials and distance-owned gait',()=>{
  const entry=asset.entries.find(e=>e.name===TOWER_WARNING_SOURCE_MESH);
  assert.ok(entry&&asset.clips.has('warning_walk')&&asset.clips.has('warning_hold')&&asset.clips.has('warning_smoke'));
  assert.equal(entry.skin.joints.length,34);
  const primitives=entry.primitives.map((p,index)=>{
    const material=asset.json.materials[p.material],pbr=material.pbrMetallicRoughness||{};
    return{vao:{index},base:pbr.baseColorFactor||[1,1,1,1],materialName:material.name,
      materialRole:material.extras?.characterRole,emissive:material.emissiveFactor||[0,0,0],
      roughness:pbr.roughnessFactor??1};
  });
  const source={name:entry.name,characterAsset:asset,characterEntry:entry,primitives,instanceBuffer:{}};
  const overprint={name:'outskirts_overprint_body',primitives:[{base:[.3,.3,.3,1]}]};
  const pack={catalog:new Map([[source.name,source],[overprint.name,overprint]])};
  const original=structuredClone(primitives);
  assert.equal(installTowerWarningFigure(null,pack),true);
  const ghost=pack.catalog.get(TOWER_WARNING_MESH);
  assert.equal(ghost.characterAsset,asset);assert.equal(ghost.characterEntry,entry);
  assert.deepEqual(source.primitives,original,'the runtime alias cannot mutate its asset materials');
  assert.equal(pack.catalog.get(overprint.name),overprint,'the Source performer retains its own asset');
  assert.ok(ghost.primitives.every((p,i)=>p!==source.primitives[i]&&p.vao===source.primitives[i].vao&&p.base[3]===1));
  const core=ghost.primitives.filter(p=>p.materialRole==='missing-man-core');
  assert.equal(core.length,1);assert.deepEqual(core[0].base,[0,0,0,1]);assert.deepEqual(core[0].emissive,[0,0,0]);
  assert.ok(ghost.primitives.some(p=>p.materialName==='warning_coat_wool'&&p.materialRole!=='missing-man-core'));
  const frame={phase:'leaving',position:W.route[1],yaw:Math.PI,elapsed:20,phaseSeconds:3,distance:.15,walkSeconds:.15,walking:true};
  const a=towerWarningInstances(frame)[0],b=towerWarningInstances({...frame,distance:.7,walkSeconds:.7})[0];
  assert.equal(a.noShadow,false);assert.equal(a.noReflection,false);assert.equal(a.apparitionVariant,undefined);
  assert.equal(a.character.clip,'warning_walk');assert.equal(a.mesh,TOWER_WARNING_MESH);
  assert.notDeepEqual(sampleCharacterPose(asset,entry,a.character).bones,sampleCharacterPose(asset,entry,b.character).bones,'walk must move the real legs, rather than slide a held silhouette');
  const stopped=towerWarningInstances({...frame,walking:false,blocked:true})[0];
  assert.equal(stopped.character.clip,'warning_walk','obstruction holds the existing stride instead of snapping to a standing pose');
  assert.equal(stopped.character.time,a.character.time);
  assert.deepEqual(towerWarningInstances({...frame,phase:'departed',visible:false}),[]);
  assert.equal(installTowerWarningFigure(null,pack),true);assert.equal(pack.catalog.get(TOWER_WARNING_MESH),ghost,'catalog aliases remain stable');
});
