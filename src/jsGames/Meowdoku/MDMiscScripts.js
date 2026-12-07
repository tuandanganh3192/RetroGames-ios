// FILE: src/jsGames/Meowdoku/MDMiscScripts.js
/**
 * MDMiscScripts — script nhỏ gắn vào node của các scene đã port mà chưa có bản JS (đăng ký MDLayout.script theo đường dẫn
 * gốc, tên phương thức giữ như GDScript):
 *   assets/effect/effectscripts/AnimationTool/Script/progress_tip_particles.gd   ProgressTipParticles (CPUParticles2D)
 *     — đốm hạt chạy theo đầu vòng đếm ngược của scene Countdown_Effect (UI 'revive_countdown', node
 *     Control/Progressbar/TipParticles): mỗi khung đọc shader_parameter "progress" của vòng ProgressbarA (animation
 *     CountdownFill đẩy 1 -> 0 trong 5 s), bật / tắt emitting theo progress > EPS và đặt position lên đường tròn.
 * Hai script khác cùng nhóm đã có bản port, không đăng ký lại ở đây:
 *   - ui/extensions/rich_text_breath.gd (RichTextEffect [breath] của MsgRich trang hướng dẫn): MDTextFit.RichTextBreath —
 *     MDLayout.addReadyHook cài hiệu ứng cho mọi RichTextLabel có custom_effects chứa script này.
 *   - game/cat_toast/cat_toast_text_pool.gd (Resource @export cat_toast_texts của ComboFeedback trong game_page /
 *     daily_game_page): MDFx.CatToastTextPool — cùng 9 mảng ảnh theo đúng thứ tự cat_toast_texts.tres của hai scene;
 *     combo_feedback_view.gd (MDFx) dùng thẳng bảng đó, không đọc tài nguyên của scene.
 * Thứ tự _process: MDLayout.process chạy trước MDAnim.tick (MDUI.update) — như gốc, TipParticles đứng trước
 *   AnimationPlayer trong cây nên đọc progress của khung trước.
 */
var MDMiscScripts = (function () {
    // ================================================================== progress_tip_particles.gd
    var EPS = 0.0001;                                                                  // :14

    function num(v, dv) { return typeof v === 'number' && !isNaN(v) ? v : dv; }
    function vec2(v, dv) { return v && v.length === 2 && typeof v[0] === 'number' ? [v[0], v[1]] : dv; }
    /** NodePath @export: chuỗi hoặc {np} của layout; thiếu thì mặc định. */
    function nodePath(v, dv) {
        if (typeof v === 'string') return v;
        if (v && typeof v.np === 'string') return v.np;
        return dv;
    }

    function ProgressTipParticles(node) {
        this.node = node;
        var P = node.P;
        this.ring_path = nodePath(P.ring_path, '../ProgressbarA');                     // :18
        this.center = vec2(P.center, [370.0, 370.0]);                                  // :22
        this.radius = num(P.radius, 229.6);                                            // :24
        this.start_deg = num(P.start_deg, 0.0);                                        // :26
        this.clockwise = P.clockwise !== false;                                        // :28
        this._ring = null;                                                             // :30
    }
    ProgressTipParticles.prototype = {
        /** :33-34 + có _process -> set_process(true) như Godot. */
        _ready: function () {
            var self = this;
            this._ring = this.node.find(this.ring_path);
            this.node.setProcess(function (dt) { self._process(dt); });
        },
        /** :37-54 */
        _process: function (_delta) {
            if (!this._ring || this._ring._gdead) {
                this._ring = this.node.find(this.ring_path);
                if (!this._ring) return;
            }
            var ring = this._ring;
            var mat = ring.P && ring.P.material ? ring.res(ring.P.material) : null;
            if (!mat || mat.k !== 'mat') return;                                       // material as ShaderMaterial == null
            var progress = num(MDLayout.getShaderParam(ring, 'progress'), 0.0);
            this.node.setProp('emitting', progress > EPS);                             // :48
            var ang_deg = this.start_deg + (this.clockwise ? progress * 360.0 : -progress * 360.0);   // :51
            var a = ang_deg * Math.PI / 180.0;
            this.node.setProp('position', [this.center[0] + Math.sin(a) * this.radius,
                this.center[1] - Math.cos(a) * this.radius]);                         // :54
        }
    };
    MDLayout.script('assets/effect/effectscripts/AnimationTool/Script/progress_tip_particles.gd', ProgressTipParticles);

    return {
        ProgressTipParticles: ProgressTipParticles,
        EPS: EPS
    };
})();
