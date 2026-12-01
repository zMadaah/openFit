// Estado de interface que não é salvo: folhas (sheets), aviso rápido (toast), cronômetro de
// descanso e cronômetro de série por tempo. Portado de openGym/frontend/src/store/useUI.js.
//
// O openGym web pede ao servidor um push "descanso acabou" (POST /api/push/rest-timer) para o
// caso de a aba ser suspensa. Aqui o equivalente é uma notificação local agendada no aparelho.
import type { ReactNode } from 'react'
import { AppState } from 'react-native'
import { create } from 'zustand'
import { uid } from '../core/format'
import { alarm, tap } from '../core/native'
import { cancelRestAlerts, releaseRestAlerts, scheduleRestAlerts } from '../core/rest-alerts'
import { playEnd, preloadRestSounds } from '../core/rest-sound'
import { liveRestEnd, liveRestShift, liveRestStart, nextSetInfo } from '../live/rest-live'
import { useStore } from './useStore'

export type SheetRender = (close: () => void) => ReactNode
type SheetOpts = { title?: string; locked?: boolean; list?: boolean }
type Sheet = { id: string; render: SheetRender } & SheetOpts
type Timer = { total: number; endsAt: number; label?: string }

type UI = {
  sheets: Sheet[]
  toastMsg: string
  timer: Timer | null
  work: Timer | null
  openSheet: (render: SheetRender, opts?: SheetOpts) => { id: string; close: () => void }
  closeSheet: (id: string) => void
  closeAll: () => void
  toast: (m: string) => void
  startRest: (sec: number) => void
  addRest: (sec: number) => void
  stopRest: () => void
  restDone: () => void
  startWork: (sec: number, label: string, onDone: (elapsed: number) => void) => void
  finishWorkEarly: () => void
  stopWork: () => void
  workDone: () => void
}

let toastTm: ReturnType<typeof setTimeout> | null = null
let workCb: ((elapsed: number) => void) | null = null

const S = () => useStore.getState().S
const soundOn = () => S().sound !== false
const nextText = () => { const n = nextSetInfo(S()); return `${n.title} · ${n.next}` }

export const useUI = create<UI>((set, get) => ({
  sheets: [],
  toastMsg: '',
  timer: null,
  work: null,

  openSheet(render, opts = {}) {
    const id = uid()
    set(s => ({ sheets: [...s.sheets, { id, render, ...opts }] }))
    return { id, close: () => get().closeSheet(id) }
  },
  closeSheet(id) { set(s => ({ sheets: s.sheets.filter(x => x.id !== id) })) },
  closeAll() { set({ sheets: [] }) },

  toast(msg) {
    set({ toastMsg: msg })
    if (toastTm) clearTimeout(toastTm)
    toastTm = setTimeout(() => set({ toastMsg: '' }), 2400)
  },

  startRest(sec) {
    if (!(sec > 0)) return
    const endsAt = Date.now() + sec * 1000
    set({ timer: { total: sec, endsAt } })
    preloadRestSounds()
    scheduleRestAlerts(endsAt, nextText(), soundOn())
    liveRestStart(S(), sec, endsAt)
  },
  addRest(sec) {
    const tm = get().timer
    if (!tm) return
    const left = (tm.endsAt - Date.now()) / 1000 + sec
    // tirar mais do que resta é o mesmo que "estou pronto": pula
    if (left <= 0) { get().stopRest(); return }
    const next = { total: Math.max(1, tm.total + sec), endsAt: tm.endsAt + sec * 1000 }
    set({ timer: next })
    scheduleRestAlerts(next.endsAt, nextText(), soundOn())
    liveRestShift(next.total, next.endsAt)
  },
  stopRest() { cancelRestAlerts(); liveRestEnd(); set({ timer: null }) },
  restDone() {
    // Com o celular bloqueado o JS ainda pode rodar alguns segundos (o iOS mantém o app vivo por
    // causa do áudio). Se cancelasse aqui, a notificação "acabou" sumiria antes de aparecer.
    if (AppState.currentState === 'active') {
      alarm()
      if (soundOn()) playEnd()
      cancelRestAlerts()
    } else releaseRestAlerts()
    liveRestEnd()
    set({ timer: null })
    get().toast('Descanso acabou: próxima série!')
  },

  /* Cronômetro de série por tempo (issue #16 do openGym): registra o tempo realmente segurado. */
  startWork(sec, label, onDone) {
    get().stopRest()
    const total = Math.max(1, Math.round(sec) || 1)
    workCb = onDone
    set({ work: { total, endsAt: Date.now() + total * 1000, label } })
  },
  finishWorkEarly() {
    const wk = get().work
    if (!wk) return
    const elapsed = Math.max(1, Math.round(wk.total - Math.max(0, (wk.endsAt - Date.now()) / 1000)))
    const cb = workCb
    tap()
    get().stopWork()
    cb?.(elapsed)
  },
  stopWork() { workCb = null; set({ work: null }) },
  workDone() {
    const wk = get().work
    if (!wk) return
    const cb = workCb
    alarm()
    if (soundOn()) playEnd()
    get().stopWork()
    cb?.(wk.total)
  },
}))

export const toast = (m: string) => useUI.getState().toast(m)
export const openSheet = (render: SheetRender, opts?: SheetOpts) => useUI.getState().openSheet(render, opts)
