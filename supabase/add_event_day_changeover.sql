-- Changeover gap between consecutive fixtures on a court (event-day scheduler).
-- Additive migration: safe to run against existing projects.
--
-- Gives teams time to clear the court and the next pair to warm up before the
-- following game starts. 0 keeps the previous back-to-back behaviour.
--
-- This is the event-day equivalent of league_schedule_settings.min_gap_minutes,
-- which serves the same purpose for multi-week tournaments.

alter table tournaments
  add column if not exists changeover_minutes int not null default 0;

alter table tournaments
  drop constraint if exists tournaments_changeover_minutes_check;
alter table tournaments
  add constraint tournaments_changeover_minutes_check
  check (changeover_minutes >= 0 and changeover_minutes <= 120);
