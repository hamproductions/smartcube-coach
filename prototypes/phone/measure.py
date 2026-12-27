"""Runs one prototype app, waits for its numbers and prints a summary. Usage: measure.py <app> <label> [speed] [seconds]"""
import json, os, statistics as st, subprocess, sys, time
from pathlib import Path

here = Path(__file__).parent
app, label = Path(sys.argv[1]).resolve(), sys.argv[2]
speed = sys.argv[3] if len(sys.argv) > 3 else '1'
seconds = sys.argv[4] if len(sys.argv) > 4 else '40'
raw = here / 'results/raw' / f'{label}.json'
raw.parent.mkdir(parents=True, exist_ok=True)
raw.unlink(missing_ok=True)

def webkit():
    rows = subprocess.run(['ps', '-Ao', 'pid=,time=,rss=,comm='], capture_output=True, text=True).stdout.splitlines()
    out = {}
    for row in rows:
        pid, clock, rss, name = row.split(None, 3)
        if 'com.apple.WebKit' in name:
            parts = [float(part) for part in clock.replace('-', ':').split(':')]
            out[int(pid)] = (sum(value * 60 ** power for power, value in enumerate(reversed(parts))), int(rss) / 1024, name.rsplit('.', 1)[-1])
    return out

def footprint(pid):
    rows = subprocess.run(['ps', '-o', 'rss=', '-p', str(pid)], capture_output=True, text=True).stdout.split()
    return int(rows[0]) / 1024 if rows else 0

device = os.environ.get('BENCH_DEVICE')
helpers, memory = {}, 0
if device:
    bundle = 'net.hamsan.cubeshell.bench'
    control = ['xcrun', 'devicectl', 'device']
    fresh = f'{int(time.time())}-{raw.name}'
    env = {'BENCH_OUT': fresh, 'BENCH_SPEED': speed, 'BENCH_SECONDS': seconds}
    with open(raw.with_suffix('.log'), 'w') as log:
        subprocess.run([*control, 'process', 'launch', '--device', device, '--terminate-existing', '--console', '-e', json.dumps(env), bundle], stdout=log, stderr=log, timeout=float(seconds) / float(speed) + 90)
    for ending in ('', '.png'):
        (raw.parent / (raw.name + ending)).unlink(missing_ok=True)
        subprocess.run([*control, 'copy', 'from', '--device', device, '--domain-type', 'appDataContainer', '--domain-identifier', bundle, '--source', f'Documents/{fresh}{ending}', '--destination', str(raw.parent / (raw.name + ending))], capture_output=True)
    process = None
else:
    before = webkit()
    binary = next(path for path in (app / 'Contents/MacOS').iterdir() if path.is_file())
    process = subprocess.Popen([str(binary)], env={**os.environ, 'BENCH_OUT': str(raw), 'BENCH_SPEED': speed, 'BENCH_SECONDS': seconds, 'BENCH_CAMERA': 'window' if app.name == 'native.app' else 'view'}, stdout=subprocess.DEVNULL, stderr=open(raw.with_suffix('.log'), 'w'))
    deadline = time.time() + float(seconds) + 75
    while process.poll() is None and time.time() < deadline:
        now = {pid: row for pid, row in webkit().items() if pid not in before}
        helpers.update(now)
        memory = max(memory, footprint(process.pid) + sum(row[1] for row in now.values()))
        time.sleep(0.25)
    if process.poll() is None:
        process.kill()
        sys.exit(f'{label}: no result in time, see {raw.with_suffix(".log")}')
if not raw.exists():
    sys.exit(f'{label}: ended without numbers, exit {process and process.returncode}\n' + raw.with_suffix('.log').read_text()[-1500:])
data = json.loads(raw.read_text())
if data['page'].get('error'):
    sys.exit(f"{label}: {data['page']['error']}")

if data['visibleShare'] < 1:
    sys.exit(f"{label}: rejected, the window was on screen only {data['visibleShare']:.0%} of the time")

def spread(values):
    ordered = sorted(values)
    at = lambda share: round(ordered[min(len(ordered) - 1, int(share * len(ordered)))], 1)
    return {'median': at(.5), 'p95': at(.95), 'max': round(ordered[-1], 1), 'count': len(ordered)}

seen, level, shown = 0, 0, []
for at, next_level in data['levels']:
    seen += (int(next_level) - level) % 4
    level = int(next_level)
    while len(shown) < min(seen, len(data['sent'])):
        shown.append(at - data['sent'][len(shown)])
def in_page(page):
    waits, turns, draws = [], 0, iter(page['draws'])
    drawn = next(draws, None)
    for at, count in page['arrivals']:
        turns += count
        while drawn and drawn[1] < turns:
            drawn = next(draws, None)
        if not drawn:
            break
        waits.append(drawn[0] - at)
    return spread(waits)

gaps = [b - a for a, b in zip(data['ticks'], data['ticks'][1:])]
frame = st.median(gaps)
duration = (data['ticks'][-1] - data['ticks'][0]) / 1000
summary = {
    'label': label, 'speed': float(speed), 'turnsSent': len(data['sent']), 'turnsShown': seen,
    'turnToPixelMs': spread(shown), 'packetToDrawnFrameMs': in_page(data['page']), 'coldStartMs': round(data['readyMs']),
    'framesPerSecond': round(len(gaps) / duration, 1), 'frameMs': round(frame, 2),
    'framesOnTimePercent': round(100 * sum(gap < 1.5 * frame for gap in gaps) / len(gaps), 2), 'frameGapMs': spread(gaps),
    'gapsOver50ms': sum(gap > 50 for gap in gaps),
    'processorSecondsPerMinute': None if device else round((data['cpuSeconds'] + sum(row[0] for row in helpers.values())) / (duration + 2) * 60, 1),
    'memoryMb': None if device else round(memory), 'probeIntervalMs': round(duration * 1000 / data['grabs'], 2),
    'appMb': round(sum(path.stat().st_size for path in app.rglob('*') if path.is_file() and not path.is_symlink()) / 1e6, 1)
}
(here / 'results' / f'{label}.json').write_text(json.dumps(summary, indent=1) + '\n')
print(json.dumps(summary, indent=1))
