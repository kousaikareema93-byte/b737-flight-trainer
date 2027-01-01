"""Check the work queue against the frozen baseline and count live status only."""
from pathlib import Path
from collections import Counter

def table(path):
    return [s.split('|')[1:-1] for s in Path(path).read_text().splitlines()
            if s.startswith('|')]

def check(trace, queue):
    assert len(trace)==200 and all(len(r)==11 for r in trace)
    indexed={r[0]:r for r in trace}
    assert len(indexed)==200
    initial={k for k,r in indexed.items() if r[3]=='مفتوح'}
    assert len(initial)==len(queue)==105
    seen=set()
    for n,(rank,k,label,owner,deps,reason) in enumerate(queue,1):
        assert int(rank)==n and k in initial-seen and label==indexed[k][2],k
        assert owner in {'د','م','أ','ج','ي','ص','خ','ن'} and reason.strip(),k
        needs=set() if deps=='-' else set(deps.split(','))
        assert needs<=seen,(k,needs-seen)
        if indexed[k][5]=='مثبت بالنطاق':
            if k in {"35.36","A33-P1"}:
                assert all(indexed[d][5]=="مثبت بالنطاق" for d in seen),k
            assert all(indexed[d][5]=='مثبت بالنطاق' for d in needs),k
        seen.add(k)
    for k,row in indexed.items():
        assert row[5] in {'مفتوح','مثبت بالنطاق'},k
        if row[5]!=row[3]:
            assert all(v.strip() not in ('','—','-') for v in row[6:]),k
            if row[5]=='مثبت بالنطاق':
                proof=Path(row[9])
                assert proof.resolve().is_relative_to(Path('tests/evidence').resolve()),k
                assert proof.is_file() and proof.stat().st_size,k
    return Counter(r[5] for r in trace)

if __name__=='__main__':
    trace=table('TRACE_200.md')[2:]
    queue=[r for r in table('CLOSURE.md') if r[0].isdigit()]
    print(check(trace,queue))
    print('Closed since baseline:',[r[0] for r in trace if r[3]!=r[5] and r[3]=='مفتوح'])
    print('Reopened since baseline:',[r[0] for r in trace if r[3]!=r[5] and r[5]=='مفتوح'])
    feedback=table('FEEDBACK.md')[2:]
    issues={r[0] for r in table('RECURRING_ISSUES.md') if r[0].startswith('R') and r[0][1:].isdigit()}
    mapped={i for row in feedback for i in row[0].split()}
    assert len(issues)>=68 and issues==mapped,issues^mapped
    for row in feedback:
        assert set(row[1].split())<={r[0] for r in trace},row
    print(len(mapped),'field reports mapped')
