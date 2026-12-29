// Gregorian dates are labels in Detroit. Motion and all engine events use real
// instants, so neither the spring gap nor a repeated hour resets the street.
import {createWorld, recurring, seasonalTransition, DAY, HOUR, MINUTE} from 'ordinary-hours'
import {cast,regularCount} from './walkers.js'

const calendar=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Detroit',year:'numeric',month:'2-digit',day:'2-digit',hourCycle:'h23',hour:'2-digit',minute:'2-digit'})
export const timeLabel=new Intl.DateTimeFormat('en-US',{timeZone:'America/Detroit',hour:'numeric',minute:'2-digit'})
export const dateLabel=new Intl.DateTimeFormat('en-US',{timeZone:'America/Detroit',weekday:'short',month:'short',day:'numeric'})
export const previewLength=90_000
const interval=4*MINUTE
export const origin=Date.UTC(2026,0,1)
const parts=t=>Object.fromEntries(calendar.formatToParts(t).map(({type,value})=>[type,+value]))
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const dateKey=d=>new Date(d).toISOString().slice(0,10)
function civil(t){
  const p=parts(t)
  return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute)
}
// Only called for midnight and noon, which are unambiguous in Detroit.
function instant(local){
  const estimate=local+5*HOUR
  return estimate+(local-civil(estimate))
}
export function dayOf(t){
  return dateKey(civil(t))
}
// Preserve the local clock on a date jump, including weekends when the
// UTC offset changes. A missing spring time advances through the gap.
export function sameHour(t,day){
  const clock=civil(t)-Date.parse(dayOf(t)+'T00:00:00Z')
  const wall=day.d+clock
  const first=instant(wall)
  return first+Math.max(0,wall-civil(first))
}
export function detroitDay(key){
  const d=Date.parse(key+'T00:00:00Z')
  if(!Number.isFinite(d)||dateKey(d)!==key)throw RangeError('Invalid Detroit date')
  const start=instant(d),end=instant(d+DAY),noon=instant(d+12*HOUR)
  const year=new Date(d).getUTCFullYear()
  const jan=Date.UTC(year,0,1),span=Date.UTC(year+1,0,1)-jan
  // Low-order solar approximation for Capitol Park, including the equation
  // of time and the apparent solar radius/refraction at the horizon.
  const angle=(d-jan)/span*2*Math.PI
  const {cos,sin,acos,PI}=Math,rad=PI/180,lat=42.332*rad
  const dec=.006918-.399912*cos(angle)+.070257*sin(angle)-.006758*cos(2*angle)
            +.000907*sin(2*angle)-.002697*cos(3*angle)+.00148*sin(3*angle)
  const eq=229.18*(.000075+.001868*cos(angle)-.032077*sin(angle)-.014615*cos(2*angle)-.040849*sin(2*angle))
  const solarNoon=d+(720+4*83.049-eq)*MINUTE
  const half=acos((sin(-.833*rad)-sin(lat)*sin(dec))/(cos(lat)*cos(dec)))*12*HOUR/PI
  const sunrise=Math.round(solarNoon-half),sunset=Math.round(solarNoon+half)
  const weekend=[0,6].includes(new Date(d).getUTCDay())
  return {key,d,year,start,end,noon,weekend,sunrise,sunset}
}

function schedule(seed,day){
  const {key,start,end,noon,sunrise,sunset,weekend}=day
  const civilHour=h=>noon+Math.round((h-12)*HOUR)
  const cold=ramp(seasons(noon,day.year).winter,.52,.89)
  // One independent plan per local day bounds both random seeks and long
  // absences. The seed is namespaced by civil date, never by page load.
  const world=createWorld({
    epoch:start,dayLength:end-start,seed:seed+'/'+key,
    rules:{
      morning:{},lunch:{},dinner:{},matinee:{},evening:{},shower:{},cloud:{},flight:{},
      dispatch:{
        data({active,random,time}){
          const has=type=>active.some(e=>e.type===type)
          const dawn=time>sunrise-HOUR&&time<sunset+.7*HOUR
          const late=time>=civilHour(18)&&time<civilHour(23.4)
          let feet=dawn?.56:late?.42:.135
          let cars=dawn?.66:late?.54:.25
          if(has('morning')){feet=weekend?.66:.84;cars=weekend?.68:.97}
          if(has('lunch')){feet=.98;cars=.84}
          if(has('matinee'))feet=.9
          if(has('dinner')){feet=weekend?.98:.83;cars=.91}
          if(has('evening')){feet=.49;cars=.54}
          // The shops and offices are still busy after an early sunset.
          // Resolve the winter adjustment only at the start of a trip.
          const open=time>=civilHour(7)&&time<civilHour(22)
          if(open)feet+=cold*.43*(1-feet)
          if(has('shower'))feet*=.60+.27*cold
          // One decision per route slot, including linked pairs. The caller
          // looks up the interval of entry, never the interval of observation.
          // Thirty-second slots within a dispatch allow returning cars
          // to take a different trip on their next circuit.
          const rolls=(name,n)=>Array.from({length:n},(_,i)=>random(name+i))
          const walk=rolls('walk',regularCount),drive=rolls('drive',13)
          const extra=open?cold*feet:0
          if(extra)walk.push(...rolls('winterWalk',cast.length-regularCount))
          return {walk,drive,feet,cars,extra}
        }
      }
    },
    plan({random,after}){
      const at=(kind,t,duration,data)=>after(kind,Math.round(t-start),data,Math.round(duration))
      const vary=(name,minutes)=>(random(name)-.5)*minutes*MINUTE
      at('morning',civilHour(weekend?9:7.1)+vary('coffee',34),92*MINUTE,{title:weekend?'A slow coffee morning':'The morning commute'})
      at('lunch',civilHour(11.65)+vary('lunch',38),94*MINUTE,{title:'Lunch on the square'})
      if(weekend)at('matinee',civilHour(14.5)+vary('matinee',40),72*MINUTE,{title:'A stroll through the park'})
      at('dinner',civilHour(weekend?17.8:17.1)+vary('dinner',33),138*MINUTE,{title:'Dinner on Griswold'})
      at('evening',civilHour(20.55)+vary('evening',20),135*MINUTE,{title:'The late tables'})
      // A short fly-by is a visitable event. Other flocks take the same
      // route at different times in the quieter hours of daylight.
      for(const hour of [9,11,14,16]){
        if(hour!==11&&random('flock'+hour)<.34)continue
        const offset=hour===11?0:20
        at('flight',civilHour(hour+offset/60)+vary('pigeons'+hour,32),16_000,
          {count:5+Math.floor(random('count'+hour)*5),turn:random('bank'+hour),
           title:hour===11?'Pigeons over the Farwell':''})
      }
      for(const q of recurring({every:4*HOUR,until:end-start})){
        const length=Math.min((90+random('length'+q)*94)*MINUTE,end-start-q-32*MINUTE)
        if(length<65*MINUTE)continue
        const offset=q+(8+random('offset'+q)*22)*MINUTE
        at('cloud',start+offset,length,{strength:.12+.88*random('cover'+q)})
        if(random('wet'+q)<.19)at('shower',start+offset+.22*length,.55*length,{title:'Passing showers'})
      }
      // Place journeys in the queue after the routines that can affect them.
      for(const q of recurring({every:interval,until:end-start}))after('dispatch',q,undefined,interval)
    }
  })
  const events=world.events(start,end)
  const flows=events.filter(e=>e.type==='dispatch').map(e=>e.data)
  const program=events.filter(e=>e.type!=='dispatch')
  const moments=[
    {time:sunrise,title:'First light'}, {time:sunset-46*MINUTE,title:'Golden hour'},
    {time:sunset+9*MINUTE,title:'The lamps come on'}, {time:civilHour(23.75),title:'After hours'},
    ...program.filter(e=>e.data.title).map(e=>({time:e.type==='flight'?e.start+4600:Math.round((e.start+e.end)/2),title:e.data.title,type:e.type}))
  ].sort((a,b)=>a.time-b.time)
  return {...day,program,flows,moments}
}

const ramp=(t,start,end)=>ease((t-start)/(end-start))
function seasons(t,year){
  const date=(m,d)=>Date.UTC(year,m-1,d,5)
  const autumn=seasonalTransition(t,{start:date(9,9),end:date(12,1),fadeIn:39*DAY,fadeOut:32*DAY})
  const winter=1-seasonalTransition(t,{start:date(2,15),end:date(12,16),fadeIn:59*DAY,fadeOut:49*DAY})
  return {autumn,winter}
}

// Both the window and the sound mix use these slow gusts. The tour
// compresses the daylight but the wind stays on the cast's clock.
function windAt(seconds){
  const phase=(seconds%128)*Math.PI/64
  return {wind:Math.sin(5*phase)+.36*Math.sin(12*phase+.3),
    gust:.5+.31*Math.sin(7*phase+.5)+.19*Math.sin(13*phase)}
}

export function createPark(seed){
  // A fixed phase keeps gait and traffic continuous through midnight, DST,
  // reloads and arbitrary visits to dates in the past or future.
  const constants=createWorld({seed,epoch:0,initial:({random})=>({
    phase:random('traffic')*3600,rooms:random('rooms')*100,
    close:random('close')*36*MINUTE
  })}).at(0).state
  const cache=new Map()
  function plan(key){
    if(!cache.has(key)){
      const day=schedule(seed,detroitDay(key))
      cache.set(key,day)
      if(cache.size>5)cache.delete(cache.keys().next().value)
    }
    return cache.get(key)
  }
  let current
  function onDate(t){
    if(!current||t<current.start||t>=current.end)current=plan(dayOf(t))
    return current
  }
  function sample(t,weather='auto'){
    t=Math.floor(t)
    const day=onDate(t),{sunrise,sunset,noon,year,weekend}=day
    const {autumn,winter}=seasons(t,year)
    const daylight=seasonalTransition(t,{start:sunrise-46*MINUTE,end:sunset+54*MINUTE,fadeIn:126*MINUTE,fadeOut:128*MINUTE})
    const blue=1-daylight
    const dawn=ramp(t,sunrise-44*MINUTE,sunrise+3*MINUTE)*(1-ramp(t,sunrise+3*MINUTE,sunrise+105*MINUTE))
    const gold=ramp(t,sunset-112*MINUTE,sunset-19*MINUTE)*(1-ramp(t,sunset-19*MINUTE,sunset+47*MINUTE))
    const late=noon+(weekend?10.78:10.26)*HOUR+constants.close
    const closing=1-ramp(t,sunrise-75*MINUTE,sunrise+32*MINUTE)+ramp(t,late,late+33*MINUTE)
    let clouds=0,wet=0,squall=0,activity='',flight=null
    for(const e of day.program){
      if(t<e.start||t>=e.end)continue
      if(e.type==='cloud'||e.type==='shower'){
        const fade=e.type==='cloud'?28*MINUTE:9*MINUTE
        // Let longer midwinter showers gather strength without changing
        // the seeded schedule or dispatch stream.
        if(e.type==='shower')squall=ramp(e.end-e.start,73*MINUTE,90*MINUTE)*ramp(winter,.78,.98)
        const weight=seasonalTransition(t,{start:e.start,end:e.end,fadeIn:fade})
        if(e.type==='cloud')clouds=weight*e.data.strength
        else wet=weight
      }else if(e.type==='flight')flight={...e.data,age:(t-e.start)/1000}
      else activity=e.data.title
    }
    if(weather!=='auto'){wet=+(weather!=='clear');clouds=wet*.65}
    const snow=wet*(weather==='snow'||weather==='storm'?1:weather==='rain'?0:ramp(winter,.52,.89))
    const rain=wet-snow
    const storm=snow*(weather==='storm'?1:weather==='auto'?squall:0)
    const seconds=(t-origin)/1000+constants.phase
    const {wind,gust}=windAt(seconds)
    const title=dawn>.55?'First light':gold>.55?(t<sunset?'Golden hour':'Blue hour'):activity||
      (blue>.75?(closing>.5?'After hours':'Evening lights'):t<noon?'Morning in the park':'Afternoon in the park')
    return {t,day,flight,blue,dawn,gold,closing,rooms:constants.rooms,clouds,rain,snow,storm,wind,gust,autumn,winter,title:flight?'Pigeons over the Farwell':title,
      sky:wet>.2?(snow>rain?'Snow':'Rain'):clouds>.42?'Overcast':'Clear',
      seconds}
  }
  // Resolve trips by their entry time. Crossing midnight can require the
  // preceding day's dispatch table even though the new light is already up.
  function admits(type,id,entry){
    const t=origin+Math.round((entry-constants.phase)*1000)
    const d=current && t>=current.start && t<current.end ? current : plan(dayOf(t))
    const elapsed=t-d.start
    const flow=d.flows[Math.floor(elapsed/interval)]
    const slot=Math.floor(elapsed/30000)
    const seasonal=type==='walk'&&id>=regularCount
    if(seasonal&&!flow.extra)return false
    const roll=(flow[type][id]*(1+2*(slot%8)))%1
    if(seasonal)return roll<flow.extra
    return type==='walk'?id===16||roll<flow.feet:id===2||id===8||roll<flow.cars
  }
  function preview(day){
    const base=sample(day.noon).seconds
    const flight=day.program.find(e=>e.type==='flight'&&e.data.title)
    const span=day.end-day.start
    return {
      day,age:0,
      frame(age,weather){
        const f=sample(day.start+Math.floor((span-1)*age/previewLength),weather)
        f.seconds=base+age/1000
        Object.assign(f,windAt(f.seconds))
        // Show one real-time pass instead of flashing four flocks through
        // in a few frames. The regular entry checks still own each trip.
        const elapsed=(age-(flight.start-day.start)*previewLength/span)/1000
        f.flight=elapsed>=0&&elapsed<16?{...flight.data,age:elapsed}:null
        if(f.title==='Pigeons over the Farwell')f.title='Morning in the park'
        return f
      },
      admits(type,id,entry){
        const progress=clamp((entry-base+(type==='walk'?50:14))*1000/previewLength)
        const instant=day.start+(span-1)*progress
        return admits(type,id,(instant-origin)/1000+constants.phase)
      }
    }
  }
  return {plan,sample,admits,preview}
}
