import { Analytics } from '@vercel/analytics/react'
import { createRoot } from 'react-dom/client'

const root = createRoot(document.getElementById('root')!)
const path = location.pathname.replace(/\/$/, '')
if (path === '/account') {
  import('./account/Account').then(({ Account }) => root.render(<Account />))
} else if (import.meta.env.DEV && path === '/stream') {
  import('./dev/StreamLab').then(({ StreamLab }) => root.render(<StreamLab />))
} else if (import.meta.env.DEV && path === '/world') {
  import('./dev/Atlas').then(({ Atlas }) => root.render(<Atlas />))
} else if (import.meta.env.DEV && path === '/creatures') {
  import('./dev/Studio').then(({ Studio }) => root.render(<Studio />))
} else {
  root.render(<div className="loading">Primal Ascension</div>)
  Promise.all([import('./game/world/Emerald'), import('./components/ui/Hud')]).then(
    ([{ Emerald }, { Hud }]) => {
      root.render(
        <>
          <div className="loading">Primal Ascension</div>
          <Emerald />
          <Hud />
          {import.meta.env.PROD && location.protocol === 'https:' && (
            <Analytics
              beforeSend={(event) => ({ ...event, url: location.origin + location.pathname })}
            />
          )}
        </>,
      )
    },
  )
}
