// Avisos do descanso quando o app não está na tela (celular bloqueado ou em outro app).
// O JavaScript para nesses casos, então quem avisa é o iOS, com notificações agendadas na hora
// em que o descanso começa: "faltam 10 s" (em descansos de 20 s ou mais) e "acabou".
// Com o app aberto essas notificações são silenciadas (ver native.ts): quem toca é o rest-sound.
import Constants from 'expo-constants'
import * as Notifications from 'expo-notifications'

export const REST_KIND = 'opengym-rest'
const WARN_BEFORE = 10

let ids: string[] = []
let asked = false
let gen = 0   // invalida agendamentos que ainda estavam em andamento

/** Esquece os avisos sem cancelar: usado quando o descanso acaba com o app fora da tela. */
export function releaseRestAlerts() { gen++; ids = [] }

export function cancelRestAlerts() {
  gen++
  ids.forEach(id => Notifications.cancelScheduledNotificationAsync(id).catch(() => {}))
  ids = []
}

/** Pede a permissão uma vez, no primeiro descanso; sem permissão, só o som com o app aberto. */
async function allowed() {
  try {
    let p = await Notifications.getPermissionsAsync()
    if (!p.granted && p.canAskAgain && !asked) {
      asked = true
      p = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } })
    }
    return p.granted
  } catch {
    return false
  }
}

const at = (sec: number) => ({ type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.max(1, Math.round(sec)) }) as const

// No Expo Go os sons próprios não existem no app: usa o som padrão do iOS.
const expoGo = Constants.executionEnvironment === 'storeClient'

/** (Re)agenda os avisos para um descanso que termina no instante `endsAt` (ms). */
export async function scheduleRestAlerts(endsAt: number, next: string, sound: boolean) {
  cancelRestAlerts()
  const my = gen
  if (!(await allowed())) return
  // Conta o tempo depois da permissão, para o aviso não chegar atrasado em relação ao cronômetro.
  const leftSec = (endsAt - Date.now()) / 1000
  if (leftSec < 3 || my !== gen) return
  // Arquivos registrados no plugin do expo-notifications (app.json).
  const snd = (f: string) => (!sound ? false : expoGo ? 'default' : f)
  const mine: string[] = []
  try {
    if (leftSec >= WARN_BEFORE * 2) {
      mine.push(await Notifications.scheduleNotificationAsync({
        content: { title: `Faltam ${WARN_BEFORE} segundos`, body: next, sound: snd('rest-warn.wav'), data: { kind: REST_KIND } },
        trigger: at(leftSec - WARN_BEFORE),
      }))
    }
    mine.push(await Notifications.scheduleNotificationAsync({
      content: { title: 'Descanso acabou: bora!', body: next, sound: snd('rest-end.wav'), data: { kind: REST_KIND } },
      trigger: at(leftSec),
    }))
  } catch { /* sem aviso: o cronômetro na tela continua valendo */ }
  if (my !== gen) { mine.forEach(id => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})); return }
  ids = mine
}
