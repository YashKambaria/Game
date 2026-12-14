import './stream.css'
export function StreamPanel() {
  return (
    <aside id="stream-stats" hidden>
      <strong>Preparing terrain</strong>
      {Array.from({ length: 7 }, (_, i) => (
        <div key={i} />
      ))}
      <small>B Show boundaries</small>
      <canvas id="stream-map" width="70" height="70" />
      <div id="wildlife-stats" style={{ whiteSpace: 'pre-line' }} />
    </aside>
  )
}
