// FILE: src/jsGames/Meowdoku/MDGamePage.js
/**
 * MDGamePage — GamePage gốc (scripts/module/game/view/game_page.gd, `class_name GamePage extends BaseGamePage`, script gốc
 * của scene game_page, UI 'game'), chế độ vào NORMAL (EntryMode giữ đủ 5 giá trị; BANK chỉ dùng cho retry / restart /
 * phục hồi snapshot như gốc). Kế thừa MDBaseGamePage.Page (MDBaseGamePage.js + MDBaseGamePage2.js): ba file chung MỘT
 * đối tượng — tên biến / hàm giữ y GDScript; super.foo(a) = BP.foo.call(this, a).
 * Kèm theo (chỉ trang này dùng): CountdownReviveFlow (countdown_revive_flow.gd) + CountdownRevivePage
 * (countdown_revive_page.gd, scene Countdown_Effect, UI 'revive_countdown'), RankCollectorCell (rank_collector_cell.gd),
 * PreCatFxDirector (pre_cat_fx_director.gd; pre_cat_fx = 0 -> không biến thể nào), RankSignals (RankActivityManager.
 * ranking_changed qua MDRank.on).
 *
 * PANDOKU chơi lại màn đã qua: MDUI.show('game', {level_index: N, replay: true}) -> MDSelect.replayLevel(N) (đề đã ghi lúc
 * thắng, hoặc đề tất định dự phòng), vào BANK như retry, nhãn "Level N". Suốt lượt (this._md_replay, MDState.set_replay_active)
 * không ghi / xoá endgame snapshot, không on_level_won / on_level_failed / DDA / rank / streak; thua -> trang thua với
 * retry_params {level_index, replay, replay_level} (chơi lại đúng đề đó); restart trong màn dựng lại replayLevel; trang
 * thắng nhận level_config.replay = true (Next -> Home).
 * Chọn đề: MDSelect (startLevel / retryLevel) -> MDState.apply_select_result; chơi lại trong màn = MDState.restart_level
 * (thay LevelOps.confirm_level_failed_main + on_show(bank params), game_page.gd:3168-3239). on_show(params) nhận thêm
 * params._md_res (kết quả đã chọn sẵn). Đệ quy on_show của gốc (snapshot :2272-2430, retry giữ sẵn :1282-1303) gộp thành
 * MỘT lượt với params cuối cùng (_md_pick): trạng thái cuối giống hệt.
 * params._tracker_status giữ chuỗi gốc ('new' / 'continue' / 'restart' / 'replay', tracker.gd:309-317): logic dùng nó
 * (ad_pos, _restart_count, MDTracker.new_game_id('normal') khi 'new' — đã gồm increment_session_game_count).
 * Biến thể toast đầu màn nhớ ở MDState (MDFx.setHost(MDState) lúc khởi động): resolve() không truyền host.
 *
 * await -> callback cuối (done): _play_rank_collect_flight / _play_rank_flight_fish / _play_golden_fish_split_flight
 * (done(bool)), _try_run_streak_flow_after_win (done(bool)), _try_run_rank_flow_after_win (done(bool)),
 * _try_run_end_solo_podium (done(bool)), _try_run_rank_podium_after_win (done), _run_rank_open_popup_inline (done),
 * _wait_start_toast_hidden_if_any (done), _unlock_entry_buttons_after_toast, _fire_entry_anim, _on_game_win,
 * _on_appear_animation_finished, on_show (phần sau await process_frame chạy khung sau). on_hide đồng bộ như gốc (gọi
 * super.on_hide() không chờ, game_page.gd:2147).
 * Bỏ: Tracker / dye A/B / NormalLevelGroupTag / PuzzleSessionTracker / RecentLevelDebugTracker / rec history (LevelRec) /
 * elo debug / cheat (_cmd_*, CheatBus) / log debug; bank browser (BankData, nút Prev / Next / ReturnBank chỉ hiện ở đó).
 * A/B control (MDAB, thiếu thì giá trị control ghi cạnh): leaderboard_collection_levelwin 0 (4 cờ bay = false ->
 * _play_center_relay không port), revive_countdown 0, health_points_rule {1,end,3}, normal_endgame_save 1,
 * board_intro 4 (pattern sweep), podium_per_game 2, podium_per_leaderboard 0, rank_like_func 2, daily_streak 1,
 * found_cat_animation 0, reward_unlock_level 0, normal_level 11709 (không màn siêu khó), pre_cat_fx 0, vibrate_add 0.
 * Sửa lỗi gốc: FlyTarget gán global_position trước add_child (:1062-1065); cá vàng lần đầu: bong bóng không mở được
 * (_hint_mutex bận, :3313-3314) mà vẫn await bubble_tutorial_finished (:2985-2986) -> khoá nút cả ván; coroutine on_show /
 * _fire_entry_anim của lượt cũ chạy tiếp sau on_show / on_hide mới (:1502, :1684, :2682 -> mã lượt _md_show_token).
 * Thích nghi: MDAds phát ad_impression_received NGAY trong try_show_interstitial (probeImpression).
 * Thứ tự nạp: ... MDAnimTool, MDFx, MDFx2, MDBaseGamePage, MDBaseGamePage2, MDGamePage (MDTracker / MDAward / MDFlows /
 * MDRank / MDStreak / MDState / MDSelect nạp trước, thiếu thì bỏ qua có log).
 */
var MDGamePage = (function () {
    var B = MDBaseGamePage, BP = B.Page.prototype;
    var CellState = B.CellState, LevelKind = B.LevelKind, ChangeSource = B.ChangeSource;
    var GameStatus = B.GameStatus || { NEW: 'new', CONTINUE: 'continue', RESTART: 'restart', REPLAY: 'replay' };

    // ------------------------------------------------------------------ hằng gốc
    var EntryMode = { NORMAL: 0, BANK: 1, BANK_SP: 2, DEBUG_CONFIG: 3, DEBUG_PREBUILT: 4 };             // :4
    var AdPos = { NORMAL_START: 'normal_start', NORMAL_RESTART: 'normal_restart', NORMAL_CONTINUE: 'normal_continue',
        NORMAL_GAME_FAIL: 'normal_game_fail' };                                                     // tracker.gd:268-293
    var RankState = { NOT_OPENED: 0, OPEN_NOT_JOINED: 1, OPEN_JOINED: 2, SETTLING: 3 };            // rank_activity_data.gd:16-21
    var PRE_TYPE_NONE = '0';                                                                        // pre_cat_decider.gd:28
    var GF_FLY_ANIM = 'GlodenFishFly';                                                              // :38
    var GF_FLY_TOTAL_SEC = 0.4, GF_FLY_BUMP_SEC = 0.1, GF_FLY_BUMP_X = 45.0;                        // :47-49
    var RANK_COLLECTOR_MIN_BOARD_GAP = 0.0;                                                         // :101
    var MD_PREWARM_CAT_GAP = 0.05;          // PANDOKU lag: giãn cách dựng trước gấu từng ô lời giải (_md_prewarm_solution_cells)
    // PANDOKU lag (16/11): bước đầu chờ hết đuôi hoạt cảnh vào bàn + popup đầu màn (mỗi ô 20-35 ms JS thông dịch chồng lên
    // khung hoạt cảnh -> giật)
    var MD_PREWARM_START_DELAY = 1.5;
    var RANK_FLIGHT_TRAIL_Z = 2, GF_FLIGHT_TRAIL_Z = 4, RANK_COLLECTOR_ICON_Z = 5;                  // :111-117
    var GF_SPLIT_FADE_START = [1.3666667, 1.7, 1.4, 1.6333336, 1.5333333];                          // :148-154
    var RANK_FISH_BEZIER_X = [0.125, 0.0, 0.875, 1.0];                                              // :159
    var RANK_FISH_BEZIER_Y = [0.0, 0.141343, 0.7, 1.0];                                             // :160
    var RANK_FISH_DIP_BEZIER_Y = [0.25, -0.3, 1.0, 1.0];                                            // :164
    var GOLDEN_FISH_COLLECT_RATIO = 5;                                                              // rank_activity_config.gd:100
    var ENDGAME_PERSIST_DEBOUNCE_SEC = 0.5;                                                         // :235
    var ENTRY_AD_SHOW_CONFIRM_SEC = 2.0;                                                            // :302
    var LATE_AD_LOCK_TIMEOUT_SEC = 3.0;                                                             // :330
    var WARN_LIFE_TEXT_KEY = 'WARN_LIFE_LAST_CHANCE';                                               // :3253
    var GF_TUT_LIFE_KEY = 'GOLDEN_FISH_TUTORIAL_LIFE';                                              // :3257
    var GF_TUT_LIFE_FALLBACK = 'Only Golden Fish - Be careful!';                                    // :3259
    var TOP_GAP_FLOOR = 0.0, AD_GAP_SQUEEZED = 13.0;                                                // :5383, :5392
    var APPEAR_DELAY = 1.2;                                                                         // GameWinPage.APPEAR_DELAY (game_win_page.gd:59)
    var START_TOAST_GROUP = 2;                  // NormalStartToastTextConfig.VALUE_G2_SOCIAL_PROOF (cứng ở :3095)
    var STREAK_PARAM_STATE = 'state', STREAK_LIT = 1, STREAK_SETTLE = 2;                            // streak_page.gd:26-29, :83-88
    var BGM_PAUSE_COUNTDOWN = 'countdown';                                                          // BgmPauseReason.COUNTDOWN
    var COUNT_UP_DUR = 0.6;                                                                         // rank_collector_cell.gd:18
    // Vector2 của trang chưa đặt (Vector2i(-1, -1))
    function noCell() { return { x: -1, y: -1 }; }

    // ------------------------------------------------------------------ tiêm cho test
    var _ticks = function () { return Date.now(); };                      // Time.get_ticks_msec

    // ------------------------------------------------------------------ tiện ích
    function log(s) { if (typeof cc !== 'undefined' && cc.log) cc.log(s); }
    var _logged = {};
    function logOnce(s) { if (_logged[s]) return; _logged[s] = true; log(s); }
    function has(o, k) { return o !== null && o !== undefined && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k); }
    function dget(d, k, dv) { return has(d, k) ? d[k] : dv; }
    function isEmpty(d) {
        if (!d) return true;
        if (d.length !== undefined) return d.length === 0;
        for (var k in d) if (Object.prototype.hasOwnProperty.call(d, k)) return false;
        return true;
    }
    function dup(d) { var o = {}; if (d) for (var k in d) if (Object.prototype.hasOwnProperty.call(d, k)) o[k] = d[k]; return o; }
    /** duplicate(true) dữ liệu thuần (mảng / dict JSON). */
    function clone(v) { return v === undefined || v === null ? v : JSON.parse(JSON.stringify(v)); }
    function int(v) { v = +v || 0; return v < 0 ? Math.ceil(v) : Math.floor(v); }
    function num(v, dv) { return typeof v === 'number' && !isNaN(v) ? v : dv; }
    function clampi(v, a, b) { return v < a ? a : (v > b ? b : v); }
    function lerpf(a, b, t) { return a + (b - a) * t; }
    /** round() GDScript: nửa xa 0. */
    function gdRound(x) { return x < 0 ? -Math.floor(-x + 0.5) : Math.floor(x + 0.5); }
    function isGolden(k) { return k === LevelKind.GOLDEN_FISH_HARD || k === LevelKind.GOLDEN_FISH_INSERT; }   // level_kind.gd
    function isInsertGolden(k) { return k === LevelKind.GOLDEN_FISH_INSERT; }

    // ---- node MDLayout
    function real(n) { return n && n.lazy ? n.need() : n; }
    /** node đã dựng (không dựng chỗ giữ lười); chưa dựng -> null. */
    function live(n) { return n && n.lazy ? (n.real || null) : (n || null); }
    function alive(n) { n = live(n); return !!(n && !n._gdead); }
    /** is_instance_valid: chưa bị huỷ (chỗ giữ lười chưa dựng vẫn hợp lệ). */
    function valid(n) { if (!n) return false; if (n.lazy && n.real) n = n.real; return !n._gdead; }
    function so(x) { return B.so(x); }
    /** visible (chỗ giữ lười: giá trị trong P). */
    function vis(n) {
        if (!n) return false;
        if (n.lazy) return n.real ? n.real.gvis : n.P.visible !== false;
        return !!n.gvis;
    }
    /** Gọi hàm script của node (dựng chỗ giữ nếu cần); thiếu script / hàm -> log một lần, trả dv. */
    function sc(n, m, args, dv) {
        var o = n ? so(n) : null;
        if (!o || typeof o[m] !== 'function') {
            logOnce('MDGamePage: thieu ' + (n ? n.gName : 'null') + '.' + m);
            return dv;
        }
        return o[m].apply(o, args || []);
    }
    /** Như sc nhưng chỉ khi node đã dựng (trạng thái nguyên sơ thì gốc cũng không làm gì). */
    function scLive(n, m, args, dv) {
        var l = live(n);
        if (!l || l._gdead || !l.sobj || typeof l.sobj[m] !== 'function') return dv;
        return l.sobj[m].apply(l.sobj, args || []);
    }
    /** mouse_filter lúc chạy (setProp của MDLayout cập nhật hit-test; chỗ giữ lười ghi lại chờ dựng). */
    function setMouseFilter(n, f) { if (n) n.setProp('mouse_filter', f); }
    /** CanvasLayer.layer = v (MDLayout chỉ đọc P.layer lúc dựng — yêu cầu engine: setProp('layer')). */
    function setLayer(n, v) {
        if (!n) return;
        if (n.lazy && !n.real) { n.P.layer = v; return; }
        n = live(n);
        n.P.layer = v;
        n.layer = v;
        n.applyZ();
    }
    /** is_connected cho fn hoặc bản bọc CONNECT_ONE_SHOT của fn (handlers / hs của chỗ giữ). */
    function isConn(n, sig, fn) {
        if (!n) return false;
        var list, i;
        if (n.lazy && !n.real) {
            for (i = 0; i < n.hs.length; i++) if (n.hs[i][0] === sig && (n.hs[i][1] === fn || n.hs[i][1]._mdOrig === fn)) return true;
            return false;
        }
        n = live(n);
        list = n.handlers ? n.handlers[sig] : null;
        if (!list) return false;
        for (i = 0; i < list.length; i++) if (list[i] === fn || list[i]._mdOrig === fn) return true;
        return false;
    }
    /** disconnect(fn) (cả bản bọc một lần). */
    function disconnect(n, sig, fn) {
        if (!n) return;
        var i;
        if (n.lazy && !n.real) {
            for (i = n.hs.length - 1; i >= 0; i--) if (n.hs[i][0] === sig && (n.hs[i][1] === fn || n.hs[i][1]._mdOrig === fn)) n.hs.splice(i, 1);
            return;
        }
        n = live(n);
        var list = n.handlers ? n.handlers[sig] : null;
        if (!list) return;
        var rm = [];
        for (i = 0; i < list.length; i++) if (list[i] === fn || list[i]._mdOrig === fn) rm.push(list[i]);
        for (i = 0; i < rm.length; i++) n.off(sig, rm[i]);
    }
    /** connect(fn, CONNECT_ONE_SHOT). */
    function connectOnce(n, sig, fn) {
        n = real(n);
        var w = function () { n.off(sig, w); return fn.apply(null, arguments); };
        w._mdOrig = fn;
        n.on(sig, w);
        return w;
    }
    /** queue_free (gỡ player animation của cây như MDFx). */
    function freeNode(n) {
        n = live(n);
        if (!n || n._gdead) return;
        if (typeof MDAnim !== 'undefined' && MDAnim.release) MDAnim.release(n);
        n.free();
    }
    /** Đổi cha (remove_child + add_child): JSB nhả node khi removeFromParent -> retain / release bao quanh. */
    function reparent(n, to, index) {
        if (n.retain) n.retain();
        if (n.gParent) n.gParent.gRemove(n);
        to.gAdd(n, index);
        if (n.release) n.release();
        if (n.isControl && !n.isLayer && !to.isContainer) n._anchorLayout();
        n.applyZ();
        // PANDOKU lag: gRemove / gAdd đã chọn xếp cục bộ hay cả cây
    }
    /** custom_minimum_size.y = y (MDLayout bỏ qua "custom_minimum_size:y" khi node chưa có giá trị — ghi cả vector). */
    function setMinY(n, y) {
        var cur = n.getProp('custom_minimum_size');
        cur = cur && cur.length === 2 ? cur : [0, 0];
        if (cur[1] === y) return;
        n.setProp('custom_minimum_size', [cur[0], y]);
    }
    function anim(n) { n = real(n); return n ? n.anim() : null; }
    function hasAnim(n, name) {
        if (!n) return false;
        if (n.lazy && !n.real) return new MDAnim.Player(n).has(name);
        return anim(n).has(name);
    }

    // ---- toạ độ canvas Godot (px, y xuống) <-> thế giới cocos
    function S() { return MDLayout.stageScale(); }
    function VH() { return MDLayout.view()[1]; }
    function toCanvas(w) { return [w.x / S(), VH() - w.y / S()]; }
    function toWorld(p) { return cc.p(p[0] * S(), (VH() - p[1]) * S()); }
    /** get_global_transform() * (size * 0.5) / get_global_rect().get_center(): tâm Control trên canvas. */
    function gcenter(n) {
        n = real(n);
        return toCanvas(n.convertToWorldSpace(cc.p(n.gw * 0.5, n.gh * 0.5)));
    }
    /** holder.get_global_transform().affine_inverse() * điểm canvas -> toạ độ Godot trong holder. */
    function toLocal(holder, p) {
        holder = real(holder);
        var l = holder.convertToNodeSpace(toWorld(p));
        return holder.isControl && !holder.isLayer ? [l.x, holder.gh - l.y] : [l.x, -l.y];
    }

    // ---- module ngoài (gọi lúc chạy)
    function gcall(g, m, args, dv) {
        if (!g || typeof g[m] !== 'function') return dv;
        return g[m].apply(g, args || []);
    }
    function MS() { return typeof MDState !== 'undefined' ? MDState : null; }
    /** GameState.m(...) -> MDState.m(...). */
    function GS(m, args, dv) {
        var g = MS();
        if (!g || typeof g[m] !== 'function') { logOnce('MDGamePage: thieu MDState.' + m); return dv; }
        return g[m].apply(g, args || []);
    }
    function SEL() { return typeof MDSelect !== 'undefined' ? MDSelect : null; }
    function RANK(m, args, dv) {
        var g = typeof MDRank !== 'undefined' ? MDRank : null;
        if (!g || typeof g[m] !== 'function') { logOnce('MDGamePage: thieu MDRank.' + m); return dv; }
        return g[m].apply(g, args || []);
    }
    function STREAK(m, args, dv) {
        var g = typeof MDStreak !== 'undefined' ? MDStreak : null;
        if (!g || typeof g[m] !== 'function') { logOnce('MDGamePage: thieu MDStreak.' + m); return dv; }
        return g[m].apply(g, args || []);
    }
    function ADS() { return typeof MDAds !== 'undefined' ? MDAds : null; }
    function abCfg(cfg) { return typeof MDAB !== 'undefined' && MDAB ? (MDAB[cfg] || null) : null; }
    /** ABTestManager.<cfg>.<m>(...); dv = giá trị nhóm control khi thiếu MDAB. */
    function ab(cfg, m, dv) { return gcall(abCfg(cfg), m, Array.prototype.slice.call(arguments, 3), dv); }
    function snd(kind) { if (typeof MDSound !== 'undefined' && MDSound.play) MDSound.play(kind); }
    function sndStop(kind) { if (typeof MDSound !== 'undefined' && MDSound.stop) MDSound.stop(kind); }
    function tr(k) { return typeof MDData !== 'undefined' && MDData.tr ? MDData.tr(k) : k; }
    function fmt(s, args) { return typeof MDData !== 'undefined' && MDData.fmt ? MDData.fmt(s, args) : s; }
    function toast(msg, host) {
        if (typeof MDToast !== 'undefined' && MDToast.popup) MDToast.popup(msg, host);
        else log('MDGamePage toast: ' + msg);
    }
    /** Tracker.<m>(...) -> MDTracker (phần luật game đọc lại: mã ván / thống kê ván); thiếu thì bỏ qua. */
    function TRK(m, args, dv) {
        var T = typeof MDTracker !== 'undefined' ? MDTracker : null;
        if (!T || typeof T[m] !== 'function') { logOnce('MDGamePage: thieu MDTracker.' + m); return dv; }
        return T[m].apply(T, args || []);
    }
    /** Tracker.get_stat (thống kê ván có hệ quả: tools_used) -> MDTracker như MDBaseGamePage. */
    function trkGet(key) { return int(TRK('get_stat', [key], 0) || 0); }
    /**
     * Lambda của trang nối vào tín hiệu MDAds (UniKitManager.<sig>.connect(cb)): qua _md_self_ad_connect để
     * _disconnect_self_reward_callbacks gỡ được như gốc (get_connections + get_object() == self).
     */
    function adOn(self, sig, fn) {
        if (!ADS()) return;
        if (typeof self._md_self_ad_connect === 'function') self._md_self_ad_connect(sig, fn, false);
        else ADS().on(sig, fn);
    }
    /** disconnect(cb) — gỡ cả bản ghi trong _self_ad_cbs. */
    function adOff(self, sig, fn) {
        var A = ADS();
        if (!A || !fn) return;
        if (A.has(sig, fn)) A.off(sig, fn);
        var list = self._self_ad_cbs || [];
        for (var i = list.length - 1; i >= 0; i--) if (list[i].sig === sig && list[i].fn === fn) list.splice(i, 1);
    }
    /**
     * VibrateManager.play_at(Pos.X) (vibrate_manager.gd:178-194). Thiếu MDHaptic.play_at thì tự tra bảng :111-176 (máy
     * RAM thấp, _is_high_ram mặc định false): GAME_WIN LEVEL5 {60 ms, 250}, GAME_FAIL LEVEL4 {200, 50} (ALWAYS);
     * BOARD_INTRO / RANK_COLLECTOR_FLY LEVEL2 {40, 80} cần vibrate_add (= 0 -> không rung).
     */
    var VIB = { GAME_WIN: [60, 250, false], GAME_FAIL: [200, 50, false], BOARD_INTRO: [40, 80, true],
        RANK_COLLECTOR_FLY: [40, 80, true] };
    function vibrateAt(pos) {
        var H = typeof MDHaptic !== 'undefined' ? MDHaptic : null;
        if (!H) return;
        if (typeof H.play_at === 'function') { H.play_at(pos); return; }
        var e = VIB[pos];
        if (!e || typeof H.vibrate !== 'function') return;
        if (e[2] && !ab('vibrate_add', 'is_enabled', false)) return;
        H.vibrate(e[0], e[1]);
    }
    /** placement của ad_impression_received: gốc data.placement_id (unikit_manager.gd:1182), MDAds phát "placement". */
    function placementOf(data) { return String(dget(data, 'placement_id', dget(data, 'placement', ''))); }
    /** Gọi coroutine của trang: thêm cb cuối khi hàm nhận nhiều tham số hơn args; thiếu hàm -> cb(dv). */
    function awaitCall(self, name, args, cb, dv) {
        var fn = self[name];
        if (typeof fn !== 'function') { logOnce('MDGamePage: thieu ' + name); cb(dv); return; }
        if (fn.length > args.length) { fn.apply(self, args.concat([cb])); return; }
        cb(fn.apply(self, args));
    }
    /** ComboFeedbackView._cubic_bezier_ease (combo_feedback_view.gd) — MDFx.cubicBezierEase nếu có. */
    function cubicBezierEase(t, x1, y1, x2, y2) {
        if (typeof MDFx !== 'undefined' && MDFx.cubicBezierEase) return MDFx.cubicBezierEase(t, x1, y1, x2, y2);
        var cx = 3.0 * x1, bx = 3.0 * (x2 - x1) - cx, ax = 1.0 - cx - bx;
        var cy = 3.0 * y1, by = 3.0 * (y2 - y1) - cy, ay = 1.0 - cy - by;
        var guess = t;
        for (var i = 0; i < 8; i++) {
            var xv = ((ax * guess + bx) * guess + cx) * guess;
            var dx = (3.0 * ax * guess + 2.0 * bx) * guess + cx;
            if (Math.abs(dx) < 1e-7) break;
            guess -= (xv - t) / dx;
        }
        return ((ay * guess + by) * guess + cy) * guess;
    }

    // ------------------------------------------------------------------ Timer một lần (_endgame_persist_timer, :463-467)
    /** Timer.new() one_shot thêm làm con trang: chạy cả khi trang ẩn (Timer không phụ thuộc visible). */
    function OneShotTimer(sec, fn) { this.wait_time = sec; this.one_shot = true; this._fn = fn; this._t = null; }
    OneShotTimer.prototype = {
        start: function () {
            this.stop();
            var self = this;
            this._t = MDUI.after(this.wait_time, function () { self._t = null; self._fn(); });
        },
        stop: function () { if (this._t) { this._t.cancel(); this._t = null; } },
        is_stopped: function () { return !this._t; },
        get_time_left: function () { return this._t ? Math.max(0, this._t.left) : 0; }
    };

    // ------------------------------------------------------------------ RankActivityManager.ranking_changed
    /** Emitter (on / off / has) trên MDRank.on(fn(sự kiện, payload)) cho connect_managed. */
    var RankSignals = {
        _subs: [],
        on: function (sig, fn) {
            if (typeof MDRank === 'undefined' || typeof MDRank.on !== 'function') { logOnce('MDGamePage: thieu MDRank.on'); return this; }
            var un = MDRank.on(function (ev) { if (ev === sig) fn(); });       // ranking_changed() không tham số
            this._subs.push({ sig: sig, fn: fn, un: un });
            return this;
        },
        off: function (sig, fn) {
            for (var i = this._subs.length - 1; i >= 0; i--) {
                var s = this._subs[i];
                if (s.sig !== sig || s.fn !== fn) continue;
                if (typeof s.un === 'function') s.un();
                this._subs.splice(i, 1);
            }
        },
        has: function (sig, fn) {
            for (var i = 0; i < this._subs.length; i++) if (this._subs[i].sig === sig && (!fn || this._subs[i].fn === fn)) return true;
            return false;
        }
    };

    // ------------------------------------------------------------------ PreCatFxDirector (pre_cat_fx_director.gd)
    /**
     * _VARIANTS (:31-52): VALUE_WAVE / SPOTLIGHT / CAT_APPEAR / ROW_SWEEP -> scene pre_cat_fx1..4 (hides_cat). Nhóm control
     * pre_cat_fx = 0 (VALUE_OFF) không có trong bảng -> không bao giờ pending / playing; 4 cảnh biến thể chưa port nên
     * bảng để trống (nhóm khác 0 = như OFF, có log).
     */
    var PRE_CAT_FX_VARIANTS = {};
    function PreCatFxDirector(host, board) {
        this._host = host;
        this._board = board;
        this._overlay = null;
        this._variant = null;
        this._entry = {};
        this._level = 0;
        this._cat_cell = noCell();
        this._playing = false;
        this._cat_revealed = false;
        this._run_gen = 0;
    }
    PreCatFxDirector.prototype = {
        // :86-106
        prepare: function (level, cat_cell, is_endgame_restore) {
            this._entry = {};
            this._level = level;
            this._cat_cell = cat_cell;
            this._cat_revealed = false;
            if (level <= 0 || cat_cell.x < 0) return;
            if (is_endgame_restore) return;
            if (GS('is_pre_cat_fx_played', [level], false)) return;
            if (ab('pre_cat_fx', 'is_debug_disabled', false)) return;
            var group = int(ab('pre_cat_fx', 'value', 0));
            if (!has(PRE_CAT_FX_VARIANTS, group)) {
                if (group !== 0) logOnce('MDGamePage: pre_cat_fx nhom ' + group + ' chua port -> nhu OFF');
                return;
            }
            this._entry = PRE_CAT_FX_VARIANTS[group];
        },
        wants_cat_hidden: function () { return !isEmpty(this._entry) && !!dget(this._entry, 'hides_cat', false); },   // :109-110
        cat_cell: function () { return this._cat_cell; },                     // :123-124
        is_playing: function () { return this._playing; },                    // :128-129
        is_pending: function () { return !isEmpty(this._entry); },            // :134-135
        /** run() (:140-180) — await -> done(). Không có biến thể nào được port: chỉ còn nhánh "nạp cảnh hỏng" (lộ mèo). */
        run: function (done) {
            done = typeof done === 'function' ? done : function () {};
            if (isEmpty(this._entry) || this._playing) { done(); return; }
            if (!this._host || !this._board) { done(); return; }
            log('[pre_cat_fx] variant scene chua port: ' + String(dget(this._entry, 'scene', '')));
            this._reveal_cat();
            done();
        },
        // :187-193
        cancel: function () {
            this._run_gen += 1;
            if (this._variant && alive(this._variant)) freeNode(this._variant);
            this._variant = null;
            this._playing = false;
            this._entry = {};
        },
        // :255-260
        _reveal_cat: function (with_particles, with_halo, appear_anim) {
            if (this._cat_revealed) return;
            this._cat_revealed = true;
            if (!this._board || this._cat_cell.x < 0) return;
            sc(this._board, 'reveal_hidden_cat', [this._cat_cell.x, this._cat_cell.y, appear_anim || 'CatIconAppear',
                !!with_particles, !!with_halo]);
        }
    };

    /** PreCatFxDirector.new(self, _board_view) (game_page.gd:460): bản MDFx2 nếu đã nạp, không thì bản ở trên. */
    function newPreCatFx(host, board) {
        if (typeof MDFx2 !== 'undefined' && MDFx2 && typeof MDFx2.PreCatFxDirector === 'function') {
            return new MDFx2.PreCatFxDirector(host, board);
        }
        return new PreCatFxDirector(host, board);
    }

    /**
     * MDAds phát ad_impression_received NGAY trong try_show_interstitial (gốc: SDK báo sau, lúc đó _arm_entry_ad_show_confirm
     * đã nối xong). Chạy fn() với một bộ nghe tạm; fn trả true (đã hiện) và đã thấy impression interstitial -> ghi
     * _md_inter_impression_seen để _arm_entry_ad_show_confirm coi như impression vừa tới.
     */
    function probeImpression(self, fn) {
        var A = ADS(), seen = false, r;
        var probe = function (data) { if (placementOf(data) === 'interstitial') seen = true; };
        if (A && typeof A.on === 'function') A.on('ad_impression_received', probe);
        try { r = fn(); } finally { if (A && typeof A.off === 'function') A.off('ad_impression_received', probe); }
        self._md_inter_impression_seen = !!r && seen;
        return r;
    }
    /**
     * RankActivityManager.claim_reward(false) (rank_activity_manager.gd:836-866): MDRank.claimReward trả award; phần
     * AwardManager (dispatch RANK_GIFT + show_award + continue_when_award_end -> _on_reward_award_end = MDRank.onAwardEnd).
     */
    function claimRankReward() {
        var award = RANK('claimReward', [false], null);
        if (!award) return;
        var A = typeof MDAward !== 'undefined' ? MDAward : null;
        var uid = A ? A.dispatch(award.items, A.DisplayType.RANK_GIFT, award.reason, award.bonus_reason) : -1;
        if (uid < 0) {
            logOnce('MDGamePage: khong phat duoc qua rank (MDAward)');
            RANK('onAwardEnd', [award]);
            return;
        }
        A.show_award(uid, award.params);
        A.continue_when_award_end(uid, function () { RANK('onAwardEnd', [award]); });
    }

    // ================================================================== RankCollectorCell (rank_collector_cell.gd)
    /**
     * Ống cá trong màn (UIChildWindow, create_child của GamePage): hiện khi thắng có ghi cá (ranking_changed), đếm cá bay
     * về, nổ hạt mỗi con, cuối cùng chạy số tới số cá thật của ván.
     */
    var RankCollectorCell = MDUI.page({
        _init: function () {
            this._control = null; this._icon = null; this._count_label = null; this._anim = null; this._fish_burst = null;
            this._reveal_tween = null;
            this._is_golden_fish = false;
            this._flight_displayed = 0;
            this._flight_collect_started = false;
        },
        _ready: function () {
            var n = this.node;
            this._control = n.find('Control');
            this._icon = n.find('Control/Icon');
            this._count_label = n.find('Control/CountLabel');
            this._anim = n.find('AnimationPlayer');
            this._fish_burst = n.find('Particle/FishBurst');
        },
        // :31-33
        on_create: function () {
            var self = this;
            this._on_rank_win_cb = function () { self._on_rank_win(); };
            this.connect_managed(RankSignals, 'ranking_changed', this._on_rank_win_cb);
            this.node.setVisibleG(false);
        },
        // :40-51
        hide_and_reset: function () {
            if (this._reveal_tween && this._reveal_tween.isValid()) this._reveal_tween.kill();
            this._reveal_tween = null;
            var ap = this._anim ? anim(this._anim) : null;
            if (ap && ap.isPlaying()) ap.stop();
            if (ap && ap.has('RESET')) ap.play('RESET');
            this._flight_displayed = 0;
            this._flight_collect_started = false;
            this._apply_count(0);
            this.node.setVisibleG(false);
        },
        set_golden_fish: function (is_gf) { this._is_golden_fish = !!is_gf; },        // :58-59
        set_collect_icon_above_z: function (z) { if (this._icon) this._icon.setProp('z_index', z); },   // :61-63
        // :66-68
        _apply_count: function (v) {
            if (this._count_label) this._count_label.setProp('text', '[color=#935A5A]' + gdRound(v) + '[/color]');
        },
        // :73-97
        _on_rank_win: function () {
            var game_page = MDUI.getUi('game');
            if (!game_page || !game_page.is_showing()) return;
            if (!this._is_golden_fish && ab('leaderboard_collection_levelwin', 'is_settle_page_flight', false)) return;
            var increment = int(RANK('getLastWinIncrement', [], 0));
            if (increment <= 0) return;
            this._flight_displayed = 0;
            this._flight_collect_started = false;
            this._apply_count(0);
            this.node.setVisibleG(true);
            if (this._anim && hasAnim(this._anim, 'Appear')) anim(this._anim).play('Appear');
        },
        // :103-115
        on_item_collected: function () {
            if (this._flight_displayed === 0) vibrateAt('RANK_COLLECTOR_FLY');
            this._flight_displayed += 1;
            this._apply_count(this._flight_displayed);
            this._emit_burst();
            if (!this._flight_collect_started) {
                this._flight_collect_started = true;
                if (this._control) this._control.setProp('modulate', { c: [1, 1, 1, 1] });
                if (this._anim && hasAnim(this._anim, 'Collect')) anim(this._anim).play('Collect');
            }
        },
        // :124-133
        settle_count_to_actual: function () {
            var increment = int(RANK('getLastWinIncrement', [], 0));
            if (increment <= this._flight_displayed) return;
            var from_count = this._flight_displayed, self = this;
            this._flight_displayed = increment;
            if (this._reveal_tween && this._reveal_tween.isValid()) this._reveal_tween.kill();
            this._reveal_tween = MDTween.create(this.node);
            this._reveal_tween.tweenMethod(function (v) { self._apply_count(v); }, from_count, increment, COUNT_UP_DUR);
        },
        /** :138-154 — bản sao FishBurst (duplicate) cạnh bản gốc, bật hạt, tự huỷ sau thời gian sống dài nhất + 0,3 s. */
        _emit_burst: function () {
            var burst = this._fish_burst;
            if (!burst) return;
            var src = burst.lazy && burst.real ? burst.real : burst;
            if (src._gdead) return;
            var parent = src.gParent ? real(src.gParent) : null;
            if (!parent || parent._gdead) return;
            var dup = new MDLayout.Node(src.def, src.sc, src.owner);
            parent.gAdd(dup);
            if (dup.isControl) dup._anchorLayout();
            dup.layoutTree();
            dup.applyZ();
            MDLayout.runReady(dup);
            var max_life = 0.0, parts = dup.findAllByType('CPUParticles2D');
            for (var i = 0; i < parts.length; i++) {
                var p = real(parts[i]);                     // hạt emitting = false là chỗ giữ lười: dựng trước
                if (!p) continue;
                if (p.particles) p.particles.restart();
                p.setProp('emitting', true);
                max_life = Math.max(max_life, num(p.P.lifetime, 1.0));
            }
            var tw = MDTween.create(dup);
            tw.tweenInterval(max_life + 0.3);
            tw.tweenCallback(function () { freeNode(dup); });
        },
        // :158-161
        get_collect_target_global: function () {
            var ic = this._icon;
            if (ic && !(live(ic) && live(ic)._gdead)) return gcenter(ic);
            return MDLayout.globalPos(this.node);
        }
    });
    MDLayout.script('scripts/module/rank_activity/view/rank_collector_cell.gd', RankCollectorCell);

    // ================================================================== CountdownRevivePage (countdown_revive_page.gd)
    /** Trang đếm ngược hồi sinh (UI 'revive_countdown', scene Countdown_Effect): phát revive_clicked / countdown_timeout. */
    var CountdownRevivePage = MDUI.page({
        _init: function () { this._btn = null; this._badge = null; this._anim = null; this._decided = false; },
        _ready: function () {
            var n = this.node;
            this._btn = n.find('Control/BtnWithTag');
            this._badge = n.find('Control/BtnWithTag/Root/Badge');
            this._anim = n.find('AnimationPlayer');
        },
        // :20-25
        on_create: function () {
            var self = this;
            real(this._btn).on('tag_pressed', function () { self._on_btn_pressed(); });
            real(this._anim).on('animation_finished', function (name) { self._on_anim_finished(name); });
        },
        // :27-47
        on_show: function (params) {
            params = params || {};
            if (typeof MDSound !== 'undefined' && MDSound.setBgmPaused) MDSound.setBgmPaused(true, BGM_PAUSE_COUNTDOWN);
            this._decided = false;
            this._btn.setProp('btn_text', 'FAIL_REVIVE_3FISH');
            if (dget(params, 'free', false)) sc(this._badge, 'show_free');
            else sc(this._badge, 'show_icon_with_ad');
            MDUI.animPlay(this._anim, 'CountdownFill');
        },
        // :51-52
        on_hide: function () {
            if (typeof MDSound !== 'undefined' && MDSound.setBgmPaused) MDSound.setBgmPaused(false, BGM_PAUSE_COUNTDOWN);
        },
        // :54-59
        _on_btn_pressed: function () {
            if (this._decided) return;
            this._decided = true;
            anim(this._anim).stop();
            this.node.emit('revive_clicked');
        },
        // :61-68
        _on_anim_finished: function (anim_name) {
            if (anim_name !== 'CountdownFill') return;
            if (this._decided) return;
            this._decided = true;
            this.node.emit('countdown_timeout');
        }
    });
    MDLayout.script('scripts/module/game/view/countdown_revive_page.gd', CountdownRevivePage);

    // ================================================================== CountdownReviveFlow (countdown_revive_flow.gd)
    var CountdownReviveFlow = {
        /**
         * run(host, free, on_revive, on_timeout) (:41-95): mở trang đếm ngược, chờ bấm / hết giờ (mỗi khung), miễn phí thì
         * đóng trang rồi hồi sinh; không thì xem quảng cáo thưởng (_watch_reward_ad) — có thưởng mới hồi sinh.
         */
        run: function (host, free, on_revive, on_timeout) {
            var page = MDUI.show('revive_countdown', { free: !!free });
            if (!page) { on_timeout(); return; }
            var res = { action: '' }, pn = page.node;
            var on_click = function () { if (res.action === '') res.action = 'revive'; };
            var on_to = function () { if (res.action === '') res.action = 'timeout'; };
            pn.on('revive_clicked', on_click);
            pn.on('countdown_timeout', on_to);
            var after_decided = function () {
                pn.off('revive_clicked', on_click);
                pn.off('countdown_timeout', on_to);
                if (res.action === 'timeout') { on_timeout(); return; }
                var close_then_revive = function () {
                    MDUI.hide('revive_countdown');
                    MDUI.awaitHidden('revive_countdown', function () { on_revive(); });
                };
                if (free) { close_then_revive(); return; }
                if (typeof host._on_revive_ad_started === 'function') host._on_revive_ad_started();
                CountdownReviveFlow._watch_reward_ad(host, function (rewarded) {
                    if (rewarded) close_then_revive();
                    else on_timeout();
                });
            };
            (function poll() {
                if (res.action !== '') { after_decided(); return; }
                if (pn._gdead) { on_timeout(); return; }
                MDUI.after(0, poll);
            })();
        },
        /** _watch_reward_ad (:128-192) = MDFlows.watchRewardAd (cùng vòng chờ của streak_revive_flow / dc_replay_flow). */
        _watch_reward_ad: function (host, cb) {
            if (typeof MDFlows === 'undefined' || typeof MDFlows.watchRewardAd !== 'function' || !ADS()) {
                logOnce('MDGamePage: thieu MDFlows.watchRewardAd / MDAds');
                toast('AD_TOAST_NOT_READY', host);
                cb(false);
                return;
            }
            MDFlows.watchRewardAd(host, AdPos.NORMAL_GAME_FAIL, 'AD_TOAST_NOT_READY', 'CountdownRevive', cb);
        }
    };

    // ================================================================== GamePage (game_page.gd)
    /** LevelSelector.is_super_hard_level / is_hard_level (normal_level 11709: lớp cơ sở, siêu khó = false). */
    function isSuperHard(lv) { var g = SEL(); return !!(g && typeof g.isSuperHardLevel === 'function' && g.isSuperHardLevel(lv)); }
    function isHard(lv) { var g = SEL(); return !!(g && typeof g.isHardLevel === 'function' && g.isHardLevel(lv)); }

    var Page = B.Page.extend({
        _init: function () {
            // :12-369 (biến @onready gán trong _ready)
            this._level_label = null;
            this._level_value_num = -1;
            this._coin_label = null; this._prev_btn = null; this._next_btn = null; this._return_bank_btn = null;
            this._normal_toast = null; this._hard_toast = null; this._golden_fish_toast = null;
            this._golden_fish_tutorial_card = null; this._golden_fish_fly = null;
            this._gf_home_pos = [0, 0]; this._gf_home_cached = false; this._gf_fly_tw_x = null; this._gf_fly_tw_y = null;
            this._active_toast = null;
            this._back_setting_header = null;
            this._entry_btn_lock_seq = 0;
            this._anim_tips = null; this._warn_tips = null; this._warn_bubble = null; this._warn_tail = null;
            this._warn_label = null; this._warn_overlay = null; this._warn_mask = null; this._life_bar_mul = null;
            this._rank_collector_anchor = null; this._rank_collector = null; this._board_adapt_holder = null;
            this._rank_collector_anchor_base_top = 0.0; this._rank_collector_anchor_base_bottom = 0.0;
            this._rank_flight_trails = [];
            // @export (game_page.tscn không ghi đè: đọc P cho chắc)
            var P = this.node.P;
            this.rank_fly_start = num(P.rank_fly_start, 1.25);
            this.rank_fly_interval = num(P.rank_fly_interval, 0.05);
            this.rank_fly_dur = num(P.rank_fly_dur, 0.5);
            this.rank_fly_trail_fade = num(P.rank_fly_trail_fade, 0.3);
            this.rank_fish_fly_start = num(P.rank_fish_fly_start, 1.1);
            this.rank_fish_fly_interval = num(P.rank_fish_fly_interval, 0.083);
            this.rank_fish_fly_dur = num(P.rank_fish_fly_dur, 0.4);
            this.golden_fish_split_collect_at = num(P.golden_fish_split_collect_at, 1.35);
            this.rank_fish_collect_lead = num(P.rank_fish_collect_lead, 0.2);
            this.rank_center_relay_to_center_dur = num(P.rank_center_relay_to_center_dur, 0.4);
            this.rank_center_relay_bump_x = num(P.rank_center_relay_bump_x, 45.0);
            this.rank_center_relay_bump_sec = num(P.rank_center_relay_bump_sec, 0.1);
            this.rank_center_relay_hold = num(P.rank_center_relay_hold, 0.5);
            this.rank_center_relay_spacing = num(P.rank_center_relay_spacing, 150.0);
            this.rank_center_relay_triangle_radius = num(P.rank_center_relay_triangle_radius, 75.0);
            this._center_relay_fish_nodes = [];
            this._center_relay_fish_count = 0;
            this._nav_index = 0; this._nav_total = 0;
            this._is_hard_level = false; this._is_super_hard_level = false;
            this._revive_count = 0; this._restart_count = 0;
            this._pre_type = PRE_TYPE_NONE;
            this._pre_cat_position = noCell();
            this._pre_cat_pend_snapshot = {};
            this._pre_cat_fx = null;
            this._coins = 40;
            this._toast_first_try_hint = false;
            this._entry_handlers = {};
            this._endgame_persist_timer = null;
            this._is_endgame_restore_session = false;
            this._is_direct_open_session = false;
            this._is_from_tutorial = false;
            this._entry_anim_pending_state = null;
            this._entry_anim_ad_error_cb = null; this._entry_anim_ad_closed_cb = null;
            this._entry_anim_schedule_ts = 0;
            this._entry_anim_ad_impression_cb = null;
            this._entry_anim_show_confirm_timer = null;
            this._late_ad_impression_cb = null; this._late_ad_closed_cb = null;
            this._late_ad_lock_active = false; this._late_ad_lock_timer = null;
            this._pattern_sweep_overlay = null; this._pattern_sweep_prepared = false;
            this._entry_sp_region_ids = [];
            this._entry_anim_await_stack_top = false;
            this._entry_anim_waiting_ad = false;
            this._warn_phase = 0; this._warn_click_allowed = false;
            this._gf_guide_start_ms = 0;
            this._last_fail_end_params = {};
            // port: kết quả chọn đề của lượt on_show (MDSelect) + mã lượt (phần chờ khung của lượt cũ tự bỏ)
            this._md_res = null;
            this._md_show_token = 0;
            this._md_replay = false;                     // PANDOKU: lượt chơi lại màn đã qua (MDSelect.replayLevel)
            this._md_inter_impression_seen = false;      // probeImpression: impression đã tới trong try_show_interstitial
        },

        // ------------------------------------------------------------------ chữ màn (:379-440)
        _set_level_text: function (text, level_num) {
            if (level_num === undefined) level_num = -1;
            this._level_label.setProp('text', text);
            this._level_value_num = level_num;
        },
        _apply_difficulty_level_text: function (lv) {
            this._is_super_hard_level = isSuperHard(lv);
            this._is_hard_level = isHard(lv);
            if (this._is_super_hard_level) this._set_level_text(fmt(tr('GAME_LEVEL_SUPER_HARD'), [lv]), lv);
            else if (this._is_hard_level) this._set_level_text(fmt(tr('GAME_LEVEL_HARD'), [lv]), lv);
            else this._set_level_text(fmt(tr('GAME_LEVEL_TITLE'), [lv]), lv);
            this._set_hard_fire_visible(this._is_hard_level);
        },
        _set_hard_fire_visible: function (show) {
            var lbl = this._level_label, icon = lbl.find('HardFireIcon'), self = this;
            if (icon) icon.setProp('visible', !!show);
            if (show) {
                lbl.setProp('offset_left', -299.0); lbl.setProp('offset_top', 15.0);
                lbl.setProp('offset_right', 361.0); lbl.setProp('offset_bottom', 95.0);
                if (icon) MDUI.after(0, function () { self._align_hard_fire_icon(); });     // call_deferred
            } else {
                lbl.setProp('offset_left', -336.0); lbl.setProp('offset_top', 18.0);
                lbl.setProp('offset_right', 324.0); lbl.setProp('offset_bottom', 98.0);
            }
        },
        /** :428-439 — lửa nằm sát bên trái chữ (căn giữa): offset_right = (rộng nhãn - rộng chữ) / 2 - 8. */
        _align_hard_fire_icon: function () {
            var lbl = real(this._level_label), icon = lbl.find('HardFireIcon');
            if (!icon || !vis(icon)) return;
            var seg = lbl._labelSpec().segs[0];
            var text_width = typeof MDText !== 'undefined' ? MDText.width(String(lbl.getText()), seg.w, seg.fs, seg.sg, seg.ss) : 0;
            var label_width = lbl.gw, icon_width = 46.0, gap = 8.0;
            var right = (label_width - text_width) / 2.0 - gap;
            icon.setProp('offset_right', right);
            icon.setProp('offset_left', right - icon_width);
        },

        // ------------------------------------------------------------------ _ready (:442-478)
        _ready: function () {
            BP._ready.call(this);
            var n = this.node, H = 'Root/VBoxContainer/Header/', R = 'Root/VBoxContainer/CatHeartRow/';
            this._level_label = n.find(H + 'LevelLabel');
            this._coin_label = n.find(H + 'CoinLabel');
            this._prev_btn = n.find(H + 'PrevBtn');
            this._next_btn = n.find(H + 'NextBtn');
            this._return_bank_btn = n.find('Root/ReturnBankBtn');
            this._normal_toast = n.find('Root/NormalToast');
            this._hard_toast = n.find('Root/HardToast');
            this._golden_fish_toast = n.find('Root/GoldenFishToast');
            this._golden_fish_tutorial_card = n.find('Root/GoldenFishTutorialCard');
            this._golden_fish_fly = n.find('Root/GlodenFishFly');
            this._back_setting_header = n.find('Root/VBoxContainer/Header');
            this._anim_tips = n.find('AnimTips');
            this._warn_tips = n.find(R + 'Tips');
            this._warn_bubble = n.find(R + 'Tips/Bubble');
            this._warn_tail = n.find(R + 'Tips/Bubble/Tail');
            this._warn_label = n.find(R + 'Tips/Bubble/Label');
            this._warn_overlay = n.find('Root/Overlay');
            this._warn_mask = n.find(R + 'HeartBg/EtMask007');
            this._life_bar_mul = n.find(R + 'HeartBgMul');
            this._rank_collector_anchor = n.find('Root/VBoxContainer/BoardContainer/RankCollectorAnchor');
            this._board_adapt_holder = n.find('Root/VBoxContainer/BoardAdaptHolder');
            this._rank_collector_anchor_base_top = num(this._rank_collector_anchor.getProp('offset_top'), 0.0);
            this._rank_collector_anchor_base_bottom = num(this._rank_collector_anchor.getProp('offset_bottom'), 0.0);
            var eh = this._entry_handlers = {};
            eh[EntryMode.NORMAL] = '_setup_entry_normal';
            eh[EntryMode.BANK] = '_setup_entry_bank';
            eh[EntryMode.BANK_SP] = '_setup_entry_bank_sp';
            eh[EntryMode.DEBUG_CONFIG] = '_setup_entry_debug_config';
            eh[EntryMode.DEBUG_PREBUILT] = '_setup_entry_debug_prebuilt';
            this._refresh_life_bar_display();
            this._hint_overlay.on('hint_detail_requested', this._mdBind('_on_chain_detail_requested'));
            setLayer(this._hint_overlay, 10);
            this._anim_tips.on('animation_finished', this._mdBind('_on_warn_anim_finished'));
            this._build_strategy_overlay();
            this._pre_cat_fx = newPreCatFx(this, this._board_view);
            this.claim_button_sound(n.find(H + 'SettingsBtn'));
            var self = this;
            this._endgame_persist_timer = new OneShotTimer(ENDGAME_PERSIST_DEBOUNCE_SEC, function () { self._flush_endgame_snapshot(); });
            this._board_adapt_holder.on('resized', this._mdBind('_align_rank_collector_y'));
            var cat_heart_row = n.find('Root/VBoxContainer/CatHeartRow');
            if (cat_heart_row) cat_heart_row.on('resized', this._mdBind('_on_cat_heart_row_resized'));
            // port: dịch vụ rung cho BoardView (board_view.gd gọi VibrateManager trực tiếp)
            var bvo = so(this._board_view);
            if (bvo) {
                bvo.host = {
                    play_vibrate: function (level) {
                        if (typeof MDHaptic !== 'undefined' && MDHaptic.play_vibrate) MDHaptic.play_vibrate(level);
                    },
                    play_at: function (pos) { vibrateAt(pos); }
                };
            }
        },
        /** NOTIFICATION_PREDELETE của BoardView (MDLayout.free không gọi hook): trả spine trong pool trước khi huỷ trang. */
        on_destroy: function () {
            scLive(this._board_view, '_on_free');
        },
        _on_cat_heart_row_resized: function () {                                   // :482-483
            this._apply_heart_bg_position_for_progress(ab('normal_top_ui', 'is_cat_progress_bar', true));
        },
        _on_clock_timer_timeout: function () {},                                   // :487-488
        // :493-500
        _resolve_entry_mode: function (params) {
            if (dget(params, 'bank_mode', false)) return dget(params, 'bank_sp', false) ? EntryMode.BANK_SP : EntryMode.BANK;
            if (has(params, 'debug_config')) return EntryMode.DEBUG_CONFIG;
            if (has(params, 'debug_prebuilt')) return EntryMode.DEBUG_PREBUILT;
            return EntryMode.NORMAL;
        },
        // :505-507
        _is_game_barrage_supported_entry: function (entry_mode) {
            return entry_mode === EntryMode.NORMAL || (entry_mode === EntryMode.BANK && int(dget(this._level_config, 'level', 0)) > 0);
        },

        // ------------------------------------------------------------------ cờ bay cá (AB leaderboard_collection_levelwin, :530-551)
        // AB leaderboard_collection_levelwin: control 0 -> cả bốn cờ false (leaderboard_collection_levelwin_config.gd:34-51)
        _is_settle_page_flight_active: function () {
            if (isGolden(this._level_kind)) return false;
            return !!ab('leaderboard_collection_levelwin', 'is_settle_page_flight', false);
        },
        _is_center_relay_flight_active: function () {
            if (isGolden(this._level_kind)) return false;
            return !!ab('leaderboard_collection_levelwin', 'is_center_relay_flight', false);
        },
        _should_keep_life_fish_active: function () {
            if (isGolden(this._level_kind)) return false;
            return !!ab('leaderboard_collection_levelwin', 'should_keep_life_fish', false);
        },
        _should_play_collect_before_trail_active: function () {
            if (isGolden(this._level_kind)) return false;
            return !!ab('leaderboard_collection_levelwin', 'should_play_collect_before_trail', false);
        },

        // ------------------------------------------------------------------ ống cá (:558-661)
        _rank_collector_valid: function () { return !!(this._rank_collector && valid(this._rank_collector.node)); },
        _update_rank_collector: function () {
            if (!this._rank_collector_anchor) return;
            this._align_rank_collector_y();
            var is_gf = isGolden(this._level_kind);
            if (this._rank_collector_valid()) this._rank_collector.set_golden_fish(is_gf);
            if (this._is_settle_page_flight_active()) {
                if (this._rank_collector_valid()) this._rank_collector.hide_and_reset();
                return;
            }
            if (!(RANK('isRunning', [], false) && RANK('isJoined', [], false))) {
                if (this._rank_collector_valid()) this._rank_collector.hide_and_reset();
                return;
            }
            if (!this._rank_collector_valid()) {
                this._rank_collector = this.create_child('rank_collector_cell', {}, RankCollectorCell);
                if (!this._rank_collector) return;
                var cn = this._rank_collector.node;
                var board_intro = this._board_intro_node();
                if (board_intro) sc(board_intro, 'set_auto_trigger', [false]);
                reparent(cn, real(this._rank_collector_anchor));
                if (board_intro) sc(board_intro, 'set_auto_trigger', [true]);
                cn.setPos(0, 0);
                this._rank_collector.set_collect_icon_above_z(RANK_COLLECTOR_ICON_Z);
                this._rank_collector.set_golden_fish(is_gf);
            }
            this._rank_collector.hide_and_reset();
            this._reset_flight_trails();
        },
        /** :623-654 — ống cá nằm giữa đáy thanh luật và mép trên bàn (không thấp hơn mép bàn - khe tối thiểu). */
        _align_rank_collector_y: function () {
            if (!this._rank_collector_anchor || !this._board_adapt_holder || !this._board_view) return;
            var rule_bar = this.node.find('Root/VBoxContainer/RuleBar');
            var holder = real(this._board_adapt_holder), vbox = holder.gParent;
            if (!rule_bar || !vbox) return;
            rule_bar = real(rule_bar);
            var pill_h = this._rank_collector_anchor_base_bottom - this._rank_collector_anchor_base_top;
            var separation = num(vbox.P['theme_override_constants/separation'], MDLayout.TH.boxSep);
            var rule_bottom = rule_bar.gy + rule_bar.gh;
            var rule_inner = rule_bar.find('Control'), rules_bg = rule_bar.find('Control/RulesBg');
            if (rule_inner && rules_bg) {
                rule_inner = real(rule_inner);
                rules_bg = real(rules_bg);
                rule_bottom = rule_bar.gy + rule_inner.gy + rules_bg.gy + rules_bg.gh;
            }
            var board_container_top = holder.gy + holder.gh + separation;
            var board_inset = real(this._board_view).gy;
            var gap_h = board_container_top - rule_bottom;
            var centered_top = (board_inset - gap_h - pill_h) * 0.5;
            var lowest_top = board_inset - RANK_COLLECTOR_MIN_BOARD_GAP - pill_h;
            var top = Math.min(centered_top, lowest_top);
            this._rank_collector_anchor.setProp('offset_top', top);
            this._rank_collector_anchor.setProp('offset_bottom', top + pill_h);
        },
        // :659-661
        _on_board_container_resized: function () {
            BP._on_board_container_resized.call(this);
            var self = this;
            MDUI.after(0, function () { self._align_rank_collector_y(); });          // call_deferred
        },
        /** $Root as BoardContainerCell_01 (null nếu script không phải BoardContainerCell_01). */
        _board_intro_node: function () {
            var root = this.node.find('Root');
            var o = root ? so(root) : null;
            return o && typeof o.set_auto_trigger === 'function' && typeof o.play === 'function' ? root : null;
        },

        // ------------------------------------------------------------------ cá bay vào ống (:669-1128)
        /** :669-685 — await -> done(bool). */
        _play_rank_collect_flight: function (done) {
            if (this._md_replay) { done(false); return; }                                   // PANDOKU: chơi lại không bay cá rank
            if (this._is_settle_page_flight_active()) { done(false); return; }
            if (!RANK('isJoined', [], false)) { done(false); return; }
            var st = int(RANK('getStateId', [], RankState.NOT_OPENED));
            if (st !== RankState.OPEN_JOINED && st !== RankState.SETTLING) { done(false); return; }
            if (!RANK('didLastWinScore', [], false)) { done(false); return; }
            if (!this._rank_collector_valid()) { done(false); return; }
            this._play_rank_flight_fish(done);
        },
        /** :693-723 — mỗi cá mạng còn lại bay một vệt (lệch nhau rank_fish_fly_interval), xong thì chạy số. done(bool). */
        _play_rank_flight_fish: function (done) {
            if (isGolden(this._level_kind)) { this._play_golden_fish_split_flight(done); return; }
            var self = this, slots = sc(this._life_bar, 'slots', [], []) || [], fish = [], k;
            for (var i = 0; i < Math.min(this._lives, slots.length); i++) {
                var slot = slots[i];
                if (slot && valid(slot)) fish.push({ slot: slot, from: gcenter(slot) });
            }
            if (!fish.length) { done(false); return; }
            this._center_relay_fish_count = fish.length;
            for (k = 0; k < fish.length; k++) {
                (function (f, k) {
                    var launch_at = self.rank_fish_fly_start + self.rank_fish_fly_interval * k;
                    if (self._should_play_collect_before_trail_active()) {
                        MDUI.after(Math.max(0.0, launch_at - self.rank_fish_collect_lead), function () { self._on_fish_collect_anim(f.slot); });
                    }
                    MDUI.after(launch_at, function () { self._on_fish_flight_launch(f.slot, f.from, k); });
                })(fish[k], k);
            }
            var per_fish_dur = this.rank_fish_fly_dur;
            if (this._is_center_relay_flight_active()) {
                per_fish_dur = this.rank_center_relay_to_center_dur + this.rank_center_relay_hold + this.rank_fish_fly_dur;
            }
            var total = this.rank_fish_fly_start + this.rank_fish_fly_interval * Math.max(0, fish.length - 1) + per_fish_dur;
            MDUI.after(total, function () {
                if (self._rank_collector_valid()) self._rank_collector.settle_count_to_actual();
                done(true);
            });
        },
        /** :745-812 — cá vàng: một con bay từ ô mạng ra giữa rồi tách 5 cá (GOLDEN_FISH_COLLECT_RATIO) bay vào ống. done(bool). */
        _play_golden_fish_split_flight: function (done) {
            var self = this, gf = this._golden_fish_fly;
            if (!gf || !valid(gf)) { done(false); return; }
            var an = gf.find('AnimationPlayer');
            if (!an || !hasAnim(an, GF_FLY_ANIM)) {
                log('GamePage: GoldenFish_Fly thieu animation ' + GF_FLY_ANIM);
                done(false);
                return;
            }
            MDUI.after(this.rank_fish_fly_start, function () {
                if (!self.is_showing()) { done(false); return; }
                sc(self._life_bar, 'mark_slot_lost_for_flight', [sc(self._life_bar, 'slot_at', [0], null), true]);
                gf.setProp('visible', true);
                self._start_golden_fish_fly_move();
                anim(an).play(GF_FLY_ANIM);
                MDUI.after(self.golden_fish_split_collect_at, function () {
                    if (!self.is_showing() || !self._rank_collector_valid()) { self._reset_golden_fish_fly(); done(false); return; }
                    var plans = [], i;
                    for (i = 0; i < GOLDEN_FISH_COLLECT_RATIO; i++) {
                        var f = gf.find('Fish' + (i + 1));
                        if (!f || !valid(f)) continue;
                        var delay = i < GF_SPLIT_FADE_START.length ? Math.max(0.0, GF_SPLIT_FADE_START[i] - self.golden_fish_split_collect_at) : 0.0;
                        var bez_y = (i === 0 || i === 4) ? RANK_FISH_DIP_BEZIER_Y : RANK_FISH_BEZIER_Y;
                        plans.push({ from: gcenter(f), delay: delay, bez_y: bez_y });
                    }
                    plans.sort(function (a, b) { return a.delay - b.delay; });
                    for (var order = 0; order < plans.length; order++) {
                        (function (p, order) {
                            MDUI.after(p.delay, function () { self._on_fish_flight_launch(null, p.from, order, p.bez_y); });
                        })(plans[order], order);
                    }
                    var launched = plans.length;
                    var last_delay = plans.length ? plans[plans.length - 1].delay : 0.0;
                    if (launched === 0) {
                        log('GamePage: GoldenFish_Fly khong thay Fish1~' + GOLDEN_FISH_COLLECT_RATIO);
                        self._reset_golden_fish_fly();
                        done(false);
                        return;
                    }
                    var fly_done = last_delay + self.rank_fish_fly_dur;
                    var anim_left = Math.max(0.0, anim(an).length(GF_FLY_ANIM) - self.golden_fish_split_collect_at);
                    MDUI.after(Math.max(fly_done, anim_left), function () { self._reset_golden_fish_fly(); done(true); });
                });
            });
        },
        /** :824-859 — cá vàng: từ ô mạng 0 bay tới giữa trang (x nảy +45 trong 0,1 s rồi tới đích, y một nhịp 0,4 s). */
        _start_golden_fish_fly_move: function () {
            var gf = real(this._golden_fish_fly);
            var img = gf.find('Root/GlodenFishImg');
            var holder = gf.gParent;
            var heart_slot = sc(this._life_bar, 'slot_at', [0], null);
            if (!img || !holder || !heart_slot || !valid(heart_slot)) return;
            if (!this._gf_home_cached) {
                this._gf_home_pos = [gf.gx, gf.gy];
                this._gf_home_cached = true;
            }
            gf.setPos(this._gf_home_pos[0], this._gf_home_pos[1]);
            var rest = toLocal(holder, gcenter(img));
            var start = toLocal(holder, gcenter(heart_slot));
            var end = toLocal(holder, gcenter(this.node));
            var start_pos = [this._gf_home_pos[0] + (start[0] - rest[0]), this._gf_home_pos[1] + (start[1] - rest[1])];
            var end_pos = [this._gf_home_pos[0] + (end[0] - rest[0]), this._gf_home_pos[1] + (end[1] - rest[1])];
            gf.setPos(start_pos[0], start_pos[1]);
            var trail = gf.find('Root/ScoreTrail');
            if (trail && live(trail)) scLive(trail, 'clear_trail');
            this._kill_golden_fish_fly_tweens();
            var T = MDTween.TRANS, E = MDTween.EASE;
            this._gf_fly_tw_x = MDTween.create(this.node);
            this._gf_fly_tw_x.tweenProperty(gf, 'position:x', start_pos[0] + GF_FLY_BUMP_X, GF_FLY_BUMP_SEC).setTrans(T.CUBIC).setEase(E.IN_OUT);
            this._gf_fly_tw_x.tweenProperty(gf, 'position:x', end_pos[0], GF_FLY_TOTAL_SEC - GF_FLY_BUMP_SEC).setTrans(T.CUBIC).setEase(E.IN_OUT);
            this._gf_fly_tw_y = MDTween.create(this.node);
            this._gf_fly_tw_y.tweenProperty(gf, 'position:y', end_pos[1], GF_FLY_TOTAL_SEC).setTrans(T.CUBIC).setEase(E.IN_OUT);
        },
        _kill_golden_fish_fly_tweens: function () {                                  // :862-867
            var list = [this._gf_fly_tw_x, this._gf_fly_tw_y];
            for (var i = 0; i < list.length; i++) if (list[i] && list[i].isValid()) list[i].kill();
            this._gf_fly_tw_x = null;
            this._gf_fly_tw_y = null;
        },
        /** :872-889 — về chỗ cũ, xoá vệt, RESET, ẩn. Chỗ giữ lười chưa dựng = vẫn nguyên trạng thái scene -> bỏ qua. */
        _reset_golden_fish_fly: function () {
            var gf = live(this._golden_fish_fly);
            if (!gf || gf._gdead) return;
            var an = gf.find('AnimationPlayer');
            this._kill_golden_fish_fly_tweens();
            if (this._gf_home_cached) gf.setPos(this._gf_home_pos[0], this._gf_home_pos[1]);
            var trail = gf.find('Root/ScoreTrail');
            if (trail && live(trail)) scLive(trail, 'clear_trail');
            if (an) {
                var ap = anim(an);
                ap.stop();
                if (ap.has('RESET')) ap.play('RESET');           // MDAnim.play áp ngay (= advance(0))
            }
            gf.setProp('visible', false);
        },
        /** :897-901 */
        _on_fish_collect_anim: function (slot) {
            if (!this.is_showing()) return;
            var o = slot && valid(slot) ? so(slot) : null;
            if (o && typeof o.play_collect === 'function') o.play_collect();            // slot is LifeSlot
        },
        /** :906-935 — tiếng cá theo thứ tự, ô mạng tắt (không giữ cá), vệt bay vào ống. */
        _on_fish_flight_launch: function (slot, from, order, bez_y) {
            if (order === undefined) order = 0;
            if (bez_y === undefined) bez_y = RANK_FISH_BEZIER_Y;
            if (!this.is_showing() || !this._rank_collector_valid()) return;
            var fish_kinds = ['RANK_FISH_COLLECT_1', 'RANK_FISH_COLLECT_2', 'RANK_FISH_COLLECT_3'];
            snd(fish_kinds[clampi(order, 0, fish_kinds.length - 1)]);
            if (!this._should_keep_life_fish_active()) sc(this._life_bar, 'mark_slot_lost_for_flight', [slot, true]);
            if (this._is_center_relay_flight_active()) this._play_center_relay(from, order);
            else this._spawn_flight_trail(from, this._rank_collector.get_collect_target_global(), this.rank_fish_fly_dur, RANK_FISH_BEZIER_X, bez_y);
        },
        /**
         * :945-1040 — AB leaderboard_collection_levelwin: chỉ nhánh control (0: is_center_relay_flight false — chỉ nhóm 2 / 4
         * gọi tới đây, scene fish_fly + đường bay chữ V chưa port) -> vệt thường.
         */
        _play_center_relay: function (from, index) {
            logOnce('MDGamePage: _play_center_relay (AB leaderboard_collection_levelwin 2/4) chua port -> vet thuong');
            if (!this._rank_collector_valid()) return;
            this._spawn_flight_trail(from, this._rank_collector.get_collect_target_global(), this.rank_fish_fly_dur,
                RANK_FISH_BEZIER_X, RANK_FISH_BEZIER_Y);
        },
        /**
         * :1049-1088 — vệt sáng effect_score_trail trong ống cá: đầu vệt (FlyTarget mang các hạt) đi theo bezier riêng x / y.
         * Sửa lỗi gốc :1062-1065: global_position của FlyTarget gán TRƯỚC add_child (= position trong trail, mà trail nằm
         * trong ống cá chứ không ở gốc canvas) -> khung đầu hạt sinh lệch chỗ; ở đây gắn rồi mới đặt.
         */
        _spawn_flight_trail: function (from, to, dur, bez_x, bez_y) {
            if (!this._rank_collector_valid()) return;
            var trail = MDLayout.instance('effect_score_trail', this._rank_collector.node);
            if (!trail) return;
            trail.setZ(isGolden(this._level_kind) ? GF_FLIGHT_TRAIL_Z : RANK_FLIGHT_TRAIL_Z);
            var sprite = trail.find('ScoreTrail');
            if (!sprite) { freeNode(trail); return; }
            sprite = real(sprite);
            MDLayout.setGlobalPos(sprite, from);
            var fly_target = new MDLayout.Node({ n: 'FlyTarget', t: 'Node2D', p: {} }, { R: [] }, null);
            trail.gAdd(fly_target);
            fly_target._applyXf();
            fly_target.applyZ();
            MDLayout.setGlobalPos(fly_target, from);
            if (sprite.sobj) { sprite.sobj.target_path = '../FlyTarget'; sprite.sobj.use_self_when_no_target = false; }
            var kids = sprite.gChildren.slice(), i;
            for (i = 0; i < kids.length; i++) {
                if (kids[i].gType !== 'CPUParticles2D') continue;
                var p = real(kids[i]);
                reparent(p, fly_target);
                p._applyXf();
                p.setProp('visible', true);
                p.setProp('emitting', true);
            }
            this._rank_flight_trails.push(trail);
            var self = this, tw = MDTween.create(trail);
            tw.tweenMethod(function (t) {
                if (fly_target._gdead || sprite._gdead) return;
                var ex = cubicBezierEase(t, bez_x[0], bez_x[1], bez_x[2], bez_x[3]);
                var ey = cubicBezierEase(t, bez_y[0], bez_y[1], bez_y[2], bez_y[3]);
                MDLayout.setGlobalPos(fly_target, [lerpf(from[0], to[0], ex), lerpf(from[1], to[1], ey)]);
                if (sprite.sobj && typeof sprite.sobj.notify_target_moved === 'function') sprite.sobj.notify_target_moved();
            }, 0.0, 1.0, dur);
            tw.tweenCallback(function () { self._on_flight_arrived(trail); });
        },
        /** :1093-1102 */
        _on_flight_arrived: function (trail) {
            if (this._rank_collector_valid()) this._rank_collector.on_item_collected();
            if (!valid(trail)) return;
            this._set_trail_emitting(trail, false);
            var self = this, linger = MDTween.create(trail);
            linger.tweenInterval(this.rank_fly_trail_fade);
            linger.tweenCallback(function () { self._free_flight_trail(trail); });
        },
        _free_flight_trail: function (trail) {                                       // :1105-1108
            var i = this._rank_flight_trails.indexOf(trail);
            if (i >= 0) this._rank_flight_trails.splice(i, 1);
            if (valid(trail)) freeNode(trail);
        },
        _set_trail_emitting: function (trail, on) {                                   // :1111-1115
            var list = trail.findAllByType('CPUParticles2D');
            for (var i = 0; i < list.length; i++) list[i].setProp('emitting', !!on);
        },
        _reset_flight_trails: function () {                                           // :1119-1128
            var i;
            for (i = 0; i < this._rank_flight_trails.length; i++) if (valid(this._rank_flight_trails[i])) freeNode(this._rank_flight_trails[i]);
            this._rank_flight_trails = [];
            for (i = 0; i < this._center_relay_fish_nodes.length; i++) if (valid(this._center_relay_fish_nodes[i])) freeNode(this._center_relay_fish_nodes[i]);
            this._center_relay_fish_nodes = [];
        },


        // ------------------------------------------------------------------ on_show (:1131-1694)
        /**
         * Gốc gọi lại chính on_show khi phục hồi snapshot (:2297, :2428) hoặc vào retry giữ sẵn (:1302): ở đây chọn đề MỘT
         * lần trước (_md_pick = MDSelect + MDState.apply_select_result) rồi chạy thân với params của lượt trong cùng (ep) —
         * trạng thái cuối như gốc. await get_tree().process_frame (:1502, :1684) -> khung sau, kèm mã lượt: lượt cũ bị
         * on_show / on_hide mới thay thì dừng (SỬA LỖI: coroutine gốc vẫn chạy tiếp -> dựng bàn / intro / interstitial /
         * banner hai lần, hoặc lúc trang đã ẩn).
         */
        on_show: function (params) {
            params = params || {};
            this._md_show_token += 1;
            var token = this._md_show_token, self = this, i;
            // SỬA LỖI GỐC: game_page.gd chỉ khoá nút ở :1614, SAU await process_frame (:1502). Trong khung chờ đó nút
            // công cụ đã chạm được mà bàn chưa dựng (lần đầu bàn rỗng, lượt sau còn bàn màn trước). Máy chậm chạm lọt
            // vào là Hint đọc bàn rỗng với cỡ đề mới -> MDHint.findMarkHint "board[r] is undefined" (BlueStacks
            // 20/10, v31). Mọi nút công cụ đã chặn theo cờ này; _md_on_show_frame đặt lại, intro xong mới về false.
            this._entry_anim_playing = true;
            // PANDOKU: lượt chơi lại bật chặn ghi màn thật ở MDState TRƯỚC khi chọn đề (lượt thường tắt trước apply_select_result)
            this._md_replay = !!dget(params, 'replay', false);
            GS('set_replay_active', [this._md_replay]);
            var pick = this._md_pick(params), ep = pick.ep;
            this._md_res = pick.res;
            this._reset_game_barrages();
            TRK('set_active_game_type', ['normal']);
            scLive(this._life_bar, 'restore_hidden_slots');
            scLive(this._life_bar_mul, 'restore_hidden_slots');
            // ABTestManager.dye_at_game_start* (:1146, :1172, :1208): nhuộm nhóm A/B — MDAB đóng băng, bỏ
            BP.on_show.call(this, ep);
            this._return_bank_btn.setProp('visible', !!dget(ep, 'from_bank_browser', false));
            if (this._active_toast != null) sc(this._active_toast, 'hide_toast');
            this._is_endgame_restore_session = !!dget(ep, 'endgame_restore', false);
            this._cat_progress_rotate_override = int(dget(ep, 'restore_cat_progress_rotate', -1));
            this._level_value_num = -1;
            this._is_direct_open_session = !!dget(ep, 'from_direct_open', false);
            this._is_from_tutorial = !!dget(ep, 'from_tutorial', false);
            // GoldenFishGate.resolve_kind + restore_kind (:1182-1196), daily first easy (:1223-1275): MDSelect đã tính
            this._level_kind = pick.res && pick.res.kind ? int(pick.res.kind) : LevelKind.MAIN;
            this._toast_first_try_hint = pick.first_try;                                   // :1306-1313
            this._board_view.setProp('visible', false);
            this._md_panda_frame_visible(false);                                            // PANDOKU
            this._stat_status = String(dget(ep, '_tracker_status', GameStatus.NEW));       // :1320-1323
            if (this._stat_status === GameStatus.NEW) TRK('new_game_id', ['normal']);   // đã gồm increment_session_game_count
            this._stat_start_ms = _ticks();
            // CheatBus.command_issued (:1325-1326): cheat — bỏ
            this._pre_cat_pend_snapshot = {};                 // GameState.consume_pre_cat_pending: MDSelect tự tiêu
            var entry_mode = this._resolve_entry_mode(ep);
            var handler = this[this._entry_handlers[entry_mode]];
            var setup_ok = typeof handler === 'function' ? handler.call(this, ep) : false;
            if (setup_ok !== true) {
                // :1336-1341 (gốc chỉ kiểm NORMAL; BANK_SP / DEBUG / bank browser không port -> cũng về Home).
                // Ẩn ở khung sau: không hide_ui chính trang giữa MDUI.show của nó.
                log('[GamePage] khong dung duoc de (entry_mode=' + entry_mode + ') -> Home');
                MDUI.after(0, function () {
                    if (token !== self._md_show_token) return;
                    MDUI.show('home');
                    MDUI.hide('game');
                });
                return;
            }
            this._resolve_pre_cat();
            if (this._pre_cat_fx != null) {                                                // :1360-1365
                var fx_cell = this._pre_cat_position;
                if (fx_cell.x < 0 && entry_mode === EntryMode.NORMAL) fx_cell = this._self_prefill_cell();
                this._pre_cat_fx.prepare(int(dget(this._level_config, 'level', 0)), fx_cell, this._is_endgame_restore_session);
            }
            // _log_cat_rank (:1368): log debug — bỏ. Tiêu daily first easy dự phòng (:1373-1375): MDSelect.
            this._strategy_btn.setProp('visible', false);            // not OS.has_feature("rel"): bản phát hành = false
            var nav_enabled = this._nav_total > 1;                                         // :1380-1385
            this._prev_btn.setProp('visible', nav_enabled);
            this._next_btn.setProp('visible', nav_enabled);
            if (nav_enabled) {
                this._prev_btn.setProp('text', '‹');
                this._next_btn.setProp('text', '›');
            }
            // mạng (:1394-1418): health_points_rule {1,end,3} -> 3 mạng; cá vàng 1 mạng
            var golden = isGolden(this._level_kind), life_rule = { lives: 3, inf: false };
            if (!golden) {
                life_rule = ab('health_points_rule', 'lives_for_level', life_rule, int(dget(this._level_config, 'level', 0)),
                    int(dget(this._level_config, 'size', 0))) || life_rule;
            }
            this._lives_inf = !golden && !!life_rule.inf;
            var life_cap = golden ? 1 : int(life_rule.lives);
            this._life_cap = life_cap;
            this._level_config.life_cap = life_cap;
            this._lives = life_cap;
            var use_mul_bar = !golden && (life_cap > 3 || this._lives_inf);
            this._life_bar_progress.setProp('visible', !use_mul_bar);
            this._life_bar_mul.setProp('visible', use_mul_bar);
            this._life_bar = use_mul_bar ? this._life_bar_mul : this._life_bar_progress;
            this._refresh_life_bar_display();
            sc(this._life_bar, 'apply_kind', [golden]);
            if (has(ep, 'restore_lives')) this._lives = clampi(int(ep.restore_lives), 0, life_cap);    // :1425-1426
            this._is_complete = false;
            this._mistake_count = 0;
            this._revive_count = int(dget(ep, 'restore_revive_count', 0));
            if (this._stat_status === GameStatus.RESTART) this._restart_count += 1;           // :1430-1435
            else if (has(ep, 'restore_restart_count')) this._restart_count = int(ep.restore_restart_count);
            else this._restart_count = 0;
            this._wrong_guess_pending = false;
            this._hint_data = {};
            this._last_placed_count = -1;
            this._like_hand_state = {                                                       // :1446-1458
                in_game_sec: 0.0, last_cat_sec: 0.0, triggered_count: int(dget(ep, 'restore_like_hand_triggered_count', 0)),
                clock_paused: false, has_seen_first_cat: false, cat_place_times: {}, missed_cross_triggered_cats: {},
                latest_cat_key: '', manually_x_marked_cells: {}, pending_x_marks_this_gesture: [], hint_marked_x_cells: {}
            };
            var restore_in_game_sec = +dget(ep, 'restore_in_game_sec', 0.0) || 0.0;          // :1462-1466
            if (restore_in_game_sec > 0.0) {
                this._like_hand_state.in_game_sec = restore_in_game_sec;
                this._like_hand_state.last_cat_sec = restore_in_game_sec;
            }
            this._continue_play_sec = +dget(ep, 'restore_continue_play_sec', 0.0) || 0.0;    // :1471-1472
            this._continue_clock_started = !!dget(ep, 'restore_continue_clock_started', false);
            var mc = dget(ep, 'restore_missed_cross_triggered_cats', []) || [];
            for (i = 0; i < mc.length; i++) this._like_hand_state.missed_cross_triggered_cats[mc[i]] = true;
            var xm = dget(ep, 'restore_manually_x_marked_cells', []) || [];
            for (i = 0; i < xm.length; i++) this._like_hand_state.manually_x_marked_cells[xm[i]] = true;
            this._start_gameplay_timing(this._is_game_barrage_supported_entry(entry_mode));
            MDUI.after(0.1, function () {                                                   // :1481-1485
                MDUI.hide('fail');
                MDUI.hide('win');
                MDUI.hide('revive_countdown');
            });
            this._hint_overlay.setProp('visible', false);
            if (this._strategy_overlay != null) this._strategy_overlay.setProp('visible', false);
            this._reset_life_warning();
            scLive(this._golden_fish_tutorial_card, 'reset_card');      // chưa dựng = chưa từng hiện: reset_card không làm gì
            this._reset_golden_fish_fly();
            this._coin_label.setProp('text', String(this._coins));
            this._refresh_life_bar_display();
            this._sync_tools_from_state();
            MDUI.after(0, function () {                                                     // await process_frame (:1502)
                if (token !== self._md_show_token) return;
                self._md_on_show_frame(ep, entry_mode, token);
            });
        },
        /** on_show sau khung đầu (:1505-1688): dựng bàn, prefill / phục hồi, snapshot, combo, ống cá, khoá nút, interstitial. */
        /**
         * PANDOKU (anh 01/11 "hiện bảng trống rồi biến mất"): khung tre ôm bàn (PandaFrame, md_panda) ẩn / hiện cùng BoardView —
         * không thì trong lúc dựng bàn (~0,5 s) khung trống đứng một mình. Hiện lại thì mờ dần cùng khung bàn của intro.
         */
        _md_panda_frame_visible: function (on) {
            var f = this.node.find('Root/VBoxContainer/BoardContainer/PandaFrame');
            if (!f) return;
            f.setProp('visible', !!on);
            var bi = this._board_intro_node();
            if (bi) sc(bi, 'set_extra_fade_nodes', [[f]]);                                // intro play() trước khi hiện
        },
        _md_on_show_frame: function (ep, entry_mode, token) {
            var self = this, bvo = so(this._board_view);
            this._relayout_board();
            this._apply_top_gap_for_short_screen();
            var sz = int(this._level_config.size);
            setMouseFilter(this._board_view, 0);                                           // MOUSE_FILTER_STOP
            this._disconnect_combo_signal();
            var pat_regions = dget(this._level_config, 'patternRegions', []) || [];
            var sp_regions = dget(this._level_config, 'spRegion', []) || [];
            var board_intro_setup = this._board_intro_node();
            this._entry_sp_region_ids = [];
            if (board_intro_setup) sc(board_intro_setup, 'set_auto_trigger', [false]);    // setup không tự kích intro
            this._apply_in_game_costume();
            bvo.setup(sz, this._puzzle.regions, this._compute_color_map_for_current(sz), pat_regions, true);
            bvo.set_solution(this._puzzle_sol_1d());
            if (this._pre_cat_fx != null && this._pre_cat_fx.is_pending()) bvo.set_region_dim_enabled(false);
            else this._apply_cat_found_grid_dim();
            if (board_intro_setup) {                                                        // :1545-1565
                var use_special_intro = sp_regions.length > 0;
                if (use_special_intro && ab('normal_level', 'is_lk_mod_freq_boost_active', false)) {
                    var bank_src = String(dget(this._level_config, 'bank_source_main', dget(this._level_config, 'bank_source', '')));
                    if (bank_src === 'lk_mod') use_special_intro = false;
                }
                this._entry_sp_region_ids = use_special_intro ? sp_regions.slice() : [];
                sc(board_intro_setup, 'configure_special_regions', [this._puzzle.regions, this._entry_sp_region_ids]);
                sc(board_intro_setup, 'set_auto_trigger', [true]);
            }
            this._prefill_hints();
            this._restore_partial_board();
            this._seed_like_hand_first_cat_from_board();
            this._seed_full_mark_fired_units_from_board();
            this._setup_endgame_persist_for_normal_entry(ep);
            if (this._combo_feedback_view == null) this._combo_feedback_view = this.node.find('Root/VBoxContainer/ComboFeedback');
            if (this._combo_feedback_view != null) {                                        // :1585-1593
                var cf = this._combo_feedback_view;
                sc(cf, 'reset', [this._score_model.score]);
                sc(cf, 'set_golden_fish', [isGolden(this._level_kind)]);
                sc(cf, 'set_level_value', [this._level_value_num]);
                sc(cf, 'set_super_hard', [this._is_super_hard_level]);
                sc(cf, 'set_hard', [this._is_hard_level]);
            }
            this._connect_combo_signal();
            this._update_remaining(true);
            RANK('onLevelStart');                                                           // notify_level_start (:1602)
            this._update_rank_collector();
            this._cancel_pattern_sweep_effect();
            this._entry_anim_playing = true;
            this._board_view.setProp('visible', false);
            this._md_panda_frame_visible(false);                                            // PANDOKU
            setMouseFilter(this._board_view, 2);                                           // MOUSE_FILTER_IGNORE
            this._lock_entry_buttons();
            this._disconnect_entry_animation_callbacks(this._board_intro_node());
            var ap = anim(this._anim_player);
            if (ap && ap.isPlaying()) ap.stop();
            this._reset_idle_hint();
            this._idle_hint_round_count = 0;
            // dye_at_game_start_normal_10/11/21, NormalLevelGroupTag, Tracker.track_game_start (:1631-1661): bỏ
            var ad_pos = AdPos.NORMAL_START;                                                // :1670-1674
            if (this._stat_status === GameStatus.RESTART) ad_pos = AdPos.NORMAL_RESTART;
            else if (this._stat_status === GameStatus.CONTINUE) ad_pos = AdPos.NORMAL_CONTINUE;
            this._eval_start_interstitial(ep, ad_pos, false, function (inter_elig) {
                if (token !== self._md_show_token) return;
                var bip = self._board_intro_node();
                if (bip) sc(bip, 'set_process', [false]);                                   // :1680-1683
                var vb = self.node.find('Root/VBoxContainer');
                if (vb && live(vb)) MDLayout.queueSort(live(vb));                           // queue_sort()
                MDUI.after(0, function () {                                                 // await process_frame (:1684)
                    if (token !== self._md_show_token) return;
                    self._schedule_entry_animation_after_interstitial(ad_pos, inter_elig);
                    self._show_banner_if_eligible('game');
                });
            });
        },

        // ------------------------------------------------------------------ chọn đề (port: MDSelect)
        /**
         * -> {res, ep, first_try}. res = kết quả MDSelect đã qua MDState.apply_select_result (auto_won: phần GameState của
         * on_level_won + on_golden_fish_settled; clear_snapshot). ep = params của lượt on_show trong cùng của gốc:
         *  - params._md_res (chơi lại trong màn, MDState.restart_level): bank_params của kết quả + khoá còn lại của params;
         *  - bank_mode (retry từ trang thua / hết giờ đếm ngược): MDSelect.retryLevel(retry_level) — gốc dùng thẳng
         *    params (cũng là GameState.get_retry_puzzle(lv)); không retry_level = bank browser (không port) -> 'fail';
         *  - còn lại: MDSelect.startLevel(level_index, snapshot): 'restore' -> restore_params (:2357-2426), 'retry' giữ sẵn
         *    -> bản sao retry + CONTINUE (:1295-1301), auto_won -> params + level_index mới + NEW (:2294-2296).
         * first_try = _toast_first_try_hint (:1307-1313): lượt NORMAL dựng đề mới (đi tới đó thì retry của màn luôn rỗng).
         */
        _md_pick: function (params) {
            var out = { res: null, ep: dup(params), first_try: false }, k;
            var given = dget(params, '_md_res', null);
            if (given) {
                out.res = given;
                out.ep = dup(given.config ? dget(given.config, 'bank_params', {}) : {});
                for (k in params) if (has(params, k) && k !== '_md_res') out.ep[k] = params[k];
                return out;
            }
            var S = SEL();
            if (!S) { logOnce('MDGamePage: thieu MDSelect'); return out; }
            if (dget(params, 'replay', false)) {                     // PANDOKU: chơi lại màn đã qua — không snapshot / retry
                var rlv = int(dget(params, 'replay_level', dget(params, 'level_index', dget(params, 'retry_level', 0))));
                out.res = typeof S.replayLevel === 'function' ? S.replayLevel(rlv) : { mode: 'fail', config: null, auto_won: [] };
                if (!out.res || out.res.mode === 'fail' || !out.res.config) return out;
                out.ep = dup(dget(out.res.config, 'bank_params', {}));
                if (has(params, '_tracker_status')) out.ep._tracker_status = params._tracker_status;
                return out;
            }
            if (has(params, 'debug_config') || has(params, 'debug_prebuilt')) {
                logOnce('MDGamePage: loi vao debug_config / debug_prebuilt khong port');
                out.res = { mode: 'fail', config: null, auto_won: [] };
                return out;
            }
            var snap = GS('get_endgame_snapshot', [], {}) || {};
            var res;
            if (dget(params, 'bank_mode', false)) {
                var rl = int(dget(params, 'retry_level', 0));
                if (rl <= 0) {
                    logOnce('MDGamePage: bank browser (retry_level 0) khong port');
                    out.res = { mode: 'fail', config: null, auto_won: [] };
                    return out;
                }
                res = S.retryLevel(rl, snap);
            } else {
                res = S.startLevel(Math.max(1, int(dget(params, 'level_index', 1))), snap);
            }
            res = GS('apply_select_result', [res], res) || res;
            out.res = res;
            var aw = res && res.auto_won ? res.auto_won : [], i;   // biến thể toast của màn tự thắng: MDState đã xoá
            if (!res || res.mode === 'fail' || dget(params, 'bank_mode', false)) return out;
            if (res.mode === 'restore') {
                out.ep = this._md_restore_params(dget(res.config, 'bank_params', {}), snap, params);
            } else if (res.mode === 'retry') {
                out.ep = dup(dget(res.config, 'bank_params', {}));
                out.ep._tracker_status = GameStatus.CONTINUE;
                out.ep.from_direct_open = !!dget(params, 'from_direct_open', false);
                out.ep.from_tutorial = !!dget(params, 'from_tutorial', false);
            } else {
                if (aw.length) {
                    out.ep.level_index = int(dget(res.config, 'level', 0));
                    out.ep._tracker_status = GameStatus.NEW;
                }
                out.first_try = int(dget(out.ep, 'level_index', 0)) > 0;
            }
            return out;
        },
        /** restore_params của _try_consume_endgame_snapshot (:2357-2426): phần chọn đề (MDSelect) + phần UI của snapshot. */
        _md_restore_params: function (bank_params, snap, params) {
            var rp = dup(bank_params);
            var se_alt = dget(snap, 'se_enabled', false) ? dget(snap, 'se_score', 0) : dget(snap, 'combo_score', 0);
            rp.restore_score = int(dget(snap, 'score', se_alt));
            rp.restore_combo = int(dget(snap, 'combo', dget(snap, 'combo_count', 0)));
            rp.restore_max_combo = int(dget(snap, 'max_combo', dget(snap, 'combo_count', 0)));
            rp.restore_se_count = int(dget(snap, 'se_count', 0));
            rp.restore_se_last_step = int(dget(snap, 'se_last_step', -1));
            rp.restore_cat_streak = int(dget(snap, 'cat_streak', 0));
            rp.restore_cross_at_first_cat = int(dget(snap, 'cross_at_first_cat', -1));
            rp.restore_restart_count = int(dget(snap, 'restart_count', 0));
            rp.restore_revive_count = int(dget(snap, 'revive_count', 0));
            rp.restore_in_game_sec = +dget(snap, 'in_game_sec', 0.0) || 0.0;
            rp.restore_continue_play_sec = +dget(snap, 'continue_play_sec', 0.0) || 0.0;
            rp.restore_continue_clock_started = !!dget(snap, 'continue_clock_started', false);
            rp.restore_operable_sec = +dget(snap, 'operable_sec', 0.0) || 0.0;
            rp.restore_cat_toast = dget(snap, 'cat_toast', {});
            rp.restore_cat_progress_rotate = int(dget(snap, 'cat_progress_rotate_start', -1));
            rp.restore_like_hand_triggered_count = int(dget(snap, 'like_hand_triggered_count', 0));
            rp.restore_missed_cross_triggered_cats = dget(snap, 'missed_cross_triggered_cats', []);
            rp.restore_manually_x_marked_cells = dget(snap, 'manually_x_marked_cells', []);
            rp._tracker_status = GameStatus.CONTINUE;
            rp.from_direct_open = !!dget(params, 'from_direct_open', false);
            rp.from_tutorial = !!dget(params, 'from_tutorial', false);
            return rp;
        },
        /** Áp kết quả MDSelect của lượt này vào trang (_level_config / _puzzle / _strategy_steps). */
        _md_apply_res: function () {
            var res = this._md_res;
            if (!res || res.mode === 'fail' || !res.config || !res.puzzle) return false;
            this._level_config = res.config;
            this._puzzle = res.puzzle;
            var steps = res.strategy_steps || [0, 0, 0, 0, 0];
            this._strategy_steps = [];
            for (var i = 0; i < 5; i++) this._strategy_steps.push(int(steps[i]));
            return true;
        },
        /** :1703-1784 — trả true khi có đề (gốc không trả gì; on_show ở đây kiểm cả BANK). */
        _setup_entry_bank: function (params) {
            if (!this._md_apply_res()) return false;
            var retry_lv = int(dget(this._level_config, 'level', 0));
            if (retry_lv > 0) this._apply_difficulty_level_text(retry_lv);
            else {
                this._is_hard_level = false;
                this._is_super_hard_level = false;
                var bsz = int(dget(params, 'bank_size', 0));
                this._set_level_text(bsz + '×' + bsz + '  R' + int(dget(params, 'bank_rank', 0)) + '  #' +
                    int(dget(params, 'bank_index', 0)));
                this._set_hard_fire_visible(false);
            }
            this._nav_index = int(dget(params, 'bank_index', 1));
            this._nav_total = int(dget(params, 'bank_total', 1));
            return true;
        },
        /** :1786-1863 — SP trong bank browser (công cụ nội bộ): không port. */
        _setup_entry_bank_sp: function (params) {
            logOnce('MDGamePage: _setup_entry_bank_sp khong port');
            return false;
        },
        /** :1885-1904 — LevelGeneratorEditor không có trong bản phát hành (gốc cũng push_error). */
        _setup_entry_debug_config: function (params) {
            logOnce('MDGamePage: _setup_entry_debug_config khong port');
            return false;
        },
        /** :1906-1920 — chỉ cheat dùng. */
        _setup_entry_debug_prebuilt: function (params) {
            logOnce('MDGamePage: _setup_entry_debug_prebuilt khong port');
            return false;
        },
        /** :1941-2068 — đề đã chọn (MDSelect._setupEntryNormal); ở đây chữ màn + nav. false -> về Home (:1336-1341). */
        _setup_entry_normal: function (params) {
            if (!this._md_apply_res()) return false;
            var level_index = int(dget(this._level_config, 'level', Math.max(1, int(dget(params, 'level_index', 1)))));
            // PuzzleSessionTracker / RecentLevelDebugTracker / log DailyFirstEasy (:2040-2061): bỏ
            this._apply_difficulty_level_text(level_index);
            this._nav_index = level_index;
            this._nav_total = 0;
            return true;
        },
        /** :4161-4311 — PreCatDecider chạy trong MDSelect (đã nối mèo pre-cat vào prefill_positions); ở đây nhận kết quả. */
        _resolve_pre_cat: function () {
            var res = this._md_res;
            this._pre_type = res ? String(dget(res, 'pre_type', PRE_TYPE_NONE)) : PRE_TYPE_NONE;
            var p = res ? dget(res, 'pre_cat_position', null) : null;
            this._pre_cat_position = p ? { x: int(p.x), y: int(p.y) } : noCell();
        },
        /** :4342-4351 — prefill_positions bỏ ô mèo pre-cat (MDSelect.restartLevel tự làm; ở đây cho đường dự phòng). */
        _prefill_positions_without_pre_cat: function () {
            var src = dget(this._level_config, 'prefill_positions', []) || [], pc = this._pre_cat_position, out = [];
            for (var i = 0; i < src.length; i++) {
                if (pc.x >= 0 && int(src[i][0]) === pc.x && int(src[i][1]) === pc.y) continue;
                out.push(src[i]);
            }
            return out;
        },
        /** :4370-4377 */
        _self_prefill_cell: function () {
            var arr = dget(this._level_config, 'prefill_positions', []) || [];
            if (!arr.length) return noCell();
            var p = arr[0];
            if (p && p.length >= 2) return { x: int(p[0]), y: int(p[1]) };
            return noCell();
        },
        /** :4380-4401 — ô gợi sẵn + mèo pre-cat (biến thể giấu mèo thì chỉ đặt trạng thái). */
        _prefill_hints: function () {
            var positions = dget(this._level_config, 'prefill_positions', []) || [], bvo = so(this._board_view);
            var hide_cell = noCell();
            if (this._pre_cat_fx != null && this._pre_cat_fx.wants_cat_hidden()) hide_cell = this._pre_cat_fx.cat_cell();
            for (var i = 0; i < positions.length; i++) {
                var r = int(positions[i][0]), c = int(positions[i][1]);
                var show_cat = !(r === hide_cell.x && c === hide_cell.y);
                bvo.set_cell_state(r, c, CellState.CAT, false, show_cat, ChangeSource.PREFILL);
            }
        },
        _restore_partial_board: function () {                                              // :4404-4405
            this._restore_partial_board_from(dget(this._level_config, 'restore_state', {}));
        },
        /** :4409-4421 */
        _restore_partial_board_from: function (data) {
            if (isEmpty(data)) return;
            var bvo = so(this._board_view), list, i;
            list = dget(data, 'placed_cats', []) || [];
            for (i = 0; i < list.length; i++) bvo.set_cell_state(int(list[i][0]), int(list[i][1]), CellState.CAT, false, true, ChangeSource.RESTORE);
            list = dget(data, 'marks', []) || [];
            for (i = 0; i < list.length; i++) bvo.set_cell_state(int(list[i][0]), int(list[i][1]), CellState.MARK, false, true, ChangeSource.RESTORE);
            list = dget(data, 'errors', []) || [];
            for (i = 0; i < list.length; i++) {
                var r = int(list[i][0]), c = int(list[i][1]);
                bvo.set_cell_state(r, c, CellState.MARK, false, true, ChangeSource.RESTORE);
                bvo.mark_cell_error(r, c, ChangeSource.RESTORE);
            }
        },
        /** :4426-4438 = MDSelect.colorMapFor (giữ đúng khoá "_bank_transform" của gốc). */
        _compute_color_map_for_current: function (sz) {
            var g = SEL();
            if (g && typeof g.colorMapFor === 'function') return g.colorMapFor(this._level_config, dget(this._puzzle, 'regions', []));
            return this._md_res && this._md_res.color_map ? this._md_res.color_map.slice() : [];
        },

        // ------------------------------------------------------------------ on_hide (:2146-2197)
        /** Đồng bộ như gốc: super.on_hide() không await (phần 2 tự dọn sau 2 khung). */
        on_hide: function () {
            this._md_show_token += 1;            // lượt on_show đang chờ khung dừng lại
            BP.on_hide.call(this);
            this._reset_flight_trails();
            this._cancel_pending_entry_animation_wait();
            this._cancel_late_ad_watch();
            this._disconnect_entry_animation_callbacks(this._board_intro_node());
            this._cancel_pattern_sweep_effect();
            if (this._pre_cat_fx != null) this._pre_cat_fx.cancel();
            var ap = anim(this._anim_player);
            if (ap && ap.isPlaying()) ap.stop();
            if (this._active_toast != null) sc(this._active_toast, 'hide_toast');
            if (this._endgame_persist_timer != null) this._endgame_persist_timer.stop();
            var bvn = real(this._board_view), fp = this._mdBind('_persist_endgame_snapshot');
            if (isConn(bvn, 'cell_state_changed', fp)) {
                this._flush_endgame_snapshot();
                disconnect(bvn, 'cell_state_changed', fp);
            }
            this._reset_life_warning();
            scLive(this._golden_fish_tutorial_card, 'reset_card');
            this._reset_golden_fish_fly();
            if (this._md_replay) GS('set_replay_active', [false]);                         // PANDOKU: hết lượt chơi lại
        },
        /** :2544-2558 — lưu snapshot khi ô đổi (chỉ màn chính / retry, normal_endgame_save bật). */
        _setup_endgame_persist_for_normal_entry: function (params) {
            var bvn = real(this._board_view), fp = this._mdBind('_persist_endgame_snapshot');
            if (isConn(bvn, 'cell_state_changed', fp)) disconnect(bvn, 'cell_state_changed', fp);
            if (this._md_replay) return;                         // PANDOKU: ván chơi lại không lưu (giữ ván dở màn thật)
            if (!ab('normal_endgame_save', 'is_enabled', true)) return;
            var lv_idx = int(dget(params, 'level_index', 0)), retry_lv = int(dget(params, 'retry_level', 0));
            var is_normal_mainline = (lv_idx > 0 || retry_lv > 0) && !has(params, 'debug_config') && !has(params, 'debug_prebuilt');
            if (is_normal_mainline) bvn.on('cell_state_changed', fp);
        },

        // ------------------------------------------------------------------ interstitial -> hoạt cảnh vào màn (:2569-2879)
        /** :2569-2592 */
        _schedule_entry_animation_after_interstitial: function (ad_position, elig) {
            this._entry_anim_schedule_ts = _ticks();
            this._cancel_pending_entry_animation_wait();
            this._cancel_late_ad_watch();
            var effective_elig = elig, self = this;
            if (dget(elig, 'replace_with_subscription', false)) {
                if (this._show_subscription_instead_of_interstitial(ad_position, elig)) {
                    this._pause_entry_anim_for_fullscreen();
                    return;
                }
                effective_elig = this.elig_without_replace_flag(elig);
            }
            var shown = probeImpression(this, function () { return self._try_show_start_interstitial(ad_position, effective_elig); });
            if (!shown) {
                this._start_entry_animation();
                return;
            }
            this._pause_entry_anim_for_fullscreen();
            this._install_entry_anim_ad_wait();
        },
        /** :2597-2601 — Appear đứng ở khung 0 chờ quảng cáo / trang thay thế. */
        _pause_entry_anim_for_fullscreen: function () {
            var ap = anim(this._anim_player);
            ap.play('Appear');
            ap.seek(0.0, true);
            ap.pause();
            this._entry_anim_pending_state = { done: false };
        },
        /** :2614-2630 */
        _install_entry_anim_ad_wait: function () {
            if (this._entry_anim_pending_state == null) this._entry_anim_pending_state = { done: false };
            this._entry_anim_waiting_ad = true;
            var self = this;
            this._entry_anim_ad_error_cb = function (pid, msg) {
                if (pid !== 'interstitial') return;
                self._fire_entry_anim('ad_error');
            };
            adOn(this, 'ad_error_occurred', this._entry_anim_ad_error_cb);
            this._entry_anim_ad_closed_cb = function (pid) {
                if (pid !== 'interstitial') return;
                self._fire_entry_anim('ad_closed');
            };
            adOn(this, 'ad_closed', this._entry_anim_ad_closed_cb);
            this._arm_entry_ad_show_confirm();
        },
        /** :2639-2650 */
        _on_interstitial_subscription_closed: function (ad_position, elig, should_play_interstitial) {
            var self = this;
            var shown = probeImpression(this, function () {
                return BP._on_interstitial_subscription_closed.call(self, ad_position, elig, should_play_interstitial);
            });
            if (shown) this._install_entry_anim_ad_wait();
            else this._entry_anim_await_stack_top = true;
            return shown;
        },
        /** :2654-2659 */
        on_stack_top: function () {
            BP.on_stack_top.call(this);
            if (!this._entry_anim_await_stack_top) return;
            this._entry_anim_await_stack_top = false;
            this._fire_entry_anim('interstitial_sub_closed');
        },
        /** :2667-2683 — một lần mỗi lượt chờ; khung sau mới chạy (trang đã ẩn / lượt mới thì thôi). */
        _fire_entry_anim: function (source) {
            if (this._entry_anim_pending_state == null) return;
            if (dget(this._entry_anim_pending_state, 'done', false)) return;
            this._entry_anim_pending_state.done = true;
            this._cancel_pending_entry_animation_wait();
            var board_intro = this._board_intro_node();
            if (board_intro) sc(board_intro, 'set_process', [false]);
            var vb = this.node.find('Root/VBoxContainer');
            if (vb && live(vb)) MDLayout.queueSort(live(vb));
            var self = this, token = this._md_show_token;
            MDUI.after(0, function () {
                if (token !== self._md_show_token) return;
                self._start_entry_animation();
            });
        },
        /** :2686-2702 */
        _on_application_focus_in: function () {
            BP._on_application_focus_in.call(this);
            if (this._entry_anim_pending_state == null) {
                if (this._late_ad_lock_active) this._release_late_ad_lock('focus_in');
                return;
            }
            if (!this._entry_anim_waiting_ad) {
                log('[Game] focus_in bo qua: luot vao man khong cho quang cao');
                return;
            }
            this._fire_entry_anim('focus_in');
        },
        /** :2708-2720 — ra nền: ghi snapshot ngay (chống mất thời gian ván khi bị tắt). */
        _on_application_focus_out: function () {
            BP._on_application_focus_out.call(this);
            if (this._board_view == null) return;
            if (!isConn(real(this._board_view), 'cell_state_changed', this._mdBind('_persist_endgame_snapshot'))) return;
            if (this._endgame_persist_timer != null) this._endgame_persist_timer.stop();
            this._flush_endgame_snapshot();
            log('[Endgame] focus_out flush snapshot, in_game_sec=' + (+dget(this._like_hand_state, 'in_game_sec', 0.0)).toFixed(1));
        },
        /** :2722-2739 */
        _cancel_pending_entry_animation_wait: function () {
            this._entry_anim_await_stack_top = false;
            this._entry_anim_waiting_ad = false;
            if (this._entry_anim_pending_state != null) {
                this._entry_anim_pending_state.done = true;
                this._entry_anim_pending_state = null;
            }
            if (this._entry_anim_ad_error_cb) {
                adOff(this, 'ad_error_occurred', this._entry_anim_ad_error_cb);
                this._entry_anim_ad_error_cb = null;
            }
            if (this._entry_anim_ad_closed_cb) {
                adOff(this, 'ad_closed', this._entry_anim_ad_closed_cb);
                this._entry_anim_ad_closed_cb = null;
            }
            this._disarm_entry_ad_show_confirm();
        },
        /**
         * :2748-2762 — 2 s không thấy ad impression -> coi như quảng cáo không lên màn. MDAds phát impression NGAY trong
         * try_show_interstitial (trước khi gốc kịp nối) -> probeImpression đã ghi; có rồi thì như callback gốc chạy ngay.
         */
        _arm_entry_ad_show_confirm: function () {
            if (!gcall(ADS(), 'is_ad_impression_signal_available', [], false)) return;
            this._disarm_entry_ad_show_confirm();
            if (this._md_inter_impression_seen) {
                this._md_inter_impression_seen = false;
                return;
            }
            var self = this;
            this._entry_anim_ad_impression_cb = function (data) {
                if (placementOf(data) !== 'interstitial') return;
                self._disarm_entry_ad_show_confirm();
            };
            adOn(this, 'ad_impression_received', this._entry_anim_ad_impression_cb);
            this._entry_anim_show_confirm_timer = this.create_countdown(ENTRY_AD_SHOW_CONFIRM_SEC, function () {
                self._on_entry_ad_show_confirm_timeout();
            });
        },
        /** :2765-2779 */
        _on_entry_ad_show_confirm_timeout: function () {
            this._entry_anim_show_confirm_timer = null;
            if (this._entry_anim_pending_state == null || dget(this._entry_anim_pending_state, 'done', false)) return;
            log('[Inter] ' + ENTRY_AD_SHOW_CONFIRM_SEC + 's khong co ad impression -> chay hoat canh vao man');
            this._fire_entry_anim('no_ad_impression');
            this._arm_late_ad_watch();
        },
        /** :2782-2789 */
        _disarm_entry_ad_show_confirm: function () {
            if (this._entry_anim_ad_impression_cb) {
                adOff(this, 'ad_impression_received', this._entry_anim_ad_impression_cb);
                this._entry_anim_ad_impression_cb = null;
            }
            if (this._entry_anim_show_confirm_timer != null) {
                this.remove_timer(this._entry_anim_show_confirm_timer);
                this._entry_anim_show_confirm_timer = null;
            }
        },
        /** :2797-2807 — quảng cáo lên màn trễ (sau khi đã coi như không có): khoá lại tới khi đóng. */
        _arm_late_ad_watch: function () {
            if (!gcall(ADS(), 'is_ad_impression_signal_available', [], false)) return;
            this._cancel_late_ad_watch();
            var self = this;
            this._late_ad_impression_cb = function (data) {
                if (placementOf(data) !== 'interstitial') return;
                self._on_late_ad_impression();
            };
            adOn(this, 'ad_impression_received', this._late_ad_impression_cb);
        },
        /** :2811-2822 */
        _on_late_ad_impression: function () {
            if (this._late_ad_lock_active) return;
            this._late_ad_lock_active = true;
            log('[Inter] ad impression tre -> khoa tuong tac, cho quang cao dong');
            this._set_late_ad_interaction_locked(true);
            var self = this;
            this._late_ad_closed_cb = function (pid) {
                if (pid !== 'interstitial') return;
                self._release_late_ad_lock('ad_closed');
            };
            adOn(this, 'ad_closed', this._late_ad_closed_cb);
            this._late_ad_lock_timer = this.create_countdown(LATE_AD_LOCK_TIMEOUT_SEC, function () { self._on_late_ad_lock_timeout(); });
        },
        _on_late_ad_lock_timeout: function () {                                         // :2825-2830
            this._late_ad_lock_timer = null;
            this._release_late_ad_lock('timeout');
        },
        _release_late_ad_lock: function (source) {                                      // :2834-2840
            if (!this._late_ad_lock_active) return;
            this._late_ad_lock_active = false;
            log('[Inter] mo khoa tre (source=' + source + ')');
            this._set_late_ad_interaction_locked(false);
            this._cancel_late_ad_watch();
        },
        /** :2847-2861 */
        _cancel_late_ad_watch: function () {
            if (this._late_ad_lock_active) {
                this._late_ad_lock_active = false;
                this._set_late_ad_interaction_locked(false);
            }
            if (this._late_ad_impression_cb) {
                adOff(this, 'ad_impression_received', this._late_ad_impression_cb);
                this._late_ad_impression_cb = null;
            }
            if (this._late_ad_closed_cb) {
                adOff(this, 'ad_closed', this._late_ad_closed_cb);
                this._late_ad_closed_cb = null;
            }
            if (this._late_ad_lock_timer != null) {
                this.remove_timer(this._late_ad_lock_timer);
                this._late_ad_lock_timer = null;
            }
        },
        /** :2870-2878 */
        _set_late_ad_interaction_locked: function (locked) {
            if (this._entry_anim_playing) return;
            if (this._board_view != null) so(this._board_view).set_touch_enabled(!locked);
            if (locked) this._lock_entry_buttons();
            else this._unlock_entry_buttons();
        },

        // ------------------------------------------------------------------ quét hoạ tiết vùng đặc biệt (board_intro 4)
        /** :2881-2895 — overlay MDFx2.BoardPatternSweepOverlay (CanvasLayer con của trang). */
        _prepare_pattern_sweep_effect: function () {
            this._pattern_sweep_prepared = false;
            if (!ab('board_intro', 'is_pattern_sweep', true)) return;
            if (!this._entry_sp_region_ids.length || !(dget(this._puzzle, 'regions', []) || []).length) return;
            if (this._pattern_sweep_overlay == null) {
                if (typeof MDFx2 === 'undefined' || !MDFx2 || typeof MDFx2.newPatternSweepOverlay !== 'function') {
                    logOnce('MDGamePage: thieu MDFx2.newPatternSweepOverlay -> bo hieu ung quet vung dac biet');
                    return;
                }
                this._pattern_sweep_overlay = MDFx2.newPatternSweepOverlay(this.node);
            }
            this._pattern_sweep_prepared = !!sc(this._pattern_sweep_overlay, 'configure',
                [this._board_view, this._puzzle.regions, this._entry_sp_region_ids], false);
        },
        /** :2898-2907 */
        /**
         * PANDOKU lag (05/11): sau hoạt cảnh vào bàn, dựng trước gấu (CellView.prewarm_cat) cho các ô thuộc lời giải còn
         * trống — mỗi ô một lượt, cách MD_PREWARM_CAT_GAP s, dừng khi trang ẩn / đổi đề / xong màn. Người chơi chạm trước
         * thì ô đó đi đường cũ.
         */
        _md_prewarm_solution_cells: function () {
            var pz = this._puzzle, sol = pz && pz.solution, bv = so(this._board_view);
            if (!sol || !bv || typeof bv.get_cell_view !== 'function') return;
            var cells = [], self = this, token = this._md_show_token, r, c;
            for (r = 0; r < sol.length; r++) for (c = 0; c < sol[r].length; c++) if (sol[r][c]) cells.push([r, c, 'prewarm_cat']);
            // PANDOKU lag (06/11): rồi tới nét X của mọi ô (kéo X lần đầu qua ô mới mở lười 3-11 ms / node)
            for (r = 0; r < sol.length; r++) for (c = 0; c < sol[r].length; c++) cells.push([r, c, 'prewarm_cross']);
            function step() {
                if (token !== self._md_show_token || !self.is_showing() || self._is_complete || self._puzzle !== pz) return;
                // đang chạm / vừa chạm: nhường khung cho thao tác, thử lại sau
                if (typeof MDInput !== 'undefined' && MDInput.busy && MDInput.busy(300)) { MDUI.after(MD_PREWARM_CAT_GAP * 2, step); return; }
                var kind = '';
                while (cells.length) {
                    // PANDOKU lag (16/11): còn làm được (prewarm_cross dựng từng node một) -> giữ ô ở đầu hàng cho lượt sau
                    var rc = cells[0], cv = bv.get_cell_view(rc[0], rc[1]);
                    if (cv && typeof cv[rc[2]] === 'function' && cv[rc[2]]()) { kind = rc[2]; break; }
                    cells.shift();
                }
                // nét X: mỗi khung một node (~vài ms) cho kịp xong trước khi người chơi kéo (bàn 10x10 = 400 node ~ 7 s);
                // gấu (cả CatIcon, 12-35 ms) giữ giãn cách MD_PREWARM_CAT_GAP
                if (cells.length) MDUI.after(kind === 'prewarm_cross' ? 0 : MD_PREWARM_CAT_GAP, step);
            }
            MDUI.after(MD_PREWARM_START_DELAY, step);
        },
        _on_board_intro_pattern_ready: function () {
            if (!this._pattern_sweep_prepared || this._pattern_sweep_overlay == null) {
                this._on_appear_animation_finished();
                return;
            }
            var f = this._mdBind('_on_appear_animation_finished');
            if (!isConn(this._pattern_sweep_overlay, 'effect_finished', f)) connectOnce(this._pattern_sweep_overlay, 'effect_finished', f);
            sc(this._pattern_sweep_overlay, 'play');
        },
        /** :2910-2918 */
        _disconnect_entry_animation_callbacks: function (board_intro) {
            if (board_intro != null) {
                disconnect(board_intro, 'animation_finished', this._mdBind('_on_appear_animation_finished'));
                disconnect(board_intro, 'animation_finished', this._mdBind('_on_board_intro_pattern_ready'));
            }
            if (this._pattern_sweep_overlay != null) {
                disconnect(this._pattern_sweep_overlay, 'effect_finished', this._mdBind('_on_appear_animation_finished'));
            }
        },
        /** :2921-2927 */
        _cancel_pattern_sweep_effect: function () {
            this._pattern_sweep_prepared = false;
            if (this._pattern_sweep_overlay == null) return;
            disconnect(this._pattern_sweep_overlay, 'effect_finished', this._mdBind('_on_appear_animation_finished'));
            sc(this._pattern_sweep_overlay, 'cancel');
        },
        /** :2937-2943 */
        _start_entry_animation: function () {
            var board_intro = this._board_intro_node();
            if (board_intro != null) {
                this._apply_grid_ui_entry_anim(board_intro);
                this._prepare_pattern_sweep_effect();
                sc(board_intro, 'play');
            }
            this._play_entry_animation();
        },
        /**
         * :2946-2964 — bàn hiện, Appear, tiếng vào bàn; xong intro của Root (BoardContainerCell_01.animation_finished) ->
         * quét vùng đặc biệt (nếu có) -> _on_appear_animation_finished. Root thiếu script intro (MDAnimTool chưa nạp) thì
         * gốc không bao giờ mở bàn: ở đây xong ngay khung sau (có log).
         */
        _play_entry_animation: function () {
            this._board_view.setProp('visible', true);
            this._md_panda_frame_visible(true);                                             // PANDOKU
            var board_intro = this._board_intro_node();
            so(this._board_view).on_board_entry_started(this._grid_intro_sync_total(board_intro));
            anim(this._anim_player).play('Appear');
            snd('BOARD_ENTER');
            if (board_intro == null) {
                logOnce('MDGamePage: Root khong co script intro (MDAnimTool) -> xong hoat canh vao man ngay');
                var self = this, token = this._md_show_token;
                MDUI.after(0, function () { if (token === self._md_show_token) self._on_appear_animation_finished(); });
                return;
            }
            var f = this._pattern_sweep_prepared ? this._mdBind('_on_board_intro_pattern_ready') : this._mdBind('_on_appear_animation_finished');
            if (!isConn(board_intro, 'animation_finished', f)) connectOnce(board_intro, 'animation_finished', f);
        },
        /**
         * :2971-3029 — coroutine (không ai chờ). Thứ tự: mở bàn (phần 2) + rung -> cá vàng lần đầu: bong bóng "chỉ 1 mạng"
         * -> thẻ tỉ lệ cá vàng -> toast đầu màn -> (pre-cat fx) -> mở nút sau toast. SỬA LỖI: bong bóng không mở được
         * (_hint_mutex đang bận, :3313-3314) thì gốc await bubble_tutorial_finished mãi -> nút Back / Settings / công cụ khoá
         * cả ván; ở đây đi tiếp tới thẻ.
         */
        _on_appear_animation_finished: function () {
            BP._on_appear_animation_finished.call(this);
            vibrateAt('BOARD_INTRO');
            this._md_prewarm_solution_cells();
            var self = this, lock_seq = this._entry_btn_lock_seq;
            var still = function () { return lock_seq === self._entry_btn_lock_seq && self.is_showing(); };
            var finish = function () {
                self._unlock_entry_buttons_after_toast(lock_seq);
                if (self._late_ad_lock_active) self._set_late_ad_interaction_locked(true);    // :3028-3029
            };
            var after_tutorial = function () {
                self._try_show_start_toast();
                if (self._pre_cat_fx != null && self._pre_cat_fx.is_pending()) {             // :3005-3020
                    self._wait_start_toast_hidden_if_any(function () {
                        if (!still()) return;
                        self._pre_cat_fx.run(function () {
                            if (!still()) return;
                            self._apply_cat_found_grid_dim(true);
                            finish();
                        });
                    });
                    return;
                }
                finish();
            };
            if (this._try_show_golden_fish_life_tutorial()) {
                var show_card = function () {
                    if (!still()) return;
                    var card = self._golden_fish_tutorial_card;
                    sc(card, 'show_card');
                    connectOnce(card, 'dismissed', function () {
                        if (!still()) return;
                        // Tracker.track_golden_fish_guide_end (:2996-2998): bỏ
                        after_tutorial();
                    });
                };
                if (this._warn_phase !== 0) connectOnce(this.node, 'bubble_tutorial_finished', show_card);
                else show_card();
                return;
            }
            after_tutorial();
        },
        /** :3033-3035 */
        _is_board_all_empty: function () {
            var bvo = so(this._board_view), sz = int(bvo.get_puzzle_size());
            return sz > 0 && int(bvo.count_empty_cells()) === sz * sz;
        },
        /** :3041-3042 */
        _is_hard_style_level: function (lv) { return isHard(lv) || isSuperHard(lv); },
        /** :3044-3107 — toast đầu màn (nhóm chữ 2 cứng ở :3095). */
        _try_show_start_toast: function () {
            var lv = int(dget(this._level_config, 'level', 0));
            if (this._is_from_tutorial) {
                this._show_start_toast_exclusive(this._normal_toast, { text_key: 'GAME_TOAST_TUTORIAL_PASSED' });
                return;
            }
            if (this._is_direct_open_session) {                                             // gốc không ẩn toast khác ở nhánh này
                this._active_toast = this._is_hard_style_level(lv) ? this._hard_toast : this._normal_toast;
                sc(this._active_toast, 'show_toast', [{ text_key: 'GAME_TOAST_CONTINUE_UNFINISHED' }]);
                return;
            }
            if (!this._is_board_all_empty()) return;
            if (lv < 11) return;
            if (isGolden(this._level_kind)) {
                this._show_start_toast_exclusive(this._golden_fish_toast, {});
                return;
            }
            var is_hard = this._is_hard_style_level(lv), is_first_try = this._toast_first_try_hint;
            var last_clean = !!GS('was_last_level_clean_win', [], false);
            var is_special_trigger = !is_hard && last_clean && is_first_try;
            var kind = is_special_trigger ? 'special' : (is_first_try ? 'first' : 'retry');
            if (typeof MDFx === 'undefined' || !MDFx.StartToastTextPool) { logOnce('MDGamePage: thieu MDFx.StartToastTextPool'); return; }
            var pick = MDFx.StartToastTextPool.resolve(START_TOAST_GROUP, kind, is_hard, lv);   // host = MDState (MDFx.setHost)
            this._show_start_toast_exclusive(is_hard ? this._hard_toast : this._normal_toast,
                { text_key: pick.text_key, pct_str: pick.pct_str });
        },
        /** :3119-3133 */
        _show_start_toast_exclusive: function (target, params) {
            if (target == null) return;
            if (target === this._hard_toast) {
                params = dup(params);
                params.super_hard = isSuperHard(int(dget(this._level_config, 'level', 0)));
            }
            var list = [this._normal_toast, this._hard_toast, this._golden_fish_toast];
            for (var i = 0; i < list.length; i++) {
                var t = list[i];
                if (t !== target && t != null && vis(t)) sc(t, 'hide_toast');
            }
            this._active_toast = target;
            sc(target, 'show_toast', [params]);
        },
        /** :4977-4983 — await: toast đang hiện thì chờ tới khi ẩn. */
        _wait_start_toast_hidden_if_any: function (done) {
            var active = this._active_toast;
            if (active == null || !vis(active)) { done(); return; }
            var n = real(active);
            var check = function () {
                if (!n._gdead && n.gvis) return;
                n.off('visibility_changed', check);
                done();
            };
            n.on('visibility_changed', check);
        },
        /** :4988-4992 */
        _lock_entry_buttons: function () {
            this._entry_btn_lock_seq += 1;
            sc(this._back_setting_header, 'lock_buttons');
            this._tool_btns_locked = true;
        },
        /** :4997-4999 */
        _unlock_entry_buttons: function () {
            sc(this._back_setting_header, 'unlock_buttons');
            this._tool_btns_locked = false;
        },
        /** :5004-5008 */
        _unlock_entry_buttons_after_toast: function (seq) {
            var self = this;
            this._wait_start_toast_hidden_if_any(function () {
                if (seq !== self._entry_btn_lock_seq) return;
                self._unlock_entry_buttons();
            });
        },

        // ------------------------------------------------------------------ nút đầu trang / chơi lại (:3141-3239)
        /** :3141-3144 — chỉ hiện khi vào từ bank browser (công cụ nội bộ, không port) -> về Home. */
        _on_return_bank_btn_pressed: function () {
            this._reset_game_barrages();
            logOnce('MDGamePage: trang BANK khong port -> Home');
            MDUI.show('home');
            MDUI.hide('game');
        },
        /** :3146-3166 — nút Back trên đầu trang (BackBtn.pressed trong .tscn). */
        _on_gear_btn_pressed: function () {
            if (this._is_complete) return;
            this._reset_game_barrages();
            // Tracker.track_btn_click(BACK): bỏ
            if (this._clock_timer && typeof this._clock_timer.stop === 'function') this._clock_timer.stop();
            this._exit_draft_mode_and_clear();
            this._clear_draft_rollback_state();
            if (int(dget(this._level_config, 'level', 0)) > 0 && !this._md_replay) GS('mark_current_level_dirty');
            RANK('onLevelExit');
            MDUI.hideAllExcept(['home']);
            // PANDOKU: rời lượt chơi lại -> Home nhận from_replay (như Next của trang thắng)
            MDUI.show('home', this._md_replay ? { from_replay: int(dget(this._level_config, 'level', 0)) } : {});
        },
        /**
         * :3168-3239 — chơi lại trong màn (nút Restart của Settings). LevelOps.confirm_level_failed_main + on_show(bank
         * params) = MDState.restart_level(prev) (đã gồm phần thua của MDSelect) -> on_show({_md_res, RESTART}).
         */
        _on_restart_requested: function () {
            this._reset_game_barrages();
            this._score_model.reset_all();
            this._se_count = 0;
            RANK('onLevelRestart');
            this._destroy_banner();
            if (this._endgame_persist_timer != null && this._endgame_persist_timer.get_time_left() > 0.0) this._endgame_persist_timer.stop();
            var lv = int(dget(this._level_config, 'level', 0));
            this._build_game_end_params('quit');
            if (this._md_replay) {                               // PANDOKU: dựng lại đúng đề chơi lại, không tính thua
                if (typeof MDState !== 'undefined' && MDState.LevelOps) MDState.LevelOps.on_restart_click();
                this.on_show({ level_index: lv, replay: true, replay_level: lv, _tracker_status: GameStatus.RESTART });
                return;
            }
            // LevelOps.confirm_level_failed_main + MDSelect.restartLevel (màn <= 0: chỉ phần GameState, trả null)
            var res = GS('restart_level', [{ config: this._level_config, puzzle: this._puzzle,
                pre_cat_position: { x: this._pre_cat_position.x, y: this._pre_cat_position.y },
                strategy_steps: this._strategy_steps.slice() }], null);
            if (typeof MDState !== 'undefined' && MDState.LevelOps) MDState.LevelOps.on_restart_click();   // xoá thống kê ván
            if (lv > 0) {
                if (res) this.on_show({ _md_res: res, _tracker_status: GameStatus.RESTART });
                else this.on_show(this._md_restart_params(lv));      // thiếu MDState / MDSelect: params gốc (:3201-3232)
                return;
            }
            var bp = dget(this._level_config, 'bank_params', {});
            if (!isEmpty(bp)) {
                bp._tracker_status = GameStatus.RESTART;
                this.on_show(bp);
            } else this.on_show({ _tracker_status: GameStatus.RESTART });
        },
        /** params on_show chơi lại của gốc (:3191-3232) — chỉ dùng khi MDState.restart_level không có. */
        _md_restart_params: function (lv) {
            var cfg = this._level_config, sol_1d = [], rows = dget(this._puzzle, 'solution', []) || [], i, c;
            for (i = 0; i < rows.length; i++) {
                var found = 0;
                for (c = 0; c < rows[i].length; c++) if (rows[i][c]) { found = c; break; }
                sol_1d.push(found);
            }
            var pp = this._prefill_positions_without_pre_cat();
            return {
                bank_mode: true, bank_size: dget(cfg, 'size', 4), bank_rank: dget(cfg, 'rank', 1), bank_index: dget(cfg, 'bank_idx', 0),
                prebuilt_regions: dget(this._puzzle, 'regions', []), prebuilt_solution: sol_1d, level_seed: dget(cfg, 'seed', 0),
                prefill_positions: pp, custom_color_map: dget(cfg, 'custom_color_map', []), patternRegions: dget(cfg, 'patternRegions', []),
                spRegion: dget(cfg, 'spRegion', []), retry_level: lv, bank_source: dget(cfg, 'bank_source', ''),
                bank_source_main: dget(cfg, 'bank_source_main', ''), bank_tier: dget(cfg, 'bank_tier', ''),
                is_elo_delivery: !!dget(cfg, 'is_elo_delivery', false), eloRating: dget(cfg, 'eloRating', -1.0),
                _elo_e: dget(cfg, '_elo_e', -1.0), _elo_k: dget(cfg, '_elo_k', -1.0), _elo_player_rating: dget(cfg, '_elo_player_rating', -1.0),
                r1_steps: this._strategy_steps[0], r2_steps: this._strategy_steps[1], r3_steps: this._strategy_steps[2],
                r4_steps: this._strategy_steps[3], r5_steps: this._strategy_steps[4], _tracker_status: GameStatus.RESTART
            };
        },

        // ------------------------------------------------------------------ cảnh báo mạng cuối / hướng dẫn cá vàng (:3253-3491)
        /** :3261-3270 — await gọi bản cha không chờ (gốc không await super) rồi mới xét cảnh báo; done() ngay. */
        _on_wrong_guess: function (r, c, skip_other_cats, from_draft_apply, done) {
            BP._on_wrong_guess.call(this, r, c, skip_other_cats, from_draft_apply);
            if (!from_draft_apply) this._try_show_last_chance_warning();
            if (typeof done === 'function') done();
        },
        /** :3275-3283 */
        _try_show_last_chance_warning: function () {
            if (this._lives !== 1 || GS('has_shown_warn_life', [], false)) return;
            so(this._board_view).disable_touch_for(1.2);
            var self = this;
            MDUI.after(1.2, function () { if (!self.node._gdead) self._maybe_show_life_warning(); });
        },
        _on_draft_apply_wrong_batch_done: function () { this._try_show_last_chance_warning(); },   // :3287-3288
        /** :3290-3295 */
        _maybe_show_life_warning: function () {
            if (GS('has_shown_warn_life', [], false)) return;
            GS('mark_warn_life_shown');
            this._show_life_warning();
        },
        _show_life_warning: function () { this._show_bubble_tutorial(WARN_LIFE_TEXT_KEY); },        // :3297-3298
        /** :3310-3330 — bong bóng trên hàng mạng: GenericPopup tới Mark, chạm (sau 0,5 s) thì chạy nốt. */
        _show_bubble_tutorial: function (text_key) {
            if (this._anim_tips == null) return;
            if (!this._hint_mutex.try_acquire('warn_life')) return;
            if (this._warn_label != null) this._warn_label.setProp('text', text_key);
            this._warn_phase = 1;
            this._warn_click_allowed = false;
            if (this._warn_overlay != null) setMouseFilter(this._warn_overlay, 0);         // MOUSE_FILTER_STOP
            this._warn_tips.setProp('visible', true);
            this._align_warn_tail_to_heart();
            anim(this._anim_tips).playSection('GenericPopup', '', 'Mark');
            var self = this;
            MDUI.after(0.5, function () { self._warn_click_allowed = true; });
        },
        /** :3340-3350 */
        _try_show_golden_fish_life_tutorial: function () {
            if (!isGolden(this._level_kind)) return false;
            if (GS('has_golden_fish_tutorial_shown', [], false)) return false;
            GS('mark_golden_fish_tutorial_shown');
            this._gf_guide_start_ms = _ticks();
            // Tracker.track_golden_fish_guide_show: bỏ
            this._show_bubble_tutorial(this._gf_tutorial_life_text());
            return true;
        },
        /** :3354-3356 */
        _gf_tutorial_life_text: function () {
            var t = tr(GF_TUT_LIFE_KEY);
            return t === GF_TUT_LIFE_KEY ? GF_TUT_LIFE_FALLBACK : t;
        },
        /** :3382-3397 — đuôi bong bóng chỉ đúng tâm ô mạng đầu. */
        _align_warn_tail_to_heart: function () {
            var heart_slot = sc(this._life_bar, 'slot_at', [0], null);
            if (this._warn_tail == null || heart_slot == null) return;
            if (!valid(this._warn_tail) || !valid(heart_slot)) return;
            var tail = real(this._warn_tail), bubble = tail.gParent;
            if (!bubble || !bubble.isControl) return;
            var bubble_parent = bubble.gParent;
            if (!bubble_parent || !bubble_parent.isControl) return;
            var heart_center_x = gcenter(heart_slot)[0];
            var settled_origin_x = MDLayout.globalPos(bubble_parent)[0] + bubble.gx;
            tail.setProp('position:x', heart_center_x - settled_origin_x);
        },
        /** :3400-3407 */
        _on_warn_anim_finished: function (anim_name) {
            if (anim_name !== 'GenericPopup' || this._warn_phase !== 2) return;
            this._warn_phase = 0;
            this._hint_mutex.release('warn_life');
            if (this._warn_overlay != null) setMouseFilter(this._warn_overlay, 1);          // MOUSE_FILTER_PASS
            this.node.emit('bubble_tutorial_finished');
        },
        _is_pre_cat_fx_playing: function () { return this._pre_cat_fx != null && this._pre_cat_fx.is_playing(); },   // :3412-3413
        /** :3418-3443 */
        _should_skip_board_input: function () {
            if (BP._should_skip_board_input.call(this)) return true;
            if (this._pre_cat_fx != null && this._pre_cat_fx.is_playing()) return true;
            var ov = this._warn_overlay;
            if (ov != null && valid(ov) && Math.abs(num(ov.getProp('color:a'), 0)) > 1e-5) return true;
            var card = this._golden_fish_tutorial_card;
            if (card != null && valid(card) && vis(card)) return true;
            return false;
        },
        /** :3452-3466 — bong bóng đang chờ chạm: nuốt mọi cú nhấn (set_input_as_handled), nhấn khi đã cho phép thì đóng. */
        _input: function (event) {
            if (this._warn_phase === 1 && event && event.type === 'press') {
                if (!this._warn_click_allowed) return true;
                this._warn_phase = 2;
                anim(this._anim_tips).playSection('GenericPopup', 'Mark', '');
                return true;
            }
            return BP._input.call(this, event);
        },
        /** :3470-3491 */
        _reset_life_warning: function () {
            var was_active = this._warn_phase !== 0;
            this._hint_mutex.release('warn_life');
            this._warn_phase = 0;
            if (this._board_view != null && valid(this._board_view)) so(this._board_view).set_touch_enabled(true);
            var tips = live(this._anim_tips);                      // chưa dựng = chưa từng chạy
            if (tips && !tips._gdead && tips.anim().isPlaying()) tips.anim().stop();
            if (this._warn_overlay != null) {
                setMouseFilter(this._warn_overlay, 1);
                this._warn_overlay.setProp('color:a', 0.0);
            }
            if (this._warn_bubble != null) this._warn_bubble.setProp('modulate:a', 0.0);
            if (this._warn_mask != null) this._warn_mask.setProp('modulate:a', 0.0);
            if (was_active) this.node.emit('bubble_tutorial_finished');
        },

        // ------------------------------------------------------------------ thua / hồi sinh (:3493-3730)
        /** :3493-3603 — đếm ngược hồi sinh (revive_countdown = 0: không bao giờ) hoặc trang thua. */
        _on_game_fail: function () {
            if (!this._is_complete) GS('on_game_finished');
            this._is_complete = true;
            this._reset_game_barrage_session_state();
            this._exit_draft_mode_and_clear();
            this._clock_timer.stop();
            this.pause_like_hand_clock();
            this._stop_idle_tool_hint();
            this._destroy_banner();
            TRK('inc_stat', ['gamedie_count']);
            // ABTestManager.dye_at_game_fail_end / Tracker.track_game_end: bỏ
            this._last_fail_end_params = this._build_game_end_params('fail');
            var bvo = so(this._board_view);
            bvo.play_cat_cry_loop_all();
            vibrateAt('GAME_FAIL');
            var lv = int(dget(this._level_config, 'level', 0)), replay = this._md_replay;
            if (lv > 0 && !replay) GS('on_level_failed', [lv, this._level_kind]);
            var retry_params;
            if (replay) retry_params = { level_index: lv, replay: true, replay_level: lv };   // PANDOKU: chơi lại đúng đề
            else if (lv > 0) retry_params = clone(GS('get_retry_puzzle', [lv], {}) || {});
            else {
                var bp = dget(this._level_config, 'bank_params', {}) || {};
                retry_params = !isEmpty(bp) ? dup(bp) : { level_index: 1 };
            }
            var sz = int(dget(this._level_config, 'size', 4)), placed = 0, r, c;
            for (r = 0; r < sz; r++) for (c = 0; c < sz; c++) if (bvo.get_cell_state(r, c) === CellState.CAT) placed += 1;
            var remaining_cats = sz - placed, self = this;
            var use_countdown = !replay && !isGolden(this._level_kind) && lv > 0 && sz >= 6 &&
                !GS('has_countdown_shown_for_level', [lv], false) &&
                !!ab('revive_countdown', 'should_show_countdown', false, placed, sz);
            if (use_countdown) {
                GS('mark_countdown_shown_for_level', [lv]);
                var timeout_callback;
                if (ab('revive_countdown', 'should_show_fail_on_timeout', false)) {
                    var cp = this.build_cat_progress_snapshot();
                    timeout_callback = function () { self._show_fail_after_countdown_timeout(retry_params, remaining_cats, cp); };
                } else {
                    timeout_callback = function () { self._restart_after_countdown_timeout(retry_params, lv); };
                }
                CountdownReviveFlow.run(this, this._is_free_revive_countdown(), this._mdBind('_on_revive_requested'), timeout_callback);
                return;
            }
            this._md_show_fail(retry_params, remaining_cats, this.build_cat_progress_snapshot());
        },
        /** UIManager.show_ui(FAIL, ...) + nối revive_requested / revive_ad_started / golden_fish_skipped (phát trên node trang). */
        _md_show_fail: function (retry_params, remaining_cats, cat_progress) {
            var fail = MDUI.show('fail', { level_config: this._level_config, retry_params: retry_params,
                remaining_cats: remaining_cats, cat_progress: cat_progress });
            if (!fail || !fail.node) return;
            var pairs = [['revive_requested', '_on_revive_requested'], ['revive_ad_started', '_on_revive_ad_started'],
                ['golden_fish_skipped', '_on_golden_fish_skipped']];
            for (var i = 0; i < pairs.length; i++) {
                var f = this._mdBind(pairs[i][1]);
                if (!isConn(fail.node, pairs[i][0], f)) fail.node.on(pairs[i][0], f);
            }
        },
        /** :3606-3609 — reward_unlock_level = 0: is_reward_required_at luôn true -> không miễn phí. */
        _is_free_revive_countdown: function () {
            return !ab('reward_unlock_level', 'is_reward_required_at', true, int(GS('get_current_level', [], 1)));
        },
        /** :3613-3618 */
        _restart_after_countdown_timeout: function (retry_params, lv) {
            if (typeof MDState !== 'undefined' && MDState.LevelOps) MDState.LevelOps.on_restart_click();   // xoá thống kê ván
            var params = !isEmpty(retry_params) ? dup(retry_params) : { level_index: lv > 0 ? lv : 1 };
            params._tracker_status = GameStatus.RESTART;
            MDUI.show('game', params);
        },
        /** :3624-3638 */
        _show_fail_after_countdown_timeout: function (retry_params, remaining_cats, cat_progress) {
            MDUI.hide('revive_countdown');
            this._md_show_fail(retry_params, remaining_cats, cat_progress);
        },
        _on_revive_ad_started: function () { so(this._board_view).revive_all_cat_to_idle(); },   // :3643-3644
        /** :3646-3699 */
        _on_revive_requested: function () {
            MDUI.hide('fail');
            var bvo = so(this._board_view);
            bvo.set_touch_enabled(true);
            this._is_complete = false;
            this._revive_count += 1;
            if (!this._isolate_onefish_main_state()) {
                var keep_dda = !this._md_replay;                 // PANDOKU: lượt chơi lại không đụng DDA / pre-cat màn thật
                if (keep_dda) GS('mark_dda_tool_or_revive_used');
                if (keep_dda) GS('mark_dda_revive_used');
                GS('inc_today_revive_count');
                if (keep_dda) GS('mark_pre_cat_revived');
            }
            GS('inc_game_total_stat', [B.GameType.NORMAL, 'revive_count']);
            GS('inc_game_total_stat', [B.GameType.NORMAL, 'rv_count']);
            if (isGolden(this._level_kind)) this._lives = 1;
            else if (!this._lives_inf) this._lives = this._life_cap;
            this._refresh_life_bar_display();
            if (!isGolden(this._level_kind)) sc(this._life_bar, 'revive_all');
            this._flush_endgame_snapshot();
            this._like_hand_state.last_cat_sec = this._like_hand_state.in_game_sec;
            this.resume_like_hand_clock();
            bvo.revive_all_cat_to_idle();
            this._rollback_draft_lethal_cells();
            this._show_banner_if_eligible('game');
            this._restart_game_barrages_after_continue();
        },
        _refresh_life_bar_display: function () { sc(this._life_bar, 'refresh', [this._display_lives()]); },   // :3704-3705
        /** :3711-3715 */
        _life_bar_nodes: function () {
            var out = BP._life_bar_nodes.call(this);
            if (this._life_bar_mul != null) out.push(this._life_bar_mul);
            return out;
        },
        _cat_progress_adjacent_path: function () { return 'Root/VBoxContainer/BoardContainer/CatProgressBar'; },   // :3726-3727
        _cat_progress_adjacent_holder_path: function () { return 'Root/VBoxContainer/AdjacentBoardBarHolder'; },   // :3729-3730

        // ------------------------------------------------------------------ thắng (:3734-3902)
        /**
         * Coroutine (không ai chờ): chốt màn (MDState.on_level_won = GameState + MDSelect; đường chuột chốt sớm như gốc —
         * MDSelect settle cá vàng ở cả hai đường) -> rank (MDRank.onLevelWon = set_level_collect + notify_level_win) ->
         * auto X / SE -> bay cá -> toast thắng -> luồng rank -> streak (daily_streak 1: không đảo) -> trang thắng.
         */
        _on_game_win: function () {
            this._reset_game_barrage_session_state();
            if (this._is_complete) log('[COMPLETE-REENTRY] _on_game_win level=' + int(dget(this._level_config, 'level', -1)));
            if (!this._is_complete) {
                GS('on_game_finished');
                this._accumulate_today_win_stats();
            }
            this._is_complete = true;
            this._exit_draft_mode_and_clear();
            this._clock_timer.stop();
            this._stop_idle_tool_hint();
            this._destroy_banner();
            // ABTestManager.dye_at_game_win_end / dye_at_game_end_normal_20 / _11, Tracker.track_game_end,
            // _record_rec_history (LevelRec): bỏ
            this._build_game_end_params('win');
            var lv = int(dget(this._level_config, 'level', 0)), self = this, replay = this._md_replay;
            var mouse_win_persisted_early = false;
            if (this._mouse_completion_pending && lv > 0 && !replay) {                      // :3775-3778
                this._md_level_won(lv);
                mouse_win_persisted_early = true;
            }
            this._await_mouse_completion_anim_if_needed(function (ok) {
                if (!ok) return;
                sndStop('MARK_CAT');
                so(self._board_view).replay_all_cat_appear(ab('found_cat_animation', 'win_replay_anim_name', ''));
                if (!replay) {                                         // PANDOKU: màn chơi lại không cộng điểm rank
                    RANK('onLevelWon', [{ size: int(dget(self._level_config, 'size', 0)), lives: self._lives,
                        is_golden_fish: isGolden(self._level_kind), is_inf: !!self._lives_inf }]);   // :3797-3800
                }
                vibrateAt('GAME_WIN');
                self._cleanup_hint();
                MDUI.after(0, function () {                                                // await process_frame (:3803)
                    var bvn = real(self._board_view), fp = self._mdBind('_persist_endgame_snapshot');
                    if (isConn(bvn, 'cell_state_changed', fp)) disconnect(bvn, 'cell_state_changed', fp);
                    if (self._endgame_persist_timer != null) self._endgame_persist_timer.stop();
                    if (!mouse_win_persisted_early && lv > 0 && !replay) self._md_level_won(lv);   // PANDOKU: chơi lại không chốt
                    self._play_auto_cross_bonus_sequence(function () {
                        self.await_se_fly_settled(function () {
                            if (!self.is_showing()) return;
                            self._play_rank_collect_flight(function (flight_shown) {
                                if (!self.is_showing()) return;
                                if (!flight_shown) { self._md_win_after_flight(false); return; }
                                MDUI.after(0.0667, function () {
                                    if (!self.is_showing()) return;
                                    self._md_win_after_flight(true);
                                });
                            });
                        });
                    });
                });
            });
        },
        /**
         * GameState.on_level_won + (cá vàng) on_golden_fish_settled + clear_endgame_snapshot (:3775-3778, :3826-3831):
         * MDState.on_level_won đã gồm MDSelect.onLevelWon (settle cá vàng) và phần GameState (cả
         * clear_start_toast_variant_state game_state.gd:3920).
         */
        _md_level_won: function (lv) {
            GS('on_level_won', [lv, this._level_kind]);
            GS('clear_endgame_snapshot');
        },
        /** :3853-3902 — phần sau bay cá: số liệu cho trang thắng, streak, toast, rank, trang thắng. */
        _md_win_after_flight: function (flight_shown) {
            var self = this, lc = this._level_config;
            lc.restart_count = this._restart_count;
            lc.revive_count = this._revive_count;
            lc.mistake_count = this._mistake_count;
            lc.final_score = this._score_model.score;
            lc.max_combo = this._score_model.max_combo;
            lc.elapsed_sec = +dget(this._like_hand_state, 'in_game_sec', 0.0) || 0.0;
            var pp_size = int(dget(lc, 'size', 0)), pp_total = Math.max(pp_size * pp_size, 1);
            var pp_empty = this._board_view != null ? int(so(this._board_view).count_empty_cells()) : 0;
            lc.completion_rate = int(gdRound((1.0 - pp_empty / pp_total) * 100.0));
            lc.tools_used = trkGet('hint_used') + trkGet('locate_used');
            lc.replay = this._md_replay;                                                    // PANDOKU: trang thắng Next -> Home
            if (!this._md_replay) STREAK('settleWin', ['main']);
            this._play_win_toast_and_wait(function (toast_was_shown) {
                lc.toast_was_shown = toast_was_shown;
                self._try_run_rank_flow_after_win(toast_was_shown || flight_shown, function (rank_flow_shown) {
                    var finish = function (streak_consumed_appear_delay) {
                        lc.skip_appear_delay = streak_consumed_appear_delay || rank_flow_shown || flight_shown;
                        var show_win = function () {
                            lc.lives = self._lives;
                            MDUI.show(self._win_ui_name(), { level_config: lc, board_view: real(self._board_view) });
                        };
                        if (!toast_was_shown && !streak_consumed_appear_delay && !rank_flow_shown && !flight_shown) {
                            MDUI.after(APPEAR_DELAY, function () {
                                if (!self.is_showing()) return;
                                show_win();
                            });
                            return;
                        }
                        show_win();
                    };
                    if (!ab('daily_streak', 'is_settle_reorder', false)) {
                        self._try_run_streak_flow_after_win('main', toast_was_shown || rank_flow_shown || flight_shown, finish);
                    } else finish(false);
                });
            });
        },
        _win_ui_name: function () { return 'win'; },                                    // :3904-3905
        /** :3918-3921 */
        _is_no_mistake_level: function () {
            if (this._md_replay) return this._mistake_count === 0;     // PANDOKU: đếm mèo sai của màn thật bị chặn khi chơi lại
            if (isInsertGolden(this._level_kind)) return !GS('has_insert_golden_fish_wrong_cat', [], false);
            return !GS('has_wrong_cat_current_level', [], false);
        },
        /**
         * :3935-3954 — await -> done(bool). StreakReviveFlow.run = MDStreakReviveFlow.run(host, done) (MDFlows); thiếu
         * thì như trang hồi chuỗi mở hỏng (give_up_revive). StreakPage.open_lit / open_settle = MDUI.show('streak',
         * {state: LIT 1 / SETTLE 2}).
         */
        _try_run_streak_flow_after_win: function (source, skip_cat_appear, done) {
            done = typeof done === 'function' ? done : function () {};
            if (this._md_replay) { done(false); return; }                                   // PANDOKU: chơi lại không tính chuỗi
            var has_revive = !!STREAK('hasPendingReviveDecision', [], false);
            if (!has_revive && !STREAK('hasPendingShow', [], false)) { done(false); return; }
            var self = this;
            var show_page = function () {
                if (!STREAK('hasPendingShow', [], false)) { done(true); return; }
                var p = {};
                p[STREAK_PARAM_STATE] = STREAK('pageModeAfterWin', [], '') === 'lit' ? STREAK_LIT : STREAK_SETTLE;
                MDUI.show('streak', p);
                MDUI.awaitHidden('streak', function () { done(true); });
            };
            var run_revive = function () {
                if (!has_revive) { show_page(); return; }
                if (typeof MDStreakReviveFlow !== 'undefined' && MDStreakReviveFlow && typeof MDStreakReviveFlow.run === 'function') {
                    MDStreakReviveFlow.run(self, show_page);
                    return;
                }
                logOnce('MDGamePage: thieu MDStreakReviveFlow.run -> give_up_revive');
                STREAK('giveUpRevive');
                show_page();
            };
            if (!skip_cat_appear) MDUI.after(APPEAR_DELAY, run_revive);
            else run_revive();
        },
        /**
         * :3964-4049 — await -> done(bool). Trang đổi hạng (podium_per_game 2: RANK_ACTIVITY_CHANGE_V2), bục mỗi ván
         * (podium_per_game 2: không), mùa đang chốt: có quà -> claim (AWARD) -> popup New Session ngay trong màn nếu mùa
         * mới mở; không quà -> bục đơn (podium_per_leaderboard 0: không) -> gấp mùa.
         */
        _try_run_rank_flow_after_win: function (skip_cat_appear, done) {
            done = typeof done === 'function' ? done : function () {};
            if (this._md_replay) { done(false); return; }                                   // PANDOKU: chơi lại không có rank
            if (typeof MDRank === 'undefined') { logOnce('MDGamePage: thieu MDRank'); done(false); return; }
            if (!RANK('isJoined', [], false)) { done(false); return; }
            if (!gcall(ADS(), 'is_online', [], true)) { done(false); return; }
            var st = int(RANK('getStateId', [], RankState.NOT_OPENED));
            if (st !== RankState.OPEN_JOINED && st !== RankState.SETTLING) { done(false); return; }
            var will_change = !!RANK('didLastWinScore', [], false);
            var settling = st === RankState.SETTLING;
            var podium = this._is_rank_podium_eligible();
            if (!will_change && !settling && !podium) { done(false); return; }
            var list_style = !!ab('podium_per_game', 'is_list_podium_style', true);
            if (podium) MDUI.warmPool('rank_activity_podium');
            if (will_change && list_style) MDUI.warmPool('rank_activity_change_v2');
            var self = this;
            var settle_step = function () {
                if (int(RANK('getStateId', [], RankState.NOT_OPENED)) !== RankState.SETTLING) { done(true); return; }
                if (RANK('getPendingReward', [], null) !== null) {
                    claimRankReward();
                    MDUI.after(0, function () {                                             // await process_frame
                        MDUI.awaitHidden('award', function () {
                            if (self.is_showing() && RANK('isOpenNotJoined', [], false)) {
                                self._run_rank_open_popup_inline(function () { done(true); });
                                return;
                            }
                            done(true);
                        });
                    });
                    return;
                }
                self._try_run_end_solo_podium(function (solo_shown) {
                    if (!solo_shown) RANK('notifySettlementDone');
                    done(true);
                });
            };
            var podium_step = function () {
                if (podium && int(RANK('getStateId', [], RankState.NOT_OPENED)) === RankState.OPEN_JOINED) {
                    self._try_run_rank_podium_after_win(settle_step);
                    return;
                }
                settle_step();
            };
            var change_step = function () {
                if (!will_change) { podium_step(); return; }
                var advance = int(RANK('getLastWinAdvance', [], 0));
                var change_ui = list_style ? 'rank_activity_change_v2' : 'rank_activity_change';
                var rank_like_result = {};
                if (ab('rank_like_func', 'is_like_enabled', true)) {
                    rank_like_result = RANK('prepareRankLikeSettlement', [!!ab('rank_like_func', 'has_barrage', true)], {}) || {};
                }
                MDUI.show(change_ui, { advance_places: advance, lives: self._lives, is_golden_fish: isGolden(self._level_kind),
                    rank_like_result: rank_like_result });
                MDUI.awaitHidden(change_ui, podium_step);
            };
            if (!skip_cat_appear) {
                MDUI.after(APPEAR_DELAY, function () {
                    if (!self.is_showing()) { done(false); return; }
                    change_step();
                });
                return;
            }
            change_step();
        },
        /**
         * :4057-4068 — await -> done(bool). podium_per_leaderboard = 0 -> has_end_solo_podium false; MDRank không có bục
         * đơn (get_pending_end_solo_podium / begin / complete) nên nhóm khác cũng dừng ở đây (có log).
         */
        _try_run_end_solo_podium: function (done) {
            done = typeof done === 'function' ? done : function () {};
            if (!ab('podium_per_leaderboard', 'has_end_solo_podium', false)) { done(false); return; }
            logOnce('MDGamePage: bục đơn (podium_per_leaderboard 1) chưa có trong MDRank');
            done(false);
        },
        /** :4086-4115 (bỏ dòng chẩn đoán [PodiumDiag] :4089-4104) — podium_per_game 2: không có bục mỗi ván. */
        _is_rank_podium_eligible: function () {
            if (!ab('podium_per_game', 'has_per_game_podium', false)) return false;
            var limit = int(ab('podium_per_game', 'podium_rank_limit', 0));
            if (limit <= 0) return false;
            if (int(RANK('getLastWinAdvance', [], 0)) <= 0 && int(RANK('getLastOnlineAdvance', [], 0)) <= 0) return false;
            var rank = int(RANK('getPlayerRank', [], -1));
            return rank >= 1 && rank <= limit;
        },
        /** :4123-4134 — await -> done(). */
        _try_run_rank_podium_after_win: function (done) {
            done = typeof done === 'function' ? done : function () {};
            var rank = int(RANK('getPlayerRank', [], -1)), top3 = [];
            var infos = (RANK('getRankInfos', [], []) || []).slice(0, 3);
            for (var i = 0; i < infos.length; i++) if (infos[i] != null) top3.push(infos[i].player_info);
            MDUI.show('rank_activity_podium', { rank: rank, top3_infos: top3 });
            MDUI.awaitHidden('rank_activity_podium', function () { done(); });
        },
        /** :4141-4146 — await -> done(). */
        _run_rank_open_popup_inline: function (done) {
            done = typeof done === 'function' ? done : function () {};
            var dlg = MDUI.show('rank_activity_open_popup');
            if (!dlg) { done(); return; }
            MDUI.awaitHidden('rank_activity_open_popup', function () {
                RANK('confirmParticipation');
                done();
            });
        },
        _on_rule_violated: function (rule, additive) { this._play_rule_highlight(rule, !!additive); },   // :4151-4153

        // ------------------------------------------------------------------ endgame snapshot (:4816-4972, :5013-5069)
        /** :4816-4835 */
        _build_puzzle_base: function () {
            var lc = this._level_config, rows = dget(this._puzzle, 'solution', []) || [], sol_1d = [], i, c;
            for (i = 0; i < rows.length; i++) {
                var col = -1;
                for (c = 0; c < rows[i].length; c++) if (rows[i][c]) { col = c; break; }
                sol_1d.push(col);
            }
            return {
                size: int(dget(lc, 'size', 0)), r: dget(lc, 'rank', 0), id: dget(lc, 'bank_idx', dget(lc, 'level', 0)),
                seed: dget(lc, 'seed', 0), regionMap: dget(this._puzzle, 'regions', []), solution: sol_1d
            };
        },
        /** :4848-4972 — override: {cells: {"r_c": state}, lives, score, combo, max_combo, se_count, se_last_step}. */
        _build_endgame_snapshot: function (override) {
            override = override || {};
            var base = this._build_puzzle_base(), sz = int(base.size), k;
            var board = so(this._board_view).get_board();
            var cells_override = dget(override, 'cells', {}) || {};
            var placed_cats = [], marks = [], errors = [], r, c;
            for (r = 0; r < sz; r++) {
                for (c = 0; c < sz; c++) {
                    var st = int(board[r][c]), key = B.vkey(r, c);
                    if (has(cells_override, key)) st = int(cells_override[key]);
                    if (st === CellState.CAT) placed_cats.push([r, c]);
                    else if (st === CellState.MARK) marks.push([r, c]);
                    else if (st === CellState.ERROR) errors.push([r, c]);
                }
            }
            var lc = this._level_config, ms = MS();
            var snapshot = { version: ms && ms.ENDGAME_SNAPSHOT_VERSION ? ms.ENDGAME_SNAPSHOT_VERSION : 2 };
            for (k in base) if (has(base, k) && !has(snapshot, k)) snapshot[k] = base[k];
            snapshot.level = int(dget(lc, 'level', 0));
            snapshot.bank_source = dget(lc, 'bank_source', '');
            snapshot.bank_source_main = dget(lc, 'bank_source_main', '');
            snapshot.bank_tier = dget(lc, 'bank_tier', '');
            snapshot.prefill_positions = dget(lc, 'prefill_positions', []);
            var is_elo_delivery = !!dget(lc, 'is_elo_delivery', false);
            snapshot.is_elo_delivery = is_elo_delivery;
            snapshot.eloRating = is_elo_delivery ? dget(lc, 'eloRating', -1.0) : -1.0;
            snapshot._elo_e = is_elo_delivery ? dget(lc, '_elo_e', -1.0) : -1.0;
            snapshot._elo_k = is_elo_delivery ? dget(lc, '_elo_k', -1.0) : -1.0;
            snapshot._elo_player_rating = is_elo_delivery ? dget(lc, '_elo_player_rating', -1.0) : -1.0;
            snapshot.spRegion = dget(lc, 'spRegion', []);
            snapshot.kind = this._level_kind;
            snapshot.diffi = this._get_diffi();
            snapshot.pre_type = this._pre_type;
            snapshot.lives = int(dget(override, 'lives', this._lives));
            snapshot.placed_cats = placed_cats;
            snapshot.marks = marks;
            snapshot.errors = errors;
            snapshot.score = int(dget(override, 'score', this._score_model.score));
            snapshot.combo = int(dget(override, 'combo', this._score_model.combo));
            snapshot.max_combo = int(dget(override, 'max_combo', this._score_model.max_combo));
            snapshot.se_count = int(dget(override, 'se_count', this._se_count));
            snapshot.se_last_step = int(dget(override, 'se_last_step', this._se_last_step));
            snapshot.se_enabled = true;
            snapshot.cat_streak = this._cat_streak;
            snapshot.cross_at_first_cat = this._cross_at_first_cat;
            snapshot.restart_count = this._restart_count;
            snapshot.revive_count = this._revive_count;
            snapshot.in_game_sec = +dget(this._like_hand_state, 'in_game_sec', 0.0) || 0.0;
            snapshot.continue_play_sec = this._continue_play_sec;
            snapshot.continue_clock_started = this._continue_clock_started;
            snapshot.operable_sec = this._operable_sec;
            snapshot.cat_toast = this._cat_toast_tracker ? this._cat_toast_tracker.export_state() : {};
            snapshot.cat_progress_rotate_start = this._cat_progress_rotate_start;
            snapshot.like_hand_triggered_count = int(dget(this._like_hand_state, 'triggered_count', 0));
            snapshot.missed_cross_triggered_cats = Object.keys(dget(this._like_hand_state, 'missed_cross_triggered_cats', {}) || {});
            snapshot.manually_x_marked_cells = Object.keys(dget(this._like_hand_state, 'manually_x_marked_cells', {}) || {});
            return snapshot;
        },
        /** :5013-5020 — CAT / ERROR ghi ngay (call_deferred), còn lại gom 0,5 s. */
        _persist_endgame_snapshot: function (r, c, state, source) {
            if (state === CellState.CAT || state === CellState.ERROR) {
                this._endgame_persist_timer.stop();
                var self = this;
                MDUI.after(0, function () { if (!self.node._gdead) self._flush_endgame_snapshot(); });
            } else {
                this._endgame_persist_timer.start();
            }
        },
        /** :5022-5025 */
        _flush_endgame_snapshot: function () {
            if (this._is_complete || this._md_replay) return;
            GS('set_endgame_snapshot', [this._build_endgame_snapshot()]);
        },
        /** :5043-5046 */
        save_endgame_snapshot: function (override) {
            if (this._is_complete || this._md_replay) return;
            GS('set_endgame_snapshot', [this._build_endgame_snapshot(override || {})]);
        },
        /** :5055-5069 — X sai sắp mất mạng (hoạt cảnh xung đột chưa xong): ghi trước như đã thành ERROR. */
        _save_endgame_for_pending_wrong_guess: function (r, c) {
            if (!isConn(real(this._board_view), 'cell_state_changed', this._mdBind('_persist_endgame_snapshot'))) return;
            var cells = {};
            cells[B.vkey(r, c)] = CellState.ERROR;
            var override = { cells: cells, lives: this._lives, combo: 0, se_count: 0 };
            if (this._endgame_persist_timer != null) this._endgame_persist_timer.stop();
            this.save_endgame_snapshot(override);
        },

        // ------------------------------------------------------------------ Prev / Next (bank browser) (:5073-5152)
        _on_prev_btn_pressed: function () { this._nav_to(this._nav_index - 1); },
        _on_next_btn_pressed: function () { this._nav_to(this._nav_index + 1); },
        /** :5079-5152 — màn chính: _nav_total = 0 (không bao giờ đi tiếp); danh sách bank (BankData) không port. */
        _nav_to: function (new_index) {
            if (this._nav_total <= 0) return;
            var idx = ((new_index - 1) % this._nav_total + this._nav_total) % this._nav_total + 1;
            var bp = dget(this._level_config, 'bank_params', {}) || {};
            if (isEmpty(bp)) {
                MDUI.show('game', { level_index: idx });
                return;
            }
            logOnce('MDGamePage: _nav_to trong bank browser (BankData) khong port');
        },

        // ------------------------------------------------------------------ Tracker (:5164-5255)
        /** :5164-5167 (tên màn cho UIManager / Tracker). */
        get_scr_name: function () { return isGolden(this._level_kind) ? 'golden_fish_game_scr' : 'normal_game_scr'; },
        /** :5176-5179 */
        _tracker_game_type: function () { return isGolden(this._level_kind) ? B.GameType.GOLDEN_FISH : B.GameType.NORMAL; },
        /**
         * :5183-5255 — chỉ còn phần có hệ quả: GameState.inc_game_total_stat(NORMAL, "time_total", giây ván). Bộ khoá
         * Tracker.track_game_end / rec history (analytics) rút gọn.
         */
        _build_game_end_params: function (result) {
            var time_sec = int((_ticks() - this._stat_start_ms) / 1000);
            GS('inc_game_total_stat', [B.GameType.NORMAL, 'time_total', time_sec]);
            return { result: result, game_type: this._tracker_game_type(), level: int(dget(this._level_config, 'level', 0)),
                scale: int(dget(this._level_config, 'size', 0)), pre_type: this._pre_type, time: time_sec, hp_count: this._lives,
                se_score: this._score_model.score };
        },
        /** :5325-5328 — _record_rec_history (LevelRecManager, server rec tắt ở control): bỏ. */
        _on_golden_fish_skipped: function () {},

        // ------------------------------------------------------------------ màn hình thấp (:5383-5438)
        /** Dồn khoảng trống trên (CatAdaptHolder >= 0) và thu AdAdaptHolder về 13 px khi VBox không vừa. */
        _apply_top_gap_for_short_screen: function () {
            var vbox = this.node.find('Root/VBoxContainer');
            if (!vbox) return;
            vbox = real(vbox);
            var cat_holder = vbox.find('CatAdaptHolder'), ad_holder = vbox.find('AdAdaptHolder');
            if (!cat_holder || !ad_holder) return;
            var cat_min_y = num(cat_holder.getProp('custom_minimum_size:y'), 0.0);
            var base_min_h = vbox.minSize()[1];
            var raised_min_h = base_min_h + Math.max(0.0, TOP_GAP_FLOOR - cat_min_y);
            setMinY(cat_holder, Math.max(cat_min_y, TOP_GAP_FLOOR));
            var parent = vbox.gParent;
            if (!parent || !parent.isControl) return;
            var P = vbox.P;
            var avail_h = real(parent).gh * (num(P.anchor_bottom, 0) - num(P.anchor_top, 0)) + num(P.offset_bottom, 0) -
                num(P.offset_top, 0);
            if (avail_h <= 0.0) avail_h = VH();
            if (raised_min_h <= avail_h) return;
            setMinY(ad_holder, Math.min(num(ad_holder.getProp('custom_minimum_size:y'), 0.0), AD_GAP_SQUEEZED));
        }
    });
    MDLayout.script('scripts/module/game/view/game_page.gd', Page);

    return {
        Page: Page,
        EntryMode: EntryMode,
        AdPos: AdPos,
        RankState: RankState,
        CountdownRevivePage: CountdownRevivePage,
        CountdownReviveFlow: CountdownReviveFlow,
        RankCollectorCell: RankCollectorCell,
        PreCatFxDirector: PreCatFxDirector,
        OneShotTimer: OneShotTimer,
        RankSignals: RankSignals,
        cubicBezierEase: cubicBezierEase,
        /** Time.get_ticks_msec cho test. */
        setTicks: function (fn) { _ticks = fn || function () { return Date.now(); }; }
    };
})();
