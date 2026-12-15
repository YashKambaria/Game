import {
  price,
  eaglePoints,
  eagleUnits,
  flightEnergy,
  exert,
  type Vitals,
} from '../resources/model.ts'
import { STEP as dt } from '../../config/game.ts'
import { clamp, ease } from '../../utils/math.ts'
import { skin } from '../transformations/clearance.ts'
import { notify, type Physics, type Motion, type MovementInput, type Surface } from './form.ts'
import { bindings, costs, flight as cfg, lower, sprint } from './tuning.ts'
import type { RapierCollider, RapierRigidBody } from '@react-three/rapier'

const upright = { x: 0, y: 0, z: 0, w: 1 },
  down = { x: 0, y: -1, z: 0 },
  up = { x: 0, y: 1, z: 0 }
const solid = 0x00010001
const approach = (v: number, target: number, rate: number) =>
  v + clamp(target - v, -rate * dt, rate * dt)
export const airborne = (m: Motion) => !['grounded', 'perched', 'landing'].includes(m.flight)

// Uses the player's actual ball for swept travel. The shoreline fence only
// constrains grounded movement. Water itself is a no-landing surface.
export function createFlight(
  { world, rapier }: Physics,
  surface: Surface,
  m: Motion,
  resources: Vitals,
) {
  const { border, ceiling } = surface.flight ?? cfg
  let autoLand = 0
  let downhill: number | undefined
  let carry = 0
  let speed = 0,
    turn = 0,
    glide = false,
    avoidTime = 0,
    avoidTurn = 0
  let contactGuard = 0,
    stalled = 0
  const stallDelay = 0.2
  const wings = new rapier.Cuboid(1.13, 0.26, 0.38)
  const ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, down)
  const delta = { x: 0, y: 0, z: 0 }
  const slide = { x: 0, y: 0, z: 0 }
  const contact = { x: 0, y: 0, z: 0 }
  const yawRotation = { ...upright }

  function landingSite(body: RapierRigidBody, c: RapierCollider) {
    const p = c.translation()
    ray.origin = p
    const hit = world.castRayAndGetNormal(
      ray,
      surface.flight?.probe ?? 50,
      true,
      undefined,
      solid,
      undefined,
      body,
    )
    if (!hit || hit.normal.y < cfg.landingSlope || hit.collider.collisionGroups() === 0x00010005)
      return
    const y = p.y - hit.timeOfImpact
    if (y < surface.water(p.x, p.z) + cfg.waterClearance) return
    // Check the whole footprint and reject ledges where the ball would hit a wall first.
    const contact = world.castShape(
      p,
      upright,
      down,
      c.shape,
      0,
      hit.timeOfImpact + 0.1,
      true,
      undefined,
      solid,
      undefined,
      body,
    )
    if (
      !contact ||
      contact.normal1.y < cfg.landingSlope ||
      // A foot sweep and its centre ray can straddle two tiles of the same surface.
      (contact.collider.handle !== hit.collider.handle &&
        !surface.continuousGround?.(contact.collider.handle, hit.collider.handle))
    )
      return
    return { clearance: contact.time_of_impact, y }
  }
  function launch(body: RapierRigidBody, c: RapierCollider, input: MovementInput) {
    input.jumpBuffer = 0
    const p = c.translation()
    yawRotation.y = Math.sin(m.facing / 2)
    yawRotation.w = Math.cos(m.facing / 2)
    if (resources.exhausted || eaglePoints(resources) < price(resources, costs.launch) + 2) {
      notify(m, 'Rest before takeoff')
      return false
    }
    if (
      p.y > ceiling - 1 ||
      world.castShape(p, upright, up, c.shape, 0, 2.35, true, undefined, solid, undefined, body) ||
      world.intersectionWithShape(
        { ...p, y: p.y + 0.93 },
        yawRotation,
        wings,
        undefined,
        solid,
        undefined,
        body,
      )
    ) {
      notify(m, 'Find more room to spread your wings')
      return false
    }
    exert(resources, eagleUnits(costs.launch))
    carry = 0
    speed = Math.min(2, m.speed)
    turn = 0
    glide = false
    downhill = undefined
    autoLand = stalled = contactGuard = avoidTime = 0
    m.canLand = false
    m.flight = 'takeoff'
    m.grounded = false
    m.actionTime = m.airTime = m.vertical = m.landing = 0
    return true
  }
  function step(body: RapierRigidBody, c: RapierCollider, input: MovementInput) {
    const { keys, pressed } = input
    const assist = m.impactTime ? undefined : input.assist
    avoidTime = Math.max(0, avoidTime - dt)
    contactGuard = Math.max(0, contactGuard - dt)
    const pos = body.translation()
    const center = c.translation()
    const exhausted = !assist && (resources.exhausted || resources.stamina <= 0)
    m.airTime += dt
    input.jumpBuffer = 0
    if (m.flight === 'takeoff' && m.airTime >= cfg.launchTime) m.flight = 'flapping'
    const launching = m.flight === 'takeoff'
    const descend = lower(keys),
      climb = keys.has('Space') && !exhausted
    const boost = sprint(keys) && !exhausted
    if (!assist && pressed.has(bindings.glide) && !launching) glide = !glide
    if (!assist && (climb || boost)) glide = false
    const wasLanding = m.flight === 'approach'
    const request = !assist && pressed.has(bindings.land)
    // A brake gives the pilot time to line up. Sample availability at 10 Hz,
    // then check again every step throughout an actual descent.
    // Seek a dry landing after contact. A new climb input can override the
    // approach once the impact has settled. Never ground on a wall or crown.
    if (climb && !m.impactTime) autoLand = 0
    const probe =
      autoLand > 0 || request || wasLanding || exhausted || Math.round(m.airTime / dt) % 6 === 0
    const site = probe ? landingSite(body, c) : undefined
    if (probe) m.canLand = !!site && !launching
    if (request && !site) notify(m, 'No clear landing below')
    if (autoLand && !site) autoLand = Math.max(0, autoLand - dt)
    if (!autoLand || site) downhill = undefined
    if (!autoLand && wasLanding && !site) notify(m, 'Approach blocked')
    const landing =
      !launching &&
      !!site &&
      (autoLand > 0 ||
        (exhausted && site.clearance < 2.8) ||
        (wasLanding ? !request && !climb : request))
    const diving =
      !m.impactTime &&
      !landing &&
      !launching &&
      !exhausted &&
      (assist ? !assist.recovery : descend && keys.has('KeyW'))
    const coasting = (glide && !assist && !diving) || exhausted
    if (!launching)
      m.flight = landing ? 'approach' : diving ? 'diving' : coasting ? 'gliding' : 'flapping'
    // A locked hunt has already paid for the entire approach and recovery.
    if (!assist) {
      const rate = landing
        ? 0
        : coasting
          ? -costs.glideRecovery
          : climb
            ? costs.climb
            : boost
              ? costs.boost
              : costs.flight
      flightEnergy(resources, rate * dt)
      if (rate <= 0) resources.delay = Math.max(0, resources.delay - dt)
    }
    // Turn through an arc. Gradually steer back toward the interior near the outer ridge.
    const radial = Math.hypot(pos.x, pos.z)
    const outward = -(Math.sin(m.facing) * pos.x + Math.cos(m.facing) * pos.z)
    let steer = assist?.steer ?? Number(keys.has('KeyA')) - Number(keys.has('KeyD'))
    if (radial > border - 10 && outward > 0 && !landing) {
      const inward = Math.atan2(pos.x, pos.z) - m.facing
      steer = Math.sign(Math.sin(inward)) || 1
    }
    if (landing && autoLand) avoidTime = 0
    if (avoidTime > 0 && !steer && !landing) steer = avoidTurn
    // On a steep face, turn once toward the downhill normal. Stop steering
    // as soon as the foot sweep finds somewhere to flare and land.
    if (downhill !== undefined && !keys.has('KeyA') && !keys.has('KeyD')) {
      const diff = downhill - m.facing
      steer = clamp(Math.atan2(Math.sin(diff), Math.cos(diff)) * 1.8, -1, 1)
    }
    turn += (steer - turn) * ease(assist ? 34 : 6, dt)
    const yawStep = turn * (assist ? 8 : cfg.turnRate) * (landing ? 0.24 : 1) * dt
    m.facing += yawStep
    input.yaw += yawStep
    if (assist) {
      const pitch = clamp(-Math.atan2(assist.vertical, Math.max(1, speed)) - 0.12, -1.1, 0.93)
      input.pitch += (pitch - input.pitch) * ease(6, dt)
    }
    if (launching || assist) {
      const diff = m.facing - input.yaw
      input.yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * ease(assist ? 9 : 5, dt)
    }
    m.bank = turn * cfg.bank
    const brake = assist ? speed > assist.speed : keys.has('KeyS')
    let target = keys.has('KeyW') ? cfg.forward : cfg.cruise
    if (landing) target = 0
    else if (launching) target = Math.max(0, m.airTime - 0.2) * 12
    else if (assist) target = assist.speed
    else if (downhill !== undefined) target = 4
    else if (diving) target = cfg.diveForward
    else if (coasting) target = brake ? cfg.glideMin : cfg.glideCruise
    else if (brake) target = 2
    else if (boost) target = cfg.powered
    // Thrust offsets quadratic drag at cruise. A dive trades height for speed.
    const thrust = diving ? cfg.diveAcceleration : cfg.acceleration
    const rate = assist
      ? cfg.attackAcceleration
      : carry > cfg.dive && !landing
        ? 23
        : landing
          ? Math.max(15, speed * 9)
          : speed > target
            ? (brake ? 21 : 6) + cfg.drag * speed * speed
            : Math.max(1, thrust - cfg.drag * speed * speed)
    speed = approach(speed, m.impactTime ? Math.min(target, cfg.glideMin) : target, rate)
    const lift = cfg.gravity * clamp(speed / cfg.glideMin, 0, 1)
    const sink = cfg.sink + (cfg.gravity - lift) * 0.5
    let wanted = coasting ? -sink : 0
    if (landing && site) wanted = -clamp(site.clearance * 2, 0.72, 7)
    else if (launching) wanted = m.airTime < 0.15 ? 0 : 6.6
    else if (assist) wanted = assist.vertical
    else if (diving) wanted = -cfg.maxDescent
    else if (descend) wanted = -5.8
    else if (climb) wanted = cfg.climb
    if (assist) {
      // Sample the near flight path, including the distance needed to arrest descent.
      const look = Math.max(0.11, -m.vertical / cfg.attackLift + dt)
      for (const t of [dt, look * 0.5, look]) {
        const x = pos.x - Math.sin(m.facing) * speed * t,
          z = pos.z - Math.cos(m.facing) * speed * t
        const floor = Math.max(
          surface.ground(x, z) + 0.38,
          surface.water(x, z) + cfg.waterClearance,
        )
        // Reserve braking distance, accounting for pull-up acceleration.
        // Include half a fixed step for discrete integration. Keep the immediate
        // clearance check and rising terrain authoritative.
        const gap = pos.y - floor
        const margin = cfg.attackLift * dt * 0.5
        const safe =
          gap <= 0 || t === dt
            ? -gap / t
            : margin - Math.sqrt(margin * margin + 2 * cfg.attackLift * gap)
        wanted = Math.max(wanted, Math.min(safe, assist.speed * 0.85))
      }
    }
    const verticalLimit = assist
      ? cfg.attackLift
      : diving
        ? cfg.verticalAcceleration + cfg.gravity
        : cfg.verticalAcceleration
    m.vertical = approach(m.vertical, wanted, verticalLimit)
    if (landing) m.vertical = Math.max(m.vertical, -Math.max(1, site!.clearance * 3))
    m.vertical = Math.min(m.vertical, Math.max(0, ceiling - pos.y) * 3)
    carry = assist
      ? Math.min(assist.speed, Math.hypot(speed, m.vertical))
      : Math.max(0, carry - 23 * dt)
    const limit = assist?.speed ?? Math.max(cfg.dive, carry)
    if (assist) speed = Math.min(speed, Math.sqrt(Math.max(0, limit ** 2 - m.vertical ** 2)))
    const norm = Math.max(1, Math.hypot(speed, m.vertical) / limit)
    delta.x = (-Math.sin(m.facing) * speed * dt) / norm
    delta.z = (-Math.cos(m.facing) * speed * dt) / norm
    delta.y = (m.vertical * dt) / norm
    const nx = pos.x + delta.x,
      nz = pos.z + delta.z
    const water = surface.water(nx, nz)
    if (pos.y + delta.y < water + cfg.waterClearance) {
      m.vertical = Math.max(0, m.vertical)
      delta.y = Math.min(dt * 3, water + cfg.waterClearance - pos.y)
    }
    const boundary = Math.hypot(nx, nz)
    if (boundary > border && boundary > radial) {
      // Only remove the outward component, retaining tangential motion and steering.
      const scale = Math.max(border, radial) / boundary
      delta.x = nx * scale - pos.x
      delta.z = nz * scale - pos.z
    }
    const hit = world.castShape(
      center,
      upright,
      delta,
      c.shape,
      landing && site!.clearance > 0.22 && speed < 0.5 ? 0 : skin * 0.6,
      1,
      false,
      undefined,
      solid,
      undefined,
      body,
    )
    if (hit) {
      const vx = delta.x / dt,
        vy = delta.y / dt,
        vz = delta.z / dt
      const f = clamp(hit.time_of_impact - 0.012, 0, 1)
      delta.x *= f
      delta.y *= f
      delta.z *= f
      if (landing && hit.normal1.y >= cfg.landingSlope && site!.clearance < 0.22) {
        m.flight = site!.y > surface.ground(pos.x, pos.z) + 0.55 ? 'perched' : 'landing'
        autoLand = avoidTime = carry = 0
        m.landing = 0.62
        m.grounded = true
        speed = m.vertical = m.bank = turn = 0
      } else {
        // The kinematic body has no restitution response. Use the swept velocity
        // before TOI truncation, then remove only its inward normal component.
        const n = hit.normal1
        const inward = Math.max(0, -(vx * n.x + vy * n.y + vz * n.z))
        const impact = cfg.impact
        const hard = inward > impact.safeSpeed
        if (!launching && (!climb || hard || assist)) autoLand = 2
        const support = n.y >= cfg.landingSlope && hit.collider.collisionGroups() !== 0x00010005
        if (autoLand && !support && n.y > 0.1 && n.y < cfg.landingSlope) {
          downhill ??= Math.atan2(-n.x, -n.z)
        }
        const retain = hard ? impact.retention : 1
        const tx = vx + inward * n.x
        const tz = vz + inward * n.z
        speed = Math.hypot(tx, tz) * retain
        m.vertical = (vy + inward * n.y) * retain
        // A slope converts forward travel into upward tangent velocity.
        // Fold into a landing rather than launching back off the hillside.
        if (support || downhill !== undefined || (landing && autoLand)) speed = 0
        if (autoLand) m.vertical = Math.min(0, m.vertical)
        carry = 0
        if (speed > 0.5 && stalled < stallDelay && !landing) {
          // Keep the tangent heading continuous across the ±π boundary.
          const angle = Math.atan2(-tx, -tz) - m.facing
          m.facing += Math.atan2(Math.sin(angle), Math.cos(angle))
        } else if (speed <= 0.5 && Math.abs(n.y) < 0.65 && !avoidTime) {
          // Head-on stop. Turn toward open space without kicking off the wall.
          speed = 0
          avoidTime = 1
          avoidTurn = n.x * Math.cos(m.facing) - n.z * Math.sin(m.facing) > 0 ? -1 : 1
        }
        // Spend the remaining step along the surface. Sweep once more so a
        // second face in a corner can stop the slide without adding impulses.
        const remaining = (1 - f) * dt
        // A horizontal slide may run into the opposite crown. Allow vertical
        // input to use the same swept path independently while pinned.
        const verticalOnly =
          (landing && speed < 0.5) || (stalled >= stallDelay && (climb || descend))
        slide.x = support || verticalOnly ? 0 : tx * retain * remaining
        slide.y = m.vertical * remaining
        slide.z = support || verticalOnly ? 0 : tz * retain * remaining
        const x = pos.x + delta.x + slide.x
        const z = pos.z + delta.z + slide.z
        const y = pos.y + delta.y + slide.y
        if (
          (speed > 0.5 || Math.abs(m.vertical) > 0.1) &&
          Math.hypot(x, z) <= Math.max(border, radial) &&
          y <= ceiling &&
          y >= surface.water(x, z) + cfg.waterClearance
        ) {
          contact.x = center.x + delta.x
          contact.y = center.y + delta.y
          contact.z = center.z + delta.z
          const next = world.castShape(
            contact,
            upright,
            slide,
            c.shape,
            // Leave clearance against a second crown for a vertical escape.
            !verticalOnly && hit.collider.collisionGroups() === 0x00010005 ? skin * 0.25 : 0,
            1,
            false,
            undefined,
            solid,
            undefined,
            body,
          )
          const fraction = next ? clamp(next.time_of_impact - 0.012, 0, 1) : 1
          delta.x += slide.x * fraction
          delta.y += slide.y * fraction
          delta.z += slide.z * fraction
        }
        if (hard || assist) {
          input.assist = undefined
          m.impactTime = hard ? impact.disruption : dt * 2
          m.flight = 'flapping'
          turn = m.bank = 0
        }
        if (hard && !contactGuard) {
          const damage = Math.min(
            impact.maxDamage,
            Math.ceil((inward - impact.safeSpeed) * impact.damageScale),
          )
          resources.hp = Math.max(0, resources.hp - damage)
          notify(m, 'Impact · −' + damage + ' health')
        }
        // Adjacent faces can belong to one obstacle. Rearm after clear flight.
        if (hard || contactGuard) contactGuard = impact.clearTime
        if ((support && autoLand) || landing) m.flight = 'approach'
      }
    }
    // At a canopy seam both sweeps can be blocked. Do not let alternating
    // contact tangents overwrite the pilot's turn back toward open air.
    if (hit && !landing && Math.hypot(delta.x, delta.z) < 0.4 * dt) {
      stalled += dt
      if (stalled >= stallDelay) {
        if (!avoidTime) avoidTurn = turn < 0 ? -1 : 1
        avoidTime = 0.25
        speed = 0
      }
    } else stalled = 0
    m.altitude = Math.max(
      0,
      pos.y + delta.y - skin - surface.ground(pos.x + delta.x, pos.z + delta.z),
    )
    m.speed = Math.hypot(delta.x, delta.z) / dt
    body.setNextKinematicTranslation({ x: pos.x + delta.x, y: pos.y + delta.y, z: pos.z + delta.z })
  }
  return { launch, step }
}
