import { useEffect, useState } from 'react'
import { quests } from '../../game/quests/catalog'
import { status, current } from '../../game/quests/engine'
import { useGame } from '../../stores/game'
import { context, dispatch, previewing, tracked, useQuests } from '../../stores/quests'
import './quests.css'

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
  const [id, select] = useState(
    log.tracked ?? quests.find((q) => status(q, log, player) === 'Available')?.id ?? quests[0].id,
  )
  const q = quests.find((item) => item.id === id)!
  const state = status(q, log, player)
  const close = () => useGame.getState().set({ journalOpen: false, paused: false })
  const done = log.active[q.id] ?? []
  const pending = current(q, done)
  const inscription = q.stages.flat().find((o) => o.kind === 'interact')
  const complete = state === 'Completed'
  const requirements = [
    'Level ' + q.level,
    ...(q.requires ?? []).map((key) => quests.find((entry) => entry.id === key)!.title),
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
          <nav>
            {quests.map((item, i) => {
              const s = status(item, log, player)
              return (
                <button key={item.id} aria-pressed={item.id === id} onClick={() => select(item.id)}>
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
        <article>
          <button className="close-book" onClick={close} aria-label="Close journal">
            ×
          </button>
          <small>
            {q.kind}　 /　 {state}
          </small>
          <h2>{q.title}</h2>
          <ValleyInk />
          <p>{complete && inscription?.kind === 'interact' ? inscription.dialogue : q.intro}</p>
          <small>Objectives</small>
          <ol>
            {q.stages.flat().map((o) => {
              const checked = complete || done.includes(o.id)
              return (
                <li
                  key={o.id}
                  className={checked ? 'checked' : pending.includes(o) ? 'pending' : ''}
                >
                  <b>{checked ? '✓' : pending.includes(o) ? '◆' : '◇'}</b>
                  {o.text}
                  {o.kind === 'interact' && !checked ? ' (E)' : ''}
                </li>
              )
            })}
          </ol>
          <div className="requirements">Requires {requirements.join(' · ')}</div>
          <footer>
            <strong>
              {complete ? 'Earned' : 'Reward'}　{q.xp} XP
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
      </section>
    </div>
  )
}
export function QuestJournal() {
  const { journalOpen, paused, choosing, set, reduced } = useGame()
  const { log, notice, prompt } = useQuests()
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => useQuests.setState({ notice: undefined }), 7100)
    return () => clearTimeout(timer)
  }, [notice])
  const target = tracked(log)
  if (journalOpen) return <Book />
  return (
    <>
      <button
        className="quest-link"
        onClick={() => set({ journalOpen: true, paused: true })}
        disabled={paused || choosing}
      >
        <kbd>J</kbd>
        {target?.quest.title ?? 'Quest journal'}
        {target && <span>{target.objective.text}</span>}
      </button>
      {prompt && !paused && !choosing && (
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
