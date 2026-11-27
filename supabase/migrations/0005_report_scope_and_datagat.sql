-- A snapshot is either one month or the total of a whole report period. Totals are shown as a
-- scorecard and never summed with months, so nothing is counted twice.
alter table report_snapshots add column if not exists scope text not null default 'month'
  check (scope in ('month', 'total'));
-- Learnings from reports can also be a data gap ("datagat"), next to proven / possible / hypothesis.
alter type evidence_level add value if not exists 'datagat';
