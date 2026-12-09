// RGPadView — xem RGPadView.h. Biên dịch với -fobjc-arc.
#if !__has_feature(objc_arc)
#error "RGPadView.m can -fobjc-arc"
#endif

#import "RGPadView.h"
#include <math.h>
#include "core/libretro.h"

typedef NS_ENUM(int, RGPadKind) { RGPadDpad, RGPadFace, RGPadShoulder, RGPadSys, RGPadPause };

static const unsigned kPauseBit = 1u << 20;   // bit riêng cho nút ‖ (không gửi phím)

// Số đo khuôn BẢN 4 (demo_layout.py 08/12, landscape_items / portrait_items), đơn vị u (ngang: H màn; dọc: W màn,
// cụm nút dùng 1,15u). Chữ trên nút = CAP_RATIO × đĩa (ký hiệu PS1: SYM_RATIO × đĩa).
static const CGFloat kDpadL = 0.42, kCyL = 0.60, kEdge = 0.04;              // ngang
static const CGFloat kDpadP = 0.34, kPortScale = 1.15, kEdgeP = 0.035;     // dọc
static const CGFloat kCapRatio = 0.40, kSymRatio = 0.446;
// D-pad (logic chạm): tâm vùng chạm thấp hơn tâm hình 0,05 × bề ngang; bán kính chạm 1,45R; ô giữa |dx|,|dy| < 0,38R
// chia 4 theo đường chéo; chấm chết 0,08R; ngoài ô: hướng THẲNG ±30° quanh trục, CHÉO 30° (bấm 2 hướng).
static const CGFloat kDpadTouchDy = 0.05, kDpadTouchR = 1.45, kDpadCenterSq = 0.38, kDpadDead = 0.08,
                     kDpadStraightHalf = 30;

@interface RGPadEl : NSObject
@property (nonatomic) RGPadKind kind;
@property (nonatomic) CGPoint c;              // tâm (pt, toạ độ view)
@property (nonatomic) CGSize size;            // cỡ phần hình thật (không tính lề trong suốt của ảnh)
@property (nonatomic) int retroId;            // -1: D-pad / ‖
@property (nonatomic, copy) NSString *kit;
@property (nonatomic, copy) NSString *glyph;  // glyph_<tên>.png vẽ giữa nút
@property (nonatomic) CGFloat cap;            // cao chữ (pt): chữ/từ theo cao glyph_A, ký hiệu theo cao chính nó
@property (nonatomic) CGFloat alpha, glyphAlpha;
@end
@implementation RGPadEl
@end

@implementation RGPadView {
    NSString *_sys, *_dir;
    NSDictionary *_skin;
    NSMutableDictionary<NSString *, UIImage *> *_src;          // ảnh gốc trong gói
    NSMutableDictionary<NSString *, UIImage *> *_cache;        // ảnh đã thu đúng cỡ (+ bản bóng trắng)
    NSArray<RGPadEl *> *_els;
    RGPadEl *_dpad;
    NSArray<RGPadEl *> *_faces;
    NSArray<NSArray<NSNumber *> *> *_facePairs;
    CGFloat _discR;
    NSMutableDictionary<NSValue *, NSNumber *> *_touchKind;   // UITouch -> RGPadKind (100 = chỗ trống)
    NSMutableDictionary<NSValue *, NSNumber *> *_touchMask;   // UITouch -> mặt nạ phím
    NSMutableDictionary<NSValue *, RGPadEl *> *_touchEl;      // UITouch -> nút vai / hệ / ‖
    unsigned _mask;
    CGSize _laidOut;
}

+ (BOOL)isAvailableInDirectory:(NSString *)dir
{
    for (NSString *k in @[ @"kit_dpad", @"kit_round", @"kit_pill", @"kit_small", @"glyph_A" ])
        if (![[NSBundle mainBundle] pathForResource:k ofType:@"png" inDirectory:dir]) return NO;
    return YES;
}

+ (double)aspectForSystem:(NSString *)sys
{
    NSDictionary *a = @{ @"nes": @(256.0 / 240), @"snes": @(256.0 / 224), @"gba": @(240.0 / 160),
                         @"genesis": @(320.0 / 224), @"ps1": @(320.0 / 240),
                         // Thư viện iOS (08/12): Game Boy / Color 160×144, Master System 256×192, Game Gear 160×144.
                         @"gb": @(160.0 / 144), @"gbc": @(160.0 / 144), @"sms": @(256.0 / 192), @"gg": @(160.0 / 144) };
    NSNumber *n = a[sys];
    return n ? n.doubleValue : 4.0 / 3;
}

- (instancetype)initWithFrame:(CGRect)frame { return [self initWithSystem:@"nes" skinDirectory:@"rgpad"]; }

- (instancetype)initWithSystem:(NSString *)systemId skinDirectory:(NSString *)dir
{
    if ((self = [super initWithFrame:CGRectZero])) {
        _sys = systemId.length ? systemId : @"nes";
        _dir = dir.length ? dir : @"rgpad";
        self.backgroundColor = [UIColor clearColor];
        self.opaque = NO;
        self.multipleTouchEnabled = YES;
        self.contentMode = UIViewContentModeRedraw;
        _src = [NSMutableDictionary dictionary];
        _cache = [NSMutableDictionary dictionary];
        _touchKind = [NSMutableDictionary dictionary];
        _touchMask = [NSMutableDictionary dictionary];
        _touchEl = [NSMutableDictionary dictionary];
        NSString *sp = [[NSBundle mainBundle] pathForResource:@"pad" ofType:@"json" inDirectory:_dir];
        NSData *sd = sp ? [NSData dataWithContentsOfFile:sp] : nil;
        id js = sd ? [NSJSONSerialization JSONObjectWithData:sd options:0 error:nil] : nil;
        _skin = [js isKindOfClass:[NSDictionary class]] ? js : @{};
    }
    return self;
}

- (CGFloat)num:(NSString *)key def:(CGFloat)d
{
    id v = _skin[key];
    return [v isKindOfClass:[NSNumber class]] ? [v doubleValue] : d;
}

// ── ảnh: thu đúng cỡ pixel màn (nội suy cao), không phóng to ─────────────────

- (UIImage *)srcImage:(NSString *)name
{
    UIImage *im = _src[name];
    if (!im) {
        NSString *p = [[NSBundle mainBundle] pathForResource:name ofType:@"png" inDirectory:_dir];
        im = p ? [UIImage imageWithContentsOfFile:p] : nil;
        if (im) _src[name] = im;
        else NSLog(@"RGPad: thieu %@/%@.png", _dir, name);
    }
    return im;
}

- (CGFloat)insetOf:(NSString *)kit
{
    NSDictionary *ins = _skin[@"kitInsetPx"];
    return ([ins isKindOfClass:[NSDictionary class]] && [ins[kit] isKindOfClass:[NSNumber class]])
               ? [ins[kit] doubleValue] : 0;
}

/** Khung vẽ cả ảnh kit (gồm lề trong suốt) để phần hình thật đúng `size`, tâm `c`. */
- (CGRect)kitRect:(RGPadEl *)el
{
    UIImage *im = [self srcImage:[@"kit_" stringByAppendingString:el.kit]];
    CGFloat inset = [self insetOf:el.kit];
    CGFloat iw = im.size.width * im.scale, ih = im.size.height * im.scale;
    CGFloat w = el.size.width * iw / MAX(1, iw - 2 * inset), h = el.size.height * ih / MAX(1, ih - 2 * inset);
    return CGRectMake(el.c.x - w / 2, el.c.y - h / 2, w, h);
}

/** Khung glyph: chữ/từ co theo cao glyph_A (= cap), ký hiệu PS1 co theo cao chính nó. */
- (CGRect)glyphRect:(RGPadEl *)el
{
    UIImage *g = [self srcImage:[@"glyph_" stringByAppendingString:el.glyph]];
    if (!g) return CGRectZero;
    BOOL sym = [@[ @"TRI", @"CIR", @"CRO", @"SQU" ] containsObject:el.glyph];
    CGFloat refH = sym ? g.size.height : [self srcImage:@"glyph_A"].size.height;
    CGFloat s = el.cap / MAX(1, refH);
    CGFloat w = g.size.width * s, h = g.size.height * s;
    return CGRectMake(el.c.x - w / 2, el.c.y - h / 2, w, h);
}

/** white = YES: bóng trắng cùng alpha (làm sáng khi nhấn). */
- (UIImage *)sized:(NSString *)name size:(CGSize)s white:(BOOL)white
{
    NSString *key = [NSString stringWithFormat:@"%@|%.2f|%.2f|%d", name, s.width, s.height, white];
    UIImage *hit = _cache[key];
    if (hit) return hit;
    UIImage *src = [self srcImage:name];
    if (!src || s.width < 0.5 || s.height < 0.5) return nil;
    UIGraphicsImageRendererFormat *fmt = [UIGraphicsImageRendererFormat preferredFormat];
    fmt.opaque = NO;
    if (src.size.width * src.scale < s.width * fmt.scale - 0.5)
        NSLog(@"RGPad: %@ nho hon cho can (%.0f px < %.0f px), anh bi phong to - nen thay anh lon hon", name,
              src.size.width * src.scale, s.width * fmt.scale);
    UIGraphicsImageRenderer *r = [[UIGraphicsImageRenderer alloc] initWithSize:s format:fmt];
    UIImage *out = [r imageWithActions:^(UIGraphicsImageRendererContext *ctx) {
        CGContextSetInterpolationQuality(ctx.CGContext, kCGInterpolationHigh);
        [src drawInRect:CGRectMake(0, 0, s.width, s.height)];
        if (white) {
            CGContextSetBlendMode(ctx.CGContext, kCGBlendModeSourceIn);
            [[UIColor whiteColor] setFill];
            CGContextFillRect(ctx.CGContext, CGRectMake(0, 0, s.width, s.height));
        }
    }];
    _cache[key] = out;
    return out;
}

// ── bố cục ───────────────────────────────────────────────────────────────────

- (CGSize)kitSize:(NSString *)kit width:(CGFloat)w
{
    UIImage *im = [self srcImage:[@"kit_" stringByAppendingString:kit]];
    CGFloat inset = [self insetOf:kit];
    CGFloat iw = im.size.width * im.scale - 2 * inset, ih = im.size.height * im.scale - 2 * inset;
    return CGSizeMake(w, iw > 0 ? w * ih / iw : w);
}

- (RGPadEl *)el:(RGPadKind)k kit:(NSString *)kit c:(CGPoint)c size:(CGSize)sz retro:(int)rid
          glyph:(NSString *)g cap:(CGFloat)cap
{
    RGPadEl *e = [RGPadEl new];
    e.kind = k;
    e.kit = kit;
    e.c = c;
    e.size = sz;
    e.retroId = rid;
    e.glyph = g;
    e.cap = cap;
    e.alpha = 1;
    e.glyphAlpha = -1;   // = alpha của nút
    return e;
}

/** face_layout(system, portrait): đường kính đĩa (theo u) + (glyph, retro, dx, dy) theo u. */
- (CGFloat)discPortrait:(BOOL)portrait
{
    if (portrait) return 0.13;
    return ([self isTwoButton] || [_sys isEqualToString:@"gba"]) ? 0.17 : 0.155;
}

/** Hệ 2 nút mặt bố cục NES: nes, gb, gbc, sms, gg. */
- (BOOL)isTwoButton
{
    return [@[ @"nes", @"gb", @"gbc", @"sms", @"gg" ] containsObject:_sys];
}

/** Master System / Game Gear: nút "1" / "2" (genesis_plus_gx: retro B = Button 1, retro A = Button 2; START = Pause
 *  SMS / Start GG). Gói chưa có glyph_1 / glyph_2 thì dùng chữ B / A (cùng vị trí, cùng nút retro). */
- (BOOL)isSegaEightBit
{
    return [_sys isEqualToString:@"sms"] || [_sys isEqualToString:@"gg"];
}

- (NSString *)glyphOr:(NSString *)want fallback:(NSString *)fb
{
    return [self srcImage:[@"glyph_" stringByAppendingString:want]] ? want : fb;
}

- (NSArray *)faceLayoutPortrait:(BOOL)portrait
{
    if ([_sys isEqualToString:@"snes"] || [_sys isEqualToString:@"ps1"]) {
        BOOL ps = [_sys isEqualToString:@"ps1"];
        CGFloat s = portrait ? 0.113 : 0.128;
        // PS1 △ ○ ✕ □ = retro X A B Y (PSXPad Android)
        return @[ @[ ps ? @"TRI" : @"X", @(RETRO_DEVICE_ID_JOYPAD_X), @0, @(-s) ],
                  @[ ps ? @"CIR" : @"A", @(RETRO_DEVICE_ID_JOYPAD_A), @(s), @0 ],
                  @[ ps ? @"CRO" : @"B", @(RETRO_DEVICE_ID_JOYPAD_B), @0, @(s) ],
                  @[ ps ? @"SQU" : @"Y", @(RETRO_DEVICE_ID_JOYPAD_Y), @(-s), @0 ] ];
    }
    if ([_sys isEqualToString:@"genesis"]) {   // A/B/C = retro Y/B/A (GenesisPad Android)
        CGFloat x = portrait ? 0.125 : 0.14, y = portrait ? 0.105 : 0.117;
        return @[ @[ @"A", @(RETRO_DEVICE_ID_JOYPAD_Y), @(-x), @(y) ],
                  @[ @"B", @(RETRO_DEVICE_ID_JOYPAD_B), @0, @0 ],
                  @[ @"C", @(RETRO_DEVICE_ID_JOYPAD_A), @(x), @(-y) ] ];
    }
    CGFloat x = portrait ? 0.085 : 0.083, y = portrait ? 0.05 : 0.049;
    BOOL sega = [self isSegaEightBit];
    NSString *gB = sega ? [self glyphOr:@"1" fallback:@"B"] : @"B", *gA = sega ? [self glyphOr:@"2" fallback:@"A"] : @"A";
    return @[ @[ gB, @(RETRO_DEVICE_ID_JOYPAD_B), @(-x), @(y) ],
              @[ gA, @(RETRO_DEVICE_ID_JOYPAD_A), @(x), @(-y) ] ];
}

- (void)addFaces:(NSMutableArray *)els rx:(CGFloat)rx cy:(CGFloat)cy u:(CGFloat)u portrait:(BOOL)portrait
{
    CGFloat disc = [self discPortrait:portrait];
    CGSize ds = [self kitSize:@"round" width:disc * u];
    NSMutableArray *faces = [NSMutableArray array];
    for (NSArray *f in [self faceLayoutPortrait:portrait]) {
        NSString *g = f[0];
        BOOL sym = [@[ @"TRI", @"CIR", @"CRO", @"SQU" ] containsObject:g];
        [faces addObject:[self el:RGPadFace kit:@"round"
                                c:CGPointMake(rx + [f[2] doubleValue] * u, cy + [f[3] doubleValue] * u)
                             size:ds retro:[f[1] intValue] glyph:g cap:(sym ? kSymRatio : kCapRatio) * disc * u]];
    }
    _faces = faces;
    _discR = ds.width / 2;
    _facePairs = faces.count == 4 ? @[ @[ @0, @1 ], @[ @1, @2 ], @[ @2, @3 ], @[ @3, @0 ] ]
               : faces.count == 3 ? @[ @[ @0, @1 ], @[ @1, @2 ] ] : @[ @[ @0, @1 ] ];
    [els addObjectsFromArray:faces];
}

/** shoulders(): trả về y đáy cụm vai (dùng cho bố cục dọc). */
/** _shoulders(): hàng vai; trả về mép dưới. NGANG bản 4 (×1,15 theo nút): L/R 0,29×0,104 y 0,215H; PS1 0,25×0,092
 *  y 0,205H / +0,115H. DỌC bản 3 (L/R 0,25×0,09; PS1 0,22×0,08 bước 0,095) × 1,15, từ y0. */
- (CGFloat)addShoulders:(NSMutableArray *)els lx:(CGFloat)lx rx:(CGFloat)rx y0:(CGFloat)y0 u:(CGFloat)u
               portrait:(BOOL)portrait
{
    if ([_sys isEqualToString:@"snes"] || [_sys isEqualToString:@"gba"]) {
        CGFloat pw = portrait ? 0.25 : 0.29, ph = portrait ? 0.09 : 0.104, cap = portrait ? 0.040 : 0.046;
        if (!portrait) y0 = 0.215 * u;
        CGSize s = CGSizeMake(pw * u, ph * u);
        [els addObject:[self el:RGPadShoulder kit:@"pill" c:CGPointMake(lx, y0) size:s retro:RETRO_DEVICE_ID_JOYPAD_L
                          glyph:@"L" cap:cap * u]];
        [els addObject:[self el:RGPadShoulder kit:@"pill" c:CGPointMake(rx, y0) size:s retro:RETRO_DEVICE_ID_JOYPAD_R
                          glyph:@"R" cap:cap * u]];
        return y0 + ph * u / 2;
    }
    if ([_sys isEqualToString:@"ps1"]) {
        CGFloat pw = portrait ? 0.22 : 0.25, ph = portrait ? 0.08 : 0.092, cap = portrait ? 0.034 : 0.039,
                step = (portrait ? 0.095 : 0.115) * u;
        if (!portrait) y0 = 0.205 * u;
        CGSize s = CGSizeMake(pw * u, ph * u);
        int ids[2][2] = { { RETRO_DEVICE_ID_JOYPAD_L2, RETRO_DEVICE_ID_JOYPAD_R2 },
                          { RETRO_DEVICE_ID_JOYPAD_L, RETRO_DEVICE_ID_JOYPAD_R } };
        NSArray *names = @[ @[ @"L2", @"R2" ], @[ @"L1", @"R1" ] ];
        for (int i = 0; i < 2; i++) {
            CGFloat y = y0 + i * step;
            [els addObject:[self el:RGPadShoulder kit:@"pill" c:CGPointMake(lx, y) size:s retro:ids[i][0]
                              glyph:names[i][0] cap:cap * u]];
            [els addObject:[self el:RGPadShoulder kit:@"pill" c:CGPointMake(rx, y) size:s retro:ids[i][1]
                              glyph:names[i][1] cap:cap * u]];
        }
        return y0 + step + ph * u / 2;
    }
    return y0 - 0.05 * u;
}

- (void)addSelectStart:(NSMutableArray *)els cx:(CGFloat)cx y:(CGFloat)y u:(CGFloat)u
{
    CGSize s = CGSizeMake(0.20 * u, 0.068 * u);
    BOOL gen = [_sys isEqualToString:@"genesis"];   // Genesis: MODE = retro SELECT
    CGFloat a = [self num:@"selectStartAlpha" def:0.50], la = [self num:@"selectStartLabelAlpha" def:0.80];
    RGPadEl *sel = [self el:RGPadSys kit:@"pill" c:CGPointMake(cx - 0.125 * u, y) size:s
                      retro:RETRO_DEVICE_ID_JOYPAD_SELECT glyph:gen ? @"MODE" : @"SELECT" cap:0.024 * u];
    RGPadEl *st = [self el:RGPadSys kit:@"pill" c:CGPointMake(cx + 0.125 * u, y) size:s
                     retro:RETRO_DEVICE_ID_JOYPAD_START glyph:@"START" cap:0.024 * u];
    sel.alpha = st.alpha = a;
    sel.glyphAlpha = st.glyphAlpha = la;
    if ([self isSegaEightBit]) {   // SMS / GG không có SELECT: chỉ một nút START (Pause / Start) ở giữa
        st.c = CGPointMake(cx, y);
        [els addObject:st];
        return;
    }
    [els addObjectsFromArray:@[ sel, st ]];
}

- (void)layoutSubviews
{
    [super layoutSubviews];
    CGRect b = self.bounds;
    if (b.size.width < 1 || b.size.height < 1) return;
    if (CGSizeEqualToSize(_laidOut, b.size) && _els) return;
    _laidOut = b.size;
    [self releaseAll];
    if (b.size.width >= b.size.height) [self layoutLandscape:b];
    else [self layoutPortrait:b];
    [self setNeedsDisplay];
}

/** phone(): màn NGANG, u = H. Game cao hết màn, giữa. D-pad + cụm nút mặt né Dynamic Island / tai thỏ
 *  (safeAreaInsets trái/phải + 0,02H); có nút chạm game thì cả bộ mờ 0,7. */
- (void)layoutLandscape:(CGRect)b
{
    CGFloat W = b.size.width, H = b.size.height, u = H;
    UIEdgeInsets si = self.safeAreaInsets;
    CGFloat ar = [RGPadView aspectForSystem:_sys];
    CGFloat gw = H * ar, gx = (W - gw) / 2;
    CGFloat islL = si.left + 0.02 * H, islR = si.right + 0.02 * H;
    CGFloat cy = kCyL * H;
    CGFloat lx = MAX(MAX(gx / 2, islL + kDpadL / 2 * u), (kDpadL / 2 + kEdge) * u);
    CGFloat disc = [self discPortrait:NO], right = -1e9, leftR = -1e9;
    for (NSArray *f in [self faceLayoutPortrait:NO]) {
        right = MAX(right, [f[2] doubleValue] + disc / 2);
        leftR = MAX(leftR, -[f[2] doubleValue] + disc / 2);
    }
    CGFloat rx = W - MAX(MAX(gx / 2, islR + right * u), (right + kEdge) * u);
    BOOL over = (lx + kDpadL / 2 * u > gx) || (rx - leftR * u < gx + gw);
    CGFloat al = over ? [self num:@"overGameAlpha" def:0.7] : 1.0;

    NSMutableArray *els = [NSMutableArray array];
    _dpad = [self el:RGPadDpad kit:@"dpad" c:CGPointMake(lx, cy) size:[self kitSize:@"dpad" width:kDpadL * u]
               retro:-1 glyph:nil cap:0];
    [els addObject:_dpad];
    [self addFaces:els rx:rx cy:cy u:u portrait:NO];
    [self addShoulders:els lx:lx rx:rx y0:0 u:u portrait:NO];
    for (RGPadEl *e in els) e.alpha = al;   // cả bộ cùng một độ mờ
    [self addSelectStart:els cx:W / 2 y:H - si.bottom - 0.045 * H u:u];
    RGPadEl *pz = [self el:RGPadPause kit:@"small" c:CGPointMake(W - 0.09 * u, 0.09 * H)
                      size:[self kitSize:@"small" width:0.115 * u] retro:-1 glyph:nil cap:0];
    pz.alpha = [self num:@"pauseAlpha" def:0.9];
    [els addObject:pz];
    _els = els;
    NSLog(@"RGPad: %@ ngang %.0fx%.0f safe L%.0f R%.0f B%.0f, game x %.1f-%.1f, dpad x %.1f, cum nut x %.1f%@", _sys, W,
          H, si.left, si.right, si.bottom, gx, gx + gw, lx, rx, over ? @" (cham game, mo 0.7)" : @"");
}

/** phone_portrait(): màn DỌC, u = W. Game trên (ngay dưới vùng an toàn trên), tay cầm dưới,
 *  SELECT/START trên thanh home; cụm nút dùng 1,15u. */
- (void)layoutPortrait:(CGRect)b
{
    CGFloat W = b.size.width, H = b.size.height, u = W, u2 = kPortScale * W;
    UIEdgeInsets si = self.safeAreaInsets;
    CGFloat ar = [RGPadView aspectForSystem:_sys];
    CGFloat top = si.top, gh = W / ar, gb = top + gh, bot = H - si.bottom;
    NSMutableArray *els = [NSMutableArray array];
    RGPadEl *pz = [self el:RGPadPause kit:@"small" c:CGPointMake(W - 0.075 * u, gb + 0.065 * u)
                      size:[self kitSize:@"small" width:0.10 * u] retro:-1 glyph:nil cap:0];
    pz.alpha = [self num:@"pauseAlpha" def:0.9];
    // Bản 4: D-pad sát trái, cụm nút sát phải — mép ngoài cách mép màn 0,035W.
    CGFloat disc = [self discPortrait:YES], right = -1e9;
    for (NSArray *f in [self faceLayoutPortrait:YES]) right = MAX(right, [f[2] doubleValue] + disc / 2);
    CGFloat lx = kEdgeP * u + kDpadP * u2 / 2, rx = W - kEdgeP * u - right * u2;
    CGFloat shBot = [self addShoulders:els lx:lx rx:rx y0:gb + 0.17 * u u:u2 portrait:YES];
    CGFloat ys = bot - 0.06 * u;
    CGFloat cy = (shBot + 0.04 * u + ys - 0.05 * u) / 2;
    _dpad = [self el:RGPadDpad kit:@"dpad" c:CGPointMake(lx, cy) size:[self kitSize:@"dpad" width:kDpadP * u2]
               retro:-1 glyph:nil cap:0];
    [els insertObject:_dpad atIndex:0];
    [self addFaces:els rx:rx cy:cy u:u2 portrait:YES];
    [self addSelectStart:els cx:W / 2 y:ys u:u2];
    [els addObject:pz];
    _els = els;
    NSLog(@"RGPad: %@ doc %.0fx%.0f safe T%.0f B%.0f, game y %.1f-%.1f, cum y %.1f, select/start y %.1f", _sys, W, H,
          si.top, si.bottom, top, gb, cy, ys);
}

- (void)safeAreaInsetsDidChange
{
    [super safeAreaInsetsDidChange];
    _laidOut = CGSizeZero;   // vùng an toàn đổi (xoay màn) -> dựng lại
    [self setNeedsLayout];
}

// ── vẽ ──────────────────────────────────────────────────────────────────────

- (BOOL)isPressed:(RGPadEl *)e
{
    if (e.kind == RGPadPause) return (_mask & kPauseBit) != 0;
    return e.retroId >= 0 && (_mask & (1u << e.retroId));
}

/** Nêm 90° của một nhánh D-pad (hướng theo góc deg, y xuống). */
static UIBezierPath *rgWedge(CGPoint c, CGFloat R, CGFloat deg)
{
    UIBezierPath *p = [UIBezierPath bezierPath];
    [p moveToPoint:c];
    [p addArcWithCenter:c radius:R startAngle:(deg - 45) * M_PI / 180 endAngle:(deg + 45) * M_PI / 180 clockwise:YES];
    [p closePath];
    return p;
}

- (void)drawRect:(CGRect)rect
{
    CGContextRef ctx = UIGraphicsGetCurrentContext();
    CGFloat bright = [self num:@"pressedBrighten" def:0.35];
    for (RGPadEl *e in _els) {
        NSString *kitName = [@"kit_" stringByAppendingString:e.kit];
        CGRect r = [self kitRect:e];
        BOOL pressed = [self isPressed:e];
        CGFloat a = e.alpha;
        if (e.kind == RGPadSys && pressed) a = 1.0;   // SELECT/START: nhấn sáng 100 %
        [[self sized:kitName size:r.size white:NO] drawInRect:r blendMode:kCGBlendModeNormal alpha:a];
        if (e.kind == RGPadDpad) {
            unsigned dirs = _mask & ((1u << RETRO_DEVICE_ID_JOYPAD_UP) | (1u << RETRO_DEVICE_ID_JOYPAD_DOWN) |
                                     (1u << RETRO_DEVICE_ID_JOYPAD_LEFT) | (1u << RETRO_DEVICE_ID_JOYPAD_RIGHT));
            if (dirs) {   // nhánh đang bấm sáng lên
                UIImage *wh = [self sized:kitName size:r.size white:YES];
                CGFloat R = MAX(r.size.width, r.size.height);
                UIBezierPath *clip = [UIBezierPath bezierPath];
                if (dirs & (1u << RETRO_DEVICE_ID_JOYPAD_RIGHT)) [clip appendPath:rgWedge(e.c, R, 0)];
                if (dirs & (1u << RETRO_DEVICE_ID_JOYPAD_DOWN)) [clip appendPath:rgWedge(e.c, R, 90)];
                if (dirs & (1u << RETRO_DEVICE_ID_JOYPAD_LEFT)) [clip appendPath:rgWedge(e.c, R, 180)];
                if (dirs & (1u << RETRO_DEVICE_ID_JOYPAD_UP)) [clip appendPath:rgWedge(e.c, R, 270)];
                CGContextSaveGState(ctx);
                [clip addClip];
                [wh drawInRect:r blendMode:kCGBlendModeNormal alpha:bright * a];
                CGContextRestoreGState(ctx);
            }
        } else if (pressed && e.kind != RGPadSys) {
            [[self sized:kitName size:r.size white:YES] drawInRect:r blendMode:kCGBlendModeNormal alpha:bright * a];
        }
        if (e.glyph) {
            NSString *gName = [@"glyph_" stringByAppendingString:e.glyph];
            CGRect gr = [self glyphRect:e];
            CGFloat ga = e.glyphAlpha >= 0 ? e.glyphAlpha : e.alpha;
            if (pressed) ga = e.kind == RGPadSys ? 1.0 : MIN(1.0, ga + 0.3);
            [[self sized:gName size:gr.size white:NO] drawInRect:gr blendMode:kCGBlendModeNormal alpha:ga];
        }
    }
}

// ── chạm ────────────────────────────────────────────────────────────────────

static unsigned rgBit(int rid) { return rid >= 0 ? (1u << rid) : 0; }

/** Tâm vùng chạm D-pad: thấp hơn tâm hình 0,05 × bề ngang D-pad (ngón cái thường chạm lệch xuống). */
- (CGPoint)dpadTouchCenter
{
    return CGPointMake(_dpad.c.x, _dpad.c.y + kDpadTouchDy * _dpad.size.width);
}

/** D-pad bản 4: chấm chết < 0,08R; ô vuông giữa (|dx|,|dy| < 0,38R) chia 4 theo 2 đường chéo; ngoài ô: hướng THẲNG
 *  ±30° quanh trục (60°), CHÉO 30° (bấm 2 hướng) — bấm phải không ăn xuống. */
- (unsigned)dpadMaskAt:(CGPoint)p
{
    CGFloat R = _dpad.size.width / 2;
    CGPoint c = [self dpadTouchCenter];
    CGFloat dx = p.x - c.x, dy = p.y - c.y, d = hypot(dx, dy);
    if (d < kDpadDead * R) return 0;
    double deg = atan2(dy, dx) * 180 / M_PI;   // 0 = phải, 90 = xuống
    if (deg < 0) deg += 360;
    unsigned U = rgBit(RETRO_DEVICE_ID_JOYPAD_UP), D = rgBit(RETRO_DEVICE_ID_JOYPAD_DOWN);
    unsigned L = rgBit(RETRO_DEVICE_ID_JOYPAD_LEFT), Rt = rgBit(RETRO_DEVICE_ID_JOYPAD_RIGHT);
    const unsigned straight[4] = { Rt, D, L, U };
    if (fabs(dx) < kDpadCenterSq * R && fabs(dy) < kDpadCenterSq * R)
        return straight[((int)floor((deg + 45) / 90)) % 4];
    int axis = ((int)floor((deg + 45) / 90)) % 4;       // trục gần nhất
    double off = fabs(remainder(deg - axis * 90.0, 360.0));
    if (off <= kDpadStraightHalf) return straight[axis];
    const unsigned diag[4] = { Rt | D, D | L, L | U, U | Rt };   // 45°, 135°, 225°, 315°
    return diag[((int)floor(deg / 90)) % 4];
}

/** Nút mặt tại p: trong hình tròn -> nút đó; khe giữa 2 nút kề -> cả 2; gần -> nút gần nhất. */
- (unsigned)faceMaskAt:(CGPoint)p strict:(BOOL)strict
{
    CGFloat r = _discR;
    int best = -1;
    CGFloat bestD = CGFLOAT_MAX;
    for (int i = 0; i < (int)_faces.count; i++) {
        CGFloat d = hypot(p.x - _faces[i].c.x, p.y - _faces[i].c.y);
        if (d < bestD) { bestD = d; best = i; }
    }
    if (best < 0) return 0;
    if (bestD <= r) return rgBit(_faces[best].retroId);
    for (NSArray<NSNumber *> *pr in _facePairs) {
        CGPoint a = _faces[pr[0].intValue].c, c = _faces[pr[1].intValue].c;
        CGFloat vx = c.x - a.x, vy = c.y - a.y, L2 = vx * vx + vy * vy;
        if (L2 <= 0) continue;
        CGFloat t = ((p.x - a.x) * vx + (p.y - a.y) * vy) / L2;
        if (t <= 0 || t >= 1) continue;
        CGFloat perp = fabs((p.x - a.x) * vy - (p.y - a.y) * vx) / sqrt(L2);
        if (perp <= 0.75 * r) return rgBit(_faces[pr[0].intValue].retroId) | rgBit(_faces[pr[1].intValue].retroId);
    }
    if (bestD <= (strict ? 1.3 : 1.6) * r) return rgBit(_faces[best].retroId);
    return 0;
}

- (RGPadEl *)rectElAt:(CGPoint)p
{
    for (RGPadEl *e in _els) {
        if (e.kind != RGPadShoulder && e.kind != RGPadSys && e.kind != RGPadPause) continue;
        CGRect r = CGRectInset(CGRectMake(e.c.x - e.size.width / 2, e.c.y - e.size.height / 2, e.size.width,
                                          e.size.height), -0.15 * e.size.height, -0.25 * e.size.height);
        if (CGRectContainsPoint(r, p)) return e;
    }
    return nil;
}

- (unsigned)maskForEl:(RGPadEl *)e { return e.kind == RGPadPause ? kPauseBit : rgBit(e.retroId); }

- (void)begin:(UITouch *)t
{
    NSValue *k = [NSValue valueWithNonretainedObject:t];
    CGPoint p = [t locationInView:self];
    RGPadEl *e = [self rectElAt:p];
    if (e) {
        _touchKind[k] = @(e.kind);
        _touchEl[k] = e;
        _touchMask[k] = @([self maskForEl:e]);
        return;
    }
    unsigned fm = [self faceMaskAt:p strict:YES];
    if (fm) {
        _touchKind[k] = @(RGPadFace);
        _touchMask[k] = @(fm);
        return;
    }
    CGPoint dc = [self dpadTouchCenter];
    if (_dpad && hypot(p.x - dc.x, p.y - dc.y) <= kDpadTouchR * _dpad.size.width / 2) {
        _touchKind[k] = @(RGPadDpad);
        _touchMask[k] = @([self dpadMaskAt:p]);
        return;
    }
    _touchKind[k] = @(100);   // chạm chỗ trống: bỏ qua cả ngón này
}

- (void)move:(UITouch *)t
{
    NSValue *k = [NSValue valueWithNonretainedObject:t];
    NSNumber *kind = _touchKind[k];
    if (!kind) { [self begin:t]; return; }
    CGPoint p = [t locationInView:self];
    switch (kind.intValue) {
        case RGPadDpad: _touchMask[k] = @([self dpadMaskAt:p]); break;   // ra ngoài hình vẫn giữ hướng
        case RGPadFace: _touchMask[k] = @([self faceMaskAt:p strict:NO]); break;
        case RGPadShoulder:
        case RGPadSys:
        case RGPadPause: {
            RGPadEl *e = _touchEl[k];
            _touchMask[k] = @([self rectElAt:p] == e ? [self maskForEl:e] : 0);
            break;
        }
        default: break;
    }
}

- (void)forget:(NSValue *)k
{
    [_touchKind removeObjectForKey:k];
    [_touchMask removeObjectForKey:k];
    [_touchEl removeObjectForKey:k];
}

- (void)end:(UITouch *)t
{
    NSValue *k = [NSValue valueWithNonretainedObject:t];
    RGPadEl *e = _touchEl[k];
    if (e.kind == RGPadPause && ([_touchMask[k] unsignedIntValue] & kPauseBit) && self.onMenu)
        dispatch_async(dispatch_get_main_queue(), self.onMenu);   // ‖ bắn lúc NHẢ tay
    [self forget:k];
}

- (void)apply
{
    unsigned m = 0;
    for (NSNumber *v in _touchMask.allValues) m |= v.unsignedIntValue;
    unsigned changed = m ^ _mask;
    if (!changed) return;
    _mask = m;
    for (unsigned bit = 0; bit < 16; bit++) {
        if (!(changed & (1u << bit))) continue;
        if (self.onButton) self.onButton(bit, (m & (1u << bit)) != 0);
    }
    [self setNeedsDisplay];
}

- (void)touchesBegan:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)e
{
    for (UITouch *t in touches) [self begin:t];
    [self apply];
}
- (void)touchesMoved:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)e
{
    for (UITouch *t in touches) [self move:t];
    [self apply];
}
- (void)touchesEnded:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)e
{
    for (UITouch *t in touches) [self end:t];
    [self apply];
}
- (void)touchesCancelled:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)e
{
    for (UITouch *t in touches) [self forget:[NSValue valueWithNonretainedObject:t]];
    [self apply];
}

- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event
{
    if (self.hidden || !_els || !CGRectContainsPoint(self.bounds, point)) return nil;
    return self;
}

- (void)releaseAll
{
    [_touchKind removeAllObjects];
    [_touchMask removeAllObjects];
    [_touchEl removeAllObjects];
    [self apply];
}

@end
