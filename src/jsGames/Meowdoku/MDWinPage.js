// FILE: src/jsGames/Meowdoku/MDWinPage.js
/**
 * MDWinPage — trang thắng màn thường GameWinPage (scripts/module/result/view/game_win_page.gd, extends UIFrameWindow,
 * scene game_win_page = UI 'win' vì pass_page = 0 -> v1). Script gốc gắn qua MDLayout.script; tên phương thức giữ như
 * gốc (signal trong .tscn: NextBtn.tag_pressed -> _on_next_btn_pressed, GoldenFishSkipLink.pressed ->
 * _on_golden_fish_skip_pressed; BankBtn.pressed -> _on_bank_btn_pressed KHÔNG có trong script gốc — nút debug ẩn).
 * Kèm các lớp tĩnh trang thắng / thua dùng chung: PassTextStats (result/model/pass_text_stats.gd), PassTextStrategy +
 * V3 + V3G1 (result/strategy/pass_text/*.gd), EndTitleArtStyle (common/end_title_art_style.gd), GoldenFishBtnStyle
 * (golden_fish/view/golden_fish_btn_style.gd), GoldenFishGate.should_show_golden_style (golden_fish/core/
 * golden_fish_gate.gd), PushGuideFlow.is_eligible (game/push_guide_flow.gd). MDFailPage tra EndTitleArtStyle ở đây lúc
 * chạy (thứ tự nạp hai file tự do).
 *
 * Hợp đồng với game_page (game_page.gd:3902): MDUI.show('win', {level_config, board_view}) — level_config là CHÍNH dict
 * _level_config của trang chơi (trang thắng ghi thêm last_win_beat_percent như gốc :328); khoá đọc: level, size, kind
 * (LevelKind 1 MAIN / 2 / 3 INSERT), is_daily, lives, restart_count, revive_count, mistake_count, elapsed_sec,
 * final_score, max_combo, bank_params, beat_percent. board_view chỉ cần khác null (gốc không dùng gì khác).
 * Ra khỏi trang: MDUI.show('game', {level_index}) (trang chơi tự ẩn 'win' khi hiện lại); rank / streak / profile /
 * rate_us_v2 / award qua MDUI như gốc.
 * PANDOKU chơi lại màn đã qua (level_config.replay = true, MDGamePage ghi): nút Next ghi "Continue" (WIN_CONTINUE), không
 * kiểu khó / cá vàng, bấm thì bỏ luồng rank / streak và về Home: MDUI.hideAllExcept(['home']) + MDUI.show('home',
 * {from_replay: N}) (trang Home dùng from_replay nếu muốn mở lại danh sách màn).
 *
 * await -> callback cuối (done): on_hide(done), _play_pass_anim_cat(seq, appear, loop, sound, done),
 * _run_post_win_popups(seq, done), _show_rate_us(seq, done), _run_rate_us_flow(done), _show_push_guide(seq, done),
 * _run_next_flow(done), _run_streak_queue_after_next(done), _run_rank_open_popup(done); show_win /
 * _on_next_btn_pressed / _on_golden_fish_skip_pressed là coroutine không ai chờ (chạy tiếp bằng callback).
 * A/B nhóm control (MDAB, thiếu thì giá trị control): pass_page 0 (không bảng g1/g2/g4), pass_anim_cat 1 (mèo theo số
 * mạng, tiếng PASS_ANIM_CAT_WIN_n), pass_text 3 (V3G1), rate_us_pop '0' (lv >= 8), hard_button 0, golden_fish_func 1,
 * daily_streak 1 (không đảo streak sau Next), art_game_end_title 1, push_permission 0, is_vip 0, normal_level 11709
 * (không có màn siêu khó: level_selection_strategy.gd:68-69).
 * Bỏ: Tracker / analytics (get_scr_name giữ chuỗi gốc), Engine.is_editor_hint, bảng g1/g2 (_show_pass_board:
 * pass_page_g1/g2_board.tscn không chuyển), skin v2 (game_win_page_v2.tscn không chuyển), bank browser (BankData),
 * InAppReviewManager.request_review (plugin store), xin quyền push (UniKitManager push của portal không có).
 */
var MDWinPage = (function () {
    // ------------------------------------------------------------------ hằng gốc (game_win_page.gd)
    var LEGACY_TITLE_STYLE = { outline_thickness: 12, outline_color: { c: [0.8, 0.34901962, 0, 1] } };   // :51-54
    var APPEAR_DELAY = 1.2;                                                         // :59
    var APPEAR_DURATION = 2.467;                                                    // :61
    var WIN_TITLES_NORMAL = ['WIN_TITLE', 'WIN_TITLE_1', 'WIN_TITLE_2', 'WIN_TITLE_3', 'WIN_TITLE_4'];   // :63-65
    var GF_SKIP_NODE_NAME = 'GoldenFishSkipLink';                                   // :74
    var GF_SKIP_DELAY = 0.4;                                                        // :76
    var GF_SKIP_READY_ALPHA = 0.99;                                                 // :80
    var GF_GAP_BASE = 112.0, GF_PAD_AT_SHORT = 203.0, GF_PAD_AT_TALL = 212.0;       // :131-133
    var GF_H_SHORT = 1920.0, GF_H_TALL = 2400.0;                                    // :134-135
    var ADAPT_H_SHORT = 1920.0, ADAPT_H_TALL = 2400.0;                              // :159-160
    var ADAPT_RISE_SHORT = 85.0;                                                    // :171
    var ADAPT_VBOX_SEP_SHORT = 2;                                                   // :202
    var ADAPT_BUDGET_NODE = 'ShortScreenBudget';                                    // :207
    var ADAPT_SEP_UNREAD = -9999;                                                   // :210
    var ADAPT_CAT_NODES = ['VictoryCat', 'Pass_anim_cat1', 'Pass_anim_cat2', 'Pass_anim_cat3', 'VictoryCatGlodenFish',
        'VictoryCatGlow'];                                                          // :231-234 (Node2D)
    var ADAPT_RAY_NODES = ['EffectRayLight', 'EffectRayLight2', 'EffectRayLightcat1', 'EffectRayLightcat3'];   // :244-246 (Control)
    var CAT_SEED_ANIM = { VictoryCat: 'appear', VictoryCatGlodenFish: 'in' };      // :446-449
    var LevelKind = { MAIN: 1, GOLDEN_FISH_HARD: 2, GOLDEN_FISH_INSERT: 3 };        // level_kind.gd:26
    var INSERT_MODE_MIN_LEVEL = 51;                                                 // golden_fish_gate.gd:32
    var GameStatus = { RESTART: 'restart' };                                        // tracker.gd:309-317
    var STREAK_LIT = 1, STREAK_SETTLE = 2;                                          // streak_page.gd:26 DisplayState
    var FS_KEY = 'theme_override_font_sizes/font_size';

    // ------------------------------------------------------------------ tiêm cho test
    var _rand = Math.random;
    function randf() { return _rand(); }
    /** randi(): số nguyên 32 bit không dấu như Godot (dùng dạng randi() % n). */
    function randi() { return Math.floor(_rand() * 4294967296); }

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
    function int(v) { v = +v || 0; return v < 0 ? Math.ceil(v) : Math.floor(v); }
    function num(v, dv) { return typeof v === 'number' && !isNaN(v) ? v : dv; }
    function clampf(v, a, b) { return v < a ? a : (v > b ? b : v); }
    function lerpf(a, b, t) { return a + (b - a) * t; }
    /** round() / roundi() của Godot: nửa ra xa 0. */
    function gdRound(x) { return x < 0 ? -Math.floor(-x + 0.5) : Math.floor(x + 0.5); }
    /** snappedf(x, step) = floor(x / step + 0.5) * step (Math::snapped). */
    function snappedf(x, step) { return step !== 0 ? Math.floor(x / step + 0.5) * step : x; }
    function once(fn) { var d = false; return function () { if (d) return; d = true; if (fn) fn.apply(null, arguments); }; }
    function tr(k) { return typeof MDData !== 'undefined' && MDData.tr ? MDData.tr(k) : k; }
    function fmt(s, a) { return typeof MDData !== 'undefined' && MDData.fmt ? MDData.fmt(s, a) : s; }
    function jsonEq(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
    function clone(v) { return v === undefined || v === null ? v : JSON.parse(JSON.stringify(v)); }

    // ---- node MDLayout
    function real(n) { return n && n.lazy ? n.need() : n; }
    /** Node đã dựng (không dựng chỗ giữ lười); chưa dựng -> null. */
    function live(n) { return n && n.lazy ? (n.real || null) : (n || null); }
    /** visible của chính node (chỗ giữ lười: giá trị trong P). */
    function vis(n) {
        if (!n) return false;
        if (n.lazy) return n.real ? !!n.real.gvis : n.P.visible !== false;
        return !!n.gvis;
    }
    /** custom_minimum_size.y = y (ghi cả vector: node chưa có giá trị thì "custom_minimum_size:y" bị chỗ giữ lười bỏ). */
    function setMinY(n, y) {
        var cur = n.getProp('custom_minimum_size');
        cur = cur && cur.length === 2 ? cur : [0, 0];
        if (cur[1] === y) return;
        n.setProp('custom_minimum_size', [cur[0], y]);
    }
    /** Script object của node (dựng chỗ giữ nếu cần). */
    function so(n) { n = real(n); return n ? n.sobj || null : null; }
    /** Font.get_string_size(s, LEFT, -1, fs).x — một dòng (như MDWidgets). */
    function strW(s, f, fs) {
        return MDText.width(String(s).replace(/\n/g, ''), f.w || 400, fs, f.sg || 0, f.ss || 0);
    }

    // ---- module ngoài (gọi lúc chạy, thiếu thì giá trị control)
    function gcall(g, m, args, dv) {
        if (!g || typeof g[m] !== 'function') return dv;
        return g[m].apply(g, args || []);
    }
    function GS(m, args, dv) { return gcall(typeof MDState !== 'undefined' ? MDState : null, m, args, dv); }
    function RANK(m, args, dv) { return gcall(typeof MDRank !== 'undefined' ? MDRank : null, m, args, dv); }
    function STREAK(m, args, dv) { return gcall(typeof MDStreak !== 'undefined' ? MDStreak : null, m, args, dv); }
    function SEL(m, args, dv) { return gcall(typeof MDSelect !== 'undefined' ? MDSelect : null, m, args, dv); }
    function ADS() { return typeof MDAds !== 'undefined' ? MDAds : null; }
    /** ProfileService (MDProfile): thiếu hàm -> dv (giá trị của người mới). */
    function PROF(m, args, dv) { return gcall(typeof MDProfile !== 'undefined' ? MDProfile : null, m, args, dv); }
    function abCfg(cfg) { return typeof MDAB !== 'undefined' && MDAB ? (MDAB[cfg] || null) : null; }
    /** ABTestManager.<cfg>.<m>(...); dv = giá trị nhóm control khi thiếu MDAB. */
    function ab(cfg, m, dv) { return gcall(abCfg(cfg), m, Array.prototype.slice.call(arguments, 3), dv); }
    function snd(kind) { if (typeof MDSound !== 'undefined' && MDSound.play) MDSound.play(kind); }
    function haptic(pos) { if (typeof MDHaptic !== 'undefined' && MDHaptic.play_at) MDHaptic.play_at(pos); }
    /** LevelSelector.is_hard_level (level_selection_strategy.gd:53-54; NL11709Strategy không ghi đè). */
    function isHardLevel(lv) { return !!SEL('isHardLevel', [lv], lv >= 21 && lv % 10 === 0); }
    /** LevelSelector.is_super_hard_level: normal_level 11709 -> luôn false (level_selection_strategy.gd:68-69). */
    function isSuperHardLevel(lv) { return !!SEL('isSuperHardLevel', [lv], false); }
    function isGoldenKind(k) { return k === LevelKind.GOLDEN_FISH_HARD || k === LevelKind.GOLDEN_FISH_INSERT; }   // level_kind.gd:30-31
    function isInsertGoldenKind(k) { return k === LevelKind.GOLDEN_FISH_INSERT; }                                 // :35-36
    /** I18nFormat.percent(v, 1) (common/i18n_format.gd:17-24) — MDFx; thiếu thì dạng tiếng Anh. */
    function percent(v, dec) {
        if (typeof MDFx !== 'undefined' && MDFx.I18nFormat) return MDFx.I18nFormat.percent(v, dec);
        return fmt('%.' + (dec === undefined ? 1 : dec) + 'f', [v]) + '%';
    }
    /**
     * Chốt an toàn: trang rate_us_v2 đã port (MDSettingPage.RateUsPageV2, phát 'closed' {star_count, is_submitted});
     * nếu vì lý do nào đó trang chỉ là MDUI.Page trơn (script chưa nạp) thì bỏ luồng chấm sao, KHÔNG mark_rate_us_shown —
     * hiện trang trơn là kẹt (CloseBtn nối _on_close_btn_pressed không tồn tại). warmPool dựng ẩn, không hiện.
     */
    function rateUsPageReady() {
        var w = MDUI.getUi('rate_us_v2');
        if (!w && MDUI.warmPool) { MDUI.warmPool('rate_us_v2'); w = MDUI.getUi('rate_us_v2'); }
        if (!w || Object.getPrototypeOf(w) === MDUI.Page.prototype) {
            logOnce('MDWinPage: rate_us_page_v2 chua port script -> bo qua cham sao');
            return false;
        }
        return true;
    }
    /** PurchaseManager.can_claim_vip_daily_gift (MDPurchase nếu có; is_vip = 0: không có VIP). */
    function canClaimVip() {
        return typeof MDPurchase !== 'undefined' && MDPurchase && typeof MDPurchase.can_claim_vip_daily_gift === 'function' ?
            !!MDPurchase.can_claim_vip_daily_gift() : false;
    }
    /** await VipDailyGiftFlow.run() (purchase/view/vip_daily_gift_flow.gd): không lĩnh được thì về ngay. */
    function runVipDailyGiftFlow(done) {
        if (!canClaimVip() || typeof MDVipDailyGiftFlow === 'undefined' || !MDVipDailyGiftFlow.run) { done(); return; }
        MDVipDailyGiftFlow.run(done);
    }
    /**
     * RankActivityManager.claim_reward(false) (rank_activity_manager.gd:840-875, :897-909): MDRank chỉ trả award, phần
     * AwardManager (dispatch RANK_GIFT -> trang AWARD -> _on_reward_award_end) làm ở đây như MDGamePage.
     */
    function claimRankReward() {
        var award = RANK('claimReward', [false], null);
        if (!award) return;
        var A = typeof MDAward !== 'undefined' ? MDAward : null;
        var uid = A ? A.dispatch(award.items, A.DisplayType.RANK_GIFT, award.reason, award.bonus_reason) : -1;
        if (uid < 0) {
            logOnce('MDWinPage: khong phat duoc qua rank (MDAward)');
            RANK('onAwardEnd', [award]);
            return;
        }
        A.show_award(uid, award.params);
        A.continue_when_award_end(uid, function () { RANK('onAwardEnd', [award]); });
    }

    // ================================================================== PassTextStats (result/model/pass_text_stats.gd)
    var P90_BY_SIZE = { 4: 44, 5: 37, 6: 107, 7: 187, 8: 265, 9: 360, 10: 431 };   // :27-35
    var PassTextStats = {
        /** :40-41 */
        beat_percent_from_elapsed: function (elapsed_sec, size) {
            return PassTextStats._beat_percent(elapsed_sec, size, 51.0, 48.0);
        },
        /** :44-49 — base + span * sqrt(max(0, p90 - t) / p90) + randf(). */
        _beat_percent: function (elapsed_sec, size, base, span) {
            var p90 = PassTextStats._lookup_p90(size);
            if (p90 <= 0.0) return base;
            var delta_t = Math.max(0.0, p90 - elapsed_sec);
            return base + span * Math.sqrt(delta_t / p90) + randf();
        },
        /** :52-57 — làm tròn 0,1; phần lẻ 0 thì cộng 0,1 (không bao giờ ra số chẵn). */
        round_non_zero_decimal: function (pct) {
            var r = snappedf(pct, 0.1);
            var ip = gdRound(r);
            if (Math.abs(r - ip) < 0.05) r = ip + 0.1;
            return r;
        },
        /** :60-65 */
        _lookup_p90: function (size) {
            size = int(size);
            if (P90_BY_SIZE[size] !== undefined) return P90_BY_SIZE[size];
            if (size < 4) return P90_BY_SIZE[4];
            return P90_BY_SIZE[10];
        }
    };

    // ================================================================== PassTextStrategy (result/strategy/pass_text/)
    function pair(t, b) { return { title: t, body: b }; }
    function seq(tp, bp, a, b) { var o = []; for (var i = a; i <= b; i++) o.push(pair(tp + i, bp + i)); return o; }
    var HARD_FIRST = seq('WIN_V2_HARD_FIRST_TITLE_', 'WIN_V2_HARD_FIRST_BODY_', 0, 4)
        .concat(seq('WIN_V3_HARD_FIRST_TITLE_', 'WIN_V3_HARD_FIRST_BODY_', 5, 14));            // pass_text_strategy_v3.gd:14-30
    var HARD_RETRY = seq('WIN_V2_HARD_RETRY_TITLE_', 'WIN_V2_HARD_RETRY_BODY_', 0, 4)
        .concat(seq('WIN_V3_HARD_RETRY_TITLE_', 'WIN_V3_HARD_RETRY_BODY_', 5, 14));            // :33-49
    var SH_FIRST = [                                                                          // :59-75
        pair('WIN_V2_HARD_FIRST_TITLE_0', 'WIN_SH_FIRST_BODY_0'), pair('WIN_V2_HARD_FIRST_TITLE_1', 'WIN_SH_FIRST_BODY_1'),
        pair('WIN_V2_HARD_FIRST_TITLE_2', 'WIN_SH_FIRST_BODY_2'), pair('WIN_V2_HARD_FIRST_TITLE_3', 'WIN_SH_FIRST_BODY_3'),
        pair('WIN_V2_HARD_FIRST_TITLE_4', 'WIN_SH_FIRST_BODY_4'), pair('WIN_V3_HARD_FIRST_TITLE_5', 'WIN_SH_FIRST_BODY_5'),
        pair('WIN_V3_HARD_FIRST_TITLE_6', 'WIN_SH_FIRST_BODY_6'), pair('WIN_V3_HARD_FIRST_TITLE_7', 'WIN_SH_FIRST_BODY_7'),
        pair('WIN_V3_HARD_FIRST_TITLE_8', 'WIN_SH_FIRST_BODY_8'), pair('WIN_V3_HARD_FIRST_TITLE_9', 'WIN_V3_HARD_FIRST_BODY_9'),
        pair('WIN_V3_HARD_FIRST_TITLE_10', 'WIN_V3_HARD_FIRST_BODY_10'),
        pair('WIN_V3_HARD_FIRST_TITLE_11', 'WIN_SH_FIRST_BODY_11'),
        pair('WIN_V3_HARD_FIRST_TITLE_12', 'WIN_V3_HARD_FIRST_BODY_12'),
        pair('WIN_V3_HARD_FIRST_TITLE_13', 'WIN_V3_HARD_FIRST_BODY_13'),
        pair('WIN_V3_HARD_FIRST_TITLE_14', 'WIN_SH_FIRST_BODY_14')
    ];
    var SH_RETRY = [                                                                          // :78-94
        pair('WIN_V2_HARD_RETRY_TITLE_0', 'WIN_V2_HARD_RETRY_BODY_0'), pair('WIN_V2_HARD_RETRY_TITLE_1', 'WIN_SH_RETRY_BODY_1'),
        pair('WIN_V2_HARD_RETRY_TITLE_2', 'WIN_V2_HARD_RETRY_BODY_2'), pair('WIN_V2_HARD_RETRY_TITLE_3', 'WIN_SH_RETRY_BODY_3'),
        pair('WIN_V2_HARD_RETRY_TITLE_4', 'WIN_V2_HARD_RETRY_BODY_4'), pair('WIN_V3_HARD_RETRY_TITLE_5', 'WIN_SH_RETRY_BODY_5'),
        pair('WIN_V3_HARD_RETRY_TITLE_6', 'WIN_V3_HARD_RETRY_BODY_6'), pair('WIN_V3_HARD_RETRY_TITLE_7', 'WIN_SH_RETRY_BODY_7'),
        pair('WIN_V3_HARD_RETRY_TITLE_8', 'WIN_V3_HARD_RETRY_BODY_8'), pair('WIN_V3_HARD_RETRY_TITLE_9', 'WIN_V3_HARD_RETRY_BODY_9'),
        pair('WIN_V3_HARD_RETRY_TITLE_10', 'WIN_V3_HARD_RETRY_BODY_10'),
        pair('WIN_V3_HARD_RETRY_TITLE_11', 'WIN_SH_RETRY_BODY_11'),
        pair('WIN_V3_HARD_RETRY_TITLE_12', 'WIN_SH_RETRY_BODY_12'),
        pair('WIN_V3_HARD_RETRY_TITLE_13', 'WIN_V3_HARD_RETRY_BODY_13'),
        pair('WIN_V3_HARD_RETRY_TITLE_14', 'WIN_V3_HARD_RETRY_BODY_14')
    ];
    var PERFECT = seq('WIN_V2_PERFECT_TITLE_', 'WIN_V2_PERFECT_BODY_', 0, 3)
        .concat(seq('WIN_V3_PERFECT_TITLE_', 'WIN_V3_PERFECT_BODY_', 4, 13));                  // :97-112 (14 cặp)
    var RETRY = seq('WIN_V2_RETRY_TITLE_', 'WIN_V2_RETRY_BODY_', 0, 2)
        .concat(seq('WIN_V3_RETRY_TITLE_', 'WIN_V3_RETRY_BODY_', 3, 12));                      // :115-129 (13 cặp)
    var PLAIN = [pair('WIN_V2_STRATEGIC_TITLE', 'WIN_V2_STRATEGIC_BODY')]
        .concat(seq('WIN_V3_PLAIN_TITLE_', 'WIN_V3_PLAIN_BODY_', 0, 8));                       // :133-144 (10 cặp)
    var PERCEPTIVE = [pair('WIN_V2_PERCEPTIVE_TITLE', 'WIN_V2_PERCEPTIVE_BODY')];             // :147
    var INTELLIGENT = [pair('WIN_V2_INTELLIGENT_TITLE', 'WIN_V2_INTELLIGENT_BODY')];          // :148
    var BRILLIANT = [pair('WIN_V2_BRILLIANT_TITLE', 'WIN_V2_BRILLIANT_BODY')];                // :149
    var AWESOME = [pair('WIN_V2_AWESOME_TITLE', 'WIN_V2_AWESOME_BODY')];                      // :150
    // PANDOKU v59: số % cùng cỡ chữ lời nhắn (gốc font_size 90 làm dòng cao, cuộn giấy phình khác mockup), xanh tre đậm
    var HIGHLIGHT = '[b][color=#3f8f1a]%s[/color][/b]';                                        // :222, :232-233

    /** PassTextStrategy (pass_text_strategy.gd): lớp gốc trả mặc định (:28-29). */
    function PassTextStrategy() {}
    PassTextStrategy.prototype = {
        get_win_text: function () { return { title: '', body: '', shown_percent: -1.0 }; }
    };
    /**
     * create() (:10-21): pass_text 3 = VALUE_V3_G1 (nhóm chốt) và nhánh mặc định đều là V3G1. V4G1/V4G2/V4G3 (6/7/8)
     * không port (không phải control) -> cũng V3G1.
     */
    PassTextStrategy.create = function () {
        var v = gcall(abCfg('pass_text'), 'value', [], 3);
        if (v === 6 || v === 7 || v === 8) logOnce('MDWinPage: pass_text V4 khong port -> V3G1');
        return new PassTextStrategyV3G1();
    };

    /** PassTextStrategyV3 (pass_text_strategy_v3.gd). */
    function PassTextStrategyV3() { PassTextStrategy.call(this); }
    PassTextStrategyV3.prototype = Object.create(PassTextStrategy.prototype);
    PassTextStrategyV3.prototype.constructor = PassTextStrategyV3;
    /** :152-192 — khó / siêu khó (lần đầu / chơi lại), hoàn hảo, phần trăm (_percent_scene), chơi lại. */
    PassTextStrategyV3.prototype.get_win_text = function (level_config) {
        var default_result = { title: '', body: '', shown_percent: -1.0 };
        if (dget(level_config, 'is_daily', false)) return default_result;
        var lv = int(dget(level_config, 'level', 0));
        var hard = lv > 0 && isHardLevel(lv);
        var sh = lv > 0 && isSuperHardLevel(lv);
        var restart_n = int(dget(level_config, 'restart_count', 0));
        var revive_n = int(dget(level_config, 'revive_count', 0));
        if (hard || sh) {
            if (restart_n === 0) return this._pick_pair(sh ? SH_FIRST : HARD_FIRST);
            return this._pick_pair(sh ? SH_RETRY : HARD_RETRY);
        }
        var multi = restart_n > 0 || revive_n > 0;
        var zero_miss = num(+dget(level_config, 'mistake_count', 0), 0) === 0;
        if (zero_miss && !multi) return this._pick_pair(PERFECT);
        if (!multi) {
            var sz = int(dget(level_config, 'size', 0));
            if (sz <= 0) return default_result;
            var elapsed = num(+dget(level_config, 'elapsed_sec', 0), 0);
            var pct = PassTextStats.round_non_zero_decimal(this._beat_percent(elapsed, sz));
            var last = num(+dget(level_config, 'last_win_beat_percent', -1.0), -1.0);
            return this._percent_scene(pct, last);
        }
        return this._pick_pair(RETRY);
    };
    /** :197-199 — lớp con phải ghi đè. */
    PassTextStrategyV3.prototype._percent_scene = function () {
        log('PassTextStrategyV3._percent_scene: lop con phai override');
        return { title: '', body: '', shown_percent: -1.0 };
    };
    PassTextStrategyV3.prototype._beat_percent = function (elapsed_sec, sz) {     // :202-203
        return PassTextStats.beat_percent_from_elapsed(elapsed_sec, sz);
    };
    PassTextStrategyV3.prototype._plain_pool = function () { return PLAIN; };      // :206-207
    /** :211-215 */
    PassTextStrategyV3.prototype._pick_pair = function (pool) {
        var entry = pool[randi() % pool.length];
        return { title: tr(entry.title), body: '[center]' + tr(entry.body) + '[/center]', shown_percent: -1.0 };
    };
    /** :218-224 — {pct} tô xanh cỡ 90. */
    PassTextStrategyV3.prototype._pick_pair_with_pct = function (pool, pct) {
        var entry = pool[randi() % pool.length];
        var highlight = fmt(HIGHLIGHT, [percent(pct, 1)]);
        var body = tr(entry.body).split('{pct}').join(highlight);
        return { title: tr(entry.title), body: '[center]' + body + '[/center]', shown_percent: pct };
    };
    /** :227-235 — {pct} và {diff}. */
    PassTextStrategyV3.prototype._pick_pair_with_pct_diff = function (pool, pct, diff) {
        var entry = pool[randi() % pool.length];
        var hl_pct = fmt(HIGHLIGHT, [percent(pct, 1)]), hl_diff = fmt(HIGHLIGHT, [percent(diff, 1)]);
        var body = tr(entry.body).split('{pct}').join(hl_pct).split('{diff}').join(hl_diff);
        return { title: tr(entry.title), body: '[center]' + body + '[/center]', shown_percent: pct };
    };

    /** PassTextStrategyV3G1 (pass_text_strategy_v3_g1.gd). */
    function PassTextStrategyV3G1() { PassTextStrategyV3.call(this); }
    PassTextStrategyV3G1.prototype = Object.create(PassTextStrategyV3.prototype);
    PassTextStrategyV3G1.prototype.constructor = PassTextStrategyV3G1;
    /** :8-19 — <= 75 câu thường; hơn lần trước -> AWESOME (+chênh); < 83 / < 91 / còn lại. */
    PassTextStrategyV3G1.prototype._percent_scene = function (pct, last) {
        if (pct <= 75.0) return this._pick_pair(this._plain_pool());
        if (last >= 0.0 && pct > last) {
            var diff = PassTextStats.round_non_zero_decimal(pct - last);
            return this._pick_pair_with_pct_diff(AWESOME, pct, diff);
        }
        if (pct < 83.0) return this._pick_pair_with_pct(PERCEPTIVE, pct);
        if (pct < 91.0) return this._pick_pair_with_pct(INTELLIGENT, pct);
        return this._pick_pair_with_pct(BRILLIANT, pct);
    };
    PassTextStrategy.V3 = PassTextStrategyV3;
    PassTextStrategy.V3G1 = PassTextStrategyV3G1;
    PassTextStrategy.POOLS = { HARD_FIRST: HARD_FIRST, HARD_RETRY: HARD_RETRY, SH_FIRST: SH_FIRST, SH_RETRY: SH_RETRY,
        PERFECT: PERFECT, RETRY: RETRY, PLAIN: PLAIN, PERCEPTIVE: PERCEPTIVE, INTELLIGENT: INTELLIGENT,
        BRILLIANT: BRILLIANT, AWESOME: AWESOME };

    // ================================================================== EndTitleArtStyle (common/end_title_art_style.gd)
    var TRACKED_PROPS = ['outline_thickness', 'outline_color', 'outline_gradient_enabled', 'gradient_enabled',
        'body_color', 'shadow_color', 'shadow_thickness', 'shadow_gradient_enabled', 'letter_spacing'];   // :23-33
    var UNSET = { unset: true };            // thuộc tính chưa ghi trong .tscn (Godot get() = mặc định của script)
    /** Đặt thuộc tính @export của SingleLineGlyphLabel (MDTextFit đọc lại từ P mỗi lần vẽ). */
    function setTitleProp(title, prop, v) {
        var n = live(title) || title;
        if (v === UNSET) {
            // .tscn không ghi -> Godot get() trả mặc định của script: bỏ khỏi P để MDTextFit đọc lại mặc định
            if (!has(n.P, prop)) return;
            delete n.P[prop];
            if (n.sobj && typeof n.sobj.queue_redraw === 'function') n.sobj.queue_redraw();
            else if (n.invalidateDraw) n.invalidateDraw();
            return;
        }
        if (has(n.P, prop) && jsonEq(n.P[prop], v)) return;
        title.setProp(prop, clone(v));
    }
    var EndTitleArtStyle = {
        TRACKED_PROPS: TRACKED_PROPS,
        /** :39-45 — chụp kiểu "đẹp" của nhãn trên (giá trị trong scene). */
        snapshot: function (title_up) {
            var snap = {};
            if (!title_up) return snap;
            var n = live(title_up) || title_up;
            for (var i = 0; i < TRACKED_PROPS.length; i++) {
                var p = TRACKED_PROPS[i];
                snap[p] = has(n.P, p) ? clone(n.P[p]) : UNSET;
            }
            return snap;
        },
        /** :54-67 — art_game_end_title = 1: hiện nhãn dưới + trả kiểu đã chụp; 0: kiểu cũ (viền đơn, không bóng). */
        apply: function (title_under, title_up, snapshot_props, legacy) {
            var optimized = !!ab('art_game_end_title', 'is_title_quality_optimized', true);
            if (title_under) title_under.setVisibleG(optimized);
            if (!title_up) return;
            if (isEmpty(snapshot_props)) {
                var snap = EndTitleArtStyle.snapshot(title_up);
                for (var k in snap) if (has(snap, k)) snapshot_props[k] = snap[k];
            }
            if (optimized) EndTitleArtStyle._restore(title_up, snapshot_props);
            else EndTitleArtStyle._apply_legacy(title_up, legacy);
        },
        /** :72-78 */
        _restore: function (title_up, snapshot_props) {
            if (isEmpty(snapshot_props)) { log('EndTitleArtStyle: snapshot rong, khong tra duoc kieu'); return; }
            for (var i = 0; i < TRACKED_PROPS.length; i++) {
                var p = TRACKED_PROPS[i];
                if (has(snapshot_props, p)) setTitleProp(title_up, p, snapshot_props[p]);
            }
        },
        /** :85-98 */
        _apply_legacy: function (title_up, legacy) {
            setTitleProp(title_up, 'outline_thickness', int(dget(legacy, 'outline_thickness', 0)));
            setTitleProp(title_up, 'outline_color', dget(legacy, 'outline_color', { c: [0, 0, 0, 1] }));
            setTitleProp(title_up, 'outline_gradient_enabled', false);
            setTitleProp(title_up, 'gradient_enabled', false);
            setTitleProp(title_up, 'body_color', { c: [1, 1, 1, 1] });
            setTitleProp(title_up, 'shadow_gradient_enabled', false);
            setTitleProp(title_up, 'shadow_color', { c: [0, 0, 0, 0] });
            setTitleProp(title_up, 'shadow_thickness', 0);
            setTitleProp(title_up, 'letter_spacing', 0.0);
        }
    };

    // ================================================================== GoldenFishBtnStyle / GoldenFishGate
    var GOLDEN_ICON = 'assets/sprites/game/fish_golden_btn.png';                   // golden_fish_btn_style.gd:27
    var GoldenFishBtnStyle = {
        ICON_SIZE: [107, 110], ICON_GAP: 20.0,                                      // :38, :41
        /** :61-77 — nút cá vàng: icon trái + chữ "Golden Fish", không nhãn Hard; ngược lại gỡ icon. */
        apply: function (btn, is_golden) {
            if (!btn) return;
            if (is_golden) {
                btn.setProp('show_difficult', false);
                btn.setProp('btn_icon', MDLayout.texRes(btn, GOLDEN_ICON));
                btn.setProp('icon_size', GoldenFishBtnStyle.ICON_SIZE.slice());
                btn.setProp('icon_gap', GoldenFishBtnStyle.ICON_GAP);
                btn.setProp('icon_at_left', true);
                btn.setProp('btn_text', GoldenFishBtnStyle.text());
            } else {
                btn.setProp('btn_icon', null);
                btn.setProp('icon_at_left', false);
            }
        },
        /** :82-84 */
        text: function () {
            if (typeof MDFx !== 'undefined' && MDFx.GoldenFishBtnStyle) return MDFx.GoldenFishBtnStyle.text();
            var t = tr('GOLDEN_FISH');
            return t === 'GOLDEN_FISH' ? 'Golden Fish' : t;
        },
        /** :98-102 — bản dịch thiếu %d thì dùng câu dự phòng. */
        skip_text: function (target) {
            var tpl = tr('GOLDEN_FISH_SKIP');
            if (tpl.indexOf('%d') < 0) tpl = 'Skip to Level %d';
            return fmt(tpl, [target]);
        }
    };
    var GoldenFishGate = {
        INSERT_MODE_MIN_LEVEL: INSERT_MODE_MIN_LEVEL,
        /** resolve_kind (golden_fish_gate.gd:136-140) + is_insert_golden_level (:172-173). */
        resolve_kind: function (level, pending, enabled) {
            if (!enabled) return LevelKind.MAIN;
            return level >= INSERT_MODE_MIN_LEVEL && !!pending ? LevelKind.GOLDEN_FISH_INSERT : LevelKind.MAIN;
        },
        /** :152-153 */
        should_show_golden_style: function (level, pending, enabled) {
            return isGoldenKind(GoldenFishGate.resolve_kind(level, pending, enabled));
        }
    };

    // ================================================================== PushGuideFlow.is_eligible (game/push_guide_flow.gd)
    var PushGuideFlow = {
        /** push_permission 0 (control) -> luôn false; nhóm 1 / 2 theo số màn thắng 3 ngày / chuỗi thắng phiên. */
        is_eligible: function (level) {
            if (level < 20) return false;
            if (ab('push_permission', 'should_show_by_3day_progress', false)) {
                if (int(GS('get_recent_3day_win_count', [], 0)) < 20) return false;
            } else if (ab('push_permission', 'should_show_by_session_streak', false)) {
                if (int(GS('get_session_consecutive_wins', [], 0)) < 5) return false;
            } else return false;
            if (int(GS('get_push_guide_popup_count', [], 0)) >= 5) return false;
            if (!GS('is_push_guide_cooldown_elapsed', [], false)) return false;
            return true;
        }
    };

    // ================================================================== GameWinPage
    var Page = MDUI.page({
        _init: function () {
            this._title_style_cache = {};                   // :57
            this._pass_board = null;                        // :42 (bảng g1/g2 không port)
            this._g4_roll_tween = null;                     // :43
            this._gf_skip_link = null;                      // :82
            this._gf_skip_busy = false;                     // :84
            this._gf_skip_timer = null;                     // :86
            this._gf_skip_target = 0;                       // :89
            this._gf_top_pad_base = -1.0;                   // :139
            this._adapt_cat_base_y = {};                    // :250 (tia Control: [offset_top, offset_bottom] gốc)
            this._adapt_vbox_base_sep = ADAPT_SEP_UNREAD;   // :251
            this._level_config = {};                        // :253
            this._last_win_title = '';                      // :254
            this._pass_text_strategy = null;                // :256
            this._win_text = {};                            // :258
            this._show_seq_id = 0;                          // :260
        },
        /** :262-274 (+ @onready :5-36) */
        _ready: function () {
            var n = this.node;
            this._overlay = n.find('Root/Overlay');
            this._ray_light = n.find('Root/Ctrl/RayLight');
            this._cat = n.find('Root/Ctrl/VictoryCat');
            this._cat_gf = n.find('Root/Ctrl/VictoryCatGlodenFish');
            this._title = n.find('Root/Ctrl/TitleLabelUnder');
            this._title_up = n.find('Root/Ctrl/TitleLabelUp');
            this._next_btn = n.find('Root/Ctrl/VBoxContainer/NextBtn');
            this._beat_percent_label = n.find('Root/Ctrl/VBoxContainer/MarginContainer/BeatPercentLabel');
            this._anim = n.find('AnimationPlayer');
            this._g4_info = n.find('Root/Ctrl/VBoxContainer/InfoGroup');
            this._g4_time = n.find('Root/Ctrl/VBoxContainer/InfoGroup/TimeItem/ValueLabel');
            this._g4_score = n.find('Root/Ctrl/VBoxContainer/InfoGroup/ScoreItem/ValueLabel');
            this._g4_combo = n.find('Root/Ctrl/VBoxContainer/InfoGroup/ComboItem/ValueLabel');
            this._g4_time_key = n.find('Root/Ctrl/VBoxContainer/InfoGroup/TimeItem/KeyLabel');
            this._g4_score_key = n.find('Root/Ctrl/VBoxContainer/InfoGroup/ScoreItem/KeyLabel');
            this._g4_combo_key = n.find('Root/Ctrl/VBoxContainer/InfoGroup/ComboItem/KeyLabel');
            // Engine.is_editor_hint (:263-272): bỏ
            this.bind_press_release_scale(n.find('Root/Ctrl/BankBtn'));
            this._gf_skip_link = this.find_node_by_name(GF_SKIP_NODE_NAME);
            // PANDOKU: gấu tĩnh thay spine mèo (md_panda match_chars)
            MDWidgets.pandaBounce(n, ['Root/Ctrl/VictoryCat/PandaWin', 'Root/Ctrl/Pass_anim_cat1/PandaWin',
                'Root/Ctrl/Pass_anim_cat2/PandaWin', 'Root/Ctrl/Pass_anim_cat3/PandaWin',
                'Root/Ctrl/VictoryCatGlodenFish/PandaWin', 'Root/Ctrl/VictoryCatGlodenFish/PandaGoldBun']);
        },
        _player: function () { var a = real(this._anim); return a ? a.anim() : null; },
        /** await _anim.animation_finished (một lần, bất kỳ animation nào). */
        _await_anim_finished: function (cb) {
            var an = real(this._anim);
            var fn = function (name) { an.off('animation_finished', fn); cb(name); };
            an.on('animation_finished', fn);
        },
        /** :278-289 */
        on_show: function (params) {
            params = params || {};
            this.node.setProp('modulate:a', 1.0);
            this._pass_text_strategy = PassTextStrategy.create();
            EndTitleArtStyle.apply(this._title, this._title_up, this._title_style_cache, LEGACY_TITLE_STYLE);
            var lc = dget(params, 'level_config', {});
            var bv = dget(params, 'board_view', null);
            if (bv != null) this.show_win(lc, bv);
        },
        /** :293-304 — Disappear rồi trả spine mèo về khung đầu, ẩn trang. */
        on_hide: function (done) {
            done = done || function () {};
            if (!this.node.gvis) { done(); return; }
            this._show_seq_id += 1;
            var self = this, p = this._player();
            p.play('Disappear');
            this._await_anim_finished(function () {
                self._reset_cat_spine();
                self.node.setVisibleG(false);
                done();
            });
        },
        /** :309-312 — MDUI hiện chưa đọc hàm này (mặt nạ tắt ngay khi hide): xem báo cáo. */
        get_hide_anim_duration: function () {
            var p = this._player();
            if (!p || !p.has('Disappear')) return 0.0;
            return 0.3 + p.length('Disappear');
        },
        /** :316-423 — coroutine (on_show không chờ). */
        show_win: function (level_config, board_view) {
            this._level_config = level_config || {};
            this._show_seq_id += 1;
            var seq_id = this._show_seq_id, self = this, lc = this._level_config;
            this.node.setVisibleG(true);
            this._refresh_golden_fish_skip();
            lc.last_win_beat_percent = num(+GS('get_last_win_beat_percent', [], -1.0), -1.0);
            this._win_text = this._pass_text_strategy.get_win_text(lc);
            var is_daily = !!dget(lc, 'is_daily', false);
            if (!is_daily) GS('set_last_win_beat_percent', [dget(this._win_text, 'shown_percent', -1.0)]);
            log('[BEAT_PCT_DBG] beat percent = ' + dget(this._win_text, 'shown_percent', -1.0));       // :334-336
            if (!is_daily) {
                if (ab('pass_page', 'is_g1', false) && this._show_pass_board('g1', seq_id)) return;
                if (ab('pass_page', 'is_g2', false) && this._show_pass_board('g2', seq_id)) return;
            }
            this._restore_default_win_body();
            this._setup_win_title();
            this._setup_next_btn();
            this._maybe_show_stats_label();
            this._maybe_show_beat_percent_tip();
            this._apply_g4_inline();
            this._apply_screen_adapt();
            this._run_post_win_popups(seq_id);
            var is_gf = this._is_golden_fish_level();
            if (!is_gf && !is_daily) {
                var lv = Math.min(Math.max(int(dget(lc, 'lives', 3)), 1), 3);
                if (ab('pass_anim_cat', 'is_g1', true)) {
                    this._play_pass_anim_cat(seq_id, 'Appear_Passanimcat' + lv, 'Loop_Passanimcat' + lv,
                        ab('pass_anim_cat', 'get_win_sound_kind', 'PASS_ANIM_CAT_WIN_' + lv, lv));
                    return;
                }
                if (ab('pass_anim_cat', 'is_g2', false) && lv <= 2) {
                    this._play_pass_anim_cat(seq_id, 'Appear_Passanimcat4', 'Loop_Passanimcat4',
                        ab('pass_anim_cat', 'get_win_sound_kind', 'LEVEL_WIN', lv));
                    return;
                }
            }
            this._reset_cat_spine();
            var appear_anim = is_gf ? 'GlodenFishAppear' : 'Appear';
            var loop_anim = is_gf ? 'LoopGlodenFish' : 'Loop';
            var p = this._player();
            p.stop();
            this._seed_reset();
            p.play(appear_anim);            // play + advance(0): MDAnim áp khung đầu ngay
            p.pause();
            snd('LEVEL_WIN');
            this._resume_cat_spine();
            p.play(appear_anim);
            var cat = is_gf ? this._cat_gf : this._cat;
            if (cat) cat.update_skeleton(0.0);
            this._await_anim_finished(function () {
                if (seq_id !== self._show_seq_id) return;
                p.play(loop_anim);
            });
        },
        /** :433-435 */
        _seed_reset: function () { this._player().play('RESET'); },
        /** :439-440 */
        _is_golden_fish_level: function () {
            return isGoldenKind(int(dget(this._level_config, 'kind', LevelKind.MAIN)));
        },
        /** :462-472 — đặt spine mèo về khung 0 của animation mồi, dừng thời gian, ẩn. */
        _reset_cat_spine: function () {
            var list = [this._cat, this._cat_gf];
            for (var i = 0; i < list.length; i++) {
                var sp = list[i];
                if (!sp) continue;
                sp.setVisibleG(true);
                var st = sp.get_animation_state();
                if (st) {
                    st.set_animation(dget(CAT_SEED_ANIM, sp.gName, 'appear'), false, 0);
                    st.set_time_scale(0.0);
                }
                sp.update_skeleton(0.0);
                sp.setVisibleG(false);
            }
        },
        /** :475-481 */
        _resume_cat_spine: function () {
            var list = [this._cat, this._cat_gf];
            for (var i = 0; i < list.length; i++) {
                if (!list[i]) continue;
                var st = list[i].get_animation_state();
                if (st) st.set_time_scale(1.0);
            }
        },
        /** :489-501 — mèo pass_anim_cat: RESET -> Appear_PassanimcatN (+ tiếng) -> LoopN. */
        _play_pass_anim_cat: function (seq_id, appear, loop, win_sound, done) {
            var self = this, p = this._player();
            p.stop();
            this._seed_reset();
            snd(win_sound === undefined || win_sound === null ? 'LEVEL_WIN' : win_sound);
            p.play(appear);
            this._await_anim_finished(function () {
                if (seq_id === self._show_seq_id) p.play(loop);
                if (done) done();
            });
        },
        /**
         * _show_pass_board (:507-555): bảng pass_page g1 / g2 (pass_page_g1/g2_board.tscn không chuyển — pass_page = 0
         * không tới). Trả false = không hiện được, show_win đi tiếp thân mặc định.
         */
        _show_pass_board: function (which) {
            logOnce('MDWinPage: pass_page ' + which + ' chua port, dung than mac dinh');
            return false;
        },
        /** :568-584 */
        _restore_default_win_body: function () {
            if (this._pass_board) this._pass_board.setVisibleG(false);
            var n = this.node, i;
            var on = [this._title_up, n.find('Root/Ctrl/VictoryCatGlow'), n.find('Root/Ctrl/EffectFlreworks'),
                n.find('Root/Ctrl/VBoxContainer')];
            for (i = 0; i < on.length; i++) if (on[i]) on[i].setVisibleG(true);
            EndTitleArtStyle.apply(this._title, this._title_up, this._title_style_cache, LEGACY_TITLE_STYLE);
            var off = [this._cat, this._cat_gf, this._ray_light, n.find('Root/Ctrl/EffectRayLight')];
            for (i = 0; i < off.length; i++) if (off[i]) off[i].setVisibleG(false);
        },

        // ------------------------------------------------------------------ popup sau khi thắng (:593-733)
        /** :593-628 — chờ hết phần vào (2,467 s) rồi quà VIP -> chấm sao -> push. */
        _run_post_win_popups: function (seq_id, done) {
            var fin = once(done), self = this;
            var lv = int(dget(this._level_config, 'level', 0));
            var will_show_rate_us = this._is_rate_us_eligible(lv);
            var will_show_push = this._check_push_guide_eligible(lv);
            var will_show_vip_gift = canClaimVip();
            if (will_show_rate_us || will_show_push || will_show_vip_gift) MDUI.blockInputBriefly(this.node, APPEAR_DURATION);
            if (will_show_rate_us) this._next_btn.setProp('modulate:a', 0.0);
            var expired = function () {
                if (seq_id === self._show_seq_id) return false;
                if (will_show_rate_us) self._restore_next_btn();
                fin();
                return true;
            };
            MDUI.after(APPEAR_DURATION, function () {               // get_tree().create_timer(...).timeout
                if (expired()) return;
                runVipDailyGiftFlow(function () {
                    if (expired()) return;
                    var push = function () { self._show_push_guide(seq_id, fin); };
                    if (!will_show_rate_us) { push(); return; }
                    self._show_rate_us(seq_id, function () {
                        if (seq_id !== self._show_seq_id) { fin(); return; }
                        push();
                    });
                });
            });
        },
        /** :632-635 (+ rateUsPageReady: trang rate_us_page_v2 chưa port script thì coi như không đủ điều kiện). */
        _is_rate_us_eligible: function (lv) {
            var A = ADS();
            return !!ab('rate_us_pop', 'is_eligible_at_game_win', lv >= 8, lv, int(GS('get_session_consecutive_wins', [], 0))) &&
                !GS('has_shown_rate_us', [], false) && (A ? !!A.is_online() : true) && rateUsPageReady();
        },
        /** :638-639 */
        _check_push_guide_eligible: function (lv) { return PushGuideFlow.is_eligible(lv); },
        /** :645-654 */
        _show_rate_us: function (seq_id, done) {
            var self = this, lv = int(dget(this._level_config, 'level', 0));
            if (!this._is_rate_us_eligible(lv) || seq_id !== this._show_seq_id) {
                this._restore_next_btn();
                done();
                return;
            }
            GS('mark_rate_us_shown');
            this._run_rate_us_flow(function () {
                self._restore_next_btn();
                done();
            });
        },
        /**
         * :656-670 — await rate_us.closed(data {star_count, is_submitted}) (rate_us_page_v2.gd phát sau phần đóng, trên
         * node trang); trang bị ẩn bằng đường khác thì coi như đóng không chấm. > 4 sao: InAppReviewManager.request_review
         * (plugin store, portal không có) -> bỏ; <= 4 sao đã gửi: trang FEEDBACK (chưa có trong MDUI.REG -> bỏ qua).
         */
        _run_rate_us_flow: function (done) {
            var self = this;
            this._await_page_closed('rate_us_v2', MDUI.show('rate_us_v2'), function (data) {
                MDUI.hide('rate_us_v2');
                var submitted = !!dget(data, 'is_submitted', false), stars = num(+dget(data, 'star_count', 0), 0);
                if (submitted && stars > 4) { done(); return; }
                if (submitted && stars <= 4) {
                    if (!MDUI.REG.feedback) { logOnce('MDWinPage: trang FEEDBACK chua co trong MDUI.REG, bo qua'); done(); return; }
                    self._await_page_closed('feedback', MDUI.show('feedback', { as_dlg: true }), function () {
                        MDUI.hide('feedback');
                        done();
                    });
                    return;
                }
                done();
            });
        },
        /** await page.closed: signal 'closed'(data) trên node trang, hoặc trang đã ẩn (data rỗng). */
        _await_page_closed: function (name, page, cb) {
            var settled = false, node = page && page.node ? page.node : null;
            var finish = function (data) {
                if (settled) return;
                settled = true;
                if (node) node.off('closed', onClosed);
                cb(data && typeof data === 'object' ? data : {});
            };
            var onClosed = function (data) { finish(data); };
            if (!node) { finish({}); return; }
            node.on('closed', onClosed);
            MDUI.awaitHidden(name, function () { finish({}); });
        },
        /**
         * :680-729 — push_permission 0: PushGuideFlow.is_eligible luôn false. Nhánh xin quyền (UniKitManager
         * can_request_permission / request_notification_permission / PRE_PUSH_GUIDE) không có trên portal: không port.
         */
        _show_push_guide: function (seq_id, done) {
            var lv = int(dget(this._level_config, 'level', 0));
            if (!PushGuideFlow.is_eligible(lv)) { done(); return; }
            if (seq_id !== this._show_seq_id) { done(); return; }
            logOnce('MDWinPage: push guide chua port (portal khong xin quyen push)');
            done();
        },
        /** :731-733 */
        _restore_next_btn: function () {
            var tw = MDTween.create(this.node);
            tw.tweenProperty(this._next_btn, 'modulate:a', 1.0, 0.25);
        },

        // ------------------------------------------------------------------ tiêu đề / nút Next (:737-817)
        /** :737-743 */
        _setup_win_title: function () {
            var override_title = String(dget(this._win_text, 'title', ''));
            if (override_title !== '') { this._apply_title_text(override_title); return; }
            this._apply_title_text(this._pick_default_win_title());
        },
        /** :748-750 */
        _apply_title_text: function (title_text) {
            this._title.setText(title_text);
            this._title_up.setText(title_text);
        },
        /** :754-767 — màn khó: WIN_TITLE_HARD; còn lại bốc ngẫu nhiên khác tiêu đề lần trước. */
        _pick_default_win_title: function () {
            var lv = int(dget(this._level_config, 'level', 0)), key;
            var _is_hard = isHardLevel(lv) || isSuperHardLevel(lv);
            if (lv > 0 && _is_hard) key = 'WIN_TITLE_HARD';
            else {
                var last = this._last_win_title;
                var pool = WIN_TITLES_NORMAL.filter(function (k) { return k !== last; });
                key = pool[randi() % pool.length];
            }
            this._last_win_title = key;
            return tr(key);
        },
        /** :771-801 */
        _setup_next_btn: function () {
            var lc = this._level_config, nb = this._next_btn;
            if (dget(lc, 'is_daily', false)) { nb.setVisibleG(false); return; }
            if (this._is_replay()) {                                     // PANDOKU: chơi lại màn đã qua -> "Continue" về Home
                nb.setVisibleG(true);
                nb.setProp('btn_text', this._compute_next_btn_label());
                nb.setProp('super_hard', false);
                nb.setProp('show_difficult', false);
                GoldenFishBtnStyle.apply(nb, false);
                return;
            }
            var lv = int(dget(lc, 'level', 0));
            if (lv > 0) {
                nb.setVisibleG(true);
                var next_lv = this._next_level_index();
                nb.setProp('btn_text', this._compute_next_btn_label());
                var next_is_super_hard = isSuperHardLevel(next_lv);
                nb.setProp('super_hard', next_is_super_hard);
                nb.setProp('show_difficult', next_is_super_hard || isHardLevel(next_lv));
                nb.setProp('hard_effect_variant', int(ab('hard_button', 'effect_variant', 0)));
                GoldenFishBtnStyle.apply(nb, this._is_next_level_golden_fish());
                return;
            }
            var bp = dget(lc, 'bank_params', {});
            if (!isEmpty(bp)) {
                nb.setVisibleG(true);
                nb.setProp('show_difficult', false);
                nb.setProp('super_hard', false);
                nb.setProp('btn_text', this._compute_next_btn_label());
                GoldenFishBtnStyle.apply(nb, false);
            } else nb.setVisibleG(false);
        },
        /** :805-817 */
        _compute_next_btn_label: function () {
            var lc = this._level_config;
            if (dget(lc, 'is_daily', false)) return '';
            if (this._is_replay()) {                                     // PANDOKU: chơi lại -> màn kế tiếp
                var rn = this._replay_next();
                return rn > 0 ? fmt(tr('GAME_LEVEL_TITLE'), [rn]) : tr('WIN_CONTINUE');
            }
            var lv = int(dget(lc, 'level', 0));
            if (lv > 0 && this._next_level_index() > MD_MAX_LEVEL) return tr('WIN_CONTINUE');   // PANDOKU: hết 200 màn
            if (lv > 0) return fmt(tr('GAME_LEVEL_TITLE'), [this._next_level_index()]);
            var bp = dget(lc, 'bank_params', {});
            if (isEmpty(bp)) return '';
            var idx = int(dget(bp, 'bank_index', 1)), total = int(dget(bp, 'bank_total', 1));
            var next_idx = (total !== 0 ? idx % total : 0) + 1;
            return this._bank_next_label(bp, next_idx);
        },

        // ------------------------------------------------------------------ chữ thống kê / phần trăm / g4 (:821-936)
        /** :821-831 — chỉ khi level_config có beat_percent (chỉ trang daily ghi khoá này: không tới từ game_page). */
        _maybe_show_stats_label: function () {
            var beat = num(+dget(this._level_config, 'beat_percent', -1.0), -1.0);
            if (beat < 0.0) return;
            var elapsed = int(dget(this._level_config, 'elapsed_sec', 0));
            var m = int(elapsed / 60), s = elapsed % 60;
            var top = snappedf(100.0 - beat, 0.1);
            this._show_stats_label(fmt('\u23f1 %02d:%02d  \u00b7  Top %s', [m, s, percent(top, 1)]));
        },
        /** :835-841 */
        _maybe_show_beat_percent_tip: function () {
            if (!this._beat_percent_label) return;
            var text = String(dget(this._win_text, 'body', ''));
            this._beat_percent_label.setVisibleG(text !== '');
            if (text !== '') this._beat_percent_label.setText(text);
        },
        /** :849-880 — pass_page = 4 (g4): ô Time / Score / Combo chạy số; control: ẩn InfoGroup. */
        _apply_g4_inline: function () {
            if (!this._g4_info) return;
            var lc = this._level_config;
            if (!(ab('pass_page', 'is_g4', false) && !dget(lc, 'is_daily', false))) { this._g4_info.setVisibleG(false); return; }
            this._g4_time_key.setText(tr('PASS_PAGE_TIME'));
            this._g4_score_key.setText(tr('PASS_PAGE_SCORE'));
            this._g4_combo_key.setText(tr('PASS_PAGE_COMBO'));
            var elapsed = Math.ceil(num(+dget(lc, 'elapsed_sec', 0.0), 0));
            var score = int(dget(lc, 'final_score', 0)), combo = int(dget(lc, 'max_combo', 0));
            this._g4_time.setText(this._format_pp_time(0));
            this._g4_score.setText(this._format_pp_score(0));
            this._g4_combo.setText('0');
            this._g4_info.setVisibleG(true);
            this._g4_info.setProp('modulate:a', 0.0);
            if (this._g4_roll_tween && this._g4_roll_tween.isValid()) this._g4_roll_tween.kill();
            var G4_ROLL_DELAY = 1.0, G4_ROLL_DUR = 0.65, self = this;                      // :872-873
            var tw = this._g4_roll_tween = MDTween.create(this.node).setParallel(true);
            tw.tweenProperty(this._g4_info, 'modulate:a', 1.0, 0.2).setDelay(G4_ROLL_DELAY - 0.2);
            tw.tweenMethod(function (f) { self._g4_roll_time(f); }, 0.0, elapsed, G4_ROLL_DUR).setDelay(G4_ROLL_DELAY);
            tw.tweenMethod(function (f) { self._g4_roll_score(f); }, 0.0, score, G4_ROLL_DUR).setDelay(G4_ROLL_DELAY);
            tw.tweenMethod(function (f) { self._g4_roll_combo(f); }, 0.0, combo, G4_ROLL_DUR).setDelay(G4_ROLL_DELAY);
        },
        _g4_roll_time: function (f) { var n = live(this._g4_time); if (n && !n._gdead) n.setText(this._format_pp_time(gdRound(f))); },   // :883-885
        _g4_roll_score: function (f) { var n = live(this._g4_score); if (n && !n._gdead) n.setText(this._format_pp_score(gdRound(f))); },   // :888-890
        _g4_roll_combo: function (f) { var n = live(this._g4_combo); if (n && !n._gdead) n.setText(String(gdRound(f))); },   // :893-895
        /** :898-906 — mm:ss (có giờ thì hh:mm:ss), kẹp 0..86399. */
        _format_pp_time: function (total_sec) {
            total_sec = Math.min(Math.max(int(total_sec), 0), 24 * 3600 - 1);
            var h = int(total_sec / 3600), m = int((total_sec % 3600) / 60), s = total_sec % 60;
            if (h > 0) return fmt('%02d:%02d:%02d', [h, m, s]);
            return fmt('%02d:%02d', [m, s]);
        },
        /** :910-919 — dấu phẩy nghìn. */
        _format_pp_score: function (v) {
            v = int(v);
            var s = String(Math.abs(v)), out = '', cnt = 0;
            for (var i = s.length - 1; i >= 0; i--) {
                out = s.charAt(i) + out;
                cnt += 1;
                if (cnt % 3 === 0 && i > 0) out = ',' + out;
            }
            return (v < 0 ? '-' : '') + out;
        },
        /** :921-936 — Label 42 px trắng trên nút Next, mờ dần hiện + trôi lên 10 px. */
        _show_stats_label: function (text) {
            var nb = real(this._next_btn), par = nb.gParent;
            var lbl = new MDLayout.Node({ n: 'StatsLabel', t: 'Label', p: { horizontal_alignment: 1,
                'theme_override_font_sizes/font_size': 42, 'theme_override_colors/font_color': { c: [1, 1, 1, 1] },
                modulate: { c: [1, 1, 1, 0] } } }, { R: [] }, null);
            lbl.setText(text);
            par.gAdd(lbl);
            lbl.applyZ();
            lbl.setProp('size', [nb.gw, 70.0]);
            lbl.setProp('position', [nb.gx, nb.gy - 100.0]);
            MDLayout.markDirty();
            var start_y = lbl.gy;
            var tw = MDTween.create(lbl);
            tw.tweenInterval(0.6);
            tw.setParallel(true);
            tw.tweenProperty(lbl, 'modulate:a', 1.0, 0.4);
            tw.tweenProperty(lbl, 'position:y', start_y - 10.0, 0.4).setEase(MDTween.EASE.OUT);
        },

        // ------------------------------------------------------------------ Next (:948-1099)
        /**
         * PANDOKU (anh 08/12 "sửa phím back"): Back cứng ở trang thắng = về sảnh Pandoku (gốc: không làm gì). Màn đã chốt thắng
         * trước khi trang này hiện (_md_level_won), nên về sảnh không mất tiến độ. Chỉ chạy khi nút Next đã hiện rõ (hết
         * hoạt cảnh / rate us), như chạm nút Next.
         */
        _on_back_request: function () {
            if (!this.is_showing()) return;
            var nb = real(this._next_btn);
            if (!nb || nb._gdead || !nb.gvis || num(nb.getProp('modulate:a'), 1) < 0.99) return;
            var lv = int(dget(this._level_config, 'level', 0));
            MDUI.hideAllExcept(['home']);
            MDUI.show('home', this._is_replay() ? { from_replay: lv } : {});
        },
        /** :948-953 */
        _on_next_btn_pressed: function () {
            // Tracker.track_btn_click (GOLDEN_FISH_PLAY / LEVEL_PLAY): bỏ
            haptic('WIN_NEXT_BTN');
            this._run_next_flow();
        },
        /** :961-997 — quà mùa rank -> mở mùa -> (đảo streak) -> popup mùa mới -> màn sau. */
        _run_next_flow: function (done) {
            var fin = once(done), self = this, lc = this._level_config;
            if (this._is_replay()) { this._go_next_level(); fin(); return; }   // PANDOKU: không rank / streak, về Home
            var main_lv = int(dget(lc, 'level', 0));
            var is_daily = !!dget(lc, 'is_daily', false);
            var is_main = !is_daily && main_lv > 0;
            var go_next = function () {
                if (is_main && RANK('isOpenNotJoined', [], false)) {
                    self._run_rank_open_popup(function () {
                        if (!self.node.gvis) { fin(); return; }
                        self._go_next_level();
                        fin();
                    });
                    return;
                }
                self._go_next_level();
                fin();
            };
            var after_rank = function () {
                if (!is_daily && ab('daily_streak', 'is_settle_reorder', false)) {
                    self._run_streak_queue_after_next(function () {
                        if (!self.is_showing()) { fin(); return; }
                        go_next();
                    });
                    return;
                }
                go_next();
            };
            if (!is_main) { after_rank(); return; }
            if (!isEmpty(RANK('getPendingReward', [], null))) {
                claimRankReward();
                MDUI.after(0, function () {                          // await get_tree().process_frame
                    MDUI.awaitHidden('award', function () {
                        if (!self.node.gvis) { fin(); return; }
                        RANK('maybeOpen', [false]);
                        after_rank();
                    });
                });
                return;
            }
            RANK('maybeOpen', [false]);
            after_rank();
        },
        /** :1003-1016 — daily_streak 7 (đảo): cứu chuỗi rồi trang STREAK (LIT khi chuỗi = 1, không thì SETTLE). */
        _run_streak_queue_after_next: function (done) {
            var self = this;
            var show = function () {
                if (!STREAK('hasPendingShow', [], false)) { done(); return; }
                self.node.setProp('modulate:a', 0.0);
                var mode = STREAK('pageModeAfterWin', [], 'settle');
                MDUI.show('streak', { state: mode === 'lit' ? STREAK_LIT : STREAK_SETTLE });
                MDUI.awaitHidden('streak', done);
            };
            if (STREAK('hasPendingReviveDecision', [], false) && typeof MDStreakReviveFlow !== 'undefined') {
                MDStreakReviveFlow.run(this, show);
                return;
            }
            show();
        },
        /** :1021-1038 — popup mùa mới; mùa đầu + danh tính mặc định -> trang PROFILE (hướng dẫn đặt tên). */
        _run_rank_open_popup: function (done) {
            var seq_id = this._show_seq_id, self = this;
            var dlg = MDUI.show('rank_activity_open_popup');
            if (!dlg) { done(); return; }
            MDUI.awaitHidden('rank_activity_open_popup', function () {
                RANK('confirmParticipation');
                if (seq_id !== self._show_seq_id) { done(); return; }
                if (int(RANK('getPeriodCount', [], 0)) === 1 && PROF('is_identity_default', [], true)) {
                    var profile = MDUI.show('profile', { from_rank_open_guide: true });
                    if (profile) { MDUI.awaitHidden('profile', done); return; }
                }
                done();
            });
        },
        /** :1049-1058 — đích Skip cá vàng; cá vàng chèn không chiếm số màn -> vẫn màn đó; còn lại lv + 1. */
        _next_level_index: function () {
            var lv = int(dget(this._level_config, 'level', 0));
            if (lv <= 0) return 0;
            if (this._gf_skip_target > 0) return this._gf_skip_target;
            if (isInsertGoldenKind(int(dget(this._level_config, 'kind', LevelKind.MAIN)))) return lv;
            return lv + 1;
        },
        /** :1062-1077 */
        _go_next_level: function () {
            var lc = this._level_config;
            if (this._is_replay()) {
                // PANDOKU (anh 01/11 "ấn continue phải chơi tiếp level sau chứ ko phải về lobby"): màn N+1 — còn là màn đã
                // qua thì chơi lại tiếp, tới màn đang dở thì vào màn thật; quá MD_MAX_LEVEL mới về Home.
                var rn = this._replay_next(), cur = int(GS('get_current_level', [], 1));
                if (rn <= 0) {
                    MDUI.hideAllExcept(['home']);
                    MDUI.show('home', { from_replay: int(dget(lc, 'level', 0)) });
                } else if (rn >= cur) MDUI.show('game', { level_index: cur });
                else MDUI.show('game', { level_index: rn, replay: true });
                return;
            }
            if (dget(lc, 'is_daily', false)) { MDUI.show('game', { level_index: GS('get_current_level', [], 1) }); return; }
            var lv = int(dget(lc, 'level', 0));
            if (lv > 0 && this._next_level_index() > MD_MAX_LEVEL) {           // PANDOKU: qua màn 200 -> Home (Levels)
                MDUI.hideAllExcept(['home']);
                MDUI.show('home', {});
                return;
            }
            if (lv > 0) { MDUI.show('game', { level_index: this._next_level_index() }); return; }
            var bp = dget(lc, 'bank_params', {});
            if (isEmpty(bp)) { MDUI.show('game', { level_index: 1 }); return; }
            var idx = int(dget(bp, 'bank_index', 1)), total = int(dget(bp, 'bank_total', 1));
            var next_idx = (total !== 0 ? idx % total : 0) + 1;
            this._play_bank_level(bp, next_idx, total);
        },
        /** PANDOKU: trang thắng của lượt chơi lại màn đã qua (MDGamePage ghi level_config.replay). */
        _is_replay: function () { return !!dget(this._level_config, 'replay', false); },
        /** PANDOKU: màn kế của lượt chơi lại (0 = đã là màn cuối MD_MAX_LEVEL). */
        _replay_next: function () {
            var n = int(dget(this._level_config, 'level', 0)) + 1;
            return n > 1 && n <= MD_MAX_LEVEL ? n : 0;
        },
        /** :1090-1099 */
        _is_next_level_golden_fish: function () {
            var lc = this._level_config;
            if (dget(lc, 'is_daily', false) || this._is_replay()) return false;
            if (int(dget(lc, 'level', 0)) <= 0) return false;
            return GoldenFishGate.should_show_golden_style(this._next_level_index(), !!GS('get_golden_fish_pending', [], false),
                !!ab('golden_fish_func', 'is_enabled', true));
        },

        // ------------------------------------------------------------------ link "Skip to Level N" (:1106-1379)
        _should_show_golden_fish_skip: function () { return this._is_next_level_golden_fish(); },   // :1106-1107
        /** :1111-1131 */
        _refresh_golden_fish_skip: function () {
            var self = this;
            this._gf_skip_busy = false;
            this._gf_skip_target = 0;
            if (this._gf_skip_timer) this.remove_timer(this._gf_skip_timer);
            this._gf_skip_timer = null;
            if (!this._gf_skip_link) return;
            this._gf_skip_link.setVisibleG(false);
            this._reset_gf_skip_layout();
            if (!this._should_show_golden_fish_skip()) return;
            this._apply_gf_skip_gap();
            this._gf_skip_link.setText(GoldenFishBtnStyle.skip_text(this._next_level_index()));
            this._gf_skip_timer = this.create_countdown(GF_SKIP_DELAY, function () { self._show_golden_fish_skip_link(); });
        },
        /** :1135-1137 */
        _reset_gf_skip_layout: function () {
            this._set_gf_skip_gap(GF_GAP_BASE);
            this._set_gf_top_pad(0);
        },
        /** :1154-1187 — khe trên link Skip + đệm trên chữ phần trăm, nội suy theo cao khung nhìn (1920 -> 2400). */
        _apply_gf_skip_gap: function () {
            var h = MDLayout.view()[1];
            var t = clampf((h - GF_H_SHORT) / (GF_H_TALL - GF_H_SHORT), 0.0, 1.0);
            var pad = gdRound(lerpf(GF_PAD_AT_SHORT, GF_PAD_AT_TALL, t));
            var skip_gap = GF_GAP_BASE + pad;
            if (this._safe_bottom_shift() > 0.0) skip_gap = GF_GAP_BASE;
            this._set_gf_skip_gap(skip_gap);
            this._set_gf_top_pad(pad);
        },
        /** :1205-1215 — màn ngắn (1920) nâng mèo / tia sáng 85 px và dồn khối chữ (skin v2 không chuyển). */
        _apply_screen_adapt: function () {
            var h = MDLayout.view()[1];
            var t = clampf((h - ADAPT_H_SHORT) / (ADAPT_H_TALL - ADAPT_H_SHORT), 0.0, 1.0);
            var rise = ADAPT_RISE_SHORT * (1.0 - t);
            this._apply_cat_rise(rise);
            this._apply_text_block_rise(rise, t);
        },
        /**
         * :1220-1237 — Node2D: position.y = gốc - rise. Tia (Control neo 0,5): position.y = gốc - rise = Control._set_position
         * giữ size, tức offset_top / offset_bottom cùng dời; làm thẳng trên offset (chỗ giữ lười trả position theo offset,
         * sai với neo 0,5).
         */
        _apply_cat_rise: function (rise) {
            var ctrl = this.node.find('Root/Ctrl'), base = this._adapt_cat_base_y, i, name;
            if (!ctrl) return;
            for (i = 0; i < ADAPT_CAT_NODES.length; i++) {
                name = ADAPT_CAT_NODES[i];
                var cat = ctrl.find(name);
                if (!cat) continue;
                if (!has(base, name)) base[name] = num(cat.getProp('position:y'), 0);
                cat.setProp('position:y', base[name] - rise);
            }
            for (i = 0; i < ADAPT_RAY_NODES.length; i++) {
                name = ADAPT_RAY_NODES[i];
                var ray = ctrl.find(name);
                if (!ray) continue;
                if (!has(base, name)) base[name] = [num(ray.getProp('offset_top'), 0), num(ray.getProp('offset_bottom'), 0)];
                ray.setProp('offset_top', base[name][0] - rise);
                ray.setProp('offset_bottom', base[name][1] - rise);
            }
        },
        /** :1253-1273 — separation 2 ở màn ngắn; ShortScreenBudget đáy VBox (căn giữa) đẩy khối chữ lên đúng rise. */
        _apply_text_block_rise: function (rise, t) {
            var vbox = this.node.find('Root/Ctrl/VBoxContainer');
            if (!vbox) return;
            var budget = vbox.find(ADAPT_BUDGET_NODE);
            if (!budget) { log('GameWinPage: thieu ' + ADAPT_BUDGET_NODE + ' (thich nghi man ngan hong)'); return; }
            if (this._adapt_vbox_base_sep === ADAPT_SEP_UNREAD) {
                this._adapt_vbox_base_sep = num(vbox.getProp('theme_override_constants/separation'), MDLayout.TH.boxSep);
            }
            var sep = gdRound(lerpf(ADAPT_VBOX_SEP_SHORT, this._adapt_vbox_base_sep, t));
            vbox.setProp('theme_override_constants/separation', sep);
            budget.setVisibleG(rise > 0.0);
            if (!(rise > 0.0)) { setMinY(budget, 0.0); return; }
            var k = this._visible_sibling_count(vbox, budget);
            var extra = this._adapt_vbox_base_sep * (k - 1) - sep * k + rise * 2.0;
            setMinY(budget, Math.max(0.0, extra));
        },
        /** :1278-1285 — con hiện của VBox trừ budget (mọi con đều là Control). */
        _visible_sibling_count: function (vbox, budget) {
            var count = 0, ch = (live(vbox) || vbox).gChildren || [], b = live(budget);
            for (var i = 0; i < ch.length; i++) {
                var c = ch[i];
                if (c === budget || (b && (c === b || c.real === b))) continue;
                if (!vis(c)) continue;
                count += 1;
            }
            return count;
        },
        /**
         * :1295-1300 — meta _safe_bottom_baseline do bộ né safe area gắn; MDUI bỏ safe area (cocos không báo inset) nên
         * không có meta -> 0.
         */
        _safe_bottom_shift: function () { return 0.0; },
        /** :1311-1318 */
        _set_gf_top_pad: function (pad) {
            var mc = this.node.find('Root/Ctrl/VBoxContainer/MarginContainer');
            if (!mc) return;
            if (this._gf_top_pad_base < 0.0) this._gf_top_pad_base = num(mc.getProp('custom_minimum_size:y'), 0);
            setMinY(mc, this._gf_top_pad_base + pad);
            mc.setProp('theme_override_constants/margin_top', pad);
        },
        /** :1329-1334 */
        _set_gf_skip_gap: function (top) {
            var gap = this.node.find('Root/Ctrl/VBoxContainer/GapBeforeSkip');
            if (!gap) { log('GameWinPage: thieu GapBeforeSkip'); return; }
            setMinY(gap, top);
        },
        /** :1338-1349 */
        _show_golden_fish_skip_link: function () {
            this._gf_skip_timer = null;
            if (!this._gf_skip_link || !this.is_showing() || !this._should_show_golden_fish_skip()) return;
            this._gf_skip_link.setVisibleG(true);
            this._apply_screen_adapt();
        },
        /** :1357-1379 — chưa hiện rõ (modulate < 0,99) thì nuốt chạm; bỏ cá vàng rồi sang màn chính hiện tại. */
        _on_golden_fish_skip_pressed: function () {
            if (this._gf_skip_busy) return;
            if (this._gf_skip_link && num(this._gf_skip_link.getProp('modulate:a'), 1) < GF_SKIP_READY_ALPHA) return;
            this._gf_skip_busy = true;
            // Tracker.track_btn_click(GOLDEN_FISH_SKIP): bỏ
            var next_lv = int(dget(this._level_config, 'level', 0)) + 1;
            GS('on_golden_fish_skipped', [next_lv]);
            this._gf_skip_target = int(GS('get_current_level', [], next_lv));
            this._run_next_flow();
        },

        // ------------------------------------------------------------------ bank (debug, :1382-1526)
        /**
         * :1382-1404 — sp / lk đọc danh sách của BankData (bank browser debug, không port) = như danh sách rỗng: rơi xuống
         * "#%d" (:1404); bank_lk_style và nhánh còn lại cùng dạng "N×N  Rr  #i".
         */
        _bank_next_label: function (bp, next_idx) {
            if (dget(bp, 'bank_sp', false) || dget(bp, 'bank_lk', false)) return fmt('#%d', [next_idx]);
            var sz = int(dget(bp, 'bank_size', 7)), rank = int(dget(bp, 'bank_rank', 1));
            return fmt('%d\u00d7%d  R%d  #%d', [sz, sz, rank, next_idx]);
        },
        /** :1407-1526 — chơi màn kế trong bank browser (BankData): không port. */
        _play_bank_level: function () { logOnce('MDWinPage: bank browser (BankData) khong port'); },
        /** :1532-1535 (chỉ Tracker dùng) */
        get_scr_name: function () {
            return this._is_golden_fish_level() ? 'golden_fish_game_success_scr' : 'normal_game_success_scr';
        }
    });
    MDLayout.script('scripts/module/result/view/game_win_page.gd', Page);

    return {
        Page: Page,
        APPEAR_DELAY: APPEAR_DELAY, APPEAR_DURATION: APPEAR_DURATION, WIN_TITLES_NORMAL: WIN_TITLES_NORMAL,
        LevelKind: LevelKind, GameStatus: GameStatus,
        PassTextStats: PassTextStats, PassTextStrategy: PassTextStrategy, EndTitleArtStyle: EndTitleArtStyle,
        GoldenFishBtnStyle: GoldenFishBtnStyle, GoldenFishGate: GoldenFishGate, PushGuideFlow: PushGuideFlow,
        /** Dùng chung với MDFailPage (cùng quy ước Godot). */
        util: { snappedf: snappedf, gdRound: gdRound, percent: percent, isHardLevel: isHardLevel,
            isSuperHardLevel: isSuperHardLevel, isGoldenKind: isGoldenKind, canClaimVip: canClaimVip,
            runVipDailyGiftFlow: runVipDailyGiftFlow, strW: strW, setMinY: setMinY },
        /** Test: randi / randf (mặc định Math.random). */
        setRandom: function (fn) { _rand = typeof fn === 'function' ? fn : Math.random; }
    };
})();
