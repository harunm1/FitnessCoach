# src/lib/format

`localTime.ts` formats a stored time as local time. Times are stored in UTC and the server runs in UTC, so formatting on the server would show the wrong hour; this takes the time zone and formats in it. `localTime.test.ts` tests it.
