// FILE: src/jsGames/PipoRun/PRFeel.js
/**
 * Thông số cảm giác chơi của engine mới (anh 11/11/2026: "cảm giác chơi phải giống bản gốc"). Số đo từ bản Pipo cũ (lõi
 * dịch tĩnh) — bảng + cách đo: scratch-mh/pipo2-spec/feel.md (§ ghi ở từng dòng). ĐỪNG làm tròn cho đẹp.
 * Đơn vị: tốc độ ngang Pipo 1/16 px / khung, gia tốc ngang /256 của đơn vị đó; dọc px / khung, trọng lực /256 px / khung²
 * (Pipo) hoặc px / khung² thực (quái / vật). "Nhịp" = 21 khung (đồng hồ chung của bản cũ, World._ticks).
 */
var PRFeel = {
    // ---- Pipo trên đất (§1.1)
    WALK_MAX: 24, RUN_MAX: 40,            // $18 / $28 (1,5 / 2,5 px / khung)
    WALK_ACC: 152, RUN_ACC: 228,          // $98 / $E4
    FAST_ACC: 208, FAST_AT: 33,           // $D0 khi |v| >= $21 hoặc cờ chạy nhanh (không giữ B)
    RUNFLAG_AT: 28,                       // cờ chạy nhanh bật khi |v| >= $1C
    SKID_SNAP: 11,                        // phanh: |v| < $0B -> 0 + quay mặt
    SKID_DELAY: 3,                        // 3 khung đầu phanh chưa nhân đôi (khớp số đo phanh)
    RUN_HOLD: 10,                         // thả B vẫn tính là chạy 10 khung, hết thì cắt thẳng về tốc độ đi
    // ---- trên không (§1.3): |v| >= $19 -> trần chạy + gia tốc chạy, dưới thì trần đi + gia tốc đi; không bấm giữ nguyên v
    AIR_FAST_AT: 25,
    // ---- nhảy (§1.2): lớp |vx| (< ngưỡng) -> vận tốc bật, trọng lực giữ A / thả A (/256)
    JUMP_CLASS: [9, 16, 25, 28, 9999],
    JUMP_VY: [-4, -4, -4, -5, -5],
    JUMP_GRAV: [32, 32, 30, 40, 40],
    FALL_GRAV: [112, 112, 96, 144, 144],
    AREA_FALL_GRAV: 40,                   // bước hụt mép khi chưa nhảy lần nào trong khu ($28, quirk gốc)
    FALL_CLAMP: 4.5, FALL_MAX: 4,         // v >= 4,5 -> 4 (rơi thực tế 4,0..4,47)
    HEAD_SOLID_VY: 1, HEAD_BUMP_VY: 0, HEAD_BREAK_VY: -2, HEAD_MIN_DEPTH: 4,
    BLOCK_BOUNCE_T: 16,
    STOMP_VY: -4, STOMP_VY_LIGHT: -3,     // + phần lẻ vy đang rơi (§1.4)
    // ---- hỗ trợ cảm ứng của Pipo (§6)
    JUMP_BUF: 7, COYOTE: 5,
    // ---- bơi / leo (§1.5, §1.6)
    SWIM_MAX: 24, SWIM_FLOOR_MAX: 16, SWIM_VY: -1.5, SWIM_GRAV_HOLD: 13, SWIM_GRAV: 10, SWIM_TOP: 20, SWIM_FALL_MAX: 4,
    CLIMB_UP: 0.875, CLIMB_DOWN: 2,
    // ---- cảm biến ô Pipo (§1.8, px từ x / từ chân)
    FOOT_L: 3, FOOT_R: 12, SIDE_L: 2, SIDE_R: 13, LAND_DEPTH: 5, SIDE_T: 16,
    // ---- đòn / đồ (§1.9, §1.10)
    GROW_FRAMES: 59, FLOWER_FRAMES: 63, SHRINK_FREEZE: 15, SHRINK_STILL: 40, HURT_FRAMES: 205,
    STAR_TICKS: 35, STAR_MUSIC_LEFT: 84, STAR_SLOW_LEFT: 168,
    SHOT_MAX: 2, SHOT_VX: 4, SHOT_VY0: 4, SHOT_G: 0.3125, SHOT_BOUNCE: -3, SHOT_FALL_MAX: 3,
    // ---- camera (§2): cuộn khi Pipo qua x màn 80, dồn dần về 112 rồi đứng đó; không lùi
    CAM_FROM: 80, CAM_SETTLE: 112, CAM_START: 40,
    // ---- giờ (§5)
    TIME_FRAMES: 24, HURRY: 99, TALLY_STEP: 1,
    // ---- quái (§3)
    E_GRAV: 0.23828125, E_FALL_CLAMP: 3.5, E_FALL_MAX: 3, FLIP_VY: -3, FLIP_VX: 1, BUMP_KILL_VY: -4,
    SPAWN_R: 48, DESPAWN: 72,
    BOLETE_SPEED: 0.5, TORT_SPEED: 0.5, SHELL_SPEED: 3, SHELL_WAKE: 317, KICK_GRACE: 8, FLAT_TICKS: 2,
    SHELL_PEEK: 60, SHELL_OUT: 20,        // vỏ sắp tỉnh: 60 khung cuối rung + ló mắt, 20 khung cuối thò đầu (chỉ hình)
    HOP_VY: -3, HOP_G: 0.109375,
    FLY_ACC: 0.01171875, FLY_MAX: 2, FLY_DROP: 48, FLY_DROP_HI: -32,
    TRAP_H: 24, TRAP_SPEED: 0.5, TRAP_WAIT: 63, TRAP_UP: 63, TRAP_NEAR: 33,
    LIFT_Y_ACC: 0.01953125, LIFT_Y_MAX: 3, LIFT_X_ACC: 0.015625, LIFT_FALL_G: 0.49609375, LIFT_FALL_MAX: 2,
    SPRING_DOWN: 7, SPRING_UP: 4, SPRING_STEP: 2, SPRING_VY: -7, SPRING_VY_HI: -12,
    FIREBAR_REV: 204.8, FIREBAR_REV_FAST: 146.3, FIREBAR_REV_LONG: 192,
    LAVA_Y: 274, LAVA_VY: -7, LAVA_G: 0.1324, LAVA_FALL_MAX: 3, LAVA_WAIT_TICKS: [6, 7, 14, 15],
    BOSS_HP: 5, BOSS_WALK: 0.25, BOSS_RANGE: [33, 65, 17, 49], BOSS_JUMP_WAIT: [17, 33, 49, 65], BOSS_JUMP_VY: -2,
    BOSS_G: 0.05859375, BOSS_FALL_MAX: 2, BOSS_BACK: 0.5,
    BOSS_FIRE_T: [191, 64, 191, 191, 191, 64, 64, 191], BOSS_FIRE_VX: 1.25,
    // lấy hơi + há mồm = 32 khung như bản cũ, nhưng chia 2 thế để thấy rõ há mồm TRƯỚC khi lửa ra (anh 13/11); BOSS_FIRST =
    // chờ sau khi boss lọt vào khung hình. Miệng ở khung boss_fire (310 x 204 ảnh, x 0,25): mép môi x 92 / y 95 ảnh ->
    // lệch tâm -15,75 px, cao 27 px trên chân; quả lửa (hộp 24, đuôi ở mép sau) đặt cho đuôi chồng mép môi ~5 px.
    BOSS_FIRST: 90, BOSS_INHALE: 20, BOSS_MOUTH: 12, BOSS_SHUT: 14, BOSS_MOUTH_X: [-22, 26], BOSS_MOUTH_Y: 27, BOSS_FIRE_Y: [152, 136, 120],
    BOSS_DEAD_VY: -2, BOSS_GONE_Y: 256,
    // ---- quái World 2-8 (12/11, thiết kế cũ trong game vẽ thêm khung; số chỉnh tay cho dễ chơi, không có số đo bản cũ)
    FISH_SPEED: [0.5, 0.875], FISH_BOB: 6, FISH_BOB_T: 128,                 // cá nóc bơi: xanh / cam, nhấp nhô ±6 px
    LEAP_EVERY: [36, 84], LEAP_MAX: 3, LEAP_VY: [-5, -6], LEAP_VX: [0.75, 1.5], LEAP_G: 0.125,   // cá nhảy khỏi mặt nước
    JELLY_SINK: 0.5, JELLY_UP_VY: -1.5, JELLY_UP_T: 24, JELLY_VX: 1, JELLY_TOP: 80, JELLY_FLOOR: 196,
    IMP_Y: 64, IMP_ACC: 0.0625, IMP_MAX: 2.5, IMP_AHEAD: 48, IMP_THROW: [100, 170], IMP_WIND: 18, IMP_EGGS: 3,
    EGG_VY: -3, EGG_VX: 0.5, SPIKY_SPEED: 0.5,
    MECH_RANGE: 16, MECH_WALK: 0.5, MECH_HOP_VY: -3.5, MECH_HOP: [90, 170], MECH_THROW: [46, 96], MECH_WIND: 14,
    WRENCH_VX: 1.5, WRENCH_VY: -4.5, WRENCH_G: 0.17,
    CANNON_EVERY: [140, 250], CANNON_NEAR: 40, ROCKET_VX: 1.25,
    // ---- vật phẩm / khối (§4)
    ITEM_RISE: 0.25, ITEM_SPEED: 1, ITEM_BUMP_VY: -3, STAR_VX: 1, STAR_VY: -3, STAR_G: 0.109375, VINE_GROW: 1,
    COINPOP_VY: -5, COINPOP_GRAV: 0.3125, COINPOP_LIFE: 32, DEBRIS: [1, -6, -4], DEBRIS_G: 0.3125, DEBRIS_MAX: 8,
    BUMP_CURVE: null,                     // dựng dưới: khối nảy vy -2, g $50 -> lên ~7,4 px, về chỗ ở khung 13
    MULTI_TICKS: 11,
    LABEL_LIFE: 48,
    // ---- cuối màn
    POLE_Y: [34, 80, 104, 144], POLE_SCORE: [5000, 2000, 800, 400, 100], POLE_SLIDE: 2, POLE_HOP: 14,
    // cột cờ (đo lõi cũ 1-1, pipo2-fix/old/flag.js): bám cột ở x cột - 7 đúng độ cao chạm, Pipo + cờ cùng tuột 2 px / khung;
    // cờ luôn từ đỉnh xuống (61 khung) -> rời cột sớm nhất khung 62; xong thì sang bên phải cột (+7, quay mặt trái) chờ
    // 24 khung rồi mới nhảy xuống đi vào lâu đài. Điểm cộng khi cờ chạm đáy, số điểm bay lên dọc cột 2 px / khung.
    POLE_GRAB_DX: -7, POLE_SWAP_DX: 7, POLE_MIN: 62, POLE_SWAP_WAIT: 24, FLAG_START: 90, FLAG_END: 2,
    PIPE_SPEED: 1, PIPE_FRAMES: 48, SIDE_PIPE_SPEED: 0.5, SIDE_PIPE_FRAMES: 52,
    // hiệu ứng qua màn (anh 13/11): vào lâu đài luôn >= FW_SHOW phát pháo hoa, mỗi phát FW_GAP khung (tên lửa bay FW_RISE
    // khung rồi nổ), phát cuối chờ FW_TAIL khung cho tàn lửa rơi hết; ống cuối màn chờ PIPE_CLEAR_WAIT khung (vệt sáng chạy
    // lên ống đứng + xu phun) rồi mới tính giờ, tính xong chờ PIPE_CLEAR_TAIL khung cho xu rơi hết
    FW_SHOW: 4, FW_GAP: 26, FW_RISE: 20, FW_TAIL: 60, PIPE_CLEAR_WAIT: 120, PIPE_CLEAR_TAIL: 50,
    // chết: đứng hình rồi mới bật lên + rơi. Bản cũ 15 khung (0,25 s) nhìn như rơi ngay; anh 12/11 "cho hơi dừng lại rồi
    // mới rơi" -> 30 khung (0,5 s). DIE_FRAMES giữ theo nhạc chết.
    DIE_WAIT: 30, DIE_VY: -4, DIE_GRAV: 0.15625, DIE_FRAMES: 207,
    BRIDGE_STEP: 4,
    // rơi hố (anh 12/11 "rơi xuống vực giữa chừng cũng chết, ko thật"): bản cũ Pipo RƠI TIẾP nguyên dạng (lửa vẫn lửa,
    // đo pipo2-fix/old/pit.js) tới khi hết nhạc chết; ở đây chỉ tính chết khi đỉnh hình Pipo qua đáy khung nhìn (y 292 =
    // 208 + 84 px dải đất lót) -> rơi hẳn khỏi màn mới báo. Hồ dung nham / nước: chìm dần sau mặt hồ rồi mới tính.
    PIT_Y: 296, SINK_SLOW: 0.5,
    // tay ném lửa (px từ tâm Pipo ra phía trước, px trên chân) theo khung ném: đất pf_throw, trên không, bơi
    HAND: { throw: [16.5, 17.75], air: [17.75, 17.25], swim: [14.25, 11] }, THROW_T: 12,      // manifest v9_fire (fist)
    // trúng đòn (anh 12/11 "va chạm ko thật"): sau 15 khung đứng hình thì bật lùi ra xa quái (1/16 px / khung, px / khung)
    KNOCK_VX: 22, KNOCK_VY: -2.5,
    // băng trơn (giai đoạn 2, world 5 + lâu đài băng): nhân gia tốc trên đất — buông tay / phanh ngược / tăng tốc
    ICE_STOP: 0.45, ICE_TURN: 0.45, ICE_GO: 0.7,       // buông tay từ chạy: trượt 118 px (đất thường 60 px), harness 13/11
    // boss rơi khi cầu sập: rơi HẲN khỏi khung nhìn (chìm sau mặt dung nham) rồi Pipo mới đi tiếp
    BOSS_GONE: 340
};
(function () {
    var c = [], y = 0, v = -2;
    do { y += v; v += 0.3125; c.push(Math.round(-y)); } while (y < 0 && c.length < 20);
    c[c.length - 1] = 0;
    PRFeel.BUMP_CURVE = c;
})();
