/* =========================================================================================================================
 * THƯ VIỆN GAME iOS — giao diện JS (nhánh ios, 08/12/2026). Hợp đồng native: scratch-mh/ios-import-ui/contract_lib.txt
 * (NativeUtilsIOS lib*, sự kiện IOSLibrary._onNative). Khuôn anh duyệt (phong cách B "Retro arcade night"):
 * kit/ref/lib_B.png (thư viện có game), sc1.png (trống), add_B.png (bảng Add Games), sc2.png (hướng dẫn 3 bước),
 * sc3.png (Free Games), sc4.png (menu giữ lâu). Ảnh: res/ios_lib/*.webp (+ kit.json), bìa mặc định res/ios_lib/covers.
 *
 * CHỈ iPhone (cc.sys.isNative && OS_IOS). Android nạp file này (project.json chung) nhưng không dựng gì, không gọi native,
 * không ghi localStorage: mọi cửa vào hỏi RGL.on() trước. Bản web chỉ chạy khi trang thử đặt window.RG_IOS_WEB_MOCK
 * (bộ giả lập native, scratch-mh/ios-mac-run/libui/harness) — JSB không bao giờ đọc cờ đó.
 *
 *   IOSLibrary        cầu native (jsb.reflection -> NativeUtilsIOS lib*), parse JSON, phát lại sự kiện cho màn đang mở.
 *   IOSLibraryGui     màn Thư viện (GuiId.IOS_LIBRARY): thanh trên (bánh răng / tiêu đề / ? / GO PREMIUM), máy cầm tay +
 *                     mũi tên đổi hệ, dải chip hệ, ô tìm, lưới 2 cột (cuộn tự viết: RGLScroller, không dùng ScrollView vì
 *                     nuốt chạm), ADD GAMES + FAVORITES; không có game -> màn trống (robot).
 *   Lớp phủ (RGLOverlay): bảng Add Games, hướng dẫn 3 bước, Free Games, Credits, giấy phép, menu giữ lâu, ô lưu, đổi
 *                     tên, xác nhận xoá, bảng cài đặt (bánh răng).
 *
 * Số đo: px của KHUÔN (đo bằng script, không ước mắt) đổi sang đơn vị màn bằng RGL.frame (k = 1080 / bề ngang màn khuôn);
 * khối trên neo đỉnh vùng an toàn, khối dưới neo đáy. Chữ: RGL.text vẽ cỡ x Q rồi thu 1/Q (cấm setScale > 1 cho chữ),
 * đặt theo TÂM CHỮ HOA. ES5 thuần (JSB SpiderMonkey). Không DrawNode, không tự vẽ hình bằng code.
 * ======================================================================================================================= */

if (typeof GuiId !== "undefined" && GuiId.IOS_LIBRARY === undefined) GuiId.IOS_LIBRARY = 71;

var RGL = {
    DIR: "res/ios_lib/",
    F: {
        PIX: "res/fonts/font_pixelify_b.ttf",     // Pixelify Sans Bold (OFL-PixelifySans.txt): tiêu đề chữ điểm ảnh
        PIXSB: "res/fonts/font_pixelify_sb.ttf",  // Pixelify Sans SemiBold: ô tìm
        BOLD: "res/fonts/font_rubik.ttf",         // Rubik Bold (OFL-Rubik.txt): tên game, nhãn chip, giá
        BODY: "res/fonts/font_menu.ttf"           // Inter SemiBold (OFL-Inter.txt): chữ thân
    },
    // chiều cao chữ hoa / cỡ chữ (OS/2 sCapHeight) và độ lệch (tâm chữ hoa - tâm nhãn) / cỡ chữ trên JSB:
    // FreeType: nhãn cao = ascender - descender, đường chân cách đáy |descender| -> lệch = (|desc| + cap - asc) / 2.
    CAP: {}, CAPOFF: {},
    WEB_FONT: {}, WEB_CAPOFF: {},                 // chỉ trang thử web điền (tên họ font CSS + lệch đo thật)
    SAFE_TOP_REF: 162,                            // vùng an toàn trên iPhone 15 (59 pt) theo đơn vị màn 1080
    SAFE_BOT_REF: 93,                             // dưới 34 pt
    // kích cỡ ảnh kit (px) + 9-slice [trái, trên, phải, dưới] (kit.json)
    SZ: {
        btn_gear: [200, 186], btn_help: [201, 187], btn_back: [201, 187], btn_close: [200, 187],
        chip_normal: [191, 197], chip_selected: [191, 199], search_box: [935, 137], row_free: [666, 143],
        card_frame: [457, 418], card_frame_mask: [457, 418], cover_frame_small_mask: [277, 209], menu_row: [664, 110], menu_row_danger: [664, 114], tag_pill: [215, 90],
        option_card: [378, 292], sheet_panel_l: [306, 759], sheet_panel_r: [294, 759], step_pill: [327, 95], hint_pill: [971, 108],
        plan_card: [281, 361], plan_card_best: [299, 401],
        cover_frame_small: [277, 209], guide_panel: [587, 884], title_underline: [772, 35],
        scene_empty: [1475, 923]
    },
    NINE: {
        chip_normal: [42, 42, 42, 42], chip_selected: [42, 42, 42, 42],
        search_box: [140, 61, 61, 61],            // nắp trái ôm trọn kính lúp vẽ sẵn (x 55..128)
        row_free: [64, 64, 64, 64], card_frame: [92, 92, 92, 92],
        menu_row: [49, 49, 90, 49], menu_row_danger: [51, 51, 90, 51],   // nắp phải ôm mũi tên > vẽ sẵn
        tag_pill: [40, 40, 40, 40], option_card: [64, 64, 64, 64],
        // tấm sheet chia đôi tại tâm tay nắm (ảnh gốc x 306; tay nắm 247..365 x 33..47): nửa tay nắm nằm trong nắp KHÔNG
        // giãn -> tay nắm giữ đúng cỡ (118 x k px ảnh), chỉ dải 70..247 / 365..530 giãn ngang
        sheet_panel_l: [70, 70, 59, 70], sheet_panel_r: [59, 70, 70, 70], step_pill: [42, 42, 42, 42],
        hint_pill: [110, 48, 48, 48],             // nắp trái ôm bóng đèn vẽ sẵn (x 51..95)
        plan_card: [62, 62, 62, 62], plan_card_best: [66, 66, 66, 66],
        cover_frame_small: [40, 40, 40, 40], guide_panel: [70, 70, 70, 70]
    },
    // màn khuôn: mép trái / đỉnh / đáy / bề ngang (px ảnh khuôn) — đo bằng script (ios-mac-run/libui/tools)
    FR: {
        LIB: { left: 17, top: 110, bottom: 991, w: 350 },   // lib_B.png, add_B.png
        SC: { left: 19, top: 112, bottom: 959, w: 347 },    // sc1..sc4.png
        PAY: { left: 0, top: 66, bottom: 852, w: 386 }      // pay1.png
    },
    C: {
        WHITE: cc.color(255, 255, 255), YELLOW: cc.color(255, 222, 110), GOLD: cc.color(255, 196, 64),
        LILAC: cc.color(222, 208, 255), SOFT: cc.color(236, 228, 255), PINK: cc.color(255, 92, 170),
        RED: cc.color(255, 120, 120), INK: cc.color(46, 12, 64), DIM: cc.color(170, 150, 210),
        SHADOW: cc.color(10, 0, 24, 200), VEIL: cc.color(6, 0, 16)
    },
    SYS_LABEL: { nes: "NES", snes: "SNES", gb: "GB", gbc: "GBC", gba: "GBA", genesis: "GENESIS", sms: "SMS", gg: "GG", ps1: "PS1" },
    // dải chip: id chip -> hệ gom (GENESIS/SMS gom genesis + sms + gg)
    CHIPS: [
        // hero = hinh to dau Thu vien cua chip (anh 09/12: bam chip / mui ten thi hinh chuyen); 8 anh cung khung 584 x 313
        { id: "all", label: "ALL", icon: "sys_all", hero: "hero_all", systems: null },
        { id: "nes", label: "NES", icon: "sys_nes", hero: "hero_nes", systems: ["nes"] },
        { id: "snes", label: "SNES", icon: "sys_snes", hero: "hero_snes", systems: ["snes"] },
        { id: "gb", label: "GB", icon: "sys_gb", hero: "hero_gb", systems: ["gb"] },
        { id: "gbc", label: "GBC", icon: "sys_gbc", hero: "hero_gbc", systems: ["gbc"] },
        { id: "gba", label: "GBA", icon: "sys_gba", hero: "hero_gba", systems: ["gba"] },
        { id: "genesis", label: "GENESIS", icon: "sys_genesis", hero: "hero_genesis", systems: ["genesis", "sms", "gg"] },
        { id: "ps1", label: "PS1", icon: "sys_ps1", hero: "hero_ps1", systems: ["ps1"] }
    ],
    // font_menu.ttf (Inter, dùng chung Android) là bản cắt: ASCII + 11 ký tự dưới. Chữ thân có ký tự ngoài bộ này (tên tác giả
    // "Niño Díaz", giấy phép, tên tệp người dùng...) thì CẢ đoạn vẽ bằng Noto Sans (đủ Latin/Hy Lạp) thay vì ô "NO GLYPH".
    BODY_EXTRA: "©®·×–—‘’“”…",
    BODY_FALLBACK: "res/fonts/font_notosans_1.ttf",
    EDIT_FONT: "HelveticaNeue-Medium",            // ô gõ (cc.EditBox = UITextField): tên font hệ thống iOS, không phải tệp TTF
    KEY_GUIDE: "IOS_LIB_GUIDE_SEEN",
    KEY_CHIP: "IOS_LIB_CHIP"
};
(function () {
    var F = RGL.F;
    RGL.CAP[F.PIX] = 0.65; RGL.CAPOFF[F.PIX] = 0.005;        // chữ H thật của Pixelify cao 650/1000 (sCapHeight ghi 700)
    RGL.CAP[F.PIXSB] = 0.65; RGL.CAPOFF[F.PIXSB] = 0.005;
    RGL.CAP[F.BOLD] = 0.70; RGL.CAPOFF[F.BOLD] = 0.0075;
    RGL.CAP[F.BODY] = 0.7275; RGL.CAPOFF[F.BODY] = 0.0;
    RGL.CAP[RGL.BODY_FALLBACK] = 0.714; RGL.CAPOFF[RGL.BODY_FALLBACK] = -0.031;   // Noto Sans: (|desc| 293 + cap 714 - asc 1069) / 2
})();

/* == Cổng ================================================================================================================ */

RGL.ios = function () { return !!(cc.sys.isNative && cc.sys.os === cc.sys.OS_IOS); };
RGL.webMock = function () {
    return !cc.sys.isNative && typeof window !== "undefined" && !!window.RG_IOS_WEB_MOCK;
};
RGL.on = function () { return RGL.ios() || RGL.webMock(); };
RGL.log = function (s) { cc.log("IOSLibrary: " + s); };

/**
 * Quảng cáo MỞ GAME rồi mới chạy launch — chép đúng GuiCasualGames.showOpenAdThen của portal (anh 09/12, TestFlight 1:
 * "bật game thoát ra vào lại mấy lần k thấy quảng cáo"). Thư viện trước gọi thẳng IOSLibrary.play nên KHÔNG ai gọi
 * canShowAdOnGameOpen -> bộ đếm lượt chơi (firstFreePlays) đứng 0 mãi -> mọi quảng cáo (mở game, START x3, Restart)
 * bị chặn "lượt miễn phí". Thứ tự: isGameAdsReady TRƯỚC (canShowAdOnGameOpen vừa tăng đếm vừa đóng dấu giờ, hỏi khi
 * chắc chắn không chiếu là tiêu mất lượt), đồng hồ 15 s phòng quảng cáo không báo đóng, launch rào chạy 1 lần.
 */
RGL.openAdThen = function (launch) {
    var ads = (typeof MyGameAds !== "undefined") ? MyGameAds.getInstance() : null;
    var ready = false;
    try { ready = !!(ads && ads.isGameAdsReady()); } catch (e) { ready = false; }
    if (!ready || !ads.canShowAdOnGameOpen()) { launch(); return; }
    var done = false, tid = null;
    var fire = function () {
        if (done) return;
        done = true;
        if (tid) clearTimeout(tid);
        launch();
    };
    tid = setTimeout(function () { RGL.log("openAdThen: qua 15 s chua dong quang cao -> mo game"); fire(); }, 15000);
    if (typeof Analytics !== "undefined" && Analytics.logEvent) Analytics.logEvent("show_ads_by_open_game", "count");
    ads.showGameAds(fire);
};

RGL.load = function (key, def) {
    try {
        if (typeof CacheUtils !== "undefined") return CacheUtils.getStringFromKey(key, def);
        var v = cc.sys.localStorage.getItem(key);
        return (v === null || v === undefined || v === "") ? def : v;
    } catch (e) { return def; }
};
RGL.save = function (key, v) {
    try {
        if (typeof CacheUtils !== "undefined") CacheUtils.setStringFromKey(key, String(v));
        else cc.sys.localStorage.setItem(key, String(v));
    } catch (e) { /* bỏ */ }
};

/* == Khung đo: px khuôn -> đơn vị màn ===================================================================================== */

/** Vùng an toàn {top, bottom} theo đơn vị màn. */
RGL.insets = function () {
    if (RGL.webMock() && window.RG_WEB_SAFE) return { top: window.RG_WEB_SAFE.top, bottom: window.RG_WEB_SAFE.bottom };
    var H = cc.winSize.height, top = 0, bottom = 0, r = cc.view.getSafeAreaRect ? cc.view.getSafeAreaRect() : null;
    if (r && r.height > 0) {
        top = Math.max(0, H - (r.y + r.height));
        bottom = Math.max(0, r.y);
    }
    return { top: top, bottom: bottom };
};

/** spec = RGL.FR.*: x(px) / s(px) / t(py) neo đỉnh (theo vùng an toàn) / b(py) neo đáy / c(py) neo tâm màn. */
RGL.frame = function (spec) {
    var W = cc.winSize.width, H = cc.winSize.height, k = W / spec.w, ins = RGL.insets();
    var topShift = ins.top - RGL.SAFE_TOP_REF, botShift = ins.bottom - RGL.SAFE_BOT_REF;
    return {
        k: k, W: W, H: H, ins: ins,
        x: function (px) { return (px - spec.left) * k; },
        s: function (px) { return px * k; },
        t: function (py) { return H - topShift - (py - spec.top) * k; },
        b: function (py) { return botShift + (spec.bottom - py) * k; },
        c: function (py) { return H / 2 + ((spec.top + spec.bottom) / 2 - py) * k; }
    };
};

/* == Ảnh ================================================================================================================= */

RGL.path = function (name) { return RGL.DIR + name + (name === "bg_grid" ? ".jpg" : ".webp"); };
RGL.sprite = function (name) { return new cc.Sprite(RGL.path(name)); };

/** Ảnh `name` co ĐỀU để bề ngang = w (hoặc cao = h khi w null). */
RGL.fit = function (name, w, h) {
    var sp = RGL.sprite(name), sz = sp.getContentSize();
    sp.setScale(w ? w / sz.width : h / sz.height);
    return sp;
};

RGL._S9 = function () {
    return (typeof ccui !== "undefined" && ccui.Scale9Sprite) ? ccui.Scale9Sprite : cc.Scale9Sprite;
};

/**
 * 9-slice ảnh kit cỡ w x h. k (tuỳ chọn) = hệ số viền: dựng ở (w / k, h / k) rồi setScale(k) — viền / góc co theo k
 * (k = h / cao ảnh: giữ đúng tỉ lệ viền khi ảnh to / nhỏ hơn khuôn). Tự thu khi khối nhỏ hơn tổng nắp (tránh loang GPU).
 */
RGL.s9 = function (name, w, h, k, caps) {
    var sz = RGL.SZ[name], c = caps || RGL.NINE[name], S9 = RGL._S9();
    k = k || 1;
    var bw = w / k, bh = h / k, f = Math.max(1, (c[0] + c[2] + 2) / bw, (c[1] + c[3] + 2) / bh);
    var sp = new S9(RGL.path(name));
    sp.setCapInsets(cc.rect(c[0], c[1], sz[0] - c[0] - c[2], sz[1] - c[1] - c[3]));
    sp.setContentSize(cc.size(bw * f, bh * f));
    sp.setScale(k / f);
    return sp;
};

/** Ảnh tuỳ đường dẫn (bìa): có thì sprite, không có / hỏng thì null. */
RGL.image = function (path) {
    if (!path) return null;
    try {
        if (cc.sys.isNative && jsb.fileUtils && !jsb.fileUtils.isFileExist(path)) return null;
        var sp = new cc.Sprite(path), sz = sp.getContentSize();
        if (!(sz.width > 1 && sz.height > 1)) return null;
        return sp;
    } catch (e) { return null; }
};

/** Bìa mặc định theo hệ (gg dùng sms). */
RGL.defaultCover = function (sys) {
    var s = sys === "gg" ? "sms" : (RGL.SYS_LABEL[sys] ? sys : "nes");
    return RGL.DIR + "covers/cover_" + s + ".jpg";
};

/** Ảnh kit có trong máy (bản cài cũ nhận JS mới qua CDN mà chưa có ảnh mới thì dùng đường cũ). */
RGL.hasKit = function (name) {
    RGL._kitOk = RGL._kitOk || {};
    if (RGL._kitOk[name] === undefined) {
        try { RGL._kitOk[name] = !cc.sys.isNative || !!jsb.fileUtils.isFileExist(RGL.path(name)); }
        catch (e) { RGL._kitOk[name] = false; }
    }
    return RGL._kitOk[name];
};

/**
 * Khối bìa w x h (neo giữa): ảnh phủ kín (cover-fit) cắt theo khuôn bo góc (ClippingNode, khuôn = chip_normal 9-slice
 * đặc, alphaThreshold). path rỗng / hỏng -> bìa mặc định của hệ.
 * fit (tuỳ chọn, anh 14/12 "bìa cắt không khớp đẹp với border"): cắt theo MẶT NẠ của chính khung đè lên bìa - fit.mask =
 * ảnh hình bao ngoài khung (lòng lấp kín), dựng 9-slice cùng cỡ / k / nắp với khung (mw, mh, k, caps), tâm lệch (dx, dy) so
 * với tâm bìa; ảnh phủ kín iw x ih (lòng khung + viền) nên mép trong của viền luôn đè lên ảnh, không hở góc.
 */
RGL.cover = function (path, sys, w, h, fit) {
    var img = RGL.image(path) || RGL.image(RGL.defaultCover(sys));
    var node = new cc.Node();
    node.setCascadeOpacityEnabled(true);
    if (!img) return node;
    var sz = img.getContentSize(), stencil;
    if (fit && RGL.hasKit(fit.mask)) {
        img.setScale(Math.max(fit.iw / sz.width, fit.ih / sz.height));
        stencil = RGL.s9(fit.mask, fit.mw, fit.mh, fit.k, fit.caps);
        stencil.setPosition(fit.dx || 0, fit.dy || 0);
    } else {
        img.setScale(Math.max(w / sz.width, h / sz.height));
        stencil = RGL.s9("chip_normal", w, h, Math.min(1, h / 190));
    }
    var clip = new cc.ClippingNode(stencil);
    clip.setAlphaThreshold(0.5);
    clip.addChild(img);
    node.addChild(clip);
    return node;
};

/* == Chữ ================================================================================================================= */

RGL.Q = function () {
    var q = cc.view && cc.view.getScaleY ? cc.view.getScaleY() : 1;
    return Math.max(1, Math.min(3, q || 1));
};
RGL.fontName = function (f) { return cc.sys.isNative ? f : (RGL.WEB_FONT[f] || "Arial"); };
/** Font thật cho chuỗi: chữ thân (F.BODY) có ký tự font_menu.ttf không có -> BODY_FALLBACK (chỉ JSB; web trình duyệt tự thay). */
RGL.bodyFont = function (str, font) {
    if (font !== RGL.F.BODY || !cc.sys.isNative) return font;
    str = String(str);
    for (var i = 0; i < str.length; i++) {
        var c = str.charCodeAt(i);
        if ((c < 0x20 || c > 0x7e) && c !== 10 && RGL.BODY_EXTRA.indexOf(str.charAt(i)) < 0) return RGL.BODY_FALLBACK;
    }
    return font;
};
RGL.capOff = function (f) {
    if (!cc.sys.isNative && RGL.WEB_CAPOFF[f] !== undefined) return RGL.WEB_CAPOFF[f];
    return RGL.CAPOFF[f] || 0;
};

/**
 * Nhãn chữ: trả node bọc có GỐC = tâm dọc chữ hoa, ngang theo ax (0 trái / 0.5 giữa / 1 phải). Vẽ cỡ x Q rồi thu 1/Q.
 * o: {ax, maxW (thu cho vừa), shadow (bóng tối dịu sau chữ), outline (màu viền)}. node._w = bề ngang, node._cap = cao
 * chữ hoa (đơn vị màn), node._lbl = nhãn thật.
 */
RGL.text = function (str, font, size, color, o) {
    o = o || {};
    font = RGL.bodyFont(str, font);
    var q = RGL.Q(), ax = o.ax === undefined ? 0.5 : o.ax;
    var t = new ccui.Text(String(str), RGL.fontName(font), Math.round(size * q));
    t.setTextColor(color || RGL.C.WHITE);
    if (o.shadow) t.enableShadow(o.shadowColor || RGL.C.SHADOW, cc.size(0, -Math.round((o.shadowDy || 3) * q)), 0);
    if (o.outline) t.enableOutline(o.outline, Math.max(1, Math.round((o.outlineW || 3) * q)));
    var w = t.getContentSize().width / q, s = 1 / q;
    if (o.maxW && w > o.maxW) {
        s *= o.maxW / w;
        w = o.maxW;
    }
    t.setScale(s);
    t.setAnchorPoint(ax, 0.5);
    var eff = s * q;                                        // cỡ thật / cỡ xin
    t.setPosition(0, -RGL.capOff(font) * size * eff);
    var n = new cc.Node();
    n.setCascadeOpacityEnabled(true);
    n.addChild(t);
    n._w = w;
    n._cap = (RGL.CAP[font] || 0.7) * size * eff;
    n._lbl = t;
    return n;
};

/**
 * Một dòng gọn trong maxW: thu cỡ dần xuống minSize (vẫn đọc rõ), còn dài thì cắt đuôi "…" (đo bằng chính font).
 * Trả như RGL.text (thêm _cut = true khi đã cắt).
 */
RGL.line = function (str, font, size, minSize, color, maxW, o) {
    o = o || {};
    str = String(str);
    var pre = o.prefix || "", suf = o.suffix || "";         // phần giữ nguyên hai đầu (vd "Delete " + tên + "?")
    var full = pre + str + suf, w = RGL.measure(full, font, size);
    if (w <= maxW) return RGL.text(full, font, size, color, o);
    var s2 = size * maxW / w;
    if (s2 >= minSize) return RGL.text(full, font, s2, color, o);
    var lo = 1, hi = str.length - 1, best = pre + str.charAt(0) + "…" + suf;
    while (lo <= hi) {                                    // tìm bằng chia đôi: dài nhất mà còn vừa
        var mid = (lo + hi) >> 1, cand = pre + str.substring(0, mid).replace(/[\s.,:;\-]+$/, "") + "…" + suf;
        if (RGL.measure(cand, font, minSize) <= maxW) { best = cand; lo = mid + 1; } else hi = mid - 1;
    }
    var n = RGL.text(best, font, minSize, color, o);
    n._cut = true;
    return n;
};

/** Bề ngang chữ (đơn vị màn) — nhãn tạm, không gắn (dùng ngay trong cùng khung). */
RGL.measure = function (str, font, size) {
    font = RGL.bodyFont(str, font);
    var q = RGL.Q(), t = new ccui.Text(String(str), RGL.fontName(font), Math.round(size * q));
    return t.getContentSize().width / q;
};

/** Ngắt dòng theo từ cho bề ngang maxW (đo bằng chính font). */
RGL.wrap = function (str, font, size, maxW) {
    font = RGL.bodyFont(str, font);                          // cả đoạn một font (đo cùng font sẽ vẽ)
    var paras = String(str).split("\n"), out = [];
    for (var p = 0; p < paras.length; p++) {
        var words = paras[p].split(" "), line = "";
        for (var i = 0; i < words.length; i++) {
            var cand = line ? line + " " + words[i] : words[i];
            if (line && RGL.measure(cand, font, size) > maxW) {
                out.push(line);
                line = words[i];
            } else {
                line = cand;
            }
        }
        out.push(line);
    }
    return out;
};

/**
 * Khối nhiều dòng, dòng đầu có tâm chữ hoa ở y0, mỗi dòng cách pitch. parent nhận các nhãn. Trả số dòng.
 * o: như RGL.text + lines (mảng dòng sẵn) / maxLines.
 */
RGL.lines = function (parent, str, font, size, color, x, y0, pitch, maxW, o) {
    o = o || {};
    font = RGL.bodyFont(o.lines ? o.lines.join(" ") : str, font);   // cả đoạn một font
    var ls = o.lines || RGL.wrap(str, font, size, maxW);
    if (o.maxLines && ls.length > o.maxLines) {
        ls = ls.slice(0, o.maxLines);
        ls[ls.length - 1] = ls[ls.length - 1].replace(/\s*\S*$/, "") + "…";
    }
    for (var i = 0; i < ls.length; i++) {
        var t = RGL.text(ls[i], font, size, color, { ax: o.ax, maxW: maxW, shadow: o.shadow });
        t.setPosition(x, y0 - i * pitch);
        parent.addChild(t, o.z || 2);
    }
    return ls.length;
};

/* == Chạm ================================================================================================================ */

/** Node và mọi tổ tiên đều hiện + đang chạy. */
RGL.shown = function (node) {
    if (!node || !node.isRunning || !node.isRunning()) return false;
    for (var n = node; n; n = n.getParent()) if (!n.isVisible()) return false;
    return true;
};

/**
 * Nút: hit (vùng chạm w x h, neo giữa) chứa face (hình, tâm hit). Ấn: face thu 0,94; nhả trong vùng: onTap.
 * Trả hit; hit._face để thêm hình.
 */
RGL.button = function (parent, w, h, onTap, slop) {
    var s = slop === undefined ? 12 : slop;
    var hit = new cc.Node();
    hit.setContentSize(w, h);
    hit.setAnchorPoint(0.5, 0.5);
    hit.setCascadeOpacityEnabled(true);
    var face = new cc.Node();
    face.setPosition(w / 2, h / 2);
    face.setCascadeOpacityEnabled(true);
    hit.addChild(face);
    hit._face = face;
    hit._enabled = true;
    if (parent) parent.addChild(hit, 5);
    var st = { down: false, base: 1 };
    var inside = function (touch) {
        var p = hit.convertToNodeSpace(touch.getLocation());
        return p.x >= -s && p.y >= -s && p.x <= w + s && p.y <= h + s;
    };
    cc.eventManager.addListener(cc.EventListener.create({
        event: cc.EventListener.TOUCH_ONE_BY_ONE,
        swallowTouches: true,
        onTouchBegan: function (touch) {
            if (!hit._enabled || !RGL.shown(hit) || !inside(touch)) return false;
            st.down = true;
            st.drag = RGL._sheetDragSeq;                // tấm bị kéo xuống giữa chừng (RGLOverlay._dragTouch) thì không bấm
            st.base = face.getScale();
            face.setScale(st.base * 0.94);
            return true;
        },
        onTouchEnded: function (touch) {
            if (!st.down) return;
            st.down = false;
            face.setScale(st.base);
            if (inside(touch) && onTap && st.drag === RGL._sheetDragSeq) onTap();
        },
        onTouchCancelled: function () {
            st.down = false;
            face.setScale(st.base);
        }
    }), hit);
    return hit;
};

/** Nút ảnh kit co ĐỀU theo bề ngang w (hoặc cao h). Trả hit. */
RGL.imageButton = function (parent, name, w, h, onTap) {
    var sp = RGL.fit(name, w, h), sz = sp.getContentSize(), k = sp.getScale();
    var hit = RGL.button(parent, sz.width * k, sz.height * k, onTap);
    hit._face.addChild(sp);
    hit._img = sp;
    return hit;
};

/* == Hoạt cảnh ============================================================================================================ */

/** Ẩn hẳn tới lượt rồi bung (luật: món chờ lượt KHÔNG đứng nhỏ sẵn). scaleTo tuyệt đối theo cỡ đặt. */
RGL.reveal = function (node, delay, from) {
    var base = node.getScale();
    node.setVisible(false);
    node.runAction(cc.sequence(cc.delayTime(Math.max(0.01, delay)),
        cc.callFunc(function () { node.setScale(base * (from || 0.6)); node.setVisible(true); }),
        cc.scaleTo(0.28, base).easing(cc.easeBackOut())));
};

/**
 * Vào từ chỗ lệch (dx, dy đv màn) về chỗ đặt, nảy nhẹ; ẨN HẲN tới lượt. from = cỡ lúc bắt đầu (1 = giữ cỡ). Vị trí / cỡ
 * tuyệt đối (moveTo / scaleTo) nên gọi lại không trôi.
 */
RGL.enter = function (node, delay, dx, dy, dur, from) {
    if (!node) return;
    var p = node.getPosition(), base = node.getScale();
    node.setVisible(false);
    node.runAction(cc.sequence(cc.delayTime(Math.max(0.01, delay)), cc.callFunc(function () {
        node.setPosition(p.x + dx, p.y + dy);
        node.setScale(base * (from || 1));
        node.setVisible(true);
    }), cc.spawn(cc.moveTo(dur || 0.4, p.x, p.y).easing(cc.easeBackOut()),
        cc.scaleTo(dur || 0.4, base).easing(cc.easeBackOut()))));
};

/** Mở ngang (thanh tìm): scaleX 0,15 -> 1. */
RGL.unfold = function (node, delay, dur) {
    if (!node) return;
    var sx = node.getScaleX();
    node.setVisible(false);
    node.runAction(cc.sequence(cc.delayTime(Math.max(0.01, delay)), cc.callFunc(function () {
        node.setScaleX(sx * 0.15);
        node.setVisible(true);
    }), cc.scaleTo(dur || 0.32, sx, node.getScaleY()).easing(cc.easeBackOut())));
};

/**
 * Lấp lánh: sao 4 cánh (rp_spark, cộng sáng) loé -> xoay -> tắt, lặp mãi (repeatForever NGOÀI CÙNG, mỗi vòng nghỉ rest giây).
 * Không dùng DrawNode.
 */
RGL.SPARK = "res/portrait/rp_spark.webp";
RGL.twinkle = function (parent, x, y, size, delay, rest, z) {
    var sp = new cc.Sprite(RGL.SPARK), k = size / Math.max(1, sp.getContentSize().width);
    sp.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
    sp.setPosition(x, y);
    sp.setScale(0);
    parent.addChild(sp, z === undefined ? 20 : z);
    // Action dựng NGAY trong callFunc: action tạo sẵn rồi để dành, tới lúc chạy native đã nhả (JSB "Invalid Native Object").
    sp.runAction(cc.sequence(cc.delayTime(Math.max(0.01, delay)), cc.callFunc(function () {
        sp.runAction(cc.repeatForever(cc.sequence(cc.spawn(cc.scaleTo(0.22, k).easing(cc.easeSineOut()), cc.rotateBy(0.5, 90)),
            cc.scaleTo(0.28, 0).easing(cc.easeSineIn()), cc.delayTime(rest || 1.6))));
    })));
    return sp;
};

/** Nổ hạt (tim yêu thích): n ảnh `file` bay toả ra, mờ dần, tự gỡ. */
RGL.burst = function (parent, x, y, file, n, dist, size, z) {
    for (var i = 0; i < n; i++) {
        var a = (i / n) * Math.PI * 2 + Math.random() * 0.4, d = dist * (0.7 + Math.random() * 0.5);
        var sp = file === RGL.SPARK ? new cc.Sprite(RGL.SPARK) : RGL.sprite(file), k = size / Math.max(1, sp.getContentSize().width);
        if (file === RGL.SPARK) sp.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        sp.setPosition(x, y);
        sp.setScale(k * 0.4);
        parent.addChild(sp, z === undefined ? 30 : z);
        sp.runAction(cc.sequence(cc.spawn(cc.moveBy(0.45, Math.cos(a) * d, Math.sin(a) * d).easing(cc.easeSineOut()),
            cc.scaleTo(0.45, k).easing(cc.easeSineOut()), cc.sequence(cc.delayTime(0.2), cc.fadeOut(0.25))), cc.removeSelf()));
    }
};

/**
 * Vệt sáng chạy chéo qua ảnh nút, CHỈ trong hình nút (ClippingNode, khuôn = bản sao ảnh, alphaThreshold): không loé ra ngoài.
 * img: sprite nút đã gắn vào parent (neo giữa). Lặp mỗi `every` giây (repeatForever ngoài cùng).
 */
RGL.SHINE = "res/portrait/rp_shine.webp";
RGL.shine = function (parent, img, every, delay, z) {
    if (!cc.ClippingNode || !img) return null;
    var st = new cc.Sprite(img.getTexture());
    st.setScale(img.getScaleX(), img.getScaleY());
    st.setPosition(img.getPosition());
    var clip = new cc.ClippingNode(st);
    clip.setAlphaThreshold(0.5);
    parent.addChild(clip, z === undefined ? 3 : z);
    var sz = img.getContentSize(), w = sz.width * img.getScaleX(), h = sz.height * img.getScaleY();
    var band = new cc.Sprite(RGL.SHINE), bs = band.getContentSize(), bw = Math.max(40, h * 0.9);
    band.setScale(bw / bs.width, (h * 1.6) / bs.height);
    band.setRotation(20);
    band.setBlendFunc(cc.ONE, cc.ONE_MINUS_SRC_COLOR);
    band.setOpacity(210);
    var x0 = img.getPositionX() - w / 2 - bw, x1 = img.getPositionX() + w / 2 + bw, y = img.getPositionY();
    band.setPosition(x0, y);
    clip.addChild(band);
    band.runAction(cc.repeatForever(cc.sequence(cc.delayTime(delay || 0.8), cc.moveTo(0.75, x1, y).easing(cc.easeSineInOut()),
        cc.callFunc(function () { band.setPosition(x0, y); }), cc.delayTime(Math.max(0.5, (every || 3.5) - 0.75 - (delay || 0.8))))));
    return clip;
};

/** Thở: repeatForever NGOÀI CÙNG, scaleTo tuyệt đối (cỡ hiện tại = gốc). */
RGL.breathe = function (node, amp, period, delay) {
    var base = node.getScale(), half = period / 2;
    function make() {   // dựng lúc chạy (xem RGL.twinkle): action để dành qua delay bị native nhả
        return cc.repeatForever(cc.sequence(cc.scaleTo(half, base * amp).easing(cc.easeSineInOut()),
            cc.scaleTo(half, base).easing(cc.easeSineInOut())));
    }
    if (delay > 0) {
        node.runAction(cc.sequence(cc.delayTime(delay), cc.callFunc(function () { node.runAction(make()); })));
        return null;
    }
    var loop = make();
    node.runAction(loop);
    return loop;
};

/** Trôi lên xuống quanh vị trí hiện tại (moveTo tuyệt đối). */
RGL.float = function (node, dy, period) {
    var p = node.getPosition(), half = period / 2;
    node.runAction(cc.repeatForever(cc.sequence(cc.moveTo(half, p.x, p.y + dy).easing(cc.easeSineInOut()),
        cc.moveTo(half, p.x, p.y).easing(cc.easeSineInOut()))));
};

/** Bật cascade độ mờ cho cả cây con (Sprite / Node JSB mặc định không truyền). */
RGL.cascade = function (node) {
    node.setCascadeOpacityEnabled(true);
    var kids = node.getChildren();
    for (var i = 0; i < kids.length; i++) RGL.cascade(kids[i]);
};

/** "Played 2h ago" / "Never played". */
RGL.ago = function (ms) {
    if (!(ms > 0)) return "Never played";
    var d = Math.max(0, Date.now() - ms), m = Math.floor(d / 60000);
    if (m < 1) return "Played just now";
    if (m < 60) return "Played " + m + "m ago";
    var h = Math.floor(m / 60);
    if (h < 24) return "Played " + h + "h ago";
    var days = Math.floor(h / 24);
    if (days < 30) return "Played " + days + "d ago";
    return "Played " + Math.floor(days / 30) + "mo ago";
};

/* == Cầu native =========================================================================================================== */

var IOSLibrary = {
    CLASS: "NativeUtilsIOS",
    _listeners: [],

    active: function () { return RGL.on(); },

    /** Gọi NativeUtilsIOS.<sel>; lỗi / nil -> fb. Web: bộ giả lập của trang thử. */
    _call: function (fb, sel, a, b) {
        if (RGL.webMock()) return window.RG_IOS_WEB_MOCK.call(sel, a, b, fb);
        if (!RGL.ios()) return fb;
        var r;
        try {
            if (b !== undefined) r = jsb.reflection.callStaticMethod(this.CLASS, sel, a, b);
            else if (a !== undefined) r = jsb.reflection.callStaticMethod(this.CLASS, sel, a);
            else r = jsb.reflection.callStaticMethod(this.CLASS, sel);
        } catch (e) {
            RGL.log(sel + " loi: " + e);
            return fb;
        }
        return (r === undefined || r === null) ? fb : r;
    },

    _json: function (sel, a, def) {
        var s = this._call("", sel, a);
        if (!s) return def;
        try { return JSON.parse(s); } catch (e) { RGL.log(sel + ": JSON hong"); return def; }
    },

    /** {games:[{id, system, name, file, path, sizeBytes, addedMs, playedMs, favorite, cover, free, freeId}], systems} */
    games: function () {
        var r = this._json("libGetGames", undefined, null) || {};
        if (!(r.games instanceof Array)) r.games = [];
        if (!r.systems || typeof r.systems !== "object") r.systems = {};
        return r;
    },
    play: function (id) { return this._call(false, "libPlay:", "" + id) === true; },
    setFavorite: function (id, on) { this._call(null, "libSetFavorite:on:", "" + id, !!on); },
    rename: function (id, name) { this._call(null, "libRename:name:", "" + id, "" + name); },
    remove: function (id) { return this._call(false, "libDelete:", "" + id) === true; },
    pickCover: function (id) { this._call(null, "libPickCover:", "" + id); },
    resetCover: function (id) { this._call(null, "libResetCover:", "" + id); },
    /** {slots:[{slot:0, auto:true, timeMs, thumb}], supported, autoOnly} */
    saveSlots: function (id) { return this._json("libSaveSlots:", "" + id, { slots: [], supported: false }); },
    playSlot: function (id, slot) { return this._call(false, "libPlaySlot:slot:", "" + id, slot | 0) === true; },
    importFiles: function () { this._call(null, "libImportFromFiles"); },
    importClipboard: function () { this._call(null, "libImportFromClipboard"); },
    wifiStart: function () { this._call(null, "libWifiStart"); },
    wifiStop: function () { this._call(null, "libWifiStop"); },
    /** {on, url, error} */
    wifiState: function () { return this._json("libWifiState", undefined, { on: false, url: "", error: "" }); },
    /** {games:[{id, name, system, cover, author, license, sourceUrl, licenseText, coverCredit, desc, year, installed, gameId}]} */
    freeGames: function () {
        var r = this._json("libFreeGames", undefined, null) || {};
        return r.games instanceof Array ? r.games : [];
    },
    playFree: function (freeId) { return this._call(false, "libPlayFree:", "" + freeId) === true; },

    addListener: function (fn) { if (fn && this._listeners.indexOf(fn) < 0) this._listeners.push(fn); },
    removeListener: function (fn) {
        var i = this._listeners.indexOf(fn);
        if (i >= 0) this._listeners.splice(i, 1);
    },

    /** Native gọi (RGLibrary emit, luồng cocos): "import" | "changed" | "cover" | "wifi". */
    _onNative: function (event, data) {
        if (!this.active()) return;
        data = data || {};
        RGL.log("_onNative(" + event + "): " + JSON.stringify(data).substring(0, 300));
        var ls = this._listeners.slice();
        for (var i = 0; i < ls.length; i++) {
            try { ls[i](event, data); } catch (e) { RGL.log("listener loi: " + e); }
        }
    }
};

/* == Cuộn tự viết ==========================================================================================================
 * Khung w x h (ccui.Layout cắt scissor, khung đứng yên) + nội dung kéo dọc. Một listener trên CHÍNH khung: kéo > 14 đv
 * = cuộn (đà + bật mép), chạm nhả không kéo = tap món, giữ 0,45 s không kéo = giữ lâu. Món: addItem(node, rect trong toạ
 * độ nội dung (y âm xuống dưới), {tap(p), long(p)}). Không dùng cc.ScrollView (listener gốc nuốt chạm).
 * ======================================================================================================================= */
var RGLScroller = cc.Node.extend({
    ctor: function (w, h) {
        this._super();
        this.setContentSize(w, h);
        this._vw = w;
        this._vh = h;
        var lay = new ccui.Layout();
        lay.setContentSize(cc.size(w, h));
        lay.setClippingEnabled(true);
        if (ccui.Layout.CLIPPING_SCISSOR !== undefined) lay.setClippingType(ccui.Layout.CLIPPING_SCISSOR);
        this.addChild(lay);
        var content = new cc.Node();
        content.setPosition(0, h);
        lay.addChild(content);
        this._content = content;
        this._items = [];
        this._contentH = 0;
        this._off = 0;
        this._vel = 0;
        this._touching = false;
        this._enabledScroll = true;
        this._installTouch();
        this.scheduleUpdate();
    },

    content: function () { return this._content; },
    /** keep: giữ vị trí cuộn (dựng lại cùng danh sách); setContentHeight sau đó kẹp vào khoảng hợp lệ. */
    clear: function (keep) {
        this._content.removeAllChildren();
        this._items = [];
        this._contentH = 0;
        if (!keep) this._off = 0;
        this._vel = 0;
        this._apply();
    },
    setContentHeight: function (hh) {
        this._contentH = hh;
        this._off = Math.max(0, Math.min(this._off, this._maxOff()));
        this._apply();
    },
    _maxOff: function () { return Math.max(0, this._contentH - this._vh); },
    _apply: function () { this._content.setPosition(0, this._vh + this._off); },
    scrollTo: function (off) {
        this._off = Math.max(0, Math.min(off, this._maxOff()));
        this._vel = 0;
        this._apply();
    },
    offset: function () { return this._off; },

    /** rect: cc.rect trong toạ độ nội dung (gốc = đỉnh trái, y âm). h: {tap(p, item), long(p, item), node}. */
    addItem: function (rect, h) {
        var it = { rect: rect, tap: h.tap, long: h.long, node: h.node || null };
        this._items.push(it);
        return it;
    },

    _itemAt: function (p) {
        for (var i = this._items.length - 1; i >= 0; i--) {
            if (cc.rectContainsPoint(this._items[i].rect, p)) return this._items[i];
        }
        return null;
    },

    _installTouch: function () {
        var self = this, st = { it: null, start: null, last: null, lastT: 0, drag: false, longDone: false };
        var press = function (it, on) {
            if (it && it.node && it.node._pressBase !== undefined) it.node.setScale(it.node._pressBase * (on ? 0.97 : 1));
        };
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                if (!RGL.shown(self)) return false;
                var p = self.convertToNodeSpace(touch.getLocation());
                if (p.x < 0 || p.y < 0 || p.x > self._vw || p.y > self._vh) return false;
                self._touching = true;
                self._vel = 0;
                st.start = touch.getLocation();
                st.last = st.start;
                st.lastT = Date.now();
                st.drag = false;
                st.longDone = false;
                var cp = self._content.convertToNodeSpace(touch.getLocation());
                st.it = self._itemAt(cp);
                press(st.it, true);
                self.stopActionByTag(77);
                if (st.it && st.it.long) {
                    var a = cc.sequence(cc.delayTime(0.45), cc.callFunc(function () {
                        if (st.drag || !st.it) return;
                        st.longDone = true;
                        press(st.it, false);
                        st.it.long(self._content.convertToNodeSpace(st.start), st.it);
                    }));
                    a.setTag(77);
                    self.runAction(a);
                }
                return true;
            },
            onTouchMoved: function (touch) {
                var loc = touch.getLocation(), now = Date.now();
                if (!st.drag && Math.abs(loc.y - st.start.y) + Math.abs(loc.x - st.start.x) > 14) {
                    st.drag = true;
                    press(st.it, false);
                    self.stopActionByTag(77);
                }
                if (st.drag && self._enabledScroll) {
                    var dy = loc.y - st.last.y, mx = self._maxOff();
                    var over = (self._off < 0 || self._off > mx) ? 0.45 : 1;
                    self._off += dy * over;
                    var dt = Math.max(1, now - st.lastT) / 1000;
                    self._vel = 0.7 * (dy / dt) + 0.3 * self._vel;
                    self._apply();
                }
                st.last = loc;
                st.lastT = now;
            },
            onTouchEnded: function (touch) {
                self._touching = false;
                self.stopActionByTag(77);
                press(st.it, false);
                if (Date.now() - st.lastT > 80) self._vel = 0;
                if (!st.drag && !st.longDone && st.it && st.it.tap) {
                    st.it.tap(self._content.convertToNodeSpace(touch.getLocation()), st.it);
                }
                st.it = null;
            },
            onTouchCancelled: function () {
                self._touching = false;
                self.stopActionByTag(77);
                press(st.it, false);
                st.it = null;
            }
        }), this);
    },

    update: function (dt) {
        if (this._touching) return;
        var mx = this._maxOff(), moved = false;
        if (Math.abs(this._vel) > 5) {
            this._off += this._vel * dt;
            this._vel *= Math.pow(0.05, dt);
            moved = true;
        } else {
            this._vel = 0;
        }
        if (this._off < 0) {
            this._off += (0 - this._off) * Math.min(1, dt * 12);
            if (this._off > -0.5) this._off = 0;
            this._vel *= 0.5;
            moved = true;
        } else if (this._off > mx) {
            this._off += (mx - this._off) * Math.min(1, dt * 12);
            if (this._off - mx < 0.5) this._off = mx;
            this._vel *= 0.5;
            moved = true;
        }
        if (moved) this._apply();
    }
});

/* == Lớp phủ (bảng trượt từ dưới / màn đầy) ===============================================================================
 * Chặn chạm xuống dưới. mode "sheet": tấm sheet_panel trượt lên, chạm ngoài tấm = đóng (o.tapOut). mode "screen": màn
 * đầy (nền bg_grid) trượt từ phải. body() = node nội dung (toạ độ màn). close(cb).
 * ======================================================================================================================= */
var RGLOverlay = cc.Layer.extend({
    ctor: function (host, mode, o) {
        this._super();
        o = o || {};
        this._host = host;
        this._mode = mode;
        this._o = o;
        this._closing = false;
        var W = cc.winSize.width, H = cc.winSize.height, self = this;
        this.setCascadeOpacityEnabled(true);
        var veil = new cc.LayerColor(RGL.C.VEIL, W, H);
        veil.setOpacity(0);
        this.addChild(veil, 0);
        this._veil = veil;
        var root = new cc.Node();
        this.addChild(root, 1);
        this._root = root;
        if (mode === "screen") {
            RGL.background(root);
            veil.setOpacity(0);
        }
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () { return RGL.shown(self); },
            onTouchEnded: function (touch) {
                if (self._mode !== "sheet" || !self._o.tapOut || !self._panelTop) return;
                if (self.typing()) return;                  // chạm này chỉ để đóng bàn phím, không tắt tấm
                var p = self._root.convertToNodeSpace(touch.getLocation());
                if (p.y > self._panelTop) self.close();
            }
        }), this);
        if (mode === "sheet") this._dragTouch();
    },

    /**
     * Đang gõ ô nhập của tấm (hoặc phím vừa đóng < 0,4 s: iOS đóng phím TRƯỚC khi chuyển cú chạm cho cocos). Cú chạm lúc
     * đó chỉ để đóng phím (anh 13/12 ở MY GAMES: "đang gõ mà chạm ngoài là tắt bảng / bấm nhầm"), không tắt / kéo / bấm.
     */
    typing: function () { return !!this._editing || Date.now() - (this._editEndAt || 0) < 400; },

    /**
     * Kéo tấm xuống để tắt (anh 14/12: "các popup có thanh ngang có thể kéo xuống để tắt"), cùng cảm giác MY GAMES bản dọc:
     * chạm trong tấm rồi kéo xuống quá 16 đv là bắt đầu kéo - tấm (kèm sao) theo tay, màn tối nhạt dần; nhấc tay khi đã kéo
     * quá 25% cao tấm hoặc vuốt nhanh thì tắt, chưa đủ thì bật về. Lớp nghe nằm TRÊN nội dung và KHÔNG nuốt chạm nên nút
     * vẫn nhận chạm như cũ; đã kéo thì nút nhả không bấm (RGL._sheetDragSeq). Lớp phủ bên dưới không nhận vì lớp phủ trên
     * cùng nuốt chạm (listener ở ctor / nút).
     */
    _dragTouch: function () {
        var self = this, st = null, gate = new cc.Node();
        var veilA = function () { return self._o.veil === undefined ? 170 : self._o.veil; };
        var settle = function () {
            self._root.runAction(cc.moveTo(0.3, 0, 0).easing(cc.easeBackOut()));
            self._veil.runAction(cc.fadeTo(0.2, veilA()));
        };
        this.addChild(gate, 99);
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: false,
            onTouchBegan: function (touch) {
                if (st || self._closing || !self._panelTop || !RGL.shown(self) || self.typing()) return false;
                var p = self._root.convertToNodeSpace(touch.getLocation());
                if (p.y > self._panelTop) return false;                 // ngoài tấm: tapOut ở ctor lo
                st = { y0: touch.getLocation().y, ry: 0, t: 0, drag: false };
                return true;
            },
            onTouchMoved: function (touch) {
                if (!st || self._closing) return;
                var dy = touch.getLocation().y - st.y0;
                if (!st.drag) {
                    if (dy > -16) return;
                    st.drag = true;
                    RGL._sheetDragSeq = (RGL._sheetDragSeq || 0) + 1;
                    self._root.stopAllActions();                        // đang bung lên thì dừng, kéo từ chỗ đang đứng
                    self._veil.stopAllActions();
                    st.ry = self._root.getPositionY();
                    st.y0 = touch.getLocation().y;
                    st.t = Date.now();
                    dy = 0;
                }
                var y = Math.min(0, st.ry + Math.min(0, dy));
                self._root.setPositionY(y);
                self._veil.setOpacity(veilA() * Math.max(0, 1 + y / self._panelTop));
            },
            onTouchEnded: function (touch) {
                var c = st;
                st = null;
                if (!c || !c.drag || self._closing) return;
                var dy = touch.getLocation().y - c.y0, v = dy / Math.max(1, Date.now() - c.t);
                if (dy < -self._panelTop * 0.25 || v < -1.2) self.close();
                else settle();
            },
            onTouchCancelled: function () {
                var c = st;
                st = null;
                if (c && c.drag && !self._closing) settle();
            }
        }), gate);
    },

    body: function () { return this._root; },

    /**
     * Tấm sheet cao hPanel (đỉnh ẢNH tấm = hPanel tính từ đáy màn), kéo quá đáy màn để giấu góc dưới. k = tỉ lệ nắp: tay nắm
     * rộng 118 k, tâm cách đỉnh ảnh 40 k, viền trên cách đỉnh ảnh ~5 k (đv màn). Hai nửa ghép tại tâm tay nắm (giữa màn).
     */
    panel: function (hPanel, k) {
        var W = cc.winSize.width, extra = 120, hw = W / 2 + 4, h = hPanel + extra;
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        var l = RGL.s9("sheet_panel_l", hw, h, k || 1), r = RGL.s9("sheet_panel_r", hw, h, k || 1);
        l.setPosition(W / 2 - hw / 2, h / 2 - extra);
        r.setPosition(W / 2 + hw / 2, h / 2 - extra);
        node.addChild(l);
        node.addChild(r);
        this._root.addChild(node, 0);
        this._panelTop = hPanel;
        return node;
    },

    onEnter: function () {
        this._super();
        var W = cc.winSize.width, H = cc.winSize.height;
        if (this._mode === "sheet") {
            this._veil.runAction(cc.fadeTo(0.2, this._o.veil === undefined ? 170 : this._o.veil));
            this._root.setPosition(0, -(this._panelTop || H));
            this._root.runAction(cc.moveTo(0.3, 0, 0).easing(cc.easeBackOut()));
            if (this._panelTop && !this._sparked) {        // bung xong: 2 sao lấp lánh ở hai góc trên tấm
                this._sparked = true;
                RGL.twinkle(this._root, W * 0.12, this._panelTop - W * 0.02, W * 0.05, 0.3, 2.6, 60);
                RGL.twinkle(this._root, W * 0.86, this._panelTop - W * 0.035, W * 0.038, 0.55, 3.2, 60);
            }
        } else {
            this._root.setPosition(W * 0.25, 0);
            RGL.cascade(this._root);
            this._root.setOpacity(0);
            this._root.runAction(cc.spawn(cc.moveTo(0.24, 0, 0).easing(cc.easeSineOut()), cc.fadeIn(0.18)));
        }
    },

    close: function (cb) {
        if (this._closing) return;
        this._closing = true;
        var self = this, H = cc.winSize.height, W = cc.winSize.width;
        if (this._o.onClose) {
            try { this._o.onClose(); } catch (e) { RGL.log("onClose loi: " + e); }
        }
        var done = cc.callFunc(function () {
            if (self._host) self._host._overlayClosed(self);
            self.removeFromParent();
            if (cb) cb();
        });
        if (this._mode === "sheet") {
            this._veil.runAction(cc.fadeTo(0.18, 0));
            this._root.runAction(cc.sequence(cc.moveTo(0.2, 0, -(this._panelTop || H)).easing(cc.easeSineIn()), done));
        } else {
            RGL.cascade(this._root);
            this._root.runAction(cc.sequence(cc.spawn(cc.moveTo(0.18, W * 0.25, 0).easing(cc.easeSineIn()),
                cc.fadeOut(0.18)), done));
        }
    }
});

/** Nền toàn màn: bg_grid phủ kín (cover). */
RGL.background = function (parent) {
    var W = cc.winSize.width, H = cc.winSize.height, bg = RGL.sprite("bg_grid"), sz = bg.getContentSize();
    bg.setScale(Math.max(W / sz.width, H / sz.height));
    bg.setPosition(W / 2, H / 2);
    parent.addChild(bg, -1);
    return bg;
};

/* == Thanh trên màn con (nút < + tiêu đề chữ điểm ảnh vàng) — khuôn sc2 / sc3 =========================================== */
/**
 * Gạch hồng dưới tiêu đề (title_underline 772 x 35, lõi sáng cao ~16 px): dài w, lõi dày thick (đv màn).
 * Khuôn: lib_B / sc2 / sc3 gạch tâm y 200,7 px, lõi ~4 px; pay1 hai gạch ngắn hai bên chữ phụ.
 */
RGL.underline = function (parent, cx, y, w, thick, z) {
    var n = new cc.Node(), sp = RGL.sprite("title_underline");   // bọc: node ngoài tỉ lệ đều (reveal / getScale)
    n.setCascadeOpacityEnabled(true);
    sp.setScaleX(w / 772);
    sp.setScaleY(thick / 16);
    n.addChild(sp);
    n.setPosition(cx, y);
    parent.addChild(n, z === undefined ? 2 : z);
    return n;
};

/** Thanh trên màn phụ: nút back + tiêu đề vàng. cap = chiều cao chữ hoa theo px khuôn (sc2 18, sc3 21). */
RGL.screenBar = function (ov, title, onBack, cap) {
    var F = RGL.frame(RGL.FR.SC), root = ov.body(), y = F.t(182);
    var back = RGL.imageButton(root, "btn_back", F.s(42), null, onBack || function () { ov.close(); });
    back.setPosition(F.x(49), y);
    var t = RGL.text(title, RGL.F.PIX, F.s(cap || 18) / RGL.CAP[RGL.F.PIX], RGL.C.YELLOW,
        { maxW: F.W - F.x(92) - 40, shadow: true, shadowDy: 4 });
    var tx = (F.x(92) + F.W - 30) / 2;
    t.setPosition(tx, y);
    root.addChild(t, 3);
    ov._barTitle = t;
    // gạch hồng: sc2 dài hơn chữ ~2 %, sc3 ~27 % -> chữ + 24 px khuôn, không quá mép phải
    var uw = Math.min(t._w + F.s(24), 2 * (F.W - 24 - tx));
    RGL.underline(root, tx, F.t(200.7), uw, F.s(4));
    return back;
};

/* ======================================================================================================================
 * MÀN THƯ VIỆN
 * ==================================================================================================================== */
var IOSLibraryGui = cc.Layer.extend({
    ctor: function () {
        this._super();
        this.id = GuiId.IOS_LIBRARY;
        this._alive = true;
        this._overlays = [];
        this._data = { games: [], systems: {} };
        this._chip = RGL.load(RGL.KEY_CHIP, "all");
        if (!this._chipIndex(this._chip) && this._chip !== "all") this._chip = "all";
        this._query = "";
        this._purge = {};          // đường dẫn bìa vừa đổi -> gỡ texture cũ trước khi nạp lại
        var self = this;
        this._onLib = function (ev, d) { self._onNative(ev, d); };
        this._build();
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (key) {
                if (key === cc.KEY.back || key === cc.KEY.escape) self._onBack();
            }
        }), this);
    },

    _chipIndex: function (id) {
        for (var i = 0; i < RGL.CHIPS.length; i++) if (RGL.CHIPS[i].id === id) return i + 1;
        return 0;
    },

    /* -- dựng -- */
    _build: function () {
        var W = cc.winSize.width, F = RGL.frame(RGL.FR.LIB), self = this;
        this._F = F;
        RGL.background(this);
        var ui = new cc.Node();
        this.addChild(ui, 1);
        this._ui = ui;
        this._L = this._layout(F);
        this._buildBar(ui, F);
        this._buildHero(ui, F);
        this._buildChips(ui, F);
        this._buildSearch(ui, F);
        // lưới: từ dưới ô tìm tới trên hàng nút
        var top = F.t(this._L.gridTop), bottom = 0;
        this._gridTop = top;
        var sc = new RGLScroller(W, top - bottom);
        sc.setPosition(0, bottom);
        ui.addChild(sc, 2);
        this._scroller = sc;
        // lưới chui dưới 2 nút đáy: chân lưới cần chừa tới trên đỉnh nút (đỉnh nút khuôn y 897,5) + khe
        this._gridFoot = F.b(919) + F.s(21.5) + F.s(10);
        var fadeH = this._gridFoot + F.s(26);
        var fade = new cc.LayerGradient(cc.color(RGL.C.VEIL.r, RGL.C.VEIL.g, RGL.C.VEIL.b, 0),
            cc.color(RGL.C.VEIL.r, RGL.C.VEIL.g, RGL.C.VEIL.b, 235));
        fade.setContentSize(W, fadeH);
        fade.setPosition(0, 0);
        ui.addChild(fade, 3);
        this._fade = fade;
        this._empty = new cc.Node();
        ui.addChild(this._empty, 1);              // dưới ô tìm (z 2): trăng của cảnh màn trống nép sau ô tìm
        this._buildButtons(ui, F);
        this._toastNode = null;
    },

    _buildBar: function (ui, F) {
        // Đúng khuôn lib_B (đo px): ô bánh răng 33..71 (rộng 39), "?" 318..355 (38), tâm dọc 182,5; chữ RETRO LIBRARY
        // 103..289 (187, giữ nguyên cỡ khuôn); gạch hồng 94..300 tại y 200,7.
        var self = this, y = F.t(182.5);
        var gear = RGL.imageButton(ui, "btn_gear", F.s(39), null, function () { self.openSettings(); });
        gear.setPosition(F.x(52), y);
        var title = RGL.fit("title_retro_console", F.s(187) * 831 / 766, null);   // app Retro Console (chu cung cao RETRO LIBRARY 774 x 118)
        title.setPosition(F.x(196), y);
        ui.addChild(title, 3);
        var help = RGL.imageButton(ui, "btn_help", F.s(38), null, function () { self.openGuide(); });
        help.setPosition(F.x(336.5), y);
        var ul = RGL.underline(ui, F.x(197), F.t(200.7), F.s(206), F.s(4), 3);
        this._bar = [gear, title, help, ul];
        this._prem = null;
        if (typeof IOSPremiumUI !== "undefined" && IOSPremiumUI.active()) {
            // GO PREMIUM: hàng riêng dưới thanh trên (ngay dưới gạch hồng), căn phải thẳng mép phải "?"; thân cao
            // >= 0,075 W (~81 đv, chữ đọc rõ như dải khuôn). Không đè hero (hero bắt đầu dưới đáy viên). Vùng chạm cao
            // >= 44 pt: nới 2 px lên (đáy ô "?" 199), phần còn lại nới xuống nhưng dừng trên đỉnh mũi tên phải.
            var L = this._L, B = IOSPremiumUI.CFG.BTN, bh = F.s(L.pillH), sc = bh / B.H, bw = B.W * sc;
            var maxW = F.x(356) - (F.W / 2 + F.s(L.memberGap));             // đầu trái không lấn tới dây tay cầm (giữa màn)
            if (bw > maxW) {
                sc *= maxW / bw;
                bh = B.H * sc;
                bw = maxW;
            }
            var px = F.x(356) - bw / 2, py = F.t(L.pillC);
            this._prem = IOSPremiumUI.attachButton(ui, px, py, 6, sc);
            var minTouch = 44 * F.W / 375, up = F.s(2);
            var arrowTop = L.arrowC - 33 * 138 / 132 / 2, room = F.s(arrowTop - (L.pillC + L.pillH / 2) - 1);
            var down = Math.max(0, Math.min(room, minTouch - bh - up));
            if (this._prem) {
                this._prem._slopTop = up / sc;
                this._prem._slopBot = down / sc;
            }
            this._barMeasure = { premX: px, premY: F.H - py, premW: bw, premH: bh, touchH: bh + up + down, hs: L.hs };
            this._premPos = { F: F, ui: ui, px: px, py: py, bw: bw, bh: bh, title: title };
            this._syncPremBadge(false);
            RGL.log("GO PREMIUM: tam (" + Math.round(px) + ", " + Math.round(F.H - py) + " tu dinh) dv, than " + Math.round(bw) +
                " x " + Math.round(bh) + " dv (" + (bh / F.W).toFixed(3) + " W), vung cham cao " + Math.round(bh + up + down) +
                " dv; hero " + Math.round(L.hs * 100) + " %");
        }
    },

    /**
     * Hình máy: đỉnh nội dung (đo alpha 8 ảnh hero, kể cả trôi 2,6) phải >= T (px khuôn), ĐÁY giữ 343,6 (trên viền chip chọn
     * 348,5): co + hạ _heroFit. T nhỏ (0 / <= 239,5) = cỡ thường (90 %, tâm 293). Hàng chưa có hình máy thì nhớ T, dựng xong áp.
     */
    _fitHero: function (T, animate) {
        this._heroT = T;
        var fit = this._heroFit;
        if (!fit) return;
        var F = RGL.frame(RGL.FR.LIB), L = this._L, HH0 = 115.2 * L.hs, HH = Math.min(HH0, (341 - T) / 0.98);
        var k = HH / HH0, y = F.t(343.6 - 0.988 * HH + HH / 2);
        fit.stopActionByTag(78);
        if (!animate) {
            fit.setScale(k);
            fit.setPositionY(y);
            return;
        }
        var a = cc.spawn(cc.scaleTo(0.3, k), cc.moveTo(0.3, fit.getPositionX(), y)).easing(cc.easeSineOut());
        a.setTag(78);
        fit.runAction(a);
    },

    /** Hạ hàng tiêu đề + dải PREMIUM MEMBER xuống `dy` (đv màn) so với chỗ dựng; 0 = về chỗ cũ. */
    _shiftBar: function (dy, animate) {
        var cur = this._barShift || 0, d = cur - dy, list = this._bar ? this._bar.slice() : [];
        if (!d) return;
        if (this._premBadgeBody) list.push(this._premBadgeBody);
        for (var i = 0; i < list.length; i++) {
            if (animate) list[i].runAction(cc.moveBy(0.3, 0, d).easing(cc.easeSineOut()));
            else list[i].setPositionY(list[i].getPositionY() + d);
        }
        this._barShift = dy;
    },

    /**
     * Thành viên Premium (anh 09/12: "giống 100% mockup"): chỗ nút GO PREMIUM thay bằng ruy băng vàng "PREMIUM MEMBER" (ảnh
     * Codex prem_member, cong sẵn, 2 đầu đuôi xẻ) đứng im, vệt sáng lướt nhẹ + sao loé; vương miện prem_crown trên chữ RETRO
     * CONSOLE.
     * Gọi lúc dựng thanh trên + mỗi lần quyền Premium đổi (IOSPremiumUI._onPremiumState).
     */
    _syncPremBadge: function (animate) {
        var P = this._premPos;
        if (!P) return;
        var on = typeof IOSPremium !== "undefined" && IOSPremium.isPremium();
        if (!on) {
            this._shiftBar(0);
            this._fitHero(0, true);
            if (this._premBadge) this._premBadge.removeFromParent();
            if (this._premCrown) this._premCrown.removeFromParent();
            this._premBadge = this._premCrown = this._premBadgeBody = null;
            return;
        }
        if (this._premBadge) return;
        // mép phải lố mép "?" L.memberDx (đuôi ruy băng); đầu trái cách tâm tay cầm (hero) >= L.memberGap -> không chạm dây tay
        // cầm (anh 09/12), màn hẹp thì co
        var F = P.F, L = this._L, right = P.px + P.bw / 2 + F.s(L.memberDx), bw = F.s(L.memberW);
        bw = Math.min(bw, right - (F.W / 2 + F.s(L.memberGap)));          // tay cầm (hero) luôn giữa màn; thanh dựng trước hero
        var img = RGL.fit("prem_member", bw, null);
        var w = img.getContentSize().width * img.getScale(), h = img.getContentSize().height * img.getScale();
        var bd = new cc.Node();
        bd.setPosition(right - w / 2, P.py - F.s(L.memberDy));
        bd.setCascadeOpacityEnabled(true);
        bd.addChild(img, 1);
        P.ui.addChild(bd, 6);
        RGL.shine(bd, img, 4.2, 1.4, 3);                                   // vệt sáng lướt nhẹ, chỉ trong hình dải
        RGL.twinkle(bd, w * 0.3, -h * 0.3, h * 0.5, 0.8, 2.4, 5);
        this._premBadge = bd;
        this._premBadgeBody = bd;
        var ribbonBot = 221 + h / F.k / 2;                                  // px khuôn, chỗ gốc (chưa hạ hàng)
        var tt = P.title, th = tt.getContentSize().height * tt.getScale(), tw = tt.getContentSize().width * tt.getScale();
        // Vương miện (Codex vẽ lại theo mockup: pixel, dẹt ngang ~2,1 : 1, viền nâu đỏ, quầng hồng) giữa trên chữ, ĐÁY NẰM TRÊN mép
        // nét chữ (ảnh tiêu đề: nét bắt đầu 9,3 % từ đỉnh; ảnh vương miện: nét tới sát đáy) — không đè chữ (anh 09/12).
        // Trên chữ chỉ ~15 pt tới Dynamic Island (đáy ~0,82 ins.top) -> hạ cả hàng tiêu đề (bánh răng, chữ, "?", gạch hồng, dải
        // PREMIUM MEMBER) tối đa L.crownMaxShift; vẫn thiếu (SE) thì co vương miện, co dưới 55 % thì bỏ (không hạ hàng).
        var tTop = tt.getPositionY() + th / 2, lim = F.H - Math.max(F.s(4), F.ins.top * 0.82);
        var base = tTop - th * 0.093 + F.s(1);                             // đáy vương miện (chỗ gốc của hàng)
        var cs = RGL.fit("prem_crown", tw * L.crownW, null), full = cs.getContentSize().height * cs.getScale(), crh = full;
        var maxShift = F.s(L.crownMaxShift), need = base + crh - lim;
        if (need > maxShift) {
            crh = lim + maxShift - base;
            need = maxShift;
        }
        if (crh >= full * 0.55) {
            cs.setScale(cs.getScale() * crh / full);
            var sh = Math.max(0, need);
            this._shiftBar(sh, animate);                                   // dựng lúc hàng ở chỗ gốc (bỏ Premium đã đưa về 0)
            ribbonBot += sh / F.k;
            var cw = cs.getContentSize().width * cs.getScale(), cn = new cc.Node();
            cn.setPosition(tt.getPositionX(), base - sh + crh / 2);
            cn.setCascadeOpacityEnabled(true);
            var halo = RGL.fit("prem_rays", cw * 1.45, null);                // ánh sáng: tia xoay chậm + loé ấm sau vương miện
            halo.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
            halo.setOpacity(150);
            cn.addChild(halo, 0);
            halo.runAction(cc.repeatForever(cc.rotateBy(12, 360)));
            var fl = new cc.Sprite(RGL.SPARK), fk = cw * 0.8 / Math.max(1, fl.getContentSize().width);
            fl.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
            fl.setColor(cc.color(255, 220, 140));
            fl.setScale(fk);
            cn.addChild(fl, 1);
            fl.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(1.0, 100), cc.fadeTo(1.0, 210))));
            cn.addChild(cs, 2);
            RGL.twinkle(cn, cw * 0.44, crh * 0.42, cw * 0.2, 0.8, 1.8, 3);
            RGL.twinkle(cn, -cw * 0.42, crh * 0.2, cw * 0.15, 1.7, 2.3, 3);
            P.ui.addChild(cn, 2);                                          // sau chữ (z 3)
            this._premCrown = cn;
        }
        this._fitHero(ribbonBot + 1, animate);                            // ruy băng hạ theo hàng -> hình máy co cho khỏi chạm
        if (animate) {
            RGL.reveal(bd, 0.05, 0.3);
            if (this._premCrown) RGL.reveal(this._premCrown, 0.15, 0.3);
        }
    },

    /**
     * Bố cục dọc (toạ độ y px khuôn lib_B), 08/12 vòng 4: MỌI khối trên đúng toạ độ + cỡ khuôn (không co hero / chip / ô tìm).
     * iPhone 15 thấp hơn khuôn (~759 / 881 px): phần thiếu dồn cho lưới thẻ — lưới cuộn tới đáy màn, chui dưới 2 nút đáy
     * (dải mờ đáy che chân lưới). GO PREMIUM không chiếm hàng: viên nhỏ góc trên phải hero, căn phải thẳng mép "?".
     */
    _layout: function (F) {
        // GO PREMIUM to hơn (anh 09/12 "đảm bảo không chạm UI khác"; cũ 0,058 W ~ 20 px khuôn): cao 30, tâm 220 -> đỉnh 205
        // dưới gạch hồng (đáy 202,7), đáy 235. Cho chỗ: hình máy 90 % + hạ 14,5 (tâm 293) — đo alpha 8 ảnh hero (+ trôi 2,6):
        // đỉnh nội dung dưới nút / ruy băng thấp nhất 239,5 (GBA), đáy nội dung 343,6 < đỉnh viền chip chọn 348,5; mũi tên hạ theo
        var L = { hs: 0.9, pillH: 30 };
        L.pillC = 220;
        L.heroC = 293;                                     // khuôn gốc 278,5
        L.arrowC = 288.5;                                  // khuôn gốc 274
        L.chipC = 378.5;
        L.searchC = 443;
        L.gridTop = 468;
        L.chipDy = 0;
        // Premium (mockup 09/12): ruy băng pixel PREMIUM MEMBER (Codex, chữ uốn theo, 2 đầu đuôi xẻ, đứng im) rộng 135 như mockup,
        // mép phải lố mép "?" 8, đầu trái cách tâm tay cầm >= 28, tâm 221 (đỉnh 204 dưới gạch hồng, đáy 238); vương miện rộng 0,22 chữ (như mockup), hạ hàng tiêu đề <= 12 (hình máy co theo, _fitHero)
        L.memberW = 135; L.memberDx = 8; L.memberGap = 28; L.memberDy = 1; L.crownW = 0.22; L.crownMaxShift = 12;
        return L;
    },

    _buildHero: function (ui, F) {
        var self = this, L = this._L;
        // _hero = khung giữ (vào / nảy / trôi chạy trên khung), ảnh hệ máy là con _heroSp, đổi theo chip (_swapHero)
        // _heroFit bọc ngoài: co / hạ cả hình máy cho dải Premium (_fitHero) mà không đụng vào / nảy / trôi của _hero
        var fit = new cc.Node();
        fit.setPosition(F.W / 2, F.t(L.heroC));
        ui.addChild(fit, 2);
        this._heroFit = fit;
        var hero = new cc.Node();
        hero.setCascadeOpacityEnabled(true);
        fit.addChild(hero);
        this._hero = hero;
        this._fitHero(this._heroT || 0, false);
        this._heroW = F.s(212) * 584 / 576 * L.hs;
        this._heroSp = RGL.fit(this._heroName(this._chip), this._heroW, null);
        hero.addChild(this._heroSp);
        // màn hình máy GBA (ảnh hero_gba: vùng màn ~ giữa, rộng ~ 0,42 ảnh): lấp lánh khi vào — chỉ khi mở ở chip GBA
        this._heroScreen = this._chip === "gba" ? { x: F.W / 2 + F.s(4), y: F.t(L.heroC - 6), w: F.s(80), h: F.s(48) } : null;
        var ah = F.s(33) * 138 / 132, ax = F.x(55.5) - 6;
        var al = RGL.imageButton(ui, "arrow_left", null, ah, function () { self.stepChip(-1); });
        al.setPosition(ax, F.t(L.arrowC));
        var ar = RGL.imageButton(ui, "arrow_right", null, ah, function () { self.stepChip(1); });
        ar.setPosition(F.W - ax, F.t(L.arrowC));
        this._arrows = [al, ar];
    },

    /** Dải chip: rộng mỗi chip theo nội dung (icon / nhãn), dàn đều trong [x 22, 363] khuôn. */
    _buildChips: function (ui, F) {
        // lib_B: 8 chip RỘNG ĐỀU trong [x 23, 362]; nhãn dài (GENESIS) tự thu cỡ cho vừa chip
        var self = this, n = RGL.CHIPS.length, i;
        var x0 = F.x(23), x1 = F.x(362), h = F.s(56), hs = F.s(60), pad = F.s(4), gap = F.s(1.5);
        var labelSize = F.s(8) / RGL.CAP[RGL.F.BOLD], iconH = F.s(15);
        var cwAll = (x1 - x0 - gap * (n - 1)) / n, x = x0;
        this._chips = [];
        var dy = this._L.chipDy, cy = F.t(378.5 - dy);
        for (i = 0; i < n; i++) {
            var cw = cwAll, chip = RGL.CHIPS[i];
            var hit = RGL.button(ui, cw, hs, (function (id) { return function () { self.selectChip(id); }; })(chip.id), 2);
            hit.setPosition(x + cw / 2, cy);
            var off = RGL.s9("chip_normal", cw, h, Math.min(1, h / 197));
            var on = RGL.s9("chip_selected", cw + F.s(2), hs, Math.min(1, hs / 199));
            hit._face.addChild(off, 0);
            hit._face.addChild(on, 0);
            var ic = RGL.sprite(chip.icon), isz = ic.getContentSize();
            ic.setScale(Math.min(iconH / isz.height, (cw - 2 * pad) / isz.width) * (chip.icon === "sys_gb" || chip.icon === "sys_gbc" ? 1.25 : 1));
            ic.setPosition(0, F.t(368 - dy) - cy);
            hit._face.addChild(ic, 1);
            var lb = RGL.text(chip.label, RGL.F.BOLD, labelSize, RGL.C.WHITE, { maxW: cw - 2 * pad });
            lb.setPosition(0, F.t(392.5 - dy) - cy);
            hit._face.addChild(lb, 2);
            hit._on = on;
            hit._off = off;
            hit._lb = lb;
            hit._id = chip.id;
            this._chips.push(hit);
            x += cw + gap;
        }
        this._syncChips();
    },

    _syncChips: function (anim) {
        for (var i = 0; i < this._chips.length; i++) {
            var c = this._chips[i], sel = c._id === this._chip;
            c._on.setVisible(sel);
            c._off.setVisible(!sel);
            c._lb._lbl.setTextColor(sel ? RGL.C.YELLOW : RGL.C.WHITE);
            if (anim && sel) {                      // viền vàng bung từ hẹp ra + sao loé ở góc chip
                if (c._onBase === undefined) c._onBase = c._on.getScaleX();
                c._on.stopAllActions();
                c._on.setScaleX(c._onBase * 0.55);
                c._on.runAction(cc.scaleTo(0.26, c._onBase, c._on.getScaleY()).easing(cc.easeBackOut()));
                c._face.stopAllActions();
                c._face.setScale(1);
                c._face.runAction(cc.sequence(cc.scaleTo(0.08, 1.08), cc.scaleTo(0.2, 1).easing(cc.easeBackOut())));
                var sz = c.getContentSize();
                RGL.burst(c, sz.width * 0.85, sz.height * 0.85, RGL.SPARK, 3, this._F.s(14), this._F.s(12), 10);
            }
        }
    },

    _buildSearch: function (ui, F) {
        var self = this, x0 = F.x(28), x1 = F.x(360), h = F.s(34), w = x1 - x0, y = F.t(this._L.searchC);
        var k = h / 129;
        var box = RGL.s9("search_box", w * 935 / 927, h * 137 / 129, k);
        box.setPosition((x0 + x1) / 2, y);
        ui.addChild(box, 2);
        this._searchBox = box;
        var tx = F.x(80) - x0, size = F.s(10) / RGL.CAP[RGL.F.PIXSB];
        // anh 09/12 (TestFlight 1): chữ GÕ + con trỏ (UITextField) hơi cao -> ô nhập hạ 2 px (ty); chữ mờ "Search your
        // games." lại trông thấp (chữ thường có chân y/g, gốc RGL.text = tâm chữ HOA) -> nâng 1,5 px cho thân chữ giữa ô
        // 09/12 vòng 2: ô nhập MỘT DÒNG (UITextField căn giữa dọc, nhãn lúc bỏ chọn cũng căn giữa) -> đặt đúng tâm ô
        // 14/12 (anh: "text gõ vào search hơi thấp xíu xíu" - đo ảnh máy: tâm hoa-chân thấp ~0,7 đv, thân chữ thường thấp
        // hơn nữa) -> nâng 1 đv
        var ty = y + F.s(1);
        var ph = RGL.text("Search your games.", RGL.F.PIXSB, size, RGL.C.SOFT, { ax: 0 });
        ph.setPosition(F.x(80), y + F.s(1.5));
        ui.addChild(ph, 3);
        this._ph = ph;
        this._searchY = y;
        // ô nhập thật: cc.EditBox trong suốt phủ phần chữ (bàn phím iOS); chữ đã gõ vẽ bằng nhãn riêng như placeholder
        this._edit = null;
        try {
            var S9 = RGL._S9(), bg = new S9(RGL.path("search_box"));
            bg.setOpacity(0);                              // nền thật là search_box 9-slice ở trên; ô nhập trong suốt
            var eb = new cc.EditBox(cc.size(x1 - F.x(70), h), bg);
            eb.setPosition((F.x(70) + x1) / 2, ty);
            eb.setFontName && eb.setFontName(RGL.EDIT_FONT);
            eb.setFontColor && eb.setFontColor(RGL.C.WHITE);
            eb.setFontSize && eb.setFontSize(Math.round(size));
            eb.setPlaceHolder && eb.setPlaceHolder("");
            eb.setReturnType && eb.setReturnType(cc.KEYBOARD_RETURNTYPE_SEARCH);
            // MỘT DÒNG (anh 09/12): mặc định ANY = nhiều dòng -> lúc bỏ chọn engine vẽ chữ đã gõ bám ĐỈNH ô (TextVAlignment
            // TOP, EditBoxImplCommon::placeInactiveLabels) nên chữ nhảy lên; một dòng thì căn GIỮA như lúc đang gõ
            if (eb.setInputMode) eb.setInputMode(cc.EDITBOX_INPUT_MODE_SINGLELINE !== undefined ? cc.EDITBOX_INPUT_MODE_SINGLELINE : 6);
            eb.setDelegate({
                editBoxTextChanged: function (sender, text) { self._setQuery(text); },
                editBoxEditingDidEnd: function (sender) { self._setQuery(sender.getString()); },
                editBoxReturn: function (sender) { self._setQuery(sender.getString()); }
            });
            ui.addChild(eb, 4);
            this._edit = eb;
        } catch (e) {
            RGL.log("EditBox loi: " + e);
        }
        this._searchW = w;
    },

    /** Chữ đã gõ do chính cc.EditBox vẽ; nhãn Pixelify của mình chỉ là placeholder (ẩn khi có chữ). */
    _setQuery: function (q) {
        q = String(q || "");
        if (q === this._query) return;
        this._query = q;
        if (this._ph) this._ph.setVisible(!q);
        this._renderGrid(false);
    },

    _buildButtons: function (ui, F) {
        var self = this, y = F.b(919), h = F.s(43);
        var add = RGL.imageButton(ui, "btn_add_games", null, h * 141 / 134, function () { self.openAdd(); });
        add.setPosition(F.x(108.5), y);
        var fav = RGL.imageButton(ui, "btn_favorites", null, h * 141 / 134, function () { self.toggleFavorites(); });
        fav.setPosition(F.x(283.5), y);
        this._btnAdd = add;
        this._btnFav = fav;
    },

    /* -- vòng đời -- */
    onEnter: function () {
        this._super();
        IOSLibrary.addListener(this._onLib);
        this.refresh(true);
        this._intro();
        if (typeof IOSPremiumUI !== "undefined") IOSPremiumUI.onMenuEnter(this);
        if (typeof MyGameAds !== "undefined" && MyGameAds.hideBanner && !RGL.webMock()) {
            try { MyGameAds.hideBanner(); } catch (e) { /* bỏ */ }
        }
        var self = this;
        if (RGL.load(RGL.KEY_GUIDE, "") !== "1") {
            this.runAction(cc.sequence(cc.delayTime(0.9), cc.callFunc(function () {
                if (RGL.load(RGL.KEY_GUIDE, "") !== "1" && !self._overlays.length) self.openGuide();
            })));
        }
    },

    onExit: function () {
        IOSLibrary.removeListener(this._onLib);
        this._super();
    },

    /**
     * Hoạt cảnh vào (vòng 4, món chưa tới lượt ẨN HẲN): thanh trên thả xuống nảy (so le) -> hero bay lên + màn hình lấp
     * lánh, rồi nhấp nhô mãi -> mũi tên bung rồi nhịp đập -> chip trượt vào so le từ phải -> ô tìm mở ngang -> thẻ bật so le
     * (_renderGrid, mốc this._cardBase) -> 2 nút đáy trồi lên -> GO PREMIUM bung.
     */
    _intro: function () {
        if (this._introDone) return;
        this._introDone = true;
        var F = this._F, i, self = this;
        for (i = 0; i < this._bar.length; i++) RGL.enter(this._bar[i], 0.05 + i * 0.07, 0, F.s(46), 0.42);
        RGL.enter(this._hero, 0.3, 0, -F.s(70), 0.5, 0.82);
        RGL.enter(this._arrows[0], 0.62, -F.s(24), 0, 0.32, 0.4);
        RGL.enter(this._arrows[1], 0.62, F.s(24), 0, 0.32, 0.4);
        for (i = 0; i < this._chips.length; i++) RGL.enter(this._chips[i], 0.7 + i * 0.045, F.s(60), 0, 0.34);
        if (this._searchBox) {
            RGL.unfold(this._searchBox, 1.08, 0.34);
            RGL.enter(this._ph, 1.3, 0, 0, 0.2, 0.6);
        }
        RGL.enter(this._btnAdd, 1.5, 0, -F.s(70), 0.42);
        RGL.enter(this._btnFav, 1.58, 0, -F.s(70), 0.42);
        // GO PREMIUM: RGL.enter ÉP hiện nút sau 1,7 s -> đã Premium vẫn thấy nút mua mỗi lần mở app (anh 09/12: "mua xong nút
        // biến mất, tắt app vào lại vẫn thấy nút mua" mà Settings ghi Premium active). Đã Premium thì không cho bay vào;
        // xong hoạt cảnh đồng bộ lại theo quyền (quyền có thể vừa đổi trong lúc chờ).
        if (this._prem && !(typeof IOSPremium !== "undefined" && IOSPremium.isPremium())) {
            var prem = this._prem;
            RGL.enter(prem, 1.7, 0, 0, 0.36, 0.3);
            prem.runAction(cc.sequence(cc.delayTime(1.75), cc.callFunc(function () { if (prem.syncPremium) prem.syncPremium(); })));
        }
        if (this._premBadgeBody) RGL.reveal(this._premBadgeBody, 1.7, 0.3);
        if (this._premCrown) RGL.reveal(this._premCrown, 1.6, 0.3);
        var hero = this._hero, add = this._btnAdd, hs = this._heroScreen;
        // màn hình máy lấp lánh (3 sao so le, lặp nhẹ)
        if (hs) {
            RGL.twinkle(this._ui, hs.x - hs.w * 0.3, hs.y + hs.h * 0.25, F.s(16), 0.85, 2.4, 6);
            RGL.twinkle(this._ui, hs.x + hs.w * 0.32, hs.y + hs.h * 0.1, F.s(12), 1.25, 2.8, 6);
            RGL.twinkle(this._ui, hs.x + hs.w * 0.05, hs.y - hs.h * 0.3, F.s(10), 1.7, 3.1, 6);
        }
        this.runAction(cc.sequence(cc.delayTime(1.9), cc.callFunc(function () {
            RGL.float(hero, 8, 3.2);
            RGL.breathe(add._img, 1.04, 1.8, 0);
            if (self._arrows[0]._img) {
                RGL.breathe(self._arrows[0]._img, 1.1, 1.0, 0);
                RGL.breathe(self._arrows[1]._img, 1.1, 1.0, 0.5);
            }
        })));
    },

    /* -- dữ liệu -- */
    refresh: function (first) {
        this._data = IOSLibrary.games();
        RGL.log("refresh: " + this._data.games.length + " game");
        // dựng lại cùng danh sách (xoá / đổi tên / bìa / tim / nhập) giữ chỗ đang xem (anh 14/12, như MY GAMES)
        this._renderGrid(!!first, !first);
        if (this._favPage) this._favPage.render(false);
    },

    _filtered: function () {
        var out = [], g = this._data.games, idx = this._chipIndex(this._chip), sys = idx ? RGL.CHIPS[idx - 1].systems : null;
        var q = this._query.toLowerCase();
        for (var i = 0; i < g.length; i++) {
            if (sys && sys.indexOf(g[i].system) < 0) continue;
            if (q && String(g[i].name || "").toLowerCase().indexOf(q) < 0) continue;
            out.push(g[i]);
        }
        out.sort(function (a, b) {
            var pa = +a.playedMs || 0, pb = +b.playedMs || 0;
            if (pa !== pb) return pb - pa;
            return (+b.addedMs || 0) - (+a.addedMs || 0);
        });
        return out;
    },

    /**
     * Vừa nhập game: gỡ mọi lọc có thể che nó (yêu thích, ô tìm, chip hệ khác), rồi lượt dựng lưới kế tiếp cuộn tới thẻ đó
     * và cho nó nháy (anh 09/12: "đang ở favorite, import được nhưng ko hiện nên tưởng lỗi ... khi tắt phải thấy game
     * import gần nhất ngay"). Native luôn emit "changed" sau "import" có game -> refresh ở đó; ở đây không dựng lưới thêm.
     */
    _revealAdded: function (id) {
        if (!id) return;
        this._lastAdded = { id: id, t: Date.now() };
        this._focusId = id;
        this._focusUntil = Date.now() + 4000;
        if (this._query) {
            this._query = "";
            if (this._edit && this._edit.setString) this._edit.setString("");
            if (this._ph) this._ph.setVisible(true);
        }
        var sys = String(id).split("/")[0], idx = this._chipIndex(this._chip);
        var cs = idx ? RGL.CHIPS[idx - 1].systems : null;
        if (cs && cs.indexOf(sys) < 0) this.selectChip("all");
        this.refresh(false);
    },

    /** Đóng bảng ADD GAMES: game vừa nhập (trong 2 phút) cuộn tới + nháy lại cho chắc người chơi thấy. */
    _pulseAdded: function () {
        var a = this._lastAdded;
        if (!a || Date.now() - a.t > 120000) return;
        this._lastAdded = null;
        this._focusId = a.id;
        this._focusUntil = Date.now() + 1500;
        this._renderGrid(false);
    },

    /** Gọi cuối _renderGrid: có thẻ cần chỉ thì cuộn cho thẻ nằm trong khung + nháy sáng. */
    _focusCard: function (list, padTop, pitch, ch) {
        if (!this._focusId) return;
        if (Date.now() > (this._focusUntil || 0)) { this._focusId = null; return; }
        var sc = this._scroller, i, at = -1;
        for (i = 0; i < list.length; i++) if (list[i].id === this._focusId) { at = i; break; }
        if (at < 0) return;
        var r = Math.floor(at / 2);
        sc.scrollTo(r * pitch - pitch * 0.35);
        var it = sc._items[at];
        if (!it || !it.node) return;
        var node = it.node, F = this._F;
        node.runAction(cc.sequence(cc.delayTime(0.35),
            cc.scaleTo(0.14, 1.08), cc.scaleTo(0.18, 1).easing(cc.easeBackOut()),
            cc.scaleTo(0.12, 1.05), cc.scaleTo(0.16, 1)));
        var p = node.getPosition();
        RGL.burst(sc.content(), p.x, p.y, RGL.SPARK, 8, F.s(90), F.s(14), 20);
    },

    _renderGrid: function (anim, keep) {
        var F = this._F, sc = this._scroller, list = this._filtered(), self = this;
        sc.clear(!!keep);
        this._empty.removeAllChildren();
        var total = this._data.games.length;
        if (this._fade) this._fade.setVisible(total > 0);
        if (total === 0) {
            sc.setVisible(false);
            this._buildEmpty(anim);
            return;
        }
        sc.setVisible(true);
        if (!list.length) {
            var msg = this._query ? "No games match your search" : "No games for this system yet";
            var sub = "Tap ADD GAMES to import game files.";
            var y0 = this._gridTop - F.s(70);
            var t = RGL.text(msg, RGL.F.PIX, F.s(15) / RGL.CAP[RGL.F.PIX], RGL.C.YELLOW, { maxW: F.W - 120, shadow: true });
            t.setPosition(F.W / 2, y0);
            this._empty.addChild(t);
            var s = RGL.text(sub, RGL.F.BODY, F.s(11) / 0.7275, RGL.C.SOFT, { maxW: F.W - 120 });
            s.setPosition(F.W / 2, y0 - F.s(34));
            this._empty.addChild(s);
            return;
        }
        // khuôn lib_B: thẻ 161 x 121 px, hàng cách 135,5, cột tâm 107,5 / 282,5 (lưới phủ ngang màn, lề như khuôn).
        // Bề ngang giữ 100 % khuôn; bề cao (và chữ trong thẻ) theo f = vừa đủ 3 hàng, không dưới 0,92 — khi đó hàng 3
        // lộ một phần (gợi ý cuộn), tỉ lệ lộ ghi vào log.
        var avail = sc.getContentSize().height - this._gridFoot, padTop = F.s(5);
        var f = 1;                                      // vòng 4: thẻ 100 % khuôn, thiếu chỗ thì cuộn
        this._cardF = f;
        var cw = F.s(161), ch = F.s(121) * f, pitch = F.s(135.5) * f;
        var cols = [F.x(107.5), F.x(282.5)];
        this._row3 = Math.max(0, Math.min(1, (avail - padTop - 2 * pitch) / ch));
        RGL.log("luoi: the " + Math.round(f * 100) + " % cao khuon, hang 3 lo " + Math.round(this._row3 * 100) + " %");
        for (var i = 0; i < list.length; i++) {
            var r = Math.floor(i / 2), c = i % 2;
            var cx = cols[c], cy = -padTop - ch / 2 - r * pitch;
            var card = this._card(list[i], cw, ch, f);
            card.setPosition(cx, cy);
            card._pressBase = 1;
            sc.content().addChild(card, 1);
            // x / y truyền vào (anh 10/12: cx / cy là var của vòng lặp -> mọi thẻ đọc toạ độ thẻ CUỐI, chỉ thẻ cuối bấm được tim)
            (function (g, node, x, y) {
                sc.addItem(cc.rect(x - cw / 2, y - ch / 2, cw, ch), {
                    node: node,
                    tap: function (p) {
                        var hp = node._heartRect;
                        if (hp && cc.rectContainsPoint(hp, cc.p(p.x - x, p.y - y))) self._toggleFav(g, node);
                        else self._play(g);
                    },
                    long: function () { self.openGameMenu(g); }
                });
            })(list[i], card, cx, cy);
            if (anim && r < 4) RGL.reveal(card, (this._introDone ? 0.04 : 1.25) + i * 0.07, 0.55);
        }
        var rows = Math.ceil(list.length / 2);
        sc.setContentHeight(padTop + (rows - 1) * pitch + ch + this._gridFoot);
        this._focusCard(list, padTop, pitch, ch);
    },

    /** Thẻ game (neo giữa, cw x ch): bìa (riêng / mặc định) + card_frame 9-slice + tên + chip hệ + lần chơi + tim. */
    _card: function (g, cw, ch, f) {
        f = f || 1;
        var F = this._F, node = new cc.Node();
        var u = function (px) { return F.s(px) * f; };           // px khuôn -> đv, theo tỉ lệ thu thẻ
        node.setCascadeOpacityEnabled(true);
        // card_frame: giữa trong suốt, dải tối đáy từ hàng 283 ảnh. Nắp đáy 140 ôm trọn dải (không giãn) -> dải cao
        // 135 k; bìa chỉ phủ phần cửa sổ trên dải (khuôn lib_B: ảnh dừng ngay trên tên).
        var k = 1.1 * f, inset = u(6), bandH = (418 - 283) * k;
        if (g.cover && this._purge[g.cover]) {
            try { cc.textureCache.removeTextureForKey(g.cover); } catch (e) { /* bỏ */ }
            delete this._purge[g.cover];
        }
        var left = -cw / 2, top = ch / 2, bandTop = -ch / 2 + bandH;
        var covH = top - inset - bandTop + u(2);
        var cov = RGL.cover(g.cover, g.system, cw - 2 * inset, covH,
            { mask: "card_frame_mask", mw: cw, mh: ch, k: k, caps: [92, 92, 92, 140],
              dx: 0, dy: -(top - inset - covH / 2), iw: cw, ih: covH + 2 * inset });
        cov.setPosition(0, top - inset - covH / 2);
        node.addChild(cov, 0);
        var fr = RGL.s9("card_frame", cw, ch, k, [92, 92, 92, 140]);
        node.addChild(fr, 1);
        // tên: chữ điểm ảnh như khuôn (hoa 13 px), 1 dòng gọn trong dải tối: thu tới hoa 9,5 px rồi cắt "…"
        var name = RGL.line(g.name || g.file || g.id, RGL.F.PIX, u(13) / RGL.CAP[RGL.F.PIX], u(9.5) / RGL.CAP[RGL.F.PIX],
            RGL.C.WHITE, cw - u(15) - u(10), { ax: 0, shadow: true });
        name.setPosition(left + u(15), bandTop - u(9.5));
        node.addChild(name, 3);
        var lab = RGL.SYS_LABEL[g.system] || String(g.system || "").toUpperCase();
        var tagSize = u(8.5) / RGL.CAP[RGL.F.BOLD];
        var tw = Math.max(u(34), RGL.measure(lab, RGL.F.BOLD, tagSize) + u(10)), th = u(16);
        var tag = RGL.s9("tag_pill", tw, th, th / 90 * 1.05);
        var tagY = bandTop - u(31);
        tag.setPosition(left + u(15) + tw / 2, tagY - u(0.5));
        node.addChild(tag, 3);
        var tt = RGL.text(lab, RGL.F.BOLD, tagSize, RGL.C.INK);
        tt.setPosition(left + u(15) + tw / 2, tagY);
        node.addChild(tt, 4);
        var pl = RGL.text(RGL.ago(+g.playedMs || 0), RGL.F.BODY, u(8.3) / RGL.CAP[RGL.F.BODY], RGL.C.SOFT,
            { ax: 0, maxW: cw - (u(15) + tw + u(18)) - u(12) });
        pl.setPosition(left + u(15) + tw + u(18), tagY);
        node.addChild(pl, 3);
        var hs = u(26), heart = RGL.fit(g.favorite ? "heart_full" : "heart_empty", hs, null);
        var hx = left + u(139.5), hy = top - u(17);
        heart.setPosition(hx, hy);
        node.addChild(heart, 4);
        node._heart = heart;
        node._heartRect = cc.rect(hx - hs, hy - hs, hs * 2, hs * 2);
        return node;
    },

    _buildEmpty: function (anim) {
        // Vòng 5 (anh chốt B, 08/12): chữ "No games yet" + 2 dòng + 2 nút ĐÚNG khuôn sc1 (cỡ 100 %, neo đáy); khối trên
        // (hero / chip / ô tìm) đúng khuôn lib_B (neo đỉnh). Máy thấp hơn khuôn: CHỈ món trang trí (robot + cảnh đêm) co
        // ĐỀU (không méo) quanh tâm đáy của nó cho vừa khe ô tìm -> chữ; máy đủ cao thì về 100 %.
        // Đo sc1 (px khuôn): tiêu đề hoa 735..759 (tâm 747, cao 24); thân hoa 786..800 / dòng 2 đáy 827 (cách 27);
        // robot (ảnh robot_empty, anten -> đáy cỏ) 488..713; đáy cỏ cảnh (hàng 908 / 923) = đáy robot; trăng ~487..545.
        var S = RGL.frame(RGL.FR.SC), F = this._F, e = this._empty;
        var titleSize = S.s(24) / RGL.CAP[RGL.F.PIX], bodySize = S.s(14.5) / RGL.CAP[RGL.F.BODY];
        var ty = S.b(747);
        var t = RGL.text("No games yet", RGL.F.PIX, titleSize, RGL.C.YELLOW, { shadow: true, shadowDy: 4 });
        t.setPosition(F.W / 2, ty);
        e.addChild(t, 2);
        var body = new cc.Node();
        e.addChild(body, 2);
        RGL.lines(body, "Tap ADD GAMES to import\nyour own game files.", RGL.F.BODY, bodySize, RGL.C.WHITE,
            F.W / 2 + S.s(3.9), S.b(793), S.s(27), F.W - 80);           // sc1: khối thân lệch phải 3,9 px (tâm 196,4)
        // trang trí: nhóm robot + cảnh, gốc = tâm đáy robot (S.b(713)), co đều g
        var full = S.s(713 - 488), rb = S.b(713);
        var room = (F.t(462) - F.s(8)) - rb;                      // đáy ô tìm (lib_B 462) chừa 8 px -> đáy robot
        var g = Math.max(0.45, Math.min(1, room / full));
        var deco = new cc.Node();
        deco.setPosition(F.W / 2, rb);
        deco.setScale(g);
        e.addChild(deco, 0);
        var robot = RGL.fit("robot_empty", null, full);
        robot.setPosition(0, full / 2);
        deco.addChild(robot, 1);
        var ks = F.W / 1475, scene = RGL.sprite("scene_empty");
        scene.setScale(ks);
        scene.setPosition(0, -(923 - 908) * ks + 923 * ks / 2);
        deco.addChild(scene, 0);
        // co < 100 %: dải núi + cỏ nối tiếp ra hai bên bằng bản LẬT của chính dải đó (mép lật liền mạch, không trăng / mây)
        // Ảnh scene_empty: cột 0..3 và 1471..1474 trong suốt -> ghép nguyên khổ là lộ 2 vạch dọc (anh 09/12 "cắt 1
        // mảng vuông"). Chỉ lấy cột đặc 4..1470, đặt sát mép đặc của cảnh giữa và chồng 1,5 px che vạch lọc tuyến tính.
        if (g < 0.999) {
            var bandTop = 600, bandH = 923 - bandTop, cx0 = 4, cw0 = 1467, bw = cw0 * ks, ov = 1.5 * ks;
            var edgeR = -F.W / 2 + (cx0 + cw0) * ks, edgeL = -F.W / 2 + cx0 * ks;
            for (var sd = -1; sd <= 1; sd += 2) {
                for (var rep2 = 1; rep2 <= 3; rep2++) {
                    var band = new cc.Sprite(RGL.path("scene_empty"), cc.rect(cx0, bandTop, cw0, bandH));
                    band.setScale(ks);
                    band.setFlippedX(rep2 % 2 === 1);
                    var bx = sd > 0 ? edgeR + (rep2 - 0.5) * (bw - ov) - ov : edgeL - (rep2 - 0.5) * (bw - ov) + ov;
                    band.setPosition(bx, -(923 - 908) * ks + bandH * ks / 2);
                    deco.addChild(band, 0);
                }
            }
        }
        this._scene = scene;
        this._deco = deco;
        this._emptyMeasure = { decoScale: g };
        RGL.log("man trong: chu + nut 100 % khuon; robot + canh co " + Math.round(g * 100) + " % (khe " + Math.round(room / S.s(1)) + " / " + (713 - 488) + " px khuon)");
        if (anim) {
            // cảnh nền ĐỨNG YÊN (anh 09/12: loading vào sảnh thấy cả mảng vuông sau robot bật lên cùng robot — cảnh
            // giữa phóng còn dải nối hai bên thì không); chỉ robot + chữ có hoạt cảnh
            RGL.reveal(robot, 0.4, 0.5);
            RGL.reveal(t, 0.55, 0.6);
            RGL.reveal(body, 0.65, 0.8);
        }
        this._robot = robot;
        var self = this;
        robot.runAction(cc.sequence(cc.delayTime(1.0), cc.callFunc(function () { if (self._robot) RGL.float(self._robot, 10, 2.6); })));
    },

    /* -- thao tác -- */
    /** Tên ảnh hình to của chip id (chip lạ -> ALL). */
    _heroName: function (id) {
        var i = this._chipIndex(id);
        return i ? RGL.CHIPS[i - 1].hero : RGL.CHIPS[0].hero;
    },

    /** Đổi hình to sang chip mới: hình cũ trượt + mờ ra theo chiều dir, hình mới trượt vào từ phía kia. */
    _swapHero: function (id, dir) {
        var old = this._heroSp, d = (dir || 1) * this._heroW * 0.35;
        var sp = RGL.fit(this._heroName(id), this._heroW, null);
        sp.setPosition(d, 0);
        sp.setOpacity(0);
        this._hero.addChild(sp);
        this._heroSp = sp;
        sp.runAction(cc.spawn(cc.moveTo(0.22, 0, 0).easing(cc.easeBackOut()), cc.fadeIn(0.16)));
        if (old) {
            old.stopAllActions();
            old.runAction(cc.sequence(cc.spawn(cc.moveBy(0.16, -d, 0).easing(cc.easeSineIn()), cc.fadeOut(0.16)),
                cc.removeSelf(true)));
        }
    },

    selectChip: function (id, dir) {
        if (this._chip === id) return;
        if (!dir) dir = this._chipIndex(id) > this._chipIndex(this._chip) ? 1 : -1;
        this._chip = id;
        this._swapHero(id, dir);
        RGL.save(RGL.KEY_CHIP, id);
        this._syncChips(true);
        this._swapGrid();
        var hero = this._hero;
        if (!hero._base) hero._base = hero.getScale();
        hero.stopActionByTag(31);
        var pop = cc.sequence(cc.scaleTo(0.08, hero._base * 1.05), cc.scaleTo(0.18, hero._base).easing(cc.easeBackOut()));
        pop.setTag(31);
        hero.runAction(pop);
    },

    /** Lọc lại lưới có hoạt cảnh: thẻ đang thấy thu lại (0,12 s) rồi lưới mới bật so le. */
    _swapGrid: function () {
        var self = this, items = this._scroller.content().getChildren(), i;
        for (i = 0; i < items.length; i++) {
            items[i].stopAllActions();
            items[i].runAction(cc.scaleTo(0.12, 0).easing(cc.easeSineIn()));
        }
        this.stopActionByTag(41);
        var a = cc.sequence(cc.delayTime(items.length ? 0.13 : 0), cc.callFunc(function () { self._renderGrid(true); }));
        a.setTag(41);
        this.runAction(a);
    },

    stepChip: function (dir) {
        var i = this._chipIndex(this._chip) - 1, n = RGL.CHIPS.length;
        if (i < 0) i = 0;
        i = (i + dir + n) % n;
        this.selectChip(RGL.CHIPS[i].id, dir);
    },

    /**
     * FAVORITES = trang riêng "Favorite Games" nằm BÊN PHẢI Thư viện: bấm là cả khung lướt sang phải, ← / BROWSE ALL GAMES
     * lướt về (anh 09/12: lọc tại chỗ làm người chơi không biết mình đang ở đâu; chỉ bấm, không vuốt). Mockup:
     * scratch-mh/ios-store/fav/favorites_mockup.png.
     */
    toggleFavorites: function () {
        if (this._favPage) return;
        this._favPage = this._pushOverlay(new RGLFavScreen(this));
    },

    _toggleFav: function (g, node) {
        g.favorite = !g.favorite;
        IOSLibrary.setFavorite(g.id, g.favorite);
        if (node && node._heart) {
            var h = node._heart, s = h.getScale(), p = h.getPosition(), par = h.getParent();
            h.removeFromParent();
            var nh = RGL.fit(g.favorite ? "heart_full" : "heart_empty", this._F.s(26), null);
            nh.setPosition(p);
            par.addChild(nh, 4);
            node._heart = nh;
            var b = nh.getScale();
            nh.setScale(b * 0.5);
            nh.runAction(cc.sequence(cc.scaleTo(0.12, b * 1.3), cc.scaleTo(0.18, b).easing(cc.easeBackOut())));
            if (g.favorite) {                       // nổ hạt: tim nhỏ + sao toả ra
                RGL.burst(par, p.x, p.y, "heart_full", 6, this._F.s(34), this._F.s(10), 5);
                RGL.burst(par, p.x, p.y, RGL.SPARK, 4, this._F.s(26), this._F.s(12), 5);
            }
        }
    },

    _play: function (g) {
        RGL.log("play " + g.id);
        var self = this;
        RGL.openAdThen(function () { if (!IOSLibrary.play(g.id)) self.toast("Couldn't open this game."); });
    },

    _onNative: function (ev, d) {
        if (ev === "import") {
            if (d.cancelled) return;
            var parts = [], add = (d.added || []).length, dup = d.duplicates | 0, fail = d.failed || [];
            if (add) parts.push("Added " + add + (add === 1 ? " game" : " games"));
            if (dup) parts.push(dup + " already in library");
            if (fail.length) parts.push(fail.length + " failed" + (fail[0] && fail[0].reason ? ": " + fail[0].reason : ""));
            if (!parts.length) {
                parts.push(d.source === "clipboard"
                    ? "Nothing to paste. Copy a game file first, or use Share > Open in this app from Files, Safari or AirDrop."
                    : "No game files found.");
            }
            this.toast(parts.join(" · "));
            if (add) this._revealAdded(d.added[d.added.length - 1]);
        } else if (ev === "changed") {
            this.refresh(false);
        } else if (ev === "cover") {
            if (d.cover) this._purge[d.cover] = true;
            if (d.ok === false) this.toast("Couldn't change the cover.");
            this.refresh(false);
        }
        for (var i = 0; i < this._overlays.length; i++) {
            var o = this._overlays[i];
            if (o._onNative) o._onNative(ev, d);
        }
    },

    /** Về từ màn chơi (NativeUtils.backToGameMenu, iOS). */
    onBackFromGame: function () {
        this.refresh(false);
        if (typeof IOSPremiumUI !== "undefined") IOSPremiumUI.onMenuReturn("native");
        // Thông báo giữ chân: lần thoát game đầu tiên mới xin quyền (RetentionIOS.onFirstGameExit, tự chỉ hỏi 1 lần) —
        // như GuiRetroGames.backToGameMenu của portal.
        if (typeof NativeUtils !== "undefined" && NativeUtils.onGameExitIOS && !RGL.webMock()) {
            try { NativeUtils.onGameExitIOS(); } catch (e) { /* bỏ */ }
        }
    },

    /** Bấm thông báo giữ chân "<game> đang chờ": rom = tên lưu = tên tệp bỏ đuôi (RGLibrary.saveNameForFile). */
    openFromNotification: function (systemId, romName) {
        var all = IOSLibrary.games(), list = all.games || all, i, g, base;
        for (i = 0; i < list.length; i++) {
            g = list[i];
            base = String(g.file || "").replace(/\.[^.]*$/, "");
            if (g.system === systemId && base === romName) {
                cc.log("IOSLibrary: mo tu thong bao " + g.id);
                IOSLibrary.play(g.id);
                return true;
            }
        }
        cc.log("IOSLibrary: thong bao tro toi " + systemId + "/" + romName + " - khong con trong Thu vien");
        return false;
    },

    _onBack: function () {
        var top = this._overlays[this._overlays.length - 1];
        if (top) top.close();
    },

    _pushOverlay: function (ov) {
        this._overlays.push(ov);
        this.addChild(ov, 50 + this._overlays.length);
        if (this._favPage && ov !== this._favPage) ov.setPositionX(cc.winSize.width);
        return ov;
    },
    _overlayClosed: function (ov) {
        var i = this._overlays.indexOf(ov);
        if (i >= 0) this._overlays.splice(i, 1);
        if (this._favPage && ov !== this._favPage) this._favPage.render(false);   // menu vừa bỏ tim / đổi tên / xoá
    },

    /** Báo ngắn: viên hint_pill giữa trên hàng nút, mờ dần sau 2,4 s. */
    toast: function (msg) {
        var F = this._F, W = F.W;
        // Viên cũ đã tự gỡ (removeSelf) thì đối tượng native đã nhả: gọi removeFromParent là ném "Invalid Native Object"
        // (Simulator 08/12: lần báo thứ 2 trở đi ném lỗi -> FAVORITES không đổi lưới).
        if (this._toastNode && cc.sys.isObjectValid(this._toastNode)) this._toastNode.removeFromParent();
        this._toastNode = null;
        var self = this;
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        var size = F.s(10) / RGL.CAP[RGL.F.BODY], maxW = W - 2 * F.s(28) - F.s(48);
        var ls = RGL.wrap(msg, RGL.F.BODY, size, maxW), h = F.s(37) + (ls.length - 1) * F.s(16);
        var bg = RGL.s9("hint_pill", W - 2 * F.s(28), h, Math.min(1, F.s(37) / 108));
        n.addChild(bg, 0);
        RGL.lines(n, msg, RGL.F.BODY, size, RGL.C.WHITE, F.s(20), (ls.length - 1) * F.s(8), F.s(16), maxW, { lines: ls });
        // đặt đè lên hình to đầu Thư viện (chỉ trang trí), không che lưới game / nút dưới (anh 09/12: "đặt dưới che hết
        // chỗ đang cần xem, phải chờ tắt rất phiền"); hiện ngắn 1,2 s
        n.setPosition(W / 2, F.t(this._L.heroC));
        if (this._favPage) n.setPosition(W / 2, F.t(this._L.chipC + 120));
        (this._favPage ? this._favPage.body() : this).addChild(n, 200);
        RGL.cascade(n);
        n.setOpacity(0);
        n.runAction(cc.sequence(cc.fadeIn(0.12), cc.delayTime(1.2), cc.fadeOut(0.25),
            cc.callFunc(function () { if (self._toastNode === n) self._toastNode = null; }), cc.removeSelf()));
        this._toastNode = n;
        RGL.log("toast: " + msg);
    },

    /* -- lớp phủ -- */
    openAdd: function () { return this._pushOverlay(new RGLAddSheet(this)); },
    openGuide: function () {
        RGL.save(RGL.KEY_GUIDE, "1");
        return this._pushOverlay(new RGLGuideScreen(this));
    },
    openFree: function () { return this._pushOverlay(new RGLFreeScreen(this)); },
    openCredits: function () { return this._pushOverlay(new RGLCreditsScreen(this)); },
    openGameMenu: function (g) { return this._pushOverlay(new RGLGameMenu(this, g)); },
    openSettings: function () { return this._pushOverlay(new RGLSettingsSheet(this)); },

    /* -- tương thích guiMgr (BaseGui) -- */
    removeGui: function () {
        if (!this._alive) return;
        this._alive = false;
        if (gv.guiMgr.getGuiById(this.id) === this) gv.guiMgr.removeGuiInList(this.id);
        this.removeFromParent();
    },
    destroy: function () { this.removeGui(); }
});

/* ======================================================================================================================
 * BẢNG ADD GAMES (khuôn add_B: tấm trượt lên, 4 thẻ, dòng hướng dẫn)
 * ==================================================================================================================== */
var RGLAddSheet = RGLOverlay.extend({
    ctor: function (host) {
        this._super(host, "sheet", { tapOut: true, onClose: function () { IOSLibrary.wifiStop(); host._pulseAdded(); } });
        var F = RGL.frame(RGL.FR.LIB), root = this.body(), self = this, W = F.W;
        this._F = F;
        // UP: cả tấm trên viên hướng dẫn nâng 18 px khuôn, chừa hàng cho dòng "Only import games you own." (anh 10/12, App
        // Review 4.7 / 5.2.1 — ghi chú reviewer có nhắc app nhắc người dùng chỉ nhập game mình sở hữu)
        var UP = 18;
        var top = F.b(548 - UP);
        // add_B (đo điểm ảnh): viền trên 548..552, tay nắm 174..212 (rộng 38) tâm y 562,5 -> k = 38 px khuôn / 118, đỉnh ảnh
        // = 562,5 - 40 k
        var pk = F.s(38) / 118;
        this.panel(F.b(562.5 - UP) + 40 * pk, pk);
        var yb = F.b(589 - UP);
        // add_B: mũi tên và "?" trơn không khung (mũi tên rộng ~25 px, vòng "?" ~27 px khuôn)
        var back = RGL.imageButton(root, "icon_back_plain", F.s(25), null, function () { self.close(); });
        back.setPosition(F.x(47.5), yb);
        // add_B (đo điểm ảnh): chữ ADD GAMES 122..265 x 581..597 -> ảnh chữ rộng 151 px khuôn, tâm ảnh hạ 4 px so với hàng
        var title = RGL.fit("title_add_games", F.s(151) * 516 / 508, null);
        title.setPosition(W / 2, yb - F.s(4));
        root.addChild(title, 3);
        var help = RGL.imageButton(root, "icon_help_plain", F.s(27), null, function () { self.close(function () { host.openGuide(); }); });
        help.setPosition(F.x(340), yb);
        this._cards = {};
        var cw = F.s(163), chh = F.s(132.5);                     // add_B: ô 25..189 / 199..360, hàng 619..751 / 763..896
        var defs = [
            { id: "files", cx: 107, cy: 685, icon: "ic_files", iw: 65, title: "Import From Files", desc: "Pick game files from\nthe Files app",
              tap: function () { IOSLibrary.importFiles(); } },
            { id: "wifi", cx: 279.5, cy: 685, icon: "ic_wifi", iw: 72, title: "Wi-Fi Transfer", desc: "Send games from\nyour computer",
              tap: function () { self._toggleWifi(); } },
            { id: "paste", cx: 107, cy: 829.5, icon: "ic_paste", iw: 45, title: "Paste / Open In", desc: "Use files copied or\nshared to the app",
              tap: function () { IOSLibrary.importClipboard(); } },
            { id: "free", cx: 279.5, cy: 829.5, icon: "ic_freegames", iw: 105, title: "Free Games", desc: "Play free homebrew\ngames now",
              tap: function () { self.close(function () { host.openFree(); }); } }
        ];
        for (var i = 0; i < defs.length; i++) {
            defs[i].cy -= UP;
            this._card(root, F, defs[i], cw, chh);
        }
        // giữa đáy ô (896 - UP) và đỉnh viên hướng dẫn (912,5): chữ thân hoa 8,6 px như mô tả ô, màu lilac
        var own = RGL.text("Only import games you own.", RGL.F.BODY, F.s(8.6) / RGL.CAP[RGL.F.BODY], RGL.C.LILAC,
            { maxW: F.x(361) - F.x(23) });
        own.setPosition(W / 2, F.b((896 - UP + 912.5) / 2));
        root.addChild(own, 3);
        // dòng hướng dẫn
        var hy = F.b(931.5), hw = F.x(361) - F.x(23), hh = F.s(37);    // add_B: viên 25..358, bóng đèn tâm x 41,5
        var hint = RGL.button(root, hw, hh, function () { self.close(function () { host.openGuide(); }); });
        hint.setPosition((F.x(23) + F.x(361)) / 2, hy);
        hint._face.addChild(RGL.s9("hint_pill", hw, hh, hh / 101 * 0.97), 0);
        // add_B: viên tô cam-hồng (hint_pill vẽ lại 08/12), chữ sans đậm màu kem, hoa ~9,5 px, bắt đầu cách mép trái 43 px
        var ht = RGL.text("How to import games? Watch the quick guide.", RGL.F.BOLD, F.s(9.5) / RGL.CAP[RGL.F.BOLD], cc.color(255, 240, 215),
            { ax: 0, maxW: hw - F.s(43) - F.s(10), shadow: true });
        ht.setPosition(-hw / 2 + F.s(43), 0);
        hint._face.addChild(ht, 1);
        this._syncWifi(IOSLibrary.wifiState());
        RGL.reveal(this._cards.files, 0.12, 0.7);
        RGL.reveal(this._cards.wifi, 0.17, 0.7);
        RGL.reveal(this._cards.paste, 0.22, 0.7);
        RGL.reveal(this._cards.free, 0.27, 0.7);
    },

    _card: function (root, F, d, cw, chh) {
        var self = this, hit = RGL.button(root, cw, chh, d.tap, 0);
        hit.setPosition(F.x(d.cx), F.b(d.cy));
        hit._face.addChild(RGL.s9("option_card", cw, chh, Math.min(1, F.s(26) / 64) * 1.6), 0);
        var top = chh / 2;
        var ic = RGL.fit(d.icon, F.s(d.iw), null);
        var isz = ic.getContentSize(), ih = isz.height * ic.getScale(), maxIh = F.s(52);
        if (ih > maxIh) {
            ic.setScale(ic.getScale() * maxIh / ih);
            ih = maxIh;
        }
        ic.setPosition(d.id === "wifi" ? -F.s(8) : 0, top - F.s(36));   // wifi: lùi trái nhường chỗ công tắc
        hit._face.addChild(ic, 1);
        var t = RGL.text(d.title, RGL.F.PIX, F.s(11) / RGL.CAP[RGL.F.PIX], RGL.C.WHITE, { maxW: cw - F.s(14), shadow: true });
        t.setPosition(0, top - F.s(81));
        hit._face.addChild(t, 2);
        var dn = new cc.Node();
        hit._face.addChild(dn, 2);
        RGL.lines(dn, d.desc, RGL.F.BODY, F.s(8.6) / RGL.CAP[RGL.F.BODY], RGL.C.LILAC, 0, top - F.s(98), F.s(15), cw - F.s(14));
        hit._desc = dn;
        hit._def = d;
        this._cards[d.id] = hit;
        if (d.id === "wifi") {
            // công tắc nằm TRONG lòng ô, cách viền phải 13 px, viền trên 25 px (anh 09/12 "ô wifi cần gạt bị đè")
            var tw = F.s(36);
            var tg = RGL.button(hit._face, tw, tw * 0.5, function () { self._toggleWifi(); }, 10);
            tg.setPosition(cw / 2 - F.s(13) - tw / 2, top - F.s(25));
            var on = RGL.fit("toggle_on", tw, null), off = RGL.fit("toggle_off", tw, null);
            tg._face.addChild(on);
            tg._face.addChild(off);
            this._tgOn = on;
            this._tgOff = off;
        }
        return hit;
    },

    _toggleWifi: function () {
        var st = IOSLibrary.wifiState();
        if (st.on) IOSLibrary.wifiStop();
        else IOSLibrary.wifiStart();
        this._syncWifi(IOSLibrary.wifiState());
    },

    /** Bật: mô tả thay bằng địa chỉ http://ip:port TO, vàng (gõ trên máy tính). */
    _syncWifi: function (st) {
        st = st || {};
        var c = this._cards.wifi, F = this._F;
        if (!c) return;
        this._tgOn.setVisible(!!st.on);
        this._tgOff.setVisible(!st.on);
        c._desc.removeAllChildren();
        var top = F.s(128) / 2, cw = F.s(160);
        if (st.on && st.url) {
            var u = RGL.text(String(st.url).replace(/^http:\/\//, ""), RGL.F.BOLD, F.s(10.5) / 0.7, RGL.C.YELLOW,
                { maxW: cw - F.s(12), shadow: true });
            u.setPosition(0, top - F.s(99));
            c._desc.addChild(u);
            // dòng phụ ngắn, cùng cỡ chữ mô tả các ô khác, chừa lề 2 bên (anh 09/12 "dòng text dưới dài đè ra 2 bên")
            var s = RGL.text("Open in a computer browser", RGL.F.BODY, F.s(8.2) / RGL.CAP[RGL.F.BODY], RGL.C.LILAC,
                { maxW: cw - F.s(30) });
            s.setPosition(0, top - F.s(115));
            c._desc.addChild(s);
            this._url = st.url;
        } else if (st.on && st.error === "nowifi") {
            // đang nghe nhưng chưa có mạng nội bộ: chỉ cách (máy chủ tự hiện địa chỉ khi máy tính bắt vào hotspot)
            RGL.lines(c._desc, "Join Wi-Fi, or turn on Personal Hotspot and connect your computer to it.", RGL.F.BODY,
                F.s(8) / RGL.CAP[RGL.F.BODY], RGL.C.YELLOW, 0, top - F.s(95), F.s(13), cw - F.s(14), { maxLines: 3 });
        } else if (st.error) {
            RGL.lines(c._desc, String(st.error), RGL.F.BODY, F.s(8) / RGL.CAP[RGL.F.BODY], RGL.C.RED, 0, top - F.s(98), F.s(14), cw - F.s(14), { maxLines: 2 });
        } else {
            RGL.lines(c._desc, c._def.desc, RGL.F.BODY, F.s(8.6) / RGL.CAP[RGL.F.BODY], RGL.C.LILAC, 0, top - F.s(98), F.s(15), cw - F.s(14));
        }
        RGL.cascade(c);
    },

    _onNative: function (ev, d) {
        if (ev === "wifi") this._syncWifi(d);
        if (ev === "wifi" && d.received && d.received.length) this._host.toast("Received " + d.received.join(", "));
    }
});

/* ======================================================================================================================
 * HƯỚNG DẪN 3 BƯỚC (khuôn sc2: thẻ khung hồng, Step x of 3, hình, tiêu đề, mô tả, chấm trang, NEXT / DONE, ô banner)
 * ==================================================================================================================== */
var RGLGuideScreen = RGLOverlay.extend({
    STEPS: [
        { img: "tut_step1", title: "Add Games", body: "Tap ADD GAMES in your library to start importing your own game files." },
        { img: "tut_step2", title: "Import & Play", body: "Open ADD GAMES, choose Import From Files or Wi-Fi Transfer, then tap a game to play.",
          lines: ["Open ADD GAMES, choose", "Import From Files or", "Wi-Fi Transfer, then tap", "a game to play."] },   // ngắt như sc2
        { img: "tut_step3", title: "Your Library", body: "Hold a game to play saves, change its cover, rename it or add it to favorites." }
    ],
    ctor: function (host) {
        // Anh chốt 08/12: màn hướng dẫn KHÔNG có banner (luật cũ "màn hướng dẫn không banner") -> bỏ ô lót Ad, ẩn banner khi
        // vào. Thư viện vốn không banner (banner chỉ trong bàn chơi) nên rời màn không phải bật lại gì.
        this._super(host, "screen", {});
        if (typeof MyGameAds !== "undefined" && MyGameAds.hideBanner && !RGL.webMock()) {
            try { MyGameAds.hideBanner(); } catch (e) { /* bỏ */ }
        }
        var F = RGL.frame(RGL.FR.SC), root = this.body(), self = this;
        this._F = F;
        this._step = 0;
        RGL.screenBar(this, "How to Import Games");
        // khuôn sc2 (px): tấm 232..845, ô Ad 860..929. Không banner: tấm kéo xuống tới đáy ô Ad cũ (929 = đáy vùng an toàn),
        // mọi món trong tấm giữ đúng khoảng cách khuôn tới đáy tấm (dời xuống 84 px), Step giữ neo đỉnh; chỗ nhả ra cho hình.
        var bottom = F.b(929);
        var top = F.t(232);
        this._panelTop = top;
        this._panelBot = bottom;
        var pw = F.x(362) - F.x(22), ph = top - bottom;
        var panel = RGL.s9("guide_panel", pw, ph, 1.0);
        panel.setPosition(F.W / 2, (top + bottom) / 2);
        root.addChild(panel, 1);
        this._content = new cc.Node();
        root.addChild(this._content, 2);
        var nb = RGL.button(root, F.s(300), F.s(50), function () { self._next(); }, 6);
        this._nextBtn = nb;
        this._pw = pw;
        // bố cục chung 3 bước theo bước nhiều dòng nhất -> hình cùng cỡ ở mọi bước
        this._bodySize = F.s(14.5) / RGL.CAP[RGL.F.BODY];       // sc2: hoa 15 px
        this._bodyW = Math.min(pw - F.s(40), F.s(268));          // cột chữ ~260 px -> dòng cân, không mồ côi
        this._maxLines = 1;
        for (var si = 0; si < this.STEPS.length; si++) {
            this._maxLines = Math.max(this._maxLines, RGL.wrap(this.STEPS[si].body, RGL.F.BODY, this._bodySize, this._bodyW).length);
        }
        this._show(0);
    },

    _show: function (i) {
        var F = this._F, c = this._content, top = this._panelTop, bot = this._panelBot, W = F.W, st = this.STEPS[i];
        this._step = i;
        c.removeAllChildren();
        // khuôn sc2 (px, tấm 232..845): step pill 262, hình 290..505 (cao 215), tiêu đề 555, thân 607 (dòng 26, 4 dòng),
        // chấm 733, NEXT 791,5. Vòng 5: mọi món theo khuôn — Step neo đỉnh tấm, tiêu đề / thân / chấm / NEXT neo đáy tấm;
        // CHỈ hình minh hoạ (+ 2 khe quanh nó) co đều lấp chỗ thiếu giữa đáy Step (279,5) và đỉnh chữ tiêu đề (542).
        var sp = F.s(115), sh = F.s(35);
        var pill = RGL.s9("step_pill", sp, sh, sh / 87);
        pill.setPosition(F.x(292.5), top - F.s(262 - 232));
        c.addChild(pill, 1);
        var pt = RGL.text("Step " + (i + 1) + " of 3", RGL.F.BOLD, F.s(10) / 0.7, RGL.C.WHITE, { maxW: sp - F.s(14) });
        pt.setPosition(F.x(292.5), top - F.s(262 - 232));
        c.addChild(pt, 2);
        var nextY = bot + F.s(845 - 797), dotsY = bot + F.s(845 - 733);   // sc2: NEXT 767..827 (rộng 40..342), chấm 733
        var bodySize = this._bodySize, pitch = F.s(26), bodyW = this._bodyW;
        var lines = st.lines || RGL.wrap(st.body, RGL.F.BODY, bodySize, bodyW);
        for (var li = 0; st.lines && li < lines.length; li++) if (RGL.measure(lines[li], RGL.F.BODY, bodySize) > bodyW) lines = RGL.wrap(st.body, RGL.F.BODY, bodySize, bodyW);
        var blockTop = bot + F.s(845 - 607);                           // dòng đầu khối 4 dòng (khuôn)
        var bodyTop = blockTop - (this._maxLines - lines.length) * pitch / 2;
        var titleY = bot + F.s(845 - 555);
        var slotTop = top - F.s(279.5 - 232), slotBot = titleY + F.s(13);   // đáy Step -> đỉnh chữ hoa tiêu đề
        var gImg = Math.max(0.4, Math.min(1, (slotTop - slotBot) / F.s(542 - 279.5)));
        var img = RGL.sprite(st.img), isz = img.getContentSize();
        var k = Math.min(F.s(215) / 402, (this._pw - F.s(40)) / isz.width) * gImg;
        img.setScale(k);
        // tâm hình: khuôn 397,5 trong khe 279,5..542 (tỉ lệ 0,449 từ trên) — giữ đúng tỉ lệ đó khi co
        img.setPosition(W / 2, slotTop - (slotTop - slotBot) * ((397.5 - 279.5) / (542 - 279.5)));
        c.addChild(img, 1);
        this._imgH = isz.height * k;
        this._imgScale = gImg;
        if (!this._logged) {
            this._logged = true;
            RGL.log("huong dan (khong banner): tam + chu + cham + NEXT 100 % khuon; hinh minh hoa co " + Math.round(gImg * 100) + " %");
        }
        var t = RGL.text(st.title, RGL.F.PIX, F.s(26) / RGL.CAP[RGL.F.PIX], RGL.C.YELLOW, { maxW: this._pw - F.s(30), shadow: true, shadowDy: 5 });
        t.setPosition(W / 2, titleY);
        c.addChild(t, 2);
        RGL.lines(c, st.body, RGL.F.BODY, bodySize, RGL.C.WHITE, W / 2, bodyTop, pitch, bodyW, { lines: lines });
        for (var d = 0; d < 3; d++) {
            var dot = RGL.fit(d === i ? "dot_on" : "dot_off", d === i ? F.s(18) : F.s(16), null);   // sc2: chấm 16, chấm sáng 18
            dot.setPosition(W / 2 + (d - 1) * F.s(31.5), dotsY);
            c.addChild(dot, 2);
        }
        var nb = this._nextBtn, bh = F.s(302) * 146 / 717;       // NEXT / DONE cùng chiều cao (sc2: rộng 302)
        nb._face.removeAllChildren();
        nb._face.addChild(i < 2 ? RGL.fit("btn_next", F.s(302), null) : RGL.fit("btn_done", null, bh * 148 / 146));
        nb.setPosition(W / 2, nextY);
        RGL.cascade(c);
        img.setOpacity(0);
        img.runAction(cc.fadeIn(0.2));
    },

    _next: function () {
        if (this._step < 2) this._show(this._step + 1);
        else this.close();
    }
});

/* ======================================================================================================================
 * FREE GAMES (khuôn sc3: dòng giới thiệu, danh sách thẻ row_free: bìa, tên, chip hệ, PLAY; nút Credits & licenses)
 * ==================================================================================================================== */
/**
 * Trang "Favorite Games" (mockup Codex anh duyệt 09/12): nằm sát BÊN PHẢI Thư viện. Mở = cả Thư viện (host) lướt -W, trang này
 * đặt ở +W trong host nên trôi vào cùng nhịp như 2 trang cạnh nhau; đóng = lướt ngược. Chỉ bấm nút, không vuốt.
 * Thẻ / chip dùng lại đúng hàm của Thư viện (cùng khuôn lib_B). Hết yêu thích -> robot ôm tim + BROWSE ALL GAMES.
 */
var RGLFavScreen = RGLOverlay.extend({
    ctor: function (host) {
        this._super(host, "page");
        var F = host._F, root = this.body(), W = F.W;
        this._F = F;
        this._purge = host._purge;
        this._chip = "all";
        this._L = { chipDy: 378.5 - 252 };           // hàng chip ngay dưới thanh tiêu đề
        RGL.background(root);
        RGL.screenBar(this, "Favorite Games");
        var t = this._barTitle, ht = RGL.fit("heart_full", F.s(22), null);   // chữ + tim thành một cụm giữa vùng tiêu đề
        t.setPositionX(t.getPositionX() - F.s(15));
        ht.setPosition(t.getPositionX() + t._w / 2 + F.s(17), t.getPositionY() + F.s(1));
        root.addChild(ht, 3);
        RGL.breathe(ht, 1.08, 1.4, 0);
        this._buildChips(root, F);
        var top = F.t(290);
        this._gridTop = top;
        this._gridFoot = F.ins.bottom + F.s(16);
        var sc = new RGLScroller(W, top);
        sc.setPosition(0, 0);
        root.addChild(sc, 2);
        this._scroller = sc;
        this._empty = new cc.Node();
        root.addChild(this._empty, 2);
        this.render(true);
    },

    _chipIndex: IOSLibraryGui.prototype._chipIndex,
    _buildChips: IOSLibraryGui.prototype._buildChips,
    _syncChips: IOSLibraryGui.prototype._syncChips,
    _card: IOSLibraryGui.prototype._card,

    selectChip: function (id) {
        if (this._chip === id) return;
        this._chip = id;
        this._syncChips(true);
        this.render(true);
    },

    _list: function () {
        var all = this._host._data.games, out = [], idx = this._chipIndex(this._chip);
        var sys = idx ? RGL.CHIPS[idx - 1].systems : null;
        this._favTotal = 0;
        for (var i = 0; i < all.length; i++) {
            if (!all[i].favorite) continue;
            this._favTotal++;
            if (sys && sys.indexOf(all[i].system) < 0) continue;
            out.push(all[i]);
        }
        out.sort(function (a, b) {
            var pa = +a.playedMs || 0, pb = +b.playedMs || 0;
            if (pa !== pb) return pb - pa;
            return (+b.addedMs || 0) - (+a.addedMs || 0);
        });
        return out;
    },

    render: function (anim) {
        if (this._closing) return;
        var F = this._F, sc = this._scroller, host = this._host, self = this, list = this._list();
        sc.clear(!anim);                                // dựng lại (bỏ tim / đổi tên / xoá) giữ chỗ đang xem
        this._empty.removeAllChildren();
        sc.setVisible(list.length > 0);
        if (!list.length) { this._buildEmpty(anim); return; }
        var cw = F.s(161), ch = F.s(121), pitch = F.s(135.5), padTop = F.s(5), cols = [F.x(107.5), F.x(282.5)];
        for (var i = 0; i < list.length; i++) {
            var r = Math.floor(i / 2), cx = cols[i % 2], cy = -padTop - ch / 2 - r * pitch;
            var card = this._card(list[i], cw, ch, 1);
            card.setPosition(cx, cy);
            card._pressBase = 1;
            sc.content().addChild(card, 1);
            (function (g, node, x, y) {
                sc.addItem(cc.rect(x - cw / 2, y - ch / 2, cw, ch), {
                    node: node,
                    tap: function (p) {
                        var hp = node._heartRect;
                        if (hp && cc.rectContainsPoint(hp, cc.p(p.x - x, p.y - y))) {
                            // bỏ tim: tim co lại, thẻ thu nhỏ rồi rời trang
                            host._toggleFav(g, node);
                            node.runAction(cc.sequence(cc.delayTime(0.3), cc.scaleTo(0.16, 0).easing(cc.easeSineIn()),
                                cc.callFunc(function () { self.render(false); })));
                        } else host._play(g);
                    },
                    long: function () { host.openGameMenu(g); }
                });
            })(list[i], card, cx, cy);
            if (anim && r < 4) RGL.reveal(card, 0.2 + i * 0.06, 0.55);
        }
        var rows = Math.ceil(list.length / 2);
        sc.setContentHeight(padTop + (rows - 1) * pitch + ch + this._gridFoot);
    },

    /** Chưa có yêu thích (mockup phải): robot ôm tim + "NO FAVORITES YET" + 2 dòng + BROWSE ALL GAMES (về Thư viện). */
    _buildEmpty: function (anim) {
        var F = this._F, e = this._empty, W = F.W, self = this;
        var none = !this._favTotal;
        var midY = (this._gridTop + this._gridFoot) / 2;
        var rh = Math.min(F.s(210), (this._gridTop - this._gridFoot) * 0.42);
        var ry = midY + F.s(72);
        var robot = RGL.fit("robot_fav", null, rh);
        robot.setPosition(W / 2, ry);
        e.addChild(robot, 1);
        var ty = ry - rh / 2 - F.s(26);
        var t = RGL.text(none ? "No favorites yet" : "No favorites here", RGL.F.PIX, F.s(19) / RGL.CAP[RGL.F.PIX], RGL.C.YELLOW,
            { shadow: true, shadowDy: 4, maxW: W - F.s(40) });
        t.setPosition(W / 2, ty);
        e.addChild(t, 2);
        var body = none ? "Tap the heart on any game\nto save it here." : "Pick another system, or tap the heart\non a game in your library.";
        RGL.lines(e, body, RGL.F.BODY, F.s(12) / RGL.CAP[RGL.F.BODY], RGL.C.WHITE, W / 2, ty - F.s(34), F.s(20), W - F.s(50));
        var bw = Math.min(W - F.s(70), F.s(280));
        var btn = RGL.imageButton(e, "btn_browse_all", bw, null, function () { self.close(); });
        btn.setPosition(W / 2, ty - F.s(34) - F.s(20) - F.s(52));
        if (anim) {
            RGL.reveal(robot, 0.25, 0.6);
            RGL.reveal(btn, 0.4, 0.6);
        }
    },

    onEnter: function () {
        cc.Layer.prototype.onEnter.call(this);
        var host = this._host, W = cc.winSize.width;
        this.setPosition(W, 0);
        host.stopActionByTag(77);
        var a = cc.moveTo(0.34, -W, 0).easing(cc.easeSineInOut());
        a.setTag(77);
        host.runAction(a);
    },

    close: function (cb) {
        if (this._closing) return;
        this._closing = true;
        var self = this, host = this._host;
        host.stopActionByTag(77);
        var a = cc.sequence(cc.moveTo(0.3, 0, 0).easing(cc.easeSineInOut()), cc.callFunc(function () {
            host._favPage = null;
            host._overlayClosed(self);
            self.removeFromParent();
            host._renderGrid(false, true);           // tim vừa bỏ trong trang này -> Thư viện vẽ lại tim (giữ chỗ đang xem)
            if (cb) cb();
        }));
        a.setTag(77);
        host.runAction(a);
    }
});

var RGLFreeScreen = RGLOverlay.extend({
    ctor: function (host) {
        this._super(host, "screen");
        var F = RGL.frame(RGL.FR.SC), root = this.body(), self = this, W = F.W;
        this._F = F;
        RGL.screenBar(this, "Free Games", null, 21);
        RGL.lines(root, "Free homebrew games, made by\nindie developers.", RGL.F.BODY, F.s(10.3) / RGL.CAP[RGL.F.BODY],
            RGL.C.WHITE, W / 2, F.t(230.5), F.s(21), W - 80);
        var cr = RGL.imageButton(root, "btn_credits", F.x(357) - F.x(27), null, function () {
            self.close(function () { host.openCredits(); });
        });
        cr.setPosition(W / 2, F.b(892.5));
        var top = F.t(272), bottom = F.b(856);
        var sc = new RGLScroller(W, top - bottom);
        sc.setPosition(0, bottom);
        root.addChild(sc, 2);
        var list = IOSLibrary.freeGames(), rw = F.x(360) - F.x(22), rh = F.s(80), pitch = F.s(92);
        for (var i = 0; i < list.length; i++) {
            var cy = -F.s(6) - rh / 2 - i * pitch;
            var row = this._row(list[i], rw, rh);
            row.setPosition(W / 2, cy);
            row._pressBase = 1;
            sc.content().addChild(row);
            (function (g, node, y) {
                sc.addItem(cc.rect(W / 2 - rw / 2, y - rh / 2, rw, rh), {
                    node: node,
                    tap: function () { self._playFree(g, node); }
                });
            })(list[i], row, cy);
            if (i < 7) RGL.reveal(row, 0.1 + i * 0.05, 0.7);
        }
        sc.setContentHeight(F.s(6) + list.length * pitch + F.s(6));
        if (!list.length) {
            var t = RGL.text("Free games are not available in this build.", RGL.F.BODY, F.s(11) / 0.7275, RGL.C.SOFT, { maxW: W - 120 });
            t.setPosition(W / 2, (top + bottom) / 2);
            root.addChild(t, 3);
        }
    },

    _row: function (g, rw, rh) {
        var F = this._F, node = new cc.Node(), left = -rw / 2;
        node.setCascadeOpacityEnabled(true);
        node.addChild(RGL.s9("row_free", rw, rh, Math.min(1, rh / 135) * 1.0), 0);
        var cvw = F.s(100), cvh = F.s(67);
        var cov = RGL.cover(g.cover, g.system, cvw, cvh);
        cov.setPosition(left + F.s(8) + cvw / 2, 0);
        node.addChild(cov, 1);
        var nx = left + F.s(126);
        // tên chữ điểm ảnh như sc3 (hoa 13 px khuôn); tên dài thu lại cho vừa cột
        var name = RGL.line(g.name || g.id, RGL.F.PIX, F.s(13) / RGL.CAP[RGL.F.PIX], F.s(9.5) / RGL.CAP[RGL.F.PIX], RGL.C.WHITE,
            rw / 2 - F.s(10) - F.s(67) - F.s(6) - nx, { ax: 0, shadow: true });
        name.setPosition(nx, F.s(14.5));
        node.addChild(name, 2);
        var lab = RGL.SYS_LABEL[g.system] || String(g.system || "").toUpperCase(), ts = F.s(8.5) / 0.7;
        var tw = Math.max(F.s(38), RGL.measure(lab, RGL.F.BOLD, ts) + F.s(12)), th = F.s(17);
        var tag = RGL.s9("tag_pill", tw, th, th / 82);
        tag.setPosition(nx + tw / 2, -F.s(12.5));
        node.addChild(tag, 2);
        var tt = RGL.text(lab, RGL.F.BOLD, ts, RGL.C.INK);
        tt.setPosition(nx + tw / 2, -F.s(12));
        node.addChild(tt, 3);
        if (g.year) {
            var yr = RGL.text(String(g.year), RGL.F.BODY, F.s(8) / RGL.CAP[RGL.F.BODY], RGL.C.DIM, { ax: 0 });
            yr.setPosition(nx + tw + F.s(8), -F.s(12));
            node.addChild(yr, 2);
        }
        var play = RGL.fit("btn_play", F.s(67), null);
        play.setPosition(rw / 2 - F.s(10) - F.s(33.5), 0);
        node.addChild(play, 2);
        node._play = play;
        return node;
    },

    _playFree: function (g, node) {
        RGL.log("playFree " + g.id);
        if (node && node._play) {
            var p = node._play, b = p._b || p.getScale();
            p._b = b;
            p.runAction(cc.sequence(cc.scaleTo(0.08, b * 0.9), cc.scaleTo(0.16, b).easing(cc.easeBackOut())));
        }
        var host = this._host;
        RGL.openAdThen(function () { if (!IOSLibrary.playFree(g.id)) host.toast("Couldn't open " + (g.name || "this game") + "."); });
    }
});

/* ======================================================================================================================
 * CREDITS & LICENSES (không có khuôn riêng: dựng theo bộ khung sc3) — mỗi game: tên, tác giả, năm, giấy phép, link mã
 * nguồn (bấm mở trình duyệt), ghi công bìa, "View license" mở toàn văn LICENSE (licenseText từ native).
 * ==================================================================================================================== */
var RGLCreditsScreen = RGLOverlay.extend({
    ctor: function (host) {
        this._super(host, "screen");
        var F = RGL.frame(RGL.FR.SC), root = this.body(), self = this, W = F.W;
        this._F = F;
        RGL.screenBar(this, "Credits & Licenses");
        var top = F.t(222), bottom = F.ins.bottom + F.s(10);
        var sc = new RGLScroller(W, top - bottom);
        sc.setPosition(0, bottom);
        root.addChild(sc, 2);
        var c = sc.content(), y = -F.s(8), list = IOSLibrary.freeGames(), x0 = F.x(30), mw = F.x(354) - x0;
        var intro = RGL.wrap("Free Games are homebrew games shared by their authors under open licenses. Thank you!", RGL.F.BODY, F.s(9.5) / 0.7275, mw);
        y -= F.s(8);
        RGL.lines(c, "", RGL.F.BODY, F.s(9.5) / 0.7275, RGL.C.SOFT, x0, y, F.s(17), mw, { lines: intro, ax: 0 });
        y -= intro.length * F.s(17) + F.s(16);
        for (var i = 0; i < list.length; i++) y = this._entry(sc, c, list[i], x0, mw, y);
        // Lõi giả lập (anh 10/12: ghi công + giấy phép + link mã nguồn các core gói kèm — nghĩa vụ GPL / MPL, App Review 5.2.1)
        y -= F.s(14);
        var hd = RGL.text("Emulator Cores", RGL.F.PIX, F.s(15) / RGL.CAP[RGL.F.PIX], RGL.C.YELLOW, { ax: 0, shadow: true });
        hd.setPosition(x0, y);
        c.addChild(hd, 2);
        y -= F.s(22);
        var ci = RGL.wrap("Retro Console plays games with these open-source emulator cores. Thank you to their authors!",
            RGL.F.BODY, F.s(9.5) / 0.7275, mw);
        RGL.lines(c, "", RGL.F.BODY, F.s(9.5) / 0.7275, RGL.C.SOFT, x0, y, F.s(17), mw, { lines: ci, ax: 0 });
        y -= ci.length * F.s(17) + F.s(16);
        for (i = 0; i < RGL.CORES.length; i++) y = this._entry(sc, c, RGL.CORES[i], x0, mw, y);
        sc.setContentHeight(-y + F.s(30));
    },

    _entry: function (sc, c, g, x0, mw, y) {
        var F = this._F, self = this, small = F.s(9) / 0.7275, pitch = F.s(16);
        var cardTop = y;
        y -= F.s(18);
        var name = RGL.text(g.name || g.id, RGL.F.PIX, F.s(13) / RGL.CAP[RGL.F.PIX], RGL.C.YELLOW, { ax: 0, maxW: mw - F.s(20), shadow: true });
        name.setPosition(x0 + F.s(10), y);
        c.addChild(name, 2);
        y -= F.s(22);
        var meta = [];
        if (g.author) meta.push("by " + g.author);
        if (g.year) meta.push(String(g.year));
        meta.push(g.systemsText || RGL.SYS_LABEL[g.system] || String(g.system || "").toUpperCase());
        var n = RGL.lines(c, meta.join(" · "), RGL.F.BODY, small, RGL.C.WHITE, x0 + F.s(10), y, pitch, mw - F.s(20), { ax: 0 });
        y -= n * pitch + F.s(2);
        if (g.license) {
            n = RGL.lines(c, "License: " + g.license, RGL.F.BODY, small, RGL.C.LILAC, x0 + F.s(10), y, pitch, mw - F.s(20), { ax: 0 });
            y -= n * pitch + F.s(2);
        }
        if (g.coverCredit) {
            n = RGL.lines(c, "Cover: " + g.coverCredit, RGL.F.BODY, small, RGL.C.DIM, x0 + F.s(10), y, pitch, mw - F.s(20), { ax: 0 });
            y -= n * pitch + F.s(2);
        }
        if (g.sourceUrl) {
            var lt = RGL.text("Source code ›", RGL.F.BOLD, small, RGL.C.PINK, { ax: 0 });
            lt.setPosition(x0 + F.s(10), y - F.s(4));
            c.addChild(lt, 2);
            var ly = y - F.s(4);
            sc.addItem(cc.rect(x0, ly - F.s(12), lt._w + F.s(30), F.s(24)), { tap: function () {
                RGL.log("mo " + g.sourceUrl);
                cc.sys.openURL(g.sourceUrl);
            } });
            if (g.licenseText) {
                var vt = RGL.text("View license ›", RGL.F.BOLD, small, RGL.C.YELLOW, { ax: 0 });
                var vx = x0 + F.s(10) + lt._w + F.s(26);
                vt.setPosition(vx, ly);
                c.addChild(vt, 2);
                sc.addItem(cc.rect(vx - F.s(6), ly - F.s(12), vt._w + F.s(20), F.s(24)), { tap: function () {
                    self._host._pushOverlay(new RGLLicenseScreen(self._host, g));
                } });
            }
            y -= F.s(26);
        }
        y -= F.s(8);
        var ch = cardTop - y;
        var fr = RGL.s9("row_free", mw, ch, Math.min(1, F.s(80) / 135));
        fr.setPosition(x0 + mw / 2, cardTop - ch / 2);
        c.addChild(fr, 0);
        return y - F.s(12);
    }
});

/** Lõi giả lập gói trong app (rg_systems.c) — mục "Emulator Cores" của Credits & Licenses. */
RGL.CORES = [
    { name: "FCEUmm", author: "the FCEU / FCEUmm and libretro contributors", systemsText: "NES",
      license: "GNU General Public License v2", sourceUrl: "https://github.com/libretro/libretro-fceumm" },
    { name: "Snes9x", author: "the Snes9x team", systemsText: "SNES",
      license: "Snes9x License", sourceUrl: "https://github.com/libretro/snes9x" },
    { name: "mGBA", author: "Jeffrey Pfau and contributors", systemsText: "GB · GBC · GBA",
      license: "Mozilla Public License 2.0", sourceUrl: "https://github.com/libretro/mgba" },
    { name: "Genesis Plus GX", author: "Charles MacDonald, Eke-Eke and contributors", systemsText: "GENESIS · SMS · GG",
      license: "Genesis Plus GX License", sourceUrl: "https://github.com/libretro/Genesis-Plus-GX" },
    { name: "PCSX-ReARMed", author: "the PCSX team, notaz and contributors", systemsText: "PS1",
      license: "GNU General Public License v2", sourceUrl: "https://github.com/libretro/pcsx_rearmed" },
    { name: "libretro API", author: "the libretro team", systemsText: "core interface",
      license: "MIT License", sourceUrl: "https://github.com/libretro/RetroArch" }
];

/** Toàn văn LICENSE (có thể ~56 KB): ngắt theo ký tự, mỗi khúc 24 dòng một nhãn, chỉ dựng khúc gần khung nhìn. */
var RGLLicenseScreen = RGLOverlay.extend({
    ctor: function (host, g) {
        this._super(host, "screen");
        var F = RGL.frame(RGL.FR.SC), root = this.body(), W = F.W;
        this._F = F;
        RGL.screenBar(this, g.name || "License");
        var top = F.t(222), bottom = F.ins.bottom + F.s(10);
        var sc = new RGLScroller(W, top - bottom);
        sc.setPosition(0, bottom);
        root.addChild(sc, 2);
        this._sc = sc;
        var size = F.s(7.6) / 0.7275, lh = F.s(12.5), cols = 58;
        var raw = String(g.licenseText || "").replace(/\r\n?/g, "\n").split("\n"), lines = [];
        for (var i = 0; i < raw.length; i++) {
            var s = raw[i];
            while (s.length > cols) {
                var cut = s.lastIndexOf(" ", cols);
                if (cut < 20) cut = cols;
                lines.push(s.substring(0, cut));
                s = s.substring(cut).replace(/^\s+/, "");
            }
            lines.push(s);
        }
        this._lines = lines;
        this._lh = lh;
        this._size = size;
        this._chunks = {};
        this._CH = 24;
        sc.setContentHeight(lines.length * lh + F.s(30));
        this.scheduleUpdate();
    },

    update: function () {
        var sc = this._sc, off = sc.offset(), vh = sc._vh, CH = this._CH, lh = this._lh, F = this._F;
        var first = Math.max(0, Math.floor((off - vh) / (CH * lh))), last = Math.floor((off + 2 * vh) / (CH * lh));
        for (var k in this._chunks) {
            if (this._chunks.hasOwnProperty(k) && (k < first || k > last)) {
                this._chunks[k].removeFromParent();
                delete this._chunks[k];
            }
        }
        for (var c = first; c <= last; c++) {
            if (this._chunks[c] || c * CH >= this._lines.length) continue;
            var txt = this._lines.slice(c * CH, (c + 1) * CH).join("\n");
            var q = RGL.Q(), t = new ccui.Text(txt, RGL.fontName(RGL.F.BODY), Math.round(this._size * q));
            t.setTextColor(RGL.C.SOFT);
            t.setScale(1 / q);
            t.setAnchorPoint(0, 1);
            t.setPosition(F.x(30), -F.s(10) - c * CH * lh);
            sc.content().addChild(t);
            this._chunks[c] = t;
        }
    }
});

/* ======================================================================================================================
 * MENU GIỮ LÂU (khuôn sc4: tấm trượt lên, bìa + tên + chip hệ, hàng Play / Favorites / Save Slots / Change Cover (+ Reset
 * Cover) / Rename / Delete)
 * ==================================================================================================================== */
var RGLGameMenu = RGLOverlay.extend({
    ctor: function (host, g) {
        this._super(host, "sheet", { tapOut: true });
        var F = RGL.frame(RGL.FR.SC), root = this.body(), self = this, W = F.W;
        this._F = F;
        this._g = g;
        var rows = [
            { icon: "ic_play", label: "Play", tap: function () { self.close(function () { host._play(g); }); } },
            { icon: "ic_heart", label: g.favorite ? "Remove from Favorites" : "Add to Favorites",
              tap: function () { self.close(function () { host._toggleFav(g, null); host._renderGrid(false, true); }); } },
            { icon: "ic_save", label: "Save Slots", tap: function () { self.close(function () { host._pushOverlay(new RGLSaveSheet(host, g)); }); } },
            { icon: "ic_cover", label: "Change Cover", tap: function () { self.close(function () { IOSLibrary.pickCover(g.id); }); } }
        ];
        // chỉ bìa tự đặt mới có Reset Cover (bìa gói kèm của Free Game thì không; customCover thiếu = bản native cũ -> theo g.cover)
        if (g.cover && g.customCover !== false) rows.push({ icon: "ic_cover", label: "Reset Cover", tap: function () { self.close(function () { IOSLibrary.resetCover(g.id); }); } });
        rows.push({ icon: "ic_rename", label: "Rename", tap: function () { self.close(function () { host._pushOverlay(new RGLRenameSheet(host, g)); }); } });
        rows.push({ icon: "ic_delete", label: "Delete", danger: true, tap: function () { self.close(function () { host._pushOverlay(new RGLDeleteSheet(host, g)); }); } });
        var pitch = F.s(55.5), extra = (rows.length - 6) * pitch;
        var top = F.b(458) + extra;
        // sc4 (đo điểm ảnh): viền trên tấm 451..453, tay nắm 168..217 x 464..471. Nội dung vẫn neo theo `top` (mốc 458).
        this.panel(top + F.s(458 - 450.9), F.s(49) / 118);   // tay nắm rộng 49 px khuôn, tâm 467,5 = đỉnh ảnh 450,9 + 40 k
        // đầu tấm: bìa + tên + chip hệ
        var hy = top - F.s(523.5 - 458);
        var cw = F.s(125), chh = F.s(73);
        // khung bìa trong suốt cover_frame_small (viền 17 px ảnh) đè lên mép bìa; viền ~3 px khuôn -> k = 10 / 17
        var fk = 10 / 17;
        var cov = RGL.cover(g.cover, g.system, cw, chh,
            { mask: "cover_frame_small_mask", mw: cw + 20, mh: chh + 20, k: fk, caps: RGL.NINE.cover_frame_small,
              iw: cw + 20, ih: chh + 20 });
        cov.setPosition(F.x(102.5), hy);
        root.addChild(cov, 1);
        var fr = RGL.s9("cover_frame_small", cw + 20, chh + 20, fk);
        fr.setPosition(F.x(102.5), hy);
        root.addChild(fr, 2);
        var nm = RGL.line(g.name || g.id, RGL.F.PIX, F.s(17) / RGL.CAP[RGL.F.PIX], F.s(11) / RGL.CAP[RGL.F.PIX], RGL.C.YELLOW,
            F.x(352) - F.x(183), { ax: 0, shadow: true });
        nm.setPosition(F.x(183), top - F.s(502 - 458));
        root.addChild(nm, 2);
        var lab = RGL.SYS_LABEL[g.system] || String(g.system || "").toUpperCase(), ts = F.s(11) / 0.7;
        var tw = Math.max(F.s(57), RGL.measure(lab, RGL.F.BOLD, ts) + F.s(16)), th = F.s(28);   // sc4: chip 184..241 x 527..555
        var tag = RGL.s9("tag_pill", tw, th, th / 82);
        tag.setPosition(F.x(184) + tw / 2, top - F.s(541 - 458));
        root.addChild(tag, 2);
        var tt = RGL.text(lab, RGL.F.BOLD, ts, RGL.C.INK);
        tt.setPosition(F.x(184) + tw / 2, top - F.s(540.5 - 458));
        root.addChild(tt, 3);
        // sc4 (đo điểm ảnh): khung hàng 34..353 -> ảnh 9-slice 31..356 (viền ảnh ~3 px trong suốt)
        var rw = F.x(356) - F.x(31), rh = F.s(47);
        for (var i = 0; i < rows.length; i++) {
            var r = rows[i], y = top - F.s(601.5 - 458) - i * pitch;
            var hit = RGL.button(root, rw, rh, r.tap, 2);
            hit.setPosition((F.x(31) + F.x(356)) / 2, y);
            hit._face.addChild(RGL.s9(r.danger ? "menu_row_danger" : "menu_row", rw, rh, rh / 103 * 0.97), 0);
            var ic = RGL.fit(r.icon, null, F.s(27));
            if (ic.getContentSize().width * ic.getScale() > F.s(33)) ic.setScale(F.s(33) / ic.getContentSize().width);
            ic.setPosition(-rw / 2 + F.s(72 - 31), 0);                // sc4: tâm icon x ~62 (ảnh icon lệch trái ~3 px)
            hit._face.addChild(ic, 1);
            // chữ hàng: điểm ảnh nửa đậm như sc4 (hoa 12,5 px khuôn)
            var lt = RGL.text(r.label, RGL.F.BOLD, F.s(12.5) / RGL.CAP[RGL.F.BOLD], r.danger ? RGL.C.RED : RGL.C.WHITE, { ax: 0, maxW: rw - F.s(115 - 30) - F.s(40) });   // khuôn sc4: chữ sans đậm
            lt.setPosition(-rw / 2 + F.s(116 - 31), 0);
            hit._face.addChild(lt, 1);
            RGL.reveal(hit, 0.12 + i * 0.04, 0.8);
        }
    }
});

/** Ô lưu: chỉ có ô lưu tự động (slot 0) — có thì ảnh + giờ, bấm = libPlaySlot(id, 0); không có "No saves yet". */
var RGLSaveSheet = RGLOverlay.extend({
    ctor: function (host, g) {
        this._super(host, "sheet", { tapOut: true });
        var F = RGL.frame(RGL.FR.SC), root = this.body(), self = this, W = F.W;
        var info = IOSLibrary.saveSlots(g.id), slots = (info && info.slots) || [];
        var top = F.s(250) + F.ins.bottom;
        this.panel(top, F.s(49) / 118);                        // tay nắm + nắp như menu giữ lâu (sc4)
        var t = RGL.text("Save Slots", RGL.F.PIX, F.s(17) / RGL.CAP[RGL.F.PIX], RGL.C.YELLOW, { shadow: true });
        t.setPosition(W / 2, top - F.s(45));
        root.addChild(t, 2);
        var rw = F.x(352) - F.x(30), rh = F.s(70), y = top - F.s(120);
        if (info && info.supported === false) {
            var na = RGL.text("Save slots are not available for this game.", RGL.F.BODY, F.s(11) / 0.7275, RGL.C.SOFT, { maxW: rw });
            na.setPosition(W / 2, y);
            root.addChild(na, 2);
            return;
        }
        if (!slots.length) {
            var ns = RGL.text("No saves yet", RGL.F.BOLD, F.s(13) / 0.7, RGL.C.WHITE, {});
            ns.setPosition(W / 2, y + F.s(8));
            root.addChild(ns, 2);
            var hs = RGL.text("Play the game and exit to create an auto save.", RGL.F.BODY, F.s(9.5) / 0.7275, RGL.C.LILAC, { maxW: rw });
            hs.setPosition(W / 2, y - F.s(16));
            root.addChild(hs, 2);
            return;
        }
        for (var i = 0; i < slots.length; i++) {
            var s = slots[i];
            (function (s, yy) {
                var hit = RGL.button(root, rw, rh, function () {
                    self.close(function () {
                        RGL.openAdThen(function () { if (!IOSLibrary.playSlot(g.id, s.slot | 0)) host.toast("Couldn't load this save."); });
                    });
                }, 2);
                hit.setPosition(W / 2, yy);
                hit._face.addChild(RGL.s9("menu_row", rw, rh, rh / 103 * 0.97), 0);
                var th = s.thumb ? RGL.image(s.thumb) : null, tx = -rw / 2 + F.s(16);
                if (th) {
                    var tsz = th.getContentSize(), tk = Math.min(F.s(56) / tsz.width, F.s(46) / tsz.height);
                    th.setScale(tk);
                    th.setPosition(tx + tsz.width * tk / 2, 0);
                    hit._face.addChild(th, 1);
                    tx += tsz.width * tk + F.s(12);
                } else {
                    var ic = RGL.fit("ic_save", null, F.s(30));
                    ic.setPosition(tx + F.s(16), 0);
                    hit._face.addChild(ic, 1);
                    tx += F.s(42);
                }
                var lt = RGL.text(s.auto ? "Auto save" : "Slot " + s.slot, RGL.F.BOLD, F.s(12) / 0.7, RGL.C.WHITE, { ax: 0 });
                lt.setPosition(tx, F.s(9));
                hit._face.addChild(lt, 1);
                var when = s.timeMs > 0 ? new Date(+s.timeMs) : null;
                var ws = when ? when.toLocaleDateString() + " " + ("0" + when.getHours()).slice(-2) + ":" + ("0" + when.getMinutes()).slice(-2) : "";
                var wt = RGL.text(ws, RGL.F.BODY, F.s(9) / 0.7275, RGL.C.LILAC, { ax: 0 });
                wt.setPosition(tx, -F.s(11));
                hit._face.addChild(wt, 1);
            })(s, y - i * (rh + F.s(10)));
        }
    }
});

/** Đổi tên: ô nhập (khung row_free + cc.EditBox tự vẽ chữ) + SAVE / CANCEL. */
var RGLRenameSheet = RGLOverlay.extend({
    ctor: function (host, g) {
        this._super(host, "sheet", { tapOut: true });
        var F = RGL.frame(RGL.FR.SC), root = this.body(), self = this, W = F.W;
        var top = F.s(300) + F.ins.bottom;
        this.panel(top, F.s(49) / 118);                        // tay nắm + nắp như menu giữ lâu (sc4)
        var t = RGL.text("Rename", RGL.F.PIX, F.s(17) / RGL.CAP[RGL.F.PIX], RGL.C.YELLOW, { shadow: true });
        t.setPosition(W / 2, top - F.s(45));
        root.addChild(t, 2);
        var bw = F.x(352) - F.x(30), bh = F.s(40), by = top - F.s(105);
        // khung trơn (search_box có kính lúp vẽ sẵn, không hợp ô đổi tên)
        var box = RGL.s9("row_free", bw, bh, bh / 135 * 1.2);
        box.setPosition(W / 2, by);
        root.addChild(box, 1);
        var value = String(g.name || "");
        this._value = value;
        try {
            var S9 = RGL._S9(), ebg = new S9(RGL.path("row_free"));
            ebg.setOpacity(0);                          // nền thật là khung ở trên; chữ do EditBox vẽ
            var eb = new cc.EditBox(cc.size(bw - F.s(30), bh), ebg);
            eb.setPosition(W / 2, by + F.s(1));               // như ô tìm (anh 14/12)
            // MỘT DÒNG (anh 14/12 "text rename khi focus và unfocus đều bị cao"): mặc định ANY = UITextView nhiều dòng, chữ
            // bám ĐỈNH ô cả lúc gõ lẫn lúc bỏ chọn; một dòng = UITextField căn giữa dọc
            if (eb.setInputMode) eb.setInputMode(cc.EDITBOX_INPUT_MODE_SINGLELINE !== undefined ? cc.EDITBOX_INPUT_MODE_SINGLELINE : 6);
            eb.setReturnType && eb.setReturnType(cc.KEYBOARD_RETURNTYPE_DONE);
            // UITextField: không đặt tên font thì nhãn lúc không gõ ra font có chân (Simulator 08/12) -> font hệ thống iOS.
            eb.setFontName && eb.setFontName(RGL.EDIT_FONT);
            eb.setPlaceholderFontName && eb.setPlaceholderFontName(RGL.EDIT_FONT);
            eb.setFontColor && eb.setFontColor(RGL.C.WHITE);
            eb.setFontSize && eb.setFontSize(Math.round(F.s(11) / 0.7));
            eb.setPlaceHolder && eb.setPlaceHolder("Game name");
            eb.setPlaceholderFontColor && eb.setPlaceholderFontColor(RGL.C.DIM);
            eb.setPlaceholderFontSize && eb.setPlaceholderFontSize(Math.round(F.s(11) / 0.7));
            eb.setString(value);
            eb.setMaxLength && eb.setMaxLength(60);
            eb.setDelegate({
                editBoxEditingDidBegin: function () { self._editing = true; },
                editBoxTextChanged: function (sender, text) { self._value = text; },
                editBoxEditingDidEnd: function (sender) {
                    self._value = sender.getString();
                    self._editing = false;
                    self._editEndAt = Date.now();
                },
                editBoxReturn: function (sender) { self._value = sender.getString(); }
            });
            root.addChild(eb, 3);
        } catch (e) {
            // không có EditBox: hiện tên hiện tại (chỉ đọc)
            RGL.log("EditBox loi: " + e);
            var lb = RGL.text(value || "Game name", RGL.F.BOLD, F.s(11) / 0.7, RGL.C.WHITE, { ax: 0, maxW: bw - F.s(40) });
            lb.setPosition(W / 2 - bw / 2 + F.s(20), by);
            root.addChild(lb, 2);
        }
        var cw = F.s(150), chh = F.s(42), yb = top - F.s(170);
        var cancel = RGL.button(root, cw, chh, function () { if (!self.typing()) self.close(); }, 4);
        cancel.setPosition(W / 2 - cw / 2 - F.s(8), yb);
        cancel._face.addChild(RGL.s9("chip_normal", cw, chh, chh / 190), 0);
        var ct = RGL.text("CANCEL", RGL.F.PIX, F.s(13) / RGL.CAP[RGL.F.PIX], RGL.C.WHITE);
        cancel._face.addChild(ct, 1);
        var ok = RGL.button(root, cw, chh, function () {
            if (self.typing()) return;                      // chạm lúc phím mở chỉ đóng phím, chạm lần sau mới lưu
            var v = String(self._value || "").replace(/^\s+|\s+$/g, "");
            if (!v) { host.toast("Name can't be empty."); return; }
            IOSLibrary.rename(g.id, v);
            g.name = v;
            self.close(function () { host.refresh(false); });
        }, 4);
        ok.setPosition(W / 2 + cw / 2 + F.s(8), yb);
        ok._face.addChild(RGL.s9("tag_pill", cw, chh, chh / 82), 0);
        var ot = RGL.text("SAVE", RGL.F.PIX, F.s(13) / RGL.CAP[RGL.F.PIX], RGL.C.INK);
        ok._face.addChild(ot, 1);
    }
});

/** Xác nhận xoá: hàng Delete (menu_row_danger) + Cancel. */
var RGLDeleteSheet = RGLOverlay.extend({
    ctor: function (host, g) {
        this._super(host, "sheet", { tapOut: true });
        var F = RGL.frame(RGL.FR.SC), root = this.body(), self = this, W = F.W;
        var top = F.s(290) + F.ins.bottom;
        this.panel(top, F.s(49) / 118);                        // tay nắm + nắp như menu giữ lâu (sc4)
        var t = RGL.line(g.name || "this game", RGL.F.PIX, F.s(15) / RGL.CAP[RGL.F.PIX], F.s(11) / RGL.CAP[RGL.F.PIX], RGL.C.YELLOW,
            W - F.s(60), { shadow: true, prefix: "Delete ", suffix: "?" });
        t.setPosition(W / 2, top - F.s(42));
        root.addChild(t, 2);
        var s = RGL.text("The game file is removed from this device. Saves are kept.", RGL.F.BODY, F.s(9.5) / 0.7275, RGL.C.LILAC,
            { maxW: W - F.s(60) });
        s.setPosition(W / 2, top - F.s(70));
        root.addChild(s, 2);
        var rw = F.x(352) - F.x(30), rh = F.s(47);
        var del = RGL.button(root, rw, rh, function () {
            var ok = IOSLibrary.remove(g.id);
            self.close(function () {
                host.toast(ok ? "Deleted " + (g.name || "game") + "." : "Couldn't delete this game.");
                host.refresh(false);
            });
        }, 2);
        del.setPosition(W / 2, top - F.s(115));
        del._face.addChild(RGL.s9("menu_row_danger", rw, rh, rh / 106 * 0.97), 0);
        var ic = RGL.fit("ic_delete", null, F.s(27));
        ic.setPosition(-rw / 2 + F.s(42), 0);
        del._face.addChild(ic, 1);
        var dt = RGL.text("Delete", RGL.F.PIXSB, F.s(12.5) / RGL.CAP[RGL.F.PIXSB], RGL.C.RED, { ax: 0 });
        dt.setPosition(-rw / 2 + F.s(85), 0);
        del._face.addChild(dt, 1);
        var can = RGL.button(root, rw, rh, function () { self.close(); }, 2);
        can.setPosition(W / 2, top - F.s(115) - F.s(55.5));
        can._face.addChild(RGL.s9("menu_row", rw, rh, rh / 103 * 0.97), 0);
        var ctl = RGL.text("Cancel", RGL.F.PIXSB, F.s(12.5) / RGL.CAP[RGL.F.PIXSB], RGL.C.WHITE, { ax: 0 });
        ctl.setPosition(-rw / 2 + F.s(85), 0);
        can._face.addChild(ctl, 1);
    }
});

/** Bánh răng: Premium (mua / khôi phục / quản lý), hướng dẫn, Free Games, Credits, Privacy Policy. */
var RGLSettingsSheet = RGLOverlay.extend({
    ctor: function (host) {
        this._super(host, "sheet", { tapOut: true });
        var F = RGL.frame(RGL.FR.SC), root = this.body(), self = this, W = F.W, rows = [];
        var prem = typeof IOSPremiumUI !== "undefined" && IOSPremiumUI.active() && IOSPremium.isSupported();
        // [TEST] giả user thường — chỉ TestFlight / Simulator khi IOSPremiumUI.TEST_FREE_SWITCH (tắt trước khi nộp review)
        if (prem && IOSPremiumUI.testSwitchOn()) {
            rows.push({ label: "[TEST] Free-user mode: " + (IOSPremium.isDebugFree() ? "ON" : "OFF"),
                tap: function () { self.close(function () { IOSPremiumUI.toggleTestFree(); }); } });
        }
        if (prem && IOSPremium.isPremium()) {
            rows.push({ label: "Premium active · Manage", tap: function () { self.close(function () { IOSPremiumUI.manage(); }); } });
        } else if (prem) {
            rows.push({ label: "Go Premium · No ads", tap: function () { self.close(function () { IOSPremiumUI.open("menu"); }); } });
            rows.push({ label: "Restore Purchases", tap: function () { self.close(function () { IOSPremiumUI.restore(); }); } });
        }
        rows.push({ label: "How to Import Games", tap: function () { self.close(function () { host.openGuide(); }); } });
        rows.push({ label: "Free Games", tap: function () { self.close(function () { host.openFree(); }); } });
        rows.push({ label: "Credits & Licenses", tap: function () { self.close(function () { host.openCredits(); }); } });
        rows.push({ label: "Privacy Policy", tap: function () {
            var url = (typeof IOSPremiumUI !== "undefined" && IOSPremiumUI.cfg("premiumPrivacyUrlIOS")) ||
                      (typeof GameUtils !== "undefined" ? GameUtils.PRIVACY_POLICY_URL : "");
            if (url) cc.sys.openURL(url);
        } });
        // App Review 2.5.18 (app có quảng cáo phải có lối báo quảng cáo xấu): mở trang Contact mục "Report an ad".
        var reportUrl = (typeof JsonRemoteConfig !== "undefined" && JsonRemoteConfig.getInstance().reportAdUrlIOS) || "";
        if (reportUrl) rows.push({ label: "Report an Ad", tap: function () { cc.sys.openURL(reportUrl); } });
        var pitch = F.s(55.5), top = F.ins.bottom + F.s(70) + rows.length * pitch + F.s(30);
        this.panel(top, F.s(49) / 118);                        // tay nắm + nắp như menu giữ lâu (sc4)
        var t = RGL.text("Settings", RGL.F.PIX, F.s(17) / RGL.CAP[RGL.F.PIX], RGL.C.YELLOW, { shadow: true });
        t.setPosition(W / 2, top - F.s(42));
        root.addChild(t, 2);
        var rw = F.x(352) - F.x(30), rh = F.s(47);
        for (var i = 0; i < rows.length; i++) {
            var hit = RGL.button(root, rw, rh, rows[i].tap, 2);
            hit.setPosition(W / 2, top - F.s(95) - i * pitch);
            hit._face.addChild(RGL.s9("menu_row", rw, rh, rh / 103 * 0.97), 0);
            var lt = RGL.text(rows[i].label, RGL.F.PIXSB, F.s(12.5) / RGL.CAP[RGL.F.PIXSB], RGL.C.WHITE, { ax: 0, maxW: rw - F.s(70) });
            lt.setPosition(-rw / 2 + F.s(22), 0);
            hit._face.addChild(lt, 1);
        }
    }
});

/* ======================================================================================================================
 * CỬA VÀO
 * ==================================================================================================================== */
/**
 * Mừng Premium (anh 09/12 duyệt mockup, thay toast mua / khôi phục; "thêm effect ánh sáng, pháo hoa rơi cho đẹp mắt").
 * kind "bought" | "restored". Ảnh Codex: khung prem_panel, tiêu đề, tia prem_rays (2 lớp xoay ngược, cộng sáng), robot đội
 * vương miện / cầm chìa khoá, pháo hoa fw_* nổ quanh khung, giấy màu conf_* tung từ robot rồi rơi khắp màn. Toạ độ khung
 * theo khuôn 360 x 547 (y tính từ đỉnh khung). Bấm LET'S PLAY! mới đóng (chặn chạm bên dưới).
 */
var RGLPremiumCelebrate = cc.Layer.extend({
    K: {
        PANEL_W: 360, PANEL_H: 547,
        TITLE_Y: 72, TITLE_W: 312,
        ROBOT_Y: 216, ROBOT_H: 172, RAYS: 250,
        PERK_Y: [336, 372, 408], PERK_BOX_X: -138, PERK_TEXT_X: -114, PERK_CAP: 14.5,
        BACK_Y: [344, 380], BACK_CAP: 17,
        BTN_Y: 478, BTN_W: 268,
        CONF: ["conf_pink", "conf_cyan", "conf_yellow", "conf_green"],
        FW: ["fw_gold", "fw_pink", "fw_cyan"]
    },

    ctor: function (kind) {
        this._super();
        var W = cc.winSize.width, H = cc.winSize.height, K = this.K, self = this, restored = kind === "restored";
        this._W = W;
        this._H = H;
        this._kind = restored ? "restored" : "bought";
        this._closing = false;

        var veil = new cc.LayerColor(RGL.C.VEIL, W, H);
        veil.setOpacity(0);
        veil.runAction(cc.fadeTo(0.25, 200));
        this.addChild(veil, 0);
        this._veil = veil;

        var pw = Math.min(W * 0.86, H * 0.72 * K.PANEL_W / K.PANEL_H), k = pw / K.PANEL_W, ph = K.PANEL_H * k;
        this._k = k;
        this._robotC = cc.p(W / 2, H / 2 + ph / 2 - K.ROBOT_Y * k);     // pháo hoa né vùng robot + tia (anh 09/12)
        this._robotR = K.RAYS * k * 0.5;
        var root = new cc.Node();
        root.setPosition(W / 2, H / 2);
        root.setCascadeOpacityEnabled(true);
        this.addChild(root, 5);
        this._root = root;
        var Y = function (v) { return ph / 2 - v * k; };

        root.addChild(RGL.fit("prem_panel", pw, null), 1);

        // ánh sáng sau robot: 2 lớp tia xoay ngược + sao loé lớn ở tâm, thở sáng
        var ry = Y(K.ROBOT_Y);
        var rays = RGL.fit("prem_rays", K.RAYS * k, null), rk = rays.getScale();
        rays.setPosition(0, ry);
        rays.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        rays.setOpacity(215);
        root.addChild(rays, 2);
        rays.runAction(cc.repeatForever(cc.rotateBy(9, 360)));
        rays.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.9, rk * 1.08).easing(cc.easeSineInOut()),
            cc.scaleTo(0.9, rk).easing(cc.easeSineInOut()))));
        var rays2 = RGL.fit("prem_rays", K.RAYS * 0.72 * k, null);
        rays2.setPosition(0, ry);
        rays2.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        rays2.setOpacity(150);
        rays2.setRotation(11);
        root.addChild(rays2, 2);
        rays2.runAction(cc.repeatForever(cc.rotateBy(6, -360)));
        var flare = new cc.Sprite(RGL.SPARK), fk = 150 * k / Math.max(1, flare.getContentSize().width);
        flare.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        flare.setColor(cc.color(255, 230, 150));
        flare.setPosition(0, ry);
        flare.setScale(fk);
        root.addChild(flare, 2);
        flare.runAction(cc.repeatForever(cc.spawn(cc.rotateBy(4, 90), cc.sequence(cc.scaleTo(0.7, fk * 1.25).easing(cc.easeSineInOut()),
            cc.scaleTo(0.7, fk * 0.9).easing(cc.easeSineInOut())))));

        var robot = RGL.fit(restored ? "prem_robot_key" : "prem_robot_crown", null, K.ROBOT_H * k);
        robot.setPosition(0, ry - 6 * k);
        root.addChild(robot, 4);
        RGL.reveal(robot, 0.3, 0.3);
        robot.runAction(cc.sequence(cc.delayTime(0.7), cc.callFunc(function () { RGL.float(robot, 5 * k, 1.8); })));
        var tw = [[-96, 40, 22, 0.5], [92, 62, 18, 0.9], [-70, -58, 16, 1.3], [104, -30, 20, 1.7], [10, 86, 14, 2.1]];
        for (var i = 0; i < tw.length; i++) RGL.twinkle(root, tw[i][0] * k, ry + tw[i][1] * k, tw[i][2] * k, tw[i][3], 1.2, 5);

        var title = RGL.fit(restored ? "prem_title_restored" : "prem_title_welcome", K.TITLE_W * k, null);
        title.setPosition(0, Y(K.TITLE_Y));
        root.addChild(title, 6);
        RGL.reveal(title, 0.15, 0.5);

        var lines = restored ? ["Your Premium is back", "on this device"] :
            ["No ads in all games", "Save & load anytime", "Thank you for your support!"];
        for (i = 0; i < lines.length; i++) {
            var t;
            if (restored) {
                t = RGL.text(lines[i], RGL.F.BOLD, K.BACK_CAP * k / RGL.CAP[RGL.F.BOLD], RGL.C.WHITE, { shadow: true, maxW: pw * 0.84 });
                t.setPosition(0, Y(K.BACK_Y[i]));
            } else {
                var box = RGL.fit("check_box", 27 * k, null);
                box.setPosition(K.PERK_BOX_X * k, Y(K.PERK_Y[i]));
                root.addChild(box, 6);
                RGL.reveal(box, 0.55 + i * 0.12, 0.3);
                t = RGL.text(lines[i], RGL.F.BOLD, K.PERK_CAP * k / RGL.CAP[RGL.F.BOLD], RGL.C.WHITE,
                    { shadow: true, ax: 0, maxW: pw / 2 - K.PERK_TEXT_X * k - 16 * k });
                t.setPosition(K.PERK_TEXT_X * k, Y(K.PERK_Y[i]));
            }
            root.addChild(t, 6);
            RGL.enter(t, 0.55 + i * 0.12, 24 * k, 0, 0.32);
        }

        var btn = RGL.imageButton(root, "btn_lets_play", K.BTN_W * k, null, function () { self.close(); });
        btn.setPosition(0, Y(K.BTN_Y));
        btn.setLocalZOrder(7);
        RGL.reveal(btn, 0.9, 0.4);
        RGL.breathe(btn._face, 1.05, 1.2, 1.3);
        RGL.shine(btn._face, btn._img, 2.6, 1.4, 3);

        root.setScale(0.55);
        root.runAction(cc.scaleTo(0.4, 1).easing(cc.easeBackOut()));

        // chặn chạm xuống Thư viện bên dưới
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE, swallowTouches: true,
            onTouchBegan: function () { return true; }
        }), this);

        // giấy màu tung từ robot, sau đó mưa giấy + pháo hoa (dày 2,5 s đầu rồi thưa, chạy tới lúc đóng)
        this.runAction(cc.sequence(cc.delayTime(0.25), cc.callFunc(function () {
            self._toss(W / 2, H / 2 + ry, 34);
            self._fireAround(1);
        })));
        var t0 = Date.now();
        this.runAction(cc.repeatForever(cc.sequence(cc.delayTime(0.09), cc.callFunc(function () {
            var busy = Date.now() - t0 < 2600;
            if (busy || Math.random() < 0.35) self._drop();
        }))));
        this.runAction(cc.repeatForever(cc.sequence(cc.delayTime(0.42), cc.callFunc(function () {
            var busy = Date.now() - t0 < 2600;
            if (!busy && Math.random() < 0.6) return;
            self._fireAround(0.75 + Math.random() * 0.5);
        }))));
    },

    _conf: function () {
        var C = this.K.CONF, sp = RGL.sprite(C[Math.floor(Math.random() * C.length)]);
        var k = (this._W * (0.03 + Math.random() * 0.025)) / Math.max(1, sp.getContentSize().width);
        sp.setScale(k);
        sp.setRotation(Math.random() * 360);
        return sp;
    },

    /** Một mảnh giấy rơi từ trên đỉnh màn: lắc ngang, lật (scaleX), xoay, tự gỡ. */
    _drop: function () {
        if (this._closing) return;
        var W = this._W, H = this._H, sp = this._conf(), k = sp.getScale(), d = 2.6 + Math.random() * 2;
        var x = Math.random() * W, sway = W * (0.03 + Math.random() * 0.05) * (Math.random() < 0.5 ? -1 : 1);
        sp.setPosition(x, H + 20);
        this.addChild(sp, 8);
        var n = Math.round(d / 0.5);
        sp.runAction(cc.sequence(cc.spawn(cc.moveTo(d, x + sway * 1.5, -30),
            cc.rotateBy(d, (Math.random() < 0.5 ? -1 : 1) * (240 + Math.random() * 360)),
            cc.repeat(cc.sequence(cc.scaleTo(0.25, k * 0.25, k), cc.scaleTo(0.25, k, k)), n)), cc.removeSelf()));
    },

    /** Tung n mảnh giấy từ (x, y) lên thành vòng cung rồi rơi xuống. */
    _toss: function (x, y, n) {
        for (var i = 0; i < n; i++) {
            var sp = this._conf(), d = 1.5 + Math.random() * 0.9;
            sp.setPosition(x, y);
            this.addChild(sp, 8);
            var dx = (Math.random() - 0.5) * this._W * 1.1, dy = -this._H * (0.35 + Math.random() * 0.25);
            sp.runAction(cc.sequence(cc.spawn(cc.jumpBy(d, cc.p(dx, dy), this._H * (0.18 + Math.random() * 0.2), 1),
                cc.rotateBy(d, (Math.random() - 0.5) * 900), cc.sequence(cc.delayTime(d * 0.7), cc.fadeOut(d * 0.3))), cc.removeSelf()));
        }
    },

    /** Pháo hoa CHỈ quanh viền (anh 09/12 "bắn xung quanh, đừng che robot"): chọn điểm ngoài vòng robot + tia. */
    _fireAround: function (size) {
        var W = this._W, H = this._H, c = this._robotC, fr = W * 0.17 * size;
        for (var n = 0; n < 12; n++) {
            var x = W * (0.06 + Math.random() * 0.88), y = H * (0.06 + Math.random() * 0.9);
            if (cc.pDistance(cc.p(x, y), c) > this._robotR + fr) { this._firework(x, y, size); return; }
        }
    },

    /** Một quả pháo hoa nổ (ảnh Codex, cộng sáng): bung nhanh rồi tàn, kèm sao loé. */
    _firework: function (x, y, size) {
        if (this._closing) return;
        var F = this.K.FW, sp = RGL.sprite(F[Math.floor(Math.random() * F.length)]);
        var k = (this._W * 0.34 * size) / Math.max(1, sp.getContentSize().width);
        sp.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        sp.setPosition(x, y);
        sp.setScale(k * 0.15);
        sp.setRotation(Math.random() * 360);
        this.addChild(sp, 7);
        sp.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.55, k).easing(cc.easeExponentialOut()), cc.rotateBy(1.1, 25),
            cc.moveBy(1.1, 0, -this._H * 0.03), cc.sequence(cc.delayTime(0.45), cc.fadeOut(0.65))), cc.removeSelf()));
        RGL.burst(this, x, y, RGL.SPARK, 7, this._W * 0.14 * size, this._W * 0.04, 7);
    },

    close: function () {
        if (this._closing) return;
        this._closing = true;
        var self = this;
        IOSPremiumUI._event("premium_celebrate_close");
        this._veil.runAction(cc.fadeOut(0.25));
        this._root.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.22, 0.85).easing(cc.easeSineIn()), cc.fadeOut(0.22)),
            cc.callFunc(function () {
                if (RGLPremiumCelebrate._cur === self) RGLPremiumCelebrate._cur = null;
                self.removeFromParent();
            })));
    }
});

RGLPremiumCelebrate.show = function (kind) {
    var scene = cc.director.getRunningScene();
    if (!scene) return null;
    var old = RGLPremiumCelebrate._cur;
    RGLPremiumCelebrate._cur = null;
    try { if (old && old.getParent()) old.removeFromParent(); } catch (e) { /* đã gỡ */ }
    var l = new RGLPremiumCelebrate(kind);
    scene.addChild(l, 10000);
    RGLPremiumCelebrate._cur = l;
    IOSPremiumUI._event("premium_celebrate_" + l._kind);
    return l;
};

var IOSLibraryUI = {
    /** iPhone + bản review + reviewTabs rỗng -> Thư viện thay lưới pixel (GuiSplash.enterApp, RP.rebuildMenu). */
    shouldUse: function () {
        if (!RGL.on()) return false;
        try {
            return GameUtils.isReview() && JsonRemoteConfig.getInstance().getReviewTabs().length === 0;
        } catch (e) { return false; }
    },
    gui: function () {
        if (typeof gv === "undefined" || !gv.guiMgr || GuiId.IOS_LIBRARY === undefined) return null;
        return gv.guiMgr.getGuiById(GuiId.IOS_LIBRARY);
    },
    open: function () {
        if (!RGL.on()) return null;
        var g = new IOSLibraryGui();
        gv.guiMgr.addGui(g, GuiId.IOS_LIBRARY, LayerId.LAYER_GUI);
        return g;
    },
    /** NativeUtils.backToGameMenu (iOS): về từ màn chơi. */
    onBackFromGame: function () {
        var g = this.gui();
        if (g && g.onBackFromGame) g.onBackFromGame();
    },
    /**
     * Móc thử (Simulator: RG_DEBUG_EVAL_JS / web): IOSLibraryUI.debug("open"|"add"|"guide"|"free"|"credits"|"menu"|
     * "settings"|"toast <chữ>"|"refresh").
     */
    debug: function (cmd) {
        if (!RGL.on()) return "chi iOS";
        var a = String(cmd || "").split(" "), g = this.gui() || this.open();
        switch (a[0]) {
            case "add": g.openAdd(); break;
            case "guide": g.openGuide(); break;
            case "free": g.openFree(); break;
            case "credits": g.openCredits(); break;
            case "settings": g.openSettings(); break;
            case "menu": if (g._data.games.length) g.openGameMenu(g._filtered()[0] || g._data.games[0]); break;
            case "toast": g.toast(a.slice(1).join(" ") || "Added 2 games · 1 already in library"); break;
            case "refresh": g.refresh(false); break;
            default: break;
        }
        return "ok " + a[0];
    }
};

// Thoát màn chơi về: native gọi NativeUtils.backToGameMenu() (như portal). Chỉ iPhone: bọc thêm lượt làm mới Thư viện.
if (typeof NativeUtils !== "undefined" && RGL.ios() && NativeUtils.backToGameMenu && !NativeUtils._iosLibHooked) {
    NativeUtils._iosLibHooked = true;
    (function () {
        var orig = NativeUtils.backToGameMenu;
        NativeUtils.backToGameMenu = function () {
            orig.apply(NativeUtils, arguments);
            setTimeout(function () { IOSLibraryUI.onBackFromGame(); }, 0);
        };
    })();
}
