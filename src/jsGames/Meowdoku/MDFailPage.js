// FILE: src/jsGames/Meowdoku/MDFailPage.js
/**
 * MDFailPage — trang thua màn thường GameFailPage (scripts/module/result/view/game_fail_page.gd, extends UIFrameWindow,
 * scene game_fail_page = UI 'fail') + FailTextStats (result/model/fail_text_stats.gd) + FailCatProgressPlan
 * (result/model/fail_cat_progress_plan.gd). Tên phương thức giữ như gốc (signal trong .tscn: ReviveBtn / RestartBtn
 * tag_pressed -> _on_revive_btn_pressed / _on_restart_btn_pressed, TapSlot/GoldenFishSkipLink pressed ->
 * _on_golden_fish_skip_pressed).
 *
 * Hợp đồng với game_page (game_page.gd:3592, :3627 = MDGamePage._md_show_fail): MDUI.show('fail', {level_config,
 * retry_params, remaining_cats, cat_progress}); signal revive_requested / revive_ad_started / golden_fish_skipped phát
 * trên node trang (this.node.emit). level_config đọc: level, size, kind (LevelKind 1 / 2 / 3), is_daily, life_cap,
 * costume_id. cat_progress = snapshot {total, tints, revealed[, compact_order]} (CatProgressBar.build_snapshot).
 * Ra khỏi trang: chơi lại MDUI.show('game', retry_params + _tracker_status 'restart') (daily: 'daily_game'); bỏ cá vàng
 * MDUI.show('game', {level_index}); hồi sinh: trang chơi nghe revive_requested rồi tự MDUI.hide('fail').
 * PANDOKU chơi lại màn đã qua: MDGamePage đưa retry_params {level_index, replay: true, replay_level} -> nút chơi lại mở
 * đúng đề đó (MDSelect.replayLevel), không phải màn hiện tại; trang này không cần nhánh riêng.
 *
 * await -> callback: on_hide(done). Coroutine không ai chờ (chạy tiếp bằng callback): _on_revive_btn_pressed
 * (UniKitManager.is_reward_ready -> MDAds cb), _refresh_revive_btn_stock_async (is_reward_valid -> cb),
 * _run_vip_daily_gift_async (hẹn giờ, xem dưới).
 * A/B nhóm control (MDAB, thiếu thì giá trị control): fail_text 0 (ẩn câu khích lệ), fail_ui 0 (không thanh mèo, giữ
 * dòng "Remaining"), dc_costume 0 (mặt mèo thường), revive_countdown 0, reward_unlock_level 0 (luôn phải xem quảng cáo),
 * art_game_end_title 1 (MDWinPage.EndTitleArtStyle), is_vip 0.
 * Sửa lỗi gốc: _run_vip_daily_gift_async (:426-430) chờ animation_finished, nhưng show_fail đã queue idle_group1 nên hết
 * appear AnimationPlayer chỉ phát animation_changed -> quà VIP không bao giờ hiện ở trang thua; ở đây chờ hết phần appear.
 * Bỏ: Tracker (track_btn_click; get_scr_name giữ chuỗi gốc), BaseGamePage.debug_force_free_tool (cheat), CostumeSkin
 * (dc_costume 1: spine trang phục chưa port), CatProgressBar setup_compact / restore_compact / use_soft_shadow (MDHud chưa
 * có — chỉ khi fail_ui != 0).
 */
var MDFailPage = (function () {
    // ------------------------------------------------------------------ hằng gốc (game_fail_page.gd)
    var LEGACY_TITLE_STYLE = { outline_thickness: 16, outline_color: { c: [0.16078432, 0.44705883, 0.7764706, 1] } };   // :24-27
    var INPUT_BLOCK_DURATION = 1.5;                                                 // :33
    var APPEAR_GROUP1_DURATION = 1.9;                                               // :38
    var COUNT_NUM_COLOR = '#5d2908';                                                // :106 (PANDOKU mockup A: nâu như chữ)
    var COSTUME_IDLE_ANIM = 'idle';                                                 // :109
    var COSTUME_ID_KEY = 'costume_id';                                              // :114
    var CAT_PROGRESS_MAX_BAR_WIDTH = 760.0;                                         // :131
    var CAT_COUNT_SLOT_DESIGN_HEIGHT = 100.0;                                       // :135
    var CAT_PROGRESS_G2_GAP_ABOVE_BAR = 20.0;                                       // :162
    var CAT_PROGRESS_FADE_FALLBACK = [0.6333333, 0.2666667];                        // :167
    var CAT_PROGRESS_G2_BAR_SLOT_HEIGHT = 100.0;                                    // :168
    var CAT_PROGRESS_G2_TEXT_BLOCK_HEIGHT = 0.0;                                    // :169 (PANDOKU: như TEXT_BLOCK_DESIGN)
    // PANDOKU mockup A: không có câu động viên giữa dòng Remaining và hai nút -> khối chữ cao 0 (fail_text mặc định tắt)
    var GAP_COUNT_TEXT_DESIGN = 60.0, TEXT_BLOCK_DESIGN = 0.0;                     // :174-175
    var GAP_COUNT_TEXT_NODE = 'GapCountText', TEXT_BLOCK_NODE = 'VBoxContainer/MarginContainer';   // :179-180
    // PANDOKU mockup A: chữ "Get 3 Buns" cao hoa 75 trong lòng ván ~540 của tấm khung tre
    var REVIVE_ROW_MAX_WIDTH = 540.0, REVIVE_ROW_ICON_WIDTH = 100.0, REVIVE_ROW_SEPARATION = 24.0;   // :185-187
    // PANDOKU v61: chữ Fredoka hẹp cỡ mockup A ("Get 3 Buns" 112, tools/md_panda.py RESULT_D revive_size)
    var REVIVE_MAIN_FONT_SIZE_BASE = 112, REVIVE_MAIN_FONT_SIZE_MIN = 40;          // :188-189
    var GF_SKIP_NODE_NAME = 'GoldenFishSkipLink', GF_SKIP_DELAY = 0.4;             // :195-197
    var LAYOUT_H_TALL = 2400.0, LAYOUT_H_SHORT = 1920.0;                            // :321-322
    // PANDOKU mockup A (md_panda RESULT_D fail_min): Title 185 + gấu 680 + ô Remaining 100 + 60 + hai nút 160 / 67 / 160
    // + TapSlot 40 = 1452. Khe ở 1920 đặt cho tâm chữ tiêu đề 300, đáy gấu 1139, cuộn giấy 1210, hai nút 1470 / 1697.
    var LAYOUT_FIXED_SUM = 1452.0;                                                  // :333
    // :336-341 — [khe, cao ở 2400, cao ở 1920] theo thứ tự khoá của Dictionary gốc
    var LAYOUT_GAPS = [['TopGap', 330.0, 209.5], ['GapTitleCat', 150.0, 80.0], ['VBoxContainer/GapAfterText', 110.0, 77.0],
        ['GapBeforeTap', 80.0, 30.0]];
    var NOTIFICATION_TRANSLATION_CHANGED = 2010;
    var BGM_PAUSE_FAIL = 'fail';                                                    // BgmPauseReason.FAIL
    var AD_PID = 'reward';
    var AdPos = { NORMAL_GAME_FAIL: 'normal_game_fail', DAILY_GAME_FAIL: 'daily_game_fail' };   // tracker.gd:268-269
    var GameStatus = { RESTART: 'restart' };                                        // tracker.gd:309-317
    var LevelKind = { MAIN: 1, GOLDEN_FISH_HARD: 2, GOLDEN_FISH_INSERT: 3 };        // level_kind.gd:26
    var CostumeCatalog = {                                                          // profile/model/costume_catalog.gd
        DEFAULT_COSTUME_ID: 1,                                                      // :26
        TRIAL_COSTUME_IDS: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],        // :28
        is_valid: function (id) { return id === 1 || CostumeCatalog.TRIAL_COSTUME_IDS.indexOf(id) >= 0; }   // :62-63
    };
    var FS_KEY = 'theme_override_font_sizes/font_size';

    // ------------------------------------------------------------------ tiêm cho test
    var _rand = Math.random;
    function randf() { return _rand(); }
    function randi() { return Math.floor(_rand() * 4294967296); }
    /** randf_range(lo, hi) = lo + randf() * (hi - lo). */
    function randf_range(lo, hi) { return lo + randf() * (hi - lo); }

    // ------------------------------------------------------------------ tiện ích
    function log(s) { if (typeof cc !== 'undefined' && cc.log) cc.log(s); }
    var _logged = {};
    function logOnce(s) { if (_logged[s]) return; _logged[s] = true; log(s); }
    function has(o, k) { return o !== null && o !== undefined && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k); }
    function dget(d, k, dv) { return has(d, k) && d[k] !== undefined && d[k] !== null ? d[k] : dv; }
    function isEmpty(d) {
        if (!d) return true;
        if (typeof d !== 'object') return false;
        if (d.length !== undefined) return d.length === 0;
        for (var k in d) if (Object.prototype.hasOwnProperty.call(d, k)) return false;
        return true;
    }
    /** Dictionary.duplicate() (nông). */
    function dup(d) { var o = {}; for (var k in d) if (Object.prototype.hasOwnProperty.call(d, k)) o[k] = d[k]; return o; }
    function int(v) { v = +v || 0; return v < 0 ? Math.ceil(v) : Math.floor(v); }
    function num(v, dv) { return typeof v === 'number' && !isNaN(v) ? v : dv; }
    function clampf(v, a, b) { return v < a ? a : (v > b ? b : v); }
    function lerpf(a, b, t) { return a + (b - a) * t; }
    function gdRound(x) { return x < 0 ? -Math.floor(-x + 0.5) : Math.floor(x + 0.5); }
    function snappedf(x, step) { return step !== 0 ? Math.floor(x / step + 0.5) * step : x; }
    function alphaOf(c) { return c && c.c ? (c.c[3] === undefined ? 1 : c.c[3]) : 1; }
    function tr(k) { return typeof MDData !== 'undefined' && MDData.tr ? MDData.tr(k) : k; }
    function fmt(s, a) { return typeof MDData !== 'undefined' && MDData.fmt ? MDData.fmt(s, a) : s; }

    // ---- node MDLayout
    function real(n) { return n && n.lazy ? n.need() : n; }
    function live(n) { return n && n.lazy ? (n.real || null) : (n || null); }
    function vis(n) {
        if (!n) return false;
        if (n.lazy) return n.real ? !!n.real.gvis : n.P.visible !== false;
        return !!n.gvis;
    }
    function setMinY(n, y) {
        var cur = n.getProp('custom_minimum_size');
        cur = cur && cur.length === 2 ? cur : [0, 0];
        if (cur[1] === y) return;
        n.setProp('custom_minimum_size', [cur[0], y]);
    }
    function so(n) { n = real(n); return n ? n.sobj || null : null; }
    function strW(s, f, fs) {
        return MDText.width(String(s).replace(/\n/g, ''), f.w || 400, fs, f.sg || 0, f.ss || 0);
    }

    // ---- module ngoài (gọi lúc chạy, thiếu thì giá trị control)
    function gcall(g, m, args, dv) {
        if (!g || typeof g[m] !== 'function') return dv;
        return g[m].apply(g, args || []);
    }
    function GS(m, args, dv) { return gcall(typeof MDState !== 'undefined' ? MDState : null, m, args, dv); }
    function SEL(m, args, dv) { return gcall(typeof MDSelect !== 'undefined' ? MDSelect : null, m, args, dv); }
    function PROF(m, args, dv) { return gcall(typeof MDProfile !== 'undefined' ? MDProfile : null, m, args, dv); }
    function ADS() { return typeof MDAds !== 'undefined' ? MDAds : null; }
    function abCfg(cfg) { return typeof MDAB !== 'undefined' && MDAB ? (MDAB[cfg] || null) : null; }
    function ab(cfg, m, dv) { return gcall(abCfg(cfg), m, Array.prototype.slice.call(arguments, 3), dv); }
    function snd(kind) { if (typeof MDSound !== 'undefined' && MDSound.play) MDSound.play(kind); }
    function bgmPaused(p) { if (typeof MDSound !== 'undefined' && MDSound.setBgmPaused) MDSound.setBgmPaused(p, BGM_PAUSE_FAIL); }
    function toast(msg, host) { if (typeof MDToast !== 'undefined' && MDToast.popup) MDToast.popup(msg, host); }
    function isHardLevel(lv) { return !!SEL('isHardLevel', [lv], lv >= 21 && lv % 10 === 0); }
    function isSuperHardLevel(lv) { return !!SEL('isSuperHardLevel', [lv], false); }
    function isGoldenKind(k) { return k === LevelKind.GOLDEN_FISH_HARD || k === LevelKind.GOLDEN_FISH_INSERT; }   // level_kind.gd:30-31
    function percent(v, dec) {
        if (typeof MDFx !== 'undefined' && MDFx.I18nFormat) return MDFx.I18nFormat.percent(v, dec);
        return fmt('%.' + (dec === undefined ? 1 : dec) + 'f', [v]) + '%';
    }
    function canClaimVip() {
        return typeof MDPurchase !== 'undefined' && MDPurchase && typeof MDPurchase.can_claim_vip_daily_gift === 'function' ?
            !!MDPurchase.can_claim_vip_daily_gift() : false;
    }
    function runVipDailyGiftFlow(done) {
        if (!canClaimVip() || typeof MDVipDailyGiftFlow === 'undefined' || !MDVipDailyGiftFlow.run) { done(); return; }
        MDVipDailyGiftFlow.run(done);
    }
    /** EndTitleArtStyle dùng chung ở MDWinPage (nạp trước hay sau đều được: tra lúc gọi). */
    function endTitleArtStyle() {
        if (typeof MDWinPage !== 'undefined' && MDWinPage.EndTitleArtStyle) return MDWinPage.EndTitleArtStyle;
        logOnce('MDFailPage: chua nap MDWinPage (EndTitleArtStyle)');
        return null;
    }
    /** GoldenFishBtnStyle.skip_text (golden_fish_btn_style.gd:98-102). */
    function skipText(target) {
        var tpl = tr('GOLDEN_FISH_SKIP');
        if (tpl.indexOf('%d') < 0) tpl = 'Skip to Level %d';
        return fmt(tpl, [target]);
    }
    /** LevelOps.on_restart_click (game/level_ops.gd:45-46) = Tracker.on_restart (tracker.gd:498-500). */
    function on_restart_click() {
        if (typeof MDTracker === 'undefined') return;
        MDTracker.reset_round_stats();
        MDTracker.inc_stat('restart_count');
    }

    // ================================================================== FailTextStats (result/model/fail_text_stats.gd)
    var FailTextStats = {
        _KEYS_HIGH: ['FAIL_ENC_HIGH_1', 'FAIL_ENC_HIGH_2', 'FAIL_ENC_HIGH_3', 'FAIL_ENC_HIGH_4'],   // :11-16
        _KEYS_MID: ['FAIL_ENC_MID_1', 'FAIL_ENC_MID_2', 'FAIL_ENC_MID_3', 'FAIL_ENC_MID_4'],       // :17-22
        _KEYS_LOW: ['FAIL_ENC_LOW_1', 'FAIL_ENC_LOW_2', 'FAIL_ENC_LOW_3', 'FAIL_ENC_LOW_4'],       // :23-28
        /** :33-42 — > 0,8 HIGH; >= 0,2 MID; còn lại LOW. */
        pick_encourage_text: function (found_ratio) {
            var keys = found_ratio > 0.8 ? FailTextStats._KEYS_HIGH :
                (found_ratio >= 0.2 ? FailTextStats._KEYS_MID : FailTextStats._KEYS_LOW);
            return '[center]' + tr(keys[randi() % keys.length]) + '[/center]';
        },
        /** :51-79 — tỉ lệ "x% người chơi đã hồi sinh" theo độ khó; số lẻ một chữ số, không chẵn, nằm hẳn trong (lo, hi). */
        pick_revive_promote_x: function (level, sz, is_daily) {
            var lo, hi;
            var _is_hard = isHardLevel(level) || isSuperHardLevel(level);
            if (is_daily || _is_hard) { lo = 72.0; hi = 87.0; }
            else if (sz <= 5) { lo = 25.0; hi = 45.0; }
            else if (sz <= 7) { lo = 35.0; hi = 55.0; }
            else if (sz <= 9) { lo = 52.0; hi = 67.0; }
            else { lo = 62.0; hi = 77.0; }
            for (var i = 0; i < 20; i++) {
                var raw = randf_range(lo, hi);
                var x = snappedf(raw, 0.1);
                if (x <= lo || x >= hi) continue;
                if (gdRound(x * 10) % 10 === 0) continue;
                return x;
            }
            return snappedf(lo + 0.1, 0.1);
        },
        /** :85-87 */
        format_revive_promote: function (x) { return fmt(tr('FAIL_REVIVE_PROMOTE'), [percent(x, 1)]); }
    };

    // ================================================================== FailCatProgressPlan (result/model/fail_cat_progress_plan.gd)
    var FailCatProgressPlan = {
        /**
         * :41-62 — thanh chỉ khi snapshot dùng được (total > 0) và nhóm muốn thanh; "thêm" (fail_ui 2) giữ dòng đếm;
         * thanh và dòng đếm không bao giờ cùng vắng.
         */
        resolve: function (wants_replace, wants_add, snapshot) {
            var total = int(dget(snapshot, 'total', 0));
            var usable = total > 0;
            var show_bar = usable && (wants_replace || wants_add);
            var added = show_bar && !wants_replace;
            var show_count = added || !show_bar;
            var tints = dget(snapshot, 'tints', []);
            var colored = !!(tints && tints.length > 0);
            return { show_bar: show_bar, show_count: show_count, bar_added: added, total: total, colored: colored,
                revealed: FailCatProgressPlan._revealed_flags(dget(snapshot, 'revealed', []), total, colored) };
        },
        /** :79-94 — tô màu: giữ vị trí từng vùng; màu be: dồn số đã tìm sang trái. */
        _revealed_flags: function (flags, total, colored) {
            var out = [], i;
            if (total <= 0) return out;
            for (i = 0; i < total; i++) out.push(false);
            flags = flags || [];
            var m = Math.min(flags.length, total);
            if (colored) {
                for (i = 0; i < m; i++) out[i] = !!flags[i];
                return out;
            }
            var found = 0;
            for (i = 0; i < m; i++) if (flags[i]) found += 1;
            for (i = 0; i < found; i++) out[i] = true;
            return out;
        }
    };

    // ================================================================== GameFailPage
    var Page = MDUI.page({
        _init: function () {
            this._title_style_cache = {};               // :30
            this._cat_progress_fade_tween = null;       // :60
            this._gf_skip_link = null;                  // :199
            this._gf_skip_busy = false;                 // :201
            this._gf_skip_timer = null;                 // :203
            this._level_config = {};                    // :205
            this._retry_params = {};                    // :206
            this._encourage_fade_tween = null;          // :209
            this._cat_progress_added = false;           // :215
            this._reward_cbs = [];                      // kết nối ad_rewarded / ad_closed của trang (get_connections :906-914)
            this._vip_token = 0;                        // lượt chờ quà VIP (sửa lỗi :426-430)
            this._is_node_ready = false;
        },
        /** :218-226 (+ @onready :41-103) */
        _ready: function () {
            var n = this.node, self = this, B = 'Root/VBoxContainer/VBoxContainer/ReviveCtrl/ReviveBtn/Root/';
            MDWidgets.pandaBounce(n, ['Root/VBoxContainer/CenterContainer/Control/SpineSprite/PandaFail',   // PANDOKU
                'Root/VBoxContainer/CenterContainer/Control/SpineSprite2/PandaFail',
                'Root/VBoxContainer/CenterContainer/Control/SpineSprite3/PandaFail']);
            this._title_label = n.find('Root/VBoxContainer/Title/AnimCtrl/TitleLabelUnder');
            this._title_label_up = n.find('Root/VBoxContainer/Title/AnimCtrl/TitleLabelUp');
            this._count_text = n.find('Root/VBoxContainer/CatCountSlot/CatCountRow/CountText');
            this._count_row = n.find('Root/VBoxContainer/CatCountSlot/CatCountRow');
            this._cat_progress = n.find('Root/VBoxContainer/CatCountSlot/CatProgressBar');
            this._encourage_label = n.find('Root/VBoxContainer/VBoxContainer/MarginContainer/EncourageLabel');
            this._revive_btn = n.find('Root/VBoxContainer/VBoxContainer/ReviveCtrl/ReviveBtn');
            this._restart_btn = n.find('Root/VBoxContainer/VBoxContainer/RestartCtrl/RestartBtn');
            this._anim = n.find('AnimationPlayer');
            this._revive_ad_icon = n.find(B + 'TextIconRow/Icon');
            this._revive_badge = n.find(B + 'Badge');
            this._revive_main_label = n.find(B + 'TextIconRow/Label');
            this._revive_subtitle = n.find(B + 'SubtitleLabel');
            this._cat_face = n.find('Root/VBoxContainer/CatCountSlot/CatCountRow/CatFace');
            this._costume_slot = n.find('Root/VBoxContainer/CatCountSlot/CatCountRow/CostumeCatSlot');
            this._costume_cat = n.find('Root/VBoxContainer/CatCountSlot/CatCountRow/CostumeCatSlot/CostumeCat');
            this._gf_skip_link = this.find_node_by_name(GF_SKIP_NODE_NAME);
            this._refresh_dynamic_text();
            var slot = this._cat_progress ? this._cat_progress.gParent : null;
            if (slot) slot.on('resized', function () { self._layout_cat_progress(); });
            this._is_node_ready = true;
        },
        /** :229-231 */
        _notification: function (what) {
            if (what === NOTIFICATION_TRANSLATION_CHANGED && this._is_node_ready) this._refresh_dynamic_text();
        },
        _player: function () { var a = real(this._anim); return a ? a.anim() : null; },
        /** await _anim.animation_finished (một lần). */
        _await_anim_finished: function (cb) {
            var an = real(this._anim);
            var fn = function (name) { an.off('animation_finished', fn); cb(name); };
            an.on('animation_finished', fn);
        },
        /** :234-270 */
        _refresh_dynamic_text: function () {
            var is_golden = this._is_golden_fish_level();
            var title_text = is_golden ? tr('FAIL_TITLE_GOLDEN_FISH') : tr('FAIL_TITLE_FISH');
            this._title_label.setText(title_text);
            this._title_label_up.setText(title_text);
            var life_cap = int(dget(this._level_config, 'life_cap', 3));
            if (is_golden) this._revive_main_label.setText(tr('FAIL_REVIVE_1FISH'));
            else if (life_cap === 3) this._revive_main_label.setText(tr('FAIL_REVIVE_3FISH'));
            else this._revive_main_label.setText(fmt(tr('FAIL_REVIVE_NFISH'), [life_cap]));
            this._revive_subtitle.setVisibleG(false);
            this._fit_main_label_width();
        },
        /** :277-295 — chữ nút hồi sinh co cỡ cho vừa 705 px (trừ icon quảng cáo nếu hiện), tối thiểu 40. */
        _fit_main_label_width: function () {
            var lbl = this._revive_main_label;
            if (!lbl) return;
            lbl.setProp(FS_KEY, REVIVE_MAIN_FONT_SIZE_BASE);
            var n = real(lbl);
            var font = n && n._font ? n._font() : null;
            if (!font) return;
            var icon_visible = !!this._revive_ad_icon && vis(this._revive_ad_icon);
            var avail = REVIVE_ROW_MAX_WIDTH;
            if (icon_visible) avail -= REVIVE_ROW_ICON_WIDTH + REVIVE_ROW_SEPARATION;
            var measured = strW(n.getText(), font, REVIVE_MAIN_FONT_SIZE_BASE);
            if (measured <= avail) return;
            var new_size = Math.max(REVIVE_MAIN_FONT_SIZE_MIN, Math.floor(REVIVE_MAIN_FONT_SIZE_BASE * avail / measured));
            lbl.setProp(FS_KEY, new_size);
        },
        /**
         * :353-390 — 4 khe dọc nội suy theo cao khung nhìn (1920 -> 2400); tổng phần cố định 1695 không đủ chỗ thì co đều
         * các khe. height_override > 0: thay cao khung nhìn (test gốc).
         */
        _apply_layout_gaps: function (height_override) {
            var vb = this.node.find('Root/VBoxContainer');
            if (!vb) return;
            var h = height_override > 0 ? height_override : MDLayout.view()[1];
            var avail = h + num(vb.getProp('offset_bottom'), 0) - num(vb.getProp('offset_top'), 0);
            if (avail <= 0.0) avail = h;
            var t = clampf((avail - LAYOUT_H_SHORT) / (LAYOUT_H_TALL - LAYOUT_H_SHORT), 0.0, 1.0);
            var want = [], gap_sum = 0.0, i;
            for (i = 0; i < LAYOUT_GAPS.length; i++) {
                var g = LAYOUT_GAPS[i], node = vb.find(g[0]);
                if (!node) { log('GameFailPage: thieu khe ' + g[0] + ' (bo cuc hong)'); continue; }
                var v = lerpf(g[2], g[1], t);
                want.push([node, v]);
                gap_sum += v;
                setMinY(node, v);
            }
            if (gap_sum <= 0.0) return;
            var scale = clampf((avail - LAYOUT_FIXED_SUM) / gap_sum, 0.0, 1.0);
            if (scale >= 1.0) return;
            for (i = 0; i < want.length; i++) setMinY(want[i][0], want[i][1] * scale);
        },
        /** :393-419 */
        on_show: function (params) {
            params = params || {};
            this._apply_layout_gaps();
            bgmPaused(true);
            var block_sec = INPUT_BLOCK_DURATION;
            if (canClaimVip()) block_sec = APPEAR_GROUP1_DURATION;
            MDUI.blockInputBriefly(this.node, block_sec);
            var lc = dget(params, 'level_config', {}), rp = dget(params, 'retry_params', {});
            var rc = int(dget(params, 'remaining_cats', 0)), cp = dget(params, 'cat_progress', {});
            var E = endTitleArtStyle();
            if (E) E.apply(this._title_label, this._title_label_up, this._title_style_cache, LEGACY_TITLE_STYLE);
            this.show_fail(lc, rp, rc, cp);
            this._run_vip_daily_gift_async();
        },
        /**
         * :426-430 — LỖI GỐC (đã sửa): gốc `await _anim.animation_finished`, nhưng show_fail vừa queue idle_group1 nên
         * hết appear AnimationPlayer chạy tiếp hàng đợi và chỉ phát animation_changed (_blend_post_process), không phát
         * animation_finished -> lần finished kế tiếp là "disappear" lúc trang đã đóng -> quà VIP không bao giờ hiện ở
         * trang thua (dù on_show đã chặn chạm 1,9 s để nhường chỗ cho nó). Ở đây chờ đúng phần appear còn lại rồi chạy
         * tiếp như gốc: còn hiện -> VipDailyGiftFlow.run(). Lượt mới (on_show lại) huỷ lượt cũ.
         */
        _run_vip_daily_gift_async: function () {
            var self = this, tok = ++this._vip_token, p = this._player();
            var left = p && p.isPlaying() ? Math.max(0, p.length() - p.position()) : 0;
            MDUI.after(left, function () {
                if (tok !== self._vip_token || !self.is_showing()) return;
                runVipDailyGiftFlow(function () {});
            });
        },
        /** :432-445 */
        on_hide: function (done) {
            done = done || function () {};
            bgmPaused(false);
            this._disconnect_self_reward_callbacks();
            if (this._encourage_fade_tween && this._encourage_fade_tween.isValid()) this._encourage_fade_tween.kill();
            this._encourage_fade_tween = null;
            var self = this, p = this._player();
            p.stop();
            p.play('disappear');
            this._await_anim_finished(function () {
                self._reset_fail_cat_spines();
                self.node.setVisibleG(false);
                done();
            });
        },
        /** :451-452 — await UniKitManager.is_reward_valid (MDAds trả qua cb). */
        _refresh_revive_btn_stock_async: function (pos) {
            var self = this, A = ADS();
            if (!A) return;
            A.is_reward_valid(AD_PID, pos, function (valid) {
                var b = live(self._revive_btn) || self._revive_btn;
                if (b && !b._gdead) self._revive_btn.setVisibleG(!!valid);
            });
        },
        /** :455-519 */
        show_fail: function (level_config, retry_params, remaining_cats, cat_progress) {
            this._level_config = level_config || {};
            this._retry_params = retry_params || {};
            remaining_cats = int(remaining_cats);
            this._count_text.setText(fmt('%s[b][color=%s]%d[/color][/b]', [tr('FAIL_REMAINING_CAT'), COUNT_NUM_COLOR, remaining_cats]));
            this._apply_cat_progress(cat_progress || {});
            this._refresh_dynamic_text();
            var pos = dget(this._level_config, 'is_daily', false) ? AdPos.DAILY_GAME_FAIL : AdPos.NORMAL_GAME_FAIL;
            var _is_golden = this._is_golden_fish_level();
            if (ab('revive_countdown', 'is_enabled', false) && !_is_golden) {
                this._revive_btn.setVisibleG(false);
            } else {
                var free = this._is_free_revive();
                this._revive_btn.setVisibleG(free);
                if (!free) this._refresh_revive_btn_stock_async(pos);
                this._revive_ad_icon.setVisibleG(false);
                this._revive_badge.setVisibleG(true);
                var badge = so(this._revive_badge);
                // PANDOKU: tấm AD Codex (PandaAdBadge) cho bản thường; lượt Free dùng lại viên xanh gốc chữ "Free"
                var pb = this._revive_badge.find('PandaAdBadge'), gr = this._revive_badge.find('GreenRoot');
                if (pb) pb.setVisibleG(!free);
                if (gr) gr.setVisibleG(free);
                if (free) {
                    if (badge && badge.show_free) badge.show_free();
                    this._revive_badge.setProp('scale', [1.4, 1.4]);
                } else {
                    if (badge && badge.show_icon_with_ad) badge.show_icon_with_ad();
                    this._revive_badge.setProp('scale', [1.0, 1.0]);
                }
                this._fit_main_label_width();
            }
            this._refresh_encourage_label(remaining_cats);
            this._refresh_golden_fish_skip();
            this.node.setVisibleG(true);
            this._refresh_costume_cat();
            snd('LEVEL_FAIL');
            var p = this._player();
            p.stop();
            p.play('RESET');                // play + advance(0): MDAnim áp khung đầu ngay
            this._reset_fail_cat_spines();
            this._resume_fail_cat_spines();
            var appear = _is_golden ? 'appear_group1_glodenfish' : 'appear_group1';
            p.play(appear);
            p.queueAnim(_is_golden ? 'idle_group1_glodenfish' : 'idle_group1');
            this._play_cat_progress_fade_in(appear);
        },
        /** :530-537 */
        _fail_cat_spines: function () {
            var base = 'Root/VBoxContainer/CenterContainer/Control/', out = [], names = ['SpineSprite', 'SpineSprite2', 'SpineSprite3'];
            for (var i = 0; i < names.length; i++) {
                var sp = this.node.find(base + names[i]);
                if (sp && sp.gType === 'SpineSprite') out.push(sp);
            }
            return out;
        },
        /** :540-550 — về khung 0 của "in", dừng thời gian, ẩn. */
        _reset_fail_cat_spines: function () {
            var list = this._fail_cat_spines();
            for (var i = 0; i < list.length; i++) {
                var sp = list[i];
                sp.setVisibleG(true);
                var st = sp.get_animation_state();
                if (st) {
                    st.set_animation('in', false, 0);
                    st.set_time_scale(0.0);
                }
                sp.update_skeleton(0.0);
                sp.setVisibleG(false);
            }
        },
        /** :553-559 */
        _resume_fail_cat_spines: function () {
            var list = this._fail_cat_spines();
            for (var i = 0; i < list.length; i++) {
                var st = list[i].get_animation_state();
                if (st) st.set_time_scale(1.0);
            }
        },
        /** :568-578 — dc_costume 0: mặt mèo thường. Nhánh trang phục cần CostumeSkin (chưa port). */
        _refresh_costume_cat: function () {
            var use_costume = !!ab('dc_costume', 'has_costume', false);
            this._cat_face.setVisibleG(!use_costume);
            this._costume_slot.setVisibleG(use_costume);
            if (!use_costume) return;
            logOnce('MDFailPage: CostumeSkin (spine trang phuc) chua port, giu skeleton cua CostumeCat');
            this._freeze_costume_cat_idle();
        },
        /** :585-589 — trang phục chụp lúc vào màn, không hợp lệ thì của hồ sơ (MDProfile.get_costume_id; dc_costume control 0 nên luôn mặc định). */
        _in_game_costume_id: function () {
            var snapshot = int(dget(this._level_config, COSTUME_ID_KEY, 0));
            if (CostumeCatalog.is_valid(snapshot)) return snapshot;
            return int(PROF('get_costume_id', [], CostumeCatalog.DEFAULT_COSTUME_ID));
        },
        /** :596-605 */
        _freeze_costume_cat_idle: function () {
            var c = this._costume_cat;
            if (!c) return;
            var data = c.get_skeleton_data_res ? c.get_skeleton_data_res() : null;
            if (!data || !data.find_animation(COSTUME_IDLE_ANIM)) return;
            var st = c.get_animation_state();
            if (!st) return;
            st.set_animation(COSTUME_IDLE_ANIM, false, 0);
            st.set_time_scale(0.0);
            c.update_skeleton(0.0);
        },
        /** :633-677 — fail_ui 0: dòng đếm, không thanh (thanh lười, không dựng). */
        _apply_cat_progress: function (snapshot) {
            snapshot = snapshot || {};
            var shows_bar = !!ab('fail_ui', 'shows_progress_bar', false);
            var hides_count = !!ab('fail_ui', 'hides_count_text', false);
            var wants_replace = shows_bar && hides_count;
            var wants_add = shows_bar && !hides_count;
            var plan = FailCatProgressPlan.resolve(wants_replace, wants_add, snapshot);
            this._cat_progress_added = !!plan.bar_added;
            this._count_row.setVisibleG(!!plan.show_count);
            this._cat_progress.setVisibleG(!!plan.show_bar);
            this._cat_progress.setProp('modulate:a', 1.0);
            this._apply_g2_flow_heights(this._cat_progress_added);
            if (!plan.show_bar) return;
            var total = int(plan.total);
            var CPB = typeof MDHud !== 'undefined' ? MDHud.CatProgressBar : null;
            var bar = so(this._cat_progress);
            if (!CPB || !bar) { logOnce('MDFailPage: thieu CatProgressBar (MDHud)'); return; }
            var metrics = CPB.solve_metrics(total, CAT_PROGRESS_MAX_BAR_WIDTH);
            var tints = dget(snapshot, 'tints', []);
            if (has(snapshot, 'compact_order') && plan.colored && typeof bar.setup_compact === 'function' &&
                    typeof bar.restore_compact === 'function') {
                bar.setup_compact(total, metrics.slot, metrics.pitch, metrics.padding, tints);
                bar.restore_compact(plan.revealed, snapshot.compact_order);
            } else {
                if (has(snapshot, 'compact_order') && plan.colored) {
                    logOnce('MDFailPage: CatProgressBar.setup_compact / restore_compact chua co (MDHud) -> thanh thuong');
                }
                bar.setup(total, metrics.slot, metrics.pitch, metrics.padding);
            }
            if (typeof bar.use_soft_shadow === 'function') bar.use_soft_shadow();
            else logOnce('MDFailPage: CatProgressBar.use_soft_shadow chua co (MDHud)');
            bar.set_colored_mode(!!plan.colored);
            bar.set_tints(tints);
            bar.set_revealed(plan.revealed);
            bar.set_cat_costume(this._in_game_costume_id(), !!ab('dc_costume', 'has_costume', false));
            this._layout_cat_progress();
        },
        /** :700-709 — thanh mờ dần hiện cùng nhịp với dòng đếm trong animation appear. */
        _play_cat_progress_fade_in: function (anim_name) {
            if (!this._cat_progress || !vis(this._cat_progress)) return;
            var w = this._count_row_fade_window(anim_name);
            if (this._cat_progress_fade_tween && this._cat_progress_fade_tween.isValid()) this._cat_progress_fade_tween.kill();
            this._cat_progress.setProp('modulate:a', 0.0);
            var tw = this._cat_progress_fade_tween = MDTween.create(this.node);
            tw.tweenInterval(w[0]);
            tw.tweenProperty(this._cat_progress, 'modulate:a', 1.0, w[1]);
        },
        /** :716-737 — [bắt đầu, độ dài] đoạn hiện của track CatCountRow:modulate (key alpha > 0 đầu tiên). */
        _count_row_fade_window: function (anim_name) {
            var p = this._player();
            if (!p || !p.has(anim_name)) return CAT_PROGRESS_FADE_FALLBACK.slice();
            var a = p.get(anim_name);
            if (!a) return CAT_PROGRESS_FADE_FALLBACK.slice();
            var want = this._track_path_of(this._count_row, 'modulate'), tracks = a.tracks || [];
            for (var t = 0; t < tracks.length; t++) {
                if (tracks[t].path !== want) continue;
                var times = tracks[t].times || [], values = tracks[t].values || [];
                for (var k = 0; k < times.length; k++) {
                    var value = values[k];
                    if (!(value && value.c) || alphaOf(value) <= 0.0) continue;
                    var fade_end = times[k];
                    var fade_start = k === 0 ? 0.0 : times[k - 1];
                    var duration = Math.max(fade_end - fade_start, 0.0);
                    if (duration <= 0.0) return CAT_PROGRESS_FADE_FALLBACK.slice();
                    return [fade_start, duration];
                }
                break;
            }
            return CAT_PROGRESS_FADE_FALLBACK.slice();
        },
        /** :744-750 — "đường dẫn từ root_node của player tới node:thuộc tính" (dạng path của track). */
        _track_path_of: function (node, property) {
            var p = this._player();
            if (!p || !node) return '';
            var base = p.root() || this.node, names = [], n = node;
            while (n && n !== base && !(n.lazy && n.real === base)) { names.unshift(n.gName); n = n.gParent; }
            if (!n) return '';
            return (names.length ? names.join('/') : '.') + ':' + property;
        },
        /** :752-779 — thanh căn giữa ngang trong ô; "thêm" (g2) đặt dưới dòng đếm, "thay" căn giữa dọc. */
        _layout_cat_progress: function () {
            var bar = this._cat_progress;
            if (!bar || !vis(bar)) return;
            var slot = bar.gParent;
            if (!slot) return;
            var slot_w = num(slot.gw, 0);
            if (slot_w <= 0.0) return;
            var slot_h = num(slot.gh, 0);
            if (slot_h <= 0.0) slot_h = CAT_COUNT_SLOT_DESIGN_HEIGHT;
            var b = real(bar), bar_w = b.gw, bar_h = b.gh;
            var left = (slot_w - bar_w) * 0.5;
            bar.setProp('offset_left', left);
            bar.setProp('offset_right', left + bar_w);
            if (this._cat_progress_added) {
                var lead = (CAT_PROGRESS_G2_BAR_SLOT_HEIGHT - bar_h) * 0.5;
                var top = slot_h + CAT_PROGRESS_G2_GAP_ABOVE_BAR + lead;
                bar.setProp('offset_top', top);
                bar.setProp('offset_bottom', top + bar_h);
                return;
            }
            var top2 = (slot_h - bar_h) * 0.5;
            bar.setProp('offset_top', top2);
            bar.setProp('offset_bottom', top2 + bar_h);
        },
        /** :792-808 — "thêm": khe 120 (gap 20 + ô thanh 100) + khối chữ 140; còn lại 60 + 200 (tổng 260 như nhau). */
        _apply_g2_flow_heights: function (added) {
            var vb = this.node.find('Root/VBoxContainer');
            if (!vb) return;
            var gap = vb.find(GAP_COUNT_TEXT_NODE), text_block = vb.find(TEXT_BLOCK_NODE);
            if (!gap || !text_block) { log('GameFailPage: thieu ' + GAP_COUNT_TEXT_NODE + ' / ' + TEXT_BLOCK_NODE); return; }
            if (added) {
                setMinY(gap, CAT_PROGRESS_G2_GAP_ABOVE_BAR + CAT_PROGRESS_G2_BAR_SLOT_HEIGHT);
                setMinY(text_block, CAT_PROGRESS_G2_TEXT_BLOCK_HEIGHT);
                return;
            }
            setMinY(gap, GAP_COUNT_TEXT_DESIGN);
            setMinY(text_block, TEXT_BLOCK_DESIGN);
        },
        /** :813-816 — reward_unlock_level 0: is_reward_required_at(lv) = lv >= 0 -> luôn phải xem quảng cáo. */
        _is_free_revive: function () {
            return !ab('reward_unlock_level', 'is_reward_required_at', true, int(GS('get_current_level', [], 1)));
        },
        /** :828-861 — fail_text 0: ẩn. 1: câu theo tỉ lệ mèo đã tìm; 2 (+ nút hồi sinh hiện): "x% người chơi đã hồi sinh". */
        _refresh_encourage_label: function (remaining_cats) {
            if (this._encourage_fade_tween && this._encourage_fade_tween.isValid()) this._encourage_fade_tween.kill();
            this._encourage_fade_tween = null;
            if (!ab('fail_text', 'should_show_encourage', false)) { this._encourage_label.setVisibleG(false); return; }
            var lc = this._level_config, level = int(dget(lc, 'level', 1));
            var sz = has(lc, 'size') ? int(lc.size) : int(SEL('getSize', [level], 0));
            var delay, fade_dur;
            if (ab('fail_text', 'should_show_revive_promote', false) && vis(this._revive_btn)) {
                var x = num(+GS('get_fail_text_revive_x', [level], -1.0), -1.0);
                if (x < 0.0) {
                    x = FailTextStats.pick_revive_promote_x(level, sz, !!dget(lc, 'is_daily', false));
                    GS('set_fail_text_revive_x', [level, x]);
                }
                this._encourage_label.setText(FailTextStats.format_revive_promote(x));
                delay = 0.8166;
                fade_dur = 0.35;
            } else {
                var found_ratio = sz <= 0 ? 0.0 : (sz - remaining_cats) / sz;
                this._encourage_label.setText(FailTextStats.pick_encourage_text(found_ratio));
                delay = 0.9833;
                fade_dur = 0.35;
            }
            this._encourage_label.setVisibleG(true);
            this._encourage_label.setProp('modulate', { c: [1, 1, 1, 0] });
            var tw = this._encourage_fade_tween = MDTween.create(this.node);
            tw.tweenInterval(delay);
            tw.tweenProperty(this._encourage_label, 'modulate:a', 1.0, fade_dur);
        },
        /** :867-902 — miễn phí: phát ngay; không thì hỏi quảng cáo -> nối một lần ad_rewarded / ad_closed -> show_reward. */
        _on_revive_btn_pressed: function () {
            // Tracker.track_btn_click(REVIVE): bỏ
            if (this._is_free_revive()) {
                this.node.emit('revive_ad_started');
                this.node.emit('revive_requested');
                return;
            }
            var self = this, A = ADS();
            var pos = dget(this._level_config, 'is_daily', false) ? AdPos.DAILY_GAME_FAIL : AdPos.NORMAL_GAME_FAIL;
            if (!A) { toast('AD_TOAST_NOT_READY', this); return; }
            var show_id = A.gen_show_id();
            A.is_reward_ready(AD_PID, pos, show_id, function (ready) {
                if (!ready) { toast('AD_TOAST_NOT_READY', self); return; }
                var on_rewarded = function (placement_id) {
                    if (placement_id !== AD_PID) return;
                    self.node.emit('revive_requested');
                };
                var on_closed = function (placement_id) {
                    if (placement_id !== AD_PID) return;
                };
                self._disconnect_self_reward_callbacks();
                A.once('ad_rewarded', on_rewarded);                 // CONNECT_ONE_SHOT
                A.once('ad_closed', on_closed);
                self._reward_cbs.push(['ad_rewarded', on_rewarded], ['ad_closed', on_closed]);
                self.node.emit('revive_ad_started');
                A.show_reward(AD_PID, pos, show_id);
            });
        },
        /** :906-914 */
        _disconnect_self_reward_callbacks: function () {
            var A = ADS(), cbs = this._reward_cbs;
            this._reward_cbs = [];
            if (!A) return;
            for (var i = 0; i < cbs.length; i++) A.off(cbs[i][0], cbs[i][1]);
        },
        /**
         * PANDOKU (anh 08/12 "sửa phím back"): Back cứng ở trang thua = về sảnh Pandoku (gốc: không làm gì). Màn đã ghi thua
         * lúc ván kết thúc (_on_game_fail); như Restart, xoá thống kê ván rồi về sảnh, Level ở sảnh vào lại đề retry.
         */
        _on_back_request: function () {
            if (!this.is_showing()) return;
            on_restart_click();
            MDUI.hideAllExcept(['home']);
            MDUI.show('home', {});
        },
        /** :916-929 */
        _on_restart_btn_pressed: function () {
            // Tracker.track_btn_click(RESTART): bỏ
            on_restart_click();
            if (dget(this._level_config, 'is_daily', false)) {
                MDUI.show('daily_game', { _tracker_status: GameStatus.RESTART });
                return;
            }
            var params = !isEmpty(this._retry_params) ? dup(this._retry_params) :
                { level_index: dget(this._level_config, 'level', 1) };
            params._tracker_status = GameStatus.RESTART;
            MDUI.show('game', params);
        },
        /** :934-935 */
        _is_golden_fish_level: function () {
            return isGoldenKind(int(dget(this._level_config, 'kind', LevelKind.MAIN)));
        },
        _should_show_golden_fish_skip: function () { return this._is_golden_fish_level(); },   // :942-943
        /** :947-962 */
        _refresh_golden_fish_skip: function () {
            var self = this;
            this._gf_skip_busy = false;
            if (this._gf_skip_timer) this.remove_timer(this._gf_skip_timer);
            this._gf_skip_timer = null;
            if (!this._gf_skip_link) return;
            this._gf_skip_link.setVisibleG(false);
            if (!this._should_show_golden_fish_skip()) return;
            this._gf_skip_link.setText(skipText(int(GS('get_current_level', [], 1))));
            this._gf_skip_timer = this.create_countdown(GF_SKIP_DELAY, function () { self._show_golden_fish_skip_link(); });
        },
        /** :966-970 */
        _show_golden_fish_skip_link: function () {
            this._gf_skip_timer = null;
            if (!this._gf_skip_link || !this.is_showing() || !this._should_show_golden_fish_skip()) return;
            this._gf_skip_link.setVisibleG(true);
        },
        /** :976-985 */
        _on_golden_fish_skip_pressed: function () {
            if (this._gf_skip_busy) return;
            this._gf_skip_busy = true;
            // Tracker.track_btn_click(GOLDEN_FISH_SKIP): bỏ
            this.node.emit('golden_fish_skipped');
            GS('on_golden_fish_skipped', [int(GS('get_current_level', [], 1))]);
            MDUI.show('game', { level_index: int(GS('get_current_level', [], 1)) });
        },
        /** :989-992 (chỉ Tracker dùng) */
        get_scr_name: function () {
            return this._is_golden_fish_level() ? 'golden_fish_game_fail_scr' : 'normal_game_fail_scr';
        }
    });
    MDLayout.script('scripts/module/result/view/game_fail_page.gd', Page);

    return {
        Page: Page,
        FailTextStats: FailTextStats,
        FailCatProgressPlan: FailCatProgressPlan,
        AdPos: AdPos, LevelKind: LevelKind, CostumeCatalog: CostumeCatalog,
        LAYOUT_GAPS: LAYOUT_GAPS, LAYOUT_FIXED_SUM: LAYOUT_FIXED_SUM,
        /** Test: randi / randf (mặc định Math.random). */
        setRandom: function (fn) { _rand = typeof fn === 'function' ? fn : Math.random; }
    };
})();
