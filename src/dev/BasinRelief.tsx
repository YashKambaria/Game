import { useMemo } from 'react'
import { climateAt, footprint, perimeter, approaches } from '../game/world/plan/frontiers'
import { basin, world, valley } from '../game/world/plan/registry'
import { elevation, waterLevel } from '../game/world/basin/field'
import { wood, paths } from '../game/world/basin/routes'
import type { Landmark } from '../game/world/plan/model'

const [west, north, east, south] = footprint
export const markers = world.landmarks.filter(
  (p) => p.subregion === basin.id || approaches.some((a) => a.id === p.subregion),
)
function relief() {
  const n = 640,
    step = (east - west) / n
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = n
  const ctx = canvas.getContext('2d')!,
    image = ctx.createImageData(n, n)
  const heights = new Float32Array(n * n)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = west + step * i,
        z = north + ((south - north) * j) / n,
        y = elevation(x, z)
      const k = j * n + i
      heights[k] = y
      const light =
        1 +
        Math.max(
          -0.42,
          Math.min(0.35, ((i ? y - heights[k - 1] : 0) + (j ? y - heights[k - n] : 0)) * 0.11),
        )
      const c = climateAt(x, z, y),
        forest = Math.max(c.forest, wood(x, z)) * (1 - c.coast) * (1 - c.marsh)
      const level = waterLevel(x, z)
      const color =
        y < level
          ? [41, 144, 171]
          : c.coast > 0.45 && y < 15
            ? [218, 192, 119]
            : c.marsh > 0.4
              ? [93, 152, 127]
              : y > 62
                ? [148, 145, 129]
                : [152 - 91 * forest, 171 - 68 * forest, 90 - 22 * forest]
      image.data.set([...color.map((c) => c * (y < level ? 1 : light)), 255], k * 4)
    }
  ctx.putImageData(image, 0, 0)
  return canvas.toDataURL()
}
export function BasinRelief({
  unit,
  site,
  setSite,
  open,
}: {
  unit: number
  site: Landmark
  setSite: (p: Landmark) => void
  open: () => void
}) {
  const href = useMemo(relief, [])
  const rect = { x: west, y: north, width: east - west, height: south - north }
  return (
    <g>
      <defs>
        <clipPath id="playable">
          <polygon points={perimeter.join(' ')} />
        </clipPath>
      </defs>
      <g clipPath="url(#playable)">
        <image {...rect} preserveAspectRatio="none" href={href} />
        <polygon
          points={world.regions.find((r) => r.id === basin.region)!.polygon.join(' ')}
          fill="none"
          stroke="#ffffff"
          strokeDasharray={unit * 4 + ' ' + unit * 3}
          strokeWidth={unit * 2}
        />
        <rect {...rect} fill="url(#grid)" stroke="#88ffdf" strokeWidth={2 * unit} />
        {paths.map((line, i) => (
          <polyline
            key={i}
            points={line.join(' ')}
            fill="none"
            stroke="#ffe0a1"
            strokeWidth={unit * 1.35}
          />
        ))}
      </g>
      <polygon points={perimeter.join(' ')} fill="none" stroke="#9effd7" strokeWidth={unit * 2} />
      {approaches.map((a) => (
        <text
          key={a.id}
          x={a.x}
          y={a.z - 70}
          textAnchor="middle"
          fontSize={unit * 13}
          fill="#fff1c1"
          className="letters"
          strokeWidth={unit * 3}
        >
          {world.regions.find((r) => r.id === a.region)?.name}
        </text>
      ))}
      <g className="pin" onClick={open}>
        <rect
          x={valley.bounds[0]}
          y={valley.bounds[1]}
          width={valley.bounds[2] * 2}
          height={valley.bounds[3] * 2}
          fill="#123b3a"
          stroke="#84ffce"
          strokeWidth={unit * 2}
        />
        <text fontSize={unit * 13} textAnchor="middle" fill="#b7ffdc" y={4 * unit}>
          EV
        </text>
      </g>
      {markers.map((p) => {
        const [x, z] = p.point
        const flip = x > 560 || p.id === 'fallwatch' || p.id === 'hollow'
        return (
          <g
            className="pin"
            key={p.id}
            transform={'translate(' + x + ',' + z + ') scale(' + unit + ')'}
            onClick={() => setSite(p)}
          >
            <title>{p.name}</title>
            <circle
              r={p === site ? 7 : 4.5}
              stroke={p === site ? '#ffecac' : '#162d36'}
              strokeWidth="2"
              fill={p.required ? '#ffba64' : '#96ffe4'}
            />
            <text
              className="letters"
              strokeWidth="3"
              fontSize="12"
              y="4"
              textAnchor={flip ? 'end' : 'start'}
              x={flip ? -11 : 11}
            >
              {p.name}
            </text>
          </g>
        )
      })}
    </g>
  )
}
