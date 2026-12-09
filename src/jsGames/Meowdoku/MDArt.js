// FILE: src/jsGames/Meowdoku/MDArt.js
/**
 * MDArt — ảnh gốc Meowdoku: khung sprite theo đường dẫn res:// gốc (bỏ "res://"), vd
 * MDArt.frame('assets/sprites/game/icon_mark_white_G5_2.png'). Ảnh nằm ở res/Meowdoku/<đường dẫn> (tools/md_art.py);
 * khung trong SpriteFrameCache mang tiền tố "md/" — hai game cùng phiên app dùng chung cache, addSpriteFrame bỏ qua tên
 * đã có. Vùng con (AtlasTexture region, NinePatchRect region_rect) cắt từ khung gốc theo px ảnh.
 *
 * Nạp lại trong phiên (CdnUpdater chạy lại file sau khi đẩy bản mới): preload() gỡ khung "md/" + texture của bản trước để
 * ảnh đổi trên CDN ăn ngay (bài học Monster Catch 08/10: khung mới cắt nhầm vào texture cũ trong cache).
 */
var MDArt = (function () {
    var DIR = 'res/Meowdoku/';
    var PREFIX = 'md/';
    var _loaded = {};        // tên khung "md/..." -> khoá texture (DIR + đường dẫn) đã thêm trong lượt nạp này
    var _missing = {};
    // MD_WEBP_BEGIN (sinh bởi scratch-mh/md-reskin-art/tools/md_webp.py — đừng sửa tay)
    var MD_WEBP = {
        'assets/effect/spine/ui_like_hand/LinkeHand_1/LikeHand_1.png': 1,
        'assets/effect/spine/ui_like_hand/LinkeHand_2/LikeHand_2.png': 1,
        'assets/effect/spine/ui_like_hand/LinkeHand_3/LikeHand_3.png': 1,
        'assets/effect/spine/ui_mouse/mousehead.png': 1, 'assets/effect/texture/glow/et_glow_001.png': 1,
        'assets/effect/texture/glow/et_glow_001_2.png': 1, 'assets/effect/texture/glow/et_glow_001_3.png': 1,
        'assets/effect/texture/glow/et_glow_003.png': 1, 'assets/effect/texture/glow/et_glow_005.png': 1,
        'assets/effect/texture/glow/et_glow_006.png': 1, 'assets/effect/texture/glow/et_glow_007.png': 1,
        'assets/effect/texture/glow/et_glow_008.png': 1, 'assets/effect/texture/glow/et_glow_fish.png': 1,
        'assets/effect/texture/line/et_line_001.png': 1, 'assets/effect/texture/line/et_line_002.png': 1,
        'assets/effect/texture/line/et_line_003.png': 1, 'assets/effect/texture/mask/et_mask_001.png': 1,
        'assets/effect/texture/mask/et_mask_005.png': 1, 'assets/effect/texture/mask/et_mask_006.png': 1,
        'assets/effect/texture/mask/et_mask_011.png': 1, 'assets/effect/texture/mask/et_mask_012.png': 1,
        'assets/effect/texture/mask/et_mask_013.png': 1, 'assets/effect/texture/mask/et_mask_014.png': 1,
        'assets/effect/texture/mask/et_mask_014_2.png': 1, 'assets/effect/texture/mask/et_mask_016.png': 1,
        'assets/effect/texture/mask/et_mask_017.png': 1, 'assets/effect/texture/mask/et_mask_018.png': 1,
        'assets/effect/texture/mask/et_mask_019.png': 1, 'assets/effect/texture/obj/et_fish_full_001.png': 1,
        'assets/effect/texture/obj/et_golden_fish_full_001.png': 1,
        'assets/effect/texture/rainbow/et_rainbow_001.png': 1, 'assets/effect/texture/star/et_star_003.png': 1,
        'assets/effect/texture/star/et_star_1.png': 1, 'assets/effect/texture/star/et_star_2.png': 1,
        'assets/effect/texture/trail/et_trail_001.png': 1, 'assets/effect/texture/trail/et_trail_002.png': 1,
        'assets/effect/texture/ui/et_Rectangle_002.png': 1, 'assets/effect/texture/ui/et_broken_fish_glow.png': 1,
        'assets/effect/texture/ui/et_btn_fire.png': 1, 'assets/effect/texture/ui/et_cell_01.png': 1,
        'assets/effect/texture/ui_guide/ui_guide_hand.png': 1, 'assets/sprites/common/btn_orange_capsule.png': 1,
        'assets/sprites/common/btn_shadow.png': 1, 'assets/sprites/common/cat_face.png': 1,
        'assets/sprites/common/panda_bar_fill.png': 1, 'assets/sprites/common/panda_bar_frame.png': 1,
        'assets/sprites/common/panda_d_mark.png': 1, 'assets/sprites/encourage/ui_mao_glc_pic_09.png': 1,
        'assets/sprites/encourage/ui_mao_glc_pic_10.png': 1, 'assets/sprites/encourage/ui_mao_glc_pic_11.png': 1,
        'assets/sprites/encourage/ui_mao_glc_pic_12.png': 1, 'assets/sprites/encourage/ui_mao_glc_pic_13.png': 1,
        'assets/sprites/encourage/ui_mao_glc_pic_18.png': 1, 'assets/sprites/encourage/ui_mao_glc_pic_20.png': 1,
        'assets/sprites/encourage/ui_mao_glc_pic_21.png': 1, 'assets/sprites/game/btn_tool_bg.png': 1,
        'assets/sprites/game/cat_progress_base.png': 1, 'assets/sprites/game/cat_progress_base_face.png': 1,
        'assets/sprites/game/cat_progress_face.png': 1, 'assets/sprites/game/cat_progress_slot.png': 1,
        'assets/sprites/game/fish_dim.png': 1, 'assets/sprites/game/fish_full.png': 1,
        'assets/sprites/game/fish_full_golden.png': 1, 'assets/sprites/game/hard.png': 1,
        'assets/sprites/game/icon_draft_pencil.png': 1, 'assets/sprites/game/icon_hint_lamp.png': 1,
        'assets/sprites/game/icon_light.png': 1, 'assets/sprites/game/icon_mouse.png': 1,
        'assets/sprites/game/icon_prompt_frame.png': 1, 'assets/sprites/game/icon_timer.png': 1,
        'assets/sprites/game/panda_piece.png': 1, 'assets/sprites/game/prop_locked.png': 1,
        'assets/sprites/game/rule_diagram_color.png': 1, 'assets/sprites/game/rule_diagram_line.png': 1,
        'assets/sprites/game/rule_diagram_touch.png': 1, 'assets/sprites/game/rule_highlight.png': 1,
        'assets/sprites/game/score_font/ui_mao_sz_pic_03.png': 1,
        'assets/sprites/game/score_font/ui_mao_sz_pic_04.png': 1,
        'assets/sprites/game/score_font/ui_mao_sz_pic_05.png': 1,
        'assets/sprites/game/score_font/ui_mao_sz_pic_06.png': 1,
        'assets/sprites/game/score_font/ui_mao_sz_pic_07.png': 1,
        'assets/sprites/game/score_font/ui_mao_sz_pic_08.png': 1,
        'assets/sprites/game/score_font/ui_mao_sz_pic_09.png': 1,
        'assets/sprites/game/score_font/ui_mao_sz_pic_10.png': 1, 'assets/sprites/game/tool_cat_item.png': 1,
        'assets/sprites/game/tool_cat_item_prompt.png': 1, 'assets/sprites/game/txt_clear.png': 1,
        'assets/sprites/game/txt_perfectly_marked.png': 1, 'assets/sprites/game/win_toast/bg.png': 1,
        'assets/sprites/home/daily_base_top.png': 1, 'assets/sprites/home/daily_record.png': 1,
        'assets/sprites/home/difficult_btn.png': 1, 'assets/sprites/home/difficulty_banner.png': 1,
        'assets/sprites/home/difficulty_banner_super.png': 1, 'assets/sprites/home/lock.png': 1,
        'assets/sprites/home/panda_d_calendar.png': 1, 'assets/sprites/home/panda_d_gear.png': 1,
        'assets/sprites/home/pill_daily.png': 1, 'assets/sprites/pop/bg_hard_toast11.png': 1,
        'assets/sprites/pop/bg_normal_toast11.png': 1, 
        
        
        
        
        
        
        
        
        
        
        'assets/sprites/rate_us/star.png': 1, 'assets/sprites/setting/icon_music.png': 1,
        'assets/sprites/setting/icon_music_off.png': 1, 'assets/sprites/setting/icon_sound_off.png': 1,
        'assets/sprites/setting/icon_vibrate.png': 1, 'assets/sprites/setting/icon_vibrate_off.png': 1,
        'assets/sprites/setting/panda_d_icon_restart.png': 1, 'assets/sprites/setting/panda_d_line.png': 1,
        'assets/sprites/win/panda_confetti.png': 1, 'gradtex/015d9353c29df055.png': 1,
        'gradtex/7f07fcbdc1b0f506.png': 1, 'gradtex/c7f98cd84d2e2cd0.png': 1,
        'stylebox/sb_100_100_100_100-0_0_0_0-0_f.png': 1, 'stylebox/sb_101_101_101_101-0_0_0_0-0_f.png': 1,
        'stylebox/sb_200_200_200_200-0_0_0_0-0_f.png': 1, 'stylebox/sb_200_200_200_200-0_0_0_0-10_f.png': 1,
        'stylebox/sb_200_200_200_200-0_0_0_0-10_s.png': 1, 'stylebox/sb_200_200_200_200-4_4_4_4-0_b.png': 1,
        'stylebox/sb_200_200_200_200-4_4_4_4-0_f.png': 1, 'stylebox/sb_228_228_228_228-0_0_0_0-0_f.png': 1,
        'stylebox/sb_270_298_298_270-0_0_0_0-0_f.png': 1, 'stylebox/sb_40_40_40_40-1_1_1_1-14_s.png': 1,
        'stylebox/sb_42_42_42_42-0_0_0_0-14_s.png': 1, 'stylebox/sb_48_48_60_60-3_3_3_3-0_b.png': 1,
        'stylebox/sb_60_60_60_60-0_0_0_0-14_s.png': 1
    };
    // MD_WEBP_END

    function cache() { return cc.spriteFrameCache; }
    /**
     * PANDOKU 16/11: PNG đã đổi sang WebP không mất (bảng MD_WEBP ở trên) — mã / layout / atlas vẫn gọi tên .png, đây trả
     * đường dẫn file thật trong res/Meowdoku.
     */
    function file(path) { return MD_WEBP[path] === 1 ? path.slice(0, -4) + '.webp' : path; }

    /** Khung cả ảnh theo đường dẫn gốc; null nếu thiếu file. */
    function frame(path) {
        if (!path) return null;
        var name = PREFIX + path;
        var f = cache().getSpriteFrame(name);
        if (f) return f;
        var real_path = file(path);
        var tex = cc.textureCache.addImage(DIR + real_path);
        if (!tex) {
            if (!_missing[path]) { _missing[path] = 1; cc.log('MDArt: thieu anh ' + path); }
            return null;
        }
        var s = tex.getContentSize();
        f = new cc.SpriteFrame(tex, cc.rect(0, 0, s.width, s.height));
        cache().addSpriteFrame(f, name);
        _loaded[name] = DIR + real_path;
        return f;
    }

    /** Kích thước ảnh gốc [w, h] (px ảnh); null nếu thiếu. */
    function size(path) {
        var f = frame(path);
        if (!f) return null;
        var s = f.getOriginalSize ? f.getOriginalSize() : f.getRect();
        return [s.width, s.height];
    }

    /** Khung vùng con (x, y, w, h theo px ảnh gốc, y xuống như Godot). */
    function region(path, x, y, w, h) {
        if (!path) return null;
        var key = PREFIX + path + '#' + x + ',' + y + ',' + w + ',' + h;
        var f = cache().getSpriteFrame(key);
        if (f) return f;
        var base = frame(path);
        if (!base) return null;
        var r = base.getRect();
        f = new cc.SpriteFrame(base.getTexture(), cc.rect(r.x + x, r.y + y, w, h));
        cache().addSpriteFrame(f, key);
        _loaded[key] = DIR + file(path);
        return f;
    }

    /** Sprite từ đường dẫn gốc (khung cả ảnh) hoặc từ khung có sẵn. */
    function sprite(pathOrFrame) {
        var f = typeof pathOrFrame === 'string' ? frame(pathOrFrame) : pathOrFrame;
        var s = f ? new cc.Sprite(f) : new cc.Sprite();
        return s;
    }

    /**
     * Gỡ khung + texture của bản nạp trước (cc._mdArtLoaded sống qua lần nạp lại file). Gọi lúc vào game, trước khi
     * dựng gì.
     * Chỉ gỡ của chính game này.
     */
    var _token = {};         // mỗi lần file chạy (nạp lại CDN) là một token mới
    function preload() {
        if (cc._mdArtOwner === _token) return;          // cùng bản file: cache còn đúng, giữ nguyên
        var prev = cc._mdArtLoaded || {};
        for (var n in prev) {
            if (!prev.hasOwnProperty(n)) continue;
            try {
                cache().removeSpriteFrameByName(n);
                cc.textureCache.removeTextureForKey(prev[n]);
            } catch (e) { /* đã gỡ */ }
        }
        cc._mdArtOwner = _token;
        cc._mdArtLoaded = _loaded;
    }

    function font(w) {
        w = w || 400;
        if (w >= 925) return DIR + 'fonts/Fredoka-C700.ttf';   // PANDOKU: chữ trang thắng / thua mockup A
        if (w >= 850) return DIR + 'fonts/Nunito-900.ttf';     // PANDOKU: chữ tròn giao diện D (tools/md_panda.py fonts)
        if (w < 450) w = 400; else if (w < 550) w = 500; else if (w < 650) w = 600; else if (w < 750) w = 700; else w = 800;
        return DIR + 'fonts/Roboto-' + w + '.ttf';
    }

    return {
        DIR: DIR, PREFIX: PREFIX,
        frame: frame, size: size, region: region, sprite: sprite, preload: preload, font: font, file: file,
        path: function (p) { return DIR + file(p); }
    };
})();
