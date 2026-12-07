// FILE: src/jsGames/BrewPop/BPBoard.js
/**
 * Màn chơi Brew Pop!. Luật nằm hết ở BPCore (cùng bản bot / bộ sinh màn đã cân); file này chỉ vẽ, chạm và diễn hoạt.
 * Bố cục y hệt mockup 9:16 anh duyệt (kit4/mock_E_916.png) qua BPLayout (tools/bp_art.py đo trên mockup): khung bố cục
 * 1080 x 1711 (đáy = đáy thanh vật phẩm), chia 4 cụm dời riêng (BPBoard._fit): HUD neo đỉnh; quầy khách (nền bp_band +
 * khách + bong bóng) phóng quanh mép dưới quầy; bàn (kệ 4 ô, bàn 10 ô, trạm, băng chuyền) và thanh vật phẩm neo đáy.
 * Phần cao dư (BPBoard._fit, anh 13/11 "ok" bản chia theo game gốc + "quầy khách ko được làm chật quá, luôn có không
 * gian phía trên đầu"): luôn chừa HEAD_MIN trên đầu khách; băng LUÔN thấy 3 hàng (gốc) nhưng phóng to theo số làn (3 làn
 * tới 1,5x, 4 làn 1,2x — gốc không có, anh muốn "ít cột thì cho to ra"); khách to tối đa +25 %; còn dư chia đôi như
 * camera gốc: nửa trên là tường (khách không to thêm), nửa dưới làm dải dưới thanh vật phẩm dài ra — banner nằm gọn trong
 * dải đó, thiếu chỗ mới đẩy cụm dưới lên ("khi có banner thì mọi thứ đẩy lên, quầy bar thu hẹp lại").
 * Magic Hand (gốc pickAny "camera drop"): cả bàn trừ HUD + thanh vật phẩm trượt lên 3 hàng trong 0,35 s, lộ hàng 1-6.
 *
 * Đồng bộ: mỗi khung đọc trạng thái lõi (thùng, ô, trạm, đĩa, đường bay, khách) và chỉ đổi frame / vị trí của node đã
 * dựng — node tạo khi có sự kiện (spawn, fly, plate, custQueue...) và gỡ khi hết (JSB: không dựng lại mỗi khung).
 */
var BPG = {
    CHARS: ['goblin', 'fairy', 'wizard', 'hood', 'knight', 'cat', 'dragon'],
    // khách theo tiệm (anh 20/11 "tiệm 2 và 3 thay đổi hình ảnh khách phù hợp với map"): 7 khách thường + đưa thư + trùm
    // (trang bp_chars_<tiệm>, tools/bp_custshop.py); thiếu khung thì khách tiệm 1. VOICE: mượn giọng khách cũ cùng vai.
    SHOPCUST: { cave: { chars: ['fennec', 'genie', 'camel', 'nomad', 'meerkat', 'cactus', 'gecko'], courier: 'falcon', boss: 'sphinx' },
                lava: { chars: ['snowprincess', 'polarbear', 'penguin', 'snowleopard', 'parkakid', 'walrus', 'iceelf'], courier: 'husky', boss: 'yeti' } },
    VOICE: { fennec: 'cat', genie: 'fairy', camel: 'wizard', nomad: 'hood', meerkat: 'knight', cactus: 'dragon', gecko: 'goblin',
             falcon: 'owl', sphinx: 'ogre', penguin: 'goblin', snowprincess: 'fairy', iceelf: 'wizard', parkakid: 'hood',
             polarbear: 'knight', snowleopard: 'cat', walrus: 'dragon', husky: 'owl', yeti: 'ogre' },
    // dải tối dưới thanh vật phẩm theo tiệm (đáy bp_bar_<tiệm> x ~0,62 như tiệm 1: đáy 72,11,100 -> 45,1,75)
    // (20/11 theme mới: cave = đáy bp_bar_cave sa mạc 183,87,49 x 0,62; lava = thân bp_bar_lava hồng 252,175,215 x 0,62 — đáy
    // thanh tuyết là viền bạc)
    STRIP: { cave: [113, 54, 30], lava: [156, 108, 133] },
    // khung khách: nét mặt -> đuôi khung nền; đuôi khung phụ -> khung gốc khi khách chưa có tờ animation
    FACE: ['0', '1', '2'],
    // chuẩn hoá khách (anh 16/11 "nhân vật khách lộn xộn (hướng, kích thước)"): tools/bp_custfit.py đo đồng tử khung _0 ->
    // [neo x = tâm mắt / rộng (mặt đúng giữa ghế, trước lệch tới 20 px), neo y = khoảng hở đáy / cao (thân chạm quầy),
    // cỡ (mặt + tầm đầu đều nhau; boss ogre x1,12)]. Khách chờ cùng một hệ số WAIT_K (trước mỗi con một cỡ).
    CUST_FIT: { cactus: [0.499, 0.0, 0.803, 0.436, 0.231], camel: [0.495, 0.0, 0.87, 0.548, 0.219],
                cat: [0.505, 0.0, 1.063, 0.407, 0.205], dragon: [0.5, 0.0, 0.902, 0.489, 0.214],
                fairy: [0.526, 0.0, 0.972, 0.472, 0.163], falcon: [0.499, 0.0, 0.801, 0.557, 0.269],
                fennec: [0.5, 0.003, 0.886, 0.435, 0.21], gecko: [0.502, 0.003, 0.721, 0.533, 0.302],
                genie: [0.481, 0.0, 0.86, 0.474, 0.198], goblin: [0.501, 0.003, 0.868, 0.513, 0.21],
                hood: [0.506, 0.0, 0.988, 0.452, 0.184], husky: [0.486, 0.0, 0.81, 0.541, 0.22],
                iceelf: [0.5, 0.0, 1.091, 0.305, 0.247], knight: [0.473, 0.0, 1.122, 0.433, 0.193],
                meerkat: [0.502, 0.0, 0.861, 0.487, 0.21], nomad: [0.505, 0.003, 0.797, 0.505, 0.2],
                ogre: [0.499, 0.003, 0.841, 0.598, 0.465], owl: [0.525, 0.0, 1.068, 0.455, 0.196],
                parkakid: [0.504, 0.0, 0.816, 0.474, 0.192], penguin: [0.503, 0.0, 0.718, 0.463, 0.279],
                polarbear: [0.501, 0.0, 0.813, 0.731, 0.28], snowleopard: [0.447, 0.0, 0.768, 0.656, 0.25],
                snowprincess: [0.499, 0.0, 0.761, 0.506, 0.215], sphinx: [0.499, 0.0, 0.83, 0.655, 0.358],
                walrus: [0.502, 0.0, 0.781, 0.542, 0.222], wizard: [0.509, 0.0, 1.079, 0.54, 0.184],
                yeti: [0.506, 0.0, 0.83, 0.595, 0.287] },
    WAIT_K: 0.72,
    // khách luôn gọn trong khung ngang (máy dài / không banner phóng khách to -> ghế hai đầu từng tràn mép 3-15 px, 20/11):
    // cách mép tối thiểu CUST_EDGE px khung, tính theo cả khung nguồn của khách (bao mọi dáng)
    CUST_EDGE: 4,
    // vai khách rõ bằng nét mặt + dáng: hurry (khách thường có giờ) luôn hậm hực (khung 2 mồ hôi / 2b khoanh tay bốc
    // hơi) + nhún vội từng hồi ngắn; boss / cú đưa thư: vui tới khi giờ còn < nửa thì sốt ruột; khách thường vui.
    HURRY: { hop: 8, hopT: 0.16, et: [0.9, 0.6] },
    FACE_BASE: { '0': '0', b: '0', w: '0', t: '0', '1': '1', '1b': '1', '2': '2', '2b': '2' },
    BOOST: ['pick', 'shift', 'auto', 'stack'],
    BOOST_DAY: { pick: 3, shift: 9, auto: 12, stack: 16 },
    // miệng trạm (chỗ nguyên liệu đang nấu hiện ra), lệch từ tâm trạm, px stage (đo trên mockup)
    // (vỉ / thớt / bát bột đo lại 13/11 tối theo tâm mặt trạm: nguyên liệu to nằm giữa mặt, không lòi mép trước)
    MOUTH: { cauldron: [-13, 22], mortar: [0, 50], infuser: [0, 28], filler: [-5, -38],
             griddle: [0, 38], board: [-12, 40], coat: [0, 48] },
             // tiệm 2-3: KHÔNG đặt ở đây — bảng đo trên hình trạm BPShops.art.mouth (tools/bp_shop2.py MOUTH). 20/11: số
             // tạm cũ (maker [0, 0], mixer [0, 0], oven / conemaker [0, 20] ...) đè bảng đo -> món lơ lửng giữa thân máy
    // trạm kiểu RIÊNG (vạc / cối / lồng / vòi): không đi đường chung mặt trạm + BPProc
    ST_SPECIAL: { cauldron: 1, mortar: 1, infuser: 1, filler: 1 },
    // ô đầu vào trạm ghép: [x, y, cỡ] theo hình trạm (đo bằng tools/bp_shop2.py)
    // (tiệm 2-3: bảng đo BPShops.art.mixat — tools/bp_shop2.py MIXAT; 20/11 bỏ số tạm cũ: ô chờ máy lắc trên đỉnh cột,
    // máy xay lòi ngoài miệng cối)
    MIXAT: {},
    // trạm ghép lúc chạy (20/11): nguyên liệu chính thu k x cỡ chung cho vừa lòng máy (cối xay ~110 px, bát máy lắc ~80 px
    // khung); spin 0 = lắc nhẹ trong bát thay vì xoáy lộn vòng (cốc kem lộn ngược đè que đánh trông sai)
    MIX: { blender: { k: 0.6, spin: 1 }, mixer: { k: 0.55, spin: 0 } },
    // trạm có ĐĨA đứng (20/11, máy pha: cốc từng đặt TÂM ở tâm đĩa -> lòi 30 px dưới đế máy): món thu k, ĐÁY món ở tâm đĩa
    // (miệng trạm) thấp xuống sink px — món đang pha, kịch bản rót, thành phẩm, cốc chờ ở ô đĩa
    // out: chỉ thành phẩm (máy lắc 20/11: cốc sữa lắc xong đặt tâm vào bát -> đáy cốc lòi dưới đế máy; món đang lắc vẫn
    // nằm trong bát)
    // 21/11: máy pha mới (vòi cao, khay rộng) cốc 0,72 (cốc chờ ở chỗ nghỉ cùng cỡ, MIXAT); cối xay mới: bát bột thành
    // phẩm TRÙNG bát gỗ vẽ sẵn dưới vòi (đo: miệng bát vẽ 94 px / miệng bát it_ground 115 px -> 0,817 px hình trạm =
    // _stKf 1,067 x 0,766; tâm vành y 192 / 250 -> sink 8, chân đế vẽ lộ dưới); khuôn ốc quế: ốc quế (vẽ đứng thẳng) đứng
    // mũi trên mặt khuôn
    // trạm ghép mà ô chờ nằm TRONG chỗ làm (máy xay: 3 món trong cối) — đang xay thì món chờ lượt sau xếp trong bong bóng
    // nhỏ trên nắp (đuôi chỉ xuống cối), không đè lên cối đang xay (21/11; khoá trạm như máy lắc làm khó hơn: bot 72 % -> 57 %).
    // Toạ độ hình trạm (y lên, gốc tâm): st_blender 165 x 250, đỉnh núm nắp x -4; bub3 406 x 187 (thân 0-162, đuôi giữa)
    // 24/11 máy pha MỘT chỗ cốc (anh "máy pha nước lại làm 2 slot"): cốc chờ đứng ngay dưới vòi; đang pha thì bột + cốc lượt
    // sau vào bong bóng nhỏ trên đỉnh phễu (st_maker mới 210 x 250, miệng phễu y 117)
    HOLDQ: { blender: { f: 'bub3', k: 0.32, x: -4, y: 154, iy: 4, dx: 40.6, ik: 32 },
             maker: { f: 'bub2', k: 0.32, x: -3, y: 150, iy: 4, dx: 38, ik: 32 } },
    // ô đầu vào hiện bằng hình KHÁC icon (24/11, anh "nát bét, nham nhở"): máy pha ô 0 = bột NẰM TRONG phễu — Codex vẽ máy
    // phễu đầy bột, lớp bột cắt theo miệng phễu (bp_maker_powder.webp = khung trạm nới 16 px trên; neo ax / ay = tâm elip
    // miệng phễu, đặt tại at) dưới môi trước phễu bp_maker_lip (bp-art/opt24/maker2/fit_maker.py). Bột tới: bát bột bay lên
    // cạnh phễu, nghiêng đổ (bát đầy -> bát rỗng pr_bowl_empty), dải bột rơi sx_grounds từ miệng bát vào phễu, bột trong phễu
    // dâng lên; máy lấy bột pha: bột lún xuống phễu
    // môi trước miệng phễu (cùng khung trạm, vẽ TRÊN hoạt cảnh z 3): hạt / miệng túi chúi vào phễu khuất sau vành trước
    // (anh 24/11 "nát bét, nham nhở": hạt cà phê đọng trên miệng phễu máy xay; bp-art/opt24/maker2/cut_hopper.py)
    STLIP: { grinder: 'bp_grinder_lip.webp' },
    // đổ bột vào phễu máy pha (_holdPour): bát to big x cỡ icon lúc đổ, nhịp t (giây), dải bột ngang sx, hạt bột rơi mỗi grainT
    POUR: { big: 1.45, sx: 0.85, grainT: 0.08, grainK: 0.07, t: { lift: 0.25, tilt: 0.2, pour: 0.7, back: 0.2 } },
    HOLDF: { maker: { 0: { img: 'bp_maker_powder.webp', lip: 'bp_maker_lip.webp', at: [-3.4, 117.1], ax: 0.4838, ay: 0.9102,
                           empty: 'pr_bowl_empty', stream: 'sx_grounds', tilt: -55, hgt: 26 } } },
    // 23/11 (anh "cốc to thêm 1 chút, vẫn dưới vòi"): ly 0,8 (miệng ly dưới đầu vòi ~5 px khi ra thành phẩm); cốc sứ có quai
    // 0,64 (2 cốc cạnh nhau trên khay không đè); thành phẩm vẽ nhỏ hơn đầu vào 16 % (đo thân 40 % dưới: ly 73 / 63 px, cốc
    // 116 / 100 px) -> x 1,16 cho cốc không teo lúc rót xong. 24/11: cốc sứ rỗng it_teacup = CHÍNH cốc thành phẩm bỏ cà phê
    // (Codex, cùng khung it_coffee_h) -> cùng hệ số 0,742, cà phê dâng trong đúng cái cốc đó
    // 24/11 anh "cốc tím lùn khi cho vào máy nên to hơn": cốc sứ x 1,2 (0,742 -> 0,89, cốc rỗng + thành phẩm cùng khung)
    // dxIt: dời ngang (x bề ngang khung, + phải) cho THÂN cốc giữa bệ — cốc sứ có quai bên phải, đáy cốc tâm x 39 / 101 px khung
    // (anh 24/11 "đáy cốc chưa nằm giữa bệ đặt")
    // trạm có món xong nằm trong vật chứa vẽ liền trạm, sát vòi: món đứng yên lúc xong (không bung / phập phồng, _syncStations)
    DONE_STILL: { grinder: 1, maker: 1 },
    // khay đóng băng: see = lớp băng trong (Codex 24/11, đồ hiện dưới băng) full / crack; vỡ: lớp cũ phồng popK trong popT
    // giây rồi tan, mảnh băng shardPx px khay, n1 mảnh lúc nứt / n0 lúc vỡ hết, loé flashK
    ICE: { see: 1, full: 'cr_icea', crack: 'cr_iceb', popK: 1.14, popT: 0.24, shardPx: 46, n1: 5, n0: 8, flashK: 0.9 },
    // huy hiệu QC trên công tắc x2 (px khung công tắc): cao h, tâm lệch dx / dy so với góc trên phải
    SPEED_AD: { h: 46, dx: -14, dy: -6 },
    // xong mà thành phẩm là LỚP PHỦ trong vật chứa vẽ liền trạm (anh 24/11 "bát hơi to đè vào vòi"): f frame lớp phủ, at tâm
    // (px trạm, y lên); bát bay đi: fly [x, y tâm bát thành phẩm, cỡ px trạm] (tâm vành bát máy hàng 194, rộng 95; it_ground
    // nhìn cao hơn nên cỡ 0,75 cho đỉnh vành ngay dưới đầu vòi hàng 168), trước tiên nhích xuống dip px trạm + to dần dipK trong
    // dipT phần đường bay (nhấc ra khỏi gầm vòi) rồi mới bay vòng lên
    // bát thành phẩm đủ đậm ở 1/dipA quãng nhấc (dipA lớn = hiện đủ ngay: bát mờ chồng bát trạm trông như lỗi), lớp bột trong
    // bát trạm mờ dần trong fade giây dưới bát thành phẩm đang che
    DONE_OV: { grinder: { f: 'pr_gb_full', at: [-5.5, -71], fly: [-8, -69, 0.75], dip: 20, dipK: 1.15, dipT: 0.25, dipA: 1000, fade: 0.12 } },
    FOOT: { maker: { k: 0.8, sink: 4, kIt: { it_teacup: 0.89, it_coffee_c: 0.928, it_coffee_h: 0.89 },
                     dxIt: { it_teacup: 0.114, it_coffee_h: 0.114 } }, grinder: { k: 0.766, sink: 8, out: 1 }, conemaker: { k: 0.85, sink: 5, out: 1 },
            mixer: { k: 0.8, sink: 6, out: 1 } },
    // món ráp 'layers' (tiệm 2-3): theo mảnh đế — top = y mép trên hình đế (px, từ đáy), ov[mảnh] = [dx, dy, k, z?],
    // grp[mảnh] -> nhóm xếp chồng với ov[nhóm] = [[dx, dy, k], ...]; any = vị trí phần thêm không có trong bảng
    LAYERS: { _def: { top: 90, ov: {}, any: [0, 10, 0.5], itK: 0.45 } },
    // MẶT NẤU đo trên hình trạm (tools/bp_surface.py; px frame trạm, gốc tâm frame, y lên): [tâm x, tâm y, rộng, cao] —
    // vỉ = mặt đá xám, thớt = mặt gỗ trên (bỏ cán, chừa viền), bát bột = đống bột. Món đặt theo đây (_stPlace), KHÔNG theo
    // MOUTH (MOUTH chỉ còn là chỗ đường bay vào trạm dừng) — anh 15/11 "nấu đồ luôn phải để đồ giữa mặt nồi, thịt bò vẫn
    // lệch ra ngoài": thịt sống vẽ nhìn từ trên (140x106) đặt theo MOUTH cao 97 px trên mặt vỉ cao 59 -> tràn cả 2 mép
    // dây nối 2 thùng: dài = khoảng cách 2 ô buộc + ext x bề rộng làn (gối đầu vào mỗi thùng, như dây cùng hàng cũ 1,5 x)
    // dây nối: đoạn thừng giữa lặp k khúc, mỗi khúc giãn quanh midK (frame rope_*: bp_ui7.rope_parts)
    ROPE: { ext: 0.5, midK: 1.5 },
    SURF: { griddle: [0.5, 35.5, 198, 59], board: [-19, 12.5, 166, 59], coat: [-3, 45, 145, 65] },
    // món dẹt (flat): tâm hình = tâm mặt + lift x cao hình (dày), cao tối đa fitH x cao mặt (ép dọc theo phối cảnh mặt tới
    // squashMin x ngang rồi mới thu đều); món đứng / đống: chân hình ở tâm mặt - foot x cao mặt, cao tối đa standH x cao
    // mặt; mọi món rộng tối đa fitW x rộng mặt. Soi: scratch-mh/bp-art/center/place.py (ảnh cũ / mới từng món)
    PLACE: { fitW: 0.78, fitH: 1.05, lift: 0.1, squashMin: 0.62, foot: 0.22, standH: 1.9,
             flat: ['ch_patty_raw', 'it_patty_h', 'it_patty', 'ch_egg_raw', 'it_egg_fried', 'it_tomato_sl', 'it_lettuce_sl',
                    'it_onion_sl', 'it_cheese_sl', 'ch_breast_raw', 'ch_wing_raw', 'ch_thigh_raw', 'ch_nugget_raw',
                    'it_breast_c', 'it_wing_c', 'it_thigh_c', 'it_nugget_c'] },
    // chip phần thêm quanh lọ thuốc (lệch từ tâm lọ, px stage ở cỡ kệ)
    CHIP: [[36, -30], [-36, -30], [42, 8], [-42, 8], [0, -50]],
    CHIP_ICON: 30,
    Z: { bg: 0, cust: 2, bub: 3, shelf: 4, grid: 5, st: 6, belt: 7, bar: 8, fly: 9, hud: 10, tut: 11, pop: 12 },
    // khung 9:16: màn thấp hơn MIN_H px stage (máy vuông / tablet) thì K theo chiều cao, hai bên nền tối
    MIN_H: 1800,
    // phần cao dư (màn - khung 1711): HEAD_MIN px tường trên đầu khách trước tiên; rồi chia đều cho khách (phóng tới
    // BAND_MAX) và băng (phóng tới LANE_K[số làn], vẫn 3 hàng); còn dư: nửa tường trên đầu, nửa dải dưới thanh vật phẩm.
    // Thiếu chỗ (banner ở máy thấp): khách co trước (tới BAND_MIN), rồi băng (tới LANE_KMIN), cuối cùng mới bớt khoảng trên đầu
    HEAD_MIN: 80,
    BAND_MAX: 0.25,
    BAND_MIN: -0.16,
    LANE_K: { 3: 1.5, 4: 1.2, 5: 1 },
    LANE_KMIN: 0.85,
    BUB_AIR: 150,            // px tường dư (ngoài HEAD_MIN) để bong bóng phóng hết BUB_GROW
    BUB_GROW: 0.22,
    BUB_LIFT: 46,            // bong bóng nâng khỏi đầu khách tối đa (px stage)
    // bong bóng khỏi đè khách / tràn màn (anh 16/11): đáy bóng (mũi đuôi) >= vạch mắt khách + head x khoảng mắt (đỉnh đầu,
    // CUST_FIT[3..4]); hai bóng cùng lúc thu cho vừa khung 8..1072 (gap giữa); thiếu chỗ dưới HUD thì thu, không dưới kMin x kz
    BUB_FIT: { head: 1.45, gap: 14, kMin: 0.8, x0: 8, x1: 1072 },
    VIS_ROWS: 3,             // hàng thùng thấy được (gốc: 3 hàng mọi máy)
    MH_ROWS: 6,              // Magic Hand: lộ + chạm tới hàng thứ 6 (gốc pickAnyRows)
    MH_T: 0.35,              // giây trượt Magic Hand (gốc DOMove 0,35 s OutCubic)
    MH_DIM: 110,             // độ tối phủ phần bàn khi Magic Hand (gốc nền 0,5 / 0,5 / 0,62)
    BANNER_GAP: 12,          // khe giữa mép trên banner và đáy thanh vật phẩm (px stage)
    BANNER_RAMP: 60,         // khe lớn dần trong 60 px banner đầu lúc trượt (_bbOf)
    LAYOUT_T: 0.35,          // giây trượt khi banner hiện / tắt
    // khách chờ (ghế phụ) phóng ít hơn khách gọi món, không giãn ngang (khỏi tràn mép phải)
    WAIT_ZOOM: 0.6,
    ORDER_SPREAD: 0.35,
    // mép sau mặt quầy: COUNTER_EDGE px khung trên đáy quầy (hết viền tối); dải quầy dưới mép vẽ lại đè lên khách, chân
    // khách (hình cắt ngang ngực) lún SEAT_SINK px dưới mép -> vết cắt luôn khuất sau quầy (anh 13/11: "2 nhân vật bên
    // phải bị cắt hình, chưa ghép chuẩn với bàn, bị cao hơn nên nhìn rõ vết cắt"); nhún / reo không nảy quá chỗ lún
    COUNTER_EDGE: 74,
    SEAT_SINK: 22,
    // ô tủ 4 ngăn trên bàn 10 ô: lòng ngăn chỉ cao ~88 px khung (vách sau hàng 12..95 của bp_mid) -> lọ thu SHELF_K,
    // đáy lọ đứng trên sàn ngăn (tâm lên SHELF_DY) — anh 13/11: "lọ đặt trên tủ nhìn như ghép vì đáy lọ ko vào trong tủ"
    SHELF_K: 0.79,
    SHELF_DY: 12,
    // chày cối (anh 13/11: "chày đập xuống rất giả"): nguyên liệu nằm giữa lòng cối, chày nện TRÚNG đỉnh nguyên liệu
    // (điểm chạm tụt dần khi nguyên liệu nhỏ lại), nhấc gần thẳng đứng lift px, khựng, nện nhanh dần, nảy nhẹ; cứ 2 nhát
    // giã thì 1 lượt nghiền xoay đầu chày tì trên nguyên liệu. k: cỡ chày; cx / tip: điểm neo chày (đáy chày) lệch
    // khỏi tâm / đỉnh nguyên liệu; top: phần cao nguyên liệu tính tới chỗ chạm; giây: poundT / grindT, nhát trúng ở hit
    // thẻ hướng dẫn: cô phù thuỷ cao witchH ở x witchX (đáy ngay trên thanh vật phẩm), bong bóng (đuôi trái dưới chĩa về cô)
    // rộng bubW ở bubX, chữ teal (luật: không chữ nâu đen trên nền kem) cỡ size, dòng cách lineH; textDy: tâm thân bong
    // bóng cao hơn tâm ảnh (đuôi ở dưới)
    // món đã chế biến trên khay 2x5 nằm trên đĩa (anh 16/11 tối "cho vào đĩa cho cảm giác sạch sẽ và phân biệt với loại
    // chưa chế biến"): đĩa pl_plate (như quầy chờ) cỡ k, tâm dy dưới tâm ô; món rộng <= w / cao <= h, đáy món sink px dưới
    // tâm đĩa; đồ uống (noPlate) không đĩa
    // đĩa khay 2x5 (anh 17/11 "nên màu trắng, khác dãy đĩa phía trên, đồ ăn đặt đúng vào giữa lòng đĩa ... căn giữa ô"):
    // đĩa sứ trắng pl_plate_w (bp_proc), cùng chỗ mọi ô = tâm ô + dy (hạ thấp chừa chỗ món cao). Lượt 2 (anh 17/11 "nhìn
    // lệch lạc, chưa vào giữa đĩa như thật"): món đặt như thật — CHÂN món (elip đáy cao b = min(h, R x rộng): món dẹt = cả
    // hình, món cao = phần đáy theo phối cảnh) đồng tâm LÒNG đĩa (well: lệch tâm lòng so với tâm ảnh đĩa, đo tools/bp_proc.py
    // PL_WELL, px đĩa); rộng tối đa w (~0,85 lòng đĩa: lộ vành trắng quanh món), đỉnh món không quá top (mặt gỗ ô cao ~128,
    // đo ảnh harness). Trước: TÂM hình món vào tâm lòng -> món cao chồm qua vành trước, trông lơ lửng trước đĩa.
    // số món trong túi gom đồ: tâm ngôi sao trên thân túi gl_sack (126 x 138) so với tâm ảnh, cocos y lên
    SACK_NUM: [-2.5, -28.5],
    // số lượt trên khối băng gl_ice (anh 24/11 "text số bị lệch"): tâm CHỮ SỐ vào tâm vòng tròn xanh đậm (đo trên khung gl_ice
    // 160 x 124: tâm vòng (-0,5, -5,5) px; số cũ (3,2, -9,4) lệch phải 2,7 / xuống 2,1 px màn, đo harness hut 26 khớp ảnh máy anh)
    ICE_NUM: [0, -6.9],
    // well (anh 17/11 lượt 3 "đẩy thêm 1 vài pixel để cân vào giữa đĩa hơn"): đo lại trên ảnh đĩa trong atlas — tâm khối
    // lòng đĩa (loang màu tâm, ngưỡng 25 / 40 / 60) x 84..85,9 / y 44..45,5 trên ảnh 169 x 82; số cũ 2,5 / -2,5 (bp_proc in)
    // làm món lệch phải 2 px, cao 1,3 px
    // lift (anh 21/11 "thức ăn trên đĩa trắng đẩy cao thêm vài pixel để vào giữa đĩa hơn"): đo ảnh harness 1080 — món dẹt
    // (xà lách / cà chua / hành / phô mai) tâm thấp hơn tâm elip đĩa 3,5-7 px -> nâng cả món lift px khung
    GRID_PLATE: { f: 'pl_plate_w', k: 0.94, dy: -14.5, well: [0.4, -3.8], lift: 5, w: 104, R: 0.42, noPlate: { soda: 1, soda_ice: 1 } },
    // khung chứa mọi thứ trong ô khay (anh 17/11 "cốc nước khi để ở tầng 2 hơi chạm mép dưới"): mặt gỗ ô hàng DƯỚI thấp hơn
    // hàng trên (đo ảnh harness: hàng trên 128 px, hàng dưới 110 px = -56,5..+53,5 so với tâm ô) -> chừa 3 px: y lo..hi so với
    // tâm ô, rộng tối đa w. Dùng chung 2 hàng (một món không đổi cỡ khi đổi hàng): đồ không đĩa (ly nước 126 px, khoai,
    // hành...) + khối băng / khoá / ván / túi gom đồ thu vừa lo..hi, tâm giữa khung; đĩa đặt đáy ở lo, đỉnh món <= hi.
    GRID_FIT: { lo: -53, hi: 50, w: 170 },
    // 16/11 tối (anh "npc vẽ nhỏ và chi tiết, nghĩ cách thể hiện npc đáng yêu hơn"): cô chibi BÁN THÂN (kit12 mẫu 2, đầu
    // to, má phính, mèo đen trên vành mũ) đáy cắt thẳng = mép dưới màn (witchY), cao witchH; chớp mắt = miếng mắt nhắm
    // blink đặt ở blinkAt (px ảnh, gốc dưới trái) mỗi blinkT giây; bubDy: tâm bong bóng cao hơn mép trên thanh vật phẩm;
    // chữ hiện từng chữ typeT giây / chữ (chạm lúc đang hiện = hiện hết)
    TUT: { witch: 'bp_tut_witch2.webp', blink: 'bp_tut_blink.webp', bubble: 'bp_tut_bubble.webp', blinkAt: [287.5, 281], blinkT: [2.6, 3.8],
           witchX: 200, witchY: -4, witchH: 430, bubX: 690, bubW: 660, bubDy: 252,
           textDx: 0, textDy: 14, size: 46, lineH: 58, handK: 1, handA: [0.08, 0.94], typeT: 0.022,
           color: [23, 80, 93] },
    // thanh thời gian chế biến ngang dưới dụng cụ (anh 16/11 tối, thay vòng tròn): tâm thanh dy px dưới đáy hình trạm
    // (cỡ khung không theo cỡ hàng trạm); game gốc: ruột xanh, không đổi màu, không nháy -> trang bp_proc không có ruột
    // cam ck_fill2 (có frame đó thì đổi màu từ late phần trăm)
    // 24/11 khuya: LUẬT 3 LỚP (memory progress-bar-mat-cat-thang, cấm scale ruột — v70 dãn ck_fill fx / fy là sai): rãnh ck_trk
    // (z0) < ruột ck_fil cc.ProgressTimer mặt cắt thẳng (z1) < viền vàng RỖNG ck_rim (z2) che mép; Codex nền trong suốt,
    // bp-art/opt24/bar3/mk_bar3.py (viền 160 x 25 = khổ ck_bar cũ, rãnh / ruột 154 x 19 = lỗ viền + 2 px lấn dưới viền,
    // cùng tâm). Thiếu frame mới: khung ck_bar + ruột ck_fill như cũ (không dãn)
    CKBAR: { dy: 4, late: 75, k: 1 },
    PESTLE: { k: 0.88, cx: 6, top: 0.55, tip: 11, rot: 28, liftX: 6, lift: 22, rotUp: 22, poundT: 0.38, grindT: 0.5, hit: 0.29 },
    // chip phần thêm trong bong bóng: một hàng dưới lọ (không bao quanh lọ -> lọ cạnh nhau không đè chip) — chỉ còn dùng
    // cho khách 4 đơn (bong bóng 2 hàng lọ, hiếm)
    BUB_CHIP: { dx: 27, y: -58, k: 0.86 },
    // phần thêm thành NHÃN DÁN TO dưới lọ (anh 13/11: "các vật phẩm bên dưới lọ yêu cầu quá bé để nhìn trên điện thoại,
    // tham khảo cách làm của game gốc"; Foodie Pop gốc ráp món thành một hình nhiều lớp, mỗi lớp topping to ~70-90 % bề
    // ngang món): px của bong bóng ở cỡ 1 — nhãn rộng chip (cũ ~43), cách nhau dx, hàng cách dy; lọ thu potK, tâm lọ py
    // (bong bóng cao: pyT), hàng nhãn đầu thấp hơn tâm lọ r0; bong bóng 1 đơn rộng colW1 cho nhãn; nhãn 2 hàng thì dùng
    // bong bóng cao thêm (khung bubNh, bp_art.py BUB_TALL)
    BUB_TOP: { chip: 62, dx: 50, dy: 40, potK: 0.8, py: 34, pyT: 44, r0: 62, colW1: 200, icon: 0.8 },
    // ── tiệm 1 thực đơn đồ ăn (anh 13/11: "đồ ăn yêu cầu nhìn là biết cần nguyên liệu gì ... ko như game mình phải thêm
    // icon nhỏ nguyên liệu bên dưới", "vẽ bánh, nước, kem nhưng theo theme đang dùng"): món ráp thành MỘT hình như gốc
    // (BPShops dishes[].draw), không nhãn dán. Trạm: 5 trạm một hàng (mockup vẽ 4) thu ST5.k, cách đều ST5.step, đáy
    // trên mép kệ như vạc / máy chiết; vạc làm chảo dầu (stations[].oil) màu OIL. Dao trên thớt: cỡ k, mỗi nhát cyc
    // giây (nhấc lift px, chém trúng ở hit), lia ngang dx
    ST5: { step: 214, k: 0.86 },
    // chân trạm ĐỨNG trên mặt quầy (anh 20/11 "mấy cái máy này chưa đứng đúng trên mặt bàn"): đáy hình trạm ở hàng
    // ST_FOOT[tiệm] tính từ đáy nền bàn bp_mid_<tiệm> (= đầu băng laneTop). Profile hàng nền: mặt quầy tiệm 1-2 = hàng
    // 15..52 (gờ sáng 14, dưới là mặt đứng), tiệm 3 = 29..52 (gờ băng 28, dưới là nhũ băng); trước 20/11 mọi tiệm chung
    // đường mockup tiệm 1 -> chân ở hàng 8-15 (tiệm 3 thòng xuống nhũ băng). top: đỉnh trạm không quá hàng này (đáy ô
    // khay hàng dưới 238) -> tiệm có máy cao thu cả hàng trạm (_stK). Đổi nền bàn thì đo lại (snap/ui20/feet.py)
    // (lava 33 / top 237: trạm nhún ~±2 px quanh tâm vẫn trong mặt quầy + dưới ô khay)
    // (cave 22: nền sa mạc 20/11 — mặt quầy = dải thảm hàng 18..42, gờ đồng 14..16)
    // (lava 30: nền tuyết 20/11 — mặt quầy = gờ tuyết hàng 22..58, dải hồng 0..20 là mặt trước quầy)
    ST_FOOT: { hut: 20, cave: 22, lava: 30, top: 237 },
    // nền lót ngoài khung bàn (dải dưới thanh vật phẩm khi chưa có banner, viền hai bên máy 4:3) theo tiệm; thiếu = tím
    // đêm tiệm 1 (20/11 tiệm 2 sa mạc: nâu đất = dải đáy bp_bar_cave 192,91,49 tối còn ~1/3)
    BACK: { cave: [62, 26, 10], lava: [83, 58, 71] },            // lava: thân bp_bar_lava hồng x 0,33
    // giá đỡ trên đĩa quầy chờ (anh 20/11: ốc quế ds_cone vẽ nghiêng ~27 độ, đặt lên đĩa đứng bằng mũi nhọn): món có đế
    // STAND[đế] -> ốc dựng thẳng (xoay rot quanh tâm miệng mo = px ảnh đế từ trái / từ đáy; viên kem giữ chỗ so với miệng)
    // cắm vào cốc giá f (ảnh 120 x 163, k 0,7 ~ bề ngang miệng ốc): sau = cả ảnh, trước = phần dưới hàng cut (px ảnh từ đỉnh: đáy lòng cốc ở cột cắt
    // ốc) đè lên ốc. Số đo (bp-art/stand, đo bằng script): len = mũi -> tâm miệng ốc, rim = tâm miệng cốc trên đáy giá,
    // tin = phần ốc dưới mặt miệng cốc (mũi còn trong thân cốc, không lòi cạnh chân), foot = bề ngang chân giá (elip
    // chân món trên lòng đĩa); px ảnh đế
    // 21/11: ốc quế vẽ lại ĐỨNG THẲNG (ds_cone 95 x 150, tâm miệng 0,863 cao từ đáy, mũi giữa đáy) -> rot 0, len = mo[1],
    // tin giữ tỉ lệ cũ 0,365 x len
    // 24/11 (anh: "ốc quế đã cao còn chống trên cái ly cao xấu lắm"): bỏ cốc đen cao (theme dung nham cũ) -> đế THẤP hồng
    // kem phủ + bông tuyết (Codex, bp-art/opt24/stand/cut_stand.py); ff = ảnh trước riêng (phần dưới mép gần của lỗ, cắt
    // theo đường cong lỗ) thay cho cắt ngang cut; giá cao 49 (cũ 114), mũi ốc 11 trên đáy
    STAND: { cone: { f: 'bp_stand_cone.webp', ff: 'bp_stand_cone_f.webp', k: 0.5, rot: 0, mo: [47.5, 129.5], len: 129.5,
        rim: 35, tin: 24, cut: 0, foot: 72 } },
    OIL: [240, 184, 64],
    // dao bếp kit7g (anh 13/11 khuya "dao thái nhìn rất giả, tham khảo dao và action game gốc"; gốc Cutting cut_*:
    // dao nhấc nghiêng mũi lên, xoay tít 1 vòng rồi chém xuống, vệt chém lưỡi liềm): nhát thường cyc giây (nhấc up giây,
    // chém trúng ở hit), cứ spinEvery nhát có một nhát xoay (spinCyc / spinUp / spinHit, nhấc spinLift); rLow / rHigh = độ
    // nghiêng lúc chạm / lúc nhấc (dương = mũi dao ngóc lên); dx bước ngang giữa các nhát, x0 lệch tâm, ax / ay neo mép lưỡi
    KNIFE: { k: 0.95, cyc: 0.36, up: 0.13, hit: 0.25, lift: 64, rLow: -4, rHigh: 24, dx: 26, x0: 10, ax: 0.33, ay: 0.04,
             spinEvery: 4, spinCyc: 0.62, spinUp: 0.3, spinHit: 0.4, spinLift: 120 },
    // nguyên liệu trên trạm TO (anh 13/11 tối: "khi vào đó các nguyên liệu bé tí"; trước 0,6 cỡ bàn ~ 60-90 px): cạnh dài
    // nhất ST_PX px hình trạm (trạm 195-237 px), tối đa ST_KMAX; chảo dầu nhỏ hơn FRY_K (nổi trong lòng chảo); rơi từ
    // ST_DROP px trên miệng trạm (đường bay vào trạm dừng đúng chỗ đó -> rơi tiếp, không giật)
    ST_PX: 128,
    ST_KMAX: 1.15,
    ST_DROP: 110,
    FRY_K: 0.8,
    // chảo chiên miệng rộng kit7g st_fryer (anh 13/11 khuya "lúc đun khoai tây tôi thấy rất giả"): tâm mặt dầu oil + cỡ
    // ow x oh (px khung, đo trên hình); miếng chiên nằm trong dầu, đáy miếng ngập dưới vòng bọt (foam: bề ngang = foamW x
    // bề ngang miếng, tâm vòng ở đáy miếng + foamDy); gần xong (liftT tiến độ) rổ vàng vớt miếng lên lift px, dầu nhỏ giọt
    // rổ vớt (anh 24/11 "nhìn rõ bánh đằng sau cái vớt" / "nằm bên trong vợt chứ ko phải trên hay dưới"): cả rổ sx_basket vẽ
    // SAU món, mảnh trước bp_basket_f (nửa gần vành + thành rổ dưới vành, cắt theo elip mép trong vành:
    // bp-art/opt24/basket/cut_basket.py) vẽ TRƯỚC món -> món nằm trong lòng rổ, đáy món sau lưới trước. Neo rổ = tâm elip
    // mép trong vành (0,326 / 0,495 ảnh 190 x 127); lòng vành rộng rimW x bề ngang ảnh = basketW x bề ngang món; tâm elip
    // dưới tâm món basketDy x cao món
    FRYER: { oil: [-1, 25], ow: 154, oh: 43, sink: 0.18, liftT: 0.84, lift: 58, basketW: 1.19, rimW: 0.5426, basketDy: 0,
             bob: 5, flipX: 860,
             // vòng bọt (anh 14/11 "vòng tròn dầu sôi ghép ko khớp ... thấy rõ là ghép": trước là cả vòng trắng tròn đè lên
             // miếng, lòi ra vành chảo): 2 nửa sx_foam_b (sau miếng) / sx_foam_f (trước miếng), dẹt theo phối cảnh mặt dầu —
             // ngang foamW x bề ngang miếng, cao foamH x oh, tâm foamUp px trên tâm mặt dầu, nhuộm màu dầu (foamCol, foamOp)
             foamW: 1.05, foamH: 0.78, foamUp: 3, foamCol: [255, 226, 150], foamOp: 215 },
    // donut NẰM BẸT nổi trong dầu (anh 24/11: icon donut dựng đứng trên mặt dầu như bánh xe): Codex vẽ chính chảo + mặt dầu có
    // donut nằm nổi (bp-art/opt24/fry/cut_fry.py, cut_lift.py) -> frame [tên, x, y tâm theo nút trạm px, y lên]: bột sống trong
    // dầu (kèm vòng bọt chân) -> bánh vàng trong dầu -> bánh vàng lên rổ (trọn đáy, không dầu); w / h = thân bánh (px trạm),
    // bdy = tâm vành rổ trên tâm bánh (bánh nằm đáy rổ)
    // khung nắp cối máy xay tiệm 3 trong BPShops.art.mx.blender (không phải lớp sinh tố bl_<vị>)
    MX_LID: { bl_open: 1, bl_lid: 1, bl_rimf: 1 },
    // icon trong ô thùng băng chuyền: [dời lên px ô, x cỡ] (anh 24/11 "cốc tím ... ở băng chuyền cho vị trí cao hơn, đang bị
    // thấp đè mép dưới"): it_teacup cùng khung it_coffee_h (chừa 35 / 120 px trên cho hơi nóng) -> thân cốc lệch dưới tâm ô
    // 17 px khung; dời lên cho thân cốc đúng tâm ô + to hơn chút. Đường bay rời ô dùng cùng số (_flyFrom), không giật
    CRATE_FIT: { teacup: [15, 1.1] },
    FRYFLAT: { dough: { raw: ['pr_dough_fry', -2.3, -17.4], fry: ['pr_donut_fry', -3.3, -17.6], lift: ['pr_donut_lift', 0.3, -17.2], w: 88, h: 31, bdy: 12 } },
    // thớt: mảnh thái văng ra mỗi nhát dao (kit6 ch_*, cỡ CHIP_K) + nước rau / quả bắn màu JUICE
    ST_CHIP: { bun: 'ch_bun', tomato: 'ch_tomato', lettuce: 'ch_lettuce', onion: 'ch_onion', cheese: 'ch_cheese',
               potato: 'ch_potato', chive: 'ch_chive' },
    CHIP_K: 0.85,
    // thịt / gà sống trong thùng nằm trên giấy gói (nugget trong bát): đáp xuống vỉ / bát bột thì đổi sang hình trần
    // ST_BARE (kit6 fx_raw), nguyên liệu có giấy (ST_PAPER) thì tờ giấy ch_paper văng ra một bên (anh 13/11 tối soi máy:
    // vỉ nướng cả tờ giấy)
    ST_BARE: { meat: 'ch_patty_raw', breast: 'ch_breast_raw', wing: 'ch_wing_raw', thigh: 'ch_thigh_raw',
               nugget: 'ch_nugget_raw' },
    ST_PAPER: { meat: 1, breast: 1, wing: 1, thigh: 1 },
    JUICE: { tomato: [235, 64, 52], lettuce: [130, 200, 70], onion: [205, 120, 215], cheese: [255, 205, 70],
             bun: [235, 190, 120], potato: [245, 230, 170], chive: [100, 190, 70] },
    // vỉ: thịt lật giữa chừng (phần tiến độ t0..t1, nảy h px), trước khi lật mặt xém hiện tới half (BPBoard._flipPose)
    FLIP: { t0: 0.45, t1: 0.62, h: 78, half: 0.5 },
    // đủ món: món bật pop lần, tia sáng cỡ rays (px stage / 420); chữ khen cỡ word, cách mép màn ít nhất wordX; giao
    // liền tay trong COMBO.win giây = combo
    // rays / glow: cỡ tia sáng + quầng SAU món lúc ráp đủ trên đĩa (x cỡ món, chia k0); món đứng nghỉ trên đĩa BPCore
    // SERVE_HOLD (0,6 s: nảy 0,3 + nghỉ 0,3; 0,9 s làm tiệm 3 khó hẳn, bot 9/11 -> 9/15) rồi mới bay tới khách (anh 24/11 "món ăn khi ra đĩa cuối có effect sau và dừng nghỉ 1 chút")
    WOW: { pop: 1.32, rays: 0.95, glow: 1.25, word: 0.55, wordX: 130, comboSize: 64, tipSize: 50, comboUp: 0.07, custY: 0.62 },
    // món đã giao trong bong bóng (anh 24/11, kèm ảnh game gốc: "hoàn thành món nào thì tick và tối màu như này, không hiện
    // dấu tick to ở góc nữa, text hiện chỗ nhân vật ... món vừa hoàn thành có effect sáng nhẹ đằng sau và tối đi, có tick"):
    // món nhân màu dim (từng sprite, giữ màu riêng của mảnh), dấu tích bp_tick (Codex: tích xanh viền trắng, KHÔNG vòng
    // tròn) bề ngang tw x bề ngang món (kẹp tmin..tmax px bong bóng) đặt GIỮA MÓN (anh 24/11 "tick vào giữa món, tick bên
    // dài bên ngắn nên tính sao cho nhìn đúng tâm món"): neo (ax, ay) = trọng tâm alpha của hình tích (đo bp_tick.webp 96 x
    // 74, không phải tâm khung) đặt vào tâm khung món (giữa ngang chân món, cy x cao món). Vừa giao: quầng vàng nhạt (fx_glow hoà thường, cỡ glow x bề ngang món, đục glowOp) SAU
    // món sống glowT giây + vài sao nhỏ quanh món; món tối dần từ dimAt giây trong dimT giây, tích bật lên lúc đó
    DONE: { dim: [135, 135, 142], tw: 0.5, tmin: 30, tmax: 50, ax: 0.502, ay: 0.479, cy: 0.5, glow: 1.75, glowOp: 205,
            glowCol: [255, 214, 110], glowT: 1.15, dimAt: 0.22, dimT: 0.3 },
    // khách đặc biệt (anh 16/11 "game gốc có khách đặc biệt ... thời gian chạy vòng tròn quanh box yêu cầu", luật gốc 6.1/6.2):
    // khách có giờ chờ (w > 0) mang ĐỒNG HỒ KIÊN NHẪN ở góc trái trên bong bóng đơn (kit9 timer: mặt đồng hồ vàng + vòng
    // trắng tô màu chạy ngược + mặt cảm xúc giữa). d = đường kính (px, bong bóng cỡ 1), at = tâm so với góc trái trên bong
    // bóng (x vào trong, y xuống), band = tỉ lệ vòng trắng / mặt, face = cỡ mặt cảm xúc / d; màu theo cảm xúc lõi (EMO_THR:
    // > 50 % vui xanh, 10-50 % lo vàng, < 10 % giận đỏ), dưới warn % rung + nhịp. Boss: bong bóng nhuộm tím (bossTint, như
    // gốc BossOrderBoardEffect) + ruy băng "BOSS!" lúc vào.
    PAT: { d: 112, at: [26, 24], band: 1, face: 0.5, warn: 25, pulse: 1.12, col: { 3: [96, 214, 74], 2: [255, 196, 44], 1: [238, 64, 48] },
           bossTint: [214, 196, 255], ribW: 560, ribY: 0.70, ribSize: 56, ribT: 1.9 },
    // trùm gây áp lực (anh 20/11 "để người chơi có tâm lí phải làm nhanh"): ra bàn = rung cả bàn (shake px khung, n nhịp
    // x dt s, tắt dần) + viền đỏ bp_vignette.webp (op) + rung máy vib ms; vòng giờ trùm còn dưới warn % = vòng nhấp nháy đỏ
    // (quầng fx_glow nhuộm glow sau vòng, mặt vòng tint) + tiếng gầm (giọng giận) + rung nhẹ (soft)
    THREAT: { shake: 10, n: 9, dt: 0.045, op: 215, vib: 160, warn: 33, glow: [255, 36, 24], tint: [255, 96, 84], blink: 0.22,
              soft: 0.55 },
    // thẻ giới thiệu khách mới (lần đầu cả game, prof.tut.cu_<loại>): soi đúng khách + bong bóng (vùng sáng, viền vàng
    // spot_frame), phần còn lại tối; pad = lề quanh vùng soi, delay = chờ bong bóng bung xong (boss: chờ ruy băng BOSS
    // tan, PAT.ribT), hand = đầu ngón tay so với tâm đồng hồ
    INTRO: { pad: 14, delay: 0.5, dim: 150, hand: [40, -40] },
    // chạm thùng: bẹp ngang x / dẹt y trong t giây
    TAP_SQ: { t: 0.16, x: 0.08, y: 0.1 },
    // HUD to hơn (k: phóng cả cụm, sx: tâm các viên dồn vào giữa để viên ngày / pause không lố mép)
    HUD: { k: 1.18, sx: 0.95, capRows: 5, fillRows: 24 },      // capRows / fillRows: dải lấp tai thỏ (_buildHud)
    // số trên chấm booster: cỡ + bù dọc (px khung) — 14/11 đo bằng bp-text-audit (giữa chữ hoa / giữa mặt chấm): 2 -> -1,5
    BADGE: { size: 38, dy: -1.5 },
    // chữ HUD lệch mặt viên (bp-text-audit 14/11, px trước phóng HUD.k; dx phải +, dy xuống +): "DAY 3" lệch phải 5,5 px,
    // số xu lệch trái 6 px so với phần mặt viên (đã trừ xu vẽ sẵn); chữ "2x" công tắc tốc độ cao 5,4 px
    HUD_FIX: { day: [-4.7, 0], coin: [5.1, 0] },
    SPEED_DY: -5.4,
    // đĩa trống khi món bay đi: quầng glow, vòng sóng ring, sao stars toả r px, dy = mặt đĩa trên tâm hình đĩa
    PLATE_DONE: { glow: 0.55, ring: 0.6, stars: 5, r: 80, dy: 6 },
    // 14/11 tuning (anh "tiếp tục tunning bàn chơi cho hay hơn"): 4 -> 6 s — tools/bp/tune.js đo chuỗi combo x3+ ngày 8-20
    // tăng ~1,5 lần (2,3-3,0 -> 3,3-4,1 / ván), tỉ lệ thắng không đổi
    COMBO: { win: 6 },
    FOOD: {
        // burger: tầng xếp theo dishes.stack (lớp trùng rải xen kẽ như gốc InterleaveFillings), mỗi tầng [dải lộ ra ở
        // mép dưới, lệch đáy hình]; bánh dưới cố định, tầng đầu đặt đáy ở y0, bánh trên đè hết phần còn lại (px ở cỡ 1)
        stack: { y0: 30, topDy: 4, lay: { lettuce_sl: [16, -6], patty: [24, -4], onion_sl: [15, -4], tomato_sl: [15, -4],
                                          cheese_sl: [13, -12], egg_fried: [18, -6] } },
        // nước phép: bình có đá là hình riêng it_<đế>_<đá> (như gốc cup_coca_ice) — đá nằm TRONG bình (anh 13/11);
        // bình phóng k so với burger cho cân
        cup: { k: 1.55 },
        // nồi gà / mũ khoai: lớp rắc theo thứ tự order, tâm cao top px trên đáy hình + lệch [dx, dy, cỡ]
        disp: { order: ['csauce', 'chive_cut', 'chili'], top: { pot: 124, ds_fries: 180 },
                ov: { csauce: [0, 0, 0.72], chive_cut: [0, 6, 0.66], chili: [4, 10, 0.62] } },
        // quầy chờ (anh 13/11: "nên là bàn chờ như foody"): đĩa pl_plate ở 4 chỗ kệ, món đứng trên đĩa (đáy món dy dưới
        // tâm chỗ kệ), cỡ k, không rộng quá w / cao quá h
        // đĩa giữa mặt bàn chờ (anh 13/11 "đĩa không đặt đúng giữa bàn": trước dy -26 / plateDy -20 theo ô tủ cũ, đĩa đè viền
        // vàng dưới; mặt bàn = hàng 13..122 của bp_mid, tâm cao hơn ~25 px)
        // anh 17/11 "đồ ăn đặt trên đĩa tím phía trên chưa chuẩn, làm sao cho đẹp như chỉnh đĩa trắng": trước đáy món ở dy
        // (gần tâm ảnh đĩa) -> món đứng lùi về vành sau. Nay như đĩa trắng (GRID_PLATE): CHÂN món (elip đáy cao min(cao,
        // R x rộng hình đáy)) đồng tâm lòng đĩa well (đĩa tím cùng dáng đĩa trắng: IoU hình bóng 0,985 -> dùng tâm lòng đo ở
        // đĩa trắng), món rộng <= w (~0,9 lòng đĩa, lộ vành)
        shelf: { k: 0.62, w: 118, h: 190, R: 0.42, well: [0.4, -3.8], plate: 'pl_plate', plateDy: 4 },
        // bong bóng: cột 1 đơn rộng w1, nhiều đơn wN; cao h (bong bóng cao: hT); đáy món y0 dưới tâm khung; tối đa k
        // w2: bề ngang dành cho món khi khách 4-5 món (1 hoặc 2 hàng, 19/11 — trước 2 hàng cột B.dx x 0,7 sát giữa, món nhỏ)
        bub: { w1: 172, wN: 104, h: 118, hT: 158, k: 0.75, y0: -46, w2: 330 }
    },
    // chạm món trong bong bóng (anh 13/11: "giống game gốc khi click vào món ăn yêu cầu thì sẽ hiện cột nguyên liệu thay
    // cho đồ ăn đó"; gốc OrderIngredientList: icon từng mảnh cần, mảnh đã có trên đĩa mờ alpha 0,3): cột huy hiệu tròn tối
    // đa chip px bong bóng, cả cột cao ~H (icon = icon x huy hiệu), quá per mảnh thì 2 cột; tâm cột giữa khung món; tự về
    // hình món sau t giây
    RECIPE: { per: 4, chip: 64, H: 170, icon: 0.8, t: 3.5, dim: 77 },
    // 24/11 máy đánh kem + máy xay tiệm 3 (anh: "máy đánh kem ở map 3 trông rất kì cục, xoay 1 lúc ra cốc sinh tố nằm trong
    // máy, rất giả"): hoạt cảnh riêng _mx* — lớp đè trên hình trạm (BPShops.art.mx, tools/bp_shop2.py mix_layers), không còn
    // cốc / ly thành phẩm mọc trong máy. Mốc theo tiến độ việc u (0..1), đồ tới trạm chạy theo giây riêng:
    // máy đánh kem: cốc kem (tới) lật úp trên bát, viên kem rơi vào bát (sc giây; tới trước thì nằm chờ trong bát) -> chai
    // sữa (chờ ở ô MIXAT / vừa bay tới thì thu về cỡ cầm) nhấc lên bật nút bần (lift), nghiêng trên bát (move), sữa chảy từ
    // MÉP miệng chai thành dòng thẳng + vương miện sữa bắn, mặt sữa nở từ đáy bát (pour / fill) -> chai dựng lại thu nhỏ
    // biến (away) -> que đánh hạ cắm vào sữa (down) -> quay 4 pha (spin), viên kem bẹp dần lẫn vào sữa (melt), CHÍNH lớp
    // sữa nhuộm dần sang màu vị (col), vân xoáy vị hiện dần lúc que còn quay (pat), bọt kem cuộn quanh que, sữa bắn
    // (vương miện), máy rung -> nhấc que (up) -> bát đầy.
    // scoop = bề ngang viên kem / bề ngang miệng bát; dip = px mũi que dưới mặt sữa (lòng bát nông); bottle = cỡ chai lúc
    // rót (= ô chờ MIXAT); tilt = góc rót; lip = mép miệng chai (px hình chai, gốc tâm, y lên) — chỗ sữa chảy ra;
    // pourDx / pourY = chỗ mép miệng chai so tâm mặt bát (px hình trạm); streamW = bề ngang dòng sữa (x hình mx_stream);
    // splashW = bề ngang vương miện bắn; foamW = bề ngang bọt / bề ngang miệng bát; drain = giây mặt sữa rút khi ly
    // thành phẩm bay đi; flyK = cỡ ly lúc mọc ra (x cỡ icon trạm, lớn dần trên đường bay)
    // máy xay: món tới rơi vào đáy cối (fall giây; sữa chua: hũ lật đổ trên miệng cối tubT giây, chỉ viên sữa chua vào
    // cối), xay: món trôi vòng theo xoáy trên mặt sinh tố, phần chìm bị sinh tố che, nát dần rồi chìm hẳn (blend); sinh tố
    // dâng từ đáy (rise) với mặt xoáy ở mức nước (surf: dẹt = cao / rộng elip mặt); cối rung; item = cỡ món trong cối (x
    // _stKf); glass = màu món nhìn qua kính; spout = mỏ rót (ly sinh tố hứng dưới đó rồi bay)
    MX: { mixer: { scoop: 0.56, dip: 9, bottle: 0.4, tilt: -115, pourY: 50, pourDx: 21, sc: 0.42, spinHz: 16,
                   lift: [0.04, 0.09], move: [0.09, 0.16], pour: [0.16, 0.3], away: [0.3, 0.36], fill: [0.17, 0.31],
                   down: [0.33, 0.4], spin: [0.4, 0.86], up: [0.86, 0.93], melt: [0.4, 0.7], col: [0.42, 0.72], pat: [0.66, 0.84],
                   drain: 0.35, flyK: 0.62, lip: [-28, 37], streamW: 0.7, splashW: 26, foamW: 0.52 },
          // lid: nắp lật quanh BẢN LỀ mép trái [ax, ay neo trên khung nắp, góc mở, nhấc px] (không bay lơ lửng), mở / đóng trong
          // lidO / lidC giây — mở ngay lúc đồ còn đang BAY tới (đồ không đứng chờ trên cối); inK: cỡ đồ cuối đường bay tới cối
          // (x cỡ icon trạm; hũ sữa chua giữ nguyên) — nhỏ dần trên đường bay, tới nơi đã lọt miệng cối (24/11: miếng dâu to
          // hơn miệng cối treo trên máy)
          blender: { item: 0.32, rise: [0.05, 0.8], blend: [0.1, 0.75], surf: 0.16, spin: 7, drain: 0.35, flyK: 0.62, tubT: 0.16, fall: 0.3,
                     lid: [0.05, 0.1, -62, 2], lidO: 0.12, lidC: 0.16, inK: 0.5,
                     spout: [4, 206],
                     glass: [226, 238, 250], holdF: { yogurt: 'mx_yogurt' } } }
};

var BPBoard = cc.Layer.extend({
    ctor: function (scene, day) {
        this._super();
        var self = this;
        this.scene = scene;
        this.day = day;
        if (typeof BPLobby !== 'undefined') BPLobby.pend = null;      // quà thắng ngày trước chưa bay (sang thẳng ngày này)
        var ws = cc.director.getWinSize(), bh = 0;
        this.K = Math.min(ws.width / 1080, ws.height / BPG.MIN_H);
        try { if (typeof CasualAds !== 'undefined') bh = CasualAds.bannerHeight() || 0; } catch (ex) { bh = 0; }
        this.bh = Math.max(0, bh / this.K);
        this.HH = ws.height / this.K;
        this.WW = ws.width / this.K;
        // ST: vùng an toàn trên (tai thỏ / lỗ camera, BPArt.safeTop) - thanh HUD hạ ST (dải trên nối bằng chính ảnh nền HUD),
        // phần bàn tính chỗ trừ ST (_fit)
        this.ST = BPArt.safeTop(this.HH);
        BPArt.setStageScale(this.K);
        var back = new cc.LayerColor(cc.color(34, 14, 52, 255), ws.width, ws.height);
        this.addChild(back, -1);
        this._back = back;
        this.stage = new cc.Node();
        this.stage.setScale(this.K);
        this.stage.setPosition((this.WW - 1080) / 2 * this.K, 0);
        this.addChild(this.stage);

        this.prof = BPSave.get();
        this.shop = BPShops.byId(this.prof.shop || 'hut');
        this.rec = BPSave.shop(this.shop.id);
        this._popups = [];
        var days = BPLevels[this.shop.id];
        this.lv = JSON.parse(JSON.stringify(days[Math.min(day, days.length) - 1]));
        this.lv.day = day;
        this.shop = BPCore.levelShop(this.shop, this.lv);        // chỉ trạm màn này dùng (core + hàng trạm cùng danh sách)
        BPArt.setSkin(this.shop.id, this);                      // frame skin riêng tiệm (BPArt.real)
        // bộ khách tiệm: đủ khung cả 9 khách (BPLayout.size) thì nạp trang khách tiệm đó, không thì khách tiệm 1
        var SCs = BPG.SHOPCUST[this.shop.id], own = !!SCs, scl = SCs ? SCs.chars.concat([SCs.courier, SCs.boss]) : [];
        for (var sci = 0; own && sci < scl.length; sci++) own = !!(BPLayout.size && BPLayout.size['cu_' + scl[sci] + '_0']);
        this._cset = own ? SCs : null;
        BPArt.useShop(own ? this.shop.id : 'hut');
        var bc = BPG.BACK[this.shop.id];                       // nền lót ngoài khung (dải đáy / viền máy 4:3) theo tiệm
        if (bc) this._back.setColor(cc.color(bc[0], bc[1], bc[2]));
        this.N = Math.max(3, Math.min(5, this.lv.lanes.length));
        this.lyV = 0;
        this.mhV = 0;            // Magic Hand: 0 = thường, 1 = băng đã trượt lên hết (_mh: tween đang chạy)
        this._fit(this.bh);
        this.tut = (day === 1 && !this.prof.tut.first) ? { step: 0, want: null, ph: null } : null;
        this.G = new BPCore.Game(this.shop, this.lv, {
            seed: day * 7919 + 17 + ((this.prof.retry || 0) * 31),
            tool: this.rec.tools,
            gate: this.tut ? function (s) { return self._tutGate(s); } : null
        });
        this.L = {};
        for (var z in BPG.Z) if (BPG.Z.hasOwnProperty(z)) {
            this.L[z] = new cc.Node();
            this.stage.addChild(this.L[z], BPG.Z[z]);
        }
        this.crates = {};        // slot id -> node
        this.flights = {};       // flight id -> sprite
        this.plates = {};        // plate id -> node
        this.custs = {};         // customer index -> node
        this.seatOf = {};        // customer index -> 0 / 1 (ghế gọi món)
        this.bubbles = [null, null];
        this.coinShown = 0;
        this.paused = false;
        this.over = false;
        this._cellKey = [];
        this._buildBg();
        this._buildHud();
        this._buildShelf();
        this._buildGrid();
        this._buildStations();
        this._buildBar();
        this._applyLayout();
        this._initTouch();
        this.G.setSpeed(!!(this.prof.x2 && this.prof.x2.on && this._x2Ok()));
        this._syncSpeed();
        this.scheduleUpdate();
        this._giftBooster();
        if (typeof Analytics !== 'undefined' && Analytics.logEvent) Analytics.logEvent('bp_day_start', 'D' + day);
    },

    /** Ngày mở booster (3 / 9 / 12 / 16): tặng 2 cái + popup NEW BOOSTER (gốc _rewardNum = 2), bàn dừng tới khi đóng. */
    _giftBooster: function () {
        var P = this.prof, self = this;
        for (var i = 0; i < BPG.BOOST.length; i++) {
            var k = BPG.BOOST[i];
            if (this.day === BPG.BOOST_DAY[k] && !P.boostGift[k]) {
                P.boostGift[k] = 1;
                P.boosters[k] = (P.boosters[k] || 0) + 2;
                BPSave.flush();
                this.paused = true;
                this._syncBoosters();
                (function (kind) {
                    self.runAction(cc.sequence(cc.delayTime(0.4), cc.callFunc(function () {
                        BPPopups.newBooster(self, kind, function () {
                            self.paused = false;
                            self._boostGot(kind, 2, self.stage.convertToWorldSpace(cc.p(540, self.HH * 0.55)));   // quà mở khoá bay vào nút
                        });
                    })));
                })(k);
                return;
            }
        }
    },

    /* ── toạ độ ─────────────────────────────────────────────────────────────────────────────────────────────── */

    /**
     * Chia phần cao dư X (px stage) — xem BPG.HEAD_MIN. Trả { gB: quầy khách cao thêm (khách phóng), gL: băng cao thêm
     * (3 hàng phóng), air: tường trên đầu khách, bot: dải dưới thanh vật phẩm }; noBot: không chừa dải dưới (banner đã
     * chiếm chỗ đó).
     */
    _alloc: function (X, noBot) {
        var B = BPLayout.bg, lanesH = B.laneTop - B.barTop;
        var capB = B.bandH * BPG.BAND_MAX, capL = lanesH * ((BPG.LANE_K[this.N] || 1) - 1);
        var air = Math.min(BPG.HEAD_MIN, Math.max(0, X)), R = X - air, gB, gL, bot = 0, m;
        if (R >= 0) {
            gB = Math.min(R / 2, capB);
            gL = Math.min(R / 2, capL);
            R -= gB + gL;
            m = Math.min(R, capB - gB); gB += m; R -= m;   // một bên chạm trần thì bên kia lấy tiếp
            m = Math.min(R, capL - gL); gL += m; R -= m;
            if (noBot) air += R;
            else { air += R / 2; bot = R / 2; }
        } else {
            gB = Math.max(R, B.bandH * BPG.BAND_MIN); R -= gB;
            gL = Math.max(R, lanesH * (BPG.LANE_KMIN - 1)); R -= gL;
            air = Math.max(0, air + R);
        }
        // tường trên đầu chỉ tới hết phần nền nối (bandExt), dư nữa thì xuống dải dưới
        var airMax = Math.max(0, (B.bandExt || 0) * (1 + gB / B.bandH) - 12);
        if (air > airMax) { bot += air - airMax; air = airMax; }
        return { gB: gB, gL: gL, air: air, bot: bot };
    },

    /**
     * Toạ độ khung (BPLayout) -> stage theo cụm: thanh vật phẩm +barOff; bàn (kệ, lưới, trạm) +midOff; băng phóng kL quanh
     * đầu băng (laneTopS); quầy khách phóng kbg quanh mép dưới quầy (bandY0); HUD neo đỉnh. bh: banner (px stage) — nằm
     * gọn trong dải dưới thì không dời gì, không đủ thì chia lại phần còn lại (cụm dưới trượt lên, quầy / băng co).
     * mhV (Magic Hand): mọi cụm trừ HUD + thanh vật phẩm trượt lên mhV x 3 hàng.
     */
    _fit: function (bh) {
        var B = BPLayout.bg, C = BPLayout.crate;
        this.bh = bh;
        var base = this._bbOf(bh), X = this.HH - (this.ST || 0) - B.fc;
        var a = this._alloc(X, false), barOff = a.bot;
        if (base > a.bot + 0.5) { a = this._alloc(X - base, true); barOff = base; }
        this.kz = 1 + a.gB / B.bandH;
        this.kL = 1 + a.gL / (B.laneTop - B.barTop);
        this.barOff = barOff;
        this.air = a.air;
        this.mhD = BPG.MH_ROWS / 2 * C.dy * this.kL;           // gốc: hạ đúng 3 hàng
        this.midOff = barOff + a.gL + this.mhD * this.mhV;
        this.laneTopS = B.laneTop + this.midOff;
        var spare = Math.max(0, a.air - BPG.HEAD_MIN);         // bong bóng chỉ dùng phần tường ngoài khoảng chừa trên đầu
        this.kq = this.kz * (1 + Math.min(1, spare / BPG.BUB_AIR) * BPG.BUB_GROW);
        this.bubLift = Math.min(spare * 0.3, BPG.BUB_LIFT);
        this.kbg = Math.max(1, this.kz);                     // nền quầy không co (co thì hở hai bên): phần trên luồn dưới HUD
        this.bandY0 = B.bandBot + this.midOff;
        this.visR = this.mhV > 0.5 ? BPG.MH_ROWS : BPG.VIS_ROWS;
    },

    /** y khung của cụm bàn + băng -> stage. */
    _ym: function (y) { return y + this.midOff; },
    /** y khung của quầy khách -> stage (khớp nền quầy phóng kbg quanh mép dưới quầy). */
    _yb: function (y) { return this.bandY0 + (y - BPLayout.bg.bandBot) * this.kbg; },
    /** x quầy khách: giãn ngang theo k quanh giữa màn. */
    _xb: function (x, k) { return 540 + (x - 540) * k; },
    /** Hệ số giãn ngang ghế gọi món (ít hơn độ phóng: khách hai đầu khỏi tràn mép). */
    _kx: function () { return 1 + Math.max(0, this.kz - 1) * BPG.ORDER_SPREAD; },

    /** y stage của hàng băng r (số thực, 0 = hàng trước; hàng sau nối tiếp xuống dưới thanh vật phẩm), băng phóng kL. */
    _rowY: function (r) {
        var C = BPLayout.crate;
        return this.laneTopS - (BPLayout.bg.laneTop - C.r0 + r * C.dy) * this.kL;
    },

    /** x stage của làn (số thực) ở hàng r: ray thẳng, làn rộng dần xuống dưới (bg.laneX: [a, b] mỗi làn, x = a + b r). */
    _laneX: function (lane, r) {
        var A = this._lanesA || (this._lanesA = BPLayout.bg.laneX[String(this.N)]), n = A.length;
        var rr = r < -1 ? -1 : (r > 9 ? 9 : r), x, x0, x1;
        if (lane <= 0) { x0 = A[0][0] + A[0][1] * rr; x1 = A[1][0] + A[1][1] * rr; x = x0 + lane * (x1 - x0); }
        else if (lane >= n - 1) { x0 = A[n - 2][0] + A[n - 2][1] * rr; x1 = A[n - 1][0] + A[n - 1][1] * rr; x = x1 + (lane - n + 1) * (x1 - x0); }
        else {
            var a = Math.floor(lane);
            x0 = A[a][0] + A[a][1] * rr; x1 = A[a + 1][0] + A[a + 1][1] * rr;
            x = x0 + (x1 - x0) * (lane - a);
        }
        return 540 + (x - 540) * this.kL;
    },

    /** Cỡ thùng: theo bề ngang làn so với băng 5 làn cùng hàng (băng hẹp hơn thì thùng nhỏ lại) x độ phóng băng kL. */
    _crateScale: function (r) {
        var A = this._lanesA || (this._lanesA = BPLayout.bg.laneX[String(this.N)]), W = BPLayout.bg.laneX['5'];
        var rr = r < 0 ? 0 : (r > 9 ? 9 : r), na = A.length - 1, nw = W.length - 1;
        var sa = ((A[na][0] + A[na][1] * rr) - (A[0][0] + A[0][1] * rr)) / Math.max(1, na);
        var sw = ((W[nw][0] + W[nw][1] * rr) - (W[0][0] + W[0][1] * rr)) / Math.max(1, nw);
        return Math.min(1, sa / Math.max(1, sw)) * this.kL;
    },

    // *F: chỗ trong lớp bàn (lớp shelf / grid / st dời cả lớp midOff); *Pos / _mouth: chỗ stage (đường bay, chạm)
    _cellF: function (i) { var c = BPLayout.cells[i]; return cc.p(c[0], c[1]); },
    /** Khối phủ ô (băng / khoá / ván / túi): thu vừa BPG.GRID_FIT, tâm giữa khung; trả hệ số thu. */
    _fitLock: function (n, frame) {
        var FT = BPG.GRID_FIT, z = BPArt.size(frame), k = Math.min(1, (FT.hi - FT.lo) / Math.max(1, z.h), FT.w / Math.max(1, z.w));
        n._lk.setScale(k);
        n._lk.setPosition(0, (FT.hi + FT.lo) / 2);
        return k;
    },
    _cellPos: function (i) { var c = BPLayout.cells[i]; return cc.p(c[0], this._ym(c[1])); },
    /** Cỡ hàng trạm: tiệm 5 trạm thu cả hàng ST5.k (mockup vẽ 4 trạm). */
    // tiệm rút gọn theo màn (levelShop): cỡ theo tiệm đủ (ngày ít trạm không phóng to), hàng cách đều căn giữa
    _stK: function () {
        var S = this.shop.full || this.shop, F = BPG.ST_FOOT, ft = F[this.shop.id], P = BPLayout.info.stPad || {}, hm = 0, i;
        if (S.stations.length <= 4) return 1;
        if (this._stK5) return this._stK5;
        // máy cao nhất của tiệm (đủ trạm) từ chân tới đỉnh không quá F.top
        for (i = 0; ft !== undefined && i < S.stations.length; i++) {
            var sid = S.stations[i].oil && BPArt.frame('st_fryer') ? 'fryer' : S.stations[i].id;
            if (BPArt.frame('st_' + sid)) hm = Math.max(hm, BPArt.size('st_' + sid).h - 2 * (P[sid] || 0));
        }
        this._stK5 = hm > 0 ? Math.min(BPG.ST5.k, (F.top - ft) / hm) : BPG.ST5.k;
        return this._stK5;
    },
    _stF: function (i) {
        var id = this.shop.stations[i].id, n = this.shop.stations.length, S = BPLayout.station;
        if (n <= 4 && S[id] && !this.shop.full) return cc.p(S[id][0], S[id][1]);
        // một hàng cách đều; đáy trạm trên mép kệ (đáy vạc / máy chiết đo trên mockup); khung trạm vẽ lại có nới
        // (info.stPad, hình giữ tâm) thì trừ phần nới
        var P = BPLayout.info.stPad || {};
        function hh(k) { return BPArt.size('st_' + k).h - 2 * (P[k] || 0); }
        var ft = BPG.ST_FOOT[this.shop.id];                 // chân trên mặt quầy nền tiệm (BPG.ST_FOOT)
        var ledge = ft !== undefined ? BPLayout.bg.laneTop + ft : Math.min(S.cauldron[1] - hh('cauldron') / 2, S.filler[1] - hh('filler') / 2);
        return cc.p(540 + (i - (n - 1) / 2) * BPG.ST5.step, ledge + hh(id) * this._stK() / 2);
    },
    _mouth: function (i, from) {
        var id = this.shop.stations[i].id, p = this._stF(i), k = this._stK(), sn = this.stN && this.stN[i];
        // from: thành phẩm rời trạm bay từ chỗ nó đang nằm trên mặt trạm (_syncStations đặt n._cookAt)
        var m = (from && sn && sn._cookAt) || (sn && sn._m) || this._stMouth(id);
        return cc.p(p.x + m[0] * k, this._ym(p.y) + m[1] * k);
    },
    /** Nguyên liệu vào / thành phẩm ra của trạm st (trạm 1 việc: vòi nước = bình -> nước). */
    _procAt: function (st) {
        var P = this.shop.procs;
        for (var k in P) if (P.hasOwnProperty(k) && P[k].st === st) return [k, P[k].out];
        return [this.shop.raw[0], this.shop.raw[0]];
    },
    _shelfF: function (pos) { var s = BPLayout.shelf[Math.min(3, pos)]; return cc.p(s[0], s[1] + BPG.SHELF_DY); },
    _shelfPos: function (pos) { var s = BPLayout.shelf[Math.min(3, pos)]; return cc.p(s[0], this._ym(s[1] + BPG.SHELF_DY)); },
    _top: function (y) { return this.HH - y; },

    /** Đặt lại mọi cụm theo _fit: lúc dựng + mỗi khung lúc đang trượt vì banner hiện / tắt. */
    _applyLayout: function () {
        var B = BPLayout.bg;
        this.lyV++;
        this.bgBand.setPosition(540, this.bandY0);
        this.bgBand.setScale(this.kbg);
        this.bgFront.setPosition(540, this.bandY0);
        this.bgFront.setScale(this.kbg);
        this.bgMid.setPosition(540, B.laneTop + this.midOff);
        this.bgLanes.setPosition(540, this.laneTopS);
        this.bgLanes.setScale(this.kL);
        if (this.dimN) this.dimN.setOpacity(Math.round(BPG.MH_DIM * this.mhV));
        this.L.bar.setPositionY(this.barOff);
        this.L.shelf.setPositionY(this.midOff);
        this.L.grid.setPositionY(this.midOff);
        this.L.st.setPositionY(this.midOff);
        this._snapCust = true;                               // khách về ghế mới ngay (không tween lại từng khung)
        for (var s = 0; s < 2; s++) if (this.bubbles[s]) this._placeBubble(this.bubbles[s], s);
        this._layoutBubbles();
    },

    /* ── banner (neo đáy, anh 12/11 "bên dưới chừa cho trường hợp banner xuất hiện") ─────────────────────────────── */

    onEnter: function () {
        this._super();
        if (!this.tut) this._bannerOn();                     // ngày 1 hướng dẫn: gắn khi xong bài (_tutTick)
        this.runAction(cc.sequence(cc.delayTime(0.35), cc.callFunc(function () { BPSound.play('day'); })));   // mở tiệm
    },

    _bannerOn: function () {
        if (this._banner || typeof CasualAds === 'undefined' || typeof MyGameAds === 'undefined' ||
            !CasualAds.attachBanner || !MyGameAds.BannerAnchor) return;
        this._banner = true;
        var self = this;
        CasualAds.attachBanner(this, 'BrewPop', function (h) { self._onBanner(h); }, MyGameAds.BannerAnchor.Bottom);
    },

    /** Phần đáy popup phải tránh (BPUi.popArea): banner đang hiện (cao lúc trượt) + khe. */
    popBB: function () { return this._bbOf(this.bh); },

    /**
     * Phần đáy chừa cho banner cao bh (px stage): banner + khe BANNER_GAP. Khe lớn dần cùng banner trong BANNER_RAMP px đầu
     * lúc trượt (bật cả khe ngay khi bh > 0 thì thanh vật phẩm / popup giật 12 px ở khung đầu và khung cuối của lần trượt);
     * banner thật (>= 50 dp) luôn cao hơn BANNER_RAMP nên trượt xong vẫn đủ khe.
     */
    _bbOf: function (bh) { return bh + BPG.BANNER_GAP * Math.min(1, Math.max(0, bh) / BPG.BANNER_RAMP); },

    /** Banner đổi cao (h: đơn vị màn): trượt cụm dưới lên / xuống trong LAYOUT_T giây, quầy co / giãn theo. */
    _onBanner: function (h) {
        var bh = Math.max(0, (h || 0) / this.K), cur = this._ly ? this._ly.to : this.bh;
        if (Math.abs(bh - cur) < 0.5) return;
        this._ly = { from: this.bh, to: bh, t: 0 };
    },

    _stepLayout: function (dt) {
        var L = this._ly, M = this._mh;
        if (!L && !M) return;
        var bh = this.bh;
        if (L) {
            L.t = Math.min(1, L.t + dt / BPG.LAYOUT_T);
            var e = L.t < 0.5 ? 2 * L.t * L.t : 1 - 2 * (1 - L.t) * (1 - L.t);
            bh = L.from + (L.to - L.from) * e;
            if (L.t >= 1) this._ly = null;
        }
        if (M) {
            M.t = Math.min(1, M.t + dt / BPG.MH_T);
            var c = 1 - Math.pow(1 - M.t, 3);                // OutCubic như gốc
            this.mhV = M.from + (M.to - M.from) * c;
            if (M.t >= 1) this._mh = null;
        }
        this._fit(bh);
        if (L) BPUi.fitPopups(this);                         // popup đang mở theo banner (giữa vùng trên banner)
        var cards = [this.tut && this.tut.card, this.intro && this.intro.card];
        for (var ci = 0; ci < cards.length; ci++) {          // thẻ cô phù thuỷ đang mở: cụm cô + bong bóng theo thanh vật phẩm
            var cu = cards[ci] && cards[ci]._up, wu = cards[ci] && cards[ci]._wup;
            if (!cu || !cards[ci].getParent()) continue;
            cu.setPositionY(this.barOff - cu._b0);
            wu.setPositionY(this.bh - wu._h0 - (this.barOff - cu._b0));
        }
        this._applyLayout();
    },

    /** Magic Hand bật / tắt: cả bàn (trừ HUD + thanh vật phẩm) trượt lên / về 3 hàng, phủ tối phần bàn trên băng. */
    _mhTo: function (on) {
        var to = on ? 1 : 0;
        if (Math.abs((this._mh ? this._mh.to : this.mhV) - to) < 0.01) return;
        this._mh = { from: this.mhV, to: to, t: 0 };
    },

    /* ── dựng ───────────────────────────────────────────────────────────────────────────────────────────────── */

    /** Nền bàn chơi 4 dải (tools/bp_art.py cắt theo đường kẻ ngang có sẵn trên tranh): HUD (lớp hud), quầy khách, bàn
     *  (kệ 4 ô + bàn 10 ô + kệ trạm), băng chuyền 3 / 4 / 5 làn (nền cao: treo dưới đầu băng, đuôi luồn dưới thanh vật
     *  phẩm; máy rất dài thì giãn dọc sL). Chỗ đặt: _applyLayout. */
    _buildBg: function () {
        var L = this.L.bg;
        function piece(file, ax, ay, z) {
            var s = BPArt.image(file);
            s.setAnchorPoint(ax, ay);
            L.addChild(s, z);
            return s;
        }
        var bandImg = BPArt.shopImg('band', this.shop.id);     // tiệm 2-3: quầy khách vẽ riêng (bp_band_<tiệm>.webp)
        this.bgBand = piece(bandImg, 0.5, 0, 0);
        this.bgMid = piece(BPArt.shopImg('mid', this.shop.id), 0.5, 0, 1);     // tiệm 2-3: nền bàn đổi phong cách (kit16)
        this.bgLanes = piece(BPArt.shopImg('lanes' + (BPLayout.bg.lanes.indexOf(this.N) >= 0 ? this.N : 5), this.shop.id), 0.5, 1, 0);
        // mặt quầy trước khách: dải đáy nền quầy (tới mép sau mặt quầy) vẽ lại trên lớp khách, dưới bong bóng
        this.bgFront = BPArt.image(bandImg);
        var hb = this.bgFront.getContentSize().height;
        this.bgFront.setTextureRect(cc.rect(0, hb - BPG.COUNTER_EDGE, 1080, BPG.COUNTER_EDGE));
        this.bgFront.setAnchorPoint(0.5, 0);
        this.stage.addChild(this.bgFront, BPG.Z.cust);
        // lớp tối khi Magic Hand: trên quầy / kệ / lưới / trạm, dưới thùng trên băng (thùng nhặt được nổi lên)
        this.dimN = new cc.LayerColor(cc.color(12, 8, 34), this.WW + 4, this.HH + 4);
        this.dimN.setPosition((1080 - this.WW) / 2 - 2, -2);
        this.dimN.setOpacity(0);
        this.stage.addChild(this.dimN, BPG.Z.st);
    },

    /**
     * Thanh HUD (anh 13/11 khuya "dãy topbar cho to lên và nền top bar cho to lên, giờ đang hơi bé"): cả cụm phóng
     * BPG.HUD.k neo đỉnh — nền phóng đều (tràn hai bên, nền trơn), mỗi viên phóng quanh tâm nó, tâm các viên dồn vào
     * giữa BPG.HUD.sx (viên ngày / nút pause không lố mép). Chữ dựng lại cỡ x k (không phóng chữ), cùng chỗ trong viên.
     */
    _buildHud: function () {
        var H = BPLayout.hud, L = this.L.hud, T = BPLayout.text, self = this, U = BPG.HUD, k = U.k;
        this.hudH = (BPLayout.bg.hudH || 101) * k;
        var hudImg = BPArt.shopImg('hud', this.shop.id), band = BPArt.image(hudImg), ST = this.ST || 0, TY = this.HH - ST;
        band.setAnchorPoint(0.5, 1);
        band.setPosition(540, TY);
        band.setScale(k);
        L.addChild(band, 0);
        if (ST > 0) {
            // tai thỏ: HUD hạ ST; dải trên lấp bằng chính ảnh nền HUD (Codex, không vẽ thêm): thân U.fillRows hàng dưới viền
            // lát chồng lên trên, xen kẽ lật dọc (mép nối liền, không vệt giãn - nền kem lấp lánh tiệm 3 giãn ra thành sọc) +
            // viền trên U.capRows hàng ở đỉnh màn; nền HUD bỏ viền để không lặp
            var bs = band.getContentSize(), cr = U.capRows, fr = U.fillRows, y = TY - cr * k, q = 0;
            band.setTextureRect(cc.rect(0, cr, bs.width, bs.height - cr));
            band.setPosition(540, y);
            while (y < this.HH - cr * k) {
                var tl = BPArt.image(hudImg);
                tl.setTextureRect(cc.rect(0, cr, bs.width, fr));
                tl.setAnchorPoint(0.5, 0);
                tl.setPosition(540, y - 0.5);
                tl.setScale(k, (q % 2 ? 1 : -1) * k);       // lát sát nền: lật (đáy = hàng cr nối liền đỉnh thân nền)
                if (q % 2 === 0) tl.setAnchorPoint(0.5, 1);
                L.addChild(tl, 0);
                y += fr * k;
                q++;
            }
            var cap = BPArt.image(hudImg);
            cap.setTextureRect(cc.rect(0, 0, bs.width, cr));
            cap.setAnchorPoint(0.5, 1);
            cap.setPosition(540, this.HH);
            cap.setScale(k);
            L.addChild(cap, 0);
        }
        function cx(p) { return 540 + (p[0] - 540) * U.sx; }
        function at(p, dx, dy) { return cc.p(cx(p) + dx * k, TY - (p[1] + dy) * k); }
        function put(name, p) {
            var s = BPArt.sprite(name);
            s.setPosition(at(p, 0, 0));
            s.setScale(k);
            s._s0 = k;
            L.addChild(s, 1);
            return s;
        }
        // chữ trong viên: chỗ / cỡ đo trên mockup (BPLayout.text), lệch so với tâm viên phóng k
        function lab(key, str, p) {
            var t = T[key], l = BPArt.label(str, Math.round(t.size * k)), fx = BPG.HUD_FIX[key] || [0, 0];
            l.setPosition(at(p, t.x + t.dx - p[0] + fx[0], t.top - t.dy - p[1] + fx[1]));
            L.addChild(l, 2);
            return l;
        }
        put('pill_day', H.day);
        put('pill_cust', H.cust);
        this.coinPill = put('pill_coin', H.coin);
        put('hud_div', H.div);
        this.pauseBtn = put('btn_pause', H.pause);
        this.pausePos = at(H.pause, 0, 0);
        this.dayLab = lab('day', BPText.day(this.day), H.day);
        this.custLab = lab('cust', String(this.G.custLeft()), H.cust);
        this.coinLab = lab('coin', '0', H.coin);
        this._custShown = this.G.custLeft();
        this.coinIcon = at(H.coin, H.coinIcon[0] - H.coin[0], H.coinIcon[1] - H.coin[1]);
    },

    /** Quầy chờ: đĩa trống ở 4 chỗ kệ (tiệm vẽ món ráp + có hình đĩa); món dựng theo sự kiện 'plate'. */
    _buildShelf: function () {
        var Sh = BPG.FOOD.shelf, D = this.shop.dishes, food = false;
        this.shelfPl = [];
        for (var d in D) if (D.hasOwnProperty(d) && D[d].draw) food = true;
        var own = BPArt.shopImg('plate', this.shop.id, null);       // tiệm 2-3: đĩa riêng (cùng cỡ pl_plate)
        if (!food || (!own && !BPArt.frame(Sh.plate))) return;
        for (var i = 0; i < BPLayout.shelf.length; i++) {
            var s = BPLayout.shelf[i], pl = own ? BPArt.image(own) : BPArt.sprite(Sh.plate);
            pl.setPosition(s[0], s[1] + Sh.plateDy);
            this.L.shelf.addChild(pl, -1);
            this.shelfPl[i] = pl;
        }
    },

    _buildGrid: function () {
        this.cellN = [];
        for (var i = 0; i < 10; i++) {
            var n = new cc.Node(), p = this._cellF(i);
            n.setPosition(p);
            var it = BPArt.sprite('it_' + this.shop.raw[0]);
            it.setVisible(false);
            n.addChild(it, 1);
            var pl = BPArt.sprite(BPArt.frame(BPG.GRID_PLATE.f) ? BPG.GRID_PLATE.f : 'pl_plate');
            pl.setScale(BPG.GRID_PLATE.k);
            pl.setPosition(0, BPG.GRID_PLATE.dy);
            pl.setVisible(false);
            n.addChild(pl, 0);
            n._pl = pl;
            var lk = BPArt.sprite('gl_ice');
            lk.setVisible(false);
            n.addChild(lk, 2);
            // ô bị khoá gỗ X: mặt ô nứt vỡ dưới tấm gỗ (anh 24/11; lớp vết nứt Codex theo tiệm, BPShops.art.crack, 1:1 px nền)
            var crO = (BPShops.art.crack || {})[this.shop.id], crF = 'gl_crack_' + this.shop.id;
            if (crO && BPArt.frame(crF)) {
                var cr = BPArt.sprite(crF);
                cr.setPosition(crO[0], crO[1]);
                cr.setVisible(false);
                n.addChild(cr, 0);
                n._cr = cr;
            }
            var T = BPLayout.text.ice;
            var num = BPArt.label('', T.size);
            num.setPosition(3.2 + T.dx, -7.4 + T.dy);
            num._x0 = num.getPositionX(); num._y0 = num.getPositionY();
            num.setVisible(false);
            n.addChild(num, 3);
            var pc = BPArt.sprite('it_' + this.shop.raw[0]);
            pc.setVisible(false);
            n.addChild(pc, 3);
            n._it = it; n._lk = lk; n._num = num; n._pc = pc;
            this.L.grid.addChild(n);
            this.cellN.push(n);
            this._cellKey.push('');
        }
    },

    _buildStations: function () {
        this.stN = [];
        for (var i = 0; i < this.shop.stations.length; i++) {
            var id = this.shop.stations[i].id, p = this._stF(i);
            var n = new cc.Node();
            n.setPosition(p);
            n.setScale(this._stK());
            n._k = this._stK();
            n._oil = !!this.shop.stations[i].oil;
            var fry = n._oil && BPArt.frame('st_fryer');
            var sp = BPArt.sprite(fry ? 'st_fryer' : 'st_' + id);
            n.addChild(sp, 0);
            n._sp = sp;
            if (fry) {
                // hàng trạm tính chỗ theo khung vạc cũ (cao hơn): hạ chảo cho đáy chảo trùng đáy vạc
                var stp = (BPLayout.info.stPad || {}).cauldron || 0;
                var fdy = -((BPArt.size('st_cauldron').h - 2 * stp) - BPArt.size('st_fryer').h) / 2;
                sp.setPositionY(fdy);
                n._fry = true;
                n._m = [BPG.FRYER.oil[0], BPG.FRYER.oil[1] + fdy];
            }
            var ring = new cc.Node(), pt, pt2 = null;
            if (BPArt.frame('ck_bar')) {                          // thanh ngang dưới đáy hình trạm
                var CB = BPG.CKBAR, sh = BPArt.size(fry ? 'st_fryer' : 'st_' + id).h, pad = (BPLayout.info.stPad || {})[id] || 0;
                ring.setPosition(0, (fry ? fdy : 0) - (sh / 2 - pad) - CB.dy / n._k);
                ring.setScale(CB.k / n._k);
                var L3 = !!(BPArt.frame('ck_rim') && BPArt.frame('ck_trk') && BPArt.frame('ck_fil'));
                ring.addChild(BPArt.sprite(L3 ? 'ck_trk' : 'ck_bar'), 0);
                if (L3) ring.addChild(BPArt.sprite('ck_rim'), 2);
                var mk = function (fr) {
                    var p = new cc.ProgressTimer(BPArt.sprite(fr));
                    p.setType(cc.ProgressTimer.TYPE_BAR);
                    p.setMidpoint(cc.p(0, 0.5));
                    p.setBarChangeRate(cc.p(1, 0));
                    p.setPercentage(0);
                    ring.addChild(p, 1);
                    return p;
                };
                pt = mk(L3 ? 'ck_fil' : 'ck_fill');
                if (BPArt.frame('ck_fill2')) { pt2 = mk('ck_fill2'); pt2.setVisible(false); }
            } else {
                ring.setPosition(BPLayout.ringOff[0], BPLayout.ringOff[1]);
                ring.addChild(BPArt.sprite('ring_bg'), 0);
                pt = new cc.ProgressTimer(BPArt.sprite('ring_fill'));
                pt.setType(cc.ProgressTimer.TYPE_RADIAL);
                pt.setPercentage(0);
                ring.addChild(pt, 1);
            }
            ring.setVisible(false);
            n.addChild(ring, 3);
            n._pt2 = pt2;
            var m = n._m || this._stMouth(id);
            var cook = BPArt.sprite('it_' + this.shop.raw[0]);
            cook.setPosition(m[0], m[1]);
            cook.setScale(0.5);
            cook.setVisible(false);
            cook._x0 = m[0];
            cook._y0 = m[1];
            n.addChild(cook, 1);
            n._sp = sp; n._ring = ring; n._pt = pt; n._cook = cook; n._ck = ''; n._id = id;
            this._buildStFx(n, id);
            if (this._mxOk(id)) this._mxBuild(n, id);         // 24/11 máy đánh kem / máy xay tiệm 3: hoạt cảnh riêng
            this.L.st.addChild(n);
            this.stN.push(n);
        }
    },

    /* ── trạm chế biến diễn động tác (anh 12/11: "công cụ có action và biết action vật liệu gì ... thật wow") ──────
     * Rảnh: hình trạm y mockup. Đang làm: vạc = nguyên liệu rơi tõm (bắn nước), nước đổi màu theo nguyên liệu, muôi
     * khuấy, sủi bọt, bốc hơi; cối = cối + chày tách rời, chày giã từng nhát (vụn bắn), nguyên liệu nhỏ dần thành bột;
     * lồng pha lê = đế + vòm kính, nguyên liệu lơ lửng xoay trong vòng phép, lấp lánh; máy chiết = chai lên bệ, vòi
     * rót, thuốc dâng dần, bánh răng quay. Xong: chớp sáng + thành phẩm bật lên. Chỗ đặt / màu: BPLayout.info.sx / tint. */

    _sx: function (key) { var X = BPLayout.info.sx; return X ? X[key] : null; },

    _tintOf: function (id) {
        var T = BPLayout.info.tint, c = (T && T[id]) || (BPShops.art.tint || {})[id];     // tiệm 2-3: tools/bp_shop2.py đo
        return c ? cc.color(c[0], c[1], c[2]) : cc.color(150, 220, 90);
    },

    _fxPart: function (n, name, z, key) {
        var X = this._sx(key || name);
        if (!X || !BPArt.frame(name)) return null;
        var s = BPArt.sprite(name);
        s.setPosition(X[0], X[1]);
        if (X.length > 2) {
            s.setRotation(X[2]);
            s.setAnchorPoint(X[3], X[4]);
        }
        s.setVisible(false);
        n.addChild(s, z);
        s._x0 = X[0]; s._y0 = X[1]; s._r0 = X.length > 2 ? X[2] : 0;
        return s;
    },

    _buildStFx: function (n, id) {
        var F = {}, X;
        n._F = F;
        if (!BPLayout.info.sx) return;
        var it0 = 'it_' + this.shop.raw[0];
        if (BPG.STLIP[id] && this.shop.stations.some(function (q) { return q.id === id; })) {
            F.lip = BPArt.image(BPG.STLIP[id]);
            F.lip.setPosition(0, 0);                         // cùng khung hình trạm (sprite trạm ở gốc nút)
            n.addChild(F.lip, 3);
        }
        if (id === 'cauldron' && n._fry) {
            // chảo chiên: mặt dầu sôi sx_oil phủ khít mặt dầu vẽ sẵn (z1), miếng chiên trên dầu (z2), vòng bọt dầu quanh
            // đáy miếng (z3, nửa trước vòng che đáy miếng = miếng ngập dầu), rổ vàng vớt lên lúc gần xong (z4, lưới rổ ở trước)
            var Y = BPG.FRYER;
            X = n._m;
            F.liquid = BPArt.sprite('sx_oil');
            F.liquid.setPosition(X[0], X[1]);
            F.liquid.setScale(Y.ow / BPArt.size('sx_oil').w, Y.oh / BPArt.size('sx_oil').h);
            F.liquid._sx0 = F.liquid.getScaleX(); F.liquid._sy0 = F.liquid.getScaleY();
            F.liquid.setVisible(false);
            n.addChild(F.liquid, 1);
            // nửa sau vòng bọt thêm TRƯỚC miếng chiên (cùng z 2 -> vẽ trước = nằm sau miếng), nửa trước z 3
            if (BPArt.frame('sx_foam_b') && BPArt.frame('sx_foam_f')) {
                F.oilFoam = BPArt.sprite('sx_foam_b');
                F.oilFoam.setAnchorPoint(0.5, 0);
                F.oilFoamF = BPArt.sprite('sx_foam_f');
                F.oilFoamF.setAnchorPoint(0.5, 1);
                var fc = Y.foamCol;
                F.oilFoam.setColor(cc.color(fc[0], fc[1], fc[2]));
                F.oilFoamF.setColor(cc.color(fc[0], fc[1], fc[2]));
                F.oilFoam.setVisible(false);
                F.oilFoamF.setVisible(false);
                n.addChild(F.oilFoam, 2);
                n.addChild(F.oilFoamF, 3);
            }
            if (BPArt.frame('sx_basket')) {
                // rổ: cả rổ thêm TRƯỚC món (cùng z 2 -> nằm sau món), mảnh trước z 4 đè món. Neo = tâm elip mép trong vành
                // (tay cầm chĩa lên phải); chảo sát mép phải màn (tiệm 2 chảo ngoài cùng phải, 20/11: tay cầm lòi mép 4 px)
                // -> lật tay cầm sang trái
                var bfl = n.getPositionX() > BPG.FRYER.flipX;
                F.basket = BPArt.sprite('sx_basket');
                F.basketF = BPArt.image('bp_basket_f.webp');
                var bsk = [F.basket, F.basketF];
                for (var bq = 0; bq < 2; bq++) {
                    bsk[bq].setFlippedX(bfl);
                    bsk[bq].setAnchorPoint(bfl ? 0.674 : 0.326, 0.495);
                    bsk[bq].setVisible(false);
                    n.addChild(bsk[bq], bq ? 4 : 2);
                }
            }
            F.item = BPArt.sprite(it0);
            F.item.setVisible(false);
            n.addChild(F.item, 2);
            F.out = BPArt.sprite(it0);
            F.out.setVisible(false);
            n.addChild(F.out, 2);
            // bánh nằm bẹt (BPG.FRYFLAT): 3 lớp cùng z 2 thêm SAU rổ = trong rổ, dưới lưới trước rổ (z 4)
            for (var fk in BPG.FRYFLAT) {
                var FL0 = BPG.FRYFLAT[fk];
                if (this.shop.raw.indexOf(fk) < 0 || !BPArt.frame(FL0.raw[0]) || !BPArt.frame(FL0.fry[0]) || !BPArt.frame(FL0.lift[0])) continue;
                F.flats = F.flats || {};
                var tri = [BPArt.sprite(FL0.raw[0]), BPArt.sprite(FL0.fry[0]), BPArt.sprite(FL0.lift[0])];
                for (var ti = 0; ti < 3; ti++) { tri[ti].setVisible(false); n.addChild(tri[ti], 2); }
                F.flats[fk] = tri;
            }
            F.at = X;
        } else if (id === 'cauldron') {
            X = this._sx('@cauldron_liquid');
            F.item = BPArt.sprite(it0);
            F.item.setVisible(false);
            n.addChild(F.item, 1);
            if (n._oil) {                                // chảo dầu: thành phẩm vàng giòn hiện dần đè lên nguyên liệu
                F.out = BPArt.sprite(it0);
                F.out.setVisible(false);
                n.addChild(F.out, 1);
            }
            if (BPArt.frame('sx_ladle')) {
                // muôi cắm nghiêng trong nước: đáy muôi chìm dưới mặt nước (mặt nước vẽ đè lên)
                F.ladle = BPArt.sprite('sx_ladle');
                F.ladle.setAnchorPoint(0.5, 0.08);
                F.ladle.setPosition(X[0] + 22, X[1] - 4);
                F.ladle.setRotation(14);
                F.ladle.setVisible(false);
                n.addChild(F.ladle, 1);
                F.ladle._x0 = X[0] + 22; F.ladle._y0 = X[1] - 4;
            }
            F.liquid = BPArt.sprite('sx_liquid');
            F.liquid.setPosition(X[0], X[1] - 1);
            // phủ kín mặt nước xanh vẽ sẵn trong hình vạc; chảo dầu (hình đã vẽ dầu vàng) chỉ phủ trong vành
            if (n._oil) F.liquid.setScale(0.98, 1);
            else F.liquid.setScale(1.13, 1.08);
            F.liquid.setVisible(false);
            n.addChild(F.liquid, 2);
            F.at = X;
        } else if (id === 'mortar') {
            X = this._sx('@mortar_bowl');
            F.body = this._fxPart(n, 'sx_bowl', 1);
            F.item = BPArt.sprite(it0);
            F.item.setVisible(false);
            n.addChild(F.item, 2);
            F.powder = BPArt.sprite('sx_powder');
            F.powder.setPosition(X[0], X[1] - 2);
            F.powder.setVisible(false);
            n.addChild(F.powder, 2);
            F.pestle = this._fxPart(n, 'sx_pestle', 3);
            F.front = this._fxPart(n, 'sx_bowlf', 4, 'sx_bowl');
            F.at = X;
        } else if (id === 'infuser') {
            X = this._sx('@infuser_inside');
            F.body = this._fxPart(n, 'sx_base', 1);
            F.swirl = BPArt.sprite('sx_swirl');
            F.swirl.setPosition(X[0], X[1] - 34);
            F.swirl.setVisible(false);
            n.addChild(F.swirl, 2);
            if (BPArt.frame('sx_flash')) {
                F.glow = BPArt.sprite('sx_flash');
                F.glow.setPosition(X[0], X[1]);
                F.glow.setVisible(false);
                n.addChild(F.glow, 2);
            }
            F.item = BPArt.sprite(it0);
            F.item.setVisible(false);
            n.addChild(F.item, 3);
            F.dome = this._fxPart(n, 'sx_dome', 4);
            if (F.dome) F.dome.setColor(cc.color(232, 214, 255));   // kính tím nhạt như vòm trong hình gốc
            F.at = X;
        } else if (id === 'filler') {
            var pad = this._sx('@filler_pad'), noz = this._sx('@filler_nozzle'), io = this._procAt('filler');
            F.io = io;
            F.gear = this._fxPart(n, 'sx_gear', 1);
            F.stream = BPArt.sprite('sx_stream');
            F.stream.setAnchorPoint(0.5, 1);
            F.stream.setPosition(noz[0], noz[1]);
            F.stream.setVisible(false);
            n.addChild(F.stream, 1);
            F.item = BPArt.sprite('it_' + io[0]);
            F.item.setAnchorPoint(0.5, 0);
            F.item.setPosition(pad[0], pad[1]);
            F.item.setVisible(false);
            n.addChild(F.item, 2);
            F.fill = new cc.ProgressTimer(BPArt.sprite('it_' + io[1]));
            F.fill.setType(cc.ProgressTimer.TYPE_BAR);
            F.fill.setMidpoint(cc.p(0.5, 0));
            F.fill.setBarChangeRate(cc.p(0, 1));
            F.fill.setPercentage(0);
            F.fill.setAnchorPoint(0.5, 0);
            F.fill.setPosition(pad[0], pad[1]);
            F.fill.setVisible(false);
            n.addChild(F.fill, 3);
            // bọt ga trào miệng bình khi gần đầy (kit6 fx_foam)
            if (BPArt.frame('fx_foam')) {
                F.foam = BPArt.sprite('fx_foam');
                F.foam.setVisible(false);
                n.addChild(F.foam, 4);
            }
            // chai vừa khe giữa vòi và bệ
            F.kb = Math.min(1, (noz[1] - pad[1] - 14) / Math.max(1, BPArt.size('it_' + io[0]).h));
            F.item.setScale(F.kb);
            F.fill.setScale(F.kb);
            F.at = [pad[0], pad[1] + 60];
            F.noz = noz;
            F.pad = pad;
        } else if (this._genericSt(id)) {
            // vỉ đá rune / thớt + dao phép / bát bột (+ trạm tiệm 2-3: cối xay, máy pha, lò, khuôn ốc quế, máy xay, máy bào,
            // máy lắc — hoạt cảnh BPProc hoặc động tác chung): nguyên liệu TO nằm trên mặt trạm (MOUTH = tâm mặt, đo trên
            // hình trạm), thành phẩm hiện dần đè lên; vỉ có quầng nóng dưới miếng thịt, thớt có đống mảnh văng ra dưới dao
            var M0 = this._stMouth(id);
            if (id === 'griddle' && BPArt.frame('fx_heat')) {
                F.heat = BPArt.sprite('fx_heat');
                F.heat.setPosition(M0[0], M0[1] - 6);
                F.heat.setColor(cc.color(255, 150, 70));
                F.heat.setVisible(false);
                BPFx.glowBlend(F.heat);
                n.addChild(F.heat, 1);
            }
            F.item = BPArt.sprite(it0);
            F.item.setVisible(false);
            n.addChild(F.item, 2);
            F.out = BPArt.sprite(it0);
            F.out.setVisible(false);
            n.addChild(F.out, 3);
            if (id === 'board' && BPArt.frame('sx_knife')) {
                F.knife = BPArt.sprite('sx_knife');
                F.knife.setAnchorPoint(BPG.KNIFE.ax, BPG.KNIFE.ay);       // mép lưỡi dao, khúc giữa lưỡi
                F.knife.setScale(BPG.KNIFE.k);
                F.knife.setVisible(false);
                n.addChild(F.knife, 5);
                if (BPArt.frame('fx_kspin')) {           // bóng dao xoay tít (thay hình dao lúc đang xoay)
                    F.kspin = BPArt.sprite('fx_kspin');
                    F.kspin.setScale(BPG.KNIFE.k);
                    F.kspin.setVisible(false);
                    n.addChild(F.kspin, 5);
                }
            }
            F.pile = [];
            F.at = [M0[0], M0[1]];
            // trạm ghép (máy pha / máy xay / máy lắc): mỗi ô đầu vào một hình nhỏ chờ đủ bộ (BPG.MIXAT[id][k] = [x, y, k])
            var sdef = this.shop.stations.filter(function (s) { return s.id === id; })[0];
            if (sdef && sdef.mix) {
                F.hold = [];
                var MA = BPG.MIXAT[id] || (BPShops.art.mixat || {})[id] || [];
                for (var hk = 0; hk < sdef.slotsIn.length; hk++) {
                    var hs = BPArt.sprite(it0), ha = MA[hk] || [(hk - (sdef.slotsIn.length - 1) / 2) * 60, M0[1] - 10, 0.5];
                    hs.setPosition(ha[0], ha[1]);
                    hs.setVisible(false);
                    hs._x0 = ha[0]; hs._y0 = ha[1]; hs._k0 = ha[2] || 0.5; hs._id = '';
                    n.addChild(hs, 4);
                    F.hold.push(hs);
                    var HF = (BPG.HOLDF[id] || {})[hk];
                    if (HF && BPArt.frame(HF.empty) && BPArt.frame(HF.stream)) {   // bột trong phễu + môi trước phễu
                        var hp = BPArt.image(HF.img);
                        hp.setAnchorPoint(HF.ax, HF.ay);
                        hp.setPosition(HF.at[0], HF.at[1]);
                        hp.setVisible(false);
                        n.addChild(hp, 4);
                        hs._heap = hp;
                        hs._hf = HF;
                        if (HF.lip) {
                            var lp = BPArt.image(HF.lip);
                            lp.setPosition(0, 0);                           // cùng khung hình trạm (sprite trạm ở gốc nút)
                            n.addChild(lp, 4);
                        }
                    }
                }
            }
        }
    },

    /** Trạm diễn theo cách chung (mặt trạm + hoạt cảnh BPProc): mọi trạm trừ vạc / cối / lồng / vòi (kiểu riêng). */
    _genericSt: function (id) { return !BPG.ST_SPECIAL[id]; },

    /** Tâm mặt trạm: BPG.MOUTH (tiệm 1) hoặc bảng đo tools/bp_shop2.py (tiệm 2-3). */
    _stMouth: function (id) { return BPG.MOUTH[id] || (BPShops.art.mouth || {})[id] || [0, 30]; },

    /** Hình chờ ở ô đầu vào của trạm ghép theo G.st[i].in (bật khi có, tắt khi việc bắt đầu / bị trả xuống lưới). */
    _syncHold: function (n, st) {
        var F = n._F;
        if (!F || !F.hold) return;
        var Q = BPG.HOLDQ[st.id], busy = !!(Q && st.jobs.length), any = false, nh = Math.min(F.hold.length, st.in.length), k;
        for (k = 0; k < nh; k++) if (st.in[k]) any = true;
        if (Q && BPArt.frame(Q.f)) {
            if (!F.qb) { F.qb = BPArt.sprite(Q.f); F.qb.setPosition(Q.x, Q.y); F.qb.setVisible(false); F.qb._on = false; n.addChild(F.qb, 4); }
            var qOn = busy && any;
            if (qOn !== F.qb._on) {
                F.qb._on = qOn;
                F.qb.stopAllActions();
                F.qb.setVisible(qOn);
                if (qOn) {
                    F.qb.setScale(Q.k * 0.3);
                    F.qb.runAction(cc.sequence(cc.scaleTo(0.18, Q.k * 1.1).easing(cc.easeBackOut()), cc.scaleTo(0.1, Q.k)));
                }
            }
        }
        for (k = 0; k < nh; k++) {
            var hs = F.hold[k], id = st.in[k] || '', key = id + (busy ? '#q' : '');
            if (n._mx && this._mxHold(n, st, k, id, busy)) {     // kem trong bát / đồ nằm đáy cối: trạm tự vẽ (_mx*)
                if (hs._id !== key) { hs._id = key; hs.stopAllActions(); hs.setVisible(false); }
                continue;
            }
            if (key === hs._id) continue;
            var was = hs._id;
            hs._id = key;
            hs.stopAllActions();
            if (hs._heap) {                                          // ô hiện bằng hình trong máy (BPG.HOLDF)
                var inM = !!id && !busy, hadM = !!was && was.indexOf('#q') < 0;
                if (inM && !hadM) {
                    var fq = hs.isVisible() ? { x: hs.getPositionX(), y: hs.getPositionY(), k: hs.getScaleX(), rot: 0 } : null;
                    hs.setVisible(false);
                    this._holdPour(n, hs, id, fq);
                    continue;
                }
                if (!inM && hadM) this._holdSink(hs);
                if (inM) { hs.setVisible(false); continue; }
            }
            if (!id) { hs.setVisible(false); continue; }
            var fr = BPArt.frame('it_' + id);
            if (!fr) { hs.setVisible(false); continue; }
            hs.setSpriteFrame(fr);
            if (busy) {                                              // chờ lượt sau trong bong bóng trên nắp
                var qz = BPArt.size('it_' + id), qk = Q.ik / Math.max(1, qz.w, qz.h);
                hs.setLocalZOrder(5);
                hs.setVisible(true);
                hs.setOpacity(255);
                hs.setPosition(Q.x + (k - (nh - 1) / 2) * Q.dx, Q.y + Q.iy);
                hs.setScale(qk * 0.3);
                hs.runAction(cc.sequence(cc.delayTime(0.08), cc.scaleTo(0.16, qk * 1.15).easing(cc.easeBackOut()), cc.scaleTo(0.1, qk)));
                continue;
            }
            hs.setLocalZOrder(4);
            var k0 = this._stKf('it_' + id) * hs._k0, Fo = BPG.FOOT[st.id], m0 = this._stMouth(st.id), y0 = hs._y0, x0 = hs._x0;
            // ô chờ ở đĩa đứng (máy pha: cốc): đáy cốc trên tâm đĩa như cốc đang pha, không đặt tâm vào tâm đĩa
            // (21/11: cốc chờ ở chỗ nghỉ cùng mặt khay với chỗ dưới vòi -> so y thôi)
            if (Fo && !Fo.out && Math.abs(hs._y0 - m0[1]) < 1) {          // cốc chờ chỗ nghỉ: CÙNG cỡ cốc đang pha (23/11)
                k0 = this._stKf('it_' + id) * (Fo.kIt && Fo.kIt['it_' + id] ? Fo.kIt['it_' + id] : Fo.k);
                y0 = m0[1] + k0 * BPArt.size('it_' + id).h / 2 - Fo.sink;
                if (Fo.dxIt && Fo.dxIt['it_' + id]) x0 = hs._x0 + Fo.dxIt['it_' + id] * k0 * BPArt.size('it_' + id).w;
            }
            hs.setVisible(true);
            hs.setOpacity(255);
            hs.setPosition(x0, y0);
            hs.setScale(k0 * 0.3);
            hs.runAction(cc.sequence(cc.scaleTo(0.18, k0 * 1.15).easing(cc.easeBackOut()), cc.scaleTo(0.1, k0)));
        }
    },

    /**
     * Ô đầu vào hiện trong máy (BPG.HOLDF; máy pha: bột vào phễu): bát bột (icon, đúng chỗ + cỡ lúc bay tới ô) bay lên cạnh
     * phễu, nghiêng tilt độ (miệng trái ngay trên tâm phễu, cao hgt px); lúc nghiêng bát đầy chuyển dần sang bát rỗng (bột đổ
     * ra), dải bột rơi từ miệng bát xuống phễu (đuôi dải rơi theo vào phễu), bột trong phễu dâng lên, bụi bột nhẹ ở miệng;
     * bát nghiêng về, bay lên và mờ đi.
     */
    _holdPour: function (n, hs, id, from) {
        // anh 24/11 "action đổ bột cafe vào máy pha nước quá nhanh và ko rõ" (trước: bát cỡ icon ~44 px ảnh, cả lượt 0,9 s, dòng
        // bột thoáng 0,4 s): bát TO (POUR.big), nghiêng, đổ lâu POUR.t.pour (dòng bột dày + hạt bột rơi liên tục + bụi ở miệng
        // phễu, bột dâng dần trong phễu), về; máy lấy bột lúc đang đổ thì đổ xong mới lún (_holdSink chờ).
        // from = tư thế bát lúc bắt đầu (hệ nút trạm {x, y, k, rot}): bay tới ĐÚNG tư thế đổ (_holdEnd, anh 24/11 "nhảy về máy pha
        // thì nhảy đến trạng thái đổ luôn, giờ đang nhảy ra đứng trên máy rồi mới nháy ra trạng thái đổ") -> đổ ngay; từ bong
        // bóng chờ / không có -> nhấc lên, to dần, nghiêng rồi đổ
        var HF = hs._hf, hp = hs._heap, P = BPG.POUR, T = P.t, self = this, fx = HF.at[0], fy = HF.at[1];
        var pose = this._pourPose(hs, id), k1 = pose.k, px = pose.x, py = pose.y;
        var f0 = from || { x: hs._x0, y: hs._y0, k: this._stKf('it_' + id) * hs._k0, rot: 0 };
        var inPose = Math.abs((f0.rot || 0) - HF.tilt) < 1;
        var tP = inPose ? 0.06 : T.lift + T.tilt, tE = tP + T.pour;
        var bowls = [BPArt.sprite('it_' + id), BPArt.sprite(HF.empty)];
        for (var q = 0; q < 2; q++) {
            var b = bowls[q], seq = [];
            b.setPosition(inPose ? px : f0.x, inPose ? py : f0.y);
            b.setScale(inPose ? k1 : f0.k);
            b.setRotation(f0.rot || 0);
            b.setOpacity(q ? 0 : 255);
            n.addChild(b, q ? 6 : 7);
            // chuyển động + mờ chạy song song (2 runAction): bát rỗng nằm DƯỚI, hiện đủ ngay lúc bắt đầu đổ; bát đầy trên mờ dần
            // (hai bát cùng nửa trong lúc chuyển = nhìn xuyên bát), rỗng mờ khi bay đi
            if (!inPose) {
                seq.push(cc.spawn(cc.moveTo(T.lift, px, py).easing(cc.easeSineOut()), cc.scaleTo(T.lift, k1).easing(cc.easeSineOut())),
                         cc.rotateTo(T.tilt, HF.tilt).easing(cc.easeSineInOut()));
            }
            seq.push(cc.delayTime(tP + T.pour - (inPose ? 0 : T.lift + T.tilt)),
                     cc.spawn(cc.rotateTo(T.back, -12).easing(cc.easeSineIn()), cc.moveBy(T.back, 16, 22).easing(cc.easeSineIn())),
                     cc.removeSelf(true));
            b.runAction(cc.sequence(seq));
            b.runAction(q ? cc.sequence(cc.delayTime(tP), cc.fadeIn(0.01), cc.delayTime(T.pour), cc.fadeOut(T.back))
                          : cc.sequence(cc.delayTime(tP), cc.fadeOut(T.pour * 0.8)));
        }
        // dải bột rơi: neo đầu trên ở miệng bát, kéo dài xuống tâm phễu suốt lúc đổ; lúc dứt: neo chân, đuôi rơi vào phễu
        var sz = BPArt.size(HF.stream), sx = P.sx, len = HF.hgt, st = BPArt.sprite(HF.stream);
        st.setAnchorPoint(0.5, 1);
        st.setPosition(fx, fy + HF.hgt);
        st.setScale(sx, 0.02);
        st.setOpacity(0);
        n.addChild(st, 3);                                   // dưới bột trong phễu + môi phễu: chân dải khuất trong phễu
        st.runAction(cc.sequence(cc.delayTime(tP - 0.04), cc.spawn(cc.fadeIn(0.06), cc.scaleTo(0.12, sx, len / sz.h)),
                                 cc.delayTime(T.pour - 0.12), cc.callFunc(function () { st.setAnchorPoint(0.5, 0); st.setPosition(fx, fy); }),
                                 cc.spawn(cc.scaleTo(0.16, sx * 0.8, 0.02).easing(cc.easeSineIn()), cc.fadeOut(0.16)), cc.removeSelf(true)));
        // hạt bột rơi dọc dải (mỗi POUR.grainT giây) + bụi bột ở miệng phễu đầu / giữa lượt đổ
        var grain = function () {
            BPFx.shot(n, 'fx_dust', fx + BPFx.rnd(-3, 3), fy + HF.hgt - 2, { dy: -HF.hgt + 2, t: 0.22, k0: P.grainK, k1: P.grainK * 0.6,
                                                                          op: 230, col: cc.color(110, 66, 36), z: 4, grav: true, fade: 0.8 });
        };
        var puff = function () {
            BPFx.burst(n, fx, fy + 3, 'fx_dust', 3, { r: 16, flat: 0.4, up: 6, t: 0.45, k0: 0.12, k1: 0.26, op: 150,
                                                     col: cc.color(150, 100, 60), z: 5, fade: 0.4 });
        };
        var nG = Math.max(1, Math.floor((T.pour - 0.1) / P.grainT));
        n.runAction(cc.sequence(cc.delayTime(tP + 0.05), cc.callFunc(puff),
                                cc.repeat(cc.sequence(cc.callFunc(grain), cc.delayTime(P.grainT)), nG)));
        n.runAction(cc.sequence(cc.delayTime(tP + T.pour * 0.55), cc.callFunc(puff)));
        hp.stopAllActions();
        hp.setVisible(true);
        hp.setOpacity(0);
        hp.setScale(0.9, 0.25);
        hp.runAction(cc.sequence(cc.delayTime(tP + 0.05), cc.spawn(cc.fadeIn(0.2), cc.scaleTo(T.pour, 1, 1).easing(cc.easeSineOut()))));
        hs._pouring = true;
        hs._pourEndR = this.G.rt + tE;
        hs._sinkQ = false;
        n.runAction(cc.sequence(cc.delayTime(tE + 0.05), cc.callFunc(function () {
            hs._pouring = false;
            if (hs._sinkQ) { hs._sinkQ = false; self._holdSink(hs); }
        })));
    },

    /** Máy lấy ô đầu vào hiện trong máy (bột trong phễu): lún xuống phễu rồi tắt. */
    _holdSink: function (hs) {
        if (hs._pouring) { hs._sinkQ = true; return; }       // đang đổ: đổ xong mới lún (_holdPour gọi lại)
        var hp = hs._heap;
        hp.stopAllActions();
        hp.runAction(cc.sequence(cc.scaleTo(0.5, 0.92, 0.2).easing(cc.easeSineIn()), cc.callFunc(function () { hp.setVisible(false); })));
        hp.runAction(cc.sequence(cc.delayTime(0.2), cc.fadeOut(0.3)));
    },

    /** Hạt hiệu ứng ngắn (bọt / hơi / vụn / lấp lánh): sprite tạo rồi tự gỡ. */
    _puff: function (n, name, x, y, o) {
        if (!BPArt.frame(name)) return;
        var s = BPArt.sprite(name);
        s.setPosition(x, y);
        if (o.col) s.setColor(o.col);
        s.setScale(o.k0 || 0.3);
        s.setOpacity(o.op || 255);
        if (o.rot) s.setRotation(o.rot);
        n.addChild(s, o.z || 5);
        var t = o.t || 0.5;
        s.runAction(cc.sequence(cc.spawn(cc.moveBy(t, o.dx || 0, o.dy || 0).easing(cc.easeSineOut()),
                                         cc.scaleTo(t, o.k1 || 1), cc.fadeOut(t)), cc.removeSelf(true)));
    },

    _sm: function (v) { v = v < 0 ? 0 : (v > 1 ? 1 : v); return v * v * (3 - 2 * v); },

    /** Cỡ hình `name` trên trạm (anh 13/11 tối "nguyên liệu bé tí"): cạnh dài nhất ~ST_PX px hình trạm, tối đa ST_KMAX. */
    _stKf: function (name) {
        var s = BPArt.size(name);
        return Math.min(BPG.ST_KMAX, BPG.ST_PX / Math.max(1, s.w, s.h));
    },
    _stItemK: function (id) { return this._stKf('it_' + id); },

    /**
     * Chỗ + cỡ hình `name` nằm trên MẶT trạm id (BPG.SURF / BPG.PLACE): { x, y = tâm frame (frame món gọt sát alpha nên tâm
     * frame = tâm hình), k = tỉ lệ ngang, q = dọc / ngang (< 1 = ép theo phối cảnh mặt) }. Trạm không có SURF: MOUTH, cỡ cũ.
     */
    _stPlace: function (id, name, out) {
        var S = BPG.SURF[id], P = BPG.PLACE, z = BPArt.size(name), k = this._stKf(name), q = 1, y;
        if (!S || !z) {
            var m = this._stMouth(id), Fo = BPG.FOOT[id];
            var fk = Fo && Fo.kIt && Fo.kIt[name] ? Fo.kIt[name] : (Fo ? Fo.k : 1);
            var fdx = Fo && Fo.dxIt && Fo.dxIt[name] ? Fo.dxIt[name] * k * fk * z.w : 0;
            if (Fo && z && (!Fo.out || out)) return { x: m[0] + fdx, y: m[1] + k * fk * z.h / 2 - Fo.sink, k: k * fk, q: 1 };
            return { x: m[0], y: m[1], k: k, q: 1 };
        }
        if (z.w * k > P.fitW * S[2]) k = P.fitW * S[2] / z.w;
        if (P.flat.indexOf(name) >= 0) {
            if (z.h * k > P.fitH * S[3]) {
                q = Math.max(P.squashMin, P.fitH * S[3] / (z.h * k));
                if (z.h * k * q > P.fitH * S[3] * 1.001) k = P.fitH * S[3] / (z.h * q);
            }
            y = S[1] + P.lift * z.h * k * q;
        } else {
            if (z.h * k > P.standH * S[3]) k = P.standH * S[3] / z.h;
            y = S[1] - P.foot * S[3] + z.h * k / 2;
        }
        return { x: S[0], y: y, k: k, q: q };
    },

    /** Trạm n bắt đầu làm nguyên liệu `inp`. */
    _stStart: function (n, inp, job) {
        var F = n._F, id = n._id, self = this, col = this._tintOf(inp), fr = BPArt.frame('it_' + inp);
        if (n._mx) return true;                                  // máy đánh kem / máy xay tiệm 3: _mxFrame diễn (theo việc)
        if (!F || !F.item || !fr) return false;
        F.item.setSpriteFrame(fr);
        F.item.stopAllActions();
        F.item.setOpacity(255);
        F.item.setColor(cc.color(255, 255, 255));
        F.item.setRotation(0);
        F.item.setVisible(true);
        F.col = col;
        F.t = 0;
        F.fxT = 0.15;
        F.wT = 0.3;
        var outId = job && job.out ? job.out : (this.shop.procs[inp] ? this.shop.procs[inp].out : inp), fo = BPArt.frame('it_' + outId);
        F.outId = outId;
        F.mix = !!(job && job.ins);                           // trạm ghép: nguyên liệu chính xoáy trong máy, màu thành phẩm
        F.mixCol = F.mix ? this._tintOf(outId) : null;
        if (F.out && fo) {
            F.out.setSpriteFrame(fo);
            F.out.stopAllActions();
            F.out.setOpacity(0);
            F.out.setRotation(0);
            F.out.setVisible(true);
        }
        if (this._genericSt(id) && typeof BPProc !== 'undefined' && BPProc.has(inp)) {
            // món có kịch bản riêng (BPProc, như hoạt cảnh từng món của game gốc): mảnh tự diễn theo tiến độ
            var sc = BPProc.S[inp], Pa = this._stPlace(id, sc.place || 'it_' + inp), Pb2 = this._stPlace(id, 'it_' + outId, true);
            var jc0 = BPG.JUICE[inp];
            F.item.setVisible(false);
            if (F.out) F.out.setVisible(false);
            if (F.knife) F.knife.setVisible(false);
            F.at = [Pa.x, Pa.y];
            F.atOut = [Pb2.x, Pb2.y];
            var AN = (BPShops.art.an || {})[id] || {}, m0 = this._stMouth(id);
            F.proc = BPProc.play(n, inp, { inp: inp, out: outId, at: F.at, k: Pa.k, q: Pa.q, atOut: F.atOut, kOut: Pb2.k,
                                           qOut: Pb2.q, juice: jc0 ? cc.color(jc0[0], jc0[1], jc0[2]) : col, an: AN,
                                           rest: AN.rest ? [AN.rest[0] - m0[0], AN.rest[1] - m0[1]] : null });
            F.proc.set(0);
            if (F.heat) {
                F.heat.stopAllActions();
                F.heat.setVisible(true);
                F.heat.setOpacity(0);
                F.heat.setScale(0.5);
                F.heat.runAction(cc.spawn(cc.fadeTo(0.4, 170), cc.scaleTo(0.4, 0.95)));
            }
            return true;
        }
        if (id === 'cauldron' && n._fry) {
            this._fryStart(n, inp, outId);
        } else if (id === 'cauldron') {
            var X = F.at;
            if (n._oil) col = cc.color(BPG.OIL[0], BPG.OIL[1], BPG.OIL[2]);
            F.col = col;
            // nguyên liệu nổi lềnh bềnh: nửa dưới chìm sau mặt nước (mặt nước vẽ đè lên); chảo dầu: cỡ lớn như trạm khác
            var kc = n._oil ? this._stItemK(inp) * BPG.FRY_K : 0.55;
            F.kc = kc;
            F.ko = n._oil ? this._stItemK(outId) * BPG.FRY_K : 0.55;
            F.item.setScale(kc);
            if (F.out) F.out.setScale(F.ko);
            F.item.setPosition(X[0], X[1] + BPG.ST_DROP);
            F.item.setRotation(-20);
            F.item.runAction(cc.sequence(cc.spawn(cc.moveTo(0.3, X[0], X[1] + 16).easing(cc.easeSineIn()), cc.rotateTo(0.3, 0)),
                cc.callFunc(function () {
                    if (n._oil) {
                        // rơi tõm vào dầu: vương miện dầu bắn + giọt văng + chùm bọt
                        BPFx.shot(n, 'fx_crown', X[0], X[1] + 16, { dy: 10, k0: 0.35, k1: 0.85, t: 0.42, z: 5, fade: 0.35 });
                        BPFx.spray(n, X[0], X[1] + 18, ['fx_drop', 'fx_drop', 'fx_drops'], 5, { r: 95, h: 75, fall: 10, t: 0.5,
                                                                                            k0: 0.42, spin: 0, z: 6 });
                        BPFx.burst(n, X[0], X[1] + 10, 'fx_oilb', 5, { r: 55, flat: 0.35, up: 10, t: 0.35, k0: 0.18, k1: 0.4,
                                                                       z: 5, fade: 0.6 });
                    } else self._puff(n, 'sx_splash', X[0], X[1] + 10, { col: col, k0: 0.4, k1: 1.05, dy: 14, t: 0.45, z: 5 });
                    F.item.runAction(cc.repeatForever(cc.sequence(cc.moveTo(0.6, X[0] - 8, X[1] + 22).easing(cc.easeSineInOut()),
                                                                  cc.moveTo(0.6, X[0] + 8, X[1] + 30).easing(cc.easeSineInOut()))));
                })));
            F.liquid.setVisible(true);
            F.liquid.setOpacity(0);
            F.liquid.setColor(n._oil ? col : (F.lastCol || cc.color(150, 220, 90)));   // chảo dầu: vàng ngay
            F.liquid.runAction(cc.spawn(cc.fadeIn(0.25), cc.tintTo(0.7, col.r, col.g, col.b)));
            F.lastCol = col;
            if (F.ladle) {
                F.ladle.setVisible(true);
                F.ladle.stopAllActions();
                var lx = F.ladle._x0, ly = F.ladle._y0;
                F.ladle.runAction(cc.repeatForever(cc.sequence(
                    cc.spawn(cc.moveTo(0.45, lx - 18, ly + 4).easing(cc.easeSineInOut()), cc.rotateTo(0.45, -16)),
                    cc.spawn(cc.moveTo(0.45, lx + 18, ly - 2).easing(cc.easeSineInOut()), cc.rotateTo(0.45, 16)))));
            }
        } else if (id === 'mortar') {
            var M = F.at;
            n._sp.setVisible(false);
            F.body.setVisible(true); F.front.setVisible(true); F.pestle.setVisible(true);
            // nguyên liệu rơi vào giữa lòng cối, nửa dưới khuất sau vành trước; chày nện trúng nó (_mortarPose)
            F.ix = M[0] - 3; F.iy = M[1] - 16;
            F.ih = BPArt.size('it_' + inp).h;
            F.k0 = F.kNow = 0.56;
            F.item.setScale(F.k0);
            F.item.setPosition(F.ix, F.iy + 110);
            F.drop = 0.26;
            F.item.runAction(cc.sequence(cc.moveTo(0.26, F.ix, F.iy).easing(cc.easeSineIn()),
                                         cc.callFunc(function () { self._mortarHit(n, 1); })));
            F.powder.setVisible(true);
            F.powder.setPosition(M[0] - 1, M[1] - 16);
            F.powder.setColor(col);
            F.powder.setScale(0.05);
            F.pestle.stopAllActions();
            F.pestle.setScale(BPG.PESTLE.k);
            F.ph = BPG.PESTLE.hit - 0.07;                    // chờ ở thế nhấc cao tới khi nguyên liệu rơi xong
            F.wait = 0.3;
            F.cyc = 0;
            F.hitT = 9;
            this._mortarPose(n, 0);
        } else if (id === 'infuser') {
            var I = F.at;
            n._sp.setVisible(false);
            F.body.setVisible(true); F.dome.setVisible(true);
            F.dome.setOpacity(225);
            F.item.setScale(0.15);
            F.item.setPosition(I[0], I[1] - 20);
            F.item.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.3, 0.44).easing(cc.easeBackOut()), cc.moveTo(0.3, I[0], I[1])),
                cc.callFunc(function () {
                    F.item.runAction(cc.repeatForever(cc.sequence(cc.moveTo(0.7, I[0], I[1] + 9).easing(cc.easeSineInOut()),
                                                                  cc.moveTo(0.7, I[0], I[1] - 5).easing(cc.easeSineInOut()))));
                    F.item.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(0.9, 12).easing(cc.easeSineInOut()),
                                                                  cc.rotateTo(0.9, -12).easing(cc.easeSineInOut()))));
                })));
            if (F.glow) {
                F.glow.setVisible(true);
                F.glow.setColor(col);
                F.glow.setOpacity(0);
                F.glow.setScale(0.3);
                F.glow.runAction(cc.spawn(cc.fadeTo(0.3, 150), cc.scaleTo(0.3, 0.55)));
                F.glow.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.45, 0.62).easing(cc.easeSineInOut()),
                                                              cc.scaleTo(0.45, 0.5).easing(cc.easeSineInOut()))));
            }
            F.swirl.setVisible(true);
            F.swirl.setColor(col);
            F.swirl.setOpacity(0);
            F.swirl.setScale(0.5);
            F.swirl.runAction(cc.spawn(cc.fadeIn(0.3), cc.scaleTo(0.3, 0.8)));
            F.swirl.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.5, 0.86, 0.7).easing(cc.easeSineInOut()),
                                                           cc.scaleTo(0.5, 0.76, 0.84).easing(cc.easeSineInOut()))));
        } else if (this._genericSt(id)) {
            // nguyên liệu to rơi xuống mặt trạm (xoay nhẹ), đáp thì _stLand; vỉ thịt: chín mặt dưới -> lật -> chín mặt kia.
            // Chỗ + cỡ theo MẶT trạm (_stPlace, anh 15/11 "nấu đồ luôn phải để đồ giữa mặt nồi"): F.at = tâm nguyên liệu
            // (dao / xèo / bột / ding theo đó), F.atOut = tâm thành phẩm, q = ép dọc theo phối cảnh; rơi từ trên MOUTH
            // (đường bay vào trạm dừng ở đó) xuống giữa mặt
            var M0 = this._stMouth(id);
            for (var pc = 0; pc < F.pile.length; pc++) F.pile[pc].removeFromParent(true);
            F.pile = [];
            F.bp = -1;
            F.drop = 0.22;
            F.hitT = 9;
            F.flip = -1;
            F.egg = id === 'griddle' && inp === 'egg' && !!BPArt.frame('ch_egg_raw');
            F.half = id === 'griddle' && outId === 'patty' && !!BPArt.frame('it_patty_h');
            F.chip = BPG.ST_CHIP[inp] && BPArt.frame(BPG.ST_CHIP[inp]) ? BPG.ST_CHIP[inp] : null;
            F.bare = BPG.ST_BARE[inp] && BPArt.frame(BPG.ST_BARE[inp]) ? BPG.ST_BARE[inp] : null;
            F.paper = !!(F.bare && BPG.ST_PAPER[inp] && BPArt.frame('ch_paper'));
            var kw0 = this._stItemK(inp), Pi = this._stPlace(id, F.bare || 'it_' + inp);
            var Po = this._stPlace(id, F.half ? 'it_patty_h' : 'it_' + outId, true), A = [Pi.x, Pi.y];
            F.at = A;
            F.atOut = [Po.x, Po.y];
            F.k0 = F.kItem = Pi.k;
            F.qItem = Pi.q;
            F.kOut = Po.k;
            F.qOut = Po.q;
            if (F.mix && BPG.MIX[id]) F.k0 = F.kItem = Pi.k * BPG.MIX[id].k;      // trạm ghép: vừa lòng máy
            if (F.half) F.out.setSpriteFrame(BPArt.frame('it_patty_h'));    // lớp trên trước khi lật = mặt dưới nửa chín
            F.out.setScale(F.kOut, F.kOut * F.qOut);
            F.out.setPosition(Po.x, Po.y);
            if (F.bare) {
                // bóc gói NGAY đầu cú rơi (anh 14/11 "thịt bò lúc đầu vẫn lệch khỏi chảo": hình gói có miếng thịt nằm góc
                // trên, giấy góc dưới -> đáp xuống trông như lơ lửng lệch tâm vỉ tới lúc chạm mới bóc): giấy văng ra từ
                // chỗ mảnh bay tới, miếng trần rơi trúng giữa mặt trạm
                var sd0 = Math.random() < 0.5 ? -1 : 1;
                F.item.setSpriteFrame(BPArt.frame(F.bare));
                if (F.paper) BPFx.shot(n, 'ch_paper', M0[0], M0[1] + BPG.ST_DROP - 6, { dx: sd0 * 140, dy: -40, h: 40,
                                                                                      t: 0.5, k0: kw0, k1: kw0 * 0.8,
                                                                                      rot: sd0 * 170, z: 1, fade: 0.5 });
                F.bare = null;                            // _stLand khỏi bóc lần nữa
            }
            F.item.setScale(F.kItem, F.kItem * F.qItem);
            F.item.setRotation(-18);
            F.item.setPosition(M0[0], M0[1] + BPG.ST_DROP);
            var jc = BPG.JUICE[inp];
            F.juice = jc ? cc.color(jc[0], jc[1], jc[2]) : col;
            F.item.runAction(cc.sequence(cc.spawn(cc.moveTo(0.22, A[0], A[1]).easing(cc.easeSineIn()), cc.rotateTo(0.22, 0)),
                                         cc.callFunc(function () { self._stLand(n, false); })));
            if (F.heat) {
                F.heat.stopAllActions();
                F.heat.setVisible(true);
                F.heat.setOpacity(0);
                F.heat.setScale(0.5);
                F.heat.runAction(cc.spawn(cc.fadeTo(0.4, 170), cc.scaleTo(0.4, 0.95)));
            }
            if (F.knife) {
                F.knife.setVisible(true);
                F.ph = 0; F.cyc = 0; F.wait = 0.3;
                this._knifePose(n, 0);
            }
        } else if (id === 'filler') {
            var pad = F.pad, red = this._tintOf(F.io ? F.io[1] : 'redpot');
            F.item.setScale(F.kb);
            F.item.setPosition(pad[0], pad[1] + 70);
            F.item.setOpacity(0);
            F.item.runAction(cc.spawn(cc.fadeIn(0.15), cc.moveTo(0.28, pad[0], pad[1]).easing(cc.easeBackOut())));
            F.fill.setVisible(true);
            F.fill.setPercentage(0);
            F.stream.setVisible(true);
            F.stream.setColor(red);
            F.stream.setScale(1, 0.05);
            F.jugH = BPArt.size('it_' + (F.io ? F.io[0] : 'bottle')).h * F.kb;
            var topY = pad[1] + F.jugH * 0.92;
            F.topY = topY;
            F.stream.runAction(cc.sequence(cc.delayTime(0.25), cc.scaleTo(0.18, 1, Math.max(0.2, (F.noz[1] - topY) / Math.max(1, BPArt.size('sx_stream').h)))));
            if (F.foam) { F.foam.stopAllActions(); F.foam.setVisible(false); }
            if (F.gear) {
                F.gear.setVisible(true);
                F.gear.stopAllActions();
                F.gear.runAction(cc.repeatForever(cc.rotateBy(1.2, 360)));
            }
        }
        return true;
    },

    /** Chảo chiên: miếng rơi tõm vào dầu (vương miện dầu + giọt bắn + bọt), nổi dập dềnh trong vòng bọt. */
    _fryStart: function (n, inp, outId) {
        var F = n._F, Y = BPG.FRYER, X = F.at, self = this;
        var FL = F.flats && F.flats[inp] ? BPG.FRYFLAT[inp] : null;
        F.flat = FL;
        F.fl3 = FL ? F.flats[inp] : null;
        if (F.flats) for (var fk in F.flats) for (var fq = 0; fq < 3; fq++) { F.flats[fk][fq].stopAllActions(); F.flats[fk][fq].setVisible(false); }
        F.kc = this._stItemK(inp) * BPG.FRY_K;
        F.ko = this._stItemK(outId) * BPG.FRY_K;
        F.ih = BPArt.size('it_' + inp).h * F.kc;
        F.iw = BPArt.size('it_' + inp).w * F.kc;
        F.fy = X[1] + F.ih * (0.5 - Y.sink);           // tâm miếng lúc nổi: đáy ngập sink x cao miếng dưới tâm mặt dầu
        F.lifted = false;
        F.col = cc.color(BPG.OIL[0], BPG.OIL[1], BPG.OIL[2]);
        F.item.setScale(F.kc);
        F.out.setScale(F.ko);
        F.item.setPosition(X[0], X[1] + BPG.ST_DROP);
        F.item.setRotation(-20);
        F.liquid.stopAllActions();
        F.liquid.setVisible(true);
        F.liquid.setOpacity(255);
        F.liquid.setScale(F.liquid._sx0, F.liquid._sy0);
        if (F.oilFoam) {
            F.oilFoam.stopAllActions(); F.oilFoam.setVisible(false);
            F.oilFoamF.stopAllActions(); F.oilFoamF.setVisible(false);
        }
        if (F.basket) { F.basket.stopAllActions(); F.basket.setVisible(false); F.basketF.stopAllActions(); F.basketF.setVisible(false); }
        F.item.runAction(cc.sequence(cc.spawn(cc.moveTo(0.28, X[0], F.fy).easing(cc.easeSineIn()), cc.rotateTo(0.28, 0)),
            cc.callFunc(function () {
                if (FL) { self._fryFlatLand(n, F, FL); return; }
                BPFx.shot(n, 'fx_crown', X[0], F.fy - F.ih * 0.3, { dy: 10, k0: 0.4, k1: 0.95, t: 0.42, z: 5, fade: 0.35 });
                BPFx.spray(n, X[0], X[1] + 8, ['fx_drop', 'fx_drop', 'fx_drops'], 6, { r: 105, h: 80, fall: 10, t: 0.5,
                                                                                     k0: 0.42, spin: 0, z: 6 });
                BPFx.burst(n, X[0], X[1] + 4, 'fx_oilb', 6, { r: 60, flat: 0.32, up: 8, t: 0.35, k0: 0.18, k1: 0.42, z: 5,
                                                              fade: 0.6 });
                if (F.oilFoam) {
                    // vòng ôm chân miếng, dẹt như mặt dầu: lọt trong miệng chảo
                    var fkx = F.iw * Y.foamW / BPArt.size('sx_foam').w, fky = Y.oh * Y.foamH / BPArt.size('sx_foam').h;
                    var halves = [F.oilFoam, F.oilFoamF];
                    for (var hf = 0; hf < 2; hf++) {
                        halves[hf].setVisible(true);
                        halves[hf].setOpacity(0);
                        halves[hf].setScale(fkx * 0.6, fky * 0.6);
                        halves[hf].runAction(cc.spawn(cc.fadeTo(0.15, Y.foamOp),
                                                      cc.scaleTo(0.25, fkx, fky).easing(cc.easeBackOut())));
                    }
                    F.oilFoam._k = [fkx, fky];
                    self._foamAt(F, X[0], 0);
                }
                F.float = true;
            })));
        F.float = false;
    },

    /**
     * Bánh nằm bẹt (BPG.FRYFLAT): icon bột (dựng) vừa chạm dầu -> tắt nhanh, bột NẰM BẸT nổi trong dầu hiện ngay chỗ đó (bẹt
     * xuống rồi nảy nhẹ) dưới vương miện dầu bắn; giọt dầu văng nhỏ (to thì đè kín mặt bánh). Từ đây miếng = lớp bẹt: kích
     * thước rổ / giọt / hơi theo thân bánh bẹt.
     */
    _fryFlatLand: function (n, F, FL) {
        var T = F.fl3, X = F.at;
        F.out.stopAllActions();
        F.out.setVisible(false);                             // thành phẩm icon (dựng) không dùng: vàng dần = lớp bẹt
        F.item.runAction(cc.sequence(cc.fadeOut(0.08), cc.callFunc(function () { F.item.setVisible(false); })));
        T[0].setPosition(FL.raw[1], FL.raw[2]);
        T[0].setOpacity(0);
        T[0].setScale(1.04, 0.8);
        T[0].setVisible(true);
        T[0].runAction(cc.spawn(cc.fadeIn(0.08), cc.scaleTo(0.3, 1, 1).easing(cc.easeBackOut())));
        T[1].setPosition(FL.fry[1], FL.fry[2]);
        T[1].setOpacity(0);
        T[1].setScale(1);
        T[1].setVisible(true);
        F.iw = FL.w;
        F.ih = FL.h;
        F.fy = FL.raw[2];
        BPFx.shot(n, 'fx_crown', X[0], FL.raw[2] + 2, { dy: 8, k0: 0.45, k1: 0.95, t: 0.4, z: 5, fade: 0.35 });
        BPFx.spray(n, X[0], FL.raw[2] + 6, ['fx_drop', 'fx_drops'], 5, { r: 80, h: 56, fall: 8, t: 0.45, k0: 0.2, spin: 0, z: 6 });
        BPFx.burst(n, X[0], FL.raw[2], 'fx_oilb', 5, { r: 52, flat: 0.3, up: 4, t: 0.35, k0: 0.16, k1: 0.34, z: 5, fade: 0.6 });
        F.float = true;
    },

    /** Hai nửa vòng bọt dầu chung một tâm (ngay trên tâm mặt dầu, theo miếng dập dềnh dy). */
    _foamAt: function (F, x, dy) {
        var y = F.at[1] + BPG.FRYER.foamUp + dy;
        F.oilFoam.setPosition(x, y);
        F.oilFoamF.setPosition(x, y);
    },

    /** Mỗi khung chảo chiên: miếng dập dềnh + rung như đang sôi, vàng dần; dầu lăn tăn; gần xong rổ vớt lên. */
    _fryTick: function (n, job, t, dt) {
        var F = n._F, Y = BPG.FRYER, X = F.at, R = BPFx.rnd, el = job.el, FL = F.flat, T = F.fl3;
        this._xfade(F, this._sm((t - 0.2) / 0.6));
        if (FL && F.float && !F.lifted) {                    // bột sống -> bánh vàng ngay tại chỗ (đè dần, lớp dưới tắt sau)
            var fe = this._sm((t - 0.2) / 0.6), sz = 1 + 0.008 * Math.sin(el * 23);
            T[1].setOpacity(Math.round(255 * fe));
            T[0].setOpacity(Math.round(255 * (1 - this._sm((fe - 0.6) / 0.4))));
            if (T[0].getNumberOfRunningActions() === 0) T[0].setScale(sz, 1 / sz);
            T[1].setScale(sz, 1 / sz);
        }
        var sh = 1 + 0.025 * Math.sin(el * 23);
        F.item.setScale(F.kc * sh, F.kc / sh);
        F.out.setScale(F.ko * sh, F.ko / sh);
        // mặt dầu sôi: phập phồng rất nhẹ
        F.liquid.setScale(F.liquid._sx0 * (1 + 0.012 * Math.sin(el * 9)), F.liquid._sy0 * (1 + 0.02 * Math.sin(el * 11 + 1)));
        var lift = 0;
        if (t >= Y.liftT && F.basket && F.float) {
            if (!F.lifted) {                                 // rổ hiện quanh miếng ngay mặt dầu
                F.lifted = true;
                if (FL) {                                    // bánh vàng trong dầu -> bánh vàng rời (trọn đáy) dưới vương miện
                    T[0].setVisible(false);
                    T[1].runAction(cc.sequence(cc.fadeOut(0.12), cc.callFunc(function () { T[1].setVisible(false); })));
                    T[2].setPosition(FL.lift[1], FL.lift[2]);
                    T[2].setOpacity(0);
                    T[2].setScale(1);
                    T[2].setVisible(true);
                    T[2].runAction(cc.fadeIn(0.12));
                    F.fy = FL.lift[2] + FL.bdy;
                }
                var bk = F.iw * Y.basketW / (BPArt.size('sx_basket').w * Y.rimW), bb = [F.basket, F.basketF];
                for (var bq = 0; bq < 2; bq++) {
                    bb[bq].setScale(bk * 0.85);
                    bb[bq].setOpacity(0);
                    bb[bq].setVisible(true);
                    bb[bq].runAction(cc.spawn(cc.fadeIn(0.08), cc.scaleTo(0.12, bk)));
                }
                if (F.oilFoam && !FL) {                      // bánh bẹt: không có vòng bọt rời (bọt vẽ liền lớp bánh)
                    var fk2 = F.oilFoam._k;
                    F.oilFoam.runAction(cc.spawn(cc.fadeOut(0.25), cc.scaleTo(0.25, fk2[0] * 1.25, fk2[1] * 1.25)));
                    F.oilFoamF.runAction(cc.spawn(cc.fadeOut(0.25), cc.scaleTo(0.25, fk2[0] * 1.25, fk2[1] * 1.25)));
                }
                BPFx.shot(n, 'fx_crown', X[0], X[1] + 2, { dy: 6, k0: 0.35, k1: 0.8, t: 0.35, z: 5, fade: 0.35 });
            }
            lift = Y.lift * this._sm((t - Y.liftT) / Math.max(0.01, 1 - Y.liftT - 0.04));
        }
        var bob = F.lifted ? 0 : Y.bob * Math.sin(el * 3.4) * (FL ? 0.24 : 1), x = X[0] + (F.lifted ? 0 : (FL ? 0.8 : 3) * Math.sin(el * 2.1));
        if (F.float && FL) {                                 // bánh bẹt: dập dềnh rất nhẹ theo mặt dầu; lên rổ thì theo rổ
            var fdx = x - X[0];
            if (!F.lifted) {
                T[0].setPosition(FL.raw[1] + fdx, FL.raw[2] + bob);
                T[1].setPosition(FL.fry[1] + fdx, FL.fry[2] + bob);
            }
            T[2].setPosition(FL.lift[1] + fdx, FL.lift[2] + lift);
            if (F.basket && F.lifted) {
                var brf = 3 * Math.sin(el * 30) * (lift > 4 ? 1 : 0);
                F.basket.setPosition(x, F.fy + lift);
                F.basket.setRotation(brf);
                F.basketF.setPosition(F.basket.getPosition());
                F.basketF.setRotation(brf);
                T[2].setRotation(brf);
            }
        } else if (F.float) {
            var y = F.fy + bob + lift;
            F.item.setPosition(x, y); F.out.setPosition(x, y);
            F.item.setRotation(F.lifted ? 0 : 4 * Math.sin(el * 2.7)); F.out.setRotation(F.item.getRotation());
            if (F.oilFoam && !F.lifted) this._foamAt(F, x, bob * 0.4);
            if (F.basket && F.lifted) {
                var brr = 3 * Math.sin(el * 30) * (lift > 4 ? 1 : 0);          // lắc rổ cho ráo dầu
                F.basket.setPosition(x, F.fy - F.ih * Y.basketDy + lift);
                F.basket.setRotation(brr);
                F.basketF.setPosition(F.basket.getPosition());
                F.basketF.setRotation(brr);
            }
        } else F.out.setPosition(F.item.getPosition());
        if (F.fxT <= 0) {
            F.fxT = F.lifted ? 0.1 : 0.07 + Math.random() * 0.06;      // thưa hơn 14/11: bớt node + action sinh mỗi giây (máy yếu)
            if (F.lifted) {                                  // dầu nhỏ giọt từ đáy rổ về chảo
                var by = F.fy - F.ih * 0.5 + lift;
                BPFx.shot(n, 'fx_drop', x + R(-F.iw * 0.35, F.iw * 0.35), by, { dx: R(-4, 4), dy: -(lift + 10), t: 0.3, k0: 0.3,
                                                                               k1: 0.22, z: 3, fade: 0.2 });
            } else {
                var ox = X[0] + R(-Y.ow * 0.42, Y.ow * 0.42), oy = X[1] + R(-Y.oh * 0.3, Y.oh * 0.3);
                BPFx.shot(n, Math.random() < 0.35 ? 'fx_oilbs' : 'fx_oilb', ox, oy,
                          { dy: R(3, 9), k0: R(0.22, 0.36), k1: R(0.55, 0.8), t: R(0.2, 0.32), z: 3, fade: 0.5 });
                if (Math.random() < 0.28) {                  // tí tách: giọt dầu bắn vồng từ quanh miếng
                    if (FL) {                                // bánh bẹt: giọt nhỏ bắn từ MÉP bánh ra ngoài, không đè mặt bánh
                        var sd = Math.random() < 0.5 ? -1 : 1;
                        BPFx.shot(n, Math.random() < 0.5 ? 'fx_drop' : 'fx_drops', x + sd * F.iw * R(0.42, 0.52), F.fy + R(-4, 2),
                                  { dx: sd * R(14, 34), dy: R(-8, -2), h: R(16, 30), t: R(0.28, 0.38), k0: R(0.14, 0.2), z: 6, fade: 0.7 });
                    } else
                    BPFx.shot(n, Math.random() < 0.5 ? 'fx_drop' : 'fx_drops', x + R(-F.iw * 0.5, F.iw * 0.5), F.fy - F.ih * 0.3,
                              { dx: R(-50, 50), dy: R(-6, 6), h: R(34, 66), t: R(0.34, 0.48), k0: R(0.26, 0.38), z: 6, fade: 0.7 });
                }
            }
        }
        if (F.wT <= 0) {
            F.wT = 0.3 + Math.random() * 0.25;
            BPFx.shot(n, 'fx_wisp', x + R(-F.iw * 0.4, F.iw * 0.4), F.fy + F.ih * 0.35 + lift,
                      { dx: R(-14, 14), dy: R(80, 115), k0: 0.42, k1: 0.9, t: 1.0, op: 175, z: 6, fade: 0.35 });
        }
    },

    /**
     * Nguyên liệu vừa đáp xuống mặt trạm (again: thịt vừa lật xong rơi lại): vỉ = xèo (giọt mỡ văng + hơi bốc; trứng
     * đập: vỏ bay, lòng trứng loang), bát bột = mây bột phụt + bụi, thớt = cộp + vụn nhỏ. Nguyên liệu bẹp nhẹ (hitT).
     */
    _stLand: function (n, again) {
        var F = n._F, A = F.at, id = n._id, x = A[0], y = A[1], i;
        F.hitT = 0;
        F.drop = 0;
        if (!again && F.bare) {                          // bóc gói: hình trần, giấy văng ra một bên rồi mờ
            var kw = F.kItem, sd = Math.random() < 0.5 ? -1 : 1, Pb = this._stPlace(id, F.bare);
            F.item.setSpriteFrame(BPArt.frame(F.bare));
            F.kItem = Pb.k;
            F.qItem = Pb.q;
            if (F.paper) BPFx.shot(n, 'ch_paper', x, y - 6, { dx: sd * 130, dy: -18, h: 50, t: 0.5, k0: kw, k1: kw * 0.8,
                                                              rot: sd * 170, z: 1, fade: 0.5 });
        }
        if (id === 'griddle') {
            if (F.egg && !again) {
                // trứng nguyên (đứng, chân giữa mặt) đập ra: lòng trứng loang nằm dẹt giữa mặt vỉ
                var Pe = this._stPlace('griddle', 'ch_egg_raw');
                F.item.setSpriteFrame(BPArt.frame('ch_egg_raw'));
                F.kItem = Pe.k * 0.88;
                F.qItem = Pe.q;
                F.at = A = [Pe.x, Pe.y];
                x = A[0]; y = A[1];
                F.item.setPosition(x, y);
                BPFx.shot(n, 'ch_shell', x, y + 30, { dx: -86, dy: -24, h: 86, t: 0.55, k0: 0.55, k1: 0.5, rot: -240, z: 6,
                                                      fade: 0.6 });
            }
            BPFx.spray(n, x, y + 4, ['fx_drop', 'fx_drops', 'fx_drop'], again ? 4 : 6, { r: 100, h: 66, fall: 18, t: 0.5,
                                                                                        k0: 0.42, spin: 0, z: 6 });
            for (i = 0; i < 2; i++) {
                BPFx.shot(n, 'fx_wisp', x + (i ? 36 : -36), y + 26, { dx: i ? 18 : -18, dy: 105, k0: 0.5, k1: 0.95, t: 0.9,
                                                                    op: 200, z: 6, fade: 0.4 });
            }
        } else if (id === 'coat') {
            BPFx.shot(n, 'fx_flour', x, y + 8, { dy: 36, k0: 0.35, k1: 1.05, t: 0.7, op: 245, z: 6, fade: 0.35 });
            for (i = 0; i < 2; i++) {
                BPFx.shot(n, 'fx_flour_s', x + (i ? 52 : -52), y, { dx: i ? 42 : -42, dy: 30, k0: 0.4, k1: 0.85, t: 0.55,
                                                                   op: 230, z: 6, fade: 0.4 });
            }
            BPFx.spray(n, x, y + 22, 'fx_dust', 2, { r: 60, h: 50, fall: 30, t: 0.6, k0: 0.45, spin: 0, z: 6 });
        } else {
            BPFx.spray(n, x, y - 4, 'sx_crumbs', 3, { r: 50, h: 30, fall: 10, t: 0.3, k0: 0.35, col: F.juice || F.col, z: 6 });
        }
    },

    /**
     * Mỗi khung khi thớt đang thái (như dao gốc cut_*): nhát thường = nhấc lên ngóc mũi rồi chém xuống (nhanh dần), mép
     * lưỡi ngập vào nguyên liệu, nảy nhẹ; cứ KNIFE.spinEvery nhát thì một nhát xoay: dao vút cao xoay tít một vòng (hình
     * dao đổi sang bóng xoay fx_kspin), rồi bổ xuống mạnh. Nhát sau lia sang chỗ khác trên nguyên liệu.
     */
    _knifePose: function (n, dt) {
        var F = n._F, K = BPG.KNIFE, A = F.at, self = this;
        function kind() {
            var sp = F.cyc % K.spinEvery === K.spinEvery - 1;
            return sp ? { spin: true, len: K.spinCyc, up: K.spinUp, hit: K.spinHit, lift: K.spinLift }
                      : { spin: false, len: K.cyc, up: K.up, hit: K.hit, lift: K.lift };
        }
        var C = kind();
        if (F.wait > 0) F.wait -= dt;
        else {
            var p0 = F.ph;
            F.ph += dt;
            if (p0 < C.hit && F.ph >= C.hit) self._knifeHit(n, C.spin);
            if (F.ph >= C.len) { F.ph -= C.len; F.cyc++; C = kind(); }
        }
        var u = F.ph, low = A[1] - 2, high = low + C.lift, x = A[0] + K.x0 + K.dx * ((F.cyc % 3) - 1), y, r, blur = false;
        if (F.wait > 0) { y = low + K.lift; r = K.rHigh; }
        else if (u < C.up) {
            var e1 = Math.sin(u / C.up * Math.PI / 2);
            y = low + (high - low) * e1;
            r = K.rLow + (K.rHigh - K.rLow) * e1;
            if (C.spin) { r += 360 * self._sm(u / C.up); blur = u > C.up * 0.15 && u < C.up * 0.9; }
        } else if (u < C.hit) {
            var e2 = (u - C.up) / (C.hit - C.up);
            e2 = e2 * e2 * e2;
            y = high + (low - high) * e2;
            r = K.rHigh + (K.rLow - K.rHigh) * e2;
        } else { y = low + (C.spin ? 6 : 3) * Math.sin(Math.min(1, (u - C.hit) / 0.07) * Math.PI); r = K.rLow; }
        F.knife.setPosition(x, y);
        F.knife.setRotation(r);
        F.knife.setVisible(!blur);
        if (F.kspin) {
            F.kspin.setVisible(blur);
            if (blur) {
                F.kspin.setPosition(x + 30, y + 40);
                F.kspin.setRotation(-u * 1400);
            }
        }
    },

    /** Một nhát dao: vệt chém loé, nước rau / quả bắn cùng màu, một mảnh thái văng ra nằm lại cạnh nguyên liệu (đống
     *  mảnh lớn dần, tối đa 5; xong thì gom lại thành thành phẩm). */
    _knifeHit: function (n, big) {
        var F = n._F, A = F.at, x = F.knife.getPositionX();
        F.hitT = 0;
        // vệt chém lưỡi liềm theo đường dao bổ xuống (kit7g fx_kslash; thiếu thì vệt cũ)
        var sl = BPArt.frame('fx_kslash') ? 'fx_kslash' : 'fx_slash';
        BPFx.shot(n, sl, x + 6, A[1] + 34, { k0: big ? 0.55 : 0.42, k1: big ? 0.72 : 0.56, t: big ? 0.2 : 0.15, z: 6, op: 240,
                                             r0: 150 + Math.random() * 20, fade: 0.35, glow: true });
        if (big) BPFx.flash(n, x - 10, A[1] + 14, 0.5, 0.25, 6);
        BPFx.spray(n, x, A[1] + 12, 'fx_juice', big ? 5 : 3, { col: F.juice, r: big ? 80 : 60, h: big ? 60 : 46, fall: 26,
                                                              t: 0.42, k0: 0.34, spin: 0, z: 6 });
        if (F.chip && F.pile.length < 5) {
            var i = F.pile.length, side = i % 2 ? 1 : -1;
            var tx = A[0] + side * (64 + 12 * Math.floor(i / 2)) + Math.random() * 8, ty = A[1] - 16 + Math.random() * 12;
            var c = BPArt.sprite(F.chip);
            c.setPosition(x, A[1] + 22);
            c.setScale(0.55);
            c.setRotation(Math.random() * 360);
            n.addChild(c, 1);
            c.runAction(cc.spawn(cc.bezierTo(0.3, [cc.p(x, A[1] + 70), cc.p((x + tx) / 2, A[1] + 78), cc.p(tx, ty)]),
                                 cc.rotateBy(0.3, side * 220), cc.scaleTo(0.3, BPG.CHIP_K)));
            F.pile.push(c);
        }
    },

    /** Một nhát chày: nguyên liệu bẹp rồi nảy, cối giật nhẹ, vụn cùng màu nguyên liệu văng ra hai bên, bụi bột bốc lên. */
    _mortarHit: function (n, soft) {
        var F = n._F, col = F.col;
        if (!F.item.isVisible()) return;
        F.hitT = 0;
        var hx = soft ? F.ix : F.cpx, hy = soft ? F.iy + 8 : F.cpy - BPG.PESTLE.tip;
        var bump = [F.body, F.front];
        for (var b = 0; b < bump.length; b++) {
            if (!bump[b]) continue;
            bump[b].stopActionByTag(22);
            bump[b].setPosition(bump[b]._x0, bump[b]._y0);
            var bq = cc.sequence(cc.moveTo(0.04, bump[b]._x0, bump[b]._y0 - 3), cc.moveTo(0.1, bump[b]._x0, bump[b]._y0));
            bq.setTag(22);
            bump[b].runAction(bq);
        }
        var nc = soft ? 1 : 2 + (Math.random() < 0.5 ? 1 : 0);
        for (var i = 0; i < nc; i++) {
            var side = (i % 2 ? 1 : -1) * (0.6 + Math.random() * 0.4);
            this._puff(n, 'sx_crumbs', hx + side * 12, hy,
                       { col: col, k0: 0.3 + Math.random() * 0.12, k1: 0.5, dx: side * (40 + Math.random() * 30),
                         dy: 34 + Math.random() * 26, t: 0.42, z: 5, rot: Math.random() * 360 });
        }
        var dust = cc.color(Math.round(col.r * 0.5 + 120), Math.round(col.g * 0.5 + 120), Math.round(col.b * 0.5 + 120));
        this._puff(n, 'sx_steam', hx, hy + 6, { col: dust, k0: 0.3, k1: 0.75, dy: 34, t: 0.55, op: 150, z: 5 });
    },

    /** Mỗi khung khi cối đang giã: đặt chày theo nhịp (BPG.PESTLE), nguyên liệu bẹp / nảy sau nhát trúng, lắc nhẹ khi
     *  nghiền. Chày điều khiển từng khung (không action) để điểm chạm theo cỡ nguyên liệu đang nhỏ dần. */
    _mortarPose: function (n, dt) {
        var F = n._F, P = BPG.PESTLE, k = F.kNow;
        var cx = F.ix + P.cx, cy = F.iy + F.ih * k * 0.5 * P.top + P.tip, cr = P.rot;
        var ux = cx + P.liftX, uy = cy + P.lift, x, y, r, wob = 0;
        function so(t) { return Math.sin(t * Math.PI / 2); }
        function mix(a, b, e) { return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e]; }
        if (F.wait > 0) F.wait -= dt;
        else {
            var p0 = F.ph, grind = F.cyc % 3 === 2, len = grind ? P.grindT : P.poundT;
            F.ph += dt;
            if (!grind && p0 < P.hit && F.ph >= P.hit) { F.cpx = cx; F.cpy = cy; this._mortarHit(n); }
            if (F.ph >= len) { F.ph -= len; F.cyc++; }
        }
        var u = F.ph, C = [cx, cy, cr], U = [ux, uy, P.rotUp], q;
        if (F.cyc % 3 === 2) {
            var w = 2 * Math.PI * u / P.grindT;
            q = [cx + 6 * Math.sin(w), cy - 1 + Math.cos(w), cr + 9 * Math.sin(w)];
            wob = 2 * Math.sin(w);
        } else if (u < 0.18) q = mix(C, U, so(u / 0.18));                                   // nhấc
        else if (u < 0.22) q = [ux, uy + 1.5 * (u - 0.18) / 0.04, P.rotUp];                 // khựng
        else if (u < P.hit) { var e = (u - 0.22) / (P.hit - 0.22); q = mix([ux, uy + 1.5, P.rotUp], C, e * e * e); }  // nện
        else if (u < P.hit + 0.04) q = mix(C, [cx + 1, cy + 4, cr - 1], so((u - P.hit) / 0.04));                      // nảy
        else q = mix([cx + 1, cy + 4, cr - 1], C, 1 - Math.cos(Math.min(1, (u - P.hit - 0.04) / 0.05) * Math.PI / 2));
        x = q[0]; y = q[1]; r = q[2];
        F.cpx = cx; F.cpy = cy;
        F.pestle.setPosition(x, y);
        F.pestle.setRotation(r);
        // nguyên liệu: bẹp 0,05 s rồi nảy về (back-out) sau nhát trúng
        F.hitT += dt;
        var sx = 1, sy = 1, h = F.hitT;
        if (h < 0.05) { sx = 1 + 0.18 * h / 0.05; sy = 1 - 0.26 * h / 0.05; }
        else if (h < 0.19) {
            var b = (h - 0.05) / 0.14 - 1, eb = 1 + 2.2 * b * b * b + 1.2 * b * b;            // back-out
            sx = 1.18 - 0.18 * eb; sy = 0.74 + 0.26 * eb;
        }
        F.item.setScale(k * sx, k * sy);
        if (F.drop > 0) F.drop -= dt;
        else F.item.setPosition(F.ix + wob, F.iy);
    },

    /** Mỗi khung: tiến độ (nguyên liệu chín / thái / tẩm / chiên dần, thuốc dâng) + hạt hiệu ứng theo nhịp. */
    _stTick: function (n, job, dt) {
        var F = n._F, id = n._id, t = Math.min(1, job.el / Math.max(0.01, job.dur)), R = BPFx.rnd;
        if (job._lag) t = Math.max(0, Math.min(1, (job.el - job._lag) / Math.max(0.01, job.dur - job._lag)));   // _holdLand
        if (!F || !F.item || !F.on) return;
        F.t = t;
        F.fxT -= dt;
        F.wT -= dt;
        var X = F.at;
        // thành phẩm hiện dần đè lên nguyên liệu (chín / thái / tẩm bột / chiên vàng): 25 % -> 85 % tiến độ
        var xe = this._sm((t - 0.25) / 0.6);
        if (id === 'cauldron' && n._fry) {
            this._fryTick(n, job, t, dt);
        } else if (id === 'cauldron' && n._oil) {
            // chảo dầu: miếng to nổi lềnh bềnh, vàng dần; dầu sôi lăn tăn liên tục (bọt dầu nổ lách tách quanh miếng),
            // giọt dầu bắn vồng, thỉnh thoảng làn hơi; miếng rung nhẹ như đang sôi
            this._xfade(F, xe);
            var ip = F.item.getPosition(), sh = 1 + 0.03 * Math.sin(job.el * 23);
            F.out.setPosition(ip);
            F.item.setScale(F.kc * sh, F.kc / sh);
            F.out.setScale(F.ko * sh, F.ko / sh);
            if (F.fxT <= 0) {
                F.fxT = 0.08 + Math.random() * 0.06;
                var ox = X[0] + R(-62, 62);
                BPFx.shot(n, Math.random() < 0.3 ? 'fx_oilbs' : 'fx_oilb', ox, X[1] + R(2, 12),
                          { dy: R(4, 12), k0: R(0.25, 0.4), k1: R(0.6, 0.85), t: R(0.22, 0.34), z: 5, fade: 0.5 });
                if (Math.random() < 0.3) {
                    BPFx.shot(n, Math.random() < 0.5 ? 'fx_drop' : 'fx_drops', ox, X[1] + 14,
                              { dx: R(-46, 46), dy: R(-6, 6), h: R(36, 70), t: R(0.36, 0.5), k0: R(0.28, 0.4), z: 6, fade: 0.7 });
                }
            }
            if (F.wT <= 0) {
                F.wT = 0.35 + Math.random() * 0.3;
                BPFx.shot(n, 'fx_wisp', X[0] + R(-40, 40), X[1] + 34, { dx: R(-16, 16), dy: R(80, 120), k0: 0.45, k1: 0.9,
                                                                       t: 1.0, op: 170, z: 6, fade: 0.35 });
            }
        } else if (F.proc) {
            F.proc.set(t * F.proc.sc.len);
            if (F.heat) F.heat.setOpacity(Math.round(150 + 60 * Math.sin(job.el * 5)));
        } else if (this._genericSt(id)) {
            var A2 = F.at, sx = 1, sy = 1, h = F.hitT, by = 0, rr = 0;
            if (h < 0.12) { var q = 1 - h / 0.12; sx = 1 + 0.1 * q; sy = 1 - 0.14 * q; }
            F.hitT += dt;
            if (F.drop > 0) F.drop -= dt;
            else {
                if (id === 'griddle') {
                    var j = 0.03 * Math.sin(job.el * 19); sx *= 1 + j; sy *= 1 - j;
                    if (F.half) this._flipPose(n, t);
                    else this._xfade(F, xe);
                    if (F.heat) F.heat.setOpacity(Math.round(150 + 60 * Math.sin(job.el * 5)));
                } else if (id === 'coat') {
                    // đảo trong bột: lăn qua lại, nảy lên, mỗi lần chạm đáy bột phụt
                    var w = job.el * 7;
                    rr = 16 * Math.sin(w);
                    by = Math.abs(Math.sin(w)) * 16;
                    var ph = Math.floor(w / Math.PI);
                    if (ph !== F.bp) {
                        F.bp = ph;
                        BPFx.shot(n, 'fx_flour_s', A2[0] + R(-30, 30), A2[1] - 4,
                                  { dx: R(-30, 30), dy: R(26, 44), k0: 0.35, k1: 0.75, t: 0.5, op: 220, z: 6, fade: 0.35 });
                    }
                    this._xfade(F, xe);
                } else if (id === 'board') {
                    // thớt: thành phẩm hiện muộn (các nhát dao đầu còn thấy nguyên quả), mảnh thái nằm cạnh
                    this._xfade(F, this._sm((t - 0.55) / 0.35));
                } else if (F.mix) {
                    // trạm ghép (máy pha / máy xay / máy lắc): nguyên liệu chính quay tít trong máy, co giãn theo nhịp,
                    // bọt màu thành phẩm sủi lên; thành phẩm hiện dần nửa sau
                    var wm = job.el * 9, MX = BPG.MIX[id];
                    rr = MX && !MX.spin ? 10 * Math.sin(job.el * 7) : (job.el * 420) % 360;
                    var jm = 0.06 * Math.sin(wm); sx *= 1 + jm; sy *= 1 - jm;
                    by = Math.abs(Math.sin(wm * 0.5)) * 5;
                    this._xfade(F, this._sm((t - 0.45) / 0.45));
                    if (F.out) F.out.setRotation(0);
                } else {
                    // trạm tiệm 2-3 không có kịch bản riêng: nguyên liệu nhún nhẹ, thành phẩm hiện dần
                    var wg = job.el * 6;
                    by = Math.abs(Math.sin(wg)) * 6;
                    this._xfade(F, xe);
                }
                if (id !== 'griddle' || !F.half) {
                    F.item.setRotation(rr); F.out.setRotation(F.mix ? 0 : rr);
                    var Ao = F.atOut || A2;
                    F.item.setPosition(A2[0], A2[1] + by); F.out.setPosition(Ao[0], Ao[1] + by);
                }
            }
            if (!F.half || F.flip < 0 || F.flip >= 1) {
                F.item.setScale(F.kItem * sx, F.kItem * (F.qItem || 1) * sy);
                F.out.setScale(F.kOut * sx, F.kOut * (F.qOut || 1) * sy);
            }
            if (id === 'board' && F.knife) this._knifePose(n, dt * (this.G.speed > 1 ? 1.4 : 1));
            if (F.fxT <= 0 && F.drop <= 0) {
                if (id === 'griddle') {
                    // xèo: mỡ bắn tí tách hai bên, hơi nóng bốc thành làn
                    F.fxT = 0.09 + Math.random() * 0.08;
                    BPFx.shot(n, Math.random() < 0.5 ? 'fx_drop' : 'fx_drops', A2[0] + R(-50, 50), A2[1] + 6,
                              { dx: R(-60, 60), dy: R(-14, 0), h: R(30, 60), t: R(0.32, 0.45), k0: R(0.26, 0.38), z: 6,
                                fade: 0.7 });
                } else if (id === 'coat') {
                    F.fxT = 0.18 + Math.random() * 0.12;
                    BPFx.shot(n, 'fx_dust', A2[0] + R(-40, 40), A2[1] + 18,
                              { dx: R(-20, 20), dy: R(30, 50), k0: 0.3, k1: 0.6, t: 0.6, op: 200, z: 6, fade: 0.4 });
                } else if (F.mix) {
                    // bọt màu thành phẩm sủi quanh nguyên liệu
                    F.fxT = 0.16 + Math.random() * 0.12;
                    BPFx.shot(n, Math.random() < 0.5 ? 'fx_bubble' : 'fx_drop', A2[0] + R(-36, 36), A2[1] - 10,
                              { dx: R(-10, 10), dy: R(40, 70), k0: 0.5, k1: 1.0, t: 0.5, op: 220, z: 6, fade: 0.4, col: F.mixCol });
                } else F.fxT = 9;
            }
            if (id === 'griddle' && F.wT <= 0) {
                F.wT = 0.28 + Math.random() * 0.25;
                BPFx.shot(n, 'fx_wisp', A2[0] + R(-46, 46), A2[1] + 30, { dx: R(-18, 18), dy: R(90, 130), k0: 0.45,
                                                                         k1: 0.95, t: R(0.9, 1.2), op: 190, z: 6, fade: 0.35 });
            }
        } else if (id === 'cauldron') {
            F.item.setOpacity(Math.round(255 * (1 - 0.35 * t)));
            F.item.setScale(0.55 * (1 - 0.3 * t));
            if (F.fxT <= 0) {
                F.fxT = 0.12 + Math.random() * 0.12;
                var bx = X[0] + (Math.random() - 0.5) * 90, lc = F.col;
                this._puff(n, 'fx_bubble', bx, X[1] + 4, { col: cc.color(Math.min(255, lc.r + 50), Math.min(255, lc.g + 50), Math.min(255, lc.b + 50)),
                                                         k0: 0.6, k1: 1.5, dy: 34 + Math.random() * 40, t: 0.6, z: 5 });
                if (Math.random() < 0.18) this._puff(n, 'sx_steam', X[0] + (Math.random() - 0.5) * 50, X[1] + 30,
                                                      { col: cc.color(240, 235, 250), k0: 0.3, k1: 0.9, dy: 70, t: 1.0, op: 170, z: 5 });
            }
        } else if (id === 'mortar') {
            F.kNow = F.k0 * (1 - 0.6 * t);
            F.powder.setScale(0.25 + 0.65 * t);
            this._mortarPose(n, dt * (this.G.speed > 1 ? 1.4 : 1));
        } else if (id === 'infuser') {
            if (F.fxT <= 0) {
                F.fxT = 0.16 + Math.random() * 0.14;
                var a = Math.random() * Math.PI * 2;
                this._puff(n, 'fx_spark', X[0] + Math.cos(a) * 52, X[1] + Math.sin(a) * 34,
                           { col: cc.color(255, 255, 255), k0: 0.15, k1: 0.5, dy: 12, t: 0.5, z: 5 });
            }
            if (F.dome) F.dome.setOpacity(Math.round(205 + 40 * Math.sin(job.el * 6)));
        } else if (id === 'filler') {
            F.fill.setPercentage(Math.min(100, 100 * t));
            // dòng rót đập mặt nước trong bình: bắn tung toé + bọt ga sủi lên; gần đầy thì bọt trào miệng bình
            var lvl = F.pad[1] + F.jugH * (0.12 + 0.78 * t);
            if (F.fxT <= 0 && t > 0.06) {
                F.fxT = 0.07 + Math.random() * 0.06;
                if (Math.random() < 0.55) {
                    BPFx.shot(n, 'ch_soda', F.noz[0] + R(-4, 4), Math.min(lvl, F.topY) + 4,
                              { dx: R(-30, 30), dy: R(-6, 4), h: R(16, 34), t: 0.3, k0: R(0.22, 0.32), k1: 0.15, z: 5,
                                fade: 0.5 });
                }
                BPFx.shot(n, 'fx_fizz', F.pad[0] + R(-24, 24), F.pad[1] + F.jugH * R(0.15, 0.5),
                          { dy: Math.max(10, lvl - F.pad[1] - F.jugH * 0.3), k0: R(0.25, 0.4), k1: R(0.45, 0.6), t: R(0.45, 0.6),
                            op: 230, z: 4, fade: 0.6 });
            }
            if (F.foam) {
                var fe = this._sm((t - 0.72) / 0.22);
                if (fe > 0) {
                    F.foam.setVisible(true);
                    F.foam.setOpacity(Math.round(255 * fe));
                    var fk = F.kb * 1.05 * (0.6 + 0.4 * fe) * (1 + 0.04 * Math.sin(job.el * 12));
                    F.foam.setScale(fk);
                    F.foam.setPosition(F.pad[0], F.topY - 6 + 8 * fe);
                }
            }
        }
    },

    /**
     * Vỉ: miếng thịt lật (anh 13/11 tối "nướng thịt giả"): 0..t0 mặt trên còn sống, mép xém dần (lớp it_patty_h hiện tới
     * FLIP.half đè lên miếng sống); t0..t1 hất lật: miếng nảy cao FLIP.h, dẹt theo |cos| (như xoay quanh trục ngang), qua
     * đỉnh thì đổi hình sang mặt dưới đã xém; đáp xuống xèo lại (_stLand); t1..95 % mặt đó vàng dần thành patty.
     */
    _flipPose: function (n, t) {
        var F = n._F, A = F.at, P = BPG.FLIP, self = this;
        function swap() {
            F.flip = 0.5;
            var Ph = self._stPlace('griddle', 'it_patty_h'), Pp = self._stPlace('griddle', 'it_' + F.outId);
            F.item.setSpriteFrame(BPArt.frame('it_patty_h'));
            F.kItem = Ph.k;
            F.qItem = Ph.q;
            F.item.setOpacity(255);
            F.out.setSpriteFrame(BPArt.frame('it_' + F.outId));
            F.kOut = Pp.k;
            F.qOut = Pp.q;
            F.out.setOpacity(0);
        }
        if (t < P.t0) {
            F.item.setOpacity(255);
            F.out.setOpacity(Math.round(255 * P.half * this._sm(t / P.t0)));
            F.item.setPosition(A[0], A[1]); F.out.setPosition(A[0], A[1]);
            F.item.setRotation(0); F.out.setRotation(0);
            return;
        }
        if (t < P.t1) {
            var u = (t - P.t0) / (P.t1 - P.t0), y = A[1] + P.h * 4 * u * (1 - u), c = Math.max(0.12, Math.abs(Math.cos(u * Math.PI)));
            var r = -14 * Math.sin(u * Math.PI * 2);
            if (F.flip < 0) {                                   // bắt đầu hất: giọt mỡ văng theo
                F.flip = 0;
                F.out.setOpacity(Math.round(255 * P.half));
                BPFx.spray(n, A[0], A[1] + 6, ['fx_drop', 'fx_drops'], 4, { r: 70, h: 50, fall: 10, t: 0.4, k0: 0.35,
                                                                            spin: 0, z: 6 });
            }
            if (u >= 0.5 && F.flip < 0.5) swap();
            F.item.setPosition(A[0], y); F.out.setPosition(A[0], y);
            F.item.setRotation(r); F.out.setRotation(r);
            F.item.setScale(F.kItem, F.kItem * (F.qItem || 1) * c);
            F.out.setScale(F.kOut, F.kOut * (F.qOut || 1) * c);
            return;
        }
        if (F.flip < 1) {
            if (F.flip < 0.5) swap();                           // khung giật nhảy qua cả lúc lật
            F.flip = 1;
            F.item.setPosition(A[0], A[1]); F.out.setPosition(A[0], A[1]);
            F.item.setRotation(0); F.out.setRotation(0);
            this._stLand(n, true);
        }
        this._xfade(F, this._sm((t - P.t1) / (0.95 - P.t1)));
    },

    /** Thành phẩm (out, nằm trên) hiện dần; nguyên liệu dưới giữ đặc tới khi lớp trên gần đặc rồi mới tắt — không có
     *  lúc cả hai cùng nửa trong suốt (lộ mặt trạm qua món). */
    _xfade: function (F, e) {
        F.out.setOpacity(Math.round(255 * e));
        F.item.setOpacity(Math.round(255 * (1 - this._sm((e - 0.6) / 0.4))));
    },

    /** Xong: dừng động tác, "ding" (sao + quầng + vòng sóng) ở miệng trạm, đống mảnh thái gom vào, trạm về hình gốc
     *  (thành phẩm do _cook bật lên). */
    _stEnd: function (n, burst) {
        var F = n._F;
        if (!F || !F.on) return;
        F.on = false;
        if (F.proc) { F.proc.stop(); F.proc = null; }
        var X = F.at || [0, 40];
        if (burst) BPFx.ding(n, X[0], X[1] + 10, 1, 7);
        if (F.pile) {
            for (var c = 0; c < F.pile.length; c++) {
                var ch = F.pile[c];
                ch.stopAllActions();
                ch.runAction(cc.sequence(cc.spawn(cc.moveTo(0.16, X[0], X[1]).easing(cc.easeSineIn()), cc.scaleTo(0.16, 0.2),
                                                  cc.fadeOut(0.16)), cc.removeSelf(true)));
            }
            F.pile = [];
        }
        var parts = [F.item, F.out, F.knife, F.kspin, F.liquid, F.ladle, F.body, F.front, F.pestle, F.powder, F.swirl, F.glow,
                     F.dome, F.stream, F.fill, F.heat, F.foam, F.basket, F.basketF, F.oilTop, F.oilFoam, F.oilFoamF];
        if (F.fl3) parts = parts.concat(F.fl3);
        for (var i = 0; i < parts.length; i++) {
            if (!parts[i]) continue;
            parts[i].stopAllActions();
            parts[i].setVisible(false);
            if (parts[i]._x0 !== undefined) parts[i].setPosition(parts[i]._x0, parts[i]._y0);   // dừng giữa nhát giật
        }
        if (F.gear) { F.gear.stopAllActions(); F.gear.setVisible(false); }
        n._sp.setVisible(true);
    },

    /* ── máy đánh kem + máy xay tiệm 3 (24/11, BPG.MX): anh "máy đánh kem ở map 3 trông rất kì cục, xoay 1 lúc ra cốc
     * sinh tố nằm trong máy, rất giả". Lớp đè là CON của sprite trạm (hệ toạ độ hình trạm, gốc dưới trái, y lên): máy rung
     * thì mọi lớp rung theo, không lệch vành. Mọi tư thế tính lại mỗi khung từ tiến độ việc + đồng hồ riêng (x2 / dừng giờ /
     * harness chụp giữa chừng đều đúng). Thành phẩm chờ ở trạm = bát / cối ĐẦY (không hiện ly); lúc rời trạm ly bay từ
     * miệng bát / cối (n._cookAt), mặt sữa / sinh tố rút xuống. Đồ tới trạm: hình đầu tiên TRÙNG cuối đường bay (cùng chỗ,
     * cùng cỡ — điều phối 24/11 "không vật bé rồi nhảy to"), rồi mới lật cốc / hũ, rơi vào bát / cối. ─────────────────── */

    /** Trạm có hoạt cảnh riêng _mx* (đủ lớp trong atlas trang tiệm 3). */
    _mxOk: function (id) {
        if (!BPG.MX[id] || !(BPShops.art.mx || {})[id]) return false;
        if (id === 'mixer') return !!(BPArt.frame('mx_body') && BPArt.frame('mx_whisk3') && BPArt.frame('mx_milk_b') &&
                                      BPArt.frame('mx_rim') && BPArt.frame('mx_cup0') && BPArt.frame('mx_foam0') &&
                                      BPArt.frame('mx_stream') && BPArt.frame('mx_splash') && BPArt.frame('mx_bottle_o'));
        return !!(BPArt.frame('bl_straw') && BPArt.frame('bl_surf') && BPArt.frame('mx_yogurt') && BPArt.frame('mx_tub0'));
    },

    _mxBuild: function (n, id) {
        var A = BPShops.art.mx[id], sp = n._sp, M = { id: id, A: A, W: A.wh[0], H: A.wh[1], job: null, u: -1, u0: 0, dr: null,
                                                     sc: null, bw: null, it: [], bub: [] };
        n._mx = M;
        function part(fr, z, par) { var s = BPArt.sprite(fr); s.setVisible(false); (par || sp).addChild(s, z); s._f = fr; return s; }
        if (id === 'mixer') {
            sp.setSpriteFrame(BPArt.frame('mx_body'));           // thân máy KHÔNG que đánh (que là sprite riêng, hạ / quay)
            M.cb = [part('mx_milk_b', 1), part('mx_milk_b', 1)];  // nửa SAU mặt sữa (sau que đánh): [sữa nhuộm, vân xoáy vị]
            M.shaft = part('mx_shaft', 2);                        // khúc trục kéo dài khi que hạ xuống
            M.shaft.setAnchorPoint(0.5, 1);
            M.whisk = part('mx_whisk0', 2);
            M.whisk.setPosition(A.mx_whisk0[0], A.mx_whisk0[1]);
            M.whisk.setVisible(true);
            M.scoop = part('ov_van', 3);                          // viên kem (không phải cả cốc) trong bát
            M.cf = [part('mx_milk_f', 4), part('mx_milk_f', 4)];  // nửa TRƯỚC mặt sữa: che phần que cắm dưới mặt sữa
            M.froth = part('mx_froth', 5);
            M.rim = part('mx_rim', 6);                            // vành trước bát đè lên sữa / viên kem
            M.rim.setPosition(A.mx_rim[0], A.mx_rim[1]);
            M.rim.setVisible(true);
            // ngoài thân máy (hệ nút trạm): cốc kem lật, chai sữa chờ / chai rót, dòng sữa + vương miện sữa bắn
            M.cup = part('it_van', 6, n);
            M.stream = part('mx_stream', 6, n);
            M.stream.setAnchorPoint(0.5, 1);
            M.splash = part('mx_splash', 7, n);
            M.bottleW = part('it_milk', 7, n);
            M.bottle = part('it_milk', 7, n);
        } else {
            // đồ trong cối DƯỚI lớp sinh tố (z1 < z2): nổi trên xoáy thì phần chìm bị sinh tố che thật, xay xong chìm hẳn
            M.items = [part('it_ice', 1), part('it_ice', 1), part('it_ice', 1)];
            M.tub = part('it_yogurt', 6, n);                      // hũ sữa chua lật đổ trên miệng cối (không vào cối)
            M.liq = {};
            for (var nm in A) {
                if (!A.hasOwnProperty(nm) || nm.indexOf('bl_') !== 0 || !BPArt.frame(nm) || BPG.MX_LID[nm]) continue;
                var pt = new cc.ProgressTimer(BPArt.sprite(nm));  // sinh tố dâng từ đáy cối: lộ dần từ dưới lên
                pt.setType(cc.ProgressTimer.TYPE_BAR);
                pt.setMidpoint(cc.p(0.5, 0));
                pt.setBarChangeRate(cc.p(0, 1));
                pt.setPercentage(0);
                pt.setPosition(A[nm][0], A[nm][1]);
                pt.setVisible(false);
                sp.addChild(pt, 2);
                M.liq[nm.substr(3)] = pt;
            }
            // nắp cối RỜI (24/11: đồ đi xuyên nắp đang đóng): hình trạm = cối MỞ (Codex bl_open), nắp bl_lid đè đúng chỗ (z 0: dưới
            // đồ rơi vào), vành trước miệng cối bl_rimf đè lên đồ / sinh tố (z 7) -> đồ tới: nắp nhấc nghiêng sang trái, đồ rơi QUA
            // miệng cối khuất sau vành trước, nắp đậy lại nảy nhẹ (bp-art/opt24/mix/lid/cut_lid_raw.py)
            if (A.bl_open && A.bl_lid && A.bl_rimf && BPArt.frame('bl_open') && BPArt.frame('bl_lid') && BPArt.frame('bl_rimf')) {
                sp.setSpriteFrame(BPArt.frame('bl_open'));
                M.lid = part('bl_lid', 0);
                var lz = BPArt.size('bl_lid'), LD = BPG.MX.blender.lid;
                M.lid.setAnchorPoint(LD[0], LD[1]);                // bản lề: mép trái đai hồng (phía mỏ rót)
                M.lid._x0 = A.bl_lid[0] + (LD[0] - 0.5) * lz.w; M.lid._y0 = A.bl_lid[1] + (LD[1] - 0.5) * lz.h;
                M.lid.setPosition(M.lid._x0, M.lid._y0);
                M.lid.setVisible(true);
                M.rimf = part('bl_rimf', 7);
                M.rimf.setPosition(A.bl_rimf[0], A.bl_rimf[1]);
                M.rimf.setVisible(true);
                M.lo = 0;
                M.lb = 0;
            }
            M.surfN = new cc.Node();                             // mặt xoáy trên mức nước: nút dẹt, hình tròn xoay bên trong
            M.surfN.setVisible(false);
            sp.addChild(M.surfN, 3);
            M.surf = BPArt.sprite('bl_surf');
            var sz = BPArt.size('bl_surf');
            M.surf.setScale(1, sz.w / Math.max(1, sz.h));         // ảnh elip -> tròn (nút cha ép dẹt lại theo phối cảnh)
            M.surfN.addChild(M.surf, 0);
            // hàng lòng cối (y giảm dần): bỏ hàng vướng mỏ rót trên cùng
            M.rows = [];
            for (var r = 0; r < A.rows.length; r++) if (A.rows[r][0] <= A.top - 4 && A.rows[r][2] - A.rows[r][1] > 20) M.rows.push(A.rows[r]);
        }
    },

    /** Frame thu sẵn (tools/bp_shop2.py mix_small, LANCZOS) của hình `name` khi nằm yên ở cỡ nhỏ. */
    _mxSmall: function (name) {
        if (name === 'it_milk') return 'mx_milk_s';
        if (name === 'mx_bottle_o') return 'mx_bottle_os';
        if (name === 'mx_cork' || name === 'mx_yogurt') return name + '_s';
        if (name.indexOf('ov_') === 0) return 'mx_sc_' + name.substr(3);
        if (name.indexOf('it_') === 0) return 'mx_bi_' + name.substr(3);
        return null;
    },

    /** Hiện hình `big` ở cỡ (kx, ky); thu nhỏ tới cỡ frame thu sẵn thì đổi sang frame đó (cùng hình, cùng cỡ hiện) — điều
     *  phối 24/11 "không mép răng cưa": GL không mipmap, hình thu > 2 lần ra viền chấm chấm. */
    _mxFr: function (s, big, kx, ky) {
        var sm = this._mxSmall(big), bz = BPArt.size(big), f = big, q = 1;
        if (sm && BPArt.frame(sm)) {
            var sz = BPArt.size(sm);
            if (Math.max(kx, ky) * bz.w <= sz.w * 1.06) { f = sm; q = bz.w / Math.max(1, sz.w); }
        }
        if (s._f !== f) { s.setSpriteFrame(BPArt.frame(f)); s._f = f; }
        s.setScale(kx * q, ky * q);
    },

    /** Lòng cối ở độ cao y (hệ hình trạm): [mép trái, mép phải]. */
    _mxRow: function (M, y) {
        var R = M.rows, i;
        if (y >= R[0][0]) return [R[0][1], R[0][2]];
        for (i = 1; i < R.length; i++) {
            if (y >= R[i][0]) {
                var e = (y - R[i][0]) / Math.max(0.01, R[i - 1][0] - R[i][0]);
                return [R[i][1] + (R[i - 1][1] - R[i][1]) * e, R[i][2] + (R[i - 1][2] - R[i][2]) * e];
            }
        }
        return [R[R.length - 1][1], R[R.length - 1][2]];
    },

    /** Cuối đường bay đồ tới trạm (hệ nút trạm): [x, y, cỡ] — hình đầu tiên của trạm đặt đúng đây. */
    _mxDrop: function (n) {
        var m = n._m || this._stMouth(n._id);                    // như _mouth(i, false) + ST_DROP (_endPos)
        return [m[0], m[1] + BPG.ST_DROP];
    },

    /** Ô chờ của trạm (gọi trong _syncHold mỗi khung): true = trạm tự vẽ ô này (kem trong bát / chai chờ / đồ đáy cối). */
    _mxHold: function (n, st, k, id, busy) {
        var M = n._mx, starting = !!(st.jobs.length && st.jobs[0] !== M.job);   // khung việc mới vừa lấy đồ khỏi ô
        if (M.id === 'mixer') {
            if (k === 1) {                                       // chai sữa: tới được cả lúc bát đang làm / đầy chờ
                if (id) { if (!M.bw) M.bw = { t: 0 }; } else if (!starting) M.bw = null;
                return true;
            }
            if (st.jobs.length) return true;                     // bát đang làm / đầy chờ: lõi không nhận kem lúc này
            if (id) { if (!M.sc || M.sc.id !== id || M.sc.used) M.sc = { id: id, t: 0 }; }   // kem tới: lật cốc trên bát
            else if (M.sc && !M.sc.used) M.sc = null;            // trả xuống lưới
            return true;
        }
        if (busy) {                                              // đang xay: món chờ trong bong bóng trên nắp (HOLDQ, lõi chung)
            if (id) M.bub[k] = id; else if (!starting) M.bub[k] = null;
            return false;
        }
        if (id) { if (!M.it[k] || M.it[k].used || M.it[k].id !== id) M.it[k] = this._mxIn(n, k, id, 'drop'); }
        else if (M.it[k] && !M.it[k].used) M.it[k] = null;
        return true;
    },

    /** Mỗi khung (_syncStations): việc đổi -> thành phẩm cũ rời trạm (rút) / việc mới bắt đầu; rồi đặt tư thế. */
    _mxFrame: function (n, st, job, dt) {
        var M = n._mx, P = BPG.MX[M.id], k;
        if (job !== M.job) {
            if (M.job && M.has) M.dr = { t: 0, fl: M.fl };       // ly thành phẩm bay đi: mặt sữa / sinh tố rút xuống
            M.job = job;
            M.has = false;
            if (job) this._mxBegin(n, st, job);
        }
        if (M.dr) { M.dr.t += dt; if (M.dr.t >= P.drain) M.dr = null; }
        if (M.sc) M.sc.t += dt;
        if (M.bw) M.bw.t += dt;
        for (k = 0; k < M.it.length; k++) if (M.it[k]) M.it[k].t += dt;
        var u = -1;
        if (job) {
            u = job.done ? 1 : Math.min(1, job.el / Math.max(0.01, job.dur));
            u = Math.max(0, (u - M.u0) / (1 - M.u0));
            if (job.done) u = 1;
        }
        M.u = u;
        n._cook.setVisible(false);                               // thành phẩm chờ = bát / cối đầy, không hiện ly trong máy
        if (job) n._cookAt = M.cookAt;                           // chỗ ly bắt đầu bay (_mouth from; _syncStations đặt lại lúc xong)
        if (job) { n._sp.stopAllActions(); n._sp.setScale(1); }  // bỏ nhún chung (lớp đè là con sprite trạm: rung bằng dời)
        if (M.id === 'mixer') this._mxMixer(n, job, u);
        else { this._mxBlender(n, st, job, u); this._mxLid(n, st, job, dt); }
    },

    _mxBegin: function (n, st, job) {
        var M = n._mx, P = BPG.MX[M.id], A = M.A, k;
        // việc mới bắt đầu ngay lúc thành phẩm cũ đang rút: lùi mốc việc mới cho rút xong
        M.u0 = M.dr ? Math.min(0.3, (P.drain - M.dr.t) / Math.max(0.01, job.dur)) : 0;
        M.fl = job.out.split('_')[1];                            // shake_van -> van, smoo_straw -> straw
        M.fxT = 0;
        M.pop = false;
        var W2 = M.W / 2, H2 = M.H / 2, oz = BPArt.size('it_' + job.out), oh = oz.h * this._stKf('it_' + job.out) * P.flyK;
        if (M.id === 'mixer') {
            var bw = A.bowl;
            M.cookAt = [bw[0] - W2, bw[1] - H2 + oh / 2 - 3];    // ly sữa lắc mọc từ miệng bát (đáy ly ở mặt sữa) rồi bay
            if (!M.sc || M.sc.id !== job.in || M.sc.used) M.sc = { id: job.in, t: 0 };   // kem tới sau cùng: lật cốc ngay
            M.sc.used = true;
            // chai sữa: đang chờ (ô chờ / còn đang bay về ô chờ) -> nhấc từ đúng chỗ đó; vừa tới (tới sau cùng) -> từ cuối đường bay
            var d = this._mxDrop(n);
            M.b0 = M.bw ? this._mxWaitPose(n, M.bw.t).concat([false]) : [d[0], d[1], this._stKf('it_milk'), true];
            M.bw = null;
            M.bottle.setSpriteFrame(BPArt.frame('it_milk'));
            M.bottle._f = 'it_milk';
            return;
        }
        M.cookAt = [P.spout[0] - W2, P.spout[1] - oh / 2 - H2];   // ly sinh tố hứng dưới mỏ rót cối rồi bay
        for (k = 0; k < 3; k++) {
            var id = job.ins[k], S = M.it[k];
            if (!id) { M.it[k] = null; continue; }
            if (!S || S.used || S.id !== id) S = M.it[k] = this._mxIn(n, k, id, M.bub[k] === id ? 'bub' : 'drop');
            S.used = true;
        }
        M.bub = [];
    },

    /** Máy đánh kem: chai sữa chờ — bay từ cuối đường bay về ô chờ (BPShops.art.mixat) trong 0,3 s: [x, y, cỡ] hệ nút. */
    _mxWaitPose: function (n, t) {
        var MA = BPG.MIXAT.mixer || (BPShops.art.mixat || {}).mixer || [], ha = MA[1] || [26, -50, 0.4];
        var d = this._mxDrop(n), k0 = this._stKf('it_milk'), k1 = k0 * (ha[2] || BPG.MX.mixer.bottle), e = Math.min(1, t / 0.3);
        if (e >= 1) return [ha[0], ha[1], k1];
        var es = this._sm(e);
        return [d[0] + (ha[0] - d[0]) * es, d[1] + (ha[1] - d[1]) * es + 18 * Math.sin(e * Math.PI), k0 + (k1 - k0) * es];
    },

    /** Máy xay: món k vừa tới -> trạng thái (bắt đầu ở cuối đường bay trên nắp / ở bong bóng chờ, cùng chỗ cùng cỡ). */
    _mxIn: function (n, k, id, from) {
        var M = n._mx, W2 = M.W / 2, H2 = M.H / 2, P = BPG.MX.blender, s0;
        if (from === 'bub' && BPG.HOLDQ.blender) {
            var Q = BPG.HOLDQ.blender, qz = BPArt.size('it_' + id);
            s0 = [Q.x + (k - 1) * Q.dx + W2, Q.y + Q.iy + H2, Q.ik / Math.max(1, qz.w, qz.h)];
        } else {
            var d = this._mxDrop(n);
            s0 = [d[0] + W2, d[1] + H2, this._stKf('it_' + id) * (P.holdF[id] ? 1 : P.inK)];   // = cuối đường bay (_syncFlights)
        }
        return { id: id, fn: P.holdF[id] || 'it_' + id, t: 0, s0: s0, tub: !!P.holdF[id], used: false };
    },

    /** Nắp cối: mở khi có món đang BAY tới (st.arr) / đang rơi vào cối (hũ sữa chua: suốt lúc lật đổ), còn lại đậy; mở = lật
     *  ngửa quanh bản lề mép trái (dính cối, không lơ lửng), lộ miệng cối; đậy xuống thì bẹp nảy nhẹ. */
    _mxLid: function (n, st, job, dt) {
        var M = n._mx, P = BPG.MX.blender, L = M.lid;
        if (!L) return;
        var live = !!job && !job.done, op = false, k;
        for (k = 0; st && st.arr && k < st.arr.length; k++) if (st.arr[k] > 0) op = true;
        for (k = 0; k < M.it.length; k++) {
            var S = M.it[k];
            if (S && (!S.used || live) && S.t < (S.tub ? P.tubT : 0) + P.fall + 0.04) op = true;
        }
        var lo0 = M.lo;
        M.lo = op ? Math.min(1, M.lo + dt / P.lidO) : Math.max(0, M.lo - dt / P.lidC);
        if (lo0 > 0 && M.lo === 0) M.lb = 0.2;                   // vừa đậy: bẹp nảy
        var e = this._sm(M.lo), D = P.lid, sq = 1;
        if (M.lb > 0) { M.lb = Math.max(0, M.lb - dt); sq = 1 - 0.07 * Math.sin(Math.PI * (1 - M.lb / 0.2)) * (M.lb / 0.2 + 0.3); }
        L.setPosition(L._x0, L._y0 + D[3] * e);
        L.setRotation(D[2] * e);
        L.setScale(1 + (1 - sq) * 0.5, sq);
    },

    /** Máy xay: chỗ nằm đáy cối của món k (hệ hình trạm): [x, y, cỡ, xoay]. */
    _mxRest: function (n, k, fn) {
        var M = n._mx, A = M.A, P = BPG.MX.blender, kk = this._stKf(fn) * P.item, z = BPArt.size(fn);
        // đáy cối bo tròn: món nằm trên đáy phẳng (bot + 8), lệch ngang vừa lòng cối ở ngang thân món (không lòi ra ngoài kính)
        var w = z.w * kk, h = z.h * kk, yb = A.bot + 8, row = this._mxRow(M, yb + 6), cx = (row[0] + row[1]) / 2;
        // 2 món nằm đáy (trái / phải, chồng nhẹ), món thứ 3 nằm lên trên giữa
        var x = k === 2 ? cx + 2 : cx + (k === 0 ? -1 : 1) * Math.max(4, Math.min(14, (row[1] - row[0]) / 2 - w / 2 + 2));
        return [x, yb + h / 2 + (k === 2 ? 0.55 * h : 0), kk, k === 0 ? -8 : (k === 1 ? 10 : 0)];
    },

    /** Máy xay: tư thế món k theo trạng thái S (hệ hình trạm) [x, y, cỡ, xoay] hoặc null (sữa chua còn trong hũ). Món thường:
     *  từ s0 rơi xuống đáy cối (nhỏ dần về cỡ trong cối). Sữa chua: hũ lật úp ở s0 (tubT giây), sữa chua rời miệng hũ đúng
     *  chỗ + cỡ phần sữa chua trong hũ rồi rơi; hũ rỗng nhấc lên thu nhỏ biến (vẽ ở _mxTub). */
    _mxArr: function (n, k, S) {
        var P = BPG.MX.blender, R = this._mxRest(n, k, S.fn), t = S.t, T1 = S.tub ? P.tubT : 0, TF = P.fall;
        if (t >= T1 + TF) return R;
        if (t < T1) return null;
        var s0 = S.s0, x0 = s0[0], y0 = s0[1], k0 = s0[2], r0 = 0;
        if (S.tub) {
            var Y = (BPShops.art.mx.free || {}).yog || [0, 30, 80], z = BPArt.size(S.fn);
            var kd = Y[2] * s0[2] / Math.max(1, z.w), hd = z.h * kd;
            x0 = s0[0] - Y[0] * s0[2];                           // hũ úp (xoay 180): sữa chua ở dưới tâm hũ
            y0 = s0[1] - (Y[1] * s0[2] - hd / 2);
            k0 = kd; r0 = 180;
        }
        // món thường: nhỏ ĐỀU theo đường rơi (tới nơi đã lọt miệng cối, không co gấp lúc vừa rời đường bay)
        var e = (t - T1) / TF, eo = 1 - (1 - e) * (1 - e);
        return [x0 + (R[0] - x0) * e, y0 + (R[1] - y0) * e * e, k0 + (R[2] - k0) * (S.tub ? eo : e), r0 + ((S.tub ? 360 : 0) + R[3] - r0) * eo];
    },

    /** Hũ sữa chua lật đổ trên cối (hệ nút trạm): lật úp quanh tâm -> hũ rỗng nhấc lên thu nhỏ biến (không mờ dần). */
    _mxTub: function (n, S) {
        var M = n._mx, P = BPG.MX.blender, b = M.tub, t = S.t, T1 = P.tubT, T2 = T1 + 0.16, W2 = M.W / 2, H2 = M.H / 2;
        if (!S.tub || t >= T2) return false;
        var fr = t < T1 ? 'it_' + S.id : 'mx_tub0', x = S.s0[0] - W2, y = S.s0[1] - H2, k = S.s0[2], r = 180;
        if (b._f !== fr && BPArt.frame(fr)) { b.setSpriteFrame(BPArt.frame(fr)); b._f = fr; }
        if (t < T1) r = 180 * this._sm(t / T1);
        else { var e = (t - T1) / (T2 - T1); y += 14 * e; k *= 1 - e * e; }
        b.setVisible(k > 0.01);
        b.setPosition(x, y);
        b.setRotation(r);
        b.setScale(k);
        return true;
    },

    /** Máy đánh kem: tư thế mọi lớp ở tiến độ u (-1 = rảnh). */
    _mxMixer: function (n, job, u) {
        var M = n._mx, P = BPG.MX.mixer, A = M.A, sp = n._sp, self = this, R = BPFx.rnd, W2 = M.W / 2, H2 = M.H / 2;
        var bw = A.bowl, cx = bw[0], cy = bw[1], ba = bw[2], bb = bw[3], el = job ? job.el : 0, i;
        var live = !!job && !job.done;
        function sm(a, b) { return self._sm((u - a) / (b - a)); }
        // ── nội dung bát (điều phối 24/11 "không ma mờ": không hiện thành phẩm bằng mờ dần cả hình chồng lên) — sữa dâng =
        // mặt sữa nở từ đáy bát ra tới thành (bát nông: mặt rộng dần khi mức dâng); đổi màu = CHÍNH lớp sữa nhuộm dần sang
        // màu vị (kem tan, màu trung bình = màu trung bình hình vị A.col); vân xoáy hình vị chỉ hiện dần lúc que còn quay
        // trên cùng màu (pat); rút = mặt thu về đáy bát
        var s = 0, cm = 0, cm2 = 0, fl = M.fl;
        if (M.dr) {
            s = 1 - this._sm(M.dr.t / P.drain); cm = cm2 = 1; fl = M.dr.fl;
        } else if (job) {
            s = u < P.fill[0] ? 0 : 0.06 + 0.94 * sm(P.fill[0], P.fill[1]);
            cm = sm(P.col[0], P.col[1]);
            cm2 = sm(P.pat[0], P.pat[1]);
        }
        if (job && u >= P.fill[0]) M.has = true;
        var cl = A.col[fl] || [240, 240, 240], mk = A.col.milk || [245, 248, 252];
        var col = cc.color(Math.round(mk[0] + (cl[0] - mk[0]) * cm), Math.round(mk[1] + (cl[1] - mk[1]) * cm),
                           Math.round(mk[2] + (cl[2] - mk[2]) * cm));
        var tint = cc.color(Math.round(255 * Math.min(1, 1 + (cl[0] / mk[0] - 1) * cm)), Math.round(255 * Math.min(1, 1 + (cl[1] / mk[1] - 1) * cm)),
                            Math.round(255 * Math.min(1, 1 + (cl[2] / mk[2] - 1) * cm)));
        var ax = cx, ay = cy - 0.45 * bb, C = A['mx_' + fl] || A.mx_milk;
        var px = ax + (C[0] - ax) * s, py = ay + (C[1] - ay) * s;
        M.land = s > 0.03 ? py : ay;                             // mặt sữa (hoặc đáy bát) — chỗ dòng sữa chạm
        var Ls = [[M.cb[0], M.cf[0], 'mx_milk', cm2 < 1 ? 255 : 0, tint], [M.cb[1], M.cf[1], 'mx_' + fl, Math.round(255 * cm2), null]];
        for (i = 0; i < 2; i++) {
            var on = s > 0.03 && Ls[i][3] > 2 && !!BPArt.frame(Ls[i][2] + '_b');
            for (var h = 0; h < 2; h++) {
                var c = Ls[i][h], fr = Ls[i][2] + (h ? '_f' : '_b');
                c.setVisible(on);
                if (!on) continue;
                if (c._f !== fr) { c.setSpriteFrame(BPArt.frame(fr)); c._f = fr; }
                c.setPosition(px, py);
                c.setScale(s);
                c.setOpacity(Ls[i][3]);
                c.setColor(Ls[i][4] || cc.color(255, 255, 255));
            }
        }
        // ── que đánh: hạ xuống cắm vào sữa (khúc trục kéo dài), quay đổi 4 pha, nhấc lên
        var D = A.tip - (cy - P.dip), d = 0, spin = false;
        if (live) {
            if (u >= P.down[0]) d = D * sm(P.down[0], P.down[1]);
            if (u >= P.up[0]) d = D * (1 - sm(P.up[0], P.up[1]));
            spin = u >= P.down[1] && u < P.up[0];
        }
        var wf = 'mx_whisk' + (spin ? Math.floor(el * P.spinHz) % 4 : 0);
        if (M.whisk._f !== wf && BPArt.frame(wf)) { M.whisk.setSpriteFrame(BPArt.frame(wf)); M.whisk._f = wf; }
        M.whisk.setPosition(A.mx_whisk0[0], A.mx_whisk0[1] - d);
        M.shaft.setVisible(d > 0.2);
        if (d > 0.2) {
            M.shaft.setPosition(A.mx_shaft[0], A.cut + 0.5);
            M.shaft.setScale(1, (d + 1) / Math.max(1, A.shaftH));
        }
        // máy rung nhẹ lúc đánh (dời sprite trạm: mọi lớp con rung theo)
        if (spin) sp.setPosition(0.7 * Math.sin(el * 67), 0.5 * Math.sin(el * 53 + 1));
        else sp.setPosition(0, 0);
        // ── bọt quanh chỗ que cắm vào mặt sữa
        var fa = live ? sm(P.down[1] - 0.03, P.down[1] + 0.01) * (1 - sm(P.up[0], P.up[0] + 0.05)) : 0;
        // bọt: mảng bọt kem dày (Codex, 4 hình cùng khung, đổi hình = bọt cuộn) quanh chỗ que cắm, nở ra / co lại theo fa
        var ff = BPArt.frame('mx_foam0') ? 'mx_foam' + Math.floor(el * 9) % 4 : 'mx_froth';
        M.froth.setVisible(fa > 0.04);
        if (fa > 0.04) {
            if (M.froth._f !== ff) { M.froth.setSpriteFrame(BPArt.frame(ff)); M.froth._f = ff; }
            var fz = BPArt.size(ff), fk = P.foamW * 2 * ba / Math.max(1, fz.w) * (0.35 + 0.65 * fa);
            M.froth.setPosition(A.mx_whisk0[0], cy + 0.5 + 0.12 * fz.h * fk);
            M.froth.setScale(fk);
            M.froth.setColor(cc.color(Math.round((765 + col.r) / 4), Math.round((765 + col.g) / 4), Math.round((765 + col.b) / 4)));
        }
        // ── viên kem: cốc lật trên miệng bát, viên kem rơi vào bát, nằm giữa bát, tan dần khi đánh
        this._mxScoop(n, u, live);
        // ── chai sữa: chờ ở ô chờ / nhấc lên bật nút, nghiêng rót (dòng sữa + vương miện bắn), cất đi
        this._mxBottle(n, u, live, el);
        // ── giọt sữa bắn lúc đánh / rỏ từ que lúc nhấc
        M.fxT -= this._dt || 0.016;
        if (live && spin && M.fxT <= 0) {
            // sữa bắn: vương miện sữa (cùng màu đang khuấy) bật lên ở mép que khuấy rồi lặn (cỡ gần cỡ thật của hình, không đốm)
            M.fxT = 0.12 + Math.random() * 0.08;
            var sd = Math.random() < 0.5 ? -1 : 1, sk = 0.8 + Math.random() * 0.25;
            BPFx.shot(n, 'mx_splash', A.mx_whisk0[0] - W2 + sd * R(10, 20), cy - H2 + R(-2, 2),
                      { dy: 2, t: 0.26, k0: sk * 0.5, k1: sk, col: cc.color(Math.round((255 + 2 * col.r) / 3), Math.round((255 + 2 * col.g) / 3),
                                                                             Math.round((255 + 2 * col.b) / 3)), z: 6, fade: 0.5 });
        }
    },

    /** Viên kem trong bát (ov_<vị>): tới -> cốc kem (cuối đường bay, cùng cỡ) lật úp trên bát, viên kem rời miệng cốc rơi
     *  vào giữa bát (nảy nhẹ), cốc rỗng nhấc lên thu nhỏ biến (không mờ dần); đánh -> kem tan vào sữa. */
    _mxScoop: function (n, u, live) {
        var M = n._mx, P = BPG.MX.mixer, A = M.A, S = M.sc, W2 = M.W / 2, H2 = M.H / 2, self = this;
        var bw = A.bowl, sc = M.scoop, cup = M.cup;
        var show = !!S && (S.used ? live : true);               // kem của việc đã xong thì đã tan; kem mới tới thì hiện
        if (!show) { sc.setVisible(false); cup.setVisible(false); return; }
        var fr = 'ov_' + S.id;
        if (!BPArt.frame(fr)) { sc.setVisible(false); cup.setVisible(false); return; }
        var z = BPArt.size(fr), k1 = P.scoop * 2 * bw[2] / Math.max(1, z.w), hgt = z.h * k1;
        var rx = bw[0] + 1, ry = bw[1] + 0.18 * hgt;             // nằm giữa bát, ~1/3 dưới mặt sữa
        var d = this._mxDrop(n), dx = d[0] + W2, dy = d[1] + H2;  // cuối đường bay (hệ hình trạm)
        var Fs = (BPShops.art.mx.free || {}).scoop || [0, 60, 112];
        var kc = k1 * z.w / Math.max(1, Fs[2]), k0 = this._stKf('it_' + S.id);   // cỡ cốc: viên kem trong cốc = viên trong bát
        var t = S.t, x = rx, y = ry, kx = k1, ky = k1, r = 0, o = 255;
        var t1 = P.sc * 0.33, t2 = P.sc;
        cup.setVisible(t < t2);
        if (t < t2) {
            var cf = t < t1 ? 'it_' + S.id : 'mx_cup0', ck, cy0 = dy - H2;
            if (cup._f !== cf && BPArt.frame(cf)) { cup.setSpriteFrame(BPArt.frame(cf)); cup._f = cf; }
            if (t < t1) { var ef0 = self._sm(t / t1); ck = k0 + (kc - k0) * ef0; cup.setRotation(180 * ef0); }
            else { var eu = (t - t1) / (t2 - t1); ck = kc * (1 - eu * eu); cy0 += 16 * self._sm(eu); cup.setRotation(180); }
            cup.setVisible(ck > 0.01);
            cup.setPosition(dx - W2, cy0);
            cup.setScale(ck);
        }
        if (t < t1) { sc.setVisible(false); return; }            // còn trong cốc (hình it_<vị> gồm cả viên kem)
        if (t < t2) {
            // rơi: từ miệng cốc úp (dưới tâm cốc, đúng chỗ viên kem trong cốc) xuống giữa bát, lộn nửa vòng về thẳng
            var ef = (t - t1) / (t2 - t1), y0 = dy - (Fs[1] - Fs[2] * z.h / z.w / 2) * kc, x0 = dx - Fs[0] * kc;
            x = x0 + (rx - x0) * ef;
            y = y0 + (ry - y0) * ef * ef;
            r = 180 + 180 * ef;
        } else if (t < t2 + 0.12) {
            var eb = (t - t2) / 0.12, q = Math.sin(eb * Math.PI);  // chạm đáy bát: dẹt rồi nảy về
            kx = k1 * (1 + 0.1 * q); ky = k1 * (1 - 0.14 * q);
            y = ry - 0.07 * hgt * q;
        }
        if (live && u >= P.melt[0]) {
            // đánh: viên kem bẹp dần xuống thành một lớp mỏng cùng màu rồi lẫn vào mặt sữa (nửa trước mặt sữa che phần chìm;
            // không thu nhỏ thành đốm — điều phối 24/11 "không vụn")
            var em = self._sm((u - P.melt[0]) / (P.melt[1] - P.melt[0]));
            kx = k1 * (1 - 0.12 * em); ky = k1 * (1 - 0.82 * em);
            y = ry + (bw[1] - 1 - ry) * em;                      // tâm viên kem xuống ngay dưới đường giữa mặt sữa
            if (em >= 0.999) o = 0;
        }
        sc.setVisible(o > 0);
        sc.setPosition(x, y);
        this._mxFr(sc, fr, kx, ky);
        sc.setRotation(r);
    },

    /** Chai sữa: chờ ở ô chờ (bay về đó, cùng cỡ cuối đường bay) -> nhấc lên bật nút bần -> nghiêng trên bát, sữa chảy từ
     *  MÉP miệng chai (dòng sữa thẳng + vương miện sữa bắn ở mặt bát) -> dựng lại, thu nhỏ biến (không mờ dần). */
    _mxBottle: function (n, u, live, el) {
        var M = n._mx, P = BPG.MX.mixer, A = M.A, b = M.bottle, st = M.stream, spl = M.splash, self = this, R = BPFx.rnd;
        // chai chờ (chưa tới lượt / bát đang bận): bottleW
        var bwOn = !!M.bw;
        M.bottleW.setVisible(bwOn);
        if (bwOn) {
            var wp = this._mxWaitPose(n, M.bw.t);
            M.bottleW.setPosition(wp[0], wp[1]);
            this._mxFr(M.bottleW, 'it_milk', wp[2], wp[2]);
        }
        if (!live || !M.b0 || u >= P.away[1]) { b.setVisible(false); st.setVisible(false); spl.setVisible(false); return; }
        function sm(a, c) { return self._sm((u - a) / (c - a)); }
        var W2 = M.W / 2, H2 = M.H / 2, bw = A.bowl, kb = this._stKf('it_milk') * P.bottle, drop = M.b0[3];
        var lip = P.lip;                                          // mép miệng chai (px hình chai, gốc tâm, y lên)
        function rot(v, deg) { var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [v[0] * c + v[1] * s, -v[0] * s + v[1] * c]; }
        var lp = rot(lip, P.tilt), tx = bw[0] + P.pourDx - W2, ty = bw[1] + P.pourY - H2;
        var pcx = tx - lp[0] * kb, pcy = ty - lp[1] * kb;        // tâm chai lúc rót: mép miệng đúng trên bát
        // chai vừa bay tới (to bằng cuối đường bay): thu về cỡ cầm rót tại chỗ (0..L1) rồi mới bật nút, nghiêng sang bát
        var L0 = drop ? 0 : P.lift[0], L1 = drop ? 0.045 : P.lift[1], m0 = drop ? 0.05 : P.move[0], m1 = drop ? 0.14 : P.move[1];
        var ly = drop ? 0 : 14, x0 = M.b0[0], y0 = M.b0[1] + ly, x = M.b0[0], y = M.b0[1], r = 0, k = M.b0[2];
        if (u >= L0) { y = M.b0[1] + ly * sm(L0, L1); if (drop) k = M.b0[2] + (kb - M.b0[2]) * sm(L0, L1); }
        if (u >= m0) {
            var em = sm(m0, m1);
            x = x0 + (pcx - x0) * em; y = y0 + (pcy - y0) * em + 10 * Math.sin(em * Math.PI); r = P.tilt * em;
            if (!drop) k = M.b0[2] + (kb - M.b0[2]) * em;
        }
        // bật nút bần (chai chờ: lúc nhấc lên; chai vừa bay tới: thu về cỡ rót xong) — nút bật CAO, văng xa sang phải, mờ từ
        // giữa đường bay (24/11: mờ ở 1/4 cuối -> đọng trên đế máy)
        if (!M.pop && u >= (drop ? L1 : L0)) {
            M.pop = true;
            var Fc = rot((BPShops.art.mx.free || {}).mx_cork || [0, 44], r), cz = BPArt.size('mx_cork'), cs = BPArt.size('mx_cork_s');
            var cn = cs.w && k * cz.w <= cs.w * 1.06 ? 'mx_cork_s' : 'mx_cork', ck = cn === 'mx_cork' ? k : k * cz.w / Math.max(1, cs.w);
            BPFx.shot(n, cn, x + Fc[0] * k, y + Fc[1] * k,
                      { dx: R(38, 50), dy: -R(46, 58), h: 40, t: 0.45, k0: ck, k1: ck, r0: r, rot: R(260, 340), z: 8, fade: 0.4 });
        }
        var bf = M.pop ? 'mx_bottle_o' : 'it_milk';
        if (u >= P.pour[0]) { x = pcx; y = pcy; r = P.tilt + 2 * Math.sin(el * 9); k = kb; }
        if (u >= P.away[0]) {
            var ea = sm(P.away[0], P.away[1]);
            x = pcx + 24 * ea; y = pcy + 26 * ea; r = P.tilt * (1 - ea); k = kb * (1 - ea * ea);
        }
        b.setVisible(k > 0.01);
        b.setPosition(x, y);
        var rk = this._stKf('it_milk') * P.bottle;
        if (M.pop && Math.abs(r - P.tilt) < 8 && Math.abs(k - rk) < 0.01 && BPArt.frame('mx_bottle_or')) {
            // đang rót: hình chai xoay sẵn đúng góc rót (tools/bp_shop2.py mix_small), chỉ lắc nhẹ quanh góc đó
            if (b._f !== 'mx_bottle_or') { b.setSpriteFrame(BPArt.frame('mx_bottle_or')); b._f = 'mx_bottle_or'; }
            b.setRotation(r - P.tilt);
            b.setScale(k / rk);
        } else {
            b.setRotation(r);
            this._mxFr(b, bf, k, k);
        }
        // dòng sữa: từ mép miệng chai (đang nghiêng) thẳng xuống mặt sữa / đáy bát; vương miện sữa bắn ở chỗ chạm
        var lq = rot(lip, r), sx = x + lq[0] * k, sy = y + lq[1] * k, iy = M.land - H2;
        var on = u > P.pour[0] + 0.004 && u < P.pour[1] && sy > iy + 4;
        st.setVisible(on);
        spl.setVisible(on);
        if (on) {
            var grow = Math.min(1, (u - P.pour[0] - 0.004) / 0.012), tail = Math.min(1, (P.pour[1] - u) / 0.012);
            var top = sy - 1, bot = iy + 1, len = (top - bot) * grow;
            if (tail < 1) top = bot + (top - bot) * tail;        // cuối: dòng đứt từ trên xuống (chai dựng lại)
            st.setPosition(sx, top);
            st.setScale(P.streamW * (1 + 0.05 * Math.sin(el * 41)), Math.max(1, tail < 1 ? top - bot : len) / Math.max(1, BPArt.size('mx_stream').h));
            var sw = P.splashW / Math.max(1, BPArt.size('mx_splash').w), sq = Math.sin(el * 29);
            spl.setVisible(grow >= 1);
            spl.setPosition(sx, bot + 1 + 0.6 * sq);
            spl.setScale(sw * (1 + 0.06 * sq), sw * (1 + 0.12 * Math.sin(el * 37)));
            spl.setFlippedX(Math.floor(el * 14) % 2 === 1);
        }
    },

    /** Máy xay: tư thế mọi lớp ở tiến độ u (-1 = rảnh). */
    _mxBlender: function (n, st, job, u) {
        var M = n._mx, P = BPG.MX.blender, A = M.A, sp = n._sp, self = this, R = BPFx.rnd, W2 = M.W / 2, H2 = M.H / 2;
        var live = !!job && !job.done, el = job ? job.el : 0, k, fl = M.fl;
        function sm(a, b) { return self._sm((u - a) / (b - a)); }
        var L0 = A.bot + 8, L1 = A.top - 7, lv = -1, sOn = false, full = false, ro = -el * 330;
        if (M.dr) {
            var ed = this._sm(M.dr.t / P.drain);
            lv = L1 + (A.bot - 2 - L1) * ed; fl = M.dr.fl; sOn = ed < 0.96; ro = 0;
        } else if (job) {
            if (u >= P.rise[0]) {
                var er = sm(P.rise[0], P.rise[1]);
                lv = L0 + (L1 - L0) * (1 - (1 - er) * (1 - er));  // dâng nhanh rồi chậm dần
                M.has = true;
            }
            full = !live || u >= P.rise[1];
            sOn = live && lv > 0 && u < P.rise[1] + 0.08;
        }
        // sinh tố: lộ từ đáy tới mức nước (đầy: cả hình gồm mặt xoáy vẽ sẵn)
        for (var f in M.liq) {
            if (!M.liq.hasOwnProperty(f)) continue;
            var pt = M.liq[f], on = f === fl && lv > 0;
            pt.setVisible(on);
            if (!on) continue;
            var zz = BPArt.size('bl_' + f), fb = A['bl_' + f][1] - zz.h / 2;
            pt.setPercentage(full ? 100 : Math.max(0, Math.min(100, (lv - fb) / zz.h * 100)));
        }
        // mặt xoáy ở mức nước (rộng = lòng cối tại đó, dẹt theo phối cảnh) — hết xay thì chìm vào mặt vẽ sẵn
        var sa = sOn ? (M.dr ? 1 - this._sm((M.dr.t / P.drain - 0.8) / 0.2) : 1 - sm(P.rise[1], P.rise[1] + 0.08)) : 0;
        M.surfN.setVisible(sa > 0.01);
        if (sa > 0.01) {
            var rw = this._mxRow(M, lv), sw = (rw[1] - rw[0]) * 0.97 / Math.max(1, BPArt.size('bl_surf').w);
            var cl = A.col[fl] || [230, 120, 140];
            M.surfN.setPosition((rw[0] + rw[1]) / 2, lv);
            M.surfN.setScale(sw, sw * P.surf);
            M.surf.setRotation(ro);
            M.surf.setOpacity(Math.round(255 * sa));
            M.surf.setColor(cc.color(Math.min(255, Math.round(cl[0] * 1.08 + 12)), Math.min(255, Math.round(cl[1] * 1.08 + 12)),
                                     Math.min(255, Math.round(cl[2] * 1.08 + 12))));
        }
        // đồ trong cối: tới -> rơi vào đáy cối (sữa chua: hũ lật đổ trên miệng cối); xay -> trôi vòng theo xoáy NGAY TRÊN mặt
        // sinh tố, nhỏ dần vì bị xay nát rồi chìm hẳn
        var G = P.glass, eb = live ? sm(P.blend[0], P.blend[1]) : 0, tubOn = false;
        for (k = 0; k < 3; k++) {
            var it = M.items[k], S = M.it[k], p = null;
            if (S && (!S.used || live)) {
                if (this._mxTub(n, S)) tubOn = true;
                p = this._mxArr(n, k, S);
                if (p && live) {
                    var Ta = (S.tub ? P.tubT : 0) + P.fall, ew = Math.min(this._sm((S.t - Ta) / 0.25), sm(0, 0.1));
                    if (ew > 0) {
                        var th = k * 2.1 + el * P.spin, ko = this._stKf(S.fn) * P.item * (1 - 0.35 * eb);
                        var hz = BPArt.size(S.fn).h * ko, yb = Math.max(lv, L0) + 0.12 * hz + 3 * Math.sin(el * 5.3 + k * 1.7);
                        yb -= 0.75 * hz * this._sm((eb - 0.45) / 0.55);   // bị xay nát: chìm dần xuống dưới mặt sinh tố
                        // sinh tố còn nông: món vẫn nằm trên đáy cối (không lòi xuống dưới đáy kính)
                        yb = Math.max(Math.min(yb, L1 - 0.3 * hz), A.bot + 8 + 0.5 * hz);
                        var rw2 = this._mxRow(M, yb), dep = Math.sin(th);
                        var xo = (rw2[0] + rw2[1]) / 2 + 0.3 * (rw2[1] - rw2[0] - hz) * Math.cos(th);
                        yb += 0.05 * (rw2[1] - rw2[0]) * dep;    // vòng xoáy nhìn nghiêng: phía sau cao hơn
                        ko *= 1 - 0.1 * dep;
                        var rs = k * 120 + el * (k % 2 ? -300 : 260);
                        p = [p[0] + (xo - p[0]) * ew, p[1] + (yb - p[1]) * ew, p[2] + (ko - p[2]) * ew, p[3] + (rs - p[3]) * ew];
                    }
                    if (eb >= 0.999) p = null;                   // đã chìm hẳn dưới mặt sinh tố
                }
            }
            it.setVisible(!!p);
            if (!p) continue;
            it.setPosition(p[0], p[1]);
            this._mxFr(it, S.fn, p[2], p[2]);
            it.setRotation(p[3]);
            var gi = Math.max(0, Math.min(1, (A.top + 2 - p[1]) / 10));   // vào trong cối: nhìn qua kính
            it.setColor(cc.color(Math.round(255 + (G[0] - 255) * gi), Math.round(255 + (G[1] - 255) * gi), Math.round(255 + (G[2] - 255) * gi)));
        }
        if (!tubOn) M.tub.setVisible(false);
        // cối rung lúc xay + giọt / mảnh đá bắn trên mặt sinh tố
        if (live && u >= P.rise[0] && u < P.rise[1] + 0.06) sp.setPosition(0.8 * Math.sin(el * 83), 0.5 * Math.sin(el * 71 + 1));
        else sp.setPosition(0, 0);
    },

    _buildBar: function () {
        // lớp thanh vật phẩm dời barOff cả lớp (_applyLayout); dưới đáy thanh: dải tối như mockup (chỗ banner + khe)
        var L = this.L.bar, T = BPLayout.text, B0 = BPLayout.booster[0], SC = BPG.STRIP[this.shop.id] || BPLayout.bg.strip;
        var strip = new cc.LayerColor(cc.color(SC[0], SC[1], SC[2], 255), this.WW + 4, 802);
        strip.setPosition((1080 - this.WW) / 2 - 2, -800);
        L.addChild(strip, -1);
        var bar = BPArt.image(BPArt.shopImg('bar', this.shop.id));
        bar.setAnchorPoint(0.5, 0);
        bar.setPosition(540, 0);
        L.addChild(bar, 0);
        var D = BPLayout.barDiv, dh = BPArt.size('hud_div').h;
        for (var d = 0; d < D.x.length; d++) {
            var dv = BPArt.sprite('hud_div');
            dv.setPosition(D.x[d], D.y);
            dv.setScale(1, D.h / Math.max(1, dh));
            L.addChild(dv, 0);
        }
        this.boostN = [];
        for (var i = 0; i < 4; i++) {
            var kind = BPG.BOOST[i], p = BPLayout.booster[i];
            var n = new cc.Node();
            n.setPosition(p[0], p[1]);
            var b = BPArt.sprite('bo_' + kind);
            n.addChild(b, 0);
            var lock = BPArt.sprite('bo_lock');
            n.addChild(lock, 1);
            var bd = new cc.Node();
            bd.setPosition(BPLayout.badgeOff[0], BPLayout.badgeOff[1]);
            bd.addChild(BPArt.sprite('bo_badge'), 0);
            var plus = BPArt.sprite('bo_plus');
            bd.addChild(plus, 1);
            // số giữa mặt chấm (anh 13/11 khuya "text số lượng cạnh booster đang lệch, xấu": toạ độ chữ đo mockup
            // lệch -10,5 / +9,5 px so với chấm sau khi dời nút); BPG.BADGE.dy bù quang học cho chữ số Baloo
            var num = BPArt.label('0', BPG.BADGE.size);
            num.setPosition(0, BPG.BADGE.dy);
            bd.addChild(num, 2);
            n.addChild(bd, 2);
            n._b = b; n._lock = lock; n._bd = bd; n._plus = plus; n._num = num; n._kind = kind;
            L.addChild(n, 1);
            this.boostN.push(n);
        }
        var sp = BPLayout.speed;
        this.speedN = new cc.Node();
        this.speedN.setPosition(sp[0], sp[1]);
        this.speedOn = BPArt.sprite('sw_on');
        this.speedOff = BPArt.sprite('sw_off');
        this.speedN.addChild(this.speedOn, 0);
        this.speedN.addChild(this.speedOff, 0);
        var lab = BPArt.mockLabel('speed', BPText.speed, T.speed.x - sp[0], T.speed.y - sp[1] + BPG.SPEED_DY);
        this.speedN.addChild(lab, 1);
        this.speedLab = lab;
        this._speedX = lab.getPositionX();               // bật: chữ bên trái núm (mockup); tắt: núm sang trái, chữ sang phải
        // huy hiệu QC (icon video chung các nút QC) đè góc trên phải công tắc khi ngày này chưa xem QC mở x2
        var SA = BPG.SPEED_AD, sws = BPArt.size('sw_off'), ad = BPArt.sprite('ic_vid'), adz = ad.getContentSize();
        ad.setScale(SA.h / Math.max(1, adz.height));
        ad.setPosition(sws.w / 2 + SA.dx, sws.h / 2 + SA.dy);
        this.speedN.addChild(ad, 2);
        this.speedAd = ad;
        L.addChild(this.speedN, 1);
        this._syncBoosters();
    },

    /* ── món: lọ thuốc + chip phần thêm ─────────────────────────────────────────────────────────────────────── */

    _isBase: function (id) {
        var D = this.shop.dishes;
        for (var d in D) if (D.hasOwnProperty(d) && D[d].base.indexOf(id) >= 0) return true;
        return false;
    },

    /** Món của tiệm vẽ món ráp (dishes[].draw) chứa các mảnh này -> định nghĩa món, không thì null (lọ + nhãn cũ). */
    _foodDraw: function (pieces) {
        for (var i = 0; i < pieces.length; i++) {
            var d = BPShops.dishOfPiece(this.shop, pieces[i]), D = d && this.shop.dishes[d];
            if (D && D.draw && D.base.indexOf(pieces[i]) >= 0) return D;
        }
        return null;
    },

    /** Thứ tự tầng burger: theo thứ tự chuẩn, lớp trùng rải vòng sau (patty, phô mai, patty, phô mai) như gốc. */
    _stackOrder: function (tops, order) {
        var cnt = {}, out = [], i, more = true;
        for (i = 0; i < tops.length; i++) cnt[tops[i]] = (cnt[tops[i]] || 0) + 1;
        while (more) {
            more = false;
            for (i = 0; i < order.length; i++) if (cnt[order[i]] > 0) { out.push(order[i]); cnt[order[i]]--; more = true; }
        }
        return out;
    },

    /**
     * Món ráp thành MỘT hình (như gốc FlexibleBurgerDisplay / KFCDisplay / cola có đá): burger chồng tầng, nước phép
     * (có đá = hình riêng, đá trong bình), nồi gà / mũ khoai + lớp rắc trên mặt. Gốc node = giữa đáy món; _fw / _fh:
     * bề ngang / cao ở cỡ 1 (người gọi co cho vừa chỗ).
     */
    _foodNode: function (pieces, D) {
        var n = new cc.Node(), F = BPG.FOOD, base = null, tops = [], i, top = 0, wmax = 0;
        for (i = 0; i < pieces.length; i++) {
            if (!base && D.base.indexOf(pieces[i]) >= 0) base = pieces[i];
            else tops.push(pieces[i]);
        }
        function put(name, x, yb, k, z) {                     // yb: đáy hình (y lên, tính từ đáy món)
            if (!BPArt.frame(name)) return null;
            var sp = BPArt.sprite(name), sz = BPArt.size(name);
            sp.setScale(k);
            sp.setPosition(x, yb + sz.h * k / 2);
            n.addChild(sp, z);
            if (yb === 0 && !n._fb) n._fb = sz.w * k;            // bề ngang hình đáy (đáy bánh / bình / nồi): elip chân món
            top = Math.max(top, yb + sz.h * k);
            wmax = Math.max(wmax, Math.abs(x) * 2 + sz.w * k);
            return sp;
        }
        if (D.draw === 'stack') {
            var S = F.stack, y = S.y0, lays = this._stackOrder(tops, D.stack || D.tops);
            put('ly_bun_bot', 0, 0, 1, 0);
            for (i = 0; i < lays.length; i++) {
                var L = S.lay[lays[i]] || [16, -4];
                put('ly_' + lays[i].split('_')[0], 0, y + L[1], 1, 1 + i);
                y += L[0];
            }
            put('ly_bun_top', 0, y + S.topDy, 1, 50);
        } else if (D.draw === 'cup') {
            var nm = 'it_' + base + (tops.length ? '_' + tops[0] : '');
            if (!BPArt.frame(nm)) nm = 'it_' + base;
            put(nm, 0, 0, F.cup.k, 0);
        } else if (D.draw === 'layers') {
            // tiệm 2-3: đế ds_<đế> (thiếu thì it_<đế>) + mỗi phần thêm một lớp ov_<mảnh> (thiếu thì it_<mảnh> thu nhỏ) đặt
            // theo bảng BPG.LAYERS[đế] (tools/bp_shop2.py đo trên hình): top = y mép trên đế, ov[mảnh] = [dx, dy, k, z] hoặc
            // nhóm xếp chồng grp[mảnh] = tên nhóm -> ov[nhóm] = danh sách vị trí theo thứ tự xuất hiện (viên kem 1 / 2 / 3)
            var LY = (BPShops.art.layers || {})[base] || BPG.LAYERS[base] || BPG.LAYERS._def, db = 'ds_' + base, used = {}, skip = {};
            // 23/11 (anh "3 vien da de layer sau coc rat gia"): biến thể ĐẾ theo mảnh (LY.vbase = [[[mảnh...], frame]], tools/
            // bp_shop2.py): ly cà phê đá + sữa / đá / sữa + đá = ly vẽ nguyên (đá nổi trong ly, sữa quyện trong cà phê), mảnh
            // đó không vẽ lớp phủ nữa; thiếu frame thì như cũ
            if (LY.vbase) for (i = 0; i < LY.vbase.length; i++) {
                var vb = LY.vbase[i], okv = !!BPArt.frame(vb[1]), jv;
                for (jv = 0; okv && jv < vb[0].length; jv++) if (tops.indexOf(vb[0][jv]) < 0) okv = false;
                if (okv) { db = vb[1]; for (jv = 0; jv < vb[0].length; jv++) skip[vb[0][jv]] = 1; break; }
            }
            if (!BPArt.frame(db)) db = 'it_' + base;
            n._base = put(db, 0, 0, 1, 0);
            n._baseId = base;
            // LY.order (tools/bp_shop2.py, 23/11): lớp phủ mặt (siro / kem tươi / sốt / cốm) trước, trái cây sau; mảnh lạ nối sau
            var ord = LY.order ? LY.order.concat(D.tops.filter(function (q) { return LY.order.indexOf(q) < 0; })) : D.tops;
            var lays2 = this._stackOrder(tops, ord), zz = 5, ng = {}, fr0 = null;
            // 21/11 (anh "kem 2 miếng đứng lên nhau rất giả"): đếm viên mỗi nhóm trước — ovN[nhóm][số viên - 1] = vị trí
            // theo số viên (cốc giấy 1 giữa / 2 cạnh / 3 đống); lớp ngoài nhóm (trái cây, que, bánh) nâng lift[số viên - 1]
            // theo viên trên cùng; front = mép trước đế vẽ đè lên viên (kem nằm trong cốc), dưới topping
            for (i = 0; i < lays2.length; i++) if (LY.grp && LY.grp[lays2[i]]) ng[LY.grp[lays2[i]]] = (ng[LY.grp[lays2[i]]] || 0) + 1;
            var nsc = 0;
            for (var gk in ng) if (ng.hasOwnProperty(gk)) nsc = Math.max(nsc, ng[gk]);
            var lift = LY.lift && nsc ? LY.lift[Math.min(nsc, LY.lift.length) - 1] : 0, crm = false;
            // 23/11 (anh "que và oreo nên cắm ngập 1 phần vào kem"): lớp CẮM (ins, tools/bp_shop2.py đo mặt nạ alpha) vẽ SAU lớp
            // chủ (viên kem / ly + kem tươi), phần đáy lẩn trong đó; biến thể theo số viên (ốc quế / cốc giấy) hoặc có kem tươi
            if (LY.icream) for (i = 0; i < lays2.length; i++) if (LY.icream.indexOf(lays2[i]) >= 0) crm = true;
            // biến thể vI (số viên - 1 | có kem tươi): ct = đường mặt trên thật, sit = trái cây / việt quất / anh đào ngồi trên mặt
            // (dàn đều, né bánh cắm bên trái, anh đào vẽ sau cùng), fix = kem tươi / sốt / cốm ly theo mặt
            var vI = LY.grp ? nsc - 1 : (crm ? 1 : 0), sits = [], hasB = lays2.indexOf('biscuit') >= 0;
            // 23/11 tiệm 3 (anh "oreo bé, giống núp đằng sau", "cherry đè", "hoa quả nằm trên bánh giả"): bảng Ô LY.plan
            // (tools/bp_shop2.py plan_table) theo biến thể: it[mảnh] = [dx, tâm y, k, z, môi?] (môi kem = pixel host cắt quanh
            // chân bánh / que, vẽ ĐÈ lên chân -> cắm vào mặt kem; tên theo vị viên host / siro), fr['số trái cây_có bánh'] =
            // ô ngồi [dx, đường ngồi, bề ngang px, z]. Vị viên theo thứ tự vẽ (scoopIds) để chọn frame môi.
            var PL = LY.plan ? LY.plan[Math.min(vI, LY.plan.length - 1)] : null, scoopIds = [], syrId = '';
            if (PL) for (i = 0; i < lays2.length; i++) if (lays2[i].indexOf('syr_') === 0) syrId = lays2[i];
            // 24/11 D2L ("ve demo roi ghep", anh "ghep van xau va gia, khong duoc nhu demo"; tools/bp/d2l/d2l.py + bp_shop2
            // d2l_layers): lop = dung pixel Codex ve lien tren CHINH de nay (qua + men / kem om chan + bong), cat sat.
            // LY.d2l = { hk: manh gop vao khoa host, ord: manh vao o, slots[so manh] = [o...], dec[manh] = o trang tri,
            // L['host/o/manh'] = [frame, dx, y day, z] }; host = de da chon (vbase) + '+' + manh hk co mat. Manh trong ord
            // nhan o theo THU TU THEM tren khay (tops) -> them qua thu 2 khong lam qua 1 nhay cho. Thieu lop -> ve nhu cu.
            var DL = LY.d2l, dlHost = db, dlSlot = {};
            if (DL) {
                var dlQ = [], dlS, kk;
                for (i = 0; i < DL.hk.length; i++) if (tops.indexOf(DL.hk[i]) >= 0) dlHost += '+' + DL.hk[i];
                if (DL.nsc && nsc) dlHost += '+s' + nsc;      // 24/11 lava (tools/bp/d2l/d2l_lava.py): oc que / coc giay khoa host theo SO VIEN, lop khong phu thuoc vi kem
                for (i = 0; i < tops.length; i++) if (DL.ord.indexOf(tops[i]) >= 0 && !skip[tops[i]]) dlQ.push(tops[i]);
                for (kk = dlQ.length; kk > 0 && !DL.slots[String(kk)]; kk--) {}
                dlS = DL.slots[String(kk)] || [];
                for (i = 0; i < dlQ.length; i++) (dlSlot[dlQ[i]] = dlSlot[dlQ[i]] || []).push(dlS.length ? dlS[Math.min(i, dlS.length - 1)] : '');
            }
            for (i = 0; i < lays2.length; i++) {
                var pid = lays2[i], g = LY.grp && LY.grp[pid], spec = null;
                if (skip[pid]) continue;                          // mảnh đã nằm trong đế biến thể (vbase)
                if (DL && !g) {
                    var dsl = dlSlot[pid] && dlSlot[pid].length ? dlSlot[pid].shift() : (DL.dec ? DL.dec[pid] : ''),
                        dlL = dsl ? DL.L[dlHost + '/' + dsl + '/' + pid] : null;
                    if (dlL && BPArt.frame(dlL[0])) {
                        if (LY.front && !fr0 && BPArt.frame(LY.front)) fr0 = put(LY.front, 0, 0, 1, 9);   // 24/11: mep truoc z 9 LUON ve (lop qua coc giay z 7 / 8 nam duoi -> vanh goc)
                        put(dlL[0], dlL[1], dlL[2], 1, dlL[3]); continue;
                    }
                }
                if (g) {
                    var gi = used[g] || 0; used[g] = gi + 1;
                    scoopIds[gi] = pid;
                    var GL = LY.ovN && LY.ovN[g] ? LY.ovN[g][Math.min(ng[g], LY.ovN[g].length) - 1] : (LY.ov[g] || []);
                    spec = GL[Math.min(gi, GL.length - 1)];
                    if (spec && LY.ovk && LY.ovk[pid]) spec = [spec[0], spec[1], spec[2] * LY.ovk[pid], spec[3]];
                }
                else {
                    if (LY.front && !fr0 && BPArt.frame(LY.front)) fr0 = put(LY.front, 0, 0, 1, PL ? 9 : zz++);   // 24/11: plan -> mep truoc z 9 (trai cay z 8 sau mep, truoc vien)
                    if (PL) {
                        if (PL.fr && LY.fruit && LY.fruit.indexOf(pid) >= 0) { sits.push(pid); continue; }
                        var IT = PL.it[pid], onP = (LY.fname && LY.fname[pid]) || 'ov_' + pid;
                        if (IT && BPArt.frame(onP)) {
                            var spP = put(onP, IT[0], IT[1] - BPArt.size(onP).h * IT[2] / 2, IT[2], IT[3]);
                            if (spP && IT[5]) spP.setRotation(IT[5]);      // oreo nghiêng nhẹ cắm vào mặt ly / lọ (độ, thuận kim đồng hồ)
                            var LP = IT[4];
                            if (LP) {
                                var lpn = LP[0], lkey = LP[1] >= 0 ? scoopIds[LP[1]] : (LP[1] === -2 ? syrId : '');
                                if (lpn.indexOf('%') >= 0) lpn = lkey ? lpn.replace('%', lkey) : '';
                                if (lpn && BPArt.frame(lpn)) put(lpn, LP[2], LP[3] - BPArt.size(lpn).h * LP[4] / 2, LP[4], IT[3] + 1);
                            }
                            continue;
                        }
                    }
                    if (LY.sit && LY.sit[pid] && LY.ct && vI >= 0) { sits.push(pid); continue; }
                    var IV = LY.ins && LY.ins[pid], FX = LY.fix && LY.fix[pid];
                    if (IV && vI >= 0) spec = IV[Math.min(vI, IV.length - 1)];
                    else if (FX && vI >= 0) spec = FX[Math.min(vI, FX.length - 1)];
                    else {
                        spec = LY.ov[pid];
                        if (spec && lift) spec = [spec[0], spec[1] + lift, spec[2], spec[3]];
                    }
                }
                if (!spec) spec = LY.any ? [LY.any[0], LY.any[1] + lift, LY.any[2]] : [0, 0, 0.5];
                var on2 = (LY.fname && LY.fname[pid]) || 'ov_' + pid, k2 = spec[2] || 1;      // fname: frame riêng theo đế (cốm donut)
                if (!BPArt.frame(on2)) { on2 = 'it_' + pid; k2 = (spec[2] || 1) * (LY.itK || 0.45); }
                var sz2 = BPArt.size(on2);
                put(on2, spec[0], LY.top + spec[1] - sz2.h * k2 / 2, k2, spec[3] !== undefined ? spec[3] : zz++);
            }
            if (sits.length && PL && PL.fr) {                     // 23/11: trái cây vào ô theo (số trái cây, có bánh)
                var SLs = PL.fr[Math.min(3, sits.length) + '_' + (hasB ? 1 : 0)] || PL.fr['2_' + (hasB ? 1 : 0)] || PL.fr['1_' + (hasB ? 1 : 0)] || PL.fr['1_0'], jj;   // 24/11: 3 qua -> o 2 qua (qua 3 de len qua 2)
                for (jj = 0; jj < sits.length && SLs; jj++) {
                    var sl = SLs[Math.min(jj, SLs.length - 1)], onF = (LY.fbig && LY.fbig[sits[jj]]) || 'ov_' + sits[jj];   // 24/11: manh don to
                    if (!BPArt.frame(onF)) continue;
                    // 24/11 (anh "qua xanh nho lo lung"): o = [dx, TAM y, be ngang px, z, nghieng, moi theo trai cay]; trai cay
                    // lun vao mat host, nghieng, moi kem (pixel host trong silhouette trai cay) ve de len chan -> khong lo lung
                    var szF = BPArt.size(onF), kF = sl[2] / szF.w, zF = sl[3] + (jj >= SLs.length ? jj : 0);
                    var spF = put(onF, sl[0], sl[1] - szF.h * kF / 2, kF, zF);
                    if (spF && sl[4]) spF.setRotation(sl[4]);
                    var LF = sl[5] && sl[5][sits[jj]];
                    if (LF) {
                        var lfn = LF[0], lfk = LF[1] >= 0 ? scoopIds[LF[1]] : (LF[1] === -2 ? syrId : ''), sF = sl[2] / LF[5];
                        if (lfn.indexOf('%') >= 0) lfn = lfk ? lfn.replace('%', lfk) : '';
                        if (lfn && BPArt.frame(lfn)) put(lfn, sl[0] + LF[2] * sF, sl[1] + LF[3] * sF - BPArt.size(lfn).h * LF[4] * sF / 2, LF[4] * sF, zF + 1);
                    }
                }
            } else if (sits.length) {
                var CT = LY.ct[Math.min(vI, LY.ct.length - 1)], fr = [], hasCh = false, j;
                for (j = 0; j < sits.length; j++) { if (sits[j] === 'cherry') hasCh = true; else fr.push(sits[j]); }
                fr.sort(function (a, b) { return LY.sit[a][0] - LY.sit[b][0]; });
                var lo = hasB ? 0 : LY.spread[0], hi = LY.spread[1], SL = LY.slots && LY.slots[Math.min(fr.length, 4)], P2 = [];
                for (j = 0; j < fr.length; j++) {
                    var S0 = LY.sit[fr[j]];
                    if (SL) { P2.push(this._sitAt(fr[j], S0, SL[Math.min(j, SL.length - 1)][0], null, SL[Math.min(j, SL.length - 1)][1], LY.fname)); continue; }
                    var dxj = fr.length === 1 ? (hasB && S0[0] < 0 ? -S0[0] * 0.8 : S0[0]) : lo + (hi - lo) * j / (fr.length - 1);
                    P2.push(this._sitAt(fr[j], S0, dxj, CT, undefined, LY.fname));
                }
                P2 = P2.filter(function (q) { return !!q; });            // 24/11: thieu hinh -> null (bot ngay 14 sap sort)
                P2.sort(function (a, b) { return b.cy - a.cy; });       // sau (cao) vẽ trước, trước (thấp) vẽ đè
                if (hasCh) P2.push(this._sitAt('cherry', LY.sit.cherry, LY.sit.cherry[0], CT, undefined, LY.fname));
                for (j = 0; j < P2.length; j++) if (P2[j]) {
                    var spS = put(P2[j].on, P2[j].dx, P2[j].yb, P2[j].k, zz++);
                    // 24/11 (anh "qua xanh nho van lo lung"): trai cay tren vai kem nghieng theo suon + moi kem (LY.lip[kem] =
                    // blob cat tu chinh kem, tools/bp_shop2.py cream_cap_lip) ve de len chan quanh duong mat -> lun vao kem
                    if (spS && P2[j].rot) spS.setRotation(P2[j].rot);
                    if (LY.lip && P2[j].lipK) for (var lk in LY.lip) if (LY.lip.hasOwnProperty(lk) && tops.indexOf(lk) >= 0 && BPArt.frame(LY.lip[lk])) {
                        var szL = BPArt.size(LY.lip[lk]), kl = P2[j].lipK / szL.w;
                        // moi hep hon trai cay (0,7 be ngang), sat DAY (day moi = day hinh - 8 % cao), mo dan len: kem dang len
                        // quanh chan, khong lo hai dau nhu dia (lan 2 be ngang 1,0 = "dia" duoi qua, soi mat bo)
                        put(LY.lip[lk], P2[j].dx, P2[j].yb - 0.08 * BPArt.size(P2[j].on).h * P2[j].k, kl, zz++);
                        break;
                    }
                }
            }
            // 24/11 (anh "kem lo lung tren mieng coc"): dai vanh truoc ly (LY.cap = [frame, [manh kem]]) ve DE len kem tuoi
            // (sau kem, truoc trai cay o tren) -> kem ngoi trong mieng ly; frame cung co de, dat nhu de
            if (LY.cap && BPArt.frame(LY.cap[0])) for (i = 0; i < lays2.length; i++) if (LY.cap[1].indexOf(lays2[i]) >= 0) { put(LY.cap[0], 0, 0, 1, zz++); break; }
            if (LY.front && !fr0 && nsc && BPArt.frame(LY.front)) put(LY.front, 0, 0, 1, PL ? 9 : zz++);
        } else {
            var dn = 'ds_' + base.replace(/_f$/, ''), P = F.disp, ty = P.top[dn] !== undefined ? P.top[dn] : P.top.pot, z = 5;
            if (!BPArt.frame(dn)) dn = 'it_' + base;
            put(dn, 0, 0, 1, 0);
            for (i = 0; i < P.order.length; i++) {
                if (tops.indexOf(P.order[i]) < 0) continue;
                var o = P.ov[P.order[i]], on = 'ov_' + P.order[i].split('_')[0];
                put(on, o[0], ty + o[1] - BPArt.size(on).h * o[2] / 2, o[2], z++);
            }
        }
        n._fw = Math.max(1, wmax);
        n._fh = Math.max(1, top);
        return n;
    },

    /** Lớp ngồi trên mặt món ráp: tâm x dx, đáy lún S[1] x cao hình dưới đường mặt CT = [x0, bước, ys] (y lên, -1 = trống);
     *  cy0 cho sẵn = tâm cố định (ô quanh vòng donut). Trả { on, dx, yb = đáy hình, k, cy = tâm } (null: thiếu hình). */
    _sitAt: function (pid, S, dx, CT, cy0, FN) {
        var on = (FN && FN[pid]) || 'ov_' + pid, k = S[2] || 1;        // FN = LY.fname: frame riêng theo đế (trái cây nằm bẹt donut)
        if (!BPArt.frame(on)) { on = 'it_' + pid; k = k * 0.45; }      // 24/11 D2L: frame ov_*_big da bo -> icon (qua tren de chua co kem)
        if (!BPArt.frame(on)) return null;
        var h = BPArt.size(on).h * k;
        if (cy0 !== undefined) return { on: on, dx: dx, yb: cy0 - h / 2, k: k, cy: cy0 };
        var ys = CT[2], f = (dx - CT[0]) / CT[1], i0 = Math.max(0, Math.min(ys.length - 1, Math.floor(f)));
        var i1 = Math.min(ys.length - 1, i0 + 1), a = ys[i0], b = ys[i1];
        if (a < 0 || b < 0) {                                    // ra ngoài mặt: lấy cột có mặt gần nhất
            var best = -1;
            for (var d = 1; d < ys.length && best < 0; d++) {
                if (i0 - d >= 0 && ys[i0 - d] >= 0) best = ys[i0 - d];
                else if (i0 + d < ys.length && ys[i0 + d] >= 0) best = ys[i0 + d];
            }
            a = b = best < 0 ? 0 : best;
        }
        var y = a + (b - a) * Math.max(0, Math.min(1, f - i0));
        // 24/11 (anh "qua xanh nho van lo lung"): sit[3] = do nghieng theo suon (phia theo dx), sit[4] = be ngang moi kem
        // (phan be ngang trai cay; 0 = khong) -> BPBoard ve blob kem LY.lip[kem] de len chan tai duong mat (foot)
        return { on: on, dx: dx, yb: y - S[1] * h, k: k, cy: y - S[1] * h + h / 2, foot: y,
                 rot: S[3] ? (dx < 0 ? -S[3] : S[3]) : 0, lipK: S[4] ? BPArt.size(on).w * k * S[4] : 0 };
    },

    /** Node món: lọ đế ở tâm + chip cho từng phần thêm (pieces có thể chưa có đế — đĩa đang ráp). */
    _dishNode: function (pieces, k, row, lay) {
        var n = new cc.Node(), base = null, tops = [], i, R = BPG.BUB_CHIP;
        for (i = 0; i < pieces.length; i++) {
            if (!base && this._isBase(pieces[i])) base = pieces[i];
            else tops.push(pieces[i]);
        }
        if (lay) return this._orderNode(n, base, tops, k, lay);
        if (base) n.addChild(BPArt.sprite('it_' + base), 0);
        for (i = 0; i < tops.length && i < BPG.CHIP.length; i++) {
            var c = new cc.Node();
            if (row) {
                var nt = Math.min(tops.length, BPG.CHIP.length);
                c.setPosition((i - (nt - 1) / 2) * R.dx, R.y);
                c.setScale(R.k);
            } else c.setPosition(BPG.CHIP[i][0], BPG.CHIP[i][1]);
            c.addChild(BPArt.sprite('fx_chip'), 0);
            var ic = BPArt.sprite('it_' + tops[i]), s = BPArt.size('it_' + tops[i]);
            ic.setScale(BPG.CHIP_ICON / Math.max(1, s.w, s.h));
            c.addChild(ic, 1);
            n.addChild(c, 1);
        }
        n.setScale(k || 1);
        return n;
    },

    /**
     * Một đơn trong bong bóng (đơn có phần thêm): lọ thu BUB_TOP.potK ở trên, phần thêm thành nhãn dán to xếp lưới
     * lay.per nhãn / hàng ngay dưới lọ (hàng đầu đè mép dưới lọ như món nhiều lớp của gốc). Gốc node = tâm lọ (đường
     * bay đĩa -> bong bóng nhắm vào đây); toạ độ con theo px bong bóng (node không phóng).
     */
    _orderNode: function (n, base, tops, k, lay) {
        var T = BPG.BUB_TOP, nt = Math.min(tops.length, 6), per = Math.max(1, lay.per), i;
        var kp = k * T.potK;
        if (base) {
            var pot = BPArt.sprite('it_' + base);
            pot.setScale(kp);
            n.addChild(pot, 0);
        }
        n._kp = kp;
        if (!nt) return n;
        var sc = Math.min(1, lay.colW / ((per - 1) * T.dx + T.chip));
        var cs = BPArt.size('fx_chip');
        for (i = 0; i < nt; i++) {
            var r = Math.floor(i / per), j = i - r * per, cnt = Math.min(per, nt - r * per);
            var c = new cc.Node();
            c.setPosition((j - (cnt - 1) / 2) * T.dx * sc, -T.r0 - r * T.dy);
            c.setScale(sc * T.chip / Math.max(1, cs.w));
            c.addChild(BPArt.sprite('fx_chip'), 0);
            var ic = BPArt.sprite('it_' + tops[i]), s = BPArt.size('it_' + tops[i]);
            ic.setScale(cs.w * T.icon / Math.max(1, s.w, s.h));
            c.addChild(ic, 1);
            n.addChild(c, 1 + r);                         // hàng dưới đè hàng trên (lớp xếp chồng)
        }
        return n;
    },

    /** Cỡ hiển thị của mảnh `id` ở chỗ `where` (so với frame cỡ bàn 10 ô). */
    _iconScale: function (id, where) {
        if (where === 'belt') return BPLayout.info.crateItem;
        if (where === 'st') return this._stItemK(id) * this._stK();
        if (where === 'plate' && this.shop.dishes && BPShops.dishOfPiece(this.shop, id) &&
            this.shop.dishes[BPShops.dishOfPiece(this.shop, id)].draw) return BPG.FOOD.shelf.k;
        if (where === 'plate') return BPG.SHELF_K * (this._isBase(id) ? 1 : BPG.CHIP_ICON / Math.max(1, BPArt.size('it_' + id).w, BPArt.size('it_' + id).h));
        return 1;
    },

    /* ── băng chuyền ────────────────────────────────────────────────────────────────────────────────────────── */

    _makeCrate: function (s) {
        var n = new cc.Node(), cells = [], k = 0;
        for (var cy = 0; cy < s.h; cy++) for (var cx = 0; cx < s.w; cx++) {
            var c = new cc.Node();
            c.addChild(BPArt.sprite('cr_box'), 0);
            var it = s.items[k] || s.items[s.items.length - 1];
            var ic = BPArt.sprite('it_' + it.id);
            this._crateIc(ic, it.id);
            c.addChild(ic, 1);
            var bd = new cc.Node();
            bd.setPosition(70, 36);
            bd.addChild(BPArt.sprite('cr_badge'), 0);
            var num = BPArt.label('', 30);
            bd.addChild(num, 1);
            bd.setVisible(false);
            c.addChild(bd, 3);
            var hid = BPArt.sprite('cr_hidden');
            hid.setVisible(false);
            c.addChild(hid, 4);
            var ice = BPArt.sprite('cr_ice');
            ice.setVisible(false);
            c.addChild(ice, 5);
            var glow = BPArt.sprite('cr_glow');
            glow.setVisible(false);
            c.addChild(glow, 6);
            c._ic = ic; c._bd = bd; c._num = num; c._hid = hid; c._ice = ice; c._glow = glow;
            c._cx = cx; c._cy = cy; c._k = k;
            n.addChild(c, 1);
            cells.push(c);
            k++;
        }
        if (s.key >= 0) {
            var key = BPArt.sprite('it_key' + s.key);
            key.setScale(BPLayout.info.crateItem * 0.62);
            n.addChild(key, 7);
            n._key = key;
        }
        if (s.w * s.h > 1) {                              // bó gộp: dải mật dán các thùng liền nhau
            n._goo = [];
            for (var a = 0; a < cells.length; a++) for (var b = a + 1; b < cells.length; b++) {
                var A = cells[a], Bc = cells[b];
                if (Math.abs(A._cx - Bc._cx) + Math.abs(A._cy - Bc._cy) !== 1) continue;
                var g = BPArt.sprite('cr_goo');
                n.addChild(g, 2);
                n._goo.push({ s: g, a: A, b: Bc });
            }
        }
        n._cells = cells;
        n._sig = '';
        n.setCascadeOpacityEnabled(true);
        for (var q = 0; q < cells.length; q++) cells[q].setCascadeOpacityEnabled(true);
        this.L.belt.addChild(n);
        return n;
    },

    _crateSig: function (s) {
        var a = [s.hid ? 1 : 0, s.frz, s.items.length];
        for (var i = 0; i < s.items.length; i++) a.push(s.items[i].id + ':' + s.items[i].n);
        return a.join('|');
    },

    /** Icon món trong ô thùng: cỡ crateItem, món khung lệch (BPG.CRATE_FIT) dời lên + to thêm. */
    _crateIc: function (ic, id) {
        var cf = BPG.CRATE_FIT[id];
        ic.setScale(BPLayout.info.crateItem * (cf ? cf[1] : 1));
        ic.setPosition(0, cf ? cf[0] : 0);
    },

    /** Đầu đường bay (rời ô thùng: dời + cỡ theo BPG.CRATE_FIT như icon trong ô). */
    _flyFrom: function (f) {
        var a = this._endPos(f.from, true), cf = a.w === 'belt' && BPG.CRATE_FIT[f.p];
        if (cf) a.p = cc.p(a.p.x, a.p.y + cf[0] * this._crateScale(f.from.row !== undefined ? f.from.row : 3));
        return a;
    },

    /** Khay mất 1 lớp băng (chạm khay làn kề / booster tan hết): lớp băng cũ phồng ra tan đi trên lớp mới (băng nứt / hết
     *  băng), mảnh băng vụn văng vồng rồi rơi, loé sáng lạnh. Gọi lúc sự kiện tới, trước khi khay vẽ lại (c._ice còn frame cũ). */
    _iceBreak: function (s) {
        var n = this.crates[s.id], I = BPG.ICE, L = this.L.fly, self = this;
        if (!n || !n._cells) return;
        var sh = [], q;
        for (q = 0; q < 4; q++) if (BPArt.frame('fx_ice' + q)) sh.push('fx_ice' + q);
        for (var i = 0; i < n._cells.length; i++) {
            var c = n._cells[i];
            if (!c._ice || !c._ice.isVisible() || !c.isVisible()) continue;
            var P = this._nodeIn(c._ice, L), fr = c._ice.getSpriteFrame();
            if (fr) {
                var g = new cc.Sprite(fr);
                g.setPosition(P.p);
                g.setScale(P.k);
                L.addChild(g, 4);
                g.runAction(cc.sequence(cc.spawn(cc.scaleTo(I.popT, P.k * I.popK).easing(cc.easeSineOut()), cc.fadeOut(I.popT)),
                                        cc.removeSelf(true)));
            }
            BPFx.flash(L, P.p.x, P.p.y, I.flashK * P.k, 0.28, 3, cc.color(200, 236, 255));
            if (sh.length) {
                var kS = P.k * I.shardPx / Math.max(1, BPArt.size(sh[0]).w);
                BPFx.spray(L, P.p.x, P.p.y, sh, s.frz > 0 ? I.n1 : I.n0,
                           { w: 60 * P.k, r: 150 * P.k, h: 110 * P.k, fall: 120 * P.k, t: 0.6, k0: kS, k1: kS * 0.8, spin: 320, z: 5, fade: 0.6 });
            }
            c.stopActionByTag(77);                      // ô khay rung nhẹ quanh tâm ô (node khay n là gốc chung, không xoay)
            var wob = cc.sequence(cc.rotateTo(0.05, 3), cc.rotateTo(0.08, -3), cc.rotateTo(0.06, 0));
            wob.setTag(77);
            c.runAction(wob);
        }
    },

    _refreshCrate: function (n, s) {
        var it0 = s.items, L = n._last, q;
        if (L && L.hid === s.hid && L.frz === s.frz && L.len === it0.length) {
            for (q = 0; q < it0.length; q++) if (L.id[q] !== it0[q].id || L.n[q] !== it0[q].n) break;
            if (q === it0.length) return;
        }
        if (!L) L = n._last = { hid: null, frz: null, len: -1, id: [], n: [] };
        L.hid = s.hid; L.frz = s.frz; L.len = it0.length;
        for (q = 0; q < it0.length; q++) { L.id[q] = it0[q].id; L.n[q] = it0[q].n; }
        for (var i = 0; i < n._cells.length; i++) {
            var c = n._cells[i], it = s.items[c._k] || null;
            if (it) {
                var f = BPArt.frame('it_' + it.id);
                if (f) c._ic.setSpriteFrame(f);
                this._crateIc(c._ic, it.id);
                // đồ trong khay đóng băng vẫn hiện dưới lớp băng trong (anh 24/11 "khay đóng băng trên ray khó hiểu ... vỡ 1 nửa
                // ko nhìn thấy đồ bên dưới"); chỉ khay ẩn (cr_hidden) mới giấu đồ
                c._ic.setVisible(!s.hid && (!s.frz || BPG.ICE.see));
                c._bd.setVisible(!s.hid && (!s.frz || BPG.ICE.see) && it.n > 1);
                c._num.setString(BPText.stack(it.n));
            } else {
                c._ic.setVisible(false);
                c._bd.setVisible(false);
            }
            c._hid.setVisible(!!s.hid && !s.frz);
            c._ice.setVisible(s.frz > 0);
            if (s.frz > 0) {
                var fi = BPArt.frame(BPG.ICE.see ? (s.frz >= 2 ? BPG.ICE.full : BPG.ICE.crack) : (s.frz >= 2 ? 'cr_ice' : 'cr_ice2'));
                if (fi) c._ice.setSpriteFrame(fi);
            }
        }
        if (n._key) n._key.setVisible(!s.hid && (!s.frz || BPG.ICE.see));
    },

    _placeCrate: function (n, s) {
        var G = this.G, glowOn = false;
        if (this.tut && this.tut.ph === 'tap' && this.tut.want) glowOn = this._tutGate(s) && s.row === 0;
        if (G.pickAny) glowOn = s.row >= 1 && s.row < this.visR && G.canTap(s);
        var ps = n._ps || (n._ps = { y: null, col: null, lv: -1, glow: null });
        if (!n._tap0 && ps.y === s.y && ps.col === s.col && ps.lv === this.lyV && ps.glow === glowOn) return;
        ps.y = s.y; ps.col = s.col; ps.lv = this.lyV; ps.glow = glowOn;
        for (var i = 0; i < n._cells.length; i++) {
            var c = n._cells[i], r = s.y + c._cy, lane = s.col + c._cx;
            var x = this._laneX(lane, r), y = this._rowY(r), k = this._crateScale(r), qx = 1, qy = 1;
            if (n._tap0) {                                   // vừa chạm: bẹp ngang rồi bật lại (BPG.TAP_SQ)
                var te = (Date.now() - n._tap0) / 1000, T = BPG.TAP_SQ;
                if (te < T.t) { var w = Math.sin(Math.PI * te / T.t); qx = 1 + T.x * w; qy = 1 - T.y * w; }
                else n._tap0 = 0;
            }
            c.setPosition(x, y);
            c.setScale(k * qx, k * qy);
            c._glow.setVisible(glowOn);
        }
        if (n._key) {
            var c0 = n._cells[n._cells.length - 1], k0 = c0.getScaleX();
            n._key.setPosition(c0.getPositionX() + 48 * k0, c0.getPositionY() - 26 * k0);
            n._key.setScale(k0);
            // chìa thò xuống-phải sang khay hàng dưới / làn bên (anh 24/11 "chìa khoá bị ngăn dưới đè lên": chìa là con của khay
            // nhưng các khay cùng lớp L.belt z 0, khay thêm sau vẽ đè): khay có chìa vẽ trên khay thường, hàng trên (s.y nhỏ)
            // trên hàng dưới; vẫn dưới dây thừng (z 50)
            n.setLocalZOrder(Math.max(21, Math.min(49, 30 - Math.round(s.y))));
        }
        if (n._goo) for (var g = 0; g < n._goo.length; g++) {
            var q = n._goo[g], pa = q.a.getPosition(), pb = q.b.getPosition();
            q.s.setPosition((pa.x + pb.x) / 2, (pa.y + pb.y) / 2);
            var d = Math.sqrt((pb.x - pa.x) * (pb.x - pa.x) + (pb.y - pa.y) * (pb.y - pa.y));
            var gs = BPArt.size('cr_goo');
            q.s.setScale(1.3 * d / Math.max(1, gs.w), 1);
            q.s.setRotation(Math.abs(pb.y - pa.y) > Math.abs(pb.x - pa.x) ? 90 : 0);
        }
    },

    _syncBelt: function () {
        var G = this.G, seen = {}, i;
        for (i = 0; i < G.slots.length; i++) {
            var s = G.slots[i];
            seen[s.id] = 1;
            var n = this.crates[s.id];
            if (!n) n = this.crates[s.id] = this._makeCrate(s);
            this._refreshCrate(n, s);
            this._placeCrate(n, s);
        }
        for (var id in this.crates) {
            if (!this.crates.hasOwnProperty(id) || seen[id]) continue;
            this._dropCrate(this.crates[id]);
            delete this.crates[id];
        }
        this._syncRopes(seen);
    },

    /** Thùng nối dây: một sợi dây lá giữa hai thùng liền kề cùng hàng. */
    _syncRopes: function (seen) {
        var G = this.G, want = {}, k;
        for (var cid in G.chains) {
            if (!G.chains.hasOwnProperty(cid)) continue;
            var m = G.chains[cid].members.slice().sort(function (a, b) { return a.col - b.col; });
            for (var i = 0; i + 1 < m.length; i++) want[m[i].id + '-' + m[i + 1].id] = [m[i], m[i + 1]];
        }
        this.ropes = this.ropes || {};
        for (k in this.ropes) if (this.ropes.hasOwnProperty(k) && !want[k]) {
            this.ropes[k].removeFromParent(true);
            delete this.ropes[k];
        }
        for (k in want) {
            if (!want.hasOwnProperty(k)) continue;
            var r = this.ropes[k];
            if (!r) { r = this.ropes[k] = this._makeRope(); this.L.belt.addChild(r, 50); }
            var sa = want[k][0], sb = want[k][1], a = this.crates[sa.id], b = this.crates[sb.id];
            if (!a || !b) { r.setVisible(false); continue; }
            // anh 15/11 "sợi dây thừng nối 2 ô nhiều lúc bị lỗi, scale dài ngắn lung tung": hai thùng nối chạy trên hai làn
            // riêng nên hay lệch hàng (một thùng đã trượt lên / thùng kia đang tới) — dây cũ nằm ngang, dài 1,5 x khoảng cách
            // tâm -> lệch hàng thì dài vọt 2..6 lần. Giờ: nối ô phải nhất thùng trái với ô trái nhất thùng phải, dây XOAY theo
            // hai ô, dài = khoảng cách + ROPE.ext x bề rộng làn (gối vào mỗi thùng như dây cùng hàng cũ), dày theo hàng
            var ca = this._ropeCell(a, true), cb = this._ropeCell(b, false);
            var pa = ca.getPosition(), pb = cb.getPosition(), dx = pb.x - pa.x, dy = pb.y - pa.y;
            var ra = sa.y + ca._cy, rb = sb.y + cb._cy, rm = (ra + rb) / 2, la = sa.col + ca._cx;
            var lane = Math.abs(this._laneX(la + 1, rm) - this._laneX(la, rm));
            var d = Math.sqrt(dx * dx + dy * dy), rs = BPArt.size('cr_rope');
            r.setVisible(true);
            r.setPosition((pa.x + pb.x) / 2, (pa.y + pb.y) / 2 - 4);
            r.setRotation(-Math.atan2(dy, dx) * 180 / Math.PI);
            var ky = (this._crateScale(ra) + this._crateScale(rb)) / 2;
            r.setScale(ky);
            this._layRope(r, (d + BPG.ROPE.ext * lane) / Math.max(0.01, ky), rs.w);
        }
    },

    /** Dây nối: node = đầu trái + đầu phải (nút + lá, giữ cỡ) + các khúc thừng giữa — frame rope_l / rope_m / rope_r cắt
     *  sẵn từ cr_rope (bp_ui7.rope_parts); thiếu frame thì một sprite cr_rope giãn như cũ. */
    _makeRope: function () {
        var n = new cc.Node();
        n._mids = [];
        if (!BPArt.frame('rope_m')) { n._one = BPArt.sprite('cr_rope'); n.addChild(n._one); return n; }
        n._part = function (fr, z) { var sp = BPArt.sprite(fr); n.addChild(sp, z); return sp; };
        n._l = n._part('rope_l', 1);
        n._r = n._part('rope_r', 1);
        n._wl = n._l.getContentSize().width;
        n._wr = n._r.getContentSize().width;
        n._mids.push(n._part('rope_m', 0));                 // khúc giữa đầu tiên (đo bề ngang trên sprite đã gắn)
        n._mw = Math.max(1, n._mids[0].getContentSize().width);
        return n;
    },

    /** Xếp dây dài `len` px (chưa nhân scale node): đầu giữ cỡ, giữa k khúc thừng giãn đều (k theo midK). */
    _layRope: function (n, len, fw) {
        if (n._one) { n._one.setScaleX(len / Math.max(1, fw)); return; }
        var C = BPG.ROPE, mw = n._mw, wl = n._wl, wr = n._wr;
        var inner = Math.max(0, len - wl - wr), k = Math.max(1, Math.round(inner / (mw * C.midK))), seg = inner / k;
        while (n._mids.length < k) n._mids.push(n._part('rope_m', 0));
        var x0 = -(wl + inner + wr) / 2;
        n._l.setPosition(x0 + wl / 2, 0);
        n._r.setPosition(x0 + wl + inner + wr / 2, 0);
        for (var i = 0; i < n._mids.length; i++) {
            var m = n._mids[i];
            m.setVisible(i < k && seg > 0);
            if (i >= k) continue;
            m.setScaleX(seg / mw);
            m.setPosition(x0 + wl + seg * (i + 0.5), 0);
        }
    },

    /** Ô của thùng để buộc dây: ô phải nhất (thùng trái) / trái nhất (thùng phải), cùng cột thì ô hàng trước. */
    _ropeCell: function (n, right) {
        var best = n._cells[0];
        for (var i = 1; i < n._cells.length; i++) {
            var c = n._cells[i];
            if (right ? c._cx > best._cx : c._cx < best._cx) best = c;
            else if (c._cx === best._cx && c._cy < best._cy) best = c;
        }
        return best;
    },

    _dropCrate: function (n) {
        for (var i = 0; i < n._cells.length; i++) {
            var c = n._cells[i];
            c.runAction(cc.spawn(cc.scaleTo(0.12, c.getScaleX() * 1.12), cc.fadeOut(0.12)));
        }
        if (n._key) n._key.runAction(cc.fadeOut(0.12));
        n.runAction(cc.sequence(cc.delayTime(0.14), cc.removeSelf(true)));
    },

    _bump: function (s) {
        var n = this.crates[s.id];
        if (!n || n._bumping) return;
        n._bumping = true;
        n.runAction(cc.sequence(cc.moveBy(0.05, 10, 0), cc.moveBy(0.1, -20, 0), cc.moveBy(0.05, 10, 0),
                                cc.callFunc(function () { n._bumping = false; })));
    },

    /* ── bàn 10 ô ───────────────────────────────────────────────────────────────────────────────────────────── */

    _syncGrid: function () {
        var G = this.G;
        for (var i = 0; i < 10; i++) {
            var c = G.cells[i], n = this.cellN[i], L = c.lock;
            var key = (c.item ? c.item.id : '') + '|' + (L ? L.t + (L.n || L.shown || 0) + (L.c !== undefined ? 'c' + L.c : '') : '') +
                      '|' + (c.cont ? c.cont.kind + c.cont.items.length : '');
            if (key === this._cellKey[i]) continue;
            this._cellKey[i] = key;
            var f;
            if (c.item) {
                f = BPArt.frame('it_' + c.item.id);
                if (f) n._it.setSpriteFrame(f);
                n._it.setVisible(true);
                var GP = BPG.GRID_PLATE, plated = this.shop.raw.indexOf(c.item.id) < 0 && !GP.noPlate[c.item.id] &&
                    !(this.shop.noPlate && this.shop.noPlate[c.item.id]) && !!BPArt.frame(GP.f);
                var k1 = 1, FT = BPG.GRID_FIT, sz = BPArt.size('it_' + c.item.id);
                n._pl.setVisible(plated);
                if (plated) {                                    // đã chế biến: lên đĩa, món thu vừa mặt đĩa
                    var wc = GP.dy + GP.well[1] * GP.k + GP.lift, fb = Math.min(sz.h, GP.R * sz.w);
                    k1 = Math.min(1, GP.w / Math.max(1, sz.w), (FT.hi - wc) / Math.max(1, sz.h - fb / 2));
                    n._it.setPosition(GP.well[0] * GP.k, wc + k1 * (sz.h - fb) / 2);
                } else {                                         // không đĩa: vừa khung ô, giữa khung
                    k1 = Math.min(1, (FT.hi - FT.lo) / Math.max(1, sz.h), FT.w / Math.max(1, sz.w));
                    n._it.setPosition(0, (FT.hi + FT.lo) / 2);
                }
                n._it._k1 = k1;
                if (!n._it._pop) {
                    n._it._pop = 1;
                    n._it.stopAllActions();
                    n._it.setScale(0.6 * k1);
                    n._it.runAction(cc.sequence(cc.scaleTo(0.12, 1.08 * k1), cc.scaleTo(0.08, k1)));
                    if (plated) { n._pl.setScale(GP.k * 0.7); n._pl.runAction(cc.scaleTo(0.14, GP.k).easing(cc.easeBackOut())); }
                } else n._it.setScale(k1);
            } else { n._it.setVisible(false); n._it._pop = 0; n._pl.setVisible(false); }
            n._num.setVisible(false);
            n._pc.setVisible(false);
            if (n._cr) {
                var crOn = !!L && L.t === 'b';
                if (crOn && !n._crOn) { n._cr.stopAllActions(); n._cr.setOpacity(255); n._cr.setVisible(true); }
                else if (!crOn && n._crOn) n._cr.runAction(cc.sequence(cc.fadeOut(0.35), cc.callFunc(function () { this.setVisible(false); }, n._cr)));
                n._crOn = crOn;
            }
            if (L) {
                var nm = L.t === 'b' ? 'gl_boards' : L.t === 'o' ? 'gl_ice' : L.t === 'c' ? 'gl_lock' + L.c : 'gl_plate';
                f = BPArt.frame(nm);
                if (f) n._lk.setSpriteFrame(f);
                n._lk.setVisible(true);
                var kl = this._fitLock(n, nm);
                var nO = L.t === 'o' ? BPG.ICE_NUM : [n._num._x0, n._num._y0];
                n._num.setPosition(nO[0] * kl, n._lk.getPositionY() + nO[1] * kl);
                if (L.t === 'o' || L.t === 's') { n._num.setString(String(L.n)); n._num.setVisible(true); }
                if (L.t === 'c' && L.shown > 1) { n._num.setString(String(L.shown)); n._num.setVisible(true); }
                if (L.t === 's') {
                    f = BPArt.frame('it_' + L.piece);
                    if (f) n._pc.setSpriteFrame(f);
                    n._pc.setScale(0.42);
                    n._pc.setPosition(0, 10);
                    n._pc.setVisible(true);
                }
            } else if (c.cont) {
                f = BPArt.frame('gl_sack');
                if (f) n._lk.setSpriteFrame(f);
                n._lk.setVisible(true);
                var ks = this._fitLock(n, 'gl_sack');
                n._num.setString(String(c.cont.items.length));
                // số giữa THÂN túi (anh 17/11 "số ko nằm chính giữa thân túi"): tâm ngôi sao thân túi gl_sack (đo ảnh), thu theo túi
                n._num.setPosition(BPG.SACK_NUM[0] * ks + BPLayout.text.ice.dx,
                                   n._lk.getPositionY() + BPG.SACK_NUM[1] * ks + BPLayout.text.ice.dy);
                n._num.setVisible(true);
            } else n._lk.setVisible(false);
        }
        // cảnh báo bàn sắp đầy: món trên bàn nháy đỏ nhẹ
        var warn = G.alert.warn || G.alert.on, t = Date.now() / 1000;
        var tint = warn ? Math.round(170 + 85 * (0.5 + 0.5 * Math.cos(t * (G.alert.on ? 12 : 6)))) : 255;
        if (tint !== this._tintShown) {
            this._tintShown = tint;
            var tc = this._tintCol || (this._tintCol = cc.color(255, 255, 255));
            tc.g = tint; tc.b = tint;
            for (var j = 0; j < 10; j++) this.cellN[j]._it.setColor(tc);
        }
    },

    /* ── trạm ───────────────────────────────────────────────────────────────────────────────────────────────── */

    _syncStations: function () {
        var G = this.G;
        for (var i = 0; i < G.st.length; i++) {
            var st = G.st[i], n = this.stN[i], job = st.jobs[0] || null;
            var key = job ? (job.done ? 'd' : 'c') + job.in : '';
            if (key !== n._ck) {
                n._ck = key;
                if (job) {
                    var f = BPArt.frame('it_' + (job.done ? job.out : job.in)), nk = n._k || 1;
                    var c0 = this._stItemK(job.done ? job.out : job.in) * (n._oil ? BPG.FRY_K : 1), cq = 1;
                    n._cookAt = null;
                    n._cookId = job.done ? job.out : null;
                    var DO = job.done && BPG.DONE_OV[n._id] && BPArt.frame(BPG.DONE_OV[n._id].f) ? BPG.DONE_OV[n._id] : null;
                    if (DO) {                                     // lớp phủ đầy trong vật chứa vẽ liền trạm, px trạm
                        f = BPArt.frame(DO.f);
                        c0 = 1;
                        n._cookAt = [n._sp.getPositionX() + DO.at[0], n._sp.getPositionY() + DO.at[1]];
                        n._cook.setPosition(n._cookAt[0], n._cookAt[1]);
                    } else if (job.done && (BPG.SURF[n._id] || (BPShops.art.mouth || {})[n._id])) {   // vỉ / thớt / bát bột / trạm tiệm 2-3: món chín nằm giữa mặt trạm
                        var Pd = this._stPlace(n._id, 'it_' + job.out, true);
                        c0 = Pd.k;
                        cq = Pd.q;
                        n._cookAt = [Pd.x, Pd.y];
                        n._cook.setPosition(Pd.x, Pd.y);
                    } else n._cook.setPosition(n._cook._x0, n._cook._y0);
                    if (f) n._cook.setSpriteFrame(f);
                    n._cook.stopAllActions();
                    n._cook.setOpacity(255);
                    n._cook.setScale(c0, c0 * cq);
                    n._sp.stopAllActions();
                    n._sp.setScale(1);
                    if (!job.done) {
                        // trạm có phần động thì diễn, không thì giữ kiểu cũ (icon ở miệng + trạm nhún)
                        var live = this._stStart(n, job.in, job);
                        n._F.on = live;
                        n._cook.setVisible(!live);
                        if (live) n.runAction(cc.sequence(cc.scaleTo(0.08, 1.06 * nk, 0.94 * nk), cc.scaleTo(0.12, nk, nk)));
                        // 24/11: trạm có hoạt cảnh thật thì đứng yên (hình trạm co giãn 3 % làm lệch môi phễu / bột trong phễu / cốc
                        // dưới vòi 3-4 px so với hình trạm); chỉ trạm kiểu cũ (icon ở miệng) mới nhún
                        if (!live) n._sp.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.3, 1.03, 0.97), cc.scaleTo(0.3, 0.98, 1.02))));
                    } else {
                        this._stEnd(n, true);
                        n._cook.setVisible(true);
                        // món nằm trong vật chứa vẽ liền trạm, sát vòi (bát cối xay, cốc máy pha): đứng yên đúng cỡ cuối hoạt cảnh
                        // (anh 24/11 "đống cafe scale ra nên nhìn đáy lửng và đỉnh đè vào vòi": bung 1,24 + phập phồng
                        // quanh tâm làm đáy nhấc khỏi bệ, đỉnh đâm vào vòi); báo xong bằng BPFx.ding của _stEnd
                        if (!BPG.DONE_STILL[n._id]) {
                            n._cook.setScale(0.1);
                            // chín: bật lên nảy (back-out) rồi phập phồng nhẹ + nhún lên xuống chờ lấy
                            n._cook.runAction(cc.sequence(cc.scaleTo(0.22, c0 * 1.24, c0 * cq * 1.24).easing(cc.easeBackOut()),
                                                          cc.scaleTo(0.1, c0, c0 * cq),
                                cc.callFunc(function (nd, k, kq) { return function () {
                                    nd._cook.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.4, k * 1.08, kq * 1.08).easing(cc.easeSineInOut()),
                                                                                    cc.scaleTo(0.4, k, kq).easing(cc.easeSineInOut()))));
                                }; }(n, c0, c0 * cq))));
                        }
                    }
                } else {
                    this._stEnd(n, false);
                    n._cook.stopAllActions();
                    // bột trong bát vẽ liền trạm (DONE_OV) mờ dần trong lúc bát thành phẩm hiện dần ra (múc sang bát), không tắt phụt
                    if (BPG.DONE_OV[n._id] && n._cook.isVisible()) {
                        n._cook.runAction(cc.sequence(cc.fadeOut(BPG.DONE_OV[n._id].fade), cc.callFunc(function (nd) {
                            return function () { nd.setVisible(false); nd.setOpacity(255); };
                        }(n._cook))));
                    } else n._cook.setVisible(false);
                    n._sp.stopAllActions();
                    n._sp.runAction(cc.scaleTo(0.1, 1));
                }
            }
            if (st.mix) this._syncHold(n, st);
            if (n._mx) this._mxFrame(n, st, job, this._dt || 0.016);
            n._ring.setVisible(!!job && !job.done);
            if (job && !job.done) {
                var pc = Math.min(100, 100 * job.el / Math.max(0.01, job.dur));
                n._pt.setPercentage(pc);
                if (n._pt2) {                                      // gần xong: ruột cam
                    var late = pc >= BPG.CKBAR.late;
                    if (late !== !!n._late) { n._late = late; n._pt2.setVisible(late); n._pt.setVisible(!late); }
                    if (late) n._pt2.setPercentage(pc);
                }
                if (!n._mx) this._stTick(n, job, this._dt || 0.016);
            }
        }
    },

    /** Đĩa quầy chờ: món có giá đỡ (BPG.STAND[đế]) -> dựng đế thẳng cắm vào cốc giá; gốc node = đáy chân giá. */
    _standUp: function (n) {
        var S = BPG.STAND[n._baseId], b = n._base, i;
        if (!S || !b) return;
        var z = BPArt.size('ds_' + n._baseId);
        b.setAnchorPoint(S.mo[0] / z.w, S.mo[1] / z.h);      // xoay quanh tâm miệng ốc
        b.setPosition(S.mo[0] - z.w / 2, S.mo[1]);
        b.setRotation(S.rot);
        // mũi ốc (thẳng dưới tâm miệng len px) xuống dưới mặt miệng cốc tin px; giá đứng giữa gốc node
        var dx = z.w / 2 - S.mo[0], dy = S.rim - (S.mo[1] - S.len + S.tin), ch = n.getChildren();
        for (i = 0; i < ch.length; i++) ch[i].setPosition(ch[i].getPositionX() + dx, ch[i].getPositionY() + dy);
        var bk = BPArt.image(S.f), fr = BPArt.image(S.ff || S.f), hz = bk.getContentSize();
        if (!S.ff) fr.setTextureRect(cc.rect(0, S.cut, hz.width, hz.height - S.cut));
        bk.setAnchorPoint(0.5, 0);
        fr.setAnchorPoint(0.5, 0);
        bk.setScale(S.k);
        fr.setScale(S.k);
        n.addChild(bk, -1);
        n.addChild(fr, 1);                                   // trên ốc (đế z 0), dưới viên kem / lớp phủ (z 5+)
        n._stand = [bk, fr];
        n._fh += dy;
        n._fw = Math.max(n._fw + 2 * Math.abs(dx), hz.width * S.k);
        n._fb = S.foot;
    },

    /** Giao món có giá đỡ: giá ở lại đĩa mờ dần (bản sao trên lớp kệ), món bay lên khách không kèm giá. */
    _standOff: function (n) {
        if (!n._stand) return;
        var S = BPG.STAND[n._baseId], g = BPArt.image(S.f);
        g.setAnchorPoint(0.5, 0);
        g.setScale(S.k * n.getScale());
        g.setPosition(n.getPositionX(), n.getPositionY());
        if (n.getParent()) n.getParent().addChild(g, n.getLocalZOrder());
        g.runAction(cc.sequence(cc.fadeOut(0.25), cc.removeSelf(true)));
        for (var i = 0; i < n._stand.length; i++) n._stand[i].removeFromParent(true);
        n._stand = null;
    },

    /* ── kệ (đĩa) ───────────────────────────────────────────────────────────────────────────────────────────── */

    _plateRebuild: function (p) {
        var old = this.plates[p.id], fd = this._foodDraw(p.has), n, pos;
        if (fd) {
            var Sh = BPG.FOOD.shelf, s = BPLayout.shelf[Math.min(3, p.pos)];
            n = this._foodNode(p.has, fd);
            this._standUp(n);
            n._k0 = Math.min(Sh.k, Sh.w / n._fw, Sh.h / n._fh);
            n.setScale(n._k0);
            var wc = s[1] + Sh.plateDy + Sh.well[1], fb = Math.min(n._fh, Sh.R * (n._fb || n._fw)) * n._k0;
            pos = cc.p(s[0] + Sh.well[0], wc - fb / 2);     // gốc node = đáy món
        } else {
            n = this._dishNode(p.has, BPG.SHELF_K);
            n._k0 = BPG.SHELF_K;
            pos = this._shelfF(p.pos);
        }
        n.setPosition(pos);
        this.L.shelf.addChild(n);
        if (old) old.removeFromParent(true);
        this.plates[p.id] = n;
        return n;
    },

    /* ── khách ──────────────────────────────────────────────────────────────────────────────────────────────── */

    _charOf: function (c) {
        var S = this._cset;
        if (c.kind === 2) return S ? S.boss : 'ogre';
        if (c.kind === 1) return S ? S.courier : 'owl';
        var L = S ? S.chars : BPG.CHARS;
        return L[(this.day * 3 + c.i * 5) % L.length];
    },

    /** Giọng khách: khách tiệm 2-3 mượn giọng khách tiệm 1 cùng vai (BPG.VOICE). */
    _voiceOf: function (c) { var ch = this._charOf(c); return BPG.VOICE[ch] || ch; },

    _custFit: function (ch) { return BPG.CUST_FIT[ch] || [0.5, 0, 1]; },

    /** Vai khách: boss (ogre gọi một mình) | courier (cú đưa thư) | hurry (khách thường có giờ chờ) | normal. */
    _role: function (c) { return c.kind === 2 ? 'boss' : (c.kind === 1 ? 'courier' : (c.wait > 0 ? 'hurry' : 'normal')); },

    /** Nét mặt nền theo vai (bỏ qua lúc đang reo vui khi nhận món). */
    _mood: function (c) {
        var n = this.custs[c.i];
        if (!n || n._face === 1 || c.state === 'leave' || c.state === 'gone') return;
        var r = this._role(c);
        this._face(c, r === 'hurry' || (c.wait > 0 && (c.state === 'ready' || c.state === 'timeout') && c.emo <= 2) ? 2 : 0);
    },

    /** Ghế của khách: chân đứng trên mặt quầy (theo nền quầy), cỡ theo độ phóng quầy kz (khách chờ phóng ít hơn). */
    _seatPos: function (c) {
        var S = BPLayout.seat, q, yMax = BPLayout.bg.bandBot + BPG.COUNTER_EDGE - BPG.SEAT_SINK;
        if (this.seatOf[c.i] !== undefined) {
            q = S.order[this.seatOf[c.i]];
            return this._custInX(c, { p: [this._xb(q[0], this._kx()), this._yb(Math.min(q[1], yMax))], k: this.kz * this._custFit(this._charOf(c))[2] });
        }
        var w = this.G.waiting.indexOf(c);
        if (w < 0) w = 2;
        q = S.wait[Math.min(2, w)];
        return this._custInX(c, { p: [q[0], this._yb(Math.min(q[1], yMax))],
                 k: BPG.WAIT_K * this._custFit(this._charOf(c))[2] * (1 + (this.kz - 1) * BPG.WAIT_ZOOM) });
    },

    /** Kẹp tâm khách (chỗ ghế r.p ở cỡ r.k) cho cả khung nguồn khách nằm trong khung ngang 0..1080 (cách mép CUST_EDGE). */
    _custInX: function (c, r) {
        var ch = this._charOf(c), sz = BPArt.size('cu_' + ch + '_0'), a = this._custFit(ch)[0], E = BPG.CUST_EDGE;
        r.p[0] = Math.max(E + a * sz.w * r.k, Math.min(1080 - E - (1 - a) * sz.w * r.k, r.p[0]));
        return r;
    },

    _custNode: function (c) {
        var n = this.custs[c.i];
        if (n) return n;
        var ch = this._charOf(c);
        n = new cc.Node();
        var sp = BPArt.sprite('cu_' + ch + '_0'), fit = this._custFit(ch);
        sp.setAnchorPoint(fit[0], fit[1]);                  // mặt giữa ghế, thân chạm quầy (CUST_FIT)
        n.addChild(sp);
        n._sp = sp; n._ch = ch; n._face = 0; n._hurry = this._role(c) === 'hurry';
        n._shown = 'cu_' + ch + '_0'; n._q = []; n._qt = 0; n._et = 0.35; n._first = true;
        var at = this._seatPos(c);
        n.setPosition(at.p[0], at.p[1]);
        n.setScale(at.k * 0.2);
        n.setOpacity(0);
        n.setCascadeOpacityEnabled(true);
        n.runAction(cc.spawn(cc.fadeIn(0.2), cc.scaleTo(0.25, at.k).easing(cc.easeBackOut())));
        sp.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.1, 1, 1.025).easing(cc.easeSineInOut()),
                                                  cc.scaleTo(1.1, 1, 1).easing(cc.easeSineInOut()))));
        n._at = at.p[0] + ',' + at.p[1];
        this.L.cust.addChild(n, c.kind === 2 ? 1 : 0);
        this.custs[c.i] = n;
        return n;
    },

    /** Đổi nét mặt khách: 0 chờ, 1 vui (reo 2 khung + nhảy), 2 sốt ruột (hậm hực). Khung lật ở _animCust. */
    _face: function (c, f) {
        var n = this.custs[c.i];
        if (!n || n._face === f) return;
        n._face = f;
        n._q = [];
        n._qt = 0;
        if (f === 1) {
            n._q = [['1b', 0.16], ['1', 0.14], ['1b', 0.16], ['1', 0.14], ['1b', 0.2]];
            this._hop(n, 18, 0.3);
            n._et = 1.6;
        } else if (f === 2) {
            n._q = [['2b', 0.5]];
            n._et = 1.8;
        } else {
            n._et = 1.2 + Math.random() * 1.5;
        }
        this._custFrame(n, BPG.FACE[f]);
    },

    /** Khung cu_<khách>_<đuôi>; khách chưa có khung animation thì về mặt gốc (b / w / t -> 0, 1b -> 1, 2b -> 2). */
    _custFrame: function (n, suf) {
        var nm = 'cu_' + n._ch + '_' + suf;
        if (nm === n._shown) return;
        var fr = BPArt.frame(nm) || BPArt.frame('cu_' + n._ch + '_' + BPG.FACE_BASE[suf]);
        n._shown = nm;
        if (fr) n._sp.setSpriteFrame(fr);
    },

    _hop: function (n, h, t) {
        n._sp.stopActionByTag(8);
        h = Math.min(h, BPG.SEAT_SINK * this.kbg * 0.9 / Math.max(0.1, n.getScale()));   // đáy hình không lộ khỏi quầy
        var a = cc.sequence(cc.moveTo(t * 0.45, 0, h).easing(cc.easeSineOut()), cc.moveTo(t * 0.55, 0, 0).easing(cc.easeSineIn()));
        a.setTag(8);
        n._sp.runAction(a);
    },

    /** Lật khung khách mỗi khung hình: hàng đợi bước [đuôi, giây] chạy hết thì về mặt nền của nét mặt; rảnh thì
     *  chớp mắt (2,2-4,5 s), thỉnh thoảng nhún / vẫy tay; vừa vào hàng thì vẫy chào; sốt ruột thì hậm hực từng hồi.
     *  Không dùng khung 't' (quay nghiêng: mỗi khách một hướng, anh 16/11 "lộn xộn hướng"). */
    _animCust: function (dt) {
        for (var k in this.custs) {
            if (!this.custs.hasOwnProperty(k)) continue;
            var n = this.custs[k], base = BPG.FACE[n._face];
            if (n._q.length || n._qt > 0) {
                n._qt -= dt;
                if (n._qt > 0) continue;
                if (n._q.length) {
                    var st = n._q.shift();
                    this._custFrame(n, st[0]);
                    n._qt = st[1];
                    continue;
                }
                this._custFrame(n, base);
                continue;
            }
            n._et -= dt;
            if (n._et > 0) continue;
            if (n._face === 0) {
                var r = Math.random();
                if (n._first) { n._first = false; n._q = [['w', 0.9]]; n._et = 1.5 + Math.random() * 1.5; }
                else if (r < 0.68) { n._q = [['b', 0.13]]; n._et = 2.2 + Math.random() * 2.3; }
                else if (r < 0.86) { n._q = [['b', 0.13]]; this._hop(n, 10, 0.32); n._et = 2.5 + Math.random() * 2; }
                else { n._q = [['w', 0.8]]; n._et = 3 + Math.random() * 2; }
            } else if (n._face === 2) {
                n._q = [['2b', 0.5]];
                if (n._hurry) {                                  // khách vội: dậm chân nhanh, hậm hực dày hơn
                    var HU = BPG.HURRY;
                    this._hop(n, HU.hop, HU.hopT);
                    n._et = HU.et[0] + Math.random() * HU.et[1];
                } else n._et = 1.8 + Math.random();
            } else {
                n._q = [['1b', 0.25]];
                this._hop(n, 10, 0.25);
                n._et = 1.4 + Math.random();
            }
        }
    },

    _syncCust: function () {
        var G = this.G, nw = G.waiting.length, tot = nw + G.ordering.length;
        for (var i = 0; i < tot; i++) {
            var c = i < nw ? G.waiting[i] : G.ordering[i - nw], n = this._custNode(c), at = this._seatPos(c);
            var key = (at.p[0] === n._ax && at.p[1] === n._ay) ? n._at : at.p[0] + ',' + at.p[1];
            // lớp theo chỗ (anh 16/11 "khách đơn 1 thì layer phải cao hơn đơn sau"): ghế đơn 1 trên cùng, rồi ghế đơn 2,
            // rồi hàng chờ từ đầu hàng; khách đang về giữ lớp cũ (trước: ai vào sau nằm trên)
            if (c.state !== 'leave' && c.state !== 'gone') {
                var z = this.seatOf[c.i] !== undefined ? 20 - this.seatOf[c.i] : 10 - Math.max(0, G.waiting.indexOf(c));
                if (n._z !== z) { n._z = z; n.setLocalZOrder(z); }
            }
            if (c.state === 'leave' || c.state === 'gone') {
                // khách đang về cũng theo quầy khi quầy dời (banner / Magic Hand), không thì đứng lại giữa bàn
                if (this._snapCust && key !== n._at) { n._at = key; n._ax = at.p[0]; n._ay = at.p[1]; n.setPosition(at.p[0], at.p[1]); }
                continue;
            }
            if (key !== n._at) {
                n._at = key; n._ax = at.p[0]; n._ay = at.p[1];
                n.stopActionByTag(7);
                if (this._snapCust) {                    // quầy vừa dời (banner): về ghế mới ngay
                    n.setPosition(at.p[0], at.p[1]);
                    n.setScale(at.k);
                } else {
                    var mv = cc.spawn(cc.moveTo(0.45, at.p[0], at.p[1]).easing(cc.easeSineInOut()), cc.scaleTo(0.45, at.k));
                    mv.setTag(7);
                    n.runAction(mv);
                }
            }
            this._mood(c);
        }
        this._snapCust = false;
    },

    _freeSeat: function () {
        var used = {};
        for (var k in this.seatOf) if (this.seatOf.hasOwnProperty(k)) used[this.seatOf[k]] = 1;
        return used[0] ? (used[1] ? 0 : 1) : 0;
    },

    /** Bong bóng gọi món của khách c (ghế s). */
    _bubble: function (c) {
        var s = this.seatOf[c.i];
        if (s === undefined) return;
        if (this.bubbles[s]) this.bubbles[s].removeFromParent(true);
        var B = BPLayout.bubble, T = BPG.BUB_TOP, n = c.orders.length, nm = n <= 1 ? 'bub1' : n === 2 ? 'bub2' : 'bub3';
        var rows = n > 3 ? 2 : 1, per = Math.ceil(n / rows), k = BPLayout.info.bubblePotion * (rows > 1 ? 0.62 : 1), i;
        // món ráp (tiệm đồ ăn): hình món trong bong bóng y như món trên quầy; cao quá thì dùng bong bóng cao
        var food = this._foodDraw(c.orders[0].p) ? this._bubFood(c, rows, per, nm) : null;
        // 4-5 món: món cao hơn rộng thì 1 hàng (cột hẹp) cho món to hơn 2 hàng (bị chặn theo chiều cao) -> lấy cách to hơn
        if (food && rows > 1) {
            var food1 = this._bubFood(c, 1, n, nm, food.ds);
            if (food1.k > food.k + 0.01) { food = food1; rows = 1; per = n; }
        }
        if (food && food.tall) nm += 'h';
        // đơn có phần thêm: nhãn dán to dưới lọ; số nhãn / hàng theo bề ngang dành cho mỗi đơn, quá 2 hàng thì nén
        var maxT = 0, lay = null;
        for (i = 0; i < n && !food; i++) maxT = Math.max(maxT, c.orders[i].p.length - 1);
        if (maxT > 0 && rows === 1) {
            var colW = n <= 1 ? T.colW1 : B.dx, tp = Math.max(2, Math.floor((colW - T.chip) / T.dx) + 1);
            if (Math.ceil(maxT / tp) > 2) tp = Math.ceil(maxT / 2);
            lay = { per: tp, colW: colW, tall: Math.ceil(maxT / tp) >= 2 };
            if (lay.tall && BPArt.has(nm + 'h')) nm += 'h';
            else lay.tall = false;
        }
        var node = new cc.Node(), bg = BPArt.sprite(nm), hb = n <= 1 ? 'bub1' : n === 2 ? 'bub2' : 'bub3';
        node.addChild(bg, 0);
        node._w0 = BPArt.size(nm).w;
        node._h0 = BPArt.size(nm).h;
        node._hb = BPArt.size(hb).h;                     // cao bong bóng thường: bong bóng cao giữ mép dưới (đuôi) như nó
        // khách có giờ chờ: đồng hồ kiên nhẫn (PAT.d, tâm PAT.at[1] dưới mép trên) nhô trên bóng — tính vào chỗ né HUD
        // (cỡ lúc phập phồng sắp hết giờ PAT.pulse + chiều cao thật của khung đồng hồ — trước PAT.d / 2: núm lố HUD 2,7 px)
        var Dz = BPArt.frame('pt_dial') ? BPArt.size('pt_dial') : null;
        node._hx = c.wait > 0 && Dz ? Math.max(0, BPG.PAT.d * Dz.h / Math.max(1, Dz.w) * BPG.PAT.pulse / 2 - BPG.PAT.at[1]) : 0;
        // ... và nhô sang TRÁI bóng (tâm cách mép trái PAT.at[0]) — tính vào kẹp mép trái màn (20/11: bóng boss sát mép
        // trái máy 21:9, đồng hồ lòi ra ngoài 37 px)
        node._hxL = c.wait > 0 && Dz ? Math.max(0, BPG.PAT.d * BPG.PAT.pulse / 2 - BPG.PAT.at[0]) : 0;
        node._born = true;
        node._c = c;
        node._k = this._bubK(node, s);
        this._placeBubble(node, s);
        node.setPositionX(this._bubX(s));
        node._items = [];
        node._food = !!food;
        node._tall = !!(food && food.tall);
        if (food) {
            var Fb = BPG.FOOD.bub, dyT = food.tall ? -(node._h0 - node._hb) / 2 : 0;
            for (i = 0; i < n; i++) {
                var fr = Math.floor(i / per), fc = i - fr * per, fcnt = Math.min(per, n - fr * per), fd = food.ds[i];
                var fx = (fc - (fcnt - 1) / 2) * food.colX, fy = Fb.y0 + dyT + (rows - 1 - fr) * (food.mh * food.k + 6);
                fd.setScale(food.k);
                fd._k0 = food.k;
                fd.setPosition(fx, fy);
                node.addChild(fd, 1);
                node._items.push(this._doneMark(node, { d: fd }, fd._fw * food.k, fd._fh * food.k, !!c.orders[i].done));
            }
        }
        for (i = 0; i < n && !food; i++) {
            var r = Math.floor(i / per), col = i - r * per, cnt = Math.min(per, n - r * per);
            var d = this._dishNode(c.orders[i].p, k, true, lay);
            var dx = B.dx * (rows > 1 ? 0.7 : 1), kd = lay ? d._kp : k;
            // tâm lọ tính từ tâm khung (bong bóng cao: khung dài thêm, nội dung dàn theo khung cao)
            var py = lay ? (lay.tall ? T.pyT : T.py) : B.potY + (rows > 1 ? (r === 0 ? 30 : -34) : 0);
            d.setPosition((col - (cnt - 1) / 2) * dx, py);
            node.addChild(d, 1);
            // lọ: tâm ở giữa lọ (không phải chân) -> chân lọ ~ 42 px lọ dưới tâm
            node._items.push(this._doneMark(node, { d: d, foot: 42 * kd }, 70 * kd, 84 * kd, !!c.orders[i].done));
        }
        node.setScale(0.2 * node._k);
        // bung xong: banner / Magic Hand / bóng kia đổi cỡ đích lúc đang bung thì về cỡ + chỗ hiện tại (không thì to mãi)
        var me = this;
        var grow = cc.sequence(cc.scaleTo(0.22, node._k).easing(cc.easeBackOut()), cc.callFunc(function () {
            node._born = false;
            if (me.bubbles[s] !== node) return;
            var k0 = node.getScale();
            node._k = me._bubK(node, s);
            me._placeBubble(node, s);
            if (Math.abs(k0 - node._k) > 0.005) {
                node.setScale(k0);
                var fix = cc.scaleTo(0.12, node._k);
                fix.setTag(13);
                node.runAction(fix);
            }
            me._layoutBubbles();
        }));
        grow.setTag(12);
        node.runAction(grow);
        this.L.bub.addChild(node);
        this.bubbles[s] = node;
        node._cust = c.i;
        this._layoutBubbles();
    },

    /** Món ráp trong bong bóng: dựng hình từng đơn, một cỡ chung cho cả bong bóng (vừa cột + vừa cao, bong bóng cao
     *  khi món cao mà cỡ thường phải thu nhiều). */
    _bubFood: function (c, rows, per, nm, ds0) {
        var Fb = BPG.FOOD.bub, n = c.orders.length, ds = [], mw = 1, mh = 1, i;
        for (i = 0; i < n; i++) {
            var D = this._foodDraw(c.orders[i].p) || this._foodDraw(c.orders[0].p), d = ds0 ? ds0[i] : this._foodNode(c.orders[i].p, D);
            ds.push(d);
            mw = Math.max(mw, d._fw);
            mh = Math.max(mh, d._fh);
        }
        var wide = rows > 1 || per > 3;                  // 2 hàng hoặc 1 hàng 4-5 món: cột chia đều Fb.w2
        var colX = wide ? Math.min(BPLayout.bubble.dx, Fb.w2 / per) : BPLayout.bubble.dx;
        var colW = per <= 1 ? Fb.w1 : wide ? colX * 0.95 : Fb.wN;
        function kAt(H) { return Math.min(Fb.k, colW / mw, (H - (rows - 1) * 6) / rows / mh); }
        var tall = kAt(Fb.hT) > kAt(Fb.h) + 0.02 && BPArt.has(nm + 'h');
        return { ds: ds, k: kAt(tall ? Fb.hT : Fb.h), tall: tall, mh: mh, colX: colX };
    },

    /**
     * Dấu tích của món trong bong bóng (BPG.DONE): it.d = hình món (chân giữa ở vị trí node, lọ: it.foot = chân dưới tâm),
     * w / h = bề ngang / cao món (px bong bóng). done = món đã giao lúc dựng bong bóng -> tối + tích hiện sẵn. Trả it.
     */
    _doneMark: function (node, it, w, h, done) {
        var D = BPG.DONE, d = it.d, chk = BPArt.image('bp_tick.webp'), cz = chk.getContentSize();
        var tw = Math.max(D.tmin, Math.min(D.tmax, w * D.tw)), fy = d.getPositionY() - (it.foot || 0);
        chk.setAnchorPoint(D.ax, D.ay);
        chk.setPosition(d.getPositionX(), fy + h * D.cy);
        chk._k = tw / Math.max(1, cz.width);
        chk.setScale(chk._k);
        chk.setVisible(done);
        node.addChild(chk, 2);
        it.chk = chk;
        it.w = w;
        it.h = h;
        it.fy = fy;
        if (done) { it.done = true; this._dimTree(d, 0); }
        return it;
    },

    /** Tối món: nhân màu DONE.dim vào TỪNG sprite của cây món (giữ màu riêng từng mảnh; không dựa cascade). t = 0: ngay. */
    _dimTree: function (n, t) {
        var D = BPG.DONE.dim, c = n.getColor ? n.getColor() : null;
        if (c && !n._dimmed) {
            n._dimmed = true;
            var r = Math.round(c.r * D[0] / 255), g = Math.round(c.g * D[1] / 255), b = Math.round(c.b * D[2] / 255);
            if (t > 0) n.runAction(cc.tintTo(t, r, g, b));
            else n.setColor(cc.color(r, g, b));
        }
        var ch = n.getChildren ? n.getChildren() : null;
        for (var i = 0; ch && i < ch.length; i++) this._dimTree(ch[i], t);
    },

    /** Món vừa giao chạm bong bóng: quầng vàng nhạt SAU món + vài sao nhỏ, món tối dần, dấu tích bật lên (BPG.DONE). */
    _itemDone: function (b, it) {
        var D = BPG.DONE, d = it.d, self = this, cx = d.getPositionX(), cy = it.fy + it.h * 0.5;
        var gl = BPArt.frame('fx_glow') ? BPArt.sprite('fx_glow') : null;
        if (gl) {
            var gs = gl.getContentSize(), gk = D.glow * it.w / Math.max(1, gs.width);
            gl.setPosition(cx, cy);
            gl.setColor(cc.color(D.glowCol[0], D.glowCol[1], D.glowCol[2]));
            gl.setOpacity(0);
            gl.setScale(gk * 0.5);
            b.addChild(gl, 0);                                     // cùng z nền bóng, thêm sau -> trên nền, dưới món (z 1)
            gl.runAction(cc.sequence(cc.spawn(cc.fadeTo(0.14, D.glowOp), cc.scaleTo(0.3, gk).easing(cc.easeSineOut())),
                                     cc.delayTime(Math.max(0, D.glowT - 0.14 - 0.5)), cc.fadeOut(0.5), cc.removeSelf(true)));
        }
        for (var q = 0; q < 4; q++) {                              // sao nhỏ lấp lánh quanh món (hoà thường: nền bóng sáng)
            var a = (q + 0.3) / 4 * Math.PI * 2;
            BPFx.shot(b, 'fx_star4', cx + Math.cos(a) * it.w * 0.42, cy + Math.sin(a) * it.h * 0.42,
                      { k0: 0.1, k1: 0.26, t: 0.55, z: 2, fade: 0.5, rot: 60, delay: 0.05 * q, col: cc.color(255, 206, 90) });
        }
        var chk = it.chk;
        chk.setVisible(true);
        chk.setScale(0.01);
        chk.runAction(cc.sequence(cc.delayTime(D.dimAt), cc.scaleTo(0.22, chk._k).easing(cc.easeBackOut())));
        d.runAction(cc.sequence(cc.delayTime(D.dimAt), cc.callFunc(function () { self._dimTree(d, D.dimT); })));
    },

    /** Chỗ chữ khen của khách c: giữa khách, ngang trán / mũ (WOW.custY x cao hình khách). null = khách không còn. */
    _custWordAt: function (c) {
        var cn = this.custs[c.i];
        if (!cn || !cn._sp) return null;
        var h = (cn._sp.getContentSize().height || 300) * cn.getScale();
        return cc.p(cn.getPositionX(), cn.getPositionY() + h * BPG.WOW.custY);
    },

    /** Chạm điểm p (stage) trúng món nào trong bong bóng (món ráp) thì bật / tắt cột nguyên liệu của món đó. */
    _recipeAt: function (p) {
        for (var s = 0; s < 2; s++) {
            var b = this.bubbles[s];
            if (!b || !b._food || b._born) continue;
            var k = b.getScale(), bx = b.getPositionX(), by = b.getPositionY();
            for (var i = 0; i < b._items.length; i++) {
                var d = b._items[i].d, kd = d._k0 * k, x = bx + d.getPositionX() * k, y = by + d.getPositionY() * k;
                var hw = Math.max(d._fw * kd, 80 * k) / 2, h = Math.max(d._fh * kd, 90 * k);
                if (Math.abs(p.x - x) <= hw && p.y >= y - 14 * k && p.y <= y + h) { this._recipeToggle(b, i); return true; }
            }
        }
        return false;
    },

    /** Mảnh của đơn theo thứ tự hiện trong cột: đế trước, rồi phần thêm (burger theo thứ tự tầng chuẩn). */
    _recipeList: function (pieces) {
        var D = this._foodDraw(pieces), base = null, tops = [];
        for (var i = 0; i < pieces.length; i++) {
            if (!base && D && D.base.indexOf(pieces[i]) >= 0) base = pieces[i];
            else tops.push(pieces[i]);
        }
        if (D && D.stack) tops = this._stackOrder(tops, D.stack);
        // thành phẩm máy ghép (sinh tố, sữa lắc) -> nguyên liệu vào máy theo công thức mix (anh 24/11 "cốc sinh tố khi click vào
        // vẫn là cốc sinh tố (ko ra nguyên liệu cần chuẩn bị)")
        var L = base ? [base].concat(tops) : tops, out = [];
        for (i = 0; i < L.length; i++) out = out.concat(this._mixIns(L[i]) || [L[i]]);
        return out;
    },

    /** Nguyên liệu vào máy ghép ra mảnh id (mix của trạm tiệm đang chơi), null nếu id không phải thành phẩm máy ghép. */
    _mixIns: function (id) {
        var ST = (this.G.S && this.G.S.stations) || [];
        for (var i = 0; i < ST.length; i++) {
            var M = ST[i].mix || [];
            for (var j = 0; j < M.length; j++) if (M[j].out === id) return M[j].in.slice();
        }
        return null;
    },

    /** Hình món ô i của bong bóng b <-> cột nguyên liệu (icon mảnh, 1-2 cột, vừa khung món + lấn RECIPE.over). */
    _recipeToggle: function (b, i) {
        var it = b._items[i], Rc = BPG.RECIPE;
        if (it.done) return;
        if (it.rc) { this._recipeOff(it); return; }
        BPSound.play('click');
        var list = this._recipeList(this._orderOf(b, i) || []), n = list.length;
        if (!n) return;
        var d = it.d, Fb = BPG.FOOD.bub, kd = d._k0, q;
        var cols = n > Rc.per ? 2 : 1, rows = Math.ceil(n / cols), cy = (b._tall ? Fb.hT : Fb.h) / 2;
        // huy hiệu to nhất vừa cột cao H, 2 cột thì vừa bề ngang ô món
        var chip = Math.min(Rc.chip, Rc.H / rows * 1.1, cols > 1 ? (b._items.length > 1 ? Fb.wN : Fb.w1) / 2 : 999);
        var dxC = chip, dyC = chip * 0.9, cs = BPArt.size('fx_chip'), kc = chip / Math.max(1, cs.w);
        var rc = new cc.Node();
        rc.setPosition(d.getPosition());
        rc._icons = [];
        for (q = 0; q < n; q++) {
            // mỗi mảnh: icon trên huy hiệu tròn (nổi rõ cả khi cột lấn ra ngoài khung bong bóng), hàng dưới đè hàng trên
            var r = Math.floor(q / cols), cl = q - r * cols, cnt = Math.min(cols, n - r * cols), e = new cc.Node();
            e.setPosition((cl - (cnt - 1) / 2) * dxC, cy + (rows - 1) * dyC / 2 - r * dyC);
            e.setCascadeOpacityEnabled(true);
            var ch = BPArt.sprite('fx_chip');
            ch.setScale(kc);
            e.addChild(ch, 0);
            var nm = 'it_' + list[q], sz = BPArt.size(nm), ic = BPArt.sprite(nm);
            ic.setScale(chip * Rc.icon / Math.max(1, sz.w, sz.h));
            e.addChild(ic, 1);
            e.setScale(0.1);
            e.runAction(cc.sequence(cc.delayTime(0.03 * q), cc.scaleTo(0.16, 1).easing(cc.easeBackOut())));
            rc.addChild(e, 1 + r);
            rc._icons.push({ sp: e, id: list[q] });
        }
        b.addChild(rc, 3);
        it.rc = rc;
        it.rcT = Rc.t;
        d.stopActionByTag(31);
        var hide = cc.sequence(cc.scaleTo(0.12, kd * 0.2), cc.callFunc(function () { d.setVisible(false); }));
        hide.setTag(31);
        d.runAction(hide);
        this._syncRecipes(0);
    },

    _recipeOff: function (it) {
        if (!it.rc) return;
        it.rc.runAction(cc.sequence(cc.scaleTo(0.1, 0.2), cc.removeSelf(true)));
        it.rc = null;
        var d = it.d;
        d.stopActionByTag(31);
        d.setVisible(true);
        var show = cc.scaleTo(0.16, d._k0).easing(cc.easeBackOut());
        show.setTag(31);
        d.runAction(show);
    },

    /** Đơn ô i của bong bóng b (khách đang gọi món). */
    _orderOf: function (b, i) {
        var G = this.G;
        for (var q = 0; q < G.ordering.length; q++) {
            var c = G.ordering[q];
            if (c.i === b._cust) return c.orders[i] ? c.orders[i].p : null;
        }
        return null;
    },

    /** Mỗi khung: cột nguyên liệu đang mở — mảnh đã nằm trên đĩa của đơn thì mờ (RECIPE.dim), hết giờ / đơn xong thì
     *  về hình món. */
    _syncRecipes: function (dt) {
        var G = this.G, Rc = BPG.RECIPE;
        for (var s = 0; s < 2; s++) {
            var b = this.bubbles[s];
            if (!b || !b._food) continue;
            var cust = null, q;
            for (q = 0; q < G.ordering.length; q++) if (G.ordering[q].i === b._cust) cust = G.ordering[q];
            for (var i = 0; i < b._items.length; i++) {
                var it = b._items[i];
                if (!it.rc) continue;
                it.rcT -= dt;
                var ord = cust && cust.orders[i];
                if (it.rcT <= 0 || !ord || ord.done) { this._recipeOff(it); continue; }
                var have = {};
                for (q = 0; q < G.plates.length; q++) {
                    if (G.plates[q].ord !== ord) continue;
                    var h = G.plates[q].has;
                    for (var j = 0; j < h.length; j++) have[h[j]] = (have[h[j]] || 0) + 1;
                }
                for (q = 0; q < it.rc._icons.length; q++) {
                    var e = it.rc._icons[q], got = have[e.id] > 0;
                    if (got) have[e.id]--;
                    e.sp.setOpacity(got ? Rc.dim : 255);
                }
            }
        }
    },

    /** Cỡ đích khi món bay từ quầy vào bong bóng (đúng cỡ hình món trong bong bóng). */
    _bubbleItemK: function (c, oi) {
        var s = this.seatOf[c.i], b = s !== undefined ? this.bubbles[s] : null;
        if (!b || !b._food || !b._items[oi]) return BPLayout.info.bubblePotion;
        return b.getScale() * (b._items[oi].d._k0 || b._items[oi].d.getScale());
    },

    /** x tâm bong bóng ghế s: lệch từ ghế như mockup, phóng theo quầy. */
    _bubX: function (s) {
        var B = BPLayout.bubble, S = BPLayout.seat.order[s];
        return this._xb(S[0], this._kx()) + (B.c[s][0] - S[0]) * this.kz;
    },

    /** y + cỡ bong bóng ghế s theo quầy hiện tại (tâm khung đo trên mockup, dời theo ghế, phóng kz). */
    /* ── khách đặc biệt ──────────────────────────────────────────────────────────────────────────────────── */

    /** Khách vừa gọi món: boss nhuộm bong bóng + ruy băng; loại khách lần đầu cả game -> thẻ giới thiệu (bàn đứng). */
    _custSpecial: function (c) {
        var s = this.seatOf[c.i], b = s === undefined ? null : this.bubbles[s], self = this;
        if (c.kind === 2 && b) {
            var t = BPG.PAT.bossTint;
            b.getChildren()[0].setColor(cc.color(t[0], t[1], t[2]));
            this._bossAlert();
        }
        var type = c.kind === 2 ? 'boss' : (c.kind === 1 ? 'courier' : (c.wait > 0 ? 'hurry' : null));
        if (!type || this.tut || this.prof.tut['cu_' + type] || (this.intro && this.intro.q.indexOf(type) >= 0)) return;
        // anh 24/11 "hướng dẫn nhưng ko hiện đồng hồ": cả 3 thẻ (vội / giao hàng / trùm) dạy VÒNG GIỜ, mà lúc rush (băng hết
        // hàng: giờ khách đứng, vòng ẩn — _syncPatience) màn không có vòng -> chưa giới thiệu, gặp lại lúc có vòng mới giới thiệu
        if (this.G.rush || !(c.wait > 0)) return;
        if (!this.intro) this.intro = { q: [], card: null, cardT: 0 };
        this.intro.q.push(type);
        this.G.hold++;                                      // đồng hồ khách đứng ngay (thẻ hiện sau khi bong bóng bung)
        this._tutFreeze = true;                             // bàn đứng + chặn chạm tới khi thẻ đóng (máy thật: boss kịp được
                                                            // phục vụ trong lúc ruy băng chạy, thẻ hiện khi ogre đã đi)
        var wait = c.kind === 2 ? BPG.PAT.ribT : BPG.INTRO.delay;
        this.runAction(cc.sequence(cc.delayTime(wait), cc.callFunc(function () { self._introCust(c, type); })));
    },

    _introCust: function (c, type) {
        var I = this.intro, self = this;
        if (!I || this.over) return;
        if (I.card) {                                       // thẻ trước còn mở: chờ
            this.runAction(cc.sequence(cc.delayTime(0.3), cc.callFunc(function () { self._introCust(c, type); })));
            return;
        }
        var bp = this.seatOf[c.i] === undefined ? null : this.bubbles[this.seatOf[c.i]];
        if (c.state === 'leave' || c.state === 'gone' || !bp || !this.custs[c.i] || this.G.rush || !bp._pat || !bp._pat.isVisible()) {
            this._introDone(type);                          // khách đã đi / vòng giờ không hiện: bỏ thẻ, lần sau gặp lại vẫn giới thiệu
            return;
        }
        var spot = this._custSpot(c), o = { spot: spot };
        var b = this.bubbles[this.seatOf[c.i]];
        if (b && b._pat) {                                  // tay chỉ vào đồng hồ
            var wp = b._pat.convertToWorldSpace(cc.p(0, 0)), sp = this.stage.convertToNodeSpace(wp);
            o.hand = cc.p(sp.x + BPG.INTRO.hand[0], sp.y + BPG.INTRO.hand[1]);
        }
        BPSound.play('newthing');
        this._card(I, ((BPText.introShop[this.shop.id] || {})[type]) || BPText.intro[type], o, function () {
            self.prof.tut['cu_' + type] = true;
            BPSave.flush();
            self._introDone(type);
        });
    },

    _introDone: function (type) {
        var I = this.intro;
        if (!I) return;
        I.q.splice(I.q.indexOf(type), 1);
        this.G.hold = Math.max(0, this.G.hold - 1);
        if (!I.q.length) this.intro = null;
        this._tutFreeze = !!(this.tut && this.tut.card) || !!(this.intro && (this.intro.card || this.intro.q.length));
    },

    /** Vùng soi quanh khách c + bong bóng đơn + đồng hồ (toạ độ stage). */
    _custSpot: function (c) {
        var cn = this.custs[c.i], bn = this.bubbles[this.seatOf[c.i]], pad = BPG.INTRO.pad, self = this;
        var sps = [cn && cn._sp, bn && bn.getChildren()[0], bn && bn._pat], x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (var i = 0; i < sps.length; i++) {                // góc hình (toạ độ riêng) -> thế giới -> stage
            var sp = sps[i];
            if (!sp) continue;
            var cs = sp.getContentSize(), q = [cc.p(0, 0), cc.p(cs.width, cs.height)];
            if (sp === (bn && bn._pat)) { var rr = (sp._dial || sp.getChildren()[0]).getContentSize(); q = [cc.p(-rr.width / 2, -rr.height / 2), cc.p(rr.width / 2, rr.height / 2)]; }
            for (var j = 0; j < 2; j++) {
                var w = self.stage.convertToNodeSpace(sp.convertToWorldSpace(q[j]));
                x0 = Math.min(x0, w.x); y0 = Math.min(y0, w.y); x1 = Math.max(x1, w.x); y1 = Math.max(y1, w.y);
            }
        }
        return { x0: Math.max((1080 - this.WW) / 2, x0 - pad), y0: y0 - pad, x1: Math.min((1080 + this.WW) / 2, x1 + pad),
                 y1: Math.min(this.HH, y1 + pad) };
    },

    /** Ruy băng "BOSS!" bung giữa vùng khách, nháy rồi tan (gốc: nháy bossAlert 0,8 s khi boss vào). */
    /** Trùm ra bàn (strong) / trùm sắp hết kiên nhẫn: rung cả bàn tắt dần + viền đỏ quanh màn hình loé rồi tan + rung máy. */
    _bossThreat: function (strong) {
        var D = BPG.THREAT, st = this.stage, f = strong ? 1 : D.soft, seq = [], i;
        if (!st.getActionByTag(41)) st._p0 = st.getPosition();
        var p0 = st._p0, a = D.shake * this.K * f;
        st.stopActionByTag(41);
        for (i = 0; i < D.n; i++) {
            var k = 1 - i / D.n;
            seq.push(cc.moveTo(D.dt, p0.x + (i % 2 ? -a : a) * k, p0.y + ((i % 3) - 1) * a * 0.5 * k));
        }
        seq.push(cc.moveTo(D.dt, p0.x, p0.y));
        var act = cc.sequence(seq);
        act.setTag(41);
        st.runAction(act);
        BPSound.vibrate(D.vib * f);
        var v = this._vig;
        if (!v) {
            v = this._vig = BPArt.image('bp_vignette.webp');      // Codex vẽ (bp-art/fx22), 360 x 540 kéo phủ màn hình
            var vs = v.getContentSize();
            v.setPosition(540, this.HH / 2);
            v.setScale((this.WW + 8) / Math.max(1, vs.width), (this.HH + 8) / Math.max(1, vs.height));
            this.L.tut.addChild(v, 0);
        }
        v.stopAllActions();
        v.setOpacity(0);
        v.setVisible(true);
        v.runAction(cc.sequence(cc.fadeTo(0.15, D.op * f), cc.fadeTo(0.3, D.op * f * 0.45), cc.fadeTo(0.3, D.op * f),
                                cc.fadeOut(strong ? 0.9 : 0.6), cc.callFunc(function () { v.setVisible(false); })));
    },

    _bossAlert: function () {
        this._bossThreat(true);
        if (!BPArt.frame('boss_rib')) return;
        var P = BPG.PAT, n = new cc.Node(), rib = BPArt.sprite('boss_rib'), rs = rib.getContentSize();
        rib.setScale(P.ribW / Math.max(1, rs.width));
        n.addChild(rib, 0);
        var R = BPUiLayout.at.boss_rib_c || [0, 0];         // tâm dải tím trống giữa ruy băng so với tâm hình (bp_ui7 đo)
        var l = BPUi.olabel(BPText.ui.boss, P.ribSize, { edge: [70, 10, 70] });
        l.setPosition(R[0] * rib.getScaleX(), R[1] * rib.getScaleY() - BPUi.CAP_DY * P.ribSize);
        BPUi.fitW(l, P.ribW * 0.62);
        n.addChild(l, 1);
        n.setPosition(540, this.HH * P.ribY);
        n.setScale(0.2);
        this.L.tut.addChild(n, 1);
        BPSound.play('hard');
        n.runAction(cc.sequence(cc.scaleTo(0.3, 1).easing(cc.easeBackOut()),
                                cc.repeat(cc.sequence(cc.fadeTo(0.2, 150), cc.fadeTo(0.2, 255)), 2),
                                cc.delayTime(P.ribT - 1.1), cc.spawn(cc.fadeOut(0.3), cc.moveBy(0.3, 0, 40)), cc.removeSelf(true)));
        n.setCascadeOpacityEnabled(true);
    },

    /** Đồng hồ kiên nhẫn trên bong bóng của khách có giờ chờ: vòng chạy ngược theo giờ còn, màu + mặt theo cảm xúc. */
    _syncPatience: function () {
        var G = this.G, P = BPG.PAT;
        if (!BPArt.frame('pt_dial')) return;
        for (var i = 0; i < G.ordering.length; i++) {
            var c = G.ordering[i];
            if (!(c.wait > 0) || (c.state !== 'ready' && c.state !== 'timeout')) continue;
            var s = this.seatOf[c.i], b = s === undefined ? null : this.bubbles[s];
            if (!b) continue;
            var r = b._pat;
            if (!r) {
                r = new cc.Node();
                var dial = BPArt.sprite('pt_dial'), k = P.d / Math.max(1, dial.getContentSize().width);
                r.setScale(k);
                r.addChild(dial, 0);
                var pt = new cc.ProgressTimer(BPArt.sprite('pt_band'));
                pt.setType(cc.ProgressTimer.TYPE_RADIAL);
                pt.setReverseDirection(true);
                pt.setScale(P.band);
                r.addChild(pt, 1);
                var face = BPArt.sprite('pt_happy');
                face.setScale(P.d * P.face / k / Math.max(1, face.getContentSize().width));
                r.addChild(face, 2);
                r._pt = pt; r._face = face; r._emo = -1; r._k = k; r._dial = dial;
                r.setPosition(-b._w0 / 2 + P.at[0], b._h0 / 2 - P.at[1]);
                b.addChild(r, 6);
                b._pat = r;
            }
            var left = Math.max(0, 1 - c.el / c.wait) * 100;
            r._pt.setPercentage(left);
            r.setVisible(!G.rush);
            var emo = Math.max(1, Math.min(3, c.emo));
            if (r._emo !== emo) {
                r._emo = emo;
                var col = P.col[emo];
                r._pt.setColor(cc.color(col[0], col[1], col[2]));
                r._face.setSpriteFrame(BPArt.frame(emo === 3 ? 'pt_happy' : (emo === 2 ? 'pt_worry' : 'pt_angry')));
            }
            // trùm còn dưới THREAT.warn %: vòng nhấp nháy đỏ (quầng đỏ sau vòng + mặt vòng tint) + gầm 1 lần / khách
            var T = BPG.THREAT, bw = c.kind === 2 && left < T.warn && G.hold <= 0 && !G.rush;
            if (bw && !r._bw) {
                r._bw = true;
                if (!r._glow && BPArt.frame('fx_glow')) {
                    r._glow = BPArt.sprite('fx_glow');
                    r._glow.setColor(cc.color(T.glow[0], T.glow[1], T.glow[2]));
                    r._glow.setScale(P.d * 1.9 / r._k / Math.max(1, r._glow.getContentSize().width));
                    r.addChild(r._glow, -1);
                }
                if (r._glow) {
                    r._glow.setVisible(true);
                    var gl = cc.repeatForever(cc.sequence(cc.fadeTo(T.blink, 255), cc.fadeTo(T.blink, 50)));
                    gl.setTag(32);
                    r._glow.runAction(gl);
                }
                var tl = cc.repeatForever(cc.sequence(cc.tintTo(T.blink, T.tint[0], T.tint[1], T.tint[2]), cc.tintTo(T.blink, 255, 255, 255)));
                tl.setTag(33);
                r._dial.runAction(tl);
                if (!c._roar) {
                    c._roar = true;
                    BPSound.voice(this._voiceOf(c), false);
                    this._bossThreat(false);
                }
            } else if (!bw && r._bw) {
                r._bw = false;
                if (r._glow) { r._glow.stopActionByTag(32); r._glow.setVisible(false); }
                if (r._dial) { r._dial.stopActionByTag(33); r._dial.setColor(cc.color(255, 255, 255)); }
            }
            var warn = left < P.warn && G.hold <= 0;
            if (warn && !r._warn) {
                r._warn = true;
                var a = cc.repeatForever(cc.sequence(cc.scaleTo(0.18, r._k * P.pulse), cc.scaleTo(0.18, r._k)));
                a.setTag(31);
                r.runAction(a);
            } else if (!warn && r._warn) {
                r._warn = false;
                r.stopActionByTag(31);
                r.setScale(r._k);
            }
        }
    },

    _placeBubble: function (node, s) {
        node.setPositionY(this._bubY(node, s, node._k));
        node._w = node._w0 * node._k;
        if (!node._born) { node.stopActionByTag(13); node.stopActionByTag(11); node.setScale(node._k); node.setPositionX(node._x || node.getPositionX()); }
    },

    /** y tâm bong bóng ghế s ở cỡ k: mép dưới như mockup (phóng kz) + bubLift, nhưng không thấp hơn đỉnh đầu khách đang
     *  gọi món (khỏi đè mặt / mũ, anh 16/11) và không chạm đáy HUD (thiếu chỗ thì _bubK đã thu bóng; vẫn thiếu thì đè đầu). */
    _bubY: function (node, s, k) {
        var B = BPLayout.bubble, S = BPLayout.seat.order[s], sh = this.mhD * this.mhV;
        var cy = this._yb(S[1]) + (B.c[s][1] - S[1]) * this.kz - sh, hb = node._hb || node._h0;
        var bot = cy - hb * this.kz / 2 + this.bubLift, hd = this._bubHead(node);
        if (hd !== null && bot < hd) bot = hd;
        var top = this._hudTop(), hT = node._h0 + (node._hx || 0);
        if (bot + hT * k > top) bot = top - hT * k;
        return bot + node._h0 * k / 2 + sh;
    },

    _hudTop: function () { return this.HH - (this.ST || 0) - (this.hudH || BPLayout.bg.hudH) - 6; },

    /** Đỉnh đầu khách của bong bóng (stage, chưa cộng dời Magic Hand) — null nếu khách không còn ở ghế gọi món. */
    _bubHead: function (node) {
        var c = node._c;
        if (!c || this.seatOf[c.i] === undefined || c.state === 'leave' || c.state === 'gone') return null;
        var ch = this._charOf(c), f = this._custFit(ch);
        if (f.length < 5) return null;
        var at = this._seatPos(c), H = BPArt.size('cu_' + ch + '_0').h;
        return at.p[1] - this.mhD * this.mhV + (f[3] + f[4] * BPG.BUB_FIT.head) * H * at.k;
    },

    /** Cỡ đích bong bóng ghế s: <= kq; cùng bóng kia vừa khung ngang x0..x1; vừa chỗ giữa đỉnh đầu khách và HUD
     *  (không dưới kMin x kz — chỗ thiếu hơn nữa thì chịu đè đầu một chút). */
    _bubK: function (node, s) {
        var F = BPG.BUB_FIT, o = this.bubbles[1 - s], k = this.kq;
        var kW = (F.x1 - F.x0 - (o ? F.gap : 0)) / (node._w0 + (node._hxL || 0) + (o ? o._w0 + (o._hxL || 0) : 0));
        var hd = this._bubHead(node);
        if (hd !== null) k = Math.min(k, Math.max(F.kMin * this.kz, (this._hudTop() - hd) / (node._h0 + (node._hx || 0))));
        return Math.min(k, kW);
    },

    /** Hai bong bóng cùng lúc mà rộng (3 lọ) thì đẩy xa nhau cho khỏi đè, kẹp trong khung; một bóng thì về chỗ ghế. */
    _layoutBubbles: function () {
        var b = this.bubbles, F = BPG.BUB_FIT, xs = [this._bubX(0), this._bubX(1)], s, n;
        for (s = 0; s < 2; s++) if (b[s]) { b[s]._k = this._bubK(b[s], s); b[s]._w = b[s]._w0 * b[s]._k; }
        for (s = 0; s < 2; s++) if (b[s]) xs[s] = Math.max(F.x0 + b[s]._w / 2 + (b[s]._hxL || 0) * b[s]._k, Math.min(F.x1 - b[s]._w / 2, xs[s]));
        if (b[0] && b[1]) {
            var over = (xs[0] + b[0]._w / 2 + F.gap) - (xs[1] - b[1]._w / 2 - (b[1]._hxL || 0) * b[1]._k);   // đồng hồ bóng phải không đè bóng trái
            if (over > 0) { xs[0] -= over / 2; xs[1] += over / 2; }
            var lo = F.x0 + b[0]._w / 2 + (b[0]._hxL || 0) * b[0]._k, hi = F.x1 - b[1]._w / 2;
            if (xs[0] < lo) { xs[1] += lo - xs[0]; xs[0] = lo; }
            if (xs[1] > hi) { xs[0] -= xs[1] - hi; xs[1] = hi; }
        }
        for (s = 0; s < 2; s++) {
            n = b[s];
            if (!n) continue;
            var y = this._bubY(n, s, n._k);
            n._x = xs[s];
            if (n._born) { n.setPosition(xs[s], y); n._placed = 1; continue; }          // đang bung: cuối bung tự về cỡ đích
            if (Math.abs(n.getPositionX() - xs[s]) < 0.5 && Math.abs(n.getPositionY() - y) < 0.5 && Math.abs(n.getScale() - n._k) < 0.004) continue;
            n.stopActionByTag(11);
            n.stopActionByTag(13);
            if (!n._placed) { n._placed = 1; n.setPosition(xs[s], y); n.setScale(n._k); continue; }      // bóng vừa dựng: đặt thẳng
            var mv = cc.spawn(cc.moveTo(0.22, xs[s], y), cc.scaleTo(0.22, n._k)).easing(cc.easeSineOut());
            mv.setTag(11);
            n.runAction(mv);
        }
    },

    _bubbleItemPos: function (c, oi) {
        var s = this.seatOf[c.i], b = s !== undefined ? this.bubbles[s] : null;
        if (!b || !b._items[oi]) {
            var n = this.custs[c.i];
            return n ? cc.p(n.getPositionX(), n.getPositionY() + 200) : cc.p(540, 1300);
        }
        var d = b._items[oi].d, k = b.getScale();
        return cc.p(b.getPositionX() + d.getPositionX() * k, b.getPositionY() + d.getPositionY() * k);
    },

    /* ── bay ────────────────────────────────────────────────────────────────────────────────────────────────── */

    _endPos: function (e, isFrom) {
        var G = this.G, i;
        if (e.k === 'belt') {
            var lane = e.x * G.N - 0.5;
            return { p: cc.p(this._laneX(lane, e.row), this._rowY(e.row)), w: 'belt' };
        }
        if (e.k === 'cell' || e.k === 'cont' || e.k === 'lock') {
            i = e.ref ? e.ref.i : e.i;
            return { p: this._cellPos(i), w: 'cell' };
        }
        if (e.k === 'st') {
            i = e.ref ? e.ref.i : e.i;
            var mo = this._mouth(i, isFrom);
            if (!isFrom) mo = cc.p(mo.x, mo.y + BPG.ST_DROP * this._stK());
            return { p: mo, w: 'st' };
        }
        if (e.k === 'plate') return { p: this._shelfPos(e.ref.pos), w: 'plate' };
        if (e.k === 'pend') return { p: cc.p(this._laneX(e.i, 3), this._rowY(3)), w: 'belt' };
        return { p: cc.p(540, -80), w: 'cell' };
    },

    /**
     * Đồ bay vào ô đầu vào hiện trong máy (BPG.HOLDF: bột vào phễu máy pha): đích = đúng chỗ + cỡ bát bắt đầu đổ (_holdPour)
     * trong hệ lớp bay. Anh 24/11 "bột cafe đang ở đĩa trắng, cốc nhảy vào máy thì bột nhảy vào cốc chứ ko đổ vào máy":
     * trước bay về miệng trạm (= chỗ cốc đứng). Không phải ô HOLDF -> null.
     */
    _holdEnd: function (f) {
        if (!f.to || f.to.k !== 'st') return null;
        var i = f.to.ref ? f.to.ref.i : f.to.i, n = this.stN && this.stN[i], st = this.G.st[i];
        if (!n || !n._F || !n._F.hold || !st || !st.mix) return null;
        var k = this.G._mixSlot(st, f.p), hs = k >= 0 ? n._F.hold[k] : null;
        if (!hs || !hs._heap) return null;
        // máy rảnh: bay tới ĐÚNG tư thế đổ (vị trí + cỡ + nghiêng, _pourPose) — tới nơi đổ luôn; máy đang bận việc trước: bay
        // vào bong bóng chờ trên nắp (BPG.HOLDQ, cỡ + chỗ như _syncHold hiện)
        var Q = BPG.HOLDQ[st.id], pose;
        if (Q && st.jobs.length) {
            var qz = BPArt.size('it_' + f.p), nh = Math.min(n._F.hold.length, st.in.length);
            pose = { x: Q.x + (k - (nh - 1) / 2) * Q.dx, y: Q.y + Q.iy, k: Q.ik / Math.max(1, qz.w, qz.h), rot: 0 };
        } else pose = this._pourPose(hs, f.p);
        hs._arr = pose;                                          // _holdLand: bát bắt đầu đổ từ đúng chỗ đường bay dừng
        var L = this.L.fly, a = L.convertToNodeSpace(n.convertToWorldSpace(cc.p(pose.x, pose.y))),
            b = L.convertToNodeSpace(n.convertToWorldSpace(cc.p(pose.x + 100, pose.y)));
        return { p: a, k: pose.k * (b.x - a.x) / 100, rot: pose.rot };
    },

    /** Tư thế đổ của bát bột (hệ nút trạm): to POUR.big x cỡ ô, nghiêng HF.tilt, miệng trái ngay trên tâm phễu cao HF.hgt. */
    _pourPose: function (hs, id) {
        var HF = hs._hf, k1 = this._stKf('it_' + id) * hs._k0 * BPG.POUR.big, bz = BPArt.size('it_' + id), rad = -HF.tilt * Math.PI / 180;
        // miệng trái bát (mép vành trái, ảnh it_ground: (-58, 8) từ tâm) sau khi nghiêng tilt độ (ngược kim)
        var lx = -bz.w * 0.483 * k1, ly = bz.h * 0.07 * k1;
        var rx = lx * Math.cos(rad) - ly * Math.sin(rad), ry = lx * Math.sin(rad) + ly * Math.cos(rad);
        return { x: HF.at[0] - rx, y: HF.at[1] + HF.hgt - ry, k: k1, rot: HF.tilt };
    },

    /**
     * Ô đầu vào HOLDF vừa nhận đồ (stHold) / máy vừa bắt đầu việc (stIn). stHold: máy rảnh -> đổ vào phễu NGAY, kể cả khi
     * đồ này là món cuối cho đủ bộ (lõi bắt đầu việc cùng lượt, ô trống luôn — trước đó _syncHold không bao giờ thấy bột
     * nằm trong ô nên bỏ qua đổ). stIn: bột còn đang đổ -> hoạt cảnh máy (BPProc) lùi job._lag (đơn vị job.el) để cà phê chỉ
     * chảy ra sau khi bột vào phễu; tối đa 60 % thời gian việc (máy nâng cấp nhanh vẫn kịp rót).
     */
    _holdLand: function (e) {
        var st = e.st, n = this.stN && this.stN[st.i], F = n && n._F, G = this.G, k, hs;
        if (!F || !F.hold) return;
        if (e.e === 'stHold') {
            hs = F.hold[e.slot];
            if (!hs || !hs._heap) return;
            var prev = st.jobs.filter(function (j) { return !(j.ins && j.ins[e.slot] === e.id && j.el <= 0.25); }).length;
            if (prev) return;                                       // máy đang bận việc trước: chờ trong bong bóng (_syncHold)
            hs._id = e.id;
            hs.stopAllActions();
            hs.setVisible(false);
            this._holdPour(n, hs, e.id, hs._arr || null);
            hs._arr = null;
            return;
        }
        for (k = 0; k < F.hold.length; k++) {
            hs = F.hold[k];
            if (!hs || !hs._pouring) continue;
            var rate = (G.speed || 1) * (G.rush ? BPCore.K.RUSH : 1);
            e.job._lag = Math.min(e.job.el + Math.max(0, hs._pourEndR - G.rt) * rate, 0.6 * e.job.dur);
        }
    },

    /** Vị trí + tỉ lệ (ngang) của node nd trong hệ toạ độ node L. */
    _nodeIn: function (nd, L) {
        var P = nd.getParent(), x = nd.getPositionX(), y = nd.getPositionY();
        var a = L.convertToNodeSpace(P.convertToWorldSpace(cc.p(x, y))), b = L.convertToNodeSpace(P.convertToWorldSpace(cc.p(x + 100, y)));
        return { p: a, k: nd.getScaleX() * (b.x - a.x) / 100 };
    },

    _flyIcon: function (id) {
        if (id.indexOf('key') === 0) return BPArt.sprite('it_key' + id.substr(3));
        return BPArt.sprite('it_' + id);
    },

    _syncFlights: function () {
        var G = this.G, seen = {};
        for (var i = 0; i < G.fl.length; i++) {
            var f = G.fl[i], sp = this.flights[f.id];
            seen[f.id] = 1;
            if (!sp) {
                sp = this.flights[f.id] = this._flyIcon(f.p);
                var a = this._flyFrom(f), b = this._endPos(f.to, false);
                sp._a = a; sp._b = b;
                sp._ka = this._iconScale(f.p, a.w); sp._kb = this._iconScale(f.p, b.w);
                if (a.w === 'belt' && BPG.CRATE_FIT[f.p]) sp._ka *= BPG.CRATE_FIT[f.p][1];
                var fs = f.from && f.from.k === 'st' && this.stN[f.from.ref ? f.from.ref.i : f.from.i];
                if (fs && fs._mx) sp._ka *= BPG.MX[fs._mx.id].flyK;   // ly rời máy đánh kem / máy xay: bé, mọc từ miệng bát / mỏ cối
                // bát cối xay / cốc máy pha (DONE_STILL): bay từ ĐÚNG chỗ + cỡ món đang đứng trong trạm (anh 24/11 "lúc nhả cafe
                // ra nhìn rõ đống cafe scale ra nên nhìn đáy lửng và đỉnh đè vào vòi": trước bật ngay cỡ icon bay ~1,3 lần
                // quanh miệng trạm), cỡ đổi dần theo đường bay
                else if (fs && BPG.DONE_OV[fs._id] && fs._cookId === f.p) {
                    var DV = BPG.DONE_OV[fs._id], cs = this._nodeIn(fs._sp, this.L.fly);
                    sp._a = a = { p: cc.p(cs.p.x + DV.fly[0] * cs.k, cs.p.y + DV.fly[1] * cs.k), w: a.w };
                    sp._ka = cs.k * DV.fly[2];
                    sp._dip = { d: DV.dip * cs.k, k: DV.dipK, t: DV.dipT, a: DV.dipA };
                    sp.setOpacity(0);
                }
                else if (fs && BPG.DONE_STILL[fs._id] && fs._cookId === f.p) {
                    var cn = this._nodeIn(fs._cook, this.L.fly);
                    sp._a = a = { p: cn.p, w: a.w };
                    sp._ka = cn.k;
                }
                var ts = f.to && f.to.k === 'st' && this.stN[f.to.ref ? f.to.ref.i : f.to.i], TP = ts && ts._mx && BPG.MX[ts._mx.id];
                if (TP && TP.inK && !TP.holdF[f.p]) sp._kb *= TP.inK;   // đồ bay vào cối máy xay: nhỏ dần, tới nơi lọt miệng cối
                var he = this._holdEnd(f);
                if (he) { sp._b = b = { p: he.p, w: b.w }; sp._kb = he.k; sp._rotB = he.rot; }
                if (f.p.indexOf('key') === 0) { sp._ka *= BPLayout.info.crateItem * 0.62; sp._kb = 0.8; }
                this.L.fly.addChild(sp);
            }
            if (sp._lv !== this.lyV) {                    // cụm vừa dời (banner): tính lại hai đầu đường bay
                if (sp._lv !== undefined) {
                    sp._a.p = this._flyFrom(f).p;
                    var he2 = this._holdEnd(f);
                    sp._b.p = he2 ? he2.p : this._endPos(f.to, false).p;
                }
                sp._lv = this.lyV;
            }
            var t = (G.t - f.t0) / f.dur;
            if (t < 0) { sp.setVisible(false); continue; }
            t = Math.min(1, t);
            var A = sp._a.p, Bp = sp._b.p, ka = sp._ka, Dp = sp._dip, x, y, e;
            if (Dp && t < Dp.t) {                          // nhấc khỏi gầm vòi: nhích xuống + to dần (chậm dần), hiện dần, chưa bay
                var u = t / Dp.t;
                sp.setOpacity(Math.round(255 * Math.min(1, u * Dp.a)));
                u = u * (2 - u);
                sp.setVisible(true);
                sp.setPosition(A.x, A.y - Dp.d * u);
                sp.setScale(ka * (1 + (Dp.k - 1) * u));
                continue;
            }
            if (Dp) { t = (t - Dp.t) / (1 - Dp.t); A = cc.p(A.x, A.y - Dp.d); ka *= Dp.k; if (sp.getOpacity() < 255) sp.setOpacity(255); }
            e = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);        // nhanh dần rồi chậm dần
            var h = Math.min(160, 40 + Math.abs(Bp.x - A.x) * 0.25 + Math.abs(Bp.y - A.y) * 0.1);
            x = A.x + (Bp.x - A.x) * e; y = A.y + (Bp.y - A.y) * e + h * 4 * e * (1 - e);
            sp.setVisible(true);
            sp.setPosition(x, y);
            sp.setScale(ka + (sp._kb - ka) * e);
            if (sp._rotB) {                                // bay vào tư thế đổ (_holdEnd): nghiêng dần nửa sau đường bay
                var ur = Math.max(0, (e - 0.45) / 0.55);
                sp.setRotation(sp._rotB * ur * ur * (3 - 2 * ur));
            }
            sp._tr = (sp._tr || 0) - (this._dt || 0.016);
            if (sp._tr <= 0 && t < 0.95) {                 // vệt sao lấp lánh sau mảnh đang bay
                sp._tr = 0.1;
                BPFx.shot(this.L.fly, 'fx_star4', x + BPFx.rnd(-8, 8), y + BPFx.rnd(-8, 8),
                          { k0: BPFx.rnd(0.2, 0.3), k1: 0.04, t: 0.35, z: -1, glow: true, fade: 0.3, rot: 90 });
            }
        }
        for (var id in this.flights) {
            if (!this.flights.hasOwnProperty(id) || seen[id]) continue;
            this.flights[id].removeFromParent(true);
            delete this.flights[id];
        }
    },

    /** Bay chỉ để nhìn (lõi đã chuyển xong): tự huỷ cuối đường. */
    _fakeFly: function (id, from, to, k0, k1, dur, done) {
        var sp = this._flyIcon(id);
        sp.setPosition(from);
        sp.setScale(k0);
        this.L.fly.addChild(sp);
        var mid = cc.p((from.x + to.x) / 2, Math.max(from.y, to.y) + 80);
        sp.runAction(cc.sequence(cc.spawn(cc.bezierTo(dur, [from, mid, to]), cc.scaleTo(dur, k1)),
                                 cc.callFunc(function () { if (done) done(); }), cc.removeSelf(true)));
    },

    /* ── cảm giác "đã" (anh 13/11 tối: "feeling khi hoàn thành món chưa đã, chưa có cảm giác wow", "tự nghĩ và trau
     * chuốt feeling cho game thật thu hút") ─────────────────────────────────────────────────────────────────────────
     * mảnh đặt lên đĩa: đĩa nảy + sao nhỏ; đĩa đủ món: món bật to, tia sáng xoay sau món (bay theo món lên bong bóng),
     * quầng + vòng sóng + sao + confetti; món bay: vệt sao theo sau; tới bong bóng: chữ khen (Yummy / Tasty / Delicious /
     * Perfect, giao liền tay trong COMBO.win giây = COMBO! xN), khách nhảy + tim; khách đủ món: tim bay; trả tiền: xu bung
     * ra rồi bay về HUD, viên xu nảy, "+N" vàng bay lên. Hình: trang bp_fx (BPFx). */

    _plateBump: function (n, s) {
        n.stopActionByTag(41);
        n.setScale(s * n._k0);
        var a = cc.scaleTo(0.2, n._k0).easing(cc.easeBackOut());
        a.setTag(41);
        n.runAction(a);
    },

    /** Toạ độ stage (lớp fly) của tâm món n đang nằm trên kệ. */
    _plateAt: function (n) {
        return cc.p(n.getPositionX(), n.getPositionY() + this.midOff + (n._fh ? n._fh * n._k0 * 0.5 : 0));
    },

    /**
     * Món rời đĩa bay lên khách (anh 13/11 khuya "chỗ đĩa nên bung effect nhẹ tạo cảm giác hoàn thành"): đĩa trống nảy
     * nhẹ (bật lên rồi đáp), quầng sáng mềm + vòng sóng mỏng ở mặt đĩa, vài sao nhỏ toả ngang mặt bàn.
     */
    _plateDone: function (pos) {
        var P = BPG.PLATE_DONE, s = BPLayout.shelf[Math.min(3, pos)], pl = this.shelfPl ? this.shelfPl[pos] : null;
        if (!s) return;
        var x = s[0], y = s[1] + BPG.FOOD.shelf.plateDy + this.midOff;
        if (pl) {
            pl.stopActionByTag(43);
            pl.setScale(1);
            var a = cc.sequence(cc.delayTime(0.05), cc.scaleTo(0.08, 1.1, 0.9), cc.scaleTo(0.16, 0.97, 1.04).easing(cc.easeSineOut()),
                                cc.scaleTo(0.18, 1).easing(cc.easeBackOut()));
            a.setTag(43);
            pl.runAction(a);
        }
        BPFx.flash(this.L.fly, x, y + P.dy, P.glow, 0.4, 0, cc.color(255, 236, 170));
        BPFx.ring(this.L.fly, x, y + P.dy, 0.12, P.ring, 0.42, 0, cc.color(255, 230, 150));
        BPFx.burst(this.L.fly, x, y + P.dy, 'fx_star4', P.stars, { r: P.r, flat: 0.45, up: 12, t: 0.45, k0: 0.3, k1: 0.06,
                                                                  glow: true, fade: 0.4, z: 1 });
    },

    _dishWow: function (n) {
        var c = this._plateAt(n), k0 = n._k0 || 1, W = BPG.WOW, hy = n._fh ? n._fh * 0.5 : 0, j;
        // quầng + tia sáng là con của món, z âm = SAU món (trước: quầng vàng cộng màu phủ LÊN món -> món mất hút 0,2 s): bay theo
        // món lên bong bóng, gỡ cùng món; sáng suốt lúc món đứng nghỉ trên đĩa (SERVE_HOLD 0,6 s)
        BPFx.flash(n, 0, hy, W.glow / k0, 1.4, -3);
        BPFx.rays(n, 0, hy, W.rays / k0, 1.4, -2);
        n.stopActionByTag(41);
        n.setScale(k0);
        var a = cc.sequence(cc.scaleTo(0.1, W.pop * k0).easing(cc.easeSineOut()), cc.scaleTo(0.2, k0).easing(cc.easeBackOut()));
        a.setTag(41);
        n.runAction(a);
        BPFx.ring(this.L.fly, c.x, c.y, 0.2, 1.0, 0.45, 0);
        BPFx.burst(this.L.fly, c.x, c.y, 'fx_star4', 7, { r: 120, t: 0.55, k0: 0.42, k1: 0.12, glow: true, fade: 0.4, z: 1 });
        BPFx.confetti(this.L.fly, c.x, c.y + 10, 12, 1, 0.65);
        for (j = 0; j < 3; j++) {                          // lấp lánh quanh món lúc đứng nghỉ
            var ang = 2.2 + j * 2.1 + BPFx.rnd(-0.4, 0.4);
            BPFx.shot(this.L.fly, 'fx_star4', c.x + Math.cos(ang) * 62, c.y + 8 + Math.sin(ang) * 46,
                      { k0: 0.05, k1: 0.3, t: 0.32, z: 1, glow: true, fade: 0.5, rot: 90, delay: 0.32 + j * 0.15 });
        }
    },

    /** Giao liền tay: món thứ hai trở đi trong COMBO.win giây (giờ bàn) = combo. Trả số món của chuỗi. */
    _comboHit: function () {
        var t = this.G.t;
        this._combo = (this._lastServe !== undefined && t - this._lastServe <= BPG.COMBO.win) ? (this._combo || 1) + 1 : 1;
        this._lastServe = t;
        return this._combo;
    },

    /** Chữ khen trên bong bóng: combo thì COMBO! + "xN" vàng, không thì một chữ ngẫu nhiên. */
    _praise: function (x, y) {
        var W = BPG.WOW, nC = this._comboHit();
        x = Math.max(W.wordX, Math.min(1080 - W.wordX, x));
        y = Math.min(this._hudTop() + 6 - 70, y);
        if (nC >= 2 && BPArt.frame('wd_combo')) {
            var ck = 1 + W.comboUp * Math.min(4, nC - 2);
            BPFx.word(this.L.fly, x - 30, y, W.word * ck, 3, 'wd_combo');
            if (nC >= 3) BPFx.burst(this.L.fly, x - 30, y, 'fx_star4', 4 + Math.min(4, nC - 3) * 2,
                                    { r: 150 * ck, flat: 0.6, t: 0.55, k0: 0.4, k1: 0.06, glow: true, fade: 0.4, z: 3 });
            var tip = BPMeta.tipOf(nC);
            if (tip) this._tipGems(tip, x, y - 70);
            var l = BPArt.label('x' + nC, Math.round(W.comboSize * ck), { color: [255, 222, 92] });
            l.setPosition(x + 140 * ck, y - 8);
            l.setScale(0.3);
            l.setCascadeOpacityEnabled(true);
            this.L.fly.addChild(l, 4);
            l.runAction(cc.sequence(cc.delayTime(0.1), cc.scaleTo(0.18, 1).easing(cc.easeBackOut()),
                                    cc.spawn(cc.moveBy(0.9, 0, 46).easing(cc.easeSineOut()), cc.sequence(cc.delayTime(0.55), cc.fadeOut(0.35))),
                                    cc.removeSelf(true)));
        } else BPFx.word(this.L.fly, x, y, W.word, 3);
    },

    /** Tip gem combo (anh 13/11 tối "nghĩ cách cho user kiếm kim cương"): cộng ngay vào hồ sơ, cộng dồn _tips để hiện
     *  trong ô gem lúc thắng; viên gem + "+N" bật lên dưới chữ COMBO rồi bay lên. */
    _tipGems: function (n, x, y) {
        this._tips = (this._tips || 0) + n;
        BPSave.grant({ gems: n });
        var node = new cc.Node();
        node.setPosition(x, y);
        node.setCascadeOpacityEnabled(true);
        var g = BPArt.sprite(BPUiLayout.at.ic_gem_s[4]);
        g.setScale(0.55);
        g.setPosition(-34, 0);
        node.addChild(g);
        var l = BPUi.olabel(BPText.ui.tipGems(n), BPG.WOW.tipSize, { color: [236, 190, 255] });
        l.setCascadeOpacityEnabled(true);
        l.setPosition(22, 0);
        node.addChild(l);
        node.setScale(0.3);
        this.L.fly.addChild(node, 4);
        node.runAction(cc.sequence(cc.delayTime(0.25), cc.scaleTo(0.18, 1).easing(cc.easeBackOut()),
                                   cc.spawn(cc.moveBy(0.9, 0, 60).easing(cc.easeSineOut()),
                                            cc.sequence(cc.delayTime(0.55), cc.fadeOut(0.35))),
                                   cc.removeSelf(true)));
        BPFx.burst(this.L.fly, x - 34, y, 'fx_star4', 4, { r: 50, t: 0.4, k0: 0.3, k1: 0.06, glow: true, fade: 0.3, z: 5 });
        this.runAction(cc.sequence(cc.delayTime(0.25), cc.callFunc(function () { BPSound.play('gem'); })));
    },

    /** Tim bay từ đầu khách c (trễ d giây: chờ món bay tới). */
    _hearts: function (c, n, d) {
        var self = this;
        this.runAction(cc.sequence(cc.delayTime(d || 0), cc.callFunc(function () {
            var cn = self.custs[c.i];
            if (!cn) return;
            var h = (cn._sp.getContentSize().height || 300) * cn.getScale();
            BPFx.hearts(self.L.fly, cn.getPositionX(), cn.getPositionY() + h * 0.8, n, 2, 0.9);
        })));
    },

    /* ── sự kiện lõi ────────────────────────────────────────────────────────────────────────────────────────── */

    /** Khách c có món ăn (không chỉ nước / thuốc) -> tiếng ăn. */
    _eats: function (c) {
        for (var i = 0; i < c.orders.length; i++) {
            var D = this._foodDraw(c.orders[i].p);
            if (D && D.draw !== 'cup') return true;
        }
        return false;
    },

    /** Tiếng theo sự kiện lõi (BPSound chặn tiếng trùng dồn trong một khung). */
    _sfx: function (e) {
        var self = this, c;
        switch (e.e) {
            case 'pick': BPSound.play('pick'); break;
            case 'bump': BPSound.play('fail'); break;
            case 'gridFull': BPSound.play('warn'); break;
            case 'alert': if (e.on) BPSound.play('warn'); break;
            case 'fly': if (e.f.from && e.f.from.k !== 'belt') BPSound.play('fly'); break;   // ô -> trạm / kệ
            case 'autoPiece': BPSound.play('fly'); break;
            case 'land': if (e.f.to.k === 'cell') BPSound.play('land'); break;
            case 'merge': BPSound.play('merge'); break;
            case 'dish': BPSound.play('dish'); break;
            case 'stIn': BPSound.play('st_' + e.st.id); break;
            case 'stHold': BPSound.play('merge'); break;           // trạm ghép nhận một đầu vào, chờ đủ bộ
            case 'cooked': BPSound.play('done'); break;
            case 'serve': BPSound.play('serve'); break;
            case 'done':                                          // khách đủ món: ăn (đơn chỉ có nước: uống) rồi khen
                c = e.cust;
                BPSound.play(this._eats(c) ? 'eat' : 'drink');
                this.runAction(cc.sequence(cc.delayTime(0.7), cc.callFunc(function () { BPSound.voice(self._voiceOf(c), true); })));
                break;
            case 'pay': BPSound.play('coins'); break;
            case 'custIn': BPSound.play('bell'); break;
            case 'emo': if (e.cust.emo === 1) BPSound.voice(this._voiceOf(e.cust), false); break;
            case 'timeout': BPSound.voice(this._voiceOf(e.cust), false); break;
            case 'refill': BPSound.play('crate'); break;           // 'spawn' = thùng vào cuối băng (khuất), không kêu
            case 'thaw': BPSound.play('ice'); break;
            case 'unchain': BPSound.play('chain'); break;
            case 'unlock': BPSound.play('lock'); break;
            case 'box': BPSound.play('box'); break;
            default: break;
        }
    },

    _onEvent: function (e) {
        var G = this.G, self = this, n, i;
        this._sfx(e);
        switch (e.e) {
            case 'bump': this._bump(e.slot); break;
            case 'thaw': this._iceBreak(e.slot); break;
            case 'stHold': case 'stIn': this._holdLand(e); break;
            case 'plate': this._plateRebuild(e.plate); break;
            case 'merge':
                n = this._plateRebuild(e.plate);
                this._plateBump(n, 0.8);
                (function (c) {
                    BPFx.burst(self.L.fly, c.x, c.y, 'fx_star4', 4, { r: 70, t: 0.4, k0: 0.3, k1: 0.08, glow: true, fade: 0.4 });
                })(this._plateAt(n));
                break;
            case 'dish':
                n = this.plates[e.plate.id] || this._plateRebuild(e.plate);
                this._dishWow(n);
                break;
            case 'autoPiece':
                (function (p, piece, src) {
                    var from = self._endPos(src.k === 'air' ? { k: 'air' } : src, true).p;
                    self._fakeFly(piece, from, self._shelfPos(p.pos), 0.8, self._iconScale(piece, 'plate'), 0.4, function () {
                        if (self.plates[p.id] || G.plates.indexOf(p) >= 0) self._plateRebuild(p);
                    });
                })(e.plate, e.piece, e.src || { k: 'air' });
                break;
            case 'serve':
                (function (p, c, oi) {
                    var pn = self.plates[p.id];
                    delete self.plates[p.id];
                    if (!pn) return;
                    self._standOff(pn);
                    var to0 = self._bubbleItemPos(c, oi), fr = self._plateAt(pn);
                    var to = cc.p(to0.x, to0.y - self.midOff);   // đĩa nằm trong lớp kệ (dời midOff)
                    self._plateDone(p.pos);
                    for (var q = 1; q <= 5; q++) {                 // vệt sao dọc đường món bay lên
                        var u = q / 6;
                        BPFx.shot(self.L.fly, 'fx_star4', fr.x + (to0.x - fr.x) * u * u + BPFx.rnd(-10, 10),
                                  fr.y + (to0.y - fr.y) * u * u + BPFx.rnd(-10, 10),
                                  { k0: 0.34, k1: 0.06, t: 0.4, z: 1, glow: true, fade: 0.3, rot: 90, delay: 0.3 * u });
                    }
                    pn.runAction(cc.sequence(cc.spawn(cc.moveTo(0.3, to).easing(cc.easeSineIn()), cc.scaleTo(0.3, self._bubbleItemK(c, oi))),
                        cc.callFunc(function () {
                            // chữ khen ở CHỖ KHÁCH (khách nói), không đè món vừa giao (anh 24/11)
                            var cw = self._custWordAt(c);
                            self._praise(cw ? cw.x : to0.x, cw ? cw.y : to0.y + BPG.WOW.word * 150);
                            self._hearts(c, 2, 0);
                            var s = self.seatOf[c.i], b = s !== undefined ? self.bubbles[s] : null;
                            if (b && b._items[oi]) {
                                b._items[oi].done = true;
                                self._recipeOff(b._items[oi]);
                                self._itemDone(b, b._items[oi]);
                            }
                            self._face(c, 1);
                            var cn = self.custs[c.i];
                            if (cn) cn.runAction(cc.sequence(cc.delayTime(0.9), cc.callFunc(function () {
                                if (c.state !== 'leave' && c.state !== 'gone') self._face(c, 0);
                            })));
                        }), cc.removeSelf(true)));
                })(e.plate, e.cust, e.oi);
                break;
            case 'custIn':
                this.seatOf[e.cust.i] = this._freeSeat();
                this._custNode(e.cust);
                break;
            case 'custReady': this._bubble(e.cust); this._custSpecial(e.cust); break;
            case 'done':
                this._face(e.cust, 1);
                this._hearts(e.cust, 4, 0.45);
                (function (r) {                                   // trùm đủ món: tắt vòng đỏ nhấp nháy ngay (nán 1,6 s mới về)
                    if (!r || !r._bw) return;
                    r._bw = false;
                    if (r._glow) { r._glow.stopActionByTag(32); r._glow.setVisible(false); }
                    if (r._dial) { r._dial.stopActionByTag(33); r._dial.setColor(cc.color(255, 255, 255)); }
                })(this.seatOf[e.cust.i] !== undefined && this.bubbles[this.seatOf[e.cust.i]] ? this.bubbles[this.seatOf[e.cust.i]]._pat : null);
                break;
            case 'pay':
                (function (c, coins) {
                    var s = self.seatOf[c.i], b = s !== undefined ? self.bubbles[s] : null;
                    if (b) { b.runAction(cc.sequence(cc.scaleTo(0.15, 0.1), cc.removeSelf(true))); self.bubbles[s] = null; self._layoutBubbles(); }
                    delete self.seatOf[c.i];
                    var cn = self.custs[c.i];
                    delete self.custs[c.i];
                    if (cn) {
                        var from = cc.p(cn.getPositionX(), cn.getPositionY() + 120);
                        cn.runAction(cc.sequence(cc.delayTime(0.1), cc.spawn(cc.fadeOut(0.35), cc.moveBy(0.35, -60, 0)), cc.removeSelf(true)));
                        // xu bung toả ra quanh khách rồi lần lượt bay về viên xu HUD (lớp hud: bay trên dải HUD), mỗi xu
                        // tới nơi viên xu nảy + lấp lánh; "+N" vàng bay lên chỗ khách
                        var nc = Math.max(3, Math.min(8, Math.round(coins / 5)));
                        for (var q = 0; q < nc; q++) (function (q) {
                            var a = Math.PI * (0.15 + 0.7 * (q + 0.5) / nc), r = BPFx.rnd(70, 120);
                            var mid = cc.p(from.x + Math.cos(a) * r * 1.3, from.y + Math.sin(a) * r);
                            var sp = BPArt.sprite('fx_coin');
                            sp.setPosition(from);
                            sp.setScale(0.2);
                            self.L.hud.addChild(sp, 5);
                            sp.runAction(cc.sequence(
                                cc.spawn(cc.moveTo(0.22, mid).easing(cc.easeSineOut()), cc.scaleTo(0.22, 0.7)),
                                cc.delayTime(0.05 + 0.06 * q),
                                cc.spawn(cc.bezierTo(0.5, [mid, cc.p(mid.x + 60, mid.y + 220), self.coinIcon]), cc.scaleTo(0.5, 0.5)),
                                cc.callFunc(function () {
                                    self.coinShown += coins / nc;
                                    self.coinLab.setString(String(Math.round(Math.min(self.coinShown, G.coins))));
                                    self._coinBump();
                                }), cc.removeSelf(true)));
                        })(q);
                        var pl = BPArt.label('+' + coins, BPG.WOW.comboSize, { color: [255, 222, 92] });
                        pl.setCascadeOpacityEnabled(true);
                        pl.setPosition(from.x, from.y + 40);
                        pl.setScale(0.3);
                        self.L.fly.addChild(pl, 4);
                        pl.runAction(cc.sequence(cc.scaleTo(0.18, 1).easing(cc.easeBackOut()),
                                                 cc.spawn(cc.moveBy(0.9, 0, 70).easing(cc.easeSineOut()),
                                                          cc.sequence(cc.delayTime(0.5), cc.fadeOut(0.4))),
                                                 cc.removeSelf(true)));
                    }
                })(e.cust, e.coins);
                break;
            case 'emo': break;
            case 'pick': break;
            case 'toBag':
                (function (cell, id) {
                    self._fakeFly(id, self._cellPos(cell.i), self._cellPos(cell.i), 1, 0.3, 0.25, null);
                })(e.cell, e.id);
                break;
            case 'unlock':
                n = this.cellN[e.cell.i];
                n.runAction(cc.sequence(cc.scaleTo(0.1, 1.12), cc.scaleTo(0.1, 1)));
                break;
            case 'pickBegin': this._mhTo(true); break;
            case 'pickEnd': this._mhTo(false); break;
            case 'saveme': this._onSaveMe(e.kind); break;
            case 'win': this._onWin(e); break;
            case 'lose': this._onLose(e); break;
            default: break;
        }
    },

    /* ── HUD / booster ──────────────────────────────────────────────────────────────────────────────────────── */

    /** Một xu về tới HUD: viên xu nảy, số xu nhún (thu nhỏ rồi về — chữ không phóng quá 1), lấp lánh. */
    _coinBump: function () {
        var P = this.coinPill, L = this.coinLab, s0 = L._s0 || (L._s0 = L.getScale());
        if (P) {
            var p0 = P._s0 || 1;
            P.stopActionByTag(51);
            P.setScale(p0);
            var a = cc.sequence(cc.scaleTo(0.06, p0 * 1.12), cc.scaleTo(0.12, p0).easing(cc.easeBackOut()));
            a.setTag(51);
            P.runAction(a);
        }
        L.stopActionByTag(52);
        L.setScale(s0);
        var b = cc.sequence(cc.scaleTo(0.05, s0 * 0.86), cc.scaleTo(0.14, s0).easing(cc.easeBackOut()));
        b.setTag(52);
        L.runAction(b);
        BPFx.burst(this.L.hud, this.coinIcon.x, this.coinIcon.y, 'fx_star4', 3, { r: 50, t: 0.35, k0: 0.3, k1: 0.06,
                                                                                 glow: true, fade: 0.3, z: 6 });
    },

    _syncHud: function () {
        var left = this.G.custLeft();
        if (left !== this._custShown) { this._custShown = left; this.custLab.setString(String(left)); }
    },

    _syncBoosters: function () {
        var P = this.prof;
        for (var i = 0; i < this.boostN.length; i++) {
            var n = this.boostN[i], kind = n._kind, open = this.day >= BPG.BOOST_DAY[kind];
            var cnt = (P.boosters && P.boosters[kind]) || 0;
            n._b.setVisible(open);
            n._lock.setVisible(!open);
            n._bd.setVisible(open);
            n._plus.setVisible(open && cnt <= 0);
            n._num.setVisible(open && cnt > 0);
            n._num.setString(String(cnt));
        }
    },

    _syncSpeed: function () {
        var on = this.G.speed > 1;
        this.speedOn.setVisible(on);
        this.speedOff.setVisible(!on);
        this.speedLab.setPositionX(on ? this._speedX : -this._speedX);
        if (this.speedAd) this.speedAd.setVisible(!this._x2Ok());   // chưa xem QC ngày này: huy hiệu QC trên công tắc
    },

    /** Booster vừa nhận trong bàn (mua / QC / quà mở khoá): icon bay từ wp vào nút booster, nút nảy + sáng, "+N" (anh 16/11
     *  "lúc nhận quà có hiệu ứng, quà bay"). */
    _boostGot: function (kind, cnt, wp) {
        var n = null, i, L = this.L.fly, self = this;
        for (i = 0; i < this.boostN.length; i++) if (this.boostN[i]._kind === kind) n = this.boostN[i];
        if (!n || !BPArt.frame('bo_' + kind)) return;
        var to = L.convertToNodeSpace(n.convertToWorldSpace(cc.p(0, 0))), p0 = L.convertToNodeSpace(wp);
        BPUi.rewardFly(L, 'bo_' + kind, p0, to, cnt, { k0: 0.9, k1: 0.55, done: function () {
            var s0 = n._s0 || (n._s0 = n.getScale());
            n.stopActionByTag(74);
            n.setScale(s0 * 1.25);
            var a = cc.scaleTo(0.25, s0).easing(cc.easeBackOut());
            a.setTag(74);
            n.runAction(a);
            BPFx.flash(L, to.x, to.y, 0.8, 0.4, 0, cc.color(255, 236, 170));
            BPUi.floatText(L, to.x, to.y + 90, '+' + cnt, { size: 48 });
            BPSound.play('gem');
            self._syncBoosters();
        } });
    },

    _useBooster: function (i) {
        var n = this.boostN[i], kind = n._kind, P = this.prof, G = this.G;
        if (this.day < BPG.BOOST_DAY[kind] || G.state !== 'play') { this._shake(n); return; }
        if (G.pickAny && kind === 'pick') { G.cancelPick(); return; }
        var cnt = (P.boosters && P.boosters[kind]) || 0, self = this;
        if (cnt <= 0) {
            this.paused = true;
            BPPopups.buyBooster(this, kind, function () { self.paused = false; self._syncBoosters(); });
            return;
        }
        if (!G.canBoost(kind)) { this._shake(n); return; }
        if (!G.boost(kind)) { this._shake(n); return; }
        if (typeof BPTrail !== 'undefined') BPTrail.mark('D' + this.day + ':boost:' + kind);
        P.boosters[kind] = cnt - 1;
        BPSave.flush();
        BPSound.play('bo_' + kind);
        n.runAction(cc.sequence(cc.scaleTo(0.08, 0.9), cc.scaleTo(0.12, 1)));
        this._syncBoosters();
    },

    _shake: function (n) {
        if (n._sh) return;
        n._sh = true;
        n.runAction(cc.sequence(cc.rotateTo(0.05, 8), cc.rotateTo(0.1, -8), cc.rotateTo(0.05, 0),
                                cc.callFunc(function () { n._sh = false; })));
    },

    /** x2 mỗi ngày chơi: xem 1 QC mở cho cả ngày đó (khoá 'tiệm:ngày'); phút x2 mua ở shop (bank) dùng không cần QC. */
    _x2Key: function () { return this.shop.id + ':' + this.day; },
    _x2Ok: function () { var X = this.prof.x2; return !!X && (X.bank > 0 || X.day === this._x2Key()); },

    _toggleSpeed: function () {
        var X = this.prof.x2, self = this;
        if (this.G.speed > 1) { X.on = false; this.G.setSpeed(false); }
        else if (this._x2Ok()) { X.on = true; this.G.setSpeed(true); }
        else {
            BPUi.watchAd(this, 'x2_day', function () {
                X.day = self._x2Key();
                X.on = true;
                self.G.setSpeed(true);
                BPSave.flush();
                self._syncSpeed();
            });
            return;
        }
        BPSave.flush();
        this._syncSpeed();
    },

    /* ── hướng dẫn ngày 1 ─────────────────────────────────────────────────────────────────────────────────────
     * Anh 13/11: "lần đầu vào sẽ hướng dẫn user làm 1 sản phẩm trước và nhắc nhở giới hạn thua ... thân thiện"; Foodie
     * Pop gốc (tut "first"): chào -> gọi khách -> "cô ấy muốn ..." -> chạm lần lượt nguyên liệu -> chờ xong đơn. Ở đây:
     *   hi    thẻ chào (bàn đứng yên, chạm để đọc tiếp);
     *   call  khách vào, chưa cho chạm thùng; khách gọi món xong -> thẻ chỉ vào đơn (want);
     *   tap   tay chỉ thùng có nguyên liệu cần, chỉ thùng đó chạm được, dòng nhắc trên thanh vật phẩm;
     *   cook  chạm đủ rồi: chờ trạm nấu + tự giao món (không cho chạm thùng);
     *   rules giao xong -> thẻ luật: phục vụ hết khách / bàn đầy là thua (khung đỏ quanh bàn) / khách chờ lâu bỏ về.
     * Suốt bài đồng hồ khách đứng (G.hold); xong bài mới gắn banner. Thẻ: cô phù thuỷ + bong bóng chữ (tut_witch /
     * tut_bubble, thiếu thì lấy hình có sẵn). */

    _tutStart: function () {
        var T = this.tut;
        T.ph = 'hi';
        this.G.hold++;
        this._tutCard(BPText.tut.hi, null, function () { T.ph = 'call'; });
    },

    _tutGate: function (s) {
        var T = this.tut;
        if (!T) return true;
        if (T.ph !== 'tap' || !T.want) return false;
        for (var i = 0; i < s.items.length; i++) if (s.items[i].id === T.want) return true;
        return false;
    },

    _tutTick: function () {
        var T = this.tut, G = this.G, self = this;
        if (!T) return;
        if (!T.ph) { this._tutStart(); return; }
        if (T.card) { T.cardT += this._dt || 0.016; if (T.tick) T.tick(this._dt || 0.016); return; }
        if (T.ph === 'call') {
            var c = G.ordering[0];
            if (!c || c.state !== 'ready' || this.seatOf[c.i] === undefined || !this.bubbles[this.seatOf[c.i]]) return;
            T.cust = c;
            T.plan = [];
            for (var i = 0; i < c.orders[0].p.length; i++) T.plan.push(BPCore.rawOfPiece(this.shop, c.orders[0].p[i]));
            T.step = 0;
            var bub = this.bubbles[this.seatOf[c.i]], bp = bub.getPosition();
            this._tutCard(BPText.tut.want, { hand: cc.p(bp.x + 30, bp.y - 20), lift: bub }, function () { T.ph = 'tap'; });
            return;
        }
        if (T.ph === 'tap') {
            if (!T.want && T.step < T.plan.length) T.want = T.plan[T.step];
            var target = null;
            for (var j = 0; j < G.slots.length && T.want; j++) {
                var sl = G.slots[j];
                if (sl.row === 0 && G.settled(sl) && this._tutGate(sl)) { target = sl; break; }
            }
            this._tutHint(BPText.tut.tap);
            var n = target ? this.crates[target.id] : null;
            T.hand.setVisible(!!n);
            if (n) { var q = n._cells[0].getPosition(); T.hand.setPosition(q.x + 20, q.y - 10); }
            if (T.step >= T.plan.length) { T.ph = 'cook'; T.want = null; T.hand.setVisible(false); this._tutHint(BPText.tut.cook); }
            return;
        }
        if (T.ph === 'cook') {
            var cu = T.cust;
            if (!cu || (cu.state !== 'leave' && cu.state !== 'gone' && !cu.orders[0].done)) return;
            if (T.waitT === undefined) T.waitT = 0.9;
            T.waitT -= this._dt || 0.016;
            if (T.waitT > 0) return;
            this._tutHint(null);
            T.ph = 'rules';
            var R = BPText.tut.rules;
            this._tutCard(R, { warnAt: 1 }, function () { self._tutEnd(); });
        }
    },

    _tutTapped: function (s) {
        var T = this.tut;
        if (!T || T.ph !== 'tap' || !T.want) return;
        T.step++;
        T.want = null;
    },

    _tutEnd: function () {
        var T = this.tut;
        this.prof.tut.first = true;
        BPSave.flush();
        if (T.hand) T.hand.removeFromParent(true);
        this._tutHint(null);
        this.tut = null;
        this.G.gate = null;
        this.G.hold = Math.max(0, this.G.hold - 1);
        this._bannerOn();
    },

    /** Dòng nhắc ngắn ngay trên thanh vật phẩm (lúc chạm thùng / chờ nấu); null = gỡ. */
    _tutHint: function (lines) {
        var T = this.tut;
        if (!T) return;
        var key = lines ? lines.join('|') : '';
        if (T.hintKey === key) return;
        T.hintKey = key;
        if (T.hint) { T.hint.removeFromParent(true); T.hint = null; }
        if (!lines) return;
        // viên kem viền vàng (row_set của bảng Settings) + chữ teal, nằm trên hàng thùng cuối (thùng ở đó chưa chạm được)
        var n = new cc.Node(), y0 = (lines.length - 1) * 22, pill = BPArt.sprite('row_set'), pc = pill.getContentSize();
        pill.setScale(560 / Math.max(1, pc.width));                 // phóng đều (khung không kéo méo)
        n.addChild(pill, 0);
        for (var i = 0; i < lines.length; i++) {
            var l = BPArt.label(lines[i], 36, { color: BPG.TUT.color, shadow: false });
            l.setPosition(0, y0 - i * 44);
            n.addChild(l, 1);
        }
        n.setPosition(540, this.barOff + BPLayout.bg.barTop + 86);
        n.setScale(0.6);
        n.runAction(cc.scaleTo(0.25, 1).easing(cc.easeBackOut()));
        this.L.tut.addChild(n, 1);
        T.hint = n;
        if (!T.hand) {
            var nh = !!BPArt.frame('tut_hand');            // tay mập kit12 (neo đầu ngón đo trên hình)
            T.hand = BPArt.sprite(nh ? 'tut_hand' : 'fx_hand');
            T.hand.setAnchorPoint(nh ? BPG.TUT.handA[0] : 0.25, nh ? BPG.TUT.handA[1] : 0.85);
            T.hand.setVisible(false);
            this.L.tut.addChild(T.hand, 3);
            T.hand.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.35, 0.9), cc.scaleTo(0.35, 1))));
        }
    },

    /**
     * Thẻ hướng dẫn: nền tối nhẹ, cô phù thuỷ góc trái dưới + bong bóng chữ, "Tap to continue" nhấp nháy; mỗi chạm qua
     * một câu (pages: mảng câu, mỗi câu 1-2 dòng), hết câu thì gỡ thẻ rồi gọi done. Bàn đứng yên khi thẻ hiện.
     * o.hand: tay chỉ vào chỗ (toạ độ stage); o.warnAt: câu thứ mấy thì viền đỏ quanh bàn 10 ô (luật bàn đầy).
     */
    _tutCard: function (pages, o, done) { this._card(this.tut, pages, o, done); },

    /** Thẻ cô phù thuỷ cho chủ T (this.tut / this.intro). o.spot = {x0, y0, x1, y1} (toạ độ stage): chỉ vùng này sáng,
     *  viền vàng spot_frame, phần còn lại tối (4 tấm quanh lỗ). */
    _card: function (T, pages, o, done) {
        var self = this, L = this.L.tut;
        o = o || {};
        this._tutFreeze = true;
        var card = new cc.Node();
        L.addChild(card, 2);
        T.card = card;
        var X0 = (1080 - this.WW) / 2 - 2, W0 = this.WW + 4, H0 = this.HH + 4;
        var sf = null, sx = 1, sy = 1, sfx = 0, sfy = 0;
        if (o.spot && BPArt.frame('spot_frame')) {
            sf = BPArt.sprite('spot_frame');
            var ss = sf.getContentSize(), SF = BPUiLayout.at.spot_in || [1, 1, 0, 0];
            // nét khung (bp_ui7.patience_kit đo: tỉ lệ lòng khung + lệch tâm) ôm đúng vùng soi
            sx = (o.spot.x1 - o.spot.x0) / (ss.width * SF[0]);
            sy = (o.spot.y1 - o.spot.y0) / (ss.height * SF[1]);
            sfx = (o.spot.x0 + o.spot.x1) / 2 - SF[2] * ss.width * sx;
            sfy = (o.spot.y0 + o.spot.y1) / 2 - SF[3] * ss.height * sy;
        }
        // lớp tối quanh vùng soi. Anh 24/11 "khung boss vị lòi 4 góc": trước = 4 tấm chữ nhật quanh lỗ GÓC VUÔNG, khung
        // spot_frame bo góc lớn (bán kính ~45 px ảnh, dải vàng ~11 px) -> 4 góc sáng lòi ra ngoài khung. Nay: MỘT lớp tối cả
        // màn khoét bằng cc.ClippingNode ĐẢO, khuôn = sprite spot_mask (lòng khung nong 5 px: mép lỗ nằm giữa dải vàng, đo
        // alpha khung tại mép >= 222 mọi điểm; bp-art/opt24/spot/mk_spot_mask.py), đặt cùng chỗ + tỉ lệ khung; khuôn sprite +
        // alphaThreshold 0,5 (CẤM DrawNode làm khuôn: JSB ra ô vuông — như HBGuide.spot). Thiếu khuôn: 4 tấm như cũ
        var dims = o.spot ? [[X0, -2, W0, o.spot.y0 + 2], [X0, o.spot.y1, W0, H0 - o.spot.y1 - 2],
                             [X0, o.spot.y0, o.spot.x0 - X0, o.spot.y1 - o.spot.y0],
                             [o.spot.x1, o.spot.y0, X0 + W0 - o.spot.x1, o.spot.y1 - o.spot.y0]] : [[X0, -2, W0, H0]];
        var dimP = card;
        if (sf && BPArt.frame('spot_mask') && typeof cc.ClippingNode === 'function') {
            var smk = BPArt.sprite('spot_mask');
            smk.setScale(sx, sy);
            smk.setPosition(sfx, sfy);
            dimP = new cc.ClippingNode(smk);
            dimP.setInverted(true);
            dimP.setAlphaThreshold(0.5);
            card.addChild(dimP, 0);
            dims = [[X0, -2, W0, H0]];
        }
        for (var di = 0; di < dims.length; di++) {
            if (dims[di][2] <= 0 || dims[di][3] <= 0) continue;
            var dim = new cc.LayerColor(cc.color(10, 4, 24), dims[di][2], dims[di][3]);
            dim.setPosition(dims[di][0], dims[di][1]);
            dim.setOpacity(0);
            dim.runAction(cc.fadeTo(0.2, o.spot ? BPG.INTRO.dim : 120));
            dimP.addChild(dim, 0);
        }
        if (sf) {
            sf.setScale(sx, sy);
            sf.setPosition(sfx, sfy);
            sf.setOpacity(0);
            sf.runAction(cc.fadeIn(0.25));
            sf.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.7, 170), cc.fadeTo(0.7, 255))));
            card.addChild(sf, 1);
        }
        var by = this.barOff + BPLayout.bg.barTop;                  // đáy cụm: mép trên thanh vật phẩm
        var TU = BPG.TUT, witch = null, wk = 1;
        // cụm cô + bong bóng (anh 21/11 "cô phù thuỷ hướng dẫn chưa tính trường hợp có banner nên bị banner đè"): cô đứng
        // trên mép banner (witchY + bh); banner hiện / tắt giữa thẻ (_stepLayout): cô bám mép banner (wup), bong bóng
        // theo thanh vật phẩm (up) — banner nằm gọn dải dưới thì thanh không dời nhưng cô vẫn phải lên
        var up = new cc.Node(), wup = new cc.Node();
        card.addChild(up, 3);
        up.addChild(wup, 3);
        up._b0 = this.barOff;
        wup._h0 = this.bh;
        card._up = up;
        card._wup = wup;
        if (TU.witch) {                                            // cô phù thuỷ dẫn bài: bán thân trồi lên từ mép dưới màn
            witch = BPArt.image(TU.witch);
            wk = TU.witchH / Math.max(1, witch.getContentSize().height);
            witch.setAnchorPoint(0.5, 0);
            witch.setScale(wk * 0.92);
            witch.setPosition(TU.witchX, TU.witchY + this.bh - 70);
            wup.addChild(witch, 3);
            witch.setOpacity(0);
            witch.runAction(cc.spawn(cc.fadeIn(0.18), cc.moveBy(0.32, 0, 70).easing(cc.easeBackOut()),
                                     cc.scaleTo(0.32, wk).easing(cc.easeBackOut())));
            // thở (dãn dọc nhẹ) + nghiêng lắc rất nhẹ quanh đáy
            witch.runAction(cc.sequence(cc.delayTime(0.34), cc.callFunc(function () {
                witch.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.2, wk, wk * 1.018).easing(cc.easeSineInOut()),
                                                             cc.scaleTo(1.2, wk, wk).easing(cc.easeSineInOut()))));
            })));
            witch.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(1.7, 1.6).easing(cc.easeSineInOut()),
                                                         cc.rotateTo(1.7, -1.2).easing(cc.easeSineInOut()))));
            if (TU.blink) {                                        // chớp mắt: miếng mắt nhắm (cùng nét, căn SIFT)
                var bl = BPArt.image(TU.blink);
                bl.setPosition(TU.blinkAt[0], TU.blinkAt[1]);
                bl.setVisible(false);
                witch.addChild(bl, 1);
                var blink = function (d) {
                    return cc.sequence(cc.delayTime(d), cc.callFunc(function () { bl.setVisible(true); }), cc.delayTime(0.11),
                                       cc.callFunc(function () { bl.setVisible(false); }));
                };
                bl.runAction(cc.repeatForever(cc.sequence(blink(TU.blinkT[0]), blink(TU.blinkT[1]), blink(0.22),
                                                          blink(TU.blinkT[0] + 0.5))));
            }
        }
        var bub = BPArt.image(TU.bubble), bc = bub.getContentSize();
        var bs = { w: bc.width, h: bc.height }, bk = TU.bubW / Math.max(1, bs.w), bubY = by + TU.bubDy;
        bub.setScale(bk);
        bub.setPosition(BPG.TUT.bubX, bubY);
        up.addChild(bub, 2);
        var txt = new cc.Node();
        txt.setPosition(BPG.TUT.bubX + BPG.TUT.textDx, bubY + BPG.TUT.textDy);
        up.addChild(txt, 4);
        var more = BPArt.label(BPText.tut.next, 30, { color: [255, 246, 214] });
        more.setPosition(BPG.TUT.bubX, bubY - bs.h * bk / 2 - 34);
        more.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.6, 110), cc.fadeTo(0.6, 255))));
        up.addChild(more, 4);
        // o.lift = bong bóng đơn đang nói (anh 16/11 tối "chỉ vào đơn thì đơn phải sáng"): cả lớp bong bóng lên trên lớp tối
        // (mép sáng = mép bóng, không khung chữ nhật), bóng kia nhuộm tối như nền; tay chỉ theo lên trên bóng
        var lifted = null, shade = [];
        if (o.lift) {
            lifted = this.L.bub;
            lifted.setLocalZOrder(BPG.Z.pop);
            for (var bi = 0; bi < this.bubbles.length; bi++) {
                var ob = this.bubbles[bi];
                if (!ob || ob === o.lift) continue;
                ob.setCascadeColorEnabled(true);
                ob.setColor(cc.color(96, 84, 118));
                shade.push(ob);
            }
            // nhún theo cỡ đích _k (máy thật: thẻ hiện lúc bóng còn đang bung — scaleBy chốt cỡ dở dang = bóng bé tí)
            var lb = o.lift;
            lb.runAction(cc.sequence(cc.delayTime(lb._born ? 0.26 : 0), cc.callFunc(function () {
                var k = lb._k || lb.getScale();
                lb.runAction(cc.sequence(cc.scaleTo(0.12, k * 1.08), cc.scaleTo(0.14, k)));
            })));
        }
        var hd = null;
        if (o.hand) {
            hd = BPArt.sprite(BPArt.frame('tut_hand') ? 'tut_hand' : 'fx_hand');
            if (BPArt.frame('tut_hand')) hd.setAnchorPoint(BPG.TUT.handA[0], BPG.TUT.handA[1]); else hd.setAnchorPoint(0.25, 0.85);
            hd.setScale(BPArt.frame('tut_hand') ? BPG.TUT.handK : 1);
            hd.setPosition(o.hand);
            hd.runAction(cc.repeatForever(cc.sequence(cc.moveBy(0.4, 0, -14).easing(cc.easeSineInOut()),
                                                      cc.moveBy(0.4, 0, 14).easing(cc.easeSineInOut()))));
            if (lifted) lifted.addChild(hd, 100); else card.addChild(hd, 5);
        }
        var warn = null;
        if (o.warnAt !== undefined && BPArt.frame('alert_frame')) {
            var C = BPLayout.cells, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
            for (var c = 0; c < C.length; c++) {
                x0 = Math.min(x0, C[c][0]); x1 = Math.max(x1, C[c][0]); y0 = Math.min(y0, C[c][1]); y1 = Math.max(y1, C[c][1]);
            }
            var gw = (x1 - x0) * 1.25 + 30, gh = (y1 - y0) * 2 + 30;
            warn = BPArt.sprite('alert_frame');
            var af = warn.getContentSize();
            warn.setScale(gw / Math.max(1, af.width), gh / Math.max(1, af.height));
            warn.setPosition((x0 + x1) / 2, this._ym((y0 + y1) / 2));
            warn.setVisible(false);
            warn.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.35, 120), cc.fadeTo(0.35, 255))));
            card.addChild(warn, 5);
        }
        var page = -1, typing = null, typeAcc = 0, li = 0;
        // chữ hiện từng chữ (T.tick mỗi khung từ _tutTick / intro): nhãn neo trái ở mép trái dòng đầy đủ (dòng vẫn giữa
        // bong bóng khi hiện hết)
        function typeAll() {
            if (!typing) return;
            for (var i = 0; i < typing.length; i++) typing[i].l.setString(typing[i].s);
            typing = null;
        }
        T.tick = function (dt) {
            if (!typing) return;
            typeAcc += dt;
            while (typing && typeAcc >= TU.typeT) {
                typeAcc -= TU.typeT;
                while (li < typing.length && typing[li].n >= typing[li].s.length) li++;
                if (li >= typing.length) { typing = null; break; }
                var q = typing[li];
                q.n++;
                q.l.setString(q.s.substr(0, q.n));
            }
        };
        function show() {
            page++;
            txt.removeAllChildren(true);
            var lines = pages[page], h = (lines.length - 1) * TU.lineH;
            typing = [];
            typeAcc = 0;
            li = 0;
            for (var i = 0; i < lines.length; i++) {
                var l = BPArt.label(lines[i], TU.size, { color: TU.color, shadow: false }), lw = l._w();
                l._main.setAnchorPoint(0, 0.5);
                l._main.setPosition(-lw / 2, 0);
                l.setPosition(0, h / 2 - i * TU.lineH);
                l.setString('');
                txt.addChild(l);
                typing.push({ l: l, s: lines[i], n: 0 });
            }
            txt.setScale(0.9);
            txt.runAction(cc.scaleTo(0.16, 1).easing(cc.easeBackOut()));
            if (witch && page > 0) {                               // sang trang: cô nhún gật nhẹ
                witch.runAction(cc.sequence(cc.moveBy(0.1, 0, 10).easing(cc.easeSineOut()),
                                            cc.moveBy(0.16, 0, -10).easing(cc.easeBackOut())));
            }
            if (warn) warn.setVisible(page === o.warnAt);
            BPSound.play('popup');
        }
        show();
        T.next = function () {
            if (typing) { typeAll(); return; }                     // đang hiện chữ: chạm = hiện hết trước
            if (page < pages.length - 1) { show(); return; }
            T.card = null; T.next = null; T.tick = null;
            self._tutFreeze = !!(self.tut && self.tut.card) || !!(self.intro && (self.intro.card || self.intro.q.length));
            card.runAction(cc.sequence(cc.fadeOut(0.15), cc.removeSelf(true)));
            if (lifted) {
                lifted.setLocalZOrder(BPG.Z.bub);
                if (hd) hd.removeFromParent(true);
                for (var si = 0; si < shade.length; si++) shade[si].setColor(cc.color(255, 255, 255));
            }
            if (done) done();
        };
        T.cardT = 0;
    },

    /* ── chạm ───────────────────────────────────────────────────────────────────────────────────────────────── */

    _initTouch: function () {
        var self = this;
        this._ls = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) { return self._onTap(self.stage.convertToNodeSpace(t.getLocation())); }
        });
        cc.eventManager.addListener(this._ls, this);
    },

    _onTap: function (p) {
        if (this.over || this.paused) return true;
        // thẻ hướng dẫn: chạm đâu cũng qua câu (chặn chạm nhầm ngay lúc thẻ vừa hiện)
        var H = this.tut && this.tut.card ? this.tut : (this.intro && this.intro.card ? this.intro : null);
        if (H) { if (H.cardT > 0.35 && H.next) { H.cardT = 0; H.next(); } return true; }
        var G = this.G, i;
        if (cc.pDistance(p, this.pausePos) < 48 * BPG.HUD.k) { this._pause(); return true; }
        if (this.intro && this.intro.q.length) return true;    // thẻ giới thiệu khách sắp hiện: chưa cho chạm bàn
        var pb = cc.p(p.x, p.y - this.barOff);                  // toạ độ trong lớp thanh vật phẩm
        for (i = 0; i < this.boostN.length; i++) {
            var bn = this.boostN[i];
            if (cc.pDistance(pb, bn.getPosition()) < 66) { this._useBooster(i); return true; }
        }
        var sp = this.speedN.getPosition();
        if (Math.abs(pb.x - sp.x) < 100 && Math.abs(pb.y - sp.y) < 50) { this._toggleSpeed(); return true; }
        if (this._recipeAt(p)) return true;
        if (G.state !== 'play' || pb.y < BPLayout.bg.barTop) return true;
        var best = null, bd = 1e9;
        for (i = 0; i < G.slots.length; i++) {
            var s = G.slots[i], n = this.crates[s.id];
            if (!n || s.row >= this.visR) continue;
            for (var k = 0; k < n._cells.length; k++) {
                var c = n._cells[k], q = c.getPosition(), sc = c.getScaleX();
                var hw = 98 * sc, hh = 60 * sc;
                if (Math.abs(p.x - q.x) <= hw && Math.abs(p.y - q.y) <= hh) {
                    var d = Math.abs(p.x - q.x) + Math.abs(p.y - q.y);
                    if (d < bd) { bd = d; best = s; }
                }
            }
        }
        if (!best) return true;
        var r = G.tap(best.id);
        if (r === 'ok' && this.crates[best.id]) this.crates[best.id]._tap0 = Date.now();
        if (r === 'ok' && this.tut) this._tutTapped(best);
        if (r === 'blocked' && best.row === 0) this._bump(best);
        return true;
    },

    /** Bảng PAUSED (m5_pause_t): nhạc / tiếng / rung, RESUME, QUIT mất 1 tim (gốc "You will lose 1 heart!"). */
    _pause: function () {
        if (this.paused || this.over) return;
        var self = this;
        this.paused = true;
        BPPopups.pause(this, {
            onResume: function () { self.paused = false; },
            onQuit: function () {
                self.over = true;
                BPSave.loseLife();
                if (typeof Analytics !== 'undefined' && Analytics.logEvent) Analytics.logEvent('bp_day_quit', 'D' + self.day);
                self.scene.backToLobby();
            }
        });
    },

    onBack: function () {
        var p = this._popups[this._popups.length - 1];
        if (p) { p.onBack(); return; }
        this._pause();
    },

    /* ── kết thúc ───────────────────────────────────────────────────────────────────────────────────────────── */

    /** Cứu màn (m4_saveme): QC miễn phí hoặc gem 900 / 1800 / 2400 theo lần dùng trong ngày. */
    _onSaveMe: function (kind) {
        var self = this, G = this.G;
        BPSound.play('saveme');
        this.runAction(cc.sequence(cc.delayTime(0.6), cc.callFunc(function () {
            BPPopups.saveMe(self, kind, G.saveme ? G.saveme.gems : 900,
                function () { G.applySaveMe(); BPSound.play('reward'); },
                function () { G.declineSaveMe(); });
        })));
    },

    _onWin: function (e) {
        var P = this.prof, R = this.rec, self = this;
        this.over = true;
        P.coins += e.coins;
        P.gems += e.gems;
        // sảnh hiện sau ngày này: xu + gem popup thắng (cả tip, cả x2 QC) bay về ví (BPLobby.pend, anh 16/11)
        if (typeof BPLobby !== 'undefined') BPLobby.pend = { coins: e.coins, gems: e.gems + (this._tips || 0) };
        R.best = Math.max(R.best || 0, this.day);
        R.day = Math.min(BPLevels[this.shop.id].length, Math.max(R.day || 1, this.day + 1));
        P.retry = 0;
        BPSave.flush();
        BPSound.play('win');
        this.runAction(cc.sequence(cc.delayTime(0.4), cc.callFunc(function () { BPSound.play('confetti'); })));
        if (typeof Analytics !== 'undefined' && Analytics.logEvent) Analytics.logEvent('bp_day_win', 'D' + this.day);
        // ô gem của popup thắng = thưởng ngày + tip combo (tip đã cộng lúc giao; QC x2 nhân cả hai)
        var shown = { coins: e.coins, gems: e.gems + (this._tips || 0) };
        this.runAction(cc.sequence(cc.delayTime(1.2), cc.callFunc(function () {
            BPPopups.win(self, shown, function () { self.scene.afterWin(self.day); });
        })));
    },

    _onLose: function (e) {
        var self = this;
        this.over = true;
        this.prof.retry = (this.prof.retry || 0) + 1;
        BPSave.loseLife();
        BPSound.play('lose');
        if (typeof Analytics !== 'undefined' && Analytics.logEvent) Analytics.logEvent('bp_day_lose', 'D' + this.day + '_' + e.reason);
        this.runAction(cc.sequence(cc.delayTime(0.8), cc.callFunc(function () {
            BPPopups.lose(self, function () { self.scene.retry(self.day); }, function () { self.scene.backToLobby(); });
        })));
    },

    /* ── vòng chính ─────────────────────────────────────────────────────────────────────────────────────────── */

    update: function (dt) {
        var G = this.G;
        this._dt = Math.min(dt, 0.1);
        this._trT = (this._trT || 0) + dt;
        if (this._trT >= 20 && typeof BPTrail !== 'undefined') {       // mốc vết chơi mỗi 20 s (BPController)
            this._trT = 0;
            BPTrail.mark('D' + this.day + ':' + G.state + '@' + Math.round(G.t) + 's' + (this._popups.length ? ':pop' : ''));
        }
        this._stepLayout(this._dt);
        if (!this.paused && !this.over && !this._tutFreeze) {
            G.update(Math.min(dt, 0.1));
            if (G.speed > 1 && this.prof.x2.day !== this._x2Key()) {     // ngày đã xem QC: không trừ phút mua
                var X = this.prof.x2;
                X.bank = Math.max(0, X.bank - dt);
                if (X.bank <= 0) { X.on = false; G.setSpeed(false); this._syncSpeed(); BPSave.flush(); }
            }
        }
        var ev = G.drainEvents();
        for (var i = 0; i < ev.length; i++) this._onEvent(ev[i]);
        this._syncBelt();
        this._syncGrid();
        this._syncStations();
        this._syncFlights();
        this._syncCust();
        this._syncPatience();
        if (this.intro && this.intro.card) {
            this.intro.cardT += this._dt || 0.016;
            if (this.intro.tick) this.intro.tick(this._dt || 0.016);
        }
        this._animCust(Math.min(dt, 0.1));
        this._syncRecipes(Math.min(dt, 0.1));
        this._syncHud();
        this._tutTick();
    },

    onExit: function () {
        // bàn -> bàn (ngày kế / chơi lại): bàn mới showBanner trước khi bàn cũ rời -> ở đây chỉ gỡ listener, KHÔNG
        // hideBanner (TriPeaks 09/11 mất banner vì hide đến sau show); về sảnh thì BPLobby.onEnter hideBanner
        if (this._banner && typeof CasualAds !== 'undefined' && CasualAds.detachBanner) CasualAds.detachBanner(this);
        this._banner = false;
        this.unscheduleUpdate();
        BPSave.flush();
        BPArt.clearSkin(this);
        this._super();
    }
});
