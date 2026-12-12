<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
const props=defineProps<{
 body:{height:number;leg:number;shoulder:number;bust:number;waist:number;hip:number;foot:number}
 garment:{short:number;long:number;waist:number;liningLength:number}
 kind:string;skirtStyle:string;color:string;lining:boolean
}>()
const emit=defineEmits<{fallback:[]}>()
const host=ref<HTMLDivElement>(),failed=ref(false),rotating=ref(false)
let renderer:THREE.WebGLRenderer|undefined, controls:OrbitControls|undefined, observer:ResizeObserver|undefined
let scene:THREE.Scene,camera:THREE.PerspectiveCamera,model:THREE.Group
let frame=0
const skin=new THREE.MeshStandardMaterial({color:'#ddc5b3',roughness:.85})
function clearModel(){if(!model)return;model.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const materials=Array.isArray(o.material)?o.material:[o.material];materials.forEach(m=>{if(m!==skin)m.dispose()})}});model.clear()}
function ellipsoid(x:number,y:number,z:number,rx:number,ry:number,rz:number,material=skin){const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,28,20),material);mesh.position.set(x,y,z);mesh.scale.set(rx,ry,rz);model.add(mesh)}
function limb(a:THREE.Vector3,b:THREE.Vector3,r1:number,r2:number){const direction=b.clone().sub(a);const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r2,r1,direction.length(),20),skin);mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction.normalize());model.add(mesh);ellipsoid(b.x,b.y,b.z,r2,r2,r2)}
// Elliptical rings form an open fabric surface; all coordinates are centimetres.
function fabric(rings:{y:number;rx:number;rz:number}[],material:THREE.Material,pleats=false,hemDelta=0){
 const positions:number[]=[],indices:number[]=[],segments=128
 rings.forEach((ring,j)=>{for(let i=0;i<=segments;i++){const t=i/segments*Math.PI*2,progress=j/(rings.length-1),fold=pleats?Math.cos(t*32)*1.3*progress:Math.cos(t*10)*.25*progress;positions.push(Math.sin(t)*(ring.rx+fold),ring.y+(j===rings.length-1?hemDelta*Math.cos(t)**2:0),Math.cos(t)*(ring.rz+fold))}})
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<segments;i++){const a=j*(segments+1)+i,b=a+segments+1;indices.push(a,b,a+1,b,b+1,a+1)}
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();model.add(new THREE.Mesh(geometry,material))
}
function rebuild(){
 if(!model)return;clearModel()
 const b=props.body,g=props.garment,crotch=b.leg,waist=crotch+23,shoulder=b.height-29
 const wr=b.waist/(2*Math.PI),hr=b.hip/(2*Math.PI),br=b.bust/(2*Math.PI)
 ellipsoid(0,b.height-11,0,8,11,7.5);ellipsoid(0,b.height-24,0,4.5,6,4.5)
 fabric([{y:shoulder,rx:b.shoulder/2,rz:8},{y:shoulder-12,rx:br,rz:br*.78},{y:waist,rx:wr,rz:wr*.78},{y:waist-16,rx:hr,rz:hr*.78},{y:crotch,rx:hr*.7,rz:8}],skin)
 for(const side of [-1,1]){limb(new THREE.Vector3(side*8,crotch+3,0),new THREE.Vector3(side*8,crotch*.52,0),7,5);limb(new THREE.Vector3(side*8,crotch*.52,0),new THREE.Vector3(side*8,5,0),5,3);ellipsoid(side*8,3,b.foot*.2,4,3,b.foot/2);limb(new THREE.Vector3(side*(b.shoulder/2-1),shoulder-2,0),new THREE.Vector3(side*(b.shoulder/2+6),shoulder-28,0),4.8,3.5);limb(new THREE.Vector3(side*(b.shoulder/2+6),shoulder-28,0),new THREE.Vector3(side*(b.shoulder/2+8),shoulder-49,2),3.5,2.4);ellipsoid(side*(b.shoulder/2+8),shoulder-54,2,3,5,2)}
 const material=new THREE.MeshStandardMaterial({color:props.color,roughness:.92,side:THREE.DoubleSide})
 const topMaterial=props.kind==='dress'?material:new THREE.MeshStandardMaterial({color:'#faf7ed',roughness:.95,side:THREE.DoubleSide})
 fabric([{y:shoulder+1,rx:b.shoulder/2+1,rz:8.7},{y:shoulder-12,rx:br+1,rz:br*.78+1},{y:waist+1,rx:wr+1.2,rz:wr*.78+1.2}],topMaterial)
 const w=Math.max(wr+1.5,g.waist/Math.PI),hip=Math.max(hr+1.5,w),straight=props.kind==='skirt'&&props.skirtStyle==='straight',pleated=props.kind==='skirt'&&props.skirtStyle==='pleated'
 const length=props.kind==='dress'?Math.max(5,g.long-(shoulder-waist)):g.long
 const uneven=props.kind==='dress'||props.skirtStyle==='asymmetric',delta=uneven?Math.min(length-3,Math.max(0,g.long-g.short)):0
 if(props.lining)fabric([{y:waist-.5,rx:w-.3,rz:w*.78},{y:waist-g.liningLength,rx:hip+2,rz:hip*.78+2}],new THREE.MeshStandardMaterial({color:'#e5dfcf',roughness:1,side:THREE.DoubleSide}))
 const flare=straight?0:pleated?16:12,hemY=waist-length
 fabric([{y:waist+1,rx:w,rz:w*.78+1},{y:waist-Math.min(16,length*.3),rx:hip,rz:hip*.78+1},{y:hemY,rx:hip+flare,rz:hip*.78+flare*.7+1}],material,pleated,delta)
 fabric([{y:waist+1.4,rx:w+.2,rz:w*.78+1.2},{y:waist-1,rx:w+.2,rz:w*.78+1.2}],new THREE.MeshStandardMaterial({color:props.color,roughness:1,side:THREE.DoubleSide}))
 model.userData.style=props.skirtStyle
}
function reset(){if(!camera||!controls)return;camera.position.set(145,105,285);controls.target.set(0,props.body.height/2,0);controls.update()}
function onLost(event:Event){event.preventDefault();failed.value=true;cancelAnimationFrame(frame)}
onMounted(()=>{
 try{
 scene=new THREE.Scene();scene.background=new THREE.Color('#f0f2eb');camera=new THREE.PerspectiveCamera(39,1,1,1500)
 renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;host.value!.append(renderer.domElement);renderer.domElement.setAttribute('aria-label','3D 穿搭模型，可拖曳旋轉與縮放');renderer.domElement.addEventListener('webglcontextlost',onLost)
 scene.add(new THREE.HemisphereLight('#ffffff','#b5bba8',2.5));const light=new THREE.DirectionalLight('#fff7ea',3);light.position.set(-100,200,160);scene.add(light);const fill=new THREE.DirectionalLight('#ffffff',1);fill.position.set(100,80,-100);scene.add(fill)
 const floor=new THREE.Mesh(new THREE.CylinderGeometry(55,55,1,64),new THREE.MeshStandardMaterial({color:'#e0e5d8',roughness:1}));floor.position.y=-1;scene.add(floor)
 const grid=new THREE.GridHelper(110,10,'#c9d1be','#d5ddca');grid.position.y=-.4;scene.add(grid)
 model=new THREE.Group();scene.add(model);rebuild();controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.enablePan=false;controls.minDistance=150;controls.maxDistance=600;controls.minPolarAngle=.2;controls.maxPolarAngle=Math.PI*.8;controls.autoRotateSpeed=1.4;reset()
 observer=new ResizeObserver(()=>{if(!host.value||!renderer)return;const {width,height}=host.value.getBoundingClientRect();if(!width||!height)return;renderer.setSize(width,height);camera.aspect=width/height;camera.updateProjectionMatrix()});observer.observe(host.value!)
 const animate=()=>{frame=requestAnimationFrame(animate);controls!.autoRotate=rotating.value;controls!.update();renderer!.render(scene,camera)};animate()
 }catch{failed.value=true}
})
watch(()=>[props.body,props.garment,props.kind,props.skirtStyle,props.color,props.lining],rebuild,{deep:true})
onBeforeUnmount(()=>{cancelAnimationFrame(frame);observer?.disconnect();controls?.dispose();clearModel();skin.dispose();scene?.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const m=Array.isArray(o.material)?o.material:[o.material];m.forEach(v=>v.dispose())}if(o instanceof THREE.LineSegments){o.geometry.dispose();const m=Array.isArray(o.material)?o.material:[o.material];m.forEach(v=>v.dispose())}});renderer?.domElement.removeEventListener('webglcontextlost',onLost);renderer?.dispose()})
</script>
<template><div class="three-preview"><div ref="host" class="three-canvas"/><div v-if="failed" class="three-fallback"><p>此裝置暫時無法顯示 3D 預覽</p><button @click="emit('fallback')">切換 2D 預覽</button></div><template v-else><div class="three-actions"><button :aria-pressed="rotating" @click="rotating=!rotating">{{rotating?'Ⅱ 暫停旋轉':'↻ 自動旋轉'}}</button><button @click="reset">重設視角</button></div><p class="three-hint">拖曳旋轉 · 滾輪或雙指縮放</p></template></div></template>
<style scoped>
.three-preview{width:100%;height:100%;position:relative}.three-canvas{width:100%;height:100%;overflow:hidden;touch-action:none}.three-canvas :deep(canvas){display:block;width:100%;height:100%;touch-action:none}.three-actions{position:absolute;top:8px;left:0;right:0;display:flex;justify-content:center;gap:8px}.three-actions button,.three-fallback button{border:1px solid #d4ddc9;background:#fafcf5e8;border-radius:5px;padding:7px 10px;font-size:10px;color:#647654}.three-actions button[aria-pressed=true]{background:#dce7ce}.three-hint{position:absolute;bottom:0;left:0;right:0;text-align:center;pointer-events:none;color:#7b896c;font-size:10px}.three-fallback{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#f0f2eb}
</style>
