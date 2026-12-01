// Liga o cronômetro de descanso à Live Activity (RestActivity.tsx).
//
// Só funciona no app instalado (TestFlight / build de desenvolvimento) com iOS 16.2+. No Expo Go
// e no Android o módulo nativo não existe: tudo aqui vira "não faz nada", sem erro.
import { AppState, Platform } from 'react-native'
import { exOr } from '../core/exercises'
import { capitalize } from '../core/format'
import { setLabel, supersetUnits } from '../core/history'
import type { State } from '../store/useStore'
import { accentOf } from '../ui/theme'
import type { RestActivityProps } from './RestActivity'

type Instance = { update: (p: RestActivityProps, stale?: Date) => Promise<void>; end: (policy?: any, p?: RestActivityProps) => Promise<void> }
type Factory = { start: (p: RestActivityProps, url?: string, stale?: Date) => Instance; getInstances: () => Instance[] }

let factory: Factory | null | undefined
function getFactory(): Factory | null {
  if (factory !== undefined) return factory
  try {
    if (Platform.OS !== 'ios') throw new Error('só iOS')
    factory = require('./RestActivity').default as Factory
  } catch {
    factory = null   // Expo Go, Android ou build sem o expo-widgets
  }
  return factory
}

let current: Instance | null = null
let currentProps: RestActivityProps | null = null

/** Próxima série a fazer no treino em andamento, para mostrar no card. */
export function nextSetInfo(S: State): { title: string; next: string } {
  const A = S.active
  if (!A || !A.entries.length) return { title: 'Treino', next: 'Próxima série' }
  const units = supersetUnits(A.entries) as number[][]
  const order = units.flat()
  const start = Math.max(0, order.indexOf(A.cur))
  for (let k = 0; k < order.length; k++) {
    const idx = order[(start + k) % order.length]
    const e = A.entries[idx]
    const i = e.sets.findIndex(s => !s.done)
    if (i < 0) continue
    return {
      title: capitalize(exOr(e.id).n),
      next: `Série ${i + 1} de ${e.sets.length} · ${setLabel(e.id, e.sets[i], e.target)}`,
    }
  }
  return { title: A.name, next: 'Última série feita: finalize o treino' }
}

export function liveRestStart(S: State, totalSec: number, endsAt: number) {
  const f = getFactory()
  if (!f || S.liveActivity === false) return
  const info = nextSetInfo(S)
  const props: RestActivityProps = {
    startedAt: endsAt - totalSec * 1000, endsAt, title: info.title, next: info.next, accent: accentOf(S.accent),
  }
  try {
    if (current) {
      current.update(props, new Date(endsAt)).catch(() => {})
    } else {
      // Live Activity só pode começar com o app aberto, que é o caso: o descanso começa no ✓.
      liveEndAll()
      current = f.start(props, 'openfit://workout', new Date(endsAt))
    }
    currentProps = props
  } catch {
    current = null   // usuário desligou Live Activities nos Ajustes do iPhone, ou iOS antigo
  }
}

/** +15 s / -15 s: só muda o fim. */
export function liveRestShift(totalSec: number, endsAt: number) {
  if (!current || !currentProps) return
  const props = { ...currentProps, startedAt: endsAt - totalSec * 1000, endsAt }
  currentProps = props
  current.update(props, new Date(endsAt)).catch(() => {})
}

export function liveRestEnd() {
  const c = current
  current = null
  currentProps = null
  if (c) c.end('immediate').catch(() => {})
}

/** Encerra qualquer card que tenha sobrado (app fechado no meio do descanso, por exemplo). */
export function liveEndAll() {
  const f = getFactory()
  if (!f) return
  try { f.getInstances().forEach(i => { i.end('immediate').catch(() => {}) }) } catch { /* nada */ }
}

/**
 * Ao voltar para o app: se o descanso já acabou, tira o card da tela bloqueada.
 * `isResting` diz se ainda há um descanso correndo no app.
 */
export function watchLiveCleanup(isResting: () => boolean) {
  const run = () => { if (!isResting()) { liveRestEnd(); liveEndAll() } }
  run()
  AppState.addEventListener('change', st => { if (st === 'active') run() })
}
