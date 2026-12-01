// Live Activity do descanso: o "card do iFood" na tela bloqueada e na Dynamic Island.
//
// O contador é o timer nativo do iOS (Text com timerInterval): continua correndo com o app
// fechado e o celular bloqueado, sem o app precisar atualizar nada. Quando o descanso acaba, o
// iOS marca a atividade como "stale" (passou do staleDate) e o card troca para "Bora!", também
// sem depender do app.
//
// Regras do 'widget': o corpo da função vira um texto executado num runtime separado. Não pode
// usar nada declarado fora dela (nem constantes deste arquivo), nem hooks. Os componentes e
// modificadores do @expo/ui existem lá como globais; o import abaixo é só para os tipos.
import {
  HStack, Image, ProgressView, Spacer, Text, VStack,
} from '@expo/ui/swift-ui'
import {
  activityBackgroundTint, bold, font, foregroundStyle, frame, lineLimit, monospacedDigit, padding, tint,
} from '@expo/ui/swift-ui/modifiers'
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets'

export type RestActivityProps = {
  /** início e fim do descanso, em milissegundos (as datas viajam como JSON) */
  startedAt: number
  endsAt: number
  /** exercício da próxima série */
  title: string
  /** ex.: "Série 3 de 4 · 60 kg × 8" */
  next: string
  /** cor de destaque do app */
  accent: string
}

function RestActivity(p: RestActivityProps, env: LiveActivityEnvironment) {
  'widget'
  const range = { lower: new Date(p.startedAt), upper: new Date(p.endsAt) }
  const over = !!env.isStale || Date.now() >= p.endsAt
  const dim = 'rgba(235,235,245,0.6)'

  const clock = (size: number) =>
    over
      ? <Text modifiers={[font({ size, weight: 'bold', design: 'rounded' }), foregroundStyle(p.accent)]}>Bora!</Text>
      : <Text timerInterval={range} countsDown
          modifiers={[font({ size, weight: 'bold', design: 'rounded' }), monospacedDigit(), foregroundStyle(p.accent)]} />

  return {
    banner: (
      <VStack alignment="leading" spacing={10} modifiers={[padding({ all: 16 }), activityBackgroundTint('#111113')]}>
        <HStack spacing={12}>
          <VStack alignment="leading" spacing={3}>
            <HStack spacing={5}>
              <Image systemName={over ? 'checkmark.circle.fill' : 'timer'} size={13} color={p.accent} />
              <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle(p.accent)]}>
                {over ? 'DESCANSO ACABOU' : 'DESCANSO'}
              </Text>
            </HStack>
            <Text modifiers={[font({ size: 17, weight: 'bold' }), foregroundStyle('#ffffff'), lineLimit(1)]}>{p.title}</Text>
            <Text modifiers={[font({ size: 14 }), foregroundStyle(dim), lineLimit(1)]}>
              {over ? 'Próxima: ' + p.next : p.next}
            </Text>
          </VStack>
          <Spacer />
          {clock(36)}
        </HStack>
        {over ? null : <ProgressView timerInterval={range} countsDown modifiers={[tint(p.accent)]} />}
      </VStack>
    ),
    compactLeading: <Image systemName="timer" color={p.accent} />,
    compactTrailing: over
      ? <Image systemName="checkmark" color={p.accent} />
      : <Text timerInterval={range} countsDown
          modifiers={[monospacedDigit(), foregroundStyle(p.accent), frame({ width: 44 })]} />,
    minimal: <Image systemName={over ? 'checkmark' : 'timer'} color={p.accent} />,
    expandedLeading: (
      <VStack alignment="leading" spacing={2} modifiers={[padding({ leading: 4 })]}>
        <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle(p.accent)]}>{over ? 'ACABOU' : 'DESCANSO'}</Text>
        <Text modifiers={[font({ size: 15 }), bold(), foregroundStyle('#ffffff'), lineLimit(1)]}>{p.title}</Text>
      </VStack>
    ),
    expandedTrailing: clock(30),
    expandedBottom: (
      <VStack alignment="leading" spacing={8}>
        <Text modifiers={[font({ size: 14 }), foregroundStyle(dim), lineLimit(1)]}>{p.next}</Text>
        {over ? null : <ProgressView timerInterval={range} countsDown modifiers={[tint(p.accent)]} />}
      </VStack>
    ),
  }
}

export default createLiveActivity<RestActivityProps>('RestTimer', RestActivity)
