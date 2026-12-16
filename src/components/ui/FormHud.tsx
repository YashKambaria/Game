import { testing, sandbox } from '../../game/core/mode.ts'
import { useLayoutEffect, useRef } from 'react'
import { assign, preferences, slotCount } from '../../game/transformations/wheel'
import { useCollection, customize } from '../../stores/collection'
import { foods, canEat } from '../../game/resources/forage'
import { rates, fullVitals } from '../../game/resources/model'
import { attacks } from '../../game/combat/model'
import { costs, wolfCapacity } from '../../game/resources/config'
import { Portrait } from './Portrait'
import './wheel.css'
import { useTrial, selectCourse } from '../../stores/trials'
import { courses } from '../../game/trials/course'
import { requiredXP } from '../../game/progression/rewards'
import { useGame } from '../../stores/game'
import { species, type Species } from '../../game/creatures/registry'
import { symbols } from '../../game/creatures/symbols'
import { forms, locked } from '../../game/transformations/engine'

function requirement(id: Species, level: number) {
  const def = species[id]
  if (!def) return ''
  const course = courses.find((c) => c.form === id)
  return (level < def.level ? 'Level ' + def.level + ' · ' : '') + (course?.title ?? 'Locked')
}

function Glyph({ id }: { id: Species }) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" fillRule="evenodd" aria-hidden>
      <path d={symbols[id]} />
    </svg>
  )
}
export function ShiftSettings() {
  const running = useTrial((s) => s.phase === 'running')
  const { reduced, sounds, unlockAll, set } = useGame()
  return (
    <>
      <label>
        Reduced effects
        <input type="checkbox" checked={reduced} onChange={() => set({ reduced: !reduced })} />
      </label>
      <label>
        Transformation sounds
        <input type="checkbox" checked={sounds} onChange={() => set({ sounds: !sounds })} />
      </label>
      {testing && (
        <div className="testing">
          <label>
            Unlock all forms (dev)
            <input
              type="checkbox"
              disabled={running || sandbox}
              checked={unlockAll}
              onChange={() => set({ unlockAll: !unlockAll })}
            />
          </label>
        </div>
      )}
    </>
  )
}

export function FormHud() {
  const state = useGame()
  const { form, collectionOpen, notice, set } = state
  const name = notice && Object.hasOwn(species, notice.id) ? species[notice.id].name : ''
  const message =
    notice &&
    {
      start: 'Calling the ' + name.toLowerCase() + ' spirit',
      success: name + ' form',
      locked: name + ' locked  ·  ' + requirement(notice.id, state.level),
      burrow: 'Leave the burrow before growing',
      space: 'Not enough room for this form',
      air: 'Land before changing form',
      active: 'Already in ' + name.toLowerCase() + ' form',
      cooldown: 'Wait for the cooldown',
      invalid: 'Form unavailable',
      environment: 'Move to dry ground',
      busy: 'Already changing form',
      failed: 'Transformation interrupted',
    }[notice.event]
  return (
    <>
      <div className="form-dock">
        {notice && (
          <div role="status" className={'shift-toast ' + notice.event} key={notice.sequence}>
            {message}
          </div>
        )}
        <button
          className="form-current glass"
          disabled={state.paused || state.choosing}
          onClick={() => set({ collectionOpen: true, paused: true })}
          aria-label="Creature collection (P)"
          aria-expanded={collectionOpen}
        >
          <kbd>Q</kbd>
          <Glyph id={form} />
          {species[form].name}
          <span id="shift-time" />
        </button>
      </div>
      <Wheel />
      {collectionOpen && <Collection />}
    </>
  )
}

const step = 360 / slotCount
function Wheel() {
  const state = useGame()
  const { choosing, form, reduced } = state
  const { slots, focus, hints } = useCollection()
  const selected = slots[focus]
  const id = focus < 0 ? form : selected
  const status = !id
    ? 'Assign in collection · P'
    : id === form
      ? 'Current form'
      : locked(state, id)
        ? requirement(id, 0)
        : 'Release Q to shift'
  return (
    <div
      role="dialog"
      aria-label="Choose a form"
      aria-hidden={!choosing}
      className="spirit-wheel"
      data-reduced={reduced}
    >
      <div className="dial">
        <svg className="rim" viewBox="-300 -300 600 600" aria-hidden>
          <circle r="289" />
          <circle r="282" />
          <circle r="143" />
          {Array.from({ length: slotCount * 12 }, (_, i) => (
            <path
              key={i}
              transform={'rotate(' + (i * step) / 12 + ')'}
              d={
                i % 12 === 0
                  ? 'M0 -299L6 -286 0 -277 -6 -286Z'
                  : i % 3
                    ? 'M0 -286V-282'
                    : 'M0 -289V-280'
              }
              fill="currentColor"
            />
          ))}
          {slots.map((entry, i) => (
            <path
              key={i}
              transform={'rotate(' + i * step + ')'}
              className={focus === i ? 'lit' : entry === form ? 'active' : entry ? 'filled' : ''}
              d="M-103 -255 A275 275 0 0 1 103 -255 L55 -138 A149 149 0 0 0 -55 -138Z"
            />
          ))}
        </svg>
        {slots.map((entry, i) => {
          const angle = (i * step * Math.PI) / 180
          const blocked = entry && locked(state, entry)
          return (
            <div
              key={i}
              className="wedge"
              data-focus={focus === i}
              data-locked={!!blocked}
              style={{
                left: 50 + 35 * Math.sin(angle) + '%',
                top: 50 - 35 * Math.cos(angle) + '%',
              }}
            >
              {entry ? (
                <>
                  <Glyph id={entry} />
                  <b>{species[entry].name}</b>
                  <small>{blocked ? 'Locked' : entry === form ? 'Current' : 'Unlocked'}</small>
                </>
              ) : (
                <span>◇</span>
              )}
            </div>
          )
        })}
        <div className="dial-core" aria-live="polite">
          <small>{species[form].name}</small>
          <strong>{id ? species[id].name : 'Empty slot'}</strong>
          <span>{status}</span>
        </div>
        {hints && (
          <div className="wheel-hint">
            Mouse or arrows　·　Release Q to confirm　·　Esc to cancel
          </div>
        )}
      </div>
    </div>
  )
}

const categories = [...new Set(forms.map((id) => species[id].category))]
function Collection() {
  const state = useGame()
  const running = useTrial((s) => s.phase === 'running')
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  const { portrait: id, slots, hints } = useCollection()
  const def = species[id],
    profile = def.adaptation
  const permanent = { ...state, unlockAll: sandbox }
  const blocked = locked(permanent, id)
  const course = courses.find((c) => c.form === id)
  const base = rates(fullVitals(), id, 0)
  const edible = (Object.keys(foods) as (keyof typeof foods)[])
    .filter((k) => canEat(k, id))
    .map((k) => foods[k].name)
  const close = () => state.set({ collectionOpen: false, paused: false })
  return (
    <dialog
      className="collection"
      ref={dialog}
      aria-label="Creature collection"
      data-reduced={state.reduced}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <div className="book-title">
        Creature collection{' '}
        <button aria-label="Close collection" onClick={close}>
          ×
        </button>
      </div>
      <section className="journey" aria-label="Progression">
        <div>
          <strong>Level {state.level}</strong>
          <span>{state.total.toLocaleString()} XP earned</span>
          <span>
            {state.xp} / {requiredXP(state.level)} XP
          </span>
        </div>
        <progress value={state.xp} max={requiredXP(state.level)} aria-label="Level progress" />
      </section>
      <div className="folio">
        <nav aria-label="Forms">
          {categories.map((category) =>
            forms
              .filter((f) => species[f].category === category)
              .map((f) => (
                <button
                  key={f}
                  aria-pressed={id === f}
                  data-status={locked(permanent, f) ? 'Locked' : 'Unlocked'}
                  onClick={() => customize({ portrait: f })}
                >
                  <Glyph id={f} />
                  <span>
                    {species[f].name}
                    <small>
                      {locked(permanent, f)
                        ? 'Locked · Lv. ' + species[f].level
                        : state.form === f
                          ? 'Current'
                          : 'Unlocked'}
                    </small>
                  </span>
                </button>
              )),
          )}
        </nav>
        <div className="plate" key={id}>
          <Portrait id={id} />
          <small>
            {def.category} ·{' '}
            {def.breathing.medium === 'air'
              ? def.breathing.seconds + ' s underwater'
              : 'Water breathing'}
          </small>
          <strong>{def.name}</strong>
          <p>{def.description}</p>
        </div>
        <div className="traits">
          <b>{blocked ? 'Locked · ' + requirement(id, 0) : 'Unlocked · Level ' + def.level}</b>
          {blocked && course && state.level >= def.level && !running && !state.unlockAll && (
            <button
              onClick={() => {
                selectCourse(course)
                state.set({ collectionOpen: false, journalOpen: true })
              }}
            >
              View shrine trial →
            </button>
          )}
          <dl>
            <dt>Movement</dt>
            <dd>
              {def.speed} m/s · {def.ground.sprint ? 'Sprint' : 'Flight'} {def.sprint} m/s
              {def.jump.enabled ? ' · Jump' : ''}
            </dd>
            {id === 'wolf' && (
              <>
                <dt>Stamina</dt>
                <dd>
                  {wolfCapacity} max · Recover {costs.wolfRecovery}/s · Swim {def.swimming.stamina}/s
                </dd>
                <dt>Attack costs</dt>
                <dd>Bite {attacks.wolf.cost} · Lunge {attacks.lunge.cost}</dd>
              </>
            )}
            <dt>Abilities</dt>
            <dd>{def.abilities.join(' · ').replaceAll('-', ' ')}</dd>
            <dt>{profile.diet}</dt>
            <dd>{edible.join(' · ')}</dd>
            <dt>Resistance</dt>
            <dd>
              Heat {Math.round(profile.heatResistance * 100)}%　Cold{' '}
              {Math.round(profile.coldResistance * 100)}%
            </dd>
            <dt>Base drain per minute at rest</dt>
            <dd>
              Hunger {(base.satiety * 60).toFixed(1)}　Hydration {(base.hydration * 60).toFixed(1)}
            </dd>
          </dl>
          <span>
            {id === 'eagle' ? 'Powered flight · ' + costs.flight : 'Sprint · ' + costs[id]}{' '}
            stamina/s
          </span>
        </div>
      </div>
      <div className="binding">
        <b>Wheel slots</b>{' '}
        <span>
          {blocked
            ? 'Unlock this form to assign it.'
            : 'Choose a slot to swap. Select the same slot to clear.'}
        </span>
        <button onClick={() => customize({ slots: preferences().slots })}>Reset slots</button>
      </div>
      <div className="bindings">
        {slots.map((f, i) => (
          <button
            key={i}
            disabled={!!blocked}
            aria-label={'Slot ' + (i + 1) + ' · ' + (f ? species[f].name : 'Empty')}
            aria-pressed={id === f}
            onClick={() => customize({ slots: assign(slots, i, id, state) })}
          >
            <small>{i + 1}</small>
            {f ? <Glyph id={f} /> : '＋'}
          </button>
        ))}
      </div>
      <div className="binding">
        <label>
          <input type="checkbox" checked={hints} onChange={() => customize({ hints: !hints })} />{' '}
          Wheel hints
        </label>
        <span>
          {running
            ? 'Trial form · Shifting disabled'
            : state.unlockAll
              ? 'Developer preview · Permanent unlocks unchanged'
              : 'Hold Q for wheel · 1–4 direct shifts'}
        </span>
        <span>
          Fur {state.supplies.hunt.fur} · Feathers {state.supplies.hunt.feathers}
        </span>
        <span>P / Esc　Close</span>
      </div>
    </dialog>
  )
}
