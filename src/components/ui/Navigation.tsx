import { useAdventure, trackedPoint, record } from '../../stores/adventures'
import { routes } from '../../game/adventures/routes'
import { useVault } from '../../stores/vaults'
import { vaults } from '../../game/world/basin/vaults'
import { useObservation } from '../../stores/observations'
import { useSite } from '../../game/world/basin/settlement'
import { useTrial, trialGoal } from '../../stores/trials'
import { tracked, useQuests } from '../../stores/quests'
import { useEffect, useRef, useState } from 'react'
import { useGame } from '../../stores/game'
import { locations, useDiscovery } from '../../game/world/discovery'
import { footprint, outside } from '../../game/world/plan/frontiers'
import type { Point } from '../../game/world/plan/coordinates'
import { createChart, overview, regionLabel } from '../../game/world/navigation/chart'
import { bearing, unproject, zoom, type View } from '../../game/world/navigation/grid'
import { pose } from '../../game/world/navigation/pose'
import './navigation.css'

function paint(
  canvas: HTMLCanvasElement,
  chart: ReturnType<typeof createChart>,
  view: View,
  pin: Point | null,
  goal: Point | null,
  mini = false,
) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight
  const dpr = Math.min(devicePixelRatio, 2)
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
  }
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  chart.draw(ctx, view, w, h, pin, mini, goal)
}
type Props = {
  chart: ReturnType<typeof createChart>
  pin: Point | null
  goal: Point | null
  setPin: (p: Point | null) => void
}
function WorldMap({ chart, pin, goal, setPin, revision }: Props & { revision: number }) {
  const ref = useRef<HTMLCanvasElement>(null!)
  const bar = useRef<HTMLSpanElement>(null!)
  const seen = useDiscovery((s) => s.seen)
  const [notice, setNotice] = useState('')
  const stages = useVault((s) => s.stages)
  const [view, setView] = useState<View>()
  const drag = useRef<{ x: number; y: number; view: View; pan: boolean } | null>(null)
  const full = () => overview(ref.current.clientWidth, ref.current.clientHeight)
  const close = () => useGame.getState().set({ mapOpen: false, paused: false })
  const update = (v: View) =>
    setView({
      ...v,
      x: Math.min(footprint[2], Math.max(footprint[0], v.x)),
      z: Math.min(footprint[3], Math.max(footprint[1], v.z)),
    })
  const magnify = (factor: number, anchor: Point = [0, 0]) => {
    const v = view ?? full()
    update(zoom(v, anchor, Math.max(full().scale, Math.min(12, v.scale * factor))))
  }
  useEffect(() => {
    const canvas = ref.current
    const draw = () => {
      const v = view ?? full()
      paint(canvas, chart, v, pin, goal)
      const unit = [1000, 500, 250, 100, 50, 25, 10, 5].find((n) => n * v.scale < 135) ?? 5
      bar.current.style.width = unit * v.scale + 'px'
      bar.current.textContent = unit + ' m'
    }
    draw()
    const resize = new ResizeObserver(draw)
    resize.observe(canvas)
    return () => resize.disconnect()
  }, [view, pin, goal, chart, revision])
  const distance = pin ? Math.round(bearing(pose.x, pose.z, pose.yaw, pin).distance) : 0
  return (
    <div role="dialog" aria-label="World map" aria-modal="true" className="world-map">
      <div className="map-top">
        <div>
          <small>Primal Ascension</small>
          <h2>Aetheria</h2>
        </div>
        <span>◆ &nbsp; {regionLabel()}</span>
        <button onClick={close}>
          Close <kbd>M</kbd>
        </button>
      </div>
      <div className="map-sheet">
        <canvas
          ref={ref}
          aria-label="Map of explored terrain"
          onWheel={(e) => {
            const rect = e.currentTarget.getBoundingClientRect()
            magnify(Math.exp(-e.deltaY * 0.002), [
              e.clientX - rect.left - rect.width / 2,
              e.clientY - rect.top - rect.height / 2,
            ])
          }}
          onPointerDown={(e) => {
            if (e.button !== 0) return
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { x: e.clientX, y: e.clientY, view: view ?? full(), pan: false }
          }}
          onPointerMove={(e) => {
            const d = drag.current
            if (!d) return
            const dx = e.clientX - d.x,
              dy = e.clientY - d.y
            if (!d.pan && Math.hypot(dx, dy) < 4) return
            d.pan = true
            update({ ...d.view, x: d.view.x - dx / d.view.scale, z: d.view.z - dy / d.view.scale })
          }}
          onPointerCancel={() => (drag.current = null)}
          onPointerUp={(e) => {
            const d = drag.current
            drag.current = null
            if (!d || d.pan) return
            const r = e.currentTarget.getBoundingClientRect()
            const point = unproject(d.view, [
              e.clientX - r.left - r.width / 2,
              e.clientY - r.top - r.height / 2,
            ])
            if (outside(...point) > 0) {
              setNotice('Beyond the playable area')
              return
            }
            setNotice('')
            setPin(point)
          }}
        />
        <div className="rose">
          N
          <svg viewBox="0 0 80 80" fill="none" stroke="currentColor">
            <circle cx="40" cy="40" r="27" strokeDasharray="1 4" />
            <circle cx="40" cy="40" r="23" />
            <path d="M40 2L45 35 75 40 45 45 40 78 35 45 5 40 35 35Z" fill="#183839" />
            <path d="M40 2L45 35 40 40 35 35Z" fill="currentColor" />
            <path d="M40 40L40 78M5 40H75" />
          </svg>
        </div>
        <div className="map-tools">
          <button aria-label="Zoom in" onClick={() => magnify(1.6)}>
            +
          </button>
          <button aria-label="Zoom out" onClick={() => magnify(1 / 1.6)}>
            −
          </button>
        </div>
        <span className="scale-bar" ref={bar} />
      </div>
      <aside>
        <small>Exploration</small>
        <strong>
          {Object.keys(seen).length} <em>/ {locations.length} sites</em>
        </strong>
        <select
          aria-label="Find discovered site"
          value=""
          onChange={(e) => {
            const site = locations.find((site) => site.id === e.target.value && seen[site.id])
            if (site) update({ x: site.x, z: site.z, scale: 4 })
          }}
        >
          <option value="" disabled>
            Find discovered site
          </option>
          {locations
            .filter((site) => seen[site.id])
            .map((site) => (
              <option key={site.id} value={site.id}>
                {site.name}
              </option>
            ))}
        </select>
        <select
          aria-label="Pin optional challenge"
          value=""
          onChange={(e) => {
            const r = routes.find((r) => r.id === e.target.value)
            if (r) {
              const [x, z] = trackedPoint(r)
              setPin([x, z])
              useAdventure.setState({ tracked: r })
              update({ x, z, scale: 4 })
              return
            }
            const v = vaults.find((v) => v.id === e.target.value)
            if (v) {
              setPin([v.x, v.z + v.entry])
              update({ x: v.x, z: v.z, scale: 4 })
            }
          }}
        >
          <option value="" disabled>
            Pin optional challenge
          </option>
          {routes.map((r) => (
            <option key={r.id} value={r.id}>
              {record(r).step === 'complete' ? '✓ ' : ''}
              {r.name} · {r.xp} XP
            </option>
          ))}
          {vaults.map((v) => (
            <option key={v.id} value={v.id}>
              {stages[v.id] === 'complete' ? '✓ ' : ''}
              {v.name} · {v.form} · {v.xp} XP
            </option>
          ))}
        </select>
        <div className="map-key">
          <span>▲</span>You <span>◆</span>Discovered site <span>┄</span>Region border
          <i />
          Unexplored <i className="locked" />
          Unavailable
        </div>
        <button
          onClick={() => update({ x: pose.x, z: pose.z, scale: Math.max(3, view?.scale ?? 0) })}
        >
          ◎ &nbsp; Center on me
        </button>
        <button onClick={() => setView(undefined)}>Show whole map</button>
        {goal && (
          <button
            className="focus-goal"
            onClick={() => update({ x: goal[0], z: goal[1], scale: 3 })}
          >
            ✦ Quest objective · {Math.round(bearing(pose.x, pose.z, 0, goal).distance)} m
          </button>
        )}
        <div className="map-pin">
          <small>◇ &nbsp; Waypoint</small>
          {pin ? (
            <>
              <strong>{distance.toLocaleString()} m</strong>
              <p>Straight-line distance</p>
              <button
                onClick={() => {
                  setPin(null)
                  setNotice('')
                }}
              >
                Remove waypoint
              </button>
            </>
          ) : (
            <p>Click within the border to set a waypoint.</p>
          )}
          {notice && <p role="status">{notice}</p>}
        </div>
      </aside>
      <div className="map-bottom">
        Drag to pan &nbsp; · &nbsp; Scroll to zoom &nbsp; · &nbsp; Click to{' '}
        {pin ? 'replace' : 'place'} waypoint
      </div>
    </div>
  )
}
export function Navigation() {
  const { mapOpen, mini, set } = useGame()
  const [pin, setPin] = useState<Point | null>(null)
  const [chart, setChart] = useState<ReturnType<typeof createChart>>()
  const canvas = useRef<HTMLCanvasElement>(null)
  useSite((s) => s.prompt)
  const objective = tracked(useQuests((s) => s.log))?.objective
  const animal = useObservation((s) => (objective?.kind === 'observe' ? s.candidate?.a : undefined))
  const { active, text, stages } = useVault()
  const adventure = useAdventure()
  const trial = useTrial(trialGoal)
  useEffect(() => {
    if (adventure.tracked && adventure.tracked === adventure.active) {
      const done = record(adventure.tracked).step === 'complete'
      setPin(done ? null : trackedPoint(adventure.tracked))
      if (done) useAdventure.setState({ tracked: undefined })
    }
  }, [adventure.tracked, adventure.step, adventure.active])
  const goal: Point | null = trial ?? (animal ? [animal.x, animal.z] : (objective?.point ?? null))
  const questNeedle = useRef<HTMLDivElement>(null)
  const needle = useRef<HTMLDivElement>(null)
  const seen = useDiscovery((s) => s.seen)
  const [revision, bump] = useState(0)
  useEffect(() => {
    const resource = createChart(() => bump((v) => v + 1))
    setChart(resource)
    return () => resource.dispose()
  }, [])
  useEffect(() => {
    if (!chart) return
    if (mapOpen) {
      chart.reveal()
      chart.flush()
      return
    }
    let last = ''
    const tick = () => {
      if (!pose.ready || useGame.getState().paused) return
      chart.reveal()
      function guide(target: Point | null, indicator: HTMLDivElement | null, symbol: string) {
        if (!target || !indicator) return
        const { angle, distance } = bearing(pose.x, pose.z, pose.yaw, target)
        const offset = Math.max(-95, Math.min(95, (angle * 360) / Math.PI))
        indicator.style.marginLeft = offset + 'px'
        indicator.textContent =
          symbol + (angle < -0.83 ? '‹ ' : angle > 0.83 ? '› ' : '◆ ') + Math.round(distance) + ' m'
      }
      guide(pin, needle.current, '')
      const target: Point | null = animal && !trial ? [animal.x, animal.z] : goal
      guide(target, questNeedle.current, '✦ ')
      if (!canvas.current) return
      const next = [
        target?.join(),
        pose.x.toFixed(1),
        pose.z.toFixed(1),
        pose.heading.toFixed(2),
        pose.flying,
        canvas.current?.clientWidth,
      ].join()
      if (canvas.current && last !== next) {
        last = next
        paint(
          canvas.current,
          chart,
          { x: pose.x, z: pose.z, scale: canvas.current.clientWidth / (pose.flying ? 330 : 145) },
          pin,
          target,
          true,
        )
      }
    }
    tick()
    const id = window.setInterval(tick, 80)
    return () => clearInterval(id)
  }, [chart, pin, goal, mapOpen, mini, revision, seen, animal, trial])
  return (
    <div id="navigation">
      {adventure.active && !mapOpen && (!active || adventure.step !== 'complete') && (
        <div className="vault-hint adventure-hint">
          <b>
            {adventure.active.name} ·{' '}
            {adventure.step === 'complete'
              ? '✓'
              : adventure.active.steps.indexOf(adventure.step) +
                1 +
                '/' +
                (adventure.active.steps.length - 1)}
          </b>
          <div>{adventure.text}</div>
        </div>
      )}
      {active && !mapOpen && (!adventure.active || adventure.step === 'complete') && (
        <div className="vault-hint">
          <b>
            {active.name} · Optional {stages[active.id] === 'complete' ? '✓' : ''}
          </b>
          <div>{text}</div>
        </div>
      )}
      {goal && <div className="way-bearing goal-bearing" ref={questNeedle} />}
      {pin && <div className="way-bearing" ref={needle} />}
      <button
        className={'mini-map ' + mini}
        aria-label="Open world map"
        onClick={() => set({ paused: true, mapOpen: true })}
      >
        {mini !== 'off' && (
          <>
            <canvas ref={canvas} />
            <span>N</span>
          </>
        )}
        <kbd>M</kbd>
      </button>
      {mapOpen && chart && (
        <WorldMap
          revision={revision}
          chart={chart}
          pin={pin}
          goal={goal}
          setPin={(point) => {
            useAdventure.setState({ tracked: undefined })
            setPin(point)
          }}
        />
      )}
    </div>
  )
}
