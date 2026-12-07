/**
 * GalaxyWingAssets - lớp nạp ảnh cho GalaxyWing.
 *
 * Lý do file này tồn tại: bộ đồ hoạ đang dùng là hàng trích từ một game
 * thương mại, chỉ để dựng bản chơi được trong lúc phát triển. Có ngày phải
 * thay bằng đồ tự vẽ. Nếu mã game gọi thẳng "res/GalaxyWing/gw_grunt_a_3.png"
 * thì hôm đó phải đục lại cả game.
 *
 * Nên: mã game chỉ biết VAI TRÒ ('grunt', bậc tiến hoá, boss màn 5). File này
 * là chỗ duy nhất biết vai trò đó ứng với file nào, mấy frame, to bao nhiêu.
 * Thay bộ đồ hoạ = thay file trong res/GalaxyWing/ rồi sửa bảng GW_ART ở dưới.
 *
 * Hai điểm về tỉ lệ:
 *
 *  - `tw` là bề ngang MONG MUỐN tính bằng đơn vị màn chơi, không phải bề ngang
 *    của file ảnh. Tỉ lệ co được tính lúc nạp từ bề ngang thật của texture.
 *    Bộ đồ hoạ mới có kích thước khác cũng vẫn ra đúng cỡ, không phải chỉnh tay.
 *
 *  - Ảnh gốc vẽ mọi phi thuyền CHÚC MŨI LÊN, kể cả máy bay địch (bản gốc xoay
 *    chúng lúc dựng cảnh). Vai trò nào bay xuống thì đánh dấu `down: true`;
 *    make() sẽ quay sẵn 180 độ. Lúc bổ nhào, lớp game cộng thêm góc đường bay
 *    vào GWAssets.baseRotation(role) chứ đừng gán thẳng.
 */

var GWAssets = (function () {

    var DIR = 'res/GalaxyWing/';
    var PREFIX = 'gw_';

    // vai trò -> { n: số frame, tw: bề ngang mong muốn, fps: tốc độ, down: quay 180 }
    // n = 1 nghĩa là ảnh tĩnh, tên file không có hậu tố số.
    // tw = 0 nghĩa là để nguyên cỡ gốc, bên gọi tự lo (dùng cho ảnh nền).
    var GW_ART = {
        // --- máy bay người chơi, mỗi bậc tiến hoá một dáng ---
        // Cỡ ĐO TỪ ẢNH MẪU, không ước lượng bằng mắt nữa.
        //
        // Đo trên ảnh chủ dự án gửi (Galaxiga thật, chụp màn dọc): thân tàu người
        // chơi rộng ~15,5% bề ngang màn. Khung chơi ở đây rộng 480 đơn vị, nên
        // 15,5% là ~74. Lần trước để 48 (10%) — vẫn bé hơn mẫu gần một nửa, nên
        // chủ dự án kêu tiếp là đúng.
        //
        // Thân to KHÔNG làm game khó hơn: vùng trúng đạn là GW_PLAYER_R (12 đơn
        // vị) cố định trong Defs, không lấy theo cỡ ảnh — đúng lối shmup, thân to
        // để nhìn cho đã, lõi nhỏ để né được.
        //
        // 03/11 vẽ lại (Codex, gw-reskin-art/v8): MỘT con tàu tiến hoá 5 cấp — cấp sau giữ
        // nguyên thân + thêm cánh/nòng/viền vàng (chủ dự án: "sau khi nâng cấp trông như 1
        // tàu khác, ko có cảm giác nâng cấp"). Cỡ giãn rộng hơn bản cũ (72..86) để thấy tàu
        // LỚN dần theo cấp; ảnh có cả lửa động cơ dài nên khung đã canh tâm theo THÂN tàu
        // (cut_ship.py) — tâm sprite vẫn là vùng trúng đạn.
        // 04/11: tàu / drone / nổ / thùng / thiên thạch đổi sang WebP (q90, alpha 100): 30 khung
        // tàu PNG nặng 2,6 MB. cut_ship.py / cut_obj.py vẫn xuất PNG — cắt lại thì nén lại.
        ship_x:        { n: 6, tw: 64, fps: 12, ext: '.webp' },
        ship_xx:       { n: 6, tw: 70, fps: 12, ext: '.webp' },
        ship_xxx:      { n: 6, tw: 77, fps: 12, ext: '.webp' },
        ship_ss:       { n: 6, tw: 83, fps: 12, ext: '.webp' },
        ship_sss:      { n: 6, tw: 90, fps: 12, ext: '.webp' },

        // --- drone bay kèm ---
        // Giữ đúng tỉ lệ cũ so với thân chính (~0,6 lần) để đội hình ba chiếc
        // nhìn vẫn ra "một chủ hai tớ", không thành ba tàu ngang cơ.
        drone_1:       { n: 6, tw: 42, fps: 12, ext: '.webp' },
        drone_2:       { n: 6, tw: 45, fps: 12, ext: '.webp' },
        drone_3:       { n: 6, tw: 47, fps: 12, ext: '.webp' },

        // --- bốn hạng địch, mỗi hạng TÁM biến thể: một biến thể cho một màn ---
        //
        // Trước đây grunt có 3 biến thể cho 8 màn, tức là từ màn 4 trở đi người
        // chơi gặp lại đúng con đã bắn ở màn 1. Nay đủ 8, đi hết game không thấy
        // lại con nào.
        //
        // `atk` = có chuỗi frame riêng lúc nhả đạn (gw_<vai trò>_atk_*.png).
        // playAttack() chạy chuỗi đó một lượt rồi trả về vòng lặp idle.
        //
        // Cỡ `tw` đọc cùng luật với vật phẩm rơi ở dưới: bề ngang gốc chia 1.8.
        // Bộ mới cố ý chọn ảnh gốc TO hơn bộ cũ ở hạng flag (97 px thay vì 45)
        // vì flag cũ để tw 46 trên ảnh 45 px là phóng 1,84 lần - nhoè sẵn từ
        // đầu, chỉ là chưa ai soi tới.
        grunt_a:       { n: 6,  tw: 40, fps: 10, down: true, atk: 8  },
        grunt_b:       { n: 6,  tw: 40, fps: 10, down: true, atk: 8  },
        grunt_c:       { n: 6,  tw: 40, fps: 10, down: true, atk: 8  },
        grunt_d:       { n: 6,  tw: 40, fps: 10, down: true, atk: 8  },
        grunt_e:       { n: 6,  tw: 40, fps: 10, down: true, atk: 6  },
        grunt_f:       { n: 6,  tw: 40, fps: 10, down: true, atk: 6  },
        grunt_g:       { n: 6,  tw: 40, fps: 10, down: true, atk: 6  },
        grunt_h:       { n: 6,  tw: 42, fps: 10, down: true, atk: 6  },
        guard_a:       { n: 6,  tw: 43, fps: 10, down: true, atk: 6  },
        guard_b:       { n: 6,  tw: 43, fps: 10, down: true, atk: 6  },
        guard_c:       { n: 6,  tw: 43, fps: 10, down: true, atk: 6  },
        guard_d:       { n: 6,  tw: 43, fps: 10, down: true, atk: 6  },
        guard_e:       { n: 6,  tw: 43, fps: 10, down: true, atk: 6  },
        guard_f:       { n: 5,  tw: 45, fps: 10, down: true, atk: 4  },
        guard_g:       { n: 5,  tw: 45, fps: 10, down: true, atk: 4  },
        guard_h:       { n: 5,  tw: 45, fps: 10, down: true, atk: 4  },
        flag_a:        { n: 5,  tw: 48, fps: 10, down: true, atk: 5  },
        flag_b:        { n: 5,  tw: 48, fps: 10, down: true, atk: 5  },
        flag_c:        { n: 5,  tw: 48, fps: 10, down: true, atk: 5  },
        flag_d:        { n: 5,  tw: 48, fps: 10, down: true, atk: 5  },
        flag_e:        { n: 6,  tw: 48, fps: 10, down: true, atk: 6  },
        flag_f:        { n: 6,  tw: 48, fps: 10, down: true, atk: 6  },
        flag_g:        { n: 6,  tw: 48, fps: 10, down: true, atk: 6  },
        flag_h:        { n: 6,  tw: 48, fps: 10, down: true, atk: 6  },

        // --- hạng MỚI "elite": xuất hiện từ màn 4, dày máu, bắn rát ---
        // Đây là bộ đồ hoạ công phu nhất bên bản gốc (idle 41 frame, attack 21
        // frame). Lấy cách quãng còn 10/8 frame cho nhẹ đường tải.
        elite_a:       { n: 10, tw: 50, fps: 12, down: true, atk: 8  },
        elite_b:       { n: 10, tw: 50, fps: 12, down: true, atk: 8  },
        elite_c:       { n: 10, tw: 50, fps: 12, down: true, atk: 8  },
        elite_d:       { n: 10, tw: 50, fps: 12, down: true, atk: 8  },
        elite_e:       { n: 10, tw: 50, fps: 12, down: true, atk: 8  },
        elite_f:       { n: 10, tw: 50, fps: 12, down: true, atk: 8  },
        elite_g:       { n: 10, tw: 50, fps: 12, down: true, atk: 8  },
        elite_h:       { n: 10, tw: 50, fps: 12, down: true, atk: 8  },

        // --- hạng MỚI "raider" (#363): CÔN TRÙNG, không phải phi thuyền ---
        //
        // Lời chủ dự án: "địch chưa đủ đa dạng". Đúng, và cái thiếu KHÔNG phải
        // số biến thể — bốn hạng cũ đã 8 biến thể mỗi hạng, 32 con khác nhau.
        // Cái thiếu là BÓNG DÁNG: cả 32 con đều là tàu có cánh, đối xứng trục
        // dọc, mũi nhọn. Người chơi nhìn một lưới nào cũng thấy hệt lưới nào,
        // nên "đa dạng" tính bằng số con là tự dối mình.
        //
        // Tám con dưới đây là bọ, nhện, rùa — thân bè ngang, không đối xứng
        // kiểu tàu, chân càng thò ra hai bên. Đứng chung một lưới với tàu là
        // nhìn ra ngay có hai loài khác nhau trên màn.
        //
        // Nguồn: dynamiclevellocal_assets_all + datapack của bản gốc, tám họ
        // này CHƯA TỪNG được dùng. Xem tools/extract_galaxywing_art.py để biết
        // họ nào ra vai trò nào; không tự vẽ một nét.
        //
        // `tw` KHÔNG đều tám con, vì ảnh gốc lệch nhau nhiều (55 tới 97 px) mà
        // trần nét là ảnh gốc / 1.8:
        //   b (Splitshot 55px) 38 và f (rùa 57px) 39 — hai con ảnh nhỏ nhất,
        //     phải hạ xuống để mức phóng còn ~1.36, dưới ngưỡng vỡ 1.5.
        //   a/d/g (Bọ chét 97px) 42 — thoải mái, còn THU NHỎ chứ không phóng.
        // Sau khi nhân 1.10 của #365 thì cả tám nằm trong 42-46 đơn vị, tức
        // cùng một hạng cỡ với guard (43-45): raider là hạng ngang guard về
        // thị giác, đắt hơn grunt nhưng chưa tới flag.
        raider_a:      { n: 5,  tw: 42, fps: 10, down: true, atk: 5  },
        raider_b:      { n: 8,  tw: 38, fps: 12, down: true, atk: 11 },
        raider_c:      { n: 6,  tw: 42, fps: 10, down: true, atk: 4  },
        raider_d:      { n: 5,  tw: 42, fps: 10, down: true, atk: 5  },
        raider_e:      { n: 6,  tw: 42, fps: 10, down: true, atk: 8  },
        raider_f:      { n: 6,  tw: 39, fps: 10, down: true, atk: 6  },
        raider_g:      { n: 5,  tw: 42, fps: 10, down: true, atk: 5  },
        raider_h:      { n: 9,  tw: 40, fps: 12, down: true, atk: 5  },

        // --- lính con boss đẻ ra ---
        // Bản gốc đặt tên bộ này là "Minions_Special", tức là họ vẽ riêng cho
        // đúng việc này. Trước mình mượn tạm sprite grunt, nhìn ra "boss gọi
        // thêm quân thường" chứ không ra "boss đẻ ra thứ gì đó".
        minion_a:      { n: 8,  tw: 44, fps: 12, down: true, atk: 8  },
        minion_b:      { n: 8,  tw: 44, fps: 12, down: true, atk: 8  },
        minion_c:      { n: 8,  tw: 44, fps: 12, down: true, atk: 8  },
        minion_d:      { n: 8,  tw: 44, fps: 12, down: true, atk: 8  },

        // --- 8 boss thường. tw để 0 vì lấy theo def.w, xem bossSprite() ---
        boss_1:        { n: 6, tw: 0, fps: 8, down: true },
        boss_2:        { n: 5, tw: 0, fps: 8, down: true },
        boss_3:        { n: 6, tw: 0, fps: 8, down: true },
        // Riêng boss 4 bên gốc có vẽ chuỗi frame lúc nhả đạn, bảy con kia không.
        boss_4:        { n: 5, tw: 0, fps: 8, down: true, atk: 5 },
        boss_5:        { n: 6, tw: 0, fps: 8, down: true },
        boss_6:        { n: 6, tw: 0, fps: 8, down: true },
        boss_7:        { n: 8, tw: 0, fps: 8, down: true },
        boss_8:        { n: 6, tw: 0, fps: 8, down: true },

        // --- 22 boss thường vẽ mới (Codex 03/11, gw-reskin-art/v8/cut_boss.py) ---
        // Một khung, mặt quay xuống sẵn (không down). WebP cho nhẹ CDN. `lazy`: KHÔNG nạp
        // trước ở preload — 22 tấm ~500 px là ~15 MB texture mà một ván chỉ gặp một con;
        // make() tự nạp lúc cần (new cc.Sprite(path) đọc thẳng file trên máy).
        boss_9:       { n: 1, tw: 0, ext: '.webp', lazy: true },
        boss_10:      { n: 1, tw: 0, ext: '.webp', lazy: true },
        boss_11:      { n: 1, tw: 0, ext: '.webp', lazy: true },
        boss_12:      { n: 1, tw: 0, ext: '.webp', lazy: true },
        boss_13:      { n: 1, tw: 0, ext: '.webp', lazy: true },
        boss_14:      { n: 1, tw: 0, ext: '.webp', lazy: true },
        boss_15:      { n: 1, tw: 0, ext: '.webp', lazy: true },
        boss_16:      { n: 1, tw: 0, ext: '.webp', lazy: true },
        boss_17:      { n: 1, tw: 0, ext: '.webp', lazy: true },
        boss_18:      { n: 1, tw: 0, ext: '.webp', lazy: true },
        boss_19:      { n: 1, tw: 0, ext: '.webp', lazy: true },
        boss_20:      { n: 1, tw: 0, ext: '.webp', lazy: true },
        boss_21:      { n: 1, tw: 0, ext: '.webp', lazy: true },
        boss_22:      { n: 1, tw: 0, ext: '.webp', lazy: true },
        boss_23:      { n: 1, tw: 0, ext: '.webp', lazy: true },
        boss_24:      { n: 1, tw: 0, ext: '.webp', lazy: true },
        boss_25:      { n: 1, tw: 0, ext: '.webp', lazy: true },
        boss_26:      { n: 1, tw: 0, ext: '.webp', lazy: true },
        boss_27:      { n: 1, tw: 0, ext: '.webp', lazy: true },
        boss_28:      { n: 1, tw: 0, ext: '.webp', lazy: true },
        boss_29:      { n: 1, tw: 0, ext: '.webp', lazy: true },
        boss_30:      { n: 1, tw: 0, ext: '.webp', lazy: true },

        // --- 10 boss KHỔNG LỒ của các màn mốc (cứ 20 màn một con) ---
        //
        // n:1 và KHÔNG phải vì lười. Đã quét lại LẦN HAI (task #364, quét cả 43
        // bundle của bản gốc chứ không phải một thư mục Sprite như lần đầu):
        //   - bản gốc CÓ hoạt ảnh boss thật, dạng Spine skeleton nằm trong
        //     TextAsset của các bundle khác (Boss_cua, BossEchSat, BossBuomBuom,
        //     Boss_UCO, Apriestess...), tổng 17 bộ xương boss đọc được;
        //   - nhưng KHÔNG bộ nào là mười con này. Mười con này bên gốc là lớp
        //     BossMode_*, hoạt ảnh của chúng cũng là Spine (BaseActionBoss có
        //     trường SkeletonAnimation animBoss) nhưng bộ xương nằm ở bundle TẢI
        //     VỀ, không có trong APK nên không moi ra được.
        //   - trong APK chỉ có đúng một tấm minh hoạ mỗi con, không frame anh em,
        //     không AnimationClip, và alpha của cả mười tấm là MỘT khối liền
        //     (đã đo) nên cũng không tách được bộ phận rời.
        // Vậy chuyển động của chúng làm bằng cc action + nhịp số bên GWBoss.
        //
        // Cũng đừng khai n>1 cho "chắc": _build hễ thấy nhiều hơn một khung là
        // dựng cc.Animation và make() cho chạy repeatForever — trỏ vào file không
        // tồn tại thì ra ô trắng nhấp nháy.
        //
        // glow: true — có file gw_giant_<n>_glow.png đi kèm, là lớp mắt/động cơ
        // tách ra TỪ CHÍNH tấm ảnh gốc (tools/make_giant_glow.py), không phải nét
        // vẽ thêm. GWBoss phủ nó lên thân bằng blend cộng rồi cho thở.
        //
        // down: false — khác cả tám boss thường. Ảnh gốc của boss thường vẽ máy bay
        // chúc mũi LÊN nên phải quay 180 độ; mấy con này vẽ sẵn hướng xuống, quay
        // thêm là chúng lộn ngược.
        //
        // tw để 0 như boss thường: bề ngang lấy từ def (GW_GIANT_DEFS[i].w) qua
        // bossSprite(), để bảng cỡ và bảng chỉ số không bao giờ lệch nhau.
        giant_1:       { n: 1, tw: 0, glow: true },
        giant_2:       { n: 1, tw: 0, glow: true },
        giant_3:       { n: 1, tw: 0, glow: true },
        giant_4:       { n: 1, tw: 0, glow: true },
        giant_5:       { n: 1, tw: 0, glow: true },
        giant_6:       { n: 1, tw: 0, glow: true },
        giant_7:       { n: 1, tw: 0, glow: true },
        giant_8:       { n: 1, tw: 0, glow: true },
        giant_9:       { n: 1, tw: 0, glow: true },
        giant_10:      { n: 1, tw: 0, glow: true },

        // --- đạn (to theo thân tàu: đạn cũ 9px lọt thỏm, khó thấy làn bắn) ---
        // Đo trên ảnh mẫu: viên đạn bên Galaxiga rộng ~2% bề ngang màn nhưng DÀI
        // gấp bốn bề ngang nó, và bắn ra thành chùm dày. Đạn ở đây rộng tương
        // đương rồi (13/480 = 2,7%) nhưng ảnh gốc chỉ cao gấp đôi bề ngang, nên
        // nhìn ra hạt chứ không ra vệt. Nới lên 17 để vệt đạn dài ~36 đơn vị —
        // đủ để mắt bắt được làn bắn khi thân tàu đã to gấp rưỡi.
        bullet_p:      { n: 1, tw: 17 },
        // Đạn người chơi lên đời theo bậc: bản gốc vẽ hẳn ba cỡ nòng cho cùng
        // một máy bay (ABC -> XXX -> SSS). Xem bulletRole().
        bullet_p2:     { n: 1, tw: 19 },
        bullet_p3:     { n: 1, tw: 22 },

        // --- ba LOẠI đạn, mỗi loại bốn CẤP (#306) ---
        //
        // Ba bộ bullet_p/p2/p3 ở trên mã hoá CẤP bằng MÀU (xanh -> vàng -> tím).
        // Từ #306 màu mang nghĩa khác hẳn: màu = LOẠI đạn, còn cấp thì đọc bằng
        // CỠ. Hai quy ước đó đá nhau nên bộ cũ chỉ còn dùng cho vài chỗ hiển thị
        // ngoài ván (icon nâng cấp), đường bắn trong ván chuyển hết sang đây.
        //
        // Nguồn là lưới `player9_bullet<cấp>_<màu>.png` của bản gốc: bốn cấp x
        // năm màu, cùng một hình, cấp cao chỉ là phóng to. Lấy màu 4/1/2 = đỏ /
        // xanh lá / xanh dương. Không tự vẽ nét nào.
        //
        // Thang tw 15/17/19/21 hẹp hơn thang cũ (17/19/22) là cố ý: nay có BỐN
        // bậc phải nhét vừa cùng một khoảng, mà bậc 1 cũng cần bé hơn đạn cũ để
        // còn chỗ cho bậc 4 to lên mà không che mất địch. Ảnh gốc rộng
        // 31/42/55/64 px nên ở hệ số 1.8 (BlueStacks 900px) vẫn là thu nhỏ,
        // không nhoè — xem đoạn bàn về TRẦN TRÊN ở dưới.
        bullet_r1:     { n: 1, tw: 15 },   // BLAZE  - đỏ
        bullet_r2:     { n: 1, tw: 17 },
        bullet_r3:     { n: 1, tw: 19 },
        bullet_r4:     { n: 1, tw: 21 },
        bullet_g1:     { n: 1, tw: 15 },   // VENOM  - xanh lá
        bullet_g2:     { n: 1, tw: 17 },
        bullet_g3:     { n: 1, tw: 19 },
        bullet_g4:     { n: 1, tw: 21 },
        bullet_b1:     { n: 1, tw: 15 },   // FROST  - xanh dương
        bullet_b2:     { n: 1, tw: 17 },
        bullet_b3:     { n: 1, tw: 19 },
        bullet_b4:     { n: 1, tw: 21 },
        bullet_e1:     { n: 1, tw: 18 },
        bullet_e2:     { n: 1, tw: 17, down: true },
        bullet_e3:     { n: 1, tw: 17, down: true },
        // Năm kiểu đạn địch nữa, đổi theo màn. Bản gốc đặt tên đạn theo con
        // quái bắn ra nó (enemie_bullet_ruoi, ..._sung_may) - giữ đúng ý đó:
        // enemyBulletRole() lấy theo màn nên mỗi màn một làn đạn khác màu.
        bullet_e4:     { n: 1, tw: 17, down: true },
        bullet_e5:     { n: 1, tw: 19, down: true },
        bullet_e6:     { n: 1, tw: 19, down: true },
        bullet_e7:     { n: 1, tw: 17, down: true },
        bullet_e8:     { n: 1, tw: 17, down: true },
        // Chín viên nữa, đợt hai. Vì sao cần thêm: xem EBULLET_BANK.
        //
        // `spin` là số ĐỘ MỖI GIÂY viên đạn tự quay (không có = đứng yên). Chỉ
        // đặt cho hình ĐỐI XỨNG QUAY — phi tiêu, dấu cộng, chạc ba: có quay thì
        // đọc ra "vật xoay tít", không quay thì đọc ra cái sticker trôi ngang.
        // Hình có đầu có đuôi (mũi tên, cánh dơi, tia sét) tuyệt đối KHÔNG quay:
        // quay là xoá mất cái hướng bay mà người chơi đang đọc để né.
        bullet_e9:     { n: 1, tw: 20, spin: 300 },
        bullet_e10:    { n: 1, tw: 22, spin: 220 },
        bullet_e11:    { n: 1, tw: 18, down: true },
        bullet_e12:    { n: 1, tw: 18, down: true },
        bullet_e13:    { n: 1, tw: 22, spin: -260 },
        bullet_e14:    { n: 1, tw: 17, down: true },
        bullet_e15:    { n: 1, tw: 28, down: true },
        bullet_e16:    { n: 1, tw: 28, down: true },
        bullet_e17:    { n: 1, tw: 19, down: true },
        bullet_boss:   { n: 1, tw: 22, down: true },

        // --- hiệu ứng ---
        //
        // explode = quả nổ lúc tàu/đá/hộp CHẾT HẲN (task #519). Bảy khung cắt từ
        // explo_thanksgiving_0..21 của bản gốc, đều 85x128: vòng sáng vàng → chớp
        // trắng → cầu lửa vỡ ra → khói xám cuộn lên rồi tan.
        //
        // Bộ khung cũ tên là "TenluaX_Boom" — ĐÚNG CÁI BẪY của vụ 'spark' ở #514:
        // TenluaX là tên một CON QUÁI, Boom là hoạt ảnh TẤN CÔNG của nó. Nên suốt
        // từ trước tới giờ mỗi lần bắn rơi một con địch, chỗ nó chết loè lên một
        // con quái tròn thân xanh ngọc mồm cam 75x53, không phải một vụ nổ.
        //
        // `addBlend` KHÔNG PHẢI tuỳ chọn cho đẹp — thiếu nó là hỏng: ảnh gốc nền
        // ĐEN ĐẶC, alpha 255 khắp tấm (bản gốc vẽ để trộn cộng, y như Eff_ring_1
        // của drop_glow). Vẽ thường thì mỗi vụ nổ kéo theo một ô vuông đen.
        //
        // tw 46 → 66 vì hai lẽ, và phải nhìn cả hai mới ra con số này:
        //  1. Khung mới DỌC (85x128) chứ không ngang như khung quái cũ (75x53).
        //  2. Lửa KHÔNG lấp đầy khung: phần sáng rõ chỉ chiếm ~74% bề ngang tấm
        //     (đo bbox ở ngưỡng sáng 60/255, khung 2). Cứ để tw 46 thì bề ngang
        //     lửa nhìn thấy chỉ còn 46*1.2*0.74 ≈ 41 — bé hơn hẳn con grunt (53)
        //     vừa chết, đọc ra "tàu tự biến mất" chứ không ra "tàu nổ".
        // 66 → 79 sau GW_OBJ_UPSCALE, phần lửa nhìn thấy ≈ 59 rộng × 87 cao: hơn
        // grunt (53), ngang elite (66), và cao hơn thân tàu nên trùm kín cái xác.
        // 03/11 vẽ lại (Codex, v8/cut_obj.py): quả cầu lửa -> vỡ lửa -> khói tím xám tan dần,
        // nền TRONG SUỐT thật nên blend thường (khói cộng sáng thì thành mây trắng chói).
        explode:       { n: 7, tw: 70, fps: 18, ext: '.webp' },
        // spark = chớp trúng đạn trên con địch CHƯA chết (task #514).
        // Sáu khung mới cắt từ hit.png của bản gốc (lưới 4x4, ô 125x125): vòng
        // xung kích nở ra từ một chấm sáng rồi tan. Bộ khung cũ tên là "Blast"
        // nhưng đó là sáu khung idle của một CHIẾC MÁY BAY địch tên Blast, nên
        // mỗi lần bắn trúng lại loè lên một cái phi thuyền con 37x33.
        // tw lên 20 -> 26 vì vòng sáng có phần rỗng ở giữa: để 20 thì vành sáng
        // chỉ còn vài pixel, lẫn luôn vào thân tàu. 26 (x1.20 của #515 = 31) là
        // hơn nửa bề ngang con grunt — đủ thấy mà chưa che mất con địch.
        spark:         { n: 6, tw: 26, fps: 26 },
        // Chớp đầu nòng và vòng khiên ĐI THEO thân tàu: thân lên 72 mà hai cái
        // này giữ 26/46 thì chớp thành đốm tàn thuốc, còn khiên co vào trong
        // thân — nhìn ra cái vòng cổ chứ không ra lớp bảo vệ.
        flash:         { n: 1, tw: 34 },
        shield:        { n: 1, tw: 88 },
        // --- vật phẩm rơi ---
        // Cả ba từng ở 18-22, tức là XẤP XỈ VIÊN ĐẠN (17) trong khi thân tàu rộng
        // 72. Giữa một màn đầy đạn địch thì món quà rơi ra lẫn luôn vào làn đạn:
        // người chơi không kịp phân biệt "cái này ăn được" với "cái này né đi", nên
        // toàn né mất phần thưởng. Nay để khoảng NỬA bề ngang tàu: gấp đôi viên đạn
        // nên nhận ra ngay, mà chưa to tới mức che mất làn đạn phía sau.
        //
        // TRẦN TRÊN là ảnh gốc, không phải mắt nhìn. Sprite phóng quá cỡ gốc thì
        // cocos lọc bilinear (cả game không chỗ nào đặt GL_NEAREST) → nét nhoè, giữa
        // một game pixel art là lộ ngay. Cỡ gốc: shield 59x60, coin 48x48,
        // tier 232x221, drone_1 86x72. Màn thiết kế rộng 500 nên trên máy 900px
        // (BlueStacks) hệ số 1.8, máy 1080px là 2.16 — lấy 1.8 mà tính thì
        // tw <= gốc/1.8: shield <= 32, coin <= 26. Đừng nới quá mấy số này.
        //
        // Coin nhỏ hơn hai món kia một bậc vì coin rơi nhiều nhất; để bằng cỡ là
        // màn đặc kín xu.
        coin:          { n: 8, tw: 26, fps: 12 },
        pickup_tier:   { n: 1, tw: 36 },
        pickup_shield: { n: 1, tw: 34 },

        // Ba viên đá ĐỔI LOẠI ĐẠN (#306). Bản gốc có sẵn bộ Infinity Stone làm
        // vật phẩm, mỗi viên 6 khung nhấp nháy, và may là màu khớp luôn với ba
        // loại đạn: Reality đỏ, Time xanh lá, Space xanh dương.
        //
        // Chọn đúng ba viên này còn vì HÌNH chúng khác nhau chứ không chỉ khác
        // màu (viên tròn / ngôi sao bốn cánh / quả cầu có vành) — người mù màu
        // vẫn phân biệt được đang nhặt loại nào, mà không phải dán chữ lên item.
        //
        // tw 32 nằm giữa pickup_shield (34) và coin (26): to hơn xu vì đây là
        // món đổi lối chơi, nhỏ hơn khiên vì nó rơi thường xuyên hơn khiên.
        stone_blaze:   { n: 6, tw: 32, fps: 10 },
        stone_venom:   { n: 6, tw: 32, fps: 10 },
        stone_frost:   { n: 6, tw: 32, fps: 10 },

        // VÒNG SÁNG bọc quanh mọi vật phẩm rơi (xem _dropAt). Cỡ do bên gọi
        // quyết theo cỡ món đồ nên để nguyên ảnh gốc (tw:0).
        //
        // Ảnh gốc Galaxiga: `Eff_ring_1.png` trong bundle duplicateassetisolation
        // — một VÒNG rỗng ruột, sáng ở vành rồi nhoè dần vào trong. Rỗng ruột là
        // thứ cần đúng ở đây: vòng đặc thì nó nằm dưới món đồ và biến món đồ
        // thành một vệt sáng không đọc ra hình gì.
        //
        // Nền ảnh là ĐEN ĐẶC chứ không phải trong suốt (bên họ vẽ để trộn cộng).
        // Cứ addChild bình thường là ra một ô vuông đen giữa màn — phải đặt
        // blend cộng (SRC_ALPHA, ONE), lúc đó đen = vô hình. Xem _makeDropHalo.
        drop_glow:     { n: 1, tw: 0 },

        // (icon màn UPGRADES: bộ gu_ico_* vẽ theo mockup up_1, GalaxyWingEquip nạp
        // thẳng theo đường dẫn — các vai trò ico_* của Galaxiga đã gỡ cùng file.)

        // --- hộp quà của đợt thưởng ---
        // Ba cái rương lootbox của bản gốc (boxRandom/boxPlane/boxDrone, 95x94).
        // Chọn đúng ba cái này vì mặt hộp đã VẼ SẴN thứ nằm trong: dấu hỏi, thân
        // tàu, con drone. Người chơi nhìn hộp là biết nên ưu tiên bắn cái nào,
        // không phải bắn hú hoạ rồi mới biết vừa bỏ lỡ gì.
        //
        // 72 chứ không phải 58: ở 58 thì trên máy thật cái rương chỉ nhỉnh hơn
        // đầu đạn, đợt thưởng đọc ra như một trận mưa hạt lấm tấm chứ không phải
        // "bắn hộp quà". Đổi lại phải THƯA hộp đi (xem GW_CRATE.gap) để hộp to
        // không bịt mất làn đạn phía sau.
        //
        // 72 x 1.8 = 130 pixel máy, tức phóng 1.37 lần ảnh gốc 95. Có nhoè nhẹ
        // nhưng đây là art khối vuông viền dày, phóng cỡ này mắt không bắt được;
        // ngưỡng an toàn thật sự chỉ vỡ khi vượt khoảng 1.5 lần.
        crate_a:       { n: 1, tw: 72, ext: '.webp' },
        crate_b:       { n: 1, tw: 72, ext: '.webp' },
        crate_c:       { n: 1, tw: 72, ext: '.webp' },

        // --- thiên thạch của đợt né ---
        //
        // ĐÂY LÀ ART GỐC, tên file bên Galaxiga là ThienthachX1..X5
        // (datapack/Sprite, 65x65 cả năm tấm). Trước đó chỗ này là một hòn đá tự
        // cắt ra từ ảnh nền rồi tách alpha — thứ duy nhất trong cả res/GalaxyWing
        // không phải đồ của họ. Lần tìm trước hụt vì chỉ dò tên tiếng Anh
        // (meteor/stone/rock/asteroid); họ đặt tên tiếng Việt không dấu.
        //
        // Năm tấm KHÔNG phải hoạt ảnh xoay mà là năm MỨC VỠ: X1 lành lặn, X2..X5
        // vết nứt hở dần và sáng lên như dung nham bên trong. Bản gốc có bộ này
        // nghĩa là bên họ hòn đá BẮN VỠ ĐƯỢC, nên bên mình cũng cho vỡ (xem
        // GW_METEOR.hp) và đổi frame theo máu còn lại. Khai thành năm vai trò một
        // frame chứ không phải một vai trò n:5, vì n>1 là _build tự dựng
        // cc.Animation rồi make() cho chạy vòng lặp — hòn đá sẽ tự nứt tự lành.
        //
        // 48 chứ không phải 34. 34 là đúng trần 65/1.8 - tức 1:1 pixel, sắc nét
        // tuyệt đối - nhưng ở cỡ đó hòn đá bé hơn cả cái cánh tàu mình, người
        // chơi không thấy đáng để né, mà né thiên thạch chính là toàn bộ nội
        // dung của đợt đó. Chấp nhận phóng 1.33 lần (48x1.8 = 86 pixel máy trên
        // ảnh 65) để lấy lại sức nặng; bù lại số hòn phải giảm, xem gwMeteorGap.
        //
        // Năm tấm cùng 65x65 nên chỉ cần đổi đều cả năm - meteorWear() đổi frame
        // mà giữ nguyên tỉ lệ co, lệch một tấm là hòn đá giật cỡ lúc nứt.
        meteor:        { n: 1, tw: 48, ext: '.webp' },
        meteor_hit1:   { n: 1, tw: 48, ext: '.webp' },
        meteor_hit2:   { n: 1, tw: 48, ext: '.webp' },
        meteor_hit3:   { n: 1, tw: 48, ext: '.webp' },
        meteor_hit4:   { n: 1, tw: 48, ext: '.webp' },

        // Mảnh đá văng ra lúc vỡ — Da_vo_1/2/3 của bản gốc, chính là mảnh vụn họ
        // dùng cho cùng hòn đá đó (21-23 pixel, nên tw 14 là kịch trần).
        chip_a:        { n: 1, tw: 14, ext: '.webp' },
        chip_b:        { n: 1, tw: 14, ext: '.webp' },
        chip_c:        { n: 1, tw: 14, ext: '.webp' },

        // --- đợt LASER, bom, thanh máu boss, cảnh báo boss (đợt nâng cấp #180) ---
        //
        // Mấy vai trò dưới đây đều tw:0 (giữ nguyên cỡ ảnh, tự co ở chỗ dùng) vì
        // không cái nào là "một con vật thể có bề ngang cố định":
        //
        //   laser_seg  đốt tia 144x24 — GalaxyWingGameLayer kéo giãn theo CHIỀU DÀI
        //              tia (setScaleX) và theo ĐỘ DÀY của pha nạp/pha bắn
        //              (setScaleY), nên khai sẵn một bề ngang ở đây là số chết.
        //   bomb       250x290, dùng ở hai cỡ khác nhau: mặt nút bom (~34) và món
        //              đồ rơi (~26). Cỡ đặt tại chỗ gọi.
        //   bar_frame  khung thanh máu boss 228x18 — co theo bề ngang MÀN HÌNH.
        //   bar_fill / bar_fill_r  ruột thanh máu; ruột KHÔNG co ngang theo máu mà
        //              bị CẮT bằng setTextureRect (co ngang là vệt gradient bị ép
        //              lại, nhìn ra thanh máu đầy mà hẹp thay vì thanh máu vơi).
        //   warn_bg / warn_boss / warn_incoming / warn_strip
        //              BỐN MẢNH CỦA BIỂN "BOSS INCOMING", lấy nguyên từ atlas
        //              spine `datapack/warningboss` của bản gốc (file kèm
        //              warningboss.atlas.txt cho toạ độ từng vùng):
        //                warn_bg       boss_warning_BG  512x256 — băng gạch chéo,
        //                              hai vạch sáng viền và hai chỉ vàng mảnh
        //                warn_boss     Text_boss        255x61  — chữ BOSS
        //                warn_incoming Text_incoming    237x24  — chữ INCOMING
        //                warn_strip    text_warning     118x19  — ô "WARNING⚠"
        //                              để RẢI LẶP dọc hai vạch sáng
        //              Cả bốn giữ nguyên cỡ gốc (tw:0) vì GameLayer dựng chúng
        //              trong một node CON đã co theo đúng tỉ lệ băng — xem
        //              _beginBoss. Co sẵn ở đây là co hai lần.
        //
        //              (Bản trước chỗ này là băng sọc vẽ tay bằng cc.DrawNode +
        //              hai biển tam giác gw_warn_tri.png. Chủ dự án đối chiếu
        //              ảnh bản gốc và yêu cầu dùng đúng đồ của họ; file
        //              gw_warn_tri.png đã xoá theo.)
        //   claw       CÀNG CUA 53x104, ảnh gốc Galaxiga: vùng "Cang trai" trong
        //              atlas spine `droneingame_assets_all/cang cua.png`. Bên họ
        //              đây là một BONE rời chứ không phải mảnh ghép của tấm boss —
        //              đúng thứ cần cho chiêu "ném cả tay ra" (GWBoss clawThrow).
        laser_seg:     { n: 1, tw: 0 },
        bomb:          { n: 1, tw: 0 },
        bar_frame:     { n: 1, tw: 0 },
        bar_fill:      { n: 1, tw: 0 },
        bar_fill_r:    { n: 1, tw: 0 },
        warn_bg:       { n: 1, tw: 0 },
        warn_boss:     { n: 1, tw: 0 },
        warn_incoming: { n: 1, tw: 0 },
        warn_strip:    { n: 1, tw: 0 },
        claw:          { n: 1, tw: 0 },

        // --- vòng sáng sau sao (đồ gốc datapack: level_ring_par) ---
        //
        // Màn bản đồ (gm_*) và bảng qua màn (gp_*, GWPop) đã vẽ lại hết theo reskin
        // 03/11 nên các vai trò nút/đường nối/ổ khoá/sao cũ đã gỡ cùng file. Còn lại:
        //   map_ring        level_ring_par, vòng sáng bung ra khi sao nện xuống ô
        //
        // tw 0 vì chỗ dùng tự chọn cỡ theo bố cục chứ không đi qua bảng này.
        map_ring:      { n: 1, tw: 0 }
        // Nền màn chơi KHÔNG nằm trong bảng này (reskin 03/11): mỗi cảnh là hai
        // tấm WebP lớn gw_scene_<tên>_0/_1, GWBackground tự nạp lúc đổi cảnh để
        // khỏi giữ cả tám tấm trong bộ nhớ như các vai trò preload ở đây.
    };

    /**
     * #365 — MỌI PHI THUYỀN TRONG VÁN TO THÊM 10%.
     *
     * Làm ở ĐÂY, một chỗ, bằng một hệ số — chứ không sửa tay 30 con số `tw` ở
     * trên. Hai lý do: mấy con số đó đều có chú thích giải thích vì sao là số
     * đó (đo từ ảnh mẫu, trần nét = rộng gốc / 1.8...), sửa đè lên là mất hết
     * lý lẽ; và lần sau chủ dự án đổi ý thì chỉ phải sửa MỘT số.
     *
     * Bắt theo TIỀN TỐ vai trò, nên hạng địch mới thêm sau này (xem VARIANTS)
     * chỉ cần đặt tên đúng tiền tố là tự lớn theo, không ai phải nhớ quay lại
     * bảng này.
     *
     * KHÔNG có boss và giant trong danh sách. Không phải bỏ sót:
     *  - Bề ngang boss lấy từ GW_BOSS_DEFS[i].w / GW_GIANT_DEFS[i].w, mà con số
     *    đó vừa là TRẦN NÉT (rộng ảnh gốc / 1.8) vừa là NGÂN SÁCH BỐ CỤC. Con
     *    giant_10 đã chiếm 400/500 = 80% bề ngang sân; cộng 10% thành 88% thì
     *    nó gần như không còn chỗ đi ngang, mà đi ngang là toàn bộ cách né
     *    của trận boss đó.
     *  - Vượt trần nét là ảnh nhoè ngay, vì cocos lọc bilinear.
     * Nếu có ngày cần boss to hơn thì phải sửa thẳng hai bảng def kèm việc rà
     * lại biên di chuyển bên GalaxyWingBoss, không phải nhân đại ở đây.
     *
     * VÙNG VA CHẠM đi kèm ở GalaxyWingDefs (GW_PLAYER_R, GW_ENEMY_DEFS[].r) —
     * hai bảng đó ghi số cứng chứ không suy từ cỡ ảnh, nên phải nhân TAY theo
     * đúng hệ số này. Xem GW_SHIP_UPSCALE bên đó.
     *
     * ─────────────────────────────────────────────────────────────────
     * #515 — MỌI OBJECT TRONG VÁN TO THÊM 20% NỮA.
     *
     * Cùng một vòng lặp, hai danh sách tiền tố:
     *   SHIP_PFX  nhân GW_SHIP_UPSCALE (= 1.10 x 1.20 = 1.32) — phi thuyền,
     *             tức phần của #365 cộng dồn với phần của #515.
     *   OBJ_PFX   nhân GW_OBJ_UPSCALE (= 1.20) — mọi vật thể còn lại bay trong
     *             ván: đạn mình, đạn địch, đá quý đổi súng, vật phẩm, xu, khiên,
     *             thiên thạch, mảnh đá văng, hộp quà, và ba hiệu ứng nổ/tia/chớp
     *             (hiệu ứng phải to theo, không thì vụ nổ bé hơn cái xác).
     *
     * KHÔNG có trong cả hai danh sách, và đều là cố ý:
     *   • boss_ / giant_  — lý do đã ghi ở trên, #515 không đổi gì.
     *   • bar_* / warn_*  — thanh máu boss và biển báo, cũng là giao diện.
     *   • tw:0 (laser_seg, bomb, drop_glow, nền, tường...) — mấy cái đó không có
     *                       bề ngang cố định, cỡ do chỗ gọi quyết; chỗ nào là
     *                       object trong ván thì đã nhân tại chỗ gọi.
     *
     * GIÁ PHẢI TRẢ, ghi ra để lần sau không ai tưởng là lỗi: bốn nhóm dưới đây
     * vượt "trần nét" (rộng ảnh gốc / 1.8) sau khi nhân — meteor 1.34 -> 1.61
     * lần ảnh gốc, crate 1.36 -> 1.63, shield 1.24 -> 1.49, stone_* 1.85 -> 2.36
     * (viên đá vốn đã quá trần từ #306 vì ảnh gốc chỉ 29-37px). Đây là art gốc
     * của Galaxiga, KHÔNG có bản to hơn để thay, nên hoặc chịu nhoè nhẹ hoặc
     * không làm được yêu cầu. Chọn chịu nhoè: cả bốn đều là khối tròn/vuông viền
     * dày hoặc vật phát sáng, loại art chịu phóng tốt nhất.
     */
    (function () {
        var SHIP_PFX = ['ship_', 'drone_', 'grunt_', 'guard_', 'flag_',
                        'elite_', 'minion_', 'raider_'];
        var OBJ_PFX  = ['bullet_', 'stone_', 'pickup_', 'coin', 'shield',
                        'flash', 'explode', 'spark', 'meteor', 'chip_', 'crate_'];
        function hit(role, list) {
            for (var i = 0; i < list.length; i++) {
                if (role.indexOf(list[i]) === 0) return true;
            }
            return false;
        }
        for (var role in GW_ART) {
            if (!GW_ART.hasOwnProperty(role)) continue;
            var a = GW_ART[role];
            if (!(a.tw > 0)) continue;
            if (hit(role, SHIP_PFX))     a.tw = Math.round(a.tw * GW_SHIP_UPSCALE);
            else if (hit(role, OBJ_PFX)) a.tw = Math.round(a.tw * GW_OBJ_UPSCALE);
        }
    })();

    // Vật phẩm drone dùng lại chính sprite drone thu nhỏ. Icon drone trong bản
    // gốc là icon cửa hàng, dính sẵn khung UI xanh, thả xuống màn chơi nhìn như lỗi.
    var PICKUP_DRONE_ROLE = 'drone_1';
    // đi cùng cỡ với mấy vật phẩm khác, xem chú thích trên. Nhân GW_OBJ_UPSCALE
    // (#515) vì hai số này là cỡ ĐẶT TẠI CHỖ GỌI, vòng lặp GW_ART ở trên không
    // với tới — quên là vật phẩm rơi vẫn bé nguyên trong khi cả màn đã to lên.
    var PICKUP_DRONE_TW = Math.round(36 * GW_OBJ_UPSCALE);   // 36 -> 43

    // Vật phẩm nâng cấp súng là sprite TÀU thu nhỏ (makeTierPickup). Nhỉnh hơn
    // hai món kia một chút vì thân tàu dài, thu về đúng 36 thì nhìn ra một vệt
    // chứ không ra hình tàu; 42 là chỗ vừa nhận ra dáng vừa chưa lẫn với tàu thật
    // của người chơi (72).
    var PICKUP_TIER_TW = Math.round(42 * GW_OBJ_UPSCALE);    // 42 -> 50

    // Biến thể của từng hạng địch, một biến thể cho một màn. Đủ 8 phần tử nên
    // đi hết 8 màn không gặp lại con nào - trước đây grunt chỉ có 3, từ màn 4
    // là lặp.
    var VARIANTS = {
        grunt: ['grunt_a', 'grunt_b', 'grunt_c', 'grunt_d',
                'grunt_e', 'grunt_f', 'grunt_g', 'grunt_h'],
        guard: ['guard_a', 'guard_b', 'guard_c', 'guard_d',
                'guard_e', 'guard_f', 'guard_g', 'guard_h'],
        flag:  ['flag_a', 'flag_b', 'flag_c', 'flag_d',
                'flag_e', 'flag_f', 'flag_g', 'flag_h'],
        elite: ['elite_a', 'elite_b', 'elite_c', 'elite_d',
                'elite_e', 'elite_f', 'elite_g', 'elite_h'],
        // Thứ tự CỐ Ý xen kẽ: ba con Bọ chét (a/d/g) không nằm cạnh nhau, nên
        // hai màn liền kề không bao giờ ra hai con cùng bóng dáng chỉ khác màu.
        raider: ['raider_a', 'raider_b', 'raider_c', 'raider_d',
                 'raider_e', 'raider_f', 'raider_g', 'raider_h']
    };

    var MINIONS = ['minion_a', 'minion_b', 'minion_c', 'minion_d'];

    /**
     * KHO đạn địch — 17 viên, xếp theo NHÓM MÀU.
     *
     * Cái sai của bản trước không nằm ở số lượng ảnh mà ở CÁCH CHỌN: chỉ có một
     * hàm enemyBulletRole(stage), tức là cả màn — hai chục con đủ loại — bắn ra
     * đúng một viên giống hệt nhau. Có tám ảnh nhưng người chơi ngồi hết một màn
     * chỉ nhìn thấy MỘT, nên chủ dự án báo "game mình chỉ có đạn tròn đỏ và đạn
     * nhọn" là mô tả đúng những gì hiện lên màn hình.
     *
     * Cách chọn mới (xem enemyBulletRoleFor): mỗi màn bốc một BẢNG BA VIÊN, ba
     * viên đó lấy từ BA NHÓM MÀU KHÁC NHAU, rồi gán theo LOẠI ĐỊCH. Nên trong
     * cùng một màn luôn có ba làn đạn khác hình khác màu, mà vẫn ổn định: con
     * grunt của màn này lúc nào cũng bắn đúng viên đó, người chơi học được
     * "đám cánh dơi tím bắn chậm, đám phi tiêu cam bắn nhanh".
     *
     * Chia nhóm theo màu chứ không đổ chung một rổ là có chủ ý: bốc ngẫu nhiên
     * từ một rổ thì sớm muộn cũng ra một màn có ba viên cùng đỏ, và màn đó lại
     * y hệt tình trạng cũ.
     */
    var EBULLET_BANK = [
        // đỏ / cam
        ['bullet_e1', 'bullet_e9', 'bullet_e10', 'bullet_e11', 'bullet_e13',
         'bullet_e14', 'bullet_e2', 'bullet_e12'],
        // hồng / tím
        ['bullet_e4', 'bullet_e5', 'bullet_e6', 'bullet_e7', 'bullet_e15'],
        // vàng / xanh
        ['bullet_e3', 'bullet_e8', 'bullet_e16', 'bullet_e17']
    ];

    // Thẻ riêng cho action hoạt ảnh, để playAttack gỡ được đúng nó mà không
    // đụng vào action di chuyển đang chạy song song trên cùng sprite.
    var ACT_ANIM = 7301;

    var _scale = {};   // vai trò -> tỉ lệ co, tính lúc nạp
    var _anim = {};    // vai trò -> cc.Animation vòng lặp (idle)
    var _atk = {};     // vai trò -> cc.Animation chạy một lượt (bắn)
    var _ready = false;

    function _path(role, i) {
        var a = GW_ART[role];
        var ext = (a && a.ext) || '.png';
        if (a && a.n === 1) return DIR + PREFIX + role + ext;
        return DIR + PREFIX + role + '_' + i + ext;
    }

    function _atkPath(role, i) {
        return DIR + PREFIX + role + '_atk_' + i + '.png';
    }

    /**
     * Lớp "đèn" của một vai trò: mắt / lòng động cơ / lõi năng lượng, tách sẵn
     * ra khỏi ảnh gốc bằng tools/make_giant_glow.py. Chỉ boss khổng lồ có
     * (a.glow), xem chú thích ở GW_ART.
     */
    function _glowPath(role) {
        return DIR + PREFIX + role + '_glow.png';
    }

    function _allPaths() {
        var out = [];
        for (var role in GW_ART) {
            if (!GW_ART.hasOwnProperty(role)) continue;
            var a = GW_ART[role];
            if (a.lazy) continue;
            for (var i = 0; i < a.n; i++) out.push(_path(role, i));
            for (var j = 0; j < (a.atk || 0); j++) out.push(_atkPath(role, j));
            if (a.glow) out.push(_glowPath(role));
        }
        return out;
    }

    /** Gom frame thành cc.Animation, hoặc null nếu không nạp được ảnh nào. */
    function _mkAnim(paths, fps) {
        var frames = [];
        for (var i = 0; i < paths.length; i++) {
            var tex = cc.textureCache.addImage(paths[i]);
            if (!tex) continue;
            frames.push(new cc.SpriteFrame(
                tex, cc.rect(0, 0, tex.getPixelsWide(), tex.getPixelsHigh())));
        }
        if (frames.length < 2) return null;
        var anim = new cc.Animation(frames, 1 / (fps || 12));
        anim.retain();
        return anim;
    }

    /**
     * Dựng cc.Animation và tính tỉ lệ co cho một vai trò.
     *
     * Khung ảnh lấy theo kích thước THẬT của texture chứ không theo bảng cứng:
     * các frame trong một chuỗi không phải lúc nào cũng bằng nhau (cánh vẫy làm
     * ảnh rộng hẹp khác nhau vài pixel). Đóng cứng một rect chung sẽ cắt cụt
     * hoặc kéo giãn frame lệch cỡ.
     */
    function _build(role) {
        var a = GW_ART[role];
        var frames = [];
        var firstW = 0;

        for (var i = 0; i < a.n; i++) {
            var tex = cc.textureCache.addImage(_path(role, i));
            if (!tex) continue;
            var w = tex.getPixelsWide(), h = tex.getPixelsHigh();
            if (!firstW) firstW = w;
            frames.push(new cc.SpriteFrame(tex, cc.rect(0, 0, w, h)));
        }
        if (!frames.length) return false;

        _scale[role] = (a.tw > 0 && firstW > 0) ? (a.tw / firstW) : 1;

        if (frames.length > 1) {
            var anim = new cc.Animation(frames, 1 / (a.fps || 12));
            anim.retain();
            _anim[role] = anim;
        }

        if (a.atk) {
            var ap = [];
            for (var j = 0; j < a.atk; j++) ap.push(_atkPath(role, j));
            // Chuỗi bắn chạy nhanh hơn idle một nhịp: bên gốc frame tấn công ít
            // hơn frame bay mà vẫn phải gọn trong một nhịp nhả đạn.
            var atk = _mkAnim(ap, (a.fps || 12) + 4);
            if (atk) _atk[role] = atk;
        }
        return true;
    }

    /**
     * Bỏ ảnh Galaxy Wing của bản cũ khỏi cache (gọi khi nạp lại trong phiên, trước khi nạp ảnh):
     *  - cc.textureCache giữ texture theo ĐƯỜNG DẪN, ảnh vẽ lại ở bản mới mà cùng tên thì vẫn hiện ảnh cũ tới lúc tắt app
     *    (cùng lý do Monster Catch tự gỡ cache ảnh, MHArt.preload);
     *  - cc.loader.cache giữ món đã nạp: món có sẵn làm cc.loader.load xong đồng bộ (xem preload).
     * Không cảnh Galaxy Wing nào đang chạy lúc này (cửa vào duy nhất là ô game ở danh sách), nên gỡ hết là an toàn:
     * sprite tạo sau đó tự nạp lại file mới. Hoạt ảnh bản cũ đã retain() thì nhả qua hook bản cũ để lại.
     */
    function _purgeOld() {
        var n = 0, k;
        if (typeof cc._gwArtDispose === 'function') { try { cc._gwArtDispose(); } catch (e) { } }
        cc._gwArtDispose = null;
        try {
            var info = String(cc.textureCache.getCachedTextureInfo() || ''), re = /"([^"]*res\/GalaxyWing\/[^"]*)"/g, m;
            while ((m = re.exec(info))) { cc.textureCache.removeTextureForKey(m[1]); n++; }
        } catch (e) { cc.log('GWAssets: khong doc duoc textureCache - ' + e); }
        var c = cc.loader.cache || {};
        for (k in c) if (c.hasOwnProperty(k) && k.indexOf(DIR) === 0) delete c[k];
        cc.log('GWAssets: bo ' + n + ' texture cua ban cu');
    }

    /** Hook cho lần nạp lại sau: nhả hoạt ảnh bản này đã retain(). */
    function _dispose() {
        var r;
        for (r in _anim) if (_anim.hasOwnProperty(r)) { try { _anim[r].release(); } catch (e) { } }
        for (r in _atk) if (_atk.hasOwnProperty(r)) { try { _atk[r].release(); } catch (e) { } }
        _anim = {}; _atk = {}; _ready = false;
    }

    return {

        /**
         * Nạp toàn bộ ảnh rồi gọi cb. Gọi trước khi vào màn chơi.
         * Gọi lại lần nữa thì trả về ngay, không nạp lại.
         */
        preload: function (cb) {
            if (_ready) { if (cb) cb(); return; }
            // Bản trước đã nạp trong phiên này = CdnUpdater vừa require lại file (anh bấm lại ô game sau khi có bản
            // mới): bỏ ảnh của bản cũ trước. Xem _purgeOld. Bản cũ chưa có cờ _gwArtLoaded thì nhận ra qua cc.loader.cache.
            var paths = _allPaths(), todo = [], lc = cc.loader.cache || {};
            var reload = !!cc._gwArtLoaded || !!(paths.length && lc[paths[0]]);
            if (reload) _purgeOld();
            // Chỉ đưa cc.loader ảnh CHƯA có. cc.AsyncPool (jsb_boot.js) gọi món kế tiếp NGAY TRONG callback của món
            // trước; món có sẵn trong cache thì xong đồng bộ, nên ~800 món có sẵn = chuỗi đệ quy vài nghìn tầng:
            // "InternalError: too much recursion" (đo trên BlueStacks 04/11, JSB không log), callback không bao giờ về,
            // sảnh không dựng, màn đen (anh 04/11: "mỗi lần
            // update galaxy shooter và vào game là tôi bị đen màn hình, ko chơi đc, phải tắt app vào lại").
            for (var i = 0; i < paths.length; i++) if (!lc[paths[i]]) todo.push(paths[i]);
            var fin = function () {
                for (var role in GW_ART) {
                    if (GW_ART.hasOwnProperty(role) && !GW_ART[role].lazy) _build(role);
                }
                _ready = true;
                cc._gwArtLoaded = true;
                cc._gwArtDispose = _dispose;
                if (reload) cc.log('GWAssets: nap lai sau cap nhat CDN, ' + paths.length + ' anh, tai lai ' + todo.length);
                if (cb) cb();
            };
            if (todo.length) cc.loader.load(todo, fin);
            else fin();
        },

        isReady: function () { return _ready; },

        /** Thư mục ảnh của game ('res/GalaxyWing/'), cho chỗ tự nạp ảnh ngoài GW_ART. */
        dir: function () { return DIR; },

        /**
         * Tạo sprite cho một vai trò, đã co đúng cỡ, đã quay đúng chiều, và
         * đã chạy sẵn hoạt ảnh lặp nếu vai trò đó nhiều frame.
         *
         * opts.tw   ghi đè bề ngang mong muốn (boss dùng, xem bossSprite)
         * opts.loop false = chạy một lượt rồi tự gỡ khỏi cha (dùng cho hiệu ứng)
         */
        make: function (role, opts) {
            opts = opts || {};
            var a = GW_ART[role];
            if (!a) {
                cc.log('GWAssets: khong co vai tro ' + role);
                return new cc.Node();
            }

            var sp = new cc.Sprite(_path(role, 0));
            var s = _scale[role];
            if (s === undefined) s = 1;
            if (opts.tw > 0) {
                var w = sp.getContentSize().width;
                s = w > 0 ? opts.tw / w : 1;
            }
            sp.setScale(s);
            if (a.down) sp.setRotation(180);
            // Vai trò nào ảnh gốc vẽ để TRỘN CỘNG (nền đen đặc, không alpha) thì
            // phải đổi blend, không thì đen = một ô vuông giữa màn chứ không phải
            // vô hình. Dùng lại đúng cặp đã chạy được ở glowSprite và quầng sáng
            // vật phẩm, nên không phải hỏi bản build này có chịu hay không.
            if (a.addBlend) sp.setBlendFunc(cc.SRC_ALPHA, cc.ONE);

            var anim = _anim[role];
            if (anim) {
                if (opts.loop === false) {
                    sp.runAction(cc.sequence(cc.animate(anim), cc.removeSelf()));
                } else {
                    var loop = cc.repeatForever(cc.animate(anim));
                    loop.setTag(ACT_ANIM);
                    sp.runAction(loop);
                }
            } else if (opts.loop === false) {
                sp.runAction(cc.sequence(cc.fadeOut(0.18), cc.removeSelf()));
            }
            return sp;
        },

        /**
         * Chạy chuỗi frame lúc nhả đạn rồi trả về vòng lặp bay.
         *
         * Chỉ gỡ đúng action mang thẻ ACT_ANIM chứ không stopAllActions: máy bay
         * địch lúc đó đang chạy dở action di chuyển đội hình / bổ nhào, dọn sạch
         * là nó đứng chết giữa màn.
         *
         * Vai trò nào không có chuỗi bắn thì hàm này không làm gì - bên gọi cứ
         * gọi vô tư, không phải kiểm tra trước.
         */
        playAttack: function (sp, role) {
            if (!sp || !sp.isRunning || !sp.isRunning()) return;
            var atk = _atk[role], idle = _anim[role];
            if (!atk) return;
            sp.stopActionByTag(ACT_ANIM);
            // Vòng idle phải bật lại trong callFunc chứ KHÔNG nhét repeatForever
            // vào cc.sequence: sequence cần mọi mắt xích có thời lượng hữu hạn,
            // lồng repeatForever vào là JSB nuốt im, sprite đứng ở frame cuối.
            var seq = cc.sequence(cc.animate(atk), cc.callFunc(function () {
                if (!idle) return;
                var loop = cc.repeatForever(cc.animate(idle));
                loop.setTag(ACT_ANIM);
                sp.runAction(loop);
            }));
            seq.setTag(ACT_ANIM);
            sp.runAction(seq);
        },

        /**
         * Góc quay nền của một vai trò. Lúc bổ nhào phải cộng góc đường bay vào
         * số này, đừng gán thẳng - gán thẳng thì máy bay địch lộn ngược lại.
         */
        /** Vai trò chỉ có MỘT khung (không có chuỗi hoạt ảnh tự chạy). */
        isStill: function (role) {
            var a = GW_ART[role];
            return !!a && a.n === 1;
        },

        baseRotation: function (role) {
            var a = GW_ART[role];
            return (a && a.down) ? 180 : 0;
        },

        /** Bắn một hiệu ứng chạy một lượt rồi tự dọn. */
        burst: function (role, parent, x, y, opts) {
            opts = opts || {};
            opts.loop = false;
            var sp = this.make(role, opts);
            sp.setPosition(x, y);
            if (opts.scale) sp.setScale(sp.getScale() * opts.scale);
            parent.addChild(sp, opts.z || 0);
            return sp;
        },

        // ---- ánh xạ khái niệm trong game sang vai trò đồ hoạ ----

        /**
         * Đổi hòn thiên thạch sang mức vỡ k (0 = lành, 4 = sắp tan).
         *
         * Đổi frame chứ không dựng sprite mới: hòn đá đang rơi và đang tự xoay,
         * thay node là mất cả vị trí lẫn góc quay. Năm tấm cùng 65x65 nên tỉ lệ
         * co đã đặt lúc tạo vẫn đúng, không phải tính lại.
         *
         * Texture đã nằm trong cache từ preload nên addImage ở đây chỉ là tra
         * bảng, không đụng đĩa.
         */
        meteorWear: function (sp, k) {
            var roles = ['meteor', 'meteor_hit1', 'meteor_hit2', 'meteor_hit3', 'meteor_hit4'];
            var role = roles[Math.max(0, Math.min(roles.length - 1, k))];
            var tex = cc.textureCache.addImage(_path(role, 0));
            if (!tex || !sp) return;
            sp.setSpriteFrame(new cc.SpriteFrame(
                tex, cc.rect(0, 0, tex.getPixelsWide(), tex.getPixelsHigh())));
        },

        /** tier 0..4 tương ứng X, XX, XXX, SS, SSS */
        shipRole: function (tier) {
            var r = ['ship_x', 'ship_xx', 'ship_xxx', 'ship_ss', 'ship_sss'];
            return r[Math.max(0, Math.min(r.length - 1, tier))];
        },

        /**
         * Cỡ tương đối của tàu bậc `tier` so với bậc cao nhất (bậc SSS = 1), theo đúng tỉ lệ
         * tw trong trận. Sảnh / màn nâng cấp nhân vào bề ngang tàu tiêu đề để tàu cũng LỚN
         * dần theo cấp ở đó, không phải mọi cấp cùng một bề ngang.
         */
        tierSize: function (tier) {
            var a = GW_ART[this.shipRole(tier)], top = GW_ART.ship_sss;
            return (a && top && top.tw > 0) ? a.tw / top.tw : 1;
        },

        /**
         * Hệ số cỡ tàu TIÊU ĐỀ (sảnh, màn nâng cấp, bản đồ) theo bậc: bậc thấp nhất 0.78,
         * bậc SSS 1.0 — tàu lớn dần theo cấp nhưng bậc đầu vẫn đủ to để khoe ở sảnh
         * (tỉ lệ thẳng tierSize thì bậc X chỉ còn 0.71, bé quá giữa cái boong rộng).
         */
        /**
         * Đèn tàu hero (sảnh / UPGRADES, 04/11 — anh: "tàu bay chính có thêm viền sáng, effect
         * đèn như drone"): tấm gw_hero_<role>_b.webp = CÙNG tàu, đèn trạng thái kia (Codex, khớp
         * về tấm A bằng v8/mk_hero.py). Chồng lên tấm A (cùng tỉ lệ co), mờ lên / xuống lặp mãi
         * -> dải đèn + viền neon nhấp nháy. Trả sprite đã gắn vào `par`, hoặc null khi thiếu ảnh.
         */
        heroLights: function (par, role, scale) {
            var b = new cc.Sprite(DIR + PREFIX + 'hero_' + role + '_b.webp');
            if (!(b.getContentSize().width > 0)) return null;
            b.setScale(scale);
            b.setOpacity(0);
            par.addChild(b, 1);
            b.runAction(cc.repeatForever(cc.sequence(
                cc.fadeTo(0.30, 255).easing(cc.easeSineInOut()),
                cc.delayTime(0.22),
                cc.fadeTo(0.30, 0).easing(cc.easeSineInOut()),
                cc.delayTime(0.38))));
            return b;
        },

        heroScale: function (tier) {
            var lo = this.tierSize(0), t = this.tierSize(tier);
            return lo >= 1 ? 1 : 0.78 + 0.22 * (t - lo) / (1 - lo);
        },

        /** cấp drone 1..3 */
        droneRole: function (lv) {
            return 'drone_' + Math.max(1, Math.min(3, lv));
        },

        /** Vật phẩm drone: sprite drone thu nhỏ, không phải icon cửa hàng. */
        makeDronePickup: function () {
            return this.make(PICKUP_DRONE_ROLE, { tw: PICKUP_DRONE_TW });
        },

        /**
         * Vật phẩm nâng cấp súng: CHÍNH CON TÀU sẽ nhận được, thu nhỏ lại.
         *
         * Bản cũ dùng gw_pickup_tier.png — một ngôi sao trắng trơn. Sao trắng
         * không gợi ra "súng mạnh hơn": nó có thể là điểm, là mạng, là bất cứ
         * thứ gì, và giữa một cái nền đầy sao thì còn lẫn cả vào nền. Thả đúng
         * con tàu cấp trên xuống thì câu chuyện tự nó rõ — nhặt cái này, tàu
         * thành thế kia — không cần học, không cần chú thích. Cùng lối với vật
         * phẩm drone vốn đã là sprite drone thật.
         *
         * @param nextTier bậc SẼ LÊN (0..GW_MAX_TIER); kịch bậc thì cứ hiện tàu
         *                 cao nhất, lúc đó vật phẩm quy ra điểm.
         */
        makeTierPickup: function (nextTier) {
            return this.make(this.shipRole(nextTier), { tw: PICKUP_TIER_TW });
        },

        /**
         * Hạng địch + màn -> vai trò. Biến thể màu xoay vòng theo màn nên cùng
         * một con quái nhìn khác nhau giữa các màn mà không cần thêm ảnh.
         */
        enemyRole: function (type, stage) {
            var v = VARIANTS[type];
            if (!v) return 'grunt_a';
            return v[(Math.max(1, stage) - 1) % v.length];
        },

        /**
         * Lính con boss đẻ ra. Bản gốc vẽ riêng bộ "Minions_Special" cho đúng
         * việc này, đổi theo màn cho mỗi boss một đàn con khác nhau.
         */
        minionRole: function (stage) {
            return MINIONS[(Math.max(1, stage) - 1) % MINIONS.length];
        },

        /**
         * Ảnh viên đạn người chơi, tra theo HAI trục độc lập (#306):
         *
         *   LOẠI (wpn)  -> MÀU  : chỉ số trong GW_WEAPONS, đổi khi nhặt viên đá.
         *   CẤP (tier)  -> CỠ   : bậc máy bay, đổi khi nhặt vật phẩm nâng cấp.
         *
         * Tách hai trục ra là toàn bộ ý của #306. Trước đây một mình `tier` vừa
         * đổi màu vừa đổi cỡ, nên nếu nhét thêm loại vào thì màu mang hai nghĩa
         * và người chơi không đọc nổi mình đang cầm gì. Nay màu chỉ nói loại,
         * cỡ chỉ nói cấp, hai thứ đọc rời nhau được.
         *
         * GW_BULLET_LV nén 5 bậc máy bay xuống 4 cấp ảnh (bậc SS dùng chung ảnh
         * với XXX vì hai bậc đó đã khác nhau ở SỐ LÀN ĐẠN rồi, còn cấp ảnh 4 để
         * dành riêng cho SSS — bậc cuối phải nhìn ra là bậc cuối).
         *
         * Gọi thiếu tham số vẫn chạy: không có wpn thì về BLAZE (loại mặc định
         * lúc mở ván), tier ngoài bảng thì kẹp về hai đầu.
         */
        bulletRole: function (wpn, tier) {
            var w = GW_WEAPONS[wpn] || GW_WEAPONS[0];
            var t = Math.max(0, Math.min(GW_BULLET_LV.length - 1, tier | 0));
            return w.bul + GW_BULLET_LV[t];
        },

        /**
         * BẢNG BA VIÊN của một màn: mỗi viên một nhóm màu, xoay vòng theo số màn.
         *
         * Bước nhảy của ba nhóm để LỆCH NHAU (1, 3, 2) và độ dài ba nhóm cũng
         * lệch nhau (8, 5, 4) nên bộ ba lặp lại rất thưa — đi mấy chục màn mới
         * gặp lại đúng một bảng. Nếu cả ba cùng nhảy một bước thì cứ 8 màn là
         * quay về y hệt, mà 200 màn thì lộ ngay.
         */
        enemyBulletSet: function (stage) {
            var s = Math.max(1, stage) - 1;
            return [
                EBULLET_BANK[0][s % EBULLET_BANK[0].length],
                EBULLET_BANK[1][(s * 3) % EBULLET_BANK[1].length],
                EBULLET_BANK[2][(s * 2) % EBULLET_BANK[2].length]
            ];
        },

        /**
         * Viên đạn của MỘT con địch cụ thể, lấy từ bảng ba viên của màn.
         *
         * Gán theo tên vai trò (grunt_a, guard_c, elite_f...) chứ không bốc ngẫu
         * nhiên từng phát: bốc ngẫu nhiên thì cùng một con lúc nhả viên này lúc
         * nhả viên kia, mắt không nối được đạn với kẻ bắn và cả màn lại thành
         * mưa đạn không hình thù — đúng thứ đang tránh. Cộng mã ký tự cho ra một
         * số ổn định, cùng vai trò thì cùng viên, suốt cả ván.
         */
        enemyBulletRoleFor: function (stage, role) {
            var set = this.enemyBulletSet(stage);
            if (!role) return set[0];
            var h = 0;
            for (var i = 0; i < role.length; i++) h += role.charCodeAt(i);
            return set[h % set.length];
        },

        /** Cửa cũ: chỉ số màn, không biết con nào bắn. Trả viên đầu bảng. */
        enemyBulletRole: function (stage) {
            return this.enemyBulletSet(stage)[0];
        },

        /** Số độ mỗi giây một viên đạn tự quay; 0 nếu hình có đầu có đuôi. */
        bulletSpin: function (role) {
            var d = GW_ART[role];
            return (d && d.spin) || 0;
        },

        /**
         * Sprite của boss. Nhận thẳng DEF (gwBossOf/gwGiantOf trả về) chứ không
         * nhận số màn nữa.
         *
         * Trước đây hàm này tự tra bảng bằng số màn và kẹp Math.min(8, stage).
         * Với 200 màn thì cách đó vừa sai vừa nguy hiểm: sai vì boss khổng lồ
         * nằm ở bảng KHÁC (GW_GIANT_DEFS), nguy hiểm vì cái kẹp 8 im lặng -
         * màn 40 lẽ ra ra boss khổng lồ thì lại ra boss thường số 8, không báo
         * lỗi gì cả. Giờ chỉ có MỘT chỗ quyết định màn này ra con nào, là
         * gwBossOf(); ở đây chỉ việc vẽ đúng cái nó đưa.
         *
         * def.role trỏ tên ảnh, def.w là bề ngang tính bằng ĐƠN VỊ THIẾT KẾ
         * (màn rộng 500) - lấy chung một nguồn với bảng cân bằng nên hộp va
         * chạm không bao giờ lệch cái nhìn thấy.
         */
        bossSprite: function (def) {
            if (!def) def = gwBossOf(1);
            return this.make(def.role, { tw: def.w });
        },

        /**
         * Sprite lớp ĐÈN của một vai trò, hoặc null nếu vai trò đó không có.
         *
         * Trả về sprite THÔ: chưa đặt chỗ, chưa co, chưa chạy action gì. Bên
         * gọi (GWBoss) gắn nó làm CON của sprite boss nên nó ăn theo cả tỉ lệ
         * co lẫn góc quay của cha — không được co thêm ở đây, co hai lần là
         * lớp đèn lệch hẳn khỏi thân. (GWBoss có đặt một tỉ lệ, nhưng là tỉ lệ
         * BÙ độ phân giải giữa hai file, không phải tỉ lệ hiển thị.)
         *
         * Kiểm cả a.glow lẫn texture: khai trong bảng mà thiếu file thì
         * cc.Sprite ra ô trắng, mà ô trắng phủ blend cộng lên thân boss là cả
         * con boss trắng xoá — hỏng nặng hơn hẳn so với việc không có đèn.
         */
        glowSprite: function (role) {
            var a = GW_ART[role];
            if (!a || !a.glow) return null;
            var p = _glowPath(role);
            var tex = cc.textureCache.getTextureForKey(p) ||
                      cc.textureCache.addImage(p);
            if (!tex) {
                cc.log('GWAssets: thieu lop den ' + p);
                return null;
            }
            var sp = new cc.Sprite(tex);
            // Blend CỘNG: lớp đèn không che thân mà cộng ánh sáng vào thân.
            // Dùng lại đúng cặp đã chạy được ở GalaxyWingGameLayer (quầng sáng
            // bom) nên không phải bản build này có chịu hay không.
            sp.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
            return sp;
        },

        /**
         * Kích thước THẬT của sprite sau khi co. Hộp va chạm lấy từ đây chứ
         * không từ bảng số, để vùng ăn đạn luôn khớp cái nhìn thấy.
         */
        sizeOf: function (sp) {
            var s = sp.getContentSize();
            var k = sp.getScale();
            return { w: s.width * k, h: s.height * k };
        }
    };
})();
