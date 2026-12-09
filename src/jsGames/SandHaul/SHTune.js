// FILE: src/jsGames/SandHaul/SHTune.js
/**
 * Tham số lõi của SandHaul (tên mã tạm) — bản JS của config/tuning.json trong nguyên mẫu Sand Haulers (E:/HHT/SandHaulers,
 * của anh). Một profile = COMMON gộp với PROFILES[tên] (profile thắng, gộp sâu). Số liệu luật lấy từ bản phân tích luật
 * (GAMEPLAY-RULES.md = GR) và đã đối chiếu ở AUDIT.md của Sand Haulers; chỗ tự quyết ghi "tự chọn".
 *
 *   var cfg = SHTune.profile('g29');      // bản sao sâu, đã nhân car_scale
 *   var r = SHTune.rng(SHTune.hash('g29|1|0'));  r.next() trong [0, 1)
 *
 * Toạ độ: px thiết kế 1080 x 1920, gốc TRÊN-trái, y hướng XUỐNG (như nguyên mẫu); lớp vẽ cocos tự lật y.
 * File này không đụng cc -> chạy được trong node (tools/sandhaul/sim-test.js).
 */
var SHTune = (function () {
    // Máy bay sân đỗ apron9 (MỘT camera, 5 hướng vẽ u / d / r / ur / dr, trái = lật): dài khung L (s / m / l) + hình CHIẾM
    // CHỖ [rộng, dài] px từng hướng (lớn nhất qua 9 màu). profile() đổi ra đơn vị bãi: x draw[1] / L -> sizes[i].foot.
    // <APRON9>
    // SINH MAY tu tools/sandhaul/art/manifest.json (tools/sandhaul/art_pos.py) - khong sua tay
    var APRON9 = {"foot":[{"d":[106.0,111.0],"dr":[114.1,140.3],"r":[93.0,165.0],"u":[102.0,111.0],"ur":[100.0,139.6]},{"d":[132.0,155.0],"dr":[131.8,195.5],"r":[116.0,230.0],"u":[130.0,155.0],"ur":[135.4,194.0]},{"d":[135.0,196.0],"dr":[132.5,246.4],"r":[106.0,290.0],"u":[125.0,196.0],"ur":[143.1,245.0]}],"len":[169,234,294]};
    // </APRON9>
    // TRẦN CỠ máy bay ở bãi ít xe (parkScale tối đa; vòng 6c 13/11, anh: "màn ít máy bay thì máy bay để to hơn chút và xếp
    // sát nhau ở trung tâm sân bay"). Bãi ít xe (màn 1, 20 máy bay) xếp DÀY như bãi đông thành một khối giữa sân, cỡ chạm trần
    // này. Phương án B = 1.80 (ANH CHỌN 13/11 "sát mockup nhất": khung bao khối chiếm ~86 % sân) / A = 1.65 (~72 %): đổi MỘT
    // hằng này để xem A. Bãi >= 30 xe
    // xếp dày chỉ <= 1,42 nên không chạm trần. Atlas sh_planes9 dựng đủ nét tới B (APRON9_SCALE trong kit build.py).
    // Trước: 1,45 = cỡ mockup ss_play_v4_l12 (máy bay ngang vừa dài ~180 px; vòng 6), 1,5 (vòng 5).
    var PARK_CAP = 1.80;          // A: 1.65
    var COMMON = {
        sim_fps: 60,
        max_ticks_per_frame: 4,             // tự chọn (JSB): khung dài thì chạy bù tối đa 4 tick rồi bỏ phần dư
        layout: {
            // hình học màn (GR 1.1; khung tranh / bãi theo mockup của Sand Haulers — sẽ chỉnh theo art sân bay)
            design_w: 1080, design_h: 1920, hud_h: 104,
            parking_top: 968, bottom_bar_h: 150,
            picture_base_width: 740, picture_gap_base: 150, picture_gap_per_scale: 100,
            track_left: 24, track_right: 1056, track_exit_remove_margin: 300,
            collect_map: 'track'            // 'track' = cả ray [left, right] ánh xạ lên 48 phần tranh; 'picture' = đúng GR
        },
        parking: {
            car_scale: 1.0,                 // nhân mọi độ dài xe trong đơn vị bãi (va chạm / chạm / vẽ, tốc độ, bước quét...)
            layout_set: 'ref',              // 'ref' = bố cục xe tỉ lệ gốc (mặc định Sand Haulers 12/11) | 'big' = xe to 1,9
            move_speed: 1800, collision_step_px: 15, exit_margin: 40,
            block_probe_step: 50, block_probe_max: 950,          // GR 4.1 isBlockingOther
            dir_angles: [0, -50, -90, -130, 180, 130, 90, 50],  // GR 1.3: 0 lên, 1 lên-trái, 2 trái ... 7 lên-phải
            // Hình máy bay ở sân đỗ = sizes[i].foot (art apron9, vòng 5 13/11: khối APRON9 ở đầu file sinh từ manifest;
            // profile() gắn foot = hình chiếm chỗ [rộng, dài] từng hướng u / d / r / ur / dr, đơn vị bãi) -> SHPark.footprint
            // + bộ sinh bãi tools/sandhaul/gen-layouts.js; draw[1] = dài máy bay (= dài khung L 169 / 234 / 294 x draw[1] / L).
            // draw [sải, dài] / side [dài, cao] = số đo art CŨ (khung nhìn từ trên / nằm ngang đã bỏ), chỉ còn dùng khi thiếu
            // foot. Va chạm / chạm theo collide / touch (GR 3.2).
            sizes: [
                { seats: 4, collide: [62.4, 96], touch: [96, 102], draw: [103.5, 106], side: [106, 74.6] },
                { seats: 6, collide: [64.8, 114], touch: [96, 138], draw: [91.5, 126], side: [126, 79.7] },
                { seats: 10, collide: [64.8, 156], touch: [96, 192], draw: [103.5, 170], side: [170, 93.7] }
            ],
            max_park_scale: PARK_CAP,  // trần cỡ bãi ít xe (PARK_CAP ở đầu file: B 1,80 anh chọn / A 1,65)
            hit_k: [0.88, 0.94],      // hộp va chạm = hình chiếm chỗ trên màn x [rộng, dài] (vòng 6)
            wand_lift_time: 0.55, bump_visual_time: 0.16
        },
        track: {
            cruise_speed: 180, exit_speed_mult: 2, timescale_parking_empty: 3, ring_car_scale: 0.9,
            span_small: 200, span_large: 280, large_seats_min: 10, vip_slot_id: 101,
            entry_offset_y: 70,             // cổng vào ray thấp hơn đường ray 70 px (GR 1.1 getEntryWorldPos)
            // hiển thị vòng oval (SHTrack): 'portal' = luật gốc (vào lại ngay); 'oval' = có thời gian chạy đường về
            loop: 'portal', loop_radius: 70, return_len: 0, return_speed_mult: 1,
            full_rush_mult: 0               // > 0: xe đủ 100 % (filled >= cap) chạy cruise x số này tới mép phải (0 = luật gốc)
        },
        particles: {
            size: 7, speed_k: 24, speed_jitter: 0.5, noise_base: 110, noise_factor: 0.25,
            max_delay: 0.1, min_flight: 0.01, bezier_lift: 10   // GR 2.4
        },
        sand_render: { variance_fraction: 0.08, variance_min_brightness: 0.8, grain_noise: 0.05 },   // GR 2.5 + nhiễu tự chọn
        // rainbow_*: máy bay cầu vồng (đạo cụ 3, anh 16/11 thay Shuffle) = cỡ parking.sizes[rainbow_size] (lớn, 10 ghế), hạn
        // ngạch = rainbow_cap_k x sức chứa TRUNG BÌNH một máy bay cỡ đó của màn (hạt / ghế cả màn x số ghế) — SHSim._rainbowCap.
        // Cân 16/11 (ring_c, màn khó 10 / 15 / 20 / 25 / 30 x 4 lượt bot pure thua = 20 ca, dùng ĐÚNG lúc sắp thua): 1 lượt hồi
        // sinh (900 xu, cùng giá) cứu 11/20; cầu vồng k 1 cứu 8/20, k 1,5 cứu 11/20 (= hồi sinh), k 2 cứu 13/20 -> chọn 1,5:
        // đáng tiền như hồi sinh mà chỉ lấy 3-6 % tranh (màn 10-30: 940-1 920 hạt), không phá màn
        rules: { jam_fail_delay: 0.5, prop_grace: 3.0, lose_popup_delay: 1.0, rainbow_size: 2, rainbow_cap_k: 1.5 },
        economy: {
            start_coins: 1000, revive_coin_cost: 900, slot_coin_cost: 900, win_coin_reward: 50,
            initial_prop_count: 3,
            prop_unlock_level: { hammer: 3, wand: 5, rainbow: 10 },
            prop_coin_cost: { hammer: 300, wand: 300, rainbow: 900 }
        },
        audio: { flowrate_divisor: 8 }
    };

    var G29_CORE = {
        sand: { physics: 'new', new_pass_interval_frames: 3 },
        suction: { rows: 6, column_part_factor: 48, max_per_slot_per_tick: 40, interval: 0.02 },
        picture_scale: 1.0,
        track_slots: { initial: 5, max: 10 },
        allocator: { front_segment_percent: 10, mid_segment_percent: 30, random_car_colors: false,
                     force_tutorial_color: true, force_color_level: 1 },
        audio: { flowrate_divisor: 4 }
    };

    // Bố cục màn (px thiết kế). 'sh' = của Sand Haulers (tranh 740, ray 24..1056 hết bề ngang) — dùng ở g29 để đối chiếu.
    // 'v4' = mockup ss_play_v4 anh duyệt 12/11 (HUD ~7 %, tranh ~22 %, đường lăn oval mảnh ~12 %, sân đỗ ~47 %, nút ~10 %);
    // tranh giữ tỉ lệ 4:3 của bộ 76 tranh -> cao 422 thì rộng 563 (mockup vẽ billboard ~2:1: chờ anh chốt).
    // ĐOẠN THẲNG ray ngắn hơn (150..930 = 780 px so với 1032) là ĐỔI HÌNH HỌC LUẬT: ít chỗ đứng cùng lúc trên đoạn hút hơn.
    // 'v5' = bản CHẠY (giai đoạn 2, anh duyệt v4 + chốt 7 quyết định 12/11): đo trên ss_play_v4_l12 phóng 1080/1024, phần
    // trên (HUD / billboard / đường lăn) neo ĐỈNH, hàng nút neo ĐÁY, sân đỗ ăn phần giữa. Billboard cao hơn mockup để chứa
    // tranh 2:1 (lòng 732 x 366, mockup vẽ ~2,65:1) -> cả khối dưới billboard dời xuống 92 px. Hộp RÕ RÀNG thay công thức:
    //   pic_box  = lòng billboard; tranh W x H đặt vừa (contain) giữa hộp -> cellPx = rộng / W (W, H đọc từ gói màn);
    //   track_*  = đoạn TRÊN của oval (tâm 2 khúc cua x 74 / 1000, làn trên y 714, làn dưới 714 + 2r, r = 39,5);
    //   park_box = lòng sân đỗ ở màn 1080 x 1920; máy dài hơn thì SHBoard nới đáy hộp (bố cục truyền vào SHSim.create).
    // 'v6' = bản CHẠY từ khi có art thật (manifest tools/sandhaul/art/manifest.json, 12/11): billboard 2:1 795 x 440 (cao
    // hơn mockup 106 px), tranh rộng = lòng khung (705,6 x 352,8, tràn <= 5 px xuống dưới viền); đường lăn theo
    // geometry.track_loop x tỉ lệ vừa hộp 0,9837 (làn trên y 731, tâm cua x 85,3 / 992,8, r 39,15), NHÁNH ĐƯỜNG BĂNG rẽ ở
    // x 841,9 = track_right: đầy thì cất cánh ở đó, chưa đầy chạy tiếp tới cua phải (track_turn_right) rồi về đoạn
    // dưới; sân đỗ = trong viền vàng của nền (1080 x 1920: x 38..1042, y 888..1628), máy cao hơn thì SHBoard nới đáy
    // (park_box); máy thấp hơn 1920 thì co billboard trước, KHÔNG co sân đỗ.
    var LAYOUTS = {
        v4: { hud_h: 134, parking_top: 787, bottom_bar_h: 230, picture_base_width: 563, picture_gap_base: 121,
              picture_gap_per_scale: 100, track_left: 150, track_right: 930 },
        v5: { hud_h: 134, pic_box: { x: 144, y: 164, w: 732, h: 366 }, track_left: 74, track_right: 1000, track_y: 714,
              park_box: { x: 28, y: 874, w: 1024, h: 751 } },
        // v6 = hình học màn chơi THẬT ở 1080 x 1920 (scene-test GEOLOG=1, SHBoard._geom). Vòng 7b (13/11): vòng cua rộng
        // track_loop 1060 x 267 (tâm làn cua 62,7, hai làn cách 132 px khung, x 0,9955) -> sân đỗ ngắn đi 61 px (740 -> 679);
        // vòng 7c: làn rộng như mockup, khung 1060 x 278 (cua 61,7) -> sân đỗ 667
        v6: { hud_h: 134, pic_box: { x: 151.4, y: 179.7, w: 705.6, h: 352.8 }, track_left: 114.4, track_right: 832.3,
              track_turn_right: 964, track_y: 740.3, track_radius: 61.7, park_box: { x: 38, y: 961, w: 1000, h: 667 } },
        // v7 = phương án C (anh chốt 13/11 khuya, sandgame-mock/phase4/SPEC_C.md): billboard hẹp lại chừa đường băng dọc bên
        // phải, vòng cao r 80, đường nối giữa làn dưới xuống vòng quanh bãi (vạch dừng y 935), sân đỗ trong vòng quanh bãi.
        // Số ĐÍCH của spec — art map4 về thì thay bằng số đo (SHBoard._geom, GEOLOG=1)
        v7: { hud_h: 134, pic_box: { x: 140, y: 175, w: 650, h: 325 }, track_left: 148, track_right: 875,
              track_turn_left: 137, track_turn_right: 943, track_y: 700, track_radius: 80, track_join_x: 540, track_hold_y: 935,
              park_box: { x: 70, y: 1005, w: 940, h: 647 } }
    };

    var PROFILES = {
        // nhóm 29 (người chơi mới của game gốc), xe tỉ lệ gốc + bố cục 'ref' — mặc định hiện tại của Sand Haulers
        g29: { label: 'g29 - vat ly moi, xe ti le goc' },
        // như g29 nhưng xe to 1,9 + bố cục 'big' (kiểu mockup voxel cũ của Sand Haulers)
        g29_big: { label: 'g29 - xe to 1,9', parking: { car_scale: 1.9, layout_set: 'big' } },
        // như g29 nhưng chưa đầy thì chạy đường về đoạn dưới oval (ĐỔI LUẬT, chờ anh chốt): x1 / x2 tốc độ ray
        // bố cục v4 + đường về oval (ĐỔI LUẬT, chờ anh chốt): x1 / x2 tốc độ ray; _top = v4 nhưng giữ luật gốc (vào lại ngay)
        g29_oval: { label: 'g29 - v4, vong oval, duong ve x1', layout: LAYOUTS.v4,
                    track: { loop: 'oval', return_speed_mult: 1, loop_radius: 45 } },
        g29_oval2: { label: 'g29 - v4, vong oval, duong ve x2', layout: LAYOUTS.v4,
                     track: { loop: 'oval', return_speed_mult: 2, loop_radius: 45 } },
        g29_v4: { label: 'g29 - v4, luat goc (vao lai ngay)', layout: LAYOUTS.v4, track: { loop: 'portal', loop_radius: 45 } },
        // v5 của giai đoạn 2 (art tạm) — giữ để so số
        live_v5: { label: 'live_v5 - v5, oval x2, ref', layout: LAYOUTS.v5,
                   track: { loop: 'oval', return_speed_mult: 2, loop_radius: 39.5 } },
        // BẢN CHẠY (anh chốt 12/11): bố cục v6 (art thật), đường về oval THẬT x2 tốc độ ray (quyết định 2 = (c)), bãi 'ref'
        // (20-75 máy bay), tranh 2:1 từ gói màn. full_rush_mult: máy bay đủ 100 % chạy x2,5 tới nhánh đường băng rồi cất
        // cánh ngay (mockup) thay vì lăn x1 hết đoạn hút như bản gốc — ĐỔI LUẬT (12/11, theo mockup).
        live: { label: 'live - v6, oval x2, ref, day thi lao toi duong bang x2.5', layout: LAYOUTS.v6,
                track: { loop: 'oval', return_speed_mult: 2, loop_radius: 61.7, full_rush_mult: 2.5 },
                // vòng 6 (13/11): màu + lượng từng máy bay lấy từ ref.alloc của màn nếu có (SHSim._allocate) — ĐỔI LUẬT
                allocator: { level_alloc: true },
                // vòng 7 (13/11, anh: "chưa nhìn rõ máy bay di chuyển từ ngoài vào đường băng"; điều phối: "nhanh nhưng mắt theo
                // kịp, tổng 0,5-0,8 s, có ease"): pha 1 tăng tốc từ 300 tới 1 800 đơn vị bãi / s (gia tốc 6 000); CẢ CHUYẾN T =
                // min(0,8, 0,46 + 0,18 ms x (quãng pha 1 + dài đường pha 2)), pha 2 = max(0,26, T - pha 1) — SHBoard vẽ đường
                // cong mượt nhập làn dưới rồi theo đường về tới đúng chỗ. ĐỔI NHỊP so với GR (1 800 đều, 0,1-1,3 s, trung vị 0,62):
                // đo màn 1 / 5 / 12 / 14 / 25 (bot) 0,50-0,80 s, trung vị ~0,66.
                parking: { out_accel: 6000, out_v0: 300, trip_t0: 0.46, trip_k: 0.00018, trip_max: 0.8, route_min: 0.26 } },
        // phương án C (13/11 khuya): vòng khép kín có chỗ thật (SHTrack 'ring'), chờ ở vạch dừng đường nối rồi nhập làn dưới,
        // xe vòng phanh nhường kiểu khoá kéo; tăng / giảm tốc mượt (cua không còn đổi tốc độ tức thì)
        ring_c: { label: 'ring_c - v7, vong khep kin, cho vach dung, nhuong khoa keo', layout: LAYOUTS.v7,
                  // nhịp (anh "Ok" 14/11, mục 11 "tuning feeling"): đo bot màn 1 mất 237 s (Sand Haulers 98,5 s) vì ray đầy 97 %
                  // thời gian mà TB chỉ 0,86 / 5 máy bay đang hút (màu không lộ trong 6 hàng đáy). Hút sâu 12 hàng + vòng nhanh
                  // (cruise 210, ngoài làn trên x 2,6, cua x 0,75) -> tổng thời gian x 0,55 (màn 1 ~75 s); màn khó giữ 8 hàng
                  track: { loop: 'ring', return_speed_mult: 2.6, cruise_speed: 210, loop_radius: 80, full_rush_mult: 2.5,
                           ring_accel: 900, ring_brake: 1600, ring_vis_k: 0.72, ring_pad: 14, ring_curve_k: 0.75,
                           ring_curve_gap_k: 1.2, ring_yield_zone: 320, ring_yield_wait: 0.6, ring_yield_brake: 900 },
                  suction: { rows: 12, rows_hard: 8, hard_ids: [10, 15, 20, 25, 30] },
                  allocator: { level_alloc: true },
                  // chuyến mép bãi -> vạch dừng đi THEO vòng quanh bãi (dài hơn đường cong cũ): T = min(1,4, 0,4 + 0,9 ms x quãng)
                  parking: { out_accel: 6000, out_v0: 300, trip_t0: 0.4, trip_k: 0.0009, trip_max: 1.4, route_min: 0.3 } }
    };

    function isObj(v) { return v !== null && typeof v === 'object' && !(v instanceof Array); }

    function clone(v) {
        if (v instanceof Array) { var a = []; for (var i = 0; i < v.length; i++) a.push(clone(v[i])); return a; }
        if (isObj(v)) { var o = {}; for (var k in v) if (v.hasOwnProperty(k)) o[k] = clone(v[k]); return o; }
        return v;
    }

    function merge(a, b) {
        var out = clone(a);
        for (var k in b) {
            if (!b.hasOwnProperty(k)) continue;
            if (isObj(out[k]) && isObj(b[k])) out[k] = merge(out[k], b[k]);
            else out[k] = clone(b[k]);
        }
        return out;
    }

    /** car_scale k: mọi độ dài xe trong đơn vị bãi x k (giữ nguyên mọi tỉ lệ GR) — như Tuning._apply_car_scale. */
    function applyCarScale(cfg) {
        var pk = cfg.parking, k = +pk.car_scale || 1;
        if (Math.abs(k - 1) < 1e-9) return;
        for (var i = 0; i < pk.sizes.length; i++) {
            var s = pk.sizes[i];
            s.collide = [s.collide[0] * k, s.collide[1] * k];
            s.touch = [s.touch[0] * k, s.touch[1] * k];
            s.draw = [s.draw[0] * k, s.draw[1] * k];
            if (s.side) s.side = [s.side[0] * k, s.side[1] * k];
        }
        var keys = ['move_speed', 'collision_step_px', 'exit_margin', 'block_probe_step', 'block_probe_max'];
        for (var j = 0; j < keys.length; j++) pk[keys[j]] = pk[keys[j]] * k;
    }

    function profile(name) {
        if (!PROFILES.hasOwnProperty(name)) name = 'g29';
        var cfg = merge(merge(COMMON, G29_CORE), PROFILES[name]);
        cfg.name = name;
        applyCarScale(cfg);
        attachFoot(cfg);
        return cfg;
    }

    /**
     * Hình chiếm chỗ apron9 (đơn vị bãi) theo hướng: sizes[i].foot = {u, d, r, ur, dr: [rộng, dài]} (SHPark.footprint).
     * Vòng 6 (13/11): hộp VA CHẠM cũng theo hướng, suy từ chính hình chiếm chỗ TRÊN MÀN (khung u / d đã rút ngắn 0,68):
     * sizes[i].hit[o] = foot[o] x parking.hit_k (~0,88 rộng / 0,94 dài: chừa góc bo mũi / đuôi / đầu cánh) -> hộp va chạm
     * NẰM TRONG hình vẽ: hai máy bay không chồng hình thì không chồng hộp, máy bay đứng ngắn không cần chiếm 2 hàng, máy bay
     * nằm ngang thấp không làm làn ra cắt hàng bên (lỗi màn 10 vòng 5 khi hộp 62-65 rộng hơn máy bay ngang cao 58-60).
     */
    function attachFoot(cfg) {
        if (!APRON9) return;
        var sz = cfg.parking.sizes;
        for (var i = 0; i < sz.length && i < APRON9.len.length; i++) {
            var k = sz[i].draw[1] / APRON9.len[i], F = APRON9.foot[i], out = {}, hit = {};
            var kw = cfg.parking.hit_k[0], kl = cfg.parking.hit_k[1];
            for (var o in F) {
                if (!F.hasOwnProperty(o)) continue;
                out[o] = [F[o][0] * k, F[o][1] * k];
                hit[o] = [out[o][0] * kw, out[o][1] * kl];
            }
            sz[i].foot = out;
            sz[i].hit = hit;
        }
    }

    /** FNV-1a 32 bit của một chuỗi -> số nguyên không âm (seed tất định). */
    function hash(s) {
        var h = 0x811c9dc5;
        s = String(s);
        for (var i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
        }
        return h >>> 0;
    }

    /** PRNG mulberry32 (tất định, nhanh). next() [0,1); range(a,b) [a,b); int(a,b) nguyên trong [a,b]. */
    function rng(seed) {
        var st = (seed >>> 0) || 1;
        var r = {
            next: function () {
                st = (st + 0x6D2B79F5) >>> 0;
                var t = st;
                t = Math.imul ? Math.imul(t ^ (t >>> 15), t | 1) : mul32(t ^ (t >>> 15), t | 1);
                t ^= t + (Math.imul ? Math.imul(t ^ (t >>> 7), t | 61) : mul32(t ^ (t >>> 7), t | 61));
                return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
            },
            range: function (a, b) { return a + (b - a) * r.next(); },
            int: function (a, b) { return a + Math.floor(r.next() * (b - a + 1)); },
            u32: function () { return Math.floor(r.next() * 4294967296) >>> 0; }
        };
        return r;
    }

    // Math.imul thiếu ở JS cũ: nhân 32 bit bằng hai nửa 16 bit
    function mul32(a, b) {
        var ah = (a >>> 16) & 0xffff, al = a & 0xffff, bh = (b >>> 16) & 0xffff, bl = b & 0xffff;
        return ((al * bl) + (((ah * bl + al * bh) << 16) >>> 0)) | 0;
    }

    return { COMMON: COMMON, LAYOUTS: LAYOUTS, PROFILES: PROFILES, DEFAULT: 'g29', LIVE: 'live', profile: profile, merge: merge, clone: clone,
             hash: hash, rng: rng };
})();
