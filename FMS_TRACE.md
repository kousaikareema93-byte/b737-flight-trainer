# NG SIM · FMS extension · 8c7b456ac0

Additional workstream alongside the original 21 tasks, 35 axes, TRACE_200 and AC-01…10. No change to denominators. Partial means only the specified behaviour was exercised. Open includes existing code pending validation.

## Supplied references only
- [U13.0](https://studylib.net/doc/27771341/b737ng-fmc-u13-reference-guide), GE RM1222 Dec 2016. Target NG option. CRZ ACT, TO T/D, descent with lower MCP, altitude intervention. No U10.8A fallback.
- [FCOM](https://studylib.net/doc/28181020/b737-ng-flight-crew-operations-manual---vol-2---rev-29) D6-27370-7Q8-VOZ(Q8), 4.10.7–8, option 853–861, page dated Apr 28 2011. FMC level uses VNAV PTH, MCP restriction uses VNAV ALT. Only referenced pages reviewed. No claim of revision equivalence.
- Supplied PMDG B737 FMC Guide ch 8 is a secondary screen reference. Exact U13 legends, individual aircraft options, performance tables and image comparisons remain open.

## Scope by request ID
1 Partial NG reference. 2 Partial CLB/CRZ/DES. 3 Partial keys. 4 Open pilot overwrite and transfer audit. 5 Partial CLB cap identification. 6 Partial climb targets and constraints. 7 Partial CRZ capture, optimum/max/step open. 8 Partial descent, forecast and winds open. 9–10 Open route edits, discontinuities and LNAV response. 11–12 Partial VNAV capture, intervention and mode arbitration still need flight cases. 13 Open manual APPROACH REF. 14 Partial live fuel and T/D, waypoint estimates open. 15–16 Partial ATC and source display, severity and interactive explanations open. 17 Partial matrix below. 18 Partial FDR. 19 Partial Chromium cases C and D. 20 Partial references. 21 Development branch only.

## Logic and evidence
C = tests/fms78.py with engineering export VAW505 OMAA–OEJN. D = tests/vaw242.py with untouched b737-flights-only.json. Both use Chromium controls and exported data. Do not publish flight inputs. D has no climb checkpoint. Saved history shows ALT HOLD 35000 at 1319 s, clearance and lower MCP at 1680 s, reselected VNAV at 1881 s. Old cruise capture released VNAV. Now retain VNAV PTH at FMC cruise and release for descent at T/D with lower MCP and acknowledged arrival. Automatic transition requires separate testing.

D started at 28031 ft, IAS 242.92, 67.26 NM remaining, 2814.69 kg. Original level capture was 5.21 NM past threshold. Pilot drag is necessary in this test. Intermediate no-drag run missed by 5.30 NM. New SIM prediction uses projected closure, height and distance remaining to the existing 9.6 NM training gate, response time and a clean still-air deceleration allowance to 175 kt using (u²−v²)/(2 drag/mass) in SI at midpoint TAS. This is an estimate, no speed or brake override. Initial demand −3260 fpm exceeds clean idle capability. Pilot FLIGHT DETENT gives −3555 available. Captured 3003.96 ft before threshold by 16.04 NM, IAS 242.93, GS 245.78, VS −11.87, 2531.44 kg, 642 FDR rows. Still above approach check speed. Level capture alone does not demonstrate landing or fuel accuracy.

C rejected .87, erased MOD, executed .75, held VNAV PTH at 34999.70 ft, measured Mach .748. No measured 67.6% cap in D. SIM CLB CAP estimates a ceiling from drag, mass, assumed climb and acceleration, CI and density-adjusted available thrust in physics.js EnergyPlan.schedule. Application in motion.js is conditional on training options and coupled climb. D shows OFF. Need original climb FDR to attribute that observation.

## Functional matrix · initial inventory
Open rows are test obligations. A dash marks unverified mapping. FIELD covers editable registry entries, not contextual LSK branches.

Page|Button/field|Function|Input|Validation|Calculation|Output|Systems|Activation|FDR|Reference|Test|Status
---|---|---|---|---|---|---|---|---|---|---|---|---
CRZ|EXEC|commit Mach|MOD|.40–.82 SIM|Mach to IAS|active target|AP AT PFD|PERF and EXEC|CDU CRZ EXEC|U13 CRZ|C|Partial
CRZ|ERASE|cancel|MOD|pending|discard|ACT|FMC|MOD|CDU CRZ ERASE|U13|C|Partial
CRZ|level|retain VNAV|FMC FL|capture|level latch|VNAV PTH|FMA AP|VNAV at CRZ|VNAV CAPTURE 35000|FCOM 4.10|C|Partial
DES|drag cue|required descent|state and MCP|arrival acknowledged|above|rate and warning|VNAV coach|coupled descent|fms.descent|SIM|D|Partial
POS INIT|2L|posRef|scratchpad|audit cduLsk|—|FMC posRef|FMC|page + LSK|—|NG review|pending posRef|Open
POS INIT|4R|irsPos|scratchpad|audit cduLsk|—|FMC irsPos|FMC|page + LSK|—|NG review|pending irsPos|Open
RTE|1L|rteO|scratchpad|audit cduLsk|—|FMC rteO|FMC|page + LSK|—|NG review|pending rteO|Open
RTE|1R|rteD|scratchpad|audit cduLsk|—|FMC rteD|FMC|page + LSK|—|NG review|pending rteD|Open
RTE|2R|fltNo|scratchpad|audit cduLsk|—|FMC fltNo|FMC|page + LSK|—|NG review|pending fltNo|Open
DEP/ARR|1L|rwy|scratchpad|audit cduLsk|—|FMC rwy|FMC|page + LSK|—|NG review|pending rwy|Open
PERF INIT|1L|towGW|scratchpad|audit cduLsk|—|FMC towGW|FMC|page + LSK|—|NG review|pending towGW|Open
PERF INIT|1R|crzFL|scratchpad|audit cduLsk|—|FMC crzFL|FMC|page + LSK|—|NG review|pending crzFL|Open
PERF INIT|3L|zfw|scratchpad|audit cduLsk|—|FMC zfw|FMC|page + LSK|—|NG review|pending zfw|Open
PERF INIT|4L|reserves|scratchpad|audit cduLsk|—|FMC reserves|FMC|page + LSK|—|NG review|pending reserves|Open
PERF INIT|5L|ci|scratchpad|audit cduLsk|—|FMC ci|FMC|page + LSK|—|NG review|pending ci|Open
N1 LIMIT|1L|n1to|scratchpad|audit cduLsk|—|FMC n1to|FMC|page + LSK|—|NG review|pending n1to|Open
TAKEOFF REF|1L|flaps|scratchpad|audit cduLsk|—|FMC flaps|FMC|page + LSK|—|NG review|pending flaps|Open
TAKEOFF REF|1R|v1|scratchpad|audit cduLsk|—|FMC v1|FMC|page + LSK|—|NG review|pending v1|Open
TAKEOFF REF|2R|vr|scratchpad|audit cduLsk|—|FMC vr|FMC|page + LSK|—|NG review|pending vr|Open
TAKEOFF REF|3R|v2|scratchpad|audit cduLsk|—|FMC v2|FMC|page + LSK|—|NG review|pending v2|Open
TAKEOFF REF|3L|toCG|scratchpad|audit cduLsk|—|FMC toCG|FMC|page + LSK|—|NG review|pending toCG|Open
ARRIVALS|1R|arrivalRwy|scratchpad|audit cduLsk|—|FMC arrivalRwy|FMC|page + LSK|—|NG review|pending arrivalRwy|Open
CLB|1L|clbIAS|scratchpad|checkWorksheet|—|FMC clbIAS|VNAV|page + LSK|CDU MOD|NG review|pending clbIAS|Open
CLB|2L|clbAlt|scratchpad|checkWorksheet|—|FMC clbAlt|VNAV|page + LSK|CDU MOD|NG review|pending clbAlt|Open
CRZ|1L|targetFL|scratchpad|checkWorksheet|—|FMC targetFL|VNAV|page + LSK|CDU MOD|NG review|pending targetFL|Open
CRZ|2L|crzMach|scratchpad|checkWorksheet|—|FMC crzMach|VNAV|page + LSK|CDU MOD|NG review|C|Partial
DES|1L|desIAS|scratchpad|checkWorksheet|—|FMC desIAS|VNAV|page + LSK|CDU MOD|NG review|pending desIAS|Open
DES|2L|desAlt|scratchpad|checkWorksheet|—|FMC desAlt|VNAV|page + LSK|CDU MOD|NG review|pending desAlt|Open
HOLD|1L|holdFix|scratchpad|audit cduLsk|—|FMC holdFix|FMC|page + LSK|—|NG review|pending holdFix|Open
HOLD|2L|holdCourse|scratchpad|audit cduLsk|—|FMC holdCourse|FMC|page + LSK|—|NG review|pending holdCourse|Open
HOLD|3L|holdTurn|scratchpad|audit cduLsk|—|FMC holdTurn|FMC|page + LSK|—|NG review|pending holdTurn|Open
HOLD|4L|holdTime|scratchpad|audit cduLsk|—|FMC holdTime|FMC|page + LSK|—|NG review|pending holdTime|Open
FIX|1L|refFix|scratchpad|audit cduLsk|—|FMC refFix|FMC|page + LSK|—|NG review|pending refFix|Open
FIX|2L|refRad|scratchpad|audit cduLsk|—|FMC refRad|FMC|page + LSK|—|NG review|pending refRad|Open
FIX|3L|refDist|scratchpad|audit cduLsk|—|FMC refDist|FMC|page + LSK|—|NG review|pending refDist|Open
FIX2|1L|refFix2|scratchpad|audit cduLsk|—|FMC refFix2|FMC|page + LSK|—|NG review|pending refFix2|Open
FIX2|2L|refRad2|scratchpad|audit cduLsk|—|FMC refRad2|FMC|page + LSK|—|NG review|pending refRad2|Open
FIX2|3L|refDist2|scratchpad|audit cduLsk|—|FMC refDist2|FMC|page + LSK|—|NG review|pending refDist2|Open
CDU|CLR|cduKey|pilot|context|—|display|CDU|key|—|NG review|key CLR|Open
CDU|DEL|cduKey|pilot|context|—|display|CDU|key|—|NG review|key DEL|Open
CDU|NEXT|cduKey|pilot|context|—|display|CDU|key|—|NG review|key NEXT|Open
CDU|PREV|cduKey|pilot|context|—|display|CDU|key|—|NG review|key PREV|Open
CDU|SP|cduKey|pilot|context|—|display|CDU|key|—|NG review|key SP|Open
CDU|+/-|cduKey|pilot|context|—|display|CDU|key|—|NG review|key +/-|Open
CDU|MENU|cduKey|pilot|context|—|display|CDU|key|—|NG review|key MENU|Open
CDU|ESC|cduKey|pilot|context|—|display|CDU|key|—|NG review|key ESC|Open
CDU|HELP|cduKey|pilot|context|—|display|CDU|key|—|NG review|key HELP|Open
CDU|A|cduKey|pilot|context|—|display|CDU|key|—|NG review|key A|Open
CDU|B|cduKey|pilot|context|—|display|CDU|key|—|NG review|key B|Open
CDU|C|cduKey|pilot|context|—|display|CDU|key|—|NG review|key C|Open
CDU|D|cduKey|pilot|context|—|display|CDU|key|—|NG review|key D|Open
CDU|E|cduKey|pilot|context|—|display|CDU|key|—|NG review|key E|Open
CDU|F|cduKey|pilot|context|—|display|CDU|key|—|NG review|key F|Open
CDU|G|cduKey|pilot|context|—|display|CDU|key|—|NG review|key G|Open
CDU|H|cduKey|pilot|context|—|display|CDU|key|—|NG review|key H|Open
CDU|I|cduKey|pilot|context|—|display|CDU|key|—|NG review|key I|Open
CDU|J|cduKey|pilot|context|—|display|CDU|key|—|NG review|key J|Open
CDU|K|cduKey|pilot|context|—|display|CDU|key|—|NG review|key K|Open
CDU|L|cduKey|pilot|context|—|display|CDU|key|—|NG review|key L|Open
CDU|M|cduKey|pilot|context|—|display|CDU|key|—|NG review|key M|Open
CDU|N|cduKey|pilot|context|—|display|CDU|key|—|NG review|key N|Open
CDU|O|cduKey|pilot|context|—|display|CDU|key|—|NG review|key O|Open
CDU|P|cduKey|pilot|context|—|display|CDU|key|—|NG review|key P|Open
CDU|Q|cduKey|pilot|context|—|display|CDU|key|—|NG review|key Q|Open
CDU|R|cduKey|pilot|context|—|display|CDU|key|—|NG review|key R|Open
CDU|S|cduKey|pilot|context|—|display|CDU|key|—|NG review|key S|Open
CDU|T|cduKey|pilot|context|—|display|CDU|key|—|NG review|key T|Open
CDU|U|cduKey|pilot|context|—|display|CDU|key|—|NG review|key U|Open
CDU|V|cduKey|pilot|context|—|display|CDU|key|—|NG review|key V|Open
CDU|W|cduKey|pilot|context|—|display|CDU|key|—|NG review|key W|Open
CDU|X|cduKey|pilot|context|—|display|CDU|key|—|NG review|key X|Open
CDU|Y|cduKey|pilot|context|—|display|CDU|key|—|NG review|key Y|Open
CDU|Z|cduKey|pilot|context|—|display|CDU|key|—|NG review|key Z|Open
CDU|0|cduKey|pilot|context|—|display|CDU|key|—|NG review|key 0|Open
CDU|1|cduKey|pilot|context|—|display|CDU|key|—|NG review|key 1|Open
CDU|2|cduKey|pilot|context|—|display|CDU|key|—|NG review|key 2|Open
CDU|3|cduKey|pilot|context|—|display|CDU|key|—|NG review|key 3|Open
CDU|4|cduKey|pilot|context|—|display|CDU|key|—|NG review|key 4|Open
CDU|5|cduKey|pilot|context|—|display|CDU|key|—|NG review|key 5|Open
CDU|6|cduKey|pilot|context|—|display|CDU|key|—|NG review|key 6|Open
CDU|7|cduKey|pilot|context|—|display|CDU|key|—|NG review|key 7|Open
CDU|8|cduKey|pilot|context|—|display|CDU|key|—|NG review|key 8|Open
CDU|9|cduKey|pilot|context|—|display|CDU|key|—|NG review|key 9|Open
CDU|.|cduKey|pilot|context|—|display|CDU|key|—|NG review|key .|Open
CDU|/|cduKey|pilot|context|—|display|CDU|key|—|NG review|key /|Open
IDENT|contextual LSK|page audit|—|—|—|—|FMC|—|—|U13 review|pending|Open
POS REF|contextual LSK|page audit|—|—|—|—|FMC|—|—|U13 review|pending|Open
RTE LEGS|contextual LSK|page audit|—|—|—|—|FMC|—|—|U13 review|pending|Open
DEP/ARR INDEX|contextual LSK|page audit|—|—|—|—|FMC|—|—|U13 review|pending|Open
DEPARTURES|contextual LSK|page audit|—|—|—|—|FMC|—|—|U13 review|pending|Open
DES FORECAST|contextual LSK|page audit|—|—|—|—|FMC|—|—|U13 review|pending|Open
APPROACH REF|contextual LSK|page audit|—|—|—|—|FMC|—|—|U13 review|pending|Open
PROGRESS|contextual LSK|page audit|—|—|—|—|FMC|—|—|U13 review|pending|Open
RTE DATA|contextual LSK|page audit|—|—|—|—|FMC|—|—|U13 review|pending|Open
NAV DATA|contextual LSK|page audit|—|—|—|—|FMC|—|—|U13 review|pending|Open
INIT/REF INDEX|contextual LSK|page audit|—|—|—|—|FMC|—|—|U13 review|pending|Open

D continuation after level capture. Returned speed brake to DOWN, completed PM review, acknowledged Expect approach at OBBI, set MCP IAS to current training VAPP 142, observed 167.7 kt at 12.1 NM. Selected gear DOWN, observed each actual flap stop 1/2/5/10/15/25/30 and armed speed brake. At 9.6 NM IAS 142.4, 3004 ft, VS +2 fpm. PM accepted, exported stage 14. No touchdown claim. This run includes pilot actions absent in the baseline, so the distance gain is not a controlled software-only delta.

## 80 · 2da9a2620b · tests/evidence/fms80.txt
Page|Button/field|Function|Input|Validation|Calculation|Output|Systems|Activation|FDR|Reference|Test|Status
---|---|---|---|---|---|---|---|---|---|---|---|---
DES|T/D release|show blockers|OFP, radio, MCP|active VNAV at cruise|T/D minus along|CRZ HOLD or DES READY|AP, coach|cruise latch|fms.release and VNAV DES T/D|U13 and FCOM above, ACK is SIM training policy|tests/tod80.py VAW574 export from 79|Partial
APPROACH REF|4R|manual FLAPS/VREF|scratchpad|match SIM EFB|existing Arrival.speeds|stored entry and VAPP|CDU, recorder|AC power, current plan and load|CDU APPROACH REF REJECT or 4R|SIM validation only|tests/ref80.py VAW242|Partial

T/D retry starts just beyond calculated T/D. Withheld ACK blocks clock, not evidence of moving flight without clearance. With ACK and unchanged MCP require level within 5 ft, then actual descent below 34800 with negative VS and exactly one release after selecting 3000. No VNAV re-selection. Pre-T/D arming and intervention remain open. For 4R require rejection at reference minus one, acceptance at displayed value and unchanged motion, throttle quadrant and MCP. No independent VREF calibration.

## 81 · ce03ce55a7 · tests/evidence/fms81.txt
Page|Button/field|Function|Input|Validation|Calculation|Output|Systems|Activation|FDR|Reference|Test|Status
---|---|---|---|---|---|---|---|---|---|---|---|---
CRZ|MCP ALT|preselect|pilot|locked FMC cruise, selected altitude at least OFP intercept and below cruise|preserve level and cruise speed source|T/D review|coach, PM, VNAV|stage 11|fms.release|FCOM 4.10 and SIM gate|preselect81|Partial
CRZ|ALT INTV and VNAV reselect|protect level|MCP|Arrival ACK pending|retain latch|reject with reason|AP|coupled cruise lower MCP|MODE REJECT|SIM clearance policy, not aircraft interlock|preselect81|Partial

Run tests/preselect81.py with the 79 VAW574 export. Last intermediate cruise point, 24.8 NM to T/D. Require both premature releases rejected, less than 5 ft deviation through T/D, unchanged PM and fuel checks, exactly one release on ACK and negative VS below 34800 ft. No early descent clearance scenario validated. No operational authorization implied.

## 82–83 · local SIM axis · VAW574 OMAA–OEJN
Page|Button/field|Function|Input|Validation|Calculation|Output|Systems|Activation|FDR|Reference|Test|Status
---|---|---|---|---|---|---|---|---|---|---|---|---
LEGS|1R and 6L|stage and cancel|230/FL320B|local active fix|legLimit|pending only|CDU|before EXEC|MOD and ERASE|existing SIM subset|legs82.py|Partial
LEGS|EXEC|activate limit|MOD|check passed fixes including deletions|compare union of keys|ACT or reject|FMC VNAV|EXEC|EXEC or REJECT|SIM data integrity|legs82.py|Partial
CLB|ALT INTV|resume after MCP stop|35000|coupled VNAV ALT|keep ceiling and speed|cross TDX01|AP and AT|after 30000 capture|MODE SELECT, legLimit|FCOM 4.10 mode distinction, training logic|legs82.py|Partial

Reproduce with python tests/legs82.py and the batch 79 trip export. The intermediate MCP selection is a pilot exercise under existing climb clearance. The SIM test preserves an executed LEGS ceiling on intervention. No claim that all U13 options behave identically. Require VNAV ALT within 5 ft before 174.2 NM, unchanged ACT during pending DELETE, crossing at or below 32000 ft and 230 kt at display precision, continued climb after sequencing. A delayed EXEC must reject changes to a fix already passed. Training axis only. Geographic restrictions, early descent clearance, exact U13 layout and Android remain open.

## 84–85 · climb bands and component edits
Page|Button/field|Function|Input|Validation|Calculation|Output|Systems|Activation|FDR|Reference|Test|Status
---|---|---|---|---|---|---|---|---|---|---|---|---
CLB|MCP ALT|intermediate capture|30000|inside feasible climb interval|VNAV speed until selected level|VNAV ALT|AP, AT|before TDX01|legLimit, mode|FCOM mode distinction and training model|BAND84|Partial
LEGS|1R|replace speed|230/|requires stored or pending altitude|merge with MOD first|230/FL310B|VNAV|EXEC|MOD, EXEC|PMDG FMC guide 8-28|PARTIAL85|Partial
LEGS|1R|replace altitude|/290A320B|ordered and below cruise|retain displayed speed|240/290A320B|VNAV|EXEC|MOD, EXEC|PMDG 8-28 slash notation, SIM band|PARTIAL85|Partial
LEGS|1R|reject input|scratchpad|no altitude, out of range, reversed band|unchanged|error|FMC|before MOD|REJECT|existing SIM ranges|NEGATIVE85|Partial

Run tests/legs82.py with VAW574 export and each environment switch set to 1 separately (PARTIAL85 with BAND84). 2658108, 21ac653. Reference PMDG B737 FMC Guide, revision 1.4, 23 April 2004, page 8-28 is a secondary simulator source only. Kept existing speed range and below-cruise restriction. No claim of exact U13 entry rules. For BAND84 require 30000 capture within 100 simulation seconds of the specific snapshot, before the fix, within 5 ft. Use display precision for 29000–32000 and 230 maximum at crossing. The PARTIAL85 sample was 230.046 kt, above 230 by 0.046 before rounding. No strict raw-speed compliance claim. Original input unchanged.

## 86 · 7e2cf4d · geographic simulation
Page|Button/field|Function|Input|Validation|Calculation|Output|Systems|Activation|FDR|Reference|Test|Status
---|---|---|---|---|---|---|---|---|---|---|---|---
DES|T/D review|show upcoming limits before tick|ACT fixes|LNAV, ACK, lower MCP|existing profile|SYN2 and SYN3|trainer|release ready|T/D release|SIM forecast|public23 DESC_PAIR|Partial
LEGS|1R|update SYN2 speed then altitude|245/ and /FL145A|MOD not in exported ACT|prior component|245/FL145A|VNAV and AT|EXEC|MOD and EXEC|PMDG 8-28, simulation geometry|geolegs86|Partial

See tests/evidence/geo86.txt. VAW598 reached stage 13 but could not complete it. No bypass. Reused its unmodified descent export in geolegs86.py. Same conditions until the edit, except browser session and recording. SYN2 changed from 250 to 245 knots, both above their respective minimum altitudes. SYN3 retained 230 knots. Changing both inputs is not an isolated altitude sensitivity test. The imported points are synthetic, not AIRAC.

## 87 · idle margin
Page|Button/field|Function|Input|Validation|Calculation|Output|Systems|Activation|FDR|Reference|Test|Status
---|---|---|---|---|---|---|---|---|---|---|---|---
DES|SIM DRAG REQUIRED|identify infeasible idle rate|ACT limit, target IAS, mass, drag, atmosphere|coupled descent with AT, no SPD INTV|Motion.idleRate shared with pitch controller|manual guidance|trainer|negative constrained path, active target at limit|flight samples only|existing SIM model|arrival87.py|Partial

Positive idle estimate during deceleration is the theoretical vertical speed needed to achieve the commanded speed change with idle thrust. Descent control does not command a climb to obtain that change. A transient warning is not a command to leave the lever extended. The trial intentionally held FLIGHT DETENT to intercept, then selected DOWN. At 5404 ft and 250 IAS VAW598 had 3521.6 kg clean at 8.7 NM vs 3062.5 kg at 17.3 NM with additional drag. Different times and positions prevent attributing the entire 459.1 kg delta to spoilers alone. The clean attempt could not advance stage 13. Actual PM blocker was not captured. Repeat from the same saved state with varied stow times. No certified speed or fuel calibration.
94 · SIM DCT Center exercise on da0f4cccdd. Readback does not change MCP or LNAV, pilot sets HDG SEL. See DEPARTURE92.md.
