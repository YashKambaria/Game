import { Suspense, useEffect, useRef, useState, type RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as T from 'three'
import { species, type CreatureDefinition, type Species } from '../game/creatures/registry'
import { useCreature } from '../game/creatures/asset'
import type { Animator } from '../game/creatures/animation'
import './studio.css'

type Instance = ReturnType<typeof useCreature>
const symbols = {
  human: 'M16 3a5 5 0 1 1 0 10 5 5 0 1 1 0-10M4 28l2-9 6-4 4 5 4-5 6 4 2 9Z',
  rabbit:
    'M11 16Q1 -2 8 3Q12 5 15 15H17Q21 0 25 3Q28 5 21 16Q30 27 16 29Q2 27 11 16M11 21h2v2h-2ZM19 21h2v2h-2Z',
  wolf: 'M4 3l8 6h8l8-6-1 12 3 6-6-1-8 10-8-10-6 1 3-7ZM8 14l5 5 1-3ZM24 14l-5 5-1-3ZM13 23l3 3 3-3Z',
  eagle: 'M1 4l11 5 4 5 1-6 5 3-3 2 3-1 9-8-2 9-9 6 2 9-6-3-6 3 2-9-9-6Z',
}
function Collider({ def }: { def: CreatureDefinition }) {
  const c = def.collider
  return (
    <mesh position-y={def.centerHeight}>
      {c.shape === 'capsule' ? (
        <capsuleGeometry args={[c.args[1], c.args[0] * 2, 6, 12]} />
      ) : c.shape === 'ball' ? (
        <sphereGeometry args={[c.args[0], 14, 10]} />
      ) : (
        <boxGeometry args={[c.args[0] * 2, c.args[1] * 2, c.args[2] * 2]} />
      )}
      <meshBasicMaterial color="#18ffe1" depthTest={false} transparent opacity={0.33} wireframe />
    </mesh>
  )
}
function Stage({
  def,
  show,
  register,
  progress,
  readout,
}: {
  def: CreatureDefinition
  show: boolean
  register: (v: Instance) => void
  progress: RefObject<HTMLInputElement | null>
  readout: RefObject<HTMLOutputElement | null>
}) {
  const rig = useCreature(def)
  const { height: h, distance: d } = def.preview
  const camera = useThree((s) => s.camera)
  const frame = useRef({ factor: 1, height: h })
  const controls = useRef<React.ComponentRef<typeof OrbitControls>>(null!)
  useEffect(() => {
    camera.position.set(d * 0.62, h + d * 0.225, -d * 0.79)
    controls.current.target.set(0, h, 0)
    controls.current.update()
    register(rig)
  }, [rig, camera, register, h, d])
  useFrame((_, dt) => {
    const a = rig.animator
    a.update(Math.min(dt, 0.08))
    // Preserve manual zoom and orbit when following a larger motion envelope.
    const flight = def.id === 'eagle' && !['idle', 'walk', 'lookAround', 'perch'].includes(a.state)
    const jump = a.state === 'highJump' || a.state === 'jump'
    const f = frame.current
    const target = controls.current.target
    const blend = 1 - Math.exp(-11 * dt)
    const height = T.MathUtils.lerp(
      f.height,
      h + (flight && a.state !== 'stretch' ? 0.36 : jump ? 0.16 : 0),
      blend,
    )
    const factor = T.MathUtils.lerp(f.factor, flight ? 1.65 : jump ? 1.24 : 1, blend)
    camera.position.sub(target).multiplyScalar(factor / f.factor)
    target.y += height - f.height
    camera.position.add(target)
    f.factor = factor
    f.height = height
    const now = a.current.time,
      end = a.current.getClip().duration
    if (progress.current) progress.current.value = String(now / end)
    if (readout.current) readout.current.textContent = now.toFixed(2) + ' / ' + end.toFixed(2) + ' s'
  })
  return (
    <>
      <OrbitControls
        ref={controls}
        enableDamping
        dampingFactor={0.13}
        minDistance={d * 0.28}
        maxDistance={d * 2.75}
        maxPolarAngle={Math.PI * 0.493}
      />
      <primitive object={rig.root} />
      {show && <Collider def={def} />}
      <group scale={d * 0.39}>
        <mesh receiveShadow position-y={-0.043}>
          <cylinderGeometry args={[1, 1.02, 0.084, 96]} />
          <meshStandardMaterial color="#b9bdb8" />
        </mesh>
        {[0.902, 0.926, 0.997].map((r, i) => (
          <mesh key={r} rotation-x={-Math.PI / 2} position-y={0.0004}>
            <ringGeometry args={[r - 0.004, r, 128]} />
            <meshBasicMaterial color={i === 1 ? '#eee0bb' : '#77796b'} />
          </mesh>
        ))}
      </group>
      <mesh rotation-x={-Math.PI / 2} position-y={-d * 0.034} receiveShadow>
        <planeGeometry args={[200, 200]} />
        <meshStandardMaterial color="#9aa5a6" />
      </mesh>
      <fog attach="fog" args={['#ccd9d9', d * 1.05, d * 3.4]} />
    </>
  )
}
function icon(id: Species) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" fillRule="evenodd">
      <path d={symbols[id]} />
    </svg>
  )
}
function StudioView({ id, choose }: { id: Species; choose: (s: Species) => void }) {
  const def = species[id]
  const [rig, register] = useState<Instance>()
  const [key, select] = useState('idle')
  const [speed, setSpeed] = useState(1),
    [fade, setFade] = useState(0.25)
  const [paused, setPaused] = useState(false),
    [show, toggle] = useState(false)
  const progress = useRef<HTMLInputElement>(null),
    readout = useRef<HTMLOutputElement>(null)
  const a = rig?.animator
  useEffect(() => {
    if (!a) return
    const done = () => {
      a.paused = true
      setPaused(true)
    }
    a.completed.add(done)
    return () => {
      a.completed.delete(done)
    }
  }, [a])
  function play(animator: Animator, name: string) {
    animator.play(name, {
      fade: animator.state === name ? 0 : fade,
      sync: animator.state !== name && !!def.stride[name] && !!def.stride[animator.state],
      restart: true,
      force: true,
      next: null,
    })
    animator.paused = false
    setPaused(false)
    select(name)
  }
  function pause() {
    if (!a) return
    if (paused && !a.current.isRunning()) return play(a, key)
    a.paused = !paused
    setPaused(!paused)
  }
  const stats = rig?.stats
  return (
    <main>
      <section className="viewport">
        <Canvas
          shadows
          dpr={[1, 1.5]}
          camera={{ fov: 40, near: 0.009, far: 120 }}
          gl={{ toneMapping: T.LinearToneMapping, antialias: true }}
        >
          <color attach="background" args={['#ccd9d9']} />
          <hemisphereLight args={['#f5faff', '#f1e4d4', 1.72]} />
          <directionalLight
            position={[3, 5, -4]}
            intensity={2.2}
            castShadow
            shadow-mapSize={[1536, 1536]}
            shadow-normalBias={0.004}
            shadow-bias={-0.0002}
            shadow-camera-left={-2}
            shadow-camera-right={2}
            shadow-camera-top={2}
            shadow-camera-bottom={-2}
          />
          <directionalLight position={[-2, 3, 3]} color="#fff4de" intensity={1.72} />
          <Suspense fallback={null}>
            <Stage key={id} {...{ def, register, show, progress, readout }} />
          </Suspense>
        </Canvas>
        <div className="caption">
          <small>
            {def.category} &nbsp; / &nbsp; LV. {def.level}
          </small>
          <h1>{def.name}</h1>
        </div>
        <div className="transport">
          <button onClick={pause} aria-label={paused ? 'Play' : 'Pause'}>
            {paused ? '▶' : 'Ⅱ'}
          </button>
          <button onClick={() => a && play(a, key)} aria-label="Replay">
            ↺
          </button>
          <strong>{def.clips[key]}</strong>
          <input
            aria-label="Clip position"
            type="range"
            min={0}
            max={1}
            step={0.001}
            ref={progress}
            defaultValue={0}
            onChange={(e) => {
              if (!a) return
              a.paused = true
              setPaused(true)
              a.seek(+e.target.value)
            }}
          />
          <output ref={readout} />
        </div>
        <div className="tips">Drag to orbit　·　Scroll to zoom　·　Right-drag to pan</div>
      </section>
      <aside>
        <h2>Species</h2>
        <nav>
          {(Object.keys(species) as Species[]).map((k) => (
            <button
              key={k}
              onClick={() => {
                if (k === id) return
                register(undefined)
                select('idle')
                setPaused(false)
                setSpeed(1)
                choose(k)
              }}
              aria-pressed={k === id}
            >
              {icon(k)}
              {species[k].name}
            </button>
          ))}
        </nav>
        <p>{def.description}</p>
        <h2>
          Animation clips <span>{a?.actions.size ?? '…'}</span>
        </h2>
        <div className="clips">
          {a &&
            Array.from(a.actions).map(([name, act]) => (
              <button
                key={name}
                aria-pressed={key === name}
                onClick={() => play(a, name)}
                title={def.once.includes(name) ? 'Play once' : 'Loop'}
              >
                {act.getClip().name}
                <b>{def.once.includes(name) ? '›' : '∞'}</b>
              </button>
            ))}
        </div>
        <label>
          Speed <span>{speed.toFixed(2)}×</span>
          <input
            aria-label="Speed"
            type="range"
            min=".1"
            max="2"
            step=".05"
            value={speed}
            onChange={(e) => {
              if (a) a.speed = +e.target.value
              setSpeed(+e.target.value)
            }}
          />
        </label>
        <label>
          Crossfade <span>{fade.toFixed(2)} s</span>
          <input
            aria-label="Crossfade"
            type="range"
            min="0"
            max=".8"
            step=".05"
            value={fade}
            onChange={(e) => setFade(+e.target.value)}
          />
        </label>
        <h2>Model data</h2>
        <label>
          Show {def.collider.shape} collider
          <input type="checkbox" checked={show} onChange={() => toggle(!show)} />
        </label>
        {stats && (
          <dl>
            <dt>Idle height</dt>
            <dd>{stats.dimensions.y.toFixed(2)} m</dd>
            <dt>Scale</dt>
            <dd>{def.scale.toFixed(2)}×</dd>
            <dt>Triangles</dt>
            <dd>{stats.triangles.toLocaleString()}</dd>
            <dt>Bones</dt>
            <dd>{stats.bones}</dd>
          </dl>
        )}
        <code>{def.asset}</code>
      </aside>
    </main>
  )
}
export function Studio() {
  const [id, choose] = useState<Species>('human')
  return (
    <div className="studio">
      <header>
        <em>◇</em>Primal Ascension <span>Creature studio</span>
        <a href="/">Return to valley ↗</a>
      </header>
      <StudioView {...{ id, choose }} />
    </div>
  )
}
