"""Read-only summary. Sampled data cannot rule out a transient between frames."""
from pathlib import Path
import sys,json
rec=json.loads(Path(sys.argv[1]).read_bytes())
rows=[r for part in rec['parts'] for r in part['rows']]
print('FDR',rec['flight'],len(rows),rows[0]['time'],rows[-1]['time'])
for i in sorted(set(r['stage'] for r in rows)):
    a=[r for r in rows if r['stage']==i]
    print('stage',i,'time',round(a[-1]['time']-a[0]['time'],2),'max IAS',round(max(x['ias'] for x in a),2),'max altitude',round(max(x['altFt'] for x in a),1),'fuel samples',round(a[0]['fuel'],2),round(a[-1]['fuel'],2))
for stage in (10,13,14):
    for flap in (0,1,2,5,10,15,25,30,40):
        speeds=[r['ias'] for r in rows if r['stage']==stage and r['flapAct']==flap]
        if speeds:print(stage,'ACT',flap,'max observed IAS',round(max(speeds),2))
for r in rows:
    if r['event'] in ('LIFTOFF','CONTACT'):
        print(r['event'],{k:round(r[k],3) for k in ['time','ias','gs','pitch','pathDeg','aoaDeg','fuel']},'N1',r['engines'][0]['n1'],'normal',r['forces']['normal'],'impact',r['impactFpm'])
print('ACT moves away from unchanged SEL',sum(a['flapSel']==b['flapSel'] and abs(b['flapAct']-b['flapSel'])>abs(a['flapAct']-a['flapSel'])+.001 for a,b in zip(rows,rows[1:])))
assisted=[r for r in rows if r['forces'] and r['forces'].get('flareAT')]
if assisted:
    print('SIM FLARE A/T samples',len(assisted),'first idle request ft',next((r['fieldHeightFt'] for r in assisted if r['forces']['retard']),None))
    for i in range(2):
        levers=[r['engines'][i]['lever'] for r in assisted]
        print('lever',i+1,'first/last',levers[0],levers[-1],'increases',sum(b>a for a,b in zip(levers,levers[1:])))
