"""Compare UI omission, corrected circuit and descending entry at matched FDR events."""
import json,sys
def rows(path):
    return [r for part in json.load(open(path))['parts'] for r in part['rows']]
def circuit(path):
    data=rows(path)
    start=next(i for i,r in enumerate(data) if r['event']=='SIM GO AROUND')
    end=next(i for i,r in enumerate(data[start:],start) if not r['ga'])
    leg=data[start:end+1]
    gaps=[b['time']-a['time'] for a,b in zip(leg,leg[1:])]
    assert min(gaps)>=0 and max(gaps)<.101
    a,b=leg[0],leg[-1]
    print('GA to axis',round(a['altFt']),round(a['vsFpm']),round(b['time']-a['time'],1),round(a['fuel']-b['fuel'],3),min(x['gear'] for x in leg),min(x['flapAct'] for x in leg),'max gap',round(max(gaps),3))
    return leg
bad,good,low=map(circuit,sys.argv[1:])
for k in ('time','kg','fuel','wind','cg','ias','altFt','heading','gear','flapAct','mcpIAS','alongNm','crossNm'):
    assert bad[0][k]==good[0][k]
assert all(x['gear']==1 and x['flapAct']==30 and not x['gaStep'] for x in bad)
for data in (good,low):
    assert data[-1]['gaStep']==7
    assert any(x['flapAct']==5 and x['gear']==0 for x in data)
assert low[0]['vsFpm']<0
up=next(x for x in low if x['gear']<1)
print('First gear travel',round(up['altFt']),round(up['vsFpm']))
assert up['altFt']>low[0]['altFt'] and up['vsFpm']>0
