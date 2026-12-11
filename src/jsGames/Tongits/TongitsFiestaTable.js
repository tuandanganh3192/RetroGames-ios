/**
 * Tongits - TongitsFiestaTable.js - BAN CHOI FIESTA GRANDE (mockup tg1_fiesta_table + bo trong ban anh duyet 03/11/2026:
 * tgf_sapaw_f, tgf_blocked_f, tgf_peek, tgf_finding, tgv_e1 / tgv_e2 (menu 4 dong), tgf_confirm, tgf_leave_f,
 * tgf_broke; nut FIGHT hang hanh dong mau VANG - tgv_btns hang 1, anh chot "mot mau moi trang thai").
 *
 * Object `M` cac ham CUNG TEN voi TongitsTable (va TgKit tron vao no) - TongitsTable.js tron `TongitsFiesta.table` de
 * GHI DE, ban goc cua TongitsTable giu ten `_pt<ten>`; ham cua TgKit KHONG co ban `_pt` (TgKit.mix chay SAU) - goi
 * `TgKit.table.<ten>.call(this, ...)`. Hang so hinh hoc trong bang `G` (diem thiet ke 889x500, do tu mockup / 1,728).
 * Khoanh khac (START, chia, lat bai, TONGITS / BISAKLAT, FIGHT, ket van, ket tran) o TongitsFiestaShow.js - file nay
 * KHONG dinh nghia ten cua show.
 *
 * Ghe / nut dung ham Fiesta cung hop dong voi TgKit.seat / TgKit.button: `_build` doi tam hai ham do roi goi ban goc -
 * khong sua file dung chung (TgKit / TonkUi / CardKit). Moi hinh la manh Codex tach tu mockup
 * (tongits-reskin-art/table: mk_iso.py -> cut/align_iso.py -> cut_tb.py), nam o res/TongitsFiesta/tb/.
 * Viet ES5 (SpiderMonkey cua JSB).
 */
(function () {
    var TF = TongitsFiesta, PX = TF.PX;
    var M = TF.table || {};
    TF.table = M;
    if (!TF.lobby) TF.lobby = {};

    // Manh ban (x1,8 px moi diem, le 2 px) - tongits-reskin-art/table/cut_tb.py (+ cut_btn.py / cut_timer.py).
    TF.add({
        tf_tb_menu: { f: 'tb/menu.webp', w: 80, h: 80 },
        tf_tb_wallet: { f: 'tb/wallet.webp', w: 438, h: 72 },
        // bang STAKE / HAND mot dong treo giua mep tren (anh 04/11 v6, phuong an 1; Codex r3/plq, 3 hoa vang in san)
        // 06/11 (anh: "Bang Stake, hand x phia tren cho to hon"): cat lai x1,35 tu to Codex r3/plq.png (u0611t/cut_stake.py)
        tf_tb_stake: { f: 'tb/stake.webp', w: 489, h: 73 },
        tf_tb_peek: { f: 'tb/peek.webp', w: 238, h: 88 },               // PEEK bat: xanh + mat
        tf_tb_peek_used: { f: 'tb/peek_used.webp', w: 237, h: 88 },     // PEEK da dung: xam + mat + dau tich vang
        tf_tb_unblock: { f: 'tb/unblock.webp', w: 244, h: 87 },         // UNBLOCK tat: xam + may quay xam
        tf_tb_unblock_on: { f: 'tb/unblock_on.webp', w: 256, h: 99 },   // UNBLOCK bat: xanh + huy hieu video do + quang
        tf_tb_pts: { f: 'tb/pts.webp', w: 215, h: 140 },
        tf_tb_sort: { f: 'tb/sort.webp', w: 136, h: 132 },
        tf_tb_tray: { f: 'tb/tray.webp', w: 463, h: 208 },
        tf_tb_mat: { f: 'tb/mat.webp', w: 221, h: 153, ins: [40, 40, 40, 40] },   // chieu banig duoi bo (9-slice)
        tf_tb_arrow: { f: 'tb/arrow.webp', w: 55, h: 64 },
        tf_tb_plate: { f: 'tb/plate.webp', w: 159, h: 46, ins: [46, 0, 46, 0] },  // bang ten + co banderitas hai dau
        tf_tb_ring: { f: 'tb/ring.webp', w: 140, h: 131 },
        tf_tb_pill: { f: 'tb/pill.webp', w: 178, h: 50, ins: [56, 0, 30, 0] },    // vien coin (dong xu ben trai)
        tf_tb_dealer: { f: 'tb/dealer.webp', w: 46, h: 47 },
        // vong dem nguoc NGAY TREN vanh vang avatar (anh 04/11: "bo dong ho ma vong quay dem ngay tren avatar, ro va noi
        // bat"; mau Gin _gvSeat): ranh do ruou + 3 vong neon Codex (xanh / ho phach / do), giua dai = giua vanh vang
        // (minh 39,8 du; ghe bot dung CHUNG bo anh thu G.tmOppK = 33,9 / 39,8), tam vong = tam anh -
        // tongits-reskin-art/timer/cut_timer.py
        tf_tb_tm_track: { f: 'tb/tm_track.webp', w: 193, h: 193 },
        tf_tb_tm_green: { f: 'tb/tm_green.webp', w: 193, h: 193 },
        tf_tb_tm_amber: { f: 'tb/tm_amber.webp', w: 191, h: 191 },
        tf_tb_tm_red: { f: 'tb/tm_red.webp', w: 193, h: 193 },
        tf_tb_meld: { f: 'tb/b_meld.webp', w: 212, h: 87 },
        // anh 04/11 v4: "discard va sapaw dang cung mau, doi moi button 1 mau" -> Codex to mau lai chinh nut MELD (cung vien
        // vang, satin): SAPAW xanh ngoc, DISCARD cam hoang hon (khac MELD tim, FIGHT vang, CHALLENGE do, FOLD / PEEK xanh
        // duong) - r2/tbk3.png, r2/cut_tbk2.py
        tf_tb_sapaw: { f: 'tb/b_sapaw.webp', w: 215, h: 89 },
        tf_tb_discard: { f: 'tb/b_discard.webp', w: 229, h: 88 },
        tf_tb_fight: { f: 'tb/b_fight.webp', w: 281, h: 117 },          // FIGHT vang (tgv_btns hang 1) + quang mo
        // nut TONGITS! (anh 04/11 v6: di het tay trong luot nay) - vang kim chu do in san, Codex r3/tgbtn cung to nut hanh dong
        tf_tb_tongits: { f: 'tb/b_tongits.webp', w: 297, h: 127 },
        // chuoi TONGITS! v8 (Codex r5, nen trong suot, cong sang): vien vang om mep la + vet sang duoi la bay
        tf_fx_cardglow: { f: 'fx/cardglow.webp', w: 292, h: 381 },
        tf_fx_trail: { f: 'fx/trail.webp', w: 643, h: 128 },
        tf_tb_glow: { f: 'tb/glow.webp', w: 229, h: 117, ins: [62, 0, 62, 0] },    // quang sang nut MELD / SAPAW khi bat
        tf_tb_lock: { f: 'tb/lock.webp', w: 38, h: 48 },                // o khoa vang tren FIGHT bi khoa (tgf_blocked_f)
        tf_tb_blocked: { f: 'tb/blocked.webp', w: 161, h: 50 },         // huy hieu BLOCKED (dia o khoa + bang do)
        tf_tb_tag: { f: 'tb/tag.webp', w: 134, h: 43, ins: [22, 0, 22, 0] },      // the "SAPAW" tren bo: XANH NGOC nhu nut SAPAW (luat 17)
        tf_tb_spec: { f: 'tb/spec.webp', w: 126, h: 43, ins: [26, 0, 26, 0] },    // nhan SPECIAL bo dac biet tren tay: hong fiesta + 2 sao
        tf_tb_hot: { f: 'tb/hot.webp', w: 231, h: 171, ins: [46, 46, 46, 46] },   // vien den vang quanh chieu dang keo toi
        tf_tb_peektag: { f: 'tb/peektag.webp', w: 339, h: 109 },        // the go "PEEK ALL HANDS"
        tf_tb_peekglow: { f: 'tb/peekglow_l.webp', w: 426, h: 180 },    // vien sang hinh mat quanh quat PEEK (phai = lat)
        tf_tb_findring: { f: 'tb/findring.webp', w: 160, h: 158 },      // vanh vang ruc (tim nguoi / den luot)
        tf_tb_emo_bub: { f: 'tb/emo_bub.webp', w: 170, h: 132 }         // bong bong emoji kem vien vang + co (Codex 04/11)
    });
    // Vong loe "den luot" cua TgKit._clockStart (ring_turn xanh cua Tonk) -> vanh vang ruc Fiesta.
    TF.remap({ ring_turn: 'tf_tb_findring' });

    /*
     * Hinh hoc ban (diem thiet ke, khung 889 x 500), do tren mockup tg1_fiesta_table (px cat / 1,728). Man rong hon
     * 889: cot trai giu x, cot phai cong (W - 889), giua cong (W - 889) / 2 - xem `_layout`. Ghe phai = doi xung ghe trai.
     */
    var G = {
        menu: [29.2, 476.0],
        wallet: [760.7, 471.9], walletCapX: 717.0, walletNumX: 804.0, walletTY: 473.7, walletCapS: 11.5, walletNumS: 16.5,
        // bang STAKE / HAND giua mep tren (anh 04/11 v6, mockup stake_hand_1_giua_tren): tam y (x = W / 2), khe chu moi
        // nua [trong, ngoai] tinh tu tam (hoa giua 0, hoa hai dau +-87,8 du), co nhan / so / dong xu, khe, lech doc
        // bang STAKE / HAND x1,35 (06/11): giu MEP TREN cu (495,6), chu / dong xu / khe to theo cung ti le
        plq: [0, 475.3], plqSlot: [11.5, 108.7], plqTY: 0.5, plqKS: 13.5, plqVS: 18.2, plqVY: 0.4, plqCoin: 16.9, plqCoinY: 0,
        plqGap: 6.8, plqCoinGap: 3.4,
        peek: [819.7, 275.8], unblock: [818.3, 229.2], peekT: [18.6, 1.3, 16], unblockT: [17.5, -0.9, 13.4],
        pts: [829.6, 134.0], ptsCapY: 161.0, ptsNumY: 132.5, ptsFullY: 109.2, ptsCapS: 11.5, ptsNumS: 26, ptsFullS: 10.3,
        sort: [840.6, 56.4], sortTY: 39.6, sortS: 11.6,
        // vong dem nguoc (nhu Gin): xanh khi con > 1/2, ho phach toi 1/4, do 1/4 cuoi; nhap nhay CLOCK_WARN_SEC giay cuoi
        clkBlinkOp: 110, tmOppK: 33.9 / 39.8,
        // 05/11 so giay giua avatar: co chu = size x duong kinh avatar; lop toi = fx/orb nhuom den rong discK x duong kinh,
        // opacity discOp; mau so = mau 3 anh vong (tb/tm_green / amber / red, trung binh diem dac) nang sang `lift` ve
        // trang; giay cuoi: so loe trang + lop toi ung do (discHot, discHotOp) roi ve trong `flash` giay
        num: { size: 0.40, discK: 0.86, discOp: 165, discHot: cc.color(128, 14, 14), discHotOp: 200, flash: 0.38, lift: 0.22,
               cols: [cc.color(78, 232, 64), cc.color(242, 181, 36), cc.color(242, 80, 67)] },
        nameS: 12.5, chipS: 13, cntStock: 20, cntOpp: 22, lineK: 12 / 14, btnS: 15.5, fightS: 25,
        fightEdge: cc.color(92, 40, 4), litOp: 95, pileEdge: 3.5,
        tray: [444.2, 321.2], arrow: [392.1, 384.3],
        btnY: 148.6, meld: 240.7, sapaw: 363.1, fight: 504.6, fightY: 152.8, discard: 655.7, btnTY: 2.7,
        // ringImg = cho dat ANH vanh vang (tb/ring.webp lech tam: tam lo + mep ngoai nhin thay lech (-1,0, +2,3) px anh) cho tam
        // vanh NHIN THAY = tam avatar / vong dem. 09/11 (anh: "vong quay chua ghep chuan voi avatar ... check cac game khac"): do
        // lai tren harness (tonk-reskin-art/fit0911/ringfit.py) - [54,1, 386,0] -> [53,94, 386,04]; ghe phai dung CUNG anh
        // (khong lat) nen lech nay KHONG doi dau (truoc: doi dau -> ghe phai vanh lech 1,65 du sang trai so vong dem).
        ring: [53.2, 384.8], ringImg: [53.94, 386.04], ringD: 72.9,     // ghe trai (bot); ghe phai doi xung
        plateD: [3.8, 48.1], pillD: [2.1, -46.8], cntS: 0.52,
        ringMe: [48.6, 107.6], ringMeK: 1.175, plateMeD: [7.5, 48.1], pillMe: [62.8, 30.7], pillMeW: 100,
        // nut emoji ~42 diem (anh 03/11: nut emoji to hon). 04/11 (anh, Pusoy Dos: "btn emoji de giong vi tri voi cac game
        // bai khac"): GOC TREN-PHAI vong avatar minh nhu Gin (+58, +48) / Pusoy (+68, +40) - o day lui ra (+77, +41)
        // cho khoi cham dia D (94,3, 132,8). Tay bai giu mep trai handL, tam tay bai 458,5 nhu mockup: handR = W - handRM
        dealerMe: [94.3, 132.8], emo: [126.0, 149.0], emoD: 42, handL: 173, handRM: 143,
        avD: 62, avMeD: 74,
        handY: 59.5, meldS: 0.64,
        // chieu banig: le quanh khoi la (du) - ngang, tren, duoi bo minh, duoi bo bot. Anh 04/11 v4 ("bo ha xuong ban
        // chua vao giua slot ro"): le TREN = DUOI (vanh chieu deu ~14 px anh moi phia) -> khoi la nam giua long chieu,
        // ca bo minh lan bo bot (truoc: duoi bo bot 19,3 theo mockup LIZA -> bai nam cao)
        matX: 18.0, matT: 9.5, matB: 9.5, matBotB: 9.5,
        // chieu -> vien den vang (tgf_sapaw_f): khung = chieu + (3,3 / 7,8), the SAPAW tam tren mep chieu -1,4;
        // huy hieu BLOCKED: anh 04/11 v4 "text blocked va khoa dat mep DUOI la bai" -> tam cach mep duoi chieu blkDY
        // (de len day la ~11 du, treo qua vanh duoi chieu)
        hotPad: [3.3, 7.8], hotDY: 0.9, tagDY: -1.4, blkDY: 7.0, blkTX: 9.0,
        // quat bai doi thu dang ngua (PEEK / lat bai cuoi van): co la, buoc toi da, be ngang toi da, ban kinh cung,
        // tam doc la giua, mep ngoai quat cach tam vanh avatar; vien sang = quat + le
        fanS: 0.64, fanStep: 20, fanMax: 232, fanR: 300, fanY: 403, fanGap: 60, fanGlowX: 46, fanGlowY: 33,
        peekTag: [441.6, 427.4], peekTagSize: 14.6, peekTagTY: 0.5,
        find: [458.0, 313.4], findSize: 40, findDeck: [444.4, 216.0], findS: 1.0,
        // nhan SPECIAL bo dac biet tren tay (anh 04/11 v4): bang hong cao specK x anh (~19,6 du, nhu tag_plate cu 20),
        // chu trang co specS, be ngang toi thieu, le chu hai dau (sao + vien)
        specK: 0.82, specS: 11.5, specTY: 0.6, specMinW: 64, specPad: 22, specSep: 3,
        // bo tren ban (anh 04/11 v4 muc 14, `_tfMeldPlan`): khe chieu - vat khac, nua cao dong luot, khe hang trong cot bot
        // (thuong / san), le chieu cot san, khe bo san, san buoc la bot (x be ngang la; bo minh san 9 nhu ban goc)
        mxGap: 1.5, mxLineH: 10, mxRowGap: 6, mxRowGapMin: 3, mxPadMin: 5.5, mxPad: 6, mxStepK: 0.22, mxColX: 11, mxFanPad: 3
    };

    /*
     * 09/12 iOS ngang (TongitsFiesta.safeX = S > 0): cot TRAI (menu, hai ghe bot qua `ring` - ghe phai doi xung, ghe minh,
     * vien coin + dia D minh, nut emoji) cong S, cot PHAI (vi, PEEK / UNBLOCK, hop PTS, SORT) tru S - doi thang trong G (TF.G
     * dung chung voi TongitsFiestaShow). Khu bo bot bam theo ghe (fx). S = 0 (Android): khong dung toi G -> y nguyen tung
     * diem. G0 = so goc, ap lai tu G0 nen goi nhieu lan khong cong don.
     */
    var SAFE_L = ['menu', 'ring', 'ringImg', 'ringMe', 'pillMe', 'dealerMe', 'emo'];
    // bang MENU 4 dong (khai duoi file) + hai mep tay bai (handL tu trai, handRM tu mep phai: tay bai khong de len ghe minh / SORT)
    var SAFE_LX = ['menuX', 'menuLX', 'menuSndLX', 'menuSwX', 'handL', 'handRM'];
    var SAFE_R = ['wallet', 'peek', 'unblock', 'pts', 'sort'], SAFE_RX = ['walletCapX', 'walletNumX'];
    var G0 = null;
    function tfSafeG() {
        var S = TF.safeX ? TF.safeX() : 0, i, k;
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

    var GOLD = TF.GOLD, CREAM = cc.color(255, 240, 214), SH = cc.color(26, 8, 4), WHITE = cc.color(255, 255, 255);
    var DIMC = cc.color(150, 140, 150), DIM_TX = cc.color(196, 186, 190);

    function fileOk(k) {
        var a = TonkUi.IMG[k];
        if (!a) return false;
        try { return jsb.fileUtils.isFileExist((a.dir || TF.DIR) + a.f); } catch (e) { return true; }
    }

    /** Avatar tron co `d` diem: key tf_* / TonkUi; thieu file thi avatar mac dinh cua TonkUi. */
    function avSprite(key, d) {
        if (key && TonkUi.IMG[key] && fileOk(key)) return TonkUi.icon(key, d, d);
        return TonkUi.avatar(1, d);
    }

    /** Vanh vang ruc quanh avatar dang den luot (manh Codex tgf_finding), co theo vanh avatar `k`. */
    function glow(k) {
        var sp = TF.img('tf_tb_findring');
        sp.setScale(sp.getScale() * k);
        return sp;
    }

    function comma(n) {
        var s = '' + Math.round(n), neg = s.charAt(0) === '-', out = '';
        if (neg) s = s.substr(1);
        while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
        return (neg ? '-' : '') + s + out;
    }

    function snd(name, i) { if (typeof CardSnd !== 'undefined') CardSnd.play(name, i); }

    /**
     * 05/11 (anh: "them so vao giua avatar khi dem nguoc" - luat chung moi game bai): cum SO GIAY con lai dat o TAM
     * avatar `d` du. Lop toi = qua cau sang fx/orb (anh Codex co san, tron, mo mep) nhuom DEN, rong G.num.discK x d (mep mo
     * nam trong long vanh vang); so = Montserrat ExtraBold (font so cua theme: vi, xu, diem) co G.num.size x d, bong toi.
     * Tao MOT lan luc dung ghe (khong DrawNode, khong ve lai moi khung). Hop dong TgKit: setString (chi goi khi giay
     * doi) / setColor / setVisible (TgKit._clockStart / _clockStop bat tat). `_lbNum` / `_disc` cho `_clockDraw` + harness.
     */
    function clockNum(d) {
        var n = new cc.Node();
        var disc = TF.img('tf_fx_orb');
        disc.setColor(cc.color(0, 0, 0));
        disc.setOpacity(G.num.discOp);
        disc.setScale(d * G.num.discK / TonkUi.IMG.tf_fx_orb.w);
        n.addChild(disc, 0);
        var lb = TF.text('', Math.round(d * G.num.size), { color: WHITE, shadowColor: cc.color(0, 0, 0), shDY: 1.5 });
        lb.setPosition(0, 1);
        n.addChild(lb, 1);
        n._disc = disc;
        n._lbNum = lb;
        n.setString = function (s) { lb.setString(s); };
        n.setColor = function (c) { lb.setColor(c); };
        return n;
    }
    /** Mau so = mau vong nang sang G.num.lift ve trang (do / ho phach dam doc ro tren lop toi), cung sac. */
    // 09/11 (phien chinh: crash Spades = rac JS MOI KHUNG tren SpiderMonkey arm64): _clockDraw chay MOI KHUNG -> numCol / lerpC
    // ghi vao object DUNG SAN (setColor JSB chep gia tri nen dung lai duoc), khong cc.color moi moi khung. Ai can GIU mau qua
    // khung sau thi tu chep.
    var NC_OUT = cc.color(255, 255, 255), LC_OUT = cc.color(255, 255, 255), BLACK = cc.color(0, 0, 0);
    function numCol(col) {
        var k = G.num.lift;
        NC_OUT.r = Math.round(col.r + (255 - col.r) * k);
        NC_OUT.g = Math.round(col.g + (255 - col.g) * k);
        NC_OUT.b = Math.round(col.b + (255 - col.b) * k);
        NC_OUT.a = 255;
        return NC_OUT;
    }
    /** Noi suy mau a -> b theo u (0..1) - ghi vao LC_OUT dung san. */
    function lerpC(a, b, u) {
        LC_OUT.r = Math.round(a.r + (b.r - a.r) * u);
        LC_OUT.g = Math.round(a.g + (b.g - a.g) * u);
        LC_OUT.b = Math.round(a.b + (b.b - a.b) * u);
        LC_OUT.a = 255;
        return LC_OUT;
    }
    /** Mau so = mau vong; dung nhip sang dang chay. */
    function numColor(nm, col) {
        if (!nm || !nm._lbNum) return;
        nm._lbNum.lb.stopAllActions();
        nm.setColor(numCol(col));
    }
    /** Giay cuoi (moi lan doi so): so loe TRANG roi ve mau vong, lop toi ung do roi ve den - KHONG phong to gi ca. */
    function numFlash(nm, col) {
        if (!nm || !nm._lbNum) return;
        var lb = nm._lbNum.lb, disc = nm._disc, q = G.num, c2 = numCol(col);
        lb.stopAllActions();
        lb.setColor(WHITE);
        lb.runAction(cc.tintTo(q.flash, c2.r, c2.g, c2.b));
        disc.stopAllActions();
        disc.setColor(q.discHot);
        disc.setOpacity(q.discHotOp);
        disc.runAction(cc.spawn(cc.tintTo(q.flash, 0, 0, 0), cc.fadeTo(q.flash, q.discOp)));
    }
    /** Het luot: tra lop toi ve den + opacity goc, bo nhip dang chay (cum da an bang setVisible). */
    function numReset(nm) {
        if (!nm || !nm._lbNum) return;
        nm._lbNum.lb.stopAllActions();
        nm._disc.stopAllActions();
        nm._disc.setColor(BLACK);
        nm._disc.setOpacity(G.num.discOp);
    }

    /** Bat `node` ra tu co ~0 ve co hien tai sau `delay` (luat 19: o / hang trong popup hien lan luot). */
    function popIn(node, delay, dur) {
        var s0 = node.getScale();
        node.setScale(s0 * 0.01);
        node.runAction(cc.sequence(cc.delayTime(delay || 0), cc.scaleTo(dur || 0.26, s0).easing(cc.easeBackOut())));
        return node;
    }

    /** Nhip tho vo han (to len `k` lan roi ve) tu sau `delay` - co goc doc LUC BAT DAU (popIn co the dang chay). */
    function breathe(node, k, sec, delay) {
        node.runAction(cc.sequence(cc.delayTime(delay || 0), cc.callFunc(function () {
            var s0 = node.getScale();
            node.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(sec, s0 * k).easing(cc.easeSineInOut()),
                                                        cc.scaleTo(sec, s0).easing(cc.easeSineInOut()))));
        })));
    }

    /* == ghe =============================================================== */

    /**
     * Ghe Fiesta - cung hop dong TgKit.seat (avatar, turn, clkBase, clkProg, clkNum, namePlate, name, chipPlate,
     * chipIcon, chip, cntBg, cnt, dealer, pts, avKey; place / placeMe / show / setAvatar / setName / setChips /
     * setCount / setInfo / showPts / hidePts). Avatar trong vanh vang (tf_tb_ring), bang ten co banderitas tren, vien
     * coin duoi. Dong ho (04/11): vong dem nguoc chay NGAY TREN vanh vang avatar o moi ghe (ranh + neon), khong con
     * dong ho / so giay rieng canh avatar.
     */
    function tfSeat(layer, o) {
        o = o || {};
        var me = !!o.me, z = (o.z === undefined) ? 2 : o.z;
        var sv = { z: z, layer: layer };
        var D = me ? G.avMeD : G.avD;
        sv.turn = me ? new cc.Node() : glow(1);
        sv.avatar = avSprite(me ? 'avatar_me' : null, D);
        sv.avKey = me ? 'avatar_me' : null;
        sv._avS = sv.avatar.getScale();
        sv.ring = TF.img('tf_tb_ring');
        if (me) sv.ring.setScale(sv.ring.getScale() * G.ringMeK);
        // 04/11 (anh): vong dem nguoc NGAY TREN vanh vang avatar, ro + noi bat (mau Gin _gvSeat). clkBase = ranh do ruou
        // (phan da troi); clkProg = NUT chua 3 ProgressTimer radial (xanh / ho phach / do, chieu kim dong ho, TgKit chi
        // setVisible / setPosition / setPercentage no; `_clockDraw` lo phan tram + mau + nhap nhay). 05/11 (anh, luat
        // chung): clkNum = cum SO GIAY + lop toi tron GIUA avatar (clockNum), TgKit bat / tat cung vong.
        var tmK = me ? 1 : G.tmOppK;
        sv.clkBase = TF.img('tf_tb_tm_track');
        sv.clkBase.setScale(sv.clkBase.getScale() * tmK);
        sv.clkProg = new cc.Node();
        sv.tfPT = [];
        var cols = ['green', 'amber', 'red'], q;
        for (q = 0; q < cols.length; q++) {
            var A = TonkUi.IMG['tf_tb_tm_' + cols[q]];
            var pt = new cc.ProgressTimer(new cc.Sprite((A.dir || TF.DIR) + A.f));
            pt.setType(0);                      // radial
            pt.setReverseDirection(true);
            pt.setScale(PX * tmK);
            pt.setPercentage(100);
            pt.setVisible(q === 0);
            sv.clkProg.addChild(pt, 1);
            sv.tfPT.push(pt);
        }
        sv.clkProg.setPercentage = function (p) { for (var j = 0; j < sv.tfPT.length; j++) sv.tfPT[j].setPercentage(p); };
        sv.clkProg.getSprite = function () { return { setColor: function () {} }; };
        sv.clkNum = clockNum(D);
        sv.npH = TonkUi.IMG.tf_tb_plate.h * PX;
        sv.npW0 = TonkUi.IMG.tf_tb_plate.w * PX;
        sv.namePlate = TF.slice9('tf_tb_plate', sv.npW0, sv.npH);
        sv.name = TF.text('', G.nameS, { color: CREAM, shadowColor: SH });
        var pa = TonkUi.IMG.tf_tb_pill;
        sv.cpW = me ? G.pillMeW : pa.w * PX;
        sv.chipPlate = TF.slice9('tf_tb_pill', sv.cpW, pa.h * PX);
        sv.chipIcon = new cc.Node();            // dong xu nuong san trong vien coin
        sv.chip = TF.text('', G.chipS, { color: GOLD, ax: 0, shadowColor: SH });
        sv.cntBg = new cc.Node();
        sv.cnt = TF.text('', 12, { color: CREAM });
        sv.dealer = TF.img('tf_tb_dealer');
        sv.pts = TF.text('', 30, { color: WHITE, shadowColor: SH, shDY: 2 });

        layer.addChild(sv.turn, z - 1);
        layer.addChild(sv.avatar, z);
        layer.addChild(sv.ring, z + 1);
        layer.addChild(sv.clkBase, z + 2);
        layer.addChild(sv.clkProg, z + 3);
        layer.addChild(sv.clkNum, z + 3);       // 05/11: gan SAU vong dem - duoi bang ten / vien coin / dia D / emoji
        layer.addChild(sv.namePlate, z + 4);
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

        // Vong dem nguoc (anh 04/11 v4: "luon bat dau o dinh 0h va quay theo chieu kim dong ho"): moi ghe nhu nhau,
        // KHONG xoay / lat - ProgressTimer radial dao chieu: day thi mep cat o 12 gio, het dan thi mep cat quet theo
        // chieu kim dong ho (12 -> 3 -> 6 -> 9 -> 12), phan con lai la cung tu mep cat toi 12 gio.
        // (ax, ay) = tam vanh avatar; s = +1 ghe trai / minh, -1 ghe phai (doi xung).
        var put = function (ax, ay, s) {
            sv.ax = ax; sv.ay = ay;
            sv.avatar.setPosition(ax, ay);
            sv.turn.setPosition(ax, ay);
            sv.pts.setPosition(ax, ay);
            if (me) {
                sv.ring.setPosition(ax + (G.ringImg[0] - G.ring[0]) * G.ringMeK, ay + (G.ringImg[1] - G.ring[1]) * G.ringMeK);
                sv.namePlate.setPosition(ax + G.plateMeD[0], ay + G.plateMeD[1]);
                sv.name.setPosition(ax + G.plateMeD[0], ay + G.plateMeD[1] + 0.5);
                sv.chipPlate.setPosition(G.pillMe[0], G.pillMe[1]);
                sv.chip.setPosition(G.pillMe[0] - sv.cpW / 2 + 30, G.pillMe[1] + 0.5);
                sv.clkBase.setPosition(ax, ay);
                sv.clkProg.setPosition(ax, ay);
                sv.clkNum.setPosition(ax, ay);
                sv.dealer.setPosition(G.dealerMe[0], G.dealerMe[1]);
            } else {
                sv.ring.setPosition(ax + (G.ringImg[0] - G.ring[0]), ay + (G.ringImg[1] - G.ring[1]));
                var px = ax + s * G.plateD[0], py = ay + G.plateD[1];
                sv.namePlate.setPosition(px, py);
                sv.name.setPosition(px, py + 0.5);
                var cx = ax + s * G.pillD[0], cy = ay + G.pillD[1];
                sv.chipPlate.setPosition(cx, cy);
                sv.chip.setPosition(cx - sv.cpW / 2 + 30, cy + 0.5);
                sv.clkBase.setPosition(ax, ay);
                sv.clkProg.setPosition(ax, ay);
                sv.clkNum.setPosition(ax, ay);
                sv.dealer.setPosition(ax - s * 33, ay + 27);
            }
        };
        // `fx` giu dung nghia TgKit.seat (px + dir * 40): TongitsTable._layout tinh mep khu bo bot tu no.
        // Ban goc goi place(100 | W - 100, seatY, +-1, s): tam vanh = px - dir * 46,8 (mockup 53,2) - giu seatY cua ban
        // goc (banner bop ban thi ghe tut theo).
        sv.place = function (px, py, dir) {
            sv.dir = (dir < 0) ? -1 : 1;
            sv.fx = px + sv.dir * (40 + (layer._safeX || 0));   // 09/12: ghe doi vao S -> mep khu bo bot cung doi
            put(px - sv.dir * (100 - G.ring[0]), py + (G.ring[1] - 384), sv.dir);
        };
        sv.placeMe = function () { sv.fx = G.ringMe[0]; put(G.ringMe[0], G.ringMe[1], 1); };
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
            // Bang ten 9-slice vua chu (ten dai CHARMAINE / ANGELICA), khong nho hon bang cua mockup.
            var w = Math.max(sv.npW0, Math.round(sv.name.getContentSize().width) + 56);
            if (w !== sv._npW) {
                var old = sv.namePlate;
                var np = TF.slice9('tf_tb_plate', w, sv.npH);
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
            sv.pts.setColor(col || WHITE);
            sv.pts.setVisible(true);
        };
        sv.hidePts = function () {
            sv.pts.setVisible(false);
            sv.avatar.setColor(WHITE);
        };
        return sv;
    }

    /* == nut ================================================================ */

    // Nut hang hanh dong: nhan -> manh (pill tach tu mockup, ve dung co) + co chu; `halo` = bat thi co quang vang (mockup
    // tgf_sapaw_f: SAPAW bat co quang, DISCARD bat KHONG quang; FIGHT vang da co quang trong anh).
    var BTN = {
        MELD: { k: 'tf_tb_meld', halo: true },
        SAPAW: { k: 'tf_tb_sapaw', halo: true },
        FIGHT: { k: 'tf_tb_fight', big: true, col: cc.color(255, 252, 240), sh: cc.color(70, 28, 0), dim: cc.color(138, 120, 114) },
        // DISCARD cam (anh 04/11 v4, moi nut mot mau); bat = than sang (khong quang, nhu mockup tgf_sapaw_f), tat = than
        // nhuom toi nhu MELD / SAPAW (khong con anh xam rieng)
        DISCARD: { k: 'tf_tb_discard' }
    };

    /**
     * Nut hang hanh dong Fiesta cung hop dong TgKit.button (setEnabled / setLabel / isEnabled / isAd / setAd).
     * BAT = than sang + quang vang nhap nho sau nut; TAT = than nhuom toi + chu xam (mockup tgf_sapaw_f: MELD / FIGHT
     * tat, SAPAW sang). FIGHT them `setLock(on)`: o khoa nho truoc chu khi bi sapaw (mockup tgf_blocked_f).
     */
    function tfActBtn(layer, label, cb, parent) {
        var b = BTN[label];
        var a = TonkUi.IMG[b.k], bw = a.w * PX, bh = a.h * PX;
        var col = b.col || WHITE, shc = b.sh || cc.color(30, 10, 24);
        var n = TF.pill(parent || layer, b.k, b.big ? '' : label, bw, bh, cb,
                        { size: G.btnS, ty: G.btnTY, color: col, shadowColor: shc, shDY: 2, z: parent ? 3 : 8 });
        var body = n.vis.getChildren()[0];
        if (b.big) {
            // FIGHT vang (tgv_btns hang 1): chu trang VIEN NAU DAM deu + bong - nhan rieng thay nhan cua pill
            n.lb.setVisible(false);
            var big = TF.text(label, G.fightS, { color: col, shadowColor: shc, shDY: 2.5, outline: G.fightEdge, outlineW: 1.6 });
            big.setPosition(0, G.btnTY);
            n.vis.addChild(big, 2);
            n.lb = big;
        }
        var halo = null, lit = null;
        if (b.halo && fileOk('tf_tb_glow')) {
            // quang tach tu SAPAW sang (229 px quanh than 215 px): be ngang = than + 14 px anh
            var ga = TonkUi.IMG.tf_tb_glow;
            // hai lop chong nhau: quang tach ra kha mong, mot lop tren ni do gan nhu khong thay
            halo = new cc.Node();
            halo.setCascadeOpacityEnabled(true);
            for (var hq = 0; hq < 2; hq++) halo.addChild(TF.slice9('tf_tb_glow', bw + 14 * PX, ga.h * PX), 0);
            halo.setPosition(0, 1.2);
            n.vis.addChild(halo, -1);
            halo.setVisible(false);
            // than SANG hon khi bat (mockup tgf_sapaw_f): ban sao than cong sang (additive) mo
            lit = TF.img(b.k);
            lit.setScale(body.getScale());
            TF.fx.additive(lit);
            lit.setOpacity(G.litOp);
            n.vis.addChild(lit, 1);
            lit.setVisible(false);
        }
        var onBody = null;
        if (b.on && fileOk(b.on) && body) {
            onBody = TF.img(b.on);
            onBody.setScale(body.getScale());
            onBody.setPosition(body.getPosition());
            n.vis.addChild(onBody, body.getLocalZOrder());
        }
        var lock = null;
        if (label === 'FIGHT' && fileOk('tf_tb_lock')) {
            lock = TF.img('tf_tb_lock');
            n.vis.addChild(lock, 3);
            lock.setVisible(false);
        }
        var on = true, locked = false;
        var se = n.setEnabled;
        var lay = function () {
            var tw = n.lb.getContentSize().width;
            if (lock && locked) {
                var lw = TonkUi.IMG.tf_tb_lock.w * PX;
                lock.setPosition(-(tw + lw + 5) / 2 + lw / 2, G.btnTY);
                n.lb.setPositionX((lw + 5) / 2);
            } else n.lb.setPositionX(0);
        };
        n.setEnabled = function (v) {
            v = !!v;
            on = v;
            se(v);
            if (body) body.setColor(v ? WHITE : (b.dim || DIMC));
            if (onBody) { onBody.setVisible(v); if (body) body.setVisible(!v); }
            n.lb.setColor(v ? col : DIM_TX);
            if (lit) lit.setVisible(v);
            if (halo) {
                halo.stopAllActions();
                halo.setVisible(v);
                if (v) {
                    halo.setOpacity(255);
                    halo.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.7, 150), cc.fadeTo(0.7, 255))));
                }
            }
        };
        n.isEnabled = function () { return on; };
        n.setLock = function (v) {
            v = !!v;
            if (!lock || v === locked) return;
            locked = v;
            lock.setVisible(v);
            lay();
        };
        n.setLabel = function (s) { n.lb.setString(s); lay(); };
        return n;
    }

    /**
     * Nut tro giup PEEK / UNBLOCK (cot phai). Trang thai = anh: PEEK bat (xanh + mat), PEEK quang cao bat (xanh + huy
     * hieu video), PEEK da dung (xam + mat + dau tich), UNBLOCK tat (xam + may quay xam), UNBLOCK bat (xanh + huy hieu
     * video do, mockup tgf_blocked_f). PEEK tat ma chua dung = anh bat nhuom xam.
     */
    function tfBoostBtn(layer, label, cb, parent, style) {
        var peek = (label === 'PEEK');
        var a = TonkUi.IMG[peek ? 'tf_tb_peek' : 'tf_tb_unblock'], bw = a.w * PX, bh = a.h * PX;
        var T = peek ? G.peekT : G.unblockT;
        var n = TF.pill(parent || layer, peek ? 'tf_tb_peek' : 'tf_tb_unblock', label, bw, bh, cb,
                        { size: T[2], tx: T[0], ty: T[1], color: WHITE, shadowColor: cc.color(16, 18, 40), shDY: 2,
                          z: parent ? 3 : 8 });
        var base = n.vis.getChildren()[0];
        var alt = {};
        // anh trang thai khac: co that (cung mat do 1,8), lech tam do tren mockup so voi anh nen cua nut
        var mk = function (k, dx, dy) {
            if (!TonkUi.IMG[k] || !fileOk(k)) return null;
            var sp = TF.img(k);
            sp.setPosition(dx, dy);
            n.vis.addChild(sp, 0);
            sp.setVisible(false);
            return sp;
        };
        alt.vid = peek ? mk('tf_tb_unblock_on', -0.8, -2.0) : mk('tf_tb_unblock_on', 0.6, -0.9);
        alt.used = peek ? mk('tf_tb_peek_used', -0.3, -1.2) : null;
        var on = true, ad = !!(style && style.ad);
        var se = n.setEnabled;
        var refresh = function () {
            var used = peek && (layer.peekLeft | 0) <= 0;
            var show;
            if (peek) {
                if (on) show = (ad && alt.vid) ? alt.vid : base;
                else if (used && alt.used) show = alt.used;
                else show = base;
            } else {
                show = (on && alt.vid) ? alt.vid : base;
            }
            base.setVisible(show === base);
            if (alt.vid) alt.vid.setVisible(show === alt.vid);
            if (alt.used) alt.used.setVisible(show === alt.used);
            // PEEK tat ma chua dung (khong phai luot minh): anh bat nhuom xam
            base.setColor((peek && !on && show === base) ? DIMC : WHITE);
            n.lb.setColor(on ? WHITE : DIM_TX);
        };
        n.setEnabled = function (v) { on = !!v; se(on); refresh(); };
        n.isEnabled = function () { return on; };
        n.isAd = function () { return ad; };
        n.setAd = function (v) { ad = !!v; refresh(); };
        n.refresh = refresh;
        refresh();
        return n;
    }

    function tfButton(layer, label, w, h, cb, parent, style, orig) {
        var b = BTN[label];
        if (b && TonkUi.IMG[b.k] && fileOk(b.k)) return tfActBtn(layer, label, cb, parent);
        if ((label === 'PEEK' || label === 'UNBLOCK') && fileOk('tf_tb_peek')) return tfBoostBtn(layer, label, cb, parent, style);
        return orig.call(TgKit, layer, label, w, h, cb, parent, style);
    }

    /* == dung khung ======================================================= */

    M._build = function () {
        var self = this;
        this._safeX = tfSafeG();             // 09/12 iOS ngang: truoc moi thu dat theo G
        this._uiFont = TF.FONT;
        var oSeat = TgKit.seat, oBtn = TgKit.button;
        TgKit.seat = tfSeat;
        TgKit.button = function (layer, label, w, h, cb, parent, style) {
            return tfButton(layer, label, w, h, cb, parent, style, oBtn);
        };
        try {
            this._pt_build();
        } finally {
            TgKit.seat = oSeat;
            TgKit.button = oBtn;
        }
        // Vien sang quanh bo dang keo toi (_dnHot cua ban goc) -> khung vang Codex: moi lan ban goc xoa _dnHot thi an
        // khung Fiesta theo (hotClear / _apply / _highlightUnder deu goi _dnHot.clear()).
        var dn = this._dnHot;
        if (dn) {
            var oc = dn.clear;
            dn.clear = function () { oc.call(dn); self._tfHotHide(); };
        }
        TF.music('table');
    };

    /** Dung mot lan cac manh rieng cua ban Fiesta (goi tu `_layout` - lan dau la ngay cuoi `_pt_build`). */
    M._tfEnsure = function () {
        if (this._tfBuilt) return;
        this._tfBuilt = true;
        var self = this;
        // Khay noc / bai thai: hien cung o nen (`_tgPileShow`) - man tim nguoi chi co ban trong (tgf_finding).
        this._tfTray = TF.img('tf_tb_tray');
        this.addChild(this._tfTray, 1);
        this._tfTray.setVisible(!!this._pileShown);
        this._tfMats = [];
        this._tfBlk = [];

        // Mui ten vang nhun tren noc / bai thai thay mui ten TonkUi.
        var arr = function (old) {
            var sp = TF.img('tf_tb_arrow');
            sp.setVisible(false);
            self.addChild(sp, TongitsTable.Z_LABEL);
            if (old) old.removeFromParent(true);
            return sp;
        };
        if (fileOk('tf_tb_arrow')) {
            this._arrStock = arr(this._arrStock);
            this._arrDisc = arr(this._arrDisc);
        }

        // Hop DIEM TAY tim (PTS / so / POINTS) thay huy hieu cu.
        if (this._ptsBadge) this._ptsBadge.setVisible(false);
        if (this._lbPtsCap) this._lbPtsCap.setVisible(false);
        if (this._lbPtsFull) this._lbPtsFull.setVisible(false);
        if (this._lbBadge) this._lbBadge.setVisible(false);
        var box = new cc.Node();
        this.addChild(box, TongitsTable.Z_LABEL);
        box.addChild(TF.img('tf_tb_pts'), 0);
        var cap = TF.text('PTS', G.ptsCapS, { color: CREAM, shadowColor: SH });
        cap.setPosition(0, G.ptsCapY - G.pts[1]);
        box.addChild(cap, 1);
        var num = TF.text('0', G.ptsNumS, { color: GOLD, shadowColor: cc.color(40, 10, 60), shDY: 2.5 });
        num.setPosition(0, G.ptsNumY - G.pts[1]);
        box.addChild(num, 1);
        var full = TF.text('POINTS', G.ptsFullS, { color: CREAM, shadowColor: SH });
        full.setPosition(0, G.ptsFullY - G.pts[1]);
        box.addChild(full, 1);
        this._tfPts = box;
        this._tfPtsNum = num;

        // SORT: nut go tron co hai la bai nuong san, chu tren bang nho duoi.
        if (this._btnSort) this._btnSort.setVisible(false);
        var sa = TonkUi.IMG.tf_tb_sort;
        this._tfSort = TF.pill(this, 'tf_tb_sort', 'SORT', sa.w * PX, sa.h * PX, function () {
            if (self.state && !self.fighting && !self._gx) self._tgSort();        // khoa suot chuoi TONGITS! (v8)
        }, { size: G.sortS, ty: G.sortTY - G.sort[1], color: CREAM, shadowColor: SH, shDY: 1.5, z: TongitsTable.Z_LABEL });
        // Truoc khi chia xong (man tim nguoi, dang chia) chua co hop diem / SORT - mockup tgf_finding; `_syncButtons` bat.
        this._tfPts.setVisible(!!this._handLive);
        this._tfSort.setVisible(!!this._handLive);
    };

    /** Nut MENU (go cham bon o vuong) thay nut menu TonkUi; vi coin / bang thong tin dung o `_layout`. */
    M._tgSkin = function () {
        var self = this;
        if (!fileOk('tf_tb_menu')) return TgKit.table._tgSkin.call(this);
        if (this._hudBg) this._hudBg.setVisible(false);
        if (this._btnExit) this._btnExit.setVisible(false);
        if (this._coinTag) this._coinTag.setVisible(false);
        if (this._lbTitle) this._lbTitle.setVisible(false);
        var a = TonkUi.IMG.tf_tb_menu;
        this._tgClose = TF.pill(this, 'tf_tb_menu', '', a.w * PX, a.h * PX, function () { self._tgMenu(); },
                                { z: CardTable.Z_HUD });
        this._tgClose.setPosition(G.menu[0], G.menu[1]);
    };

    /** Vi coin goc tren phai (mockup: bang go vien vang, chu YOUR WALLET:, dong xu, so co dau phay). */
    M._tgCoinTopRight = function () {
        var dx = this.W - 889;
        if (!this._tfWallet) {
            this._tfWallet = TF.img('tf_tb_wallet');
            this.addChild(this._tfWallet, 6);
            this._coinCap = TF.text('YOUR WALLET:', G.walletCapS, { color: CREAM, shadowColor: SH });
            this.addChild(this._coinCap, 7);
            this._coinLb = TF.text('', G.walletNumS, { color: GOLD, ax: 0, shadowColor: SH });
            this.addChild(this._coinLb, 7);
            this._coinPlate = this._tfWallet;
        }
        this._tfWallet.setPosition(G.wallet[0] + dx, G.wallet[1]);
        this._coinCap.setPosition(G.walletCapX + dx, G.walletTY);
        this._coinLb.setPosition(G.walletNumX + dx, G.walletTY);
        this._coinBump = this._tfWallet;
        this._coinXY = { x: 783.4 + dx - (this._safeX || 0), y: G.wallet[1] };
        this.refreshCoins();
    };

    M.refreshCoins = function () {
        TgKit.table.refreshCoins.call(this);
        if (this._coinLb) this._coinLb.setString(comma(CardProfile.coins()));
    };

    /**
     * Bang STAKE / HAND (anh 04/11 v6 chot phuong an 1 "giua, bam mep tren" - xem/r2/stake_hand_1_giua_tren): MOT dong
     * tren bang go vien vang treo GIUA mep tren (Codex r3/plq, cung kieu bang YOUR WALLET; 3 hoa vang in san o hai dau
     * + giua). Nua trai: STAKE + dong xu + so cuoc; nua phai: HAND / LAST HAND + "x OF y". Moi nua can giua trong khe
     * giua hai hoa (G.plqSlot), dai qua thi thu nho DEU ca cum (khong ep ngang). Bo o vuong ben trai cu -> cot bo thu
     * 3 / 4 cua bot trai rong ra (`_tfMeldPlan` khong con bang de ne). Tra { h } cho ban goc.
     */
    M._tgInfoLeft = function (rows, handRow) {
        var c = this._tfInfo, i;
        if (!c) {
            var node = new cc.Node();
            this.addChild(node, 5);            // duoi vien coin cua ghe tren (z 6)
            node.addChild(TF.img('tf_tb_stake'), 0);
            c = { node: node, k: [], v: [], half: [], h: TonkUi.IMG.tf_tb_stake.h * PX, w: TonkUi.IMG.tf_tb_stake.w * PX };
            for (i = 0; i < 2; i++) {
                var hf = new cc.Node();
                hf.setPosition((i ? 1 : -1) * (G.plqSlot[0] + G.plqSlot[1]) / 2, G.plqTY);
                node.addChild(hf, 1);
                var kk = TF.text('', G.plqKS, { color: CREAM, shadowColor: SH });
                hf.addChild(kk, 1);
                var vv = TF.text('', G.plqVS, { color: WHITE, shadowColor: SH });
                hf.addChild(vv, 1);
                c.k.push(kk);
                c.v.push(vv);
                c.half.push(hf);
            }
            c.coin = TonkUi.IMG.tf_fx_coin ? TonkUi.icon('tf_fx_coin', G.plqCoin, G.plqCoin) : null;
            if (c.coin) c.half[0].addChild(c.coin, 1);
            this._tfInfo = c;
        }
        c.node.setPosition((this.W || 889) / 2, G.plq[1]);
        var slot = G.plqSlot[1] - G.plqSlot[0];
        for (var j = 0; j < 2; j++) {
            var r = rows[j] || {};
            c.k[j].setString(r.k || '');
            c.v[j].setString(r.v === undefined ? '' : ((typeof r.v === 'number') ? comma(r.v) : ('' + r.v)));
            // cum: nhan [khe] (dong xu [khe]) so - can giua o tam khe, rong qua khe thi thu nho deu
            var kw = c.k[j].getContentSize().width, vw = c.v[j].getContentSize().width;
            var cw = (j === 0 && c.coin) ? G.plqCoin : 0;
            var tot = kw + G.plqGap + (cw ? cw + G.plqCoinGap : 0) + vw, x = -tot / 2;
            c.k[j].setPosition(x + kw / 2, 0);
            x += kw + G.plqGap;
            if (cw) { c.coin.setPosition(x + cw / 2, G.plqCoinY); x += cw + G.plqCoinGap; }
            c.v[j].setPosition(x + vw / 2, G.plqVY);
            c.half[j].setScale(tot > slot ? slot / tot : 1);
        }
        this._tgHandLbl = c.v[handRow || 0];
        return c;
    };

    /** Nut emoji (mat cuoi Fiesta) canh vong dong ho cua minh. */
    M._emoInit = function () {
        var self = this;
        if (this._emoBtn && this._emoBtn.getParent()) this._emoBtn.removeFromParent(true);
        this._emoBtn = TonkUi.iconButton(this, 'emo_happy', G.emoD, function () { self._emoPick(); }, 45);
        this._emoBtn.setPosition(G.emo[0], G.emo[1]);
    };

    /**
     * Toast Fiesta: chu kem tren BANG GO narra vien vang (bang ten popup, gian theo chu) thay o den mo cua TgKit. KHONG
     * duoi, khong dinh ghe nao (04/11, anh bat o Pusoy Dos: toast co duoi chia vao ghe tren trong nhu nguoi do noi);
     * cho dat + nhip troi / mo giu y TgKit._toast (giua ban; dang co bang thi sat mep tren, tren bang).
     */
    var TOAST = { k: 0.62, size: 26 };
    M._toast = function (msg, col) {
        if (!TonkUi.IMG.tf_ui_plaque || !fileOk('tf_ui_plaque')) return TgKit.table._toast.call(this, msg, col);
        if (this._toastNode && !TonkUi.gone(this._toastNode) && this._toastNode.getParent()) this._toastNode.removeFromParent(true);
        this._toastNode = null;
        var t = new cc.Node();
        t.setCascadeOpacityEnabled(true);
        var plq = TF.title(t, msg, 0, 0, { size: TOAST.size, color: col || GOLD, z: 1 });
        plq.setCascadeOpacityEnabled(true);
        t.setScale(TOAST.k);
        var top = this._tgPopupOpen();
        t._tgToast = true;
        t.setPosition(this.W / 2, top ? this.H - 76 : ((this.toastY === undefined) ? this.H / 2 : this.toastY));
        this.addChild(t, top ? CardTable.Z_POPUP + 1 : CardTable.Z_HUD - 1);
        this._toastNode = t;
        var self = this;
        t.runAction(cc.sequence(
            cc.spawn(cc.moveBy(2.0, 0, 44).easing(cc.easeSineOut()),
                     cc.sequence(cc.delayTime(1.2), cc.fadeOut(0.8))),
            cc.callFunc(function () { if (self._toastNode === t) self._toastNode = null; }),
            cc.removeSelf()));
    };

    /**
     * Emoji trong BONG BONG Fiesta (memory bong-bong-emoji-canh-avatar, nhu Gin / Pusoy): ruot kem vien vang, co
     * banderitas, duoi nhon chi ve avatar; goc node = DAU DUOI (bung ra tu do), lac nhe, mo di. Bo cuc tranh HUD:
     *   minh: bong bong TREN bang YOU (nut emoji o goc tren-phai vong avatar - khong che no);
     *   bot trai: bong bong tren-phai avatar (chi de mep bang ten, khong che chu ten);
     *   bot phai: ngay tren dau la vi tien, nen bong bong nam BEN TRAI chong bai up (lat ngang, duoi ben phai).
     * EMO_BUB: diem thiet ke; tail = dau duoi so voi TAM anh, body = tam than so voi tam anh (save_emo.py).
     */
    var EMO_BUB = { tail: [-41.9, -35.5], body: [-0.1, 3.4], size: 46, emoDY: -4,
                    tip: { me: [10, 62], left: [26, 28], right: [-79, -6] } };   // minh: tren bang YOU, khong che nut emoji
    M._emoShow = function (seat, key) {
        var sv = this._seat ? this._seat[seat] : null;
        if (!sv || !TonkUi.IMG['emo_' + key] || !fileOk('tf_tb_emo_bub')) {
            return TgKit.table._emoShow.call(this, seat, key);
        }
        if (sv.on === false) return;
        if (sv._emo) {
            try { if (sv._emo.getParent()) sv._emo.removeFromParent(true); } catch (e) { cc.log('TONGITS: emoji cu da bi huy (bo qua)'); }
            sv._emo = null;
        }
        sv._emoLast = key;
        cc.log('TONGITS: emoji ghe ' + seat + ' ' + key);
        var side = sv.me ? 'me' : ((sv.dir === undefined || sv.dir >= 0) ? 'left' : 'right');
        var t = EMO_BUB.tip[side], fx = (side === 'right') ? -1 : 1;
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        node.setPosition(sv.ax + t[0], sv.ay + t[1]);
        var bub = TF.img('tf_tb_emo_bub');
        bub.setPosition(-EMO_BUB.tail[0] * fx, -EMO_BUB.tail[1]);
        if (fx < 0) bub.setScaleX(-bub.getScaleX());
        node.addChild(bub, 0);
        var ic = TonkUi.icon('emo_' + key, EMO_BUB.size, EMO_BUB.size);
        ic.setPosition((EMO_BUB.body[0] - EMO_BUB.tail[0]) * fx, EMO_BUB.body[1] - EMO_BUB.tail[1] + EMO_BUB.emoDY);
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

    /**
     * Doi thu Fiesta: avatar nguoi Philippines (res/TongitsFiesta/av), ten theo mat (TongitsFiesta.AV_NAME). Ban goc
     * goi TgKit.rejoinIdentities khong co bo avatar -> doi tam ham do trong luc `_newMatch` chay.
     */
    M._newMatch = function (resume) {
        var self = this, orig = TgKit.rejoinIdentities;
        if (TF.AV_POOL.f.length && fileOk(TF.AV_POOL.f[0])) this.avPool = TF.AV_POOL;
        if (this.avPool) {
            TgKit.rejoinIdentities = function (prev, seed, n, pool) {
                var id = orig.call(TgKit, prev, seed, n, pool || self.avPool);
                for (var q = 1; q < id.names.length; q++) id.names[q] = TF.avName(id.avKeys[q]) || id.names[q];
                return id;
            };
        }
        try {
            return this._pt_newMatch(resume);
        } finally {
            TgKit.rejoinIdentities = orig;
        }
    };

    /** Hien / an o nen giua: o Fiesta la khay go cham (man tim nguoi chi co ban trong). */
    M._tgPileShow = function (on) {
        this._pileShown = !!on;
        if (this._pileZone) this._pileZone.setVisible(false);
        if (this._tfTray) this._tfTray.setVisible(!!on);
    };

    /** Day nut chi hien sau khi chia; hop diem + SORT theo cung (mockup tgf_finding: chua co). */
    M._tgHandLive = function (on) {
        TgKit.table._tgHandLive.call(this, on);
        if (this._tfPts) this._tfPts.setVisible(!!on);
        if (this._tfSort) this._tfSort.setVisible(!!on);
        if (this._tfGo) this._tfGoSync();
    };

    /** Nen ban Fiesta theo ni dang chon (16:9 phu vua, man rong gian dai giua). Chua co nen Fiesta thi nen chung. */
    M._buildFelt = function () {
        TonkUi.preload();
        var sk = CardSkins.feltSkin();
        var ok = (sk && sk.bg && sk.bg.indexOf(TF.DIR) === 0);
        if (!ok) { try { ok = jsb.fileUtils.isFileExist(TF.DIR + 'bg_fiesta.webp'); } catch (e) { ok = false; } }
        this._tgBg = ok ? TF.tableBg(this.W, this.H) : TgKit.tableBg(this.W, this.H);
        this.addChild(this._tgBg, 0);
    };

    M._refreshSkin = function () {
        if (this._tgBg && this._tgBg.getParent()) this._tgBg.removeFromParent(true);
        this._tgBg = null;
        this._buildFelt();
        var ch = this.getChildren(), i;
        for (i = 0; i < ch.length; i++) {
            if (ch[i] && ch[i]._applyFrame && ch[i].cardId !== undefined && !ch[i].faceUp) ch[i]._applyFrame();
        }
    };

    /* == bo cuc ============================================================ */

    M._layout = function (topPad) {
        this._tfEnsure();
        // Ban goc dat moi thu theo bo cuc cu (ghe / nut Fiesta tu biet cho cua minh); tat `state` de no khong sync hai
        // lan - dat lai so do Fiesta roi moi sync mot lan o duoi.
        var st = this.state;
        this.state = null;
        try { this._pt_layout(topPad); } finally { this.state = st; }

        var W = this.W, dx = W - 889, hx = dx / 2;
        // banner bop ban (TongitsTable.SQUEEZE_Y, he so this.us): cac moc giua / tren ban bop theo nhu ban goc
        var SQ = TongitsTable.SQUEEZE_Y, us = this.us || 1;
        var Y = function (y0) { return SQ + (y0 - SQ) * us; };
        this.handY = G.handY;
        this.handL = G.handL;
        this.handR = W - G.handRM;
        // Bo cua minh nho hon ban cu mot chut (mockup: la bo ~0,64, chieu banig 83 diem).
        this.meldS = G.meldS;
        if (this.zone && this.zone[0]) {
            this.zone[0].S = G.meldS;
            this.zone[0].rowH = CardSprite.H * G.meldS + 10;
        }
        // bang STAKE / HAND giua mep tren (v6) - khong con o vuong ben trai
        if (this._tfInfo) this._tfInfo.node.setPosition(W / 2, G.plq[1]);

        // Nut, hop diem, SORT, PEEK / UNBLOCK.
        var B = this._btns;
        B.meld.setPosition(G.meld + hx, G.btnY);
        B.sapaw.setPosition(G.sapaw + hx, G.btnY);
        B.fight.setPosition(G.fight + hx, G.fightY);
        B.discard.setPosition(G.discard + hx, G.btnY);
        if (this._tfGo) this._tfGo.setPosition(G.fight + hx, G.goY);        // nut TONGITS! nam o o FIGHT (v6)
        B.peek.setPosition(G.peek[0] + dx, Y(G.peek[1]));
        B.unblock.setPosition(G.unblock[0] + dx, Y(G.unblock[1]));
        this._tfPts.setPosition(G.pts[0] + dx, G.pts[1]);
        this._tfSort.setPosition(G.sort[0] + dx, G.sort[1]);
        if (this._tgClose) this._tgClose.setPosition(G.menu[0], G.menu[1]);
        if (this._emoBtn) this._emoBtn.setPosition(G.emo[0], G.emo[1]);
        // Nhan trang thai ghe (BURNED / BLOCKED) - ban goc dang tat, giu cho canh bang ten.
        for (var s = 1; s < this._status.length; s++) {
            var sv = this._seat[s];
            this._status[s].setPosition(sv.ax + sv.dir * 22, sv.ay + 72);
        }

        // Khay + mui ten.
        this._tfTray.setPosition(G.tray[0] + hx, this.midY + (G.tray[1] - 320));
        if (this._pileZone) this._pileZone.setVisible(false);
        var mh = CardSprite.H * this.midS;
        this._bob(this._arrStock, this.stockX, this.midY + (G.arrow[1] - 320));
        this._bob(this._arrDisc, this.discX, this.midY + (G.arrow[1] - 320));
        // Vien sang quanh noc / bai thai (DrawNode ban goc, ve mot lan moi lan bo cuc) - mau vang Fiesta.
        var self = this, mw = CardSprite.W * this.midS;
        var glowAt = function (dn, x) {
            dn.clear();
            // mockup: vien vang DAY ~4 diem om la (net 4, ve mot lan moi lan bo cuc - khong ve lai moi khung)
            CardTable.roundRect(dn, x - mw / 2 - 4, self.midY - mh / 2 - 4, mw + 8, mh + 8, 7,
                                cc.color(0, 0, 0, 0), cc.color(255, 206, 96, 255), G.pileEdge);
            dn.stopAllActions();
            dn.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.5, 120), cc.fadeTo(0.5, 255))));
        };
        glowAt(this._glowStock, this.stockX);
        glowAt(this._glowDisc, this.discX);

        if (st) this._syncAll(0);
    };

    /* == chu dong nhac (vien toi deu - dong nhac duoi khay) ===================== */

    M._tgOutlineText = function (s, size, ax, col) {
        var t = TF.text(s, size * G.lineK, {
            color: TgKit.c(col || [255, 255, 255]), ax: ax, shadowColor: cc.color(30, 6, 6), outline: cc.color(40, 8, 8)
        });
        this.addChild(t, 5);
        return t;
    };

    /* == dong bo trang thai ================================================= */

    /** DIEM TAY vao hop PTS tim (vang; <= 10 xanh nhu ban goc - tin hieu "ho duoc"). */
    M._syncInfo = function () {
        this._pt_syncInfo();
        var st = this.state;
        if (!st || !this._tfPtsNum) return;
        var pts = st.handPoints(0);
        this._tfPtsNum.setString('' + pts);
        this._tfPtsNum.setColor(pts <= 10 ? TgKit.c(TongitsDefs.C.ptsLow) : GOLD);
    };

    /** FIGHT bi sapaw (khoa mot vong): o khoa nho truoc chu. PEEK: doi anh theo luot con / da dung. */
    M._syncButtons = function () {
        this._pt_syncButtons();
        var st = this.state, b = this._btns;
        if (this._tfPts) this._tfPts.setVisible(!!this._handLive);
        if (this._tfSort) this._tfSort.setVisible(!!this._handLive);
        if (b.fight && b.fight.setLock) b.fight.setLock(!!(st && !st.isHandOver() && st.sapawed && st.sapawed[0]));
        if (b.peek && b.peek.refresh) b.peek.refresh();
        this._tfGoSync();
    };

    /* == nut TONGITS! (anh 04/11 v6, dieu kien v7, co + chuoi wow v8 05/11) ======= */

    /**
     * Nut TONGITS! - anh chot 04/11/2026: "khi click nut tongits, khi con 1 la le thi danh la do xuong ban (bo discards,
     * hoac gui vao bo nguoi khac) va ha tongits, neu tat ca trong bo thi ha tongits luon".
     * v7 (anh 05/11/2026): "chi khi co 1 la le (gui dc hoac discard duoc) thi moi hien tongits, truong hop 2 la tro len
     * ... thi cu cho user choi binh thuong" - de chuoi khong dai ma user khong phai nghi.
     * v8 (anh 05/11/2026): "cac step khi an Tongits dung roi nhung dien nhanh qua va chua du wow ... Nut Tongits cho to
     * bang nut Fight".
     *  - HIEN: luot minh, pha ACTION (da boc / nha cai nuoc dau), khong ban / khong FIGHT, va tay chia duoc thanh cac bo
     *    + TOI DA MOT la le (TongitsState.goOutPlan, cach chia it la le nhat). >= 2 la le thi KHONG hien (ke ca gui duoc
     *    het) - nguoi choi tu gui / ha; ke hoach tinh lai sau moi nuoc (khoa = luot + pha + tay + bo tren ban) nen con
     *    dung 1 la le la nut hien. Nam DUNG o nut FIGHT, CO BANG FIGHT (FIGHT chi bat o pha DRAW nen luc nay luon tat).
     *  - BAM (v8, `_tfGx*`): mo man (nut loe + vong song, ca tay vien vang nhich len, ban toi) -> moi bo: nhom la nhac len
     *    quang vang, bay CUNG co vet sang duoi, dap xuong chieu (vong song + sao + tia + rung + tieng meld + nhan "+1 MELD")
     *    -> la cuoi: dung, phong to, anh kim quet qua, roi bay vao bo duoc gui (bo do loe) / xuong bai bo -> tay trong:
     *    chop trang -> man TONGITS! nhu cu (giu nhip cu, xu bay to). Moi nuoc van qua `_apply` (luat / bot / luu van y nhu
     *    tu bam); `M._put` chi "bat" duong bay cua cac la cua nuoc do (`_gxCap`) de thay bang duong cong. `busy` giu suot
     *    chuoi nen moi nut / cham / SORT khoa. Moi node hieu ung tu go (removeSelf) / go o `_tfGxClose`.
     *  - NHIN: vang kim chu do (luat 17: vang = khoanh khac thang), bat ra nhun, vet sang quet theo HINH nut, nhip tho.
     */
    G.goGap = 0.22;            // nghi them giua hai nuoc khi khong co hieu ung (chuoi du phong)
    G.goSweep = 1.9;           // chu ky vet sang
    G.goRunCol = cc.color(206, 190, 168);   // nut dang chay chuoi: than toi di (khoa), van o cho
    // v8: CO BANG FIGHT - than dac anh nut 270 x 100 px (alpha > 250), FIGHT 267 x 97 px -> x0,985 = 266 x 98,5 px (lech
    // < 1,5 %), KHONG thu. Cho: o FIGHT (x = G.fight) nhung tam y 144 (FIGHT 152,8): khe giua dinh tay bai (109) va day
    // chieu bo minh (172) chi 63 du - than 54,7 du (nhip tho x1,03 -> 56,4) dat o 144 thi day than 115,8 / dinh than 172,2:
    // ban DAY bo (mx_b: chieu minh keo toi x 539) than khong cham chieu, chi quang mo mep (<= 7 du) - o 152,8 than de
    // len chieu 10 du. Soat harness v8_mxb / v8_mxc / v8_mxf (ovl.js) o 889 + 1111.
    G.goK = 0.985; G.goY = 144; G.goPulse = 1.03;

    // chuoi wow (giay / du). Tong truoc chu TONGITS!: 2 bo + 1 la ~3,4 s; A..Q ro + 3 chuon ~3,0 s; A..K ro ~2,4 s
    G.gx = {
        open: 0.6,           // mo man
        dimOp: 105,          // lop mo den phu ban (duoi MOI la bai, tren ban / ghe / HUD)
        handLift: 9,         // ca tay nhich len suot chuoi
        lift: 0.26,          // nhom la cua bo nhac len + quang vang
        liftDY: 16,
        liftK: 1.07,
        fly: 0.5,            // bay cung moi la
        stag: 0.04,          // la sau roi tay cham hon la truoc (bo 12 la: +0,44 s)
        arc: 0.24,           // do cao cung = 0,24 x quang duong (toi thieu 48 du)
        land: 0.26,          // dap xuong -> bo sau
        hold: 0.42,          // la cuoi: dung, phong to, anh kim (>= 0,3 s nhu anh dat)
        lastK: 1.2,
        flashAt: 0.03,       // tay trong -> chop trang ngay khi la cuoi cham ban
        tail: 0.38,          // chop trang -> man TONGITS! (nhip cu cua man giu nguyen)
        trailLen: 150,       // vet sang duoi la dau (du tren man)
        trailHead: [0.8649, 0.4996],     // dau vet trong anh fx/trail.webp (cut_r5.py)
        glowCore: [210.8, 298.0]         // loi vang trong anh fx/cardglow.webp (px) = om mep la
    };

    M._tfGoBuild = function () {
        if (this._tfGo || !fileOk('tf_tb_tongits')) return;
        var self = this, a = TonkUi.IMG.tf_tb_tongits, bw = a.w * PX, bh = a.h * PX;
        var n = TF.pill(this, 'tf_tb_tongits', '', bw, bh, function () {
            try { self._tfGoPress(); } catch (e) { cc.log('TONGITS: nut TONGITS! loi ' + e); }
        }, { z: 9 });
        n.lb.setVisible(false);
        // vet sang CAT theo hinh nut (stencil = chinh anh nut, nhu o HOM NAY cua sanh) - khong loang ra ngoai vien
        var host = n.vis;
        if (typeof cc.ClippingNode === 'function') {
            var stc = TF.img('tf_tb_tongits');
            host = new cc.ClippingNode(stc);
            host.setAlphaThreshold(0.5);
            n.vis.addChild(host, 3);
        }
        n._shine = host;
        n._bw = bw; n._bh = bh;
        n.setVisible(false);
        this._tfGo = n;
        this._goOn = false;
    };

    /** Ke hoach di het tay cua minh (cache theo tay + ban) hoac null. */
    M._tfGoPlan = function () {
        var st = this.state;
        if (!st || !st.goOutPlan || st.turn !== 0 || st.phase !== 'ACTION') return null;
        var ms = [], i;
        for (i = 0; i < st.melds.length; i++) ms.push(st.melds[i].owner + ':' + st.melds[i].cards.join('.'));
        var key = st.turn + ':' + st.phase + ':' + (st.hasMeld[0] ? 1 : 0) + '|' + st.hands[0].join(',') + '|' + ms.join('/');
        if (key !== this._goKey) {
            this._goKey = key;
            this._goPlanC = st.goOutPlan(0);
        }
        return this._goPlanC;
    };

    /** Bat / tat nut theo luat hien (goi cuoi `_syncButtons`). */
    M._tfGoSync = function () {
        this._tfGoBuild();
        var n = this._tfGo;
        if (!n) return;
        var st = this.state;
        // dang chay chuoi (da bam): nut dung yen, toi di (khoa) toi het van - FIGHT khong hien lai giua chuoi (v8: ca luc
        // tay vua het ma hieu ung chuoi con chay, cho toi man TONGITS!)
        var run = !!(this._goRun && st && (!st.isHandOver() || this._gx));
        if (this._goRun && !run) this._goRun = false;
        var on = !run && !!(this._handLive && st && !st.isHandOver() && st.turn === 0 && st.phase === 'ACTION' &&
                            !this.busy && !this.fighting && !this._goQ && this._tfGoPlan());
        var fb = this._btns && this._btns.fight;
        if (fb) fb.setVisible(!!this._handLive && !on && !run);
        var mode = run ? 2 : (on ? 1 : 0);
        if (mode === (this._goMode | 0)) return;
        this._goMode = mode;
        this._goOn = on;
        n.stopAllActions();
        n.vis.stopAllActions();
        n._shine.stopAllActions();
        var body = n.vis.getChildren()[0];
        if (body) body.setColor(run ? G.goRunCol : WHITE);
        if (!on) {
            n.setVisible(run);
            n.setScale(G.goK);
            n.vis.setScale(1);
            return;
        }
        n.setPosition(G.fight + (this.W - 889) / 2, G.goY);
        n.setVisible(true);
        n.setScale(0.2 * G.goK);
        n.vis.setScale(1);
        snd('pick');                    // CardSnd khong co 'pop' - tieng nhac la nhe
        // bat ra nhun -> roi moi nhip tho + vet sang lap (action tao luc runAction; RepeatForever ngoai cung)
        n.runAction(cc.sequence(cc.scaleTo(0.22, 1.12 * G.goK).easing(cc.easeBackOut()), cc.scaleTo(0.12, G.goK),
            cc.callFunc(function () {
                // nhip tho tren CHINH nut (vis de danh cho nhun khi cham - _touchIn dat vis 0,93)
                n.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.62, G.goPulse * G.goK).easing(cc.easeSineInOut()),
                                                         cc.scaleTo(0.62, G.goK).easing(cc.easeSineInOut()))));
                var sweep = function () { if (TF.fx && TF.fx.sweep) TF.fx.sweep(n._shine, 0, 0, n._bw * 0.82, n._bh * 0.62, 4, 0); };
                sweep();
                n._shine.runAction(cc.repeatForever(cc.sequence(cc.delayTime(G.goSweep), cc.callFunc(sweep))));
            })));
    };

    /** Bam TONGITS!: khoa ban, nap chuoi nuoc cua ke hoach, mo man roi chay nuoc dau. */
    M._tfGoPress = function () {
        var st = this.state, self = this;
        if (!st || this.busy || this.fighting || this._goQ || !this._goOn) return;
        var plan = this._tfGoPlan();
        if (!plan || !plan.moves.length) return;
        cc.log('TONGITS: nut TONGITS! ' + plan.melds + ' bo, ' + plan.saps + ' gui, bo la ' + plan.discard);
        this.sel = [];
        this.selSet = null;
        this._suggOn = false;
        if (this._hideArrows) this._hideArrows();
        this._goQ = plan.moves.slice();
        this._goRun = true;
        this.busy = true;
        this._syncButtons();               // moi nut toi / khoa ngay tu luc bam (goi ca _tfGoSync -> nut che do chay)
        this._tfGxOpen();
        this.scheduleOnce(function () {
            if (!self.state) return;
            if (!self._tfGoNext()) self._tfGoAbort();
        }, G.gx.open);
    };

    /** Chuoi bi chan giua chung (nuoc khong con hop le): go hieu ung, tra luot binh thuong. */
    M._tfGoAbort = function () {
        this._goQ = null;
        this._goRun = false;
        this._clkKey = '';
        this._tfGxClose();
        if (!this.state) return;
        this.busy = false;
        this._syncHand(TongitsTable.SNAP);
        this._pt_step();
        this._tfGoSync();
    };

    /** Nuoc ke tiep cua chuoi (doi chieu legalMoves truoc) -> chay man cua no. Tra false neu het / khong hop le. */
    M._tfGoNext = function () {
        var st = this.state, q = this._goQ;
        if (!st || !q || !q.length || st.isHandOver() || st.turn !== 0 || st.phase !== 'ACTION') { this._goQ = null; return false; }
        var mv = q.shift(), L = st.legalMoves(0), ok = false, i;
        var key = function (cs) { return cs.slice().sort(function (a, b) { return a - b; }).join(','); };
        for (i = 0; i < L.length && !ok; i++) {
            if (L[i].t !== mv.t) continue;
            if (mv.t === 'MELD') ok = key(L[i].cards) === key(mv.cards);
            else ok = (L[i].c === mv.c) && (mv.t !== 'SAPAW' || L[i].m === mv.m);
        }
        if (!ok) { cc.log('TONGITS: chuoi TONGITS! dung - nuoc khong hop le ' + JSON.stringify(mv)); this._goQ = null; return false; }
        if (!q.length) this._goQ = null;       // nuoc cuoi: `_step` sau no doi la cham + chop trang roi `_endHand`
        if (!this._gx) { this._apply(mv, 0); return true; }
        if (mv.t === 'MELD') this._gxMeld(mv);
        else this._gxLast(mv);
        return true;
    };

    /** Dang chay chuoi TONGITS!: giu `busy`, cho la cham ban roi chay nuoc ke; tay het thi cho chop trang roi moi ket. */
    M._step = function () {
        var st = this.state, self = this;
        if (this._goQ && st && !this.fighting && !st.isHandOver() && st.turn === 0 && st.phase === 'ACTION') {
            this.busy = true;
            if (this._syncInfo) this._syncInfo();
            this._tfGoSync();
            var wait = (this._gx && this._gxWait !== undefined) ? Math.max(0.03, this._gxWait) : G.goGap;
            this.scheduleOnce(function () {
                if (!self.state) return;
                if (!self._tfGoNext()) self._tfGoAbort();
            }, wait);
            return;
        }
        this._goQ = null;
        if (this._gx && !this._gx.done && st && st.isHandOver()) {
            this._gx.done = true;
            this.busy = true;
            this.scheduleOnce(function () {
                self._tfGxClose();
                if (!self.state) return;
                self._pt_step();
                self._tfGoSync();
            }, Math.max(0.03, (this._gxWait || 0) + G.gx.tail));
            return;
        }
        // het chuoi: tay het thi van ket (`_endHand`); con bai (chuoi bi chan giua chung) thi tra luot lai binh thuong
        if (this._goRun && st && !st.isHandOver()) { this._goRun = false; this._clkKey = ''; }
        if (this._gx) this._tfGxClose();
        var r = this._pt_step();
        this._tfGoSync();
        return r;
    };

    /* -- chuoi wow (v8) ------------------------------------------------------ */

    /** Vien vang quanh mot la (Codex fx/cardglow, cong sang) - con cua la, nam DUOI mat la; `op` = do sang dich. */
    M._gxGlow = function (sp, op, dur) {
        if (!sp || !this._gx || !fileOk('tf_fx_cardglow')) return null;
        var g = sp._gxGlow;
        if (!g || g._gone) {
            g = TF.fx.additive(TF.img('tf_fx_cardglow'));
            g.setScaleX(CardSprite.W * 1.03 / G.gx.glowCore[0]);
            g.setScaleY(CardSprite.H * 1.03 / G.gx.glowCore[1]);
            g.setPosition(CardSprite.W / 2, CardSprite.H / 2);
            g.setOpacity(0);
            sp.addChild(g, -1);
            sp._gxGlow = g;
            this._gx.glows.push(g);
        }
        g.stopAllActions();
        g.runAction(cc.fadeTo(dur || 0.18, op));
        return g;
    };

    /** Tat vien vang cua la (mo dan roi go). */
    function gxUnglow(sp, dur) {
        var g = sp && sp._gxGlow;
        if (!g) return;
        sp._gxGlow = null;
        gxDrop(g, dur || 0.22);
    }

    /** Mo dan roi go node hieu ung; danh dau `_gone` TRUOC (JSB: cham node da nha -> Invalid Native Object). */
    function gxDrop(g, dur) {
        if (!g || g._gone) return;
        g._gone = true;
        try {
            if (!g.getParent()) return;
            g.stopAllActions();
            g.runAction(cc.sequence(cc.fadeOut(dur), cc.removeSelf()));
        } catch (e) { cc.log('TONGITS: go hieu ung loi (bo qua) ' + e); }
    }

    /** Mo man (~G.gx.open): nut loe vang + vong song + tia, ca tay vien vang nhich len, ban toi dan, tieng mo man. */
    M._tfGxOpen = function () {
        var gx = G.gx, n = this._tfGo, i, Z = TongitsTable.Z_LABEL;
        var X = { glows: [], done: false };
        this._gx = X;
        this._gxWait = undefined;
        // lop mo: ban + ghe + HUD toi nhe, MOI la bai (Z_CARD tro len) van sang -> mat don vao bai
        var dim = new cc.LayerColor(cc.color(0, 0, 0, 0), this.W, this.H);
        this.addChild(dim, TongitsTable.Z_CARD - 2);
        dim.runAction(cc.fadeTo(0.3, gx.dimOp));
        X.dim = dim;
        // nut: noi tren lop mo, loe vang (ban sao cong sang) + nhun, vong song + tia; het mo man moi toi di (khoa)
        if (n) {
            X.btnZ = n.getLocalZOrder();
            n.setLocalZOrder(TongitsTable.Z_CARD - 1);
            var body = n.vis.getChildren()[0];
            if (body) body.setColor(WHITE);
            var fl = TF.fx.additive(TF.img('tf_tb_tongits'));
            fl.setOpacity(0);
            n.vis.addChild(fl, 5);
            fl.runAction(cc.sequence(cc.fadeTo(0.07, 255), cc.fadeTo(0.45, 0), cc.removeSelf()));
            n.runAction(cc.sequence(cc.scaleTo(0.09, G.goK * 1.12).easing(cc.easeSineOut()),
                                    cc.scaleTo(0.22, G.goK).easing(cc.easeBackOut()),
                                    cc.delayTime(Math.max(0.05, gx.open - 0.35)),
                                    cc.callFunc(function () { if (body) body.setColor(G.goRunCol); })));
            var bp = n.getPosition();
            TF.fx.shock(this, bp.x, bp.y, Z - 20, 1.1, 0);
            TF.fx.shock(this, bp.x, bp.y, Z - 20, 0.75, 0.12);
            TF.fx.lines(this, bp.x, bp.y, Z - 21, 0.95, 0.02);
            TF.fx.stars(this, bp.x, bp.y, Z - 19, 8, 70, 0.04, 0.5);
        }
        // ca tay: nhich len (handY tam nang suot chuoi) + vien vang tung la
        X.handY0 = this.handY;
        this.handY += gx.handLift;
        this._syncHand(0.22);
        var h = this.state.hands[0];
        for (i = 0; i < h.length; i++) this._gxGlow(this.sp[h[i]], 175, 0.26);
        if (!TF.sfx('fight')) snd('flip');
    };

    /** Go hieu ung chuoi: lop mo mo dan, tra handY / z nut, tat vien vang con lai. Goi lai nhieu lan vo hai. */
    M._tfGxClose = function () {
        var X = this._gx;
        if (!X) return;
        this._gx = null;
        this._gxWait = undefined;
        this._gxCap = null;
        if (X.handY0 !== undefined) this.handY = X.handY0;
        gxDrop(X.dim, 0.25);
        if (this._tfGo && X.btnZ !== undefined) this._tfGo.setLocalZOrder(X.btnZ);
        for (var i = 0; i < X.glows.length; i++) gxDrop(X.glows[i], 0.2);
        for (var k in this.sp) if (this.sp[k] && this.sp[k]._gxGlow) this.sp[k]._gxGlow = null;
    };

    /**
     * `_put` trong luc chuoi ap mot nuoc: la cua nuoc do KHONG bay thang (moveTo cua ban goc) - dat ngay toi dich de doc
     * toa do / co / z dich, roi tra ve dung cho dang dung; `_gxFly` cho no bay cung. La khac (tay dan lai, bo dich xep
     * lai) di nhu cu.
     */
    M._put = function (card, x, y, scale, faceUp, z, dur, srcX, srcY) {
        var cap = this._gxCap;
        if (!cap || !cap.want[card]) return this._pt_put(card, x, y, scale, faceUp, z, dur, srcX, srcY);
        var o = this.sp[card], from = o ? { x: o.getPositionX(), y: o.getPositionY(), s: o.getScale() } : null;
        var sp = this._pt_put(card, x, y, scale, faceUp, z, 0, srcX, srcY);
        if (from) { sp.setPosition(from.x, from.y); sp.setScale(from.s); }
        cap.got[card] = { sp: sp, x: x, y: y, s: scale, z: z };
        return sp;
    };

    /** Ap `mv` (qua `_apply`), cho cac la cua no bay cung toi cho; `land(x, y, list)` luc la cuoi cham. Tra giay bay. */
    M._gxFly = function (mv, land, noTrail) {
        var self = this, gx = G.gx, want = {}, i;
        var cards = (mv.t === 'MELD') ? mv.cards : [mv.c];
        for (i = 0; i < cards.length; i++) want[cards[i]] = 1;
        this._gxCap = { want: want, got: {} };
        this._gxQuiet = true;              // M._apply khong keu luc la roi tay - tieng o luc cham ban
        try { this._apply(mv, 0); } finally { this._gxQuiet = false; }
        var got = this._gxCap ? this._gxCap.got : {};
        this._gxCap = null;
        var list = [], cx = 0, cy = 0;
        for (i = 0; i < cards.length; i++) if (got[cards[i]]) list.push(got[cards[i]]);
        list.sort(function (a, b) { return a.x - b.x; });
        for (i = 0; i < list.length; i++) { cx += list[i].x; cy += list[i].y; }
        if (list.length) { cx /= list.length; cy /= list.length; }
        var end = gx.fly + gx.stag * Math.max(0, list.length - 1);
        for (i = 0; i < list.length; i++) this._gxArc(list[i], i * gx.stag, i, !noTrail && i === list.length - 1);
        this.scheduleOnce(function () { if (self.state && self._gx) land(cx, cy, list); }, end);
        return end;
    };

    /** Mot la bay cung (bezier) toi dich + co dich + nghieng nhe; la `lead` keo vet sang. Tag = TAG_MOVE (moveTo sau huy). */
    M._gxArc = function (g, delay, k, lead) {
        var sp = g.sp, gx = G.gx;
        var sx = sp.getPositionX(), sy = sp.getPositionY(), ex = g.x, ey = g.y;
        var dx = ex - sx, dy = ey - sy, d = Math.sqrt(dx * dx + dy * dy);
        var top = Math.max(sy, ey) + Math.max(48, d * gx.arc);
        var c1 = cc.p(sx + dx * 0.2, top), c2 = cc.p(sx + dx * 0.8, top);
        var rot = (dx >= 0) ? 7 : -7, z = g.z;
        sp.stopActionByTag(CardSprite.TAG_MOVE);
        sp.setLocalZOrder(TongitsTable.Z_LABEL - 80 + k);
        var act = cc.sequence(cc.delayTime(delay),
            cc.spawn(cc.bezierTo(gx.fly, [c1, c2, cc.p(ex, ey)]).easing(cc.easeSineInOut()),
                     cc.scaleTo(gx.fly, g.s).easing(cc.easeSineInOut()),
                     cc.sequence(cc.rotateTo(gx.fly * 0.5, rot), cc.rotateTo(gx.fly * 0.5, 0))),
            cc.callFunc(function () { sp.setRotation(0); sp.setLocalZOrder(z); }));
        act.setTag(CardSprite.TAG_MOVE);
        sp.runAction(act);
        if (lead) this._gxTrail(sp, delay, Math.atan2(c1.y - sy, c1.x - sx), Math.atan2(ey - c2.y, ex - c2.x));
    };

    /** Vet sang (Codex fx/trail, dau = tam la) gan sau la dang bay, xoay tu huong cat canh toi huong ha canh. */
    M._gxTrail = function (sp, delay, a0, a1) {
        if (!fileOk('tf_fx_trail')) return;
        var gx = G.gx, A = TonkUi.IMG.tf_fx_trail, tr = TF.fx.additive(TF.img('tf_fx_trail'));
        var deg = function (a) { return -a * 180 / Math.PI; };
        tr.setAnchorPoint(gx.trailHead[0], gx.trailHead[1]);
        tr.setScale(gx.trailLen / (A.w * gx.trailHead[0]) / (sp.getScale() || 1));
        tr.setPosition(CardSprite.W / 2, CardSprite.H / 2);
        tr.setRotation(deg(a0));
        tr.setOpacity(0);
        sp.addChild(tr, -2);
        tr.runAction(cc.sequence(cc.delayTime(delay),
            cc.spawn(cc.fadeTo(0.08, 240), cc.rotateTo(gx.fly, deg(a1)).easing(cc.easeSineInOut())),
            cc.fadeOut(0.14), cc.removeSelf()));
    };

    /** Nhan "+1 MELD" loe tren bo vua ha (chu vang vien nau, bat ra roi troi len mo). */
    M._gxTag = function (x, y, s) {
        var t = TF.text(s, 17, { color: GOLD, shadowColor: SH, shDY: 2, outline: cc.color(92, 40, 4), outlineW: 1.4 });
        t.setPosition(x, y);
        t.setScale(0.3);
        this.addChild(t, TongitsTable.Z_LABEL - 10);
        t.runAction(cc.sequence(cc.scaleTo(0.16, 1.18).easing(cc.easeBackOut()), cc.scaleTo(0.08, 1),
                                cc.delayTime(0.36), cc.spawn(cc.moveBy(0.34, 0, 14), cc.fadeOut(0.34)), cc.removeSelf()));
    };

    /** Dap xuong: vong song + sao bung + tia + rung nhe + tieng meld. */
    M._gxImpact = function (x, y, k) {
        var Z = TongitsTable.Z_LABEL - 30;
        TF.fx.shock(this, x, y, Z, 0.8 * k, 0);
        TF.fx.lines(this, x, y, Z - 1, 0.6 * k, 0);
        TF.fx.stars(this, x, y, Z + 1, 10, 60 * k, 0, 0.55);
        TF.fx.shake(this, 2.6, 0);
        snd('meld');
    };

    /** Man mot bo: nhom la nhac len + quang vang -> bay cung -> dap xuong chieu + "+1 MELD". */
    M._gxMeld = function (mv) {
        var self = this, gx = G.gx, i;
        for (i = 0; i < mv.cards.length; i++) {
            var sp = this.sp[mv.cards[i]];
            if (!sp) continue;
            this._gxGlow(sp, 255, 0.14);
            var p = sp.getPosition(), s0 = sp.getScale();
            sp.stopActionByTag(CardSprite.TAG_MOVE);
            var up = cc.spawn(cc.moveTo(gx.lift * 0.7, p.x, this.handY + gx.liftDY).easing(cc.easeBackOut()),
                              cc.scaleTo(gx.lift * 0.7, s0 * gx.liftK).easing(cc.easeBackOut()));
            up.setTag(CardSprite.TAG_MOVE);
            sp.runAction(up);
        }
        snd('pick');
        this.scheduleOnce(function () {
            if (!self.state || !self._gx) return;
            var empty = false;
            var end = self._gxFly(mv, function (x, y, list) {
                for (var j = 0; j < list.length; j++) gxUnglow(list[j].sp, 0.3);
                self._gxImpact(x, y, 1);
                var hh = list.length ? list[0].s * CardSprite.H / 2 : 30;
                self._gxTag(x, y + hh + 14, '+1 MELD');
                if (empty) TF.fx.flash(self, self.W, self.H, CardTable.Z_HUD - 5, 215, gx.flashAt);
            });
            empty = !!(self.state && self.state.hands[0].length === 0);
            self._gxWait = end + (empty ? gx.flashAt : gx.land) - TongitsTable.BEAT;
        }, gx.lift);
    };

    /**
     * La cuoi: dung, phong to, anh kim quet qua -> bay vao bo duoc gui (bo loe) / xuong bai bo -> tay trong: chop trang.
     * 06/11 (anh: "la bai cuoi bay ve o discard, anh sang co vet nhon nhu loi ... da yeu cau roi ma chua thay sua"): la cuoi
     * KHONG keo vet fx/trail (duoi sao choi nhon: luc cham o bai bo no xoay theo huong ha canh thanh gai nhon dung tren la
     * roi moi tat) - chi bay cung quang vang mem om la (_gxGlow) nhu luc dung.
     */
    M._gxLast = function (mv) {
        var self = this, gx = G.gx, sp = this.sp[mv.c], Z = TongitsTable.Z_LABEL;
        if (sp) {
            var p = sp.getPosition(), s0 = sp.getScale(), y1 = this.handY + gx.liftDY;
            this._gxGlow(sp, 255, 0.12);
            sp.stopActionByTag(CardSprite.TAG_MOVE);
            sp.setLocalZOrder(Z - 80);
            var up = cc.sequence(cc.spawn(cc.moveTo(0.2, p.x, y1).easing(cc.easeBackOut()),
                                          cc.scaleTo(0.2, s0 * gx.lastK).easing(cc.easeBackOut())),
                                 cc.rotateTo(0.08, -4), cc.rotateTo(0.1, 4), cc.rotateTo(0.08, 0));
            up.setTag(CardSprite.TAG_MOVE);
            sp.runAction(up);
            var w = CardSprite.W * s0 * gx.lastK, h = CardSprite.H * s0 * gx.lastK;
            TF.fx.sweep(this, p.x, y1, w * 1.15, h * 0.95, Z - 75, 0.08);
            TF.fx.twinkle(this, p.x, y1, w * 1.3, h * 1.2, Z - 74, 0.06, gx.hold, 0.42, 0.04);
            snd('flip');
        }
        this.scheduleOnce(function () {
            if (!self.state || !self._gx) return;
            var empty = false;
            var end = self._gxFly(mv, function (x, y, list) {
                if (list.length) gxUnglow(list[0].sp, 0.35);
                if (mv.t === 'SAPAW') {
                    // bo duoc gui loe: vien vang ca bo + vong song / sao tai tam bo
                    var m = self.state.melds[mv.m], cx = x, cy = y, n = 0, j;
                    if (m) {
                        cx = 0; cy = 0;
                        for (j = 0; j < m.cards.length; j++) {
                            var q = self.sp[m.cards[j]];
                            if (!q) continue;
                            cx += q.getPositionX(); cy += q.getPositionY(); n++;
                            self._gxGlow(q, 255, 0.08);
                            (function (qq) { qq.runAction(cc.sequence(cc.delayTime(0.3), cc.callFunc(function () { gxUnglow(qq, 0.4); }))); })(q);
                        }
                        if (n) { cx /= n; cy /= n; } else { cx = x; cy = y; }
                    }
                    self._gxImpact(cx, cy, 1.1);
                } else {
                    // xuong bai bo: bui + khoi tua hai ben + vong song nho
                    TF.fx.dust(self, x, y - 8, Z - 31, 120, 0);
                    TF.fx.puffs(self, x, y, Z - 30, 6, 46, 0, 0.6);
                    TF.fx.shock(self, x, y, Z - 30, 0.6, 0);
                    TF.fx.shake(self, 2.2, 0);
                    snd('toss');
                }
                if (empty) TF.fx.flash(self, self.W, self.H, CardTable.Z_HUD - 5, 215, gx.flashAt);
            }, true);
            empty = !!(self.state && self.state.hands[0].length === 0);
            self._gxWait = end + (empty ? gx.flashAt : gx.land) - TongitsTable.BEAT;
        }, gx.hold);
    };

    /**
     * So la tren la up (noc / la dem cua bot): mockup in THANG so trang bong toi len giua lung bai (khong bang nen) -
     * them vien toi deu cho lung sang. Noc co 20, la dem bot co 22 (diem man). Treo tren la nhung tu go scale (1 / k).
     */
    M._stockBadge = function (sp, n, key) {
        if (!sp) return;
        var k = sp.getScale() || 1;
        if (!sp._tfBadge) {
            if (sp._tgBadge) sp._tgBadge.setVisible(false);
            var node = new cc.Node();
            // vien toi deu + bong: lung sang (CAPIZ / SAMPAGUITA) van doc duoc so trang
            node.lb = TF.text('', 20, { color: WHITE, shadowColor: cc.color(40, 4, 6), shDY: 1.5,
                                        outline: cc.color(52, 8, 10), outlineW: 1.4 });
            node.addChild(node.lb, 1);
            node.setPosition(CardSprite.W / 2, CardSprite.H / 2);
            sp.addChild(node, 20);
            sp._tfBadge = node;
        }
        var b = sp._tfBadge;
        b.lb.setScale(((key === 'plate') ? G.cntOpp : G.cntStock) / 20);
        b.setScale(1 / k);
        b.lb.setString('' + n);
        b.setVisible(n > 0);
    };

    /**
     * Bo tren ban. Ban goc dat hang 0 cua bot SAT tren cum noc, hang 1-2 canh noc, va Fiesta lot MOT chieu om moi bo cua
     * mot nguoi -> anh 04/11 v4 muc 14 ("ban nhieu bai nhat"): bot ha 3 bo thi chieu bot de len goc khay noc / bai thai,
     * hang 0 de len mui ten noc; bot ha 4 bo thi bo cuoi de len khay + dong luot. Fiesta tu xep (`_tfMeldPlan`):
     *  - hang 0 cua bot NANG len: day chieu cach mep TREN khay G.mxGap (dinh chieu van duoi vi tien), chay toi TRUOC mui
     *    ten noc (bot trai) / bai thai (bot phai);
     *  - hang 1-2 (bo thu 3, 4) xep thanh COT canh khay: chi toi truoc mep khay, nam giua day chieu hang 0 va dong luot /
     *    chieu bo minh; hang nao ngang bang STAKE/HAND thi bat dau sau bang. Hai hang khong vua cot thi thu khe + le chieu,
     *    van chat thi thu nho la ca cot;
     *  - moi hang xep TRUOC roi moi tinh be ngang: chat thi bop buoc la CA HANG (san G.mxStepK be ngang la), van chat thi
     *    THU NHO la (bo 12-13 la van gon trong o, khong tran sang o ben canh); bo cua minh dung truoc nut UNBLOCK / PEEK;
     *  - chieu theo KHOI: bo minh mot chieu, hang 0 cua moi bot mot chieu, cot cua moi bot mot chieu (khong chieu de chieu);
     *    khoi la nam giua long chieu (muc 7).
     * BLOCKED: ban goc van tao dau (TonkUi) - `_tfBlockSync` doi thanh huy hieu Fiesta o mep duoi khoi la.
     */
    M._syncMelds = function (dur) {
        var st = this.state, i, j;
        if (!st || !this.zone || !this.zone[1] || !this.zone[2] || !this._tfTray) {
            this._tfPlan = null;
            this._pt_syncMelds(dur);
            this._tfMatSync();
            this._tfBlockSync();
            return;
        }
        var P = this._tfMeldPlan();
        this._tfPlan = P;
        if (!this._blockMk) this._blockMk = [];
        this.meldRect = [];
        this._myMeldW = 0;
        for (i = 0; i < st.melds.length; i++) {
            var m = st.melds[i], q = P.at[i];
            if (!q) continue;
            if (m.owner === 0) this._myMeldW += q.w + 10;
            // Bo bi khoa fight / la bi gui: y nhu ban goc (TongitsTable._syncMelds)
            var blocked = false;
            if (st.sapawed[m.owner] && st.rules.sapawBlocksFight && st.sapawCards && !st.isHandOver()) {
                var marks = st.sapawCards[m.owner] || [];
                for (j = 0; j < marks.length; j++) {
                    if (m.cards.indexOf(marks[j]) >= 0) { blocked = true; break; }
                }
            }
            var sent = (st.sapawed[m.owner] && st.sapawCards && !st.isHandOver()) ? st.sapawCards[m.owner] : [];
            for (j = 0; j < m.cards.length; j++) {
                var sp = this._put(m.cards[j], q.x + q.cw / 2 + j * q.step, q.y, q.S, true, TongitsTable.Z_CARD + j, dur);
                if (sent.indexOf(m.cards[j]) >= 0) sp.setShade(cc.color(255, 120, 120));
            }
            var mk = this._blockMk[i];
            if (blocked) {
                if (!mk) {
                    mk = new cc.Node();
                    mk.ic = TonkUi.icon('no_fight', 20, 22);
                    mk.addChild(mk.ic, 1);
                    mk.pl = TonkUi.slice('tag_plate', 66, 16);
                    mk.addChild(mk.pl, 0);
                    mk.tx = TonkUi.text('BLOCKED', 9, { color: cc.color(255, 120, 110) });
                    mk.addChild(mk.tx, 2);
                    this.addChild(mk, TongitsTable.Z_CARD + 250);
                    this._blockMk[i] = mk;
                }
                mk.setVisible(true);
                mk.ic.setPosition(0, 13);
                mk.pl.setPosition(0, -11);
                mk.tx.setPosition(0, -11);
                mk.setPosition(q.x + q.w / 2, q.y);
            } else if (mk) mk.setVisible(false);
            this.meldRect.push({ idx: i, rect: cc.rect(q.x - 5, q.y - q.ch / 2 - 4, q.w + 10, q.ch + 8) });
        }
        for (i = st.melds.length; i < this._blockMk.length; i++) {
            if (this._blockMk[i]) this._blockMk[i].setVisible(false);
        }
        for (i = 0; this._lbMeld && i < this._lbMeld.length; i++) this._lbMeld[i].setVisible(false);
        this._tfMatSync();
        this._tfBlockSync();
    };

    /**
     * Tinh cho dung cua moi bo: { at[i] = { x (mep trai khoi la), y (tam), S, cw, ch, step, w, g (khoi chieu) },
     * grp[g] = { pt, pb (le chieu tren / duoi) } }. Khoi: 0 = bo minh, 1 / 2 = hang 0 / cot cua bot trai, 3 / 4 = bot phai.
     */
    M._tfMeldPlan = function () {
        var st = this.state, IMG = TonkUi.IMG, i, k, s;
        var gp = G.mxGap, mX = G.matX, W = this.W;
        var zS = this.zone[1].S, zch = CardSprite.H * zS;
        // moc: khay noc / bai thai, mui ten, vi tien, bang STAKE/HAND, dong luot, chieu bo minh, nut UNBLOCK / PEEK
        var tp = this._tfTray.getPosition(), tw = IMG.tf_tb_tray.w * PX, th = IMG.tf_tb_tray.h * PX;
        var trayL = tp.x - tw / 2, trayR = tp.x + tw / 2, trayT = tp.y + th / 2;
        var aw = IMG.tf_tb_arrow.w * PX / 2;
        var y0 = trayT + gp + G.matBotB + zch / 2;
        if (this._tfWallet) {
            var wb = this._tfWallet.getPositionY() - IMG.tf_tb_wallet.h * PX / 2;
            y0 = Math.min(y0, wb - gp - G.matT - zch / 2);
        }
        var z0 = this.zone[0], ch0 = CardSprite.H * z0.S;
        var colT = y0 - zch / 2 - G.matBotB - gp;
        var colB = Math.max(z0.yTop + ch0 / 2 + G.matT, (this.lineY || 0) + G.mxLineH) + gp;
        var myX1 = z0.x1;
        if (this._btns && this._btns.unblock) {
            var ub = this._btns.unblock.getPositionX() - Math.max(IMG.tf_tb_unblock_on.w, IMG.tf_tb_peek.w) * PX / 2;
            myX1 = Math.min(myX1, ub - gp - mX);
        }

        // 1) chia hang: minh 1 hang; bot: hang 0 toi da 2 bo, hang 1, 2 moi hang 1 bo (hang cuoi nhan phan du)
        var rows = [[], [], []], cnt = [0, 0, 0];
        for (i = 0; i < st.melds.length; i++) {
            var o = st.melds[i].owner;
            if (o < 0 || o > 2) continue;
            var r = 0;
            if (o > 0) {
                var n = cnt[o];
                r = (n < 2) ? 0 : Math.min(2, n - 1);
                cnt[o]++;
            }
            if (!rows[o][r]) rows[o][r] = [];
            rows[o][r].push(i);
        }

        var at = [], grp = [];
        // xep mot hang: list bo, khoang [x0, x1], tam y, co la goc S, ltr / rtl, he so thu nho san k0, khoi g
        var lay = function (list, x0, x1, y, S, rtl, k0, g, minStep) {
            if (!list || !list.length) return;
            var cw = CardSprite.W * S * k0, ch = CardSprite.H * S * k0;
            var nm = list.length, gaps = 0, j;
            for (j = 0; j < nm; j++) gaps += st.melds[list[j]].cards.length - 1;
            var step = Math.max(11 * k0, cw * 0.42), pad = 10;
            var A = Math.max(cw, x1 - x0), k = 1;
            var tot = nm * cw + gaps * step + pad * (nm - 1);
            if (tot > A) {
                pad = Math.max(G.mxPad, pad * A / tot);
                var ms = (minStep > 0) ? minStep * k0 : cw * G.mxStepK;
                step = gaps ? (A - pad * (nm - 1) - nm * cw) / gaps : step;
                if (step < ms) {
                    // bop buoc toi san van chat -> thu nho la (buoc theo la)
                    k = (A - pad * (nm - 1)) / (nm * cw + gaps * ms);
                    if (k > 1) k = 1;
                    step = ms * k;
                }
            }
            var x = rtl ? x1 : x0;
            for (j = 0; j < nm; j++) {
                var c = st.melds[list[j]].cards.length;
                var cwk = cw * k, w = cwk + step * (c - 1);
                var lx = rtl ? x - w : x;
                at[list[j]] = { x: lx, y: y, S: S * k0 * k, cw: cwk, ch: ch * k, step: step, w: w, g: g };
                x = rtl ? (lx - pad) : (lx + w + pad);
            }
        };

        // 2) bo minh: mot hang tu z0.x0, dung truoc nut UNBLOCK / PEEK
        lay(rows[0][0], z0.x0, myX1, z0.yTop, z0.S, false, 1, 0, 9);
        grp[0] = { pt: G.matT, pb: G.matB, px: mX };

        // 3) bot: hang 0 tren khay; cot canh khay
        for (s = 1; s <= 2; s++) {
            var z = this.zone[s], rtl = !!z.rtl;
            // quat ngua cuoi van (PEEK thi quat de len hang bo - _oppFanShift = 0): mep TRONG quat + day quat (Fiesta
            // _syncOpp: cung tron, mep ngoai cach tam avatar G.fanGap) - hang 0 bat dau sau mep trong, cot ha xuong duoi day
            var fanIn = null, fanB = null;
            if (this._oppFanShift(s) > 0) {
                var sv = this._seat[s], f = this._oppFan(st.hands[s].length);
                fanIn = sv.ax + sv.dir * (G.fanGap + f.w + G.mxFanPad);
                fanB = sv.ay + (G.fanY - G.ring[1]) - CardSprite.H * G.fanS / 2 - 2 * G.mxFanPad;
            }
            var gH = 2 * s - 1, gC = 2 * s;
            grp[gH] = { pt: G.matT, pb: G.matBotB, px: mX };
            // hang 0: bot trai toi truoc mui ten noc, bot phai tu sau mui ten bai thai (het van khong con mui ten - lat
            // bai cuoi van day bo lui vao cho quat ngua -> cho chay toi giua ban)
            var mid = st.isHandOver();
            var hx0 = rtl ? (mid ? W / 2 + gp + mX : this.discX + aw + gp + mX)
                          : ((fanIn !== null) ? Math.max(z.x0, fanIn + gp + mX) : z.x0);
            var hx1 = rtl ? ((fanIn !== null) ? Math.min(z.x1, fanIn - gp - mX) : z.x1)
                          : (mid ? W / 2 - gp - mX : this.stockX - aw - gp - mX);
            lay(rows[s][0], hx0, hx1, y0, zS, rtl, 1, gH, 0);
            // cot: so hang dung, chieu cao con lai
            var cr = [];
            for (k = 1; k <= 2; k++) if (rows[s][k] && rows[s][k].length) cr.push(rows[s][k]);
            if (!cr.length) continue;
            var cT = (fanB !== null) ? Math.min(colT, fanB - gp) : colT;
            var nr = cr.length, avail = cT - colB;
            var cp = G.matT, rg = G.mxRowGap, kk = 1;
            if (nr * zch + (nr - 1) * rg + 2 * cp > avail) {
                rg = G.mxRowGapMin;
                cp = Math.max(G.mxPadMin, (avail - nr * zch - (nr - 1) * rg) / 2);
                if (nr * zch + (nr - 1) * rg + 2 * cp > avail) {
                    kk = Math.max(0.5, (avail - 2 * cp - (nr - 1) * rg) / (nr * zch));
                }
            }
            // cot hep (giua mep vung bot va khay): vanh chieu ngang mong hon (G.mxColX) cho la thong tha
            var cX = G.mxColX;
            grp[gC] = { pt: cp, pb: cp, px: cX };
            var cx0 = rtl ? (trayR + gp + cX) : z.x0;
            var cx1 = rtl ? z.x1 : (trayL - gp - cX);
            for (k = 0; k < nr; k++) {
                var ry = cT - cp - zch * kk / 2 - k * (zch * kk + rg);
                // v6: bang STAKE/HAND len giua mep tren - cot trai khong con phai ne bang
                lay(cr[k], cx0, cx1, ry, zS, rtl, kk, gC, 0);
            }
        }
        return { at: at, grp: grp };
    };

    /**
     * Chieu quanh khoi la `r` (meldRect: la +- 5 ngang, +- 4 doc) cua chu `own`: ngang G.matX, tren / duoi theo khoi chieu
     * cua bo `idx` (cot bot co the thu le), khong co thi le mac dinh. Tra cc.rect.
     */
    M._tfMatRect = function (r, own, idx) {
        var x0 = r.x + 5, x1 = r.x + r.width - 5, y0 = r.y + 4, y1 = r.y + r.height - 4;
        var mt = G.matT, mb = own ? G.matBotB : G.matB, px = G.matX;
        var P = this._tfPlan, q = (P && idx !== undefined) ? P.at[idx] : null;
        if (q && P.grp[q.g]) { mt = P.grp[q.g].pt; mb = P.grp[q.g].pb; px = P.grp[q.g].px; }
        return cc.rect(x0 - px, y0 - mb, (x1 - x0) + 2 * px, (y1 - y0) + mt + mb);
    };

    /** Chieu banig: mot chieu cho moi KHOI bo (`_tfMeldPlan`); khong co so do thi mot chieu cho moi chu bo nhu cu. */
    M._tfMatSync = function () {
        var st = this.state, i, rs = this.meldRect || [], box = {}, P = this._tfPlan;
        if (!this._tfMats) this._tfMats = [];
        for (i = 0; st && i < rs.length; i++) {
            var m = st.melds[rs[i].idx];
            if (!m) continue;
            var q = this._tfMatRect(rs[i].rect, m.owner, rs[i].idx);
            var key = (P && P.at[rs[i].idx]) ? P.at[rs[i].idx].g : m.owner;
            var b = box[key];
            if (!b) { box[key] = { x0: q.x, y0: q.y, x1: q.x + q.width, y1: q.y + q.height }; continue; }
            b.x0 = Math.min(b.x0, q.x); b.y0 = Math.min(b.y0, q.y);
            b.x1 = Math.max(b.x1, q.x + q.width); b.y1 = Math.max(b.y1, q.y + q.height);
        }
        for (var g = 0; g < 5; g++) {
            var gb = box[g], mt = this._tfMats[g];
            if (!gb) { if (mt) mt.setVisible(false); continue; }
            var w = Math.round(gb.x1 - gb.x0), h = Math.round(gb.y1 - gb.y0);
            if (!mt || mt._w !== w || mt._h !== h) {
                if (mt) mt.removeFromParent(true);
                mt = TF.slice9('tf_tb_mat', w, h);
                mt._w = w; mt._h = h;
                this.addChild(mt, 1);
                this._tfMats[g] = mt;
            }
            mt.setPosition((gb.x0 + gb.x1) / 2, (gb.y0 + gb.y1) / 2);
            mt.setVisible(true);
        }
    };

    /** meldRect cua bo `idx` (null neu bo khong tren ban). */
    M._tfRectOf = function (idx) {
        var rs = this.meldRect || [];
        for (var j = 0; j < rs.length; j++) if (rs[j].idx === idx) return rs[j].rect;
        return null;
    };

    /** Huy hieu BLOCKED (dia o khoa do + bang do + chu) ngoi giua MEP DUOI khoi la cua bo bi sapaw (anh 04/11 v4). */
    M._tfBlockSync = function () {
        var mk = this._blockMk || [], st = this.state, i;
        if (!this._tfBlk) this._tfBlk = [];
        var useArt = fileOk('tf_tb_blocked');
        for (i = 0; i < mk.length; i++) {
            var o = mk[i], b = this._tfBlk[i];
            var on = !!(o && o.isVisible());
            if (!useArt) { if (b) b.setVisible(false); continue; }
            if (o) { o.ic.setVisible(false); o.pl.setVisible(false); o.tx.setVisible(false); }
            var r = on ? this._tfRectOf(i) : null;
            if (!r || !st || !st.melds[i]) { if (b) b.setVisible(false); continue; }
            if (!b) {
                b = new cc.Node();
                b.addChild(TF.img('tf_tb_blocked'), 0);
                var t = TF.text('BLOCKED', 11, { color: cc.color(255, 240, 224), shadowColor: cc.color(70, 6, 6) });
                t.setPosition(G.blkTX, 0.4);
                b.addChild(t, 1);
                this.addChild(b, TongitsTable.Z_CARD + 250);
                this._tfBlk[i] = b;
            }
            var q = this._tfMatRect(r, st.melds[i].owner, i);
            b.setPosition(q.x + q.width / 2, q.y + G.blkDY);
            b.setVisible(true);
        }
        for (i = mk.length; i < this._tfBlk.length; i++) if (this._tfBlk[i]) this._tfBlk[i].setVisible(false);
    };

    /** Don ban (dau tran / tim nguoi): an chieu + huy hieu theo. */
    M._tgWipeBoard = function () {
        this._pt_tgWipeBoard();
        if (this._tfKillMoments) this._tfKillMoments();
        var i;
        for (i = 0; this._tfMats && i < this._tfMats.length; i++) if (this._tfMats[i]) this._tfMats[i].setVisible(false);
        for (i = 0; this._tfBlk && i < this._tfBlk.length; i++) if (this._tfBlk[i]) this._tfBlk[i].setVisible(false);
        if (this._blockMk) for (i = 0; i < this._blockMk.length; i++) if (this._blockMk[i]) this._blockMk[i].setVisible(false);
        this._tfHotHide();
    };

    /* == nhan bo DAC BIET tren tay ============================================ */

    /**
     * Nhan bo tren tay: ban goc (TgKit._setTags) = tag_plate Tonk + chu xanh 11 diem; TongitsTable._syncHand CHI goi cho
     * bo DAC BIET (tu quy / day >= 5 la cung chat) - bo thuong chi phu mau la (anh chot 14/09). Anh 04/11 v4 ("nhan
     * special run tren tay chua dep, lam moi"): bang hong fiesta vien vang + 2 sao (Codex r2/tbk3, tf_tb_spec 9-slice
     * ngang), chu TRANG vien hong dam; hong = mau rieng cua trang thai "bo dac biet" (luat 17, khac SAPAW xanh ngoc,
     * DISCARD cam, MELD tim). Nhan nam o day nhom la (phan trong, khong co chi so); chi phu phan NHIN THAY cua bo.
     */
    M._setTags = function (list, y) {
        if (!fileOk('tf_tb_spec')) return TgKit.table._setTags.call(this, list, y);
        var i, A = TonkUi.IMG.tf_tb_spec, h = A.h * PX * G.specK;
        if (!this._tagPool) this._tagPool = [];
        // v6 (04/11): nhan theo bo DAC BIET cua tay (TongitsState.specialMelds) - nguoi choi keo tan bo thi nhan dan len
        // la le, hai nhan co the sat nhau: day nhan sau sang phai cho khoi chong (giu thu tu trai -> phai), tran mep tay
        // bai thi day ca hang ve trai.
        // Nhan dan len nhom HEP (la le, nhom 1-2 la) thi rong theo chu (toi da 85 % co chu) chu khong theo nhom - khong
        // thi chu bi thu nho toi 0,6 ma van tran. Do chu bang mot nhan an gan san tren ban (JSB nha node chua gan).
        if (!this._tagMeas) {
            this._tagMeas = TF.text('', G.specS, { color: WHITE });
            this._tagMeas.setVisible(false);
            this.addChild(this._tagMeas, 0);
        }
        var ws = [], ord = [], cx = [], k;
        for (i = 0; i < list.length; i++) {
            this._tagMeas.setString(list[i].text || '');
            var need0 = Math.round(this._tagMeas.getContentSize().width * 0.85 + G.specPad);
            ws.push(Math.max(G.specMinW, Math.round(list[i].w), need0));
            ord.push(i);
            cx.push(list[i].cx);
        }
        ord.sort(function (a, b) { return list[a].cx - list[b].cx; });
        for (k = 1; k < ord.length; k++) {
            var pa = ord[k - 1], pb = ord[k], need = cx[pa] + ws[pa] / 2 + G.specSep + ws[pb] / 2;
            if (cx[pb] < need) cx[pb] = need;
        }
        if (ord.length > 1) {
            var last = ord[ord.length - 1], over = cx[last] + ws[last] / 2 - ((this.handR || this.W) + G.specSep);
            if (over > 0) for (k = 0; k < ord.length; k++) cx[ord[k]] -= over;
        }
        for (i = 0; i < list.length; i++) {
            var t = this._tagPool[i];
            var w = ws[i];
            if (!t || t._w !== w || !t._tf) {
                if (t) t.removeFromParent(true);
                t = new cc.Node();
                t._tf = true;
                t.addChild(TF.slice9('tf_tb_spec', w, h), 0);
                t.lb = TF.text('', G.specS, { color: WHITE, shadowColor: cc.color(84, 4, 42), shDY: 1.2,
                                               outline: cc.color(120, 10, 64), outlineW: 1.2 });
                t.lb.setPosition(0, G.specTY);
                t.addChild(t.lb, 1);
                t._w = w;
                this.addChild(t, this.tagZ || 12);
                this._tagPool[i] = t;
            }
            t.lb.setString(list[i].text);
            var tw = t.lb.getContentSize().width, mw = w - G.specPad;
            t.lb.setScale(tw > mw ? Math.max(0.6, mw / tw) : 1);
            t.setPosition(cx[i], (list[i].y === undefined) ? y : list[i].y);
            t.setVisible(true);
        }
        for (i = list.length; i < this._tagPool.length; i++) this._tagPool[i].setVisible(false);
    };

    /* == keo la len bo (mockup tgf_sapaw_f) ================================= */

    /**
     * Keo la toi bo nhan duoc: ban goc ve vien DrawNode + dong nhac; Fiesta thay vien do bang KHUNG DEN VANG Codex om
     * chieu cua bo + the kem "SAPAW" de len giua mep tren.
     */
    M._highlightUnder = function (p, card) {
        this._pt_highlightUnder(p, card);
        var idx = this._meldUnder(p), st = this.state;
        if (idx < 0 || !st || !GinMeld.canExtend(st.melds[idx].cards, card)) return;
        var r = this._tfRectOf(idx);
        if (!r || !fileOk('tf_tb_hot')) return;
        this._tfHotOn = false;              // xoa vien DrawNode ma khong an khung Fiesta
        if (this._dnHot) this._dnHot.clear();
        var q = this._tfMatRect(r, st.melds[idx].owner, idx);
        var w = Math.round(q.width + G.hotPad[0]), h = Math.round(q.height + G.hotPad[1]);
        var cx = q.x + q.width / 2, cy = q.y + q.height / 2 + G.hotDY;
        if (!this._tfHot || this._tfHot._w !== w || this._tfHot._h !== h) {
            if (this._tfHot) this._tfHot.removeFromParent(true);
            this._tfHot = TF.slice9('tf_tb_hot', w, h);
            this._tfHot._w = w; this._tfHot._h = h;
            this.addChild(this._tfHot, 2);
        }
        this._tfHot.setPosition(cx, cy);
        this._tfHot.setVisible(true);
        if (!this._tfTag) {
            var tg = new cc.Node();
            var ta = TonkUi.IMG.tf_tb_tag;
            tg.addChild(TF.slice9('tf_tb_tag', ta.w * PX, ta.h * PX), 0);
            var lb = TF.text('SAPAW', 12.5, { color: WHITE, shadowColor: cc.color(6, 52, 26), shDY: 1.2 });
            lb.setPosition(0, 0.6);
            tg.addChild(lb, 1);
            this.addChild(tg, TongitsTable.Z_CARD + 255);
            this._tfTag = tg;
        }
        this._tfTag.setPosition(cx, q.y + q.height + G.tagDY);
        this._tfTag.setVisible(true);
        this._tfHotOn = true;
    };

    M._tfHotHide = function () {
        if (this._tfHotOn === false) return;
        if (this._tfHot) this._tfHot.setVisible(false);
        if (this._tfTag) this._tfTag.setVisible(false);
    };

    /* == quat bai doi thu dang ngua (mockup tgf_peek) ======================== */

    /** Buoc / be ngang quat (Fiesta: la to hon, quat rong hon) - ham lui bo cua ban goc doc ham nay. */
    M._oppFan = function (n) {
        var cw = CardSprite.W * G.fanS;
        var step = Math.min(G.fanStep, (G.fanMax - cw) / Math.max(1, n - 1));
        if (step < 5) step = 5;
        return { step: step, w: cw + step * (n - 1) };
    };

    /**
     * PEEK ngan (vai giay): quat ngua DE LEN hang bo cua bot (mockup tgf_peek - quat nam dung hang bo), khong day bo
     * lui vao giua ban. Lat bai cuoi van thi giu cach ban goc (bo lui ra cho quat).
     */
    M._oppFanShift = function (s) {
        if (this._peeking(s) && !this._showAll && !(this._showSeat && this._showSeat[s])) return 0;
        return this._pt_oppFanShift(s);
    };

    /**
     * Ban goc dat la; Fiesta xep lai quat ngua thanh CUNG TRON quanh MOT tam (bai hoc quat-bai-quanh-mot-tam): mep ngoai
     * quat cach tam vanh avatar G.fanGap, la to hon; khi PEEK them vien sang hinh mat Codex sau quat (ghe phai = lat).
     */
    M._syncOpp = function () {
        this._pt_syncOpp();
        var st = this.state, s, i;
        if (!st) return;
        if (!this._tfFanGlow) this._tfFanGlow = [];
        for (s = 1; s < TongitsDefs.PLAYERS; s++) {
            var arr = this.oppSp[s], sv = this._seat[s];
            var show = (this._peeking(s) || !!this._showAll || !!(this._showSeat && this._showSeat[s]));
            var gl = this._tfFanGlow[s];
            if (!show) {
                for (i = 0; i < arr.length; i++) arr[i].setRotation(0);
                if (gl) gl.setVisible(false);
                continue;
            }
            var n = arr.length, f = this._oppFan(n), S = G.fanS;
            var cx = sv.ax + sv.dir * (G.fanGap + f.w / 2);
            var fy = sv.ay + (G.fanY - G.ring[1]), R = G.fanR, cyp = fy - R;
            for (i = 0; i < n; i++) {
                // ca hai ghe: la theo thu tu tay trai -> phai, la sau de len la truoc (mockup tgf_peek: A..K)
                var j = i;
                var off = (j - (n - 1) / 2) * f.step;
                var ang = Math.asin(Math.max(-1, Math.min(1, off / R)));
                arr[i].setScale(S);
                arr[i].setPosition(cx + R * Math.sin(ang), cyp + R * Math.cos(ang));
                arr[i].setRotation(ang * 180 / Math.PI);
                arr[i].setLocalZOrder(TongitsTable.Z_CARD + 260 + j);
            }
            if (this._peeking(s) && fileOk('tf_tb_peekglow')) {
                if (!gl) {
                    gl = TF.img('tf_tb_peekglow');
                    gl.setFlippedX(sv.dir < 0);
                    this.addChild(gl, TongitsTable.Z_CARD + 259);
                    this._tfFanGlow[s] = gl;
                }
                var ga = TonkUi.IMG.tf_tb_peekglow;
                gl.setScaleX(PX * (f.w + G.fanGlowX) / ((ga.w - 4) * PX));
                gl.setScaleY(PX);
                gl.setPosition(cx, fy - 1);
                gl.setVisible(true);
            } else if (gl) gl.setVisible(false);
        }
    };

    /** Mo bai khi PEEK: la lat ra lan luot (giu goc xoay cua quat). */
    M._peekReveal = function (s) {
        var arr = this.oppSp[s];
        if (!arr || !arr.length) return;
        var S = G.fanS;
        for (var i = 0; i < arr.length; i++) {
            var sp = arr[i];
            sp.stopAllActions();
            sp.setScale(S);
            sp.setScaleX(0);
            sp.runAction(cc.sequence(cc.delayTime(0.05 * i), cc.scaleTo(0.14, S * 1.06, S), cc.scaleTo(0.07, S, S)));
        }
    };

    /**
     * PEEK: nhu ban goc (mo CA HAI tay bot trong PEEK_SEC) nhung bao bang THE GO "PEEK ALL HANDS" giua tren ban (mockup
     * tgf_peek) thay cho toast troi; tieng lat bai.
     */
    M._doPeek = function () {
        var self = this, s;
        this.peekLeft--;
        var on = {};
        for (s = 1; s < TongitsDefs.PLAYERS; s++) on[s] = true;
        this.peekSeat = on;
        this._syncMelds(0);
        this._syncOpp();
        for (s = 1; s < TongitsDefs.PLAYERS; s++) this._peekReveal(s);
        this._syncButtons();
        snd('flip');
        var tag = null;
        if (fileOk('tf_tb_peektag')) {
            tag = new cc.Node();
            tag.setCascadeOpacityEnabled(true);
            tag.addChild(TF.img('tf_tb_peektag'), 0);
            var lb = TF.text('PEEK ALL HANDS', G.peekTagSize, { color: cc.color(255, 228, 170), shadowColor: SH });
            lb.setPosition(0, G.peekTagTY);
            tag.addChild(lb, 1);
            tag.setPosition(G.peekTag[0] + (this.W - 889) / 2, this.seatY + (G.peekTag[1] - 384));
            this.addChild(tag, TongitsTable.Z_LABEL);
            tag.setScale(0.3);
            tag.runAction(cc.scaleTo(0.25, 1).easing(cc.easeBackOut()));
        } else {
            this._toast('PEEK ALL HANDS');
        }
        this.scheduleOnce(function () {
            self.peekSeat = 0;
            if (tag && tag.getParent()) tag.runAction(cc.sequence(cc.fadeOut(0.2), cc.removeSelf()));
            if (self.state) { self._syncMelds(0); self._syncOpp(); }
            self._syncButtons();
        }, TongitsTable.PEEK_SEC);
    };

    /* == dong ho =========================================================== */

    /**
     * Anh 05/11 (muc 18: "khi dem nguoc thoi gian, avatar ko zoom to nho nua"): o Fiesta CUM avatar DUNG YEN dung co goc o
     * moi ghe. TgKit._clockStart (file chung, khong sua) chay BA nhip phong to moi lan sang luot / doi pha: avatar
     * 1 -> 1,22 -> 1; `sv.turn` (vanh vang ruc tb/findring ghe bot) repeatForever 1 <-> 1,10; `sv._halo` (ring_turn ->
     * findring) scaleTo TUYET DOI 1,7 hai lan, lap lai khi doi pha DRAW -> ACTION (khoa dong ho = luot + pha). Theme dung het.
     * 06/11 (anh: "Anh sang den luot cho noi bat nhu game Spades"): bo nhip tho do mo v8 cua vanh + chop vong loe - thay bang
     * cu FOCUS cua Spades / Poker (`_tfFocus`): quang sang loe SAU avatar + HAI vanh sang loang ra tu MEP vanh vang (D -> k x D)
     * roi tat; sau do vanh den luot SANG DUNG, avatar / vanh dung im, chi vong dem quay. Chi loe khi sang ghe MOI hoac dau luot
     * (pha DRAW) - doi pha DRAW -> ACTION cung luot thi khong loe lai. Node roi tu huy, khong doi co ai.
     */
    // 09/11: anc = tam NHIN THAY cua fx/ring.webp (fit duong tron do sang: lech (-4,5, +0,3) px anh 256) - vanh loe phong
    // tu D -> 2,25 D quanh anchor nay thi dong tam vanh vang; anchor giua anh lam vanh loe lech trai 1,9 -> 5 du khi no ra.
    var FOCUS = { k: 2.25, t: 0.6, gap: 0.24, op: 255, ringIn: 0.80, glowK: 2.0, glowOp: 205, col: cc.color(255, 240, 206),
                  anc: [0.4825, 0.4990] };
    M._tfFocus = function (sv) {
        var D = (sv.me ? G.ringD * G.ringMeK : G.ringD) + 2, x = sv.ax, y = sv.ay, z = (sv.z === undefined) ? 2 : sv.z;
        var host = sv.layer || this, rw = TonkUi.IMG.tf_fx_ring.w * FOCUS.ringIn, j;
        // 09/11: node focus tu huy (removeSelf) -> lan sau cua CUNG ghe goi getParent len native da xoa = JSB nem 'Invalid
        // Native Object' giua _clockStart -> ghe dung im (goc treo luot Spades / Hearts). Bo qua node da huy + try/catch.
        if (sv._focus) for (j = 0; j < sv._focus.length; j++) {
            var fo = sv._focus[j];
            if (cc.sys && cc.sys.isObjectValid && !cc.sys.isObjectValid(fo)) continue;
            try { if (fo.getParent()) fo.removeFromParent(true); } catch (e) {}
        }
        sv._focus = [];
        var gl = TF.fx.additive(TF.img('tf_fx_orb')), gs = D * FOCUS.glowK / TonkUi.IMG.tf_fx_orb.w;
        gl.setColor(FOCUS.col);
        gl.setPosition(x, y);
        gl.setScale(gs * 0.7);
        gl.setOpacity(0);
        host.addChild(gl, z - 2);
        gl.runAction(cc.sequence(cc.spawn(cc.fadeTo(0.12, FOCUS.glowOp), cc.scaleTo(0.3, gs).easing(cc.easeSineOut())),
                                 cc.delayTime(0.15), cc.fadeOut(0.45), cc.removeSelf()));
        sv._focus.push(gl);
        for (var i = 0; i < 2; i++) {
            var r = TF.fx.additive(TF.img('tf_fx_ring'));
            r.setAnchorPoint(FOCUS.anc[0], FOCUS.anc[1]);
            r.setColor(FOCUS.col);
            r.setPosition(x, y);
            r.setScale(D / rw);
            r.setOpacity(0);
            host.addChild(r, z + 3);
            r.runAction(cc.sequence(cc.delayTime(i * FOCUS.gap), cc.fadeTo(0.04, FOCUS.op),
                cc.spawn(cc.scaleTo(FOCUS.t, D * FOCUS.k / rw).easing(cc.easeSineOut()),
                         cc.sequence(cc.delayTime(FOCUS.t * 0.3), cc.fadeOut(FOCUS.t * 0.7))),
                cc.removeSelf()));
            sv._focus.push(r);
        }
    };

    M._clockStart = function (seat, dur) {
        TgKit.table._clockStart.call(this, seat, dur);
        var sv = this._seat && this._seat[seat];
        if (!sv) return;
        if (sv.avatar) {
            sv.avatar.stopAllActions();
            if (sv._avS) sv.avatar.setScale(sv._avS);
        }
        if (sv.turn) {
            sv.turn.stopAllActions();
            if (sv._ringS) sv.turn.setScale(sv._ringS);
            sv.turn.setOpacity(255);
        }
        if (sv._halo) {
            if (sv._halo.getParent()) sv._halo.removeFromParent(true);
            sv._halo = null;
        }
        var st = this.state;
        if (this._tfFocusSeat !== seat || (st && st.phase === 'DRAW')) this._tfFocus(sv);
        this._tfFocusSeat = seat;
    };

    M._clockStop = function () {
        TgKit.table._clockStop.call(this);
        if (!this.state || this.state.isHandOver()) this._tfFocusSeat = -1;     // van moi: ghe dau van van loe
        for (var i = 0; this._seat && i < this._seat.length; i++) {
            var sv = this._seat[i];
            if (sv && sv.turn) sv.turn.setOpacity(255);
            // 05/11: so giay giua avatar (TgKit vua an) - tra lop toi, dat lai de luot sau ve so + mau tu dau
            if (sv) { numReset(sv.clkNum); sv._clkSecs = -1; sv._numK = -1; }
        }
    };

    /**
     * Vong dem nguoc tren vanh avatar (04/11, mau Gin `_clockDraw`): phan con lai = neon, da troi = ranh do ruou;
     * CLOCK_WARN_SEC giay cuoi nhap nhay + tic tac moi giay (luot minh). SO GIAY giua avatar (05/11): setString CHI khi giay
     * doi; giay cuoi moi lan doi so: so loe trang + lop toi ung do (numFlash) - KHONG phong to, avatar / vanh dung yen.
     * 06/11 (anh, LUAT CHUNG game bai: "vong quay dem nguoc o avatar: luon xanh la cay, chuyen dan ve do, so dem nguoc giua
     * avatar, mau chuyen nhu mau vong"): mau chuyen LIEN TUC bang 2 vong neon Codex chong nhau - vong DUOI dac, vong TREN (mau
     * ke tiep) hien dan: f 1 -> 0,5 xanh -> ho phach, 0,5 -> 0 ho phach -> do (truoc: nhay bac tai 1/2 va 1/4); so giua
     * avatar = mau noi suy tuong ung (G.num.cols).
     */
    M._clockDraw = function (f, rem) {
        var c = this._clk;
        if (!c) return;
        if (f < 0) f = 0; else if (f > 1) f = 1;
        var sv = this._seat[c.seat];
        if (!sv || !sv.tfPT) return;
        // 09/11 (anh, luat chung: "giu mau xanh den hon nua thoi gian roi moi bat dau doi mau"): f >= 0,45 xanh tron,
        // 0,45 -> 0,2 xanh -> ho phach, 0,2 -> 0 ho phach -> do.
        var HOLD = 0.45, MID = 0.2;
        var n = sv.tfPT.length, lo = (f >= MID || n < 3) ? 0 : 1, j;
        var u = (f >= HOLD) ? 0 : ((f >= MID) ? (HOLD - f) / (HOLD - MID) : (MID - f) / MID);
        if (n < 2) u = 0;
        var low = rem <= TgKit.CLOCK_WARN_SEC;
        var blink = low && Math.sin(c.t * 2 * Math.PI * TgKit.CLOCK_BLINK_HZ) <= 0, bk = blink ? G.clkBlinkOp / 255 : 1;
        // 09/11 (crash Spades - rac / goi engine moi khung): setVisible / setOpacity CHI KHI doi (nho tren tung vong), phan tram
        // chi day cho vong dang hien (vong vua bat len nhan phan tram ngay khung do).
        for (j = 0; j < n; j++) {
            var pj = sv.tfPT[j], op = (j === lo) ? 255 : ((j === lo + 1) ? 255 * u : 0), vis = op > 0.5, oi = Math.round(op * bk);
            if (pj._tfV !== vis) { pj._tfV = vis; pj.setVisible(vis); }
            if (!vis) continue;
            pj.setPercentage(f * 100);
            if (pj._tfOp !== oi) { pj._tfOp = oi; pj.setOpacity(oi); }
        }
        var cols = G.num.cols, col = lerpC(cols[lo], cols[Math.min(lo + 1, cols.length - 1)], u);
        if (!low) {
            var ck = col.r * 65536 + col.g * 256 + col.b;
            if (sv._numK !== ck) { sv._numK = ck; numColor(sv.clkNum, col); }
        }
        var secs = Math.max(0, Math.ceil(rem));
        if (sv._clkSecs !== secs) {
            sv._clkSecs = secs;
            sv.clkNum.setString('' + secs);
            if (low && secs > 0) numFlash(sv.clkNum, col);
            if (low && c.seat === 0 && secs > 0) snd('tick');     // luot MINH sap het gio: tic tac moi giay
        }
    };

    /* == am thanh moi nuoc (CardSnd) ========================================= */

    /** Moi nuoc (ca bot): rut noc / an la bai = nhac la (pick), ha bo / sapaw = xep bo (meld), bo la = vut (toss). */
    M._apply = function (move, seat) {
        var t = move && move.t;
        if (this._gxQuiet) t = '';                                  // chuoi TONGITS! v8: tieng o luc la cham ban
        if (t === 'DRAW_STOCK' || t === 'DRAW_DISCARD') snd('pick');
        else if (t === 'MELD' || t === 'SAPAW') snd('meld');
        else if (t === 'DISCARD') snd('toss');
        if (move && move.t === 'DRAW_STOCK' && seat === 0) this._tfSQPull();      // CHEAT STOCK QUEUE (chi goi test co hang cho)
        return this._pt_apply(move, seat);
    };

    /* == CHEAT: STOCK QUEUE (anh 05/11 muc 20, chi goi test) ================= */

    /**
     * "Gui cheat in game them cho toi cho toi co the chon cac la bai ma den luot cua toi, toi boc o stock thi se lan luot
     * nhan dc nhung la bai do". Bang CHEAT o ban (TgKit._tgCheat - file chung, KHONG sua) them nut STOCK QUEUE mo bang
     * rieng: luoi 52 la cham chon THEO THU TU (so 1, 2, 3... tren la; cham lai = bo), CLEAR, dong NEXT. Chi chon duoc la
     * CON trong noc up (la tren tay ai / tren ban / bai thai: xam). Moi lan GHE 0 boc noc (DRAW_STOCK, ke ca het gio tu
     * boc): la dau hang con trong noc -> dua len DINH noc ngay truoc khi boc, roi bo khoi hang; la da bi lay mat -> bo qua,
     * lay la ke. Bot boc khong anh huong. Chi doi THU TU trong `state.stock` truoc `apply` - luat that khong doi. Hang cho
     * chi song trong van hien tai (doi van / doi tran / vao lai -> tu xoa).
     */
    M._tfSQ = function () {
        var st = this.state;
        if (!st) return null;
        if (!this._sq || this._sq.st !== st || this._sq.hand !== st.handNo) this._sq = { st: st, hand: st.handNo, q: [] };
        return this._sq;
    };

    M._tfSQPull = function () {
        var st = this.state, sq = this._sq;
        if (!st || !sq || sq.st !== st || sq.hand !== st.handNo || !sq.q.length || !st.stock) return;
        while (sq.q.length) {
            var id = sq.q.shift(), j = st.stock.indexOf(id);
            if (j < 0) continue;                       // la da bi lay mat -> bo qua, lay la ke
            if (j !== st.stock.length - 1) { st.stock.splice(j, 1); st.stock.push(id); }
            cc.log('TONGITS: CHEAT STOCK QUEUE -> boc la ' + id + ', con ' + sq.q.length + ' la trong hang');
            return;
        }
    };

    /** Bang CHEAT o ban = ban TgKit + nut STOCK QUEUE (goc trai duoi bang). */
    M._tgCheat = function () {
        var self = this;
        var node = TgKit.table._tgCheat.call(this);
        if (!node || !this.state) return node;
        var W = this.W, H = this.H, pw = Math.min(W - 16, 860), ph = Math.min(H - 12, 480);
        var px = (W - pw) / 2, py = (H - ph) / 2;
        var b = TgKit.button(this, 'STOCK QUEUE', 170, 42, function () {
            if (node.getParent()) node.removeFromParent(true);
            self._tfSQOpen();
        }, node, { skin: 'green', size: 16 });
        b.setPosition(px + 24 + 85, py + 32);
        return node;
    };

    var SQ = { pw: 700, ph: 420, gs: 0.48, stepX: 46, stepY: 60, top: 74, numS: 22 };
    M._tfSQOpen = function () {
        var self = this, st = this.state, W = this.W, H = this.H, s, i;
        if (!st) return null;
        var pw = Math.min(W - 16, SQ.pw), ph = Math.min(H - 12, SQ.ph);
        var panel = TgKit.panel(this, pw, ph), node = panel.node, px = panel.x, py = panel.y;
        var close = function () { if (node.getParent()) node.removeFromParent(true); };
        node._onBack = close;
        var tt = TonkUi.text('STOCK QUEUE', 24, { color: TgKit.c(TgKit.GOLD) });
        tt.setPosition(px + pw / 2, py + ph - 24);
        node.addChild(tt, 2);
        var note = TonkUi.text('TAP CARDS IN ORDER - YOUR NEXT STOCK DRAWS GET THEM ONE BY ONE. GREY = NOT IN THE STOCK. THIS HAND ONLY.',
                               11, { color: TgKit.c(TgKit.INK2) });
        note.setPosition(px + pw / 2, py + ph - 48);
        node.addChild(note, 2);
        var nextLb = TonkUi.text('', 17, { color: cc.color(255, 236, 200), ax: 0 });
        nextLb.setPosition(px + 24, py + 78);
        node.addChild(nextLb, 2);

        var GS = SQ.gs, gw = CardSprite.W * GS, gh = CardSprite.H * GS;
        var gridW = 12 * SQ.stepX + gw, gx0 = px + (pw - gridW) / 2 + gw / 2, gy0 = py + ph - SQ.top - gh / 2;
        var cells = [];
        for (s = 0; s < 4; s++) {
            for (i = 0; i < 13; i++) {
                var id = s * 13 + i, gx = gx0 + i * SQ.stepX, gy = gy0 - s * SQ.stepY;
                var sp = new CardSprite(id, true);
                sp.setScale(GS);
                sp.setPosition(gx, gy);
                node.addChild(sp, 3);
                var num = TonkUi.text('', SQ.numS, { color: cc.color(255, 236, 120), outline: cc.color(40, 8, 8), outlineW: 2 });
                num.setPosition(gx, gy - 2);
                node.addChild(num, 4);
                cells.push({ id: id, sp: sp, num: num, rect: cc.rect(gx - SQ.stepX / 2, gy - gh / 2, SQ.stepX, gh) });
            }
        }
        var R = 'A23456789TJQK', SU = ['C', 'D', 'H', 'S'];
        var nm = function (c) { return (R.charAt(c % 13) === 'T' ? '10' : R.charAt(c % 13)) + SU[(c / 13) | 0]; };
        var refresh = function () {
            var sq = self._tfSQ(), s2 = self.state, inStock = {}, q, k, next = -1;
            if (!sq || !s2) return;
            for (q = 0; q < s2.stock.length; q++) inStock[s2.stock[q]] = 1;
            for (q = 0; q < cells.length; q++) {
                var c = cells[q], at = sq.q.indexOf(c.id), ok = !!inStock[c.id];
                c.sp.setShade(!ok ? cc.color(80, 80, 86) : (at >= 0 ? cc.color(255, 226, 150) : null));
                c.num.setString(at >= 0 ? '' + (at + 1) : '');
                c.num.setVisible(at >= 0);
                c.off = !ok;
            }
            for (k = 0; k < sq.q.length && next < 0; k++) if (inStock[sq.q[k]]) next = sq.q[k];
            nextLb.setString('NEXT: ' + (next >= 0 ? nm(next) : 'RANDOM (QUEUE EMPTY)') + '    QUEUE: ' + sq.q.length +
                             '    STOCK: ' + s2.stock.length);
        };
        this._sqRefresh = refresh;
        this._sqToggle = function (cid) {
            var sq = self._tfSQ(), s2 = self.state;
            if (!sq || !s2) return false;
            var at = sq.q.indexOf(cid);
            if (at >= 0) sq.q.splice(at, 1);
            else if (s2.stock.indexOf(cid) >= 0) sq.q.push(cid);
            else { self._toast('NOT IN THE STOCK'); return false; }
            refresh();
            return true;
        };
        var bClear = TgKit.button(this, 'CLEAR', 150, 42, function () {
            var sq = self._tfSQ();
            if (sq) sq.q = [];
            refresh();
        }, node, { skin: 'purple', size: 17 });
        bClear.setPosition(px + pw / 2 - 90, py + 32);
        var bClose = TgKit.button(this, 'CLOSE', 150, 42, close, node, { skin: 'orange', size: 17 });
        bClose.setPosition(px + pw / 2 + 90, py + 32);
        var layer = new cc.Node();
        node.addChild(layer, 50);
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) {
                try {
                    var p = t.getLocation();
                    for (var q = 0; q < cells.length; q++) {
                        if (!cc.rectContainsPoint(cells[q].rect, p)) continue;
                        self._sqToggle(cells[q].id);
                        return true;
                    }
                } catch (e) { cc.log('TONGITS: STOCK QUEUE cham loi ' + e); }
                return false;
            }
        }), layer);
        refresh();
        return node;
    };

    /* == hop hoi / menu ===================================================== */

    /**
     * Hop hoi Fiesta. LEAVE GAME? = cua go + dong canh bao do (so coin mat) - mockup tgf_leave_f; TRY AN EASIER
     * TABLE? = ba ngoi sao do kho (mockup tgf_confirm); hop khac: dong phu, nut CONFIRM do / CANCEL go.
     */
    M.confirmBox = function (title, sub, onYes, onNo) {
        if (title === 'LEAVE GAME?') {
            return TF.askBox(this, { title: title, warn: sub, yes: 'LEAVE', no: 'STAY', onYes: onYes, onNo: onNo }).node;
        }
        if (title === 'TRY AN EASIER TABLE?' && fileOk('tf_ui_star_on')) return this._tfEasierBox(title, sub, onYes, onNo);
        return TF.askBox(this, { title: title, sub: sub, art: null, yes: 'CONFIRM', no: 'CANCEL',
                                 yesKind: 'red', onYes: onYes, onNo: onNo }).node;
    };

    /** TRY AN EASIER TABLE? (mockup tgf_confirm): ba sao (sang = muc do kho hien tai), dong phu kem, CONFIRM / CANCEL. */
    M._tfEasierBox = function (title, sub, onYes, onNo) {
        var no = function () { if (onNo) onNo(); };
        var E = G.easy;
        var p = TF.popup(this, E.w, E.h, { title: title, cy: this.H / 2 + E.cy, titleDY: E.titleDY, titleSize: E.titleS });
        var b = p.box, lit = Math.max(1, Math.min(3, (this.levelIdx | 0) + 1));
        // luat 19 (popup phai co action): khung bung (TF.popup) -> ba sao BAT RA LAN LUOT, sao sang no sao lap lanh roi
        // tho nhe mai; dong chu va hai nut bat ra sau sao cuoi
        for (var i = 0; i < 3; i++) {
            var on = i < lit, d = E.t0 + i * E.dt;
            var st = TF.img(on ? 'tf_ui_star_on' : 'tf_ui_star_off');
            st.setScale(st.getScale() * E.starK);
            st.setPosition((i - 1) * E.starDX, E.starY);
            b.addChild(st, 2);
            popIn(st, d, 0.3);
            if (on) {
                TF.fx.stars(b, (i - 1) * E.starDX, E.starY, 1, 7, 34, d + 0.08, 0.4);
                breathe(st, 1.07, 0.7, d + 0.32 + i * 0.12);
            }
        }
        var tEnd = E.t0 + 3 * E.dt;
        var t = TF.text(sub, E.subS, { bold: true, color: cc.color(255, 236, 200), shadowColor: TF.SH_POP });
        if (t.getContentSize().width > E.w - 70) t.setScale((E.w - 70) / t.getContentSize().width);
        t.setPosition(0, E.subY);
        b.addChild(t, 3);
        popIn(t, tEnd, 0.24);
        var yes = TF.button(b, 'red', 'CONFIRM', E.btnW, function () { p.close(); if (onYes) onYes(); });
        yes.setPosition(-E.btnX, E.btnY);
        popIn(yes, tEnd + 0.1, 0.26);
        var nb = TF.button(b, 'wood', 'CANCEL', E.btnW, function () { p.close(); no(); });
        nb.setPosition(E.btnX, E.btnY);
        popIn(nb, tEnd + 0.18, 0.26);
        p.node._onBack = function () { p.close(); no(); };
        return p.node;
    };

    /**
     * MENU trong ban (mockup tgv_e1 / tgv_e2): bang nhung do vien go narra tha xuong duoi nut menu, bon dong icon vang -
     * SHOP / SOUND (cong tac BAT-TAT tai cho, bang van mo) / GAME RULES / LEAVE GAME (do). Ban test them dong CHEAT o
     * duoi bang. Cham ngoai bang = dong. Chep logic TonkHarlemTable._tgMenu.
     */
    M._tgMenu = function () {
        var self = this;
        if (!fileOk('tf_ui_menu4')) return TgKit.table._tgMenu.call(this);
        var root = new cc.Node();
        this.addChild(root, CardTable.Z_POPUP);
        // man toi nhe sau bang (mockup tgv_e1: ban toi con ~60 %)
        var veil = new cc.LayerColor(cc.color(0, 0, 0, 255), this.W, this.H);
        veil.setOpacity(0);
        root.addChild(veil, 0);
        veil.runAction(cc.fadeTo(0.15, G.menuDim));
        var a = TonkUi.IMG.tf_ui_menu4;
        var k = G.menuW / (a.w * PX);
        var pw = a.w * PX * k, ph = a.h * PX * k;
        var cx = G.menuX, top = G.menuTop;           // mep tren bang ngay duoi nut MENU (mockup)
        var panel = new cc.Node();
        panel.setPosition(cx, top);
        panel.setCascadeOpacityEnabled(true);
        root.addChild(panel, 1);
        var bg = TF.img('tf_ui_menu4');
        bg.setScale(bg.getScale() * k);
        bg.setPosition(0, -ph / 2);
        panel.addChild(bg, 0);
        var hasSnd = (typeof CardSnd !== 'undefined');
        var sw = null;
        var rows = [
            { label: 'SHOP', y: G.menuRowY[0], cb: function () { self._tgStore(); } },
            { label: 'SOUND', y: G.menuRowY[1], stay: true, sound: true, cb: function () {
                if (!hasSnd) return;
                var on = !(CardSnd.isOn('sfx') || CardSnd.isOn('music'));
                CardSnd.setOn('sfx', on);
                CardSnd.setOn('music', on);
                if (on) { CardSnd.play('click'); TF.music('table'); }
                if (sw) { sw.on.setVisible(on); sw.off.setVisible(!on); }
            } },
            { label: 'GAME RULES', y: G.menuRowY[2], cb: function () { self._tgRules(); } },
            { label: 'LEAVE GAME', y: G.menuRowY[3], col: cc.color(255, 112, 104), cb: function () { self.askLeave(); } }
        ];
        if (TgKit.cheatOn()) rows.push({ label: 'CHEAT', y: top - ph - 20, cheat: true, cb: function () { self._tgCheat(); } });
        var rects = [], i;
        for (i = 0; i < rows.length; i++) {
            var r = rows[i], ry = r.y;
            if (r.cheat) {
                var cb = TF.button(root, 'char', 'CHEAT', 120, null, { size: 16, h: 34 });
                cb.setPosition(cx, ry);
                rects.push(cc.rect(cx - 60, ry - 17, 120, 34));
                continue;
            }
            var lb = TF.text(r.label, r.sound ? G.menuSndSize : G.menuSize,
                             { color: r.col || WHITE, ax: 0, shadowColor: cc.color(40, 6, 8), shDY: 2 });
            lb.setPosition((r.sound ? G.menuSndLX : G.menuLX) - cx, ry - top);
            panel.addChild(lb, 2);
            if (r.sound) {
                // cong tac bat / tat (Codex tgv_sw): bat = ray xanh nut vang ben phai, tat = ray toi nut ben trai
                var son = hasSnd && (CardSnd.isOn('sfx') || CardSnd.isOn('music'));
                sw = { on: TF.img('tf_ui_sw_on'), off: TF.img('tf_ui_sw_off') };
                var swk = G.menuSwW / (TonkUi.IMG.tf_ui_sw_on.w * PX);
                sw.on.setScale(sw.on.getScale() * swk);
                sw.off.setScale(sw.off.getScale() * swk);
                sw.on.setPosition(G.menuSwX - cx, ry - top);
                sw.off.setPosition(G.menuSwX - cx, ry - top);
                sw.on.setVisible(son);
                sw.off.setVisible(!son);
                panel.addChild(sw.on, 2);
                panel.addChild(sw.off, 2);
            }
            rects.push(cc.rect(cx - pw / 2 + 8, ry - 22, pw - 16, 44));
        }
        panel.setScale(0.3);
        panel.runAction(cc.scaleTo(0.18, 1).easing(cc.easeBackOut()));
        var ls = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () {
                if (TonkUi.gone(root)) { TongitsFiesta.unlisten(ls); return false; }
                return true;
            },
            onTouchEnded: function (touch) {
                var q = self.convertToNodeSpace(touch.getLocation());
                for (var kk = 0; kk < rects.length; kk++) {
                    if (!cc.rectContainsPoint(rects[kk], q)) continue;
                    if (rows[kk].stay) { rows[kk].cb(); return; }      // SOUND: bat / tat tai cho, bang van mo
                    TongitsFiesta.unlisten(ls);
                    root.removeFromParent(true);
                    rows[kk].cb();
                    return;
                }
                TongitsFiesta.unlisten(ls);
                root.removeFromParent(true);
            }
        });
        cc.eventManager.addListener(ls, -60);
        root._onBack = function () { TongitsFiesta.unlisten(ls); root.removeFromParent(true); };
        return root;
    };
    // menu 4 dong (mockup tgv_e1): bang rong 194 diem, mep tren 448,5; tam dong SHOP / SOUND / GAME RULES / LEAVE GAME;
    // chu trai x 79,3; cong tac tam x 164 rong 58.
    // hop TRY AN EASIER TABLE? (mockup tgf_confirm) / OUT OF COINS (tgf_broke): khung, tam (so voi giua man), chu, nut
    G.easy = { w: 454.3, h: 228.5, cy: -17.7, titleDY: 2.9, titleS: 22.6, starK: 0.9, starDX: 52, starY: 33.3,
               subS: 18.8, subY: -4.3, btnW: 163, btnX: 91.2, btnY: -53.5, t0: 0.22, dt: 0.17 };
    G.broke = { w: 454.3, h: 280.6, cy: 2.6, titleDY: 0, titleS: 29.3, caseY: 30.4, t1S: 21.4, t1Y: -32.1,
                t2S: 15.4, t2Y: -57.6, btnW: 187, btnS: 23.8, btnY: -98.1, glowK: 1.75, bob: 4 };
    G.menuW = 205.0; G.menuX = 107.5; G.menuTop = 450.0; G.menuDim = 100;
    G.menuRowY = [400.9, 350.9, 303.6, 255.9]; G.menuLX = 79.5; G.menuSize = 17;
    G.menuSndLX = 72.7; G.menuSndSize = 14; G.menuSwX = 164.7; G.menuSwW = 63.5;

    /** Cua hang / luat Fiesta (TongitsFiestaShop.js / TongitsFiestaLobby.js); chua co thi ban chung. */
    M._tgStore = function () {
        var self = this;
        if (TF.openShop) {
            return TF.openShop(this, { onChange: function () { self.refreshCoins(); self._refreshSkin(); },
                                       onClose: function () { self.refreshCoins(); } });
        }
        return TgKit.table._tgStore.call(this);
    };

    M._tgRules = function () {
        if (TF.openRules) return TF.openRules(this);
        return TgKit.table._tgRules.call(this);
    };

    /**
     * Pha san (mockup tgf_broke): OUT OF COINS - ruong go rong, dong "You need N coins..." trang, dong goi y vang
     * (TgKit.brokeLine), nut LOBBY go. Logic nhu TgKit.table._tgBroke.
     */
    M._tgBroke = function (need) {
        if (CardProfile.coins() >= (need | 0)) return false;
        if (!fileOk('tf_ui_case')) return TgKit.table._tgBroke.call(this, need);
        var self = this, K = G.broke;
        if (this._brokeOpen) return true;
        this._brokeOpen = true;
        CardProfile.flush();
        var p = TF.popup(this, K.w, K.h, { title: 'OUT OF COINS', cy: this.H / 2 + K.cy, titleDY: K.titleDY, titleSize: K.titleS });
        var b = p.box, maxW = K.w - 50;
        // luat 19: ruong BAT RA roi NHUN mai, quang vang tho sau ruong, sao lap lanh quanh ruong; hai dong chu va nut
        // LOBBY bat ra lan luot
        var glw = TF.fx.additive(TF.img('tf_fx_orb'));
        glw.setColor(cc.color(255, 196, 88));
        glw.setScale(glw.getScale() * K.glowK);
        glw.setPosition(0, K.caseY - 2);
        glw.setOpacity(0);
        b.addChild(glw, 1);
        glw.runAction(cc.sequence(cc.delayTime(0.2), cc.fadeTo(0.3, 255), cc.callFunc(function () {
            glw.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.9, 170).easing(cc.easeSineInOut()),
                                                       cc.fadeTo(0.9, 255).easing(cc.easeSineInOut()))));
        })));
        var chest = TF.put(b, 'tf_ui_case', 0, K.caseY, 2);
        popIn(chest, 0.15, 0.34);
        chest.runAction(cc.sequence(cc.delayTime(0.55), cc.callFunc(function () {
            chest.runAction(cc.repeatForever(cc.sequence(cc.moveBy(0.85, 0, K.bob).easing(cc.easeSineInOut()),
                                                         cc.moveBy(0.85, 0, -K.bob).easing(cc.easeSineInOut()))));
        })));
        TF.fx.twinkle(b, 0, K.caseY + 4, 150, 80, 3, 0.28, 0, 0.5, 0.5);
        var t1 = TF.text('You need ' + need + ' coins to keep playing.', K.t1S, { bold: true, color: WHITE, shadowColor: TF.SH_POP });
        if (t1.getContentSize().width > maxW) t1.setScale(maxW / t1.getContentSize().width);
        t1.setPosition(0, K.t1Y);
        b.addChild(t1, 3);
        popIn(t1, 0.4, 0.24);
        var t2 = TF.text(TgKit.brokeLine(), K.t2S, { bold: true, color: GOLD, shadowColor: TF.SH_POP });
        if (t2.getContentSize().width > maxW) t2.setScale(maxW / t2.getContentSize().width);
        t2.setPosition(0, K.t2Y);
        b.addChild(t2, 3);
        popIn(t2, 0.52, 0.24);
        var go = function () {
            p.close();
            self._brokeOpen = false;
            if (self.scene && self.scene.backToLobby) self.scene.backToLobby();
        };
        var lb = TF.button(b, 'wood', 'LOBBY', K.btnW, go, { size: K.btnS });
        lb.setPosition(0, K.btnY);
        popIn(lb, 0.66, 0.26);
        p.node._onBack = go;
        return true;
    };

    /* == ghep tran gia (mockup tgf_finding) =================================== */

    /**
     * Nhu TgKit.table._tgMatchmake (cung thu tu: don ban -> an day nut -> tung ghe quay avatar -> du nguoi nghi
     * MM_START_WAIT -> START) nhung theo mockup: ghe dang tim co vanh vang ruc + bang ten "FINDING..." (bang + vien
     * coin van hien), MOT dong chu to "FINDING PLAYERS..." giua ban va bo bai up nho o giua.
     */
    M._tgMatchmake = function (seats, cb) {
        var self = this;
        seats = seats || [];
        var pend = seats.length;
        if (this._tgWipeBoard) this._tgWipeBoard();
        if (this._tgHandLive) this._tgHandLive(false);
        var start = function () {
            self._tgStartTitle(function () {
                self._tgJustStarted = true;
                self.scheduleOnce(function () { self._tgJustStarted = false; }, 1.0);
                if (cb) cb();
            });
        };
        if (!pend) { start(); return; }
        var hx = (this.W - 889) / 2;
        // chu giua ban + bo bai nho
        var cen = new cc.Node();
        this.addChild(cen, 46);
        // neo TRAI (dau cham chay khong lam chu xe dich): do be ngang ca chuoi co ba cham roi dat mep trai
        var big = TF.text('FINDING PLAYERS...', G.findSize, { color: cc.color(255, 228, 160), ax: 0,
                                                              shadowColor: cc.color(60, 10, 8), shDY: 3 });
        cen.addChild(big, 2);
        var bw = big.getContentSize().width;
        big.setPosition(G.find[0] + hx - bw / 2, G.find[1]);
        var dots = 0;
        big.runAction(cc.repeatForever(cc.sequence(cc.callFunc(function () {
            dots = (dots + 1) % 4;
            big.setString('FINDING PLAYERS' + ['', '.', '..', '...'][dots]);
        }), cc.delayTime(0.3))));
        // bo bai up nho giua ban (la that - theo lung dang chon), 5 la chong lech 1 diem
        for (var d = 0; d < 5; d++) {
            var dc = new CardSprite(-1, false);
            cen.addChild(dc, d);
            dc.setScale(G.findS);
            dc.setPosition(G.findDeck[0] + hx, G.findDeck[1] - (4 - d) * 1.0);
        }
        var done = function () {
            if (--pend !== 0) return;
            cen.stopAllActions();
            if (cen.getParent()) cen.removeFromParent(true);
            self.scheduleOnce(function () {
                if (!self.getParent()) return;
                start();
            }, TgKit.MM_START_WAIT);
        };
        for (var q = 0; q < seats.length; q++) {
            (function (i) {
                var sv = self._seat ? self._seat[i] : null;
                if (!sv) { done(); return; }
                var finalKey = (self.avKeys && self.avKeys[i]) || sv.avKey;
                var finalName = (self.names && self.names[i]) || '';
                var dur = TgKit.MM_MIN + Math.random() * (TgKit.MM_MAX - TgKit.MM_MIN);
                var t = 0;
                sv.setName('FINDING...');
                var ring = null;
                if (fileOk('tf_tb_findring')) {
                    ring = TF.img('tf_tb_findring');
                    ring.setPosition(sv.ax, sv.ay);
                    self.addChild(ring, 47);
                    var r0 = ring.getScale();
                    ring.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.5, r0 * 1.04), cc.scaleTo(0.5, r0))));
                }
                var holder = new cc.Node();
                self.addChild(holder);
                var tick = function () {
                    if (!holder.getParent()) return;
                    t += 0.05;
                    if (t >= dur) {
                        sv.setAvatar(finalKey);
                        sv.setName(finalName);
                        holder.removeFromParent(true);
                        if (ring) { ring.stopAllActions(); ring.removeFromParent(true); }
                        self._tgFoundFx(sv);
                        self._emoBot(i, 'hello', 0.6);
                        done();
                        return;
                    }
                    sv.setAvatar(TgKit.randomAvKey(self.avPool));
                    holder.runAction(cc.sequence(cc.delayTime(0.05), cc.callFunc(tick)));
                };
                holder.runAction(cc.sequence(cc.delayTime(0.05), cc.callFunc(tick)));
            })(seats[q]);
        }
    };

    TF.G = G;
    TF.tfSeat = tfSeat;
    TF.comma = comma;
})();
