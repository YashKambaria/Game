import { useEffect, useState } from 'react'
import { avatars, type Profile } from '../../shared/account.ts'
import { Portrait } from '../components/ui/Portrait'
import { client, redirectTo } from './client'
import { callback } from './callback'
import { useIdentity, logout, notifyProfile } from './identity'
import { labels, useUsername } from './username'
import './account.css'

function ProfileEditor({ profile }: { profile: Profile }) {
  const creating = !profile.profile_complete
  const [name, setName] = useState(creating ? '' : profile.username)
  const [avatar, setAvatar] = useState<Profile['avatar'] | null>(creating ? null : profile.avatar)
  const [saved, setSaved] = useState(profile.username)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const validation = useUsername(name, saved)
  const avatarFirst = location.hash === '#avatar'

  // Keep untouched fields in sync with edits from another tab.
  useEffect(() => {
    if (creating) return
    setName((current) => (current === saved ? profile.username : current))
    setSaved(profile.username)
  }, [profile.username])
  useEffect(() => {
    if (!creating) setAvatar(profile.avatar)
  }, [profile.avatar, creating])

  async function save() {
    if (!avatar || !validation.canSave || busy) return
    setBusy(true)
    setMessage('')
    try {
      const { error } = await client!
        .from('profiles')
        .update(name === saved ? { avatar } : { username: name, avatar })
        .eq('account_id', profile.account_id)
        .select('player_id')
        .single()
      if (error?.code === '23505') {
        validation.taken()
        return
      }
      if (error) throw error
      setSaved(name)
      setMessage('Profile saved.')
      notifyProfile()
      if (creating) location.replace('/')
    } catch {
      setMessage('Could not save your profile. Please retry.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <fieldset disabled={busy}>
        <legend>Choose your avatar</legend>
        <div className="avatars">
          {avatars.map((id) => (
            <button
              key={id}
              type="button"
              autoFocus={avatarFirst && avatar === id}
              aria-label={id}
              aria-pressed={avatar === id}
              onClick={() => {
                setAvatar(id)
                setMessage('')
              }}
            >
              <Portrait id={id} />
            </button>
          ))}
        </div>
        <label>
          Username
          <input
            required
            autoFocus={!avatarFirst}
            autoComplete="username"
            spellCheck={false}
            aria-describedby="name-status"
            aria-invalid={['taken', 'invalid'].includes(validation.state)}
            value={name}
            onChange={(e) => {
              validation.retry()
              setName(e.target.value)
              setMessage('')
            }}
          />
        </label>
        <small id="name-status" aria-live="polite" data-state={validation.state}>
          {labels[validation.state]}
        </small>
        {validation.state === 'error' && (
          <button type="button" className="link" onClick={validation.retry}>
            Retry check
          </button>
        )}
        <p>
          Player ID <code>{profile.player_id}</code>
        </p>
        <button className="primary" disabled={!validation.canSave || !avatar}>
          {busy ? 'Saving…' : creating ? 'Create profile' : 'Save profile'}
        </button>
      </fieldset>
      <div role="status">{message}</div>
    </form>
  )
}

function Member({ account }: { account: ReturnType<typeof useIdentity> }) {
  const [error, setError] = useState(false)
  return (
    <>
      <h1>
        {account.identity && !account.identity.profile.profile_complete
          ? 'Create your profile'
          : 'Your profile'}
      </h1>
      {account.identity ? (
        <ProfileEditor
          key={String(account.identity.profile.profile_complete)}
          profile={account.identity.profile}
        />
      ) : account.failed ? (
        <>
          <p>Unable to load your profile.</p>
          <button onClick={account.retry}>Retry</button>
        </>
      ) : (
        <p>Checking profile…</p>
      )}
      {error && <p role="alert">Could not sign out. Check your connection and retry.</p>}
      <button onClick={() => logout().catch(() => setError(true))}>Sign out</button>
    </>
  )
}

function SignIn() {
  const [register, setRegister] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  async function submit(data?: FormData) {
    if (!client || busy) return
    setBusy(true)
    setMessage('')
    try {
      if (!data) {
        const { error } = await client.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo },
        })
        if (error) throw error
        return
      }
      const credentials = {
        email: String(data.get('email')).trim(),
        password: String(data.get('password')),
      }
      if (register) {
        const result = await client.auth.signUp({
          ...credentials,
          options: { emailRedirectTo: redirectTo },
        })
        if (result.error) throw result.error
        if (!result.data.session)
          setMessage('Check your email. Open the confirmation link in this browser, then sign in.')
      } else {
        const { error } = await client.auth.signInWithPassword(credentials)
        if (error) throw error
      }
    } catch {
      setMessage(
        !data
          ? 'Could not start Google sign-in.'
          : register
            ? 'Could not register. Check your email, try a stronger password or retry later.'
            : 'Check your email and password, confirm your email and retry.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <h1>{register ? 'Create account' : 'Welcome back'}</h1>
      <p>
        {register
          ? 'Choose your name and avatar after signing up.'
          : 'Sign in to manage your explorer profile.'}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void submit(new FormData(e.currentTarget))
        }}
      >
        <fieldset disabled={busy}>
          <button type="button" onClick={() => submit()}>
            Continue with Google
          </button>
          <div className="divide">or use email</div>
          <label>
            Email
            <input
              type="email"
              name="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
            />
          </label>
          <label>
            Password
            <input
              key={String(register)}
              type="password"
              name="password"
              required
              minLength={register ? 8 : 1}
              autoComplete={register ? 'new-password' : 'current-password'}
              placeholder={register ? 'At least 8 characters' : 'Your password'}
            />
          </label>
          <button className="primary">
            {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
          </button>
          <div role="status">{message}</div>
          <button
            type="button"
            className="link"
            onClick={() => {
              setRegister(!register)
              setMessage('')
            }}
          >
            {register ? 'Already registered? Sign in' : 'New to WildMorph? Create account'}
          </button>
        </fieldset>
      </form>
    </>
  )
}

export function Account() {
  const account = useIdentity()
  const { session } = account
  const [notice, setNotice] = useState<string>()
  useEffect(() => {
    document.title = 'WildMorph · Account'
    if (!client) return
    callback.then(setNotice)
  }, [])
  return (
    <main className="account">
      <section>
        <aside>
          <div>◇　WildMorph</div>
          <footer>Verdant Basin</footer>
        </aside>
        <article>
          <header>Explorer account</header>
          {notice && <p role="alert">{notice}</p>}
          {!client ? (
            <>
              <h1>Play locally</h1>
              <p>
                Accounts are unavailable on this server. You can still explore every region in
                single-player.
              </p>
            </>
          ) : session === undefined || notice === undefined ? (
            <p>Restoring session…</p>
          ) : session ? (
            <Member key={session.user.id} account={account} />
          ) : (
            <SignIn />
          )}
          {(!client || session === null || account.identity?.profile.profile_complete) && (
            <div className="return">
              <a href="/">←　Back to single-player</a>
              {account.identity?.profile.profile_complete && <a href="/multiplayer">Multiplayer →</a>}
              <small>Game saves stay in this browser.</small>
            </div>
          )}
        </article>
      </section>
    </main>
  )
}
