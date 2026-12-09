// FILE: src/jsGames/Meowdoku/MDSettingPage.js
/**
 * MDSettingPage — trang Cài đặt (UI 'setting', scene setting_page), hàng "Lưu tiến độ" trong trang đó và trang chấm sao
 * (UI 'rate_us_v2', scene rate_us_page_v2) của Meowdoku 1.19.1. Script gốc gắn qua MDLayout.script, tên phương thức giữ
 * như GDScript (kết nối signal trong .tscn gọi thẳng sobj[tên]):
 *   setting/view/setting_page.gd              SettingPage (extends UIFrameWindow)
 *   account/view/other/save_progress_row.gd    SaveProgressRow (Control): Row.pressed -> phát row_pressed trên node
 *   rate_us/view/rate_us_page_v2.gd            RateUsPageV2 (extends UIFrameWindow)
 *
 * Hợp đồng (người gọi đã port):
 *   MDUI.show('setting') — nút bánh răng trang chủ (home_page.gd:1703-1706, MDHomePage._on_settings_btn_pressed).
 *   MDUI.show('setting', {is_game_mode: true, on_restart: fn, on_close: fn, on_pattern_changed: fn}) — nút Options trong
 *     màn chơi (base_game_page.gd:2751-2767, MDBaseGamePage._on_settings_btn_pressed). on_restart gọi khi bấm Restart,
 *     TRƯỚC khi trang bắt đầu đóng; on_close gọi khi phần đóng của GenericPopup chạy xong (on_hide :340-349);
 *     on_pattern_changed gọi sau mỗi lần đổi công tắc Pattern Mode. Hàm thiếu = Callable() rỗng (không gọi).
 *   MDUI.show('rate_us_v2') — trang thắng (game_win_page.gd:656-670, MDWinPage._run_rate_us_flow): trang phát
 *     'closed'({star_count, is_submitted}) trên node trang SAU khi phần đóng (GenericPopupV2 từ "Mark" tới hết) chạy xong;
 *     người gọi tự MDUI.hide('rate_us_v2'). X / back cứng: {star_count: 0, is_submitted: false}; Rate Us: {số sao, true}.
 * Bất đồng bộ (await -> callback, tham số cuối done): SettingPage.on_hide(done) (MDUI chờ), RateUsPageV2._close_with_anim(done);
 *   vòng chờ 0,3 s của RateUsPageV2.on_show chạy bằng update listener của trang (await process_frame).
 *
 * Nhóm control (MDAB): bgm_test 8 -> có công tắc Music (has_music_switch, bgm_test_config.gd:96-97); app_login 1 -> hiện
 *   hàng Save progress ở trang chủ (account_manager.gd:164-165, app_login_config.gd); is_vip 0 -> không ô Premium
 *   (purchase_manager.gd:246-248); vibrate_add 0 -> SETTING_TOGGLE / SETTING_CLOSE không rung (MDHaptic);
 *   settings_language 1 chỉ dùng cho Tracker (get_dlg_extra).
 * Dịch vụ nền tảng không có trên portal (giữ hành vi gốc khi plugin / SDK vắng mặt, ghi rõ từng chỗ):
 *   - UniKitManager: is_online = MDAds.is_online (portal: luôn true); check_cmp_required = false (không CMP) -> hàng
 *     Privacy Preference ẩn như người dùng không thuộc vùng CMP; get_version_name = MDState.APP_VERSION ('1.19.1').
 *   - HelpshiftManager (không có HelpshiftPlugin): request_unread / open_faq không làm gì (helpshift_manager.gd:31-48) —
 *     nút Feedback chỉ còn kiểm mạng (NETWORK_ERROR khi mất mạng).
 *   - AccountManager: chưa từng đăng nhập -> get_signed_in_channel() = '' (account_data.gd:17, :31-32). Bấm Save progress
 *     mở UI 'login' như gốc (:681-691); trang LOGIN (đăng nhập Google, scene account/*) không có trong bản clone -> chỉ log.
 *   - Ngôn ngữ: nút Language mở UI 'language' như gốc (:654-656); trang đó chưa có -> chỉ log.
 *   - Link Terms / Privacy: gốc OS.shell_open(UniKitManager.get_localized_privacy_url("https://oakevergames.com/...")).
 *     Theo lệ các game clone khác (BMSettingTab / MHSettingTab): Privacy mở chính sách của app (GameUtils.
 *     PRIVACY_POLICY_URL), Terms không có trang (không mở trang của Oakever) — xem open_policy_url.
 *   - PurchaseManager: không IAP -> is_vip_active false, get_vip_tier -1; vip_status_changed không bao giờ phát (bỏ nối).
 * Sửa lỗi gốc (ghi ở chỗ sửa):
 *   - RateUsPageV2: bấm X / Rate Us / back lần hai trong lúc phần đóng đang chạy thì _close_with_anim trả về ngay và
 *     closed phát NGAY (vd X rồi Rate Us -> trang thắng nhận "đã chấm N sao" thay vì đóng). Đang đóng thì bỏ qua cú bấm.
 *   - RateUsPageV2: người chơi chạm sao trong 0,3 s đầu bị vòng chờ ghi đè thành 5 sao — giữ lựa chọn của người chơi.
 *   - SettingPage.on_hide: trang được hiện lại giữa lúc đang đóng (on_show đặt _closing = false) thì coroutine cũ không
 *     ẩn trang / không gọi on_close khi đoạn mở chạy xong.
 * Bỏ: Tracker (track_btn_click / track_sw_click / track_sub_entry_click), NOTIFICATION_TRANSLATION_CHANGED (một ngôn ngữ;
 *   vẫn port _notification), ô Premium (purchase_settings_cell.tscn không có — control không tới).
 * Phụ thuộc lúc chạy: MDUI, MDLayout, MDInput, MDAnim, MDData, MDState, MDAB, MDSound, MDHaptic, MDRedDot, MDToast,
 *   MDTextFit (UnderlineLink trên 3 link), MDWidgets (BtnWithTag Rate Us, RedDot), MDAds (is_online).
 */
var MDSettingPage = (function () {
    // ------------------------------------------------------------------ hằng gốc
    var UI_SETTING = 'setting', UI_LANGUAGE = 'language', UI_LOGIN = 'login', UI_SUBSCRIPTION = 'subscription';   // ui_name.gd
    var PREMIUM_CELL_SIZE = [804, 200];                                                // setting_page.gd:17
    var PREMIUM_SP_H = 30.0;                                                           // :19
    var TOS_URL = 'https://oakevergames.com/tos.html';                                 // :620
    var PP_URL = 'https://oakevergames.com/pp.html';                                   // :628
    var NOTIFICATION_TRANSLATION_CHANGED = 2010;                                       // Node (Godot 4)
    var DLG = { SETTINGS: 'settings_dlg', OPTIONS: 'options_dlg', RATE: 'rate_dlg' };  // tracker.gd:73-76
    var DOT = { MUSIC_ENTRY: 'music_entry', MUSIC_SWITCH: 'music_switch', PATTERN_SWITCH: 'pattern_switch' };   // dot_name.gd
    var debug_force_show_cmp = false;                                                  // static var :11
    var VB = 'Root/Content/PanelContainer/VBoxContainer/';
    var GRID = VB + 'GridContainer/';
    // rate_us_page_v2.gd
    var RU_ANIM_NAME = 'GenericPopupV2';                                               // :24
    var RU_STAR_FILL_AT = 0.3;                                                         // :29
    var RU_DIALOG = 'Root/Content/Dialog/';
    // PANDOKU (anh duyệt 01/11, mockup D — layout do tools/md_panda.py match_setting_d dựng):
    //   - lưới 3 nút tròn 202 cách 60, chữ dưới nút (ô cao thêm TOGGLE_LABEL_H); People (giọng đọc) ẩn, Sound gánh luôn;
    //   - khung đặt đỉnh ở tâm màn - 463 (mockup 497/1920) cho logo sảnh lộ phía trên, màn thấp thì dời lên;
    //   - nút Cheat CHỈ ở gói test (như DC_CHEAT_PKGS / BM_CHEAT_PKGS: chuỗi gói lấy từ NativeUtils.getPackageNameJS nướng
    //     cứng trong JS, bản app khác dùng chung game CDN không bao giờ thấy); Back to Menu = về danh sách game portal.
    var MD_CHEAT_PKGS = ['com.app.test', 'com.app.test.portrait'];
    var TOGGLE_H_SEP = 60, TOGGLE_LABEL_H = 50, PATTERN_SP = 21, PANEL_TOP = -463;
    var SP6_GAME = 94, SP6_HOME = 92, LINK_FS = 29;                          // link Privacy mockup D: cỡ 29 (gốc fit tới 48)
    function cheatPkg() {
        var pkg = typeof NativeUtils !== 'undefined' && NativeUtils.getPackageNameJS ? NativeUtils.getPackageNameJS() : '';
        return MD_CHEAT_PKGS.indexOf(pkg) >= 0;
    }

    // ------------------------------------------------------------------ tiện ích
    function log(s) { if (typeof cc !== 'undefined' && cc.log) cc.log(s); }
    var _logged = {};
    function logOnce(s) { if (_logged[s]) return; _logged[s] = true; log(s); }
    function has(o, k) { return o !== null && o !== undefined && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k); }
    function dget(d, k, dv) { return has(d, k) && d[k] !== undefined && d[k] !== null ? d[k] : dv; }
    function num(v, dv) { return typeof v === 'number' && !isNaN(v) ? v : dv; }
    function tr(k) { return typeof MDData !== 'undefined' && MDData.tr ? MDData.tr(k) : k; }
    function fmt(s, a) { return typeof MDData !== 'undefined' && MDData.fmt ? MDData.fmt(s, a) : s; }
    function real(n) { return n && n.lazy ? n.need() : n; }
    /** Node đã dựng (không dựng chỗ giữ lười); chưa dựng -> null. */
    function live(n) { return n && n.lazy ? (n.real || null) : (n || null); }
    function setVis(n, v) { if (n) n.setProp('visible', !!v); }
    /** Control.visible (cờ của chính node, không xét cha) — đọc được cả trên chỗ giữ lười. */
    function isVis(n) { return !!n && n.getProp('visible') !== false; }
    function isFn(f) { return typeof f === 'function'; }                               // Callable.is_valid()
    /** await <AnimationPlayer>.animation_finished (một lần). */
    function onceFinished(an, fn) {
        var h = function () { an.off('animation_finished', h); fn(); };
        an.on('animation_finished', h);
    }
    /** Control.get_global_rect() trên canvas Godot (y xuống): [x, y, w, h]. */
    function globalRect(n) {
        n = real(n);
        var S = MDLayout.stageScale(), VH = MDLayout.view()[1];
        var a = n.convertToWorldSpace(cc.p(0, n.gh)), b = n.convertToWorldSpace(cc.p(n.gw, 0));
        var x0 = a.x / S, y0 = VH - a.y / S, x1 = b.x / S, y1 = VH - b.y / S;
        return [Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)];
    }
    /** Rect2.has_point */
    function hasPoint(r, p) { return p[0] >= r[0] && p[1] >= r[1] && p[0] < r[0] + r[2] && p[1] < r[1] + r[3]; }

    // ---- module ngoài (gọi lúc chạy; thiếu thì giá trị người dùng mới nhóm control)
    function gcall(g, m, args, dv) {
        if (!g || typeof g[m] !== 'function') { logOnce('MDSettingPage: thieu ham ' + m); return dv; }
        return g[m].apply(g, args || []);
    }
    function GS(m, args, dv) { return gcall(typeof MDState !== 'undefined' ? MDState : null, m, args, dv); }
    /** ABTestManager.<cfg>.<m>(...) */
    function ab(cfg, m, args, dv) {
        var c = typeof MDAB !== 'undefined' && MDAB ? MDAB[cfg] : null;
        return c ? gcall(c, m, args, dv) : dv;
    }
    function vib(pos) { if (typeof MDHaptic !== 'undefined' && MDHaptic.play_at) MDHaptic.play_at(pos); }   // VibrateManager.play_at
    function snd(kind) { if (typeof MDSound !== 'undefined' && MDSound.play) MDSound.play(kind); }
    function toast(key, host) { if (typeof MDToast !== 'undefined' && MDToast.popup) MDToast.popup(key, host); }   // Toast.popup
    function redDot(m, id) { if (typeof MDRedDot !== 'undefined' && MDRedDot && isFn(MDRedDot[m])) MDRedDot[m](id); }
    /** UIManager.show_ui: trang chưa có trong bản clone (MDUI.REG) thì chỉ log, như show_ui trả null. */
    function showUi(name, params) {
        if (!MDUI.REG || !MDUI.REG[name]) { logOnce('MDSettingPage: UI ' + name + ' chua co trong ban clone (bo qua)'); return null; }
        return MDUI.show(name, params);
    }

    // ---- dịch vụ nền tảng (autoload gốc) trên portal
    /** UniKitManager (scripts/common/unikit_manager.gd). */
    var UniKitManager = {
        /** :259-262 -> NativeUtilManager.is_online(); portal không hỏi được mạng: MDAds.is_online(). */
        is_online: function () { return typeof MDAds !== 'undefined' && MDAds && isFn(MDAds.is_online) ? !!MDAds.is_online() : true; },
        /** :291-292 UniKit.check_cmp_required() (Google UMP): portal không có CMP -> không bắt buộc. */
        check_cmp_required: function () { return false; },
        /** :294-295 UniKit.show_cmp_ui(): không có CMP. */
        show_cmp_ui: function () { logOnce('MDSettingPage: khong co CMP (show_cmp_ui)'); },
        /** :919-920 NativeUtilManager.get_version_name() = versionName APK gốc (MDState.APP_VERSION). */
        get_version_name: function () { return typeof MDState !== 'undefined' && MDState.APP_VERSION ? String(MDState.APP_VERSION) : '1.19.1'; }
    };
    /** HelpshiftManager (scripts/common/helpshift_manager.gd): không có HelpshiftPlugin -> _is_active false. */
    var HelpshiftManager = {
        request_unread: function () {},                                                 // :43-48 (_is_active false -> return)
        open_faq: function () { logOnce('MDSettingPage: khong co HelpshiftPlugin (open_faq)'); }   // :31-40 (plugin null -> return)
    };
    /** AccountManager (account/account_manager.gd), người dùng chưa từng đăng nhập. */
    var AccountManager = {
        /**
         * :164-165 gốc = app_login.is_login_enabled() (control 1). Bản portal bỏ tài khoản (docs/GAMES/Meowdoku.md "Da quyet":
         * không có SDK đăng nhập Google / Apple, trang login không dựng) -> false: hàng Save progress không hiện thay vì nút chết.
         */
        is_login_feature_enabled: function () { return false; },
        get_signed_in_channel: function () { return ''; }                               // :280-281 -> account_data.gd:17
    };
    /** PurchaseManager (purchase/purchase_manager.gd): portal không có IAP. */
    var PurchaseManager = {
        /** :246-248 (get_effective_vip_price_group :221-224: chưa khoá nhóm -> vip_price.value()). */
        is_subscription_entry_enabled: function () {
            return !!ab('is_vip', 'is_entry_enabled', [], false) &&
                !!ab('vip_price', 'entry_enabled_for', [ab('vip_price', 'value', [], 0)], false);
        },
        is_vip_active: function () { return false; },                                   // :119-120 (_data.vip_active)
        get_vip_tier: function () { return -1; }                                        // :165-166 (chưa có gói -> -1)
    };
    /**
     * OS.shell_open(UniKitManager.get_localized_privacy_url(url)) (setting_page.gd:620-621, :628-629). Bản clone là game
     * trong app portal, không phải app Oakever: theo lệ BMSettingTab.openPrivacy / openTos và MHSettingTab — link Privacy mở
     * chính sách của app (GameUtils.PRIVACY_POLICY_URL), Terms không có trang tương ứng (không mở trang của Oakever).
     */
    function open_policy_url(url) {
        var target = '';
        if (url === PP_URL && typeof GameUtils !== 'undefined' && GameUtils && GameUtils.PRIVACY_POLICY_URL) target = String(GameUtils.PRIVACY_POLICY_URL);
        if (!target) { log('MDSettingPage: app khong co trang cho ' + url + ' (khong mo link goc)'); return; }
        if (typeof cc !== 'undefined' && cc.sys && isFn(cc.sys.openURL)) cc.sys.openURL(target);
    }

    // ================================================================== setting_page.gd
    var SettingPage = MDUI.page({
        _init: function () {
            var P = this.node.P;
            this.is_game_mode = false;                                                 // :6
            // @export Texture2D (:483-486): ảnh "tắt" của 4 công tắc (tài nguyên {$} của scene)
            this._tex_music_off = P._tex_music_off || null;
            this._tex_sound_off = P._tex_sound_off || null;
            this._tex_vibrate_off = P._tex_vibrate_off || null;
            this._tex_people_off = P._tex_people_off || null;
            this._icon_on_textures = [];                                               // :488 Dictionary icon -> ảnh "bật"
            this._sp3_static_miny = 0.0;                                               // :86
            this._premium_cell = null;                                                 // :89
            this._on_restart_cb = null;                                                // :91 Callable()
            this._on_pattern_changed_cb = null;                                        // :93
            this._on_close_cb = null;                                                  // :98
            this._closing = false;                                                     // :99
            this._restart_consumed = false;                                            // :101
            this._unify_queued = false;                                                // :361
            this._is_node_ready = false;
        },
        /** @onready (:23-84) + _ready (:103-132) */
        _ready: function () {
            var self = this, n = this.node;
            this._toggle_grid = n.find(VB + 'GridContainer');
            this._sound_ctrl = n.find(GRID + 'SoundCtrl');
            this._sound_btn = n.find(GRID + 'SoundCtrl/SoundBtn');
            this._vibration_ctrl = n.find(GRID + 'VibrationCtrl');
            this._vibration_btn = n.find(GRID + 'VibrationCtrl/VibrationBtn');
            this._people_ctrl = n.find(GRID + 'PeopleCtrl');
            this._people_btn = n.find(GRID + 'PeopleCtrl/PeopleBtn');
            this._music_ctrl = n.find(GRID + 'MusicCtrl');
            this._music_btn = n.find(GRID + 'MusicCtrl/MusicBtn');
            this._music_toggle_on = n.find(GRID + 'MusicCtrl/MusicBtn/ToggleOn');
            this._music_toggle_off = n.find(GRID + 'MusicCtrl/MusicBtn/ToggleOff');
            this._sound_toggle_on = n.find(GRID + 'SoundCtrl/SoundBtn/ToggleOn');
            this._sound_toggle_off = n.find(GRID + 'SoundCtrl/SoundBtn/ToggleOff');
            this._vibration_toggle_on = n.find(GRID + 'VibrationCtrl/VibrationBtn/ToggleOn');
            this._vibration_toggle_off = n.find(GRID + 'VibrationCtrl/VibrationBtn/ToggleOff');
            this._icon_music = n.find(GRID + 'MusicCtrl/MusicBtn/IconMusic');
            this._icon_sound = n.find(GRID + 'SoundCtrl/SoundBtn/IconSound');
            this._icon_vibration = n.find(GRID + 'VibrationCtrl/VibrationBtn/IconVibration');
            this._people_toggle_on = n.find(GRID + 'PeopleCtrl/PeopleBtn/ToggleOn');
            this._people_toggle_off = n.find(GRID + 'PeopleCtrl/PeopleBtn/ToggleOff');
            this._icon_people = n.find(GRID + 'PeopleCtrl/PeopleBtn/IconPeople');
            this._terms_btn = n.find(VB + 'TermContainer/TermsBtn');
            this._privacy_btn = n.find(VB + 'TermContainer/PrivacyBtn');
            this._privacy_preference_btn = n.find(VB + 'PrivacyContainer/PrivacyPreferenceBtn');
            this._version_label = n.find(VB + 'HBoxContainer/VersionLabel');
            this._panel_container = n.find('Root/Content/PanelContainer');
            this._anim = n.find('Root/AnimationPlayer');
            this._vb_restart = n.find(VB + 'BtnContainer/OrangeRestartBtn');
            this._vb_restart_bg = n.find(VB + 'BtnContainer/OrangeRestartBtn/Bg');
            this._vb_feedback = n.find(VB + 'BtnContainer/FeedbackBtn');
            this._vb_language = n.find(VB + 'BtnContainer/LanguageBtn');
            this._vb_cmp_row = n.find(VB + 'PrivacyContainer');
            this._vb_term_row = n.find(VB + 'TermContainer');
            this._vb_version_row = n.find(VB + 'HBoxContainer');
            this._vb_sp3 = n.find(VB + 'Control3');
            this._vb_sp6 = n.find(VB + 'Control6');
            this._vb_premium_sp = n.find(VB + 'Control5');
            this._vb_premium_container = n.find(VB + 'PremiumContainer');
            this._vb_pattern_sp = n.find(VB + 'Control4');
            this._vb_pattern_toggle = n.find(VB + 'ToggleContainer');
            this._pattern_switch = n.find(VB + 'ToggleContainer/PatternModeSwitch');
            this._pattern_on_panel = n.find(VB + 'ToggleContainer/PatternModeSwitch/Content/Switch/On');
            this._pattern_off_panel = n.find(VB + 'ToggleContainer/PatternModeSwitch/Content/Switch/Off');
            this._pattern_switch_hot = n.find(VB + 'ToggleContainer/PatternModeSwitch/Content/Switch');
            this._save_progress_row = n.find(VB + 'ToggleContainer/SaveProgressRow');
            this._title_label = n.find(VB + 'TitleBar/TitleLabel');
            this._vb_btns = n.find(VB + 'BtnContainer');
            this._vb_sp2 = n.find(VB + 'Control2');
            this._cheat_box = n.find(VB + 'CheatBox');
            this._cheat_win = n.find(VB + 'CheatBox/CheatWinBtn');
            this._cheat_lives = n.find(VB + 'CheatBox/CheatLivesBtn');
            this._cheat_lv_label = n.find(VB + 'CheatBox/CheatLevelRow/LvValue');
            this._cheat_mode = false;
            this._cheat_lv = 1;

            this._sp3_static_miny = num(this._vb_sp3.getProp('custom_minimum_size:y'), 0.0);   // :105
            this._update_toggle(this._music_toggle_on, this._music_toggle_off, this._icon_music, !!GS('is_music_on', [], false));
            this._update_toggle(this._sound_toggle_on, this._sound_toggle_off, this._icon_sound, !!GS('is_sound_on', [], true));
            this._update_toggle(this._vibration_toggle_on, this._vibration_toggle_off, this._icon_vibration,
                !!GS('is_vibration_on', [], false));
            this._update_toggle(this._people_toggle_on, this._people_toggle_off, this._icon_people, !!GS('is_people_on', [], true));
            this._refresh_dynamic_text();
            this.bind_press_release_scale(n.find(VB + 'TitleBar/CloseBtn'));          // :111
            this.bind_press_release_scale(this._vb_restart_bg);                        // :113-115
            var press = ['CheatBox/CheatWinBtn/Bg', 'CheatBox/CheatHintBtn/Bg',
                'CheatBox/CheatLivesBtn/Bg', 'CheatBox/CheatGoBtn/Bg', 'CheatBox/CheatLevelRow/LvM10', 'CheatBox/CheatLevelRow/LvM1',
                'CheatBox/CheatLevelRow/LvP1', 'CheatBox/CheatLevelRow/LvP10'];
            for (var pi = 0; pi < press.length; pi++) this.bind_press_release_scale(n.find(VB + press[pi]));
            this.bind_press_release_scale(this._vb_feedback);
            this.bind_press_release_scale(this._vb_language);
            // :118 — tiếng bấm của Sound tự phát trong _on_sound_btn_pressed (chỉ khi vừa bật)
            this.claim_button_sound(this._sound_btn);
            this._pattern_switch_hot.on('gui_input', function (event) { self._on_pattern_switch_input(event); });   // :122
            var queue = function () { self._queue_unify_terms_row_font_size(); };
            [this._terms_btn, this._privacy_preference_btn, this._privacy_btn].forEach(function (b) { b.on('resized', queue); });   // :125-126
            this._save_progress_row.on('row_pressed', function () { self._on_save_progress_pressed(); });   // :127
            // PurchaseManager.vip_status_changed.connect(_on_vip_status_changed) (:132): portal không IAP, không bao giờ phát
            this._is_node_ready = true;
        },

        /** :138-150 — purchase_settings_cell.tscn không có trong bản clone (mua hàng bỏ); is_vip 0 nên không tới. */
        _mount_premium_cell: function () {
            logOnce('MDSettingPage: o Premium (purchase_settings_cell) khong co trong ban clone');
            this._premium_cell = null;
        },

        /** :154-234 */
        on_show: function (params) {
            params = params || {};
            if (typeof MDAB !== 'undefined' && MDAB && isFn(MDAB.dye_at_open_setting)) MDAB.dye_at_open_setting();   // :157
            this.is_game_mode = !!dget(params, 'is_game_mode', false);                 // :158
            HelpshiftManager.request_unread();                                         // :160
            setVis(this._music_ctrl, !!ab('bgm_test', 'has_music_switch', [], true));  // :163-164
            setVis(this._people_ctrl, this._is_people_toggle_visible());               // :167
            this._apply_premium_entry();                                               // :170

            // :176 show_language = !is_game_mode — bản portal ẩn: MDData chỉ có tiếng Anh, không có trang 'language'
            var show_pattern = false;                                                  // :178 — PANDOKU lõi (anh 01/11): bỏ Pattern mode
            var show_save = !this.is_game_mode && AccountManager.is_login_feature_enabled();   // :181
            var show_toggle_container = show_pattern || show_save;                     // :182
            setVis(this._vb_pattern_sp, show_toggle_container);                        // :184-186
            this._set_miny(this._vb_pattern_sp, show_toggle_container ? PATTERN_SP : 0.0);   // gốc 30 (mockup D: 21)
            setVis(this._vb_pattern_toggle, show_toggle_container);
            setVis(this._pattern_switch, show_pattern);                                // :189-192
            setVis(this._save_progress_row, show_save);
            if (show_pattern) this._update_pattern_toggle_visual(!!GS('is_pattern_mode_on', [], false));

            redDot('dismiss', DOT.MUSIC_ENTRY);                                        // :199
            this._on_pattern_changed_cb = dget(params, 'on_pattern_changed', null);    // :202
            this._apply_toggle_grid_layout();                                          // :204
            this._update_toggle(this._music_toggle_on, this._music_toggle_off, this._icon_music, !!GS('is_music_on', [], false));
            this._update_toggle(this._people_toggle_on, this._people_toggle_off, this._icon_people, !!GS('is_people_on', [], true));
            this._on_restart_cb = dget(params, 'on_restart', null);                    // :207-208
            this._on_close_cb = dget(params, 'on_close', null);

            var show_cmp = !this.is_game_mode && (UniKitManager.check_cmp_required() || debug_force_show_cmp);   // :212
            this.apply_vbox_layout({                                                   // :213-220
                show_restart: this.is_game_mode,
                show_feedback: false,                                                  // gốc true: Helpshift FAQ, portal không có plugin -> ẩn
                show_language: false,                                                  // gốc !is_game_mode (xem :176 ở trên)
                show_cmp: show_cmp,
                show_terms: false,                                                     // PANDOKU (anh 01/11): bỏ Privacy
                show_version: false                                                    // PANDOKU (anh 01/11): bỏ Version
            });
            // Terms gốc mở oakevergames.com/tos.html; app portal không có điều khoản riêng -> ẩn như BattleMatch / MonsterHunter.
            // Privacy giữ (mở GameUtils.PRIVACY_POLICY_URL), một mình giữa TermContainer (HBox alignment center).
            setVis(this._terms_btn, false);
            this._set_miny(this._vb_sp3, this.is_game_mode ? 0.0 : this._sp3_static_miny);   // :222
            this._set_miny(this._vb_sp6, this.is_game_mode ? SP6_GAME : SP6_HOME);    // :225 (gốc 90 / 30, mockup D)
            this._show_toggle_container = show_toggle_container;
            // PANDOKU (anh 01/11): Cheat / Back to Menu ra nút ở sảnh (cạnh Back) và góc dưới trái bàn chơi; mở thẳng bảng cheat
            this._set_cheat_mode(!!dget(params, 'cheat', false) && cheatPkg());
            this._closing = false;                                                     // :226-227
            this._restart_consumed = false;
            real(this._anim).anim().playSection('GenericPopup', '', 'Mark');           // :228
            this._queue_unify_terms_row_font_size();                                   // :231
            this._center_panel_vertically();                                           // :234
        },

        /**
         * :239-247 — gốc: offset_top / bottom = ∓ cao tối thiểu / 2. PANDOKU: đỉnh khung ở PANEL_TOP (mockup D), màn thấp thì
         * dời lên cho đáy cách mép 30; không đủ chỗ cho gấu ló (132 trên khung) thì về giữa như gốc.
         */
        _center_panel_vertically: function () {
            var pc = live(this._panel_container);
            if (!pc || pc._gdead) return;
            var h = pc.minSize()[1];                                                   // get_combined_minimum_size().y
            var half = MDLayout.view()[1] / 2.0;
            var top = Math.min(PANEL_TOP, half - 30.0 - h);
            if (top < 160.0 - half) top = -h / 2.0;
            pc.setProp('offset_top', top);
            pc.setProp('offset_bottom', top + h);
        },

        /** :264-311 */
        _apply_premium_entry: function () {
            var entry_on = PurchaseManager.is_subscription_entry_enabled();
            var is_vip = PurchaseManager.is_vip_active();
            var tier = PurchaseManager.get_vip_tier();
            var show_subscribed = is_vip && tier >= 0;
            var show_premium = entry_on || is_vip;
            setVis(this._vb_premium_sp, show_premium);
            this._set_miny(this._vb_premium_sp, show_premium ? PREMIUM_SP_H : 0.0);
            setVis(this._vb_premium_container, show_premium);
            this._set_miny(this._vb_premium_container, show_premium ? PREMIUM_CELL_SIZE[1] : 0.0);
            if (!show_premium) return;
            if (this._premium_cell === null) this._mount_premium_cell();
            if (this._premium_cell === null) return;
            // :298-311 show_subscribed(tier + 1, is_base_edition) / show_entry(): ô Premium không có (xem _mount_premium_cell)
            if (show_subscribed) logOnce('MDSettingPage: show_subscribed bo qua');
        },

        /** :318-322 (không bao giờ được gọi: vip_status_changed không phát trên portal). */
        _on_vip_status_changed: function (_active) {
            if (!this.is_showing()) return;
            this._apply_premium_entry();
            this._center_panel_vertically();
        },

        /** :331-337 */
        _on_premium_card_pressed: function () {
            // Tracker: bỏ
            showUi(UI_SUBSCRIPTION);
        },

        /**
         * :340-349 — chạy GenericPopup từ "Mark" tới hết, ẩn trang rồi gọi on_close. done() = coroutine kết thúc (MDUI chờ).
         * SỬA LỖI GỐC: trang được hiện lại giữa lúc đóng (MDUI.show khi CLOSING: dừng animation đóng, on_show đặt
         * _closing = false rồi chạy lại đoạn mở) — gốc await vẫn chờ và khi đoạn mở chạy xong thì ẩn trang đang hiện +
         * gọi on_close. Ở đây coroutine cũ chỉ kết thúc.
         */
        on_hide: function (done) {
            if (this._closing) { done(); return; }
            this._closing = true;
            var self = this, an = real(this._anim);
            onceFinished(an, function () {
                if (!self._closing) { done(); return; }
                self.node.setVisibleG(false);                                          // :346
                if (isFn(self._on_close_cb)) self._on_close_cb();                      // :348-349
                done();
            });
            an.anim().playSection('GenericPopup', 'Mark', '');                         // :344
        },

        /** :352-357 */
        _notification: function (what) {
            if (what === NOTIFICATION_TRANSLATION_CHANGED && this._is_node_ready) {
                this._refresh_dynamic_text();
                this._queue_unify_terms_row_font_size();
            }
        },

        /** :364-368 — call_deferred. */
        _queue_unify_terms_row_font_size: function () {
            if (this._unify_queued) return;
            this._unify_queued = true;
            var self = this;
            MDUI.after(0, function () { if (!self.node._gdead) self._unify_terms_row_font_size(); });
        },

        /** :377-394 — 3 link (theo cờ visible của chính link) dùng chung cỡ chữ nhỏ nhất vừa khung. */
        _unify_terms_row_font_size: function () {
            this._unify_queued = false;
            if (!this._vb_term_row || !isVis(this._vb_term_row)) return;
            var btns = [this._terms_btn, this._privacy_preference_btn, this._privacy_btn];
            var min_fs = -1, i, b;
            for (i = 0; i < btns.length; i++) {
                b = btns[i];
                if (!b || !isVis(b) || !real(b).sobj) continue;
                var fs = real(b).sobj.measure_fit_font_size();
                if (min_fs < 0 || fs < min_fs) min_fs = fs;
            }
            if (min_fs <= 0) return;
            min_fs = Math.min(min_fs, LINK_FS);
            for (i = 0; i < btns.length; i++) {
                b = btns[i];
                if (!b || !isVis(b) || !real(b).sobj) continue;
                real(b).sobj.set_font_size_cap(min_fs);
            }
        },

        /** :407-414 */
        apply_vbox_layout: function (config) {
            setVis(this._vb_restart, dget(config, 'show_restart', false));
            setVis(this._vb_feedback, dget(config, 'show_feedback', true));
            setVis(this._vb_language, dget(config, 'show_language', false));
            setVis(this._vb_cmp_row, dget(config, 'show_cmp', false));
            setVis(this._vb_term_row, dget(config, 'show_terms', false));
            setVis(this._vb_version_row, dget(config, 'show_version', false));
        },

        /** :430-463 — 3 công tắc: h_separation 30; 4: 20 + nút thu 0,744; ô = cỡ tối thiểu của nút * tỉ lệ. */
        _apply_toggle_grid_layout: function () {
            var pairs = [
                [this._music_ctrl, this._music_btn],
                [this._sound_ctrl, this._sound_btn],
                [this._vibration_ctrl, this._vibration_btn],
                [this._people_ctrl, this._people_btn]
            ];
            var visible_count = 0, i;
            for (i = 0; i < pairs.length; i++) if (isVis(pairs[i][0])) visible_count += 1;
            var h_sep = 100, btn_scale = 1.0;
            if (visible_count === 3) h_sep = TOGGLE_H_SEP;                            // gốc 30 (mockup D: 60)
            else if (visible_count >= 4) { h_sep = 20; btn_scale = 0.744; }
            this._toggle_grid.setProp('columns', 4);
            this._toggle_grid.setProp('theme_override_constants/h_separation', h_sep);
            for (i = 0; i < pairs.length; i++) {
                var ctrl = pairs[i][0];
                if (!isVis(ctrl)) continue;
                var btn = pairs[i][1];
                btn.setProp('pivot_offset', [0, 0]);
                btn.setProp('scale', [btn_scale, btn_scale]);
                var cms = btn.getProp('custom_minimum_size') || [0, 0];
                ctrl.setProp('custom_minimum_size', [cms[0] * btn_scale, cms[1] * btn_scale + TOGGLE_LABEL_H]);   // + chữ dưới nút
            }
        },

        /** :467-468 */
        _set_miny: function (node, miny) { node.setProp('custom_minimum_size:y', miny); },

        /** :471-473 */
        _refresh_dynamic_text: function () {
            var version = UniKitManager.get_version_name();
            this._version_label.setText('v' + version);                               // gốc "Version %s" (mockup D: v1.0)
        },

        /** :477-480 — nhấn chuột trái / chạm xuống (MDInput: type 'press'). */
        _is_link_press: function (event) { return !!event && event.type === 'press'; },

        /** :491-498 */
        _update_toggle: function (on_panel, off_panel, icon, is_on) {
            setVis(on_panel, is_on);
            setVis(off_panel, !is_on);
            var rec = null, i;
            for (i = 0; i < this._icon_on_textures.length; i++) if (this._icon_on_textures[i][0] === icon) rec = this._icon_on_textures[i];
            if (!rec) { rec = [icon, icon.getProp('texture')]; this._icon_on_textures.push(rec); }
            var off_tex = this._get_off_texture(icon);
            if (off_tex) icon.setProp('texture', is_on ? rec[1] : off_tex);
        },
        /** :501-510 */
        _get_off_texture: function (icon) {
            if (icon === this._icon_music) return this._tex_music_off;
            if (icon === this._icon_sound) return this._tex_sound_off;
            if (icon === this._icon_vibration) return this._tex_vibrate_off;
            if (icon === this._icon_people) return this._tex_people_off;
            return null;
        },

        /** :513-516 */
        _on_close_btn_pressed: function () {
            // Tracker: bỏ
            vib('SETTING_CLOSE');
            MDUI.hide(UI_SETTING);
        },

        /** :519-536 */
        _on_music_btn_pressed: function () {
            var new_value = !GS('is_music_on', [], false);
            GS('set_music_on', [new_value]);
            vib('SETTING_TOGGLE');
            if (typeof MDSound !== 'undefined' && isFn(MDSound.refreshBgm)) MDSound.refreshBgm();   // SoundManager.refresh_bgm
            redDot('refresh', DOT.MUSIC_SWITCH);                                       // :529
            this._update_toggle(this._music_toggle_on, this._music_toggle_off, this._icon_music, new_value);
            toast(new_value ? 'SETTING_MUSIC_ON' : 'SETTING_MUSIC_OFF', this.node);
            // Tracker: bỏ
        },

        /** :539-552 */
        _on_sound_btn_pressed: function () {
            var new_value = !GS('is_sound_on', [], true);
            GS('set_sound_on', [new_value]);
            GS('set_people_on', [new_value]);                                          // PANDOKU: công tắc giọng đọc ẩn -> theo Sound
            vib('SETTING_TOGGLE');
            this._update_toggle(this._sound_toggle_on, this._sound_toggle_off, this._icon_sound, new_value);
            if (new_value) snd('BTN_CLICK');
            toast(new_value ? 'SETTING_SOUND_ON' : 'SETTING_SOUND_OFF', this.node);
            // Tracker: bỏ
        },

        /** :555-565 — rung SAU khi đổi công tắc (vừa tắt thì không rung). */
        _on_vibration_btn_pressed: function () {
            var new_value = !GS('is_vibration_on', [], false);
            GS('set_vibration_on', [new_value]);                                       // -> MDHaptic.set_enabled
            this._update_toggle(this._vibration_toggle_on, this._vibration_toggle_off, this._icon_vibration, new_value);
            toast(new_value ? 'SETTING_VIBRATION_ON' : 'SETTING_VIBRATION_OFF', this.node);
            vib('SETTING_TOGGLE');
            // Tracker: bỏ
        },

        /** :570-587 — gui_input của Switch: mọi sự kiện gọi rung (gốc), chỉ nhấn xuống mới đổi. */
        _on_pattern_switch_input: function (event) {
            vib('SETTING_TOGGLE');
            if (!(event && event.type === 'press')) return;
            var new_value = !GS('is_pattern_mode_on', [], false);
            GS('set_pattern_mode_on', [new_value]);
            this._update_pattern_toggle_visual(new_value);
            redDot('dismiss', DOT.PATTERN_SWITCH);                                     // :583
            toast(new_value ? 'SETTING_PATTERN_ON' : 'SETTING_PATTERN_OFF', this.node);
            // Tracker: bỏ
            if (isFn(this._on_pattern_changed_cb)) this._on_pattern_changed_cb();
        },

        /** :590-592 */
        _update_pattern_toggle_visual: function (is_on) {
            setVis(this._pattern_on_panel, is_on);
            setVis(this._pattern_off_panel, !is_on);
        },

        /** :595-600 */
        _on_people_btn_pressed: function () {
            var new_value = !GS('is_people_on', [], true);
            GS('set_people_on', [new_value]);
            vib('SETTING_TOGGLE');
            this._update_toggle(this._people_toggle_on, this._people_toggle_off, this._icon_people, new_value);
            toast(new_value ? 'SETTING_PEOPLE_ON' : 'SETTING_PEOPLE_OFF', this.node);
        },

        /** :604-613 — Bg và Bg/Btn cùng nối; chỉ lần đầu (mỗi lần hiện) có tác dụng. */
        _on_restart_btn_pressed: function () {
            if (this._restart_consumed) return;
            this._restart_consumed = true;
            // Tracker: bỏ
            if (isFn(this._on_restart_cb)) this._on_restart_cb();
            MDUI.hide(UI_SETTING);
        },

        /** :616-621 */
        _on_terms_btn_pressed: function (event) {
            if (event !== undefined && event !== null && !this._is_link_press(event)) return;
            // Tracker: bỏ
            open_policy_url(TOS_URL);
        },
        /** :624-629 */
        _on_privacy_btn_pressed: function (event) {
            if (event !== undefined && event !== null && !this._is_link_press(event)) return;
            // Tracker: bỏ
            open_policy_url(PP_URL);
        },
        /** :632-636 */
        _on_privacy_preference_btn_pressed: function (event) {
            if (event !== undefined && event !== null && !this._is_link_press(event)) return;
            // Tracker: bỏ
            UniKitManager.show_cmp_ui();
        },

        /** :639-640 */
        get_dlg_name: function () { return this.is_game_mode ? DLG.OPTIONS : DLG.SETTINGS; },
        /** :646-651 */
        get_dlg_extra: function () {
            if (this.is_game_mode) return {};
            if (typeof MDAB === 'undefined' || !MDAB || !MDAB.settings_language) return {};
            return { settings_language: MDAB.settings_language.value() };
        },

        /** :654-656 */
        _on_language_btn_pressed: function () {
            // Tracker: bỏ
            showUi(UI_LANGUAGE);
        },

        /** :659-666 */
        _on_feedback_btn_pressed: function () {
            // Tracker: bỏ
            if (!UniKitManager.is_online()) {
                toast('NETWORK_ERROR', this.node);
                return;
            }
            HelpshiftManager.open_faq();
        },

        /** :672-673 (gốc true). PANDOKU: mockup D chỉ 3 nút (Sound / Music / Vibration) — giọng đọc theo Sound. */
        _is_people_toggle_visible: function () { return false; },

        // ------------------------------------------------------------------ PANDOKU: Back to Menu + bảng cheat (gói test)
        /** Bật / tắt bảng cheat: thay lưới nút tròn, hàng Pattern, tấm gỗ và chân trang; tiêu đề đổi "Cheat". */
        _set_cheat_mode: function (on) {
            on = !!on;
            this._cheat_mode = on;
            var normal = !on;
            setVis(this._toggle_grid, normal);
            setVis(this._vb_btns, normal && this.is_game_mode);                       // PANDOKU (anh 01/11): chỉ còn Restart
            setVis(this._vb_sp2, normal && this.is_game_mode);
            setVis(this._cheat_box, on);
            var tog = normal && !!this._show_toggle_container;
            setVis(this._vb_pattern_sp, tog);
            setVis(this._vb_pattern_toggle, tog);
            setVis(this._vb_term_row, false);                                          // PANDOKU (anh 01/11): bỏ Privacy, Version
            setVis(this._vb_version_row, false);
            this._set_miny(this._vb_sp3, 0.0);
            if (this._title_label) this._title_label.setText(on ? 'Cheat' : 'SETTING_TITLE');
            if (on) {
                setVis(this._cheat_win, this.is_game_mode);
                setVis(this._cheat_lives, this.is_game_mode);
                this._cheat_lv = Math.max(1, GS('get_current_level', [], 1) | 0);
                this._refresh_cheat_lv();
            }
            this._center_panel_vertically();
        },
        /** Trang bàn chơi đang hiện (thường / daily) hoặc null. */
        _game_page: function () {
            var names = ['game', 'daily_game'];
            for (var i = 0; i < names.length; i++) {
                var w = MDUI.getUi(names[i]);
                if (w && w.node && w.node.gvis) return w;
            }
            return null;
        },
        /** Thắng màn: đóng cài đặt (đồng hồ chạy lại qua on_close) rồi đặt hết quân theo lời giải. */
        _on_cheat_win_pressed: function () {
            var page = this._game_page();
            if (!page || !isFn(page._md_cheat_win)) return;
            MDUI.hide(UI_SETTING);
            MDUI.after(0.45, function () { if (!page.node._gdead) page._md_cheat_win(); });
        },
        _on_cheat_hint_pressed: function () {
            GS('set_tool_count', ['hint', (GS('get_tool_count', ['hint'], 0) | 0) + 5]);
            toast('+5 Hints', this.node);
        },
        _on_cheat_lives_pressed: function () {
            var page = this._game_page();
            if (!page || !isFn(page._md_cheat_full_lives) || !page._md_cheat_full_lives()) return;
            toast('Full Buns', this.node);
        },
        _refresh_cheat_lv: function () { if (this._cheat_lv_label) this._cheat_lv_label.setText('Lv ' + this._cheat_lv); },
        _cheat_lv_add: function (d) { this._cheat_lv = Math.max(1, this._cheat_lv + d); this._refresh_cheat_lv(); },
        _on_cheat_lv_m10: function () { this._cheat_lv_add(-10); },
        _on_cheat_lv_m1: function () { this._cheat_lv_add(-1); },
        _on_cheat_lv_p1: function () { this._cheat_lv_add(1); },
        _on_cheat_lv_p10: function () { this._cheat_lv_add(10); },
        /** Chọn màn: đang ở bàn chơi thì về sảnh như nút Back của bàn (lưu dở dang) rồi mới đổi màn hiện tại. */
        _on_cheat_go_pressed: function () {
            var lv = this._cheat_lv, page = this.is_game_mode ? this._game_page() : null, host = this.node;
            MDUI.hide(UI_SETTING);
            if (page && isFn(page._on_gear_btn_pressed)) page._on_gear_btn_pressed();
            else if (page) { MDUI.hideAllExcept(['home']); MDUI.show('home'); }
            GS('set_current_level', [lv]);
            var home = MDUI.getUi('home');
            if (home && isFn(home._refresh_progress_display)) home._refresh_progress_display();
            toast('Level ' + lv, host);
        },

        /** :681-691 */
        _on_save_progress_pressed: function () {
            // Tracker: bỏ
            showUi(UI_LOGIN, { signed_in_channel: AccountManager.get_signed_in_channel() });
        }
    });
    MDLayout.script('scripts/module/setting/view/setting_page.gd', SettingPage);

    // ================================================================== PANDOKU (anh 01/11): trang Levels (chơi lại level đã qua)
    // Bộ Codex riêng (tools/md_panda.py level_list_page_d): lưới 4x4 ô / trang, lật trang < >. Ô: đã qua = ô kem có dấu
    // tích (bấm chơi lại, MDSelect.replayLevel), màn hiện tại = ô xanh gấu ló (chơi tiếp như nút Level), chưa tới = ô gỗ
    // khoá (không số). Mở trang có màn hiện tại. Chơi: đóng trang rồi sảnh rời sang bàn (MDHomePage.md_play_level).
    var LV_PER_PAGE = 16, LV_VB = 'Root/Content/PanelContainer/VBoxContainer/';
    var LevelListPage = MDUI.page({
        _init: function () {
            this._page = 0;
            this._chips = [];
            this._closing = false;
            this._picked = 0;
        },
        _ready: function () {
            var self = this, n = this.node;
            this._anim = n.find('Root/AnimationPlayer');
            this._panel_container = n.find('Root/Content/PanelContainer');
            this._page_label = n.find(LV_VB + 'PageRow/PagePill/PageLabel');
            this._prev_btn = n.find(LV_VB + 'PageRow/PrevBtn');
            this._next_btn = n.find(LV_VB + 'PageRow/NextBtn');
            for (var i = 0; i < LV_PER_PAGE; i++) {
                var c = n.find(LV_VB + 'LevelGrid/C' + i);
                this._chips.push(c);
                this.bind_press_release_scale(c);
                (function (k) { c.on('pressed', function () { self._on_chip(k); }); })(i);
            }
            this.bind_press_release_scale(n.find(LV_VB + 'TitleBar/CloseBtn'));
            this.bind_press_release_scale(this._prev_btn);
            this.bind_press_release_scale(this._next_btn);
        },
        on_show: function () {
            this._closing = false;
            this._picked = 0;
            this._page = Math.floor((Math.min(this._cur_level(), MD_MAX_LEVEL) - 1) / LV_PER_PAGE);
            this._refresh();
            real(this._anim).anim().playSection('GenericPopup', '', 'Mark');
            this._center_panel_vertically();
            var self = this;                     // lưới ô dựng lười: cỡ khung đủ sau một khung -> căn lại
            MDUI.after(0, function () { if (!self.node._gdead) self._center_panel_vertically(); });
        },
        /** Như SettingPage.on_hide: chạy GenericPopup từ Mark, ẩn trang; đã chọn màn thì sảnh rời sang bàn chơi. */
        on_hide: function (done) {
            if (this._closing) { done(); return; }
            this._closing = true;
            var self = this, an = real(this._anim);
            onceFinished(an, function () {
                if (!self._closing) { done(); return; }
                self.node.setVisibleG(false);
                var lv = self._picked, home = MDUI.getUi('home');
                self._picked = 0;
                if (lv > 0 && home && isFn(home.md_play_level)) home.md_play_level(lv);
                done();
            });
            an.anim().playSection('GenericPopup', 'Mark', '');
        },
        /** Khung giữa màn (không cần chừa logo sảnh như Settings). */
        _center_panel_vertically: function () {
            var pc = live(this._panel_container);
            if (!pc || pc._gdead) return;
            var h = pc.minSize()[1];
            pc.setProp('offset_top', -h / 2.0);
            pc.setProp('offset_bottom', h / 2.0);
        },
        // PANDOKU (anh 01/11 "chỉ làm 200 level"): đủ MD_MAX_LEVEL ô (màn sau màn hiện tại khoá), lật được mọi trang;
        // qua hết 200 màn thì _cur_level = 201 (mọi ô là màn đã qua).
        _cur_level: function () { return Math.min(MD_MAX_LEVEL + 1, Math.max(1, GS('get_current_level', [], 1) | 0)); },
        _pages: function () { return Math.ceil(MD_MAX_LEVEL / LV_PER_PAGE); },
        _refresh: function () {
            var cur = this._cur_level(), pages = this._pages();
            this._page = Math.max(0, Math.min(pages - 1, this._page));
            for (var i = 0; i < LV_PER_PAGE; i++) {
                var c = this._chips[i] ? real(this._chips[i]) : null, lv = this._page * LV_PER_PAGE + i + 1;
                if (!c) continue;                                        // real(): chỗ giữ lười không nhận setText
                setVis(c, lv <= MD_MAX_LEVEL);                           // trang cuối: 193..200
                if (lv > MD_MAX_LEVEL) continue;
                var locked = lv > cur, isCur = lv === cur;
                setVis(c.find('Done'), !isCur && !locked);
                setVis(c.find('Cur'), isCur);
                setVis(c.find('Lock'), locked);
                var names = ['Num', 'NumCur'];
                for (var j = 0; j < 2; j++) {
                    var lab = real(c.find(names[j]));
                    lab.setText(String(lv));
                    lab.invalidateDraw();    // nhãn rect cố định: cỡ tối thiểu đổi ("9" -> "10") MDLayout không tự vẽ lại
                    setVis(lab, !locked && (j === 1) === isCur);
                }
            }
            this._page_label.setText((this._page + 1) + ' / ' + pages);
            this._prev_btn.setProp('modulate', { c: [1, 1, 1, this._page > 0 ? 1 : 0.35] });
            this._next_btn.setProp('modulate', { c: [1, 1, 1, this._page < pages - 1 ? 1 : 0.35] });
        },
        _on_prev_page: function () { if (this._page > 0) { this._page--; this._refresh(); } },
        _on_next_page: function () { if (this._page < this._pages() - 1) { this._page++; this._refresh(); } },
        _on_chip: function (k) {
            var lv = this._page * LV_PER_PAGE + k + 1;
            if (this._closing || lv > this._cur_level() || lv > MD_MAX_LEVEL) return;
            vib('SETTING_CLOSE');
            this._picked = lv;
            MDUI.hide('levels');
        },
        _on_close_btn_pressed: function () {
            vib('SETTING_CLOSE');
            this._picked = 0;
            MDUI.hide('levels');
        }
    });
    MDLayout.script('scripts/pandoku/level_list_page.gd', LevelListPage);

    // ================================================================== save_progress_row.gd
    /** Hàng "Save progress" (Control): Row.pressed (.tscn) -> _on_row_pressed -> signal row_pressed (:13-16). */
    function SaveProgressRow(node) { this.node = node; }
    SaveProgressRow.prototype = {
        _on_row_pressed: function () { this.node.emit('row_pressed'); }
    };
    MDLayout.script('scripts/module/account/view/other/save_progress_row.gd', SaveProgressRow);

    // ================================================================== rate_us_page_v2.gd
    var RateUsPageV2 = MDUI.page({
        _init: function () {
            this._stars = [];                                                          // :31
            this._star_lit_tex = null;                                                 // :32
            this._star_dim_tex = null;                                                 // :33
            this._selected_stars = 5;                                                  // :34
            this._closing = false;                                                     // :35
            this._dragging = false;                                                    // :36
            this._fill_fn = null;                                                      // vòng chờ của on_show (:83-84)
            this._star_touch_seq = 0;                                                  // sửa lỗi: đếm cú chạm sao
        },
        /** @onready (:14-19) + _ready (:38-54) + _input (:56) */
        _ready: function () {
            var self = this, n = this.node;
            this._star1 = n.find(RU_DIALOG + 'StarsRow/Star1');
            this._star2 = n.find(RU_DIALOG + 'StarsRow/Star2');
            this._star3 = n.find(RU_DIALOG + 'StarsRow/Star3');
            this._star4 = n.find(RU_DIALOG + 'StarsRow/Star4');
            this._star5 = n.find(RU_DIALOG + 'StarsRow/Star5');
            this._anim = n.find('Root/AnimationPlayer');
            this._stars = [this._star1, this._star2, this._star3, this._star4, this._star5];
            this._star_lit_tex = this._star1.getProp('texture');                      // :42-43 ảnh sẵn trong scene
            this._star_dim_tex = this._star4.getProp('texture');
            for (var i = 0; i < this._stars.length; i++) {
                (function (idx) {
                    // :46-53 — nhấn trái: bắt đầu kéo + chọn idx + 1 sao; nhả: thôi kéo
                    self._stars[idx].on('gui_input', function (event) {
                        if (!event) return;
                        if (event.type === 'press') {
                            self._dragging = true;
                            self._star_touch_seq++;
                            self._select_stars(idx + 1);
                        } else if (event.type === 'release') {
                            self._dragging = false;
                        }
                    });
                })(i);
            }
            this.bind_press_release_scale(n.find(RU_DIALOG + 'CloseBtn'));            // :54
            MDInput.addInput(this, function (event) { return self._input(event); });
        },
        /** :56-67 — đang kéo: nhả thì thôi, di chuyển qua sao nào thì chọn tới sao đó. Không nuốt sự kiện. */
        _input: function (event) {
            if (this.node._gdead) { MDInput.removeInput(this); return false; }
            if (!this._dragging) return false;
            if (event.type === 'release') { this._dragging = false; return false; }
            if (event.type === 'motion') {
                var star_idx = this._star_index_at([event.x, event.y]);
                if (star_idx >= 0) this._select_stars(star_idx + 1);
            }
            return false;
        },
        /** :69-74 — global_pos: toạ độ canvas Godot (y xuống). */
        _star_index_at: function (global_pos) {
            for (var i = 0; i < this._stars.length; i++) {
                if (hasPoint(globalRect(this._stars[i]), global_pos)) return i;
            }
            return -1;
        },

        /** :79-85 — 0 sao, mở tới "Mark"; khi đoạn mở qua 0,3 s (hoặc dừng) thì sáng cả 5 sao. */
        on_show: function (_params) {
            this._closing = false;
            this._select_stars(0);
            real(this._anim).anim().playSection(RU_ANIM_NAME, '', 'Mark');
            this._await_star_fill();
        },
        /**
         * while _anim.is_playing() and current_animation_position < _STAR_FILL_AT: await process_frame (:83-84), rồi
         * _select_stars(5) (:85). Mỗi khung kiểm bằng update listener của trang (chạy trong _process, trước AnimationPlayer
         * như tín hiệu process_frame); on_show lần sau thay vòng cũ.
         * SỬA LỖI GỐC: người chơi đã chạm sao trong lúc chờ thì giữ lựa chọn đó (gốc ghi đè thành 5 sao ở mốc 0,3 s).
         */
        _await_star_fill: function () {
            var self = this, p = real(this._anim).anim(), seq = this._star_touch_seq;
            if (this._fill_fn) { this.remove_update_listener(this._fill_fn); this._fill_fn = null; }
            var waiting = function () { return p.isPlaying() && p.position() < RU_STAR_FILL_AT; };
            var fin = function () { if (self._star_touch_seq === seq) self._select_stars(5); };
            if (!waiting()) { fin(); return; }
            var fn = function () {
                if (waiting()) return;
                self.remove_update_listener(fn);
                if (self._fill_fn === fn) self._fill_fn = null;
                fin();
            };
            this._fill_fn = fn;
            this.add_update_listener(fn);
        },
        /** :87-90 — ảnh không đổi thì không đặt lại (kéo qua sao phát nhiều motion mỗi khung: tránh dựng lại sprite JSB). */
        _select_stars: function (n) {
            this._selected_stars = n;
            for (var i = 0; i < this._stars.length; i++) {
                var tex = i < n ? this._star_lit_tex : this._star_dim_tex, cur = this._stars[i].getProp('texture');
                if (cur === tex || (cur && tex && cur.$ !== undefined && cur.$ === tex.$)) continue;
                this._stars[i].setProp('texture', tex);
            }
        },

        /** :94-97 (SỬA LỖI GỐC: đang đóng thì bỏ qua — gốc phát closed ngay lần bấm thứ hai). */
        _on_close_btn_pressed: function () {
            if (this._closing) return;
            // Tracker: bỏ
            var self = this;
            this._close_with_anim(function () { self.node.emit('closed', { star_count: 0, is_submitted: false }); });
        },
        /** :100-103 (sửa như trên). star_count đọc lúc phát (sau phần đóng) như gốc. */
        _on_rate_us_btn_pressed: function () {
            if (this._closing) return;
            // Tracker: bỏ
            var self = this;
            this._close_with_anim(function () {
                self.node.emit('closed', { star_count: self._selected_stars, is_submitted: true });
            });
        },
        /** :107-112 — GenericPopupV2 từ "Mark" tới hết, done khi animation_finished. */
        _close_with_anim: function (done) {
            if (this._closing) { if (done) done(); return; }
            this._closing = true;
            var an = real(this._anim);
            onceFinished(an, function () { if (done) done(); });
            an.anim().playSection(RU_ANIM_NAME, 'Mark', '');
        },

        /** :116-122 — UIManager mờ mặt nạ theo phần sau "Mark" của GenericPopupV2 (0,2667 s). */
        get_hide_anim_duration: function () {
            var an = this._anim;
            if (!an) return 0.0;
            var p = an.lazy ? (an.real ? an.real.anim() : new MDAnim.Player(an)) : an.anim();
            if (!p.has(RU_ANIM_NAME)) return 0.0;
            var mk = p.mark(RU_ANIM_NAME, 'Mark');
            return Math.max(0.0, p.length(RU_ANIM_NAME) - (mk !== undefined ? mk : 0.0));
        },
        /** :125-126 */
        get_dlg_name: function () { return DLG.RATE; },
        /** :131-132 */
        get_dlg_extra: function () { return { dlg_star_ui: 'dlg_star_ui_1' }; }
    });
    MDLayout.script('scripts/module/rate_us/view/rate_us_page_v2.gd', RateUsPageV2);

    return {
        cheatPkg: cheatPkg,
        SettingPage: SettingPage,
        LevelListPage: LevelListPage,
        SaveProgressRow: SaveProgressRow,
        RateUsPageV2: RateUsPageV2,
        /** Dịch vụ nền tảng thay cho autoload gốc (đổi hành vi portal ở đây). */
        UniKitManager: UniKitManager,
        HelpshiftManager: HelpshiftManager,
        AccountManager: AccountManager,
        PurchaseManager: PurchaseManager,
        open_policy_url: open_policy_url,
        TOS_URL: TOS_URL,
        PP_URL: PP_URL,
        RU_STAR_FILL_AT: RU_STAR_FILL_AT
    };
})();
