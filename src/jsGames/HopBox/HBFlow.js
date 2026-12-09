// FILE: src/jsGames/HopBox/HBFlow.js
/**
 * Hàng đợi popup của Chick Carton ĐÚNG THỨ TỰ GỐC (Fluffy Drop MvpGamePageController.TryShowCompleteAsync, NGHIEN-CUU §13,
 * _ag1_ketqua.txt câu 1, KE-HOACH 3b). Phần quyết định là logic thuần (node test được: tools/hopbox_ui/flow-test.js); phần chạy
 * (run) gọi lần lượt hàm hiển thị do màn chơi cấp, mỗi bước gọi next() đúng MỘT lần.
 *
 * Sau khi thắng màn L (res = HBMeta.onWin):
 *   L <= 3  -> [slide]                         (trượt thẳng sang màn sau, win_page_after 4)
 *   L >= 4  -> [rank?] [piggy?] [streak? | rescue?] [inter?] [complete] [ach...] [event...] [chest?] [derbyEnd?] [gift?]
 *              [spin?] [ready]
 *     rank     : bảng Duckling Derby khi vừa LÊN hạng (FluffyCupUILogic.TryShowUpRank) - đầu tiên như gốc
 *     piggy    : heo đất (PiggyBankUILogic.TryShowSettlementFromGame, trước streak như gốc; từ kết màn 24)
 *     streak   : chuỗi ngày vừa tăng (1 lần / ngày, mở 11 -> từ kết màn 10)
 *     rescue   : chuỗi vừa đứt, chưa mời cứu lần nào -> "Save your streak" (QC giữ chuỗi), rồi popup streak
 *     inter    : interstitial (từ kết màn interStartLevel = 5 - anh chốt 20/11, gốc 15; cách >= 60 s; màn báo trước QC lần đầu
 *                trong ngày, <= 5 lần trong đời) -> lớp QC tự xét còn được chiếu không lúc chạy
 *     complete : trang LEVEL COMPLETE (+10 xu, thanh rương x/10)
 *     ach      : achievement (không thưởng) phủ trên trang, "UNLOCKED i/n"
 *     event    : "Collection Reward" mỗi mốc sự kiện vừa qua (Claim / Extra Bonus QC x2)
 *     chest    : rương mở (màn 9, 19, ...) + thưởng (nút QC x2 khi màn tới >= 15)
 *     hàng task tính năng xếp ưu tiên tăng dần như gốc: Cup -40 (derbyEnd: kỳ đua đã hết -> chốt hạng + thưởng + kỳ mới) ->
 *       Daily Gift 40 (gift: tự bật lần đầu trong ngày) -> Lucky Spin 90 (spin: tự bật 1 lần trong đời khi vừa mở, kết màn 17)
 *     ready    : nút tiếp (CONTINUE) + nút "Thử sớm" (res.trial) + Extra Bonus (res.extra)
 * Khi vào màn L (beforeLevel): [hard?] [booster...] [element?] [event?] [derby?] [drag?]; màn thử: [trialIntro?].
 * Khi vào sảnh (lobbyEnter): [derbyEnd?] [rescue?] [login?] [gift?] [event?].
 */
var HBFlow = (function () {

    /** Danh sách bước sau khi thắng (res từ HBMeta.onWin; cfg {interStart}). */
    function afterWin(P, res, cfg, now) {
        var L = res.level, out = [], i;
        now = now === undefined ? HBSave.now() : now;
        if (!res.page) { out.push({ t: 'slide' }); return out; }
        if (res.rank && res.rank.up) out.push({ t: 'rank', from: res.rank.from, to: res.rank.to, add: res.rank.add });
        if (res.piggy && res.piggy.show) out.push({ t: 'piggy', before: res.piggy.before, after: res.piggy.after, crossed: res.piggy.crossed });
        if (res.rescue) out.push({ t: 'rescue', cur: res.rescue.cur });
        else if (res.streak) out.push({ t: 'streak', cur: res.streak.cur, reward: res.streak.reward, start: res.streak.start });
        // Pinata Party TRƯỚC QC + LEVEL COMPLETE (gốc TryShowCompleteAsync: Cup -> heo -> chuỗi ngày -> giỏ pinata -> Pinata ->
        // ShowComplete = interstitial + trang thắng; QA_31_450 #3)
        if (res.pinata > 0) out.push({ t: 'pinata', n: res.pinata });
        if (L >= ((cfg && cfg.interStart) || 5)) out.push({ t: 'inter' });
        out.push({ t: 'complete', coins: res.coins, bar: res.bar, trial: !!res.trial });   // trial: chừa chỗ nút TRY IT EARLY
        for (i = 0; i < res.ach.length; i++) out.push({ t: 'ach', k: res.ach[i].k, n: res.ach[i].n, kit: res.ach[i].kit, i: res.ach[i].i, of: res.ach[i].of });
        for (i = 0; res.event && i < res.event.length; i++) {
            var e = res.event[i];
            out.push({ t: 'event', reward: e.reward, grand: e.grand, endless: e.endless, stage: e.stage });
        }
        if (res.chest) out.push({ t: 'chest', reward: res.chest, video: !!res.chestVideo });
        if (P.cup.season && now >= P.cup.end && P.level >= HBMeta.F.cup) out.push({ t: 'derbyEnd' });
        if (HBMeta.giftReady(P, now) && P.gift.auto !== HBMeta.dayKey(now) && P.gift.idx === 0) out.push({ t: 'gift' });
        if (HBMeta.spinAutoDue(P)) { P.spin.auto = true; out.push({ t: 'spin', auto: true }); }
        // Journey vừa mở bởi chính lượt thắng này (thắng 27 -> tới 28, gốc ảnh 81 -> 82): CONTINUE vào bản đồ Journey (popup giới
        // thiệu -> "Tap here to start your adventure" chỉ nút 1) thay cho vào màn 28 (QA_LUONG_1_30 #1)
        var jNew = typeof HBJMeta !== 'undefined' && HBJMeta.open(P) && !HBJMeta.open({ level: L }) && !(P.jr && P.jr.seenIntro);
        out.push({ t: 'ready', level: P.level, trial: res.trial, extra: res.extra, journey: jNew || undefined });
        return out;
    }

    /**
     * Bước khi vào màn (đã mở booster trong hồ sơ). lv = màn đang chơi (HBLevels.get(level).lv), opt = tuỳ chọn startLevel
     * (opt.trial = màn thử: chỉ popup phần tử "Well Done" không đánh dấu đã xem), now tuỳ chọn.
     */
    function beforeLevel(P, level, lv, opt, now) {
        var out = [], i;
        now = now === undefined ? HBSave.now() : now;
        if (opt && opt.trial) {
            if (lv && lv.intro) out.push({ t: 'trialIntro', k: lv.intro });
            return out;
        }
        // màn Hard / Super Hard: màn giới thiệu ĐẦU TIÊN, 1 lần mỗi màn (StartTipsUILogic.ShouldShowHardLevelAnime: màn >= 5)
        if (lv && (lv.diff | 0) > 0 && level >= 5 && P.seen.hardLv !== level) {
            P.seen.hardLv = level;
            out.push({ t: 'hard', diff: lv.diff | 0 });
        }
        var bo = boosterDue(P, level), el = HBMeta.elementAt(level);
        for (i = 0; i < bo.length; i++) out.push({ t: 'booster', k: bo[i] });
        if (el && !P.seen['el_' + el]) out.push({ t: 'element', k: el });
        // sự kiện thu thập: Welcome lần đầu mỗi kỳ (kỳ mở khi tới mốc 13)
        if (HBMeta.eventOn(P, now) && !P.ev.seen) out.push({ t: 'event', theme: HBMeta.eventTheme(P), end: P.ev.end });
        // Duckling Derby: Welcome (+ How to Play lần đầu) khi có kỳ mà chưa xem
        if (HBMeta.derbyOn(P, now) && !P.cup.seen) out.push({ t: 'derby', howto: !P.cup.howto, end: P.cup.end });
        if (level === 1 && !P.seen.tut_drag) out.push({ t: 'drag' });
        return out;
    }

    /**
     * Booster cần popup "Item Unlocked" khi vào màn `level` (v8): mở theo mốc (HBMeta.unlockBoosters: mở + tặng) + booster đã mở SỚM
     * mà chưa từng hiện popup - P.seen['bo_' + k]: 1 = đã hiện; 0 = chờ hiện, đã tặng (cheat nhảy màn); 2 = chờ hiện + chờ tặng
     * (mở sớm qua Help me / mua / QC / cheat +5 trước mốc - addBooster). Không cờ (hồ sơ cũ) = như cũ (mở rồi là thôi). Đánh dấu
     * đã hiện ngay khi xếp bước (như hardLv). Thứ tự HBMeta.BOOSTERS.
     */
    function boosterDue(P, level) {
        var nu = HBMeta.unlockBoosters(P, level), out = [], i;
        for (i = 0; i < HBMeta.BOOSTERS.length; i++) {
            var k = HBMeta.BOOSTERS[i], sv = P.seen['bo_' + k], T = HBTune.boost[k];
            if (nu.indexOf(k) >= 0) { out.push(k); P.seen['bo_' + k] = 1; continue; }
            if ((sv === 0 || sv === 2) && P.unlocked[k] && level >= T.unlock) {
                if (sv === 2) P.boost[k] = (P.boost[k] | 0) + T.grant;
                P.seen['bo_' + k] = 1;
                out.push(k);
            }
        }
        return out;
    }
    /**
     * Booster k vừa được mở NGOÀI mốc (trước màn mở: Help me tặng nam châm, mua, QC, cheat): còn chờ popup ở màn mở.
     * granted = đã tặng phần mở (cheat nhảy màn gọi HBMeta.unlockBoosters) -> 0, chưa -> 2. Đã hiện popup (1) thì thôi.
     */
    function boosterEarly(P, k, granted) {
        if (P.seen['bo_' + k] === 1) return;
        P.seen['bo_' + k] = granted ? 0 : 2;
    }

    /**
     * Câu mở màn (StartTipsUILogic kiểu cũ - IsOpen 1; ShouldShowStartTips 0x025ABD64 / SetTextStringKey): màn >= 5, màn chính
     * (không chơi thử / Journey); chơi lại -> level_start_text_restart; vào lần đầu: màn chia hết 100 -> "Congrats on reaching
     * Level N!", màn Hard / Super Hard -> level_start_text_1..5 ngẫu nhiên đều (Random.Range(1, 6)), câu 1 "beat X%" với X =
     * Random.Range(70, 90); màn thường không có (nhánh IsStuckDeathStartLevel bỏ qua). 1 lần / màn (P.seen.tipLv). Trả {k, n} | null.
     */
    function startTip(P, level, lv, opt, rnd) {
        rnd = rnd || Math.random;
        if (!lv || level < 5 || (opt && (opt.trial || opt.theme === 'journey'))) return null;
        if (opt && opt.again) return { k: 'restart', n: level };
        if (P.seen.tipLv === level) return null;
        if (level % 100 === 0) { P.seen.tipLv = level; return { k: 'hundred', n: level }; }
        if (!((lv.diff | 0) > 0)) return null;
        P.seen.tipLv = level;
        var i = 1 + Math.floor(rnd() * 5);
        return i === 1 ? { k: 'start_1', n: 70 + Math.floor(rnd() * 20) } : { k: 'start_' + i, n: level };
    }

    /** Bước khi vào sảnh: chốt kỳ đua đã hết -> cứu streak -> Login 7 (1 lần / ngày) -> Daily Gift -> Welcome sự kiện kỳ mới. */
    function lobbyEnter(P, now) {
        var out = [], k = HBMeta.dayKey(now);
        if (P.cup.season && now >= P.cup.end && P.level >= HBMeta.F.cup) out.push({ t: 'derbyEnd' });
        if (HBMeta.streakOffer(P, now)) out.push({ t: 'rescue', cur: P.streak.cur, lobby: true });
        if (HBMeta.loginReady(P, now) && P.login.auto !== k) out.push({ t: 'login' });
        if (HBMeta.giftReady(P, now) && P.gift.idx === 0 && P.gift.auto !== k) out.push({ t: 'gift' });
        if (HBMeta.eventOn(P, now) && !P.ev.seen) out.push({ t: 'event', theme: HBMeta.eventTheme(P), end: P.ev.end });
        return out;
    }

    /**
     * Chạy lần lượt: show[t](step, next). Bước không có hàm hiển thị thì bỏ qua. done() khi hết. Ghi lại để harness soi.
     * Trả object {stop()} để dừng giữa chừng (rời màn).
     */
    function run(steps, show, done, log) {
        var i = -1, stopped = false;
        function next() {
            if (stopped) return;
            i++;
            if (i >= steps.length) { if (done) done(); return; }
            var s = steps[i], f = show[s.t], called = false;
            if (log) log.push(s.t);
            if (typeof cc !== 'undefined' && cc.log) cc.log('HBFLOW ' + s.t + (s.k ? ' ' + s.k : '') + (s.level ? ' ' + s.level : ''));
            if (!f) { next(); return; }
            try {
                f(s, function () { if (called) return; called = true; next(); });
            } catch (e) {
                if (typeof cc !== 'undefined' && cc.log) cc.log('HBFlow: loi buoc ' + s.t + ': ' + e + '\n' + (e && e.stack));
                if (!called) { called = true; next(); }
            }
        }
        next();
        return { stop: function () { stopped = true; } };
    }

    return { afterWin: afterWin, beforeLevel: beforeLevel, boosterDue: boosterDue, boosterEarly: boosterEarly, startTip: startTip,
             lobbyEnter: lobbyEnter, run: run };
})();
if (typeof module !== 'undefined' && module.exports) { module.exports = HBFlow; }
