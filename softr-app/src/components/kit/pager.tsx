import { createLink } from '@tanstack/react-router'
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '#/components/ui/pagination.tsx'

const PageLink = createLink(PaginationLink)
const PreviousLink = createLink(PaginationPrevious)
const NextLink = createLink(PaginationNext)

/** The pages the pager names: the first, the last and the ones beside the current, a gap as null. */
export function pageNumbers(page: number, count: number): Array<number | null> {
  const shown = [...new Set([1, page - 1, page, page + 1, count])]
    .filter((n) => n >= 1 && n <= count)
    .sort((a, b) => a - b)
  return shown.flatMap((n, i) =>
    n - (shown[i - 1] ?? n - 1) > 1 ? [null, n] : [n],
  )
}

/**
 * Previous, the page numbers and Next, each a link to its `?page=` on the current route, so a page can
 * be shared and back works. A phone shows the current page alone between Previous and Next. One page
 * needs no pager.
 */
export function Pager({
  page,
  count,
  className,
}: {
  page: number
  count: number
  className?: string
}) {
  if (count <= 1) return null
  // Generic over the route's own search, so the link type-checks on any route, with a page param or not.
  const at = (n: number) => <TSearch extends object>(prev: TSearch) => ({
    ...prev,
    page: n === 1 ? undefined : n,
  })
  return (
    <Pagination data-kit="pager" className={className}>
      <PaginationContent>
        <PaginationItem>
          <PreviousLink
            to="."
            search={at(Math.max(page - 1, 1))}
            aria-disabled={page === 1}
            tabIndex={page === 1 ? -1 : undefined}
            className={
              page === 1 ? 'pointer-events-none opacity-50' : undefined
            }
          />
        </PaginationItem>
        {pageNumbers(page, count).map((n, i) =>
          n === null ? (
            <PaginationItem key={`gap-${i}`} className="hidden sm:block">
              <PaginationEllipsis />
            </PaginationItem>
          ) : (
            <PaginationItem
              key={n}
              className={n === page ? undefined : 'hidden sm:block'}
            >
              <PageLink to="." search={at(n)} isActive={n === page}>
                {n}
              </PageLink>
            </PaginationItem>
          ),
        )}
        <PaginationItem>
          <NextLink
            to="."
            search={at(Math.min(page + 1, count))}
            aria-disabled={page === count}
            tabIndex={page === count ? -1 : undefined}
            className={
              page === count ? 'pointer-events-none opacity-50' : undefined
            }
          />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  )
}
