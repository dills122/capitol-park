import * as T from 'three'
import { Painter } from './paint.js'
import { finishes, paper, screenPass } from './finishes.js'

const $=id=>document.getElementById(id)
const entries=JSON.parse($('plates').textContent)
const notes={
  park:'Layered oil in the broad shapes, gouache on the edges and a little chalk in the evening lights.',
  oil:'Open All Night  /  Overlapping brush marks break up the pavement and reflections.',
  gouache:'Library Street  /  Matte washes keep the window frames, signs and small figures distinct.',
  chalk:'Library Street  /  Soft colour and dry paper grain spread the warm light.',
  after:'Library Street  /  Gouache shifts toward soft pastel as daylight fades.',
  print:'A Detroit poster study in deep blue-green ink, copper and cream.',
  raw:'The Cycles render, with the paint switched off.'
}
const W=1920,H=1080, camera=new T.Camera()
let style='park', engine, ticket=0, pending=false
const pic={value:null}
function init(){
  const gl=new T.WebGLRenderer({canvas:$('canvas'),antialias:false,preserveDrawingBuffer:true})
  gl.setSize(W,H,false)
  gl.outputColorSpace=T.LinearSRGBColorSpace
  const P=new Painter(gl,{finest:4,msaa:0})
  P.size(W,H,1)
  P.u.uShop.value.set(9,9,9.1,9.1)
  const surface=paper(gl,W,H,P)
  const raw=screenPass('varying vec2 coord;uniform sampler2D photo;void main(){gl_FragColor=texture2D(photo,coord);}',{photo:pic})
  // Return the display-colour Cycles plate to the oil painter's working space.
  const hdr=screenPass(`varying vec2 coord;uniform sampler2D photo;
    void main(){
      vec3 c=pow(min(texture2D(photo,coord).rgb,vec3(.999)),vec3(2.2));
      c=mix(vec3(dot(c,vec3(.3,.55,.15))),c,1./1.14);
      gl_FragColor=vec4(-log(max(1.-c,vec3(.0001)))/1.32,.004);
    }`,{photo:pic})
  return {
    load(image,id){
      pic.value?.dispose()
      pic.value=new T.Texture(image)
      pic.value.needsUpdate=true
      gl.setRenderTarget(surface.base)
      gl.render(raw,camera)
      gl.setRenderTarget(P.scene)
      gl.render(hdr,camera)
      gl.setRenderTarget(null)
      surface.register(id)
    },
    render(night){
      if(style==='raw')gl.render(raw,camera)
      else surface.draw(style,$('amount').valueAsNumber/100,night,{x:0,y:0,w:W/H,h:1})
    }
  }
}
function render(){
  for(const b of $('looks').children)b.setAttribute('aria-pressed',b.dataset.style===style)
  $('note').textContent=notes[style]
  $('amount').disabled=style==='raw'
  $('strength').value=style==='raw'?'Off':$('amount').value+'%'
  if(pending)return
  engine?.render(entries[$('view').selectedIndex].night)
  window.ready=(window.ready||0)+1
}
async function load(){
  const n=++ticket, i=$('view').selectedIndex, plate=entries[i]
  pending=true
  $('place').textContent=String(i+1).padStart(2,'0')+' / '+String(entries.length).padStart(2,'0')
  const image=new Image()
  image.src=plate[$('version').value]
  await image.decode()
  if(n!==ticket)return
  $('source').src=image.src
  if(engine)engine.load(image,i+':'+$('version').value)
  pending=false
  render()
}
function step(d){
  $('view').selectedIndex=($('view').selectedIndex+d+entries.length)%entries.length
  load()
}
for(const [id,label] of finishes){
  const b=document.createElement('button')
  b.textContent=label
  b.dataset.style=id
  b.onclick=()=>{style=id;render()}
  $('looks').appendChild(b)
}
for(const entry of entries)$('view').add(new Option(entry.title))
$('next').onclick=()=>step(1)
$('prev').onclick=()=>step(-1)
$('version').onchange=$('view').onchange=load
$('amount').oninput=render
$('canvas').onpointerdown=e=>{
  $('canvas').setPointerCapture(e.pointerId)
  $('source').hidden=false
}
$('canvas').onlostpointercapture=()=>{$('source').hidden=true}
addEventListener('keydown',e=>{
  if(e.target.matches('select,input')||e.metaKey||e.ctrlKey||e.altKey)return
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')step(e.key==='ArrowLeft'?-1:1)
  if(/^[1-7]$/.test(e.key))$('looks').children[+e.key-1].click()
})
if($('canvas').getContext('webgl2',{preserveDrawingBuffer:true,antialias:false})){
  engine=init()
}else{
  style='raw'
  $('source').hidden=false
  $('controls').hidden=true
  $('hint').textContent='WebGL 2 is unavailable. Both model passes are shown without paint.'
}
await load()
