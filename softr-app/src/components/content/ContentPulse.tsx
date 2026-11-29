import { Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Clapperboard } from 'lucide-react'
import { loadContentPulse } from '#/server/content-intel.ts'

/**
 * Content progress in Weekly Intelligence: the content advice, the tests that run or wait for their
 * evaluation, results of tests closed in the last two weeks, and scripts in progress.
 */

type Pulse = Awaited<ReturnType<typeof loadContentPulse>>

const nl = (iso: string | null) =>
  iso ? iso.slice(0, 10).split('-').reverse().join('-') : 'N/B'

export function ContentPulse({ slug }: { slug: string }) {
  const [p, setP] = useState<Pulse | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    let live = true
    void loadContentPulse({ data: { slug } })
      .then((r) => {
        if (live) setP(r)
      })
      .catch(() => {
        if (live) setError(true)
      })
    return () => {
      live = false
    }
  }, [slug])
  return (
    <section className="min-w-0 rounded-2xl border bg-card p-4">
      <header className="mb-3 flex items-center gap-2">
        <Clapperboard className="size-4 shrink-0 text-ai" />
        <h2 className="truncate text-[15px] font-semibold">
          Content &amp; tests
        </h2>
        <Link
          to="/content-scripts/$slug"
          params={{ slug }}
          search={{ tab: 'testplan' }}
          className="ml-auto shrink-0 text-xs text-muted-foreground hover:underline"
        >
          Testplan
        </Link>
      </header>
      {error ? (
        <p className="text-sm text-muted-foreground">
          Contentgegevens niet te laden.
        </p>
      ) : null}
      {!p && !error ? (
        <p className="text-sm text-muted-foreground">Laden…</p>
      ) : null}
      {p === null ? null : !p.found ? (
        <p className="text-sm text-muted-foreground">
          Nog geen contentgegevens voor deze klant.
        </p>
      ) : (
        <div className="space-y-2 text-sm">
          {p.advice ? (
            <p>
              <span className="font-semibold">{p.advice}</span>
              <span className="text-muted-foreground"> · {p.nextAction}</span>
            </p>
          ) : null}
          <div className="grid grid-cols-4 gap-1 text-center text-xs">
            {(
              [
                ['Tests open', p.open],
                ['Live', p.live],
                ['Te evalueren', p.due.length],
                ['Scripts bezig', p.scriptsInProgress],
              ] as const
            ).map(([l, v]) => (
              <div
                key={l}
                className={
                  l === 'Te evalueren' && v > 0
                    ? 'rounded-lg bg-warning-soft py-1 text-warning-strong'
                    : 'rounded-lg bg-unknown-soft py-1'
                }
              >
                <p className="text-base font-semibold tabular-nums">{v}</p>
                <p className="text-[10px] text-muted-foreground">{l}</p>
              </div>
            ))}
          </div>
          {p.due.length ? (
            <ul className="space-y-0.5 text-xs">
              {p.due.map((t) => (
                <li key={t.id}>
                  <span className="font-medium">Evalueren:</span> {t.title}{' '}
                  <span className="text-muted-foreground">
                    (sinds {nl(t.evaluationDate)})
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {p.recent.length ? (
            <div className="text-xs">
              <p className="font-medium">Afgerond (14 dagen)</p>
              <ul className="space-y-0.5">
                {p.recent.map((t) => (
                  <li key={t.id}>
                    {t.title}:{' '}
                    <span className="text-muted-foreground">
                      hypothese bevestigd {t.confirmed ?? 'N/B'}
                      {t.learning ? ` · learning: ${t.learning}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      )}
    </section>
  )
}
