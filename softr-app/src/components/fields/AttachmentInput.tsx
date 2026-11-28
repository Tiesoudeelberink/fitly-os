import { useEffect, useRef, useState } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import type { FileItem, useFileUpload } from '@softr/sdk'
import { CircleAlert, Plus, Upload, X } from 'lucide-react'
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
} from '#/components/ui/attachment.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Spinner } from '#/components/ui/spinner.tsx'
import { cn } from '#/lib/utils.ts'
import { KindIcon } from './file-icons.tsx'
import { extensionOf, isImage } from './files.ts'

/** A picked file the input did not upload, and why. */
type Refused = { id: number; filename: string; message: string }

/**
 * Files for an ATTACHMENT field, uploaded as soon as they are picked or dropped. The form holds the
 * upload state (`useFileUpload`) so it can block Save while any file is still on its way.
 *
 * Empty, the `dropzone` variant is a drop zone. With files, each is a tile in a grid of two, with its own
 * progress or error, and a field that takes more ends the grid with an Add more tile. The `button` variant
 * takes no dropped files and opens the file picker from one button, for a dialog or a dense form.
 *
 * A field that holds its limit of files takes no more. A file that `check` refuses, or that does not fit
 * under the limit, is not uploaded, and shows as a tile with the reason.
 */
export function AttachmentInput({
  id,
  multiple,
  upload,
  variant = 'dropzone',
  accept,
  check,
  maxFiles,
  attachment,
  labels,
  disabled,
  className,
  'aria-invalid': invalid,
}: {
  id: string
  multiple: boolean
  upload: ReturnType<typeof useFileUpload>
  variant?: 'dropzone' | 'button'
  /** Filters the file picker only. A dropped file skips it, so `check` holds the real rule. */
  accept?: string
  /**
   * The reason to refuse one file before its upload, or undefined to take it. Keep the rule in the form's
   * schema and pass `file => rule.safeParse(file).error?.issues[0]?.message`.
   */
  check?: (file: File) => string | undefined
  /** With `multiple`. Write the same `.max()` on the field's array in the schema, so Save checks it too. */
  maxFiles?: number
  /** shadcn's own Attachment props for every file tile, such as `size`. */
  attachment?: Omit<ComponentProps<typeof Attachment>, 'state' | 'children'>
  labels?: {
    /** The empty drop zone's text. The default names one file or several, as `multiple` says. */
    empty?: string
    /** The drop zone's text while a file is held over it. */
    drop?: string
    more?: string
    /** The `button` variant's text. */
    browse?: string
    /** Shown on each file past `maxFiles`. */
    tooMany?: string
    /** Screen reader only. Read before the file name. */
    remove?: string
    /** Screen reader only. Read before the name of a file that is still on its way. */
    cancel?: string
  }
  disabled?: boolean
  className?: string
  'aria-invalid'?: boolean
}) {
  const [dragging, setDragging] = useState(false)
  const [refused, setRefused] = useState<Refused[]>([])
  const refusals = useRef(0)
  const picker = useRef<HTMLInputElement>(null)
  // A single-file field holds one file.
  const limit = multiple ? maxFiles : 1
  const held = upload.files.length
  const full = limit !== undefined && held >= limit
  const tileList = useRef<HTMLDivElement>(null)
  const wasFull = useRef(full)
  const label = {
    empty: `Click to upload or drag ${multiple ? 'files' : 'a file'} here`,
    drop: 'Drop to upload',
    more: 'Add more',
    browse: 'Upload',
    tooMany: 'Too many files',
    remove: 'Remove',
    cancel: 'Cancel',
    ...labels,
  }

  /** Uploads what was picked or dropped, and keeps each file it refuses as a tile with the reason. */
  function add(list: FileList | null) {
    const files = Array.from(list ?? [])
    if (files.length === 0) return
    const next: Refused[] = []
    const refuse = (file: File, message: string) => next.push({ id: ++refusals.current, filename: file.name, message })
    const valid = files.filter(file => {
      const reason = check?.(file)
      if (reason !== undefined) refuse(file, reason)
      return reason === undefined
    })
    const room = limit === undefined ? valid.length : Math.max(limit - held, 0)
    // A single-file field takes the first file only, and says nothing about the rest.
    if (multiple) for (const file of valid.slice(room)) refuse(file, label.tooMany)
    for (const file of valid.slice(0, room)) upload.upload(file)
    setRefused(next)
  }

  // The `button` variant hides its button when the field fills, and the focus on it is lost.
  // Move the focus to the last tile's action, so a keyboard user does not start again from the top of the page.
  useEffect(() => {
    if (variant === 'button' && full && !wasFull.current && document.activeElement === document.body) {
      Array.from(tileList.current?.querySelectorAll('button') ?? []).at(-1)?.focus()
    }
    wasFull.current = full
  }, [variant, full])

  const input = (
    <input
      ref={picker}
      // The `button` variant's button carries the id, so the field's label names the control the visitor uses.
      id={variant === 'dropzone' ? id : undefined}
      type="file"
      className="sr-only"
      tabIndex={variant === 'button' ? -1 : undefined}
      aria-hidden={variant === 'button' || undefined}
      accept={accept}
      multiple={multiple}
      disabled={disabled === true || full}
      aria-invalid={invalid}
      onChange={event => {
        add(event.target.files)
        event.target.value = ''
      }}
    />
  )

  const tiles = [
    ...upload.files.map(file => (
      <FileTile
        key={file.id}
        file={file}
        attachment={attachment}
        remove={file.status === 'uploading' ? label.cancel : label.remove}
        disabled={disabled}
        onRemove={() => (file.status === 'uploading' ? file.cancel() : upload.remove(file.id))}
      />
    )),
    ...refused.map(file => (
      <Attachment {...attachment} key={`refused-${file.id}`} state="error" className={cn('w-full', attachment?.className)}>
        <AttachmentMedia>
          <CircleAlert />
        </AttachmentMedia>
        <AttachmentContent>
          <AttachmentTitle>{file.filename}</AttachmentTitle>
          <AttachmentDescription>{file.message}</AttachmentDescription>
        </AttachmentContent>
        <AttachmentActions>
          <AttachmentAction
            aria-label={`${label.remove} ${file.filename}`}
            onClick={() => setRefused(current => current.filter(other => other.id !== file.id))}
          >
            <X />
          </AttachmentAction>
        </AttachmentActions>
      </Attachment>
    )),
  ]

  if (variant === 'button') {
    return (
      <div data-kit="attachment-input" data-variant="button" className={cn('grid gap-2', className)}>
        {full ? null : (
          <Button
            id={id}
            variant="outline"
            size="sm"
            className="justify-self-start"
            disabled={disabled}
            aria-invalid={invalid}
            onClick={() => picker.current?.click()}
          >
            <Upload />
            {label.browse}
          </Button>
        )}
        {tiles.length === 0 ? null : (
          <div ref={tileList} className={cn('grid gap-2', multiple && 'sm:grid-cols-2')}>
            {tiles}
          </div>
        )}
        {input}
      </div>
    )
  }

  const drop = { id, disabled, invalid, dragging, setDragging, add, input }
  return (
    <div data-kit="attachment-input" data-variant="dropzone" className={cn('grid gap-2', multiple && tiles.length > 0 && 'sm:grid-cols-2', className)}>
      {tiles}
      {full ? (
        input
      ) : held === 0 ? (
        <DropTile {...drop} icon={<Upload />}>
          {dragging ? label.drop : label.empty}
        </DropTile>
      ) : (
        <DropTile {...drop} icon={<Plus />}>
          {dragging ? label.drop : label.more}
        </DropTile>
      )}
    </div>
  )
}

/** A tile that opens the file picker on click and takes dropped files. The input sits inside, so its focus shows on the tile. */
function DropTile({
  id,
  disabled,
  invalid,
  dragging,
  setDragging,
  add,
  input,
  icon,
  children,
}: {
  id: string
  disabled?: boolean
  invalid?: boolean
  dragging: boolean
  setDragging: (next: boolean) => void
  add: (files: FileList | null) => void
  input: ReactNode
  icon: ReactNode
  children: ReactNode
}) {
  return (
    <Attachment
      state={invalid === true ? 'error' : 'idle'}
      data-dragging={dragging || undefined}
      data-disabled={disabled === true ? '' : undefined}
      // Its hover, drag and disabled looks are the stylesheet's, on the attachment-input rules.
      className="w-full"
      onDragOver={event => {
        if (!event.dataTransfer.types.includes('Files')) return
        // Taken even when disabled, or the browser opens the dropped file in place of the page.
        event.preventDefault()
        if (!disabled) setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={event => {
        if (!event.dataTransfer.types.includes('Files')) return
        event.preventDefault()
        setDragging(false)
        if (!disabled) add(event.dataTransfer.files)
      }}
    >
      <AttachmentMedia>{icon}</AttachmentMedia>
      <AttachmentContent>
        <AttachmentTitle>{children}</AttachmentTitle>
      </AttachmentContent>
      {/* A label over the whole tile, so a click anywhere opens the file picker. */}
      <AttachmentTrigger render={<label htmlFor={id} />} className={disabled ? 'cursor-not-allowed' : 'cursor-pointer'} />
      {input}
    </Attachment>
  )
}

function FileTile({
  file,
  attachment,
  remove,
  disabled,
  onRemove,
}: {
  file: FileItem
  attachment?: Omit<ComponentProps<typeof Attachment>, 'state' | 'children'>
  remove: string
  disabled?: boolean
  onRemove: () => void
}) {
  // A file held for its upload has no type yet, so its kind goes by its name.
  const shown = { url: file.status === 'done' ? file.url : '', filename: file.filename, type: file.status === 'done' ? file.type : undefined }
  const image = file.status === 'done' && isImage(shown)
  return (
    <Attachment
      {...attachment}
      state={file.status === 'uploading' ? 'uploading' : file.status === 'error' ? 'error' : 'done'}
      className={cn('w-full', attachment?.className)}
    >
      {image ? (
        <AttachmentMedia variant="image">
          <img src={shown.url} alt="" />
        </AttachmentMedia>
      ) : file.status === 'done' ? (
        <KindIcon file={shown} className="size-10 items-center justify-center [&>svg]:size-4/5" />
      ) : (
        <AttachmentMedia>{file.status === 'uploading' ? <Spinner /> : <CircleAlert />}</AttachmentMedia>
      )}
      <AttachmentContent>
        <AttachmentTitle>{file.filename}</AttachmentTitle>
        <AttachmentDescription>
          {file.status === 'uploading'
            ? `${file.progress}%`
            : file.status === 'error'
              ? file.error.message
              : extensionOf(shown).toUpperCase() || 'File'}
        </AttachmentDescription>
      </AttachmentContent>
      <AttachmentActions>
        <AttachmentAction aria-label={`${remove} ${file.filename}`} disabled={disabled} onClick={onRemove}>
          <X />
        </AttachmentAction>
      </AttachmentActions>
    </Attachment>
  )
}
