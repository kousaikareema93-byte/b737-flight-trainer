# Post-beta acceptance supplement to the 21 workstreams, 35 axes and TRACE_200
72 pre-test gates (training only). Import export 8 unchanged. Reproduce GS 4.18 ±0.02 kt and H delta −7.1 ±0.1 m. Touch both pedals 100%, release and tap RUN. Require retained input, decreasing GS to zero within 2 simulated seconds, positive elapsed time and no automatic clearance. Explicitly recover outside ±6 m and ±6° to H, stop within the original 52–78 m zone, obtain Ground clearance and drive to S1 under 10 kt (4 kt near stand), within 4 m lateral and 5 m longitudinal, zero GS. Require parking clearance, brake, alternate power, shutdown, both reviews, completion, retained contact and historical points. No internal state injection. Actual Android independent. Prior M1–M3, B1 and G1 still apply.

72a. The old touch center handler zeroed toe sliders at finger release. RUN rejected EXIT beyond y=72 without both pedals at 100%, idle or equivalent brake. A forced pause there and the old recovery guidance also left no recovery for bad alignment. Old H display used y=65, orange line and last stop y=78. Use the displayed y=65 for both line and last permitted stop, tightening the old upper limit. Same ±6 m and ±6° checks. Synthetic tug repositions at up to 1 m/s and 5°/s to 20 m before H (25 before docking target), stationary request only, no radio credit, brake cancels. This aid is neither aircraft physics nor a real towing procedure. Arrival toe sliders retain input, HOLD remains momentary. Speed, path and H violations recorded without a freeze. Off-route detection uses centre point only. Taxi-out still separate.
Export 8 offline Chromium 360: old and new same start. Old touch release and RUN returned 0%, GS 4.2. Revised retained 100%, stopped at −7.4 m. SIM TOW, self taxi to H 5.4 m short, Arrival Ground readback, S1 3.4 m short XTK 0, parking clearance, attempted shutdown denied before APU GEN, both engines stopped after transfer. Reviews and 16/16 closure with contact unchanged and 15 points in resulting export. Does not validate real Android or a fresh entire flight.

## Scope after batch 72
This is the supplemental register. MASTER_21, AXIS_COVERAGE, TRACE_200, RECURRING_ISSUES and their original evidence remain authoritative for unchanged rows. Stable baseline 22a1c2c, beta aace430196, backup 9ad5626. Status is local to these scenarios. Regression means a reported failure in a previously working path, not attribution to a particular revision. No Android retest yet.

|Finding|Priority|Work|Status|Observed or requested / evidence still needed|
|---|---|---|---|---|
|BETA-01|High|T16|Open|Stepwise flap extension, test gear and speed sequence|
|BETA-02|High|T16|Partially Implemented|Show flap limits throughout approach|
|BETA-03|High|T17|Open|Go around actions beyond path tracking|
|BETA-04|High|T16|Open|Gear and flap sequence after missed approach|
|BETA-05|High|T17|Open|Missed approach notification and new clearance|
|BETA-06|High|T10|Open|Compare predictions at identical timestamps|
|BETA-07|High|T10|Partially Implemented|Reserve alert present, contingency guidance pending|
|BETA-08|High|T14|New Requirement|Autobrake selector and briefing|
|BETA-09|High|T14|Open|Reverse guidance and independent levers|
|BETA-10|High|T14,T15|Partially Implemented|Export 8 no brake lock required, other phases pending|
|BETA-11|High|T18,R064|Partially Implemented|Focused taxi-in map and controls, physical phone and taxi-out pending|
|BETA-12|Critical|IN3,T18|Partially Implemented|XTK and overrun events, recovery. Wheel geometry, boundaries at all exits pending|
|BETA-13|Critical|IN3,T18|Partially Implemented|H overrun retained, stop and re-approach required. Need fresh crossings both routes|
|BETA-14|Critical|T18,R059|Partially Implemented|Reproduced export 8, af8e345 recovered. Real phone retest pending|
|BETA-15|Critical|T18,R062|Partially Implemented|Arrival sliders retain touch value. HOLD still momentary. Test Android|
|BETA-16|High|T01|Partially Implemented|RUN rejection in FDR when recording and bounded event log, test all gates|
|BETA-17|Medium|T05|Open|Identify and explain purple 12 on PFD|

### Other work retained
A §§4–6 recovery, B §§7–11 T11/T18/T19 (19 stages, airport diagram, external views and hardware-style controls open). C §§12–17 T06–15, manual and assisted trials separate, genuine Autoland unverified, braking and spoilers open. D §§18–20 T02–10 performance and fuel open. E §§21–26 T16–19 procedures, levels, ATC, systems, securing. F §§27–31 T01/T20/T21 monitoring, replay, scoring, transport. G §32–33 requires per-device fidelity catalog, references and dependencies. H above. I §§35–38 and J §§39–42 use AC table below. No reduction of 35 axes, Dispatch, 3D cockpit, R055–068 or prior criteria.

Export 8 contains a retry. Planned landing 2966 vs contact 1689.96 kg gives −1276.04 kg. After contact to saved state 40.68 kg further burn. Final reserve 1800 vs saved 1649.28. No attribution to missed approach without paired runs.
