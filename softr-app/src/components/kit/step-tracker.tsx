import { Check, CircleDashed, Pause, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactElement } from 'react'
import { Badge } from '#/components/ui/badge.tsx'
import {
  Progress,
  ProgressIndicator,
  ProgressTrack,
} from '#/components/ui/progress.tsx'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '#/components/ui/tooltip.tsx'
import { cn } from '#/lib/utils.ts'

/**
 * A status that moves through fixed steps in order, shown as how far along the record is.
 *
 * `StatusBadge` stays the way to show a status. Reach for this one only when the user asks to see
 * steps, or when the status is stages a record moves through towards an outcome, such as an
 * application's Applied, Interview, Offer. A work state such as To do, In progress, Done stays a badge.
 *
 * `compact` fits a table cell or a board card, `standard` a list card, `expanded` a record's page.
 * List every choice in `steps` or `exceptions`: any other value shows as a plain grey badge.
 */
export function StepTracker({
  label,
  value,
  steps,
  exceptions = [],
  lastStepIsDone = true,
  variant = 'standard',
  labels,
  className,
}: {
  /** The field's name, read out by screen readers. */
  label: string
  value: string | null | undefined
  /** The flow's values, in order. Write the order out: a field's choice order can change for other reasons. */
  steps: Array<string>
  /** Values off the flow, such as "Rejected" or "On hold". */
  exceptions?: Array<StepException>
  /** True when reaching the last step means the whole flow is done. */
  lastStepIsDone?: boolean
  variant?: 'compact' | 'standard' | 'expanded'
  /** The tracker's own words, for an app in another language. */
  labels?: Partial<StepTrackerLabels>
  className?: string
}) {
  const text = { ...DEFAULT_LABELS, ...labels }
  const tracker = track(value, steps, exceptions, lastStepIsDone)
  if (tracker.kind === 'fallback') {
    return (
      <Badge data-kit="step-tracker" variant="secondary" className={className}>
        {tracker.label}
      </Badge>
    )
  }
  const props = { tracker, label, text, className }
  if (variant === 'expanded') return <Expanded {...props} />
  const Variant = variant === 'compact' ? Compact : Standard
  return (
    <Tooltip>
      <TooltipTrigger delay={300} render={<Variant {...props} />} />
      <TooltipContent>
        <StepList tracker={tracker} />
      </TooltipContent>
    </Tooltip>
  )
}

export type StepException = {
  value: string
  /** `destructive` for an end like Rejected, `warning` for a pause like On hold, `muted` for one like Archived. */
  tone: 'destructive' | 'warning' | 'muted'
  /** The step the flow stopped at, when it is always the same one. */
  stoppedAt?: string
}

export type StepTrackerLabels = {
  notStarted: string
  complete: string
  stepCount: (total: number) => string
  stepOf: (step: number, total: number) => string
  /** The short count beside the compact bar. */
  shortStepOf: (step: number, total: number) => string
  stoppedAt: (step: string) => string
  /** What a screen reader hears before a step's name. */
  passed: string
  current: string
  upcoming: string
}

const DEFAULT_LABELS: StepTrackerLabels = {
  notStarted: 'Not started',
  complete: 'Complete',
  stepCount: (total) => `${total} steps`,
  stepOf: (step, total) => `${step} of ${total}`,
  shortStepOf: (step, total) => `${step}/${total}`,
  stoppedAt: (step) => `at ${step}`,
  passed: 'Completed',
  current: 'Current',
  upcoming: 'Upcoming',
}

type StepState = 'complete' | 'current' | 'upcoming' | 'exception'

type Step = { label: string; state: StepState }

type Tracker =
  | { kind: 'empty'; steps: Array<Step> }
  | {
      kind: 'progress'
      steps: Array<Step>
      current: number
      currentLabel: string
      done: boolean
    }
  | {
      kind: 'exception'
      steps: Array<Step>
      stoppedAt: number | null
      stoppedAtLabel: string | null
      exception: StepException
    }
  | { kind: 'fallback'; label: string }

type Shown = Exclude<Tracker, { kind: 'fallback' }>

/** `iconColor` colours the tone's icon beside text, `fill` a segment in the tone, `node` the step the flow stopped at. */
const TONES: Record<
  StepException['tone'],
  { icon: LucideIcon; iconColor: string; fill: string; node: string }
> = {
  destructive: {
    icon: X,
    iconColor: 'text-destructive',
    fill: 'bg-destructive text-background',
    node: 'bg-destructive text-background',
  },
  warning: {
    icon: Pause,
    iconColor: 'text-warning',
    fill: 'bg-warning text-background',
    // An icon on the amber fill is too faint in light mode, so the node is a ring instead.
    node: 'bg-background text-warning ring-2 ring-warning ring-inset',
  },
  muted: {
    icon: CircleDashed,
    iconColor: 'text-muted-foreground',
    fill: 'bg-muted-foreground text-background',
    node: 'bg-muted-foreground text-background',
  },
}

/** A step passed before the flow stopped is grey, so only the exception carries colour. */
const HALTED = 'bg-muted-foreground text-background'

const MOTION = 'transition-colors motion-reduce:transition-none'

/** A value in both lists counts as a step. */
function track(
  value: string | null | undefined,
  labels: Array<string>,
  exceptions: Array<StepException>,
  lastStepIsDone: boolean,
): Tracker {
  const steps = (state: (index: number) => StepState): Array<Step> =>
    labels.map((label, index) => ({ label, state: state(index) }))
  if (value === null || value === undefined || value === '')
    return { kind: 'empty', steps: steps(() => 'upcoming') }
  const current = labels.indexOf(value)
  if (current !== -1) {
    const done = lastStepIsDone && current === labels.length - 1
    return {
      kind: 'progress',
      current,
      currentLabel: value,
      done,
      steps: steps((index) =>
        done || index < current
          ? 'complete'
          : index === current
            ? 'current'
            : 'upcoming',
      ),
    }
  }
  const exception = exceptions.find((candidate) => candidate.value === value)
  if (exception === undefined) return { kind: 'fallback', label: value }
  const at =
    exception.stoppedAt === undefined ? -1 : labels.indexOf(exception.stoppedAt)
  const stoppedAt = at === -1 ? null : at
  return {
    kind: 'exception',
    exception,
    stoppedAt,
    stoppedAtLabel: stoppedAt === null ? null : (exception.stoppedAt ?? null),
    steps: steps((index) =>
      stoppedAt === null || index > stoppedAt
        ? 'upcoming'
        : index < stoppedAt
          ? 'complete'
          : 'exception',
    ),
  }
}

/** The whole state in one line, for screen readers, since the drawing is hidden from them. */
function spoken(tracker: Shown, label: string, text: StepTrackerLabels) {
  const total = tracker.steps.length
  switch (tracker.kind) {
    case 'empty':
      return `${label}: ${text.notStarted}, ${text.stepCount(total)}`
    case 'progress':
      return tracker.done
        ? `${label}: ${tracker.currentLabel}, ${text.complete}`
        : `${label}: ${tracker.currentLabel}, ${text.stepOf(tracker.current + 1, total)}`
    case 'exception':
      return tracker.stoppedAtLabel === null
        ? `${label}: ${tracker.exception.value}`
        : `${label}: ${tracker.exception.value}, ${text.stoppedAt(tracker.stoppedAtLabel)}`
  }
}

/** True for a step drawn in colour: passed, where the record is, or where the flow stopped. */
const reached = (step: Step | undefined) =>
  step !== undefined && step.state !== 'upcoming'

/** The fill of a reached segment or line: the primary colour, or grey once the flow stopped. */
const reachedFill = (tracker: Shown) =>
  tracker.kind === 'exception' ? HALTED : 'bg-primary'

type VariantProps = {
  tracker: Shown
  label: string
  text: StepTrackerLabels
  className?: string | undefined
}

/** A short bar, the current step and how many steps there are, on one line. */
function Compact({
  tracker,
  label,
  text,
  className,
  ...trigger
}: VariantProps) {
  const total = tracker.steps.length
  const filled =
    tracker.kind === 'progress'
      ? tracker.done
        ? total
        : tracker.current + 1
      : tracker.kind === 'exception' && tracker.stoppedAt !== null
        ? tracker.stoppedAt + 1
        : 0
  return (
    <span
      {...trigger}
      data-kit="step-tracker"
      role="group"
      className={cn(
        'inline-flex max-w-full min-w-0 items-center gap-2 align-middle',
        className,
      )}
    >
      <span className="sr-only">{spoken(tracker, label, text)}</span>
      {/* Past ten steps a segment is too thin to read, so the bar fills instead. */}
      {total > 10 ? (
        <Progress
          aria-hidden
          value={(filled / total) * 100}
          className="w-16 shrink-0"
        >
          <ProgressTrack>
            <ProgressIndicator
              className={cn(
                'motion-reduce:transition-none',
                tracker.kind === 'exception' && HALTED,
              )}
            />
          </ProgressTrack>
        </Progress>
      ) : (
        <span aria-hidden className="flex w-16 shrink-0 gap-0.5">
          {tracker.steps.map((step, index) => (
            <span
              key={index}
              className={cn(
                'h-1 flex-1 rounded-full bg-muted',
                MOTION,
                reached(step) && reachedFill(tracker),
                step.state === 'exception' &&
                  tracker.kind === 'exception' &&
                  TONES[tracker.exception.tone].fill,
              )}
            />
          ))}
        </span>
      )}
      <span
        aria-hidden
        className="flex min-w-0 items-center gap-1 text-xs font-medium"
      >
        <Headline tracker={tracker} text={text} />
      </span>
      {tracker.kind === 'progress' && (
        <span
          aria-hidden
          dir="auto"
          className="shrink-0 text-xs text-muted-foreground tabular-nums"
        >
          {text.shortStepOf(filled, total)}
        </span>
      )}
    </span>
  )
}

/** The current step and its place on one line, the steps as dots under it. */
function Standard({
  tracker,
  label,
  text,
  className,
  ...trigger
}: VariantProps) {
  const total = tracker.steps.length
  const noStop = tracker.kind === 'exception' && tracker.stoppedAt === null
  const meta =
    tracker.kind === 'empty'
      ? text.stepCount(total)
      : tracker.kind === 'progress'
        ? tracker.done
          ? text.complete
          : text.stepOf(tracker.current + 1, total)
        : tracker.stoppedAtLabel === null
          ? null
          : text.stoppedAt(tracker.stoppedAtLabel)
  const slots = shownSlots(tracker)
  return (
    <div
      {...trigger}
      data-kit="step-tracker"
      role="group"
      className={cn('w-full min-w-0', className)}
    >
      <span className="sr-only">{spoken(tracker, label, text)}</span>
      <div
        aria-hidden
        className="flex min-w-0 items-baseline justify-between gap-2"
      >
        {tracker.kind === 'exception' ? (
          <ExceptionBadge exception={tracker.exception} />
        ) : (
          <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium">
            <Headline tracker={tracker} text={text} />
          </span>
        )}
        {meta !== null && (
          <span
            dir="auto"
            className="min-w-0 truncate text-xs text-muted-foreground tabular-nums"
          >
            {meta}
          </span>
        )}
      </div>
      {total > 0 && (
        <div aria-hidden className="mt-1.5 flex items-center">
          {slots.map((slot, index) => {
            const step = slot === 'gap' ? undefined : tracker.steps[slot]
            // A line is coloured up to the step it leads into, or up to the step after a gap.
            const next = slots[index + 1]
            const lineOn =
              reached(step) ||
              (slot === 'gap' &&
                next !== undefined &&
                next !== 'gap' &&
                reached(tracker.steps[next]))
            return (
              <span key={index} className="contents">
                {index > 0 && (
                  <span
                    className={cn(
                      'h-0.5 min-w-2 flex-1 rounded-full bg-border',
                      MOTION,
                      lineOn && reachedFill(tracker),
                    )}
                  />
                )}
                {step === undefined ? (
                  <span className="grid size-4 shrink-0 place-items-center text-xs leading-none text-muted-foreground">
                    …
                  </span>
                ) : (
                  <Node
                    tracker={tracker}
                    step={step}
                    dashed={noStop}
                    className="size-4 [&>svg]:size-2.5"
                    dot="size-1.5"
                  />
                )}
              </span>
            )
          })}
        </div>
      )}
    </div>
  )
}

/** Every step with its name, side by side when there is room, one per line otherwise. */
function Expanded({ tracker, label, text, className }: VariantProps) {
  const noStop = tracker.kind === 'exception' && tracker.stoppedAt === null
  // Past six steps the names get too narrow to sit side by side, so the steps stack.
  const sideBySide = tracker.steps.length <= 6
  const lineFill = reachedFill(tracker)
  const tone =
    tracker.kind === 'exception' ? TONES[tracker.exception.tone] : undefined
  const stateText: Record<StepState, string> = {
    complete: text.passed,
    current: text.current,
    upcoming: text.upcoming,
    exception: tracker.kind === 'exception' ? tracker.exception.value : '',
  }
  return (
    <div
      data-kit="step-tracker"
      className={cn('@container w-full min-w-0', className)}
    >
      {(tracker.kind === 'empty' || noStop) && (
        <div className="mb-3">
          {tracker.kind === 'exception' ? (
            <ExceptionBadge exception={tracker.exception} />
          ) : (
            <Badge variant="outline">{text.notStarted}</Badge>
          )}
        </div>
      )}
      <ol
        aria-label={label}
        className={cn('flex flex-col', sideBySide && '@min-[480px]:flex-row')}
      >
        {tracker.steps.map((step, index) => {
          const last = index === tracker.steps.length - 1
          // Passed and current steps read strong while the flow runs; once it stopped, only the exception does.
          const strong =
            tracker.kind !== 'exception' &&
            (step.state === 'complete' || step.state === 'current')
          return (
            <li
              key={index}
              aria-current={step.state === 'current' ? 'step' : undefined}
              className={cn(
                'relative flex items-start gap-3',
                !last && 'pb-4',
                sideBySide &&
                  '@min-[480px]:flex-1 @min-[480px]:flex-col @min-[480px]:items-center @min-[480px]:gap-2 @min-[480px]:pb-0 @min-[480px]:text-center',
              )}
            >
              {/* The lines are placed for the size-6 node: its centre sits 3 units in, its edge plus a gap 4 units out. */}
              {!last && (
                <span
                  aria-hidden
                  className={cn(
                    'absolute start-2.75 top-6.5 bottom-0.5 w-0.5 rounded-full bg-border',
                    MOTION,
                    reached(tracker.steps[index + 1]) && lineFill,
                    sideBySide && '@min-[480px]:hidden',
                  )}
                />
              )}
              {sideBySide && index > 0 && (
                <span
                  aria-hidden
                  className={cn(
                    'absolute start-[calc(-50%+--spacing(4))] end-[calc(50%+--spacing(4))] top-2.75 hidden h-0.5 rounded-full bg-border @min-[480px]:block',
                    MOTION,
                    reached(step) && lineFill,
                  )}
                />
              )}
              <Node
                tracker={tracker}
                step={step}
                dashed={noStop}
                className="relative size-6 text-xs font-semibold [&>svg]:size-3.5"
                number={index + 1}
              />
              <span
                className={cn(
                  'min-w-0 pt-0.5 text-sm',
                  sideBySide &&
                    '@min-[480px]:line-clamp-2 @min-[480px]:max-w-28 @min-[480px]:pt-0 @min-[480px]:text-xs',
                )}
              >
                {step.state === 'exception' &&
                  tracker.kind === 'exception' &&
                  tone !== undefined && (
                    <span
                      aria-hidden
                      className="flex items-center gap-1 text-xs font-semibold @min-[480px]:justify-center"
                    >
                      <tone.icon
                        className={cn('size-3 shrink-0', tone.iconColor)}
                      />
                      <span dir="auto">{tracker.exception.value}</span>
                    </span>
                  )}
                <span className="sr-only">{`${stateText[step.state]}: `}</span>
                <span
                  dir="auto"
                  className={cn(
                    step.state === 'current' && 'font-medium',
                    !strong && 'text-muted-foreground',
                  )}
                >
                  {step.label}
                </span>
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** One step's circle. A passed step shows a check, an exception its icon, any other step its number when given. */
function Node({
  tracker,
  step,
  dashed,
  className,
  dot,
  number,
}: {
  tracker: Shown
  step: Step
  dashed: boolean
  className: string
  /** The size of the dot inside the current step, when it shows a dot instead of a number. */
  dot?: string
  number?: number
}) {
  const tone =
    tracker.kind === 'exception' ? TONES[tracker.exception.tone] : undefined
  const Icon = tone?.icon
  const look = dashed
    ? 'border border-dashed border-muted-foreground bg-background text-muted-foreground'
    : step.state === 'complete'
      ? tracker.kind === 'exception'
        ? HALTED
        : 'bg-primary text-primary-foreground'
      : step.state === 'exception'
        ? tone?.node
        : step.state === 'current'
          ? 'bg-background text-primary ring-2 ring-primary ring-inset'
          : 'border border-muted-foreground bg-background text-muted-foreground'
  return (
    <span
      aria-hidden
      className={cn(
        'grid shrink-0 place-items-center rounded-full',
        MOTION,
        look,
        className,
      )}
    >
      {dashed ? (
        number
      ) : step.state === 'complete' ? (
        <Check strokeWidth={3} />
      ) : step.state === 'exception' && Icon !== undefined ? (
        <Icon strokeWidth={3} />
      ) : step.state === 'current' && dot !== undefined ? (
        <span className={cn('rounded-full bg-primary', dot)} />
      ) : (
        number
      )}
    </span>
  )
}

/** The current step's name, with a check once the flow is done, or the exception with its icon. */
function Headline({
  tracker,
  text,
}: {
  tracker: Shown
  text: StepTrackerLabels
}): ReactElement {
  if (tracker.kind === 'empty')
    return (
      <span className="truncate font-normal text-muted-foreground">
        {text.notStarted}
      </span>
    )
  if (tracker.kind === 'exception') {
    const tone = TONES[tracker.exception.tone]
    return (
      <>
        <tone.icon className={cn('size-3 shrink-0', tone.iconColor)} />
        <span dir="auto" className="truncate">
          {tracker.exception.value}
        </span>
      </>
    )
  }
  return (
    <>
      {tracker.done && <Check className="size-3.5 shrink-0 text-primary" />}
      <span dir="auto" className="truncate">
        {tracker.currentLabel}
      </span>
    </>
  )
}

function ExceptionBadge({ exception }: { exception: StepException }) {
  const tone = TONES[exception.tone]
  return (
    <Badge
      variant={exception.tone === 'destructive' ? 'destructive' : 'outline'}
      className="max-w-full"
    >
      <tone.icon className={tone.iconColor} />
      <span dir="auto" className="truncate">
        {exception.value}
      </span>
    </Badge>
  )
}

/** Every step and where it stands, in the tooltip of the shorter trackers. */
function StepList({ tracker }: { tracker: Shown }) {
  return (
    <div className="flex flex-col gap-1.5 py-0.5">
      {tracker.kind === 'exception' && (
        <span className="font-semibold">{tracker.exception.value}</span>
      )}
      <ol className="flex flex-col gap-1">
        {tracker.steps.map((step, index) => (
          <li key={index} className="flex items-center gap-2">
            <span
              className={cn(
                'grid size-3 shrink-0 place-items-center rounded-full',
                step.state === 'complete' && 'bg-background text-foreground',
                step.state === 'current' && 'ring-2 ring-background ring-inset',
                step.state === 'upcoming' &&
                  'ring-1 ring-background ring-inset',
                step.state === 'exception' &&
                  tracker.kind === 'exception' &&
                  TONES[tracker.exception.tone].fill,
              )}
            >
              {step.state === 'complete' && (
                <Check strokeWidth={3} className="size-2" />
              )}
            </span>
            <span
              dir="auto"
              className={cn(step.state === 'current' && 'font-semibold')}
            >
              {step.label}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

/** The step indexes the dots show, with a gap for steps left out. Past seven steps it keeps the ends and the steps around the current one. */
function shownSlots(tracker: Shown): Array<number | 'gap'> {
  const total = tracker.steps.length
  const all = tracker.steps.map((_, index) => index)
  if (total <= 7) return all
  const focus =
    tracker.kind === 'progress'
      ? tracker.current
      : tracker.kind === 'exception' && tracker.stoppedAt !== null
        ? tracker.stoppedAt
        : 0
  const kept = new Set([0, focus - 1, focus, focus + 1, total - 1])
  if (focus <= 1) kept.add(2)
  if (focus >= total - 2) kept.add(total - 3)
  const slots: Array<number | 'gap'> = []
  for (const index of all.filter((candidate) => kept.has(candidate))) {
    const previous = slots.at(-1)
    if (typeof previous === 'number' && index - previous > 1) slots.push('gap')
    slots.push(index)
  }
  return slots
}
