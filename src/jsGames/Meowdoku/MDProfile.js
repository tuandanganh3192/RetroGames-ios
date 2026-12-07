// FILE: src/jsGames/Meowdoku/MDProfile.js
/**
 * MDProfile — ProfileService gốc (autoload scripts/module/profile/profile_service.gd, Meowdoku 1.19.1): hồ sơ người chơi
 * (tên, avatar, khung avatar + số lần đạt khung, bậc khung #100 hạng nhất, trang phục mèo). Gọi đúng tên gốc:
 * ProfileService.m(...) -> MDProfile.m(...) (snake_case, cùng tham số / giá trị trả). Số dòng ghi cạnh code là của
 * profile_service.gd nếu không ghi tên file.
 * Kèm dữ liệu tĩnh của module (field của MDProfile): ProfileCatalog (model/profile_catalog.gd), CostumeCatalog
 * (model/costume_catalog.gd), ProfileNickname (core/profile_nickname.gd), AvatarFrame (model/avatar_frame.gd), PlayerInfo
 * (model/player_info.gd), ProfileData (model/profile_data.gd: defaults / to_dict / from_dict).
 *
 * ===== LƯU =====  khoá localStorage 'md_profile' = JSON ProfileData.to_dict() (thay ConfigFile user://profile.cfg
 *   [profile] data, :740-754); ghi NGAY mỗi lần _save(). JSON hỏng / không có -> cài mới. setStorage(ls) đổi kho
 *   (mặc định cc.sys.localStorage).
 * ===== VÒNG ĐỜI =====  autoload _ready (:42-48) chạy lười ở lời gọi công khai đầu tiên (hoặc load()): _ensure_loaded
 *   (_load + _ensure_initialized: thiếu avatar / khung / tên thì bốc ngẫu nhiên rồi lưu) + nối MDState 'all_data_reset'
 *   -> reset() (GameState.all_data_reset.connect(reset)). Lúc nạp file còn gắn MDRank.setHost({profile}) để MDRank đọc
 *   tên / avatar / khung / số lần hạng nhất / cờ bù bậc thật (rank_activity_manager đọc ProfileService).
 * ===== SIGNAL =====  on(sig, fn) / once / off / has / emit; dạng Godot: MDProfile.avatar_frame_changed.connect(fn) ...
 *   avatar_frame_changed() :25 · profile_saved() :30 · costume_changed() :36. MDUI.page connect_managed(MDProfile, 'x', fn).
 * ===== API (tên gốc) =====
 *   reset · get_nickname · set_nickname(s) · get_avatar_id · set_avatar_id(id) · get_frame_id · set_frame_id(id) ·
 *   get_frame_form · set_frame_form(form) · get_first_place_wins · get_max_unlocked_form · is_frame_tier_backfill_done ·
 *   mark_frame_tier_backfill_done · set_frame_red_dot · grant_frame(frame_id, times = 1) -> bool · is_frame_unlocked(id) ·
 *   get_frame_count(id) -> int (-1 = khung không đếm) · get_frame_info(id) -> {unlocked, count} · has_frame_red_dot ·
 *   clear_frame_red_dot · is_identity_default · notify_profile_saved · get_player_info() -> PlayerInfo ·
 *   get_avatar_ids · get_frame_ids · list_avatar_ids · get_frame_groups() -> [{group: 'leaderboard'|'classic', ids}] ·
 *   costume_now · is_costume_held(id) · costume_trial_remaining_sec(id) · get_costume_id · set_costume_id(id) -> bool ·
 *   clear_costume_equip · get_today_costume · has_unlocked_today_costume · unlock_today_costume -> bool ·
 *   has_costume_red_dot · clear_costume_red_dot · is_costume_tutorial_shown · mark_costume_tutorial_shown
 *   Phụ: load() · setStorage(ls) · setNow(fn ms) · setRandom(fn) · getState() (to_dict) · setState(dict | null) · SAVE_KEY.
 * Bỏ: đồng bộ đám mây (DataSyncRegistry / cloud_save_id / export_cloud_data / merge_cloud_data :345-458 — portal không có
 *   tài khoản), cheat_* (:205-213, :673-735).
 */
var MDProfile = (function () {
    var SAVE_KEY = 'md_profile';                        // SAVE_PATH "user://profile.cfg" (:17)
    var _MAX_NICKNAME_LEN = 12;                         // :18

    function _log(s) { if (typeof cc !== 'undefined' && cc.log) cc.log(s); }
    function _has(o, k) { return !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k); }
    function _get(o, k, dv) { return _has(o, k) ? o[k] : dv; }
    /** int(v) của GDScript: số -> cắt phần lẻ, chuỗi số -> số, bool -> 0 / 1; còn lại dv. */
    function _int(v, dv) {
        if (typeof v === 'number') return isFinite(v) ? (v < 0 ? Math.ceil(v) : Math.floor(v)) : dv;
        if (typeof v === 'boolean') return v ? 1 : 0;
        if (typeof v === 'string') { var n = parseInt(v, 10); return isNaN(n) ? 0 : n; }
        return dv;
    }
    function _bool(v, dv) { return v === undefined || v === null ? dv : !!v; }
    function _str(v) { return v === undefined || v === null ? '' : String(v); }
    function _copy(o) { return o === undefined || o === null ? o : JSON.parse(JSON.stringify(o)); }
    function _maxi(a, b) { return a > b ? a : b; }
    /** Mảng mã ký tự Unicode (String của Godot đếm theo code point; JS đếm UTF-16). */
    function _cps(s) {
        var out = [];
        for (var i = 0; i < s.length; i++) {
            var c = s.charCodeAt(i);
            if (c >= 0xD800 && c <= 0xDBFF && i + 1 < s.length) {
                var d = s.charCodeAt(i + 1);
                if (d >= 0xDC00 && d <= 0xDFFF) { out.push(s.substring(i, i + 2)); i++; continue; }
            }
            out.push(s.charAt(i));
        }
        return out;
    }
    /** String.strip_edges(): bỏ ký tự <= 32 (khoảng trắng / điều khiển ASCII) hai đầu. */
    function _strip_edges(s) {
        s = _str(s);
        var a = 0, b = s.length;
        while (a < b && s.charCodeAt(a) <= 32) a++;
        while (b > a && s.charCodeAt(b - 1) <= 32) b--;
        return s.substring(a, b);
    }

    // ------------------------------------------------------------------ giờ / ngẫu nhiên (tiêm được)
    var _nowMs = function () { return Date.now(); };
    var _rand = Math.random;
    function setNow(fn) { _nowMs = fn || function () { return Date.now(); }; }
    function setRandom(fn) { _rand = fn || Math.random; }
    /** RandomNumberGenerator.randi_range(a, b): nguyên đều trong [a, b]. */
    function _randi_range(a, b) { return Math.min(b, a + Math.floor(_rand() * (b - a + 1))); }

    // ================================================================== ProfileCatalog (model/profile_catalog.gd)
    var ProfileCatalog = {
        ACQUIRE_THRESHOLD: 100,                                 // :15
        AVATAR_IDS: [1, 2, 3, 4, 5, 6, 7, 8],                   // :18
        CLASSIC_FRAME_IDS: [1, 2, 3, 4, 5, 6, 7, 8],            // :21
        LEADERBOARD_FRAME_IDS: [100],                           // :24
        FIRST_PLACE_FRAME_ID: 100,                              // :27
        FIRST_FRAME_FORM_THRESHOLDS: [1, 5, 15, 30, 50],        // :31
        FIRST_FRAME_FORM_COUNT: 5,                              // :32
        is_valid_avatar: function (id) { return ProfileCatalog.AVATAR_IDS.indexOf(id) >= 0; },                  // :35-36
        is_valid_frame: function (id) {                                                                        // :40-41
            return ProfileCatalog.CLASSIC_FRAME_IDS.indexOf(id) >= 0 || ProfileCatalog.LEADERBOARD_FRAME_IDS.indexOf(id) >= 0;
        },
        is_default_owned_frame: function (id) { return id > 0 && id < ProfileCatalog.ACQUIRE_THRESHOLD; },      // :45-46
        is_counted_frame: function (id) { return id >= ProfileCatalog.ACQUIRE_THRESHOLD; },                    // :50-51
        default_frame_count: function (id) { return ProfileCatalog.is_counted_frame(id) ? 0 : -1; },           // :55-56
        is_valid_form: function (form) { return form >= 0 && form < ProfileCatalog.FIRST_FRAME_FORM_COUNT; },  // :60-61
        threshold_for_form: function (form) {                                                                  // :65-66
            return ProfileCatalog.is_valid_form(form) ? ProfileCatalog.FIRST_FRAME_FORM_THRESHOLDS[form] : 0;
        },
        form_for_wins: function (wins) {                                                                       // :70-75
            var best = -1;
            for (var i = 0; i < ProfileCatalog.FIRST_FRAME_FORM_COUNT; i++) {
                if (wins >= ProfileCatalog.FIRST_FRAME_FORM_THRESHOLDS[i]) best = i;
            }
            return best;
        },
        is_form_unlocked: function (form, wins) {                                                              // :79-80
            return ProfileCatalog.is_valid_form(form) && wins >= ProfileCatalog.FIRST_FRAME_FORM_THRESHOLDS[form];
        }
    };

    // ================================================================== CostumeCatalog (model/costume_catalog.gd)
    // Ngày = lịch ĐỊA PHƯƠNG của máy (Time.get_date_dict_from_system) tính bằng số ngày Julius kể từ 21/04/2026.
    var CostumeCatalog = {
        TRIAL_THRESHOLD: 2,                                     // :23
        DEFAULT_COSTUME_ID: 1,                                  // :26
        TRIAL_COSTUME_IDS: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],   // :32
        _INITIAL_SKIN_NAME: '0',                                // :40
        _DEFAULT_SKIN_NAME: 'default',                          // :43
        TRIAL_DURATION_SEC: 24 * 60 * 60,                       // :46
        DAY_ANCHOR_YEAR: 2026, DAY_ANCHOR_MONTH: 4, DAY_ANCHOR_DAY: 21,        // :51-53
        debug_day_override: -1,                                 // :58 (static var)
        // :102-117 chỉ số asset -> tên skin Spine
        _SPINE_SKIN_BY_ASSET_INDEX: { 1: '4', 2: '5', 3: '3', 4: '11', 5: '2', 6: '10', 7: '8', 8: '14', 9: '7', 10: '6',
            11: '1', 12: '9', 13: '12', 14: '13' },
        is_valid: function (id) {                                                                              // :62-63
            return id === CostumeCatalog.DEFAULT_COSTUME_ID || CostumeCatalog.TRIAL_COSTUME_IDS.indexOf(id) >= 0;
        },
        is_default_owned: function (id) { return id > 0 && id < CostumeCatalog.TRIAL_THRESHOLD; },            // :67-68
        is_trial: function (id) {                                                                              // :72-73
            return id >= CostumeCatalog.TRIAL_THRESHOLD && CostumeCatalog.TRIAL_COSTUME_IDS.indexOf(id) >= 0;
        },
        asset_index: function (id) { return id - 1; },                                                         // :83-84
        skin_for: function (id) {                                                                              // :132-137
            if (id === CostumeCatalog.DEFAULT_COSTUME_ID) return CostumeCatalog._INITIAL_SKIN_NAME;
            if (!CostumeCatalog.is_valid(id)) return CostumeCatalog._DEFAULT_SKIN_NAME;
            var s = CostumeCatalog._SPINE_SKIN_BY_ASSET_INDEX[CostumeCatalog.asset_index(id)];
            return s === undefined ? CostumeCatalog._DEFAULT_SKIN_NAME : String(s);
        },
        all_ids: function () { return [CostumeCatalog.DEFAULT_COSTUME_ID].concat(CostumeCatalog.TRIAL_COSTUME_IDS); },  // :141-144
        costume_for_day: function (day_offset) {                                                               // :153-159
            var n = CostumeCatalog.TRIAL_COSTUME_IDS.length;
            if (n <= 0) return CostumeCatalog.DEFAULT_COSTUME_ID;
            return CostumeCatalog.TRIAL_COSTUME_IDS[((day_offset % n) + n) % n];                                // posmod
        },
        costume_for_day_skipping: function (day_offset, held_ids) {                                            // :173-183
            var ids = CostumeCatalog.TRIAL_COSTUME_IDS, n = ids.length;
            if (n <= 0) return CostumeCatalog.DEFAULT_COSTUME_ID;
            var start = ((day_offset % n) + n) % n;
            for (var step = 0; step < n; step++) {
                var cand = ids[(start + step) % n];
                if (held_ids.indexOf(cand) < 0) return cand;
            }
            return ids[start];
        },
        today_day_offset: function () {                                                                        // :187-197
            if (CostumeCatalog.debug_day_override >= 0) return CostumeCatalog.debug_day_override;
            var dt = new Date(_nowMs());
            var today = CostumeCatalog._local_date_to_jdn(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
            var anchor = CostumeCatalog._local_date_to_jdn(CostumeCatalog.DAY_ANCHOR_YEAR, CostumeCatalog.DAY_ANCHOR_MONTH,
                CostumeCatalog.DAY_ANCHOR_DAY);
            return _maxi(0, today - anchor);
        },
        today_costume: function () { return CostumeCatalog.costume_for_day(CostumeCatalog.today_day_offset()); },  // :204-205
        _local_date_to_jdn: function (year, month, day) {                                                      // :212-219
            var a = Math.floor((14 - month) / 12);
            var y = year + 4800 - a, m = month + 12 * a - 3;
            return day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) +
                Math.floor(y / 400) - 32045;
        }
    };

    // ================================================================== ProfileNickname (core/profile_nickname.gd)
    var ProfileNickname = {
        _LENGTH: 6,                                             // :7
        _ALPHABET: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',     // :8
        random_default: function () {                                                                         // :12-16
            var s = '', A = ProfileNickname._ALPHABET;
            for (var i = 0; i < ProfileNickname._LENGTH; i++) s += A.charAt(_randi_range(0, A.length - 1));
            return s;
        }
    };

    // ================================================================== AvatarFrame / PlayerInfo (model/)
    /** AvatarFrame (avatar_frame.gd:9-27): {id, acquired_count (-1 = không đếm), form}. */
    var AvatarFrame = {
        make: function (id, acquired_count, form) {                                                           // :15-18
            return { id: id === undefined ? 0 : id, acquired_count: acquired_count === undefined ? -1 : acquired_count,
                form: form === undefined ? 0 : form };
        },
        to_dict: function (f) { return { id: f.id, acquired_count: f.acquired_count, form: f.form }; },       // :21-22
        from_dict: function (d) {                                                                              // :25-27
            return AvatarFrame.make(_int(_get(d, 'id', 0), 0), _int(_get(d, 'acquired_count', -1), -1), _int(_get(d, 'form', 0), 0));
        }
    };
    /** PlayerInfo (player_info.gd:15-49). frame = AvatarFrame. */
    function PlayerInfo() {
        this.nickname = '';
        this.avatar_id = 0;
        this.frame = AvatarFrame.make();
        this.player_id = '';
        this.level_index = 0;
        this.is_robot = false;
    }
    PlayerInfo.LOCAL_PLAYER_ID = 'self';                                                                   // :15
    PlayerInfo.prototype = {
        is_self: function () { return this.player_id === PlayerInfo.LOCAL_PLAYER_ID; },                      // :26-27
        to_dict: function () {                                                                                 // :30-38
            return { nickname: this.nickname, avatar_id: this.avatar_id, frame: AvatarFrame.to_dict(this.frame),
                player_id: this.player_id, level_index: this.level_index, is_robot: this.is_robot };
        }
    };
    PlayerInfo.prototype.constructor = PlayerInfo;
    PlayerInfo.from_dict = function (d) {                                                                    // :41-49
        var p = new PlayerInfo();
        p.nickname = _str(_get(d, 'nickname', ''));
        p.avatar_id = _int(_get(d, 'avatar_id', 0), 0);
        p.frame = AvatarFrame.from_dict(_get(d, 'frame', {}) || {});
        p.player_id = _str(_get(d, 'player_id', ''));
        p.level_index = _int(_get(d, 'level_index', 0), 0);
        p.is_robot = _bool(_get(d, 'is_robot', false), false);
        return p;
    };

    // ================================================================== ProfileData (model/profile_data.gd)
    // owned_frames: object id -> AvatarFrame (Dictionary gốc, khoá int).
    var ProfileData = {
        make: function () {                                                                                    // :7-53
            return { nickname: '', avatar_id: 0, frame_id: 0, owned_frames: {}, frame_red_dot: false, initialized: false,
                identity_customized: false, frame_form: 0, frame_tier_backfill_done: false, costume_id: 0,
                costume_trials: [], costume_unlock_day: -1, costume_unlock_id: 0, costume_red_dot: false,
                costume_tutorial_shown: false };
        },
        to_dict: function (p) {                                                                                // :56-76
            var frames = [];
            for (var k in p.owned_frames) if (_has(p.owned_frames, k)) frames.push(AvatarFrame.to_dict(p.owned_frames[k]));
            return { nickname: p.nickname, avatar_id: p.avatar_id, frame_id: p.frame_id, owned_frames: frames,
                frame_red_dot: p.frame_red_dot, initialized: p.initialized, identity_customized: p.identity_customized,
                frame_form: p.frame_form, frame_tier_backfill_done: p.frame_tier_backfill_done, costume_id: p.costume_id,
                costume_trials: _copy(p.costume_trials), costume_unlock_day: p.costume_unlock_day,
                costume_unlock_id: p.costume_unlock_id, costume_red_dot: p.costume_red_dot,
                costume_tutorial_shown: p.costume_tutorial_shown };
        },
        from_dict: function (d) {                                                                              // :79-107
            var p = ProfileData.make(), i;
            p.nickname = _str(_get(d, 'nickname', ''));
            p.avatar_id = _int(_get(d, 'avatar_id', 0), 0);
            p.frame_id = _int(_get(d, 'frame_id', 0), 0);
            var frames = _get(d, 'owned_frames', []);
            if (frames && typeof frames.length === 'number') {
                for (i = 0; i < frames.length; i++) {
                    if (!frames[i] || typeof frames[i] !== 'object') continue;
                    var f = AvatarFrame.from_dict(frames[i]);
                    if (f.id !== 0) p.owned_frames[f.id] = f;                                                  // :87-88
                }
            }
            p.frame_red_dot = _bool(_get(d, 'frame_red_dot', false), false);
            p.initialized = _bool(_get(d, 'initialized', false), false);
            p.identity_customized = _bool(_get(d, 'identity_customized', false), false);
            p.frame_form = _int(_get(d, 'frame_form', 0), 0);
            p.frame_tier_backfill_done = _bool(_get(d, 'frame_tier_backfill_done', false), false);
            p.costume_id = _int(_get(d, 'costume_id', 0), 0);
            var trials = _get(d, 'costume_trials', []);
            if (trials && typeof trials.length === 'number') {                                                 // :96-102
                for (i = 0; i < trials.length; i++) {
                    var raw = trials[i];
                    if (!raw || typeof raw !== 'object' || typeof raw.length === 'number') continue;
                    var cid = _int(_get(raw, 'id', 0), 0), exp_at = _int(_get(raw, 'expire', 0), 0);
                    if (cid > 0 && exp_at > 0) p.costume_trials.push({ id: cid, expire: exp_at });
                }
            }
            p.costume_unlock_day = _int(_get(d, 'costume_unlock_day', -1), -1);
            p.costume_unlock_id = _int(_get(d, 'costume_unlock_id', 0), 0);
            p.costume_red_dot = _bool(_get(d, 'costume_red_dot', false), false);
            p.costume_tutorial_shown = _bool(_get(d, 'costume_tutorial_shown', false), false);
            return p;
        }
    };

    // ------------------------------------------------------------------ signal (như MDState)
    function LocalEmitter() { this._h = {}; }                                      // = MDUI.Emitter
    LocalEmitter.prototype = {
        on: function (sig, fn) { (this._h[sig] || (this._h[sig] = [])).push({ fn: fn, once: false }); return this; },
        once: function (sig, fn) { (this._h[sig] || (this._h[sig] = [])).push({ fn: fn, once: true }); return this; },
        off: function (sig, fn) {
            var h = this._h[sig];
            if (!h) return;
            for (var i = h.length - 1; i >= 0; i--) if (h[i].fn === fn) h.splice(i, 1);
        },
        has: function (sig, fn) {
            var h = this._h[sig];
            if (!h) return false;
            for (var i = 0; i < h.length; i++) if (!fn || h[i].fn === fn) return true;
            return false;
        },
        emit: function (sig) {
            var h = this._h[sig];
            if (!h || !h.length) return;
            var args = Array.prototype.slice.call(arguments, 1), list = h.slice();
            for (var i = 0; i < list.length; i++) {
                if (list[i].once) { var k = h.indexOf(list[i]); if (k >= 0) h.splice(k, 1); }
                try { list[i].fn.apply(null, args); } catch (e) { _log('MDProfile signal ' + sig + ': ' + e + '\n' + (e && e.stack)); }
            }
        }
    };
    var _emitter = null;
    function _em() {
        if (!_emitter) _emitter = typeof MDUI !== 'undefined' && MDUI && MDUI.Emitter ? new MDUI.Emitter() : new LocalEmitter();
        return _emitter;
    }
    function on(sig, fn) { _em().on(sig, fn); }
    function once(sig, fn) { _em().once(sig, fn); }
    function off(sig, fn) { _em().off(sig, fn); }
    function has(sig, fn) { return _em().has(sig, fn); }
    function emit() { var e = _em(); e.emit.apply(e, arguments); }
    function _signal(name) {                                                       // cú pháp Godot: ProfileService.x.connect(fn)
        return {
            connect: function (fn) { if (!_em().has(name, fn)) _em().on(name, fn); },
            disconnect: function (fn) { _em().off(name, fn); },
            is_connected: function (fn) { return _em().has(name, fn); },
            emit: function () { var e = _em(); e.emit.apply(e, [name].concat(Array.prototype.slice.call(arguments))); }
        };
    }

    // ------------------------------------------------------------------ kho
    var _ls = null;
    function setStorage(ls) { _ls = ls || null; }
    function _storage() {
        if (_ls) return _ls;
        return typeof cc !== 'undefined' && cc.sys && cc.sys.localStorage ? cc.sys.localStorage : null;
    }
    /** _save (:740-743): ConfigFile [profile] data = to_dict(). */
    function _save() {
        var ls = _storage();
        if (!ls) return;
        try { ls.setItem(SAVE_KEY, JSON.stringify(ProfileData.to_dict(_data))); } catch (e) { _log('MDProfile save: ' + e); }
    }
    /** _load (:746-754): không có / rỗng / hỏng -> giữ dữ liệu mặc định. */
    function _load() {
        var ls = _storage(), raw = null, d = null;
        if (!ls) return;
        try { raw = ls.getItem(SAVE_KEY); } catch (e) { return; }
        if (raw === null || raw === undefined || raw === '') return;
        try { d = JSON.parse(raw); } catch (e2) { _log('MDProfile: md_profile hong, dung mac dinh (' + e2 + ')'); return; }
        if (!d || typeof d !== 'object' || typeof d.length === 'number' || !Object.keys(d).length) return;
        _data = ProfileData.from_dict(d);
        _clamp_frame_form();
    }

    // ------------------------------------------------------------------ trạng thái
    var _data = ProfileData.make();                     // :38
    var _loaded = false;                                // :39
    var _resetHooked = false;
    /** _ready (:42-48): nạp + GameState.all_data_reset.connect(reset) (DataSyncRegistry: bỏ). */
    function _boot() {
        _hookReset();
        _ensure_loaded();
    }
    function _hookReset() {
        if (_resetHooked || typeof MDState === 'undefined' || !MDState || typeof MDState.on !== 'function') return;
        _resetHooked = true;
        MDState.on('all_data_reset', function () { reset(); });
    }
    /** :54-59 */
    function _ensure_loaded() {
        if (_loaded) return;
        _loaded = true;
        _load();
        _ensure_initialized();
    }
    /** :64-66 (_loaded = true: reset trước lần nạp đầu thì dữ liệu cũ trên đĩa đã bị thay, không nạp lại) */
    function reset() {
        _data = ProfileData.make();
        _loaded = true;
        _ensure_initialized();
    }
    /** :313-337 — thứ tự bốc ngẫu nhiên giữ như gốc: avatar, khung, tên. */
    function _ensure_initialized() {
        var dirty = false, i, C = ProfileCatalog;
        for (i = 0; i < C.CLASSIC_FRAME_IDS.length; i++) {
            var cid = C.CLASSIC_FRAME_IDS[i];
            if (!_has(_data.owned_frames, cid)) {
                _data.owned_frames[cid] = AvatarFrame.make(cid, C.default_frame_count(cid));
                dirty = true;
            }
        }
        if (!C.is_valid_avatar(_data.avatar_id)) {
            _data.avatar_id = C.AVATAR_IDS[_randi_range(0, C.AVATAR_IDS.length - 1)];
            dirty = true;
        }
        if (!_is_frame_unlocked(_data.frame_id)) {
            _data.frame_id = C.CLASSIC_FRAME_IDS[_randi_range(0, C.CLASSIC_FRAME_IDS.length - 1)];
            dirty = true;
        }
        if (_strip_edges(_data.nickname) === '') {
            _data.nickname = ProfileNickname.random_default();
            dirty = true;
        }
        if (!_data.initialized) {
            _data.initialized = true;
            dirty = true;
        }
        if (dirty) _save();
    }
    /** :768-775 — bậc khung không khớp số lần hạng nhất (dữ liệu bẩn) -> kẹp về bậc cao nhất đã mở. */
    function _clamp_frame_form() {
        var wins = _maxi(0, _frame_count(ProfileCatalog.FIRST_PLACE_FRAME_ID));
        if (ProfileCatalog.is_form_unlocked(_data.frame_form, wins)) return;
        var clamped = _maxi(0, ProfileCatalog.form_for_wins(wins));
        _log('MDProfile: frame_form=' + _data.frame_form + ' wins=' + wins + ' mismatch, clamp to ' + clamped);
        _data.frame_form = clamped;
    }

    // ------------------------------------------------------------------ hồ sơ (:71-305)
    function get_nickname() { return _data.nickname; }                                                    // :71-72
    function set_nickname(new_name) {                                                                     // :76-87
        var n = _strip_edges(new_name);
        if (n === '') return;
        var cps = _cps(n);
        if (cps.length > _MAX_NICKNAME_LEN) n = cps.slice(0, _MAX_NICKNAME_LEN).join('');
        if (n === _data.nickname) return;
        _data.nickname = n;
        _data.identity_customized = true;
        _save();
        emit('avatar_frame_changed');
    }
    function get_avatar_id() { return _data.avatar_id; }                                                  // :90-91
    function set_avatar_id(id) {                                                                          // :95-103
        if (!ProfileCatalog.is_valid_avatar(id)) return;
        if (id === _data.avatar_id) return;
        _data.avatar_id = id;
        _data.identity_customized = true;
        _save();
        emit('avatar_frame_changed');
    }
    function get_frame_id() { return _data.frame_id; }                                                    // :106-107
    function set_frame_id(id) {                                                                           // :111-121
        if (!ProfileCatalog.is_valid_frame(id)) return;
        if (!_is_frame_unlocked(id)) return;
        if (id === _data.frame_id) return;
        _data.frame_id = id;
        _data.identity_customized = true;
        _save();
        emit('avatar_frame_changed');
    }
    function get_frame_form() { return _data.frame_form; }                                                // :127-129
    function set_frame_form(form) {                                                                       // :133-142
        if (!ProfileCatalog.is_form_unlocked(form, get_first_place_wins())) return;
        if (_data.frame_form === form) return;
        _data.frame_form = form;
        _data.identity_customized = true;
        _save();
        emit('avatar_frame_changed');
    }
    function get_first_place_wins() { return _maxi(0, _frame_count(ProfileCatalog.FIRST_PLACE_FRAME_ID)); }   // :146-147
    function get_max_unlocked_form() { return ProfileCatalog.form_for_wins(get_first_place_wins()); }      // :151-152
    function is_frame_tier_backfill_done() { return _data.frame_tier_backfill_done; }                    // :155-157
    function mark_frame_tier_backfill_done() {                                                            // :160-165
        if (_data.frame_tier_backfill_done) return;
        _data.frame_tier_backfill_done = true;
        _save();
    }
    function set_frame_red_dot() {                                                                        // :169-175
        if (_data.frame_red_dot) return;
        _data.frame_red_dot = true;
        _save();
        emit('avatar_frame_changed');
    }
    /** :183-199 — cộng `times` lần đạt khung; chấm đỏ khi số lần vừa từ < 1 lên >= 1. */
    function grant_frame(frame_id, times) {
        if (times === undefined) times = 1;
        if (!ProfileCatalog.is_valid_frame(frame_id) || times <= 0) return false;
        var f = _data.owned_frames[frame_id];
        if (!f) {
            f = AvatarFrame.make(frame_id, ProfileCatalog.default_frame_count(frame_id));
            _data.owned_frames[frame_id] = f;
        }
        var before = f.acquired_count;
        f.acquired_count = _maxi(f.acquired_count, 0) + times;
        if (before < 1 && f.acquired_count >= 1) _data.frame_red_dot = true;
        _save();
        emit('avatar_frame_changed');
        return true;
    }
    function _is_frame_unlocked(frame_id) { return _has(_data.owned_frames, frame_id); }                  // :217-218
    function _frame_count(frame_id) {                                                                     // :222-224
        var f = _data.owned_frames[frame_id];
        return f && _has(_data.owned_frames, frame_id) ? f.acquired_count : ProfileCatalog.default_frame_count(frame_id);
    }
    function get_frame_info(frame_id) {                                                                   // :231-232
        return { unlocked: _is_frame_unlocked(frame_id), count: _frame_count(frame_id) };
    }
    function has_frame_red_dot() { return _data.frame_red_dot; }                                          // :237-238
    function clear_frame_red_dot() {                                                                      // :242-247
        if (!_data.frame_red_dot) return;
        _data.frame_red_dot = false;
        _save();
        emit('avatar_frame_changed');
    }
    function is_identity_default() { return !_data.identity_customized; }                                // :254-256
    function notify_profile_saved() { emit('profile_saved'); }                                            // :261-262
    function get_player_info() {                                                                          // :269-277
        var info = new PlayerInfo();
        info.nickname = _data.nickname;
        info.avatar_id = _data.avatar_id;
        info.frame = AvatarFrame.make(_data.frame_id, _frame_count(_data.frame_id), get_frame_form());
        info.player_id = PlayerInfo.LOCAL_PLAYER_ID;
        info.is_robot = false;
        return info;
    }
    function get_avatar_ids() { return ProfileCatalog.AVATAR_IDS.slice(); }                               // :283-284
    function get_frame_ids() { return ProfileCatalog.CLASSIC_FRAME_IDS.slice(); }                         // :288-289
    function list_avatar_ids() { return ProfileCatalog.AVATAR_IDS.slice(); }                              // :295-296
    function get_frame_groups() {                                                                         // :301-305
        return [{ group: 'leaderboard', ids: ProfileCatalog.LEADERBOARD_FRAME_IDS.slice() },
            { group: 'classic', ids: ProfileCatalog.CLASSIC_FRAME_IDS.slice() }];
    }

    // ------------------------------------------------------------------ trang phục (:474-669; control dc_costume=0 chỉ đọc)
    function costume_now() { return Math.floor(_nowMs() / 1000); }                                       // :474-475
    function _prune_expired_trials() {                                                                    // :480-489
        var now = costume_now(), kept = [];
        for (var i = 0; i < _data.costume_trials.length; i++) {
            if (_int(_get(_data.costume_trials[i], 'expire', 0), 0) > now) kept.push(_data.costume_trials[i]);
        }
        if (kept.length === _data.costume_trials.length) return false;
        _data.costume_trials = kept;
        return true;
    }
    function _refresh_costume_state() {                                                                   // :493-501
        var before_equipped = _data.costume_id;
        var pruned = _prune_expired_trials();
        if (_data.costume_id !== 0 && !_is_costume_held(_data.costume_id)) _data.costume_id = CostumeCatalog.DEFAULT_COSTUME_ID;
        if (pruned || before_equipped !== _data.costume_id) {
            _save();
            emit('costume_changed');
        }
    }
    function _is_costume_held(id) {                                                                       // :505-513
        if (CostumeCatalog.is_default_owned(id)) return true;
        var now = costume_now();
        for (var i = 0; i < _data.costume_trials.length; i++) {
            var e = _data.costume_trials[i];
            if (_int(_get(e, 'id', 0), 0) === id && _int(_get(e, 'expire', 0), 0) > now) return true;
        }
        return false;
    }
    function is_costume_held(id) { _refresh_costume_state(); return _is_costume_held(id); }               // :517-520
    function costume_trial_remaining_sec(id) {                                                            // :524-532
        _refresh_costume_state();
        var now = costume_now();
        for (var i = 0; i < _data.costume_trials.length; i++) {
            var e = _data.costume_trials[i];
            if (_int(_get(e, 'id', 0), 0) === id) return _maxi(0, _int(_get(e, 'expire', 0), 0) - now);
        }
        return 0;
    }
    function get_costume_id() {                                                                           // :536-541
        _refresh_costume_state();
        if (_data.costume_id !== 0 && _is_costume_held(_data.costume_id)) return _data.costume_id;
        return CostumeCatalog.DEFAULT_COSTUME_ID;
    }
    function set_costume_id(id) {                                                                         // :545-555
        _refresh_costume_state();
        if (!CostumeCatalog.is_valid(id) || !_is_costume_held(id)) return false;
        if (_data.costume_id === id) return true;
        _data.costume_id = id;
        _save();
        emit('costume_changed');
        return true;
    }
    function clear_costume_equip() {                                                                      // :560-566
        if (get_costume_id() === CostumeCatalog.DEFAULT_COSTUME_ID) return;
        _data.costume_id = CostumeCatalog.DEFAULT_COSTUME_ID;
        _save();
        emit('costume_changed');
    }
    function get_today_costume() {                                                                        // :580-586
        _refresh_costume_state();
        if (has_unlocked_today_costume() && CostumeCatalog.is_trial(_data.costume_unlock_id)) return _data.costume_unlock_id;
        return CostumeCatalog.costume_for_day_skipping(CostumeCatalog.today_day_offset(), _held_costume_ids());
    }
    function _held_costume_ids() {                                                                        // :590-596
        var held = [], all = CostumeCatalog.all_ids();
        for (var i = 0; i < all.length; i++) if (_is_costume_held(all[i])) held.push(all[i]);
        return held;
    }
    function has_unlocked_today_costume() { return _data.costume_unlock_day === CostumeCatalog.today_day_offset(); }   // :601-603
    function unlock_today_costume() {                                                                     // :609-638
        _refresh_costume_state();
        if (has_unlocked_today_costume()) return false;
        var day = CostumeCatalog.today_day_offset();
        var id = CostumeCatalog.costume_for_day_skipping(day, _held_costume_ids());
        if (!CostumeCatalog.is_trial(id)) return false;
        var expire_at = costume_now() + CostumeCatalog.TRIAL_DURATION_SEC, found = false;
        for (var i = 0; i < _data.costume_trials.length; i++) {
            var e = _data.costume_trials[i];
            if (_int(_get(e, 'id', 0), 0) === id) {
                e.expire = _maxi(_int(_get(e, 'expire', 0), 0), expire_at);
                found = true;
                break;
            }
        }
        if (!found) _data.costume_trials.push({ id: id, expire: expire_at });
        _data.costume_unlock_day = day;
        _data.costume_unlock_id = id;
        _data.costume_red_dot = true;
        _save();
        emit('costume_changed');
        return true;
    }
    function has_costume_red_dot() { return _data.costume_red_dot; }                                      // :642-644
    function clear_costume_red_dot() {                                                                    // :647-653
        if (!_data.costume_red_dot) return;
        _data.costume_red_dot = false;
        _save();
        emit('costume_changed');
    }
    function is_costume_tutorial_shown() { return _data.costume_tutorial_shown; }                        // :659-661
    function mark_costume_tutorial_shown() {                                                              // :664-669
        if (_data.costume_tutorial_shown) return;
        _data.costume_tutorial_shown = true;
        _save();
    }

    // ------------------------------------------------------------------ phụ (test / chẩn đoán)
    function getState() { _boot(); return ProfileData.to_dict(_data); }
    /** Ghi đè dữ liệu (null = cài mới) như vừa _load từ đĩa: kẹp bậc khung, bổ sung phần thiếu, lưu. */
    function setState(d) {
        _hookReset();
        _loaded = true;
        _data = d && typeof d === 'object' ? ProfileData.from_dict(d) : ProfileData.make();
        _clamp_frame_form();
        _ensure_initialized();
        _save();
    }
    /** Nạp lại từ kho (mở app lần nữa). */
    function load() { _loaded = false; _data = ProfileData.make(); _boot(); }

    /** Bọc hàm công khai: chạy _ready lười trước (autoload gốc đã nạp lúc khởi động). */
    function G(fn) { return function () { _boot(); return fn.apply(null, arguments); }; }

    var api = {
        SAVE_KEY: SAVE_KEY,
        ProfileCatalog: ProfileCatalog, CostumeCatalog: CostumeCatalog, ProfileNickname: ProfileNickname,
        AvatarFrame: AvatarFrame, PlayerInfo: PlayerInfo, ProfileData: ProfileData,
        setNow: setNow, setRandom: setRandom, setStorage: setStorage, load: load, getState: getState, setState: setState,
        on: on, once: once, off: off, has: has, emit: emit,
        avatar_frame_changed: _signal('avatar_frame_changed'),
        profile_saved: _signal('profile_saved'),
        costume_changed: _signal('costume_changed'),
        reset: G(reset),
        get_nickname: G(get_nickname), set_nickname: G(set_nickname),
        get_avatar_id: G(get_avatar_id), set_avatar_id: G(set_avatar_id),
        get_frame_id: G(get_frame_id), set_frame_id: G(set_frame_id),
        get_frame_form: G(get_frame_form), set_frame_form: G(set_frame_form),
        get_first_place_wins: G(get_first_place_wins), get_max_unlocked_form: G(get_max_unlocked_form),
        is_frame_tier_backfill_done: G(is_frame_tier_backfill_done),
        mark_frame_tier_backfill_done: G(mark_frame_tier_backfill_done),
        set_frame_red_dot: G(set_frame_red_dot), grant_frame: G(grant_frame),
        is_frame_unlocked: G(_is_frame_unlocked), get_frame_count: G(_frame_count), get_frame_info: G(get_frame_info),
        has_frame_red_dot: G(has_frame_red_dot), clear_frame_red_dot: G(clear_frame_red_dot),
        is_identity_default: G(is_identity_default), notify_profile_saved: G(notify_profile_saved),
        get_player_info: G(get_player_info),
        get_avatar_ids: G(get_avatar_ids), get_frame_ids: G(get_frame_ids), list_avatar_ids: G(list_avatar_ids),
        get_frame_groups: G(get_frame_groups),
        costume_now: G(costume_now), is_costume_held: G(is_costume_held),
        costume_trial_remaining_sec: G(costume_trial_remaining_sec),
        get_costume_id: G(get_costume_id), set_costume_id: G(set_costume_id), clear_costume_equip: G(clear_costume_equip),
        get_today_costume: G(get_today_costume), has_unlocked_today_costume: G(has_unlocked_today_costume),
        unlock_today_costume: G(unlock_today_costume),
        has_costume_red_dot: G(has_costume_red_dot), clear_costume_red_dot: G(clear_costume_red_dot),
        is_costume_tutorial_shown: G(is_costume_tutorial_shown), mark_costume_tutorial_shown: G(mark_costume_tutorial_shown)
    };

    // autoload gốc nối all_data_reset ngay lúc khởi động: nối sớm để reset_all trước lần đọc hồ sơ đầu vẫn xoá md_profile
    _hookReset();
    // RankActivityManager đọc ProfileService (tên / avatar / khung / số lần hạng nhất / cờ bù bậc): MDRank lấy qua host
    if (typeof MDRank !== 'undefined' && MDRank && typeof MDRank.setHost === 'function') {
        MDRank.setHost({
            profile: function () {
                return { nickname: api.get_nickname(), avatar_id: api.get_avatar_id(), frame_id: api.get_frame_id(),
                    frame_form: api.get_frame_form(), first_place_wins: api.get_first_place_wins(),
                    frame_tier_backfill_done: api.is_frame_tier_backfill_done() };
            }
        });
    }
    return api;
})();
