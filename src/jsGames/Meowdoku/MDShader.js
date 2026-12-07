// FILE: src/jsGames/Meowdoku/MDShader.js
/**
 * MDShader — ShaderMaterial canvas_item (Godot 4.6) của Meowdoku trên cocos2d-x 3.17 JSB: GLES2, GLSL ES 1.00.
 *
 * Mỗi shader gốc port từng dòng (cùng tên uniform, cùng hằng, cùng thứ tự phép tính); chỗ buộc phải khác ghi tại chỗ.
 * Ngữ nghĩa Godot giữ đúng như sau:
 *   - COLOR vào fragment() = màu đỉnh (màu node x self_modulate x modulate cha) x texture(TEXTURE, UV): Godot nhân
 *     texture TRƯỚC code fragment (drivers/gles3/shaders/canvas.glsl:631 bản 4.6, "color *= texture(color_texture, uv)").
 *     Comment trong soft_shadow_blur / avatar_round_corner tưởng COLOR chỉ là modulate; port theo engine = cái người
 *     chơi thấy trong bản gốc.
 *   - Ảnh Godot không nhân sẵn alpha; cocos nạp PNG nhân sẵn, màu đỉnh nhân opacity khi opacityModifyRGB -> gd_unpm /
 *     gd_vcol đổi về màu thẳng theo cờ u_pma. Kết quả ra nhân sẵn, blend (ONE, ONE_MINUS_SRC_ALPHA) = blend_mix của
 *     Godot (shader blend_premul_alpha gốc đã tự ra nhân sẵn).
 *   - UV = texcoord sprite cocos (v = 0 ở mép trên ảnh như Godot; lật = scale âm nên giữ đúng). ColorRect: LayerColor
 *     không mang uniform riêng (LayerColor::onDraw dùng GLProgram, không qua GLProgramState) và không có texcoord ->
 *     phần vẽ đổi thành sprite texture trắng 2x2 của cocos kéo giãn đúng rect (Sprite 3.17 giãn theo contentSize):
 *     UV 0..1 trên rect, TEXTURE trắng như lệnh TYPE_RECT của Godot.
 *   - fwidth(): GLSL ES 1.00 không có; GL_OES_standard_derivatives cần #extension đứng trước mọi token mà header cocos
 *     (CCGLProgram.cpp:491 "#version 100 / precision ...") chèn trước mã nguồn. Thay bằng đạo hàm giải tích: u_dpx =
 *     dUV / d(px framebuffer) tính từ transform thế giới của sprite; fwidth(f) = |grad f . dUV/dX| + |grad f . dUV/dY|
 *     (UV -> màn là affine nên khớp GPU). Đo lại khi scale / xoay / cỡ trong chuỗi cha Godot đổi.
 *   - TIME = giây từ lúc nạp module, cuộn ở 3600 (rendering/limits/time/time_rollover_secs mặc định; project.godot
 *     không đổi), tăng trong MDShader.tick(dt).
 *   - CanvasGroup (text_drop_shadow): Godot vẽ con vào bộ đệm rồi shader đọc lại (hint_screen_texture). Ở đây con vẫn
 *     tự vẽ; mỗi khung một RenderTexture chụp con với ĐÚNG transform thế giới (khung nhìn ảo dời gốc, 1 texel = 1 px
 *     framebuffer như SCREEN_PIXEL_SIZE) và một quad bằng rect nhóm (bao con + fit_margin) nằm DƯỚI con vẽ phần bóng.
 *     Gốc COLOR = src_over(chữ, bóng) rồi blend_mix lên màn == vẽ bóng rồi vẽ chữ đè (phép over kết hợp được).
 * Gom state: node cùng shader + cùng giá trị uniform dùng chung một GLProgramState (như các ô dùng chung material gốc,
 * scripts/module/gameplay/view/cell_view.gd:187-196) -> renderer cocos gộp lô (TrianglesCommand băm con trỏ state).
 * Sampler nào cũng phải gắn texture (thiếu thì trắng + cờ *_on = 0): UniformValue sampler chưa đặt bind texture 0 vào
 * unit 0, xoá texture của chính sprite (CCGLProgramState.cpp:118-120).
 * Mất context GL: program + state dựng lại; listener 'event_renderer_recreated' gắn MỘT lần (cờ cc._mdShaderLost) và
 * gọi qua MDShader toàn cục — CdnUpdater nạp lại file trong phiên (bài học MC v96).
 * Dưới cocos giả của test (không GL) mọi hàm vẽ là no-op; phần tính giá trị (uniforms, dpxOf, groupRect) là hàm thuần.
 *
 *   MDShader.applyTo(node)            // MDLayout._setDraw gọi khi node có material nhận phần vẽ mới
 *   MDShader.setParam(node, ten, v)   // MDLayout.setShaderParam gọi (giá trị đã ghi vào node._shp)
 *   MDShader.tick(dt)                 // mỗi khung (MDController.update, sau MDUI.update)
 *   MDShader.reset()                  // thoát game (scene huỷ): nhả state của node đã chết
 */
var MDShader = (function () {
    var ROLLOVER = 3600;                  // rendering/limits/time/time_rollover_secs (mặc định Godot 4)

    // ------------------------------------------------------------------ GLSL
    // Header cocos Android: "#version 100 / precision mediump float" cho CẢ đỉnh (CCGLProgram.cpp:491) -> toạ độ
    // highp. Desktop (simulator) GLSL 1.10 không có từ khoá precision -> bọc #ifdef GL_ES.
    // Đỉnh sprite đã nhân MV phía CPU (Renderer::fillVerticesAndIndices) -> chỉ nhân CC_PMatrix như shader *_noMVP.
    var VSH = [
        '#ifdef GL_ES',
        '#define MD_HP highp',
        '#else',
        '#define MD_HP',
        '#endif',
        'attribute MD_HP vec4 a_position;',
        'attribute MD_HP vec2 a_texCoord;',
        'attribute vec4 a_color;',
        'varying vec4 v_color;',
        'varying MD_HP vec2 v_uv;',
        'void main() {',
        '    gl_Position = CC_PMatrix * a_position;',
        '    v_color = a_color;',
        '    v_uv = a_texCoord;',
        '}'
    ].join('\n');

    var HEAD = [
        '#ifdef GL_ES',
        '#ifdef GL_FRAGMENT_PRECISION_HIGH',
        'precision highp float;',
        '#else',
        'precision mediump float;',
        '#endif',
        '#endif',
        'varying vec4 v_color;',
        'varying vec2 v_uv;',
        'const float PI = 3.141592653589793;',
        'const float TAU = 6.283185307179586;'
    ];
    // texture() / COLOR của Godot ở dạng màu thẳng (u_pma.x: texture nhân sẵn, u_pma.y: màu đỉnh nhân sẵn opacity)
    var SPRITE = [
        'uniform vec2 u_pma;',
        'vec4 gd_unpm(vec4 c, float pma) {',
        '    if (pma > 0.5 && c.a > 0.0) {',
        '        c.rgb /= c.a;',
        '    }',
        '    return c;',
        '}',
        'vec4 gd_vcol() {',
        '    return gd_unpm(v_color, u_pma.y);',
        '}'
    ];
    // fwidth(d) của SDF hộp bo góc (p = UV * size, c = p - tâm, q như shader gốc): grad d theo p rồi đổi sang px màn
    var FWIDTH = [
        'uniform vec4 u_dpx;',
        'float gd_fwidth_box(vec2 c, vec2 q, vec2 size) {',
        '    vec2 g;',
        '    if (q.x > 0.0 && q.y > 0.0) {',
        '        g = sign(c) * q / length(q);',
        '    } else if (q.x > q.y) {',
        '        g = vec2(sign(c.x), 0.0);',
        '    } else {',
        '        g = vec2(0.0, sign(c.y));',
        '    }',
        '    g *= size;',
        '    return abs(dot(g, u_dpx.xy)) + abs(dot(g, u_dpx.zw));',
        '}'
    ];
    function src(parts) {
        var out = [];
        for (var i = 0; i < parts.length; i++) out = out.concat(parts[i]);
        return out.join('\n') + '\n';
    }

    // assets/shaders/cell_bg_round.gdshader:8-41
    var FS_CELL = src([HEAD, SPRITE, FWIDTH, [
        'uniform vec2 size_px;',
        'uniform vec4 corner_radius;',
        'void main() {',
        '    vec2 UV = v_uv;',
        '    vec4 COLOR = gd_vcol() * gd_unpm(texture2D(CC_Texture0, UV), u_pma.x);',
        '    vec2 p = UV * size_px;',
        '    float r;',
        '    bool left = UV.x < 0.5;',
        '    bool top = UV.y < 0.5;',
        '    if (top && left) {',
        '        r = corner_radius.x;',
        '    } else if (top && !left) {',
        '        r = corner_radius.y;',
        '    } else if (!top && !left) {',
        '        r = corner_radius.z;',
        '    } else {',
        '        r = corner_radius.w;',
        '    }',
        '    vec2 half_sz = size_px * 0.5;',
        '    vec2 q = abs(p - half_sz) - (half_sz - vec2(r));',
        '    float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;',
        '    float aa = max(gd_fwidth_box(p - half_sz, q, size_px), 0.0001);',
        '    float coverage = clamp(0.5 - d / aa, 0.0, 1.0);',
        '    COLOR.a *= coverage;',
        '    gl_FragColor = vec4(COLOR.rgb * COLOR.a, COLOR.a);',
        '}'
    ]]);

    // assets/effect/shader/board_outer_glow.gdshader:6-32 (render_mode blend_mix, unshaded)
    var FS_GLOW = src([HEAD, SPRITE, [
        'uniform sampler2D glow_profile;',
        'uniform vec2 glow_profile_on;',
        'uniform vec2 panel_size_px;',
        'uniform vec2 board_size_px;',
        'uniform float corner_radius_px;',
        'uniform float profile_span_px;',
        'float rounded_rect_distance(vec2 point, vec2 half_size, float radius) {',
        '    float safe_radius = clamp(radius, 0.0, min(half_size.x, half_size.y));',
        '    vec2 offset = abs(point) - (half_size - vec2(safe_radius));',
        '    return length(max(offset, vec2(0.0))) + min(max(offset.x, offset.y), 0.0) - safe_radius;',
        '}',
        'void main() {',
        '    vec2 UV = v_uv;',
        '    vec4 COLOR = gd_vcol() * gd_unpm(texture2D(CC_Texture0, UV), u_pma.x);',
        '    vec4 canvas_color = COLOR;',
        '    vec2 pixel = UV * panel_size_px;',
        '    vec2 centered = pixel - panel_size_px * 0.5;',
        '    float distance_to_board = rounded_rect_distance(centered, board_size_px * 0.5, corner_radius_px);',
        '    float profile_v = 1.0 - distance_to_board / max(profile_span_px, 0.0001);',
        '    if (profile_v >= 0.0 && profile_v <= 1.0) {',
        '        vec4 profile_color = vec4(0.0);',
        '        if (glow_profile_on.x > 0.5) {',
        '            profile_color = gd_unpm(texture2D(glow_profile, vec2(0.5, profile_v)), glow_profile_on.y);',
        '        }',
        '        COLOR = canvas_color * profile_color;',
        '    } else {',
        '        COLOR = vec4(0.0);',
        '    }',
        '    gl_FragColor = vec4(COLOR.rgb * COLOR.a, COLOR.a);',
        '}'
    ]]);

    // assets/effect/shader/fx_uv_scroll.gdshader:6-111 (render_mode blend_premul_alpha). Nhánh add_mode (đọc
    // screen_texture, :101-107) không port: mọi material gốc đặt add_mode = false (home_page / rank_activity_page).
    var FS_SCROLL = src([HEAD, SPRITE, [
        'uniform float u_time;',
        'const float KILL_A = 0.00025;',
        'const float EPS = 0.0001;',
        'uniform vec2 scroll_speed;',
        'uniform vec2 uv_scale;',
        'uniform float base_rotation;',
        'uniform vec2 base_uv_offset;',
        'uniform float base_repeat;',
        'uniform sampler2D mask_texture;',
        'uniform vec2 mask_texture_on;',
        'uniform float mask_rotation;',
        'uniform vec2 mask_scale;',
        'uniform vec2 mask_offset;',
        'uniform vec2 mask_uv_offset;',
        'uniform float mask_repeat;',
        'uniform float mask_strength;',
        'uniform float mask_invert;',
        'uniform float mask_luminance;',
        'uniform float alpha_cut;',
        'uniform float black_transparent_threshold;',
        'uniform float invisible_epsilon;',
        'vec2 rotate_at_center(vec2 uv, float degrees_ccw) {',
        '    float rad = radians(degrees_ccw);',
        '    float c = cos(rad);',
        '    float s = sin(rad);',
        '    vec2 p = uv - vec2(0.5);',
        '    return vec2(p.x * c - p.y * s, p.x * s + p.y * c) + vec2(0.5);',
        '}',
        'vec2 wrap_uv(vec2 uv, bool do_repeat) {',
        '    if (do_repeat) {',
        '        return fract(uv);',
        '    }',
        '    return clamp(uv, vec2(0.0), vec2(1.0));',
        '}',
        'void main() {',
        '    vec2 UV = v_uv;',
        '    vec4 item_modulate = gd_vcol();',
        '    vec2 b_uv = wrap_uv(',
        '        rotate_at_center(UV, base_rotation) * uv_scale + scroll_speed * u_time + base_uv_offset,',
        '        base_repeat > 0.5',
        '    );',
        '    vec4 ta = gd_unpm(texture2D(CC_Texture0, b_uv), u_pma.x);',
        '    vec2 m_uv = wrap_uv(',
        '        rotate_at_center(UV, mask_rotation) * uv_scale * mask_scale + mask_offset + mask_uv_offset,',
        '        mask_repeat > 0.5',
        '    );',
        '    vec4 ms = vec4(0.0);',
        '    if (mask_texture_on.x > 0.5) {',
        '        ms = gd_unpm(texture2D(mask_texture, m_uv), mask_texture_on.y);',
        '    }',
        '    float mk = max(max(ms.r, ms.g), ms.b);',
        '    float m0 = mask_luminance > 0.5 ? (ms.a * mk) : ms.a;',
        '    m0 = clamp(m0 * mask_strength, 0.0, 1.0);',
        '    if (m0 <= (black_transparent_threshold + EPS)) {',
        '        m0 = 0.0;',
        '    }',
        '    m0 = mix(m0, 1.0 - m0, mask_invert);',
        '    float m = min(m0, ta.a);',
        '    float shape = clamp(ta.a - m, 0.0, 1.0);',
        '    vec3 rgb = ta.rgb * item_modulate.rgb;',
        '    float a = shape * item_modulate.a;',
        '    if (a < KILL_A) {',
        '        discard;',
        '    }',
        '    float a_need = max(alpha_cut, 0.0) + max(invisible_epsilon, 0.0) + KILL_A;',
        '    if (a < a_need) {',
        '        discard;',
        '    }',
        '    float luma = max(max(rgb.r, rgb.g), rgb.b);',
        '    if (luma <= max(black_transparent_threshold, 0.0) + 0.001) {',
        '        discard;',
        '    }',
        '    gl_FragColor = vec4(rgb * a, a);',
        '}'
    ]]);

    // assets/shaders/soft_shadow_blur.gdshader:28-62 (fwidth(uv_content) = (|du/dX|+|du/dY|, |dv/dX|+|dv/dY|) / scale)
    var FS_SOFT = src([HEAD, SPRITE, [
        'uniform vec4 u_dpx;',
        'uniform float blur_px;',
        'uniform float content_scale;',
        'const int GRID = 7;',
        'const float GRID_HALF = float(GRID - 1) * 0.5;',
        'void main() {',
        '    vec2 UV = v_uv;',
        '    vec4 COLOR = gd_vcol() * gd_unpm(texture2D(CC_Texture0, UV), u_pma.x);',
        '    vec2 uv_content = (UV - vec2(0.5)) / max(content_scale, 0.0001) + vec2(0.5);',
        '    vec2 uv_per_px = (abs(u_dpx.xy) + abs(u_dpx.zw)) / max(content_scale, 0.0001);',
        '    float radius = max(blur_px, 0.0);',
        '    float sigma = max(radius * 0.5, 0.001);',
        '    float alpha_sum = 0.0;',
        '    float weight_sum = 0.0;',
        '    for (int y = 0; y < GRID; y++) {',
        '        for (int x = 0; x < GRID; x++) {',
        '            vec2 grid_pos = vec2(float(x), float(y)) - vec2(GRID_HALF);',
        '            vec2 tap_px = (grid_pos / GRID_HALF) * radius;',
        '            vec2 tap_uv = uv_content + tap_px * uv_per_px;',
        '            vec2 inside_xy = step(vec2(0.0), tap_uv) * step(tap_uv, vec2(1.0));',
        '            float weight = exp(-dot(tap_px, tap_px) / (2.0 * sigma * sigma));',
        '            alpha_sum += texture2D(CC_Texture0, tap_uv).a * inside_xy.x * inside_xy.y * weight;',
        '            weight_sum += weight;',
        '        }',
        '    }',
        '    COLOR = vec4(COLOR.rgb, alpha_sum / max(weight_sum, 0.0001) * COLOR.a);',
        '    gl_FragColor = vec4(COLOR.rgb * COLOR.a, COLOR.a);',
        '}'
    ]]);

    // assets/shaders/avatar_round_corner.gdshader:8-29
    var FS_AVATAR = src([HEAD, SPRITE, FWIDTH, [
        'uniform vec2 size_px;',
        'uniform float radius_px;',
        'void main() {',
        '    vec2 UV = v_uv;',
        '    vec4 COLOR = gd_vcol() * gd_unpm(texture2D(CC_Texture0, UV), u_pma.x);',
        '    vec4 col = gd_unpm(texture2D(CC_Texture0, UV), u_pma.x);',
        '    vec2 p = UV * size_px;',
        '    vec2 half_size = size_px * 0.5;',
        '    float r = min(radius_px, min(half_size.x, half_size.y));',
        '    vec2 q = abs(p - half_size) - (half_size - vec2(r));',
        '    float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;',
        '    float w = max(gd_fwidth_box(p - half_size, q, size_px), 0.0001);',
        '    float aa = 1.0 - smoothstep(-w, w, d);',
        '    col.a *= aa;',
        '    COLOR = vec4(col.rgb, col.a * COLOR.a);',
        '    gl_FragColor = vec4(COLOR.rgb * COLOR.a, COLOR.a);',
        '}'
    ]]);

    // assets/effect/shader/combined_simplified_fire.gdshader:2-262 (render_mode unshaded = blend_mix); bản nhúng
    // assets/prefab/btn_with_tag.tscn#Shader_yosfi trùng từng byte (chỉ khác tham số material). final_alpha (:249) gốc
    // tính mà không dùng -> bỏ.
    var FS_FIRE = src([HEAD, SPRITE, [
        'uniform float u_time;',
        'uniform vec4 outer_color;',
        'uniform vec4 inner_color;',
        'uniform float global_speed;',
        'uniform float outer_join_melt;',
        'uniform float inner_join_melt;',
        'uniform float edge_softness;',
        'const float GROUP_ASPECT = 2.40000003576287;',
        'const int FIRE_COUNT = 6;',
        'const int MAX_PARTICLES = 32;',
        'const float REFERENCE_BASE_WIDTH = 0.38;',
        'float hash_seeded(float value, float seed_value) {',
        '    float seeded_value = value + seed_value * 19.19;',
        '    return fract(sin(seeded_value * 127.1 + 311.7) * 43758.5453);',
        '}',
        'float smooth_min_field(float first, float second, float radius) {',
        '    if (radius <= 0.0001) {',
        '        return min(first, second);',
        '    }',
        '    float factor = clamp(0.5 + 0.5 * (second - first) / radius, 0.0, 1.0);',
        '    return mix(second, first, factor) - radius * factor * (1.0 - factor);',
        '}',
        'float ellipse_field(vec2 position, vec2 center, vec2 radius) {',
        '    vec2 safe_radius = max(radius, vec2(0.0001));',
        '    return (length((position - center) / safe_radius) - 1.0) * min(safe_radius.x, safe_radius.y);',
        '}',
        'vec4 base_data(int index) {',
        '    if (index == 0) return vec4(-0.84, -0.145, 0.405, 0.55);',
        '    if (index == 1) return vec4(0.0, -0.04, 0.9, 0.49);',
        '    if (index == 2) return vec4(0.87, 0.07, 0.35, 0.305);',
        '    if (index == 3) return vec4(0.855, 0.0, 0.32, 0.155);',
        '    if (index == 4) return vec4(-0.03, -0.06, 0.675, 0.39);',
        '    return vec4(-0.84, -0.08, 0.265, 0.32);',
        '}',
        'vec4 timing_data(int index) {',
        '    if (index == 0) return vec4(0.5, 529.0, 0.085, 14.0);',
        '    if (index == 1) return vec4(0.5, 0.0, 0.035, 18.0);',
        '    if (index == 2) return vec4(0.5, 278.0, 0.035, 18.0);',
        '    if (index == 3) return vec4(1.0, 160.0, 0.035, 18.0);',
        '    if (index == 4) return vec4(0.5, 160.0, 0.035, 18.0);',
        '    return vec4(1.0, 160.0, 0.11, 18.0);',
        '}',
        'vec4 particle_data(int index) {',
        '    if (index == 0) return vec4(0.095, 0.91, 0.8, 0.7);',
        '    if (index == 1) return vec4(0.16, 0.88, 0.9, 0.9);',
        '    if (index == 2) return vec4(0.135, 0.57, 0.7, 1.1);',
        '    if (index == 3) return vec4(0.10, 0.35, 0.8, 0.9);',
        '    if (index == 4) return vec4(0.09, 0.66, 1.1, 0.8);',
        '    return vec4(0.135, 0.55, 1.7, 0.9);',
        '}',
        'vec4 motion_data(int index) {',
        '    if (index == 0) return vec4(0.06, 0.035, 0.025, 0.12);',
        '    if (index == 1) return vec4(0.06, 0.02, 0.015, 0.105);',
        '    if (index == 2) return vec4(0.02, 0.085, 0.025, 0.11);',
        '    if (index == 3) return vec4(0.06, 0.035, 0.025, 0.125);',
        '    if (index == 4) return vec4(0.06, 0.035, 0.025, 0.10);',
        '    return vec4(0.105, 0.0, 0.01, 0.105);',
        '}',
        'float single_fire_field(vec2 position, int fire_index, float time_value) {',
        '    vec4 base = base_data(fire_index);',
        '    vec4 timing = timing_data(fire_index);',
        '    vec4 particle = particle_data(fire_index);',
        '    vec4 motion = motion_data(fire_index);',
        '    float animation_time = time_value * timing.x;',
        '    float seed_value = timing.y;',
        '    float breathe = 1.0 + sin(animation_time * 0.72 + seed_value * 0.37) * timing.z;',
        '    vec2 base_size = base.zw;',
        '    vec2 animated_base_size = base_size * vec2(1.0 + (breathe - 1.0) * 0.55, breathe);',
        '    float flame_field = ellipse_field(position, base.xy, animated_base_size);',
        '    float horizontal_scale = max(base_size.x / REFERENCE_BASE_WIDTH, 0.25);',
        '    float size_and_count_scale = sqrt(horizontal_scale);',
        '    float effective_particle_count = clamp(ceil(timing.w * size_and_count_scale), 4.0, float(MAX_PARTICLES));',
        '    for (int particle_index_int = 0; particle_index_int < MAX_PARTICLES; particle_index_int++) {',
        '        if (float(particle_index_int) >= effective_particle_count) {',
        '            continue;',
        '        }',
        '        float particle_index = float(particle_index_int);',
        '        float random_a = hash_seeded(particle_index + 3.1, seed_value);',
        '        float random_b = hash_seeded(particle_index + 17.7, seed_value);',
        '        float random_c = hash_seeded(particle_index + 31.9, seed_value);',
        '        float phase = fract(animation_time * mix(0.82, 1.18, random_a) + particle_index / effective_particle_count',
        '            + random_b * 0.25);',
        '        float side = random_c < 0.5 ? -1.0 : 1.0;',
        '        float start_width = base_size.x * mix(0.05, 0.95, random_a);',
        '        float guide_width = start_width * pow(max(1.0 - phase, 0.0), particle.w);',
        '        float sway_envelope = smoothstep(0.15, 1.0, phase);',
        '        float whole_sway = sin(animation_time * mix(0.55, 0.9, random_b) + random_a * TAU) * motion.x',
        '            * horizontal_scale * sway_envelope;',
        '        float branch = (random_b * 2.0 - 1.0) * motion.y * horizontal_scale * smoothstep(0.55, 1.0, phase);',
        '        float local_wobble = sin(phase * TAU * 1.5 + random_c * TAU) * motion.z * horizontal_scale',
        '            * sin(phase * PI);',
        '        vec2 center = vec2(base.x + side * guide_width + whole_sway + branch + local_wobble,',
        '            base.y - base_size.y * 0.48 + phase * particle.y);',
        '        float life_scale = pow(max(1.0 - phase, 0.0), particle.z);',
        '        float radius = particle.x * size_and_count_scale * mix(0.68, 1.32, random_c) * life_scale;',
        '        float ball_field = length(position - center) - radius;',
        '        flame_field = smooth_min_field(flame_field, ball_field, motion.w * size_and_count_scale);',
        '    }',
        '    return flame_field;',
        '}',
        'void main() {',
        '    vec2 UV = v_uv;',
        '    vec4 COLOR = gd_vcol() * gd_unpm(texture2D(CC_Texture0, UV), u_pma.x);',
        '    vec2 position = vec2((UV.x - 0.5) * GROUP_ASPECT, 1.0 - UV.y);',
        '    float time_value = u_time * global_speed;',
        '    float outer_field = 1000.0;',
        '    for (int index = 0; index < 3; index++) {',
        '        outer_field = smooth_min_field(outer_field, single_fire_field(position, index, time_value), outer_join_melt);',
        '    }',
        '    float inner_field = 1000.0;',
        '    for (int index = 3; index < FIRE_COUNT; index++) {',
        '        inner_field = smooth_min_field(inner_field, single_fire_field(position, index, time_value), inner_join_melt);',
        '    }',
        '    float outer_mask = 1.0 - smoothstep(-edge_softness, edge_softness, outer_field);',
        '    float inner_mask = 1.0 - smoothstep(-edge_softness, edge_softness, inner_field);',
        '    vec3 final_color = mix(outer_color.rgb, inner_color.rgb, inner_mask);',
        '    vec4 canvas_color = COLOR;',
        '    COLOR = vec4(final_color, max(outer_color.a * outer_mask, inner_color.a * inner_mask) * canvas_color.a);',
        '    gl_FragColor = vec4(COLOR.rgb * COLOR.a, COLOR.a);',
        '}'
    ]]);

    // assets/effect/shader/ring_glow.gdshader:13-47 (biến "half" đổi tên half_fill: từ khoá dành riêng GLSL ES 1.00)
    var FS_RING_GLOW = src([HEAD, SPRITE, [
        'const float EPS = 0.0001;',
        'uniform float progress;',
        'uniform float start_deg;',
        'uniform float clockwise;',
        'uniform float edge_soft;',
        'void main() {',
        '    vec2 UV = v_uv;',
        '    vec4 COLOR = gd_vcol() * gd_unpm(texture2D(CC_Texture0, UV), u_pma.x);',
        '    vec4 col = gd_unpm(texture2D(CC_Texture0, UV), u_pma.x);',
        '    vec2 p = UV - vec2(0.5);',
        '    float ang = atan(p.x, -p.y);',
        '    if (ang < 0.0) ang += TAU;',
        '    float start = radians(start_deg);',
        '    float rel = clockwise > 0.5 ? (ang - start) : (start - ang);',
        '    rel = mod(rel, TAU);',
        '    if (rel < 0.0) rel += TAU;',
        '    float fill = progress * TAU;',
        '    float half_fill = fill * 0.5;',
        '    float dc = rel - half_fill;',
        '    dc = mod(dc + PI, TAU) - PI;',
        '    float d = abs(dc);',
        '    float mask = 1.0 - smoothstep(half_fill, half_fill + edge_soft, d);',
        '    mask *= step(EPS, fill);',
        '    float a = col.a * mask * COLOR.a;',
        '    COLOR = vec4(col.rgb, a);',
        '    gl_FragColor = vec4(COLOR.rgb * COLOR.a, COLOR.a);',
        '}'
    ]]);

    // assets/effect/shader/ring_progress.gdshader:17-73
    var FS_RING = src([HEAD, SPRITE, [
        'const float EPS = 0.0001;',
        'uniform float progress;',
        'uniform float start_deg;',
        'uniform float clockwise;',
        'uniform float ring_radius;',
        'void main() {',
        '    vec2 UV = v_uv;',
        '    vec4 COLOR = gd_vcol() * gd_unpm(texture2D(CC_Texture0, UV), u_pma.x);',
        '    vec4 col = gd_unpm(texture2D(CC_Texture0, UV), u_pma.x);',
        '    vec2 p = UV - vec2(0.5);',
        '    float r = length(p);',
        '    float ang = atan(p.x, -p.y);',
        '    if (ang < 0.0) ang += TAU;',
        '    float start = radians(start_deg);',
        '    float rel = clockwise > 0.5 ? (ang - start) : (start - ang);',
        '    rel = mod(rel, TAU);',
        '    if (rel < 0.0) rel += TAU;',
        '    float fill = progress * TAU;',
        '    bool in_body = (rel <= fill);',
        '    if (in_body) {',
        '        COLOR = vec4(col.rgb, col.a * COLOR.a * step(EPS, fill));',
        '    } else {',
        '        float d_end = rel - fill;',
        '        float d_start = TAU - rel;',
        '        float ang_gap;',
        '        float ep_ang;',
        '        if (d_end <= d_start) {',
        '            ang_gap = d_end;',
        '            ep_ang = clockwise > 0.5 ? (start + fill) : (start - fill);',
        '        } else {',
        '            ang_gap = d_start;',
        '            ep_ang = start;',
        '        }',
        '        float dr = r - ring_radius;',
        '        float dt = r * ang_gap;',
        '        float dcap = sqrt(dr * dr + dt * dt);',
        '        vec2 dir = vec2(sin(ep_ang), -cos(ep_ang));',
        '        vec2 cap_uv = vec2(0.5) + dir * (ring_radius + dcap);',
        '        vec4 cap_col = gd_unpm(texture2D(CC_Texture0, cap_uv), u_pma.x);',
        '        float a = cap_col.a * COLOR.a * step(EPS, fill);',
        '        COLOR = vec4(cap_col.rgb, a);',
        '    }',
        '    gl_FragColor = vec4(COLOR.rgb * COLOR.a, COLOR.a);',
        '}'
    ]]);

    // assets/shaders/text_drop_shadow.gdshader:14-67 trên quad của CanvasGroup: chỉ phần bóng — phần chữ (original,
    // :61-66) do chính các con vẽ đè lên sau. screen_tex = RenderTexture chụp con; SCREEN_UV = u_rt0.xy + UV.x * u_rt1.xy
    // + UV.y * u_rt1.zw (toạ độ RT, y lên như framebuffer GL); SCREEN_PIXEL_SIZE = u_rt0.zw (1 texel = 1 px framebuffer).
    // shadow_offset gốc đo theo SCREEN_UV y xuống -> đảo dấu y. Gốc không nhân COLOR (modulate) -> bỏ v_color.
    var FS_TEXT_SHADOW = src([HEAD, [
        'uniform vec4 shadow_color;',
        'uniform vec2 shadow_offset;',
        'uniform float blur_px;',
        'uniform float spread_px;',
        'uniform sampler2D u_screen;',
        'uniform vec4 u_rt0;',
        'uniform vec4 u_rt1;',
        'const int GRID = 5;',
        'const float GRID_HALF = float(GRID - 1) * 0.5;',
        'float sample_alpha(vec2 uv) {',
        '    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {',
        '        return 0.0;',
        '    }',
        '    return texture2D(u_screen, uv).a;',
        '}',
        'void main() {',
        '    vec2 texel = u_rt0.zw;',
        '    vec2 screen_uv = u_rt0.xy + v_uv.x * u_rt1.xy + v_uv.y * u_rt1.zw;',
        '    vec2 offset_uv = vec2(shadow_offset.x, -shadow_offset.y) * texel;',
        '    float radius = max(blur_px + spread_px, 0.001);',
        '    float sigma = max(radius * 0.5, 0.001);',
        '    float shadow_alpha = 0.0;',
        '    float weight_sum = 0.0;',
        '    for (int y = 0; y < GRID; y++) {',
        '        for (int x = 0; x < GRID; x++) {',
        '            vec2 grid_pos = vec2(float(x), float(y)) - GRID_HALF;',
        '            vec2 tap_px = (grid_pos / max(GRID_HALF, 0.001)) * radius;',
        '            float w = exp(-dot(tap_px, tap_px) / (2.0 * sigma * sigma));',
        '            shadow_alpha += sample_alpha(screen_uv - offset_uv + tap_px * texel) * w;',
        '            weight_sum += w;',
        '        }',
        '    }',
        '    shadow_alpha /= max(weight_sum, 0.0001);',
        '    vec4 shadow = vec4(shadow_color.rgb, shadow_color.a * shadow_alpha);',
        '    gl_FragColor = vec4(shadow.rgb * shadow.a, shadow.a);',
        '}'
    ]]);

    // ------------------------------------------------------------------ bảng shader
    /**
     * u: [tên, kiểu Godot, mặc định gốc (sau dấu "=" của uniform; thiếu = 0 / false / ảnh trong suốt), tuỳ chọn].
     * Kiểu 'bool' khai báo float trong GLSL (0 / 1): setUniformInt lên uniform bool vướng CCASSERT kiểu của UniformValue.
     * Tuỳ chọn: repeat (sampler repeat_enable), nogl (tham số giữ cho đủ material nhưng nhánh dùng nó không port).
     * pma: có u_pma; dpx: có u_dpx (thay fwidth); time: có u_time; group: quad của CanvasGroup (u_screen, u_rt0, u_rt1).
     */
    var DEFS = {};
    function def(id, path, o) { o.id = id; o.path = path; DEFS[path] = o; return o; }
    def('cell_bg_round', 'assets/shaders/cell_bg_round.gdshader', {
        fs: FS_CELL, pma: true, dpx: true,
        u: [['size_px', 'vec2', [95, 95]], ['corner_radius', 'vec4', [10, 10, 10, 10]]]
    });
    def('board_outer_glow', 'assets/effect/shader/board_outer_glow.gdshader', {
        fs: FS_GLOW, pma: true,
        u: [['glow_profile', 'sampler2D', null], ['panel_size_px', 'vec2', [1136, 1136]],
            ['board_size_px', 'vec2', [1008, 1008]], ['corner_radius_px', 'float', 30], ['profile_span_px', 'float', 64]]
    });
    def('fx_uv_scroll', 'assets/effect/shader/fx_uv_scroll.gdshader', {
        fs: FS_SCROLL, pma: true, time: true,
        u: [['scroll_speed', 'vec2', [0, 0]], ['uv_scale', 'vec2', [1, 1]], ['base_rotation', 'float', 0],
            ['base_uv_offset', 'vec2', [0, 0]], ['base_repeat', 'bool', true],
            ['mask_texture', 'sampler2D', null, { repeat: true }], ['mask_rotation', 'float', 0],
            ['mask_scale', 'vec2', [1, 1]], ['mask_offset', 'vec2', [0, 0]], ['mask_uv_offset', 'vec2', [0, 0]],
            ['mask_repeat', 'bool', true], ['mask_strength', 'float', 1], ['mask_invert', 'float', 0],
            ['mask_luminance', 'bool', true], ['add_mode', 'bool', false, { nogl: true }], ['alpha_cut', 'float', 0],
            ['black_transparent_threshold', 'float', 0], ['invisible_epsilon', 'float', 0]]
    });
    def('soft_shadow_blur', 'assets/shaders/soft_shadow_blur.gdshader', {
        fs: FS_SOFT, pma: true, dpx: true,
        u: [['blur_px', 'float', 6], ['content_scale', 'float', 1]]
    });
    def('avatar_round_corner', 'assets/shaders/avatar_round_corner.gdshader', {
        fs: FS_AVATAR, pma: true, dpx: true,
        u: [['size_px', 'vec2', [155, 155]], ['radius_px', 'float', 20]]
    });
    def('combined_simplified_fire', 'assets/effect/shader/combined_simplified_fire.gdshader', {
        fs: FS_FIRE, pma: true, time: true,
        u: [['outer_color', 'vec4', [0.9647059, 0.44313726, 0.30980393, 1]],
            ['inner_color', 'vec4', [1, 0.54999995, 0.39999998, 1]], ['global_speed', 'float', 1],
            ['outer_join_melt', 'float', 0.06], ['inner_join_melt', 'float', 0.04], ['edge_softness', 'float', 0.004]]
    });
    def('text_drop_shadow', 'assets/shaders/text_drop_shadow.gdshader', {
        fs: FS_TEXT_SHADOW, group: true,
        u: [['shadow_color', 'vec4', [0, 0, 0, 0]], ['shadow_offset', 'vec2', [0, 0]], ['blur_px', 'float', 0],
            ['spread_px', 'float', 0]]
    });
    def('ring_glow', 'assets/effect/shader/ring_glow.gdshader', {
        fs: FS_RING_GLOW, pma: true,
        u: [['progress', 'float', 1], ['start_deg', 'float', 0], ['clockwise', 'bool', true], ['edge_soft', 'float', 0.12]]
    });
    def('ring_progress', 'assets/effect/shader/ring_progress.gdshader', {
        fs: FS_RING, pma: true,
        u: [['progress', 'float', 1], ['start_deg', 'float', 0], ['clockwise', 'bool', true], ['ring_radius', 'float', 0.413]]
    });
    // shader nhúng trong .tscn ("<scene>#<id>") trùng nội dung một file .gdshader
    var ALIAS = {
        'assets/prefab/btn_with_tag.tscn#Shader_yosfi': 'assets/effect/shader/combined_simplified_fire.gdshader'
    };
    // Không với tới ở nhóm A/B control: cell_bg_round_hard (cell_view.gd:175/192, chỉ khi game_grid_ui single line —
    // board_view.gd:452-453/498), board_outer_glow_tab (board_outer_glow.gd:231, chỉ khi thanh mèo kề bàn —
    // base_game_page.gd:6984-6991, normal_top_ui_config.gd:130-132 nhóm 8 / 9; control = 6).

    // ------------------------------------------------------------------ giá trị uniform (thuần)
    function defOf(key) { return key ? DEFS[ALIAS[key] || key] || null : null; }
    function matOf(node) {
        var m = node && node.P && node.P.material && node.res ? node.res(node.P.material) : null;
        return m && m.k === 'mat' ? m : null;
    }
    /** Khoá shader của material trên node: đường dẫn .gdshader hoặc "<scene>#<id>" (shader nhúng); null nếu không có. */
    function keyOf(node) {
        var m = matOf(node);
        var s = m && m.shader ? node.res(m.shader) : null;
        return s ? (s.path || s.inline || null) : null;
    }
    var _texObj = {}, _texN = 0;
    function arrOf(v) {
        if (!v || typeof v !== 'object') return null;
        if (v.c && v.c.length) return v.c;                                 // Color {c}
        if (v.v && v.v.length) return v.v;                                 // {t: 'Vector4', v}
        if (typeof v.length === 'number') return v;                         // [x, y(, z, w)]
        if (typeof v.x === 'number') return v.w !== undefined ? [v.x, v.y, v.z, v.w] : [v.x, v.y];
        return null;
    }
    /** Giá trị Godot (dạng JSON layout / setShaderParam) -> giá trị uniform theo kiểu; undefined nếu không đọc được. */
    function norm(t, v, node) {
        if (v === undefined || v === null) return undefined;
        if (t === 'float') return typeof v === 'number' ? v : typeof v === 'boolean' ? (v ? 1 : 0) : undefined;
        if (t === 'bool') return typeof v === 'boolean' || typeof v === 'number' ? (v ? 1 : 0) : undefined;
        if (t === 'sampler2D') {
            if (typeof v === 'string') return v.replace(/^res:\/\//, '');
            if (typeof cc !== 'undefined' && cc.Texture2D && v instanceof cc.Texture2D) {
                if (!v._mdshTex) { v._mdshTex = 'tex#' + (++_texN); _texObj[v._mdshTex] = v; }
                return v._mdshTex;
            }
            var r = v.$ !== undefined ? (node && node.res ? node.res(v) : null) : v;
            // gtex1 / gtex2: GradientTexture nướng sẵn (tools/md_gradtex.py)
            return r && (r.k === 'tex' || r.k === 'atex' || r.k === 'gtex1' || r.k === 'gtex2') && r.path ? r.path : undefined;
        }
        var a = typeof v === 'number' ? [v, v, v, v] : arrOf(v);
        if (!a) return undefined;
        if (t === 'vec2') return a.length >= 2 ? [+a[0], +a[1]] : undefined;
        if (t === 'vec4') return a.length >= 3 ? [+a[0], +a[1], +a[2], a.length > 3 ? +a[3] : 1] : undefined;
        return undefined;
    }
    /**
     * Giá trị uniform của node: set_shader_parameter riêng node (node._shp) > tham số material trong .tscn > mặc định
     * của uniform trong shader. Trả {key, id, vals: {tên: số | [..] | đường dẫn ảnh | null}} hoặc null.
     */
    function uniforms(node) {
        if (!node) return null;
        if (node.lazy && node.real) node = node.real;
        var key = keyOf(node), d = defOf(key);
        if (!d) return null;
        var m = matOf(node), shp = node._shp || {}, prm = m.params || {}, out = {};
        for (var i = 0; i < d.u.length; i++) {
            var u = d.u[i], v = norm(u[1], shp[u[0]], node);
            if (v === undefined) v = norm(u[1], prm[u[0]], node);
            if (v === undefined) v = norm(u[1], u[2], node);
            out[u[0]] = v === undefined ? null : v;
        }
        return { key: key, id: d.id, vals: out };
    }
    function q4(x) { return x === 0 || !isFinite(x) ? 0 : +x.toPrecision(4); }
    /**
     * dUV / d(px framebuffer) của một sprite cocos (thay dFdx / dFdy): m = [a, b, c, d] của nodeToWorld (x' = a x + c y,
     * y' = b x + d y), cs = contentSize (điểm), tr = cỡ khung trong texture (px), tp = cỡ texture (px), sx / sy = px
     * framebuffer trên điểm thiết kế (cc.view.getScaleX/Y). Trả [du/dX, dv/dX, du/dY, dv/dY] (v xuống, X / Y px màn).
     */
    function dpxOf(m, cs, tr, tp, sx, sy) {
        var a = m[0], b = m[1], c = m[2], d = m[3], det = a * d - b * c;
        if (!det || !cs[0] || !cs[1] || !tp[0] || !tp[1] || !sx || !sy) return [0, 0, 0, 0];
        var dudl = (tr[0] / tp[0]) / cs[0], dvdl = -(tr[1] / tp[1]) / cs[1];
        return [dudl * d / (det * sx), dvdl * -b / (det * sx), dudl * -c / (det * sy), dvdl * a / (det * sy)];
    }
    /**
     * Rect của CanvasGroup (hệ toạ độ của group, px Godot, y xuống) = bao rect các con Control đang hiện (theo vị trí,
     * pivot, scale, xoay) nới fit_margin (mặc định 10 của CanvasGroup). [x0, y0, x1, y1]; null nếu không có con.
     */
    function groupRect(n) {
        if (n.lazy) return null;
        var fm = typeof n.P.fit_margin === 'number' ? n.P.fit_margin : 10, r = null;
        for (var i = 0; i < n.gChildren.length; i++) {
            var c = n.gChildren[i];
            if (c.lazy || !c.gvis || c.isLayer || !c.isControl || !(c.gw > 0 && c.gh > 0)) continue;
            var pv = c.pivot(), cs = Math.cos(c.grot), sn = Math.sin(c.grot);
            var pts = [[0, 0], [c.gw, 0], [0, c.gh], [c.gw, c.gh]];
            for (var k = 0; k < 4; k++) {
                var x = (pts[k][0] - pv[0]) * c.gsx, y = (pts[k][1] - pv[1]) * c.gsy;
                var gx = c.gx + pv[0] + x * cs - y * sn, gy = c.gy + pv[1] + x * sn + y * cs;
                if (!r) r = [gx, gy, gx, gy];
                else { r[0] = Math.min(r[0], gx); r[1] = Math.min(r[1], gy); r[2] = Math.max(r[2], gx); r[3] = Math.max(r[3], gy); }
            }
        }
        return r ? [r[0] - fm, r[1] - fm, r[2] + fm, r[3] + fm] : null;
    }

    // ------------------------------------------------------------------ GL (JSB)
    var _time = 0;
    var _progs = {}, _pool = {}, _priv = [], _live = [], _uid = 0, _rr = 0, _warned = {}, _white = null, _hooked = false;
    function log(s) { if (typeof cc !== 'undefined' && cc.log) cc.log(s); }
    function warnOnce(k, s) { if (_warned[k]) return; _warned[k] = 1; log(s); }
    function glOK() {
        return typeof cc !== 'undefined' && !!cc.GLProgram && !!cc.GLProgramState && !!cc.GLProgramState.create &&
            !!cc.RenderTexture && typeof gl !== 'undefined';
    }
    function valid(o) { return !!o && (!cc.sys || !cc.sys.isObjectValid || cc.sys.isObjectValid(o)); }
    // GLProgramState trong JSB 3.17 không có retain / release (cocos2d_specifics.cpp chỉ gắn cho Node, GLProgram,
    // Texture2D...); js_cocos2dx_retain chỉ ép proxy về cocos2d::Ref* nên mượn hàm của cc.Node.
    function refFn(o, name) { return typeof o[name] === 'function' ? o[name] : cc.Node.prototype[name]; }
    function retainRef(o) { refFn(o, 'retain').call(o); }
    function releaseRef(o) { refFn(o, 'release').call(o); }

    /** Program theo shader (một lần mỗi context); lỗi biên dịch: null + log (kèm log GLSL), node giữ cách vẽ mặc định. */
    function program(d) {
        var p = _progs[d.id];
        if (p !== undefined) return p;
        p = null;
        try {
            var g = new cc.GLProgram();
            if (g.initWithString(VSH, d.fs) && g.link()) {
                g.updateUniforms();
                retainRef(g);
                p = g;
            } else {
                log('MDShader: loi bien dich ' + d.id + ': ' + g.getVertexShaderLog() + ' | ' + g.getFragmentShaderLog());
            }
        } catch (x) { log('MDShader: loi tao program ' + d.id + ': ' + x); }
        _progs[d.id] = p;
        return p;
    }
    /** Texture trắng 2x2 của cocos (Sprite::setTexture(nullptr)) — UV 0..1 cho ColorRect + sampler chưa có ảnh. */
    function white() {
        if (_white && valid(_white)) return _white;
        _white = new cc.Sprite().getTexture();
        return _white;
    }
    function texOf(path) {
        if (!path) return null;
        if (_texObj[path]) return valid(_texObj[path]) ? _texObj[path] : null;
        var f = typeof MDArt !== 'undefined' ? MDArt.frame(path) : null;
        return f ? f.getTexture() : null;
    }
    function isPot(n) { return n > 0 && (n & (n - 1)) === 0; }
    function setU(st, t, name, v) {
        if (v === null || v === undefined) return;
        if (t === 'float' || t === 'bool') st.setUniformFloat(name, v);
        else if (t === 'vec2') st.setUniformVec2(name, { x: v[0], y: v[1] });
        else if (t === 'vec4') st.setUniformVec4(name, { x: v[0], y: v[1], z: v[2], w: v[3] });
    }
    /** Đặt mọi uniform của shader lên state (tham số + u_pma / u_dpx / u_time). */
    function fill(st, d, vals, eng) {
        for (var i = 0; i < d.u.length; i++) {
            var u = d.u[i], o = u[3] || {}, v = vals[u[0]];
            if (o.nogl) continue;
            if (u[1] !== 'sampler2D') { setU(st, u[1], u[0], v); continue; }
            var tex = texOf(v);
            if (v && !tex) warnOnce('t' + v, 'MDShader: thieu anh ' + v);
            // repeat_enable của sampler gốc: GLES2 chỉ lặp được ảnh cạnh luỹ thừa 2 (ảnh khác giữ CLAMP_TO_EDGE)
            if (tex && o.repeat && isPot(tex.getPixelsWide()) && isPot(tex.getPixelsHigh())) {
                tex.setTexParameters(gl.LINEAR, gl.LINEAR, gl.REPEAT, gl.REPEAT);
            }
            st.setUniformTexture(u[0], tex || white());
            setU(st, 'vec2', u[0] + '_on', [tex ? 1 : 0, tex && tex.hasPremultipliedAlpha() ? 1 : 0]);
        }
        if (d.pma) setU(st, 'vec2', 'u_pma', eng.u_pma);
        if (d.dpx) setU(st, 'vec4', 'u_dpx', eng.u_dpx);
        if (d.time) st.setUniformFloat('u_time', _time);
    }

    /**
     * GLProgramState mới (đã retain) với sampler đã làm sạch. cocos 3.17 không khởi tạo union UniformValue::_value
     * (CCGLProgramState.cpp: hai constructor bỏ trống, init() chép bản tạm trên stack vào map): sampler của state mới
     * mang con trỏ texture RÁC, setUniformTexture lần đầu release() con trỏ đó = trừ 1 vào một ô nhớ bất kỳ (refcount
     * của sprite / texture đang sống, nửa thấp của một con trỏ...) -> SIGSEGV bất định về sau, địa chỉ lỗi dạng
     * (bội của 8) - 1. setUniformVec4 ghi 0 lên 16 byte đầu union (textureId, textureUnit, texture) trước (CCASSERT kiểu
     * chỉ có khi COCOS2D_DEBUG) -> setTexture chỉ còn release(nullptr). Bản cocos trong repo đã vá thẳng; bước này giữ
     * cho APK build trước bản vá.
     */
    var ZERO4 = { x: 0, y: 0, z: 0, w: 0 };
    function newState(d, prog) {
        var st = cc.GLProgramState.create(prog);
        if (!st) return null;
        retainRef(st);
        for (var i = 0; i < d.u.length; i++) if (d.u[i][1] === 'sampler2D') st.setUniformVec4(d.u[i][0], ZERO4);
        if (d.group) st.setUniformVec4('u_screen', ZERO4);
        return st;
    }

    // Kho state dùng chung: khoá = shader + giá trị uniform (+ uid với quad CanvasGroup — mỗi nhóm một RenderTexture)
    function poolGet(d, key, vals, eng) {
        var p = _pool[key];
        if (p && valid(p.st)) { p.n++; return p; }
        var prog = program(d);
        if (!prog) return null;
        var st = newState(d, prog);
        if (!st) return null;
        fill(st, d, vals, eng);
        if (d.group) {
            // chưa chụp lần nào: quad cỡ 0 (applyGroup) nên texture trắng này không bao giờ lên màn
            st.setUniformTexture('u_screen', white());
            setU(st, 'vec4', 'u_rt0', [0, 0, 0, 0]);
            setU(st, 'vec4', 'u_rt1', [0, 0, 0, 0]);
        }
        p = _pool[key] = { key: key, st: st, n: 1, def: d };
        return p;
    }
    /** State riêng của một node (không vào kho, không ai nhập chung); nhả như state kho khi node bỏ (poolPut). */
    function privGet(d, key, vals, eng) {
        var prog = program(d);
        if (!prog) return null;
        var st = newState(d, prog);
        if (!st) return null;
        fill(st, d, vals, eng);
        var p = { key: key, st: st, n: 1, def: d, priv: true };
        _priv.push(p);
        return p;
    }
    function poolPut(p) {
        if (!p || --p.n > 0) return;
        if (_pool[p.key] === p) delete _pool[p.key];
        if (p.priv) { var k = _priv.indexOf(p); if (k >= 0) _priv.splice(k, 1); }
        try { if (valid(p.st)) releaseRef(p.st); } catch (x) { /* state đã nhả */ }
    }

    /** Cờ nhân sẵn của sprite: [texture nhân sẵn alpha, màu đỉnh nhân opacity]. */
    function pmaOf(s) {
        var t = s.getTexture();
        return [t && t.hasPremultipliedAlpha() ? 1 : 0, s.isOpacityModifyRGB() ? 1 : 0];
    }
    function viewInfo() {
        var v = cc.view, r = v.getViewPortRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height, sx: v.getScaleX(), sy: v.getScaleY() };
    }
    function measure(e) {
        var s = e.spr, A = s.getNodeToWorldTransform(), cs = s.getContentSize(), tr = s.getTextureRect(), t = s.getTexture();
        var V = viewInfo(), csf = cc.director.getContentScaleFactor ? cc.director.getContentScaleFactor() : 1;
        var d = dpxOf([A.a, A.b, A.c, A.d], [cs.width, cs.height], [tr.width * csf, tr.height * csf],
            [t ? t.getPixelsWide() : 0, t ? t.getPixelsHigh() : 0], V.sx, V.sy);
        return [q4(d[0]), q4(d[1]), q4(d[2]), q4(d[3])];
    }
    /** Chữ ký số (không cấp phát) của phần Jacobian đổi được phía JS: cỡ + scale / xoay dọc chuỗi cha Godot. */
    function sigOf(n) {
        var s = n.gw * 1.31 + n.gh * 2.17, k = 1;
        for (var p = n; p; p = p.gParent) {
            k += 0.618;
            s += k * (p.gsx * 3.7 + p.gsy * 5.3 + p.grot * 7.9);
            if (p.isLayer) break;
        }
        return s;
    }

    /**
     * Gắn (lại) state theo giá trị uniform hiện tại. Khoá đổi: state chỉ node này dùng thì sửa uniform tại chỗ (tham số
     * chạy theo animation không tạo state mới mỗi khung), không thì lấy / tạo state khác trong kho. force: gắn lại vào
     * sprite dù khoá không đổi (sprite mới).
     */
    function sync(e, force) {
        if (!e.spr) return;
        var U = uniforms(e.node);
        if (!U) return;
        var d = e.def, eng = {};
        if (d.pma) eng.u_pma = pmaOf(e.spr);
        if (d.dpx) eng.u_dpx = e.dpx || (e.dpx = measure(e));
        var key = d.id + '|' + JSON.stringify(U.vals) + '|' + JSON.stringify(eng) + (d.group ? '|' + e.uid : '');
        var p = e.p;
        if (p && !valid(p.st)) { p.n = 1; poolPut(p); p = e.p = null; }
        if (!p || p.key !== key) {
            if (p && p.priv) {
                // state riêng: ghi uniform tại chỗ
                fill(p.st, d, U.vals, eng);
                p.key = key;
            } else if (p && p.n === 1 && !_pool[key]) {
                fill(p.st, d, U.vals, eng);
                if (_pool[p.key] === p) delete _pool[p.key];
                p.key = key;
                _pool[key] = p;
            } else if (p && p.n > 1 && !_pool[key]) {
                // state đang dùng chung mà khoá đổi sang khoá chưa có (dpx theo scale đang chạy animation: BgPanel của ô
                // trong CrossOutAppear, ô thật + ô sao đồng nhịp lại nhập chung khoá mới) -> tách MỘT state riêng không vào
                // kho, từ đó ghi tại chỗ. Trước đây mỗi khung tạo GLProgramState mới cho mỗi nhóm ô = rác native mỗi khung
                // (SIGSEGV bất định). Khoá mới đã có trong kho (cùng tham số) thì vẫn nhập chung như cũ.
                var pp = privGet(d, key, U.vals, eng);
                if (!pp) return;
                poolPut(p);
                e.p = p = pp;
                force = true;
            } else {
                var np = poolGet(d, key, U.vals, eng);
                if (!np) return;
                if (p) poolPut(p);
                e.p = p = np;
                force = true;
            }
        }
        if (!force) return;
        for (var i = 0; i < e.sprs.length; i++) {
            e.sprs[i].setGLProgramState(p.st);
            e.sprs[i].setBlendFunc(cc.ONE, cc.ONE_MINUS_SRC_ALPHA);
        }
    }
    function remeasure(e) {
        var d = measure(e);
        if (!e.dpx || d.join() !== e.dpx.join()) { e.dpx = d; sync(e); }
    }

    /** Gắn shader lên phần vẽ (một hoặc nhiều sprite) của node. */
    function bind(e, dr, sprs) {
        var n = e.node;
        e.dr = dr; e.sprs = sprs; e.spr = sprs[0]; e.dpx = null; e.fresh = 2;
        for (var i = 0; i < sprs.length; i++) {
            var s = sprs[i];
            s._mdshNode = n;
            if (!s._mdshWrap) {
                // MDLayout đổi khung bằng setSpriteFrame (texture đổi -> cocos đặt lại blend + opacityModifyRGB)
                s._mdshWrap = true;
                s.setSpriteFrame = wrapFrame(s.setSpriteFrame);
            }
        }
        if (dr !== sprs[0] && !dr._mdshWrap && typeof dr.resize === 'function') {
            // 9-slice: resize dựng lại các mảnh -> gắn lại state cho mảnh mới
            dr._mdshWrap = true;
            dr.resize = wrapResize(dr.resize);
        }
        if (_live.indexOf(e) < 0) _live.push(e);
        sync(e, true);
    }
    function wrapFrame(orig) {
        return function () {
            var r = orig.apply(this, arguments);
            if (typeof MDShader !== 'undefined' && MDShader._frameChanged) MDShader._frameChanged(this);
            return r;
        };
    }
    function wrapResize(orig) {
        return function () {
            var r = orig.apply(this, arguments);
            if (typeof MDShader !== 'undefined' && MDShader._slice9Changed) MDShader._slice9Changed(this);
            return r;
        };
    }
    function frameChanged(s) {
        var n = s._mdshNode, e = n && n._mdsh;
        if (!e || e.dr !== s) return;
        s.setBlendFunc(cc.ONE, cc.ONE_MINUS_SRC_ALPHA);
        e.dpx = null;
        e.fresh = 2;                  // DRAW đặt scale SAU setSpriteFrame -> đo lại ở 2 khung sau
        sync(e);
    }
    function slice9Changed(s9) {
        var n = s9._mdshNode, e = n && n._mdsh;
        if (!e || e.dr !== s9) return;
        e.sprs = s9._sp.slice();
        e.spr = e.sprs[0] || null;
        e.dpx = null;
        e.fresh = 2;
        if (!e.spr) return;
        for (var i = 0; i < e.sprs.length; i++) e.sprs[i]._mdshNode = n;
        sync(e, true);
    }
    function drop(e) {
        var i = _live.indexOf(e);
        if (i >= 0) _live.splice(i, 1);
        if (e.p) poolPut(e.p);
        e.p = null;
        if (e.node._mdsh === e) e.node._mdsh = null;
        if (e.onResized) { try { e.node.off('resized', e.onResized); } catch (x) { /* node đã chết */ } }
    }

    /**
     * ColorRect: LayerColor -> sprite trắng 2x2 kéo giãn (UV 0..1 trên rect). Thay qua MDLayout._setDraw (gỡ LayerColor,
     * gắn z + self_modulate) rồi _setDraw gọi lại applyTo với sprite. DRAW.ColorRect (MDLayout.js) các lượt sau làm việc
     * trên this._dr: đặt _base (màu ColorRect) + setContentSize (giãn) + _selfTint — sprite mang đủ các trường đó.
     */
    function replaceColorRect(e) {
        var n = e.node, L = MDLayout;
        var sp = new cc.Sprite();
        sp.setTextureRect(cc.rect(0, 0, 2, 2));
        sp.setAnchorPoint(0, 0);
        sp.setPosition(0, 0);
        sp.setContentSize(Math.max(0, n.gw), Math.max(0, n.gh));
        sp._base = L.colorOf(n.P.color, [1, 1, 1, 1]);
        sp._selfTint = function (sm) {
            var c0 = sp._base || [1, 1, 1, 1];
            sp.setColor(L.cc4([c0[0] * sm[0], c0[1] * sm[1], c0[2] * sm[2], 1]));
            sp.setOpacity(L.op([0, 0, 0, c0[3] * sm[3]]));
        };
        n._setDraw(sp);
        return e.dr === sp ? 'ok' : 'fail';
    }
    /** CanvasGroup: quad (sprite trắng 2x2) làm phần vẽ, nằm dưới mọi con; cỡ 0 tới lần chụp đầu. */
    function applyGroup(e) {
        var n = e.node;
        if (e.quad && n._dr === e.quad) { bind(e, e.quad, [e.quad]); return 'ok'; }
        var q = new cc.Sprite();
        q.setTextureRect(cc.rect(0, 0, 2, 2));
        q.setAnchorPoint(0, 0);
        q.setContentSize(0, 0);
        e.quad = q; e.qw = 0;
        n._setDraw(q);
        return e.dr === q ? 'ok' : 'fail';
    }

    /**
     * Track animation "X:material:shader_parameter/<tên>" (MDAnim -> node.setProp) đi qua propSetters của node (như
     * MDHud làm cho theme_override_styles): thành material.set_shader_parameter.
     */
    function materialSetter(v, sub) {
        if (sub && sub.indexOf('shader_parameter/') === 0) {
            MDLayout.setShaderParam(this, sub.substring(17), v);
            return;
        }
        if (sub) return;
        // gán cả material (Godot: tham số riêng theo material cũ mất theo)
        this.P.material = v;
        this._shp = null;
        this.invalidateDraw();
        if (this.onProp) this.onProp('material', v);
        if (typeof MDShader !== 'undefined') MDShader.applyTo(this);
    }
    function installProp(n) {
        if (n.lazy || !n.P) return;
        var ps = n.propSetters || (n.propSetters = {});
        if (!ps.material) ps.material = materialSetter;
    }

    /**
     * ShaderMaterial của node -> state trên phần vẽ hiện tại (node._dr). Trả 'ok', 'nogl' (không có GL: cocos giả),
     * 'unknown' (shader chưa port, log một lần, giữ cách vẽ mặc định), 'unsupported' (kiểu phần vẽ không hỗ trợ),
     * 'nodraw' (chưa có phần vẽ), 'fail', hoặc null (node không mang ShaderMaterial).
     */
    function applyTo(node) {
        if (!node || node.lazy) return null;
        var key = keyOf(node);
        if (!key) return null;
        installProp(node);
        var d = defOf(key);
        if (!d) { warnOnce('k' + key, 'MDShader: chua ho tro shader ' + key); return 'unknown'; }
        if (!glOK()) return 'nogl';
        hook();
        var e = node._mdsh;
        if (e && e.def !== d) { drop(e); e = null; }
        if (!e) {
            e = node._mdsh = { node: node, def: d, uid: ++_uid, sig: 0, fresh: 2, dirty: false };
            e.onResized = function () { var x = node._mdsh; if (x) x.dirty = true; };
            node.on('resized', e.onResized);
        }
        if (d.group) return applyGroup(e);
        var dr = node._dr;
        if (!dr) return 'nodraw';
        if (dr instanceof cc.LayerColor) return replaceColorRect(e);
        var sprs = dr instanceof cc.Sprite ? [dr] :
            (typeof MDLayout !== 'undefined' && MDLayout.Slice9 && dr instanceof MDLayout.Slice9 && dr._sp.length ? dr._sp.slice() : null);
        if (!sprs) { warnOnce('d' + node.gType, 'MDShader: phan ve ' + node.gType + ' khong ho tro shader ' + d.id); return 'unsupported'; }
        if (dr._sp) dr._mdshNode = node;
        bind(e, dr, sprs);
        return 'ok';
    }
    /** set_shader_parameter: giá trị đã nằm ở node._shp (MDLayout.setShaderParam); phần vẽ đổi thì gắn lại từ đầu. */
    function setParam(node, name, v) {
        if (!node || node.lazy || !glOK()) return;
        var e = node._mdsh;
        if (!e) { if (node._dr || node.gType === 'CanvasGroup') applyTo(node); return; }
        if (!e.def.group && e.dr !== node._dr) { applyTo(node); return; }
        sync(e);
    }

    // ------------------------------------------------------------------ CanvasGroup: chụp con mỗi khung
    function ensureRT(e, W, H) {
        if (e.rt && W <= e.rtW && H <= e.rtH && valid(e.rt)) return true;
        var csf = cc.director.getContentScaleFactor ? cc.director.getContentScaleFactor() : 1;
        var w2 = Math.ceil(W / 64) * 64, h2 = Math.ceil(H / 64) * 64;
        if (e.rt) { try { e.rt.removeFromParent(); } catch (x) { /* đã gỡ */ } e.rt = null; }
        var rt = new cc.RenderTexture(Math.ceil(w2 / csf), Math.ceil(h2 / csf));
        var sp = rt && rt.getSprite ? rt.getSprite() : null;
        if (!sp) return false;
        rt.setKeepMatrix(true);                    // giữ phép chiếu màn hình: khung nhìn ảo lo phần dời gốc
        rt.setVisible(false);                      // không tự vẽ; nằm trong cây để cocos dựng lại FBO khi về foreground
        e.node.addChild(rt, -100002);
        e.rt = rt;
        e.rtTex = sp.getTexture();
        e.rtTex.setAliasTexParameters();           // screen_tex: filter_nearest
        e.rtW = e.rtTex.getPixelsWide();
        e.rtH = e.rtTex.getPixelsHigh();
        e.rtV = null; e.rtU = null; e.rtZ = null;
        return true;
    }
    function same(a, b) {
        if (!a || a.length !== b.length) return false;
        for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
        return true;
    }
    /**
     * Chụp con của group vào RenderTexture rồi đặt SCREEN_UV / SCREEN_PIXEL_SIZE cho quad bóng. Lệnh vẽ chụp nằm trong
     * hàng lệnh của khung này (gọi từ update, trước visit cảnh), globalZ = z của group: begin / clear / end của RT phải
     * cùng z với lệnh của con (RenderQueue sắp theo globalZ — CCRenderer.cpp:70-118) và đứng trước quad (cùng z, thêm
     * trước). Con được visit với ĐÚNG transform thế giới của cha -> lệnh (một đối tượng / node) trùng lượt vẽ chính.
     */
    function capture(e) {
        var n = e.node, q = e.quad, p = e.p, par = n.getParent();
        if (!p || !q || !par || !valid(p.st)) return;
        var gr = groupRect(n);
        if (!gr) { if (e.qw !== 0) { q.setContentSize(0, 0); e.qw = 0; } return; }
        var qw = gr[2] - gr[0], qh = gr[3] - gr[1];
        if (e.qx !== gr[0] || e.qy !== gr[3] || e.qw !== qw || e.qh !== qh) {
            q.setPosition(gr[0], -gr[3]);          // con Control của Node2D: (x, y) Godot = (x, -y) cocos
            q.setContentSize(qw, qh);
            e.qx = gr[0]; e.qy = gr[3]; e.qw = qw; e.qh = qh;
        }
        var V = viewInfo(), A = n.getNodeToWorldTransform();
        // góc UV (0, 0) = (gr0, -gr1) cục bộ; trục u = (qw, 0), trục v = (0, -qh) — đổi sang px framebuffer
        var x00 = V.x + (A.a * gr[0] - A.c * gr[1] + A.tx) * V.sx, y00 = V.y + (A.b * gr[0] - A.d * gr[1] + A.ty) * V.sy;
        var ux = A.a * qw * V.sx, uy = A.b * qw * V.sy, vx = -A.c * qh * V.sx, vy = -A.d * qh * V.sy;
        var U = uniforms(n).vals, off = U.shadow_offset || [0, 0];
        var pad = Math.ceil(Math.abs((U.blur_px || 0) + (U.spread_px || 0)) + Math.abs(off[0]) + Math.abs(off[1])) + 2;
        var X0 = Math.floor(Math.min(x00, x00 + ux, x00 + vx, x00 + ux + vx)) - pad;
        var Y0 = Math.floor(Math.min(y00, y00 + uy, y00 + vy, y00 + uy + vy)) - pad;
        var W = Math.ceil(Math.max(x00, x00 + ux, x00 + vx, x00 + ux + vx)) + pad - X0;
        var H = Math.ceil(Math.max(y00, y00 + uy, y00 + vy, y00 + uy + vy)) + pad - Y0;
        if (!(W > 0 && H > 0 && W <= 4096 && H <= 4096) || !ensureRT(e, W, H)) return;
        var st = p.st, tw = e.rtW, th = e.rtH;
        st.setUniformTexture('u_screen', e.rtTex);
        var ru = [(x00 - X0) / tw, (y00 - Y0) / th, 1 / tw, 1 / th, ux / tw, uy / th, vx / tw, vy / th];
        if (!same(e.rtU, ru)) {
            e.rtU = ru;
            st.setUniformVec4('u_rt0', { x: ru[0], y: ru[1], z: ru[2], w: ru[3] });
            st.setUniformVec4('u_rt1', { x: ru[4], y: ru[5], z: ru[6], w: ru[7] });
        }
        // khung nhìn = khung nhìn màn dời (-X0, -Y0): px framebuffer (X0, Y0) rơi vào texel (0, 0) của RT
        var rv = [X0, Y0, V.x, V.y, V.w, V.h];
        if (!same(e.rtV, rv)) {
            e.rtV = rv;
            e.rt.setVirtualViewport(cc.p(X0, Y0), cc.rect(V.x, V.y, V.w, V.h), cc.rect(0, 0, V.w, V.h));
        }
        var z = n._gzv || 0;
        if (e.rtZ !== z) { e.rtZ = z; e.rt.setGlobalZOrder(z); }
        var M = par.getNodeToWorldTransform3D(), begun = false;
        cc.director.pushMatrix(0);                                   // MATRIX_STACK_MODELVIEW
        try {
            cc.director.loadMatrix(0, M);
            q.setVisible(false);
            // jsb_cocos2d.js bọc beginWithClear luôn chuyển 6 tham số: thiếu depth / stencil là NaN -> "wrong number of
            // arguments", RT không mở, nhóm bóng không vẽ. RT không có bộ đệm sâu nên xoá depth / stencil vô hại.
            e.rt.beginWithClear(0, 0, 0, 0, 1, 0);
            begun = true;
            n.visit();
        } finally {
            if (begun) e.rt.end();                                   // nhóm lệnh RT luôn đóng (pushGroup / popGroup)
            q.setVisible(true);
            cc.director.popMatrix(0);
        }
    }

    // ------------------------------------------------------------------ mỗi khung
    function tick(dt) {
        _time += dt > 0 ? dt : 0;
        if (_time >= ROLLOVER) _time %= ROLLOVER;
        if (!glOK()) return;
        hook();
        var k, i, e, n;
        for (k in _pool) {
            if (_pool.hasOwnProperty(k) && _pool[k].def.time && valid(_pool[k].st)) _pool[k].st.setUniformFloat('u_time', _time);
        }
        for (i = 0; i < _priv.length; i++) if (_priv[i].def.time && valid(_priv[i].st)) _priv[i].st.setUniformFloat('u_time', _time);
        for (i = _live.length - 1; i >= 0; i--) {
            e = _live[i]; n = e.node;
            if (n._gdead || n._dr !== e.dr || !valid(e.dr) || !valid(e.spr)) { drop(e); continue; }
            if (!n.isVisibleInTree()) continue;
            try {
                if (e.def.group) { capture(e); continue; }
                if (!e.def.dpx) continue;
                var s = sigOf(n);
                if (s !== e.sig || e.dirty || e.fresh > 0) {
                    e.sig = s; e.dirty = false;
                    if (e.fresh > 0) e.fresh--;
                    remeasure(e);
                }
            } catch (x) { warnOnce('x' + e.uid, 'MDShader.tick ' + n.gName + ': ' + x); }
        }
        // xoay vòng: đo lại 2 node mỗi khung (bắt đổi ngoài chuỗi Godot: gắn vào stage sau build, scale stage...)
        for (i = 0; i < 2 && _live.length; i++) {
            _rr = (_rr + 1) % _live.length;
            e = _live[_rr];
            if (e.def.dpx && e.node.isVisibleInTree()) {
                try { remeasure(e); } catch (x) { /* node đang huỷ */ }
            }
        }
    }

    // mất context GL: program cũ reset() (id chết — destructor không glDeleteProgram nhầm program mới trùng id), state
    // dựng lại cho mọi node đang sống. Gọi qua MDShader (bản đang chạy) — xem đầu file.
    function lost() {
        var k, i, e;
        for (k in _progs) {
            if (_progs.hasOwnProperty(k) && _progs[k]) { try { _progs[k].reset(); releaseRef(_progs[k]); } catch (x) { /* bỏ */ } }
        }
        for (k in _pool) {
            if (_pool.hasOwnProperty(k)) { try { releaseRef(_pool[k].st); } catch (x) { /* bỏ */ } }
        }
        for (i = 0; i < _priv.length; i++) { try { releaseRef(_priv[i].st); } catch (x) { /* bỏ */ } }
        _progs = {}; _pool = {}; _priv = []; _white = null;
        for (i = _live.length - 1; i >= 0; i--) {
            e = _live[i];
            e.p = null; e.dpx = null; e.rtU = null;
            try {
                if (e.node._gdead || !valid(e.dr)) drop(e);
                else sync(e, true);
            } catch (x) { /* node đang huỷ */ }
        }
    }
    if (glOK() && cc.eventManager && !cc._mdShaderLost) {
        cc._mdShaderLost = true;
        cc.eventManager.addCustomListener('event_renderer_recreated', function () {
            if (typeof MDShader !== 'undefined' && MDShader._lost) MDShader._lost();
        });
    }
    /** Thoát game (scene cocos huỷ): bỏ mọi node đang theo dõi, nhả state; program giữ lại cho lần vào sau. */
    function reset() {
        for (var i = _live.length - 1; i >= 0; i--) drop(_live[i]);
        for (var k in _pool) {
            if (_pool.hasOwnProperty(k)) { try { if (valid(_pool[k].st)) releaseRef(_pool[k].st); } catch (x) { /* bỏ */ } }
        }
        for (var j = 0; j < _priv.length; j++) { try { if (valid(_priv[j].st)) releaseRef(_priv[j].st); } catch (x) { /* bỏ */ } }
        _live = []; _pool = {}; _priv = []; _white = null;
    }

    // Node dựng xong (MDLayout ready hook): gắn propSetters cho track shader_parameter; CanvasGroup không có phần vẽ nên
    // MDLayout._setDraw không gọi applyTo — gắn ở đây.
    function readyNode(n) {
        if (!n.P || !n.P.material || !keyOf(n)) return;
        installProp(n);
        if (n.gType === 'CanvasGroup') applyTo(n);
    }
    function hook() {
        if (_hooked || typeof MDLayout === 'undefined' || !MDLayout.addReadyHook) return;
        _hooked = true;
        MDLayout.addReadyHook(function (n) {
            if (typeof MDShader !== 'undefined' && MDShader._ready) MDShader._ready(n);
        });
    }
    hook();

    return {
        DEFS: DEFS, ALIAS: ALIAS, VSH: VSH, ROLLOVER: ROLLOVER,
        applyTo: applyTo, setParam: setParam, tick: tick, reset: reset,
        /** Shader đã port? (khoá: đường dẫn .gdshader hoặc "<scene>#<id>") */
        has: function (key) { return !!defOf(key); },
        /** Định nghĩa shader theo khoá (u, fs, pma, dpx, time, group). */
        def: defOf,
        /** Mã GLSL ES 1.00 (đỉnh + điểm ảnh) theo khoá, chưa kèm header cocos. */
        source: function (key) { var d = defOf(key); return d ? { vsh: VSH, fsh: d.fs } : null; },
        keyOf: keyOf, uniforms: uniforms, norm: norm, dpxOf: dpxOf, groupRect: groupRect,
        /** TIME hiện tại (giây, cuộn 3600) / đặt cho test. */
        time: function () { return _time; },
        setTime: function (t) { _time = t % ROLLOVER; },
        /** Đếm: node đang mang shader, state trong kho, program đã dựng. */
        stats: function () {
            var np = 0;
            for (var k in _progs) if (_progs.hasOwnProperty(k) && _progs[k]) np++;
            return { live: _live.length, states: Object.keys(_pool).length, priv: _priv.length, progs: np };
        },
        _lost: lost, _frameChanged: frameChanged, _slice9Changed: slice9Changed, _ready: readyNode
    };
})();
