// FILE: src/jsGames/Meowdoku/MDInput.js
/**
 * MDInput — đường đi của chạm như Viewport Godot 4 (một ngón, chạm giả chuột như project gốc):
 *   1. _input: các handler đăng ký (MDInput.addInput) chạy trước, mới đăng ký chạy trước (gần như thứ tự cây ngược);
 *      handler trả true = set_input_as_handled() -> GUI không nhận.
 *   2. GUI: lúc nhấn chọn Control trên cùng dưới ngón (Viewport::_gui_find_control_at_pos: duy gốc từ trên xuống,
 *      con duyệt ngược, bỏ node ẩn / scale 0, clip_contents cắt con, mouse_filter IGNORE không nhận nhưng con vẫn
 *      xét). Control đó thành mouse_focus: nhận mọi motion / release tới khi nhả, kể cả ra ngoài. Sự kiện đi lên cha
 *      (_gui_call_input): gọi gui_input của node không IGNORE, dừng ở node STOP hoặc khi handler accept (trả true).
 *   3. _unhandled_input: không Control nào nhận lúc nhấn thì gửi các handler addUnhandled.
 * Nút (Button / TextureButton / CheckBox / CheckButton / LinkButton: BaseButton::on_action_event): nhấn -> button_down,
 * press_attempt; kéo ra ngoài -> không còn pressing_inside; nhả trong nút -> pressed (action_mode mặc định RELEASE;
 * toggle_mode thì đảo button_pressed + toggled); nhả -> button_up. disabled thì bỏ qua.
 * Toạ độ sự kiện: canvas Godot (px thiết kế, y xuống) = (wx / s, vh - wy / s) — MDInput.setView(s, vh).
 * Gốc để chọn: MDInput.setRoots(fn) — fn() trả mảng {node, layer} xếp từ dưới lên (MDUI dựng: cửa sổ theo thứ tự
 * hiện + các CanvasLayer của chúng theo số layer).
 */
var MDInput = (function () {
    var BUTTONS = { Button: 1, TextureButton: 1, CheckBox: 1, CheckButton: 1, LinkButton: 1, OptionButton: 1,
        MenuButton: 1, ColorPickerButton: 1 };
    var _s = 1, _vh = 1920;
    var _inputs = [], _unhandled = [];
    var _rootsFn = null;
    var _focus = null;          // Control đang giữ chạm (mouse_focus)
    var _lastInputMs = 0;       // PANDOKU lag: mốc sự kiện chạm gần nhất (busy)
    var _unh = false;           // chạm hiện tại đi _unhandled_input
    var _down = false;
    var _blockUntil = 0;        // block_input_briefly

    function toCanvas(wx, wy) { return { x: wx / _s, y: _vh - wy / _s }; }
    /** Điểm canvas -> toạ độ cục bộ Godot của Control (y xuống). */
    function localOf(node, ev) {
        var p = node.convertToNodeSpace(cc.p(ev.wx, ev.wy));
        return { x: p.x, y: node.gh - p.y };
    }
    function hasPoint(node, ev) {
        var l = localOf(node, ev);
        return l.x >= 0 && l.y >= 0 && l.x < node.gw && l.y < node.gh;
    }

    function findAt(node, ev) {
        if (!node || node.lazy || !node.gvis) return null;
        if (node.gsx === 0 || node.gsy === 0) return null;
        var c = node.isControl && !node.isLayer ? node : null;
        if (!c || !c.P.clip_contents || hasPoint(c, ev)) {
            for (var i = node.gChildren.length - 1; i >= 0; i--) {
                var ch = node.gChildren[i];
                if (ch.lazy || ch.isLayer || ch.P.top_level) continue;
                var r = findAt(ch, ev);
                if (r) return r;
            }
        }
        if (!c || c.mouse === 2) return null;
        if (c.inputDisabled) return null;
        return hasPoint(c, ev) ? c : null;
    }
    function pick(ev) {
        var roots = _rootsFn ? _rootsFn() : [];
        for (var i = roots.length - 1; i >= 0; i--) {
            var r = roots[i].node;
            if (!r || r.lazy || !r.gvis) continue;
            if (r.isLayer) {
                for (var k = r.gChildren.length - 1; k >= 0; k--) {
                    var hit = findAt(r.gChildren[k], ev);
                    if (hit) return hit;
                }
                continue;
            }
            var h = findAt(r, ev);
            if (h) return h;
        }
        return null;
    }

    // ------------------------------------------------------------------ nút
    function isButton(n) { return n && BUTTONS[n.gType]; }
    function buttonEvent(n, ev) {
        var b = n._btn || (n._btn = { attempt: false, inside: false });
        if (n.P.disabled) return true;
        if (ev.type === 'press') {
            b.attempt = true; b.inside = true;
            n._pressed = true;
            n.invalidateDraw();
            n.emit('button_down');
            if (n.P.action_mode === 0) fire(n);
            return true;
        }
        if (ev.type === 'motion') {
            if (b.attempt) {
                var was = b.inside;
                b.inside = hasPoint(n, ev);
                if (was !== b.inside) { n._pressed = b.inside; n.invalidateDraw(); }
            }
            return true;
        }
        if (ev.type === 'release') {
            var go = b.attempt && b.inside && n.P.action_mode !== 0;
            b.attempt = false; b.inside = false;
            n._pressed = !!(n.P.toggle_mode && n.P.button_pressed);
            n.invalidateDraw();
            if (go) fire(n);
            n.emit('button_up');
            return true;
        }
        return true;
    }
    function fire(n) {
        if (n.P.toggle_mode) {
            n.P.button_pressed = !n.P.button_pressed;
            n._pressed = n.P.button_pressed;
            n.emit('toggled', n.P.button_pressed);
        }
        n.emit('pressed');
    }

    // ------------------------------------------------------------------ gửi lên cha
    var _accept = false;
    /** Control.accept_event() cho handler nối signal gui_input. */
    function accept_event() { _accept = true; }
    function guiCall(c, ev) {
        var n = c;
        while (n) {
            if (n.isControl && !n.isLayer) {
                var accepted = false;
                if (n.mouse !== 2) {
                    if (isButton(n)) accepted = buttonEvent(n, ev) && n.mouse === 0;
                    var hasSig = n.hasConn && n.hasConn('gui_input');
                    if (n.guiInput || hasSig) {
                        var l = localOf(n, ev);
                        var e2 = { type: ev.type, x: l.x, y: l.y, gx: ev.x, gy: ev.y, wx: ev.wx, wy: ev.wy };
                        if (hasSig) {       // Control::_call_gui_input: signal trước, đã accept thì bỏ _gui_input
                            var prev = _accept;
                            _accept = false;
                            n.emit('gui_input', e2);
                            if (_accept) accepted = true;
                            _accept = prev;
                        }
                        if (!accepted && n.guiInput && n.guiInput(e2) === true) accepted = true;
                    }
                }
                if (accepted) return;
                if (n.P.top_level) return;
                if (n.mouse === 0) return;      // MOUSE_FILTER_STOP
            }
            n = n.gParent;
            if (n && n.isLayer) return;
        }
    }

    // ------------------------------------------------------------------ vào
    function dispatch(type, wx, wy) {
        var p = toCanvas(wx, wy);
        var ev = { type: type, x: p.x, y: p.y, wx: wx, wy: wy };
        _lastInputMs = Date.now();
        if (type === 'press') {
            if (Date.now() < _blockUntil) { _down = false; return; }
            _down = true;
        } else if (!_down) return;
        var i, list = _inputs.slice();
        for (i = 0; i < list.length; i++) {
            try { if (list[i].fn(ev) === true) { if (type === 'release') { _focus = null; _unh = false; _down = false; } return; } }
            catch (e) { cc.log('MDInput._input: ' + e + '\n' + (e && e.stack)); }
        }
        if (type === 'press') {
            _focus = pick(ev);
            _unh = !_focus;
        }
        if (_focus) {
            try { guiCall(_focus, ev); } catch (e2) { cc.log('MDInput.gui: ' + e2 + '\n' + (e2 && e2.stack)); }
        } else if (_unh) {
            var ul = _unhandled.slice();
            for (i = 0; i < ul.length; i++) {
                try { if (ul[i].fn(ev) === true) break; } catch (e3) { cc.log('MDInput._unhandled: ' + e3); }
            }
        }
        if (type === 'release') { _focus = null; _unh = false; _down = false; }
    }

    /** Gắn listener chạm cocos lên node scene (một lần mỗi scene). */
    function attach(sceneNode) {
        var l = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) { var p = t.getLocation(); dispatch('press', p.x, p.y); return true; },
            onTouchMoved: function (t) { var p = t.getLocation(); dispatch('motion', p.x, p.y); },
            onTouchEnded: function (t) { var p = t.getLocation(); dispatch('release', p.x, p.y); },
            onTouchCancelled: function (t) { var p = t.getLocation(); dispatch('release', p.x, p.y); }
        });
        cc.eventManager.addListener(l, sceneNode);
        return l;
    }

    function remove(list, owner) {
        for (var i = list.length - 1; i >= 0; i--) if (list[i].owner === owner) list.splice(i, 1);
    }

    return {
        accept_event: accept_event,
        setView: function (s, vh) { _s = s; _vh = vh; },
        /** Thoát game: bỏ chạm đang giữ và các _input đã đăng ký (node đã chết theo scene). */
        reset: function () { _focus = null; _inputs = []; _unhandled = []; _blockUntil = 0; },
        setRoots: function (fn) { _rootsFn = fn; },
        attach: attach,
        dispatch: dispatch,
        pick: pick,
        /** _input(event) của node owner: fn(ev) trả true = đã xử lý. Đăng ký sau chạy trước. */
        addInput: function (owner, fn) { remove(_inputs, owner); _inputs.unshift({ owner: owner, fn: fn }); },
        removeInput: function (owner) { remove(_inputs, owner); },
        addUnhandled: function (owner, fn) { remove(_unhandled, owner); _unhandled.unshift({ owner: owner, fn: fn }); },
        removeUnhandled: function (owner) { remove(_unhandled, owner); },
        /** PANDOKU lag: đang giữ chạm hoặc vừa có sự kiện chạm trong ms mili giây — việc dựng sẵn nhường khung cho người chơi. */
        busy: function (ms) { return _down || Date.now() - _lastInputMs < (ms || 0); },
        /** UIManager.block_input_briefly: chặn mọi chạm mới trong sec giây. */
        block: function (sec) { _blockUntil = Math.max(_blockUntil, Date.now() + sec * 1000); },
        /** Huỷ chạm đang giữ (cửa sổ mới mở: nhả của nút đang giữ bị nuốt — UI_TAP_BLOCKED). */
        cancelFocus: function () {
            if (_focus && _focus._btn) { _focus._btn.attempt = false; _focus._btn.inside = false; _focus._pressed = false; _focus.invalidateDraw(); }
            _focus = null;
        },
        focus: function () { return _focus; },
        isButton: isButton,
        hasPoint: hasPoint,
        localOf: localOf,
        toCanvas: toCanvas
    };
})();
