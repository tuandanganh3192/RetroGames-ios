/**
 * RoyalMatchBoard.js — MÔ HÌNH bàn cờ. Không vẽ gì, không đụng `cc`.
 *
 * Tách hẳn khỏi lớp vẽ vì hai lý do, và cả hai đều đã trả giá ở game khác:
 *
 *  1. Chuỗi phản ứng của match-3 dài và có thứ tự bắt buộc (nổ -> sát thương
 *     hàng xóm -> rơi thẳng -> rơi chéo -> tái sinh -> quét lại). Trộn nó vào
 *     runAction/scheduleOnce là không ai lần lại được thứ tự khi có bug.
 *
 *  2. File này chạy được dưới node để mô phỏng cân bằng 200 màn mà không cần
 *     máy Android. Nên TUYỆT ĐỐI không gọi cc.log / cc.p / cc.color ở đây.
 *
 * CÁCH LỚP VẼ DÙNG
 * ----------------
 *   var b = new RMBoard(RMLevels.clone(37));
 *   var phases = b.swap(x1, y1, x2, y2);     // null = nước đi không hợp lệ
 *   // phases là MẢNG các "nhịp"; lớp vẽ chạy hoạt ảnh từng nhịp một rồi thôi.
 *   // Mô hình đã ở trạng thái CUỐI ngay sau khi swap() trả về — lớp vẽ chỉ
 *   // đang đuổi theo. Nếu người chơi chạm giữa chừng thì phải khoá đầu vào,
 *   // chứ không được hỏi lại mô hình vì mô hình đã đi trước rồi.
 *
 * Mỗi nhịp: { rm:[], dmg:[], add:[], mv:[], fx:[], got:{} }
 *   rm  ô bị xoá        {x,y,item}
 *   dmg ô bị hạ cấp     {x,y,item}      (thùng nứt thêm một nấc...)
 *   add ô mới xuất hiện {x,y,item,from} (from = y bắt đầu rơi, cho hoạt ảnh)
 *   mv  ô di chuyển     {fx,fy,tx,ty,item}
 *   fx  hiệu ứng        {t:'rocket'|'tnt'|'ball'|'prop'|'propHit', x,y,dir,r}
 *                       + của booster: {t:'arrow',y} | {t:'cannon',x}
 *   got vật đã thu      { GoalType: số lượng }
 *
 * TRỤC Y: y = 0 là hàng DƯỚI CÙNG. Xem đầu RoyalMatchDefs.js.
 */

/* global RM_T, RM_G, RM_PATTERN, RM_TNT_RADIUS, RM_TNT_COMBO_RADIUS,
          RM_COLOR_POTION, rmColorBoxOf */

var RMBoard = (function () {

    var _uid = 1;

    // ── Bảng tra vật cản ────────────────────────────────────────────────────
    /**
     * Mỗi vật cản khai bốn thứ:
     *   hp     số nhát chịu được
     *   near   TRUE nếu ăn một bộ ở ô KỀ BÊN là đã hạ được nó
     *   fall   TRUE nếu nó rơi theo trọng lực
     *   goal   GoalType nó cộng vào khi bị phá
     *
     * `near:false` nghĩa là chỉ vật phẩm đặc biệt mới phá được (tượng cú, két,
     * lợn đất). Đây là thứ tạo ra độ khó THẬT của những màn sau — nếu để tất cả
     * near:true thì màn 60 trở đi mất hết vị.
     */
    /**
     * `worth` = phá xong cộng bao nhiêu vào mục tiêu. KHÔNG phải lúc nào cũng 1.
     *
     * Số này không đoán mà đối chiếu ra: lấy dòng "Muc tieu" chia cho dòng
     * "So luong" của cả 200 màn trong bản dump gốc thì Tủ ra ĐÚNG 10.0 ở cả 39
     * màn, Bình thuốc ra ĐÚNG 4.0 ở cả 33 màn, còn Thùng/Bụi/Két/Cú/Thùng màu
     * ra đúng 1.0. Để tất cả bằng 1 thì 72 màn thành không thể thắng.
     *
     * Hòm thư là kiểu khác: hệ số rải từ 2.27 tới 6.67 nên nó không phải "phá
     * hòm" mà là "moi thư ra khỏi hòm" — mỗi hòm 10 lá, mỗi nhát rút một lá
     * (`perHit`). Màn 49 khớp chằn chặn: 4 hòm x 10 = mục tiêu 40.
     */
    var OB = {
        box:      { near: true,  fall: false, goal: RM_G.BOX },
        // Lọ sứ RƠI theo trọng lực. Không phải em đoán: màn 74 kín đặc 81 ô vật
        // cản, chỉ có đúng một quả TNT và không một viên màu nào. Nếu lọ đứng
        // yên thì nổ xong để lại lỗ giữa bàn, không gì lấp được, hết nước đi
        // ngay — màn không thể thắng. Cho lọ rơi thì bàn tụt xuống, viên màu
        // tràn từ trên vào, màn chơi được đúng như thiết kế.
        vase:     { near: true,  fall: true,  goal: RM_G.VASE, hp: 2 },
        egg:      { near: true,  fall: true,  goal: RM_G.EGG,  hp: 1 },
        owl:      { near: false, fall: false, goal: RM_G.OWL,  hp: 3 },
        mail:     { near: true,  fall: false, goal: RM_G.MAIL, hp: 10,
                    perHit: true, worth: 0 },
        coin:     { near: true,  fall: true,  goal: RM_G.COIN, hp: 1 },
        // Lợn đất phá được bằng bộ ở ô kề. Màn 161/162 xếp 66 con lợn kín bàn:
        // bắt phải dùng vật đặc biệt thì cả màn không nhúc nhích được.
        //
        // Lợn RƠI, cùng lý do với chim ở dưới và còn nặng hơn:
        //   - Màn 164 xếp 24 con lợn kín BA HÀNG TRÊN CÙNG. Đứng im thì chúng bịt
        //     kín lối rót viên của cả 8 cột: ăn hết 40 viên có sẵn là bàn rỗng
        //     trơn, mục tiêu dừng ở 0/24 lợn, 0/40 tủ, 0/24 mật.
        //   - Màn 179 khai lợn trong BỘ SINH PHỤ, tức lợn rơi ra từ chính máy rót.
        //     Lợn đứng im thì con nào rơi ra là nằm lì ở hàng trên cùng; chừng
        //     chín con là hàng đó kín và bàn chết hẳn (mô phỏng: 8/8 ván).
        // Cho lợn rơi thì nó trôi dần xuống vùng chơi được rồi bị bộ kề bên đập —
        // đúng cảm giác bản gốc, và hàng trên luôn thông.
        //
        // hp: MỘT nhát. Con số 3 cũ là tự nghĩ ra, và sai bản gốc cả hai mặt:
        //   - OBSTACLE-BEHAVIOUR.txt:131 — hàng `Piggy` bỏ TRỐNG ô "So-hit",
        //     tức lợn thường không có bộ đếm nhát; chạm là gọi thẳng Explode.
        //     Loại có đếm nhát là GiantPiggy (dòng 80: gọi Damage + HitRemain),
        //     một vật KHÁC, to hơn, ta chưa dựng.
        //   - ART-BY-ITEM.txt chỉ có hai sprite tĩnh Items-PiggyItem-piggy và
        //     ..._shadow, không có khung hỏng nào để đổi. Nên với hp>1 thì ô lợn
        //     đứng im y nguyên suốt ba nhát, và luật huy hiệu buộc phải dán số
        //     lên góc — đúng chỗ anh gạch trong ảnh IMG_0249.
        // Hạ về 1 là khớp bản gốc VÀ tự rụng huy hiệu (RMAssets._needsBadge:612
        // trả false khi hp<=1), không phải whitelist chữa cháy. Màn 161-196 vì
        // thế nhẹ đi ba lần — đó là mức của bản gốc; cân lại ô `m` để ở #424.
        piggy:    { near: true,  fall: true,  goal: RM_G.PIGGY, hp: 1 },
        // Chim RƠI. Bản gốc cho chim tự nhảy dọc hàng trên; ở đây chưa dựng
        // phần nhảy đó, mà để chim đứng im ở hàng trên cùng thì nó bịt kín lối
        // sinh viên mới của MỌI cột (màn 102: tám con chim chiếm trọn hàng
        // trên), bàn cạn dần rồi kẹt. Cho chim rơi là cách rẻ nhất giữ màn chơi
        // được — ghi rõ đây là điểm khác bản gốc.
        //
        // hp MỘT nhát, không phải hai. Bằng chứng cùng loại với vụ thùng màu ở
        // #424: `BirdItemModel.ctor(TiledId tiledId, int layer = 1)` — số lớp
        // mặc định là 1, và bảng TiledId chỉ có đúng một mã `35 Bird` (không có
        // Bird2/Bird3 như Box1-4 hay OwlStatue1-3), nên không màn nào nâng số
        // lớp lên được. ART-BY-ITEM cũng chỉ có một sprite `Bird`, không có
        // khung hỏng để đổi — hp 2 thì con chim đứng im y nguyên sau nhát đầu.
        bird:     { near: true,  fall: true,  goal: RM_G.BIRD, hp: 1 },
        // `stage` = số bát vỡ ở từng nhát (#500). Có bảng này thì mục tiêu cộng
        // dần theo nhát ở _hit, và _killAt KHÔNG cộng `worth` nữa — nếu không là
        // cộng hai lần. `worth: 10` vẫn phải giữ: _capGoals đọc nó để ra trần
        // mục tiêu của màn, và 10 = tổng của bảng.
        cupboard: { near: true,  fall: false, goal: RM_G.CUPBOARD, hp: 3, size: 2,
                    worth: 10, stage: RM_CUPBOARD_BOWLS },
        potion:   { near: true,  fall: false, goal: RM_G.POTION,   hp: 2, size: 2,
                    worth: 4 },
        bush:     { near: true,  fall: false, goal: RM_G.BUSH,     hp: 2, size: 2 },
        safe:     { near: false, fall: false, goal: RM_G.SAFE,     hp: 5, size: 2 },
        // hp thật lấy từ TiledId (Box1/2/3 = 1/2/3 ván). Số ở đây chỉ là mặc
        // định cho đường tạo khác; 200 màn hiện có toàn Box1 nên là 1.
        cbox:     { near: true,  fall: false, goal: RM_G.COLORBOX, hp: 1 },
        // Ô gỗ KHÔNG tự cộng mục tiêu (goal 0): mục tiêu đếm theo CÂY gỗ, cộng ở
        // _hit khi cây cuối cùng bị máy ăn hết. Xem khối dựng `beam` trong _load.
        log:      { near: true,  fall: false, goal: 0, hp: 1 },
        crusher:  { near: false, fall: false, goal: 0, hp: 99 }   // bệ máy, không phá được
    };

    // Góc trên-trái của vật 2x2 -> tên vật. Bốn ô của một vật đều trỏ về CÙNG
    // một object, nên chỉ ô TL mới sinh ra nó; ba ô kia bị bỏ qua khi nạp lưới.
    var TL2X2 = {};
    TL2X2[RM_T.CUPBOARD_TL] = 'cupboard';
    TL2X2[RM_T.POTION_TL]   = 'potion';
    TL2X2[RM_T.BUSH_TL]     = 'bush';
    TL2X2[RM_T.SAFE_TL]     = 'safe';

    // Ba ô còn lại của vật 2x2 — nhận ra để BỎ QUA lúc nạp.
    var PART2X2 = {};
    [RM_T.CUPBOARD_TR, RM_T.CUPBOARD_BL, RM_T.CUPBOARD_BR,
     RM_T.POTION_TR, RM_T.POTION_BL, RM_T.POTION_BR,
     RM_T.BUSH_TR, RM_T.BUSH_BL, RM_T.BUSH_BR,
     RM_T.SAFE_TR, RM_T.SAFE_BL, RM_T.SAFE_BR].forEach(function (t) { PART2X2[t] = 1; });

    /*
     * ══ Bình thuốc CÓ MÀU cũng là vật 2x2, và ba ô con phải bỏ qua ══
     *
     * Mỗi màu chiếm BỐN id liền nhau chứ không phải hai:
     *   xanh dương 61(TL) 62(TR) 71(BL) 72(BR), xanh lá 63/64/73/74,
     *   đỏ 65/66/75/76, vàng 67/68/77/78, hồng 69/70/79/80.
     * Tức TL là id LẺ trong 61-69; ba id còn lại của mỗi màu đều là ô con.
     *
     * Bản trước chỉ chặn 71-80 (câu `if (t > 70) return null` bên _fromTiled),
     * nên năm id TR 62/64/66/68/70 lại dựng THÊM một bình 2x2 nữa lệch sang
     * phải một cột. Bình ma đó đè mất nửa phải của bình thật rồi ăn luôn hai ô
     * của vật bên cạnh — đúng cái mảng vật dính liền nhau không hiểu là gì
     * trong ảnh anh gửi. Đo được ở 6 màn: 108, 116, 128, 135, 171, 198.
     */
    for (var _cp = 62; _cp <= 80; _cp++) {
        if (RM_COLOR_POTION[_cp] && (_cp > 70 || _cp % 2 === 0)) PART2X2[_cp] = 1;
    }

    function _mkColor(c) {
        return { id: _uid++, kind: 'color', color: c, sp: null, ob: null,
                 hp: 1, sw: 1, sh: 1, fall: true };
    }

    function _mkSpecial(sp, color) {
        return { id: _uid++, kind: 'special', color: color || 0, sp: sp, ob: null,
                 hp: 1, sw: 1, sh: 1, fall: true };
    }

    function _mkObstacle(name, color, size) {
        var d = OB[name];
        return { id: _uid++, kind: 'obstacle', color: color || 0, sp: null, ob: name,
                 hp: d.hp || 1, maxHp: d.hp || 1, sw: size || d.size || 1,
                 sh: size || d.size || 1, fall: !!d.fall };
    }

    /**
     * ══ MÀN KHAI DƯỚI BA MÀU LÀ MÀN KHÔNG BẤM ĐƯỢC ══
     *
     * Muốn ăn thì phải xếp được ba viên cùng màu, mà muốn xếp được thì phải có
     * ít nhất ba màu để tráo qua tráo lại. Bàn hai màu còn gượng được; bàn MỘT
     * màu thì mọi nước trao đều là trao hai viên giống hệt nhau — không có gì
     * thay đổi, bàn đứng im vĩnh viễn.
     *
     * Dữ liệu chuyển từ bản gốc có đúng chín màn khai dưới ba màu:
     *   40:[1,3] 60:[1,3] 70:[3,4] 80:[1,3] 120:[1,3]
     *   140:[2,3] 160:[3] 180:[3,1] 200:[3,2]
     * Màn 160 là màn tệ nhất: khai đúng một màu.
     *
     * Không rõ bản gốc hiểu trường `colors` này thế nào (rất có thể nó chỉ là
     * danh sách màu ƯU TIÊN chứ không phải toàn bộ màu được dùng), nhưng dù
     * hiểu kiểu gì thì kết quả trên máy vẫn phải là một bàn bấm được. Nên ở đây
     * bù cho đủ ba màu, ưu tiên giữ nguyên màu màn đã khai rồi mới lấy thêm.
     *
     * Đây là chỗ DUY NHẤT đọc level.colors, nên bù ở đây là mọi nhánh sau
     * (_rndColor, _safeColor, shuffle, _hint) đều thấy bảng màu đã đủ.
     */
    function _atLeast3Colors(src) {
        var out = (src || []).slice();
        var all = [1, 2, 3, 4, 5];
        for (var i = 0; i < all.length && out.length < 3; i++) {
            if (out.indexOf(all[i]) < 0) out.push(all[i]);
        }
        return out;
    }

    // ── Lớp ─────────────────────────────────────────────────────────────────
    function RMBoard(level) {
        this.lv = level;
        this.w = level.w;
        this.h = level.h;
        this.n = this.w * this.h;
        this.moves = level.moves;
        this.colors = _atLeast3Colors(level.colors);

        this.cells = new Array(this.n);
        this.blocked = new Array(this.n);
        this.grass = level.grass.slice();
        this.honey = level.honey.slice();
        this.curtain = level.curtain.slice();
        this.spawner = level.spawner.slice();

        this.goals = [];
        for (var g = 0; g < level.goals.length; g++) {
            this.goals.push({ type: level.goals[g].type,
                              need: level.goals[g].count, got: 0,
                              // Con số đọc thẳng từ bảng counts của file gốc —
                              // _capGoals miễn trần cho đúng những mục tiêu này.
                              fromData: !!level.goals[g].fromData });
        }

        /**
         * ══ BÌNH RÓT VIÊN CÓ TRỌNG SỐ, LẤY TỪ CreateRatio CỦA MÀN ══
         *
         * `_extra` là danh sách phẳng các id vật phụ (Set2/Set3) — chỗ nào chỉ
         * cần biết "màn này có sinh thêm những gì" thì đọc nó.
         *
         * `_pool` là thứ _spawnItem thật sự bốc: mỗi phần tử là một "vé", số vé
         * tỉ lệ với CreateRatio bản gốc khai cho từng bộ. `null` = viên MÀU.
         * Trước đây chỗ này rót cứng 94% viên màu + 6% vật phụ, bỏ hẳn trọng số
         * của màn — và đó là lý do màn 160 (một màu Red, bản gốc khai Set1=51 /
         * Set2=50 tức GẦN MỘT NỬA là đồng xu) tự ăn chính nó 162 nhịp trong một
         * nước đi. Đồng xu chen vào chính là cái van hãm chuỗi nổ.
         *
         * Chuẩn hoá về 100 vé cho khỏi phình mảng khi màn khai tỉ lệ to.
         */
        this._extra = [];                 // Set2/Set3: id được sinh thêm
        var sets = level.extraSets || [];
        var e, j;
        for (e = 0; e < sets.length; e++) {
            this._extra = this._extra.concat(sets[e].ids);
        }
        /**
         * ══ MỖI CỘT MỘT BÌNH RIÊNG (TargetColumns) ══
         *
         * Bản gốc khai cho mỗi bộ vật phụ một danh sách CỘT nó được rót vào
         * (`cols`, đã đổi về đếm từ 0 trong bộ chuyển đổi; rỗng = mọi cột).
         * Trước đây chỗ này trộn chung một bình cho cả bàn — vật cản rơi đều
         * khắp nơi, kể cả vào mấy cột lẽ ra là sân chơi MÀU thuần.
         *
         * Màn 66 là ví dụ chết người: lưới 9 cột, Vase khai cột 0-2 và Egg
         * khai cột 3-5, đúng bằng sáu cột vật cản trong sơ đồ gốc; ba cột 6-8
         * để trống cho người chơi xoay xở. Trộn chung thì 2/3 số viên rót vào
         * ba cột ấy cũng là vật cản, sân chơi lấp kín sau 4-7 nước, hasMove()
         * thành false mà shuffle() cũng chịu (dưới 4 viên màu tự do là nó trả
         * về false ngay). Bộ soi bắt được bàn CHẾT ĐỨNG ở cả màn 66 lẫn 70.
         */
        this._pools = [];
        var base = Math.max(1, level.baseRatio || 1);
        for (var cx = 0; cx < this.w; cx++) {
            var pool = [], act = [], total = base;
            for (e = 0; e < sets.length; e++) {
                var cols = sets[e].cols;
                if (cols && cols.length && cols.indexOf(cx) < 0) continue;
                act.push(sets[e]);
                total += sets[e].ratio;
            }
            for (e = 0; e < act.length; e++) {
                var tickets = Math.round(100 * act[e].ratio / total);
                for (j = 0; j < tickets; j++) {
                    pool.push(act[e].ids[j % act[e].ids.length]);
                }
            }
            // Phần còn lại của 100 vé là viên màu. Luôn chừa ít nhất một vé
            // màu: cột không rót được viên màu nào thì không ai ăn được gì.
            for (j = pool.length; j < 100; j++) pool.push(null);
            if (pool.indexOf(null) < 0) pool[0] = null;
            this._pools.push(pool);
        }

        this._load();
        this._capGoals();
        // Bàn cờ mở màn KHÔNG được có sẵn bộ ăn được: người chơi mở màn ra là
        // thấy một chuỗi nổ mình không làm gì cả, và mất luôn cảm giác nước đi
        // đầu tiên. Bản gốc rải lại cho tới khi sạch; ở đây cũng vậy.
        this._clearStartMatches();
    }

    RMBoard.prototype.idx = function (x, y) { return y * this.w + x; };
    RMBoard.prototype.inside = function (x, y) {
        return x >= 0 && y >= 0 && x < this.w && y < this.h;
    };
    RMBoard.prototype.at = function (x, y) {
        return this.inside(x, y) ? this.cells[y * this.w + x] : null;
    };
    RMBoard.prototype.open = function (x, y) {
        return this.inside(x, y) && !this.blocked[y * this.w + x];
    };

    /** Ô có rèm thì mọi thứ bên dưới bị khoá cứng: không rơi qua, không ăn được. */
    RMBoard.prototype.veiled = function (x, y) {
        return this.inside(x, y) && this.curtain[y * this.w + x] > 0;
    };

    RMBoard.prototype._rndColor = function () {
        return this.colors[Math.floor(Math.random() * this.colors.length)];
    };

    RMBoard.prototype._anyColorOnBoard = function () {
        for (var i = 0; i < this.n; i++) {
            var it = this.cells[i];
            if (it && it.kind === 'color') return true;
        }
        return false;
    };

    /**
     * Màu cho quả cầu quét: bốc trong những màu ĐANG CÓ trên bàn.
     *
     * Bốc bừa trong bảng màu của màn thì có lúc trúng màu đã sạch, và quả cầu —
     * thứ quý nhất trong game — nổ ra không phá được một ô nào. Bản gốc luôn
     * quét màu của viên nằm cạnh nó, tức luôn là màu có thật.
     */
    RMBoard.prototype._sweepColor = function () {
        var have = {}, list = [], i;
        for (i = 0; i < this.n; i++) {
            var it = this.cells[i];
            if (it && it.kind === 'color' && !have[it.color]) {
                have[it.color] = 1; list.push(it.color);
            }
        }
        return list.length ? list[Math.floor(Math.random() * list.length)] : this._rndColor();
    };

    RMBoard.prototype._load = function () {
        var it = this.lv.items, i, x, y, t;
        for (i = 0; i < this.n; i++) { this.cells[i] = null; this.blocked[i] = false; }

        for (y = 0; y < this.h; y++) {
            for (x = 0; x < this.w; x++) {
                i = this.idx(x, y);
                t = it[i];

                /**
                 * ══ Ô "Empty" CÓ LỚP PHỦ THÌ KHÔNG PHẢI LỖ THỦNG ══
                 *
                 * Bản gốc có HAI thứ khác nhau cùng mang số 13:
                 *   - TiledId 13 (Empty) trong mảng Items = ô KHÔNG có vật đặt
                 *     sẵn, nhưng ô VẪN TỒN TẠI, viên mới rơi vào bình thường;
                 *   - FillType 13 trong FTiledCell = ô KHÔNG TỒN TẠI (lỗ thủng
                 *     thật, xem DESIGN-DOC muc 7.1).
                 * File màn sinh ra cho repo này chỉ giữ được mảng Items nên bản
                 * trước coi mọi Empty là lỗ — và thế là chôn luôn cỏ nằm dưới.
                 *
                 * Hậu quả đo được: màn 8 mục tiêu "Cỏ x25" mà chỉ 18 ô cỏ nằm
                 * ngoài hàng Empty y=3, màn 14 mục tiêu "Cỏ x24" mà chỉ 8 ô với
                 * tới được. HAI MÀN NÀY KHÔNG THỂ THẮNG — chơi hết nước, mua
                 * thêm nước, vẫn đứng ở 7 cỏ. Chính là câu hỏi "làm sao qua màn".
                 *
                 * Luật vá: bản gốc không bao giờ đặt cỏ/mật/rèm lên một ô không
                 * tồn tại (không có ô thì lấy gì đỡ lớp phủ). Nên ô Empty MÀ CÓ
                 * lớp phủ chắc chắn là ô thật, chỉ trống vật thôi. Ô Empty trơn
                 * thì vẫn giữ nguyên là lỗ, không đụng tới hình dạng bàn của các
                 * màn khoét lỗ (7, 19, 26, 43, 49, 185...).
                 */
                if (t === RM_T.EMPTY) {
                    if (!this.grass[i] && !this.honey[i] && !this.curtain[i]) {
                        this.blocked[i] = true;
                    }
                    continue;
                }
                if (PART2X2[t]) continue;                   // ô con của vật 2x2
                if (t === RM_T.FILL) { this.cells[i] = _mkColor(this._rndColor()); continue; }
                if (t === RM_T.NONE || t === RM_T.SET1) {
                    this.cells[i] = _mkColor(this._rndColor()); continue;
                }
                if (t === RM_T.SET2 || t === RM_T.SET3) {
                    // Bộ sinh phụ: hầu hết màn là đồng xu (id 60). Không có bộ
                    // phụ nào khai báo thì rơi về màu thường cho khỏi thủng ô.
                    var pick = this._extra.length
                        ? this._extra[Math.floor(Math.random() * this._extra.length)]
                        : 0;
                    this.cells[i] = this._fromTiled(pick, x, y) || _mkColor(this._rndColor());
                    continue;
                }
                var made = this._fromTiled(t, x, y);
                if (made) this._place(made, x, y);
            }
        }
        // Ô còn trống sau khi nạp (ví dụ ô con 2x2 mà ô TL nằm ngoài lưới) phải
        // có gì đó, không thì lưới thủng lỗ vĩnh viễn.
        for (i = 0; i < this.n; i++) {
            if (!this.blocked[i] && !this.cells[i]) this.cells[i] = _mkColor(this._rndColor());
        }

        /*
         * Bệ máy cưa phải QUAY về phía thanh gỗ nó ăn.
         *
         * _fromTiled() chỉ nhìn thấy đúng một id tile nên không thể tự biết:
         * tile 49 ở màn 143 lúc thì đứng đầu trái, lúc đứng đầu phải, so le từng
         * hàng. Chỉ ở đây — khi cả lưới đã dựng xong — mới dò được ô gỗ kề bên.
         *
         * `dir` là hướng TỪ BỆ NHÌN RA GỖ, ngược với dir của thân gỗ (thân gỗ
         * chỉ NGƯỢC về bệ của nó). Bệ mồ côi không có gỗ nào kề thì để 'r'.
         */
        var NB = [[1, 0, 'r'], [-1, 0, 'l'], [0, 1, 'u'], [0, -1, 'd']];
        var STEP = { r: [1, 0], l: [-1, 0], u: [0, 1], d: [0, -1] };
        /** Trục của một hướng: gỗ nằm ngang (h) hay gỗ dựng đứng (v). */
        var AX = function (dd) { return (dd === 'l' || dd === 'r') ? 'h' : 'v'; };
        var saws = [];
        for (y = 0; y < this.h; y++) {
            for (x = 0; x < this.w; x++) {
                var cr = this.at(x, y);
                if (!cr || cr.ob !== 'crusher' || cr.dir) continue;

                /*
                 * QUAY THEO ĐÚNG TRỤC CỦA THÂN GỖ, không phải theo ô gỗ NÀO
                 * DÒ THẤY TRƯỚC.
                 *
                 * Vòng dò cũ lấy ngay ô gỗ đầu tiên theo thứ tự r,l,u,d. Ở màn
                 * xếp bậc thang (154, 166) bệ máy có gỗ kề CẢ hai trục, nên nó
                 * chọn trục ngang trong khi thân gỗ dựng đứng. Hậu quả đúng như
                 * anh thấy trong ảnh:
                 *   - máy ăn ngang qua những thanh gỗ vẽ dọc, xem không hiểu gì;
                 *   - hai bệ đối diện cùng nhận MỘT hàng gỗ, ô gỗ chỉ trỏ về bệ
                 *     dò sau, nên bệ kia ăn vào cây đã mất -> lệch ô;
                 *   - và nặng nhất: 12 ô gỗ ở mỗi màn không thuộc bệ nào, hiện
                 *     ra thành một TẤM CAM lơ lửng góc bàn, không cách nào phá.
                 *
                 * Chọn theo trục thì hai màn đó khớp chằn chặn: 154 ra bốn cột
                 * 7+6+5+4 = 22 = đúng số ô gỗ trên bàn, 166 ra chín cột
                 * 5+5+5+4+4+3+3+2+2 = 33 = đúng số ô gỗ. Không sót ô nào, không
                 * bệ nào tranh gỗ với bệ nào — nên đây chính là bố cục bản gốc,
                 * cưa bậc thang, mỗi bệ một cột gỗ.
                 *
                 * `dir` là hướng TỪ BỆ NHÌN RA GỖ. Bệ mồ côi thì để 'r'.
                 */
                var d, lg;
                for (d = 0; d < NB.length && !cr.dir; d++) {
                    lg = this.at(x + NB[d][0], y + NB[d][1]);
                    if (lg && lg.ob === 'log' && lg.dir &&
                        AX(lg.dir) === AX(NB[d][2])) cr.dir = NB[d][2];
                }
                // Gỗ không khai trục (màn cũ, hoặc gỗ sinh thêm): giữ y nếp cũ.
                for (d = 0; d < NB.length && !cr.dir; d++) {
                    lg = this.at(x + NB[d][0], y + NB[d][1]);
                    if (lg && lg.ob === 'log') cr.dir = NB[d][2];
                }
                if (!cr.dir) cr.dir = 'r';

                cr.beam = [];
                saws.push(cr);
            }
        }

        /*
         * MỘT MỤC TIÊU = MỘT CÂY GỖ, KHÔNG PHẢI MỘT Ô GỖ, VÀ MỖI BỆ MỘT CÂY.
         *
         * Màn 141 có 40 ô gỗ nhưng mục tiêu ghi đúng 5 — bằng số bệ máy. Trước
         * đây mỗi ô gỗ vỡ cộng 1, nên phá 5 ô trên tổng 40 là màn tự thắng, còn
         * 35 ô gỗ nằm chình ình trên bàn. Đó chính là kiểu "không hiểu chơi kiểu
         * gì" anh gặp. Nên gom ô gỗ thành CÂY (`beam`), xếp từ GẦN bệ ra XA, cả
         * cây ăn xong mới cộng một mục tiêu.
         *
         * Còn chia gỗ cho bệ nào thì lấy LUẬT GẦN NHẤT: mỗi ô gỗ về cái bệ gần
         * nó nhất trong số những bệ nhìn thấy nó. Không phải luật tự nghĩ —
         * chính con số mục tiêu gốc (RM_G.CRUSHER, type 26) chỉ ra:
         *
         *      màn 141 -> 5 bệ, mục tiêu 5      màn 154 -> 4 bệ, mục tiêu 4
         *      màn 142 -> 4 bệ, mục tiêu 4      màn 166 -> 9 bệ, mục tiêu 9
         *      màn 143 -> 4 bệ, mục tiêu 4      màn 153 -> 6 bệ, mục tiêu 6
         *
         * Bệ nào cũng phải có đúng một cây của mình. Màn 153 xếp SÁU bệ kẹp hai
         * đầu ba hàng gỗ (mỗi hàng 6 ô); vòng dò cũ để bệ trái ăn cả 6 ô, ba bệ
         * phải ngồi không — chạm vào không thấy gì xảy ra, và mục tiêu chỉ còn
         * đếm được 3 trên 6. Chia theo bệ gần nhất thì mỗi hàng tách 3+3, ra
         * đúng sáu cây như bản gốc ghi.
         */
        var claim = {};                     // ô gỗ -> {cr, xa} bệ gần nhất
        for (var mi = 0; mi < saws.length; mi++) {
            var m = saws[mi], stp = STEP[m.dir];
            var bx = m.ax + stp[0], by = m.ay + stp[1], far = 1;
            var cell = this.at(bx, by);
            while (cell && cell.ob === 'log') {
                var ix = this.idx(bx, by);
                if (!claim[ix] || far < claim[ix].xa) claim[ix] = { cr: m, xa: far };
                bx += stp[0]; by += stp[1]; far++;
                cell = this.at(bx, by);
            }
        }
        // Xếp theo khoảng cách tăng dần để mỗi cây tự nằm đúng thứ tự gần -> xa.
        var order = Object.keys(claim).sort(function (p, q) {
            return claim[p].xa - claim[q].xa;
        });
        for (var oi = 0; oi < order.length; oi++) {
            var c = claim[order[oi]], it2 = this.cells[order[oi]];
            it2.mach = c.cr;
            c.cr.beam.push(it2);
        }
    };

    /** Đặt một vật (kể cả 2x2) vào lưới; mọi ô nó chiếm đều trỏ về CÙNG object. */
    RMBoard.prototype._place = function (item, x, y) {
        // Vật 2x2 trong file màn được đánh dấu ở góc TRÊN-TRÁI, còn mô hình
        // neo theo góc DƯỚI-TRÁI (cho khớp trục y đi lên). Nên trừ đi 1 hàng.
        var ax = x, ay = y - (item.sh - 1);
        item.ax = ax; item.ay = ay;
        for (var dy = 0; dy < item.sh; dy++) {
            for (var dx = 0; dx < item.sw; dx++) {
                if (this.inside(ax + dx, ay + dy)) {
                    this.cells[this.idx(ax + dx, ay + dy)] = item;
                }
            }
        }
    };

    RMBoard.prototype._fromTiled = function (t, x, y) {
        if (!t) return null;
        if (t >= RM_T.BLUE && t <= RM_T.PINK) return _mkColor(t);
        if (t === RM_T.PROPELLER) return _mkSpecial('prop');
        if (t === RM_T.ROCKET_V) return _mkSpecial('rv');
        if (t === RM_T.ROCKET_H) return _mkSpecial('rh');
        if (t === RM_T.TNT) return _mkSpecial('tnt');
        if (t === RM_T.LIGHTBALL) return _mkSpecial('ball');

        if (t >= RM_T.BOX1 && t <= RM_T.BOX4) {
            var b = _mkObstacle('box');
            b.hp = b.maxHp = t - RM_T.BOX1 + 1;   // Box1..Box4 = 1..4 nhát
            return b;
        }
        if (t === RM_T.VASE) return _mkObstacle('vase');
        if (t === RM_T.EGG) return _mkObstacle('egg');
        if (t >= RM_T.OWL1 && t <= RM_T.OWL3) {
            var o = _mkObstacle('owl');
            o.hp = o.maxHp = t - RM_T.OWL1 + 1;
            return o;
        }
        if (t === RM_T.MAILBOX) return _mkObstacle('mail');
        if (t === RM_T.COIN) return _mkObstacle('coin');
        if (t === RM_T.PIGGY) return _mkObstacle('piggy');
        if (t === RM_T.BIRD) return _mkObstacle('bird');
        if (t === RM_T.LOG_BASE) return _mkObstacle('crusher');
        if (t >= RM_T.LOG_LEFT && t <= RM_T.LOG_RIGHT) {
            var lg = _mkObstacle('log');
            lg.dir = ['l', 'u', 'd', 'r'][t - RM_T.LOG_LEFT];
            return lg;
        }
        if (TL2X2[t]) return _mkObstacle(TL2X2[t]);
        if (RM_COLOR_POTION[t]) {
            // Bình thuốc CÓ MÀU: chỉ bộ ĐÚNG MÀU ở ô kề mới hạ được. Vật 2x2,
            // chỉ ô TL mới dựng — TL là id LẺ trong 61-69 (xem chú thích dài ở
            // chỗ PART2X2 phía trên). Ba ô con đã bị loại từ vòng nạp rồi,
            // câu dưới chỉ là chốt chặn cho đường gọi khác (bộ sinh SET2/SET3).
            if (t > 70 || t % 2 === 0) return null;
            var p = _mkObstacle('potion', RM_COLOR_POTION[t]);
            p.needColor = RM_COLOR_POTION[t];
            return p;
        }
        var cb = rmColorBoxOf(t);
        if (cb) {
            var c = _mkObstacle('cbox', cb.color);
            c.hp = cb.layers;
            c.maxHp = cb.layers;
            c.needColor = cb.color;
            return c;
        }
        if (t === RM_T.MATCH1 || t === RM_T.MATCH2) return _mkColor(this._rndColor());
        return null;
    };

    /**
     * Hạ mục tiêu xuống đúng SỨC CHỨA của bàn cờ.
     *
     * Vài màn gốc đặt mục tiêu cao hơn số vật thật sự có, vì bản gốc còn cơ chế
     * mà bản dựng lại này chưa có (chim bay đẻ thêm, trứng rơi từ bộ sinh phụ...).
     * Ví dụ màn 70 đòi 500 quả trứng mà trên lưới không có quả nào.
     *
     * Để nguyên thì màn đó KHÔNG BAO GIỜ thắng được — người chơi đánh hết nước
     * rồi thua, không hiểu vì sao. Nên ở đây tính sức chứa thật rồi hạ xuống.
     * Bố cục lưới, loại mục tiêu, số nước đi vẫn nguyên bản; chỉ con số bị siết.
     */
    RMBoard.prototype._capGoals = function () {
        var cap = {}, i, it, seen = {};
        for (i = 0; i < this.n; i++) {
            it = this.cells[i];
            if (it && it.kind === 'obstacle' && !seen[it.id]) {
                seen[it.id] = 1;
                var d = OB[it.ob];
                var w = d.perHit ? it.maxHp : (d.worth === undefined ? 1 : d.worth);
                cap[d.goal] = (cap[d.goal] || 0) + w;
                // Mục tiêu gỗ đếm theo CÂY: mỗi bệ có gỗ kề là một cây. Vòng lặp
                // này không cộng được qua d.goal vì ô gỗ để goal 0 (xem OB.log),
                // còn bệ thì bất tử nên cũng goal 0.
                if (it.ob === 'crusher' && it.beam && it.beam.length) {
                    cap[RM_G.CRUSHER] = (cap[RM_G.CRUSHER] || 0) + 1;
                }
            }
            // Đếm Ô, không đếm lớp — xem chú thích ở _hit.
            //
            // Chỉ đếm Ô MỞ: _hit() bỏ qua ngay ô bị chặn (`if (!this.open(x,y))
            // return false`), nên cỏ nằm trên ô chặn là cỏ KHÔNG BAO GIỜ nhổ
            // được. Đếm cả nó vào sức chứa là tự đặt lại đúng cái mục tiêu bất
            // khả thi mà hàm này sinh ra để chặn.
            if (this.blocked[i]) continue;
            if (this.grass[i]) cap[RM_G.GRASS] = (cap[RM_G.GRASS] || 0) + 1;
            if (this.honey[i]) cap[RM_G.HONEY] = (cap[RM_G.HONEY] || 0) + 1;
        }
        // Vật nằm trong bộ sinh phụ thì còn rơi thêm trong lúc chơi; cho thêm một
        // khoản vừa phải thay vì chặn cứng theo bàn mở màn.
        var extraGoals = {};
        for (i = 0; i < this._extra.length; i++) {
            var made = this._fromTiled(this._extra[i]);
            if (made && made.kind === 'obstacle') extraGoals[OB[made.ob].goal] = 1;
        }
        // Những loại mục tiêu mà hàm trên ĐẾM ĐƯỢC. Chỉ loại nào nằm trong đây
        // mới dám hạ về 0, không thì một lỗi giải mã sẽ âm thầm xoá mục tiêu.
        var measurable = {};
        measurable[RM_G.GRASS] = 1;
        measurable[RM_G.HONEY] = 1;
        for (var name in OB) if (OB[name].goal) measurable[OB[name].goal] = 1;
        measurable[RM_G.CRUSHER] = 1;   // đếm qua bệ máy, không qua OB[].goal

        for (i = 0; i < this.goals.length; i++) {
            var g = this.goals[i];
            var c = cap[g.type] || 0;
            /**
             * ══ VẬT RƠI TỪ TRÊN THÌ KHÔNG CÓ TRẦN ══
             *
             * Trần này đo SỨC CHỨA CỦA BÀN MỞ MÀN. Thứ nằm trong bộ rơi thì
             * nguồn cung là vô hạn — rót mãi trong lúc chơi — nên bàn mở màn
             * không nói lên gì về nó, và siết theo bàn là siết bừa.
             *
             * Trước đây chỗ này cộng thêm 25 cho có, và con số 25 ấy đúng là
             * thứ đã cắt mục tiêu màn 180 từ 43 xuống 25: bàn mở màn không có
             * đồng xu nào (0 + 25 = 25), trong khi file gốc ghi rõ 43 ở bảng
             * counts. Giờ RoyalMatchDefs.js đọc được con số thật từ dữ liệu
             * (xem _spawnCountFor) nên chỗ nào đọc được thì bỏ trần hẳn.
             *
             * NHƯNG chỉ bỏ trần cho mục tiêu ĐỌC ĐƯỢC SỐ (fromData). Màn 70
             * khai thẳng "500 quả trứng" trong 20 nước gốc — con số đó không
             * lấy từ bảng counts, và bản dựng lại thiếu cơ chế đẻ trứng của
             * bản gốc nên 500 là bất khả thi. Bỏ trần cho cả nó thì màn 70
             * quay lại chỗ hỏng cũ (cần ~168 nước, chỉ có 112). Loại này vẫn
             * giữ khoản +25 như trước.
             */
            if (extraGoals[g.type]) {
                if (g.fromData) continue;
                c += 25;
            }
            if (c > 0) {
                if (g.need > c) g.need = c;
            } else if (measurable[g.type]) {
                // Không có gì để thu — bản gốc ghi "Grass x0" nghĩa là "thu hết
                // cỏ đang có", mà màn này không có cỏ nào. Coi như xong luôn.
                g.need = 0;
            }
        }
    };

    /**
     * Đổi màu lung tung cho tới khi không còn bộ ăn được nào lúc mở màn.
     *
     * ══ MÀN MỘT MÀU THÌ ĐỔI MÀU KHÔNG CỨU ĐƯỢC ══
     *
     * Màn 160 khai đúng MỘT màu (`c:[3]`). Sáu mươi vòng đổi màu ở đây đều bốc
     * lại chính màu 3, nên bàn mở ra là một dấu cộng 19 ô cùng màu — một bộ ăn
     * được nằm chềnh ềnh mà không ai ăn: _settle chỉ chạy sau nước đi, còn lúc
     * dựng bàn thì không có ai gọi. Người chơi vào màn thấy ba viên xếp hàng
     * đứng im, đúng câu "ăn xong hình rơi xuống thành bộ ba mà không ăn tiếp".
     * (tools/rm_cascade_audit.js bắt được ở cả 5/5 hạt của màn 160.)
     *
     * Bản gốc không gặp cảnh này vì ô Set1 của nó bốc theo CreateRatio: màn 160
     * khai Set1=51 / Set2=50, tức GẦN MỘT NỬA ô là đồng xu, và đồng xu chen vào
     * giữa chính là thứ cắt đứt hàng. _spawnItem đã đi đúng đường đó rồi
     * (dòng ~1600: hết màu an toàn thì rót vật phụ) — chỗ này chỉ còn thiếu
     * đúng cái van ấy lúc dựng bàn.
     *
     * Nên: đổi màu không phá được bộ thì THAY viên giữa bằng một vật phụ của
     * màn. Vật phụ không ăn được nên hàng đứt ngay, và tỉ lệ vẫn là dữ liệu
     * của màn chứ không phải con số tự nghĩ.
     */
    RMBoard.prototype._clearStartMatches = function () {
        for (var pass = 0; pass < 60; pass++) {
            var m = this.findMatches();
            if (!m.length) return;
            // Từ vòng thứ tám trở đi coi như đổi màu bó tay (bàn ít màu quá).
            var swapIn = pass >= 8 && this._extra.length > 0;
            for (var i = 0; i < m.length; i++) {
                var g = m[i].cells;
                var c = g[Math.floor(g.length / 2)];
                var k = this.idx(c.x, c.y);
                var it = this.cells[k];
                if (!it || it.kind !== 'color') continue;
                if (swapIn) {
                    var made = this._fromTiled(
                        this._extra[Math.floor(Math.random() * this._extra.length)], c.x, c.y);
                    // _fromTiled trả null cho id lạ; giữ nguyên viên cũ còn hơn
                    // chọc thủng một lỗ giữa bàn.
                    if (made && made.kind !== 'color') { this.cells[k] = made; continue; }
                }
                it.color = this._rndColor();
            }
        }
    };

    // ── Tìm bộ ăn được ──────────────────────────────────────────────────────
    /**
     * Trả về danh sách nhóm: { cells:[{x,y}], color, pattern, hRun, vRun }
     *
     * Đi ĐÚNG đường của bản gốc: tìm mọi bộ BA trước, gộp các bộ ba dính nhau
     * thành nhóm, RỒI mới phân loại hình. Quét thẳng hình 4/5 là sai khi một
     * viên thuộc nhiều bộ ba (chữ T, chữ thập) — đó là ghi chú trong DESIGN-DOC
     * §4.2 và nó đúng.
     */
    RMBoard.prototype.findMatches = function () {
        var runs = [], x, y, i;

        var matchable = function (self, xx, yy) {
            var it = self.at(xx, yy);
            if (!it || it.kind !== 'color') return 0;
            if (self.veiled(xx, yy)) return 0;   // dưới rèm thì không tính
            return it.color;
        };

        for (y = 0; y < this.h; y++) {
            x = 0;
            while (x < this.w) {
                var c = matchable(this, x, y);
                if (!c) { x++; continue; }
                var e = x;
                while (e + 1 < this.w && matchable(this, e + 1, y) === c) e++;
                if (e - x + 1 >= 3) {
                    var hr = { dir: 'h', color: c, cells: [] };
                    for (i = x; i <= e; i++) hr.cells.push({ x: i, y: y });
                    runs.push(hr);
                }
                x = e + 1;
            }
        }
        for (x = 0; x < this.w; x++) {
            y = 0;
            while (y < this.h) {
                var cv = matchable(this, x, y);
                if (!cv) { y++; continue; }
                var ev = y;
                while (ev + 1 < this.h && matchable(this, x, ev + 1) === cv) ev++;
                if (ev - y + 1 >= 3) {
                    var vr = { dir: 'v', color: cv, cells: [] };
                    for (i = y; i <= ev; i++) vr.cells.push({ x: x, y: i });
                    runs.push(vr);
                }
                y = ev + 1;
            }
        }

        // Hình VUÔNG 2x2 cũng là một bộ ăn được, và nó là nét riêng của Royal
        // Match: bốn viên xếp vuông ra Cánh quạt. Nó KHÔNG chứa dải 3 nào cả nên
        // hai vòng quét ở trên bỏ sót hoàn toàn — phải quét riêng, không thì
        // người chơi kéo ra hình vuông mà bàn cờ đứng im.
        for (y = 0; y + 1 < this.h; y++) {
            for (x = 0; x + 1 < this.w; x++) {
                var q = matchable(this, x, y);
                if (!q) continue;
                if (matchable(this, x + 1, y) !== q) continue;
                if (matchable(this, x, y + 1) !== q) continue;
                if (matchable(this, x + 1, y + 1) !== q) continue;
                runs.push({ dir: 's', color: q, cells: [
                    { x: x, y: y }, { x: x + 1, y: y },
                    { x: x, y: y + 1 }, { x: x + 1, y: y + 1 }
                ] });
            }
        }
        if (!runs.length) return [];

        // Gộp các dải giao nhau thành nhóm (union theo ô chung).
        var groups = [];
        var used = new Array(runs.length);
        for (i = 0; i < runs.length; i++) {
            if (used[i]) continue;
            var grp = [i];
            used[i] = 1;
            var grew = true;
            while (grew) {
                grew = false;
                for (var j = 0; j < runs.length; j++) {
                    if (used[j]) continue;
                    for (var k = 0; k < grp.length; k++) {
                        if (_runsTouch(runs[grp[k]], runs[j])) {
                            grp.push(j); used[j] = 1; grew = true; break;
                        }
                    }
                }
            }
            groups.push(grp);
        }

        var out = [];
        for (i = 0; i < groups.length; i++) {
            var g = groups[i], seen = {}, cells = [], hRun = 0, vRun = 0, color = 0;
            for (var a = 0; a < g.length; a++) {
                var r = runs[g[a]];
                color = r.color;
                if (r.dir === 'h') hRun = Math.max(hRun, r.cells.length);
                else if (r.dir === 'v') vRun = Math.max(vRun, r.cells.length);
                for (var b = 0; b < r.cells.length; b++) {
                    var key = r.cells[b].x + ',' + r.cells[b].y;
                    if (!seen[key]) { seen[key] = 1; cells.push(r.cells[b]); }
                }
            }
            out.push({ cells: cells, color: color, hRun: hRun, vRun: vRun,
                       pattern: _classify(g, runs, hRun, vRun) });
        }
        return out;
    };

    function _runsTouch(a, b) {
        for (var i = 0; i < a.cells.length; i++) {
            for (var j = 0; j < b.cells.length; j++) {
                if (a.cells[i].x === b.cells[j].x && a.cells[i].y === b.cells[j].y) return true;
            }
        }
        return false;
    }

    /**
     * Phân loại hình -> RM_PATTERN. Thứ tự xét là thứ tự MẠNH DẦN xuống dưới,
     * đừng đảo:
     *   5 thẳng hàng  -> Lightball   (mạnh nhất, chặn trước)
     *   vuông 2x2     -> Cánh quạt   (nét riêng của Royal Match)
     *   chữ T / chữ L -> TNT
     *   4 thẳng hàng  -> Hoả tiễn
     *
     * Vuông phải xét TRƯỚC chữ T/L vì một cụm 5 viên hình chữ P vừa chứa dải 3
     * vừa chứa hình vuông; bản gốc cho ra cánh quạt.
     */
    function _classify(gidx, runs, hRun, vRun) {
        if (hRun >= 5 || vRun >= 5) return RM_PATTERN.LIGHTBALL;
        for (var s = 0; s < gidx.length; s++) {
            if (runs[gidx[s]].dir === 's') return RM_PATTERN.PROPELLER;
        }
        if (hRun >= 3 && vRun >= 3) {
            var hr = null, vr = null, i;
            for (i = 0; i < gidx.length; i++) {
                var r = runs[gidx[i]];
                if (r.dir === 'h' && (!hr || r.cells.length > hr.cells.length)) hr = r;
                if (r.dir === 'v' && (!vr || r.cells.length > vr.cells.length)) vr = r;
            }
            if (hr && vr) {
                var cx = null, cy = null;
                for (i = 0; i < hr.cells.length; i++) {
                    for (var j = 0; j < vr.cells.length; j++) {
                        if (hr.cells[i].x === vr.cells[j].x && hr.cells[i].y === vr.cells[j].y) {
                            cx = hr.cells[i].x; cy = hr.cells[i].y;
                        }
                    }
                }
                if (cx !== null) {
                    var midH = cx > hr.cells[0].x && cx < hr.cells[hr.cells.length - 1].x;
                    var midV = cy > vr.cells[0].y && cy < vr.cells[vr.cells.length - 1].y;
                    // Giao ở giữa CẢ HAI dải = chữ thập; giao ở giữa một dải =
                    // chữ T; giao ở đầu cả hai = chữ L. Cả ba đều ra TNT.
                    if (midH || midV) return RM_PATTERN.TNT_T;
                    return RM_PATTERN.TNT_L;
                }
            }
            return RM_PATTERN.TNT_L;
        }
        // Hoả tiễn bay VUÔNG GÓC với dải vừa ăn — xem chú thích RM_PATTERN bên
        // RoyalMatchDefs.js. Dải NGANG 4 viên ra hoả tiễn DỌC, và ngược lại.
        if (hRun === 4) return RM_PATTERN.ROCKET_V;
        if (vRun === 4) return RM_PATTERN.ROCKET_H;
        return RM_PATTERN.SIMPLE;
    }

    // ── Nước đi ─────────────────────────────────────────────────────────────
    RMBoard.prototype.swappable = function (x, y) {
        var it = this.at(x, y);
        if (!it) return false;
        if (this.veiled(x, y)) return false;
        if (this.honey[this.idx(x, y)]) return false;   // dính mật thì không kéo được
        return it.kind === 'color' || it.kind === 'special';
    };

    /**
     * Thử đổi chỗ hai ô KỀ NHAU.
     *
     * Trả null nếu nước đi vô nghĩa (đã tự đổi lại). Trả mảng nhịp nếu ăn được.
     * Trừ nước đi ở ĐÂY chứ không ở lớp vẽ: lớp vẽ có thể bị huỷ giữa chừng
     * (thoát màn) và lúc đó số nước phải là số ĐÃ tiêu, không phải số đang hiện.
     */
    RMBoard.prototype.swap = function (x1, y1, x2, y2) {
        if (Math.abs(x1 - x2) + Math.abs(y1 - y2) !== 1) return null;
        if (!this.swappable(x1, y1) || !this.swappable(x2, y2)) return null;

        var i1 = this.idx(x1, y1), i2 = this.idx(x2, y2);
        var a = this.cells[i1], b = this.cells[i2];
        this.cells[i1] = b; this.cells[i2] = a;

        var phases = [];

        // Hai vật đặc biệt đổi cho nhau -> đi thẳng sang combo, không cần match.
        if (a.kind === 'special' && b.kind === 'special') {
            this.moves--;
            var ph = this._newPhase();
            this._combo(a, b, x2, y2, ph);
            phases.push(ph);
            this._settle(phases);
            return phases;
        }

        // Một bên là Lightball, bên kia là viên màu -> quét sạch màu đó.
        if (a.sp === 'ball' || b.sp === 'ball') {
            var ball = (a.sp === 'ball') ? a : b;
            var other = (ball === a) ? b : a;
            if (other.kind === 'color') {
                this.moves--;
                var p2 = this._newPhase();
                // Gỡ quả cầu khỏi lưới TRƯỚC khi quét, đúng như _fire. Để nó nằm đó thì
                // _splash của chính viên vừa đổi chỗ (luôn kề quả cầu, cùng màu bị quét)
                // đánh trúng nó -> _fire('ball') quét thêm MỘT MÀU NGẪU NHIÊN nữa: đổi
                // chỗ quả cầu luôn sạch hai màu (200/200 lần, audit/rocket_fall/p4_extra.js).
                this._killAt(ball, p2);
                p2.fx.push({ t: 'ball', x: (ball === a) ? x2 : x1, y: (ball === a) ? y2 : y1 });
                this._ballSweep(other.color, null, p2);
                phases.push(p2);
                this._settle(phases);
                return phases;
            }
        }

        var m = this.findMatches();
        if (!m.length) {
            this.cells[i1] = a; this.cells[i2] = b;    // đổi lại, KHÔNG trừ nước
            return null;
        }

        this.moves--;
        // Vật phẩm đặc biệt sinh ra tại ô người chơi vừa CHẠM (bản gốc:
        // SelectItemCreationCell). Nên nhớ ô đích để nhóm nào chứa nó thì sinh
        // ở đó, chứ không phải giữa nhóm.
        this._preferred = { x: x2, y: y2 };
        this._resolve(m, phases);
        this._preferred = null;
        this._settle(phases);
        return phases;
    };

    /**
     * Kích hoạt một vật đặc biệt bằng cách CHẠM thẳng vào nó.
     *
     * ══ QUÉT MỘT LẦN, KHÔNG PHẢI HAI ══
     *
     * Bản trước gọi _ballSweep() ở đây rồi lại gọi _fire(), mà _fire() với
     * sp === 'ball' TỰ nó đã _ballSweep (xem nhánh cuối của _fire). Kết quả là
     * chạm quả cầu quét sạch HAI màu ngẫu nhiên chứ không phải một — sức mạnh
     * gấp đôi so với đổi chỗ quả cầu, và số liệu cân bằng màn thành vô nghĩa.
     * Giờ để _fire lo trọn.
     *
     * ══ CHẠM NỔ LÀ MỘT NƯỚC ĐI ══
     *
     * Cùng logic với swap(): trừ nước ở MÔ HÌNH, không ở lớp vẽ, vì lớp vẽ có
     * thể bị huỷ giữa chuỗi hoạt ảnh. Không trừ thì người chơi ghép được một quả
     * TNT rồi chạm nổ mãi mà số nước không nhúc nhích — thắng mọi màn.
     */
    RMBoard.prototype.activate = function (x, y) {
        var it = this.at(x, y);
        if (!it || it.kind !== 'special') return null;
        if (this.veiled(x, y)) return null;           // dưới rèm thì chưa chạm tới
        if (this.honey[this.idx(x, y)]) return null;  // dính mật thì phải gỡ mật trước
        /**
         * Quả cầu quét MỘT MÀU. Bàn không còn viên màu nào thì chạm nó chỉ tổ
         * đốt mất quả cầu mà không phá được gì — và có màn chết ngay vì thế.
         *
         * Màn 28 xếp kín 8x10 toàn tủ với thùng, KHÔNG một viên màu nào, đặt sẵn
         * ĐÚNG HAI quả cầu nằm cạnh nhau ở giữa. Nước đi duy nhất của màn là đổi
         * chỗ hai quả cầu cho nhau (combo Cầu+Cầu quét sạch bàn). Chạm nhầm một
         * quả là còn lại một quả lẻ, không đổi được với ai, màn hết đường.
         * Chặn ở đây thì cú chạm thành vô hiệu (lớp vẽ kêu tiếng "không được"),
         * không mất nước, không mất quả cầu.
         */
        if (it.sp === 'ball' && !this._anyColorOnBoard()) return null;
        this.moves--;
        var phases = [];
        var ph = this._newPhase();
        this._fire(it, x, y, ph, RM_TNT_RADIUS);
        phases.push(ph);
        this._settle(phases);
        return phases;
    };

    RMBoard.prototype._newPhase = function () {
        return { rm: [], dmg: [], add: [], mv: [], fx: [], got: {}, gotAt: [] };
    };

    /**
     * x, y, item (tuỳ chọn): CHỖ vật vừa được cộng — lớp vẽ cho icon mục tiêu bay từ
     * đó lên tấm Target (ph.gotAt). Không ảnh hưởng luật: ph.got vẫn đếm như cũ.
     */
    RMBoard.prototype._credit = function (goalType, ph, amount, x, y, item) {
        if (!goalType) return;
        var k = (amount === undefined) ? 1 : amount;
        if (k <= 0) return;
        if (x !== undefined && ph.gotAt) ph.gotAt.push({ t: goalType, k: k, x: x, y: y, item: item || null });
        for (var i = 0; i < this.goals.length; i++) {
            if (this.goals[i].type === goalType && this.goals[i].got < this.goals[i].need) {
                this.goals[i].got = Math.min(this.goals[i].need, this.goals[i].got + k);
                break;
            }
        }
        ph.got[goalType] = (ph.got[goalType] || 0) + k;
    };

    /** Xoá một vật khỏi mọi ô nó chiếm, ghi vào nhịp, cộng mục tiêu. */
    RMBoard.prototype._killAt = function (item, ph) {
        var found = null;
        for (var i = 0; i < this.n; i++) {
            if (this.cells[i] === item) {
                if (!found) found = { x: i % this.w, y: Math.floor(i / this.w) };
                this.cells[i] = null;
            }
        }
        if (!found) return;
        ph.rm.push({ x: found.x, y: found.y, item: item });
        if (item.kind === 'obstacle') {
            var d = OB[item.ob];
            // Vật cộng theo TỪNG NHÁT đã cộng đủ ở _hit rồi: hòm thư (perHit)
            // và tủ bát (stage, #500). Cộng lại `worth` ở đây là ăn hai lần —
            // tủ sẽ tính thành 20 bát.
            if (!d.stage) this._credit(d.goal, ph, d.worth === undefined ? 1 : d.worth,
                                       found.x, found.y, item);
        }
    };

    /**
     * Đánh trúng cây gỗ HOẶC bệ máy: MÁY XẺ MỘT KHÚC, không phải ô đó vỡ tại chỗ.
     *
     * Bản gốc kéo cả cây gỗ trượt về phía máy rồi xẻ khúc sát máy. Ở đây các
     * khúc gỗ vẽ giống hệt nhau nên trượt-rồi-xẻ-đầu-gần nhìn ra ĐÚNG BẰNG bỏ
     * khúc đầu XA: cây ngắn dần, đầu gần máy vẫn dính máy. Làm cách này thì
     * không phải sinh nhịp di chuyển cho từng khúc.
     *
     * ĂN BỘ CẠNH BỆ MÁY CŨNG XẺ ĐƯỢC, và đó mới là đường chơi chính. Nhiều màn
     * xếp gỗ kín tới mức không viên màu nào chạm nổi thân gỗ — màn 158 có mười
     * hàng `o o B> == == == == cú cú`, thân gỗ bị bệ máy chắn một đầu, cú chắn
     * đầu kia. Hồi bệ máy còn bất tử tuyệt đối thì mười cây gỗ đó bất khả thi,
     * chính là mấy màn "không hiểu chơi kiểu gì". Máy nhận nhát ăn hộ cây gỗ.
     *
     * Trước đây mỗi ô gỗ vỡ tại chỗ nên cây gỗ thủng lỗ giữa thân — nhìn như
     * UI hỏng, và mục tiêu thì xong sớm gấp tám lần.
     */
    RMBoard.prototype._feedLog = function (it, ph) {
        var cr = it.ob === 'crusher' ? it : it.mach;
        if (!cr || !cr.beam || !cr.beam.length) {
            // Gỗ mồ côi (không bệ nào nhận) thì phá tại chỗ. Bệ đã xẻ hết cây
            // thì trơ ra, không phá được — đúng như bản gốc.
            if (it.ob === 'log') { this._killAt(it, ph); return true; }
            return false;
        }
        this._killAt(cr.beam.pop(), ph);
        if (!cr.beam.length) this._credit(RM_G.CRUSHER, ph);   // hết một cây
        return true;
    };

    /**
     * Đánh một nhát vào ô (x,y). `byBlast` = do vật đặc biệt nổ (mạnh hơn).
     *
     * Đây là chỗ duy nhất biết luật "cái gì phá được cái gì", nên mọi đường đều
     * phải đi qua đây. Trả về true nếu có gì đó thay đổi.
     */
    RMBoard.prototype._hit = function (x, y, ph, byBlast, byColor) {
        if (!this.open(x, y)) return false;
        var i = this.idx(x, y);

        // Rèm bóc từng lớp và CHẶN mọi thứ dưới nó — đánh vào rèm thì chỉ rèm rụng.
        if (this.curtain[i] > 0) {
            this.curtain[i]--;
            ph.dmg.push({ x: x, y: y, layer: 'curtain', left: this.curtain[i] });
            return true;
        }

        var it = this.cells[i];
        var changed = false;

        // Cỏ và mật ong nằm DƯỚI viên: bị đánh thì rụng, viên bên trên vẫn còn.
        if (this.grass[i] > 0) {
            this.grass[i]--;
            // Cộng khi Ô SẠCH CỎ, không phải mỗi lớp. Màn 6 có 108 lớp cỏ trải
            // trên 72 ô và mục tiêu ghi đúng 72 — tức bản gốc đếm ô. Cộng theo
            // lớp thì màn nào cỏ hai lớp cũng xong sớm một nửa.
            if (this.grass[i] === 0) this._credit(RM_G.GRASS, ph, 1, x, y);
            ph.dmg.push({ x: x, y: y, layer: 'grass', left: this.grass[i] });
            changed = true;
        }
        if (this.honey[i] > 0) {
            this.honey[i] = 0;
            this._credit(RM_G.HONEY, ph, 1, x, y);
            ph.dmg.push({ x: x, y: y, layer: 'honey', left: 0 });
            changed = true;
        }

        if (!it) return changed;

        if (it.kind === 'color') {
            this.cells[i] = null;
            ph.rm.push({ x: x, y: y, item: it });
            return true;
        }
        if (it.kind === 'special') {
            // Bom tặng cuối ván còn đợi lượt (bonusFire) thì đứng yên khi bị quả khác
            // bắn trúng — tới nhịp của nó mới nổ, không nổ dây chuyền dồn một khung.
            if (it.bonusWait) return changed;
            this._fire(it, x, y, ph, RM_TNT_RADIUS);
            return true;
        }

        var d = OB[it.ob];
        if (!d) return changed;
        // Bệ máy không vỡ, nhưng nhận nhát ăn: mỗi nhát xẻ một khúc của cây gỗ
        // nó đang ngậm. Gỗ ăn trực tiếp cũng quy về đúng cái máy đó.
        if (it.ob === 'crusher' || it.ob === 'log') {
            return this._feedLog(it, ph) || changed;
        }
        if (!byBlast && !d.near) return changed;              // chỉ nổ mới phá được
        if (it.needColor && byColor && byColor !== it.needColor) return changed;

        it.hp--;
        // Hòm thư nhả một lá thư mỗi nhát, kể cả nhát cuối. Cộng ở ĐÂY chứ
        // không ở _killAt, vì lá thư mới là thứ được tính, không phải cái hòm.
        if (d.perHit) this._credit(d.goal, ph, 1, x, y, it);
        /*
         * Tủ bát cộng theo BẢNG (#500): nhát này vỡ mấy cái bát thì cộng ngần
         * ấy, kể cả nhát cuối.
         *
         * hp đã trừ ở dòng trên, nên số nhát đã ăn (kể cả nhát này) là
         * maxHp - hp, và nhát VỪA RỒI là phần tử liền trước: maxHp - hp - 1.
         * Nhát 1: 3-2-1 = 0. Nhát 2: 3-1-1 = 1. Nhát 3: 3-0-1 = 2.
         */
        else if (d.stage) {
            var si = (it.maxHp || d.hp) - it.hp - 1;
            var got = d.stage[si] || 0;
            if (got) this._credit(d.goal, ph, got, x, y, it);
        }
        if (it.hp <= 0) {
            this._killAt(it, ph);
        } else {
            ph.dmg.push({ x: it.ax != null ? it.ax : x, y: it.ay != null ? it.ay : y,
                          item: it });
        }
        return true;
    };

    /** Sát thương lan sang bốn ô kề — bước 7 của vòng lặp lõi. */
    RMBoard.prototype._splash = function (x, y, ph, color) {
        this._hit(x + 1, y, ph, false, color);
        this._hit(x - 1, y, ph, false, color);
        this._hit(x, y + 1, ph, false, color);
        this._hit(x, y - 1, ph, false, color);
    };

    /** Nổ một vật đặc biệt. radius chỉ dùng cho TNT. */
    RMBoard.prototype._fire = function (it, x, y, ph, radius) {
        // Gỡ khỏi lưới TRƯỚC khi nổ, nếu không dây chuyền nổ sẽ quay lại chính nó
        // và đệ quy vô tận (đã dính đúng lỗi này khi rocket bắn qua rocket).
        var i = this.idx(x, y);
        if (this.cells[i] === it) this.cells[i] = null;
        ph.rm.push({ x: x, y: y, item: it });

        var k;
        if (it.sp === 'rh') {
            ph.fx.push({ t: 'rocket', x: x, y: y, dir: 'h' });
            for (k = 0; k < this.w; k++) if (k !== x) this._hit(k, y, ph, true);
        } else if (it.sp === 'rv') {
            ph.fx.push({ t: 'rocket', x: x, y: y, dir: 'v' });
            for (k = 0; k < this.h; k++) if (k !== y) this._hit(x, k, ph, true);
        } else if (it.sp === 'tnt') {
            var r = radius || RM_TNT_RADIUS;
            ph.fx.push({ t: 'tnt', x: x, y: y, r: r });
            for (var dy = -r; dy <= r; dy++) {
                for (var dx = -r; dx <= r; dx++) {
                    if (dx * dx + dy * dy <= r * r + 1 && (dx || dy)) {
                        this._hit(x + dx, y + dy, ph, true);
                    }
                }
            }
        } else if (it.sp === 'prop') {
            // Cánh quạt bay tới MỘT ô mục tiêu rồi nổ ở đó. Chọn ô còn vướng
            // mục tiêu gần nhất, không có thì chọn ngẫu nhiên — đúng tinh thần
            // "cánh quạt tự tìm việc" của bản gốc.
            ph.fx.push({ t: 'prop', x: x, y: y });
            var tgt = this._propTarget(x, y);
            if (tgt) {
                this._hit(tgt.x, tgt.y, ph, true);
                this._splash(tgt.x, tgt.y, ph, 0);
                ph.fx.push({ t: 'propHit', x: tgt.x, y: tgt.y, fx: x, fy: y });
            }
        } else if (it.sp === 'ball') {
            ph.fx.push({ t: 'ball', x: x, y: y });
            this._ballSweep(this._sweepColor(), null, ph);
        }
    };

    /**
     * Ô mà cánh quạt nên bay tới: ưu tiên thứ đang cản mục tiêu.
     *
     * ══ PHẢI NHÌN MỤC TIÊU CÒN NỢ, KHÔNG PHẢI "VẬT CẢN NÀO CŨNG NHƯ NHAU" ══
     *
     * Bản đầu chấm MỌI vật cản đúng 3 điểm rồi để Math.random() phá hoà. Nghe
     * thì công bằng, nhưng nó giết màn 70: bàn đó có bộ sinh rót TRỨNG 50% mỗi
     * lượt, chơi được chục nước là trên bàn 35 quả trứng / 18 tượng cú. Mục tiêu
     * trứng thì đã xong từ lâu, vậy mà gần như mọi cánh quạt vẫn lao vào trứng —
     * 32 cánh quạt mở màn chỉ hạ nổi 31/49 tượng rồi bàn tắc.
     *
     * Bản gốc gọi thứ này là "cánh quạt tự tìm VIỆC". Việc = mục tiêu CÒN NỢ.
     * Nên ở đây loại nào còn nợ được cộng gấp đôi điểm; loại đã trả xong tụt về
     * hạng chót, chỉ nhận cánh quạt khi trên bàn không còn gì đáng làm.
     */
    RMBoard.prototype._propTarget = function (fx, fy) {
        var best = null, bestScore = -1, owed = {}, gi;
        for (gi = 0; gi < this.goals.length; gi++) {
            var g = this.goals[gi];
            if (g.got < g.need) owed[g.type] = 1;
        }
        for (var i = 0; i < this.n; i++) {
            var x = i % this.w, y = Math.floor(i / this.w);
            if (!this.open(x, y)) continue;
            var score = 0;
            var it = this.cells[i];
            if (it && it.kind === 'obstacle') {
                var d = OB[it.ob];
                score = (d && owed[d.goal]) ? 6 : 3;
            }
            if (this.grass[i]) score = Math.max(score, owed[RM_G.GRASS] ? 5 : 2);
            if (this.honey[i]) score = Math.max(score, owed[RM_G.HONEY] ? 5 : 2);
            if (this.curtain[i]) score = Math.max(score, 2);
            if (!score) continue;
            score += Math.random();          // tránh lúc nào cũng chọn đúng một ô
            if (score > bestScore) { bestScore = score; best = { x: x, y: y }; }
        }
        if (best) return best;
        var f = [];
        for (var j = 0; j < this.n; j++) if (this.cells[j] && this.cells[j].kind === 'color') f.push(j);
        if (!f.length) return null;
        var p = f[Math.floor(Math.random() * f.length)];
        return { x: p % this.w, y: Math.floor(p / this.w) };
    };

    /**
     * Lightball: quét sạch MỘT màu. `becomes` != null thì thay bằng vật đặc biệt
     * đó rồi kích hoạt luôn (dùng cho combo Lightball + Rocket/TNT).
     */
    RMBoard.prototype._ballSweep = function (color, becomes, ph) {
        var list = [];
        for (var i = 0; i < this.n; i++) {
            var it = this.cells[i];
            if (it && it.kind === 'color' && it.color === color) {
                list.push({ x: i % this.w, y: Math.floor(i / this.w) });
            }
        }
        ph.fx.push({ t: 'ballSweep', color: color, cells: list.slice() });
        for (var k = 0; k < list.length; k++) {
            var c = list[k];
            if (becomes) {
                // Viên màu bị THAY bằng vật nổ phải có bản ghi rm, không thì lớp vẽ giữ
                // node của nó (quả MA) suốt chuỗi, quả mới rơi đè lên rồi _syncAll xoá.
                // Ô trống = viên đã bị vật nổ trước trong lượt quét ăn mất (đã có rm).
                var was = this.cells[this.idx(c.x, c.y)];
                if (was && was.kind === 'color') ph.rm.push({ x: c.x, y: c.y, item: was });
                var sp = _mkSpecial(becomes, color);
                this.cells[this.idx(c.x, c.y)] = sp;
                this._fire(sp, c.x, c.y, ph, RM_TNT_RADIUS);
            } else {
                this._hit(c.x, c.y, ph, true);
                this._splash(c.x, c.y, ph, color);
            }
        }
    };

    /**
     * Mười tổ hợp, kiểm tra THEO ĐÚNG THỨ TỰ ƯU TIÊN của bản gốc.
     *
     * Thứ tự không phải trang trí: một cặp có thể khớp nhiều định nghĩa nếu viết
     * điều kiện lỏng. Ví dụ Lightball+Rocket cũng khớp "có một rocket" của
     * TntRocket nếu đảo thứ tự.
     */
    RMBoard.prototype._combo = function (a, b, x, y, ph) {
        var A = a.sp, B = b.sp;
        var has = function (p, q) {
            return (A === p && B === q) || (A === q && B === p);
        };
        var rocketOf = function (o) { return o.sp === 'rh' || o.sp === 'rv'; };

        // Hai vật đã bị nhấc khỏi lưới trước khi nổ (xem _fire) — nhưng ở đây
        // chúng vẫn còn nằm trong cells nên phải dọn tay.
        for (var i = 0; i < this.n; i++) {
            if (this.cells[i] === a || this.cells[i] === b) this.cells[i] = null;
        }
        ph.rm.push({ x: x, y: y, item: a });
        ph.rm.push({ x: x, y: y, item: b });

        // 1. Propeller + Propeller: ba cánh quạt bay ra
        if (has('prop', 'prop')) {
            for (var k = 0; k < 3; k++) {
                var t = this._propTarget(x, y);
                if (!t) break;
                this._hit(t.x, t.y, ph, true);
                this._splash(t.x, t.y, ph, 0);
                ph.fx.push({ t: 'propHit', x: t.x, y: t.y, fx: x, fy: y });
            }
            return;
        }
        // 2. Propeller + Rocket / 3. TNT + Propeller: cánh quạt mang vật kia đi
        if ((A === 'prop' && (rocketOf(b) || B === 'tnt')) ||
            (B === 'prop' && (rocketOf(a) || A === 'tnt'))) {
            var carried = (A === 'prop') ? b : a;
            var tg = this._propTarget(x, y);
            if (tg) {
                ph.fx.push({ t: 'propHit', x: tg.x, y: tg.y, fx: x, fy: y });
                // _fire bỏ qua ô của chính nó (bình thường là ô vật đang nằm), mà ở đây ô
                // đích là thứ chong chóng NHẮM (cú, két...) -> phải đánh tay một nhát.
                this._hit(tg.x, tg.y, ph, true);
                this._fire(_mkSpecial(carried.sp), tg.x, tg.y, ph, RM_TNT_RADIUS);
            }
            return;
        }
        // 4. Lightball + Rocket: mọi viên cùng màu hoá rocket
        if ((A === 'ball' && rocketOf(b)) || (B === 'ball' && rocketOf(a))) {
            this._ballSweep(this._sweepColor(), Math.random() < 0.5 ? 'rh' : 'rv', ph);
            return;
        }
        // 5. Lightball + TNT
        if (has('ball', 'tnt')) { this._ballSweep(this._sweepColor(), 'tnt', ph); return; }
        // 6. TNT + TNT: MỘT vụ nổ bán kính gấp đôi, không phải hai vụ
        if (has('tnt', 'tnt')) {
            this._fire(_mkSpecial('tnt'), x, y, ph, RM_TNT_COMBO_RADIUS);
            return;
        }
        // 7. Rocket + Rocket: hình chữ thập
        if (rocketOf(a) && rocketOf(b)) {
            this._fire(_mkSpecial('rh'), x, y, ph, 0);
            this._fire(_mkSpecial('rv'), x, y, ph, 0);
            return;
        }
        // 8. TNT + Rocket: chùm rocket ba hàng và ba cột
        if (has('tnt', 'rh') || has('tnt', 'rv')) {
            for (var d = -1; d <= 1; d++) {
                if (this.inside(x, y + d)) this._fire(_mkSpecial('rh'), x, y + d, ph, 0);
                if (this.inside(x + d, y)) this._fire(_mkSpecial('rv'), x + d, y, ph, 0);
            }
            return;
        }
        // 9. Lightball + Propeller
        if (has('ball', 'prop')) { this._ballSweep(this._sweepColor(), 'prop', ph); return; }
        // 10. Lightball + Lightball: nổ lan theo vòng bán kính tăng dần
        if (has('ball', 'ball')) {
            ph.fx.push({ t: 'ballball', x: x, y: y });
            var maxR = this.w + this.h;
            for (var r = 0; r <= maxR; r++) {
                for (var yy = 0; yy < this.h; yy++) {
                    for (var xx = 0; xx < this.w; xx++) {
                        if (Math.abs(xx - x) + Math.abs(yy - y) === r) this._hit(xx, yy, ph, true);
                    }
                }
            }
            return;
        }
        // Rơi vào đây là một cặp chưa định nghĩa: nổ từng cái một cho khỏi kẹt.
        this._fire(_mkSpecial(A || 'tnt'), x, y, ph, RM_TNT_RADIUS);
    };

    /** Xử lý một lượt match: nổ, sinh vật đặc biệt, lan sát thương. */
    /**
     * Xoá các nhóm vừa ăn được và sinh vật đặc biệt.
     *
     * `depth` là ĐỜI THỨ MẤY của chuỗi: 0 là cú người chơi tự đổi chỗ, 1 trở đi
     * là các bộ ba tự thành hình do rơi. Xem _bornAt để biết vì sao phải phân
     * biệt — đây là chỗ chặn "bom nổ mãi không hết".
     */
    RMBoard.prototype._resolve = function (matches, phases, depth) {
        var ph = this._newPhase();
        var births = [];
        for (var g = 0; g < matches.length; g++) {
            var m = matches[g];
            // Ô sinh vật phẩm: ưu tiên ô người chơi vừa chạm nếu nó nằm trong nhóm.
            var spot = m.cells[Math.floor(m.cells.length / 2)];
            if (this._preferred) {
                for (var c = 0; c < m.cells.length; c++) {
                    if (m.cells[c].x === this._preferred.x && m.cells[c].y === this._preferred.y) {
                        spot = m.cells[c];
                        break;
                    }
                }
            }
            var born = _bornAt(m.pattern, depth || 0);

            for (var i = 0; i < m.cells.length; i++) {
                var cl = m.cells[i];
                if (born && cl.x === spot.x && cl.y === spot.y) continue;   // để chỗ cho vật mới
                this._hit(cl.x, cl.y, ph, false, m.color);
                this._splash(cl.x, cl.y, ph, m.color);
            }
            if (born) births.push({ x: spot.x, y: spot.y, sp: born, color: m.color });
        }
        /*
         * ══ VẬT MỚI ĐẶT SAU KHI MỌI NHÓM CỦA NHỊP ĐÃ NỔ XONG (anh báo: "quả rơi đè lên
         *    tên lửa dọc, rơi xong tên lửa biến mất") ══
         *
         * Bản trước đặt vật ngay sau nhóm của nó, trong khi các nhóm SAU vẫn đang nổ. Một
         * nước kéo ra hai bộ chồng nhau (bộ 4 ngang hàng y đẻ tên lửa dọc, bộ 3 ở hàng y+1
         * ngay trên) thì _splash của bộ sau đánh trúng tên lửa vừa đẻ -> _fire luôn trong
         * CÙNG nhịp: ph.add (born) và ph.rm có cùng một vật. Lớp vẽ xoá node theo rm TRƯỚC
         * (lúc đó chưa có node, bỏ qua) rồi mới dựng node cho add -> tên lửa MA nằm ở ô
         * sinh, quả nhịp sau rơi đè lên, hết chuỗi _syncAll xoá cái rụp. Đo bằng
         * km-reskin-art/audit/rocket_fall/fuzz.js: 1.130 / 11.033 vật đẻ (10 %) bị nổ ngay
         * nhịp đẻ, tên lửa dọc nhiều nhất (363).
         * Viên màu ở ô sinh đã bị _splash của chính nhóm dọn (nhóm >= 4 ô luôn có ô kề ô
         * sinh); dòng `old` chỉ phòng hờ để không đè mất một viên còn node.
         */
        for (var bi = 0; bi < births.length; bi++) {
            var bt = births[bi], si = this.idx(bt.x, bt.y);
            var old = this.cells[si];
            if (old && old.kind === 'color') ph.rm.push({ x: bt.x, y: bt.y, item: old });
            var sp = _mkSpecial(bt.sp, bt.color);
            this.cells[si] = sp;
            ph.add.push({ x: bt.x, y: bt.y, item: sp, born: true });
        }
        phases.push(ph);
    };

    function _bornFrom(pattern) {
        switch (pattern) {
        case RM_PATTERN.ROCKET_H: return 'rh';
        case RM_PATTERN.ROCKET_V: return 'rv';
        case RM_PATTERN.TNT_T:
        case RM_PATTERN.TNT_L: return 'tnt';
        case RM_PATTERN.PROPELLER: return 'prop';
        case RM_PATTERN.LIGHTBALL: return 'ball';
        default: return null;
        }
    }

    /**
     * _bornFrom có lọc theo ĐỜI của chuỗi.
     *
     * ══ VÌ SAO PHẢI LỌC: "BOM NỔ MÃI KHÔNG HẾT" ══
     *
     * Một cú đổi chỗ có thể kéo theo hàng chục đời rơi (_settle chạy tới 80
     * vòng). Mỗi đời lại quét bộ ba mới, và bộ ba nào hình chữ T/L cũng đẻ ra
     * một quả TNT. TNT nổ bán kính 2 tức 25 ô — thổi bay một mảng lớn, mảng đó
     * rơi xuống lại xếp thành chữ T/L mới, lại đẻ TNT. Chuỗi tự nuôi chính nó.
     * Chủ dự án bấm một nước rồi ngồi nhìn nổ hết đợt này tới đợt khác.
     *
     * Không hạ RM_TNT_RADIUS và không đụng _classify: hai thứ đó là luật của
     * bản gốc, sửa là sai game. Chỗ sai nằm ở chỗ CHO PHÉP đẻ vô tận.
     *
     * Ba mức, tính theo `depth` (0 = cú người chơi tự bấm):
     *
     *   depth 0            đẻ đủ mọi thứ — đúng luật gốc, cú của người chơi
     *                      không bị cắt xén tí nào.
     *   depth 1..2         KHÔNG đẻ TNT nữa. Hoả tiễn / chong chóng / quả cầu
     *                      vẫn đẻ: chúng nổ theo đường hoặc theo một ô, không
     *                      phải mảng 5x5, nên không nhân chuỗi theo cấp số.
     *   depth >= 3         không đẻ gì. Chuỗi buộc phải tắt: từ đây trở đi chỉ
     *                      còn bộ ba thường, mà bộ ba thường xoá 3 ô rồi thôi.
     *
     * Kết quả: cú mạnh vẫn ra chuỗi dài đã mắt, nhưng nó CÓ ĐIỂM DỪNG nhìn thấy
     * được thay vì kéo dài tuỳ may rủi.
     */
    var RM_CHAIN_NO_TNT   = 1;   // từ đời này trở đi thôi đẻ bom
    var RM_CHAIN_NO_BIRTH = 3;   // từ đời này trở đi thôi đẻ mọi thứ

    function _bornAt(pattern, depth) {
        if (depth >= RM_CHAIN_NO_BIRTH) return null;
        var b = _bornFrom(pattern);
        if (b === 'tnt' && depth >= RM_CHAIN_NO_TNT) return null;
        return b;
    }

    /**
     * Rơi + tái sinh + quét lại, lặp tới khi bàn cờ đứng yên.
     *
     * MỘT NHỊP = rơi tới khi hết rơi, chứ không phải một bước rơi.
     *
     * Ban đầu em cho mỗi nhịp đúng một bước rơi cho lớp vẽ dễ chạy hoạt ảnh,
     * nhưng thế thì lấp đầy một bàn 9x8 vừa bị quét sạch cần hơn 60 nhịp, chạm
     * trần bộ đếm bảo vệ và bàn cờ dừng lại khi vẫn còn thủng lỗ. Mô phỏng 400
     * ván bắt được 328 lần thủng đúng vì lý do này.
     *
     * Nên `mv` trong một nhịp có thể chứa CÙNG một viên nhiều lần (rơi từng
     * bước). Lớp vẽ chỉ cần lấy đích CUỐI CÙNG của mỗi item.id rồi chạy một
     * moveTo là xong.
     */
    RMBoard.prototype._settle = function (phases, depth0) {
        // `depth0` = đã đi qua bao nhiêu đời TRƯỚC khi vào vòng này.
        //
        // Không có tham số này thì bộ hãm _bornAt bị vô hiệu hoá mỗi khi có ai
        // gọi lồng _settle: vòng mới bắt đầu từ guard=0, tức đời lại về 0 và
        // TNT lại được đẻ thoải mái. Bộ soi 200 màn bắt được một nước đi đẻ ra
        // 810 nhịp — người chơi bấm một cái rồi ngồi nhìn gần ba phút. Nối
        // depth vào thì cả cú đi chỉ có MỘT bộ đếm đời, đúng ý định của
        // _bornAt. (Thủ phạm gọi lồng hồi đó là hàm thu xu ở đáy bàn — hàm ấy
        // đã bị bỏ hẳn, xem chú thích ngay dưới _settle.)
        var depth = depth0 || 0;
        var guard;
        for (guard = 0; guard < 80; guard++) {
            var ph = this._newPhase();
            var moved = false;
            for (var inner = 0; inner < 400; inner++) {
                if (!this._gravity(ph)) break;
                moved = true;
            }
            if (moved) phases.push(ph);

            /**
             * Viên vừa rót đã rơi xong: đổi màu những viên TỰ tạo thành bộ tại
             * chỗ chúng dừng lại, không thì bàn ít màu quay vòng vô tận.
             *
             * Nhưng chỉ siết TỪ ĐỜI THỨ NĂM trở đi. Bốn đời đầu là phần thưởng
             * của nước đi — "ăn xong rơi xuống ăn tiếp" là thứ người chơi thích
             * và cũng là nguồn tiến độ mục tiêu chính. Bộ soi cho thấy siết
             * ngay từ đời 1 thì con bot ngẫu nhiên tụt từ 55 xuống 154 màn
             * không thắng nổi ván nào: bàn khô khốc, tiến độ chỉ còn đúng những
             * gì tay người chơi chạm vào.
             *
             * Ba ngưỡng đo trên 200 màn (p90 / p99 / số nước >10 nhịp / số màn
             * bot thua sạch 3 ván):
             *      không siết      22 /  94 / 2140 /  55
             *      siết từ đời 3    6 /  10 /  108 /  99
             *      siết từ đời 5   10 /  10 /   89 /  77   <-- chọn
             *      siết từ đời 7   14 /  14 / 2470 /  71
             * Đời 5 cắt gần hết đuôi dài mà vẫn giữ được combo.
             */
            /*
             * CỔNG NÀY PHẢI TÍNH CẢ `depth0`, KHÔNG CHỈ `guard`.
             *
             * Viết `guard >= 4` không thôi là bộ hãm tự tháo mỗi lần _settle bị
             * gọi lồng: vòng mới đếm guard từ 0 nên bốn đời "được thả lỏng"
             * được cấp lại từ đầu, mà mỗi vòng lại mở ra chỗ trống để rót viên
             * mới, viên mới lại tự thành bộ ba — vòng tự nuôi. Cùng lý lẽ với
             * chú thích ở đầu hàm: cả cú đi chỉ được có MỘT bộ đếm đời.
             *
             * Ngưỡng vẫn là 4 (siết từ đời 5) theo bảng đo ngay trên. Có thử hạ
             * xuống 2 và đo lại trên 200 màn: p90 10->6 nhưng p99 12->14 và số
             * nước >10 nhịp 20->31, đuôi dài nhất vẫn 162 nhịp — không lợi gì.
             */
            if (moved && depth + guard >= 4) this._calmRefill();

            var m = this.findMatches();
            if (!m.length) {
                if (!moved) break;
                continue;
            }
            // guard + 1: đời 0 là cú người chơi tự bấm (đã giải ở swap), mọi
            // bộ ba thành hình trong _settle đều là đời 1 trở lên.
            this._resolve(m, phases, depth + guard + 1);
        }

        // Lưới bảo hiểm: nếu chuỗi phản ứng dài tới mức chạm trần bộ đếm thì
        // vẫn phải LẤP ĐẦY bàn trước khi trả về. Bàn thủng lỗ là lỗi không cứu
        // được — người chơi nhìn thấy ô đen và không hiểu chuyện gì xảy ra.
        var last = this._newPhase();
        var fixed = false;
        for (var f = 0; f < 400; f++) {
            if (!this._gravity(last)) break;
            fixed = true;
        }
        if (fixed) {
            phases.push(last);
            // Chạm trần bộ đếm mà vẫn còn bộ ba nằm đó thì bàn nhìn như bị treo.
            // Gỡ được bộ nào bằng cách đổi màu viên mới thì gỡ.
            this._calmRefill();
        }

    };

    /*
     * ══ ĐỒNG XU KHÔNG PHẢI VẬT "RƠI XUỐNG ĐÁY MỚI THU" ══
     *
     * Chỗ này từng có _collectFallenCoins(): quét đáy mỗi cột, thấy đồng xu thì
     * thu, rồi gọi lại _settle. Em tự nghĩ ra luật đó vì tưởng màn xu là màn
     * "dọn đường" kiểu Candy Crush. SAI, và sai nặng.
     *
     * Bản gốc nói ngược lại, hai nguồn độc lập:
     *   DESIGN-DOC.txt:125       "Bird, Coin, Choco, Capsule : IsFallable=1,
     *                             IsSwappable=1 (roi va doi cho duoc)"
     *   OBSTACLE-BEHAVIOUR.txt   dòng Coin: No-gan = 1
     * Tức đồng xu RƠI được, ĐỔI CHỖ được, và vỡ khi có bộ ba nổ SÁT BÊN — đúng
     * như thùng gỗ hay bình sứ. Không có cửa thu ở đáy bàn.
     *
     * Cái luật tự nghĩ ấy làm hỏng hẳn ba màn. Bàn màn 20 là 79 đồng xu phủ kín
     * 9x9 (chỉ chừa 2 quả TNT). Thu một xu ở đáy -> cột hụt một ô -> xu bên trên
     * rơi xuống đáy -> lại thu -> _collectFallenCoins gọi _settle, _settle gọi
     * lại _collectFallenCoins... cả cột chảy hết ra ngoài trong ĐÚNG MỘT nước.
     * Đo được: một cú chạm TNT ra 32 nhịp, ~1.284 sự kiện, và ăn trọn mục tiêu
     * 79/79 -> xong màn ở nước thứ nhất. Màn 40 (70 xu) và màn 60 (36 xu) y hệt.
     *
     * Đây chính là hai lời than của chủ dự án gộp làm một: "khi nổ rơi liên tục
     * rồi nổ, rất lâu" và "một số bàn chơi logic sai". Bỏ hàm đi là hết cả hai.
     */

    RMBoard.prototype._gravityNeeded = function () {
        for (var x = 0; x < this.w; x++) {
            for (var y = 0; y < this.h - 1; y++) {
                if (this.open(x, y) && !this.cells[this.idx(x, y)] && !this.veiled(x, y)) return true;
            }
        }
        return false;
    };

    /**
     * Rơi thẳng -> rơi chéo -> tái sinh từ ô nguồn.
     *
     * RƠI CHÉO là thứ giữ cho bàn cờ sống: ô trống mà phía trên bị chặn (tượng
     * cú, két, rèm) thì hút từ cột trái/phải theo đường chéo. Thiếu nó thì mọi
     * màn có lỗ thủng đều tắc và người chơi phải xáo bàn liên tục.
     */
    RMBoard.prototype._gravity = function (ph) {
        var moved = false, x, y;

        // 1. rơi thẳng
        for (x = 0; x < this.w; x++) {
            for (y = 0; y < this.h; y++) {
                var i = this.idx(x, y);
                if (!this.open(x, y) || this.cells[i] || this.veiled(x, y)) continue;
                for (var sy = y + 1; sy < this.h; sy++) {
                    if (!this.open(x, sy)) break;         // ô chết chặn cả cột
                    if (this.veiled(x, sy)) break;
                    var src = this.cells[this.idx(x, sy)];
                    if (!src) continue;
                    if (!src.fall) break;                 // vật cản đứng yên -> chặn
                    this.cells[i] = src;
                    this.cells[this.idx(x, sy)] = null;
                    ph.mv.push({ fx: x, fy: sy, tx: x, ty: y, item: src });
                    moved = true;
                    break;
                }
            }
        }

        // 2. rơi chéo
        for (x = 0; x < this.w; x++) {
            for (y = 0; y < this.h; y++) {
                var i2 = this.idx(x, y);
                if (!this.open(x, y) || this.cells[i2] || this.veiled(x, y)) continue;
                // Chỉ hút chéo khi phía trên đã BÍ, không thì tranh với rơi thẳng.
                var above = this.at(x, y + 1);
                var blockedAbove = !this.open(x, y + 1) || this.veiled(x, y + 1) ||
                                   (above && !above.fall);
                if (!blockedAbove) continue;
                var dirs = Math.random() < 0.5 ? [-1, 1] : [1, -1];
                for (var d = 0; d < 2; d++) {
                    var sx = x + dirs[d], sy2 = y + 1;
                    if (!this.open(sx, sy2) || this.veiled(sx, sy2)) continue;
                    var s = this.cells[this.idx(sx, sy2)];
                    if (!s || !s.fall) continue;
                    this.cells[i2] = s;
                    this.cells[this.idx(sx, sy2)] = null;
                    ph.mv.push({ fx: sx, fy: sy2, tx: x, ty: y, item: s, diag: true });
                    moved = true;
                    break;
                }
            }
        }

        // 3. tái sinh từ đỉnh MỖI ĐOẠN MỞ của cột.
        //
        // Không phải "đỉnh cột": nhiều màn có nguyên một hàng ô EMPTY cắt ngang
        // bàn (màn 8 hàng y=3 là ví dụ) và khoang bên dưới bị chặn cứng. Nếu chỉ
        // sinh ở đỉnh cột thì khoang dưới KHÔNG BAO GIỜ đầy lại: ăn hết mấy viên
        // có sẵn là thủng một mảng đen vĩnh viễn, mục tiêu nằm dưới đó thành ra
        // không thể hoàn thành. Bản gốc rót viên mới vào từng khoang một, nên ở
        // đây cứ ô mở nào mà NGAY TRÊN là tường (hoặc mép lưới) thì đó là một
        // đỉnh đoạn và được tái sinh.
        //
        // ══ Ô NGUỒN GIỮA BÀN CŨNG RÓT VIÊN ══
        //
        // Cờ `spawner` (bit cao của mảng lớp phủ) giờ đã nằm đúng chỗ — xem chú
        // thích ở RMLevels.decode. Đọc đúng rồi thì thấy: 200/200 màn gắn cờ này
        // kín HÀNG TRÊN CÙNG, và 95 màn gắn THÊM ở một hàng nằm trong lòng bàn.
        // Hàng trong lòng đó là máy rót phụ của bản gốc, đặt ngay dưới một bức
        // tường không phá nhanh được.
        //
        // Màn 157 là ví dụ rõ nhất: hàng hòm thư y=6 chắn ngang, khoang chơi
        // được nằm dưới nó, và bản gốc gắn ô nguồn ở y=4. Chỉ rót ở "đỉnh đoạn
        // mở" thì đỉnh đoạn duy nhất là hàng y=9 — mà y=9 toàn trứng, nên cả bàn
        // KHÔNG rót được viên nào: ăn hết 32 viên có sẵn là chết, mục tiêu 50 lá
        // thư dừng ở 2.
        //
        // ══ BỆ MÁY NGHIỀN LÀ TRẦN, KHÔNG PHẢI Ô MỞ ══
        //
        // `open()` chỉ nói ô đó có tồn tại không, nên một ô đang bị bệ máy nghiền
        // chiếm vẫn tính là "mở" và ô ngay dưới nó không được coi là đỉnh đoạn.
        // Bệ máy là vật cản DUY NHẤT không bao giờ biến mất (hp 99, near:false,
        // _hit bỏ qua nó), nên khoang nằm dưới nó bị bịt VĨNH VIỄN: màn 148 có 45
        // khúc gỗ và 45 ô cỏ nằm dưới hàng bệ máy y=5, phá hết gỗ rồi là khoang
        // rỗng trơ, không viên nào vào lại được, mấy ô cỏ ở hai cột mép chỉ còn
        // trông vào việc lái đúng hoả tiễn dọc vào đó — mô phỏng 3000 nước vẫn
        // dừng ở 49/54.
        // Coi bệ máy là TRẦN thì ô dưới nó thành đỉnh đoạn và được rót viên, y
        // như mọi khoang kín khác. Chỉ áp cho bệ máy: các vật cản còn lại đều phá
        // được, khoang dưới chúng tự thông khi chúng vỡ.
        // ══ TRẦN = MỌI THỨ VIÊN MỚI KHÔNG CHUI QUA ĐƯỢC ══
        //
        // Bản trước chỉ coi bệ máy nghiền là trần, vì lúc đó em mới thấy đúng
        // một khoang chết (màn 148). Bộ soi tools/rm_board_audit.js chạy 200 màn
        // thì ra 109 màn thủng lỗ — nghĩa là cái lỗ hổng rộng hơn nhiều so với
        // một con vật cản.
        //
        // Suy ra từ chính thứ tự trong hàm này: bước 1 đã kéo mọi viên RƠI ĐƯỢC
        // xuống hết mức. Nên tới bước 3, ô ngay trên một ô rỗng chỉ có thể là
        // rỗng nốt, hoặc là một VẬT ĐỨNG YÊN. Rỗng thì vòng lặp tự xử ở vòng
        // trên (y chạy từ trên xuống). Còn vật đứng yên thì không viên nào chui
        // qua được — khoang bên dưới nó chính là một khoang riêng, và nếu không
        // rót thì nó cạn dần rồi trơ ra: đúng cái "hàng trắng ở giữa, bên dưới
        // hết nước mà bên trên phá không rơi xuống" chủ dự án gặp.
        //
        // Rèm cũng vậy: dưới rèm là khoá cứng, bước 1 và bước 2 đều `break` ở
        // đó, nên ô dưới rèm cũng là đỉnh của một khoang.
        //
        // Vật cản PHÁ ĐƯỢC mà rót ở dưới thì có sao không? Không. Lúc nó vỡ,
        // khoang trên và khoang dưới nhập lại, trọng tải bên trên rơi xuống nếu
        // còn chỗ — mà lúc đó dưới đã đầy nên chẳng ai phải rơi. Bàn cờ không
        // bao giờ có nhiều viên hơn số ô.
        var ceiling = function (self, cx, cy) {
            if (!self.open(cx, cy)) return true;      // ngoài lưới hoặc ô chết
            if (self.veiled(cx, cy)) return true;     // dưới rèm là khoang riêng
            var c = self.cells[self.idx(cx, cy)];
            return !!(c && !c.fall);                  // vật đứng yên = trần
        };
        for (x = 0; x < this.w; x++) {
            for (y = this.h - 1; y >= 0; y--) {
                if (!this.open(x, y)) continue;
                if (!ceiling(this, x, y + 1) && !this.spawner[this.idx(x, y)]) continue;
                if (!this._canRefill(x, y)) continue;
                if (this.cells[this.idx(x, y)] || this.veiled(x, y)) continue;
                var it = this._spawnItem(x, y);
                // Đánh dấu "vừa rót ở nhịp này". _calmRefill được phép đổi màu
                // những viên này SAU khi chúng rơi xong, trước khi dò bộ ba.
                it._fresh = true;
                this.cells[this.idx(x, y)] = it;
                // Đoạn trên cùng rơi từ ngoài mép lưới; đoạn trong lòng bàn rơi
                // từ đúng ô tường ngay trên nó cho khỏi bay xuyên qua khoang trên.
                ph.add.push({ x: x, y: y, item: it,
                              from: (y === this.h - 1) ? (this.h + 1) : (y + 1) });
                moved = true;
            }
        }
        return moved;
    };

    /**
     * Cột này có được tái sinh từ trên không? HIỆN TẠI: cột nào cũng có.
     *
     * Trường FillType trong file màn (mà bộ chuyển đổi gói thành cờ `spawner`)
     * KHÔNG phải cờ "ô nguồn" như em tưởng lúc đầu — màn 60 gắn cờ đúng vào bốn
     * cột toàn vật cản, còn bốn cột chơi được thì không có cờ nào. Suy ra nó là
     * "ô này do bộ Set mấy lấp", chuyện khác hẳn.
     *
     * Chặn tái sinh theo cờ đó làm cột không cờ rỗng vĩnh viễn: bàn cờ thủng một
     * mảng đen không bao giờ đầy lại. Mô phỏng 1600 ván bắt 177 lần.
     *
     * Bản gốc còn có "bàn trên" cho vật phẩm đi ngang phía trên lưới rồi rơi
     * xuống cột nào thiếu — hiệu ứng cuối cùng đúng bằng "cột nào cũng tái
     * sinh". Nên để nguyên hàm này (chứ không xoá) cho lần sau giải mã được
     * FillType thì siết lại một chỗ.
     */
    RMBoard.prototype._canRefill = function (x, top) {
        return true;
    };

    /**
     * ══ VAN CHẶN NGẬP VẬT CẢN (MaxItemCounts) ══
     *
     * Bản gốc có sẵn trường `MaxItemCounts` trong FTiledSet (slot 22, cặp
     * Id/MaxCount) — đúng nghĩa "trên bàn không được có quá N con loại này".
     * Trong 200 màn chỉ MỘT màn khai nó (màn 172), nên nếu chỉ đọc trường đó
     * thì 199 màn còn lại vẫn không có van nào.
     *
     * Mà van thì bắt buộc phải có. Màn 70 là bằng chứng: bộ sinh khai Set1
     * (2 màu) tỉ lệ 1 và Set2 (trứng) tỉ lệ 1 — tức MỘT NỬA số viên rót xuống
     * là trứng. Bàn mở màn kín đặc 32 cánh quạt + 49 tượng cú, không có lấy
     * một viên màu; mọi viên màu đều phải rơi từ trên xuống, và cứ một viên
     * màu thì kèm một quả trứng. Đo bằng tools/rm_move_audit.js: tới nước thứ
     * 19 trên bàn đã 42 trứng / 27 viên màu, hasMove() false, shuffle() bó tay
     * (nó chỉ hoán vị viên MÀU, mà màn này đúng 2 màu nên xáo kiểu nào cũng
     * hoặc ăn sẵn hoặc bí). Người chơi thua một ván họ không đánh sai.
     *
     * Nên: khai thì theo khai; không khai thì trần mặc định = MỘT PHẦN BA số ô
     * MỞ của bàn cho mỗi LOẠI vật (không phải mỗi bộ). Một phần ba là chỗ mà
     * bàn vẫn còn hai phần ba để xoay xở.
     *
     * Đo lại cả 200 màn (10 lượt/màn) trước và sau khi lắp van, số nước cần ở
     * mức trung vị đứng yên gần như toàn bộ; chỉ 4 màn 24, 85, 148, 166 bị cắt
     * cái ĐUÔI xui rủi — ví dụ màn 166 p90 tụt 46 -> 28, còn p50 chỉ 31 -> 22.
     * Tức van không làm màn nào dễ đi ở nước đánh bình thường, nó chỉ chặn
     * đúng những ván mà bộ sinh rót dồn vật cản tới mức bàn tự chết. KHÔNG
     * phải "mọi màn giữ nguyên y hệt" — 4 màn trên có đổi, và đó là đổi đúng
     * hướng (xem ghi chú mục 10.21 tài liệu).
     *
     * Vật ĐẶT SẴN trên sơ đồ không bị trần này đụng tới — trần chỉ gác cửa bộ
     * sinh, tức chỉ hỏi lúc _spawnItem sắp rót thêm.
     */
    RMBoard.prototype._tooMany = function (id) {
        var made = this._fromTiled(id);
        if (!made || made.kind !== 'obstacle') return false;
        if (this._openCells === undefined) {
            var o = 0;
            for (var k = 0; k < this.n; k++) if (!this.blocked[k]) o++;
            this._openCells = o;
        }
        var cap = (this._maxItem && this._maxItem[made.ob] !== undefined)
                ? this._maxItem[made.ob]
                : Math.floor(this._openCells / 3);
        var live = 0;
        for (var i = 0; i < this.n; i++) {
            var it = this.cells[i];
            if (it && it.kind === 'obstacle' && it.ob === made.ob) live++;
        }
        return live >= cap;
    };

    RMBoard.prototype._spawnItem = function (x, y) {
        // Bốc một vé từ bình CỦA CỘT NÀY (dựng theo CreateRatio + TargetColumns
        // của màn, xem ctor). Vé `null` = viên màu. KHÔNG rót cứng 6% như
        // trước: tỉ lệ là dữ liệu của từng màn, và ở màn ít màu nó chính là
        // cái hãm chuỗi nổ lại.
        var bin = this._pools[x] || this._pools[0];
        var id = bin[Math.floor(Math.random() * bin.length)];
        var made;
        if (id !== null && id !== undefined && !this._tooMany(id)) {
            made = this._fromTiled(id);
            if (made) return made;
        }
        var c = this._safeColor(x, y, true);
        if (c >= 0) return _mkColor(c);
        // Không tồn tại màu nào rót vào đây mà không thành bộ ngay (màn một
        // màu là luôn luôn thế). Rót vật phụ vào chỗ này chứ đừng rót bừa viên
        // màu: vật phụ không ăn được nên nó CHẶN chuỗi, đúng cách bản gốc dùng
        // đồng xu ở màn 160. Không có vật phụ thì mới chịu rót bừa.
        if (this._extra.length) {
            made = this._fromTiled(this._extra[Math.floor(Math.random() * this._extra.length)]);
            if (made) return made;
        }
        return _mkColor(this._rndColor());
    };

    /**
     * Chọn màu cho viên MỚI sao cho nó không tự tạo thành bộ ngay tại chỗ sinh.
     *
     * Không phải làm đẹp — đây là thứ chặn bàn cờ khỏi tự quay vòng vô tận. Màn
     * chỉ có 2-3 màu (màn 60 đúng 2 màu) mà rải màu ngẫu nhiên thì gần như chắc
     * chắn viên vừa sinh đã ăn được, nổ, lại sinh, lại ăn... Mô phỏng cho thấy
     * bàn thrash tới cạn bộ đếm rồi dừng lại khi vẫn còn thủng lỗ.
     *
     * Bộ ba do RƠI mà thành thì vẫn giữ nguyên — đó là chuỗi combo, thứ người
     * chơi thích. Chỉ chặn đúng bộ ba sinh ra tại ô nguồn.
     */
    RMBoard.prototype._safeColor = function (x, y, strict) {
        var pool = this.colors.slice();
        for (var i = pool.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var t = pool[i]; pool[i] = pool[j]; pool[j] = t;
        }
        var self = this;
        var col = function (xx, yy) {
            var it = self.at(xx, yy);
            return (it && it.kind === 'color') ? it.color : -1;
        };
        for (var k = 0; k < pool.length; k++) {
            var c = pool[k];
            if (col(x - 1, y) === c && col(x - 2, y) === c) continue;
            if (col(x + 1, y) === c && col(x + 2, y) === c) continue;
            if (col(x - 1, y) === c && col(x + 1, y) === c) continue;
            if (col(x, y - 1) === c && col(x, y - 2) === c) continue;
            // Hình vuông 2x2 cũng là bộ ăn được nên phải né luôn, không thì màn
            // 2 màu vẫn thrash y như cũ.
            if (col(x - 1, y) === c && col(x - 1, y - 1) === c && col(x, y - 1) === c) continue;
            if (col(x + 1, y) === c && col(x + 1, y - 1) === c && col(x, y - 1) === c) continue;
            return c;
        }
        // `strict` = người gọi muốn biết "có màu nào an toàn không", để nếu
        // không thì rót VẬT PHỤ thay vì rót bừa một viên tự thành bộ. Cần cho
        // màn một màu (màn 160): ở đó không tồn tại màu an toàn nào, rót bừa là
        // chuỗi nổ tự nuôi nhau tới cạn bộ đếm.
        return strict ? -1 : this._rndColor();
    };

    /**
     * Đặt màu `c` vào ô (x,y) thì có thành bộ ăn được không?
     *
     * Khác _safeColor ở chỗ nó xét ĐỦ BỐN PHÍA. _safeColor chạy lúc viên mới
     * vừa sinh ở đỉnh cột nên phía trên chắc chắn rỗng, chỉ cần nhìn xuống và
     * nhìn ngang. Còn hàm này chạy lúc viên đã RƠI XONG, trên đầu nó đã có
     * viên khác, nên bỏ hướng nào là sót bộ đó.
     */
    RMBoard.prototype._wouldMatch = function (x, y, c) {
        var self = this;
        var col = function (xx, yy) {
            if (xx === x && yy === y) return c;                 // ô đang thử
            if (!self.inside(xx, yy) || self.veiled(xx, yy)) return -1;
            var it = self.at(xx, yy);
            return (it && it.kind === 'color') ? it.color : -1;
        };
        var i, run;

        run = 1;
        for (i = x - 1; col(i, y) === c; i--) run++;
        for (i = x + 1; col(i, y) === c; i++) run++;
        if (run >= 3) return true;

        run = 1;
        for (i = y - 1; col(x, i) === c; i--) run++;
        for (i = y + 1; col(x, i) === c; i++) run++;
        if (run >= 3) return true;

        // Ô này có thể là bất kỳ góc nào trong bốn góc của hình vuông 2x2.
        for (var dx = -1; dx <= 0; dx++) {
            for (var dy = -1; dy <= 0; dy++) {
                if (col(x + dx, y + dy) === c && col(x + dx + 1, y + dy) === c &&
                    col(x + dx, y + dy + 1) === c && col(x + dx + 1, y + dy + 1) === c) return true;
            }
        }
        return false;
    };

    /**
     * ══ VIÊN MỚI RÓT XUỐNG THÌ KHÔNG ĐƯỢC TỰ ĂN ══
     *
     * Đây là chỗ sinh ra cái "nổ rơi liên tục rồi nổ, rất lâu" chủ dự án gặp.
     *
     * Bộ soi 200 màn đo được: một nước đi đẻ ra tới 810 nhịp (p99 = 94), tức
     * người chơi bấm một cái rồi ngồi nhìn gần ba phút không làm gì được. Dò
     * bằng scratchpad/rm_probe.js ra thủ phạm: màn 60 chỉ có ĐÚNG HAI MÀU
     * (c:[1,3]), nên viên rót ngẫu nhiên rơi xuống là gần như chắc chắn nằm
     * cạnh hai viên cùng màu -> thành bộ -> nổ -> rót tiếp -> lại thành bộ.
     * Vòng `guard < 80` của _settle CẠN SẠCH mỗi lần, năm lần lồng nhau.
     *
     * _safeColor đã chặn được một nửa: nó né bộ ba NGAY TẠI Ô NGUỒN. Nhưng
     * viên sinh ở đỉnh cột rồi RƠI mấy bậc, và chỗ nó dừng lại mới là chỗ
     * thành bộ. Nên phải soi lại một lần nữa sau khi trọng lực đã lắng.
     *
     * Chỉ đổi màu viên VỪA RÓT ở nhịp này (`_fresh`), và mọi chuyện xảy ra
     * TRƯỚC khi lớp vẽ nhìn thấy gì: swap() dựng xong toàn bộ danh sách nhịp
     * rồi mới trả về, `ph.add` giữ THAM CHIẾU tới chính viên đó nên lúc vẽ nó
     * đọc màu cuối. Người chơi không bao giờ thấy viên đổi màu giữa chừng.
     *
     * Bộ ba do viên CŨ rơi vào nhau mà thành thì KHÔNG đụng tới — đó là chuỗi
     * combo, phần thưởng cho nước đi hay, thứ phải giữ.
     *
     * Bàn 2 màu có lúc không còn màu nào an toàn: khi đó trả về nguyên màu cũ
     * và chấp nhận chuỗi. Trần `guard < 80` vẫn là lưới an toàn cuối.
     */
    RMBoard.prototype._calmRefill = function () {
        var i, k, x, y, it;

        for (var pass = 0; pass < 6; pass++) {
            var m = this.findMatches();
            if (!m.length) break;
            var changed = false;
            for (i = 0; i < m.length; i++) {
                var cells = m[i].cells;
                for (k = 0; k < cells.length; k++) {
                    x = cells[k].x; y = cells[k].y;
                    it = this.cells[this.idx(x, y)];
                    if (!it || !it._fresh || it.kind !== 'color') continue;
                    var pool = this.colors.slice();
                    for (var a = pool.length - 1; a > 0; a--) {
                        var b = Math.floor(Math.random() * (a + 1));
                        var t = pool[a]; pool[a] = pool[b]; pool[b] = t;
                    }
                    var picked = -1;
                    for (a = 0; a < pool.length; a++) {
                        if (pool[a] === it.color) continue;
                        if (!this._wouldMatch(x, y, pool[a])) { picked = pool[a]; break; }
                    }
                    if (picked < 0) continue;
                    it.color = picked;
                    changed = true;
                    break;                    // phá được một viên là bộ này tan
                }
            }
            if (!changed) break;
        }

        for (i = 0; i < this.cells.length; i++) {
            if (this.cells[i] && this.cells[i]._fresh) this.cells[i]._fresh = false;
        }
    };

    // ── Trạng thái ván ──────────────────────────────────────────────────────
    RMBoard.prototype.done = function () {
        for (var i = 0; i < this.goals.length; i++) {
            if (this.goals[i].got < this.goals[i].need) return false;
        }
        return true;
    };

    RMBoard.prototype.failed = function () { return this.moves <= 0 && !this.done(); };

    /** Còn nước đi nào ăn được không? Không có thì phải xáo bàn (không trừ nước). */
    RMBoard.prototype.hasMove = function () {
        for (var y = 0; y < this.h; y++) {
            for (var x = 0; x < this.w; x++) {
                if (!this.swappable(x, y)) continue;
                var it = this.cells[this.idx(x, y)];
                if (it.kind === 'special') return true;
                if (this._tryVirtual(x, y, x + 1, y)) return true;
                if (this._tryVirtual(x, y, x, y + 1)) return true;
            }
        }
        return false;
    };

    /**
     * Tìm MỘT nước đi ăn được để đem đi nháy cho người chơi xem.
     *
     * Trả `{x1,y1,x2,y2}` = cặp ô cần quẹt, hoặc `{x1,y1}` (không có x2) khi thứ
     * cần chỉ là một vật đặc biệt đứng sẵn trên bàn — chạm thẳng vào nó là nổ,
     * không phải quẹt đi đâu cả.
     *
     * Cùng cách duyệt với hasMove() nhưng có hai khác biệt cố ý:
     *
     *   - Nước QUẸT được ưu tiên hơn vật đặc biệt. hasMove() gặp vật đặc biệt là
     *     thoát ngay vì nó chỉ cần biết "còn nước hay không". Gợi ý mà cứ chỉ vào
     *     quả TNT thì người chơi học được đúng một điều là "bấm vào bom", trong
     *     khi cái họ đang bí là không thấy bộ ba nào.
     *   - Bắt đầu từ hàng DƯỚI. Nước ở dưới làm cả cột trên rơi xuống nên hay
     *     kéo theo chuỗi ăn, và mắt người chơi cũng đang ở nửa dưới bàn.
     *
     * Trả null nếu bàn thật sự không còn nước — lúc đó _onSettled đã xáo bàn
     * trước rồi, gợi ý không có việc gì để làm.
     */
    RMBoard.prototype.findHint = function () {
        var sp = null, mv;
        for (var y = 0; y < this.h; y++) {
            for (var x = 0; x < this.w; x++) {
                if (!this.swappable(x, y)) continue;
                var it = this.cells[this.idx(x, y)];
                if (it.kind === 'special' && !sp) sp = { x1: x, y1: y };
                mv = this._tryVirtual(x, y, x + 1, y, true);
                if (mv) return { x1: x, y1: y, x2: x + 1, y2: y, cells: mv };
                mv = this._tryVirtual(x, y, x, y + 1, true);
                if (mv) return { x1: x, y1: y, x2: x, y2: y + 1, cells: mv };
            }
        }
        return sp;
    };

    /**
     * ══ PHẢI HỎI CẢ HAI ĐẦU, KHÔNG PHẢI MỘT ══
     *
     * Bản cũ chỉ hỏi `swappable(x2,y2)`. Nhưng swap() thì hỏi CẢ HAI:
     *   if (!this.swappable(x1,y1) || !this.swappable(x2,y2)) return null;
     * Lệch nhau một vế thôi mà thành ra bộ đếm nước đi nhìn thấy hàng loạt nước
     * mà người chơi kéo vào thì bị trả về null.
     *
     * Đo trên màn 160: _tryVirtual đếm 33 nước, thực tế swap() nhận 0 — cả 33
     * nước đều là "trao viên màu với đồng xu", mà đồng xu là vật cản nên
     * swappable() trả false. Hậu quả dây chuyền, cả ba chỗ dùng hàm này:
     *   • hasMoves()  tưởng bàn còn nước nên KHÔNG xáo → bàn chết cứng
     *   • _hint()     chỉ vào một nước không kéo được (#484 gợi ý sai)
     *   • shuffle()   nghiệm thu ván xáo bằng thước đo hỏng
     *
     * `want` = true thì thay vì trả true, trả về MẢNG Ô của bộ sẽ ăn được — thứ
     * gợi ý cần để nháy cả cụm chứ không chỉ hai viên phải quẹt (#491). Mảng
     * luôn khác rỗng khi có nước, nên chỗ nào đang dùng làm điều kiện đúng/sai
     * vẫn chạy y như cũ.
     */
    RMBoard.prototype._tryVirtual = function (x1, y1, x2, y2, want) {
        if (!this.swappable(x1, y1) || !this.swappable(x2, y2)) return false;
        var i1 = this.idx(x1, y1), i2 = this.idx(x2, y2);
        var a = this.cells[i1], b = this.cells[i2];
        this.cells[i1] = b; this.cells[i2] = a;
        var ms = this.findMatches();
        this.cells[i1] = a; this.cells[i2] = b;
        if (!ms.length) return false;
        if (!want) return true;

        // Chỉ lấy bộ nào THẬT SỰ đi qua một trong hai ô vừa tráo. Bàn có thể
        // đang ôm sẵn một bộ khác ở góc kia (chuỗi chưa lắng, hoặc ô dưới rèm
        // vừa mở) — nháy nhầm vào đó là chỉ người chơi đi một nước vô nghĩa.
        var out = [], i, j, g;
        for (i = 0; i < ms.length; i++) {
            g = ms[i].cells;
            var hit = false;
            for (j = 0; j < g.length; j++) {
                if ((g[j].x === x1 && g[j].y === y1) ||
                    (g[j].x === x2 && g[j].y === y2)) { hit = true; break; }
            }
            if (hit) for (j = 0; j < g.length; j++) out.push(g[j]);
        }
        return out.length ? out : true;
    };

    /**
     * Xáo lại mọi viên MÀU (vật cản đứng yên). Trả về true nếu xáo ra được nước.
     *
     * Bản đầu chỉ xáo ngẫu nhiên rồi cầu may "không có bộ nào sẵn VÀ còn nước";
     * đo 20 lần trên cả 200 màn thì hỏng 571/4000 lượt, riêng màn 60 và 120 hỏng
     * 20/20. Lưới nhỏ ít màu thì một lần xáo ngẫu nhiên gần như luôn lỡ xếp ra
     * một bộ ba, nên xáo lại từ đầu bao nhiêu lần cũng thế. Mũ hề vì vậy hay bấm
     * xong không có gì xảy ra.
     *
     * Cách chữa: xáo một lần rồi VÁ TẠI CHỖ — thấy bộ nào thì nhấc một viên
     * trong bộ đó đổi với một viên tự do bất kỳ, lặp tới khi bàn sạch. Vá hỏng
     * mới xáo lại từ đầu.
     */
    RMBoard.prototype.shuffle = function () {
        var i, j, t, pos = [], items = [], free = [];
        for (i = 0; i < this.n; i++) {
            var it = this.cells[i];
            free.push(false);
            if (it && it.kind === 'color' && !this.honey[i] && !this.curtain[i]) {
                pos.push(i); items.push(it); free[i] = true;
            }
        }
        // Dưới bốn viên tự do thì xáo kiểu gì cũng như cũ.
        if (pos.length < 4) return false;
        var keep = items.slice();

        for (var pass = 0; pass < 24; pass++) {
            for (i = items.length - 1; i > 0; i--) {
                j = Math.floor(Math.random() * (i + 1));
                t = items[i]; items[i] = items[j]; items[j] = t;
            }
            for (i = 0; i < pos.length; i++) this.cells[pos[i]] = items[i];

            for (var fix = 0; fix < 400; fix++) {
                var ms = this.findMatches();
                if (!ms.length) break;
                var cs = ms[0].cells;
                var c = cs[Math.floor(Math.random() * cs.length)];
                var a = this.idx(c.x, c.y);
                // Viên trong bộ có thể đang dính mật (findMatches vẫn tính nó)
                // — cái đó không được phép nhấc đi.
                if (!free[a]) { a = pos[Math.floor(Math.random() * pos.length)]; }
                var b = pos[Math.floor(Math.random() * pos.length)];
                if (a === b) continue;
                t = this.cells[a]; this.cells[a] = this.cells[b]; this.cells[b] = t;
            }

            if (this.findMatches().length) continue;
            if (this.hasMove()) return true;

            // Bàn sạch nhưng bí: thử vài cặp đổi chỗ để ép ra một nước.
            for (var k = 0; k < 150; k++) {
                var p = pos[Math.floor(Math.random() * pos.length)];
                var q = pos[Math.floor(Math.random() * pos.length)];
                if (p === q) continue;
                t = this.cells[p]; this.cells[p] = this.cells[q]; this.cells[q] = t;
                if (!this.findMatches().length && this.hasMove()) return true;
                t = this.cells[p]; this.cells[p] = this.cells[q]; this.cells[q] = t;
            }
        }

        /**
         * ══ LỐI THOÁT: GIEO LẠI MÀU, KHÔNG CHỈ HOÁN VỊ ══
         *
         * Hai vòng trên chỉ XÁO CHỖ, tức là giữ nguyên cái túi màu đang có. Có
         * những túi màu mà xáo kiểu gì cũng không ra nước — ví dụ mỗi màu còn
         * đúng một viên, hoặc số viên tự do bị các vật cản cắt thành mấy mẩu rời
         * mà mẩu nào cũng ngắn hơn ba ô. Lúc đó xáo 24 lần hay 2400 lần đều thua,
         * và _onSettled coi như bàn chết rồi bắt người chơi THUA một ván mà họ
         * không hề đánh sai.
         *
         * Nên bước cuối là gieo lại màu từng ô (_safeColor tự né bộ ăn sẵn) chứ
         * không hoán vị nữa — bản gốc cũng rải lại chứ không xáo, xem chú thích
         * ở _clearStartMatches. Gieo xong còn bí thì ĐẶT THẲNG một nước đi vào
         * bàn (_plantMove), lúc đó chỉ trả false khi bàn không còn nổi ba ô tự do
         * đứng cạnh nhau — nghĩa là bó tay thật.
         */
        for (var pass2 = 0; pass2 < 40; pass2++) {
            for (i = 0; i < pos.length; i++) {
                var pp = pos[i];
                this.cells[pp].color = this._safeColor(pp % this.w, Math.floor(pp / this.w));
            }
            if (this.findMatches().length) continue;
            if (this.hasMove()) return true;
            if (this._plantMove(free)) return true;
        }

        // Xáo không nổi thì trả bàn về đúng như trước, không để lại bàn dở dang.
        for (i = 0; i < pos.length; i++) this.cells[pos[i]] = keep[i];
        return false;
    };

    /**
     * Đặt THẲNG một nước đi vào bàn: ba ô tự do xếp hình chữ L (hai ô thẳng hàng
     * + một ô lệch một bước ở đầu kia) cùng một màu. Kéo ô lệch vào hàng là ăn.
     *
     * Chỉ gọi khi mọi cách gieo/xáo đã thua — nó cố ý can thiệp vào màu của bàn,
     * nhưng đổi lại người chơi không bị xử thua vì một bàn cờ chết.
     * `free` là mảng cờ (theo chỉ số ô) của những ô ĐƯỢC PHÉP đụng: viên màu
     * không dính mật, không dưới rèm.
     */
    RMBoard.prototype._plantMove = function (free) {
        var self = this;
        var ok = function (x, y) {
            return self.inside(x, y) && free[self.idx(x, y)];
        };
        var spots = [], x, y;
        for (y = 0; y < this.h; y++) {
            for (x = 0; x + 2 < this.w; x++) {
                if (!ok(x, y) || !ok(x + 1, y) || !ok(x + 2, y)) continue;
                if (ok(x + 2, y + 1)) spots.push([[x, y], [x + 1, y], [x + 2, y + 1]]);
                if (ok(x + 2, y - 1)) spots.push([[x, y], [x + 1, y], [x + 2, y - 1]]);
            }
        }
        for (y = 0; y + 2 < this.h; y++) {
            for (x = 0; x < this.w; x++) {
                if (!ok(x, y) || !ok(x, y + 1) || !ok(x, y + 2)) continue;
                if (ok(x + 1, y + 2)) spots.push([[x, y], [x, y + 1], [x + 1, y + 2]]);
                if (ok(x - 1, y + 2)) spots.push([[x, y], [x, y + 1], [x - 1, y + 2]]);
            }
        }
        for (var i = spots.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var s = spots[i]; spots[i] = spots[j]; spots[j] = s;
        }
        for (var k = 0; k < spots.length; k++) {
            var g = spots[k];
            var it0 = this.cells[this.idx(g[0][0], g[0][1])];
            var it1 = this.cells[this.idx(g[1][0], g[1][1])];
            var it2 = this.cells[this.idx(g[2][0], g[2][1])];
            var old = [it0.color, it1.color, it2.color];
            for (var c = 0; c < this.colors.length; c++) {
                it0.color = it1.color = it2.color = this.colors[c];
                if (!this.findMatches().length && this.hasMove()) return true;
            }
            it0.color = old[0]; it1.color = old[1]; it2.color = old[2];
        }
        return false;
    };

    /** Gợi ý một nước đi ăn được: {x1,y1,x2,y2} hoặc null. */
    RMBoard.prototype.hint = function () {
        for (var y = 0; y < this.h; y++) {
            for (var x = 0; x < this.w; x++) {
                if (!this.swappable(x, y)) continue;
                if (this._tryVirtual(x, y, x + 1, y)) return { x1: x, y1: y, x2: x + 1, y2: y };
                if (this._tryVirtual(x, y, x, y + 1)) return { x1: x, y1: y, x2: x, y2: y + 1 };
            }
        }
        return null;
    };

    /**
     * Booster búa: đập một ô bất kỳ. Không trừ nước đi.
     *
     * Dấu fx 'hammer' để lớp vẽ biết nổ ở đâu mà bắn mảnh vụn ra — nếu không có
     * nó thì nhịp này trông y hệt một ô tự biến mất.
     */
    RMBoard.prototype.hammer = function (x, y) {
        var phases = [], ph = this._newPhase();
        ph.fx.push({ t: 'hammer', x: x, y: y });
        if (!this._hit(x, y, ph, true)) return null;
        phases.push(ph);
        this._settle(phases);
        return phases;
    };

    /**
     * Booster cung tên: quét sạch MỘT HÀNG NGANG. Không trừ nước đi.
     *
     * ══ VÌ SAO KHÔNG DÙNG LẠI dropSpecial('rh') ══
     *
     * Thả một hoả tiễn xuống ô rồi cho nó nổ thì kết quả giống nhau về mặt ô bị
     * phá, nhưng nó ĐẺ RA MỘT VẬT: nhịp có thêm bản ghi `add` với born=true, lớp
     * vẽ hiện một quả hoả tiễn ra giữa bàn rồi mới bắn. Bản gốc thì mũi tên bay
     * từ ngoài vào, không có vật nào sinh ra trên lưới. Nên gọi thẳng _hit.
     *
     * Dấu fx 'arrow' để lớp vẽ biết quét theo chiều nào mà xếp thứ tự mảnh vỡ —
     * nổ cả hàng cùng lúc thì mất hẳn cảm giác "mũi tên chạy qua".
     */
    RMBoard.prototype.clearRow = function (y) {
        if (y < 0 || y >= this.h) return null;
        var phases = [], ph = this._newPhase(), any = false, x;
        ph.fx.push({ t: 'arrow', x: 0, y: y });
        for (x = 0; x < this.w; x++) if (this._hit(x, y, ph, true)) any = true;
        if (!any) return null;
        phases.push(ph);
        this._settle(phases);
        return phases;
    };

    /** Booster pháo: quét sạch MỘT CỘT DỌC. Không trừ nước đi. */
    RMBoard.prototype.clearColumn = function (x) {
        if (x < 0 || x >= this.w) return null;
        var phases = [], ph = this._newPhase(), any = false, y;
        ph.fx.push({ t: 'cannon', x: x, y: 0 });
        for (y = 0; y < this.h; y++) if (this._hit(x, y, ph, true)) any = true;
        if (!any) return null;
        phases.push(ph);
        this._settle(phases);
        return phases;
    };

    /**
     * ══ LƯỚI AN TOÀN CUỐI: BÀN ĐÃ LẮNG MÀ VẪN CÒN BỘ ĂN ĐƯỢC ══
     *
     * _onSettled bên lớp vẽ gọi hàm này. Đúng ra không bao giờ cần tới: mọi
     * đường vào (swap / activate / hammer / clearRow / clearColumn / dropSpecial)
     * đều kết thúc bằng _settle, và _settle chỉ thoát khi findMatches() rỗng.
     * Bộ soi tools/rm_cascade_audit.js chạy 5000 ván x 200 màn, 122.039 lượt đủ
     * năm đường, không bắt được lần nào sót.
     *
     * Nhưng "không bắt được" khác "không có". Triệu chứng mà nó gây ra là thứ
     * tệ nhất trong một game match-3: ba viên cùng màu nằm xếp hàng chình ình mà
     * bàn đứng im, người chơi bấm mãi không ăn và nghĩ game hỏng (#487). Cái giá
     * để chặn hẳn chỉ là MỘT findMatches() sau mỗi nước đi — vài chục phép so
     * sánh, không đáng kể so với hoạt ảnh vừa chạy xong.
     *
     * Trần ba lần bên lớp vẽ để không thành vòng lặp vô tận nếu có ngày xuất
     * hiện một bộ ba thật sự không giải được.
     *
     * `depth = 5` chứ không phải 0: đây là phần CHỮA, không phải phần thưởng của
     * nước đi, nên cho _calmRefill siết ngay từ đời đầu (xem cổng
     * `depth + guard >= 4` trong _settle) để không kéo thêm chuỗi dài.
     */
    RMBoard.prototype.resettle = function () {
        var m = this.findMatches();
        if (!m.length) return null;
        var phases = [];
        this._resolve(m, phases, 5);
        this._settle(phases, 5);
        return phases.length ? phases : null;
    };

    /**
     * ══ LƯỢT DƯ LÚC THẮNG THÀNH ĐỒ NỔ (FARM MATCH, anh 02/11) ══
     *
     * Chỉ gọi SAU khi done(): ván đã thắng, luật không còn gì phải giữ — đây thuần là
     * màn ăn mừng. bonusPlace chọn ngẫu nhiên tối đa `n` viên MÀU đang trống trải
     * (không rèm, không mật), thay bằng tên lửa ngang / dọc / TNT ngay trong mô hình và
     * trả [{x, y, old, item}] để lớp vẽ cho tia sáng bay tới từng ô rồi đổi hình.
     * bonusFire nổ LẦN LƯỢT, mỗi quả một nhịp (từ 03/11; quả nào bị quả trước bắn
     * trúng thì đã nổ dây chuyền, bỏ qua) rồi cho bàn rơi như thường.
     */
    RMBoard.prototype.bonusPlace = function (n) {
        var free = [], x, y, it, i, j, t;
        for (y = 0; y < this.h; y++) {
            for (x = 0; x < this.w; x++) {
                it = this.at(x, y);
                if (it && it.kind === 'color' && this.open(x, y) && !this.veiled(x, y) &&
                    !this.honey[this.idx(x, y)]) free.push({ x: x, y: y, old: it });
            }
        }
        for (i = free.length - 1; i > 0; i--) {
            j = Math.floor(Math.random() * (i + 1));
            t = free[i]; free[i] = free[j]; free[j] = t;
        }
        var SP = ['rh', 'rv', 'tnt'], out = [];
        for (i = 0; i < free.length && out.length < n; i++) {
            free[i].item = _mkSpecial(SP[Math.floor(Math.random() * SP.length)]);
            this.cells[this.idx(free[i].x, free[i].y)] = free[i].item;
            out.push(free[i]);
        }
        return out;
    };

    /*
     * 03/11 (anh: "bom tặng nổ cuối ván lag do nhiều effect và chưa đã"): MỖI QUẢ MỘT NHỊP,
     * nổ lần lượt trên bàn đứng yên (chưa rơi), rồi mới cho cả bàn rơi một lượt. Trước
     * đây cả 8 quả nổ chung một nhịp: 59 ô + 10 vụ nổ dựng trong một khung (237 ms JS trên
     * BlueStacks). Quả bị quả trước bắn trúng KHÔNG nổ dây chuyền (cờ bonusWait, xem
     * _hit): đứng yên chờ nhịp của mình — đo lần đầu chỉ cho nhịp riêng mà không giữ thì
     * quả đầu kích luôn 5 quả kia (37 ô, 83 ms một khung).
     * `bonus` / `bonusK` cho lớp vẽ nhịp dồn dần + chữ khen leo bậc.
     */
    RMBoard.prototype.bonusFire = function (list) {
        var phases = [], i, f, ph;
        for (i = 0; i < list.length; i++) list[i].item.bonusWait = true;
        for (i = 0; i < list.length; i++) {
            f = list[i];
            f.item.bonusWait = false;
            if (this.cells[this.idx(f.x, f.y)] !== f.item) continue;
            ph = this._newPhase();
            ph.bonus = true;
            ph.bonusK = phases.length;
            this._fire(f.item, f.x, f.y, ph, RM_TNT_RADIUS);
            if (ph.rm.length || ph.fx.length) phases.push(ph);
        }
        if (!phases.length) return null;
        this._settle(phases);
        return phases;
    };

    /** Booster: thả một vật đặc biệt xuống ô đang có viên màu rồi kích hoạt. */
    RMBoard.prototype.dropSpecial = function (sp, x, y) {
        if (!this.open(x, y)) return null;
        var it = _mkSpecial(sp);
        var phases = [], ph = this._newPhase();
        this.cells[this.idx(x, y)] = it;
        ph.add.push({ x: x, y: y, item: it, born: true });
        this._fire(it, x, y, ph, RM_TNT_RADIUS);
        phases.push(ph);
        this._settle(phases);
        return phases;
    };

    RMBoard.OB = OB;
    return RMBoard;
})();

if (typeof module !== 'undefined' && module.exports) module.exports = RMBoard;
