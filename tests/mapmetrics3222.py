import math,re,sys
s=open(sys.argv[1]).read()
def sample(k):
 line=next(l for l in s.splitlines() if l.startswith('Map '+k))
 print(line)
 coords=re.search(r'AC SIM ([\d.]+) / ([\d.]+)',line)
 x,y=map(float,coords.groups())
 heading=float(re.search(r'HDG (\d+)',line)[1])
 rot=float(re.search(r'rotate\(([\d.]+)',line)[1])
 assert abs(heading-rot)<.51
 return x,y,float(re.search(r'ROUTE LEFT ([\d.]+)',line)[1]),rot
a,b=sample('before'),sample('after')
chord=3440.065*math.acos(math.sin(math.radians(a[0]))*math.sin(math.radians(b[0]))+math.cos(math.radians(a[0]))*math.cos(math.radians(b[0]))*math.cos(math.radians(b[1]-a[1])))
print('geodesic displacement',chord,'progress',a[2]-b[2],'heading change',b[3]-a[3])
assert chord>0 and a[2]>b[2] and abs(b[3]-a[3])>1
