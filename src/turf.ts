import * as T from 'three'
import { colors } from './data.ts'
import type { Field } from './field.ts'

export const uniforms = {
  shadows: { value: 1 },
  travel: { value: new T.Vector2() },
  axle: { value: new T.Vector4(0, 0, 1, 0) },
  wake: { value: new T.Vector3() },
  helper: { value: new T.Vector3() },
  clock: { value: 0 },
  elapsed: { value: 0 },
  wind: { value: 1 },
  deck: { value: new T.Vector3() },
  light: { value: new T.Vector3(1, 1, 1) },
  scan: { value: 0 },
  contrast: { value: 0 },
  detail: { value: 1 },
  protectedBeds: { value: 0 },
}
export const grass = new T.ShaderMaterial({
  side: T.DoubleSide,
  uniforms,
  vertexShader: `
attribute vec4 spot;
attribute vec3 tint;
attribute vec2 cutInfo;
attribute float shadowWeight;
uniform float shadows;
uniform vec2 travel;
uniform vec4 axle;
uniform float clock,elapsed,wind,scan,contrast,detail,protectedBeds;
uniform vec3 deck,light,wake,helper;
varying vec3 shade;
varying vec3 blossom;
void main(){
 vec2 base=spot.xy;
 vec2 world=base+modelMatrix[3].xz;
 float seed=spot.w, kind=mod(spot.z,16.);
 float blade=position.z;
 vec2 pos=base;
 float y=position.y;
 float state=cutInfo.x;
 float age=elapsed-cutInfo.y;
 vec3 c=tint;
 float grain=sin(base.x*.98+sin(base.y))+cos(base.y*1.4+seed*.55);
 float height;
 blossom=vec3(0.);
 if(state>0.){
   // Each clump spreads into a short overlapping fan with a few standing
   // ends. A narrow wash of pale green settles behind the deck.
   float fresh=1.-smoothstep(.12+seed*.12,1.32,age);
   // The tips fold forwards, spread across the cut and then settle. Age
   // is the precise simulation contact time, including low-FPS substeps.
   float fold=1.-smoothstep(.0,.107+.073*seed,age);
   float settle=1.-smoothstep(.06,.31,age);
   float lay=state-2.;
   c=mix(vec3(.36,.731,.314),vec3(.74,.95,.44),contrast);
   float comb=sin(base.x*28.+base.y*.95+grain*.5);
   c*=1.+.099*lay+.028*grain+.025*(seed-.5)+.024*comb;
   c+=vec3(.241,.19,.075)*fresh;
   c=mix(c,tint*.87,fold*.62);
   if(blade==7.){
     float tip=abs(y);
     pos+=vec2(position.x*.036+tip*(seed-.5)*.13, .059*y+.14*(seed-.5));
     pos+=tip*(travel*.088*settle+vec2(.034,-.018)*lay);
     height=.037+tip*(.041+.063*fresh+.066*fold);
     c*=.903+tip*.245;
   }else{
     float angle=(blade+position.x*.5)*(6.283185/detail)+seed;
     vec2 ray=vec2(cos(angle),sin(angle));
     pos+=ray*((1.-y)*.252*(1.-.53*fold)+fold*.069*y);
     pos+=travel*.14*y*fold;
     height=.024+.010*seed+y*fold*(.17+.096*seed);
     c+=vec3(.109,.123,.048)*fold*y;
     c*=.989+.018*y;
   }
   y=1.;
 }else{
   bool scanned=spot.z>=16.&&scan>0.;
   bool flower=blade==7.;
   bool bloom=scanned||kind==4.||(kind==5.&&seed>.65-protectedBeds*.3)||(kind>9.&&seed>.62);
   if(flower&&!bloom){
     gl_Position=vec4(0.,0.,2.,1.);
     return;
   }
   float phase=world.x*1.25+clock*1.76+world.y*.7+seed*.61;
   float wave=(.78*sin(phase)+.39*sin(phase*1.61+world.y*.97+clock*.81))*wind;
   vec2 away=world-deck.xy;
   float across=dot(away,axle.zw);
   float fore=dot(away,axle.wz*vec2(1.,-1.));
   vec2 closest=axle.zw*clamp(across,min(0.,deck.z-axle.x),max(0.,axle.y-deck.z));
   vec2 edgeVector=away-closest;
   float radius=length(edgeVector);
   float bend=1.-smoothstep(deck.z*.72,deck.z+.57,radius);
   vec2 outward=edgeVector/max(.115,radius);
   // The nose parts stems before contact. Side tufts are pulled by the
   // spinning blades, then pushed out by the edge of the cutting skirt.
   float motion=min(1.,length(travel));
   float wash=motion*(1.-smoothstep(deck.z+.04,deck.z+.94,radius));
   float curl=sin(clock*17.+seed*6.+across*4.);
   vec2 press=(travel*.193+outward*(.056+.186*motion))*bend;
   press+=wash*(axle.zw*(.167*clamp(across*3.,-1.,1.)+.073*curl)-travel*(.098+.044*curl));
   float body=1.-smoothstep(.43,.85,abs(across));
   body*=smoothstep(-1.13,-.53,fore)*(1.-smoothstep(.38,.79,fore));
   bend=max(bend,body);
   // Tufts brushed by the shoulder of the mower lean out and recoil.
   // Sample a lagging point along the actual path, including slide and turn.
   if (wake.z>.002 && radius<deck.z+3.){
     vec2 behind=world-wake.xy-closest;
     float d=length(behind);
     float edge=1.-smoothstep(deck.z-.04,deck.z+.83,d);
     float brush=wake.z*edge*(1.-bend);
     float rebound=smoothstep(.14,.54,d-deck.z);
     press+=behind/max(d,.15)*brush*(.356-.586*rebound);
     bend=max(bend,brush*.68);
   }
   if(helper.z>.5){
     vec2 offset=world-helper.xy;
     float distanceToHub=length(offset);
     float blast=1.-smoothstep(.38,.97,distanceToHub);
     press+=offset/max(.12,distanceToHub)*blast*.195;
     bend=max(bend,blast*.76);
   }
   float flex=kind==9.?.5:kind==6.?.8:kind==5.?1.17:1.;
   vec2 drift=press+vec2(.096,.048)*wave*flex;
   float rise=smoothstep(.0,.96,age-seed*.26);
   height=(.397+.265*seed)*rise;
   if(kind==1.||kind==6.)height*=1.46;
   if(kind==2.||kind==3.)height*=1.2;
   if(kind>7.)height*=1.64;
   height*=1.-.65*bend;
   if(flower){
     c=scanned?vec3(1.,.45,.018):kind==5.?
       (seed>.82?vec3(1.,.56,.45):vec3(1.,1.,.92)):vec3(1.,.92,.36);
     vec2 corner=vec2(position.x+position.y,position.y-position.x);
     blossom=vec3(corner,scanned?2.:1.);
     c*=.88+.12*seed;
     float petal=scanned?.158+.024*sin(clock*4.):.064+.037*seed+.035*protectedBeds;
     pos+=drift*rise+vec2(corner.x,-corner.y)*petal*rise;
     height*=1.-.045*abs(wave);
     height=height*1.09+.034*corner.y*rise;
     y=1.;
   }else{
     float angle=seed*6.283+blade*2.4;
     vec2 ray=vec2(cos(angle),sin(angle));
     float variation=fract(seed*33.+blade*.21);
     pos+=ray*(.035+.09*variation);
     height*=.86+.24*variation;
     // Keep the silhouette when a blade bends into the fixed 34:28
     // camera angle. Guide excess lean sideways, leaving its root planted.
     vec2 tip=(ray*.084+drift)*rise;
     float excess=max(0.,tip.y-(height*.823-.155*rise));
     tip.y-=excess;
     tip.x+=ray.x*excess*.62;
     pos+=vec2(position.x*.087,0.)+y*tip;
     c*=.375+.594*y+.183*seed+.05*grain+.044*wave;
     c*=1.-.17*bend;
     c+=vec3(.143,.073,.018)*y;
     if(kind==11.)c+=vec3(.15,.2,.27)*pow(max(0.,wave),5.);
     if(kind>=10.)c+=.13*sin(seed*71.+clock*3.);
   }
 }
 float clouds=smoothstep(.15,1.8,sin(world.x*.32+clock*.1)+sin(world.y*.52+world.x*.23+clock*.18));
 vec2 arm=world-deck.xy;
 float contactShade=1.-smoothstep(.49,1.22,length(arm-vec2(.11,.133)));
 shade=c*light*(1.-shadows*min(.67,shadowWeight*1.18+clouds*.064+contactShade*.36));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(pos.x,height*y,pos.y,1.);
}`,
  fragmentShader: `
varying vec3 shade;
varying vec3 blossom;
void main(){
 vec3 c=shade;
 if(blossom.z>.5){
   vec2 p=vec2(abs(blossom.x),blossom.y);
   if(blossom.z>1.5){
     if(p.x+abs(p.y)>.96)discard;
     if(p.x+abs(p.y)<.51)c=vec3(1.,1.,.79);
   }else{
     vec2 a=p-vec2(.0,.55),b=p-vec2(.52,.17),d=p-vec2(.32,-.445);
     float center=dot(p,p);
     if(center<.101)c=vec3(1.,.68,.075);
     else if(min(dot(a,a),min(dot(b,b),dot(d,d)))>.168)discard;
   }
 }
 gl_FragColor=vec4(c,1.);
}`,
})
export function turf(f: Field) {
  const meshes: T.Mesh<T.InstancedBufferGeometry>[] = []
  const chunks: T.InstancedBufferAttribute[] = []
  const columns = Math.ceil(f.n / 32)
  // The slot within a 32x32 chunk fits in two bytes, including edge chunks.
  const slots = new Uint16Array(f.cut.length)
  let previousDetail = 0
  for (let j = 0; j < f.n; j += 32)
    for (let k = 0; k < f.n; k += 32) {
      let geo = new T.InstancedBufferGeometry(),
        vertices: number[] = [],
        spot: number[] = [],
        tint: number[] = [],
        states: number[] = [],
        count = 0,
        weights: number[] = []
      // Flower quad first. Lower presets skip the last fan vertices entirely.
      vertices.push(-1, 0, 7, 0, -1, 7, 1, 0, 7, 1, 0, 7, 0, 1, 7, -1, 0, 7)
      for (let i = 0; i < 7; i++) vertices.push(-1, 0, i, 1, 0, i, 0.14, 1, i)
      for (let z = j; z < Math.min(j + 32, f.n); z++)
        for (let x = k; x < Math.min(k + 32, f.n); x++) {
          let id = z * f.n + x,
            p = f.cells[id]
          if (!p) continue
          let shade = 0
          for (let o of f.near(p.x, p.z)) {
            let ratio =
              Math.hypot(p.x - o.x - 0.39 * o.r, p.z - o.z + 0.37 * o.r) / o.r
            shade = Math.max(shade, Math.max(0, 1.82 - ratio) * 0.36)
          }
          weights.push(shade)
          slots[id] = count++
          spot.push(
            p.x,
            p.z,
            p.t + (p.loot < 0 ? 0 : 16),
            (p.x * 43.78 + p.z * 13.45 + 5000) % 1,
          )
          const c = colors[p.t]
          tint.push((c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255)
          states.push(f.cut[id], -10)
        }
      let attr = new T.InstancedBufferAttribute(
        new Float32Array(states),
        2,
      ).setUsage(T.DynamicDrawUsage)
      chunks.push(attr)
      geo.setAttribute(
        'shadowWeight',
        new T.InstancedBufferAttribute(new Float32Array(weights), 1),
      )
      geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
      geo.setAttribute(
        'spot',
        new T.InstancedBufferAttribute(new Float32Array(spot), 4),
      )
      geo.setAttribute(
        'tint',
        new T.InstancedBufferAttribute(new Float32Array(tint), 3),
      )
      geo.setAttribute('cutInfo', attr)
      geo.instanceCount = count
      geo.boundingSphere = new T.Sphere(
        new T.Vector3(k * 0.25 + 4 - f.half, 0.5, j * 0.25 + 4 - f.half),
        6.5,
      )
      meshes.push(new T.Mesh(geo, grass))
    }
  function detail(blades: number) {
    if (previousDetail === blades) return
    previousDetail = blades
    for (const mesh of meshes) mesh.geometry.setDrawRange(0, 6 + 3 * blades)
  }

  function changed(id: number, time: number) {
    const chunk =
      Math.floor(id / (f.n * 32)) * columns + Math.floor((id % f.n) / 32)
    const a = chunks[chunk],
      slot = slots[id],
      at = slot * 2
    a.setXY(slot, f.cut[id], time)
    // Keep one bounded dirty range even if a hidden patch regrows offscreen.
    const range = a.updateRanges[0]
    if (range) {
      const end = Math.max(range.start + range.count, at + 2)
      range.start = Math.min(range.start, at)
      range.count = end - range.start
    } else a.addUpdateRange(at, 2)
    a.needsUpdate = true
  }
  return { meshes, detail, changed }
}
