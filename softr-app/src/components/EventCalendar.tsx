import FullCalendar, { useCalendarController } from '@fullcalendar/react'
import type {
  CalendarController,
  CalendarOptions,
  DayCellInfo,
} from '@fullcalendar/react'
import '@fullcalendar/react/skeleton.css'
import dayGridPlugin from '@fullcalendar/react/daygrid'
import interactionPlugin from '@fullcalendar/react/interaction'
import listPlugin from '@fullcalendar/react/list'
import multiMonthPlugin from '@fullcalendar/react/multimonth'
import timeGridPlugin from '@fullcalendar/react/timegrid'
import {
  CalendarCheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ListIcon,
  PlusIcon,
  XIcon,
} from 'lucide-react'
import type { ReactElement } from 'react'
import { useFormatting } from '@softr/sdk'
import { Button } from '#/components/ui/button.tsx'
import { Card } from '#/components/ui/card.tsx'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu.tsx'
import { weekStartOf } from '#/components/kit/calendar-dates.ts'
import { cn } from '#/lib/utils.ts'

export function EventCalendarPrevIcon() {
  return <ChevronLeftIcon className="[[dir=rtl]_&]:rotate-180" />
}

export function EventCalendarNextIcon() {
  return <ChevronRightIcon className="[[dir=rtl]_&]:rotate-180" />
}

const hoverIconClassName =
  'text-muted-foreground group-hover:text-foreground group-focus-visible:text-foreground'

export function EventCalendarCloseIcon() {
  return <XIcon className={`size-5 ${hoverIconClassName}`} />
}

const xxsTextClass = 'text-[0.6875rem]/[1.090909]'

const blockPointerResizerClass = 'absolute hidden group-hover:block'
const rowPointerResizerClass = `${blockPointerResizerClass} inset-y-0 w-2`
const columnPointerResizerClass = `${blockPointerResizerClass} inset-x-0 h-2`

const blockTouchResizerClass =
  'absolute size-2 border border-(--fc-event-color) bg-card rounded-full'
const rowTouchResizerClass = `${blockTouchResizerClass} top-1/2 -mt-1`
const columnTouchResizerClass = `${blockTouchResizerClass} left-1/2 -ml-1`

/**
 * A background event's title. In a month or year cell it starts under the date row, whose badge and
 * margins take 8 units, 5 in a narrow cell. Elsewhere no date row sits above it.
 */
const getBackgroundEventTitleClass =
  (underDateRow: boolean) => (info: { isNarrow: boolean }) =>
    cn(
      'text-muted-foreground',
      info.isNarrow
        ? ['px-1 pb-0.5', underDateRow ? 'pt-5' : 'pt-0.5', xxsTextClass]
        : ['px-1.5 pb-1 text-xs', underDateRow ? 'pt-8' : 'pt-1'],
    )

/**
 * A tint of the event's colour, with text in the same hue. Each takes a fixed lightness, so any event
 * colour reads in both palettes. `--event-fill` is the fill of the moment, hover and press included, so
 * the continuation arrows inside the event follow it.
 */
const eventTintClass = cn(
  '[--event-bg:oklch(from_var(--fc-event-color)_0.94_calc(c*0.4)_h)] [--event-fg:oklch(from_var(--fc-event-color)_0.4_c_h)]',
  'dark:[--event-bg:oklch(from_var(--fc-event-color)_0.32_calc(c*0.5)_h)] dark:[--event-fg:oklch(from_var(--fc-event-color)_0.88_calc(c*0.6)_h)]',
  '[--event-fill:var(--event-bg)] hover:[--event-fill:color-mix(in_oklab,var(--event-bg),var(--event-fg)_8%)] bg-(--event-fill)',
)
const eventTintPressClass =
  'active:[--event-fill:color-mix(in_oklab,var(--event-bg),var(--event-fg)_15%)]'

const shortDayTitleFormat = { year: 'numeric', month: 'short', day: 'numeric' } as const

const tallDayCellBottomClass = 'min-h-4'
const getShortDayCellBottomClass = (info: DayCellInfo) =>
  cn(!info.isNarrow && 'min-h-px')

const dayRowCommonClasses: CalendarOptions = {
  /* Day Row > List-Item Event
  ----------------------------------------------------------------------------------------------- */

  listItemEventClass: (info) =>
    cn('mb-px p-px rounded-sm', info.isNarrow ? 'mx-px' : 'mx-0.5'),
  listItemEventBeforeClass: (info) =>
    cn('border-4', info.isNarrow ? 'ms-1' : 'ms-1.5'),
  listItemEventInnerClass: (info) =>
    info.isNarrow ? `py-px ${xxsTextClass}` : 'py-0.5 text-xs',
  listItemEventTimeClass: (info) =>
    cn(
      info.isNarrow ? 'ps-1' : 'ps-1.5',
      'whitespace-nowrap overflow-hidden shrink-1',
    ),
  listItemEventTitleClass: (info) =>
    cn(
      info.isNarrow ? 'px-1' : 'px-1.5',
      'font-medium whitespace-nowrap overflow-hidden text-ellipsis shrink-100',
    ),

  /* Day Row > Row Event
  ----------------------------------------------------------------------------------------------- */

  rowEventClass: (info) => cn(info.isStart && 'ms-px', info.isEnd && 'me-px'),
  rowEventInnerClass: (info) => cn(info.isNarrow ? 'py-px' : 'py-0.5'),

  /* Day Row > More-Link
  ----------------------------------------------------------------------------------------------- */

  rowMoreLinkClass: (info) =>
    cn(
      'mb-px p-px rounded-sm hover:bg-accent',
      info.isNarrow ? 'mx-px' : 'mx-0.5',
    ),
  // The weight and colour of an event title, so the link reads as part of the day's list.
  rowMoreLinkInnerClass: (info) =>
    cn(
      'font-medium text-foreground',
      info.isNarrow ? `px-1 py-px ${xxsTextClass}` : 'px-1.5 py-0.5 text-xs',
    ),
}

export type EventCalendarViewProps = CalendarOptions &
  Required<Pick<CalendarOptions, 'popoverCloseContent'>> // ensure callers define icons

export function EventCalendarViews({
  views: userViews,
  ...restOptions
}: EventCalendarViewProps) {
  // A click or a drag on an empty day adds an entry, so the day reads as something to press.
  // A day lights up only when the pointer is on the day itself. An event drawn inside it, such as one
  // spanning from it across the week, is not the day.
  const pressableDayClass =
    restOptions.selectable === true &&
    'cursor-pointer hover:not-has-[.calendar-event:hover]:bg-muted dark:hover:not-has-[.calendar-event:hover]:bg-muted/50'

  return (
    <FullCalendar
      /* Abstract Event
      ----------------------------------------------------------------------------------------- */

      eventShortHeight={50}
      eventColor="var(--primary)"
      eventContrastColor="var(--primary-foreground)"
      eventClass={(info) =>
        cn(
          // Marks an event for the day it sits in, so the day does not light up under it.
          'calendar-event',
          info.isSelected
            ? ['outline-3', info.isDragging ? 'shadow-lg' : 'shadow-md']
            : 'focus-visible:outline-3',
          'outline-ring/50',
        )
      }

      /* Background Event
      ----------------------------------------------------------------------------------------- */

      backgroundEventColor="var(--muted)"
      backgroundEventClass="not-print:bg-(--fc-event-color) print:border-1 print:border-(--fc-event-color)"
      backgroundEventTitleClass={getBackgroundEventTitleClass(false)}

      /* List-Item Event
      ----------------------------------------------------------------------------------------- */

      listItemEventClass={(info) =>
        cn('items-center', info.isSelected ? 'bg-accent' : 'hover:bg-accent')
      }
      listItemEventBeforeClass="rounded-full border-(--fc-event-color)"
      listItemEventInnerClass="flex flex-row items-center"

      /* Block Event
      ----------------------------------------------------------------------------------------- */

      blockEventClass={(info) =>
        cn(
          'group relative border-transparent print:border-(--fc-event-color) print:bg-white',
          eventTintClass,
          info.isInteractive && eventTintPressClass,
          !info.isSelected && info.isDragging && 'opacity-75',
        )
      }
      blockEventInnerClass="text-(--event-fg) print:text-black"
      blockEventTimeClass="whitespace-nowrap overflow-hidden"
      blockEventTitleClass="whitespace-nowrap overflow-hidden text-ellipsis"

      /* Row Event
      ----------------------------------------------------------------------------------------- */

      rowEventClass={(info) =>
        cn(
          'mb-px border-y',
          info.isStart ? 'border-s rounded-s-[5px]' : !info.isNarrow && 'ms-2',
          info.isEnd ? 'border-e rounded-e-[5px]' : !info.isNarrow && 'me-2',
        )
      }
      rowEventBeforeClass={(info) =>
        info.isStartResizable
          ? cn(
              info.isSelected ? rowTouchResizerClass : rowPointerResizerClass,
              '-start-1',
            )
          : !info.isStart && !info.isNarrow
            ? 'absolute -start-1.5 w-1.5 top-px bottom-px'
            : ''
      }
      rowEventBeforeContent={
        (info) =>
          !info.isStart && !info.isNarrow ? (
            filledRightTriangle(
              'size-full rotate-180 [[dir=rtl]_&]:rotate-0 text-(--event-fill)',
            )
          ) : (
            <></>
          ) // HACK for React vdom
      }
      rowEventAfterClass={(info) =>
        info.isEndResizable
          ? cn(
              info.isSelected ? rowTouchResizerClass : rowPointerResizerClass,
              '-end-1',
            )
          : !info.isEnd && !info.isNarrow
            ? 'absolute -end-1.5 w-1.5 top-px bottom-px'
            : ''
      }
      rowEventAfterContent={
        (info) =>
          !info.isEnd && !info.isNarrow ? (
            filledRightTriangle(
              'size-full [[dir=rtl]_&]:rotate-180 text-(--event-fill)',
            )
          ) : (
            <></>
          ) // HACK for React vdom
      }
      rowEventInnerClass={(info) =>
        cn(
          'flex flex-row items-center',
          info.isNarrow ? xxsTextClass : 'text-xs',
        )
      }
      rowEventTimeClass={(info) =>
        cn('shrink-1', info.isNarrow ? 'ps-1' : 'ps-1.5')
      }
      rowEventTitleClass={(info) =>
        cn('font-medium shrink-100', info.isNarrow ? 'px-1' : 'px-1.5')
      }

      /* Column Event
      ----------------------------------------------------------------------------------------- */

      columnEventTitleSticky={false}
      columnEventClass={(info) =>
        cn(
          'border-x ring ring-background',
          // A short event is one line high, so it takes a slightly smaller radius.
          info.isStart && ['border-t', info.isShort ? 'rounded-t-[5px]' : 'rounded-t-[6px]'],
          info.isEnd && ['mb-px border-b', info.isShort ? 'rounded-b-[5px]' : 'rounded-b-[6px]'],
        )
      }
      columnEventBeforeClass={(info) =>
        cn(
          info.isStartResizable && [
            info.isSelected
              ? columnTouchResizerClass
              : columnPointerResizerClass,
            '-top-1',
          ],
        )
      }
      columnEventAfterClass={(info) =>
        cn(
          info.isEndResizable && [
            info.isSelected
              ? columnTouchResizerClass
              : columnPointerResizerClass,
            '-bottom-1',
          ],
        )
      }
      columnEventInnerClass={(info) =>
        cn(
          'flex',
          info.isShort
            ? 'flex-row items-center px-1.5 py-0.5 gap-1'
            : [
                'flex-col gap-0.5',
                info.isNarrow ? 'px-1 py-0.5' : 'px-2 py-1.5',
              ],
          info.isShort || info.isNarrow ? xxsTextClass : 'text-xs',
        )
      }
      columnEventTimeClass="order-1 shrink-100"
      columnEventTitleClass="font-medium shrink-1"

      /* More-Link
      ----------------------------------------------------------------------------------------- */

      moreLinkClass="focus-visible:outline-3 outline-ring/50"
      moreLinkInnerClass="whitespace-nowrap overflow-hidden"
      // A slim block on the column's right edge, as tall as the slot, in the entries' colour and corners.
      // It shows a "+" alone: its "+N more" stays for screen readers. Its tap area reaches past it, so a
      // finger finds it on a phone. The all-day row keeps "+N more".
      columnMoreLinkClass="mb-px w-6 rounded-sm bg-primary text-primary-foreground font-semibold ring-2 ring-background hover:bg-primary/85 relative after:absolute after:inset-y-0 after:-inset-x-2.5 after:content-[''] print:bg-white print:text-foreground print:border print:border-black"
      columnMoreLinkInnerClass="flex h-full items-center justify-center text-[0px] before:text-sm before:content-['+']"

      /* Day Header
      ----------------------------------------------------------------------------------------- */

      dayHeaderAlign="center"
      dayHeaderClass={(info) =>
        cn(
          'justify-center',
          info.isMajor && 'border border-border',
          info.isDisabled && !info.inPopover && 'bg-muted',
        )
      }
      dayHeaderInnerClass="group mt-2 mx-2 flex flex-col items-center outline-none"
      dayHeaderContent={(info) => (
        <>
          {info.weekdayText && (
            <div className="text-xs tracking-wider uppercase text-muted-foreground">
              {info.weekdayText}
            </div>
          )}
          {info.dayNumberText && (
            <div
              className={cn(
                'm-0.5 rounded-full flex flex-row items-center justify-center',
                // A circle at least, and a pill when a theme's type scale makes the number wider than it.
                info.isNarrow ? 'h-7 min-w-7 px-1 text-base' : 'h-8 min-w-8 px-1 text-lg',
                info.isToday
                  ? [
                      'bg-primary text-primary-foreground',
                      info.hasNavLink && 'group-hover:bg-primary/80',
                    ]
                  : info.hasNavLink && 'group-hover:bg-accent',
                info.hasNavLink &&
                  'group-focus-visible:outline-3 outline-ring/50',
              )}
            >
              {info.dayNumberText}
            </div>
          )}
        </>
      )}

      /* Day Cell
      ----------------------------------------------------------------------------------------- */

      dayCellClass={(info) =>
        cn(
          'border',
          info.isMajor && 'border-border',
          info.isDisabled && 'bg-muted',
          !info.isDisabled && !info.inPopover && pressableDayClass,
        )
      }
      dayCellTopClass={(info) =>
        cn(
          'flex flex-row justify-center',
          info.isNarrow ? 'min-h-px' : 'min-h-0.5',
        )
      }
      dayCellTopInnerClass={(info) =>
        cn(
          'flex flex-row items-center justify-center whitespace-nowrap rounded-full',
          info.isNarrow ? `m-px ${xxsTextClass}` : 'm-1.5 text-sm',
          info.text === info.dayNumberText
            ? info.isNarrow
              ? 'size-4'
              : 'size-5'
            : info.isNarrow
              ? 'h-4 px-1'
              : 'h-5 px-2',
          info.isToday
            ? [
                'bg-primary text-primary-foreground',
                info.hasNavLink &&
                  'hover:bg-primary/80 focus-visible:outline-3 outline-ring/50',
              ]
            : info.hasNavLink && 'hover:bg-accent',
          info.isOther && 'text-muted-foreground',
        )
      }
      // In the popover the events stack with a small gap, as a list does. The cells of the grid keep 1px.
      dayCellInnerClass={(info) => cn(info.inPopover && 'flex flex-col gap-1 p-2.5')}

      /* Popover
      ----------------------------------------------------------------------------------------- */

      popoverFormat={{ day: 'numeric', weekday: 'short' }}
      // The same surface as the shadcn Popover, so a theme styles both the same way.
      // The popover fades in as the app's other popovers do. It has no exit animation: FullCalendar removes it at once.
      // It grows from the corner that FullCalendar pins to the day. The duration is for the animation only:
      // a transition would slide the popover in as FullCalendar sets its position.
      popoverClass="m-1 min-w-60 overflow-hidden rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 origin-top-left rtl:origin-top-right animation-duration-100 animate-in fade-in-0 zoom-in-95"
      popoverCloseClass="group absolute top-2 end-2 size-7 rounded-full items-center justify-center hover:bg-accent focus-visible:outline-3 outline-ring/50"

      /* Lane
      ----------------------------------------------------------------------------------------- */

      dayLaneClass={(info) =>
        cn(
          'border',
          info.isMajor && 'border-border',
          info.isDisabled && 'bg-muted',
          !info.isDisabled && pressableDayClass,
        )
      }
      dayLaneInnerClass={(info) =>
        info.isStack ? 'm-1' : info.isNarrow ? 'mx-px' : 'ms-0.5 me-[2.5%]'
      }
      slotLaneClass={(info) => cn('border', info.isMinor && 'border-dotted')}

      /* List Day
      ----------------------------------------------------------------------------------------- */

      listDayFormat={{ day: 'numeric' }}
      listDayAltFormat={{ month: 'short', weekday: 'short', forceCommas: true }}
      listDayClass={(info) =>
        cn(!info.isLast && 'border-b', 'flex flex-row items-start')
      }
      listDayHeaderClass="p-2 shrink-0 w-1/3 max-w-44 min-h-9 flex flex-row items-center gap-2"
      listDayHeaderInnerClass={(info) =>
        cn(
          !info.level
            ? [
                'h-9 rounded-full flex flex-row items-center text-lg',
                info.text === info.dayNumberText
                  ? 'w-9 justify-center'
                  : 'px-3',
                info.isToday
                  ? [
                      'bg-primary text-primary-foreground',
                      info.hasNavLink &&
                        'hover:bg-primary/80 focus-visible:outline-3 outline-ring/50',
                    ]
                  : info.hasNavLink && 'hover:bg-accent',
              ]
            : [
                'text-xs uppercase text-muted-foreground',
                info.hasNavLink && 'hover:underline',
              ],
        )
      }
      listDayBodyClass="grow min-w-0 py-2 gap-1"

      /* Single Month (in Multi-Month)
      ----------------------------------------------------------------------------------------- */

      singleMonthClass={(info) =>
        cn(
          info.multiMonthColumns > 1 && 'm-4',
          info.multiMonthColumns === 1 && !info.isLast && 'border-b',
        )
      }
      singleMonthHeaderClass={(info) =>
        cn(
          info.multiMonthColumns > 1
            ? 'pb-2'
            : 'py-1 border-b bg-card',
          'items-center',
        )
      }
      singleMonthHeaderInnerClass={(info) =>
        cn(
          'px-3 py-1 rounded-full text-base font-medium',
          info.hasNavLink && 'hover:bg-accent',
        )
      }

      /* Misc Table
      ----------------------------------------------------------------------------------------- */

      tableHeaderClass="bg-card"
      fillerClass={(info) =>
        cn('opacity-50 border', info.inTableHeader && 'border-transparent')
      }
      dayNarrowWidth={100}
      dayHeaderRowClass="border"
      dayRowClass="border"

      /* Misc Content
      ----------------------------------------------------------------------------------------- */

      navLinkClass="focus-visible:outline-3 outline-ring/50"
      inlineWeekNumberClass={(info) =>
        cn(
          'absolute flex flex-row items-center whitespace-nowrap bg-muted',
          info.isNarrow
            ? `top-0.5 start-0 my-px h-4 pe-1 rounded-e-full ${xxsTextClass}`
            : 'top-1.5 start-1 h-6 px-2 rounded-full text-sm',
          info.hasNavLink &&
            'hover:bg-accent focus-visible:outline-3 outline-ring/50',
        )
      }
      nonBusinessHoursClass="bg-muted"
      highlightClass="bg-primary/20"
      nowIndicatorLineClass="-m-px border-1 border-destructive"
      nowIndicatorDotClass="-m-[6px] border-6 border-destructive size-0 rounded-full"

      /* View-Specific Options
      ----------------------------------------------------------------------------------------- */

      views={{
        ...userViews,
        // Short titles, such as "Nov 2026" and "Nov 2 – 8, 2026", so the toolbar fits on a phone.
        dayGridMonth: {
          titleFormat: { year: 'numeric', month: 'short' },
          ...userViews?.dayGridMonth,
        },
        dayGrid: {
          ...dayRowCommonClasses,
          dayCellBottomClass: getShortDayCellBottomClass,
          backgroundEventTitleClass: getBackgroundEventTitleClass(true),
          ...userViews?.dayGrid,
        },
        multiMonth: {
          ...dayRowCommonClasses,
          dayCellBottomClass: getShortDayCellBottomClass,
          backgroundEventTitleClass: getBackgroundEventTitleClass(true),
          tableBodyClass: (info) =>
            cn(
              info.multiMonthColumns > 1 && 'border rounded-sm overflow-hidden',
            ),
          dayHeaderInnerClass: (info) => cn(!info.inPopover && 'mb-2'),
          dayHeaderDividerClass: (info) =>
            cn(info.multiMonthColumns === 1 && 'border-b'),
          ...userViews?.multiMonth,
        },
        timeGrid: {
          titleFormat: shortDayTitleFormat,
          ...dayRowCommonClasses,
          dayCellBottomClass: tallDayCellBottomClass,

          /* TimeGrid > Week Number Header
          ------------------------------------------------------------------------------------- */

          weekNumberHeaderClass: 'items-center justify-end',
          weekNumberHeaderInnerClass: (info) =>
            cn(
              'ms-1 my-2 flex flex-row items-center rounded-full bg-muted',
              info.options.dayMinWidth !== undefined && 'me-1',
              info.isNarrow ? 'h-5 px-1.5 text-xs' : 'h-6 px-2 text-sm',
              info.hasNavLink &&
                'hover:bg-accent focus-visible:outline-3 outline-ring/50',
            ),

          /* TimeGrid > All-Day Header
          ------------------------------------------------------------------------------------- */

          allDayHeaderClass: 'items-center justify-end',
          allDayHeaderInnerClass: (info) =>
            cn(
              'm-2 text-end text-muted-foreground',
              info.isNarrow ? xxsTextClass : 'text-sm',
            ),
          allDayDividerClass: 'border-b',

          /* TimeGrid > Slot Header
          ------------------------------------------------------------------------------------- */

          slotHeaderClass: (info) =>
            cn(
              'w-2 self-end justify-end',
              'border',
              info.isMinor && 'border-dotted',
            ),
          slotHeaderInnerClass: (info) =>
            cn(
              'relative ms-2 me-3 my-2 text-muted-foreground',
              info.isNarrow ? `-top-4 ${xxsTextClass}` : '-top-5 text-sm',
              info.isFirst && 'hidden',
            ),
          slotHeaderDividerClass: (info) =>
            cn(
              'border-e',
              info.inTableHeader &&
                info.options.dayMinWidth === undefined &&
                'border-transparent',
            ),

          ...userViews?.timeGrid,
        },
        list: {
          titleFormat: shortDayTitleFormat,
          /* List-View > List-Item Event
          ------------------------------------------------------------------------------------- */

          listItemEventClass: 'group p-2 rounded-s-full gap-2',
          listItemEventBeforeClass: 'mx-2 border-5',
          listItemEventInnerClass: 'gap-2 text-sm',
          listItemEventTimeClass:
            'shrink-0 w-1/2 max-w-40 whitespace-nowrap overflow-hidden text-ellipsis',
          listItemEventTitleClass: (info) =>
            cn(
              'grow min-w-0 font-medium whitespace-nowrap overflow-hidden text-ellipsis',
              info.event.url && 'group-hover:underline',
            ),

          /* No-Events Screen
          ------------------------------------------------------------------------------------- */

          noEventsClass: 'grow flex flex-col items-center justify-center',
          noEventsInnerClass: 'py-15',

          ...userViews?.list,
        },
      }}

      {...restOptions}
    />
  )
}

/* SVGs
------------------------------------------------------------------------------------------------- */

/**
 * The arrow at the end of an event that goes on in the next row. The SVG stretches to its box, so the
 * stroke keeps its width in pixels: its round joins give the tip a fixed 2px radius at any size. The
 * stroke reaches 2px past the box, so the box sits 2px inside the space the arrow takes.
 */
function filledRightTriangle(className?: string) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 800 2200"
      preserveAspectRatio="none"
      className={cn('overflow-visible', className)}
    >
      <polygon
        points="0,0 800,1100 0,2200"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth={4}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

export interface EventCalendarToolbarProps {
  className?: string
  controller: CalendarController
  availableViews: string[]
  addButton?: {
    isPrimary?: boolean
    text?: string
    hint?: string
    click?: (ev: MouseEvent) => void
  }
}

export function EventCalendarToolbar({
  className,
  controller,
  availableViews,
  addButton,
}: EventCalendarToolbarProps) {
  const buttons = controller.getButtonState()
  // The calendar sets its view only after it mounts. Until then the toolbar names the first view.
  const view = controller.view?.type ?? availableViews[0] ?? ''
  const viewText = buttons[view]?.text
  // One view is not a choice, so the switcher would be a control that changes nothing.
  // A check marks the view in use, as the trigger on a phone shows only an icon.
  const viewMenu = (trigger: ReactElement) =>
    availableViews.length > 1 ? (
      <DropdownMenu>
        <DropdownMenuTrigger render={trigger} />
        <DropdownMenuContent align="end">
          <DropdownMenuRadioGroup
            value={view}
            onValueChange={(value: string) => controller.changeView(value)}
          >
            {availableViews.map((availableView) => (
              <DropdownMenuRadioItem
                key={availableView}
                value={availableView}
                closeOnClick
              >
                {buttons[availableView]?.text}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    ) : null

  // The toolbar follows its own width, not the window's, so a calendar in a narrow column gets the
  // compact row too. Below 36rem, Today, the view menu and the add button show their icons alone, and a
  // long title truncates. Each of them is rendered twice, and the width shows one.
  return (
    <div data-kit="event-calendar-toolbar" className={cn('@container', className)}>
      <div className="flex items-center gap-1.5 @xl:gap-3">
        <Button
          className="hidden @xl:inline-flex"
          onClick={() => controller.today()}
          disabled={buttons.today.isDisabled}
          aria-label={buttons.today.hint}
          variant="outline"
        >
          {buttons.today.text}
        </Button>
        <div className="flex shrink-0 items-center">
          <Button
            onClick={() => controller.prev()}
            disabled={buttons.prev.isDisabled}
            aria-label={buttons.prev.hint}
            variant="ghost"
            size="icon"
          >
            <EventCalendarPrevIcon />
          </Button>
          <Button
            onClick={() => controller.next()}
            disabled={buttons.next.isDisabled}
            aria-label={buttons.next.hint}
            variant="ghost"
            size="icon"
          >
            <EventCalendarNextIcon />
          </Button>
        </div>
        {/* A heading, as the page titles are, so it takes the theme's heading font. */}
        <h2 className="min-w-0 flex-1 truncate font-heading text-base font-medium @xl:text-xl">
          {controller.view?.title}
        </h2>
        <Button
          className="@xl:hidden"
          onClick={() => controller.today()}
          disabled={buttons.today.isDisabled}
          aria-label={buttons.today.hint}
          variant="outline"
          size="icon"
        >
          <CalendarCheckIcon />
        </Button>
        {viewMenu(
          <Button
            className="@xl:hidden"
            variant="outline"
            size="icon"
            aria-label={`View: ${viewText}`}
          >
            <ListIcon />
          </Button>,
        )}
        {viewMenu(
          <Button
            className="hidden @xl:inline-flex"
            variant="outline"
            aria-label={`View: ${viewText}`}
          >
            {viewText}
            <ChevronDownIcon />
          </Button>,
        )}
        {addButton && (
          <Button
            className="hidden @xl:inline-flex"
            onClick={(event) => addButton.click?.(event.nativeEvent)}
            aria-label={addButton.hint}
          >
            <PlusIcon />
            {addButton.text}
          </Button>
        )}
        {addButton && (
          <Button
            className="@xl:hidden"
            onClick={(event) => addButton.click?.(event.nativeEvent)}
            aria-label={addButton.hint ?? addButton.text}
            size="icon"
          >
            <PlusIcon />
          </Button>
        )}
      </div>
    </div>
  )
}

const plugins = [
  dayGridPlugin,
  timeGridPlugin,
  listPlugin,
  interactionPlugin,
  multiMonthPlugin,
]
const defaultAvailableViews = [
  'dayGridMonth',
  'timeGridWeek',
  'timeGridDay',
  'listWeek',
]
const navLinkDayClick = 'timeGridDay'
const navLinkWeekClick = 'timeGridWeek'

export interface EventCalendarProps extends Omit<
  CalendarOptions,
  'class' | 'className' | 'headerToolbar' | 'footerToolbar'
> {
  className?: string
  availableViews?: string[]
  addButton?: {
    isPrimary?: boolean
    text?: string
    hint?: string
    click?: (ev: MouseEvent) => void
  }
}

export function EventCalendar({
  availableViews = defaultAvailableViews,
  addButton,
  className,
  height,
  contentHeight,
  direction,
  plugins: userPlugins = [],
  // A day shows the events that fit its cell and folds the rest into "+N more", so every row keeps the
  // same height. A number caps the count instead, and a busy week then grows its row.
  dayMaxEvents = true,
  // A line at the current time in the week and day views.
  nowIndicator = true,
  timeZone,
  firstDay,
  locale,
  eventTimeFormat,
  ...restOptions
}: EventCalendarProps) {
  const controller = useCalendarController()
  // The app's own settings, read on every render, so a change in Softr reaches every calendar. A prop the
  // page passes wins, such as the zone a field names for itself.
  const formatting = useFormatting()

  const isHeightAuto = height === 'auto' || contentHeight === 'auto'
  const dateLocale = typeof locale === 'string' ? locale : formatting.dateLocale
  const hour12 =
    formatting.fixedDate?.hour12 ??
    new Intl.DateTimeFormat(dateLocale, { hour: 'numeric' }).resolvedOptions()
      .hour12
  // The card brings no spacing of its own: the toolbar has its padding, and the grid runs to the edge.
  // The card clips its content. A calendar of auto height does not clip, so the page scroll keeps its
  // sticky headers in place.
  return (
    <Card
      data-kit="event-calendar"
      className={cn(
        className,
        'flex flex-col gap-0 py-0',
        isHeightAuto && 'overflow-visible',
      )}
      style={{ height }}
      dir={direction === 'rtl' ? 'rtl' : undefined}
    >
      <EventCalendarToolbar
        className="p-4"
        controller={controller}
        availableViews={availableViews}
        addButton={addButton}
      />
      <div className="grow min-h-0">
        <EventCalendarViews
          controller={controller}
          height={
            isHeightAuto
              ? 'auto'
              : height !== undefined
                ? '100%'
                : contentHeight
          }
          initialView={availableViews[0]}
          navLinkDayClick={navLinkDayClick}
          navLinkWeekClick={navLinkWeekClick}
          plugins={[...plugins, ...userPlugins]}
          popoverCloseContent={() => <EventCalendarCloseIcon />}
          dayMaxEvents={dayMaxEvents}
          nowIndicator={nowIndicator}
          // UTC while the zone is not known yet, as on a first visit, so the server and the browser render
          // the same first page. The browser then renders again in the visitor's zone, as the SDK's dates do.
          timeZone={timeZone ?? formatting.timeZone ?? 'UTC'}
          // An app with no week start takes its locale's. FullCalendar would take Sunday: it knows a locale's
          // week only from its own locale files, and the app loads none.
          firstDay={
            firstDay ??
            weekStartOf({ weekStart: formatting.weekStart, dateLocale })
          }
          locale={locale ?? formatting.dateLocale}
          // "10am" and "10:30am", not FullCalendar's "10a". A 24-hour clock shows "10:00" with no marker.
          // It keeps the zero minutes: without them a locale shows "10", "10 h" or "10 Uhr".
          // An app with a fixed time format keeps its 12 or 24 hours.
          eventTimeFormat={
            eventTimeFormat ?? {
              hour: 'numeric',
              minute: '2-digit',
              omitZeroMinute: hour12,
              meridiem: 'short',
              hour12,
            }
          }
          {...restOptions}
        />
      </div>
    </Card>
  )
}
