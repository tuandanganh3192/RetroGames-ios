// FILE: src/jsGames/SweetDash/SDCheat.js
/**
 * Cheat Gummy Rush (mã SweetDash) — CHỈ gói test (SD_CHEAT_PKGS so với NativeUtils.getPackageNameJS như MNCheat / BPCheat / DCCheat;
 * chuỗi gói nướng cứng trong JS nên app store dùng chung phần game CDN không bao giờ thấy). SDCheat._force = true | false: harness ép.
 *   - Sảnh: nút cam "CHEAT" (bộ mảnh nút kit2 btnOrange) góc phải ngay dưới thanh trên (chỗ trống ở mọi tỉ lệ 4:3 -> 19:8).
 *   - Bàn chơi: nút cam nhỏ dưới nút tạm dừng (nhóm HUD phải) — mở popup thì ván dừng (SDPlay chỉ bước khi không có popup).
 *   - Popup (SDUi.Pop, khung kem viền sọc + tấm tiêu đề đỏ + X): +10,000 xu, +1,000 ngọc, MỞ HẾT HERO / THÚ / KHO BÁU, LÊN CẤP TỐI
 *     ĐA (hero + thú đã có cấp 10, kho báu đã có 5 sao), ĐẦY MẠNG, CẤP NGƯỜI CHƠI +5, BẤT TỬ bật / tắt (lưu hồ sơ P.cheat.god, áp
 *     cả ván sau); trong ván thêm FEVER NGAY; ở sảnh thêm RESET hồ sơ (hỏi lại). Mỗi nút ghi hồ sơ ngay (SDSave.flush) + chữ "DONE!"
 *     bay lên; đóng popup thì màn đang mở cập nhật (sảnh tự làm mới 4 lần / giây; màn SDScreen refreshTop; RESET dựng lại sảnh).
 *   - Bất tử: bọc hurt / die / step trên CHÍNH đối tượng ván (hookRun, gọi ở SDPlay ctor) — KHÔNG sửa SDCore: va chạm không trừ máu,
 *     máu luôn đầy, rơi hố thì đặt lại trên nền phía trước (relocate như thú đỡ hố). Bot mô phỏng (dry) không bị ảnh hưởng.
 * Dòng log "SDCHEAT ..." (cc.log) cho harness / logcat.
 */
var SD_CHEAT_PKGS = ['com.app.test', 'com.app.test.portrait'];

var SDCheat = (function () {
    var T = {
        cheat: 'CHEAT', coins: '+10,000 COINS', gems: '+1,000 GEMS', heroes: 'ALL HEROES', pets: 'ALL PETS', tre: 'ALL TREASURES',
        maxLv: 'MAX LEVEL ALL', lives: 'FULL LIVES', lvUp: 'PLAYER LV +5', fever: 'FEVER NOW', godOn: 'GOD MODE: ON',
        godOff: 'GOD MODE: OFF', reset: 'RESET PROFILE', resetQ: 'Erase ALL progress?', resetSub: 'Coins, heroes, pets, treasures...',
        yes: 'RESET', no: 'CANCEL', done: 'DONE!', noFever: 'Only while running'
    };
    var ADD_COINS = 10000, ADD_GEMS = 1000, ADD_LV = 5;

    function on() {
        if (SDCheat._force !== undefined) return !!SDCheat._force;
        var pkg = '';
        try { pkg = typeof NativeUtils !== 'undefined' && NativeUtils.getPackageNameJS ? NativeUtils.getPackageNameJS() : ''; } catch (e) { pkg = ''; }
        return SD_CHEAT_PKGS.indexOf(pkg) >= 0;
    }

    function log(s) { cc.log('SDCHEAT ' + s); }

    function cheatOf(p) {
        if (!p.cheat || typeof p.cheat !== 'object') p.cheat = { god: false };
        return p.cheat;
    }

    function god() {
        if (!on()) return false;
        var p = SDSave.get();
        return !!(p.cheat && p.cheat.god);
    }

    // ------------------------------------------------------------------ việc từng nút (sửa hồ sơ p tại chỗ, trả chuỗi log)
    function count(m) { var n = 0; for (var k in m) if (m.hasOwnProperty(k)) n++; return n; }
    var ACT = {
        coins: function (p) { p.coins = (p.coins | 0) + ADD_COINS; return 'coins ' + p.coins; },
        gems: function (p) { p.gems = (p.gems | 0) + ADD_GEMS; return 'gems ' + p.gems; },
        heroes: function (p) {
            for (var i = 0; i < SDData.HEROES.length; i++) { var id = SDData.HEROES[i].id; if (!p.hl[id]) p.hl[id] = 1; }
            return 'heroes ' + count(p.hl);
        },
        pets: function (p) {
            for (var i = 0; i < SDData.PETS.length; i++) { var id = SDData.PETS[i].id; if (!p.pl[id]) p.pl[id] = 1; }
            return 'pets ' + count(p.pl);
        },
        tre: function (p) {
            var o = p.tre.own, d = p.tre.dup;
            for (var i = 0; i < SDData.TREASURES.length; i++) {
                var id = SDData.TREASURES[i].id;
                if (!o[id]) { o[id] = 1; d[id] = 0; }
            }
            return 'treasures ' + count(o);
        },
        maxLv: function (p) {
            var k;
            for (k in p.hl) if (p.hl.hasOwnProperty(k)) p.hl[k] = SDData.LV_MAX;
            for (k in p.pl) if (p.pl.hasOwnProperty(k)) p.pl[k] = SDData.LV_MAX;
            for (k in p.tre.own) if (p.tre.own.hasOwnProperty(k)) { p.tre.own[k] = SDData.STAR_MAX; p.tre.dup[k] = 0; }
            return 'max hero ' + count(p.hl) + ' pet ' + count(p.pl) + ' treasure ' + count(p.tre.own);
        },
        lives: function (p) { SDMeta.addLife(p, SDMeta.CFG.LIVES_MAX); return 'lives ' + SDMeta.lives(p).n; },
        lvUp: function (p) {
            p.lv = Math.max(1, p.lv | 0) + ADD_LV;
            p.xp = Math.min(p.xp | 0, SDMeta.need(p.lv) - 1);
            return 'lv ' + p.lv;
        },
        god: function (p) { var c = cheatOf(p); c.god = !c.god; return 'god ' + (c.god ? 'on' : 'off'); }
    };

    /** Chạy một việc (harness gọi thẳng được): sửa hồ sơ + ghi ngay. */
    function act(name, p) {
        p = p || SDSave.get();
        var r = ACT[name](p);
        SDSave.flush();
        log(r);
        return r;
    }

    // ------------------------------------------------------------------ bất tử (bọc trên đối tượng ván, không sửa SDCore)
    function hookRun(R) {
        if (!on() || !R || R._sdCheat) return;
        R._sdCheat = true;
        var hurt = R.hurt, die = R.die, step = R.step;
        R.hurt = function (n, why) {
            if (!this.dry && god()) { this.inv = Math.max(this.inv, 0.5); return; }
            return hurt.call(this, n, why);
        };
        R.die = function (why) {
            if (!this.dry && god()) {
                if (why === 'hp') { this.hp = this.hpMax; return; }
                if (why === 'fall' && this.relocate()) { this.inv = Math.max(this.inv, 2); return; }
            }
            return die.call(this, why);
        };
        R.step = function (dt, inp) {
            step.call(this, dt, inp);
            if (!this.dry && !this.dead && god()) this.hp = Math.max(this.hp, this.hpMax);
        };
    }

    // ------------------------------------------------------------------ nút
    /** Nút CHEAT ở sảnh: góc phải, ngay dưới thanh trên (đáy huy hiệu cấp mockup y 74) — chỗ trống ở mọi tỉ lệ 4:3 -> 19:8. */
    function lobbyBtn(L) {
        if (!on()) return null;
        var w = SDCheat.LB[0], h = SDCheat.LB[1], hh = SDCheat.LB[2];
        var x = L.W - L.S - 8 - w * 0.5, y = L._barB() - 10 - hh * 0.5;
        var b = SDUi.kbtn(L, L, 'orange', x, y, { w: w, h: h, hitH: hh, text: T.cheat, size: 20, z: 9 }, function () { popup(L); });
        L._cheatBtn = b;
        return b;
    }

    /** Nút CHEAT nhỏ trong bàn chơi (con của nhóm HUD phải, SDPlay._layoutHud đặt dưới nút tạm dừng). */
    function playBtn(P, parent) {
        if (!on()) return null;
        var b = SDUi.kbtn(P, parent, 'orange', 0, 0, { w: 76, h: 32, hitW: 64, hitH: 56, text: T.cheat, size: 16.6, z: 5 }, function () {
            if (P.state === 'run' && !P.pops.length) popup(P);
        });
        P._cheatBtn = b;
        return b;
    }

    function toast(p, b, text) {
        var l = SDArt.label(text || T.done, 18, { color: [255, 255, 255], edge: [1, 76, 1] });
        l.setPosition(b.n.getPositionX(), b.n.getPositionY() + 26);
        p.box.addChild(l, 30);
        l.runAction(cc.sequence(cc.spawn(cc.moveBy(0.7, cc.p(0, 22)), cc.sequence(cc.delayTime(0.4), cc.fadeOut(0.3))), cc.removeSelf()));
        return l;
    }

    /** Màn đang mở cập nhật sau khi đóng popup (xu / ngọc / mạng / cấp / thẻ). */
    function refresh(owner) {
        if (owner._refresh) owner._refresh(false);
        if (owner.refreshTop) owner.refreshTop();
        if (owner.reopen) owner.reopen();
    }

    /**
     * Popup cheat (SDUi.Pop). Nút 2 cột, mỗi nút một việc; p.cheat[tên] = bản ghi nút (harness bấm theo tên).
     * owner = SDLobby / SDPlay (hoặc màn có pops / btns).
     */
    function popup(owner) {
        var inPlay = typeof SDPlay !== 'undefined' && owner instanceof SDPlay;
        var P = SDSave.get();
        var rows = [['coins', 'gems'], ['heroes', 'pets'], ['tre', 'maxLv'], ['lives', 'lvUp'], inPlay ? ['fever', 'god'] : ['god', 'reset']];
        var BW = SDCheat.BTN[0], BH = SDCheat.BTN[1], PITCH = SDCheat.BTN[2], W = 2 * BW + 70, H = 86 + (rows.length - 1) * PITCH + 50;
        var close = function () { p.close(); refresh(owner); log('close'); };
        var p = new SDUi.Pop(owner, W, { title: T.cheat, h: H, titleSize: 26, onBack: close, close: close });
        var COL = { coins: 'green', gems: 'green', heroes: 'yellow', pets: 'yellow', tre: 'yellow', maxLv: 'orange', lives: 'pink',
                    lvUp: 'orange', fever: 'orange', reset: 'pink' };
        p.cheat = {};
        var make = function (name, x, y) {
            if (name === 'god') {
                // bật / tắt: hai nút chồng nhau (xanh ON / xám OFF), hiện cái đúng trạng thái (như popup cài đặt)
                var flip = function () {
                    act('god', P);
                    sync();
                    toast(p, cheatOf(P).god ? gOn : gOff);
                };
                var gOn = p.kbtn('green', x, y, { w: BW, h: BH, text: T.godOn, size: 17 }, flip);
                var gOff = p.kbtn('grey', x, y, { w: BW, h: BH, text: T.godOff, size: 17 }, flip);
                var sync = function () { var g = !!cheatOf(P).god; gOn.n.setVisible(g); gOff.n.setVisible(!g); };
                sync();
                p.cheat.godOn = gOn; p.cheat.godOff = gOff;
                return;
            }
            var cb;
            if (name === 'reset') cb = function () { p.close(); confirmReset(owner); };
            else if (name === 'fever') cb = function () {
                var R = owner.run;
                if (owner.state !== 'run' || !R || R.dead || R.fever > 0) { toast(p, b, T.noFever); return; }
                p.close();
                R.startFever();
                log('fever');
            };
            else cb = function () { act(name, P); toast(p, b); };
            var b = p.kbtn(COL[name], x, y, { w: BW, h: BH, text: T[name], size: 17 }, cb);
            p.cheat[name] = b;
        };
        var y0 = H * 0.5 - 86, i;
        for (i = 0; i < rows.length; i++) {
            make(rows[i][0], -(BW * 0.5 + 8), y0 - i * PITCH);
            make(rows[i][1], BW * 0.5 + 8, y0 - i * PITCH);
        }
        p.open();
        owner._cheatPop = p;
        log('open ' + (inPlay ? 'play' : 'lobby'));
        return p;
    }

    /** RESET hồ sơ: hỏi lại; đồng ý = SDSave.reset() rồi dựng lại sảnh (hồ sơ mới: hero / thú khởi đầu). */
    function confirmReset(owner) {
        var p = new SDUi.Pop(owner, 300, { title: T.reset, h: 236, titleSize: 22, onBack: function () { p.close(); }, close: function () { p.close(); } });
        p.text(T.resetQ, 21, 0, 36, { maxW: 250 });
        p.text(T.resetSub, 15, 0, 6, { maxW: 250 });
        p.cheat = {};
        p.cheat.yes = p.kbtn('pink', -68, -p.h * 0.5 + 48, { w: 122, h: 44, text: T.yes, size: 19 }, function () {
            SDSave.reset();
            log('reset');
            p.close();
            if (owner.ctl && owner.ctl.toLobby) owner.ctl.toLobby();
        });
        p.cheat.no = p.kbtn('green', 68, -p.h * 0.5 + 48, { w: 122, h: 44, text: T.no, size: 19 }, function () { p.close(); });
        p.open();
        owner._cheatPop = p;
        return p;
    }

    return { on: on, god: god, act: act, hookRun: hookRun, lobbyBtn: lobbyBtn, playBtn: playBtn, popup: popup, confirmReset: confirmReset,
             T: T, ADD_COINS: ADD_COINS, ADD_GEMS: ADD_GEMS, ADD_LV: ADD_LV, _force: undefined };
})();
SDCheat.LB = [104, 54, 56];         // nút CHEAT sảnh: rộng, cao hình, cao vùng chạm (đv) — hình 44 dp, chạm 46 dp
SDCheat.BTN = [200, 44, 56];        // nút trong popup: rộng, cao hình, bước hàng (vùng chạm 54 đv = 44 dp, hai hàng không chồng)
