import test from 'node:test'
import assert from 'node:assert/strict'
import {dayOf,detroitDay,sameHour,createPark,previewLength} from '../park.js'
import {DAY,HOUR,MINUTE} from 'ordinary-hours'
import {cast,regularCount} from '../walkers.js'

test('Detroit time, not the local device zone, including gaps and folds',()=>{
  const spring=detroitDay('2026-03-08'),fall=detroitDay('2026-11-01')
  assert.equal(spring.end-spring.start,23*HOUR)
  assert.equal(fall.end-fall.start,25*HOUR)
  assert.equal(spring.start,Date.parse('2026-03-08T05:00Z'))
  assert.equal(fall.end,Date.parse('2026-11-02T05:00Z'))
  assert.equal(dayOf(Date.parse('2026-07-04T03:58:20Z')),'2026-07-03')
  assert.equal(sameHour(Date.parse('2026-03-07T07:30Z'),spring),Date.parse('2026-03-08T07:30Z'))
  assert.equal(sameHour(Date.parse('2026-07-01T04:28Z'),fall),Date.parse('2026-11-01T04:28Z'))
  assert.throws(()=>detroitDay('2027-02-29'))
  assert.equal(dayOf(detroitDay('2028-02-29').noon),'2028-02-29')
  const park=createPark('spring')
  for(const t of [Date.parse('2026-11-01T06:00Z'),Date.parse('2026-03-08T07:00Z')]){
    const a=park.sample(t-1000),b=park.sample(t)
    assert.equal(b.seconds-a.seconds,1)
    assert.equal(a.blue,b.blue)
    assert.equal(a.closing,b.closing)
  }
})

test('arbitrary visits, restart and eviction give the same plan and same trip',()=>{
  const a=createPark('Farwell'),b=createPark('Farwell'),c=createPark('Griswold')
  const t=Date.parse('2026-08-06T16:12:14.112Z')
  const first=a.sample(t)
  const signature=(p,s)=>cast.map((_,i)=>p.admits('walk',i,s-2*i))
  const trip=signature(a,first.seconds)
  for(const k of [-15,2400,300,11,-270,642,-1,6400])a.sample(t+k*DAY)
  assert.deepEqual(a.sample(t),first)
  assert.deepEqual(a.sample(t),b.sample(t))
  assert.deepEqual(signature(a,first.seconds),trip)
  assert.notEqual(c.sample(t).seconds,first.seconds)
  assert.notDeepEqual(first.day.moments,c.sample(t).day.moments)
  for(const day of [first.day,detroitDay('2026-12-20')]){
    const f=a.sample(day.noon)
    const clear=a.sample(day.noon,'clear')
    assert.equal(clear.rain+clear.snow,0)
    assert.equal(a.sample(day.noon,'rain').rain,1)
    assert.equal(a.sample(day.noon,'snow').snow,1)
    assert.equal(f.seconds,clear.seconds)
  }
})

test('90-second tour preserves walking speed on short and long days',()=>{
  const park=createPark('tour')
  for(const key of ['2026-03-08','2026-08-06','2026-11-01']){
    const d=park.plan(key),tour=park.preview(d)
    let previous=tour.frame(0),encounters=0
    assert.equal(previous.t,d.start)
    for(let i=1;i<=900;i++){
      const f=tour.frame(i*100)
      assert.ok(f.t>previous.t)
      assert.ok(Math.abs(f.seconds-previous.seconds-.1)<1e-6)
      assert.ok(Math.abs(f.blue-previous.blue)<.023)
      if(f.flight)encounters++
      previous=f
    }
    assert.equal(previous.t,d.end-1)
    assert.equal(encounters,160)
    assert.equal(tour.frame(previewLength).blue,1)
  }
})

test('a year of schedules, twilight, changing weather and overnight continuity',()=>{
  const park=createPark('Stott 1249')
  let total=0,showers=0,visits=0
  const weekday=[0,0],overnight=[0,0]
  const count=(d,bucket,t)=>{
    const {seconds}=park.sample(t)
    for(let i=0;i<cast.length;i++)bucket[0]+=+park.admits('walk',i,seconds)
    for(let i=0;i<13;i++)bucket[1]+=+park.admits('drive',i,seconds)
  }
  for(let i=0;i<365;i++){
    const key=new Date(Date.UTC(2026,0,1)+i*DAY).toISOString().slice(0,10)
    const d=park.plan(key)
    assert.equal(d.flows.length*4*MINUTE,d.end-d.start)
    total+=d.flows.length
    assert.ok(d.start<d.sunrise&&d.sunrise<d.noon&&d.noon<d.sunset&&d.sunset<d.end)
    assert.equal(park.sample(d.noon).blue,0)
    const midnight=park.sample(d.start)
    assert.equal(midnight.blue,1)
    const previous=park.sample(d.start-1)
    for(const k of ['blue','gold','dawn','closing','clouds','rain','snow','storm','winter','autumn'])
      assert.ok(Math.abs(midnight[k]-previous[k])<1e-5,key+' '+k)
    for(const when of [d.sunrise,d.sunset]){
      const before=park.sample(when-500),after=park.sample(when+500)
      assert.ok(Math.abs(after.blue-before.blue)<.00025)
      assert.equal(when===d.sunrise,after.blue<before.blue)
    }
    for(const m of d.moments){
      const f=park.sample(m.time)
      assert.equal(f.day.key,key)
      if(m.type==='flight')assert.ok(f.flight&&f.flight.age===4.6)
      if(m.type==='shower'){assert.ok(f.snow+f.rain>.99);showers++}
      assert.ok(f.storm<=f.snow&&f.snow+f.rain<=1.000001)
      for(const k of ['blue','dawn','gold','rain','snow','storm','gust','clouds','closing','autumn','winter'])
        assert.ok(f[k]>=0&&f[k]<=1,key+' '+k)
      visits++
    }
    if(!d.weekend)count(d,weekday,d.noon+12*MINUTE)
    count(d,overnight,d.start+2*HOUR)
  }
  assert.equal(total,365*360)
  assert.ok(weekday[0]/261>overnight[0]/365*3)
  assert.ok(weekday[1]/261>overnight[1]/365*1.45)
  assert.ok(showers>120)
  console.log({days:365,dispatches:total,showers,visits})
})

test('Extra winter trips respect Detroit business hours, replay and weather overrides',()=>{
  const p=createPark('Farwell')
  const ids=cast.map((_,i)=>i).slice(regularCount)
  const sample=(t,weather)=>{
    const {seconds}=p.sample(t,weather)
    return ids.map(i=>p.admits('walk',i,seconds))
  }
  const jan=p.plan('2026-01-16'),jul=p.plan('2026-07-16')
  const expected=sample(jan.noon,'storm')
  assert.ok(expected.some(Boolean))
  for(const d of [jan,jul]){
    for(let t=d.start;t<d.end;t+=4*MINUTE){
      if(d===jul||t<d.noon-5*HOUR||t>=d.noon+10*HOUR)
        assert.ok(!sample(t,'storm').some(Boolean))
    }
  }
  for(let i=1;i<=7;i++)p.plan('2026-02-0'+i)
  assert.deepEqual(sample(jan.noon,'auto'),expected)
  assert.deepEqual(sample(jan.noon,'clear'),expected)
})

test('Storms grow from long winter showers and gusts keep real time on tour',()=>{
  const park=createPark('Farwell'),other=createPark('Farwell')
  let storms=0
  for(let i=0;i<60;i++){
    const day=park.plan(dayOf(Date.UTC(2026,0,1+i,17)))
    for(const e of day.program.filter(e=>e.type==='shower')){
      const time=(e.start+e.end)/2
      const f=park.sample(time)
      if(f.storm>.46)storms++
      assert.equal(f.storm,other.sample(time).storm)
      assert.equal(park.sample(e.start).storm,0)
      assert.ok(park.sample(e.end-1).storm<1e-6)
    }
    const tour=park.preview(day)
    for(let age=0;age<previewLength;age+=799){
      const f=tour.frame(age,'storm'),same=park.sample(day.noon+age,'storm')
      assert.equal(f.snow,1)
      assert.equal(f.rain,0)
      assert.equal(f.storm,1)
      assert.ok(Math.abs(f.wind-same.wind)<1e-6&&Math.abs(f.gust-same.gust)<1e-6)
      assert.equal(park.sample(f.t,'snow').storm,0)
      assert.equal(park.sample(f.t,'rain').snow,0)
    }
  }
  assert.ok(storms>0)
})
