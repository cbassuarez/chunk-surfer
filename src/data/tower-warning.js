// The former Lyric address retains a real occupied street corner. The service
// passage exists between that end wall and the west workshop frontage;
// its paving is now physical floor, rather than a person walking into void.
import {F,ZONE,MATERIAL} from './floorplan/legend.js';
import {districtLogicalAt} from './exterior-district.js';
import {EXTERIOR_PUB} from './exterior-pub.js';
import {yardTurnBounds} from './yard-turn.js';

const freeze=value=>{
  if(value&&typeof value==='object'&&!Object.isFrozen(value)){
    Object.values(value).forEach(freeze);Object.freeze(value);
  }
  return value;
};
// The Lyric's old address on West Street is a closed ordinary house now. Its
// contract stays because the old service passage is still paved from it
// (TOWER_WARNING_LEVELS below); the man who used to wait there does not.
export const TOWER_WARNING_STREET_CORNER=freeze({centreX:-14.6,westFrontageSetback:.25,
  occupied:{id:'former-lyric-occupied-corner',mesh:'district_civic_frontage',
    minX:-13.92,maxX:-6.08,minZ:107.05,maxZ:112.45,minY:0,maxY:12.8}});
// HE WAITS IN FRONT OF THE LYRIC. He used to stand on the Lyric's doorstep
// when it was on the street; it moved into the yard's rehearsal annex and he
// stayed behind at an address nobody walks past. Seb, 2026-11-15: "he's not
// in front of the lyric". He stands on the yard paving by its front, at the
// south corner, facing the way you come from the van.
//
// HE STILL LEAVES THROUGH THE WALL. The Lyric's ground floor is shopfront and
// an open bar, so there is no brick there to take him. Its back half is the
// annex's retained rear range (tools/chunk_surfer/yard-public-rooms-geometry
// .mjs, retained-rear-occupied-range): solid mass, ground to roof, sealed by
// facade collision on every side, the bar's back wall included. He turns the
// corner into the passage between the Lyric and the old stables and walks into
// its south end. Depth does the disappearing: no fade, no timer, nothing to
// follow.
const REAR=yardTurnBounds('lyric',{x0:EXTERIOR_PUB.building.bounds.x0,x1:EXTERIOR_PUB.building.bounds.x1,
  z0:EXTERIOR_PUB.bounds.z1,z1:EXTERIOR_PUB.building.bounds.z1});
// The face he walks into is the block's south end; there is no plinth on it.
const PIER={x:+((REAR.x0+REAR.x1)/2).toFixed(2),face:REAR.z0,plinth:REAR.z0};
// Facade collision stops a 0.30 m body short of the face: legs past this line
// are the walk into the wall, and are flagged as masonry.
const PAVED_TO=PIER.face-.34;
const bezier=(p0,p1,p2,p3,steps)=>Array.from({length:steps},(_,i)=>{
  const t=(i+1)/steps,u=1-t,w=[u*u*u,3*u*u*t,3*u*t*t,t*t*t];
  return{x:+(w[0]*p0.x+w[1]*p1.x+w[2]*p2.x+w[3]*p3.x).toFixed(3),y:0,z:+(w[0]*p0.z+w[1]*p1.z+w[2]*p2.z+w[3]*p3.z).toFixed(3)};
});
const STAND={x:32.6,y:0,z:27.4};
const ALLEY=PIER.face-.75;
export const TOWER_WARNING=freeze({
  id:'tower-warning',
  position:STAND,
  // Facing west, across the yard, toward the van.
  yaw:-Math.PI/2,
  route:[
    STAND,
    // Round the Lyric's south-west corner into the passage...
    ...bezier(STAND,{x:32.6,z:25.8},{x:33.3,z:ALLEY},{x:34.6,z:ALLEY},5),
    // ...along it, past the end of the bar...
    {x:PIER.x-.8,y:0,z:ALLEY},
    // ...and square to the end wall of the retained range.
    ...bezier({x:PIER.x-.8,z:ALLEY},{x:PIER.x-.2,z:ALLEY},{x:PIER.x,z:ALLEY+.15},{x:PIER.x,z:PAVED_TO},3),
    // From here the body is in the wall. The end is deep enough that his heels
    // and coat tails are inside too.
    {x:PIER.x,y:0,z:PIER.face+.45,masonry:true},
    {x:PIER.x,y:0,z:PIER.face+1.45,masonry:true},
  ],
  pier:PIER,
  walkSpeed:.82,
  interactRadius:2.8,
  attentionRadius:7,
  bodyRadius:.30,
  bodyHeight:1.84,
  // Two and a half metres in front of him, facing him.
  approach:{x:STAND.x-2.5,y:0,z:STAND.z,yaw:Math.PI/2},
  lines:[
    // One line per reading, and none of them rules out the others: the job is not
    // real, the building is not empty, and saying yes is how you stop trying. He
    // says the last one in the open yard, where there is nothing to get out of.
    {id:'refuse',text:"There is no job. Don't take it.",voice:'unknown'},
    {id:'occupied',text:'Whatever they told you, it is not an empty building.',voice:'unknown'},
    {id:'out',text:"You can still get out. Take it, and you'll stop trying.",voice:'unknown'},
  ],
  // This is a physical knowledge boundary, never a timer or an alpha fade.
  // The host may retire the body only when actual sight lines are blocked.
  //
  // The pivot is his planted left ankle in the standing pose and in the first
  // walk frame (figure-local metres, +x his right, +z behind him). While the
  // departure clip turns him toward the pier, the root swings about that
  // ankle so the foot carrying his weight never slides on the paving.
  // test/tower-warning-missing-man.spec.mjs checks these against the GLB.
  departure:{endpointMustBeOccluded:true,
    pivot:{joint:'foot_L',start:{x:-.106,z:-.0075},end:{x:-.094,z:.0647},duration:1.05}},
  // The Lyric's retained rear range, ground to roof: the only mass at the
  // Lyric that a body can disappear into. Hiding is decided by sight lines
  // through it, never by distance or darkness.
  occluders:[
    {id:'lyric-retained-rear-range',mesh:'yard_rehearsal_range',
      minX:REAR.x0,maxX:REAR.x1,minZ:REAR.z0,maxZ:REAR.z1,minY:0,maxY:EXTERIOR_PUB.building.roofHeight},
  ],
});

export const TOWER_WARNING_LEVELS=freeze([{
  id:'old-lyric-service-paving',replace:true,physicalReplace:true,
  layer:'ground',space:'exterior_civic_block',renderGroup:'ground',
  origin:districtLogicalAt(-15,103),physicalOrigin:{x:-15,y:103},base:0,
  rows:Array(13).fill('p'),
  profile:()=>({floor:.12,ceil:12.6,zone:ZONE.civicCourt,
    material:MATERIAL.wetPaving,flags:F.SKY|F.WALLED}),
}]);
