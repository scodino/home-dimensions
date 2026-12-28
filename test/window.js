// Appended to the built plugin by tools/window-test.js
var NSScreen = { screens: function () { return { firstObject: function () { return { frame: function () { return NSMakeRect(0, 0, 1440, 900); } }; } }; } };

var out=[];
try { onCommand({ command: { identifier: function () { return 'window'; } }, plugin: { urlForResourceNamed: function (n) { return NSURL.fileURLWithPath('__ROOT__/Home Dimensions.sketchplugin/Contents/Resources/' + n); } } });
var w = NSThread.mainThread().threadDictionary()['com.homedimensions.sketch.window2'], subs = w.contentView().subviews(), web = null; for (var i = 0; i < subs.length; i++) if (subs[i].isKindOfClass(WKWebView)) web = subs[i];
out.push('subviews ' + subs.length + ' web ' + !!web);
} catch (e) { out.push('CRASH ' + e + e.stack); }
out.join('\n');