import type { Course } from '../../game/trials/course'
import { species } from '../../game/creatures/registry'
import { useTrial, selectCourse, command } from '../../stores/trials'
import { useGame } from '../../stores/game'
import { previewing } from '../../stores/quests'

export function TrialPage({ course, close }: { course: Course; close: () => void }) {
  const { level, unlocked } = useGame()
  const { phase, index, course: selected } = useTrial()
  const animal = species[course.form]
  const won = unlocked.includes(course.form)
  const active = phase === 'running'
  const tracking = course === selected
  return (
    <article>
      <button className="close-book" onClick={close} aria-label="Close journal">
        ×
      </button>
      <small>
        {animal.name} · Level {animal.level} · Shrine trial
      </small>
      <h2>{course.title}</h2>
      <p>
        Track the trial, then press E as Human beside the ring at the Ancient Ruins, north of camp.
        The shrine lends you a form for three minutes. Finish the course to keep it.
      </p>
      <small>Course · In order</small>
      <ol>
        {course.steps.map((gate, i) => (
          <li key={i} className={tracking && active && index === i ? 'pending' : ''}>
            <b>{won || (tracking && active && i < index) ? '✓' : i + 1}</b>
            {gate.text}
          </li>
        ))}
      </ol>
      <div className="requirements">
        T restarts the course · V cancels and returns you to the shrine.
      </div>
      <footer>
        <strong>
          {animal.name} · {course.xp} XP
        </strong>
        {won ? (
          <span>✓ Unlocked</span>
        ) : active ? (
          <button
            onClick={() => {
              command('cancel')
              close()
            }}
          >
            Cancel trial
          </button>
        ) : previewing() ? (
          <span>Turn off developer preview</span>
        ) : level < animal.level ? (
          <span>Requires level {animal.level}</span>
        ) : (
          <button
            onClick={() => {
              selectCourse(tracking ? undefined : course)
              close()
            }}
          >
            {tracking ? 'Stop tracking' : 'Track trial'}
          </button>
        )}
      </footer>
    </article>
  )
}
export function TrialTracker() {
  const { course, index, phase, near, message, remaining, detail, closeWolf } = useTrial()
  const player = useGame()
  if (!course) return null
  const active = phase === 'running'
  const preview = player.unlockAll
  if (active && course.form === 'rabbit')
    return (
      <button
        className="quest-link escape-link"
        disabled={player.paused || player.choosing}
        onClick={() => player.set({ journalOpen: true, paused: true })}
      >
        {course.steps[index].text}
        <span>{detail}</span>
        {closeWolf && <small>Wolf nearby</small>}
      </button>
    )
  return (
    <>
      <button
        className="quest-link trial-link"
        disabled={player.paused || player.choosing}
        onClick={() => player.set({ journalOpen: true, paused: true })}
      >
        <kbd>J</kbd>
        {course.title}
        {active ? (
          <>
            <span>
              {index + 1}/{course.steps.length} · {course.steps[index].text}
            </span>
            <span>
              <b>{remaining}s</b>
              {detail && ' · ' + detail} · T retry · V cancel
            </span>
          </>
        ) : (
          <span>
            {phase === 'won'
              ? species[course.form].name + ' unlocked · +' + course.xp + ' XP'
              : preview
                ? 'Turn off developer preview to begin'
                : (message ?? 'Visit the ring at the Ancient Ruins as Human')}
          </span>
        )}
      </button>
      {!player.paused &&
        !player.choosing &&
        (phase !== 'failed' || course.form !== 'rabbit') &&
        near &&
        !preview &&
        !active &&
        phase !== 'won' && (
          <div className="read-rune">
            {player.form === 'human' ? (
              <>
                <kbd>E</kbd> Begin {course.title}
              </>
            ) : (
              'Return to Human to begin'
            )}
          </div>
        )}
    </>
  )
}
