import type { ReactNode } from 'react'
import { css, cx } from 'styled-system/css'
import { Chip, focusRing, labelText } from './ui'

export type SetupStep = 'set' | 'subset' | 'learning' | 'ready'

export type StepOption = { value: string; label?: string; count?: number; picture?: ReactNode; spoken?: string }

export type StepDefinition = { id: Exclude<SetupStep, 'ready'>; label: string; title: string; value: string; options: StepOption[] }

function Chosen({ option, fallback }: { option: StepOption | undefined; fallback: string }) {
  const label = option?.label ?? fallback
  return label ? <span className={css({ fontWeight: 'semibold' })}>{label}</span> : <span>{option?.picture}</span>
}

export function SetupSteps({ steps, step, onStep, onChoose, children }: {
  steps: StepDefinition[]
  step: SetupStep
  onStep: (step: SetupStep) => void
  onChoose: (step: StepDefinition['id'], value: string) => void
  children?: ReactNode
}) {
  const open = steps.find((entry) => entry.id === step)
  return (
    <div className={css({ display: 'flex', flexDirection: 'column', gap: '5' })}>
      <nav aria-label="Setup" className={css({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '2' })}>
        {steps.map((entry) => (
          <button
            key={entry.id}
            type="button"
            aria-current={step === entry.id ? 'step' : undefined}
            onClick={() => onStep(step === entry.id ? 'ready' : entry.id)}
            className={cx(
              css({
                display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: '0', minH: '60px', minW: '8rem', px: '4', borderRadius: 'sticker',
                bg: 'container', color: 'ink', cursor: 'pointer', fontSize: 'md', borderWidth: '3px', borderColor: 'transparent',
                _hover: { borderColor: 'outline' },
                '&[aria-current=step]': { borderColor: 'ink' }
              }),
              focusRing
            )}
          >
            <span className={labelText}>{entry.label}</span>{' '}
            <Chosen option={entry.options.find((option) => option.value === entry.value)} fallback={entry.value} />
          </button>
        ))}
      </nav>
      {open ? (
        <section aria-label={open.title} className={css({ display: 'flex', flexDirection: 'column', gap: '3' })}>
          <h2 className={css({ fontSize: 'lg', fontWeight: 'semibold' })}>{open.title}</h2>
          <div className={css({ display: 'flex', flexWrap: 'wrap', gap: '2' })}>
            {open.options.map((option) => (
              <Chip key={option.value} active={option.value === open.value} count={option.count} aria-label={option.spoken} className={option.picture ? css({ flexDirection: 'column', gap: '1', py: '2', px: '3', minW: '96px' }) : undefined} onClick={() => onChoose(open.id, option.value)}>
                {option.picture}{option.label ?? option.value}
              </Chip>
            ))}
          </div>
        </section>
      ) : children}
    </div>
  )
}
