-- Ran on 2026-12-14 for ticket 1529, read-only, on the Control store of the maintainer:
--   sqlite3 "file:$HOME/.cogwork/control.db?immutable=1" < control-store-size.sql
--
-- Results of that run:
--   file size 546,140,160 bytes; journal_mode delete; auto_vacuum 2; freelist 0
--   run_events 365 MB, run_plans 68 MB, index of run_events 50 MB, trigger_admissions 40 MB
--   runs 1,005; runs with events 339
--   run_events 943,773 rows; data 267,786,941 bytes; average 284 bytes; maximum 74,727 bytes
--   for each Run with events: average 789,932 bytes; maximum 9,929,695 bytes
--   TOOL_CALL_ARGS 836,634 rows and 184,202,142 bytes; TOOL_CALL_RESULT 11,940 rows and 30,383,434 bytes;
--   TOOL_CALL_END 18,702,826 bytes; CUSTOM 14,159,069 bytes; REASONING_MESSAGE_CONTENT 4,213,156 bytes;
--   TEXT_MESSAGE_CONTENT 4,169,197 bytes
PRAGMA page_count;
PRAGMA page_size;
PRAGMA freelist_count;
PRAGMA journal_mode;
PRAGMA auto_vacuum;
SELECT name, SUM(pgsize) AS bytes FROM dbstat GROUP BY name ORDER BY bytes DESC LIMIT 12;
SELECT 'runs', COUNT(*), SUM(event_count > 0) FROM runs;
SELECT 'run_events', COUNT(*), SUM(LENGTH(data)), AVG(LENGTH(data)), MAX(LENGTH(data)) FROM run_events;
SELECT 'bytes for each Run', AVG(b), MAX(b) FROM (SELECT run_id, SUM(LENGTH(data)) AS b FROM run_events GROUP BY run_id);
SELECT type, COUNT(*), SUM(LENGTH(data)) FROM run_events GROUP BY type ORDER BY 3 DESC LIMIT 12;
