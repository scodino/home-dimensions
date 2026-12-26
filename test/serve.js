// Lets the interface test talk to the engine through files.
var fm = NSFileManager.defaultManager(), DIR = '__DIR__', N = 1, idle = 0;
while (idle < 1500) {
  var f = DIR + '/req-' + N + '.json';
  if (!Number(fm.fileExistsAtPath(f))) { NSThread.sleepForTimeInterval(0.01); idle++; continue; }
  idle = 0; var m = JSON.parse(__read(f)), r;
  if (m.quit) break;
  if (m.eval) { try { r = String((0, eval)(m.eval)); } catch (e) { r = 'ERR ' + e; } }
  else if (m.args[0] === 'act') { var a = H.act(m.args[1], JSON.parse(m.args[2] || '{}')); r = m.args[1] === 'tick' && !a.message ? { idle: true } : { result: a, state: H.state(!!m.args[3]) }; }
  else if (m.args[0] === 'state') r = H.state(!!m.args[1]); else r = ['Avenir Next', 'Helvetica Neue', 'Menlo'];
  NSString.stringWithString(JSON.stringify({ r: r })).writeToFile_atomically_encoding_error(DIR + '/res-' + N + '.json', false, 4, null); N++;
}
'served ' + (N - 1);
