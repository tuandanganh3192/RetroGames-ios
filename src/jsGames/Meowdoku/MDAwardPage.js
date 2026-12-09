// FILE: src/jsGames/Meowdoku/MDAwardPage.js
/**
 * MDAwardPage — trang nhận quà (UI 'award' và 'rank_frame_unlock', cùng scene award_page) + popup nhận quà (UI
 * 'reward_claim_popup') của Meowdoku 1.19.1. Script gốc gắn qua MDLayout.script, tên phương thức giữ như GDScript:
 *   award/view/award_page.gd              AwardPage (extends UIFrameWindow). Signal trong .tscn: DoubleCollectBtn.tag_pressed
 *       -> _on_collect_double_pressed, CollectBtn.tag_pressed -> _on_collect_pressed.
 *   award/view/other/award_cell.gd        AwardCell (UIChildWindow) — một ô đạo cụ (icon + số).
 *   daily_streak/view/streak_gift_cell.gd StreakGiftCell (UIChildWindow) — rương streak bay ra (Appear rồi Loop); chỉ chạy
 *       khi tạo bằng create_child (ô rương tĩnh trong trang streak không có on_show — MDStreakPage tự lái anim của nó).
 *   award/view/reward_claim_popup.gd      RewardClaimPopup (extends UIFrameWindow, UI 'reward_claim_popup').
 *
 * Hợp đồng:
 *   MDAward (award_render_streak_gift.gd / award_render_rank_gift.gd) -> MDUI.show('award') rồi
 *     page.setup_streak_gift(items, uid, on_persisted) / page.setup_rank_gift(items, uid, on_persisted, params)
 *     params = {top3_infos, place, win_count} (MDRank.claimReward().params). on_persisted() gọi đúng một lần trong on_hide
 *     (cộng quà + award_end). Trang tự đóng (MDUI.hide(get_ui_name())) sau Collect / x2 / bước khung.
 *   MDHomePage (rank_frame_unlock_popup) -> MDUI.show('rank_frame_unlock') rồi page.show_frame_tier_only(form, wins,
 *     'RANK_TIER_CELE'[, done]) và MDUI.awaitHidden('rank_frame_unlock').
 *   MDUI.show('reward_claim_popup', {items, claim?: fn -> bool, reason?, title?, text?, button?}): phát 'claimed'(granted)
 *     trên node trang rồi tự đóng. Người gọi gốc duy nhất: VipDailyGiftFlow (VIP, is_vip=0 -> không tới trong control).
 * Ngoài: MDAward (double_award, apply_prop_position, dispatch DIRECT), MDAds (UniKitManager: is_reward_valid /
 *   gen_show_id / is_reward_ready / show_reward + ad_rewarded / ad_closed / ad_error_occurred), MDAB (prop_position,
 *   rank_1st_frame, hint_cat), MDProfile (ProfileService; chưa nạp thì giá trị người mới), MDUI ('home' get_profile_entry_center
 *   / play_profile_shake, 'rank_activity_page' bục), MDHaptic, MDTween, MDAnim, MDText, MDFx2 (vệt sáng tw.gd), MDHud
 *   (GameAdBadge.show_ad, ToolButton.label_text), MDWidgets (btn_text của BtnWithTag).
 * await -> callback: _refresh_double_collect_stock_async, _on_collect_double_pressed (is_reward_ready), _gate_buttons_
 *   during_appear, _close_with_frame_effect, _play_frame_add(done), show_frame_tier_only(..., done),
 *   _play_frame_tier_upgrade(..., done), _fly_frame_to_profile(done), _fly_frame_to_podium(form, done),
 *   StreakGiftCell._play_appear_then_loop, RewardClaimPopup._fit_popup_text_height / _sync_cat (call_deferred).
 * A/B nhóm control: prop_position 0 (Locate trước Hint), hint_cat 0 (icon bóng đèn), rank_1st_frame 1 (khung #100 có bậc:
 *   lần nhất đầu tiên luôn chọn bậc 0 không anim Up; 5/15/30/50 lần -> bậc mới + Up).
 * Khác gốc (ghi rõ):
 *   - Sửa lỗi gốc: coroutine của lượt trước (is_reward_ready / is_reward_valid chờ tới 3 s, chuỗi bước khung) chạy tiếp
 *     sau khi trang ẩn rồi mở lượt mới -> hiện nút x2 / bật quảng cáo / hide_ui nhầm lượt mới. Mỗi lượt (on_hide, setup_*,
 *     show_frame_tier_only) tăng _seq, callback cũ tự dừng.
 *   - rank_gift_cell.gd chưa port: scene trần không có setup / collect_pressed -> gốc kẹt ở pha 1 (cả hai nút ẩn). Clone
 *     bỏ cell trần và vào thẳng pha 2 (log một lần). Có script (setup) thì chạy đúng gốc.
 *   - MDAnim nhớ đích track theo tên animation (cả null / node đã free): Appear của trang có track GiftCellLayer/
 *     StreakGiftCell (tạo lại mỗi lượt, không có ở chế độ rank) -> retarget() trước mỗi lần play: bản animation riêng của
 *     player bỏ track không thấy node (Godot bỏ qua lúc chạy) + xoá cache đích.
 *   - Node gỡ bằng destroy_child / queue_free: MDAnim.release trước (rương Loop lặp vô hạn, MDAnim không tự bỏ player của
 *     node đã free).
 *   - Control.item_rect_changed (RewardClaimPopup._sync_cat) không có trong MDLayout: nối 'resized' của Bg + gọi lại sau
 *     khi đo chữ.
 * Bỏ: Tracker (track_btn_click / track_dlg_show / notify_dlg_closed), _warm_rank_gift_cell / _gpu_warm_rank_gift_cell
 *   (chỉ làm nóng shader / SubViewport), @tool + Engine.is_editor_hint, push_warning / push_error chỉ còn log.
 */
var MDAwardPage = (function () {
    // ------------------------------------------------------------------ hằng gốc (award_page.gd)
    var GIFT_CELL_SCENE = 'streak_gift_cell';                                           // :5
    var AWARD_CELL_SCENE = 'award_cell';                                                // :6
    var FRAME_AVATAR_CELL = 'avatar_cell';                                              // :8
    var FRAME_ADD_SCALE = [2.1621623, 2.1621623];                                       // :12
    var RANK_GIFT_CELL = 'rank_gift_cell';                                              // :14
    var FRAME_TRAIL_SCENE = 'effect_score_trail', FRAME_BURST_SCENE = 'effect_score_burst';   // :16-17
    var FRAME_TRAIL_SHOW_DELAY = 0.2667, FRAME_FLY_START_DELAY = 0.3, FRAME_FLY_DURATION = 0.45;   // :19-21
    var FRAME_TRAIL_HIDE_DELAY = 0.1;                                                   // :23
    var FRAME_FLY_BEZIER_X = [0.389, -0.006, 0.933, 1.0];                               // :26
    var FRAME_FLY_BEZIER_Y = [0.544, -0.46, 1.0, 1.001];                                // :27
    var FRAME_HOLD_NO_ROLL = 0.6334, FRAME_HOLD_WITH_ROLL = 0.8;                        // :29-30
    var TIER_UP_ANIM = 'Up', TIER_FRAME_SWAP_SEC = 0.3;                                 // :32-33
    var TIER_WINS_COLOR = '#02BE52', TIER_WINS_FONT_SIZE = 80;                          // :35-36
    var TIER_GROUP_FADE_IN_SEC = 0.25;                                                  // :38
    var AD_PLACEMENT = 'reward';                                                        // :41 Tracker.Placement.REWARD
    var AD_POS = 'streak_x2_reward', AD_POS_RANK = 'rank_reward';                       // :42, :651 (tracker.gd:280-281)
    var AD_REWARD_GRACE_SEC = 1.0;                                                      // :52
    var POS_CENTER = [442, 0], POS_BOTTOM_LEFT = [244, 0], POS_BOTTOM_RIGHT = [640, 0];  // :78-80
    var POS_ROW_LEFT = [146, 0], POS_ROW_CENTER = [442, 0], POS_ROW_RIGHT = [738, 0];   // :83-85
    var GIFT_CELL_OFFSETS = [435.0, 493.0, 1515.0, 2893.0], GIFT_CELL_SCALE = 0.18;     // :380-385
    var CONTENT_SKIP_GIFT_SEC = 1.6;                                                    // :444
    var LAYER_DESIGN_H = 2400.0;                                                        // :554
    var PROFILE_ENTRY_FALLBACK = [119.5, 240.0];                                        // :1307
    var DLG = { CHALLENGE_REWARD: 'challenge_reward_dlg', CHALLENGE_REWARD_GET: 'challenge_reward_get_dlg' };   // tracker.gd:103-104
    // ProfileCatalog (profile/model/profile_catalog.gd)
    var FIRST_PLACE_FRAME_ID = 100;                                                     // :27
    var FIRST_FRAME_FORM_THRESHOLDS = [1, 5, 15, 30, 50], FIRST_FRAME_FORM_COUNT = 5;   // :31-32
    // AwardItem.Category (award/model/award_item.gd:5)
    var Category = { TOOL: 0, FRAME: 1 };
    // award_cell.gd
    var ICON_Y_BIAS = -55.21;                                                           // :16
    var FRAME_CELL_POS = [5.5, 13.5];                                                   // :21
    var ICON_BY_KIND = {                                                                // :29-33
        locate: ['res://assets/sprites/game/tool_cat_item.png', [106, 106]],
        hint: ['res://assets/sprites/game/icon_hint_lamp.png', [106, 106]],
        draft: ['res://assets/sprites/game/icon_draft_pencil.png', [106, 106]]
    };
    // reward_claim_popup.gd
    var KIND_LOCATE = 'locate', KIND_HINT = 'hint', SLOT_KINDS = [KIND_LOCATE, KIND_HINT];   // :56-58
    var POPUP_TEXT_MAX_H = 650.0, POPUP_TEXT_BASE_FS = 70, POPUP_TEXT_MIN_FS = 40;     // :61-65
    var CAT_Y_OFFSET = -347;                                                            // :76
    var HINT_SQUARE_SIDE = 106.0, HINT_SQUARE_Y_BIAS = -7.0;                            // :171

    // ------------------------------------------------------------------ tiện ích
    function log(s) { if (typeof cc !== 'undefined' && cc.log) cc.log(s); }
    var _logged = {};
    function logOnce(s) { if (_logged[s]) return; _logged[s] = true; log(s); }
    function noop() {}
    function has(o, k) { return o !== null && o !== undefined && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k); }
    function dget(d, k, dv) { return has(d, k) && d[k] !== undefined && d[k] !== null ? d[k] : dv; }
    function int(v) { v = +v || 0; return v < 0 ? Math.ceil(v) : Math.floor(v); }
    function num(v, dv) { return typeof v === 'number' && !isNaN(v) ? v : dv; }
    function tr(k) { return typeof MDData !== 'undefined' && MDData.tr ? MDData.tr(k) : k; }
    function real(n) { return n && n.lazy ? n.need() : n; }
    /** Node đã dựng (không dựng chỗ giữ lười); chưa dựng -> null. */
    function live(n) { return n && n.lazy ? (n.real || null) : (n || null); }
    /** is_instance_valid (chỗ giữ lười chưa dựng vẫn hợp lệ). */
    function valid(n) { if (!n) return false; if (n.lazy && n.real) n = n.real; return !n._gdead; }
    function setVis(n, v) { if (n) n.setProp('visible', !!v); }
    function playerOf(n) { n = real(n); return n && !n._gdead ? n.anim() : null; }
    /** await <AnimationPlayer>.animation_finished (một lần). */
    function onceFinished(an, fn) {
        an = real(an);
        var h = function () { an.off('animation_finished', h); fn(); };
        an.on('animation_finished', h);
    }
    /** create_tween().tween_interval(sec) + await finished (tween gắn node: node chết thì không chạy tiếp). */
    function interval(node, sec, fn) {
        var t = MDTween.create(real(node));
        t.tweenInterval(sec);
        t.tweenCallback(fn);
        return t;
    }
    /** Godot đổi offset / anchor là đặt lại rect ngay. */
    function relayout(n) {
        var r = live(n);
        if (!r || r._gdead) return;
        var par = r.gParent;
        if (par && par.isContainer) return;
        r._anchorLayout();
        r.layoutTree();
    }
    /** reparent(cha_mới, keep_global_transform = false): JSB nhả node khi removeFromParent -> retain / release bao quanh. */
    function reparent(n, to) {
        if (n.retain) n.retain();
        if (n.gParent) n.gParent.gRemove(n);
        to.gAdd(n);
        if (n.release) n.release();
        if (n.isControl && !n.isLayer && !to.isContainer) n._anchorLayout();
        n.layoutTree();
        n.applyZ();
        MDLayout.markDirty();
    }
    /** queue_free: bỏ mọi AnimationPlayer của cây khỏi MDAnim rồi free. */
    function freeTree(n) {
        n = live(n);
        if (!n || n._gdead) return;
        if (typeof MDAnim !== 'undefined' && MDAnim.release) MDAnim.release(n);
        n.free();
    }
    /** get_global_rect().get_center(): tâm Control trên canvas Godot. */
    function gcenter(n) {
        n = real(n);
        var s = MDLayout.stageScale(), vh = MDLayout.view()[1];
        var w = n.convertToWorldSpace(cc.p(n.gw * 0.5, n.gh * 0.5));
        return [w.x / s, vh - w.y / s];
    }
    /**
     * Trước mỗi lần play `name`: dựng lại bản animation riêng của player — bỏ track trỏ node không có (Godot bỏ qua lúc
     * chạy) — và xoá cache đích track của MDAnim (đích tạo lại / free giữa các lượt). Trả player.
     */
    function retarget(apNode, name) {
        var p = playerOf(apNode);
        if (!p) return null;
        var cur = p.lib[name];
        if (!cur) return p;
        var orig = cur._mdOrig || cur, root = p.root(), keep = [], dropped = false, i;
        for (i = 0; i < orig.tracks.length; i++) {
            var tk = orig.tracks[i], path = tk.path || '', colon = path.indexOf(':');
            var np = colon >= 0 ? path.substring(0, colon) : path;
            var tg = root ? root.find(np || '.') : null;
            if (tg && !tg._gdead) keep.push(tk); else dropped = true;
        }
        var want = orig;
        if (dropped) {
            want = {};
            for (var k in orig) if (orig.hasOwnProperty(k)) want[k] = orig[k];
            want.tracks = keep;
            want._mdOrig = orig;
        }
        p.lib[name] = want;
        if (p._cache) delete p._cache[name];
        if (p.cur === cur) { p.cur = want; p._lastKey = {}; }
        return p;
    }

    // ---- module ngoài (gọi lúc chạy, thiếu thì giá trị nhóm control / người mới)
    function gcall(g, m, args, dv) {
        if (!g || typeof g[m] !== 'function') { logOnce('MDAwardPage: thieu ham ' + m); return dv; }
        return g[m].apply(g, args || []);
    }
    function abCfg(cfg) { return typeof MDAB !== 'undefined' && MDAB ? (MDAB[cfg] || null) : null; }
    /** ABTestManager.<cfg>.<m>(...); dv = giá trị nhóm control khi thiếu MDAB. */
    function ab(cfg, m, dv) { return gcall(abCfg(cfg), m, Array.prototype.slice.call(arguments, 3), dv); }
    function AWARD() { return typeof MDAward !== 'undefined' ? MDAward : null; }
    function ADS() { return typeof MDAds !== 'undefined' ? MDAds : null; }
    /** ProfileService (MDProfile): thiếu hàm thì dv (người mới). */
    function PROF(m, args, dv) {
        if (typeof MDProfile === 'undefined' || !MDProfile || typeof MDProfile[m] !== 'function') {
            logOnce('MDAwardPage: thieu MDProfile.' + m);
            return dv;
        }
        return MDProfile[m].apply(MDProfile, args || []);
    }
    function haptic(pos) { if (typeof MDHaptic !== 'undefined' && MDHaptic.play_at) MDHaptic.play_at(pos); }   // VibrateManager.play_at
    /** Gọi phương thức của script avatar_cell.gd (MDProfilePage.AvatarCell) trên node ô (thiếu script -> log một lần). */
    function cellCall(cell, m, args) {
        var r = live(cell), o = r ? r.sobj : null;
        if (o && typeof o[m] === 'function') return o[m].apply(o, args || []);
        logOnce('MDAwardPage: avatar_cell.gd chua port (' + m + ')');
        return null;
    }
    // ProfileCatalog
    function is_valid_form(form) { return form >= 0 && form < FIRST_FRAME_FORM_COUNT; }    // :60-61
    function form_for_wins(wins) {                                                        // :70-75
        var best = -1;
        for (var i = 0; i < FIRST_FRAME_FORM_COUNT; i++) if (wins >= FIRST_FRAME_FORM_THRESHOLDS[i]) best = i;
        return best;
    }
    /** _bezier_axis (:1196-1198) */
    function bezier_axis(u, a1, a2) {
        var v = 1.0 - u;
        return 3.0 * v * v * u * a1 + 3.0 * v * u * u * a2 + u * u * u;
    }
    /** _bezier_deriv (:1202-1204) */
    function bezier_deriv(u, a1, a2) {
        var v = 1.0 - u;
        return 3.0 * v * v * a1 + 6.0 * v * u * (a2 - a1) + 3.0 * u * u * (1.0 - a2);
    }
    /** _solve_bezier_x (:1208-1230): Newton 8 vòng, không hội tụ thì chia đôi 20 vòng. */
    function solve_bezier_x(t, x1, x2) {
        var u = t, i;
        for (i = 0; i < 8; i++) {
            var fx = bezier_axis(u, x1, x2) - t;
            if (Math.abs(fx) < 0.0001) return u;
            var d = bezier_deriv(u, x1, x2);
            if (Math.abs(d) < 1e-06) break;
            u -= fx / d;
        }
        var lo = 0.0, hi = 1.0;
        u = t;
        for (i = 0; i < 20; i++) {
            var x = bezier_axis(u, x1, x2);
            if (Math.abs(x - t) < 0.0001) break;
            if (x < t) lo = u; else hi = u;
            u = (lo + hi) * 0.5;
        }
        return u;
    }
    /** _cubic_bezier (:1186-1192): cp = [x1, y1, x2, y2] như cubic-bezier CSS. */
    function cubic_bezier(t, cp) {
        if (t <= 0.0) return 0.0;
        if (t >= 1.0) return 1.0;
        return bezier_axis(solve_bezier_x(t, cp[0], cp[2]), cp[1], cp[3]);
    }

    // ================================================================== StreakGiftCell (streak_gift_cell.gd)
    var StreakGiftCell = MDUI.page({
        _init: function () { this._glow_layer_img = null; this._treasure_box = null; this._anim = null; },
        _ready: function () {                                                           // :4-6
            var n = this.node;
            this._glow_layer_img = n.find('GlowLayerImg');
            this._treasure_box = n.find('TreasureBox');
            this._anim = n.find('AnimationPlayer');
        },
        on_create: function () {},                                                      // :14-15
        on_show: function (params) { this._play_appear_then_loop(); },                  // :18-21
        /** :25-35 — Appear (rung STREAK_GIFT ở 1,67 s) rồi Loop. */
        _play_appear_then_loop: function () {
            var self = this, p = playerOf(this._anim);
            if (!p) return;
            if (p.has('Appear')) {
                p.play('Appear');
                MDUI.after(1.67, function () { haptic('STREAK_GIFT'); });               // SceneTreeTimer: rung cả khi ô đã gỡ
                onceFinished(this._anim, function () {
                    if (!valid(self._anim)) return;
                    self._play_loop();
                });
                return;
            }
            this._play_loop();
        },
        /** :39-43 — Animation "Loop" (tài nguyên dùng chung) đặt LOOP_LINEAR rồi play. */
        _play_loop: function () {
            var p = playerOf(this._anim);
            if (!p || !p.has('Loop')) return;
            p.get('Loop').loop = 1;
            p.play('Loop');
        },
        on_hide: function () {},                                                        // :46-47
        on_destroy: function () {}                                                      // :50-51
    });
    MDLayout.script('scripts/module/daily_streak/view/streak_gift_cell.gd', StreakGiftCell);

    // ================================================================== AwardCell (award_cell.gd)
    var AwardCell = MDUI.page({
        _init: function () { this._bg = null; this._icon = null; this._count_txt = null; this._avatar_cell = null; },
        _ready: function () {                                                           // :35-37
            var n = this.node;
            this._bg = n.find('Frame');
            this._icon = n.find('IconImg');
            this._count_txt = n.find('CountTxt');
        },
        /** :43-48 — params {category, kind, frame_id, count}. */
        on_show: function (params) {
            var category = int(dget(params, 'category', Category.TOOL));
            if (category === Category.FRAME) this.set_frame_award(int(dget(params, 'frame_id', 0)));
            else this.set_award(String(dget(params, 'kind', '')), int(dget(params, 'count', 0)));
        },
        /** :52-76 */
        set_award: function (kind, count) {
            this._set_tool_visual(true);
            if (this._count_txt) this._count_txt.setText(String(count));
            var entry = has(ICON_BY_KIND, kind) ? ICON_BY_KIND[kind] : null;
            if (!entry) {
                log('[AwardCell] unknown kind: ' + kind);
                if (this._icon) this._icon.setProp('texture', null);
                return;
            }
            var tex = entry[0], size = entry[1];
            if (kind === 'hint') {                                                      // hint_cat 0 -> null: giữ bóng đèn
                var cat_tex = ab('hint_cat', 'icon_texture', null);
                if (cat_tex !== null) tex = cat_tex;
            }
            if (!this._icon) return;
            this._icon.setProp('texture', MDLayout.texRes(this._icon, tex));
            this._icon.setProp('offset_left', -size[0] * 0.5);
            this._icon.setProp('offset_top', ICON_Y_BIAS - size[1] * 0.5);
            this._icon.setProp('offset_right', size[0] * 0.5);
            this._icon.setProp('offset_bottom', ICON_Y_BIAS + size[1] * 0.5);
            relayout(this._icon);
        },
        /** :81-89 — ô khung (award_page lọc FRAME khỏi ô nên không tới; giữ cho đủ). */
        set_frame_award: function (frame_id) {
            this._set_tool_visual(false);
            if (!this._avatar_cell) {
                this._avatar_cell = MDLayout.instance(FRAME_AVATAR_CELL, real(this.node));
                if (this._avatar_cell) this._avatar_cell.setProp('position', FRAME_CELL_POS.slice());
            }
            if (!this._avatar_cell) return;
            cellCall(this._avatar_cell, 'set_base_visible', [false]);
            cellCall(this._avatar_cell, 'set_avatar_visible', [false]);
            cellCall(this._avatar_cell, 'set_frame', [frame_id]);
        },
        /** :93-99 */
        _set_tool_visual: function (shown) {
            setVis(this._bg, shown);
            setVis(this._icon, shown);
            setVis(this._count_txt, shown);
        }
    });
    MDLayout.script('scripts/module/award/view/other/award_cell.gd', AwardCell);

    // ================================================================== AwardPage (award_page.gd)
    var Page = MDUI.page({
        _init: function () {
            this._tier_fade_tw = null;                                                  // :40
            this._collect_btn_orig_top = 0.0; this._collect_btn_orig_bottom = 0.0;     // :65-66
            this._on_persisted = null;                                                  // :89
            this._streak_uid = -1;                                                      // :90
            this._frame_add_cell = null;                                                // :103
            this._ad_settled = false; this._ad_grace_timer = null; this._ad_grace_id = 0; this._ad_closed_ms = 0;   // :107-113
            this._frame_award_id = 0; this._frame_award_count = 0;                      // :115-116
            this._tier_choice_pending = false; this._tier_gate_id = 0;                  // :127-131
            this._pending_equip_form = -1;                                              // :134
            this._frame_only = false; this._closing = false;                            // :137-139
            this._buttons_locked = false; this._appear_gate_id = 0;                     // :141-142
            this._is_rank_mode = false; this._rank_phase = 0;                           // :144-145
            this._rank_gift_cell = null; this._streak_gift_cell = null;                 // :146-147
            this._seq = 0;                                                              // clone: mã lượt (sửa lỗi coroutine cũ)
            this._sig = new MDUI.Emitter();                                             // signal _tier_choice(equipped) :125
            this._on_ad_rewarded_fn = this._on_ad_rewarded.bind(this);
            this._on_reward_ad_closed_fn = this._on_reward_ad_closed.bind(this);
            this._on_reward_ad_error_fn = this._on_reward_ad_error.bind(this);
        },
        /** @onready (:55-123) */
        _ready: function () {
            var n = this.node;
            this._award_panel = n.find('AwardPanel');
            this._award_content = n.find('AwardPanel/AwardContent');
            this._gift_cell_layer = n.find('GiftCellLayer');
            this._double_collect_btn = n.find('AwardPanel/DoubleBtnGroup/DoubleCollectBtn');
            this._collect_btn = n.find('AwardPanel/DoubleBtnGroup/CollectBtn');
            this._cell_slots = [n.find('AwardPanel/AwardContent/CellSlot1'), n.find('AwardPanel/AwardContent/CellSlot2'),
                n.find('AwardPanel/AwardContent/CellSlot3')];
            this._double_badge = n.find('AwardPanel/DoubleBtnGroup/DoubleCollectBtn/Badge');
            this._anim = n.find('AnimationPlayer');
            this._frame_add_effect = n.find('FrameAddEffect');
            this._frame_anim = n.find('FrameAddEffect/AnimationPlayer');
            this._tier_group = n.find('FrameAddEffect/TierGroup');
            this._tier_title = n.find('FrameAddEffect/TierGroup/TierTitle');
            this._tier_equip_btn = n.find('FrameAddEffect/TierGroup/TierBtnGroup/EquipBtn');
            this._tier_collect_btn = n.find('FrameAddEffect/TierGroup/TierBtnGroup/TierCollectBtn');
        },
        /** :152-181 — ô avatar + khung (x2,16) giữa FrameAddEffect; nhớ offset Collect; tắt bóng nút; nút chọn bậc. */
        on_create: function () {
            var fx = real(this._frame_add_effect);
            var cell = MDLayout.instance(FRAME_AVATAR_CELL, fx);
            if (cell) {
                cell.setProp('anchor_left', 0.5); cell.setProp('anchor_top', 0.5);
                cell.setProp('anchor_right', 0.5); cell.setProp('anchor_bottom', 0.5);
                cell.setProp('offset_left', -92.5); cell.setProp('offset_top', -92.5);
                cell.setProp('offset_right', 92.5); cell.setProp('offset_bottom', 92.5);
                cell.setProp('pivot_offset', [92.5, 92.5]);
                cell.setProp('scale', FRAME_ADD_SCALE.slice());
                relayout(cell);
                cellCall(cell, 'set_base_visible', [false]);
            }
            this._frame_add_cell = cell;
            this._collect_btn_orig_top = num(this._collect_btn.getProp('offset_top'), 0);
            this._collect_btn_orig_bottom = num(this._collect_btn.getProp('offset_bottom'), 0);
            this._hide_btn_shadow(this._collect_btn);
            this._hide_btn_shadow(this._double_collect_btn);
            // _warm_rank_gift_cell / _gpu_warm_rank_gift_cell (:178-179, :189-246): chỉ làm nóng shader -> bỏ
            this._tier_equip_btn.on('tag_pressed', this._on_tier_equip_pressed.bind(this));
            this._tier_collect_btn.on('tag_pressed', this._on_tier_collect_pressed.bind(this));
        },
        /** :251-257 — một nút: Collect lên chỗ nút x2. */
        _apply_single_btn_layout: function (single) {
            var b = this._collect_btn;
            if (single) {
                b.setProp('offset_top', num(this._double_collect_btn.getProp('offset_top'), 0));
                b.setProp('offset_bottom', num(this._double_collect_btn.getProp('offset_bottom'), 0));
            } else {
                b.setProp('offset_top', this._collect_btn_orig_top);
                b.setProp('offset_bottom', this._collect_btn_orig_bottom);
            }
            relayout(b);
        },
        /** :261-266 */
        _hide_btn_shadow: function (btn) {
            if (!btn) return;
            var sh = btn.find('Root/Shadow');
            if (sh) setVis(sh, false);
        },
        /** :271-281 — trả node ô avatar (hoặc null). */
        show_frame_add: function (frame_id) {
            var cell = this._frame_add_cell;
            if (cell) {
                cellCall(cell, 'set_avatar', [PROF('get_avatar_id', [], 1)]);
                cellCall(cell, 'set_base_visible', [true]);
                cellCall(cell, 'set_frame', [frame_id, this._current_frame_form(frame_id)]);
            }
            if (this._frame_add_effect) setVis(this._frame_add_effect, true);
            return cell;
        },
        hide_frame_add: function () { if (this._frame_add_effect) setVis(this._frame_add_effect, false); },   // :285-287
        on_show: function (params) {},                                                  // :290-291
        /** :294-336 — cộng quà (on_persisted, một lần), trang bị khung đã chọn, dọn trạng thái. */
        on_hide: function () {
            this._seq += 1;
            this._cancel_ad_grace();
            this._ad_settled = false;
            if (typeof this._on_persisted === 'function') {
                var cb = this._on_persisted;
                this._on_persisted = null;
                cb();
            }
            if (is_valid_form(this._pending_equip_form)) {                              // :309-316
                PROF('set_frame_id', [FIRST_PLACE_FRAME_ID], null);
                PROF('set_frame_form', [this._pending_equip_form], null);
            }
            this._pending_equip_form = -1;
            this._streak_uid = -1;
            this._frame_award_id = 0;
            this._frame_award_count = 0;
            this._frame_only = false;
            this._closing = false;
            this._buttons_locked = false;
            this._appear_gate_id += 1;
            this._is_rank_mode = false;
            this._rank_phase = 0;
            this._tier_choice_pending = false;
            this._tier_gate_id += 1;
            setVis(this._tier_group, false);
            this.hide_frame_add();
            this._clear_gift_cells();
        },
        on_destroy: function () {},                                                     // :340-341
        /** :346-347 — back chỉ bị nuốt lúc đang chọn bậc khung. */
        on_escape: function () { return this._tier_choice_pending; },
        /** :354-357 */
        get_dlg_name: function () {
            if (!this._is_rank_mode) return '';
            return this._rank_phase === 2 ? DLG.CHALLENGE_REWARD_GET : DLG.CHALLENGE_REWARD;
        },

        // ------------------------------------------------------------------ rương streak
        /** :364-412 */
        setup_streak_gift: function (items, uid, on_persisted) {
            this._seq += 1;
            this._buttons_locked = true;
            this._clear_gift_cells();
            this._destroy_rank_gift_cell();
            setVis(this._award_panel, true);
            setVis(this._award_content, true);
            var layer = real(this._gift_cell_layer);
            var cell = this.create_child(GIFT_CELL_SCENE);
            if (cell) {
                var cn = cell.node;
                reparent(cn, layer);
                cn.gName = 'StreakGiftCell';
                cn.setProp('offset_left', GIFT_CELL_OFFSETS[0]);
                cn.setProp('offset_top', GIFT_CELL_OFFSETS[1]);
                cn.setProp('offset_right', GIFT_CELL_OFFSETS[2]);
                cn.setProp('offset_bottom', GIFT_CELL_OFFSETS[3]);
                cn.setProp('pivot_offset', [layer.gw * 0.5 - 20.0, layer.gh * 0.5]);
                cn.setProp('scale', [GIFT_CELL_SCALE, GIFT_CELL_SCALE]);
                cn.setProp('visible', true);
                relayout(cn);
            }
            this._streak_gift_cell = cell;
            this._center_gift_cell_layer();
            this._is_rank_mode = false;
            this._rank_phase = 0;
            this._play_content_appear(false);
            this._render_award_cells(items || []);
            this._scan_frame_award(items || []);
            this._closing = false;
            this.hide_frame_add();
            this._streak_uid = uid;
            this._on_persisted = on_persisted || null;
            if (this._frame_only) {                                                     // :403-407
                setVis(this._double_collect_btn, false);
                setVis(this._collect_btn, false);
                this._close_with_frame_effect();
                return;
            }
            setVis(this._double_collect_btn, false);                                    // :409-412
            setVis(this._collect_btn, true);
            this._apply_single_btn_layout(true);
            this._refresh_double_collect_stock_async();
        },
        /** :417-423 — có quảng cáo thưởng thì hiện nút x2 (+ huy hiệu AD) và trả Collect về chỗ cũ. */
        _refresh_double_collect_stock_async: function () {
            var self = this, seq = this._seq;
            var apply = function (ad_ready) {
                if (seq !== self._seq) return;                                          // lượt cũ (sửa lỗi)
                ad_ready = !!ad_ready;
                setVis(self._double_collect_btn, ad_ready);
                if (ad_ready) {
                    var badge = real(self._double_badge), bo = badge ? badge.sobj : null;
                    if (bo && typeof bo.show_ad === 'function') bo.show_ad();
                }
                self._apply_single_btn_layout(!ad_ready);
            };
            var A = ADS();
            if (!A || typeof A.is_reward_valid !== 'function') { logOnce('MDAwardPage: thieu MDAds.is_reward_valid'); apply(false); return; }
            A.is_reward_valid(AD_PLACEMENT, this._ad_pos(), apply);
        },
        /** :428-445 — nội dung từ 0,5 / trong suốt; skip_gift = bỏ đoạn rương bay (seek 1,6 s). */
        _play_content_appear: function (skip_gift) {
            var p = retarget(this._anim, 'Appear');
            if (!p || !p.has('Appear')) { this._buttons_locked = false; return; }
            this._award_content.setProp('scale', [0.5, 0.5]);
            this._award_content.setProp('modulate', { c: [1, 1, 1, 0] });
            p.play('Appear');
            if (skip_gift) p.seek(CONTENT_SKIP_GIFT_SEC, true);
            this._gate_buttons_during_appear();
        },
        /** :449-455 — khoá nút tới hết Appear (lượt mới / on_hide đổi mã thì thôi). */
        _gate_buttons_during_appear: function () {
            var self = this;
            this._buttons_locked = true;
            this._appear_gate_id += 1;
            var my_id = this._appear_gate_id;
            onceFinished(this._anim, function () {
                if (my_id === self._appear_gate_id) self._buttons_locked = false;
            });
        },

        // ------------------------------------------------------------------ quà rank
        /** :461-492 — pha 1: ô rank_gift_cell (bục + rương) chờ collect_pressed; ô đạo cụ dựng sẵn (ẩn). */
        setup_rank_gift: function (items, uid, on_persisted, params) {
            params = params || {};
            this._seq += 1;
            this._clear_gift_cells();
            this._is_rank_mode = true;
            this._rank_phase = 1;
            this._destroy_rank_gift_cell();
            var scripted = false;
            this._rank_gift_cell = this.create_child(RANK_GIFT_CELL);
            if (this._rank_gift_cell) {
                var rc = this._rank_gift_cell;
                reparent(rc.node, real(this._gift_cell_layer));
                if (typeof rc.setup === 'function') {                                   // has_method("setup")
                    scripted = true;
                    rc.setup(dget(params, 'top3_infos', []), int(dget(params, 'place', 1)), int(dget(params, 'win_count', 0)));
                    this.connect_managed(rc.node, 'collect_pressed', this._enter_rank_phase2.bind(this));
                }
            }
            this._center_gift_cell_layer();
            setVis(this._award_panel, false);
            setVis(this._award_content, false);
            this._render_award_cells(items || []);
            this._scan_frame_award(items || []);
            this._closing = false;
            this.hide_frame_add();
            this._streak_uid = uid;
            this._on_persisted = on_persisted || null;
            setVis(this._double_collect_btn, false);
            setVis(this._collect_btn, false);
            if (!scripted) {                                                            // clone: rank_gift_cell.gd chưa port
                logOnce('MDAwardPage: rank_gift_cell.gd chua port -> vao thang pha 2');
                this._destroy_rank_gift_cell();
                this._enter_rank_phase2();
            }
        },
        /** :495-519 — pha 2: bảng đạo cụ (Appear từ 1,6 s) + Collect / x2. */
        _enter_rank_phase2: function () {
            this._buttons_locked = true;
            this._rank_phase = 2;
            if (this._frame_only) {
                setVis(this._double_collect_btn, false);
                setVis(this._collect_btn, false);
                this._close_with_frame_effect();
                return;
            }
            setVis(this._award_panel, true);
            setVis(this._award_content, true);
            this._play_content_appear(true);
            setVis(this._double_collect_btn, false);
            setVis(this._collect_btn, true);
            this._apply_single_btn_layout(true);
            this._refresh_double_collect_stock_async();
        },
        /** :523-528 */
        _hide_award_backdrop: function () {
            setVis(this._award_panel, false);
            if (this._streak_gift_cell && valid(this._streak_gift_cell.node)) setVis(this._streak_gift_cell.node, false);
            if (this._rank_gift_cell && valid(this._rank_gift_cell.node)) setVis(this._rank_gift_cell.node, false);
        },
        /** :532-535 */
        _destroy_rank_gift_cell: function () {
            var c = this._rank_gift_cell;
            if (c && valid(c.node)) this._destroy_cell(c);
            this._rank_gift_cell = null;
        },
        /** :538-542 */
        _clear_gift_cells: function () {
            var c = this._streak_gift_cell;
            if (c && valid(c.node)) this._destroy_cell(c);
            this._streak_gift_cell = null;
        },
        /** destroy_child + bỏ player MDAnim của cây (clone). */
        _destroy_cell: function (c) {
            if (typeof MDAnim !== 'undefined' && MDAnim.release) MDAnim.release(c.node);
            this.destroy_child(c);
        },
        /** :551-556 — khung thiết kế 2400 cao giữa màn. */
        _center_gift_cell_layer: function () {
            if (!this._gift_cell_layer) return;
            var dy = (MDLayout.view()[1] - LAYER_DESIGN_H) * 0.5;
            this._gift_cell_layer.setProp('offset_top', dy);
            this._gift_cell_layer.setProp('offset_bottom', dy);
            relayout(this._gift_cell_layer);
        },
        /** :561-572 — khung đầu tiên (id > 0) + có đạo cụ không. */
        _scan_frame_award: function (items) {
            this._frame_award_id = 0;
            this._frame_award_count = 0;
            var has_tool = false;
            for (var i = 0; i < items.length; i++) {
                var it = items[i];
                if (!it) continue;
                if (int(it.category) === Category.FRAME) {
                    if (this._frame_award_id === 0 && int(it.frame_id) > 0) {
                        this._frame_award_id = int(it.frame_id);
                        this._frame_award_count = int(it.count);
                    }
                } else has_tool = true;
            }
            this._frame_only = this._frame_award_id > 0 && !has_tool;
        },
        /** :577-608 — tối đa 3 ô đạo cụ (bỏ khung), thứ tự prop_position, đặt theo _layout_positions. */
        _render_award_cells: function (items) {
            var display_items = [], i;
            for (i = 0; i < items.length; i++) if (items[i] && int(items[i].category) !== Category.FRAME) display_items.push(items[i]);
            gcall(AWARD(), 'apply_prop_position', [display_items, !!ab('prop_position', 'is_hint_first', false)], null);
            var n = Math.min(display_items.length, this._cell_slots.length);
            var layout = this._layout_positions(n);
            for (i = 0; i < this._cell_slots.length; i++) {
                var slot = this._cell_slots[i];
                if (!slot) continue;
                this._clear_award_cells(slot);
                var has_item = i < n;
                setVis(slot, has_item);
                if (!has_item) continue;
                var s = real(slot);
                s.setProp('position', layout[i].slice());
                var it = display_items[i];
                var cell = this.create_child(AWARD_CELL_SCENE, {
                    category: int(it.category), kind: String(it.kind), frame_id: int(it.frame_id), count: int(it.count)
                });
                if (cell) reparent(cell.node, s);
            }
        },
        /** :612-618 */
        _layout_positions: function (n) {
            if (n <= 1) return [POS_CENTER];
            if (n === 2) return [POS_BOTTOM_LEFT, POS_BOTTOM_RIGHT];
            return [POS_ROW_CENTER, POS_ROW_LEFT, POS_ROW_RIGHT];
        },
        /** :626-632 — chỉ gỡ ô quà (có set_award), giữ hạt hiệu ứng của slot. */
        _clear_award_cells: function (slot) {
            var s = live(slot);
            if (!s) return;
            var kids = s.gChildren.slice();
            for (var i = 0; i < kids.length; i++) {
                var c = live(kids[i]), o = c ? c.sobj : null;
                if (!o || typeof o.set_award !== 'function') continue;
                if (o instanceof MDUI.Page) this._destroy_cell(o);
                else freeTree(c);
            }
        },

        // ------------------------------------------------------------------ nút
        /** :637-645 */
        _on_collect_pressed: function () {
            if (this._buttons_locked) return;
            this._close_with_frame_effect();
        },
        _ad_pos: function () { return this._is_rank_mode ? AD_POS_RANK : AD_POS; },    // :650-651
        /** is_connected cho kết nối connect_managed[_once] của trang. */
        _is_managed: function (em, sig, fn) {
            for (var i = 0; i < this._managed.length; i++) {
                var m = this._managed[i];
                if (m.em === em && m.sig === sig && (m.fn === fn || m.fn._orig === fn)) return true;
            }
            return false;
        },
        /** :654-686 — x2: hỏi quảng cáo (await), nối 3 signal một lần, khoá nút, show_reward. */
        _on_collect_double_pressed: function () {
            if (this._buttons_locked) return;
            if (this._closing) return;
            if (this._is_rank_mode && this._rank_phase === 1) return;
            var A = ADS();
            if (!A) { logOnce('MDAwardPage: thieu MDAds'); return; }
            var self = this, seq = this._seq, pos = this._ad_pos();
            var show_id = A.gen_show_id();
            A.is_reward_ready(AD_PLACEMENT, pos, show_id, function (ready) {
                if (!ready) return;
                if (seq !== self._seq || self._closing) return;                         // lượt cũ / đã đóng trong lúc chờ (sửa lỗi)
                self._ad_settled = false;
                self._cancel_ad_grace();
                if (!self._is_managed(A, 'ad_rewarded', self._on_ad_rewarded_fn))
                    self.connect_managed_once(A, 'ad_rewarded', self._on_ad_rewarded_fn);
                if (!self._is_managed(A, 'ad_closed', self._on_reward_ad_closed_fn))
                    self.connect_managed_once(A, 'ad_closed', self._on_reward_ad_closed_fn);
                if (!self._is_managed(A, 'ad_error_occurred', self._on_reward_ad_error_fn))
                    self.connect_managed_once(A, 'ad_error_occurred', self._on_reward_ad_error_fn);
                self._buttons_locked = true;
                A.show_reward(AD_PLACEMENT, pos, show_id);
            });
        },
        /** :689-702 — có thưởng: nhân đôi (chỉ đạo cụ, MDAward) rồi đóng. */
        _on_ad_rewarded: function (placement_id) {
            if (placement_id !== AD_PLACEMENT || this._ad_settled) return;
            this._ad_settled = true;
            if (this._ad_grace_timer !== null) this._report_reward_after_close();
            this._cancel_ad_grace();
            if (this._streak_uid >= 0) gcall(AWARD(), 'double_award', [this._streak_uid], null);
            this._close_with_frame_effect();
        },
        /** :709-718 — đóng trước khi có thưởng: chờ thêm 1 s (SDK bắn thưởng muộn). */
        _on_reward_ad_closed: function (placement_id) {
            if (placement_id !== AD_PLACEMENT || this._ad_settled) return;
            if (this._ad_grace_timer !== null) return;
            this._ad_closed_ms = Date.now();
            this._ad_grace_id += 1;
            var self = this, my_id = this._ad_grace_id;
            this._ad_grace_timer = this.create_countdown(AD_REWARD_GRACE_SEC, function () { self._on_ad_grace_timeout(my_id); });
        },
        /** :724-729 — hết hạn chờ: đóng không nhân đôi. */
        _on_ad_grace_timeout: function (grace_id) {
            if (grace_id !== this._ad_grace_id || this._ad_settled) return;
            this._ad_grace_timer = null;
            this._ad_settled = true;
            this._close_with_frame_effect();
        },
        /** :733-738 */
        _on_reward_ad_error: function (placement_id, msg) {
            if (placement_id !== AD_PLACEMENT || this._ad_settled) return;
            this._cancel_ad_grace();
            this._ad_settled = true;
            this._close_with_frame_effect();
        },
        /** :742-746 */
        _cancel_ad_grace: function () {
            this._ad_grace_id += 1;
            if (this._ad_grace_timer !== null) {
                this.remove_timer(this._ad_grace_timer);
                this._ad_grace_timer = null;
            }
        },
        /** :763-767 */
        _report_reward_after_close: function () {
            log('[AwardPage] x2 rescued by grace: reward ' + (Date.now() - this._ad_closed_ms) + 'ms after close, mode=' +
                (this._is_rank_mode ? 'rank' : 'streak') + ', uid=' + this._streak_uid + ', position=' + this._ad_pos());
        },

        // ------------------------------------------------------------------ khung avatar
        /** :774-784 — có khung thì chạy bước khung trước, rồi hide_ui (chỉ lượt hiện tại — sửa lỗi). */
        _close_with_frame_effect: function () {
            if (this._closing) return;
            this._closing = true;
            var self = this, seq = this._seq;
            var fin = function () { if (seq === self._seq && self.is_showing()) MDUI.hide(self.get_ui_name()); };
            if (this._frame_award_id > 0) this._play_frame_add(fin);
            else fin();
        },
        /**
         * :789-877 — ô avatar + khung phóng to (Appear), số lần nhất (đứng yên / chạy số), giữ 0,6334 / 0,8 s; lên bậc -> chọn
         * bậc (_play_frame_tier_upgrade); không thì Disappear (+ bay về Profile nếu lần đầu và Home đang hiện).
         */
        _play_frame_add: function (done) {
            var self = this, seq = this._seq;
            var alive = function () { return seq === self._seq; };
            this._pending_equip_form = -1;
            var cell = this.show_frame_add(this._frame_award_id);
            if (!cell) { done(); return; }
            this._hide_award_backdrop();
            cell.setProp('scale', FRAME_ADD_SCALE.slice());
            cell.setProp('modulate', { c: [1, 1, 1, 1] });
            cell.setProp('rotation', 0.0);
            var before = Math.max(0, int(PROF('get_frame_count', [this._frame_award_id], 0)));
            var after = before + this._frame_award_count;
            var tier_unlocked = -1, tier_choice = false;                                // :813-825
            if (ab('rank_1st_frame', 'is_enabled', true) && this._frame_award_id === FIRST_PLACE_FRAME_ID) {
                var before_form = form_for_wins(before), after_form = form_for_wins(after);
                if (after_form > before_form) {
                    tier_choice = true;
                    if (after_form > 0) tier_unlocked = after_form;
                }
            }
            cellCall(cell, 'show_count_static', [before <= 0 ? after : before]);       // :827-833
            var fp = playerOf(this._frame_anim);
            var after_appear = function () {
                if (!alive()) return;
                var hold_sec;                                                           // :840-845
                if (before <= 0) hold_sec = FRAME_HOLD_NO_ROLL;
                else {
                    cellCall(cell, 'play_count_increase', [before, after]);
                    hold_sec = FRAME_HOLD_WITH_ROLL;
                }
                interval(self.node, hold_sec, function () {                              // :846-848
                    if (!alive()) return;
                    if (tier_choice) {                                                  // :850-864
                        var title_key = 'RANK_TIER_UNLOCK';
                        if (before > 0 && !PROF('is_frame_tier_backfill_done', [], false)) title_key = 'RANK_TIER_CELE';
                        self._play_frame_tier_upgrade(Math.max(tier_unlocked, 0), self._title_with_wins(title_key, after),
                            tier_unlocked >= 0, done);
                        return;
                    }
                    if (before <= 0 && self._is_home_visible()) {                       // :870-873
                        if (fp && fp.has('Disappear')) fp.play('Disappear');
                        self._fly_frame_to_profile(function () { if (alive()) done(); });
                    } else if (fp && fp.has('Disappear')) {                             // :874-877
                        fp.play('Disappear');
                        onceFinished(self._frame_anim, function () { if (alive()) done(); });
                    } else done();
                });
            };
            if (fp && fp.has('Appear')) {                                               // :835-837
                fp.play('Appear');
                onceFinished(this._frame_anim, after_appear);
            } else after_appear();
        },
        /** :883-897 — popup Home rank_frame_unlock: chỉ bước lên bậc khung #100. done() khi xong (tuỳ chọn). */
        show_frame_tier_only: function (form, wins, title_key, done) {
            this._seq += 1;
            this._frame_award_id = FIRST_PLACE_FRAME_ID;
            this._frame_award_count = 0;
            var cell = this.show_frame_add(this._frame_award_id);
            if (!cell) {
                log('AwardPage: show_frame_tier_only cell is null, form=' + form);
                MDUI.hide(this.get_ui_name());
                if (done) done();
                return;
            }
            this._hide_award_backdrop();
            cell.setProp('scale', FRAME_ADD_SCALE.slice());
            cell.setProp('modulate', { c: [1, 1, 1, 1] });
            cell.setProp('rotation', 0.0);
            this._play_frame_tier_upgrade(form, this._title_with_wins(title_key, wins), true, done);
        },
        /** :902-907 — RANK_TIER_CELE: {0} = số lần nhất (#02BE52, cỡ 80). */
        _title_with_wins: function (title_key, wins) {
            var text = tr(title_key);
            if (title_key !== 'RANK_TIER_CELE') return text;
            var w = '[color=' + TIER_WINS_COLOR + '][font_size=' + TIER_WINS_FONT_SIZE + ']' + int(wins) + '[/font_size][/color]';
            return typeof MDData !== 'undefined' && MDData.format ? MDData.format(text, { '0': w }) : text.replace('{0}', w);
        },
        /** :912-915 */
        _current_frame_form: function (frame_id) {
            if (frame_id !== FIRST_PLACE_FRAME_ID) return 0;
            return int(PROF('get_frame_form', [], 0));
        },
        /**
         * :927-1011 — (Up: khung cũ 0,3 s rồi đổi bậc) -> TierGroup hiện dần 0,25 s -> chờ Equip / Collect -> Disappear,
         * chấm đỏ khung, bay về bục (Equip + bục vàng có) / Profile -> đánh dấu backfill -> hide_ui. Equip: on_hide trang bị.
         */
        _play_frame_tier_upgrade: function (form, title_text, play_up_anim, done) {
            if (play_up_anim === undefined) play_up_anim = true;
            done = typeof done === 'function' ? done : noop;
            var self = this, cell = this._frame_add_cell;
            this._tier_gate_id += 1;
            var my_tier_id = this._tier_gate_id;
            if (play_up_anim) {                                                         // :937-941
                cellCall(cell, 'set_frame', [this._frame_award_id, this._current_frame_form(this._frame_award_id)]);
                cellCall(cell, 'set_count_forced', [int(PROF('get_first_place_wins', [], 0)) + this._frame_award_count]);
            }
            this._tier_title.setText(title_text);
            var fp = playerOf(this._frame_anim);
            var choose = function () {
                if (my_tier_id !== self._tier_gate_id) { done(); return; }               // :961-962
                self._tier_choice_pending = true;
                if (self._tier_fade_tw && self._tier_fade_tw.isValid()) self._tier_fade_tw.kill();   // :969-974
                self._tier_group.setProp('modulate:a', 0.0);
                self._tier_group.setProp('visible', true);
                self._tier_fade_tw = MDTween.create(real(self.node));
                self._tier_fade_tw.tweenProperty(self._tier_group, 'modulate:a', 1.0, TIER_GROUP_FADE_IN_SEC);
                self._sig.once('_tier_choice', function (equipped) {                     // :978
                    if (my_tier_id !== self._tier_gate_id) { done(); return; }
                    self._tier_choice_pending = false;
                    setVis(self._tier_group, false);
                    if (fp && fp.has('Disappear')) fp.play('Disappear');               // :987-988
                    PROF('set_frame_red_dot', [], null);                                // :992
                    var after_fly = function () {
                        if (my_tier_id !== self._tier_gate_id) { done(); return; }       // :1006-1007
                        PROF('mark_frame_tier_backfill_done', [], null);                // :1009
                        MDUI.hide(self.get_ui_name());                                  // :1011
                        done();
                    };
                    if (equipped) {                                                     // :993-1001
                        self._pending_equip_form = form;
                        if (self._podium_gold_available()) self._fly_frame_to_podium(form, after_fly);
                        else self._fly_frame_to_profile(after_fly);
                    } else self._fly_frame_to_profile(after_fly);                       // :1002-1003
                });
            };
            if (play_up_anim && fp && fp.has(TIER_UP_ANIM)) {                          // :943-955
                fp.play(TIER_UP_ANIM);
                MDUI.after(TIER_FRAME_SWAP_SEC, function () {
                    if (my_tier_id !== self._tier_gate_id) { done(); return; }
                    cellCall(cell, 'set_frame', [self._frame_award_id, form]);
                    onceFinished(self._frame_anim, choose);
                });
            } else {
                if (play_up_anim) cellCall(cell, 'set_frame', [this._frame_award_id, form]);   // :956-959
                choose();
            }
        },
        _on_tier_equip_pressed: function () {                                           // :1014-1019
            if (!this._tier_choice_pending) return;
            this._sig.emit('_tier_choice', true);
        },
        _on_tier_collect_pressed: function () {                                         // :1022-1026
            if (!this._tier_choice_pending) return;
            this._sig.emit('_tier_choice', false);
        },
        /** :1037-1099 — vệt sáng bay tới ô Profile của Home, nổ hạt, Home rung avatar, giữ 0,4 s. */
        _fly_frame_to_profile: function (done) {
            var self = this;
            this._fly_frame(this._resolve_profile_entry_center(), function () { self._play_profile_shake(); }, done);
        },
        /** :1108-1171 — như trên nhưng tới avatar hạng nhất trên bục, đổi bậc khung của bục. */
        _fly_frame_to_podium: function (form, done) {
            var self = this;
            this._fly_frame(this._resolve_podium_gold_center(), function () { self._apply_podium_gold_frame_form(form); }, done);
        },
        /**
         * Phần chung của _fly_frame_to_profile / _fly_frame_to_podium (:1038-1099 = :1109-1171): effect_score_trail vào trang
         * (z 100) sau 0,2667 s, đầu vệt FlyTarget mang các hạt; 0,3 s thì mặt nạ mờ sớm và bay 0,45 s theo bezier x / y riêng;
         * tới nơi: tắt hạt đầu, gỡ vệt sau 0,1 s, nổ hạt, arrive(), giữ 0,4 s.
         */
        _fly_frame: function (to_pos, arrive, done) {
            var self = this, from_pos = gcenter(this._frame_add_effect);
            interval(this.node, FRAME_TRAIL_SHOW_DELAY, function () {
                var trail = MDLayout.instance(FRAME_TRAIL_SCENE, real(self.node));
                if (!trail) { done(); return; }
                trail.setZ(100);
                var sprite = trail.find('ScoreTrail');
                if (!sprite) { freeTree(trail); done(); return; }
                sprite = real(sprite);
                MDLayout.setGlobalPos(sprite, from_pos);
                var fly_target = new MDLayout.Node({ n: 'FlyTarget', t: 'Node2D', p: {} }, { R: [] }, null);
                trail.gAdd(fly_target);
                fly_target._applyXf();
                fly_target.applyZ();
                MDLayout.setGlobalPos(fly_target, from_pos);
                var tw_obj = sprite.sobj || null;                                       // TrailPreview (MDFx2)
                if (tw_obj) { tw_obj.target_path = '../FlyTarget'; tw_obj.use_self_when_no_target = false; }
                var head_particles = [], kids = sprite.gChildren.slice(), i;
                for (i = 0; i < kids.length; i++) {
                    if (kids[i].gType !== 'CPUParticles2D') continue;
                    var p = real(kids[i]);
                    reparent(p, fly_target);
                    p._applyXf();
                    p.setProp('visible', true);
                    p.setProp('emitting', true);
                    head_particles.push(p);
                }
                interval(self.node, FRAME_FLY_START_DELAY - FRAME_TRAIL_SHOW_DELAY, function () {
                    MDUI.fadeOutMaskEarly(0.2);
                    var tw = MDTween.create(trail);
                    tw.tweenMethod(function (t) {
                        if (fly_target._gdead) return;
                        MDLayout.setGlobalPos(fly_target, self._frame_fly_pos(t, from_pos, to_pos));
                        if (tw_obj && typeof tw_obj.notify_target_moved === 'function') tw_obj.notify_target_moved();
                    }, 0.0, 1.0, FRAME_FLY_DURATION);
                    tw.tweenCallback(function () {
                        for (var k = 0; k < head_particles.length; k++) {
                            if (head_particles[k]._gdead) continue;
                            head_particles[k].setProp('visible', false);
                            head_particles[k].setProp('emitting', false);
                        }
                        if (!trail._gdead) MDUI.after(FRAME_TRAIL_HIDE_DELAY, function () { freeTree(trail); });
                        self._spawn_frame_burst(to_pos);
                        arrive();
                        interval(self.node, 0.4, done);
                    });
                });
            });
        },
        /** :1178-1181 */
        _frame_fly_pos: function (t, from, to) {
            var ex = cubic_bezier(t, FRAME_FLY_BEZIER_X), ey = cubic_bezier(t, FRAME_FLY_BEZIER_Y);
            return [from[0] + (to[0] - from[0]) * ex, from[1] + (to[1] - from[1]) * ey];
        },
        /** :1234-1237 */
        _play_profile_shake: function () {
            var home = MDUI.getUi('home');
            if (home && typeof home.play_profile_shake === 'function') home.play_profile_shake();
        },
        _resolve_podium_node: function () { return MDUI.getUi('rank_activity_page'); },   // :1243-1244
        /** :1251-1255 */
        _podium_gold_available: function () {
            var podium = this._resolve_podium_node();
            return !!podium && typeof podium.get_podium_avatar_center === 'function' &&
                typeof podium.set_podium_frame_form === 'function' && typeof podium.has_podium_avatar === 'function' &&
                !!podium.has_podium_avatar(1);
        },
        /** :1260-1264 */
        _resolve_podium_gold_center: function () {
            var podium = this._resolve_podium_node();
            if (podium && typeof podium.get_podium_avatar_center === 'function') return podium.get_podium_avatar_center(1);
            return [0, 0];
        },
        /** :1269-1277 */
        _apply_podium_gold_frame_form: function (form) {
            var podium = this._resolve_podium_node();
            if (podium && typeof podium.set_podium_frame_form === 'function')
                podium.set_podium_frame_form(1, FIRST_PLACE_FRAME_ID, form, int(PROF('get_first_place_wins', [], 0)) + this._frame_award_count);
        },
        /** :1281-1292 — effect_score_burst (z 100) tại pos: GlowAlp / StarAlp / StarAdd, gỡ sau 1,5 s. */
        _spawn_frame_burst: function (pos) {
            var burst = MDLayout.instance(FRAME_BURST_SCENE, real(this.node));
            if (!burst) return;
            burst.setZ(100);
            MDLayout.setGlobalPos(burst, pos);
            var names = ['GlowAlp', 'StarAlp', 'StarAdd'];
            for (var i = 0; i < names.length; i++) {
                var p = burst.find(names[i]);
                if (p && p.gType === 'CPUParticles2D') p.setProp('emitting', true);
            }
            interval(burst, 1.5, function () { freeTree(burst); });
        },
        /** :1298-1300 */
        _is_home_visible: function () {
            var home = MDUI.getUi('home');
            return !!home && home.is_showing();
        },
        /** :1303-1307 */
        _resolve_profile_entry_center: function () {
            var home = MDUI.getUi('home');
            if (home && typeof home.get_profile_entry_center === 'function') return home.get_profile_entry_center();
            return PROFILE_ENTRY_FALLBACK.slice();
        }
    });
    MDLayout.script('scripts/module/award/view/award_page.gd', Page);

    // ================================================================== RewardClaimPopup (reward_claim_popup.gd)
    var RewardClaimPopup = MDUI.page({
        _init: function () {
            var P = this.node.P;
            this.cat_y_offset = num(P.cat_y_offset, CAT_Y_OFFSET);                      // @export :76-79
            this._items = [];                                                           // :92
            this._reason = '';                                                          // :93
            this._claim = null;                                                         // :95 Callable
            this._claiming = false;                                                     // :97
            this._node_ready = false;
        },
        /** @onready (:81-90) + _ready (:99-105) */
        _ready: function () {
            var n = this.node, B = 'Content/CenterContainer/BgSizeBox/Bg/BgVBox/';
            this._popup_text_txt = n.find(B + 'Content/Panel/PopUpText');
            this._center_container = n.find('Content/CenterContainer');
            this._title_txt = n.find(B + 'Title/Text');
            this._btn = n.find(B + 'Btn');
            this._bg = n.find('Content/CenterContainer/BgSizeBox/Bg');
            this._cat_dialog = n.find('Content/CatDialog');
            this._tool_group = n.find(B + 'ToolGroup');
            this._reveal_btn = n.find(B + 'ToolGroup/RevealBtn');
            this._hint_btn = n.find(B + 'ToolGroup/HintBtn');
            this._node_ready = true;
            if (!this._bg) return;
            var self = this;
            real(this._bg).on('resized', function () { self._sync_cat(); });         // item_rect_changed (thiếu: 'resized')
            MDUI.after(0, function () { self._sync_cat(); });                           // call_deferred
        },
        /** :113-121 — mèo đặt theo mép trên khung (cat_y_offset). */
        _sync_cat: function () {
            if (!this._node_ready) return;
            if (!valid(this._bg) || !valid(this._cat_dialog)) return;
            var bg = real(this._bg), box = bg.gParent, center = box ? box.gParent : null;
            if (!box || !center) return;
            var bg_top = center.gy + box.gy + bg.gy;
            this._cat_dialog.setProp('position:y', bg_top + this.cat_y_offset);
        },
        /** :123-149 */
        on_show: function (params) {
            params = params || {};
            var self = this;
            this._claiming = false;
            this._items = dget(params, 'items', []);
            this._reason = String(dget(params, 'reason', ''));
            this._claim = typeof params.claim === 'function' ? params.claim : null;
            if (!this._items.length) log('RewardClaimPopup: items bat buoc (it nhat mot mon de hien)');
            else if (!this._claim && !this._reason) log('RewardClaimPopup: khong co claim thi reason bat buoc (ly do dispatch)');
            var text_key = String(dget(params, 'text', ''));
            if (text_key) this._popup_text_txt.setText(text_key);
            MDUI.after(0, function () { self._fit_popup_text_height(); });              // call_deferred
            var title_key = String(dget(params, 'title', ''));
            if (title_key) this._title_txt.setText(title_key);
            var btn_key = String(dget(params, 'button', ''));
            if (btn_key) real(this._btn).setProp('btn_text', btn_key);
            this._apply_items(this._items);
        },
        /** :153-181 — cộng số theo ô Locate / Hint (món khác chỉ đi theo items), thứ tự prop_position. */
        _apply_items: function (items) {
            var counts = {}, i;
            for (i = 0; i < SLOT_KINDS.length; i++) counts[SLOT_KINDS[i]] = 0;
            for (i = 0; i < items.length; i++) {
                var it = items[i];
                if (!it) continue;
                if (int(it.category) !== Category.TOOL) {
                    log('RewardClaimPopup: mon khong phai dao cu (category=' + int(it.category) + ') chi phat theo items');
                    continue;
                }
                if (!has(counts, it.kind)) {
                    log("RewardClaimPopup: dao cu '" + it.kind + "' khong co o hien, chi phat theo items");
                    continue;
                }
                counts[it.kind] += int(it.count);
            }
            var hint_cat_tex = ab('hint_cat', 'icon_texture', null);                   // control: null
            if (hint_cat_tex !== null) {
                var hb = real(this._hint_btn).sobj;
                if (hb && typeof hb.set_square_icon === 'function') hb.set_square_icon(hint_cat_tex, HINT_SQUARE_SIDE, HINT_SQUARE_Y_BIAS);
            }
            var order_lead = ab('prop_position', 'is_hint_first', false) ? this._hint_btn : this._reveal_btn;
            real(this._tool_group).moveChild(real(order_lead), 0);
            this._apply_slot(this._reveal_btn, int(counts[KIND_LOCATE]));
            this._apply_slot(this._hint_btn, int(counts[KIND_HINT]));
            setVis(this._tool_group, int(counts[KIND_LOCATE]) > 0 || int(counts[KIND_HINT]) > 0);
        },
        /** :183-186 */
        _apply_slot: function (btn, count) {
            setVis(btn, count > 0);
            if (count <= 0) return;
            var o = real(btn).sobj;
            if (o) o.label_text = 'x' + count;
        },
        /** :191-206 — một lần: claim() của người gọi, không có thì AwardManager.dispatch DIRECT; phát claimed rồi đóng. */
        _claim_and_close: function () {
            if (this._claiming) return;
            this._claiming = true;
            var granted = false;
            if (this._claim) {
                granted = !!this._claim();
                if (!granted) log('RewardClaimPopup: claim() tra false, qua chua phat');
            } else if (this._items.length && this._reason) {
                var A = AWARD();
                var uid = A ? A.dispatch(this._items, A.DisplayType.DIRECT, this._reason) : -1;
                granted = uid >= 0;
                if (!granted) log('RewardClaimPopup: dispatch bi tu choi (reason=' + this._reason + '), qua chua phat');
            }
            this.node.emit('claimed', granted);
            MDUI.hide(this.get_ui_name());
        },
        _on_action_pressed: function () { this._claim_and_close(); },                   // :208-209
        _on_close_pressed: function () { this._claim_and_close(); },                    // :211-212
        /**
         * :217-262 — chữ PopUpText cỡ 70; cao quá 650 px (đo bằng nhãn thăm dò cùng font / giãn dòng / kiểu xuống dòng,
         * rộng = rộng nhãn hoặc 800) thì tìm nhị phân cỡ lớn nhất 40..69 vừa 650.
         */
        _fit_popup_text_height: function () {
            if (!this.is_showing() || !valid(this._popup_text_txt)) return;
            var lab = real(this._popup_text_txt);
            var txt = String(lab._txt());
            if (!txt) return;
            var spec = lab._labelSpec(), seg = spec.segs[0];
            var width = lab.gw;
            if (width <= 0.0) width = 800.0;
            var probe_h = function (fs) {                                               // _ensure_popup_text_probe + get_minimum_size().y
                var L = MDText.layout({ segs: [{ t: txt, w: seg.w, fs: fs, sg: seg.sg, ss: seg.ss }], wrap: spec.wrap,
                    ls: spec.ls, fsDefault: fs }, spec.wrap ? Math.max(1, width) : 0);
                return Math.ceil(L.h);
            };
            var cc_node = real(this._center_container);
            if (probe_h(POPUP_TEXT_BASE_FS) <= POPUP_TEXT_MAX_H) {
                lab.setProp('theme_override_font_sizes/font_size', POPUP_TEXT_BASE_FS);
            } else {
                var lo_fs = POPUP_TEXT_MIN_FS, hi_fs = POPUP_TEXT_BASE_FS - 1, best_fs = lo_fs;
                while (lo_fs <= hi_fs) {
                    var mid = (lo_fs + hi_fs) >> 1;
                    if (probe_h(mid) <= POPUP_TEXT_MAX_H) { best_fs = mid; lo_fs = mid + 1; } else hi_fs = mid - 1;
                }
                lab.setProp('theme_override_font_sizes/font_size', best_fs);
            }
            cc_node._sortQ = true;                                                      // queue_sort
            MDLayout.markDirty();
            var self = this;
            MDUI.after(0, function () { self._sync_cat(); });
        }
    });
    MDLayout.script('scripts/module/award/view/reward_claim_popup.gd', RewardClaimPopup);

    return {
        Category: Category, FIRST_PLACE_FRAME_ID: FIRST_PLACE_FRAME_ID, FIRST_FRAME_FORM_THRESHOLDS: FIRST_FRAME_FORM_THRESHOLDS,
        AwardPage: Page, AwardCell: AwardCell, StreakGiftCell: StreakGiftCell, RewardClaimPopup: RewardClaimPopup,
        form_for_wins: form_for_wins, is_valid_form: is_valid_form, cubic_bezier: cubic_bezier, retarget: retarget
    };
})();
