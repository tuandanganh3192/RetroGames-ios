// FILE: src/jsGames/BattleMatch/BMMatch.js
/**
 * BMMatch — máy trạng thái một trận Battle Match: MatchSceneInit + MatchState0..10 + MatchTeamManager / MatchMemberManager /
 * MemberCC* / MatchEnemyTeamManager / MatchEnemyManager / UseItemPopupManager / MatchInGameGiftManager của Battle Match 3
 * (decompiled/_global/*.c, dẫn "Lớp.Hàm" + RVA). Logic thuần: không cocos; mọi ngẫu nhiên qua opts.rng đúng thứ tự, đúng số
 * lần rút của bản gốc: bàn đầu (BMBoard.init) -> SetupWave -> đầu lượt (stun nhảy, xáo bàn) -> rơi block -> FindTargetEnemy
 * -> OnCastAttack -> UpdateTurnDelay -> rương quà.
 *
 * Thời gian: update(dt) là một khung MatchSceneInit.Update: OnUpdate của state hiện tại, rồi các việc hẹn giờ đã tới hạn
 * (coroutine WaitForSeconds / DOTween AppendInterval của gốc, chạy theo thời điểm tới hạn). Việc hẹn trong một khung sớm
 * nhất chạy ở khung sau (như coroutine; "yield return null" = hẹn 0). Bộ đếm của state trừ dt bằng float32 như gốc.
 * Chuyển state: ctor của state mới chạy ngay, OnUpdate đầu tiên của nó ở khung kế tiếp. paused = MatchSceneInit.isPause
 * (popup thắng / thua bật) — ở đây dừng cả việc hẹn giờ; result != null thì không chạy state nữa.
 *
 * API (theo hợp đồng; THÊM: opts.on, canInput, canUseItem, canGift, tutEnd, off, result, madeMatch, moveDuration, items,
 * time, BMMatch.T / TEXT / TUT):
 *   new BMMatch({levelIndex, team: [{id, lv, star}] (id 0 = ô trống; thiếu lv/star -> defaultLvStar), expLv, rng,
 *                tutorial (cờ GameEventFlag 13 chưa bật), items: {meteor, freezer, revive}, on: fn})
 *   update(dt); input(r1, c1, r2, c2) -> bool; canInput()
 *   useItem('meteor' | 'freezer') -> bool (false: không được dùng lúc này / hết hàng -> lớp vẽ mở shop); canUseItem()
 *   revive(0.25 | 1) -> bool (1 = FULL, trừ 1 item revive); giftBombs() -> bool; canGift()
 *   tutEnd(step): bấm qua bước 5 (<OnMoveBlock>m__1) hoặc 8 (m__3) của popup tutorial; on(fn); off(fn)
 *   Trường: state 0..10, turn, wave, waves, combo, countdown, moveDuration, madeMatch, usedRevive, result ('win' | 'lose' |
 *   null), paused, tutorial, items, time, board (BMBoard),
 *   team = {hp, maxHp, reco, members: [{i, slot, id, lv, star, ele, atk, hp, reco, power, final, prop, stun, cc, ccList}]}
 *   (power = targetPower, final = finalAtkPower, prop = atkProportion, stun = stunCount, cc = {confuse, atkDown} lượt còn),
 *   enemies = [{i, code, id, ele, hp, maxHp, atk, delay, boss, skill, stack}] (wave hiện tại; stack = stackupDamage)
 *
 * Sự kiện fn({t, at, ...}) — at = this.time; dur / delay là thời lượng tween / chờ của gốc (giây):
 *   state {state, prev}                      mọi lần chuyển state (phát TRƯỚC ctor của state mới)
 *   wave {wave, waves, text 'Wave 1/3', enemies, dur 0.8, last}   MatchState1: địch bay vào 0.8 s (SummonFromOutside)
 *   turn {turn, dur, avail, stunMoved, expired, suffer, items: true, gift}   MatchState2 ctor (gift = levelIndex > 0:
 *        điều kiện còn lại của rương — video đã tải, quá 4 phút từ lần ẩn — thuộc lớp vẽ)
 *   suffer {passes, text, dur 1.0, blocks}   hết nước đầu lượt: xáo bàn, chặn chạm 1.0 s; sufferEnd {} khi mở lại
 *   hint {from, to}                          mũi tên gợi ý: 5 s (6 s nếu vừa xáo) chưa match; hoặc tutorial bước 5
 *   swap {from, to, ids, dur 0.1}            nhận nước đi; 0.1 s sau mới xét match
 *   matched {ok, cells, first, back, from, to}   kết quả nước đi (first = match đầu tiên của lượt: ẩn thanh item + rương)
 *   swapBack {from, to, ids, dur 0.1}        nước sai trước match đầu: trả ô
 *   timer {why: 'start' | 'reset' | 'cut' | 'end', countdown, dur}   cửa sổ ghép (cut = nước sai sau match đầu; ở tutorial
 *        còn tutCount 0 thì khung sau đồng hồ bị kẹp lên ngưỡng 1.4 thay vì hết giờ)
 *   group {ele, cells, count, heal, combo, removed, kept, broken, touched, bomb, powerAt 0.6}   MatchState3, mỗi 0.25 s
 *   bomb {r, c, id, range, why: 'group' | 'gift'};  power {i, add, from, power, count, prop, dur 0.7};  heal {add, amount, hp,
 *        maxHp, count}  (0.6 s sau nhóm: DelayThenUpdatePowerData)
 *   collapse {moves, dur 0.3};  spawn {blocks, rise 2, drop 0.25, fade 0.15}   MatchState4 (0.5 s sau khi vào)
 *   cascade {cells};  explode {r, c, id, range, ele, delay 0.3};  paint {r, c, ele, range, painted, chained}   MatchState5
 *   combo {combo, text 'x{n}\n<size=30%>MATCHES', move 0.3, stay 1.5};  comboStep {i, step, mul, text '1.1x', power, dur 0.35}
 *   attack {i, target, ele, power, mult, effective, dur 0.4};  hit {i, target, amount, stack, mult, effective, text, item}
 *   damage {target, amount, hp, maxHp, died, dur, punch 0.6};  enemyDie {target, id, catchAt 0.6, shrink 0.25, dur}
 *   waveClear {wave, collect 0.6, dur 0.5}
 *   enemyAttack {i, id, ele, atk, skill, boss, castAt 0.8, dur 1.6, gap 2.0}
 *   skill {i, ele, kind, target, dur};  teamHit {i, amount, atk, hp, maxHp, shake 0.6};  enemyHeal {target, amount, hp, maxHp}
 *   cc {target: 'block', kind, on, id, r, c, why} | {target: 'member', i, kind, on, merged, turns, why}
 *   delay {target, delay, prev, why}         UpdateTurnDelay / Freezer
 *   win {turns, stars};  lose {turns, canRevive};  revive {frac, hp, maxHp, left}
 *   item {kind, left, dur};  itemEnd {kind}
 *   gift {phase: 'open' | 'fire' | 'bombs' | 'hide', targets, bombs, dur}   (hide = HideGift: ghi mốc "LIngameG" cho luật
 *        4 phút; match đầu của lượt khi rương đang hiện cũng là HideGift -> lớp vẽ ghi mốc khi thấy matched.first)
 *   tut {phase: 'start' | 'move' | 'more' | 'close' | 'done', steps, hint, setFlag}
 * "IT'S NOT REALLY EFFECTIVE.." (upperNotification của scene) không có đường code nào bật -> không bao giờ hiện, không có
 * sự kiện. Chữ 'x2  SUPER \nEFFECTIVE' hiện khi mult > 1 (SetSuperEffective: punch 0.7 s, bay lên 1.5 s).
 *
 * Lỗi gốc đã sửa:
 *  1. MemberCCAtkDown ctor (RVA 0x37DAE8) tìm CC đang bật để gộp bằng kiểu MemberCCConfuse (chép từ Confuse): Grass đánh
 *     member đang Confuse thì KHÔNG giảm công mà kéo dài Confuse thêm; hai AtkDown chồng nhau thì cái hết trước đặt
 *     atkProportion = 1 trong khi cái sau vẫn bật. Ở đây AtkDown gộp với AtkDown đang bật (max(dur + 1, còn lại)) như
 *     Confuse gộp với Confuse; Confuse không bị đụng.
 */
var BMMatch = (function () {
    var R = BMRules, D = BMData, C = BMData.mc, F = R.F;
    var HEAL = 9;
    var EPSILON = 1.401298464324817e-45;    // Mathf.Epsilon (float nhỏ nhất)
    var TEPS = 1e-6;                         // sai số so thời điểm tới hạn của việc hẹn giờ
    /** Thời lượng gốc (giây). */
    var T = {
        appear: 0.8,          // MatchState1_Start.enemyAppearDuration (đếm + SummonFromOutside chạy song song)
        suggest: 5,           // MatchState2 ctor: suggestCountdown
        sufferExtra: 1,       // ... + 1 khi phải xáo bàn
        suffer: 1,            // MatchTableManager.sufferDur (scene): chữ SUFFERING + che bàn
        swap: 0.1,            // Swap coroutine: moveDur (đổi chỗ và trả ô)
        firstAct: 0.2,        // MatchState3(0.2) từ state 2 / 0; cascade / bomb -> MatchState3(0)
        act: 0.25,            // MatchState3.delayBtwActivateConnectedBlock
        power: 0.6,           // DelayThenUpdatePowerData
        powerAnim: 0.7,       // MatchMemberManager.incPwDur (số power chạy lên)
        disappear: 0.5,       // MatchState4.waitBlockDisapper
        summon: 0.4,          // MatchState4.summonDuration
        fall: 0.3, drop: 0.25, fade: 0.15,     // DOMoveY rơi; block mới hiện ở hàng + 2, rơi 0.25 s, hiện dần 0.15 s
        bomb: 0.3,            // GameTools.triggerSpecialBlockEffectDur
        comboStep: 0.35,      // SetComboForMembers: delayPerCombo
        notiMove: 0.3, notiStay: 1.5,          // TourNotificationCenter (scene)
        attackGap: 0.45,      // MatchSceneInit.delayAfterAmemberAttack 0.6; reskin 04/11 (anh: cảnh đánh "hơi chậm") 0.45
        attackTail: 0.4,      // MatchState7 ctor
        projectile: 0.4,      // FireProjectile của member / của địch tới block, member
        dealDelay: 0.5,       // MatchState8.delayBeforeDealDam
        hurt: 0.5,            // DealDam: còn sống
        hurtPunch: 0.6,       // DOPunchPosition -> CatchInPokeball
        pkball: 0.25,         // LevelDesignData.GetIntoPkballDuration
        dieDrop: 1.1, dieTail: 0.5,            // DealDam: chết = 0.25 + 1.1 + 0.5
        endWave: 0.5, collect: 0.6,            // MatchState9; CollectBallAndItem
        enemyCast: 0.8,       // SetAttackAction: lao 0.5 + chờ 0.15 + nhún 0.15 -> OnCastAttack
        enemyBack: 1.6,       // ... + 0.15 + 0.15 + về 0.5
        enemyGap: 2,          // MatchEnemyTeamManager.Attack: WaitForSeconds(2)
        shake: 0.6,           // UnderAttackEffect: DOPunchPosition + redCover
        enemyHeal: 0.15,      // HealEnemy(0.15)
        meteorHit: 1.1, meteorEnd: 2.9,        // MeteorSkillSequence: delayDealDam, fireRainDur
        freezerEnd: 1.5,      // FreezerSkillSequence: freezeDur
        giftOpen: 0.2, giftFly: 0.5, giftEnd: 0.1,   // TurnBlockIntoSpecialBlockSequence
        effPunch: 0.7, effMove: 1.5            // SetSuperEffective
    };
    var TEXT = {
        wave: 'Wave {0}/{1}',
        combo: 'x{0}\n<size=30%>MATCHES',
        suffer: 'No possible matches\n<size=200%>SUFFERING...',
        effective: 'x2  SUPER \nEFFECTIVE',
        hp: 'HP {0}/{1}'
    };
    /** MatchState0_Tutorial: các TutorialInstructionData (dialogText, upperPos, focusPos, onStart, onClick, turnOffCollider,
     *  allowTouchAnywhere, showClickGuide) / (dialogText, upperPos, nextTutCountdown). */
    var TUT = {
        spd: 0.05, spdNext: 0.025, spdDone: 0.4, spdNoMove: 1, thr: 0.7,
        steps: {
            1: { text: "There's a missing monster! Catch it!", upper: true, auto: -1 },
            2: { text: 'Match 3 or more tiles to start a turn', upper: true, focus: 'arrow', onStart: 'arrow', board: true },
            3: { text: 'Nice move!', upper: true, auto: 1.1 },
            4: { text: "By matking a match you've started a timer!", upper: true, focus: 'timer', anywhere: true },
            5: { text: 'you can keep matching until time runs out!', upper: true, focus: 'timer', anywhere: true, onClick: 5 },
            6: { text: 'Let try another move', upper: true, focus: 'arrow', onStart: 'arrow', board: true, timer: 2 },
            7: { text: 'More time is added after each successful move!', upper: true, focus: 'timer', anywhere: true },
            8: { text: 'These are the basics, now keep matching!', upper: true, focus: 'timer', anywhere: true, onClick: 8 }
        }
    };
    // OnCastAttack: CC lên block (m__0 Fire / Dark, m__1 Water, m__2 Electric, m__3 Ground), lên member (m__5 Grass, m__4 Flying)
    var CC_BLOCK = { 1: 'blackout', 2: 'freeze', 3: 'stun', 7: 'stone', 8: 'blackout' };
    var CC_MEMBER = { 4: 'atkDown', 5: 'confuse' };

    function fmt(s) {
        var a = arguments;
        return s.replace(/\{(\d)\}/g, function (m, k) { return String(a[+k + 1]); });
    }
    /** float.ToString() của C# (7 chữ số có nghĩa): 1.1f -> "1.1", 2f -> "2". */
    function floatText(x) { return String(Number(x.toPrecision(7))); }

    function BMMatch(opts) {
        opts = opts || {};
        var i;
        this.rng = opts.rng || Math.random;
        this.levelIndex = opts.levelIndex || 0;
        this.level = D.levels[this.levelIndex];
        this.expLv = opts.expLv || 1;
        this.tutorial = !!opts.tutorial;
        var it = opts.items || {};
        this.items = { meteor: it.meteor || 0, freezer: it.freezer || 0, revive: it.revive || 0 };
        this.paused = false;
        this.result = null;
        this.time = 0;
        this.frame = 0;
        this._tasks = [];
        this._seq = 0;
        this._ls = [];
        if (opts.on) this._ls.push(opts.on);
        this.state = -1;
        this._s = null;
        this.turn = 0;                       // MatchSceneInit.turnCount
        this.combo = 0;                      // MatchTeamManager.comboCount
        this.wave = 0;                       // curWave
        this.waves = this.level.waves.length;   // numOfWaves = wave4[0] == 0 ? 3 : 4 (BMData bỏ wave rỗng)
        this.usedRevive = false;
        this.countdown = 0;
        this.moveDuration = 0;
        this.madeMatch = false;
        this.enemies = [];
        this._pending = null;                // nước đi đang chờ xét (0.1 s) / đang trả ô
        this._item = null;                   // item đang chạy (popup dùng item che màn)
        this._gift = false;                  // TurnBlockIntoSpecialBlockSequence đang chạy

        // MatchTeamManager.Init (RVA 0x3831F8): member = ô đội có id > 0 theo thứ tự ô; maxHp = tổng hp, recoveryUnit = tổng reco
        var team = opts.team || [], members = [], hp = 0, reco = 0, eles = [];
        for (i = 0; i < team.length; i++) {
            var t = team[i];
            if (!t || !(t.id > 0)) continue;
            var ls = t.lv && t.star ? t : R.defaultLvStar(t.id);
            var st = R.memberStats(t.id, ls.lv, ls.star, this.expLv);
            members.push({
                i: members.length, slot: i, id: t.id, lv: ls.lv, star: ls.star, ele: D.match[t.id].ele,
                atk: st.atk, hp: st.hp, reco: st.reco, power: 0, final: 0, prop: 1, stun: 0,
                cc: { confuse: 0, atkDown: 0 }, ccList: []
            });
            hp += st.hp;
            reco += st.reco;
            eles.push(D.match[t.id].ele);
        }
        this.team = { hp: hp, maxHp: hp, reco: reco, members: members };
        // cheat gói test (BMSettingTab.CHEATS "TEAM HP 1", fb0911 việc 20): trận KẾ đội còn N máu (thua ngay để soát FULL REVIVE
        // video trên máy — route 1 đánh theo lượt, máu 718 không thua được); dùng một lần rồi xoá
        if (BMMatch.cheatTeamHp > 0 && hp > 0) {
            this.team.hp = Math.min(hp, BMMatch.cheatTeamHp);
            BMMatch.cheatTeamHp = 0;
        }

        // MatchSceneInit.Init: enemyTeamManager.Init, teamManager.Init (không rút), tableManager.Init(blockratio) (rút), state 1
        this.board = new BMBoard({ ratio: this.level.ratio, teamEles: eles, rng: this.rng });
        this.board.init();
        this.board.drainEvents();
        this._go(1);
    }

    /** Cheat "TEAM HP 1" (gói test, BMSettingTab.CHEATS): > 0 thì trận kế khởi tạo máu đội = min(máu, giá trị) rồi tự xoá. */
    BMMatch.cheatTeamHp = 0;

    // ---------------------------------------------------------------- khung, sự kiện, hẹn giờ

    BMMatch.prototype.on = function (fn) { this._ls.push(fn); };
    BMMatch.prototype.off = function (fn) {
        var k = this._ls.indexOf(fn);
        if (k >= 0) this._ls.splice(k, 1);
    };
    BMMatch.prototype._emit = function (ev) {
        ev.at = this.time;
        var ls = this._ls.slice();
        for (var i = 0; i < ls.length; i++) ls[i](ev);
    };
    BMMatch.prototype._after = function (delay, fn) {
        this._tasks.push({ due: this.time + delay, frame: this.frame, seq: this._seq++, fn: fn });
    };
    BMMatch.prototype._runTasks = function () {
        for (;;) {
            var best = -1, i, q;
            for (i = 0; i < this._tasks.length; i++) {
                q = this._tasks[i];
                if (q.frame >= this.frame || q.due > this.time + TEPS) continue;
                if (best < 0 || q.due < this._tasks[best].due ||
                    (q.due === this._tasks[best].due && q.seq < this._tasks[best].seq)) best = i;
            }
            if (best < 0) return;
            q = this._tasks.splice(best, 1)[0];
            q.fn.call(this);
        }
    };
    BMMatch.prototype.update = function (dt) {
        if (this.paused) return;
        this.frame++;
        this.time += dt;
        if (!this.result) {
            var fn = this['_update' + this.state];
            if (fn) fn.call(this, this._s, dt);
        }
        this._runTasks();
    };
    /** Đang chạy item (Meteor / Freezer): từ useItem tới hết chuỗi hiệu ứng. */
    BMMatch.prototype.itemRunning = function () { return !!this._item; };
    /**
     * Chỉ chạy việc hẹn giờ, KHÔNG chạy OnUpdate của state: isPause gốc chỉ chặn máy trạng thái, còn chuỗi Meteor / Freezer
     * (MeteorSkillSequence / FreezerSkillSequence) là coroutine nên vẫn chạy tới hết khi đang dừng. Lớp trận gọi thay update
     * lúc paused mà itemRunning().
     */
    BMMatch.prototype.tickTimers = function (dt) {
        this.frame++;
        this.time += dt;
        this._runTasks();
    };
    BMMatch.prototype._go = function (n, arg) {
        var prev = this.state;
        this.state = n;
        this._s = { n: n };
        this._emit({ t: 'state', state: n, prev: prev });
        this['_enter' + n](this._s, arg);
    };
    /** Sự kiện CC của block do BMBoard ghi (ccStart / ccEnd). */
    BMMatch.prototype._drain = function () {
        var ev = this.board.drainEvents();
        for (var i = 0; i < ev.length; i++) {
            var e = ev[i];
            this._emit({ t: 'cc', target: 'block', kind: e.kind, on: e.t === 'ccStart', id: e.id, r: e.r, c: e.c, why: e.why });
        }
    };
    BMMatch.prototype._enemySnap = function () {
        var out = [];
        for (var i = 0; i < this.enemies.length; i++) {
            var e = this.enemies[i];
            out.push({ i: e.i, code: e.code, id: e.id, ele: e.ele, hp: e.hp, maxHp: e.maxHp, atk: e.atk, delay: e.delay,
                boss: e.boss, skill: e.skill });
        }
        return out;
    };
    BMMatch.prototype._blockSnap = function () {
        var out = [], b = this.board.blocks;
        for (var i = 0; i < b.length; i++) out.push({ id: b[i].id, r: b[i].r, c: b[i].c, ele: b[i].ele, state: b[i].state, range: b[i].range });
        return out;
    };
    BMMatch.prototype._end = function (kind) {
        this.result = kind;
        this.paused = true;                  // TournamentGameoverPopupManager.Init: isPause = true
        if (kind === 'win') this._emit({ t: 'win', turns: this.turn, stars: R.stars(this.turn, this.level) });
        else this._emit({ t: 'lose', turns: this.turn, canRevive: !this.usedRevive });
    };

    // ---------------------------------------------------------------- State 1: Start (RVA 0x383FD0, OnUpdate 0x3866E4)

    BMMatch.prototype._enter1 = function (s) {
        this.wave++;
        if (this.wave > this.waves) {         // thắng: TournamentGameoverPopupData(true, 1)
            this._end('win');
            return;
        }
        this._setupWave();
        s.cd = F(T.appear);
        this._emit({ t: 'wave', wave: this.wave, waves: this.waves, text: fmt(TEXT.wave, this.wave, this.waves),
            enemies: this._enemySnap(), dur: T.appear, last: this.wave === this.waves });
    };
    BMMatch.prototype._update1 = function (s, dt) {
        s.cd = F(s.cd - F(dt));
        if (s.cd > 0) return;
        // curLevelIndex == 0 và GameEventFlag 13 chưa bật -> tutorial
        this._go(this.levelIndex === 0 && this.tutorial ? 0 : 2);
    };
    /**
     * MatchEnemyTeamManager.SetupWave (RVA 0x37E1C4): delay theo GR 4.3 (R.waveDelays: các lần rút xen giữa các
     * MatchEnemyManager.Init đều không rút); maxHp = (int)level.hp, atk = (int)level.atk, rồi tier / boss (R.enemyStats).
     */
    BMMatch.prototype._setupWave = function () {
        var codes = this.level.waves[this.wave - 1], delays = R.waveDelays(codes.length, this.rng), out = [];
        for (var i = 0; i < codes.length; i++) {
            var st = R.enemyStats(this.levelIndex, codes[i]);
            out.push({ i: i, code: codes[i], id: st.id, ele: st.ele, hp: st.hp, maxHp: st.hp, atk: st.atk,
                delay: delays[i], boss: st.boss, skill: st.skill, stack: 0 });
        }
        this.enemies = out;
    };

    // ---------------------------------------------------------------- State 0: Tutorial (RVA 0x3847C0)

    BMMatch.prototype._tutSteps = function (list) {
        var out = [];
        for (var i = 0; i < list.length; i++) {
            var src = TUT.steps[list[i]], o = { step: list[i] };
            for (var k in src) if (src.hasOwnProperty(k)) o[k] = src[k];
            out.push(o);
        }
        return out;
    };
    /**
     * ctor: bật cờ 12, moveDuration = timepermove (KHÔNG x1.2), countdownSpd 0.05, ngưỡng 0.7 * moveDuration; không
     * turnCount++, không OnStartTurn, không kiểm nước đi / item / rương. Mũi tên (bước 2) ở gợi ý tính lần cuối.
     */
    BMMatch.prototype._enter0 = function (s) {
        s.dur = F(C.timepermove);
        s.spd = F(TUT.spd);
        s.thr = F(s.dur * F(TUT.thr));
        s.tutCount = 0;
        s.made = false;
        s.cd = 0;
        this.combo = 0;
        this.madeMatch = false;
        this.moveDuration = s.dur;
        this.countdown = s.dur;
        this._emit({ t: 'tut', phase: 'start', steps: this._tutSteps([1, 2]), hint: this.board.hint, setFlag: 12 });
    };
    /** OnUpdate (RVA 0x384E44): cd -= countdownSpd * dt; còn tutCount 0 thì không cho xuống dưới ngưỡng. */
    BMMatch.prototype._update0 = function (s, dt) {
        if (!s.made) return;
        var cd = F(s.cd - F(s.spd * F(dt)));
        if (s.tutCount === 0 && cd < s.thr) cd = s.thr;
        s.cd = cd;
        this.countdown = cd;
        if (cd <= 0) this._timeUp();
    };
    /**
     * OnMoveBlock (RVA 0x3850A4): như state 2 — nước sai sau match đầu: không trả ô, moveCountdown = Epsilon; nhưng OnUpdate
     * còn tutCount 0 thì kẹp lên ngưỡng -> đồng hồ tụt về 1.4 chứ không hết lượt; tutCount 1 thì hết giờ ngay khung sau.
     */
    BMMatch.prototype._move0 = function (s, ok) {
        if (!s.made) {
            if (!ok) return;
            s.made = true;
            this.madeMatch = true;
            s.cd = s.dur;
            this.countdown = s.dur;
            this._emit({ t: 'timer', why: 'start', countdown: s.cd, dur: s.dur });
            this._emit({ t: 'tut', phase: 'move', steps: this._tutSteps([3, 4, 5, 6]) });
            return;
        }
        if (!ok) {
            s.cd = EPSILON;
            this.countdown = s.cd;
            this._emit({ t: 'timer', why: 'cut', countdown: s.cd, dur: s.dur });
            return;
        }
        s.cd = s.dur;
        this.countdown = s.dur;
        this._emit({ t: 'timer', why: 'reset', countdown: s.cd, dur: s.dur });
        if (s.tutCount === 0) {
            s.spd = F(TUT.spdNext);
            this._emit({ t: 'tut', phase: 'more', steps: this._tutSteps([7, 8]) });
        }
    };
    /**
     * Lớp vẽ gọi khi người chơi bấm qua bước 5 (onClick <OnMoveBlock>m__1) hoặc bước 8 (m__3) của popup tutorial.
     * m__1: CheckTableHasPossibleMove(onlyCheck) sai -> tutCount 1, countdownSpd 1, đóng popup (cờ 13 KHÔNG bật: wave sau
     * lại vào tutorial); có nước -> bật mũi tên. m__3: tutCount 1, countdownSpd 0.4, bật cờ 13.
     */
    BMMatch.prototype.tutEnd = function (step) {
        var s = this._s;
        if (this.state !== 0 || this.result) return false;
        if (step === 5) {
            if (!this.board.hasPossibleMove()) {
                s.tutCount = 1;
                s.spd = F(TUT.spdNoMove);
                this._emit({ t: 'tut', phase: 'close', why: 'noMove' });
            } else this._emit({ t: 'hint', from: this.board.hint[0], to: this.board.hint[1], why: 'tut' });
            return true;
        }
        if (step === 8) {
            s.tutCount = 1;
            s.spd = F(TUT.spdDone);
            this.tutorial = false;
            this._emit({ t: 'tut', phase: 'done', setFlag: 13 });
            return true;
        }
        return false;
    };

    // ---------------------------------------------------------------- State 2: MoveBlock (RVA 0x3862AC)

    /**
     * ctor: moveDuration = timepermove (x1.2 nếu levelIndex < 4), comboCount = 0, turnCount++, teamManager.OnStartTurn,
     * tableManager.OnStartTurn (hệ của member không bị choáng), suggestCountdown 5; hết nước -> SufferTable(false), che bàn
     * sufferDur 1 s, suggestCountdown + 1. Hiện thanh item, xét rương.
     */
    BMMatch.prototype._enter2 = function (s) {
        var ms = this.team.members, avail = [], i;
        s.dur = F(C.timepermove);
        if (this.levelIndex < 4) s.dur = F(s.dur * F(1.2));
        s.made = false;
        s.cd = 0;
        s.blocked = false;
        this.moveDuration = s.dur;
        this.countdown = s.dur;
        this.madeMatch = false;
        this.combo = 0;
        this.turn++;
        this._teamStartTurn();
        for (i = 0; i < ms.length; i++) if (ms[i].stun < 1) avail.push(ms[i].ele);
        var st = this.board.startTurn(avail);
        this._drain();
        s.suggest = F(T.suggest);
        var passes = 0;
        if (!this.board.hasPossibleMove()) {
            passes = this.board.suffer(false);
            this._drain();
            s.suggest = F(s.suggest + F(T.sufferExtra));
            s.blocked = true;
            this._after(T.suffer, function () {      // <CheckTableHasPossibleMove>m__1: tắt blackCover, sufferText, inviCover
                s.blocked = false;
                this._emit({ t: 'sufferEnd' });
            });
        }
        this._emit({ t: 'turn', turn: this.turn, dur: s.dur, avail: avail, stunMoved: st.stunMoved, expired: st.expired,
            suffer: passes > 0, items: true, gift: this.levelIndex > 0 });
        if (passes) this._emit({ t: 'suffer', passes: passes, text: TEXT.suffer, dur: T.suffer, blocks: this._blockSnap() });
    };
    /** OnUpdate (RVA 0x386C44): chưa match thì chỉ đếm tới gợi ý (không bao giờ hết lượt); có match thì đếm cửa sổ. */
    BMMatch.prototype._update2 = function (s, dt) {
        if (!s.made) {
            if (s.suggest > 0) {
                s.suggest = F(s.suggest - F(dt));
                if (s.suggest <= 0) {
                    s.blocked = false;            // tắt blackCover + inviCover
                    var h = this.board.hint;
                    this._emit({ t: 'hint', from: h ? h[0] : null, to: h ? h[1] : null });
                }
            }
            return;
        }
        s.cd = F(s.cd - F(dt));
        this.countdown = s.cd;
        if (s.cd <= 0) this._timeUp();
    };
    /** OnMoveBlock (RVA 0x386EB4). */
    BMMatch.prototype._move2 = function (s, ok) {
        if (s.made) {
            s.cd = ok ? s.dur : EPSILON;       // nước sai sau match đầu: không trả ô, hết giờ ngay khung sau
            this.countdown = s.cd;
            this._emit({ t: 'timer', why: ok ? 'reset' : 'cut', countdown: s.cd, dur: s.dur });
            return;
        }
        if (!ok) return;                       // requireSwapBack
        s.made = true;                         // HideGift nếu đang hiện, burnFx, ẩn mũi tên + thanh item
        this.madeMatch = true;
        s.cd = s.dur;
        this.countdown = s.dur;
        this._emit({ t: 'timer', why: 'start', countdown: s.cd, dur: s.dur });
    };
    BMMatch.prototype._timeUp = function () {
        this._emit({ t: 'timer', why: 'end', countdown: this.countdown, dur: this.moveDuration });
        this._go(3, T.firstAct);
    };

    /** Bàn nhận chạm: state 2 (hết che bàn) hoặc tutorial, không có nước đang chờ, không đang dùng item. */
    BMMatch.prototype.canInput = function () {
        if (this.paused || this.result || this._pending || this._item) return false;
        if (this.state === 0) return true;
        return this.state === 2 && !this._s.blocked;
    };
    /**
     * Người chơi kéo (r1, c1) sang (r2, c2). MatchTableManager.Swap (Iterator0 RVA 0x38E3F0): CanTwoBlockSwap, tween 0.1 s,
     * rồi IsNewMatchCreated ở hai ô mới -> OnMoveBlock của state LÚC ĐÓ (state 3: không trả ô) -> sai mà requireSwapBack
     * thì trả ô (0.1 s). Ở đây chỉ nhận một nước một lúc (gốc chỉ khoá hai block đang bay).
     */
    BMMatch.prototype.input = function (r1, c1, r2, c2) {
        if (!this.canInput() || !this.board.canSwap(r1, c1, r2, c2)) return false;
        var cells = this.board.cells;
        var p = { from: [r1, c1], to: [r2, c2], ids: [cells[r1][c1].id, cells[r2][c2].id] };
        this._pending = p;
        this._emit({ t: 'swap', from: p.from, to: p.to, ids: p.ids, dur: T.swap });
        this._after(T.swap, function () { this._evalSwap(p); });
        return true;
    };
    BMMatch.prototype._evalSwap = function (p) {
        var st = this.state, s = this._s, keep, first;
        if (st === 0 || st === 2) keep = s.made;   // trước match đầu: requireSwapBack = true
        else keep = st === 3;                      // MatchState3.OnMoveBlock: requireSwapBack = false
        first = (st === 0 || st === 2) && !s.made;
        var res = this.board.swap(p.from[0], p.from[1], p.to[0], p.to[1], keep);
        this._emit({ t: 'matched', ok: res.ok, cells: res.matched, first: first && res.ok, back: res.back, from: p.from, to: p.to });
        this._drain();
        if (st === 0) this._move0(s, res.ok);
        else if (st === 2) this._move2(s, res.ok);
        if (res.back) {
            this._emit({ t: 'swapBack', from: p.from, to: p.to, ids: p.ids, dur: T.swap });
            this._after(T.swap, function () { if (this._pending === p) this._pending = null; });
        } else this._pending = null;
    };

    // ---------------------------------------------------------------- State 3: StackPower (RVA 0x384FC8, OnUpdate 0x3870E4)

    BMMatch.prototype._enter3 = function (s, delay) {
        s.cd = F(delay || 0);
    };
    /** Mỗi lần đếm về 0: ActivateConnectedBlocks; có nhóm thì comboCount++ và đếm lại 0.25 s, hết nhóm -> state 4. */
    BMMatch.prototype._update3 = function (s, dt) {
        s.cd = F(s.cd - F(dt));
        if (s.cd > 0) return;
        var g = this.board.activateNext();
        if (!g) {
            this._go(4);
            return;
        }
        s.cd = F(T.act);
        this.combo++;
        this._emit({ t: 'group', ele: g.ele, cells: g.cells, count: g.count, heal: g.heal, combo: this.combo,
            removed: g.removed, kept: g.kept, broken: g.broken, touched: g.touched, bomb: g.bomb, powerAt: T.power });
        if (g.bomb) {
            this._emit({ t: 'bomb', r: g.bomb.r, c: g.bomb.c, id: this.board.cells[g.bomb.r][g.bomb.c].id,
                range: g.bomb.range, why: 'group' });
        }
        this._drain();
        var ele = g.ele, n = g.count;
        this._after(T.power, function () { this._powerData(ele, n); });
    };
    /**
     * DelayThenUpdatePowerData (Iterator1 RVA 0x38DBA8), 0.6 s sau nhóm: Heal -> AddRecovery(count): hp += recoveryUnit *
     * count, chặn maxHp; còn lại mọi member cùng hệ: StackPower(count) (RVA 0x3817DC) — stunCount >= 1 (Confuse) thì bỏ;
     * targetPower += (int)(atkProportion * (float)(attackPw * count)).
     */
    BMMatch.prototype._powerData = function (ele, n) {
        var tm = this.team, ms = tm.members, i;
        if (ele === HEAL) {
            var before = tm.hp, add = tm.reco * n;
            tm.hp = add + tm.hp;
            if (tm.hp > tm.maxHp) tm.hp = tm.maxHp;
            this._emit({ t: 'heal', add: add, amount: tm.hp - before, hp: tm.hp, maxHp: tm.maxHp, count: n });
            return;
        }
        for (i = 0; i < ms.length; i++) {
            var m = ms[i];
            if (m.ele !== ele || m.stun >= 1) continue;
            var inc = R.stackPower(m.atk, n, m.prop), from = m.power;
            m.power += inc;
            this._emit({ t: 'power', i: i, add: inc, from: from, power: m.power, count: n, prop: m.prop, dur: T.powerAnim });
        }
    };

    // ---------------------------------------------------------------- State 4: SummonNewBlock (RVA 0x387D7C / 0x387E34)

    BMMatch.prototype._enter4 = function (s) {
        s.wait = F(T.disappear);
        s.cd = F(T.summon);
    };
    BMMatch.prototype._update4 = function (s, dt) {
        if (s.wait <= 0) {
            s.cd = F(s.cd - F(dt));
            if (s.cd > 0) return;
            this._go(5);
            return;
        }
        s.wait = F(s.wait - F(dt));
        if (s.wait > 0) return;
        var res = this.board.collapse();
        this._drain();
        this._emit({ t: 'collapse', moves: res.moves, dur: T.fall });
        this._emit({ t: 'spawn', blocks: res.spawns, rise: 2, drop: T.drop, fade: T.fade });
    };

    // ---------------------------------------------------------------- State 5: FindMatchAfterSummon (OnUpdate RVA 0x38916C)

    BMMatch.prototype._enter5 = function (s) {
        s.done = false;
    };
    /**
     * Khung đầu: có match mới -> state 3(0); có bomb đã kích -> ExplodeTriggerdSpecialBlock (Iterator2 RVA 0x38E0D0): nổ tâm,
     * chờ 0.3 s, sơn 4 hướng rồi callback -> state 3(0) (state 5 đứng chờ); không có gì -> combo < 2 ? state 7 : state 6.
     */
    BMMatch.prototype._update5 = function (s) {
        if (s.done) return;
        s.done = true;
        var b = this.board;
        if (b.findMatchesAfterSummon()) {
            var cells = [], r, c;
            for (r = 0; r < b.rows; r++) for (c = 0; c < b.cols; c++) if (b.cells[r][c].connected) cells.push([r, c]);
            this._drain();
            this._emit({ t: 'cascade', cells: cells });
            this._go(3, 0);
            return;
        }
        var at = b.hasTriggered();
        if (at) {
            var x = b.cells[at[0]][at[1]];
            this._emit({ t: 'explode', r: at[0], c: at[1], id: x.id, range: x.range, ele: x.ele, delay: T.bomb });
            this._after(T.bomb, function () {
                if (this._s !== s) return;
                var ex = this.board.explodeTriggered()[0];
                this._drain();
                if (ex) this._emit({ t: 'paint', r: ex.r, c: ex.c, ele: ex.ele, range: ex.range, painted: ex.painted, chained: ex.chained });
                this._go(3, 0);
            });
            return;
        }
        this._go(this.combo < 2 ? 7 : 6);
    };

    // ---------------------------------------------------------------- State 6: ProcessCombo (RVA 0x388DA4)

    /** SetNoti "x{combo}\n<size=30%>MATCHES"; SetComboForMembers (RVA 0x38917C): chờ (combo - 1) * 0.35, không ai có power: 0.35. */
    BMMatch.prototype._enter6 = function (s) {
        var combo = this.combo, ms = this.team.members, any = false, i;
        this._emit({ t: 'combo', combo: combo, text: fmt(TEXT.combo, combo), move: T.notiMove, stay: T.notiStay });
        for (i = 0; i < ms.length; i++) {
            if (ms[i].power > 0) {
                this._setCombo(i, combo);
                any = true;
            }
        }
        s.cd = any ? F(F(combo - 1) * F(T.comboStep)) : F(T.comboStep);
    };
    BMMatch.prototype._update6 = function (s, dt) {
        s.cd = F(s.cd - F(dt));
        if (s.cd <= 0) this._go(7);
    };
    /**
     * MatchMemberManager.SetCombo (Iterator0 RVA 0x382388): finalAtkPower = targetPower; i = 1..combo-1 mỗi 0.35 s:
     * comboMul = i * 0.1 + 1, targetPower = RoundToInt(finalAtkPower * comboMul) (luôn tính từ final -> = R.comboPower).
     */
    BMMatch.prototype._setCombo = function (idx, combo) {
        var m = this.team.members[idx], k = 1;
        m.final = m.power;
        var step = function () {
            if (k >= combo) return;
            var mul = F(F(F(k) * F(0.1)) + 1);
            m.power = R.roundUnity(F(F(m.final) * mul));
            this._emit({ t: 'comboStep', i: idx, step: k, mul: mul, text: floatText(mul) + 'x', power: m.power, dur: T.comboStep });
            this._after(T.comboStep, function () {
                k++;
                step.call(this);
            });
        };
        step.call(this);
    };

    // ---------------------------------------------------------------- State 7: TeamAttack (RVA 0x388F2C)

    /** Chờ 0.6 s cho mỗi member có power (+ 0.4 nếu có ai); MatchTeamManager.Attack: lần lượt Attack, cách nhau 0.6 s. */
    BMMatch.prototype._enter7 = function (s) {
        var ms = this.team.members, cd = 0, k = 0, i;
        for (i = 0; i < ms.length; i++) if (ms[i].power > 0) cd = F(cd + F(T.attackGap));
        if (cd > 0) cd = F(cd + F(T.attackTail));
        s.cd = cd;
        var next = function () {
            while (k < ms.length && ms[k].power < 1) k++;
            if (k >= ms.length) return;
            this._memberAttack(k);
            k++;
            this._after(T.attackGap, next);
        };
        next.call(this);
    };
    BMMatch.prototype._update7 = function (s, dt) {
        s.cd = F(s.cd - F(dt));
        if (s.cd <= 0) this._go(8);
    };
    /**
     * MatchMemberManager.Attack (RVA 0x381A94): finalAtkPower = targetPower, targetPower = 0, FindTargetEnemy, đạn 0.4 s ->
     * lambda <>m__0 (RVA 0x382320): mult = GetEffectiveMultiplier(hệ member, hệ địch, None); > 1 thì SetSuperEffective;
     * stackupDamage += mult * finalAtkPower (máu chỉ trừ ở state 8).
     */
    BMMatch.prototype._memberAttack = function (k) {
        var m = this.team.members[k];
        m.final = m.power;
        m.power = 0;
        var ti = this._findTarget(), e = this.enemies[ti], mult = R.effective(m.ele, e.ele);
        this._emit({ t: 'attack', i: k, target: ti, ele: m.ele, power: m.final, mult: mult, effective: mult > 1, dur: T.projectile });
        this._after(T.projectile, function () {
            var mu = R.effective(m.ele, e.ele), amount = mu * m.final;
            e.stack += amount;
            this._emit({ t: 'hit', i: k, target: ti, amount: amount, stack: e.stack, mult: mu, effective: mu > 1,
                text: mu > 1 ? TEXT.effective : null });
        });
    };
    /**
     * FindTargetEnemy (RVA 0x381EC8): địch sống có delayTurn nhỏ nhất (bằng nhau lấy đầu); r = Range(0, số địch); địch r
     * còn sống và Random < 0.35 thì đổi sang r (chỉ rút số thực khi r còn sống).
     */
    BMMatch.prototype._findTarget = function () {
        var es = this.enemies, n = es.length, best = 0, min = 1000, i;
        for (i = 0; i < n; i++) {
            if (es[i].hp > 0 && es[i].delay < min) {
                min = es[i].delay;
                best = i;
            }
        }
        var r = R.randInt(this.rng, 0, n);
        if (es[r].hp > 0 && this.rng() < F(0.35)) best = r;
        return best;
    };

    // ---------------------------------------------------------------- State 8: DealDamOnEnemy (OnUpdate RVA 0x389534)

    BMMatch.prototype._enter8 = function (s) {
        s.delay = F(T.dealDelay);
        s.cd = 0;
    };
    BMMatch.prototype._update8 = function (s, dt) {
        if (s.delay <= 0) {
            s.cd = F(s.cd - F(dt));
            if (s.cd > 0) return;
            this._go(this._hasAlive() ? 10 : 9);
            return;
        }
        s.delay = F(s.delay - F(dt));
        if (s.delay > 0) return;
        for (var i = 0; i < this.enemies.length; i++) {
            var d = this._dealDam(i);
            if (s.cd < d) s.cd = d;
        }
    };
    /**
     * MatchEnemyManager.DealDam (RVA 0x37BD6C): stackupDamage < 1 -> 0 s; trừ máu (chặn 0); chết -> 0.25 + 1.1 + 0.5 s,
     * còn sống 0.5 s. Chết: punch 0.6 s -> CatchInPokeball (thu vào bóng 0.25 s) -> delayTurn = 0, ẩn thanh HP.
     */
    BMMatch.prototype._dealDam = function (i) {
        var e = this.enemies[i];
        if (e.stack < 1) return 0;
        var amount = e.stack;
        e.hp -= amount;
        e.stack = 0;
        if (e.hp < 0) e.hp = 0;
        var died = e.hp < 1;
        var dur = died ? F(F(F(T.pkball) + F(T.dieDrop)) + F(T.dieTail)) : F(T.hurt);
        this._emit({ t: 'damage', target: i, amount: amount, hp: e.hp, maxHp: e.maxHp, died: died, dur: dur, punch: T.hurtPunch });
        if (died) {
            this._emit({ t: 'enemyDie', target: i, id: e.id, catchAt: T.hurtPunch, shrink: T.pkball, dur: dur });
            this._after(T.hurtPunch + T.pkball, function () { e.delay = 0; });
        }
        return dur;
    };
    BMMatch.prototype._hasAlive = function () {
        for (var i = 0; i < this.enemies.length; i++) if (this.enemies[i].hp > 0) return true;
        return false;
    };

    // ---------------------------------------------------------------- State 9: EndWave (RVA 0x38971C)

    BMMatch.prototype._enter9 = function (s) {
        s.cd = F(T.endWave);
        this._emit({ t: 'waveClear', wave: this.wave, collect: T.collect, dur: T.endWave });
    };
    BMMatch.prototype._update9 = function (s, dt) {
        s.cd = F(s.cd - F(dt));
        if (s.cd <= 0) this._go(1);
    };

    // ---------------------------------------------------------------- State 10: EnemyAttack (RVA 0x385E08)

    /**
     * MatchEnemyTeamManager.Attack (Iterator0 RVA 0x37F100): lần lượt mỗi địch còn sống có delayTurn == 1: SetAttackAction,
     * chờ 2 s; hết danh sách chờ thêm một khung rồi OnEnemiesFinishAttack (RVA 0x386134): đội còn máu -> UpdateTurnDelay ->
     * state 2; hết máu -> thua (chỉ xét sau khi mọi địch đánh xong).
     */
    BMMatch.prototype._enter10 = function () {
        var es = this.enemies, k = 0;
        var next = function () {
            while (k < es.length && !(es[k].hp >= 1 && es[k].delay === 1)) k++;
            if (k >= es.length) {
                this._after(0, this._enemiesDone);
                return;
            }
            this._enemyAttack(k);
            k++;
            this._after(T.enemyGap, next);
        };
        next.call(this);
    };
    BMMatch.prototype._enemiesDone = function () {
        if (this.state !== 10 || this.result) return;
        if (this.team.hp > 0) {
            this._updateTurnDelay('turn');
            this._go(2);
        } else this._end('lose');
    };
    /** SetAttackAction (RVA 0x37A5E8): lao xuống 0.5, chờ 0.15, nhún 0.15 -> OnCastAttack (0.8 s), về chỗ xong lúc 1.6 s. */
    BMMatch.prototype._enemyAttack = function (k) {
        var e = this.enemies[k];
        this._emit({ t: 'enemyAttack', i: k, id: e.id, ele: e.ele, atk: e.atk, skill: e.skill, boss: e.boss,
            castAt: T.enemyCast, dur: T.enemyBack, gap: T.enemyGap });
        this._after(T.enemyCast, function () { this._cast(k); });
    };
    /**
     * OnCastAttack (RVA 0x37A934): có kỹ năng thì rút block backupBlockList[Range(0, 35)] với MỌI hệ (cả Normal, không
     * dùng); Fire / Dark / Water / Electric / Ground: đạn 0.4 s tới block rồi gắn CC (Blackout 4, Dark 2; Freeze; Stun 3
     * không nhảy lượt đầu; Stone); Grass / Flying: r = Range(0, số member), Random < 0.5 thì r + 1, r >= số member -> 0, đạn
     * 0.4 s rồi AtkDown(1) / Confuse(1); Light: mọi địch sống HealEnemy(0.15) ngay. Rồi LUÔN: HP đội -= attackPw (phẳng),
     * UnderAttackEffect.
     */
    BMMatch.prototype._cast = function (k) {
        var e = this.enemies[k], tm = this.team, kind = null, target = null, j;
        if (e.skill) {
            var b = this.board.randomBlock(), ele = e.ele;
            if (CC_BLOCK[ele]) {
                var bk = CC_BLOCK[ele], dur = bk === 'blackout' ? (ele === 8 ? 2 : 4) : (bk === 'stun' ? 3 : 0);
                kind = bk;
                target = { id: b.id, r: b.r, c: b.c };
                this._after(T.projectile, function () {
                    this.board.addCC(bk, b.r, b.c, dur, false);
                    this._drain();
                });
            } else if (CC_MEMBER[ele] && tm.members.length) {
                var n = tm.members.length, r = R.randInt(this.rng, 0, n);
                if (this.rng() < F(0.5)) r++;
                var mi = r < n ? r : 0, mk = CC_MEMBER[ele];
                kind = mk;
                target = { member: mi };
                this._after(T.projectile, function () { this._addMemberCC(mi, mk, 1); });
            } else if (ele === 6) {
                kind = 'heal';
                for (j = 0; j < this.enemies.length; j++) if (this.enemies[j].hp > 0) this._healEnemy(j, T.enemyHeal);
            }
            this._emit({ t: 'skill', i: k, ele: ele, kind: kind, target: target, dur: kind && kind !== 'heal' ? T.projectile : 0 });
        }
        var before = tm.hp;
        tm.hp -= e.atk;
        if (tm.hp < 0) tm.hp = 0;
        this._emit({ t: 'teamHit', i: k, amount: before - tm.hp, atk: e.atk, hp: tm.hp, maxHp: tm.maxHp, shake: T.shake });
    };
    /** HealEnemy (RVA 0x37B420): curHp += RoundToInt(maxHp * p), chặn maxHp. */
    BMMatch.prototype._healEnemy = function (j, p) {
        var e = this.enemies[j], before = e.hp;
        e.hp += R.roundUnity(F(F(e.maxHp) * F(p)));
        if (e.hp >= e.maxHp) e.hp = e.maxHp;
        this._emit({ t: 'enemyHeal', target: j, amount: e.hp - before, hp: e.hp, maxHp: e.maxHp });
    };
    /**
     * UpdateTurnDelay (RVA 0x37EE8C): đếm địch sống; mỗi địch sống d = delay - 1, d < 1 thì max(2, sống + (Random < 0.21)).
     */
    BMMatch.prototype._updateTurnDelay = function (why) {
        var es = this.enemies, alive = 0, i;
        for (i = 0; i < es.length; i++) if (es[i].hp > 0) alive++;
        for (i = 0; i < es.length; i++) {
            var e = es[i];
            if (e.hp <= 0) continue;
            var prev = e.delay;
            e.delay = R.nextDelay(e.delay, alive, this.rng);
            this._emit({ t: 'delay', target: i, delay: e.delay, prev: prev, why: why });
        }
    };

    // ---------------------------------------------------------------- CC của member (MemberCCConfuse / MemberCCAtkDown)

    /**
     * Confuse (ctor RVA 0x37D498): đã có Confuse đang bật -> nâng lượt của nó lên max(dur + 1, còn lại), cái mới tắt ngay;
     * không thì turnCountdown = dur + 1, stunCount + 1. AtkDown (ctor RVA 0x37DAE8): turnCountdown = dur + 1,
     * atkProportion = 0.6 — gộp với AtkDown đang bật (lỗi gốc 1). CC mới vẫn vào ccList (cái tắt bị gỡ ở đầu lượt sau).
     */
    BMMatch.prototype._addMemberCC = function (mi, kind, dur) {
        var m = this.team.members[mi], cc = { kind: kind, active: true, n: dur + 1 }, ex = null, j;
        for (j = 0; j < m.ccList.length; j++) {
            if (m.ccList[j].active && m.ccList[j].kind === kind) {
                ex = m.ccList[j];
                break;
            }
        }
        if (ex) {
            ex.n = Math.max(dur + 1, ex.n);
            cc.active = false;
        } else if (kind === 'confuse') m.stun++;
        else m.prop = F(0.6);
        m.ccList.push(cc);
        this._refreshMember(m);
        this._emit({ t: 'cc', target: 'member', i: mi, kind: kind, on: true, merged: !!ex, turns: (ex || cc).n, why: 'enemy' });
    };
    /**
     * MatchTeamManager.OnStartTurn (RVA 0x38682C): member từ cuối về đầu; ccList từ cuối về đầu: tắt -> gỡ; bật ->
     * turnCountdown - 1, <= 0 thì OnExit (Confuse: stunCount - 1 nếu > 0; AtkDown: atkProportion = 1).
     */
    BMMatch.prototype._teamStartTurn = function () {
        var ms = this.team.members;
        for (var i = ms.length - 1; i >= 0; i--) {
            var m = ms[i];
            for (var j = m.ccList.length - 1; j >= 0; j--) {
                var cc = m.ccList[j];
                if (!cc.active) {
                    m.ccList.splice(j, 1);
                    continue;
                }
                cc.n--;
                if (cc.n > 0) continue;
                cc.active = false;
                if (cc.kind === 'confuse') {
                    if (m.stun > 0) m.stun--;
                } else m.prop = 1;
                this._emit({ t: 'cc', target: 'member', i: i, kind: cc.kind, on: false, turns: 0, why: 'turn' });
            }
            this._refreshMember(m);
        }
    };
    BMMatch.prototype._refreshMember = function (m) {
        var s = { confuse: 0, atkDown: 0 };
        for (var j = 0; j < m.ccList.length; j++) {
            var cc = m.ccList[j];
            if (cc.active) s[cc.kind] = Math.max(s[cc.kind], cc.n);
        }
        m.cc = s;
    };

    // ---------------------------------------------------------------- item, revive, rương

    /** Thanh item chỉ hiện ở state 2 trước match đầu (ShowItems ở ctor, ẩn khi match); popup dùng item che màn tới khi xong. */
    BMMatch.prototype.canUseItem = function () {
        return !this.result && this.state === 2 && !this._s.made && !this._item;
    };
    /**
     * ItemInUseItemPopup.OnUseButtonClicked (RVA 0x47044C): còn hàng -> trừ 1, chạy chuỗi:
     *  meteor: 1.1 s mọi địch sống AddDamage(curHp / 2, None) (không x2), 2.9 s DealDam mọi địch, đóng popup -> mất nửa máu
     *          HIỆN TẠI, không bao giờ giết;
     *  freezer: ngay lập tức delayTurn += 3 mọi địch sống, 1.5 s đóng popup.
     */
    BMMatch.prototype.useItem = function (kind) {
        if ((kind !== 'meteor' && kind !== 'freezer') || !this.canUseItem() || !(this.items[kind] > 0)) return false;
        this.items[kind]--;
        this._item = kind;
        var es = this.enemies, i;
        if (kind === 'meteor') {
            this._emit({ t: 'item', kind: kind, left: this.items[kind], dur: T.meteorEnd });
            this._after(T.meteorHit, function () {
                for (var j = 0; j < es.length; j++) {
                    var e = es[j];
                    if (e.hp <= 0) continue;
                    var amount = Math.floor(e.hp / 2);       // int / 2, máu luôn dương
                    e.stack += amount * R.effective(10, e.ele);
                    this._emit({ t: 'hit', i: -1, target: j, amount: amount, stack: e.stack, mult: 1, effective: false, text: null, item: kind });
                }
                // WaitForSeconds(fireRainDur - delayDealDam) tính từ lúc chờ 1.1 s xong
                this._after(F(F(T.meteorEnd) - F(T.meteorHit)), function () {
                    for (var k = 0; k < es.length; k++) this._dealDam(k);
                    this._item = null;
                    this._emit({ t: 'itemEnd', kind: kind });
                });
            });
            return true;
        }
        this._emit({ t: 'item', kind: kind, left: this.items[kind], dur: T.freezerEnd });
        for (i = 0; i < es.length; i++) {
            if (es[i].hp <= 0) continue;
            var prev = es[i].delay;
            es[i].delay = prev + 3;
            this._emit({ t: 'delay', target: i, delay: es[i].delay, prev: prev, why: 'freezer' });
        }
        this._after(T.freezerEnd, function () {
            this._item = null;
            this._emit({ t: 'itemEnd', kind: kind });
        });
        return true;
    };
    /**
     * Popup thua (TournamentGameoverPopupManager): chỉ khi thua lần đầu. frac 1 = FULL REVIVE (OnReviveBtnClicked RVA
     * 0x2799DC, cần item revive, trừ 1); frac khác = HALF (OnCompleteRewardedVideo RVA 0x27A0A8, Revive(0.25) sau video).
     * Revive(p): curHp = (int)(maxHp * p); usedRevive = true, isPause = false, UpdateTurnDelay, MatchState2 mới (turn + 1).
     * free: FULL qua video thưởng khi hết item (việc 19) — không đòi / không trừ item.
     */
    BMMatch.prototype.revive = function (frac, free) {
        if (this.result !== 'lose' || this.usedRevive) return false;
        var full = frac >= 1;
        if (full && !free) {
            if (!(this.items.revive > 0)) return false;
            this.items.revive--;
        }
        var tm = this.team;
        tm.hp = R.trunc(F(F(tm.maxHp) * F(full ? 1 : frac)));
        this.usedRevive = true;
        this.result = null;
        this.paused = false;
        this._emit({ t: 'revive', frac: full ? 1 : frac, hp: tm.hp, maxHp: tm.maxHp, left: this.items.revive });
        this._updateTurnDelay('revive');
        this._go(2);
        return true;
    };
    /**
     * Rương quà (MatchInGameGiftManager): chỉ hiện ở đầu lượt (state 2) khi levelIndex > 0 (+ video đã tải + quá 4 phút từ
     * lần ẩn trước: lớp vẽ), tự ẩn khi có match đầu tiên của lượt.
     */
    BMMatch.prototype.canGift = function () {
        // HideGift (cuối chuỗi bomb / match đầu) đặt isGiftActive = false: rương không bấm lại được trong lượt đó
        return !this.result && this.state === 2 && !this._s.made && !this._s.giftUsed && this.levelIndex > 0 && !this._gift;
    };
    /**
     * Xem xong video (OnCompletedRewardAds RVA 0x38017C) -> TurnBlockIntoSpecialBlockSequence (MoveNext RVA 0x3803E8):
     * mở nắp, 0.2 s GetTargetBlocks (2 block) + bắn 0.5 s, rồi mỗi block SetSpecialBlock(range 45/35/20), 0.1 s HideGift.
     */
    BMMatch.prototype.giftBombs = function () {
        if (!this.canGift()) return false;
        this._gift = true;
        this._s.giftUsed = true;
        this._emit({ t: 'gift', phase: 'open', dur: T.giftOpen });
        this._after(T.giftOpen, function () {
            var tg = this.board.giftTargets(), targets = [], i;
            for (i = 0; i < tg.length; i++) targets.push({ id: tg[i].id, r: tg[i].r, c: tg[i].c });
            this._emit({ t: 'gift', phase: 'fire', targets: targets, dur: T.giftFly });
            this._after(T.giftFly, function () {
                var bombs = [];
                for (var j = 0; j < tg.length; j++) {
                    var range = this.board.giftRange();
                    this.board.makeBomb(tg[j].r, tg[j].c, range);
                    bombs.push({ id: tg[j].id, r: tg[j].r, c: tg[j].c, range: range });
                    this._emit({ t: 'bomb', r: tg[j].r, c: tg[j].c, id: tg[j].id, range: range, why: 'gift' });
                }
                this._emit({ t: 'gift', phase: 'bombs', bombs: bombs });
                this._after(T.giftEnd, function () {
                    this._gift = false;
                    this._emit({ t: 'gift', phase: 'hide' });
                });
            });
        });
        return true;
    };

    BMMatch.T = T;
    BMMatch.TEXT = TEXT;
    BMMatch.TUT = TUT;
    return BMMatch;
})();
