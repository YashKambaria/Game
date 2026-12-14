import { useTrial, selectCourse } from '../../stores/trials'
import { courses } from '../../game/trials/course'
import { requiredXP } from '../../game/progression/rewards'
import { useGame } from '../../stores/game'
import { species, type Species } from '../../game/creatures/registry'
import { symbols } from '../../game/creatures/symbols'
import { forms, locked, rules } from '../../game/transformations/engine'

function requirement(id: Species, level: number) {
  const def = species[id]
  if (!def) return ''
  return level < def.level ? 'Level ' + def.level + ' + trial' : 'Trial required'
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
      {import.meta.env.DEV && (
        <div className="testing">
          <label>
            Unlock all forms (dev)
            <input
              type="checkbox"
              disabled={running}
              checked={unlockAll}
              onChange={() => set({ unlockAll: !unlockAll })}
            />
          </label>
          <button disabled={running} onClick={() => set({ energy: rules.maximum })}>
            Reset energy
          </button>
        </div>
      )}
    </>
  )
}

export function FormHud() {
  const state = useGame()
  const running = useTrial((s) => s.phase === 'running')
  const { form, energy, choosing, notice, set } = state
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
      energy: 'Not enough Primal Energy',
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
          onClick={() => set({ choosing: !choosing })}
          aria-expanded={choosing}
        >
          <kbd>Q</kbd>
          <Glyph id={form} />
          {species[form].name}
          <span className="mana">
            {energy} / {rules.maximum}
          </span>
          <span id="shift-time" />
        </button>
      </div>
      {choosing && (
        <div className="form-backdrop" onClick={() => set({ choosing: false })}>
          <section
            role="dialog"
            aria-label="Choose a form"
            className="forms glass"
            onClick={(e) => e.stopPropagation()}
          >
            <header>
              Choose a form
              <button onClick={() => set({ choosing: false })} aria-label="Close forms">
                ×
              </button>
            </header>
            <section className="journey" aria-label="Progression">
              <div>
                <strong>Level {state.level}</strong>
                <span>{state.total.toLocaleString()} XP earned</span>
                <span>
                  {state.xp} / {requiredXP(state.level)} XP
                </span>
              </div>
              <progress
                value={state.xp}
                max={requiredXP(state.level)}
                aria-label="Level progress"
              />
            </section>
            <div className="form-list">
              {forms.map((id, i) => {
                const def = species[id],
                  cost = def.energy.activation
                const status =
                  form === id
                    ? 'Current'
                    : locked(state, id)
                      ? 'Locked'
                      : energy < cost
                        ? 'Low energy'
                        : 'Available'
                return (
                  <button
                    key={id}
                    data-status={status}
                    disabled={running}
                    onClick={() => {
                      const course = courses.find((c) => c.form === id)
                      if (course && status === 'Locked' && state.level >= def.level) {
                        selectCourse(course)
                        set({ choosing: false, journalOpen: true, paused: true })
                      } else state.requestForm?.(id)
                    }}
                  >
                    <kbd>{i + 1}</kbd>
                    <Glyph id={id} />
                    <strong>{def.name}</strong>
                    <span>
                      Lv. {def.level}　·　<span className="mana">{cost} energy</span>
                    </span>
                    <small>{status === 'Locked' ? requirement(id, state.level) : status}</small>
                  </button>
                )
              })}
            </div>
            <p className="trial-guide">
              {running
                ? 'Trial form · V to return to the shrine'
                : state.unlockAll
                  ? 'Developer preview · XP paused · Permanent unlocks unchanged'
                  : 'Select an eligible locked form to view its shrine trial.'}
            </p>
            <footer>
              <span>
                Primal Energy　
                <b className="mana">
                  {energy} / {rules.maximum}
                </b>
              </span>
              <span>Q to close</span>
            </footer>
          </section>
        </div>
      )}
    </>
  )
}
