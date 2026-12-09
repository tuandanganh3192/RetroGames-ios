/**
 * TriPeaks — TriPeaksBoard.js — BÀN CHƠI: vẽ, chạm, hoạt cảnh, vật phẩm, tổng kết.
 *
 * Kế thừa CardTable nên đã có sẵn nền dạ, thanh HUD (nút ✕ + tên màn + ví),
 * phím back cứng bắt ở onKeyReleased, và chỗ trừ sẵn cho banner. File này chỉ lo
 * phần riêng của TriPeaks.
 *
 * ── MỌI LUẬT NẰM Ở TriPeaksState, FILE NÀY KHÔNG BIẾT LUẬT ──────────────
 *
 * Không một dòng nào ở đây được tự quyết "lá này chơi được không". Hỏi
 * `st.canPlay(i)`, và chỉ diễn lại thứ `st.play(i)` trả về. Lý do rất cụ thể:
 * bộ sinh 200 màn chạy trên đúng TriPeaksState này để CHỨNG MINH từng màn có
 * lời giải. Bàn chơi mà tự thêm/bớt một luật là 200 chứng minh kia thành vô
 * nghĩa — đúng cái giá đã trả ở King Match (#420, #424).
 *
 * ── HÌNH HỌC TÍNH THEO cc.winSize, KHÔNG ĐÓNG CỨNG 500x800 ──────────────
 *
 * Tài liệu §6 canh lá 45x63 cho khung 500 điểm. Nhưng năm hình bàn ở đây rộng
 * từ 6 tới 12 CỘT, mà 12 cột × 45 = 540 > 500: đóng cứng con số của tài liệu là
 * hình LOW4 tràn ra ngoài màn. Nên `_measure()` suy tỉ lệ lá từ số cột và từ
 * chiều cao còn trống, kẹp trần ở 0.62 (đúng con số tài liệu) để hình bàn hẹp
 * không bị phóng to lố.
 *
 * ── BẪY ĐÃ TRÁNH (chép lại để người sửa sau không dính lại) ─────────────
 *
 *  • Không removeAllChildren() ở đâu cả — đây là Layer con, nhưng thói quen xấu
 *    lan sang scene là màn đen im lặng (memory scene-camera-removeallchildren).
 *  • Mọi DrawNode vẽ MỘT LẦN lúc dựng. Không vẽ lại mỗi khung
 *    (memory drawnode-ve-lai-moi-khung-lam-crash → SIGSEGV giữa ván).
 *  • cc.RepeatForever luôn nằm NGOÀI CÙNG (memory cc-repeatforever-ngoai-cung).
 *  • Lá bay dùng cc.easeSineOut, KHÔNG cc.easeBounceOut (nảy ngược 25%).
 *  • drawCircle có BẢY tham số (memory drawcircle-bay-tham-so).
 *  • Không drawSolidPoly (JSB không có) — tô bằng drawPoly.
 *  • cc.log sống trong bản release, nên mọi log ở đây mở đầu bằng "TP:".
 */

/* global cc, ccui, CardTable, CardSprite, CardAssets, CardProfile, CardAds,
          CardBot, CardDefs, TriPeaksDefs, TriPeaksLevels, TriPeaksState, CasualAds, MyGameAds */

// Dai diem/day ngay duoi HUD. 19/09: HINT va AUTO da roi khoi dai nay (HINT
// xuong hang vat pham, AUTO bo han) nen no chi con chua DIEM va so day.
var TP_STAT_H = 44;

// Dai vat pham sat day (tren banner). 19/09 lan 2 (anh: "bo item extra cards,
// day 4 item thanh 1 hang"): bon mon vua dung MOT hang - hai hang la de danh
// cho nam mon, ma mon thu nam da bi bo.
var TP_BOOST_ROW = 62;
var TP_BOOST_H = TP_BOOST_ROW + 16;

// Khoang nang bo bai len khoi hang vat pham (19/09, anh: "day bo bai cao len").
// Khi hang vat pham con hai hang thi chinh no da day bo bai len; nay ve mot
// hang, phai neu ro con so do ra day chu khong de no am trong chieu cao hang
// nut - khong thi lan sau ai sua hang nut la bo bai tut xuong theo.
var TP_PILE_LIFT = 40;

// Lề trái/phải của hàng đáy bàn.
var TP_MARGIN = 15;

/**
 * Bước tầng theo CHIỀU CAO LÁ. Tài liệu §6 ghi 34 điểm trên lá cao 63 = 0.54.
 *
 * Giữ dạng TỈ LỆ chứ không phải số điểm cố định: lá co lại theo số cột (LOW4 12
 * cột ra lá cao 55), mà bước tầng đứng yên thì hai tầng rời hẳn nhau, nhìn
 * không ra là chồng lên nhau nữa.
 */
var TP_STEP = 0.54;

/**
 * Trần bước tầng.
 *
 * Bàn dọc 487x865 chỉ dùng hết ~26% chiều cao vùng chơi ở bước 0.54 (đo trên
 * máy, hình LOW4: tháp cao 111 điểm trong 657 điểm chỗ trống). Chiều cao thì
 * thừa mứa còn bề ngang thì cắn — nên khi còn chỗ dọc thì NỚI bước tầng ra cho
 * tháp cao lên, chứ giữ 0.54 cứng là tự bỏ chỗ.
 *
 * 0.72 là chặn: trên nữa thì hai tầng gần như rời nhau, mà quan hệ "lá này bị
 * HAI lá dưới đè" phải nhìn thấy được chứ không phải tra bảng COVERS mới biết.
 */
var TP_STEP_MAX = 0.72;

/**
 * Bước CỘT theo bề ngang lá: hai lá cạnh nhau trong cùng một hàng chồng lên
 * nhau 26%.
 *
 * Bản đầu để cột rộng đúng một lá (không chồng). Nghe thì sạch, nhưng hình LOW4
 * có 12 cột: 12 lá không chồng trong 457 điểm ra lá rộng 38 điểm, cao 53 — bé
 * hơn cả lá Klondike, mà bên dưới còn 500 điểm trống không ai dùng. Bề ngang là
 * ràng buộc DUY NHẤT cắn ở đây, nên nhường nó vài phần trăm là lá to lên ngay.
 *
 * Chồng về phía nào thì an toàn: trong một hàng, ô chỉ số lớn nằm bên phải và vẽ
 * ĐÈ lên ô bên trái (thứ tự addChild theo chỉ số) — tức phần bị che luôn là RÌA
 * PHẢI của lá bên trái. Số/nút ở góc TRÊN-TRÁI nên không mất chữ nào. Cũng vì
 * vậy `_tapAt` duyệt ngược chỉ số, khớp đúng thứ tự vẽ.
 *
 * Hàng trên (GX lệch 0.5) không bị ảnh hưởng: nó nằm CAO hơn một bước tầng, hai
 * lá hàng dưới chỉ liếm được dải đáy ~20 điểm của nó.
 */
var TP_PITCH = 0.74;

/**
 * Trần tỉ lệ lá.
 *
 * Tài liệu §6 ghi 0.62 (0.62 x 72 = 45 điểm). Đo trên máy thì con số đó là TRẦN
 * CỦA HÌNH RỘNG NHẤT chứ không phải trần chung: nó suy từ hàng đáy 10 lá của
 * CLASSIC. Đóng cứng 0.62 cho cả năm hình là hình DIAMOND (chỉ 6 cột) cũng bị
 * kẹp xuống 0.62, ra một cái tháp 231 điểm nằm giữa 600 điểm chỗ trống — bàn
 * trông như vẽ nhầm tỉ lệ.
 *
 * Nên trần ở đây nới lên 0.80 và để hai ràng buộc THẬT (bề ngang `sW`, chiều cao
 * `sV` trong `_measure`) tự chặn. Hình rộng vẫn ra đúng cỡ cũ vì `sW` cắn
 * trước; hình hẹp mới nở ra được. 0.80 là chặn cuối để lá không to quá tầm
 * ngón tay trên máy màn dài.
 */
var TP_MAX_SCALE = 0.80;

var TP_DEAL_STEP = 0.13;   // nhip giua hai TANG luc chia bai (18/09)

var TP_MOVE_DUR = 0.18;    // lá bay lên bãi

// Nut choi lai o goc phai dai chi so (19/09).
// 19/09 lan 2 (anh: "btn new cho dai ra, to hon 1 chut va hien la Restart
// level"): 74x32 -> 168x36. "NEW" ba ky tu thi phai doan; "RESTART LEVEL" thi
// khong con gi de doan - va day la nut duy nhat o dai chi so nen no co cho.
var TP_REPLAY_W = 168;
var TP_REPLAY_H = 36;

// Dai chu dan cua WILD, nam sat chan thap (19/09).
var TP_TIP_H = 30;

/**
 * Vẽ một NGÔI SAO NĂM CÁNH vào một DrawNode có sẵn.
 *
 * Mười đỉnh xen kẽ bán kính ngoài/trong, tô bằng `drawPoly` — `drawSolidPoly`
 * KHÔNG tồn tại trong JSB (memory jsb-khong-co-drawsolidpoly): gọi nó là ném lỗi
 * câm trong bản release, đúng con bệnh đã làm Two Cars mất xe.
 *
 * Khai ở phạm vi toàn cục (file này nạp trước Map và Lobby) vì cả bảng tổng kết
 * lẫn ô bản đồ lẫn sảnh đều cần sao. Nhận DrawNode có sẵn chứ không tự tạo: một
 * ô bản đồ có 3 sao, tạo 3 DrawNode cho mỗi ô là 600 DrawNode khi cuộn hết bảng.
 */
function tpDrawStar(dn, cx, cy, r, col) {
    // 18/09 (anh: sao trong ki di): ban cu dua ca 10 dinh vao MOT drawPoly.
    // Da giac ngoi sao LOM, ma drawPoly to theo quat tu dinh dau - hinh ra la
    // mot cai chong chong meo chu khong phai ngoi sao. Cung ho hang voi
    // memory jsb-khong-co-drawsolidpoly: khong co ham to da giac lom.
    //
    // Chua bang cach chia thanh cac manh LOI: mot ngu giac o giua, cong nam
    // tam giac canh. Moi manh deu loi nen to dung, ghep lai ra ngoi sao that.
    var out = [], inn = [], i, a;
    for (i = 0; i < 5; i++) {
        // 20/09 (anh: "ngoi sao bi nguoc, check tat ca cho ve ngoi sao").
        // Trong he toa do cocos truc Y HUONG LEN, nen goc -PI/2 la huong
        // XUONG - dinh dau cua sao roi xuong day, ca ngoi sao lat nguoc. Cac
        // cho khac trong du an (Animal, Lines7) deu dung +PI/2; chi cho nay
        // sai dau. Mot dau tru, ba cho hien: bang tong ket cuoi van, luoi chon
        // man (TriPeaksMap), va ngoi sao WILD tren la bai - ca ba deu di qua
        // ham nay.
        a = Math.PI / 2 + i * Math.PI * 2 / 5;
        out.push(cc.p(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
        a += Math.PI / 5;
        inn.push(cc.p(cx + Math.cos(a) * r * 0.46, cy + Math.sin(a) * r * 0.46));
    }
    dn.drawPoly(inn, col, 0, col);
    for (i = 0; i < 5; i++) {
        dn.drawPoly([inn[(i + 4) % 5], out[i], inn[i]], col, 0, col);
    }
}

// 06/11 (reskin JAZZ AGE SKYLINE 1929): theme tron bo ham ban qua `TriPeaksJazz.board` (TriPeaksJazzBoard.js) - ham cung
// ten bi thay, ban goc giu ten `_tj<ten>`. Khong co theme (ban live) -> y nhu cu.
var TriPeaksBoard = CardTable.extend((function (o) {
    var mix = (typeof TriPeaksJazz !== 'undefined' && TriPeaksJazz.board) ? TriPeaksJazz.board : {};
    for (var k in mix) { if (o[k] !== undefined) o['_tj' + k] = o[k]; o[k] = mix[k]; }
    return o;
})({

    /**
     * @param scene  TriPeaksGameScene — chỉ dùng để quay về sảnh/đổi màn.
     * @param n      số màn 1..200.
     */
    ctor: function (scene, n) {
        this._scene = scene;
        this._n = n;

        var lv = TriPeaksLevels.get(n) || TriPeaksLevels.get(1);
        this._lv = lv;

        // cfg chỉ gồm bốn trường bộ luật cần. Truyền cả object màn cũng chạy,
        // nhưng như thế là mời người sửa sau tưởng State đọc được `best`/`s3`.
        this.st = new TriPeaksState({
            layout: lv.layout, stock: lv.stock, seed: lv.seed, locks: lv.locks
        });

        this._super({
            portrait: true,
            title: 'LEVEL ' + n,
            font: TriPeaksDefs.FONT,
            showCoins: true,
            // Từ BÀN CHƠI, thoát là về SẢNH chứ không ra thẳng danh sách game.
            // CardTable.askLeave đã hỏi lại giúp khi ván đang dở.
            onExitGame: function () { scene.backToLobby(); }
        });

        this._ended = false;       // đã mở bảng tổng kết chưa
        this._busy = false;        // đang có lá bay — nuốt mọi cú chạm
        this._slotNode = [];       // sprite theo ô, null khi lá đã đi
        this._slotPos = [];        // tâm ô (tính lại mỗi lần bố trí)

        // 19/09 (anh: "tat ca cac item deu tang san 1 cai"). Mot ve moi mon,
        // MOI MAN - het thi hoi mua. Kho mua duoc (CardProfile.booster) nam
        // rieng va tieu truoc; cai ve nay la cai de nguoi choi BIET mon do lam
        // gi, nen no phai co mat o man nao cung vay.
        this._free = {};
        for (var fk = 0; fk < TriPeaksBoard.ITEMS.length; fk++) {
            this._free[TriPeaksBoard.ITEMS[fk]] = TriPeaksDefs.ITEM_FREE;
        }

        this._measure();
        this._buildStatBar();
        this._buildTableau();
        this._buildPiles();
        this._buildWildTip();
        this._buildBoosters();
        this._relayout();
        this._refreshHud();
        this._initTouch();
        this._dealIntro();

        cc.log('TP: vao man ' + n + ' [' + this.st.L.key + '] noc=' + lv.stock +
               ' khoa=' + lv.locks.length + ' toi_uu=' + lv.best);
        return true;
    },

    onEnter: function () {
        this._super();
        // Banner CHỈ ở bàn chơi, không ở sảnh (#333, #334). Chiều cao thật do SDK
        // trả về sau, `onBannerHeight` sẽ dồn cả bàn lên.
        this.attachBanner('TriPeaks');
        this.schedule(this._bannerKick, 2);
    },

    /**
     * Chia bai: thap moc ra tu chong noc, LAN LUOT TUNG TANG (anh chot 18/09).
     *
     * Tang tren cung bay ra truoc roi den tang duoi, dung thu tu mat doc hinh
     * thap - nhin mot lan la hieu bo cuc man nay co may ngon.
     *
     * Moi la chay DUNG MOT hanh dong moveTo, khong RepeatForever, khong dung
     * DrawNode moi (memory cc-repeatforever-ngoai-cung va
     * drawnode-ve-lai-moi-khung-lam-crash).
     */
    _dealIntro: function () {
        var self = this, L = this.st.L, i;
        var from = this._stockPos || cc.p(this.W / 2, this._pileCY);
        var tiers = [];

        for (i = 0; i < L.size; i++) {
            var sp = this._slotNode[i];
            if (!sp) continue;
            var row = L.ROW[i] | 0;
            if (!tiers[row]) tiers[row] = [];
            // Giu CHI SO chu khong giu diem den. `_measure` dung `_slotPos[i]
            // = cc.p(...)` - tao object MOI - nen mot cai diem chup san la diem
            // CU ngay khi banner tra ve chieu cao that giua luc chia. Doc lai
            // `self._slotPos[i]` ngay truoc khi bay thi la nao chua cat canh
            // deu bay vao cho dung.
            tiers[row].push({ sp: sp, i: i });
            // 19/09 (anh: "la bai chia bi nghieng va ben duoi chong bai stock,
            // sua lai la bai bay dung tu khu stock va bay tu la bai tren
            // cung"). Xuat phat phai TRUNG KHIT la tren cung cua chong noc:
            // cung tam, cung co, khong nghieng. Ban cu co 0,82 va nghieng 12
            // do - nhin ra la la bai "tu dau do" bay ra chu khong phai duoc
            // rut tu chong noc.
            sp.setPosition(from.x, from.y);
            sp.setScale(this._s);
            sp.setRotation(0);
            sp.setVisible(false);
        }

        this._busy = true;
        this._dealing = true;
        var tok = (this._dealTok = (this._dealTok || 0) + 1);
        var last = 0;
        for (i = 0; i < tiers.length; i++) {
            if (!tiers[i]) continue;
            // Trong MOT tang, la khong bay cung luc ma le nhau 0,03 s tu trai
            // sang phai, va bay ra co xoay nhe roi tra ve 0 do. Cung luot bay
            // cung mot nhip voi Solitaire de hai game doc doc nhu mot bo.
            (function (row, delay) {
                for (var j = 0; j < row.length; j++) {
                    (function (c, d2) {
                        self.scheduleOnce(function () {
                            if (self._dealTok !== tok) return;
                            // 19/09 (anh: "tu lobby vao ban choi thi cac la bai
                            // bay len xuat phat o vi tri thap hon chong bai
                            // stock, restart van thi dung"). Diem xuat phat
                            // phai doc LAI o day chu khong dung cai chup luc
                            // bat dau chia: vao tu sanh thi SDK chua tra chieu
                            // cao banner, `bannerPad` con 0 nen ca ban - chong
                            // noc trong do - nam THAP hon cho cuoi cung; banner
                            // ve giua luc chia, `onBannerHeight` don ban len,
                            // va `_stockPos` doi. Choi lai trong ban thi chieu
                            // cao banner da biet nen khong lo ra.
                            var f = self._stockPos;
                            if (f) c.sp.setPosition(f.x, f.y);
                            c.sp.setScale(self._s);
                            c.sp.setVisible(true);
                            c.sp.stopActionByTag(CardSprite.TAG_MOVE);
                            var a = cc.spawn(
                                cc.moveTo(0.26, self._slotPos[c.i])
                                  .easing(cc.easeQuadraticActionOut()),
                                cc.scaleTo(0.26, self._s));
                            a.setTag(CardSprite.TAG_MOVE);
                            c.sp.runAction(a);
                        }, d2);
                    })(row[j], delay + j * 0.06);
                }
            })(tiers[i], i * TP_DEAL_STEP);
            last = i * TP_DEAL_STEP + tiers[i].length * 0.06;
        }

        this.scheduleOnce(function () {
            if (self._dealTok !== tok) return;
            self._dealDone();
        }, last + 0.3);
    },

    /**
     * Ket thuc hoat canh chia - het gio HOAC nguoi choi cham de bo qua.
     *
     * 19/09 (anh: "lam lai hieu ung xuat hien bai dau game"). Cai hong khong
     * nam o nhip ma o cho khac: `onBannerHeight` chay giua luc chia va no ket
     * bang `_relayout()`, ma `_relayout` dat MOI la vao dung o cua no - ca thap
     * hien ra mot luc, con lai vai giay `_busy` khong cham duoc. Nay `_relayout`
     * bo qua vong dat la khi dang chia, va cham mot cai la xong ngay.
     */
    _dealDone: function () {
        this._dealTok = (this._dealTok || 0) + 1;
        this._dealing = false;
        this._busy = false;
        for (var i = 0; i < this.st.L.size; i++) {
            var sp = this._slotNode[i];
            if (!sp) continue;
            sp.stopActionByTag(CardSprite.TAG_MOVE);
            sp.setVisible(true);
            sp.setRotation(0);
            sp.setScale(this._s);
        }
        this._relayout();
    },

    onExit: function () {
        this.detachBanner();
        // KHÔNG CardAssets.unload() ở đây: người chơi đi tiếp màn sau là nạp lại
        // atlas 8 MB giữa hai màn, một cú khựng thấy rõ. Chỉ gỡ khi rời hẳn nhóm
        // bài (TriPeaksController lo).
        this._super();
    },

    /**
     * 09/11 (anh: "Trepeaks: chua update UI khi banner xuat hien trong ban choi - banner che day item").
     *
     * BAN -> BAN (NEXT / RETRY / RESTART LEVEL) di qua `TriPeaksGameScene._swap`: gan ban MOI truoc (onEnter ->
     * attachBanner -> showBanner) roi moi go ban CU (onExit -> CardAds.detachBanner -> hideBanner). hideBanner cua ban cu
     * den SAU nen:
     *   1. banner bi giau suot man moi (JS `_bannerWanted` = null, Java GONE), ban moi bannerPad = 0;
     *   2. Java xu ly showBanner -> loadAd() (QC chua nap duoc lan nao), roi hideBanner -> GONE ngay. Luot nap do TRUNG
     *      (fill ~9 %) luc view dang GONE -> onAdLoaded do getHeight() = 0 -> mBannerHeightPx giu 0. Lan sau banner hien
     *      lai (MAP -> man / sanh -> PLAY) Java bao 0 du banner dang nam tren man -> ban khong chua cho -> de day 4 o.
     * Harness shots_bnj0911.js bnj_stale / bnj_next / bnj_restart (onBannerHeight + _relayout thi 0 loi ke ca node chet).
     *
     * Nen ban -> ban chi go listener + nhip 1 s cua ban cu (CasualAds.detachBanner), KHONG hideBanner: banner song tiep cho
     * ban moi (ban moi da nhan chieu cao qua lan goi dau cua attachBanner). Ban -> sanh / ban do van ha banner nhu cu.
     */
    detachBanner: function () {
        this.unschedule(this._bannerKick);
        var sc = this._scene, nx = sc ? sc._content : null;
        if (nx && nx !== this && (nx instanceof TriPeaksBoard) &&
            typeof CasualAds !== 'undefined' && CasualAds.detachBanner) {
            CasualAds.detachBanner(this);
            return;
        }
        CardTable.prototype.detachBanner.call(this);
    },

    /**
     * 09/11 (anh: "sua luon di nhe" - lo hong con lai cua loi banner de day nut): Java co the NHO chieu cao banner = 0 trong
     * khi banner dang nam tren man - luot nap QC trung dung luc view dang GONE (roi ban ve ban do / sanh dung luc dang nap):
     * onAdLoaded do getHeight() = 0 nen khong ghi, va getBannerHeightPx() tra 0 toi luot nap trung ke tiep. Nhip 1 s cua
     * CasualAds chi HOI Java (van 0) nen ban khong chua cho.
     * Cu 2 s: man dang xin banner (`_bannerWanted`) ma JS van nhan 0 thi nho Java DO LAI view (MyGameAds.relayoutBanner -
     * ham Java co tu c8343a4e cung luc getBannerHeightPx, dang dung sau xoay may): banner dang hien that -> do ra > 0 ->
     * bao len JS -> onBannerHeight don ban; chua co QC thi view cao 0, khong doi gi. Da co chieu cao thi khong goi gi.
     */
    _bannerKick: function () {
        if (typeof MyGameAds === 'undefined' || !MyGameAds.getInstance) return;
        var ads = MyGameAds.getInstance();
        if (!ads || !ads._bannerWanted || !ads._callBannerJava) return;
        if (ads.getBannerHeight() > 0) return;
        ads._callBannerJava('relayoutBanner', '()V');
    },

    /** Chưa đi nước nào thì thoát không mất gì — CardTable.askLeave đọc cái này. */
    canLeaveFreely: function () { return !this.st.moved; },

    // 20/09 (anh: "popup leave cua tripeaks, btn yes doi sang theme tim cho hop
    // theme"). TriPeaks chay bang mau tim (`C_BTN` / `C_BTN_HI`) tu dai chi so
    // den hang item, rieng cai nut YES cua hop thoat van la xanh la mac dinh
    // cua CardTable - doc nhu hop cua game khac. Lay dung cap mau cua game.
    _yesCol: cc.color(96, 74, 186, 240),
    _yesEdge: cc.color(168, 148, 255, 220),

    /** SDK trả chiều cao banner ⇒ dồn toàn bộ bàn lên, KHÔNG để banner đè (#473). */
    onBannerHeight: function (h) {
        cc.log('TP: banner cao ' + h);
        this._measure();
        this._relayout();
    },

    /* ══════════════════════════════════════════════════════════════════════
     * HÌNH HỌC
     * ════════════════════════════════════════════════════════════════════ */

    /**
     * Suy tỉ lệ lá + mọi mốc dọc. Gọi lại mỗi khi banner đổi chiều cao.
     *
     * Ba ràng buộc, lấy cái CHẶT NHẤT:
     *   1. trần 0.62 (tài liệu §6),
     *   2. bề ngang: `cols` lá phải lọt trong W trừ hai lề,
     *   3. chiều cao: bàn + dải nọc/bãi phải lọt khoảng giữa HUD và dải nút.
     *
     * Ràng buộc 3 hay bị quên vì trên khung 500x800 nó không bao giờ cắn. Nó
     * cắn khi banner cao 50 xuất hiện trên máy màn ngắn — tức là đúng lúc không
     * có ai đang ngồi nhìn máy thật.
     */
    _measure: function () {
        var L = this.st.L;
        var W = this.W, H = this.H;

        var top = H - CardTable.HUD_H - TP_STAT_H;     // trần vùng chơi
        var bot = this.bannerPad + TP_BOOST_H + TP_PILE_LIFT;   // sàn vùng chơi
        var avail = top - bot;

        // need(s) = cao bàn + cao dải nọc/bãi + hai khe hở 20+20.
        // Đo theo bước tầng LỚN NHẤT: dưới đây bước tầng tự nới ra khi còn chỗ,
        // nên ràng buộc chiều cao phải tính cho trường hợp tháp cao nhất.
        var kTab = 1 + (L.tiers - 1) * TP_STEP_MAX;
        var sV = (avail - 40) / (CardSprite.H * (kTab + 1));
        // `cols` cột với bước TP_PITCH: (cols-1) bước cộng một lá đủ bề ngang.
        var sW = (W - TP_MARGIN * 2) /
                 (CardSprite.W * ((L.cols - 1) * TP_PITCH + 1));

        var s = Math.min(TP_MAX_SCALE, sW, sV);
        if (s < 0.30) s = 0.30;                        // sàn: dưới nữa thì không đọc nổi

        this._s = s;
        this._cw = CardSprite.W * s;
        this._ch = CardSprite.H * s;
        this._px = this._cw * TP_PITCH;

        /* Bước tầng: nới cho tháp cao lên hết chỗ dọc còn lại, chặn ở
         * TP_STEP_MAX. `kMax` là bước (theo tỉ lệ chiều cao lá) mà tháp vừa đúng
         * `room`; hình nào hẹp (DIAMOND 6 cột, 6 tầng) thì kMax bé hơn trần và
         * chính nó cầm lái, hình nào bẹt (LOW4 3 tầng) thì trần cầm lái.
         */
        var room = avail - this._ch - 24;              // trừ dải nọc/bãi + khe tối thiểu
        var kMax = (L.tiers > 1)
                 ? (room / this._ch - 1) / (L.tiers - 1)
                 : TP_STEP;
        this._step = this._ch * Math.max(TP_STEP, Math.min(TP_STEP_MAX, kMax));

        // Tam dai vat pham: hai hang nut nam doi xung qua moc nay.
        this._boostCY = this.bannerPad + TP_BOOST_H / 2;

        /* Chỗ trống còn lại chia làm BA DẢI BẰNG NHAU: trên tháp, giữa tháp và
         * nọc, dưới nọc.
         *
         * Hai bản trước đều sai theo cùng một kiểu — dồn chỗ trống về một hoặc
         * hai chỗ rồi để nó thành cái hố. Bản đầu: nọc/bãi dán đáy, tháp canh
         * giữa. Bản hai: tháp dán trần, nọc/bãi canh giữa phần còn lại — chụp
         * máy ra đúng hai mảng trống ~250 điểm (trên nọc và dưới nọc), nọc/bãi
         * lửng lơ chính giữa màn, hơn nửa màn hình bỏ không.
         *
         * Không có cách nào giấu 400 điểm trống trên hình 3 tầng 12 cột, nên
         * đừng giấu: chẻ đều thì mắt đọc ra là KHOẢNG CÁCH, chẻ lệch thì mắt đọc
         * ra là CHỖ THIẾU. Tháp vẫn nằm nửa trên, nọc/bãi vẫn nằm nửa dưới trong
         * tầm ngón cái — chỉ khác là không dải nào lấn hết phần của dải khác.
         *
         * Phần thu hẹp chỗ trống là việc của `_measure` phía trên (lá to lên
         * nhờ chồng cột, tháp cao lên nhờ nới bước tầng), không phải của đoạn
         * này.
         */
        var tabH = this._ch + this._step * (L.tiers - 1);
        var band = Math.max(0, avail - tabH - this._ch) / 3;

        this._gapTop = top;                 // tran vung choi = mep tren dai trong
        this._tabTop = top - band;
        this._pileCY = bot + band + this._ch / 2;

        this._originX = (W - ((L.cols - 1) * this._px + this._cw)) / 2;

        for (var i = 0; i < L.size; i++) {
            this._slotPos[i] = cc.p(
                this._originX + L.GX[i] * this._px + this._cw / 2,
                this._tabTop - L.ROW[i] * this._step - this._ch / 2);
        }
    },

    /* ══════════════════════════════════════════════════════════════════════
     * DỰNG
     * ════════════════════════════════════════════════════════════════════ */

    _buildStatBar: function () {
        var bar = new cc.Node();
        this.addChild(bar, 60);
        this._statBar = bar;

        // 19/09 (anh: "Score cho ra giua man hinh"). Diem la con so nguoi choi
        // ngo len xem sau moi nuoc; nem no vao goc trai la bat mat di het be
        // ngang man de tim. Giua dai thi no nam ngay tren dinh thap.
        this._lbScore = this._text('SCORE: 0', 22, TriPeaksDefs.C_GOLD, 0, 0.5);
        bar.addChild(this._lbScore);

        this._lbStreak = this._text('', 18, TriPeaksDefs.C_STREAK, 0.5, 0.5);
        bar.addChild(this._lbStreak);

        // Nut choi lai: VIEN TRON hoan toan (r = h/2) va chi co mot mui ten
        // vong - co tinh khac han bon o vat pham vuong goc o day man. Anh:
        // "hinh dang khac phan biet voi item". Hai thu nay khong duoc nhin
        // giong nhau: mot cai tieu vat pham, mot cai VUT CA VAN DI.
        this._btReplay = new cc.Node();
        var d = new cc.DrawNode();
        var hw = TP_REPLAY_W / 2, hh = TP_REPLAY_H / 2;
        CardTable.roundRect(d, -hw, -hh, TP_REPLAY_W, TP_REPLAY_H, hh,
                            this._col(TriPeaksDefs.C_BTN),
                            this._col(TriPeaksDefs.C_BTN_HI), 2);
        this._replayIcon(d, -hw + 20, 0);
        this._btReplay.addChild(d, 0);
        var rt = this._text('RESTART LEVEL', 14, TriPeaksDefs.C_INK, 0, 0.5);
        rt.setPosition(-hw + 36, 0);
        this._btReplay.addChild(rt, 1);
        bar.addChild(this._btReplay);
    },

    /** Mui ten vong tron cua nut choi lai. Ve mot lan, khong ve lai moi khung. */
    _replayIcon: function (dn, cx, cy) {
        var col = this._col(TriPeaksDefs.C_INK);
        var r = 8, pts = [], i, a;
        for (i = 0; i <= 16; i++) {
            a = Math.PI * (-0.35 + 1.7 * (i / 16));
            pts.push(cc.p(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
        }
        for (i = 1; i < pts.length; i++) dn.drawSegment(pts[i - 1], pts[i], 1.8, col);
        var e = pts[pts.length - 1];
        dn.drawPoly([cc.p(e.x - 5, e.y + 2), cc.p(e.x + 4, e.y + 4),
                     cc.p(e.x - 1, e.y - 5)], col, 0, col);
    },

    /**
     * Hoi truoc khi choi lai.
     *
     * Nut nam ngay canh diem, tren duong ngon cai di tu ban bai len - bam nham
     * mot cai ma mat ca van dang do thi no la mot cai bay, khong phai mot tinh
     * nang. Mot cau hoi re hon nhieu so voi mot van bi vut.
     */
    _tapReplay: function () {
        if (this._ended || this._busy) return;
        if (!this.st.moved) { this._scene.startLevel(this._n); return; }
        var self = this, D = TriPeaksDefs;
        var p = this._popup(340, 190);
        p.back();   // back = STAY
        this._label(p.node, 'RESTART LEVEL?', 24, D.C_GOLD,
                    p.x + p.w / 2, p.y + p.h - 44);
        this._label(p.node, 'THIS DEAL AND ITS SCORE ARE LOST', 13, D.C_DIM,
                    p.x + p.w / 2, p.y + p.h - 72);
        p.btn(p.x + 26, p.y + 26, 130, 48, 'STAY', D.C_BTN, D.C_DIM,
              function () {});
        p.btn(p.x + p.w - 156, p.y + 26, 130, 48, 'RESTART', D.C_BTN, D.C_INK,
              function () {
            // 19/09 (anh: "khi hien popup ma an restart thi bat interstitial
            // truoc khi restart"). Dung `_leave` chu khong goi thang
            // `CardAds.onLevelDone`: `_leave` giu SAN 45 GIAY chung voi moi cho
            // chieu interstitial khac cua game. Nguoi bam RESTART ba lan trong
            // mot phut - ma do la chuyen thuong o man kho - khong duoc an ba
            // quang cao.
            self._leave(function () { self._scene.startLevel(self._n); });
        });
    },

    /**
     * Dựng đủ `size` sprite MỘT LẦN, kể cả lá còn úp.
     *
     * Lá úp vẫn mang đúng `cardId` của nó nhưng `faceUp = false`, nên lúc mở ra
     * chỉ cần `flip(true)` — không phải đi tra lại bài, không có đường nào để
     * quên đồng bộ. (Không phải rò rỉ: cả bộ bài vốn nằm trong bộ nhớ máy người
     * chơi từ lúc chia; thứ phải giữ kín là TẦM NHÌN CỦA BOT, và chỗ đó
     * TriPeaksState.scoreMoves cưỡng chế riêng.)
     */
    _buildTableau: function () {
        var L = this.st.L;
        this._tabRoot = new cc.Node();
        // z 11 chu khong phai 10 (19/09, anh: "la bai... ben duoi chong bai
        // stock"). `_pileRoot` cung z 10 va duoc THEM SAU, nen o cung mot z no
        // ve de len - la dang bay tu noc ra chui xuong duoi chinh chong noc.
        // Hai vung nay khong bao gio chong nhau luc nam yen, nen nang z cua
        // ban bai len khong doi gi khac ngoai duong bay.
        this.addChild(this._tabRoot, 11);

        for (var i = 0; i < L.size; i++) {
            var sp = new CardSprite(this.st.slotCard[i], this.st.isUp(i));
            sp.setScale(this._s);
            sp.setCascadeOpacityEnabled(true);
            // z theo TẦNG: lá tầng dưới che lá tầng trên, nên nó phải vẽ SAU.
            this._tabRoot.addChild(sp, L.ROW[i] + 1);
            this._slotNode[i] = sp;

            if (this.st.isLocked(i)) this._addLockBadge(sp);
        }
        this._refreshFaces();
    },

    /**
     * Ổ khoá: khung vàng + một hình khoá con vẽ tay, gắn vào CHÍNH lá.
     *
     * Vẽ trong hệ toạ độ 72x101 của CardSprite chứ không theo cỡ đã co: node cha
     * đang scale nên con tự co theo, và đổi tỉ lệ lá không phải sửa lại chỗ này.
     */
    _addLockBadge: function (sp) {
        var W = CardSprite.W, H = CardSprite.H;
        var col = this._col(TriPeaksDefs.C_LOCK);
        var d = new cc.DrawNode();

        // Khung. drawRect với fill trong suốt = chỉ viền.
        d.drawRect(cc.p(3, 3), cc.p(W - 3, H - 3), cc.color(0, 0, 0, 0), 4, col);

        // Thân khoá (khối đặc) + quai (nửa vòng tròn). drawCircle nhận BẢY tham
        // số: (tâm, bán kính, góc, số đoạn, nối tâm, bề rộng nét, MÀU). Truyền
        // màu vào ô thứ sáu là NaN rồi ném lỗi câm giữa ctor
        // (memory drawcircle-bay-tham-so).
        var cx = W / 2, cy = H / 2;
        d.drawRect(cc.p(cx - 13, cy - 15), cc.p(cx + 13, cy + 4), col, 0, col);
        d.drawCircle(cc.p(cx, cy + 4), 9, 0, 20, false, 4, col);

        sp.addChild(d, 20);
        sp.__lock = d;
    },

    _buildPiles: function () {
        this._pileRoot = new cc.Node();
        this.addChild(this._pileRoot, 10);

        // NỌC. Hai lá lưng lệch nhau vài điểm để trông có bề dày; lá trên cùng
        // là thứ nhận cú chạm.
        this._stockShadow = new CardSprite(-1, false);
        this._stockShadow.setScale(this._s);
        this._pileRoot.addChild(this._stockShadow, 1);

        this._stockTop = new CardSprite(-1, false);
        this._stockTop.setScale(this._s);
        this._pileRoot.addChild(this._stockTop, 2);

        this._lbStock = this._text('0', 18, TriPeaksDefs.C_INK, 0.5, 0.5);
        this._pileRoot.addChild(this._lbStock, 3);

        // BÃI. Một sprite duy nhất, luôn mang lá `st.top()`.
        this._waste = new CardSprite(this.st.top(), true);
        this._waste.setScale(this._s);
        this._pileRoot.addChild(this._waste, 2);

        // Vòng WILD: dựng sẵn, giấu đi. Bật lên là chớp mãi — RepeatForever nằm
        // NGOÀI CÙNG, nhét trong Sequence là chết im ở khung đầu.
        // 18/09 (anh: "hieu ung wild day, tho, xau, border khong om vao la"):
        // ban cu la mot khung VUONG net 5 diem ve RONG ra ngoai mep la 3 diem.
        // La bai bo goc, khung vuong thi bon goc ho ra bon cai tai; net 5 diem
        // o ti le 0,7 nhin thanh mot vien nhua.
        //
        // Nay: khung BO GOC dung ban kinh goc cua la, ve HOI LUI VAO trong mep
        // (1 diem) nen no om lay la, net 2 diem. Them mot khung mo thu hai ben
        // ngoai lam quang sang - sang ma khong day.
        var g = new cc.DrawNode();
        var gold = this._col(TriPeaksDefs.C_STREAK);
        CardTable.roundRect(g, 1, 1, CardSprite.W - 2, CardSprite.H - 2,
                            CardSprite.R || 6, cc.color(0, 0, 0, 0), gold);
        CardTable.roundRect(g, -2, -2, CardSprite.W + 4, CardSprite.H + 4,
                            (CardSprite.R || 6) + 2, cc.color(0, 0, 0, 0),
                            cc.color(gold.r, gold.g, gold.b, 90));
        g.setVisible(false);
        this._waste.addChild(g, 20);
        this._wildRing = g;

        // 20/09 (anh chot): "text x2, x3... can co nen, hien o phan trong phia
        // tren thap bai". Truoc day chi co chu vang tran tren lung bai: chu
        // vang tren lung bai nhieu mau thi doc duoc hay khong la tuy la bai
        // nam duoi - khong kiem soat duoc. Nay chu nam tren mot cai NEN cua
        // chinh no, va nen thi dat o KHOANG TRONG tren dinh thap chu khong de
        // len bai.
        //
        // Ca cum nam trong mot node: hoat canh (nay len, mo di) chay tren
        // node do nen nen va chu khong bao gio roi nhau. Bat `cascadeOpacity`
        // vi fadeOut tren node cha KHONG tu ngam xuong con.

    },

    /**
     * Bốn nút vật phẩm theo đúng tài liệu §6.
     *
     * Nhãn hai dòng (tên + giá) chứ không dùng ký hiệu ↶ ⇄ ★: font_helve của dự
     * án không bảo đảm có mấy ký tự đó, mà một nút hiện ô vuông tofu thì người
     * chơi không đoán nổi nó làm gì. Chữ dài hơn nhưng đọc được trên mọi máy.
     */
    _buildBoosters: function () {
        var self = this;
        this._boostRoot = new cc.Node();
        this.addChild(this._boostRoot, 60);

        var D = TriPeaksDefs;
        // 19/09 (anh: "Hint cho xuong ben duoi"). HINT vao han hang vat pham.
        // Ghi chu cu o day bao HINT khong duoc tron vao hang nay vi "hang nay
        // la bon thu TIEU TIEN con HINT la tro giup" - nhung tu hom nay HINT
        // cung tieu tien va cung co mot ve tang nhu bon mon kia, nen cai ranh
        // gioi do khong con gi de giu. Mot cho duy nhat de tim moi thu tro giup
        // thi de nho hon hai cho.
        //
        // Thu tu la thu tu NGUOI CHOI VOI TOI: HINT/UNDO dung lien tuc nen len
        // hang tren, MIX va +5 thi ca van moi cham mot lan.
        var defs = [
            { key: 'hint',    name: 'HINT', price: D.PRICE_HINT,
              cb: function () { self._useHint(); } },
            { key: 'undo',    name: 'UNDO', price: D.PRICE_UNDO,
              cb: function () { self._useUndo(); } },
            { key: 'wild',    name: 'WILD', price: D.PRICE_WILD,
              cb: function () { self._useWild(); } },
            // 19/09 lan 2 (anh: "item mix doi thanh shuffle"). MIX la ba chu
            // cai tiet kiem duoc cho, nhung khong ai doan ra no lam gi; o rong
            // 110 diem thua suc chua SHUFFLE.
            { key: 'shuffle', name: 'SHUFFLE', price: D.PRICE_SHUFFLE,
              cb: function () { self._useShuffle(); } }
        ];

        this._boosts = [];
        for (var i = 0; i < defs.length; i++) {
            var host = new cc.Node();
            var dn = new cc.DrawNode();
            host.addChild(dn, 0);
            var t1 = this._text(defs[i].name, 14, TriPeaksDefs.C_INK, 0.5, 0.5);
            var t2 = this._text('', 13, TriPeaksDefs.C_GOLD, 0.5, 0.5);
            host.addChild(t1, 1);
            host.addChild(t2, 1);
            this._boostRoot.addChild(host, 1);
            this._boosts.push({ node: host, dn: dn, name: t1, cost: t2,
                                cb: defs[i].cb, key: defs[i].key,
                                price: defs[i].price });
        }
    },

    /** Dai chu dan cua WILD. Dung MOT LAN, sau do chi bat/tat va doi cho. */
    _buildWildTip: function () {
        var t = new cc.Node();
        t.setVisible(false);
        this.addChild(t, 70);

        var lb = this._text('PICK ANY CARD ON THE TABLE TO CLEAR IT', 13,
                            TriPeaksDefs.C_STREAK, 0.5, 0.5);
        var w = Math.round(lb.getContentSize().width + 28);

        // Nen la LayerColor chu khong phai DrawNode: dai nay bat/tat lien tuc,
        // ma LayerColor chi can setVisible, con DrawNode thi de sa vao kieu ve
        // lai moi lan (memory drawnode-ve-lai-moi-khung-lam-crash).
        var plate = new cc.LayerColor(cc.color(0, 0, 0, 205), w, TP_TIP_H);
        plate.setPosition(-w / 2, -TP_TIP_H / 2);
        t.addChild(plate, 0);
        lb.setPosition(0, 0);
        t.addChild(lb, 1);

        this._wildTip = t;
    },

    /* ══════════════════════════════════════════════════════════════════════
     * BỐ TRÍ (chạy lại khi banner đổi)
     * ════════════════════════════════════════════════════════════════════ */

    _relayout: function () {
        var W = this.W, H = this.H, i;
        var midStat = H - CardTable.HUD_H - TP_STAT_H / 2;

        // 19/09 lan 2 (anh: "score chuyen qua trai, co them dau : la Score: x.
        // ben phai la nut choi lai"). Diem ve lai mep trai va mang dau hai
        // cham; so day doi cho ra giua; goc phai la nut choi lai.
        this._lbScore.setPosition(14, midStat);
        this._lbStreak.setPosition(W / 2, midStat);
        this._btReplay.setPosition(W - 14 - TP_REPLAY_W / 2, midStat);

        // 19/09: dang chia bai thi KHONG dat la. Vong nay la thu pham cua
        // "thap hien ra mot luc roi treo" - xem `_dealDone`. Cac la dang xep
        // hang tu doc `_slotPos` moi ngay truoc khi bay, nen bo qua o day la
        // chung van vao dung cho.
        if (!this._dealing) {
            for (i = 0; i < this.st.L.size; i++) {
                var sp = this._slotNode[i];
                if (!sp) continue;
                sp.setScale(this._s);
                sp.setPosition(this._slotPos[i]);
            }
        }

        // Nọc bên trái, bãi bên phải, cách nhau đúng một bề ngang lá — đủ để
        // ngón cái không bấm nhầm cái này sang cái kia.
        var gap = this._cw;
        var sx = W / 2 - gap / 2 - this._cw / 2;
        var wx = W / 2 + gap / 2 + this._cw / 2;
        var cy = this._pileCY;

        this._stockShadow.setScale(this._s);
        this._stockShadow.setPosition(sx - 4 * this._s, cy + 4 * this._s);
        this._stockTop.setScale(this._s);
        this._stockTop.setPosition(sx, cy);
        // Số lá nọc nằm ĐÈ GIỮA lưng lá, không treo bên dưới chồng. Treo dưới
        // thì trên máy màn ngắn (banner 50 + dải vật phẩm 64) nó tụt vào đúng
        // hàng bốn nút và bị cắt mất — mà đó lại là con số người chơi phải đọc
        // trước mỗi cú bấm nọc. Đè giữa lưng lá thì nó đi đâu cũng theo chồng.
        this._lbStock.setPosition(sx, cy);
        this._waste.setScale(this._s);
        this._waste.setPosition(wx, cy);
        this._stockPos = cc.p(sx, cy);
        this._wastePos = cc.p(wx, cy);

        // Dai trong tren dinh thap: tu tran vung choi (`_gapTop`) xuong dinh
        // thap (`_tabTop`). Dat chinh giua dai do. Hinh nao khong con dai trong
        // (thap cao kin) thi lui len sat tran, van KHONG de len la bai.

        var n = this._boosts.length;
        var bw = (W - TP_MARGIN * 2 - 8 * (n - 1)) / n;
        var bh = TP_BOOST_ROW;
        var by = this._boostCY - bh / 2;
        for (i = 0; i < n; i++) {
            var b = this._boosts[i];
            var bx = TP_MARGIN + i * (bw + 8);
            b.node.setPosition(bx, by);
            b.x = bx; b.y = by; b.w = bw; b.h = bh;
            // Vẽ LẠI nền nút ở đây là hợp lệ: chỉ chạy khi bố cục đổi (một, may
            // ra hai lần cả ván), không phải mỗi khung.
            b.dn.clear();
            b.dn.drawRect(cc.p(0, 0), cc.p(bw, bh),
                          this._col(TriPeaksDefs.C_BTN), 2,
                          this._col(TriPeaksDefs.C_BTN_HI));
            // 18/09 (anh: btn item them icon vao cho de hieu): icon ve THANG
            // vao chinh DrawNode cua nut, trong dung lan ve lai nay - de rieng
            // mot DrawNode thi nut tat ma icon van sang.
            this._boostIcon(b.dn, b.key, bw / 2, bh - 18);
            b.name.setPosition(bw / 2, 22);
            b.cost.setPosition(bw / 2, 8);
        }
        this._refreshBoosters();
    },

    /* ══════════════════════════════════════════════════════════════════════
     * ĐỒNG BỘ HÌNH THEO TRẠNG THÁI
     * ════════════════════════════════════════════════════════════════════ */

    /** Ngửa/úp + độ mờ + huy hiệu khoá cho mọi lá còn trên bàn. */
    _refreshFaces: function () {
        for (var i = 0; i < this.st.L.size; i++) {
            var sp = this._slotNode[i];
            if (!sp) continue;
            var up = this.st.isUp(i);
            if (sp.faceUp !== up) sp.setCard(this.st.slotCard[i], up);
            // 18/09 (anh: cac la bai up trong suot nen nhin roi): la up tung
            // de mo 70% cho mat doc ra tang. Tren nen toi NIGHTFALL thi no
            // thanh ra nhin xuyen duoc sang la duoi, ba tang chong nhau hoa
            // mot dong nhoe. La nao cung DAC; tang van doc duoc vi la duoi che
            // la tren va la khoa van co khung vang rieng.
            sp.setOpacity(255);
            if (sp.__lock) sp.__lock.setVisible(!this.st.isFree(i));
        }
    },

    _refreshHud: function () {
        this._lbScore.setString('SCORE: ' + this.st.score);
        this._lbStreak.setString(this.st.streak >= 2 ? ('STREAK x' + this.st.streak) : '');

        var left = this.st.stockLeft();
        this._lbStock.setString('' + left);
        this._stockTop.setVisible(left > 0);
        this._stockShadow.setVisible(left > 1);

        this._waste.setCard(this.st.top() === TriPeaksDefs.WILD
            ? this.st.waste[this.st.waste.length - 1] : this.st.top(), true);
        this._wildRing.setVisible(this.st.wildOn);
        if (this.st.wildOn) {
            this._wildRing.stopAllActions();
            this._wildRing.runAction(cc.repeatForever(cc.sequence(
                cc.fadeTo(0.35, 90), cc.fadeTo(0.35, 255))));
        }

        this.refreshCoins();
        this._refreshBoosters();
        this._syncWildTip();
    },

    /** So luot con cam tay cua mot mon: ve tang + kho mua duoc. */
    _itemLeft: function (key) {
        return (this._free[key] | 0) + CardProfile.booster(key);
    },

    _refreshBoosters: function () {
        if (!this._boosts) return;
        for (var i = 0; i < this._boosts.length; i++) {
            var b = this._boosts[i], k = this._itemLeft(b.key);
            // Con luot thi in SO LUOT, het thi in GIA. Mot o chi noi mot dieu:
            // hoac "may con bay nhieu", hoac "cai nay ton bay nhieu".
            b.cost.setString(k > 0 ? ('x' + k) : ('' + b.price));
        }
    },

    /* ══════════════════════════════════════════════════════════════════════
     * CHẠM
     * ════════════════════════════════════════════════════════════════════ */

    _initTouch: function () {
        var self = this;
        this._touchLsn = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () { return true; },
            onTouchEnded: function (t) { self._tapAt(t.getLocation()); }
        });
        cc.eventManager.addListener(this._touchLsn, this);
    },

    _tapAt: function (p) {
        if (this._ended) return;
        // Dang chia thi mot cai cham la XONG NGAY. Ngon tay bao gio cung thang
        // cai may - truoc day cau nay danh cho AUTO, nay danh cho hoat canh
        // chia, va ly do van the.
        if (this._dealing) { this._dealDone(); return; }
        if (this._busy) return;

        var i;

        for (i = 0; i < this._boosts.length; i++) {
            var b = this._boosts[i];
            if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
                b.cb();
                return;
            }
        }
        var rq = this._btReplay.getPosition();
        if (Math.abs(p.x - rq.x) <= TP_REPLAY_W / 2 + 6 &&
            Math.abs(p.y - rq.y) <= TP_REPLAY_H / 2 + 6) {
            this._tapReplay();
            return;
        }

        // NỌC.
        if (Math.abs(p.x - this._stockPos.x) <= this._cw / 2 + 6 &&
            Math.abs(p.y - this._stockPos.y) <= this._ch / 2 + 6) {
            this._doDraw();
            return;
        }

        // BÀN — duyệt NGƯỢC. Ô có chỉ số lớn nằm ở tầng dưới, tức là lá vẽ ĐÈ
        // lên; dò xuôi thì cú chạm vào phần chồng lấn lại trúng lá bị che.
        for (i = this.st.L.size - 1; i >= 0; i--) {
            var sp = this._slotNode[i];
            if (!sp) continue;
            var q = this._slotPos[i];
            if (Math.abs(p.x - q.x) > this._cw / 2) continue;
            if (Math.abs(p.y - q.y) > this._ch / 2) continue;
            this._doPlay(i);
            return;
        }
    },

    /* ══════════════════════════════════════════════════════════════════════
     * NƯỚC ĐI
     * ════════════════════════════════════════════════════════════════════ */

    _doPlay: function (i) {
        var sp = this._slotNode[i];
        if (!sp) return;

        var r = this.st.play(i);
        if (!r) {
            // Không chơi được: lắc ngang một nhịp. Không bật hộp thoại — chạm
            // nhầm lá là chuyện xảy ra liên tục, mỗi lần một hộp thì phiền hơn
            // chính cái lỗi (đúng lối RoyalMatchMap._denyTile).
            sp.stopAllActions();
            sp.setPosition(this._slotPos[i]);
            sp.runAction(cc.sequence(
                cc.moveBy(0.05, cc.p(6, 0)), cc.moveBy(0.05, cc.p(-12, 0)),
                cc.moveBy(0.05, cc.p(10, 0)), cc.moveBy(0.05, cc.p(-4, 0))));
            return;
        }

        this._busy = true;
        this._slotNode[i] = null;

        // Lá bay lên bãi. easeSineOut, KHÔNG easeBounceOut — nó nảy ngược 25%
        // quãng đường sau khi chạm đích, lá lòi hẳn ra ngoài chồng bãi.
        var self = this;
        sp.setLocalZOrder(CardSprite.Z_DRAG);
        sp.moveTo(this._wastePos.x, this._wastePos.y, TP_MOVE_DUR, function () {
            sp.removeFromParent(true);
            self._afterMove(r);
        });

        this._float('+' + r.gain, this._slotPos[i].x, this._slotPos[i].y,
                    TriPeaksDefs.C_STREAK);
        if (r.peaks > 0) {
            this._float('PEAK +' + (r.peaks * TriPeaksDefs.SC_PEAK),
                        this.W / 2, this._tabTop - this._ch * 0.6,
                        TriPeaksDefs.C_GOLD);
        }
        if (r.streak >= 3) this._popStreak(r.streak);
    },

    _doDraw: function () {
        if (this.st.stockLeft() <= 0) return;
        var r = this.st.draw();
        if (!r) return;

        this._busy = true;
        var self = this;

        // Lá lật ra từ NỌC bay sang bãi. Dựng một sprite tạm cho cú bay rồi bỏ:
        // sprite nọc phải đứng nguyên chỗ vì nó là ô chạm.
        var fly = new CardSprite(r.card, true);
        fly.setScale(this._s);
        fly.setPosition(this._stockPos);
        this.addChild(fly, CardSprite.Z_DRAG);
        fly.moveTo(this._wastePos.x, this._wastePos.y, TP_MOVE_DUR, function () {
            fly.removeFromParent(true);
            self._afterMove(null);
        });

        this._float('' + TriPeaksDefs.SC_DRAW, this._stockPos.x,
                    this._stockPos.y + this._ch / 2, TriPeaksDefs.C_BAD);
    },

    /** Chung cho cả đi bài lẫn bấm nọc: mở lá, cập nhật HUD, dò thắng/thua. */
    _afterMove: function (r) {
        this._busy = false;

        if (r && r.opened && r.opened.length) {
            for (var k = 0; k < r.opened.length; k++) {
                var sp = this._slotNode[r.opened[k]];
                if (sp) sp.flip(true);
            }
        }
        this._refreshFaces();
        this._refreshHud();

        if (this.st.isWon()) { this._win(); return; }
        // Thua phải PHÁT HIỆN CHỦ ĐỘNG (§3): không bắt người chơi ngồi soi 28 lá
        // rồi tự kết luận là hết nước.
        if (this.st.isLost()) { this._lose(); return; }
    },

    /* ══════════════════════════════════════════════════════════════════════
     * VẬT PHẨM
     * ════════════════════════════════════════════════════════════════════ */

    /**
     * Trả tiền cho một vật phẩm: ưu tiên KHO trước, hết kho mới trừ coin.
     *
     * Ví và kho là của CHUNG tám game bài (CardProfile), nên người chơi nhặt
     * được cái undo ở Klondike phải tiêu được ở đây — không thì cái kho chung
     * chỉ là một con số trang trí.
     */
    /** Gia niem yet cua mot mon. Mot cho duy nhat doc bang gia. */
    _priceOf: function (key) {
        var D = TriPeaksDefs;
        if (key === 'hint') return D.PRICE_HINT;
        if (key === 'undo') return D.PRICE_UNDO;
        if (key === 'wild') return D.PRICE_WILD;
        return D.PRICE_SHUFFLE;
    },

    /**
     * Rut MOT luot cua mon `key`, roi chay `onOk`.
     *
     * Thu tu: VE TANG truoc, KHO sau. Nguoc lai thi cai ve cua man nay ngoi
     * nguyen trong khi kho nguoi ta bo tien mua bi tieu dan - va den man sau
     * cai ve do bien mat vi no la ve theo man.
     *
     * Het ca hai thi KHONG tru tien im lang: mo hop hoi. 19/09 (anh: "co option
     * mua bang coin hoac xem rewards video de nhan 2") - dung cai cua
     * Solitaire, va ly do cung the: mot mon gia 150 coin ma bam mot cai la mat
     * thi nguoi choi hoc duoc dung mot dieu la dung bam vao do nua.
     */
    _takeItem: function (key, onOk) {
        if ((this._free[key] | 0) > 0) {
            this._free[key]--;
            this._refreshBoosters();
            onOk();
            return;
        }
        if (CardProfile.booster(key) > 0) {
            CardProfile.useBooster(key);
            CardProfile.flush();
            this._refreshBoosters();
            onOk();
            return;
        }
        this._offerItem(key, onOk);
    },

    /** Cong `n` luot vao ve cua man nay roi lam moi hang nut. */
    _grantItem: function (key, n) {
        this._free[key] = (this._free[key] | 0) + n;
        this._refreshBoosters();
    },

    /**
     * Mua / xem quang cao xong: cong `n` luot RUNG TRU NGAY MOT roi chay viec.
     *
     * 20/09 (anh: "kiem tra ki di"). Truoc day hai cai nut trong `_offerItem`
     * goi `_grantItem(...)` roi `onOk()` thang - tuc cai luot vua mua KHONG bi
     * tru. Nguoi choi bam UNDO luc het hang, mua 1, nuoc undo chay, va trong bo
     * dem van con 1: **mua mot duoc hai**. Duong quang cao con lech hon: nhan
     * ghi "+2" ma thuc te duoc ba luot dung.
     *
     * Chua bang cach di LAI qua `_takeItem` thay vi goi `onOk` thang: kho vua
     * duoc cong nen chac chan > 0, `_takeItem` se tru mot roi chay - khong co
     * duong de quy, va chi co DUNG MOT cho biet cach tru mot luot.
     *
     * Cung la cach Klondike dang lam sau ban va cung ngay (`_offer` -> `take`).
     */
    _buyItem: function (key, n, onOk) {
        this._grantItem(key, n);
        this._takeItem(key, onOk);
    },

    _useUndo: function () {
        if (this._ended || this._busy) return;
        if (!this.st.canUndo()) {
            this._float('NOTHING TO UNDO', this.W / 2, this.H * 0.45, TriPeaksDefs.C_DIM);
            return;
        }
        var self = this;
        this._takeItem('undo', function () { self._doUndo(); });
    },

    _doUndo: function () {
        var u = this.st.undo();
        // Nước vừa lùi là ĐI BÀI ⇒ dựng lại sprite ở đúng ô cũ. Không dùng lại
        // sprite cũ vì nó đã removeFromParent lúc bay xong; dựng mới rẻ hơn là
        // giữ một cái hồ sprite chết chỉ để phục vụ nút undo.
        if (u && u.kind === 'play') {
            var self = this, slot = u.slot;
            var z = this.st.L.ROW[slot] + 1;
            var sp = new CardSprite(this.st.slotCard[slot], true);
            sp.setScale(this._s);
            sp.setCascadeOpacityEnabled(true);
            this._slotNode[slot] = sp;

            // 19/09 (anh: "khi undo la bai bay tro lai thi layer khong dung thu
            // tu, can co action bay nguoc lai"). Hai loi trong mot dong cu:
            //
            // 1. La HIEN RA ngay tai o, khong bay. Di bai thi la bay len bai,
            //    lui lai thi no phai bay NGUOC duong do ve - khong thi nguoi
            //    choi khong thay minh vua lay lai cai gi.
            // 2. Tang z. Trong `_tabRoot`, z la SO TANG: tang duoi che tang
            //    tren. Mot la dang bay tu dai noc/bai o duoi len thi suot doan
            //    bay no phai nam TREN tat ca - dat san z cua tang minh la nua
            //    duong dau no chui xuong duoi may la tang duoi.
            //
            // Nen: bay voi z cao nhat, cham o roi moi ha ve dung tang.
            sp.setPosition(this._wastePos);
            this._tabRoot.addChild(sp, 999);
            this._busy = true;
            sp.runAction(cc.sequence(
                cc.moveTo(TP_MOVE_DUR + 0.08, this._slotPos[slot])
                  .easing(cc.easeQuadraticActionOut()),
                cc.callFunc(function () {
                    sp.setLocalZOrder(z);
                    self._busy = false;
                    if (self.st.isLocked(slot)) self._addLockBadge(sp);
                    self._refreshFaces();
                    self._syncWildTip();
                })));
        }
        this._refreshFaces();
        this._refreshHud();
    },

    _useWild: function () {
        if (this._ended || this._busy) return;
        if (this.st.wildOn) return;
        var self = this;
        this._takeItem('wild', function () { self._doWild(); });
    },

    _doWild: function () {
        this.st.useWild();
        this._refreshHud();
    },

    /**
     * Dai chu dan cua WILD.
     *
     * 19/09 (anh: "item wild, khong hien text Wild, thay vao do khi active hien
     * 1 cau text (co slot) ben duoi thap bai, giua man hinh, huong dan user co
     * the chon 1 la bat ki phia tren de bo di. Vi tri luon sat thap bai, thay
     * doi khi tang thap bai bot di").
     *
     * "WILD!" bay len roi tan la mot cai NHAN cho mot trang thai CON KEO DAI -
     * nguoi choi doc xong thi chu bien mat, con cai quyen "danh la nao cung
     * duoc" thi van con do ma khong con gi nhac. Dai chu nay o lai dung bang
     * thoi gian voi trang thai, va nam ngay duoi chan thap - dung cho mat dang
     * nhin khi chon la.
     *
     * "Sat thap bai" tinh theo LA THAP NHAT CON LAI chu khong theo day thap
     * ban dau: thap an dan tu duoi len, neo theo hinh ban dau thi choi mot luc
     * la dai chu tro voi giua khoang trong.
     */
    _syncWildTip: function () {
        var t = this._wildTip;
        if (!t) return;
        if (!this.st.wildOn || this._ended) { t.setVisible(false); return; }

        var low = null;
        for (var i = 0; i < this.st.L.size; i++) {
            if (!this._slotNode[i]) continue;
            var yb = this._slotPos[i].y - this._ch / 2;
            if (low === null || yb < low) low = yb;
        }
        if (low === null) { t.setVisible(false); return; }

        var y = low - 10 - TP_TIP_H / 2;
        // Khong duoc de len dai noc/bai.
        var floor = this._pileCY + this._ch / 2 + 8 + TP_TIP_H / 2;
        if (y < floor) y = floor;
        t.setPosition(this.W / 2, y);
        t.setVisible(true);
    },

    _useShuffle: function () {
        if (this._ended || this._busy) return;
        if (this.st.stockLeft() <= 1) {
            this._float('STOCK TOO SMALL', this.W / 2, this.H * 0.45, TriPeaksDefs.C_DIM);
            return;
        }
        var self = this;
        this._takeItem('shuffle', function () {
            self._shuffleAnim(function () { self._doShuffle(); });
        });
    },

    _doShuffle: function () {
        // Hạt giống lấy từ ĐỒNG HỒ chứ không từ hạt của màn: xáo hai lần trong
        // cùng một ván phải ra hai thứ tự khác nhau. Đây là chỗ DUY NHẤT trong
        // game dùng nguồn ngẫu nhiên ngoài hạt màn, và nó nằm ở tầng GIAO DIỆN —
        // tầng luật vẫn nhận vào một hạt giống tường minh.
        this.st.useShuffle(Date.now() & 0x7fffffff);
        this._refreshHud();
        this._float('SHUFFLED', this._stockPos.x, this._stockPos.y + this._ch,
                    TriPeaksDefs.C_INK);
    },

    /**
     * Hoat canh trao bai o chong noc (19/09, anh: "khi kich hoat thi co action
     * chong bai trao bai").
     *
     * Bon la lung tach ra hai ben roi ap lai - du de doc ra "chong bai vua bi
     * xao", ma khong dung toi chong noc that (chong that chi la HAI sprite gia:
     * `_stockTop` va `_stockShadow`). Bon sprite tam nay xoa het o cuoi hoat
     * canh; khong giu lai cai nao.
     */
    _shuffleAnim: function (cb) {
        var self = this, n = 4, done = 0;
        var sx = this._stockPos.x, sy = this._stockPos.y;
        this._busy = true;
        for (var k = 0; k < n; k++) {
            (function (k) {
                var sp = new CardSprite(0, false);
                sp.setScale(self._s);
                sp.setPosition(sx, sy);
                self.addChild(sp, 800 + k);
                var dir = (k % 2) ? 1 : -1;
                var dx = dir * self._cw * (0.85 + 0.3 * k);
                var dy = 8 + k * 7;
                sp.runAction(cc.sequence(
                    cc.delayTime(k * 0.05),
                    cc.spawn(
                        cc.moveTo(0.20, cc.p(sx + dx, sy + dy))
                          .easing(cc.easeQuadraticActionOut()),
                        cc.rotateTo(0.20, dir * 15)),
                    cc.spawn(
                        cc.moveTo(0.24, cc.p(sx, sy))
                          .easing(cc.easeQuadraticActionIn()),
                        cc.rotateTo(0.24, 0)),
                    cc.callFunc(function () {
                        sp.removeFromParent(true);
                        if (++done === n) { self._busy = false; cb(); }
                    })));
            })(k);
        }
    },

    _addStock: function (n) {
        var got = this.st.addStock(n, Date.now() & 0x7fffffff);
        this._refreshHud();
        this._float(got > 0 ? ('+' + got + ' CARDS') : 'WASTE TOO THIN',
                    this._stockPos.x, this._stockPos.y + this._ch,
                    got > 0 ? TriPeaksDefs.C_GOLD : TriPeaksDefs.C_DIM);
        return got;
    },

    _useHint: function () {
        if (this._ended || this._busy) return;
        var self = this;
        this._takeItem('hint', function () { self._doHint(); });
    },

    _doHint: function () {
        var i = this.st.hint();
        if (i < 0) {
            this._float('NO MOVE - DRAW', this._stockPos.x,
                        this._stockPos.y + this._ch, TriPeaksDefs.C_DIM);
            return;
        }
        var sp = this._slotNode[i];
        if (!sp) return;
        sp.setHint(true);
        // Tắt sau 2 giây bằng scheduleOnce của CHÍNH node lá: lá đi mất thì bộ
        // hẹn giờ đi theo, không có cú gọi lạc vào một sprite đã gỡ.
        sp.scheduleOnce(function () { sp.setHint(false); }, 2.0);
    },

    /* ══════════════════════════════════════════════════════════════════════
     * KẾT VÁN
     * ════════════════════════════════════════════════════════════════════ */

    _win: function () {
        if (this._ended) return;
        this._ended = true;

        var bonus = this.st.finish();
        var stars = TriPeaksState.stars(this.st.score, this._lv);
        var coin = this._award(stars);
        this._refreshHud();

        cc.log('TP: THANG man ' + this._n + ' diem=' + this.st.score +
               ' (thuong ' + bonus + ') sao=' + stars + ' coin=' + coin);
        this._summary(true, stars, coin);
    },

    /**
     * Ghi tiến độ + trả coin. Trả về số coin thật sự cộng.
     *
     * Coin trả theo PHẦN CHÊNH của sao chứ không trả lại từ đầu: chơi lại một
     * màn đã ba sao thì được 0 coin. Không có chỗ này thì màn 1 (dễ nhất, ba sao
     * trong nửa phút) trở thành máy in tiền và mọi thứ định giá bằng coin ở tám
     * game bài mất nghĩa.
     */
    _award: function (stars) {
        var s = CardProfile.stats('tripeaks');
        if (!s.stars) s.stars = {};
        var prev = s.stars[this._n] | 0;
        var coin = 0;

        if (stars > prev) {
            coin += TriPeaksDefs.COIN_STAR[stars - 1] -
                    (prev > 0 ? TriPeaksDefs.COIN_STAR[prev - 1] : 0);
            s.stars[this._n] = stars;
        }
        if (prev === 0) coin += TriPeaksDefs.COIN_FIRST_CLEAR;
        if (this.st.score > (s.bestScore | 0)) s.bestScore = this.st.score;

        var next = Math.min(TriPeaksDefs.MAX_LEVEL, this._n + 1);
        if ((s.level | 0) < next) s.level = next;

        CardProfile.touch();
        if (coin > 0) CardProfile.addCoins(coin);
        // Ghi ngay, không đợi bộ gộp: người chơi hay tắt app đúng lúc vừa qua màn.
        CardProfile.flush();
        return coin;
    },

    /**
     * Thua: mời hồi sinh bằng +5 lá nọc.
     *
     * Nút WATCH là rewarded — lúc tự test TUYỆT ĐỐI không bấm, chỉ bấm GIVE UP
     * (memory bluestacks-test-harness, và §3 của tài liệu nhắc đúng chuyện này).
     */
    _lose: function () {
        if (this._ended) return;
        // 01/10 (play test may that): da hoi sinh (WATCH +5 la) ma het nuoc lan
        // nua thi `return` im o day lam ban DUNG IM - khong hop, khong bang
        // tong ket, khong ghi THUA. Hoi sinh chi MOT lan, nen lan nay thua luon.
        if (this._revived) { this._giveUp(); return; }
        var self = this;

        var p = this._popup(360, 210);
        this._label(p.node, 'NO MOVES LEFT', 26, TriPeaksDefs.C_GOLD,
                    this.W / 2, p.y + p.h - 52);
        this._label(p.node, 'WATCH AN AD FOR +' + TriPeaksDefs.EXTRA_CARDS + ' CARDS',
                    13, TriPeaksDefs.C_DIM, this.W / 2, p.y + p.h - 90);

        p.btn(this.W / 2 - 132 - 12, p.y + 30, 132, 54, 'WATCH',
              [46, 122, 84], TriPeaksDefs.C_INK, function () {
            CardAds.reward('tripeaks_revive', function (ok) {
                if (!ok) {
                    self._float('NO VIDEO RIGHT NOW', self.W / 2, self.H * 0.45,
                                TriPeaksDefs.C_DIM);
                    self._lose();
                    return;
                }
                // Hồi sinh MỘT LẦN mỗi màn. Không giới hạn thì một màn bất kỳ
                // đều qua được bằng cách xem đủ quảng cáo, và 200 màn đã cân
                // bằng công phu thành 200 màn giống nhau.
                self._revived = true;
                if (self._addStock(TriPeaksDefs.EXTRA_CARDS) <= 0) self._giveUp();
            });
        });
        p.btn(this.W / 2 + 12, p.y + 30, 132, 54, 'GIVE UP',
              [176, 58, 46], TriPeaksDefs.C_INK, function () { self._giveUp(); });
    },

    _giveUp: function () {
        if (this._ended) return;
        this._ended = true;
        cc.log('TP: THUA man ' + this._n + ' diem=' + this.st.score);
        this._summary(false, 0, 0);
    },

    /**
     * Điểm cao nhất CỦA NGƯỜI CHƠI ở màn này, tính cả lần vừa chơi — thắng hay
     * thua đều tính, đó là điểm họ đã thật sự làm ra. Ghi theo màn ở
     * `stats.levelBest`; `bestScore` của sảnh vẫn là kỷ lục mọi màn như cũ.
     *
     * 02/10 (anh chốt #10): bảng tổng kết trước đây in `_lv.best` — điểm TỐI ĐA
     * do máy sinh màn tính ra (14350), đọc như kỷ lục mà không ai đạt được.
     */
    _levelBest: function () {
        var s = CardProfile.stats('tripeaks');
        if (!s.levelBest) s.levelBest = {};
        var old = s.levelBest[this._n] | 0, now = this.st.score | 0;
        if (now <= old) return old;
        s.levelBest[this._n] = now;
        CardProfile.touch('tripeaks');
        CardProfile.flush();
        return now;
    },

    /* ══════════════════════════════════════════════════════════════════════
     * BẢNG TỔNG KẾT
     * ════════════════════════════════════════════════════════════════════ */

    /**
     * Bảng tổng kết + ba lối ra.
     *
     * NHỊP QUẢNG CÁO (§8, và #441/#445/#446/#448): interstitial chiếu ở CÚ TAP
     * của người chơi, KHÔNG chiếu lúc bảng vừa hiện và KHÔNG đè lên bảng. Lúc
     * vừa thua mà quảng cáo nhảy ra thì nó bị đọc là "game phạt mình vì thua";
     * ở cú tap thì họ đã quyết định chơi tiếp, tức đã sẵn sàng đợi.
     */
    _summary: function (won, stars, coin) {
        var self = this;
        var W = this.W;
        // Màn có coin thì hộp cao thêm 58 để chứa nút x2 COIN. Nới hộp chứ
        // không nhét nút vào khe sẵn có: khe giữa dòng '+n COINS' (p.h-216) và
        // mép trên hàng nút (p.y+78) chỉ còn 26 điểm, không đủ cho nút cao 42.
        var p = this._popup(360, coin > 0 ? 388 : 330);

        this._label(p.node, won ? 'LEVEL CLEAR' : 'OUT OF MOVES', 28,
                    won ? TriPeaksDefs.C_GOLD : TriPeaksDefs.C_BAD,
                    W / 2, p.y + p.h - 48);

        // Ba ngôi sao tự vẽ. Không dùng ký tự ★: font của dự án không bảo đảm có
        // nó, mà ba ô vuông tofu ở đúng chỗ quan trọng nhất bảng là thảm hoạ.
        this._starRow(p.node, W / 2, p.y + p.h - 108, 24, stars);

        this._label(p.node, 'SCORE  ' + this.st.score, 22, TriPeaksDefs.C_INK,
                    W / 2, p.y + p.h - 158);
        this._label(p.node, 'BEST  ' + this._levelBest() + '     PEAKS  ' +
                    this.st.peaksCleared() + '/' + this.st.L.PEAKS.length,
                    14, TriPeaksDefs.C_DIM, W / 2, p.y + p.h - 186);
        this._label(p.node, coin > 0 ? ('+' + coin + ' COINS') : '', 20,
                    TriPeaksDefs.C_GOLD, W / 2, p.y + p.h - 216);

        // 02/10 (anh chot #10): bang THUA (va bang thang man cuoi) chi con MAP +
        // RETRY, nut rong hon cho can doi. Truoc day nut thu ba cua bang thua la
        // mot RETRY thu hai giong het nut giua.
        var next = won && self._n < TriPeaksDefs.MAX_LEVEL;
        var nb = next ? 3 : 2, gap = 12, bh = 50, by = p.y + 28;
        var bw = next ? 96 : 132;
        var x0 = W / 2 - (bw * nb + gap * (nb - 1)) / 2;

        p.btn(x0, by, bw, bh, 'MAP', TriPeaksDefs.C_BTN, TriPeaksDefs.C_INK, function () {
            self._leave(function () { self._scene.showMap(); });
        });
        p.btn(x0 + bw + gap, by, bw, bh, 'RETRY', TriPeaksDefs.C_BTN,
              TriPeaksDefs.C_INK, function () {
            self._leave(function () { self._scene.startLevel(self._n); });
        });
        if (next) {
            p.btn(x0 + (bw + gap) * 2, by, bw, bh, 'NEXT', [214, 158, 30], [40, 30, 8],
                  function () {
                self._leave(function () { self._scene.startLevel(self._n + 1); });
            });
        }

        // Nút x2 COIN nằm TRÊN hàng MAP/RETRY/NEXT. Ba nút kia đều đóng bảng
        // ngay khi chạm (`_popup` gọi removeFromParent trong onTouchBegan),
        // nên nếu để cùng hàng thì chạm trượt một chút là mất luôn cơ hội gấp
        // đôi mà không hiểu vì sao.
        //
        // z = 4: trên nhãn (z 3) và trên nền hộp, để cú chạm tới nút trước khi
        // tới listener quét `hits` của cả hộp.
        if (coin > 0) {
            CardAssets.doubleUp(p.node, {
                x: W / 2, y: p.y + 111, w: 200, h: 42, z: 4,
                font: this._uiFont, amount: coin, kind: 'tripeaks_x2',
                // 01/10: doubleUp cong xu vao CardProfile, o vi tren dinh chi doi
                // khi ban tu goi refreshCoins (Klondike co, ban nay thieu).
                onDone: function () { self.refreshCoins(); }
            });
        }
    },

    /**
     * Rời bàn: đóng bảng, rồi MỚI chiếu interstitial, rồi mới đi tiếp.
     *
     * SÀN 45 GIÂY giữa hai interstitial (§8). Người chơi càn ba màn dễ trong hai
     * phút mà màn nào cũng một quảng cáo là bỏ game — mà chính chuỗi màn dễ đầu
     * game lại là chỗ hay xảy ra nhất.
     */
    _leave: function (go) {
        var now = Date.now();
        if (now - TriPeaksBoard.lastAd < TriPeaksBoard.AD_FLOOR) {
            cc.log('TP: bo qua interstitial, chua qua san 45s');
            go();
            return;
        }
        TriPeaksBoard.lastAd = now;
        CardAds.onLevelDone(go);
    },

    /* ══════════════════════════════════════════════════════════════════════
     * TIỆN ÍCH VẼ
     * ════════════════════════════════════════════════════════════════════ */

    /** [r,g,b] của Defs -> cc.color. Defs không được chạm cc, nên đổi ở đây. */
    _col: function (a, alpha) {
        return cc.color(a[0], a[1], a[2], alpha === undefined ? 255 : alpha);
    },

    _text: function (s, size, col, ax, ay) {
        var t = new ccui.Text(s, this._uiFont, size);
        t.setAnchorPoint(ax === undefined ? 0.5 : ax, ay === undefined ? 0.5 : ay);
        t.setColor(this._col(col));
        return t;
    },

    _label: function (parent, s, size, col, x, y) {
        var t = this._text(s, size, col, 0.5, 0.5);
        t.setPosition(x, y);
        parent.addChild(t, 3);
        return t;
    },

    /**
     * Icon cua mot o vat pham, ve vao DrawNode cua chinh nut do.
     *
     * Ve tay chu khong dung ky tu: font_helve cua du an chi co 246 codepoint,
     * thieu glyph la no in nguyen cau "Font chu UTM su dung" nuong trong file
     * chu khong phai o tofu. Va chi dung drawSegment / drawPoly LOI / drawRect
     * - JSB khong co drawSolidPoly (memory jsb-khong-co-drawsolidpoly).
     */
    _boostIcon: function (dn, key, cx, cy) {
        var col = this._col(TriPeaksDefs.C_INK);
        var i, a, r = 10, pts, e;
        if (key === 'hint') {
            // Kinh lup: vong tron + can cheo xuong phai. Khong dung bong den -
            // bong den va ngoi sao WILD deu la "hinh sang", de lan nhau o co
            // 20 diem.
            dn.drawCircle(cc.p(cx - 2, cy + 2), r - 2, 0, 20, false, 1.8, col);
            dn.drawSegment(cc.p(cx + 3, cy - 3), cc.p(cx + r, cy - r), 2.2, col);
        } else if (key === 'undo') {
            // Cung tron ho day + mui ten o dau trai: lui lai mot nuoc.
            pts = [];
            for (i = 0; i <= 14; i++) {
                a = Math.PI * (0.08 + 1.12 * (i / 14));
                pts.push(cc.p(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
            }
            for (i = 1; i < pts.length; i++) dn.drawSegment(pts[i - 1], pts[i], 1.7, col);
            e = pts[pts.length - 1];
            dn.drawPoly([cc.p(e.x - 5, e.y + 3), cc.p(e.x + 5, e.y + 3),
                         cc.p(e.x, e.y - 6)], col, 0, col);
        } else if (key === 'wild') {
            tpDrawStar(dn, cx, cy, r + 1, this._col(TriPeaksDefs.C_GOLD));
        } else if (key === 'shuffle') {
            // Hai mui ten bat cheo: xao lai noc.
            dn.drawSegment(cc.p(cx - r, cy - 6), cc.p(cx + r - 4, cy + 6), 1.7, col);
            dn.drawSegment(cc.p(cx - r, cy + 6), cc.p(cx + r - 4, cy - 6), 1.7, col);
            dn.drawPoly([cc.p(cx + r - 8, cy + 9), cc.p(cx + r, cy + 5),
                         cc.p(cx + r - 8, cy + 1)], col, 0, col);
            dn.drawPoly([cc.p(cx + r - 8, cy - 1), cc.p(cx + r, cy - 5),
                         cc.p(cx + r - 8, cy - 9)], col, 0, col);
        } else {
            // Mot la bai + dau cong: them la vao noc.
            dn.drawRect(cc.p(cx - r - 1, cy - 8), cc.p(cx - 1, cy + 8),
                        cc.color(0, 0, 0, 0), 2, col);
            dn.drawSegment(cc.p(cx + 3, cy), cc.p(cx + r + 1, cy), 1.8, col);
            dn.drawSegment(cc.p(cx + (r + 4) / 2 + 1, cy - 5),
                           cc.p(cx + (r + 4) / 2 + 1, cy + 5), 1.8, col);
        }
    },

    /**
     * Mot ngoi sao cua bang tong ket. Ba cai nen ba DrawNode la chap nhan duoc.
     *
     * Sao ve tai GOC cua node (0,0) roi moi dat node vao cho, chu khong ve
     * thang o toa do tuyet doi: co the moi phong to/thu nho duoc quanh TAM SAO.
     * Ve o toa do tuyet doi thi `setScale` phong quanh goc man hinh - ngoi sao
     * bay ngang qua bang thay vi dap vao cho cua no.
     */
    _star: function (parent, cx, cy, r, on) {
        var d = new cc.DrawNode();
        tpDrawStar(d, 0, 0, r,
                   on ? this._col(TriPeaksDefs.C_GOLD) : cc.color(58, 82, 68, 255));
        d.setPosition(cx, cy);
        parent.addChild(d, 3);
        return d;
    },

    /**
     * Hang ba ngoi sao cua bang tong ket.
     *
     * 20/09 (anh chot): "ban dau la 3 slot sao trong, co action dap lan luot
     * sao vang vao". Ba o trong hien ngay tu dau de mat biet "co ba cai phai
     * lay"; sao vang dap vao TUNG CAI MOT, lech nhau 0,22 giay - phan thuong
     * dem tung cai moi thanh phan thuong.
     *
     * Dap vao = to roi nho: 2,4 -> 0,86 (qua da mot chut) -> 1. Nguoc voi kieu
     * "nay len" cua hop, nen hai hoat canh khong lan vao nhau.
     */
    _starRow: function (parent, cx, cy, r, stars) {
        // Hoat canh dung trong mot ham rieng: `var` trong vong for KHONG tao
        // pham vi moi, nen mot closure viet thang trong vong lap se thay ngoi
        // sao CUOI CUNG o ca ba lan (bay kinh dien cua JS truoc let).
        var slam = function (g, k) {
            g.setVisible(false);
            g.setScale(2.4);
            g.runAction(cc.sequence(
                cc.delayTime(0.30 + k * 0.22),
                cc.callFunc(function () { g.setVisible(true); }),
                cc.scaleTo(0.14, 0.86).easing(cc.easeQuadraticActionOut()),
                cc.scaleTo(0.08, 1)));
        };
        var gold = [];
        for (var k = 0; k < 3; k++) {
            var x = cx + (k - 1) * 62;
            this._star(parent, x, cy, r, false);      // o trong, luon co
            if (k >= stars) continue;
            var g = this._star(parent, x, cy, r, true);
            slam(g, k);
            gold.push(g);
        }
        return gold;
    },

    /**
     * Chu bay len roi tan. Vai lan mot van, khong phai moi khung.
     *
     * 19/09 (anh: "text bay len de lau hon, co slot den phia sau cho de nhin").
     * Hai cai sua, cung mot ly do: dong chu nay la PHAN THUONG - no phai doc
     * duoc. Ban cu bay 46 diem trong 0,7 giay roi tan, tren nen thap bai nhieu
     * mau thi mat bat duoc dung mot vet vang.
     *
     * Nay: bay 34 diem trong nua giay roi DUNG LAI 0,7 giay moi tan - tong
     * ~1,5 giay, du doc hai lan. Va mot tam nen den 210 sau lung.
     *
     * Tam nen la `cc.LayerColor` chu khong phai `cc.DrawNode`: DrawNode tren
     * JSB khong mo theo `setOpacity`, nen luc tan se ra canh chu mo dan con
     * tam den con nguyen roi bien mat cai bup. LayerColor mo dung.
     */
    _float: function (s, x, y, col, size) {
        if (!s) return;
        var t = this._text(s, size || 22, col, 0.5, 0.5);
        var tw = t.getContentSize().width, th = t.getContentSize().height;
        var pw = Math.round(tw + 26), ph = Math.round(Math.max(th, 20) + 12);
        // Tra ve `host` de cho goi biet ma dat lop / doi cho neu can.


        var host = new cc.Node();
        host.setPosition(x, y);
        this.addChild(host, 900);

        var plate = new cc.LayerColor(cc.color(0, 0, 0, 210), pw, ph);
        plate.setPosition(-pw / 2, -ph / 2);
        host.addChild(plate, 0);

        t.setPosition(0, 0);
        host.addChild(t, 1);

        var gone = function () { host.removeFromParent(true); };
        plate.runAction(cc.sequence(cc.delayTime(1.2), cc.fadeOut(0.3)));
        t.runAction(cc.sequence(cc.delayTime(1.2), cc.fadeOut(0.3)));
        host.runAction(cc.sequence(
            cc.moveBy(0.5, cc.p(0, 34)).easing(cc.easeQuadraticActionOut()),
            cc.delayTime(1.0),
            cc.callFunc(gone)));
        return host;
    },

    /**
     * Hop "het <mon> roi" - mua bang coin hoac xem video lay hai luot.
     *
     * 19/09 (anh: "tat ca cac item deu tang san 1 cai, co option mua bang coin
     * hoac xem rewards video de nhan 2 (giong hint ben solitaire)"). Dung ba
     * muc xep DOC chu khong phai hai nut canh nhau: xep ngang thi moi nut chi
     * rong 150 diem va hai lua chon nhin y het nhau ve suc nang, mat khong biet
     * doc cai nao truoc. Xep doc thi thu tu doc CHINH LA thu tu uu tien.
     */
    _offerItem: function (key, onOk) {
        var self = this, D = TriPeaksDefs;
        var price = this._priceOf(key);
        var bonus = D.AD_ITEM_BONUS;
        var word = { hint: 'HINT', undo: 'UNDO', wild: 'WILD',
                     shuffle: 'SHUFFLE' }[key] || key;

        var BW = 300, BH = 52, GAP = 12;
        var p = this._popup(360, 306);
        p.back();   // back = LATER
        this._label(p.node, 'OUT OF ' + word, 24, D.C_GOLD,
                    p.x + p.w / 2, p.y + p.h - 42);
        this._label(p.node, 'GET MORE TO KEEP GOING', 14, D.C_DIM,
                    p.x + p.w / 2, p.y + p.h - 70);

        var bx = p.x + (p.w - BW) / 2;
        var yBuy = p.y + p.h - 70 - 26 - BH;
        var yAd = yBuy - GAP - BH;
        var yNo = yAd - GAP - 44;

        var lbBuy = p.btn(bx, yBuy, BW, BH, 'BUY 1   ' + price, D.C_BTN, D.C_INK,
              function () {
            if (!CardProfile.spend(price)) {
                self._float('NEED ' + price + ' COINS', self.W / 2,
                            self.H * 0.45, D.C_BAD);
                return;
            }
            CardProfile.flush();
            self.refreshCoins();
            self._buyItem(key, 1, onOk);
        });

        p.btn(bx, yAd, BW, BH, 'WATCH AD   +' + bonus, D.C_BTN, D.C_INK,
              function () {
            CardAds.reward('card_' + key, function (ok) {
                if (!ok) {
                    self._float('NO VIDEO RIGHT NOW', self.W / 2, self.H * 0.45,
                                D.C_DIM);
                    return;
                }
                self._buyItem(key, bonus, onOk);
            });
        });

        p.btn(bx + 60, yNo, BW - 120, 44, 'LATER', D.C_BTN,
              D.C_DIM, function () {});

        // 19/09 (anh: "btn buy thi so luong them icon coin nua, nho can thang
        // hang voi text"). Dong xu dat NGAY SAU con so, va ca cum chu + xu moi
        // la thu duoc canh giua o nut - nen phai day chu sang trai dung mot
        // nua be ngang cum xu, khong thi chu van giua con xu tho ra le phai.
        //
        // Tru 2 diem theo truc doc: `ccui.Text` can giua theo O CHU - trong o
        // do co ca phan cho chan chu tut xuong (g, y), ma chuoi nay toan so va
        // chu hoa nen phan do bo trong; tam CHU THAT nam cao hon tam o chung
        // ay hai diem.
        var ICO = 24, GAP = 8;
        var ic = CardAssets.makeCoin(ICO);
        if (ic && lbBuy) {
            var tw = lbBuy.getContentSize().width;
            var shift = (ICO + GAP) / 2;
            lbBuy.setPositionX(bx + BW / 2 - shift);
            ic.setAnchorPoint(0.5, 0.5);
            ic.setPosition(bx + BW / 2 - shift + tw / 2 + GAP + ICO / 2,
                           yBuy + BH / 2 - 2);
            p.node.addChild(ic, 4);
        }

        // Huy hieu "xem video" tren nut quang cao (luat #183): nguoi choi phai
        // biet truoc cai nut do se mo mot doan phim ba muoi giay.
        var badge = new cc.DrawNode();
        CardTable.playBadge(badge, bx + 32, yAd + BH / 2,
                            this._col(D.C_INK), this._col(D.C_BTN), 22);
        p.node.addChild(badge, 3);
    },

    /**
     * Tam cua so nhan: CHINH GIUA dai trong tren dinh thap.
     *
     * Tach rieng ra mot ham (thay vi viet thang trong `_relayout`) vi day la
     * mot cong thuc co dieu kien bien - hinh nao thap cao kin thi khong con dai
     * trong - va mot cong thuc nhu vay thi phai kiem duoc.
     */
    _streakY: function () {
        var gap = Math.max(0, this._gapTop - this._tabTop);
        return gap >= 34 ? (this._tabTop + gap / 2) : (this._gapTop - 20);
    },

    /**
     * So nhan day nay len tren dinh thap tu x3 tro di (muc 6 cua tai lieu).
     *
     * 20/09 nhip 2 (anh: "text x2, x3 trong vong tron meo, rang cua, xau, de
     * trong nen chu nhat den trong nhu cac text khac, bay nhe va bien mat
     * dan"). Vong tron cu ve bang `drawDot` - DrawNode khong khu rang cua nen
     * mot hinh tron o co nay lo tung doan thang, va no lai cang lo vi dang
     * phong to ra.
     *
     * Nay dung DUNG kieu chu noi cua ban (`_float`): mot mang den trong
     * (`cc.LayerColor` - hinh chu nhat, canh thang, khong the rang cua), bay
     * len 34 diem roi mo dan. Cung mot ngon ngu voi 'PEAK +150' / 'STREAK' -
     * nguoi choi khong phai hoc them mot kieu hien thi nao.
     *
     * Cho dat van la dai trong tren dinh thap (`_streakY`).
     */
    _popStreak: function (n) {
        this._float('x' + n, this.W / 2, this._streakY(),
                    TriPeaksDefs.C_STREAK, 34);
    },

    /**
     * Hộp thoại tự vẽ, cỡ lấy đúng bộ số của Popups._showExitPopup (hộp ≤360,
     * nút 132x54, khe 44) — bộ số đã qua tay ở #221, nới ra chính vì bản đầu bấm
     * nhầm YES.
     *
     * KHÔNG dùng PopupConfirm của src/UI/Popups.js: nó canh cho MENU app khung
     * 1920 điểm, nhét vào khung 500x800 là phủ gần trọn màn.
     *
     * Trả về `{ node, x, y, w, h, btn(...) }`. Mọi nút đăng ký vào một danh sách
     * và MỘT listener duy nhất nuốt sạch chạm: thiếu chỗ nuốt là ngón tay chạm
     * xuyên qua nền mờ, đi luôn một nước bài dưới hộp.
     */
    _popup: function (w, h) {
        var W = this.W, H = this.H;
        var node = new cc.Node();
        this.addChild(node, CardTable.Z_POPUP);

        var dw = Math.min(w, W - 40), dh = h;
        var dx = (W - dw) / 2, dy = (H - dh) / 2;

        var scrim = new cc.DrawNode();
        scrim.drawRect(cc.p(0, 0), cc.p(W, H), cc.color(0, 0, 0, 175), 0,
                       cc.color(0, 0, 0, 175));
        node.addChild(scrim, 0);

        // 20/09 (anh: "popup level clear them action bat ra cho sinh dong").
        // Ca ruot hop nam trong `body`, va `body` dat tai TAM hop con `inner`
        // bu lai dung bang do - nho vay `body.setScale` phong to/thu nho quanh
        // TAM HOP, trong khi moi thu ben trong van dung toa do tuyet doi nhu
        // cu (nen khong phai sua mot dong nao cua cac ham goi).
        //
        // Man mo (`scrim`) KHONG nam trong `body`: no phu ca man, phong theo
        // hop la thay ro mep toi chay vao giua man.
        var cx0 = dx + dw / 2, cy0 = dy + dh / 2;
        var body = new cc.Node();
        body.setPosition(cx0, cy0);
        node.addChild(body, 1);
        var inner = new cc.Node();
        inner.setPosition(-cx0, -cy0);
        body.addChild(inner);

        var dn = new cc.DrawNode();
        // Nền hộp phải ĐẶC. Ở alpha < 255 thì chữ của bàn bên dưới hằn lên mờ
        // mờ, đọc như popup bị lỗi chữ (ghi chú của Popups._showExitPopup).
        //
        // Lấy RGB từ HUD_BG (bản tối của nỉ đang chọn) chứ không ghi cứng màu
        // xanh lá: viền hộp đã đi theo skin qua FELT_LIT rồi, để ruột xanh lá
        // thì mua nỉ BURGUNDY xong ra hộp xanh viền đỏ. Chỉ mượn màu, còn alpha
        // vẫn ghim 255 vì HUD_BG là 235 — đủ mờ để lòi chữ bàn bên dưới.
        var pb = CardTable.HUD_BG;
        dn.drawRect(cc.p(dx, dy), cc.p(dx + dw, dy + dh),
                    cc.color(pb.r, pb.g, pb.b, 255), 2, CardTable.FELT_LIT);
        inner.addChild(dn, 1);

        var self = this, hits = [];
        var p = {
            node: inner, x: dx, y: dy, w: dw, h: dh,
            close: function () { node.removeFromParent(true); },
            // 02/10: hop co loi lui (STAY / LATER) thi phim back = loi lui do
            // (CardTable.backTop). Hop bat buoc chon thi khong goi.
            back: function (cb) {
                node._onBack = function () { node.removeFromParent(true); if (cb) cb(); };
            },
            btn: function (bx, by, bw, bh, s, fill, ink, cb) {
                dn.drawRect(cc.p(bx, by), cc.p(bx + bw, by + bh),
                            cc.color(fill[0], fill[1], fill[2], 255), 0,
                            cc.color(fill[0], fill[1], fill[2], 255));
                var t = self._text(s, 20, ink, 0.5, 0.5);
                t.setPosition(bx + bw / 2, by + bh / 2);
                inner.addChild(t, 3);
                hits.push({ x: bx, y: by, w: bw, h: bh, cb: cb });
                // Tra ve NHAN: nguoi goi can no de do be ngang chu roi dat
                // dong xu ngay sau con so (xem `_offerItem`).
                return t;
            }
        };

        // Hop nay len: 0,72 -> 1,04 -> 1. O chu khong roi tu tren xuong: hop
        // nay ra tu chinh cho no se dung, mat khong phai duoi theo cai gi.
        //
        // `armed` chan cham trong luc hop dang nay: o cham nam o toa do that
        // trong khi hinh dang con dang phong - cham luc do la bam trung mot cho
        // khong phai cho minh nhin thay.
        var armed = false;
        body.setScale(0.72);
        body.runAction(cc.sequence(
            cc.scaleTo(0.12, 1.04).easing(cc.easeQuadraticActionOut()),
            cc.scaleTo(0.07, 1),
            cc.callFunc(function () { armed = true; })));

        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) {
                if (!armed) return true;
                var q = t.getLocation();
                for (var i = 0; i < hits.length; i++) {
                    var b = hits[i];
                    if (q.x >= b.x && q.x <= b.x + b.w &&
                        q.y >= b.y && q.y <= b.y + b.h) {
                        node.removeFromParent(true);
                        b.cb();
                        return true;
                    }
                }
                return true;
            }
        }), node);

        return p;
    }
}));

/**
 * Mốc lần cuối chiếu interstitial, dùng CHUNG cho mọi bàn.
 *
 * Phải là biến TĨNH chứ không phải trường của layer: mỗi màn là một
 * TriPeaksBoard mới, để trong instance thì màn nào cũng thấy "chưa chiếu lần
 * nào" và cái sàn 45 giây không bao giờ có tác dụng.
 */
/**
 * Nam mon vat pham, dung thu tu bay tren hang nut.
 *
 * De o day chu khong trong `_buildBoosters` vi ctor phai doc no TRUOC khi dung
 * hang nut (de phat ve tang), ma ctor thi chay truoc moi ham dung.
 */
TriPeaksBoard.ITEMS = ['hint', 'undo', 'wild', 'shuffle'];

TriPeaksBoard.lastAd = 0;
TriPeaksBoard.AD_FLOOR = 45000;
