# Android review after v32.27

IDs follow the sections of the field order. Within each row, suffixes a,b,c… identify each comma-separated observation in order. Status and evidence apply individually unless qualified. Open includes untested. No acceptance inferred from another flight. Private data excluded.

|ID|Priority and classification|Axis / criterion|Observation|Files and verification|Result|
|---|---|---|---|---|---|
|01|P0 requirement|28 / 35.29|immutable copy, ID separation, import/export, offline reload, prior fleet|operations.js / private replay|Partial. Fleet coverage pending|
|02.1|P0 reproduce|20 / 35.33|stuck outbound, missing inbound, increasing deviation, stage 13|assessment.js / private replay|No permanent lock reproduced. Increasing range expected outbound. Test diverging HDG separately|
|02.2|P0 confirmed|19 / 35.23|opaque APP refusal, LOC, GS|motion.js / geo29 and replay|GA refusal tested. Other branches need coverage|
|02.3|P0 normal needs explanation|9 / 35.23|LEGS lock, disappearing GA button, speed change, mode change|index.html sim.js / replay|Partial. GA replaces repeat action with progress. Check CDU and every handoff|
|02.4|P0 requirement|18 / 35.26|turn countdown, ND path, EFB path, lateral error|instruments.js dispatch.js / geo29|Partial. Schematic only. EFB status only|
|02.5|P0 requirement|6 / 35.24|fresh approach, landing clearance, parking, instructor guidance|sim.js / replay|Partial. Verify changed clearance separately|
|02.6|P0 confirmed|17 / 35.20|direct vs route distance, landing fuel, shutdown|operations.js / replay|Partial. First-order estimate excludes arcs|
|03.1|P0 reproduce|15 / 35.32|start difficulty, N2 18, GRD, timer, IRS ALIGN/NAV, fault recovery|systems.js / recovery3219|Open for retest|
|03.2|P0 reproduce|13–17,20 / 35.32|level glide, natural exhaustion, single loss, dual loss, low speed, lift, standby power, hydraulics, gear, flap travel|motion.js / energy3227|Partial isolated only|
|03.3|P0 reproduce|19 / 35.20|326 kt, A/T, LVL CHG, CMD changes, levers, N1, N2, EGT, FF|motion.js / energy3227|Partial. Need field conditions and reference curves|
|03.4|P0 requirement|12 / 35.35|CLB N1, climb schedule, acceleration altitude, thrust reduction, crossover|index.html / classroom23|Open. Need performance source|
|04.1|P1 reproduce|9,19 / 35.27|Mach .87, FMC targets, V2 persistence, phase transitions, MCP annunciation, armed vs active, FMA|motion.js index.html / crossing29|Open|
|04.2|P1 normal needs explanation|19 / 35.23|LNAV vs HDG SEL, interception|motion.js / crossing29|Partial|
|04.3|P1 confirmed|9,18 / 35.27|PROG TO linked to takeoff flag, LEGS active marker, ND and map sync|index.html / geo29|Changed. Verify every display|
|04.4|P1 requirement|20 / 35.27|Direct To, MOD, ERASE, EXEC, runway, ATC, true vs synthetic|operations.js / public23|Open for integrated retest|
|05.1|P1 requirement|10,20 / 35.27|TOD, TOC, distance, ETA, warning, ATC timing, required rate and sources, altitude and speed constraints, terminal energy, live refresh|dispatch.js motion.js / public23|Open|
|05.2|P1 requirement|17 / 35.20|landing fuel discrepancy, plan vs actual, dynamic estimate, route change, GA, hold, reserve warning, conservation|operations.js / replay|GA only partial|
|06|P1 requirement|6,14,16 / 35.25|landing data, VREF, flap limits, actual vs selected, gear lock, speed brake, configuration, stability, ATC timing, expect vs clearance, repeats, rollout, exit, stop, shutdown, simulated ILS|crew.js sim.js / replay|Partial. Need verified data and exit model|
|07|P1 requirement|24 / 35.23|action, rationale, panel, control appearance, current value, target, source, calculation, result, check, rejection, recovery, glossary, figures, sequence, refresh, deduplication, all blockers, normal vs fault, GA, pause, log, assessment|coach.js sim.js / replay|Partial GA only|
|08|P1 requirement|23 / 35.37|single synchronized monitor with PFD, ND, MCP, FMA, speeds, vertical and lateral data, engines, levers, FF, fuel, distance, ETA, TOD/TOC, automation, configuration, runway, approach, ATC, radios, coach, stage, clock and links to original panels|sim.js instruments.js / new UI test required|Open|
|09|P1 reproduce|4 / 35.28|dead buttons, running vs paused, double event, numeric MCP entry, knobs, zoom, navigation, state retention, live refresh, portrait, landscape, physical Android|deck.js / touch|Open|
|10|P2 requirement|22 / 35.38|seated perspective, free look, panel movement, zoom, interactions, shared state, mobile performance|deck.js / future UI suite|Deferred until systems stable|
|11|P0 requirement|26–28 / 35.30–34|dry flight, GA, full clean flight, natural exhaustion, failures, standby, mode transitions, telemetry, rerouting, migration, monitor, mobile, final regression, Pages|TEST_RESULTS.md|Only explicit run results count|
|12–14|P0 governance|1,2,29–35 / 35.36|preserve backlog and Dispatch, traceability, lock, backups, commits, regression, release verification, schedule, Arabic delta and next action|NEXT_ACTION.md AUTOMATION_STATUS.md|Ongoing|
