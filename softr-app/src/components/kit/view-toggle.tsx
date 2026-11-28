import { Columns3, List, Table2 } from 'lucide-react'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group.tsx'

/**
 * The switch in a list page's header between its rows and its board. The rows are a table or a list,
 * which names the first choice and picks its icon.
 */
export function ViewToggle({
  shape,
  board,
  onChange,
  className,
}: {
  shape: 'table' | 'list'
  /** True while the board is shown. */
  board: boolean
  onChange: (board: boolean) => void
  className?: string
}) {
  return (
    <ToggleGroup
      data-kit="view-toggle"
      className={className}
      variant="outline"
      spacing={0}
      aria-label="Weergave"
      value={[board ? 'board' : 'rows']}
      // A click on the pressed item asks to unpress it, which leaves no view: keep the current one.
      onValueChange={(next) => {
        if (next[0] !== undefined) onChange(next[0] === 'board')
      }}
    >
      <ToggleGroupItem value="rows">
        {shape === 'table' ? <Table2 /> : <List />}
        {shape === 'table' ? 'Tabel' : 'Lijst'}
      </ToggleGroupItem>
      <ToggleGroupItem value="board">
        <Columns3 />
        Board
      </ToggleGroupItem>
    </ToggleGroup>
  )
}
