// FILE: src/jsGames/Meowdoku/MDToast.js
/**
 * MDToast — Toast của bản gốc (scripts/module/ui/common/toast.gd, scene assets/prefab/toast.tscn -> layout 'toast'):
 * CanvasLayer 200 với khung chữ bo tròn ở y 750, hiện 0,15 s, giữ 1,2 s, tắt 0,2 s, trôi lên 50 px; mỗi lúc chỉ một
 * toast (toast mới thay toast cũ).
 *   MDToast.popup(msg, host) = Toast.popup(msg, node) gốc (:15-22). host: node MDLayout, đối tượng trang có .node,
 *   hoặc null — gốc chỉ dùng node để lấy get_tree().root; ở clone toast gắn vào MDUI.root() (Launcher).
 * Cần MDLayout, MDText, MDTween, MDUI, MDData.
 */
var MDToast = (function () {
    var MAX_PANEL_W = 870.0;                                                    // :7
    var CONTENT_PAD = 120.0;                                                    // :9
    var PANEL_Y = 750.0;                                                        // :10
    var FLOAT_DIST = 50.0;                                                      // :11
    var _current = null;                                                        // static var _current :13

    /** Font.get_string_size(s, LEFT, -1, fs).x — một dòng. */
    function strW(s, f, fs) {
        return MDText.width(String(s).replace(/\n/g, ''), f.w || 400, fs, f.sg || 0, f.ss || 0);
    }

    function Toast(node) {
        this.node = node;
        this._panel = null;
        this._label = null;
    }
    Toast.prototype = {
        _ready: function () {                                                   // @onready :4-5
            this._panel = this.node.find('Panel');
            this._label = this.node.find('Panel/Label');
        },
        /** :32-73: khung co theo chữ (một dòng: rộng chữ + 120, tối đa 870), giữa ngang, y 750; tween hiện / giữ / tắt + trôi lên. */
        _play: function (msg) {
            var self = this, panel = this._panel, label = this._label;
            label.setText(MDData.tr(msg));                                      // :33
            panel.setProp('modulate:a', 0.0);                                   // :35
            var spec = label._labelSpec(), seg = spec.segs[0];
            var font = { w: seg.w, sg: seg.sg, ss: seg.ss }, fs = seg.fs;       // :37-38
            var wrapW = MAX_PANEL_W - CONTENT_PAD;                              // :39
            label.setSize(wrapW, label.gh);                                     // :42
            var lineCount = MDText.layout(spec, wrapW).lines.length;            // :43 get_line_count()
            var panelW;
            if (lineCount === 1) {                                              // :46-48
                panelW = Math.min(strW(label.getText(), font, fs) + CONTENT_PAD, MAX_PANEL_W);
            } else {                                                            // :49-52
                // Font.get_multiline_string_size(text, LEFT, wrap_w, fs): ngắt theo từ (BREAK_MANDATORY | BREAK_WORD_BOUND)
                var wrapped = MDText.layout({ segs: [{ t: String(label.getText()), w: seg.w, fs: fs, sg: seg.sg, ss: seg.ss }],
                    wrap: 2, ls: spec.ls, fsDefault: fs }, wrapW);
                panelW = wrapped.w + CONTENT_PAD;
            }
            label.setSize(panelW - CONTENT_PAD, label.gh);                      // :55
            var panelH = panel.minSize()[1];                                    // :57 get_combined_minimum_size().y
            var vpW = MDLayout.view()[0];                                       // :59
            panel.setSize(panelW, panelH);                                      // :60
            panel.setPos((vpW - panelW) * 0.5, PANEL_Y);                        // :61
            var startY = panel.gy;                                              // :63
            var tw = MDTween.create(panel);                                     // :65-69
            tw.tweenProperty(panel, 'modulate:a', 1.0, 0.15);
            tw.tweenInterval(1.2);
            tw.tweenProperty(panel, 'modulate:a', 0.0, 0.2).setEase(MDTween.EASE.IN);
            tw.tweenCallback(function () { self.queue_free(); });
            var twPos = MDTween.create(panel);                                  // :71-73
            twPos.tweenProperty(panel, 'position:y', startY - FLOAT_DIST, 1.55).setEase(MDTween.EASE.OUT)
                .setTrans(MDTween.TRANS.QUAD);
        },
        queue_free: function () {
            if (!this.node._gdead) this.node.free();
            if (_current === this) _current = null;
        }
    };
    MDLayout.script('scripts/module/ui/common/toast.gd', Toast);

    /** Gốc cây để gắn toast: MDUI.root() (Launcher = get_tree().root của clone); thiếu thì leo từ host lên gốc. */
    function treeRoot(host) {
        var r = MDUI.root();
        if (r) return r;
        var n = host && host.node ? host.node : host;
        if (!n || (typeof n.gAdd !== 'function' && !n.lazy)) return null;
        if (n.lazy) n = n.need();
        while (n.gParent) n = n.gParent;
        return n;
    }

    /** static popup(msg, node) (:15-22): toast đang hiện (còn sống) bị gỡ, dựng toast mới ở gốc cây rồi _play(msg). */
    function popup(msg, host) {
        if (_current && !_current.node._gdead) _current.queue_free();         // :16-17
        _current = null;
        var root = treeRoot(host);
        var t = root ? MDLayout.instance('toast', root) : null;               // :18-21
        if (!t || !t.sobj) { cc.log('MDToast: khong dung duoc toast'); return null; }
        _current = t.sobj;                                                      // :20
        t.sobj._play(msg);                                                      // :22
        return t.sobj;
    }

    return {
        Toast: Toast,
        popup: popup,
        /** Toast đang hiện (Toast._current) hoặc null. */
        current: function () { return _current && !_current.node._gdead ? _current : null; },
        MAX_PANEL_W: MAX_PANEL_W, CONTENT_PAD: CONTENT_PAD, PANEL_Y: PANEL_Y, FLOAT_DIST: FLOAT_DIST
    };
})();
