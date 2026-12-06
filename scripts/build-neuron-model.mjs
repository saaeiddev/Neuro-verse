import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';

const root = process.cwd();
const sourcePath = resolve(root, 'assets/fig7-cortical-neuron.swc.gz.b64');
const outputPath = resolve(root, 'assets/fig7-cortical-neuron.glb');
const encoded = readFileSync(sourcePath, 'utf8').trim();
const swcText = gunzipSync(Buffer.from(encoded, 'base64')).toString('utf8');

const nodes = new Map();
for (const rawLine of swcText.split(/\r?\n/)) {
  const line = rawLine.trim();
  if (!line || line.startsWith('#')) continue;
  const values = line.split(/\s+/);
  if (values.length < 7) continue;
  const node = {
    id: Number(values[0]),
    type: Number(values[1]),
    x: Number(values[2]),
    y: Number(values[3]),
    z: Number(values[4]),
    radius: Number(values[5]),
    parent: Number(values[6]),
    children: []
  };
  if ([node.id, node.x, node.y, node.z, node.radius].every(Number.isFinite)) {
    nodes.set(node.id, node);
  }
}
if (nodes.size < 100) throw new Error('The local cortical neuron tracing is incomplete.');

for (const node of nodes.values()) {
  if (node.parent > 0 && nodes.has(node.parent)) nodes.get(node.parent).children.push(node.id);
}

const all = [...nodes.values()];
const min = [Infinity, Infinity, Infinity];
const max = [-Infinity, -Infinity, -Infinity];
for (const n of all) {
  min[0] = Math.min(min[0], n.x); min[1] = Math.min(min[1], n.y); min[2] = Math.min(min[2], n.z);
  max[0] = Math.max(max[0], n.x); max[1] = Math.max(max[1], n.y); max[2] = Math.max(max[2], n.z);
}
const center = min.map((v, i) => (v + max[i]) * 0.5);
const extent = max.map((v, i) => v - min[i]);
const scale = 4.65 / Math.max(...extent);
const pointOf = (n) => [(n.x-center[0])*scale, (n.y-center[1])*scale, (n.z-center[2])*scale];

const materials = [
  { name: 'Basal dendrites', baseColorFactor: [0.70, 0.53, 0.51, 1], metallicFactor: 0, roughnessFactor: 0.62 },
  { name: 'Apical dendrite', baseColorFactor: [0.81, 0.66, 0.61, 1], metallicFactor: 0, roughnessFactor: 0.64 },
  { name: 'Axon', baseColorFactor: [0.56, 0.72, 0.73, 1], metallicFactor: 0, roughnessFactor: 0.56 },
  { name: 'Cell body', baseColorFactor: [0.83, 0.69, 0.64, 1], metallicFactor: 0, roughnessFactor: 0.52 },
  { name: 'Dendritic spines', baseColorFactor: [0.73, 0.59, 0.56, 1], metallicFactor: 0, roughnessFactor: 0.58 },
  { name: 'Axon terminal boutons', baseColorFactor: [0.62, 0.76, 0.75, 1], metallicFactor: 0, roughnessFactor: 0.5 }
];
const buckets = materials.map(() => ({ positions: [], normals: [], indices: [] }));
const clampRadius = (r) => Math.max(0.0018, r);

function addTube(bucketIndex, start, end, startRadius, endRadius, radialSegments = 10, rings = 3) {
  const dx=end[0]-start[0], dy=end[1]-start[1], dz=end[2]-start[2];
  const length=Math.hypot(dx,dy,dz);
  if (length < 1e-5) return;
  const axis=[dx/length,dy/length,dz/length];
  const reference=Math.abs(axis[1]) < 0.84 ? [0,1,0] : [1,0,0];
  let u=[axis[1]*reference[2]-axis[2]*reference[1], axis[2]*reference[0]-axis[0]*reference[2], axis[0]*reference[1]-axis[1]*reference[0]];
  const uLen=Math.hypot(...u); u=u.map(v=>v/uLen);
  const v=[axis[1]*u[2]-axis[2]*u[1], axis[2]*u[0]-axis[0]*u[2], axis[0]*u[1]-axis[1]*u[0]];
  const b=buckets[bucketIndex], base=b.positions.length/3;
  for(let r=0;r<=rings;r++){
    const t=r/rings, radius=startRadius+(endRadius-startRadius)*t;
    const c=[start[0]+dx*t,start[1]+dy*t,start[2]+dz*t];
    for(let i=0;i<radialSegments;i++){
      const a=i/radialSegments*Math.PI*2, ca=Math.cos(a), sa=Math.sin(a);
      const normal=[u[0]*ca+v[0]*sa,u[1]*ca+v[1]*sa,u[2]*ca+v[2]*sa];
      b.positions.push(c[0]+normal[0]*radius,c[1]+normal[1]*radius,c[2]+normal[2]*radius);
      b.normals.push(...normal);
    }
  }
  for(let r=0;r<rings;r++){
    for(let i=0;i<radialSegments;i++){
      const a=base+r*radialSegments+i;
      const next=base+r*radialSegments+(i+1)%radialSegments;
      const c=base+(r+1)*radialSegments+i;
      const d=base+(r+1)*radialSegments+(i+1)%radialSegments;
      b.indices.push(a,c,next,next,c,d);
    }
  }
}

function addSphere(bucketIndex, centerPoint, radii, latSegments=8, lonSegments=12, organic=false) {
  const b=buckets[bucketIndex], base=b.positions.length/3;
  for(let lat=0;lat<=latSegments;lat++){
    const theta=lat/latSegments*Math.PI;
    const st=Math.sin(theta), ct=Math.cos(theta);
    for(let lon=0;lon<=lonSegments;lon++){
      const phi=lon/lonSegments*Math.PI*2;
      const unit=[st*Math.cos(phi),ct,st*Math.sin(phi)];
      const displacement=organic
        ? 1 + 0.028*(Math.sin(unit[0]*7.1+unit[1]*4.2)+Math.sin(unit[1]*8.3+unit[2]*5.6)+Math.cos(unit[2]*6.8+unit[0]*3.9))/3
            + 0.006*Math.sin(unit[0]*19+unit[2]*13)*Math.cos(unit[1]*17-unit[0]*8)
        : 1;
      b.positions.push(
        centerPoint[0]+unit[0]*radii[0]*displacement,
        centerPoint[1]+unit[1]*radii[1]*displacement,
        centerPoint[2]+unit[2]*radii[2]*displacement
      );
      b.normals.push(...unit);
    }
  }
  for(let lat=0;lat<latSegments;lat++){
    for(let lon=0;lon<lonSegments;lon++){
      const a=base+lat*(lonSegments+1)+lon;
      const c=a+lonSegments+1;
      b.indices.push(a,c,a+1,c,c+1,a+1);
    }
  }
}

const basal=[], apical=[], axon=[], dendrites=[];
for(const node of nodes.values()){
  if(node.parent<=0 || !nodes.has(node.parent)) continue;
  const parent=nodes.get(node.parent);
  const segment={start:pointOf(parent),end:pointOf(node),radius:(parent.radius+node.radius)*0.5*scale};
  if(node.type===2 || parent.type===2) axon.push({node,parent,segment});
  else if(node.type===3){basal.push({node,parent,segment});dendrites.push({node,parent,segment});}
  else if(node.type===4){apical.push({node,parent,segment});dendrites.push({node,parent,segment});}
}

for(const item of basal){
  addTube(0,item.segment.start,item.segment.end,clampRadius(item.parent.radius*scale*1.72),clampRadius(item.node.radius*scale*1.72));
}
for(const item of apical){
  addTube(1,item.segment.start,item.segment.end,clampRadius(item.parent.radius*scale*1.72),clampRadius(item.node.radius*scale*1.72));
}
for(const item of axon){
  addTube(2,item.segment.start,item.segment.end,clampRadius(item.parent.radius*scale*1.52),clampRadius(item.node.radius*scale*1.52));
}

const somaNodes=all.filter(n=>n.type===1);
if(somaNodes.length){
  const somaCenter=[0,0,0];
  for(const n of somaNodes){const p=pointOf(n);for(let i=0;i<3;i++)somaCenter[i]+=p[i]/somaNodes.length;}
  const radius=Math.max(...somaNodes.map(n=>n.radius))*scale;
  addSphere(3,somaCenter,[radius*1.06,radius*0.98,radius*0.9],40,64,true);
}

const junctions=all.filter(n=>n.type!==1 && n.children.length>1);
for(const node of junctions){
  const bucket=node.type===2?2:(node.type===4?1:0);
  const p=pointOf(node),r=Math.max(0.0035,node.radius*scale*1.82);
  addSphere(bucket,p,[r,r,r],7,10);
}

// Fine dendritic spines, sampled along the real dendritic reconstruction.
let spineIndex=0;
for(const item of dendrites){
  if(spineIndex>=520) break;
  const a=item.segment.start,b=item.segment.end;
  const dir=[b[0]-a[0],b[1]-a[1],b[2]-a[2]], length=Math.hypot(...dir);
  if(length<0.012 || item.segment.radius>0.04) continue;
  const axis=dir.map(v=>v/length);
  const reference=Math.abs(axis[1])<0.82?[0,1,0]:[1,0,0];
  let side=[axis[1]*reference[2]-axis[2]*reference[1],axis[2]*reference[0]-axis[0]*reference[2],axis[0]*reference[1]-axis[1]*reference[0]];
  side=side.map(v=>v/Math.hypot(...side));
  const count=Math.max(1,Math.min(3,1+Math.floor(length/0.06)));
  for(let i=0;i<count && spineIndex<520;i++,spineIndex++){
    const t=(i+0.42)/Math.max(1,count);
    const base=a.map((v,k)=>v+(b[k]-v)*t);
    const angle=spineIndex*2.399963229728653;
    const ca=Math.cos(angle),sa=Math.sin(angle);
    const cross=[axis[1]*side[2]-axis[2]*side[1],axis[2]*side[0]-axis[0]*side[2],axis[0]*side[1]-axis[1]*side[0]];
    let outward=side.map((v,k)=>v*ca+cross[k]*sa+axis[k]*(axis[0]*side[0]+axis[1]*side[1]+axis[2]*side[2])*(1-ca));
    outward=[outward[0],outward[1]+0.22,outward[2]];
    const ol=Math.hypot(...outward);outward=outward.map(v=>v/ol);
    const spineLength=0.052+(spineIndex%4)*0.008;
    const tip=base.map((v,k)=>v+outward[k]*spineLength);
    addTube(4,base,tip,0.0038,0.0031,8,2);
    const headRadius=0.0075+(spineIndex%3)*0.0011;
    addSphere(4,tip,[headRadius*1.12,headRadius,headRadius],6,9);
  }
}

// Small terminal boutons mark the ends of the reconstructed axon.
for(const node of all){
  if(node.type!==2 || node.children.length!==0 || node.parent<=0) continue;
  const p=pointOf(node),r=Math.max(0.009,node.radius*scale*2.15);
  addSphere(5,p,[r*1.12,r,r],7,10);
}

// Keep the actual longest axon route for the animated electrical signal.
let longestAxonPath=[];
const walkAxon=(node,path)=>{
  const next=[...path,node];
  const children=node.children.map(id=>nodes.get(id)).filter(child=>child&&child.type===2);
  if(!children.length){if(next.length>longestAxonPath.length)longestAxonPath=next;return;}
  for(const child of children) walkAxon(child,next);
};
const axonRoots=all.filter(n=>n.type===2 && nodes.has(n.parent) && nodes.get(n.parent).type===1);
for(const node of axonRoots) walkAxon(node,[]);
const axonSignalPath=longestAxonPath.map(pointOf);

function align4(value){return (value+3)&~3;}
const binaryParts=[];
const bufferViews=[];
const accessors=[];
let byteOffset=0;
function addBinary(data,target){
  const pad=align4(byteOffset)-byteOffset;
  if(pad){binaryParts.push(Buffer.alloc(pad));byteOffset+=pad;}
  const viewOffset=byteOffset;
  binaryParts.push(data);
  byteOffset+=data.length;
  const view={buffer:0,byteOffset:viewOffset,byteLength:data.length};
  if(target)view.target=target;
  bufferViews.push(view);
  return bufferViews.length-1;
}
function addAccessor(view,componentType,count,type,minValue,maxValue){
  const accessor={bufferView:view,byteOffset:0,componentType,count,type};
  if(minValue)accessor.min=minValue;
  if(maxValue)accessor.max=maxValue;
  accessors.push(accessor);
  return accessors.length-1;
}

const primitives=[];
for(let materialIndex=0;materialIndex<buckets.length;materialIndex++){
  const bucket=buckets[materialIndex];
  if(!bucket.indices.length) continue;
  const positionArray=new Float32Array(bucket.positions);
  const normalArray=new Float32Array(bucket.normals);
  const indexArray=new Uint32Array(bucket.indices);
  const pMin=[Infinity,Infinity,Infinity],pMax=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<positionArray.length;i+=3){
    for(let k=0;k<3;k++){
      pMin[k]=Math.min(pMin[k],positionArray[i+k]);
      pMax[k]=Math.max(pMax[k],positionArray[i+k]);
    }
  }
  const posView=addBinary(Buffer.from(positionArray.buffer),34962);
  const normView=addBinary(Buffer.from(normalArray.buffer),34962);
  const indexView=addBinary(Buffer.from(indexArray.buffer),34963);
  const positionAccessor=addAccessor(posView,5126,positionArray.length/3,'VEC3',pMin,pMax);
  const normalAccessor=addAccessor(normView,5126,normalArray.length/3,'VEC3');
  const indexAccessor=addAccessor(indexView,5125,indexArray.length,'SCALAR');
  primitives.push({attributes:{POSITION:positionAccessor,NORMAL:normalAccessor},indices:indexAccessor,material:materialIndex,mode:4});
}

const bin=Buffer.concat(binaryParts,byteOffset);
const gltf={
  asset:{version:'2.0',generator:'NeuroVerse local cortical-neuron builder',extras:{morphology:'NeuroMorpho.Org Fig-7 / NMO_10170',license:'CC BY 4.0'}},
  scene:0,
  scenes:[{nodes:[0],extras:{axonSignalPath}}],
  nodes:[{mesh:0,name:'Fig-7 cortical neuron'}],
  meshes:[{name:'Reconstructed cortical neuron',primitives}],
  materials:materials.map(m=>({name:m.name,pbrMetallicRoughness:m, doubleSided:true})),
  accessors,
  bufferViews,
  buffers:[{byteLength:bin.length}]
};
const json=Buffer.from(JSON.stringify(gltf),'utf8');
const jsonPadded=Buffer.concat([json,Buffer.alloc(align4(json.length)-json.length,0x20)]);
const binPadded=Buffer.concat([bin,Buffer.alloc(align4(bin.length)-bin.length)]);
const totalLength=12+8+jsonPadded.length+8+binPadded.length;
const header=Buffer.alloc(12);
header.writeUInt32LE(0x46546c67,0);
header.writeUInt32LE(2,4);
header.writeUInt32LE(totalLength,8);
const jsonHeader=Buffer.alloc(8);
jsonHeader.writeUInt32LE(jsonPadded.length,0);
jsonHeader.writeUInt32LE(0x4e4f534a,4);
const binHeader=Buffer.alloc(8);
binHeader.writeUInt32LE(binPadded.length,0);
binHeader.writeUInt32LE(0x004e4942,4);
const glb=Buffer.concat([header,jsonHeader,jsonPadded,binHeader,binPadded],totalLength);
writeFileSync(outputPath,glb);
console.log(JSON.stringify({
  output:'assets/fig7-cortical-neuron.glb',
  bytes:glb.length,
  nodes:nodes.size,
  dendriticSegments:basal.length+apical.length,
  axonSegments:axon.length,
  bifurcations:junctions.length,
  spineCount:spineIndex,
  terminalBoutons:all.filter(n=>n.type===2&&n.children.length===0).length,
  axonSignalPoints:axonSignalPath.length
},null,2));
