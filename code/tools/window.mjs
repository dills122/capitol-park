import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {pathToFileURL} from 'node:url'
import {execFileSync} from 'node:child_process'
const {build}=await import(process.env.ESBUILD_MODULE||'esbuild')
const src=file=>readFileSync('code/'+file,'utf8')
const bundle=async(name)=>(await build({entryPoints:['code/'+name+'.js'],bundle:true,write:false,
  format:'esm',target:'es2022',minify:true,alias:{three:resolve('code/vendor/three/build/three.module.js')}})).outputFiles[0].text
const inline=(html,code,data)=>html.replace('<script type="module">',()=>'<script type="module">'+code)
    .replace('id="plates">',()=> 'id="plates">'+JSON.stringify(data))
const webp=path=>'data:image/webp;base64,'+execFileSync('cwebp',['-quiet','-q','96',path,'-o','-'],{maxBuffer:8000000}).toString('base64')
mkdirSync('window',{recursive:true})
if(process.argv.includes('--paint')){
  // Use the same full Park lights oil/gouache pipeline as Compare.html.
  const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
  const entries=(process.argv.includes('--day')?['day']:['day','night']).map((title,night)=>({title,night,current:webp('window/'+title+'-stott.png')}))
  const path=resolve('window/underpainting.html')
  writeFileSync(path,inline(src('study.html'),await bundle('study'),entries))
  const browser=await chromium.launch({channel:'chrome',headless:true,args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:[]})
  try{
    const p=await browser.newPage()
    p.on('pageerror',e=>console.error(e))
    await p.goto(pathToFileURL(path).href)
    for(const {title,night} of entries){
      if(night)await p.selectOption('#view',{index:night})
      await p.waitForFunction(n=>window.ready>n,night)
      const frame=await p.locator('canvas').evaluate(c=>c.toDataURL().split(',')[1])
      if(frame.length<250000)throw Error('Painting did not load')
      writeFileSync('window/'+title+'.png',Buffer.from(frame,'base64'))
    }
  }finally{await browser.close()}
}
if(!process.argv.includes('--plates-only')){
  const output=resolve('window/bake-snow.mjs')
  await build({entryPoints:['code/tools/window-snow.js'],platform:'node',bundle:true,format:'esm',
    alias:{three:resolve('code/vendor/three/build/three.module.js')},outfile:output})
  const {bakeSnow}=await import(pathToFileURL(output))
  const snow=bakeSnow().toString('base64')
  const images={snow,day:webp('window/day.png'),night:webp('window/night.png'),
    dayDepth:readFileSync('window/day-depth.bin').toString('base64'),
    sunlight:readFileSync('window/sunlight.bin').toString('base64'),depth:readFileSync('window/night-depth.bin').toString('base64')}
  const ordinary=dirname(fileURLToPath(import.meta.resolve('ordinary-hours')))
  const credits=['LICENSE-open-all-night.txt','vendor/three/LICENSE','vendor/cormorant/Cormorant-LICENSE'].map(src)
    .concat(readFileSync(resolve(ordinary,'../LICENSE'),'utf8')).join('\n')
  const ledger=JSON.parse(src('sounds/Sources.json'))
  const bank=Object.fromEntries(Object.entries(ledger.samples)
    .filter(([key])=>!['glass0','glass1','tables','stop','start','door'].includes(key)).map(([key,s])=>
    [key,readFileSync('code/sounds/'+s.path).toString('base64')]))
  for(const key of ['stone','eleven','rail'])bank[key]=readFileSync('code/sounds/'+key+'.mp3').toString('base64')
  const font='data:font/woff2;base64,'+readFileSync('code/vendor/cormorant/serif.woff2').toString('base64')
  writeFileSync('Stott.html',inline(src('window.html')
    .replace('<link rel="stylesheet" href="kit/page/overlay/controls.css">',()=>'<style>'+src('kit/page/overlay/controls.css')+'</style>')
    .replace('<script src="kit/page/overlay/controls.js"></script>',()=>'<script>'+src('kit/page/overlay/controls.js')+'</script>')
    .replace('serif.woff2',font).replace('id="recordings">',()=> 'id="recordings">'+JSON.stringify(bank)),await bundle('window'),images)+'\n<!--\n'+credits+'\n-->\n')
}
