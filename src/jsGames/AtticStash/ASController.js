// FILE: src/jsGames/AtticStash/ASController.js
/**
 * Scene của Attic Stash (portal gọi `new AtticStashGameScene()` trong GUIs._runJSScene, xoay dọc sẵn vì GameList khai
 * portrait). Lần đầu vào thẳng màn 1 (hướng dẫn); sau đó sảnh (ASLobby) -> màn (ASBoard) -> popup thắng / thua trong màn;
 * thắng thì NEXT vào thẳng màn kế (như Tile Explorer), thua thì TRY AGAIN chơi lại.
 * Đổi màn hình bằng cách thay đúng MỘT lớp con (_swap) — không removeAllChildren() lên scene (mất camera, màn đen).
 * Phím back bắt ở onKeyReleased (onKeyPressed không nhận back của Android) rồi chuyển cho lớp đang treo.
 * Dựng lớp bọc try/catch + cc.log(stack): lỗi JS trong bản release là câm (bẫy studio), không bọc thì chỉ thấy "bấm không vào".
 *
 * 23/11: máy anh mở game 2 lần (20/11) đều ra màn trống, không có as_level_start -> dựng lớp hỏng mà lỗi bị nuốt. ASDiag
 * gửi lỗi về PostHog (as_error, kèm 3 dòng stack), mốc khởi động (as_boot: enter / ok + cỡ màn) và mốc kẹt lần trước
 * (as_prev_stuck: mốc ghi localStorage mà chưa xoá = chết / treo giữa chừng); dựng hỏng thì hiện chữ báo + tự về portal.
 */
var ASDiag = (function () {
    var KEY = 'as_stage', _sent = {};

    function store() {
        try { return cc.sys.localStorage; } catch (e) { return null; }
    }

    function send(ev, msg) {
        msg = String(msg);
        cc.log('AtticStash ' + ev + ': ' + msg);
        try {
            if (typeof Analytics !== 'undefined' && Analytics.logEvent) Analytics.logEvent(ev, msg.substring(0, 200));
        } catch (e) { /* analytics không được làm hỏng game */ }
    }

    function stack(e) {
        var s = e && e.stack ? String(e.stack).split('\n') : [];
        var out = [];
        for (var i = 0; i < s.length && out.length < 3; i++) if (s[i]) out.push(s[i].replace(/^\s+/, '').substring(0, 60));
        return out.join(' < ');
    }

    return {
        /** Ghi mốc đang làm (chết giữa chừng thì lần vào sau báo as_prev_stuck). */
        stage: function (s) {
            var l = store();
            try { if (l) l.setItem(KEY, s); } catch (e) { /* bỏ qua */ }
        },
        /** Dựng xong, đã vẽ: xoá mốc. */
        clear: function () {
            var l = store();
            try { if (l) l.removeItem(KEY); } catch (e) { /* bỏ qua */ }
        },
        /** Lần vào trước kẹt / chết ở mốc nào. */
        reportPrev: function () {
            var l = store(), v = null;
            try { v = l ? l.getItem(KEY) : null; } catch (e) { v = null; }
            if (v) send('as_prev_stuck', v);
        },
        error: function (where, e) { send('as_error', where + ': ' + e + ' | ' + stack(e)); },
        /** Gửi một lần cho mỗi khoá (vd ảnh thiếu). */
        once: function (ev, msg) {
            if (_sent[ev + msg]) return;
            _sent[ev + msg] = 1;
            send(ev, msg);
        },
        send: send,
        /** Hẹn giờ trên node bằng action (bẫy studio: schedule hàm ẩn danh không chạy trên JSB); không có thì setTimeout. */
        later: function (node, sec, fn) {
            if (node && node.runAction && cc.sequence && cc.delayTime && cc.callFunc) node.runAction(cc.sequence(cc.delayTime(sec), cc.callFunc(fn)));
            else if (typeof setTimeout === 'function') setTimeout(fn, sec * 1000);
        }
    };
})();

var AtticStashGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        var self = this;
        ASDiag.reportPrev();
        ASDiag.stage('enter');
        ASDiag.send('as_boot', 'enter');
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code !== cc.KEY.back && code !== cc.KEY.escape && code !== cc.KEY.backspace) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                var c = self._content;
                if (c && c.onBack) c.onBack();
                else if (self._failed) self.exitGame();
            }
        }), this);
        try {
            ASSave.load();
            var P = ASSave.get();
            if (P.level <= 1 && P.plays === 0) this.startLevel(1);
            else this.toLobby();
        } catch (e) {
            this._fail('enter', e);
        }
    },

    onExit: function () {
        try {
            ASSave.flush();
            ASSound.stopAll();
            ASArt.unload();
        } catch (e) {
            ASDiag.error('exit', e);
        }
        this._super();
    },

    _swap: function (make, what) {
        var node = null;
        ASDiag.stage('build ' + what);
        try { node = make(); } catch (e) { this._fail('build ' + what, e); return; }
        if (!node) { this._fail('build ' + what, 'null'); return; }
        var old = this._content;
        this._content = node;
        this.addChild(node);
        if (old && old.getParent()) old.removeFromParent(true);
        if (!this._bootOk) {
            this._bootOk = true;
            var self = this;
            ASDiag.later(this, 0.5, function () {
                ASDiag.clear();
                var vs = cc.director.getVisibleSize ? cc.director.getVisibleSize() : cc.winSize;
                ASDiag.send('as_boot', 'ok ' + what + ' win ' + Math.round(cc.winSize.width) + 'x' + Math.round(cc.winSize.height) +
                    ' vis ' + Math.round(vs.width) + 'x' + Math.round(vs.height) + ' kids ' + (self._content && self._content.getChildren ? self._content.getChildren().length : -1));
            });
        }
    },

    /** Dựng hỏng: gửi lỗi, hiện chữ báo (để anh chụp), 4 s sau tự về portal — không để màn trống không lối ra. */
    _fail: function (where, e) {
        ASDiag.error(where, e);
        if (this._failed) return;
        this._failed = true;
        try {
            var ws = cc.winSize;
            this.addChild(new cc.LayerColor(cc.color(40, 22, 10, 255), ws.width, ws.height), 100);
            var t = new cc.LabelTTF('ATTIC STASH ERROR\n' + where + '\n' + String(e).substring(0, 160), 'Arial', 22,
                cc.size(ws.width * 0.9, 0), cc.TEXT_ALIGNMENT_CENTER);
            t.setPosition(ws.width / 2, ws.height / 2);
            this.addChild(t, 101);
        } catch (e2) { /* tới đây thì chỉ còn đường về */ }
        var self = this;
        ASDiag.later(this, 4, function () { self.exitGame(); });
    },

    toLobby: function () {
        var self = this;
        this._swap(function () { return new ASLobby(self); }, 'lobby');
    },

    /** dev = true: màn mở từ lưới CHỌN MÀN của app test (ASLobby._devPick) — không đổi P.level, không thưởng xu. */
    startLevel: function (level, dev) {
        var self = this, P = ASSave.get();
        P.plays++;
        ASSave.flush();
        level = Math.max(1, level | 0);
        dev = !!dev;
        this._swap(function () { return new ASBoard(self, level, dev); }, 'level ' + level + (dev ? ' (chon man)' : ''));
        try { ASSound.music(true, 'game'); } catch (e) { ASDiag.error('music', e); }
    },

    exitGame: function () {
        try {
            ASSave.flush();
            ASSound.stopAll();
        } catch (e) { /* vẫn phải về */ }
        if (typeof GameUtils !== 'undefined' && GameUtils.backToMainScene) GameUtils.backToMainScene();
    }
});
