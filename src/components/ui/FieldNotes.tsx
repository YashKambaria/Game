import { progression } from '../../game/progression/rewards'
import { useEffect } from 'react'
import { kinds } from '../../game/creatures/wildlifeAI'
import { species } from '../../game/creatures/registry'
import { symbols } from '../../game/creatures/symbols'
import { journal, useGame } from '../../stores/game'
import { useObservation } from '../../stores/observations'
import { useTrial } from '../../stores/trials'

export function ObserveHint() {
  const { candidate, note } = useObservation()
  const hidden = useGame((s) => s.paused || s.choosing || s.unlockAll)
  const trial = useTrial((s) => s.phase === 'running')
  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => useObservation.setState({ note: undefined }), 2300)
    return () => clearTimeout(timer)
  }, [note])
  if (hidden || trial || (!candidate && !note)) return null
  return (
    <div className="observe-hint glass">
      {note ?? (
        <>
          <kbd>O</kbd> Observe {species[candidate!.n.kind].name}
        </>
      )}
    </div>
  )
}
export function FieldNotes({ close }: { close: () => void }) {
  const seen = kinds.filter((k) => journal.receipts['wildlife:' + k])
  return (
    <article className="field-notes">
      <button className="close-book" onClick={close} aria-label="Close journal">
        ×
      </button>
      <small>
        Field notes　·　{seen.length} / {kinds.length} observed
      </small>
      <h2>Wildlife</h2>
      <p>
        Face an animal and press <b>O</b> to record its behaviour. Each new species earns{' '}
        {progression.wildlife} XP.
      </p>
      {kinds.map((k) => {
        const known = seen.includes(k)
        return (
          <section key={k}>
            <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden>
              <path d={symbols[k]} />
            </svg>
            <div>
              <strong>{known ? species[k].name : 'Unobserved'}</strong>
              <div>
                {known
                  ? species[k].description
                  : {
                      rabbit: 'Look in the grass around camp.',
                      wolf: 'Follow the trail into the western woods.',
                      eagle: 'Watch the sky above Sunspire.',
                    }[k]}
              </div>
              {known && <small>{journal.observations?.[k]?.join(' · ')}</small>}
            </div>
          </section>
        )
      })}
    </article>
  )
}
