import { cast, traffic, routes, vehicleState, walkerState, admitTrip } from './routes.js'
const clamp = (x) => Math.max(0, Math.min(1, x))
import { createAdaptive } from './detroit.js'

// Use the same trip decisions and road curves as the renderer. The
// three road meters also remain available to the film diagnostics.
export function street(f, admits, moving, turn) {
  const lanes = [0, 0, 0],
    centres = [0, 0, 0]
  const day = 1 - f.blue,
    open = 1 - f.closing
  let feet = 0,
    crowd = 0,
    steps = null
  const motors = []
  for (let i = 0; i < cast.length; i++) {
    const state = walkerState(i, f.seconds)
    if (!admitTrip(admits, 'walk', i, state)) continue
    const route = routes[cast[i][0]],
      p = route.point(state.distance)
    const distance = Math.hypot(52.4 - p.x, 58, 60.1 - p.z)
    const weight = (Math.min(1, Math.min(state.distance, route.length - state.distance) / 5) * 90) / distance
    feet += weight
    if (moving && weight > 0.86 && Math.abs(state.distance - 19) < 0.78)
      steps = {
        id: 'walk' + i + '/' + Math.round(state.entry),
        pan: (0.7 * (0.684 * (p.x - 52.4) - 0.729 * (p.z - 60.1))) / distance,
      }
    crowd += (weight * (0.684 * (p.x - 52.4) - 0.729 * (p.z - 60.1))) / distance
  }
  for (let i = 0; moving && i < traffic.length; i++) {
    const state = vehicleState(i, f.seconds)
    if (!admitTrip(admits, 'drive', i, state)) continue
    const [road, , suv] = traffic[i],
      path = routes[road],
      point = path.point(state.distance)
    // At the Stott the closest *visible* section is just inside the
    // lower frame. Project both ends of each pass onto the camera right
    // vector. Southbound and northbound travel in opposite directions.
    const azimuth = (d) => {
      const q = path.point(d),
        dx = q.x - 52.4,
        dz = q.z - 60.1
      return Math.max(-0.84, Math.min(0.84, (1.42 * (0.684 * dx - 0.729 * dz)) / Math.hypot(dx, 58, dz)))
    }
    const velocity = road === 'state' ? 6.42 : road === 'north' ? 5.44 : 5.13
    const peak = road === 'state' ? 19 : 23
    const eta = (peak - state.distance) / (state.sign * velocity)
    const span = state.sign * velocity * 2.5
    motors.push({
      id: i + '@' + Math.round(state.entry),
      heavy: !!suv,
      near: road !== 'north',
      eta,
      x: azimuth(peak - span),
      to: azimuth(peak + span),
      gain: road === 'state' ? 0.84 : 1,
    })
    const dx = point.x - 52.4,
      dz = point.z - 60.1
    const range = Math.hypot(dx, 58, dz)
    const lateral = (0.684 * dx - 0.729 * dz) / range
    const edge = clamp(Math.min(state.distance, path.length - state.distance) / 13)
    const power = (edge * (suv ? 1.12 : 1) * (72 / range) ** 1.7) ** 2
    const offset = clamp(0.5 + lateral) * 2
    for (let j = 0; j < 3; j++) {
      const weight = power * Math.max(0, 1 - Math.abs(offset - j))
      lanes[j] += weight
      centres[j] += weight * lateral
    }
  }
  const { storm = 0, wind = 0, gust = 0.5, rain, snow } = f
  return {
    feet,
    steps,
    motors,
    tilt: -0.085 * turn,
    city: (0.21 + 0.24 * day + 0.115 * open) * (1 - 0.32 * snow - 0.16 * storm),
    voices: clamp(feet / 13) * open * (1 - 0.87 * Math.max(rain, snow)) * 0.135,
    crowdPan: feet > 0.01 ? (0.69 * crowd) / feet : 0,
    air: (0.48 + 0.13 * f.clouds + 0.13 * gust) * (1 - 0.24 * storm),
    breezePan: -0.14 + 0.095 * wind - 0.055 * turn,
    rain: rain * (0.51 + 0.08 * gust),
    sill: rain * (0.46 + 0.16 * gust),
    breeze: snow * (0.14 + 0.14 * gust) + storm * (0.4 + 0.31 * gust),
    snow,
    storm,
    roads: lanes.map((power, i) => ({
      gain: 0.225 * Math.min(1.45, Math.sqrt(power)) * (1 + 0.21 * rain - 0.36 * snow - 0.19 * storm),
      spray: rain * 0.13 * Math.min(1.3, Math.sqrt(power)),
      pan: power > 0.00001 ? (0.78 * centres[i]) / power : 0,
    })),
  }
}
export async function decode(ctx, bank) {
  return Object.fromEntries(
    await Promise.all(
      Object.entries(bank).map(async ([id, data]) => {
        const bytes = Uint8Array.from(atob(data), (ch) => ch.charCodeAt(0))
        return [id, await ctx.decodeAudioData(bytes.buffer)]
      })
    )
  )
}

export function parkSoundState({ frame: f, admits, moving, turn, zoom }, follow) {
  const sample = street(f, admits, moving, turn),
    { motors, feet, crowdPan, steps } = sample
  const hour = (12 + (f.t - f.day.noon) / 3600000 + 24) % 24
  const events = []
  // Off-frame rail crosses the blocks behind the square, very softly.
  const slot = Math.floor(f.seconds / 329),
    age = f.seconds - slot * 329
  if (hour >= 7 && hour < 23 && age < 1.6)
    events.push({ id: 'rail' + slot, key: 'rail', x: -0.48, to: 0.31, volume: 0.2, rate: 0.98, gap: 60 })
  if (f.flight && f.flight.age < 2.3)
    events.push({
      id: 'birds' + f.day.key + Math.floor(hour),
      key: 'wing',
      x: -0.38,
      to: 0.18,
      volume: 0.41,
      gap: 10,
    })
  if (steps)
    events.push({
      id: steps.id,
      key: f.snow > 0.28 ? 'crunch' : 'heel',
      x: steps.pan,
      to: steps.pan + 0.06,
      volume: 0.17,
      group: 'walk',
      gap: 16,
    })
  const month = Number(f.day.key.slice(5, 7))
  return {
    sample,
    dateKey: f.day.key,
    summer: month >= 6 && month <= 8,
    seconds: f.seconds,
    hour,
    weekend: f.day.weekend,
    day: 1 - f.blue,
    sunrise: 12 + (f.day.sunrise - f.day.noon) / 36e5,
    night: hour < 5.8 || hour > 22.9,
    winter: f.winter,
    spring: month >= 3 && month <= 5 ? 1 - f.winter : 0,
    autumn: f.autumn,
    rain: f.rain,
    snow: f.snow,
    storm: f.storm,
    wind: f.wind,
    gust: f.gust,
    feet: feet * (1 - 0.6 * f.closing),
    tables: 0,
    crowdPan,
    cars: motors,
    events,
    moving,
    zoom: follow ? Math.min(1, (zoom - 1) / 0.17) : 0,
    turn: follow ? turn : 0,
  }
}

export function soundscape(ctx, bank, announce = () => {}) {
  const mix = createAdaptive(ctx, bank, announce)
  return {
    ...mix,
    sample(frame, admits, moving, turn, t = ctx.currentTime, zoom = 1) {
      const state = parkSoundState({ frame, admits, moving, turn, zoom }, true)
      mix.update(state, t)
      return state.sample
    },
  }
}
