import {readFileSync,writeFileSync} from 'node:fs'

const [before,after,destination]=process.argv.slice(2)
const pic=path=>'data:image/jpeg;base64,'+readFileSync(path).toString('base64')
writeFileSync(destination,`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Capitol Park · Daylight comparison</title>
<link rel="icon" href="data:,">
<style>
:root{color-scheme:dark;--paper:#fcf2de;--fawn:#c4b394;background:#121614;color:var(--paper);font:14px/1.4 system-ui,sans-serif}
*{box-sizing:border-box}
body{min-height:100svh;display:grid;place-items:center;margin:0}
main{width:min(96vw, max(740px, (100svh - 138px)*16/9),1920px);max-width:100%}
header,footer,aside{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap}
h1{font:normal 28px Georgia,serif;letter-spacing:-.035em;margin:0}
small{color:var(--fawn);text-transform:uppercase;font:11px/1.4 ui-monospace,monospace;letter-spacing:.14em}
figure{position:relative;margin:14px auto;aspect-ratio:16/9;overflow:hidden;isolation:isolate;--split:50%;background:#171c18}
img{width:100%;height:100%;display:block;position:absolute;inset:0;pointer-events:none;transform:var(--view,none)}
figure[data-detail="park"]{--view:translate(10%, -48%) scale(2)}
figure[data-detail="farwell"]{--view:translate(5%, 39%) scale(2.85)}
#old{position:absolute;inset:0;pointer-events:none}
nav{display:flex;gap:6px;align-items:center}
footer{margin-top:12px}
@media(max-width:550px){nav{width:100%}nav button{flex:auto}}
#old{clip-path:inset(0 calc(100% - var(--split)) 0 0)}
input{width:100%;height:100%;margin:0;position:absolute;inset:0;opacity:0;cursor:ew-resize;touch-action:none}
input::-webkit-slider-thumb{-webkit-appearance:none;width:1px}
input::-moz-range-thumb{width:1px;border:none}
figure:focus-within{outline:2px solid var(--paper);outline-offset:3px}
i{position:absolute;top:0;bottom:0;left:var(--split);width:2px;transform:translateX(-1px);background:#fff6e0dd;box-shadow:0 0 5px #28201380;pointer-events:none}
i::before{content:"‹  ›";position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);background:#1c211deb;border:1px solid var(--paper);width:40px;border-radius:50%;text-align:center;font:23px/40px Georgia,serif;white-space:pre}
button{border-radius:24px;border:1px solid #544f44;padding:8px 16px;background:transparent;font:inherit;color:inherit;cursor:pointer}
button:hover{background:#353831}button[aria-pressed=true]{background:var(--paper);color:#151712}
footer{color:#c5c3b9;font-size:13px}a{color:inherit;text-underline-offset:3px}
@media(max-width:750px){header,footer{padding:0 8px}h1{font-size:24px}button{font-size:13px;padding:7px 13px}small{font-size:10px}main{width:100vw}footer{font-size:12px}}
</style>
<main>
<header><aside><h1>Capitol Park</h1><small>From the David Stott</small></aside>
<aside><button data-position="100">Before</button><button data-position="50" aria-pressed="true">Split</button><button data-position="0">Revised</button></aside></header>
<figure>
<img alt="Refined daylight with the Farwell’s vertical sign, shaded shop windows and individual garden capstones" src="${pic(after)}">
<div id="old"><img alt="Previous daylight from the same window with softer brushwork on the Farwell and plaza" src="${pic(before)}"></div>
<i aria-hidden="true"></i>
<input type="range" min="0" max="100" step=".1" value="50" aria-label="Portion showing previous daylight">
</figure>
<footer>
<nav aria-label="Compare details"><button data-view="full" aria-pressed="true">Full view</button><button data-view="farwell">Farwell</button><button data-view="park">Plaza</button></nav>
<span>Drag to compare. The previous view is on the left.</span>
<span>Park lights &nbsp;·&nbsp; 00:10 &nbsp;·&nbsp; <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a></span></footer>
</main>
<script>
const slider=document.querySelector('input'),line=document.querySelector('i'),buttons=document.querySelectorAll('[data-position]')
const views=document.querySelectorAll('[data-view]')
for(const b of views)b.onclick=()=>{
  document.querySelector('figure').dataset.detail=b.dataset.view
  for(const v of views)v.setAttribute('aria-pressed',v===b)
}
function split(n){
  slider.value=n
  document.querySelector('figure').style.setProperty('--split',n+'%')
  line.hidden=n===0||n===100
  for(const b of buttons)b.setAttribute('aria-pressed',Number(b.dataset.position)===n)
}
slider.oninput=()=>split(slider.valueAsNumber)
for(const b of buttons)b.onclick=()=>split(Number(b.dataset.position))
split(50)
</script></html>`)
