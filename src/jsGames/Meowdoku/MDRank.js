// FILE: src/jsGames/Meowdoku/MDRank.js
/**
 * MDRank — logic thuần của hoạt động Bảng xếp hạng ("Leaderboard"; nội bộ bản gốc gọi "challenge") + 49 robot giả lập.
 * Port từ Meowdoku 1.19.1 (đường dẫn tính từ project\ = res://):
 *   scripts/module/rank_activity/rank_activity_manager.gd (autoload RankActivityManager), model/rank_activity_data.gd,
 *   model/rank_activity_config.gd, model/rank_like_period_data.gd, core/rank_activity_period.gd, core/rank_like_logic.gd;
 *   scripts/module/robot/** (autoload RobotService); phần logic view tự tính (view/other/rank_online_helper.gd,
 *   view/other/online_tag.gd, rank_activity_change_page_v2.gd, rank_activity_entry_left_cell.gd), award/award_manager.gd
 *   + award/view/award_page.gd (quà, x2, bậc khung #100). Không dựng UI, không đụng localStorage.
 *
 * A/B chốt (control, người mới 1.19.1): leaderboard_func=2 (APPLIED_GROUP=2: cá + đạo cụ), leaderboard_robot_logic=0,
 * rank_like_func=2 (tim + đạn chữ), rank_state=1 (cửa sổ online 180 s), rank_1st_frame=1 (khung #100 năm bậc),
 * podium_per_game=2 (trang đổi hạng RANK_ACTIVITY_CHANGE_V2, không trang bục mỗi ván), podium_per_leaderboard=0 (không bục
 * đơn hạng 4-6), leaderboard_anim=0, leaderboard_collection_levelwin=0, peekaboo_cat=0 (bỏ add_external_collect).
 * Mạng: is_online() luôn true (robot chạy cục bộ như bản gốc lúc online): bỏ trang offline (rank_activity_manager.gd:521-524),
 * bỏ nhánh kết toán offline vứt thưởng (:1009-1033) và chặn ở game_page.gd:3972-3973. Nhánh thí nghiệm (ranked_interpolate,
 * members_only, uniform_range, stalk_tick_on_query, closest_approach, bục đơn, cheat_*) không port.
 *
 * TRẠNG THÁI (getState / setState, người gọi lưu dưới khoá md_rank) = RankActivityData.to_dict (rank_activity_data.gd:69-94)
 * + pool (RobotPool của robot_key, nội dung user://robots.cfg, robot_pool.gd:26-42). Mặc định cài mới: defaultState().
 *   period_count      số mùa đã mở (mùa 1 = lần đầu, dùng cho hướng dẫn Profile)
 *   prev_score        cá mùa trước (gốc x_base robot)          prev_rank      hạng chốt mùa trước (0 = không tham gia)
 *   prev_awarded      mùa trước có quà (top 3) -> mùa sau mở ngay khi về Home
 *   state             State: 0 NOT_OPENED, 1 OPEN_NOT_JOINED, 2 OPEN_JOINED, 3 SETTLING
 *   group             luôn 2 khi đã mở                          start_unix / end_unix   mở / hết hạn (giây unix, = mở + 86400)
 *   robot_key         khoá pool "rb_<unix>_<seq>" ("" = không có)   joined   đã đóng popup New Session (mới tính cá)
 *   collect_total     cá (điểm) mùa này                         player_score_unix   lúc ghi cá gần nhất (xếp đồng điểm)
 *   settled           đã chốt hạng                              final_rank     hạng chốt (0 = không tham gia)
 *   reward_claimed    đã phát quà / đã gấp mùa
 *   rank_like         {player_liked_robot_ids{id:true}, player_liked_self, robot_self_like_counts{id:n},
 *                     robots_liked_player_ids{id:true}, player_liker_order[id], last_seen_player_like_count,
 *                     settlement_serial, resolved_settlement_serial, skip_player_like_settlement_serial}
 *   wins_since_close  số màn chính thắng từ lúc gấp mùa (>= 10 thì mở lại)
 *   level_cache / level_cache_active   cá giữ tạm trong màn, chỉ cộng khi thắng
 *   best_encouraged_rank   hạng top 3 tốt nhất đã khen (thanh khen trang đổi hạng)
 *   last_online_rank  hạng lần thắng trước (-1 = chưa có)      place2_wins / place3_wins   số lần về nhì / ba
 *   pool              null hoặc {key, config{RobotConfig}, created_unix, end_unix, x_base, last_seen_unix,
 *                     robots[{id, nickname, avatar_id, frame_id, is_first_frame, frame_badge, final_score,
 *                     timeline[{min, delta, ts?}], stalking, last_update_min, marked_active_unix}],
 *                     player_last_score, player_last_unix, stalk_active, stalk_member_ids[]}
 *
 * API (gọi theo đúng chỗ bản gốc gọi; trả về object/mảng JSON thuần):
 *   setNow(fn)  đồng hồ ms (mặc định Date.now)     setRandom(fn)  [0,1) (mặc định Math.random)
 *   setHost({currentLevel: fn -> int, profile: fn -> {nickname, avatar_id, frame_id, frame_form, first_place_wins,
 *            frame_tier_backfill_done}, nextUid: fn -> int})   GameState.get_current_level() + ProfileService +
 *            GlobalUniqueId (mặc định bộ đếm riêng từ 1, đặt lại mỗi onAppStart)
 *   getState() / setState(obj) / defaultState()     on(fn(event, payload)) -> hàm huỷ. Sự kiện (phát sau khi lệnh xong):
 *            'save' (lưu getState()), 'state_changed'(state), 'ranking_changed', 'time_ticked'({remaining_sec, expired}),
 *            'settle_ready'({rank, awarded, is_first, collect_total, group}), 'period_opened'(period_count)
 *   onAppStart()           = _ready (rank_activity_manager.gd:76-94) + launcher.gd:363: mở app (cold start)
 *   tick()                 = _on_watch_tick mỗi 1 s (:84-88, :1204-1220)
 *   onHomeShow()           = home_page.gd:474-475 (on_home_shown) -> trả homePopups()
 *   onLevelStart() / onLevelRestart() / onLevelExit()   game_page.gd:1602 / :3173 / :3164
 *   onLevelWon({lives, is_golden_fish, is_inf, size})   game_page.gd:3797-3800 — gọi TRƯỚC khi tăng current_level (:3826)
 *   planRankFlowAfterWin({lives, is_golden_fish}) / finishRankFlowAfterWin()   game_page.gd:3964-4048
 *   maybeOpen(atHome)      Win -> Next (game_win_page.gd:981), sau khi lĩnh quà...
 *   confirmParticipation() đóng popup New Session bằng mọi nút (home_page.gd:1570, game_win_page.gd:1030, game_page.gd:4146)
 *   afterOpenPopup({from: 'home'|'win'|'game', got_it, identity_default}) -> {profile_guide, start_level}
 *                          sau popup New Session (home_page.gd:1566-1590, game_win_page.gd:1021-1038, game_page.gd:4141-4146)
 *   homePopups()           các khoá hàng đợi Home (home_page.gd:1410-1436, :1527-1535, :1604-1625)
 *   hasHomeEntry() / getHomeEntry() / openHomeEntry() -> 'open_popup' | 'rank_page' | ''
 *   getOpenPopupData()     popup New Session            getRankPageData()   trang bảng (tự set cửa sổ online 180 s)
 *   getChangeData(params)  trang đổi hạng sau thắng (gọi MỘT lần lúc mở trang: tiêu thụ lời khen)
 *   getPendingReward()     {rank, awarded, is_first, collect_total, group} | null
 *   claimReward(atHome) -> award | null   onAwardEnd(award)   doubleAward(award)   awardGrants(award)   displayItems(award)
 *   frameAwardStep(beforeWins, count, backfillDone)   giftText(place, count)
 *   notifySettlementDone() hạng không quà được gấp sau khi hiện (home_page.gd:1477-1488, rank_activity_page.gd:162-172)
 *   prepareRankLikeSettlement(withBarrage) / toggleLike(targetId) / getRankLikeDisplayStates() / getPlayerSelfLikeState()
 *   consumeProgressEncouragement(maxReachRank, advanceOverride)
 *   getRankInfos() / getPlayerRank() / getRankForScore(score) / getRemainingSec() / getCollectTotal() / getStateId() ...
 *   onlineTag(info) / rankText(info) / formatHms(sec) / avatarPath(id) / framePath(id, form) / formForWins(wins)
 *   mapCollect(size, lives, isGolden, isInf) / rewardItems(rank) / buildFirstFrameBadgeTable(period, tiered)
 * Quà (award) giống entry AwardManager.dispatch (award_manager.gd:101-108): {uid, items[{kind, frame_id, count, category}],
 * display_type, reason, bonus_reason, doubled, params, ad_placement, ad_position}. Bản gốc ghi entry vào
 * GameState progress/in_flight_awards ngay lúc phát và cộng khi trang AWARD đóng hoặc lúc mở app lại
 * (award_manager.gd:64-67, :163-216): người gọi phải lưu award "đang bay" như vậy rồi cộng awardGrants(award).
 */
var MDRank = (function () {
    // ===================== hằng số =====================
    var State = { NOT_OPENED: 0, OPEN_NOT_JOINED: 1, OPEN_JOINED: 2, SETTLING: 3 };   // rank_activity_data.gd:16-21
    var APPLIED_GROUP = 2;                  // rank_activity_config.gd:16-20 (leaderboard_func chết, cố định GROUP_2)
    var UNLOCK_LEVEL = 11;                  // :25 — current_level >= 11 nghĩa là đã thắng màn 10
    var PERIOD_DURATION_SEC = 86400;        // :26 — 24 h tính từ lúc mở (đồng hồ máy), không theo lịch
    var REOPEN_WINS = 10;                   // :27
    var GLOBAL_T0_LOCAL_DAY = 20650;        // :31 — ngày địa phương 2026-07-16, mốc bảng huy hiệu robot
    var ROBOT_COUNT = 49, MIN_SCORING_ROBOTS = 5;               // :34, :37
    var GOLDEN_FISH_COLLECT_RATIO = 5, INF_LEVEL_COLLECT = 3;   // :100, :107
    var END_SOLO_PODIUM_RANK_MIN = 4, END_SOLO_PODIUM_RANK_MAX = 6;   // :177-178
    var ZERO_SCORE_TIE_UNIX = 253402300799; // rank_activity_manager.gd:32 — 0 cá: mốc 9999-12-31, luôn đứng cuối
    var SELF_LIKE_TARGET_ID = '__rank_player_self__';           // :34
    var ONLINE_WINDOW_SEC = 180;            // rank_state=1 -> window_sec() (rank_state_config.gd:41-46)
    var ONLINE_FALLBACK_SPAN = 2;           // rank_online_helper.gd:21
    var MARK_ACTIVE_MIN_STEP_SEC = 30;      // robot_service.gd:18
    var PODIUM_COUNT = 3;                   // rank_activity_change_page_v2.gd:44
    var REACH_RANK_LIMIT = 3;               // _reach_rank_limit() = maxi(3, podium_rank_limit() = 0) (:1004-1005)
    var MAX_PLAYER_RECEIVED_LIKES = 49, MAX_NEW_PLAYER_LIKES_PER_SETTLEMENT = 5, MAX_ROBOT_SELF_LIKES = 49;   // rank_like_logic.gd:6-8
    var BARRAGE_LANE_COUNT = 3, BARRAGE_NEXT_DELAY_MIN_SEC = 1.0, BARRAGE_NEXT_DELAY_MAX_SEC = 3.0;           // :9-11
    var BARRAGE_TRAVERSE_SEC = 8.0;         // rank_bullet.gd:10 — đạn chạy phải -> trái 8 s
    var HEART_ICON = 'assets/sprites/rank_activity/icon_heart_full.png';     // rank_bullet.gd:11-12 (74x65, cuối câu)
    var HEART_BBCODE = '[img=74x65]res://assets/sprites/rank_activity/icon_heart_full.png[/img]';   // rank_bullet.gd:12
    var AVATAR_IDS = [1, 2, 3, 4, 5, 6, 7, 8], CLASSIC_FRAME_IDS = [1, 2, 3, 4, 5, 6, 7, 8];   // profile_catalog.gd:18-21
    var FIRST_PLACE_FRAME_ID = 100, FIRST_FRAME_FORM_THRESHOLDS = [1, 5, 15, 30, 50], FIRST_FRAME_FORM_COUNT = 5;  // :27-32
    var AWARD_DISPLAY = { DIRECT: 0, STREAK_GIFT: 1, RANK_GIFT: 2 };   // award_manager.gd:31-35
    var CATEGORY_TOOL = 0, CATEGORY_FRAME = 1;                          // award_item.gd:16
    var CHEST_SKIN_BY_RANK = { 1: 'RankBox3', 2: 'RankBox2', 3: 'RankBox1' };   // rank_activity_entry_left_cell.gd:25
    var TIER_WINS_COLOR = '#02BE52', TIER_WINS_FONT_SIZE = 80;          // award_page.gd:35-36
    var GIFT_NUM_COLOR = '02BE52', GIFT_NUM_FONT = 'res://assets/fonts/Roboto-bold-title.tres';   // rank_gift_cell.gd:10-12
    var TOOL_ICON = { locate: 'assets/sprites/game/tool_cat_item.png', hint: 'assets/sprites/game/icon_hint_lamp.png' };  // award_cell.gd:29-33

    // ===================== tiêm đồng hồ / ngẫu nhiên / host =====================
    var _nowMs = function () { return Date.now(); };
    var _rand = Math.random;
    var _hostLevel = function () { return 1; };
    var _hostProfile = null;

    function setNow(fn) { _nowMs = fn || function () { return Date.now(); }; }
    function setRandom(fn) { _rand = fn || Math.random; }
    var _hostNextUid = null;
    function setHost(h) {
        h = h || {};
        if (h.currentLevel) _hostLevel = h.currentLevel;
        if (h.profile) _hostProfile = h.profile;
        if (h.nextUid) _hostNextUid = h.nextUid;
    }
    // GlobalUniqueId.next() — bộ đếm chung mọi lần phát quà; host truyền nextUid để MDRank / MDStreak không trùng uid
    function _nextUid() { if (_hostNextUid) return _hostNextUid(); _uidSeq += 1; return _uidSeq; }
    function _now() { return Math.floor(_nowMs() / 1000); }   // Time.get_unix_time_from_system() rồi int()
    function _randf() { return _rand(); }
    // Godot randi_range(a, b): nguyên đều trong [a, b] (hai đầu tính cả)
    function _randi(a, b) {
        if (a > b) { var t = a; a = b; b = t; }
        return Math.min(b, a + Math.floor(_rand() * (b - a + 1)));
    }
    function _randfRange(a, b) { return a + (b - a) * _rand(); }
    // Fisher-Yates như _shuffle_int / _shuffle_ids / _shuffle_indices (robot_score_gen.gd:234-239, rank_like_logic.gd:144-165)
    function _shuffle(arr) {
        for (var i = arr.length - 1; i > 0; i--) {
            var j = _randi(0, i), t = arr[i];
            arr[i] = arr[j]; arr[j] = t;
        }
        return arr;
    }
    function _round(x) { return x < 0 ? -Math.round(-x) : Math.round(x); }   // round() Godot: nửa ra xa 0
    function _clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
    function _copy(o) { return o === null || o === undefined ? o : JSON.parse(JSON.stringify(o)); }
    function _has(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
    function _int(v, d) { v = parseInt(v, 10); return isNaN(v) ? d : v; }
    function _num(v, d) { v = Number(v); return isNaN(v) ? d : v; }
    function _bool(v, d) { return v === undefined || v === null ? d : !!v; }
    function _profile() {
        var p = _hostProfile ? _hostProfile() : null;
        p = p || {};
        return {
            nickname: p.nickname !== undefined ? String(p.nickname) : '',
            avatar_id: _int(p.avatar_id, 1), frame_id: _int(p.frame_id, 1), frame_form: _int(p.frame_form, 0),
            first_place_wins: Math.max(0, _int(p.first_place_wins, 0)),
            frame_tier_backfill_done: _bool(p.frame_tier_backfill_done, true)
        };
    }

    // ===================== sự kiện (signal) =====================
    // Lệnh công khai bọc _api: 'save' + sự kiện phát sau khi lệnh ngoài cùng xong (tránh gọi lồng giữa chừng).
    var _listeners = [], _queue = [], _dirty = false, _depth = 0, _draining = false;
    function on(fn) {
        _listeners.push(fn);
        return function () { var k = _listeners.indexOf(fn); if (k >= 0) _listeners.splice(k, 1); };
    }
    function _emit(name, payload) { _queue.push([name, payload]); }
    function _save() { _dirty = true; }
    function _dispatch(name, payload) {
        var ls = _listeners.slice();
        for (var i = 0; i < ls.length; i++) ls[i](name, payload);
    }
    function _drain() {
        if (_draining) return;
        _draining = true;
        try {
            while (_dirty || _queue.length) {
                if (_dirty) { _dirty = false; _dispatch('save', null); continue; }
                var e = _queue.shift();
                _dispatch(e[0], e[1]);
            }
        } finally { _draining = false; }
    }
    function _api(fn) {
        return function () {
            _depth++;
            var r;
            try { r = fn.apply(null, arguments); } finally { _depth--; }
            if (_depth === 0) _drain();
            return r;
        };
    }

    // ===================== trạng thái =====================
    function _defaultRankLike() {           // rank_like_period_data.gd:6-27
        return {
            player_liked_robot_ids: {}, player_liked_self: false, robot_self_like_counts: {},
            robots_liked_player_ids: {}, player_liker_order: [], last_seen_player_like_count: 0,
            settlement_serial: 0, resolved_settlement_serial: 0, skip_player_like_settlement_serial: 0
        };
    }
    function defaultState() {               // rank_activity_data.gd:24-61 (+ pool)
        return {
            period_count: 0, prev_score: 0, prev_rank: 0, prev_awarded: false,
            state: State.NOT_OPENED, group: 0, start_unix: 0, end_unix: 0, robot_key: '', joined: false,
            collect_total: 0, player_score_unix: 0, settled: false, final_rank: 0, reward_claimed: false,
            rank_like: _defaultRankLike(),
            wins_since_close: 0, level_cache: 0, level_cache_active: false,
            best_encouraged_rank: 0, last_online_rank: -1, place2_wins: 0, place3_wins: 0,
            pool: null
        };
    }
    function _normRankLike(r) {             // rank_like_period_data.gd:44-95
        var o = _defaultRankLike(), k;
        r = r || {};
        var ids = r.player_liked_robot_ids || {};
        for (k in ids) if (_has(ids, k) && k !== '' && ids[k]) o.player_liked_robot_ids[k] = true;
        o.player_liked_self = !!r.player_liked_self;
        var cnt = r.robot_self_like_counts || {};
        for (k in cnt) if (_has(cnt, k) && k !== '') o.robot_self_like_counts[k] = Math.max(0, _int(cnt[k], 0));
        var liked = r.robots_liked_player_ids || {};
        for (k in liked) if (_has(liked, k) && k !== '' && liked[k]) o.robots_liked_player_ids[k] = true;
        var ord = r.player_liker_order || [];
        for (var i = 0; i < ord.length; i++) if (String(ord[i]) !== '') o.player_liker_order.push(String(ord[i]));
        o.last_seen_player_like_count = Math.max(0, _int(r.last_seen_player_like_count, 0));
        o.settlement_serial = Math.max(0, _int(r.settlement_serial, 0));
        o.resolved_settlement_serial = Math.max(0, _int(r.resolved_settlement_serial, 0));
        o.skip_player_like_settlement_serial = Math.max(0, _int(r.skip_player_like_settlement_serial, 0));
        return o;
    }
    function _normPool(p) {                 // robot_pool.gd:45-62 + robot_data.gd:47-66 + robot_config.gd:129-168
        if (!p || typeof p !== 'object') return null;
        var cfg = buildRobotConfig(), k, c = p.config || {};
        for (k in cfg) if (_has(cfg, k) && _has(c, k)) cfg[k] = c[k];
        var o = {
            key: String(p.key || ''), config: cfg, created_unix: _int(p.created_unix, 0), end_unix: _int(p.end_unix, 0),
            x_base: _int(p.x_base, 0), last_seen_unix: _int(p.last_seen_unix, 0), robots: [],
            player_last_score: _int(p.player_last_score, 0), player_last_unix: _int(p.player_last_unix, 0),
            stalk_active: !!p.stalk_active, stalk_member_ids: []
        };
        var rs = p.robots || [];
        for (var i = 0; i < rs.length; i++) {
            var r = rs[i] || {}, tl = r.timeline || [], ntl = [];
            for (var j = 0; j < tl.length; j++) {
                var np = { min: _int(tl[j].min, 0), delta: _int(tl[j].delta, 0) };
                if (_has(tl[j], 'ts')) np.ts = _int(tl[j].ts, 0);
                ntl.push(np);
            }
            o.robots.push({
                id: _int(r.id, 0), nickname: String(r.nickname || ''), avatar_id: _int(r.avatar_id, 0),
                frame_id: _int(r.frame_id, 0), is_first_frame: !!r.is_first_frame, frame_badge: _int(r.frame_badge, 0),
                final_score: _int(r.final_score, 0), timeline: ntl, stalking: !!r.stalking,
                last_update_min: _num(r.last_update_min, -1.0), marked_active_unix: _int(r.marked_active_unix, 0)
            });
        }
        var sm = p.stalk_member_ids || [];
        for (i = 0; i < sm.length; i++) o.stalk_member_ids.push(_int(sm[i], 0));
        return o;
    }
    function _normState(s) {                // rank_activity_data.gd:97-124
        var d = defaultState();
        s = s || {};
        var ints = ['period_count', 'prev_score', 'prev_rank', 'state', 'group', 'start_unix', 'end_unix', 'collect_total',
            'player_score_unix', 'final_rank', 'wins_since_close', 'level_cache', 'best_encouraged_rank', 'last_online_rank',
            'place2_wins', 'place3_wins'];
        var bools = ['prev_awarded', 'joined', 'settled', 'reward_claimed', 'level_cache_active'];
        var i;
        for (i = 0; i < ints.length; i++) d[ints[i]] = _int(s[ints[i]], d[ints[i]]);
        for (i = 0; i < bools.length; i++) d[bools[i]] = _bool(s[bools[i]], d[bools[i]]);
        d.robot_key = s.robot_key !== undefined ? String(s.robot_key) : '';
        d.rank_like = _normRankLike(s.rank_like);
        d.pool = _normPool(s.pool);
        return d;
    }

    var _d = defaultState();
    // biến chạy (không lưu) — rank_activity_manager.gd:47-73, robot_service.gd:37
    var _inLevel, _inPresentation, _newSession, _lastSettleResult, _lastWinAdvance, _lastWinScored, _lastWinIncrement,
        _lastOnlineAdvance, _rewardPresenting, _rewardAtHome, _firstFrameTiered, _onlineWindowSec, _keySeq, _uidSeq;
    function _resetRuntime() {
        _inLevel = false; _inPresentation = false; _newSession = true; _lastSettleResult = null;
        _lastWinAdvance = 0; _lastWinScored = false; _lastWinIncrement = 0; _lastOnlineAdvance = 0;
        _rewardPresenting = false; _rewardAtHome = true;
        _firstFrameTiered = true;           // rank_1st_frame=1: launcher.gd:363, home_page.gd:474
        _onlineWindowSec = 0;               // trang bảng / trang đổi hạng đặt 180 lúc hiện (rank_activity_page.gd:90)
        _keySeq = 0; _uidSeq = 0;
    }
    _resetRuntime();

    function getState() { return _copy(_d); }
    function setState(obj) { _d = defaultState(); }   // PANDOKU lõi (anh 01/11): bỏ xếp hạng: bỏ qua bản lưu cũ (mùa đang mở)

    // ===================== cấu hình robot (leaderboard_robot_logic = 0) =====================
    // RobotConfig mặc định (robot_config.gd:12-84) + ghi đè build_robot_config_for(false, false, false)
    // (rank_activity_config.gd:58-93); khoá như RobotConfig.to_dict (robot_config.gd:87-126).
    function buildRobotConfig() {
        return {
            robot_count: ROBOT_COUNT, min_scoring_robots: MIN_SCORING_ROBOTS, array_strategy: 'fill_to_zero',
            base_floor: 32, ceiling: 230, bot_offset: 1, rand_power: 1.0,
            alpha_first: 0.08, alpha_top10: 0.03, alpha_top30: -0.1, alpha_rest: -0.2,
            arr_values: [1, 2, 3], arr_weights: [0.2, 0.3, 0.5],
            total_minutes: 1440, timeline_format: '30;2,60;1,120;1,240;1,1320;5,1440;1',
            first_hour_forced_count: 2, first_hour_minutes: 60, cooldown_minutes: 3,
            stalk_top_pool: 10, stalk_slot_div: 25, stalk_min_gap: 2, stalk_dt_factor: 1.5, stalk_values: [1, 2, 3],
            stalk_overtake_delay_min: 5, stalk_overtake_delay_max: 30,
            target_score_strategy: 'independent_random', top_score_ratio_min: 0.95, top_score_ratio_max: 1.05,
            bottom_score_min: 2, bottom_score_max: 5, rank_density: 1.0,
            stalk_dn_offset: -2, stalk_delta_strategy: 'accumulate_values', stalk_uniform_min: 2,
            stalk_freeze_scope: 'all_robots', stalk_dt_from_freeze: true, stalk_tick_on_query: false
        };
    }

    // ===================== RobotScoreGen (robot/core/robot_score_gen.gd) =====================
    function _playerBase(sPrev, prevRank, cfg) {        // :12-25 — x_base = clamp(s_prev*(1+alpha), 32, 230)
        var alpha = prevRank <= 1 ? cfg.alpha_first : (prevRank <= 10 ? cfg.alpha_top10 :
            (prevRank <= 30 ? cfg.alpha_top30 : cfg.alpha_rest));
        var raw = sPrev * (1.0 + alpha);
        return Math.floor(Math.max(cfg.base_floor, Math.min(raw, cfg.ceiling)));
    }
    function _botFinalScore(xBase, cfg) {               // :29-31 — 1 + round(x_base * rand)
        return cfg.bot_offset + _round(xBase * Math.pow(_randf(), cfg.rand_power));
    }
    function _weightedPick(values, weights) {           // :186-196
        var total = 0, i;
        for (i = 0; i < weights.length; i++) total += weights[i];
        var roll = _randf() * total, acc = 0;
        for (i = 0; i < values.length; i++) {
            acc += weights[i];
            if (roll <= acc) return values[i];
        }
        return values[values.length - 1];
    }
    function _arrayFillToZero(xBot, cfg) {              // :120-134 — chia điểm cuối thành bước 1/2/3 cộng đúng x_bot
        var arr = [], r = xBot, v;
        while (r > 0) {
            if (r >= 3) v = _weightedPick(cfg.arr_values, cfg.arr_weights);
            else v = r === 2 ? 2 : 1;
            arr.push(v);
            r -= v;
        }
        return _shuffle(arr);
    }
    function _parseFormat(fmt, total) {                 // :200-213 — "phút_cuối;trọng_số,..."
        var out = [], prev = 0, segs = String(fmt).split(',');
        for (var i = 0; i < segs.length; i++) {
            if (segs[i] === '') continue;               // split(",", false) bỏ phần rỗng
            var kv = segs[i].split(';');
            if (kv.length < 2) continue;
            var end = _int(kv[0], 0);
            out.push({ start: prev, end: end, weight: _num(kv[1], 0) });
            prev = end;
        }
        if (!out.length) out.push({ start: 0, end: total, weight: 1.0 });
        return out;
    }
    function _pickMinute(buckets) {                     // :219-230
        var total = 0, i;
        for (i = 0; i < buckets.length; i++) total += buckets[i].weight;
        var roll = _randf() * total, acc = 0;
        for (i = 0; i < buckets.length; i++) {
            acc += buckets[i].weight;
            if (roll <= acc) return _randi(buckets[i].start, buckets[i].end);
        }
        var last = buckets[buckets.length - 1];
        return _randi(last.start, last.end);
    }
    function _distributeTimeline(arr, cfg) {           // :142-165 — 2 bước đầu trong giờ đầu, cách nhau >= 3 phút
        var buckets = _parseFormat(cfg.timeline_format, cfg.total_minutes), pts = [], i;
        for (i = 0; i < arr.length; i++) {
            var m = i < cfg.first_hour_forced_count ? _randi(0, cfg.first_hour_minutes) : _pickMinute(buckets);
            pts.push({ min: m, delta: arr[i] });
        }
        pts.sort(function (a, b) { return a.min - b.min; });
        for (i = 1; i < pts.length; i++)
            if (pts[i].min - pts[i - 1].min < cfg.cooldown_minutes) pts[i].min = pts[i - 1].min + cfg.cooldown_minutes;
        var n = pts.length;
        if (n > 0 && pts[n - 1].min >= cfg.total_minutes) {
            pts[n - 1].min = cfg.total_minutes - 1;
            for (i = n - 2; i >= 0; i--)
                if (pts[i + 1].min - pts[i].min < cfg.cooldown_minutes) pts[i].min = pts[i + 1].min - cfg.cooldown_minutes;
        }
        return pts;
    }
    function _ensureMinScoring(robots, count) {         // :173-180 — 5 robot đầu (theo id) có điểm từ phút 0
        var n = Math.min(count, robots.length);
        for (var i = 0; i < n; i++) {
            var tl = robots[i].timeline;
            if (tl.length && tl[0].min > 0) tl[0].min = 0;
        }
    }

    // ===================== RobotIdentity (robot/core/robot_identity.gd) =====================
    function _pickBadgeBucket(table) {                  // :72-84
        var total = 0, i;
        for (i = 0; i < table.length; i++) total += _int(table[i].weight, 0);
        if (total <= 0) return table[0];
        var roll = _randi(1, total), acc = 0;
        for (i = 0; i < table.length; i++) {
            acc += _int(table[i].weight, 0);
            if (roll <= acc) return table[i];
        }
        return table[table.length - 1];
    }
    // :19-67 — tên / avatar / khung cổ điển ngẫu nhiên; top 1-3 theo điểm cuối + (n+2) robot khác đeo khung #100 có huy hiệu
    function _assignIdentity(robots, avatarIds, frameIds, nickPool, openPeriod, firstFrameId, badgeTable) {
        var i;
        for (i = 0; i < robots.length; i++) {
            var r = robots[i];
            if (nickPool.length) r.nickname = String(nickPool[_randi(0, nickPool.length - 1)]);
            if (avatarIds.length) r.avatar_id = _int(avatarIds[_randi(0, avatarIds.length - 1)], 0);
            if (frameIds.length) r.frame_id = _int(frameIds[_randi(0, frameIds.length - 1)], 0);
            r.is_first_frame = false;
            r.frame_badge = 0;
        }
        if (!robots.length) return;
        var n = _randi(1, 3), order = [], chosen = [], picked = {};
        for (i = 0; i < robots.length; i++) order.push(i);
        order.sort(function (a, b) { return robots[b].final_score - robots[a].final_score; });
        for (i = 0; i < Math.min(n, order.length); i++) { chosen.push(order[i]); picked[order[i]] = true; }
        var rest = [];
        for (i = 0; i < order.length; i++) if (!picked[order[i]]) rest.push(order[i]);
        _shuffle(rest);
        for (i = 0; i < Math.min(n + 2, rest.length); i++) { chosen.push(rest[i]); picked[rest[i]] = true; }
        for (i = 0; i < chosen.length; i++) {
            var rb = robots[chosen[i]];
            rb.is_first_frame = true;
            if (!badgeTable.length) rb.frame_badge = _randi(1, Math.max(1, openPeriod));
            else {
                var b = _pickBadgeBucket(badgeTable);
                rb.frame_badge = _randi(_int(b.badge_min, 1), Math.max(1, _int(b.badge_max, 1)));
            }
            if (firstFrameId !== 0) rb.frame_id = firstFrameId;
        }
    }

    // ===================== RobotRanking / RobotOnline / RobotStalking =====================
    function _robotScoreAt(r, elapsedMin) {             // robot_ranking.gd:9-14
        var s = 0;
        for (var i = 0; i < r.timeline.length; i++) if (r.timeline[i].min <= elapsedMin) s += r.timeline[i].delta;
        return s;
    }
    function _robotLastUnix(r, elapsedMin, created) {   // robot_ranking.gd:20-28 (điểm sau cùng cùng phút thắng)
        var bestMin = -1, bestTs = created;
        for (var i = 0; i < r.timeline.length; i++) {
            var pt = r.timeline[i], m = pt.min;
            if (m <= elapsedMin && m >= bestMin) {
                bestMin = m;
                bestTs = _has(pt, 'ts') ? pt.ts : created + m * 60;
            }
        }
        return bestTs;
    }
    // robot_ranking.gd:35-59 — điểm giảm dần, đồng điểm: ai đạt trước đứng trên; robot 0 điểm bị bỏ khi dropZero
    function _rankEntries(pool, nowUnix, playerScore, playerUnix, dropZero) {
        var elapsed = (nowUnix - pool.created_unix) / 60.0, entries = [];
        for (var i = 0; i < pool.robots.length; i++) {
            var r = pool.robots[i], rs = _robotScoreAt(r, elapsed);
            if (dropZero && rs <= 0) continue;
            entries.push({ is_player: false, robot: r, score: rs, ts_unix: _robotLastUnix(r, elapsed, pool.created_unix) });
        }
        entries.push({ is_player: true, robot: null, score: playerScore, ts_unix: playerUnix });
        entries.sort(function (a, b) {
            if (a.score !== b.score) return b.score - a.score;
            return a.ts_unix - b.ts_unix;
        });
        return entries;
    }
    function _stalkCapacity(playerScore, cfg) {         // robot_stalking.gd:9-12
        if (playerScore >= cfg.ceiling) return 0;
        return Math.floor((cfg.ceiling - playerScore) / cfg.stalk_slot_div);
    }
    function _catchUpDelta(dn, dt, cfg) {               // robot_stalking.gd:27-49 (accumulate_values)
        var maxAdd = Math.floor(Math.max(0, Math.min(dn + cfg.stalk_dn_offset, dt * cfg.stalk_dt_factor)));
        if (maxAdd <= 0) return 0;
        var total = 0;
        while (true) {
            var v = cfg.stalk_values[_randi(0, cfg.stalk_values.length - 1)];
            if (total + v > maxAdd) break;
            total += v;
        }
        return total;
    }
    function _scoredDesc(pool, elapsedMin) {
        var scored = [];
        for (var i = 0; i < pool.robots.length; i++)
            scored.push({ r: pool.robots[i], s: _robotScoreAt(pool.robots[i], elapsedMin) });
        scored.sort(function (a, b) { return b.s - a.s; });
        return scored;
    }
    function _stalkIds(pool, playerScore, elapsedMin) { // robot_online.gd:30-48 (all_robots)
        var ids = [];
        if (!pool || !pool.stalk_active) return ids;
        var cap = Math.min(_stalkCapacity(playerScore, pool.config), pool.config.stalk_top_pool);
        if (cap <= 0) return ids;
        var scored = _scoredDesc(pool, elapsedMin);
        for (var i = 0; i < Math.min(cap, scored.length); i++) ids.push(scored[i].r.id);
        return ids;
    }
    function _nextScoreUnix(r, elapsedMin, created) {   // robot_online.gd:78-88
        var best = -1;
        for (var i = 0; i < r.timeline.length; i++) {
            var m = r.timeline[i].min;
            if (m <= elapsedMin) continue;
            if (best < 0 || m < best) best = m;
        }
        return best < 0 ? 0 : created + best * 60;
    }
    function _nextScoreSec(r, nowUnix, created, elapsedMin, isStalking) {   // robot_online.gd:53-60
        if (isStalking) return 0;
        var nu = _nextScoreUnix(r, elapsedMin, created);
        return nu > nowUnix ? nu - nowUnix : -1;
    }
    function _idleSec(r, nowUnix, created, elapsedMin) {   // robot_online.gd:70-72
        return Math.max(0, nowUnix - Math.max(_robotLastUnix(r, elapsedMin, created), r.marked_active_unix));
    }

    // ===================== RobotService (robot/robot_service.gd) — một pool duy nhất ở _d.pool =====================
    function _pool(key) { return key && _d.pool && _d.pool.key === key ? _d.pool : null; }
    function _effectiveNow(pool, nowIn) {               // :663-669 — đồng hồ robot không lùi, chặn ở end_unix
        var eff = nowIn;
        if (pool.end_unix > 0) eff = Math.min(eff, pool.end_unix);
        eff = Math.max(eff, pool.last_seen_unix);
        pool.last_seen_unix = eff;
        return eff;
    }
    function _genKey() { _keySeq += 1; return 'rb_' + _now() + '_' + _keySeq; }   // :684-686
    function _createPool(cfg, sPrev, prevRank, avatarIds, frameIds, firstFrameId, nickPool, openPeriod, endUnix, badgeTable) {
        // :67-111 (target_score_strategy = independent_random)
        var pool = {
            key: _genKey(), config: cfg, created_unix: _now(), end_unix: endUnix, x_base: _playerBase(sPrev, prevRank, cfg),
            last_seen_unix: 0, robots: [], player_last_score: 0, player_last_unix: 0, stalk_active: false,
            stalk_member_ids: []
        };
        for (var i = 0; i < cfg.robot_count; i++) {
            var arr = _arrayFillToZero(_botFinalScore(pool.x_base, cfg), cfg), realized = 0;
            for (var k = 0; k < arr.length; k++) realized += arr[k];
            pool.robots.push({
                id: i, nickname: '', avatar_id: 0, frame_id: 0, is_first_frame: false, frame_badge: 0,
                final_score: realized, timeline: _distributeTimeline(arr, cfg), stalking: false, last_update_min: -1.0,
                marked_active_unix: 0
            });
        }
        _ensureMinScoring(pool.robots, cfg.min_scoring_robots);
        _assignIdentity(pool.robots, avatarIds, frameIds, nickPool, openPeriod, firstFrameId, badgeTable);
        _d.pool = pool;
        _save();
        return pool.key;
    }
    function _discardPool(key) { if (_pool(key)) { _d.pool = null; _save(); } }   // :290-292
    function _svcRanking(key, score, unix, now, dropZero) {   // :117-123 (tick khi truy vấn = false)
        var pool = _pool(key);
        if (!pool) return [];
        return _rankEntries(pool, _effectiveNow(pool, now >= 0 ? now : _now()), score, unix, dropZero);
    }
    function _svcPlayerRank(key, score, unix, now, dropZero) {   // :128-134 + robot_ranking.gd:63-68
        var pool = _pool(key);
        if (!pool) return -1;
        var entries = _rankEntries(pool, _effectiveNow(pool, now >= 0 ? now : _now()), score, unix, dropZero);
        for (var i = 0; i < entries.length; i++) if (entries[i].is_player) return i + 1;
        return entries.length;
    }
    function _robotPlayerInfo(r) {                      // :177-185 — huy hiệu khung #100 = frame_badge
        return {
            nickname: r.nickname, avatar_id: r.avatar_id,
            frame: { id: r.frame_id, acquired_count: r.is_first_frame ? r.frame_badge : -1, form: 0 },
            player_id: 'robot_' + r.id, level_index: 0, is_robot: true
        };
    }
    function _selfPlayerInfo() {                        // profile_service.gd:269-277 (PlayerInfo.LOCAL_PLAYER_ID = "self")
        var p = _profile();
        return {
            nickname: p.nickname, avatar_id: p.avatar_id,
            // get_frame_count: khung >= 100 đếm số lần nhận, khung cổ điển -1 (profile_catalog.gd:50-56)
            frame: { id: p.frame_id, acquired_count: p.frame_id >= FIRST_PLACE_FRAME_ID ? p.first_place_wins : -1,
                form: p.frame_form },
            player_id: 'self', level_index: 0, is_robot: false
        };
    }
    // :144-171 — RankInfo {player_info, rank, score, award_id, next_score_sec, idle_sec} (+ is_self cho tiện)
    function _svcRankList(key, playerInfo, score, unix, now, dropZero) {
        var pool = _pool(key);
        if (!pool) return [];
        var nowUnix = _effectiveNow(pool, now >= 0 ? now : _now());
        var entries = _rankEntries(pool, nowUnix, score, unix, dropZero);
        var elapsed = (nowUnix - pool.created_unix) / 60.0;
        var stalking = _stalkIds(pool, score, elapsed), out = [];
        for (var i = 0; i < entries.length; i++) {
            var e = entries[i];
            var info = { player_info: e.is_player ? playerInfo : _robotPlayerInfo(e.robot), rank: i + 1, score: e.score,
                award_id: 0, next_score_sec: -1, idle_sec: 0, is_self: e.is_player };
            if (!e.is_player) {
                info.next_score_sec = _nextScoreSec(e.robot, nowUnix, pool.created_unix, elapsed,
                    stalking.indexOf(e.robot.id) >= 0);
                info.idle_sec = _idleSec(e.robot, nowUnix, pool.created_unix, elapsed);
            }
            out.push(info);
        }
        return out;
    }
    function _freezeFuture(r, elapsedMin, cfg) {        // :322-336 — bỏ mọi bước tương lai
        var kept = [], lastMin = -1.0;
        for (var i = 0; i < r.timeline.length; i++) {
            var pt = r.timeline[i];
            if (pt.min <= elapsedMin) {
                kept.push(pt);
                if (pt.min > lastMin) lastMin = pt.min;
            }
        }
        r.timeline = kept;
        r.last_update_min = cfg.stalk_dt_from_freeze || lastMin < 0 ? elapsedMin : lastMin;
    }
    // :350-393 (all_robots) — top `cap` robot đuổi tới tối đa (điểm người chơi - 2), tốc độ <= 1,5 điểm / phút
    function _applyCatchUp(pool, playerScore, playerUnix, elapsedMin) {
        var cfg = pool.config;
        var cap = Math.min(_stalkCapacity(playerScore, cfg), cfg.stalk_top_pool);
        if (cap <= 0) return false;
        var scored = _scoredDesc(pool, elapsedMin), targets = scored.slice(0, Math.min(cap, scored.length));
        var curMin = Math.floor(elapsedMin), changed = false;
        for (var i = 0; i < targets.length; i++) {
            var r = targets[i].r, dn = playerScore - targets[i].s;
            var last = r.last_update_min >= 0 ? r.last_update_min : elapsedMin;
            var delta = _catchUpDelta(dn, Math.max(0, elapsedMin - last), cfg);
            if (delta <= 0) continue;
            // ts = lúc người chơi ghi điểm + 5..30 s (robot_stalking.gd:61-62): đồng điểm thì người chơi đứng trên
            r.timeline.push({ min: curMin, delta: delta,
                ts: playerUnix + _randi(cfg.stalk_overtake_delay_min, cfg.stalk_overtake_delay_max) });
            r.stalking = true;
            r.last_update_min = elapsedMin;
            changed = true;
        }
        return changed;
    }
    // :192-219 — vượt x_base thì đóng băng tương lai mọi robot rồi bật đuổi bám
    function _svcOnPlayerScore(key, score, scoreUnix) {
        var pool = _pool(key);
        if (!pool) return;
        var elapsed = (_effectiveNow(pool, _now()) - pool.created_unix) / 60.0;
        pool.player_last_score = score;
        pool.player_last_unix = scoreUnix;
        if (!pool.stalk_active && score > pool.x_base) {
            pool.stalk_active = true;
            for (var i = 0; i < pool.robots.length; i++) _freezeFuture(pool.robots[i], elapsed, pool.config);
        }
        if (pool.stalk_active) _applyCatchUp(pool, score, scoreUnix, elapsed);
        _save();
    }
    function _svcMarkRobotActive(key, robotId, now) {   // :267-279
        var pool = _pool(key);
        if (!pool) return;
        var stamp = _effectiveNow(pool, now >= 0 ? now : _now());
        for (var i = 0; i < pool.robots.length; i++) {
            var r = pool.robots[i];
            if (r.id !== robotId) continue;
            if (stamp - r.marked_active_unix < MARK_ACTIVE_MIN_STEP_SEC) return;
            r.marked_active_unix = stamp;
            _save();
            return;
        }
    }
    function isRobotStalking() { var p = _pool(_d.robot_key); return !!p && p.stalk_active; }   // :159-160, robot_service.gd:284-286

    // ===================== RankActivityConfig / Period =====================
    // rank_activity_config.gd:121-127 — cá = mạng còn lại; màn cá vàng x5; màn vô hạn mạng 3
    function mapCollect(levelCats, remainingFish, isGoldenFish, isInf) {
        if (isGoldenFish) return remainingFish * GOLDEN_FISH_COLLECT_RATIO;
        if (isInf) return INF_LEVEL_COLLECT;
        return remainingFish;
    }
    function hasReward(rank) { return rank > 0 && rank <= 3; }            // :132-133
    function isEndSoloPodiumRank(rank) { return rank >= END_SOLO_PODIUM_RANK_MIN && rank <= END_SOLO_PODIUM_RANK_MAX; }  // :182-183
    function _toolItem(kind, count) { return { kind: kind, frame_id: 0, count: count, category: CATEGORY_TOOL }; }   // award_item.gd:24-29, :98-99
    function rewardItems(rank) {                        // :190-202 — nhất: khung #100 + 2 Locate + 2 Hint; nhì 1+1; ba 1 ngẫu nhiên
        var items = [];
        if (rank === 1) items.push({ kind: '', frame_id: FIRST_PLACE_FRAME_ID, count: 1, category: CATEGORY_FRAME });
        if (rank === 1) { items.push(_toolItem('locate', 2)); items.push(_toolItem('hint', 2)); }
        else if (rank === 2) { items.push(_toolItem('locate', 1)); items.push(_toolItem('hint', 1)); }
        else if (rank === 3) items.push(_toolItem(_randi(0, 1) === 0 ? 'locate' : 'hint', 1));
        return items;
    }
    function buildFirstFrameBadgeTable(periodCount, tiered) {   // :149-170
        if (!tiered) return [{ weight: 100, badge_min: 1, badge_max: Math.max(1, periodCount) }];
        var w = [50, 30, 15, 4, 1];
        if (periodCount < 50) { w[3] += w[4]; w[4] = 0; }
        if (periodCount < 30) { w[2] += w[3]; w[3] = 0; }
        var ranges = [[1, 4], [5, 14], [15, 29], [30, 49], [50, Math.min(99, Math.max(50, periodCount))]], out = [];
        for (var i = 0; i < FIRST_FRAME_FORM_COUNT; i++)
            if (w[i] > 0) out.push({ weight: w[i], badge_min: ranges[i][0], badge_max: ranges[i][1] });
        return out;
    }
    function _shouldOpen(periodCount, level, prevAwarded, winsSinceClose, atHome, isNewSession) {   // rank_activity_period.gd:21-28
        if (periodCount === 0) return level >= UNLOCK_LEVEL;
        if (prevAwarded) return atHome || winsSinceClose >= REOPEN_WINS;
        return winsSinceClose >= REOPEN_WINS || isNewSession;
    }
    function _isExpired(now, endUnix) { return endUnix > 0 && now >= endUnix; }   // :32-33
    // :54-56 — số ngày địa phương kể từ 2026-07-16; bias = Time.get_time_zone_from_system().bias (phút)
    function globalPeriodIndex(nowUnix) {
        var tzBiasSec = -new Date(nowUnix * 1000).getTimezoneOffset() * 60;
        return Math.max(0, Math.floor((nowUnix + tzBiasSec) / 86400) - GLOBAL_T0_LOCAL_DAY);
    }
    // profile_catalog.gd:70-75 — bậc khung #100 theo số lần hạng nhất (-1 = chưa có)
    function formForWins(wins) {
        var best = -1;
        for (var i = 0; i < FIRST_FRAME_FORM_COUNT; i++) if (wins >= FIRST_FRAME_FORM_THRESHOLDS[i]) best = i;
        return best;
    }

    // ===================== truy vấn RankActivityManager =====================
    function getStateId() { return _d.state; }                                    // get_state() (:104-105)
    function isRunning() { return _d.state === State.OPEN_NOT_JOINED || _d.state === State.OPEN_JOINED; }   // :109-111
    function isJoined() { return _d.joined; }
    function isOpenNotJoined() { return _d.state === State.OPEN_NOT_JOINED; }    // :831-832
    function getCollectTotal() { return _d.collect_total; }
    function getPeriodCount() { return _d.period_count; }
    function getGroup() { return _d.group; }
    function getRemainingSec() { return Math.max(0, _d.end_unix - _now()); }   // :403-404 + rank_activity_period.gd:42-43
    function getLastWinAdvance() { return _lastWinAdvance; }
    function getLastOnlineAdvance() { return _lastOnlineAdvance; }
    function didLastWinScore() { return _lastWinScored; }
    function getLastWinIncrement() { return _lastWinIncrement; }
    function getOnlineWindowSec() { return _onlineWindowSec; }
    function setOnlineWindowSec(sec) { _onlineWindowSec = Math.max(0, sec | 0); }   // :789-790
    function _playerUnix() {                            // :389-394
        if (_d.collect_total <= 0) return ZERO_SCORE_TIE_UNIX;
        return _d.player_score_unix > 0 ? _d.player_score_unix : _d.start_unix;
    }
    function getPlayerRank() {                          // :183-187 (bỏ robot 0 điểm)
        if (!_d.robot_key) return -1;
        return _svcPlayerRank(_d.robot_key, _d.collect_total, _playerUnix(), -1, true);
    }
    function getRankForScore(score) {                   // :194-197 — hạng nếu có `score` cá (mốc thời gian hiện tại)
        if (!_d.robot_key) return -1;
        return _svcPlayerRank(_d.robot_key, score, _playerUnix(), -1, true);
    }
    function getRanking() {                             // :121-125 — mục thô {is_player, robot, score, ts_unix}
        if (!_d.robot_key) return [];
        return _svcRanking(_d.robot_key, _d.collect_total, _playerUnix(), -1, true);
    }
    function _applyFirstFrameForm(infos) {              // :166-179 — robot: bậc theo huy hiệu; mình: bậc đang đeo
        var p = null;
        for (var i = 0; i < infos.length; i++) {
            var pi = infos[i].player_info;
            if (!pi || !pi.frame || pi.frame.id !== FIRST_PLACE_FRAME_ID) continue;
            if (!_firstFrameTiered) pi.frame.form = 0;
            else if (infos[i].is_self) { p = p || _profile(); pi.frame.form = p.frame_form; }
            else pi.frame.form = Math.max(0, formForWins(pi.frame.acquired_count));
        }
        return infos;
    }
    // rank_online_helper.gd:52-83 — không robot nào trong ±2 hạng quanh mình đang "online" thì ép robot gần nhất online
    function _applyOnlineFallback(infos, win) {
        if (win <= 0 || isRobotStalking()) return;
        var self = -1, i;
        for (i = 0; i < infos.length; i++) if (infos[i].is_self) { self = i; break; }
        if (self < 0 || infos[self].score <= 0) return;
        var nb = [];
        for (var step = 1; step <= ONLINE_FALLBACK_SPAN; step++) {
            var cand = [self - step, self + step];
            for (var c = 0; c < 2; c++) {
                var idx = cand[c];
                if (idx < 0 || idx >= infos.length) continue;
                if (infos[idx].player_info && infos[idx].player_info.is_robot) nb.push(idx);
            }
        }
        for (i = 0; i < nb.length; i++) if (_isOnline(infos[nb[i]].next_score_sec, win)) return;
        if (!nb.length) return;
        var t = infos[nb[0]];
        t.next_score_sec = 0;
        t.idle_sec = 0;
        _markRobotActive(t.player_info.player_id);
    }
    function _markRobotActive(playerId) {               // :151-154
        if (!_d.robot_key || String(playerId).indexOf('robot_') !== 0) return;
        _svcMarkRobotActive(_d.robot_key, _int(String(playerId).substring(6), -1), -1);
    }
    function getRankInfos() {                           // :131-145
        if (!_d.robot_key) return [];
        var infos = _svcRankList(_d.robot_key, _selfPlayerInfo(), _d.collect_total, _playerUnix(), -1, true);
        _applyFirstFrameForm(infos);
        _applyOnlineFallback(infos, _onlineWindowSec);
        return infos;
    }
    function getPendingReward() {                       // :417-432 — {} của bản gốc = null
        if (_d.state === State.SETTLING && _d.settled && !_d.reward_claimed && hasReward(_d.final_rank)) {
            if (_lastSettleResult) return _copy(_lastSettleResult);
            return { rank: _d.final_rank, awarded: true, is_first: _d.final_rank === 1, collect_total: _d.collect_total,
                group: _d.group };
        }
        return null;
    }
    function hasHomeEntry() {                           // :500-503 — không có trạng thái "khoá": chưa mở thì ẩn ô
        if (isRunning()) return true;
        return _d.state === State.SETTLING && getPendingReward() !== null;
    }

    // ===================== vòng đời mùa =====================
    function _setState(s) {                             // :1292-1298
        _d.state = s;
        _save();
        _emit('state_changed', s);
    }
    function _foldToNotOpened() {                       // :1121-1129 — gấp mùa, bỏ pool robot
        if (_d.robot_key) { _discardPool(_d.robot_key); _d.robot_key = ''; }
        _d.rank_like = _defaultRankLike();
        _d.wins_since_close = 0;
        _d.level_cache = 0;
        _d.level_cache_active = false;
        _setState(State.NOT_OPENED);
    }
    function _openPeriod(group, tiered) {               // :932-990 — pool 49 robot, hết hạn sau 24 h
        var cfg = buildRobotConfig(), now = _now(), end = now + PERIOD_DURATION_SEC;
        var openPeriod = _d.period_count + 1, badgeTable = [];
        if (tiered) badgeTable = buildFirstFrameBadgeTable(globalPeriodIndex(now) + 1, true);
        var nick = typeof MDData !== 'undefined' && MDData.NICK ? MDData.NICK : [];   // RobotNicknamePool.NAMES
        // ProfileService.get_avatar_ids() / get_frame_ids() = AVATAR_IDS / CLASSIC_FRAME_IDS (profile_service.gd:283-289)
        var key = _createPool(cfg, _d.prev_score, _d.prev_rank, AVATAR_IDS.slice(), CLASSIC_FRAME_IDS.slice(),
            FIRST_PLACE_FRAME_ID, nick, openPeriod, end, badgeTable);
        _d.group = group;
        _d.start_unix = now;
        _d.end_unix = end;
        _d.robot_key = key;
        _d.joined = false;
        _d.collect_total = 0;
        _d.player_score_unix = 0;
        _d.settled = false;
        _d.final_rank = 0;
        _d.reward_claimed = false;
        _d.rank_like = _defaultRankLike();
        _d.wins_since_close = 0;
        _d.level_cache = 0;
        _d.level_cache_active = false;
        _d.best_encouraged_rank = 0;
        _d.last_online_rank = -1;
        _d.period_count += 1;
        _lastSettleResult = null;
        _setState(State.OPEN_NOT_JOINED);
        _emit('period_opened', _d.period_count);
    }
    // :549-567 — mùa đầu: current_level >= 11; mùa trước có quà: về Home (atHome) hoặc 10 trận thắng; không quà:
    // 10 trận thắng hoặc lần maybeOpen đầu tiên của phiên app (_new_session, không ai gọi notify_new_session)
    function maybeOpen(atHome) {
        if (true) return false;                // PANDOKU lõi (anh 01/11): bỏ xếp hạng: mùa không bao giờ mở
        var newSession = _newSession;
        _newSession = false;
        if (_d.state !== State.NOT_OPENED) return false;
        if (!_shouldOpen(_d.period_count, _int(_hostLevel(), 0), _d.prev_awarded, _d.wins_since_close, !!atHome, newSession))
            return false;
        _openPeriod(APPLIED_GROUP, _firstFrameTiered);
        return true;
    }
    function confirmParticipation() {                   // :577-582 — đóng popup New Session (bất kỳ nút nào) = tham gia
        if (_d.state !== State.OPEN_NOT_JOINED) return;
        _d.joined = true;
        _setState(State.OPEN_JOINED);
    }
    function _maybeRunSettle() {                        // :1114-1117 — hoãn khi đang trong màn
        if (_d.state === State.SETTLING && !_d.settled && !_inLevel && !_inPresentation) _settle(false);
    }
    // :1001-1102 (nhánh online) — chốt hạng tại end_unix (không bỏ robot 0 điểm)
    function _settle(deferFold) {
        if (_d.settled) return;
        var rank = 0, awarded = false;
        if (_d.joined && _d.robot_key) {
            rank = _svcPlayerRank(_d.robot_key, _d.collect_total, _playerUnix(), _d.end_unix, false);
            awarded = hasReward(rank);
        }
        _d.final_rank = rank;
        _d.settled = true;
        _d.prev_score = _d.collect_total;
        _d.prev_rank = rank;
        _d.prev_awarded = awarded;
        _save();
        _lastSettleResult = { rank: rank, awarded: awarded, is_first: rank === 1, collect_total: _d.collect_total,
            group: _d.group };
        _emit('settle_ready', _copy(_lastSettleResult));
        if (!awarded) {
            // hạng 4-6 (khung bục đơn) hoặc thắng trong màn (deferFold): giữ SETTLING, chờ notifySettlementDone sau khi hiện
            if (!isEndSoloPodiumRank(rank) && !deferFold) _foldToNotOpened();
        } else _emit('state_changed', _d.state);
    }
    function notifySettlementDone() {                   // :914-921
        if (_d.state !== State.SETTLING || !_d.settled) return;
        if (hasReward(_d.final_rank)) return;
        _d.reward_claimed = true;
        _foldToNotOpened();
    }
    function _commitLevelCache() {                      // :1133-1142
        if (!_d.level_cache_active) return;
        var committed = _d.level_cache;
        _d.collect_total += _d.level_cache;
        _d.level_cache = 0;
        _d.level_cache_active = false;
        _afterCollectChanged(committed);
    }
    function _afterCollectChanged(delta) {              // :1159-1163
        if (delta > 0) _d.player_score_unix = _now();
        if (_d.robot_key) _svcOnPlayerScore(_d.robot_key, _d.collect_total, _playerUnix());
    }
    function _clearLevelCache() { _d.level_cache = 0; _d.level_cache_active = false; }   // :1176-1178
    function _recordRankLikeSettlement(totalBefore) {   // :1167-1173 — trận ghi cá đầu tiên của mùa: robot không thả tim mình
        if (!_lastWinScored) return;
        _d.rank_like.settlement_serial += 1;
        if (totalBefore === 0 && _d.collect_total > 0)
            _d.rank_like.skip_player_like_settlement_serial = _d.rank_like.settlement_serial;
    }
    function _computeLastWin(rankBefore, totalBefore) { // :632-643 / :668-682
        var cur = getPlayerRank();
        _lastWinAdvance = Math.max(0, rankBefore - cur);
        _lastWinScored = _d.collect_total > totalBefore;
        _lastWinIncrement = Math.max(0, _d.collect_total - totalBefore);
        if (_d.last_online_rank > 0 && cur >= 1) _lastOnlineAdvance = Math.max(0, _d.last_online_rank - cur);
        else if (_d.last_online_rank < 0 && cur >= 1) _lastOnlineAdvance = 1;
        else _lastOnlineAdvance = 0;
        _d.last_online_rank = cur;                      // UniKitManager.is_online() = true
    }
    function setLevelCollect(count) {                   // :592-598 — giữ tạm, chỉ cộng khi thắng
        if (_d.state === State.NOT_OPENED) return;
        _d.level_cache = Math.max(0, count | 0);
        _d.level_cache_active = true;
        _save();
    }
    function notifyLevelWin() {                         // :610-685
        _inLevel = false;
        var st = _d.state, wasSettled = _d.settled;
        var rankBefore = getPlayerRank(), totalBefore = _d.collect_total;
        var settlingPending = st === State.SETTLING && !wasSettled;
        if (_d.joined && (st === State.OPEN_JOINED || settlingPending)) _commitLevelCache();
        else _clearLevelCache();
        if (settlingPending) {                          // mùa hết giờ trong lúc chơi: trận này vẫn tính rồi mới chốt
            _computeLastWin(rankBefore, totalBefore);
            _recordRankLikeSettlement(totalBefore);
            _save();
            _emit('ranking_changed', null);
            _settle(true);
        } else if (st === State.SETTLING) {
            _lastWinAdvance = 0; _lastWinScored = false; _lastWinIncrement = 0; _lastOnlineAdvance = 0;
        } else if (st === State.NOT_OPENED) {
            _d.wins_since_close += 1;
            _save();
            maybeOpen(false);
        } else {
            _computeLastWin(rankBefore, totalBefore);
            _recordRankLikeSettlement(totalBefore);
            _save();
            _emit('ranking_changed', null);
        }
    }
    // game_page.gd:3797-3800 — gọi trước GameState.on_level_won (:3826) nên thắng màn 10 chưa mở mùa (mở ở Win -> Next)
    function onLevelWon(info) {
        info = info || {};
        setLevelCollect(mapCollect(info.size | 0, info.lives | 0, !!info.is_golden_fish, !!info.is_inf));
        notifyLevelWin();
        return { scored: _lastWinScored, increment: _lastWinIncrement, advance: _lastWinAdvance,
            online_advance: _lastOnlineAdvance, state: _d.state, collect_total: _d.collect_total };
    }
    function onLevelStart() { _inLevel = true; }        // :586-587 (game_page.gd:1602)
    function onLevelRestart() {                         // :602-605 (game_page.gd:3173)
        _d.level_cache = 0;
        _d.level_cache_active = _d.state !== State.NOT_OPENED;
        _save();
    }
    function onLevelExit() {                            // :690-696 (game_page.gd:3164) — rời màn lúc đang chờ chốt thì chốt
        _inLevel = false;
        _clearLevelCache();
        if (_d.state === State.SETTLING) _settle(false);
        else _save();
    }
    function tick() {                                   // :1204-1220
        var st = _d.state;
        if (st !== State.OPEN_NOT_JOINED && st !== State.OPEN_JOINED) return;
        var now = _now();
        if (_isExpired(now, _d.end_unix)) {
            _setState(State.SETTLING);
            _emit('time_ticked', { remaining_sec: 0, expired: true });
            _maybeRunSettle();
        } else _emit('time_ticked', { remaining_sec: Math.max(0, _d.end_unix - now), expired: false });
    }
    // _ready (:76-94) cho một lần mở app: đặt lại biến chạy (_new_session = true), _reconcile_expiry (:1272-1279),
    // _reconcile_interrupted_reward (:1286-1289: quà đã phát mà màn quà bị cắt -> gấp mùa, AwardManager tự cộng quà).
    // _migrate_legacy_group (:1237-1264) bỏ: state mới luôn group 0/2.
    function onAppStart() {
        _resetRuntime();
        var st = _d.state;
        if ((st === State.OPEN_NOT_JOINED || st === State.OPEN_JOINED) && _isExpired(_now(), _d.end_unix)) {
            _d.state = State.SETTLING;
            _save();
        }
        _maybeRunSettle();
        if (_d.state === State.SETTLING && _d.settled && _d.reward_claimed) _foldToNotOpened();
    }
    // home_page.gd:474-475 -> on_home_shown(false) (:810-824): chốt nếu tới hạn, gấp mùa không quà, thử mở mùa mới (atHome)
    function onHomeShow() {
        _firstFrameTiered = true;
        _maybeRunSettle();
        if (_d.state === State.SETTLING && _d.settled && getPendingReward() === null) notifySettlementDone();
        maybeOpen(true);
        return homePopups();
    }
    // hàng đợi popup Home (assets/cfg/dialog_priority_strategy.json): khoá ưu tiên cao hiện trước
    function homePopups() {
        var out = [];
        // 10012 rank_reward_and_tryopen_popup (home_page.gd:1410-1436): có quà -> RANK_ACTIVITY_PAGE (tự lĩnh, AWARD) rồi
        // popup New Session; chỉ "mở chưa tham gia" thì nhánh bục đơn trả false, khoá 10008 lo popup
        if (getPendingReward() !== null || isOpenNotJoined())
            out.push({ key: 'rank_reward_and_tryopen_popup', priority: 10012, reward: getPendingReward() !== null });
        // 10011 rank_frame_unlock_popup (home_page.gd:1604-1625): bù bậc khung cho ai >= 5 lần nhất mà chưa xem bậc —
        // người mới thực tế không gặp (award_page.gd:1009 đánh dấu ngay lần nhất đầu)
        var p = _profile();
        if (!p.frame_tier_backfill_done && formForWins(p.first_place_wins) > 0)
            out.push({ key: 'rank_frame_unlock_popup', priority: 10011, form: formForWins(p.first_place_wins),
                wins: p.first_place_wins, title_key: 'RANK_TIER_CELE', title_text: _tierTitle('RANK_TIER_CELE', p.first_place_wins) });
        // 10008 rank_open_popup (home_page.gd:1527-1535)
        if (isOpenNotJoined()) out.push({ key: 'rank_open_popup', priority: 10008 });
        return out;
    }
    // rank_activity_manager.gd:514-540 — chạm ô Home: chưa tham gia -> popup New Session; còn lại -> trang bảng, đóng trang
    // xong (2 khung) Home thử popup New Session (request_rank_open_popup)
    function openHomeEntry() {
        if (!hasHomeEntry()) return '';
        return _d.state === State.OPEN_NOT_JOINED ? 'open_popup' : 'rank_page';
    }
    // sau popup New Session (home_page.gd:1566-1590; game_win_page.gd:1021-1038; game_page.gd:4141-4146 không có bước
    // sau). info = {got_it (= was_started: bấm "Got it"), identity_default (ProfileService.is_identity_default), from:
    // 'home' | 'win' | 'game'}: mùa 1 + danh tính mặc định -> PROFILE {from_rank_open_guide: true} (trừ 'game');
    // từ Home: mùa 1 hoặc bấm "Got it" thì vào màn hiện tại (X ở mùa sau thì ở lại Home); từ Win page luôn sang màn kế.
    function afterOpenPopup(info) {
        info = info || {};
        confirmParticipation();
        var first = _d.period_count === 1, from = info.from || 'home';
        if (from === 'game') return { profile_guide: false, start_level: false };
        var start = from === 'win' ? true : (first || !!info.got_it);
        return { profile_guide: first && !!info.identity_default, start_level: start };
    }

    // ===================== sau khi thắng (game_page.gd:3964-4048) =====================
    // Gọi sau onLevelWon + bay cá + streak + toast. run=false: bỏ qua. change_params: mở RANK_ACTIVITY_CHANGE_V2.
    // podium_per_game=2: has_per_game_podium() = false -> không có RANK_ACTIVITY_PODIUM (:3985-3988, :4086-4115).
    function planRankFlowAfterWin(info) {
        info = info || {};
        var out = { run: false, will_change: false, settling: false, podium: false, change_ui: 'RANK_ACTIVITY_CHANGE_V2',
            change_params: null };
        if (!_d.joined) return out;
        var st = _d.state;
        if (st !== State.OPEN_JOINED && st !== State.SETTLING) return out;
        out.will_change = _lastWinScored;
        out.settling = st === State.SETTLING;
        if (!out.will_change && !out.settling) return out;
        out.run = true;
        if (out.will_change)
            out.change_params = { advance_places: _lastWinAdvance, lives: info.lives | 0, is_golden_fish: !!info.is_golden_fish,
                rank_like_result: prepareRankLikeSettlement(true) };   // rank_like_func=2: tim + đạn (:4009-4012)
        return out;
    }
    // :4033-4048 — sau trang đổi hạng: mùa đang chốt có quà -> claim=true (claimReward(false) -> AWARD -> onAwardEnd ->
    // nếu isOpenNotJoined() thì popup New Session ngay trong màn + confirmParticipation, :4041-4042, :4141-4146);
    // không quà -> gấp mùa (bục đơn tắt)
    function finishRankFlowAfterWin() {
        if (_d.state === State.SETTLING) {
            if (getPendingReward() !== null) return { claim: true };
            notifySettlementDone();
        }
        return { claim: false };
    }
    // ống cá trong màn (RankCollectorCell): tạo khi mùa chạy + đã tham gia (game_page.gd:575); bay cá khi thắng có ghi cá
    function collectorVisible() { return isRunning() && _d.joined; }
    function canPlayCollectFlight() {                   // game_page.gd:669-685 (không xét mạng)
        return _d.joined && (_d.state === State.OPEN_JOINED || _d.state === State.SETTLING) && _lastWinScored;
    }

    // ===================== quà mùa (claim, AWARD, x2, khung #100) =====================
    function _placeWinCountAfterClaim(place) {          // :880-893 (ProfileService chưa cộng khung lúc này)
        if (place === 1) return _profile().first_place_wins + 1;
        if (place === 2) { _d.place2_wins += 1; _save(); return _d.place2_wins; }
        if (place === 3) { _d.place3_wins += 1; _save(); return _d.place3_wins; }
        return 0;
    }
    // :840-875 — phát quà top 3: reward_claimed = true lưu TRƯỚC khi hiện (bị cắt giữa chừng thì lần mở app sau gấp mùa)
    function claimReward(atHome) {
        if (atHome === undefined) atHome = true;
        if (_rewardPresenting) return null;
        if (_d.state !== State.SETTLING || !_d.settled || _d.reward_claimed) return null;
        _rewardAtHome = !!atHome;
        var items = rewardItems(_d.final_rank);
        if (!items.length) { _d.reward_claimed = true; _foldToNotOpened(); return null; }
        _rewardPresenting = true;
        var award = { uid: _nextUid(), items: items, display_type: AWARD_DISPLAY.RANK_GIFT, reason: 'challenge_get_dlg',
            bonus_reason: 'challenge_reward_get_dlg', doubled: false, ad_placement: 'reward', ad_position: 'rank_reward' };
        _d.reward_claimed = true;
        _save();
        var top3 = [], infos = getRankInfos().slice(0, 3);
        for (var i = 0; i < infos.length; i++) top3.push(infos[i].player_info);
        var place = _d.final_rank;
        award.params = { top3_infos: top3, place: place, win_count: _placeWinCountAfterClaim(place) };
        return award;
    }
    // :897-909 — trang quà đóng: gấp mùa, mở mùa mới ngay nếu lĩnh ở Home (mùa trước có quà)
    function onAwardEnd(award) {
        _rewardPresenting = false;
        if (_d.state !== State.SETTLING) return false;
        _foldToNotOpened();
        return maybeOpen(_rewardAtHome);
    }
    // x2 (quảng cáo thưởng, vị trí "rank_reward", award_page.gd:650-702): chỉ nhân đạo cụ, khung không (award_manager.gd:179-189)
    function doubleAward(award) { if (award) award.doubled = true; return award; }
    // award_manager.gd:163-216 — {hint, locate, frames[{frame_id, count}]} người gọi cộng vào kho / ProfileService.grant_frame
    function awardGrants(award) {
        var out = { hint: 0, locate: 0, frames: [] };
        if (!award || !award.items) return out;
        for (var pass = 0; pass < (award.doubled ? 2 : 1); pass++) {
            for (var i = 0; i < award.items.length; i++) {
                var it = award.items[i];
                if (!(it.count > 0)) continue;
                if (it.category === CATEGORY_FRAME) {
                    if (pass === 0 && it.frame_id > 0) out.frames.push({ frame_id: it.frame_id, count: it.count });
                } else if (it.kind) out[it.kind] = (out[it.kind] || 0) + it.count;
            }
        }
        return out;
    }
    // award_page.gd:577-618 + award_item.gd:71-90 (prop_position=0: Locate trước Hint) — ô đạo cụ trang AWARD (bỏ khung)
    function displayItems(award) {
        var list = [], i;
        if (!award || !award.items) return list;
        for (i = 0; i < award.items.length; i++)
            if (award.items[i].category !== CATEGORY_FRAME)
                list.push({ kind: award.items[i].kind, count: award.items[i].count, icon: TOOL_ICON[award.items[i].kind] || '' });
        var h = -1, l = -1;
        for (i = 0; i < list.length; i++) {
            if (list[i].kind === 'hint' && h < 0) h = i;
            else if (list[i].kind === 'locate' && l < 0) l = i;
        }
        if (h >= 0 && l >= 0 && l > h) { var t = list[h]; list[h] = list[l]; list[l] = t; }
        return list;
    }
    function _tierTitle(key, wins) {                    // award_page.gd:902-907
        var text = MDData.tr(key);
        if (key !== 'RANK_TIER_CELE') return text;
        return MDData.format(text, { '0': '[color=' + TIER_WINS_COLOR + '][font_size=' + TIER_WINS_FONT_SIZE + ']' + wins +
            '[/font_size][/color]' });
    }
    // award_page.gd:789-877, :927-1011 — bước khung #100 sau Collect (rank_1st_frame=1). beforeWins = số lần nhất TRƯỚC
    // khi cộng; lần nhất đầu tiên luôn có chọn bậc (bậc 0) không có anim Up; tới 5/15/30/50 lần: bậc mới + anim Up.
    // Equip -> on_hide: ProfileService.set_frame_id(100) + set_frame_form(form); Equip / Collect đều set_frame_red_dot +
    // mark_frame_tier_backfill_done.
    function frameAwardStep(beforeWins, count, backfillDone) {
        var before = Math.max(0, beforeWins | 0), after = before + (count === undefined ? 1 : count | 0);
        var afterForm = formForWins(after), tierChoice = afterForm > formForWins(before);
        var unlocked = tierChoice && afterForm > 0 ? afterForm : -1;
        var key = before > 0 && !backfillDone ? 'RANK_TIER_CELE' : 'RANK_TIER_UNLOCK';
        return {
            before: before, after: after, first_time: before <= 0,
            count_static: before <= 0 ? after : before,                     // :827-833
            count_roll: before > 0,                                         // anim Increase before -> after
            hold_sec: before <= 0 ? 0.6334 : 0.8,                           // :29-30, :840-845
            tier_choice: tierChoice, form: Math.max(unlocked, 0), play_up_anim: unlocked >= 0,
            title_key: tierChoice ? key : '', title_text: tierChoice ? _tierTitle(key, after) : '',
            equip_key: 'RANK_TIER_EQUIP', collect_key: 'RANK_TIER_COLLECT',
            equip: { frame_id: FIRST_PLACE_FRAME_ID, frame_form: Math.max(unlocked, 0) },
            sets_red_dot: tierChoice, marks_backfill_done: tierChoice,         // :992, :1009
            fly_to_profile_if_home: !tierChoice && before <= 0              // :870-877 (không thì chỉ Disappear)
        };
    }
    // rank_gift_cell.gd:219-221 — "You've won 1st place N times!" (N màu #02BE52 cỡ 80)
    function giftText(place, count) {
        var key = 'RANK_GIFT_WIN_TIMES_' + _clamp(place | 0, 1, 3);
        return { key: key, count: count, color: '#' + GIFT_NUM_COLOR,
            text: MDData.fmt(MDData.tr(key), [GIFT_NUM_COLOR, GIFT_NUM_FONT, count]) };
    }

    // ===================== tim + đạn chữ (rank_like_func = 2) =====================
    function _currentRankLikeRobots() {                 // :344-356
        var out = [], infos = getRankInfos();
        for (var i = 0; i < infos.length; i++) {
            var pi = infos[i].player_info;
            if (!pi || !pi.is_robot || !pi.player_id) continue;
            out.push({ id: pi.player_id, nickname: pi.nickname, rank: infos[i].rank });
        }
        return out;
    }
    function _isCurrentRankLikeRobot(id) {              // :359-365
        if (!_d.joined || !id) return false;
        var rs = _currentRankLikeRobots();
        for (var i = 0; i < rs.length; i++) if (rs[i].id === id) return true;
        return false;
    }
    function _robotLikeState(id) {                      // :368-375
        var liked = _has(_d.rank_like.player_liked_robot_ids, id);
        var self = Math.max(0, _int(_d.rank_like.robot_self_like_counts[id], 0));
        return { valid: true, liked_by_player: liked, heart_count: self + (liked ? 1 : 0) };
    }
    function _selfLikeState() {                         // :378-384
        var liked = !!_d.rank_like.player_liked_self;
        return { valid: true, liked_by_player: liked, heart_count: _d.rank_like.player_liker_order.length + (liked ? 1 : 0) };
    }
    function getPlayerReceivedLikeCount() { return _d.rank_like.player_liker_order.length; }
    function getPlayerSelfLikeState() { return _d.joined ? _selfLikeState() : { valid: false }; }   // :245-248
    function getRobotLikeState(id) { return _isCurrentRankLikeRobot(id) ? _robotLikeState(id) : { valid: false }; }
    function getRankLikeDisplayStates() {               // :269-280 — tim trên trang đổi hạng (trang bảng không có tim)
        var out = {};
        if (!_d.joined) return out;
        out[SELF_LIKE_TARGET_ID] = _selfLikeState();
        var rs = _currentRankLikeRobots();
        for (var i = 0; i < rs.length; i++) if (rs[i].id) out[rs[i].id] = _robotLikeState(rs[i].id);
        return out;
    }
    function togglePlayerSelfLike() {                   // :252-257
        if (!_d.joined) return { valid: false };
        _d.rank_like.player_liked_self = !_d.rank_like.player_liked_self;
        _save();
        return _selfLikeState();
    }
    function togglePlayerLike(id) {                     // :284-292
        if (!_isCurrentRankLikeRobot(id)) return { valid: false };
        if (_has(_d.rank_like.player_liked_robot_ids, id)) delete _d.rank_like.player_liked_robot_ids[id];
        else _d.rank_like.player_liked_robot_ids[id] = true;
        _save();
        return _robotLikeState(id);
    }
    // rank_activity_change_page_v2.gd:962-976 — bấm tim (mình hoặc robot)
    function toggleLike(targetId) {
        return targetId === SELF_LIKE_TARGET_ID ? togglePlayerSelfLike() : togglePlayerLike(targetId);
    }
    function _selfLikeRule(rank) {                      // rank_like_logic.gd:79-86
        if (rank >= 1 && rank <= 3) return { chance: 20, max_add: 3 };
        if (rank >= 4 && rank <= 15) return { chance: 10, max_add: 2 };
        if (rank >= 16 && rank <= 50) return { chance: 5, max_add: 2 };
        return { chance: 0, max_add: 0 };
    }
    function _likeProbability(playerLikedRobot) { return playerLikedRobot ? 35 : 5; }   // :89-90
    function _resolveSettlement(data, ranked, allowPlayerLikes) {   // :14-38
        var newIds = [], i;
        if (allowPlayerLikes) {
            var sh = _shuffle(ranked.slice());
            for (i = 0; i < sh.length; i++) {
                if (newIds.length >= MAX_NEW_PLAYER_LIKES_PER_SETTLEMENT ||
                    data.player_liker_order.length >= MAX_PLAYER_RECEIVED_LIKES) break;
                var id = String(sh[i].id || '');
                if (!id || _has(data.robots_liked_player_ids, id)) continue;
                var likes = false;
                if (_has(data.player_liked_robot_ids, id)) likes = _randi(1, 100) <= _likeProbability(true);
                if (!likes) likes = _randi(1, 100) <= _likeProbability(false);   // trượt 35% vẫn còn lượt 5%
                if (likes) {
                    data.robots_liked_player_ids[id] = true;
                    data.player_liker_order.push(id);
                    newIds.push(id);
                }
            }
        }
        for (i = 0; i < ranked.length; i++) {           // _apply_robot_self_likes (:93-105)
            var rid = String(ranked[i].id || '');
            if (!rid) continue;
            var rule = _selfLikeRule(ranked[i].rank | 0);
            if (rule.chance <= 0 || _randi(1, 100) > rule.chance) continue;
            var cur = Math.max(0, _int(data.robot_self_like_counts[rid], 0));
            data.robot_self_like_counts[rid] = Math.min(MAX_ROBOT_SELF_LIKES, cur + _randi(0, rule.max_add));
        }
        return newIds;
    }
    function _nick(id, nicks) { return _has(nicks, id) ? String(nicks[id]) : String(id); }   // :140-141
    function _consumeBarrage(data, nicks, withBarrage) {   // :41-54 — chỉ người thả tim mới từ lần xem trước
        var n = data.player_liker_order.length, from = _clamp(data.last_seen_player_like_count, 0, n), ids = [], i;
        for (i = from; i < n; i++) ids.push(data.player_liker_order[i]);
        data.last_seen_player_like_count = n;
        if (!withBarrage || !ids.length) return [];
        if (ids.length <= 3) {                          // :108-122 — mỗi người một câu, mẫu 1..5 không lặp
            var sids = _shuffle(ids.slice()), tpl = _shuffle([1, 2, 3, 4, 5]), out = [];
            for (i = 0; i < sids.length; i++)
                out.push({ key: 'RANK_BULLET_SINGLE_' + tpl[i], args: [_nick(sids[i], nicks)] });
            return out;
        }
        var ag = _shuffle(ids.slice());                 // :125-137 — gộp: "%s, %s and %d others ..."
        return [{ key: 'RANK_BULLET_MULTIPLE_' + _randi(1, 3), args: [_nick(ag[0], nicks), _nick(ag[1], nicks), ids.length - 2] }];
    }
    function _likeResult(newIds, barrages) {            // :335-341
        return { player_received_like_count: getPlayerReceivedLikeCount(), new_player_liker_ids: newIds.slice(),
            barrages: _copy(barrages), settlement_serial: _d.rank_like.settlement_serial };
    }
    // :218-236 — chốt tim cho mỗi trận thắng có ghi cá (gọi trong planRankFlowAfterWin trước khi mở trang đổi hạng)
    function prepareRankLikeSettlement(withBarrage) {
        var empty = _likeResult([], []);
        if (!_d.joined || _d.rank_like.settlement_serial <= _d.rank_like.resolved_settlement_serial) return empty;
        var ranked = _currentRankLikeRobots();
        if (!ranked.length) return empty;
        var skip = _d.rank_like.skip_player_like_settlement_serial === _d.rank_like.settlement_serial;
        var newIds = _resolveSettlement(_d.rank_like, ranked, !skip);
        _d.rank_like.resolved_settlement_serial = _d.rank_like.settlement_serial;
        var nicks = {};
        for (var i = 0; i < ranked.length; i++) nicks[String(ranked[i].id)] = String(ranked[i].nickname);
        var barrages = _consumeBarrage(_d.rank_like, nicks, withBarrage);
        _save();
        return _likeResult(newIds, barrages);
    }
    // rank_like_logic.gd:58-76 — 3 làn xáo lại mỗi 3 viên, viên sau cách 1-3 s
    function makeBarrageSchedule(count) {
        var out = [];
        if (count <= 0) return out;
        var lanes = _shuffle([0, 1, 2]);
        for (var i = 0; i < count; i++) {
            if (i > 0 && i % BARRAGE_LANE_COUNT === 0) _shuffle(lanes);
            out.push({ lane_index: lanes[i % BARRAGE_LANE_COUNT],
                next_delay_sec: i === count - 1 ? 0.0 : _randfRange(BARRAGE_NEXT_DELAY_MIN_SEC, BARRAGE_NEXT_DELAY_MAX_SEC) });
        }
        return out;
    }
    // rank_bullet.gd:32-70 — chữ hiển thị: tham số + "" cho ô %s cuối (ảnh tim 74x65 đặt sau chữ); rich = ô cuối là
    // BBCode ảnh tim. Đạn chữ like không có named_args / inline_icons nên bỏ hai nhánh đó.
    function barrageText(b, rich) {
        var args = (b && b.args ? b.args.slice() : []);
        args.push(rich ? HEART_BBCODE : '');
        return MDData.fmt(MDData.tr(b.key), args);
    }

    // ===================== lời khen + dữ liệu các trang =====================
    // :321-332 — lần đầu trong mùa lên hạng tốt nhất <= 3: "reach"; leo >= 3 bậc: "climb"; còn lại "none"
    function consumeProgressEncouragement(maxReachRank, advanceOverride) {
        if (maxReachRank === undefined) maxReachRank = REACH_RANK_LIMIT;
        if (advanceOverride === undefined) advanceOverride = -1;
        var rank = getPlayerRank();
        if (rank >= 1 && rank <= maxReachRank && (_d.best_encouraged_rank === 0 || rank < _d.best_encouraged_rank)) {
            _d.best_encouraged_rank = rank;
            _save();
            return { kind: 'reach', rank: rank };
        }
        var adv = advanceOverride >= 0 ? advanceOverride : _lastWinAdvance;
        if (adv >= 3) return { kind: 'climb', advance: adv };
        return { kind: 'none' };
    }
    function _encouragementText(enc) {                  // rank_activity_change_page_v2.gd:1010-1026
        if (enc.kind === 'reach') {
            var r = _clamp(enc.rank | 0, 1, PODIUM_COUNT);
            var key = r === 1 ? 'RANK_PODIUM_1ST' : (r === 2 ? 'RANK_PODIUM_2ND' : 'RANK_PODIUM_3RD');
            enc.key = key;
            enc.text = MDData.tr(key).replace('{0}', String(r));
        } else if (enc.kind === 'climb') {
            enc.key = 'RANK_ENCOURAGE_CLIMB_' + _randi(1, 4);   // randi() % 4 + 1
            enc.text = MDData.fmt(MDData.tr(enc.key), [enc.advance]);
        }
        enc.show = enc.kind === 'reach' || enc.kind === 'climb';
        return enc;
    }
    function formatHms(sec) {                           // rank_activity_entry_left_cell.gd _format_hms
        sec = Math.max(0, sec | 0);
        var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
        return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
    }
    function rankText(info) {                           // rank_cell.gd:272-273 + rank_activity_page.gd:337: mình 0 cá -> "-"
        var r = info.is_self && info.score <= 0 ? 0 : info.rank;
        return r >= 1 ? String(r) : '-';
    }
    function _isOnline(nextScoreSec, win) { return nextScoreSec >= 0 && nextScoreSec <= win; }   // rank_online_helper.gd:33-34
    // online_tag.gd:60-101 + rank_online_helper.gd:40-41 — nhãn trạng thái (rank_state=1)
    function onlineTag(info) {
        var win = _onlineWindowSec, pi = info ? info.player_info : null;
        var show = win > 0 && !!pi, isSelf = !!(info && info.is_self), online = !!info && _isOnline(info.next_score_sec, win);
        var text;
        if (isSelf) text = MDData.tr('RANK_STATE_ONLINE_NOW');
        else if (online) text = MDData.tr('RANK_STATE_PLAYING_NOW');
        else {
            var sec = Math.max(0, info ? info.idle_sec | 0 : 0);
            if (sec < 3600) text = MDData.fmt(MDData.tr('RANK_STATE_MINUTES_AGO'), [Math.max(1, Math.floor(sec / 60))]);
            else if (sec < 86400) text = MDData.fmt(MDData.tr('RANK_STATE_HOURS_AGO'),
                [Math.floor(sec / 3600), Math.floor((sec % 3600) / 60)]);
            else text = MDData.fmt(MDData.tr('RANK_STATE_DAYS_AGO'), [Math.floor(sec / 86400), Math.floor((sec % 86400) / 3600)]);
        }
        var green = online || isSelf;
        return { show: show, online: online, is_self: isSelf, text: text,
            color: green ? [0.196078, 0.65098, 0.223529, 0.7] : [0.772549, 0.6, 0.482353, 0.7] };   // :28-29
    }
    function avatarPath(id) {                           // avatar_cell.gd:75-77 + avatar_cell.tscn:4-11 (head_0001..0008)
        var i = AVATAR_IDS.indexOf(id | 0);
        return i < 0 ? '' : 'assets/sprites/profile/avatars/head_000' + AVATAR_IDS[i] + '.png';
    }
    function framePath(id, form) {                      // avatar_cell.gd:186-196 + avatar_cell.tscn:12-24 ('' = ẩn khung)
        id = id | 0;
        if (CLASSIC_FRAME_IDS.indexOf(id) >= 0) return 'assets/sprites/profile/frames/frame_000' + id + '.png';
        if (id !== FIRST_PLACE_FRAME_ID) return '';
        var f = form >= 0 && form < FIRST_FRAME_FORM_COUNT ? form | 0 : 0;
        return 'assets/sprites/profile/frames/frame_0100' + (f > 0 ? '_' + f : '') + '.png';
    }
    // avatar_cell.gd:56-66, :116-121 — ô avatar của một PlayerInfo: ảnh đầu, khung theo bậc, huy hiệu số khi count >= 1
    function avatarCellData(pi) {
        var fr = pi && pi.frame ? pi.frame : { id: 0, acquired_count: -1, form: 0 };
        var count = fr.acquired_count | 0;
        return { avatar_path: pi ? avatarPath(pi.avatar_id) : '', frame_path: framePath(fr.id, fr.form),
            count_visible: count >= 1, count_text: count >= 1 ? String(count) : '' };
    }
    function _findSelf(infos) { for (var i = 0; i < infos.length; i++) if (infos[i].is_self) return infos[i]; return null; }
    // rank_activity_open_popup_page.gd:34-60, :100-120 (+ .tscn:116, :208) — "Got it" -> got_it = true; X -> false
    function getOpenPopupData() {
        var rem = getRemainingSec();
        return { title_key: 'RANK_OPEN_TITLE', desc_key: 'RANK_OPEN_DESC_FISH', confirm_key: 'RANK_OPEN_CONFIRM',
            remaining_sec: rem, countdown_text: formatHms(rem), period_count: _d.period_count, first_season: _d.period_count === 1 };
    }
    // rank_activity_entry_left_cell.gd:91-161 (+ .tscn:566 RANK_ENTRY_OPEN); ô hiện khi has_home_entry (home_page.gd:2444-2451)
    function getHomeEntry() {
        var pending = getPendingReward(), pr = pending !== null, rem = getRemainingSec();
        var hasRank = !pr && _d.joined && _d.collect_total > 0, rank = hasRank ? getPlayerRank() : 0;
        return {
            visible: hasHomeEntry(),
            state_open: pr, state_active: !pr, podium_visible: !pr,    // StateOpen: "OPEN" + rương; StateActive: đếm ngược
            chest_skin: pr ? CHEST_SKIN_BY_RANK[_clamp(pending.rank, 1, 3)] : '', chest_anim: pr ? 'Idle' : '',
            open_text: MDData.tr('RANK_ENTRY_OPEN'), remaining_sec: rem, countdown_text: formatHms(rem),
            rank_visible: hasRank, rank: rank, rank_text: hasRank ? String(rank) : ''
        };
    }
    // rank_activity_page.gd:87-141, :188-210, :258-301, :333-347 — trang bảng: bục top 3 có rương, danh sách mọi hạng
    // (podium_count 0: cả top 3 cũng có hàng), không tim (:360-366). Có quà chờ thì trang tự gọi claimReward(true) (AWARD
    // đè lên); state_changed NOT_OPENED trong lúc lĩnh thì trang tự đóng (:144-156). Nút "Go to Collect" (.tscn:2610) vào
    // màn hiện tại và đóng Home + trang (:620-627).
    function getRankPageData() {
        setOnlineWindowSec(ONLINE_WINDOW_SEC);          // :90
        var infos = getRankInfos(), podium = [null, null, null], rem = getRemainingSec();
        for (var i = 0; i < infos.length; i++) if (infos[i].rank >= 1 && infos[i].rank <= PODIUM_COUNT) podium[infos[i].rank - 1] = infos[i];
        return { infos: infos, my_rank_info: _findSelf(infos), podium: podium, show_box: true,
            chest_skins: [CHEST_SKIN_BY_RANK[1], CHEST_SKIN_BY_RANK[2], CHEST_SKIN_BY_RANK[3]], show_hearts: false,
            remaining_sec: rem, countdown_text: formatHms(rem), pending_reward: getPendingReward() !== null,
            title_key: 'RANK_TITLE', cta_key: 'RANK_CTA_COLLECT', cta: 'play_current_level' };
    }
    // rank_activity_change_page_v2.gd:482-553, :720-822, :1032-1268 — dữ liệu trang đổi hạng (podium_per_game=2).
    // params = change_params của planRankFlowAfterWin. Gọi một lần lúc mở trang (tiêu thụ lời khen, xếp lịch đạn).
    function getChangeData(params) {
        params = params || {};
        setOnlineWindowSec(ONLINE_WINDOW_SEC);          // :485
        var inc = params.score_increment !== undefined ? params.score_increment | 0 : _lastWinIncrement;   // :510-511
        var advance = params.advance_places | 0;        // :512
        var infos = getRankInfos(), likes = getRankLikeDisplayStates(), my = _findSelf(infos);
        var wasUnranked = my !== null && (my.score - inc) <= 0;   // :730
        var myNew = my ? my.rank : 0, myOld = myNew, oldScore = my ? Math.max(0, my.score - inc) : 0;
        if (my) {                                       // :735-743 — hạng cũ = hạng nếu chỉ có số cá cũ
            var rfs = getRankForScore(oldScore);
            if (rfs >= 1) { myOld = _clamp(rfs, myNew, infos.length); advance = Math.max(0, myOld - myNew); }
            else myOld = myNew;
        }
        var onPodium = myNew >= 1 && myNew <= PODIUM_COUNT, oldOnPodium = myOld >= 1 && myOld <= PODIUM_COUNT;
        var oldOrder = infos.slice();                   // _build_old_order (:814-821)
        if (myNew >= 1 && myOld > myNew && myNew <= oldOrder.length) {
            var me = oldOrder.splice(myNew - 1, 1)[0];
            oldOrder.splice(Math.min(myOld - 1, oldOrder.length), 0, me);
        }
        var podiumOld = [], podiumNew = [], rows = [], overtaken = [], i;
        for (i = 0; i < PODIUM_COUNT; i++) { podiumOld.push(oldOrder[i] || null); podiumNew.push(infos[i] || null); }
        for (i = 0; i < infos.length; i++) {
            if (infos[i].rank > PODIUM_COUNT) rows.push(infos[i]);
            if (infos[i].rank > myNew && infos[i].rank <= myOld) overtaken.push(infos[i]);   // bị mình vượt (dịch xuống 1)
        }
        var anim;                                       // nhánh hoạt cảnh (:1054-1063, :1210-1259)
        if (inc <= 0 && advance <= 0) anim = 'static';
        else if (onPodium && advance > 0) anim = oldOnPodium ? 'podium_swap' : 'podium_promotion';
        else if (onPodium) anim = 'podium_stay';
        else if (advance > 0) anim = 'list_rise';
        else anim = 'lift_drop';
        var enc = _encouragementText(consumeProgressEncouragement(REACH_RANK_LIMIT, advance));   // :545-546
        var raw = params.rank_like_result && params.rank_like_result.barrages ? params.rank_like_result.barrages : [];
        var sched = makeBarrageSchedule(raw.length), barrages = [];   // :627-639
        for (i = 0; i < raw.length; i++)
            barrages.push({ key: raw[i].key, args: raw[i].args, text: barrageText(raw[i]), rich_text: barrageText(raw[i], true),
                heart_icon: HEART_ICON, lane_index: sched[i].lane_index, next_delay_sec: sched[i].next_delay_sec,
                traverse_sec: BARRAGE_TRAVERSE_SEC });
        var rem = getRemainingSec();
        return {
            infos: infos, like_states: likes, my_rank_info: my, my_new_rank: myNew, my_old_rank: myOld, advance: advance,
            win_increment: inc, was_unranked: wasUnranked, old_score: oldScore, new_score: my ? my.score : 0,
            self_start_rank: wasUnranked ? 0 : myOld, my_on_podium: onPodium, my_old_on_podium: oldOnPodium,
            podium_old: podiumOld, podium_new: podiumNew, rows: rows, overtaken: overtaken, anim: anim,
            encouragement: enc, barrages: barrages, lives: params.lives | 0, is_golden_fish: !!params.is_golden_fish,
            remaining_sec: rem, countdown_text: formatHms(rem), title_key: 'RANK_TITLE', tap_key: 'RANK_TAP_CONTINUE',
            can_skip: false                             // leaderboard_anim=0: chỉ đóng được sau khi hoạt cảnh xong
        };
    }

    return {
        State: State, SELF_LIKE_TARGET_ID: SELF_LIKE_TARGET_ID, ONLINE_WINDOW_SEC: ONLINE_WINDOW_SEC, UNLOCK_LEVEL: UNLOCK_LEVEL,
        PERIOD_DURATION_SEC: PERIOD_DURATION_SEC, REOPEN_WINS: REOPEN_WINS, ROBOT_COUNT: ROBOT_COUNT,
        FIRST_PLACE_FRAME_ID: FIRST_PLACE_FRAME_ID, FIRST_FRAME_FORM_THRESHOLDS: FIRST_FRAME_FORM_THRESHOLDS,
        AWARD_DISPLAY: AWARD_DISPLAY, HEART_ICON: HEART_ICON,
        setNow: setNow, setRandom: setRandom, setHost: setHost, on: on,
        getState: getState, setState: setState, defaultState: defaultState,
        onAppStart: _api(onAppStart), tick: _api(tick), onHomeShow: _api(onHomeShow),
        onLevelStart: _api(onLevelStart), onLevelRestart: _api(onLevelRestart), onLevelExit: _api(onLevelExit),
        onLevelWon: _api(onLevelWon), setLevelCollect: _api(setLevelCollect), notifyLevelWin: _api(notifyLevelWin),
        maybeOpen: _api(maybeOpen), confirmParticipation: _api(confirmParticipation), afterOpenPopup: _api(afterOpenPopup),
        planRankFlowAfterWin: _api(planRankFlowAfterWin), finishRankFlowAfterWin: _api(finishRankFlowAfterWin),
        notifySettlementDone: _api(notifySettlementDone), claimReward: _api(claimReward), onAwardEnd: _api(onAwardEnd),
        doubleAward: doubleAward, awardGrants: awardGrants, displayItems: displayItems, frameAwardStep: frameAwardStep,
        giftText: giftText, homePopups: _api(homePopups), openHomeEntry: openHomeEntry, hasHomeEntry: hasHomeEntry,
        getHomeEntry: _api(getHomeEntry), getOpenPopupData: getOpenPopupData, getRankPageData: _api(getRankPageData),
        getChangeData: _api(getChangeData), getPendingReward: getPendingReward,
        prepareRankLikeSettlement: _api(prepareRankLikeSettlement), toggleLike: _api(toggleLike),
        togglePlayerLike: _api(togglePlayerLike), togglePlayerSelfLike: _api(togglePlayerSelfLike),
        getRankLikeDisplayStates: _api(getRankLikeDisplayStates), getPlayerSelfLikeState: getPlayerSelfLikeState,
        getRobotLikeState: _api(getRobotLikeState), getPlayerReceivedLikeCount: getPlayerReceivedLikeCount,
        makeBarrageSchedule: makeBarrageSchedule, barrageText: barrageText,
        consumeProgressEncouragement: _api(consumeProgressEncouragement),
        getRankInfos: _api(getRankInfos), getRanking: _api(getRanking), getPlayerRank: _api(getPlayerRank),
        getRankForScore: _api(getRankForScore), getRemainingSec: getRemainingSec, getCollectTotal: getCollectTotal,
        getPeriodCount: getPeriodCount, getGroup: getGroup, getStateId: getStateId, isRunning: isRunning,
        isJoined: isJoined, isOpenNotJoined: isOpenNotJoined, isRobotStalking: isRobotStalking,
        getLastWinAdvance: getLastWinAdvance, getLastOnlineAdvance: getLastOnlineAdvance, didLastWinScore: didLastWinScore,
        getLastWinIncrement: getLastWinIncrement, getOnlineWindowSec: getOnlineWindowSec, setOnlineWindowSec: setOnlineWindowSec,
        collectorVisible: collectorVisible, canPlayCollectFlight: canPlayCollectFlight,
        onlineTag: onlineTag, rankText: rankText, formatHms: formatHms, avatarPath: avatarPath, framePath: framePath,
        avatarCellData: avatarCellData,
        formForWins: formForWins, mapCollect: mapCollect, rewardItems: rewardItems, hasReward: hasReward,
        buildFirstFrameBadgeTable: buildFirstFrameBadgeTable, buildRobotConfig: buildRobotConfig,
        globalPeriodIndex: globalPeriodIndex
    };
})();
