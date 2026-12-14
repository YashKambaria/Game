import { footprint, perimeter } from '../game/world/plan/frontiers'
import { BasinRelief, markers } from './BasinRelief'
import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react'
import { randomStream } from '../utils/math'
import { biomes, type Region, type Landmark } from '../game/world/plan/model'
import { world, valley, adjacent } from '../game/world/plan/registry'
import { extent, inside, targets, type Bounds, type Point } from '../game/world/plan/coordinates'
import './atlas.css'

const ValleyRelief = lazy(() => import('./ValleyRelief'))
const land = world.regions.filter((r) => r.biome !== 'ocean')
const ocean = world.regions.find((r) => r.biome === 'ocean')!
const sites = world.landmarks.filter((p) => p.subregion === valley.id)
const region = (id: string) => world.regions.find((r) => r.id === id)!
const parent = (r: Region) => world.continents.find((c) => c.id === r.continent)!
const center = ([w, n, e, s]: Bounds): Point => [(w + e) / 2, (n + s) / 2]
const overview = extent(
  world.continents.flatMap((c) => [
    c.label,
    ...world.regions
      .filter((r) => r.continent === c.id && r.biome !== 'ocean')
      .flatMap((r) => r.polygon),
  ]),
)
const path = (points: readonly Point[]) => 'M' + points.join(' L')
function box([x, y, e, s]: Bounds) {
  return { x, y, width: e - x, height: s - y }
}

// Small terrain symbols have no gameplay meaning. Stay inside the registered outlines.
function texture(r: Region) {
  const rand = randomStream(r.seed)
  const [x, y, e, s] = r.bounds
  let ink = ''
  for (let k = 0; k < 95; k++) {
    const u = x + rand() * (e - x),
      v = y + rand() * (s - y)
    if (!inside(r.polygon, [u, v])) continue
    const size = 36 + rand() * 60
    ink += 'M' + u + ' ' + v
    ink += ['forest', 'enchanted', 'jungle'].includes(r.biome)
      ? 'l' + size + ' ' + -size * 2 + 'l' + size + ' ' + size * 2 + 'Z'
      : 'q' + size + ' ' + -size + ' ' + 2 * size + ' 0'
  }
  return ink
}
const symbols = land.map((r) => (
  <path
    key={r.id}
    d={texture(r)}
    fill="none"
    stroke="#17291f"
    strokeWidth={25}
    opacity=".28"
    clipPath={'url(#clip-' + r.id + ')'}
  />
))
const mountains = world.features
  .filter((f) => f.kind === 'range')
  .map((f) => (
    <g key={f.name}>
      <title>{f.name}</title>
      {f.points.flatMap(([x, z], i) => {
        const [u, v] = f.points[i + 1] ?? [x, z]
        const n = Math.max(1, Math.ceil(Math.hypot(u - x, v - z) / 510))
        return Array.from({ length: n }, (_, j) => (
          <use
            key={i + '-' + j}
            href="#peak"
            transform={
              'translate(' +
              (x + ((u - x) * j) / n) +
              ' ' +
              (z + ((v - z) * j) / n) +
              ') scale(' +
              (0.72 + 0.31 * Math.cos(4 * i + j * 5)) +
              ')'
            }
          />
        ))
      })}
    </g>
  ))

const views = ['Overview', 'World bounds', 'Playable basin', valley.name] as const
type View = (typeof views)[number]
export function Atlas() {
  const [view, setView] = useState<View>('Overview')
  const [id, select] = useState(valley.region)
  const [site, setSite] = useState(sites[0])
  const [routes, setRoutes] = useState(true)
  const [names, setNames] = useState(false)
  const [size, resize] = useState([960, 740])
  const panel = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    document.title = 'World atlas · Primal Ascension'
    const observer = new ResizeObserver(([entry]) =>
      resize([entry.contentRect.width, entry.contentRect.height]),
    )
    observer.observe(panel.current!)
    return () => observer.disconnect()
  }, [])
  const current = region(id)
  const local = view === valley.name
  const wide = view === 'Playable basin'
  const bounds = wide
    ? footprint
    : local
      ? valley.bounds
      : view === 'Overview'
        ? overview
        : world.bounds
  const [cx, cz] = center(bounds)
  const [width, height] = size
  const unit = Math.max(
    (bounds[2] - bounds[0]) / Math.max(100, width - 110),
    (bounds[3] - bounds[1]) / Math.max(100, height - 124),
  )
  const grid = local || wide ? targets.chunk : 2000
  const scale = wide ? 250 : local ? 20 : 5000

  function switchView(next: View) {
    if (next === valley.name || next === 'Playable basin') {
      select(valley.region)
      setSite(next === valley.name ? sites[0] : markers[0])
    }
    setView(next)
  }
  return (
    <main className="atlas">
      <header>
        <div className="brand">
          <svg viewBox="0 0 48 48" width="43" height="43" aria-hidden="true">
            <path
              d="M24 2L46 24 24 46 2 24Z M9 29L20 12 25 21 29 15 39 29Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <path fill="currentColor" d="M17 29L24 20 31 29 24 38Z" />
          </svg>
          <div>
            <small>Primal Ascension</small>
            <h1>World atlas</h1>
          </div>
        </div>
        <nav>
          {views.map((v) => (
            <button key={v} aria-pressed={view === v} onClick={() => switchView(v)}>
              {v}
            </button>
          ))}
        </nav>
        <small>Developer view</small>
      </header>
      <div className="workspace">
        <div ref={panel} className="chart">
          <svg
            aria-label="World masterplan"
            width="100%"
            height="100%"
            viewBox={[
              cx - (width * unit) / 2,
              cz - (height * unit) / 2,
              width * unit,
              height * unit,
            ].join(' ')}
          >
            <defs>
              <pattern id="grid" width={grid} height={grid} patternUnits="userSpaceOnUse">
                <path
                  d={'M' + grid + ' 0H0V' + grid}
                  stroke="#aacac9"
                  strokeWidth={unit * (local ? 2 : 1)}
                  opacity={local ? 0.72 : 0.2}
                  fill="none"
                />
              </pattern>
              <pattern id="waves" width="1120" height="880" patternUnits="userSpaceOnUse">
                <path
                  d="M120 180q70 -58 140 0t140 0M680 620q70 -58 140 0t140 0"
                  stroke="#90ccca"
                  strokeWidth="23"
                  opacity=".16"
                  fill="none"
                />
              </pattern>
              <linearGradient id="wash" x2=".25" y2="1">
                <stop stopColor="#ffffcf" stopOpacity=".22" />
                <stop offset="1" stopColor="#132837" stopOpacity=".25" />
              </linearGradient>
              <path id="land" d={land.map((r) => path(r.polygon) + 'Z').join(' ')} />
              {land.map((r) => (
                <clipPath key={r.id} id={'clip-' + r.id}>
                  <polygon points={r.polygon.join(' ')} />
                </clipPath>
              ))}
              <g id="peak" strokeLinejoin="round">
                <path
                  d="M-500 335L0 -490 488 335Z"
                  fill="#3c535e"
                  stroke="#253e49"
                  strokeWidth="38"
                />
                <path d="M-500 335L0 -490 -66 60Z" fill="#bcc3b1" />
                <path d="M-203 -141L0 -490 215 -118 61 -190 -54 -70 -111 -178Z" fill="#f5f1db" />
              </g>
            </defs>
            {wide ? (
              <BasinRelief
                unit={unit}
                site={site}
                setSite={setSite}
                open={() => switchView(valley.name)}
              />
            ) : local ? (
              <SurveyLayer {...{ site, setSite, unit }} />
            ) : (
              <Geography {...{ current, select, switchView, routes, names, unit, width }} />
            )}
          </svg>
          <div className="north">
            N
            <svg width="38" height="42" viewBox="0 0 38 42">
              <path d="M19 1L34 39 19 29 4 39Z" stroke="currentColor" fill="none" />
              <path d="M19 1V29L4 39Z" fill="currentColor" />
            </svg>
          </div>
          <div className="scale">
            <span style={{ width: scale / unit }} />
            {wide ? '250 m' : local ? '20 m' : '5 km'}
          </div>
          {!wide && !local && (
            <div className="layers">
              <label>
                <input type="checkbox" checked={routes} onChange={() => setRoutes(!routes)} />
                Routes
              </label>
              <label>
                <input type="checkbox" checked={names} onChange={() => setNames(!names)} />
                Region names
              </label>
            </div>
          )}
        </div>
        <Inspector
          {...{ wide, local: local || wide, site, setSite, current, select, switchView }}
        />
      </div>
      <footer>
        <span>
          {world.continents.filter((c) => c.kind === 'land').length} land groups ·{' '}
          {world.regions.length} regions
        </span>
        <span>
          {targets.world / 1000} km square · {targets.chunk} m grid
        </span>
      </footer>
    </main>
  )
}

type Selection = { current: Region; select: (id: string) => void; switchView: (view: View) => void }
type Survey = { site: Landmark; setSite: (site: Landmark) => void }

function Geography({
  current,
  select,
  switchView,
  routes,
  names,
  unit,
  width,
}: Selection & { routes: boolean; names: boolean; unit: number; width: number }) {
  const marker = center(valley.bounds)
  const id = current.id
  return (
    <g>
      <rect
        {...box(world.bounds)}
        fill={biomes.ocean[1]}
        stroke="#91afaa"
        strokeWidth={unit}
        onClick={() => select(ocean.id)}
      />
      <g pointerEvents="none">
        <rect {...box(world.bounds)} fill="url(#grid)" />
        <rect {...box(world.bounds)} fill="url(#waves)" />
        {[610, 390, 170, 50].map((n, i) => (
          <use
            href="#land"
            key={n}
            stroke={['#1c4354', '#265768', '#397880', '#f2d79e'][i]}
            strokeWidth={n}
            strokeLinejoin="round"
          />
        ))}
      </g>
      {land.map((r) => (
        <polygon
          key={r.id}
          className="province"
          points={r.polygon.join(' ')}
          fill={biomes[r.biome][1]}
          onClick={() => select(r.id)}
        >
          <title>
            {r.name} · {biomes[r.biome][0]}
          </title>
        </polygon>
      ))}
      <g pointerEvents="none">
        <use
          href="#land"
          fill="url(#wash)"
          stroke="#493d39"
          strokeWidth={unit}
          strokeDasharray={unit * 4 + ' ' + unit * 3}
        />
        {land
          .filter((r) => r.status === 'partial')
          .map((r) => (
            <polygon
              key={r.id}
              points={r.polygon.join(' ')}
              fill="none"
              stroke="#fff1aa"
              strokeDasharray={unit * 4 + ' ' + unit * 2}
              strokeWidth={unit * 1.7}
            />
          ))}
        {symbols}
        {world.features
          .filter((f) => f.kind === 'river')
          .map((f) => (
            <g key={f.name}>
              <path d={path(f.points)} fill="none" stroke="#285d7c" strokeWidth="132" />
              <path d={path(f.points)} fill="none" stroke="#a4e7ee" strokeWidth="71" />
            </g>
          ))}
        {mountains}
        {id !== ocean.id && (
          <polygon
            points={current.polygon.join(' ')}
            fill="#fff9b7"
            fillOpacity=".13"
            stroke="#fff1ad"
            strokeWidth={unit * 2.3}
          />
        )}
        {routes &&
          world.connections.map((c) => (
            <line
              key={c.from + c.to}
              x1={region(c.from).anchor[0]}
              y1={region(c.from).anchor[1]}
              x2={region(c.to).anchor[0]}
              y2={region(c.to).anchor[1]}
              stroke="#fff0b0"
              strokeWidth={unit * 1.6}
              strokeDasharray={unit * 4 + ' ' + unit * 4}
            />
          ))}
      </g>
      {world.regions.map((r) => (
        <g
          key={r.id}
          className="pin"
          transform={'translate(' + r.anchor + ') scale(' + unit + ')'}
          onClick={() => select(r.id)}
        >
          <title>{r.name}</title>
          <circle r="10" fill="transparent" />
          <circle r={r === current ? 5 : 3.5} stroke="#ffe9af" strokeWidth="1.8" fill="#20313a" />
        </g>
      ))}
      <g pointerEvents="none" textAnchor="middle" className="letters" strokeWidth={unit * 4}>
        {world.continents.map((c) => (
          <text
            key={c.id}
            fontSize={unit * (width < 800 ? 15 : 19)}
            x={c.label[0]}
            y={c.label[1] - (c.kind === 'ocean' ? unit * 15 : 0)}
          >
            {c.name}
          </text>
        ))}
        {names &&
          land.map((r) => (
            <text
              key={r.id}
              fontSize={unit * 11}
              textAnchor={r.id === valley.region ? 'end' : 'middle'}
              x={r.anchor[0]}
              y={r.anchor[1] - unit * 9}
            >
              {r.name}
            </text>
          ))}
      </g>
      <polygon
        points={perimeter.join(' ')}
        pointerEvents="none"
        fill="#75ffba55"
        stroke="#87ffcf"
        strokeWidth={unit * 1.2}
      />
      <rect {...box(valley.bounds)} fill="#65ffcc" />
      <g
        className="pin"
        transform={'translate(' + marker + ') scale(' + unit + ')'}
        onClick={() => switchView(valley.name)}
      >
        <circle r="13" stroke="#82ffcd" fill="#103a35" strokeWidth="1.5" />
        <path d="M0 -8L6 0 0 8 -6 0Z" fill="#82ffcd" />
        <path d="M9 9L32 39H55" stroke="#93f7c6" fill="none" />
        <rect x="46" y="25" width="134" height="28" rx="5" fill="#0c292d" stroke="#7de5b7" />
        <text x="113" y="44" fontSize="14" textAnchor="middle" fill="#9df6c9">
          {valley.name}
        </text>
      </g>
    </g>
  )
}

function SurveyLayer({ site, setSite, unit }: Survey & { unit: number }) {
  return (
    <g>
      <rect {...box(valley.bounds)} fill="#245450" stroke="#78e4b9" strokeWidth={unit * 2} />
      <Suspense fallback={null}>
        <ValleyRelief />
      </Suspense>
      <rect {...box(valley.bounds)} fill="url(#grid)" />
      {sites
        .filter((p) => p.radius)
        .map((p) => (
          <circle
            key={p.id}
            cx={p.point[0]}
            cy={p.point[1]}
            r={p.radius}
            fill="#94cfab33"
            stroke="#99d7bf"
            strokeWidth={unit}
            strokeDasharray={unit * 5}
          />
        ))}
      {sites.map((p) => (
        <g
          key={p.id}
          className="pin"
          transform={'translate(' + p.point + ') scale(' + unit + ')'}
          onClick={() => setSite(p)}
        >
          <title>{p.name}</title>
          <circle
            r={p === site ? 6 : 4}
            fill={p === site ? '#ffcf75' : p.required ? '#0d2534' : '#91ffd1'}
            stroke={p.required ? '#ffcf75' : '#91ffd1'}
            strokeWidth="2"
          />
          {p.radius && (
            <text className="letters" textAnchor="middle" y="22" fontSize="13" strokeWidth="3">
              {p.name}
            </text>
          )}
        </g>
      ))}
    </g>
  )
}

function Inspector({
  wide,
  local,
  site,
  setSite,
  current,
  select,
  switchView,
}: Survey & Selection & { local: boolean; wide: boolean }) {
  const id = current.id
  const options = wide ? markers : sites
  return (
    <aside>
      <small>
        {parent(current).name} / {local ? current.name : 'Region'}
      </small>
      <h2>{wide ? 'Playable basin' : local ? valley.name : current.name}</h2>
      <div className={'status ' + (local ? valley.status : current.status)}>
        {local ? 'Playable' : current.status === 'partial' ? 'Partially implemented' : 'Planned'}
      </div>
      {local ? (
        <>
          <select
            aria-label="Landmark"
            value={site.id}
            onChange={(e) => setSite(options.find((p) => p.id === e.target.value)!)}
          >
            {options.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <p>{site.name}</p>
          <dl>
            <dt>Landmark ID</dt>
            <dd>{site.id}</dd>
            <dt>X / Z</dt>
            <dd>{site.point.join(' / ')} m</dd>
            <dt>Discovery</dt>
            <dd>{site.radius ? site.radius + ' m radius' : 'Site only'}</dd>
            <dt>Ability hint</dt>
            <dd>{site.required ?? 'None'}</dd>
          </dl>
          <h3>Terrain footprint</h3>
          <p>
            {wide
              ? footprint[2] - footprint[0] + ' × ' + (footprint[3] - footprint[1]) + ' m extent'
              : '136 m square'}{' '}
            • {targets.chunk} m grid
          </p>
          {wide ? (
            <p>
              EV opens Emerald Valley. Gold paths cross dotted regional borders. Amber markers
              indicate traversal opportunities.
            </p>
          ) : (
            <p>
              Dashed circles show discovery radii. Gold markers indicate ability hints. The cross
              marks the grid origin. Relief samples the current terrain. Water edges are
              approximate.
            </p>
          )}
          <button onClick={() => switchView('Overview')}>← World overview</button>
        </>
      ) : (
        <>
          <select aria-label="Region" value={id} onChange={(e) => select(e.target.value)}>
            {world.continents.map((c) => (
              <optgroup key={c.id} label={c.name}>
                {world.regions
                  .filter((r) => r.continent === c.id)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          <dl>
            <dt>Biome</dt>
            <dd>
              <i style={{ background: biomes[current.biome][1] }} />
              {biomes[current.biome][0]}
            </dd>
            <dt>Elevation</dt>
            <dd>{current.elevation.join(' to ')} m</dd>
            <dt>Climate</dt>
            <dd>
              {current.temperature} °C · {Math.round(current.moisture * 100)}% wetness
            </dd>
            <dt>Region ID</dt>
            <dd>{id}</dd>
            <dt>Seed</dt>
            <dd>{current.seed}</dd>
          </dl>
          <h3>Planned connections</h3>
          {world.connections
            .filter((c) => c.from === id || c.to === id)
            .map((c) => {
              const target = region(c.from === id ? c.to : c.from)
              return (
                <button key={target.id} onClick={() => select(target.id)}>
                  {target.name}
                  <span>{c.required ?? c.kind} ↗</span>
                </button>
              )
            })}
          <details>
            <summary>Shared borders</summary>
            <p>
              {world.regions
                .filter((r) => adjacent(current, r))
                .map((r) => r.name)
                .join(' · ') || 'None'}
            </p>
          </details>
          <h3>Map key</h3>
          <div className="key">
            <span>◆ Valley · Other regions planned</span>
            <span>┈ Partial region</span>
            <span>▲ Range</span>
            <span>∿ River</span>
            <span>┄ Route</span>
            <span>■ Playable area</span>
          </div>
          <details>
            <summary>Biome colours</summary>
            {Object.values(biomes).map(([name, color]) => (
              <p key={name}>
                <i style={{ background: color }} />
                {name}
              </p>
            ))}
          </details>
        </>
      )}
    </aside>
  )
}
