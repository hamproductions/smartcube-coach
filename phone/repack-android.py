"""Makes the next Android file from a published one when only the web part has changed: no Gradle, no download of Android tools.

Usage: repack-android.py <published.apk> <www folder> <build number> <out.apk>
Needs zipalign, apksigner and aapt2 (ANDROID_HOME) and the release key in ~/.android. Stops when anything is not as expected.
"""
import hashlib, os, re, struct, subprocess, sys, zipfile
from pathlib import Path

base, www, build, out = Path(sys.argv[1]), Path(sys.argv[2]), int(sys.argv[3]), Path(sys.argv[4])
tools = sorted((Path(os.environ['ANDROID_HOME']) / 'build-tools').iterdir(), key=lambda path: [int(part) for part in path.name.split('.')])[-1]
key = Path.home() / '.android/cube-coach-release.p12'
PUBLIC = 'assets/public/'
FROM_THE_SHELL = {PUBLIC + 'cordova.js', PUBLIC + 'cordova_plugins.js'}
VERSION_CODE = 0x0101021B

def run(tool, *args):
    return subprocess.run([str(tools / tool), *map(str, args)], check=True, capture_output=True, text=True).stdout

def badging(apk):
    return re.search(r"name='([^']+)' versionCode='(\d+)' versionName='([^']+)'", run('aapt2', 'dump', 'badging', apk)).groups()

def signer(apk):
    return re.search(r'certificate SHA-256 digest: (\w+)', run('apksigner', 'verify', '--print-certs', apk)).group(1)

def with_version(manifest, old_code, old_name, code, name):
    """The name has to keep its length, so the table of strings stays where it is. The code is one number in the first element."""
    if len(old_name) != len(name):
        raise SystemExit(f'{old_name} and {name} differ in length')
    data = bytearray(manifest)
    pool_size, = struct.unpack_from('<I', data, 12)
    pool = data[8:8 + pool_size]
    is_utf8 = struct.unpack_from('<I', pool, 16)[0] & 0x100
    old, new = [text.encode('utf-8' if is_utf8 else 'utf-16-le') for text in (old_name, name)]
    if pool.count(old) != 1:
        raise SystemExit(f'{old_name} is in the manifest {pool.count(old)} times')
    at = 8 + pool.index(old)
    data[at:at + len(old)] = new
    ids_at = 8 + pool_size
    kind, head, size = struct.unpack_from('<HHI', data, ids_at)
    if kind != 0x0180:
        raise SystemExit('no table of attribute names')
    ids = struct.unpack_from(f'<{(size - head) // 4}I', data, ids_at + head)
    at = ids_at + size
    while struct.unpack_from('<H', data, at)[0] != 0x0102:
        at += struct.unpack_from('<I', data, at + 4)[0]
    start, width, count = struct.unpack_from('<HHH', data, at + 16 + 8)
    for index in range(count):
        attribute = at + 16 + start + index * width
        named = struct.unpack_from('<I', data, attribute + 4)[0]
        if named < len(ids) and ids[named] == VERSION_CODE:
            if struct.unpack_from('<I', data, attribute + 16)[0] != old_code:
                raise SystemExit('the version code is not where it should be')
            struct.pack_into('<I', data, attribute + 16, code)
            return bytes(data)
    raise SystemExit('no version code in the manifest')

name, old_code, old_name = badging(base)
if build <= int(old_code):
    raise SystemExit(f'{build} is not newer than {old_code}')
files = {PUBLIC + path.relative_to(www).as_posix(): path for path in sorted(www.rglob('*')) if path.is_file()}
if PUBLIC + 'index.html' not in files:
    raise SystemExit(f'{www} holds no app')

raw = out.with_suffix('.raw.apk')
with zipfile.ZipFile(base) as source, zipfile.ZipFile(raw, 'w') as target:
    kept = [entry for entry in source.infolist() if not entry.filename.startswith('META-INF/') and (entry.filename in FROM_THE_SHELL or not entry.filename.startswith(PUBLIC))]

    kept += [entry for entry in source.infolist() if entry.filename.startswith('META-INF/') and not re.search(r'\.(SF|RSA|DSA|EC|MF)$', entry.filename)]
    for entry in kept:
        content = source.read(entry)
        if entry.filename == 'AndroidManifest.xml':
            content = with_version(content, int(old_code), old_name, build, f'1.0.{build}')
        target.writestr(zipfile.ZipInfo(entry.filename, entry.date_time), content, entry.compress_type)
    for path, file in files.items():
        if path not in FROM_THE_SHELL:
            target.writestr(zipfile.ZipInfo(path, (1981, 1, 1, 1, 1, 2)), file.read_bytes(), zipfile.ZIP_DEFLATED)

run('zipalign', '-f', '-P', '16', '4', raw, out)
raw.unlink()
run('apksigner', 'sign', '--ks', key, '--ks-pass', f'file:{key.with_suffix(".pass")}', out)
Path(f'{out}.idsig').unlink(missing_ok=True)

run('zipalign', '-c', '-P', '16', '4', out)
if badging(out) != (name, str(build), f'1.0.{build}'):
    raise SystemExit(f'the new file says {badging(out)}')
if signer(out) != signer(base):
    raise SystemExit('another key: phones would refuse the update')
with zipfile.ZipFile(base) as before, zipfile.ZipFile(out) as after:
    for entry in kept:
        if entry.filename != 'AndroidManifest.xml' and before.read(entry) != after.read(entry.filename):
            raise SystemExit(f'{entry.filename} changed')
    for path, file in files.items():
        if path not in FROM_THE_SHELL and after.read(path) != file.read_bytes():
            raise SystemExit(f'{path} is not the new one')
    extra = {entry.filename for entry in after.infolist()} - {entry.filename for entry in kept} - set(files)
    if [path for path in extra if not path.startswith('META-INF/')]:
        raise SystemExit(f'left over: {extra}')
print(f'{out.name}: {name} 1.0.{build} ({build}), {len(files)} new web files, {len(kept)} kept, same key, sha256 {hashlib.sha256(out.read_bytes()).hexdigest()}')
