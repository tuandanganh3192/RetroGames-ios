/** RGGamePadView — xem .h. Số liệu trong file này chép từ module touchinput Android
 *  (dimen.xml, colors.xml, default_styles.xml, strings.xml, layout_*.xml, drawable/*.xml). */
#if !__has_feature(objc_arc)
#error "RGGamePadView.m phai bien dich voi -fobjc-arc"
#endif

#import "RGGamePadView.h"

#include <math.h>
#include <stdlib.h>
#include "core/libretro.h"
#include "core/rg_systems.h"

// ── màu (colors.xml, dạng #ARGB 4 chữ số) ──────────────────────────────────────
static UIColor *rgArgb4(unsigned v)   // 0xARGB
{
    CGFloat a = ((v >> 12) & 0xF) * 17 / 255.0, r = ((v >> 8) & 0xF) * 17 / 255.0;
    CGFloat g = ((v >> 4) & 0xF) * 17 / 255.0, b = (v & 0xF) * 17 / 255.0;
    return [UIColor colorWithRed:r green:g blue:b alpha:a];
}
#define RG_COLOR_DEFAULT rgArgb4(0x8888)   // touch_control_default
#define RG_COLOR_PRESSED rgArgb4(0x8FFF)   // touch_control_pressed
#define RG_COLOR_STROKE  rgArgb4(0x1333)   // touch_control_stroke
#define RG_COLOR_TEXT    rgArgb4(0x4FFF)   // touch_control_text_color

// ── đường vector ───────────────────────────────────────────────────────────────

/** Đọc pathData SVG tối giản: M L H V C S Z (hoa/thường, lặp ngầm). Đủ cho bánh răng,
 *  tam giác Start, vuông Select của drawable Android. Không có lệnh cung (A). */
static UIBezierPath *rgSvgPath(const char *d)
{
    UIBezierPath *p = [UIBezierPath bezierPath];
    CGPoint cur = CGPointZero, start = CGPointZero, lastCtrl = CGPointZero;
    char cmd = 0, prev = 0;
    const char *s = d;
    while (*s) {
        while (*s == ' ' || *s == ',' || *s == '\n') s++;
        if (!*s) break;
        if ((*s >= 'A' && *s <= 'Z') || (*s >= 'a' && *s <= 'z')) cmd = *s++;
        else if (cmd == 'M') cmd = 'L';            // số sau M = L ngầm
        else if (cmd == 'm') cmd = 'l';
        BOOL rel = (cmd >= 'a');
        char up = (char)(rel ? cmd - 32 : cmd);
        double v[6];
        int need = up == 'M' || up == 'L' ? 2 : up == 'H' || up == 'V' ? 1 : up == 'C' ? 6 : up == 'S' ? 4 : 0;
        for (int i = 0; i < need; i++) {
            while (*s == ' ' || *s == ',') s++;
            char *end = NULL;
            v[i] = strtod(s, &end);
            s = end;
        }
        CGPoint o = rel ? cur : CGPointZero;
        switch (up) {
        case 'M': cur = CGPointMake(o.x + v[0], o.y + v[1]); start = cur; [p moveToPoint:cur]; break;
        case 'L': cur = CGPointMake(o.x + v[0], o.y + v[1]); [p addLineToPoint:cur]; break;
        case 'H': cur.x = (rel ? cur.x : 0) + v[0]; [p addLineToPoint:cur]; break;
        case 'V': cur.y = (rel ? cur.y : 0) + v[0]; [p addLineToPoint:cur]; break;
        case 'C': {
            CGPoint c1 = CGPointMake(o.x + v[0], o.y + v[1]), c2 = CGPointMake(o.x + v[2], o.y + v[3]);
            cur = CGPointMake(o.x + v[4], o.y + v[5]);
            [p addCurveToPoint:cur controlPoint1:c1 controlPoint2:c2];
            lastCtrl = c2;
            break;
        }
        case 'S': {
            char pu = (char)(prev >= 'a' ? prev - 32 : prev);
            CGPoint c1 = (pu == 'C' || pu == 'S') ? CGPointMake(2 * cur.x - lastCtrl.x, 2 * cur.y - lastCtrl.y) : cur;
            CGPoint c2 = CGPointMake(o.x + v[0], o.y + v[1]);
            cur = CGPointMake(o.x + v[2], o.y + v[3]);
            [p addCurveToPoint:cur controlPoint1:c1 controlPoint2:c2];
            lastCtrl = c2;
            break;
        }
        case 'Z': [p closePath]; cur = start; break;
        default: s++; break;
        }
        prev = cmd;
    }
    return p;
}

/** action_normal.xml: "M1 15a14 14 0 1 1 0 0.0001" = tròn tâm (15,15) bán kính 14, khung 30. */
static UIBezierPath *rgCirclePath(void)
{
    return [UIBezierPath bezierPathWithOvalInRect:CGRectMake(1, 1, 28, 28)];
}

/** strings.xml vectorpath_direction_right, khung 30:
 *  "M1,15 m2,-2 l8,-8 l14,0 a17,17 0 0,1 0,20 l-14,0 l-8,-8 a3,3 0 0,1 0,-4z" */
static UIBezierPath *rgArrowPath(void)
{
    UIBezierPath *p = [UIBezierPath bezierPath];
    [p moveToPoint:CGPointMake(3, 13)];
    [p addLineToPoint:CGPointMake(11, 5)];
    [p addLineToPoint:CGPointMake(25, 5)];
    // cung r=17 từ (25,5) tới (25,25), cung nhỏ, chiều kim đồng hồ: tâm (25 - sqrt(17²-10²), 15)
    double cx = 25 - sqrt(17.0 * 17 - 10.0 * 10), a = atan2(10.0, 25 - cx);
    [p addArcWithCenter:CGPointMake(cx, 15) radius:17 startAngle:-a endAngle:a clockwise:YES];
    [p addLineToPoint:CGPointMake(11, 25)];
    [p addLineToPoint:CGPointMake(3, 17)];
    // cung r=3 từ (3,17) tới (3,13), chiều kim đồng hồ: tâm (3 + sqrt(9-4), 15)
    double cx2 = 3 + sqrt(5.0), b = atan2(2.0, 3 - cx2);
    [p addArcWithCenter:CGPointMake(cx2, 15) radius:3 startAngle:b endAngle:-b + 2 * M_PI clockwise:YES];
    [p closePath];
    return p;
}

static const char *kGearPath =
    "M19.43,12.98c0.04,-0.32 0.07,-0.64 0.07,-0.98s-0.03,-0.66 -0.07,-0.98l2.11,-1.65c0.19,-0.15 0.24,-0.42 0.12,-0.64l-2,-3.46c-0.12,-0.22 -0.39,-0.3 -0.61,-0.22l-2.49,1c-0.52,-0.4 -1.08,-0.73 -1.69,-0.98l-0.38,-2.65C14.46,2.18 14.25,2 14,2h-4c-0.25,0 -0.46,0.18 -0.49,0.42l-0.38,2.65c-0.61,0.25 -1.17,0.59 -1.69,0.98l-2.49,-1c-0.23,-0.09 -0.49,0 -0.61,0.22l-2,3.46c-0.13,0.22 -0.07,0.49 0.12,0.64l2.11,1.65c-0.04,0.32 -0.07,0.65 -0.07,0.98s0.03,0.66 0.07,0.98l-2.11,1.65c-0.19,0.15 -0.24,0.42 -0.12,0.64l2,3.46c0.12,0.22 0.39,0.3 0.61,0.22l2.49,-1c0.52,0.4 1.08,0.73 1.69,0.98l0.38,2.65c0.03,0.24 0.24,0.42 0.49,0.42h4c0.25,0 0.46,-0.18 0.49,-0.42l0.38,-2.65c0.61,-0.25 1.17,-0.59 1.69,-0.98l2.49,1c0.23,0.09 0.49,0 0.61,-0.22l2,-3.46c0.12,-0.22 0.07,-0.49 -0.12,-0.64l-2.11,-1.65zM12,15.5c-1.93,0 -3.5,-1.57 -3.5,-3.5s1.57,-3.5 3.5,-3.5 3.5,1.57 3.5,3.5 -1.57,3.5 -3.5,3.5z";
static const char *kStartPath = "M8,5v14l11,-7z";       // button_start.xml (group scale 0.75 quanh 12,12)
static const char *kSelectPath = "M6,6h12v12H6z";       // button_select.xml

/** Vẽ `path` (khung viewport `vp`) vừa khít giữa `rect`, giữ tỉ lệ. */
static void rgDrawVector(CGContextRef ctx, UIBezierPath *path, CGFloat vp, CGRect rect, CGFloat extraScale,
                         UIColor *fill, UIColor *stroke, CGFloat strokeVp)
{
    CGFloat side = MIN(rect.size.width, rect.size.height);
    if (side <= 0) return;
    CGFloat k = side / vp;
    CGContextSaveGState(ctx);
    CGContextTranslateCTM(ctx, CGRectGetMidX(rect), CGRectGetMidY(rect));
    CGContextScaleCTM(ctx, k * extraScale, k * extraScale);
    CGContextTranslateCTM(ctx, -vp / 2, -vp / 2);
    [fill setFill];
    [path fill];
    if (stroke) {
        path.lineWidth = strokeVp;
        [stroke setStroke];
        [path stroke];
    }
    CGContextRestoreGState(ctx);
}

/** TextPainter.kt: chữ đậm, cỡ = min(w,h)/3, giữa ô, màu touch_control_text_color. */
static void rgDrawLabel(NSString *text, CGRect r)
{
    if (text.length == 0) return;
    UIFont *font = [UIFont boldSystemFontOfSize:MIN(r.size.width, r.size.height) / 3];
    NSDictionary *attrs = @{ NSFontAttributeName: font, NSForegroundColorAttributeName: RG_COLOR_TEXT };
    CGSize sz = [text sizeWithAttributes:attrs];
    [text drawAtPoint:CGPointMake(CGRectGetMidX(r) - sz.width / 2, CGRectGetMidY(r) - sz.height / 2)
       withAttributes:attrs];
}

// ═════════════════════════════ DirectionPad ═══════════════════════════════════

@interface RGPadDirection : UIView
@property (nonatomic, copy) void (^onStick)(float x, float y);
- (void)releaseAll;
@end

@implementation RGPadDirection {
    int _index;   // -1 = không hướng nào
    UIBezierPath *_arrow;
}
static const CGFloat kDpadDeadZone = 0.3f, kDpadCenterDist = 0.45f, kDpadDrawScale = 0.75f;
static const CGFloat kDpadRotate = 22.5f;

- (instancetype)initWithFrame:(CGRect)f
{
    if ((self = [super initWithFrame:f])) {
        _index = -1;
        _arrow = rgArrowPath();
        self.backgroundColor = [UIColor clearColor];
        self.multipleTouchEnabled = NO;
        self.opaque = NO;
        self.contentMode = UIViewContentModeRedraw;
    }
    return self;
}

- (BOOL)isPressed:(int)i
{
    switch (_index) {
    case 1: return i == 2 || i == 0;   // xuống-phải
    case 3: return i == 2 || i == 4;
    case 5: return i == 6 || i == 4;
    case 7: return i == 6 || i == 0;
    default: return i == _index;
    }
}

- (void)drawRect:(CGRect)rect
{
    CGContextRef ctx = UIGraphicsGetCurrentContext();
    CGFloat d = MIN(self.bounds.size.width, self.bounds.size.height), radius = d / 2;
    CGFloat ds = radius * kDpadDrawScale;
    for (int i = 0; i < 8; i += 2) {
        double ang = (i * 45.0) * M_PI / 180.0;   // (cAngle - 22.5 + 45/2)
        CGFloat cx = radius * kDpadCenterDist * cos(ang) + radius, cy = radius * kDpadCenterDist * sin(ang) + radius;
        CGContextSaveGState(ctx);
        CGContextTranslateCTM(ctx, cx, cy);
        CGContextRotateCTM(ctx, ang);
        rgDrawVector(ctx, _arrow, 30, CGRectMake(-ds / 2, -ds / 2, ds, ds), 1,
                     [self isPressed:i] ? RG_COLOR_PRESSED : RG_COLOR_DEFAULT, RG_COLOR_STROKE, 1);
        CGContextRestoreGState(ctx);
    }
}

- (void)handle:(UITouch *)t
{
    CGFloat radius = MIN(self.bounds.size.width, self.bounds.size.height) / 2;
    CGPoint p = [t locationInView:self];
    CGFloat x = p.x - radius, y = p.y - radius;
    if (x * x + y * y <= radius * kDpadDeadZone * radius * kDpadDeadZone) return;
    double r = kDpadRotate * M_PI / 180.0;   // Matrix.setRotate(22.5): xoay theo chiều kim đồng hồ
    double rx = x * cos(r) - y * sin(r), ry = x * sin(r) + y * cos(r);
    double ang = fmod(atan2(ry, rx) * 180.0 / M_PI + 360.0, 360.0);
    int idx = (int)floor(ang / 45.0);
    if (idx == _index) return;
    _index = idx;
    double a = idx * 45.0 * M_PI / 180.0;
    if (self.onStick) self.onStick((float)cos(a), (float)sin(a));
    [self setNeedsDisplay];
}

- (void)releaseAll
{
    if (_index < 0) return;
    _index = -1;
    if (self.onStick) self.onStick(0, 0);
    [self setNeedsDisplay];
}

- (void)touchesBegan:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)e { [self handle:touches.anyObject]; }
- (void)touchesMoved:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)e { [self handle:touches.anyObject]; }
- (void)touchesEnded:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)e { [self releaseAll]; }
- (void)touchesCancelled:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)e { [self releaseAll]; }
@end

// ═════════════════════════════ ActionButtons ══════════════════════════════════

@interface RGPadActions : UIView
@property (nonatomic, copy) void (^onButton)(unsigned retroId, BOOL pressed);
- (instancetype)initWithRows:(int)rows cols:(int)cols rotate:(CGFloat)deg spacing:(CGFloat)spacing
                      labels:(NSArray<NSString *> *)labels ids:(NSArray<NSNumber *> *)ids;
- (void)releaseAll;
@end

@implementation RGPadActions {
    int _rows, _cols;
    CGFloat _rotate, _spacing;
    NSArray<NSString *> *_labels;
    NSArray<NSNumber *> *_ids;
    NSMutableSet<NSNumber *> *_pressed;   // chỉ số ô
    UIBezierPath *_circle;
    // số đo (ActionButtons.onMeasure)
    CGFloat _notRotated, _buttonSize, _drawSize, _xPad, _yPad;
}

- (instancetype)initWithRows:(int)rows cols:(int)cols rotate:(CGFloat)deg spacing:(CGFloat)spacing
                      labels:(NSArray<NSString *> *)labels ids:(NSArray<NSNumber *> *)ids
{
    if ((self = [super initWithFrame:CGRectZero])) {
        _rows = rows; _cols = cols; _rotate = deg; _spacing = spacing;
        _labels = labels; _ids = ids;
        _pressed = [NSMutableSet set];
        _circle = rgCirclePath();
        self.backgroundColor = [UIColor clearColor];
        self.opaque = NO;
        self.multipleTouchEnabled = YES;
        self.contentMode = UIViewContentModeRedraw;
    }
    return self;
}

- (void)layoutSubviews
{
    [super layoutSubviews];
    _notRotated = MIN(self.bounds.size.width, self.bounds.size.height);
    double rad = fabs(_rotate * M_PI / 180.0);
    CGFloat rotated = _notRotated / (CGFloat)(cos(rad) + sin(rad));
    _buttonSize = round(MIN(rotated / _rows, rotated / _cols));
    _drawSize = round(_buttonSize * (1.0 - _spacing));
    CGFloat bpad = (_buttonSize - _drawSize) * 0.5f, rpad = (_notRotated - rotated) * 0.5f;
    int mx = MAX(_rows, _cols);
    _xPad = bpad + rpad + _buttonSize * 0.5f * abs(_cols - mx);
    _yPad = bpad + rpad + _buttonSize * 0.5f * abs(_rows - mx);
    [self setNeedsDisplay];
}

- (void)drawRect:(CGRect)rect
{
    CGContextRef ctx = UIGraphicsGetCurrentContext();
    CGFloat cx = self.bounds.size.width / 2, cy = self.bounds.size.height / 2;
    double rad = _rotate * M_PI / 180.0;
    CGContextSaveGState(ctx);
    CGContextTranslateCTM(ctx, cx, cy);
    CGContextRotateCTM(ctx, -rad);               // canvas.rotate(-rotateButtons)
    CGContextTranslateCTM(ctx, -cx, -cy);
    for (int r = 0; r < _rows; r++) {
        for (int c = 0; c < _cols; c++) {
            int idx = r * _cols + c;
            CGRect b = CGRectMake(_xPad + c * _buttonSize, _yPad + r * _buttonSize, _drawSize, _drawSize);
            rgDrawVector(ctx, _circle, 30, b, 1,
                         [_pressed containsObject:@(idx)] ? RG_COLOR_PRESSED : RG_COLOR_DEFAULT, RG_COLOR_STROKE, 1);
            if (idx < (int)_labels.count) {
                // chữ đứng thẳng: xoay ngược lại quanh tâm nút
                CGContextSaveGState(ctx);
                CGContextTranslateCTM(ctx, CGRectGetMidX(b), CGRectGetMidY(b));
                CGContextRotateCTM(ctx, rad);
                CGContextTranslateCTM(ctx, -CGRectGetMidX(b), -CGRectGetMidY(b));
                rgDrawLabel(_labels[idx], b);
                CGContextRestoreGState(ctx);
            }
        }
    }
    CGContextRestoreGState(ctx);
}

- (void)handlePoint:(CGPoint)p
{
    CGFloat cx = self.bounds.size.width / 2, cy = self.bounds.size.height / 2;
    double rad = _rotate * M_PI / 180.0;   // touchRotationMatrix.setRotate(+rotate, cx, cy)
    double dx = p.x - cx, dy = p.y - cy;
    CGFloat x = (CGFloat)(dx * cos(rad) - dy * sin(rad) + cx) - _xPad;
    CGFloat y = (CGFloat)(dx * sin(rad) + dy * cos(rad) + cy) - _yPad;
    if (x < 0 || x > _notRotated || y < 0 || y > _notRotated || _buttonSize <= 0) return;
    int col = (int)floor(x / _buttonSize), row = (int)floor(y / _buttonSize);
    if (col < 0 || col >= _cols || row < 0 || row >= _rows) return;
    NSNumber *idx = @(row * _cols + col);
    if ([_pressed containsObject:idx]) return;
    // multipleInputs = true: trượt sang nút bên thì giữ cả hai (bấm chéo B+A).
    [_pressed addObject:idx];
    if (self.onButton && idx.intValue < (int)_ids.count) self.onButton(_ids[idx.intValue].unsignedIntValue, YES);
    [self setNeedsDisplay];
}

- (void)releaseAll
{
    for (NSNumber *idx in _pressed)
        if (self.onButton && idx.intValue < (int)_ids.count) self.onButton(_ids[idx.intValue].unsignedIntValue, NO);
    [_pressed removeAllObjects];
    [self setNeedsDisplay];
}

- (void)touchesBegan:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)e
{
    for (UITouch *t in touches) [self handlePoint:[t locationInView:self]];
}
- (void)touchesMoved:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)e
{
    for (UITouch *t in touches) [self handlePoint:[t locationInView:self]];
}
- (void)touchEndedWithEvent:(UIEvent *)e
{
    // Android nhả TẤT CẢ ở ACTION_UP (ngón cuối rời view). Còn ngón khác đang giữ thì chờ.
    for (UITouch *t in [e touchesForView:self])
        if (t.phase != UITouchPhaseEnded && t.phase != UITouchPhaseCancelled) return;
    [self releaseAll];
}
- (void)touchesEnded:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)e { [self touchEndedWithEvent:e]; }
- (void)touchesCancelled:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)e { [self touchEndedWithEvent:e]; }
@end

// ═════════════════════════════ SingleButton / IconButton ══════════════════════

typedef NS_ENUM(int, RGPadIcon) { RGPadIconNone, RGPadIconStart, RGPadIconSelect, RGPadIconGear };

@interface RGPadButton : UIView
@property (nonatomic, copy) void (^onPress)(BOOL pressed);
@property (nonatomic, copy) void (^onClick)(void);   // chỉ nút bánh răng: bắn lúc NHẢ
- (instancetype)initWithLabel:(NSString *)label icon:(RGPadIcon)icon;
- (void)releaseAll;
@end

@implementation RGPadButton {
    NSString *_label;
    RGPadIcon _icon;
    BOOL _pressed;
    UIBezierPath *_path;
}

- (instancetype)initWithLabel:(NSString *)label icon:(RGPadIcon)icon
{
    if ((self = [super initWithFrame:CGRectZero])) {
        _label = label; _icon = icon;
        _path = icon == RGPadIconStart ? rgSvgPath(kStartPath)
              : icon == RGPadIconSelect ? rgSvgPath(kSelectPath)
              : icon == RGPadIconGear ? rgSvgPath(kGearPath) : nil;
        self.backgroundColor = [UIColor clearColor];
        self.opaque = NO;
        self.contentMode = UIViewContentModeRedraw;
    }
    return self;
}

- (void)drawRect:(CGRect)rect
{
    CGContextRef ctx = UIGraphicsGetCurrentContext();
    CGRect b = self.bounds;
    if (_icon == RGPadIconGear) {
        // default_menu: không nền, đệm 8, bánh răng đổi màu khi nhấn.
        rgDrawVector(ctx, _path, 24, CGRectInset(b, 8, 8), 1,
                     _pressed ? RG_COLOR_PRESSED : RG_COLOR_DEFAULT, RG_COLOR_STROKE, 1);
        return;
    }
    // single_button_normal/pressed: inset ngang 4 dọc 8, bo 3, viền 2.
    CGRect r = CGRectInset(b, 4, 8);
    if (r.size.width > 0 && r.size.height > 0) {
        UIBezierPath *bg = [UIBezierPath bezierPathWithRoundedRect:CGRectInset(r, 1, 1) cornerRadius:3];
        [(_pressed ? RG_COLOR_PRESSED : RG_COLOR_DEFAULT) setFill];
        [bg fill];
        bg.lineWidth = 2;
        [RG_COLOR_STROKE setStroke];
        [bg stroke];
    }
    if (_path) rgDrawVector(ctx, _path, 24, r, 0.75, RG_COLOR_TEXT, nil, 0);   // group scale 0.75
    if (_label.length) rgDrawLabel(_label, b);
}

- (void)setPressedState:(BOOL)p
{
    if (_pressed == p) return;
    _pressed = p;
    [self setNeedsDisplay];
}

- (void)releaseAll
{
    if (_pressed && self.onPress) self.onPress(NO);
    [self setPressedState:NO];
}

- (void)touchesBegan:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)e
{
    if (_pressed) return;
    [self setPressedState:YES];
    if (self.onPress) self.onPress(YES);
}
- (void)touchesEnded:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)e
{
    BOOL was = _pressed;
    [self setPressedState:NO];
    if (self.onPress && was) self.onPress(NO);
    if (self.onClick && was) self.onClick();
}
- (void)touchesCancelled:(NSSet<UITouch *> *)touches withEvent:(UIEvent *)e
{
    // IconButton: huỷ = cú bấm không tính (không bắn click). SingleButton: nhả nút.
    BOOL was = _pressed;
    [self setPressedState:NO];
    if (self.onPress && was) self.onPress(NO);
}
@end

// ═════════════════════════════ RGGamePadView ══════════════════════════════════

@implementation RGGamePadView {
    int _layout;
    int _lc, _lr, _rc, _rr;          // SemiPadConfig cols/rows
    UIView *_left, *_right;
    RGPadDirection *_dpad;
    RGPadActions *_actions;
    RGPadButton *_start, *_select, *_l1, *_l2, *_r1, *_r2, *_menu;
}

- (RGPadButton *)button:(NSString *)label icon:(RGPadIcon)icon retro:(int)retroId into:(UIView *)parent
{
    RGPadButton *b = [[RGPadButton alloc] initWithLabel:label icon:icon];
    __weak RGGamePadView *ws = self;
    if (retroId >= 0) {
        b.onPress = ^(BOOL p) { RGGamePadView *s = ws; if (s.onButton) s.onButton((unsigned)retroId, p); };
    }
    [parent addSubview:b];
    return b;
}

- (instancetype)initWithPadLayout:(int)padLayout
{
    if (!(self = [super initWithFrame:CGRectZero])) return nil;
    _layout = padLayout;
    self.backgroundColor = [UIColor clearColor];
    self.multipleTouchEnabled = YES;
    _left = [[UIView alloc] init];
    _right = [[UIView alloc] init];
    _left.multipleTouchEnabled = _right.multipleTouchEnabled = YES;
    [self addSubview:_left];
    [self addSubview:_right];

    __weak RGGamePadView *ws = self;
    _dpad = [[RGPadDirection alloc] initWithFrame:CGRectZero];
    _dpad.onStick = ^(float x, float y) { RGGamePadView *s = ws; if (s.onDirection) s.onDirection(x, y); };
    [_left addSubview:_dpad];

    // Bảng nút theo từng lớp pad bên Android (actionButtonsMap / singleButtonMap).
    NSArray *labels; NSArray *ids; int rows = 1, cols = 2; CGFloat rot = 30, sp = 0.05;
    switch (padLayout) {
    case RG_PAD_SNES:
    case RG_PAD_PSX:
        labels = @[ @"Y", @"X", @"B", @"A" ];
        ids = @[ @(RETRO_DEVICE_ID_JOYPAD_Y), @(RETRO_DEVICE_ID_JOYPAD_X),
                 @(RETRO_DEVICE_ID_JOYPAD_B), @(RETRO_DEVICE_ID_JOYPAD_A) ];
        rows = 2; cols = 2; rot = 45; sp = 0.1;
        break;
    case RG_PAD_GENESIS:
        labels = @[ @"A", @"B", @"C" ];   // nhãn A B C -> KEYCODE Y B A -> retro Y B A
        ids = @[ @(RETRO_DEVICE_ID_JOYPAD_Y), @(RETRO_DEVICE_ID_JOYPAD_B), @(RETRO_DEVICE_ID_JOYPAD_A) ];
        rows = 1; cols = 3; rot = 15; sp = 0.1;
        break;
    default:   // GB (NES) + GBA
        labels = @[ @"B", @"A" ];
        ids = @[ @(RETRO_DEVICE_ID_JOYPAD_B), @(RETRO_DEVICE_ID_JOYPAD_A) ];
        rows = 1; cols = 2; rot = 30; sp = 0.05;
        break;
    }
    _actions = [[RGPadActions alloc] initWithRows:rows cols:cols rotate:rot spacing:sp labels:labels ids:ids];
    _actions.onButton = ^(unsigned rid, BOOL p) { RGGamePadView *s = ws; if (s.onButton) s.onButton(rid, p); };
    [_right addSubview:_actions];

    _start = [self button:nil icon:RGPadIconStart retro:RETRO_DEVICE_ID_JOYPAD_START into:_right];
    if (padLayout != RG_PAD_GENESIS)
        _select = [self button:nil icon:RGPadIconSelect retro:RETRO_DEVICE_ID_JOYPAD_SELECT into:_left];
    if (padLayout == RG_PAD_SNES || padLayout == RG_PAD_GBA) {
        _l1 = [self button:@"L" icon:RGPadIconNone retro:RETRO_DEVICE_ID_JOYPAD_L into:_left];
        _r1 = [self button:@"R" icon:RGPadIconNone retro:RETRO_DEVICE_ID_JOYPAD_R into:_right];
    } else if (padLayout == RG_PAD_PSX) {
        _l2 = [self button:@"L2" icon:RGPadIconNone retro:RETRO_DEVICE_ID_JOYPAD_L2 into:_left];
        _l1 = [self button:@"L1" icon:RGPadIconNone retro:RETRO_DEVICE_ID_JOYPAD_L into:_left];
        _r1 = [self button:@"R1" icon:RGPadIconNone retro:RETRO_DEVICE_ID_JOYPAD_R into:_right];
        _r2 = [self button:@"R2" icon:RGPadIconNone retro:RETRO_DEVICE_ID_JOYPAD_R2 into:_right];
    }
    _menu = [self button:nil icon:RGPadIconGear retro:-1 into:_right];
    _menu.onClick = ^{ RGGamePadView *s = ws; if (s.onMenu) s.onMenu(); };

    switch (padLayout) {   // SemiPadConfig
    case RG_PAD_GENESIS: _lc = 3; _lr = 6; _rc = 4; _rr = 6; break;
    default:             _lc = 3; _lr = 5; _rc = 3; _rr = 5; break;
    }
    return self;
}

- (void)releaseAll
{
    [_dpad releaseAll];
    [_actions releaseAll];
    RGPadButton *buttons[] = { _start, _select, _l1, _l2, _r1, _r2 };
    for (size_t i = 0; i < sizeof(buttons) / sizeof(buttons[0]); i++) [buttons[i] releaseAll];   // nil = bỏ qua
}

/** Chạm vào chỗ trống của lớp phủ thì để lọt xuống dưới. */
- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event
{
    UIView *v = [super hitTest:point withEvent:event];
    return (v == self || v == _left || v == _right) ? nil : v;
}

/** BaseGamePad + base_layout_gamepad.xml: hai nửa neo hai mép, ô lưới = max(màn)/12. */
- (void)layoutSubviews
{
    [super layoutSubviews];
    CGSize S = self.bounds.size;
    if (S.width <= 0 || S.height <= 0) return;
    UIEdgeInsets ins = UIEdgeInsetsZero;
    if (@available(iOS 11.0, *)) ins = self.safeAreaInsets;
    CGRect screen = [UIScreen mainScreen].bounds;
    CGFloat grid = MAX(screen.size.width, screen.size.height) / 12;
    const CGFloat top = 16, bottom = 5 + ins.bottom, gap = 8;

    CGFloat availW = S.width - ins.left - ins.right - 2 * gap;
    CGFloat availH = S.height - top - bottom;
    CGFloat rw = (CGFloat)_rc / (CGFloat)_lc;   // setHorizontalWeight(right, rc/lc)
    CGFloat lw = MIN(availW / (1 + rw), _lc * grid), rWidth = MIN(availW * rw / (1 + rw), _rc * grid);
    CGFloat lh = lw * _lr / _lc, rh = rWidth * _rr / _rc;
    if (lh > availH) { lh = availH; lw = lh * _lc / _lr; }
    if (rh > availH) { rh = availH; rWidth = rh * _rc / _rr; }
    _left.frame = CGRectMake(ins.left, S.height - bottom - lh, lw, lh);
    _right.frame = CGRectMake(S.width - ins.right - rWidth, S.height - bottom - rh, rWidth, rh);
    [self layoutLeft:CGSizeMake(lw, lh)];
    [self layoutRight:CGSizeMake(rWidth, rh)];
}

- (void)layoutLeft:(CGSize)c
{
    CGFloat w = c.width, h = c.height;
    _dpad.frame = CGRectMake(0, h - w, w, w);                 // ratio 1, start/end parent, đáy
    CGFloat rowH = 0.2f * h, rowY = h - w - rowH;             // heightPercent 0.2, trên thanh hướng
    switch (_layout) {
    case RG_PAD_GB:
        _select.frame = CGRectMake(0, rowY, rowH, rowH);      // vuông, neo trái
        break;
    case RG_PAD_SNES:
    case RG_PAD_GBA:                                          // chuỗi L(1.5) Select(1)
        _l1.frame = CGRectMake(0, rowY, w * 0.6f, rowH);
        _select.frame = CGRectMake(w * 0.6f, rowY, w * 0.4f, rowH);
        break;
    case RG_PAD_PSX:                                          // chuỗi L2 L1 Select (1:1:1)
        _l2.frame = CGRectMake(0, rowY, w / 3, rowH);
        _l1.frame = CGRectMake(w / 3, rowY, w / 3, rowH);
        _select.frame = CGRectMake(2 * w / 3, rowY, w / 3, rowH);
        break;
    default: break;                                           // Genesis: chỉ thanh hướng
    }
}

- (void)layoutRight:(CGSize)c
{
    CGFloat w = c.width, h = c.height;
    if (_layout == RG_PAD_GENESIS) {
        CGFloat a = 0.56f * h, s = 0.1666f * h;               // actions heightPercent 0.56, neo phải
        _actions.frame = CGRectMake(w - a, h - a, a, a);
        _start.frame = CGRectMake(w - s, h - a - s, s, s);
        _menu.frame = CGRectMake(w - s, 0, s, s);
        return;
    }
    _actions.frame = CGRectMake(0, h - w, w, w);
    CGFloat rowH = 0.2f * h, rowY = h - w - rowH;
    switch (_layout) {
    case RG_PAD_GB:
        _start.frame = CGRectMake(w - rowH, rowY, rowH, rowH);
        _menu.frame = CGRectMake(w - rowH, 0, rowH, rowH);
        break;
    case RG_PAD_SNES:                                          // Start(1) R(1.5)
        _start.frame = CGRectMake(0, rowY, w * 0.4f, rowH);
        _r1.frame = CGRectMake(w * 0.4f, rowY, w * 0.6f, rowH);
        _menu.frame = CGRectMake(w - rowH, 0, rowH, rowH);
        break;
    case RG_PAD_GBA: {
        _start.frame = CGRectMake(0, rowY, w * 0.4f, rowH);
        _r1.frame = CGRectMake(w * 0.4f, rowY, w * 0.6f, rowH);
        CGFloat m = 0.33f * w;                                 // menu widthPercent 0.33
        _menu.frame = CGRectMake(w - m, 0, m, m);
        break;
    }
    case RG_PAD_PSX:                                           // Start R1 R2 (1:1:1)
        _start.frame = CGRectMake(0, rowY, w / 3, rowH);
        _r1.frame = CGRectMake(w / 3, rowY, w / 3, rowH);
        _r2.frame = CGRectMake(2 * w / 3, rowY, w / 3, rowH);
        _menu.frame = CGRectMake(w - rowH, 0, rowH, rowH);
        break;
    default: break;
    }
}

@end
