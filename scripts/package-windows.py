"""Package the production app with the verified official Windows Node runtime.
Usage: python3 scripts/package-windows.py /path/to/node-v22.24.0-win-x64.zip
"""
from pathlib import Path
import hashlib
import json
import shutil
import sys
import zipfile

VERSION = '22.24.0'
SHA256 = '4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366'
archive = Path(sys.argv[1])
if hashlib.sha256(archive.read_bytes()).hexdigest() != SHA256:
    raise SystemExit('Runtime checksum mismatch')
base = Path(__file__).resolve().parent.parent
if not (base / 'dist/sw.js').is_file():
    raise SystemExit('Run npm run build first')
release = base / 'release'
bundle = release / 'Stardew-Mod-Library-Windows-x64'
bundle.mkdir(parents=True, exist_ok=True)
if (bundle / 'app').exists():
    shutil.rmtree(bundle / 'app')
shutil.copytree(base / 'dist', bundle / 'app')
shutil.copyfile(base / 'scripts/windows/server.cjs', bundle / 'server.cjs')
for source, target in [('launch.cmd', '실행.cmd'), ('사용방법.txt', '사용방법.txt')]:
    text = (base / 'scripts/windows' / source).read_text()
    (bundle / target).write_bytes(text.replace('\n', '\r\n').encode('utf-8-sig' if target.endswith('.txt') else 'utf-8'))
(bundle / 'runtime').mkdir(exist_ok=True)
with zipfile.ZipFile(archive) as runtime:
    for name in ['node.exe', 'LICENSE']:
        (bundle / 'runtime' / name).write_bytes(runtime.read(f'node-v{VERSION}-win-x64/{name}'))
licenses = bundle / 'licenses'
licenses.mkdir(exist_ok=True)
for package in ['react', 'react-dom', 'scheduler', 'json5']:
    source = base / 'node_modules' / package
    for license in source.glob('LICENSE*'):
        shutil.copyfile(license, licenses / (package + '-' + license.name))
(bundle / 'package-info.json').write_text(json.dumps({
    'appVersion': json.loads((base / 'package.json').read_text())['version'],
    'platform': 'Windows x64', 'nodeVersion': VERSION,
    'runtimeSource': f'https://nodejs.org/dist/v{VERSION}/node-v{VERSION}-win-x64.zip',
    'runtimeArchiveSHA256': SHA256,
}, indent=2) + '\n')
output = release / (bundle.name + '.zip')
with zipfile.ZipFile(output, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for file in sorted(bundle.rglob('*')):
        if file.is_file():
            z.write(file, file.relative_to(release))
digest = hashlib.sha256(output.read_bytes()).hexdigest()
(output.with_suffix('.zip.sha256')).write_text(f'{digest}  {output.name}\n')
print(f'{output}\n{output.stat().st_size / 1024 / 1024:.1f} MB\nSHA256 {digest}')
