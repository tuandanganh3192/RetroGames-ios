// FILE: src/jsGames/Meowdoku/MDHomePage.js
/**
 * MDHomePage — trang chủ (scripts/module/home/view/home_page.gd, HomePage extends UIFrameWindow) của Meowdoku 1.19.1.
 * Script gốc của home_page.tscn: MDLayout.script(...) -> node.sobj = new Page(node) (MDUI.page). Tên phương thức giữ như
 * gốc (signal trong .tscn gọi tới: StartBtn.tag_pressed / DailyBtn.pressed / SettingsBtn.pressed / AvatarBtn.pressed).
 * Hàm có await ở bản gốc nhận thêm tham số cuối done() (gọi khi coroutine gốc kết thúc): _show_* của hàng đợi popup,
 * _run_end_solo_podium(at_home, cb(bool)), _show_rank_open_popup(done). "await process_frame" = MDUI.after(0, ...).
 * Ô con (rank / streak / DC) nằm ở MDHomeCells; avatar_cell.gd = MDProfilePage.AvatarCell (gọi set_self / set_red_dot / play_shake).
 * A/B chốt (nhóm control, AB-CONFIG.md): home_entry_shape=4 (RANK_SIDE: ô rank trái, ô streak trên đỉnh, nút DC), dc_number=0,
 * dc_costume=0, level_btn_continue=0, unfinished_game_open=0, hard_button=0, golden_fish_func=1, rank_1st_frame=1,
 * podium_per_leaderboard=0, peekaboo_cat=0, is_vip=0, normal_endgame_save=1, normal_level=11709. Nhánh đắt của nhóm khác
 * ghi "AB <cfg>: chỉ nhánh control".
 * Bỏ: Tracker, Helpshift, peekaboo (peekaboo_cat=0: không bao giờ hiện mèo), AccountManager / DataSyncManager (không có
 * đăng nhập / đồng bộ đám mây), cheat_force_direct_open, _input / _diag_tap (chẩn đoán).
 */
var MDHomePage = (function () {
    var C = MDHomeCells, DES = MDHomeCells.DailyEntryState;
    var cur = C.cur, real = C.real, isVis = C.isVis, setVis = C.setVis;

    function log(s) { cc.log(s); }
    function tr(k) { return MDData.tr(k); }
    function num(v, dv) { return typeof v === 'number' && !isNaN(v) ? v : dv; }
    function pad2(n) { n = Math.floor(n); return (n < 10 ? '0' : '') + n; }
    function rk() { return typeof MDRank !== 'undefined' && !!MDRank; }
    /** GameState.<m>(...) (MDState), thiếu thì dv. */
    function st(m, args, dv) {
        if (typeof MDState === 'undefined' || !MDState || typeof MDState[m] !== 'function') return dv;
        return MDState[m].apply(MDState, args || []);
    }
    function level() { return st('get_current_level', [], 1) | 0; }
    function snapshot() { var s = st('get_endgame_snapshot', [], null); return s && typeof s === 'object' ? s : {}; }
    function isEmpty(o) { return !o || typeof o !== 'object' || Object.keys(o).length === 0; }
    function has(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
    function arrLen(v) { return v && typeof v.length === 'number' ? v.length : 0; }
    function nowUnix() { return Math.floor(C.now() / 1000); }
    /** ProfileService (MDProfile): thiếu hàm -> dv (giá trị của người mới). */
    function prof(m, args, dv) {
        if (typeof MDProfile === 'undefined' || !MDProfile || typeof MDProfile[m] !== 'function') return dv;
        return MDProfile[m].apply(MDProfile, args || []);
    }
    function profEm() { return typeof MDProfile !== 'undefined' && MDProfile && typeof MDProfile.on === 'function' ? MDProfile : null; }
    function call(o, m, args) { if (o && typeof o[m] === 'function') return o[m].apply(o, args || []); return undefined; }
    function once(fn) { var d = false; return function () { if (d) return; d = true; if (fn) fn.apply(null, arguments); }; }
    function hasHomeEntry() { return rk() && !!MDRank.hasHomeEntry(); }
    function pendingReward() { return rk() ? MDRank.getPendingReward() : null; }

    // ------------------------------------------------------------------ UIPopupQueue (module/ui/queue/ui_popup_queue.gd)
    /** Entry = UIPopupEntry {key, priority, callable(done)}; await từng callable lần lượt (gọi done đồng bộ = không await). */
    function UIPopupQueue() { this._queue = []; this._is_running = false; }
    UIPopupQueue.prototype = {
        enqueue: function (entry) {                                                   // :7-13 cùng ưu tiên: vào sau
            var idx = this._queue.length;
            for (var i = 0; i < this._queue.length; i++) if (entry.priority > this._queue[i].priority) { idx = i; break; }
            this._queue.splice(idx, 0, entry);
        },
        enqueue_all: function (list) { for (var i = 0; i < list.length; i++) this.enqueue(list[i]); },
        insert_next: function (entry) { this._queue.unshift(entry); },               // :19-20
        cancel: function (key) { this._queue = this._queue.filter(function (e) { return e.key !== key; }); },   // :22-23
        clear: function () { this._queue = []; },
        is_running: function () { return this._is_running; },
        pending_keys: function () { return this._queue.map(function (e) { return e.key; }); },   // :35-39
        is_empty: function () { return this._queue.length === 0; },
        flush: function () { if (this._is_running) return; this._run(); },          // :45-48
        _run: function () {                                                           // :50-57
            var self = this;
            this._is_running = true;
            (function loop() {
                while (self._queue.length) {
                    var entry = self._queue.shift(), sync = true, finished = false;
                    if (typeof entry.callable !== 'function') continue;
                    var next = once(function () { finished = true; if (!sync) loop(); });
                    try { entry.callable(next); } catch (e) { log('UIPopupQueue ' + entry.key + ': ' + e + '\n' + (e && e.stack)); finished = true; }
                    sync = false;
                    if (!finished) return;
                }
                self._is_running = false;
            })();
        }
    };

    // ------------------------------------------------------------------ cấu hình (assets/cfg/*.json)
    var POPUP_CONFIG_PATH = 'res://assets/cfg/dialog_priority_strategy.json';       // home_page.gd:607
    var POPUP_CONFIG = [
        { OpenScene: 'home', Priority: 10013, Key: 'vip_daily_gift', CanExceedLimit: 1 },
        { OpenScene: 'home', Priority: 10012, Key: 'rank_reward_and_tryopen_popup', CanExceedLimit: 1 },
        { OpenScene: 'home', Priority: 10011, Key: 'rank_frame_unlock_popup', CanExceedLimit: 1 },
        { OpenScene: 'home', Priority: 10010, Key: 'ab_switch_popup', CanExceedLimit: 0 },
        { OpenScene: 'home', Priority: 10009, Key: 'ad_reward_restored', CanExceedLimit: 1 },
        { OpenScene: 'home', Priority: 10008, Key: 'rank_open_popup', CanExceedLimit: 1 }
    ];
    var AB_SWITCH_POPUP_CONFIG_PATH = 'res://assets/cfg/ab_switch_popup_strategy.json';   // :960 (chỉ Trigger; Param dùng ở _show)
    var AB_SWITCH_ENTRIES = [
        { Trigger: 'trigger=abtest_switch,key=daily_streak,bf={3},af={1,2,4}' },
        { Trigger: 'trigger=abtest_switch,key=game_auto_mark,bf={1,2,4,5},af={0}' },
        { Trigger: 'trigger=abtest_switch,key=leaderboard_func,bf={1,2,3},af={1,2}' },
        { Trigger: 'trigger=abtest_switch,key=leaderboard_func,bf={1,2},af={3}' },
        { Trigger: 'trigger=abtest_switch,key=draft_mode,bf={5},af={0}' },
        { Trigger: 'trigger=abtest_switch,key=prop_mouse,bf={1},af={0}' },
        { Trigger: 'trigger=abtest_switch,key=rank_1st_frame,bf={1},af={0}' },
        { Trigger: 'trigger=abtest_switch,key=dc_costume,bf={1},af={0}' }
    ];
    /** _parse_trigger_dsl (home_page.gd:964-999): "a=b,c={1,2}" -> {a: 'b', c: [1, 2]}. */
    function parseTriggerDsl(s) {
        var result = {}, parts = [], buf = '', depth = 0, i, c;
        for (i = 0; i < s.length; i++) {
            c = s.charAt(i);
            if (c === '{') { depth += 1; buf += c; }
            else if (c === '}') { depth -= 1; buf += c; }
            else if (c === ',' && depth === 0) { parts.push(buf.trim()); buf = ''; }
            else buf += c;
        }
        if (buf.trim() !== '') parts.push(buf.trim());
        for (i = 0; i < parts.length; i++) {
            var eq = parts[i].indexOf('=');
            if (eq < 0) continue;
            var k = parts[i].substring(0, eq).trim(), v = parts[i].substring(eq + 1).trim();
            if (v.charAt(0) === '{' && v.charAt(v.length - 1) === '}') {
                var items = v.substring(1, v.length - 1).split(','), nums = [];
                for (var j = 0; j < items.length; j++) { var t = items[j].trim(); if (/^[+-]?[0-9]+$/.test(t)) nums.push(parseInt(t, 10)); }
                result[k] = nums;
            } else result[k] = v;
        }
        return result;
    }

    // ------------------------------------------------------------------ ContinueEntryStats (module/home/model/continue_entry_stats.gd)
    var ContinueEntryStats = {
        SNAP_KEY_CLOCK_STARTED: 'continue_clock_started', SNAP_KEY_PLAY_SEC: 'continue_play_sec',   // :28, :31
        PERCENT_MAX: 99.9, PERCENT_STEP: 0.1, PLAY_SEC_MAX: 3599,                     // :34-40
        has_player_progress: function (snap, current_level) {                         // :54-65
            if (isEmpty(snap)) return false;
            if ((parseInt(snap.level, 10) || 0) !== current_level) return false;
            if ((parseInt(snap.lives, 10) || 0) <= 0) return false;
            return arrLen(snap.placed_cats) > arrLen(snap.prefill_positions) || arrLen(snap.marks) > 0 || arrLen(snap.errors) > 0;
        },
        is_legacy_snapshot: function (snap) { return !has(snap, ContinueEntryStats.SNAP_KEY_CLOCK_STARTED); },   // :79-80
        progress_percent: function (snap) {                                           // :94-104
            var n = parseInt(snap.size, 10) || 0;
            if (n <= 0) return 0.0;
            var placed = arrLen(snap.placed_cats), marks = arrLen(snap.marks), errors = arrLen(snap.errors);
            var p = Math.max(placed / n, (placed + marks + errors) / (n * n));
            var st0 = ContinueEntryStats.PERCENT_STEP;
            return Math.min(Math.floor(p * 100.0 / st0 + 0.5) * st0, ContinueEntryStats.PERCENT_MAX);   // snappedf
        },
        format_percent: function (pct) { return MDData.fmt('%.1f', [pct]) + '%'; },  // :109-110
        format_play_time: function (sec) {                                            // :118-120
            var total = Math.min(Math.floor(Math.max(sec, 0.0)), ContinueEntryStats.PLAY_SEC_MAX);
            return pad2(total / 60) + ':' + pad2(total % 60);
        }
    };

    // ------------------------------------------------------------------ GoldenFishGate / GoldenFishBtnStyle / StaleEndgameGate
    var GOLDEN_ICON = 'assets/sprites/game/fish_golden_btn.png';                     // golden_fish_btn_style.gd:4
    /** GoldenFishGate.should_show_golden_style(level, pending, enabled) (golden_fish_gate.gd:136-140, :145-146, :172-173). */
    function shouldShowGoldenStyle(lv, pending, enabled) { return !!enabled && lv >= 51 && !!pending; }
    /** GoldenFishBtnStyle.apply(btn, is_golden) (golden_fish_btn_style.gd:13-27). */
    function goldenApply(btn, golden) {
        if (!btn) return;
        if (golden) {
            btn.setProp('show_difficult', false);
            btn.setProp('btn_icon', MDLayout.texRes(btn, GOLDEN_ICON));
            btn.setProp('icon_size', [107, 110]);
            btn.setProp('icon_gap', 20.0);
            btn.setProp('icon_at_left', true);
            var t = tr('GOLDEN_FISH');
            btn.setProp('btn_text', t === 'GOLDEN_FISH' ? 'Golden Fish' : t);
        } else {
            btn.setProp('btn_icon', null);
            btn.setProp('icon_at_left', false);
        }
    }
    /** StaleEndgameGate.is_pending_stale_discard (game/stale_endgame_gate.gd:3-11). */
    function isPendingStaleDiscard() {
        var nes = MDAB.normal_endgame_save;
        if (!(nes.is_stale_restart_current() || nes.is_stale_new_easier())) return false;
        if (st('get_login_gap_days', [], 0) < 3) return false;
        if (st('is_stale_endgame_discarded', [], false)) return false;
        return true;
    }
    /** UniKitManager.restore_items_for_position (common/unikit_manager.gd:1143-1160; Tracker.AdPos tracker.gd:270-280). */
    function restoreItemsForPosition(pos) {
        if (pos === 'props_normal_hint' || pos === 'props_daily_hint') return [{ kind: 'hint', count: 1 }];
        if (pos === 'props_normal_locate' || pos === 'props_daily_locate') return [{ kind: 'locate', count: 1 }];
        if (pos === 'props_normal_draft' || pos === 'props_daily_draft') return [{ kind: 'draft', count: 1 }];
        if (pos === 'streak_x2_reward') return [{ kind: 'hint', count: 2 }, { kind: 'locate', count: 2 }];   // StreakData.REWARD_BASE
        return [];
    }

    // ------------------------------------------------------------------ StyleBoxFlat dựng bằng code (nền DailyBtn)
    function sbf(bg, extra) {
        var o = { k: 'sbf', bg_color: { c: bg }, corner_radius_top_left: 200, corner_radius_top_right: 200,
            corner_radius_bottom_right: 200, corner_radius_bottom_left: 200 };
        for (var k in extra) if (extra.hasOwnProperty(k)) o[k] = extra[k];
        return o;
    }
    var SB_LOCKED = sbf([0.667, 0.667, 0.667, 1]);                                   // home_page.gd:2084-2086
    var SB_DONE_N = sbf([0.576, 0.651, 0.945, 1], { shadow_color: { c: [0.576, 0.651, 0.945, 0.15] }, shadow_size: 10,
        shadow_offset: [0, 4] });                                                     // :2099-2104
    var SB_DONE_P = sbf([0.471, 0.537, 0.78, 1]);                                    // :2105-2107
    var _sbWarned = {};
    /** Khoá MDStyleData như MDLayout.styleNode; bóng chưa nướng thì vẽ không bóng (không thì nút mất nền). */
    function bakeable(sb) {
        var g = function (k) { return Math.round(num(sb[k], 0)); };
        var key = [g('corner_radius_top_left'), g('corner_radius_top_right'), g('corner_radius_bottom_right'),
            g('corner_radius_bottom_left')].join(',') + '|' + [g('border_width_left'), g('border_width_top'),
            g('border_width_right'), g('border_width_bottom')].join(',') + '|' + g('shadow_size');
        if (typeof MDStyleData === 'undefined' || MDStyleData[key] || !(sb.shadow_size > 0)) return sb;
        if (!_sbWarned[key]) { _sbWarned[key] = true; log('MDHomePage: StyleBox ' + key + ' chua nuong bong, ve khong bong'); }
        var o = {};
        for (var k in sb) if (sb.hasOwnProperty(k)) o[k] = sb[k];
        o.shadow_size = 0;
        return o;
    }
    /** add_theme_stylebox_override(name, sb): sb là {$} của scene hoặc StyleBoxFlat mới (thêm vào bảng R, nhớ chỉ số). */
    function setStyle(n, name, sb) {
        var ref = sb;
        if (sb && sb.$ === undefined) {
            sb = bakeable(sb);
            var key = JSON.stringify(sb), sc = n.sc, idx = sc._mdSbIdx || (sc._mdSbIdx = {});
            if (idx[key] === undefined) { sc.R.push(sb); idx[key] = sc.R.length - 1; }
            ref = { $: idx[key] };
        }
        var k = 'theme_override_styles/' + name, now0 = n.lazy ? n.getProp(k) : n.P[k];
        if (now0 && ref && now0.$ === ref.$) return;
        n.setProp(k, ref);
    }

    // ------------------------------------------------------------------ hằng
    var HOME_RESTORE_DELAY = 0.4;                                                     // :171
    var NOTIFICATION_TRANSLATION_CHANGED = 2010;                                      // Node (Godot 4)
    var DAILY_BTN_MIN_FONT_SIZE = 44;                                                 // :371
    var DAILY_PAW_ENABLED = true;                                                     // :1882 (PANDOKU: mockup D có icon lịch, gốc false)
    var DAILY_BTN_TEXT_KEY = 'HOME_DAILY_CHALLENGE';                                  // :2245
    // :2465 (PANDOKU: 60 -> -9 mockup D; anh 01/11 "1a": Levels tách khỏi Play, hai dây nối -> khe = tools/md_panda.py
    // lobby_a_geom()['gap']; 05/11 nút Levels mới gen/d_ui_lobbybtn4_t có đoạn dây đứng trên khung -> 84,6 thành 54,9;
    // anh 05/11 "dây hơi dài, 2 button cách nhau hơi xa" -> khung Levels lên 70 px -> -15,1: đỉnh ảnh (phần dây đã xoá
    // trong suốt) lấn sau đáy Play)
    var DAILY_BTN_GAP = -15.1;
    // PANDOKU 05/11 (anh: "làm action khi mở sảnh cho đẹp nhé, sau đó sợi dây và btn level đung đưa nhẹ"): mỗi lần hiện
    // sảnh — biển Play rơi từ trên xuống nảy, lấp lánh sao ở góc khi đáp; hai dây thả xuống kéo Levels theo (nảy như dây
    // giãn), Levels đáp thì lắc mạnh rồi tắt dần về nhịp đung đưa nhẹ, lặp tới khi rời sảnh. Dây xoay quanh đỉnh, Levels
    // dời theo đáy dây (hình bình hành) + nghiêng nhẹ quanh tâm. Độ mờ vẫn do MainInterface (Play 0,16 s, Levels 0,27 s).
    var LOBBY_FX = {
        play_t0: 0.1, play_drop: 170, play_dur: 0.55,              // giây bắt đầu / px rơi / giây rơi (BACK OUT)
        rope_t0: 0.45, rope_u0: 0.5, rope_dur: 0.5,                 // dây thả từ 50 % dài -> 100 % (BACK OUT)
        rope_lash_in: 10,                                           // đáy dây lấn sau chỗ quấn (md_panda LV4 rope_overlap)
        kick_deg: 6.0, idle_deg: 2.4, decay_sec: 1.2, period_sec: 2.8, tilt_k: 0.5,
        spark_tex: ['assets/effect/texture/star/et_star_2.png', 'assets/effect/texture/star/et_star_1.png'],
        spark_n: 6, spark_dur: 0.55,
        // [x, y theo khung nút (0..1), cỡ, trễ s]
        play_sparks: [[0.06, 0.2, 0.34, 0], [0.95, 0.16, 0.3, 0.05], [0.98, 0.74, 0.22, 0.12], [0.03, 0.8, 0.24, 0.16]],
        lv_sparks: [[0.05, 0.3, 0.24, 0], [0.96, 0.4, 0.26, 0.07]]
    };
    var LOBBY_SWING_LOOP_PERIODS = 200;                             // tweenMethod một vòng = 200 chu kỳ (pha liền mạch)
    // PANDOKU 06/11 (anh: "Ngoài sảnh: cho npc gấu có action ... đẩy logo lên cao hơn 1 xíu"): logo + gấu tách khỏi ảnh nền
    // (bg_home đã xoá hai thứ này, md_panda lobby_npc_assets) -> Sprite2D con của Background đặt theo phép phủ màn của
    // PandaBg (KEEP_ASPECT_COVERED căn giữa, ảnh 1080 x 1920) nên trùng chỗ cũ ở mọi khổ màn; logo nâng logo_dy px nền.
    // Vào sảnh: logo rơi nảy, gấu bật lên từ bãi cỏ (cười híp). Sau đó gấu thở + lắc nhẹ mãi và lặp vòng hành động
    // cycle s: chớp mắt, nhún nhảy cười híp + sao lấp lánh, chớp, nháy mắt, nhai bánh gật gù; logo nổi nhẹ. Mặt = mảnh mắt /
    // miệng Codex (gen/lobby_npc/faces.py) cùng khung ảnh gấu, hiện / tắt mờ face_fade s. Toạ độ: px nền; rect = [trái,
    // trên, rộng, cao]; mặt = [x0, y0, x1, y1] trong ảnh gấu. Mọi trạng thái tính lại theo thời gian mỗi khung (không hẹn giờ).
    var LOBBY_NPC = {
        bg_wh: [1080, 1920],
        logo_tex: 'assets/sprites/home/panda_logo_d.webp', logo_rect: [193.14, 276.8, 702, 447], logo_dy: -40,
        npc_tex: 'assets/sprites/home/panda_npc.webp', npc_rect: [319.51, 726.16, 453, 579],
        face_tex: 'assets/sprites/home/panda_npc_%s.webp',
        faces: { blink: [74, 115, 377, 268], laugh: [74, 115, 377, 268], wink: [74, 115, 200, 231], chew: [74, 115, 377, 305] },
        face_fade: 0.06,
        // vào sảnh: logo [bắt đầu s, rơi px, dài s]; gấu [bắt đầu s, dài s, scale đầu], mặt cười híp tới npc_laugh s
        logo_in: [0.0, 150, 0.6], npc_in: [0.25, 0.5, 0.55], npc_laugh: 1.3,
        // nghỉ: thở [chu kỳ s, biên y, biên x], lắc [độ, chu kỳ s], logo nổi [px, chu kỳ s, biên scale]
        breath: [2.4, 0.022, 0.010], sway: [1.3, 4.8], logo_float: [5, 3.6, 0.01],
        // vòng hành động bắt đầu từ cycle_t0 s: [bắt đầu, dài, mặt]
        cycle_t0: 1.6, cycle: 10.0,
        seq: [[1.6, 0.16, 'blink'], [3.9, 1.3, 'laugh'], [6.2, 0.16, 'blink'], [7.1, 0.8, 'wink'], [8.3, 1.4, 'chew']],
        hop: [4.0, 30],                                            // nhảy: [bắt đầu trong vòng s, cao px nền]
        chew: [8.3, 1.4, 3],                                       // gật khi nhai: [bắt đầu, dài s, số lần]
        // sao lấp lánh lúc nhảy (ảnh sao có sẵn): [dx, dy px nền so với chân gấu, cỡ, trễ s]
        star_tex: 'assets/effect/texture/star/et_star_2.png', star_t: 4.25, star_dur: 0.55,
        stars: [[-195, -470, 0.30, 0], [200, -420, 0.26, 0.06], [-215, -290, 0.22, 0.12]]
    };
    var NPC_LOOP_LEN = 600;                                         // tweenMethod một vòng 600 s (lặp, cộng dồn)
    function clamp01(u) { return u < 0 ? 0 : (u > 1 ? 1 : u); }
    function backOut(u) { var c1 = 1.70158, x = u - 1; return 1 + (c1 + 1) * x * x * x + c1 * x * x; }
    var DC_IN_BTN_PLAYERS_TOP = 170.0, DC_IN_BTN_PLAYERS_BOTTOM = 250.0;             // :1901-1902
    var SIDE_BAR_DC_ENABLED = false;                                                  // :102
    var LOGO_ENTRY_ANIM = 'Appear';                                                   // :143
    var StreakPushPending = { NONE: 0, COLD_START_CLICK: 1 };                         // :723-727
    var SCENES = {                                                                    // preload(...tscn) :86-106
        DC_ENTRY_CELL: 'daily_challenge_entry_cell', STREAK_ENTRY_CELL: 'streak_entry_cell',
        STREAK_MINI_ENTRY_CELL: 'streak_mini_entry_cell', RANK_MINI_ENTRY_CELL: 'rank_activity_mini_entry_cell',
        RANK_ENTRY_CELL: 'rank_activity_entry_cell', STREAK_TOP_ENTRY_CELL: 'streak_entry_top_cell',
        RANK_LEFT_ENTRY_CELL: 'rank_activity_entry_left_cell', DC_LEFT_ENTRY_CELL: 'daily_challenge_entry_left_cell',
        AVATAR_CELL: 'avatar_cell'
    };

    var api;                    // MDHomePage (biến static của lớp: pending_push_click, last_restore_status)

    var Page = MDUI.page({
        _init: function () {
            this._daily_cat_spine = null;
            this._daily_sf_normal = null;
            this._daily_sf_pressed = null;
            this._pos_origin = {};
            this._avatar_cell = null;
            this._dc_cell = null;
            this._streak_cell = null;
            this._streak_mini_cell = null;
            this._rank_mini_cell = null;
            this._rank_cell = null;
            this._streak_top_cell = null;
            this._rank_left_cell = null;
            this._dc_left_cell = null;
            this._peekaboo_cell = null;
            this._peekaboo_presenting = false;
            this._rank_popup_pending = false;
            this._rank_layout_locked = false;
            this._popup_queue = new UIPopupQueue();
            this._is_exiting = false;
            this._pending_page = '';
            this._pending_params = {};
            this._new_page_node = null;
            this._dc_in_btn_state = -1;
            this._node_ready = false;
            // callable cố định (connect_managed / disconnect_managed so theo hàm)
            this._update_countdown_fn = this._update_countdown.bind(this);
            this._refresh_daily_cat_head_fn = this._refresh_daily_cat_head.bind(this);
            this._on_profile_display_changed_fn = this._on_profile_display_changed.bind(this);
            this._on_rank_settle_ready_fn = this._on_rank_settle_ready.bind(this);
            this._on_direct_open_anim_finished_fn = this._on_direct_open_anim_finished.bind(this);
            this._write_setting_anchor_fn = this._write_setting_anchor.bind(this);
            this._update_top_tag_layout_fn = this._update_top_tag_layout.bind(this);
        },

        // ============================================================== _ready (home_page.gd:4-147 @onready, :184-226)
        _ready: function () {
            var n = this.node, self = this;
            this._start_btn = n.find('Root/StartBtn');
            this._anim = n.find('AnimationPlayer');
            this._daily_btn = n.find('Root/DailyBtn');
            this._daily_bg = n.find('Root/DailyBtn/Bg');
            // PANDOKU: nền viên thuốc xám bóng cắt từ mockup, chỉ hiện lúc Daily còn khoá (_refresh_daily_btn_state)
            this._daily_panda_pill = n.find('Root/DailyBtn/Bg/PandaPill');
            this._daily_shadow = n.find('Root/DailyBtn/Shadow');
            this._daily_lock_icon = n.find('Root/DailyBtn/LockIcon');
            this._daily_lock_label = n.find('Root/DailyBtn/LockIcon/LockLabel');
            this._daily_unlock_box = n.find('Root/DailyBtn/UnlockBox');
            this._daily_unlock_label = n.find('Root/DailyBtn/UnlockBox/UnlockLabel');
            this._daily_done_tag = n.find('Root/DailyBtn/DoneTag');
            this._daily_done_time = n.find('Root/DailyBtn/DoneTag/DoneHBox/DoneTimeLabel');
            this._daily_top_tag = n.find('Root/DailyBtn/TopTag');
            this._daily_top_label = n.find('Root/DailyBtn/TopTag/TopLabel');
            this._countdown_tag = n.find('Root/DailyBtn/CountdownTag');
            this._daily_paw = n.find('Root/DailyBtn/UnlockBox/Paw');
            this._countdown_label = n.find('Root/DailyBtn/CountdownTag/HBox/CountdownLabel');
            this._countdown_hbox = n.find('Root/DailyBtn/CountdownTag/HBox');
            this._countdown_icon = n.find('Root/DailyBtn/CountdownTag/HBox/TimerIcon');
            this._daily_done_hbox = n.find('Root/DailyBtn/DoneTag/DoneHBox');
            this._daily_done_icon = n.find('Root/DailyBtn/DoneTag/DoneHBox/DoneTimeIcon');
            // hàng "players joined" ẩn sẵn trong .tscn (chỗ giữ lười): dựng thật để có script DcPlayersJoinedRow
            this._daily_players_row = n.need('Root/DailyBtn/PlayersJoinedRow');
            this._daily_cat_wrap = n.find('Root/DailyBtn/UnlockBox/CatWrap');
            this._daily_cat_icon = n.find('Root/DailyBtn/UnlockBox/CatWrap/CatSlot/CatIcon');
            this._daily_cat_shadow = n.find('Root/DailyBtn/UnlockBox/CatWrap/CatShadow');
            this._daily_cat_anchor = n.find('Root/DailyBtn/UnlockBox/CatWrap/CatSlot/CatAnchor');
            this._daily_paw_tex_lit = n.get('_daily_paw_tex_lit', null);             // @export :76-77
            this._daily_paw_tex_dim = n.get('_daily_paw_tex_dim', null);
            this._streak_layout = n.find('Root/home_page_slot');
            this._dc_slot = n.find('Root/home_page_slot/DcEntrySlot');
            this._streak_slot = n.find('Root/home_page_slot/StreakEntrySlot');
            this._streak_small_slot = n.find('Root/home_page_slot/StreakSmallEntrySlot');
            this._rank_slot = n.find('Root/home_page_slot/RankEntrySlot');
            this._streak_icon_slot = n.find('Root/home_page_slot/StreakIconSlot');
            this._side_bar_left = n.find('Root/home_page_slot/SideBarLeftSlot');
            this._side_bar_right = n.find('Root/home_page_slot/SideBarRightSlot');
            this._peekaboo_slot = n.find('Root/PeekabooSlot');
            this._pos_table = n.find('Root/home_page_pos');
            this._loge = n.find('Root/Loge');
            this._logo_spine = n.find('Root/Loge/LogoSpine');
            this._logo_track_player = n.find('Root/Loge/LogoSpine/SpineAnimationTrack/LogoSpine Track 0');
            this._profile_entry = n.find('Root/VBoxContainer/Header/ProfileEntry');
            this._avatar_slot = n.find('Root/VBoxContainer/Header/ProfileEntry/AvatarSlot');
            this._avatar_btn = n.find('Root/VBoxContainer/Header/ProfileEntry/AvatarBtn');

            // PANDOKU 02/11: Header/ProfileEntry ẩn (layout) -> không dựng ô avatar (mọi chỗ dùng _avatar_cell đã kiểm null)
            this._profile_entry = cur(this._profile_entry);
            this._avatar_btn = cur(this._avatar_btn);
            this._avatar_btn.on('button_down', function () { self.play_press_scale(cur(self._profile_entry)); });
            this._avatar_btn.on('button_up', function () { self.play_release_scale(cur(self._profile_entry)); });
            this.bind_press_release_scale(n.find('Root/DailyBtn'));
            this._fit_daily_btn_font();
            this._daily_btn.on('visibility_changed', this._refresh_daily_cat_head_fn);
            var bus = C.rankBus();
            C.connPerm(this, bus, 'state_changed', this._on_rank_state_changed);
            C.connPerm(this, bus, 'period_opened', this._on_rank_period_opened);
            // time_ticked -> _on_rank_time_ticked_for_peekaboo (:207): peekaboo_cat=0, bỏ
            this.claim_button_sound(n.find('Root/VBoxContainer/Header/SettingsBtn'));
            // PANDOKU (anh 01/11): nút Cheat cạnh Back chỉ ở gói test
            this._levels_btn = n.find('Root/LevelsBtn');                              // PANDOKU (anh 01/11): nút Levels (chỗ Daily)
            if (this._levels_btn) this.bind_press_release_scale(this._levels_btn);
            // bản một game trên iOS không được rời game: ẩn nút Back tròn góc trên trái (ẩn = MDInput bỏ qua chạm;
            // Header là Control neo tuyệt đối, không dồn nút khác); phím back cứng giữ nguyên (anh 11/12)
            var canLeave = !(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame());
            if (!canLeave) {
                var homeBack = n.find('Root/VBoxContainer/Header/BackBtn');
                if (homeBack) homeBack.setVisibleG(false);
            }
            var cheatBtn = n.find('Root/VBoxContainer/Header/CheatBtn');
            if (cheatBtn) {
                cheatBtn.setVisibleG(typeof MDSettingPage !== 'undefined' && MDSettingPage.cheatPkg());
                this.bind_press_release_scale(cheatBtn);
            }
            // DataSyncManager.data_sync_completed / AccountManager.progress_select_required / account_deleted_notice_required
            // (:213-219): không có đồng bộ đám mây / tài khoản, không nối
            var grid = n.find('Background/GridFlowLoop'), vp_w = MDLayout.view()[0];
            grid.setProp('position:x', vp_w / 2.0);
            if (vp_w > 1080.0) {
                var s = (vp_w / 1080.0) * 1.02;
                grid.setProp('scale', [s, s]);
            }
            this._node_ready = true;                                                  // is_node_ready()
        },

        _write_setting_anchor: function () {                                          // :232-234
            var gb = real(this.node.find('Root/VBoxContainer/Header/SettingsBtn'));
            if (!C.alive(gb)) return;
            MDWidgets.HomeSettingAnchor.set_settingbtn_y(MDLayout.globalPos(gb)[1] + gb.gh * 0.5);
        },
        /** _notification (:237-240): NOTIFICATION_TRANSLATION_CHANGED (2010) qua MDLayout.propagateNotification. */
        _notification: function (what) {
            if (what === NOTIFICATION_TRANSLATION_CHANGED && this._node_ready) {
                this._refresh_dynamic_text();
                this._fit_daily_btn_font();
            }
        },
        _refresh_dynamic_text: function () {                                          // :242-245
            // PANDOKU: qua hết MD_MAX_LEVEL màn -> nút Play mở trang Levels
            this._start_btn.setProp('btn_text', level() > MD_MAX_LEVEL ? 'All Clear!' : MDData.fmt(tr('GAME_LEVEL_TITLE'), [level()]));
            this._apply_start_btn_golden_style();
            this._apply_start_btn_continue_style();
        },
        _apply_start_btn_golden_style: function () { goldenApply(this._start_btn, this._is_start_btn_golden()); },   // :256-257
        _is_start_btn_golden: function () {                                           // :262-265
            return shouldShowGoldenStyle(level(), st('get_golden_fish_pending', [], false), MDAB.golden_fish_func.is_enabled());
        },
        _apply_start_btn_difficulty: function (lv) {                                  // :274-278
            // LevelSelector.is_super_hard_level: chiến lược của normal_level=11709 dùng bản mặc định = false
            // (level_selection_strategy.gd:68-69; chỉ nl_11806 / nl_11807 ghi đè)
            var is_super_hard = false;
            this._start_btn.setProp('super_hard', is_super_hard);
            this._start_btn.setProp('show_difficult', is_super_hard || MDSelect.isHardLevel(lv));
            this._start_btn.setProp('hard_effect_variant', MDAB.hard_button.effect_variant());
        },
        _apply_start_btn_continue_style: function () {                                // :304-335
            var btn = this._start_btn;
            btn.setProp('sub_text', '');
            if (this._is_start_btn_golden()) return;
            if (isPendingStaleDiscard()) return;
            var lv = level(), snap = snapshot();
            if (!ContinueEntryStats.has_player_progress(snap, lv)) return;
            if (ContinueEntryStats.is_legacy_snapshot(snap)) return;
            var cfg = MDAB.level_btn_continue;
            if (!cfg.is_enabled()) return;
            btn.setProp('btn_text', tr('WIN_CONTINUE'));
            if (cfg.shows_progress()) {
                btn.setProp('sub_text', MDData.fmt(tr('HOME_CONTINUE_COMPLETED'),
                    [ContinueEntryStats.format_percent(ContinueEntryStats.progress_percent(snap))]));
            } else if (cfg.shows_time()) {
                var play_sec = Number(snap[ContinueEntryStats.SNAP_KEY_PLAY_SEC]) || 0;
                btn.setProp('sub_text', MDData.fmt(tr('HOME_CONTINUE_STARTED'), [ContinueEntryStats.format_play_time(play_sec)]));
            } else if (cfg.shows_level_with_continue()) {
                btn.setProp('sub_text', MDData.fmt(tr('GAME_LEVEL_TITLE'), [lv]));
            }
        },
        /** _on_cloud_sync_completed (:348-351): không có DataSyncManager nên không ai gọi; giữ cho đủ. */
        _on_cloud_sync_completed: function (changed) {
            if (!changed || !this.node.gvis) return;
            this._refresh_progress_display();
        },
        _refresh_progress_display: function () {                                      // :354-369
            var lv = level();
            this._refresh_dynamic_text();
            this._apply_start_btn_difficulty(lv);
            this._apply_start_btn_golden_style();
            this._apply_start_btn_continue_style();
            this._refresh_daily_btn_state();
            this._relayout_rank_entries(true, false, false);
        },
        _fit_daily_btn_font: function () {                                            // :377-396
            var text = tr('HOME_DAILY_CHALLENGE'), db = this._daily_btn;
            var btn_w = num(db.getProp('offset_right'), 0) - num(db.getProp('offset_left'), 0);
            // PANDOKU: mockup D — ổ khoá / lịch 66-72 + cách 40, chữ Nunito tối đa 56 (tools/md_panda.py HOME_D)
            var ll = this._daily_lock_label, lf = C.fontOf(ll), lock_avail = btn_w - 66.0 - 40.0 - 60.0, lock_fs = 56;
            while (lock_fs > DAILY_BTN_MIN_FONT_SIZE) {
                if (C.strW(text, lf, lock_fs) <= lock_avail) break;
                lock_fs -= 2;
            }
            ll.setProp('theme_override_font_sizes/font_size', lock_fs);
            var ul = this._daily_unlock_label, uf = C.fontOf(ul), unlock_avail = btn_w - 72.0 - 40.0 - 60.0, unlock_fs = 56;
            while (unlock_fs > DAILY_BTN_MIN_FONT_SIZE) {
                if (C.strW(text, uf, unlock_fs) <= unlock_avail) break;
                unlock_fs -= 2;
            }
            ul.setProp('theme_override_font_sizes/font_size', unlock_fs);
        },

        // ============================================================== on_show (:398-551)
        on_show: function () {
            if (typeof MDAds !== 'undefined' && MDAds.destroy_ad) MDAds.destroy_ad('banner');
            this._fire_home_10s_dye();
            if (typeof MDSound !== 'undefined' && MDSound.startBgm) MDSound.startBgm();
            // HelpshiftManager.request_unread(): không có Helpshift, bỏ
            this._is_exiting = false;
            this._new_page_node = null;
            var pe = profEm(), n = this.node;
            if (pe) {
                this.connect_managed(pe, 'avatar_frame_changed', this._on_profile_display_changed_fn);
                this.connect_managed(pe, 'costume_changed', this._on_profile_display_changed_fn);
            }
            this._on_profile_display_changed();
            n.find('Root/VBoxContainer/Header/SettingsBtn').setProp('modulate:a', 0.0);
            MDUI.after(0, this._write_setting_anchor_fn);                             // call_deferred
            n.find('Root/StartBtn').setProp('modulate:a', 0.0);
            n.find('Root/DailyBtn').setProp('modulate:a', 0.0);
            var p = this._anim_player();
            p.stop();
            p.play('RESET');                                                          // + advance(0): MDAnim áp ngay
            p.playSection('MainInterface', '', 'disappear');
            if (this._daily_sf_normal === null) {
                this._daily_sf_normal = this._daily_bg.get('theme_override_styles/normal', null);
                this._daily_sf_pressed = this._daily_sf_normal;
            }
            var lv = level();
            this._refresh_dynamic_text();
            this._apply_start_btn_difficulty(lv);
            this._apply_start_btn_golden_style();
            this._apply_start_btn_continue_style();
            DES.ensure_max_daily_advanced();
            this.connect_managed(C.clock(), 'second_tick', this._update_countdown_fn);
            this._update_countdown();
            if (pe) this.connect_managed(pe, 'costume_changed', this._refresh_daily_cat_head_fn);
            this._fit_daily_btn_font();
            // set_first_frame_tiered(rank_1st_frame.is_enabled()) + on_home_shown(_is_end_solo_podium_enabled()) (:474-475):
            // MDRank.onHomeShow làm cả hai với giá trị chốt (rank_1st_frame=1 -> tiered; podium_per_leaderboard=0 -> false)
            if (rk()) MDRank.onHomeShow();
            this.connect_managed(C.rankBus(), 'settle_ready', this._on_rank_settle_ready_fn);
            this._lobby_fx_stop();                                                    // về chỗ gốc trước khi canh Levels
            this._apply_home_layout();
            this._apply_entry_shape_pos();
            this._align_daily_btn_under_start();
            this._lobby_fx_start();
            this._lobby_npc_start();                                                  // PANDOKU 06/11: logo + gấu NPC
            this._apply_entry_shape_cells();
            this._roll_dc_players_avatars();
            // :505-529 peekaboo: peekaboo_cat=0 -> _peekaboo_presenting luôn false, PeekabooManager không có; bỏ
            if (typeof MDStreak !== 'undefined' && MDStreak) MDStreak.notifyGroupDyed();
            this._build_popup_queue();
            if (this._try_trigger_streak_push_open()) return;
            if (this._try_trigger_direct_open()) return;
            // refresh_peekaboo_cat(): peekaboo_cat=0, bỏ
            this._popup_queue.flush();
        },
        _anim_player: function () { return real(this._anim).anim(); },
        _fire_home_10s_dye: function () {                                             // :559-561
            MDUI.after(10.0, function () { if (typeof MDAB !== 'undefined' && MDAB.dye_at_home_page_10s) MDAB.dye_at_home_page_10s(); });
        },
        on_stack_top: function () {                                                   // :571-576
            this._repair_logo_entry_pose();
            this._relayout_rank_entries();
        },
        _repair_logo_entry_pose: function () {                                        // :592-604
            var tp = cur(this._logo_track_player);
            if (tp && !tp.lazy && tp._player && tp._player.isPlaying()) return;
            var sp = this._logo_spine;
            var state = sp && typeof sp.get_animation_state === 'function' ? sp.get_animation_state() : null;
            if (!state) return;
            var c0 = state.get_current(0), a0 = c0 ? c0.get_animation() : null;
            if (a0 && a0.get_name() === LOGO_ENTRY_ANIM) return;
            var entry = state.set_animation(LOGO_ENTRY_ANIM, false, 0);
            if (entry) entry.set_track_time(entry.get_animation_end());
            sp.update_skeleton(0.0);
        },

        // ============================================================== hàng đợi popup (:607-958)
        _build_popup_queue: function () {                                            // :609-645
            if (this._popup_queue.is_running()) return;
            this._popup_queue.clear();
            var configs = this._load_json_config(POPUP_CONFIG_PATH);
            for (var i = 0; i < configs.length; i++) {
                var cfg = configs[i];
                if (!cfg || typeof cfg !== 'object') continue;
                if (String(cfg.OpenScene || '') !== 'home') continue;
                var key = String(cfg.Key || ''), m = '_show_' + key, sm = '_should_show_' + key;
                if (typeof this[m] !== 'function') { log('UIPopupQueue: no method \'' + m + '\' on HomePage, skipping'); continue; }
                if (typeof this[sm] === 'function' && !this[sm]()) continue;
                this._popup_queue.enqueue({ key: key, priority: cfg.Priority | 0, callable: this[m].bind(this) });
            }
            // _enqueue_login_result_popup / _enqueue_progress_select_popup / _enqueue_account_deleted_popup (:638-645,
            // :833-941): không có AccountManager, bỏ
        },
        _try_trigger_direct_open: function () {                                       // :655-688
            var lv = level(), cfg = MDAB.unfinished_game_open, ab_val = cfg.value(), today_ses = st('get_today_session_count', [], 0);
            if (!st('try_consume_direct_open_gate', [], false)) {
                log('[UnfinishedOpen] SKIP reason=gate_consumed (level=' + lv + ' ab=' + ab_val + ' today_ses=' + today_ses + ')');
                return false;
            }
            if (lv < 50) { log('[UnfinishedOpen] SKIP reason=level<50 (level=' + lv + ' ab=' + ab_val + ')'); return false; }
            if (!this._has_valid_endgame_snapshot()) {
                var s = snapshot(), e = isEmpty(s);
                log('[UnfinishedOpen] SKIP reason=invalid_endgame (empty=' + e + ' snap_level=' + (e ? -1 : num(s.level, -1)) +
                    ' cur_level=' + lv + ' lives=' + (e ? -1 : num(s.lives, -1)) + ' placed=' + arrLen(s.placed_cats) +
                    ' prefill=' + arrLen(s.prefill_positions) + ' marks=' + arrLen(s.marks) + ' errors=' + arrLen(s.errors) + ')');
                return false;
            }
            if (!cfg.is_enabled()) { log('[UnfinishedOpen] SKIP reason=ab_control (ab=' + ab_val + ' level=' + lv + ')'); return false; }
            if (cfg.requires_non_first_session() && today_ses <= 1) {
                log('[UnfinishedOpen] SKIP reason=first_session (ab=' + ab_val + ' today_ses=' + today_ses + ')');
                return false;
            }
            if (!this._popup_queue.is_empty()) {
                log('[UnfinishedOpen] SKIP reason=popup_queue_not_empty (ab=' + ab_val + ' level=' + lv + ')');
                return false;
            }
            log('[UnfinishedOpen] TRIGGER (level=' + lv + ' ab=' + ab_val + ' today_ses=' + today_ses + ') -> waiting entry anim');
            this._trigger_direct_open();
            return true;
        },
        _has_valid_endgame_snapshot: function () {                                    // :698-700
            return ContinueEntryStats.has_player_progress(snapshot(), level());
        },
        _try_trigger_streak_push_open: function () {                                  // :747-761
            var click_src = api.pending_push_click;
            api.pending_push_click = StreakPushPending.NONE;
            if (click_src !== StreakPushPending.COLD_START_CLICK) return false;
            if (!this._has_valid_endgame_snapshot()) { log('[StreakPush] direct open skip: no valid endgame, stay on home'); return false; }
            var blockers = this._collect_streak_push_blockers(), keys = Object.keys(blockers);
            if (keys.length && !this._only_rank_open_blockers(blockers)) {
                log('[StreakPush] direct open skip: popups pending(' + JSON.stringify(keys) + '), stay on home');
                return false;
            }
            log('[StreakPush] direct open TRIGGER (blockers=' + JSON.stringify(keys) + ') -> waiting entry anim');
            this._trigger_direct_open();
            return true;
        },
        _collect_streak_push_blockers: function () {                                  // :769-773
            var out = {}, keys = this._popup_queue.pending_keys();
            for (var i = 0; i < keys.length; i++) out[keys[i]] = true;
            return out;
        },
        _only_rank_open_blockers: function (blockers) {                               // :780-791
            var like = 0, keys = Object.keys(blockers);
            for (var i = 0; i < keys.length; i++) {
                if (keys[i] === 'rank_open_popup') { like++; continue; }
                if (keys[i] === 'rank_reward_and_tryopen_popup') {
                    var sem = pendingReward() !== null || (C.getPendingEndSoloPodium() !== null && this._is_end_solo_podium_enabled());
                    if (!sem) like++;
                }
            }
            return like === keys.length;
        },
        _trigger_direct_open: function () {                                           // :798-799
            this.connect_managed(real(this._anim), 'animation_finished', this._on_direct_open_anim_finished_fn);
        },
        _on_direct_open_anim_finished: function (anim_name) {                         // :801-817
            if (anim_name !== 'MainInterface') return;
            this.disconnect_managed(real(this._anim), 'animation_finished', this._on_direct_open_anim_finished_fn);
            if (this._is_exiting || !this.is_showing()) {
                log('[UnfinishedOpen] anim finished but home not eligible (exiting=' + this._is_exiting + ' showing=' +
                    this.is_showing() + '), abort');
                return;
            }
            log('[UnfinishedOpen] entry anim finished -> exit_to_page(game, endgame_restore + from_direct_open)');
            this._exit_to_page('game', { level_index: level(), endgame_restore: true, from_direct_open: true });
        },
        _load_json_config: function (path) {                                          // :943-952 (nhúng sẵn)
            if (path === POPUP_CONFIG_PATH) return POPUP_CONFIG;
            if (path === AB_SWITCH_POPUP_CONFIG_PATH) return AB_SWITCH_ENTRIES;
            return [];
        },
        _find_popup_priority: function (key) {                                        // :954-958
            var list = this._load_json_config(POPUP_CONFIG_PATH);
            for (var i = 0; i < list.length; i++) if (String(list[i].Key || '') === key) return list[i].Priority | 0;
            return 0;
        },

        // ---------------------------------------------------------------- ab_switch_popup (:960-1316)
        _check_abtest_switch_trigger: function (trigger) {                            // :1004-1035
            var key = String(trigger.key || ''), bf = trigger.bf || [], af = trigger.af || [];
            if (!MDAB.is_app_start_dyed()) return false;
            var cfg = MDAB.find_config(key);
            if (!cfg) return false;
            var prev = cfg.get_prev_saved_group();
            if (prev === -1) return false;
            var current = cfg.peek_value() | 0;
            if (prev === current) return false;
            if (!(bf.indexOf(prev) >= 0 && af.indexOf(current) >= 0)) return false;
            return !this._is_switch_notice_suppressed(key);
        },
        _is_switch_notice_suppressed: function (key) {                                // :1046-1059
            if (key === 'dc_costume') return level() < DES.UNLOCK_LEVEL;
            return false;
        },
        _should_show_ab_switch_popup: function () {                                   // :1063-1082
            var entries = this._load_json_config(AB_SWITCH_POPUP_CONFIG_PATH), daily_streak_idx = 0;
            // StreakManager.get_pending_switch_page(): MDStreak giữ pending_switch_page (luôn 0 — nhóm không bao giờ đổi)
            var streak_page = typeof MDStreak !== 'undefined' && MDStreak ? (MDStreak.getState().pending_switch_page | 0) : 0;
            for (var i = 0; i < entries.length; i++) {
                var trigger = parseTriggerDsl(String(entries[i].Trigger || ''));
                if (String(trigger.trigger || '') !== 'abtest_switch') continue;
                if (String(trigger.key || '') === 'daily_streak') {
                    daily_streak_idx += 1;
                    if (streak_page > 0 && daily_streak_idx === streak_page) return true;
                } else if (this._check_abtest_switch_trigger(trigger)) return true;
            }
            return false;
        },
        /**
         * _show_ab_switch_popup (:1084-1212). AB (mọi khoá của ab_switch_popup_strategy.json): chỉ nhánh control — nhóm A/B
         * chốt không bao giờ đổi nên _should_show_ab_switch_popup luôn false (MDAB.get_prev_saved_group = nhóm hiện tại
         * hoặc -1; MDStreak.pending_switch_page luôn 0). Trang AB_SWITCH_POPUP + đổi / bù đạo cụ không port.
         */
        _show_ab_switch_popup: function (done) {
            log('MDHomePage: ab_switch_popup chi co o nhom A/B khac control, bo qua');
            if (done) done();
        },

        // ---------------------------------------------------------------- ad_reward_restored (:1318-1400)
        _should_show_ad_reward_restored: function () {                                // :1318-1332
            if (!st('has_pending_rewards', [], false)) return false;
            var prs = st('get_pending_rewards', [], []) || [], grantable = false;
            for (var i = 0; i < prs.length; i++) {
                if (restoreItemsForPosition(String((prs[i] || {}).source || '')).length) { grantable = true; break; }
            }
            if (!grantable) return false;
            return st('get_restore_remaining_today', [nowUnix()], 0) > 0;
        },
        _show_ad_reward_restored: function (done) {                                   // :1334-1400
            var self = this, fin = once(done);
            MDUI.after(HOME_RESTORE_DELAY, function () {
                if (self._is_exiting || !self.node.gvis) { api.last_restore_status = '延迟期间玩家已离开 home,放弃本次判定'; fin(); return; }
                if (!st('has_pending_rewards', [], false)) { api.last_restore_status = '无待补发奖励(漏奖队列为空)'; fin(); return; }
                var prs = st('get_pending_rewards', [], []) || [], grantable = [], i;
                for (i = 0; i < prs.length; i++) {
                    var items = restoreItemsForPosition(String((prs[i] || {}).source || ''));
                    if (items.length) grantable.push({ entry: prs[i], items: items });
                }
                if (!grantable.length) {
                    api.last_restore_status = '队列非空但无可补发道具(广告位非补发类)';
                    st('pop_all_pending_rewards', []);
                    fin();
                    return;
                }
                var remaining = st('get_restore_remaining_today', [nowUnix()], 0);
                if (remaining <= 0) {
                    api.last_restore_status = '今日不补发(已达上限或防刷未过,今日已补发 ' + st('get_restored_today_count', [], 0) + ' 次)';
                    fin();
                    return;
                }
                grantable.reverse();
                var to_grant = grantable.slice(0, remaining), by_kind = {}, order = [], granted = [];
                for (i = 0; i < to_grant.length; i++) {
                    for (var j = 0; j < to_grant[i].items.length; j++) {
                        var it = to_grant[i].items[j], gk = String(it.kind || '');
                        if (gk === '') continue;
                        if (by_kind[gk] === undefined) { by_kind[gk] = 0; order.push(gk); }
                        by_kind[gk] += it.count | 0;
                    }
                    granted.push(to_grant[i].entry);
                }
                var rewards = order.map(function (k) { return { kind: k, count: by_kind[k] | 0 }; });
                api.last_restore_status = '本批弹出 ' + to_grant.length + ' 次补发/' + rewards.length + ' 种道具(今日可发 ' + remaining +
                    ' 次, 队列可补 ' + grantable.length + ' 次)';
                var page = MDUI.show('ad_reward_restored', { rewards: rewards });
                if (!page) { fin(); return; }
                // page.collected(rewards) / page.closed (CONNECT_ONE_SHOT) = signal trên node trang
                var result = { done: false, collected: false, rewards: [] }, pn = page.node;
                var onCol = function (rc) { pn.off('collected', onCol); result.rewards = rc; result.collected = true; result.done = true; };
                var onClose = function () { pn.off('closed', onClose); result.done = true; };
                pn.on('collected', onCol);
                pn.on('closed', onClose);
                (function wait() {
                    if (!result.done) { MDUI.after(0, wait); return; }
                    if (result.collected) st('add_restored_today_count', [to_grant.length]);
                    st('remove_pending_rewards', [granted]);
                    MDUI.hide('ad_reward_restored');
                    fin();
                })();
            });
        },

        // ---------------------------------------------------------------- rank (:1410-1625)
        _should_show_rank_reward_and_tryopen_popup: function () {                    // :1410-1417
            if (!rk()) return false;
            if (pendingReward() !== null) return true;
            if (C.getPendingEndSoloPodium() !== null && this._is_end_solo_podium_enabled()) return true;
            if (MDRank.isOpenNotJoined()) return true;
            return false;
        },
        _show_rank_reward_and_tryopen_popup: function (done) {                       // :1419-1436
            var self = this, fin = once(done);
            var then = function () {
                MDUI.after(0, function () { MDUI.after(0, function () { self._show_rank_open_popup(fin); }); });
            };
            if (pendingReward() !== null) {
                MDUI.show('rank_activity_page');
                MDUI.awaitHidden('rank_activity_page', then);
            } else {
                this._run_end_solo_podium(true, function (shown) { if (!shown) { fin(); return; } then(); });
            }
        },
        _is_end_solo_podium_enabled: function () { return MDAB.podium_per_leaderboard.has_end_solo_podium(); },   // :1441-1442
        /**
         * _run_end_solo_podium(at_home) -> cb(bool) (:1448-1459). AB podium_per_leaderboard: chỉ nhánh control (0) — bục đơn
         * tắt nên luôn cb(false) trước khi cần begin / complete_end_solo_podium (MDRank chưa có hai hàm này).
         */
        _run_end_solo_podium: function (at_home, cb) {
            var pending = C.getPendingEndSoloPodium();
            if (pending === null) { cb(false); return; }
            if (!this._is_end_solo_podium_enabled()) { cb(false); return; }
            if (typeof MDRank.beginEndSoloPodium !== 'function' || !MDRank.beginEndSoloPodium()) { cb(false); return; }
            MDUI.show('rank_activity_solo_podium', { rank: num(pending.rank, 4) | 0 });
            MDUI.awaitHidden('rank_activity_solo_podium', function () {
                if (typeof MDRank.completeEndSoloPodium === 'function') MDRank.completeEndSoloPodium(at_home);
                cb(true);
            });
        },
        _on_rank_settle_ready: function () {                                          // :1477-1504
            var self = this;
            MDUI.after(0, function () {
                if (self._is_exiting || !self.node.gvis) return;
                if (C.getPendingEndSoloPodium() === null) return;
                if (!self._is_end_solo_podium_enabled()) { MDRank.notifySettlementDone(); return; }
                self._popup_queue.cancel('rank_settle');
                self._popup_queue.enqueue({ key: 'rank_settle', priority: self._find_popup_priority('rank_reward_and_tryopen_popup'),
                    callable: function (done) {
                        var fin = once(done);
                        if (self._is_exiting || !self.node.gvis) { fin(); return; }
                        self._run_end_solo_podium(true, function (shown) {
                            if (!shown) { fin(); return; }
                            self._show_rank_open_popup(fin);
                        });
                    } });
                if (!self._popup_queue.is_running()) self._popup_queue.flush();
            });
        },
        /** _should_show_vip_daily_gift (:1517-1518). AB is_vip: chỉ nhánh control (0) — không IAP / VIP (MDPurchase nếu có). */
        _should_show_vip_daily_gift: function () {
            return typeof MDPurchase !== 'undefined' && MDPurchase && typeof MDPurchase.can_claim_vip_daily_gift === 'function' ?
                !!MDPurchase.can_claim_vip_daily_gift() : false;
        },
        _show_vip_daily_gift: function (done) {                                       // :1520-1523
            if (this._is_exiting || !this.node.gvis || typeof MDVipDailyGiftFlow === 'undefined') { if (done) done(); return; }
            MDVipDailyGiftFlow.run(done || function () {});
        },
        _should_show_rank_open_popup: function () {                                   // :1527-1535
            if (!rk() || !MDRank.isOpenNotJoined()) return false;
            if (this._rank_popup_pending) return false;
            var ex = MDUI.getUi('rank_activity_open_popup');
            if (ex && ex.node.gvis) return false;
            return true;
        },
        _show_rank_open_popup: function (done) {                                      // :1537-1590
            var self = this, fin = once(done);
            if (!rk() || !MDRank.isOpenNotJoined()) { fin(); return; }
            if (this._rank_popup_pending) { fin(); return; }
            var ex = MDUI.getUi('rank_activity_open_popup');
            if (ex && ex.node.gvis) { fin(); return; }
            this._rank_popup_pending = true;
            MDUI.after(0.1, function () {
                var i = 0;
                (function wait() {
                    if (i < 60 && !(self._is_exiting || self.node.gvis)) { i++; MDUI.after(0, wait); return; }
                    if (self._is_exiting || !self.node.gvis) { self._rank_popup_pending = false; fin(); return; }
                    var dlg = MDUI.show('rank_activity_open_popup');
                    if (!dlg) { self._rank_popup_pending = false; fin(); return; }
                    MDUI.awaitHidden('rank_activity_open_popup', function () {
                        self._rank_popup_pending = false;
                        MDRank.confirmParticipation();
                        if (self._is_exiting || !self.node.gvis) { fin(); return; }
                        var is_first = MDRank.getPeriodCount() === 1;
                        if (!(is_first || !!call(dlg, 'was_started'))) { fin(); return; }
                        var go = function () { self._enter_main_level_covering(); fin(); };
                        if (is_first && prof('is_identity_default', [], true)) {
                            var profile = MDUI.show('profile', { from_rank_open_guide: true });
                            var after = function () {
                                if (self._avatar_cell) call(self._avatar_cell, 'set_self');
                                if (self._is_exiting || !self.node.gvis) { fin(); return; }
                                go();
                            };
                            if (profile) MDUI.awaitHidden('profile', after); else after();
                            return;
                        }
                        go();
                    });
                })();
            });
        },
        request_rank_open_popup: function () { this._show_rank_open_popup(); },     // :1595-1596
        /**
         * _should_show_rank_frame_unlock_popup (:1604-1610): ProfileService (MDProfile) nếu có, không thì theo hồ sơ host
         * mà MDRank dùng (homePopups có khoá này khi chưa bù bậc khung và get_max_unlocked_form() > 0).
         */
        _should_show_rank_frame_unlock_popup: function () {
            if (!MDAB.rank_1st_frame.is_enabled()) return false;
            if (typeof MDProfile !== 'undefined' && MDProfile && typeof MDProfile.is_frame_tier_backfill_done === 'function') {
                if (MDProfile.is_frame_tier_backfill_done()) return false;
                return prof('get_max_unlocked_form', [], 0) > 0;
            }
            return !!this._rank_frame_unlock_entry();
        },
        _rank_frame_unlock_entry: function () {
            if (!rk()) return null;
            var list = MDRank.homePopups() || [];
            for (var i = 0; i < list.length; i++) if (list[i].key === 'rank_frame_unlock_popup') return list[i];
            return null;
        },
        _show_rank_frame_unlock_popup: function (done) {                              // :1616-1625
            var fin = once(done);
            if (!this._should_show_rank_frame_unlock_popup()) { fin(); return; }
            var e = this._rank_frame_unlock_entry() || {};
            var page = MDUI.show('rank_frame_unlock');
            if (!page || typeof page.show_frame_tier_only !== 'function') {
                log('HomePage: RANK_FRAME_UNLOCK page missing show_frame_tier_only');
                fin();
                return;
            }
            page.show_frame_tier_only(prof('get_max_unlocked_form', [], num(e.form, 0)), prof('get_first_place_wins', [], num(e.wins, 0)),
                'RANK_TIER_CELE');
            MDUI.awaitHidden('rank_frame_unlock', fin);
        },
        _on_rank_period_opened: function () {},                                      // :1631-1632 (pass)

        on_hide: function () {                                                        // :1641-1648
            this._lobby_fx_stop();
            this._popup_queue.clear();
            var cells = [this._streak_cell, this._streak_mini_cell, this._streak_top_cell];
            for (var i = 0; i < cells.length; i++) if (cells[i] && typeof cells[i].reset_icon === 'function') cells[i].reset_icon();
            this.node.setVisibleG(false);
        },
        _set_streak_cell_visible: function (cell, vis) {                              // :1655-1664
            if (!cell) return;
            var ctrl = cell.node;
            if (!vis && ctrl.gvis && typeof cell.reset_icon === 'function') cell.reset_icon();
            var became_visible = vis && !ctrl.gvis;
            ctrl.setVisibleG(vis);
            if (became_visible && typeof cell.on_show === 'function') cell.on_show({});
        },
        _update_countdown: function () {                                              // :1670-1677
            DES.ensure_max_daily_advanced();
            this._refresh_daily_btn_state();
            this._countdown_label.setText(DES.countdown_text());
            this._apply_dc_number_time_layout();
            this._sync_players_row_canvas_rect();
            C.playersRowOf(this._daily_players_row).refresh(DES.compute_state());
        },
        _roll_dc_players_avatars: function () {                                       // :1682-1685
            C.playersRowOf(this._daily_players_row).roll_avatars();
            if (this._dc_cell && typeof this._dc_cell.roll_players_avatars === 'function') this._dc_cell.roll_players_avatars();
        },

        // ============================================================== nút (:1691-1876)
        _on_back_request: function () {                                              // :1691-1694
            // PANDOKU (anh 08/12 "sửa phím back"): Back cứng = nút Back tròn góc trên trái (về danh sách game portal), bỏ
            // hộp Quit của gốc. Settings / Levels / popup đang mở thì MDUI.backButton đã đóng nó trước, không tới đây.
            var setting = MDUI.getUi('setting');                                     // giữ chặn của gốc (:1697-1698)
            if (setting && setting.node && setting.node.gvis) return;
            this._on_home_back_btn_pressed();
        },
        _request_quit_confirm: function () {                                          // :1696-1701
            var setting = MDUI.getUi('setting');
            if (setting && setting.node && setting.node.gvis) return;
            MDUI.show('confirm', { on_confirm: function () { MDController.quit(); } });   // get_tree().quit()
        },
        /** PANDOKU (anh 01/11): nút Levels: danh sách level (chơi lại màn đã qua). */
        _on_levels_btn_pressed: function () {
            if (this._is_exiting) return;
            C.vib('START_BTN');
            MDUI.show('levels');
        },
        /** Trang Levels chọn màn: màn hiện tại = như nút Level; màn đã qua = lượt chơi lại (không đổi tiến độ). */
        md_play_level: function (lv) {
            lv = lv | 0;
            if (lv <= 0 || this._is_exiting) return;
            MDUI.hideAllExcept(['home', 'game']);
            if (lv >= level()) this.enter_main_level();
            else this._exit_to_page('game', { level_index: lv, replay: true });
        },
        /** PANDOKU (anh 01/11): nút Back tròn góc trên trái = về danh sách game portal (như game khác, thay tấm Back to Menu). */
        _on_home_back_btn_pressed: function () {
            if (this._is_exiting) return;
            C.vib('SETTINGS_BTN');
            MDController.quit();
        },
        /** PANDOKU (anh 01/11): nút Cheat cạnh Back (gói test): mở thẳng bảng cheat. */
        _on_home_cheat_btn_pressed: function () {
            if (typeof MDSettingPage === 'undefined' || !MDSettingPage.cheatPkg()) return;
            C.vib('SETTINGS_BTN');
            MDUI.show('setting', { cheat: true });
        },
        _on_settings_btn_pressed: function () {                                       // :1703-1706
            C.vib('SETTINGS_BTN');
            MDUI.show('setting');
        },
        _on_avatar_btn_pressed: function () {                                         // :1709-1721 (fire-and-forget)
            var self = this;
            C.vib('AVATAR_BTN');
            var page = MDUI.show('profile');
            if (!page) return;
            MDUI.awaitHidden('profile', function () {
                if (self._avatar_cell) call(self._avatar_cell, 'set_self');
                self._refresh_avatar_red_dot();
            });
        },
        _on_profile_display_changed: function () {                                   // :1725-1728
            if (this._avatar_cell) call(this._avatar_cell, 'set_self');
            this._refresh_avatar_red_dot();
        },
        _refresh_avatar_red_dot: function () {                                        // :1734-1737
            if (!this._avatar_cell) return;
            call(this._avatar_cell, 'set_red_dot', [!!prof('has_frame_red_dot', [], false) ||
                (MDAB.dc_costume.has_costume() && !!prof('has_costume_red_dot', [], false))]);
        },
        /** get_profile_entry_center() -> [x, y] canvas (:1741-1742). */
        get_profile_entry_center: function () {
            var pe = real(this._profile_entry), g = MDLayout.globalPos(pe);
            return [g[0] + pe.gw * 0.5, g[1] + pe.gh * 0.5];
        },
        play_profile_shake: function () { if (this._avatar_cell) call(this._avatar_cell, 'play_shake'); },   // :1745-1747
        _rank_entry_cells: function () { return [this._rank_cell, this._rank_mini_cell, this._rank_left_cell]; },
        /** get_rank_entry_center() -> [x, y] canvas tâm ô rank đang hiện, không có thì [0, 0] (:1767-1775). */
        get_rank_entry_center: function () {
            var cells = this._rank_entry_cells();
            for (var i = 0; i < cells.length; i++) {
                var c = cells[i];
                if (c && C.alive(c.node) && c.node.isVisibleInTree()) {
                    var r = MDWidgets.globalRect(c.node);
                    return [(r[0] + r[2]) * 0.5, (r[1] + r[3]) * 0.5];
                }
            }
            log('HomePage.get_rank_entry_center: khong co o rank nao dang hien, tra (0, 0)');
            return [0, 0];
        },
        /** get_rank_entry_cell() -> node ô rank đang hiện | null (:1781-1786). */
        get_rank_entry_cell: function () {
            var cells = this._rank_entry_cells();
            for (var i = 0; i < cells.length; i++) {
                var c = cells[i];
                if (c && C.alive(c.node) && c.node.isVisibleInTree()) return c.node;
            }
            return null;
        },
        is_rank_entry_left_side: function () {                                       // :1791-1797
            var c = this._rank_left_cell;
            return !!c && C.alive(c.node) && c.node.isVisibleInTree();
        },
        _on_start_btn_pressed: function () {                                          // :1799-1804
            C.vib('START_BTN');
            MDUI.hideAllExcept(['home', 'game']);
            this.enter_main_level();
        },
        enter_main_level: function () {                                               // :1807-1809 (Tracker bỏ)
            if (this._md_to_tutorial_if_needed()) return;
            if (level() > MD_MAX_LEVEL) { MDUI.show('levels'); return; }               // PANDOKU: hết 200 màn
            this._exit_to_page('game', { level_index: level() });
        },
        /** PANDOKU (anh 08/12): Back cứng ở hướng dẫn về sảnh -> chơi tiếp thì vào lại hướng dẫn (cờ is_tutorial_done chưa bật). */
        _md_to_tutorial_if_needed: function () {
            if (typeof MDState === 'undefined' || MDState.is_tutorial_done()) return false;
            MDUI.show('tutorial');
            if (this.is_showing()) MDUI.hide('home');
            return true;
        },
        _enter_main_level_covering: function () {                                     // :1813-1817
            if (this._md_to_tutorial_if_needed()) return;
            MDUI.show('game', { level_index: level() });
            if (this.is_showing()) MDUI.hide('home');
        },
        _on_daily_btn_pressed: function () {                                          // :1819-1829
            var self = this;
            DES.handle_click(this, function () { self._exit_to_page('daily_game', {}); }, function () {
                MDDcReplayFlow.open_confirm(self, function () { self._exit_to_page('daily_game', MDDcReplayFlow.enter_params()); });
            });
        },
        /** _exit_to_page(page_name, params) (:1836-1850): chạy phần "disappear" của MainInterface, tới Entry thì mở trang mới. */
        _exit_to_page: function (page_name, params) {
            if (this._is_exiting) return;
            this._is_exiting = true;
            this._pending_page = page_name;
            this._pending_params = params;
            var p = this._anim_player(), self = this;
            var mE = num(p.mark('MainInterface', 'Entry'), 0), mD = num(p.mark('MainInterface', 'disappear'), 0);
            var entry_delay = Math.max(0.0, mE - mD), anim_finish_delay = Math.max(0.0, p.length('MainInterface') - mD);
            p.playSection('MainInterface', 'disappear', '');
            // Godot play_section (LOOP_NONE) kẹp vị trí vào [start, end] của đoạn mới; MDAnim đang chạy thì giữ vị trí cũ
            // -> bấm khi phần vào chưa xong thì nhảy tới đầu "disappear" như Godot (animation_player.cpp)
            if (p.isPlaying() && p.name === 'MainInterface' && p.t < p.st - 1e-9) p.seek(p.st, true);
            MDUI.after(entry_delay, function () {
                self._on_entry_reached();
                MDUI.after(Math.max(0.0, anim_finish_delay - entry_delay), function () { self._on_anim_finished('MainInterface'); });
            });
        },
        _on_entry_reached: function () {                                              // :1852-1864
            if (this._new_page_node !== null || !C.alive(this.node)) return;
            this._new_page_node = MDUI.show(this._pending_page, this._pending_params);
            if (!this._new_page_node) return;
            if (this._new_page_node.node) {
                this.node.setZ((this._new_page_node.node.gz | 0) + 1);
                C.playersRowOf(this._daily_players_row).sync_now();
            }
        },
        _on_anim_finished: function () {                                             // :1866-1876
            if (this._new_page_node === null) return;
            var dest = this._new_page_node;
            if (dest && typeof dest.is_showing === 'function' && !dest.is_showing()) return;
            MDUI.hide('home');
        },

        // ============================================================== nút Daily Challenge (:1895-2259)
        /**
         * _apply_dc_number_time_layout (:1923-2054). AB dc_number: chỉ nhánh control (0) — AB-CONFIG.md chốt dc_number=0 nên
         * want luôn 0: lần đầu nhánh khôi phục chỉ ghi lại đúng giá trị .tscn vừa chụp + follow_host(null) (:2012-2054).
         * Nhánh 1 (giờ + hàng người chơi vào trong nút, :1965-2011) không port.
         */
        _apply_dc_number_time_layout: function () {
            var want = MDAB.dc_number.is_count_visible() ? 1 : 0;
            if (want === this._dc_in_btn_state) return;
            this._dc_in_btn_state = want;
            if (want === 1) { log('MDHomePage: dc_number=1 (gio trong nut) chua port'); return; }
            C.playersRowOf(this._daily_players_row).follow_host(null);
        },
        _sync_players_row_canvas_rect: function () {                                  // :2064-2074
            var row = cur(this._daily_players_row);
            if (!row || !row.P.top_level) return;
            var db = real(this._daily_btn);
            if (!db.gParent) return;
            var g = MDLayout.globalPos(db);
            row.setProp('offset_left', g[0]);
            row.setProp('offset_right', g[0] + db.gw);
            row.setProp('offset_top', g[1] + DC_IN_BTN_PLAYERS_TOP);
            row.setProp('offset_bottom', g[1] + DC_IN_BTN_PLAYERS_BOTTOM);
        },
        _refresh_daily_btn_state: function () {                                       // :2079-2137
            var S = DES.State, s = DES.compute_state(), bg = this._daily_bg;
            if (this._daily_panda_pill) setVis(this._daily_panda_pill, s === S.LOCKED);
            if (s === S.LOCKED) {
                setStyle(bg, 'normal', SB_LOCKED);
                setStyle(bg, 'pressed', SB_LOCKED);
                setStyle(bg, 'hover', SB_LOCKED);
                setVis(this._daily_shadow, false);
                setVis(this._daily_lock_icon, true);
                setVis(this._daily_unlock_box, false);
                setVis(this._daily_done_tag, false);
                setVis(this._daily_top_tag, false);
                setVis(this._countdown_tag, false);
            } else if (s === S.DONE || s === S.REPLAY) {
                setStyle(bg, 'normal', SB_DONE_N);
                setStyle(bg, 'pressed', SB_DONE_P);
                setStyle(bg, 'hover', SB_DONE_N);
                setVis(this._daily_shadow, true);
                setVis(this._daily_lock_icon, false);
                setVis(this._daily_unlock_box, true);
                setVis(this._daily_done_tag, true);
                setVis(this._daily_top_tag, true);
                setVis(this._countdown_tag, false);
                this._daily_done_time.setText(DES.done_time_text());
                this._daily_top_label.setText(DES.done_rank_text());
                setVis(this._daily_paw, DAILY_PAW_ENABLED);
                if (DAILY_PAW_ENABLED) this._daily_paw.setProp('texture', this._daily_paw_tex_lit);
                MDUI.after(0, this._update_top_tag_layout_fn);                        // call_deferred
            } else {
                if (this._daily_sf_normal) {
                    setStyle(bg, 'normal', this._daily_sf_normal);
                    setStyle(bg, 'pressed', this._daily_sf_pressed);
                    setStyle(bg, 'hover', this._daily_sf_normal);
                }
                setVis(this._daily_shadow, true);
                setVis(this._daily_lock_icon, false);
                setVis(this._daily_unlock_box, true);
                setVis(this._daily_done_tag, false);
                setVis(this._daily_top_tag, false);
                setVis(this._countdown_tag, true);
                setVis(this._daily_paw, DAILY_PAW_ENABLED);
                if (DAILY_PAW_ENABLED) this._daily_paw.setProp('texture', this._daily_paw_tex_dim);
            }
            this._refresh_daily_cat_head();
        },
        /**
         * _refresh_daily_cat_head (:2185-2221). AB dc_costume: chỉ nhánh control (0) — has_costume() false nên ẩn đầu mèo;
         * nhánh costume (CostumeIcon / CostumeSkin / Spine, :2202-2233) không port.
         */
        _refresh_daily_cat_head: function () {
            if (!this._daily_cat_icon) return;
            var has_cat = MDAB.dc_costume.has_costume() && DES.compute_state() !== DES.State.LOCKED;
            this._apply_daily_btn_cat_layout(has_cat);
            if (has_cat) log('MDHomePage: dc_costume=1 (dau meo) chua port');
            setVis(this._daily_cat_icon, false);
            setVis(this._daily_cat_shadow, false);
            if (this._daily_cat_spine) setVis(this._daily_cat_spine, false);
        },
        _apply_daily_btn_cat_layout: function (has_cat) {                             // :2254-2259
            if (this._daily_cat_wrap) setVis(this._daily_cat_wrap, has_cat);
            if (this._daily_btn) this._daily_btn.setText(has_cat ? '' : DAILY_BTN_TEXT_KEY);
        },
        _update_top_tag_layout: function () {                                         // :2267-2287
            var lbl = this._daily_top_label, tag = this._daily_top_tag;
            if (!C.alive(this.node)) return;
            var f = C.fontOf(lbl), fs = num(lbl.get('theme_override_font_sizes/font_size'), 16);
            var lbl_w = Math.max(Math.ceil(C.strW(C.txtOf(lbl), f, fs)), 151.0);
            var tag_w = 2.0 * lbl_w - 100.0, tag_x = (619.0 + 202.0) - tag_w;
            tag.setProp('position', [tag_x, -31.0]);
            tag.setProp('size', [tag_w, 70.0]);
            lbl.setProp('position', [30.0, 0.0]);
            lbl.setProp('size', [lbl_w, 70.0]);
        },

        // ============================================================== bố cục ô theo home_entry_shape (:2298-2633)
        _apply_entry_shape_pos: function () {                                         // :2298-2319
            var shape_root = this._shape_root(), solo = !hasHomeEntry();
            this._place(this._streak_slot, solo ? ['StreakSoloPos', 'StreakPos'] : ['StreakPos'], shape_root);
            this._place(this._dc_slot, solo ? ['DcSoloPos', 'DcPos'] : ['DcPos'], shape_root);
            this._place(this._rank_slot, ['RankPos'], shape_root);
            this._place(this._side_bar_left, ['SideBarLeftPos'], shape_root);
            this._place(this._side_bar_right, ['SideBarRightPos'], shape_root);
            this._place(this._loge, ['LogoPos'], shape_root);
        },
        _place: function (target, names, shape_root) {                                // :2344-2356
            if (!target) return;
            this._snapshot_pos_origin(target);
            if (shape_root) {
                for (var i = 0; i < names.length; i++) {
                    var mark = shape_root.find(names[i]);
                    if (mark && C.isCI(mark)) {
                        this._write_offsets(target, OFFS.map(function (k) { return num(mark.getProp(k), 0); }));
                        return;
                    }
                }
            }
            this._write_offsets(target, this._pos_origin[target.gName]);
        },
        _snapshot_pos_origin: function (target) {                                     // :2361-2366 (khoá theo tên: chỗ giữ / node thật)
            if (this._pos_origin[target.gName]) return;
            this._pos_origin[target.gName] = OFFS.map(function (k) { return num(target.getProp(k), 0); });
        },
        _write_offsets: function (target, v) {                                        // :2370-2378
            var t = cur(target);
            for (var i = 0; i < OFFS.length; i++) t.setProp(OFFS[i], v[i]);
            if (!t.lazy && t.gParent && !t.gParent.isContainer) t._anchorLayout();     // Godot đổi offset là có rect ngay
        },
        _apply_entry_shape_cells: function () {                                       // :2400-2460
            var cfg = MDAB.home_entry_shape, shape = cfg.get_shape();
            var is_control = shape === cfg.VALUE_CURRENT_WIDGET, rank_on = hasHomeEntry(), is_side = shape === cfg.VALUE_RANK_SIDE;
            var want_dc_big = !cfg.has_daily_btn();
            setVis(this._daily_btn, false);                                           // PANDOKU lõi (anh 01/11): bỏ Daily Challenge
            if (this._dc_cell) this._dc_cell.node.setVisibleG(want_dc_big);
            var streak_top = shape === cfg.VALUE_ICON_TOP || shape === cfg.VALUE_RANK_SIDE;
            if (!is_control) {
                if (this._streak_cell) this._set_streak_cell_visible(this._streak_cell, !streak_top);
                if (this._streak_mini_cell) this._set_streak_cell_visible(this._streak_mini_cell, false);
                if (this._rank_mini_cell) this._rank_mini_cell.node.setVisibleG(false);
            }
            // PANDOKU 02/11: ô streak trên (StreakIconSlot trong Root/home_page_slot đã ẩn) không dựng — layout + ảnh đã xoá
            if (rank_on && !is_side && !is_control) {
                if (!this._rank_cell) {
                    this._rank_cell = this.create_child(SCENES.RANK_ENTRY_CELL, {});
                    this._mount_into_slot(this._rank_cell, this._rank_slot);
                }
                this._rank_cell.node.setVisibleG(true);
                this._rank_cell.on_show({});
            } else if (this._rank_cell) this._rank_cell.node.setVisibleG(false);
            if (rank_on && is_side) {
                if (!this._rank_left_cell) {
                    this._rank_left_cell = this.create_child(SCENES.RANK_LEFT_ENTRY_CELL, {});
                    this._mount_into_container(this._rank_left_cell, this._side_bar_left);
                }
                this._rank_left_cell.node.setVisibleG(true);
                this._rank_left_cell.on_show({});
            } else if (this._rank_left_cell) this._rank_left_cell.node.setVisibleG(false);
            if (SIDE_BAR_DC_ENABLED && is_side) {
                if (!this._dc_left_cell) {
                    this._dc_left_cell = this.create_child(SCENES.DC_LEFT_ENTRY_CELL, {});
                    this._mount_into_container(this._dc_left_cell, this._side_bar_right);
                }
                this._dc_left_cell.node.setVisibleG(true);
                this._dc_left_cell.on_show({});
            } else if (this._dc_left_cell) this._dc_left_cell.node.setVisibleG(false);
        },
        _align_daily_btn_under_start: function () {                                  // :2479-2490
            MDLayout.flush(MDUI.root());                                              // rect hiện tại (Godot bố cục ngay)
            var bg = this._start_btn.find('Root/Bg');
            var ref = MDWidgets.globalRect(bg ? real(bg) : this._start_btn), r = MDWidgets.globalRect(this._daily_btn);
            var dx = (ref[0] + ref[2]) * 0.5 - (r[0] + r[2]) * 0.5, dy = (ref[3] + DAILY_BTN_GAP) - r[1];
            var db = real(this._daily_btn);
            db.setProp('offset_left', num(db.getProp('offset_left'), 0) + dx);
            db.setProp('offset_right', num(db.getProp('offset_right'), 0) + dx);
            db.setProp('offset_top', num(db.getProp('offset_top'), 0) + dy);
            db.setProp('offset_bottom', num(db.getProp('offset_bottom'), 0) + dy);
            db._anchorLayout();
            this._sync_players_row_canvas_rect();
            var lb = this._levels_btn ? real(this._levels_btn) : null;                // PANDOKU (anh 01/11): Levels đứng chỗ Daily
            if (lb) {                                                                 // cỡ riêng, tâm ngang + đỉnh như Daily
                var lw = num(lb.getProp('offset_right'), 0) - num(lb.getProp('offset_left'), 0);
                var lh = num(lb.getProp('offset_bottom'), 0) - num(lb.getProp('offset_top'), 0);
                var cx = (num(db.getProp('offset_left'), 0) + num(db.getProp('offset_right'), 0)) / 2.0;
                var top = num(db.getProp('offset_top'), 0);
                lb.setProp('offset_left', cx - lw / 2.0);
                lb.setProp('offset_right', cx + lw / 2.0);
                lb.setProp('offset_top', top);
                lb.setProp('offset_bottom', top + lh);
                lb._anchorLayout();
            }
        },

        // ============================================================== PANDOKU: hiệu ứng mở sảnh (LOBBY_FX)
        _lobby_fx_start: function () {
            this._lobby_fx_stop();
            if (typeof MDTween === 'undefined') return;
            var n = this.node, play = real(this._start_btn), lv = this._levels_btn ? real(this._levels_btn) : null;
            var ropes = [real(n.find('Root/PandaRopeL')), real(n.find('Root/PandaRopeR'))];
            if (!play || !lv || !ropes[0] || !ropes[1]) return;
            var F = LOBBY_FX, self = this, TR = MDTween.TRANS, EA = MDTween.EASE;
            var R = Math.max(1, ropes[0].gh - F.rope_lash_in);                      // đỉnh dây -> chỗ quấn trên Levels
            var fx = this._lobby_fx = { play: play, lv: lv, ropes: ropes, R: R, tweens: [],
                pb: [play.gx, play.gy], lb: [lv.gx, lv.gy], loop: 0 };
            for (var i = 0; i < 2; i++) ropes[i].setProp('pivot_offset', [ropes[i].gw / 2.0, 0]);
            function track(tw) { fx.tweens.push(tw); return tw; }
            function setPlay(v) { play.setPos(fx.pb[0], fx.pb[1] - v); }
            function setRope(u) {
                for (var k = 0; k < 2; k++) ropes[k].setScaleG(1, u);
                lv.setPos(fx.lb[0], fx.lb[1] - (1 - u) * R);
            }
            setPlay(F.play_drop);
            setRope(F.rope_u0);
            var t1 = track(MDTween.create(n));
            t1.tweenInterval(F.play_t0);
            t1.tweenMethod(setPlay, F.play_drop, 0, F.play_dur).setTrans(TR.BACK).setEase(EA.OUT);
            var t2 = track(MDTween.create(n));                                       // chạm đáy lần đầu ~45 % BACK OUT
            t2.tweenInterval(F.play_t0 + F.play_dur * 0.45);
            t2.tweenCallback(function () { self._lobby_sparkle(play, fx.pb, F.play_sparks, 0); });
            var t3 = track(MDTween.create(n));
            t3.tweenInterval(F.rope_t0);
            t3.tweenMethod(setRope, F.rope_u0, 1, F.rope_dur).setTrans(TR.BACK).setEase(EA.OUT);
            t3.tweenCallback(function () {
                self._lobby_sparkle(lv, fx.lb, F.lv_sparks, F.play_sparks.length);
                self._lobby_swing_start();
            });
        },
        /** Lắc tắt dần rồi đung đưa nhẹ mãi: góc dây a(t) = (idle + (kick - idle) e^(-t/decay)) sin(2 pi t / chu kỳ). */
        _lobby_swing_start: function () {
            var fx = this._lobby_fx;
            if (!fx) return;
            var F = LOBBY_FX, D2R = Math.PI / 180, P = F.period_sec, len = P * LOBBY_SWING_LOOP_PERIODS;
            var tw = MDTween.create(this.node).setLoops();
            tw.tweenMethod(function (t) {
                var tt = t + fx.loop * len;
                var amp = F.idle_deg + (F.kick_deg - F.idle_deg) * Math.exp(-tt / F.decay_sec);
                var a = amp * Math.sin(2 * Math.PI * tt / P) * D2R;
                fx.ropes[0].setRotG(a);
                fx.ropes[1].setRotG(a);
                // y xuống, xoay + a (chiều kim đồng hồ): đáy dây dời (-R sin a, -R (1 - cos a))
                fx.lv.setPos(fx.lb[0] - fx.R * Math.sin(a), fx.lb[1] - fx.R * (1 - Math.cos(a)));
                fx.lv.setRotG(a * F.tilt_k);
            }, 0, len, len);
            tw.on('loop_finished', function () { fx.loop += 1; });
            fx.tweens.push(tw);
        },
        /** Sao lấp lánh (ảnh có sẵn effect/texture/star) quanh khung nút: phồng BACK OUT 30 % rồi co, xoay 90 độ. */
        _lobby_sparkle: function (btn, base, list, first) {
            var fx = this._lobby_fx, sp = this._lobby_spark_nodes();
            if (!fx || !sp) return;
            var F = LOBBY_FX, w = btn.gw, h = btn.gh;
            for (var i = 0; i < list.length && first + i < sp.length; i++) {
                (function (s, L) {
                    s.setPos(base[0] + L[0] * w, base[1] + L[1] * h);
                    s.gsx = s.gsy = 0.01; s.grot = 0; s._applyXf();
                    var tw = MDTween.create(s);
                    tw.tweenInterval(L[3]);
                    tw.tweenCallback(function () { s.setVisibleG(true); });
                    tw.tweenMethod(function (u) {
                        var k;
                        if (u < 0.3) { var x = u / 0.3 - 1; k = 1 + 2.70158 * x * x * x + 1.70158 * x * x; }
                        else { var y = (u - 0.3) / 0.7; k = 1 - y * y; }
                        s.gsx = s.gsy = Math.max(0.01, k * L[2]);
                        s.grot = u * Math.PI / 2;
                        s._applyXf();
                    }, 0, 1, F.spark_dur);
                    tw.tweenCallback(function () { s.setVisibleG(false); });
                    fx.tweens.push(tw);
                })(sp[first + i], list[i]);
            }
        },
        _lobby_spark_nodes: function () {
            if (this._lobby_sparks) return this._lobby_sparks;
            var root = real(this.node.find('Root'));
            if (!root || !root.sc) return null;
            var out = [];
            for (var i = 0; i < LOBBY_FX.spark_n; i++) {
                var tex = MDLayout.texRes(root, LOBBY_FX.spark_tex[i % LOBBY_FX.spark_tex.length]);
                var s = new MDLayout.Node({ n: 'LobbySpark' + i, t: 'Sprite2D', p: { texture: tex, visible: false } },
                    root.sc, root.owner || root);
                root.gAdd(s);
                s.applyZ();
                s._applyXf();
                MDLayout.runReady(s);
                out.push(s);
            }
            this._lobby_sparks = out;
            return out;
        },
        // ============================================================== PANDOKU: logo + gấu NPC sảnh (LOBBY_NPC)
        /** Dựng một lần dưới Background (sau PandaBg): gấu, 4 mặt, sao, logo (trên cùng). */
        _lobby_npc_nodes: function () {
            var c = this._lobby_npc;
            if (c && !c.logo._gdead) return c;
            var bg = real(this.node.find('Background')), pbg = bg ? real(bg.find('PandaBg')) : null;
            if (!bg || !bg.sc || !pbg) return null;
            var L = LOBBY_NPC;
            function mk(name, path, hidden) {
                var s = new MDLayout.Node({ n: name, t: 'Sprite2D', p: { texture: MDLayout.texRes(bg, path), visible: !hidden } },
                    bg.sc, bg.owner || bg);
                bg.gAdd(s);
                s.applyZ();
                s._applyXf();
                MDLayout.runReady(s);
                if (hidden) s.setVisibleG(false);
                return s;
            }
            c = { bg: pbg, body: mk('PandaNpc', L.npc_tex), faces: {}, stars: [] };
            for (var k in L.faces) {
                if (!L.faces.hasOwnProperty(k)) continue;
                var f = mk('PandaNpcFace_' + k, L.face_tex.replace('%s', k), true), b = L.faces[k];
                f._npcOff = [(b[0] + b[2]) / 2.0 - L.npc_rect[2] / 2.0, (b[1] + b[3]) / 2.0 - L.npc_rect[3]];
                f._npcA = 0;
                c.faces[k] = f;
            }
            c.body._npcOff = [0, -L.npc_rect[3] / 2.0];
            for (var i = 0; i < L.stars.length; i++) c.stars.push(mk('PandaNpcStar' + i, L.star_tex, true));
            c.logo = mk('PandaLogoD', L.logo_tex);
            this._lobby_npc = c;
            return c;
        },
        /** Dáng tại thời điểm t (s từ lúc vào sảnh); t < 0: dáng nghỉ (đã vào xong, không hành động). */
        _lobby_npc_apply: function (t) {
            var c = this._lobby_npc;
            if (!c || c.logo._gdead) return;
            var L = LOBBY_NPC, W = c.bg.gw, H = c.bg.gh, k = Math.max(W / L.bg_wh[0], H / L.bg_wh[1]);
            function X(x) { return W / 2.0 + (x - L.bg_wh[0] / 2.0) * k; }
            function Y(y) { return H / 2.0 + (y - L.bg_wh[1] / 2.0) * k; }
            var rest = t < 0, TW = 2 * Math.PI, i;
            if (rest) t = 0;
            // ---- logo: rơi nảy rồi nổi nhẹ
            var lr = L.logo_rect, lu = rest ? 1 : clamp01((t - L.logo_in[0]) / L.logo_in[2]);
            var lf = rest ? 0 : Math.sin(TW * t / L.logo_float[1]);
            c.logo.setPos(X(lr[0] + lr[2] / 2.0), Y(lr[1] + lr[3] / 2.0 + L.logo_dy - L.logo_in[1] * (1 - backOut(lu)) +
                L.logo_float[0] * lf));
            var ls = k * (1 + L.logo_float[2] * Math.sin(TW * t / L.logo_float[1] + 1.2) * (rest ? 0 : 1));
            c.logo.setScaleG(ls, ls);
            c.logo.setModulate([1, 1, 1, clamp01(lu / 0.25)]);
            // ---- gấu: bật lên, thở, lắc, nhảy, gật khi nhai
            var nu = rest ? 1 : clamp01((t - L.npc_in[0]) / L.npc_in[1]);
            var pop = L.npc_in[2] + (1 - L.npc_in[2]) * backOut(nu);
            var br = rest ? 0 : Math.sin(TW * t / L.breath[0]);
            var sx = 1 - L.breath[2] * br, sy = 1 + L.breath[1] * br;
            var rot = rest ? 0 : L.sway[0] * Math.PI / 180 * Math.sin(TW * t / L.sway[1]);
            var hopY = 0, faces = {}, ct = -1, sq, v;
            if (!rest && t < L.npc_laugh) faces.laugh = Math.min(1, (L.npc_laugh - t) / L.face_fade);
            if (!rest && t >= L.cycle_t0) {
                ct = (t - L.cycle_t0) % L.cycle;
                for (i = 0; i < L.seq.length; i++) {
                    var q = L.seq[i];
                    if (ct >= q[0] && ct < q[0] + q[1]) faces[q[2]] = Math.min(1, (ct - q[0]) / L.face_fade, (q[0] + q[1] - ct) / L.face_fade);
                }
                var hu = ct - L.hop[0];
                if (hu >= 0 && hu < 0.8) {
                    if (hu < 0.12) { sq = Math.sin(hu / 0.12 * Math.PI / 2); sy *= 1 - 0.1 * sq; sx *= 1 + 0.06 * sq; }
                    else if (hu < 0.34) { v = (hu - 0.12) / 0.22; hopY = L.hop[1] * (1 - (1 - v) * (1 - v)); sy *= 1.05; sx *= 0.97; }
                    else if (hu < 0.56) { v = (hu - 0.34) / 0.22; hopY = L.hop[1] * (1 - v * v); sy *= 1.03; sx *= 0.985; }
                    else { sq = Math.sin((hu - 0.56) / 0.24 * Math.PI); sy *= 1 - 0.08 * sq; sx *= 1 + 0.05 * sq; }
                }
                var cu = ct - L.chew[0];
                if (cu >= 0 && cu < L.chew[1]) {
                    var nod = Math.abs(Math.sin(Math.PI * L.chew[2] * cu / L.chew[1]));
                    sy *= 1 - 0.03 * nod;
                    sx *= 1 + 0.012 * nod;
                }
            }
            var g = k * pop, fx = X(L.npc_rect[0] + L.npc_rect[2] / 2.0), fy = Y(L.npc_rect[1] + L.npc_rect[3]) - hopY * k;
            var cs = Math.cos(rot), sn = Math.sin(rot);
            function place(s) {
                var ox = s._npcOff[0] * g * sx, oy = s._npcOff[1] * g * sy;
                s.setPos(fx + ox * cs - oy * sn, fy + ox * sn + oy * cs);
                s.setRotG(rot);
                s.setScaleG(g * sx, g * sy);
            }
            place(c.body);
            c.body.setModulate([1, 1, 1, clamp01(nu / 0.3)]);
            for (var fk in c.faces) {
                if (!c.faces.hasOwnProperty(fk)) continue;
                var f = c.faces[fk], a = faces[fk] || 0;
                if (a > 0) place(f);
                if (a !== f._npcA) { f._npcA = a; f.setVisibleG(a > 0); f.setModulate([1, 1, 1, a]); }
            }
            // ---- sao lấp lánh quanh đầu lúc nhảy: phồng BACK OUT 30 % rồi co, xoay 90 độ
            for (i = 0; i < c.stars.length; i++) {
                var st = c.stars[i], S = L.stars[i], u = ct < 0 ? -1 : (ct - L.star_t - S[3]) / L.star_dur;
                if (u < 0 || u >= 1) { if (st._npcOn) { st._npcOn = false; st.setVisibleG(false); } continue; }
                var kk = u < 0.3 ? backOut(u / 0.3) : 1 - Math.pow((u - 0.3) / 0.7, 2);
                st.setPos(fx + S[0] * k, fy + S[1] * k);
                st.setScaleG(Math.max(0.01, kk * S[2] * k), Math.max(0.01, kk * S[2] * k));
                st.setRotG(u * Math.PI / 2);
                if (!st._npcOn) { st._npcOn = true; st.setVisibleG(true); }
            }
        },
        _lobby_npc_start: function () {
            this._lobby_npc_stop();
            if (typeof MDTween === 'undefined' || !this._lobby_npc_nodes()) return;
            var self = this, base = 0;
            this._lobby_npc_apply(0);
            var tw = this._lobby_npc_tw = MDTween.create(this.node).setLoops();
            tw.tweenMethod(function (t) { self._lobby_npc_apply(base + t); }, 0, NPC_LOOP_LEN, NPC_LOOP_LEN);
            tw.on('loop_finished', function () { base += NPC_LOOP_LEN; });
        },
        /** Dừng: gấu / logo về dáng nghỉ (vào sảnh lần sau chạy lại từ đầu). */
        _lobby_npc_stop: function () {
            if (this._lobby_npc_tw) { this._lobby_npc_tw.kill(); this._lobby_npc_tw = null; }
            this._lobby_npc_apply(-1);
        },
        /** Dừng mọi tween hiệu ứng sảnh, trả Play / Levels / dây về chỗ gốc, ẩn sao. */
        _lobby_fx_stop: function () {
            this._lobby_npc_stop();
            var fx = this._lobby_fx;
            this._lobby_fx = null;
            if (fx) {
                for (var i = 0; i < fx.tweens.length; i++) fx.tweens[i].kill();
                if (!fx.play._gdead) fx.play.setPos(fx.pb[0], fx.pb[1]);
                if (!fx.lv._gdead) { fx.lv.setPos(fx.lb[0], fx.lb[1]); fx.lv.setRotG(0); }
                for (i = 0; i < 2; i++) if (!fx.ropes[i]._gdead) { fx.ropes[i].setRotG(0); fx.ropes[i].setScaleG(1, 1); }
            }
            var sp = this._lobby_sparks;
            if (sp) for (var j = 0; j < sp.length; j++) if (!sp[j]._gdead) sp[j].setVisibleG(false);
        },
        _shape_root: function () {                                                    // :2494-2495
            return this._pos_table.find('Shape' + MDAB.home_entry_shape.get_shape());
        },
        _apply_home_layout: function () {                                             // :2501-2512
            setVis(this._streak_layout, false);   // PANDOKU lõi (anh 01/11): bỏ ô DC / streak (viên tre đầu sảnh) / rank hai bên
            // PANDOKU 02/11: ô DC / streak nằm trong home_page_slot vừa ẩn -> không dựng (layout + ảnh đã xoá)
            this._apply_streak_dead_layout();
            this._apply_rank_entry_layout();
        },
        _apply_streak_dead_layout: function () {                                      // :2520-2527
            if (this._streak_cell) {
                this._streak_cell.node.setVisibleG(true);
                this._streak_cell.on_show({});
            }
            if (this._dc_cell) this._dc_cell.node.setProp('position:x', 0.0);
        },
        _apply_rank_entry_layout: function () {                                       // :2533-2561
            if (!isVis(this._streak_layout)) return;
            var rank_on = hasHomeEntry();
            if (this._streak_cell) this._set_streak_cell_visible(this._streak_cell, !rank_on);
            if (!rank_on) {
                if (this._streak_mini_cell) this._set_streak_cell_visible(this._streak_mini_cell, false);
                if (this._rank_mini_cell) this._rank_mini_cell.node.setVisibleG(false);
                return;
            }
            if (!this._streak_mini_cell) {
                this._streak_mini_cell = this.create_child(SCENES.STREAK_MINI_ENTRY_CELL, {});
                this._mount_into_slot(this._streak_mini_cell, this._streak_small_slot);
            }
            if (!this._rank_mini_cell) {
                this._rank_mini_cell = this.create_child(SCENES.RANK_MINI_ENTRY_CELL, {});
                this._mount_into_slot(this._rank_mini_cell, this._rank_slot);
            }
            this._streak_mini_cell.node.setVisibleG(true);
            this._rank_mini_cell.node.setVisibleG(true);
            if (this._dc_cell) this._dc_cell.node.setProp('position:x', 0.0);
            this._streak_mini_cell.on_show({});
            this._rank_mini_cell.on_show({});
        },
        _relayout_rank_entries: function (with_streak_dead, with_shape_pos, only_when_showing) {   // :2584-2603
            if (this._rank_layout_locked) return;
            if (only_when_showing && !this.is_showing()) return;
            if (with_streak_dead) this._apply_streak_dead_layout();
            this._apply_rank_entry_layout();
            if (with_shape_pos) this._apply_entry_shape_pos();
            this._apply_entry_shape_cells();
        },
        _on_rank_state_changed: function () { this._relayout_rank_entries(false, true, true); },   // :2607-2611
        set_rank_layout_locked: function (locked) {                                   // :2628-2633
            if (this._rank_layout_locked === !!locked) return;
            this._rank_layout_locked = !!locked;
            if (!locked) this._on_rank_state_changed(rk() ? MDRank.getStateId() : 0);
        },
        // refresh_peekaboo_cat / hide_peekaboo_cat / get_peekaboo_* / enqueue_peekaboo_confirm_popup /
        // _on_peekaboo_cat_pressed (:2676-2865): peekaboo_cat=0 (peekaboo_rules.gd:106-112 should_appear false), bỏ
        _mount_into_slot: function (cell, slot) {                                     // :2869-2875
            var c = cell.node;
            C.reparent(c, real(slot));
            if (c.isControl) c.setPos(0, 0);
        },
        _mount_into_container: function (cell, box) {                                 // :2883-2890
            var c = cell.node, cm = c.P.custom_minimum_size;
            if ((!cm || (cm[0] === 0 && cm[1] === 0)) && (c.gw !== 0 || c.gh !== 0)) c.setProp('custom_minimum_size', [c.gw, c.gh]);
            C.reparent(c, real(box));
        },
        get_scr_name: function () { return 'homepage_scr'; }                         // :2894 Tracker.Scr.HOMEPAGE
    });
    var OFFS = ['anchor_left', 'anchor_top', 'anchor_right', 'anchor_bottom', 'offset_left', 'offset_top', 'offset_right',
        'offset_bottom'];
    MDLayout.script('scripts/module/home/view/home_page.gd', Page);

    api = {
        Page: Page,
        StreakPushPending: StreakPushPending,
        /** static var pending_push_click (:731): nguồn mở app từ push streak (người mở app đặt trước khi Home hiện). */
        pending_push_click: StreakPushPending.NONE,
        /** static var last_restore_status (:174): kết quả lần xét bù quà gần nhất. */
        last_restore_status: '尚未触发补发判定',
        HOME_RESTORE_DELAY: HOME_RESTORE_DELAY,
        UIPopupQueue: UIPopupQueue,
        ContinueEntryStats: ContinueEntryStats,
        parseTriggerDsl: parseTriggerDsl,
        restoreItemsForPosition: restoreItemsForPosition,
        setNow: C.setNow,
        setRandom: C.setRandom
    };
    return api;
})();
