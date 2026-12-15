"""Extract each rider's best 20-minute power from the longest ride of each day."""
import collections
import datetime
import json
import sys

import duckdb

series = collections.defaultdict(dict)
rows = duckdb.connect().execute(
    "select athlete_id, date, METRICS from read_parquet(?) where sport = ? order by date",
    [sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "VirtualRide"],
).fetchall()
for athlete, date, metrics in rows:
    if not metrics or not date:
        continue
    fields = json.loads(metrics)
    try:
        watts = float(fields["20m_critical_power"])
        duration = float(fields["workout_time"])
        day = datetime.date.fromisoformat(date[:10].replace("/", "-"))
    except (KeyError, ValueError, TypeError):
        continue
    if duration < 1200 or not 0 < watts < 1000:
        continue
    stamp = int(datetime.datetime.combine(day, datetime.time(), tzinfo=datetime.timezone.utc).timestamp() * 1000)
    previous = series[athlete].get(stamp)
    if previous is None or duration > previous[0]:
        series[athlete][stamp] = (duration, watts)

print(json.dumps([
    {"points": [{"date": date, "value": data[1]} for date, data in sorted(points.items())]}
    for points in series.values()
]))
