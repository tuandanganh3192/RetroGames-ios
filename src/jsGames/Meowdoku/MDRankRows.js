// FILE: src/jsGames/Meowdoku/MDRankRows.js
/**
 * MDRankRows — hàng danh sách + đạn chữ của hoạt động Bảng xếp hạng (Meowdoku 1.19.1). Script gốc gắn qua MDLayout.script,
 * tên phương thức / biến giữ như GDScript (số dòng cạnh code = file gốc tương ứng):
 *   rank_activity/view/rank_cell.gd    RankCell (extends UIChildWindow -> MDUI.page) — scene rank_cell: một hàng (nền
 *       thường / mình, huy chương top 3, avatar, tên + nhãn online, số cá, tim, rương). Hiệu ứng đổi hạng của trang đổi
 *       hạng v2 dựng lười: rank_cell_particles (Particles dưới Root), rank_change_collection (cá bay), effect_score_burst.
 *   rank_activity/view/rank_bullet.gd  RankBullet (Control) — scene rank_bullet: đạn chữ "X just liked you <tim>" chạy
 *       ngang (trang đổi hạng v2 _spawn_barrage; bullets_area.gd của trang chơi chỉ khi barrage_func != 0 — control 0).
 *
 * Hợp đồng (người gọi: MDRankPages RankActivityPage / RankListViewImpl, trang đổi hạng v2):
 *   cell = page.create_child('rank_cell', {}) -> đối tượng RankCell (cell.node = node gốc). Phương thức gốc:
 *     set_entry(rank, is_self, display_name, fish_count), set_online(show, is_online, idle_sec, is_self = false),
 *     set_like_display(shown, heart_count = 0, filled = false, target_id = '', animate = false),
 *     set_self_shadow(shown, flip_v = false), set_score(n), set_rank_number(rank), apply_score_icon(),
 *     get_fish_icon_global() -> [x, y] canvas Godot (y xuống), set_fish_icon_above_z(z), emit_fish_collect_burst(),
 *     set_show_chest(b), get_avatar_cell() -> NODE avatar_cell (như gốc trả Control), set_player(info),
 *     play_intro(anim), show_static(), play_rise_idle(), play_arrow(fade_dur = 0.5), hide_arrow(), set_effect_z(z),
 *     snap_idle(), snap_rise_down_start(), finish_collection_now(), set_collection_visual().
 *   await -> callback (tham số cuối done, có thể bỏ): play_lift(done), play_drop(done), play_intro_and_wait(anim, done),
 *     play_count(done), await_collection_finished(done) — done gọi ở animation_finished kế tiếp của player như await gốc
 *     (ô bị huỷ giữa chừng thì không gọi, như coroutine gốc treo).
 *   Signal: 'like_heart_pressed'(robot_id) phát trên NODE ô (cell.node.on('like_heart_pressed', fn)).
 *   Tĩnh: MDRankRows.collect_fish_texture() / RankCell.collect_fish_texture() -> đường dẫn ảnh (không "res://"), dùng
 *     MDLayout.texRes(node, path).
 *   bullet = MDLayout.instance('rank_bullet', khu_dan).sobj -> set_barrage({key, args, append_heart = true, named_args,
 *     inline_icons}), start_moving([x, y], end_x, duration = 8), stop_motion(); tĩnh RankBullet.format_barrage_text(
 *     template, barrage) -> {rich_text, visible_text, icon_width, right_padding}, RankBullet._inline_icon_bbcode(v).
 * Ngoài: MDRankCells (RankHeart / OnlineTag / TreasureBox — script con của scene, sobjOf / real / relayout), avatar_cell
 *   (MDProfilePage.AvatarCell, gọi qua sobj: apply_player_info), MDUI (page / animPlay / after), MDAnim, MDTween, MDLayout
 *   (instance / texRes / texSize / globalPos / stageScale / Node / runReady), MDSound.play (RANK_RISE_UP / RANK_RISE_DOWN /
 *   RANK_SCORE_COUNT), MDHaptic.play_at('RANK_CELL_FLY'), MDData.tr / fmt, MDText.width, jsb.fileUtils.isFileExist
 *   (ResourceLoader.exists).
 * Khác gốc (ghi rõ):
 *   - AnimUtil.play chạy RESET trước; RESET có track Root/Particles/... mà Particles chỉ có sau _ensure_particles. Godot bỏ
 *     qua track không thấy node; MDAnim log + nhớ đích null -> trước khi có Particles, player của ô dùng bản animation bỏ
 *     các track đó (_mask_particle_tracks), _ensure_particles trả bản gốc + xoá cache đích.
 *   - visibility_changed của Godot lan xuống con khi cha ẩn; MDLayout chỉ phát trên chính node: _on_shadow_visibility_
 *     changed chạy khi chính ô ẩn / hiện (destroy_child -> _do_hide ẩn ô vẫn tới). Trang ẩn mà ô không ẩn thì bóng giữ.
 *   - Đo chữ (font.get_string_size) bằng MDText.width — cùng bảng advance phần vẽ dùng (FreeType cocos không kerning).
 * Bỏ: Tracker (không có), push_error chỉ còn log.
 */
var MDRankRows = (function () {
    var RC = typeof MDRankCells !== 'undefined' ? MDRankCells : null;

    // ------------------------------------------------------------------ tiện ích
    var _logged = {};
    function logOnce(s) { if (_logged[s]) return; _logged[s] = true; cc.log('MDRankRows ' + s); }
    function num(v, dv) { return typeof v === 'number' && !isNaN(v) ? v : dv; }
    function int(v) { v = +v || 0; return v < 0 ? Math.ceil(v) : Math.floor(v); }
    function real(n) { return n && n.lazy ? n.need() : n; }
    function live(n) { return n && n.lazy ? (n.real || null) : (n || null); }
    /** is_instance_valid (chỗ giữ lười chưa dựng vẫn hợp lệ). */
    function valid(n) { if (!n) return false; if (n.lazy) n = n.real || n; return !n._gdead; }
    function sobjOf(n) { n = real(n); return n && !n._gdead ? (n.sobj || null) : null; }
    function relayout(n) {
        if (RC && RC.relayout) { RC.relayout(n); return; }
        var r = live(n);
        if (!r || r._gdead) return;
        if (r.gParent && r.gParent.isContainer) return;
        if (r.isControl && !r.isLayer) r._anchorLayout();
        r.layoutTree();
    }
    /** queue_free (nhả AnimationPlayer khỏi MDAnim trước). */
    function freeNode(n) {
        n = live(n);
        if (!n || n._gdead) return;
        if (typeof MDAnim !== 'undefined' && MDAnim.release) MDAnim.release(n);
        n.free();
    }
    function sound(k) { if (typeof MDSound !== 'undefined' && MDSound.play) MDSound.play(k); }
    function haptic(pos) { if (typeof MDHaptic !== 'undefined' && MDHaptic.play_at) MDHaptic.play_at(pos); }
    /** AnimationPlayer của node (dựng chỗ giữ lười). */
    function playerOf(an) { an = real(an); return an && !an._gdead ? an.anim() : null; }
    /** Dictionary.get(k, mặc định). */
    function get(d, k, dv) { return d && typeof d === 'object' && d.hasOwnProperty(k) && d[k] !== undefined ? d[k] : dv; }
    /** String.replace của GDScript: thay MỌI chỗ. */
    function replaceAll(s, a, b) { return a ? String(s).split(a).join(b) : String(s); }
    /** await <player>.animation_finished: chạy fn một lần ở lần phát kế tiếp (tên nào cũng được, như await gốc). */
    function onceFinished(apNode, fn) {
        var ap = real(apNode);
        if (!ap || ap._gdead) return;
        var h = function () {
            ap.off('animation_finished', h);
            if (fn) fn();
        };
        ap.on('animation_finished', h);
    }

    // ================================================================== RankCell (rank_cell.gd)
    var AVATAR_CELL = 'avatar_cell';                                            // :19
    var AVATAR_SCALE = 160.0 / 185.0;                                           // :22
    var COLOR_NORMAL = [0.5769231, 0.3522559, 0.3522559, 1];                    // :25
    var COLOR_SELF = [0.77403843, 0.36206105, 0.2366766, 1];                    // :26
    var NAME_TOP_ALONE = 5.0, NAME_TOP_WITH_TAG = -19.0;                        // :31-32
    var ONLINE_TAG_MAX_WIDTH = 270.0;                                           // :35
    var SHADOW_BASE_OFFSET_TOP = -51.0, SHADOW_FLIP_OFFSET_TOP = -41.45;        // :39-40
    var EMPTY_HEART_ALPHA = 0.3;                                                // :41
    var SHADOW_FADE_DUR = 0.15;                                                 // :44
    var COLLECTION_SCENE = 'rank_change_collection';                            // :96
    var PARTICLES_SCENE = 'rank_cell_particles';                                // :101
    var COLLECT_FISH_ICON = 'assets/sprites/rank_activity/collect_fish.png';    // :107
    var SCORE_FISH_ICON = 'assets/sprites/game/fish_full.png';                  // :109
    var COLLECT_BURST_SCENE = 'effect_score_burst';                             // :128
    var COLLECTION_LAYOUTS = [[-5, -52], [40, -30], [-25, 35], [35, 30], [-40, -15], [3, -2]];   // :442-445
    var PARTICLE_TRACK = /^Root\/Particles(\/|:|$)/;

    var RankCell = MDUI.page({
        _init: function () {
            var self = this, P = this.node.P;
            // @export (:74-80) — tài nguyên {$} trong bảng R của scene rank_cell (cùng scene với các node con)
            this.big_medal_textures = P.big_medal_textures && P.big_medal_textures.slice ? P.big_medal_textures.slice() : [];
            this.medal_badge_textures = P.medal_badge_textures && P.medal_badge_textures.slice ? P.medal_badge_textures.slice() : [];
            this.fish_count_bg_normal = P.fish_count_bg_normal || null;
            this.fish_count_bg_self = P.fish_count_bg_self || null;
            // @onready (:52-70, :91, :102) — gán ở _ready
            this._bg_normal = null; this._bg_self = null; this._bg_self_shadow = null; this._big_medal = null;
            this._avatar_slot = null; this._name_label = null; this._fish_count = null; this._fish_count_bg = null;
            this._fish_icon = null; this._heart = null; this._rank_plain = null; this._online_tag = null; this._chest = null;
            this._medal_badge = null; this._medal_badge_bg = null; this._medal_badge_num = null; this._anim = null;
            this._root = null;
            this._avatar = null;                                                // :83
            this._show_chest = true;                                            // :87
            this._particles = null; this._collection = null; this._collection_appear = null;   // :103-105
            this._arrow = null; this._arrow_particle = null; this._arrow_tween = null;        // :111-113
            this._shadow_shown = false; this._shadow_tween = null;              // :115-116
            this._has_online_display_state = false; this._last_online_shown = false; this._last_online_state = false;
            this._last_online_idle_sec = 0; this._last_online_is_self = false;  // :117-121
            this._has_like_display_state = false; this._last_like_shown = false; this._last_like_heart_count = 0;
            this._last_like_filled = false; this._last_like_target_id = '';      // :122-126
            this._count_gen = 0;                                                // :460
            this._heart_cb = function (robot_id) { self._on_heart_pressed(robot_id); };
            this._vis_cb = function () { self._on_shadow_visibility_changed(); };
        },
        /** :130-142 (super._ready = set_process(false): Page không bật _process sẵn). */
        _ready: function () {
            var n = this.node;
            // AvatarSlot cần cha thật (add_child) -> dựng CanvasGroup (lười vì modulate.a = 0 trong .tscn)
            real(n.find('Root/CanvasGroup'));
            this._bg_normal = n.find('Root/CanvasGroup/BgNormal');
            this._bg_self = n.find('Root/CanvasGroup/BgSelf');
            this._bg_self_shadow = n.find('Root/Shadow');
            this._big_medal = n.find('Root/CanvasGroup/BigMedal');
            this._avatar_slot = n.find('Root/CanvasGroup/Content/AvatarSlot');
            this._name_label = n.find('Root/CanvasGroup/Content/NameLabel');
            this._fish_count = n.find('Root/CanvasGroup/Content/Fish/CountLabel');
            this._fish_count_bg = n.find('Root/CanvasGroup/Content/Fish/CountBg');
            this._fish_icon = n.find('Root/CanvasGroup/Content/Fish/FishIcon');
            this._heart = sobjOf(n.find('Root/CanvasGroup/Content/Heart'));    // RankHeart
            this._rank_plain = n.find('Root/CanvasGroup/Content/RankPlain');
            this._online_tag = n.find('Root/CanvasGroup/Content/OnlineTag');
            this._chest = n.find('Root/CanvasGroup/Content/Chest');
            this._medal_badge = n.find('Root/CanvasGroup/MedalBadge');
            this._medal_badge_bg = n.find('Root/CanvasGroup/MedalBadge/BadgeBg');
            this._medal_badge_num = n.find('Root/CanvasGroup/MedalBadge/BadgeNum');
            this._anim = n.find('AnimationPlayer');
            this._root = n.find('Root');
            this._mask_particle_tracks(true);
            var slot = real(this._avatar_slot);
            this._avatar = slot ? MDLayout.instance(AVATAR_CELL, slot) : null;    // :133-135 instantiate + add_child
            if (this._avatar) this._avatar.setProp('scale', [AVATAR_SCALE, AVATAR_SCALE]);
            if (this._bg_self_shadow) this._bg_self_shadow.setProp('modulate:a', 0.0);   // :137-138
            n.on('visibility_changed', this._vis_cb);                          // :141
            this.set_like_display(false);                                       // :142
        },
        /**
         * Clone: RESET (AnimUtil.play) có track Root/Particles/... — trước khi có Particles player dùng bản bỏ các track
         * đó (Godot bỏ qua track không thấy node); on = false trả bản gốc + xoá cache đích của MDAnim.
         */
        _mask_particle_tracks: function (on) {
            var p = playerOf(this._anim);
            if (!p || !p.lib) return;
            for (var name in p.lib) {
                if (!p.lib.hasOwnProperty(name)) continue;
                var a = p.lib[name];
                if (!on) { if (a && a._mdOrig) p.lib[name] = a._mdOrig; continue; }
                if (!a || a._mdOrig || !a.tracks) continue;
                var keep = [], i;
                for (i = 0; i < a.tracks.length; i++) if (!PARTICLE_TRACK.test(a.tracks[i].path || '')) keep.push(a.tracks[i]);
                if (keep.length === a.tracks.length) continue;
                var cp = {};
                for (var k in a) if (a.hasOwnProperty(k)) cp[k] = a[k];
                cp.tracks = keep;
                cp._mdOrig = a;
                p.lib[name] = cp;
            }
            if (on) return;
            if (p.cur && p.cur._mdOrig) p.cur = p.cur._mdOrig;
            p._cache = {};
            p._lastKey = {};
        },
        /** :149-152 */
        set_entry: function (rank, is_self, display_name, fish_count) {
            this._name_label.setText(String(display_name));
            this._fish_count.setText(String(fish_count));
            this._apply_style(rank, !!is_self);
        },
        /** :160-177 — nhãn online (cùng trạng thái thì thôi); có nhãn thì tên dời lên -19. */
        set_online: function (show, is_online, idle_sec, is_self) {
            if (!this._online_tag) return;
            show = !!show; is_online = !!is_online; is_self = !!is_self;
            if (this._has_online_display_state && this._last_online_shown === show && this._last_online_state === is_online &&
                this._last_online_idle_sec === idle_sec && this._last_online_is_self === is_self) return;
            this._has_online_display_state = true;
            this._last_online_shown = show;
            this._last_online_state = is_online;
            this._last_online_idle_sec = idle_sec;
            this._last_online_is_self = is_self;
            if (!show) {
                this._online_tag.setProp('visible', false);
                this._apply_name_top(NAME_TOP_ALONE);
                return;
            }
            this._apply_name_top(NAME_TOP_WITH_TAG);
            var tag = sobjOf(this._online_tag);
            if (tag && typeof tag.apply === 'function') tag.apply(is_online, idle_sec, ONLINE_TAG_MAX_WIDTH, is_self);
            else logOnce('thieu script OnlineTag (MDRankCells)');
        },
        /** :181-186 — dời mép trên NameLabel giữ chiều cao. */
        _apply_name_top: function (offset_top) {
            var nl = this._name_label;
            if (!nl) return;
            var height = num(nl.getProp('offset_bottom'), 0) - num(nl.getProp('offset_top'), 0);
            nl.setProp('offset_top', offset_top);
            nl.setProp('offset_bottom', offset_top + height);
            relayout(nl);
        },
        /** :191-203 — tim (cùng trạng thái và không hoạt cảnh thì thôi); số trong tim không dùng, tim rỗng alpha 0,3. */
        set_like_display: function (shown, heart_count, filled, target_id, animate) {
            shown = !!shown;
            heart_count = heart_count === undefined ? 0 : int(heart_count);
            filled = !!filled;
            target_id = target_id === undefined || target_id === null ? '' : String(target_id);
            animate = !!animate;
            if (!animate && this._has_like_display_state && this._last_like_shown === shown &&
                this._last_like_heart_count === heart_count && this._last_like_filled === filled &&
                this._last_like_target_id === target_id) return;
            this._has_like_display_state = true;
            this._last_like_shown = shown;
            this._last_like_heart_count = heart_count;
            this._last_like_filled = filled;
            this._last_like_target_id = target_id;
            if (!this._heart || typeof this._heart.configure_like_display !== 'function') {
                logOnce('thieu script RankHeart (MDRankCells)');
                return;
            }
            this._heart.configure_like_display(shown, heart_count, filled, false, target_id, animate, this._heart_cb,
                EMPTY_HEART_ALPHA);
        },
        /** :206-207 */
        _on_heart_pressed: function (robot_id) { this.node.emit('like_heart_pressed', robot_id); },
        /**
         * :214-243 — bóng hàng mình (hàng nổi chạm mép): pivot giữa, lật dọc khi chạm mép trên; hiện / ẩn mờ 0,15 s.
         * Trang bảng gọi mỗi khung: đặt pivot / scale / vị trí chỉ khi khác (cùng kết quả như gán lại của gốc).
         */
        set_self_shadow: function (shown, flip_v) {
            var self = this;
            if (!this._bg_self_shadow) return;
            shown = !!shown;
            if (shown) {
                var sh = real(this._bg_self_shadow);
                this._bg_self_shadow = sh;
                var piv = [sh.gw * 0.5, sh.gh * 0.5], cur = sh.P.pivot_offset;
                if (!cur || cur[0] !== piv[0] || cur[1] !== piv[1]) sh.setProp('pivot_offset', piv);
                var sy = flip_v ? -1.0 : 1.0, py = flip_v ? SHADOW_FLIP_OFFSET_TOP : SHADOW_BASE_OFFSET_TOP;
                if (sh.gsy !== sy) sh.setProp('scale:y', sy);
                if (sh.gy !== py) sh.setProp('position:y', py);
            }
            if (shown === this._shadow_shown) return;
            this._shadow_shown = shown;
            if (this._shadow_tween && this._shadow_tween.isValid()) this._shadow_tween.kill();
            var tw = MDTween.create(this.node);
            this._shadow_tween = tw;
            if (shown) {
                this._bg_self_shadow.setProp('visible', true);
                tw.tweenProperty(this._bg_self_shadow, 'modulate:a', 1.0, SHADOW_FADE_DUR);
            } else {
                tw.tweenProperty(this._bg_self_shadow, 'modulate:a', 0.0, SHADOW_FADE_DUR);
                tw.tweenCallback(function () { self._hide_shadow_node(); });
            }
        },
        _hide_shadow_node: function () { if (this._bg_self_shadow) this._bg_self_shadow.setProp('visible', false); },   // :247-249
        /** :253-262 — ô ra khỏi cây hiện: huỷ mờ, tắt bóng ngay. */
        _on_shadow_visibility_changed: function () {
            if (this.node.isVisibleInTree()) return;
            if (this._shadow_tween && this._shadow_tween.isValid()) this._shadow_tween.kill();
            this._shadow_tween = null;
            this._shadow_shown = false;
            if (this._bg_self_shadow) {
                this._bg_self_shadow.setProp('visible', false);
                this._bg_self_shadow.setProp('modulate:a', 0.0);
            }
        },
        set_score: function (count) { this._fish_count.setText(String(count)); },   // :266-267
        /** :272-275 */
        set_rank_number: function (rank) {
            var txt = rank >= 1 ? String(rank) : '-';
            this._rank_plain.setText(txt);
            this._medal_badge_num.setText(txt);
        },
        /** :281-282 — icon cá của điểm thật (fish_full) thay htp_fish của scene. */
        apply_score_icon: function () { this._fish_icon.setProp('texture', MDLayout.texRes(this._fish_icon, SCORE_FISH_ICON)); },
        /**
         * :287-289 — global_position + size * global_scale / 2 của FishIcon (canvas Godot [x, y]). get_global_transform()
         * .get_scale(): độ dài cột x, dấu(det) x độ dài cột y.
         */
        get_fish_icon_global: function () {
            var ic = real(this._fish_icon);
            if (!ic || ic._gdead) return [0, 0];
            var S = MDLayout.stageScale();
            var a = ic.convertToWorldSpace(cc.p(0, ic.gh)), bx = ic.convertToWorldSpace(cc.p(1, ic.gh)),
                by = ic.convertToWorldSpace(cc.p(0, ic.gh - 1));
            // cột x / y của transform toàn cục trong canvas (y xuống): (dx, -dy) / S
            var x0 = (bx.x - a.x) / S, x1 = -(bx.y - a.y) / S, y0 = (by.x - a.x) / S, y1 = -(by.y - a.y) / S;
            var det = x0 * y1 - x1 * y0, sx = Math.sqrt(x0 * x0 + x1 * x1), sy = (det < 0 ? -1 : 1) * Math.sqrt(y0 * y0 + y1 * y1);
            var g = MDLayout.globalPos(ic);
            return [g[0] + ic.gw * sx / 2.0, g[1] + ic.gh * sy / 2.0];
        },
        set_fish_icon_above_z: function (z) { if (this._fish_icon) this._fish_icon.setProp('z_index', z); },   // :295-297
        /** :302-320 — nổ sao ở giữa icon cá; hết đời hạt dài nhất + 0,3 s thì huỷ. */
        emit_fish_collect_burst: function () {
            var ic = this._fish_icon ? real(this._fish_icon) : null;
            if (!ic || ic._gdead) return;
            var burst = MDLayout.instance(COLLECT_BURST_SCENE, ic);
            if (!burst) return;
            burst.setProp('position', [ic.gw * 0.5, ic.gh * 0.5]);             // Control / Node2D: position = size * 0.5
            var max_life = 0.0, parts = burst.findAllByType('CPUParticles2D');
            for (var i = 0; i < parts.length; i++) {
                var particle = real(parts[i]);
                if (!particle) continue;
                if (particle.particles && particle.particles.restart) particle.particles.restart();
                particle.setProp('emitting', true);
                max_life = Math.max(max_life, num(particle.P.lifetime, 1.0));
            }
            var tw = MDTween.create(burst);                                    // burst.create_tween()
            tw.tweenInterval(max_life + 0.3);
            tw.tweenCallback(function () { freeNode(burst); });
        },
        set_show_chest: function (show) { this._show_chest = !!show; },         // :325-326
        get_avatar_cell: function () { return this._avatar; },                 // :331-332
        /** :336-338 — avatar_cell.apply_player_info (script của agent profile). */
        set_player: function (info) {
            if (!this._avatar || info === null || info === undefined) return;
            var av = sobjOf(this._avatar);
            if (av && typeof av.apply_player_info === 'function') av.apply_player_info(info);
            else logOnce('thieu script avatar_cell (apply_player_info)');
        },
        play_intro: function (anim_name) { MDUI.animPlay(this._anim, anim_name); },   // :347-348
        show_static: function () { MDUI.animPlay(this._anim, 'Idle', false); },       // :354-355
        /** :360-368 (await -> done) */
        play_lift: function (done) {
            this._ensure_particles();
            sound('RANK_RISE_UP');
            var p = playerOf(this._anim);
            if (!p) { if (done) done(); return; }
            p.play('Rise_Up');
            onceFinished(this._anim, done);
        },
        /** :372-374 (await -> done) */
        play_intro_and_wait: function (anim_name, done) {
            MDUI.animPlay(this._anim, anim_name);
            onceFinished(this._anim, done);
        },
        /** :382-390 — Rise_Idle chuyển LOOP_LINEAR (sửa tài nguyên dùng chung như gốc). */
        play_rise_idle: function () {
            this._ensure_particles();
            if (this._arrow_tween && this._arrow_tween.isValid()) this._arrow_tween.kill();
            this._arrow_tween = null;
            var p = playerOf(this._anim);
            if (!p) return;
            var idle = p.get('Rise_Idle');
            if (idle) idle.loop = 1;                                            // Animation.LOOP_LINEAR
            p.play('Rise_Idle');
        },
        /** :395-400 (await -> done) */
        play_drop: function (done) {
            this._ensure_particles();
            sound('RANK_RISE_DOWN');
            var p = playerOf(this._anim);
            if (!p) { if (done) done(); return; }
            p.play('Rise_Down');
            onceFinished(this._anim, done);
        },
        /** :408-418 — Particles (rank_cell_particles) dựng lần đầu cần, con cuối của Root. */
        _ensure_particles: function () {
            if (this._particles && valid(this._particles)) return;
            var root = real(this._root);
            if (!root || root._gdead) return;
            var inst = MDLayout.instance(PARTICLES_SCENE, root);
            if (!inst) return;
            inst.gName = 'Particles';
            this._particles = inst;
            this._arrow = inst.find('Arrow');
            this._arrow_particle = inst.find('Arrow/Arrow');
            this._mask_particle_tracks(false);                                 // clone: track Root/Particles/... có đích
        },
        set_effect_z: function (z) { if (this._particles && valid(this._particles)) this._particles.setProp('z_index', z); },   // :424-426
        /** :429-453 — cụm 6 cá bay (rank_change_collection) dưới Particles: z 25, hộp (888, 90)-(928, 130). */
        _ensure_collection: function () {
            if (this._collection && valid(this._collection)) return;
            this._ensure_particles();
            if (!this._particles) return;
            var inst = MDLayout.instance(COLLECTION_SCENE, this._particles);  // gốc đặt thuộc tính trước add_child: cùng kết quả
            if (!inst) return;
            inst.setProp('z_index', 25);
            inst.setProp('offset_left', 888.0);
            inst.setProp('offset_top', 90.0);
            inst.setProp('offset_right', 928.0);
            inst.setProp('offset_bottom', 129.99998);
            relayout(inst);
            for (var i = 0; i < COLLECTION_LAYOUTS.length; i++) {
                var sp = inst.find('Collection' + (i + 1));
                if (!sp) continue;
                sp.setProp('position', COLLECTION_LAYOUTS[i].slice());
                sp.setProp('scale', [0.3, 0.3]);
            }
            this._collection = inst;
            this._collection_appear = inst.find('CollectionAppear');
        },
        /** :463-477 (await -> done) — đếm cá: tiếng, Count, rung sau 1 s (huỷ nếu có lượt mới / finish_collection_now). */
        play_count: function (done) {
            var self = this;
            this._ensure_collection();
            var p = this._collection_appear ? playerOf(this._collection_appear) : null;
            if (!p || !p.has('Count')) { if (done) done(); return; }
            sound('RANK_SCORE_COUNT');
            p.play('Count');
            this._count_gen += 1;
            var gen = this._count_gen;
            MDUI.after(1.0, function () {
                if (self.node._gdead || gen !== self._count_gen) return;      // lambda gắn ô: ô huỷ thì kết nối mất
                haptic('RANK_CELL_FLY');
            });
            onceFinished(this._collection_appear, done);
        },
        /** :482-484 (await -> done) */
        await_collection_finished: function (done) {
            var p = this._collection_appear ? playerOf(this._collection_appear) : null;
            if (p && p.isPlaying()) { onceFinished(this._collection_appear, done); return; }
            if (done) done();
        },
        snap_idle: function () { MDUI.animPlay(this._anim, 'Idle', true); },          // :491-492
        snap_rise_down_start: function () { MDUI.animPlay(this._anim, 'Rise_Down', true); },   // :498-499
        /** :507-531 — tua cụm cá tới cuối (advance), ẩn cụm, cá alpha 0; huỷ rung đang chờ. */
        finish_collection_now: function () {
            this._count_gen += 1;
            var p = this._collection_appear ? playerOf(this._collection_appear) : null;
            if (p && p.isPlaying()) {
                var cur = p.name;
                if (cur) {
                    var anim = p.get(cur);
                    if (anim) {
                        var remain = anim.length - p.t;
                        if (remain > 0.0) p.update(remain + 0.001);              // AnimationMixer.advance
                    }
                }
            }
            var col = this._collection && valid(this._collection) ? live(this._collection) : null;
            if (!col) return;
            col.setProp('visible', false);
            for (var i = 0; i < col.gChildren.length; i++) {
                var c = col.gChildren[i];
                if (c.gType === 'Sprite2D') c.setProp('modulate:a', 0.0);
            }
        },
        /** :536-543 — ảnh cá thu thập cho 6 cá. */
        set_collection_visual: function () {
            this._ensure_collection();
            var col = this._collection && valid(this._collection) ? live(this._collection) : null;
            if (!col) return;
            for (var i = 0; i < col.gChildren.length; i++) {
                var c = col.gChildren[i];
                if (c.gType === 'Sprite2D') c.setProp('texture', MDLayout.texRes(c, COLLECT_FISH_ICON));
            }
        },
        /** :554-565 — mũi tên: hạt phát lại, hiện rồi mờ dần fade_dur (tối thiểu 0,01 s). */
        play_arrow: function (fade_dur) {
            if (fade_dur === undefined) fade_dur = 0.5;
            this._ensure_particles();
            if (!this._arrow) return;
            if (this._arrow_particle) {
                var ap = real(this._arrow_particle);
                if (ap && ap.particles && ap.particles.restart) ap.particles.restart();
                this._arrow_particle.setProp('emitting', true);
            }
            this._arrow.setProp('modulate:a', 1.0);
            if (this._arrow_tween && this._arrow_tween.isValid()) this._arrow_tween.kill();
            this._arrow_tween = MDTween.create(this.node);
            this._arrow_tween.tweenProperty(this._arrow, 'modulate:a', 0.0, Math.max(0.01, fade_dur));
        },
        /** :569-576 */
        hide_arrow: function () {
            if (this._arrow_tween && this._arrow_tween.isValid()) this._arrow_tween.kill();
            this._arrow_tween = null;
            if (this._arrow) this._arrow.setProp('modulate:a', 0.0);
            if (this._arrow_particle) this._arrow_particle.setProp('emitting', false);
        },
        /** :582-612 — nền thường / mình, màu chữ, nền số cá, hạng chữ (ngoài top 3) hoặc huy chương + rương (top 3). */
        _apply_style: function (rank, is_self) {
            var is_top3 = rank >= 1 && rank <= 3;
            this._bg_normal.setProp('visible', !is_self);
            this._bg_self.setProp('visible', is_self);
            if (is_self) this.set_self_shadow(false);
            var text_color = is_self ? COLOR_SELF : COLOR_NORMAL;
            this._name_label.setProp('theme_override_colors/font_color', { c: text_color.slice() });
            this._fish_count_bg.setProp('texture', is_self ? this.fish_count_bg_self : this.fish_count_bg_normal);
            this._rank_plain.setProp('visible', !is_top3);
            if (!is_top3) {
                this._rank_plain.setText(rank >= 1 ? String(rank) : '-');
                this._rank_plain.setProp('theme_override_colors/font_color', { c: text_color.slice() });
            }
            this._big_medal.setProp('visible', is_top3);
            this._medal_badge.setProp('visible', is_top3);
            this._chest.setProp('visible', is_top3 && this._show_chest);
            if (is_top3) {
                var idx = rank - 1;
                this._big_medal.setProp('texture', idx < this.big_medal_textures.length ? this.big_medal_textures[idx] : null);
                this._medal_badge_bg.setProp('texture', idx < this.medal_badge_textures.length ? this.medal_badge_textures[idx] : null);
                var chest = sobjOf(this._chest);
                if (chest && typeof chest.set_rank === 'function') chest.set_rank(rank);
                else logOnce('thieu script TreasureBox (MDRankCells)');
                this._medal_badge_num.setText(String(rank));
            }
        }
    });
    /** :549-550 static — đường dẫn ảnh (không "res://"). */
    RankCell.collect_fish_texture = function () { return COLLECT_FISH_ICON; };
    MDLayout.script('scripts/module/rank_activity/view/rank_cell.gd', RankCell);

    // ================================================================== RankBullet (rank_bullet.gd)
    var MIN_WIDTH = 0;                                                          // :6
    var HORIZONTAL_PADDING_LEFT = 59.0, HORIZONTAL_PADDING_RIGHT = 21.0;       // :7-8
    var NON_HEART_ICON_PADDING_RIGHT = 8.0;                                     // :9
    var SCREEN_TRAVERSE_DURATION = 8.0;                                         // :10
    var HEART_ICON_WIDTH = 74;                                                  // :11
    var HEART_BBCODE = '[img=74x65]res://assets/sprites/rank_activity/icon_heart_full.png[/img]';   // :12
    var INLINE_ICON_TOKENS = ['2', '3', '4', '5'];                              // :13
    /** ResourceLoader.exists(path): file ảnh có trong res/Meowdoku. */
    function resExists(path) {
        var p = String(path).replace(/^res:\/\//, '');
        if (!p) return false;
        try { return !!jsb.fileUtils.isFileExist(typeof MDArt !== 'undefined' ? MDArt.path(p) : 'res/Meowdoku/' + p); }
        catch (e) { return false; }
    }
    /** Font theme của RichTextLabel (theme_override_fonts/normal_font; không có = Roboto 400). */
    function fontOf(n, key) {
        var v = n.get(key), r = v ? n.res(v) : null;
        return r && r.k === 'font' ? r : { w: 400 };
    }
    function textWidth(s, f, fs) { return MDText.width(String(s), f.w || 400, fs, f.sg || 0, f.ss || 0); }

    function RankBullet(node) {
        this.node = node;
        this._background = null;                                                // :15 @onready
        this._text = null;                                                      // :16 @onready
        this._motion = null;                                                    // :18
    }
    /** :32-69 */
    RankBullet.format_barrage_text = function (template, barrage) {
        template = String(template);
        var content_args = get(barrage, 'args', []);
        content_args = content_args && content_args.slice ? content_args : [];
        var rich_text_args = content_args.slice(), visible_text_args = content_args.slice();
        var icon_width = 0.0, right_padding = HORIZONTAL_PADDING_RIGHT, i;
        if (get(barrage, 'append_heart', true)) {
            rich_text_args.push(HEART_BBCODE);
            visible_text_args.push('');
            icon_width += HEART_ICON_WIDTH;
        }
        var rich_text = rich_text_args.length ? MDData.fmt(template, rich_text_args) : template;
        var visible_text = visible_text_args.length ? MDData.fmt(template, visible_text_args) : template;
        var named_args = get(barrage, 'named_args', {}) || {};
        for (var named_key in named_args) {
            if (!named_args.hasOwnProperty(named_key)) continue;
            var marker = '{' + named_key + '}', replacement = String(named_args[named_key]);
            rich_text = replaceAll(rich_text, marker, replacement);
            visible_text = replaceAll(visible_text, marker, replacement);
        }
        var inline_icons = get(barrage, 'inline_icons', {}) || {};
        for (i = 0; i < INLINE_ICON_TOKENS.length; i++) {
            var token = INLINE_ICON_TOKENS[i], mk = '{' + token + '}';
            if (rich_text.indexOf(mk) < 0) continue;
            var icon_result = RankBullet._inline_icon_bbcode(get(inline_icons, token, {}));
            rich_text = replaceAll(rich_text, mk, String(icon_result.bbcode));
            visible_text = replaceAll(visible_text, mk, '');
            icon_width += +icon_result.width;
            if (+icon_result.width > 0.0) right_padding = NON_HEART_ICON_PADDING_RIGHT;
        }
        return { rich_text: rich_text, visible_text: visible_text, icon_width: icon_width, right_padding: right_padding };
    };
    /** :72-90 — String = đường dẫn (74 x 65); Dictionary {path, width, height}; thiếu / không có file -> rỗng. */
    RankBullet._inline_icon_bbcode = function (icon_value) {
        var path = '', width = 0, height = 0;
        if (typeof icon_value === 'string') {
            path = icon_value;
            width = int(HEART_ICON_WIDTH);
            height = 65;
        } else if (icon_value && typeof icon_value === 'object' && !icon_value.slice) {
            path = String(get(icon_value, 'path', ''));
            width = Math.max(0, int(get(icon_value, 'width', HEART_ICON_WIDTH)));
            height = Math.max(0, int(get(icon_value, 'height', 65)));
        }
        if (!path || width <= 0 || height <= 0 || !resExists(path)) return { bbcode: '', width: 0.0 };
        return { bbcode: '[img=' + width + 'x' + height + ']' + path + '[/img]', width: width };
    };
    RankBullet.prototype = {
        _ready: function () {
            this._background = this.node.find('Bg');
            this._text = this.node.find('Bg/BulletText');
        },
        /** :21-27 */
        set_barrage: function (barrage) {
            var key = String(get(barrage, 'key', ''));
            var template = MDData.tr(key);                                      // TranslationServer.translate
            var formatted = RankBullet.format_barrage_text(template, barrage);
            real(this._text).setText(String(formatted.rich_text));              // :25
            this._refresh_size(String(formatted.visible_text), +formatted.icon_width, +formatted.right_padding);
        },
        /** :94-105 — chạy thẳng đều tới end_x rồi huỷ; quãng / thời gian <= 0 thì huỷ ngay. */
        start_moving: function (start_position, end_x, duration) {
            var self = this, n = this.node;
            if (duration === undefined) duration = SCREEN_TRAVERSE_DURATION;
            this.stop_motion();
            n.setProp('position', [start_position[0], start_position[1]]);
            var travel_distance = Math.abs(end_x - start_position[0]);
            if (travel_distance <= 0.0 || duration <= 0.0) { this._queue_free(); return; }
            var tw = MDTween.create(n).setTrans(MDTween.TRANS.LINEAR);
            this._motion = tw;
            tw.tweenProperty(n, 'position', [end_x, start_position[1]], duration);
            tw.tweenCallback(function () { self._queue_free(); });
        },
        /** :108-111 */
        stop_motion: function () {
            if (this._motion && this._motion.isValid()) this._motion.kill();
            this._motion = null;
        },
        _queue_free: function () { freeNode(this.node); },
        /**
         * :114-126 — bề ngang = ceil(chữ + ảnh + lề trái 59 + lề phải); nền + gốc theo cỡ đó; ô chữ tối thiểu phần giữa.
         * get_string_size = MDText.width (normal_font, normal_font_size).
         */
        _refresh_size: function (visible_text, icon_width, right_padding) {
            if (icon_width === undefined) icon_width = HEART_ICON_WIDTH;
            if (right_padding === undefined) right_padding = HORIZONTAL_PADDING_RIGHT;
            var t = real(this._text), bg = real(this._background);
            if (!t || !bg) return;
            var f = fontOf(t, 'theme_override_fonts/normal_font');
            var font_size = num(t.P['theme_override_font_sizes/normal_font_size'], MDLayout.TH.fontSize);
            var text_width = textWidth(visible_text, f, font_size) + icon_width;
            var bullet_width = Math.max(MIN_WIDTH, Math.ceil(text_width + HORIZONTAL_PADDING_LEFT + right_padding));
            var bullet_size = [bullet_width, bg.gh];
            this.node.setProp('size', bullet_size.slice());
            bg.setProp('size', bullet_size.slice());
            t.setProp('custom_minimum_size', [Math.max(0.0, bullet_width - HORIZONTAL_PADDING_LEFT - right_padding), t.gh]);
            relayout(t);
        }
    };
    MDLayout.script('scripts/module/rank_activity/view/rank_bullet.gd', RankBullet);

    return {
        RankCell: RankCell, RankBullet: RankBullet,
        collect_fish_texture: RankCell.collect_fish_texture,
        format_barrage_text: RankBullet.format_barrage_text,
        HEART_BBCODE: HEART_BBCODE, SCREEN_TRAVERSE_DURATION: SCREEN_TRAVERSE_DURATION, AVATAR_SCALE: AVATAR_SCALE,
        COLOR_NORMAL: COLOR_NORMAL, COLOR_SELF: COLOR_SELF
    };
})();
