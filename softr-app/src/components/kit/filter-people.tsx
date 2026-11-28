import { UserIcon } from 'lucide-react'
import { initials } from '#/components/kit/initials.ts'
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
} from '#/components/ui/avatar.tsx'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu.tsx'
import { cn } from '#/lib/utils.ts'

/** People shown as avatars before the rest fold into a menu. */
const PEOPLE_SHOWN = 5

/**
 * The filter's own look, on its wrapper. A hovered or focused avatar rises over its neighbours. A pressed
 * avatar has a ring in the primary colour. The menu has the same ring when it holds a picked person.
 */
const filterPeople = cn(
  '[&_[data-slot=avatar]:hover]:z-10 [&_[data-slot=avatar]:focus-visible]:z-10',
  '[&_[data-slot=avatar][aria-pressed=true]]:z-10 [&_[data-slot=avatar][aria-pressed=true]]:ring-primary',
  '[&_[data-picked]>[data-slot=avatar-group-count]]:ring-primary',
)

/**
 * A board's people filter: an Unassigned toggle, then one avatar toggle per person the owner can be,
 * the visitor first. Past five people the rest are in a menu. Any number can be on at once.
 */
export function FilterPeople({
  people,
  me = null,
  selected,
  unassigned,
  onChange,
  className,
}: {
  /** Everyone the owner field can link to. */
  people: ReadonlyArray<{ id: string; label: string }>
  /** The visitor's own row among them, when they have one. */
  me?: string | null
  selected: string[]
  unassigned: boolean
  onChange: (next: { assignee: string[]; unassigned: boolean }) => void
  className?: string
}) {
  const ordered = [
    ...people.filter((person) => person.id === me),
    ...people.filter((person) => person.id !== me),
  ]
  const shown = ordered.slice(0, PEOPLE_SHOWN)
  const rest = ordered.slice(PEOPLE_SHOWN)

  function toggle(id: string) {
    onChange({
      assignee: selected.includes(id)
        ? selected.filter((picked) => picked !== id)
        : [...selected, id],
      unassigned,
    })
  }

  return (
    <div
      data-kit="filter-people"
      role="group"
      aria-label="People"
      className={cn(filterPeople, className)}
    >
      <AvatarGroup className="-space-x-1">
        <Avatar
          render={<button type="button" />}
          aria-label="Unassigned"
          title="Unassigned"
          aria-pressed={unassigned}
          onClick={() => onChange({ assignee: selected, unassigned: !unassigned })}
        >
          <AvatarFallback>
            <UserIcon className="size-4" />
          </AvatarFallback>
        </Avatar>
        {shown.map((person) => (
          <Avatar
            key={person.id}
            render={<button type="button" />}
            aria-label={person.label}
            title={person.label}
            aria-pressed={selected.includes(person.id)}
            onClick={() => toggle(person.id)}
          >
            <AvatarFallback>{initials(person.label)}</AvatarFallback>
          </Avatar>
        ))}
        {rest.length > 0 && (
          // The open menu adds hidden focus guards beside its trigger. This wrapper keeps them out of the
          // group, so the group's last child does not change and the spacing after it stays the same.
          <div className="flex">
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    type="button"
                    aria-label={`${rest.length} more people`}
                    data-picked={
                      rest.some((person) => selected.includes(person.id)) ||
                      undefined
                    }
                  />
                }
              >
                <AvatarGroupCount>+{rest.length}</AvatarGroupCount>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {rest.map((person) => (
                  <DropdownMenuCheckboxItem
                    key={person.id}
                    checked={selected.includes(person.id)}
                    onCheckedChange={() => toggle(person.id)}
                  >
                    {person.label}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </AvatarGroup>
    </div>
  )
}
