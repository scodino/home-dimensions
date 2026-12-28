// Headless test host: runs a script against Sketch's own document engine,
// without launching the app. Used only for tests.
#import <Cocoa/Cocoa.h>
#import <dlfcn.h>
#import <objc/message.h>
#import <WebKit/WebKit.h>

// ---- Stand-ins for the few classes that live only in the Sketch app itself ----
@interface NSObject (Any)
- (id)font; - (void)setFont:(id)f; - (NSString *)stringValue; - (void)setStringValue:(id)s; - (void)setTextColor:(id)c; - (id)textColor;
- (void)adjustFrameToFit; - (void)setTextBehaviour:(long long)b; - (long long)textBehaviour; - (void)setTextAlignment:(long long)a; - (long long)textAlignment;
- (void)setVerticalAlignment:(long long)a; - (long long)verticalAlignment; - (id)attributedStringValue; - (void)addAttribute:(id)k value:(id)v; - (id)NSColorWithColorSpace:(id)c;
- (id)newMutableCounterpart; - (NSBezierPath *)bezierPath; - (CGPathRef)CGPath; - (id)currentPage; - (id)immutableModelObject;
@end
@interface MSSketchAPITextBridge : NSObject { id _l; } @end
@implementation MSSketchAPITextBridge
- (id)initWithTextLayer:(id)l { if ((self = [super init])) _l = l; return self; }
- (NSString *)text { return [_l stringValue]; }
- (void)setText:(id)t { [_l setStringValue:t]; }
- (BOOL)fixedWidth { return [_l textBehaviour] != 0; }
- (void)setFixedWidth:(BOOL)f {}
- (void)adjustFrameToFit { [_l adjustFrameToFit]; }
- (long long)lineSpacing { return 0; }
- (void)setLineSpacing:(long long)x {}
- (double)defaultLineHeight { NSFont *f = [_l font]; return [[NSLayoutManager new] defaultLineHeightForFont:f]; }
- (id)textStyleBridge { return self; }
- (double)fontSize { return [(NSFont *)[_l font] pointSize]; }
- (void)setFontSize:(double)s { [_l setFont:[[NSFontManager sharedFontManager] convertFont:[_l font] toSize:s]]; }
- (NSString *)fontFamily { return [(NSFont *)[_l font] familyName]; }
- (void)setFontFamily:(NSString *)n { NSFont *o = [_l font]; NSFont *f = [n isEqual:@"system"] ? [NSFont systemFontOfSize:o.pointSize] : [[NSFontManager sharedFontManager] fontWithFamily:n traits:0 weight:5 size:o.pointSize]; if (f) [_l setFont:f]; }
- (long long)fontWeight { return [[NSFontManager sharedFontManager] weightOfFont:[_l font]]; }
- (void)setFontWeight:(long long)w { NSFont *o = [_l font]; NSFont *f = [o.familyName hasPrefix:@"."] ? [NSFont systemFontOfSize:o.pointSize weight:(w - 5) / 10.0] : [[NSFontManager sharedFontManager] fontWithFamily:o.familyName traits:0 weight:w size:o.pointSize]; if (f) [_l setFont:f]; }
- (void)setTextColor:(id)c { [_l setTextColor:[c respondsToSelector:@selector(newMutableCounterpart)] ? [c newMutableCounterpart] : c]; }
- (id)textColor { return [_l textColor]; }
- (void)setAlignment:(long long)a { [_l setTextAlignment:a]; }
- (long long)alignment { return [_l textAlignment]; }
- (void)setVerticalAlignment:(long long)a { [_l setVerticalAlignment:a]; }
- (long long)verticalAlignment { return [_l verticalAlignment]; }
@end
#define STUB(n) @interface n : NSObject @end @implementation n @end
@interface MSDocument : NSObject @end @implementation MSDocument + (id)currentDocument { return nil; } @end
@interface NSObject (Traits) @end
@implementation NSObject (Traits)
- (long long)hdBehavior { @try { return [[self valueForKey:@"groupBehavior"] longLongValue]; } @catch (id e) { return 0; } }
- (BOOL)hasFrameTrait { return [self hdBehavior] == 1 || [self hdBehavior] == 2; }
- (BOOL)hasGraphicTrait { return [self hdBehavior] == 2; }
- (BOOL)hasVariantSetTrait { return NO; }
- (void)adjustAfterInsert {}
- (NSArray *)childrenIncludingSelf:(BOOL)inc { NSMutableArray *r = [NSMutableArray new]; if (inc) [r addObject:self];
  if ([self respondsToSelector:NSSelectorFromString(@"layers")]) for (id l in [self valueForKey:@"layers"]) [r addObjectsFromArray:[l childrenIncludingSelf:YES]]; return r; }
- (BOOL)convertToFrame { [self setValue:@1 forKey:@"groupBehavior"]; return YES; }
- (BOOL)convertToGraphic { [self setValue:@2 forKey:@"groupBehavior"]; return YES; }
- (BOOL)convertToGroup { [self setValue:@0 forKey:@"groupBehavior"]; return YES; }
- (NSString *)sketchapiSVGPath {
  NSMutableString *o = [NSMutableString new];
  CGPathApplyWithBlock([self CGPath], ^(const CGPathElement *e) { CGPoint *q = e->points;
    switch (e->type) {
      case kCGPathElementMoveToPoint: [o appendFormat:@"M%.9g,%.9g ", q[0].x, q[0].y]; break;
      case kCGPathElementAddLineToPoint: [o appendFormat:@"L%.9g,%.9g ", q[0].x, q[0].y]; break;
      case kCGPathElementAddQuadCurveToPoint: [o appendFormat:@"Q%.9g,%.9g %.9g,%.9g ", q[0].x, q[0].y, q[1].x, q[1].y]; break;
      case kCGPathElementAddCurveToPoint: [o appendFormat:@"C%.9g,%.9g %.9g,%.9g %.9g,%.9g ", q[0].x, q[0].y, q[1].x, q[1].y, q[2].x, q[2].y]; break;
      case kCGPathElementCloseSubpath: [o appendString:@"Z "]; break; } });
  return o; }
@end
STUB(MSSketchAPITextStyleBridge) STUB(MSSketchAPIDocumentEnvironment) STUB(MSSketchAPIOverrideWrapper) STUB(AppController)
@interface HDTest : NSObject @end
@implementation HDTest
+ (void)spin:(double)t { [[NSRunLoop mainRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:t]]; }
+ (NSString *)eval:(NSString *)js in:(WKWebView *)w { __block NSString *r = nil; __block BOOL d = NO;
  [w evaluateJavaScript:js completionHandler:^(id v, NSError *e) { r = e ? [@"ERR " stringByAppendingString:e.description] : [v description]; d = YES; }];
  for (int i = 0; i < 100 && !d; i++) [self spin:0.02]; return d ? r : @"TIMEOUT"; }
+ (BOOL)snap:(WKWebView *)w to:(NSString *)path { __block BOOL d = NO, ok = NO;
  [w takeSnapshotWithConfiguration:nil completionHandler:^(NSImage *im, NSError *e) { if (im) ok = [[[[NSBitmapImageRep alloc] initWithData:im.TIFFRepresentation] representationUsingType:NSBitmapImageFileTypePNG properties:@{}] writeToFile:path atomically:YES]; d = YES; }];
  for (int i = 0; i < 150 && !d; i++) [self spin:0.02]; return ok; }
@end
int main(int argc, const char **argv) { @autoreleasepool {
  setvbuf(stdout, NULL, _IONBF, 0);
  NSString *fw = @"/Applications/Sketch.app/Contents/Frameworks/";
  for (NSString *n in @[@"CocoaScript", @"SketchModel", @"SketchSVG", @"SketchRendering", @"SketchPluginManager"]) {
    NSString *p = [NSString stringWithFormat:@"%@%@.framework/%@", fw, n, n];
    if (!dlopen(p.UTF8String, RTLD_NOW | RTLD_GLOBAL)) { fprintf(stderr, "dlopen %s: %s\n", n.UTF8String, dlerror()); return 2; }
  }
  [NSApplication sharedApplication];
  NSString *src = [NSString stringWithContentsOfFile:@(argv[1]) encoding:NSUTF8StringEncoding error:nil];
  NSString *pre = [NSString stringWithContentsOfFile:@(argv[2]) encoding:NSUTF8StringEncoding error:nil];
  src = [pre stringByAppendingString:src];
  id cos = ((id(*)(id,SEL))objc_msgSend)([NSClassFromString(@"COScript") alloc], @selector(init));
  id cmd = [[NSClassFromString(@"MSPluginCommand") alloc] init];
  ((void(*)(id,SEL,id,id))objc_msgSend)(cos, NSSelectorFromString(@"pushObject:withName:"), cmd, @"__command");
  ((void(*)(id,SEL,BOOL))objc_msgSend)(cos, NSSelectorFromString(@"setShouldPreprocess:"), NO);
  @try {
    id r = ((id(*)(id,SEL,id,id))objc_msgSend)(cos, NSSelectorFromString(@"executeString:baseURL:"), src, [NSURL fileURLWithPath:@(argv[1])]);
    printf("RESULT %s\n", [[r description] UTF8String]);
    // HD_STEPS: a file with web page scripts, one per line, run in the plugin window after the plugin script has ended
    const char *steps = getenv("HD_STEPS"); if (steps) {
      id panel = [NSThread mainThread].threadDictionary[@"com.homedimensions.sketch.window2"]; WKWebView *web = nil;
      for (id v in [[panel contentView] subviews]) if ([v isKindOfClass:[WKWebView class]]) web = v;
      if (!web) { printf("STEP no window found\n"); return 4; }
      [HDTest spin:1.5];
      for (NSString *l in [[NSString stringWithContentsOfFile:@(steps) encoding:NSUTF8StringEncoding error:nil] componentsSeparatedByString:@"\n"]) if (l.length) { printf("STEP %s\n", [[HDTest eval:l in:web] UTF8String]); [HDTest spin:0.5]; }
      const char *snap = getenv("HD_SNAP"); if (snap) printf("SNAP %d\n", [HDTest snap:web to:@(snap)]);
      [panel close]; [HDTest spin:0.2]; printf("CLOSED %d\n", [NSThread mainThread].threadDictionary[@"com.homedimensions.sketch.window2"] == nil);
    }
  } @catch (NSException *e) { printf("EXC %s\n", e.description.UTF8String); return 3; }
} return 0; }
