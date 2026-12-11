/**
 * PocketSortDefs.js
 * Hằng số, bảng màn và LUẬT THUẦN của Coin Sort (clone Pocket Sort: Coin Merge Puzzle).
 *
 * File này KHÔNG được đụng tới cocos: script mô phỏng headless (tools/sim_pocketsort.js)
 * `eval` thẳng file này bằng node để chơi thử 38 màn. Hễ ở đây lỡ gọi cc.* một cái là
 * mất luôn khả năng kiểm chứng độ khó trước khi build — đúng cái bẫy đã giết Brick Quest
 * (một ngõ cụt toán học nằm sâu 30 lượt, mắt người không nhìn ra được).
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THỂ LOẠI THẬT LÀ GÌ (chỗ dễ đoán sai nhất)
 *
 * Tên game có chữ "Merge" nên rất dễ tưởng là 2048. KHÔNG PHẢI. Đếm phân bố bậc
 * coin trong cả 38 file màn gốc (gamedata/defaultlocalgroup_assets_all/SingleLevelData/
 * CalendarLevel1..38.json) cho kết quả tuyệt đối: MỌI bậc trong MỌI màn đều có ĐÚNG
 * 10 coin, không màn nào lệch một viên. Mà sức chứa một ô cũng đúng 10
 * (GameplayData.json -> Board.CoinsPerSlotCapacity = 10).
 *
 * 10 coin mỗi bậc + ô chứa 10 = luật ball-sort/water-sort: dồn đủ 10 coin cùng bậc
 * vào MỘT ô thì ô đó "sorted", cả chồng bay đi và ô bị đóng lại vĩnh viễn.
 * Xác nhận bằng dump: enum SlotState (dump.cs:331469) có hẳn giá trị
 * `Completed = 100` tách khỏi `Opened = 20`, và SingleLevelBoardLogic (dump.cs:325562)
 * có hàm riêng `private void CompleteSlot(int slotEntity)`. Nếu ô hoàn thành quay lại
 * dùng được thì nó đã trở về Opened chứ không cần thêm một trạng thái thứ ba.
 *
 * Chữ "Merge" trong tên là nói chế độ VÔ TẬN (GameMode 10) của bản gốc — chế độ đó có
 * nâng bậc. Chế độ MÀN (GameMode 20, chính là 38 màn lịch mà mình clone) không nâng
 * bậc: xem GameplayData.json -> Coins.NewTierMergeCoinsCount, và toàn bộ 38 màn không
 * màn nào có bậc lẻ số lượng để mà nâng.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * BẤT BIẾN CỦA VÁN — lý do luật "ô hoàn thành khoá vĩnh viễn" vẫn giải được
 *
 * Gọi F = tổng chỗ trống = open*10 - tổng số coin. Mỗi lần một ô hoàn thành, bàn mất
 * đi 10 coin VÀ mất luôn 10 chỗ chứa của ô đó, nên F KHÔNG ĐỔI suốt ván. Đây là điểm
 * mấu chốt: F là hằng số, chọn sẵn từ lúc thiết kế màn. Màn nào F nhỏ là màn ngặt.
 * Ví dụ màn 1 có 5 ô mở, 40 coin (4 bậc x 10), F = 50 - 40 = 10.
 *
 * Chính vì F là bất biến mà mô phỏng headless mới nói được điều gì có ý nghĩa: nó
 * không phải "chạy thử cho vui", nó đo đúng cái đại lượng quyết định sống chết.
 */


// ─── Font ────────────────────────────────────────────────────────────────────
//
// PS_FONT = Lilita One, đúng font bản gốc dùng cho mọi chữ to
// (bundle lilitaonefontasset_assets_all_*). Bản .ttf trong bundle là stub 0 byte
// (Unity TMP nén font thành atlas SDF, vứt nhị phân gốc) nên file trong repo tải từ
// kho google/fonts — vẫn là đúng font đó, chỉ khác nguồn. Giấy phép OFL 1.1 kèm ở
// res/PocketSort/OFL-LilitaOne.txt.
//
// PS_FONT_TEXT dùng cho dòng mô tả dài và bảng nhiệm vụ: Lilita One là kiểu chữ béo,
// đọc một dòng 30 ký tự ở cỡ 12 px là dính chữ. font_helve.ttf đã nằm sẵn trong APK
// nên tốn 0 byte đường truyền — với game tải qua CDN thì mỗi file là một lượt tải cho
// từng người chơi, không thêm font thứ hai chỉ để cho đẹp.
var PS_FONT      = 'res/PocketSort/ps_font.ttf';
var PS_FONT_TEXT = 'res/fonts/font_helve.ttf';


// ─── Bàn chơi ────────────────────────────────────────────────────────────────
//
// GameplayData.json -> Board: CoinsPerSlotCapacity = 10, SlotsPerLine = 5.
// Số ô tổng cộng 15 đọc từ độ dài mảng SlotsStates trong mọi file màn (luôn đúng 15),
// nên 15 / 5 = 3 hàng.
var PS_CAP   = 10;
var PS_COLS  = 5;
var PS_ROWS  = 3;
var PS_SLOTS = PS_COLS * PS_ROWS;

// Trạng thái ô. Bản gốc dùng enum SlotState với 8 giá trị (None/Locked/Opened/Free/
// Purchaseable/RentLocked/RentOpened/Completed) nhưng 5 giá trị giữa chỉ có nghĩa ở
// chế độ vô tận (mua ô, thuê ô bằng booster RentSlot). Trong 38 màn, SlotsStates chỉ
// từng nhận đúng 10 (Locked) và 20 (Opened) — đã quét cả 38 file. Nên ở đây gộp còn ba.
var PS_SLOT_LOCKED = 0;
var PS_SLOT_OPEN   = 1;
var PS_SLOT_DONE   = 2;

// Kiểu thua, giữ nguyên mã số của bản gốc (trường FailType trong CalendarLevel*.json)
// để đối chiếu lại với dữ liệu gốc lúc nào cũng khớp mắt.
var PS_FAIL_TIME  = 10;
var PS_FAIL_MOVES = 20;


// ─── Mã hoá một coin ─────────────────────────────────────────────────────────
//
// Một coin gói gọn trong MỘT số nguyên: 5 bit thấp là bậc (1..14), bit 32 là cờ "úp
// mặt". Lý do không dùng object {tier, hidden}: mô phỏng headless chạy hàng trăm
// nghìn ván, mỗi ván sao chép trạng thái bàn liên tục; mảng số nguyên sao chép bằng
// slice() nhanh hơn mảng object cả chục lần, và quan trọng hơn là so sánh hai coin
// chỉ còn một phép ===.
//
// Cờ úp mặt nằm CHUNG trong mã số chứ không tách riêng là có chủ ý: coin úp không
// bao giờ được gộp cùng dải với coin ngửa, mà so sánh nguyên mã số thì điều đó tự
// đúng — hai coin úp/ngửa cùng bậc có mã khác nhau nên psTopRun() tự dừng lại.
var PS_HIDDEN_BIT = 32;
var PS_MAX_TIER   = 14;   // UiIcons_Coin1..Coin14 trong bundle sharedui

function psTier(c)     { return c & 31; }
function psIsHidden(c) { return c >= PS_HIDDEN_BIT; }
function psReveal(c)   { return c & 31; }


// ─── Mạng và hồi sinh ────────────────────────────────────────────────────────
//
// Tất cả lấy nguyên từ bản gốc, không nắn:
//   GameplayData.json                : MaxLivesCount = 5, LivesRecoveryTimeSeconds = 1800
//   EconomicsRebalanceV2Data.json    : RefillOneLifePrice = 50, ReviveBoardPrice = 250,
//                                      ReviveIncreasePrice = 85, MaxRevivesCount = 4
//   GameplayData.SingleLevelParameters: AdditionalMovesCount = 5, AdditionalTime = 30
//
// EconomicsRebalanceV2Data là bảng MỚI NHẤT trong bốn bảng kinh tế (Economics,
// EconomicsV2, EconomicsRebalance, EconomicsRebalanceV2) — chọn bản cuối vì đó là
// bảng đã qua nhiều vòng chỉnh của chính studio, không phải bản đầu tay.
var PS_MAX_LIVES        = 5;
var PS_LIFE_SEC         = 1800;
var PS_REFILL_LIFE_COST = 50;

var PS_REVIVE_COST  = 250;   // giá lần hồi sinh đầu trong một màn
var PS_REVIVE_STEP  = 85;    // mỗi lần hồi sinh tiếp theo cộng thêm
var PS_MAX_REVIVES  = 4;
var PS_ADD_MOVES    = 5;     // hồi sinh ở màn tính lượt: được thêm 5 nước
var PS_ADD_TIME     = 30;    // hồi sinh ở màn tính giờ: được thêm 30 giây

/** Giá lần hồi sinh thứ n (n bắt đầu từ 0). Công thức tuyến tính đúng như bản gốc. */
function psRevivePrice(n) {
    if (n < 0) n = 0;
    if (n >= PS_MAX_REVIVES) return -1;   // -1 = hết lượt hồi sinh, không bán nữa
    return PS_REVIVE_COST + PS_REVIVE_STEP * n;
}


// ─── Ba booster ──────────────────────────────────────────────────────────────
//
// CHỌN THEO DỮ LIỆU, không chọn theo cái nào nhìn ngầu. Mỗi BoosterData/*.json có
// trường AvailableInGameModes: 10 = chế độ vô tận, 20 = chế độ màn (cái mình làm).
// Lọc lấy 20 thì còn đúng ba:
//
//   UndoBoosterData     Type 25  modes [20]     loc_en "Rewind"
//   FreeMoveBoosterData Type 30  modes [10,20]  loc_en "Swap"
//   ReverseBoosterData  Type 35  modes [20]     loc_en "Magnet"
//
// Hammer ("Breaker"), Shuffle ("Fan Blast"), RentSlot đều là modes [10] nên không
// có mặt ở đây — bê chúng vào là bịa.
//
// GIÁ: BÁN LẺ TỪNG LƯỢT, KHÔNG BÁN GÓI 3.
//
// Bảng gốc (EconomicsRebalanceV2Data.json -> Boosters) ghi gói 3 lượt: type 25 giá 150,
// type 30 và 35 giá 110. Nhưng bản gốc còn có cửa hàng gem, gói nạp, rương, quà ngày —
// bên mình đã gỡ hết, gem chỉ chảy vào từ gộp và từ quảng cáo. Đo trên 400 ván mô phỏng
// (xem mục 10.7 tài liệu): với thang thưởng mới người chơi kiếm ~126 gem/màn, tức một
// gói 150 gem là gần trọn một màn cày để mua thứ mình chưa kịp biết có hợp không.
//
// Nên giá ở đây là giá MỘT LƯỢT (pack: 1) và định theo sức mạnh thật của món đồ:
//   REWIND  80  — chỉ lùi một nước, sai một cái sửa ngay, phải rẻ nhất.
//   SWAP   140  — dọn được đúng một viên đỉnh sang ô trống.
//   MAGNET 200  — lộn ngược cả ô, moi được cả chồng bị chôn: mạnh nhất, đắt nhất.
// Bảng cũ để REWIND đắt nhất là ngược với sức mạnh của nó.
//
// ══ VÌ SAO NHÂN ĐÔI SO VỚI BẢNG 40/70/100 ══════════════════════════════════════
//
// Chủ dự án xem bản đo xong chốt "giá item cho cao lên". Thang 40/70/100 trên thu
// nhập đo được (~127 gem/màn) cho 3,2 lượt REWIND hoặc 1,3 lượt MAGNET MỖI MÀN —
// tức là món đồ nào cũng mua được ngay trong màn vừa kiếm ra tiền, chẳng phải cân
// nhắc gì. Nhân đôi thành 80/140/200 thì một màn đủ mua 1,6 REWIND, còn MAGNET phải
// gom hai màn (hoặc bốn lượt quảng cáo) — món mạnh nhất mới thành thứ phải dành dụm.
//
// Một lượt quảng cáo trả PS2_AD_GEMS (50) nên: 2 quảng cáo ~ 1 REWIND, 4 ~ 1 MAGNET.
//
// Tên hiển thị lấy đúng chuỗi tiếng Anh trong bảng localization của bản gốc
// (booster_undo = "Rewind", booster_free_move = "Swap", booster_reverse = "Magnet")
// và mô tả rút từ *_hint tương ứng. Toàn ASCII — font không có ký tự lạ nào.
var PS_BOOSTERS = [
    {
        id: 'rewind', type: 25, name: 'REWIND', cost: 80, pack: 1,
        icon: 'ps_boost_rewind.png',
        hint: 'UNDO YOUR LAST MOVE'
    },
    {
        id: 'swap', type: 30, name: 'SWAP', cost: 140, pack: 1,
        icon: 'ps_boost_swap.png',
        hint: 'MOVE TOP COIN TO A FREE SLOT'
    },
    {
        id: 'magnet', type: 35, name: 'MAGNET', cost: 200, pack: 1,
        icon: 'ps_boost_magnet.png',
        hint: 'REVERSE THE ORDER OF A SLOT'
    }
];

function psBoosterDef(id) {
    for (var i = 0; i < PS_BOOSTERS.length; i++) {
        if (PS_BOOSTERS[i].id === id) return PS_BOOSTERS[i];
    }
    return null;
}


// ─── Nhịp hoạt hình ──────────────────────────────────────────────────────────
//
// GameplayData.json -> LookAndFeel:
//   RaiseHeight = 1.2            (đơn vị Unity; ở đây quy thành hệ số nhân bước xếp
//                                 chồng, xem PS_RAISE_FACTOR)
//   CoinsBaseMoveDuration = 0.25
//   CoinsMoveWaveTotalDelay = 0.125  -> chia đều cho số coin trong dải
//   CoinsCollapseDuration = 0.025
//
// PS_RAISE_FACTOR là chỗ giải bài toán "kéo thả trên cảm ứng phải nhìn rõ": ngón tay
// che mất đúng chỗ mình đang chạm, nên dải coin được nhấc LÊN khỏi điểm chạm 1.2 lần
// bước xếp chồng trước khi bay. Bản gốc làm y vậy, và đó là lý do RaiseHeight tồn tại.
var PS_RAISE_FACTOR   = 1.2;
var PS_MOVE_DUR       = 0.25;
var PS_WAVE_TOTAL     = 0.125;
var PS_COLLAPSE_DUR   = 0.025;


// ─── Bảng 38 màn thật ────────────────────────────────────────────────────────
//
// Trích từ 38 file gamedata/defaultlocalgroup_assets_all/SingleLevelData/
// CalendarLevel1..38.json. (Trường LevelId trong file nhảy cóc 1..33 rồi 39..43 —
// studio xoá vài màn giữa chừng; ở đây đánh số lại tuần tự 1..38 theo đúng thứ tự
// mảng `levels` trong CalendarLevelsData.json.)
//
// Mỗi dòng: [ soOMo, tinhTheoLuot, gioiHan, doKhoHienThi, 'banCo' ]
//
//   soOMo         số ô mở, đọc từ SlotsStates (State 20 = Opened). Trong cả 38 màn,
//                 các ô mở LUÔN là một tiền tố liên tục 0..n-1, đã kiểm cả 38 file —
//                 nên chỉ cần lưu một con số thay vì mảng 15 phần tử.
//   tinhTheoLuot  0 = FailType 10 (hết giờ thì thua), 1 = FailType 20 (hết lượt).
//   gioiHan       TimeLeft (giây) hoặc MovesLeft tuỳ cờ trên.
//   doKhoHienThi  VisualDifficulty (20/30/40/50) — bản gốc dùng để tô sao trên lịch.
//   banCo         15 ô ngăn bởi '/', mỗi coin một ký tự, PHẦN TỬ ĐẦU LÀ ĐÁY CHỒNG
//                 (đúng thứ tự PacksPerSlot[].Packs[] trong file gốc).
//                 'A'..'N' = bậc 1..14 ngửa;  'a'..'n' = bậc 1..14 ÚP MẶT.
//
// Vì sao nén thành chuỗi thay vì để JSON: cả bảng chỉ còn 5,2 KB. Dạng JSON đầy đủ
// (CoinType/CoinTier/GroupId/Count cho từng gói) là hơn 400 KB. Game này tải qua CDN,
// 400 KB là 400 KB nhân với số người chơi, mỗi lần mở app.
var PS_LEVELS = [
    [ 5, 0,  90, 20, 'DDBBDDAA/CCCBBDDCCC/CCAAABBB/AADD/BBBCCAAADD'],
    [ 7, 0, 180, 20, 'AABBCCDDD/EEAABBCCC/BBCDFEEAA/CCDDFFEE/BBCCDDFFF/FFEEAABB/DDFFEEAA'],
    [15, 0, 180, 20, 'hhhggLLLHH/gggbbEEEGG/dddmmGGGDD/ccciiFFFCC/aaaccKKKAA/jjjllCCCJJ/iiihhJJJII/fffjjAAAFF/eeeddHHHEE/kkkffMMMKK/llleeIIILL/mmmaaBBBMM/bbbkkDDDBB//'],
    [ 7, 0,  45, 20, 'EEEDDDDD/DDDEEEAADD/EECCAAAACC/CC/BBBAABBBBB/BBAACCCCEE/'],
    [15, 0, 105, 20, 'EEKKeeJJJ/IIIFFF/DDJJJLLJJ/BBHHHeeeHH/MMDDDBBBGG/GGGMMMII/HHJJLLLDD/CCAAACC/LLeeeLLLKK/KKKII/GGbbbHHHBB/FFFiiiFFFF/AAAAACCCAA/MMMdddMM/KKKgggCCC'],
    [15, 1,  70, 30, 'DCGEDGGCBD/FDBFFBD/FBEFFD/AHCHCGGBDD/GBFBGGF/HHEAEHH/DDGHCBEE/AACEHCA/FACEAFAEA/BCHEBGHAC/////'],
    [15, 0, 120, 20, 'LLL/bbbbFFF/caaaHH/cbbbkkkCC/fMMMMM/aaaaC/hbbbLL/ggmmmdddKK/kklllaaaGG/fgggcccFF/lkkkeeeCC/eedddfffEE/ddhhhgggDD/hlHH/hmmEEE'],
    [15, 0, 120, 30, 'EEEEEJJJEE/CCAAccKKK/IIFFFHHHDD/GGGbbbGG/IIIGGGBB/LLLBB/FFccccccAA/AAAdddLLLL/bbbLLL/DDHHHiiiHH/JJeeeJJ/HHKKFFFMM/MMKKKFFKK/GGMMMDDDII/AAAmmmJJJ'],
    [10, 1,  45, 50, 'AHHDDHH/EEEBBAAA/BBFFFDDD/GGFFHEEC/DDGGG/BBBBBBFFF/HHHHCCHGGG/AAEEAA/GGDDDFFCC/AAECCEECCC'],
    [15, 0, 105, 20, 'aaaEELLLL/DDeeeCCFF/ccDDDcccJJ/MMMKbbbHH/hhhhhBBBB/JJiiiAAAMM/IILLIIFFFF/bbbGG/jjjKKKGGG/KKKFFiiiEE/DDDcccAAAA/FFMMKKK/DDeeeJJJ/GGGGG/llllHHHMMM'],
    [15, 0, 105, 30, 'LLAAALLL/IIIIHHHEEE/BBMMMIIE/GGGFFFHHHH/DDLLLDDDDD/MMJJBBBF/LLGGDDDCCC/MMAAGGFFF/FFFAAAIIK/HHHJJJCC/BBJJJBBBKK/KKK/EEEAAIIKK/JJMMMCCKK/CCCEEEGGG'],
    [15, 1,  70, 40, 'AACFCAA/HGCHHDC/HFECFHFCF/HDGHHGD/FFECAEF/FAEAEBBGDD/BGHGBBH/GEACGBAFE/DEBCDBBEGD/DDBAEGC/////'],
    [15, 0, 120, 30, 'IIlllIIIKK/GGfffEEEFF/LLKKllAAA/MMBBBMM/KKKHHDD/EEAAIIIJJ/CCCgggCC/KKKlllMMM/CCJJJFFFGG/BBBBBMMMBB/JJAAAIIAA/GGGCCCHH/FFEEEJJJEE/dddhhhDD/HHHDDD'],
    [15, 0, 120, 30, 'DDJJJHHJJ/FFFCCCFF/CCCfffBB/eeeBBAA/MMMMMKKKMM/KKMMMKK/AAAbbbAA/CCLLLGGGLL/HHIIIHHHEE/LLgggDDDGG/GGJJhhhDD/IIEEIIJJJ/BBBAAA/EEEIIIKKK/FFdddLLLCC'],
    [15, 1,  70, 50, 'HEDCDHD/CGGFCGGFC/EGDGEFD/BEGCGBD/AHHHBABAH/EHCBDHBGE/DBABADD/GFFEEFECF/FFFCEAA/ABCBCAHAH/////'],
    [10, 0,  80, 30, 'BBBDDFFCCC/AAFFF/HHHGGGDDD/GGGGAAA/EEEHHHFF/DDBBDDDGGG/BBCCCCEE/CCCAAAAA/EEEBBBEE/HHHHFFF'],
    [15, 1,  50, 30, 'HHDDDAAAII/HHHIIIHH/FFGGFFCCC/BBBBBLLLBB/JJJMMM/LLBBBLL/MMMJJJMM/IIIHHHJJ/GGGJJMM/AAEEEDDDEE/KKFFFKKKGG/GGGFFFLLL/EECCKKKDD/DDCCCKKCC/IIAAAEEEAA'],
    [10, 1,  70, 40, 'EGCBCEC/CDADACC/HHHBGAA/AEEEDADAE/BFFHBFFHB/GEBDCEDFG/ADBDBAEAE/DGFBFDC/FHHGGHGBH/GFCFGHC'],
    [10, 0, 105, 30, 'AAAFFFCCC/GGGD/CCCCDDDD/BBBBGGG/HHHEEEHH/EEAAAAHH/DDDDDFFEE/HHHBBBGG/CCCEEEFFF/BBBFFGGAAA'],
    [15, 1,  70, 30, 'MMMBBBGGA/FFEEEFFFFF/KKDDDLLJ/DDBBKKKH/KKBBBKKKAA//BBDDDGGAA/JJJIILLAA/GGGJJJCCC/LLLLMMMJJJ/CCCHHHMMMM/DDIICCHHH/EEIIIEEEAA/EECCFFFGGG/HHHIIILLA'],
    [15, 1,  70, 40, 'FFFHCDD/EFFCCFCHF/CEBECFB/GCBHBGB/BADADBB/CGHABGAEC/DAHAHDGDG/DGGGADADG/HEEFHEEFH/ACEHEAB/////'],
    [10, 0, 180, 30, 'DDCBGEE/DDGGGCCEEE/CCDAAFH/AADGGHE/DDFFFCGGG/HHCBBECE/FFDDHHHH/EEAAAGAFF/BBHFFAH/BBABBBCC'],
    [10, 0,  90, 30, 'CCEEEHHGGG/HHCDDAFF/CCHBEGG/BBDBBBHHH/DDCEEFGG/GGDDDEDAA/CCAAAHEEE/BBFAAD/FFHBBG/AACCFFFF'],
    [10, 1,  45, 50, 'BCBBCAAC/FEAAECCEEE/EDCCDCCDD/DGGGFFHHH/AHEEHEEHH/GDDDAABBB/FBBBBFAAA/HFGGFHHGG/CGDDGFFF/'],
    [15, 0,  90, 40, 'DDDDD/MMMMLLLHHH/GGGKKKDDD/FFMMFFAAAA/CCCIIIBBBB/BBBEEMMMM/KKKAAFFFEE/JJJDD/GGFFFBBBHH/AAHHKKK/LLLLLJJJJ/CCEEEGGG/IICCCIIIGG/CCEEEIIAA/HHHKJJJLL'],
    [10, 1,  70, 40, 'GGHCHGG/ABEBAAE/ECFHCECHC/DFAHDAAFBD/BFGHBAGCF/EBHEEDH/DDAGFBH/CCFHGFC/CGFGFAABDD/EDBEEBD'],
    [10, 1,  70, 40, 'CCEEFFCCC/HAFFGBBG/CFCHFGAAD/BBDHGHGD/FFGGGEEBA/FFEECAAEE/BDBABAB/DAEDEHDDH/HACCGG/DHDBHH'],
    [10, 1,  70, 40, 'AAABBBEEE/EEAADDDDD/AAFFFFCC/CCCAAACC/BBBBDDD/HHHEEGGFFF/FFFEEEBBB/CCCHHHGG/GGGDD/HHHHGGG'],
    [10, 1,  45, 50, 'CCC/ADFFDBBB/EFAAFAAFF/BEGGEAAEEE/GHEEHEEHH/FDDDBBHHH/CACCAGGA/HBDDBHHDD/DFFFGG/BCCCCBGGG'],
    [10, 1,  50, 40, 'CGHHGCCHH/DFEEFEEFF/GDBBDEEDDD/FHHHGGCCC/EHFFHGGG//AEAAEBBE/GAAAAGBBB/BCDDCDDCC/HFFFBBAAA'],
    [15, 1,  70, 40, 'DDDDAAAHHH/HHHLLDDMM/FFFHHHEEE/JJIIIFFMM/BBBLLLDDM/GGIIIDDH/MM/EEEBBBAAAA/IILLEEBBB/AAAJJJFFM/KKCCCKKKKK/CCEEKKKFFF/IIJJGGGB/GGJJJGGGMM/CCLLLCCC'],
    [15, 1, 100, 40, 'CCCBBlllII/JJiiiMMM/MMlllEEEHH/JJJmmmEEEE/GG/JJJCdddAA/LLKKLLBBBB/BBHHCCC/ffHHHfffMM/JJiiiFFBB/aaaaaDDDD/dddGGGG/eeeIIKKKK/fffCCCGGGG/KKKKHHHAAA'],
    [15, 1, 100, 40, 'JJIIAAA/lllKKKFFFF/gggMMDDBB/AAjjjDDG/CChhhCCCCC/fffIIIEEB/IIjjjEEBB/DDDDfffGGG/bbK/KKKmmmDDB/HHmmmHHH/HHLLcccEEE/JJMMLLKKK/AAIIIaaaBB/eeegggLLL'],
    [10, 1,  70, 50, 'HHCDACFF/BCGGBAFBH/BGAGDADA/BCHDHEH/CCEBGGEAD/GBGCAEFFH/BDFDECEHH/DFEDADEAA/CFGFE/BCFGHEB'],
    [15, 1, 100, 50, 'JJFAAIEI/IKJJIFLKKG/GGMMGCMM/KLKGMMC/BBDJJGJMJM/MFMFKKA/CCICGII/JLJLDDB/FHHDHKHKH/EAEAEHHFFB/CLLLDDEE/IIBBDAABLA/HHGGCKEEG/EEBHALICCF/AFDDFBBCDL'],
    [10, 1,  70, 50, 'CCADEABB/ABFBG/FHFAEGBBC/HACDCGC/HDBDGAGCC/HABFCGH/DBGDEDGEE/HFEFDEDE/AAGHFFGED/HAFFHEBHC'],
    [15, 1, 100, 50, 'JJDHHCHIHI/MMCCGEAAC/HBHBDDJ/CCIICGII/GBBBDDAA/LEHHLKBEEC/HHKFFLAL/GGLGCLL/AAJMFBLGGK/EBECIIG/KMMDMEMEM/IKIKEEF/AFAFAMMKKJ/LLJJDFFJBF/FKDDKJJGDB'],
    [15, 1, 100, 50, 'GMGMDDJ/FFHFKHH/HCGGHLMCCK/BBJIAMHFFL/GGLAAHBH/LIIDICICI/ALDDLJJFDM/IIKKFCBBK/CMCKEEF/KKEEKFEE/JJDGGKGEGE/ELELCCA/AFMMMDDBB/HHJJDAJMA/BABABIILLJ']
];

function psLevelCount() { return PS_LEVELS.length; }


// ─── Đọc một màn thành trạng thái chơi được ──────────────────────────────────

/**
 * Giải mã một ký tự bàn cờ thành mã coin.
 * 'A'..'N' -> bậc 1..14 ngửa;  'a'..'n' -> bậc 1..14 úp mặt.
 * Trả 0 nếu ký tự lạ (không xảy ra với bảng trong file này, nhưng để đó cho chắc:
 * một ký tự sai mà lọt qua im lặng thì lỗi hiện ra cách đó ba mươi nước đi).
 */
function psDecodeCoin(ch) {
    var c = ch.charCodeAt(0);
    if (c >= 65 && c <= 78) return c - 64;                    // A..N
    if (c >= 97 && c <= 110) return (c - 96) | PS_HIDDEN_BIT; // a..n
    return 0;
}

/**
 * Dựng trạng thái ván cho màn thứ `idx` (0-based).
 *
 * Trả về object THUẦN dữ liệu, không tham chiếu ngược lại PS_LEVELS, nên lớp game
 * cứ việc đập vào nó thoải mái mà không làm hỏng bảng gốc cho lần chơi sau.
 */
function psParseLevel(idx) {
    var row = PS_LEVELS[idx];
    var open = row[0], byMoves = row[1], limit = row[2], vdiff = row[3];
    var parts = row[4].split('/');

    var slots = [], states = [], i, j;
    for (i = 0; i < PS_SLOTS; i++) {
        var stack = [];
        var s = (i < parts.length) ? parts[i] : '';
        for (j = 0; j < s.length; j++) stack.push(psDecodeCoin(s.charAt(j)));
        slots.push(stack);
        states.push(i < open ? PS_SLOT_OPEN : PS_SLOT_LOCKED);
    }

    var st = {
        level:   idx,
        open:    open,
        byMoves: byMoves,
        limit:   limit,
        vdiff:   vdiff,
        slots:   slots,
        states:  states,
        moves:   0,             // số nước đã đi
        left:    limit,         // lượt còn lại hoặc giây còn lại
        done:    0,             // số ô đã hoàn thành
        over:    0              // 0 đang chơi, 1 thắng, -1 thua
    };

    // Coin úp nằm ở ĐỈNH ngay từ đầu thì phải lật ngay: bản gốc chỉ giấu những coin
    // bị che. Đã quét cả 38 màn và không màn nào có coin úp ở đỉnh, nhưng gọi ở đây
    // là để luật tự nhất quán chứ không dựa vào việc dữ liệu tình cờ sạch.
    psRevealTops(st);
    return st;
}

/** Bản sao sâu vừa đủ để mô phỏng thử nước đi mà không đụng trạng thái thật. */
function psCloneState(st) {
    var slots = [], i;
    for (i = 0; i < st.slots.length; i++) slots.push(st.slots[i].slice());
    return {
        level: st.level, open: st.open, byMoves: st.byMoves, limit: st.limit,
        vdiff: st.vdiff, slots: slots, states: st.states.slice(),
        moves: st.moves, left: st.left, done: st.done, over: st.over
    };
}


// ─── Luật đi ─────────────────────────────────────────────────────────────────

/**
 * Độ dài dải coin GIỐNG HỆT NHAU ở đỉnh chồng.
 *
 * Bản gốc gọi cái này là FindEdgeCoinsRange (dump.cs:326087 — CoinsLogic, hàm
 * `private Range FindEdgeCoinsRange(int slotEntity)`) và luôn nhấc cả dải chứ không
 * nhấc từng viên. So sánh nguyên mã coin (không phải chỉ bậc) nên dải tự dừng khi
 * gặp coin úp — đúng ý: chưa lật thì chưa biết bậc, không được phép gộp.
 */
function psTopRun(stack) {
    var n = stack.length;
    if (n === 0) return 0;
    var top = stack[n - 1], k = 1;
    while (k < n && stack[n - 1 - k] === top) k++;
    return k;
}

function psSlotFree(stack) { return PS_CAP - stack.length; }

/**
 * Ô đích có nhận được coin `coin` không.
 *
 * Bản gốc: CoinsLogic.IsTargetSlotSuitable(ref Slot targetSlot, CoinInfo sourceCoinInfo)
 * — chỉ nhận CoinInfo của MỘT coin, không nhận số lượng. Đó là bằng chứng gián tiếp
 * quan trọng cho luật rót từng phần ở psDoMove: nếu bắt buộc rót trọn dải thì hàm
 * kiểm tra đã phải biết dải dài bao nhiêu.
 */
function psTargetOk(st, to, coin) {
    if (st.states[to] !== PS_SLOT_OPEN) return false;
    var t = st.slots[to];
    if (t.length >= PS_CAP) return false;
    if (t.length === 0) return true;
    return t[t.length - 1] === coin;
}

/** Nước đi from -> to có hợp lệ không (chưa thực hiện). */
function psCanMove(st, from, to) {
    if (from === to) return false;
    if (from < 0 || to < 0 || from >= PS_SLOTS || to >= PS_SLOTS) return false;
    if (st.states[from] !== PS_SLOT_OPEN) return false;
    var f = st.slots[from];
    if (f.length === 0) return false;
    var coin = f[f.length - 1];
    if (psIsHidden(coin)) return false;   // không bao giờ xảy ra vì đỉnh luôn được lật
    return psTargetOk(st, to, coin);
}

/**
 * Lật mọi coin úp đang lộ ra ở đỉnh. Trả về mảng chỉ số ô vừa có coin được lật,
 * để lớp game biết chỗ nào cần chạy hoạt hình lật.
 *
 * Chỉ lật ĐÚNG coin đỉnh, không lật xuống dưới: bản gốc có hàm
 * CoinsLogic.IsHiddenCoin(in Slot slot, int index) nhận chỉ số, tức là cờ úp gắn theo
 * từng viên chứ không theo cả chồng.
 */
function psRevealTops(st) {
    var out = [], i;
    for (i = 0; i < PS_SLOTS; i++) {
        var s = st.slots[i];
        if (s.length === 0) continue;
        var last = s.length - 1;
        if (psIsHidden(s[last])) { s[last] = psReveal(s[last]); out.push(i); }
    }
    return out;
}

/**
 * Ô đã đủ 10 coin cùng bậc chưa. Bản gốc:
 * CoinsLogic.IsSlotFullAndContentMergeable(...) rồi
 * SingleLevelBoardLogic.CompleteSlot(int slotEntity).
 */
function psSlotSorted(st, i) {
    var s = st.slots[i];
    if (s.length !== PS_CAP) return false;
    var c = s[0];
    if (psIsHidden(c)) return false;
    for (var k = 1; k < PS_CAP; k++) if (s[k] !== c) return false;
    return true;
}

/**
 * Thực hiện nước đi. Trả về null nếu không hợp lệ, ngược lại trả bản mô tả để lớp
 * game dựng hoạt hình:
 *   { n, coin, from, to, revealed:[...], completed: idx | -1, win: 0|1 }
 *
 * GIẢ ĐỊNH PHẢI NÓI RÕ: rót TỪNG PHẦN. Khi dải ở đỉnh dài hơn chỗ trống của ô đích,
 * ở đây chuyển min(dài dải, chỗ trống) chứ không từ chối nước đi. dump.cs chỉ có chữ
 * ký hàm, không có thân hàm, nên KHÔNG đọc được bản gốc chọn cách nào. Chọn rót từng
 * phần vì ba lý do:
 *   1. IsTargetSlotSuitable chỉ nhận thông tin MỘT coin, không nhận số lượng.
 *   2. Đây là luật chuẩn của cả dòng water-sort, người chơi quen tay sẵn.
 *   3. Nó NỚI LỎNG luật, không siết. Nếu bản gốc thật ra chặt hơn thì clone chỉ dễ
 *      hơn bản gốc một chút, chứ không sinh ra màn không giải được — mà ngõ cụt mới
 *      là thứ giết game.
 * Mô phỏng headless có chạy cả hai biến thể để đo chênh lệch, xem báo cáo.
 */
function psDoMove(st, from, to) {
    if (!psCanMove(st, from, to)) return null;

    var f = st.slots[from], t = st.slots[to];
    var coin = f[f.length - 1];
    var run  = psTopRun(f);
    var free = psSlotFree(t);
    var n    = (run < free) ? run : free;

    for (var k = 0; k < n; k++) { f.pop(); t.push(coin); }

    st.moves++;
    if (st.byMoves) st.left--;

    var res = { n: n, coin: coin, from: from, to: to, revealed: [], completed: -1, win: 0 };

    // Ô đủ 10 coin cùng bậc: cả chồng biến mất và ô ĐÓNG VĨNH VIỄN (PS_SLOT_DONE).
    // Chỗ trống toàn bàn không đổi vì mất 10 coin thì cũng mất 10 chỗ chứa — xem
    // phần bất biến F ở đầu file.
    if (psSlotSorted(st, to)) {
        st.slots[to] = [];
        st.states[to] = PS_SLOT_DONE;
        st.done++;
        res.completed = to;
    }

    res.revealed = psRevealTops(st);

    if (psBoardCleared(st)) { st.over = 1; res.win = 1; }
    else if (psIsDead(st))  { st.over = -1; }
    return res;
}

/** Bàn sạch coin = thắng. */
function psBoardCleared(st) {
    for (var i = 0; i < PS_SLOTS; i++) if (st.slots[i].length > 0) return false;
    return true;
}

function psCoinsLeft(st) {
    var n = 0;
    for (var i = 0; i < PS_SLOTS; i++) n += st.slots[i].length;
    return n;
}

/** Còn nước đi hợp lệ nào không. Dùng để báo bí nước, không phải điều kiện thua. */
function psHasAnyMove(st) {
    for (var a = 0; a < PS_SLOTS; a++) {
        if (st.states[a] !== PS_SLOT_OPEN || st.slots[a].length === 0) continue;
        // Ô chỉ chứa toàn một bậc và đang là ô duy nhất chứa bậc đó thì đẩy đi đâu
        // cũng vô nghĩa, nhưng vẫn tính là "có nước" — bí thật hay không để psIsDead lo.
        for (var b = 0; b < PS_SLOTS; b++) {
            if (a !== b && psCanMove(st, a, b)) return true;
        }
    }
    return false;
}

/**
 * Đã chắc chắn thua chưa.
 *
 * Hai đường thua, khớp FailType của bản gốc:
 *   - màn tính lượt: hết lượt mà bàn chưa sạch
 *   - màn tính giờ: hết giờ mà bàn chưa sạch (lớp game trừ st.left theo dt)
 * Cộng thêm một đường thứ ba KHÔNG có trong bản gốc nhưng bắt buộc phải có ở clone:
 * hết nước đi hợp lệ. Bản gốc không cần vì chế độ vô tận luôn phát thêm coin; chế độ
 * màn thì bí nước là ngồi im tới hết giờ, mà ngồi im nhìn đồng hồ chạy là trải nghiệm
 * tệ nhất có thể. Bí nước -> kết thúc ngay, mở luôn bảng hồi sinh.
 */
function psIsDead(st) {
    if (psBoardCleared(st)) return false;
    if (st.left <= 0) return true;
    return !psHasAnyMove(st);
}


// ─── Ba booster: phần luật thuần ─────────────────────────────────────────────

/**
 * MAGNET — đảo ngược thứ tự coin trong một ô ("Reverse the order of coins in the slot",
 * booster_reverse_hint). Đảo cả chồng, kể cả coin úp; sau đó lật lại đỉnh.
 * Trả false nếu ô rỗng hoặc chỉ có 1 coin (đảo không đổi gì, đừng ăn của người ta
 * một lượt booster để không được gì).
 */
function psApplyMagnet(st, i) {
    if (st.states[i] !== PS_SLOT_OPEN) return false;
    var s = st.slots[i];
    if (s.length < 2) return false;
    s.reverse();
    psRevealTops(st);
    return true;
}

/**
 * SWAP — chuyển dải coin ở đỉnh ô `from` sang ô `to` BỎ QUA luật khớp bậc
 * ("place any item into a free slot", booster_free_move_hint).
 * Vẫn tôn trọng sức chứa, và vẫn có thể làm ô đích hoàn thành.
 */
function psApplySwap(st, from, to) {
    if (from === to) return null;
    if (st.states[from] !== PS_SLOT_OPEN || st.states[to] !== PS_SLOT_OPEN) return null;
    var f = st.slots[from], t = st.slots[to];
    if (f.length === 0) return null;
    var free = psSlotFree(t);
    if (free <= 0) return null;

    var coin = f[f.length - 1];
    var run  = psTopRun(f);
    var n    = (run < free) ? run : free;
    for (var k = 0; k < n; k++) { f.pop(); t.push(coin); }

    var res = { n: n, coin: coin, from: from, to: to, revealed: [], completed: -1, win: 0 };
    if (psSlotSorted(st, to)) {
        st.slots[to] = []; st.states[to] = PS_SLOT_DONE; st.done++; res.completed = to;
    }
    res.revealed = psRevealTops(st);
    if (psBoardCleared(st)) { st.over = 1; res.win = 1; }
    return res;
}

// REWIND không có hàm thuần: nó chỉ là khôi phục một bản psCloneState() đã cất trước
// mỗi nước đi. Để trong lớp game (PocketSortGameLayer) vì nó cần đồng bộ cả hoạt hình.


// ─── Kinh tế của lớp meta ────────────────────────────────────────────────────
//
// CẢNH BÁO TRUNG THỰC: từ đây xuống là số TỰ CHẾ, không phải số của bản gốc.
//
// Bản gốc là game có mua bán thật (bảng Bank/ShopData/PurchaseService): nguồn coin
// chính của người chơi là TIỀN THẬT, còn coin cho không thì rất nhỏ giọt — điểm danh
// ngày 1 chỉ 25 coin, ngày 2 là 40 (DailyRewardsRebalanceV2Data.json, RefIds
// ResourceReward Value 25 / 40), trong khi một lần hồi sinh giá 250. Tỉ lệ đó tồn tại
// để bóp người chơi tới chỗ mở ví.
//
// Clone này KHÔNG có mua bán. Bê nguyên tỉ lệ ấy sang thì cửa hàng booster thành đồ
// trang trí: kiếm đủ 110 coin phải điểm danh ba ngày. Nên vòi coin phải mở rộng ra,
// còn GIÁ thì giữ nguyên số gốc (150/110/110, 250+85, 50) — giữ giá là giữ được cảm
// giác tương quan của bản gốc, nới thu nhập là việc bắt buộc khi bỏ mất kênh IAP.
//
// Cách đặt con số thưởng: một màn giữa game (màn 20) mất tầm 3-4 phút. Cho 60 coin ở
// màn 1 và tăng 5 mỗi màn thì tới màn 20 được 155 coin — vừa đủ mua một gói booster
// sau mỗi màn mới, tức là cửa hàng luôn có việc để làm mà không lạm phát. Chơi lại màn
// đã qua chỉ 25 coin để cày lại màn 1 không thành cách kiếm tiền nhanh nhất.
var PS_WIN_BASE   = 60;
var PS_WIN_STEP   = 5;
var PS_WIN_REPLAY = 25;

function psWinReward(levelIdx, firstTime) {
    if (!firstTime) return PS_WIN_REPLAY;
    return PS_WIN_BASE + PS_WIN_STEP * levelIdx;
}

// Điểm danh 7 ngày. Hai ngày đầu lấy ĐÚNG số gốc (25, 40); năm ngày sau là phần kéo
// dài tự chế — bản gốc chỉ có vòng 4 ngày và hai ngày cuối trả bằng "vô hạn mạng 900s"
// và "booster RentSlot", cả hai đều là thứ chế độ màn không dùng tới. Ngày 7 nhảy lên
// 260 để chuỗi bảy ngày liền có một cái đích đáng giữ.
var PS_DAILY_REWARDS = [25, 40, 60, 90, 130, 180, 260];

// Ba nhiệm vụ hằng ngày. Tự chế hoàn toàn (bản gốc dùng hệ sự kiện/đua hạng phức tạp
// hơn nhiều và phụ thuộc máy chủ Nakama — xem NakamaLoginConfig trong bundle).
// Chỉ tiêu đặt quanh một phiên chơi bình thường: xong 3 màn, đi 60 nước, hoàn thành
// 12 ô. Ai chơi 10 phút là xong cả ba, không phải cày.
var PS_QUESTS = [
    { id: 'q_win',   name: 'CLEAR 3 LEVELS',     goal: 3,  reward: 60 },
    { id: 'q_moves', name: 'MAKE 60 MOVES',      goal: 60, reward: 40 },
    { id: 'q_slots', name: 'SORT 12 SLOTS',      goal: 12, reward: 50 }
];


// ═════════════════════════════════════════════════════════════════════════════
// CHẾ ĐỘ CHÍNH — xếp coin vô tận, có hàng chờ và nút DROP
// ═════════════════════════════════════════════════════════════════════════════
//
// Phần trên file này dựng chế độ MÀN (bảng CalendarLevelsData: 38 bàn cho sẵn, dọn
// sạch bàn là thắng). Đó KHÔNG phải thứ người chơi gặp khi mở bản gốc — ảnh chụp máy
// của bản v1.12.0.155 cho thấy màn chính là chế độ VÔ TẬN: bàn bắt đầu gần như trống,
// coin chảy vào qua nút DROP, và cái người chơi đuổi theo là bậc coin ngày một cao.
//
// Hai chế độ dùng CHUNG lớp luật đi ở trên (psTopRun / psTargetOk / psDoMove) vì luật
// nhấc-và-rót y hệt nhau. Chỗ khác nhau nằm ở nguồn coin và điều kiện kết thúc, nên
// phần này chỉ thêm ba thứ: máy phát gói coin, phép gộp 10-thành-2, và cấp người chơi.
//
// ─────────────────────────────────────────────────────────────────────────────
// LUẬT GỘP — lấy thẳng từ GameplayData.Coins của bản gốc
//
//     Coins: { "NewTierMergeCoinsCount": 1, "DefaultMergeCoinsCount": 2 }
//
// Đủ 10 coin cùng bậc trong một ô thì cả chồng gộp thành coin bậc trên: ra 2 viên,
// TRỪ khi bậc trên đó lần đầu xuất hiện trong ván thì chỉ ra 1 viên. Con số 1 ấy là
// cái phanh của toàn bộ nền kinh tế: mỗi bậc mới phải cày lại từ đầu chứ không được
// nhân đôi ngay, nếu không bậc cao sẽ trào ra chỉ sau vài phút.
//
// Hệ quả quan trọng cho chỗ trống: gộp 10 viên ra 2 viên là ô đang ĐẦY tự dọn 8 chỗ.
// Đó là cách DUY NHẤT tạo chỗ trống trong chế độ này — mọi thứ khác chỉ đổ thêm coin
// vào. Nên "thua" ở đây nghĩa là: bấm DROP mà không ô nào nhận nổi gói tiếp theo.
var PS2_KIND_OPEN = 0;   // ô bình thường
var PS2_KIND_LOCK = 1;   // ổ khoá vàng, chưa tới lượt mở
var PS2_KIND_BUY  = 2;   // ô mở được: chờ đủ cấp hoặc trả gem
var PS2_KIND_RENT = 3;   // ô thuê 60 giây (booster RentSlot, không nằm trong bảng màn)

// ─────────────────────────────────────────────────────────────────────────────
// BẢNG MÀN — chép nguyên từ StagesProgressData/DefaultStagesProgressData.json
//
// Mỗi dòng là MỘT màn của bản gốc, viết gọn thành chuỗi:
//
//     "<PlayerLevel> <CoinTier> <Count> <MaxGroupCountByDeal> <15 ô> <ô-mua> <cp>"
//
//   - CoinTier/Count  = TargetCoinsPack, tức NHIỆM VỤ: gom đủ Count đồng bậc CoinTier.
//   - 15 ô            = Slots.SlotsStates theo ĐÚNG thứ tự chỉ số 0..14 của bản gốc.
//                       O = mở (State 20 hoặc 30), $ = mở được (State 40), X = khoá (10).
//   - ô-mua           = "chỉ_số:giá_gem:cấp_tự_mở" lấy từ Price/OpenAtPlayerLevel.
//   - cp              = IsRealCheckPoint. Cột này thêm sau, và nó là cột QUYẾT ĐỊNH
//                       chuyện "một màn có mấy nhiệm vụ" — xem ps2StageGoals() bên dưới.
//                       Trước đây em đọc nhầm cột thứ 4 (MaxGroupCountByDeal) thành cột
//                       checkpoint; hai cột này khác nhau hoàn toàn, cột 4 là số NHÓM
//                       coin đặc biệt mỗi lượt chia, không dính gì tới nhiệm vụ.
//
// Vì sao chỉ 46 dòng trong khi bảng gốc có 166: từ màn 46 bản gốc sang "section" hai
// (CoinTierProgress.Sections = [5,8,10,13,15], [16,18,20,22,24], ...) và nhiệm vụ nhảy
// lên bậc 16 trở lên. Bộ ảnh đồng tiền chỉ có 14 bậc nên em cắt đúng chỗ bậc vượt 14,
// rồi cho vòng lại — xem PS2_STAGE_LOOP.
//
// Thứ tự chỉ số ô ĐÃ ĐƯỢC KIỂM CHỨNG bằng ảnh chụp anh gửi: ở màn 12 (LEVEL 8) ô số 9
// là "$ 600 @ cấp 11" và ô số 10 là "$ 1800 @ cấp 15". Trên ảnh, tấm xanh ghi
// "Level 11 / 600" nằm ở CUỐI HÀNG GIỮA còn ổ khoá vàng nằm ở ĐẦU HÀNG TRÊN. Vậy chỉ số
// 0..14 chạy từ hàng DƯỚI sang trái-phải rồi mới lên hàng trên — tức ô mở dần theo
// trái→phải, dưới→trên. psSlotPos2() bên dưới vẽ đúng thứ tự này.
//
// ══ MỘT DÒNG DUY NHẤT KHÔNG CHÉP NGUYÊN: DÒNG 0 ═══════════════════════════════════
//
// Bảng gốc ghi stage 0 là TargetCoinsPack{CoinTier:0, Count:0} — màn tập, không nhiệm
// vụ, không checkpoint. Bê nguyên vào đây thì hỏng hai chỗ cùng lúc, và cả hai đều rơi
// đúng vào 30 giây đầu tiên người chơi nhìn thấy game:
//
//   1. Ô nhiệm vụ góc trên trái hiện "coin bậc 0, còn 0 đồng" — một tấm biển rỗng.
//   2. Tệ hơn: ps2DealRange() lấy mốc dải phát từ CoinTier của màn. Tier 0 kéo mốc
//      xuống đáy, dải co lại còn [1..2], mà bậc 2 lại bị trần 0 (luật "bậc mới nhất
//      không bao giờ được phát) ⇒ rổ phát chỉ còn ĐÚNG MỘT bậc. Bấm DROP mười lần ra
//      mười lần cùng một loại đồng tiền. Đây chính là thứ chủ dự án bắt được: "bấm
//      cũng ra 1 loại coin". Máy phát mới rót nhiều ô một lúc cũng không cứu được, vì
//      cả ba ô đều bốc từ cái rổ một phần tử ấy.
//
// Bản gốc không dính vì màn 0 của nó chạy kịch bản tay-chỉ-việc rồi qua ngay. Bên mình
// đã có tutorial riêng (this._tut trong GameLayer), nên màn 0 để trống là để trống thật.
// Vì thế dòng 0 được đặt một nhiệm vụ thật, nhẹ nhất thang: gộp ra 1 đồng bậc 4. Nó kéo
// dải phát thành [2..4] — ba loại đồng tiền ngay từ cú DROP đầu — mà vẫn giữ nguyên 6 ô
// mở và hai ô mua của bảng gốc.
var PS2_STAGES = [
    '1 4 1 0 OOOOOO$$XXXXXXX 6:600:2/7:1800:3 1',
    '2 5 1 0 OOOOOOO$$XXXXXX 7:600:3/8:1800:6 1',
    '3 6 1 0 OOOOOOOO$$XXXXX 8:600:6/9:1800:11 1',
    '3 6 4 0 OOOOOOOO$$XXXXX 8:600:6/9:1800:11 0',
    '4 6 7 0 OOOOOOOO$$XXXXX 8:600:6/9:1800:11 1',
    '4 6 9 0 OOOOOOOO$$XXXXX 8:600:6/9:1800:11 0',
    '5 7 1 0 OOOOOOOO$$XXXXX 8:600:6/9:1800:11 1',
    '5 7 3 0 OOOOOOOO$$XXXXX 8:600:6/9:1800:11 0',
    '6 7 4 0 OOOOOOOOO$$XXXX 9:1200:11/10:1800:15 1',
    '7 7 7 1 OOOOOOOOO$$XXXX 9:600:11/10:1800:15 1',
    '7 7 9 1 OOOOOOOOO$$XXXX 9:600:11/10:1800:15 0',
    '8 8 1 1 OOOOOOOOO$$XXXX 9:600:11/10:1800:15 1',
    '8 8 3 1 OOOOOOOOO$$XXXX 9:600:11/10:1800:15 0',
    '9 8 4 1 OOOOOOOOO$$XXXX 9:600:11/10:1800:15 1',
    '10 8 7 1 OOOOOOOOO$$XXXX 9:600:11/10:1800:15 1',
    '10 8 9 1 OOOOOOOOO$$XXXX 9:600:11/10:1800:15 0',
    '11 9 1 1 OOOOOOOOOO$$XXX 10:600:15/11:1800:18 1',
    '11 9 3 1 OOOOOOOOOO$$XXX 10:600:15/11:1800:18 0',
    '12 9 4 1 OOOOOOOOOO$$XXX 10:600:15/11:1800:18 1',
    '13 9 7 1 OOOOOOOOOO$$XXX 10:600:15/11:1800:18 1',
    '13 9 9 1 OOOOOOOOOO$$XXX 10:600:15/11:1800:18 0',
    '14 10 1 1 OOOOOOOOOO$$XXX 10:600:15/11:1800:18 1',
    '15 10 3 1 OOOOOOOOOOO$$XX 11:600:18/12:1800:22 1',
    '15 10 4 1 OOOOOOOOOOO$$XX 11:600:18/12:1800:22 0',
    '16 10 7 1 OOOOOOOOOOO$$XX 11:600:18/12:1800:22 1',
    '16 10 9 1 OOOOOOOOOOO$$XX 11:600:18/12:1800:22 0',
    '17 11 1 1 OOOOOOOOOOO$$XX 11:600:18/12:1800:22 1',
    '17 11 2 1 OOOOOOOOOOO$$XX 11:600:18/12:1800:22 0',
    '18 11 3 1 OOOOOOOOOOOO$$X 12:600:22/13:1800:27 1',
    '19 11 7 1 OOOOOOOOOOOO$$X 12:600:22/13:1800:27 1',
    '19 11 9 2 OOOOOOOOOOOO$$X 12:600:22/13:1800:27 0',
    '20 12 1 1 OOOOOOOOOOOO$$X 12:600:22/13:1800:27 1',
    '20 12 3 1 OOOOOOOOOOOO$$X 12:600:22/13:1800:27 0',
    '21 12 4 1 OOOOOOOOOOOO$$X 12:600:22/13:1800:27 1',
    '22 12 7 2 OOOOOOOOOOOOO$X 13:1200:27 1',
    '22 12 9 2 OOOOOOOOOOOOO$X 13:600:27 0',
    '23 13 1 2 OOOOOOOOOOOOO$X 13:600:27 1',
    '23 13 3 2 OOOOOOOOOOOOO$X 13:600:27 0',
    '24 13 4 2 OOOOOOOOOOOOO$X 13:600:27 1',
    '25 13 7 2 OOOOOOOOOOOOO$X 13:600:27 1',
    '25 13 9 2 OOOOOOOOOOOOO$X 13:600:27 0',
    '26 14 1 1 OOOOOOOOOOOOO$X 13:600:27 1',
    '26 14 3 1 OOOOOOOOOOOOO$X 13:600:27 0',
    '27 14 4 2 OOOOOOOOOOOOOOX - 1',
    '28 14 7 2 OOOOOOOOOOOOOOX - 1',
    '28 14 9 2 OOOOOOOOOOOOOOX - 0'
];

// Hết bảng thì quay về đây thay vì đứng im. Chọn màn 16 (bậc 9, đếm 1) vì đó là chỗ
// bảng gốc bắt đầu chu kỳ "1 / 3 / 4 / 7 / 9" đều đặn cho một bậc mới. ĐÂY LÀ LỰA CHỌN
// CỦA EM, không phải số của bản gốc — bản gốc đi tiếp lên bậc 16+ mà mình không có ảnh.
var PS2_STAGE_LOOP = 16;

var PS2_STAGE_CACHE = {};

/** Đọc dòng thứ n của PS2_STAGES thành object. Có nhớ đệm vì mỗi khung hình HUD đều hỏi. */
function ps2Stage(n) {
    if (n >= PS2_STAGES.length) {
        n = PS2_STAGE_LOOP + ((n - PS2_STAGES.length) % (PS2_STAGES.length - PS2_STAGE_LOOP));
    }
    if (n < 0) n = 0;
    if (PS2_STAGE_CACHE[n]) return PS2_STAGE_CACHE[n];

    var f = PS2_STAGES[n].split(' ');
    var buy = {};
    if (f[5] !== '-') {
        var parts = f[5].split('/');
        for (var i = 0; i < parts.length; i++) {
            var p = parts[i].split(':');
            buy[p[0] | 0] = { gems: p[1] | 0, lvl: p[2] | 0 };
        }
    }
    var out = {
        index: n,
        lvl:    f[0] | 0,
        tier:   f[1] | 0,
        count:  f[2] | 0,
        groups: (f[3] | 0) || 1,
        slots:  f[4],
        buy:    buy,
        cp:     (f[6] | 0)
    };
    PS2_STAGE_CACHE[n] = out;
    return out;
}

/**
 * MỘT MÀN CÓ MẤY NHIỆM VỤ — chỗ sai thứ ba chủ dự án bắt được.
 *
 * Bên mình đang cho mỗi màn đúng MỘT nhiệm vụ (một số nguyên `st.goal`). Bản gốc không
 * vậy: ảnh chụp có màn hiện HAI tấm thẻ nhiệm vụ cạnh nhau, bậc cao nằm bên trái. Một
 * biến vô hướng thì không đời nào vẽ được hai thẻ, nên phải đổi thành mảng.
 *
 * Bằng chứng ở đâu trong dữ liệu gốc:
 *
 *   1. sharedui_assets_all/GoalsWidgetHudElement/*.json có `cardPrefab` + `itemsRoot`
 *      — tức widget nhiệm vụ là một DANH SÁCH thẻ sinh từ prefab, không phải một tấm
 *      cố định. Còn GoalCardView/*.json có `remainingLabel` (CÒN THIẾU) chứ không phải
 *      "totalLabel" — con số dưới mỗi thẻ là số CÒN PHẢI GOM.
 *   2. il2cpp-dump/dump.cs: GoalsLogic giữ `List<LevelGoal> currentGoals`, có hằng
 *      `MaxStagesToNextCheckpoint = 5` và hàm `TryFindCheckpoint` / `BuildGoalTiers`;
 *      GoalCardsHandler giữ `HashSet<int> activeTiers` + `TryGetCard(int tier)`.
 *      Nghĩa là: gom các màn từ màn hiện tại cho tới CHECKPOINT gần nhất (tối đa 5 màn),
 *      mỗi BẬC coin chỉ lấy một thẻ, đó là danh sách nhiệm vụ đang hiển thị.
 *
 * Công thức em dựng lại (đã đối chiếu tay với DefaultStagesProgressData.json ở 4 màn):
 *
 *     stage 10 (LEVEL 7): 10 tier7 x9 cp0 → lấy; 11 tier8 x1 cp1 → lấy rồi dừng
 *                         ⇒ [{8,1},{7,9}]  (đúng ảnh: thẻ bậc 8 bên trái, bậc 7 bên phải)
 *     stage 12 (LEVEL 8): 12 tier8 x3 cp0 → lấy; 13 tier8 x4 cp1 → TRÙNG BẬC, dừng
 *                         ⇒ [{8,3}]
 *     stage 13 (LEVEL 9): 13 tier8 x4 cp1 → lấy rồi dừng ngay ⇒ [{8,4}]
 *     stage 15 (LEVEL 10): 15 tier8 x9 cp0 → lấy; 16 tier9 x1 cp1 → lấy, dừng
 *                         ⇒ [{9,1},{8,9}]
 *
 * Quét cả 166 màn gốc: không màn nào quá 2 thẻ (135 màn 1 thẻ, 31 màn 2 thẻ).
 *
 * Trả về mảng {tier, need, got} XẾP GIẢM DẦN theo bậc — bậc cao đứng trước, đúng thứ tự
 * bản gốc vẽ. `got` luôn 0 ở đây; phần đếm nằm trong ps2Merges.
 */
var PS2_GOAL_LOOKAHEAD = 5;   // GoalsLogic.MaxStagesToNextCheckpoint

function ps2StageGoals(n) {
    var out = [], seen = {}, base = ps2Stage(n), k;
    for (k = 0; k < PS2_GOAL_LOOKAHEAD; k++) {
        var sg = ps2Stage(n + k);
        // Chặn vòng lặp bảng: hết bảng thì ps2Stage() quay về màn 16, bậc TỤT xuống.
        // Không chặn thì màn cuối đẻ ra thẻ "bậc 14" kèm thẻ "bậc 9" — vô lý.
        if (k > 0 && sg.tier < base.tier) break;
        if (sg.tier > 0 && !seen[sg.tier]) {
            seen[sg.tier] = 1;
            out.push({ tier: sg.tier, need: sg.count || 1, got: 0 });
        }
        if (sg.cp) break;
    }
    if (!out.length) out.push({ tier: Math.max(2, base.tier || 2), need: base.count || 1, got: 0 });
    out.sort(function (a, b) { return b.tier - a.tier; });
    return out;
}

/** Danh sách bậc đang là mục tiêu — ps2DealRange dùng để cấm phát thẳng. */
function ps2GoalTiers(st) {
    var out = [], i;
    if (st && st.goals) for (i = 0; i < st.goals.length; i++) out.push(st.goals[i].tier);
    if (!out.length) out.push(ps2Stage(st ? st.stage : 0).tier || 2);
    return out;
}

/** Mục nhiệm vụ ứng với bậc `tier`, hoặc null. */
function ps2GoalFor(st, tier) {
    if (!st || !st.goals) return null;
    for (var i = 0; i < st.goals.length; i++) if (st.goals[i].tier === tier) return st.goals[i];
    return null;
}

/** Mọi nhiệm vụ của màn đã đủ chưa. */
function ps2GoalsDone(st) {
    if (!st || !st.goals || !st.goals.length) return false;
    for (var i = 0; i < st.goals.length; i++) if (st.goals[i].got < st.goals[i].need) return false;
    return true;
}

/**
 * Áp trạng thái ô của màn `st.stage` lên bàn.
 *
 * Ô nào ĐÃ mở rồi thì không bao giờ đóng lại — bảng gốc cũng chỉ mở thêm chứ không thu
 * hồi. Nếu áp thẳng chuỗi của màn mới thì ô người chơi vừa bỏ 600 gem ra mua sẽ đóng
 * sập lại ngay màn sau, và coin trong đó biến mất.
 */
function ps2ApplyStage(st) {
    var sg = ps2Stage(st.stage), i;
    st.lvl = sg.lvl;
    for (i = 0; i < PS_SLOTS; i++) {
        if (st.states[i] === PS_SLOT_OPEN) { st.kinds[i] = PS2_KIND_OPEN; continue; }
        var c = sg.slots.charAt(i);
        if (c === 'O') {
            st.kinds[i]  = PS2_KIND_OPEN;
            st.states[i] = PS_SLOT_OPEN;
        } else if (c === '$') {
            // Tới cấp ghi trong OpenAtPlayerLevel thì ô tự bật, không cần trả gem.
            var b = sg.buy[i];
            if (b && st.lvl >= b.lvl) {
                st.kinds[i]  = PS2_KIND_OPEN;
                st.states[i] = PS_SLOT_OPEN;
            } else {
                st.kinds[i]  = PS2_KIND_BUY;
                st.states[i] = PS_SLOT_LOCKED;
            }
        } else if (i === PS_SLOTS - 1 && st.lvl >= PS2_RENT_LEVEL) {
            // Ô GÓC TRÊN-PHẢI: bảng màn ghi State 10 (khoá cứng) tới tận màn cuối, nhưng
            // ảnh LEVEL 8 lại thấy nó là tấm cam "Extra / 60 Sec". Nghĩa là ô thuê KHÔNG
            // nằm trong bảng màn — nó là một tính năng chạy đè lên ô khoá cuối cùng
            // (featureUnlocks có FeatureType 140 mở ở màn 8 / cấp 6, khớp đúng chỗ này).
            // Nên em để bảng màn quyết mọi ô khác, riêng ô này thì đè kiểu RENT lên.
            st.kinds[i]  = PS2_KIND_RENT;
            st.states[i] = PS_SLOT_LOCKED;
        } else {
            st.kinds[i]  = PS2_KIND_LOCK;
            st.states[i] = PS_SLOT_LOCKED;
        }
    }
}

/** Chỉ số ô MUA ĐƯỢC gần nhất, tức tấm xanh duy nhất được khoe. -1 = không có. */
function ps2NextBuySlot(st) {
    for (var i = 0; i < PS_SLOTS; i++) {
        if (st.states[i] !== PS_SLOT_OPEN && st.kinds[i] === PS2_KIND_BUY) return i;
    }
    return -1;
}

/** Giá gem + cấp tự mở của ô i ở màn hiện tại. Trả null nếu ô không phải loại mua được. */
function ps2SlotOffer(st, i) {
    var b = ps2Stage(st.stage).buy[i];
    return b ? { gems: b.gems, lvl: b.lvl } : null;
}

var PS2_MERGE_OUT     = 2;   // DefaultMergeCoinsCount
var PS2_MERGE_OUT_NEW = 1;   // NewTierMergeCoinsCount

// Curtain.CoinTierRange = 4 trong GameplayData: gói coin phát ra nằm trong dải 4 bậc
// ngay dưới bậc cao nhất đang có. Dải hẹp hơn thì bàn thành một màu, rộng hơn thì
// không bao giờ gom đủ 10 viên cùng bậc.
var PS2_TIER_RANGE = 4;

// Hai cận số đồng rót vào MỘT ô, lấy thẳng từ Table1DealLevelData.json:
//     minLowBoundForDealSystem  = 0   maxLowBoundForDealSystem  = 3
//     minHighBoundForDealSystem = 0   maxHighBoundForDealSystem = 5
// Bản gốc nội suy trong hai dải đó rồi co theo chỗ trống; xem ps2SpawnCount().
//
// HÀNG CHỜ ĐÃ BỊ GỠ. PS2_QUEUE_LEN cũ giữ sẵn 4 gói và HUD khoe 2 ô xem trước — bản gốc
// không có thứ đó: bấm DROP là coin ra ngay, không ai biết trước cái gì rơi xuống. Hai ô
// xem trước ấy vừa là UI thừa, vừa là thứ ép mỗi lượt chỉ ra được một bậc.
//
// #357 — DẢI NỚI RA 2..6 (cũ 3..5). Cùng KỲ VỌNG 4 đồng, nhưng phương sai gấp đôi:
// đó chính là cái "fill lộn xộn, không đều tăm tắp" anh yêu cầu. Dải 3..5 làm mọi cọc
// nhận xấp xỉ bằng nhau nên bàn nhìn như kẻ ô; 2..6 thì lượt này một cọc nhận 2 viên,
// cọc bên cạnh nhận 6.
var PS2_BOUND_LOW  = 2;
var PS2_BOUND_HIGH = 6;

// Trần số đồng mỗi lần phát, theo thứ hạng bậc tính từ bậc cao nhất đang có.
// Nguồn: gamedata/.../DealLevelData/Table1DealLevelData.json
var PS2_DEAL_CAP_LAST = 0;   // lastOpenedCoinDealMaxCount
var PS2_DEAL_CAP_2ND  = 2;   // secondToLastOpenedCoinDealMaxCount
var PS2_DEAL_CAP_3RD  = 4;   // thirdOpenedCoinDealMaxCount
var PS2_DEAL_RETIRE_LEVEL = 13;  // StartDeleteCoinAfterLevelX
var PS2_DEAL_RETIRE_EVERY = 1;   // DeleteCoinEveryXLevel

// ─── #357: BẬC RÓT VÀO MỘT CỌC — HẠN CHẾ TRÙNG BẬC ĐÁY CỌC ──────────────────
//
// Xác suất gói tiếp theo trùng bậc với viên nằm ĐÁY cọc (đáy màn hình = viên rơi xuống
// sau cùng, xem psCoinPos2: k càng lớn y càng nhỏ). Phát bậc hoàn toàn ngẫu nhiên là
// công thức chắc chắn cho một bàn chết — 4 bậc rải trên 6-15 cọc thì hiếm khi gom nổi
// 10 viên cùng bậc trước lúc hết chỗ — nên vẫn phải có ưu ái, chỉ là ít đi.
//
// CŨ 0.62. Đo bằng mô phỏng (300 ván x mọi cú rót) thì tỉ lệ TRÙNG THỰC TẾ còn cao hơn
// con số ấy — 72,2% — vì rổ phát chỉ có 3 bậc, nên 38% "bốc tự do" còn lại vẫn có 1/3
// cơ hội bốc lại đúng bậc đáy. Kết quả đúng như chủ dự án bắt lỗi ở #357: bấm DROP vào
// cọc đang có coin 4 nằm dưới cùng thì gần như chắc chắn lại ra thêm coin 4, cọc nào
// cũng mọc thành từng đoạn dài một màu, bàn nhìn ngăn nắp và ván gần như tự giải.
//
// MỚI 0.30, và nhánh "bốc tự do" giờ LOẠI HẲN bậc đáy ra khỏi rổ, nên 0.30 là tỉ lệ
// trùng THẬT chứ không phải danh nghĩa — chính xác cái người chơi nhìn thấy. HẠN CHẾ
// chứ không cấm: gần một phần ba số cú rót vẫn chồng đúng bậc lên nhau.
//
// Van an toàn: bàn càng kín thì tỉ lệ này nới dần lên PS2_SAME_TOP_P_TIGHT. Lúc bàn sắp
// đầy, gộp là đường sống duy nhất; bóp tiếp ở đó là ép chết oan chứ không phải làm khó.
// VÒNG 2: 0.30 → 0.38. Ở 0,30 số lần gộp NỔ NGAY LÚC RÓT tụt từ 6,5 xuống 2,9 một ván,
// mà gộp chính là đường duy nhất trả lại chỗ trống — bàn kín nhanh, ván ngắn đi một phần
// ba. 0,38 lấy lại được nhịp gộp mà vẫn còn cách xa con số 57,8% đo được ở bản cũ.
//
// ══ #432 VÒNG 3: 0,38 → 0,10 ═══════════════════════════════════════════════════
//
// Chủ dự án bắt lỗi lại: "drop coin đang rơi vào từng cọc những đồng coin cùng số với
// coin dưới cùng của cọc => tạo thành nhóm cùng số, giảm tỉ lệ này xuống khoảng 10%".
//
// Câu "0,38 là tỉ lệ trùng THẬT" ở trên KHÔNG đúng — đó mới là tỉ lệ của nhánh 1, còn
// van an toàn phía dưới nới nó lên 0,95 và van ấy mở gần như suốt ván (bàn 6 ô mở chỉ
// có 60 chỗ, mà PS2_TIGHT_FREE = 45). Đo lại bằng tools/sim (400 ván, ba hạt giống,
// đếm TỪNG cú rót vào một cọc):
//
//              tỉ lệ trùng bậc đáy      DROP/ván   coin/ván   gộp/ván
//   0,38            15,5%                 83,5       743        83,8
//   0,10            10,6%                 64,0       535        58,4
//
// (Con số đếm trên MỌI cú rót — kể cả rót vào cọc rỗng, vốn không thể "trùng". Xét
// riêng cú rót vào cọc ĐANG CÓ coin thì 25,9% → 17,6%.)
//
// 0,10 rơi đúng "khoảng 10%" mà chủ dự án đặt ra. Đổi lại ván ngắn đi 23% và coin/ván
// tụt 28% — đúng chiều "khó hơn" của yêu cầu, và cũng đúng ràng buộc bảo toàn ghi ở
// ps2SlotWeight: coin/ván ≈ 5,5 × số lần gộp, nên KHÔNG có cách nào vừa bớt trùng bậc
// vừa giữ nguyên coin/ván. Ai đọc lại chỗ này mà thấy tiền ít đi thì phải sửa ở chỗ
// thưởng, đừng nắn lại con số dưới đây.
//
// ĐÃ THỬ VÀ BỎ: bóp thêm van an toàn (PS2_TIGHT_FREE 45→24, hoặc uốn đường nới thành
// bậc hai / bậc ba) đẩy tỉ lệ xuống 5-8% — THẤP HƠN yêu cầu — mà ván lại ngắn thêm một
// nhịp nữa (54-60 cú DROP). Nên van an toàn giữ NGUYÊN, chỉ hạ nhánh 1.
var PS2_SAME_TOP_P       = 0.10;
var PS2_SAME_TOP_P_TIGHT = 0.95;

// Dưới bấy nhiêu ô trống trên CẢ BÀN thì bắt đầu nới về phía _TIGHT. Đây CHÍNH LÀ lá
// chắn chống tắc bàn: bàn càng gần kín thì bậc trùng đáy càng được ưu tiên lại, vì lúc
// đó gộp là con đường duy nhất trả lại chỗ trống. #432 giữ nguyên con số này — đo được
// 0,5% số ván kết thúc trước cú DROP thứ 15, tức bàn "bất khả thi sớm" vẫn gần như
// không xảy ra.
// 30 = một nửa sức chứa của bàn 6 ô mở lúc mới vào.
var PS2_TIGHT_FREE = 45;

// Trọng số của nhánh "bốc tự do" (đã bỏ bậc đáy ra):
//   PS2_TIER_HAVE_W    bậc ĐÃ CÓ trong cọc nhưng không nằm sát đáy — ưu tiên, vì đây là
//                      thứ giữ cho ván vẫn gom đủ 10 viên được sau vài nước dồn tay
//   PS2_TIER_REPEAT_W  bậc vừa rót cho một cọc khác TRONG CÙNG cú DROP — bóp lại để một
//                      lượt bấm ra nhiều màu, không phải một vốc cùng màu
var PS2_TIER_HAVE_W   = 2.00;
var PS2_TIER_REPEAT_W = 0.50;

var PS2_RENT_SEC   = 60;     // RentSlot.RentDuration
var PS2_RENT_GEMS  = 60;     // giá thuê bằng gem, xem quảng cáo thì miễn phí
var PS2_RENT_LEVEL = 6;      // featureUnlocks: FeatureType 140 mở ở màn 8 / cấp 6
var PS2_BUY_GEMS   = 600;    // giá mặc định khi bảng màn không ghi giá riêng

// PS2_BUY_LEVEL / PS2_LOCK_LEVEL đã bị xoá. Chúng là hai mốc cấp đóng cứng em tự đặt hồi
// chưa đọc được bảng màn; giờ giá và mốc mở của TỪNG ô đọc từ Slots.SlotsStates (xem
// ps2SlotOffer), mà mỗi màn một khác. Để lại hai hằng đó thì lần sau ai đọc code cũng
// tưởng nó là luật thật rồi lại đem ra dùng.

// Qua màn được thưởng gem. Ảnh PERFECT! của bản gốc ghi 10, và 10 là con số ĐÚNG với bản
// gốc — nơi còn cửa hàng gem, gói nạp, rương và quà ngày. Bên mình đã gỡ hết những cửa đó,
// nên nếu giữ 10 thì cái nút "Get x2" nằm ngay dưới quảng cáo có thưởng chỉ nhân đôi được
// 10 gem: không ai xem quảng cáo lấy 10 gem khi món rẻ nhất giá 40.
//
// 60 là con số đo được, không phải ước: mô phỏng 400 ván (script gem_econ) cho thấy thu
// nhập cũ 136 gem/màn nhưng CỰC lệch — p10 = 28, p90 = 234 — vì gần như toàn bộ tiền đến
// từ cú thưởng "mở bậc mới" một lần duy nhất, nên màn nào mở bậc thì ~190, màn không mở
// thì ~30. Kéo thưởng bậc mới xuống 12/bậc và dồn phần đó vào thưởng qua màn thì trung
// bình gần như không đổi (126/màn) nhưng dải hẹp lại hẳn: p10 = 78, p90 = 180. Tiền chảy
// đều hơn, và chảy vào ĐÚNG chỗ có nút xem quảng cáo.
var PS2_STAGE_GEMS = 60;
var PS2_REWARD_MUL = 2;      // EconomicsData.RewardMultiplier

// Một lượt quảng cáo có thưởng ở bảng GET GEMS trả bấy nhiêu.
//
// Trước đây chỗ này mượn tạm PS2_GEM_NEW (25) — một hằng số của hệ merge, chẳng liên quan
// gì tới quảng cáo, mà lúc booster còn giá 110 thì nó bắt xem năm lượt liền cho một món.
// 50 để một lượt xem đổi được đúng một REWIND, hai lượt được một MAGNET.
var PS2_AD_GEMS = 50;

// Mốc "New Feature" mà thanh tiến trình ở màn PERFECT! chạy tới.
// Nguồn: DefaultStagesProgressData.featureUnlocks, lọc IsShowingInUiProgress = 1
// (StageIndex 9 / 19 / 59 / 86 / 126). Bảng màn của em chỉ tới 46 nên cắt ở 19.
var PS2_FEATURE_STAGES = [9, 19];

// Cấp người chơi giờ ĐI THEO MÀN, không tính bằng điểm kinh nghiệm nữa: bảng gốc gắn
// cứng PlayerLevel vào từng màn (màn 12 = LEVEL 8, màn 13 = LEVEL 9 — đúng hai ảnh anh
// gửi), và các mốc mở ô trong bảng đều so với PlayerLevel đó. Nếu để cấp chạy theo một
// thang điểm tự chế thì mốc "Level 11 / 600 gem" trên ô sẽ tới sai lúc so với bản gốc.
//
// st.xp vẫn được cộng và vẫn được lưu, nhưng KHÔNG còn điều khiển gì và không còn hiện
// trên HUD (thanh kinh nghiệm đã gỡ). Giữ lại vì nó nằm trong bản ghi đã lưu của người
// chơi cũ — bỏ trường đi thì mọi ván đang dở đọc lên bị lệch.
var PS2_XP_MERGE = 6;

// Gem: thu nhập duy nhất là gộp. Bậc mới trả đậm để "lên bậc" là cái đích thật.
var PS2_GEM_MERGE = 3;
var PS2_GEM_NEW   = 12;      // nhân với bậc mới — xem ghi chú ở PS2_STAGE_GEMS
var PS2_GEM_TOP   = 900;     // gom đủ 10 viên bậc trần: cả chồng mang đi

// Hồi sinh: dọn sạch ô nhiều coin nhất để lấy lại chỗ. Giá dùng lại thang của bản gốc
// (ReviveBoardPrice 250, ReviveIncreasePrice 85, MaxRevivesCount 4).

/** Ván mới. `keep` = trạng thái đã lưu, truyền vào thì chơi tiếp thay vì làm lại. */
function ps2NewGame() {
    var slots = [], states = [], kinds = [], rent = [], i;
    for (i = 0; i < PS_SLOTS; i++) {
        slots.push([]);
        kinds.push(PS2_KIND_LOCK);
        states.push(PS_SLOT_LOCKED);
        rent.push(0);
    }
    var st = {
        slots: slots, states: states, kinds: kinds, rent: rent,
        lvl: 1, xp: 0, maxTier: 1,
        // goals = DANH SÁCH nhiệm vụ của màn, mỗi mục {tier, need, got}. Trước đây chỗ
        // này là một số nguyên `goal` (số đồng còn thiếu của đúng một bậc) — xem
        // ps2StageGoals() để biết vì sao một số nguyên là sai so với bản gốc.
        stage: 0, goals: [],
        drops: 0, merges: 0, revives: 0, chest: 0, over: 0, stages: 0,
        // psDoMove đọc hai trường này; chế độ vô tận không đếm lượt nên để left rất lớn
        byMoves: 0, left: 1e9, moves: 0, done: 0
    };
    ps2ApplyStage(st);
    st.goals = ps2StageGoals(st.stage);
    // Rót sẵn để bàn không mở ra trống trơn — bản gốc cũng vào ván với vài chồng có sẵn
    // (InitialBoardSnapshots), người chơi có việc làm ngay từ giây đầu.
    //
    // HAI lượt, không phải bốn. Bốn là con số của thời máy phát cũ, hồi mỗi lượt chỉ rót
    // một gói vào một ô. Máy phát mới rót 2-3 ô mỗi lượt nên bốn lượt đổ xuống gần 40
    // đồng — bàn mở màn đã kín hai phần ba trên 6 ô, mô phỏng thấy có ván chết sau đúng
    // 2 lần bấm DROP.
    for (i = 0; i < 2; i++) ps2Drop(st);
    ps2Merges(st);
    st.drops = 0;
    st.xp = 0; st.maxTier = 1; st.merges = 0;
    st.stage = 0; st.goals = ps2StageGoals(0);
    ps2ApplyStage(st);
    return st;
}

/**
 * Gieo lại bàn MỞ MÀN cho người chơi lần đầu, sao cho nước được dạy CHẮC CHẮN ra một
 * cú gộp. Trả về {from, to} để lớp game khỏi phải đoán lại, hoặc null nếu bàn không
 * đủ hai ô mở (lúc đó tutorial tự lùi về cách chọn cũ).
 *
 * ══ VÌ SAO PHẢI GIEO ═══════════════════════════════════════════════════════════
 *
 * Bàn mở màn hiện do ps2Drop rót ngẫu nhiên. Nước mà _tutPick chọn ra chỉ là "nước
 * hợp lệ đẹp nhất" — gần như không bao giờ đủ mười đồng cùng bậc, nên người mới học
 * xong ba bước TAKE / PLACE / DROP mà chưa từng thấy hai đồng biến thành một đồng
 * bậc cao hơn. Mà đó mới là toàn bộ trò chơi. Chủ dự án nói thẳng: "tutorial step 1
 * nên setup để take và replace xong là merge được coin mới để user hiểu".
 *
 * Luật gộp là ô ĐẦY PS_CAP đồng CÙNG BẬC (xem ps2Merges). Nên gieo đúng như thế:
 * ô nguồn giữ `n` đồng bậc thấp nhất, ô đích giữ PS_CAP - n đồng CÙNG bậc ấy. Nước
 * dạy rót trọn `n` đồng sang, ô đích chạm đúng PS_CAP và gộp ngay trong cùng nhịp.
 *
 * Bậc 1 chứ không phải bậc cao: đồng bậc 2 hiện ra là một mệnh giá NGƯỜI CHƠI CHƯA
 * TỪNG THẤY trên bàn, nên phần thưởng nhìn thấy rõ; gieo bậc 5 thì đồng mới lẫn vào
 * đám đã có sẵn.
 *
 * Không đụng tới mấy ô mở còn lại: chúng vẫn giữ coin do ps2Drop rót, để bàn dạy học
 * trông vẫn như một bàn thật chứ không phải hai cột dựng sẵn giữa sa mạc.
 */
function ps2TutorialSeed(st) {
    var open = [], i;
    for (i = 0; i < PS_SLOTS; i++) {
        if (st.states[i] === PS_SLOT_OPEN) open.push(i);
    }
    if (open.length < 2) return null;

    // Hai ô CÙNG HÀNG nếu có: mắt người mới đi ngang dễ hơn đi chéo, và bong bóng
    // thoại (luôn đậu ở hàng khác) chắc chắn không che ô nào trong cặp.
    var from = open[0], to = open[1], j;
    for (i = 0; i < open.length && from === open[0] && to === open[1]; i++) {
        for (j = i + 1; j < open.length; j++) {
            if (Math.floor(open[i] / PS_COLS) === Math.floor(open[j] / PS_COLS)) {
                from = open[i]; to = open[j];
                i = open.length;                 // chốt cặp đầu tiên tìm được
                break;
            }
        }
    }

    // 4 đồng ở ô nguồn: đủ nhiều để cụm nhấc lên trông ra tấm ra món, vẫn để ô đích
    // giữ 6 đồng nên nhìn là biết nó sắp đầy.
    var n = 4, tier = 1;
    st.slots[from] = [];
    st.slots[to]   = [];
    for (i = 0; i < n; i++) st.slots[from].push(tier);
    for (i = 0; i < PS_CAP - n; i++) st.slots[to].push(tier);
    return { from: from, to: to };
}

/**
 * Sang màn kế. Bàn KHÔNG bị dọn — bảng gốc chỉ đổi nhiệm vụ và mở thêm ô, còn coin đang
 * xếp thì giữ nguyên. Đây cũng là lý do đếm nhiệm vụ tới 9 đồng bậc cao vẫn khả thi:
 * người chơi tích luỹ xuyên nhiều màn trong cùng một ván chứ không làm lại từ đầu.
 */
function ps2NextStage(st) {
    st.stage++;
    st.stages++;
    ps2ApplyStage(st);
    var sg = ps2Stage(st.stage);
    st.goals = ps2StageGoals(st.stage);
    return sg;
}

/**
 * Bậc mục tiêu CHÍNH (cao nhất) của màn hiện tại. Giữ lại cho mấy chỗ chỉ cần một con
 * số — hiệu ứng bay coin, câu thoại — còn phần vẽ thẻ thì đọc thẳng st.goals.
 *
 * Màn dạy chơi ghi CoinTier 0 (bản gốc lúc đó chưa giao nhiệm vụ gì, chỉ dạy kéo coin).
 * Ô nhiệm vụ mà để trống thì người mới không biết mình đang làm gì, nên chỗ đó em khoe
 * bậc kế tiếp mà người chơi sắp chạm tới.
 */
function ps2GoalTier(st) {
    if (st && st.goals && st.goals.length) return st.goals[0].tier;
    var sg = ps2Stage(st.stage);
    if (sg.tier > 0) return sg.tier;
    return Math.min(PS_MAX_TIER, Math.max(2, st.maxTier + 1));
}

/**
 * Tiến trình tới "New Feature" kế tiếp, cho thanh chạy ở màn PERFECT!.
 * Trả { f: 0..1, left: còn mấy màn }. left = 0 nghĩa là vừa mở xong.
 */
function ps2FeatureProgress(st) {
    var from = 0, i;
    for (i = 0; i < PS2_FEATURE_STAGES.length; i++) {
        var to = PS2_FEATURE_STAGES[i];
        if (st.stage <= to) {
            var span = to - from;
            return { f: span > 0 ? (st.stage - from) / span : 1,
                     left: to - st.stage };
        }
        from = to;
    }
    return { f: 1, left: 0 };
}

/** Bậc đang nằm ở ĐỈNH của ít nhất một ô mở. Máy phát gói ưu tiên các bậc này. */
function ps2TopTiers(st) {
    var out = [], seen = {}, i;
    for (i = 0; i < PS_SLOTS; i++) {
        if (st.states[i] !== PS_SLOT_OPEN) continue;
        var s = st.slots[i];
        if (s.length === 0 || s.length >= PS_CAP) continue;
        var t = psTier(s[s.length - 1]);
        if (!seen[t]) { seen[t] = 1; out.push(t); }
    }
    return out;
}

/**
 * Dải bậc được phép phát ở thời điểm này — dựng theo DealLevelData của bản gốc.
 *
 * Table1DealLevelData.json ghi:
 *     lastOpenedCoinDealMaxCount        = 0
 *     secondToLastOpenedCoinDealMaxCount= 2
 *     thirdOpenedCoinDealMaxCount       = 4
 *     StartDeleteCoinAfterLevelX        = 13   (Table2: 14)
 *     DeleteCoinEveryXLevel             = 1
 *
 * Đọc ra ba luật:
 *   1. Bậc MỚI NHẤT vừa mở khoá KHÔNG BAO GIỜ được phát (trần 0). Muốn có nó thì phải
 *      tự gộp lên — đây mới là cái giữ nhịp cho cả ván, không phải xác suất.
 *   2. Bậc kế nó trần 2 đồng/lần phát, bậc kế nữa trần 4.
 *   3. Từ cấp 13 trở đi, mỗi cấp "khai tử" một bậc thấp nhất: bàn không còn bị bậc 1-2
 *      làm nghẽn khi người chơi đã leo lên bậc 10.
 *
 * Trả { lo, hi, cap: {tier: trần} }.
 */
function ps2DealRange(st) {
    // "Bậc mới nhất được mở" KHÔNG phải bậc cao nhất người chơi đang có, mà là bậc kế
    // tiếp — cái người chơi đang phải tự gộp ra. Lấy nhầm hai thứ này là bàn chết cứng:
    // bậc cao nhất bị trần 0 nên không bao giờ được phát, mà cũng không đủ 10 viên để
    // gộp lên, ván đứng im sau khoảng 30 lần bấm DROP (em đã dựng đúng bẫy này một lần).
    // Nhiệm vụ của màn cũng kéo mốc này lên: đích là bậc 8 thì hệ thống phải coi bậc 8
    // là bậc-mới-nhất, chứ phát toàn bậc 1-2 thì cả đời không tới đích.
    //
    // Mốc này bám BẢNG MÀN chứ KHÔNG bám bậc cao nhất người chơi đang giữ. Em đã thử bám
    // maxTier và nó tự bóp chết tiến trình: gặp may gộp vọt lên bậc 10 thì dải phát nhảy
    // theo lên 7..11, mà nhiệm vụ của màn vẫn đang là "gộp 4 đồng bậc 6" — bậc 6 từ đó
    // không bao giờ được phát nữa, nhiệm vụ treo vĩnh viễn. Bảng gốc gắn cứng CoinTier
    // cho từng màn chính là để chuyện đó không xảy ra: màn quyết dải phát, còn bậc cao
    // nhất chỉ là hệ quả.
    //
    // ══ LỆCH MỘT BẬC — THỦ PHẠM CỦA "GOAL CHƯA ĐÚNG BẢN GỐC" ═══════════════════
    //
    // Bản trước đặt hi = sg.tier + 1. Nghĩa là bậc bị trần 0 (cấm phát) lại là bậc
    // NGAY TRÊN mục tiêu, còn CHÍNH BẬC MỤC TIÊU rơi vào ô "secondToLast" trần 2 —
    // tức nút DROP rót thẳng bậc mục tiêu xuống bàn, tối đa 2 đồng mỗi ô mỗi lượt.
    // Mô phỏng 300 ván x 22.600 cú DROP: 24,7% số đồng rót ra ĐÚNG BẬC MỤC TIÊU.
    // Đó chính là chỗ chủ dự án thấy sai — "bản gốc số to hơn các coin đang có để
    // CẦN MERGE MỚI ĐẠT", còn bên mình thì cứ bấm DROP là mục tiêu tự rơi xuống.
    //
    // Bản gốc: Table1DealLevelData.json ghi lastOpenedCoinDealMaxCount = 0, và
    // "last opened coin" của bản gốc chính là bậc mà màn đang bắt gom
    // (DefaultStagesProgressData.stages[i].TargetCoinsPack.CoinTier — cứ 5 màn mới
    // nhích lên một bậc: tier5 x1, tier6 x1/4/7/9, tier7 x1/3/4/7/9...). Nên bậc
    // mục tiêu là bậc KHÔNG BAO GIỜ được phát; muốn có nó chỉ còn đường gom đủ 10
    // đồng bậc dưới rồi gộp.
    //
    // Vậy hi = ĐÚNG bậc mục tiêu. Kéo theo:
    //     cap[hi]   = 0  → bậc mục tiêu không rơi từ nút DROP (luật 1)
    //     cap[hi-1] = 2  → bậc ngay dưới nhỏ giọt, đủ để gom 10 sau vài lượt
    //     cap[hi-2] = 4
    // và rổ phát còn [hi-3 .. hi-1] — ba bậc, vẫn đủ màu cho bàn không đơn điệu.
    //
    // ══ MÀN CÓ MẤY NHIỆM VỤ THÌ PHẢI CẤM BẤY NHIÊU BẬC ═════════════════════════
    //
    // Từ khi st.goals thành DANH SÁCH (ps2StageGoals), chặn mỗi bậc cao nhất là chưa
    // đủ: màn "gom 1 đồng bậc 8 + 9 đồng bậc 7" mà chỉ cấm bậc 8 thì bậc 7 vẫn rơi
    // thẳng từ nút DROP với trần 2 — phần lớn nhiệm vụ của màn ấy tự xong mà người
    // chơi không phải gộp lần nào. Nên MỌI bậc đang là mục tiêu đều bị trần 0.
    var tiers = ps2GoalTiers(st), ti;
    var hi = 2, blocked = {};
    for (ti = 0; ti < tiers.length; ti++) {
        var t0 = Math.min(PS_MAX_TIER, Math.max(2, tiers[ti] | 0));
        blocked[t0] = 1;
        if (t0 > hi) hi = t0;
    }
    var lo = Math.max(1, hi - PS2_TIER_RANGE + 1);

    // Luật 3: cấp 13 khai tử bậc 1, cấp 14 khai tử bậc 2, ...
    var floor = 1;
    if (st.lvl >= PS2_DEAL_RETIRE_LEVEL) {
        var retired = 1 + Math.floor((st.lvl - PS2_DEAL_RETIRE_LEVEL) / PS2_DEAL_RETIRE_EVERY);
        floor = 1 + retired;
    }
    lo = Math.max(lo, floor);
    if (lo > hi) lo = hi;

    // Luật 1 + 2: trần theo thứ hạng từ bậc cao nhất xuống.
    var cap = {}, t;
    cap[hi] = PS2_DEAL_CAP_LAST;
    if (hi - 1 >= lo) cap[hi - 1] = PS2_DEAL_CAP_2ND;
    if (hi - 2 >= lo) cap[hi - 2] = PS2_DEAL_CAP_3RD;
    for (t = lo; t <= hi; t++) if (blocked[t]) cap[t] = 0;

    // Cấm hai bậc liền nhau là rổ phát hụt màu: dải 5..8 cấm 8 và 7 thì chỉ còn 5-6,
    // bấm DROP mười lần ra hai loại đồng tiền — đúng cái lỗi "bấm cũng ra 1 loại coin"
    // ở dạng nhẹ hơn. Nới đáy dải xuống cho đủ ba bậc phát được, trong giới hạn của
    // luật khai tử (floor) chứ không phá luật đó.
    var open = 0;
    for (t = lo; t <= hi; t++) if (cap[t] !== 0) open++;
    while (open < 3 && lo > floor && lo > 1) {
        lo--;
        if (cap[lo] !== 0) open++;
    }
    return { lo: lo, hi: hi, cap: cap };
}

/** Rổ bậc được phép phát lúc này: dải [lo..hi] trừ đi các bậc bị trần 0. */
function ps2DealPool(st) {
    var r = ps2DealRange(st), pool = [], t;
    for (t = r.lo; t <= r.hi; t++) if (r.cap[t] !== 0) pool.push(t);
    if (pool.length === 0) pool.push(Math.max(1, r.hi - 1));
    return { pool: pool, cap: r.cap };
}

/**
 * Xáo tại chỗ theo Fisher-Yates. Bản gốc có ShuffleAvailableSlots/PerformShuffleOperation
 * làm đúng việc này: thứ tự ô nhận coin phải ngẫu nhiên, không thì lượt nào coin cũng đổ
 * vào mấy ô đầu bàn và nửa bàn bên phải chẳng bao giờ có gì.
 */
function ps2Shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
}

/**
 * Một lượt DROP rót vào MẤY ô. Đây là GetSlotsToFillCount() của bản gốc — dump.cs chỉ
 * có chữ ký nên con số dưới đây là của em, chọn theo ảnh chụp bản gốc anh gửi: một cú
 * bấm bắn ra cả một vốc coin nhiều màu rơi xuống vài cọc khác nhau, chứ không phải một
 * cọc một màu.
 *
 * Ràng theo số ô còn chỗ chứ không phải hằng số: đầu ván bàn mới có 6 ô, rót 3 ô mỗi
 * lượt là hai lượt đã kín bàn.
 *
 * #357 — RÓT NHIỀU HƠN. Bậc thang cũ (1 / 2 / 2-3) đo ra 1,60 ô và 3,50 đồng mỗi cú
 * bấm: một cú DROP gần như không đổi được mặt bàn, người chơi bấm mãi mới có việc làm.
 * Bậc mới lên 4-5 ô lúc bàn còn rộng, và quan trọng là bậc thang giờ chạy theo CHỖ
 * TRỐNG CỦA CẢ BÀN chứ không theo số ô mở: sáu ô mở nhưng đều rỗng thì vẫn còn 60 chỗ,
 * rót 4 ô là chuyện bình thường.
 *
 * Van an toàn giữ nguyên tinh thần cũ — bàn càng chật rót càng ít ô, để không ai bị đè
 * chết trong đúng một lượt bấm.
 */
function ps2SlotsToFill(availCount, boardFree) {
    var want;
    // #357 vòng 2 — mỗi bậc thang lùi lên khoảng 6-8 chỗ trống so với vòng 1
    // (12/24/38/56). Van thắt sớm hơn một nhịp, tức lúc bàn mới CHỚM chật đã bớt số cọc
    // rót thay vì đợi chật hẳn. Đổi lại ván dài thêm, mà ván dài thì tổng coin nhiều hơn.
    if (boardFree <= 17)      want = 1;
    else if (boardFree <= 31) want = 2;
    else if (boardFree <= 48) want = 3;
    else if (boardFree <= 64) want = 3 + Math.floor(Math.random() * 2);   // 3 hoặc 4
    else                      want = 4 + Math.floor(Math.random() * 2);   // 4 hoặc 5
    if (want > availCount) want = availCount;
    return want < 1 ? 1 : want;
}

/**
 * Bốc một chỉ số theo TRỌNG SỐ. Trả -1 khi mọi trọng số đều bằng 0 (bên gọi tự lo).
 *
 * Viết tay chứ không mượn thư viện nào: file này chạy trong JSB, và cả repo không có
 * hàm nào tương đương.
 */
function ps2PickWeighted(w) {
    var tot = 0, i;
    for (i = 0; i < w.length; i++) tot += w[i];
    if (!(tot > 0)) return -1;
    var r = Math.random() * tot;
    for (i = 0; i < w.length; i++) {
        r -= w[i];
        if (r <= 0) return i;
    }
    return w.length - 1;
}

/**
 * Số đồng rót vào MỘT ô. Bản gốc: GetLowerSpawnBound/GetUpperSpawnBound chạy trong hai
 * dải của DealLevelData (thấp 0..3, cao 0..5), rồi CalculateSpawnableCoinCount() co lại
 * theo `emptySlotPlacePoints`. Chữ "SlotPlacePoints" số nhiều là chỗ trống của CẢ BÀN,
 * không phải của một ô — và đó chính là van an toàn của bản gốc: bàn càng chật, mỗi lượt
 * DROP càng rót nhỏ giọt, nên người chơi luôn còn đường gỡ thay vì bị đè chết trong một
 * lượt. Bỏ van này ra thì mô phỏng cho 8% số ván chết trước lần bấm DROP thứ mười.
 *
 * `cap` là trần theo bậc (lastOpened/secondToLast/third): bậc càng mới càng nhỏ giọt.
 */
function ps2SpawnCount(free, cap, boardFree) {
    var hi = Math.min(PS2_BOUND_HIGH, free);
    if (boardFree <= 24) hi = Math.min(hi, 3);
    if (boardFree <= 12) hi = Math.min(hi, 2);
    if (boardFree <= 6)  hi = Math.min(hi, 1);
    var lo = Math.min(PS2_BOUND_LOW, hi);
    var n  = lo + Math.floor(Math.random() * (hi - lo + 1));
    if (typeof cap === 'number' && n > cap) n = cap;
    if (n > free) n = free;
    return n;
}

/**
 * Bậc rót vào một cọc cụ thể.
 *
 * HAI NHÁNH, và ranh giới giữa chúng là tỉ lệ trùng THẬT (xem chỗ khai PS2_SAME_TOP_P):
 *
 *   1. Với xác suất p (0,10, nới tới 0,95 khi bàn gần kín) → rót TRÙNG bậc đáy cọc.
 *      Đây là chỗ "vẫn cho xảy ra" của yêu cầu #357, hạ còn 10% ở #432.
 *   2. Còn lại → bốc trong rổ nhưng ĐÃ LOẠI bậc đáy ra, và bốc theo TRỌNG SỐ chứ không
 *      đều: bậc đã có sẵn trong cọc (không sát đáy) nặng hơn — nó là thứ giữ cho ván vẫn
 *      gom đủ 10 viên được sau vài nước dồn tay; bậc vừa rót cho cọc khác trong cùng cú
 *      bấm thì nhẹ đi — một lượt ra nhiều màu thay vì một vốc cùng màu.
 *
 * Loại hẳn bậc đáy khỏi nhánh 2 là chỗ khác bản cũ nhiều nhất. Bản cũ để nguyên rổ nên
 * 38% "bốc tự do" vẫn có 1/3 cơ hội rơi lại đúng bậc đáy, đẩy tỉ lệ trùng thật từ 62%
 * danh nghĩa lên 72% đo được.
 *
 * ĐỪNG đọc PS2_SAME_TOP_P như tỉ lệ người chơi nhìn thấy: van an toàn ngay dưới đây nới
 * nó lên tới PS2_SAME_TOP_P_TIGHT, và nhánh 1 chỉ vào cuộc khi cọc CÓ coin và bậc đáy
 * CÓ trong rổ phát. Tỉ lệ đo được trên mọi cú rót thấp hơn hằng số này — con số đo thật
 * ghi ở chỗ khai PS2_SAME_TOP_P.
 *
 * `used` là bảng bậc đã rót trong lượt này; `boardFree` là chỗ trống của CẢ bàn.
 */
function ps2PickTier(stack, pool, used, boardFree) {
    var top = stack.length > 0 ? psTier(stack[stack.length - 1]) : 0;

    // Bàn càng chật càng trả lại quyền cho bậc trùng đáy.
    var tight = 0;
    if (typeof boardFree === 'number' && boardFree < PS2_TIGHT_FREE) {
        tight = (PS2_TIGHT_FREE - boardFree) / PS2_TIGHT_FREE;
    }
    var p = PS2_SAME_TOP_P + (PS2_SAME_TOP_P_TIGHT - PS2_SAME_TOP_P) * tight;

    if (top > 0 && pool.indexOf(top) >= 0 && Math.random() < p) return top;

    // Có sẵn bậc nào trong cọc (không kể viên đáy) — hỏi một lần, dùng cho cả vòng dưới.
    var has = {}, k;
    for (k = 0; k < stack.length - 1; k++) has[psTier(stack[k])] = 1;

    var cand = [], w = [], i, t;
    for (i = 0; i < pool.length; i++) {
        t = pool[i];
        if (t === top) continue;                     // nhánh 2 KHÔNG chứa bậc đáy
        var x = has[t] ? PS2_TIER_HAVE_W : 1;
        if (used && used[t]) x *= PS2_TIER_REPEAT_W;
        cand.push(t);
        w.push(x);
    }
    // Rổ chỉ còn đúng bậc đáy (dải phát bị luật khai tử bóp lại còn một bậc) — đành rót
    // trùng. Đây là lý do #357 nói HẠN CHẾ chứ không CẤM: cấm hẳn thì ở đây không rót
    // được gì và ps2Drop phải báo thua oan.
    if (!cand.length) return top > 0 ? top : pool[Math.floor(Math.random() * pool.length)];

    var pick = ps2PickWeighted(w);
    if (pick < 0) pick = Math.floor(Math.random() * cand.length);
    return cand[pick];
}

/**
 * Trọng số CHỌN CỌC để rót — cũng không random đều nữa.
 *
 * Cọc còn rộng thì nặng hơn cọc gần đầy: dồn nốt mấy chỗ trống cuối cùng của bàn vào
 * một cọc sắp đầy là cách nhanh nhất để thua oan. Ngược lại cọc RỖNG HẲN bị bóp nhẹ
 * (0,8) — bàn cần chừa vài cọc rỗng làm chỗ xoay xở, y như nước "đổ vào ô rỗng" bị trừ
 * điểm trong tools/sim_pocketsort.js.
 *
 * Nhân thêm một hệ số ngẫu nhiên 0,55..1,45: đây là thứ làm cú DROP nhìn LỘN XỘN thật.
 * Không có nó thì trọng số tĩnh vẫn ra một thứ tự ưu tiên đều đặn qua từng lượt.
 *
 * ── #357 VÒNG 2: ĐƯỜNG CONG BẬC BA THAY CHO BẬC NHẤT ────────────────────────
 *
 * Vòng 1 dùng `0,30 + free/PS_CAP`, tức cọc còn 1 chỗ vẫn nặng 0,40 so với 1,30 của cọc
 * rỗng — chỉ hơn nhau ba lần. Rót nhiều hơn mà vẫn hay nhè cọc sắp đầy thì bàn kín rất
 * nhanh: ván tụt từ 75 xuống 55 cú DROP, và vì gộp là thứ duy nhất trả lại chỗ trống nên
 * TỔNG coin cả ván tụt theo (366 → 280). Người chơi cầm máy sẽ thấy ÍT tiền đi, đúng
 * ngược yêu cầu, dù mỗi cú bấm ra nhiều coin hơn thật.
 *
 * Có một ràng buộc BẢO TOÀN không lách được: coin rót ra chỉ biến mất qua đường gộp, nên
 *      coin/ván ≈ 5,5 × số lần gộp + sức chứa bàn lúc chết
 * Muốn coin/ván lên thì phải cho gộp nổ nhiều hơn, mà muốn gộp nổ nhiều hơn thì hoặc tăng
 * tỉ lệ trùng bậc (đúng thứ #357 bảo phải GIẢM), hoặc GIỮ BÀN SỐNG LÂU HƠN. Đường cong
 * bậc ba là cách thứ hai: cọc còn 1 chỗ nặng 0,05, cọc rỗng nặng 2,05 — chênh bốn mươi
 * lần, nên chỗ trống cuối cùng của một cọc gần như được để dành làm chỗ xoay xở.
 *
 * Cọc sắp đầy VẪN nhận coin (0,05 khác 0) — vẫn là HẠN CHẾ chứ không phải cấm.
 */
function ps2SlotWeight(stack) {
    var free = PS_CAP - stack.length;
    if (free <= 0) return 0;
    var f = free / PS_CAP;
    var w = 0.05 + 2.0 * f * f * f;
    if (stack.length === 0) w *= 0.80;
    return w * (0.55 + Math.random() * 0.90);
}

/**
 * MỘT lượt DROP. Trả { steps: [{slot, n, tier}] } hoặc null khi bàn không còn chỗ (thua).
 *
 * Đây là chỗ trước đây làm sai hẳn so với bản gốc. Bản cũ giữ một HÀNG CHỜ gói coin, mỗi
 * lần bấm rót đúng MỘT gói MỘT bậc, có bao nhiêu ô cũng chỉ ra một màu. Bản gốc không có
 * hàng chờ nào: DealLogic.DealCoins() lấy danh sách ô mở còn chỗ, xáo lên, chọn lấy vài
 * ô, rồi với TỪNG ô mới hỏi "bậc nào, mấy đồng" — nên một cú bấm ra nhiều bậc khác nhau
 * cùng lúc. Ảnh chụp bản gốc anh gửi thấy rõ: một vốc coin đủ màu bay ra cùng lượt.
 *
 * CỐ Ý không gộp ở đây. Lớp vẽ cần rót coin xuống xong, cho mắt kịp thấy ô vừa đủ mười
 * viên, RỒI mới nổ hiệu ứng gộp. Bên gọi tự gọi ps2Merges() khi hoạt hình rót chạy xong.
 */
function ps2Drop(st) {
    var d = ps2DealPool(st);
    var avail = [], boardFree = 0, i;
    for (i = 0; i < PS_SLOTS; i++) {
        if (st.states[i] !== PS_SLOT_OPEN) continue;
        var f = PS_CAP - st.slots[i].length;
        if (f > 0) { avail.push(i); boardFree += f; }
    }
    if (avail.length === 0) return null;

    // #357 — CHỌN CỌC THEO TRỌNG SỐ, KHÔNG XÁO ĐỀU.
    //
    // Vẫn xáo trước: ps2SlotWeight có phần ngẫu nhiên rồi nhưng hai cọc cùng trọng số
    // vẫn bốc theo thứ tự mảng, mà mảng thì luôn chạy từ ô 0. Xáo là để hoà đó vô tư.
    ps2Shuffle(avail);
    var want = Math.min(ps2SlotsToFill(avail.length, boardFree), avail.length);

    var wSlot = [], j, k;
    for (j = 0; j < avail.length; j++) wSlot.push(ps2SlotWeight(st.slots[avail[j]]));

    var steps = [], used = {};
    for (j = 0; j < want; j++) {
        var pick = ps2PickWeighted(wSlot);
        if (pick < 0) break;
        var slot = avail[pick];
        wSlot[pick] = 0;                 // mỗi cọc chỉ nhận một lần trong lượt này

        var s    = st.slots[slot];
        var free = PS_CAP - s.length;
        var tier = ps2PickTier(s, d.pool, used, boardFree);
        var n    = ps2SpawnCount(free, d.cap[tier], boardFree);
        if (n <= 0) continue;
        for (k = 0; k < n; k++) s.push(tier);
        used[tier] = 1;
        steps.push({ slot: slot, n: n, tier: tier });

        // TRỪ DẦN chỗ trống ngay trong lượt. Bản cũ rót nhiều nhất 3 ô nên `boardFree`
        // ôi một chút cũng không sao; rót tới 5 ô mà vẫn tính theo chỗ trống LÚC ĐẦU
        // LƯỢT thì van an toàn của ps2SpawnCount không bao giờ đóng lại kịp, và ô cuối
        // cùng của lượt vẫn được rót 6 đồng vào một cái bàn đã kín.
        boardFree -= n;
    }

    // Cả `want` ô đều bốc trúng bậc có trần 0 đồng thì không rót được gì. Hiếm, nhưng
    // trả về null ở đây là báo thua oan — ép rót một đồng vào ô đầu tiên cho lượt bấm
    // của người chơi luôn có tác dụng.
    if (steps.length === 0) {
        var f = avail[0];
        var t0 = d.pool[Math.floor(Math.random() * d.pool.length)];
        st.slots[f].push(t0);
        steps.push({ slot: f, n: 1, tier: t0 });
    }

    st.drops++;
    return { steps: steps };
}

/**
 * Bấm DROP bây giờ có rót được không — dùng để tô xám nút trước khi người chơi bấm.
 * Còn một ô mở chưa đầy là còn rót được, vì số đồng mỗi ô đã co theo chỗ trống.
 */
function ps2CanDrop(st) {
    for (var i = 0; i < PS_SLOTS; i++) {
        if (st.states[i] === PS_SLOT_OPEN && st.slots[i].length < PS_CAP) return true;
    }
    return false;
}

/**
 * Quét cả bàn tìm ô đủ 10 coin cùng bậc và gộp, lặp tới khi hết.
 * Trả mảng sự kiện để lớp vẽ chạy hoạt hình theo đúng thứ tự đã xảy ra.
 */
function ps2Merges(st) {
    var out = [], guard = 0;
    for (;;) {
        var found = -1, i, k;
        for (i = 0; i < PS_SLOTS; i++) {
            if (st.states[i] !== PS_SLOT_OPEN) continue;
            var s = st.slots[i];
            if (s.length !== PS_CAP) continue;
            var c = s[0], same = true;
            for (k = 1; k < PS_CAP; k++) if (s[k] !== c) { same = false; break; }
            if (same) { found = i; break; }
        }
        if (found < 0 || guard++ > 60) break;

        var tier = psTier(st.slots[found][0]);
        var nt = tier + 1;
        var ev = { slot: found, tier: tier, newTier: nt, made: 0, gems: 0, fresh: 0, top: 0 };

        if (nt > PS_MAX_TIER) {
            st.slots[found] = [];
            ev.gems = PS2_GEM_TOP;
            ev.top = 1;
        } else {
            ev.fresh = (nt > st.maxTier) ? 1 : 0;
            ev.made  = ev.fresh ? PS2_MERGE_OUT_NEW : PS2_MERGE_OUT;
            var arr = [];
            for (k = 0; k < ev.made; k++) arr.push(nt);
            st.slots[found] = arr;
            if (nt > st.maxTier) st.maxTier = nt;
            ev.gems = ev.fresh ? PS2_GEM_NEW * nt : PS2_GEM_MERGE;
        }

        st.merges++;
        st.xp += PS2_XP_MERGE + tier;

        // Chấm nhiệm vụ: mỗi đồng bậc mục tiêu vừa ĐÚC RA trừ đi một. Đếm lúc đúc chứ
        // không đếm số đồng đang nằm trên bàn, vì đồng bậc mục tiêu rồi sẽ bị gộp tiếp
        // lên bậc trên — đếm trên bàn thì thanh nhiệm vụ tụt ngược, nhìn như lỗi.
        //
        // Màn có thể có NHIỀU nhiệm vụ (xem ps2StageGoals), nên chấm theo đúng cái thẻ
        // mang bậc vừa đúc; màn chỉ xong khi MỌI thẻ đã đủ. Bản cũ chấm một biến vô
        // hướng nên đúc trúng bậc nào cũng chỉ có một chỗ để trừ.
        if (!st.goals || !st.goals.length) st.goals = ps2StageGoals(st.stage);
        var g = ev.made > 0 ? ps2GoalFor(st, nt) : null;
        if (g && g.got < g.need) {
            g.got += ev.made;
            if (g.got > g.need) g.got = g.need;
            ev.goalTier = nt;
            ev.goalLeft = g.need - g.got;
            ev.goalHit  = 1;
            if (ps2GoalsDone(st)) ev.stageDone = 1;
        }

        ev.levels = ps2LevelUp(st);
        out.push(ev);
    }
    return out;
}

/**
 * Cấp người chơi bám theo màn, nên hàm này KHÔNG còn tự tăng cấp bằng điểm nữa. Nó chỉ
 * còn một việc: bật những ổ khoá mà cấp hiện tại đã tới lượt (bảng gốc ghi mốc mở trong
 * OpenAtPlayerLevel). Trả mảng cấp vừa đạt để lớp vẽ còn nổ băng rôn — giữ nguyên chữ ký
 * cũ vì GameLayer đang đọc `ev.levels`.
 */
function ps2LevelUp(st) {
    var got = [];
    if (ps2OpenLocks(st).length) got.push(st.lvl);
    return got;
}

/** Ô "$" đã tới mốc OpenAtPlayerLevel thì tự bật, không phải trả gem. */
function ps2OpenLocks(st) {
    var out = [], sg = ps2Stage(st.stage);
    for (var i = 0; i < PS_SLOTS; i++) {
        if (st.states[i] === PS_SLOT_OPEN) continue;
        var b = sg.buy[i];
        if (b && st.lvl >= b.lvl) {
            st.kinds[i]  = PS2_KIND_OPEN;
            st.states[i] = PS_SLOT_OPEN;
            out.push(i);
        }
    }
    return out;
}

/** Ô mua bằng gem: mở vĩnh viễn, đổi luôn kind để lần sau không hỏi mua nữa. */
function ps2BuySlot(st, i) {
    if (st.kinds[i] !== PS2_KIND_BUY) return false;
    st.kinds[i]  = PS2_KIND_OPEN;
    st.states[i] = PS_SLOT_OPEN;
    return true;
}

/** Ô thuê: mở trong PS2_RENT_SEC giây tính từ bây giờ. Thuê lại thì cộng dồn. */
function ps2RentSlot(st, i, nowMs) {
    if (st.kinds[i] !== PS2_KIND_RENT) return false;
    var base = (st.rent[i] > nowMs) ? st.rent[i] : nowMs;
    st.rent[i]   = base + PS2_RENT_SEC * 1000;
    st.states[i] = PS_SLOT_OPEN;
    return true;
}

/** Giây thuê còn lại của ô i. 0 = không thuê / đã hết. */
function ps2RentLeft(st, i, nowMs) {
    if (st.kinds[i] !== PS2_KIND_RENT || !st.rent[i]) return 0;
    var s = Math.ceil((st.rent[i] - nowMs) / 1000);
    return s > 0 ? s : 0;
}

/**
 * Rót coin từ ô `from` sang ô `to` cho chế độ vô tận. Trả { from, to, n, coin } hoặc null.
 *
 * VÌ SAO không xài lại psDoMove: hàm kia mang luật của chế độ Calendar. Ở đó ô gom đủ 10
 * viên cùng bậc là "xong việc" nên nó XOÁ TRẮNG ô rồi đặt PS_SLOT_DONE — mà ở chế độ vô
 * tận đúng cái ô đó phải nằm im chờ ps2Merges() gộp lên bậc trên. Nó còn đặt st.over = 1
 * khi bàn sạch (ở đây bàn sạch là chuyện tốt, không phải thắng) và st.over = -1 khi hết
 * nước đi (ở đây vẫn còn nút DROP nên không phải thua). Vậy nên tách riêng: hàm này CHỈ
 * rót, mọi phán xử để ps2Merges và ps2CanDrop lo.
 */
function ps2Move(st, from, to) {
    if (!psCanMove(st, from, to)) return null;
    var f = st.slots[from], t = st.slots[to];
    var coin = f[f.length - 1];
    var run  = psTopRun(f);
    var free = psSlotFree(t);
    var n    = (run < free) ? run : free;
    for (var k = 0; k < n; k++) { f.pop(); t.push(coin); }
    st.moves++;
    return { from: from, to: to, n: n, coin: coin };
}

/**
 * Hết hạn thuê. Trả về { slot, moved:[{from,to,n}] } hoặc null.
 *
 * Coin còn kẹt trong ô hết hạn được đẩy sang ô hợp lệ khác. Nếu KHÔNG đẩy đi đâu được
 * thì tự gia hạn thêm một lượt chứ không xoá coin: hết giờ mà mất đồ là kiểu phạt mà
 * người chơi không hề thấy trước, còn tự gia hạn thì tệ nhất chỉ là ô thuê thành ô
 * miễn phí — nhẹ hơn nhiều.
 */
function ps2ExpireRent(st, nowMs) {
    for (var i = 0; i < PS_SLOTS; i++) {
        if (st.kinds[i] !== PS2_KIND_RENT) continue;
        if (!st.rent[i] || st.rent[i] > nowMs) continue;
        if (st.states[i] !== PS_SLOT_OPEN) continue;

        var moved = [], guard = 0;
        while (st.slots[i].length > 0 && guard++ < 20) {
            var best = -1;
            for (var j = 0; j < PS_SLOTS; j++) {
                if (j !== i && psCanMove(st, i, j)) { best = j; break; }
            }
            if (best < 0) break;
            var before = st.slots[i].length;
            ps2Move(st, i, best);   // KHÔNG dùng psDoMove: xem ghi chú ở ps2Move
            moved.push({ from: i, to: best, n: before - st.slots[i].length });
        }
        if (st.slots[i].length > 0) {
            st.rent[i] = nowMs + PS2_RENT_SEC * 1000;   // không dọn được thì gia hạn
            return { slot: i, moved: moved, extended: 1 };
        }
        st.rent[i]   = 0;
        st.states[i] = PS_SLOT_LOCKED;
        return { slot: i, moved: moved, extended: 0 };
    }
    return null;
}

/** Ô nhiều coin nhất — hồi sinh dọn đúng ô này để lấy lại nhiều chỗ nhất. */
function ps2FullestSlot(st) {
    var best = -1, n = 0;
    for (var i = 0; i < PS_SLOTS; i++) {
        if (st.states[i] !== PS_SLOT_OPEN) continue;
        if (st.slots[i].length > n) { n = st.slots[i].length; best = i; }
    }
    return best;
}

function ps2CoinsOnBoard(st) {
    var n = 0;
    for (var i = 0; i < PS_SLOTS; i++) n += st.slots[i].length;
    return n;
}

/** Gói gọn để lưu vào PSProfile. Chỉ giữ thứ không suy lại được. */
function ps2Save(st) {
    return {
        s: st.slots, k: st.kinds, e: st.states, r: st.rent,
        l: st.lvl, x: st.xp, m: st.maxTier,
        d: st.drops, g: st.merges, v: st.revives, c: st.chest,
        // gg = tiến độ nhiệm vụ, ghi theo BẬC chứ không theo chỉ số mảng: bảng màn có
        // thể đổi giữa hai bản build, lúc đó chỉ số cũ trỏ sang thẻ khác còn bậc thì vẫn
        // là bậc. Trường cũ `gl` (một số nguyên "còn thiếu") không ghi nữa nhưng ps2Load
        // vẫn đọc được, xem bên dưới.
        sg: st.stage, gg: ps2SaveGoals(st)
    };
}

function ps2SaveGoals(st) {
    var m = {}, i;
    if (st.goals) for (i = 0; i < st.goals.length; i++) m['' + st.goals[i].tier] = st.goals[i].got;
    return m;
}

function ps2Load(raw) {
    if (!raw || !raw.s || raw.s.length !== PS_SLOTS) return null;
    var st = ps2NewGame(), i;
    for (i = 0; i < PS_SLOTS; i++) {
        st.slots[i]  = (raw.s[i] || []).slice(0, PS_CAP);
        st.kinds[i]  = (typeof raw.k[i] === 'number') ? raw.k[i] : PS2_KIND_LOCK;
        st.states[i] = (typeof raw.e[i] === 'number') ? raw.e[i] : PS_SLOT_LOCKED;
        st.rent[i]   = (typeof raw.r[i] === 'number') ? raw.r[i] : 0;
    }
    st.stage   = Math.max(0, raw.sg | 0);
    st.goals   = ps2StageGoals(st.stage);
    if (raw.gg && typeof raw.gg === 'object') {
        for (i = 0; i < st.goals.length; i++) {
            var sv = raw.gg['' + st.goals[i].tier];
            if (typeof sv === 'number') st.goals[i].got = Math.max(0, Math.min(st.goals[i].need, sv));
        }
    } else if (typeof raw.gl === 'number') {
        // Bản ghi CŨ: `gl` là số đồng CÒN THIẾU của đúng một bậc — bậc chính của màn.
        // Đổi ngược thành `got` để người đang chơi dở không bị reset tiến độ khi lên bản mới.
        st.goals[0].got = Math.max(0, Math.min(st.goals[0].need, st.goals[0].need - raw.gl));
    }
    ps2ApplyStage(st);   // đặt lại cấp + mở ô theo màn đã lưu
    // raw.q (hàng chờ cũ) CỐ Ý bị bỏ qua: bản ghi của người chơi cũ vẫn còn trường đó
    // nhưng hàng chờ đã không còn tồn tại, đọc lên chỉ tổ dựng lại thứ vừa gỡ.
    st.xp      = Math.max(0, raw.x | 0);
    st.maxTier = Math.min(PS_MAX_TIER, Math.max(1, raw.m | 0));
    st.drops   = Math.max(0, raw.d | 0);
    st.merges  = Math.max(0, raw.g | 0);
    st.revives = Math.max(0, raw.v | 0);
    st.chest   = Math.max(0, raw.c | 0);   // số rương ĐÃ mở, để không mở lại một mốc hai lần
    return st;
}


// ─── Bố cục: một hàm thuần duy nhất, để kiểm chứng được bằng số ──────────────
//
// Yêu cầu: FIXED_WIDTH 500, chiều cao thật chạy từ 667 (4:3) tới 1111 (20:9). Nếu bố
// cục nằm rải rác trong GameLayer thì không cách nào chứng minh nó sống trên cả dải đó
// mà không mở máy thật. Gom hết vào ĐÂY, hàm thuần, thì script kiểm tra chỉ việc gọi
// psLayout(500, h) với h chạy từ 667 tới 1111 và soi kết quả.
//
// Ba khối theo chiều dọc, từ trên xuống: thanh HUD, bàn 3x5, thanh booster.
// Bàn là khối co giãn được duy nhất — HUD và booster giữ chiều cao cố định vì chúng
// chứa chữ, mà chữ co lại thì không đọc được nữa.
var PS_HUD_H     = 76;    // đủ cho hai dòng: tên màn + đồng hồ/lượt
var PS_BOOST_H   = 92;    // ba nút booster 74 px + nhãn giá
var PS_MARGIN_X  = 10;
var PS_GAP_MIN   = 6;     // khe tối thiểu giữa hai ô

// Tỉ lệ ảnh, đo thẳng từ file trong res/PocketSort — KHÔNG ước lượng. Đổi bộ đồ hoạ
// mà quên sửa hai số này thì chồng coin sẽ trồi ra khỏi ô, nên chúng nằm ngay đây
// cạnh phép tính dùng tới chúng.
var PS_COIN_AR = 68 / 64;    // ps_coin_*.png = 64 x 68
var PS_PED_AR  = 147 / 185;  // ps_slot.png   = 185 x 147

// Phần ĐẾ lộ ra phía dưới coin đáy. Coin đáy đặt lún vào mặt trên của cột đá chứ
// không đứng chồng lên nóc — nhìn mới ra "coin nằm trong ô", không ra "coin đứng
// thăng bằng trên cái cột".
var PS_PED_SHOW = 0.62;

// Bước xếp chồng mong muốn và mức tối thiểu chấp nhận được.
//
// 6 px là ranh giới thật: dải màu lộ ra của mỗi coin phải dày hơn nét viền tối của
// ảnh coin (đo trên ps_coin_*.png là 3 px ở tỉ lệ gốc), nếu không cả chồng nhìn ra
// một khối liền không đếm được mấy viên. Mà ĐẾM ĐƯỢC là việc người chơi phải làm
// suốt ván: "ô này còn thiếu mấy viên nữa thì đủ 10".
var PS_STEP_WANT = 9;
var PS_STEP_MIN  = 6;
var PS_STEP_MAX  = 14;

/**
 * Tính bố cục cho bề mặt W x H. Trả về mọi con số mà GameLayer cần, không tự vẽ gì.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * BÀI TOÁN THẬT: một ô phải chứa 10 coin, và có 3 hàng như thế.
 *
 * Chiều cao một ô KHÔNG phải là hằng số nhân với bề ngang. Nó bằng
 *     cellH = phần đế lộ ra + 9 * bước xếp chồng + chiều cao một coin
 * mà chiều cao coin lại tỉ lệ với bề ngang ô. Nên ba đại lượng cellW / coinD / step
 * ràng buộc lẫn nhau và bị kẹp bởi CẢ bề ngang lẫn bề cao màn hình.
 *
 * Cách giải: lấy cellW lớn nhất mà bề NGANG cho phép, giải ngược ra `step` từ chỗ
 * trống theo chiều DỌC, rồi nếu step tụt dưới PS_STEP_MIN thì hạ cellW xuống một px
 * và làm lại. Hạ cellW làm coin nhỏ đi, mà coin nhỏ thì chồng coin thấp đi, nên
 * step lại có chỗ để nở ra. Vòng lặp này chắc chắn dừng vì cellW giảm đơn điệu và
 * có sàn.
 *
 * Vòng lặp thay vì công thức đóng: công thức đóng cho bài này ra một biểu thức phân
 * thức ba tầng, sai một dấu là lệch âm thầm. Vòng lặp tối đa 60 vòng, chạy đúng MỘT
 * lần lúc vào màn.
 */
function psLayout(W, H) {
    var boardTop = H - PS_HUD_H;
    var boardBot = PS_BOOST_H;
    var boardH   = boardTop - boardBot;
    var boardW   = W - PS_MARGIN_X * 2;

    var cellWMax = Math.floor((boardW - PS_GAP_MIN * (PS_COLS - 1)) / PS_COLS);
    if (cellWMax > 110) cellWMax = 110;   // trần: ô rộng quá thì bàn loãng, mắt phải quét xa
    var availH = Math.floor((boardH - PS_GAP_MIN * (PS_ROWS - 1)) / PS_ROWS);

    var cellW = cellWMax, coinD = 0, coinH = 0, pedShow = 0, step = 0, cellH = 0;
    var guard = 0;
    for (;;) {
        if (cellW < 44) { cellW = 44; }   // sàn: dưới 44 px coin thành hạt đậu
        coinD   = Math.round(cellW * 0.52);
        coinH   = Math.round(coinD * PS_COIN_AR);
        pedShow = Math.round(cellW * PS_PED_AR * PS_PED_SHOW);

        step = Math.floor((availH - pedShow - coinH) / (PS_CAP - 1));
        if (step > PS_STEP_WANT) step = PS_STEP_WANT;
        if (step > PS_STEP_MAX)  step = PS_STEP_MAX;

        if (step >= PS_STEP_MIN || cellW <= 44 || guard++ > 80) break;
        cellW -= 1;
    }
    if (step < PS_STEP_MIN) step = PS_STEP_MIN;   // thà tràn một chút còn hơn dính thành cục
    cellH = pedShow + step * (PS_CAP - 1) + coinH;

    // Khe còn dư chia đều ra hai chiều thay vì dồn hết xuống đáy: khe đều nhìn ra ngay
    // là "một cái bàn", khe lệch nhìn ra "cái bảng bị xô".
    var gapX = (PS_COLS > 1) ? Math.floor((boardW - cellW * PS_COLS) / (PS_COLS - 1)) : 0;
    var gapY = (PS_ROWS > 1) ? Math.floor((boardH - cellH * PS_ROWS) / (PS_ROWS - 1)) : 0;
    if (gapX > 28) gapX = 28;
    if (gapY > 40) gapY = 40;
    if (gapX < 0) gapX = 0;
    if (gapY < 0) gapY = 0;

    var gridW = cellW * PS_COLS + gapX * (PS_COLS - 1);
    var gridH = cellH * PS_ROWS + gapY * (PS_ROWS - 1);

    return {
        W: W, H: H,
        boardX: Math.round((W - gridW) / 2),
        boardY: Math.round(boardBot + (boardH - gridH) / 2),
        cellW: cellW, cellH: cellH,
        gapX: gapX, gapY: gapY,
        gridW: gridW, gridH: gridH,
        coinD: coinD, coinH: coinH, pedShow: pedShow, step: step,
        // Bề ngang vẽ ảnh đế: rộng hơn coin nhưng vẫn trong ô.
        pedW: Math.round(cellW * 0.94),
        hudY: H - PS_HUD_H, hudH: PS_HUD_H,
        boostY: 0, boostH: PS_BOOST_H,
        // cờ báo bố cục đã bị ép tràn — script kiểm tra bám vào cờ này
        overflow: (gridH > boardH || gridW > boardW) ? 1 : 0
    };
}

/**
 * Tâm của coin thứ k (0 = đáy) trong ô thứ i. Đây là hàm mà cả lớp vẽ lẫn lớp chạm
 * đều gọi — hai bên dùng chung một phép tính thì không bao giờ lệch nhau, mà lệch
 * giữa "chỗ nhìn thấy" và "chỗ bấm trúng" là lỗi khó chịu nhất của game kéo thả.
 */
function psCoinPos(L, i, k) {
    var p = psSlotPos(L, i);
    return {
        x: p.x,
        y: p.y - L.cellH / 2 + L.pedShow + L.coinH / 2 + k * L.step
    };
}

/** Tâm ô thứ i, tính từ kết quả psLayout. Hàng 0 nằm TRÊN cùng (đọc như mắt nhìn). */
function psSlotPos(L, i) {
    var col = i % PS_COLS;
    var row = Math.floor(i / PS_COLS);
    return {
        x: L.boardX + col * (L.cellW + L.gapX) + L.cellW / 2,
        y: L.boardY + L.gridH - row * (L.cellH + L.gapY) - L.cellH / 2
    };
}


// ─── Bố cục màn chơi chính ───────────────────────────────────────────────────
//
// Khác psLayout ở trên vì màn hình có thêm ba dải mà chế độ màn không có: hàng chờ
// DROP, nút DROP, và thanh công cụ đáy. Tỉ lệ dưới đây đo THẲNG trên ảnh chụp bản gốc
// IMG_0154 (1242 x 2688) rồi quy về phần trăm chiều cao, nên bố cục clone đặt cạnh
// bản gốc là trùng khớp chứ không phải phỏng chừng.
var PS2_PAD_X    = 10;
// DÒNG ĐẦU KHÔNG CÒN LÀ MỘT DẢI RIÊNG. Xem chú thích PS2_TOP_H ngay dưới: nó chỉ là
// dòng trên của KHỐI ĐẦU, nên số này giờ là chiều cao DÒNG chứ không phải chiều cao dải.
var PS2_PILL_H   = 36;   // dòng "LEVEL n" (trái) + viên kim cương (phải)
// ── HAI DẢI ĐẦU MÀN GỘP LÀM MỘT KHỐI ────────────────────────────────────────────
//
// Trước: dải ví (42) + khe (10) + dải mục tiêu (120) + khe (10) = 182 px, và trong dải
// mục tiêu còn một dòng chữ "Objective to complete:" chiếm nguyên một dòng nữa. Chủ dự
// án soi ảnh gốc rồi chốt: "Xếp lại UI giống ảnh vì như mày xếp thì ko có chỗ cho banner".
//
// Ảnh gốc (IMG_0209) không xếp kiểu đó. Nó xếp thành MỘT khối ở góc trên-TRÁI:
//     dòng 1: "LEVEL 10"                      (bên phải cùng dòng là ví kim cương)
//     dòng 2: dãy thẻ mục tiêu, sát mép trái  (số còn thiếu in ngay trong thẻ)
// Không có câu chữ nào cả — cái thẻ đã tự nói "cần mấy đồng bậc mấy" rồi, thêm một dòng
// tiếng Anh nữa chỉ là chú thích cho thứ không cần chú thích. Bỏ dòng đó cùng việc gộp
// hai dải lại lấy về 50 px, và đúng 50 px ấy là chỗ cho banner ở đáy.
//
// 132 = 36 (dòng LEVEL) + 4 (khe trong khối) + 92 (dãy thẻ). Thẻ vẫn cao 80 px như bản
// vừa rồi, tức KHÔNG bé đi tí nào so với lúc còn dòng chữ.
var PS2_TOP_H    = 132;  // KHỐI ĐẦU: dòng LEVEL/gem + dãy thẻ mục tiêu
var PS2_DROP_H   = 74;
// 78 chứ không phải 66. Bánh răng đã dọn lên góc trên-trái (lệnh của anh) nên dải đáy
// giờ CHỈ còn ba ô booster — và cũng chính anh bảo ba ô đó phải to hơn. Ô booster là ô
// VUÔNG lấy cạnh từ chiều cao dải, nên muốn ô to thì dải phải cao: 66 chỉ nuôi nổi ô
// 56 px, 78 cho ô 72 px. 12 px thêm vào lấy từ bàn, và vòng "ép dải cố định" bên dưới
// vẫn lo được máy màn vuông vì nó ăn vào khe dọc với dải mục tiêu trước.
var PS2_BAR_H    = 78;   // thanh đáy: chỉ còn ba ô booster, căn giữa
var PS2_GAP      = 10;

// Sàn của hai số CO ĐƯỢC ở trên, dùng khi màn quá thấp mà đáy lại còn phải nhường
// chỗ cho banner (xem vòng ép trong psLayout2).
//
// Vì sao vẫn KHÔNG ép PS2_BAR_H / PS2_PILL_H: ô con trong hai dải đó có chiều cao
// ĐÓNG CỨNG bên GameLayer._hudBoxes (bánh răng 56, nút booster 52, viên pill 34) nên
// bóp dải mà không bóp con thì con thò ra ngoài dải — đổi một chỗ đè lấy một chỗ đè
// khác. Nút DROP thì ngược lại: MỌI thứ bên trong nó (cụm hai đồng, cỡ chữ) đều tính
// từ b.h qua ps2DropGeom, nên nút thấp đi là cả ruột tự thu nhỏ theo tỉ lệ.
//
// PS2_TOP_H GIỜ ÉP ĐƯỢC — trước thì không. Lý do cũ là _hudBoxes đóng cứng tấm goal
// ở 74; nay nó lấy `L.queueH - 4`, còn cỡ chữ và chiều cao thẻ đều suy ra từ chiều cao
// tấm, nên dải co là ruột co theo. Cần ép thật: bàn ba hàng CỘNG dải mục tiêu hai dòng
// ở máy 4:3 kèm banner thì không đủ chỗ, ps_layout_check.js chỉ đúng ba tổ hợp đó.
//
// THỨ TỰ ÉP: khe dọc -> dải mục tiêu -> nút DROP. Khe dọc đi trước vì mất nó không ai
// thấy. Dải mục tiêu đi trước nút DROP vì nút DROP tụt xuống sàn 48 là bề ngang chỉ
// còn 112 px (khoá theo tỉ lệ ảnh gốc) và chữ "DROP" không còn chỗ — hỏng hẳn, trong
// khi dải mục tiêu co chỉ là thẻ nhỏ lại vài px.
var PS2_DROP_H_MIN = 48;
// 96 = 36 (dòng LEVEL, không co) + 4 + 56 (thẻ 48 px + hai vành hở). Số cũ 82 tính cho
// khối HAI DÒNG chữ+thẻ; khối giờ chứa cả dòng LEVEL nên sàn phải nhích lên, nếu không
// thì ép hết cỡ là thẻ chỉ còn 34 px — bé hơn cả con số in trong nó.
var PS2_TOP_H_MIN  = 96;
var PS2_GAP_MIN_V  = 6;
// Sàn dải đáy = đúng con số cũ 66, tức là ép hết cỡ thì ô booster về lại 54 px như bản
// trước — không tệ hơn hiện trạng, chỉ mất phần TO THÊM. Ép được là vì bánh răng đã dọn
// đi và cạnh ô booster bây giờ tính từ L.barH (xem _hudBoxes bên GameLayer), nên dải
// hẹp là ô nhỏ theo chứ không thò ra ngoài như thời còn bánh răng 56 px đóng cứng.
// Chỉ chạm tới ở một tổ hợp: màn 4:3 (H = 667), đủ ba hàng, và banner 90 px.
var PS2_BAR_H_MIN  = 66;

// ─── Số đo lấy từ BẢN GỐC ĐANG CHẠY, không phải ước lượng trên ảnh ────────────
//
// Bản gốc (com.pocket.sort.coin.puzzle.game 1.13.1) được cài lên máy ảo 900 x 1600 rồi
// chụp màn và đếm pixel. Coin tách bằng mặt nạ "ít bão hoà" (max(RGB)-min(RGB) < 40),
// gỗ và rãnh tách bằng RIÊNG kênh R — ngưỡng theo trung bình RGB không dùng được vì
// tranh rất tối, đó là lý do lần đo đầu ra toàn số vô nghĩa.
//
//   đường kính coin   90 px = 0,100 bề ngang màn
//   rãnh (lòng ô)    104 px      vách giữa hai ô 18 px      bước ô 122 px
//   bàn gỗ           681 x 800  = 0,757 bề ngang màn
//   bước xếp chồng    21 px = 0,233 đường kính
//
// Số cuối đo hai đường độc lập rồi mới lấy: quét dọc qua giữa một chồng coin đếm khoảng
// cách giữa hai vành sáng ra 20,8 px, và quét dọc qua một RÃNH TRỐNG đếm khoảng cách
// giữa hai khía gỗ ra 22,2 px. Hai con số trùng nhau ⇒ mấy khía trong rãnh trống chính
// là mười chỗ đặt coin, chứ không phải hoa văn.
//
// KHÔNG suy bước chồng từ "CoinsStep": 0.25 trong SlotProvider nữa. Suy kiểu đó (giả
// đường kính coin bằng 2.0 đơn vị thế giới) ra 0,117 đường kính — bằng ĐÚNG MỘT NỬA số
// đo thật, tức là giả thiết về đơn vị sai. Bundle nói đúng về cái nó mô tả, nhưng thước
// đo thì phải lấy từ màn hình.
//
// Bản cũ ở đây (ô rộng 159, coin 0,75 ô, bàn gần kín bề ngang) là ước lượng trên một
// ảnh chụp, và nó sai đủ nhiều để chủ dự án nhìn phát ra ngay: bàn to 0,96 bề ngang
// thay vì 0,76, coin to hơn 30%.
// ─── Đo lại lần hai, trên ẢNH GỐC ĐỘ PHÂN GIẢI CAO anh gửi ───────────────────
//
// IMG_0188: Pocket Sort 1.12.0.155-1, LEVEL 9, 1242 x 2688. Sạch hơn hẳn mấy kiểu ảnh
// chụp qua giả lập lần trước, nên bộ số dưới đây thay toàn bộ bộ cũ:
//
//     lòng ô          148 px  = 0,119 bề ngang màn
//     vách gỗ dọc      52 px  = 0,35  lòng ô      (bản cũ 0,17 — MỎNG ĐI MỘT NỬA)
//     vách gỗ ngang    91 px  = 0,61  lòng ô      (bản cũ 0,17 — mỏng đi gần bốn lần)
//     viền gỗ hai bên  83 px  = 0,56  lòng ô      (bản cũ 0,34)
//     tấm gỗ          1156 px = 0,90  bề ngang màn (bản cũ 0,74)
//     lòng ô cao       378 px = 2,55  lòng ô rộng  (bản cũ 2,70)
//     đường kính coin  143 px = 0,96  lòng ô       (bản cũ 0,865)
//     bước chồng       36 px  = 0,25  đường kính   (khớp CoinsStep = 0.25 trong bundle)
//
// VÌ SAO CHỦ DỰ ÁN THẤY "COIN ĐANG TO HƠN" DÙ SỐ ĐO NÓI NGƯỢC LẠI: đường kính coin của
// mình (0,100 bề ngang màn) vẫn NHỎ hơn bản gốc (0,115). Cái sai không nằm ở coin mà ở
// GỖ quanh nó — vách dọc mỏng một nửa, vách ngang mỏng bốn lần, viền bàn mỏng gần một
// nửa. Ô chen sát nhau thì mắt đọc coin ra to, y như chữ dày lên khi bóp giãn dòng.
// Chữa bằng cách thu coin lại là chữa sai chỗ; phải nới gỗ ra.
//
// ══ RESKIN BABY DRAGON BANQUET (03/11/2026) — BỘ SỐ ĐO LẠI TRÊN MOCKUP ĐÃ DUYỆT ═════════
//
// Anh chốt chủ đề 30 và duyệt bộ mockup ("Ok hết nhé"). Bàn giờ là khung bàn tính đỏ-vàng
// (ảnh bd/board), không còn tấm gỗ, nên bộ số trên (đo vân gỗ bản gốc) thôi áp dụng. Đo
// trên mockup t30 (màn 864 px ngang = 500 đv, 1 đv = 1,728 px mockup):
//     lòng ô rộng      108 px = 62,5 đv  -> CELL_K 0,125
//     vách dọc          25 px = 0,23 lòng ô
//     vách ngang        ~26 px = 0,24 lòng ô
//     khung trái/phải   68 px (mép ngoài vàng -> mép ô) = 0,63 lòng ô
//     khung trên/dưới  ~55 px = 0,50 lòng ô
// "Bàn" (boardX..boardW) giờ là HÌNH CHỮ NHẬT VÀNH VÀNG NGOÀI CÙNG của khung, không phải
// tấm gỗ. Với bộ số này khung ra 444 x 533 đv ở màn 500x889 — mockup 446 x 537.
// Ba hàng ô CAO BẰNG NHAU (mỗi ô đúng 10 đồng); Codex vẽ ba hàng cao khác nhau trong
// mockup, chỗ đó là luật chơi thắng hình vẽ.
// 04/11 (khung bd/board vẽ lại theo mockup t30, vành mảnh): đo thẳng mockup — vành vàng ngoài
// x 34,5..466 / y 195..727 (431 x 532 đv), ô 62,5 đv, vách dọc 14, khung trái/phải 31,
// trên 30 / dưới 27. Ra bàn 431 x 533 ở màn 500x889.
var PS2_CELL_K   = 0.125;       // lòng ô / bề ngang màn
var PS2_GAP_K    = 0.225;       // vách DỌC / lòng ô
var PS2_GAPY_K   = 0.224;       // vách NGANG / lòng ô
var PS2_INSETX_K = 0.47;        // khung trái/phải / lòng ô
var PS2_INSETY_K = 0.46;        // khung trên/dưới / lòng ô
var PS2_COIN_K   = 0.96;        // đường kính coin / lòng ô — coin lấp gần kín rãnh
// 2,55 = 378 / 148 đo thẳng trên ảnh gốc. Bản cũ kéo lên 2,70 để nhét trọn mười viên vào
// TRONG rãnh; ảnh gốc cho thấy giả thiết đó sai — chồng mười viên CỐ Ý thò lên khỏi
// miệng rãnh, và vách ngang dày 0,61 lòng ô chính là chỗ chừa cho nó thò. Cứ ép nhét vừa
// thì bước chồng bị kẹp xuống 0,17 đường kính, chồng coin dồn lại thành cái bánh dày —
// đúng thứ chủ dự án chê "xếp chưa đẹp".
// Reskin: 2,37 — lòng ô cao trung bình 148 đv trên mockup / 62,5 đv rộng.
var PS2_CELL_AR  = 2.37;
// Màn dài hơn 9:16 (20:9 -> 500x1111): lòng ô CAO THÊM tới tỉ lệ này cho bàn lấp dải trống
// thay vì để hai vệt trống ~110 đv trên/dưới bàn (anh: bàn phải to theo màn). Ba hàng vẫn
// cao bằng nhau; bước chồng vẫn do trần hình học (viên thứ PS_CAP nằm gọn trong ô) quyết.
var PS2_CELL_AR_MAX = 3.2;
// ps_coin3d_*.png là đồng NGHIÊNG 122 x 104 (rộng hơn cao), trích từ SmallCoin*.png của
// bản gốc. Bộ cũ 74 x 78 là đồng nhìn thẳng, cao hơn rộng — đảo tỉ lệ ở đây mà quên thì
// đồng bị kéo dẹt theo chiều đứng và vành khía biến thành một vệt.
//
// Bản gốc dày 0,767 đường kính, ảnh của mình 0,852. Giữ nguyên tỉ lệ ẢNH chứ không ép
// về 0,767: bản gốc dựng coin bằng mesh 3D nên góc nhìn dốc hơn, ép ảnh 2D theo là bóp
// dẹt vành khía — mất đúng cái chi tiết làm chồng coin đếm được.
//
// Reskin: đồng ngọc rồng nhìn gần như chính diện (bd/coin_N), tỉ lệ đo trên ảnh cắt.
var PS2_COIN_AR  = 132 / 128;    // bd/coin_N 128 x 130..133
var PS2_STEP_K   = 0.25;        // bước chồng / đường kính — số đo (36/143) trùng CoinsStep
// TÂM viên đỉnh nằm dưới miệng rãnh 5% chiều cao ô. Vì coin cao 0,82 lòng ô mà 5% của
// 2,55 chỉ là 0,13, nên nửa trên của viên đỉnh THÒ RA NGOÀI miệng rãnh — đúng ảnh gốc,
// nơi chồng nào cũng nhô lên khỏi đầu rãnh. Hệ quả: `lip` tính ra là số ÂM, đừng "sửa"
// nó về dương.
//
// Reskin: ĐẢO LẠI. Mockup đã duyệt cho chồng ngọc treo TRONG lòng ô, mép trên viên đỉnh
// thấp hơn miệng ô ~16 đv (thấy rõ đầu thanh vàng phía trên), cả mười viên nằm gọn trong
// ô. 0,235 cho `lip` ≈ +9 đv; bước chồng tự kẹp xuống ~0,15 đường kính (mockup ~0,17).
var PS2_LIP_K    = 0.235;

// ─── Cảm giác: chép thẳng LookAndFeel của bản gốc ────────────────────────────
//
// gamedata/defaultlocalgroup_assets_all/GameplayData/GameplayData.json. Mấy con số này
// là thứ làm nên "cầm nắm đã tay" mà không nhìn ảnh tĩnh nào thấy được, nên trước đây
// mình đặt bừa: nhấc thì không nhấc, bay thì 0,18 s, vòng cung tính theo chiều cao ô.
var PS2_RAISE_K    = 0.64;       // đo trên máy: cụm nhấc lên 58 px trên đường kính 90
var PS2_RAISE_S    = 1.03;       // đo trên máy: cụm nhấc lên phình thêm 3%
var PS2_MOVE_DUR   = 0.25;       // CoinsBaseMoveDuration
var PS2_WAVE_TOTAL = 0.125;      // CoinsMoveWaveTotalDelay — TỔNG trễ của cả cụm
var PS2_WAVE_PER   = 0.05;       // CoinsWaveDurationPerCoin

// TRẦN tổng trễ riêng cho cú DROP (không phải cho nước đi tay — cái đó dùng
// PS2_WAVE_TOTAL). Từ #357 một cú DROP rót tới 5 cọc x 6 đồng, mà _doDrop giãn trễ theo
// công thức PS2_WAVE_PER * (si * 2 + k): 30 đồng là chỉ số cuối lên tới 13, tức 0,65 s
// trễ + 0,25 s bay = gần một giây bàn phím bị khoá (_busy) cho MỘT cú bấm. Trần này ép
// bước giãn co lại khi lượt rót to, nên rót nhiều coin hơn mà nhịp bấm không chậm đi.
var PS2_DROP_WAVE_MAX = 0.40;
var PS2_ARC_K      = 2.5 / 2.0;  // CoinsMovingParabolaHeight / đường kính
// CoinsMoveSpeed 38 đơn vị thế giới / giây, chia cho đường kính 2.0 = 19 đường kính/giây.
// Bản gốc lấy MAX của thời lượng nền và quãng-đường/tốc-độ, nên đi ngang cả bàn thì lâu
// hơn đi sang ô bên cạnh — thiếu vế này thì cú nào cũng đúng 0,25 s, nhìn ra ngay là máy.
var PS2_MOVE_SPD   = 38.0 / 2.0;
var PS2_REPLACE_D  = 0.04;       // CoinsReplaceDelay
var PS2_COLLAPSE_D = 0.025;      // CoinsCollapseDuration

// ─── Mực in số bậc: SÁNG MÀU CHÍNH ĐỒNG XU, không phải trắng ─────────────────
//
// Bản cũ in chữ trắng rồi bọc viền nâu 3 px cho nổi trên nền gỗ. Nhưng số bậc KHÔNG
// nằm trên gỗ — nó nằm trong lòng cái ellipse tối khoét giữa mặt đồng xu, chỗ đã đủ
// tương phản sẵn. Trắng + viền dày ở đó thành cục chữ bè, đúng cái "text số cũng xấu".
//
// Đo lại nét chữ số "1" trên đồng cam của ảnh gốc: (255,126,77), trong khi thân đồng
// cam là (235,120,66). Tức mực chữ = MÀU THÂN ĐẨY HẾT GIÁ TRỊ, giữ nguyên độ bão hoà —
// KHÔNG phải kéo về trắng. Lần đầu em kéo 32% về trắng thì ra (251,163,126), nhìn cạnh
// bản gốc là thấy ngay: chữ bợt như bị phai, mất hẳn cái tông kim loại.
//
// Bảng dưới lấy trung vị dải sáng (bách phân vị 60-90) của từng ps_coin3d_N.png, nhân
// cho kênh lớn nhất chạm 255, rồi mới nhích dần về trắng CHO TỚI KHI độ sáng ≥ 155 —
// vế cuối chỉ để cứu mấy bậc thân tối (4 xanh dương, 9 chàm), còn mấy bậc sáng thì
// không đụng tới. Tính sẵn ở đây chứ không đọc pixel lúc chạy: JSB không cho đọc texture
// về CPU, mà kể cả cho thì mỗi ván quét mười bốn ảnh là phí.
//
// Để dạng [r,g,b] trần chứ không gọi cc.color() ngay: file này còn được script node nạp
// bằng eval để quét bố cục, mà trong node thì `cc` không tồn tại.
var PS2_INK = [
    null,
    [255, 130,  72],   //  1 cam
    [223, 249, 255],   //  2 bạc
    [255, 170,  40],   //  3 vàng
    [125, 156, 255],   //  4 xanh dương
    [200, 255, 127],   //  5 xanh lá
    [197, 114, 255],   //  6 tím
    [255, 107, 171],   //  7 hồng
    [255, 204, 158],   //  8 be
    [170, 131, 255],   //  9 chàm
    [ 68, 255, 133],   // 10 lục
    [129, 255, 211],   // 11 ngọc
    [ 85, 212, 255],   // 12 thiên thanh
    [255, 111, 121],   // 13 đỏ
    [255, 204, 155]    // 14 kem
];

function ps2TierInk(tier) {
    var c = PS2_INK[Math.round(tier)] || [255, 246, 232];
    return cc.color(c[0], c[1], c[2]);
}

/**
 * Vùng an toàn mép trên (tai thỏ / Dynamic Island), đv cc.winSize: chỉ iOS dọc > 0 (GameUtils.safeTopDesign của portal);
 * Android / portal cũ chưa có hàm / node test = 0. GameLayer lấy _H = _H0 - ps2SafeTop() làm mép trên dùng được.
 */
function ps2SafeTop() {
    var st = (typeof GameUtils !== 'undefined' && GameUtils.safeTopDesign) ? GameUtils.safeTopDesign() : 0;
    return st > 0 ? st : 0;
}

/**
 * Bố cục cho bề mặt W x H. Hàm thuần, không đụng cc.* — script node gọi được để quét
 * cả dải chiều cao 667..1111 mà không cần mở máy.
 *
 * Bề ngang cố định 500 nên ô luôn bị bề ngang kẹp trước; nhưng ở màn 4:3 (H=667) thì
 * chiều cao mới là thứ kẹp, vì ba dải cố định ăn mất 310 px. Nên cellW lấy MIN của hai
 * ràng buộc thay vì chỉ tính theo bề ngang — thiếu vế thứ hai là bàn tràn xuống dưới
 * nút DROP, đúng kiểu lỗi chỉ lộ ra trên máy màn vuông.
 *
 * `botY` = chiều cao dải CHẾT ở ĐÁY màn (banner quảng cáo neo dưới). Cả bố cục dựng
 * từ mốc đáy đi lên: thanh công cụ, nút DROP rồi mới tới bàn. Nên chỉ cần nâng `barY`
 * lên đúng `botY` là mọi thứ phía trên tự trượt theo, còn dải ví/LEVEL vẫn bám mép
 * TRÊN thật của màn (topY tính từ H) — đúng thứ mục 4 cần: banner nằm dưới, topbar
 * không bị đè, và phần bị bóp lại là khoảng trống giữa bàn với đáy chứ không phải
 * hàng chữ nào. Bỏ trống = 0, nên script kiểm bố cục và mọi lời gọi cũ vẫn chạy y cũ.
 *
 * `rows` = số hàng THẬT SỰ đang dùng, do ps2VisRows đếm từ trạng thái ván. Bản gốc
 * luôn vẽ đủ ba hàng và để hàng trên là mấy cái rãnh nâu rỗng; ở đây chủ dự án bảo
 * "slot co giãn động theo level", nên hàng nào chưa có gì thì cắt hẳn khỏi tấm gỗ và
 * chỗ trống ấy trả về cho ô — ô nở ra tới sát mép dải chứ không giữ trần 0,119·W.
 * Trần đó sinh ra để BÁM số đo bản gốc khi đủ ba hàng; còn hai hàng thì bám nó chỉ để
 * lại một tấm gỗ nhỏ tí lửng lơ giữa màn.
 */
function psLayout2(W, H, rows, botY) {
    var padX = PS2_PAD_X;

    rows = rows || PS_ROWS;
    if (rows < 1) rows = 1;
    if (rows > PS_ROWS) rows = PS_ROWS;

    if (!(botY > 0)) botY = 0;

    // MỌI kích thước của bàn đều là bội của lòng ô — vách gỗ, viền gỗ, chiều cao ô. Nên
    // giải NGƯỢC: quy cả tấm gỗ về "bao nhiêu lòng ô" rồi chia chỗ trống cho nó. Bản cũ
    // chốt vách và viền theo BỀ NGANG MÀN rồi mới đi tìm lòng ô, nên hễ màn thấp phải co
    // ô lại là tỉ lệ gỗ/ô phình lên, bàn mỗi máy một dáng.
    var kW = PS_COLS + (PS_COLS - 1) * PS2_GAP_K  + 2 * PS2_INSETX_K;   // ~7,52 lòng ô
    var kH = rows * PS2_CELL_AR
           + (rows - 1) * PS2_GAPY_K + 2 * PS2_INSETY_K;                // ~9,77 lòng ô khi đủ 3 hàng

    // ── VÒNG ÉP DẢI CỐ ĐỊNH ─────────────────────────────────────────────────
    //
    // Máy 4:3 (H = 667, tức tablet dựng đứng) chỉ còn 215..257 px cho bàn sau khi
    // chừa banner, trong khi bàn ba hàng ở lòng ô SÀN 30 đã cần 295 px. Bản trước
    // im lặng cho `overflow = 1` rồi vẫn căn giữa bàn trong dải — bàn thò cả lên
    // tấm GOAL lẫn xuống nút DROP. Đo được ngưỡng: ở H = 667 banner quá 52 px là
    // tràn, mà banner 90dp trên tablet 768dp quy về ~58 px ⇒ CÓ THẬT, không phải
    // trường hợp tưởng tượng.
    //
    // Nên ép hai thứ ép được — nút DROP (74 -> 48) và sáu khe dọc (10 -> 6) — lấy
    // lại tối đa 26 + 24 = 50 px, đủ cho mọi banner hợp lệ ở 4:3. Chỉ ép ĐÚNG phần
    // thiếu: màn cao thì vòng này không đụng vào gì.
    var gapV = PS2_GAP, dropBase = PS2_DROP_H, topH = PS2_TOP_H, barH = PS2_BAR_H;
    // KHỐI ĐẦU giờ là MỘT dải (topH) chứ không phải ví + mục tiêu tách đôi — xem chú
    // thích ở chỗ khai PS2_TOP_H. Nên fixedH bớt đi PS2_PILL_H, và số khe dọc bớt từ
    // sáu xuống năm. Quên vế thứ hai là vòng ép dưới đây tưởng còn thừa 10 px không có.
    var fixedH = topH + barH + botY;
    // Bàn thấp nhất có thể (lòng ô đúng sàn 30) — dưới mức này thì không co được nữa.
    var minBoardH = Math.round(30 * PS2_CELL_AR) * rows
                  + Math.max(4, Math.round(30 * PS2_GAPY_K)) * (rows - 1)
                  + Math.max(8, Math.round(30 * PS2_INSETY_K)) * 2;
    var need = minBoardH - (H - fixedH - 5 * gapV - dropBase);
    if (need > 0) {
        var cutG = Math.min(gapV - PS2_GAP_MIN_V, Math.ceil(need / 5));
        if (cutG > 0) { gapV -= cutG; need -= cutG * 5; }
        // Cắt dải mục tiêu 1:1 với chỗ còn thiếu (nó nằm thẳng trong fixedH), và cắt
        // TRƯỚC nút DROP — xem lý do ở chỗ khai PS2_TOP_H_MIN.
        if (need > 0) {
            var cutT = Math.min(topH - PS2_TOP_H_MIN, need);
            if (cutT > 0) { topH -= cutT; need -= cutT; }
        }
        // DẢI ĐÁY GIỜ ÉP ĐƯỢC — trước thì không, và lý do cũ đã hết hiệu lực.
        //
        // Chú thích ở chỗ khai PS2_BAR_H_MIN nói rõ: hồi dải đáy còn chứa bánh răng cỡ
        // đóng cứng 56 px thì bóp dải mà không bóp con là con thò ra. Bánh răng đã dọn
        // lên góc trên-trái, dải chỉ còn ba ô booster, mà cạnh ô booster bên GameLayer
        // lấy thẳng từ L.barH (min(72, barH - 12, ...)) nên dải hẹp lại là ô tự nhỏ theo.
        //
        // Ép dải đáy TRƯỚC nút DROP, và thứ tự đó là kết quả đo chứ không phải cảm tính.
        //
        // Thử chiều ngược lại (DROP trước) ở tổ hợp ngặt nhất — màn 4:3, ba hàng, banner
        // 90 px — thì nút DROP bị vét sạch xuống sàn 48 px, ps_layout_check.js kêu ngay
        // "chu DROP be qua: 40px": chữ DROP tụt dưới 40 px là không đọc nổi. Còn ép dải
        // đáy trước thì chỉ mất 12 px, ba ô booster về đúng cỡ 54 px của bản cũ — tức là
        // mất phần TO THÊM chứ không tệ hơn hiện trạng — và nút DROP giữ nguyên.
        if (need > 0) {
            var cutB = Math.min(barH - PS2_BAR_H_MIN, need);
            if (cutB > 0) { barH -= cutB; need -= cutB; }
        }
        if (need > 0) dropBase -= Math.min(dropBase - PS2_DROP_H_MIN, need);
    }

    // KHỐI ĐẦU: một dải duy nhất bám mép trên. Trong nó, dòng LEVEL/gem nằm TRÊN và dãy
    // thẻ mục tiêu nằm DƯỚI, cách nhau 4 px — cả hai vẫn trả ra ngoài dưới tên cũ
    // (pillY/pillH, queueY/queueH) nên _hudBoxes và script kiểm bố cục không phải đổi cách
    // gọi, chỉ đổi chỗ đặt từng cụm.
    var hdrY   = H - gapV - topH;                   // đáy KHỐI ĐẦU
    var pillH  = PS2_PILL_H;
    var topY   = hdrY + topH - pillH;               // đáy dòng LEVEL / gem
    var queueY = hdrY;                              // đáy dãy thẻ mục tiêu
    var queueH = topH - pillH - 4;
    var barY   = botY + gapV;                       // đáy thanh công cụ (trên banner)
    var dropY  = barY + barH + gapV;                // đáy nút DROP

    var bandBot = dropY + dropBase + gapV;
    var bandTop = hdrY - gapV;
    var bandH   = bandTop - bandBot;
    var bandW   = W - padX * 2;

    // Trần "theo số đo bản gốc" chỉ áp khi bàn đủ ba hàng. Bớt hàng thì nới trần ra —
    // không nới thì cắt hàng xong ô vẫn bé y như cũ, chỉ được cái tấm gỗ ngắn lại, tức
    // là làm nửa việc. Kẹp trên vẫn là bandW/kW nên ô không bao giờ tràn khỏi dải.
    var cwWant = Math.round(W * PS2_CELL_K * (1 + (PS_ROWS - rows) * 0.10));
    var cellW  = Math.min(Math.floor(bandW / kW), Math.floor(bandH / kH), cwWant);
    // Sàn 30 chứ không phải 36 như bản cũ: ở màn 4:3 (H=667) chỗ trống chỉ đủ cho lòng ô
    // 35 px, sàn 36 kéo ngược nó lên và tấm gỗ tràn khỏi dải 5 px — lỗi chỉ lộ trên máy
    // màn vuông. Dưới 30 thì coin mới thật sự thành hạt đậu.
    if (cellW < 30) cellW = 30;

    var cellH  = Math.round(cellW * PS2_CELL_AR);
    var gap    = Math.max(4, Math.round(cellW * PS2_GAP_K));
    var gapY   = Math.max(4, Math.round(cellW * PS2_GAPY_K));
    var insetX = Math.max(8, Math.round(cellW * PS2_INSETX_K));
    var insetY = Math.max(8, Math.round(cellW * PS2_INSETY_K));

    var coinD = Math.round(cellW * PS2_COIN_K);
    var coinH = Math.round(coinD * PS2_COIN_AR);
    // ÂM là đúng — xem chú thích PS2_LIP_K. Viên đỉnh nhô lên khỏi miệng rãnh.
    // Tính theo lòng ô GỐC (trước khi nới cao ở màn dài) để viên đỉnh luôn cách miệng ô
    // đúng như mockup; phần ô cao thêm chỉ là chỗ trống dưới đáy chồng.
    var lip   = Math.round(cellH * PS2_LIP_K - coinH / 2);

    // Màn dài: nới chiều cao ô cho bàn ăn bớt dải trống (xem PS2_CELL_AR_MAX). Chừa lại
    // 24 đv — đúng phần thừa ở màn 9:16 (500x889), nơi nút DROP nở + bàn nhích lên như
    // mockup t30 — nên màn 9:16 và ngắn hơn không đổi gì.
    var spare0 = bandH - (cellH * rows + gapY * (rows - 1) + insetY * 2) - 24;
    if (spare0 > rows) {
        var grow = Math.min(Math.round(cellW * (PS2_CELL_AR_MAX - PS2_CELL_AR)),
                            Math.floor(spare0 / rows));
        if (grow > 0) cellH += grow;
    }

    // Bước xếp chồng bám thẳng số của bản gốc (0,25 đường kính) chứ không chia đều ô.
    // Trần dưới đây nới hẳn so với bản cũ: bản cũ bắt CẢ mười viên nằm gọn trong rãnh
    // nên kẹp bước từ 0,233 xuống 0,171 và chồng coin dồn thành bánh dày. Giờ chỉ cần
    // TÂM viên đáy không tụt quá đáy rãnh, còn viên thì cứ thò ra như bản gốc.
    //
    // ══ TRẦN TÍNH THEO VIÊN THỨ MƯỜI, KHÔNG PHẢI THEO "93% CHIỀU CAO Ô" ═════════
    //
    // Bản trước kẹp bước bằng `cellH * 0.93 / (PS_CAP - 1)` — một con số ước lượng
    // không dính gì tới cỡ viên coin. Hệ quả đo được trên máy: ô đầy mười viên thì
    // viên CUỐI thò hẳn ra dưới đáy rãnh 0,15 lòng ô (chủ dự án: "khi coin full thì
    // đồng coin cuối cùng bị hiện ra ngoài slot"). Và vì nó thò ra, ô đầy với ô còn
    // một chỗ trống trông y hệt nhau — mất luôn tín hiệu quan trọng nhất của game.
    //
    // Giờ trần là ĐIỀU KIỆN HÌNH HỌC thật: MÉP DƯỚI của viên thứ PS_CAP phải nằm
    // trong rãnh, chừa thêm một vành mỏng cho thấy rõ nó vừa khít đáy chứ không tràn.
    // Chồng vẫn treo từ mép trên xuống (xem psCoinPos2) nên thiếu viên nào là hụt
    // đúng chừng ấy chỗ ở ĐÁY rãnh — nhìn phát biết ô còn trống mấy chỗ.
    //
    // Viên ĐỈNH vẫn thò lên khỏi miệng rãnh y như ảnh gốc: chỗ đó do `lip` quyết,
    // không đụng tới.
    var step = Math.round(coinD * PS2_STEP_K);
    var topY0   = cellH / 2 - lip - coinH / 2;      // tâm viên k=0, so với tâm ô
    var botWant = -cellH / 2 + coinH / 2 + Math.round(cellH * 0.015);
    var stepMax = Math.floor((topY0 - botWant) / (PS_CAP - 1));
    if (step > stepMax) step = stepMax;
    if (step < 3) step = 3;

    // Cú nhấc lúc chọn ô: RaiseHeight 1.2 trên đường kính 2.0 đơn vị thế giới.
    var raise = Math.round(coinD * PS2_RAISE_K);

    var gridW = cellW * PS_COLS + gap  * (PS_COLS - 1);
    var gridH = cellH * rows    + gapY * (rows - 1);

    // Tấm gỗ ôm vừa lưới. Màn cao thì thừa chỗ — dồn phần thừa cho nút DROP nở ra chứ
    // không kéo giãn tấm gỗ, vì gỗ giãn thì vân gỗ méo mà ô vẫn bé như cũ.
    var boardW = gridW + insetX * 2;
    var boardH = gridH + insetY * 2;
    var slack  = bandH - boardH;
    if (slack < 0) slack = 0;

    var dropH = dropBase + Math.min(28, Math.floor(slack * 0.25));
    var boardX = Math.round((W - boardW) / 2);
    var boardY = Math.round(bandBot + (bandH - boardH) / 2 + Math.min(14, slack * 0.12));

    return {
        W: W, H: H,
        pillY: topY, pillH: pillH,
        queueY: queueY, queueH: queueH,
        hdrY: hdrY, hdrH: topH,
        boardX: boardX, boardY: boardY, boardW: boardW, boardH: boardH,
        gridX: boardX + insetX, gridY: boardY + insetY,
        gridW: gridW, gridH: gridH,
        cellW: cellW, cellH: cellH, gap: gap, gapY: gapY, rows: rows,
        inset: insetX, insetX: insetX, insetY: insetY,
        coinD: coinD, coinH: coinH, lip: lip, step: step, raise: raise,
        dropY: dropY, dropH: dropH,
        barY: barY, barH: barH, botY: botY,
        padX: padX,
        overflow: (boardH > bandH || boardW > bandW) ? 1 : 0
    };
}

// ─── Ruột nút DROP ───────────────────────────────────────────────────────────
//
// Số đo quét từ ảnh nút gốc ở độ phân giải cao (crop_drop3.png, nút 1466 x 280).
// Để Ở ĐÂY chứ không nằm trong GameLayer vì script kiểm bố cục phải gọi ĐÚNG hàm mà
// lớp vẽ gọi — hai bản sao của cùng một phép tính thì sớm muộn cũng lệch nhau, và lúc
// lệch thì script vẫn báo "không có chỗ nào đè nhau" trong khi máy thật đè.
//
// ══ BẢN NÀY BỎ HẲN LỐI TỰ VẼ ═══════════════════════════════════════════════════
//
// Cả một trang số đo cũ ở đây (dày vòng vàng, bán kính bo góc, ba khoảng hở trong
// lòng thân xanh, đơn vị `u` co theo bề ngang…) sinh ra chỉ vì nút được VẼ TAY bằng
// ps2Frame + ps2Ellipse. Chủ dự án xem xong bảo "nút drop m vẽ méo xẹo vậy, tìm
// resource từ game gốc đi" — và anh nói đúng: ảnh nút gốc ĐÃ NẰM SẴN trong res
// (ps_btn_green.png / ps_btn_red.png chính là ButtonBrGreen/ButtonBrRed 142x156),
// còn cụm hai đồng thì có riêng một ảnh (CoinsDblIcon 165x129 -> ps_coins_dbl.png).
// Vẽ tay là đang đắp lại bằng bầu dục một thứ đã có ảnh thật.
//
// Nút giờ là ảnh, 9-slice theo phương ngang (PSAssets.button9), nên chỉ còn cần biết
// đặt cụm đồng và chữ ở đâu TRÊN nút. Và vì HỘP NÚT ĐÃ KHOÁ ĐÚNG TỈ LỆ ẢNH GỐC
// (PS2_DROP_AR), mọi thứ bên trong chỉ là phần trăm cố định của hộp: không còn cảnh
// nút dẹt đi làm chữ bò vào cụm đồng, nên không còn phép co `u` nào nữa.
//
// Số đo lấy từ ảnh chủ dự án gửi (IMG_0210, 1242 px ngang, nút chiếm 412 x 176). Quét
// theo MÀU chứ không ước lượng bằng mắt: lọc điểm vàng (r>150, g>90, b<110, r-b>70) ra
// hộp cụm đồng, lọc điểm trắng (>235 cả ba kênh) ra lõi nét chữ.
//   cụm đồng (vùng vàng)  x 0,131..0,420·w — tâm 0,2755·w
//                         cao 0,4943·h     — tâm 0,6023·h tính từ MÉP DƯỚI
//   chữ DROP (lõi trắng)  tâm 0,6748·w, tâm 0,5795·h, cao nét 0,2443·h, rộng 0,3617·w
//
// CHÚ Ý CÁI BẪY Ở ĐÂY: 0,4943·h là chiều cao VÙNG VÀNG, không phải chiều cao ẢNH. Ảnh
// ps_coins_dbl.png 165x129 có viền đen + khoảng trong suốt bao quanh, vùng vàng của nó
// chỉ chiếm 149x109. Đặt thẳng chiều cao ảnh = 0,4943·h là cụm đồng bé đi 15%. Quy đổi:
//   cao ảnh = 0,4943 · 129/109 = 0,585·h
// Tâm vùng vàng trong ảnh ở (82; 60) trong khi tâm ảnh ở (82,5; 64,5) — lệch lên 4,5 px
// ảnh, tức ~3,6 px màn ở khổ 176. Nên tâm ẢNH phải đặt thấp hơn tâm vùng vàng chừng
// 0,02·h: 0,6023 - 0,020 = 0,582.
// Reskin: nút DROP là ảnh bd/drop 460x182 (đã gồm chữ + cụm đồng) -> khoá theo tỉ lệ ảnh này.
var PS2_DROP_AR      = 2.527;   // 460/182 — HỘP NÚT bị khoá theo số này
var PS2_DROP_CAP     = 68;      // 9-slice: bề rộng MỘT đầu trên ảnh 142 px (dải phẳng 62..78)
var PS2_DROP_COIN_H  = 0.585;   // chiều cao ẢNH cụm hai đồng / chiều cao nút
var PS2_DROP_COIN_AR = 1.279;   // 165/129 — tỉ lệ ps_coins_dbl.png
var PS2_DROP_COIN_X  = 0.2755;  // tâm cụm đồng / bề ngang nút
var PS2_DROP_COIN_Y  = 0.582;   // tâm ẢNH cụm đồng / chiều cao nút, tính từ MÉP DƯỚI
var PS2_DROP_TXT_K   = 0.341;   // cỡ chữ DROP / chiều cao nút (nét cao 0,239·h, nét/em ~0,70)
var PS2_DROP_TXTW_K  = 2.48;    // bề ngang chữ "DROP" / cỡ chữ (đo trên ảnh gốc: 317/128,8)
var PS2_DROP_TXT_X   = 0.6745;  // tâm chữ / bề ngang nút
var PS2_DROP_TXT_Y   = 0.580;   // tâm chữ / chiều cao nút, tính từ mép dưới (cao hơn tâm hình
                                // một chút vì mặt nút có gờ nổi, đúng như ảnh gốc)

/**
 * Chỗ đứng của cụm đồng và chữ DROP trên nút.
 *
 * Để Ở ĐÂY chứ không nằm trong GameLayer vì script kiểm bố cục phải gọi ĐÚNG hàm mà
 * lớp vẽ gọi — hai bản sao của cùng một phép tính thì sớm muộn cũng lệch, và lúc lệch
 * thì script vẫn báo "không có chỗ nào đè nhau" trong khi máy thật đè.
 */
function ps2DropGeom(b) {
    var coinH = b.h * PS2_DROP_COIN_H;
    var coinW = coinH * PS2_DROP_COIN_AR;
    var coinX = b.x + b.w * PS2_DROP_COIN_X;

    var ts = Math.max(12, Math.round(b.h * PS2_DROP_TXT_K));
    var tw = ts * PS2_DROP_TXTW_K;
    var textX = b.x + b.w * PS2_DROP_TXT_X;

    return {
        ts: ts,
        coinW: coinW, coinH: coinH,
        coinX: coinX, coinY: b.y + b.h * PS2_DROP_COIN_Y,
        coinL: coinX - coinW / 2, coinR: coinX + coinW / 2,
        textW: tw, textX: textX, textY: b.y + b.h * PS2_DROP_TXT_Y,
        textL: textX - tw / 2, textR: textX + tw / 2
    };
}

/**
 * Tâm ô thứ i. Hàng 0 nằm DƯỚI cùng.
 *
 * Đây KHÔNG phải quy ước tuỳ tiện: bảng Slots.SlotsStates của bản gốc đánh số 0..14 và
 * ảnh chụp anh gửi chứng minh chiều chạy của nó. Ở màn LEVEL 8, ô số 9 là "$600 @ cấp 11"
 * và ô số 10 là "$1800 @ cấp 15"; trên ảnh, tấm xanh "Level 11 / 600" nằm CUỐI HÀNG GIỮA
 * còn ổ khoá vàng nằm ĐẦU HÀNG TRÊN. Chỉ số 9 và 10 liền nhau mà lại nhảy từ cuối hàng
 * giữa sang đầu hàng trên ⇒ chỉ số chạy trái→phải, dưới→trên. Vẽ ngược (hàng 0 ở trên)
 * thì bàn mở khoá từ trên xuống, ngược hẳn bản gốc.
 */
function psSlotPos2(L, i) {
    var col = i % PS_COLS, row = Math.floor(i / PS_COLS);
    return {
        x: L.gridX + col * (L.cellW + L.gap) + L.cellW / 2,
        y: L.gridY + row * (L.cellH + L.gapY) + L.cellH / 2
    };
}

/** Ô i có nằm trong phần bàn ĐANG VẼ không. Hàng bị cắt thì mọi thứ của nó phải ẩn. */
function ps2SlotShown(L, i) {
    return Math.floor(i / PS_COLS) < (L.rows || PS_ROWS);
}

/**
 * Bàn phải vẽ mấy hàng. LUÔN ĐỦ BA — chủ dự án: "Bảng gốc 3 hàng cơ mà".
 *
 * Bản trước cắt bớt hàng chưa có nội dung (đếm ô mở / đã xong / tấm mua-thuê rồi lấy
 * hàng cuối cùng). Ý đồ là đừng để ba cái rãnh nâu rỗng chiếm nguyên hàng trên. Nhưng
 * đối chiếu bản gốc thì bản gốc CÓ để rãnh rỗng: chúng chính là lời hứa "chơi tiếp sẽ
 * mở thêm chỗ", và giữ khung bàn đứng yên suốt ván. Cắt đi thì mỗi lần mở hàng mới cả
 * bàn nhảy một cái, ô đang nhớ vị trí bằng mắt thì đổi chỗ hết.
 *
 * Vẫn nhận `st` để mọi lời gọi cũ khỏi phải sửa, và để nếu sau này cần cắt lại thì chỗ
 * quyết định vẫn nằm đúng một hàm này.
 */
function ps2VisRows(st) {
    return PS_ROWS;
}

/**
 * Tâm coin thứ k trong ô i. k=0 là ĐÁY chồng dữ liệu.
 *
 * Chồng treo từ MÉP TRÊN của ô đi XUỐNG, không phải đứng từ đáy lên. Đó là thứ đọc ra
 * từ ảnh gốc và nó có lý do: ô là cái rãnh nhìn nghiêng, viên nằm thấp nhất trên màn
 * là viên gần mắt nhất — tức là viên ĐỈNH chồng, viên mà người chơi sắp nhấc. Vẽ kiểu
 * này thì mặt coin đỉnh luôn lộ trọn kèm con số bậc, còn mấy viên dưới chỉ hở vành.
 * Vẽ ngược lại (đứng từ đáy lên) thì con số đọc được lại là viên ĐÁY — viên người chơi
 * không đụng tới được, tức là màn hình khoe đúng cái thông tin vô dụng.
 */
function psCoinPos2(L, i, k) {
    var p = psSlotPos2(L, i);
    return {
        x: p.x,
        y: p.y + L.cellH / 2 - L.lip - L.coinH / 2 - k * L.step
    };
}


// Cho phép script node nạp file này bằng eval rồi lôi hàm ra kiểm chứng.
// Trong JSB không có `module` nên nhánh này im lặng bỏ qua.
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        PS_CAP: PS_CAP, PS_SLOTS: PS_SLOTS, PS_COLS: PS_COLS, PS_ROWS: PS_ROWS,
        PS_SLOT_LOCKED: PS_SLOT_LOCKED, PS_SLOT_OPEN: PS_SLOT_OPEN, PS_SLOT_DONE: PS_SLOT_DONE,
        PS_LEVELS: PS_LEVELS, PS_BOOSTERS: PS_BOOSTERS, PS_HIDDEN_BIT: PS_HIDDEN_BIT,
        PS_MAX_REVIVES: PS_MAX_REVIVES, PS_ADD_MOVES: PS_ADD_MOVES, PS_ADD_TIME: PS_ADD_TIME,
        PS_MAX_LIVES: PS_MAX_LIVES, PS_LIFE_SEC: PS_LIFE_SEC,
        psLevelCount: psLevelCount, psParseLevel: psParseLevel, psCloneState: psCloneState,
        psTier: psTier, psIsHidden: psIsHidden, psTopRun: psTopRun, psSlotFree: psSlotFree,
        psCanMove: psCanMove, psDoMove: psDoMove, psRevealTops: psRevealTops,
        psSlotSorted: psSlotSorted, psBoardCleared: psBoardCleared, psCoinsLeft: psCoinsLeft,
        psHasAnyMove: psHasAnyMove, psIsDead: psIsDead,
        psApplyMagnet: psApplyMagnet, psApplySwap: psApplySwap,
        psWinReward: psWinReward, psRevivePrice: psRevivePrice,
        psLayout: psLayout, psSlotPos: psSlotPos, psCoinPos: psCoinPos,
        PS_HUD_H: PS_HUD_H, PS_BOOST_H: PS_BOOST_H, PS_STEP_MIN: PS_STEP_MIN,

        PS2_KIND_OPEN: PS2_KIND_OPEN, PS2_KIND_LOCK: PS2_KIND_LOCK,
        PS2_KIND_BUY: PS2_KIND_BUY, PS2_KIND_RENT: PS2_KIND_RENT,
        PS2_BUY_GEMS: PS2_BUY_GEMS,
        PS2_RENT_SEC: PS2_RENT_SEC, PS2_RENT_GEMS: PS2_RENT_GEMS,
        PS2_BOUND_LOW: PS2_BOUND_LOW, PS2_BOUND_HIGH: PS2_BOUND_HIGH,
        ps2NewGame: ps2NewGame, ps2Drop: ps2Drop, ps2CanDrop: ps2CanDrop,
        ps2TutorialSeed: ps2TutorialSeed,
        ps2Move: ps2Move, PS_MAX_TIER: PS_MAX_TIER,
        ps2Merges: ps2Merges, ps2LevelUp: ps2LevelUp,
        ps2BuySlot: ps2BuySlot, ps2RentSlot: ps2RentSlot,
        ps2RentLeft: ps2RentLeft, ps2ExpireRent: ps2ExpireRent,
        ps2FullestSlot: ps2FullestSlot, ps2CoinsOnBoard: ps2CoinsOnBoard,
        ps2Save: ps2Save, ps2Load: ps2Load,
        psLayout2: psLayout2, psSlotPos2: psSlotPos2, psCoinPos2: psCoinPos2,
        ps2DropGeom: ps2DropGeom, PS2_DROP_AR: PS2_DROP_AR, PS2_DROP_CAP: PS2_DROP_CAP,
        ps2VisRows: ps2VisRows, ps2SlotShown: ps2SlotShown,
        PS2_STAGES: PS2_STAGES, PS2_STAGE_LOOP: PS2_STAGE_LOOP,
        ps2Stage: ps2Stage, ps2ApplyStage: ps2ApplyStage, ps2NextStage: ps2NextStage,
        ps2SlotOffer: ps2SlotOffer, ps2DealRange: ps2DealRange,
        ps2DealPool: ps2DealPool, ps2SpawnCount: ps2SpawnCount,
        ps2NextBuySlot: ps2NextBuySlot, ps2GoalTier: ps2GoalTier,
        ps2StageGoals: ps2StageGoals, ps2GoalTiers: ps2GoalTiers,
        ps2GoalFor: ps2GoalFor, ps2GoalsDone: ps2GoalsDone,
        PS2_GOAL_LOOKAHEAD: PS2_GOAL_LOOKAHEAD,
        ps2FeatureProgress: ps2FeatureProgress,
        PS2_RENT_LEVEL: PS2_RENT_LEVEL, PS2_STAGE_GEMS: PS2_STAGE_GEMS,
        PS2_REWARD_MUL: PS2_REWARD_MUL, PS2_FEATURE_STAGES: PS2_FEATURE_STAGES,
        PS2_GEM_MERGE: PS2_GEM_MERGE, PS2_GEM_NEW: PS2_GEM_NEW,
        PS2_GEM_TOP: PS2_GEM_TOP, PS2_AD_GEMS: PS2_AD_GEMS
    };
}
