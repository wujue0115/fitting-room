<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import './style.css'
import Fitting3D from './components/Fitting3D.vue'
const viewMode = ref('3d')
const editor = ref<'body' | 'clothes' | null>(null)
const settingsDialog = ref<HTMLDialogElement>()
let previousOverflow = ''
watch(editor, (value, previous) => {
 if(value && !previous){
  previousOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  settingsDialog.value?.showModal()
 } else if(!value){
  settingsDialog.value?.close()
  document.body.style.overflow = previousOverflow
 }
})
onBeforeUnmount(() => { if(editor.value) document.body.style.overflow = previousOverflow })

const defaults = { height: 165, leg: 77, shoulder: 38, bust: 86, waist: 66, hip: 92, foot: 24 }
const body = reactive({ ...defaults })
const fields = [ ['height','身高',140,195], ['leg','腿內長',55,100], ['shoulder','肩寬',30,52], ['bust','胸圍',65,125], ['waist','腰圍',50,115], ['hip','臀圍',70,135], ['foot','腳長',20,30] ] as const
const size = ref('1'), kind = ref('skirt'), color = ref('#9ba58b'), lining = ref(true), guides = ref(true)
const skirtStyles = [
 { id:'asymmetric', name:'不對稱裙', description:'高低裙襬，輕盈有層次', icon:'M 14 5 H 30 L 40 48 Q 22 28 4 48 Z' },
 { id:'aline', name:'A 字裙', description:'腰部收合，裙襬自然展開', icon:'M 14 5 H 30 L 40 47 H 4 Z' },
 { id:'straight', name:'直筒裙', description:'順著臀線，俐落直落裙襬', icon:'M 14 5 H 30 Q 36 15 34 47 H 10 Q 8 15 14 5 Z' },
 { id:'pleated', name:'百褶裙', description:'規律摺線，寬鬆展開輪廓', icon:'M 14 5 H 30 L 42 47 H 2 Z M 17 7 L 12 45 M 22 7 V 45 M 27 7 L 32 45' },
] as const
const skirtStyle = ref('asymmetric')
const selectedStyle = computed(() => skirtStyles.find(style => style.id === skirtStyle.value) ?? skirtStyles[0])
const unevenHem = computed(() => kind.value === 'dress' || skirtStyle.value === 'asymmetric')
watch(unevenHem, value => { if(value && garment.short>garment.long) garment.short=garment.long })
const garment = reactive({ short:65, long:87, waist:32.5, liningLength:56 })
const notice = ref('')
const palette = ['#9ba58b','#343e38','#b7a18f','#777f94','#e5dccb','#a96e64']
watch(size, v => { if(v !== 'custom') Object.assign(garment, {short:v==='1'?65:75,long:v==='1'?87:97,waist:32.5,liningLength:56}) })
try { const saved=JSON.parse(localStorage.getItem('form-studio') || 'null'); if(saved) { for(const [key,,min,max] of fields) if(Number.isFinite(saved[key])) body[key]=Math.min(max,Math.max(min,saved[key])) } } catch { /* Use defaults if storage is unavailable. */ }
watch(body, () => { try { localStorage.setItem('form-studio',JSON.stringify(body)) } catch { /* Storage is optional. */ } })
const p = computed(() => {
 const s=2.45, top=44, bottom=top+body.height*s, crotch=bottom-body.leg*s, waist=crotch-23*s
 return {s,top,bottom,crotch,waist,shoulder:top+29*s,sw:body.shoulder*s/2,bw:body.bust/Math.PI*s/2,ww:body.waist/Math.PI*s/2,hw:body.hip/Math.PI*s/2,hip:waist+18*s}
})
const hem = computed(()=>Math.min(p.value.bottom+30,(kind.value==='dress'?p.value.shoulder:p.value.waist)+garment.long*p.value.s))
const shortHem = computed(()=>(kind.value==='dress'?p.value.shoulder:p.value.waist)+garment.short*p.value.s)
const skirtWidth = computed(() => {
 const a=p.value, w=Math.max(a.ww,garment.waist*a.s/2)
 return skirtStyle.value==='straight' ? Math.max(a.hw+5,w) : Math.max(a.hw+20,w+22)+(skirtStyle.value==='pleated'?26:15)
})
const garmentPath = computed(() => {
 const a=p.value,w=Math.max(a.ww,garment.waist*a.s/2),h=skirtWidth.value,y=hem.value
 if(kind.value==='dress') { const d=Math.max(a.hw+20,w+22)+15; return `M ${220-a.sw} ${a.shoulder} L 203 ${a.shoulder-6} Q 220 ${a.shoulder+21} 237 ${a.shoulder-6} L ${220+a.sw} ${a.shoulder} L ${220+w} ${a.waist} L ${220+d} ${y} Q 220 ${2*shortHem.value-y} ${220-d} ${y} L ${220-w} ${a.waist} Z` }
 if(skirtStyle.value==='straight') return `M ${220-w} ${a.waist} L ${220+w} ${a.waist} Q ${220+h+4} ${Math.min(a.hip,y)} ${220+h} ${y} L ${220-h} ${y} Q ${220-h-4} ${Math.min(a.hip,y)} ${220-w} ${a.waist} Z`
 const edge=skirtStyle.value==='asymmetric' ? `Q 220 ${2*shortHem.value-y} ${220-h} ${y}` : `L ${220-h} ${y}`
 return `M ${220-w} ${a.waist} L ${220+w} ${a.waist} L ${220+h} ${y} ${edge} Z`
})
const folds = computed(() => {
 const a=p.value,w=Math.max(a.ww,garment.waist*a.s/2)
 const pleated=kind.value==='skirt' && skirtStyle.value==='pleated'
 if(kind.value==='skirt' && skirtStyle.value==='straight') return []
 const h=kind.value==='dress'?Math.max(a.hw+20,w+22)+15:skirtWidth.value
 return Array.from({length:pleated?15:5},(_,i)=>{
  const t=(i+1)/(pleated?16:6),x=t*2-1
  const y=unevenHem.value ? shortHem.value+(hem.value-shortHem.value)*x*x : hem.value
  return `M ${220+x*w} ${a.waist+7} L ${220+x*h} ${y-2}`
 })
})
const difference=computed(()=>Math.round((garment.waist*2-body.waist)*10)/10)
const fit=computed(()=>difference.value<0?'腰圍小於身體尺寸':difference.value<5?'腰部較貼合':'腰部較寬鬆')
function save(){const blob=new Blob([JSON.stringify({body:{...body},garment:{...garment},size:size.value,kind:kind.value,skirtStyle:skirtStyle.value,color:color.value,lining:lining.value},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='my-outfit.json';a.click();URL.revokeObjectURL(url);notice.value='穿搭設定已匯出';setTimeout(()=>notice.value='',3000)}
</script>

<template>
 <header><a class="brand" href="./"><span class="brand-icon">f.</span> fitting room<span class="brand-sub">個人試衣間</span></a><span class="header-note">讓尺寸，成為想像的起點。</span><button class="save" @click="save">↓ <span>匯出穿搭</span></button></header>
 <main><div class="intro"><div><div class="eyebrow">YOUR EVERYDAY FITTING STUDIO</div><h1>先看比例，再找到喜歡的自己。</h1><p>建立你的身形，試試不同尺寸，讓每一件衣服更接近理想。</p></div><span class="step"><i></i> 即時比例預覽</span></div>
 <div class="studio-toolbar"><span>你的專屬試衣間</span><div><button @click="editor='body'">☷ 身形設定</button><button class="primary" @click="editor='clothes'">＋ 衣著設定</button></div></div>
 <div class="workspace">
 <section class="preview"><div class="preview-top"><span>THE FIT PREVIEW</span><div class="view-switch"><button :class="{active:viewMode==='2d'}" @click="viewMode='2d'">2D</button><button :class="{active:viewMode==='3d'}" @click="viewMode='3d'">3D</button></div><button v-if="viewMode==='2d'" :class="{active:guides}" @click="guides=!guides">⌗ 尺寸參考線</button></div><div class="figure-area"><Fitting3D v-if="viewMode==='3d'" :body="body" :garment="garment" :kind="kind" :skirt-style="skirtStyle" :color="color" :lining="lining" @fallback="viewMode='2d'"/><svg v-else viewBox="0 0 440 565" role="img" aria-label="依身體與衣服尺寸繪製的正面穿搭比例示意"><defs><linearGradient id="fabric" x1="0" x2="1"><stop :stop-color="color"/><stop offset=".48" :stop-color="color" stop-opacity=".78"/><stop offset="1" :stop-color="color"/></linearGradient><pattern id="grid" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".6" fill="#d8dbd2"/></pattern></defs><rect width="440" height="565" fill="url(#grid)"/><ellipse cx="220" :cy="p.bottom+12" rx="83" ry="9" fill="#dce0d5" opacity=".6"/>
 <g fill="#dfcabb" stroke="#c7b2a4" stroke-width="1"><ellipse cx="220" :cy="p.top+29" rx="22" ry="29"/><path :d="`M 210 ${p.top+52} L 208 ${p.shoulder-6} L ${220-p.sw} ${p.shoulder} Q ${220-p.sw-10} ${p.shoulder+28} ${220-p.sw-13} ${p.waist+42} Q ${220-p.sw-18} ${p.waist+63} ${220-p.sw-9} ${p.waist+65} L ${220-p.bw+5} ${p.shoulder+43} L ${220-p.ww} ${p.waist} Q ${220-p.hw-7} ${p.hip} ${220-p.hw} ${p.crotch+15} L 194 ${p.bottom-9} L ${194-body.foot*1.1} ${p.bottom} Q 180 ${p.bottom+8} 207 ${p.bottom} L 220 ${p.crotch} L 233 ${p.bottom} Q 260 ${p.bottom+8} ${246+body.foot*1.1} ${p.bottom} L 246 ${p.bottom-9} L ${220+p.hw} ${p.crotch+15} Q ${220+p.hw+7} ${p.hip} ${220+p.ww} ${p.waist} L ${220+p.bw-5} ${p.shoulder+43} L ${220+p.sw+9} ${p.waist+65} Q ${220+p.sw+18} ${p.waist+63} ${220+p.sw+13} ${p.waist+42} Q ${220+p.sw+10} ${p.shoulder+28} ${220+p.sw} ${p.shoulder} L 232 ${p.shoulder-6} L 230 ${p.top+52}`"/></g>
 <path v-if="kind==='skirt'" :d="`M ${220-p.sw} ${p.shoulder} L 204 ${p.shoulder-5} Q 220 ${p.shoulder+15} 236 ${p.shoulder-5} L ${220+p.sw} ${p.shoulder} L ${220+p.bw} ${p.shoulder+40} L ${220+p.ww+3} ${p.waist+3} L ${220-p.ww-3} ${p.waist+3} L ${220-p.bw} ${p.shoulder+40} Z`" fill="#faf8f1" stroke="#d4d3c8"/>
 <path v-if="lining" :d="`M ${220-p.ww} ${p.waist} L ${220+p.ww} ${p.waist} L ${220+p.hw+8} ${p.waist+garment.liningLength*p.s} L ${220-p.hw-8} ${p.waist+garment.liningLength*p.s} Z`" fill="#e9e3d7" stroke="#c4bcae"/>
 <path data-testid="garment" :d="garmentPath" fill="url(#fabric)" stroke="#58644e" stroke-opacity=".5"/><g :opacity="kind==='skirt' && skirtStyle==='pleated' ? .48 : .19"><path v-for="(fold,i) in folds" :key="i" :d="fold" fill="none" :stroke="i%2===0?'#fff':'#46533b'" :stroke-width="kind==='skirt' && skirtStyle==='pleated'?2:1.4"/></g>
 <path :d="`M ${220-Math.max(p.ww,garment.waist*p.s/2)} ${p.waist+5} H ${220+Math.max(p.ww,garment.waist*p.s/2)}`" stroke="#56634c" opacity=".4"/>
 <g v-if="guides" stroke="#88927d" fill="#737c69" font-size="10"><path :d="`M 66 ${p.top} V ${p.bottom} M 61 ${p.top} H 71 M 61 ${p.bottom} H 71`" fill="none"/><text x="55" :y="(p.top+p.bottom)/2" stroke="none" :transform="`rotate(-90 55 ${(p.top+p.bottom)/2})`">身高 {{body.height}} cm</text><path :d="`M 300 ${p.waist} H 370 M 315 ${hem} H 370 M 362 ${p.waist} V ${hem}`" stroke-dasharray="3 4" fill="none"/><text x="375" :y="(p.waist+hem)/2" stroke="none" :transform="`rotate(90 375 ${(p.waist+hem)/2})`">最長處 {{garment.long}} cm</text></g>
 </svg></div><div class="view-label"><span class="dot"></span> {{viewMode==='3d'?'360° 立體預覽':'正面'}} <span class="divider">/</span> 比例示意</div><div class="preview-bottom"><span>{{body.height}} <small>cm 身高</small></span><span>{{body.leg}} <small>cm 腿內長</small></span><span>{{size==='custom'?'自訂':'尺寸 '+size}} <small>試穿中</small></span></div></section>

 </div><footer><span>fitting room / 穿搭從了解自己開始</span><p>2D／3D 均為比例示意，未模擬真實布料物理。實際版型、材質與手工測量誤差會影響穿著效果。</p><span>MADE TO FIT YOU</span></footer></main><Teleport to="body"><dialog ref="settingsDialog" class="settings-dialog" aria-labelledby="settings-title" @cancel="editor=null" @close="editor=null" @click="($event.target===settingsDialog) && (editor=null)"><div class="settings-sheet"><div class="sheet-handle" aria-hidden="true"></div><div class="settings-heading"><div><span class="eyebrow">MAKE IT YOURS</span><h2 id="settings-title">調整你的穿搭</h2></div><button class="close-settings" aria-label="關閉設定" @click="editor=null">✕</button></div><div class="settings-tabs"><button :class="{selected:editor==='body'}" :aria-pressed="editor==='body'" aria-controls="body-settings" @click="editor='body'">身形設定</button><button :class="{selected:editor==='clothes'}" :aria-pressed="editor==='clothes'" aria-controls="clothes-settings" @click="editor='clothes'">衣著設定</button></div><div class="settings-scroll"> <section v-show="editor==='body'" id="body-settings" class="panel body-panel"><div class="panel-title"><h2><span>01</span> 我的身形</h2><button class="text-button" @click="Object.assign(body,defaults)">重設</button></div><div class="unit-note">每個人都有自己的比例 <span>單位 cm</span></div>
 <div class="measurement" v-for="[key,label,min,max] in fields" :key="key"><label :for="key">{{label}} <small v-if="key==='leg'">胯下至地面</small></label><div class="number-wrap"><input :id="key" type="number" :min="min" :max="max" :value="body[key]" @change="body[key]=Math.min(max,Math.max(min,Number(($event.target as HTMLInputElement).value)||min))"/><span>cm</span></div><input :aria-label="label+'滑桿'" type="range" :min="min" :max="max" :step="key==='foot'?0.5:1" v-model.number="body[key]" /></div>
 <div class="tip"><span>↗</span><p>用皮尺輕貼身體測量。<br/>你的身形數值會自動保存在此瀏覽器。</p></div></section>
 <section v-show="editor==='clothes'" id="clothes-settings" class="panel clothes-panel"><div class="panel-title"><h2><span>02</span> 挑選衣著</h2><span class="pill">可自訂</span></div><div class="tabs"><button :class="{selected:kind==='skirt'}" @click="kind='skirt'">裙裝</button><button :class="{selected:kind==='dress'}" @click="kind='dress'">無袖洋裝</button></div><div v-if="kind==='skirt'" class="skirt-styles" role="group" aria-label="裙子樣式"><button v-for="style in skirtStyles" :key="style.id" :aria-pressed="skirtStyle===style.id" :class="{selected:skirtStyle===style.id}" @click="skirtStyle=style.id"><svg viewBox="0 0 44 54" aria-hidden="true"><path :d="style.icon" :fill="color" stroke="currentColor" stroke-width="1"/></svg><span>{{style.name}}</span></button></div><div class="garment-heading"><div class="mini-skirt" :style="{background:color}"></div><div><span class="eyebrow">THE EVERYDAY COLLECTION</span><h3>{{kind==='skirt'?selectedStyle.name:'簡約無袖洋裝'}}</h3><p>{{kind==='skirt'?selectedStyle.description:'自訂示範款・肩點起算衣長'}}</p></div></div><label class="field-label">試穿尺寸</label><div class="sizes"><button v-for="s in ['1','2','custom']" :key="s" :class="{selected:size===s}" @click="size=s">{{s==='custom'?'自訂':'尺寸 '+s}}</button></div><div class="clothing-fields"><label v-if="unevenHem">最短衣長 <div><input aria-label="最短衣長" type="number" min="10" :max="garment.long" v-model.number="garment.short" @change="garment.short=Math.max(10,Math.min(garment.long,garment.short));size='custom'"/> cm</div></label><label>{{unevenHem?'最長衣長':'裙長'}} <div><input aria-label="最長衣長" type="number" :min="unevenHem?garment.short:10" max="150" v-model.number="garment.long" @change="garment.long=Math.min(150,Math.max(unevenHem?garment.short:10,garment.long));size='custom'"/> cm</div></label><label>腰圍（平量）<div><input aria-label="衣服平量腰圍" type="number" min="20" max="75" step="0.5" v-model.number="garment.waist" @change="garment.waist=Math.min(75,Math.max(20,garment.waist));size='custom'"/> cm</div></label></div><p class="helper">平量 {{garment.waist}} cm ≈ 一圈 {{garment.waist*2}} cm</p><div class="color-label"><label class="field-label">衣服顏色</label><span>{{color}}</span></div><div class="swatches"><button v-for="c in palette" :key="c" :style="{background:c}" :class="{chosen:color===c}" :aria-label="'顏色 '+c" @click="color=c">{{color===c?'✓':''}}</button><input type="color" v-model="color" aria-label="自訂衣服顏色"/></div><div class="lining"><label><input type="checkbox" v-model="lining"/> 搭配內襯裙</label><span v-if="lining"><input aria-label="襯裙長度" type="number" min="20" max="120" v-model.number="garment.liningLength" @change="garment.liningLength=Math.min(120,Math.max(20,garment.liningLength))"/> cm</span></div><div class="fit-card"><div><span>◌</span><strong>{{fit}}</strong></div><p>衣服腰圍與身體相差 {{difference>0?'+':''}}{{difference}} cm。鬆緊帶可伸展範圍未知，請再確認商品資訊。</p></div></section></div><div class="settings-done"><span>尺寸與顏色即時更新</span><button @click="editor=null">完成，查看穿搭</button></div></div></dialog></Teleport><div v-if="notice" class="toast" role="status">{{notice}}</div>
</template>
