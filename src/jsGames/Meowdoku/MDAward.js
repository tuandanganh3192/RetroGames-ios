// FILE: src/jsGames/Meowdoku/MDAward.js
/**
 * MDAward — AwardManager (scripts/module/award/award_manager.gd) + AwardItem (model/award_item.gd) + AwardRender*
 * (render/*.gd). Thưởng đi qua hàng đợi in-flight của MDState trước rồi mới cộng (persist), nên tắt app giữa chừng thì
 * lần mở sau quét và cộng nốt (_sweep_in_flight_on_cold_start).
 *   make(kind, n) / make_frame(id[, n]) / apply_prop_position(items, hint_first) — AwardItem (item là dict to_dict()).
 *   dispatch(items, display_type, reason[, bonus_reason]) -> uid | -1 :24-55
 *   show_award(uid[, params]) · continue_when_award_end(uid, cb(uid)) · double_award(uid) :58-78
 *   on_app_start(): AwardManager._ready (mở game từ portal = mở app).
 * DIRECT cộng ngay (award_render_direct.gd). STREAK_GIFT / RANK_GIFT mở trang 'award' và cộng khi trang đóng
 * (setup_streak_gift / setup_rank_gift của award_page.gd). Khung avatar (FRAME) đi qua MDProfile.grant_frame nếu có.
 */
var MDAward = (function () {
    var DisplayType = { DIRECT: 0, STREAK_GIFT: 1, RANK_GIFT: 2 };
    var Category = { TOOL: 0, FRAME: 1 };                                       // award_item.gd:5
    var _renders = {};

    function log(s) { cc.log('MDAward ' + s); }
    function _int(v, dv) { v = Math.floor(Number(v)); return isFinite(v) ? v : dv; }
    function _get(o, k, dv) { return o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : dv; }

    // ------------------------------------------------------------------ AwardItem
    function make(kind, count) { return { kind: String(kind), frame_id: 0, count: _int(count, 0), category: Category.TOOL }; }
    function make_frame(frameId, count) {
        return { kind: '', frame_id: _int(frameId, 0), count: count === undefined ? 1 : _int(count, 0), category: Category.FRAME };
    }
    /** apply_prop_position (:33-53): hint / locate đứng đúng thứ tự (hint_first). */
    function apply_prop_position(items, hint_first) {
        var hi = -1, li = -1;
        for (var i = 0; i < items.length; i++) {
            var it = items[i];
            if (!it || _int(it.category, 0) !== Category.TOOL) continue;
            if (String(it.kind) === 'hint' && hi < 0) hi = i;
            else if (String(it.kind) === 'locate' && li < 0) li = i;
        }
        if (hi < 0 || li < 0) return;
        if (!(hint_first ? hi > li : li > hi)) return;
        var tmp = items[hi];
        items[hi] = items[li];
        items[li] = tmp;
    }
    /** _item_dict_valid (:118-123) = AwardItem.is_valid (:56-59). */
    function _item_dict_valid(it) {
        if (!it || typeof it !== 'object') return false;
        if (_int(_get(it, 'count', 0), 0) <= 0) return false;
        if (_int(_get(it, 'category', Category.TOOL), 0) === Category.FRAME) return _int(_get(it, 'frame_id', 0), 0) > 0;
        return String(_get(it, 'kind', '')) !== '';
    }

    // ------------------------------------------------------------------ AwardRender
    function Render(type) {
        this.type = type;
        this._db_award = {};
        this._ev = new MDUI.Emitter();
    }
    Render.prototype = {
        set_info: function (db) { this._db_award = db; this._on_set_info(); },
        show_award: function (params) { this._on_show_award(params || {}); },
        persistent_award: function () { _persist_award(this.get_uid()); },
        get_uid: function () { return _int(_get(this._db_award, 'uid', -1), -1); },
        get_items: function () { return _get(this._db_award, 'items', []); },
        double_award: function () { this._db_award.doubled = true; },
        _end: function () { this._ev.emit('award_end', this.get_uid()); },
        _on_set_info: function () {
            if (this.type === DisplayType.DIRECT) show_award(this.get_uid());     // award_render_direct.gd:5-6
        },
        _on_show_award: function (params) {
            var self = this, uid = this.get_uid();
            if (this.type === DisplayType.DIRECT) {                               // award_render_direct.gd:9-11
                this.persistent_award();
                this._end();
                return;
            }
            var page = MDUI.show('award');
            if (!page) { log('show_ui(AWARD) null, uid=' + uid); return; }
            var closed = function () { self.persistent_award(); self._end(); };
            if (this.type === DisplayType.STREAK_GIFT) {                          // award_render_streak_gift.gd:9-20
                if (typeof page.setup_streak_gift === 'function') page.setup_streak_gift(this.get_items(), uid, closed);
                else log('AwardPage thieu setup_streak_gift');
            } else {                                                               // award_render_rank_gift.gd:9-20
                if (typeof page.setup_rank_gift === 'function') page.setup_rank_gift(this.get_items(), uid, closed, params);
                else log('AwardPage thieu setup_rank_gift');
            }
        }
    };

    // ------------------------------------------------------------------ AwardManager
    function on_app_start() {
        _renders = {};
        var entries = MDState.get_in_flight_awards();                              // _sweep_in_flight_on_cold_start :16-19
        for (var i = 0; i < entries.length; i++) _persist_award(_int(_get(entries[i], 'uid', -1), -1));
    }
    function dispatch(items, display_type, reason, bonus_reason) {
        if (!items || !items.length) { log('dispatch: items rong'); return -1; }
        if (!reason) return -1;
        for (var i = 0; i < items.length; i++) {
            if (!_item_dict_valid(items[i])) { log('dispatch: item khong hop le ' + JSON.stringify(items[i])); return -1; }
        }
        var uid = MDState.next_uid();
        var entry = {
            uid: uid, items: items.slice(), display_type: display_type, reason: reason,
            bonus_reason: bonus_reason === undefined ? '' : bonus_reason
        };
        MDState.add_in_flight_award(entry);
        var r = _make_render(display_type);
        _renders[uid] = r;
        r.set_info(entry);
        return uid;
    }
    function show_award(uid, params) {
        if (!_renders[uid]) { log('show_award: uid=' + uid + ' khong co render'); return; }
        _renders[uid].show_award(params);
    }
    function continue_when_award_end(uid, cb) {
        if (!_renders[uid]) { log('continue_when_award_end: uid=' + uid + ' khong co render'); return; }
        _renders[uid]._ev.once('award_end', function (endUid) { cb(endUid); });
    }
    function double_award(uid) {
        if (!_renders[uid]) { log('double_award: uid=' + uid + ' khong co render'); return; }
        _renders[uid].double_award();
    }
    function _persist_award(uid) {                                                 // :81-107
        var entry = MDState.find_in_flight_award(uid);
        if (!entry || _get(entry, 'uid', null) === null) {
            log('_persist_award: uid=' + uid + ' khong trong hang doi');
            delete _renders[uid];
            return;
        }
        MDState.remove_in_flight_award(uid);
        var items = _get(entry, 'items', []), reason = String(_get(entry, 'reason', ''));
        var granted = 0, i;
        for (i = 0; i < items.length; i++) if (_apply_item(items[i], reason)) granted++;
        if (_get(entry, 'doubled', false)) {                                       // chỉ nhân đôi đạo cụ (:96-102)
            var bonus = String(_get(entry, 'bonus_reason', '')) || reason;
            for (i = 0; i < items.length; i++) {
                if (_int(_get(items[i], 'category', Category.TOOL), 0) !== Category.TOOL) continue;
                if (_apply_item(items[i], bonus)) granted++;
            }
        }
        if (!granted) log('_persist_award: uid=' + uid + ' khong cong duoc gi');
        delete _renders[uid];
    }
    function _apply_item(it, reason) {                                             // :110-115
        if (!_item_dict_valid(it)) { log('_apply_item: bo qua ' + JSON.stringify(it)); return false; }
        var count = _int(_get(it, 'count', 0), 0);
        if (_int(_get(it, 'category', Category.TOOL), 0) === Category.FRAME) {
            if (typeof MDProfile !== 'undefined' && typeof MDProfile.grant_frame === 'function') {
                return !!MDProfile.grant_frame(_int(_get(it, 'frame_id', 0), 0), count);
            }
            log('_apply_item: chua co MDProfile.grant_frame');
            return false;
        }
        var kind = String(_get(it, 'kind', ''));
        MDState.set_tool_count(kind, MDState.get_tool_count(kind) + count);
        return true;
    }
    function _make_render(type) {
        if (type !== DisplayType.DIRECT && type !== DisplayType.STREAK_GIFT && type !== DisplayType.RANK_GIFT) {
            log('_make_render: display_type ' + type + ' la, dung DIRECT');
            type = DisplayType.DIRECT;
        }
        return new Render(type);
    }

    return {
        DisplayType: DisplayType, Category: Category, make: make, make_frame: make_frame,
        apply_prop_position: apply_prop_position, dispatch: dispatch, show_award: show_award,
        continue_when_award_end: continue_when_award_end, double_award: double_award, on_app_start: on_app_start,
        _persist_award: _persist_award
    };
})();
