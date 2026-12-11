// FILE: src/jsGames/Meowdoku/MDCommonPages.js
/**
 * MDCommonPages — hai hộp thoại nhỏ dùng chung (đăng ký script theo đường dẫn gốc, tên hàm giữ như GDScript):
 *   confirm_dialog.gd (scripts/module/common/, ConfirmDialog, UiName.CONFIRM = 'confirm', scene confirm_dialog):
 *     MDUI.show('confirm', params) — khoá Dictionary gốc: title / content (khoá dịch hoặc chữ thường; thiếu thì giữ chữ
 *     đang hiện), btn_text, on_confirm / on_close (hàm, gọi sau khi bắt đầu đóng), btn_bg_color (màu nền + bóng nút
 *     {c: [r, g, b, a]}), btn_icon (tài nguyên ảnh của BtnWithTag). Đóng: chạy GenericPopup từ "Mark" tới hết.
 *   ad_reward_restored_page.gd (scripts/module/result/view/, AdRewardRestoredPage, UiName.AD_REWARD_RESTORED =
 *     'ad_reward_restored'): bù quà quảng cáo bị lỡ. MDUI.show('ad_reward_restored', {rewards: [{kind, count}]}) với kind
 *     'hint' / 'locate'. Signal phát trên node trang (page.node.on(...)):
 *       collected(rewards) — bấm Collect: cộng quà (MDAward DIRECT, lý do 'reward_fail_dlg'), hiệu ứng nhận trên các ô,
 *         chờ obtain_finished + 12 khung, chạy phần đóng của GenericPopup, rồi phát bản sao sâu của rewards;
 *       closed — bấm X: bắt đầu đóng và phát ngay (không chờ animation). Sửa lỗi gốc: đang nhận / đang đóng thì X không
 *         phát closed nữa (xem _on_close_btn_pressed).
 *     Trang gọi (trang chủ) tự hide_ui sau khi nhận signal; on_hide chỉ ẩn trang.
 * Bất đồng bộ (callback, tham số cuối done): ConfirmDialog.on_hide(done) (MDUI chờ animation đóng),
 *   AdRewardRestoredPage.close(done), AdRewardRestoredPage._play_dismiss(done); _on_collect_btn_tag_pressed chạy tiếp
 *   bằng callback (handler signal, không ai chờ).
 * Nhóm control: prop_position 0 (ô Reveal đứng đầu), hint_cat 0 (giữ icon gợi ý gốc). Tracker (track_btn_click) bỏ.
 * Phụ thuộc lúc chạy: MDUI, MDLayout, MDData, MDAB, MDAward (+ MDState), MDWidgets (BtnWithTag), MDHud (ToolButton).
 */
var MDCommonPages = (function () {
    var _TOOL_SEPARATION_DOUBLE = 104;                  // ad_reward_restored_page.gd:18
    var _OBTAIN_TO_DISMISS_DELAY_FRAMES = 12;           // :21
    var REWARD_FAIL_DLG = 'reward_fail_dlg';            // Tracker.Dlg.REWARD_FAIL / PropSource.REWARD_FAIL_DLG (tracker.gd:96, :240)

    function dget(d, k, dv) { return d && Object.prototype.hasOwnProperty.call(d, k) && d[k] !== undefined ? d[k] : dv; }
    function dhas(d, k) { return !!d && Object.prototype.hasOwnProperty.call(d, k); }
    function tr(k) { return MDData.tr(k); }
    function real(n) { return n && n.lazy ? n.need() : n; }
    function toInt(v) { var x = Number(v); return isFinite(x) ? (x < 0 ? Math.ceil(x) : Math.floor(x)) : 0; }   // int()
    function deepCopy(v) { return v === undefined ? [] : JSON.parse(JSON.stringify(v)); }                  // duplicate(true)
    function isVis(n) { return !!n && n.getProp('visible') !== false; }
    /** await anim.animation_finished: nối một lần trên node AnimationPlayer. */
    function onceFinished(an, fn) {
        var h = function () { an.off('animation_finished', h); fn(); };
        an.on('animation_finished', h);
    }

    // ================================================================== confirm_dialog.gd
    var ConfirmDialog = MDUI.page({
        _init: function () {
            this._on_confirm = null;                     // Callable() rỗng
            this._on_close = null;
        },
        /** @onready (:4-12) + _ready (:17-18) */
        _ready: function () {
            var n = this.node;
            this._title_label = n.find('Root/Content/DialogRoot/TitleLabel');
            this._content_label = n.find('Root/Content/DialogRoot/ContentLabel');
            this._action_btn = n.find('Root/Content/DialogRoot/ActionButton');
            this._anim = n.find('Root/AnimationPlayer');
            this.bind_press_release_scale(n.find('Root/Content/DialogRoot/CloseButton'));
        },
        /** :20-40 */
        on_show: function (params) {
            params = params || {};
            this._title_label.setText(tr(dget(params, 'title', this._title_label.getProp('text'))));
            this._content_label.setText(tr(dget(params, 'content', this._content_label.getProp('text'))));
            var ab = real(this._action_btn);
            ab.setProp('btn_text', String(dget(params, 'btn_text', ab.sobj ? ab.sobj.btn_text : '')));
            this._on_confirm = dget(params, 'on_confirm', null);
            this._on_close = dget(params, 'on_close', null);
            this._apply_action_btn_look(params);
        },
        /** :57-62 */
        _apply_action_btn_look: function (params) {
            var ab = real(this._action_btn);
            if (dhas(params, 'btn_bg_color')) {
                ab.setProp('bg_color', params.btn_bg_color);
                ab.setProp('shadow_color', params.btn_bg_color);
            }
            if (dhas(params, 'btn_icon')) ab.setProp('btn_icon', params.btn_icon);
        },
        /** :68-70 — await: phần đóng của GenericPopup (Mark -> hết) chạy xong MDUI mới ẩn trang. */
        on_hide: function (done) {
            var an = real(this._anim);
            onceFinished(an, done);
            an.anim().playSection('GenericPopup', 'Mark', '');
        },
        /** :72-75 — hide_ui không chờ: on_confirm chạy ngay khi hộp bắt đầu đóng. */
        _on_action_btn_pressed: function () {
            MDUI.hide(this._ui_name);
            if (typeof this._on_confirm === 'function') this._on_confirm();
        },
        /** :77-80 */
        _on_close_btn_pressed: function () {
            MDUI.hide(this._ui_name);
            if (typeof this._on_close === 'function') this._on_close();
        }
    });
    MDLayout.script('scripts/module/common/confirm_dialog.gd', ConfirmDialog);

    // ================================================================== ad_reward_restored_page.gd
    var AdRewardRestoredPage = MDUI.page({
        _init: function () {
            this._rewards = [];
            this._closing = false;
        },
        /** @onready (:12-15) + _ready (:26-27) */
        _ready: function () {
            var n = this.node;
            this._tool_group = n.find('Root/Content/DialogRoot/ToolGroup');
            this._reveal_slot = n.find('Root/Content/DialogRoot/ToolGroup/RevealBtn');
            this._hint_slot = n.find('Root/Content/DialogRoot/ToolGroup/HintBtn');
            this._anim = n.find('Root/AnimationPlayer');
            this.bind_press_release_scale(n.find('Root/Content/DialogRoot/CloseButton'));
        },
        /** :30-35 */
        on_show: function (params) {
            this._closing = false;
            this._rewards = dget(params, 'rewards', []);
            this._render_rewards(this._rewards);
            this.node.setVisibleG(true);
            real(this._anim).anim().playSection('GenericPopup', '', 'Mark');
        },
        /** :37-39 */
        on_hide: function () { this.node.setVisibleG(false); },
        get_dlg_name: function () { return REWARD_FAIL_DLG; },                 // :42-43
        /** :46-67 */
        _render_rewards: function (rewards) {
            var tg = real(this._tool_group);
            var order_lead = MDAB.prop_position.is_hint_first() ? this._hint_slot : this._reveal_slot;
            if (order_lead) tg.moveChild(real(order_lead), 0);
            var hint_cat_tex = MDAB.hint_cat.icon_texture();                    // control: null
            if (hint_cat_tex !== null) {
                var hint_tb = real(this._hint_slot).sobj;                       // _hint_slot as ToolButton
                if (hint_tb && typeof hint_tb.set_square_icon === 'function') hint_tb.set_square_icon(hint_cat_tex, 106.0, -7.0);
            }
            this._reveal_slot.setVisibleG(false);
            this._hint_slot.setVisibleG(false);
            for (var i = 0; i < rewards.length; i++) {
                var r = rewards[i];
                var slot = this._slot_for_kind(String(dget(r, 'kind', '')));
                if (slot === null) continue;
                slot.setVisibleG(true);
                var count = toInt(dget(r, 'count', 1));
                real(slot).sobj.label_text = 'x' + count;                      // "x%d" % count
            }
            tg.setProp('theme_override_constants/separation', _TOOL_SEPARATION_DOUBLE);
        },
        /** :69-73 */
        _slot_for_kind: function (kind) {
            if (kind === 'hint') return this._hint_slot;
            if (kind === 'locate') return this._reveal_slot;
            return null;
        },
        /** :76-105 — cộng quà, hiệu ứng nhận, chờ obtain_finished của ô đầu + 12 khung, đóng, phát collected. */
        _on_collect_btn_tag_pressed: function () {
            if (this._closing) return;
            this._closing = true;
            // Tracker: bỏ (track_btn_click(Btn.COLLECT), :80)
            var self = this, snapshot = deepCopy(this._rewards), items = [], i;
            for (i = 0; i < this._rewards.length; i++) {
                var r = this._rewards[i];
                var kind = String(dget(r, 'kind', ''));
                var count = toInt(dget(r, 'count', 0));
                if (kind === '' || count <= 0) continue;
                items.push(MDAward.make(kind, count));
            }
            if (items.length) MDAward.dispatch(items, MDAward.DisplayType.DIRECT, REWARD_FAIL_DLG);
            var slots = [this._reveal_slot, this._hint_slot].filter(isVis);    // thứ tự gốc (không theo move_child)
            for (i = 0; i < slots.length; i++) real(slots[i]).sobj.play_obtain();
            var finish = function () { self._play_dismiss(function () { self.node.emit('collected', snapshot); }); };
            if (!slots.length) { finish(); return; }
            var first = real(slots[0]);
            var h = function () {
                first.off('obtain_finished', h);
                // await process_frame x 12 (:101-102) = chuỗi MDUI.after(0). obtain_finished phát trong MDAnim.tick, trước
                // tickTimers cùng khung, nên lượt chờ đầu rơi luôn vào khung đó: thực tế 11 khung (ngắn hơn gốc 1 khung,
                // ~17 ms) — xem yêu cầu engine "nextFrame" trong báo cáo.
                var left = _OBTAIN_TO_DISMISS_DELAY_FRAMES;
                (function frame() {
                    if (left <= 0) { finish(); return; }
                    left--;
                    MDUI.after(0, frame);
                })();
            };
            first.on('obtain_finished', h);
        },
        /**
         * :107-109 — close() không chờ: closed phát ngay.
         * SỬA LỖI GỐC: gốc vẫn phát closed khi đang _closing. Bấm X trong lúc hiệu ứng Collect (quà đã cộng ở :92) thì
         * trang chủ nhận closed trước collected (home_page.gd:1389-1400): bỏ add_restored_today_count (quà đã phát không
         * tính vào hạn mức ngày) và hide_ui cắt ngang hiệu ứng. Đang đóng / đang nhận thì bỏ qua cú bấm X.
         */
        _on_close_btn_pressed: function () {
            if (this._closing) return;
            this.close();
            this.node.emit('closed');
        },
        /** :111-115 */
        close: function (done) {
            if (this._closing) { if (done) done(); return; }
            this._closing = true;
            this._play_dismiss(done);
        },
        /** :118-121 */
        _play_dismiss: function (done) {
            var self = this, an = real(this._anim);
            onceFinished(an, function () {
                self.node.setVisibleG(false);
                if (done) done();
            });
            an.anim().playSection('GenericPopup', 'Mark', '');
        }
    });
    MDLayout.script('scripts/module/result/view/ad_reward_restored_page.gd', AdRewardRestoredPage);

    return { ConfirmDialog: ConfirmDialog, AdRewardRestoredPage: AdRewardRestoredPage };
})();
