// FILE: src/jsGames/Meowdoku/MDStreak.js
/**
 * MDStreak — logic thuần của Daily Streak (chuỗi ngày thắng, điểm danh mỗi ngày) Meowdoku 1.19.1.
 * Port từ scripts/module/daily_streak/core/feature_daily_streak.gd (autoload StreakManager), model/streak_data.gd và phần
 * tự tính của view/streak_page.gd, view/streak_revive_flow.gd, view/streak_revive_page.gd, view/streak_entry_top_cell.gd,
 * view/other/streak_day_slot.gd. Không dựng UI, không đụng localStorage, không có ngẫu nhiên.
 *
 * A/B chốt: daily_streak=1 (VALUE_BASIC: không nút Go to Play, luồng streak chạy sau luồng rank trong màn — không đảo),
 * dailystreak_icon=4 (VALUE_WOOL: cuộn len "IconWool", gợi ý DAILY_STREAK_TAP_YARN, anim WoolSign mỗi lần điểm danh),
 * daily_streak_encourage=0 (không thanh khen giờ chơi), streak_protect -> REVIVE_MAX_DAYS_BASELINE=1 (chỉ cứu khi lỡ đúng
 * 1 ngày), home_entry_shape=4 (ô streak trên đỉnh Home = streak_entry_top_cell). Ngày = lịch ĐỊA PHƯƠNG của máy
 * (Time.get_date_dict_from_system(false)); so ngày bằng số ngày Julius (JDN) nên qua tháng / năm / nhuận vẫn đúng.
 *
 * TRẠNG THÁI (getState / setState, người gọi lưu dưới khoá md_streak) = StreakData.to_dict (streak_data.gd:53-66).
 * Mặc định cài mới: defaultState().
 *   current_streak            chuỗi hiện tại (đứt thì vẫn giữ số cũ, hiển thị 0)
 *   best_streak               chuỗi dài nhất
 *   last_checkin_date         "YYYY-MM-DD" ngày điểm danh gần nhất ("" = chưa từng)
 *   last_checkin_minute       phút trong ngày lúc điểm danh (-1 = chưa có)
 *   streak_start_weekday      thứ của ô đầu hàng tuần (0 = CN .. 6 = T7; -1 = chưa có)
 *   reward_cycle_day          ngày thứ mấy của chu kỳ quà (chia hết 7 = mở rương)
 *   last_group                nhóm A/B daily_streak đã ghi (-1 = chưa)        pending_switch_page   popup đổi nhóm (luôn 0)
 *   pending_win_checkin_date  "YYYY-MM-DD": thắng hôm đó nhưng đang chờ chọn cứu chuỗi ("" = không)
 *   icon_group / icon_group_date   nhóm icon đã chốt trong ngày (4) / ngày chốt
 *
 * API (gọi theo đúng chỗ bản gốc gọi):
 *   setNow(fn) đồng hồ ms (mặc định Date.now)     setRandom(fn) giữ cho đồng bộ API (streak không dùng ngẫu nhiên)
 *   setHost({tutorialDone: fn -> bool (GameState.is_tutorial_done, mặc định true), nextUid: fn -> int (GlobalUniqueId
 *            dùng chung với MDRank; mặc định bộ đếm riêng từ 1)})
 *   getState() / setState(obj) / defaultState()     on(fn(event, payload)) -> hàm huỷ. Sự kiện (phát sau khi lệnh xong):
 *            'save' (lưu getState()), 'streak_updated', 'checkin_completed'(result), 'award_dispatched'(award)
 *   onAppStart()       = _ready (feature_daily_streak.gd:49-71): chốt lượt thắng còn treo chờ cứu chuỗi
 *   tick()             = _on_day_watch_tick mỗi 1 s (:77-82): qua ngày -> 'streak_updated', trả true
 *   settleWin(source)  'main' (game_page.gd:3875) | 'challenge' (daily_game_page.gd:911) -> winFlowFlags()
 *   winFlowFlags() -> {run, revive, show}       pageModeAfterWin() -> 'lit' | 'settle' | ''   (game_page.gd:3935-3954)
 *   getRevivePageData() / reviveStreak() / giveUpRevive()     trang STREAK_BACKFILL (streak_revive_flow.gd:41-71)
 *   getPageData(mode, {from_lit}) mode 'main' | 'lit' | 'settle'     getEntryData()   ô streak trên Home
 *   claimReward() -> award | null      consumePendingShow()      getPendingAward()
 *   doubleAward(award) / awardGrants(award) / displayItems(award)
 *   isUnlocked / canCheckinToday / isWinQualifies / notifyWin / doCheckin / shouldOfferRevive /
 *   hasPendingReviveDecision / markPendingWinCheckin / getReviveInfo / getReviveAnim / getLastCheckinMinute /
 *   getDisplayStreak / getWeekSlots / hasPendingShow / getPendingShowUid / isBroken / missedDays /
 *   getEffectiveIconGroup / notifyGroupDyed    = cùng tên hàm GDScript (camelCase)
 * Rương ngày 7 (2 Hint + 2 Locate) được "dispatch" ngay lúc điểm danh như AwardManager.dispatch (award_manager.gd:84-112):
 * người gọi lưu award của sự kiện 'award_dispatched' vào danh sách "đang bay", cộng awardGrants(award) khi trang AWARD
 * đóng hoặc ở lần mở app sau nếu bị cắt (award_manager.gd:64-67, :163-216).
 */
var MDStreak = (function () {
    var CYCLE_LENGTH = 7;                                   // feature_daily_streak.gd:12
    var REWARD_BASE = [['hint', 2], ['locate', 2]];         // streak_data.gd:7 {"hint": 2, "locate": 2} (giữ thứ tự khoá)
    var REVIVE_MAX_DAYS_BASELINE = 1;                       // streak_protect_config.gd:32
    var DAILY_STREAK_GROUP = 1;                             // daily_streak=1 (daily_streak_config.gd:21)
    var ICON_GROUP = 4;                                     // dailystreak_icon=4 (dailystreak_icon_config.gd:19)
    var DisplayState = { MAIN: 0, LIT: 1, SETTLE: 2 };      // streak_page.gd:26
    var WEEKDAY_LABELS = ['WEEKDAY_SUN', 'WEEKDAY_MON', 'WEEKDAY_TUE', 'WEEKDAY_WED', 'WEEKDAY_THU', 'WEEKDAY_FRI',
        'WEEKDAY_SAT'];                                     // streak_page.gd:28
    var SETTLE_SLOT_DELAY = 20.0 / 60.0, LIT_SLOT_DELAY = 62.0 / 60.0;                      // streak_page.gd:30-31
    var ADD_AFTER_CHECKIN = 0.9, RECOVER_TO_CHECKIN = 1.1167, CHECKIN_TO_CHEST = 2.0836 - 1.1167,
        CHEST_CHECKIN_TO_NEWWEEK = 1.0, NEWWEEK_TO_CHECKIN = 0.75, RECOVER_ICON_START_DELAY = 0.5;   // streak_page.gd:64-75
    var COLOR_CHECKED = [0.94509804, 0.5764706, 0.1254902, 1];                             // streak_day_slot.gd:23
    var COLOR_INACTIVE = [0.5769231, 0.3522559, 0.3522559, 1];                             // streak_day_slot.gd:24
    var ICON_NODE = 'IconWool', ICON_CHECKIN_ANIM = 'WoolSign';                            // dailystreak_icon_config.gd:23, :55
    var TAP_HINT_KEY = 'DAILY_STREAK_TAP_YARN';                                            // dailystreak_icon_config.gd:185-189
    var AWARD_DISPLAY_STREAK_GIFT = 1, CATEGORY_TOOL = 0;   // award_manager.gd:31-35, award_item.gd:16
    var TOOL_ICON = { locate: 'assets/sprites/game/tool_cat_item.png', hint: 'assets/sprites/game/icon_hint_lamp.png' };  // award_cell.gd:29-33

    // ===================== tiêm đồng hồ / host =====================
    var _nowMs = function () { return Date.now(); };
    var _rand = Math.random;                                // không dùng — streak không có ngẫu nhiên
    var _hostTutorialDone = function () { return true; };
    var _hostNextUid = null, _uidSeq = 0;
    function setNow(fn) { _nowMs = fn || function () { return Date.now(); }; }
    function setRandom(fn) { _rand = fn || Math.random; }
    function setHost(h) {
        h = h || {};
        if (h.tutorialDone) _hostTutorialDone = h.tutorialDone;
        if (h.nextUid) _hostNextUid = h.nextUid;
    }
    function _nextUid() { if (_hostNextUid) return _hostNextUid(); _uidSeq += 1; return _uidSeq; }   // GlobalUniqueId.next()
    function _copy(o) { return o === null || o === undefined ? o : JSON.parse(JSON.stringify(o)); }
    function _int(v, d) { v = parseInt(v, 10); return isNaN(v) ? d : v; }

    // ===================== sự kiện (signal) — phát sau khi lệnh ngoài cùng xong =====================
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
    function defaultState() {                               // streak_data.gd:12-51
        return {
            current_streak: 0, best_streak: 0, last_checkin_date: '', last_checkin_minute: -1, streak_start_weekday: -1,
            reward_cycle_day: 0, last_group: -1, pending_switch_page: 0, pending_win_checkin_date: '', icon_group: -1,
            icon_group_date: ''
        };
    }
    function _normState(s) {                                // streak_data.gd:68-82
        var d = defaultState(), k;
        s = s || {};
        var ints = ['current_streak', 'best_streak', 'last_checkin_minute', 'streak_start_weekday', 'reward_cycle_day',
            'last_group', 'pending_switch_page', 'icon_group'];
        var strs = ['last_checkin_date', 'pending_win_checkin_date', 'icon_group_date'];
        for (k = 0; k < ints.length; k++) d[ints[k]] = _int(s[ints[k]], d[ints[k]]);
        for (k = 0; k < strs.length; k++) if (s[strs[k]] !== undefined && s[strs[k]] !== null) d[strs[k]] = String(s[strs[k]]);
        return d;
    }
    var _d = defaultState();
    // biến chạy (không lưu) — feature_daily_streak.gd:27-45: -1 = không có gì để hiện, 0 = hiện trang không rương, >0 = uid rương
    var _pendingShowUid = -1, _reviveAnim = {}, _lastSeenJdn = 0, _pendingAward = null;
    function getState() { return _copy(_d); }
    function setState(obj) { _d = _normState(_copy(obj)); }

    // ===================== ngày giờ địa phương (feature_daily_streak.gd:749-806) =====================
    function _date() { return new Date(_nowMs()); }
    function _pad2(n) { return (n < 10 ? '0' : '') + n; }
    function _todayStr() {                                  // :767-769 "%d-%02d-%02d"
        var d = _date();
        return d.getFullYear() + '-' + _pad2(d.getMonth() + 1) + '-' + _pad2(d.getDate());
    }
    function _nowMinuteOfDay() { var d = _date(); return d.getHours() * 60 + d.getMinutes(); }   // :772-774
    function _todayWeekday() { return _date().getDay(); }   // :777-779 (0 = Chủ nhật)
    function _parts(s) {
        var p = String(s).split('-');
        if (p.length < 3) return null;
        return [_int(p[0], 0), _int(p[1], 0), _int(p[2], 0)];   // String.to_int()
    }
    function _weekdayOfDate(s) {                            // :782-790 — thứ theo lịch UTC của chính ngày đó
        var p = _parts(s);
        if (!p) return -1;
        return new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay();
    }
    function _idiv(a, b) { return (a - a % b) / b; }        // chia nguyên GDScript (cắt về 0)
    function _localDateToJdn(year, month, day) {            // :802-806
        var a = _idiv(14 - month, 12), y = year + 4800 - a, m = month + 12 * a - 3;
        return day + _idiv(153 * m + 2, 5) + 365 * y + _idiv(y, 4) - _idiv(y, 100) + _idiv(y, 400) - 32045;
    }
    function _todayJdn() { var d = _date(); return _localDateToJdn(d.getFullYear(), d.getMonth() + 1, d.getDate()); }   // :792-794
    function _dateStrToJdn(s) { var p = _parts(s); return p ? _localDateToJdn(p[0], p[1], p[2]) : 0; }   // :796-800
    function _posmod(a, b) { var r = a % b; return r < 0 ? r + b : r; }

    // ===================== StreakManager =====================
    function isUnlocked() { return false; }   // :92-93 — PANDOKU lõi (anh 01/11): bỏ chuỗi ngày (gốc: !!_hostTutorialDone())
    function canCheckinToday() {                            // :191-199
        if (!_d.last_checkin_date) return true;
        return _todayJdn() > _dateStrToJdn(_d.last_checkin_date);
    }
    function isWinQualifies(source) { return source === 'main' || source === 'challenge'; }   // :202-203
    function isBroken() {                                   // :559-562 — cách ngày điểm danh cuối > 1 ngày
        if (!_d.last_checkin_date) return false;
        return _todayJdn() - _dateStrToJdn(_d.last_checkin_date) > 1;
    }
    function missedDays() {                                 // :566-569
        if (!_d.last_checkin_date) return 0;
        return Math.max(0, _todayJdn() - _dateStrToJdn(_d.last_checkin_date) - 1);
    }
    function _buildRewardItems() {                          // :603-609 — AwardItem.make(kind, count) (award_item.gd:24-29)
        var items = [];
        for (var i = 0; i < REWARD_BASE.length; i++)
            if (REWARD_BASE[i][1] > 0)
                items.push({ kind: REWARD_BASE[i][0], frame_id: 0, count: REWARD_BASE[i][1], category: CATEGORY_TOOL });
        return items;
    }
    function _dispatchStreakChest() {                       // :614-621 + award_manager.gd:84-112
        var award = { uid: _nextUid(), items: _buildRewardItems(), display_type: AWARD_DISPLAY_STREAK_GIFT,
            reason: 'streak_chest', bonus_reason: 'streak_reward_ad', doubled: false,
            ad_placement: 'reward', ad_position: 'streak_x2_reward' };   // award_page.gd:41-42 (x2 khi có quảng cáo)
        _pendingAward = award;
        _emit('award_dispatched', _copy(award));
        return award.uid;
    }
    // :225-277 — điểm danh hôm nay. Đứt chuỗi thì về 1 và hàng tuần bắt đầu từ hôm nay; chia hết 7 thì rương.
    function doCheckin() {
        var wasBroken = isBroken();
        _reviveAnim = {};
        _d.pending_win_checkin_date = '';
        _d.last_checkin_date = _todayStr();
        _d.last_checkin_minute = _nowMinuteOfDay();
        if (wasBroken) {
            _d.current_streak = 1;
            _d.reward_cycle_day = 1;
            _d.streak_start_weekday = _todayWeekday();
        } else {
            _d.current_streak += 1;
            _d.reward_cycle_day += 1;
            if (_d.streak_start_weekday < 0) _d.streak_start_weekday = _todayWeekday();
        }
        if (_d.current_streak > _d.best_streak) _d.best_streak = _d.current_streak;
        _pendingShowUid = 0;
        _pendingAward = null;
        var hasReward = false;
        if (_d.reward_cycle_day > 0 && _d.reward_cycle_day % CYCLE_LENGTH === 0) {
            hasReward = true;
            _pendingShowUid = _dispatchStreakChest();
        }
        _save();
        var result = { streak: _d.current_streak, best_streak: _d.best_streak, has_reward: hasReward,
            is_new_streak: _d.current_streak === 1 };
        _emit('checkin_completed', _copy(result));
        _emit('streak_updated', null);
        return result;
    }
    function notifyWin(source) {                            // :206-213
        if (!isUnlocked() || !canCheckinToday() || !isWinQualifies(source)) return;
        doCheckin();
    }
    function shouldOfferRevive(source) {                    // :287-298 — chuỗi >= 2 đứt vì lỡ đúng 1 ngày
        if (!isUnlocked() || !canCheckinToday() || !isWinQualifies(source)) return false;
        if (!isBroken()) return false;
        if (_d.current_streak < 2) return false;
        return missedDays() <= REVIVE_MAX_DAYS_BASELINE;
    }
    function hasPendingReviveDecision() { return _d.pending_win_checkin_date !== ''; }   // :312-313
    function markPendingWinCheckin() { _d.pending_win_checkin_date = _todayStr(); _save(); }   // :322-324
    // :305-309 — thắng màn chính / thử thách ngày: được cứu thì treo chờ quyết định, không thì điểm danh luôn
    function settleWin(source) {
        if (shouldOfferRevive(source)) markPendingWinCheckin();
        else notifyWin(source);
        return winFlowFlags();
    }
    function getReviveInfo() { return { broken_streak: _d.current_streak, missed_days: missedDays() }; }   // :327-331
    // :338-380 — xem quảng cáo cứu chuỗi: bù (lỡ + hôm nay) ngày, rương nếu vượt mốc 7
    function reviveStreak() {
        var missed = missedDays(), today = _todayStr(), hasReward = false;
        _pendingShowUid = 0;
        _pendingAward = null;
        var add = missed + 1, beforeCycle = _d.reward_cycle_day;
        _d.current_streak += add;
        _d.reward_cycle_day += add;
        if (_d.streak_start_weekday < 0) _d.streak_start_weekday = _todayWeekday();
        if (_idiv(_d.reward_cycle_day, CYCLE_LENGTH) > _idiv(beforeCycle, CYCLE_LENGTH)) {
            hasReward = true;
            _pendingShowUid = _dispatchStreakChest();
        }
        _reviveAnim = { kind: 'backfill', pre_cycle: beforeCycle, gained: add };
        _d.last_checkin_date = today;
        _d.last_checkin_minute = _nowMinuteOfDay();
        _d.pending_win_checkin_date = '';
        if (_d.current_streak > _d.best_streak) _d.best_streak = _d.current_streak;
        _save();
        var result = { streak: _d.current_streak, best_streak: _d.best_streak, has_reward: hasReward, missed_days: missed };
        _emit('streak_updated', null);
        return result;
    }
    function giveUpRevive() { return doCheckin(); }         // :384-385 — bỏ cứu = điểm danh thường (về 1)
    function getReviveAnim() { return _copy(_reviveAnim); } // :389-390
    function getLastCheckinMinute() {                       // :399-405
        if (_d.last_checkin_date !== _todayStr()) return -1;
        var m = _d.last_checkin_minute;
        return m < 0 || m > 1439 ? -1 : m;
    }
    function getDisplayStreak() { return isBroken() ? 0 : _d.current_streak; }   // :414-415
    // :426-445 — 7 ô của tuần hiện tại: ô thứ i là (thứ bắt đầu + i) % 7; tròn 7 thì cả hàng sáng tới khi qua ngày
    function getWeekSlots() {
        var startWd = _d.streak_start_weekday >= 0 ? _d.streak_start_weekday : _todayWeekday();
        var filled = 0;
        if (!isBroken() && _d.reward_cycle_day > 0) {
            var mod = _d.reward_cycle_day % CYCLE_LENGTH;
            if (mod === 0) { if (!canCheckinToday()) filled = CYCLE_LENGTH; }
            else filled = mod;
        }
        var slots = [];
        for (var i = 0; i < CYCLE_LENGTH; i++) slots.push({ weekday: (startWd + i) % 7, checked: i < filled });
        return slots;
    }
    function hasPendingShow() { return _pendingShowUid >= 0; }   // :449-450
    function getPendingShowUid() { return _pendingShowUid; }     // :454-455
    function getPendingAward() { return _pendingShowUid > 0 ? _copy(_pendingAward) : null; }
    // :459-465 — trang streak tới ô rương: hiện trang AWARD của rương (null = không có rương)
    function claimReward() {
        if (_pendingShowUid < 0) return null;
        var award = _pendingShowUid > 0 ? _copy(_pendingAward) : null;
        _emit('streak_updated', null);
        return award;
    }
    function consumePendingShow() { _pendingShowUid = -1; _reviveAnim = {}; _pendingAward = null; }   // :470-472
    // :578-594 — mở app mà còn treo lượt thắng chờ cứu chuỗi: coi như bỏ cứu, chuỗi 1 tính từ ngày đó
    function _resolvePendingWinCheckin() {
        var d = _d.pending_win_checkin_date;
        if (d === '') return;
        _d.pending_win_checkin_date = '';
        _d.current_streak = 1;
        _d.reward_cycle_day = 1;
        _d.last_checkin_date = d;
        var wd = _weekdayOfDate(d);
        _d.streak_start_weekday = wd >= 0 ? wd : _todayWeekday();
        if (_d.best_streak < 1) _d.best_streak = 1;
        _save();
    }
    function onAppStart() {                                 // _ready (:49-71)
        _pendingShowUid = -1;
        _reviveAnim = {};
        _pendingAward = null;
        _resolvePendingWinCheckin();
        _lastSeenJdn = _todayJdn();
    }
    function tick() {                                       // :77-82
        var j = _todayJdn();
        if (j === _lastSeenJdn) return false;
        _lastSeenJdn = j;
        _emit('streak_updated', null);
        return true;
    }
    // :139-147 — nhóm icon chốt theo ngày; giá trị A/B đã nhuộm từ lúc mở app (is_app_start_dyed) nên luôn ghi
    function getEffectiveIconGroup() {
        var today = _todayStr();
        if (_d.icon_group < 0 || _d.icon_group_date !== today) {
            _d.icon_group = ICON_GROUP;
            _d.icon_group_date = today;
            _save();
        }
        return _d.icon_group;
    }
    // :102-124 (home_page.gd:532) — nhóm daily_streak cố định 1 nên chỉ có lần ghi đầu; nhánh đổi nhóm -> popup
    // DAILY_STREAK_SWITCH* (:116-122) không tới được trong bản clone, pending_switch_page luôn 0
    function notifyGroupDyed() {
        if (_d.last_group === -1) { _d.last_group = DAILY_STREAK_GROUP; _save(); }
    }

    // ===================== luồng sau khi thắng + dữ liệu trang =====================
    // game_page.gd:3935-3954, daily_game_page.gd:1110-1127: revive -> trang STREAK_BACKFILL trước; show -> trang STREAK
    function winFlowFlags() {
        var revive = hasPendingReviveDecision(), show = hasPendingShow();
        return { run: revive || show, revive: revive, show: show };
    }
    function pageModeAfterWin() {                           // chuỗi = 1 (mới / bỏ cứu) -> LIT chạm cuộn len; còn lại SETTLE
        if (!hasPendingShow()) return '';
        return _d.current_streak === 1 ? 'lit' : 'settle';
    }
    // streak_revive_flow.gd:41-71 + streak_revive_page.gd:47-106 (+ streak_backfill_page.tscn:49, :129, :288, :300).
    // Restore -> quảng cáo thưởng ("reward", "streak_revive_reward"); chưa sẵn -> toast AD_TOAST_LOADING, ở lại trang;
    // xem xong -> reviveStreak(); Give up / X / trang lỗi -> giveUpRevive().
    function getRevivePageData() {
        var info = getReviveInfo(), days = info.broken_streak;
        return {
            from_streak: days, to_streak: getDisplayStreak(), info_days: days, missed_days: info.missed_days,
            info_key: 'STREAK_REVIVE_BACKFILL_INFO', info_text: MDData.fmt(MDData.tr('STREAK_REVIVE_BACKFILL_INFO'), [days]),
            title_key: 'DAILY_STREAK_TITLE', restore_key: 'STREAK_REVIVE_RESTORE', give_up_key: 'STREAK_REVIVE_GIVE_UP',
            icon_node: ICON_NODE, icon_from_lit: true, icon_to_lit: false,   // len có ảnh "chưa sáng" nên không mờ (:65-67)
            ad_placement: 'reward', ad_position: 'streak_revive_reward', ad_not_ready_toast: 'AD_TOAST_LOADING'
        };
    }
    function _slotView(i, weekday, checked) {               // streak_day_slot.gd:98-103, :143-154, :175-179
        var isChest = i === CYCLE_LENGTH - 1, key = WEEKDAY_LABELS[weekday];
        return { index: i, weekday: weekday, label_key: key, label: MDData.tr(key), checked: checked, is_chest: isChest,
            dot: checked ? 'checked' : (isChest ? 'chest' : 'unchecked'), label_color: checked ? COLOR_CHECKED : COLOR_INACTIVE };
    }
    function _newCheckinIndex(ws) {                         // streak_page.gd:584-590 — ô sáng cuối cùng
        var idx = -1;
        for (var i = 0; i < ws.length; i++) if (ws[i].checked) idx = i;
        return idx;
    }
    // streak_page.gd:742-810 — kế hoạch bù ngày: ô tuần này, ô rương (ngày chia hết 7), ô tuần sau (bảng thứ 2, NewWeek)
    function _backfillPlan(preCycle, gained) {
        var baseWeek = _idiv(preCycle, CYCLE_LENGTH), thisWeek = [], chestDay = -1, nextWeek = [];
        for (var d = preCycle + 1; d <= preCycle + gained; d++) {
            if (d % CYCLE_LENGTH === 0) chestDay = d;
            else if (_idiv(d - 1, CYCLE_LENGTH) === baseWeek) thisWeek.push((d - 1) % CYCLE_LENGTH);
            else nextWeek.push((d - 1) % CYCLE_LENGTH);
        }
        var fin = _d.current_streak;
        return {
            kind: 'backfill', pre_cycle: preCycle, gained: gained, start_filled: _posmod(preCycle, CYCLE_LENGTH),
            this_week_slots: thisWeek, chest_slot: chestDay > 0 ? (chestDay - 1) % CYCLE_LENGTH : -1,
            next_week_slots: nextWeek, has_award: _pendingShowUid > 0,
            recover_to_checkin: RECOVER_TO_CHECKIN, checkin_to_chest: CHECKIN_TO_CHEST,
            chest_to_new_week: CHEST_CHECKIN_TO_NEWWEEK, new_week_to_checkin: NEWWEEK_TO_CHECKIN,
            number_add: { from: fin - gained, to: fin, delay: ADD_AFTER_CHECKIN, animated: fin - gained > 0 }
        };
    }
    // streak_page.gd:190-230, :270-322, :356-360, :398-465, :551-591, :682-740, :904-946 — dữ liệu trang STREAK.
    // mode: 'main' (từ Home), 'lit' (chuỗi mới: chạm bất kỳ sau anim Appear -> anim LightUp -> getPageData('settle',
    // {from_lit: true})), 'settle' (sau khi thắng). settle.kind 'normal': đợi slot_delay, ô slot_index điểm danh (has_award:
    // anim Reward, claimReward() -> AWARD, đóng xong mới CheckIn), rồi number_add; 'backfill': xem _backfillPlan.
    // Xong luồng gọi consumePendingShow() và mở nút Continue.
    function getPageData(mode, opts) {
        opts = opts || {};
        var st = mode === 'lit' ? DisplayState.LIT : (mode === 'settle' ? DisplayState.SETTLE : DisplayState.MAIN);
        var revive = st === DisplayState.SETTLE && _reviveAnim.kind === 'backfill';
        var canCheckin = canCheckinToday(), display = getDisplayStreak(), cur = _d.current_streak;
        var ws = getWeekSlots(), animIdx = st === DisplayState.SETTLE ? _newCheckinIndex(ws) : -1;
        var numberText = String(st === DisplayState.SETTLE && !revive && display >= 2 ? display - 1 : display);   // :555-560
        var settle = null, filled = -1, i;
        if (revive) {                                       // _prime_recover_enter (:405-418)
            settle = _backfillPlan(_int(_reviveAnim.pre_cycle, 0), _int(_reviveAnim.gained, 1));
            numberText = String(cur - settle.gained);
            filled = settle.start_filled;
        } else if (st === DisplayState.SETTLE) {
            settle = { kind: 'normal', slot_index: animIdx, has_award: _pendingShowUid > 0,
                slot_delay: opts.from_lit ? LIT_SLOT_DELAY : SETTLE_SLOT_DELAY,
                number_add: { from: cur - 1, to: cur, delay: ADD_AFTER_CHECKIN, animated: cur - 1 > 0 } };   // :813-845
        }
        var slots = [];
        for (i = 0; i < CYCLE_LENGTH; i++)
            slots.push(_slotView(i, ws[i].weekday, filled >= 0 ? i < filled : (i === animIdx ? false : ws[i].checked)));
        var enter = st === DisplayState.LIT ? 'Appear' : (st === DisplayState.SETTLE ? (revive ? 'Recover' : 'Appear3') :
            (canCheckin ? 'Appear2' : 'Appear3'));
        return {
            mode: mode === 'lit' || mode === 'settle' ? mode : 'main', state: st, enter_anim: enter,
            page_lit_anim: st === DisplayState.LIT ? 'LightUp' : '',
            number_text: numberText, display_streak: display, current_streak: cur, best_streak: _d.best_streak,
            best_text: MDData.fmt(MDData.tr('DAILY_STREAK_BEST_FORMAT'), [_d.best_streak]),
            title_key: 'DAILY_STREAK_TITLE', current_key: 'DAILY_STREAK_CURRENT', continue_key: 'WIN_CONTINUE',
            tap_hint_key: TAP_HINT_KEY, tap_hint_visible: st === DisplayState.LIT,          // chỉ anim Appear hiện chữ
            back_visible: st === DisplayState.MAIN, best_visible: st !== DisplayState.LIT,  // :438-447
            continue_visible: st === DisplayState.SETTLE, go_to_play_visible: false,        // daily_streak=1: không Go to Play
            icon: { node: ICON_NODE, checkin_anim: ICON_CHECKIN_ANIM,
                lit: st === DisplayState.MAIN && !canCheckin,                                // :356-360
                play_checkin: st === DisplayState.SETTLE ? (revive ? RECOVER_ICON_START_DELAY : 'after_enter') :
                    (st === DisplayState.LIT ? 'on_tap' : '') },                            // :307-313, :373-383, :941
            slots: slots, anim_index: animIdx, settle: settle
        };
    }
    function getEntryData() {                               // streak_entry_top_cell.gd:46-56, :67-70 (chạm -> getPageData('main'))
        var checked = !canCheckinToday(), n = getDisplayStreak();
        return { count: n, count_text: String(n), checked_today: checked, icon_lit: checked, icon_node: ICON_NODE };
    }
    // x2 (quảng cáo "streak_x2_reward", award_page.gd:654-703): AwardManager.double_award -> đạo cụ x2 lúc cộng
    function doubleAward(award) { if (award) award.doubled = true; return award; }
    function awardGrants(award) {                           // award_manager.gd:163-216 (rương streak chỉ có đạo cụ)
        var out = { hint: 0, locate: 0, frames: [] };
        if (!award || !award.items) return out;
        for (var pass = 0; pass < (award.doubled ? 2 : 1); pass++)
            for (var i = 0; i < award.items.length; i++) {
                var it = award.items[i];
                if (it.count > 0 && it.category === CATEGORY_TOOL && it.kind) out[it.kind] = (out[it.kind] || 0) + it.count;
            }
        return out;
    }
    // award_page.gd:577-611 + award_item.gd:71-90 (prop_position=0: Locate đứng trước Hint)
    function displayItems(award) {
        var list = [], i, h = -1, l = -1;
        if (!award || !award.items) return list;
        for (i = 0; i < award.items.length; i++)
            list.push({ kind: award.items[i].kind, count: award.items[i].count, icon: TOOL_ICON[award.items[i].kind] || '' });
        for (i = 0; i < list.length; i++) {
            if (list[i].kind === 'hint' && h < 0) h = i;
            else if (list[i].kind === 'locate' && l < 0) l = i;
        }
        if (h >= 0 && l >= 0 && l > h) { var t = list[h]; list[h] = list[l]; list[l] = t; }
        return list;
    }

    return {
        CYCLE_LENGTH: CYCLE_LENGTH, REVIVE_MAX_DAYS_BASELINE: REVIVE_MAX_DAYS_BASELINE, DisplayState: DisplayState,
        WEEKDAY_LABELS: WEEKDAY_LABELS, ICON_GROUP: ICON_GROUP,
        setNow: setNow, setRandom: setRandom, setHost: setHost, on: on,
        getState: getState, setState: setState, defaultState: defaultState,
        onAppStart: _api(onAppStart), tick: _api(tick), settleWin: _api(settleWin), notifyWin: _api(notifyWin),
        doCheckin: _api(doCheckin), reviveStreak: _api(reviveStreak), giveUpRevive: _api(giveUpRevive),
        markPendingWinCheckin: _api(markPendingWinCheckin), claimReward: _api(claimReward),
        consumePendingShow: consumePendingShow, getEffectiveIconGroup: _api(getEffectiveIconGroup),
        notifyGroupDyed: _api(notifyGroupDyed),
        isUnlocked: isUnlocked, canCheckinToday: canCheckinToday, isWinQualifies: isWinQualifies,
        shouldOfferRevive: shouldOfferRevive, hasPendingReviveDecision: hasPendingReviveDecision,
        getReviveInfo: getReviveInfo, getReviveAnim: getReviveAnim, getLastCheckinMinute: getLastCheckinMinute,
        getDisplayStreak: getDisplayStreak, getWeekSlots: getWeekSlots, hasPendingShow: hasPendingShow,
        getPendingShowUid: getPendingShowUid, getPendingAward: getPendingAward, isBroken: isBroken, missedDays: missedDays,
        winFlowFlags: winFlowFlags, pageModeAfterWin: pageModeAfterWin, getRevivePageData: getRevivePageData,
        getPageData: getPageData, getEntryData: getEntryData,
        doubleAward: doubleAward, awardGrants: awardGrants, displayItems: displayItems
    };
})();
