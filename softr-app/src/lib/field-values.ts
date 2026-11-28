import type { FileAttachment } from '@softr/sdk'
import { z } from 'zod'
import { fieldText } from '#/lib/field-text.ts'

/**
 * How a page reads a record's values back into the shapes its controls and its URL take. A SELECT and
 * a linked record both answer with `{ id, label }`, one or several; a date or a number answers with
 * null where the record holds nothing; a list of ids rides a search param comma-separated.
 * A duration or a site address reads as the text a cell shows, and a file as the shape a write takes.
 *
 * They sit beside `fieldText` rather than inside it: a row that took a label where an id belongs
 * matches no choice, which is the failure that renders every board column empty with nothing reporting
 * a fault.
 */

/** A row a linked-record picker offers, and a linked value as a record holds it. */
export type LinkOption = { id: string; label: string }

/** The id behind a SELECT, whichever shape the read answered with. */
export function linkId(
  value: string | { id: string } | Array<{ id: string }> | null | undefined,
): string | null {
  const first = Array.isArray(value) ? value[0] : value
  const id = typeof first === 'object' && first !== null ? first.id : first
  return id === undefined || id === '' ? null : id
}

/**
 * A linked record or a multi-value SELECT, one entry or several, as `{ id, label }` pairs. A link's label
 * is the linked table's primary field, so it can be a number, a SELECT or a link too: it reads as its text.
 */
export function linksOf(
  value:
    | { id: string; label: unknown }
    | Array<{ id: string; label: unknown }>
    | null
    | undefined,
): LinkOption[] {
  const entries = Array.isArray(value)
    ? value
    : value === null || value === undefined
      ? []
      : [value]
  return entries.map((entry) => ({
    id: entry.id,
    label: fieldText(entry.label),
  }))
}

/** The choice id behind a SELECT value, among the choices given, or null when it names none of them. */
export function choiceId<T extends string>(
  value: string | { id: string } | null | undefined,
  choices: ReadonlyArray<{ id: T }>,
): T | null {
  const id = typeof value === 'object' && value !== null ? value.id : value
  return choices.find((choice) => choice.id === id)?.id ?? null
}

/** The label a choice id reads as, among the choices given; '' when it names none of them. */
export function choiceLabel(
  id: string | null,
  choices: ReadonlyArray<{ id: string; label: string }>,
): string {
  return choices.find((choice) => choice.id === id)?.label ?? ''
}

/** A date or time field, which reads back as null when the record has no value for it. */
export function dateText(value: string | null | undefined): string | null {
  return typeof value === 'string' && value !== '' ? value : null
}

/** A number field, which reads back as null when the record has no value for it. */
export function numberOf(value: number | null | undefined): number | null {
  return typeof value === 'number' ? value : null
}

/** The ids a multi-value search param carries, comma-separated: `?status=c1,c2`. */
export function idsOf(value: string | undefined): string[] {
  return value === undefined ? [] : value.split(',').filter((id) => id !== '')
}

/** The search param a set of ids writes back, absent when the set is empty. */
export function paramOf(ids: string[]): string | undefined {
  return ids.length === 0 ? undefined : ids.join(',')
}

/** A linked field's rows, as the page passed them, in the shape the picker loads. Searched by label here. */
export function linkLoader(options: LinkOption[] = []) {
  return async (query: string) => ({
    options: options.filter((option) =>
      option.label.toLowerCase().includes(query.toLowerCase()),
    ),
    nextOffset: null,
  })
}

/**
 * A multi-value field's entries. Typed as an array, it still reads back as null where the datasource
 * leaves it out: an empty Airtable cell, or a field the saved query does not bind yet.
 */
export function entriesOf<T>(value: T[] | null): T[] {
  return value ?? []
}

/** A file as a write takes it. A read can answer with a null id or name; a write wants strings. */
export function fileOf(file: {
  url: string
  filename: string | null
  id: string | null
}): FileAttachment {
  return { url: file.url, filename: file.filename ?? '', id: file.id ?? '' }
}

/** A duration, which the datasource holds in milliseconds, as hours and minutes; seconds only under an hour. */
export function formatDuration(milliseconds: number): string {
  const total = Math.round(milliseconds / 1000)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const rest = total % 60
  const parts = [
    hours > 0 ? `${hours}h` : '',
    minutes > 0 ? `${minutes}m` : '',
    hours === 0 && rest > 0 ? `${rest}s` : '',
  ].filter((part) => part !== '')
  return parts.length === 0 ? '0m' : parts.join(' ')
}

/** A site as its host, without the scheme and the www: what tells sites apart in a column. */
export function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, '')
  } catch {
    return url
  }
}

/** Every character a phone number cannot hold. */
const NOT_PHONE = /[^\d\s()+.-]/g

/**
 * A phone number as the visitor types it, without the characters a number cannot hold. A value saved
 * before with such characters, such as "020 7946 0958 ext 12", stays as typed: dropping "ext" would
 * merge the extension into the number.
 */
export function typedPhone(previous: string, next: string): string {
  return previous.replace(NOT_PHONE, '') === previous
    ? next.replace(NOT_PHONE, '')
    : next
}

/** True for an email address, by zod's own rule, as the record form's `z.email()` checks it. */
export function isEmail(text: string): boolean {
  return z.email().safeParse(text).success
}
