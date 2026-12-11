// FILE: src/jsGames/AtticStash/ASCore.js
/**
 * Luật một màn Attic Stash, LOGIC THUẦN (không cc, ES5) — chạy được cả trong game lẫn trong node (tools/as/sim-test.js).
 *
 * Màn = cảnh bừa bộn gồm N món, mỗi món thuộc 1 loại (kind); số món mỗi loại chia hết cho 3.
 * Món bị CHE khi còn món nào trong danh sách `by` của nó nằm trên cảnh. Chỉ món không bị che mới nhặt được.
 * Nhặt món -> món rời cảnh, vào KHAY (mặc định 5 ô), đứng ngay sau các món cùng loại đã có trong khay.
 * Đủ 3 món cùng loại trong khay -> đóng hộp (rời khay). Khay đầy mà không có bộ 3 -> THUA. Hết món, khay trống -> THẮNG.
 *
 *   var g = ASCore.create(level);           // level = { tray: 5, items: [{ k: 0, by: [3, 7] }, ...] }
 *   g.canPick(i); g.pick(i); g.undo(); g.addSlots(2); g.revive(); g.drainEvents();
 * Sự kiện: pick {i, slot}, box {k, items}, win, lose, undo {i}, slots {cap}, revive.
 *
 * MÀN BẢN 2 (lv.v === 2, tools/as/gen_scene2.py, 23/11): "nhặt được" lấy từ HÌNH HỌC (ASGeom) thay cho danh sách `by`:
 * món nhặt được khi phần NHÌN THẤY >= lv.thr (0,5); rút món thì món tựa trên nó RƠI xuống vật đỡ kế tiếp -> sự kiện
 * fall {moves: [{i, y0, y1}]} ngay sau pick; undo {i, moves} (món phía trên được nâng lại). `block[i]` (1 = đang kẹt) vẫn cập
 * nhật cho UI cũ; `over` / `by` rỗng. this.geo = ASGeom của màn (vị trí y hiện tại: geo.it[i].y).
 */
var ASCore = (function () {
    var TRAY = 5, BOX = 3;

    function Game() {}

    Game.prototype.setup = function (lv) {
        var n = lv.items.length, i, j;
        this.lv = lv;
        this.n = n;
        this.cap = lv.tray || TRAY;
        this.kind = [];
        this.by = [];           // by[i] = các món che i
        this.over = [];         // over[i] = các món i che (đảo của by)
        this.block = [];        // block[i] = số món đang che i còn trên cảnh
        this.on = [];           // on[i] = món i còn trên cảnh
        for (i = 0; i < n; i++) { this.over.push([]); }
        for (i = 0; i < n; i++) {
            var it = lv.items[i], b = it.by || [];
            this.kind.push(it.k);
            this.by.push(b.slice());
            this.block.push(b.length);
            this.on.push(true);
            for (j = 0; j < b.length; j++) this.over[b[j]].push(i);
        }
        this.geo = (lv.v === 2 && typeof ASGeom !== 'undefined') ? ASGeom.create(lv) : null;
        if (this.geo) this._sync();
        this.left = n;          // số món còn trên cảnh
        this.tray = [];         // chỉ số món trong khay, theo thứ tự hiển thị
        this.boxes = 0;
        this.hist = [];         // các món đã nhặt mà còn trong khay (để hoàn tác), cuối = mới nhất
        this.state = 'play';
        this.events = [];
        return this;
    };

    Game.prototype.canPick = function (i) {
        return this.state === 'play' && this.on[i] && this.block[i] === 0;
    };

    /** Bản 2: block[i] = 1 khi món còn trên cảnh mà phần nhìn thấy < ngưỡng (ASGeom). */
    Game.prototype._sync = function () {
        var geo = this.geo;
        for (var i = 0; i < this.n; i++) this.block[i] = (this.on[i] && !geo.pickable(i)) ? 1 : 0;
    };

    /** Món còn trên cảnh mà không bị che. */
    Game.prototype.free = function () {
        var out = [];
        for (var i = 0; i < this.n; i++) if (this.on[i] && this.block[i] === 0) out.push(i);
        return out;
    };

    /** Số món loại k đang trong khay. */
    Game.prototype.inTray = function (k) {
        var c = 0;
        for (var i = 0; i < this.tray.length; i++) if (this.kind[this.tray[i]] === k) c++;
        return c;
    };

    /** Số món loại k còn trên cảnh (HUD "còn x"). */
    Game.prototype.remaining = function (k) {
        var c = 0;
        for (var i = 0; i < this.n; i++) if (this.on[i] && this.kind[i] === k) c++;
        return c;
    };

    Game.prototype._lift = function (i) {
        this.on[i] = false;
        this.left--;
        if (this.geo) {
            this._moves = this.geo.remove(i);
            this._sync();
            return;
        }
        var o = this.over[i];
        for (var j = 0; j < o.length; j++) this.block[o[j]]--;
    };

    Game.prototype._drop = function (i) {
        this.on[i] = true;
        this.left++;
        if (this.geo) {
            this._moves = this.geo.restore(i);
            this._sync();
            return;
        }
        var o = this.over[i];
        for (var j = 0; j < o.length; j++) this.block[o[j]]++;
    };

    Game.prototype.pick = function (i) {
        if (!this.canPick(i)) return false;
        var k = this.kind[i], t = this.tray, at = t.length, j;
        for (j = t.length - 1; j >= 0; j--) if (this.kind[t[j]] === k) { at = j + 1; break; }
        this._lift(i);
        t.splice(at, 0, i);
        this.hist.push(i);
        this.events.push({ type: 'pick', i: i, slot: at });
        if (this.geo && this._moves.length) this.events.push({ type: 'fall', moves: this._moves });
        if (this.inTray(k) >= BOX) {
            var items = [];
            for (j = t.length - 1; j >= 0; j--) if (this.kind[t[j]] === k) { items.unshift(t[j]); t.splice(j, 1); }
            for (j = 0; j < items.length; j++) {
                var h = this.hist.indexOf(items[j]);
                if (h >= 0) this.hist.splice(h, 1);
            }
            this.boxes++;
            this.events.push({ type: 'box', k: k, items: items });
        }
        if (this.left === 0 && t.length === 0) {
            this.state = 'win';
            this.events.push({ type: 'win' });
        } else if (t.length >= this.cap) {
            this.state = 'lose';
            this.events.push({ type: 'lose' });
        }
        return true;
    };

    /** Trả món nhặt gần nhất (còn trong khay) về chỗ cũ trên cảnh. */
    Game.prototype.undo = function () {
        if (this.state !== 'play' || !this.hist.length) return -1;
        var i = this.hist.pop();
        this.tray.splice(this.tray.indexOf(i), 1);
        this._drop(i);
        this.events.push(this.geo ? { type: 'undo', i: i, moves: this._moves } : { type: 'undo', i: i });
        return i;
    };

    /** Thêm ô khay cho màn này (rewarded "+2 ô"). */
    Game.prototype.addSlots = function (c) {
        this.cap += c;
        this.events.push({ type: 'slots', cap: this.cap });
    };

    /** Hồi sinh sau khi thua: +2 ô rồi chơi tiếp từ trạng thái kẹt. */
    Game.prototype.revive = function (c) {
        if (this.state !== 'lose') return false;
        this.cap += c || 2;
        this.state = 'play';
        this.events.push({ type: 'revive', cap: this.cap });
        return true;
    };

    /** Khoá trạng thái để bot / solver nhớ (món trên cảnh + khay theo loại). */
    Game.prototype.key = function () {
        var s = '', i;
        for (i = 0; i < this.n; i++) s += this.on[i] ? '1' : '0';
        var ks = [];
        for (i = 0; i < this.tray.length; i++) ks.push(this.kind[this.tray[i]]);
        ks.sort(function (a, b) { return a - b; });
        return s + '|' + ks.join(',');
    };

    Game.prototype.drainEvents = function () {
        var e = this.events;
        this.events = [];
        return e;
    };

    return {
        TRAY: TRAY, BOX: BOX,
        create: function (lv) { return new Game().setup(lv); }
    };
})();

// 23/11 chẩn đoán NẠP: máy anh chạm ô 2 lần (20/11) mà game không lên, không có as_level_start. ASCore nạp đầu tiên; 3 s sau
// báo PostHog (as_load_fail) những lớp AS nào không định nghĩa được = file đó nạp hỏng trên máy (node không tái hiện được).
(function () {
    if (typeof cc === 'undefined' || typeof setTimeout !== 'function') return;   // công cụ node (bot, sinh màn): bỏ qua
    setTimeout(function () {
        var miss = [];
        if (typeof ASGeom === 'undefined') miss.push('ASGeom');
        if (typeof ASBot === 'undefined') miss.push('ASBot');
        if (typeof ASText === 'undefined') miss.push('ASText');
        if (typeof ASSave === 'undefined') miss.push('ASSave');
        if (typeof ASSound === 'undefined') miss.push('ASSound');
        if (typeof ASAds === 'undefined') miss.push('ASAds');
        if (typeof ASLevels === 'undefined') miss.push('ASLevels');
        if (typeof ASLayout === 'undefined') miss.push('ASLayout');
        if (typeof ASArt === 'undefined') miss.push('ASArt');
        if (typeof ASFx === 'undefined') miss.push('ASFx');
        if (typeof ASUi === 'undefined') miss.push('ASUi');
        if (typeof ASPopups === 'undefined') miss.push('ASPopups');
        if (typeof ASBoard === 'undefined') miss.push('ASBoard');
        if (typeof ASLobby === 'undefined') miss.push('ASLobby');
        if (typeof AtticStashGameScene === 'undefined') miss.push('AtticStashGameScene');
        var msg = miss.length ? miss.join(',') : 'ok';
        if (cc.log) cc.log('AtticStash as_load: ' + msg);
        try {
            if (typeof Analytics !== 'undefined' && Analytics.logEvent) Analytics.logEvent(miss.length ? 'as_load_fail' : 'as_load', msg);
        } catch (e) { /* bỏ qua */ }
    }, 3000);
})();
