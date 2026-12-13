import { createRoot } from 'react-dom/client'

const root = createRoot(document.getElementById('root')!)
if (import.meta.env.DEV && location.pathname.replace(/\/$/, '') === '/creatures') {
  import('./dev/Studio').then(({ Studio }) => root.render(<Studio />))
} else {
  root.render(<div className="loading">Primal Ascension</div>)
  Promise.all([import('./game/core/Game'), import('./components/ui/Hud')]).then(
    ([{ Game }, { Hud }]) => {
      root.render(
        <>
          <div className="loading">Primal Ascension</div>
          <Game />
          <Hud />
        </>,
      )
    },
  )
}
