"""Recheck official PDF editions locally. No PDFs are redistributed."""
from pathlib import Path
import hashlib,subprocess,sys
def check(path,digest,pages):
    data=Path(path).read_bytes()
    assert hashlib.sha256(data).hexdigest()==digest,'Different edition or changed bytes. Review required.'
    raw=subprocess.check_output(['pdftotext','-layout',path,'-']).decode().split('\f')
    for number,markers in pages.items():
        body=' '.join(raw[number-1].split())
        for marker in markers:
            assert marker in body,(number,marker)
    print(digest,'verified PDF pages',sorted(pages))
check(sys.argv[1],'c817f0822cbbd1da64ba0901d3a87ce584a6514ba20a6780355f9803e35aa5b9',{
    1:['IM.A.120','Issue: 30','28 Oct 2026'],26:['4.1 B737-800 Model'],27:['CFM56-','7B26'],
    28:['Centre of Gravity Range','Refer to Airplane Flight Manual','Weights and Balance Manual'],
    29:['D631A001.J02','D633A101','D626A001']})
check(sys.argv[2],'22b1746201262dc34bb3ea46ae710b8802aff5c7df45ee73106f6f5ce9eb65bf',{
    1:['D6-58325-7','October 2025'],25:['2.1.3','737-800'],34:['2.2.5','737-800'],
    119:['4.2.5','No Slip Angle','737-800'],
    135:['5.1.4','737-800'],141:['5.2.4','737-800']})
