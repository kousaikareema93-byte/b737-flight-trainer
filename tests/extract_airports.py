"""Regenerate with python tests/extract_airports.py airports.csv runways.csv (OurAirports)."""

import csv
import sys
import json

codes = "OMDB OTHH OMAA OBBI OEJN OKKK OSDI OLBA OJAI OSAP OMSJ OERK OEDF OEMA HECA".split()
with open(sys.argv[1], encoding="utf-8-sig") as source:
    airports = {a["ident"]: a for a in csv.DictReader(source) if a["ident"] in codes}
data = {}
for code in codes:
    a = airports[code]
    data[code] = dict(
        elev=int(a["elevation_ft"]),
        coords=[float(a[k]) for k in ["latitude_deg", "longitude_deg"]],
        ends={},
    )
with open(sys.argv[2], encoding="utf-8-sig") as source:
    for r in csv.DictReader(source):
        code = r["airport_ident"]
        if code not in data or r["closed"] != "0":
            continue
        for side in ("le_", "he_"):
            heading = r[side + "heading_degT"]
            if not heading or not r[side + "ident"]:
                continue
            data[code]["ends"][r[side + "ident"]] = dict(
                heading=float(heading),
                length=round(float(r["length_ft"]) * 0.3048),
                width=round(float(r["width_ft"]) * 0.3048),
                displaced=round(
                    float(r[side + "displaced_threshold_ft"] or 0) * 0.3048
                ),
                elev=int(r[side + "elevation_ft"] or data[code]["elev"]),
            )
assert all(a["ends"] for a in data.values())
with open("airports.js", "w") as out:
    out.write(
        "// OurAirports snapshot. Training only. See ENGINEERING.md.\nconst Fields = {\n"
    )
    for k, v in data.items():
        out.write(" " + k + ":" + json.dumps(v, separators=(",", ":")) + ",\n")
    out.write("};\n")
