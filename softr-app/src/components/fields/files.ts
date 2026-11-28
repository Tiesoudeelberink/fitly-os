import { formatNumber } from '@softr/sdk'
import type { Formatting } from '@softr/sdk'
import type { FILE_ICONS } from '#/components/fields/file-icons.tsx'

/**
 * A saved file usually has its size in bytes and its MIME type, and a file held for a write has neither.
 * A datasource such as Airtable also makes smaller copies of an image, as `thumbnails`.
 */
export type AttachmentFile = {
  url: string
  filename?: string | null
  size?: number | null
  type?: string | null
  thumbnails?: ReadonlyArray<{ size: string; url: string }>
}

/** A file's extension, from its name or else its URL, in lower case. Empty when it has none. */
export function extensionOf(file: AttachmentFile): string {
  return /\.([a-z0-9]+)($|\?)/i.exec(file.filename || file.url)?.[1]?.toLowerCase() ?? ''
}

/**
 * Goes by the MIME type, and else by the name. The name decides for a file with no type, such as a file
 * held for a write. It also decides for a generic type, such as application/octet-stream.
 */
export function isImage(file: AttachmentFile): boolean {
  return file.type?.startsWith('image/') === true || /^(avif|gif|jpe?g|png|svg|webp)$/.test(extensionOf(file))
}

/**
 * The image a row shows: the datasource's large copy where it made one, as the full image can weigh
 * megabytes. The preview over the page always shows the full image.
 */
export function thumbnailOf(file: AttachmentFile): string {
  return file.thumbnails?.find(thumbnail => thumbnail.size === 'large')?.url ?? file.url
}

/**
 * The kinds of file the icon tells apart, by MIME type and by extension. Each kind has its icon in
 * file-icons.tsx. The icon's colours mean the kind, so they stay the same in every theme. A theme can
 * still restyle one kind through the data-file-kind attribute.
 */
const FILE_KINDS: ReadonlyArray<{ kind: keyof typeof FILE_ICONS; types: RegExp; extensions: RegExp }> = [
  { kind: 'pdf', types: /^application\/pdf$/, extensions: /^pdf$/ },
  {
    kind: 'document',
    types: /^(application\/(msword|rtf|vnd\.openxmlformats-officedocument\.wordprocessingml\..*|vnd\.oasis\.opendocument\.text|vnd\.apple\.pages)|text\/(plain|markdown|rtf))$/,
    extensions: /^(docx?|txt|rtf|md|pages|odt)$/,
  },
  {
    kind: 'sheet',
    types: /^(application\/(vnd\.ms-excel|vnd\.openxmlformats-officedocument\.spreadsheetml\..*|vnd\.oasis\.opendocument\.spreadsheet|vnd\.apple\.numbers)|text\/csv)$/,
    extensions: /^(xlsx?|csv|numbers|ods)$/,
  },
  {
    kind: 'slides',
    types: /^application\/(vnd\.ms-powerpoint|vnd\.openxmlformats-officedocument\.presentationml\..*|vnd\.oasis\.opendocument\.presentation|vnd\.apple\.keynote)$/,
    extensions: /^(pptx?|key|odp)$/,
  },
  {
    kind: 'archive',
    types: /^application\/(zip|x-zip-compressed|vnd\.rar|x-rar-compressed|x-7z-compressed|x-tar|gzip|x-gzip)$/,
    extensions: /^(zip|rar|7z|tar|gz)$/,
  },
  { kind: 'video', types: /^video\//, extensions: /^(mp4|mov|webm|avi|mkv)$/ },
  { kind: 'audio', types: /^audio\//, extensions: /^(mp3|wav|m4a|ogg|flac)$/ },
  {
    kind: 'code',
    types: /^(application\/(json|javascript|typescript|xml)|text\/(javascript|typescript|html|css|xml))$/,
    extensions: /^(json|js|ts|html|css|xml)$/,
  },
]

/**
 * A file's kind from its MIME type, then from its extension. The extension also decides when the type
 * names no kind, such as application/octet-stream. Any other file is a plain file.
 */
export function fileKind(file: AttachmentFile): keyof typeof FILE_ICONS {
  const type = file.type?.toLowerCase() ?? ''
  const extension = extensionOf(file)
  return (
    FILE_KINDS.find(kind => type !== '' && kind.types.test(type))?.kind ??
    FILE_KINDS.find(kind => kind.extensions.test(extension))?.kind ??
    'file'
  )
}

const SIZE_UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const

/** A size in bytes in the largest unit that keeps it at 1 or more, such as "2.4 MB", in the app's number format. */
export function formatSize(bytes: number, formatting: Formatting): string {
  const power = Math.min(Math.max(Math.floor(Math.log(bytes) / Math.log(1024)), 0), SIZE_UNITS.length - 1)
  return formatNumber(bytes / 1024 ** power, formatting, {
    style: 'unit',
    unit: SIZE_UNITS[power],
    unitDisplay: 'short',
    maximumFractionDigits: power === 0 ? 0 : 1,
  })
}
