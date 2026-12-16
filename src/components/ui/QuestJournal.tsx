import { useObservation } from '../../stores/observations'
import { guidance, instruction } from '../../game/quests/guidance'
import { useSite } from '../../game/world/basin/settlement'
import { FieldNotes } from './FieldNotes'
import { species } from '../../game/creatures/registry'
import { courses, eligible } from '../../game/trials/course'
import { TrialPage, TrialTracker } from './TrialPage'
import { useTrial, selectCourse } from '../../stores/trials'
import { useEffect, useState } from 'react'
import { quests } from '../../game/quests/catalog'
import { status, current } from '../../game/quests/engine'
import { journal, useGame } from '../../stores/game'
import { context, dispatch, previewing, tracked, useQuests } from '../../stores/quests'
import './quests.css'

function Guide({ goal }: { goal: ReturnType<typeof guidance> }) {
  const [step, setStep] = useState(0)
  return (
    <div className="next-action">
      <strong>
        {goal.destination} {goal.items && ' · ' + goal.items}
      </strong>
      <div>{instruction(goal.objective)}</div>
      <button type="button" onClick={() => setStep((step + 1) % 3)}>
        {['Show hint', 'More help', 'Hide hints'][step]}
      </button>
      {step > 0 && <div>{goal.hint}</div>}
      {step > 1 && (
        <div>
          Press M and click Quest objective to center the gold star.{' '}
          {goal.objective.kind === 'observe'
            ? 'Face a visible animal within 15 m. Try the rabbits near camp.'
            : goal.objective.kind === 'interact'
              ? 'Use Human (1). Get close enough for the E prompt.'
              : 'Follow the gold compass distance to the marked area.'}
        </div>
      )}
    </div>
  )
}
function ValleyInk() {
  return (
    <svg className="valley-ink" viewBox="0 0 500 100" aria-hidden="true">
      <circle cx="340" cy="52" r="37" fill="#d29d45" />
      <path
        d="M0 92L65 61 83 70 175 19 206 48 231 39 288 79 363 48 390 65 448 26 500 62V100H0"
        fill="#aeaa83"
      />
      <path
        d="M126 56L175 19 206 48 179 37 175 46 164 40ZM412 53L448 26 479 48 447 37 433 46 436 40Z"
        fill="#fff5d8"
      />
      <path d="M0 61Q95 89 210 71T355 84L500 55V100H0" fill="#75876b" />
      <path d="M0 72Q110 64 207 90T500 69V102H0" fill="#365852" />
      <g fill="#274945">
        {Array.from({ length: 22 }, (_, i) => (
          <path
            key={i}
            transform={
              'translate(' +
              (i < 11 ? i * 12 : 500 - (i - 11) * 9) +
              ' 93) scale(' +
              (0.35 + ((i * 31) % 17) / 20) +
              ')'
            }
            d="M0 -60L-10 -35H-6L-15 -18H-9L-19 0H19L9 -18H15L6 -35H10Z"
          />
        ))}
        <path d="M265 96V48H278V96M316 96V48H329V96M258 48L296 31 336 48V54H258Z" />
        <path d="M296 51L303 61 296 71 289 61Z" fill="#e3b354" />
      </g>
    </svg>
  )
}

function Book() {
  const { log } = useQuests()
  const player = context()
  const trial = useTrial()
  const [notes, showNotes] = useState(false)
  const unlocked = useGame((s) => s.unlocked)
  const next =
    quests.find((q) => status(q, log, player) === 'Active') ??
    quests.find((q) => status(q, log, player) === 'Available')
  // Suggest a local trial before sending the player east. Only an explicit click tracks it.
  const [selected, setSelected] = useState(
    () =>
      trial.course ??
      (!log.tracked && (!next || next.id === 'mill')
        ? courses.find((course) => eligible(course, player.level, unlocked, previewing()))
        : undefined),
  )
  const [id, select] = useState(log.tracked ?? next?.id ?? quests[0].id)
  const q = quests.find((item) => item.id === id)!
  const state = status(q, log, player)
  const close = () => useGame.getState().set({ journalOpen: false, paused: false })
  const done = log.active[q.id] ?? []
  const pending = state === 'Completed' ? [] : current(q, done)
  const inscription = q.stages
    .flat()
    .reverse()
    .find((o) => o.kind === 'interact')
  const complete = state === 'Completed'
  const requirements = [
    'Level ' + q.level,
    ...(q.requires ?? []).map((key) => quests.find((entry) => entry.id === key)!.title),
    ...(q.trial ? [courses.find((c) => c.form === q.trial)?.title] : []),
    ...(q.form ? [q.form] : []),
  ]
  return (
    <div className="book-veil" onClick={close}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Quest journal"
        className="quest-book"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="quest-index">
          <header>
            <span>✥</span> Quest Journal
          </header>
          <button className="field-tab" aria-pressed={notes} onClick={() => showNotes(true)}>
            ✧　Wildlife
          </button>
          <nav>
            {courses.map((c) => (
              <button
                disabled={trial.phase === 'running' && trial.course !== c}
                key={c.form}
                aria-pressed={!notes && selected === c}
                onClick={() => {
                  showNotes(false)
                  setSelected(c)
                }}
              >
                <b>{unlocked.includes(c.form) ? '✓' : '✧'}</b>
                <span>
                  {c.title}
                  <small>
                    {c.form} ·{' '}
                    {unlocked.includes(c.form)
                      ? 'Unlocked'
                      : trial.course === c
                        ? trial.phase
                        : 'Level ' + species[c.form].level}
                  </small>
                </span>
              </button>
            ))}
            {quests.map((item, i) => {
              const s = status(item, log, player)
              return (
                <button
                  disabled={trial.phase === 'running'}
                  key={item.id}
                  aria-pressed={!notes && !selected && item.id === id}
                  onClick={() => {
                    showNotes(false)
                    select(item.id)
                    setSelected(undefined)
                  }}
                >
                  <b>
                    {s === 'Completed'
                      ? '✓'
                      : log.tracked === item.id
                        ? '✦'
                        : String(i + 1).padStart(2, '0')}
                  </b>
                  <span>
                    {item.title}
                    <small>
                      {item.kind}　·　{log.tracked === item.id ? 'Tracking' : s}
                    </small>
                  </span>
                </button>
              )
            })}
          </nav>
          <footer>
            {quests.filter((item) => status(item, log, player) === 'Completed').length} of{' '}
            {quests.length} complete
          </footer>
        </div>
        {notes ? (
          <FieldNotes close={close} />
        ) : selected ? (
          <TrialPage course={selected} close={close} />
        ) : (
          <article>
            <button className="close-book" onClick={close} aria-label="Close journal">
              ×
            </button>
            <small>
              {q.kind}　 /　 {state}
            </small>
            <h2>{q.title}</h2>
            {state === 'Active' ? (
              <Guide key={id + pending[0]?.id} goal={guidance(q, log)} />
            ) : (
              <ValleyInk />
            )}
            <p>{complete && inscription?.kind === 'interact' ? inscription.dialogue : q.intro}</p>
            <small>Objectives</small>
            <ol>
              {q.stages
                .flatMap((stage) => {
                  const first = stage[0]
                  if (!first.id.startsWith('apple-') && !first.id.startsWith('board-')) return stage
                  const count = complete
                    ? stage.length
                    : stage.filter((o) => done.includes(o.id)).length
                  const label = first.id.startsWith('apple-')
                    ? 'Pick apples east of the well'
                    : 'Collect planks at the workshop'
                  return [
                    {
                      ...(stage.find((o) => !done.includes(o.id)) ?? first),
                      text: label + ' · ' + count + '/' + stage.length,
                    },
                  ]
                })
                .map((o) => {
                  const live = pending.some((item) => item.id === o.id)
                  const checked = complete || done.includes(o.id)
                  return (
                    <li key={o.id} className={checked ? 'checked' : live ? 'pending' : ''}>
                      <b>{checked ? '✓' : live ? '◆' : '◇'}</b>
                      {checked ? o.text : instruction(o)}
                      {checked && o.kind === 'interact' && !complete && (
                        <small> {o.dialogue}</small>
                      )}
                      {o.kind === 'interact' && log.misses?.[o.id] && (
                        <small>
                          {' '}
                          {o.hints?.[Math.min(log.misses[o.id] - 1, o.hints.length - 1)]}
                        </small>
                      )}
                    </li>
                  )
                })}
            </ol>
            <div className="requirements">Requires {requirements.join(' · ')}</div>
            <footer>
              <strong>
                {complete ? 'Earned' : 'Reward'}{' '}
                {journal.receipts['quest:' + q.id]?.amount ?? q.xp} XP
              </strong>
              {previewing() ? (
                <span>Preview · Quests paused</span>
              ) : complete ? (
                <span>✓ Completed</span>
              ) : state === 'Locked' ? (
                <span>Locked</span>
              ) : (
                <button
                  onClick={() => {
                    selectCourse()
                    dispatch({ kind: state === 'Available' ? 'accept' : 'track', id })
                    close()
                  }}
                >
                  {state === 'Available'
                    ? 'Accept quest'
                    : log.tracked === q.id
                      ? 'Stop tracking'
                      : 'Track quest'}
                </button>
              )}
            </footer>
          </article>
        )}
      </section>
    </div>
  )
}
export function QuestJournal() {
  const { journalOpen, paused, choosing, set, reduced } = useGame()
  const { log, notice, prompt } = useQuests()
  const site = useSite()
  const form = useGame((s) => s.form)
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => useQuests.setState({ notice: undefined }), 7100)
    return () => clearTimeout(timer)
  }, [notice])
  const target = tracked(log)
  const animal = useObservation((s) =>
    target?.objective.kind === 'observe' ? s.candidate?.n.kind : undefined,
  )
  const trial = useTrial()
  useEffect(() => {
    if (trial.phase !== 'won') return
    const timer = setTimeout(() => selectCourse(), 5500)
    return () => clearTimeout(timer)
  }, [trial.phase])
  if (journalOpen) return <Book />
  if (trial.course) return <TrialTracker />
  return (
    <>
      <button
        className="quest-link"
        onClick={() => set({ journalOpen: true, paused: true })}
        disabled={paused || choosing}
      >
        <kbd>J</kbd>
        {target?.quest.title ?? 'Quest journal'}
        {target && (
          <>
            <span>
              {animal ? 'In view · ' + species[animal].name : target.destination}{' '}
              {target.items && ' · ' + target.items}
            </span>
            <span>
              {target.objective.kind === 'interact' && form !== 'human'
                ? '1 · Change to Human, then '
                : ''}
              {instruction(target.objective)}
            </span>
          </>
        )}
      </button>
      {!prompt && !paused && !choosing && (site.message || site.prompt) && (
        <div className="read-rune">
          {site.message || (
            <>
              <kbd>E</kbd> {site.prompt}
            </>
          )}
        </div>
      )}
      {form === 'human' && prompt && !paused && !choosing && (
        <div className="read-rune">
          <kbd>E</kbd> {prompt.text}
        </div>
      )}
      {notice && (
        <div
          key={notice.messages.join()}
          className={'quest-note' + (reduced ? ' quiet' : '')}
          role="status"
        >
          {notice.messages.map((m, i) => (
            <div key={i}>{m}</div>
          ))}
          {notice.dialogue && <p>{notice.dialogue}</p>}
        </div>
      )}
    </>
  )
}
