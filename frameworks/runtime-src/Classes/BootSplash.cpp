#include "BootSplash.h"

#include "cocos2d.h"

#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <time.h>

#include <random>

USING_NS_CC;

namespace {

// Font tra bằng tiền tố "res/" chứ không phải "fonts/..." như bên JS. Lý do:
// `main.js:112` mới là chỗ gọi addSearchPath("res"), mà lúc màn này dựng thì
// main.js chưa chạy. Search path hiện chỉ có gốc assets/. Sao cũng vậy.
// 01/10 (ban Card Games bo font 8-bit): Paytone One, cung font LOADING/tagline
// ben GuiSplash.js (res.FONT_UI).
const char* kFontFile = "res/fonts/font_ui.ttf";
const char* kStarFile = "res/start/star.png";

// ── Các con số KHỚP GuiSplash.js (buildScene / pickTheme) ──────────────────
// Thanh nạp: rộng 34% màn, cao 6, chân cách đáy 30; chữ trạng thái cỡ 42 ngay
// trên thanh (chân thanh + cao thanh + 36), alpha 170. Vòng sáng: 7 đĩa đồng tâm,
// bán kính 30% cạnh ngắn, alpha 10 + 2i, tâm tại chỗ icon (W/2, H*0.55). Sao:
// 16 ngôi, cỡ 0,05..0,14 của ảnh 200 px, né vùng icon (±22% W, ±34% H).
const float kBarWFrac   = 0.34f;
const float kBarH       = 6.0f;
const float kBarBottom  = 30.0f;
const float kNoteSize   = 34.0f;   // 01/10: Paytone 34 = chữ hoa cao bằng 8-bit 42 - cùng cỡ LOADING bên GuiSplash.js
const float kNoteGap    = 31.0f;   // 01/10: chân chữ cách mép trên thanh ~17 như bản 8-bit (khe 36)
const int   kStars      = 16;
const float kIconYFrac  = 0.55f;   // GuiSplash.json: splashIcon y 594/1080
const float kGlowFrac   = 0.30f;

// Câu trạng thái lúc chờ (giữ ASCII cho chắc mọi font). Xoay mỗi
// kLineSec giây, dấu chấm chạy mỗi kDotSec giây.
const char* kLines[] = {
    "CHECKING UPDATES",
    "WARMING UP THE CARTRIDGE",
    "SHUFFLING THE DECK",
    "POLISHING PIXELS",
    "TUNING THE ANTENNA",
    "BLOWING INTO THE CARTRIDGE"
};
const int   kLineN   = 6;
const float kLineSec = 1.4f;
const float kDotSec  = 0.3f;

Scene*    g_scene  = nullptr;
DrawNode* g_fill   = nullptr;
DrawNode* g_track  = nullptr;
Label*    g_note   = nullptr;
float     g_ratio  = -1.0f;
float     g_barW   = 0;

std::string g_note_fixed;   // chữ do BootCdn đặt (đang tải); rỗng = xoay câu chờ
int         g_lineIdx = 0;
int         g_dotIdx  = 0;
float       g_lineT   = 0;

// Bộ mẫu đã chọn.
float       g_hue     = 0;
int         g_pattern = 0;      // 0 trơn, 1 chấm, 2 sọc chéo
uint32_t    g_seed    = 0;
bool        g_shown   = false;

/** HSL -> Color4B, cùng công thức GuiSplash.hsl (h độ, s/l 0..1). */
Color4B hsl(float h, float s, float l)
{
    while (h < 0)    h += 360.0f;
    while (h >= 360) h -= 360.0f;
    const float c = (1.0f - fabsf(2.0f * l - 1.0f)) * s;
    const float x = c * (1.0f - fabsf(fmodf(h / 60.0f, 2.0f) - 1.0f));
    const float m = l - c / 2.0f;
    float r = 0, g = 0, b = 0;
    if (h < 60)       { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else              { r = c; b = x; }
    return Color4B((GLubyte)lroundf((r + m) * 255.0f), (GLubyte)lroundf((g + m) * 255.0f),
                   (GLubyte)lroundf((b + m) * 255.0f), 255);
}

Color4F c4f(const Color4B& c, int alpha)
{
    return Color4F(c.r / 255.0f, c.g / 255.0f, c.b / 255.0f, alpha / 255.0f);
}

/**
 * LCG dùng chung với GuiSplash.js (`GuiSplash.lcg`): x = (x*1103515245 + 12345)
 * & 0x7fffffff, trả x / 0x7fffffff. Cùng seed, cùng THỨ TỰ gọi -> cùng vị trí sao.
 */
struct Lcg {
    uint32_t x;
    explicit Lcg(uint32_t seed) : x(seed) {}
    float next()
    {
        x = (x * 1103515245u + 12345u) & 0x7fffffffu;
        return (float)((double)x / 2147483647.0);
    }
};

void applyNote()
{
    if (!g_note) return;
    if (!g_note_fixed.empty()) { g_note->setString(g_note_fixed); return; }
    static const char* dots[] = { "", ".", "..", "..." };
    std::string s = kLines[g_lineIdx % kLineN];
    s += dots[g_dotIdx % 4];
    g_note->setString(s);
}

void redrawBar()
{
    if (!g_fill) return;
    if (g_ratio < 0) { g_fill->setVisible(false); g_track->setVisible(false); return; }
    g_fill->setVisible(true);
    g_track->setVisible(true);
    const float r = g_ratio > 1.0f ? 1.0f : g_ratio;
    g_fill->setScaleX(r < 0.001f ? 0.001f : r);
}

}   // namespace

std::string BootSplash::themeJs()
{
    if (!g_shown) return "";
    static const char* pats[] = { "''", "'dots'", "'diag'" };
    char buf[96];
    ::snprintf(buf, sizeof(buf), "{hue:%.2f,pattern:%s,seed:%u}", g_hue, pats[g_pattern], (unsigned)g_seed);
    return std::string(buf);
}

void BootSplash::show()
{
    if (g_scene) return;

    Director* dir = Director::getInstance();
    const Size win = dir->getWinSize();
    if (win.width <= 0 || win.height <= 0)
    {
        // Chưa có GL view thì không dựng được gì. Bỏ qua im lặng: splash là thứ
        // trang trí, không được phép làm hỏng boot.
        CCLOG("BootSplash: chua co win size, bo qua");
        return;
    }
    const float W = win.width, H = win.height;
    const float shortSide = W < H ? W : H;

    // 30/09 (anh: "cảm giác chữ lệch"): màn này chạy TRƯỚC khi JS đặt design
    // resolution, nên W/H ở đây là PIXEL. Bên GuiSplash.js mọi con số (cỡ chữ 42,
    // thanh cao 6, chân 30, khe 36, cỡ sao) là ĐƠN VỊ THIẾT KẾ của
    // GameUtils.setupDesignResolution: 1920x1080, FIXED_HEIGHT khi khung >= 1.8,
    // FIXED_WIDTH khi hẹp hơn. Trên BlueStacks 1600x900 (tỉ lệ 1.78) một đơn vị
    // = 1600/1920 = 0.833 px, nên chữ C++ 42 px đứng cạnh chữ JS 35 px, cao hơn
    // 12 px - lộ mối nối. Nhân mọi số tuyệt đối với `s` để hai màn trùng nhau
    // trên MỌI máy; các số tương đối (34% W, 30% cạnh ngắn, 0.55 H) giữ nguyên.
    const float ratio = W / H;
    const float s = (ratio >= 1.8f) ? (H / 1080.0f) : (W / 1920.0f);

    // Chọn bộ mẫu. random_device có máy trả hằng số, trộn thêm đồng hồ cho chắc.
    std::random_device rd;
    uint32_t mix = (uint32_t)rd() ^ (uint32_t)time(nullptr) ^ (uint32_t)clock();
    Lcg pick(mix | 1u);
    g_hue     = pick.next() * 360.0f;
    g_pattern = (int)(pick.next() * 3.0f);
    if (g_pattern > 2) g_pattern = 2;
    g_seed    = (uint32_t)(pick.next() * 2147483647.0) | 1u;
    g_shown   = true;

    const Color4B top    = hsl(g_hue, 0.45f, 0.17f);
    const Color4B bottom = hsl(g_hue + 15.0f, 0.55f, 0.05f);
    const Color4B glowC  = hsl(g_hue + 20.0f, 0.70f, 0.55f);
    const Color4B accent = hsl(g_hue + 40.0f, 0.75f, 0.62f);

    g_scene = Scene::create();
    g_scene->retain();

    // Nền gradient dọc: đậm trên, gần đen dưới (JS: cc.LayerGradient(top, bottom, (0,-1))).
    LayerGradient* bg = LayerGradient::create(top, bottom, Vec2(0, -1));
    bg->setContentSize(win);
    g_scene->addChild(bg, -10);

    // Hoạ tiết mờ: chấm lưới 40 / sọc chéo 64, trắng alpha 14 — vẽ MỘT lần.
    if (g_pattern)
    {
        DrawNode* pn = DrawNode::create();
        const Color4F pc(1, 1, 1, 14 / 255.0f);
        if (g_pattern == 1)
        {
            for (float x = 20; x < W; x += 40) for (float y = 20; y < H; y += 40) pn->drawDot(Vec2(x, y), 2, pc);
        }
        else
        {
            for (float i = -H; i < W; i += 64)
            {
                Vec2 v[4] = { Vec2(i, 0), Vec2(i + 14, 0), Vec2(i + 14 + H, H), Vec2(i + H, H) };
                pn->drawPolygon(v, 4, pc, 0, pc);
            }
        }
        g_scene->addChild(pn, -9);
    }

    // Vòng sáng sau chỗ icon sẽ hạ. Ở đây nở 0,6 -> 1 trong 0,6 s rồi nhún nhẹ;
    // bên JS khi nhận theme từ C++ thì bắt đầu ngay ở 1 và chỉ nhún.
    const float ix = W * 0.5f, iy = H * kIconYFrac;
    DrawNode* glow = DrawNode::create();
    const float R = shortSide * kGlowFrac;
    for (int i = 0; i < 7; ++i) glow->drawDot(Vec2(0, 0), R * (1.0f - i * 0.12f), c4f(glowC, 10 + i * 2));
    glow->setPosition(ix, iy);
    glow->setScale(0.6f);
    g_scene->addChild(glow, -5);
    glow->runAction(Sequence::create(EaseSineOut::create(ScaleTo::create(0.6f, 1.0f)),
        RepeatForever::create(Sequence::create(
            EaseSineInOut::create(ScaleTo::create(0.9f, 1.08f)),
            EaseSineInOut::create(ScaleTo::create(0.9f, 1.0f)), nullptr)), nullptr));

    // Sao: đúng thứ tự gọi LCG như JS: x, y, cỡ, chờ, giữ, xoay — cho từng ngôi.
    Lcg rnd(g_seed);
    for (int i = 0; i < kStars; ++i)
    {
        float sx = rnd.next() * W, sy = H * 0.12f + rnd.next() * H * 0.82f;
        const float sc = (0.05f + rnd.next() * 0.09f) * s;   // cỡ sao là đơn vị thiết kế -> nhân s
        const float wait = rnd.next() * 1.4f, hold = 0.5f + rnd.next() * 1.2f, rot = rnd.next() * 90.0f;
        if (fabsf(sx - ix) < W * 0.22f && fabsf(sy - iy) < H * 0.34f) sx = (sx < ix) ? sx - W * 0.22f : sx + W * 0.22f;
        if (sx < 10 * s) sx = 10 * s; if (sx > W - 10 * s) sx = W - 10 * s;
        Sprite* st = Sprite::create(kStarFile);
        if (!st) break;
        st->setPosition(sx, sy);
        st->setScale(0.01f);
        st->setOpacity(0);
        st->setColor(Color3B(255, 244, 200));
        st->setRotation(rot);
        g_scene->addChild(st, 4);
        st->runAction(RepeatForever::create(Sequence::create(
            DelayTime::create(wait),
            Spawn::create(FadeTo::create(0.35f, 230), EaseSineOut::create(ScaleTo::create(0.35f, sc)), RotateBy::create(0.35f, 45), nullptr),
            DelayTime::create(hold * 0.4f),
            Spawn::create(FadeTo::create(0.45f, 0), EaseSineIn::create(ScaleTo::create(0.45f, 0.01f)), RotateBy::create(0.45f, 45), nullptr),
            DelayTime::create(hold), nullptr)));
    }

    // Thanh nạp ở đáy: ray trắng mờ + phần đầy màu nhấn (scaleX theo tiến độ).
    // Thanh nạp: JS làm tròn bw/bx theo đơn vị thiết kế rồi GL nhân s; ở đây làm
    // tròn theo pixel - lệch tối đa 1 px, chấp nhận.
    g_barW = roundf(W * kBarWFrac);
    const float barH = kBarH * s;
    const float bx = roundf((W - g_barW) * 0.5f), by = kBarBottom * s;
    g_track = DrawNode::create();
    g_track->drawSolidRect(Vec2(bx, by), Vec2(bx + g_barW, by + barH), Color4F(1, 1, 1, 40 / 255.0f));
    g_scene->addChild(g_track, 5);
    g_fill = DrawNode::create();
    g_fill->drawSolidRect(Vec2(0, 0), Vec2(g_barW, barH), c4f(accent, 255));
    g_fill->setPosition(bx, by);
    g_scene->addChild(g_fill, 6);

    g_note = Label::createWithTTF("", kFontFile, kNoteSize * s);
    if (g_note)
    {
        g_note->setColor(Color3B(accent.r, accent.g, accent.b));
        g_note->setOpacity(170);
        g_note->setPosition(W * 0.5f, by + barH + kNoteGap * s);
        g_scene->addChild(g_note, 6);
    }
    g_lineIdx = (int)(pick.next() * kLineN) % kLineN;
    g_dotIdx  = 0;
    g_lineT   = 0;
    applyNote();
    redrawBar();

    // Dấu chấm chạy + xoay câu chờ. Tick 0,3 s, cứ đủ 1,4 s thì sang câu khác.
    g_scene->schedule([](float dt) {
        if (!g_note_fixed.empty()) return;
        g_dotIdx = (g_dotIdx + 1) % 4;
        g_lineT += kDotSec;
        if (g_lineT >= kLineSec) { g_lineT = 0; g_lineIdx = (g_lineIdx + 1) % kLineN; }
        applyNote();
    }, kDotSec, "boot_splash_note");

    // `replaceScene` chứ không phải `runWithScene`: nó tự nhận ra chưa có scene
    // nào và gọi `runWithScene` giùm (CCDirector.cpp, dòng đầu của replaceScene).
    // Chọn nó vì `main.js` cũng gọi đúng hàm này — hai bên đi chung một đường
    // thì không có tổ hợp nào chỉ hỏng ở một bên.
    dir->replaceScene(g_scene);
}

void BootSplash::setProgress(float ratio)
{
    if (g_ratio == ratio) return;
    g_ratio = ratio;
    redrawBar();
}

void BootSplash::setNote(const std::string& text)
{
    g_note_fixed = text;
    applyNote();
}
