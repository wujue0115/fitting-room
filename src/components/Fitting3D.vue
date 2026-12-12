<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js'
import { createMannequin, disposeMannequin } from '../three/mannequin'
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
let bodyAsset:THREE.Group|undefined
let alive=true
function rebuild(){
 if(!scene)return
 if(model){scene.remove(model);disposeMannequin(model)}
 model=createMannequin(props,!!bodyAsset)
 if(bodyAsset){
  const person=cloneSkeleton(bodyAsset)
  person.traverse(object=>{if(object instanceof THREE.Mesh){object.geometry=object.geometry.clone();object.material=new THREE.MeshStandardMaterial({color:'#d8ad95',roughness:.82,side:THREE.DoubleSide})}})
  const bounds=new THREE.Box3().setFromObject(person)
  const size=new THREE.Vector3(),center=new THREE.Vector3();bounds.getSize(size);bounds.getCenter(center)
  const scale=props.body.height/size.y
  person.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale)
  person.scale.set(scale*(props.body.shoulder/38)*.97,scale,scale*((props.body.bust+props.body.hip)/178)*.96)
  person.traverse(object=>{if(object instanceof THREE.Mesh){object.castShadow=true;object.receiveShadow=true}})
  model.add(person)
 }
 scene.add(model)
}
function angleView(angle:number){
 if(!camera||!controls)return
 rotating.value=false
 controls.target.set(0,props.body.height*.49,0)
 const distance=Math.max(290,props.body.height*1.85)
 camera.position.set(Math.sin(angle)*distance,props.body.height*.54,Math.cos(angle)*distance)
 controls.update()
}
function reset(){if(!camera||!controls)return;angleView(.2)}
function onLost(event:Event){event.preventDefault();failed.value=true;cancelAnimationFrame(frame)}
onMounted(()=>{
 try{
 scene=new THREE.Scene();scene.background=new THREE.Color('#f0f2eb');camera=new THREE.PerspectiveCamera(39,1,1,1500)
 renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;host.value!.append(renderer.domElement);renderer.domElement.setAttribute('aria-label','3D 穿搭模型，可拖曳旋轉與縮放');renderer.domElement.addEventListener('webglcontextlost',onLost)
 scene.add(new THREE.HemisphereLight('#ffffff','#c4c3b7',1.8))
 const light=new THREE.DirectionalLight('#fff8ed',2.4);light.position.set(-90,230,130);light.castShadow=true;light.shadow.mapSize.set(2048,2048);Object.assign(light.shadow.camera,{left:-130,right:130,top:220,bottom:-130,near:1,far:600});light.shadow.normalBias=.5;light.shadow.bias=-.00015;scene.add(light)
 const fill=new THREE.DirectionalLight('#e4edf5',1.4);fill.position.set(130,100,-100);scene.add(fill)
 const floor=new THREE.Mesh(new THREE.CircleGeometry(85,96),new THREE.MeshStandardMaterial({color:'#e5e8de',roughness:1}));floor.rotation.x=-Math.PI/2;floor.position.y=-.15;floor.receiveShadow=true;scene.add(floor)
 model=new THREE.Group();scene.add(model);rebuild();
 new GLTFLoader().load('/models/female-base-mesh.glb',gltf=>{if(!alive)return;bodyAsset=gltf.scene;rebuild()},undefined,()=>{ /* Keep the generated fallback mannequin. */ });controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.enablePan=false;controls.minDistance=150;controls.maxDistance=600;controls.minPolarAngle=.2;controls.maxPolarAngle=Math.PI*.54;controls.autoRotateSpeed=1.4;reset()
 observer=new ResizeObserver(()=>{if(!host.value||!renderer)return;const {width,height}=host.value.getBoundingClientRect();if(!width||!height)return;renderer.setSize(width,height);camera.aspect=width/height;camera.updateProjectionMatrix()});observer.observe(host.value!)
 const animate=()=>{frame=requestAnimationFrame(animate);controls!.autoRotate=rotating.value;controls!.update();renderer!.render(scene,camera)};animate()
 }catch{failed.value=true}
})
watch(()=>[props.body,props.garment,props.kind,props.skirtStyle,props.color,props.lining],rebuild,{deep:true})
onBeforeUnmount(()=>{alive=false;cancelAnimationFrame(frame);observer?.disconnect();controls?.dispose();if(model){scene?.remove(model);disposeMannequin(model)};scene?.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const m=Array.isArray(o.material)?o.material:[o.material];m.forEach(v=>v.dispose())}if(o instanceof THREE.LineSegments){o.geometry.dispose();const m=Array.isArray(o.material)?o.material:[o.material];m.forEach(v=>v.dispose())}});renderer?.domElement.removeEventListener('webglcontextlost',onLost);renderer?.dispose()})
</script>
<template><div class="three-preview"><div ref="host" class="three-canvas"/><div v-if="failed" class="three-fallback"><p>此裝置暫時無法顯示 3D 預覽</p><button @click="emit('fallback')">切換 2D 預覽</button></div><template v-else><div class="three-actions"><button :aria-pressed="rotating" @click="rotating=!rotating">{{rotating?'Ⅱ 暫停旋轉':'↻ 自動旋轉'}}</button><button @click="reset">重設視角</button></div><div class="three-views"><button @click="angleView(0)">正面</button><button @click="angleView(Math.PI/2)">側面</button><button @click="angleView(Math.PI)">背面</button></div><p class="three-hint">拖曳旋轉 · 滾輪或雙指縮放</p></template></div></template>
<style scoped>
.three-preview{width:100%;height:100%;position:relative}.three-canvas{width:100%;height:100%;overflow:hidden;touch-action:none}.three-canvas :deep(canvas){display:block;width:100%;height:100%;touch-action:none}.three-actions{position:absolute;top:8px;left:0;right:0;display:flex;justify-content:center;gap:8px}.three-actions button,.three-fallback button{border:1px solid #d4ddc9;background:#fafcf5e8;border-radius:5px;padding:7px 10px;font-size:10px;color:#647654}.three-actions button[aria-pressed=true]{background:#dce7ce}.three-views{position:absolute;bottom:32px;left:0;right:0;display:flex;justify-content:center;gap:4px}.three-views button{border:1px solid #d4ddc9;background:#fafcf5e8;border-radius:20px;padding:5px 12px;font-size:10px;color:#647654}.three-hint{position:absolute;bottom:0;left:0;right:0;text-align:center;pointer-events:none;color:#7b896c;font-size:10px}.three-fallback{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#f0f2eb}
</style>
