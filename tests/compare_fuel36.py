"""Compare paired public23 stdout logs. First ground sample is not exact contact."""
import re
import sys
from pathlib import Path


def read(path, missed):
    text = Path(path).read_text()
    assert 'Traceback' not in text
    assert re.findall(r'^completed (\d+)$', text, re.M) == [str(n) for n in [*range(1,14), *([13] if missed else []), 14, 15, 16]]
    assert ('GA reacquired final and new landing clearance' in text) == missed
    assert 'Closed []' in text
    lines = text.splitlines()
    def row(prefix):
        return next(line for line in lines if line.startswith(prefix))
    settings = tuple(row(key) for key in ('702 VAW702 ', 'VAW702 OMDB ', 'Card ', 'Energy '))
    def sample(line):
        h, m, s = map(int, re.search(r'(\d+):(\d+):(\d+) · ', line).groups())
        return h*3600 + m*60 + s, float(re.search(r'([\d.]+) KG FUEL', line)[1])
    final = next(line for line in lines if '5000 FT · 0 FPM' in line and '9.6 NM TO GO' in line)
    after = text.split('Handoff Ⅱ', 1)[1].splitlines()
    ground = next(line for line in after if '· GROUND ·' in line and 'KG FUEL' in line)
    start, end = sample(final), sample(ground)
    assert end[0] > start[0] and start[1] > end[1] >= 0
    return settings, start, end


if __name__ == '__main__':
    direct, go = [read(path, missed) for path, missed in zip(sys.argv[1:], (False, True))]
    assert direct[0] == go[0]
    print(direct[0])
    effects = []
    for name, (_, start, end) in zip(('direct', 'GA'), (direct, go)):
        effects.append((end[0]-start[0], start[1]-end[1]))
        print(name, start, end, 'seconds and kg', *effects[-1])
    print('GA minus direct (seconds, kg)', *(round(y-x, 1) for x, y in zip(*effects)))
