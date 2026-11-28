import type { MouseEvent, ReactElement, ReactNode } from 'react'
import { useFormatting } from '@softr/sdk'
import {
  Attachment,
  AttachmentContent,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
} from '#/components/ui/attachment.tsx'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '#/components/ui/dialog.tsx'
import { Tooltip, TooltipContent, TooltipTrigger } from '#/components/ui/tooltip.tsx'
import { cn } from '#/lib/utils.ts'
import { KindIcon } from './file-icons.tsx'
import { formatSize, isImage, thumbnailOf } from './files.ts'
import type { AttachmentFile } from './files.ts'

/** An ATTACHMENT field reads as one file or several, and as null when it holds none. */
type AttachmentValue = AttachmentFile | ReadonlyArray<AttachmentFile> | null | undefined

function filesOf(value: AttachmentValue): ReadonlyArray<AttachmentFile> {
  if (value === null || value === undefined) return []
  return 'url' in value ? [value] : value
}

/** An attachment's files as tiles: an image alone, opening a preview; any other file as its kind's icon and its name, opening the file. */
export function AttachmentTiles({ value, className }: { value: AttachmentValue; className?: string }) {
  const files = filesOf(value)
  if (files.length === 0) return <p data-kit="attachment-tiles" className={cn('text-sm', className)}>—</p>
  return (
    <AttachmentGroup data-kit="attachment-tiles" className={className}>
      {files.map(file => (isImage(file) ? <ImageTile key={file.url} file={file} /> : <FileTile key={file.url} file={file} />))}
    </AttachmentGroup>
  )
}

/** An image as a tile of its own, with no name, that opens a preview. */
function ImageTile({ file }: { file: AttachmentFile }) {
  return (
    <Attachment orientation="vertical" size="sm">
      <AttachmentMedia variant="image">
        <img src={thumbnailOf(file)} alt="" />
      </AttachmentMedia>
      <ImagePreview file={file} trigger={<AttachmentTrigger className="cursor-zoom-in" />} />
    </Attachment>
  )
}

/**
 * Opens the image full size in a dialog over the page, from the trigger it is given. A trigger that is
 * not a button says so with nativeButton, and the dialog gives it a button's role and keys.
 */
function ImagePreview({
  file,
  trigger,
  nativeButton = true,
  children,
}: {
  file: AttachmentFile
  trigger: ReactElement
  nativeButton?: boolean
  children?: ReactNode
}) {
  return (
    <Dialog>
      <DialogTrigger nativeButton={nativeButton} render={trigger} aria-label={`Preview ${file.filename || 'image'}`}>
        {children}
      </DialogTrigger>
      <DialogContent className="sm:max-w-4xl">
        <DialogTitle className="sr-only">{file.filename || 'Image'}</DialogTitle>
        <img src={file.url} alt={file.filename ?? ''} className="max-h-[75dvh] w-full rounded-md object-contain" />
      </DialogContent>
    </Dialog>
  )
}

/** A file that is not an image: its kind's icon and its name, opening the file in a new tab. */
function FileTile({ file }: { file: AttachmentFile }) {
  return (
    <Attachment orientation="vertical" size="sm">
      <KindIcon file={file} className="size-8" />
      <AttachmentContent>
        <AttachmentTitle>{file.filename || 'File'}</AttachmentTitle>
      </AttachmentContent>
      <AttachmentTrigger render={<a href={file.url} target="_blank" rel="noreferrer" />} aria-label={`Open ${file.filename || 'file'}`} />
    </Attachment>
  )
}

/**
 * How big each file shows. `fill` grows to the height of the container, such as a row of a set height,
 * and is one line of text tall in a container of no set height. Its image or icon is taken out of the
 * flow, so the content's own size cannot widen the square.
 */
const FILE_SIZES = {
  sm: 'size-6',
  default: 'size-8',
  lg: 'size-12',
  fill: 'relative aspect-square h-full min-h-lh w-auto *:absolute *:inset-0 *:size-full',
}

/**
 * The corners of a thumbnail and of the "+N" square for each size. A theme with a large radius would make
 * the smallest square a circle, so its radius stops at 10px, as on shadcn's smallest buttons. A filled
 * square's size is not known, so its radius stops at a quarter of its side.
 */
const RADIUS: Record<keyof typeof FILE_SIZES, string> = {
  sm: 'rounded-[min(var(--radius-sm),10px)]',
  default: 'rounded-md',
  lg: 'rounded-lg',
  fill: 'rounded-[min(var(--radius-md),25%)]',
}

/** The "+N" square's height for each size, and its least width, so a long count widens it. */
const COUNT_SIZES: Record<keyof typeof FILE_SIZES, string> = {
  sm: 'h-6 min-w-6',
  default: 'h-8 min-w-8',
  lg: 'h-12 min-w-12',
  fill: 'h-full min-h-lh min-w-lh',
}

/**
 * An attachment's files on one line, for a table cell or a list row: an image as a thumbnail, any other
 * file as its kind's icon. The name and the size show on hover and focus, so a row of files stays narrow.
 * After the first `max` files, a "+N" square stands for the rest and names them on hover.
 *
 * A click on a file opens it: an image in a preview over the page, any other file in a new tab. Pass
 * `onOpen` to choose what a click does instead. A click on a file never reaches the row, so it does not
 * also open the record.
 */
export function AttachmentInline({
  value,
  max = 3,
  size = 'default',
  onOpen,
  className,
}: {
  value: AttachmentValue
  max?: number
  size?: keyof typeof FILE_SIZES
  onOpen?: (file: AttachmentFile) => void
  className?: string
}) {
  const formatting = useFormatting()
  const files = filesOf(value)
  if (files.length === 0) return <span data-kit="attachment-inline" className={className}>—</span>
  const shown = files.slice(0, max)
  const hidden = files.slice(max)
  const describe = (file: AttachmentFile) =>
    (file.filename || 'File') + (typeof file.size === 'number' ? ` · ${formatSize(file.size, formatting)}` : '')
  // A file fills its container only when every box around it fills too. A filled row keeps to one line,
  // since a second line would not fit the height it fills; any other row wraps when it runs out of room.
  const fill = size === 'fill' && 'h-full'
  const clickable = cn('cursor-pointer hover:opacity-80 focus-visible:outline-2', RADIUS[size])
  // The row opens its record on click. React bubbles clicks from the dialog's portal up here too.
  const open = (file: AttachmentFile) => (event: MouseEvent) => {
    event.stopPropagation()
    onOpen?.(file)
  }
  return (
    <span data-kit="attachment-inline" className={cn('inline-flex items-center gap-1.5 align-middle', fill || 'flex-wrap', className)}>
      {shown.map(file => (
        <Tooltip key={file.url}>
          {isImage(file) && onOpen === undefined ? (
            <span className={cn('inline-flex', fill)} onClick={event => event.stopPropagation()}>
              <ImagePreview
                file={file}
                nativeButton={false}
                trigger={<TooltipTrigger render={<AttachmentMedia variant="image" className={cn(clickable, 'cursor-zoom-in', FILE_SIZES[size])} />} />}
              >
                <img src={thumbnailOf(file)} alt="" />
              </ImagePreview>
            </span>
          ) : (
            <TooltipTrigger
              render={
                onOpen === undefined ? (
                  <a href={file.url} target="_blank" rel="noreferrer" aria-label={describe(file)} onClick={open(file)} className={cn('inline-flex', clickable, fill)} />
                ) : (
                  <button type="button" aria-label={describe(file)} onClick={open(file)} className={cn('inline-flex', clickable, fill)} />
                )
              }
            >
              {/* The same size as a thumbnail, so a file and an image line up in a row. */}
              {isImage(file) ? (
                <AttachmentMedia variant="image" className={cn(RADIUS[size], FILE_SIZES[size])}>
                  <img src={thumbnailOf(file)} alt="" />
                </AttachmentMedia>
              ) : (
                <KindIcon file={file} className={FILE_SIZES[size]} />
              )}
            </TooltipTrigger>
          )}
          <TooltipContent>{describe(file)}</TooltipContent>
        </Tooltip>
      ))}
      {hidden.length === 0 ? null : (
        <Tooltip>
          <TooltipTrigger
            render={
              <span
                tabIndex={0}
                className={cn('inline-flex items-center justify-center px-1 text-sm font-medium tabular-nums hover:bg-muted focus-visible:outline-2', RADIUS[size], COUNT_SIZES[size])}
              />
            }
          >
            +{hidden.length}
            {/* A plain span cannot take an aria-label, so the names are text that only a screen reader reads. */}
            <span className="sr-only"> more: {hidden.map(describe).join(', ')}</span>
          </TooltipTrigger>
          <TooltipContent>
            {/* One file per line. */}
            <div className="flex flex-col">
              {hidden.map(file => (
                <span key={file.url}>{describe(file)}</span>
              ))}
            </div>
          </TooltipContent>
        </Tooltip>
      )}
    </span>
  )
}
