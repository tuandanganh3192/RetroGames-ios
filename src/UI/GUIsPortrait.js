/**
 * Portal DỌC — chỉ chạy ở bản app có GameUtils.PORTRAIT_PORTAL (com.app.test.portrait).
 *
 * 06/10/2026 anh chốt mẫu "C" trên trang thiết kế "Retro Games bản dọc":
 *   - đầu trang tô màu theme, tiêu đề Chubby Choo hai dòng, bóng trắng đặc;
 *   - nền nhạt cùng họ màu; lưới 3 cột, mỗi game một thẻ trắng viền mực + bóng đặc;
 *   - dải tab ngang dưới đáy. Từ 6 tab trở xuống chia đều cả hàng; từ 7 tab là MỘT hàng
 *     cuộn, tab cuối lộ một nửa, bên nào còn tab thì hiện mũi tên < > mờ đè lên nút,
 *     nền gradient đậm dần ra mép (anh chốt 06/10, không chừa chỗ riêng cho mũi tên).
 *     Mở menu thì thanh trượt tới tab đang chọn; người dùng kéo đi rồi để yên
 *     RP_TAB_IDLE_MS thì thanh tự trượt về — để lúc nào cũng thấy mình đang ở tab nào;
 *   - 7 bộ màu. Ban đầu bốc ngẫu nhiên mỗi lần mở app; 06/10 anh đổi: "không random mà
 *     thay đổi theo tab, mỗi tab có 1 màu cố định, vào app focus vào tab mở gần nhất"
 *     — xem RP.TAB_THEME. Tab mở gần nhất thì vốn đã nhớ (RETRO_LAST_SYSTEM_TAB, GUIs.js).
 *
 * 06/10 thêm (anh: "4 popup chưa hợp theme menu", "sửa splash C++ và JS cho hợp theme"):
 * bốn popup của portal (chấm điểm, game mới, ép cập nhật, huỷ tải) và màn splash JS dựng
 * theo cùng khuôn thẻ (RP.POP, RP.SPLASH), cùng màu với tab đang chọn (RP.current).
 *
 * 22/10/2026 menu đổi sang kiểu KẸO: anh duyệt mẫu E_candy_carousel_1 (gpt-image-2, ảnh ở
 * E:\workspace\scratch-mh\menu-demo\) và dặn "giống hệt bản demo, kể cả icon cloud". Nền gradient đổi theo tab,
 * logo "RETRO GAMES" một dòng giữa đầu trang, bi Privacy góc phải, băng chuyền YOU MIGHT LIKE tự lướt (thay hàng
 * gợi ý trong lưới), thẻ game kem, dải tab viên kẹo có icon tay cầm. Ảnh: tools/rp_candy_assets.py (RP.K). Splash
 * C++ + JS (RP.SPLASH) đổi sang kiểu kẹo 23/10; màn SEARCH theo khuôn thẻ 06/10. Popup portal + bảng menu ≡ theo theme D
 * từ 07/12 (RP.PP, ảnh tools/rp_pp_assets.py).
 *
 * LOGIC GIỮ NGUYÊN (anh: "mọi logic đều không thay đổi gì"). Lớp này kế thừa
 * GuiRetroGames và chỉ ghi đè phần DỰNG HÌNH: cỡ ô, thẻ game, tiêu đề, dải tab, nền.
 * Danh sách game, mở khoá tab, hàng gợi ý, tải ROM / tải game cloud, quảng cáo, popup
 * chấm điểm... chạy đúng code bản ngang trong GUIs.js — sửa logic ở đó là bản dọc
 * ăn theo, không phải chép sang đây.
 *
 * Hai chỗ dính chiều màn hình cũng ghi đè ở đây chứ không sửa GUIs.js:
 *   runJSGameScene   — game NGANG phải quay máy ngang trước khi chạy (bản ngang không
 *                      cần vì menu vốn đã ngang);
 *   returnToMenuPose — tư thế của menu là DỌC.
 *
 * Bẫy JSB đã biết, tránh hết ở đây: không drawSolidPoly (dùng ảnh 9-slice), không vẽ
 * lại DrawNode mỗi khung, không tin setOpacity trên Scale9Sprite/ccui.Text (mờ dần chỉ
 * dùng trên cc.Sprite), cc.RepeatForever không nhét trong cc.Sequence.
 */

var RP = {
    INK: cc.color(23, 21, 31),          // mực chung: chữ, viền, bóng đổ
    BAR: cc.color(29, 27, 38),          // nền dải tab
    BAR_TEXT: cc.color(207, 203, 224),  // chữ tab không chọn
    WHITE: cc.color(255, 255, 255),

    // Bảy bộ màu của mẫu C (trang thiết kế, bảng "7 màu ngẫu nhiên"). main = đầu trang,
    // tab đang chọn, khung hàng gợi ý; tint = nền màn. Mọi màu main đều đủ sáng để chữ
    // mực đứng trên nó đạt tương phản >= 7:1.
    THEMES: [
        { name: "coral",  main: [255, 122, 107], tint: [255, 236, 233] },
        { name: "yellow", main: [255, 210, 63],  tint: [255, 247, 214] },
        { name: "lime",   main: [168, 224, 95],  tint: [242, 251, 227] },
        { name: "green",  main: [74, 222, 128],  tint: [231, 250, 239] },
        { name: "sky",    main: [92, 200, 255],  tint: [229, 245, 255] },
        { name: "violet", main: [182, 156, 255], tint: [241, 236, 255] },
        { name: "pink",   main: [255, 143, 209], tint: [255, 234, 246] }
    ],
    // Số thứ tự màu của tab đang/đã chọn gần nhất: file chữ trong thư mục ghi được của app.
    // File chứ không localStorage vì splash C++ (BootSplash.cpp, kRpThemeFile) cũng đọc nó,
    // lúc JS chưa chạy. Ghi ở RP.setTheme.
    THEME_FILE: "rp_theme"
    // Thêm ảnh thì KHÔNG đặt khoá trùng tên khoá màu ở trên (BAR, INK...): khoá sau đè khoá trước, LayerColor của dải
    // tab nhận chuỗi thay vì màu và app sập SIGSEGV ngay sau khi vào menu (portal dọc v3-v7, 06/10).
};

/* == Menu kẹo (22/10/2026) ================================================ */
//
// Ảnh vẽ bằng tools/rp_candy_assets.py (màu lấy mẫu từ ảnh demo); logo và icon tay cầm do gpt-image-1.5 vẽ lại từ
// chính ảnh demo. Ảnh "2x" xuất gấp đôi đơn vị thiết kế: Sprite thì setScale(0.5), 9-slice thì RP.s9 dựng ở cỡ x2
// rồi thu 0,5 — mép sắc cả trên máy 1440 px. KHÔNG thêm khoá trùng tên vào object này (memory
// khoa-trung-object-literal-lam-sap: khoá sau đè khoá trước, sập im).
RP.K = {
    INDIGO: cc.color(22, 18, 120),        // chữ YOU MIGHT LIKE, PRIVACY
    STAR: cc.color(79, 70, 219),          // sao + vạch hai bên YOU MIGHT LIKE
    NAME: cc.color(24, 22, 48),           // tên game dưới thẻ
    DOT_ON: cc.color(91, 48, 145),        // chấm trang đang xem; mũi tên mép dải tab
    DOT_OFF: cc.color(215, 166, 220),
    SPARK: cc.color(255, 214, 64),        // sao lấp lánh quanh logo
    GENRE: cc.color(206, 192, 255),
    FONT: "res/fonts/font_nunito.ttf",    // Nunito Black (OFL-Nunito.txt): chữ tròn đậm như demo
    // Tiêu đề = chữ của tab + "GAMES": rp_title_<từ đầu, chữ thường>.webp + rp_title_games.webp, ảnh 1,25x (giao diện D
    // 09/11: chữ trắng ánh kim loại, tools/rp_d_assets.py; bản kẹo 22/10 chữ vàng + GAMES trắng)
    // (code thu TITLE_SCALE), tâm ruột chữ nằm giữa ảnh nên mọi chữ đặt cùng một y. Thêm tab mới: Codex vẽ thêm chữ vào
    // tờ k_titles + TITLE_WORDS của tools/rp_d_assets.py; thiếu ảnh thì rơi về "RETRO".
    TITLE: "res/portrait/rp_title_",
    TITLE_SCALE: 0.8,                     // mẫu D đo: NES 0,80 / CASUAL 0,75 / CARD 0,85 (RP_TITLE_MAX_W 940 không bóp)
    LOGO_REVIEW: "res/portrait/rp_logo_games.webp",  // "GAMES" một chữ: màn review không ghi chữ RETRO
    TRI: "res/portrait/rp_tri.webp",       // tam giác PLAY 2x 48 x 52
    DOT: "res/portrait/rp_dot.webp",       // chấm trắng 1x 48
    SPARKLE: "res/portrait/rp_spark.webp", // sao bốn cánh trắng 1x 64
    // Splash kẹo + vệt sáng banner (23/10, nhóm 3 của tools/rp_candy_assets.py).
    RAYS: "res/portrait/rp_rays.webp",             // tia sáng trắng 1x 512
    HALO: "res/portrait/rp_halo.png",             // quầng trắng 1x 256
    SHINE: "res/portrait/rp_shine.webp",           // dải sáng đứng 1x 256 x 64 (vệt sáng banner)
    // Popup kẹo (23/10, nhóm 4 của tools/rp_candy_assets.py).
    STAR_GOLD: "res/portrait/rp_star_gold.webp"    // sao vàng kẹo 2x 200: môi cam, vệt bóng (popup chấm điểm)
    // (10/11: gỡ ảnh kẹo không còn dùng — bi hồng, mây tải, sao 5, X, thanh nạp, viên / vòng / icon dải tab kẹo,
    // nút PLAY + mũi tên màu từng tab — tối ưu dung lượng portal)
};

/** Thông số 9-slice: nắp [x, y, rộng giữa, cao giữa] theo px của ảnh, k = 2 với ảnh 2x. */
RP.K.S9 = {
    play: { file: "res/portrait/rp_play.webp", cap: [62, 62, 48, 4], k: 2 },        // nút PLAY: cao ĐÚNG 64 (NO ADS)
    glow: { file: "res/portrait/rp_glow.png", cap: [58, 58, 12, 12], k: 1 }        // bóng mềm: cỡ = khối + 2 x 24
};

/* == Giao diện D "CINEMA METAL" (09/11/2026) ===============================
 * Anh: "không muốn hiển thị background gui menu theo màu nữa mà theo tab, mỗi tab có 1 background riêng phù hợp với nội
 * dung tab đó, thanh tab bên dưới theme candy cũng không phù hợp nữa, tôi muốn style trung tính và đẹp, wow hơn"; chọn
 * phương án D, nền RETRO "3" (phòng game thủ thập niên 90). Mẫu: scratch-mh/portal-menu/m5/D_*.png, m6/r3_room.png,
 * m6/c1_casual.png, m6/bars.png. Ảnh Codex cắt bằng tools/rp_d_assets.py. Nền menu = tranh của NHÓM tab (RETRO / CASUAL /
 * CARDS) phủ phần trên, mờ dần về BASE ngay trên mép lưới; thẻ, khung banner, thanh tab graphite viền bạc, chữ trắng /
 * xám. Màn SEARCH vẫn kiểu kẹo; popup = RP.PP (07/12); splash C++ (APK) vẫn nền màu tới lần build sau.
 */
RP.D = {
    BASE: cc.color(11, 11, 15),          // nền dưới tranh, dải mờ mép lưới, dưới thanh tab
    NAME: cc.color(214, 214, 222),       // tên game dưới thẻ
    SUB: cc.color(160, 160, 174),        // thể loại banner, LOADING / tagline splash
    LINE: cc.color(214, 214, 222, 200),  // vạch hai bên YOU MIGHT LIKE (bạc; nằm trên tranh nên phải sáng)
    YML_EDGE: cc.color(0, 0, 0, 170),    // viền chữ YOU MIGHT LIKE (chữ trắng nằm trên tranh)
    YML_SHADOW: cc.color(0, 0, 0, 200),  // bóng chữ YOU MIGHT LIKE
    DOT_ON: cc.color(255, 255, 255),
    DOT_OFF: cc.color(84, 84, 96),
    SHADOW: cc.color(0, 0, 0),           // bóng mềm thẻ / banner (kẹo: hồng / tím)
    BG: "res/portrait/rpd_bg_",          // + nhóm + ".webp": tranh 1080 x 1620
    BG_W: 1080,
    BG_H: 1620,
    ART_FADE: 150,                       // tranh mờ dần về BASE trong chừng này ngay trên mép lưới
    TOP_SHADE: 300,                      // dải tối nhẹ sau tiêu đề (chữ trắng trên tranh sáng như trời CASUAL)
    PLAY: "res/portrait/rpd_play.webp",  // nút PLAY trắng chữ đen, chung mọi tab (kẹo: rp_play_<tab>)
    ARROW: "res/portrait/rpd_arrow.webp",
    LOAD_TRACK: "res/portrait/rpd_load_track.webp",   // cùng cỡ rp_load_track (RP.SPLASH)
    LOAD_FILL: "res/portrait/rpd_load_fill_",         // + nhóm + ".webp": màu nhấn của nhóm
    LOAD_CAP: "res/portrait/rpd_load_cap_",
    GROUP_FILE: "rpd_group",             // file trong writable path: nhóm tab mở gần nhất -> tranh + tiêu đề splash
                                         // JS và splash C++ (BootSplash.cpp kRpGroupFile)
    TITLES: { retro: "RETRO GAMES", casual: "CASUAL GAMES", cards: "CARD GAMES" },
    // Tagline splash theo nhóm tab đang focus (anh 09/11 "chọn trong list có sẵn và theo chủ đề đang focus"): câu
    // NGUYÊN VĂN trong GuiSplash.TAGLINES; hai câu trộn nhóm ("CARDS - PUZZLES - RETRO CONSOLES", "PIXELS. CARDS. GOOD
    // TIMES.") không dùng ở đây.
    TAGS: {
        retro: ["OLD SCHOOL FUN IN YOUR POCKET", "PRESS START TO REMEMBER", "NO QUARTERS NEEDED",
                "INSERT COIN? NOT ANYMORE.", "CLASSICS NEVER GET OLD"],
        casual: ["GAME ON, ANYWHERE", "YOUR POCKET ARCADE", "TAP. PLAY. RELIVE."],
        cards: ["SHUFFLE UP AND DEAL", "DEAL ME IN", "CLASSICS NEVER GET OLD"]
    },
    // Splash (anh 09/11 "phần bên dưới đen xì"): tranh vẽ kín tới đáy, chỉ phủ tối nhẹ dưới thanh nạp. KHỚP BootSplash.cpp.
    SPLASH_SHADE_H: 0.3,
    SPLASH_SHADE_A: 150,
    CAR_SCRIM: 184,      // dải tối sau khu YOU MIGHT LIKE (anh 09/11 "bị background cạnh tranh nên ko nổi")
    DL_BADGE: "res/portrait/rpd_toast_dl.webp",   // huy hiệu tải (bộ thông báo bay): thân 84 đv ở tỉ lệ 0,5
    DL_BADGE_D: 66,      // đường kính thân huy hiệu trên ô / ảnh bìa (đv; đám mây kẹo cũ 77 x 65)
    DL_BADGE_IN: 12,     // thân huy hiệu cách mép trên / phải ô
    // Khoá theme sáng theo giờ (RP.DAY): giá trị ở đây là của giao diện tối, RP.applyDayTheme đè bằng RP.LT.
    LIGHT: false,
    SLOT: "night",
    BG_SUF: "",                          // tranh = BG + nhóm + BG_SUF + ".webp" (sáng: "_<khung giờ>")
    TEXT: cc.color(255, 255, 255),       // chữ chính trên tranh / thẻ: Privacy, YOU MIGHT LIKE, tên banner, popup, SEARCH
    TEXT_SHADOW: cc.color(0, 0, 0, 150),
    TOP_SHADE_COL: cc.color(11, 11, 15), // dải sau tiêu đề (tối: màu BASE)
    TOP_SHADE_A: 150,
    SPLASH_TRACK: "res/portrait/rpd_load_track.webp",   // ray thanh nạp splash (panel tải trên ô vẫn LOAD_TRACK tối)
    POP_FOG_A: 170,
    // Popup + bảng menu ≡ theme D (07/12, RP.PP): ảnh khối (tools/rp_pp_assets.py in ra; f = res/portrait/<f>.webp, k = px
    // ảnh mỗi đv, cap = khung giữa 9-slice, pad = viền trong suốt quanh thân, size = thân px) + màu chữ / icon / bóng.
    PP: {
        card: {f: "rpd_pp_card", k: 1.1136, cap: [58, 60, 8, 437], pad: [6, 6, 6, 6], size: [112, 544]},
        main: {f: "rpd_pp_main", k: 1.4259, cap: [72, 1, 8, 167], pad: [6, 9, 6, 6], size: [140, 154]},
        sec: {f: "rpd_pp_sec", k: 1.4815, cap: [73, 1, 8, 170], pad: [6, 6, 6, 6], size: [142, 160]},
        green: {f: "rpd_pp_green", k: 1.4537, cap: [75, 1, 8, 167], pad: [6, 6, 6, 6], size: [146, 157]},
        row: {f: "rpd_pp_row", k: 1.3846, cap: [36, 1, 8, 153], pad: [4, 5, 4, 6], size: [72, 144]},
        badge: {f: "rpd_pp_badge", pad: [5, 5, 5, 5], size: [177, 180]},
        close: {f: "rpd_pp_close", pad: [5, 5, 6, 5], size: [149, 149]},
        TITLE: cc.color(255, 255, 255),
        BODY: cc.color(214, 214, 222),
        ON_MAIN: cc.color(16, 15, 21),
        ON_SEC: cc.color(255, 255, 255),
        ON_GREEN: cc.color(255, 255, 255),
        ICON: cc.color(255, 255, 255),
        TEXT: cc.color(255, 255, 255),
        SHADOW: cc.color(0, 0, 0),
        SHADOW_A: 255
    },
    // Thanh dock + danh sách hệ máy (mẫu D 03/12): ảnh khối 9-slice (tools/rp_tb_assets.py in ra; f = res/portrait/<f>.webp,
    // k = px ảnh mỗi đv, cap = khung giữa 9-slice, pad = bóng / viền dư quanh thân, px) + màu tô icon / chữ trắng.
    TB: {
        bar: {f: "rp_tb_bar", k: 1.326, cap: [145, 1, 8, 277], pad: [19, 5, 20, 34], size: [299, 279]},
        chip: {f: "rp_tb_chip", k: 1.2649, cap: [112, 1, 8, 211], pad: [10, 5, 11, 16], size: [233, 213]},
        pop: {f: "rp_tb_pop", k: 1.4, cap: [103, 94, 8, 8], pad: [14, 5, 16, 23], size: [216, 214]},
        tail: {f: "rp_tb_tail", k: 1.8333, size: [121, 59]},
        tile: {f: "rp_tb_tile", k: 1.35, cap: [83, 81, 8, 8], pad: [6, 4, 5, 5], size: [173, 171]},
        tchip: {f: "rp_tb_tchip", k: 1.35, cap: [81, 83, 8, 8], pad: [4, 6, 5, 5], size: [171, 173]}
    },
    CAT_ON: cc.color(16, 15, 21),        // mặt nút đang chọn (trên ô chọn trắng)
    CAT_OFF: cc.color(177, 176, 186),
    SYS_ON: cc.color(16, 15, 21),        // ô hệ máy đang chọn
    SYS_OFF: cc.color(223, 224, 227),
    CAT_NAMES: { retro: "RETRO", casual: "CASUAL", cards: "CARDS" },   // chữ TTF dự phòng khi thiếu ảnh chữ
    YML_SLOT: "res/portrait/rpd_yml.webp",   // viên nền chữ YOU MIGHT LIKE 2x 246 x 126 (thân 240 x 120, đầu tròn 120 px)
    MENU_IMG: "res/portrait/rpd_"        // + "menu_btn.webp": nút ≡ (rp_d_assets.py menu_kit); bảng menu = RP.PP (07/12)
};
RP.K.S9.dFrame = { file: "res/portrait/rpd_frame.webp", cap: [60, 60, 8, 8], k: 2 };   // khung banner graphite viền bạc
RP.D.CLOSE = "res/portrait/rpd_close.webp";   // nút X graphite viền bạc (2x 192)
RP.D.GLASS = "res/portrait/rpd_glass.webp";   // kính lúp trắng nét (màn SEARCH)
RP.D.DISC = "res/portrait/rpd_disc.webp";     // đĩa graphite viền bạc (màn SEARCH)
RP.D.INK = cc.color(18, 18, 24);              // chữ trên nút trắng
RP.D.TILE = "res/portrait/rpd_tile.webp";             // ô lưới 1,5x 470 x 420: viền bạc + bốn góc ngoài BASE (rp_d_assets tiles)
RP.D.COVER_MASK = "res/portrait/rpd_cover_mask.webp"; // ảnh bìa băng chuyền 1,5x 498 x 456: bốn góc ngoài màu CARD_IN
RP.D.CARD_IN = cc.color(22, 22, 26);                 // lòng thẻ băng chuyền (mẫu D: graphite trơn, không nền mờ)
RP.D.TILE_NAME = cc.color(255, 255, 255);            // tên game dưới ô (anh 09/11 "to và rõ ràng hơn": trắng tinh)

/* == Theme sáng theo giờ (anh 09/11/2026) ===================================================================================
 * Anh: "làm cho tôi thêm 1 bản theme light, đi từ bản hiện tại nhưng màu sáng. Màu sắc thay đổi theo giờ trong ngày, bản
 * test có button đổi". Mẫu Codex: scratch-mh/portal-menu/m7/lt_morning / lt_noon / lt_evening.png. Khung giờ theo giờ máy:
 * SÁNG 5-10h, TRƯA 10-16h, CHIỀU 16-19h = theme sáng; TỐI 19-5h = giao diện D tối như cũ. Ba khung sáng chung bộ UI kính
 * trắng ngọc viền bạc chữ navy (rpl_*, tools/rp_d_assets.py light()), mỗi khung chỉ khác tranh nền rpl_bg_<nhóm>_<khung> +
 * màu nền BASE (ô lưới rpl_tile_<khung> có bốn góc tô đúng BASE đó). Phím đang chọn, ô hệ máy sáng, thông báo bay, panel
 * tải trên ô giữ như bản tối.
 * Khung chọn lúc DỰNG menu (ctor menu + splash JS gọi RP.applyDayTheme): sang khung mới giữa chừng thì lần mở app sau mới
 * đổi. Splash C++ (BootSplash.cpp) đọc cùng file + giờ máy.
 * Menu ≡ góc phải trên (anh 09/11: "cho chọn theme sáng/tối/auto - theo giờ ... mặc định là auto"): AUTO = theo giờ như
 * trên; LIGHT = khung sáng của giờ hiện tại (giờ tối thì khung sáng gần nhất: trước trưa SÁNG, sau trưa CHIỀU); DARK =
 * giao diện D tối. Nút cheat đổi khung của bản test đã gỡ (anh 09/11: "Có tính năng switch theme rồi thì bỏ cheat theme
 * đi"); tên khung nó từng ghi vào file (morning / noon...) nay coi như auto.
 */
RP.DAY = {
    FILE: "rpd_daytheme",     // "auto" | "light" | "dark", trong writable path   KHỚP kRpDayFile
    PICK: ["auto", "light", "dark"],                             // dòng THEME của menu ≡, mặc định auto
    LABEL: { auto: "AUTO", light: "LIGHT", dark: "DARK" },
    HOURS: [[5, "morning"], [10, "noon"], [16, "evening"], [19, "night"]]   // giờ bắt đầu từng khung   KHỚP kRpDayHours
};
RP.LT = {
    common: {
        LIGHT: true,
        NAME: cc.color(30, 45, 90),          // navy #1E2D5A của mẫu
        TEXT: cc.color(30, 45, 90),
        TEXT_SHADOW: cc.color(255, 255, 255, 160),
        SUB: cc.color(88, 102, 138),
        LINE: cc.color(30, 45, 90, 140),
        YML_EDGE: cc.color(255, 255, 255, 220),
        YML_SHADOW: cc.color(255, 255, 255, 0),
        DOT_ON: cc.color(30, 45, 90),
        DOT_OFF: cc.color(184, 194, 214),
        SHADOW: cc.color(60, 80, 130),
        TILE_NAME: cc.color(30, 45, 90),
        CARD_IN: cc.color(246, 248, 252),    // KHỚP LIGHT_CARD_IN (góc rpl_cover_mask)
        TOP_SHADE_COL: cc.color(16, 24, 48),
        TOP_SHADE_A: 40,
        CAR_SCRIM: 150,
        SPLASH_SHADE_A: 170,
        BG: "res/portrait/rpl_bg_",
        PLAY: "res/portrait/rpl_play.webp",
        ARROW: "res/portrait/rpl_arrow.webp",
        CLOSE: "res/portrait/rpl_close.webp",
        GLASS: "res/portrait/rpl_glass.webp",
        DISC: "res/portrait/rpl_disc.webp",
        COVER_MASK: "res/portrait/rpl_cover_mask.webp",
        SPLASH_TRACK: "res/portrait/rpl_load_track.webp",
        POP_FOG_A: 140,
        PP: {
            card: {f: "rpl_pp_card", k: 1.1136, cap: [58, 59, 8, 411], pad: [6, 6, 6, 6], size: [112, 516]},
            main: {f: "rpl_pp_main", k: 1.1944, cap: [62, 1, 8, 136], pad: [6, 4, 6, 5], size: [120, 129]},
            sec: {f: "rpl_pp_sec", k: 1.2222, cap: [64, 1, 8, 142], pad: [5, 6, 5, 6], size: [126, 132]},
            green: {f: "rpl_pp_green", k: 1.1944, cap: [59, 1, 8, 137], pad: [4, 6, 4, 4], size: [118, 129]},
            row: {f: "rpl_pp_row", k: 1.3365, cap: [40, 1, 8, 150], pad: [6, 6, 6, 7], size: [76, 139]},
            badge: {f: "rpl_pp_badge", pad: [5, 6, 5, 5], size: [174, 179]},
            close: {f: "rpl_pp_close", pad: [6, 4, 5, 5], size: [152, 151]},
            TITLE: cc.color(30, 45, 90),
            BODY: cc.color(70, 84, 120),
            ON_MAIN: cc.color(255, 255, 255),
            ON_SEC: cc.color(30, 45, 90),
            ON_GREEN: cc.color(255, 255, 255),
            ICON: cc.color(30, 45, 90),
            TEXT: cc.color(30, 45, 90),
            SHADOW: cc.color(60, 80, 130),
            SHADOW_A: 120
        },
        TB: {
            bar: {f: "rpl_tb_bar", k: 1.2155, cap: [121, 1, 8, 241], pad: [5, 5, 6, 18], size: [251, 243]},
            chip: {f: "rpl_tb_chip", k: 1.1921, cap: [101, 1, 8, 196], pad: [5, 5, 5, 13], size: [210, 198]},
            pop: {f: "rpl_tb_pop", k: 1.4, cap: [92, 91, 8, 8], pad: [6, 5, 9, 17], size: [195, 202]},
            tail: {f: "rpl_tb_tail", k: 1.6833, size: [116, 53]},
            tile: {f: "rpl_tb_tile", k: 1.35, cap: [83, 82, 8, 8], pad: [6, 5, 5, 4], size: [173, 171]},
            tchip: {f: "rpl_tb_tchip", k: 1.35, cap: [81, 81, 8, 8], pad: [4, 4, 5, 5], size: [171, 171]}
        },
        CAT_ON: cc.color(255, 255, 255),     // mặt nút đang chọn (trên ô chọn navy)
        CAT_OFF: cc.color(74, 88, 122),
        SYS_ON: cc.color(255, 255, 255),
        SYS_OFF: cc.color(30, 45, 90),
        YML_SLOT: "res/portrait/rpl_yml.webp",
        MENU_IMG: "res/portrait/rpl_"
    },
    // BASE = màu lưới trên mẫu từng khung   KHỚP LIGHT_BASE (tools/rp_d_assets.py)
    morning: { BASE: cc.color(247, 238, 241), BG_SUF: "_morning", TILE: "res/portrait/rpl_tile_morning.webp" },
    noon: { BASE: cc.color(238, 242, 250), BG_SUF: "_noon", TILE: "res/portrait/rpl_tile_noon.webp" },
    evening: { BASE: cc.color(250, 241, 232), BG_SUF: "_evening", TILE: "res/portrait/rpl_tile_evening.webp" }
};
// 9-slice sáng cùng cỡ + nắp với bản tối (RP.K.S9.d*): chỉ đổi file.
RP.LT_S9 = {
    dFrame: "res/portrait/rpl_frame.webp"
};
/** Chế độ đã chọn ở menu ≡ (file DAY.FILE); chưa có / giá trị lạ = "auto". */
RP.dayMode = function () {
    var m = null;
    try {
        var path = jsb.fileUtils.getWritablePath() + RP.DAY.FILE;
        if (jsb.fileUtils.isFileExist(path)) m = String(jsb.fileUtils.getStringFromFile(path)).replace(/\s+/g, "");
    } catch (e) {
        m = null;
    }
    return RP.DAY.PICK.indexOf(m) >= 0 ? m : "auto";
};

RP.saveDayMode = function (m) {
    try {
        jsb.fileUtils.writeStringToFile(m, jsb.fileUtils.getWritablePath() + RP.DAY.FILE);
    } catch (e) {
        cc.log("RP.saveDayMode: " + e);
    }
};

/** Khung của giờ `h` (0-23) theo DAY.HOURS. */
RP.slotByHour = function (h) {
    var s = "night", H = RP.DAY.HOURS;
    for (var i = 0; i < H.length; i++) if (h >= H[i][0]) s = H[i][1];
    return s;
};

/**
 * Khung đang dùng: "auto" theo giờ máy, "dark" = tối, "light" = khung sáng của giờ (giờ tối: SÁNG trước trưa, CHIỀU sau
 * trưa). KHỚP rpDaySlot (BootSplash.cpp).
 */
RP.daySlot = function () {
    var m = RP.dayMode(), h = new Date().getHours(), s = RP.slotByHour(h);
    if (m === "dark") return "night";
    if (m === "light" && s === "night") return h < 12 ? "morning" : "evening";
    return s;
};

RP._dark = null;      // bản sao RP.D + file RP.K.S9.d* của giao diện tối (chụp lần gọi đầu)
RP._darkS9 = null;

/** Đặt RP.D (+ file 9-slice) theo khung giờ hiện tại; khung tối = đúng bản tối. Trả tên khung. */
RP.applyDayTheme = function () {
    var slot = RP.daySlot(), D = RP.D, S9 = RP.K.S9, k, i;
    if (!RP._dark) {
        RP._dark = {};
        for (k in D) RP._dark[k] = D[k];
        RP._darkS9 = {};
        for (k in RP.LT_S9) RP._darkS9[k] = S9[k].file;
    }
    for (k in RP._dark) D[k] = RP._dark[k];
    for (k in RP._darkS9) S9[k].file = RP._darkS9[k];
    if (RP.LT[slot]) {
        var src = [RP.LT.common, RP.LT[slot]];
        for (i = 0; i < src.length; i++) for (k in src[i]) D[k] = src[i][k];
        for (k in RP.LT_S9) S9[k].file = RP.LT_S9[k];
    }
    D.SLOT = slot;
    return slot;
};

/** Dựng lại menu (nút đổi theme bản test): gỡ GUI menu đang mở, dựng mới cùng loại. Hoãn một nhịp: đang trong lượt chạm. */
RP.rebuildMenu = function () {
    setTimeout(function () {
        var start = gv.guiMgr.getGuiById(GuiId.START), casual = gv.guiMgr.getGuiById(GuiId.CASUAL_GAMES);
        var lib = (GuiId.IOS_LIBRARY !== undefined) ? gv.guiMgr.getGuiById(GuiId.IOS_LIBRARY) : null;   // Thư viện iOS
        if (lib && !start && !casual) {
            lib.removeGui();
            IOSLibraryUI.open();
        } else if (start) {
            start.removeGui();
            gv.guiMgr.addGui(new GuiStart(), GuiId.START, LayerId.LAYER_GUI);
        } else if (casual) {
            casual.removeGui();
            gv.guiMgr.addGui(new GuiCasualGamesPortrait(), GuiId.CASUAL_GAMES, LayerId.LAYER_GUI);
        }
    }, 0);
};

/* == Menu ≡ (anh 09/11/2026) ==============================================================================================
 * "Thêm nút menu (3 sọc ngang) ở menu game, trong đó có 2 lựa chọn (xem privacy policy và cho chọn theme sáng/tối/auto -
 * theo giờ (có mũi tên 2 bên, bấm bất kì chỗ nào trong dòng này thì cuộn 3 option, mặc định là auto)". Nút tròn ≡ thay chữ
 * Privacy góc phải trên; chạm thì bung bảng (thẻ D) ngay dưới nút: dòng PRIVACY POLICY (mở GameUtils.PRIVACY_POLICY_URL)
 * + dòng THEME  < AUTO >  (chạm bất kỳ đâu trong dòng = lựa chọn kế của RP.DAY.PICK, ghi DAY.FILE; khung đổi thì dựng lại
 * menu rồi mở lại bảng). Ảnh Codex k_menu / l_menu cắt bằng tools/rp_d_assets.py menu_kit (2x). Số đo đơn vị màn.
 */
// iOS Premium trên menu thường (rpSyncPremium, anh 09/12): vương miện rộng 176 đv (~0,2 chữ "RETRO GAMES" ~880 như mockup), đáy
// cách đỉnh chữ 6 đv (không chạm), đỉnh <= đáy Dynamic Island (0,82 vùng an toàn trên); ruy băng rộng = nút GO PREMIUM.
RP.PREM = { CROWN_W: 176, CROWN_GAP: 6, ISLAND_K: 0.82, RIBBON_W: 1.0 };

RP.MENU = {
    BTN: 80,            // nút ≡: đường kính thân (ảnh menu_btn thân BTN_IMG px)
    BTN_IMG: 176,
    RIGHT: 40,          // mép phải nút cách mép phải màn
    Y: 60,              // tâm nút cách mép trên màn
    W: 640,             // bảng (theme D 07/12: khối thẻ popup RP.ppPanel, góc R)
    R: 40,
    PAD: 22,
    ROW_H: 116,         // dòng = khối RP.D.PP.row (9-slice ngang, cao đúng ROW_H)
    ROW_GAP: 16,
    GAP: 16,            // đáy nút -> đỉnh bảng
    CLEAR: 6,           // đáy nút -> đỉnh chữ tiêu đề (màn thấp nút thu cho đủ khe này: rpBuildMenuButton)
    TOP: 12,            // mép trên màn -> đỉnh nút khi nút phải thu
    ICON: 80,           // icon nét đầu dòng (rp_pp_ic_*): cạnh dài
    ICON_X: 28,         // mép trái dòng -> mép trái icon
    TEXT_DX: 30,        // icon -> chữ
    LABEL: 39,          // cỡ chữ PRIVACY POLICY / THEME (Poppins Bold, vẽ x Q rồi thu)
    VALUE: 39,          // cỡ chữ AUTO / LIGHT / DARK
    CHEV: 35,           // mũi tên > cao
    CHEV_X: 35,         // tâm mũi tên phải cách mép phải dòng
    VALUE_W: 178,       // tâm mũi tên trái -> tâm mũi tên phải (chữ giá trị nằm giữa)
    TIME: 0.22,
    VEIL: 90            // lớp phủ BASE sau bảng
};
RP._reopenMenu = false;   // đổi theme từ bảng menu: dựng lại menu xong thì mở lại bảng

/** Bật cascade opacity cho `node` và mọi con cháu (mờ cả khối bằng một setOpacity). */
RP.cascadeAll = function (node) {
    node.setCascadeOpacityEnabled(true);
    var kids = node.getChildren();
    for (var i = 0; i < kids.length; i++) RP.cascadeAll(kids[i]);
};

/* == Ảnh theo mùa của game (anh 09/11/2026) ================================================================================
 * "game skwer sort banner và feature thay đổi theo theme in game (noel và halloween)": ô lưới, ảnh bìa, banner feature của
 * game có mục ở đây đổi sang bản <Id>_<mùa>.<đuôi> khi mùa đang chạy khác `base` (ảnh gốc). Mùa tính như chính game —
 * portal không nạp code game nên chép luật về đây. Thiếu file bản mùa thì giữ ảnh gốc.
 */
RP.SEASON = {
    SkewerSort: {
        base: "noel",
        // KHỚP SSArt.seasonTheme / themeFor + SSSave (khoá 'ss_profile', theme 'auto' | 'halloween' | 'noel' = cheat ép)
        season: function () {
            var pick = null;
            try {
                var p = JSON.parse(cc.sys.localStorage.getItem("ss_profile") || "null");
                pick = p && p.theme;
            } catch (e) {
                pick = null;
            }
            if (pick === "halloween" || pick === "noel") return pick;
            var d = new Date(), m = d.getMonth() + 1, day = d.getDate();
            return m >= 2 && (m < 11 || (m === 11 && day <= 15)) ? "halloween" : "noel";
        },
        // sao loé trên logo banner feature của bản mùa (đv lòng banner, như GameList glint); bản gốc dùng game.glint
        glint: { halloween: [[60, 85], [230, 150]] }
    }
};
RP._seasonNow = {};     // id -> { s: mùa, t: lúc tra } (hồ sơ game đổi khi chơi: quá 3 s thì tra lại)
RP._seasonHas = {};     // đường dẫn bản mùa -> có file không

RP.seasonOf = function (id) {
    var c = RP._seasonNow[id], now = Date.now();
    if (!c || now - c.t > 3000) c = RP._seasonNow[id] = { s: RP.SEASON[id].season(), t: now };
    return c.s;
};

/** Ảnh `f` của game theo mùa: ".../<Id>.<đuôi>" -> ".../<Id>_<mùa>.<đuôi>" nếu có file, không thì giữ `f`. */
RP.seasonFile = function (f) {
    var m = f && /^(.*\/)([A-Za-z0-9]+)(\.[a-z]+)$/.exec(f);
    if (!m || !RP.SEASON.hasOwnProperty(m[2])) return f;
    var s = RP.seasonOf(m[2]);
    if (s === RP.SEASON[m[2]].base) return f;
    var alt = m[1] + m[2] + "_" + s + m[3];
    if (!RP._seasonHas.hasOwnProperty(alt)) RP._seasonHas[alt] = jsb.fileUtils.isFileExist(alt);
    return RP._seasonHas[alt] ? alt : f;
};

/** Sao loé banner feature: bản mùa đang dùng có glint riêng (RP.SEASON.<Id>.glint) thì lấy nó, không thì game.glint. */
RP.seasonGlint = function (game) {
    var m = game.banner && /([A-Za-z0-9]+)\.[a-z]+$/.exec(game.banner);
    if (m && RP.SEASON.hasOwnProperty(m[1]) && RP.seasonFile(game.banner) !== game.banner) {
        var g = (RP.SEASON[m[1]].glint || {})[RP.seasonOf(m[1])];
        if (g) return g;
    }
    return game.glint || [];
};

/* == Nạp trước ảnh menu (anh 09/11/2026) ===================================================================================
 * "loading ở gui splash có thể load trước data để vào game click vào các tab thì gui action mượt mà": đổi tab thì luồng
 * chính phải giải mã tranh nhóm (1080 x 1620), ảnh ô của lưới mới và tới 7 banner băng chuyền mới -> khựng. Splash JS gọi
 * RP.preloadMenu: cc.textureCache.addImageAsync LẦN LƯỢT (luồng nền giải mã, xong ảnh này mới gọi ảnh kế — không dồn
 * hàng) tranh 3 nhóm của khung giờ, rồi từng tab: banner băng chuyền sẽ bốc (rpPickFeatured, cùng hạt giống RP.carSeed
 * với menu) + PRELOAD_TILES ô đầu lưới. Vào menu chưa xong thì nạp tiếp; ảnh nào menu cần trước thì menu tự nạp như cũ.
 */
RP.carSeed = Math.floor(Math.random() * 100000);   // suggestSeed của mọi menu trong phiên: splash bốc trùng banner
RP.PRELOAD_TILES = 9;    // 3 hàng đầu lưới
RP._preload = null;

/** Ngữ cảnh mượn hàm menu (rpPickFeatured / rpTileArt) ngoài menu: danh sách tab `e`, khoá game như applySystemFilter. */
RP.preloadCtx = function (P, e, list) {
    var ctx = Object.create(P);
    ctx.gameList = list;
    ctx.suggestSeed = RP.carSeed;
    ctx.gameKeyOf = function (g) {
        if (e.native === false || !g || g.system) return P.gameKeyOf.call(this, g);
        return P.gameKeyOf.call(this, { system: e.id, path: g.path, name: g.name });
    };
    return ctx;
};

RP.preloadMenu = function () {
    if (RP._preload) return;
    var t0 = Date.now(), D = RP.D, P = GuiRetroGamesPortrait.prototype, steps = [], work = 0;
    var st = RP._preload = { files: [], at: 0, busy: false, listed: false };
    // một ảnh một lượt; liệt kê chưa xong mà hàng đợi cạn thì chờ add() gọi lại
    var pump = function () {
        if (st.busy) return;
        if (st.at >= st.files.length) {
            if (st.listed) cc.log("RP.preloadMenu: xong " + st.files.length + " ảnh sau " + (Date.now() - t0) + " ms");
            return;
        }
        st.busy = true;
        cc.textureCache.addImageAsync(st.files[st.at++], function () {
            st.busy = false;
            pump();
        });
    };
    var seen = {};
    var add = function (f) {
        if (!f || seen[f]) return;
        seen[f] = 1;
        if (jsb.fileUtils.isFileExist(f)) {
            st.files.push(f);
            pump();
        }
    };
    var real = GameUtils.NUMBER_PLAY_REQUIRED_BEFORE_SHOW_REAL_ICON === 0;
    steps.push(function () {
        var G = ["retro", "casual", "cards"];
        for (var i = 0; i < G.length; i++) add(D.BG + G[i] + D.BG_SUF + ".webp");
    });
    EmulatorSystems.forEach(function (e) {
        if (e.reviewOnly) return;
        steps.push(function () {
            var list = e.list() || [], j;
            if (!list.length) return;
            var ctx = RP.preloadCtx(P, e, list), picks = P.rpPickFeatured.call(ctx);
            for (j = 0; j < picks.length; j++) {
                var g = picks[j];
                if (g.banner && jsb.fileUtils.isFileExist(g.banner)) add(RP.seasonFile(g.banner));
                else if (g.res) add(RP.seasonFile(P.rpTileArt.call(ctx, g.res)));
            }
            // ô lưới chỉ hiện ảnh thật với game js / web hoặc khi luật số lượt chơi đã tắt (rpPaintTile)
            for (j = 0; j < list.length && j < RP.PRELOAD_TILES; j++) {
                var t = list[j];
                if (t && t.res && (real || t.type === "js" || t.type === "web"))
                    add(RP.seasonFile(P.rpTileArt.call(ctx, t.res)));
            }
        });
    });
    // Liệt kê MỖI NHỊP một tab (setTimeout 0): cả lượt ~2 s trên BlueStacks mới khởi động, dồn một chỗ thì splash đứng hình.
    var step = function () {
        var f = steps.shift();
        if (!f) {
            st.listed = true;
            cc.log("RP.preloadMenu: " + st.files.length + " ảnh, liệt kê " + work + " ms");
            pump();
            return;
        }
        var t = Date.now();
        try {
            f();
        } catch (err) {
            cc.log("RP.preloadMenu: " + err);
        }
        work += Date.now() - t;
        setTimeout(step, 0);
    };
    step();
};

/** Nhóm tab: cards -> cards; casual, pixel -> casual; mọi hệ máy còn lại (kể cả hệ máy thêm sau) -> retro. */
RP.groupOf = function (id) {
    return id === "cards" ? "cards" : (id === "casual" || id === "pixel") ? "casual" : "retro";
};

RP._groupSaved = null;     // nội dung file nhóm lần đọc / ghi gần nhất; null = chưa đọc

RP.groupPath = function () {
    return jsb.fileUtils.getWritablePath() + RP.D.GROUP_FILE;
};

/** Lưu nhóm tab đang mở cho splash lần mở app sau (C++ + JS). Chỉ ghi khi đổi. */
RP.saveGroup = function (g) {
    try {
        var path = RP.groupPath();
        if (RP._groupSaved === null)
            RP._groupSaved = jsb.fileUtils.isFileExist(path) ? jsb.fileUtils.getStringFromFile(path) : "";
        if (RP._groupSaved === g) return;
        jsb.fileUtils.writeStringToFile(g, path);
        RP._groupSaved = g;
    } catch (e) {
        cc.log("RP.saveGroup: " + e);
    }
};

/** Tagline splash cho nhóm `grp`: chỉ câu có trong GuiSplash.TAGLINES (RP.D.TAGS lọc lại); nhóm lạ thì cả danh sách. */
RP.splashTagline = function (grp) {
    var all = GuiSplash.TAGLINES, pick = RP.D.TAGS[grp] || [], ok = [], i;
    for (i = 0; i < pick.length; i++) if (all.indexOf(pick[i]) >= 0) ok.push(pick[i]);
    if (!ok.length) ok = all;
    return ok[Math.floor(Math.random() * ok.length)];
};

/* -- thông báo bay giữa màn (UIUtils.flyText) ----------------------------- */

/**
 * Thông báo bay giữa màn bản dọc D (anh 09/11 "Text thông báo bay giữa màn hình của game menu cần vẽ và sửa lại cho đẹp
 * hơn, wow hơn và hợp với theme hơn, nhờ codex nhé"), thay viên đen + chữ Paytone viền nâu kiểu kẹo của UIUtils.flyText.
 * - Ảnh Codex k_toast (tools/rp_d_assets.py toast): viên kính graphite viền bạc kéo ngang (Scale9) + huy hiệu neon theo
 *   loại tin RP.toastKind: tải (xanh) / xong (bạc hà) / lỗi (san hô).
 * - Chữ Nunito Black trắng vẽ cỡ x Q rồi thu (chữ TTF mờ), tên game (accent) tô màu loại tin; dài thì bẻ hai dòng ở từ
 *   cho hai dòng cân nhất, vẫn dài thì thu.
 * - Vào: viên bung 0,6 -> 1,06 -> 1, quầng màu loại tin quanh viên loé rồi dịu, huy hiệu xoay bật + quầng, chữ hiện lần
 *   lượt từng từ, vệt sáng lướt trên mặt kính (DƯỚI chữ, cắt trong đoạn thẳng của viên), hai sao loé. Đứng rồi trôi lên
 *   mờ đi như bản cũ. Tin mới THAY tin đang hiện (cùng tag UIUtils.FLY_TAG, lớp LAYER_LOADING).
 */
RP.TOAST = {
    PLATE: { file: "res/portrait/rpd_toast.webp", cap: [140, 60, 4, 80], k: 2 },  // 2x 306 x 201: hai đầu ghép sát
    H: 100.5,           // cao ảnh viên (đv): thân ~96 + lề trong suốt
    ICON_X: 50,         // tâm huy hiệu cách mép trái viên = tâm đầu tròn trái
    ICON: 84,           // thân huy hiệu (đv); ảnh rpd_toast_<loại> 2x
    TEXT_L: 112,        // mép trái viên -> chữ
    TEXT_R: 48,         // chữ -> mép phải viên
    MIN_W: 420,
    MARGIN: 36,         // viên cách mép màn tối thiểu
    SIZE: 36,
    Q: 2,
    LINE_H: 46,
    ONE_LINE_K: 0.85,   // thu tới mức này mà vừa một dòng thì không bẻ
    SHINE_W: 150,
    COLORS: { dl: cc.color(96, 196, 255), ok: cc.color(110, 240, 170), warn: cc.color(255, 122, 110) },
    T_IN: 0.32,
    HOLD: 1.6,
    T_OUT: 0.4,
    RISE: 33
};

/** Loại tin theo câu: lỗi / xong / còn lại là đang tải. */
RP.toastKind = function (text) {
    var t = String(text).toUpperCase();
    if (/FAIL|ERROR|NO INTERNET|NOT |TOO MANY/.test(t)) return "warn";
    if (/READY|DONE|SUCCESS|COMPLETE/.test(t)) return "ok";
    return "dl";
};

RP.flyText = function (text, accent) {
    var T = RP.TOAST, K = RP.K, W = cc.winSize.width, H = cc.winSize.height, Q = T.Q, i, k;
    text = String(text || "");
    var kind = RP.toastKind(text), col = T.COLORS[kind];
    // Mỗi từ một nhãn (tô màu + bẻ dòng theo từ); từ nằm trong đoạn `accent` = tên game.
    var at = accent ? text.indexOf(accent) : -1, end = at >= 0 ? at + accent.length : -1;
    var labels = [], ws = [], acc = [], re = /\S+/g, m;
    while ((m = re.exec(text)) !== null) {
        var lb = new ccui.Text(m[0], K.FONT, T.SIZE * Q);
        acc.push(at >= 0 && m.index >= at && m.index < end);
        lb.setTextColor(acc[acc.length - 1] ? col : RP.WHITE);
        lb.enableShadow(cc.color(0, 0, 0, 170), cc.size(0, -2 * Q), 0);
        lb.setScale(1 / Q);
        lb.setAnchorPoint(0, 0.5);
        labels.push(lb);
        ws.push(lb.getContentSize().width / Q);
    }
    if (!labels.length) return;
    if (!RP._toastSpace) {
        RP._toastSpace = (new ccui.Text("X X", K.FONT, T.SIZE * Q).getContentSize().width
            - new ccui.Text("XX", K.FONT, T.SIZE * Q).getContentSize().width) / Q;
    }
    var sp = RP._toastSpace, n = labels.length;
    var lineW = function (a, b) {
        var w = 0;
        for (var j = a; j < b; j++) w += ws[j] + (j > a ? sp : 0);
        return w;
    };
    // Bẻ hai dòng khi một dòng phải thu dưới ONE_LINE_K; chỗ bẻ cho hai dòng cân nhất, tránh cắt giữa tên game.
    var textMax = W - 2 * T.MARGIN - T.TEXT_L - T.TEXT_R, cut = n;
    if (lineW(0, n) * T.ONE_LINE_K > textMax && n > 1) {
        var best = -1;
        for (i = 1; i < n; i++) {
            var mw = Math.max(lineW(0, i), lineW(i, n)) + (acc[i - 1] && acc[i] ? 10000 : 0);
            if (best < 0 || mw < best) { best = mw; cut = i; }
        }
    }
    var lines = cut < n ? [[0, cut], [cut, n]] : [[0, n]], tw = 0;
    for (i = 0; i < lines.length; i++) tw = Math.max(tw, lineW(lines[i][0], lines[i][1]));
    var sc = tw > textMax ? textMax / tw : 1;
    var pw = Math.max(T.MIN_W, T.TEXT_L + tw * sc + T.TEXT_R), ph = T.H + (lines.length - 1) * T.LINE_H;
    var left = -pw / 2, aw = pw - T.TEXT_L - T.TEXT_R;

    var layer = gv.layerMgr.getLayerByIndex(LayerId.LAYER_LOADING);
    // Tìm tin đang hiện bằng tag, không giữ tham chiếu JS (node đã xoá mà gọi qua wrapper cũ là "Invalid Native Object").
    var old = layer.getChildByTag(UIUtils.FLY_TAG), replacing = !!old;
    if (old) {
        old.stopAllActions();
        old.removeFromParent();
    }
    var holder = new cc.Node();
    holder.setCascadeOpacityEnabled(true);
    holder.setTag(UIUtils.FLY_TAG);
    holder.setPosition(W / 2, H / 2);
    layer.addChild(holder);
    var pop = new cc.Node();            // phần bung (scale); holder lo mờ + trôi
    pop.setCascadeOpacityEnabled(true);
    holder.addChild(pop);

    var glow = RP.s9(K.S9.glow, pw + 64, ph + 64);
    glow.setColor(col);
    glow.setOpacity(0);
    pop.addChild(glow, 0);
    glow.runAction(cc.sequence(cc.delayTime(0.05), cc.fadeTo(0.2, 255), cc.fadeTo(0.7, 150)));
    pop.addChild(RP.s9(T.PLATE, pw, ph), 1);

    // Vệt sáng trên mặt kính: cắt trong đoạn thẳng của viên bằng ClippingNode stencil chữ nhật vẽ MỘT lần, hoà screen
    // nhẹ, nằm dưới chữ + huy hiệu.
    var x0 = left + ph / 2, x1 = -left - ph / 2, hy = ph / 2 - 7, wc = cc.color(255, 255, 255, 255);
    var st = new cc.DrawNode();
    st.drawPoly([cc.p(x0, -hy), cc.p(x1, -hy), cc.p(x1, hy), cc.p(x0, hy)], wc, 0, wc);
    var clip = new cc.ClippingNode(st);
    pop.addChild(clip, 2);
    var band = new cc.Sprite(K.SHINE), bs = band.getContentSize();
    band.setScale(T.SHINE_W / bs.width, (ph + 80) / bs.height);
    band.setRotation(22);
    band.setBlendFunc(cc.ONE, cc.ONE_MINUS_SRC_COLOR);
    band.setOpacity(0);
    band.setPosition(x0 - T.SHINE_W, 0);
    clip.addChild(band);
    band.runAction(cc.sequence(cc.delayTime(T.T_IN + 0.05), cc.spawn(
        cc.moveTo(0.8, x1 + T.SHINE_W, 0).easing(cc.easeSineInOut()),
        cc.sequence(cc.fadeTo(0.2, 110), cc.delayTime(0.4), cc.fadeTo(0.2, 0)))));

    var ix = left + T.ICON_X;
    var halo = new cc.Sprite(K.HALO);
    halo.setColor(col);
    halo.setScale(T.ICON * 1.9 / halo.getContentSize().width);
    halo.setPosition(ix, 0);
    halo.setOpacity(0);
    pop.addChild(halo, 3);
    halo.runAction(cc.sequence(cc.delayTime(0.12), cc.fadeTo(0.18, 220), cc.fadeTo(0.6, 90)));
    var icon = new cc.Sprite("res/portrait/rpd_toast_" + kind + ".webp");
    icon.setPosition(ix, 0);
    icon.setScale(0);
    icon.setRotation(-120);
    pop.addChild(icon, 4);
    icon.runAction(cc.sequence(cc.delayTime(0.1), cc.spawn(cc.scaleTo(0.34, 0.5).easing(cc.easeBackOut()),
        cc.rotateTo(0.34, 0).easing(cc.easeBackOut()))));

    // Chữ: hiện lần lượt từng từ (mờ -> rõ + nhích lên). Nunito: tâm chữ hoa cao hơn tâm hộp 0,0235 em -> hạ một chút.
    var txt = new cc.Node();
    txt.setCascadeOpacityEnabled(true);
    txt.setScale(sc);
    txt.setPosition(left + T.TEXT_L, -0.0235 * T.SIZE);
    pop.addChild(txt, 5);
    var nth = 0;
    for (i = 0; i < lines.length; i++) {
        var a = lines[i][0], b = lines[i][1], x = (aw / sc - lineW(a, b)) / 2;
        var y = ((lines.length - 1) / 2 - i) * T.LINE_H;
        for (k = a; k < b; k++) {
            labels[k].setPosition(x, y - 10);
            labels[k].setOpacity(0);
            txt.addChild(labels[k]);
            labels[k].runAction(cc.sequence(cc.delayTime(0.12 + 0.035 * nth++), cc.spawn(cc.fadeIn(0.18),
                cc.moveBy(0.22, 0, 10).easing(cc.easeSineOut()))));
            x += ws[k] + sp;
        }
    }

    // Hai sao loé: góc trên phải + dưới trái của viên.
    var sparks = [[-left - ph * 0.45, ph * 0.38, T.T_IN + 0.1], [left + ph * 1.05, -ph * 0.4, T.T_IN + 0.45]];
    for (i = 0; i < sparks.length; i++) {
        var sk = new cc.Sprite(K.SPARKLE);
        sk.setPosition(sparks[i][0], sparks[i][1]);
        sk.setScale(0);
        pop.addChild(sk, 6);
        sk.runAction(cc.sequence(cc.delayTime(sparks[i][2]), cc.spawn(cc.scaleTo(0.18, 0.55).easing(cc.easeSineOut()),
            cc.rotateBy(0.5, 90)), cc.scaleTo(0.3, 0).easing(cc.easeSineIn())));
    }

    if (replacing) {
        pop.setScale(1.04);
        pop.runAction(cc.scaleTo(0.15, 1).easing(cc.easeSineOut()));
        holder.runAction(cc.sequence(cc.delayTime(T.HOLD), cc.fadeOut(T.T_OUT), cc.removeSelf()));
        holder.runAction(cc.moveBy(T.HOLD + T.T_OUT, 0, T.RISE));
    } else {
        pop.setScale(0.6);
        pop.runAction(cc.sequence(cc.scaleTo(0.2, 1.06).easing(cc.easeSineOut()),
            cc.scaleTo(0.12, 1).easing(cc.easeSineInOut())));
        holder.setOpacity(0);
        holder.runAction(cc.sequence(cc.fadeIn(0.16), cc.delayTime(T.T_IN - 0.16 + T.HOLD), cc.fadeOut(T.T_OUT),
            cc.removeSelf()));
        holder.runAction(cc.moveBy(T.T_IN + T.HOLD + T.T_OUT, 0, T.RISE));
    }
};

// UIUtils.flyText (Utils/UIUtils.js) dùng chung mọi bản app: chỉ bản dọc đổi sang RP.flyText, xét lúc GỌI.
RP._flyTextBase = UIUtils.flyText;
UIUtils.flyText = function (text, accent) {
    if (GameUtils.PORTRAIT_PORTAL) return RP.flyText(text, accent);
    return RP._flyTextBase(text, accent);
};

/**
 * Nhóm tab mặc định khi chưa lưu nhóm nào (cài mới): nhóm của tab chứa game chủ (GameUtils.MAIN_GAME_SCENE), không có
 * game chủ thì retro (anh 11/12/2026, Retro Console iOS: splash + nền menu lúc mới cài ra lá bài / casual là sai).
 */
RP.defaultGroup = function () {
    var proto = (typeof GuiRetroGames !== "undefined") ? GuiRetroGames.prototype : null;
    var tab = (proto && proto.mainGameTab) ? proto.mainGameTab() : "";
    return tab ? RP.groupOf(tab) : "retro";
};

/** Nhóm tab mở gần nhất; chưa có file (cài mới) / hỏng thì RP.defaultGroup. */
RP.savedGroup = function () {
    var g = null;
    try {
        var path = RP.groupPath();
        if (jsb.fileUtils.isFileExist(path)) g = String(jsb.fileUtils.getStringFromFile(path)).replace(/\s+/g, "");
    } catch (e) {
        g = null;
    }
    return (g === "retro" || g === "casual" || g === "cards") ? g : RP.defaultGroup();
};

RP._groupShown = null;     // nhóm tranh menu đang hiện (rpPaintBg); review / lưới pixel hiện casual mà không lưu

/** Nhóm tab đang mở: tranh menu đang hiện, chưa có thì lần ghi / đọc file gần nhất, chưa có nữa thì đọc file. */
RP.curGroup = function () {
    var g = RP._groupShown || RP._groupSaved;
    return (g === "retro" || g === "casual" || g === "cards") ? g : RP.savedGroup();
};

/** Cắt đa giác lồi `pts` vào khung ±hx x ±hy (Sutherland–Hodgman, bốn cạnh khung); ra đa giác lồi, có thể rỗng. */
RP.clipPoly = function (pts, hx, hy) {
    var out = pts, k, i;
    var planes = [[true, -1, hx], [true, 1, hx], [false, -1, hy], [false, 1, hy]];   // [trục x?, dấu, giới hạn]
    for (k = 0; k < planes.length && out.length; k++) {
        var onX = planes[k][0], sg = planes[k][1], lim = planes[k][2], inp = out, n = inp.length;
        out = [];
        for (i = 0; i < n; i++) {
            var p = inp[i], q = inp[(i + 1) % n];
            var dp = sg * (onX ? p.x : p.y) - lim, dq = sg * (onX ? q.x : q.y) - lim;
            if (dp <= 0) out.push(p);
            if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) {
                var t = dp / (dp - dq);
                out.push(cc.p(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t));
            }
        }
    }
    return out;
};

/**
 * DrawNode giả cho hàm vẽ icon 8-bit (CasualGameIcons.js chỉ gọi năm hàm dưới): mọi hình cắt vào khung ±hx x ±hy rồi
 * mới vẽ lên `dn`. Ô dọc hẹp hơn ảnh bìa ngang (1,12 S so với 1,34 S) nên vài hình sát mép lòi ra ngoài viền (tán cây
 * Metal Shooter -1,3 S); ClippingNode cho từng ô thì tốn stencil mỗi khung.
 */
RP.clipDraw = function (dn, hx, hy) {
    var poly = function (pts, fill, w, border) {
        var p = RP.clipPoly(pts, hx, hy);
        if (p.length >= 3) dn.drawPoly(p, fill, w, border);
    };
    return {
        drawPoly: poly,
        drawSolidRect: function (a, b, color) {
            poly([cc.p(a.x, a.y), cc.p(b.x, a.y), cc.p(b.x, b.y), cc.p(a.x, b.y)], color, 0, color);
        },
        drawTriangle: function (a, b, c, color) {
            poly([a, b, c], color, 0, color);
        },
        drawSolidCircle: function (c, r, angle, segs) {
            var color = arguments[arguments.length - 1], pts = [], n = Math.max(3, segs | 0);
            for (var i = 0; i < n; i++) {
                var a = angle + 2 * Math.PI * i / n;
                pts.push(cc.p(c.x + r * Math.cos(a), c.y + r * Math.sin(a)));
            }
            poly(pts, color, 0, color);
        },
        drawSegment: function (a, b, r, color) {
            // Liang–Barsky: phần đoạn thẳng nằm trong khung (đầu tròn bán kính r còn lấn r, không đáng kể)
            var dx = b.x - a.x, dy = b.y - a.y, t0 = 0, t1 = 1;
            var P = [-dx, dx, -dy, dy], Q = [a.x + hx, hx - a.x, a.y + hy, hy - a.y];
            for (var i = 0; i < 4; i++) {
                if (P[i] === 0) {
                    if (Q[i] < 0) return;
                    continue;
                }
                var t = Q[i] / P[i];
                if (P[i] < 0) {
                    if (t > t1) return;
                    if (t > t0) t0 = t;
                } else {
                    if (t < t0) return;
                    if (t < t1) t1 = t;
                }
            }
            dn.drawSegment(cc.p(a.x + t0 * dx, a.y + t0 * dy), cc.p(a.x + t1 * dx, a.y + t1 * dy), r, color);
        }
    };
};

/** Huy hiệu tải neon (thay đám mây kẹo) cho node cha KHÔNG phóng: thân RP.D.DL_BADGE_D đv. */
RP.dlBadge = function () {
    var sp = new cc.Sprite(RP.D.DL_BADGE);
    sp.setScale(0.5 * RP.D.DL_BADGE_D / RP.TOAST.ICON);
    return sp;
};

/**
 * Khối 9-slice w x h đơn vị theo `spec` (RP.K.S9), neo giữa. `file` thay ảnh của spec (viên tab mỗi tab một ảnh).
 * Ảnh 2x: dựng cỡ x2 rồi setScale(0.5) — muốn đổi cỡ về sau thì setContentSize(w * 2, h * 2).
 */
RP.s9 = function (spec, w, h, file) {
    var k = spec.k || 1, c = spec.cap, f = file || spec.file;
    var S9 = (typeof ccui !== "undefined" && ccui.Scale9Sprite) ? ccui.Scale9Sprite
           : (typeof cc !== "undefined" && cc.Scale9Sprite) ? cc.Scale9Sprite : null;
    if (S9) {
        var sp = new S9(f);
        if (sp.setCapInsets) sp.setCapInsets(cc.rect(c[0], c[1], c[2], c[3]));
        sp.setContentSize(cc.size(w * k, h * k));
        if (k !== 1) sp.setScale(1 / k);
        return sp;
    }
    var fb = new cc.Sprite(f), sz = fb.getContentSize();
    fb.setScaleX(w / sz.width);
    fb.setScaleY(h / sz.height);
    return fb;
};

/**
 * Quầng mềm hình VIÊN THUỐC ôm khối w x h (w >= h, hai đầu tròn bán kính h / 2), neo giữa: rp_halo (quầng tròn 256,
 * alpha theo bán kính) 9-slice nắp 127 + dải giữa 2 px, kéo NGANG thành sống dài w - h, rồi setScale(m). Alpha tại mỗi
 * điểm = alpha quầng tròn ở khoảng cách tới sống / m -> mọi đường đồng mức là viên thuốc cùng sống với khối, cách viền
 * đều ở mọi góc / cạnh (rp_glow 9-slice nắp 58 bo góc nhỏ: quầng lộ hình chữ nhật). m lớn = nở rộng + sáng hơn ở viền.
 */
RP.pillGlow = function (w, h, m) {
    var sp = RP.s9({ file: RP.K.HALO, cap: [127, 127, 2, 2], k: 1 }, Math.max(w - h, 0) / m + 256, 256);
    sp.setScale(m);
    return sp;
};

/*
 * Nền MỜ của banner YOU MIGHT LIKE dựng ngay trên máy từ CHÍNH ảnh bìa (anh 23/10: bản nền mờ nướng sẵn rp_blur.jpg
 * nặng 447 KB và là bản sao của ảnh bìa, "tận dụng 1 nguồn"). Ảnh bìa phủ kín lòng banner (x1,35, dời phải 12% như
 * demo) vẽ qua shader Gaussian 7x7 vào một RenderTexture 94 x 40; khung SAU (lệnh vẽ RT chạy lúc renderer vẽ khung)
 * đọc ra cc.Image rồi nạp thành texture khoá "rpblur:" + đường dẫn bìa; banner phóng texture đó lên bilinear — đúng
 * đường cũ của ô 94 x 40 (Gaussian 7 px banner = 2,2 texel bìa). Mỗi bìa làm MỘT lần mỗi phiên, mỗi khung tối đa một
 * lần vẽ + một lần đọc (RP.blurPump, gọi từ rpCarTick); vẽ xong thì banner không tốn gì thêm mỗi khung.
 *
 * Mất context GL: texture nạp từ Image nằm trong VolatileTextureMgr nên engine tự nạp lại (RenderTexture tự giữ nội
 * dung chỉ khi nằm trong scene đang chạy — lý do ngày trước phải nướng sẵn). RT + program của bộ làm mờ thì chết:
 * dựng lại cái mới, RT cũ GIỮ NGUYÊN không release (huỷ nó là glDelete số hiệu FBO / texture cũ, có thể trùng đúng
 * đồ vật mới của context mới). Không có GLProgram hoặc shader lỗi: banner giữ nền gradient.
 */
RP.BLUR = { W: 94, H: 40, BAN_W: 702, BAN_H: 308, ZOOM: 1.35, SHIFT: 0.12, STEP: 1.9, SIGMA: 2.2 };
RP._blurQ = [];
RP._blurDead = [];

RP.blurKey = function (res) { return "rpblur:" + res; };

/** Texture nền mờ của ảnh bìa `res` nếu đã làm xong, không thì null. */
RP.blurTexture = function (res) {
    return res ? cc.textureCache.getTextureForKey(RP.blurKey(res)) : null;
};

/** Xếp hàng làm nền mờ cho `res` (bỏ qua nếu đã có / đang chờ / máy không dựng được shader). */
RP.blurRequest = function (res) {
    if (!res || RP._blurProg === null || RP.blurTexture(res)) return;
    for (var i = 0; i < RP._blurQ.length; i++) if (RP._blurQ[i].res === res) return;
    RP._blurQ.push({ res: res, frame: -1, sp: null });
};

/** Program làm mờ: 49 lần lấy mẫu cách 1,9 texel (bilinear gộp 2x2), trọng số Gaussian sigma 2,2 texel. */
RP._blurProgram = function () {
    if (RP._blurProg !== undefined) return RP._blurProg;
    RP._blurProg = null;
    if (typeof cc === "undefined" || !cc.GLProgram || !cc.GLProgram.createWithByteArrays) return null;
    var B = RP.BLUR, g = [], sum = 0, i, j;
    for (i = -3; i <= 3; i++) {
        g.push(Math.exp(-(B.STEP * i) * (B.STEP * i) / (2 * B.SIGMA * B.SIGMA)));
        sum += g[g.length - 1];
    }
    var vsh = "attribute vec4 a_position;\nattribute vec2 a_texCoord;\nattribute vec4 a_color;\n" +
              "#ifdef GL_ES\nvarying lowp vec4 v_fragmentColor;\nvarying highp vec2 v_texCoord;\n" +
              "#else\nvarying vec4 v_fragmentColor;\nvarying vec2 v_texCoord;\n#endif\n" +
              "void main() {\n    gl_Position = CC_PMatrix * a_position;\n    v_fragmentColor = a_color;\n" +
              "    v_texCoord = a_texCoord;\n}\n";
    var fsh = ["#ifdef GL_ES", "#ifdef GL_FRAGMENT_PRECISION_HIGH", "precision highp float;", "#else",
               "precision mediump float;", "#endif", "#endif",
               "varying vec4 v_fragmentColor;", "varying vec2 v_texCoord;", "uniform vec2 u_step;",
               "void main() {", "    vec4 c = vec4(0.0);"];
    for (i = -3; i <= 3; i++) {
        for (j = -3; j <= 3; j++) {
            fsh.push("    c += texture2D(CC_Texture0, v_texCoord + vec2(" + i.toFixed(1) + ", " + j.toFixed(1) +
                     ") * u_step) * " + (g[i + 3] * g[j + 3] / (sum * sum)).toFixed(6) + ";");
        }
    }
    fsh.push("    gl_FragColor = c * v_fragmentColor;", "}");
    try {
        var p = cc.GLProgram.createWithByteArrays(vsh, fsh.join("\n"));
        if (p) {
            p.retain();
            RP._blurProg = p;
        }
    } catch (e) {
        cc.log("RP.blurProgram: " + e);
    }
    return RP._blurProg;
};

/** Vẽ ảnh bìa của `job` qua shader vào RT (lệnh chạy lúc renderer vẽ khung này). false = không làm được. */
RP._blurRender = function (job) {
    var B = RP.BLUR, prog = RP._blurProgram();
    if (!prog) return false;
    if (!RP._blurRT) {
        RP._blurRT = new cc.RenderTexture(B.W, B.H);
        RP._blurRT.retain();
    }
    var tex = cc.textureCache.addImage(job.res);
    if (!tex) return false;
    var ts = tex.getContentSize();
    // Phủ kín lòng banner rồi phóng thêm 1,35, dời ảnh sang phải 12% bề ngang (nhân vật lộ ra sau chữ, như demo).
    var s = Math.max(B.BAN_W / ts.width, B.BAN_H / ts.height) * B.ZOOM, cw = B.BAN_W / s, ch = B.BAN_H / s;
    var x = Math.max(0, Math.min(ts.width - cw, (ts.width - cw) / 2 - B.SHIFT * cw)), y = (ts.height - ch) / 2;
    var sp = new cc.Sprite(tex, cc.rect(x, y, cw, ch));
    sp.retain();
    job.sp = sp;
    // RenderTexture::begin đổi phép chiếu để 1 đơn vị thiết kế = (px khung / đơn vị) texel RT: bù cho sprite phủ đúng
    // B.W x B.H texel.
    var win = cc.director.getWinSize(), px = cc.director.getWinSizeInPixels();
    var kx = win.width / px.width, ky = win.height / px.height;
    sp.setScaleX(B.W * kx / cw);
    sp.setScaleY(B.H * ky / ch);
    sp.setPosition(B.W * kx / 2, B.H * ky / 2);
    var st = cc.GLProgramState.getOrCreateWithGLProgram(prog);
    st.setUniformVec2("u_step", { x: B.STEP / ts.width, y: B.STEP / ts.height });
    sp.setGLProgramState(st);
    var rt = RP._blurRT, begun = false;
    cc.director.pushMatrix(0);                                     // MATRIX_STACK_MODELVIEW
    try {
        cc.director.loadIdentityMatrix(0);
        // Bọc JSB của beginWithClear luôn chuyển 6 tham số (MDShader): thiếu depth / stencil là RT không mở.
        rt.beginWithClear(0, 0, 0, 1, 1, 0);
        begun = true;
        sp.visit();
    } finally {
        if (begun) rt.end();
        cc.director.popMatrix(0);
    }
    job.frame = cc.director.getTotalFrames();
    return true;
};

/**
 * Mỗi khung: đọc kết quả lượt vẽ của khung trước (nếu có), rồi vẽ lượt kế. Trả true khi vừa xong thêm một nền mờ
 * (rpCarTick gắn vào banner đang chờ).
 */
RP.blurPump = function () {
    var q = RP._blurQ, done = false;
    if (!q.length) return false;
    var job = q[0];
    try {
        if (job.frame >= 0) {
            if (cc.director.getTotalFrames() <= job.frame) return false;
            var img = RP._blurRT.newImage();
            if (img) cc.textureCache.addImage(img, RP.blurKey(job.res));
            done = !!img;
            if (job.sp) job.sp.release();
            q.shift();
            job = q[0];
        }
        if (job && !RP._blurRender(job)) q.length = 0;     // không dựng được shader: thôi hẳn, banner giữ gradient
    } catch (e) {
        cc.log("RP.blurPump: " + e);
        q.shift();
    }
    return done;
};

RP._blurLost = function () {
    if (RP._blurProg) {
        try {
            RP._blurProg.reset();
            RP._blurProg.release();
        } catch (e) { /* bỏ */ }
    }
    RP._blurProg = undefined;
    if (RP._blurRT) RP._blurDead.push(RP._blurRT);     // giữ nguyên, không release: xem đầu mục
    RP._blurRT = null;
    for (var i = 0; i < RP._blurQ.length; i++) {
        var j = RP._blurQ[i];
        if (j.sp) {
            try { j.sp.release(); } catch (e) { /* bỏ */ }
        }
        j.sp = null;
        j.frame = -1;
    }
};
// Gắn MỘT lần mỗi tiến trình, gọi qua RP toàn cục: CdnUpdater nạp lại file này ngay trong phiên
// (listener-mot-lan-goi-qua-bien-toan-cuc).
if (typeof cc !== "undefined" && cc.eventManager && !cc._rpBlurLost) {
    cc._rpBlurLost = true;
    cc.eventManager.addCustomListener("event_renderer_recreated", function () {
        if (typeof RP !== "undefined" && RP._blurLost) RP._blurLost();
    });
}

/**
 * Nền gradient từng tab: bốn mốc màu (mép trên, RP_BG_STOP1, RP_BG_STOP2, mép dưới), pha theo màu viên tab (anh: "nền
 * cũng thay đổi theo hơi hướng của tab được chọn"). CASUAL thôi giữ xanh trời của ảnh demo: anh 22/10 "chọn casual
 * nền không đổi thành hồng giống nút" -> hồng của viên CASUAL. Tab lạ rơi về CASUAL.
 */
RP.CANDY_BG = {
    nes: [[96, 64, 230], [150, 128, 252], [232, 214, 252], [246, 238, 253]],
    snes: [[150, 80, 236], [196, 150, 252], [244, 214, 250], [251, 238, 252]],
    gba: [[5, 110, 240], [80, 170, 252], [205, 226, 254], [236, 244, 254]],
    genesis: [[0, 150, 196], [64, 206, 226], [206, 242, 240], [236, 250, 248]],
    ps1: [[24, 160, 110], [100, 214, 160], [214, 244, 224], [238, 251, 242]],
    casual: [[240, 58, 118], [255, 132, 172], [255, 212, 228], [255, 238, 244]],
    cards: [[250, 120, 30], [255, 178, 90], [255, 226, 196], [255, 243, 232]],
    pixel: [[90, 170, 30], [160, 215, 90], [230, 244, 200], [246, 251, 234]]
};

RP.candyBg = function (id) {
    var p = Object.prototype.hasOwnProperty.call(RP.CANDY_BG, id) ? RP.CANDY_BG[id] : RP.CANDY_BG.casual;
    return p.map(function (c) { return cc.color(c[0], c[1], c[2]); });
};

/** Màu nền tại độ cao y (gốc ĐÁY màn) — khớp ba lớp gradient của rpBuildBgSet. */
RP.candyBgAt = function (cols, y, H, s1, s2) {
    var d = H - y, a, b, t;
    if (d <= s1) {
        a = cols[0]; b = cols[1]; t = d / s1;
    } else if (d <= s2) {
        a = cols[1]; b = cols[2]; t = (d - s1) / (s2 - s1);
    } else {
        a = cols[2]; b = cols[3]; t = (d - s2) / Math.max(1, H - s2);
    }
    t = Math.max(0, Math.min(1, t));
    return cc.color(Math.round(a.r + (b.r - a.r) * t), Math.round(a.g + (b.g - a.g) * t),
                    Math.round(a.b + (b.b - a.b) * t));
};

/**
 * Chữ kẹo "<TỪ> GAMES" (đầu trang menu, splash): chữ vàng của từ đầu (rp_title_<từ>.png; thiếu ảnh thì "RETRO") +
 * "GAMES" trắng cách nhau `gap`; một từ (màn review) = logo "GAMES" vàng. Node gốc = tâm, mờ dần cả cụm; .rpW / .rpH =
 * cỡ ở scale 1 của node.
 */
RP.candyTitle = function (text, sc, gap) {
    var K = RP.K, words = String(text || "").toUpperCase().split(" "), files;
    if (words.length < 2) {
        files = [K.LOGO_REVIEW];
        // Chữ "GAMES" vàng của màn review vẽ cùng chiều cao ảnh với chữ tiêu đề (đã đo: 207 px ~ 180 px x 1,15).
        sc *= 0.87;
    } else {
        var first = K.TITLE + words[0].toLowerCase() + ".webp";
        files = [jsb.fileUtils.isFileExist(first) ? first : K.TITLE + "retro.webp", K.TITLE + "games.webp"];
    }
    var art = new cc.Node(), sprites = [], tw = 0, th = 0, i;
    art.setCascadeOpacityEnabled(true);
    for (i = 0; i < files.length; i++) {
        var sp = new cc.Sprite(files[i]);
        sp.setScale(sc);
        sprites.push(sp);
        tw += sp.getContentSize().width * sc + (i ? gap : 0);
        th = Math.max(th, sp.getContentSize().height * sc);
    }
    var x = -tw / 2;
    for (i = 0; i < sprites.length; i++) {
        var w = sprites[i].getContentSize().width * sc;
        sprites[i].setPosition(x + w / 2, 0);
        art.addChild(sprites[i]);
        x += w + gap;
    }
    art.rpW = tw;
    art.rpH = th;
    return art;
};

RP.text = function (str, font, size, color) {
    var t = new ccui.Text(str, font, size);
    t.setColor(color || RP.INK);
    return t;
};

/**
 * Màu theo TAB. Bảy màu chia theo thứ tự dải tab nên hai tab cạnh nhau không bao giờ
 * trùng màu (có PS1 hay không cũng vậy); PIXEL chỉ có ở màn review / chưa mở khoá, dùng
 * lại màu trời. Tab lạ (thêm sau mà quên khai) rơi về màu san hô.
 */
RP.TAB_THEME = {
    nes: 0,       // coral
    snes: 5,      // violet
    gba: 4,       // sky
    genesis: 1,   // yellow
    ps1: 3,       // green
    casual: 6,    // pink
    cards: 2,     // lime
    pixel: 4      // sky
};

RP.themeIndexOf = function (systemId) {
    var i = RP.TAB_THEME[systemId];
    return (typeof i === "number") ? i : 0;
};

/** Bộ màu số idx: {idx, src, main, tint}. Dựng một lần mỗi màu, các nơi dùng chung (chỉ đọc). */
RP._themes = [];
RP.themeAt = function (idx) {
    var n = RP.THEMES.length;
    idx = (idx >= 0 && idx < n) ? Math.floor(idx) : 0;
    if (!RP._themes[idx]) {
        var th = RP.THEMES[idx];
        RP._themes[idx] = {
            idx: idx,
            src: th,
            main: cc.color(th.main[0], th.main[1], th.main[2]),
            tint: cc.color(th.tint[0], th.tint[1], th.tint[2])
        };
    }
    return RP._themes[idx];
};

RP.themePath = function () {
    return jsb.fileUtils.getWritablePath() + RP.THEME_FILE;
};

/** Số màu đã lưu, -1 nếu chưa có (cài mới, hoặc máy từng chạy bản bốc ngẫu nhiên). */
RP.readSavedTheme = function () {
    try {
        var p = RP.themePath();
        if (!jsb.fileUtils.isFileExist(p)) return -1;
        var v = parseInt(jsb.fileUtils.getStringFromFile(p), 10);
        return (v >= 0 && v < RP.THEMES.length) ? v : -1;
    } catch (e) {
        return -1;
    }
};

RP.current = null;     // màu đang dùng: splash, menu, popup cùng đọc
RP.savedIdx = null;    // giá trị trong file; null = chưa đọc

/**
 * Màu lúc MỞ APP (splash JS, và popup lỡ mở trước menu): màu của tab mở gần nhất. APK có
 * splash C++ bản dọc thì C++ đã đọc cùng file đó, tô nền rồi gửi sang qua __boot.splash.rp
 * — dùng đúng số đó cho khỏi lệch màu lúc trao tay. Không có thì đọc file; chưa có file thì
 * suy từ tab lưu (RETRO_LAST_SYSTEM_TAB). Menu dựng xong thì RP.setTheme theo tab thật.
 */
RP.pickTheme = function () {
    if (RP.current) return RP.current;
    var n = RP.THEMES.length, idx = -1, from = "file";
    var bs = (typeof __boot !== "undefined" && __boot && __boot.splash) ? __boot.splash : null;
    if (bs && typeof bs.rp === "number" && bs.rp >= 0 && bs.rp < n) {
        idx = Math.floor(bs.rp);
        from = "splash C++";
    }
    if (RP.savedIdx === null) RP.savedIdx = RP.readSavedTheme();
    if (idx < 0) idx = RP.savedIdx;
    if (idx < 0) {
        from = "tab luu";
        var key = (typeof GuiRetroGames !== "undefined") ? GuiRetroGames.prototype.LAST_TAB_CACHE_KEY : "";
        idx = RP.themeIndexOf((key && CacheUtils.getStringFromKey(key, "")) || "nes");
    }
    RP.current = RP.themeAt(idx);
    cc.log("MENU THEME (doc): " + RP.current.src.name + " (" + from + ")");
    return RP.current;
};

/** Đổi màu đang dùng (popup mở sau đó ăn theo) và lưu cho lần mở app sau (splash C++ + JS). */
RP.setTheme = function (idx) {
    RP.current = RP.themeAt(idx);
    if (RP.savedIdx === null) RP.savedIdx = RP.readSavedTheme();
    if (RP.savedIdx !== RP.current.idx) {
        try {
            jsb.fileUtils.writeStringToFile(String(RP.current.idx), RP.themePath());
            RP.savedIdx = RP.current.idx;
        } catch (e) {
            cc.log("RP.setTheme: khong ghi duoc file mau: " + e);
        }
    }
    return RP.current;
};

/* == Popup theme D (anh duyệt mockup 07/12/2026) ===========================================================================
 * Bốn popup portal (huỷ tải / thử lại tải, ép cập nhật, chấm điểm) + bảng menu ≡ đổi từ kiểu kẹo sang theme D cùng họ với
 * thanh dock một màu + popup NEW GAME PA2 (mockup scratch-mh/popups-d/xem/duyet_popups.jpg; anh: "B nhé, làm đi"):
 *   - thẻ graphite mờ viền bạc mảnh (sáng: ngọc trai viền bạc, chữ navy), bóng mềm; KHÔNG còn quầng màu nhóm tab;
 *   - nút chính = ô đang chọn của dock (tối: viên trắng chữ đen, sáng: viên navy chữ trắng), nút phụ = viên mờ viền mảnh,
 *     RATE GAME = viên xanh lá dịu (biến thể B, anh dặn 09/11 "xanh lá nhẹ nhàng");
 *   - huy hiệu tròn + icon nét theo loại popup (tải / thẻ nhớ / wifi gạch / mây lỗi / vòng cập nhật), icon bật ra sau khi
 *     thẻ zoom xong như năm sao của popup chấm điểm;
 *   - chữ Poppins (Bold: tiêu đề, nút, menu; SemiBold: dòng phụ / lời nhắn) vẽ cỡ x Q rồi thu 1/Q (không setScale > 1).
 * MỘT bộ số đo cho mọi popup (đơn vị màn 1080): tiêu đề đo ĐỈNH CHỮ HOA từ mép trên khung, hai nút cạnh nhau cùng đường
 * chân chữ (chữ nút canh giữa theo chiều cao chữ hoa). Ảnh khối 9-slice: tools/rp_tb_assets.py kiểu, ở đây
 * tools/rp_pp_assets.py (tờ kit Codex nền trong suốt, cắt sạch mép) in ra RP.D.PP / RP.LT.common.PP.
 * LOGIC TỪNG POPUP GIỮ NGUYÊN: phần dựng JSON vẫn chạy (rồi bị ẩn), nút mới gọi đúng hàm xử lý cũ với đúng nút JSON cũ
 * làm sender — onTouchUIEndEvent(this.btnOk)...
 */
RP.PP = {
    W: 860,             // bề ngang thẻ
    PAD_X: 56,          // lề trái / phải chữ trong thẻ
    TOP: 48,            // mép trên thẻ -> đỉnh huy hiệu
    BADGE: 184,         // đường kính huy hiệu
    ICON: 100,          // icon trong huy hiệu: cạnh dài
    BADGE_GAP: 32,      // đáy huy hiệu -> đỉnh chữ hoa tiêu đề
    TITLE: 66,          // cỡ chữ tiêu đề (Poppins Bold, chữ hoa cao ~46)
    SUB: 40,            // dòng phụ (tên game) Poppins SemiBold
    SUB_GAP: 34,        // chân tiêu đề -> đỉnh chữ hoa dòng phụ
    BODY: 40,           // lời nhắn nhiều dòng (ép cập nhật, chấm điểm) Poppins SemiBold
    BODY_LH: 56,        // khoảng cách hai chân dòng lời nhắn
    BODY_GAP: 34,       // chân tiêu đề -> đỉnh chữ hoa dòng lời nhắn đầu
    TEXT_GAP: 70,       // chân dòng chữ cuối -> đỉnh nút
    BTN_H: 110,
    BTN_W: 358,         // hai nút cạnh nhau
    BTN_GAP: 38,
    BTN_W1: 580,        // nút đơn
    BTN_TEXT: 52,       // chữ nút Poppins Bold, canh giữa theo chữ hoa
    BOTTOM: 58,         // đáy nút -> mép dưới thẻ
    // Chấm điểm (mockup B, anh chọn 07/12) to hơn bộ số chung: đo mock_rate_green_* (sao rp_star_gold thân 170/200 thấy
    // 107 rộng, bước 130; lời nhắn 44 / bước dòng 75, lề 46; nút xanh 680 x 122, chữ 64). STAR_TOP / STAR_GAP tính theo khung ảnh sao.
    RATE: { STAR: 126, PITCH: 130, STAR_TOP: 75, STAR_GAP: 32, BODY: 44, BODY_LH: 75, PAD_X: 46, TEXT_GAP: 66, BTN_W: 680, BTN_H: 122,
            BTN_TEXT: 64, BOTTOM: 72 },
    CLOSE: 96,          // nút X: tâm cách hai mép góc trên-phải CLOSE_IN (lòi ra ngoài góc)
    CLOSE_IN: 16,
    CLOSE_SLOP: 24,
    SHADOW: 48,         // bóng mềm S9.glow quanh thẻ (mỗi phía), lệch xuống SHADOW_DY
    SHADOW_DY: 12,
    BODY_MAX: 900,      // lời nhắn dài bất thường cao hơn mức này (màn 1920; trừ theo màn thấp): thu cỡ chữ
    Q: 2,               // chữ vẽ cỡ x Q rồi thu 1/Q
    ASC: 1.05,          // Poppins: đỉnh khung chữ -> chân chữ = 1,05 cỡ (hhea ascender 1050/1000)
    CAP: 0.70,          // chiều cao chữ hoa = 0,70 cỡ (OS/2 capHeight 705 / 701)
    FONT_B: "res/fonts/font_pop_b.ttf",
    FONT_SB: "res/fonts/font_pop_sb.ttf",
    ICON_DIR: "res/portrait/rp_pp_ic_"     // + dl / sd / wifi / cloud / upd / privacy / auto / light / dark / chev + ".webp"
};

/** Đường dẫn ảnh khối popup (spec RP.D.PP.*.f). */
RP.ppImg = function (name) {
    return "res/portrait/" + name + ".webp";
};

/**
 * Khối 9-slice `s` (RP.D.PP.card / main / sec / green / row) có THÂN w x h đơn vị, thân nằm giữa gốc node trả về. k = px
 * ảnh mỗi đơn vị (bỏ trống: s.k); viên / dòng cao cố định truyền k = cao thân px / h để ảnh không kéo dọc.
 */
RP.ppBox = function (s, w, h, k) {
    k = k || s.k;
    var p = s.pad;
    var sp = RP.s9({ file: RP.ppImg(s.f), cap: s.cap, k: k }, w + (p[0] + p[2]) / k, h + (p[1] + p[3]) / k);
    sp.setPosition((p[2] - p[0]) / 2 / k, (p[1] - p[3]) / 2 / k);
    return sp;
};

/** Ảnh tròn `s` (badge / close) thu cho THÂN rộng d đơn vị, thân giữa gốc. */
RP.ppDisc = function (s, d) {
    var sp = new cc.Sprite(RP.ppImg(s.f)), k = s.size[0] / d, p = s.pad;
    sp.setScale(1 / k);
    sp.setPosition((p[2] - p[0]) / 2 / k, (p[1] - p[3]) / 2 / k);
    return sp;
};

/** Icon nét trắng rp_pp_ic_<name> tô `color`, cạnh dài `box` đơn vị, gốc = tâm. */
RP.ppIcon = function (name, box, color) {
    var sp = new cc.Sprite(RP.PP.ICON_DIR + name + ".webp"), sz = sp.getContentSize();
    sp.setScale(box / Math.max(sz.width, sz.height));
    sp.setColor(color);
    return sp;
};

/**
 * Chữ Poppins một dòng (bold: Bold, không: SemiBold) cỡ `size`, thu cho vừa maxW. Vẽ cỡ x Q rồi thu 1/Q. Neo (0,5; 1):
 * đặt bằng RP.ppCapTop / RP.ppBase. t.ppSize = cỡ thật sau khi thu.
 */
RP.ppText = function (str, bold, size, color, maxW) {
    var P = RP.PP, q = P.Q;
    var t = new ccui.Text(String(str), bold ? P.FONT_B : P.FONT_SB, size * q);
    t.setTextColor(color);
    t.setAnchorPoint(0.5, 1);
    var w = t.getContentSize().width / q, s = (maxW > 0 && w > maxW) ? maxW / w : 1;
    t.setScale(s / q);
    t.ppSize = size * s;
    return t;
};

/** Đặt chữ RP.ppText: đỉnh chữ hoa ở y (toạ độ cha). Trả y chân chữ. */
RP.ppCapTop = function (t, x, y) {
    var P = RP.PP;
    t.setPosition(x, y + (P.ASC - P.CAP) * t.ppSize);
    return y - P.CAP * t.ppSize;
};

/** Đặt chữ RP.ppText: chân chữ ở y. */
RP.ppBase = function (t, x, y) {
    t.setPosition(x, y + RP.PP.ASC * t.ppSize);
};

/**
 * Chia lời nhắn thành dòng vừa maxW ở cỡ `size` (SemiBold): giữ xuống dòng có sẵn (ký tự xuống dòng), dòng dài ngắt theo
 * từ (đo bằng chính nhãn ccui.Text). Trả mảng chuỗi.
 */
RP.ppWrap = function (str, size, maxW) {
    var P = RP.PP, q = P.Q, probe = new ccui.Text("", P.FONT_SB, size * q), out = [], i, j;
    var width = function (s) {
        probe.setString(s);
        return probe.getContentSize().width / q;
    };
    var paras = String(str || "").replace(/\r/g, "").split("\n");
    for (i = 0; i < paras.length; i++) {
        var words = paras[i].split(" "), line = "";
        for (j = 0; j < words.length; j++) {
            var next = line ? line + " " + words[j] : words[j];
            if (line && width(next) > maxW) {
                out.push(line);
                line = words[j];
            } else {
                line = next;
            }
        }
        out.push(line);
    }
    return out;
};

/**
 * Bố cục lời nhắn nhiều dòng (SemiBold P.BODY, chân dòng cách P.BODY_LH): thu cỡ khi tổng cao (đỉnh chữ hoa dòng đầu ->
 * chân dòng cuối) vượt maxH. Trả { lines, size, lh, tall }.
 */
RP.ppBody = function (str, maxW, maxH, size0, lh0) {
    var P = RP.PP, size = size0 || P.BODY, lh = lh0 || P.BODY_LH;
    var lines = RP.ppWrap(str, size, maxW);
    var tall = P.CAP * size + (lines.length - 1) * lh;
    if (maxH > 0 && tall > maxH) {
        var s = Math.max(0.5, maxH / tall);
        size *= s;
        lh *= s;
        lines = RP.ppWrap(str, size, maxW);
        tall = P.CAP * size + (lines.length - 1) * lh;
    }
    return { lines: lines, size: size, lh: lh, tall: tall };
};

/** Đặt lời nhắn RP.ppBody lên thẻ: đỉnh chữ hoa dòng đầu ở y (toạ độ thẻ), canh giữa. */
RP.ppBodyPut = function (card, lay, y, maxW) {
    var P = RP.PP, base = y - P.CAP * lay.size;
    for (var i = 0; i < lay.lines.length; i++) {
        var t = RP.ppText(lay.lines[i], false, lay.size, RP.D.PP.BODY, maxW);
        RP.ppBase(t, card.w / 2, base - i * lay.lh);
        card.addChild(t, 4);
    }
};

/**
 * Thẻ popup w x h giữa màn (theme D): lớp phủ đen, bóng mềm, khối thẻ 9-slice. Trả node đặt ở GÓC DƯỚI-TRÁI thẻ: con của nó
 * đặt bằng toạ độ trong thẻ (y tính từ đáy); `top(d)` đổi "cách mép trên d" ra y.
 */
RP.ppCard = function (popup, w, h) {
    var P = RP.PP, C = RP.D.PP, S9 = RP.K.S9;
    if (popup.fogLayer) {
        popup.fogLayer.setColor(cc.color(0, 0, 0));
        popup.fogLayer.setOpacity(RP.D.POP_FOG_A);
    }
    var node = new cc.Node();
    node.setPosition(Math.round((cc.winSize.width - w) / 2), Math.round((cc.winSize.height - h) / 2));
    var glow = RP.s9(S9.glow, w + 2 * P.SHADOW, h + 2 * P.SHADOW);
    glow.setColor(C.SHADOW);
    glow.setOpacity(C.SHADOW_A);
    glow.setPosition(w / 2, h / 2 - P.SHADOW_DY);
    node.addChild(glow, 0);
    var face = RP.ppBox(C.card, w, h);
    face.setPosition(face.getPositionX() + w / 2, face.getPositionY() + h / 2);
    node.addChild(face, 1);
    popup.addChild(node, 10);   // BaseGui.addChild: vào _rootNode, trên lớp phủ (z -1)
    node.w = w;
    node.top = function (d) { return h - d; };
    return node;
};

/** Huy hiệu tròn + icon `icon` ở giữa ngang, đỉnh cách mép trên thẻ P.TOP; icon bật ra sau khi thẻ zoom xong. */
RP.ppBadge = function (card, icon) {
    var P = RP.PP, C = RP.D.PP;
    var node = new cc.Node();
    node.setPosition(card.w / 2, card.top(P.TOP + P.BADGE / 2));
    card.addChild(node, 4);
    node.addChild(RP.ppDisc(C.badge, P.BADGE), 0);
    var ic = RP.ppIcon(icon, P.ICON, C.ICON), s = ic.getScale();
    ic.setScale(0);
    ic.runAction(cc.sequence(cc.delayTime(0.26), cc.scaleTo(0.32, s).easing(cc.easeBackOut())));
    node.addChild(ic, 1);
    return node;
};

/** Icon theo tiêu đề PopupConfirm (GUIs.js: CANCEL DOWNLOAD? / NO INTERNET / NOT ENOUGH STORAGE / STORAGE ERROR / FAILED). */
RP.ppIconFor = function (title) {
    var t = String(title || "").toUpperCase();
    if (t.indexOf("INTERNET") >= 0) return "wifi";
    if (t.indexOf("STORAGE") >= 0) return "sd";
    if (t.indexOf("FAILED") >= 0) return "cloud";
    return "dl";
};

/**
 * Nút viên w x P.BTN_H, neo giữa. kind: "main" (ô chọn dock), "sec" (viên mờ viền mảnh), "green" (RATE GAME). Chữ
 * Poppins Bold canh giữa theo chữ hoa: hai nút cạnh nhau cùng đường chân chữ. Ấn: mặt thu 0,94 (RP.popupTap).
 */
RP.ppButton = function (parent, label, w, kind, onTap, h0, ts) {
    var P = RP.PP, C = RP.D.PP, h = h0 || P.BTN_H, s = C[kind];
    var hit = new cc.Node();
    hit.setContentSize(w, h);
    hit.setAnchorPoint(0.5, 0.5);
    parent.addChild(hit, 5);
    var face = new cc.Node();
    face.setPosition(w / 2, h / 2);
    hit.addChild(face, 0);
    face.addChild(RP.ppBox(s, w, h, s.size[1] / h), 0);
    var col = kind === "main" ? C.ON_MAIN : (kind === "sec" ? C.ON_SEC : C.ON_GREEN);
    var t = RP.ppText(label, true, ts || P.BTN_TEXT, col, w - 70);
    RP.ppBase(t, 0, -P.CAP * t.ppSize / 2);
    face.addChild(t, 1);
    RP.popupTap(hit, face, onTap);
    return hit;
};

/** Nút X: đĩa + dấu X, tâm cách hai mép góc trên-phải thẻ w x h P.CLOSE_IN (lòi ra ngoài khung). */
RP.ppClose = function (card, w, h, onTap) {
    var P = RP.PP, d = P.CLOSE;
    var hit = new cc.Node();
    hit.setContentSize(d, d);
    hit.setAnchorPoint(0.5, 0.5);
    hit.setPosition(w - P.CLOSE_IN, h - P.CLOSE_IN);
    card.addChild(hit, 8);
    var face = new cc.Node();
    face.setPosition(d / 2, d / 2);
    hit.addChild(face, 0);
    face.addChild(RP.ppDisc(RP.D.PP.close, d), 0);
    RP.popupTap(hit, face, onTap, P.CLOSE_SLOP);
    return hit;
};

/**
 * Bảng theme D w x h (bóng mềm + khối thẻ popup, bán kính góc r đơn vị), node gốc = góc DƯỚI-TRÁI (bảng menu ≡).
 */
RP.ppPanel = function (w, h, r) {
    var P = RP.PP, C = RP.D.PP, S9 = RP.K.S9, node = new cc.Node();
    var glow = RP.s9(S9.glow, w + 2 * P.SHADOW, h + 2 * P.SHADOW);
    glow.setColor(C.SHADOW);
    glow.setOpacity(C.SHADOW_A);
    glow.setPosition(w / 2, h / 2 - P.SHADOW_DY);
    node.addChild(glow, 0);
    // khối thẻ popup thu theo bán kính: k thẻ ứng góc 44 đv
    var face = RP.ppBox(C.card, w, h, C.card.k * 44 / r);
    face.setPosition(face.getPositionX() + w / 2, face.getPositionY() + h / 2);
    node.addChild(face, 1);
    node.face = face;
    return node;
};

/**
 * Nhấp chạm của nút / bảng popup: `hit` (neo giữa) nhận chạm, không bao giờ dời hay đổi tỉ lệ; `face` (đặt ở tâm hit) thu
 * 0,94 khi ấn. Nuốt chạm + _stop (Popups.js): popup đóng ngay trong onTouchEnded thì listener đã bị gỡ, cờ swallow hết
 * tác dụng và cú chạm rơi xuống ô game bên dưới.
 */
RP.popupTap = function (hit, face, onTap, slop) {
    var s = slop || 0, sz = hit.getContentSize();
    var rect = cc.rect(-s, -s, sz.width + 2 * s, sz.height + 2 * s);
    var inside = function (touch, event) {
        return cc.rectContainsPoint(rect, event.getCurrentTarget().convertToNodeSpace(touch.getLocation()));
    };
    cc.eventManager.addListener(cc.EventListener.create({
        event: cc.EventListener.TOUCH_ONE_BY_ONE,
        swallowTouches: true,
        onTouchBegan: function (touch, event) {
            if (!inside(touch, event)) return false;
            face.setScale(0.94);
            return true;
        },
        onTouchEnded: function (touch, event) {
            face.setScale(1);
            _stop(event);
            if (inside(touch, event)) onTap();
        },
        onTouchCancelled: function () {
            face.setScale(1);
        }
    }), hit);
};

/* == Splash bản dọc ======================================================= */
//
// 23/10 anh: "Phần splash C++ và JS vẫn đang style cũ, chưa update đồng bộ với menu" -> bỏ khuôn thẻ 06/10 (nền một màu
// phẳng, chữ mực, thanh viền mực), đổi sang kiểu KẸO của menu 22/10:
//   - nền gradient bốn màu của tab mở gần nhất (RP.CANDY_BG), hai mốc theo chiều cao màn: phần sẫm ôm nửa trên, icon
//     đứng trên vùng màu giữa, tiêu đề + thanh nạp trên vùng nhạt;
//   - sau icon: tia sáng trắng xoay chậm + quầng, hiện dần lúc icon bay vào; vòng nổ lúc chạm đất màu trắng;
//   - tiêu đề là chữ kẹo "RETRO GAMES" của đầu trang menu (RP.candyTitle), sao lấp lánh vàng / trắng quanh icon + chữ;
//   - chữ Nunito Black chàm (tagline, LOADING), version trắng góc trên phải;
//   - thanh nạp viên kẹo: ray trắng có rãnh, phần đầy hồng = THÂN cắt dần bằng cc.ProgressTimer + ĐẦU tròn nằm dưới
//     thân, trượt theo mép cắt bằng cc.moveTo. Cả hai chạy bên C++, JS không đụng mỗi khung (bản đầu gọi
//     setTextureRect(cc.rect(...)) mỗi khung từ JS và app sập SIGSEGV ~0,5 s sau khi vào menu, portal dọc v3 06/10).
// Màn C++ (BootSplash.cpp, khung đứng) vẽ ĐÚNG nền + thanh + chữ đáy này trước khi JS chạy. Bốn màu nền đi qua file
// BG_FILE: JS ghi mỗi lần tô nền theo tab (RP.saveSplashBg), C++ đọc lúc mở app rồi gửi lại qua __boot.splash.bg.
// SỐ ĐO NỀN / THANH / CHỮ ĐÁY PHẢI KHỚP BootSplash.cpp (kRp*).
RP.SPLASH = {
    BG_FILE: "rp_bg",   // "r,g,b;r,g,b;r,g,b;r,g,b" trong writable path      KHỚP kRpBgFile
    BG_STOP1: 0.3,      // hai mốc gradient tính từ mép trên, theo chiều cao   KHỚP kRpStop1
    BG_STOP2: 0.7,      // màn                                                 KHỚP kRpStop2
    ICON_Y: 0.56,       // tâm icon / chiều cao màn
    ICON: 420,          // ảnh 350 -> 420 đơn vị
    RAYS: 1150,         // tia sáng: đường kính
    RAYS_OPACITY: 80,
    RAYS_TURN: 30,      // giây một vòng
    HALO: 760,
    HALO_OPACITY: 170,
    TITLE_SCALE: 0.9,   // chữ kẹo (ảnh 1,25x; đầu trang menu 0,8)
    TITLE_GAP: 118,     // mép dưới icon -> tâm tiêu đề
    TAG_SIZE: 34,
    TAG_GAP: 122,       // tâm tiêu đề -> tâm tagline (108 thì sát gờ 3D của chữ kẹo, đo trên máy 23/10)
    BAR_Y: 110,         // chân ray cách đáy                         KHỚP kRpBarY
    BAR_H: 48,          // rpd_load_track 560 x 48, rãnh 531 x 27,75 KHỚP kRpBarH
    // Phần đầy nằm GIỮA rãnh, hở đều ~2,9 đv bốn phía (anh 09/11 "ghép lệch progress và nền phía sau"; số cũ 536 / 2
    // của ray kẹo làm phần đầy sát mép trên + lấn viền hai đầu).
    FILL_W: 525,        // phần đầy dài nhất (thân co ngang theo FILL_W - nửa đầu) KHỚP kRpFillW
    FILL_H: 22,         //                                           KHỚP kRpFillH
    FILL_DY: 0.6,       // tâm rãnh cao hơn tâm ray                  KHỚP kRpFillDy
    BAR_W_IMG: 1120,    // ảnh ray rpd_load_track rộng 1120 px = 560 đv (panel tải trên ô thu theo)
    NOTE_SIZE: 34,      // chữ trạng thái Nunito Black chàm          KHỚP kRpNoteSize
    NOTE_GAP: 44,       // mép trên ray -> tâm chữ trạng thái        KHỚP kRpNoteGap
    VERSION_SIZE: 28
};

/** "r,g,b;r,g,b;r,g,b;r,g,b" -> bốn cc.color; null nếu hỏng. */
RP.parseBg = function (str) {
    var parts = String(str || "").replace(/\s+/g, "").split(";"), out = [];
    if (parts.length !== 4) return null;
    for (var i = 0; i < 4; i++) {
        var c = parts[i].split(","), v = [];
        if (c.length !== 3) return null;
        for (var k = 0; k < 3; k++) {
            var n = parseInt(c[k], 10);
            if (!(n >= 0 && n <= 255)) return null;
            v.push(n);
        }
        out.push(cc.color(v[0], v[1], v[2]));
    }
    return out;
};

RP.splashBgPath = function () {
    return jsb.fileUtils.getWritablePath() + RP.SPLASH.BG_FILE;
};

/**
 * Bốn màu nền splash: đúng bộ màn C++ đang hiện (__boot.splash.bg) cho khỏi lộ mối nối; APK cũ thì đọc file; chưa có
 * file (cài mới) thì tab NES — cùng mặc định với C++.
 */
RP.splashBg = function () {
    var bs = (typeof __boot !== "undefined" && __boot && __boot.splash) ? __boot.splash : null;
    var cols = bs ? RP.parseBg(bs.bg) : null;
    if (!cols) {
        try {
            var path = RP.splashBgPath();
            if (jsb.fileUtils.isFileExist(path)) cols = RP.parseBg(jsb.fileUtils.getStringFromFile(path));
        } catch (e) {
            cols = null;
        }
    }
    return cols || RP.candyBg("nes");
};

RP._splashBgSaved = null;     // nội dung file lần đọc / ghi gần nhất; null = chưa đọc

/** Lưu bốn màu nền của tab `id` cho splash lần mở app sau (C++ + JS). Chỉ ghi khi đổi. */
RP.saveSplashBg = function (id) {
    var cols = Object.prototype.hasOwnProperty.call(RP.CANDY_BG, id) ? RP.CANDY_BG[id] : RP.CANDY_BG.casual;
    var str = cols.map(function (c) { return c.join(","); }).join(";");
    try {
        var path = RP.splashBgPath();
        if (RP._splashBgSaved === null)
            RP._splashBgSaved = jsb.fileUtils.isFileExist(path) ? jsb.fileUtils.getStringFromFile(path) : "";
        if (RP._splashBgSaved === str) return;
        jsb.fileUtils.writeStringToFile(str, path);
        RP._splashBgSaved = str;
    } catch (e) {
        cc.log("RP.saveSplashBg: " + e);
    }
};

/**
 * Thân phần đầy của thanh nạp D (splash JS + panel tải trên ô; splash C++ BootSplash.cpp làm y vậy): mép trái tròn (nửa
 * chiều cao ảnh, giữ nguyên cỡ) + phần còn lại của ảnh GIÃN ngang tới mép phải `e` (đơn vị cha, tính từ x0). Lúc đầy ảnh
 * dài đúng bw, cao h. Giãn chứ không cắt (anh 10/11: "phần đỏ ngắn ở đầu khác hẳn phía sau, khi gần xong mới thấy thanh
 * progress đổi màu mịn"): ảnh thân là dải màu nhạt -> đậm, đầu tròn mang màu cuối dải; cắt dần thì sát đầu là màu giữa
 * dải. Giãn thì sát đầu luôn là màu cuối dải, tới 100% y hệt.
 */
RP.loadBody = function (parent, file, x0, y, bw, h, z) {
    var o = { left: new cc.Sprite(file), body: new cc.Sprite(file), e: 0 };
    o.left.setAnchorPoint(0, 0.5);
    o.body.setAnchorPoint(0, 0.5);
    o.left.setPosition(x0, y);
    parent.addChild(o.left, z);
    parent.addChild(o.body, z);
    o.sx = function (e) { return Math.max(0.0001, e - o.lp * o.kx) / (o.tw - o.lp); };
    o.set = function (e) {
        o.e = e;
        o.body.setScaleX(o.sx(e));
    };
    o.setVisible = function (on) {
        o.left.setVisible(on);
        o.body.setVisible(on);
    };
    /** Đổi ảnh thân (màu nhóm tab): tính lại hai mảnh, giữ tiến độ. */
    o.setFile = function (f) {
        var t = cc.textureCache.addImage(f), full = t.getContentSize();
        o.left.setTexture(t);
        o.body.setTexture(t);
        o.tw = full.width;
        o.lp = Math.round(full.height / 2);
        o.kx = bw / full.width;
        o.ky = h / full.height;
        o.left.setTextureRect(cc.rect(0, 0, o.lp, full.height));
        o.body.setTextureRect(cc.rect(o.lp, 0, full.width - o.lp, full.height));
        o.left.setScale(o.kx, o.ky);
        o.body.setScale(o.kx, o.ky);
        o.body.setPosition(x0 + o.lp * o.kx, y);
        o.set(o.e);
    };
    o.setFile(file);
    return o;
};

/** Dựng toàn bộ màn splash dọc lên `gui` (GuiSplash), kể cả hẹn giờ gotoNextGui. */
RP.initSplash = function (gui) {
    var S = RP.SPLASH, K = RP.K, W = cc.winSize.width, H = cc.winSize.height, i;
    RP.pickTheme();     // RP.current cho popup lỡ mở trước menu
    gui.W = W;
    gui.H = H;
    RP.applyDayTheme();
    var D = RP.D, grp = RP.savedGroup(), b = D.BASE;
    // Cài mới chưa có file nhóm: ghi luôn nhóm mặc định để splash C++ lần mở sau cùng nhóm (C++ không biết game chủ).
    if (!jsb.fileUtils.isFileExist(RP.groupPath())) RP.saveGroup(grp);
    // burstRing (vòng nổ lúc icon chạm đất) đọc theme.accent: vòng trắng trên nền kẹo.
    gui.theme = {
        accent: RP.WHITE,
        fromCpp: true,
        tagline: RP.splashTagline(grp)
    };

    // Nền D (09/11): tranh của nhóm tab mở gần nhất phủ kín màn (cắt giữa), tối nhẹ phía đáy cho thanh nạp.
    gui.addChild(new cc.LayerColor(b, W, H), -11);
    var art = new cc.Sprite(D.BG + grp + D.BG_SUF + ".webp");
    art.setScale(Math.max(W / D.BG_W, H / D.BG_H));
    art.setPosition(W / 2, H / 2);
    gui.addChild(art, -10);
    var shade = new cc.LayerGradient(cc.color(b.r, b.g, b.b, 0), cc.color(b.r, b.g, b.b, D.SPLASH_SHADE_A));
    shade.setContentSize(W, Math.round(H * D.SPLASH_SHADE_H));
    gui.addChild(shade, -9);

    // Thanh nạp: thân bắt đầu ở đúng một bán kính (đầu tròn trùng nửa tròn trái của thân), thân + nửa đầu luôn là viên
    // thuốc tròn hai đầu; tới 100% thì mép phải chạm FILL_W.
    var barCY = S.BAR_Y + S.BAR_H / 2, fy = barCY + S.FILL_DY, fx = W / 2 - S.FILL_W / 2;
    var r = S.FILL_H / 2, bw = S.FILL_W - r, T = GuiSplash.TOTAL_TIME - 0.15;
    var track = new cc.Sprite(D.SPLASH_TRACK);
    track.setScale(0.5);
    track.setPosition(W / 2, barCY);
    gui.addChild(track, 5);
    var cap = new cc.Sprite(D.LOAD_CAP + grp + ".webp");
    cap.setScale(0.5);
    cap.setPosition(fx + r, fy);
    gui.addChild(cap, 6);
    // Thân = mép trái tròn giữ cỡ + phần còn lại của ảnh GIÃN theo tiến độ (RP.loadBody): ảnh thân là dải màu nhạt -> đậm,
    // đầu tròn mang màu cuối dải — cắt dần như bản cũ thì sát đầu là màu giữa dải, lệch hẳn đầu (anh 10/11).
    var lb = RP.loadBody(gui, D.LOAD_FILL + grp + ".webp", fx, fy, bw, r * 2, 7);
    lb.set(r);
    lb.body.runAction(cc.scaleTo(T, lb.sx(bw), lb.ky));
    cap.runAction(cc.moveTo(T, fx + bw, fy));

    var note = new cc.LabelTTF("LOADING", K.FONT, S.NOTE_SIZE);
    note.setColor(D.NAME);          // tranh không còn tối đen phía đáy: chữ sáng hơn D.SUB
    note.setPosition(W / 2, S.BAR_Y + S.BAR_H + S.NOTE_GAP);
    gui.addChild(note, 6);
    var n = 0;
    note.runAction(cc.repeatForever(cc.sequence(
        cc.callFunc(function () { n = (n + 1) % 4; note.setString("LOADING" + ["", ".", "..", "..."][n]); }),
        cc.delayTime(0.3))));

    var ver = gui.version;
    if (ver) {
        ver.setFontName(K.FONT);
        ver.setFontSize(S.VERSION_SIZE);
        ver.setTextColor(D.TEXT);
        ver.setColor(D.TEXT);
        // Góc TRÊN-phải (anh 06/10: "text version đổi lên góc trên phải cho bên dưới đỡ dày"), trên phần nền sẫm.
        ver.setAnchorPoint(1, 0.5);
        ver.setPosition(W - 28, H - 40);
        // CHỈ iOS (nhánh ios 08/12/2026): góc trên phải máy Dynamic Island / tai thỏ là góc bo + dải đảo (vùng an toàn
        // trên 59 pt trên iPhone 15) -> chữ bị bo góc cắt / dính đảo. Hạ xuống dưới safeTop, cùng khoảng cách 40 như cũ
        // tính từ mép vùng an toàn. Máy không có vùng an toàn trên (SE) giữ y như Android. Android không vào nhánh này.
        if (cc.sys.os === cc.sys.OS_IOS && cc.view.getSafeAreaRect) {
            var sa = cc.view.getSafeAreaRect(), saTop = sa && sa.height > 0 ? Math.round(H - (sa.y + sa.height)) : 0;
            if (saTop > 0) ver.setPosition(W - 28, H - saTop - 40);
        }
    }

    // Icon: nở 350 -> 420 bằng cỡ khung (không bằng scale - 7 kiểu vào đều scale về 1).
    var icon = gui.splashIcon;
    var old = icon.getChildByName("lbClassicGame");
    var name = old ? old.getString() : "Retro Games";
    if (old) old.setVisible(false);
    icon.ignoreContentAdaptWithSize(false);
    icon.setContentSize(cc.size(S.ICON, S.ICON));
    var ix = W / 2, iy = Math.round(H * S.ICON_Y);
    icon.setPosition(ix, iy);
    // Kiểu "rơi từ trên xuống" phải bắt đầu hẳn ngoài mép trên, kể cả máy dài 19,5:9.
    var restY = iy - S.ICON / 2;
    GuiSplash.DROP_HEIGHT = Math.max(GuiSplash.DROP_HEIGHT, Math.ceil(H - restY + 40));

    // Tia sáng + quầng sau chỗ icon hạ: hiện dần lúc icon bắt đầu bay vào; tia xoay mãi (RepeatForever ngoài cùng,
    // memory cc-repeatforever-ngoai-cung — mờ dần là action riêng).
    var halo = new cc.Sprite(K.HALO);
    halo.setScale(S.HALO / halo.getContentSize().width);
    halo.setPosition(ix, iy);
    halo.setOpacity(0);
    gui.addChild(halo, -4);
    halo.runAction(cc.sequence(cc.delayTime(GuiSplash.DROP_DELAY), cc.fadeTo(0.6, S.HALO_OPACITY)));
    var rays = new cc.Sprite(K.RAYS);
    rays.setScale(S.RAYS / rays.getContentSize().width);
    rays.setPosition(ix, iy);
    rays.setOpacity(0);
    gui.addChild(rays, -5);
    rays.runAction(cc.sequence(cc.delayTime(GuiSplash.DROP_DELAY), cc.fadeTo(0.8, S.RAYS_OPACITY)));
    rays.runAction(cc.repeatForever(cc.rotateBy(S.RAYS_TURN, 360)));

    // Tiêu đề: chữ kim loại của đầu trang menu theo nhóm tab (mẫu D: RETRO / CASUAL / CARD GAMES), thu cho vừa màn.
    var title = RP.candyTitle(D.TITLES[grp] || name, S.TITLE_SCALE, 22);
    var room = W - 100, sc = (title.rpW > room && title.rpW > 0) ? room / title.rpW : 1;
    title.setScale(sc);
    var ty = restY - S.TITLE_GAP;
    title.setPosition(W / 2, ty);
    gui.addChild(title, 4);

    var tag = new cc.LabelTTF(gui.theme.tagline, K.FONT, S.TAG_SIZE);
    tag.setColor(D.NAME);
    tag.setOpacity(0);
    tag.setPosition(W / 2, ty - S.TAG_GAP - 8);
    gui.addChild(tag, 4);

    var landAt = gui.runIconIntro();
    tag.runAction(cc.sequence(cc.delayTime(landAt + 0.45),
        cc.spawn(cc.fadeTo(0.4, 235), cc.moveBy(0.4, 0, 8).easing(cc.easeSineOut()))));
    RP.splashTitleIntro(title, landAt, W);

    // Sao lấp lánh như quanh tiêu đề menu: bốn quanh icon, hai ở hai đầu tiêu đề; bật sau khi icon chạm đất, lệch pha.
    // RepeatForever không được nằm trong Sequence: chờ bằng callFunc rồi mới chạy vòng lặp.
    var tw = title.rpW * sc, th = title.rpH * sc;
    var spots = [[-255, 150, 0.9, RP.WHITE], [240, 205, 0.7, RP.WHITE], [-220, -120, 0.6, RP.WHITE],
                 [258, -88, 0.85, RP.WHITE], [-tw / 2 - 16, ty - iy + th * 0.28, 0.7, RP.WHITE],
                 [tw / 2 + 12, ty - iy - th * 0.22, 0.6, RP.WHITE]];
    spots.forEach(function (o, k) {
        var sp = new cc.Sprite(K.SPARKLE), base = o[2];
        sp.setColor(o[3]);
        sp.setPosition(ix + o[0], iy + o[1]);
        sp.setScale(base * 0.3);
        sp.setOpacity(0);
        gui.addChild(sp, 8);
        sp.runAction(cc.sequence(cc.delayTime(landAt + 0.1 + k * 0.23), cc.callFunc(function () {
            sp.runAction(cc.repeatForever(cc.sequence(
                cc.spawn(cc.fadeIn(0.25), cc.scaleTo(0.3, base).easing(cc.easeSineOut()), cc.rotateBy(0.55, 90)),
                cc.spawn(cc.fadeOut(0.35), cc.scaleTo(0.35, base * 0.3)),
                cc.delayTime(0.9))));
        })));
    });
    gui.scheduleOnce(gui.gotoNextGui.bind(gui), GuiSplash.TOTAL_TIME);
    // Nạp trước ảnh menu trong lúc splash chạy (RP.preloadMenu); lỗi gì cũng không được chặn splash.
    try {
        RP.preloadMenu();
    } catch (e) {
        cc.log("RP.preloadMenu: " + e);
    }
};

/** Tiêu đề vào sau khi icon chạm đất: một trong ba kiểu như bản ngang (runTitleIntro). */
RP.splashTitleIntro = function (title, landAt, W) {
    var x = title.getPositionX(), y = title.getPositionY(), sc = title.getScale();
    var kind = Math.floor(Math.random() * 3);
    title.setOpacity(0);
    if (kind === 0) {
        title.setPositionY(y - 26);
        title.runAction(cc.sequence(cc.delayTime(landAt),
            cc.spawn(cc.fadeIn(0.4), cc.moveTo(0.4, x, y).easing(cc.easeSineOut()))));
    } else if (kind === 1) {
        title.setScale(sc * 0.2);
        title.runAction(cc.sequence(cc.delayTime(landAt),
            cc.spawn(cc.fadeIn(0.25), cc.scaleTo(0.45, sc).easing(cc.easeBackOut()))));
    } else {
        title.setPositionX(x + W * 0.25);
        title.runAction(cc.sequence(cc.delayTime(landAt),
            cc.spawn(cc.fadeIn(0.3), cc.moveTo(0.45, x, y).easing(cc.easeBackOut()))));
    }
};

var GuiRetroGamesPortrait = GuiRetroGames.extend({

    // ── Kích thước, đơn vị thiết kế 1080 ngang (GameUtils.setupDesignResolution) ──
    // Menu kẹo 22/10: số đo lấy từ ảnh demo (1024 px ngang) nhân 1,055.
    // Đầu trang giao diện D đo mockup m7/D_menu.png (màn cao RP_D_TALL, 1 px mẫu = 2,195 đv). Màn thấp hơn (16:9 = 1920)
    // thì dải tranh giữa tiêu đề và YOU MIGHT LIKE co lại — ctor tính RP_HEADER_H / RP_LOGO_Y từ các số D.
    RP_D_TALL: 2210,
    RP_D_SQUEEZE: 0.5,      // co chừng này phần màn thiếu so với RP_D_TALL ...
    RP_D_SQUEEZE_MAX: 150,  // ... tối đa
    RP_D_HEADER_H: 375,     // mép trên dải YOU MIGHT LIKE cách mép trên màn (màn cao)
    RP_D_LOGO_Y: 168,       // tâm tiêu đề cách mép trên màn (màn cao); co 1/4 phần co của dải tranh
    RP_HEADER_H: 190,     // (ctor đặt lại) dải logo; trong suốt
    RP_BORDER: 8,         // vạch mực của khuôn thẻ 06/10 (màn SEARCH, popup)
    // Ô lưới giao diện D (anh 09/11 "ghép CHÍNH XÁC như mockup demo"; đo m7/D_menu.png): ảnh bìa phủ kín ô bo góc viền
    // bạc mảnh, tên trắng nằm DƯỚI ô, ba cột sát nhau (lề hai bên = phần còn lại chia đôi ~ 43).
    RP_TILE_W: 313,
    RP_TILE_H: 280,
    RP_TILE_GAP: 27,      // khe ngang giữa hai ô
    RP_PIX_CORNER: 0.2,   // góc bo icon 8-bit = 0,2 khuôn góc ảnh bìa ngang (rpPaintPixel)
    RP_SHADOW: 8,         // bóng đặc của thẻ SEARCH (khuôn 06/10)
    RP_CELL_TOP: 16,      // mép trên hàng -> mép trên ô (dải mờ mép lưới 14 không chạm viền)
    // Tên dưới ô (anh 09/11 "cho to và rõ ràng hơn, nhớ tính toán trường hợp tên dài, tên 2 dòng"): Inter SemiBold 34
    // (mẫu 27), dòng cao 1,21 em -> hai dòng 82; hàng = 16 + ô 280 + khe 12 + 82 + 2 = 392 (mẫu 355).
    RP_CELL_H: 392,       // bước hàng
    RP_NAME_SIZE: 34,     // tên game NHÌN THẤY
    RP_NAME_GAP: 12,      // mép dưới ô -> mép trên tên
    RP_NAME_MAX_W: 300,   // bề ngang tối đa của tên: hụt ô 313 mỗi bên 6,5 -> hai tên cạnh nhau cách ít nhất 40
    RP_NAME_MIN_K: 0.8,   // hai dòng vẫn tràn: thu đều cả hai chiều tới 0,8 cỡ
    RP_NAME_MIN_KX: 0.85, // ... rồi bóp ngang thêm tới 0,85, vẫn tràn thì cắt "…"
    RP_NAME_Q: 2,         // nhãn vẽ cỡ x Q rồi thu: ô PHÓNG RP_ICON_SCALE > 1 mà chữ thì cấm phóng (mờ)
    // Panel đang tải trên ô (hệ ảnh bìa 290 x 217, tâm 0; ô lưới phóng 1,29): chữ DOWNLOADING / WAITING / LOADING,
    // thanh nạp D rộng W, phần trăm.
    RP_DL: { TITLE: 22, TITLE_Y: 40, W: 200, BAR_Y: 2, PCT: 36, PCT_Y: -44 },
    RP_DL_Q: 2,           // chữ panel vẽ cỡ x Q rồi thu (ô phóng 1,29: chữ TTF mờ)
    // Thẻ băng chuyền kiểu thường (mẫu D): ảnh bìa bo góc to bên trái, chữ bên phải
    RP_COVER_W: 332,
    RP_COVER_H: 304,      // = RP_CAR_H - 2 x 11
    RP_COVER_X: 15,       // mép trái thẻ -> mép trái ảnh bìa
    RP_COVER_TEXT_DX: 34, // mép phải ảnh bìa -> chữ

    // Logo + chữ Privacy góc phải trên.
    RP_TITLE_MAX_W: 940,  // tiêu đề dài hơn thì thu lại
    RP_TITLE_GAP: 22,     // khe giữa hai chữ của tiêu đề (chữ D không gờ 3D: khe như dấu cách)
    RP_TITLE_H: 96,       // cao chữ tiêu đề: ảnh 120 x TITLE_SCALE 0,8 (logo GAMES 138 x 0,8 x 0,87)
    RP_LOGO_Y: 96,        // (ctor đặt lại) tâm tiêu đề cách mép trên màn
    RP_PRIVACY_SIZE: 30,  // chữ Privacy (mẫu D: trắng, không gạch chân, góc phải TRÊN tiêu đề)
    RP_PRIVACY_X: 56,     // mép phải chữ cách mép phải màn
    RP_PRIVACY_Y: 59,     // tâm chữ cách mép trên màn

    // Băng chuyền YOU MIGHT LIKE (thay hàng gợi ý trong lưới).
    // Anh 09/11 "Text you might like, feature, dãy nút chấm cho gần nhau hơn": tâm chữ -> mép trên banner 65 -> 51, đáy
    // banner -> tâm hàng chấm 51 -> 40 (khối thấp đi 25, lưới được thêm chừng đó).
    RP_CAR_LABEL_Y: 65,   // mép trên khu -> tâm chữ YOU MIGHT LIKE (mẫu D)
    RP_CAR_LABEL_H: 116,  // mép trên khu -> mép trên banner (mẫu D 130)
    RP_YML_PLATE: [40, 60, 0],   // viên nền sau chữ: lề hai bên chữ, cao (ảnh thân 120 px), lệch tâm dọc
    RP_CAR_LABEL_SIZE: 34,  // Inter SemiBold thưa chữ như mẫu
    RP_CAR_LABEL_KERN: 8,
    RP_CAR_LINE: [72, 16],  // vạch hai bên chữ: dài, cách chữ
    RP_CAR_SCRIM_UP: 60,    // dải tối bắt đầu mờ vào từ trên tâm chữ YOU MIGHT LIKE chừng này
    RP_CAR_W: 720,        // banner tính cả khung kem
    RP_CAR_H: 326,
    RP_CAR_BAND: 9,       // khung kem; lòng 702 x 308 = RP.BLUR.BAN_W x BAN_H
    RP_CAR_PITCH: 860,    // tâm banner giữa -> tâm banner bên: nằm hẳn ngoài màn (mẫu D không ló banner bên)
    RP_CAR_SIDE: 0.86,    // banner hai bên thu nhỏ như demo
    RP_CAR_DOTS_H: 70,    // đáy banner -> mép trên lưới (mẫu D 81)
    RP_CAR_DOTS_DY: 40,   // đáy banner -> tâm hàng chấm (mẫu D 51)
    // Cuộn lưới thì khu YOU MIGHT LIKE thu vào theo ngón tay (rpFoldTick).
    RP_FOLD_T: 0.4,       // thả tay lúc khu YML còn lưng chừng: trượt nốt, cả quãng thu mất chừng này giây
    RP_FOLD_T_MIN: 0.2,   // cú trượt nốt ngắn nhất (giây) — ngắn hơn trông như bật về
    RP_FOLD_LEAN: 0.3,    // trượt nốt nghiêng theo hướng vừa cuộn: đang thu thì thu tiếp từ mức 0,2, đang hiện thì hiện tiếp từ 0,8
    RP_FOLD_IDLE: 2,      // danh sách đứng yên (không kéo, hết đà) chừng này khung thì mới trượt nốt
    RP_CAR_ARROW: 94,     // bi mũi tên (demo ~ 89 px)
    RP_CAR_ARROW_X: 100,  // tâm mũi tên cách mép màn
    RP_CAR_MAX: 7,        // tối đa 7 banner (7 chấm như demo)
    RP_CAR_MIN: 3,        // dưới 3 game có ảnh bìa thì ẩn (2 banner không quay vòng được: hai bên trùng nhau)
    RP_CAR_AUTO_MS: 7000, // anh: "tự động cuộn sau x giây (m quyết định)" -> 4 s; 23/10 "giảm tần suất ... cuộn banner" -> 7 s
    RP_CAR_ANIM: 0.45,
    RP_CAR_SLIDE_TAG: 20992,
    RP_SHINE_W: 280,      // ánh kính trên ảnh bìa banner giữa: bề ngang dải (ảnh rp_shine 256, một dải Gauss mềm)
    RP_SHINE_TILT: 26,    // nghiêng (độ, xuôi chiều kim đồng hồ: đầu trên lệch phải)
    RP_SHINE_DELAY: 1.0,  // banner vào giữa bao lâu thì quét
    RP_SHINE_TIME: 1.1,   // một lượt quét (giây), mờ dần vào / ra
    RP_SHINE_PERIOD: 7.0, // chu kỳ (anh 23/10: "giảm tần suất ánh sáng"): tự cuộn 7 s nên mỗi banner quét đúng một lần,
                          // người dùng giữ yên một banner thì 7 s quét lại
    // Banner feature (game có `banner`, GameList): ảnh riêng phủ kín lòng banner, nút PLAY màu tab góc phải dưới, ánh
    // sáng lướt "đẹp, wow, tinh tế" (anh 06/11) duyệt qua video thử (scratch-mh/portal-banner/xem/anh_sang_luot_banner.mp4).
    RP_FEAT_TILT: 24,       // vệt nghiêng (độ), đầu trên lệch phải
    RP_FEAT_SWEEP: 1.3,     // vệt kính quét hết banner (giây), easeSineInOut, mờ vào / ra 15% đầu / cuối
    RP_FEAT_MAIN_W: 190,    // bề ngang vệt chính (đv, vuông góc trục vệt)
    RP_FEAT_THIN_W: 30,     // vệt mảnh theo sau vệt chính
    RP_FEAT_THIN_GAP: 105,  // vệt mảnh cách vệt chính (đv, đo ngang)
    RP_FEAT_PLAY_H: 84,     // nút PLAY (rp_play_<tab>.webp cao 168 = 2x)
    RP_FEAT_PLAY_DX: 14,    // nút cách mép phải / mép dưới lòng banner
    RP_FEAT_PLAY_DY: 10,
    RP_FEAT_GLINT: 0.9,     // sao loé (rp_spark 64 px) phóng tới 0,9
    RP_PLAY_H: 76,          // nút PLAY banner kiểu cũ (tab khác casual): cao 76 đv, ảnh cùng bộ màu tab
    RP_CAR_ARROW_D: 100,    // bi mũi tên ảnh rp_arrow_<tab>.webp (cao 200 = 2x, đã gồm viền kem)
    RP_TITLE_FOOT: 46,    // chân chữ "GAMES" (cả bóng) dưới tâm tiêu đề: nửa ảnh 120 px x 0,8 — chữ Privacy căn theo
    RP_BG_STOP1: 215,     // mốc gradient nền, tính từ mép trên: dòng YOU MIGHT LIKE
    RP_BG_STOP2: 600,     // ... đáy banner

    // Dải tab: viên kẹo icon + chữ. TAB_BAR_HEIGHT trùng tên với bản ngang để mọi chỗ cũ đọc nó vẫn đúng.
    TAB_BAR_HEIGHT: 112,
    RP_PILL_H: 66,              // = ảnh rp_pill_<id>.png (132 px): viên không kéo giãn theo chiều dọc
    RP_PILL_Y: 50,              // tâm viên cách đáy dải
    RP_TAB_ICON_SCALE: 0.5275, // icon tab 2 px mỗi px demo, 1 px demo = 1,055 đơn vị
    RP_TAB_LABEL_SIZE: 26,
    RP_TAB_LABEL_SX: 0.82,     // chữ tab demo là kiểu đứng hẹp: bóp ngang sẵn 0,82 (đo NES/SNES/GBA/CASUAL)
    RP_TAB_MAX_FIT: 6,          // tới 6 tab: chia đều; từ 7 tab: cuộn (anh chốt 06/10)
    RP_TAB_IDLE_MS: 3000,       // kéo thanh đi rồi để yên bấy lâu thì tự về tab đang chọn
    RP_EDGE_W: 110,             // bề ngang dải mờ ở mép
    RP_ARROW_INSET: 24,         // tâm mũi tên cách mép màn
    RP_ARROW_OPACITY: 230,

    // Thanh 3 nút thể loại thay nút tròn MENU + bảng thể loại (anh 06/11/2026: "đổi thành 3 nút Retro games, Casual
    // games, Card games ... đối với retro, khi bấm vào sẽ hiện bảng"; chốt mẫu C + "khi click retro chỉ hiện popup nhỏ
    // như B, và ở btn tab ko cần thông tin tên tab retro đang chọn, user có thể xem ở title"; "logic sau này có thể có
    // nhiều hệ máy nữa"). Dải tab vẫn dựng (systemTabs giữ trạng thái hiện / ẩn, chọn tab, nhớ tab) nhưng luôn ẩn.
    // Mẫu D "dock kính" (anh duyệt 03/12/2026: scratch-mh/tabbar/xem/duyet_D_list.jpg, đo mockup bằng script): thân
    // kính bo tròn, ô chọn MỘT màu (navy theme sáng / trắng như nút PLAY theme tối) TRƯỢT giữa các nút, icon trên chữ;
    // ảnh tools/rp_tb_assets.py (RP.D.TB). Cỡ / chỗ thanh giữ như cũ (mockup đo ra 1012 x 180, tâm cách đáy 108).
    RP_CAT_W: 1016,             // thân thanh (cả viền, không tính bóng)
    RP_CAT_H: 181,
    RP_CAT_Y: 107,              // tâm thanh cách đáy (trên banner): đáy thanh cách mép 16 (anh 06/11 "để tab sát cạnh dưới hơn"; mẫu 62)
    RP_CAT_IN: 15,              // ô chọn lùi vào trong thân trên / dưới (mockup: cao 151 / 181)
    RP_CAT_IN_X: 17,            // ô chọn đầu / cuối lùi vào trong thân ngang (mockup 20 - viền)
    RP_CAT_CHIP_W: [982, 492, 340],   // ngang ô chọn theo số nút (mockup: 2 nút 492, 3 nút 320-360)
    RP_CAT_PRESS: 0.94,         // mặt nút lúc ấn (ô chọn: RP_CAT_HI_PRESS)
    RP_CAT_HI_PRESS: 0.97,
    // Còn 1 / 2 nhóm: nút rộng, chữ DÀI "RETRO GAMES" (anh 09/11 "ẩn 1 tab thì 2 tab kia phải chia đều 2 bên, ẩn 2 tab
    // thì tab còn lại chiếm cả dải"); mockup D 2 nút vẫn icon trên chữ. RP_CAT_ROW = true: icon nằm trái chữ như thanh cũ.
    RP_CAT_WIDE: true,
    RP_CAT_ROW: false,
    RP_CAT_ICON_DY: 25,         // tâm icon trên tâm thanh (mockup 133 - 108)
    RP_CAT_LBL_DY: -36,         // tâm chữ dưới tâm thanh (mockup 72 - 108)
    RP_CAT_ICON_BOX: [[124, 70], [124, 70], [108, 70]],   // hộp vừa icon theo số nút (1, 2, 3)
    RP_CAT_ICON_ROW: [74, 50],
    RP_CAT_ROW_GAP: 16,
    RP_CAT_LBL_H: [24, 24, 27], // cao chữ hoa theo số nút
    RP_CAT_CHEV: [26, 16],      // mũi tên ^ sau chữ RETRO: rộng, cao
    RP_CAT_CHEV_GAP: 9,
    RP_CAT_CHEV_DY: 2,
    // Ô chọn trượt (anh 03/12 "action chạy vùng focus từ tab hiện tại sang tab mới, thật đã mắt, thật mượt"): thời gian
    // = SLIDE[0] + SLIDE[1] x (số nút - 1); vượt đích OVER (tỉ lệ quãng, trần đv) rồi lùi về; co giãn STRETCH (giãn ngang,
    // dẹt dọc) lúc tăng tốc; mặt nút mới sáng khi ô đã đi ARRIVE thời gian, icon nảy BOUNCE (cỡ, lên, về).
    RP_CAT_SLIDE: [0.30, 0.05],
    RP_CAT_OVER: [0.04, 14],
    RP_CAT_STRETCH: [0.10, 0.08],
    RP_CAT_ARRIVE: 0.2,
    RP_CAT_TINT: 0.11,
    RP_CAT_BOUNCE: [1.12, 0.1, 0.2],
    RP_CAT_TAG: 7301,           // tag action tô màu (+1 độ mờ icon, +2 nảy)
    // Lưới game chạy hết màn tới đáy, thanh nổi lớp trên (như nút tròn cũ, anh 31/10): cuối bảng thêm một hàng trống cao
    // chừng này — cuộn hết thì thẻ hàng cuối nằm trên đỉnh thanh + dải mờ (107 + 90 + 30 + khe).
    RP_MENU_PAD: 236,
    RP_CAT_FADE: 30,            // dưới thanh là nền trơn như mẫu: dải màu nền đặc tới tâm thanh + mờ dần tới quá đỉnh thanh chừng này
    // Danh sách chọn hệ máy của nhóm nhiều tab: bảng kính 9-slice + đuôi chỉ xuống nút vừa bấm, ô RP_POP_TILE; tối đa
    // RP_POP_COLS ô một hàng, nhiều hơn thì xuống hàng (hệ máy thêm sau).
    RP_POP_TILE: [218, 189],    // ô: rộng, cao
    RP_POP_GAP: 15,             // khe giữa hai ô (ngang + dọc)
    RP_POP_COLS: 4,
    RP_POP_PAD: [37, 31, 40],   // lề trái / phải, trên, dưới trong thân
    RP_POP_ABOVE: 30,           // đỉnh thanh -> đáy thân (đuôi lấp khe)
    RP_POP_FACE: [170, 92, 15, -58, 25],   // mặt ô (mockup): hộp icon rộng, cao; tâm icon / tâm tên so tâm ô; cao chữ tên
    RP_POP_TAIL_UP: 2,          // mép trên đuôi chồng lên đáy thân (che viền đáy đúng khúc đuôi, lòng cùng màu)
    RP_POP_TAIL_IN: 70,         // tâm đuôi cách mép thân ít nhất
    RP_POP_FROM: 0.6,           // bung từ đuôi: cỡ đầu
    RP_POP_TIME: 0.22,
    RP_POP_VEIL: 110,           // độ đục lớp phủ màn
    RP_POP_SLIDE: [0.24, 0.05], // ô chọn trong danh sách trượt sang hệ vừa chọn (như RP_CAT_SLIDE)
    RP_POP_PICK: 0.04,          // ô chọn tới nơi (70 % cú trượt) + chừng này thì đóng danh sách + đổi tab
    RP_POP_SLOP: 14,            // ngón đi quá chừng này là kéo, không tính chạm

    // Màn SEARCH (luồng cũ khi reviewTabs rỗng) và màn "Searching..." ngay sau khi bấm: khuôn A, số đo + chỗ đặt cụm
    // (giữa dải trời trống của tranh nền, anh 17/11 + 03/12) ở RP.SR.

    // Lưới game: chạm cả thẻ (rpCardHitArea) và đà cuộn (rpInstallFling). Vận tốc tính
    // bằng đơn vị thiết kế mỗi giây.
    RP_PRESS_TINT: cc.color(166, 166, 166),   // như fr.Button lúc bấm
    RP_FLING_WINDOW_MS: 80,     // đo vận tốc ngón tay trên chừng này ms cuối
    RP_FLING_GAIN: 1.2,         // đà lúc nhả = vận tốc ngón tay x hệ số
    RP_FLING_TAU: 0.55,         // hằng số tắt dần (giây): quãng trôi = đà x TAU
    RP_FLING_MIN_V: 300,        // nhả chậm hơn: không tự trôi, để TableView lo như cũ
    RP_FLING_MAX_V: 16000,
    RP_FLING_CATCH_V: 250,      // chạm lúc bảng còn trôi nhanh hơn: chỉ để dừng, không mở game
    RP_FLING_CHAIN_MS: 400,     // vuốt tiếp cùng chiều nhanh trong chừng này: cộng đà còn lại
    RP_FLING_TAG: 20991,

    ctor: function (opts) {
        this.rpTheme = null;
        this.rpMain = null;
        this.rpTint = null;
        this.rpThemeIdx = -1;
        this.rpBgSet = null;
        this.rpBgFadeSet = null;
        this.rpBgId = null;
        this.rpBgCols = null;
        this.rpFadeTop = null;
        this.rpFadeBot = null;
        this.rpSparks = [];
        this.rpPrivacyFace = null;
        this.rpCar = null;
        this.rpCarOn = false;
        this.rpCarFromFilter = false;
        this.rpSr = null;
        this.rpBar = null;
        this.rpTabScroll = null;
        this.rpTabW = 0;
        this.rpTabScrollable = false;
        this.rpTabTouching = false;
        this.rpLastTabTouch = 0;
        this.rpAutoScrolling = false;
        this.rpEnteredOnce = false;
        this.rpNeedRecenter = false;
        this.rpFling = null;
        this.rpCatBar = null;
        this.rpCatOn = false;
        this.rpPop = null;
        this.rpCatPreview = null;
        this.rpFadeSolid = null;
        this.rpFold = null;     // băng chuyền thu khi cuộn lưới (rpFoldTick); rpFoldE = mức thu đã làm mượt 0..1
        this.rpFoldE = 0;
        this.rpMenu = null;     // bảng menu ≡ đang mở
        this.rpMenuBtn = null;
        // Đầu trang D: màn thấp hơn mẫu thì co dải tranh giữa tiêu đề và YOU MIGHT LIKE (tiêu đề co 1/4 phần đó).
        var sq = Math.min(this.RP_D_SQUEEZE_MAX, Math.max(0, this.RP_D_TALL - cc.winSize.height) * this.RP_D_SQUEEZE);
        this.RP_HEADER_H = Math.round(this.RP_D_HEADER_H - sq);
        this.RP_LOGO_Y = Math.round(this.RP_D_LOGO_Y - sq / 4);
        if (cc.sys.os === cc.sys.OS_IOS) this.rpApplyIosSafeArea();
        this.rpSlot = RP.applyDayTheme();     // theme sáng theo giờ: RP.D của khung hiện tại TRƯỚC khi dựng
        this.suggestSeed = RP.carSeed;        // cùng bộ banner splash đã nạp trước (RP.preloadMenu)
        this._super(opts);
    },

    /**
     * CHỈ iOS (nhánh ios 07/12/2026): app vẽ tràn cả màn, vùng an toàn trên (Dynamic Island / tai thỏ / dải trạng thái)
     * và dưới (thanh home) không tự chừa — tiêu đề từng chạm đảo (đỉnh chữ 43 pt < đáy đảo 47,7 pt trên iPhone 15).
     * Dời cả đầu trang xuống safeTop: tiêu đề, nút ≡, Privacy đo từ mép trên màn (RP_LOGO_Y, rpBuildMenuButton,
     * RP_PRIVACY_Y) và mép trên YOU MIGHT LIKE / lưới (RP_HEADER_H) cùng cộng safeTop; thanh thể loại đáy + hàng trống
     * cuối lưới nâng thêm safeBottom. Đơn vị thiết kế từ cc.view.getSafeAreaRect() (toạ độ GL, gốc dưới trái).
     * Android không gọi hàm này (ctor gác OS_IOS) — bố cục Android giữ nguyên.
     */
    rpApplyIosSafeArea: function () {
        var r = cc.view.getSafeAreaRect ? cc.view.getSafeAreaRect() : null, H = cc.winSize.height;
        if (!r || !(r.height > 0)) return;
        var top = Math.max(0, Math.round(H - (r.y + r.height))), bottom = Math.max(0, Math.round(r.y));
        this.rpSafeTop = top;
        this.rpSafeBottom = bottom;
        this.RP_HEADER_H += top;
        this.RP_LOGO_Y += top;
        this.RP_PRIVACY_Y += top;
        // Thanh thể loại: anh 08/12 (TestFlight bản 6) "chỉ cao vừa đủ hơn thanh ngang của iPhone" -> đáy thanh ngay trên
        // vạch home (vạch nằm ~13 pt cuối của vùng an toàn 34 pt) thay vì trên cả vùng an toàn: đáy thanh = 0,6 x safeBottom
        // (iPhone 17 Pro Max ~20 pt, hở vạch ~7 pt); lưới được thêm chỗ, đáy bớt trống.
        var catLift = Math.max(0, Math.round(bottom * 0.6) - 16);
        this.RP_CAT_Y += catLift;
        this.RP_MENU_PAD += catLift;
        cc.log("RP iOS safe area: top " + top + " bottom " + bottom + " (winH " + Math.round(H) + ")");
    },

    /* == Nền + đầu trang ================================================== */

    /**
     * Gọi đầu updateSystemTabsVisual: chạy ngay lúc chạm tab (không đợi bảng trượt xong) và mỗi lần refreshTabs.
     * Hai việc: bộ màu RP (popup, splash lần mở app sau, đĩa màn SEARCH) theo RP.TAB_THEME như 06/10, và nền gradient
     * kẹo theo tab (RP.CANDY_BG).
     */
    rpApplyTheme: function () {
        var th = RP.setTheme(RP.themeIndexOf(this.currentSystem));
        if (th.idx !== this.rpThemeIdx) {
            this.rpThemeIdx = th.idx;
            this.rpTheme = th.src;
            this.rpMain = th.main;
            this.rpTint = th.tint;
            cc.log("MENU THEME (doc): " + th.src.name + " <- tab " + this.currentSystem);
        }
        this.rpPaintBg(this.currentSystem);
        this.rpPaintTabArt();
    },

    /** Nút PLAY / bi mũi tên giao diện D: một bộ trắng / graphite cho mọi tab (bản kẹo 06/11: rp_<kind>_<tab> màu tab). */
    rpTabArt: function (kind) {
        return kind === "play" ? RP.D.PLAY : RP.D.ARROW;
    },

    /** Thay ảnh `sp` (giữ cỡ cao `h` đv) khi khác file `holder.rpFile`. setTexture(tên file) đặt lại khung cắt = cả ảnh. */
    rpSwapArt: function (holder, sp, f, h) {
        if (!holder || !sp || holder.rpFile === f) return;
        holder.rpFile = f;
        sp.setTexture(f);
        sp.setScale(h / sp.getContentSize().height);
        if (holder.rpBaseScale !== undefined) holder.rpBaseScale = sp.getScale();
    },

    /** Mũi tên băng chuyền + nút PLAY mọi banner theo màu tab hiện tại (rpApplyTheme gọi mỗi lần đổi tab). */
    rpPaintTabArt: function () {
        var car = this.rpCar;
        if (!car) return;
        var fa = this.rpTabArt("arrow"), fp = this.rpTabArt("play"), i;
        this.rpSwapArt(car.arrowL, car.arrowL.ball, fa, this.RP_CAR_ARROW_D);
        this.rpSwapArt(car.arrowR, car.arrowR.ball, fa, this.RP_CAR_ARROW_D);
        for (i = 0; i < car.cards.length; i++) {
            var pl = car.cards[i].rpPlay;
            if (pl) this.rpSwapArt(pl, pl.rpImg, fp, pl.rpH);
        }
    },

    /**
     * Ghi đè bản ngang (hue ngẫu nhiên + hoạ tiết). Gọi trong ctor GuiGameMenu, TRƯỚC initTableGames — nên chiều
     * cao đầu trang phải chốt ở đây.
     */
    applyMenuTheme: function () {
        var title = this.panelTitle;
        if (!title || !this._rootNode) return;
        // Màu của tab đang chọn: ctor GuiRetroGames đọc tab lưu TRƯỚC khi gọi tới đây.
        // initSystemTabs có kéo sang tab khác thì updateSystemTabsVisual -> rpApplyTheme tô lại.
        var th = RP.setTheme(RP.themeIndexOf(this.currentSystem));
        this.rpThemeIdx = th.idx;
        this.rpTheme = th.src;
        this.rpMain = th.main;
        this.rpTint = th.tint;

        var sz = this._rootNode.getContentSize(), W = sz.width, H = sz.height;
        // Nền phủ kín màn, dưới mọi con của JSON: tranh nhóm tab (giao diện D). Bộ thứ hai đè lên mang tranh nhóm vừa
        // rời rồi mờ dần đi khi đổi nhóm.
        this.rpBgSet = this.rpBuildArtSet(W, H);
        this._rootNode.addChild(this.rpBgSet, -2);
        this.rpBgFadeSet = this.rpBuildArtSet(W, H);
        this.rpBgFadeSet.setVisible(false);
        this._rootNode.addChild(this.rpBgFadeSet, -1);
        this.rpBgId = null;
        this.rpPaintBg(this.currentSystem);

        if (this.imgBg) this.imgBg.setVisible(false);
        if (this.panelBackground) this.panelBackground.setVisible(false);
        if (this.imgTitleBg) this.imgTitleBg.setVisible(false);
        // Hai đường kẻ của panelRecent (JSON cũ, không ai dùng) rơi vào giữa lưới dọc.
        var recent = this._rootNode.getChildByName("panelRecent");
        if (recent) recent.setVisible(false);

        title.setContentSize(cc.size(W, this.RP_HEADER_H));
        title.setPosition(0, H);
        title.setBackGroundColorType(ccui.Layout.BG_COLOR_NONE);
        if (this.borderBottom) this.borderBottom.setVisible(false);
        this.rpLayoutHeaderButtons();
        this.rpFitWideLabels();
        this.rpStyleSearch();
    },

    /** Một bộ nền: ba LayerGradient xếp chồng theo hai mốc RP_BG_STOP1/2 (gối nhau 1 đơn vị, khỏi hở chỉ). */
    rpBuildBgSet: function (W, H) {
        var set = new cc.Node();
        set.setCascadeOpacityEnabled(true);
        var s1 = this.RP_BG_STOP1, s2 = this.RP_BG_STOP2, c = cc.color(255, 255, 255);
        var parts = [[H - s1, s1], [H - s2, s2 - s1 + 1], [0, H - s2 + 1]];   // [y đáy, cao]
        set.rpLayers = [];
        for (var i = 0; i < parts.length; i++) {
            var g = new cc.LayerGradient(c, c);
            g.setContentSize(W, Math.max(1, parts[i][1]));
            g.setPosition(0, parts[i][0]);
            set.addChild(g);
            set.rpLayers.push(g);
        }
        return set;
    },

    rpColorBgSet: function (set, cols) {
        for (var i = 0; i < set.rpLayers.length; i++) {
            set.rpLayers[i].setStartColor(cols[i]);
            set.rpLayers[i].setEndColor(cols[i + 1]);
        }
    },

    /**
     * Một bộ nền D: BASE phủ màn + tranh nhóm tab (rộng bằng màn, mép trên trùng mép màn) + dải tối nhẹ sau tiêu đề + dải
     * mờ về BASE ngay trên mép lưới + BASE đặc phần dưới (rpPlaceArt đặt hai dải theo mép lưới).
     */
    rpBuildArtSet: function (W, H) {
        var D = RP.D, b = D.BASE, set = new cc.Node();
        set.setCascadeOpacityEnabled(true);
        set.addChild(new cc.LayerColor(b, W, H), 0);
        var g0 = RP.defaultGroup();
        var art = new cc.Sprite(D.BG + g0 + D.BG_SUF + ".webp");
        art.setAnchorPoint(0.5, 1);
        art.setScale(W / D.BG_W);
        art.setPosition(W / 2, H);
        set.addChild(art, 1);
        var tc = D.TOP_SHADE_COL;
        var top = new cc.LayerGradient(cc.color(tc.r, tc.g, tc.b, D.TOP_SHADE_A), cc.color(tc.r, tc.g, tc.b, 0));
        top.setContentSize(W, D.TOP_SHADE);
        top.setPosition(0, H - D.TOP_SHADE);
        set.addChild(top, 2);
        var fade = new cc.LayerGradient(cc.color(b.r, b.g, b.b, 0), cc.color(b.r, b.g, b.b, 255));
        fade.setContentSize(W, D.ART_FADE);
        set.addChild(fade, 2);
        var solid = new cc.LayerColor(b, W, 1);
        set.addChild(solid, 2);
        // Màn SEARCH (rpSyncArtMode): tối nhẹ phía đáy như splash, chỉ hiện ở màn đó.
        var shade = new cc.LayerGradient(cc.color(b.r, b.g, b.b, 0), cc.color(b.r, b.g, b.b, D.SPLASH_SHADE_A));
        shade.setContentSize(W, Math.round(H * D.SPLASH_SHADE_H));
        shade.setVisible(false);
        set.addChild(shade, 2);
        set.rpArt = art;
        set.rpFade = fade;
        set.rpSolid = solid;
        set.rpShade = shade;
        set.rpFull = false;
        set.rpGroup = g0;
        return set;
    },

    /**
     * Màn SEARCH (lưới rỗng + nút SEARCH / thẻ đang soi): lưới không có ô nào nên mép lưới nằm sát logo, tranh chỉ lộ một
     * dải trên đầu còn lại là BASE đặc — bản tối đen xì (anh 10/11: "chỉ thấy 1 ít background ở trên, bên dưới đen xì").
     * Màn này cho tranh phủ kín màn y như splash (cắt giữa + tối nhẹ phía đáy), bỏ dải mờ / BASE đặc của mép lưới; có game
     * trong lưới thì trả về kiểu thường (tranh neo mép trên rộng bằng màn). Gọi cuối rpPlaceFades và refreshTabs.
     */
    rpIsSearchScreen: function () {
        if (this.gameList && this.gameList.length) return false;
        return !!((this.btnSearch && this.btnSearch.isVisible()) || (this.panelSearching && this.panelSearching.isVisible()));
    },

    /** iOS: nút GO PREMIUM chỉ hiện khi đã có danh sách game — màn TAP TO SEARCH / đang tìm thì giấu (anh 09/12: "thừa, gây rối"). */
    rpSyncPremHold: function () {
        var b = this._iosPremBtn;
        if (b && b.setHold) b.setHold(this.rpIsSearchScreen());
        this.rpSyncPremium(false);
    },

    /**
     * iOS Premium trên menu thường (anh 09/12 duyệt demo + "theo đề xuất"): đã Premium thì vương miện pixel (prem_crown, cùng
     * ảnh Thư viện) giữa trên logo — cả màn tìm game; ruy băng PREMIUM MEMBER (prem_member) đúng chỗ nút GO PREMIUM — CHỈ khi
     * đã có danh sách game (màn TAP TO SEARCH / đang tìm thì không, như nút mua). Gọi: dựng đầu trang, đổi màn tìm / danh
     * sách (rpSyncPremHold), quyền Premium đổi (IOSPremiumUI._onPremiumState).
     */
    rpSyncPremium: function (animate) {
        if (cc.sys.os !== cc.sys.OS_IOS || typeof IOSPremium === "undefined" || typeof RGL === "undefined") return;
        var on = IOSPremium.isPremium(), rib = on && !this.rpIsSearchScreen();
        if (!on && this.rpPremCrown) {
            this.rpPremCrown.removeFromParent();
            this.rpPremCrown = null;
        }
        if (on && !this.rpPremCrown && this.rpTitleHolder) this.rpBuildPremCrown(animate);
        if (!rib && this.rpPremRibbon) {
            this.rpPremRibbon.removeFromParent();
            this.rpPremRibbon = null;
        }
        if (rib && !this.rpPremRibbon) this.rpBuildPremRibbon(animate);
    },

    /**
     * Vương miện giữa trên logo: đáy cách đỉnh chữ CROWN_GAP (không chạm), cỡ mockup ~0,2 bề ngang "RETRO GAMES"; trên chỉ tới
     * đáy Dynamic Island (~0,82 vùng an toàn trên) — thiếu chỗ thì co, dưới 55 % thì bỏ. Quầng tia xoay + sao loé (như Thư viện).
     */
    rpBuildPremCrown: function (animate) {
        var holder = this.rpTitleHolder, P = RP.PREM;
        var cs = RGL.sprite("prem_crown"), cw0 = P.CROWN_W, k = cw0 / cs.getContentSize().width, full = cs.getContentSize().height * k;
        var base = this.RP_TITLE_H / 2 + P.CROWN_GAP;                       // đáy vương miện (toạ độ holder, tâm logo)
        var room = this.RP_LOGO_Y - (this.rpSafeTop || 0) * P.ISLAND_K - base;
        var crh = Math.min(full, room);
        if (crh < full * 0.55) return;
        k *= crh / full;
        cs.setScale(k);
        var cw = cs.getContentSize().width * k, cn = new cc.Node();
        cn.setPosition(0, base + crh / 2);
        cn.setCascadeOpacityEnabled(true);
        var halo = RGL.fit("prem_rays", cw * 1.45, null);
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
        holder.addChild(cn, 0);                                             // sau chữ (ảnh chữ z 1)
        this.rpPremCrown = cn;
        if (animate) RGL.reveal(cn, 0.1, 0.3);
    },

    /** Ruy băng PREMIUM MEMBER đúng tâm nút GO PREMIUM (cùng cha, cùng khoảng trái Dynamic Island), bề ngang = nút. */
    rpBuildPremRibbon: function (animate) {
        var btn = this._iosPremBtn, parent = btn && btn.getParent();
        if (!parent) return;
        var B = IOSPremiumUI.CFG.BTN_BIG, bw = B.W * btn.getScaleX(), bh = B.H * btn.getScaleY();
        var img = RGL.sprite("prem_member"), sz = img.getContentSize(), k = Math.min(bw * RP.PREM.RIBBON_W / sz.width, bh / sz.height);
        img.setScale(k);
        var bd = new cc.Node();
        // tâm dọc = hàng nút ≡ / viên vàng GO PREMIUM (_iosPremCy, anh 10/12 cân đối đầu trang), không phải tâm khung có đầu robot
        bd.setPosition(btn.getPositionX(), this._iosPremCy !== undefined ? this._iosPremCy : btn.getPositionY());
        bd.addChild(img, 1);
        parent.addChild(bd, B.Z);
        RGL.shine(bd, img, 4.2, 1.4, 3);
        RGL.twinkle(bd, sz.width * k * 0.3, -sz.height * k * 0.3, sz.height * k * 0.5, 0.8, 2.4, 5);
        this.rpPremRibbon = bd;
        if (animate) RGL.reveal(bd, 0.05, 0.3);
    },

    rpSyncArtMode: function () {
        var full = this.rpIsSearchScreen(), D = RP.D, W = cc.winSize.width, H = cc.winSize.height;
        var sets = [this.rpBgSet, this.rpBgFadeSet];
        for (var i = 0; i < sets.length; i++) {
            var set = sets[i];
            if (!set || !set.rpArt || set.rpFull === full) continue;
            set.rpFull = full;
            if (full) {
                set.rpArt.setAnchorPoint(0.5, 0.5);
                set.rpArt.setScale(Math.max(W / D.BG_W, H / D.BG_H));
                set.rpArt.setPosition(W / 2, H / 2);
            } else {
                set.rpArt.setAnchorPoint(0.5, 1);
                set.rpArt.setScale(W / D.BG_W);
                set.rpArt.setPosition(W / 2, H);
            }
            set.rpFade.setVisible(!full);
            set.rpSolid.setVisible(!full);
            if (set.rpShade) set.rpShade.setVisible(full);
        }
        // dải mờ màu BASE ở mép trên / dưới lưới: không có lưới thì thành vệt ngang trên tranh
        if (this.rpFadeTop) this.rpFadeTop.setVisible(!full);
        if (this.rpFadeBot) this.rpFadeBot.setVisible(!full);
        if (full && this.rpFadeSolid) this.rpFadeSolid.setVisible(false);
        this.rpSyncPremHold();
    },

    /** Mép trên lưới `top` (y gốc đáy màn): tranh mờ dần trong ART_FADE ngay trên đó, dưới là BASE đặc. */
    rpPlaceArt: function (set, top) {
        if (!set || !set.rpFade) return;
        set.rpFade.setPosition(0, top);
        set.rpSolid.setContentSize(cc.winSize.width, Math.max(1, top + 1));
        set.rpSolid.setPosition(0, 0);
    },

    rpArtGroup: function (set, g) {
        if (set.rpGroup === g) return;
        set.rpGroup = g;
        set.rpArt.setTexture(RP.D.BG + g + RP.D.BG_SUF + ".webp");
    },

    /**
     * Nhóm tranh nền của tab `id` + có lưu cho splash không. Màn review giấu phần retro: tranh casual thay phòng retro
     * (anh 10/11). Lưới pixel / SEARCH (không tab nào hiện; cả lúc ctor chưa dựng tab): nhóm mặc định RP.defaultGroup
     * (anh 11/12). Cả hai không lưu nhóm.
     */
    rpArtGroupOf: function (id) {
        var g = RP.groupOf(id), tab = this.findSystemTab(id);
        if (this.reviewMode) return { g: (tab && tab.visibleNow && g !== "retro") ? g : "casual", keep: false };
        if (!tab || !tab.visibleNow) return { g: RP.defaultGroup(), keep: false };
        return { g: g, keep: true };
    },

    /**
     * Nền theo tab `id`: tranh của nhóm tab (rpArtGroupOf); đổi nhóm lúc menu đang chạy thì tranh cũ mờ dần 0,35 s trên
     * tranh mới (ctor tô trước rồi tô lại khi biết tab nào hiện: đổi thẳng, không nháy).
     */
    rpPaintBg: function (id) {
        var a = this.rpArtGroupOf(id), key = id + "|" + a.g;
        if (!this.rpBgSet || key === this.rpBgId) return;
        this.rpBgId = key;
        this.rpBgCols = RP.candyBg(id);
        if (a.keep) RP.saveSplashBg(id);    // splash C++ (APK) còn nền màu tới lần build sau
        var g = a.g, set = this.rpBgSet, old = set.rpGroup, fade = this.rpBgFadeSet;
        RP._groupShown = g;
        if (a.keep) RP.saveGroup(g);
        if (g !== old) {
            if (fade && this.rpBgShown && this.isRunning()) {
                fade.stopAllActions();
                this.rpArtGroup(fade, old);
                fade.setVisible(true);
                fade.setOpacity(255);
                fade.runAction(cc.sequence(cc.fadeTo(0.35, 0), cc.hide()));
            }
            this.rpArtGroup(set, g);
        }
        this.rpBgShown = true;
        this.rpPaintFades();
        this.rpPaintEdges();
    },

    /** Nhãn Nunito Black. */
    rpText: function (str, size, color) {
        var t = new ccui.Text(String(str), RP.K.FONT, size);
        t.setTextColor(color || RP.K.NAME);
        return t;
    },

    /**
     * Góc phải trên: nút menu ≡ (09/11, rpBuildMenuButton; Privacy Policy là dòng đầu của bảng). Trước đó là chữ "Privacy"
     * trắng nhỏ (anh 23/10: "Privacy ko cần icon, làm nhỏ gọn đủ thấy thôi"; bản 22/10 là bi hồng + khiên + chữ PRIVACY).
     * NO ADS (nếu bật) viên hồng góc trái — đang tắt bằng GameUtils.ENABLE_REMOVE_ADS = false.
     */
    rpLayoutHeaderButtons: function () {
        var title = this.panelTitle, W = title.getContentSize().width, HH = this.RP_HEADER_H, K = RP.K;
        var size = this.RP_PRIVACY_SIZE;

        var lb = title.getChildByName("lbPrivacyPolicy");
        if (lb) lb.setVisible(false);
        // Privacy Policy nay là dòng đầu bảng menu ≡: nút JSON cũ ẩn + thôi nhận chạm (rpPlacePrivacy thôi đặt chỗ).
        if (this.btnPrivacyPolicy) {
            this.btnPrivacyPolicy.setVisible(false);
            this.btnPrivacyPolicy.setTouchEnabled(false);
        }
        this.rpPrivacyFace = null;
        this.rpBuildMenuButton();
        // CHỈ iOS (Premium, 07/12): viên NO ADS góc trên trái, đối xứng nút ≡ (src/UI/IOSPremiumUI.js). Android không vào.
        if (cc.sys.os === cc.sys.OS_IOS && typeof IOSPremiumUI !== "undefined") IOSPremiumUI.attachPortalButton(this);

        var ads = this.btnRemoveAds;
        if (ads) {
            var kids = ads.getChildren();
            for (var i = 0; i < kids.length; i++) kids[i].setVisible(false);
            var bw = 190, bh = 64;
            ads.ignoreContentAdaptWithSize(false);
            ads.setContentSize(cc.size(bw, bh));
            ads.setAnchorPoint(0.5, 0.5);
            ads.setPosition(40 + bw / 2, HH - this.RP_LOGO_Y);
            var pill = RP.s9(K.S9.play, bw, bh);
            pill.setPosition(bw / 2, bh / 2);
            ads.addChild(pill, -1);
            var t = this.rpText("NO ADS", 28, RP.WHITE);
            t.setPosition(bw / 2, bh / 2 + 3);
            ads.addChild(t, 2);
        }
    },

    /**
     * Mấy dòng chữ JSON dựng cho bề ngang 1920 (SEARCH, thông báo khoá, NO ADS xong): ở
     * khung 1080 chúng tràn mép. Thu tỉ lệ cho vừa, không đổi chữ.
     */
    rpFitWideLabels: function () {
        var W = cc.winSize.width, room = W - 80;
        var names = ["alertLb", "removeAdsSuccessLb", "removeAdsAlertLb"];   // lbSearch*: rpStyleSearch
        var find = function (node, name) {
            if (!node) return null;
            var hit = node.getChildByName(name);
            if (hit) return hit;
            var kids = node.getChildren();
            for (var i = 0; i < kids.length; i++) {
                hit = find(kids[i], name);
                if (hit) return hit;
            }
            return null;
        };
        for (var i = 0; i < names.length; i++) {
            var lb = find(this._rootNode, names[i]);
            if (!lb || !lb.getFontName) continue;
            var probe = new ccui.Text(lb.getString(), lb.getFontName(), lb.getFontSize());
            var w = probe.getContentSize().width;
            if (w <= room) continue;
            lb.ignoreContentAdaptWithSize(true);   // hộp JSON rộng 1920: bỏ, đo theo chữ
            lb.setScale(room / w);
        }
    },

    /* == Popup NEW GAME ===================================================== */

    /**
     * Như hàm cha (GUIs.js: mở khoá đủ tab, 1 lần / giờ, quốc gia, popup chưa mở) nhưng ưu tiên tranh DỌC
     * newGames[0].imgUrlPortrait cho mockup PA2 (RP.ngBuild); thiếu trường hoặc tải hỏng thì nạp banner ngang imgUrl
     * như cũ (cùng khung, ô tranh thấp theo ảnh). imgUrl vẫn bắt buộc: config luôn có, APK / portal cũ chỉ đọc trường đó.
     */
    loadNewGames: function () {
        cc.log("###### loadNewGames (doc)");
        var list = JsonRemoteConfig.getInstance().getNewGames();
        var gameData = list && list.length ? list[0] : null;
        if (!gameData || !gameData.imgUrl) return;
        if (!this.unlockedAll()) return;
        if (!GameUtils.canShowNewGame(gameData)) return;
        var self = this;
        var show = function (texture) {
            if (texture == null) return;
            if (gv.guiMgr.getGuiById(GuiId.POPUP_NEW_GAME)) return;
            if (self.rpMenu) self.rpCloseMenu(true);       // không để bảng menu ≡ nằm dưới popup (anh 03/12)
            GameUtils.markNewGameShown();
            gv.guiMgr.addGui(new PopupNewGame(texture, gameData), GuiId.POPUP_NEW_GAME, LayerId.LAYER_POPUP);
        };
        var tall = gameData.imgUrlPortrait;
        if (typeof tall !== "string" || tall.indexOf("http") !== 0) {
            this.loadNewGameBanner(gameData.imgUrl, show);
            return;
        }
        this.loadNewGameBanner(tall, function (texture) {
            if (texture) {
                show(texture);
                return;
            }
            cc.log("loadNewGames: tranh doc hong, dung banner ngang");
            // Sang khung sau mới tải tiếp: đang ở trong callback lỗi của chính downloader cũ, mà loadNewGameBanner
            // thay this.bannerDownloader bằng cái mới.
            self.scheduleOnce(function () {
                self.loadNewGameBanner(gameData.imgUrl, show);
            }, 0);
        });
    },

    /* == Màn SEARCH (khuôn A, RP.SR) ======================================== */

    /**
     * Luồng SEARCH của bản ngang (processSearchGames / onBtnSearchClicked) giữ nguyên; chỉ đổi hình theo khuôn A (RP.SR):
     *   btnSearch      — vùng bấm = nút xanh + mascot. Nút xanh nổi (gờ dày, quầng xanh, bóng đổ), kính lúp + "TAP TO
     *                    SEARCH"; băng game cầm kính lúp, tay cầm, ma bám mép trên; sao lấp lánh quanh;
     *   lbSearch       — cùng chuỗi JSON, câu nhỏ một dòng ngay dưới nút (viền + bóng để đọc rõ trên trời);
     *   panelSearching — nút đã ấn (mặt lún, viền xanh sáng) đúng chỗ, kính lúp chạy vòng như bản cũ, hai dòng chữ của
     *                    lbSearching + ba chấm chạy (nhãn riêng cùng nhịp hàm cha), băng game nhảy, pháo hoa mascot.
     * Dải tab ẩn ở hai trạng thái này; cụm đặt giữa dải trời trống của tranh nền (RP.SR.GAP_*, anh 17/11 + 03/12).
     */
    rpStyleSearch: function () {
        var btn = this.btnSearch;
        if (!btn) return;
        var S = RP.SR, W = cc.winSize.width, H = cc.winSize.height, light = !!RP.D.LIGHT;
        // tranh phủ màn (rpSyncArtMode: scale cover s, tâm giữa màn) -> B0 (tâm viền nút chờ, y lên): giữa dải trống
        // (GAP_*), màn thấp không đủ dải thì sát dưới đáy đảo (ISL_*). Cụm từ đáy câu mô tả (B0 - 240) tới đỉnh pháo hoa
        // (B0 + 560): không lấn tiêu đề, không lọt đáy màn.
        var s = Math.max(W / RP.D.BG_W, H / RP.D.BG_H);
        var b0 = Math.min(H / 2 + S.GAP_K * s + S.GAP_C, H / 2 + S.ISL_K * s + S.ISL_C);
        b0 = Math.max(270, Math.min(b0, H - this.RP_HEADER_H - 560));
        var x0 = W / 2;
        var P = { x0: x0, b0: b0, introDone: false, sparks: [], sparkS: [] };
        this.rpSr = P;

        // Vùng bấm: nút + mascot (ngón chạm mascot cũng là tìm). Gốc node `face` = B0.
        var hitW = 920, hitB = -165, hitT = 470;
        btn.ignoreContentAdaptWithSize(false);
        btn.setContentSize(cc.size(hitW, hitT - hitB));
        btn.setAnchorPoint(0.5, 0.5);
        btn.setPosition(x0, b0 + (hitT + hitB) / 2);
        var face = new cc.Node();
        face.setPosition(hitW / 2, -hitB);
        btn.addChild(face, 0);
        P.face = face;
        P.faceY = -hitB;

        // bóng đổ + quầng xanh quanh nút
        var shadow = RP.pillGlow(S.BTN_RIM_W, S.BTN_RIM_H, S.SHADOW_M);
        shadow.setColor(light ? RP.D.SHADOW : cc.color(0, 0, 0));
        shadow.setOpacity(light ? S.SHADOW_A_L : S.SHADOW_A);
        shadow.setPosition(0, S.SHADOW_DY);
        face.addChild(shadow, 0);
        var glow = RP.pillGlow(S.GLOW_BOX[2], S.GLOW_BOX[3], S.GLOW_M);
        glow.setPosition(S.GLOW_BOX[0], S.GLOW_BOX[1]);
        glow.setColor(S.GLOW);
        glow.setOpacity(S.GLOW_A);
        face.addChild(glow, 0);
        P.glow = glow;

        // sao lấp lánh (sau mascot)
        for (var i = 0; i < S.SPARKS.length; i++) {
            var sp = new cc.Sprite(S.SPARK), sk = S.SPARKS[i];
            sp.setPosition(sk[0], sk[1]);
            sp.setScale(0);
            face.addChild(sp, 1);
            P.sparks.push(sp);
            P.sparkS.push(sk[2] / S.SPARK_W);
        }

        // nút (thở) + kính lúp + TAP TO SEARCH
        var pulse = new cc.Node();
        face.addChild(pulse, 2);
        P.pulse = pulse;
        var key = this.rpSearchKey(S.BTN, S.BTN_CAP, S.BTN_K, S.BTN_RIM_W, S.BTN_RIM_PAD);
        key.setPosition(0, S.BTN_DY);
        pulse.addChild(key, 0);
        var glass = new cc.Sprite(S.GLASS);
        glass.setScale(S.GLASS_S);
        glass.setPosition(S.GLASS_X, S.GLASS_Y);
        pulse.addChild(glass, 1);
        var tap = RP.ngLabel(S.TAP_TEXT, S.TAP_FONT, S.TAP_SIZE, cc.color(255, 255, 255), S.TAP_KERN);
        tap.enableShadow(S.TAP_SHADOW, cc.size(0, -4), 0);
        tap.setPosition(S.TAP_X, S.TAP_Y);
        pulse.addChild(tap, 1);

        // mascot bám mép trên nút (tay vẽ đè lên viền nút)
        P.cart = this.rpSearchPiece(face, S.CART, 3);
        P.ctrl = this.rpSearchPiece(face, S.CTRL, 3);
        P.ghost = this.rpSearchPiece(face, S.GHOST, 3);

        if (this.lbSearch) {
            var lb = this.lbSearch;
            lb.ignoreContentAdaptWithSize(true);   // hộp JSON rộng 1920 cố định: bỏ
            lb.setFontName(S.CAP_FONT);
            lb.setFontSize(S.CAP_SIZE);
            lb.setTextColor(RP.D.TEXT);
            lb.setColor(cc.color(255, 255, 255));
            lb.enableOutline(light ? S.CAP_EDGE_L : S.CAP_EDGE_D, S.CAP_OUT);
            if (!light) lb.enableShadow(cc.color(0, 0, 0, 160), cc.size(0, -3), 0);
            lb.setTextHorizontalAlignment(cc.TEXT_ALIGNMENT_CENTER);
            lb.setAnchorPoint(0.5, 0.5);
            lb.setPosition(x0, b0 + S.CAP_Y);
            var cw = lb.getContentSize().width;
            lb.setScale((cw > S.CAP_MAX_W && cw > 0) ? S.CAP_MAX_W / cw : 1);
            lb.setLocalZOrder(2);   // trên nút (z 1, đặt ở ctor GuiGameMenu)
        }

        var panel = this.panelSearching;
        if (panel) {
            // Toạ độ trong panel = toạ độ màn (panel phủ kín màn, neo giữa, đặt giữa).
            panel.setBackGroundColorType(ccui.Layout.BG_COLOR_NONE);
            var oy = b0 + S.ON_Y;
            var glow2 = RP.pillGlow(S.ON_GLOW_BOX[2], S.ON_GLOW_BOX[3], S.ON_GLOW_M);
            glow2.setColor(S.ON_GLOW);
            glow2.setOpacity(S.ON_GLOW_A);
            glow2.setPosition(x0 + S.ON_GLOW_BOX[0], oy + S.ON_GLOW_BOX[1]);
            panel.addChild(glow2, 0);
            P.glow2 = glow2;
            var key2 = this.rpSearchKey(S.BTN_ON, S.ON_CAP, S.ON_K, S.ON_RIM_W, S.ON_RIM_PAD);
            key2.setPosition(x0, oy + S.ON_DY);
            panel.addChild(key2, 2);
            var g2 = new cc.Sprite(S.GLASS);
            g2.setScale(S.ON_GLASS_S);
            panel.addChild(g2, 3);
            P.scanGlass = g2;
            P.scanC = cc.p(x0 + S.ON_GLASS_X, b0 + S.ON_GLASS_Y);
            g2.setPosition(P.scanC);
            // lbSearching: ẩn, chỉ lấy chuỗi; hàm cha vẫn chạy action nối "." trên nó (vô hình), mình vẽ hai dòng riêng
            var str = this.lbSearching ? String(this.lbSearching.getString()) : "Searching Game Files on your device";
            if (this.lbSearching) this.lbSearching.setVisible(false);
            var cut = str.indexOf(" on your device"), l1 = str, l2 = "";
            if (cut > 0) {
                l1 = str.substr(0, cut);
                l2 = str.substr(cut + 1);
            }
            var t1 = RP.ngLabel(l1, S.ON_FONT, S.L1_SIZE, cc.color(255, 255, 255), 0);
            t1.enableShadow(S.ON_SHADOW, cc.size(0, -3), 0);
            panel.addChild(t1, 3);
            var dots = RP.ngLabel("...", S.ON_FONT, l2 ? S.L2_SIZE : S.L1_SIZE, cc.color(255, 255, 255),
                l2 ? S.L2_KERN : 0);
            dots.enableShadow(S.ON_SHADOW, cc.size(0, -3), 0);
            dots.setAnchorPoint(0, 0.5);
            panel.addChild(dots, 3);
            var dw = dots.getContentSize().width;
            if (l2) {
                t1.setPosition(x0 + S.L1_X, b0 + S.L1_Y);
                var t2 = RP.ngLabel(l2, S.ON_FONT, S.L2_SIZE, cc.color(255, 255, 255), S.L2_KERN);
                t2.enableShadow(S.ON_SHADOW, cc.size(0, -3), 0);
                t2.setAnchorPoint(0, 0.5);
                var w2 = t2.getContentSize().width, left = x0 + S.L2_X - (w2 + dw) / 2;
                t2.setPosition(left, b0 + S.L2_Y);
                panel.addChild(t2, 3);
                dots.setPosition(left + w2, b0 + S.L2_Y);
            } else {
                var w1 = t1.getContentSize().width, ly = b0 + (S.L1_Y + S.L2_Y) / 2;
                t1.setAnchorPoint(0, 0.5);
                t1.setPosition(x0 + S.L1_X - (w1 + dw) / 2, ly);
                dots.setPosition(x0 + S.L1_X - (w1 + dw) / 2 + w1, ly);
            }
            dots.setString("");
            P.dots = dots;
            P.jump = this.rpSearchPiece(panel, S.JUMP, 4);
            P.jump.setPosition(x0 + S.JUMP[1], b0 + S.JUMP[2]);
        }
        this.rpStartSearchPulse();
    },

    /** Nút xanh 9-slice ngang (2 đầu tròn giữ nguyên, kéo dải thẳng): rộng theo vạch viền rimW của khuôn, phóng k. */
    rpSearchKey: function (file, cap, k, rimW, rimPad) {
        var probe = new cc.Sprite(file), sz = probe.getContentSize();
        var w = rimW + 2 * rimPad * k, h = sz.height * k;
        return RP.s9({ file: file, cap: [cap, 2, sz.width - 2 * cap, sz.height - 4], k: 1 / k }, w, h);
    },

    /** Mảnh [ảnh, dx, dy, cỡ, xoay, lật] đặt theo B0 vào `parent` (gốc = B0, hoặc panel: toạ độ màn, đặt lại sau). */
    rpSearchPiece: function (parent, d, z) {
        var sp = new cc.Sprite(d[0]);
        sp.setScale(d[3]);
        if (d[4]) sp.setRotation(d[4]);
        if (d[5]) sp.setFlippedX(true);
        sp.setPosition(d[1], d[2]);
        parent.addChild(sp, z);
        sp.rpBase = cc.p(d[1], d[2]);
        sp.rpS = d[3];
        sp.rpRot = d[4] || 0;
        return sp;
    },

    /**
     * Màn chờ: lần đầu nút bung + mascot nhô lên lần lượt + câu hiện dần (casual "wow", anh 05/11), rồi chạy vòng nghỉ:
     * nút thở (scaleTo tuyệt đối, nhịp cũ ~2 s), quầng nhịp, băng game lắc kính lúp, tay cầm / ma nhấp nhô, sao lấp lánh.
     * Gọi lại ở onEnter (cleanup xoá action): lần sau chỉ đặt lại trạng thái nghỉ rồi chạy vòng nghỉ.
     */
    rpStartSearchPulse: function () {
        var P = this.rpSr;
        if (!P || !this.btnSearch || !this.btnSearch.isVisible()) return;
        // onEnter + processSearchGames cùng gọi: vòng đang chạy (kể cả màn mở đầu) thì thôi; cleanup xoá action thì dựng lại
        if (P.pulse.getNumberOfRunningActions() > 0) return;
        var S = RP.SR, first = !P.introDone, self = this;
        P.introDone = true;
        var mas = [P.cart, P.ctrl, P.ghost];
        var i, n;
        P.pulse.stopAllActions();
        P.pulse.setScale(1);
        P.glow.stopAllActions();
        P.glow.setOpacity(S.GLOW_A);
        for (i = 0; i < mas.length; i++) {
            n = mas[i];
            n.stopAllActions();
            n.setVisible(true);
            n.setPosition(n.rpBase);
            n.setScale(n.rpS);
            n.setRotation(n.rpRot);
        }
        for (i = 0; i < P.sparks.length; i++) {
            P.sparks[i].stopAllActions();
            P.sparks[i].setScale(0);
        }
        P.face.setPositionY(P.faceY);
        var t0 = 0;
        if (first) {
            P.pulse.setScale(0.82);
            P.pulse.runAction(cc.scaleTo(0.34, 1).easing(cc.easeBackOut()));
            var lift = function (node, delay) {
                node.setVisible(false);
                node.setPositionY(node.rpBase.y - 80);
                node.runAction(cc.sequence(cc.delayTime(delay), cc.show(),
                    cc.moveTo(0.36, node.rpBase).easing(cc.easeBackOut())));
            };
            lift(P.cart, 0.16);
            lift(P.ctrl, 0.26);
            lift(P.ghost, 0.34);
            if (this.lbSearch) {
                this.lbSearch.setCascadeOpacityEnabled(true);
                this.lbSearch.setOpacity(0);
                this.lbSearch.runAction(cc.sequence(cc.delayTime(0.42), cc.fadeIn(0.3)));
            }
            t0 = 0.75;
        }
        var later = function (node, fn) {
            node.runAction(cc.sequence(cc.delayTime(t0), cc.callFunc(fn)));
        };
        // RepeatForever ở NGOÀI CÙNG (memory cc-repeatforever-ngoai-cung); thở bằng scaleTo tuyệt đối.
        later(P.pulse, function () {
            self.rpSearchBreath();
        });
        later(P.glow, function () {
            P.glow.runAction(cc.repeatForever(cc.sequence(
                cc.fadeTo(1.0, Math.round(S.GLOW_A * 0.55)).easing(cc.easeSineInOut()),
                cc.fadeTo(1.0, S.GLOW_A).easing(cc.easeSineInOut()))));
        });
        later(P.cart, function () {
            P.cart.runAction(cc.repeatForever(cc.sequence(
                cc.rotateTo(1.1, P.cart.rpRot + 3.5).easing(cc.easeSineInOut()),
                cc.rotateTo(1.1, P.cart.rpRot - 3.5).easing(cc.easeSineInOut()))));
        });
        later(P.ctrl, function () {
            P.ctrl.runAction(cc.repeatForever(cc.sequence(
                cc.moveTo(0.75, cc.p(P.ctrl.rpBase.x, P.ctrl.rpBase.y + 7)).easing(cc.easeSineInOut()),
                cc.moveTo(0.75, P.ctrl.rpBase).easing(cc.easeSineInOut()))));
        });
        later(P.ghost, function () {
            P.ghost.runAction(cc.repeatForever(cc.sequence(
                cc.moveTo(0.95, cc.p(P.ghost.rpBase.x, P.ghost.rpBase.y + 9)).easing(cc.easeSineInOut()),
                cc.moveTo(0.95, P.ghost.rpBase).easing(cc.easeSineInOut()))));
        });
        for (i = 0; i < P.sparks.length; i++) {
            (function (sp, s1, k) {
                sp.runAction(cc.repeatForever(cc.sequence(
                    cc.delayTime(0.25 + (k * 0.37) % 1.1),
                    cc.spawn(cc.scaleTo(0.32, s1).easing(cc.easeSineOut()), cc.rotateBy(0.32, 45)),
                    cc.spawn(cc.scaleTo(0.42, 0).easing(cc.easeSineIn()), cc.rotateBy(0.42, 45)),
                    cc.delayTime(0.5 + (k * 0.23) % 0.7))));
            })(P.sparks[i], P.sparkS[i], i);
        }
    },

    /** Nút thở: nhịp của bản cũ (nghỉ 1,4 s, phồng 0,22 s, xẹp 0,34 s), scaleTo tuyệt đối. */
    rpSearchBreath: function () {
        var P = this.rpSr;
        P.pulse.stopAllActions();
        P.pulse.setScale(1);
        P.pulse.runAction(cc.repeatForever(cc.sequence(
            cc.delayTime(1.4),
            cc.scaleTo(0.22, 1.04).easing(cc.easeSineOut()),
            cc.scaleTo(0.34, 1.0).easing(cc.easeSineIn()))));
    },

    /**
     * Vừa ấn (onBtnSearchClicked): kính lúp chạy vòng tròn như bản cũ (4 cung Bézier, 0,3 s / cung), ba chấm chạy cùng
     * nhịp hàm cha, băng game nhảy cẫng lên, pháo hoa: chớp sáng + tia vàng mép trên nút, vệt sao chổi màu, mascot nhỏ
     * bay ra chỗ trên khuôn (tay cầm + ma bay ra từ chỗ đang bám, thu nhỏ dần); bung nhỏ lại ở 1,2 / 2,4 s. Từ FADE_AT
     * pháo hoa mờ dần, panel tắt (4 s, hàm cha) thì dừng hết action, gỡ lớp pháo hoa.
     */
    rpStartScan: function () {
        var P = this.rpSr, panel = this.panelSearching;
        if (!P || !panel || !P.scanGlass) return;
        var S = RP.SR, self = this;
        // kính lúp chạy vòng bán kính r quanh tâm kính
        var g = P.scanGlass, r = S.SCAN_R, k = 0.5523 * r, t = S.SCAN_T;
        var q = function (c1x, c1y, c2x, c2y, ex, ey) {
            return cc.bezierBy(t, [cc.p(c1x, c1y), cc.p(c2x, c2y), cc.p(ex, ey)]);
        };
        g.stopAllActions();
        g.setPosition(P.scanC.x + r, P.scanC.y);
        g.runAction(cc.repeatForever(cc.sequence(
            q(0, k, k - r, r, -r, r),
            q(-k, 0, -r, k - r, -r, -r),
            q(0, -k, r - k, -r, r, -r),
            q(k, 0, r, r - k, r, r))));
        // ba chấm: cùng nhịp GUIs.js (0,1 s mỗi bước: "", ".", "..", "...")
        var d = P.dots, set = function (s) {
            return cc.callFunc(function () { d.setString(s); });
        };
        d.stopAllActions();
        d.setString("");
        d.runAction(cc.repeat(cc.sequence(cc.delayTime(0.1), set(""), cc.delayTime(0.1), set("."),
            cc.delayTime(0.1), set(".."), cc.delayTime(0.1), set("...")), 10));
        // quầng xanh nút đã ấn nhịp nhanh
        P.glow2.stopAllActions();
        P.glow2.runAction(cc.repeatForever(cc.sequence(
            cc.fadeTo(0.5, Math.round(S.ON_GLOW_A * 0.6)), cc.fadeTo(0.5, S.ON_GLOW_A))));
        // băng game: từ chỗ băng game đang cầm kính lúp nhảy lên, rồi nhún mừng (nhịp 1,2 s = nhịp bung)
        var jp = P.jump, base = cc.p(P.x0 + S.JUMP[1], P.b0 + S.JUMP[2]), js = S.JUMP[3];
        jp.stopAllActions();
        jp.setPosition(P.x0 + S.CART[1], P.b0 + S.CART[2]);
        jp.setScale(js);
        jp.runAction(cc.sequence(
            cc.moveTo(0.26, cc.p(base.x, base.y + 46)).easing(cc.easeSineOut()),
            cc.moveTo(0.2, base).easing(cc.easeSineIn()),
            cc.callFunc(function () {
                jp.runAction(cc.repeatForever(cc.sequence(
                    cc.scaleTo(0.12, js * 1.05, js * 0.94),
                    cc.spawn(cc.moveTo(0.38, cc.p(base.x, base.y + 30)).easing(cc.easeSineOut()),
                        cc.scaleTo(0.38, js, js)),
                    cc.moveTo(0.38, base).easing(cc.easeSineIn()),
                    cc.delayTime(0.32))));
            })));
        // lớp pháo hoa: dựng mới mỗi lần ấn, gỡ khi xong
        if (P.fx) P.fx.removeFromParent();
        if (P.fxTop) P.fxTop.removeFromParent();
        var fx = new cc.Node();
        panel.addChild(fx, 1);      // sau nút (z 2): tia / vệt sao chổi lòi lên từ mép trên nút
        var fxTop = new cc.Node();
        panel.addChild(fxTop, 5);   // mascot nhỏ, sao bay trước mọi thứ
        P.fx = fx;
        P.fxTop = fxTop;
        var all = [];
        this.rpSearchBurst(fx, fxTop, all, true);
        fx.runAction(cc.sequence(cc.delayTime(1.2), cc.callFunc(function () {
            self.rpSearchBurst(fx, fxTop, all, false);
        }), cc.delayTime(1.2), cc.callFunc(function () {
            self.rpSearchBurst(fx, fxTop, all, false);
        }), cc.delayTime(S.FADE_AT - 2.4), cc.callFunc(function () {
            // chỉ mảnh còn sống tới lúc này (vệt sao chổi / sao loé đã tự gỡ thì không nằm trong `all`)
            // vòng nhịp (mờ / nhấp nhô) dừng trước, không thì giành độ đục với fadeOut
            for (var i = 0; i < all.length; i++) {
                all[i].stopAllActions();
                all[i].runAction(cc.fadeOut(0.35));
            }
        }), cc.delayTime(S.SEARCH_T - S.FADE_AT + 0.1), cc.callFunc(function () {
            g.stopAllActions();
            d.stopAllActions();
            P.glow2.stopAllActions();
            jp.stopAllActions();
            fxTop.removeFromParent();
            fx.removeFromParent();
            P.fx = P.fxTop = null;
        })));
    },

    /** Một lượt bung: big = lượt đầu (chớp + tia + mascot nhỏ bay ra chỗ khuôn), không thì chỉ vệt + sao lấp lánh nhỏ. */
    rpSearchBurst: function (fx, fxTop, all, big) {
        var P = this.rpSr, S = RP.SR, K = RP.K, x0 = P.x0, by = P.b0 + S.BURST_Y;
        var i, sp;
        if (big) {
            var halo = new cc.Sprite(K.HALO);
            halo.setColor(cc.color(255, 240, 200));
            halo.setPosition(x0, by);
            halo.setScale(0.4);
            fx.addChild(halo, 0);
            halo.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.4, 3.2).easing(cc.easeSineOut()), cc.fadeOut(0.4)),
                cc.removeSelf()));
            // lõi sáng vàng ngay mép trên nút (nửa dưới khuất sau nút) + tia vàng: nửa trên ảnh tia (quạt lên khỏi mép nút)
            var core = new cc.Sprite(K.HALO);
            core.setColor(S.CORE_TINT);
            this.rpSearchAdd(core);
            core.setPosition(x0, by);
            core.setScale(0.3);
            core.setOpacity(0);
            fx.addChild(core, 0);
            core.runAction(cc.spawn(cc.scaleTo(0.35, S.CORE_S).easing(cc.easeBackOut()), cc.fadeIn(0.2)));
            all.push(core);
            var rays = new cc.Sprite(K.RAYS), rs = rays.getContentSize();
            rays.setTextureRect(cc.rect(0, 0, rs.width, rs.height / 2));
            rays.setAnchorPoint(0.5, 0);
            rays.setColor(S.RAYS_TINT);
            this.rpSearchAdd(rays);
            rays.setPosition(x0, by + S.RAYS_DY);
            rays.setScale(0.3);
            rays.setOpacity(0);
            fx.addChild(rays, 0);
            rays.runAction(cc.spawn(cc.scaleTo(0.42, S.RAYS_S).easing(cc.easeBackOut()), cc.fadeIn(0.3)));
            rays.runAction(cc.sequence(cc.delayTime(0.5), cc.callFunc(function () {
                rays.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.6, 170), cc.fadeTo(0.6, 255))));
            })));
            all.push(rays);
            // mascot nhỏ, đĩa, sao bay ra chỗ trên khuôn rồi nhấp nhô
            for (i = 0; i < S.FW.length; i++) {
                var f = S.FW[i];
                sp = new cc.Sprite(f[0]);
                if (f[5]) sp.setFlippedX(true);
                var end = cc.p(x0 + f[1], P.b0 + f[2]), from = cc.p(x0 + (f[1] > 0 ? 30 : -30), by), s0 = 0.25;
                // tay cầm nhỏ + ma nhỏ (lật) bay ra từ chính chỗ tay cầm / ma đang bám, cỡ bằng con to
                var r0 = f[1] > 0 ? 40 : -40;
                if (i === 2) {
                    from = cc.p(x0 + S.CTRL[1], P.b0 + S.CTRL[2]);
                    s0 = S.CTRL[3] * 270 / 128;
                    r0 = S.CTRL[4];
                } else if (i === 3) {
                    from = cc.p(x0 + S.GHOST[1], P.b0 + S.GHOST[2]);
                    s0 = S.GHOST[3] * 207 / 121;
                    r0 = S.GHOST[4];
                }
                sp.setPosition(from);
                sp.setScale(s0);
                sp.setRotation(r0);
                sp.setVisible(i === 2 || i === 3);
                fxTop.addChild(sp, 1);
                all.push(sp);
                (function (sp, end, f, dl) {
                    sp.runAction(cc.sequence(cc.delayTime(dl), cc.show(),
                        cc.spawn(cc.moveTo(0.55, end).easing(cc.easeExponentialOut()),
                            cc.scaleTo(0.55, f[3]).easing(cc.easeBackOut()),
                            cc.rotateTo(0.55, f[4] || 0).easing(cc.easeSineOut())),
                        cc.callFunc(function () {
                            sp.runAction(cc.repeatForever(cc.sequence(
                                cc.moveTo(0.9, cc.p(end.x, end.y + 8)).easing(cc.easeSineInOut()),
                                cc.moveTo(0.9, end).easing(cc.easeSineInOut()))));
                        })));
                })(sp, end, f, 0.03 * i);
            }
            for (i = 0; i < S.FW_SPARKS.length; i++) {
                this.rpSearchTwinkle(fxTop, all, x0 + S.FW_SPARKS[i][0], P.b0 + S.FW_SPARKS[i][1],
                    S.FW_SPARKS[i][2] / S.SPARK_W, 0.18 + 0.06 * i, true);
            }
        } else {
            // lượt nhỏ: sao lấp lánh rải quanh nút
            for (i = 0; i < 5; i++) {
                var a = (30 + 30 * i + (all.length * 17) % 20) * Math.PI / 180, rr = 250 + (i % 2) * 90;
                this.rpSearchTwinkle(fxTop, all, x0 + Math.cos(a) * rr * 1.25, by + Math.sin(a) * rr,
                    (28 + (i % 3) * 10) / S.SPARK_W, 0.1 + 0.07 * i, false);
            }
        }
        // vệt sao chổi tung ra hình quạt từ mép trên nút
        // lượt nhỏ: 8 vệt chia ĐỀU hai bên, xen kẽ phải / trái (anh 03/12: bản cũ chọn theo all.length luôn lẻ -> toàn góc
        // < 90, chỉ bắn sang phải); mỗi lượt nhỏ lệch chỉ số để góc đổi giữa các lượt
        var n = big ? S.COMETS.length : 8, shift = big ? 0 : (P.srSmall = (P.srSmall || 0) + 1) * 3;
        for (i = 0; i < n; i++) {
            var c = S.COMETS[big ? i : (i + shift) % S.COMETS.length], deg = c[0];
            if (!big) {
                var a0 = Math.min(deg > 90 ? 180 - deg : deg, 80);   // về nửa phải (0..80, bỏ thẳng đứng)
                deg = (i % 2) ? 180 - a0 : a0;               // lẻ = sang trái
            }
            var ang = deg * Math.PI / 180, dir = cc.p(Math.cos(ang), Math.sin(ang));
            var dist = (big ? 330 : 260) + (i % 3) * 60;
            sp = new cc.Sprite(S.COMET);
            sp.setColor(S.COMET_TINT[c[1]]);
            this.rpSearchAdd(sp);
            sp.setAnchorPoint(1, 0.5);           // đầu sáng ở mép phải ảnh: đuôi kéo phía sau
            sp.setRotation(-deg);
            sp.setPosition(x0 + dir.x * 40, by + dir.y * 30);
            sp.setScale(0.5);
            sp.setOpacity(0);
            fx.addChild(sp, 1);
            (function (sp, dir, dist, dl) {
                sp.runAction(cc.sequence(cc.delayTime(dl),
                    cc.spawn(cc.fadeIn(0.08),
                        cc.moveBy(0.6, cc.p(dir.x * dist, dir.y * dist)).easing(cc.easeExponentialOut()),
                        cc.scaleTo(0.6, 1.2).easing(cc.easeSineOut()),
                        cc.sequence(cc.delayTime(0.3), cc.fadeOut(0.3))),
                    cc.removeSelf()));
            })(sp, dir, dist, 0.02 * i);
        }
    },

    /** Trộn cộng (sáng như ánh đèn): ảnh nhân sẵn alpha thì ONE, không thì SRC_ALPHA (như vệt sáng thẻ). */
    rpSearchAdd: function (sp) {
        var t = sp.getTexture();
        sp.setBlendFunc((t && t.hasPremultipliedAlpha && t.hasPremultipliedAlpha()) ? cc.ONE : cc.SRC_ALPHA, cc.ONE);
    },

    /** Sao 4 cánh loé lên rồi tắt (stay: loé xong giữ nhấp nháy tới khi lớp pháo hoa mờ). */
    rpSearchTwinkle: function (layer, all, x, y, s1, delay, stay) {
        var sp = new cc.Sprite(RP.SR.SPARK);
        sp.setPosition(x, y);
        sp.setScale(0);
        layer.addChild(sp, 2);
        if (stay) all.push(sp);
        sp.runAction(cc.sequence(cc.delayTime(delay),
            cc.spawn(cc.scaleTo(0.22, s1 * 1.3).easing(cc.easeSineOut()), cc.rotateBy(0.22, 45)),
            cc.scaleTo(0.2, s1).easing(cc.easeSineIn()),
            stay ? cc.callFunc(function () {
                sp.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.45, s1 * 0.55), cc.scaleTo(0.45, s1))));
            }) : cc.sequence(cc.delayTime(0.25), cc.scaleTo(0.3, 0), cc.removeSelf())));
    },

    /** Nút SEARCH có thể hiện muộn (showRetroGamesTimeDelay: update gọi processSearchGames sau onEnter). */
    processSearchGames: function () {
        this._super();
        this.rpStartSearchPulse();
    },

    onBtnSearchClicked: function () {
        this._super();
        this.rpStartScan();
        this.rpSyncPremHold();
    },

    // Phản hồi ấn của nút SEARCH. BaseGui đã giữ listener chạm DUY NHẤT của nút (gọi
    // addTouchEventListener lần nữa là thay mất nó), nên móc vào ba hàm nó gọi ra.
    // Ấn xuống: cả nút + mascot lún 8, nút thu 0,97 (thôi thở); thả / huỷ: trả chỗ.
    rpSearchPress: function (down) {
        var P = this.rpSr;
        if (!P) return;
        P.face.setPositionY(P.faceY - (down ? 8 : 0));
        if (down) {
            P.pulse.stopAllActions();
            P.pulse.setScale(0.97);
        } else {
            this.rpSearchBreath();
        }
    },

    onTouchUIBeganEvent: function (sender) {
        if (sender === this.btnSearch) this.rpSearchPress(true);
        if (sender === this.btnPrivacyPolicy && this.rpPrivacyFace) this.rpPrivacyFace.setScale(0.92);
        this._super(sender);
    },

    onTouchUIEndEvent: function (sender) {
        if (sender === this.btnSearch) this.rpSearchPress(false);
        if (sender === this.btnPrivacyPolicy && this.rpPrivacyFace) this.rpPrivacyFace.setScale(1);
        this._super(sender);
    },

    onTouchUICancelEvent: function (sender) {
        if (sender === this.btnSearch) this.rpSearchPress(false);
        if (sender === this.btnPrivacyPolicy && this.rpPrivacyFace) this.rpPrivacyFace.setScale(1);
        this._super(sender);
    },

    /* == Tiêu đề ========================================================== */

    /**
     * Ghi đè bản ngang (năm lớp chữ vàng + vệt sáng). Không đặt _titleFx nên mấy hàm vệt sáng tự bỏ qua.
     *
     * Chữ kẹo 3D kiểu logo demo, một dòng ở giữa, ĐỔI THEO TAB như bản cũ ("NES GAMES", "CASUAL GAMES"...; anh 22/10:
     * "text title đổi theo thể loại"): mỗi chữ là một ảnh gpt-image-1.5 (rpShowTitle ghép). Màn review: logo "GAMES".
     */
    styleTitle: function () {
        if (!this.panelTitle) return;
        if (this.lbTitle) this.lbTitle.setVisible(false);
        var K = RP.K, W = this.panelTitle.getContentSize().width;
        var holder = new cc.Node();
        holder.setPosition(W / 2, this.RP_HEADER_H - this.RP_LOGO_Y);
        this.panelTitle.addChild(holder, 5);
        this.rpTitleHolder = holder;
        this.rpTitleArt = null;
        this.rpTitleText = null;
        // Sao lấp lánh vàng như demo: trên chữ đầu và dưới góc trái (rpShowTitle đặt chỗ theo bề ngang tiêu đề).
        this.rpSparks = [];
        var bases = [0.62, 0.5];
        for (var i = 0; i < bases.length; i++) {
            var sp = new cc.Sprite(K.SPARKLE);
            sp.setColor(RP.WHITE);      // giao diện D: sao trắng (kẹo: vàng)
            sp.rpBase = bases[i];
            sp.setScale(sp.rpBase);
            holder.addChild(sp, 2);
            this.rpSparks.push(sp);
        }
        this.rpShowTitle(this.reviewMode ? "GAMES" : "RETRO GAMES", false);
        this.rpStartTitleSparks();
    },

    /**
     * Chữ Privacy hạ xuống, gạch chân ngang chân chữ "GAMES" của tiêu đề (anh 23/10: "privacy cho thấp, căn dưới của
     * title"). Tiêu đề dài bị thu (GENESIS 0,91, CASUAL 0,96) thì chân chữ lên theo: gọi lại mỗi lần đổi tiêu đề.
     */
    /** Nút tròn ≡ góc phải trên (RP.MENU): chạm = bung / đóng bảng. Dựng lại sau khi đổi theme thì mở lại bảng ngay. */
    rpBuildMenuButton: function () {
        var M = RP.MENU, self = this, title = this.panelTitle;
        // Tiêu đề dài (RETRO / CASUAL / GENESIS GAMES) chạy tới ~1010 đv, ngay dưới nút. Màn thấp RP_LOGO_Y co nên đỉnh
        // chữ lên cao, nút cỡ BTN đè chữ S cuối: nút thu vừa khoảng trên đỉnh chữ, tiêu đề giữ nguyên cỡ (anh 10/11
        // "scale cho hợp lí chứ ko co lại"). Màn cao vẫn đủ chỗ: BTN, tâm M.Y.
        var room = this.RP_LOGO_Y - this.RP_TITLE_H / 2 - M.CLEAR;     // mép trên màn -> đáy nút
        var d = Math.min(M.BTN, room - M.TOP), y = Math.min(M.Y, room - d / 2);
        if (this.rpSafeTop) {
            // Chỉ iOS (rpApplyIosSafeArea): đo như cũ trong phần màn DƯỚI vùng an toàn rồi dời cả nút xuống safeTop.
            room -= this.rpSafeTop;
            d = Math.min(M.BTN, room - M.TOP);
            y = Math.min(M.Y, room - d / 2) + this.rpSafeTop;
        }
        var hit = new cc.Node();
        hit.setContentSize(d, d);
        hit.setAnchorPoint(0.5, 0.5);
        hit.setPosition(title.getContentSize().width - M.RIGHT - d / 2, this.RP_HEADER_H - y);
        title.addChild(hit, 4);
        var face = new cc.Node();
        face.setPosition(d / 2, d / 2);
        hit.addChild(face, 0);
        var img = new cc.Sprite(RP.D.MENU_IMG + "menu_btn.webp");
        img.setScale(d / M.BTN_IMG);
        face.addChild(img, 0);
        this.rpMenuBtn = hit;
        RP.popupTap(hit, face, function () {
            if (self.rpMenu) self.rpCloseMenu();
            else self.rpOpenMenu(false);
        }, 14);
        if (RP._reopenMenu) {
            RP._reopenMenu = false;
            this.rpOpenMenu(true);
        }
    },

    /**
     * Bảng menu ≡: thẻ D ngay dưới nút, mép phải thẳng mép phải nút, bung từ góc phải trên, hai dòng hiện lần lượt.
     * PRIVACY POLICY  > / THEME  < giá trị >. Một bộ bắt chạm cho cả bảng như bong bóng thanh tab (rpOpenPop): chạm dòng =
     * làm, chạm ngoài bảng = đóng; phím back đóng. `now`: hiện ngay không bung (mở lại sau khi dựng lại menu).
     */
    rpOpenMenu: function (now) {
        if (this.rpMenu || !this.rpMenuBtn) return;
        if (this.rpPop) this.rpClosePop(true);
        var M = RP.MENU, W = cc.winSize.width, H = cc.winSize.height, self = this, i;
        // Dòng thêm của iOS (Premium, IOSPremiumUI.menuRows) đứng TRÊN hai dòng gốc; Android: extra = [], bảng như cũ.
        var extra = (cc.sys.os === cc.sys.OS_IOS && typeof IOSPremiumUI !== "undefined") ? IOSPremiumUI.menuRows() : [];
        var nRows = extra.length + 2;
        var pw = M.W + (extra.length ? IOSPremiumUI.menuExtraWidth() : 0), rw = pw - 2 * M.PAD;
        var ph = 2 * M.PAD + nRows * M.ROW_H + (nRows - 1) * M.ROW_GAP;
        // góc phải dưới nút, trong hệ toạ độ của GUI (nút nằm trong panelTitle)
        var corner = this.convertToNodeSpace(this.rpMenuBtn.convertToWorldSpace(cc.p(this.rpMenuBtn.getContentSize().width, 0)));

        var root = new cc.Node();
        this.addChild(root, 11);
        var veil = new cc.LayerColor(RP.D.BASE, W, H);
        veil.setOpacity(now ? M.VEIL : 0);
        root.addChild(veil, 0);
        var box = new cc.Node();
        box.setPosition(corner.x, corner.y - M.GAP);      // gốc = góc phải trên bảng
        root.addChild(box, 1);
        var card = RP.ppPanel(pw, ph, M.R);
        card.setPosition(-pw, -ph);
        box.addChild(card, 0);

        var rows = [];
        for (i = 0; i < nRows; i++) {
            var ex = i < extra.length ? extra[i] : null, j = i - extra.length;
            var row = ex ? this.rpMenuRow(rw, ex.label, "privacy")
                         : this.rpMenuRow(rw, j ? "THEME" : "PRIVACY POLICY", j ? RP.dayMode() : "privacy");
            if (ex) {
                row.rpOnTap = ex.onTap;
                if (ex.build) ex.build(row, rw, this);
            }
            row.setPosition(-pw + M.PAD + rw / 2, -M.PAD - M.ROW_H / 2 - i * (M.ROW_H + M.ROW_GAP));
            box.addChild(row, 1);
            rows.push(row);
        }
        var rp = rows[extra.length], rt = rows[extra.length + 1], cx = rw / 2 - M.CHEV_X;
        rp.face.addChild(this.rpMenuChev(1, cx), 2);
        rt.face.addChild(this.rpMenuChev(1, cx), 2);
        rt.face.addChild(this.rpMenuChev(-1, cx - M.VALUE_W), 2);
        var val = RP.ppText("DARK", true, M.VALUE, RP.D.PP.TEXT, 0);
        RP.ppBase(val, cx - M.VALUE_W / 2, -RP.PP.CAP * M.VALUE / 2);
        rt.face.addChild(val, 2);
        rt.val = val;
        this.rpPaintThemeRow(rt, false);
        RP.cascadeAll(box);

        if (!now) {
            veil.runAction(cc.fadeTo(0.18, M.VEIL));
            box.setScale(0.6);
            box.setOpacity(0);
            box.runAction(cc.spawn(cc.fadeIn(0.12), cc.scaleTo(M.TIME, 1).easing(cc.easeBackOut())));
            for (i = 0; i < rows.length; i++) {
                var r = rows[i], x = r.getPositionX();
                r.setOpacity(0);
                r.setPositionX(x + 36);
                r.runAction(cc.sequence(cc.delayTime(0.08 + 0.07 * i), cc.spawn(cc.fadeIn(0.18),
                    cc.moveTo(0.26, x, r.getPositionY()).easing(cc.easeBackOut()))));
            }
        }

        var st = { row: null, moved: false, x0: 0, y0: 0 };
        var rowAt = function (p) {
            for (var k = 0; k < rows.length; k++) {
                var lp = rows[k].convertToNodeSpace(p);
                if (Math.abs(lp.x) <= rw / 2 && Math.abs(lp.y) <= M.ROW_H / 2) return rows[k];
            }
            return null;
        };
        var inCard = function (p) {
            var lp = box.convertToNodeSpace(p);
            return lp.x >= -pw && lp.x <= 0 && lp.y >= -ph && lp.y <= 0;
        };
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                if (self.rpMenu !== root) return false;          // đang đóng: chạm rơi xuống menu
                var p = touch.getLocation();
                st.row = rowAt(p);
                st.moved = false;
                st.x0 = p.x;
                st.y0 = p.y;
                if (st.row) st.row.face.setScale(0.97);
                return true;
            },
            onTouchMoved: function (touch) {
                var p = touch.getLocation();
                if (!st.moved && Math.abs(p.x - st.x0) + Math.abs(p.y - st.y0) > 24) {
                    st.moved = true;
                    if (st.row) st.row.face.setScale(1);
                }
            },
            onTouchEnded: function (touch, event) {
                if (st.row) st.row.face.setScale(1);
                if (self.rpMenu !== root) return;
                if (st.moved) {                                   // kéo / cuộn ngoài bảng: đóng bảng (anh 03/12)
                    if (!inCard(cc.p(st.x0, st.y0))) {
                        _stop(event);
                        self.rpCloseMenu();
                    }
                    return;
                }
                var p = touch.getLocation(), row = rowAt(p);
                if (row && row === st.row) {
                    if (row === rp) {
                        _stop(event);
                        self.rpCloseMenu(true);
                        Analytics.logEvent("menu_privacy", "count");
                        cc.sys.openURL(GameUtils.PRIVACY_POLICY_URL);
                    } else if (row === rt) {
                        self.rpMenuNextTheme(rt);
                    } else if (row.rpOnTap) {                     // dòng Premium (chỉ iOS)
                        _stop(event);
                        self.rpCloseMenu(true);
                        row.rpOnTap();
                    }
                } else if (!row && !inCard(p)) {
                    _stop(event);
                    self.rpCloseMenu();
                }
            },
            onTouchCancelled: function () { if (st.row) st.row.face.setScale(1); }
        }), root);

        // phím back đóng bảng: listener theo node root (tự gỡ cùng root), chạy trước listener ưu tiên cố định 1 của BaseUI
        cc.eventManager.addListener({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (key, event) {
                if (key === cc.KEY.back || key === cc.KEY.escape || key === cc.KEY.backspace) {
                    if (self.rpMenu === root) self.rpCloseMenu();
                    event.stopPropagation();
                }
            }
        }, root);

        root.rpBox = box;
        root.rpVeil = veil;
        this.rpMenu = root;
        if (!now) Analytics.logEvent("menu_settings_open", "count");
    },

    /** Đóng bảng menu ≡ (thu về góc + mờ dần); `now`: gỡ ngay. */
    rpCloseMenu: function (now) {
        var root = this.rpMenu;
        if (!root) return;
        this.rpMenu = null;
        if (now) {
            root.removeFromParent();
            return;
        }
        root.rpBox.stopAllActions();
        root.rpVeil.stopAllActions();
        root.rpVeil.runAction(cc.fadeTo(0.15, 0));
        root.rpBox.runAction(cc.sequence(cc.spawn(cc.fadeOut(0.15), cc.scaleTo(0.15, 0.85).easing(cc.easeSineIn())),
            cc.callFunc(function () { root.removeFromParent(); })));
    },

    /** Một dòng bảng menu rộng `w`, gốc = tâm: khối dòng RP.D.PP.row + icon nét rp_pp_ic_<icon> + chữ. row.face (ấn thu). */
    rpMenuRow: function (w, label, icon) {
        var M = RP.MENU, C = RP.D.PP, row = new cc.Node(), face = new cc.Node();
        row.addChild(face, 0);
        face.addChild(RP.ppBox(C.row, w, M.ROW_H, C.row.size[1] / M.ROW_H), 0);
        row.face = face;
        row.iconX = -w / 2 + M.ICON_X + M.ICON / 2;
        this.rpMenuIcon(row, icon);
        var t = RP.ppText(label, true, M.LABEL, C.TEXT, 0);
        t.setAnchorPoint(0, 1);
        RP.ppBase(t, -w / 2 + M.ICON_X + M.ICON + M.TEXT_DX, -RP.PP.CAP * t.ppSize / 2);
        face.addChild(t, 1);
        row.label = t;
        return row;
    },

    /** Icon đầu dòng menu: gỡ icon cũ (nếu có), dựng rp_pp_ic_<name> (ảnh từng icon khác cỡ: dựng mới, không setTexture). */
    rpMenuIcon: function (row, name) {
        if (row.icon) row.icon.removeFromParent();
        var ic = RP.ppIcon(name, RP.MENU.ICON, RP.D.PP.TEXT);
        ic.setPosition(row.iconX, 0);
        row.face.addChild(ic, 1);
        row.icon = ic;
    },

    /** Mũi tên nét cao RP.MENU.CHEV tại x; dir < 0 = "<" (lật ngang). */
    rpMenuChev: function (dir, x) {
        var M = RP.MENU, c = new cc.Sprite(RP.PP.ICON_DIR + "chev.webp");
        c.setScale(M.CHEV / c.getContentSize().height);
        c.setColor(RP.D.PP.TEXT);
        c.setFlippedX(dir < 0);
        c.setPositionX(x);
        return c;
    },

    /** Dòng THEME: chữ + icon theo RP.dayMode(); `anim`: chữ nảy nhẹ. */
    rpPaintThemeRow: function (row, anim) {
        var p = RP.dayMode(), q = 1 / RP.PP.Q;
        row.val.setString(RP.DAY.LABEL[p]);
        this.rpMenuIcon(row, p);
        if (anim) {
            row.val.stopAllActions();
            row.val.setScale(0.7 * q);
            row.val.runAction(cc.scaleTo(0.22, q).easing(cc.easeBackOut()));
        }
    },

    /** Chạm dòng THEME: lựa chọn kế (AUTO -> LIGHT -> DARK), ghi file; khung đổi thì dựng lại menu và mở lại bảng. */
    rpMenuNextTheme: function (row) {
        var P = RP.DAY.PICK, next = P[(P.indexOf(RP.dayMode()) + 1) % P.length];
        RP.saveDayMode(next);
        Analytics.logEvent("menu_theme_" + next, "count");
        if (RP.daySlot() !== RP.D.SLOT) {
            RP._reopenMenu = true;
            RP.rebuildMenu();
        } else {
            this.rpPaintThemeRow(row, true);
        }
    },

    rpPlacePrivacy: function () {
        var face = this.rpPrivacyFace;
        if (!face) return;
        // Mẫu D: góc phải TRÊN tiêu đề (23/10 anh cho hạ ngang chân tiêu đề; tiêu đề D to ~900 đv thì đè chữ).
        var y = this.RP_HEADER_H - this.RP_PRIVACY_Y;
        face.setPositionY(y);
        if (this.btnPrivacyPolicy) this.btnPrivacyPolicy.setPositionY(y);
    },

    /** updateTitle gọi mỗi lần đổi tab / refreshTabs: chỉ dựng lại khi chuỗi thật sự đổi. */
    setTitle: function (text) {
        if (this.lbTitle) this.lbTitle.setString(text);
        this.rpShowTitle(text, true);
    },

    rpShowTitle: function (text, animate) {
        var holder = this.rpTitleHolder;
        text = String(text || "").toUpperCase();
        if (!holder || !text || text === this.rpTitleText) return;
        this.rpTitleText = text;
        var art = RP.candyTitle(text, RP.K.TITLE_SCALE, this.RP_TITLE_GAP), tw = art.rpW, th = art.rpH, i;
        var fit = tw > this.RP_TITLE_MAX_W ? this.RP_TITLE_MAX_W / tw : 1;
        art.rpBase = fit;
        art.setScale(fit);
        holder.addChild(art, 1);
        if (this.rpTitleArt) this.rpTitleArt.removeFromParent();
        this.rpTitleArt = art;
        this.rpPlacePrivacy();

        var lw = tw * fit, lh = th * fit;
        var spots = [[-lw / 2 + lw * 0.46, lh / 2 - 6], [-lw / 2 - 14, -lh / 2 + 26]];
        for (i = 0; i < this.rpSparks.length; i++) this.rpSparks[i].setPosition(spots[i][0], spots[i][1]);

        if (animate) {
            // Đổi tab: chữ mới nảy nhẹ ra (bản ngang cũng có nhịp nảy tiêu đề khi đổi tab).
            art.setScale(fit * 0.86);
            art.setOpacity(0);
            art.runAction(cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.32, fit).easing(cc.easeBackOut())));
        }
    },

    /** replaceScene dọn action giữa nhịp nảy: trả tiêu đề về đúng cỡ (gọi ở onEnter). */
    rpSettleTitle: function () {
        var art = this.rpTitleArt;
        if (!art) return;
        art.stopAllActions();
        art.setScale(art.rpBase);
        art.setOpacity(255);
    },

    /** Sao nhấp nháy lệch pha, chu kỳ 4 s. Gọi lại ở onEnter: replaceScene dọn hết action. */
    rpStartTitleSparks: function () {
        for (var i = 0; i < this.rpSparks.length; i++) {
            var sp = this.rpSparks[i], base = sp.rpBase;
            sp.stopAllActions();
            sp.setScale(base * 0.3);
            sp.setOpacity(0);
            // RepeatForever ở NGOÀI CÙNG (memory cc-repeatforever-ngoai-cung).
            sp.runAction(cc.repeatForever(cc.sequence(
                cc.delayTime(0.5 + i * 1.3),
                cc.spawn(cc.fadeIn(0.25), cc.scaleTo(0.3, base).easing(cc.easeSineOut()), cc.rotateBy(0.55, 90)),
                cc.spawn(cc.fadeOut(0.35), cc.scaleTo(0.35, base * 0.3)),
                cc.delayTime(2.6 - i * 1.3))));
        }
    },

    /* == Lưới game ========================================================= */

    /**
     * Thay hẳn initTableGames bản ngang chứ không gọi _super: bản đó dựng bảng với 5 cột
     * rồi reloadData ngay, cell 5 phần tử sẽ nằm lại trong hàng đợi tái dùng của
     * TableView và trồi lên giữa lưới 3 cột. Mọi hằng số hàm cha đọc đều đặt lại ở đây.
     */
    initTableGames: function () {
        var W = cc.winSize.width;
        this.TABLE_TOP_GAP = 0;
        // Chiều cao thật của bảng do applyBottomInsets tính (rpGridTop: có băng chuyền hay không).
        this.TABLE_GAMES_SIZE = cc.size(W, cc.winSize.height - this.RP_HEADER_H);
        this.TABLE_GAMES_CELL_SIZE = cc.size(W, this.RP_CELL_H);
        this.MAX_COL = 3;
        this.CELL_TOP_GAP = this.RP_CELL_TOP;

        // Ảnh bìa 290x217 phủ kín ô RP_TILE_W x RP_TILE_H: cao khớp, hai bên cắt (rpPaintTile).
        this.RP_ICON_SCALE = Math.max(this.RP_TILE_W / 290, this.RP_TILE_H / 217);
        var q = this.RP_NAME_Q, s = this.RP_ICON_SCALE;

        // Hàng gợi ý TRONG lưới thôi dùng: suggestCount luôn 0 (applySuggestRow bên dưới), băng chuyền YOU MIGHT
        // LIKE thay nó. Hằng số vẫn đặt cho mấy chỗ code cha đọc tới.
        this.SUGGEST_HEAD_H = 0;
        this.SUGGEST_TAIL_H = 0;
        this.SUGGEST_HEADER_H = 0;
        this.SUGGEST_TITLE = "YOU MIGHT LIKE";
        this.SUGGEST_TITLE_GAP = 0;
        this.SUGGEST_PANEL_MARGIN_X = 0;
        this.SUGGEST_PANEL_TOP = 0;
        this.SUGGEST_PANEL_BOTTOM = 0;
        this.SUGGEST_PANEL_RADIUS = 0;
        this.SUGGEST_PANEL_FILL = cc.color(0, 0, 0, 0);
        this.SUGGEST_ICON_TINT = cc.WHITE;

        // Tên game: nhãn là con của ảnh bìa đã PHÓNG s = RP_ICON_SCALE nên vẽ cỡ RP_NAME_SIZE x Q rồi thu 1 / (Q x s):
        // NAME_SCALE_X là cỡ gốc CẢ HAI chiều; setGameName (bản dọc bên dưới) tự thu theo RP_NAME_MAX_W. NAME_MIN_SCALE_X /
        // NAME_PADDING chỉ còn cho code cha.
        this.NAME_FONT_SIZE = this.RP_NAME_SIZE * q;
        this.NAME_TOP_GAP = 12;
        this.NAME_SCALE_X = 1 / (q * s);
        this.NAME_MIN_SCALE_X = 0.55 / (q * s);
        this.NAME_PADDING = W / this.MAX_COL - this.RP_TILE_W / s;

        // Panel tải: giữ nguyên số đo bản ngang (tính trong hệ toạ độ ảnh bìa, co theo ảnh).
        this.BAR_BLOCKS = 14;
        this.BAR_BLOCK_W = 11;
        this.BAR_BLOCK_GAP = 4;
        this.BAR_HEIGHT = 26;
        this.BAR_Y = 4;
        this.BAR_WIDTH = this.BAR_BLOCKS * this.BAR_BLOCK_W + (this.BAR_BLOCKS - 1) * this.BAR_BLOCK_GAP;
        this.DOTS_STEP_TIME = 0.35;

        this.tableGames = new cc.TableView(this, this.TABLE_GAMES_SIZE);
        this.tableGames.setPosition(0, 0);
        this.tableGames.setDirection(cc.SCROLLVIEW_DIRECTION_VERTICAL);
        this.tableGames.setVerticalFillOrder(cc.TABLEVIEW_FILL_TOPDOWN);
        this.tableGames.setDelegate(this);
        this.addChild(this.tableGames);
        this.tableGames.reloadData();
        this.rpInstallFling();
        // Dựng TRƯỚC initSystemTabs: refreshTabs -> applySystemFilter -> applySuggestRow đổ game vào băng chuyền.
        this.rpBuildCarousel();
    },

    /** Tâm X cột i. */
    rpColumnX: function (i) {
        var side = (cc.winSize.width - 3 * this.RP_TILE_W - 2 * this.RP_TILE_GAP) / 2;
        return side + this.RP_TILE_W / 2 + i * (this.RP_TILE_W + this.RP_TILE_GAP);
    },

    /**
     * Tên game dưới ô, tối đa HAI dòng trong RP_NAME_MAX_W (thay bản GUIs.js: bản đó bóp ngang tới 0,55 — chữ to lên
     * mà bóp vậy thì gầy dính). Nhãn là con của ảnh bìa đã phóng RP_ICON_SCALE nên cỡ gốc k0 = NAME_SCALE_X cả hai chiều.
     *   1. Vừa một dòng: để nguyên.
     *   2. Bẻ hai dòng ở chỗ trống gần giữa (splitTwoLines): vừa thì xong. Tên không có dấu cách thì KHÔNG bẻ (cắt
     *      giữa từ khó đọc) — giữ một dòng, đi tiếp các nấc thu.
     *   3. Thu ĐỀU cả hai chiều tới RP_NAME_MIN_K (nhỏ đi nhưng không méo).
     *   4. Bóp ngang thêm tới RP_NAME_MIN_KX; vẫn tràn thì cắt dòng tràn kèm "…" (font_menu có U+2026).
     */
    /** Tên có chỗ bẻ dòng (dấu cách giữa hai ký tự — đúng chỗ splitTwoLines tìm). */
    rpHasSpace: function (text) {
        return /\S \S/.test(text);
    },

    setGameName: function (label, text) {
        var k0 = this.NAME_SCALE_X, maxW = this.RP_NAME_MAX_W / this.RP_ICON_SCALE;     // hệ ảnh bìa
        label.setScale(k0);
        label.setString(text);
        var w = label.getContentSize().width;
        if (w <= 0 || w * k0 <= maxW) return;
        var lines = this.rpHasSpace(text) ? this.splitTwoLines(text) : [text];
        label.setString(lines.join("\n"));
        w = label.getContentSize().width;               // bề ngang dòng DÀI nhất
        if (w <= 0 || w * k0 <= maxW) return;
        var k = Math.max(maxW / w, k0 * this.RP_NAME_MIN_K);
        label.setScale(k);
        if (w * k <= maxW) return;
        var kx = Math.max(maxW / w, k * this.RP_NAME_MIN_KX);
        label.setScaleX(kx);
        if (w * kx <= maxW) return;
        var budget = maxW / kx, i, t, keep;
        for (i = 0; i < lines.length; i++) {
            t = lines[i];
            label.setString(t);
            var lw = label.getContentSize().width;
            if (lw <= budget) continue;
            // Ước lượng số ký tự theo tỉ lệ rồi lùi dần: đỡ dựng lại nhãn từng ký tự một.
            keep = Math.max(1, Math.floor(t.length * budget / lw));
            label.setString(t.substring(0, keep) + "\u2026");
            while (keep > 1 && label.getContentSize().width > budget) {
                keep--;
                label.setString(t.substring(0, keep) + "\u2026");
            }
            lines[i] = t.substring(0, keep) + "\u2026";
        }
        label.setString(lines.join("\n"));
    },

    /**
     * Dựng ô cho cell VỪA TẠO (một lần mỗi cell, cell tái dùng khi cuộn) theo mẫu D (anh 09/11 "ghép CHÍNH XÁC như
     * mockup demo"): ảnh bìa phủ kín ô RP_TILE_W x RP_TILE_H, bo góc + viền bạc mảnh, tên Inter SemiBold trắng NẰM DƯỚI ô.
     * - Bo góc không cần ClippingNode: lưới nằm trên nền BASE trơn nên rpd_tile (viền + bốn góc ngoài tô BASE) che luôn
     *   góc vuông của ảnh.
     * - Ảnh 290x217 rộng hơn ô: nút fr.Button tự vẽ cả ảnh (tràn sang ô bên) nên tắt hình của nút (opacity 0 — nút vẫn
     *   giữ texture cho code cha) và vẽ lại bằng sprite cắt giữa el.rpImg (rpPaintTile). Ảnh xám theo nút khi bấm (cascade).
     * - Tấm che panel tải của bản ngang bo theo ảnh 290x217 -> tấm chữ nhật đúng ô (viền che góc).
     * - Ô chạm phủ cả ảnh lẫn tên (rpCardHitArea).
     */
    rpStyleCell: function (cell) {
        var s = this.RP_ICON_SCALE, tw = this.RP_TILE_W / s, th = this.RP_TILE_H / s;
        var nameH = (this.RP_NAME_GAP + 2.5 * this.RP_NAME_SIZE) / s;     // ô chạm: hai dòng 2 x 1,21 em + dư
        for (var i = 0; i < cell.listElement.length; i++) {
            var el = cell.listElement[i];
            var iw = el.icon.getContentSize().width, ih = el.icon.getContentSize().height;
            var x0 = (iw - tw) / 2, y0 = (ih - th) / 2;            // góc dưới-trái ô trong hệ ảnh
            if (el.bg) el.bg.setVisible(false);
            el.icon.setScale(s);
            el.icon.setPositionX(this.rpColumnX(i));
            var own = el.icon.getRendererNormal ? el.icon.getRendererNormal() : null;
            if (own) own.setOpacity(0);
            // Nút chỉ còn làm khung (ảnh của nó ẩn): giữ ảnh mặc định 290 x 217 lúc dựng (mốc cỡ ô), thôi nạp bìa game —
            // loadElementsInCell bản cha gọi loadTextures(game.res) mỗi lần đổ ô, mà bìa 4:3 casual đã gỡ (10/11).
            el.icon.loadTextures = function () {};
            var img = new cc.Sprite(this.DEFAULT_ICON_GAME_RES);
            img.setPosition(iw / 2, ih / 2);
            el.icon.addChild(img, 0);
            el.rpImg = img;
            el.rpImgRes = null;
            var rim = new cc.Sprite(RP.D.TILE), rs = rim.getContentSize();
            rim.setScale(tw / rs.width, th / rs.height);
            rim.setPosition(iw / 2, ih / 2);
            el.icon.addChild(rim, 10);
            if (el.panel) {
                el.panel.getChildren()[0].setVisible(false);
                var shade = new cc.LayerColor(cc.color(0, 0, 0, 205), tw, th);
                shade.setPosition(-tw / 2, -th / 2);
                el.panel.addChild(shade, -1);
            }

            el.name.setFontName(res.FONT_MENU_NAME);
            el.name.setFontSize(this.NAME_FONT_SIZE);
            el.name.setScale(this.NAME_SCALE_X);           // setGameName đặt lại cả hai chiều theo từng tên
            el.name.setColor(RP.D.TILE_NAME);
            el.name.setTextHorizontalAlignment(cc.TEXT_ALIGNMENT_CENTER);   // tên hai dòng canh giữa ô
            el.name.setAnchorPoint(0.5, 1);
            el.name.setPosition(iw / 2, y0 - this.RP_NAME_GAP / s);

            // Nút ảnh thôi nhận chạm; ô chạm cỡ ô + tên thay nó (rpCardHitArea).
            el.icon.setTouchEnabled(false);
            el.rpIndex = -1;
            el.rpHit = this.rpCardHitArea(el, tw, th + nameH, x0, y0 - nameH);
        }
        cell.rpStyled = true;
    },

    /** Số hàng game thật (hàm cha trả số lẻ, TableView C++ tự cắt phần thập phân). */
    rpGameRows: function () {
        return Math.ceil(this.gameList.length / this.MAX_COL);
    },

    /**
     * Cao hàng trống cuối bảng (0 = không có hàng). Có thanh thể loại thì ít nhất RP_MENU_PAD: lưới chạy tới đáy màn mà
     * hàng cuối vẫn cuộn lên trên thanh. 11/11 (anh: "ở gui review chưa thấy khu you might like thu nhỏ/to dần mượt như ở
     * các gui khác"): rpFoldTick chỉ thu khi lòng bảng dài hơn khung lúc khu YML thu hết, mà lưới review 9-10 game (3-4
     * hàng, không thanh tab) không bao giờ đạt nên khu YML đứng im. Kéo dài hàng trống cho lòng bảng vượt khung lúc thu
     * hết, KỂ CẢ khi lưới vừa khít khung lúc khu YML hiện đủ (review Retro 9 game = 3 hàng: bản đầu bỏ qua trường hợp này
     * nên vẫn đứng im). Tính theo khung LÚC THU HẾT (không đổi trong lúc thu) nên lòng bảng không nhảy giữa chừng.
     */
    rpPadRowH: function () {
        var pad = this.tabBarInset ? this.RP_MENU_PAD : 0, rows = this.rpGameRows();
        if (!rows || !this.rpCar || !this.rpCarOn) return pad;
        var rowsH = rows * this.TABLE_GAMES_CELL_SIZE.height + (this.suggestCount > 0 ? this.SUGGEST_HEADER_H : 0);
        var vFull = this.rpCarTop() - 8 - (this.bannerInsetY || 0);     // khung lưới khi khu YML thu hết (rpGridTop, e = 1)
        return Math.max(pad, vFull + 2 - rowsH);
    },

    numberOfCellsInTableView: function (table) {
        var n = this.rpGameRows();
        return (n > 0 && this.rpPadRowH() > 0) ? n + 1 : n;
    },

    tableCellSizeForIndex: function (table, idx) {
        if (idx > 0 && idx === this.rpGameRows()) {
            var padH = this.rpPadRowH();
            if (padH > 0) return cc.size(this.TABLE_GAMES_CELL_SIZE.width, padH);
        }
        return this._super(table, idx);
    },

    loadElementsInCell: function (cell, idx) {
        if (!cell.rpStyled) this.rpStyleCell(cell);
        this._super(cell, idx);

        var cellH = this.tableCellSizeForIndex(this.tableGames, idx).height;
        for (var i = 0; i < cell.listElement.length; i++) {
            var el = cell.listElement[i];
            // Hàm cha đặt Y theo cỡ ảnh CHƯA phóng: tâm ảnh = tâm ô.
            el.icon.setPositionY(cellH - this.RP_CELL_TOP - this.RP_TILE_H / 2);
            // Ô chạm đọc chỉ số này lúc được bấm (listener gán một lần, không gán lại).
            var index = idx * this.MAX_COL + i;
            el.rpIndex = (index < this.gameList.length) ? index : -1;
            if (el.rpIndex >= 0) this.rpPaintTile(el, this.gameList[index]);
        }
    },

    /**
     * Ảnh của ô: cùng ảnh code cha nạp vào nút (loadElementsInCell của GUIs.js), đổi sang bản ô riêng nếu có
     * (rpTileArt), cắt giữa đúng tỉ lệ ô. Ảnh chưa có trên máy thì ảnh mặc định.
     */
    rpPaintTile: function (el, game) {
        var f = ((game.type === "js") || (game.type === "web") || this.isShowRealIconNESGame)
            ? (game.res || this.DEFAULT_ICON_GAME_RES) : this.DEFAULT_ICON_GAME_RES;
        f = RP.seasonFile(this.rpTileArt(f));
        if (el.rpImgRes === f) return;
        if (!jsb.fileUtils.isFileExist(f)) f = this.DEFAULT_ICON_GAME_RES;
        var img = el.rpImg;
        img.setTexture(f);
        var tex = img.getTexture();
        if (!tex) return;
        el.rpImgRes = f;
        var ts = tex.getContentSize(), a = this.RP_TILE_W / this.RP_TILE_H, cw = ts.width, ch = ts.height;
        if (cw / ch > a) cw = ch * a;
        else ch = cw / a;
        img.setTextureRect(cc.rect((ts.width - cw) / 2, (ts.height - ch) / 2, cw, ch));
        img.setScale(this.RP_TILE_W / this.RP_ICON_SCALE / cw);
    },

    /**
     * Icon 8-bit của game pixel vừa đúng ô (anh 10/11): bản cha vẽ nền phủ cả ảnh bìa 290 x 217 mà ô phóng RP_ICON_SCALE
     * theo chiều cao, nên nền rộng 374 > ô 313, lòi ra ngoài viền bạc sang ô bên. Ở đây nền phủ khung ô (hệ ảnh bìa,
     * lùi 1 đv vào dưới viền bạc), nội dung giữ cỡ theo chiều cao.
     */
    paintCasualGameIcon: function (element, game) {
        var painter = this.rpCoverPainter(game);
        if (!painter) {
            if (element.iconDn) element.iconDn.setVisible(false);
            return false;
        }
        if (!element.iconDn) {
            element.iconDn = new cc.DrawNode();
            element.icon.addChild(element.iconDn, 1);
        }
        var s = this.RP_ICON_SCALE, z = element.icon.getContentSize(), dn = element.iconDn;
        dn.setVisible(true);
        dn.setPosition(z.width / 2, z.height / 2);
        dn.clear();
        this.rpPaintPixel(dn, painter, this.RP_TILE_W / s / 2 - 1, this.RP_TILE_H / s / 2 - 1);
        return true;
    },

    /**
     * Gọi hàm vẽ icon 8-bit với nền phủ khung nửa sx x sy, nội dung S = min, mọi hình cắt vào khung (RP.clipDraw). Khuôn
     * góc bo _CORNER (CasualGameIcons.js: góc ảnh bìa ngang, ~36 % nửa cạnh) to hơn hẳn góc ô / ảnh bìa dọc, để nguyên
     * thì góc lộ ảnh mặc định bên dưới; lúc vẽ thu khuôn còn RP_PIX_CORNER, phần góc ngoài viền ô (rpd_tile) /
     * rpd_cover_mask che.
     */
    rpPaintPixel: function (dn, painter, sx, sy) {
        var oc = _CORNER, ov = _CORNER_V, k = this.RP_PIX_CORNER;
        if (!RP._pixCorner) RP._pixCorner = oc.map(function (p) { return [p[0] * k, p[1] * k]; });
        _CORNER = RP._pixCorner;
        _CORNER_V = ov * k;
        try {
            painter(RP.clipDraw(dn, sx, sy), Math.min(sx, sy), sx, sy);
        } finally {
            _CORNER = oc;
            _CORNER_V = ov;
        }
    },

    /**
     * Bản ô riêng của game casual / bài: res/icon_casual/square/<Id>.webp (448 x 400 = tỉ lệ ô, vẽ thêm trên / dưới
     * bìa 4:3 đã duyệt — phiên "reskin banner" vẽ). Chỉ đọc CHUỖI `res` của GameList làm khoá tên: file bìa 4:3 đã gỡ
     * khỏi portal dọc (10/11), game casual mới chỉ cần ô vuông + banner. Ảnh theo mùa tra SAU hàm này (RP.seasonFile
     * trên đường dẫn ô vuông). Nhớ kết quả tra file.
     */
    rpTileArt: function (f) {
        var m = /^res\/icon_casual\/([^\/]+)\.png$/.exec(f);
        if (!m) return f;
        var memo = RP._tileArt || (RP._tileArt = {});
        if (!memo.hasOwnProperty(m[1])) {
            var sq = "res/icon_casual/square/" + m[1] + ".webp";
            memo[m[1]] = jsb.fileUtils.isFileExist(sq) ? sq : null;
        }
        return memo[m[1]] || f;
    },

    /**
     * Game có ảnh để lên băng chuyền không: banner riêng, hoặc ảnh ô (ô vuông casual / bìa hộp retro). Không tra thẳng
     * file `res`: với game casual đó chỉ là khoá tên, bìa 4:3 đã gỡ (10/11). Game pixel (không res) thì vẽ bằng code.
     */
    rpHasCarArt: function (g) {
        if (!g.res) return true;
        if (g.banner && jsb.fileUtils.isFileExist(g.banner)) return true;
        return jsb.fileUtils.isFileExist(this.rpTileArt(g.res));
    },

    /**
     * Panel đang tải trên ô / ảnh bìa (anh 09/11 "đồng bộ với theme mới"): bản ngang vẽ thanh 14 đốt DrawNode + % vàng
     * Paytone (kiểu 8-bit) -> thanh nạp D thu nhỏ (ray rpd_load_track + phần đầy màu nhóm, cùng bộ ảnh splash) + chữ
     * Nunito Black trắng vẽ cỡ x Q rồi thu. Dựng bằng bản cha rồi đổi: giữ nguyên element.title / dots / progress / bar
     * mà setPanelTitle / paintDownloadState / runDotsAnimation dùng; ray + đốt cũ ẩn (bar cũ vẫn được vẽ, chỉ không hiện).
     * Toạ độ trong hệ ảnh bìa 290 x 217, tâm 0.
     */
    buildDownloadPanel: function (element) {
        this._super(element);
        var Q = this.RP_DL_Q, P = this.RP_DL, S = RP.SPLASH, D = RP.D, kids = element.panel.getChildren();
        // Bản cha thêm theo thứ tự: tấm che, title, dots, RAY (DrawNode, không giữ tên), bar, progress.
        if (kids.length > 3) kids[3].setVisible(false);
        element.bar.setVisible(false);
        var font = function (lb, size) {
            lb.setFontName(RP.K.FONT);
            lb.setFontSize(size * Q);
            lb.setScale(1 / Q);
            lb.setColor(RP.WHITE);
        };
        font(element.title, P.TITLE);
        font(element.dots, P.TITLE);
        element.dots.setString("...");
        element.dotsWidth = element.dots.getContentSize().width;      // cỡ vẽ; setPanelTitle nhân tỉ lệ
        element.dots.setString("");
        element.titleY = P.TITLE_Y;
        element.title.setString("");
        this.setPanelTitle(element, this.PANEL_TITLE_DOWNLOADING);
        font(element.progress, P.PCT);
        element.progress.enableShadow(cc.color(0, 0, 0, 160), cc.size(0, -2 * Q), 0);
        element.progress.setPosition(0, P.PCT_Y);

        var k = P.W / S.BAR_W_IMG, fh = S.FILL_H * P.W / 560, fw = S.FILL_W * P.W / 560;
        var bar = { x0: -fw / 2, y: P.BAR_Y + S.FILL_DY * P.W / 560, r: fh / 2, bw: fw - fh / 2, grp: null };
        var track = new cc.Sprite(D.LOAD_TRACK);
        track.setScale(k);
        track.setPosition(0, P.BAR_Y);
        element.panel.addChild(track);
        bar.cap = new cc.Sprite(D.LOAD_CAP + "retro.webp");
        bar.cap.setPosition(bar.x0 + bar.r, bar.y);
        element.panel.addChild(bar.cap);
        bar.lb = RP.loadBody(element.panel, D.LOAD_FILL + "retro.webp", bar.x0, bar.y, bar.bw, 2 * bar.r, 0);
        element.rpBar = bar;
        this.rpPaintDlBar(element, -1);
    },

    /** Thanh nạp D trên panel: p < 0 = trống (LOADING / WAITING), 0..1 = tiến độ; màu theo nhóm tab đang mở. */
    rpPaintDlBar: function (element, p) {
        var bar = element.rpBar, D = RP.D, g = RP.curGroup();
        if (!bar) return;
        if (bar.grp !== g) {
            bar.grp = g;
            bar.lb.setFile(D.LOAD_FILL + g + ".webp");
            bar.cap.setTexture(cc.textureCache.addImage(D.LOAD_CAP + g + ".webp"));
            var cs = bar.cap.getTexture().getContentSize();
            bar.cap.setTextureRect(cc.rect(0, 0, cs.width, cs.height));
            bar.cap.setScale(2 * bar.r / cs.height);
        }
        var on = p >= 0;
        bar.lb.setVisible(on);
        bar.cap.setVisible(on);
        if (!on) return;
        // Có tải tí nào là phải thấy: tối thiểu một bán kính (đầu tròn + mẩu thân), như splash.
        var e = bar.r + Math.min(1, p) * (bar.bw - bar.r);
        bar.lb.set(e);
        bar.cap.setPositionX(bar.x0 + e);
    },

    paintDownloadState: function (element, download) {
        this._super(element, download);
        if (!download) return;
        this.rpPaintDlBar(element, (download.checking || download.waiting > 0) ? -1 : download.percent / 100);
    },

    /** Như bản cha nhưng nhãn đã thu 1 / Q (buildDownloadPanel): bề ngang nhân tỉ lệ. */
    setPanelTitle: function (element, text) {
        if (element.title.getString() === text) return;
        element.title.setString(text);
        var k = element.title.getScaleX(), half = element.dotsWidth * k / 2;
        element.title.setPosition(-half, element.titleY);
        element.dots.setPosition(-half + element.title.getContentSize().width * k / 2, element.titleY);
    },

    /**
     * Huy hiệu tải neon (RP.dlBadge — anh 09/11 "đồng bộ với theme mới"; trước là đám mây kẹo rp_cloud) thay cloud.png
     * của bản ngang: góc trên-phải Ô, z 8 dưới panel tải; paintCloudBadge của lớp cha vẫn lo bật/tắt.
     */
    buildCloudBadge: function (element) {
        var size = element.icon.getContentSize(), s = this.RP_ICON_SCALE, D = RP.D;
        var node = RP.dlBadge(), off = D.DL_BADGE_IN + D.DL_BADGE_D / 2;
        node.setScale(node.getScale() / s);         // con của ảnh bìa đã phóng s
        node.setPosition(size.width / 2 + (this.RP_TILE_W / 2 - off) / s, size.height / 2 + (this.RP_TILE_H / 2 - off) / s);
        node.setLocalZOrder(8);
        node.setVisible(false);
        element.icon.addChild(node);
        element.cloud = node;
    },

    /**
     * Ô chạm phủ CẢ mặt thẻ (ảnh + tên) — 06/10/2026, anh: "phải click đúng vào ảnh game mới
     * tải/chơi được". fr.Button chỉ nhận chạm trong cỡ texture của chính nó (ảnh bìa
     * 290x217) và không nới được: đặt cỡ lớn hơn là texture bị kéo giãn theo. Nên tắt chạm
     * của nút (rpStyleCell), phủ một ccui.Widget trơn — không vẽ gì — cỡ mặt thẻ, làm con
     * của ảnh để co/di/ẩn theo ảnh.
     *
     * Bắt chước fr.Button: chạm xuống thì xám ảnh (dây chuyền xuống thẻ, tên), kéo ra ngoài
     * hoặc bảng bắt đầu cuộn thì trả màu, nhả trong thẻ thì mở game qua onGameClick — hàm đó
     * tự bỏ cú nhả cuối một lần cuộn (currentCellFocused). Không nuốt chạm: TableView phía
     * sau vẫn phải nhận để cuộn.
     *
     * Click listener gán MỘT lần ở đây và đọc chỉ số game từ el.rpIndex (loadElementsInCell
     * ghi), không gán lại mỗi lần tái dùng cell — khỏi luôn cái bẫy gán đè listener ngay
     * trong lúc nó đang chạy (xem refreshVisibleCellsNextFrame).
     */
    rpCardHitArea: function (el, w, h, x, y) {
        var self = this;
        var hit = new ccui.Widget();
        hit.setAnchorPoint(0, 0);
        hit.setContentSize(w, h);
        hit.setPosition(x, y);
        hit.setTouchEnabled(true);
        hit.setSwallowTouches(false);
        hit.setPropagateTouchEvents(false);
        hit.addTouchEventListener(function (sender, type) {
            var pressed = false;
            if (type === ccui.Widget.TOUCH_BEGAN) {
                // Chạm để chặn bảng đang trôi thì không xám: cú đó không mở game (rpInstallFling).
                el.rpCatch = Math.abs(self.rpFlingSpeed()) >= self.RP_FLING_CATCH_V;
                pressed = !el.rpCatch;
            } else if (type === ccui.Widget.TOUCH_MOVED) {
                pressed = !el.rpCatch && sender.isHighlighted() && !self.tableGames.isTouchMoved();
            }
            el.icon.setColor(pressed ? self.RP_PRESS_TINT : cc.WHITE);
        });
        hit.addClickEventListener(function () {
            if (el.rpIndex >= 0) self.onGameClick(self.tableGames, el.rpIndex);
        });
        el.icon.addChild(hit, -4);
        return hit;
    },

    /**
     * Đà cuộn lưới game — 06/10/2026, anh: "cuộn hơi rít, kéo chậm, muốn cuộn nhanh và
     * nhiều hơn".
     *
     * Đà gốc của cc.TableView (ScrollView::deaccelerateScrolling, CCScrollView.cpp:429) lấy
     * vận tốc = độ dời của ĐÚNG MỘT sự kiện chạm cuối rồi mỗi khung nhân 0,95: trôi thêm
     * chừng 20 lần cú dời đó, mà ngón tay thường chậm lại đúng lúc nhấc nên cú dời cuối nhỏ
     * — vuốt mạnh mấy cũng chỉ trôi một hai hàng. Hằng số nằm cứng trong C++.
     *
     * Thay bằng một listener chạm của riêng mình. Listener gốc của ScrollView NUỐT chạm
     * (setSwallowTouches(true), CCScrollView.cpp:194): gắn sau nó trên cùng node bảng là không
     * bao giờ nhận được gì — bản đầu 06/10 dính đúng thế. Nên gắn lên CONTAINER: con của bảng
     * nên được phát chạm TRƯỚC bảng (sau ô chạm của thẻ, vốn là cháu của container). Chạy
     * trước bảng thì phải tính tới hai chỗ:
     *  - lúc chạm xuống, TableView đánh dấu cell SAU mình → chạm để dừng chặn ở
     *    tableCellHighlight (rpFling.caught), không xoá currentCellFocused được;
     *  - lúc nhả tay, TableView lên lịch đà gốc SAU mình → rpStartFling chạy ở khung kế,
     *    lúc đó mới dập đà gốc (nó kịp đi một bước — đúng hướng, không thấy giật).
     * Nhả tay thì đo vận tốc trên ~80 ms cuối rồi rpStartFling lo phần trôi:
     *  - nhả chậm (dưới RP_FLING_MIN_V) hoặc đang kéo lố mép: để TableView tự lo như cũ;
     *  - vuốt tiếp cùng chiều khi bảng còn trôi: cộng phần đà còn lại, vuốt liền tay vài cái
     *    là danh sách chạy nhanh dần;
     *  - chạm vào lúc bảng còn trôi nhanh = chạm để DỪNG, không mở game.
     */
    rpInstallFling: function () {
        var self = this, table = this.tableGames;
        var st = this.rpFling = { id: -1, tBegan: 0, ys: [], ts: [], multi: false, caught: false,
                                  carry: 0, v0: 0, t0: 0, T: 0 };

        // reloadData (đổi tab, lọc lại, đổi khung) đặt container về đầu danh sách; action trôi
        // mà còn chạy thì kéo luôn danh sách MỚI đi tiếp — dừng nó trước.
        var reload = table.reloadData;
        table.reloadData = function () {
            self.rpStopFling();
            return reload.apply(table, arguments);
        };

        var push = function (y) {
            st.ys.push(y);
            st.ts.push(Date.now());
            if (st.ys.length > 16) {
                st.ys.shift();
                st.ts.shift();
            }
        };
        // Vận tốc ngón tay (đơn vị/giây) trên RP_FLING_WINDOW_MS cuối. Sự kiện chạm tới JS theo
        // khung hình, khung nghẽn thì vài sự kiện mang cùng một mốc giờ — nên đo trên một quãng
        // chứ không lấy cặp cuối; quãng ngắn hơn một khung thì lùi thêm một mẫu. Ngón tay dừng
        // hẳn rồi mới nhấc thì quãng cuối không dời → 0, không trôi.
        var velocity = function () {
            var n = st.ys.length, k = n - 1;
            if (n < 2) return 0;
            var tEnd = st.ts[n - 1];
            while (k > 0 && tEnd - st.ts[k - 1] <= self.RP_FLING_WINDOW_MS) k--;
            if (k > 0 && tEnd - st.ts[k] < 16) k--;
            var dt = tEnd - st.ts[k];
            return (dt >= 16) ? (st.ys[n - 1] - st.ys[k]) * 1000 / dt : 0;
        };

        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: false,
            onTouchBegan: function (touch) {
                // Ngón thứ hai: TableView bỏ cuộn (chế độ hai ngón), cú này cũng không trôi.
                if (st.id !== -1 && Date.now() - st.tBegan < 10000) {
                    st.multi = true;
                    return false;
                }
                st.caught = false;
                var p = table.convertToNodeSpace(touch.getLocation());
                var vs = table.getViewSize();
                if (!self.isVisible() || !table.isVisible() || p.x < 0 || p.y < 0
                        || p.x > vs.width || p.y > vs.height) {
                    return false;
                }
                var speed = self.rpFlingSpeed();
                self.rpStopFling();
                // Chạm để dừng: TableView sắp đánh dấu cell (sau listener này) — tableCellHighlight
                // đọc cờ này và bỏ qua, onGameClick không mở game ở cú nhả.
                st.caught = Math.abs(speed) >= self.RP_FLING_CATCH_V;
                if (st.caught) cc.log("FLING catch v=" + Math.round(speed));
                st.carry = speed;
                st.id = touch.getID();
                st.tBegan = Date.now();
                st.multi = false;
                st.ys.length = 0;
                st.ts.length = 0;
                push(touch.getLocation().y);
                return true;
            },
            onTouchMoved: function (touch) {
                if (touch.getID() === st.id) push(touch.getLocation().y);
            },
            onTouchEnded: function (touch) {
                if (touch.getID() !== st.id) return;
                st.id = -1;
                push(touch.getLocation().y);
                // isTouchMoved còn đúng ở đây: TableView xoá cờ trong onTouchEnded của nó, chạy
                // SAU listener này.
                if (st.multi || !table.isTouchMoved()) return;
                var v = velocity() * self.RP_FLING_GAIN;
                if (st.carry * v > 0 && Date.now() - st.tBegan <= self.RP_FLING_CHAIN_MS) v += st.carry;
                if (Math.abs(v) < self.RP_FLING_MIN_V) return;
                if (Math.abs(v) > self.RP_FLING_MAX_V) v = (v > 0 ? 1 : -1) * self.RP_FLING_MAX_V;
                // Khung kế: TableView còn chưa lên lịch đà gốc (onTouchEnded của nó chạy sau).
                self.scheduleOnce(function () {
                    if (st.id === -1) self.rpStartFling(v);   // chưa có ngón mới chạm xuống
                }, 0);
            },
            onTouchCancelled: function (touch) {
                if (touch.getID() === st.id) st.id = -1;
            }
        }), table.getContainer());
    },

    /** Chạm để dừng bảng đang trôi không tính là chạm vào thẻ (xem rpInstallFling). */
    tableCellHighlight: function (table, cell) {
        if (this.rpFling && this.rpFling.caught) return;
        this._super(table, cell);
    },

    /**
     * Cho bảng trôi tiếp với vận tốc đầu v (đơn vị/giây; dương = nội dung đi lên), tắt dần
     * theo hàm mũ hằng số thời gian RP_FLING_TAU, hãm êm đúng mép nếu chạm mép.
     *
     * Trôi bằng action native (moveBy + easeExponentialOut) trên container — không có hàm JS
     * nào chạy mỗi khung. TableView chỉ dựng/tái dùng cell trong scrollViewDidScroll, nên cần
     * lịch performedAnimatedScroll của chính nó: setContentOffsetInDuration tới CHỖ ĐANG ĐỨNG
     * (MoveTo dời 0) giữ lịch đó suốt cú trôi. Hai action cùng chạy trên container mà không
     * giẫm nhau vì action dời của cocos cộng dồn (CC_ENABLE_STACKABLE_ACTIONS).
     */
    rpStartFling: function (v) {
        var table = this.tableGames, c = table.getContainer();
        var x = c.getPositionX(), y = c.getPositionY();
        var minY = table.minContainerOffset().y, maxY = table.maxContainerOffset().y;
        // Danh sách ngắn hơn khung, hoặc đang kéo lố mép (bảng sắp bật về): để TableView lo.
        if (minY >= maxY || y < minY - 1 || y > maxY + 1) return;
        var d = Math.max(minY, Math.min(maxY, y + v * this.RP_FLING_TAU)) - y;
        if (Math.abs(d) < 2) return;
        // easeExponentialOut: f(u) = 1 - 2^(-10u) → vận tốc đầu = d·10·ln2 / T. Chọn T cho vận
        // tốc đầu đúng bằng v: trôi hết đà thì T = 10·ln2·TAU (~3,8 s, chín phần mười quãng đi
        // trong 1,3 s đầu); chạm mép sớm thì T ngắn lại, bảng hãm vào đúng mép.
        var T = Math.abs(d) * 10 * Math.LN2 / Math.abs(v);
        // Dập đà gốc mà onTouchEnded của TableView đã lên lịch ở khung trước
        // (deaccelerateScrolling). Bảng không có lịch nào khác; performedAnimatedScroll được
        // đặt lại ngay dòng dưới.
        table.unscheduleAllCallbacks();
        // Dư 0,05 s: lần dựng cell cuối (stoppedAnimatedScroll) rơi SAU khi cú trôi đã dừng.
        table.setContentOffsetInDuration(cc.p(x, y), T + 0.05);
        var act = cc.moveBy(T, 0, d).easing(cc.easeExponentialOut());
        act.setTag(this.RP_FLING_TAG);
        c.runAction(act);
        cc.log("FLING v=" + Math.round(v) + " d=" + Math.round(d) + " T=" + T.toFixed(2));
        this.rpFling.v0 = (d > 0) ? Math.abs(v) : -Math.abs(v);
        this.rpFling.t0 = Date.now();
        this.rpFling.T = T;
    },

    /** Vận tốc trôi lúc này của bảng (đơn vị/giây, có dấu); 0 nếu không trôi. */
    rpFlingSpeed: function () {
        var st = this.rpFling;
        if (!st || !st.T || !this.tableGames) return 0;
        var t = (Date.now() - st.t0) / 1000;
        if (t >= st.T || !this.tableGames.getContainer().getActionByTag(this.RP_FLING_TAG)) return 0;
        return st.v0 * Math.pow(2, -10 * t / st.T);
    },

    rpStopFling: function () {
        if (this.rpFling) this.rpFling.T = 0;
        if (this.tableGames) this.tableGames.getContainer().stopActionByTag(this.RP_FLING_TAG);
    },

    /** Hàng gợi ý trong lưới không còn hiện (băng chuyền thay): khỏi dựng 12 nhãn chữ cái cho mỗi cell. */
    buildSuggestTitle: function () {
        var holder = new cc.Node();
        holder.setVisible(false);
        return holder;
    },

    /* == Băng chuyền YOU MIGHT LIKE ========================================= */
    //
    // Thay hàng gợi ý trong lưới: cùng ý "đẩy game chưa chơi", cùng nguồn (danh sách tab đang mở), cùng hạt giống
    // suggestSeed. Nằm cố định giữa logo và lưới; ẩn khi tab có ít hơn RP_CAR_MIN game có ảnh bìa (lưới kéo lên sát
    // logo — applyBottomInsets). Banner dựng từ ảnh bìa nhỏ (anh chọn "phương án 1"): nền là bản mờ của chính ảnh bìa
    // (RP.blurPump làm trên máy), trái là ảnh bìa nét trong vòng trắng, phải là tên + thể loại + PLAY.
    //
    // Trượt bằng JS mỗi khung (rpCarTick) nhưng chỉ setPositionX / setScale trên <= 7 node dựng sẵn, không dựng hay
    // vẽ lại gì (memory drawnode-ve-lai-moi-khung-lam-crash). Không cần khung cắt: băng chuyền rộng trọn màn, phần lòi
    // ra là ra ngoài màn; góc vuông của lòng banner thì khung kem bo tròn đè lên che.

    rpCarTop: function () {
        return cc.winSize.height - this.RP_HEADER_H;
    },

    rpBuildCarousel: function () {
        var W = cc.winSize.width, K = RP.K, self = this;
        var top = this.rpCarTop();
        var labelY = top - this.RP_CAR_LABEL_Y;
        var cy = top - this.RP_CAR_LABEL_H - this.RP_CAR_H / 2;
        var root = new cc.Node();
        root.setVisible(false);
        this.addChild(root, 4);

        // Dải tối sau khu YOU MIGHT LIKE (anh 09/11 "bị background cạnh tranh nên ko nổi"; thử trên ảnh chụp
        // m7/test97/_yml_sim.jpg): tranh mờ dần về BASE từ trên dòng chữ tới mép trên thẻ rồi giữ RP.D.CAR_SCRIM tới mép
        // lưới — thẻ + chữ nổi trên nền tối như rạp, tranh vẫn sáng sau tiêu đề.
        var sTop = labelY + this.RP_CAR_SCRIM_UP, sMid = top - this.RP_CAR_LABEL_H;
        var sBot = sMid - this.RP_CAR_H - this.RP_CAR_DOTS_H, bc = RP.D.BASE, sa = RP.D.CAR_SCRIM;
        var ramp = new cc.LayerGradient(cc.color(bc.r, bc.g, bc.b, 0), cc.color(bc.r, bc.g, bc.b, sa));
        ramp.setContentSize(W, sTop - sMid);
        ramp.setPosition(0, sMid);
        root.addChild(ramp, 0);
        var solid = new cc.LayerColor(cc.color(bc.r, bc.g, bc.b, sa), W, sMid - sBot);
        solid.setPosition(0, sBot);
        root.addChild(solid, 0);

        // — YOU MIGHT LIKE — trắng viền + bóng đen (giao diện D; xám D.SUB chìm hẳn trên tranh sáng — soát máy 09/11).
        // Dòng chữ đứng yên, banner, mũi tên, chấm nằm trong `slider` trượt theo bảng khi đổi tab.
        var lb = new ccui.Text("YOU MIGHT LIKE", res.FONT_MENU_NAME, this.RP_CAR_LABEL_SIZE);   // mẫu D: Inter thưa chữ
        lb.setTextColor(RP.D.TEXT);
        lb.enableOutline(RP.D.YML_EDGE, 2);
        lb.enableShadow(RP.D.YML_SHADOW, cc.size(0, -2), 0);
        var vr = lb.getVirtualRenderer();
        try { vr.setAdditionalKerning(this.RP_CAR_LABEL_KERN); } catch (e) { cc.log("YML kerning: " + e); }
        lb.setPosition(W / 2, labelY);
        root.addChild(lb, 2);
        // Viên kính mỏng sau chữ (anh 09/11 "text you might like nên có slot nền tinh tế để ko chìm vào background"): ảnh
        // Codex rpd_yml / rpl_yml 2x, hai đầu tròn giữ nguyên, khe giữa kéo ngang, cao đúng bằng ảnh; vạch lùi ra ngoài viên.
        var pl = this.RP_YML_PLATE, half = vr.getContentSize().width / 2 + pl[0], ln = this.RP_CAR_LINE;
        var plate = RP.s9({ file: RP.D.YML_SLOT, cap: [122, 50, 2, 26], k: 2 }, 2 * half + 3, pl[1] + 3);
        plate.setPosition(W / 2, labelY + pl[2]);
        root.addChild(plate, 1);
        for (var s = -1; s <= 1; s += 2) {
            var line = new cc.LayerColor(RP.D.LINE, ln[0], 2);
            line.setPosition(W / 2 + s * (half + ln[1]) - (s < 0 ? ln[0] : 0), labelY - 1);
            root.addChild(line, 1);
        }

        var slider = new cc.Node();
        root.addChild(slider, 2);
        var track = new cc.Node();
        slider.addChild(track, 1);
        // Bi mũi tên = ảnh kẹo màu tab rp_arrow_<tab>.webp (anh 06/11 "nhiều nút (trái/phải) có màu theo màu tab"; Codex vẽ
        // cùng bộ với nút PLAY), "<" = lật ngang; đổi tab thì rpPaintTabArt thay ảnh. a.ball: rpPressArrow nhuộm tối khi ấn.
        var arrow = function (dir) {
            var a = new cc.Node(), f = self.rpTabArt("arrow"), ball = new cc.Sprite(f);
            ball.setScale(self.RP_CAR_ARROW_D / ball.getContentSize().height);
            ball.setFlippedX(dir < 0);
            a.addChild(ball, 0);
            a.ball = ball;
            a.rpFile = f;
            a.setPosition(dir < 0 ? self.RP_CAR_ARROW_X : W - self.RP_CAR_ARROW_X, cy);
            slider.addChild(a, 5);
            return a;
        };
        var dots = new cc.Node();
        dots.setPosition(W / 2, cy - this.RP_CAR_H / 2 - this.RP_CAR_DOTS_DY);
        slider.addChild(dots, 1);
        this.rpCar = {
            root: root, slider: slider, track: track, dots: dots, cy: cy,
            arrowL: arrow(-1), arrowR: arrow(1),
            list: [], keys: "", cards: [], dotSprites: [], dotIdx: -1,
            pos: 0, anim: null, drag: null, lastTouch: Date.now()
        };
        this.rpInstallCarouselTouch();
    },

    /**
     * Ghi đè bản ngang: KHÔNG chèn hàng gợi ý vào lưới (suggestCount = 0, lưới chỉ còn đúng danh sách tab), chọn game
     * cho băng chuyền. Cờ rpCarFromFilter cho refreshTabs biết lượt này có đi qua bộ lọc tab hay không.
     */
    applySuggestRow: function () {
        this.suggestCount = 0;
        this.rpCarFromFilter = true;
        this.rpSetFeatured(this.rpPickFeatured());
    },

    /**
     * Tới RP_CAR_MAX game CÓ ẢNH BÌA của tab đang mở: game chưa chơi trước, rải đều khắp danh sách từ suggestSeed (như
     * applySuggestRow bản ngang), thiếu thì bù game đã chơi. Người mới chưa chơi gì cũng có băng chuyền (bản ngang
     * thì không): bố cục không nhảy, mà demo anh duyệt có nó ngay từ đầu.
     */
    rpPickFeatured: function () {
        var list = this.gameList || [], played = this.playedSet();
        var fresh = [], seen = [], i;
        // Tab có từ RP_CAR_MIN game có ảnh feature riêng (`banner`) trở lên thì băng chuyền chỉ bốc trong những game đó,
        // không trộn banner kiểu cũ (anh 09/11: tab hệ máy retro chỉ một phần game có feature, còn lại giữ bìa hộp cũ).
        var pool = [];
        for (i = 0; i < list.length; i++) {
            if (list[i] && list[i].banner && jsb.fileUtils.isFileExist(list[i].banner)) pool.push(list[i]);
        }
        if (pool.length < this.RP_CAR_MIN) pool = list;
        for (i = 0; i < pool.length; i++) {
            var g = pool[i];
            if (!g || !(g.res || this.rpCoverPainter(g))) continue;
            (played[this.gameKeyOf(g)] ? seen : fresh).push(g);
        }
        var n = Math.min(this.RP_CAR_MAX, fresh.length + seen.length);
        if (n < this.RP_CAR_MIN) return [];
        if (this.suggestSeed === undefined) this.suggestSeed = Math.floor(Math.random() * 100000);
        var seed = this.suggestSeed;
        var spread = function (arr, k) {
            var out = [];
            if (k <= 0 || !arr.length) return out;
            var step = Math.max(1, Math.floor(arr.length / k)), start = seed % arr.length;
            for (var j = 0; j < k; j++) out.push(arr[(start + j * step) % arr.length]);
            return out;
        };
        var picked = spread(fresh, Math.min(n, fresh.length));
        picked = picked.concat(spread(seen, n - picked.length));
        var ok = [];
        for (i = 0; i < picked.length; i++) {
            if (this.rpHasCarArt(picked[i])) ok.push(picked[i]);
        }
        // Game chủ (GameUtils.MAIN_GAME_SCENE) đứng ô đầu lưới (mainGameFirst: tab review, lưới pixel mọi chế độ) thì cũng
        // là banner đầu. Chỉ tra trong danh sách đang hiện (anh 29/10: băng chuyền chỉ chiếu game của chính nhóm đó).
        var scene = GameUtils.MAIN_GAME_SCENE;
        if (scene && list.length && list[0] && list[0].scene === scene) {
            var main = list[0];
            if (this.rpHasCarArt(main)) {
                var rest = [];
                for (i = 0; i < ok.length; i++) if (ok[i].scene !== scene) rest.push(ok[i]);
                ok = [main].concat(rest).slice(0, this.RP_CAR_MAX);
            }
        }
        return ok;
    },

    /**
     * Hàm vẽ icon 8-bit (CasualGameIcons.js) của game KHÔNG có ảnh bìa — game pixel — để băng chuyền dùng làm ảnh bìa;
     * null nếu game có ảnh bìa hoặc không có hàm vẽ. Tra theo tên scene bằng hasOwnProperty như paintCasualGameIcon.
     */
    rpCoverPainter: function (game) {
        if (!game || game.res || !game.scene || typeof _CasualGameIcons === "undefined") return null;
        return Object.prototype.hasOwnProperty.call(_CasualGameIcons, game.scene) ? _CasualGameIcons[game.scene] : null;
    },

    /** Đổ danh sách vào băng chuyền; cùng bộ game thì giữ nguyên chỗ đang xem. Bật/tắt băng chuyền thì xếp lại lưới. */
    rpSetFeatured: function (list) {
        var car = this.rpCar;
        if (!car) return;
        var on = list.length >= this.RP_CAR_MIN;
        if (!on) list = [];
        var keys = list.map(this.gameKeyOf, this).join("|");
        if (keys !== car.keys) {
            var keep = car.list.length ? this.gameKeyOf(car.list[this.rpCarIndex()]) : "";
            car.keys = keys;
            car.track.removeAllChildren();
            car.cards = [];
            car.shineIdx = -1;
            car.list = list;
            var at = 0;
            for (var i = 0; i < list.length; i++) {
                var b = this.rpMakeBanner(list[i]);
                car.track.addChild(b);
                car.cards.push(b);
                if (keep && this.gameKeyOf(list[i]) === keep) at = i;
            }
            car.pos = at;
            car.anim = null;
            car.drag = null;
            car.lastTouch = Date.now();
            this.rpBuildDots();
            this.rpCarPlace();
        } else {
            // Cùng game nhưng object mới: applySystemFilter chép lại object game mỗi lần lọc.
            car.list = list;
        }
        if (on !== this.rpCarOn) {
            this.rpCarOn = on;
            this.rpResetFold();
            car.root.setVisible(on);
            this.applyBottomInsets();
        }
        this.rpPaintCarDownloads();
    },

    /** Panel tải + mây trên ảnh bìa từng banner, cùng luật ô lưới (paintDownloadState / paintCloudBadge). */
    rpPaintCarDownloads: function () {
        var car = this.rpCar;
        if (!car) return;
        for (var i = 0; i < car.cards.length; i++) {
            var dl = car.cards[i].rpDl, game = car.list[i];
            if (!dl || !game) continue;
            this.paintDownloadState(dl, this.getDownloadState(game));
            this.paintCloudBadge(dl, game);
        }
    },

    /** Mọi nhịp tiến độ tải (casual lẫn ROM) đều đi qua đây: tô cả lưới lẫn băng chuyền. */
    refreshVisibleCells: function () {
        this._super();
        this.rpPaintCarDownloads();
    },

    /** Gắn nền mờ (RP.blurPump đã làm xong) vào lòng banner thay gradient chờ; false nếu chưa có. */
    rpAttachBannerBg: function (node) {
        if (node.rpBg || node.rpFeat) return true;          // banner feature: ảnh phủ kín, không nền mờ
        var tex = RP.blurTexture(node.rpRes);
        if (!tex) return false;
        var iw = this.RP_CAR_W - 2 * this.RP_CAR_BAND, ih = this.RP_CAR_H - 2 * this.RP_CAR_BAND;
        var ts = tex.getContentSize(), bg = new cc.Sprite(tex);
        bg.setScale(iw / ts.width, ih / ts.height);
        node.addChild(bg, 1);
        node.rpBg = bg;
        if (node.rpFlat) node.rpFlat.setVisible(false);
        return true;
    },

    /** Vừa xong thêm nền mờ: gắn vào mọi banner còn đang chờ. */
    rpFillBannerBgs: function () {
        var car = this.rpCar;
        if (!car) return;
        for (var i = 0; i < car.cards.length; i++) this.rpAttachBannerBg(car.cards[i]);
    },

    /** Một banner, gốc node = tâm banner. Game có `banner` (ảnh feature riêng) thì dựng kiểu mới rpMakeFeatBanner. */
    rpMakeBanner: function (game) {
        if (game.banner && jsb.fileUtils.isFileExist(game.banner)) return this.rpMakeFeatBanner(game);
        var K = RP.K, S9 = K.S9, w = this.RP_CAR_W, h = this.RP_CAR_H, b = this.RP_CAR_BAND;
        var iw = w - 2 * b, ih = h - 2 * b;
        var node = new cc.Node();
        node.setPositionY(this.rpCar.cy);

        var glow = RP.s9(S9.glow, w + 96, h + 96);       // bóng rộng: thẻ tách khỏi tranh
        glow.setColor(RP.D.SHADOW);
        glow.setPosition(0, -10);
        node.addChild(glow, 0);

        // Lòng graphite trơn như mẫu D (thôi nền mờ dựng từ ảnh bìa: rpBg = lòng trơn nên rpAttachBannerBg bỏ qua).
        var flat = new cc.LayerColor(RP.D.CARD_IN, iw, ih);
        flat.setPosition(-iw / 2, -ih / 2);
        node.addChild(flat, 1);
        node.rpFlat = flat;
        node.rpBg = flat;
        node.rpRes = game.res;

        // Ảnh bìa bo góc bên trái, gần kín chiều cao thẻ (mẫu D, không vòng): cắt giữa đúng tỉ lệ RP_COVER_W : RP_COVER_H,
        // bốn góc vuông còn lại do rpd_cover_mask (góc ngoài màu lòng thẻ) che.
        var cw = this.RP_COVER_W, ch = this.RP_COVER_H;
        var cx = -w / 2 + this.RP_COVER_X + cw / 2;
        var painter = this.rpCoverPainter(game);
        if (painter) {
            // Game pixel: chính icon 8-bit của ô lưới vẽ vừa khung ảnh bìa (rpPaintPixel cắt hình vào khung; anh 10/11: bản
            // cũ vẽ cỡ 290 x 217 rồi phóng thêm 1,18 cắt giữa nên mất mép hình, huy hiệu góc bị xén). Đơn vị vẽ = ảnh bìa
            // thật (phóng ch / 217) nên nội dung cùng cỡ ô lưới; góc do rpd_cover_mask che.
            var pk = ch / 217, pdn = new cc.DrawNode();
            this.rpPaintPixel(pdn, painter, cw / pk / 2, ch / pk / 2);
            pdn.setScale(pk);
            pdn.setPosition(cx, 0);
            node.addChild(pdn, 4);
        } else {
            var cover = new cc.Sprite(RP.seasonFile(this.rpTileArt(game.res)));
            var ts = cover.getContentSize();
            // Mẫu D: trọn ảnh bìa (không phóng), cắt giữa cho đúng tỉ lệ khung.
            var cropH = Math.min(ts.height, ts.width * ch / cw), cropW = Math.min(ts.width, cropH * cw / ch);
            cover.setTextureRect(cc.rect((ts.width - cropW) / 2, (ts.height - cropH) / 2, cropW, cropH));
            cover.setScale(ch / cropH);
            cover.setPosition(cx, 0);
            node.addChild(cover, 4);
        }
        // Panel tải + đám mây y như ô lưới (anh 22/10: chạm banner game chưa tải không thấy trạng thái tải). Panel dựng
        // bằng chính buildDownloadPanel của bản ngang trên một node cỡ ảnh bìa gốc 290 x 217 thu vừa bề ngang ảnh
        // banner; tấm che 4:3 kéo dọc cho phủ kín ảnh gần vuông. rpPaintCarDownloads tô theo getDownloadState.
        var host = new cc.Node(), hs = cw / 290;
        host.setContentSize(cc.size(290, 217));
        host.setAnchorPoint(0.5, 0.5);
        host.setScale(hs);
        host.setPosition(cx, 0);
        node.addChild(host, 4);
        var dl = { icon: host };
        this.buildDownloadPanel(dl);
        // Tấm che của bản ngang bo góc theo ảnh bìa lưới; ảnh banner cắt vuông nên thay bằng tấm VUÔNG phủ kín (vòng
        // trắng bo tròn đè lên che góc), cùng độ tối 205.
        var shH = ch / hs, sq = new cc.LayerColor(cc.color(0, 0, 0, 205), 290, shH);
        dl.panel.getChildren()[0].setVisible(false);
        sq.setPosition(-145, -shH / 2);
        dl.panel.addChild(sq, -1);
        var boff = RP.D.DL_BADGE_IN + RP.D.DL_BADGE_D / 2;
        dl.cloud = RP.dlBadge();
        dl.cloud.setPosition(cx + cw / 2 - boff, ch / 2 - boff);
        dl.cloud.setVisible(false);
        node.addChild(dl.cloud, 6);
        node.rpDl = dl;

        // Ánh sáng lướt (anh 23/10: "lung linh hơn", rồi BA lần chê "fake / giả"): bản 1 cộng sáng vạch lõi gắt, bản 2
        // quầng + vạch mảnh hoà screen, bản 3 nhân sáng cả banner — đều là một dải sáng đều tay quét qua cả chữ lẫn nền mờ,
        // đọc ra lớp phủ dán đè. Ánh sáng thật chỉ loé trên bề mặt bóng: ở đây là ẢNH BÌA nét trong vòng trắng, như ảnh in
        // dưới mặt kính; chữ, nút, nền mờ đứng yên. Hoà hai lớp: nhân sáng 0,35 (DST_COLOR, ONE — chỗ sáng của ảnh sáng
        // nhiều hơn) + screen 0,32 (ONE, ONE_MINUS_SRC_COLOR — ánh trắng của mặt kính, không cháy). Một dải Gauss mềm
        // nghiêng, mờ dần vào / ra. Cắt đúng khung ảnh bìa bằng ClippingNode stencil chữ nhật vẽ MỘT lần; vòng trắng (z5)
        // đè lên che bốn góc vuông. Thử chuyển động trên ảnh chụp banner thật trước (scratch-mh/menu-candy/
        // shine_options.mp4). Chỉ banner giữa chạy (rpShineMid); đứng yên thì dải trong suốt, nằm ngoài ảnh bìa.
        var st = new cc.DrawNode(), white = cc.color(255, 255, 255, 255);
        st.drawPoly([cc.p(cx - cw / 2, -ch / 2), cc.p(cx + cw / 2, -ch / 2), cc.p(cx + cw / 2, ch / 2),
                     cc.p(cx - cw / 2, ch / 2)], white, 0, white);
        var clip = new cc.ClippingNode(st);
        node.addChild(clip, 4);
        var band = new cc.Node(), tilt = this.RP_SHINE_TILT * Math.PI / 180, bandH = ch / Math.cos(tilt) + 80;
        band.setCascadeOpacityEnabled(true);
        band.setRotation(this.RP_SHINE_TILT);
        var lit = [[cc.DST_COLOR, cc.ONE, 89], [cc.ONE, cc.ONE_MINUS_SRC_COLOR, 82]];      // nhân sáng 0,35 + screen 0,32
        for (var li = 0; li < lit.length; li++) {
            var lsp = new cc.Sprite(K.SHINE), bs = lsp.getContentSize();
            lsp.setScale(this.RP_SHINE_W / bs.width, bandH / bs.height);
            lsp.setBlendFunc(lit[li][0], lit[li][1]);
            lsp.setOpacity(lit[li][2]);
            band.addChild(lsp);
        }
        // Nửa bề ngang dải đã nghiêng = nửa dải + phần lệch của nửa chiều cao ảnh bìa.
        var half = this.RP_SHINE_W / 2 + Math.tan(tilt) * ch / 2 + 10;
        band.rpX0 = cx - cw / 2 - half;
        band.rpX1 = cx + cw / 2 + half;
        band.setPosition(band.rpX0, 0);
        band.setOpacity(0);
        clip.addChild(band);
        node.rpShineBand = band;

        var mask = new cc.Sprite(RP.D.COVER_MASK), ms = mask.getContentSize();
        mask.setScale(cw / ms.width, ch / ms.height);
        mask.setPosition(cx, 0);
        node.addChild(mask, 5);

        node.addChild(RP.s9(S9.dFrame, w, h), 6);

        // Chữ: tên Nunito Black trắng (bẻ hai dòng nếu dài), thể loại tím nhạt, nút PLAY hồng.
        var tx = cx + cw / 2 + this.RP_COVER_TEXT_DX, tw = iw / 2 - 22 - tx;
        var name = String(game.name || "").toUpperCase();
        var lines = [name];
        var probe = this.rpText(name, 54, RP.D.TEXT);
        // Tên một từ dài (MADAGASCAR) không bẻ: giữ một dòng, thu theo bề ngang (ns bên dưới).
        if (probe.getContentSize().width > tw && this.rpHasSpace(name)) lines = this.splitTwoLines(name);
        var labels = [], widest = 0, i;
        for (i = 0; i < lines.length; i++) {
            var t = (i === 0 && lines.length === 1) ? probe : this.rpText(lines[i], 54, RP.D.TEXT);
            t.enableShadow(RP.D.TEXT_SHADOW, cc.size(0, -3), 0);
            t.setAnchorPoint(0, 0.5);
            widest = Math.max(widest, t.getContentSize().width);
            labels.push(t);
        }
        var ns = (widest > tw && widest > 0) ? tw / widest : 1;
        var two = labels.length > 1;
        var ys = two ? [100, 100 - 52 * ns] : [78];     // mẫu D: tên cao, thể loại, PLAY dưới
        for (i = 0; i < labels.length; i++) {
            labels[i].setScale(ns);
            labels[i].setPosition(tx, ys[i]);
            node.addChild(labels[i], 7);
        }
        var genre = String(game.genre || game.system || game.type || "").toUpperCase();
        var gl = this.rpText(genre, 36, RP.D.SUB);
        gl.setAnchorPoint(0, 0.5);
        gl.setPosition(tx + 2, two ? -2 : 20);
        var gw = gl.getContentSize().width;
        if (gw > tw && gw > 0) gl.setScale(tw / gw);
        node.addChild(gl, 7);
        var play = this.rpPlayButton();
        play.setPosition(tx + play.rpW / 2, two ? -78 : -69);
        node.addChild(play, 7);
        node.rpPlay = play;

        return node;
    },

    /**
     * Banner feature (anh 06/11: "banner feature to đẹp chứ ko phải chỉ cắt từ banner dưới"): ảnh game.banner (Codex,
     * 1053 x 462 = 1,5x lòng 702 x 308) phủ kín lòng banner, khung kem đè lên che bốn góc; nút PLAY màu tab góc phải dưới
     * (ảnh đã có chữ). Không nền mờ, không ảnh bìa vuông, không chữ tên — tên / logo đã nằm trong ảnh.
     *
     * Ánh sáng lướt (anh 06/11 "thật đẹp, thật wow, tinh tế"; ba lần chê "fake" ở bản 23/10 vì dải sáng đều tay dán đè):
     * - hai vệt rp_shine song song nghiêng RP_FEAT_TILT — vệt chính rộng + vệt mảnh theo sau như loé hai lớp của mặt
     *   kính. Cả hai hoà "nhân sáng" (DST_COLOR, ONE: chỗ sáng của ảnh sáng thêm, nền tối gần như đứng yên — bản thử vệt
     *   mảnh hoà screen hiện thành vạch xám trên nền vũ trụ Brick Quest nên bỏ) + một chút screen cho ánh trắng;
     * - hai sao rp_spark loé trên logo (game.glint, đv lòng banner gốc trái trên) đúng lúc vệt đi qua;
     * - nút PLAY loé trong hình nút (rpPlayGleam: mảnh setTextureRect của chính ảnh nút, cách Spades anh duyệt) + nảy nhẹ.
     * Cắt vệt bằng ClippingNode stencil chữ nhật vẽ MỘT lần (chữ nhật thẳng trục: không răng cưa). Chỉ banner giữa chạy
     * (rpShineMid -> rpShine); đứng yên thì mọi thứ ẩn / về chỗ.
     */
    rpMakeFeatBanner: function (game) {
        var K = RP.K, S9 = K.S9, w = this.RP_CAR_W, h = this.RP_CAR_H, b = this.RP_CAR_BAND;
        var iw = w - 2 * b, ih = h - 2 * b, i;
        var node = new cc.Node();
        node.setPositionY(this.rpCar.cy);

        var glow = RP.s9(S9.glow, w + 96, h + 96);       // bóng rộng: thẻ tách khỏi tranh
        glow.setColor(RP.D.SHADOW);
        glow.setPosition(0, -10);
        node.addChild(glow, 0);

        var art = new cc.Sprite(RP.seasonFile(game.banner)), as = art.getContentSize();
        art.setScale(iw / as.width, ih / as.height);
        node.addChild(art, 1);

        // Panel tải + đám mây như ô lưới: buildDownloadPanel của bản ngang trên node cỡ ảnh bìa 290 x 217 phóng theo chiều
        // cao lòng banner; tấm che vuông phủ kín cả lòng (khung kem che góc). rpPaintCarDownloads tô theo getDownloadState.
        var host = new cc.Node(), hs = ih / 217;
        host.setContentSize(cc.size(290, 217));
        host.setAnchorPoint(0.5, 0.5);
        host.setScale(hs);
        node.addChild(host, 4);
        var dl = { icon: host };
        this.buildDownloadPanel(dl);
        var sq = new cc.LayerColor(cc.color(0, 0, 0, 205), iw / hs, ih / hs);
        dl.panel.getChildren()[0].setVisible(false);
        sq.setPosition(-iw / hs / 2, -ih / hs / 2);
        dl.panel.addChild(sq, -1);
        var foff = RP.D.DL_BADGE_IN + RP.D.DL_BADGE_D / 2;
        dl.cloud = RP.dlBadge();
        dl.cloud.setPosition(iw / 2 - foff, ih / 2 - foff);
        dl.cloud.setVisible(false);
        node.addChild(dl.cloud, 6);
        node.rpDl = dl;

        // Hai vệt sáng trong một node xoay (cascade opacity: mờ vào / ra cả cụm).
        var st = new cc.DrawNode(), white = cc.color(255, 255, 255, 255);
        st.drawPoly([cc.p(-iw / 2, -ih / 2), cc.p(iw / 2, -ih / 2), cc.p(iw / 2, ih / 2), cc.p(-iw / 2, ih / 2)],
                    white, 0, white);
        var clip = new cc.ClippingNode(st);
        node.addChild(clip, 3);
        var tilt = this.RP_FEAT_TILT * Math.PI / 180, sl = Math.tan(tilt), bandH = ih / Math.cos(tilt) + 80;
        var band = new cc.Node();
        band.setCascadeOpacityEnabled(true);
        band.setRotation(this.RP_FEAT_TILT);
        var gap = this.RP_FEAT_THIN_GAP * Math.cos(tilt);      // khoảng cách ngang -> vuông góc trục vệt
        // [lệch, bề ngang, blend nguồn, blend đích, opacity]: nhân sáng 0,85 + screen 0,14; vệt mảnh nhân sáng 1 + screen 0,12
        var lit = [[0, this.RP_FEAT_MAIN_W, cc.DST_COLOR, cc.ONE, 217], [0, this.RP_FEAT_MAIN_W, cc.ONE, cc.ONE_MINUS_SRC_COLOR, 36],
                   [-gap, this.RP_FEAT_THIN_W, cc.DST_COLOR, cc.ONE, 255], [-gap, this.RP_FEAT_THIN_W, cc.ONE, cc.ONE_MINUS_SRC_COLOR, 31]];
        for (i = 0; i < lit.length; i++) {
            var lsp = new cc.Sprite(K.SHINE), bs = lsp.getContentSize();
            lsp.setScale(lit[i][1] / bs.width, bandH / bs.height);
            lsp.setBlendFunc(lit[i][2], lit[i][3]);
            lsp.setOpacity(lit[i][4]);
            lsp.setPositionX(lit[i][0]);
            band.addChild(lsp);
        }
        // Hành trình theo vị trí ngang của trục vệt chính ở giữa chiều cao (pos, gốc mép trái lòng banner): từ khi vệt
        // chính còn ngoài mép trái tới khi cả vệt mảnh đã qua mép phải.
        var span0 = -this.RP_FEAT_MAIN_W / 2 - ih / 2 * sl - 10;
        var span1 = iw + this.RP_FEAT_MAIN_W / 2 + ih / 2 * sl + this.RP_FEAT_THIN_GAP + 20;
        band.rpX0 = -iw / 2 + span0;
        band.rpX1 = -iw / 2 + span1;
        band.rpT = this.RP_FEAT_SWEEP;
        band.rpFadeK = 0.15;
        band.setPosition(band.rpX0, 0);
        band.setOpacity(0);
        clip.addChild(band);
        node.rpShineBand = band;
        var T = this.RP_FEAT_SWEEP;
        // Lúc trục vệt chính đi qua điểm (gx, gy) — đv lòng banner, gốc trái trên (easeSineInOut ngược).
        var passAt = function (gx, gy) {
            var u = (gx + (gy - ih / 2) * sl - span0) / (span1 - span0);
            u = Math.max(0, Math.min(1, u));
            return T * Math.acos(1 - 2 * u) / Math.PI;
        };

        node.addChild(RP.s9(S9.dFrame, w, h), 6);

        // Sao loé trên logo.
        node.rpGlints = [];
        var gl = RP.seasonGlint(game);
        for (i = 0; i < gl.length; i++) {
            var g = new cc.Sprite(K.SPARKLE), gt = g.getTexture();
            g.setBlendFunc((gt && gt.hasPremultipliedAlpha && gt.hasPremultipliedAlpha()) ? cc.ONE : cc.SRC_ALPHA, cc.ONE);
            g.setColor(cc.color(255, 246, 222));
            g.setPosition(-iw / 2 + gl[i][0], ih / 2 - gl[i][1]);
            g.setScale(0.01);
            g.setVisible(false);
            g.rpAt = passAt(gl[i][0], gl[i][1]);
            node.addChild(g, 7);
            node.rpGlints.push(g);
        }

        // Nút PLAY màu tab góc phải dưới.
        var play = this.rpPlayButton(this.RP_FEAT_PLAY_H);
        var px = iw / 2 - this.RP_FEAT_PLAY_DX - play.rpW / 2, py = -ih / 2 + this.RP_FEAT_PLAY_DY + this.RP_FEAT_PLAY_H / 2;
        play.setPosition(px, py);
        play.rpAt = passAt(px + iw / 2, ih / 2 - py);
        // DƯỚI lớp phủ tải (host z 4; anh 09/11 "khi feature download thì nút play phải bên dưới nền download"), trên ảnh +
        // vệt kính (z 3, thêm sau nên đè lên vệt).
        node.addChild(play, 3);
        node.rpPlay = play;
        node.rpFeat = true;
        return node;
    },

    /**
     * Vệt sáng TRONG hình nút PLAY (cách Spades fx.shine anh duyệt 06/11): 12 hàng x 7 cột mảnh setTextureRect của chính
     * ảnh nút, cộng sáng, mờ theo chuông -> chỉ sáng lên phần nút (alpha ảnh), không loé ra ngoài viền. Mảnh là con của
     * ảnh nút (toạ độ px ảnh) nên nảy theo nút. Chạy một lượt rồi tự gỡ.
     */
    rpPlayGleam: function (play) {
        var sp = play && play.rpImg;
        if (!sp || !play.rpFile) return;
        var cs = sp.getContentSize(), TW = cs.width, TH = cs.height;
        if (!(TW > 0 && TH > 0)) return;
        var N = 12, bw = TH * 0.48, sl = Math.tan(24 * Math.PI / 180), t = 0.6, op = 210;
        var PROF = [0.12, 0.35, 0.7, 1, 0.7, 0.35, 0.12], C = PROF.length, cw = bw / C;
        var rh = TH / N, x0 = -bw / 2 - TH * sl, dx = TW + bw + TH * sl, i, c;
        var host = new cc.Node(), cells = [], tex = sp.getTexture();
        var src = (tex && tex.hasPremultipliedAlpha && tex.hasPremultipliedAlpha()) ? cc.ONE : cc.SRC_ALPHA;
        sp.addChild(host, 1);
        for (i = 0; i < N; i++) {
            for (c = 0; c < C; c++) {
                var cp = new cc.Sprite(play.rpFile);
                cp.setBlendFunc(src, cc.ONE);
                cp.setColor(cc.color(255, 246, 222));
                cp.setOpacity(Math.round(op * PROF[c]));
                cp.setVisible(false);
                host.addChild(cp);
                cells.push(cp);
            }
        }
        var put = function (e) {
            var bx = x0 + dx * e, n = 0;
            for (var r = 0; r < N; r++) {
                var xs = bx + (r + 0.5) * rh * sl;
                for (var q = 0; q < C; q++, n++) {
                    var p = cells[n], xl = Math.max(0, xs + (q - C / 2) * cw), xr = Math.min(TW, xs + (q + 1 - C / 2) * cw);
                    if (xr - xl < 0.05) { p.setVisible(false); continue; }
                    p.setTextureRect(cc.rect(xl, TH - (r + 1) * rh, xr - xl, rh));
                    p.setPosition((xl + xr) / 2, r * rh + rh / 2);
                    p.setVisible(true);
                }
            }
        };
        var tt = 0, done = false;
        host.schedule(function (dt) {
            if (done) return;
            tt += dt;
            var u = Math.min(1, tt / t);
            put((1 - Math.cos(Math.PI * u)) / 2);
            if (u >= 1) {
                done = true;
                host.unscheduleAllCallbacks();
                host.runAction(cc.sequence(cc.delayTime(0.02), cc.removeSelf()));
            }
        }, 0);
    },

    /**
     * Ánh kính chỉ chạy ở banner GIỮA: banner giữa đổi thì banner cũ đứng yên, banner mới quét sau RP_SHINE_DELAY.
     * `force`: chạy lại cả khi banner giữa không đổi (onEnter — replaceScene dọn hết action của cây menu).
     */
    rpShineMid: function (force) {
        var car = this.rpCar;
        if (!car) return;
        var idx = car.cards.length ? this.rpCarIndex() : -1;
        if (idx === car.shineIdx && !force) return;
        car.shineIdx = idx;
        for (var i = 0; i < car.cards.length; i++) this.rpShine(car.cards[i], i === idx);
    },

    rpShine: function (card, on) {
        var band = card.rpShineBand;
        if (!band) return;
        band.stopAllActions();
        band.setPosition(band.rpX0, 0);
        band.setOpacity(0);
        if (card.rpFeat) this.rpFeatFx(card, on);
        if (!on) return;
        // RepeatForever ở NGOÀI CÙNG (memory cc-repeatforever-ngoai-cung). Mờ dần vào / ra trong lúc quét (cả dải là một
        // node cascade opacity: các lớp hoà giữ đúng tỉ lệ). Banner feature: thời lượng / độ mờ riêng (rpT, rpFadeK).
        var P = this.RP_SHINE_PERIOD, T = band.rpT || this.RP_SHINE_TIME, D = this.RP_SHINE_DELAY, f = band.rpFadeK || 0.25;
        band.runAction(cc.repeatForever(cc.sequence(cc.delayTime(D),
            cc.spawn(cc.moveTo(T, band.rpX1, 0).easing(cc.easeSineInOut()),
                     cc.sequence(cc.fadeTo(T * f, 255), cc.delayTime(T * (1 - 2 * f)), cc.fadeTo(T * f, 0))),
            cc.place(band.rpX0, 0), cc.delayTime(P - D - T))));
    },

    /**
     * Sao loé trên logo + nút PLAY (loé trong hình nút rồi nảy nhẹ) của banner feature, cùng chu kỳ với vệt sáng nên luôn
     * khớp lúc vệt đi qua (rpAt). Mọi chuỗi đều RepeatForever ngoài cùng.
     */
    rpFeatFx: function (card, on) {
        var self = this, P = this.RP_SHINE_PERIOD, D = this.RP_SHINE_DELAY, gs = this.RP_FEAT_GLINT, i;
        for (i = 0; i < card.rpGlints.length; i++) {
            var g = card.rpGlints[i];
            g.stopAllActions();
            g.setScale(0.01);
            g.setRotation(0);
            g.setVisible(false);
            if (!on) continue;
            g.runAction(cc.repeatForever(cc.sequence(cc.delayTime(D + g.rpAt), cc.show(),
                cc.spawn(cc.sequence(cc.scaleTo(0.14, gs).easing(cc.easeSineOut()), cc.scaleTo(0.32, 0.01).easing(cc.easeSineIn())),
                         cc.rotateBy(0.46, 75)),
                cc.hide(), cc.delayTime(Math.max(0.05, P - D - g.rpAt - 0.46)))));
        }
        var play = card.rpPlay, img = play && play.rpImg;
        if (!img) return;
        play.stopAllActions();
        img.stopAllActions();
        img.setScale(play.rpBaseScale);
        if (!on) return;
        var s0 = play.rpBaseScale, t0 = Math.max(0, D + play.rpAt - 0.12);
        play.runAction(cc.repeatForever(cc.sequence(cc.delayTime(t0), cc.callFunc(function () { self.rpPlayGleam(play); }),
            cc.delayTime(P - t0))));
        img.runAction(cc.repeatForever(cc.sequence(cc.delayTime(D + play.rpAt),
            cc.scaleTo(0.16, s0 * 1.07).easing(cc.easeSineOut()), cc.scaleTo(0.29, s0).easing(cc.easeSineInOut()),
            cc.delayTime(Math.max(0.05, P - D - play.rpAt - 0.45)))));
    },

    /**
     * Nút PLAY (chỉ để nhìn: chạm cả banner là mở game), gốc = tâm nút: ảnh kẹo màu tab rp_play_<tab>.webp đã có chữ (anh
     * 06/11 "nút play nhờ codex vẽ 1 button đẹp và wow hơn" rồi "nhiều nút play ... có màu theo màu tab"), cao `h` đv
     * (mặc định RP_PLAY_H). .rpW = bề ngang; .rpImg / .rpFile / .rpH để rpPaintTabArt đổi màu khi đổi tab.
     */
    rpPlayButton: function (h) {
        h = h || this.RP_PLAY_H;
        var node = new cc.Node(), f = this.rpTabArt("play"), sp = new cc.Sprite(f);
        sp.setScale(h / sp.getContentSize().height);
        node.addChild(sp, 0);
        node.rpImg = sp;
        node.rpFile = f;
        node.rpH = h;
        node.rpW = sp.getContentSize().width * sp.getScale();
        node.rpBaseScale = sp.getScale();
        return node;
    },

    rpBuildDots: function () {
        var car = this.rpCar, n = car.list.length, step = 44;   // mẫu D: chấm to, thưa
        car.dots.removeAllChildren();
        car.dotSprites = [];
        car.dotIdx = -1;
        for (var i = 0; i < n; i++) {
            var d = new cc.Sprite(RP.K.DOT);
            d.setScale(15 / 48);
            d.setColor(RP.D.DOT_OFF);
            d.setPosition((i - (n - 1) / 2) * step, 0);
            car.dots.addChild(d);
            car.dotSprites.push(d);
        }
    },

    rpPaintDots: function (idx) {
        var car = this.rpCar;
        car.dotIdx = idx;
        for (var i = 0; i < car.dotSprites.length; i++) {
            var on = (i === idx);
            car.dotSprites[i].setColor(on ? RP.D.DOT_ON : RP.D.DOT_OFF);
            car.dotSprites[i].setScale((on ? 17 : 15) / 48);
        }
    },

    /** Banner đang ở giữa (0..n-1). */
    rpCarIndex: function () {
        var car = this.rpCar, n = car ? car.list.length : 0;
        return n ? ((Math.round(car.pos) % n) + n) % n : 0;
    },

    /**
     * Đặt banner theo car.pos (số thực: 2,4 = đang ở giữa banner 2 và 3). Vòng tròn: banner cách giữa quá nửa vòng
     * thì vòng sang phía bên kia. Banner hai bên thu RP_CAR_SIDE; banner giữa nằm trên.
     */
    rpCarPlace: function () {
        var car = this.rpCar, n = car ? car.cards.length : 0;
        if (!n) return;
        var W = cc.winSize.width, side = 1 - this.RP_CAR_SIDE;
        for (var i = 0; i < n; i++) {
            var c = car.cards[i];
            var rel = ((i - car.pos) % n + n) % n;
            if (rel > n / 2) rel -= n;
            var a = Math.abs(rel), vis = a < 1.7;
            if (c.isVisible() !== vis) c.setVisible(vis);
            if (!vis) continue;
            c.setPositionX(W / 2 + rel * this.RP_CAR_PITCH);
            var sc = 1 - side * Math.min(1, a);
            c.setScale(c.rpPressed ? sc * 0.97 : sc);
            var z = a < 0.5 ? 3 : (a < 1.2 ? 2 : 1);
            if (c.rpZ !== z) {
                c.rpZ = z;
                c.setLocalZOrder(z);
            }
        }
        var idx = this.rpCarIndex();
        if (idx !== car.dotIdx) this.rpPaintDots(idx);
        this.rpShineMid(false);
    },

    /** Nhịp mỗi khung (schedule ở onEnter): chạy cú lướt đang dở, hoặc tự lướt sau RP_CAR_AUTO_MS đứng yên. */
    rpCarTick: function (dt) {
        if (RP.blurPump()) this.rpFillBannerBgs();
        this.rpFoldTick(dt);
        var car = this.rpCar;
        if (!car || !this.rpCarOn || car.list.length < this.RP_CAR_MIN) return;
        var A = car.anim;
        if (A) {
            A.t += dt;
            var k = Math.min(1, A.t / A.T), e = 1 - Math.pow(1 - k, 3);
            car.pos = A.from + (A.to - A.from) * e;
            if (k >= 1) {
                var n = car.list.length;
                car.pos = ((Math.round(A.to) % n) + n) % n;
                car.anim = null;
                car.lastTouch = Date.now();
            }
            this.rpCarPlace();
            return;
        }
        if (car.drag || this.tabSliding) return;
        if (this.rpFoldE > 0) {         // đang thu (cuộn lưới): đứng yên, hiện lại thì đếm lại từ đầu
            car.lastTouch = Date.now();
            return;
        }
        if (Date.now() - car.lastTouch < this.RP_CAR_AUTO_MS) return;
        // Banner giữa đang hiện panel tải: đứng yên cho người chơi xem tiến độ, tải xong mới đếm lại 4 s.
        var mid = car.cards[this.rpCarIndex()];
        if (mid && mid.rpDl && mid.rpDl.panel.isVisible()) {
            car.lastTouch = Date.now();
            return;
        }
        this.rpCarGo(Math.round(car.pos) + 1);
    },

    rpCarGo: function (target) {
        var car = this.rpCar;
        car.anim = { from: car.pos, to: target, t: 0, T: this.RP_CAR_ANIM };
    },

    /** Bi mũi tên lún xuống + tối đi khi ấn (anh 22/10: bấm mũi tên không thấy phản ứng); rpCarUnpress nhả ra. */
    rpPressArrow: function (arrow) {
        var car = this.rpCar;
        if (car.pressedArrow && car.pressedArrow !== arrow) this.rpReleaseArrow();
        car.pressedArrow = arrow;
        arrow.stopAllActions();
        arrow.runAction(cc.scaleTo(0.06, 0.86));
        arrow.ball.setColor(cc.color(222, 214, 222));
    },

    rpReleaseArrow: function () {
        var car = this.rpCar, arrow = car && car.pressedArrow;
        if (!arrow) return;
        car.pressedArrow = null;
        arrow.stopAllActions();
        arrow.runAction(cc.scaleTo(0.22, 1).easing(cc.easeBackOut()));
        arrow.ball.setColor(cc.color(255, 255, 255));
    },

    rpCarUnpress: function () {
        var car = this.rpCar;
        if (!car) return;
        this.rpReleaseArrow();
        for (var i = 0; i < car.cards.length; i++) car.cards[i].rpPressed = false;
        this.rpCarPlace();
    },

    /**
     * Vuốt ngang = lướt (vuốt nhanh thì sang banner kế dù chưa qua nửa); chạm banner giữa = mở game; chạm mũi tên
     * hoặc banner bên = lướt sang bên đó. Nuốt chạm trong dải băng chuyền (không đè lên lưới nên lưới không mất gì).
     */
    rpInstallCarouselTouch: function () {
        var self = this, car = this.rpCar;
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                if (!self.rpCarOn || car.drag || self.tabSliding || !car.root.isVisible() || !self.isVisible() ||
                    self.rpFoldE > 0) {
                    return false;
                }
                var W = cc.winSize.width, p = touch.getLocation(), dy = Math.abs(p.y - car.cy);
                if (dy > self.RP_CAR_H / 2 + 12) return false;
                var ar = self.RP_CAR_ARROW / 2 + 16, hit, arrow = null;
                if (dy <= ar && Math.abs(p.x - self.RP_CAR_ARROW_X) <= ar) { hit = -1; arrow = car.arrowL; }
                else if (dy <= ar && Math.abs(p.x - (W - self.RP_CAR_ARROW_X)) <= ar) { hit = 1; arrow = car.arrowR; }
                else if (Math.abs(p.x - W / 2) <= self.RP_CAR_W / 2) hit = 0;
                else hit = (p.x < W / 2) ? -1 : 1;
                if (arrow) self.rpPressArrow(arrow);
                car.anim = null;   // chạm giữa lúc đang lướt: dừng ngay tại chỗ
                car.drag = { id: touch.getID(), x0: p.x, y0: p.y, pos0: car.pos, hit: hit, moved: false, vert: false,
                             xs: [p.x], ts: [Date.now()] };
                if (hit === 0) {
                    var c = car.cards[self.rpCarIndex()];
                    if (c) c.rpPressed = true;
                }
                self.rpCarPlace();
                car.lastTouch = Date.now();
                return true;
            },
            onTouchMoved: function (touch) {
                var d = car.drag;
                if (!d || touch.getID() !== d.id) return;
                var p = touch.getLocation(), x = p.x, dx = x - d.x0, dy = p.y - d.y0;
                // Vuốt dọc trên banner (cuộn lưới, kéo khu YML về) không phải chạm: nhả ra không mở game (soát máy 09/11:
                // vuốt dọc từ banner giữa mở luôn game).
                if (!d.moved && !d.vert && Math.abs(dy) > 24 && Math.abs(dy) > Math.abs(dx)) {
                    d.vert = true;
                    self.rpCarUnpress();
                }
                if (!d.moved && !d.vert && Math.abs(dx) > 14) {
                    d.moved = true;
                    self.rpCarUnpress();
                }
                if (d.moved) {
                    car.pos = d.pos0 - dx / self.RP_CAR_PITCH;
                    self.rpCarPlace();
                }
                d.xs.push(x);
                d.ts.push(Date.now());
                if (d.xs.length > 8) {
                    d.xs.shift();
                    d.ts.shift();
                }
                car.lastTouch = Date.now();
            },
            onTouchEnded: function (touch) {
                var d = car.drag;
                if (!d || touch.getID() !== d.id) return;
                car.drag = null;
                self.rpCarUnpress();
                car.lastTouch = Date.now();
                if (d.moved) {
                    // Vận tốc ngón tay trên ~100 ms cuối (đơn vị / ms).
                    var n = d.xs.length, k = n - 1, now = d.ts[n - 1];
                    while (k > 0 && now - d.ts[k - 1] <= 100) k--;
                    var span = now - d.ts[k], v = span > 0 ? (d.xs[n - 1] - d.xs[k]) / span : 0;
                    var target = Math.round(car.pos), start = Math.round(d.pos0);
                    if (target === start && Math.abs(v) > 0.3) target = start + (v < 0 ? 1 : -1);
                    self.rpCarGo(target);
                    return;
                }
                if (d.vert) return;
                if (d.hit === 0) self.rpCarOpen();
                else self.rpCarGo(Math.round(car.pos) + d.hit);
            },
            onTouchCancelled: function (touch) {
                var d = car.drag;
                if (!d || touch.getID() !== d.id) return;
                car.drag = null;
                self.rpCarUnpress();
                self.rpCarGo(Math.round(car.pos));
            }
        }), car.root);
    },

    /**
     * Mở game của banner giữa: tra lại chỉ số trong gameList THEO KHOÁ (object có thể đã được chép lại) rồi đi đúng
     * đường của ô lưới (openGameAt: ghi "đã chơi", đếm lượt, tải, quảng cáo...).
     */
    rpCarOpen: function () {
        var car = this.rpCar, game = car.list[this.rpCarIndex()];
        if (!game) return;
        var key = this.gameKeyOf(game);
        for (var i = 0; i < this.gameList.length; i++) {
            if (this.gameKeyOf(this.gameList[i]) === key) {
                Analytics.logEvent("featured_open", "count");
                this.openGameAt(i);
                return;
            }
        }
    },

    /**
     * Bảng game trượt kiểu pageview khi đổi tab (hàm cha); banner, mũi tên, chấm trượt cùng nhịp. Bộ game mới đổ vào
     * đúng lúc cả hai đang khuất (applySystemFilter trong callFunc của hàm cha).
     */
    slideTableGames: function (dir) {
        this._super(dir);
        var car = this.rpCar;
        if (!car) return;
        var W = cc.winSize.width, T = this.TAB_SLIDE_TIME, slider = car.slider;
        car.anim = null;
        car.drag = null;
        this.rpCarUnpress();
        slider.stopActionByTag(this.RP_CAR_SLIDE_TAG);
        var act = cc.sequence(
            cc.moveTo(T, cc.p(dir * W, 0)),
            cc.callFunc(function () { slider.setPositionX(-dir * W); }),
            cc.moveTo(T, cc.p(0, 0)),
            cc.callFunc(function () { car.lastTouch = Date.now(); }));
        act.setTag(this.RP_CAR_SLIDE_TAG);
        slider.runAction(act);
    },

    /** Nhánh không đi qua bộ lọc tab (lưới pixel lúc chưa mở khoá / màn review, màn SEARCH). */
    refreshTabs: function () {
        var keep = this.rpScrollSnap();     // từ game về menu: giữ chỗ đang đứng (rpScrollSnap)
        this.rpCarFromFilter = false;
        this._super();
        // Lưới pixel (màn review không tab review, hoặc lúc chưa mở khoá) không đi qua bộ lọc tab nhưng vẫn có băng chuyền
        // (anh 29/10: "Gui review thì vẫn phải có you might like"), chọn từ chính lưới đó: game pixel vẽ icon 8-bit làm
        // ảnh bìa (rpCoverPainter). Màn SEARCH lưới rỗng nên băng chuyền tự ẩn.
        if (!this.rpCarFromFilter) this.rpSetFeatured(this.rpPickFeatured());
        this.rpScrollRestore(keep);
        this.rpSyncArtMode();      // vào / ra màn SEARCH (processSearchGames bật nút trước khi gọi tới đây)
    },

    /* == Dải tab ============================================================ */

    /**
     * Thay initSystemTabs bản ngang (các ô tab rời + listener chạm tự viết). Ở đây dải tab
     * là MỘT ccui.ScrollView ngang: tab là ccui.Layout bấm được, kéo thì ScrollView tự huỷ
     * cú bấm của tab và cuộn. Số tab ít (<= RP_TAB_MAX_FIT) thì lòng cuộn bằng đúng bề
     * ngang màn nên không cuộn được — cùng một cây node cho cả hai trường hợp.
     *
     * Kẹo 22/10: mỗi tab một viên kẹo màu riêng như demo (rp_pill_<id>.png), icon tay cầm 3D (rp_tab_<id>.png) bên
     * trái, chữ trắng bên phải; tab đang chọn có quầng trắng, nhô lên. Không có nền dải: viên nằm thẳng trên nền.
     */
    initSystemTabs: function () {
        this.systemTabs = [];
        this.tabBarInset = false;

        var available = [];
        for (var a = 0; a < EmulatorSystems.length; a++) {
            var sys = EmulatorSystems[a];
            var ok = (sys.native === false) || NativeUtils.isSystemAvailable(sys.id);
            if (ok && sys.when && !sys.when()) ok = false;   // MY GAMES: chi khi co cau thu vien (MyGames.available)
            if (ok) available.push(sys);
        }

        var W = cc.winSize.width, h = this.TAB_BAR_HEIGHT, K = RP.K;
        var self = this;

        var bar = new cc.Node();
        bar.setLocalZOrder(10);
        this.addChild(bar);
        this.rpBar = bar;

        var sv = new ccui.ScrollView();
        sv.setDirection(ccui.ScrollView.DIR_HORIZONTAL);
        sv.setContentSize(cc.size(W, h));
        sv.setInnerContainerSize(cc.size(W, h));
        sv.setBounceEnabled(false);
        if (sv.setScrollBarEnabled) sv.setScrollBarEnabled(false);
        // Thanh rộng đúng bề ngang màn: phần lòng cuộn thò ra ngoài là ra ngoài màn,
        // khỏi cắt. Tắt hẳn để tránh hai bẫy cắt của ccui.Layout (stencil 1 bit; khung
        // scissor chỉ tính lại khi node cha di chuyển).
        sv.setClippingEnabled(false);
        sv.setPosition(0, 0);
        sv.addEventListener(function (sender, type) { self.rpOnTabScroll(type); });
        bar.addChild(sv, 2);
        this.rpTabScroll = sv;

        this.rpEdgeL = this.rpBuildEdge(false);
        bar.addChild(this.rpEdgeL, 3);
        this.rpEdgeR = this.rpBuildEdge(true);
        bar.addChild(this.rpEdgeR, 3);
        this.rpPaintEdges();

        for (var i = 0; i < available.length; i++) {
            (function (system, index) {
                var tab = new ccui.Layout();
                tab.setAnchorPoint(0, 0);
                tab.setContentSize(cc.size(W / Math.max(1, available.length), h));
                tab.setTouchEnabled(true);
                tab.systemId = system.id;
                tab.systemTitle = system.title || (system.label + " GAMES");
                tab.reviewOnly = !!system.reviewOnly;
                tab.tabIndex = index;
                tab.visibleNow = false;
                tab.systemAvailable = true;

                // Cỡ thật đặt ở rpLayoutTab (bề ngang tab tuỳ số tab đang hiện).
                tab.pill = new cc.Node();
                tab.addChild(tab.pill, 0);
                // Dải tab luôn ẩn từ khi có thanh thể loại (updateSystemTabsVisual): tab giữ cây node + trạng thái cho
                // logic chọn tab, viên / vòng / icon là node trống — ảnh kẹo đã gỡ 10/11 (dung lượng portal).
                tab.halo = new cc.Node();
                tab.halo.setVisible(false);
                tab.pill.addChild(tab.halo, 0);
                tab.face = new cc.Node();
                tab.pill.addChild(tab.face, 1);
                tab.icon = new cc.Node();
                tab.iconRaw = tab.icon.getContentSize();
                tab.pill.addChild(tab.icon, 2);
                tab.label = self.rpText(system.label, self.RP_TAB_LABEL_SIZE, RP.WHITE);
                tab.label.enableShadow(cc.color(40, 10, 40, 110), cc.size(0, -3), 0);   // bóng đậm như chữ tab demo
                tab.label.setAnchorPoint(0, 0.5);
                tab.labelRawW = tab.label.getContentSize().width;
                tab.pill.addChild(tab.label, 2);

                tab.addTouchEventListener(function (sender, type) { self.rpNoteTabTouch(type); });
                tab.addClickEventListener(function () { self.rpOnTabTap(tab); });
                sv.addChild(tab);
                self.systemTabs.push(tab);
            })(available[i], i);
        }

        var hasCurrent = false;
        for (var j = 0; j < this.systemTabs.length; j++) {
            if (this.systemTabs[j].systemId === this.currentSystem) { hasCurrent = true; break; }
        }
        if (!hasCurrent && this.systemTabs.length > 0) {
            this.currentSystem = this.systemTabs[0].systemId;
        }

        this.rpBuildCatBar();
        this.refreshTabs();
    },

    /**
     * Mép dải tab (dải luôn ẩn, xem initSystemTabs): node trống giữ rpFade / rpArrow cho rpPaintEdges / rpSetEdge. Bản
     * kẹo là dải mờ rp_fade_w + mũi tên rp_chev (đã gỡ 10/11).
     */
    rpBuildEdge: function (right) {
        var node = new cc.Node();
        node.rpFade = new cc.Node();
        node.rpArrow = new cc.Node();
        node.addChild(node.rpFade);
        node.addChild(node.rpArrow);
        node.rpOn = false;
        return node;
    },

    /** Dải mờ hai mép lấy màu nền ở giữa dải tab (đổi theo tab cùng nền). */
    rpPaintEdges: function () {
        if (!this.rpBgCols) return;
        var c = RP.candyBgAt(this.rpBgCols, this.TAB_BAR_HEIGHT / 2, cc.winSize.height,
                             this.RP_BG_STOP1, this.RP_BG_STOP2);
        if (this.rpEdgeL) this.rpEdgeL.rpFade.setColor(c);
        if (this.rpEdgeR) this.rpEdgeR.rpFade.setColor(c);
    },

    rpSetEdge: function (edge, on) {
        if (!edge || edge.rpOn === on) return;
        edge.rpOn = on;
        edge.rpFade.stopAllActions();
        edge.rpArrow.stopAllActions();
        edge.rpFade.runAction(cc.fadeTo(0.15, on ? 255 : 0));
        edge.rpArrow.runAction(cc.fadeTo(0.15, on ? this.RP_ARROW_OPACITY : 0));
    },

    /** Mép nào còn tab khuất thì hiện mũi tên mép đó. */
    rpUpdateEdges: function () {
        var sv = this.rpTabScroll;
        if (!sv) return;
        var on = this.rpTabScrollable && this.rpBar && this.rpBar.isVisible();
        var x = sv.getInnerContainer().getPositionX();
        var minX = sv.getContentSize().width - sv.getInnerContainerSize().width;
        this.rpSetEdge(this.rpEdgeL, !!on && x < -2);
        this.rpSetEdge(this.rpEdgeR, !!on && x > minX + 2);
    },

    /** Xếp tab đang hiện (`vis`, đúng thứ tự). <= 6 tab: chia đều; nhiều hơn: tab rộng W/6,5, cuộn. */
    layoutSystemTabs: function (vis) {
        var n = vis.length, sv = this.rpTabScroll;
        if (n === 0 || !sv) return;
        var W = cc.winSize.width, h = this.TAB_BAR_HEIGHT;
        var scroll = n > this.RP_TAB_MAX_FIT;
        // 6,5 ô trên một màn: ô thứ bảy lộ đúng một nửa — nhìn là biết còn nữa.
        var tabW = scroll ? Math.floor(W / (this.RP_TAB_MAX_FIT + 0.5)) : W / n;
        this.rpTabW = tabW;
        this.rpTabScrollable = scroll;
        // setInnerContainerSize kéo lòng cuộn về mép trái mỗi lần gọi (UIScrollView.cpp),
        // kể cả khi cỡ không đổi. refreshTabs chạy mỗi lần từ game về menu, nên đánh dấu
        // để updateSystemTabsVisual đưa tab đang chọn vào lại giữa thanh.
        sv.setInnerContainerSize(cc.size(Math.max(W, tabW * n), h));
        sv.setBounceEnabled(scroll);
        this.rpNeedRecenter = scroll;
        for (var k = 0; k < n; k++) {
            var tab = this.findSystemTab(vis[k]);
            if (!tab) continue;
            tab.tabIndex = k;
            tab.setContentSize(cc.size(tabW, h));
            tab.setPosition(k * tabW, 0);
            this.rpLayoutTab(tab, tabW, h);
        }
        if (!scroll) sv.jumpToPercentHorizontal(0);
        this.rpUpdateEdges();
    },

    rpLayoutTab: function (tab, tabW, h) {
        var pw = Math.min(tabW - 8, 200), ph = this.RP_PILL_H;
        // Ảnh 2x (RP.s9 k = 2): cỡ đặt gấp đôi. Chiều cao đúng bằng ảnh — viên không kéo dọc.
        tab.face.setContentSize(cc.size(pw * 2, ph * 2));
        tab.halo.setContentSize(cc.size((pw + 24) * 2, (ph + 24) * 2));
        tab.pill.setPosition(tabW / 2, this.RP_PILL_Y);

        // Icon trái (đúng cỡ demo), chữ phải, cả cụm canh giữa viên; chữ dài (GENESIS, CARDS) bóp ngang thêm như demo.
        var raw = tab.iconRaw, is = this.RP_TAB_ICON_SCALE;
        tab.icon.setScale(is);
        var iw = raw.width * is, gap = 8, room = pw - 18;
        var lw = tab.labelRawW, ls = this.RP_TAB_LABEL_SX;
        if (iw + gap + lw * ls > room && lw > 0) ls = Math.max(0.6, (room - iw - gap) / lw);
        tab.label.setScaleX(ls);
        tab.label.setScaleY(1);
        var x0 = -(iw + gap + lw * ls) / 2;
        tab.icon.setPosition(x0 + iw / 2, 3);    // +3: môi đáy viên kẹo 5
        tab.label.setPosition(x0 + iw + gap, 3);
    },

    updateSystemTabsVisual: function () {
        this.rpApplyTheme();
        var shown = 0, i;
        for (i = 0; i < this.systemTabs.length; i++) if (this.systemTabs[i].visibleNow) shown++;
        // Dải tab thay bằng thanh nút thể loại: dải luôn ẩn; thanh hiện khi còn từ MỘT nhóm (anh 09/11 "ẩn 2 tab thì tab
        // còn lại chiếm cả dải (không ẩn như trước kia)"; trước đó ẩn khi chỉ còn một tab).
        var barOn = shown >= 1 && this.rpCatGroups().length >= 1;
        this.applyTabBarInset(barOn);
        if (this.rpBar) this.rpBar.setVisible(false);
        this.rpPaintCatBar(barOn);
        for (i = 0; i < this.systemTabs.length; i++) {
            var tab = this.systemTabs[i];
            tab.setVisible(barOn && tab.visibleNow && tab.systemAvailable !== false);
            this.paintSystemTab(tab, tab.systemId === this.currentSystem);
        }
        if (this.rpNeedRecenter) {
            this.rpNeedRecenter = false;
            // Lần đầu mở menu thì onEnter lo cú trượt từ mép trái vào; các lần sau
            // nhảy thẳng, không cho thấy thanh giật về đầu rồi trượt lại.
            if (this.rpEnteredOnce && !this.rpAutoScrolling) this.rpCenterActive(false);
        }
        this.rpUpdateEdges();
        this.updateTitle();
    },

    /** Tab đang chọn: quầng trắng, to hơn, nhô lên 3 — như viên CASUAL của demo. */
    paintSystemTab: function (tab, active) {
        if (!tab.pill) return;
        tab.halo.setVisible(active);
        tab.pill.setScale(active ? 1.04 : 0.96);
        tab.pill.setPositionY(this.RP_PILL_Y + (active ? 3 : 0));
    },

    /* -- thanh thể loại (dock kính D) + danh sách chọn hệ máy ----------------- */

    /**
     * Khối 9-slice của bộ dock theo thông số `s` (RP.D.TB.<khối>, tools/rp_tb_assets.py in ra): THÂN w x h đơn vị nằm
     * giữa node trả về (node bọc, cascade độ mờ); bóng / viền dư quanh thân theo pad px của ảnh.
     */
    rpTbBox: function (s, w, h) {
        var k = s.k, p = s.pad;
        var sp = RP.s9({ file: "res/portrait/" + s.f + ".webp", cap: s.cap, k: k },
                       w + (p[0] + p[2]) / k, h + (p[1] + p[3]) / k);
        sp.setPosition((p[2] - p[0]) / 2 / k, (p[1] - p[3]) / 2 / k);
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        node.addChild(sp);
        return node;
    },

    /** Sprite TRẮNG res/portrait/rp_tb_<name>.webp (icon / chữ, tô màu bằng setColor), null khi chưa có ảnh. */
    rpTbImg: function (name) {
        var f = "res/portrait/rp_tb_" + name + ".webp";
        return jsb.fileUtils.isFileExist(f) ? new cc.Sprite(f) : null;
    },

    /** Thu sprite `sp` vừa hộp w x h đơn vị (giữ tỉ lệ). */
    rpTbFit: function (sp, w, h) {
        var s = sp.getContentSize();
        sp.setScale(Math.min(w / s.width, h / s.height));
        return sp;
    },

    /** Chữ ảnh trắng cao chữ hoa `cap` đơn vị (ảnh cắt sát chữ + 2 px trong suốt mỗi phía). */
    rpTbLabel: function (name, cap) {
        var sp = this.rpTbImg(name);
        if (sp) sp.setScale(cap / (sp.getContentSize().height - 4));
        return sp;
    },

    /**
     * Tab đang hiện chia ba nhóm theo thứ tự dải tab: RETRO (mọi hệ máy, kể cả hệ máy thêm sau này) / CASUAL (casual,
     * pixel) / CARD (cards). Nhóm rỗng bị bỏ.
     */
    rpCatGroups: function () {
        var G = [{ key: "retro", tabs: [] }, { key: "casual", tabs: [] }, { key: "cards", tabs: [] }];
        var vis = [];
        for (var i = 0; i < this.systemTabs.length; i++) {
            var t = this.systemTabs[i];
            if (t.visibleNow && t.systemAvailable !== false) vis.push(t);
        }
        vis.sort(function (a, b) { return a.tabIndex - b.tabIndex; });
        for (i = 0; i < vis.length; i++) {
            var id = vis[i].systemId;
            G[id === "cards" ? 2 : (id === "casual" || id === "pixel") ? 1 : 0].tabs.push(vis[i]);
        }
        return G.filter(function (g) { return g.tabs.length > 0; });
    },

    /**
     * Thanh dock đáy (mẫu D đã duyệt 03/12): thân kính bo tròn rp(l)_tb_bar (9-slice ngang), ô chọn rp(l)_tb_chip TRƯỢT
     * giữa các nút (rpCatSlide), mỗi nút icon trên chữ (rpLayoutCatSegs). Nút dựng lại khi bộ nhóm đổi (rpPaintCatBar).
     * Gắn vào màn (dải tab cũ luôn ẩn), z 12 — trên danh sách hệ máy.
     */
    rpBuildCatBar: function () {
        var bar = new cc.Node();
        bar.setAnchorPoint(0.5, 0.5);
        bar.setContentSize(cc.size(this.RP_CAT_W, this.RP_CAT_H));
        bar.setCascadeOpacityEnabled(true);
        bar.setVisible(false);
        this.addChild(bar, 12);
        var bg = this.rpTbBox(RP.D.TB.bar, this.RP_CAT_W, this.RP_CAT_H);
        bg.setPosition(this.RP_CAT_W / 2, this.RP_CAT_H / 2);
        bar.addChild(bg, 0);
        bar.rpSegs = [];
        bar.rpKey = null;
        bar.rpActive = null;
        bar.rpChip = null;
        this.rpCatBar = bar;
    },

    /**
     * Mặt một nút: icon (viền khi thường, đặc khi chọn — hai sprite chồng, chuyển qua độ mờ) trên chữ, nhóm RETRO có mũi
     * tên ^ sau chữ. n <= 2 nút: chữ dài "RETRO GAMES" (RP_CAT_WIDE), RP_CAT_ROW thì icon nằm trái chữ. Ảnh thiếu (nhóm
     * lạ) thì chữ TTF. Trả node `pop` (nảy khi được chọn); seg.rpTint = các phần tô màu, seg.rpIcOn / rpIcOff.
     */
    rpCatFace: function (seg, key, n) {
        var pop = new cc.Node(), self = this, row = n <= 2 && this.RP_CAT_ROW;
        pop.setCascadeOpacityEnabled(true);
        var wide = n <= 2 && this.RP_CAT_WIDE, cap = this.RP_CAT_LBL_H[n - 1];
        var lb = this.rpTbLabel((wide ? "lbw_" : "lb_") + key, cap);
        if (!lb) {
            lb = this.rpText(RP.D.CAT_NAMES[key] || key.toUpperCase(), 40, RP.WHITE);
            lb.setScale(cap / 29);
        }
        var chev = key === "retro" ? this.rpTbImg("chev") : null;
        var off = this.rpTbImg("ic_" + key), on = this.rpTbImg("ic_" + key + "_on");
        if (!off) {
            off = this.rpTbImg("ic_retro");
            on = this.rpTbImg("ic_retro_on");
        }
        var box = row ? this.RP_CAT_ICON_ROW : this.RP_CAT_ICON_BOX[n - 1];
        this.rpTbFit(off, box[0], box[1]);
        this.rpTbFit(on, box[0], box[1]);
        var lw = lb.getContentSize().width * lb.getScaleX(), cw = 0, cg = 0;
        if (chev) {
            chev.setScale(this.RP_CAT_CHEV[1] / (chev.getContentSize().height - 4));
            cw = chev.getContentSize().width * chev.getScale();
            cg = this.RP_CAT_CHEV_GAP;
        }
        var iw = Math.max(off.getContentSize().width * off.getScale(), on.getContentSize().width * on.getScale());
        var all = lw + cg + cw, ix = 0, iy = this.RP_CAT_ICON_DY, lx = -all / 2, ly = this.RP_CAT_LBL_DY;
        if (row) {
            all = iw + this.RP_CAT_ROW_GAP + lw + cg + cw;
            ix = -all / 2 + iw / 2;
            iy = 0;
            lx = -all / 2 + iw + this.RP_CAT_ROW_GAP;
            ly = 0;
        }
        off.setPosition(ix, iy);
        on.setPosition(ix, iy);
        lb.setPosition(lx + lw / 2, ly);
        pop.addChild(off);
        pop.addChild(on);
        pop.addChild(lb);
        seg.rpTint = [off, on, lb];
        if (chev) {
            chev.setPosition(lx + lw + cg + cw / 2, ly + this.RP_CAT_CHEV_DY);
            pop.addChild(chev);
            seg.rpTint.push(chev);
        }
        seg.rpIcOn = on;
        seg.rpIcOff = off;
        seg.rpPop = pop;
        self.rpCatLit(seg, false, 0, true);
        return pop;
    },

    /**
     * Tô mặt nút: `on` = đang chọn (màu CAT_ON + icon đặc, nảy nhẹ), không thì CAT_OFF + icon viền. `delay` giây chờ (đợi
     * ô chọn trượt tới), `snap` đặt ngay. Chạm dồn: dừng action tô cũ (tag RP_CAT_TAG) rồi đi tiếp từ màu đang có.
     */
    rpCatLit: function (seg, on, delay, snap) {
        var D = RP.D, col = on ? D.CAT_ON : D.CAT_OFF, t = this.RP_CAT_TINT, TAG = this.RP_CAT_TAG, i;
        var show = on ? seg.rpIcOn : seg.rpIcOff, hide = on ? seg.rpIcOff : seg.rpIcOn;
        seg.rpLit = on;
        for (i = 0; i < seg.rpTint.length; i++) {
            var p = seg.rpTint[i];
            p.stopActionByTag(TAG);
            if (snap) {
                p.setColor(col);
                continue;
            }
            var a = cc.sequence(cc.delayTime(delay), cc.tintTo(t, col.r, col.g, col.b));
            a.setTag(TAG);
            p.runAction(a);
        }
        var fades = [[show, 255], [hide, 0]];
        for (i = 0; i < 2; i++) {
            var sp = fades[i][0];
            sp.stopActionByTag(TAG + 1);
            if (snap) {
                sp.setOpacity(fades[i][1]);
                continue;
            }
            var f = cc.sequence(cc.delayTime(delay), cc.fadeTo(t, fades[i][1]));
            f.setTag(TAG + 1);
            sp.runAction(f);
        }
        var pop = seg.rpPop;
        pop.stopActionByTag(TAG + 2);
        if (snap || !on) {
            if (snap) pop.setScale(1);
            else {
                var back = cc.scaleTo(0.12, 1);
                back.setTag(TAG + 2);
                pop.runAction(back);
            }
            return;
        }
        var b = this.RP_CAT_BOUNCE;
        var bump = cc.sequence(cc.delayTime(delay), cc.scaleTo(b[1], b[0]).easing(cc.easeSineOut()),
                               cc.scaleTo(b[2], 1).easing(cc.easeBackOut()));
        bump.setTag(TAG + 2);
        pop.runAction(bump);
    },

    /**
     * Tâm (toạ độ thanh) của nút k / n: mặt nút + ô chọn rải đều trong lòng thanh như mockup (ô đầu / cuối cách mép
     * RP_CAT_IN_X, nên tâm nút đầu / cuối lệch vào trong so với tâm vùng chạm — vùng chạm vẫn chia đều).
     */
    rpCatCX: function (k, n) {
        var w = this.RP_CAT_CHIP_W[n - 1], inn = this.RP_CAT_IN_X;
        if (n <= 1) return this.RP_CAT_W / 2;
        return inn + w / 2 + k * (this.RP_CAT_W - 2 * inn - w) / (n - 1);
    },

    /** Ô chọn cỡ một nút của thanh n nút: node bọc (co giãn khi trượt) neo giữa; rpBox = khối (nhún khi ấn). */
    rpCatChip: function (n) {
        var chip = new cc.Node();
        chip.setCascadeOpacityEnabled(true);
        chip.rpBox = this.rpTbBox(RP.D.TB.chip, this.RP_CAT_CHIP_W[n - 1], this.RP_CAT_H - 2 * this.RP_CAT_IN);
        chip.addChild(chip.rpBox);
        chip.rpIdx = -1;
        chip.setVisible(false);
        return chip;
    },

    /**
     * Ô chọn TRƯỢT tới (x, y) cách `steps` nút: đi quá đích một chút (RP_CAT_OVER, easeSineOut: vận tốc đầu chỉ ~1,6 lần trung bình, không giật) rồi lùi về (easeSineInOut)
     * — vận tốc liền mạch, dừng êm; đồng thời co giãn theo chiều chạy (giãn ngang + dẹt lúc tăng tốc, nảy ngược nhẹ lúc
     * hãm, về 1). Gọi dồn: dừng action cũ, chạy tiếp từ chỗ + cỡ đang có. Trả thời gian trượt.
     */
    rpCatSlide: function (chip, x, y, steps) {
        var S = this.RP_CAT_SLIDE, T = S[0] + S[1] * (Math.min(steps, 3) - 1);
        var dx = x - chip.getPositionX(), dir = dx >= 0 ? 1 : -1;
        var over = dir * Math.min(this.RP_CAT_OVER[1], Math.abs(dx) * this.RP_CAT_OVER[0]);
        var st = this.RP_CAT_STRETCH, g = Math.min(1, Math.abs(dx) / (this.RP_CAT_W / 3));
        var sx = st[0] * g, sy = st[1] * g;
        chip.stopAllActions();
        chip.runAction(cc.sequence(
            cc.moveTo(T * 0.66, x + over, y).easing(cc.easeSineOut()),
            cc.moveTo(T * 0.34, x, y).easing(cc.easeSineInOut())));
        chip.runAction(cc.sequence(
            cc.scaleTo(T * 0.24, 1 + sx, 1 - sy).easing(cc.easeSineOut()),
            cc.scaleTo(T * 0.46, 1 - sx * 0.3, 1 + sy * 0.35).easing(cc.easeSineInOut()),
            cc.scaleTo(T * 0.30, 1, 1).easing(cc.easeSineOut())));
        return T;
    },

    /** Ô chọn hiện ra tại chỗ (chưa có ô chọn nào: lần đầu có nhóm đang chọn). */
    rpCatChipIn: function (chip, x, y) {
        chip.stopAllActions();
        chip.setPosition(x, y);
        chip.setVisible(true);
        chip.setOpacity(0);
        chip.setScale(0.9);
        chip.runAction(cc.spawn(cc.fadeIn(0.14), cc.scaleTo(0.24, 1).easing(cc.easeBackOut())));
    },

    /** Dựng các nút theo bộ nhóm `groups` (bề ngang thanh chia đều) + một ô chọn chung. */
    rpLayoutCatSegs: function (groups) {
        var bar = this.rpCatBar, self = this, n = groups.length;
        var sw = this.RP_CAT_W / n, cy = this.RP_CAT_H / 2;
        for (var i = 0; i < bar.rpSegs.length; i++) bar.rpSegs[i].removeFromParent();
        if (bar.rpChip) bar.rpChip.removeFromParent();
        bar.rpSegs = [];
        bar.rpChip = this.rpCatChip(n);
        bar.addChild(bar.rpChip, 2);                            // trên thân, dưới nhãn
        for (i = 0; i < n; i++) {
            (function (g, k) {
                var seg = new ccui.Layout();
                seg.setAnchorPoint(0.5, 0.5);
                seg.setContentSize(cc.size(sw, self.RP_CAT_H));
                seg.setPosition((k + 0.5) * sw, cy);
                seg.setTouchEnabled(true);
                seg.setCascadeOpacityEnabled(true);
                bar.addChild(seg, 3);
                var face = new cc.Node();
                face.setCascadeOpacityEnabled(true);
                face.setPosition(sw / 2 + self.rpCatCX(k, n) - (k + 0.5) * sw, self.RP_CAT_H / 2);
                seg.addChild(face);
                face.addChild(self.rpCatFace(seg, g.key, n));
                seg.rpKey = g.key;
                seg.rpIdx = k;
                seg.addTouchEventListener(function (sender, type) {
                    if (type === ccui.Widget.TOUCH_MOVED) return;
                    var down = type === ccui.Widget.TOUCH_BEGAN;
                    // bảng menu ≡ đang mở: thanh (z 12) nằm trên bảng (z 11) nên bộ bắt chạm của bảng không thấy chạm
                    // này -> đóng bảng ngay khi chạm, nút vẫn làm việc của nó đúng một lần (anh 03/12)
                    if (down && self.rpMenu) self.rpCloseMenu();
                    face.setScale(down ? self.RP_CAT_PRESS : 1);
                    if (seg.rpLit && bar.rpChip.rpIdx === k) bar.rpChip.rpBox.setScale(down ? self.RP_CAT_HI_PRESS : 1);
                });
                seg.addClickEventListener(function () { self.rpOnCatTap(seg.rpKey); });
                bar.rpSegs.push(seg);
            })(groups[i], i);
        }
    },

    /**
     * Thanh theo tab đang chọn: hiện khi còn từ một nhóm (updateSystemTabsVisual); bộ nhóm đổi thì dựng lại nút (đặt ngay,
     * không trượt — lần đầu vào menu ô chọn đứng sẵn). Nhóm của tab đang chọn có ô chọn + mặt sáng (không ghi tên hệ máy —
     * tiêu đề đã có, anh 06/11); đổi nhóm thì ô chọn trượt sang, mặt cũ tắt ngay khi ô rời, mặt mới sáng lúc ô tới.
     * `snap`: đặt ngay.
     */
    rpPaintCatBar: function (on, snap) {
        var bar = this.rpCatBar;
        if (!bar) return;
        this.rpCatOn = on;
        bar.setVisible(on);
        if (!on) {
            if (this.rpPop) this.rpClosePop(true);
            return;
        }
        var groups = this.rpCatGroups(), key = "", i, j;
        if (!groups.length) {
            bar.setVisible(false);
            return;
        }
        for (i = 0; i < groups.length; i++) {
            key += groups[i].key + ":";
            for (j = 0; j < groups[i].tabs.length; j++) key += groups[i].tabs[j].systemId + ",";
        }
        bar.rpGroups = groups;
        if (key !== bar.rpKey) {
            if (this.rpPop) this.rpClosePop(true);
            bar.rpKey = key;
            bar.rpActive = null;
            this.rpLayoutCatSegs(groups);
            snap = true;
        }
        var active = null;
        for (i = 0; i < groups.length; i++) {
            for (j = 0; j < groups[i].tabs.length; j++) if (groups[i].tabs[j].systemId === this.currentSystem) active = groups[i].key;
        }
        if (this.rpCatPreview) active = this.rpCatPreview;      // danh sách đang mở: nút vừa bấm sáng
        bar.rpActive = active;
        var chip = bar.rpChip, idx = -1, n = bar.rpSegs.length, cy = this.RP_CAT_H / 2;
        for (i = 0; i < n; i++) if (bar.rpSegs[i].rpKey === active) idx = i;
        var T = 0, x = this.rpCatCX(idx, n);
        if (idx < 0) {
            chip.stopAllActions();
            chip.rpIdx = -1;
            if (snap) chip.setVisible(false);
            else if (chip.isVisible()) chip.runAction(cc.sequence(cc.fadeOut(0.12), cc.hide()));
        } else if (snap) {
            chip.stopAllActions();
            chip.setPosition(x, cy);
            chip.setScale(1);
            chip.setOpacity(255);
            chip.setVisible(true);
        } else if (chip.rpIdx < 0 || !chip.isVisible()) {
            this.rpCatChipIn(chip, x, cy);
        } else if (chip.rpIdx !== idx) {
            T = this.rpCatSlide(chip, x, cy, Math.abs(idx - chip.rpIdx));
        }
        chip.rpIdx = idx;
        for (i = 0; i < bar.rpSegs.length; i++) {
            var s = bar.rpSegs[i], lit = i === idx;
            if (lit === s.rpLit && !snap) continue;
            this.rpCatLit(s, lit, lit ? T * this.RP_CAT_ARRIVE : 0, snap);
        }
    },

    /** Bấm một nút: nhóm nhiều tab -> bật / tắt danh sách chọn hệ máy; nhóm một tab -> sang tab đó. */
    rpOnCatTap: function (key) {
        var bar = this.rpCatBar, g = null;
        for (var i = 0; bar.rpGroups && i < bar.rpGroups.length; i++) if (bar.rpGroups[i].key === key) g = bar.rpGroups[i];
        if (!g) return;
        var was = this.rpPop ? this.rpPop.rpKey : null;
        var change = g.tabs.length === 1 && g.tabs[0].systemId !== this.currentSystem;
        if (this.rpPop) this.rpClosePop(false, change || (g.tabs.length > 1 && was !== key));
        if (g.tabs.length > 1) {
            if (was !== key) this.rpOpenPop(g);
        } else if (g.tabs[0].systemId !== this.currentSystem) {
            this.selectSystem(g.tabs[0].systemId);
        }
    },

    /**
     * Một ô trong danh sách: nền ô rp(l)_tb_tile (t.rpBg, gắn riêng dưới ô chọn) + mặt (icon máy rp_tb_sys_<id> trên tên
     * rp_tb_lb_<id>, ảnh trắng tô SYS_ON / SYS_OFF). Hệ máy thêm sau chưa có ảnh: icon tay cầm + tên chữ TTF. Trả node mặt
     * neo giữa, cỡ = ô RP_POP_TILE, KHÔNG tự nhận chạm (bộ bắt chạm của danh sách dò ô theo getBoundingBox và gọi rpPress).
     */
    rpPopTile: function (tab) {
        var tw = this.RP_POP_TILE[0], th = this.RP_POP_TILE[1], id = tab.systemId, L = this.RP_POP_FACE;
        var t = new cc.Node();
        t.setAnchorPoint(0.5, 0.5);
        t.setContentSize(cc.size(tw, th));
        t.setCascadeOpacityEnabled(true);
        var art = new cc.Node();
        art.setCascadeOpacityEnabled(true);
        art.setPosition(tw / 2, th / 2);
        t.addChild(art);
        var bg = this.rpTbBox(RP.D.TB.tile, tw, th);
        var icon = this.rpTbImg("sys_" + id) || this.rpTbImg("ic_retro");
        this.rpTbFit(icon, L[0], L[1]);
        icon.setPosition(0, L[2]);
        art.addChild(icon);
        var lb = this.rpTbLabel("lb_" + id, L[4]);
        if (!lb) {
            lb = this.rpText(tab.label.getString(), 40, RP.WHITE);
            lb.setScale(L[4] / 29);
        }
        if (lb.getContentSize().width * lb.getScaleX() > tw - 24) lb.setScaleX((tw - 24) / lb.getContentSize().width);
        lb.setPosition(0, L[3]);
        art.addChild(lb);
        t.rpId = id;
        t.rpBg = bg;
        t.rpTint = [icon, lb];
        this.rpPopLit(t, id === this.currentSystem, 0, true);
        t.rpPress = function (on) {
            art.setScale(on ? 0.94 : 1);
            bg.setScale(on ? 0.94 : 1);
        };
        return t;
    },

    /** Tô mặt ô hệ máy: đang chọn (SYS_ON, nằm trên ô chọn) / thường (SYS_OFF); `delay`, `snap` như rpCatLit. */
    rpPopLit: function (t, on, delay, snap) {
        var col = on ? RP.D.SYS_ON : RP.D.SYS_OFF, TAG = this.RP_CAT_TAG;
        for (var i = 0; i < t.rpTint.length; i++) {
            var p = t.rpTint[i];
            p.stopActionByTag(TAG);
            if (snap) {
                p.setColor(col);
                continue;
            }
            var a = cc.sequence(cc.delayTime(delay), cc.tintTo(this.RP_CAT_TINT, col.r, col.g, col.b));
            a.setTag(TAG);
            p.runAction(a);
        }
        t.rpLit = on;
    },

    /**
     * Danh sách chọn hệ máy của nhóm `g` (mẫu D): lớp phủ màn (dưới thanh), bảng kính 9-slice ôm các ô (tối đa
     * RP_POP_COLS ô một hàng, chia đều các hàng — thêm hệ máy thì thêm hàng, bảng cao lên), đuôi chỉ xuống nút vừa bấm;
     * ô hệ máy đang chọn nằm trên ô chọn (navy / trắng như ô chọn của thanh). Bung từ đuôi. Đóng: chạm ngoài, bấm lại
     * nút, phím back, chọn ô.
     */
    rpOpenPop: function (g) {
        if (this.rpPop || this.tabSliding || !this.rpCatBar) return;
        if (this.rpMenu) this.rpCloseMenu(true);
        var W = cc.winSize.width, H = cc.winSize.height, self = this, bar = this.rpCatBar, TB = RP.D.TB;
        var n = g.tabs.length, rows = Math.ceil(n / this.RP_POP_COLS), per = Math.ceil(n / rows);
        var tw = this.RP_POP_TILE[0], th = this.RP_POP_TILE[1], gap = this.RP_POP_GAP, pad = this.RP_POP_PAD;
        var bw = per * tw + (per - 1) * gap + 2 * pad[0];
        var bh = pad[1] + rows * th + (rows - 1) * gap + pad[2];
        var seg = null;
        for (var i = 0; i < bar.rpSegs.length; i++) if (bar.rpSegs[i].rpKey === g.key) seg = bar.rpSegs[i];
        // toạ độ màn: tâm nút vừa bấm, đỉnh thanh
        var segX = bar.getPositionX() - this.RP_CAT_W / 2 + (seg ? seg.getPositionX() : this.RP_CAT_W / 2);
        var barTop = bar.getPositionY() + this.RP_CAT_H / 2;
        var side = (W - this.RP_CAT_W) / 2;
        var cx = Math.max(side + bw / 2, Math.min(W - side - bw / 2, segX));
        var y0 = barTop + this.RP_POP_ABOVE;

        var root = new cc.Node();
        this.addChild(root, 11);
        var veil = new cc.LayerColor(RP.D.BASE, W, H);
        veil.setOpacity(0);
        root.addChild(veil, 0);
        veil.runAction(cc.fadeTo(0.18, this.RP_POP_VEIL));

        // khung: gốc = mũi đuôi (bung từ đó)
        var tail = new cc.Sprite("res/portrait/" + TB.tail.f + ".webp");
        tail.setScale(1 / TB.tail.k);
        var tailH = TB.tail.size[1] / TB.tail.k;
        var tailX = Math.max(cx - bw / 2 + this.RP_POP_TAIL_IN, Math.min(cx + bw / 2 - this.RP_POP_TAIL_IN, segX));
        var tip = cc.p(tailX, y0 + this.RP_POP_TAIL_UP - tailH);
        var box = new cc.Node();
        box.setCascadeOpacityEnabled(true);
        box.setPosition(tip);
        root.addChild(box, 1);
        var body = this.rpTbBox(TB.pop, bw, bh);
        body.setPosition(cx - tip.x, y0 + bh / 2 - tip.y);
        box.addChild(body, 0);
        tail.setPosition(tailX - tip.x, y0 + this.RP_POP_TAIL_UP - tailH / 2 - tip.y);
        box.addChild(tail, 1);
        var tiles = [], chip = this.rpTbBox(TB.tchip, tw, th);
        chip.setVisible(false);
        box.addChild(chip, 3);                                  // trên nền ô, dưới mặt ô
        for (i = 0; i < n; i++) {
            var r = Math.floor(i / per), inRow = Math.min(per, n - r * per), c = i - r * per;
            var t = this.rpPopTile(g.tabs[i]);
            t.setPosition(cx + (c - (inRow - 1) / 2) * (tw + gap) - tip.x,
                          y0 + bh - pad[1] - th / 2 - r * (th + gap) - tip.y);
            t.rpBg.setPosition(t.getPosition());
            box.addChild(t.rpBg, 2);
            box.addChild(t, 4);
            tiles.push(t);
            if (t.rpLit) {
                chip.setPosition(t.getPosition());
                chip.setVisible(true);
            }
        }
        box.setScale(this.RP_POP_FROM);
        box.setOpacity(0);
        box.runAction(cc.spawn(cc.fadeIn(0.12), cc.scaleTo(this.RP_POP_TIME, 1).easing(cc.easeBackOut())));

        // Một bộ bắt chạm cho cả danh sách: chạm ô = chọn, chạm ra ngoài = đóng. Nuốt mọi chạm khi mở — lưới, băng chuyền
        // bên dưới không nhận; thanh (z 12) đứng trên nên vẫn nhận trước (bấm lại nút là đóng, bấm nút khác là sang nhóm đó).
        // Ô chọn đang trượt sang hệ vừa chọn (rpPicking): nuốt chạm, không làm gì.
        var st = { tile: null, x0: 0, y0: 0, moved: false };
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                if (self.rpPop !== root) return false;          // đang đóng: chạm rơi xuống lưới
                var p = touch.getLocation(), lp = box.convertToNodeSpace(p);
                st.tile = null;
                st.moved = !!root.rpPicking;
                st.x0 = p.x;
                st.y0 = p.y;
                if (st.moved) return true;
                for (var k = 0; k < tiles.length; k++) {
                    if (cc.rectContainsPoint(tiles[k].getBoundingBox(), lp)) { st.tile = tiles[k]; break; }
                }
                if (st.tile) st.tile.rpPress(true);
                return true;
            },
            onTouchMoved: function (touch) {
                var p = touch.getLocation();
                if (!st.moved && Math.abs(p.x - st.x0) + Math.abs(p.y - st.y0) > self.RP_POP_SLOP) {
                    st.moved = true;
                    if (st.tile) st.tile.rpPress(false);
                }
            },
            onTouchEnded: function (touch) {
                if (st.tile) st.tile.rpPress(false);
                if (self.rpPop !== root || st.moved) return;
                var lp = box.convertToNodeSpace(touch.getLocation());
                if (st.tile && cc.rectContainsPoint(st.tile.getBoundingBox(), lp)) self.rpPickFromPop(st.tile.rpId);
                else if (!st.tile && !cc.rectContainsPoint(body.getBoundingBox(), lp)) self.rpClosePop();
            },
            onTouchCancelled: function () { if (st.tile) st.tile.rpPress(false); }
        }), root);

        // phím back đóng danh sách: listener theo node root (tự gỡ cùng root), chạy trước listener ưu tiên cố định 1 của BaseUI
        cc.eventManager.addListener({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (key, event) {
                if (key === cc.KEY.back || key === cc.KEY.escape || key === cc.KEY.backspace) {
                    if (self.rpPop === root) self.rpClosePop();
                    event.stopPropagation();
                }
            }
        }, root);

        root.rpBox = box;
        root.rpVeil = veil;
        root.rpKey = g.key;
        root.rpTiles = tiles;
        root.rpChip = chip;
        root.rpPicking = null;
        this.rpPop = root;
        this.rpCatPreview = g.key;
        this.rpPaintCatBar(true);
        Analytics.logEvent("menu_category_open", "count");
    },

    /**
     * Đóng danh sách (thu về đuôi + mờ dần); `now`: gỡ ngay (vào game, đổi bộ nhóm); `keep`: không trả ô chọn về nhóm
     * của tab đang chọn (sắp đổi tab — selectSystem tự tô lại, khỏi trượt đi trượt về). Đang chờ ô chọn trượt tới hệ vừa
     * chọn (rpPicking) mà bị đóng ngang (back, bấm thanh) thì vẫn đổi sang hệ đó.
     */
    rpClosePop: function (now, keep) {
        var root = this.rpPop;
        if (!root) return;
        var pick = root.rpPicking;
        root.rpPicking = null;
        if (pick && pick !== this.currentSystem) keep = true;
        else pick = null;
        this.rpPop = null;
        this.rpCatPreview = null;
        if (!keep && this.rpCatOn) this.rpPaintCatBar(true);
        if (now) root.removeFromParent();
        else {
            root.rpBox.stopAllActions();
            root.rpVeil.stopAllActions();
            root.rpVeil.runAction(cc.fadeTo(0.15, 0));
            root.rpBox.runAction(cc.sequence(cc.spawn(cc.fadeOut(0.15), cc.scaleTo(0.15, 0.7).easing(cc.easeSineIn())),
                cc.callFunc(function () { root.removeFromParent(); })));
        }
        if (pick) this.selectSystem(pick);
    },

    /**
     * Chọn ô trong danh sách: ô chọn trượt sang ô vừa chọn (mặt cũ tắt, mặt mới sáng lúc ô tới), giữ danh sách thêm
     * RP_POP_PICK giây cho thấy cú trượt rồi đóng + đổi tab như bấm tab (bảng game trượt, ô chọn thanh về nhóm đó).
     */
    rpPickFromPop: function (id) {
        var change = id !== this.currentSystem, root = this.rpPop, self = this, to = null, from = null, i;
        if (change && root && !root.rpPicking) {
            for (i = 0; i < root.rpTiles.length; i++) {
                if (root.rpTiles[i].rpId === id) to = root.rpTiles[i];
                if (root.rpTiles[i].rpLit) from = root.rpTiles[i];
            }
        }
        if (!to) {
            this.rpClosePop(false, change);
            if (change) this.selectSystem(id);
            return;
        }
        var chip = root.rpChip, T = 0, p = to.getPosition(), S = this.RP_POP_SLIDE;
        if (chip.isVisible()) {
            var steps = Math.max(1, Math.round(Math.abs(p.x - chip.getPositionX()) / this.RP_POP_TILE[0]));
            T = S[0] + S[1] * (Math.min(steps, 3) - 1);
            this.rpPopSlide(chip, p, T);
        } else {
            chip.setPosition(p);
            chip.setVisible(true);
            chip.setOpacity(0);
            chip.setScale(0.9);
            chip.runAction(cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.2, 1).easing(cc.easeBackOut())));
        }
        if (from) this.rpPopLit(from, false, 0, false);
        this.rpPopLit(to, true, T * this.RP_CAT_ARRIVE, false);
        root.rpPicking = id;
        root.runAction(cc.sequence(cc.delayTime(Math.max(T * 0.7, 0.16) + this.RP_POP_PICK), cc.callFunc(function () {
            if (self.rpPop === root) self.rpClosePop(false, true);
        })));
    },

    /** Ô chọn trong danh sách trượt tới p trong T giây (cùng kiểu rpCatSlide, quãng ngắn hơn nên nhanh hơn). */
    rpPopSlide: function (chip, p, T) {
        chip.stopAllActions();
        var dx = p.x - chip.getPositionX(), dy = p.y - chip.getPositionY(), d = Math.sqrt(dx * dx + dy * dy) || 1;
        var o = Math.min(this.RP_CAT_OVER[1], d * this.RP_CAT_OVER[0]) / d;
        var st = this.RP_CAT_STRETCH, g = Math.min(1, Math.abs(dx) / this.RP_POP_TILE[0]);
        chip.runAction(cc.sequence(
            cc.moveTo(T * 0.66, p.x + dx * o, p.y + dy * o).easing(cc.easeSineOut()),
            cc.moveTo(T * 0.34, p.x, p.y).easing(cc.easeSineInOut())));
        chip.runAction(cc.sequence(
            cc.scaleTo(T * 0.24, 1 + st[0] * g, 1 - st[1] * g).easing(cc.easeSineOut()),
            cc.scaleTo(T * 0.46, 1 - st[0] * g * 0.3, 1 + st[1] * g * 0.35).easing(cc.easeSineInOut()),
            cc.scaleTo(T * 0.30, 1, 1).easing(cc.easeSineOut())));
    },

    /**
     * Về menu (onEnter): cleanup đệ quy đã xoá action đang chạy (viên màu đang trượt, bong bóng đang bung) -> gỡ bong
     * bóng, đặt viên đúng chỗ.
     */
    rpCatReset: function () {
        if (this.rpPop) this.rpClosePop(true);
        if (this.rpCatBar && this.rpCatOn) this.rpPaintCatBar(true, true);
    },

    /** Mép trên lưới: dưới băng chuyền (hoặc sát logo khi băng chuyền ẩn); băng chuyền thu (rpFoldE) thì lên dần. */
    rpGridTop: function () {
        var top = this.rpCarTop() - 8;
        if (this.rpCarOn) top -= (this.rpCarBlockH() - 8) * (1 - this.rpFoldE);
        return top;
    },

    /** Cao cả khu YOU MIGHT LIKE: dải chữ + banner + hàng chấm. */
    rpCarBlockH: function () {
        return this.RP_CAR_LABEL_H + this.RP_CAR_H + this.RP_CAR_DOTS_H;
    },

    /** Quãng mép trên lưới đi lên khi khu YML thu hết (rpGridTop): cũng là quãng cuộn đổi thành mức thu 0 -> 1. */
    rpFoldD: function () {
        return this.rpCarBlockH() - 8;
    },

    /**
     * Cuộn lưới xuống thì khu YOU MIGHT LIKE thu vào, lưới giãn lên sát logo; cuộn lên tới đầu danh sách thì hiện ra
     * (anh 09/11: "khi cuộn game xuống dưới thì cùng you might like có action thu vào để hiển thị đc nhiều game hơn").
     * Thu / hiện ĐI THEO NGÓN TAY (anh 10/11: "ẩn/hiện chưa mượt nên có cảm giác bị nhảy" — bản cũ đợi cuộn quá 60 rồi tự
     * chạy 0,3 s, lúc hiện lại thì giật đầu danh sách xuống): mỗi khung lấy phần TableView vừa cuộn (lúc kéo cũng như lúc
     * trôi theo đà) đổi thành mức thu. Cuộn xuống (s > 0) khi khu YML chưa thu hết thì thu thêm đúng chừng đó; kéo quá đầu
     * danh sách (s < 0) khi đang thu thì hiện ra đúng chừng đó. Khung lưới mở / khép bao nhiêu thì offset bù bấy nhiêu,
     * nên ô game đứng yên dưới ngón tay. Thả tay mà khu YML còn lưng chừng thì trượt nốt về mức gần nhất (đầu danh sách đi
     * theo mép lưới); đổi tab thì trượt về hiện đủ. s = quãng đã cuộn (0 = đầu danh sách). Gọi mỗi khung từ rpCarTick.
     */
    rpFoldTick: function (dt) {
        var table = this.tableGames, car = this.rpCar;
        if (!table || !car) return;
        var F = this.rpFold || (this.rpFold = { anim: null, idle: 0, s: 0, sys: this.currentSystem });
        if (!this.rpCarOn) {
            if (this.rpFoldE || F.anim) this.rpResetFold();
            return;
        }
        var e = this.rpFoldE, D = this.rpFoldD();
        if (F.sys !== this.currentSystem) {
            F.sys = this.currentSystem;
            F.anim = e > 0 ? this.rpFoldAnim(e, 0) : null;
        }
        if (F.anim && table.isDragging()) F.anim = null;      // chạm lại giữa cú trượt nốt: ngón tay cầm tiếp
        if (F.anim) {
            var A = F.anim, u;
            A.t += dt;
            u = A.T > 0 ? Math.min(1, A.t / A.T) : 1;
            this.rpApplyFold(A.e0 + (A.to - A.e0) * u * u * (3 - 2 * u), 0);   // ghim đầu danh sách vào mép trên lưới
            if (u >= 1) F.anim = null;
            F.s = 0;
            F.idle = 0;
            return;
        }
        if (this.tabSliding) return;
        var C = table.getContainer().getContentSize().height, V = table.getViewSize().height;
        var s = table.getContentOffset().y + C - V, ne = e;
        // chỉ thu khi danh sách dài hơn khung cả lúc đã thu hết (thu xong vẫn còn cuộn được)
        if (s > 0 && e < 1 && C > V + (1 - e) * D) ne = Math.min(1, e + s / D);
        else if (s < 0 && e > 0) ne = Math.max(0, e + s / D);
        if (ne !== e) {
            F.dir = ne > e ? 1 : -1;
            s -= (ne - e) * D;
            this.rpApplyFold(ne, s);
            e = ne;
        }
        // Đứng yên (không kéo, hết đà) vài khung mà khu YML còn lưng chừng: trượt nốt, nghiêng theo hướng vừa cuộn (đang
        // cuộn xuống xem thêm game thì thu tiếp chứ không bật ngược về). Cuộn LÊN mà dừng đúng đầu danh sách lúc đã thu
        // hết (cú vuốt hết đà ngay mép, hoặc ScrollView tự cắt đà ở mép nảy) thì hiện ra luôn, khỏi phải kéo thêm lần nữa.
        if (s < F.s - 0.5) F.up = true;
        else if (s > F.s + 0.5) F.up = false;
        F.idle = (!table.isDragging() && Math.abs(s - F.s) < 0.5) ? F.idle + 1 : 0;
        F.s = s;
        if (F.idle >= this.RP_FOLD_IDLE) {
            if (e > 0 && e < 1) F.anim = this.rpFoldAnim(e, e + this.RP_FOLD_LEAN * (F.dir || 0) >= 0.5 ? 1 : 0);
            else if (e === 1 && s <= 0.5 && F.up) F.anim = this.rpFoldAnim(1, 0);
            if (F.anim) F.up = false;
        }
    },

    /** Cú trượt nốt từ mức thu e0 tới `to`: thời gian theo quãng còn lại, không ngắn hơn RP_FOLD_T_MIN. */
    rpFoldAnim: function (e0, to) {
        return { e0: e0, to: to, t: 0, T: Math.max(this.RP_FOLD_T_MIN, this.RP_FOLD_T * Math.abs(to - e0)) };
    },

    /**
     * Mức thu `e` (0 = hiện đủ, 1 = thu hết) + quãng đã cuộn `s` của lưới sau khi đổi khung. Lưới giãn lên theo rpGridTop;
     * khu YML thu nhỏ về mép trên, đáy luôn dính mép trên lưới (không đè lên ô game nào), mờ dần.
     */
    rpApplyFold: function (e, s) {
        var car = this.rpCar, table = this.tableGames, W = cc.winSize.width;
        var root = car.root, top = this.rpCarTop(), H = this.rpCarBlockH(), D = this.rpFoldD();
        // mới bắt đầu thu: bật mờ dây chuyền cả cây (banner có thể đã dựng lại sau lần thu trước)
        var was = this.rpFoldE > 0;
        if (!was && e > 0) RP.cascadeAll(root);
        this.rpFoldE = e;
        // Thu nhỏ cả khu thì hai banner bên (đang nằm ngoài mép màn) lọt vào trong màn: lúc thu chỉ để banner giữa,
        // hiện đủ lại thì rpCarPlace trả như cũ.
        if (e > 0) {
            var mid = this.rpCarIndex();
            for (var i = 0; i < car.cards.length; i++) {
                if (i !== mid && car.cards[i].isVisible()) car.cards[i].setVisible(false);
            }
        } else if (was) {
            this.rpCarPlace();
        }
        // đáy khu (top - H) sau khi thu quanh mép trên = top - H * sc = top - H + e * D = rpGridTop
        var sc = Math.max(0.01, 1 - e * D / H);
        root.setScale(sc);
        root.setPosition(W / 2 * (1 - sc), top * (1 - sc));
        root.setOpacity(Math.round(255 * Math.pow(1 - e, 1.5)));
        root.setVisible(this.rpCarOn && e < 1);
        var bottom = table.getPositionY(), gTop = this.rpGridTop(), V = Math.max(0, gTop - bottom);
        var C = table.getContainer().getContentSize().height;
        table.setViewSize(cc.size(W, V));
        // setViewSize không tính lại mép nảy (_minInset / _maxInset theo cỡ khung): ScrollView::setContentSize với đúng cỡ
        // lòng cũ chỉ chạy updateInset — không thì cú trôi theo đà dừng sớm ngay sau khi khung khép lại.
        table.setContentSize(table.getContainer().getContentSize());
        // FILL_TOPDOWN: đầu danh sách chạm mép trên khung khi offset.y = V - C, cuộn s thì offset.y = V - C + s.
        table.setContentOffset(cc.p(table.getContentOffset().x, V - C + s), false);
        this.rpPlaceFades(bottom, gTop);
    },

    /** Hiện đủ ngay, không chuyển động (băng chuyền bật / tắt). */
    rpResetFold: function () {
        var F = this.rpFold, root = this.rpCar && this.rpCar.root;
        if (F) {
            F.anim = null;
            F.idle = 0;
            F.dir = 0;
        }
        var was = this.rpFoldE > 0;
        this.rpFoldE = 0;
        if (root) {
            root.setScale(1);
            root.setPosition(0, 0);
            root.setOpacity(255);
            if (was) this.rpCarPlace();     // banner bên đã giấu lúc thu (rpApplyFold)
        }
    },

    /**
     * Chỗ đang đứng trên lưới: tab, danh sách game, quãng đã cuộn, mức thu khu YML. Về menu từ game thì refreshTabs /
     * applyBottomInsets chạy reloadData, mà TableView::reloadData kéo danh sách về đầu (xem refreshVisibleCells) — chụp
     * trước, rpScrollRestore trả lại sau (anh 10/11: "chơi bất cứ game gì rồi quay lại menu ... giữ nguyên vị trí").
     */
    rpScrollSnap: function () {
        var t = this.tableGames;
        if (!t || !this.gameList || !this.gameList.length) return null;
        var C = t.getContainer().getContentSize().height;
        return { sys: this.currentSystem, keys: this.rpListKeys(), s: t.getContentOffset().y + C - t.getViewSize().height,
                 e: this.rpFoldE };
    },

    /** Trả lại chỗ đứng `p` nếu vẫn đúng tab đó, đúng danh sách đó (đổi tab / lọc thể loại / SEARCH thì về đầu như cũ). */
    rpScrollRestore: function (p) {
        var t = this.tableGames;
        if (!p || !t || p.sys !== this.currentSystem || p.keys !== this.rpListKeys()) return;
        var fold = !!(this.rpCar && this.rpCarOn), e = fold ? p.e : 0;
        if (p.s <= 0 && e <= 0) return;
        if (this.rpFold) {
            this.rpFold.anim = null;
            this.rpFold.idle = 0;
            this.rpFold.sys = this.currentSystem;
        }
        if (fold) this.rpApplyFold(e, 0);
        var C = t.getContainer().getContentSize().height, V = t.getViewSize().height;
        var s = Math.max(0, Math.min(p.s, C - V));
        t.setContentOffset(cc.p(t.getContentOffset().x, V - C + s), false);
        if (this.rpFold) this.rpFold.s = s;
    },

    rpListKeys: function () {
        return (this.gameList || []).map(this.gameKeyOf, this).join("|");
    },

    /**
     * Bảng game nằm giữa mép dưới băng chuyền và dải tab (+ banner quảng cáo nếu có — menu hiện không có banner).
     * Gọi lại mỗi lần băng chuyền bật/tắt.
     */
    applyBottomInsets: function () {
        if (!this.tableGames) return;
        var W = cc.winSize.width, keep = this.rpScrollSnap();
        var bannerH = Math.ceil(MyGameAds.getInstance().getBannerHeight());
        // lưới chạy tới sát banner; chỗ thanh thể loại là hàng trống cuối bảng (numberOfCellsInTableView)
        this.bannerInsetY = bannerH;
        var bottom = bannerH, top = this.rpGridTop();
        if (this.rpCatBar) this.rpCatBar.setPosition(W / 2, bannerH + this.RP_CAT_Y);
        this.tableGames.setViewSize(cc.size(W, Math.max(0, top - bottom)));
        this.tableGames.setPosition(0, bottom);
        this.tableGames.reloadData();
        if (this.rpBar) this.rpBar.setPositionY(bannerH);
        this.rpPlaceFades(bottom, top);
        this.rpScrollRestore(keep);
    },

    /** Hai dải mờ màu nền ở mép trên/dưới lưới: thẻ chìm dần vào nền thay vì bị cắt phẳng. */
    rpPlaceFades: function (bottom, top) {
        var W = cc.winSize.width;
        if (!this.rpFadeBot) {
            var c0 = cc.color(255, 255, 255, 0), c1 = cc.color(255, 255, 255, 255);
            this.rpFadeBot = new cc.LayerGradient(c0, c1);   // trên trong suốt -> dưới đặc
            this.addChild(this.rpFadeBot, 3);
            this.rpFadeTop = new cc.LayerGradient(c1, c0);   // trên đặc -> dưới trong suốt
            this.addChild(this.rpFadeTop, 3);
        }
        if (!this.rpFadeSolid) {
            this.rpFadeSolid = new cc.LayerColor(cc.color(255, 255, 255), W, 1);
            this.addChild(this.rpFadeSolid, 3);
        }
        // có thanh thể loại: nền trơn dưới thanh như mẫu chốt (đặc tới tâm thanh, mờ dần tới quá đỉnh RP_CAT_FADE);
        // không có: dải mờ 30 mép dưới lưới như cũ
        // 03/12 (anh: "đường viền phía trên nham nhở"): nền đặc tới ĐỈNH thanh (trước: tới tâm thanh, mép trên thanh còn
        // trên dải mờ ~25 % đặc) — hàng mép khử răng cưa của thân thanh không còn lộ thẻ / ảnh game sáng cuộn phía sau
        // (chấm sáng lởm chởm dọc mép, đổi theo nội dung lưới; chụp khổ 1080x2160: shots/k_truoc_d_*.png)
        var top9 = bottom + this.RP_CAT_Y + this.RP_CAT_H / 2, bar = this.tabBarInset && this.rpCatBar;
        this.rpFadeSolid.setVisible(!!bar);
        this.rpFadeSolid.setContentSize(W, this.RP_CAT_Y + this.RP_CAT_H / 2 + 2);
        this.rpFadeSolid.setPosition(0, bottom);
        this.rpFadeBot.setContentSize(W, bar ? this.RP_CAT_FADE : 30);
        this.rpFadeBot.setPosition(0, bar ? top9 + 2 : bottom);
        this.rpFadeTop.setContentSize(W, 14);
        this.rpFadeTop.setPosition(0, top - 14);
        this.rpPlaceArt(this.rpBgSet, top);
        this.rpPlaceArt(this.rpBgFadeSet, top);
        this.rpPaintFades();
        this.rpSyncArtMode();
    },

    /** Giao diện D: dưới mép lưới nền là BASE đặc nên mọi dải mờ cùng màu BASE. */
    rpPaintFades: function () {
        if (!this.rpFadeBot) return;
        var b = RP.D.BASE;
        this.rpFadeBot.setStartColor(b);
        this.rpFadeBot.setEndColor(b);
        if (this.rpFadeSolid) this.rpFadeSolid.setColor(b);
        this.rpFadeTop.setStartColor(b);
        this.rpFadeTop.setEndColor(b);
    },

    /* -- cuộn dải tab ---------------------------------------------------- */

    rpOnTabTap: function (tab) {
        this.selectSystem(tab.systemId);
        // selectSystem bỏ qua khi bảng đang trượt dở: tab không đổi thì thôi không cuộn.
        if (this.currentSystem === tab.systemId) this.rpCenterActive(true, 0.35);
    },

    rpNoteTabTouch: function (type) {
        if (type === ccui.Widget.TOUCH_BEGAN) {
            this.rpTabTouching = true;
        } else if (type === ccui.Widget.TOUCH_ENDED || type === ccui.Widget.TOUCH_CANCELED) {
            this.rpTabTouching = false;
        }
        this.rpLastTabTouch = Date.now();
    },

    rpOnTabScroll: function (type) {
        if (type !== ccui.ScrollView.EVENT_SCROLLING && type !== ccui.ScrollView.EVENT_CONTAINER_MOVED) return;
        // Quán tính sau khi nhả tay vẫn là cuộn của người dùng: lùi mốc đếm 3 giây.
        if (!this.rpAutoScrolling) this.rpLastTabTouch = Date.now();
        this.rpUpdateEdges();
    },

    rpActiveFullyVisible: function () {
        var sv = this.rpTabScroll, tab = this.findSystemTab(this.currentSystem);
        if (!sv || !tab || !tab.visibleNow) return true;
        var x0 = tab.getPositionX() + sv.getInnerContainer().getPositionX();
        return x0 >= -1 && x0 + this.rpTabW <= sv.getContentSize().width + 1;
    },

    /** Trượt (hoặc nhảy) cho tab đang chọn vào giữa thanh, chặn ở hai đầu. */
    rpCenterActive: function (animated, time) {
        var sv = this.rpTabScroll;
        if (!sv || !this.rpTabScrollable) return;
        var tab = this.findSystemTab(this.currentSystem);
        if (!tab || !tab.visibleNow) return;
        var viewW = sv.getContentSize().width;
        var range = sv.getInnerContainerSize().width - viewW;
        if (range <= 0) return;
        var target = tab.getPositionX() + this.rpTabW / 2 - viewW / 2;
        target = Math.max(0, Math.min(range, target));
        var pct = target / range * 100;
        if (!animated) {
            sv.jumpToPercentHorizontal(pct);
            this.rpUpdateEdges();
            return;
        }
        var t = time || 0.45;
        this.rpAutoScrolling = true;
        sv.scrollToPercentHorizontal(pct, t, true);
        this.unschedule(this.rpAutoScrollDone);
        this.scheduleOnce(this.rpAutoScrollDone, t + 0.1);
    },

    rpAutoScrollDone: function () {
        this.rpAutoScrolling = false;
        this.rpUpdateEdges();
    },

    /** Nhịp 0,5 s: thanh bị kéo khỏi tab đang chọn và để yên đủ lâu thì trượt về. */
    rpTabTick: function () {
        if (!this.rpTabScrollable || this.rpTabTouching || this.rpAutoScrolling) return;
        if (!this.rpBar || !this.rpBar.isVisible()) return;
        if (Date.now() - this.rpLastTabTouch < this.RP_TAB_IDLE_MS) return;
        if (this.rpActiveFullyVisible()) return;
        this.rpCenterActive(true, 0.5);
    },

    onEnter: function () {
        // replaceScene sang game dọn sạch schedule/action của cả cây menu (cleanup đệ quy):
        // cú trượt tự động bị cắt ngang thì cờ của nó kẹt lại, mũi tên đang mờ dần thì kẹt
        // giữa chừng. Trả hết về trạng thái sạch TRƯỚC _super — refreshTabs chạy trong đó.
        this.rpAutoScrolling = false;
        this.rpTabTouching = false;
        if (this.rpEdgeL) this.rpEdgeL.rpOn = null;
        if (this.rpEdgeR) this.rpEdgeR.rpOn = null;
        if (this.rpBgFadeSet) {
            this.rpBgFadeSet.stopAllActions();
            this.rpBgFadeSet.setVisible(false);
        }
        var car = this.rpCar;
        if (car) {
            // Cú lướt / cú trượt theo bảng bị cắt ngang: về đúng một banner, slider về chỗ.
            car.slider.stopAllActions();
            car.slider.setPositionX(0);
            car.anim = null;
            car.drag = null;
            var n = car.list.length;
            if (n) car.pos = ((Math.round(car.pos) % n) + n) % n;
            car.lastTouch = Date.now();
            this.rpCarUnpress();
        }
        this._super();
        // Nhịp canh thanh tab cũng chết theo cleanup — gắn lại, như restartSuggestWave.
        this.unschedule(this.rpTabTick);
        this.schedule(this.rpTabTick, 0.5);
        this.unschedule(this.rpCarTick);
        this.schedule(this.rpCarTick);
        this.rpCatReset();
        this.rpSettleTitle();
        this.rpStartTitleSparks();
        this.rpShineMid(true);
        this.rpStartSearchPulse();
        if (this.rpTabScrollable) {
            if (!this.rpEnteredOnce) {
                // Lần đầu mỗi phiên: đứng ở mép trái rồi trượt tới tab đang chọn —
                // người dùng thấy thanh này cuộn được và mình đang ở đâu.
                this.rpEnteredOnce = true;
                this.rpTabScroll.jumpToPercentHorizontal(0);
                this.scheduleOnce(function () { this.rpCenterActive(true, 0.6); }.bind(this), 0.35);
            } else if (!this.rpActiveFullyVisible()) {
                this.rpCenterActive(true, 0.45);
            }
        }
        this.rpUpdateEdges();
        // CHỈ iOS (Premium): dựng menu / về menu từ game JS -> xét lời mời Premium (IOSPremiumUI.onMenuEnter).
        if (cc.sys.os === cc.sys.OS_IOS && typeof IOSPremiumUI !== "undefined") IOSPremiumUI.onMenuEnter(this);
    },

    /* == Chiều màn hình ===================================================== */

    /**
     * Game DỌC: hàm cha lo (khung đang dọc sẵn -> setOrientation chạy đồng bộ -> 500x800).
     * Game NGANG: quay máy ngang trước. Trong lúc quay, phủ một lớp đen lên menu cho khỏi
     * lộ cảnh menu dọc bị kéo méo trên khung ngang (chính sách FIXED_WIDTH 1080 trên khung
     * ngang); gỡ ngay lúc chạy scene game.
     */
    runJSGameScene: function (scene) {
        var entry = null;
        for (var i = 0; i < CasualGameList.length; i++) {
            if (CasualGameList[i].scene === scene) { entry = CasualGameList[i]; break; }
        }
        if (entry && entry.portrait) {
            this._super(scene);
            return;
        }
        var self = this;
        var cover = new cc.LayerColor(cc.color(0, 0, 0));
        cover.setContentSize(cc.size(4000, 4000));
        cover.setPosition(-1500, -1500);
        // Gắn vào scene đang chạy chứ không vào menu: phiên một game (GameUtils.SINGLE_MAIN_GAME) splash đè lên
        // menu cũng phải được che; iOS mở lại game chủ thì scene đang chạy là chính game đó.
        (cc.director.getRunningScene() || this).addChild(cover, 100000);
        GameUtils.setOrientation(false, function () {
            var fs = cc.view.getFrameSize();
            if (fs.width >= fs.height) {
                cc.view.setDesignResolutionSize(800, 500, cc.ResolutionPolicy.FIXED_HEIGHT);
            } else {
                // Máy không chịu quay (khoá xoay mức hệ thống, cửa sổ chia đôi): chơi ngang
                // trong khung dọc, có viền đen, còn hơn méo mất nửa màn.
                cc.log("runJSGameScene: khung chua quay ngang, SHOW_ALL 800x500");
                cc.view.setDesignResolutionSize(800, 500, cc.ResolutionPolicy.SHOW_ALL);
            }
            // Gỡ màn che TRƯỚC: runScene chỉ đổi scene ở đầu khung kế, cùng một nhịp JS
            // nên menu không kịp lộ ra; mà lỡ _runJSScene ném lỗi thì menu không bị che mãi.
            cover.removeFromParent();
            self._runJSScene(scene);
        });
    },

    /** Như bản ngang, chỉ khác tư thế của menu là DỌC. */
    returnToMenuPose: function (next) {
        var atMenu = (cc.director.getRunningScene() === gv.mainScene);
        var fs = cc.view.getFrameSize();
        if (atMenu && fs.height > fs.width) {
            next();
            return;
        }
        var swapThenOpen = function () {
            if (cc.director.getRunningScene() !== gv.mainScene) {
                cc.director.replaceScene(gv.mainScene);
            }
            setTimeout(next, 0);
        };
        GameUtils.setOrientation(true, function () {
            GameUtils.setupDesignResolution();
            swapThenOpen();
        });
    }
});

/**
 * Màn review (GameUtils.isReview) của bản dọc: GuiRetroGamesPortrait chế độ review, cộng
 * hiệu ứng các ô trượt vào lần lượt y như GuiCasualGames bản ngang. Không gọi được
 * thẳng GuiCasualGames.prototype.onEnter vì _super của nó trỏ cứng về GuiRetroGames.
 */
var GuiCasualGamesPortrait = GuiRetroGamesPortrait.extend({
    ctor: function () {
        this._super({ review: true });
    },

    onEnter: function () {
        this._super();
        var self = this;
        function slideIn(node) {
            var ori = node.getPosition();
            node.setPositionX(ori.x + 130);
            node.setVisible(true);
            node.runAction(cc.moveTo(0.45, ori).easing(cc.easeBackOut(3)));
        }
        var globalIdx = 0;
        var numCells = this.numberOfCellsInTableView();
        for (var c = 0; c < numCells; c++) {
            var cell = this.tableGames.cellAtIndex(c);
            if (!cell || !cell.listElement) continue;
            for (var i = 0; i < cell.listElement.length; i++) {
                var el = cell.listElement[i];
                if (!el || !el.icon || !el.icon.isVisible()) continue;
                el.icon.setVisible(false);
                el.name.setVisible(false);
                (function (elem, delay) {
                    self.scheduleOnce(function () {
                        slideIn(elem.icon);
                        slideIn(elem.name);
                    }, delay);
                })(el, globalIdx * 0.12);
                globalIdx++;
            }
        }
    }
});

/* == Màn SEARCH bản dọc: khuôn A (anh chọn 02/12/2026) ======================================================
 * Anh: "Search nên nhỏ hơn, nhìn mockup như ứng dụng vậy, nên có hình ảnh nhân vật vui vui ... ấn search thì các icon
 * nhân vật bung ra như pháo hoa", "button nên làm nổi hơn và trông bấm được hơn", "thêm click to search để user biết
 * đường click", "Kính lúp khi searching cũng xoay như bản cũ". Khuôn: scratch-mh/portal-popup/xem/search3_A_cho.png
 * (chờ) + search3_vua_an.png (vừa ấn). Ảnh Codex nền trong suốt -> tools/rp_search_assets.py. Số đo ở khổ 1080 x 1919
 * (scratch-mh/portal-popup: meas_search.py, match_kit.py, match_minis.py, meas_text.py, font_sweep.py).
 * Gốc toạ độ = B0 = TÂM VẠCH VIỀN nút chờ, y lên như cocos (chỗ đặt: GAP_* / ISL_*). Mảnh = [ảnh, dx, dy, cỡ (phần
 * ảnh nguồn), xoay cocos (độ, thuận kim), lật ngang].
 */
RP.SR = {
    // Chỗ đặt cụm (anh 03/12: "cho cao thêm 1 xíu, sao cho vào đúng vùng trống của background"). Màn SEARCH luôn tranh
    // casual phủ kín màn (cover s = max(W / 1080, H / 1620), tâm giữa màn). Đo bằng script trên cả 4 tranh (rpd_bg_casual,
    // rpl_bg_casual_morning / noon / evening; scratch-mh/portal-popup/gap: gap_mask.py, gap_fit.py, gap_formula.py):
    // vùng trống = trời giữa đáy cụm đảo / thác / lâu đài (theo từng cột màn) và chân trời biển mây (đỉnh bụi hoa / cỏ
    // trong bề ngang màn + núi, đảo tí hon trên biển mây). Khối = 3 mascot (nhấp nhô cao nhất) + nút + câu dưới nút
    // + băng game nhún lúc tìm (+30; cú nhảy đầu +46 chỉ 0,26 s và pháo hoa bay qua trời: không tính).
    //   giữa: B0 = H/2 + GAP_K * s + GAP_C, khối hở đều trên / dưới (16:9 hở 20, 20:9 hở 127; khớp đo <= 1,2 px).
    //   màn thấp (H < ~1850: tablet 4:3, 16:10) dải trống thấp hơn khối -> ưu tiên không đè đảo:
    //   B0 <= H/2 + ISL_K * s + ISL_C = đỉnh khối 10 px dưới đáy đảo, đáy câu lấn xuống chân trời / bụi hoa.
    GAP_K: 56.5, GAP_C: -167.7, ISL_K: 392.7, ISL_C: -552.4,
    // Nút: ảnh gọn 9-slice ngang (2 đầu tròn CAP + dải thẳng 16 px). K = phóng, RIM_W = bề ngang tâm vạch viền (khuôn),
    // RIM_PAD = tâm vạch viền cách mép ảnh nguồn, DY = tâm ẢNH so với tâm vạch viền (ảnh còn gờ dày bên dưới).
    BTN: "res/portrait/rp_srch_btn.webp", BTN_CAP: 104, BTN_K: 1.29, BTN_RIM_W: 851, BTN_RIM_H: 261, BTN_RIM_PAD: 9.5,
    BTN_DY: -16.8,
    BTN_ON: "res/portrait/rp_srch_btn_on.webp", ON_CAP: 110, ON_K: 1.126, ON_RIM_W: 832, ON_RIM_H: 223,
    ON_RIM_PAD: 18.5, ON_DY: -1.1, ON_Y: -23,          // nút đã ấn: mặt lún, tâm vạch viền thấp hơn B0 23
    // quầng + bóng = RP.pillGlow (viên thuốc đúng khuôn vạch viền, anh 03/12: quầng 9-slice rp_glow góc bo 58 lộ hình chữ
    // nhật). _M = độ nở quầng (sigma ~ 36 x M px): chờ 2,7 / đang tìm 3,0 cho mép nút sáng như bản cũ (alpha ~91 / ~121),
    // ngoài tan mềm ~150 / ~200 px; đo cách đều mọi góc / cạnh <= 1,5 px (scratch-mh/portal-popup/gap/glow_sim.py).
    // _BOX = [dx, dy, rộng, cao] BÓNG nút đang hiện (alpha > 128 của ảnh nút sau 9-slice + phóng, kể cả gờ dày dưới
    // nút chờ) so với tâm vạch viền (B0 / oy). Quầng ôm đúng bóng này -> sáng đều trên / dưới / trái / phải (anh 03/12:
    // "ánh sáng hơi cao so với button"; bản đầu ôm vạch viền mặt nút nên nút chờ quầng cao hơn bóng 16,9; đo bằng
    // scratch-mh/portal-popup/gap/glow_center.py: lệch alpha mép 4 phía 38,6 -> 2,8 mức, nút đang tìm 5,1 -> 2,0).
    GLOW_BOX: [-1.2, -16.9, 865.5, 297.2], ON_GLOW_BOX: [-0.8, -2, 849.8, 240],
    GLOW: cc.color(40, 120, 255), GLOW_A: 255, GLOW_M: 2.7,
    ON_GLOW: cc.color(60, 200, 255), ON_GLOW_A: 255, ON_GLOW_M: 3.0,
    SHADOW_A: 190, SHADOW_A_L: 100, SHADOW_DY: -40, SHADOW_M: 2.55,
    // hàng [kính lúp | chữ] trong nút: kính 161 px -> GLASS_S; chữ Lilita One 96 (chữ hoa 67 = khuôn), tâm hộp nhãn
    GLASS: "res/portrait/rp_srch_glass.webp", GLASS_X: -325, GLASS_Y: -11.5, GLASS_S: 0.696,
    TAP_FONT: "res/fonts/font_lilita.ttf", TAP_SIZE: 96, TAP_KERN: -1, TAP_X: 73, TAP_Y: -1,
    TAP_TEXT: "TAP TO SEARCH",
    TAP_SHADOW: cc.color(8, 20, 80, 190),
    // câu dưới nút = lbSearch (chuỗi JSON giữ nguyên): Baloo 2 Bold 54, viền + bóng để đọc rõ trên trời
    CAP_FONT: "res/fonts/font_baloo_b.ttf", CAP_SIZE: 54, CAP_Y: -210.3, CAP_MAX_W: 980, CAP_OUT: 3,
    CAP_EDGE_D: cc.color(24, 16, 52, 255), CAP_EDGE_L: cc.color(255, 255, 255, 235),
    // đang tìm: kính lúp chạy vòng như bản cũ (r 26 ở kính 196 px -> theo cỡ kính, cùng nhịp 0,3 s / cung)
    ON_GLASS_X: -325.5, ON_GLASS_Y: -24, ON_GLASS_S: 0.63, SCAN_R: 14, SCAN_T: 0.3,
    // hai dòng lbSearching (Baloo 2 ExtraBold): dòng 2 đặt như khi đã đủ "...", dấu chấm là nhãn riêng (không xô chữ)
    ON_FONT: "res/fonts/font_baloo_xb.ttf", L1_SIZE: 64, L1_X: 53, L1_Y: 11, L2_SIZE: 67, L2_KERN: 1.2, L2_X: 47.5,
    L2_Y: -55.2,
    ON_SHADOW: cc.color(8, 20, 80, 190),
    // mascot chờ (bám mép trên nút)
    CART: ["res/portrait/rp_srch_cart.webp", 15.5, 279.5, 1.038, 0.5],
    CTRL: ["res/portrait/rp_srch_ctrl.webp", -297.5, 190, 1.138, -4],
    GHOST: ["res/portrait/rp_srch_ghost.webp", 311.5, 193.5, 0.95, 5],
    SPARK: "res/portrait/rp_srch_spark.webp", SPARK_W: 133,
    SPARKS: [[-224, 415.5, 52], [-292, 363.5, 56], [-234, 328.5, 20], [-443, 266.5, 56], [255, 372.5, 56],
             [315, 340.5, 20], [407, 310.5, 44]],
    // vừa ấn: băng game nhảy + pháo hoa bung từ mép trên nút (BURST_Y) tới chỗ trên khuôn
    // BURST_Y = đúng tâm vạch viền trên của nút đang tìm (ON_Y + ON_RIM_H / 2 = 88,5): tâm lõi sáng nằm trên mép nút,
    // nửa trên lộ / nửa dưới khuất sau nút; tia + vệt sao bay lên cùng gốc (anh 08/12: bản 130 sáng treo cao hơn nút)
    JUMP: ["res/portrait/rp_srch_cart_jump.webp", -12, 312, 0.931, 0.5],
    BURST_Y: 88.5,
    FW: [["res/portrait/rp_srch_disc.webp", -264.5, 470.5, 1.2, 0],
         ["res/portrait/rp_srch_star.webp", -81, 513.5, 0.8, 0],
         ["res/portrait/rp_srch_m_ctrl.webp", 244.5, 478, 1.15, 0],
         ["res/portrait/rp_srch_m_ghost.webp", 395.5, 395.5, 1.1, 0, true],
         ["res/portrait/rp_srch_m_cart.webp", -420, 330.5, 1.0, -12],
         ["res/portrait/rp_srch_star.webp", -309.5, 339, 0.5, 0],
         ["res/portrait/rp_srch_m_ghost.webp", -376.5, 197.5, 1.2, 0],
         ["res/portrait/rp_srch_star.webp", -237, 240.5, 1.0, 0],
         ["res/portrait/rp_srch_star.webp", 305.5, 322, 0.5, 0],
         ["res/portrait/rp_srch_m_cart.webp", 420, 260.5, 1.0, 12],
         ["res/portrait/rp_srch_disc.webp", 234.5, 182.5, 1.2, 0],
         ["res/portrait/rp_srch_star.webp", 438.5, 69.5, 0.45, 0],
         ["res/portrait/rp_srch_star.webp", -457.5, 68.5, 0.45, 0]],
    FW_SPARKS: [[-487, 202.5, 48], [481, 338.5, 44], [-458, 441.5, 48], [106, 501.5, 48], [-320, 132, 36],
                [-188, 346, 28]],
    // vệt sao chổi (đầu sáng bên phải ảnh): góc toán học (độ, ngược kim từ trục x) + màu nhuộm
    COMET: "res/portrait/rp_srch_comet.webp",
    COMETS: [[100, 0], [80, 1], [120, 2], [60, 3], [140, 1], [40, 2], [160, 3], [25, 0], [155, 2], [90, 3], [70, 2],
             [110, 1]],
    COMET_TINT: [cc.color(255, 255, 255), cc.color(150, 230, 255), cc.color(255, 140, 255), cc.color(255, 236, 140)],
    // gốc quạt tia (mép cắt thẳng của nửa ảnh) giấu sau nút: đỉnh bóng nút đang tìm = B0 + 95 (alpha > 128), đặc từ
    // B0 + 90,6; gốc cũ B0 + 106 lộ một vạch sáng thẳng 11 đv trên nút (anh 03/12 "ánh sáng hơi cao ... trông hơi lộ")
    RAYS_TINT: cc.color(255, 214, 90), RAYS_S: 1.5, RAYS_DY: 0,      // gốc quạt tia = tâm lõi sáng
    CORE_TINT: cc.color(255, 236, 140), CORE_S: 1.7,     // lõi sáng vàng nơi pháo hoa phụt ra (mép trên nút)
    SEARCH_T: 4.0,              // GUIs.js onBtnSearchClicked: 10 vòng x 4 x 0,1 s rồi ẩn panel
    FADE_AT: 3.6                // pháo hoa mờ dần từ đây, ẩn gọn trước khi panel tắt
};

/* == Popup NEW GAME bản dọc: mockup PA2 "FULL-BLEED ART" (anh chọn 02/12/2026) ==============================
 * Anh: "gui new game đang xấu và ko phù hợp với theme hiện tại ... vừa xấu vừa bé do màn dọc". Khuôn:
 * scratch-mh/portal-popup/xem/newgame_pa2.png (tối) + newgame_pa2_light.png (sáng). Tranh DỌC phủ kín lòng khung, đáy
 * tranh mờ về nền, trên nền: tên game (chữ kim loại, dựng bằng font vì đổi theo game), vạch chia, câu giới thiệu,
 * phím đỏ PLAY; tag đỏ NEW GAME góc trên trái, nút X góc trên phải. Ảnh Codex cắt bằng tools/rp_ng_assets.py.
 * Config newGames[0]: imgUrlPortrait = tranh dọc 2:3 (1024 x 1536, phủ kín khung; thiếu / tải hỏng thì dùng imgUrl ngang
 * cũ: cùng khung, ô tranh thấp theo tỉ lệ banner), tagline = câu giới thiệu (thiếu thì ẩn). APK / portal cũ bỏ qua hai
 * trường này. Số đo (đơn vị 1080) lấy từ mockup bằng scratch-mh/portal-popup/meas_pa2b.py; gốc toạ độ = hộp TÂM vạch
 * viền khung W x H, y đo từ ĐÁY hộp (khối dưới neo đáy, nên ô tranh ngang thấp hơn vẫn giữ nguyên khối dưới).
 */
RP.NG = {
    W: 980, H: 1475,            // hộp tâm vạch viền (mockup 980,5 x 1474,5)
    CY: 0.5419,                 // tâm hộp / chiều cao màn, tính từ đỉnh (mockup: vạch viền trên 295 / dưới 1769,5 ở 1911)
    R: 50,                      // bo góc khuôn cắt tranh (tâm vạch; mép ngoài viền bo ~57)
    TOP_OUT: 52,                // nút X lòi lên trên hộp
    BOT_OUT: 40,                // quầng phím PLAY lòi xuống dưới hộp
    FIT_PAD: 36,                // màn thấp (tablet 1080 x 1440): thu cả khối, chừa mép màn chừng này
    FRAME_D: "res/portrait/rpd_ng_frame.webp",
    FRAME_L: "res/portrait/rpl_ng_frame.webp",
    FRAME_CAP: [72, 72, 16, 16],    // ảnh 160 x 160 (k 1)
    FRAME_OUT: 7,               // mép ngoài ảnh viền cách tâm vạch
    PANEL_D: [cc.color(18, 15, 18), cc.color(18, 15, 18)],        // nền dưới tranh: [trên, đáy]
    PANEL_L: [cc.color(229, 236, 245), cc.color(218, 226, 240)],
    FADE0: 535, FADE1: 385,     // tranh mờ về nền trong dải này (y từ đáy hộp; mockup 940 -> 1090 tính từ đỉnh)
    BANNER_FADE: 90,            // ảnh NGANG: mờ 90 cuối ảnh
    TAG: "res/portrait/rp_ng_tag.webp",
    TAG_X: 227, TAG_Y: 70.8,    // tâm thân đỏ, từ mép trái / mép TRÊN hộp
    TAG_S: 0.761,               // ảnh 496 x 123 (thân đỏ 460 x 94, đo theo phần đỏ đặc) -> thân 341 x 70
    TAG_DY: 0.5,                // tâm thân đỏ thấp hơn tâm ảnh (px ảnh)
    CLOSE_X: 920, CLOSE_Y: 12.5, // tâm nút X, từ mép trái / mép TRÊN hộp
    CLOSE_D: 108,               // đường kính đĩa (rpd_close: đĩa 178 / ảnh 188)
    CLOSE_DISC: 178,
    CLOSE_SLOP: 20,
    NAME_FONT: "res/fonts/font_mont_bi.ttf",   // Montserrat Black Italic (OFL)
    NAME_SIZE: 113, NAME_KERN: -7, NAME_Y: 363.2, NAME_DX: -3, NAME_MAX_W: 880,
    NAME_OUT: 3,                // viền chữ
    // chữ kim loại = nhãn nền màu đáy + nhãn sáng hơn cắt theo dải ngang (ClippingNode chữ nhật vẽ MỘT lần);
    // dải tính theo phần cao chữ hoa từ ĐỈNH chữ: [từ, tới, màu]
    NAME_D: { base: cc.color(156, 156, 160), edge: cc.color(14, 12, 16, 255),
              bands: [[0, 0.22, cc.color(244, 244, 246)], [0.22, 0.45, cc.color(218, 218, 220)],
                      [0.45, 0.62, cc.color(178, 178, 182)]] },
    NAME_L: { base: cc.color(8, 26, 66), edge: cc.color(206, 214, 230, 255),
              bands: [[0, 0.45, cc.color(22, 42, 88)]] },
    LINE_D: "res/portrait/rpd_ng_line.webp", LINE_L: "res/portrait/rpl_ng_line.webp",
    LINE_Y: 289.2, LINE_W: 890, LINE_DX: 5,
    DESC_FONT: "res/fonts/font_menu.ttf",      // Inter SemiBold
    DESC_SIZE: 41, DESC_Y: 241.7, DESC_MAX_W: 860,
    DESC_D: cc.color(226, 226, 232), DESC_L: cc.color(70, 84, 120),
    KEY: "res/portrait/rp_ng_key.webp",
    KEY_Y: 106.2, KEY_S: 0.74,  // thân đỏ 834 x 186 -> 617 x 138 (mockup 607 x 138)
    KEY_DY: 2.2,                // tâm ảnh cao hơn tâm thân đỏ
    PLAY_FONT: "res/fonts/font_rubik.ttf",     // Rubik Bold
    PLAY_SIZE: 82, PLAY_DY: 6, PLAY_GAP: 25, TRI_W: 52,   // chữ + tam giác cao hơn tâm thân đỏ 6 như mockup
    KEY_GLOW: cc.color(255, 36, 60), KEY_GLOW_A: 170, KEY_GLOW_A_L: 110,
    AURA: cc.color(255, 40, 64), AURA_A: 60
};

/** Đa giác chữ nhật bo góc (gốc góc dưới-trái), seg đoạn mỗi góc — khuôn ClippingNode vẽ MỘT lần (drawPoly). */
RP.ngRoundRect = function (w, h, r, seg) {
    var pts = [], c = [[w - r, h - r, 0], [r, h - r, 90], [r, r, 180], [w - r, r, 270]], i, j;
    for (i = 0; i < 4; i++) {
        for (j = 0; j <= seg; j++) {
            var a = (c[i][2] + 90 * j / seg) * Math.PI / 180;
            pts.push(cc.p(c[i][0] + r * Math.cos(a), c[i][1] + r * Math.sin(a)));
        }
    }
    return pts;
};

/**
 * Nhãn ccui.Text một dòng, giãn chữ `kern` đặt lên cc.Label bên trong (ccui.Text không có setAdditionalKerning; JSB
 * không có hàm dựng cc.Label(chuỗi, font, cỡ)). Đặt lại chuỗi để Text đo lại cỡ theo khoảng chữ mới.
 */
RP.ngLabel = function (str, font, size, color, kern) {
    var t = new ccui.Text(String(str), font, size);
    t.setTextColor(color);
    var r = kern && t.getVirtualRenderer ? t.getVirtualRenderer() : null;
    if (r && r.setAdditionalKerning) {
        r.setAdditionalKerning(kern);
        t.setString("");
        t.setString(String(str));
    }
    return t;
};

/**
 * Tên game chữ kim loại (mockup: trắng trên -> xám dưới, viền tối; bản sáng navy viền bạc). Nhãn nền màu đáy + viền +
 * bóng, đè các dải sáng hơn cắt bằng ClippingNode chữ nhật. Gốc = tâm chữ hoa. Thu đều cho vừa maxW (không ép ngang).
 */
RP.ngName = function (str, light) {
    var N = RP.NG, P = light ? N.NAME_L : N.NAME_D, node = new cc.Node();
    str = String(str || "").toUpperCase();
    var base = RP.ngLabel(str, N.NAME_FONT, N.NAME_SIZE, P.base, N.NAME_KERN);
    base.enableOutline(P.edge, N.NAME_OUT);
    if (!light) base.enableShadow(cc.color(0, 0, 0, 170), cc.size(0, -5), 0);
    else base.enableShadow(cc.color(40, 60, 110, 70), cc.size(0, -4), 0);
    node.addChild(base, 0);
    var sz = base.getContentSize();
    var cap = N.NAME_SIZE * 0.7, top = cap / 2;     // Montserrat: chữ hoa 700/1000 em, tâm chữ hoa ~ tâm hộp nhãn
    for (var i = 0; i < P.bands.length; i++) {
        // dải bắt đầu từ đỉnh chữ hoa thì lấy luôn phần nhô trên (C, O vượt chữ hoa)
        var b = P.bands[i], wc = cc.color(255, 255, 255, 255);
        var y1 = b[0] === 0 ? sz.height : top - b[0] * cap, y0 = top - b[1] * cap;
        var st = new cc.DrawNode();
        st.drawPoly([cc.p(-sz.width, y0), cc.p(sz.width, y0), cc.p(sz.width, y1), cc.p(-sz.width, y1)], wc, 0, wc);
        var clip = new cc.ClippingNode(st);
        var lb = RP.ngLabel(str, N.NAME_FONT, N.NAME_SIZE, b[2], N.NAME_KERN);
        clip.addChild(lb);
        node.addChild(clip, 1 + i);
    }
    var w = sz.width - 2 * N.NAME_OUT;
    node.rpW = w;
    if (w > N.NAME_MAX_W) node.setScale(N.NAME_MAX_W / w);
    return node;
};

/**
 * Dựng popup NEW GAME PA2 vào `popup` (PopupNewGame). `texture` dọc (cao >= rộng) = tranh phủ kín khung; ngang = banner
 * cũ (khung thấp theo tỉ lệ ảnh). Trả khối gốc.
 */
RP.ngBuild = function (popup, texture, gameData, labelPlay) {
    var N = RP.NG, light = !!RP.D.LIGHT, W = N.W, self = popup;
    var winW = cc.winSize.width, winH = cc.winSize.height;
    var ts = texture ? texture.getContentSize() : cc.size(2, 3);
    var tall = ts.height >= ts.width * 0.9;
    // ô tranh: dọc = cả hộp; ngang = rộng W, cao theo tỉ lệ ảnh rồi nối khối dưới (FADE1 tới đáy)
    var artH = tall ? N.H : Math.round(W * ts.height / ts.width);
    var H = tall ? N.H : artH + N.FADE1;      // ảnh ngang: đáy ảnh = đỉnh khối dưới, mờ BANNER_FADE cuối ảnh
    var fade0 = tall ? N.FADE0 : N.FADE1 + N.BANNER_FADE, fade1 = N.FADE1;

    if (popup.fogLayer) {
        popup.fogLayer.setColor(cc.color(0, 0, 0));
        popup.fogLayer.setOpacity(RP.D.POP_FOG_A);
    }
    // khối: tâm hộp ở CY chiều cao màn; màn thấp thì thu cả khối (kể cả X lòi trên / quầng lòi dưới)
    var need = H + N.TOP_OUT + N.BOT_OUT, s = Math.min(1, (winH - 2 * N.FIT_PAD) / need);
    var cy = winH - winH * N.CY;
    var half = need * s / 2, mid = (N.BOT_OUT - N.TOP_OUT) * s / 2;      // tâm khối so với tâm hộp
    cy = Math.max(half + N.FIT_PAD - mid, Math.min(cy, winH - N.FIT_PAD - half - mid));
    var box = new cc.Node();
    box.setPosition(Math.round(winW / 2), Math.round(cy));
    box.setScale(s);
    popup.addChild(box, 10);       // BaseGui.addChild: vào _rootNode, trên lớp phủ
    var card = new cc.Node();
    card.setPosition(-W / 2, -H / 2);
    box.addChild(card, 0);

    // bóng đen + quầng đỏ nhẹ quanh khung
    var shadow = RP.s9(RP.K.S9.glow, W + 70, H + 70);
    shadow.setColor(cc.color(0, 0, 0));
    if (light) shadow.setColor(RP.D.SHADOW);
    shadow.setPosition(W / 2, H / 2 - 14);
    card.addChild(shadow, 0);
    var aura = RP.s9(RP.K.S9.glow, W + 110, H + 110);
    aura.setColor(N.AURA);
    aura.setOpacity(light ? N.AURA_A / 2 : N.AURA_A);
    aura.setPosition(W / 2, H / 2);
    card.addChild(aura, 0);

    // lòng khung: nền + tranh + dải mờ, cắt bo góc
    var wc = cc.color(255, 255, 255, 255), st = new cc.DrawNode();
    st.drawPoly(RP.ngRoundRect(W, H, N.R, 10), wc, 0, wc);
    var clip = new cc.ClippingNode(st);
    card.addChild(clip, 1);
    var pan = light ? N.PANEL_L : N.PANEL_D;
    var bgLayer = new cc.LayerGradient(pan[0], pan[1]);
    bgLayer.setContentSize(W, H);
    clip.addChild(bgLayer, 0);
    if (texture) {
        var pic = new cc.Sprite(texture);
        var ps = Math.max(W / ts.width, artH / ts.height);
        pic.setScale(ps);
        pic.setAnchorPoint(0.5, 1);
        pic.setPosition(W / 2, H);
        clip.addChild(pic, 1);
    }
    var p0 = pan[0];
    var fade = new cc.LayerGradient(cc.color(p0.r, p0.g, p0.b, 0), cc.color(p0.r, p0.g, p0.b, 255));
    fade.setContentSize(W, fade0 - fade1);
    fade.setPosition(0, fade1);
    clip.addChild(fade, 2);
    var under = new cc.LayerGradient(pan[0], pan[1]);
    under.setContentSize(W, fade1);
    clip.addChild(under, 2);
    // vùng chạm tranh (= mở trang tải như cũ): phần tranh trên dải mờ
    var artHit = new cc.Node();
    artHit.setContentSize(W, H - fade1);
    artHit.setAnchorPoint(0.5, 0.5);
    artHit.setPosition(W / 2, fade1 + (H - fade1) / 2);
    card.addChild(artHit, 3);
    // popupTap cần một "mặt" để nhún; tranh không nhún nên dùng node rỗng, PHẢI gắn vào cây (node mồ côi JSB nhả mất)
    var artFace = new cc.Node();
    artHit.addChild(artFace);
    RP.popupTap(artHit, artFace, function () { self.onTouchUIEndEvent(self.btnBanner); });

    // viền khung (9-slice, mép ngoài cách tâm vạch FRAME_OUT)
    var fo = N.FRAME_OUT, fc = N.FRAME_CAP;
    var frame = RP.s9({ file: light ? N.FRAME_L : N.FRAME_D, cap: fc, k: 1 }, W + 2 * fo, H + 2 * fo);
    frame.setPosition(W / 2, H / 2);
    card.addChild(frame, 4);

    // quầng đỏ dưới phím PLAY (lòi khỏi khung như mockup)
    var key = new cc.Sprite(N.KEY), ks = key.getContentSize();
    var kw = ks.width * N.KEY_S, kh = ks.height * N.KEY_S;
    var kGlow = RP.s9(RP.K.S9.glow, kw + 90, kh + 70);
    kGlow.setColor(N.KEY_GLOW);
    kGlow.setPosition(W / 2, N.KEY_Y - 16);
    card.addChild(kGlow, 3);

    // tag NEW GAME
    var tag = new cc.Sprite(N.TAG);
    tag.setScale(N.TAG_S);
    tag.setPosition(N.TAG_X, H - N.TAG_Y + N.TAG_DY * N.TAG_S);
    card.addChild(tag, 6);

    // tên + vạch + câu giới thiệu
    var name = RP.ngName(gameData.name, light);
    name.setPosition(W / 2 + N.NAME_DX, N.NAME_Y);
    card.addChild(name, 6);
    var line = new cc.Sprite(light ? N.LINE_L : N.LINE_D);
    line.setScaleX(N.LINE_W / line.getContentSize().width);
    line.setPosition(W / 2 + N.LINE_DX, N.LINE_Y);
    card.addChild(line, 6);
    var desc = null, txt = typeof gameData.tagline === "string" ? gameData.tagline.trim() : "";
    if (txt) {
        desc = RP.ngLabel(txt, N.DESC_FONT, N.DESC_SIZE, light ? N.DESC_L : N.DESC_D, 0);
        var dw = desc.getContentSize().width;
        if (dw > N.DESC_MAX_W) desc.setScale(N.DESC_MAX_W / dw);
        desc.setPosition(W / 2, N.DESC_Y);
        card.addChild(desc, 6);
    }

    // phím PLAY: ảnh trơn + chữ Rubik + tam giác, cả cụm căn theo tâm thân đỏ
    var kHit = new cc.Node();
    kHit.setContentSize(kw, kh);
    kHit.setAnchorPoint(0.5, 0.5);
    kHit.setPosition(W / 2, N.KEY_Y);
    card.addChild(kHit, 7);
    var kFace = new cc.Node();
    kFace.setPosition(kw / 2, kh / 2);
    kHit.addChild(kFace, 0);
    key.setScale(N.KEY_S);
    key.setPosition(0, N.KEY_DY);
    kFace.addChild(key, 0);
    var t = RP.ngLabel(String(labelPlay || "PLAY"), N.PLAY_FONT, N.PLAY_SIZE, cc.color(255, 255, 255), 0);
    t.enableShadow(cc.color(90, 0, 10, 150), cc.size(0, -3), 0);
    var tri = new cc.Sprite(RP.K.TRI), triS = N.TRI_W / 39;      // rp_tri: thân 39 x 43 trong ảnh 48 x 52
    tri.setScale(triS);
    var tw = t.getContentSize().width, all = tw + N.PLAY_GAP + N.TRI_W;
    var row = new cc.Node();
    row.setPositionY(N.PLAY_DY);
    if (all > kw - 80) row.setScale((kw - 80) / all);
    kFace.addChild(row, 1);
    t.setPosition(-all / 2 + tw / 2, 0);
    row.addChild(t);
    tri.setPosition(all / 2 - N.TRI_W / 2, 0);
    row.addChild(tri);
    RP.popupTap(kHit, kFace, function () { self.onTouchUIEndEvent(self.btnPlay); });

    // nút X
    var xHit = new cc.Node(), d = N.CLOSE_D;
    xHit.setContentSize(d, d);
    xHit.setAnchorPoint(0.5, 0.5);
    xHit.setPosition(N.CLOSE_X, H - N.CLOSE_Y);
    card.addChild(xHit, 8);
    var xFace = new cc.Node();
    xFace.setPosition(d / 2, d / 2);
    xHit.addChild(xFace, 0);
    var ball = new cc.Sprite(RP.D.CLOSE);
    ball.setScale(d / N.CLOSE_DISC);
    xFace.addChild(ball, 0);
    RP.popupTap(xHit, xFace, function () { self.onTouchUIEndEvent(self.btnClose); }, N.CLOSE_SLOP);

    // Hoạt cảnh (sau khi BasePopup zoom 0,3 s): món chờ lượt ẨN hẳn tới lượt mới hiện + bung; phím PLAY thở + quầng nhịp.
    var pop = function (node, delay, from, k) {
        var k1 = node.getScale();
        node.setVisible(false);
        node.setScale(k1 * from);
        node.runAction(cc.sequence(cc.delayTime(delay), cc.show(),
            cc.scaleTo(0.3, k1).easing(cc.easeBackOut())));
        return k1;
    };
    pop(tag, 0.28, 0.4);
    pop(xHit, 0.34, 0.3);
    pop(name, 0.36, 0.8);
    pop(line, 0.44, 0.2);
    if (desc) pop(desc, 0.48, 0.85);
    kGlow.setVisible(false);
    kGlow.runAction(cc.sequence(cc.delayTime(0.56), cc.show()));
    kGlow.runAction(cc.sequence(cc.delayTime(0.56), cc.fadeTo(0.25, light ? N.KEY_GLOW_A_L : N.KEY_GLOW_A),
        cc.callFunc(function () {
            // RepeatForever ở NGOÀI CÙNG
            kGlow.runAction(cc.repeatForever(cc.sequence(
                cc.fadeTo(0.9, light ? N.KEY_GLOW_A_L * 0.55 : N.KEY_GLOW_A * 0.55),
                cc.fadeTo(0.9, light ? N.KEY_GLOW_A_L : N.KEY_GLOW_A))));
        })));
    kGlow.setOpacity(0);
    var k0 = kHit.getScale();
    kHit.setVisible(false);
    kHit.setScale(0.6);
    kHit.runAction(cc.sequence(cc.delayTime(0.52), cc.show(), cc.scaleTo(0.34, k0).easing(cc.easeBackOut()),
        cc.callFunc(function () {
            // thở bằng scaleTo TUYỆT ĐỐI theo cỡ đặt, bắt đầu sau khi bung xong (memory scaleBy + reveal = teo)
            kHit.runAction(cc.repeatForever(cc.sequence(
                cc.delayTime(0.6),
                cc.scaleTo(0.45, k0 * 1.045).easing(cc.easeSineOut()),
                cc.scaleTo(0.55, k0).easing(cc.easeSineIn()))));
        })));
    return box;
};

// Bốn popup của portal theo theme D (RP.PP). Chỉ ở bản dọc; không game nào dùng bốn lớp này (game casual có popup riêng
// trong Popups.js: _showExitPopup / _showRevivePopup, đi theo font + màu từng game).
if (GameUtils.PORTRAIT_PORTAL) {
    /**
     * Hỏi YES / NO (GUIs.js): CANCEL DOWNLOAD? + tên game; NO INTERNET / NOT ENOUGH STORAGE / STORAGE ERROR / DOWNLOAD
     * FAILED. RETRY? + dòng phụ. Huy hiệu icon theo tiêu đề; YES = nút phụ, NO = nút chính (giữ lượt tải) như trước.
     */
    PopupConfirm = PopupConfirm.extend({
        initGui: function (title, subtitle) {
            var P = RP.PP, C = RP.D.PP, self = this;
            var w = P.W, inner = w - 2 * P.PAD_X;
            var tt = RP.ppText(title, true, P.TITLE, C.TITLE, inner);
            var sub = subtitle ? RP.ppText(subtitle, false, P.SUB, C.BODY, inner) : null;
            // khoảng cách tính từ mép trên thẻ
            var capTop = P.TOP + P.BADGE + P.BADGE_GAP, last = capTop + P.CAP * tt.ppSize;
            var subTop = last + P.SUB_GAP;
            if (sub) last = subTop + P.CAP * sub.ppSize;
            var btnTop = last + P.TEXT_GAP, h = Math.round(btnTop + P.BTN_H + P.BOTTOM);
            var card = RP.ppCard(this, w, h);
            RP.ppBadge(card, RP.ppIconFor(title));
            RP.ppCapTop(tt, w / 2, card.top(capTop));
            card.addChild(tt, 4);
            if (sub) {
                RP.ppCapTop(sub, w / 2, card.top(subTop));
                card.addChild(sub, 4);
            }
            var by = card.top(btnTop + P.BTN_H / 2), dx = (P.BTN_W + P.BTN_GAP) / 2;
            this.btnYes = RP.ppButton(card, "YES", P.BTN_W, "sec",
                function () { self.onButtonClicked("YES"); });
            this.btnYes.setPosition(w / 2 - dx, by);
            this.btnNo = RP.ppButton(card, "NO", P.BTN_W, "main",
                function () { self.onButtonClicked("NO"); });
            this.btnNo.setPosition(w / 2 + dx, by);
        }
    });

    /** Ép cập nhật: huy hiệu cập nhật, tiêu đề + lời nhắn từ config + một nút. Không có X (bắt buộc cập nhật). */
    PopupForceUpdate = PopupForceUpdate.extend({
        initGui: function () {
            this._super();
            var P = RP.PP, C = RP.D.PP, self = this;
            var bg = this._rootNode.getChildByName("bg");
            var lbTitle = bg ? bg.getChildByName("lbTitle") : null;
            var lbBtn = this.btnOk ? this.btnOk.getChildByName("lbUpdate") : null;
            if (bg) bg.setVisible(false);
            var w = P.W, inner = w - 2 * P.PAD_X;
            var tt = RP.ppText(lbTitle ? lbTitle.getString() : "NOTIFICATION", true, P.TITLE, C.TITLE, inner);
            var capTop = P.TOP + P.BADGE + P.BADGE_GAP, bodyTop = capTop + P.CAP * tt.ppSize + P.BODY_GAP;
            // lời nhắn dài bất thường: thu chữ, thẻ không tràn màn
            var maxH = Math.max(160, P.BODY_MAX - (1920 - cc.winSize.height));
            var lay = RP.ppBody(this.lbContent ? this.lbContent.getString() : "", inner, maxH);
            var btnTop = bodyTop + lay.tall + P.TEXT_GAP, h = Math.round(btnTop + P.BTN_H + P.BOTTOM);
            var card = RP.ppCard(this, w, h);
            RP.ppBadge(card, "upd");
            RP.ppCapTop(tt, w / 2, card.top(capTop));
            card.addChild(tt, 4);
            RP.ppBodyPut(card, lay, card.top(bodyTop), inner);
            var ok = RP.ppButton(card, lbBtn ? lbBtn.getString() : "UPDATE", P.BTN_W1, "main",
                function () { self.onTouchUIEndEvent(self.btnOk); });
            ok.setPosition(w / 2, card.top(btnTop + P.BTN_H / 2));
        }
    });

    /** Chấm điểm: X, năm sao vàng bật ra lần lượt, lời cảm ơn, nút RATE GAME xanh lá dịu (mockup biến thể B, anh 07/12). */
    PopupRateApp = PopupRateApp.extend({
        initGui: function () {
            this._super();
            var P = RP.PP, R = P.RATE, K = RP.K, self = this;
            var bg = this._rootNode.getChildByName("bg");
            var lbContent = bg ? bg.getChildByName("lbContent") : null;
            var lbBtn = this.btnOk ? this.btnOk.getChildByName("lbRate") : null;
            if (bg) bg.setVisible(false);
            var w = P.W, inner = w - 2 * R.PAD_X;
            var bodyTop = R.STAR_TOP + R.STAR + R.STAR_GAP;
            var lay = RP.ppBody(lbContent ? lbContent.getString() : "", inner, 0, R.BODY, R.BODY_LH);
            var btnTop = bodyTop + lay.tall + R.TEXT_GAP, h = Math.round(btnTop + R.BTN_H + R.BOTTOM);
            var card = RP.ppCard(this, w, h);
            RP.ppClose(card, w, h, function () { self.onTouchUIEndEvent(self.btnClose); });
            var full = R.STAR / 200;    // ảnh 2x 200
            for (var i = 0; i < 5; i++) {
                var star = new cc.Sprite(K.STAR_GOLD);
                star.setPosition(w / 2 + (i - 2) * R.PITCH, card.top(R.STAR_TOP + R.STAR / 2));
                // Bật ra lần lượt sau khi thẻ zoom xong (BasePopup ZOOM 0,3 s).
                star.setScale(0);
                star.runAction(cc.sequence(cc.delayTime(0.28 + i * 0.07),
                    cc.scaleTo(0.32, full).easing(cc.easeBackOut())));
                card.addChild(star, 4);
            }
            RP.ppBodyPut(card, lay, card.top(bodyTop), inner);
            var ok = RP.ppButton(card, lbBtn ? lbBtn.getString() : "RATE GAME", R.BTN_W, "green",
                function () { self.onTouchUIEndEvent(self.btnOk); }, R.BTN_H, R.BTN_TEXT);
            ok.setPosition(w / 2, card.top(btnTop + R.BTN_H / 2));
        }
    });

    /**
     * Game mới: mockup PA2 "FULL-BLEED ART" (anh chọn 02/12/2026), dựng ở RP.ngBuild. Texture do
     * GuiRetroGamesPortrait.loadNewGames nạp: tranh dọc imgUrlPortrait, thiếu / hỏng thì banner ngang imgUrl.
     */
    PopupNewGame = PopupNewGame.extend({
        initGui: function (texture, gameData) {
            this._super(texture, gameData);
            var nd = this._rootNode.getChildByName("ndCenter");
            var lbBtn = this.btnPlay ? this.btnPlay.getChildByName("lbPlay") : null;
            if (nd) nd.setVisible(false);
            RP.ngBuild(this, texture, gameData || {}, lbBtn ? lbBtn.getString() : "PLAY");
        }
    });
}

/* == MY GAMES / ADD GAMES trên menu dọc (anh 12-13/12/2026, mockup menu_add_v3 đã duyệt) =================================
 * "Bản base android và base ios tôi muốn làm thêm tính năng add files như bản lite, gắn trực tiếp trên menu game" -> 1A:
 * ô MY GAMES trong bảng chọn hệ máy của nút RETRO (EmulatorSystems id "mygames", nhóm retro). Lưới MY GAMES:
 *  - hàng thanh lọc: chip ALL + từng hệ máy ĐANG CÓ game, chọn 1 hoặc nhiều (CacheKey MG_FILTER, rỗng = ALL);
 *  - thanh ADD GAMES rộng hết lưới (không nằm trong nhóm nào - anh: "ô add game ... đứng ở khu nes như là add nes");
 *  - game xếp theo nhóm hệ máy (MyGames.SYS_ORDER), mỗi nhóm một nhãn + hàng mới, ô dồn trái; nhãn hệ máy góc phải ô;
 *  - game vừa nhập: nhãn NEW góc trái tới khi chơi lần đầu hoặc quá NEW_DAYS ngày; nhập xong tự mở MY GAMES, mở lọc cho
 *    hệ máy của game mới, cuộn tới và nháy ô (anh: "các file đó làm sao có dấu hiệu vừa add").
 * Giao diện dùng chung Android (anh dặn): mọi thứ chỉ đi qua MyGames.bridge(); iOS = IOSLibrary (RGLibrary.mm, có sẵn
 * từ bản lite); Android = MyGamesAndroid (library/RGLibrary.java). APK chưa có lớp Java đó -> dò hỏng -> ô MY GAMES ẩn.
 * Thẻ bảng ADD GAMES theo bridge().features: iOS files / wifi / paste, Android files.
 * ===================================================================================================================== */
var MyGames = {
    SYS_ORDER: ["nes", "snes", "gb", "gbc", "gba", "genesis", "sms", "gg", "ps1"],
    LABEL: { nes: "NES", snes: "SNES", gb: "GB", gbc: "GBC", gba: "GBA", genesis: "GENESIS", sms: "SMS", gg: "GG", ps1: "PS1" },
    NEW_DAYS: 3,                 // nhãn NEW: tới lần chơi đầu, tối đa 3 ngày kể từ lúc nhập
    PULSE_MS: 120000,            // ô nhập trong 2 phút gần nhất: nháy lúc hiện ra
    FILTER_KEY: "MG_FILTER",
    F: "res/portrait/",
    _cache: null,

    /** Cầu native: iOS = IOSLibrary, Android = MyGamesAndroid (khi APK có RGLibrary.java). */
    bridge: function () {
        if (cc.sys.os === cc.sys.OS_IOS && typeof IOSLibrary !== "undefined" && IOSLibrary.active()) return IOSLibrary;
        if (cc.sys.os === cc.sys.OS_ANDROID && MyGamesAndroid.state === 1) return MyGamesAndroid;
        return null;
    },
    features: function () {
        var b = this.bridge();
        if (!b) return [];
        return b.features || ["files", "wifi", "paste"];
    },
    available: function () {
        return !!(GameUtils.PORTRAIT_PORTAL && this.bridge());
    },
    sysRank: function (s) {
        var i = this.SYS_ORDER.indexOf(s);
        return i < 0 ? this.SYS_ORDER.length : i;
    },
    label: function (s) { return this.LABEL[s] || String(s || "").toUpperCase(); },

    /** Mọi game đã nhập (không lọc), xếp theo hệ máy rồi tên. Nhớ tới lần invalidate() (sự kiện native / về từ game). */
    all: function () {
        if (this._cache) return this._cache;
        var b = this.bridge(), games = b ? (b.games().games || []) : [];
        games = games.filter(function (g) { return g && !g.free; });
        var self = this;
        games.sort(function (a, c) {
            var d = self.sysRank(a.system) - self.sysRank(c.system);
            if (d) return d;
            return String(a.name || "").toLowerCase() < String(c.name || "").toLowerCase() ? -1 : 1;
        });
        this._cache = games;
        return games;
    },
    invalidate: function () { this._cache = null; },

    /** Hệ máy đang có game (theo SYS_ORDER) - chip của thanh lọc. */
    systems: function () {
        var seen = {}, out = [], g = this.all();
        for (var i = 0; i < g.length; i++) if (!seen[g[i].system]) { seen[g[i].system] = 1; out.push(g[i].system); }
        return out;
    },
    filter: function () {
        var s = CacheUtils.getStringFromKey(this.FILTER_KEY, "");
        return s ? s.split(",") : [];
    },
    setFilter: function (arr) { CacheUtils.setStringFromKey(this.FILTER_KEY, (arr || []).join(",")); },
    /** Chạm chip: "all" = bỏ lọc; hệ máy = bật / tắt (tắt hết = ALL). */
    toggle: function (sys) {
        if (sys === "all") return this.setFilter([]);
        var f = this.filter(), i = f.indexOf(sys);
        if (i >= 0) f.splice(i, 1);
        else f.push(sys);
        this.setFilter(f);
    },
    /** Thêm hệ máy vào lọc đang bật (game vừa nhập phải thấy được); đang ALL thì thôi. */
    reveal: function (systems) {
        var f = this.filter();
        if (!f.length) return;
        for (var i = 0; i < systems.length; i++) if (f.indexOf(systems[i]) < 0) f.push(systems[i]);
        this.setFilter(f);
    },
    /** Bìa mặc định theo hệ máy = bìa của thư viện bản lite (anh 13/12: "icon loại máy và tag máy dùng như bản lite"). */
    cover: function (sys) {
        var s = sys === "gg" ? "sms" : (this.LABEL[sys] ? sys : "nes");
        return this.F + "mg_cover_" + s + ".jpg";
    },
    isNew: function (g) {
        return !(g.playedMs > 0) && g.addedMs > 0 && Date.now() - g.addedMs < this.NEW_DAYS * 86400000;
    },
    isFresh: function (g) { return g.addedMs > 0 && Date.now() - g.addedMs < this.PULSE_MS; },

    /** Danh sách cho lưới (EmulatorSystems.list): game đã lọc, object game kiểu "mygame". */
    list: function () {
        var f = this.filter(), g = this.all(), out = [];
        // Hệ máy trong lọc mà không còn game nào (vừa xoá game cuối của nó): bỏ khỏi lọc, hết thì về ALL. Không bỏ thì lưới
        // trống trơn dù còn game hệ khác, mà chip của hệ đó đã biến mất nên không bấm tắt được.
        if (f.length) {
            var has = {}, keep = [];
            for (var h = 0; h < g.length; h++) has[g[h].system] = true;
            for (h = 0; h < f.length; h++) if (has[f[h]]) keep.push(f[h]);
            if (keep.length !== f.length) { this.setFilter(keep); f = keep; }
        }
        for (var i = 0; i < g.length; i++) {
            if (f.length && f.indexOf(g[i].system) < 0) continue;
            // tên hiển thị: "_" thành dấu cách cho tên tệp ROM bẻ dòng được như tên game portal
            out.push({ type: "mygame", name: String(g[i].name || g[i].file || "Game").replace(/_+/g, " "), system: g[i].system, lib: g[i],
                       scene: "mygame:" + g[i].id, res: (g[i].cover && jsb.fileUtils.isFileExist(g[i].cover)) ? g[i].cover : this.cover(g[i].system) });
        }
        return out;
    },
    play: function (game) {
        var b = this.bridge();
        return !!(b && game && game.lib && b.play(game.lib.id));
    },
    rename: function (game, name) {
        var b = this.bridge();
        if (b && b.rename) b.rename(game.lib.id, name);
        this.invalidate();
    },
    remove: function (game) {
        var b = this.bridge(), ok = !!(b && b.remove(game.lib.id));
        this.invalidate();
        return ok;
    },
    /** Gỡ một bảng: anim = trượt xuống + mờ lớp tối (0,22 s) rồi gỡ; không anim thì gỡ ngay. */
    dropSheet: function (root, anim) {
        if (!root || !cc.sys.isObjectValid(root)) return;
        if (this._openSheet === root) this._openSheet = null;
        var pn = root.rpPanel, dm = root.rpDim;
        if (!anim || !pn) { root.removeFromParent(); return; }
        cc.eventManager.removeListeners(root);
        var box = pn.getBoundingBoxToWorld ? pn.getBoundingBoxToWorld() : null;
        var down = (box && box.height > 0) ? box.y + box.height + 20 : cc.winSize.height;
        pn.stopAllActions();
        pn.runAction(cc.moveBy(0.26, cc.p(0, -down)).easing(cc.easeCubicActionIn()));
        if (dm) dm.runAction(cc.fadeOut(0.26));
        root.runAction(cc.sequence(cc.delayTime(0.28), cc.removeSelf()));
    },
    /** Thông báo bay giữa màn của menu dọc (RP.flyText); accent = tên game tô màu. */
    toast: function (text, accent) {
        if (typeof RP !== "undefined" && RP.flyText) RP.flyText(text, accent);
        else if (typeof UIUtils !== "undefined" && UIUtils.flyText) { UIUtils.flyText(text); return; }
        // Đang mở bảng (ADD GAMES cao): thông báo bay ngay trên mép bảng thay vì giữa màn bị bảng đè (anh 13/12).
        var sh = this._openSheet;
        if (!sh || !cc.sys.isObjectValid(sh) || !sh.rpPanel) return;
        try {
            var h = gv.layerMgr.getLayerByIndex(LayerId.LAYER_LOADING).getChildByTag(UIUtils.FLY_TAG);
            var top = sh.rpPanel.getPositionY() + sh.rpPH / 2;
            if (h) h.setPositionY(Math.min(cc.winSize.height - 160, top + 90));
        } catch (e) { cc.log("MyGames toast: " + e); }
    },
    /** Câu báo kết quả một lượt nhập (sự kiện "import"): thêm / trùng / hỏng; rỗng khi người chơi huỷ. */
    importText: function (d) {
        if (!d || d.cancelled) return "";
        var parts = [], add = (d.added || []).length, dup = d.duplicates | 0, fail = d.failed || [];
        if (add) parts.push("Added " + add + (add === 1 ? " game" : " games"));
        if (dup) parts.push(dup + " already in My Games");
        if (fail.length) parts.push(fail.length + " failed" + (fail[0] && fail[0].reason ? ": " + fail[0].reason : ""));
        if (!parts.length)
            parts.push(d.source === "clipboard" ? "Nothing to paste. Copy a game file first." : "No game files found.");
        return parts.join(" · ");
    }
};


/* Cầu Android của MyGames: org/cocos2dx/javascript/library/RGLibrary - CHÉP TỪ BẢN android-lite-no-games (cùng tên hàm với
 * RGLibrary.mm iOS, có Wi-Fi Transfer RGWifiServer.java, "Mở bằng" / Chia sẻ, chế độ chơi ROM thư viện). Dò hai nhịp như cầu banner
 * (MyGameAds._probeBannerBridge): APK cũ thiếu lớp thì lời gọi jsb.reflection làm chết mạch setTimeout ngay dòng gọi, cờ
 * không lên 1 -> nhịp sau hạ -1, MyGames.available() false, ô MY GAMES không dựng. Dò lúc nạp file (trước khi menu dựng tab). */
var MyGamesAndroid = {
    CLS: "org/cocos2dx/javascript/library/RGLibrary",
    state: 0,
    features: ["files", "wifi"],
    _ls: [],
    _probe: function () {
        if (cc.sys.os !== cc.sys.OS_ANDROID || !cc.sys.isNative) { this.state = -1; return; }
        var self = this;
        setTimeout(function () {
            jsb.reflection.callStaticMethod(self.CLS, "libWifiState", "()Ljava/lang/String;");   // không tác dụng phụ
            self.state = 1;
        }, 0);
        setTimeout(function () { if (self.state !== 1) self.state = -1; }, 60);
    },
    games: function () {
        var r = null;
        try { r = JSON.parse(jsb.reflection.callStaticMethod(this.CLS, "libGetGames", "()Ljava/lang/String;") || "{}"); }
        catch (e) { r = {}; }
        if (!(r.games instanceof Array)) r.games = [];
        return r;
    },
    play: function (id) { return jsb.reflection.callStaticMethod(this.CLS, "libPlay", "(Ljava/lang/String;)Z", "" + id) === true; },
    remove: function (id) { return jsb.reflection.callStaticMethod(this.CLS, "libDelete", "(Ljava/lang/String;)Z", "" + id) === true; },
    rename: function (id, name) {
        jsb.reflection.callStaticMethod(this.CLS, "libRename", "(Ljava/lang/String;Ljava/lang/String;)V", "" + id, "" + name);
    },
    importFiles: function () { jsb.reflection.callStaticMethod(this.CLS, "libImportFromFiles", "()V"); },
    importClipboard: function () {},
    wifiStart: function () { jsb.reflection.callStaticMethod(this.CLS, "libWifiStart", "()V"); },
    wifiStop: function () { jsb.reflection.callStaticMethod(this.CLS, "libWifiStop", "()V"); },
    wifiState: function () {
        try { return JSON.parse(jsb.reflection.callStaticMethod(this.CLS, "libWifiState", "()Ljava/lang/String;") || "{}"); }
        catch (e) { return { on: false, url: "", error: "" }; }
    },
    addListener: function (fn) { if (fn && this._ls.indexOf(fn) < 0) this._ls.push(fn); },
    removeListener: function (fn) { var i = this._ls.indexOf(fn); if (i >= 0) this._ls.splice(i, 1); },
    _emit: function (event, data) {
        var ls = this._ls.slice();
        for (var i = 0; i < ls.length; i++) { try { ls[i](event, data || {}); } catch (e) { cc.log("MyGamesAndroid listener: " + e); } }
    }
};
// RGLibrary.java (bản lite) báo sự kiện qua IOSLibrary._onNative(event, data): bản dọc Android không nạp IOSLibraryUI.js,
// nên dựng cầu tối giản cùng tên chuyển sang MyGamesAndroid. iOS: IOSLibraryUI.js tự gán IOSLibrary thật (if không chạy).
if (typeof IOSLibrary === "undefined" && cc.sys.os === cc.sys.OS_ANDROID)
    var IOSLibrary = { _onNative: function (event, data) { MyGamesAndroid._emit(event, data); } };
MyGamesAndroid._probe();
if (typeof RP !== "undefined" && RP.toastKind && !RP.toastKind.rpMg) {
    RP.toastKind = (function (base) {
        var f = function (text) {
            var t = String(text).toUpperCase();
            if (/COULDN'T|CAN'T|FAILED|NO GAME FILES|NOTHING TO PASTE/.test(t)) return "warn";
            if (/^ADDED|^DELETED|^RENAMED|ALREADY IN MY GAMES/.test(t)) return "ok";
            return base(text);
        };
        f.rpMg = true;
        return f;
    })(RP.toastKind);
}

(function () {
    var P = GuiRetroGamesPortrait.prototype, base = {};
    ["rpGameRows", "tableCellSizeForIndex", "loadElementsInCell", "rpPaintTile", "openGameAt", "applySuggestRow",
     "onEnter", "onExit", "backToGameMenu", "paintCloudBadge", "rpPadRowH"].forEach(function (k) { base[k] = P[k]; });
    var MG = "mygames";

    /**
     * Màn TAP TO SEARCH / đang tìm (người chơi chưa bấm tìm, remote showSearchGames) đang hiện thì MY GAMES không vẽ gì - như
     * tab hệ chưa có game (14/12, Retro Console 1.2 lần mở thứ 2: chips + ADD GAMES + robot "No games yet" lộ sau nút tìm).
     */
    P.rpMgOn = function () {
        return this.currentSystem === MG && MyGames.available() && !this.rpMgGateUp();
    };
    P.rpMgGateUp = function () {
        return !!((this.btnSearch && this.btnSearch.isVisible()) || (this.panelSearching && this.panelSearching.isVisible()));
    };

    /** Mô hình hàng của lưới MY GAMES: chips / add / hdr (nhãn nhóm) / tiles (tối đa 3 chỉ số gameList). */
    P.rpMgRows = function () {
        var rows = [{ k: "chips" }, { k: "add" }], list = this.gameList || [], cur = null, row = null;
        if (list.length) rows.push({ k: "tip" });      // gợi ý giữ ô: luôn hiện khi có game (anh 13/12)
        for (var i = 0; i < list.length; i++) {
            if (list[i].system !== cur) {
                cur = list[i].system;
                rows.push({ k: "hdr", sys: cur });
                row = null;
            }
            if (!row || row.items.length >= this.MAX_COL) { row = { k: "tiles", items: [] }; rows.push(row); }
            row.items.push(i);
        }
        if (!list.length) rows.push({ k: "empty" });
        return rows;
    };
    P.rpMgRowH = function (r) {
        if (r.k === "chips") return this.rpMgChipsH || 96;
        if (r.k === "add") return 150;
        if (r.k === "hdr") return 70;
        if (r.k === "tip") return 58;
        if (r.k === "empty") {
            // Lòng bảng = đúng khung (anh 14/12: trống mà vẫn cuộn được, kéo lên khuất nút ADD GAMES). Trước đây tối thiểu 800
            // nên máy khung thấp có lòng bảng dài hơn khung. Cụm robot + chữ tự co cho vừa (rpMgBuildRow, nhánh "empty").
            var V = this.tableGames ? this.tableGames.getViewSize().height : 1200;
            return Math.max(1, Math.floor(V - (this.rpMgChipsH || 96) - 150));
        }
        return this.RP_CELL_H;
    };

    P.rpGameRows = function () {
        var tv = this.tableGames;
        if (!this.rpMgOn()) {
            if (tv && this.rpMgNoBounce) { tv.setBounceable(true); this.rpMgNoBounce = false; }
            // Nhập game (Mở bằng / Wi-Fi) lúc màn TAP TO SEARCH còn hiện: nhập xong tự sang MY GAMES (gameList = game đã
            // nhập) -> ô game lấp ló sau nút tìm. Chưa bấm tìm thì lưới trống như mọi tab; bấm tìm xong mới hiện (14/12).
            if (this.currentSystem === MG && this.rpMgGateUp()) return 0;
            return base.rpGameRows.call(this);
        }
        this.rpMg = this.rpMgRows();
        // Trống: tắt nảy -> lòng bảng bằng khung thì không kéo được, nút ADD GAMES đứng yên (anh 14/12).
        var empty = this.rpMg.length && this.rpMg[this.rpMg.length - 1].k === "empty";
        if (tv && empty !== !!this.rpMgNoBounce) { tv.setBounceable(!empty); this.rpMgNoBounce = empty; }
        return this.rpMg.length;
    };
    /** Trống: bỏ hàng đệm cuối bảng (chỗ thanh tab) - hàng "empty" đã phủ tới đáy khung, thêm đệm là lòng bảng dài hơn
     *  khung 236+ px nên vẫn cuộn được, kéo lên khuất nút ADD GAMES (anh 14/12). */
    P.rpPadRowH = function () {
        if (this.rpMgOn() && this.rpGameRows() && this.rpMg[this.rpMg.length - 1].k === "empty") return 0;
        return base.rpPadRowH.call(this);
    };
    P.tableCellSizeForIndex = function (table, idx) {
        if (this.rpMgOn() && !this.rpMgForce && this.rpMg && idx < this.rpMg.length)
            return cc.size(this.TABLE_GAMES_CELL_SIZE.width, this.rpMgRowH(this.rpMg[idx]));
        return base.tableCellSizeForIndex.call(this, table, idx);
    };
    P.applySuggestRow = function () {
        if (!this.rpMgOn()) return base.applySuggestRow.call(this);
        this.suggestCount = 0;
        this.rpCarFromFilter = true;
        this.rpSetFeatured([]);           // MY GAMES không có băng chuyền YOU MIGHT LIKE (mockup)
    };

    P.loadElementsInCell = function (cell, idx) {
        var on = this.rpMgOn(), rows = this.rpMg, row = (on && rows) ? rows[idx] : null;
        if (cell.rpMgNode) cell.rpMgNode.removeAllChildren();
        if (!row) return base.loadElementsInCell.call(this, cell, idx);
        var real = this.gameList, i, el;
        var games = (row.k === "tiles") ? row.items.map(function (j) { return real[j]; }) : [];
        this.gameList = games;
        this.rpMgForce = true;
        try { base.loadElementsInCell.call(this, cell, 0); }
        finally { this.gameList = real; this.rpMgForce = false; }
        var cellH = this.rpMgRowH(row);
        for (i = 0; i < cell.listElement.length; i++) {
            el = cell.listElement[i];
            var has = i < games.length;
            el.rpIndex = has ? row.items[i] : -1;
            el.icon.setVisible(has);
            if (el.name) el.name.setVisible(has);
            if (has) el.icon.setPositionY(cellH - this.RP_CELL_TOP - this.RP_TILE_H / 2);
        }
        if (row.k === "tiles") return;
        if (!cell.rpMgNode) {
            cell.rpMgNode = new cc.Node();
            cell.addChild(cell.rpMgNode, 20);
        }
        var nd = cell.rpMgNode, W = cc.winSize.width, gx0 = this.rpColumnX(0) - this.RP_TILE_W / 2;
        var gw = 3 * this.RP_TILE_W + 2 * this.RP_TILE_GAP;
        if (row.k === "chips") this.rpMgBuildChips(nd, gx0, gw, cellH);
        else if (row.k === "add") this.rpMgBuildAdd(nd, W / 2, cellH / 2, gw);
        else if (row.k === "hdr") this.rpMgBuildHdr(nd, W / 2, cellH / 2 - 6, gw, MyGames.label(row.sys));
        else if (row.k === "tip") this.rpMgBuildTip(nd, W / 2, cellH / 2 + 2, gw);
        else if (row.k === "empty") {
            // Màn trống (anh 13/12 "có hình ảnh cho sống động, tương tự bên lite"): robot của thư viện lite vẽ lại kiểu menu D.
            var bot = new cc.Sprite(MyGames.F + "rp_mg_empty.webp");
            bot.setScale(540 / bot.getContentSize().width);    // anh 13/12: "hơi to, bé lại xíu" rồi "cho to ra thêm" -> 540
            // cụm robot + 2 dòng chữ căn giữa phần THẤY ĐƯỢC của hàng (trừ thanh dock che đáy khung). Hàng giờ cao đúng phần
            // khung còn lại (rpMgRowH): khung thấp thì co robot cho vừa, chữ giữ cỡ (anh 14/12).
            var dock = this.tabBarInset ? this.RP_MENU_PAD : 0, room = cellH - dock - 24;
            var bh = bot.getContentSize().height * bot.getScale();
            if (bh + 190 > room) { bot.setScale(bot.getScale() * Math.max(0.35, (room - 190) / bh)); bh = bot.getContentSize().height * bot.getScale(); }
            var gh = bh + 190, gy = dock + (cellH - dock) / 2 + gh / 2;
            bot.setPosition(W / 2, gy - bh / 2);
            bot.runAction(cc.sequence(cc.moveBy(1.4, 0, 10).easing(cc.easeSineInOut()),
                                      cc.moveBy(1.4, 0, -10).easing(cc.easeSineInOut())).repeatForever());
            nd.addChild(bot);
            var t1 = new ccui.Text("No games yet", res.FONT_MENU_NAME, 58);
            t1.setColor(RP.D.TILE_NAME);
            t1.setPosition(W / 2, gy - bh - 62);
            nd.addChild(t1);
            var t2 = new ccui.Text("Import your own game files to play them here.", res.FONT_MENU_NAME, 36);
            t2.setColor(RP.D.TILE_NAME);
            t2.setOpacity(165);
            t2.setPosition(W / 2, gy - bh - 134);
            nd.addChild(t2);
        }
    };

    /** Gợi ý giữ ô - bản nhẹ (anh 13/12 "hướng dẫn hold nên nhẹ nhàng hơn"): không nền viên, một dòng chữ mờ cỡ nhỏ
     *  màu chữ tên ô + tay nhỏ. Luôn hiện khi lưới có ít nhất 1 game (rpMgRows), không có nút tắt. */
    P.rpMgBuildTip = function (nd, cx, cy, gw) {
        var F = MyGames.F, col = RP.D.TILE_NAME;
        var t = new ccui.Text("Hold a game to rename or delete", "res/fonts/font_rubik.ttf", 26);
        t.setColor(col);
        t.setOpacity(150);
        var hand = new cc.Sprite(F + "rp_mg_ic_hold.webp");
        hand.setScale(30 / hand.getContentSize().height);
        hand.setColor(col);
        hand.setOpacity(150);
        var tw = t.getContentSize().width, hw = hand.getContentSize().width * hand.getScale(), gap = 10;
        var x0 = cx - (hw + gap + tw) / 2;
        hand.setPosition(x0 + hw / 2, cy);
        t.setPosition(x0 + hw + gap + tw / 2, cy + 1);
        nd.addChild(hand);
        nd.addChild(t);
    };
    /** Ô chạm trong bảng (như rpCardHitArea): không nuốt chạm để bảng vẫn cuộn; bảng đã kéo thì bỏ cú bấm. */
    P.rpMgHit = function (parent, node, w, h, fn) {
        var self = this, hit = new ccui.Widget();
        hit.setAnchorPoint(0.5, 0.5);
        hit.setContentSize(w, h);
        hit.setPosition(node.getPosition());
        hit.setTouchEnabled(true);
        hit.setSwallowTouches(false);
        hit.setPropagateTouchEvents(false);
        hit.addTouchEventListener(function (s, type) {
            var down = (type === ccui.Widget.TOUCH_BEGAN) ||
                       (type === ccui.Widget.TOUCH_MOVED && s.isHighlighted() && !self.tableGames.isTouchMoved());
            node.setScale(down ? 0.95 : 1);
        });
        hit.addClickEventListener(function () {
            if (self.tableGames.isTouchMoved() || Math.abs(self.rpFlingSpeed()) >= self.RP_FLING_CATCH_V) return;
            fn();
        });
        parent.addChild(hit, 5);
        return hit;
    };

    /** Hàng chip lọc: ALL + hệ máy đang có game; xuống dòng khi tràn. Cao hàng ghi vào rpMgChipsH (dựng lần đầu thì nạp lại). */
    P.rpMgBuildChips = function (nd, x0, gw, cellH) {
        var self = this, f = MyGames.filter(), ids = ["all"].concat(MyGames.systems());
        var CH = 60, GAP = 14, LINE = CH + 16, x = 0, line = 0, items = [];
        for (var i = 0; i < ids.length; i++) {
            var id = ids[i], lit = (id === "all") ? !f.length : f.indexOf(id) >= 0;
            var txt = new ccui.Text(id === "all" ? "ALL" : MyGames.label(id), res.FONT_MENU_NAME, 28);
            var tw = txt.getContentSize().width, w = tw + (lit ? 74 : 52);
            if (x > 0 && x + w > gw) { x = 0; line++; }
            items.push({ id: id, lit: lit, txt: txt, w: w, x: x, line: line });
            x += w + GAP;
        }
        var need = (line + 1) * LINE + 20;
        if (need !== (this.rpMgChipsH || 96)) {
            this.rpMgChipsH = need;
            setTimeout(function () { if (self.tableGames) self.tableGames.reloadData(); }, 0);
        }
        items.forEach(function (it) {
            var cx = x0 + it.x + it.w / 2, cy = cellH - 10 - CH / 2 - it.line * LINE;
            var chip = new cc.Node();
            chip.setPosition(cx, cy);
            var bg = RP.s9({ file: MyGames.F + (it.lit ? "rp_mg_chip_on.webp" : "rp_mg_chip_off.webp"),
                             cap: [34, 10, 110, 52], k: 72 / CH }, it.w, CH);
            chip.addChild(bg);
            it.txt.setColor(it.lit ? cc.color(20, 24, 40) : cc.color(235, 236, 240));
            var tx = 0;
            if (it.lit) {
                var ck = new cc.Sprite(MyGames.F + "rp_mg_check.webp");
                ck.setScale(22 / ck.getContentSize().height);
                ck.setPosition(-it.w / 2 + 30, 0);
                chip.addChild(ck);
                tx = 11;
            }
            it.txt.setPosition(tx, 1);
            chip.addChild(it.txt);
            nd.addChild(chip);
            self.rpMgHit(nd, chip, it.w + 8, CH + 12, function () {
                MyGames.toggle(it.id);
                self.rpMgRefresh(false);
            });
        });
    };

    P.rpMgBuildAdd = function (nd, cx, cy, gw) {
        var self = this, bar = new cc.Sprite(MyGames.F + "rp_mg_add_bar.webp");
        bar.setScale(gw / bar.getContentSize().width);
        bar.setPosition(cx, cy);
        nd.addChild(bar);
        this.rpMgHit(nd, bar, gw, bar.getContentSize().height * bar.getScale() + 10, function () { self.rpMgOpenAdd(); });
    };

    P.rpMgBuildHdr = function (nd, cx, cy, gw, text) {
        var t = new ccui.Text(text.split("").join(" "), res.FONT_MENU_NAME, 26);
        t.setColor(RP.D.TILE_NAME);
        t.setPosition(cx, cy);
        nd.addChild(t);
        var half = t.getContentSize().width / 2 + 22, len = gw / 2 - half;
        [-1, 1].forEach(function (s) {
            var ln = new cc.LayerColor(cc.color(RP.D.TILE_NAME.r, RP.D.TILE_NAME.g, RP.D.TILE_NAME.b, 90), len, 2);
            ln.setPosition(s < 0 ? cx - half - len : cx + half, cy - 1);
            nd.addChild(ln);
        });
    };

    /** Ô game đã nhập: nhãn hệ máy góc phải, NEW góc trái, nháy nếu vừa nhập. Ô thường: giấu các thứ đó. */
    P.rpPaintTile = function (el, game) {
        base.rpPaintTile.call(this, el, game);
        var mine = game && game.type === "mygame";
        if (el.rpMgSys) el.rpMgSys.setVisible(mine);
        if (el.rpMgNew) el.rpMgNew.setVisible(false);
        if (!mine) return;
        var s = this.RP_ICON_SCALE, z = el.icon.getContentSize();
        var tw = this.RP_TILE_W / s, th = this.RP_TILE_H / s, top = z.height / 2 + th / 2, right = z.width / 2 + tw / 2;
        var left = z.width / 2 - tw / 2, FONT = "res/fonts/font_rubik.ttf";
        // Nhãn hệ máy kiểu lite: viên vàng tag_pill (9-slice 40) chữ Rubik đậm màu mực, góc phải trên ô (mockup v3).
        if (!el.rpMgSys) {
            el.rpMgSys = new cc.Node();
            el.icon.addChild(el.rpMgSys, 12);
        }
        var b = el.rpMgSys;
        b.removeAllChildren();
        var lt = new ccui.Text(MyGames.label(game.system), FONT, 24);
        lt.setColor(cc.color(46, 12, 64));
        var bw = Math.max(64, lt.getContentSize().width + 26), bh = 40;
        var pill = RP.s9({ file: MyGames.F + "rp_mg_tag.webp", cap: [40, 40, 135, 10], k: 90 / bh }, bw, bh);
        b.addChild(pill);
        lt.setPosition(0, 1);
        b.addChild(lt);
        b.setScale(1 / s);
        b.setPosition(right - (bw / 2 + 10) / s, top - (bh / 2 + 10) / s);
        // NEW (anh 13/12 "tag new chìm quá, thay tag khác nhìn rõ ràng"): viên đỏ-cam viền trắng chữ trắng (Codex rp_mg_newtag),
        // góc trái trên, nghiêng sẵn trong ảnh. Cao 46 đv trên ô 280.
        if (MyGames.isNew(game.lib)) {
            if (!el.rpMgNew) {
                el.rpMgNew = new cc.Sprite(MyGames.F + "rp_mg_newtag.webp");
                el.icon.addChild(el.rpMgNew, 13);
            }
            var n = el.rpMgNew, k = 46 / n.getContentSize().height / s;
            n.stopAllActions();
            n.setVisible(true);
            n.setScale(k);
            n.setPosition(left + (n.getContentSize().width * k / 2) + 6 / s, top - (n.getContentSize().height * k / 2) - 6 / s);
            if (MyGames.isFresh(game.lib))
                n.runAction(cc.sequence(cc.scaleTo(0.25, k * 1.2), cc.scaleTo(0.25, k)).repeat(4));
        }
        // bỏ nháy vàng cả ô (anh 13/12: mở lại app thấy ô nhấp nháy màu không hiểu vì sao); game mới chỉ nảy nhãn NEW
    };

    /** Game tự nhập đã nằm trên máy: không có huy hiệu "chưa tải" của game CDN. */
    P.paintCloudBadge = function (element, game) {
        if (game && game.type === "mygame") { if (element.cloud) element.cloud.setVisible(false); return; }
        return base.paintCloudBadge.call(this, element, game);
    };

    /** Ô chạm của thẻ (bản cha rpCardHitArea) + bấm giữ 0,5 s trên game tự nhập -> menu Play / Rename / Delete. */
    P.rpCardHitArea = function (el, w, h, x, y) {
        var self = this, timer = null;
        var hit = new ccui.Widget();
        hit.setAnchorPoint(0, 0);
        hit.setContentSize(w, h);
        hit.setPosition(x, y);
        hit.setTouchEnabled(true);
        hit.setSwallowTouches(false);
        hit.setPropagateTouchEvents(false);
        var stop = function () { if (timer) { clearTimeout(timer); timer = null; } };
        hit.addTouchEventListener(function (sender, type) {
            var pressed = false;
            if (type === ccui.Widget.TOUCH_BEGAN) {
                el.rpCatch = Math.abs(self.rpFlingSpeed()) >= self.RP_FLING_CATCH_V;
                el.rpLong = false;
                pressed = !el.rpCatch;
                stop();
                var g = el.rpIndex >= 0 && self.gameList ? self.gameList[el.rpIndex] : null;
                if (pressed && g && g.type === "mygame") {
                    timer = setTimeout(function () {
                        timer = null;
                        if (!cc.sys.isObjectValid(sender) || !sender.isHighlighted() || self.tableGames.isTouchMoved()) return;
                        el.rpLong = true;
                        (el.rpImg || el.icon).setColor(cc.WHITE);
                        self.rpMgOpenGameMenu(g);
                    }, 500);
                }
            } else if (type === ccui.Widget.TOUCH_MOVED) {
                pressed = !el.rpCatch && !el.rpLong && sender.isHighlighted() && !self.tableGames.isTouchMoved();
                if (!pressed) stop();
            } else {
                stop();
            }
            (el.rpImg || el.icon).setColor(pressed ? self.RP_PRESS_TINT : cc.WHITE);
        });
        hit.addClickEventListener(function () {
            if (el.rpLong) { el.rpLong = false; return; }
            if (el.rpIndex >= 0) self.onGameClick(self.tableGames, el.rpIndex);
        });
        el.icon.addChild(hit, -4);
        return hit;
    };

    P.openGameAt = function (index) {
        var g = this.gameList && this.gameList[index];
        if (g && g.type === "mygame") {
            // Như lite (RGL.openAdThen) và game portal: qua quảng cáo mở game (van lượt miễn phí / giãn cách / Premium iOS).
            this.showOpenAdThen(function () { if (!MyGames.play(g)) MyGames.toast("Couldn't open " + g.name + ".", g.name); });
            return;
        }
        return base.openGameAt.call(this, index);
    };

    /** Dựng lại lưới MY GAMES (lọc / nhập / về từ game). scrollToNew: cuộn tới game nhập gần nhất. */
    P.rpMgRefresh = function (scrollToNew) {
        MyGames.invalidate();
        if (!this.rpMgOn()) return;
        // reloadData đưa bảng về đầu: nhớ quãng đã cuộn tính từ đỉnh rồi đặt lại (anh 13/12: "xoá / rename thấy view load
        // lại và lên đầu"). Lòng bảng ngắn đi (xoá hết một nhóm, về trống) thì kẹp vào khoảng hợp lệ — không lơ lửng.
        var tv0 = this.tableGames, d = -1;
        if (tv0) d = tv0.getContentOffset().y - (tv0.getViewSize().height - tv0.getContainer().getContentSize().height);
        this.applySystemFilter();
        var tv1 = this.tableGames;
        if (tv1 && tv1 === tv0 && d > 0) {
            // KHÔNG gọi stopAnimatedContentOffset: engine gọi _animatedScrollAction->release() không kiểm null (CCScrollView.cpp:260)
            // -> không có cuộn động nào đang chạy là SIGSEGV (dính 13/12 khi Back đóng bảng / SAVE đổi tên).
            var lo = tv1.getViewSize().height - tv1.getContainer().getContentSize().height;
            tv1.setContentOffset(cc.p(0, Math.max(lo, Math.min(Math.max(0, lo), lo + d))), false);
        }
        if (!scrollToNew || !this.tableGames) return;
        var rows = this.rpMgRows(), target = -1, best = 0;
        for (var r = 0; r < rows.length; r++) {
            if (rows[r].k !== "tiles") continue;
            for (var j = 0; j < rows[r].items.length; j++) {
                var g = this.gameList[rows[r].items[j]];
                if (g && g.lib && g.lib.addedMs > best) { best = g.lib.addedMs; target = r; }
            }
        }
        if (target < 0) return;
        var tv = this.tableGames, y = 0, yt = 0;
        for (r = 0; r < target - 1; r++) y += this.rpMgRowH(rows[r]);      // giữ nhãn nhóm trong khung
        for (r = 0; r < target; r++) yt += this.rpMgRowH(rows[r]);
        var C = tv.getContainer().getContentSize().height, V = tv.getViewSize().height;
        // Hàng game mới đã nằm trọn trong phần thấy được (trừ phần thanh dock che dưới) -> đứng yên.
        var o = tv.getContentOffset().y, dock = this.tabBarInset ? this.RP_MENU_PAD : 0;
        var rowTop = C - yt, rowBot = rowTop - this.rpMgRowH(rows[target]);
        if (rowBot >= -o + dock && rowTop <= -o + V) return;
        // offset hợp lệ: [V - C, 0] khi lòng bảng dài hơn khung; ngắn hơn thì chỉ V - C (đỉnh lòng bảng sát đỉnh khung).
        tv.setContentOffset(cc.p(0, Math.max(V - C, Math.min(Math.max(0, V - C), V - C + y))), true);
    };

    /** Sự kiện native (IOSLibrary): "import" = vừa nhập xong -> mở MY GAMES, mở lọc cho hệ máy mới, cuộn tới, đóng bảng. */
    P.rpMgOnNative = function (event, data) {
        if (event === "wifi") return this.rpMgPaintWifi();
        if (event === "play") { if (data && data.ok === false) MyGames.toast("Couldn't open this game."); return; }
        if (event !== "import" && event !== "changed") return;
        MyGames.invalidate();
        if (event === "import") {
            var msg = MyGames.importText(data), added = !!(data && (data.added || []).length);
            // Files / Paste / Mở bằng: một lượt là xong -> đóng bảng TRƯỚC rồi mới báo, tin bay giữa màn (anh 13/12);
            // Wi-Fi: người chơi gửi nhiều tệp liền -> GIỮ bảng (đóng bảng = tắt máy chủ), tin bay trên mép bảng.
            if (added && this.rpMgSheet && data.source !== "wifi") this.rpMgCloseAdd(true);
            if (msg) MyGames.toast(msg);
            if (!added) { this.rpMgRefresh(false); return; }
            var g = MyGames.all(), sys = [];
            for (var i = 0; i < g.length; i++) if (MyGames.isFresh(g[i]) && sys.indexOf(g[i].system) < 0) sys.push(g[i].system);
            MyGames.reveal(sys);
            if (this.currentSystem !== MG && this.findSystemTab(MG)) this.selectSystem(MG);
            this.rpMgRefresh(true);
        } else {
            this.rpMgRefresh(false);
        }
    };

    P.onEnter = function () {
        base.onEnter.call(this);
        if (!MyGames.available()) return;
        var self = this;
        this.rpMgListener = function (e, d) { self.rpMgOnNative(e, d); };
        MyGames.bridge().addListener(this.rpMgListener);
    };
    P.onExit = function () {
        var b = MyGames.bridge();
        if (b && this.rpMgListener) b.removeListener(this.rpMgListener);
        this.rpMgListener = null;
        base.onExit.call(this);
    };
    P.backToGameMenu = function () {
        MyGames.invalidate();                 // vừa chơi: playedMs đổi -> nhãn NEW tắt
        return base.backToGameMenu.call(this);
    };

    /* -- Bảng ADD GAMES (mockup màn 3, anh 13/12 "bảng popup option add game ko giống demo"): tấm kim loại tối viền bạc +
     * tay nắm (rp_mg_sheet, 9-slice dựng đúng bề ngang ảnh để tay nắm không giãn), đầu bảng: mũi tên back / chữ chrome
     * ADD GAMES / nút "?"; thẻ (rp_mg_card): hai thẻ vuông Files + Wi-Fi (công tắc) một hàng, thẻ rộng Paste - Open In;
     * dòng hệ máy hỗ trợ. Thẻ theo MyGames.features() (Android chỉ Files -> một thẻ rộng). Bảng nằm trên thanh dock. ---- */
    P.rpMgOpenAdd = function () {
        if (this.rpMgSheet || !MyGames.bridge()) return;
        var self = this, b = MyGames.bridge(), W = cc.winSize.width, H = cc.winSize.height, F = MyGames.F;
        var FONT = "res/fonts/font_rubik.ttf", WHITE = cc.color(255, 255, 255), SOFT = cc.color(205, 208, 216);
        var feats = MyGames.features(), all = [
            { id: "files", ic: "files", t: "Import From Files",
              d: cc.sys.os === cc.sys.OS_ANDROID ? "Pick game files\non your device" : "Pick game files from\nthe Files app",
              fn: function () { b.importFiles(); } },
            { id: "wifi", ic: "wifi", t: "Wi-Fi Transfer", d: "Send games from\nyour computer", fn: function () { self.rpMgWifiToggle(); } },
            { id: "paste", ic: "paste", t: "Paste / Open In", d: "Use files copied or\nshared to the app", fn: function () { b.importClipboard(); } }
        ];
        var cards = all.filter(function (c) { return feats.indexOf(c.id) >= 0; });
        // tỉ lệ đo trên mockup màn 3 (theo bề ngang máy W): lề tấm 0,03W, lề trong 0,043W, khe 0,034W, thẻ vuông 0,43W,
        // thẻ rộng 0,29W, icon thẻ vuông 0,21W / thẻ rộng 0,19W, chữ tiêu đề thẻ ~0,041W, chữ phụ ~0,034W.
        var PW = W - 0.06 * W, PAD = 0.043 * W, GAP = 0.034 * W, CW2 = (PW - 2 * PAD - GAP) / 2, SQ = 0.37 * W, WIDE = 0.28 * W;
        // hàng thẻ: Files + Wi-Fi cùng hàng (vuông) nếu có cả hai; còn lại thẻ rộng
        var rows = [], pair = cards.filter(function (c) { return c.id === "files" || c.id === "wifi"; });
        if (pair.length === 2) rows.push({ sq: pair });
        cards.forEach(function (c) { if (pair.length !== 2 || (c.id !== "files" && c.id !== "wifi")) rows.push({ wide: c }); });
        var HEAD = 0.2 * W, HINT = 0.14 * W, bodyH = 0;
        rows.forEach(function (r) { bodyH += (r.sq ? SQ : WIDE) + GAP; });
        var PH = HEAD + bodyH + HINT;
        var dockTop = (this.bannerInsetY || 0) + this.RP_CAT_Y + this.RP_CAT_H / 2;
        var y0 = (this.rpCatBar ? dockTop : 0) + 14 + PH / 2;

        // phủ tối chỉ phần trên thanh dock: dock vẫn sáng như mockup
        var dimY = this.rpCatBar ? dockTop + 6 : 0;
        var root = new cc.Node(), dim = new cc.LayerColor(cc.color(0, 0, 0, 160), W, H - dimY);
        dim.setPositionY(dimY);
        root.addChild(dim);
        var panel = new cc.Node();
        root.addChild(panel);
        panel.addChild(P.rpMgPlate(PW, PH));
        var hits = [];
        var head = PH / 2 - 0.125 * W;            // mockup: tâm chữ cách mép trên tấm ~0,13W, tay nắm ở giữa
        var ttl = new cc.Sprite(F + "rp_mg_title_add.webp");
        ttl.setScale(0.44 * PW / ttl.getContentSize().width);
        ttl.setPosition(0, head);
        panel.addChild(ttl);
        var back = new cc.Sprite(F + "rp_mg_back.webp");
        back.setScale(0.065 * W / back.getContentSize().height);
        back.setPosition(-PW / 2 + 0.1 * W, head);
        panel.addChild(back);
        hits.push({ n: back, w: 110, h: 110, fn: function () { self.rpMgCloseAdd(true); } });
        var help = new cc.Sprite(F + "rp_mg_help.webp");
        help.setScale(0.075 * W / help.getContentSize().height);
        help.setPosition(PW / 2 - 0.1 * W, head);
        panel.addChild(help);
        hits.push({ n: help, w: 110, h: 110, fn: function () {
            var t = "Import game files you own: .nes .sfc .smc .gb .gbc .gba .md .gen .sms .gg" + (feats.indexOf("files") >= 0 ? " (or .zip)" : "");
            MyGames.toast(t);     // qua MyGames.toast: bảng đang mở thì bay trên mép bảng (anh 13/12)
        } });

        var card = function (c, w, h, wide) {
            var n = new cc.Node();
            n.addChild(RP.s9({ file: F + "rp_mg_card.webp", cap: [60, 60, 342, 284], k: 1.2 }, w, h));
            var ic = new cc.Sprite(F + "rp_mg_ic_" + c.ic + ".webp");
            var t = new ccui.Text(c.t, FONT, 0.044 * W);
            t.setColor(WHITE);
            var d = new ccui.Text(c.d, FONT, 0.036 * W);
            d.setTextHorizontalAlignment(cc.TEXT_ALIGNMENT_CENTER);
            d.setColor(SOFT);
            if (wide) {
                // mockup: icon bên trái (tâm ~0,23 bề ngang thẻ), cụm chữ canh giữa phần còn lại
                ic.setScale(0.17 * W / Math.max(ic.getContentSize().width, ic.getContentSize().height));
                ic.setPosition(-w / 2 + 0.23 * w, 0);
                var cx = -w / 2 + 0.62 * w;
                t.setPosition(cx, 0.06 * W);
                d.setPosition(cx, -0.05 * W);
            } else {
                // mockup: icon nửa trên (0,19W), tên ngay dưới icon, 2 dòng phụ dưới cùng
                ic.setScale(0.19 * W / Math.max(ic.getContentSize().width, ic.getContentSize().height));
                ic.setPosition(0, h / 2 - 0.1 * W);
                t.setPosition(0, -0.025 * W);
                d.setPosition(0, -h / 2 + 0.065 * W);
            }
            n.addChild(ic);
            n.addChild(t);
            n.addChild(d);
            n.rpSub = d;
            n.rpSubMaxW = (wide ? 0.7 : 1) * w - 36;      // chữ phụ dài (địa chỉ Wi-Fi) co lại cho vừa thẻ
            n.rpDesc = d.getString();
            if (c.id === "wifi") {
                var tog = new cc.Sprite(F + "rp_mg_tog_off.webp");
                tog.setScale(0.048 * W / tog.getContentSize().height);     // ảnh 260x128 (Codex 13/12), giữ bề ngang ~0,097 W như ảnh cũ
                tog.setPosition(w / 2 - 0.06 * W, h / 2 - 0.042 * W);
                n.addChild(tog);
                n.rpTog = tog;
                self.rpMgWifiCard = n;
            }
            return n;
        };
        var y = head - 0.085 * W;
        rows.forEach(function (r) {
            var h = r.sq ? SQ : WIDE;
            y -= h / 2;
            if (r.sq) {
                r.sq.forEach(function (c, i) {
                    var n = card(c, CW2, SQ, false);
                    n.setPosition((i ? 1 : -1) * (CW2 / 2 + GAP / 2), y);
                    panel.addChild(n);
                    hits.push({ n: n, w: CW2, h: SQ, fn: c.fn, press: true });
                });
            } else {
                var n = card(r.wide, PW - 2 * PAD, WIDE, true);
                n.setPosition(0, y);
                panel.addChild(n);
                hits.push({ n: n, w: PW - 2 * PAD, h: WIDE, fn: r.wide.fn, press: true });
            }
            y -= h / 2 + GAP;
        });
        var hint = new ccui.Text(cc.sys.os === cc.sys.OS_ANDROID
            ? "Supported: NES, SNES, GB, GBC, GBA,\nGenesis, SMS, Game Gear, PS1 (.pbp / .chd), .zip"
            : "Supported: NES, SNES, GB, GBC, GBA,\nGenesis, SMS, Game Gear, PS1.", FONT, 0.036 * W);
        hint.setTextHorizontalAlignment(cc.TEXT_ALIGNMENT_CENTER);
        hint.setColor(SOFT);
        hint.setPosition(0, -PH / 2 + HINT / 2 + 4);
        panel.addChild(hint);

        this.rpMgSheetTouch(root, panel, PW, PH, hits, function () { self.rpMgCloseAdd(true); }, null);
        this.addChild(root, 300);
        panel.setPosition(W / 2, -PH / 2);
        panel.runAction(cc.moveTo(0.36, cc.p(W / 2, y0)).easing(cc.easeExponentialOut()));
        dim.setOpacity(0);
        dim.runAction(cc.fadeTo(0.28, 160));
        root.rpPanel = panel;
        root.rpDim = dim;
        root.rpPH = PH;
        MyGames._openSheet = root;
        this.rpMgSheet = root;
        this.rpMgPaintWifi();
    };
    P.rpMgCloseAdd = function (anim) {
        var b = MyGames.bridge();
        if (b) b.wifiStop();
        if (this.rpMgSheet) MyGames.dropSheet(this.rpMgSheet, anim);
        this.rpMgSheet = null;
        this.rpMgWifiCard = null;
    };
    P.rpMgWifiToggle = function () {
        var b = MyGames.bridge();
        if (!b) return;
        if (b.wifiState().on) b.wifiStop();
        else b.wifiStart();
        var self = this;
        setTimeout(function () { self.rpMgPaintWifi(); }, 400);
    };
    /** Dòng phụ của thẻ Wi-Fi: đang bật -> địa chỉ để mở trên máy tính. */
    P.rpMgPaintWifi = function () {
        var n = this.rpMgWifiCard, b = MyGames.bridge();
        if (!n || !b) return;
        var st = b.wifiState();
        var got = (st.received && st.received.length) || 0;
        var head = got ? "Received " + got + (got > 1 ? " games" : " game") + " - open:" : "Open on computer:";
        n.rpSub.setString(st.on && st.url ? head + "\n" + st.url : (st.error || n.rpDesc));
        var sw = n.rpSub.getContentSize().width;
        n.rpSub.setScale(sw > n.rpSubMaxW ? n.rpSubMaxW / sw : 1);
        if (n.rpTog) n.rpTog.setTexture(MyGames.F + (st.on ? "rp_mg_tog_on.webp" : "rp_mg_tog_off.webp"));
    };
    /** Phím Back Android / nút back: bảng đang mở thì đóng bảng trước. */
    P.rpMgBack = function () {
        if (this.rpMgMenu) { this.rpMgCloseMenu(); return true; }
        if (!this.rpMgSheet) return false;
        this.rpMgCloseAdd();
        return true;
    };

    /* -- Bảng của một game (bấm giữ ô) - dựng theo demo Codex menu_demo.png (anh 13/12: "gui delete trông kì kì ... rename
     * cũng vậy, button giống nhau ko có điểm nhấn, nhờ codex vẽ và làm theo"). Tỉ lệ đo trên demo theo bề ngang máy W.
     * 1 menu: bìa lớn khung bạc + nhãn hệ máy, tên 2 dòng + dòng phụ; PLAY xanh / RENAME kính / DELETE viền đỏ (icon trái).
     * 2 đổi tên: bìa + "Rename Game", ô gõ lõm có nút xoá chữ, CANCEL kính | SAVE xanh.
     * 3 xoá: huy hiệu thùng rác đỏ phát sáng, tiêu đề 2 dòng, dòng phụ, CANCEL kính | DELETE đỏ. ---------------------- */
    var MGF = "res/fonts/font_rubik.ttf";
    /** Chữ một hoặc hai dòng (bẻ ở dấu cách cho hai dòng cân nhất), vẫn dài thì thu. */
    var mgText = function (str, size, maxW, color, lines) {
        var t = new ccui.Text(str, MGF, size);
        if (lines > 1 && t.getContentSize().width > maxW && str.indexOf(" ") > 0) {
            var ws = str.split(" "), best = null;
            for (var i = 1; i < ws.length; i++) {
                var a = ws.slice(0, i).join(" "), b = ws.slice(i).join(" ");
                var w = Math.max(new ccui.Text(a, MGF, size).getContentSize().width, new ccui.Text(b, MGF, size).getContentSize().width);
                if (!best || w < best.w) best = { w: w, s: a + "\n" + b };
            }
            t = new ccui.Text(best.s, MGF, size);
        }
        t.setTextHorizontalAlignment(cc.TEXT_ALIGNMENT_CENTER);
        t.setColor(color || cc.color(255, 255, 255));
        if (t.getContentSize().width > maxW) t.setScale(maxW / t.getContentSize().width);
        return t;
    };
    /** Khung 9-slice theo cỡ ảnh thật: lề ngang ex, lề dọc ey (px ảnh), kéo về đúng cao h. */
    var mgS9 = function (file, w, h, ex, ey) {
        var z = new cc.Sprite(file).getContentSize();
        return RP.s9({ file: file, cap: [ex, ey, z.width - 2 * ex, z.height - 2 * ey], k: z.height / h }, w, h);
    };
    /** Nút: nền (green|dark|danger|red) + icon trái + nhãn; cụm icon + nhãn canh giữa nút. */
    P.rpMgBtn = function (panel, hits, kind, w, h, x, y, icon, label, color, fn) {
        var W = cc.winSize.width, n = new cc.Node();
        n.addChild(mgS9(MyGames.F + "rp_mg_btn_" + kind + ".webp", w, h, 40, 34));
        var t = mgText(label, 0.054 * W, w - (icon ? 0.16 : 0.06) * W, color, 1);      // demo v2: cỡ chữ gần chữ thanh tab
        var tw = t.getContentSize().width * t.getScale(), iw = 0, gap = 0.025 * W, ic = null;
        if (icon) {
            ic = new cc.Sprite(MyGames.F + "rp_mg_ic_" + icon + ".webp");
            ic.setScale(0.06 * W / ic.getContentSize().height);
            iw = ic.getContentSize().width * ic.getScale();
        }
        var x0 = -(iw + (ic ? gap : 0) + tw) / 2;
        if (ic) {
            ic.setPosition(x0 + iw / 2, 0);
            n.addChild(ic);
        }
        t.setPosition(x0 + (ic ? iw + gap : 0) + tw / 2, 2);
        n.addChild(t);
        n.setPosition(x, y);
        panel.addChild(n);
        hits.push({ n: n, w: w, h: h, fn: fn, press: true });
        return n;
    };
    /** Bìa game giống ô trong lưới MY GAMES: tỉ lệ ô 313:280, viền ô (RP.D.TILE), nhãn hệ máy góc phải trên.
     *  size = bề ngang bìa; trả về node (rpH = cao bìa). */
    P.rpMgCoverBox = function (panel, g, size, x, y) {
        var nd = new cc.Node(), w = size, h = size * this.RP_TILE_H / this.RP_TILE_W;
        var file = (g.res && jsb.fileUtils.isFileExist(g.res)) ? g.res : MyGames.cover(g.system);
        var cv = new cc.Sprite(file), cz = cv.getContentSize();
        // cắt giữa theo tỉ lệ ô (như rpPaintTile)
        var k = Math.max(w / cz.width, h / cz.height), sw = w / k, sh = h / k;
        cv.setTextureRect(cc.rect((cz.width - sw) / 2, (cz.height - sh) / 2, sw, sh));
        cv.setScale(k);
        // bo góc thật: viền ô lưới tô góc bằng màu nền trang, đặt lên bảng tối lộ góc vuông trắng (anh 13/12)
        var R = 0.075 * w, st = new cc.DrawNode(), pts = [], cs = [[w / 2 - R, h / 2 - R, 0], [-w / 2 + R, h / 2 - R, 90],
            [-w / 2 + R, -h / 2 + R, 180], [w / 2 - R, -h / 2 + R, 270]];
        cs.forEach(function (c) {
            for (var i = 0; i <= 8; i++) {
                var a = (c[2] + i * 90 / 8) * Math.PI / 180;
                pts.push(cc.p(c[0] + R * Math.cos(a), c[1] + R * Math.sin(a)));
            }
        });
        st.drawPoly(pts, cc.color(255, 255, 255, 255), 0, cc.color(255, 255, 255, 0));
        var clip = new cc.ClippingNode(st);
        clip.addChild(cv);
        nd.addChild(clip);
        var rim = RP.s9({ file: MyGames.F + "rp_mg_frame.webp", cap: [40, 40, 123, 120], k: 40 / (R + 0.012 * w) }, w + 0.024 * w, h + 0.024 * w);
        nd.addChild(rim);
        // nhãn hệ máy cùng tỉ lệ với ô lưới (ô 313 đv: viên cao 40, chữ 24, cách mép 10)
        var q = w / this.RP_TILE_W;
        var lt = new ccui.Text(MyGames.label(g.system), MGF, 24 * q);
        lt.setColor(cc.color(46, 12, 64));
        var bw = Math.max(64 * q, lt.getContentSize().width + 26 * q), bh = 40 * q;
        var pill = RP.s9({ file: MyGames.F + "rp_mg_tag.webp", cap: [40, 40, 135, 10], k: 90 / bh }, bw, bh);
        pill.setPosition(w / 2 - bw / 2 - 10 * q, h / 2 - bh / 2 - 10 * q);
        nd.addChild(pill);
        lt.setPosition(pill.getPosition().x, pill.getPosition().y + 1);
        nd.addChild(lt);
        nd.setPosition(x, y);
        nd.rpH = h;
        panel.addChild(nd);
        return nd;
    };
    /** Khung bảng chung (tấm rp_mg_sheet + nút back + phủ tối trên dock); build(panel, hits, PW, PH) dựng nội dung. */
    /** back: hàm về bảng trước (có thì hiện mũi tên; bảng đầu không cần - chạm ngoài là đóng, anh 13/12).
     *  dir: 1 = sang bảng sau (bảng cũ trượt trái, bảng mới vào từ phải), -1 = về bảng trước; 0 = trượt từ dưới lên. */
    P.rpMgSheetOf = function (PH, build, back, dir) {
        var old = (dir && this.rpMgMenu && cc.sys.isObjectValid(this.rpMgMenu)) ? this.rpMgMenu : null;
        if (!old) this.rpMgCloseMenu();
        var self = this, W = cc.winSize.width, H = cc.winSize.height, F = MyGames.F;
        var PW = W - 0.06 * W;
        var dockTop = (this.bannerInsetY || 0) + this.RP_CAT_Y + this.RP_CAT_H / 2;
        var y0 = (this.rpCatBar ? dockTop : 0) + 14 + PH / 2, dimY = this.rpCatBar ? dockTop + 6 : 0;
        var root = new cc.Node(), dim = new cc.LayerColor(cc.color(0, 0, 0, 160), W, H - dimY);
        dim.setPositionY(dimY);
        root.addChild(dim);
        var panel = new cc.Node();
        root.addChild(panel);
        panel.addChild(P.rpMgPlate(PW, PH));
        var hits = [];
        if (back) {
            var bk = new cc.Sprite(F + "rp_mg_back.webp");
            bk.setScale(0.05 * W / bk.getContentSize().height);
            bk.setPosition(-PW / 2 + 0.085 * W, PH / 2 - 0.083 * W);
            panel.addChild(bk);
            hits.push({ n: bk, w: 110, h: 110, fn: back });
        }
        build(panel, hits, PW, PH);
        this.rpMgSheetTouch(root, panel, PW, PH, hits, function () { self.rpMgCloseMenu(true); }, back);
        this.addChild(root, 300);
        this.rpMgPanel = panel;
        this.rpMgPanelY = y0;
        root.rpPanel = panel;
        root.rpDim = dim;
        if (old) {
            // chuyển bảng: bảng cũ trượt ra một phía, bảng mới trượt vào từ phía kia; lớp tối giữ nguyên
            old.rpDim.setOpacity(0);
            old.rpPanel.stopAllActions();
            old.rpPanel.setCascadeOpacityEnabled(true);
            old.rpPanel.runAction(cc.spawn(cc.fadeOut(0.26), cc.moveBy(0.3, cc.p(-dir * W * 0.6, 0)).easing(cc.easeCubicActionInOut())));
            old.runAction(cc.sequence(cc.delayTime(0.31),
                cc.callFunc(function () { if (cc.sys.isObjectValid(old)) old.removeFromParent(); })));
            cc.eventManager.removeListeners(old);
            panel.setPosition(W / 2 + dir * W * 0.6, y0);
            panel.setCascadeOpacityEnabled(true);
            panel.setOpacity(0);
            panel.runAction(cc.spawn(cc.fadeIn(0.26), cc.moveTo(0.3, cc.p(W / 2, y0)).easing(cc.easeCubicActionInOut())));
        } else {
            panel.setPosition(W / 2, -PH / 2);
            panel.runAction(cc.moveTo(0.36, cc.p(W / 2, y0)).easing(cc.easeExponentialOut()));
            dim.setOpacity(0);
            dim.runAction(cc.fadeTo(0.28, 160));
        }
        root.rpPH = PH;
        MyGames._openSheet = root;
        this.rpMgMenu = root;
    };
    P.rpMgCloseMenu = function (anim) {
        if (this.rpMgMenu && cc.sys.isObjectValid(this.rpMgMenu)) MyGames.dropSheet(this.rpMgMenu, anim);
        this.rpMgMenu = null;
        this.rpMgEditing = false;
    };

    /** Tấm bảng: rp_mg_sheet cỡ gốc (k 1, góc bo sắc nét) + tay nắm rp_mg_handle vẽ riêng ở cỡ gốc giữa mép trên. */
    P.rpMgPlate = function (PW, PH) {
        var nd = new cc.Node(), F = MyGames.F;
        nd.addChild(RP.s9({ file: F + "rp_mg_sheet.webp", cap: [85, 85, 780, 414], k: 1 }, PW, PH));   // một viền bạc, ảnh đúng cỡ hiển thị (góc ~65 đv)
        var hd = new cc.Sprite(F + "rp_mg_handle.webp");
        hd.setPosition(0, PH / 2 - 38);
        nd.addChild(hd);
        return nd;
    };

    /**
     * Chạm của bảng (anh 13/12: "bàn phím mở thì không bấm được cancel / save, back là tắt gui"; "thêm kéo xuống để tắt"):
     * - món được chọn NGAY LÚC CHẠM theo vị trí bảng lúc đó (chạm khi bàn phím mở thì bàn phím đóng, bảng trượt về chỗ -
     *   xét lúc nhấc tay là lệch món hoặc tưởng chạm ngoài);
     * - đang gõ mà chạm ngoài bảng: chỉ đóng bàn phím, không tắt bảng;
     * - kéo bảng xuống > 25% cao (hoặc vuốt nhanh) thì tắt, chưa đủ thì bật về;
     * - phím Back: về bảng trước (back) hoặc tắt; đang gõ thì để hệ thống đóng bàn phím.
     */
    P.rpMgSheetTouch = function (root, panel, PW, PH, hits, close, back) {
        var self = this, st = null;
        var pick = function (p) {
            for (var i = hits.length - 1; i >= 0; i--) {
                var q = hits[i].n.getPosition();
                if (Math.abs(p.x - q.x) < hits[i].w / 2 && Math.abs(p.y - q.y) < hits[i].h / 2) return hits[i];
            }
            return null;
        };
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE, swallowTouches: true,
            onTouchBegan: function (touch) {
                if (st) return false;
                var p = panel.convertToNodeSpace(touch.getLocation());
                var inside = Math.abs(p.x) <= PW / 2 && Math.abs(p.y) <= PH / 2;
                st = { y0: touch.getLocation().y, py: panel.getPositionY(), t: Date.now(), inside: inside,
                       // iOS đóng phím (resignFirstResponder) TRƯỚC khi chuyển cú chạm cho cocos -> DidEnd đã chạy; chạm tới
                       // trong 0,4 s sau khi phím đóng vẫn coi là "đang gõ": chỉ đóng phím, chạm lần sau mới tắt bảng.
                       editing: !!self.rpMgEditing || Date.now() - (self.rpMgEditEndAt || 0) < 400,
                       hit: inside ? pick(p) : null, drag: false };
                if (st.editing) st.hit = null;
                if (st.hit && st.hit.press) st.hit.n.setScale(0.96);
                return true;
            },
            onTouchMoved: function (touch) {
                if (!st || !st.inside || st.editing) return;
                var dy = touch.getLocation().y - st.y0;
                if (!st.drag && dy < -16) {
                    st.drag = true;
                    if (st.hit && st.hit.press) st.hit.n.setScale(1);
                    st.hit = null;
                    panel.stopAllActions();
                    st.py = panel.getPositionY();
                    st.y0 = touch.getLocation().y;
                    dy = 0;
                }
                if (st.drag) panel.setPositionY(st.py + Math.min(0, dy));
            },
            onTouchEnded: function (touch) {
                var c = st;
                st = null;
                if (!c) return;
                if (c.hit && c.hit.press) c.hit.n.setScale(1);
                if (c.drag) {
                    var dy = touch.getLocation().y - c.y0, v = dy / Math.max(1, Date.now() - c.t);
                    if (dy < -PH * 0.25 || v < -1.2) close();
                    else panel.runAction(cc.moveTo(0.3, cc.p(panel.getPositionX(), c.py)).easing(cc.easeBackOut()));
                    return;
                }
                // bàn phím đang mở: chạm này chỉ để hệ thống đóng phím (anh 13/12: "bấm save lúc phím mở nhầm cái là loạn")
                if (c.editing) return;
                if (!c.inside) { close(); return; }
                if (c.hit && cc.pDistance(touch.getLocation(), touch.getStartLocation()) < 60) c.hit.fn();
            },
            onTouchCancelled: function () {
                if (st && st.hit && st.hit.press) st.hit.n.setScale(1);
                st = null;
            }
        }), root);
        cc.eventManager.addListener({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (key, event) {
                if (key === cc.KEY.back || key === cc.KEY.escape || key === cc.KEY.backspace) {
                    event.stopPropagation();
                    if (self.rpMgEditing) return;
                    (back || close)();
                }
            }
        }, root);
    };
    var mgSize = function (b) {
        if (!(b > 0)) return "";
        return b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB";
    };

    /** 1. Menu game: bìa + tên + PLAY / RENAME / DELETE. */
    P.rpMgOpenGameMenu = function (g, dir) {
        var self = this, W = cc.winSize.width, name = g.name || "Game";
        // demo v2: nút 0,834W x 0,105W cách 0,029W, nút đầu cách mép trên 0,363W, đáy 0,064W
        var BW = 0.834 * W, BH = 0.105 * W, GAP = 0.029 * W, top = 0.363 * W;
        var PH = top + 3 * BH + 2 * GAP + 0.064 * W;
        this.rpMgSheetOf(PH, function (panel, hits, PW) {
            var T = PH / 2, cs = self.RP_TILE_W, gap = 0.05 * W, hy = T - 0.2 * W;      // bìa = đúng cỡ ô lưới (anh 13/12)
            // cụm bìa + chữ canh giữa bảng (bảng đầu không còn nút back, anh 13/12)
            var tmax = 0.46 * W;
            var t = mgText(name, 0.058 * W, tmax, null, 2);
            t.setTextHorizontalAlignment(cc.TEXT_ALIGNMENT_LEFT);
            var sz = mgSize(g.lib && g.lib.sizeBytes);
            var st = mgText("Imported" + (sz ? " · " + sz : ""), 0.042 * W, tmax, cc.color(196, 200, 210), 1);
            var tw = Math.max(t.getContentSize().width * t.getScale(), st.getContentSize().width * st.getScale());
            var th = t.getContentSize().height * t.getScale(), sh = st.getContentSize().height * st.getScale(), sp = 0.012 * W;
            var gx = -(cs + gap + tw) / 2;
            self.rpMgCoverBox(panel, g, cs, gx + cs / 2, hy);
            var tx = gx + cs + gap, blockTop = hy + (th + sp + sh) / 2;
            t.setAnchorPoint(0, 1);
            t.setPosition(tx, blockTop);
            panel.addChild(t);
            st.setAnchorPoint(0, 1);
            st.setPosition(tx, blockTop - th - sp);
            panel.addChild(st);
            var y = T - top - BH / 2;
            self.rpMgBtn(panel, hits, "green", BW, BH, 0, y, "play", "PLAY", null, function () {
                self.rpMgCloseMenu();
                self.showOpenAdThen(function () { if (!MyGames.play(g)) MyGames.toast("Couldn't open " + name + ".", name); });
            });
            y -= BH + GAP;
            self.rpMgBtn(panel, hits, "dark", BW, BH, 0, y, "pencil", "RENAME", null, function () { self.rpMgOpenRename(g); });
            y -= BH + GAP;
            // icon + chữ đỏ dịu như demo (anh 13/12: "icon delete hơi đỏ, ko tinh tế"): thùng rác trắng nhuộm hồng đỏ
            var del = self.rpMgBtn(panel, hits, "danger", BW, BH, 0, y, "trash", "DELETE", cc.color(255, 110, 110), function () { self.rpMgOpenDelete(g); });
            del.getChildren()[1].setColor(cc.color(255, 120, 120));
        }, null, dir || 0);
    };

    /** 2. Đổi tên: bìa + "Rename Game", ô gõ (nút xoá chữ), CANCEL | SAVE. */
    P.rpMgOpenRename = function (g) {
        var self = this, W = cc.winSize.width, name = g.name || "Game";
        var BW = 0.85 * W, BH = 0.115 * W, FH = 0.1 * W, PH = 0.8 * W;      // demo v2
        this.rpMgEditVal = name;
        this.rpMgSheetOf(PH, function (panel, hits, PW) {
            // đầu bảng như bảng menu (demo màn 2): bìa trái, "Rename Game" bên phải
            var T = PH / 2, cs = self.RP_TILE_W, hy = T - 0.215 * W;
            var tt = mgText("Rename Game", 0.058 * W, 0.45 * W, null, 1), tw = tt.getContentSize().width * tt.getScale();
            var gx = Math.max(-(cs + 0.055 * W + tw) / 2, -PW / 2 + 0.14 * W);      // canh giữa, né nút back
            self.rpMgCoverBox(panel, g, cs, gx + cs / 2, hy);
            tt.setAnchorPoint(0, 0.5);
            tt.setPosition(gx + cs + 0.055 * W, hy);
            panel.addChild(tt);
            var fy = T - 0.443 * W;
            var fb = mgS9(MyGames.F + "rp_mg_field.webp", BW, FH, 40, 30);
            fb.setPosition(0, fy);
            panel.addChild(fb);
            var clr = new cc.Sprite(MyGames.F + "rp_mg_ic_clear.webp");
            clr.setScale(0.05 * W / clr.getContentSize().height);
            clr.setPosition(BW / 2 - 0.055 * W, fy);
            panel.addChild(clr, 4);
            var eb = null, FS = 0.052 * W, tx0 = -BW / 2 + 0.045 * W;
            // Nhãn lúc KHÔNG gõ (anh 13/12: "text khi unfocus bị thấp so với nền"): nhãn của EditBox lệch thấp, nên lúc thôi
            // gõ EditBox để trống, chữ do nhãn này vẽ, canh giữa hàng; lúc gõ ẩn nhãn, trả chữ cho EditBox (ô native giữa hàng).
            var lbl = new ccui.Text(name, MGF, FS);
            lbl.setAnchorPoint(0, 0.5);
            lbl.setPosition(tx0, fy);
            panel.addChild(lbl, 4);
            var paint = function () {
                var v = String(self.rpMgEditVal || "");
                lbl.setString(v || "Type a new name");
                lbl.setColor(v ? cc.color(255, 255, 255) : cc.color(150, 154, 166));
                var mw = BW - 0.17 * W, w0 = lbl.getContentSize().width;
                lbl.setScale(w0 > mw ? mw / w0 : 1);
            };
            paint();
            try {
                var S9 = (typeof ccui !== "undefined" && ccui.Scale9Sprite) ? ccui.Scale9Sprite : cc.Scale9Sprite;
                var ebg = new S9(MyGames.F + "rp_mg_field.webp");
                ebg.setOpacity(0);
                var ew = BW - 0.045 * W - 0.11 * W;
                eb = new cc.EditBox(cc.size(ew, FH * 0.8), ebg);
                eb.setPosition(tx0 + ew / 2, fy);
                if (cc.sys.os === cc.sys.OS_IOS) {
                    eb.setFontName && eb.setFontName("HelveticaNeue-Medium");
                    eb.setPlaceholderFontName && eb.setPlaceholderFontName("HelveticaNeue-Medium");
                }
                eb.setFontColor && eb.setFontColor(cc.color(255, 255, 255));
                eb.setFontSize && eb.setFontSize(Math.round(FS));
                eb.setPlaceHolder && eb.setPlaceHolder("");     // chữ gợi ý do nhãn riêng vẽ
                eb.setPlaceholderFontColor && eb.setPlaceholderFontColor(cc.color(150, 154, 166));
                eb.setMaxLength && eb.setMaxLength(60);
                // một dòng + phím Done: Enter không xuống dòng (Android 13/12: Enter chèn dòng mới, chữ bị đẩy lên khỏi ô)
                eb.setInputMode && eb.setInputMode(cc.EDITBOX_INPUT_MODE_SINGLELINE !== undefined ? cc.EDITBOX_INPUT_MODE_SINGLELINE : 6);
                eb.setReturnType && eb.setReturnType(cc.KEYBOARD_RETURNTYPE_DONE !== undefined ? cc.KEYBOARD_RETURNTYPE_DONE : 1);
                eb.setString("");
                // Bàn phím KHÔNG được che ô (anh 13/12): lúc gõ đẩy cả bảng lên cho ô nằm ~68% cao màn, gõ xong trả về.
                var quiet = false;
                // KHÔNG tự nâng bảng: iOS (CCEAGLView doAnimationWhenKeyboardMove) và Android (cửa sổ tự đẩy) đã đẩy màn
                // theo bàn phím, đồng bộ hoạt cảnh bàn phím; nâng thêm là chồng hai chuyển động (anh 13/12: giật, cao quá).
                // Nâng CẢ bảng lên ngay trên mép bàn phím (anh 13/12: "luôn phải hiện đủ cả popup trên bàn phím"); JS không
                // đọc được cao bàn phím nên ước lượng: iOS ~41% cao màn (gồm thanh gợi ý + vùng home), Android ~45%. Ô gõ đã
                // nằm trên phím thì iOS / Android không tự đẩy màn nữa -> chỉ còn một chuyển động.
                var KB = cc.sys.os === cc.sys.OS_IOS ? 0.41 : 0.45;
                var lift = function (up) {
                    var pn = self.rpMgPanel;
                    if (!pn || !cc.sys.isObjectValid(pn)) return;
                    var y = self.rpMgPanelY;
                    if (up) y = Math.max(y, cc.winSize.height * KB + 12 + PH / 2);
                    pn.stopAllActions();
                    pn.runAction(cc.moveTo(0.28, cc.p(W / 2, y)).easing(cc.easeCubicActionOut()));
                };
                eb.setDelegate({
                    editBoxEditingDidBegin: function (sender) {
                        self.rpMgEditing = true;
                        lbl.setVisible(false);
                        quiet = true;
                        sender.setString(String(self.rpMgEditVal || ""));
                        quiet = false;
                        lift(true);
                    },
                    editBoxTextChanged: function (sender, text) {
                        if (!quiet) self.rpMgEditVal = String(text).replace(/[\r\n]+/g, " ");
                    },
                    editBoxEditingDidEnd: function (sender) {
                        self.rpMgEditVal = String(sender.getString()).replace(/[\r\n]+/g, " ");
                        // xoá chữ của EditBox (nhãn riêng vẽ lúc không gõ) mà KHÔNG để TextChanged ghi "" vào tên
                        quiet = true;
                        sender.setString("");
                        quiet = false;
                        self.rpMgEditing = false;
                        self.rpMgEditEndAt = Date.now();
                        paint();
                        lbl.setVisible(true);
                        lift(false);
                    },
                    editBoxReturn: function (sender) { if (sender.getString()) self.rpMgEditVal = String(sender.getString()).replace(/[\r\n]+/g, " "); }
                });
                panel.addChild(eb, 3);
                self.rpMgEdit = eb;
            } catch (e) {
                cc.log("MyGames EditBox: " + e);
            }
            hits.push({ n: clr, w: 0.12 * W, h: FH, fn: function () { if (eb) eb.setString(""); self.rpMgEditVal = ""; paint(); } });
            var by = T - 0.65 * W, hw = (BW - 0.03 * W) / 2;
            self.rpMgBtn(panel, hits, "dark", hw, BH, -hw / 2 - 0.015 * W, by, null, "CANCEL", null, function () { self.rpMgCloseMenu(true); });
            self.rpMgBtn(panel, hits, "green", hw, BH, hw / 2 + 0.015 * W, by, null, "SAVE", null, function () {
                var v = String(self.rpMgEditVal || "").replace(/^\s+|\s+$/g, "");
                if (!v) { MyGames.toast("Name can't be empty."); return; }
                self.rpMgCloseMenu();
                if (v === name) return;
                MyGames.rename(g, v);
                MyGames.toast("Renamed to " + v + ".", v);
                self.rpMgRefresh(false);
            });
        }, function () { self.rpMgOpenGameMenu(g, -1); }, 1);
    };

    /** 3. Xoá: huy hiệu thùng rác đỏ, "Delete <tên>?", dòng phụ, CANCEL | DELETE đỏ. */
    P.rpMgOpenDelete = function (g) {
        var self = this, W = cc.winSize.width, name = g.name || "Game";
        var BW = 0.85 * W, BH = 0.115 * W, PH = 0.8 * W;      // demo v2
        this.rpMgSheetOf(PH, function (panel, hits, PW) {
            var T = PH / 2;
            var bd = new cc.Sprite(MyGames.F + "rp_mg_badge_trash.webp");
            bd.setScale(0.2 * W / bd.getContentSize().height);
            bd.setPosition(0, T - 0.166 * W);
            panel.addChild(bd);
            var t = mgText("Delete " + name + "?", 0.06 * W, BW - 0.1 * W, null, 2);
            t.setPosition(0, T - 0.347 * W);
            panel.addChild(t);
            var s = mgText("The game file will be removed\nfrom this device. Saves are kept.", 0.044 * W, BW - 0.1 * W,
                cc.color(196, 200, 210), 1);
            s.setPosition(0, T - 0.48 * W);
            panel.addChild(s);
            var by = T - 0.65 * W, hw = (BW - 0.03 * W) / 2;
            self.rpMgBtn(panel, hits, "dark", hw, BH, -hw / 2 - 0.015 * W, by, null, "CANCEL", null, function () { self.rpMgCloseMenu(true); });
            self.rpMgBtn(panel, hits, "red", hw, BH, hw / 2 + 0.015 * W, by, "trash", "DELETE", null, function () {
                self.rpMgCloseMenu();
                var ok = MyGames.remove(g);
                MyGames.toast(ok ? "Deleted " + name + "." : "Couldn't delete " + name + ".", name);
                self.rpMgRefresh(false);
            });
        }, function () { self.rpMgOpenGameMenu(g, -1); }, 1);
    };
})();
