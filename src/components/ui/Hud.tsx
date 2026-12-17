import { useTrial } from '../../stores/trials'
import { Portrait } from './Portrait'
import { useIdentity, logout } from '../../account/identity'
import { testing, modeName, sandbox, switchMode } from '../../game/core/mode.ts'
import { profiles, simulation, type Simulation } from '../../game/resources/exposure'
import { wolfPoints } from '../../game/resources/model'
import { maximum, wolfCapacity } from '../../game/resources/config'
import { ObserveHint } from './FieldNotes'
import { QuestJournal } from './QuestJournal'
import { requiredXP } from '../../game/progression/rewards'
import { forms } from '../../game/transformations/engine'
import { species } from '../../game/creatures/registry'
import { Navigation } from './Navigation'
import { useState } from 'react'
import { climate, forecasts, type Weather } from '../../game/environment/climate'
import { useDiscovery, locations } from '../../game/world/discovery'
import { useGame } from '../../stores/game'
import { presets, type Quality } from '../../config/game'
import { FormHud, ShiftSettings } from './FormHud'
import './hud.css'

const symbols = {
  grain:
    'M5 23 3 21 17 7 19 9Z M13 15Q20 11 23 14Q19 19 13 17Z M8 20Q14 16 18 19Q14 24 8 22Z M7 16Q1 12 4 6Q10 9 7 16Z M12 11Q6 7 10 2Q15 4 12 11Z M16 8Q15 2 22 1Q23 7 16 8Z',
  water: 'M12 1C10 6 4 11 4 15A8 8 0 0 0 20 15C20 11 14 6 12 1ZM7 14Q8 18 12 20Q6 20 7 14Z',
  heart: 'M12 21C9 18 2 14 2 8A5.5 5.5 0 0 1 12 5A5.5 5.5 0 0 1 22 8C22 14 15 18 12 21Z',
  oxygen: 'M8 9a7 7 0 1 0 0 14A7 7 0 0 0 8 9M4 16a4 4 0 0 1 4-4v2a2 2 0 0 0-2 2Zm14-15a4 4 0 1 0 0 8a4 4 0 1 0 0-8M19 12a2 2 0 1 0 0 4a2 2 0 1 0 0-4',
  bolt: 'M14 1 3 14H10L8 23 21 9H14L17 1Z',
}
function Gauge({
  symbol,
  limit = 100,
  value,
  name,
}: {
  limit?: number
  symbol: keyof typeof symbols
  value: number
  name: string
}) {
  return (
    <div
      className={'gauge ' + symbol}
      role="meter"
      aria-label={name}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={limit}
    >
      <svg viewBox="0 0 24 24">
        <path fill="currentColor" fillRule="evenodd" d={symbols[symbol]} />
      </svg>
      <div className="track">
        <div style={{ width: (value / limit) * 100 + '%' }} />
      </div>
    </div>
  )
}
function Compass() {
  return (
    <div className="compass" aria-hidden="true">
      <span className="pointer" />
      <div id="bearings">
        {Array.from({ length: 113 }, (_, i) => {
          const tick = i - 56
          return (
            <i key={i} style={{ left: tick * 15 }}>
              {tick % 6 === 0 && ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][(tick / 6 + 16) % 8]}
            </i>
          )
        })}
      </div>
    </div>
  )
}

function Help() {
  const { guide, set, form } = useGame()
  if (!guide)
    return (
      <button className="help" onClick={() => set({ guide: true })} aria-label="Show controls">
        ?
      </button>
    )
  const actions = [
    ...{
      human: [
        ['Move', 'W', 'A', 'S', 'D'],
        ['Sprint', 'Shift'],
        ['Jump', 'Space'],
        ['Strike / evade', 'LMB / Z', 'X'],
      ],
      rabbit: [
        ['Hop', 'WASD'],
        ['Sprint', 'Shift'],
        ['High jump', 'Space'],
        ['Crouch', 'Ctrl / C'],
        ['Kick / escape', 'LMB / Z', 'X'],
      ],
      wolf: [
        ['Run', 'WASD'],
        ['Sprint', 'Shift'],
        ['Leap', 'Space'],
        ['Bite / lunge', 'LMB / Z', '+ Shift'],
        ['Scent', 'E'],
        ['Howl', 'R'],
        ['Night vision', 'N'],
      ],
      eagle: [
        ['Move / brake', 'W', 'S'],
        ['Turn & bank', 'A', 'D'],
        ['Take off / rise', 'Space'],
        ['Descend', 'Ctrl / C'],
        ['Dive', 'W + C'],
        ['Talons / dive strike', 'LMB / Z'],
        ['Focus / home in', 'RMB × 2'],
        ['Accelerate', 'Shift'],
        ['Glide', 'G'],
        ['Land / perch', 'L'],
        ['Stretch', 'X'],
      ],
    }[form],
    ['Hold for forms', 'Q', '1–4'],
    ['Collection', 'P'],
    ['Look / zoom', 'Mouse', 'Scroll'],
    ['Pause', 'Esc'],
  ]
  return (
    <section className="guide glass">
      <header>
        Controls
        <button aria-label="Dismiss controls" onClick={() => set({ guide: false })}>
          ×
        </button>
      </header>
      {actions.map(([action, ...keys]) => (
        <div key={action} className="action">
          {action}
          <span>
            {keys.map((k) => (
              <kbd key={k}>{k}</kbd>
            ))}
          </span>
        </div>
      ))}
      <p className="breath-tip">
        Swim with WASD, hold Shift for speed or stop to float. Hold C to dive and release to rise.
        Space rises faster or launches a floating Eagle. Surface within {species[form].breathing.seconds}s to avoid drowning.
      </p>
    </section>
  )
}
function EnvironmentSettings() {
  const [hour, setHour] = useState(climate.hour)
  return (
    <details className="climate">
      <summary>Environment controls</summary>
      <label>
        Time of day <span>{hour.toFixed(1)} h</span>
        <input
          type="range"
          aria-label="Time of day"
          min={0}
          max={23.9}
          step={0.1}
          value={hour}
          onChange={(e) => {
            climate.hour = +e.target.value
            setHour(climate.hour)
          }}
        />
      </label>
      <label>
        Freeze clock
        <input
          type="checkbox"
          defaultChecked={climate.frozen}
          onChange={(e) => (climate.frozen = e.target.checked)}
        />
      </label>
      <label>
        Weather
        <select
          defaultValue={climate.manual ?? 'auto'}
          onChange={(e) =>
            (climate.manual = e.target.value === 'auto' ? null : (e.target.value as Weather))
          }
        >
          <option value="auto">Automatic</option>
          {forecasts.map((w) => (
            <option key={w}>{w}</option>
          ))}
        </select>
      </label>
      <label>
        Climate profile
        <select
          defaultValue={simulation.profile}
          onChange={(e) => {
            simulation.profile = e.target.value as Simulation
          }}
        >
          <option value="local">Local biome</option>
          {Object.keys(profiles).map((name) => (
            <option key={name} value={name}>
              {name[0].toUpperCase() + name.slice(1)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Climate diagnostics
        <input
          type="checkbox"
          defaultChecked={simulation.diagnostics}
          onChange={(e) => {
            simulation.diagnostics = e.target.checked
          }}
        />
      </label>
    </details>
  )
}
function Discovery({ title }: { title: string }) {
  const { latest } = useDiscovery()
  return (
    <>
      <div className="region">
        {title}
        <small id="world-time" />
      </div>
      {latest && (
        <div role="status" className="discovered" key={latest.id}>
          <small>Location discovered</small>
          {latest.name}
          <i>◆</i>
        </div>
      )}
    </>
  )
}
function ExperienceGain() {
  const { gain, level, reduced } = useGame()
  if (!gain) return null
  const eligible = forms.filter((id) => {
    const def = species[id]
    return def.requires?.trial && gain.from < def.level && def.level <= level
  })
  return (
    <div className={'xp-gain' + (reduced ? ' reduced' : '')} role="status">
      {level > gain.from && <strong>✧　Level {level}　✧</strong>}
      <div>
        +{gain.amount} XP　<span>{gain.source}</span>
      </div>
      {eligible.map((id) => (
        <small key={id}>{species[id].name} · Trial level reached</small>
      ))}
    </div>
  )
}
type Identity = ReturnType<typeof useIdentity>

function SettingsAccount({ account }: { account: Identity }) {
  const [error, setError] = useState(false)
  const [pending, setPending] = useState(false)
  if (!account.session)
    return (
      <a className="profile-link" href="/account">
        ◇　WildMorph account　→
      </a>
    )
  const member = account.identity
  return (
    <section aria-label="Account" className="settings-account">
      {member ? (
        <>
          <div>
            <Portrait id={member.profile.avatar} />
            <span>
              <strong>{member.profile.username}</strong>
              <small>Signed in with {member.provider}</small>
            </span>
          </div>
          <a href="/account">Edit Profile</a>
          <a href="/account#avatar">Change Avatar</a>
        </>
      ) : account.failed ? (
        <button onClick={account.retry}>Retry profile</button>
      ) : (
        <small>Loading account…</small>
      )}
      <button
        disabled={pending}
        onClick={async () => {
          setPending(true)
          try {
            await logout()
          } catch {
            setError(true)
            setPending(false)
          }
        }}
      >
        Logout
      </button>
      {error && <small role="alert">Could not sign out. Check your connection and retry.</small>}
    </section>
  )
}

function Pause({ navigation, account }: { navigation: boolean; account: Identity }) {
  const seen = useDiscovery((s) => s.seen)
  const { sensitivity, set, quality, guide, fps, mini } = useGame()
  return (
    <div className="overlay">
      <section className="menu glass" role="dialog" aria-label="Pause menu">
        <h2>{modeName} Mode</h2>
        {navigation && <a className="profile-link" href="/multiplayer">◇　Multiplayer　→</a>}
        {navigation && <SettingsAccount account={account} />}
        {navigation && (
          <div className="mode-switch">
            <button onClick={switchMode}>
              {sandbox ? 'Return to Adventure Mode' : 'Enter Sandbox Mode'}
            </button>
            <small>Separate saves · Sandbox has all forms, no XP or trial rewards. Switching reloads the game.</small>
          </div>
        )}
        <details className="climate">
          <summary>
            Verdant Basin · {Object.keys(seen).length} / {locations.length}
          </summary>
          {locations.map((site) => (
            <p key={site.id}>{seen[site.id] ? '◆ ' + site.name : '◇ Undiscovered'}</p>
          ))}
        </details>
        <label>
          Mouse sensitivity <span>{sensitivity.toFixed(1)}×</span>
          <input
            type="range"
            aria-label="Mouse sensitivity"
            min=".2"
            max="2.4"
            step=".1"
            value={sensitivity}
            onChange={(e) => set({ sensitivity: +e.target.value })}
          />
        </label>
        <label>
          Graphics
          <select value={quality} onChange={(e) => set({ quality: e.target.value as Quality })}>
            {Object.keys(presets).map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
        <label>
          Controls guide
          <input type="checkbox" checked={guide} onChange={() => set({ guide: !guide })} />
        </label>
        {testing && (
          <label>
            Show FPS
            <input type="checkbox" checked={fps} onChange={() => set({ fps: !fps })} />
          </label>
        )}
        {navigation && (
          <label>
            Minimap
            <select
              aria-label="Minimap"
              value={mini}
              onChange={(e) => set({ mini: e.target.value as typeof mini })}
            >
              <option value="small">Small</option>
              <option value="large">Large</option>
              <option value="off">Off</option>
            </select>
          </label>
        )}
        <ShiftSettings />
        {testing && <EnvironmentSettings />}
        <button
          onClick={() => {
            set({ paused: false })
            document
              .querySelector('canvas')
              ?.requestPointerLock?.()
              ?.catch(() => {})
          }}
        >
          Resume
        </button>
      </section>
    </div>
  )
}
export function Hud({
  title = 'Verdant Basin',
  navigation = true,
}: {
  title?: string
  navigation?: boolean
}) {
  const {
    collectionOpen,
    journalOpen,
    mapOpen,
    paused,
    set,
    level,
    form,
    resources,
    xp,
    total,
    fps,
  } = useGame()
  const escaping = useTrial((s) => s.phase === 'running' && s.course?.form === 'rabbit')
  const account = useIdentity(navigation)
  const profile = account.identity?.profile
  return (
    <div className={escaping ? 'hud escaping' : 'hud'}>
      <small className="release-label">WildMorph v0.1.1 Alpha · {modeName}</small>
      <div className="vitals">
        {profile ? (
          <h1 className="hud-profile">
            <Portrait id={profile.avatar} />
            <span>{profile.username}</span>
          </h1>
        ) : (
          <h1>
            <svg viewBox="0 0 48 54" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M24 2 45 28 24 52 3 28Z M3 28H0M45 28H48 M10 28 24 9 38 28 M13 34 24 18 35 34 24 45Z" />
              <path
                fill="currentColor"
                stroke="none"
                d="M24 21 34 36 24 30 14 36Z M24 34 27 37 24 41 21 37Z M7 8 11 19 13 17Z M41 8 37 19 35 17Z"
              />
            </svg>
            Primal Ascension
          </h1>
        )}
        <Gauge name="Health" symbol="heart" value={Math.ceil((resources.hp * 100) / maximum.hp)} />
        <Gauge
          name="Stamina"
          symbol="bolt"
          limit={form === 'wolf' ? wolfCapacity : maximum.stamina}
          value={Math.ceil(form === 'wolf' ? wolfPoints(resources) : resources.stamina)}
        />
        <Gauge name="Oxygen" symbol="oxygen" value={Math.ceil(resources.oxygen)} />
        <div className="needs">
          <Gauge
            name="Hunger (satiety)"
            symbol="grain"
            value={Math.ceil((resources.satiety * 100) / maximum.satiety)}
          />
          <Gauge
            name="Hydration"
            symbol="water"
            value={Math.ceil((resources.hydration * 100) / maximum.hydration)}
          />
        </div>
        <span id="needs-status" role="status" />
      </div>
      <Compass />
      <div id="eagle-focus" hidden>
        <div className="aim-dot" />
        <div className="prey" hidden><span /></div>
        <strong />
      </div>
      <div id="hurt" aria-hidden />
      <section id="encounter" className="glass" hidden>
        <strong />
        <progress aria-label="Target health" />
        <span />
      </section>
      {navigation && <div id="thermal-warning" className="glass" />}
      {navigation && testing && <output className="glass" id="climate-stats" hidden />}
      <section id="skills" hidden>
        <strong />
        <span />
      </section>
      {navigation && <div className="glass" id="forage-hint" />}
      <div id="ability-tip" hidden role="status" />
      <Discovery title={title} />
      <button
        className="settings"
        onClick={() => set({ paused: true })}
        aria-label="Settings and pause"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        >
          <path d="M10 2h4l.7 2.8 2 .9 2.6-1.2 2.2 3.7-2.3 2.1v3.4l2.3 2.1-2.2 3.7-2.6-1.2-2 .9L14 22h-4l-.7-2.8-2-.9-2.6 1.2-2.2-3.7 2.3-2.1v-3.4L2.5 8.2l2.2-3.7 2.6 1.2 2-.9Z" />
          <circle cx="12" cy="12" r="3.4" />
        </svg>
      </button>
      {testing && fps && <output id="fps" />}
      <ExperienceGain key={total} />
      <div className="level">
        <div className="badge">
          <b>{level}</b>
        </div>
        <div className="progress">
          <strong>Level {level}</strong>
          <span>
            {xp} / {requiredXP(level)} XP
          </span>
          <div className="track">
            <div style={{ width: (100 * xp) / requiredXP(level) + '%' }} />
          </div>
        </div>
      </div>
      <Help />
      <FormHud />
      {navigation && <Navigation />}
      {navigation && (
        <>
          <QuestJournal />
          <ObserveHint />
        </>
      )}
      {paused && !collectionOpen && !mapOpen && !journalOpen && (
        <Pause navigation={navigation} account={account} />
      )}
    </div>
  )
}
