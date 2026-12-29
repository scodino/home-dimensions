// Makes the two files for a GitHub release in build/release: the plugin as a ZIP, and appcast.json, which tells Sketch about updates.
// Build first. Attach both files to every release and use the version as the tag, like v1.0.0.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..'), out = path.join(root, 'build/release'), name = 'Home Dimensions.sketchplugin', zip = 'home-dimensions.sketchplugin.zip';
const m = JSON.parse(fs.readFileSync(path.join(root, name, 'Contents/Sketch/manifest.json'), 'utf8'));
if (!/^\d+\.\d+\.\d+$/.test(m.version)) throw new Error('Sketch needs a version like 1.0.0');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
execFileSync('zip', ['-q', '-r', '-X', path.join(out, zip), name, '-x', '*.DS_Store'], { cwd: root });
fs.writeFileSync(path.join(out, 'appcast.json'), JSON.stringify({ itemName: m.name, versionID: m.version, downloadURL: `${m.homepage}/releases/download/v${m.version}/${zip}`, downloadFileSize: fs.statSync(path.join(out, zip)).size, creationDate: new Date().toUTCString().replace('GMT', '+0000') }, null, 2) + '\n');
console.log(`Version ${m.version} is ready in build/release.`);
