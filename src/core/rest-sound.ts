// Aviso sonoro do descanso.
//
// Com o app aberto: um bipe em cada um dos 3 últimos segundos e um som de "acabou" no zero.
// Toca mesmo com o iPhone no silencioso, e abaixa a música do usuário só durante o bipe.
// Com o app em segundo plano ou a tela bloqueada o JavaScript para; quem avisa são as
// notificações agendadas em rest-alerts.ts, com os mesmos sons.
import { AppState } from 'react-native'
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio'

let tick: AudioPlayer | null = null
let end: AudioPlayer | null = null
let ready = false

function setup() {
  if (ready) return
  ready = true
  try {
    setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers', shouldPlayInBackground: false }).catch(() => {})
    tick = createAudioPlayer(require('../../assets/sounds/rest-tick.wav'))
    end = createAudioPlayer(require('../../assets/sounds/rest-end.wav'))
  } catch {
    tick = end = null
  }
}

function play(p: AudioPlayer | null) {
  // Fora da tela quem toca é a notificação; tocar aqui também daria som em dobro.
  if (!p || AppState.currentState !== 'active') return
  try {
    p.seekTo(0).catch(() => {})
    p.play()
  } catch { /* sem som: o resto do cronômetro segue normal */ }
}

/** Carrega os sons antes do primeiro descanso, para o primeiro bipe não atrasar. */
export const preloadRestSounds = setup
export const playTick = () => { setup(); play(tick) }
export const playEnd = () => { setup(); play(end) }
