// FILE: src/jsGames/Meowdoku/MDFlows.js
/**
 * MDFlows — các "flow" RefCounted dùng chung giữa nhiều trang (script gốc chỉ có static func + await).
 *   MDStreakReviveFlow (scripts/module/daily_streak/view/streak_revive_flow.gd): bù chuỗi điểm danh bằng quảng cáo
 *     thưởng — gọi từ game_page / game_win_page / daily_game_page / daily_win_page.
 *   MDDcReplayFlow (scripts/module/daily/view/dc_replay_flow.gd): chơi lại Daily Challenge bằng quảng cáo thưởng — chỉ
 *     chạy khi AB dc_costume = ON (can_replay); nhóm control (0, AB-CONFIG.md dc_costume) thì mọi hàm thoát ngay.
 * await -> callback cuối (done / cb). Hai flow có cùng vòng chờ quảng cáo (_watch_reward_ad gốc chép y hệt nhau):
 * MDFlows.watchRewardAd.
 */
var MDFlows = (function () {
    var AD_PLACEMENT = 'reward';
    var AD_WAIT_TIMEOUT_SEC = 60.0;          // không thấy ad_rewarded / ad_closed sau 60 s (giờ cảnh) -> coi như không thưởng
    var AD_WAIT_CLOCK_SPAN = 3600.0;
    var AD_REWARD_GRACE_SEC = 1.0;           // ad_closed tới trước ad_rewarded: chờ thêm 1 s

    function alive(host) { return !!(host && host.node && !host.node._gdead); }
    function toast(msg, host) {
        if (typeof MDToast !== 'undefined' && MDToast.popup) MDToast.popup(msg, host);
    }

    /**
     * _watch_reward_ad (streak_revive_flow.gd:125-189 = dc_replay_flow.gd:151-213): cb(true) khi có ad_rewarded (kể cả
     * tới muộn tối đa 1 s sau ad_closed); quảng cáo chưa sẵn -> toast notReadyMsg, cb(false).
     */
    function watchRewardAd(host, position, notReadyMsg, tag, cb) {
        var sid = MDAds.gen_show_id();
        MDAds.is_reward_ready(AD_PLACEMENT, position, sid, function (ready) {
            if (!ready) {
                toast(notReadyMsg, host);
                cb(false);
                return;
            }
            var res = { rewarded: false, closed: false, errored: false };
            var onRewarded = function (pid) { if (pid === AD_PLACEMENT) res.rewarded = true; };
            var onClosed = function (pid) { if (pid === AD_PLACEMENT) res.closed = true; };
            var onError = function (pid) { if (pid === AD_PLACEMENT) res.errored = true; };
            MDAds.once('ad_rewarded', onRewarded);
            MDAds.once('ad_closed', onClosed);
            MDAds.once('ad_error_occurred', onError);
            MDAds.show_reward(AD_PLACEMENT, position, sid);

            var clock = MDTween.create(host && host.node);
            clock.tweenInterval(AD_WAIT_CLOCK_SPAN);
            var closedAt = -1.0;
            var end = function () {
                if (clock.isValid()) clock.kill();
                MDAds.off('ad_rewarded', onRewarded);
                MDAds.off('ad_closed', onClosed);
                MDAds.off('ad_error_occurred', onError);
                if (res.rewarded && closedAt >= 0) cc.log('MD ' + tag + ': thuong toi muon sau ad_closed (' + position + ')');
                cb(res.rewarded);
            };
            (function poll() {
                if (res.rewarded || !alive(host) || res.errored) { end(); return; }
                var t = clock.getTotalElapsedTime();
                if (res.closed) {
                    if (closedAt < 0) closedAt = t;
                    else if (t - closedAt >= AD_REWARD_GRACE_SEC) { end(); return; }
                    MDUI.after(0, poll);
                    return;
                }
                if (t >= AD_WAIT_TIMEOUT_SEC) {
                    cc.log('MD ' + tag + ': cho quang cao qua ' + AD_WAIT_TIMEOUT_SEC + ' s, coi nhu khong thuong');
                    end();
                    return;
                }
                MDUI.after(0, poll);
            })();
        });
    }

    return { watchRewardAd: watchRewardAd, AD_PLACEMENT: AD_PLACEMENT };
})();

var MDStreakReviveFlow = (function () {
    var AD_POSITION = 'streak_revive_reward';            // streak_revive_flow.gd:17

    /**
     * run(host, done) — static func run(host): mở STREAK_BACKFILL (from_streak / to_streak / info_days), lặp: chờ người
     * chơi chọn; "give_up" -> give_up_revive; "restore" -> xem quảng cáo, có thưởng -> revive_streak (không thưởng thì
     * chờ chọn lại). Xong thì hide_ui + await_hidden rồi done().
     */
    function run(host, done) {
        done = done || function () {};
        var ui = 'streak_backfill';
        var info = MDStreak.getReviveInfo() || {};
        var broken = parseInt(info.broken_streak || 0, 10) || 0;
        var page = MDUI.show(ui, { from_streak: broken, to_streak: MDStreak.getDisplayStreak(), info_days: broken });
        if (!page) {
            MDStreak.giveUpRevive();
            done();
            return;
        }
        var finish = function () {
            MDUI.hide(ui);
            MDUI.awaitHidden(ui, done);
        };
        (function loop() {
            _await_intent(host, page, function (action) {
                if (action === 'give_up') {
                    MDStreak.giveUpRevive();
                    finish();
                    return;
                }
                _watch_reward_ad(host, function (ok) {
                    if (ok) {
                        MDStreak.reviveStreak();
                        finish();
                    } else loop();
                });
            });
        })();
    }

    /** _await_intent: signal restore_requested / give_up_requested của trang (phát trên node trang). */
    function _await_intent(host, page, cb) {
        var n = page.node, settled = false;
        var off = function () { n.off('restore_requested', onRestore); n.off('give_up_requested', onGiveUp); };
        var onRestore = function () { if (settled) return; settled = true; off(); cb('restore'); };
        var onGiveUp = function () { if (settled) return; settled = true; off(); cb('give_up'); };
        if (n._gdead) { cb('give_up'); return; }
        n.on('restore_requested', onRestore);
        n.on('give_up_requested', onGiveUp);
    }

    function _watch_reward_ad(host, cb) {
        MDFlows.watchRewardAd(host, AD_POSITION, 'AD_TOAST_LOADING', 'StreakRevive', cb);
    }

    return { run: run, _await_intent: _await_intent, _watch_reward_ad: _watch_reward_ad };
})();

var MDDcReplayFlow = (function () {
    var AD_POSITION = 'daily_replay';                    // Tracker.AdPos.DAILY_REPLAY (tracker.gd:288)
    var TIMER_ICON_PATH = 'res://assets/sprites/daily/icon_timer_check.png', TIMER_ICON_W = 60, TIMER_ICON_H = 68;
    var TIME_COLOR_HEX = 'F19320';

    function canReplay() {
        try {
            return typeof MDAB !== 'undefined' && MDAB.dc_costume ? !!MDAB.dc_costume.can_replay() : false;
        } catch (e) { cc.log('MDDcReplayFlow can_replay: ' + e); return false; }
    }
    /** open_confirm(host, on_enter): hộp DC_REPLAY_CONFIRM, đồng ý -> xem quảng cáo -> on_enter(). */
    function open_confirm(host, on_enter) {
        if (!canReplay()) return;
        MDUI.show('dc_replay_confirm', {
            title: 'DC_REPLAY_TITLE',
            content: _content_bbcode(),
            on_confirm: function () { _on_confirmed(host, on_enter); }
        });
    }
    function _content_bbcode() {
        var done = typeof MDSelect !== 'undefined' ? MDSelect.dailyDoneTimeText() : '00:00';
        var seg = MDData.fmt('[img=%dx%d]%s[/img] [color=#%s]%s[/color]',
            [TIMER_ICON_W, TIMER_ICON_H, TIMER_ICON_PATH, TIME_COLOR_HEX, done]);
        // I18nFormat.fill: bản dịch không có % thì giữ nguyên
        var tpl = MDData.tr('DC_REPLAY_CONTENT');
        var fill = tpl.replace(/%%/g, '').indexOf('%') < 0 ? tpl : MDData.fmt(tpl, [seg]);
        return '[center]' + fill + '[/center]';
    }
    /** start_ad_replay(host, on_enter, done): như _on_confirmed nhưng không qua hộp xác nhận. */
    function start_ad_replay(host, on_enter, done) {
        if (!canReplay()) { if (done) done(); return; }
        _on_confirmed(host, on_enter, done);
    }
    function _on_confirmed(host, on_enter, done) {
        done = done || function () {};
        if (!host || !host.node || host.node._gdead) { done(); return; }
        MDFlows.watchRewardAd(host, AD_POSITION, 'AD_TOAST_NOT_READY', 'DcReplay', function (ok) {
            if (ok && host.node && !host.node._gdead && typeof on_enter === 'function') on_enter();
            done();
        });
    }
    /**
     * enter_params(): {_tracker_status: Tracker.GameStatus.REPLAY} — tên Tracker nhưng daily_game_page.gd:105-116 dùng
     * nó để quyết có ghi set_daily_started_date hay không, nên giữ (GameStatus: new / continue / restart / replay).
     */
    function enter_params() { return { _tracker_status: 'replay' }; }

    return { open_confirm: open_confirm, start_ad_replay: start_ad_replay, enter_params: enter_params,
        can_replay: canReplay, _content_bbcode: _content_bbcode };
})();
