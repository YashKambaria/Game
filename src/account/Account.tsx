import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { avatars, type Profile } from '../../shared/account.ts'
import { Portrait } from '../components/ui/Portrait'
import { callback, client, redirectTo } from './client'
import './account.css'

const columns = 'account_id,player_id,username,avatar'

function ProfileEditor({ session }: { session: Session }) {
  const [profile, setProfile] = useState<Profile>()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [retry, reload] = useState(0)
  useEffect(() => {
    let current = true
    async function read() {
      const { data, error } = await client!.auth.getUser(session.access_token)
      if (error || !data.user || data.user.is_anonymous || !data.user.email_confirmed_at)
        throw new Error()
      const result = await client!
        .from('profiles')
        .select(columns)
        .eq('account_id', data.user.id)
        .single<Profile>()
      if (result.error) throw result.error
      if (current) {
        setProfile((prev) => (prev?.account_id === data.user.id ? prev : result.data))
        setMessage('')
      }
    }
    read().catch(() => {
      if (current) {
        setProfile(undefined)
        setMessage('Unable to verify your profile. Retry or sign out and sign in again.')
      }
    })
    return () => {
      current = false
    }
  }, [session.access_token, retry])

  async function save() {
    if (!profile || busy) return
    setBusy(true)
    setMessage('')
    try {
      const { error } = await client!
        .from('profiles')
        .update({ username: profile.username, avatar: profile.avatar })
        .eq('account_id', profile.account_id)
        .select('player_id')
        .single()
      setMessage(
        !error
          ? 'Profile saved.'
          : error.code === '23505'
            ? 'That username is taken.'
            : 'Could not save this profile.',
      )
    } catch {
      setMessage('Could not reach the account service.')
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    setBusy(true)
    try {
      const { error } = await client!.auth.signOut({ scope: 'local' })
      if (error) throw error
    } catch {
      setMessage('Sign-out failed. Check your connection and retry.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <h1>Your profile</h1>
      {profile ? (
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
                  type="button"
                  key={id}
                  aria-label={id}
                  aria-pressed={profile.avatar === id}
                  onClick={() => setProfile({ ...profile, avatar: id })}
                >
                  <Portrait id={id} />
                </button>
              ))}
            </div>
            <label>
              Username
              <input
                required
                pattern="[a-zA-Z0-9_]{3,20}"
                maxLength={20}
                value={profile.username}
                onChange={(e) => setProfile({ ...profile, username: e.target.value })}
              />
            </label>
            <small>3–20 letters, numbers or underscores</small>
            <p>
              Player ID <code>{profile.player_id}</code>
            </p>
            <button className="primary">Save profile</button>
          </fieldset>
        </form>
      ) : message ? (
        <button onClick={() => reload(retry + 1)}>Retry</button>
      ) : (
        <p>Checking profile…</p>
      )}
      <div role="status">{message}</div>
      <button disabled={busy} onClick={logout}>
        Sign out
      </button>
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
  const [session, setSession] = useState<Session | null>()
  const [notice, setNotice] = useState('')
  useEffect(() => {
    document.title = 'WildMorph · Account'
    if (!client) return
    const { data } = client.auth.onAuthStateChange((_event, current) => setSession(current))
    callback.then(setNotice)
    return () => data.subscription.unsubscribe()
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
          ) : session === undefined ? (
            <p>Restoring session…</p>
          ) : session ? (
            <ProfileEditor key={session.user.id} session={session} />
          ) : (
            <SignIn />
          )}
          <div className="return">
            <a href="/">←　Back to single-player</a>
            <small>Game saves stay in this browser.</small>
          </div>
        </article>
      </section>
    </main>
  )
}
