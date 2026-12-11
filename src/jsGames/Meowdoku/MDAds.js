// FILE: src/jsGames/Meowdoku/MDAds.js
/**
 * MDAds — phần quảng cáo của UniKitManager gốc (scripts/common/unikit_manager.gd) chạy trên quảng cáo của portal
 * (MyGameAds + CasualAds). Trang port gọi đúng tên gốc:
 *   tín hiệu  ad_loaded(pid) / ad_shown(pid) / ad_closed(pid) / ad_rewarded(pid) / ad_error_occurred(pid, msg) /
 *             ad_impression_received(data): MDAds.on / once / off / has(sig, fn) (connect / CONNECT_ONE_SHOT /
 *             disconnect / is_connected).
 *   hàm       is_online, is_debug_ad_enabled, gen_show_id, load_ad, show_reward, try_show_interstitial, show_banner,
 *             destroy_ad, get_interstitial_cd_sec, is_interstitial_in_cd, is_ad_shown_signal_available,
 *             is_ad_impression_signal_available.
 *   bất đồng bộ (await gốc, tối đa _AD_QUERY_TIMEOUT_SEC 3 s): is_reward_ready(pid, pos, sid, cb),
 *             is_interstitial_ready(pid, pos, sid, cb), is_reward_valid(pid, pos, cb), is_interstitial_valid(pid, pos, cb),
 *             is_banner_valid(pid, pos, cb) — cb(bool) gọi ngay (portal hỏi Java đồng bộ).
 *
 * Như gốc: mọi lần đóng quảng cáo (cả rewarded) ghi _last_interstitial_close_unix (khởi đầu CD interstitial
 * inter_cd_lc); rewarded có thưởng -> GameState.record_normal_reward(now); đóng sau khi đã hiện -> GameState.
 * increment_session_reward_view_count(). Thứ tự tín hiệu rewarded: ad_shown -> ad_impression_received -> ad_rewarded ->
 * ad_closed (SDK gốc bắn thưởng trước đóng). Mọi đường đều kết thúc bằng ad_closed (hoặc ad_error_occurred + ad_closed
 * khi không mở được) — luật của CasualAds: không bao giờ để trang chờ mãi.
 * Interstitial còn qua van tần suất của portal (MyGameAds.canShowAdInGame, như mọi game casual). Quay về từ quảng cáo
 * đi qua CasualAds.afterAd (chờ GL dựng lại surface). Mạng: portal không có hàm hỏi mạng -> is_online() = true.
 * Bỏ (portal): mock / cheat / watchdog thưởng của UniKit, Tracker, AD_NOT_READY (chỉ analytics).
 */
var MDAds = (function () {
    var PLACE = 'Meowdoku';                 // placement banner / lý do van tần suất của portal
    var AD_FALLBACK_MS = 15000;             // CasualAds.AD_FALLBACK_TIMEOUT
    var _em = null, _showSeq = 0, _lastInterClose = 0, _banner = false;

    function em() { return _em || (_em = new MDUI.Emitter()); }
    function emit() { var e = em(); e.emit.apply(e, arguments); }
    function ads() {
        try { return typeof MyGameAds !== 'undefined' ? MyGameAds.getInstance() : null; } catch (e) { return null; }
    }
    function unixNow() { return Math.floor(Date.now() / 1000); }
    function after(fn) {
        if (typeof CasualAds !== 'undefined' && CasualAds.afterAd) CasualAds.afterAd(fn); else fn();
    }
    function state(m, args) {
        if (typeof MDState === 'undefined' || typeof MDState[m] !== 'function') return;
        try { MDState[m].apply(MDState, args || []); } catch (e) { cc.log('MDAds MDState.' + m + ': ' + e); }
    }
    function rewardReady() {
        var a = ads();
        try { return !!(a && a.isRewardedForRewardReady()); } catch (e) { return false; }
    }
    function interReady() {
        var a = ads();
        try { return !!(a && a.isGameAdsReady()); } catch (e) { return false; }
    }
    /** _on_ad_closed gốc (unikit_manager.gd:1007-1022). */
    function onClosed(pid, shown) {
        _lastInterClose = unixNow();
        emit('ad_closed', pid);
        if (pid === 'reward' && shown) state('increment_session_reward_view_count');
    }

    /** show_reward (unikit_manager.gd:635-650): thưởng qua MyGameAds.showRewardedForReward. */
    function show_reward(pid, pos, sid) {
        var a = ads(), got = false, settled = false, shown = false, timer = null;
        var settle = function () {
            if (settled) return;
            settled = true;
            if (timer) clearTimeout(timer);
            after(function () {
                if (got) {
                    emit('ad_rewarded', pid);
                    if (pid === 'reward') state('record_normal_reward', [unixNow()]);
                }
                onClosed(pid, true);
            });
        };
        if (a) {
            try {
                shown = a.showRewardedForReward(function () { got = true; }, settle);
            } catch (e) { shown = false; }
        }
        if (!shown) {
            settled = true;
            emit('ad_error_occurred', pid, 'not_shown');
            onClosed(pid, false);
            return;
        }
        timer = setTimeout(function () { cc.log('MDAds: qua han cho rewarded dong'); settle(); }, AD_FALLBACK_MS);
        emit('ad_shown', pid);
        emit('ad_impression_received', { placement_id: pid, placement: pid, position: pos, show_id: sid });
    }

    /** try_show_interstitial (unikit_manager.gd:609-619): true = đã mở (ad_closed sẽ tới). */
    function try_show_interstitial(pid, pos, sid) {
        var a = ads();
        if (!a || !interReady()) return false;
        var ok = false;
        try { ok = a.canShowAdInGame(PLACE + '_' + (pos || pid)); } catch (e) { ok = false; }
        if (!ok) { cc.log('MDAds: ' + pos + ' - van Java chan'); return false; }
        var done = false, timer = null;
        var fire = function () {
            if (done) return;
            done = true;
            if (timer) clearTimeout(timer);
            after(function () { onClosed(pid, true); });
        };
        timer = setTimeout(function () { cc.log('MDAds: qua han cho interstitial dong'); fire(); }, AD_FALLBACK_MS);
        emit('ad_shown', pid);
        emit('ad_impression_received', { placement_id: pid, placement: pid, position: pos, show_id: sid });
        try { a.showGameAds(fire); } catch (e) { fire(); }
        return true;
    }

    /** show_banner / destroy_ad('banner') (unikit_manager.gd:859-889): banner native của portal. */
    function show_banner(pid, pos, anchorBottom) {
        var a = ads();
        if (!a || _banner || typeof MyGameAds === 'undefined' || !MyGameAds.BannerAnchor) return;
        _banner = true;
        try {
            a.showBanner(anchorBottom === false ? MyGameAds.BannerAnchor.Top : MyGameAds.BannerAnchor.Bottom, PLACE);
        } catch (e) { cc.log('MDAds banner: ' + e); }
    }
    function destroy_ad(pid) {
        if (pid !== 'banner' || !_banner) return;
        _banner = false;
        var a = ads();
        try { if (a) a.hideBanner(); } catch (e) {}
    }

    function get_interstitial_cd_sec() {
        try {
            if (typeof MDAB !== 'undefined' && MDAB.inter_cd_lc) return MDAB.inter_cd_lc.get_cd_sec();
        } catch (e) { cc.log('MDAds inter_cd_lc: ' + e); }
        return 0;
    }

    return {
        on: function (s, f) { em().on(s, f); },
        once: function (s, f) { em().once(s, f); },
        off: function (s, f) { em().off(s, f); },
        has: function (s, f) { return em().has(s, f); },
        emit: emit,
        is_online: function () { return true; },
        is_debug_ad_enabled: function () { return true; },
        is_ad_shown_signal_available: function () { return true; },
        is_ad_impression_signal_available: function () { return true; },
        gen_show_id: function () { return 'md' + Date.now() + '_' + (++_showSeq); },
        load_ad: function () {},
        show_reward: show_reward,
        show_interstitial: function () {},
        try_show_interstitial: try_show_interstitial,
        show_banner: show_banner,
        destroy_ad: destroy_ad,
        get_interstitial_cd_sec: get_interstitial_cd_sec,
        is_interstitial_in_cd: function () { return unixNow() - _lastInterClose < get_interstitial_cd_sec(); },
        is_reward_ready: function (pid, pos, sid, cb) { cb(rewardReady()); },
        is_reward_valid: function (pid, pos, cb) { cb(rewardReady()); },
        is_interstitial_ready: function (pid, pos, sid, cb) { cb(interReady()); },
        is_interstitial_valid: function (pid, pos, cb) { cb(interReady()); },
        is_banner_valid: function (pid, pos, cb) { cb(!!ads()); },
        /** Thoát game: gỡ mọi nối tín hiệu (trang đã chết), tắt banner. */
        reset: function () { _em = null; destroy_ad('banner'); }
    };
})();
