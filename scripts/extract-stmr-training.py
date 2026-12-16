"""Convert the public STMr strength log into ordered sessions for the evidence check."""
import json
import sys

import rdata

frame = rdata.read_rda(sys.argv[1])["strength_training_log"]
sessions = []
for (phase, week, session), rows in frame.groupby(["phase", "week", "session"], sort=True):
    # The source records week and session order, not actual dates. Monday/Thursday
    # preserve the published order and weekly frequency without claiming real dates.
    offset = ((int(phase) - 1) * 3 + int(week) - 1) * 7 + (3 if session == "Session B" else 0)
    sets = [
        {
            "kind": "strength", "context": str(session),
            "repetitions": int(row.reps), "weight": float(row.weight),
            "reserve": float(row.eRIR) if row.eRIR == row.eRIR else None,
        }
        for row in rows.sort_values("set").itertuples()
    ]
    sessions.append({
        "at": 1704067200000 + offset * 86400000, "sessionIndex": len(sessions),
        "exerciseCompleted": len(sets) == 6, "sets": sets,
        "workoutPhase": int(phase),
    })
print(json.dumps(sessions))
