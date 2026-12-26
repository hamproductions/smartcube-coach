"""Summary of a run in headless Chrome. No photo of the window is possible there, so only the times inside the page."""
import json, sys
from pathlib import Path

here = Path(__file__).parent
label, speed = sys.argv[1], float(sys.argv[2])
page = json.loads((here / f'results/raw/{label}.chrome.json').read_text())
page = json.loads(page) if isinstance(page, str) else page

def spread(values):
    ordered = sorted(values)
    at = lambda share: round(ordered[min(len(ordered) - 1, int(share * len(ordered)))], 1)
    return {'median': at(.5), 'p95': at(.95), 'max': round(ordered[-1], 1), 'count': len(ordered)}

waits, turns, draws = [], 0, list(page['draws'])
for at, count in page['arrivals']:
    turns += count
    while draws and draws[0][1] < turns:
        draws.pop(0)
    if not draws:
        break
    waits.append(draws[0][0] - at)
gaps = [b - a for a, b in zip(page['frames'], page['frames'][1:])]
summary = {'label': label, 'speed': speed, 'turnsSent': turns, 'turnsShown': page['turns'], 'packetToDrawnFrameMs': spread(waits), 'frameGapMs': spread(gaps), 'gapsOver50ms': sum(gap > 50 for gap in gaps)}
(here / 'results' / f'{label}.json').write_text(json.dumps(summary, indent=1) + '\n')
print(json.dumps(summary, indent=1))
