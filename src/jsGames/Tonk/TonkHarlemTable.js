/**
 * Tonk - TonkHarlemTable.js - ban choi HARLEM NIGHTS (mockup tk2_harlem_table + bo trong van anh duyet 03/11/2026).
 *
 * Object `M` cac ham CUNG TEN voi TonkTable (va TgKit tron vao no) - TonkTable.js tron `TonkHarlem.table` de GHI DE,
 * ban goc giu ten `_pt<ten>`. Hang so hinh hoc trong bang `G` (toa do diem thiet ke 889x500, do tu mockup / 1,728).
 * Phan khoanh khac trong van (START, lat bai, CAUGHT, TONK, ket van, ket tran) o TonkHarlemShow.js.
 *
 * Khac ban goc ve BO CUC (theo mockup anh duyet):
 *   - MOT dai ha bo tren dinh ban, 3 O BANG NHAU (th_tb_lane3, 05/11): bot trai | minh | bot phai - moi nguoi mot o
 *     gan ghe minh, the ten chu o luon hien, bo nam giua o, ca 3 o cung mot co la.
 *   - Noc / bai thai trong khay son mai giua ban (th_tb_tray), dong nhac luot nam tren dai day khay.
 *   - Dong ho luot: MOI ghe la vong neon om ngay vanh vang avatar (05/11, luat 23); khoa DROP = o khoa Codex co so luot.
 *   - Tay bai to, gan nhu khong chom.
 * Ghe / nut dung bang ham Harlem cung hop dong voi TgKit.seat / TonkTable.button: `_build` doi tam hai ham do roi goi
 * ban goc - khong sua file dung chung (TgKit / TonkUi / CardKit).
 * Viet ES5 (SpiderMonkey cua JSB).
 */
(function () {
    var TH = TonkHarlem, PX = TH.PX;
    var M = TH.table || {};
    TH.table = M;

    // Manh ban cat tu tam tach Codex cua mockup (tonk-reskin-art/cut/cut_tb.py, cut_timer.py): x1,8 px moi diem, le 2 px.
    TH.add({
        th_tb_menu: { f: 'tb/menu.webp', w: 95, h: 85 },
        th_tb_wallet: { f: 'tb/wallet.webp', w: 397, h: 68 },
        th_tb_info: { f: 'tb/info.webp', w: 308, h: 174 },
        th_tb_peek: { f: 'tb/peek.webp', w: 263, h: 89 },            // PEEK quang cao (huy hieu video)
        th_tb_peek0: { f: 'tb/peek0.webp', w: 284, h: 89, ins: [110, 0, 60, 0] },   // PEEK con vat pham (khong huy hieu)
        th_tb_pts: { f: 'tb/pts.webp', w: 226, h: 165 },
        th_tb_sort: { f: 'tb/sort.webp', w: 211, h: 77 },
        th_tb_drop: { f: 'tb/drop.webp', w: 345, h: 102 },
        th_tb_hit: { f: 'tb/hit.webp', w: 188, h: 81 },
        th_tb_spread: { f: 'tb/spread.webp', w: 206, h: 80 },
        th_tb_discard: { f: 'tb/discard.webp', w: 214, h: 81 },
        th_tb_tray: { f: 'tb/tray.webp', w: 473, h: 245 },
        // 05/11 (anh: "tren ban chi thay 2 o ha bai, ca 3 cung ha thi sao"): dai 3 O BANG NHAU (Codex lane3) -
        // trai = bot trai, giua = minh, phai = bot phai; moi o mot the ten chu o.
        th_tb_lane3: { f: 'tb/lane3.webp', w: 964, h: 179 },
        th_tb_tag: { f: 'tb/tag.webp', w: 109, h: 39, ins: [20, 0, 20, 0] },
        th_tb_ring: { f: 'tb/ring.webp', w: 161, h: 163 },
        th_tb_ring_me: { f: 'tb/ring_me.webp', w: 177, h: 180 },
        th_tb_plate: { f: 'tb/plate.webp', w: 153, h: 52, ins: [26, 0, 26, 0] },
        th_tb_plate_me: { f: 'tb/plate_me.webp', w: 129, h: 52, ins: [26, 0, 26, 0] },
        th_tb_pill: { f: 'tb/pill.webp', w: 169, h: 54 },
        th_tb_pill_me: { f: 'tb/pill_me.webp', w: 156, h: 54 },
        th_tb_dealer: { f: 'tb/dealer.webp', w: 48, h: 51 },
        // 05/11 (anh: "dem nguoc cua minh van co 1 vong tron rieng"): vong dem NGAY TREN vanh avatar moi ghe - ranh toi +
        // vong neon trang vang / ho phach / do (Codex tm.png), bo dia dong ho rieng + so giay.
        th_tb_tm_track: { f: 'tb/tm_track.webp', w: 196, h: 196 },
        th_tb_tm_white: { f: 'tb/tm_white.webp', w: 196, h: 196 },
        // 05/11 (anh: "box chat cua user chua tuan thu nguyen tac"): bong bong emoji Harlem (Codex, duoi tren-trai).
        th_tb_emo_bub: { f: 'tb/emo_bub_up.webp', w: 149, h: 122 },
        // 05/11 (anh: "3 cham xanh do dung ban cu" + "UI khoa 3 turn van dung cu"): o khoa Codex (dong / mo), so luot
        // con khoa ghi tren mat den. Anh luu x1,5 co hien (cho cu dap phong to).
        th_tb_lock_c: { f: 'tb/lock_c.webp', w: 88, h: 103 },
        th_tb_lock_o: { f: 'tb/lock_o.webp', w: 87, h: 111 }
    });

    /*
     * Hinh hoc ban (diem thiet ke, khung 889 x 500), do tren mockup tk2_harlem_table (px cat / 1,728). Man rong hon
     * 889: phan cot trai giu x, cot phai cong (W - 889), giua cong (W - 889) / 2 - xem `_layout`.
     */
    var G = {
        menu: [90.0, 471.1],
        wallet: [720.2, 469.0], walletCapX: 676.3, walletCoinX: 745.0, walletNumX: 790.5,
        info: [120.4, 259.5], infoRowY: [276.6, 246.8], infoKX: 54, infoVX: 185,
        peek: [790.2, 256.9], peekTX: 7.3,
        pts: [808.2, 135.1], ptsCapY: 167.8, ptsNumY: 132.5, ptsFullY: 107.0,
        sort: [801.8, 61.3], sortTX: 17.7,
        drop: [259.5, 163.2], hit: [409.4, 163.8], spread: [528.4, 163.5], disc: [655.1, 163.8],
        tray: [444.4, 263.6], stockX: 389.5, discX: 500.0, midY: 272.3, sMid: 0.808, lineY: 212.1,
        // dai 3 o (05/11): tam dai; ranh trong 3 o (x so voi tam dai, do tren lane3.png / 0,356 du moi px); le o dau tron
        // (laneEnd) va canh vach ngan (laneDiv); tam la cao hon tam dai laneCardDY, the ten o hang den (laneTagDY).
        lane: [444.5, 395.0], laneBox: [[-262.8, -84.0], [-80.5, 79.8], [83.3, 262.4]], laneEnd: 21, laneDiv: 5,
        laneCardDY: 4.5, laneTagDY: -41.1, laneS: 0.687, laneStep: 53.7, laneGap: 8,
        // chu bo -> o: bot trai (ghe 1) = o trai, minh = o giua, bot phai (ghe 2, 3) = o phai
        laneOf: [1, 0, 2, 2],
        // mui ten nhun tren noc / bai thai (anh 05/11 "dat cao hon"): day mui ten cach mep tren la arrGap, nhun arrAmp
        arrGap: 4, arrAmp: 6, arrK: 0.82,
        // o khoa drop (05/11): ghe bot = canh bang ten, phia dai ha bo; ghe minh = dau trai nut DROP
        lockDX: 74.2, lockDY: 49, lockMe: [190.5, 165.5], lockH: 40,
        ringL: [77.8, 377.0], ringR: [809.3, 377.0], ringMe: [65.4, 107.3],
        plateDY: 55.2, plateMeDY: 59.9, pillDY: -52.9, pillMeDY: -56.4, pillDX: 1.5, pillMeDX: 15.0, plateDX: 5.8,
        plateMeDX: 6.4, dealerDX: 31.5, dealerDY: 29.0,
        oppCardL: 148.1, oppCardR: 741.3, oppY: 380.8, sOpp: 0.6,
        // 05/11: bo dia dong ho rieng; ptsMe = vong diem cua minh luc lat bai (mockup tk_reveal), nut emoji d 42 goc
        // tren-phai vanh avatar minh (nhu Pusoy Dos / Hearts)
        ptsMe: [146, 88], emoDX: 60, emoDY: 38, emoD: 42,
        handY: 74.9, sHand: 1.094, handStep: 75.9, handMaxW: 556,
        avD: 78, avMeD: 86,
        // vong dem: duong kinh NGOAI loi neon (du) ghe bot / ghe minh = vanh vang th_tb_ring (86) / ring_me (95) + 3, de
        // kin vanh vang; tmFrac = loi / be ngang anh tm_*; moc doi mau (phan con lai)
        tmOpp: 89, tmMe: 98, tmFrac: 0.8929,
        // 09/11 (anh: "vong quay chua ghep chuan voi avatar: phia tren de, phia duoi thua"): anh vanh vang co tam NHIN THAY
        // lech tam anh (ring_me.webp: lo + mep ngoai lech (-0,4, -1,5) px anh = vanh cao 0,9 du so avatar / vong dem). Do
        // tren harness (tonk-reskin-art/fit0911: ringfit.py fit duong tron, optshift.py tim lech cho khe mep trong vong - lo vanh
        // DEU nhat 360 do): dat vanh lech them frameOff (bot) / frameMeOff (minh) -> tam vanh = tam vong dem = tam avatar. Ghe
        // phai dung CUNG anh (khong lat) -> khong doi dau.
        frameOff: [0.10, -0.20], frameMeOff: [0.40, -0.90],
        tightK: 0.59, tightY: 420.8,          // luc lat bai cuoi van dai ha bo thu nho len dinh (mockup tk_reveal)
        dropLine: 200
    };

    /*
     * 09/12 iOS ngang (TonkHarlem.safeX = S > 0): cot TRAI (menu, bang STAKE / HAND, ghe bot trai + la up, ghe minh, vong
     * diem minh) cong S, cot PHAI (vi, PEEK, hop PTS, SORT, ghe bot phai + la up) tru S - doi thang trong G (TH.G dung chung
     * voi TonkHarlemShow: dai quay tim nguoi, vong diem lat bai di theo). Giua ban (khay, dai ha bo, nut, tay bai) giu
     * nguyen. S = 0 (Android): khong dung toi G -> y nguyen tung diem. G0 = so goc, ap lai tu G0 nen goi nhieu lan khong cong don.
     */
    var SAFE_L = ['menu', 'info', 'ringL', 'ringMe', 'ptsMe'], SAFE_LX = ['infoKX', 'infoVX', 'oppCardL'];
    var SAFE_R = ['wallet', 'peek', 'pts', 'sort', 'ringR'], SAFE_RX = ['walletCapX', 'walletCoinX', 'walletNumX', 'oppCardR'];
    var G0 = null;
    function thSafeG() {
        var S = TH.safeX ? TH.safeX() : 0, i, k;
        if (!S && !G0) return 0;
        if (!G0) {
            G0 = {};
            var all = SAFE_L.concat(SAFE_R, SAFE_LX, SAFE_RX);
            for (i = 0; i < all.length; i++) { k = all[i]; G0[k] = (typeof G[k] === 'number') ? G[k] : G[k].slice(); }
        }
        for (i = 0; i < SAFE_L.length; i++) { k = SAFE_L[i]; G[k][0] = G0[k][0] + S; }
        for (i = 0; i < SAFE_R.length; i++) { k = SAFE_R[i]; G[k][0] = G0[k][0] - S; }
        for (i = 0; i < SAFE_LX.length; i++) { k = SAFE_LX[i]; G[k] = G0[k] + S; }
        for (i = 0; i < SAFE_RX.length; i++) { k = SAFE_RX[i]; G[k] = G0[k] - S; }
        return S;
    }

    /*
     * So giay giua avatar (05/11 lan 3): co chu ghe minh / bot (du, Montserrat ExtraBold - font so cua theme), lech doc
     * cho chu so dung giua long avatar (do tren harness), lop toi thuong / giay cuoi, co "bat" moi giay cuoi.
     * 06/11 (anh, LUAT CHUNG game bai: "vong quay dem nguoc o avatar: luon xanh la cay, chuyen dan ve do, so dem nguoc giua
     * avatar, mau chuyen nhu mau vong"): mau so = mau vong ringCol(f) nang `lift` ve trang (doc ro tren lop toi).
     */
    var NUM = { size: 30, sizeMe: 34, dy: 0, dim: 150, dimLow: 178, pop: 1.42, lift: 0.22 };
    /** Mau vong dem theo phan thoi gian con lai f (1 -> 0): xanh la -> vang (f = 0,5) -> do, noi suy lien tuc (luat chung). */
    var RINGC = [cc.color(76, 214, 106), cc.color(255, 204, 38), cc.color(255, 64, 56)];
    // 09/11 (anh, luat chung: "giu mau xanh den hon nua thoi gian roi moi bat dau doi mau"): f >= RING_HOLD xanh tron,
    // RING_HOLD -> RING_MID xanh -> vang, RING_MID -> 0 vang -> do.
    var RING_HOLD = 0.45, RING_MID = 0.2;
    // 09/11 (phien chinh: crash Spades = rac JS MOI KHUNG tren SpiderMonkey arm64): _clockDraw chay MOI KHUNG -> mau noi suy
    // ghi vao object DUNG SAN (setColor JSB chep gia tri nen dung lai duoc), khong cc.color moi moi khung. Khong sua RINGC[i];
    // ai can GIU mau qua khung sau thi tu chep.
    var RC_OUT = cc.color(255, 255, 255), NC_OUT = cc.color(255, 255, 255);
    function ringCol(f) {
        if (f >= RING_HOLD) return RINGC[0];
        var a, b, u;
        if (f >= RING_MID) { a = RINGC[1]; b = RINGC[0]; u = (f - RING_MID) / (RING_HOLD - RING_MID); }
        else { a = RINGC[2]; b = RINGC[1]; u = f / RING_MID; }
        RC_OUT.r = Math.round(a.r + (b.r - a.r) * u);
        RC_OUT.g = Math.round(a.g + (b.g - a.g) * u);
        RC_OUT.b = Math.round(a.b + (b.b - a.b) * u);
        RC_OUT.a = 255;
        return RC_OUT;
    }
    function numCol(c) {
        var k = NUM.lift;
        NC_OUT.r = Math.round(c.r + (255 - c.r) * k);
        NC_OUT.g = Math.round(c.g + (255 - c.g) * k);
        NC_OUT.b = Math.round(c.b + (255 - c.b) * k);
        NC_OUT.a = 255;
        return NC_OUT;
    }

    var INK = TH.INK, GOLD = TH.GOLD, CREAM = cc.color(255, 240, 214), SH = cc.color(16, 6, 0);
    var DIMC = cc.color(118, 108, 98);

    function fileOk(k) {
        var a = TonkUi.IMG[k];
        if (!a) return false;
        try { return jsb.fileUtils.isFileExist((a.dir || TH.DIR) + a.f); } catch (e) { return true; }
    }

    /** Avatar tron co `d` diem: key th_* / TonkUi; thieu file thi avatar mac dinh cua TonkUi. */
    function avSprite(key, d) {
        if (key && TonkUi.IMG[key] && fileOk(key)) return TonkUi.icon(key, d, d);
        return TonkUi.avatar(1, d);
    }

    /** Quang sang cam sau vanh avatar dang den luot (qua cau Codex, tron cong). */
    function glow(d) {
        var sp = TH.img('th_fx_orb');
        TH.fx.additive(sp);
        sp.setColor(cc.color(255, 150, 60));
        sp.setScale(d / 128);
        sp.setOpacity(190);
        return sp;
    }

    /**
     * Ghe Harlem - cung hop dong TgKit.seat (avatar, turn, clkBase, clkProg, clkNum, namePlate, name, chipPlate,
     * chipIcon, chip, cntBg, cnt, dealer, pts, avKey; place / placeMe / show / setAvatar / setName / setChips /
     * setCount / setInfo / showPts / hidePts). Avatar trong vanh vang (th_tb_ring), bang ten tren, vien coin duoi
     * (dong xu nuong san trong anh), the D nha cai canh vanh. Dong ho: MOI ghe (ke ca minh) la vong neon om ngay vanh
     * vang avatar (05/11).
     */
    function thSeat(layer, o) {
        o = o || {};
        var me = !!o.me, z = (o.z === undefined) ? 2 : o.z;
        var sv = {};
        var D = me ? G.avMeD : G.avD;
        sv.turn = glow(me ? 150 : 132);
        sv.avatar = avSprite(me ? 'avatar_me' : null, D);
        sv.avKey = me ? 'avatar_me' : null;
        sv._avS = sv.avatar.getScale();
        sv.ring = TH.img(me ? 'th_tb_ring_me' : 'th_tb_ring');
        // 05/11 (anh: "dem nguoc cua minh van co 1 vong tron rieng, chua dem tren chinh avatar"): MOI ghe, ke ca minh,
        // dem nguoc la vong NGAY TREN vanh vang avatar (luat 23, mau Tongits / Pusoy Dos): clkBase = ranh toi trum vanh,
        // clkProg = NUT chua ProgressTimer radial (06/11: MOT vong tm_white nhuom xanh la -> vang -> do), dao chieu, KHONG xoay: day thi mep cat
        // o 12 gio, het dan thi mep cat quet theo chieu kim dong ho. TonkTable chi setVisible / setPosition no;
        // `_clockDraw` lo phan tram + mau + nhap nhay. clkNum = node AN gan vao ban (bo so giay de len mat avatar).
        var tmK = (me ? G.tmMe : G.tmOpp) / (G.tmFrac * TonkUi.IMG.th_tb_tm_track.w * PX);
        sv.clkBase = TH.img('th_tb_tm_track');
        sv.clkBase.setScale(sv.clkBase.getScale() * tmK);
        sv.clkProg = new cc.Node();
        sv.thPT = [];
        var A = TonkUi.IMG.th_tb_tm_white;
        var pt = new cc.ProgressTimer(new cc.Sprite((A.dir || TH.DIR) + A.f));
        pt.setType(0);                          // radial
        pt.setReverseDirection(true);
        pt.setScale(PX * tmK);
        pt.setPercentage(100);
        sv.thSpr = pt.getSprite();              // 09/11: giu san - _clockDraw khong goi getSprite moi khung
        sv.thSpr.setColor(ringCol(1));
        sv._ringK = -1;
        sv._ringOp = -1;
        sv.clkProg.addChild(pt, 1);
        sv.thPT.push(pt);
        sv.clkProg.setPercentage = function (p) { for (var j = 0; j < sv.thPT.length; j++) sv.thPT[j].setPercentage(p); };
        sv.clkProg.getSprite = function () { return { setColor: function () {} }; };
        // 05/11 lan 3 (anh: "them so giay vao giua avatar khi dem nguoc"): SO GIAY con lai giua avatar moi ghe dang dem,
        // tren LOP TOI mo trong long avatar = chinh mat na tron cua bo avatar Codex nhuom den (vua khit avatar, nam DUOI
        // vanh vang + the D). Mau so = mau vong (numCol(ringCol)); giay cuoi so do bat nay nhe - chi con so nay,
        // avatar / vanh dung yen. clkNum (TonkTable bat / tat cung vong dem) giu so; lop toi bat / tat theo clkNum.
        sv.clkDim = avSprite('th_av_m_01', D);
        sv.clkDim.setColor(cc.color(0, 0, 0));
        sv.clkDim.setOpacity(NUM.dim);
        sv.clkNum = new cc.Node();
        sv.clkTxt = TH.text('', me ? NUM.sizeMe : NUM.size, { color: numCol(ringCol(1)), shadowColor: SH, shDY: 2 });
        sv.clkTxt.setPosition(0, NUM.dy);
        sv.clkNum.addChild(sv.clkTxt);
        var numVis = sv.clkNum.setVisible;
        sv.clkNum.setVisible = function (on) {
            numVis.call(sv.clkNum, on);
            sv.clkDim.setVisible(on);
            if (!on) {                                   // het luot: so + lop toi tat gon, lan sau ve lai tu dau
                sv.clkTxt.stopAllActions();
                sv.clkTxt.setScale(1);
                sv._clkSecs = -1;
                sv._clkK = -1;
                sv._clkC = -1;
                sv._ringK = -1;
                sv._ringOp = -1;
            }
        };
        sv.clkNum.setString = function () {};           // TonkTable goc; so Harlem ve trong `_clockDraw`
        sv.clkNum.setColor = function () {};
        sv.npH = 52 * PX;
        sv.npKey = me ? 'th_tb_plate_me' : 'th_tb_plate';
        sv.npW0 = (me ? 129 : 153) * PX;
        sv.namePlate = TH.slice9(sv.npKey, sv.npW0, sv.npH);
        sv.name = TH.text('', me ? 13.4 : 12.5, { color: CREAM, shadowColor: SH });
        sv.chipPlate = TH.img(me ? 'th_tb_pill_me' : 'th_tb_pill');
        sv.chipIcon = new cc.Node();            // dong xu nuong san trong vien coin
        sv.chip = TH.text('', 13, { color: CREAM, ax: 0, shadowColor: SH });
        sv.cntBg = new cc.Node();
        sv.cnt = TH.text('', 12, { color: CREAM });
        sv.dealer = TH.img('th_tb_dealer');
        sv.pts = TH.text('', 30, { color: cc.color(255, 255, 255), shadowColor: SH, shDY: 2 });

        layer.addChild(sv.turn, z - 1);
        layer.addChild(sv.avatar, z);
        // lop toi cung z voi vanh nhung gan TRUOC -> ve tren avatar (ke ca avatar thay sau, z thap hon), duoi vanh
        layer.addChild(sv.clkDim, z + 1);
        layer.addChild(sv.ring, z + 1);
        layer.addChild(sv.clkBase, z + 2);
        layer.addChild(sv.clkNum, z + 6);
        layer.addChild(sv.namePlate, z + 4);
        // vong neon tren bang ten (bang ten de len dinh vanh 12 gio - mep cat bat dau o do phai thay), duoi chu ten
        layer.addChild(sv.clkProg, z + 4);
        layer.addChild(sv.name, z + 5);
        layer.addChild(sv.chipPlate, z + 4);
        layer.addChild(sv.chipIcon, z + 5);
        layer.addChild(sv.chip, z + 5);
        layer.addChild(sv.cntBg, z + 2);
        layer.addChild(sv.cnt, z + 3);
        layer.addChild(sv.dealer, z + 5);
        layer.addChild(sv.pts, z + 7);
        sv.turn.setVisible(false);
        sv.clkBase.setVisible(false);
        sv.clkProg.setVisible(false);
        sv.clkNum.setVisible(false);
        sv.dealer.setVisible(false);
        sv.pts.setVisible(false);
        sv.cntBg.setVisible(false);
        sv.cnt.setVisible(false);
        sv.me = me;
        sv.dir = 1;
        sv.ax = 0; sv.ay = 0; sv.fx = 0;

        var put = function (ax, ay, side) {
            var s = side;                                  // +1 ghe trai / minh, -1 ghe phai
            sv.ax = ax; sv.ay = ay; sv.fx = ax;
            sv.avatar.setPosition(ax, ay);
            sv.turn.setPosition(ax, ay);
            var fo = me ? G.frameMeOff : G.frameOff;
            sv.ring.setPosition(ax + fo[0], ay + fo[1]);
            sv.pts.setPosition(ax, ay);
            var px = ax + s * (me ? G.plateMeDX : G.plateDX), py = ay + (me ? G.plateMeDY : G.plateDY);
            sv.namePlate.setPosition(px, py);
            sv.name.setPosition(px, py + 0.5);
            var cx = ax + s * (me ? G.pillMeDX : G.pillDX), cy = ay + (me ? G.pillMeDY : G.pillDY);
            var cw = (me ? 156 : 169) * PX;
            sv.chipPlate.setPosition(cx, cy);
            sv.chip.setPosition(cx - cw / 2 + 29, cy + 0.5);
            sv.clkBase.setPosition(ax, ay);
            sv.clkProg.setPosition(ax, ay);
            sv.clkNum.setPosition(ax, ay);
            sv.clkDim.setPosition(ax, ay);
            if (me) sv.dealer.setPosition(ax + G.dealerDX, ay + G.dealerDY + 4);
            else sv.dealer.setPosition(ax - s * G.dealerDX, ay + G.dealerDY);
        };
        sv.place = function (px, py, dir) {
            var W0 = layer.W || cc.winSize.width;
            sv.dir = (dir < 0) ? -1 : 1;
            if (sv.dir > 0) put(G.ringL[0], G.ringL[1], 1);
            else put(G.ringR[0] + (W0 - 889), G.ringR[1], -1);
        };
        sv.placeMe = function () { put(G.ringMe[0], G.ringMe[1], 1); };
        sv.show = function (on) {
            sv.on = !!on;
            sv.avatar.setVisible(on);
            sv.ring.setVisible(on);
            sv.namePlate.setVisible(on);
            sv.name.setVisible(on);
            sv.chipPlate.setVisible(on);
            sv.chip.setVisible(on);
            if (!on) { sv.turn.setVisible(false); sv.dealer.setVisible(false); }
        };
        sv.setAvatar = function (key) {
            if (!key || sv.avKey === key) return;
            var old = sv.avatar;
            var nv = avSprite(key, D);
            nv.setPosition(old.getPositionX(), old.getPositionY());
            nv.setVisible(old.isVisible());
            nv.setColor(old.getColor());
            layer.addChild(nv, z);
            old.removeFromParent(true);
            sv.avatar = nv;
            sv.avKey = key;
            sv._avS = nv.getScale();
        };
        // Mockup: ten tren bang luon mau kem (mau ghe chi con o dong nhac luot '<TEN> IS THINKING...').
        sv.setName = function (s) {
            sv.name.setString(s);
            // Bang ten 9-slice vua chu (ten dai CLARENCE / TERRENCE), khong nho hon bang cua mockup.
            var w = Math.max(sv.npW0, Math.round(sv.name.getContentSize().width) + 24);
            if (w !== sv._npW) {
                var old = sv.namePlate;
                var np = TH.slice9(sv.npKey, w, sv.npH);
                np.setPosition(old.getPositionX(), old.getPositionY());
                np.setVisible(old.isVisible());
                layer.addChild(np, z + 4);
                old.removeFromParent(true);
                sv.namePlate = np;
                sv._npW = w;
            }
        };
        sv.setChips = function (n) { sv.chip.setString('' + n); };
        sv.setCount = function (n) { sv.cnt.setString('' + n); };
        sv.setInfo = function (s, col) {
            sv._info = true;
            sv.chip.setString('' + s);
            if (col) sv.chip.setColor(col);
        };
        sv.showPts = function (v, col, noDim) {
            if (!noDim) sv.avatar.setColor(cc.color(70, 60, 56));
            sv.pts.setString('' + v);
            sv.pts.setColor(col || cc.color(255, 255, 255));
            sv.pts.setVisible(true);
        };
        sv.hidePts = function () {
            sv.pts.setVisible(false);
            sv.avatar.setColor(cc.color(255, 255, 255));
        };
        return sv;
    }

    // Nut ban: nhan -> anh (pill son mai vien vang cua mockup, ve dung co anh) + co chu / lech chu.
    var BTN = {
        DROP: { k: 'th_tb_drop', size: 22, ty: 1.5 },
        HIT: { k: 'th_tb_hit', size: 15.5 },
        SPREAD: { k: 'th_tb_spread', size: 15.5 },
        DISCARD: { k: 'th_tb_discard', size: 15.5 },
        PEEK: { k: 'th_tb_peek', size: 17.5, tx: G.peekTX }
    };

    /**
     * Nut Harlem cung hop dong TonkTable.button (setEnabled / setLabel / isEnabled / isAd / setAd). Tat = anh + chu
     * xam toi. PEEK: anh co huy hieu video la ban quang cao; con vat pham hint (`setAd(false)`) thi doi sang anh
     * khong huy hieu (th_tb_peek0) neu da co.
     */
    function thButton(layer, label, w, h, cb, parent, style, orig) {
        var b = BTN[label];
        if (!b || !TonkUi.IMG[b.k]) return orig(layer, label, w, h, cb, parent, style);
        var a = TonkUi.IMG[b.k], bw = a.w * PX, bh = a.h * PX;
        var n = TH.pill(parent || layer, b.k, label, bw, bh, cb,
                        { size: b.size, tx: b.tx || 0, ty: (b.ty === undefined) ? 1 : b.ty, color: CREAM,
                          shadowColor: SH, shDY: 2, z: parent ? 3 : 8 });
        n.vis.setCascadeColorEnabled(true);
        var on = true, ad = !!(style && style.ad);
        var se = n.setEnabled;
        n.setEnabled = function (v) {
            v = !!v;
            on = v;
            se(v);
            n.vis.setColor(v ? cc.color(255, 255, 255) : DIMC);
            n.lb.setColor(v ? CREAM : cc.color(150, 140, 130));
        };
        n.isEnabled = function () { return on; };
        if (label === 'PEEK') {
            var plain = null;
            n.isAd = function () { return ad; };
            n.setAd = function (v) {
                v = !!v;
                if (v === ad && (plain || v)) return;
                ad = v;
                if (!TonkUi.IMG.th_tb_peek0 || !fileOk('th_tb_peek0')) return;
                var base = n.vis.getChildren()[0];
                if (!plain) {
                    // Ban khong huy hieu dai hon ban goc 12 diem: 9-slice giu mat + dau tron, gian khuc lacquer giua.
                    plain = TH.slice9('th_tb_peek0', bw, bh);
                    n.vis.addChild(plain, 1);
                }
                plain.setVisible(!ad);
                if (base) base.setVisible(ad);
                n.lb.setPositionX(ad ? G.peekTX : 16);
            };
            n.setAd(ad);
        }
        return n;
    }

    /* == dung khung ======================================================= */

    M._build = function () {
        this._safeX = thSafeG();             // 09/12 iOS ngang: truoc moi thu dat theo G
        this._uiFont = TH.FONT;
        TonkTable.S_HAND = G.sHand;
        TonkTable.HAND_STEP = G.handStep;
        TonkTable.HAND_H = CardSprite.H * G.sHand;
        TonkTable.S_MID = G.sMid;
        TonkTable.MID_W = CardSprite.W * G.sMid;
        TonkTable.MID_H = CardSprite.H * G.sMid;
        TonkTable.S_OPP = G.sOpp;
        TonkTable.OPP_STEP = CardSprite.W * G.sOpp + 3;
        var oSeat = TgKit.seat, oBtn = TonkTable.button;
        TgKit.seat = thSeat;
        TonkTable.button = function (layer, label, w, h, cb, parent, style) {
            return thButton(layer, label, w, h, cb, parent, style, oBtn);
        };
        try {
            this._pt_build();
        } finally {
            TgKit.seat = oSeat;
            TonkTable.button = oBtn;
        }
        TH.music('table');
    };

    /** Dung mot lan cac manh rieng cua ban Harlem (goi tu `_layout` - lan dau la ngay cuoi `_pt_build`). */
    M._thEnsure = function () {
        if (this._thBuilt) return;
        this._thBuilt = true;
        var self = this;
        // Khay noc / bai thai + dai ha bo: hien cung o nen (`_tgPileShow`) - man tim nguoi chi co ban trong (tk_finding).
        this._thTray = TH.img('th_tb_tray');
        this.addChild(this._thTray, 1);
        this._thLane = TH.img('th_tb_lane3');
        this.addChild(this._thLane, 1);
        this._thTray.setVisible(!!this._pileShown);
        this._thLane.setVisible(!!this._pileShown);
        this._thTags = [];
        // O khoa drop moi ghe (thay ba cham DrawNode cua ban goc - `_syncDropDots` / `_lockFly` Harlem).
        this._thLock = [];
        for (var li = 0; li < TonkDefs.PLAYERS_MAX; li++) this._thLock.push(this._thMkLock());
        if (this._lockDots) {
            for (li = 0; li < this._lockDots.length; li++) {
                for (var lq = 0; lq < this._lockDots[li].length; lq++) this._lockDots[li][lq].setVisible(false);
            }
        }

        // Hop DIEM TAY (PTS / so / POINTS) thay huy hieu cu.
        if (this._ptsBadge) this._ptsBadge.setVisible(false);
        if (this._lbPtsCap) this._lbPtsCap.setVisible(false);
        if (this._lbPtsFull) this._lbPtsFull.setVisible(false);
        if (this._lbBadge) this._lbBadge.setVisible(false);
        var box = new cc.Node();
        this.addChild(box, 8);
        box.addChild(TH.img('th_tb_pts'), 0);
        var cap = TH.text('PTS', 10, { color: CREAM, shadowColor: SH });
        cap.setPosition(0, G.ptsCapY - G.pts[1]);
        box.addChild(cap, 1);
        var num = TH.text('0', 34, { color: GOLD, shadowColor: SH, shDY: 2.5 });
        num.setPosition(0, G.ptsNumY - G.pts[1]);
        box.addChild(num, 1);
        var full = TH.text('POINTS', 11, { color: CREAM, shadowColor: SH });
        full.setPosition(0, G.ptsFullY - G.pts[1]);
        box.addChild(full, 1);
        this._thPts = box;
        this._thPtsNum = num;
        var lb = this._lbHandPts;
        if (lb) {
            var prevS = lb.setString, prevC = lb.setColor;
            var hi = TonkTable.c(TonkDefs.C.ptsHigh);
            lb.setString = function (v) { prevS.call(lb, v); num.setString(String(v).replace(/\D+/g, '') || '0'); };
            // Ba muc mau DIEM TAY (§4) giu nguyen y nghia: thuong = vang Harlem, thap / tonk = mau cua TonkDefs.
            lb.setColor = function (c) {
                prevC.call(lb, c);
                var same = c && c.r === hi.r && c.g === hi.g && c.b === hi.b;
                num.setColor(same ? GOLD : c);
            };
        }

        // SORT: pill son mai co hai la bai nuong san.
        if (this._btnSort) this._btnSort.setVisible(false);
        this._thSort = TH.pill(this, 'th_tb_sort', 'SORT', 211 * PX, 77 * PX, function () { self._tgSort(); },
                               { size: 15.5, tx: G.sortTX, color: CREAM, shadowColor: SH, shDY: 2, z: CardTable.Z_HUD });
        // Truoc lan chia dau (man tim nguoi) chua co hop diem / SORT - mockup tk_finding.
        this._thPts.setVisible(!!this._thLive);
        this._thSort.setVisible(!!this._thLive);
    };

    /** Nut MENU (anh nuong 4 o vuong) thay nut menu TonkUi; vi coin / bang thong tin dung o `_layout`. */
    M._tgSkin = function () {
        var self = this;
        if (this._hudBg) this._hudBg.setVisible(false);
        if (this._btnExit) this._btnExit.setVisible(false);
        if (this._coinTag) this._coinTag.setVisible(false);
        if (this._lbTitle) this._lbTitle.setVisible(false);
        var a = TonkUi.IMG.th_tb_menu;
        this._tgClose = TH.pill(this, 'th_tb_menu', '', a.w * PX, a.h * PX, function () { self._tgMenu(); },
                                { z: CardTable.Z_HUD });
        this._tgClose.setPosition(G.menu[0], G.menu[1]);
    };

    /** Vi coin goc tren phai (mockup: bang den vien vang, chu YOUR WALLET:, dong xu nuong san, so co dau phay). */
    M._tgCoinTopRight = function () {
        var dx = this.W - 889;
        if (!this._thWallet) {
            this._thWallet = TH.img('th_tb_wallet');
            this.addChild(this._thWallet, 6);
            this._coinCap = TH.text('YOUR WALLET:', 13.4, { color: CREAM, shadowColor: SH });
            this.addChild(this._coinCap, 7);
            this._coinLb = TH.text('', 17, { color: CREAM, shadowColor: SH });
            this.addChild(this._coinLb, 7);
            this._coinPlate = this._thWallet;
        }
        this._thWallet.setPosition(G.wallet[0] + dx, G.wallet[1]);
        this._coinCap.setPosition(G.walletCapX + dx, G.wallet[1] + 0.5);
        this._coinLb.setPosition(G.walletNumX + dx, G.wallet[1] + 0.5);
        this._coinBump = this._thWallet;
        this._coinXY = { x: G.walletCoinX + dx, y: G.wallet[1] };
        this.refreshCoins();
    };

    M.refreshCoins = function () {
        TgKit.table.refreshCoins.call(this);
        if (this._coinLb) this._coinLb.setString(TH.num ? TH.num(CardProfile.coins()) : comma(CardProfile.coins()));
    };

    function comma(n) {
        var s = '' + Math.round(n), out = '';
        while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
        return s + out;
    }

    /** Bang STAKE / HAND trai (khung den vien vang, vach giua nuong san): nhan trai, so phai. */
    M._tgInfoLeft = function (rows, handRow) {
        var c = this._thInfo;
        if (!c) {
            var node = new cc.Node();
            this.addChild(node, 6);
            node.setPosition(G.info[0], G.info[1]);
            node.addChild(TH.img('th_tb_info'), 0);
            c = { node: node, k: [], v: [] };
            for (var i = 0; i < 2; i++) {
                var y = G.infoRowY[i] - G.info[1];
                var kk = TH.text('', 13.4, { color: CREAM, ax: 0, shadowColor: SH });
                kk.setPosition(G.infoKX - G.info[0], y);
                node.addChild(kk, 1);
                var vv = TH.text('', 16.5, { color: cc.color(255, 255, 255), ax: 1, shadowColor: SH });
                vv.setPosition(G.infoVX - G.info[0], y);
                node.addChild(vv, 1);
                c.k.push(kk);
                c.v.push(vv);
            }
            this._thInfo = c;
        }
        for (var j = 0; j < 2; j++) {
            var r = rows[j] || {};
            c.k[j].setString(r.k || '');
            c.v[j].setString(r.v === undefined ? '' : ('' + r.v));
        }
        this._thInfoFit(c);
        this._tgHandLbl = c.v[handRow || 0];
        return c;
    };

    /**
     * Nut emoji (mat cuoi Harlem) d 42, goc TREN-PHAI vanh avatar minh (anh 05/11 "chinh luon vi tri btn emoji" - cung
     * cho voi Pusoy Dos / Hearts), z tren moi phan cua ghe; khong che mat / ten / vi xu.
     */
    M._emoInit = function () {
        var self = this;
        if (this._emoBtn && this._emoBtn.getParent()) this._emoBtn.removeFromParent(true);
        this._emoBtn = TonkUi.iconButton(this, 'emo_happy', G.emoD, function () { self._emoPick(); }, 45);
        this._emoBtn.setPosition(G.ringMe[0] + G.emoDX, G.ringMe[1] + G.emoDY);
    };

    /**
     * Emoji trong BONG BONG Harlem (memory bong-bong-emoji-canh-avatar; anh 05/11 "box chat cua user chua tuan thu
     * nguyen tac"): kem vien vang Art Deco, duoi nhon goc tren-trai chi vao avatar; goc node = DAU DUOI (bung ra tu do),
     * lac nhe, mo di. MOI ghe cung mot kieu, cung vi tri tuong doi (canh phai vanh, hoi thap): ghe phai lat ANH (duoi ben
     * phai), emoji giu nguyen. Tranh: mat / ten / chu tren vi xu / bang STAKE / nut emoji / nut DROP.
     * EMO_BUB (du, so voi TAM anh): tail = mui duoi, body = tam long than; tip = cho dat mui duoi so voi tam vanh avatar.
     */
    var EMO_BUB = { tail: [-36.2, 32.4], body: [-0.1, -1.8], size: 44,
                    tip: { me: [56, -10], left: [46, -5], right: [-46, -5] } };
    M._emoShow = function (seat, key) {
        var sv = this._seat ? this._seat[seat] : null;
        if (!sv || !TonkUi.IMG['emo_' + key] || !fileOk('th_tb_emo_bub')) return TgKit.table._emoShow.call(this, seat, key);
        if (sv.on === false) return;
        if (sv._emo) {
            try { if (sv._emo.getParent()) sv._emo.removeFromParent(true); } catch (e) { cc.log('TONK: emoji cu da bi huy (bo qua)'); }
            sv._emo = null;
        }
        sv._emoLast = key;
        var side = sv.me ? 'me' : ((sv.dir === undefined || sv.dir >= 0) ? 'left' : 'right');
        var t = EMO_BUB.tip[side], fx = (side === 'right') ? -1 : 1;
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        node.setPosition(sv.ax + t[0], sv.ay + t[1]);
        var bub = TH.img('th_tb_emo_bub');
        bub.setPosition(-EMO_BUB.tail[0] * fx, -EMO_BUB.tail[1]);
        if (fx < 0) bub.setScaleX(-bub.getScaleX());
        node.addChild(bub, 0);
        var ic = TonkUi.icon('emo_' + key, EMO_BUB.size, EMO_BUB.size);
        ic.setPosition((EMO_BUB.body[0] - EMO_BUB.tail[0]) * fx, EMO_BUB.body[1] - EMO_BUB.tail[1]);
        node.addChild(ic, 1);
        this.addChild(node, CardTable.Z_HUD - 1);
        sv._emo = node;
        node.setScale(0.1);
        node.runAction(cc.sequence(
            cc.scaleTo(0.16, 1.12).easing(cc.easeBackOut()),
            cc.scaleTo(0.10, 1.0),
            cc.rotateTo(0.12, -5 * fx), cc.rotateTo(0.22, 5 * fx), cc.rotateTo(0.22, -3 * fx), cc.rotateTo(0.14, 0),
            cc.delayTime(Math.max(0.2, TgKit.EMO_SEC - 0.8)),
            cc.spawn(cc.fadeOut(0.25), cc.scaleTo(0.25, 0.6)),
            cc.callFunc(function () { if (sv._emo === node) sv._emo = null; }),
            cc.removeSelf()));
    };

    /** Doi thu Harlem: avatar nguoi My goc Phi, ten theo mat (TonkHarlem.AV_NAME). */
    M._pickIdentities = function () {
        if (TH.AV_POOL.f.length && fileOk(TH.AV_POOL.f[0])) this.avPool = TH.AV_POOL;
        var first = !this._tgIds;
        var id = TgKit.rejoinIdentities(this._tgIds, this.seed, this.nPlayers, this.avPool);
        if (this.avPool) {
            for (var q = 1; q < id.names.length; q++) id.names[q] = TH.avName(id.avKeys[q]) || id.names[q];
        }
        this._tgIds = id;
        this.avKeys = id.avKeys;
        for (var i = 1; i < this.nPlayers; i++) this.names[i] = id.names[i];
        TonkUi.setAvatars(this.avKeys);
        this._applyAvatars();
        return first ? TgKit.pickJoiners(this.nPlayers) : id.changed;
    };

    /** Hien / an o nen giua: o Harlem la khay noc-bai + dai ha bo (man tim nguoi chi co ban trong). */
    M._tgPileShow = function (on) {
        this._pileShown = !!on;
        if (this._pileZone) this._pileZone.setVisible(false);
        if (this._thTray) this._thTray.setVisible(!!on);
        if (this._thLane) this._thLane.setVisible(!!on);
        this._thLaneTags();
    };

    /** Day nut chi hien sau khi chia; hop diem + SORT hien tu lan chia dau tien tro di. */
    M._tgHandLive = function (on) {
        TgKit.table._tgHandLive.call(this, on);
        if (on) this._thLive = true;
        if (this._thPts) this._thPts.setVisible(!!this._thLive);
        if (this._thSort) this._thSort.setVisible(!!this._thLive);
    };

    /* == bo cuc ============================================================ */

    M._layout = function (topPad) {
        this._thEnsure();
        // Ban goc dat moi thu theo bo cuc cu (ghe / nut Harlem tu biet cho cua minh); tat `state` de no khong sync
        // hai lan - dat lai so do Harlem roi moi sync mot lan o duoi.
        var st = this.state;
        this.state = null;
        try { this._pt_layout(topPad); } finally { this.state = st; }

        var W = this.W, dx = W - 889, hx = dx / 2, i;
        var self = this;
        this.us = 1;
        this.sMid = G.sMid;
        this.midW = CardSprite.W * G.sMid;
        this.midH = CardSprite.H * G.sMid;
        this.midY = G.midY;
        this.stockX = G.stockX + hx;
        this.discX = G.discX + hx;
        this.lineY = G.lineY;
        this.toastY = G.midY - 8;
        this.handY = G.handY;
        // Tha la cao hon dong nay (tren hang nut) = bo la: `_touchEnded` so voi `spreadY + 48`.
        this.spreadY = G.dropLine - 48;
        this.sOpp = G.sOpp;
        this.oppStep = CardSprite.W * G.sOpp + 3;

        // Ghe bot (Tonk luon 3 nguoi: minh, trai, phai). La up + so la canh vanh, phia trong ban.
        var L = { x: G.ringL[0], y: G.oppY }, R = { x: G.ringR[0] + dx, y: G.oppY };
        this.seatPos = [{ x: W / 2, y: 0 }, L, R, { x: W / 2, y: 434 }];
        this.seatCardX = [W / 2, G.oppCardL, G.oppCardR + dx, W / 2];
        this.seatFanX = this.seatCardX.slice();
        for (i = 1; i < this._seat.length; i++) {
            var sv = this._seat[i];
            sv.place(0, 0, (i === 2) ? -1 : 1);
            var cp = sv.chipPlate.getPosition(), dy = cp.y - 14 - 9;
            for (var q = 0; q < 3; q++) this._lockDots[i][q].setPosition(cp.x - 16 + q * 16, dy);
            this._dotAt[i] = { x: cp.x, y: dy };
        }
        var me = this._seat[0];
        me.placeMe();
        var mp = me.chipPlate.getPosition(), mdy = mp.y - 14 - 9;
        for (i = 0; i < 3; i++) this._dropDots[i].setPosition(mp.x - 16 + i * 16, mdy);
        this._dotAt[0] = { x: mp.x, y: mdy };
        this._lbPts[0].setPosition(G.ringMe[0], G.ringMe[1]);

        // Nut, hop diem, SORT, PEEK.
        this._btnDrop.setPosition(G.drop[0] + hx, G.drop[1]);
        this._btnHit.setPosition(G.hit[0] + hx, G.hit[1]);
        this._btnSpread.setPosition(G.spread[0] + hx, G.spread[1]);
        this._btnDisc.setPosition(G.disc[0] + hx, G.disc[1]);
        this._btnPeek.setPosition(G.peek[0] + dx, G.peek[1]);
        this._thPts.setPosition(G.pts[0] + dx, G.pts[1]);
        this._thSort.setPosition(G.sort[0] + dx, G.sort[1]);
        if (this._tgClose) this._tgClose.setPosition(G.menu[0], G.menu[1]);
        if (this._emoBtn) this._emoBtn.setPosition(G.ringMe[0] + G.emoDX, G.ringMe[1] + G.emoDY);

        // O khoa drop: ghe bot canh bang ten (phia dai ha bo), ghe minh dau trai nut DROP. `_dotAt` = noi chu
        // 'DROP LOCKED' bay ve (TonkTable._lockFly / ban Harlem).
        for (i = 0; i < this._seat.length && i < this._thLock.length; i++) {
            var lsv = this._seat[i], lp;
            if (i === 0) lp = { x: G.lockMe[0] + hx, y: G.lockMe[1] };
            else lp = { x: lsv.ax + ((lsv.dir < 0) ? -G.lockDX : G.lockDX), y: lsv.ay + G.lockDY };
            this._thLock[i].node.setPosition(lp.x, lp.y);
            this._dotAt[i] = lp;
        }

        // Khay + dai ha bo.
        this._thTray.setPosition(G.tray[0] + hx, G.tray[1]);
        this._thLane.setPosition(G.lane[0] + hx, G.lane[1]);
        this._thLaneGeo(G.lane[0] + hx, G.lane[1], 1);
        var tight = this._thTight;
        this._thTight = false;
        if (tight) this._thLaneTight(true);
        if (this._pileZone) this._pileZone.setVisible(false);
        this._lbTurn.setPosition(W / 2, this.lineY);

        // Vien sang quanh noc / bai thai (DrawNode ve mot lan moi lan bo cuc) + mui ten nhun.
        var w = this.midW, h = this.midH;
        var glowAt = function (dn, x) {
            dn.clear();
            CardTable.roundRect(dn, x - w / 2 - 3, self.midY - h / 2 - 3, w + 6, h + 6, 6,
                                cc.color(0, 0, 0, 0), cc.color(255, 196, 92, 255));
            dn.stopAllActions();
            dn.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.5, 110), cc.fadeTo(0.5, 255))));
        };
        glowAt(this._glowStock, this.stockX);
        glowAt(this._glowDisc, this.discX);
        // 05/11 (anh: "2 mui ten tro vao coc discard va stock dat cao hon"): mui ten nho hon chut, DAY mui ten (ca luc
        // nhun xuong thap nhat) van cach mep tren la G.arrGap - khong de len goc chi so la / chu.
        if (!this._arrS0) this._arrS0 = this._arrStock.getScale();
        this._arrStock.setScale(this._arrS0 * G.arrK);
        this._arrDisc.setScale(this._arrS0 * G.arrK);
        var ah = this._arrStock.getContentSize().height * this._arrS0 * G.arrK;
        var ay = this.midY + h / 2 + G.arrGap + G.arrAmp + ah / 2;
        this._thBob(this._arrStock, this.stockX, ay);
        this._thBob(this._arrDisc, this.discX, ay);
        if (this._discSp) {
            this._discSp.stopActionByTag(CardSprite.TAG_MOVE);
            this._discSp.setScale(this.sMid);
            this._discSp.setPosition(this.discX, this.midY);
        }

        if (st) {
            this._tgInfoLeft(this._infoRows(), 1);
            this._syncSeats();
            this._syncOpp();
            this._syncHand();
            this._syncSpreads();
            this._syncPiles();
        }
    };

    /**
     * Dai ha bo thu nho (`on`) / tra lai: lat bai cuoi van thi quat bai doi thu bay ra hai ben, dai lui len dinh va thu
     * con 0,59 (mockup tk_reveal). Khong co dong ve lai DrawNode - chi doi co / vi tri anh + dung lai bo.
     */
    M._thLaneTight = function (on) {
        on = !!on;
        if (!this._thLane || this._thTight === on) return;
        this._thTight = on;
        var hx = (this.W - 889) / 2, k = on ? G.tightK : 1;
        var cx = G.lane[0] + hx, cy = on ? G.tightY : G.lane[1];
        this._thLane.setScale(PX * k);
        this._thLane.setPosition(cx, cy);
        this._thLaneGeo(cx, cy, k);
        if (this.state) this._syncSpreads();
    };

    /**
     * So do 3 o cua dai (tam dai cx, cy, co k): moi o { x0, x1 } = vung dat la (da tru le dau tron / vach ngan), tam la
     * y, the ten tagY. O 0 = bot trai, 1 = minh, 2 = bot phai (G.laneOf).
     */
    M._thLaneGeo = function (cx, cy, k) {
        var box = [], i;
        for (i = 0; i < 3; i++) {
            var b = G.laneBox[i];
            var l = (i === 0) ? G.laneEnd : G.laneDiv, r = (i === 2) ? G.laneEnd : G.laneDiv;
            box.push({ x0: cx + (b[0] + l) * k, x1: cx + (b[1] - r) * k });
        }
        this._lane = { cx: cx, y: cy + G.laneCardDY * k, tagY: cy + G.laneTagDY * k, k: k, box: box };
    };

    /** Don bo tren ban thi an ca the ten (ban goc chi go node bo). */
    M._clearSpreadNodes = function () {
        this._pt_clearSpreadNodes();
        if (this._thTags) for (var i = 0; i < this._thTags.length; i++) this._thTags[i].node.setVisible(false);
    };

    /** Tay minh: la to (S_HAND Harlem), gan nhu khong chom; tran khung thi ep buoc. */
    M._handGeom = function (n) {
        var cw = CardSprite.W * TonkTable.S_HAND;
        var step = TonkTable.HAND_STEP;
        var total = (n - 1) * step + cw;
        if (total > G.handMaxW) { step = (G.handMaxW - cw) / Math.max(1, n - 1); total = G.handMaxW; }
        return { step: step, total: total, x0: (this.W - total) / 2, cw: cw };
    };

    /* == dai ha bo 3 o ===================================================== */

    /**
     * Co la / buoc / khe cho mot o: thu co mockup (0,687, buoc 53,7 - la tach nhau 4 diem) truoc; khong vua thi BOP
     * buoc toi 0,42 be ngang la (van thay chi so moi la), van khong vua moi thu nho la tung nac 8 %.
     */
    function laneFit(st, list, avail, S0) {
        var S = S0 || G.laneS, k0 = S / G.laneS, gin = 10 * k0, gown = 18 * k0;
        for (var it = 0; it < 14; it++) {
            var cw = CardSprite.W * S, step = G.laneStep * S / G.laneS;
            var fixed = 0, var1 = 0, prev = -1;
            for (var k = 0; k < list.length; k++) {
                var sp = st.spreads[list[k]];
                fixed += cw;
                var1 += sp.cards.length - 1;
                if (k > 0) fixed += (sp.owner !== prev) ? gown : gin;
                prev = sp.owner;
            }
            if (fixed + var1 * step <= avail) return { S: S, step: step, gin: gin, gown: gown, total: fixed + var1 * step };
            var need = var1 ? (avail - fixed) / var1 : -1;
            if (need >= cw * 0.42) return { S: S, step: need, gin: gin, gown: gown, total: avail };
            S *= 0.92; gin *= 0.92; gown *= 0.92;
        }
        return { S: S, step: CardSprite.W * S * 0.42, gin: gin, gown: gown, total: avail };
    }

    /** The ten chu bo (9-slice vua chu). */
    M._thTag = function (idx, name, x, y) {
        var t = this._thTags[idx];
        if (!t) {
            t = { node: new cc.Node() };
            this.addChild(t.node, 3);
            t.lb = TH.text('', 10.5, { color: CREAM, shadowColor: SH });
            t.node.addChild(t.lb, 1);
            this._thTags[idx] = t;
        }
        t.lb.setString(name);
        var w = Math.max(46, Math.round(t.lb.getContentSize().width) + 24);
        if (t.w !== w) {
            if (t.bg) t.bg.removeFromParent(true);
            t.bg = TH.slice9('th_tb_tag', w, 39 * PX);
            t.node.addChild(t.bg, 0);
            t.w = w;
        }
        t.node.setPosition(x, y);
        t.node.setScale((this._lane && this._lane.k) || 1);
        t.node.setVisible(true);
    };

    /**
     * The ten MOI o (ke ca o con trong): nguoi choi biet ngay bo cua ai se nam o dau. Chi hien khi dai dang hien
     * (man tim nguoi / man lat bai giu nguyen luat cu cua `_tgPileShow`).
     */
    M._thLaneTags = function () {
        var L = this._lane, b;
        if (!L || !this._thTags) return;
        var own = [1, 0, 2];
        for (b = 0; b < 3; b++) {
            var seat = own[b];
            if (!this._pileShown || seat >= (this.nPlayers || 3)) {
                if (this._thTags[b]) this._thTags[b].node.setVisible(false);
                continue;
            }
            this._thTag(b, seat === 0 ? 'YOU' : (this.names[seat] || ''), (L.box[b].x0 + L.box[b].x1) / 2, L.tagY);
        }
    };

    /**
     * Cac bo da ha tren dai 3 O (anh 05/11: "tren ban chi thay 2 o ha bai, ca 3 user deu ha thi sao" + "2 doi thu cung
     * ha bo thi bo ben trai de vao vach ngan"): MOI nguoi MOT o gan ghe minh - bot trai o trai, minh o giua, bot phai
     * o phai; bo nam GIUA o, khong bao gio qua vach ngan. O chat: bop buoc la truoc (toi 0,42 be ngang), thieu cho moi
     * thu nho la - ca 3 o cung MOT co la (o chat nhat quyet). `spNodes[i]` van ung voi `state.spreads[i]` (cham / keo
     * ghep / mui ten HIT doc theo chi so). Hoat canh bay xuong ban giu nguyen ban goc.
     */
    M._syncSpreads = function (flyIds, srcMap, defX, defY) {
        var st = this.state, i, j, k, b;
        this._clearSpreadNodes();
        if (!this._lane || !st) return;
        this._thLaneTags();
        var fly = null;
        if (flyIds && flyIds.length) {
            fly = {};
            for (i = 0; i < flyIds.length; i++) fly[flyIds[i]] = 1;
        }
        var placed = [];
        var mark = (!st.isHandOver() && st.hitMark) ? st.hitMark : null;
        var m = st.spreads.length;
        if (!m) return;
        var L = this._lane, nodes = [];
        var lists = [[], [], []];
        for (i = 0; i < m; i++) {
            var bo = G.laneOf[st.spreads[i].owner];
            lists[(bo === undefined) ? 2 : bo].push(i);
        }
        lists[2].sort(function (a, c) { return (st.spreads[a].owner - st.spreads[c].owner) || (a - c); });
        var Smin = G.laneS * L.k;
        for (b = 0; b < 3; b++) {
            if (lists[b].length) Smin = Math.min(Smin, laneFit(st, lists[b], L.box[b].x1 - L.box[b].x0, G.laneS * L.k).S);
        }
        for (b = 0; b < 3; b++) {
            var list = lists[b];
            if (!list.length) continue;
            var hx0 = L.box[b].x0, hx1 = L.box[b].x1;
            var geo = laneFit(st, list, hx1 - hx0, Smin);
            var cw = CardSprite.W * geo.S, ch = CardSprite.H * geo.S;
            var x = (hx0 + hx1) / 2 - geo.total / 2, prev = -1;
            for (k = 0; k < list.length; k++) {
                var idx = list[k], sp = st.spreads[idx];
                if (k > 0) x += (sp.owner !== prev) ? geo.gown : geo.gin;
                prev = sp.owner;
                var w = cw + geo.step * (sp.cards.length - 1), y = L.y;
                var node = new cc.Node();
                this.addChild(node, 2);
                nodes[idx] = node;
                var box = { x: x - 6, y: y - ch / 2 - 6, w: w + 12, h: ch + 12 };
                node._box = box;
                node._owner = sp.owner;
                var hot = TonkUi.slice('box_glow', box.w + 10, box.h + 10);
                hot.setPosition(box.x + box.w / 2, box.y + box.h / 2);
                hot.setVisible(false);
                node.addChild(hot, 1);
                node._hot = hot;
                for (j = 0; j < sp.cards.length; j++) {
                    var cid = sp.cards[j];
                    var cs = new CardSprite(cid, true);
                    cs.setScale(geo.S);
                    cs.setPosition(x + cw / 2 + j * geo.step, y);
                    node.addChild(cs, 2 + j);
                    if (mark && mark.indexOf(cid) >= 0 && cs.setShade) cs.setShade(cc.color(255, 120, 120));
                    if (fly && fly[cid]) placed.push({ sp: cs, id: cid, S: geo.S });
                }
                x += w;
            }
        }
        for (i = 0; i < m; i++) this.spNodes.push(nodes[i]);

        if (!placed.length) return;
        var self = this;
        for (i = 0; i < placed.length; i++) {
            (function (it, n) {
                var tx = it.sp.getPositionX(), ty = it.sp.getPositionY();
                var src = (srcMap && srcMap[it.id]) ? srcMap[it.id] : null;
                var sx = src ? src.x : defX, sy = src ? src.y : defY;
                if (sx === undefined || sy === undefined) return;
                it.sp.setVisible(false);
                var tmp = new CardSprite(it.id, true);
                if (mark && mark.indexOf(it.id) >= 0 && tmp.setShade) tmp.setShade(cc.color(255, 120, 120));
                tmp.setScale(src && src.s ? src.s : TonkTable.S_HAND);
                tmp.setPosition(sx, sy);
                self.addChild(tmp, TonkTable.Z_FLY);
                tmp.runAction(cc.sequence(
                    cc.delayTime(TonkTable.SPREAD_GAP * n),
                    cc.spawn(cc.moveTo(TonkTable.SPREAD_FLY, tx, ty).easing(cc.easeSineOut()),
                             cc.scaleTo(TonkTable.SPREAD_FLY, it.S)),
                    cc.callFunc(function () {
                        if (it.sp.getParent()) it.sp.setVisible(true);
                        tmp.removeFromParent(true);
                    })
                ));
            })(placed[i], i);
        }
    };

    /* == dong ho =========================================================== */

    /**
     * Vong dem nguoc tren vanh avatar (05/11, luat 23): phan con lai = neon, da troi = ranh toi; TRANG VANG khi con
     * hon nua, HO PHACH toi 1/4, DO 1/4 cuoi; CLOCK_WARN_SEC giay cuoi nhap nhay + tic tac moi giay (luot minh). Avatar /
     * vanh / bang ten DUNG YEN (khong nhip phong to - TonkTable._clockStart khong co nhip, ban Harlem giu vay).
     */
    M._clockDraw = function (f, rem) {
        var c = this._clk;
        if (!c) return;
        if (f < 0) f = 0; else if (f > 1) f = 1;
        var sv = this._seat[c.seat];
        if (!sv || !sv.thPT) return;
        // 06/11 luat chung: vong nhuom LIEN TUC xanh la -> vang -> do; so cung mau (chi setColor khi mau doi). 09/11 (crash
        // Spades - rac moi khung): khong cap phat gi moi khung - mau ghi vao object dung san (ringCol / numCol), sprite vong giu
        // san (sv.thSpr), setColor / setOpacity xuong engine CHI KHI gia tri doi; chuoi so chi ghep khi giay doi.
        var pt = sv.thPT[0], col = ringCol(f), kq = (f > 0.25) ? 0 : 2;
        pt.setPercentage(f * 100);
        var low = rem <= TonkDefs.CLOCK_WARN_SEC;
        var secs = Math.max(0, Math.ceil(rem));
        var ck = col.r * 65536 + col.g * 256 + col.b;
        if (sv._ringK !== ck) { sv._ringK = ck; sv.thSpr.setColor(col); }
        if (sv._clkC !== ck) {
            sv._clkC = ck;
            if (sv.clkTxt) sv.clkTxt.setColor(numCol(col));
        }
        if (sv._clkK !== kq) {
            // 1/4 cuoi: lop toi dam hon cho so noi ro
            sv._clkK = kq;
            if (sv.clkDim) sv.clkDim.setOpacity(kq === 2 ? NUM.dimLow : NUM.dim);
        }
        if (sv._clkSecs !== secs) {
            var first = !(sv._clkSecs >= 0);
            sv._clkSecs = secs;
            if (sv.clkTxt) {
                sv.clkTxt.setString('' + secs);
                // giay cuoi: CHI so bat to roi ve co (avatar dung yen); luc moi hien thi so no nhe tu nho
                sv.clkTxt.stopAllActions();
                if (low && secs > 0) {
                    sv.clkTxt.setScale(NUM.pop);
                    sv.clkTxt.runAction(cc.scaleTo(0.28, 1).easing(cc.easeBackOut()));
                } else if (first) {
                    sv.clkTxt.setScale(0.6);
                    sv.clkTxt.runAction(cc.scaleTo(0.2, 1).easing(cc.easeBackOut()));
                } else {
                    sv.clkTxt.setScale(1);
                }
            }
            // luot MINH sap het gio: tic tac moi giay
            if (low && c.seat === 0 && secs > 0 && typeof CardSnd !== 'undefined') CardSnd.play('tick');
        }
        var blink = low && Math.sin(c.t * 2 * Math.PI * TonkDefs.CLOCK_BLINK_HZ) <= 0, op = blink ? 110 : 255;
        if (sv._ringOp !== op) { sv._ringOp = op; pt.setOpacity(op); }
    };

    /** Mui ten chi coc: dat o dinh (x, y) roi nhun xuong G.arrAmp va len lai mai (RepeatForever ngoai cung). */
    M._thBob = function (node, x, y) {
        node.stopAllActions();
        node.setPosition(x, y);
        node.runAction(cc.repeatForever(cc.sequence(
            cc.moveBy(0.42, 0, -G.arrAmp).easing(cc.easeSineInOut()),
            cc.moveBy(0.42, 0, G.arrAmp).easing(cc.easeSineInOut()))));
    };

    /* == o khoa DROP (thay ba cham) ========================================= */

    // Anh lock_c / lock_o luu x1,5: than khoa cao LOCK_H0 diem o co luu; mat den (cho ghi so) lech tam anh LOCK_FACE.
    var LOCK_H0 = 54, LOCK_FACE_C = -8.11, LOCK_FACE_O = -10.39;
    var LOCK_NUM = cc.color(255, 214, 120);

    /**
     * Mot o khoa (anh 05/11: "3 cham xanh do dung ban cu" + "UI khoa 3 turn van dung cu"): khoa vang Art Deco Codex,
     * so luot con khoa ghi tren mat den (vang - luat 17: trang thai KHOA = vang cua chinh o khoa, khong dung do cua
     * CAUGHT / cam cua DROP). Tra { node, closed, open, num, k }.
     */
    M._thMkLock = function () {
        var k = G.lockH / LOCK_H0;
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        node.setCascadeColorEnabled(false);
        var closed = TH.img('th_tb_lock_c'), open = TH.img('th_tb_lock_o');
        closed.setScale(closed.getScale() * k);
        open.setScale(open.getScale() * k);
        open.setVisible(false);
        node.addChild(closed, 0);
        node.addChild(open, 0);
        var num = TH.text('3', 15, { color: LOCK_NUM, shadowColor: SH, shDY: 1 });
        num.setCascadeOpacityEnabled(true);
        num.setPosition(0, LOCK_FACE_C * k + 0.5);
        node.addChild(num, 1);
        node.setVisible(false);
        this.addChild(node, 9);
        return { node: node, closed: closed, open: open, num: num, k: k, n: -1 };
    };

    /** Tra o khoa ve dang dung yen (co 1, khong xoay, hien ro, khoa dong). */
    function lockReset(L) {
        L.node.stopAllActions();
        L.num.stopAllActions();
        L.closed.stopAllActions();
        L.node.setScale(1);
        L.node.setRotation(0);
        L.node.setOpacity(255);
        L.num.setScale(1);
        L.closed.setColor(cc.color(255, 255, 255));
        L.closed.setVisible(true);
        L.open.setVisible(false);
        L.num.setVisible(true);
        L.num.setPositionY(LOCK_FACE_C * L.k + 0.5);
    }

    /**
     * Dong bo o khoa moi ghe theo `dropLockLeft` (thay ba cham `_syncDropDots` goc; cung `_dotsHold` / `_dotBye`
     * de `_lockFly` goc va Harlem giu dung nhip):
     *   - so GIAM (qua mot luot): so bat to roi ve co, khoa lac nhe;
     *   - so TANG (bi ghep la vao bo): khoa loe do + nay;
     *   - het khoa: khoa MO bung ra roi mo di (`_thLockBye`).
     */
    M._syncDropDots = function () {
        var st = this.state, k;
        if (!this._thLock || !st) return;
        var over = st.isHandOver();
        if (!this._thLockWas) this._thLockWas = [];
        for (k = 0; k < this._thLock.length; k++) {
            var L = this._thLock[k];
            var on = (k < this.nPlayers) && !over;
            var left = on ? st.dropLockLeft(k) : 0;
            var hide = !!(this._dotsHold && this._dotsHold[k]);
            var was = this._thLockWas[k];
            this._thLockWas[k] = left;
            if (L.bye) continue;                                   // khoa mo dang bung - de yen
            if (was > 0 && left === 0 && on && !hide) { this._thLockBye(k); continue; }
            if (hide || left <= 0) {
                if (L.node.isVisible()) { lockReset(L); L.node.setVisible(false); }
                continue;
            }
            var fresh = !L.node.isVisible();
            if (fresh) lockReset(L);
            L.node.setVisible(true);
            if (L.n !== left) { L.num.setString('' + left); L.n = left; }
            if (fresh || was === undefined) continue;
            if (left < was) this._thLockTick(L);
            else if (left > was) this._thLockUp(L);
        }
    };

    /** Qua mot luot khoa: so moi bat to roi ve co, khoa lac nhe. */
    M._thLockTick = function (L) {
        lockReset(L);
        L.node.runAction(cc.sequence(cc.rotateTo(0.06, -11), cc.rotateTo(0.08, 9), cc.rotateTo(0.08, -5),
                                     cc.rotateTo(0.06, 0)));
        L.num.setScale(2.1);
        L.num.runAction(cc.scaleTo(0.26, 1).easing(cc.easeBackOut()));
        if (typeof CardSnd !== 'undefined') CardSnd.play('click');
    };

    /** Khoa bi cong them luot (doi thu ghep la vao bo cua ghe nay): loe do + nay. */
    M._thLockUp = function (L) {
        lockReset(L);
        L.closed.runAction(cc.sequence(cc.tintTo(0.08, 255, 90, 70), cc.delayTime(0.25), cc.tintTo(0.3, 255, 255, 255)));
        L.node.runAction(cc.sequence(cc.scaleTo(0.12, 1.35).easing(cc.easeBackOut()), cc.scaleTo(0.14, 1)));
        L.num.setScale(2.1);
        L.num.runAction(cc.scaleTo(0.26, 1).easing(cc.easeBackOut()));
    };

    /** Het khoa: doi sang khoa MO, nay len, lac, roi phong to mo di + sao bung; xong thi an. */
    M._thLockBye = function (k) {
        var L = this._thLock[k];
        if (!L) return;
        lockReset(L);
        L.bye = true;
        L.node.setVisible(true);
        L.closed.setVisible(false);
        L.open.setVisible(true);
        L.num.setVisible(false);
        var p = L.node.getPosition();
        TH.fx.stars(this, p.x, p.y, 10, 7, 34, 0.1, 0.55);
        if (typeof CardSnd !== 'undefined') CardSnd.play('click');
        L.node.runAction(cc.sequence(
            cc.scaleTo(0.12, 1.3).easing(cc.easeBackOut()),
            cc.rotateTo(0.07, -12), cc.rotateTo(0.09, 10), cc.rotateTo(0.07, 0),
            cc.delayTime(0.3),
            cc.spawn(cc.scaleTo(0.36, 2.0).easing(cc.easeSineOut()), cc.fadeOut(0.36)),
            cc.callFunc(function () {
                L.bye = false;
                lockReset(L);
                L.node.setVisible(false);
            })));
    };

    /** Ban goc goi khi ba cham "chao" - ban Harlem la khoa mo bung. */
    M._dotFarewell = function (k) { this._thLockBye(k); };

    /**
     * Vua ha bo (minh hoac bot): bang Harlem 'DROP LOCKED' + o khoa to co SO LUOT dap ra giua ban, giu mot nhip, roi
     * bay ve cho o khoa cua ghe do; toi noi o khoa DAP xuong (to -> dung co, vong song) + so bat. Logic giu nhu ban goc
     * (mot bang mot luc, `_dotsHold` chan o khoa cho toi khi bang bay toi).
     */
    M._lockFly = function (seat) {
        var self = this;
        seat = seat | 0;
        var at = this._dotAt && this._dotAt[seat];
        if (!at || !this._thLock || !this._thLock[seat]) return;
        var old = this._lockFlyNode;
        if (old) {
            if (this._dotsHold) this._dotsHold[old.__seat | 0] = false;
            if (old.getParent()) old.removeFromParent(true);
        }
        var w = new cc.Node();
        w.__seat = seat;
        this._lockFlyNode = w;
        w.setCascadeOpacityEnabled(true);
        this.addChild(w, 9000);
        var nT = this.state ? this.state.dropLockLeft(seat) : TonkDefs.DROP_LOCK_TURNS;
        var who = (seat === 0) ? 'DROP LOCKED' : ((this.names[seat] || '') + ': DROP LOCKED');
        var t1 = TH.text(who, 18, { color: CREAM, shadowColor: SH, shDY: 2 });
        var t2 = TH.text(nT + (nT === 1 ? ' TURN' : ' TURNS'), 14, { color: LOCK_NUM, shadowColor: SH, shDY: 1.5 });
        var kL = 1.7, lockW = 88 * PX * (G.lockH / LOCK_H0) * kL;
        var tw = Math.max(t1.getContentSize().width, t2.getContentSize().width);
        var lw = Math.round(lockW + tw + 66), lh = 58;
        var plate = TH.slice9('th_tb_tag', lw, lh);
        w.addChild(plate, 0);
        var lx = -lw / 2 + 24 + lockW / 2, tx = lx + lockW / 2 + 12 + tw / 2;
        var big = TH.img('th_tb_lock_c');
        big.setScale(big.getScale() * (G.lockH / LOCK_H0) * kL);
        big.setPosition(lx, 3);
        w.addChild(big, 1);
        var bn = TH.text('' + nT, 15 * kL, { color: LOCK_NUM, shadowColor: SH, shDY: 1.5 });
        bn.setPosition(lx, 3 + LOCK_FACE_C * (G.lockH / LOCK_H0) * kL + 0.5);
        w.addChild(bn, 2);
        t1.setPosition(tx, 8);
        t2.setPosition(tx, -12);
        t1.setCascadeOpacityEnabled(true);          // chu mo cung bang (TonkUi.text khong tu bat cascade)
        t2.setCascadeOpacityEnabled(true);
        bn.setCascadeOpacityEnabled(true);
        w.addChild(t1, 2);
        w.addChild(t2, 2);
        w.setPosition(this.W / 2, this.midY);
        w.setScale(2.2);
        w.setOpacity(0);
        if (!this._dotsHold) this._dotsHold = [];
        this._dotsHold[seat] = true;
        this._syncDropDots();
        if (typeof CardSnd !== 'undefined') CardSnd.play('meld');
        w.runAction(cc.sequence(
            cc.spawn(cc.fadeIn(0.1), cc.scaleTo(0.22, 0.94).easing(cc.easeIn(2))),
            cc.scaleTo(0.1, 1).easing(cc.easeBackOut()),
            cc.delayTime(1.05),
            cc.spawn(cc.moveTo(0.42, at.x, at.y).easing(cc.easeSineIn()),
                     cc.scaleTo(0.42, 0.2),
                     cc.fadeOut(0.42)),
            cc.callFunc(function () {
                if (w.getParent()) w.removeFromParent(true);
                if (self._lockFlyNode === w) self._lockFlyNode = null;
                self._dotsHold[seat] = false;
                self._syncDropDots();
                var L = self._thLock[seat];
                if (!L || !L.node.isVisible() || L.bye) return;
                lockReset(L);
                // dap xuong: to + trong -> qua co mot chut -> dung co; vong song + so bat
                L.node.setScale(2.4);
                L.node.setOpacity(0);
                L.node.runAction(cc.sequence(
                    cc.spawn(cc.fadeIn(0.08), cc.scaleTo(0.18, 0.9).easing(cc.easeIn(2))),
                    cc.scaleTo(0.12, 1).easing(cc.easeBackOut())));
                L.num.setScale(1);
                L.num.runAction(cc.sequence(cc.delayTime(0.18), cc.scaleTo(0.1, 1.7), cc.scaleTo(0.18, 1).easing(cc.easeBackOut())));
                var p = L.node.getPosition();
                TH.fx.shock(self, p.x, p.y, 8, 0.4, 0.18);
                if (typeof CardSnd !== 'undefined') CardSnd.play('toss');
            })
        ));
    };

    /* == cham bo tren ban = HIT ============================================== */

    /**
     * Anh 05/11 ("cham vao bo chua hit duoc, phai an nut HIT"): nhu Tongits - dang chon MOT la (luot minh, da boc) ma
     * cham vao mot bo tren dai thi GHEP luon vao dung bo do; la khong vua bo -> bao 'THAT CARD DOES NOT HIT', giu la
     * dang chon (cham bo khac duoc ngay). Chua chon la ma cham bo -> nhac chon la. Con lai giu nguyen ban goc (keo tha,
     * cham dup, nut HIT).
     */
    M._touchBegan = function (p) {
        var st = this.state;
        if (st && !st.isHandOver() && st.turn === 0 && !this.busy && st.flags.phase === 'POST_DRAW' &&
            this.spNodes && this.spNodes.length && this._hitHand(p) < 0) {
            var idx = this._spreadUnder(p, -1);
            if (idx >= 0) {
                if (this.sel >= 0) {
                    var mv = st.legalMoves(0), i;
                    for (i = 0; i < mv.length; i++) {
                        if (mv[i].t === 'HIT' && mv[i].c === this.sel && mv[i].sp === idx) { this._apply(mv[i], 0); return true; }
                    }
                    this._toast('THAT CARD DOES NOT HIT');
                    return true;
                }
                this._toast(this.selSet ? 'PICK ONE CARD TO HIT' : 'PICK A CARD, THEN TAP A SPREAD');
                return true;
            }
        }
        return this._pt_touchBegan(p);
    };

    /* == don ban (van moi / PLAY AGAIN / bot roi) ============================ */

    /**
     * Anh 05/11 ("ket thuc 1 van ma Finding players lai thi text de len 1 dong thu tren ban tu van truoc"): ngoai bai /
     * bo / noc cua ban goc, don CA phan Harlem: bang ly do + hop diem lat bai, chu ket van con bay, dong nhac luot,
     * toast, emoji tren ghe, o khoa + bang DROP LOCKED dang bay, the HIT, the ten dai, dai thu nho, la bai thai.
     */
    M._tgWipeBoard = function () {
        this._pt_tgWipeBoard();
        var i;
        this._clockStop();
        if (this._thRevNode && this._thRevNode.getParent()) this._thRevNode.removeFromParent(true);
        this._thRevNode = null;
        if (this._thEndNode && this._thEndNode.getParent()) this._thEndNode.removeFromParent(true);
        this._thEndNode = null;
        if (this._toastNode && this._toastNode.getParent()) this._toastNode.removeFromParent(true);
        this._toastNode = null;
        this._setTurnLine('', '');
        if (this._seat) {
            for (i = 0; i < this._seat.length; i++) {
                var sv = this._seat[i];
                if (sv._emo) {
                    try { if (sv._emo.getParent()) sv._emo.removeFromParent(true); } catch (e) { cc.log('TONK: emoji cu da bi huy (bo qua)'); }
                    sv._emo = null;
                }
                if (sv.turn) sv.turn.setVisible(false);
            }
        }
        if (this._lockFlyNode) {
            if (this._lockFlyNode.getParent()) this._lockFlyNode.removeFromParent(true);
            this._lockFlyNode = null;
        }
        this._dotsHold = [];
        this._thLockWas = [];
        if (this._thLock) {
            for (i = 0; i < this._thLock.length; i++) {
                this._thLock[i].bye = false;
                lockReset(this._thLock[i]);
                this._thLock[i].node.setVisible(false);
            }
        }
        if (this._thHit) {
            for (i = 0; i < this._thHit.length; i++) { this._thHit[i].stopAllActions(); this._thHit[i].setVisible(false); this._thHit[i]._tx = undefined; }
        }
        var ar = [this._arrStock, this._arrDisc, this._glowStock, this._glowDisc];
        for (i = 0; i < ar.length; i++) if (ar[i]) ar[i].setVisible(false);
        if (this._tgHideCenter) this._tgHideCenter();
    };

    /** Bang STAKE / HAND: 'LAST HAND' + '10 OF 10' vuot be ngang bang thi thu ca hai cho vua (khong de len nhau). */
    M._thInfoFit = function (c) {
        var avail = (G.infoVX - G.infoKX) - 10;
        for (var j = 0; j < c.k.length; j++) {
            var kw = c.k[j].getContentSize().width, vw = c.v[j].getContentSize().width;
            var f = (kw + vw > avail) ? avail / (kw + vw) : 1;
            c.k[j].stopAllActions();
            c.k[j].setScale(f);
            c.v[j].setScale(f);
            c.v[j]._popK = f;
        }
    };

    /* == hop hoi / menu ===================================================== */

    /**
     * Hop hoi Harlem (mockup tk_leave). LEAVE GAME? = cua club + dong phu + canh bao do (so coin mat); hop khac:
     * dong phu, nut CONFIRM cam / CANCEL den.
     */
    M.confirmBox = function (title, sub, onYes, onNo) {
        if (title === 'LEAVE GAME?') {
            return TH.askBox(this, { title: title, sub: 'Back to the lobby - this match ends.', warn: sub,
                                     yes: 'LEAVE', no: 'STAY', onYes: onYes, onNo: onNo }).node;
        }
        return TH.askBox(this, { title: title, sub: sub, art: null, yes: 'CONFIRM', no: 'CANCEL',
                                 yesKind: 'orange', onYes: onYes, onNo: onNo }).node;
    };

    /**
     * MENU trong ban (mockup tk_menu): bang son mai vien vang tha xuong duoi nut menu, ba dong icon nuong san - SHOP /
     * GAME RULES / LEAVE GAME (do). Ban test them dong CHEAT o duoi bang. Cham ngoai bang = dong.
     */
    M._tgMenu = function () {
        var self = this;
        var root = new cc.Node();
        this.addChild(root, CardTable.Z_POPUP);
        var a = TonkUi.IMG.th_ui_menu4;
        var pw = a.w * PX, ph = a.h * PX;
        var cx = 194, cy = 466.5 - ph / 2;          // mep tren bang giu cho cu (ngay duoi nut MENU)
        var panel = new cc.Node();
        panel.setPosition(cx, cy + ph / 2);
        panel.setCascadeOpacityEnabled(true);
        root.addChild(panel, 1);
        var bg = TH.img('th_ui_menu4');
        bg.setPosition(0, -ph / 2);
        panel.addChild(bg, 0);
        // tam 4 dong = giua cac vach vang do tren menu4.webp (px 53 | 159 | 245 | 334 | 436, tam anh 232)
        var hasSnd = (typeof CardSnd !== 'undefined');
        var sw = null;
        var rows = [
            { label: 'SHOP', dy: 70.0, cb: function () { self._tgStore(); } },
            { label: 'SOUND', dy: 16.7, stay: true, sound: true, cb: function () {
                if (!hasSnd) return;
                var on = !(CardSnd.isOn('sfx') || CardSnd.isOn('music'));
                CardSnd.setOn('sfx', on);
                CardSnd.setOn('music', on);
                if (on) { CardSnd.play('click'); TH.music('table'); }
                if (sw) { sw.on.setVisible(on); sw.off.setVisible(!on); }
            } },
            { label: 'GAME RULES', dy: -32.0, cb: function () { self._tgRules(); } },
            { label: 'LEAVE GAME', dy: -85.0, col: TH.RED, cb: function () { self.askLeave(); } }
        ];
        if (TgKit.cheatOn()) rows.push({ label: 'CHEAT', dy: -ph / 2 - 20, cheat: true, cb: function () { self._tgCheat(); } });
        var rects = [], i;
        for (i = 0; i < rows.length; i++) {
            var r = rows[i], ry = cy + r.dy;
            if (r.cheat) {
                var cb = TH.button(root, 'black', 'CHEAT', 120, null, { size: 16, h: 34 });
                cb.setPosition(cx, ry);
                rects.push(cc.rect(cx - 60, ry - 17, 120, 34));
                continue;
            }
            var lb = TH.text(r.label, 17, { color: r.col || CREAM, ax: 0, shadowColor: SH, shDY: 2 });
            lb.setPosition(cx - pw / 2 + 140 * PX - cx, r.dy - ph / 2);
            panel.addChild(lb, 2);
            if (r.sound) {
                // cong tac bat / tat (Codex): bat = long cam nut vang ben phai, tat = long den nut ben trai
                var son = hasSnd && (CardSnd.isOn('sfx') || CardSnd.isOn('music'));
                sw = { on: TH.img('th_ui_sw_on'), off: TH.img('th_ui_sw_off') };
                var swx = pw / 2 - 48, swk = 0.72;
                sw.on.setScale(sw.on.getScale() * swk);
                sw.off.setScale(sw.off.getScale() * swk);
                sw.on.setPosition(swx, r.dy - ph / 2);
                sw.off.setPosition(swx, r.dy - ph / 2);
                sw.on.setVisible(son);
                sw.off.setVisible(!son);
                panel.addChild(sw.on, 2);
                panel.addChild(sw.off, 2);
            }
            rects.push(cc.rect(cx - pw / 2 + 10, ry - 26, pw - 20, 52));
        }
        panel.setAnchorPoint(0.5, 1);
        panel.setScale(0.3);
        panel.runAction(cc.scaleTo(0.18, 1).easing(cc.easeBackOut()));
        var ls = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () {
                if (TonkUi.gone(root)) { TonkHarlem.unlisten(ls); return false; }
                return true;
            },
            onTouchEnded: function (touch) {
                var q = self.convertToNodeSpace(touch.getLocation());
                for (var k = 0; k < rects.length; k++) {
                    if (!cc.rectContainsPoint(rects[k], q)) continue;
                    if (rows[k].stay) { rows[k].cb(); return; }      // SOUND: bat / tat tai cho, bang van mo
                    TonkHarlem.unlisten(ls);
                    root.removeFromParent(true);
                    rows[k].cb();
                    return;
                }
                TonkHarlem.unlisten(ls);
                root.removeFromParent(true);
            }
        });
        cc.eventManager.addListener(ls, -60);
        root._onBack = function () { TonkHarlem.unlisten(ls); root.removeFromParent(true); };
        return root;
    };

    /** Cua hang / luat Harlem (TonkHarlemShop.js / TonkHarlemLobby.js); chua co thi ban chung. */
    M._tgStore = function () {
        var self = this;
        if (TH.openShop) {
            return TH.openShop(this, { onChange: function () { self.refreshCoins(); self._refreshSkin(); },
                                       onClose: function () { self.refreshCoins(); } });
        }
        return TgKit.table._tgStore.call(this);
    };

    M._tgRules = function () {
        if (TH.openRules) return TH.openRules(this);
        return TgKit.table._tgRules.call(this);
    };

    /** Nen ban Harlem theo ni dang chon (16:9 phu vua, man rong gian dai giua). */
    M._buildFelt = function () {
        TonkUi.preload();
        this._tgBg = TH.tableBg(this.W, this.H);
        this.addChild(this._tgBg, 0);
    };

    M._refreshSkin = function () {
        if (this._tgBg && this._tgBg.getParent()) this._tgBg.removeFromParent(true);
        this._tgBg = TH.tableBg(this.W, this.H);
        this.addChild(this._tgBg, 0);
        var ch = this.getChildren(), i;
        for (i = 0; i < ch.length; i++) {
            if (ch[i] && ch[i]._applyFrame && ch[i].cardId !== undefined && !ch[i].faceUp) ch[i]._applyFrame();
        }
    };

    TH.G = G;
    TH.thSeat = thSeat;
})();
