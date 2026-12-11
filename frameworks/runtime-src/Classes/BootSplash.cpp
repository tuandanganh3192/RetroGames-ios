#include "BootSplash.h"

#include "cocos2d.h"

#include <ctype.h>
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <time.h>

#include <algorithm>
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
// Bản dọc: chỉ xoay câu hợp nhóm tab đang vẽ (09/11 anh: "RETRO vẫn có thể hiện SHUFFLING THE DECK") — chỉ số trong kLines.
const int   kRpLinesRetro[]  = { 0, 1, 3, 4, 5 };   // updates, warming cartridge, pixels, antenna, blowing cartridge
const int   kRpLinesCasual[] = { 0, 3 };            // updates, pixels
const int   kRpLinesCards[]  = { 0, 2 };            // updates, shuffling the deck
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
const int*  g_lineSet  = nullptr;  // câu được xoay (chỉ số kLines); nullptr = cả kLines (khung ngang)
int         g_lineSetN = kLineN;
int         g_dotIdx  = 0;
float       g_lineT   = 0;

// Bộ mẫu đã chọn.
float       g_hue     = 0;
int         g_pattern = 0;      // 0 trơn, 1 chấm, 2 sọc chéo
uint32_t    g_seed    = 0;
bool        g_shown   = false;

// ── Bản dọc kiểu KẸO (23/10, anh: "phần splash C++ và JS vẫn đang style cũ, chưa update đồng bộ với menu") ──
// Khung ĐỨNG = app portal dọc (com.app.test.portrait). Vẽ đúng phần "sân khấu" của RP.initSplash
// (src/UI/GUIsPortrait.js): nền gradient bốn màu của tab mở gần nhất (hai mốc theo chiều cao màn), ray thanh nạp trắng
// có rãnh + phần đầy hồng (THÂN cắt dần, ĐẦU tròn nằm dưới thân, tâm ở mép cắt), chữ trạng thái Nunito Black chàm.
// Không tia sáng / icon / tiêu đề: thương hiệu là việc của màn JS. Bốn màu đọc từ file kRpBgFile (JS ghi mỗi lần đổi
// tab, RP.saveSplashBg) rồi gửi lại JS qua themeJs() -> __boot.splash.bg cho hai màn trùng màu. Số bộ màu tab
// (kRpThemeFile, 06/10) vẫn đọc và gửi như cũ: popup bên JS dùng nó (RP.current). MỌI SỐ ĐO KHỚP RP.SPLASH.
const int   kRpN         = 7;                                   // số bộ màu RP.THEMES
const char* kRpThemeFile = "rp_theme";                          // KHỚP RP.THEME_FILE, trong writable path
const char* kRpBgFile    = "rp_bg";                             // KHỚP RP.SPLASH.BG_FILE, trong writable path
const Color3B kRpBgNes[4] = {                                   // KHỚP RP.CANDY_BG.nes: chưa có file = tab NES
    Color3B(96, 64, 230), Color3B(150, 128, 252), Color3B(232, 214, 252), Color3B(246, 238, 253)
};
const float kRpStop1     = 0.3f;    // mốc gradient tính từ mép trên  (RP.SPLASH.BG_STOP1)
const float kRpStop2     = 0.7f;    //                                (RP.SPLASH.BG_STOP2)
const char* kRpFont      = "res/fonts/font_nunito.ttf";         // Nunito Black = RP.K.FONT
// Giao diện D "CINEMA METAL" (09/11/2026, anh: "background ... theo tab, mỗi tab có 1 background riêng"): nền = tranh
// nhóm tab mở gần nhất (file kRpGroupFile do JS ghi, RP.saveGroup) phủ kín màn + tối dần phía đáy, thanh nạp graphite +
// phần đầy màu nhóm. Thiếu ảnh (seed cũ) thì nền BASE trơn. KHỚP RP.initSplash / RP.D.
const char* kRpGroupFile = "rpd_group";                         // KHỚP RP.D.GROUP_FILE, trong writable path
const char* kRpArtFile   = "res/portrait/rpd_bg_";              // + nhóm + ".webp": tranh 1080 x 1620 (RP.D.BG)
const float kRpArtW      = 1080.0f;
const float kRpArtH      = 1620.0f;
const float kRpShadeH    = 0.30f;   // dải tối dần phía đáy / chiều cao màn (RP.D.SPLASH_SHADE_H; 09/11 anh: "đen xì")
const GLubyte kRpShadeA  = 150;     // RP.D.SPLASH_SHADE_A
const Color3B kRpBase(11, 11, 15);                               // RP.D.BASE
const char* kRpTrackFile = "res/portrait/rpd_load_track.webp";  // ray 2x 560 x 48 (RP.D.LOAD_TRACK)
const char* kRpFillFile  = "res/portrait/rpd_load_fill_";       // + nhóm + ".webp": thân 2x 525 x 22, đầu phải vuông
const char* kRpCapFile   = "res/portrait/rpd_load_cap_";        // + nhóm + ".webp": đầu tròn 2x 22
const float kRpBarY      = 110.0f;  // chân ray cách đáy               (RP.SPLASH.BAR_Y)
const float kRpBarH      = 48.0f;   //                                 (RP.SPLASH.BAR_H)
const float kRpFillW     = 525.0f;  // phần đầy dài nhất, giữa rãnh 531 (RP.SPLASH.FILL_W; 09/11 anh: "ghép lệch")
const float kRpFillH     = 22.0f;   //                                 (RP.SPLASH.FILL_H)
const float kRpFillDy    = 0.6f;    // tâm rãnh cao hơn tâm ray        (RP.SPLASH.FILL_DY)
const float kRpNoteSize  = 34.0f;   //                                 (RP.SPLASH.NOTE_SIZE)
const float kRpNoteGap   = 44.0f;   // mép trên ray -> tâm chữ         (RP.SPLASH.NOTE_GAP)
const Color3B kRpNoteColor(214, 214, 222);                      // RP.D.NAME (tranh không còn tối đen phía đáy)
// Theme sáng theo giờ (09/11/2026, anh: "thêm 1 bản theme light ... Màu sắc thay đổi theo giờ trong ngày, bản test có button
// đổi"): file kRpDayFile (dòng THEME của menu ≡ ghi auto / light / dark; chưa có = auto) + giờ máy -> khung. Khung sáng: tranh
// rpl_bg_<nhóm>_<khung>, nền BASE của khung, ray sáng, chữ navy; khung tối = giao diện D như trên. KHỚP RP.DAY / RP.LT.
const char* kRpDayFile     = "rpd_daytheme";                      // KHỚP RP.DAY.FILE, trong writable path
struct RpDaySlot { int from; const char* name; Color3B base; };
const RpDaySlot kRpDayHours[] = {                                // KHỚP RP.DAY.HOURS + RP.LT.<khung>.BASE
    { 5, "morning", Color3B(247, 238, 241) },
    { 10, "noon", Color3B(238, 242, 250) },
    { 16, "evening", Color3B(250, 241, 232) },
    { 19, "night", Color3B(11, 11, 15) }
};
const char* kRpLtArtFile   = "res/portrait/rpl_bg_";              // + nhóm + "_" + khung + ".webp" (RP.LT BG + BG_SUF)
const char* kRpLtTrackFile = "res/portrait/rpl_load_track.webp";  // RP.LT.common.SPLASH_TRACK
const GLubyte kRpLtShadeA  = 170;                                 // RP.LT.common.SPLASH_SHADE_A
const Color3B kRpLtNote(30, 45, 90);                              // RP.LT.common.NAME

int     g_rp      = -1;             // số bộ màu đã đọc; -1 = khung ngang (bản cũ)
Color3B g_rpBg[4];                  // bốn màu nền đã vẽ
// Thân phần đầy = mép trái tròn (g_rpFillL, nửa chiều cao ảnh, giữ cỡ) + phần còn lại của ảnh giãn theo tiến độ (g_rpFill).
// Giãn chứ không cắt (10/11, anh: "phần đỏ ngắn ở đầu khác hẳn phía sau"): ảnh thân là dải màu nhạt -> đậm từ trái qua
// phải, đầu tròn mang màu cuối dải; cắt thì chỗ đầu tròn là màu giữa dải, lệch hẳn đầu. Giãn thì sát đầu luôn là màu cuối
// dải, tới 100% y hệt cắt.
Sprite* g_rpFill  = nullptr;        // thân trừ mép trái, neo trái, giãn ngang theo tiến độ
Sprite* g_rpFillL = nullptr;        // mép trái tròn của thân
Sprite* g_rpCap   = nullptr;        // đầu tròn
Size    g_rpFull;                   // cỡ ảnh thân (điểm ảnh texture)
float   g_rpKx    = 1.0f;           // pixel màn mỗi điểm ảnh thân theo ngang lúc đầy (ảnh dài đúng bw)
float   g_rpLp    = 0.0f;           // bề ngang mép trái trong ảnh (điểm ảnh texture)
float   g_rpS     = 1.0f;           // pixel mỗi đơn vị thiết kế
float   g_rpX0    = 0.0f;           // mép trái phần đầy (pixel)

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
    const int i = g_lineIdx % g_lineSetN;
    std::string s = kLines[g_lineSet ? g_lineSet[i] : i];
    s += dots[g_dotIdx % 4];
    g_note->setString(s);
}

void redrawBar()
{
    if (g_rp >= 0)
    {
        // Bản dọc: ray luôn hiện (JS cũng vẽ ray từ đầu, mối nối không nháy), phần đầy ẩn khi chưa có tiến độ. Mép cắt
        // thân đi từ một bán kính tới hết thân; đầu tròn nằm dưới thân, tâm ở mép cắt -> luôn tròn hai đầu.
        if (!g_rpFill) return;
        const bool on = g_ratio > 0.0f;
        g_rpFill->setVisible(on);
        if (g_rpFillL) g_rpFillL->setVisible(on);
        if (g_rpCap) g_rpCap->setVisible(on);
        if (!on) return;
        const float r   = g_ratio > 1.0f ? 1.0f : g_ratio;
        const float rad = kRpFillH * 0.5f, bw = kRpFillW - rad;
        const float e   = rad + r * (bw - rad);                     // mép phải thân, đơn vị thiết kế từ mép trái
        const float px  = e * g_rpS - g_rpLp * g_rpKx;              // phần giãn, pixel
        g_rpFill->setScaleX(std::max(0.0001f, px) / (g_rpFull.width - g_rpLp));
        if (g_rpCap) g_rpCap->setPositionX(g_rpX0 + e * g_rpS);
        return;
    }
    if (!g_fill) return;
    if (g_ratio < 0) { g_fill->setVisible(false); g_track->setVisible(false); return; }
    g_fill->setVisible(true);
    g_track->setVisible(true);
    const float r = g_ratio > 1.0f ? 1.0f : g_ratio;
    g_fill->setScaleX(r < 0.001f ? 0.001f : r);
}

/** Bốn màu nền từ file kRpBgFile ("r,g,b;r,g,b;r,g,b;r,g,b"); thiếu / hỏng thì tab NES (cùng mặc định với JS). */
void readRpBg()
{
    for (int i = 0; i < 4; ++i) g_rpBg[i] = kRpBgNes[i];
    FileUtils* fu = FileUtils::getInstance();
    const std::string path = fu->getWritablePath() + kRpBgFile;
    if (!fu->isFileExist(path)) return;
    const std::string str = fu->getStringFromFile(path);
    int v[12];
    if (sscanf(str.c_str(), "%d,%d,%d;%d,%d,%d;%d,%d,%d;%d,%d,%d", &v[0], &v[1], &v[2], &v[3], &v[4], &v[5],
               &v[6], &v[7], &v[8], &v[9], &v[10], &v[11]) != 12)
        return;
    for (int i = 0; i < 12; ++i)
        if (v[i] < 0 || v[i] > 255) return;
    for (int i = 0; i < 4; ++i) g_rpBg[i] = Color3B((GLubyte)v[3 * i], (GLubyte)v[3 * i + 1], (GLubyte)v[3 * i + 2]);
}

/**
 * Khung giờ (RP.daySlot), trả chỉ số kRpDayHours. kRpDayFile (menu ≡): "dark" -> khung tối; "light" -> khung sáng của giờ
 * máy, giờ tối thì khung sáng gần nhất (trước trưa SÁNG, sau trưa CHIỀU); "auto" / chưa có file / giá trị lạ (tên khung nút
 * cheat bản test cũ ghi, nút đã gỡ 09/11) -> theo giờ máy.
 */
int rpDaySlot(FileUtils* fu)
{
    const int n = (int)(sizeof(kRpDayHours) / sizeof(kRpDayHours[0]));
    const std::string path = fu->getWritablePath() + kRpDayFile;
    std::string v;
    if (fu->isFileExist(path))
    {
        v = fu->getStringFromFile(path);
        v.erase(std::remove_if(v.begin(), v.end(), [](char c) { return isspace((unsigned char)c) != 0; }), v.end());
        if (v == "dark") return n - 1;
    }
    time_t now = time(nullptr);
    const struct tm* lt = localtime(&now);     // localtime_r không có trên win32 (simulator)
    const int hour = lt ? lt->tm_hour : 12;
    int slot = n - 1;       // trước 5 giờ sáng = khung tối (cuối bảng)
    for (int i = 0; i < n; ++i)
        if (hour >= kRpDayHours[i].from) slot = i;
    if (v == "light" && slot == n - 1)
        slot = hour < 12 ? 0 : n - 2;       // khung sáng đầu (SÁNG) / cuối (CHIỀU)
    return slot;
}

/** Sân khấu bản dọc, gọi từ show() khi khung đứng. Tạo g_scene, chưa replaceScene. */
void buildPortrait(float W, float H, float s)
{
    std::random_device rd;
    uint32_t mix = (uint32_t)rd() ^ (uint32_t)time(nullptr) ^ (uint32_t)clock();
    Lcg pick(mix | 1u);

    // Số bộ màu tab mở gần nhất (popup JS). Chưa có file (cài mới) / số hỏng thì 0 = tab NES. pick chỉ còn dùng để
    // bốc câu chờ.
    int idx = 0;
    FileUtils* fu = FileUtils::getInstance();
    const std::string themePath = fu->getWritablePath() + kRpThemeFile;
    if (fu->isFileExist(themePath))
    {
        const int v = atoi(fu->getStringFromFile(themePath).c_str());
        if (v >= 0 && v < kRpN) idx = v;
    }
    g_rp    = idx;
    g_rpS   = s;
    g_shown = true;
    readRpBg();     // bốn màu vẫn gửi JS (themeJs) cho popup cũ; nền D không dùng

    // Nhóm tab mở gần nhất (RP.savedGroup): chưa có file / hỏng thì retro. C++ không biết game chủ: JS (RP.initSplash)
    // ghi nhóm mặc định RP.defaultGroup (nhóm tab game chủ, không có thì retro) ngay lần mở đầu, từ lần sau C++ đọc file
    // (anh 11/12/2026, Retro Console iOS: mới cài ra tranh casual / lá bài là sai).
    std::string grp = "retro";
    const std::string groupPath = fu->getWritablePath() + kRpGroupFile;
    if (fu->isFileExist(groupPath))
    {
        std::string v = fu->getStringFromFile(groupPath);
        v.erase(std::remove_if(v.begin(), v.end(), [](char c) { return isspace((unsigned char)c) != 0; }), v.end());
        if (v == "retro" || v == "casual" || v == "cards") grp = v;
    }
    if (grp == "cards")       { g_lineSet = kRpLinesCards;  g_lineSetN = (int)(sizeof(kRpLinesCards) / sizeof(int)); }
    else if (grp == "casual") { g_lineSet = kRpLinesCasual; g_lineSetN = (int)(sizeof(kRpLinesCasual) / sizeof(int)); }
    else                      { g_lineSet = kRpLinesRetro;  g_lineSetN = (int)(sizeof(kRpLinesRetro) / sizeof(int)); }

    // Khung giờ: khung sáng đổi tranh / BASE / ray / chữ (RP.applyDayTheme).
    const RpDaySlot& day = kRpDayHours[rpDaySlot(fu)];
    const bool light = std::string(day.name) != "night";
    const Color3B bc = light ? day.base : kRpBase;
    const std::string artFile = light ? std::string(kRpLtArtFile) + grp + "_" + day.name + ".webp"
                                      : std::string(kRpArtFile) + grp + ".webp";

    g_scene = Scene::create();
    g_scene->retain();

    // Nền D: BASE + tranh nhóm phủ kín màn (cắt giữa) + dải tối dần phía đáy (RP.initSplash).
    LayerColor* base = LayerColor::create(Color4B(bc.r, bc.g, bc.b, 255), W, H);
    g_scene->addChild(base, -11);
    if (Sprite* art = Sprite::create(artFile))
    {
        art->setScale(std::max(W / kRpArtW, H / kRpArtH));
        art->setPosition(W * 0.5f, H * 0.5f);
        g_scene->addChild(art, -10);
    }
    LayerGradient* shade = LayerGradient::create(Color4B(bc.r, bc.g, bc.b, 0),
                                                 Color4B(bc.r, bc.g, bc.b, light ? kRpLtShadeA : kRpShadeA));
    shade->setContentSize(Size(W, roundf(H * kRpShadeH)));
    g_scene->addChild(shade, -9);

    // Thanh nạp. Ảnh vẽ ở 2x đơn vị thiết kế -> 0,5 x s ra pixel. Thiếu ảnh (APK lạ) thì bỏ phần đó: splash là đồ
    // trang trí, không được làm hỏng boot.
    const float barCY = (kRpBarY + kRpBarH * 0.5f) * s, fy = barCY + kRpFillDy * s;
    g_rpX0 = W * 0.5f - kRpFillW * 0.5f * s;
    if (Sprite* track = Sprite::create(light ? kRpLtTrackFile : kRpTrackFile))
    {
        track->setScale(0.5f * s);
        track->setPosition(W * 0.5f, barCY);
        g_scene->addChild(track, 5);
    }
    g_rpCap = Sprite::create(std::string(kRpCapFile) + grp + ".webp");
    if (g_rpCap)
    {
        g_rpCap->setScale(0.5f * s);
        g_rpCap->setPosition(g_rpX0 + kRpFillH * 0.5f * s, fy);
        g_rpCap->setVisible(false);
        g_scene->addChild(g_rpCap, 6);
    }
    const std::string fillFile = std::string(kRpFillFile) + grp + ".webp";
    g_rpFill = Sprite::create(fillFile);
    if (g_rpFill)
    {
        g_rpFull = g_rpFill->getContentSize();
        // Ảnh thân dài đúng bw = kRpFillW - nửa đầu lúc đầy; mép trái tròn = nửa chiều cao ảnh, giữ nguyên cỡ.
        g_rpKx = s * (kRpFillW - kRpFillH * 0.5f) / g_rpFull.width;
        g_rpLp = roundf(g_rpFull.height * 0.5f);
        g_rpFillL = Sprite::create(fillFile);
        if (g_rpFillL)
        {
            g_rpFillL->setTextureRect(Rect(0, 0, g_rpLp, g_rpFull.height));
            g_rpFillL->setAnchorPoint(Vec2(0, 0.5f));
            g_rpFillL->setScale(g_rpKx, 0.5f * s);
            g_rpFillL->setPosition(g_rpX0, fy);
            g_rpFillL->setVisible(false);
            g_scene->addChild(g_rpFillL, 7);
        }
        g_rpFill->setTextureRect(Rect(g_rpLp, 0, g_rpFull.width - g_rpLp, g_rpFull.height));
        g_rpFill->setAnchorPoint(Vec2(0, 0.5f));
        g_rpFill->setScale(g_rpKx, 0.5f * s);
        g_rpFill->setPosition(g_rpX0 + g_rpLp * g_rpKx, fy);
        g_rpFill->setVisible(false);
        g_scene->addChild(g_rpFill, 7);
    }

    g_note = Label::createWithTTF("", kRpFont, kRpNoteSize * s);
    if (g_note)
    {
        g_note->setColor(light ? kRpLtNote : kRpNoteColor);
        g_note->setPosition(W * 0.5f, (kRpBarY + kRpBarH + kRpNoteGap) * s);
        g_scene->addChild(g_note, 6);
    }
    g_lineIdx = (int)(pick.next() * g_lineSetN) % g_lineSetN;
    g_dotIdx  = 0;
    g_lineT   = 0;
    applyNote();
    redrawBar();

    // Dấu chấm chạy + xoay câu chờ, y như khung ngang.
    g_scene->schedule([](float dt) {
        if (!g_note_fixed.empty()) return;
        g_dotIdx = (g_dotIdx + 1) % 4;
        g_lineT += kDotSec;
        if (g_lineT >= kLineSec) { g_lineT = 0; g_lineIdx = (g_lineIdx + 1) % g_lineSetN; }
        applyNote();
    }, kDotSec, "boot_splash_note");
}

}   // namespace

std::string BootSplash::themeJs()
{
    if (!g_shown) return "";
    if (g_rp >= 0)
    {
        char rb[96];
        ::snprintf(rb, sizeof(rb), "{rp:%d,bg:'%d,%d,%d;%d,%d,%d;%d,%d,%d;%d,%d,%d'}", g_rp,
                   g_rpBg[0].r, g_rpBg[0].g, g_rpBg[0].b, g_rpBg[1].r, g_rpBg[1].g, g_rpBg[1].b,
                   g_rpBg[2].r, g_rpBg[2].g, g_rpBg[2].b, g_rpBg[3].r, g_rpBg[3].g, g_rpBg[3].b);
        return std::string(rb);
    }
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
    // 06/10 bản dọc (GameUtils.PORTRAIT_PORTAL): khung đứng thì bên JS là 1080x1920
    // FIXED_WIDTH, một đơn vị = W/1080 px. Giữ công thức ngang ở đây thì mọi chữ/sao
    // C++ chỉ bằng nửa bên JS và lộ cú nhảy cỡ lúc hai màn nối nhau.
    const float s = (H > W) ? (W / 1080.0f)
                  : (ratio >= 1.8f) ? (H / 1080.0f) : (W / 1920.0f);

    if (H > W)
    {
        buildPortrait(W, H, s);
        dir->replaceScene(g_scene);
        return;
    }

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
    g_lineIdx = (int)(pick.next() * g_lineSetN) % g_lineSetN;
    g_dotIdx  = 0;
    g_lineT   = 0;
    applyNote();
    redrawBar();

    // Dấu chấm chạy + xoay câu chờ. Tick 0,3 s, cứ đủ 1,4 s thì sang câu khác.
    g_scene->schedule([](float dt) {
        if (!g_note_fixed.empty()) return;
        g_dotIdx = (g_dotIdx + 1) % 4;
        g_lineT += kDotSec;
        if (g_lineT >= kLineSec) { g_lineT = 0; g_lineIdx = (g_lineIdx + 1) % g_lineSetN; }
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
