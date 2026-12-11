/**
 * Poker - PokerFinalTable.js - ban choi CHAMPIONSHIP FINAL TABLE (mockup pk_table / pk_botturn / pk_check_f / pk_raise /
 * pk_peek / pk_sweep / pk_blinds / pk_deal / pk_menu / pk_leave, anh duyet 04/11/2026).
 *
 * `PokerFinal.table` = bang ham GHI DE len PokerTable (xem dau PokerTable.js): ham cung ten cua PokerTable giu lai duoi
 * ten `_pt<ten>` (vd `_pt_apply`) de goi ve ban goc khi chi them mot buoc; ham chi co o TgKit thi goi
 * `TgKit.table.<ten>.call(this)`. Luat / bot / tien KHONG doi - chi hinh, bo cuc, tieng:
 *   - DEALER (NPC song, PokerFinalNpc.js) giua tren sau khay chip; POT duoi co, 5 o la chung giua, dong luot duoi la;
 *   - bot: REX tren-trai, NAOMI tren-phai, LEO trai (ghe phai bo trong); minh giua duoi, 2 la TO ben phai avatar + bang
 *     ten bo (THREE ACES);
 *   - cot phai: PEEK + bang RAISE (thanh keo DOC + ALL IN / POT / 1/2 POT / MIN); FOLD / CALL / RAISE goc phai duoi;
 *     bang HAND / BLINDS / ROUND goc trai duoi; MENU goc trai tren; vi goc phai tren;
 *   - mau trang thai luat 17 (PokerFinal.COL): nut = the ghe = chu = hang bang ket.
 *
 * Toa do = diem thiet ke do THANG tren mockup (ban cat 1536x864 / 1,728), man 889x500. Man rong hon (20:9): HUD theo
 * neo ngang (trai 0 / giua 0,5 / phai 1); ghe + tien cuoc tren ban theo DUNG cach nen ban gian (PokerFinal.tableBg: hai
 * dau giu nguyen, dai giua gian deu) - ham `SX`.
 * Viet ES5 (SpiderMonkey cua JSB).
 */
(function () {

    var PF = PokerFinal, PX = PF.PX, COL = PF.COL;

    PF.add({
        // HUD (cut/cut_kit.py tu tam tach Codex ip_hud / ip_seats / ip_btns / ip_tags, to pk_chips)
        pkf_tb_menu: { f: 'tb/menu.webp', w: 79, h: 79, m: [6, 6, 6, 7] },
        pkf_tb_wallet: { f: 'tb/wallet.webp', w: 355, h: 73, m: [5, 5, 5, 6] },
        // 05/11 vong sua thu may: Codex ve lai TO (r0511/kit k_hud / k_seat / k_tags / k_raise / k_bubble / k_winner), khop dung
        // hop chat cua manh cu -> `s` = 1 / he so phong (anh luu lon hon x1,8 cho net khi phong ghe bot / nut raise)
        pkf_tb_info: { f: 'tb/info.webp', w: 412, h: 234, s: 0.625, m: [5, 5, 5, 5] },
        pkf_tb_pot: { f: 'tb/pot_plate.webp', w: 492, h: 114, s: 0.5, ins: [80, 0, 80, 0], m: [6, 6, 6, 6] },
        // bien HAND n OF m giua ban (muc 12): kinh den vien vang 2 dau bich, gian ngang giua 2 dau
        pkf_tb_handban: { f: 'tb/hand_ban.webp', w: 663, h: 139, s: 0.935, ins: [118, 0, 118, 0], m: [7, 7, 7, 7] },
        pkf_tb_hand: { f: 'tb/hand_plate.webp', w: 205, h: 60, ins: [36, 0, 36, 0], m: [5, 5, 5, 7] },
        pkf_tb_slot: { f: 'tb/slot.webp', w: 105, h: 134, m: [5, 4, 7, 6] },
        pkf_tb_dbtn: { f: 'tb/dbtn_m.webp', w: 56, h: 55 },
        pkf_tb_emoji: { f: 'tb/emoji.webp', w: 96, h: 96 },
        pkf_tb_seat_bot: { f: 'tb/seat_bot.webp', w: 296, h: 370, s: 0.5 },
        pkf_tb_seat_me: { f: 'tb/seat_me.webp', w: 158, h: 205 },
        // nut ban (ip_btns): sang / tat; cot raise; PEEK (mat + huy hieu video ve san)
        pkf_tb_b_fold: { f: 'tb/b_fold.webp', w: 164, h: 92, ins: [44, 0, 44, 0], m: [5, 6, 6, 6] },
        pkf_tb_b_check: { f: 'tb/b_check.webp', w: 162, h: 114, ins: [46, 0, 46, 0], m: [7, 16, 6, 19] },
        pkf_tb_b_call: { f: 'tb/b_call.webp', w: 182, h: 127, ins: [52, 0, 52, 0], m: [9, 26, 8, 21] },
        pkf_tb_b_bet: { f: 'tb/b_bet.webp', w: 151, h: 112, ins: [45, 0, 44, 0], m: [7, 16, 5, 17] },
        pkf_tb_b_raise: { f: 'tb/b_raise.webp', w: 159, h: 96, ins: [44, 0, 44, 0], m: [4, 8, 4, 8] },
        pkf_tb_b_fold_off: { f: 'tb/b_fold_off.webp', w: 174, h: 89, ins: [44, 0, 44, 0], m: [4, 4, 5, 5] },
        pkf_tb_b_check_off: { f: 'tb/b_check_off.webp', w: 171, h: 89, ins: [45, 0, 45, 0], m: [6, 4, 5, 5] },
        pkf_tb_b_call_off: { f: 'tb/b_call_off.webp', w: 199, h: 106, ins: [46, 0, 46, 0], m: [6, 22, 5, 5] },
        pkf_tb_b_bet_off: { f: 'tb/b_bet_off.webp', w: 160, h: 89, ins: [44, 0, 44, 0], m: [5, 4, 5, 5] },
        pkf_tb_b_raise_off: { f: 'tb/b_raise_off.webp', w: 170, h: 110, ins: [44, 0, 44, 0], m: [5, 4, 4, 26] },
        // nut muc cot raise (Codex ip_presets tu pk_table: chu nhat bo tron, khong phai vien thuoc cua to pk_btns)
        pkf_tb_b_allin: { f: 'tb/b_allin.webp', w: 308, h: 138, s: 0.5, ins: [60, 0, 60, 0], m: [7, 6, 6, 6] },
        pkf_tb_b_preset: { f: 'tb/b_preset.webp', w: 303, h: 134, s: 0.5, ins: [60, 0, 60, 0], m: [6, 6, 6, 6] },
        // PEEK tren ban (Codex ip_peekbtn tu pk_table): nut xanh + mat vang, chu dat len; icon video do rieng (ip_peekad)
        pkf_tb_b_peek: { f: 'tb/b_peek.webp', w: 187, h: 72, m: [5, 6, 5, 5] },
        pkf_tb_peek_ad: { f: 'tb/peek_ad.webp', w: 39, h: 31 },
        // the trang thai tren ghe (ip_tags): pill trong, chu dat len; vien tien +/-; bong bong "..."; D; WINNER
        pkf_tb_t_blind: { f: 'tb/t_blind.webp', w: 170, h: 80, s: 0.5, ins: [40, 0, 40, 0], m: [6, 6, 6, 6] },
        pkf_tb_t_check: { f: 'tb/t_check.webp', w: 170, h: 80, s: 0.5, ins: [40, 0, 40, 0], m: [6, 6, 6, 6] },
        pkf_tb_t_call: { f: 'tb/t_call.webp', w: 170, h: 80, s: 0.5, ins: [40, 0, 40, 0], m: [6, 6, 6, 6] },
        pkf_tb_t_raise: { f: 'tb/t_raise.webp', w: 170, h: 80, s: 0.5, ins: [40, 0, 40, 0], m: [6, 6, 6, 6] },
        pkf_tb_t_allin: { f: 'tb/t_allin.webp', w: 169, h: 80, s: 0.5, ins: [40, 0, 40, 0], m: [6, 6, 6, 6] },
        pkf_tb_t_fold: { f: 'tb/t_fold.webp', w: 172, h: 80, s: 0.5, ins: [40, 0, 40, 0], m: [6, 6, 6, 6] },
        pkf_tb_t_dark: { f: 'tb/pill_dark.webp', w: 176, h: 82, s: 0.5, ins: [40, 0, 40, 0], m: [6, 6, 6, 6] },
        pkf_tb_t_dark_l: { f: 'tb/pill_dark_l.webp', w: 223, h: 102, s: 0.5, ins: [52, 0, 52, 0], m: [6, 6, 6, 6] },
        pkf_tb_coin_win: { f: 'tb/coin_win.webp', w: 174, h: 80, s: 0.5, ins: [80, 0, 40, 0], m: [6, 6, 6, 6] },
        pkf_tb_coin_lose: { f: 'tb/coin_lose.webp', w: 175, h: 80, s: 0.5, ins: [80, 0, 40, 0], m: [6, 6, 6, 6] },
        // bong bong chat / suy nghi (muc 10): 3 cham + RONG (dat emoji vao long)
        pkf_tb_bubble: { f: 'tb/bubble.webp', w: 245, h: 205, s: 0.4 },
        pkf_tb_bubble_e: { f: 'tb/bubble_e.webp', w: 245, h: 205, s: 0.4 },
        pkf_tb_dot_d: { f: 'tb/dbtn.webp', w: 54, h: 53 },
        pkf_tb_winner: { f: 'tb/winner.webp', w: 291, h: 148, s: 0.5 },
        // chip (to pk_chips): dong xu bay cuoc, chong cuoc truoc ghe, dong chip POT, dong lon (an pot)
        pkf_tb_chip_g: { f: 'tb/chip_g.webp', w: 53, h: 53 },
        pkf_tb_chip_k: { f: 'tb/chip_k.webp', w: 53, h: 53 },
        // 05/11 cat lai TO tu to pk_chips goc (chong chip tren ni to hon + icon POT; dong chip POT to hon): `s` = px x1,8
        pkf_tb_stack: { f: 'tb/chip_stack.webp', w: 102, h: 102, s: 49 / 102 },
        pkf_tb_pile: { f: 'tb/pot_pile.webp', w: 222, h: 131, s: 120 / 222 },
        pkf_tb_pile_big: { f: 'tb/pile_big.webp', w: 301, h: 132 },
        // vong dem nguoc (Codex k2_timer): duong giua r 43 du o PX, cung tam anh 200 x 200
        // 06/11 (anh, luat chung game bai: vong luon XANH LA chuyen dan ve DO): 1 vong TRANG trung tinh (Codex tmwhite, cung
        // hinh hoc tm_cyan cu: duong giua r 77 px) nhuom lien tuc bang setColor - thay 3 vong cyan / ho phach / do
        pkf_tm_white: { f: 'tb/tm_white.webp', w: 200, h: 200 },
        // thanh keo raise (Codex k2_slider): bang trong + ranh + ruot cam + num tron
        pkf_tb_rpanel: { f: 'tb/rpanel.webp', w: 412, h: 986, s: 0.5, ins: [88, 88, 88, 88], m: [7, 6, 7, 6] },
        pkf_tb_sl_track: { f: 'tb/sl_track.webp', w: 62, h: 468, s: 0.5, ins: [0, 36, 0, 36], m: [6, 6, 6, 6] },
        pkf_tb_sl_fill: { f: 'tb/sl_fill.webp', w: 62, h: 458, s: 0.5, ins: [0, 36, 0, 36], m: [6, 6, 6, 6] },
        pkf_tb_sl_knob: { f: 'tb/sl_knob.webp', w: 92, h: 92, s: 0.5 },
        // MENU tha 4 dong (Codex ip_menu: bang + 4 icon + vach + cong tac ON ve san); cong tac cat rieng de lat OFF
        pkf_mn_panel: { f: 'ui/menu_panel.webp', w: 438, h: 440 },
        pkf_mn_sw_on: { f: 'ui/sw_on.webp', w: 110, h: 60 },
        // PEEK (Codex ip_peek): khung neon xanh (mat kinh) om 2 la + the PEEK; nut PEEK da dung (xam + dau tich);
        // bang "PEEKING AT REX" (kinh den vien vang, dung cho moi thong bao ngan)
        pkf_pk_frame: { f: 'tb/peek_frame.webp', w: 251, h: 184 },
        pkf_pk_used: { f: 'tb/peek_used.webp', w: 191, h: 73, m: [7, 6, 8, 12] },
        pkf_tb_peek_plate: { f: 'tb/peek_plate.webp', w: 394, h: 63, ins: [40, 0, 40, 0], m: [7, 6, 10, 10] },
        // popup ban (Codex ip_easier / ip_broke): dong ho toc do + the EASY trong; va li rong
        pkf_ui_gauge: { f: 'ui/gauge.webp', w: 361, h: 256 },
        pkf_ui_case: { f: 'ui/case.webp', w: 448, h: 260 }
    });

    var WHITE = cc.color(255, 255, 255);
    var SH = cc.color(0, 10, 4);                 // bong chu tren ni xanh / kinh den
    var GOLD = COL.win;
    var DARK_TXT = cc.color(26, 30, 38);         // chu toi tren nen bac (CHECK)
    var PRESET_TXT = cc.color(74, 34, 0);        // chu nau tren nut cam (POT / 1/2 POT / MIN - mockup pk_btns)
    var TAG_ROT = 7741;

    function has(k) { var a = TonkUi.IMG[k] || PF.IMG[k]; return !!(a && PF.hasFile(a.f)); }
    function snd(name, i) { PF.snd(name, i); }
    function T(s, size, o) { return PF.text(s, size, o); }

    /**
     * 05/11 (anh: "them so vao giua avatar khi dem nguoc" - luat chung moi game bai): cum SO GIAY con lai dat o TAM
     * avatar `d` du. Lop toi = qua cau sang fx/orb (anh Codex co san, tron, mo mep) nhuom DEN, rong G.num.discK x d (mep mo
     * nam trong long vong vang); so = Inter Black (font so cua theme: xu ghe, POT) co G.num.size x d, bong toi. Tao MOT
     * lan luc dung ghe (khong DrawNode, khong ve lai moi khung). Hop dong TgKit: setString (chi goi khi giay doi) /
     * setColor / setVisible. `_lbNum` / `_disc` cho `_clockDraw` + harness.
     */
    function clockNum(d) {
        var n = new cc.Node();
        var disc = PF.img('pkf_fx_orb');
        disc.setColor(cc.color(0, 0, 0));
        disc.setOpacity(G.num.discOp);
        disc.setScale(d * G.num.discK / TonkUi.IMG.pkf_fx_orb.w);
        n.addChild(disc, 0);
        var lb = T('', Math.round(d * G.num.size), { black: true, color: WHITE, shadowColor: cc.color(0, 0, 0), shDY: 1.5 });
        lb.setPosition(0, 1);
        n.addChild(lb, 1);
        n._disc = disc;
        n._lbNum = lb;
        n.setString = function (s) { lb.setString(s); };
        n.setColor = function (c) { lb.setColor(c); };
        return n;
    }
    /** Mau so = mau vong nang sang G.num.lift ve trang (do / ho phach dam doc ro tren lop toi), cung sac. */
    // 09/11 (phien chinh: crash Spades = rac JS MOI KHUNG tren SpiderMonkey arm64): _clockDraw chay MOI KHUNG -> ringCol / numCol
    // ghi vao object DUNG SAN (setColor JSB chep gia tri nen dung lai duoc), khong cc.color moi moi khung. Khong sua RINGC[i];
    // ai can GIU mau qua khung sau thi tu chep.
    var RC_OUT = cc.color(255, 255, 255), NC_OUT = cc.color(255, 255, 255), BLACK = cc.color(0, 0, 0);
    function numCol(col) {
        var k = G.num.lift;
        NC_OUT.r = Math.round(col.r + (255 - col.r) * k);
        NC_OUT.g = Math.round(col.g + (255 - col.g) * k);
        NC_OUT.b = Math.round(col.b + (255 - col.b) * k);
        NC_OUT.a = 255;
        return NC_OUT;
    }
    /** 06/11 luat chung: mau vong dem theo phan thoi gian con lai f (1 -> 0): xanh la -> vang (f = 0,5) -> do, noi suy lien tuc. */
    var RINGC = [cc.color(76, 214, 106), cc.color(255, 204, 38), cc.color(255, 64, 56)];
    // 09/11 (anh, luat chung: "giu mau xanh den hon nua thoi gian roi moi bat dau doi mau"): f >= RING_HOLD xanh tron,
    // RING_HOLD -> RING_MID xanh -> vang, RING_MID -> 0 vang -> do.
    var RING_HOLD = 0.45, RING_MID = 0.2;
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

    /** Nen ban gian dai giua tren man rong: x tren man 889 -> x that, cung cach PokerFinal.tableBg gian anh nen. */
    var CAP = 430 * 500 / 900;                   // BG_CAP px nen -> du (238,9)
    function SX(x, W) {
        var w = W || 889;
        if (w <= 889 || x <= CAP) return x;
        if (x >= 889 - CAP) return x + (w - 889);
        return CAP + (x - CAP) * (w - 2 * CAP) / (889 - 2 * CAP);
    }

    /**
     * Hinh hoc (du, man 889x500) - do tren mockup pk_table (cut/gbox.py, align_iso.py tren ip_hud / ip_seats, v/zoom.py).
     */
    var G = {
        menu: [29.5, 474.5],
        wallet: [785.0, 476.3], walletNum: [33.0, 0.6, 15.5],
        // 05/11 (anh: "bang thong tin goc duoi trai chua dep, text dai (SHOWDOWN) tran cham vien"): khung Codex moi 3 o
        // (long trong +-65,6 du, vach 2 o giua); chu theo long o: nhan tu -57,5, so tu -6 rong toi da 59,5 -> cach vien >= 6 du
        info: [79.0, 75.2], infoK: -57.5, infoV: -6.0, infoY: [22.6, -0.2, -22.4], infoSize: 10.8, infoFit: 59.5,
        // 05/11 (anh: "keo huong dan va 5 la tren ban xuong thap nhuong dien tich cho POT, text trong slot pot kem icon
        // tien phia sau"): logo tren ni dap chim (bg_*.webp + tem bgc_*; FINAL / VIP Codex ve lai 05/11 tu vang -> cung mau
        // ni) -> 5 la chung + dong luot ha xuong de len logo; POT to
        // hon (bang Codex k_hud, chu 20, chong chip sau so), dong chip POT to hon.
        pot: [444.5, 329.0], potSize: 20, potH: 30.5, potIcon: 21, potPad: 22, pile: [445.6, 291.5], pileK: 1.2,
        slots: { x: [314.5, 379.5, 444.5, 509.5, 574.5], y: 225.0 },     // 06/11: tam = tam man (= tem huy hieu nen), buoc 65 > vien o 60,1
        midS: 0.69,
        line: [444.5, 171.5], lineSize: 16, lineW: 470,
        peek: [826.0, 352.0], peekW: 106, peekH: 34.2, peekUsedDY: -1.4, peekAd: [35.0, 0.3],
        // PEEK lo bai bot (pk_peek): khung mat kinh lech ra ngoai ghe, 2 la thang hang to 0,55
        peekF: { S: 0.55, cdx: 21.6, cdy: -6.5, pos: { rex: [-110, 3.2], naomi: [110, 3.2], leo: [6, 104] } },
        toast: [444.5, 168.3], toastW: 209.4, toastH: 26.1, toastSize: 14.5,
        // 05/11 (anh: "Khu Raise cung lam to ra de nguoi choi de keo, de chon"): bang cao 254 / rong 116 (cu 164 x 102),
        // thanh keo dai 196 (cu 115), num 30 (cu 19), 4 nut muc 66 x 38 (cu 56 x 27), vung cham moi nut >= 46 du.
        rpanel: [826.0, 203.0],
        preset: { x: 846.0, y: [292.0, 240.0, 188.0, 136.0], w: 66.0, h: 38.0, hit: 46, size: 15,
                  xArm: 846.0, yArm: [271.0, 223.0, 175.0, 127.0], wArm: 66.0, allinXArm: 846.0, allinWArm: 66.0,
                  head: [826.0, 309.0], headW: 104.0, headH: 22.0, headSize: 13.5 },
        // thanh keo moc HET 2 dau: y0 / y1 = tam 2 dau tron cua ranh (bot + w/2, top - w/2); the so canh num dat ben TRAI
        // (ben phai la cot nut muc to - khong de chu MIN / 1/2 POT)
        slider: { x: 792.0, y0: 93.5, y1: 304.5, bot: 87.0, top: 311.0, w: 13.0, knob: 30.0,
                  xArm: 792.0, y1Arm: 285.5, topArm: 292.0, badge: [-28.0, 0.0], badgeW: 32.0, badgeH: 19.0, hitW: 24 },
        rpanelW: 116.0, rpanelH: 254.0, rpanelArm: [826.0, 203.0, 116.0, 254.0],
        btn: { y: 37.6, x: [608.8, 710.1, 811.3], w: 93.75, h: 44, size: 19 },
        hand: [553.5, 75.8], handSize: 14.2, handPad: 16,
        cards: { a: [425.3, 72.6, -8], b: [463.5, 71.4, 7], S: 0.85 },
        // 05/11 (anh: "Button emoji cho sang ben trai va to ra cho do bi de vao bai va de bam hon"): nut 42 du (cu 28)
        // TRAI-duoi vong avatar minh - cach vong dem (clockR 43) 5 du, cach nut D (tam 281,107 r 15,5) 7 du, khong cham la
        dMe: [281.2, 107.3], emoji: [266.0, 64.0], emojiD: 42,
        winnerMe: [436.9, 34.1], winnerMeK: 1.55,
        payMeWin: [565.1, 38.8], payMeWinH: 28.9, payMeWinSize: 20,     // pk_winpot: "+245" duoi bang ten bo
        payMe: [-65.4, 1.9],
        reveal: 0.44, backS: 0.31,
        // 05/11 (anh: "Tien dat tren ban cua nguoi choi cung cho to ra them 1 chut (tien va so di kem tranh de vao
        // object khac)"): chong chip 34 du (cu 27), so 16 (cu 13); so dat ben PHAI chong, ghe NAOMI ben TRAI (khong de
        // the NAOMI). Cho dat do lai theo ghe to + 5 la ha xuong (dong luot 171,5).
        betChip: 34, betSize: 16, betGap: 4,
        // 09/11 (anh: "vong quay chua ghep chuan voi avatar: phia tren de, phia duoi thua ... check cac game khac"): khung ghe
        // (seat_me / seat_bot: vong vang + bang ten + vi xu) co vong vang THAP hon tam avatar / vong dem / vanh den luot -> vong
        // dem (nam ngay ngoai vong vang) tren lo khe, hai ben de vang. spFO = lech them (du THAT, khong nhan BOT_K) cho khung ghe
        // + chu ten + chu xu tren khung, chon bang harness (poker-reskin-art/fit0911, optshift.py): khe mep trong vong dem - mep
        // ngoai vong vang DEU nhat tren 230 do phia tren (bot: lech chuan 0,51 -> 0,21 du; minh 0,53 -> 0,43 - anh hoi det).
        spFO: { me: [0.01, 0.66], bot: [0.25, 0.99] },
        seat: {
            me: { ring: [333.9, 81.4], ax: 0.5, d: 70, sp: 'pkf_tb_seat_me', spW: 87.8, spDY: -14.0, nameDY: -37.4,
                  chipDY: -56.0, chipDX: 11.6, nameSize: 12.2, clockR: 43, tag: [437.5, 25.5], bet: [-21.9, 59.6] },
            leo: { ring: [122.2, 246.1], d: 60.5, sp: 'pkf_tb_seat_bot', spW: 82.2, spDY: -14.5, nameDY: -35.0,
                   chipDY: -53.7, chipDX: 10.7, nameSize: 11.2, clockR: 37, tagDY: -70.7, cards: [-55.6, -3.6],
                   bet: [77.8, -10.1], dot: [41, 22], pay: [65.3, -4.2], dir: 1 },
            rex: { ring: [263.6, 428.8], d: 60.5, sp: 'pkf_tb_seat_bot', spW: 82.2, spDY: -14.5, nameDY: -35.0,
                   chipDY: -53.7, chipDX: 10.7, nameSize: 11.2, clockR: 37, tagDY: -70.7, cards: [-56.4, -4.0],
                   bet: [54.4, -128.8], dot: [44, -16], pay: [70.9, 23.7], dir: 1 },
            naomi: { ring: [615.4, 428.9], d: 60.5, sp: 'pkf_tb_seat_bot', spW: 82.2, spDY: -14.5, nameDY: -35.0,
                     chipDY: -53.7, chipDX: 10.7, nameSize: 11.2, clockR: 37, tagDY: -70.7, cards: [56.4, -4.0],
                     bet: [-55.4, -128.9], dot: [-44, -16], pay: [60.6, 0.5], dir: -1, betL: true }
        },
        nameSize: 11.2, chipSize: 11.6, tagSize: 10.6, tagH: 17.9, tagMinW: 56,
        // 05/11 so giay giua avatar: co chu = size x duong kinh avatar; lop toi = fx/orb nhuom den rong discK x duong kinh,
        // opacity discOp; mau so = mau vong (cyan / ho phach / do) nang sang `lift` ve trang; giay cuoi: so loe trang + lop
        // toi ung do (discHot, discHotOp) roi ve trong `flash` giay
        num: { size: 0.40, discK: 0.86, discOp: 165, discHot: cc.color(128, 14, 14), discHotOp: 200, flash: 0.38, lift: 0.22 },
        bubble: [30, 30]
    };
    PF.G_TABLE = G;

    /**
     * 05/11 (anh: "Khu doi thu (avatar, ten, tien,..) cho to hon, hien tai nhin be qua"): CA CUM ghe bot (avatar + vong
     * + bang ten + xu + 2 la up + the + nut D + vi tien + WINNER + dong ho) phong BOT_K quanh tam vong avatar. Khung ghe
     * la anh Codex ve lai to (k_seat) - khong phong anh nho. `bet` (tien dat tren ni) dat RIENG o tren, khong nhan.
     * Do bang harness 889 / 1111: 1,3 la muc lon nhat khong de dealer / POT / la chung / cot phai / bang thong tin.
     */
    var BOT_K = 1.3;
    (function () {
        var NUM = ['d', 'spW', 'spDY', 'nameDY', 'chipDY', 'chipDX', 'nameSize', 'clockR', 'tagDY'];
        var ARR = ['cards', 'dot', 'pay'], side, i, j;
        for (side in G.seat) {
            var g = G.seat[side];
            g.k = (side === 'me') ? 1 : BOT_K;
            if (g.k === 1) continue;
            for (i = 0; i < NUM.length; i++) g[NUM[i]] = g[NUM[i]] * g.k;
            for (i = 0; i < ARR.length; i++) for (j = 0; j < 2; j++) g[ARR[i]][j] = g[ARR[i]][j] * g.k;
        }
        G.backS = 0.31 * BOT_K;
        G.reveal = 0.44 * 1.15;
    })();
    PF.BOT_K = BOT_K;

    /* ===================================================================== *
     * GHE
     * ===================================================================== */

    /** Mau / anh the trang thai theo chu (SMALL BLIND 2, CALL 5, RAISE TO 10, ... - ALL IN, FOLD, CHECK). */
    function tagKind(text) {
        var s = ('' + text).toUpperCase();
        if (/ALL IN/.test(s)) return 'allin';
        if (/BLIND/.test(s)) return 'blind';
        if (/^FOLD/.test(s)) return 'fold';
        if (/^CHECK/.test(s)) return 'check';
        if (/^CALL/.test(s)) return 'call';
        if (/^(RAISE|BET)/.test(s)) return 'raise';
        return 'dark';
    }
    PF.tagKind = tagKind;

    /**
     * Ghe FINAL TABLE - cung giao dien TgKit.seat ma PokerTable / TgKit dung: avatar, avKey, ax/ay/dir/me/on, place,
     * placeMe, show, setAvatar, setName, setChips, setCount, setInfo, showPts/hidePts/pts, namePlate/name, chipPlate/
     * chipIcon/chip, turn, dealer, clkBase/clkProg/clkNum. Them: setTag(text), setTurn(on), setVeil(on), setPay(delta),
     * setWinner(on), relayout().
     */
    function pkfSeat(layer, side, z) {
        var g = G.seat[side], k = g.k || 1;
        var sv = { side: side, me: side === 'me', dir: g.dir || 1, on: true, g: g, z: z, k: k };
        // 05/11 (anh: "1 so nhan nhu Fold, Winner,.. cua nguoi choi bi nam duoi layer 2 la bai"): the trang thai, vi tien,
        // WINNER cua MOI ghe nam TREN moi la bai (la tay minh Z_CARD + 40/41 = 60/61, la bot 20..27, la chung 30..34).
        var ZT = PokerTable.Z_LABEL + 3;
        sv.avKey = sv.me ? 'avatar_me' : null;
        sv.avatar = TonkUi.icon(sv.me ? PF.AV_ME : 'avatar_me', g.d, g.d);
        layer.addChild(sv.avatar, z);
        // vong vang + bang ten + vi xu (mot anh - tam tach ip_seats; bot = Codex k_seat ve lai to) rong g.spW du
        sv.namePlate = PF.img(g.sp);
        if (TonkUi.IMG[g.sp] && g.spW) sv.namePlate.setScale(g.spW / TonkUi.IMG[g.sp].w);
        layer.addChild(sv.namePlate, z + 1);
        sv.chipPlate = new cc.Node();          // diem neo vi xu (xu cuoc bay ra tu day)
        layer.addChild(sv.chipPlate, z + 1);
        sv.chipIcon = new cc.Node();
        layer.addChild(sv.chipIcon, z + 1);
        sv.name = T('', g.nameSize, { black: true, color: WHITE, shadowColor: SH });
        layer.addChild(sv.name, z + 3);
        sv.chip = T('0', G.chipSize * k, { black: true, color: WHITE, shadowColor: SH });
        layer.addChild(sv.chip, z + 3);
        // vanh sang den luot (vong Codex nhuom cyan - luat 23; khi dem gio theo mau vong) + dong ho vong xanh la -> vang -> do
        sv.turn = PF.fx.additive(PF.img('pkf_fx_ring'));
        sv.turn.setColor(COL.turn);
        sv.turn.setVisible(false);
        layer.addChild(sv.turn, z - 1);
        sv.clkProg = new cc.Node();
        sv.clkPT = [];
        if (has('pkf_tm_white')) {
            var pt = new cc.ProgressTimer(TonkUi.sprite('pkf_tm_white'));
            pt.setType(0);
            pt.setReverseDirection(true);
            pt.setScale(PX);
            pt.setPercentage(100);
            pt.getSprite().setColor(ringCol(1));
            sv.clkSpr = pt.getSprite();         // 09/11: giu san - _clockDraw khong goi getSprite moi khung
            sv.clkProg.addChild(pt, 1);
            sv.clkPT.push(pt);
        }
        sv.clkProg.setPercentage = function (p) { for (var j = 0; j < sv.clkPT.length; j++) sv.clkPT[j].setPercentage(p); };
        sv.clkProg.getSprite = function () { return { setColor: function () {} }; };
        sv.clkProg.setVisible(false);
        layer.addChild(sv.clkProg, z + 2);
        // TgKit con goi setVisible tren clkBase: node AN gan vao ban (khong mo coi)
        sv.clkBase = new cc.Node();
        sv.clkBase.setVisible(false);
        layer.addChild(sv.clkBase, 0);
        // 05/11 (anh, luat chung): SO GIAY con lai GIUA avatar + lop toi tron duoi so; z = vong dem (z + 2, gan SAU) - duoi
        // ten / xu / nut D / nut + bong bong emoji / bong "..." / the trang thai (z cao hon)
        sv.clkNum = clockNum(g.d);
        sv.clkNum.setVisible(false);
        layer.addChild(sv.clkNum, z + 2);
        // nut D (dealer) canh avatar
        sv.dealer = new cc.Node();
        sv.dealer.addChild(PF.img(sv.me ? 'pkf_tb_dbtn' : 'pkf_tb_dot_d'));
        if (!sv.me) sv.dealer.setScale(25.6 * k / (TonkUi.IMG.pkf_tb_dot_d ? TonkUi.IMG.pkf_tb_dot_d.w * PX : 30) * 0.96);
        sv.dealer.setVisible(false);
        layer.addChild(sv.dealer, z + 4);
        // the trang thai + vi tien cuoi van + ruy bang WINNER + vong vang nguoi thang: TREN la bai (ZT)
        sv.pts = new cc.Node();
        sv.pts.setCascadeOpacityEnabled(true);
        layer.addChild(sv.pts, ZT);
        sv.pay = new cc.Node();
        sv.pay.setCascadeOpacityEnabled(true);
        layer.addChild(sv.pay, ZT + 1);
        sv.win = new cc.Node();
        layer.addChild(sv.win, ZT + 2);
        sv.bubble = null;

        var W0 = function () { return layer.W || cc.winSize.width; };
        // 09/12 iOS ngang: ghe bot dich vao trong le an toan hai ben (PF.safeX, Android = 0 -> y nguyen): LEO / REX sang
        // phai, NAOMI sang trai (sv.dir) - ca cum ghe (la up, nut D, the, vi tien, bong bong) theo tam vong avatar.
        var X = function (x) { return sv.me ? x + (W0() - 889) * 0.5 : SX(x, W0()) + PF.safeX() * sv.dir; };
        sv.relayout = function () {
            var rx = X(g.ring[0]), ry = g.ring[1], fo = sv.me ? G.spFO.me : G.spFO.bot;
            sv.ax = rx; sv.ay = ry;
            sv.avatar.setPosition(rx, ry);
            sv.namePlate.setPosition(rx + fo[0], ry + g.spDY + fo[1]);
            sv.turn.setPosition(rx, ry);
            var ro = g.d / 2 + 6;
            sv.turn.setScale(ro * 1.04 / (TonkUi.IMG.pkf_fx_ring.w / 2 * 0.88));
            sv.turn._ringS = sv.turn.getScale();
            sv.clkProg.setPosition(rx, ry);
            sv.clkProg.setScale(g.clockR / 43.0);
            sv._clkS = sv.clkProg.getScale();
            sv.clkNum.setPosition(rx, ry);
            sv.name.setPosition(rx + fo[0], ry + g.nameDY + 0.3 + fo[1]);
            sv.chip.setPosition(rx + g.chipDX + fo[0], ry + g.chipDY + 0.3 + fo[1]);
            sv.chipPlate.setPosition(rx, ry + g.chipDY);
            sv.chipIcon.setPosition(rx - 20, ry + g.chipDY);
            if (sv.me) {
                sv.dealer.setPosition(G.dMe[0] + (W0() - 889) * 0.5, G.dMe[1]);
                sv.tagX = G.seat.me.tag[0] + (W0() - 889) * 0.5; sv.tagY = G.seat.me.tag[1];
                sv.payX = rx + G.payMe[0]; sv.payY = ry + G.payMe[1];
                sv.winX = G.winnerMe[0] + (W0() - 889) * 0.5; sv.winY = G.winnerMe[1];
                sv.payWX = G.payMeWin[0] + (W0() - 889) * 0.5; sv.payWY = G.payMeWin[1];
            } else {
                sv.dealer.setPosition(rx + g.dot[0], ry + g.dot[1]);
                sv.tagX = rx; sv.tagY = ry + g.tagDY;
                sv.payX = rx + g.pay[0]; sv.payY = ry + g.pay[1];
                sv.winX = rx; sv.winY = ry + 41 * k;
            }
            sv.betX = rx + g.bet[0]; sv.betY = ry + g.bet[1];
            sv.pts.setPosition(sv.tagX, sv.tagY);
        };
        sv.relayout();
        var parts = [sv.avatar, sv.namePlate, sv.name, sv.chip];
        sv.show = function (on) {
            sv.on = !!on;
            for (var i = 0; i < parts.length; i++) parts[i].setVisible(!!on);
            if (!on) { sv.pts.setVisible(false); sv.turn.setVisible(false); }
        };
        sv.place = function () {};
        sv.placeMe = function () {};
        sv.setAvatar = function (key) {
            if (!key || sv.avKey === key) return;
            if (!TonkUi.IMG[key]) return;
            var old = sv.avatar;
            var nv = TonkUi.icon(key, g.d, g.d);
            nv.setPosition(old.getPositionX(), old.getPositionY());
            nv.setVisible(old.isVisible());
            nv.setColor(old.getColor());
            layer.addChild(nv, z);
            old.removeFromParent(true);
            parts[0] = nv;
            sv.avatar = nv;
            sv.avKey = key;
            sv._avS = null;
        };
        // luat 17: ten LUON trang (bo mau ghe TgKit.seatColor)
        // 05/11 (anh: "Khi finding player, chi thay avatar tron, ko thay khung avatar dau"): ghe dang tim giu KHUNG ghe,
        // bang ten ghi FINDING + cham chay (M._tgMatchmake); ten that ve thi dung cham.
        var TAG_DOTS = 7742;
        sv.setName = function (s) {
            s = '' + (s || '');
            var find = /^FINDING/.test(s);
            sv.name.stopActionByTag(TAG_DOTS);
            sv.name.setString(find ? 'FINDING...' : s);
            sv.name.setScale(1);
            PF.fit(sv.name, 50 * k);
            if (find) {
                sv.name.setString('FINDING');
                var n = 0, base = 'FINDING';
                var dots = cc.repeatForever(cc.sequence(cc.delayTime(0.3), cc.callFunc(function () {
                    n = (n + 1) % 4;
                    sv.name.setString(base + ['', '.', '..', '...'][n]);
                })));
                dots.setTag(TAG_DOTS);
                sv.name.runAction(dots);
            }
        };
        sv.setChips = function (n) {
            sv.chip.setString(PF.commas(n | 0));
            sv.chip.setScale(1);
            PF.fit(sv.chip, 44 * k);
        };
        sv.setCount = function () {};
        sv.setInfo = function (s) { sv.setChips(s); };
        /** The trang thai duoi vi xu (bot) / canh vi xu (minh): pill mau luat 17 + chu; null = an. */
        sv.setTag = function (text, kind) {
            // 05/11 (anh: "Nhan duoi 2 la bai cua minh be hon nhan cac user khac"): the cua minh cung co ghe bot (BOT_K)
            var k = sv.me ? BOT_K : sv.k;
            sv.pts.removeAllChildren(true);
            sv._tag = text || null;
            if (!text) { sv.pts.setVisible(false); return; }
            kind = kind || tagKind(text);
            var key = 'pkf_tb_t_' + kind;
            var col = (kind === 'check') ? DARK_TXT : (kind === 'dark' ? GOLD : WHITE);
            var lb = T(text, G.tagSize * k, { black: true, color: col,
                                              shadowColor: (kind === 'check') ? null : cc.color(0, 0, 0), shDY: 1 });
            PF.fit(lb, 150 * Math.min(k, 1.12));
            var w = Math.max(G.tagMinW * k, lb.getContentSize().width * lb.getScaleX() + 22 * k);
            if (has(key)) sv.pts.addChild(PF.frameSp(key, w, G.tagH * k), 0);
            lb.setPosition(0, 0.6);
            sv.pts.addChild(lb, 1);
            sv.pts.setVisible(true);
            sv.pts.stopAllActions();
            sv.pts.setOpacity(255);
            sv.pts.setRotation(0);
            sv.pts.setScale(0.4);
            sv.pts.runAction(cc.sequence(cc.scaleTo(0.15, 1.16).easing(cc.easeBackOut()), cc.scaleTo(0.08, 1),
                                         cc.rotateTo(0.05, -4), cc.rotateTo(0.06, 4), cc.rotateTo(0.05, 0)));
        };
        sv.showPts = function (v) { sv.setTag(v); };
        sv.hidePts = function () {
            sv.setTag(null);
            sv.pay.removeAllChildren(true);
            sv.pay.setVisible(false);
            sv.win.removeAllChildren(true);
        };
        /** Den luot: vanh cyan quanh vong avatar nhip tho. */
        sv.setTurn = function (on) {
            on = !!on && sv.on !== false;
            if (on === !!sv._turnOn) return;
            sv._turnOn = on;
            sv.turn.stopAllActions();
            sv.turn.setVisible(on);
            if (!on) return;
            // 06/11 (anh: "sau do avatar va khung dung im, vong tron thoi gian quay"): vanh cyan SANG DUNG, khong tho - chuyen
            // dong duy nhat la cu focus luc vao luot (_pkFocus) + vong dem chay
            sv.turn.setOpacity(200);
        };
        /** Ghe bo bai: man xam tren avatar + ca cum mo (luat 17: FOLD = do + man xam). */
        sv.setVeil = function (on) {
            on = !!on;
            sv.avatar.setColor(on ? cc.color(96, 98, 104) : WHITE);
            var op = on ? 150 : 255;
            sv.namePlate.setOpacity(op);
            sv.name.setOpacity(op);
            sv.chip.setOpacity(op);
        };
        /** Vien tien cuoi van canh avatar: + vang (dong xu xanh) / - do; so dem len (luat 20). */
        sv.setPay = function (delta, delay) {
            sv.pay.removeAllChildren(true);
            if (!delta) { sv.pay.setVisible(false); return; }
            sv.pay.setVisible(true);
            var plus = delta > 0, key = plus ? 'pkf_tb_coin_win' : 'pkf_tb_coin_lose';
            var big = plus && sv.me;            // minh an: vi to duoi bang ten bo (pk_winpot)
            var s = (plus ? '+' : '') + PF.commas(delta);
            var lb = T(s, big ? G.payMeWinSize : 12.5 * k, { black: true, color: plus ? GOLD : WHITE, shadowColor: cc.color(0, 0, 0) });
            var hh = big ? G.payMeWinH : 18.3 * k;
            var w = Math.max(big ? 96 : 50 * k, lb.getContentSize().width + hh * 1.85);
            if (has(key)) sv.pay.addChild(PF.frameSp(key, w, hh), 0);
            lb.setPosition(hh * 0.44, 0.6);
            sv.pay.addChild(lb, 1);
            sv.pay.setPosition(big ? sv.payWX : sv.payX, big ? sv.payWY : sv.payY);
            PF.countUp(lb, 0, delta, 0.6, function (v) { return (v > 0 ? '+' : '') + PF.commas(v); }, (delay || 0) + 0.2);
            sv.pay.setScale(0.3);
            sv.pay.runAction(cc.sequence(cc.delayTime(delay || 0), cc.scaleTo(0.22, 1).easing(cc.easeBackOut())));
        };
        /** Nguoi thang: vong vang ruc quanh avatar + ruy bang WINNER (mockup pk_winpot_f / pk_botwin_f). */
        sv.setWinner = function (on) {
            sv.win.removeAllChildren(true);
            if (!on) return;
            var ring = PF.fx.additive(PF.img('pkf_fx_ring'));
            ring.setColor(GOLD);
            ring.setScale(sv.turn._ringS || 1);
            ring.setPosition(sv.ax, sv.ay);
            sv.win.addChild(ring, 0);
            ring.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.45, 130), cc.fadeTo(0.45, 255))));
            if (has('pkf_tb_winner')) {
                var rb = PF.img('pkf_tb_winner');
                // ruy bang ve Codex lai to (k_winner) - co hien = 78,3 du rong x (1,55 minh / BOT_K bot)
                rb.setScale(78.3 * (sv.me ? G.winnerMeK : k) / TonkUi.IMG.pkf_tb_winner.w);
                rb.setPosition(sv.winX, sv.winY);
                sv.win.addChild(rb, 2);
                var s0 = rb.getScale();
                rb.setScale(s0 * 0.2);
                rb.runAction(cc.sequence(cc.scaleTo(0.3, s0).easing(cc.easeBackOut()),
                    cc.callFunc(function () {
                        rb.runAction(cc.repeatForever(cc.sequence(cc.rotateTo(0.7, -3).easing(cc.easeSineInOut()),
                                                                  cc.rotateTo(0.7, 3).easing(cc.easeSineInOut()))));
                    })));
            }
        };
        return sv;
    }
    PF.seat = pkfSeat;

    /* ===================================================================== *
     * BANG HAM GHI DE PokerTable
     * ===================================================================== */
    var M = PF.table = PF.table || {};

    /** x tren man 889 -> x that theo neo ngang `ax` (HUD). */
    // 09/12 iOS ngang: HUD neo TRAI (ax 0) / PHAI (ax 1) dich vao trong le an toan PF.safeX(); neo giua (0,5) khong doi.
    M._pkX = function (x, ax) {
        var a = (ax === undefined ? 0.5 : ax), sx = (a === 0) ? PF.safeX() : (a === 1 ? -PF.safeX() : 0);
        return x + (this.W - 889) * a + sx;
    };
    /** x tren man 889 -> x that theo nen ban gian (ghe, cuoc tren ban). */
    M._pkSX = function (x) { return SX(x, this.W); };

    /** Nut MENU vuong goc tren trai (mockup), khong lot bang. */
    M._tgSkin = function () {
        var self = this;
        if (this._hudBg) this._hudBg.setVisible(false);
        if (this._btnExit) this._btnExit.setVisible(false);
        if (this._coinTag) this._coinTag.setVisible(false);
        if (this._lbTitle) this._lbTitle.setVisible(false);
        this.W = this.W || cc.winSize.width;
        this._tgClose = PF.pill(this, 'pkf_tb_menu', '', PF.visSize('pkf_tb_menu').w, PF.visSize('pkf_tb_menu').h,
                                function () { self._tgMenu(); }, { z: CardTable.Z_HUD });
        this._tgClose.setPosition(this._pkX(G.menu[0], 0), G.menu[1]);
    };

    /** Nen 5 ban FINAL TABLE (PokerFinal.tableBg: man rong chi gian dai giua). */
    M._buildFelt = function () {
        TonkUi.preload();
        this._tgBg = PF.tableBg(this.W || cc.winSize.width, this.H || cc.winSize.height);
        this.addChild(this._tgBg, 0);
    };

    M._refreshSkin = function () {
        if (this._tgBg && this._tgBg.getParent()) this._tgBg.removeFromParent(true);
        this._tgBg = PF.tableBg(this.W, this.H);
        this.addChild(this._tgBg, 0);
        var ch = this.getChildren(), i;
        for (i = 0; i < ch.length; i++) {
            if (ch[i] && ch[i]._applyFrame && ch[i].cardId !== undefined && !ch[i].faceUp) ch[i]._applyFrame();
        }
    };

    /**
     * Vi goc tren phai: anh "YOUR WALLET:" + dong xu da ve san, so trang dam ben phai dong xu. Giu ten bien cu
     * (_coinPlate / _coinLb / _coinXY / _coinBump) - xu bay va refreshCoins dung chung.
     */
    M._tgCoinTopRight = function () {
        var x = this._pkX(G.wallet[0], 1), y = G.wallet[1];
        if (!this._coinLb) {
            var box = new cc.Node();
            this.addChild(box, 6);
            this._coinBox = box;
            this._coinPlate = PF.img('pkf_tb_wallet');
            box.addChild(this._coinPlate, 0);
            var lb = T('', G.walletNum[2], { black: true, color: WHITE, shadowColor: cc.color(0, 0, 0), ax: 0 });
            lb.setPosition(G.walletNum[0], G.walletNum[1]);
            box.addChild(lb, 1);
            var set0 = lb.setString;
            lb.setString = function (v) { set0.call(lb, PF.commas(v)); lb.setScale(1); PF.fit(lb, 70); };
            this._coinLb = lb;
        }
        this._coinBox.setPosition(x, y);
        if (!this._walletBusy) this._coinLb.setString('' + CardProfile.coins());
        // dong xu ve san tren anh vi: ~ (1386, 41) mockup -> lech 17 du trai so
        this._coinXY = { x: x + G.walletNum[0] - 17, y: y + 1 };
        this._coinBump = this._coinBox;
    };

    M.refreshCoins = function () {
        if (this._walletBusy) return;
        TgKit.table.refreshCoins.call(this);
    };

    /** So vi DEM tu `from` toi `to` (xu bay toi / thua tien), nay pop o cuoi (luat 20). */
    M._pkWalletUp = function (from, to) {
        var self = this, lb = this._coinLb;
        if (!lb || !lb.getParent()) return;
        this._walletBusy = (this._walletBusy | 0) + 1;
        lb.stopAllActions();
        lb.setScale(1);
        PF.countUp(lb, from, to, 0.6, function (v) { return v; }, 0);
        lb.runAction(cc.sequence(cc.delayTime(0.85), cc.callFunc(function () {
            self._walletBusy = Math.max(0, (self._walletBusy | 0) - 1);
            if (!self._walletBusy) TgKit.table.refreshCoins.call(self);
        })));
    };

    /** Giu so vi dung yen tu luc cong / tru xu toi luc xu bay toi; tu tha sau 6 s. */
    M._pkHoldWallet = function (on) {
        var self = this;
        if (on) {
            if (this._wHold) return;
            this._wHold = true;
            this._walletBusy = (this._walletBusy | 0) + 1;
            this.scheduleOnce(function () { self._pkHoldWallet(false); }, 6);
        } else if (this._wHold) {
            this._wHold = false;
            this._walletBusy = Math.max(0, (this._walletBusy | 0) - 1);
            if (!this._walletBusy) TgKit.table.refreshCoins.call(this);
        }
    };

    /** Xu bay FINAL TABLE (luat 20): chip vang Codex bung ra, xoay lat, bay cong ve dong xu cua vi; cham vi = nay. */
    M._flyCoins = function (fromX, fromY, count, onLand) {
        var self = this;
        PF.flyCoins(this, fromX, fromY, count, this._coinXY || { x: this.W - 60, y: this.H - 30 }, onLand,
                    function () { PF.bump(self._coinBump || self._coinPlate); });
    };

    /**
     * Bang HAND / BLINDS / ROUND goc trai duoi (anh info.webp co san 2 vach chia). `_tgHandLbl` = chu "1 OF 6" (dich bay
     * cua bang HAND n OF 6 giua ban).
     */
    M._tgInfoLeft = function (rows) {
        var x = this._pkX(G.info[0], 0), y = G.info[1], i;
        if (!this._infoNode) {
            var nd = new cc.Node();
            this.addChild(nd, 6);
            this._infoNode = nd;
            nd.addChild(PF.img('pkf_tb_info'), 0);
            this._infoK = [];
            this._infoV = [];
            for (i = 0; i < 3; i++) {
                var k = T('', G.infoSize, { black: true, color: WHITE, shadowColor: SH, ax: 0 });
                k.setPosition(G.infoK, G.infoY[i]);
                nd.addChild(k, 2);
                var v = T('', G.infoSize, { black: true, color: WHITE, shadowColor: SH, ax: 0 });
                v.setPosition(G.infoV, G.infoY[i]);
                nd.addChild(v, 2);
                this._infoK.push(k);
                this._infoV.push(v);
            }
            this._tgHandLbl = this._infoV[0];
        }
        this._infoNode.setPosition(x, y);
        for (i = 0; i < 3; i++) {
            var r = rows && rows[i];
            if (!r) continue;
            this._infoK[i].setString(r.k);
            this._infoV[i].setString(r.v);
            this._infoV[i].setScale(1);
            PF.fit(this._infoV[i], G.infoFit || 59.5);
        }
        return { v: this._infoV };
    };

    /** Cua hang / luat FINAL TABLE (PokerFinalShop.js / PokerFinalLobby.js) - chua co thi ban chung. */
    M._tgStore = function () {
        var self = this;
        if (PF.openShop) {
            return PF.openShop(this, {
                onChange: function () { self.refreshCoins(); self._refreshSkin(); },
                onClose: function () { self.refreshCoins(); }
            });
        }
        return TgKit.table._tgStore.call(this);
    };
    M._tgRules = function () {
        if (PF.openRules) return PF.openRules(this);
        return TgKit.table._tgRules.call(this);
    };

    /**
     * MENU tha (mockup pk_menu): bang kinh den vien vang 4 dong ngay duoi nut MENU - SHOP (tui vang) / SOUND (loa +
     * cong tac) / GAME RULES (sach) / LEAVE GAME (cua, chu DO). Cham SOUND bat / tat ca nhac lan tieng, bang VAN MO; cham
     * ngoai bang = dong. Ban test (TgKit.cheatOn) them nut CHEAT duoi bang. Do tren mockup pk_menu (du, man 889).
     */
    var MENU = { panel: [125.9, 328.4], w: 237.2, h: 238.3, rowY: [413.2, 353.0, 300.9, 247.7], txX: 89.1,
                 size: 20.5, sw: [200.2, 353.0], dim: 90 };
    M._tgMenu = function () {
        var self = this, ox = this._pkX(0, 0);
        var root = new cc.Node();
        this.addChild(root, CardTable.Z_POPUP);
        var dim = new cc.LayerColor(cc.color(0, 0, 0, 255), this.W, this.H);
        dim.setOpacity(0);
        dim.runAction(cc.fadeTo(0.12, MENU.dim));
        root.addChild(dim, 0);
        var mb = PF.img('pkf_tb_menu');
        mb.setPosition(this._pkX(G.menu[0], 0), G.menu[1]);
        root.addChild(mb, 1);
        // goc `box` = MEP TREN giua bang: bung xuong tu duoi nut MENU
        var top = MENU.panel[1] + MENU.h / 2;
        var box = new cc.Node();
        box.setPosition(MENU.panel[0] + ox, top);
        root.addChild(box, 2);
        if (has('pkf_mn_panel')) PF.put(box, 'pkf_mn_panel', 0, -MENU.h / 2, 0);
        else { var fb = PF.frameSp('pkf_ui_frame', MENU.w, MENU.h); fb.setPosition(0, -MENU.h / 2); box.addChild(fb, 0); }
        var hasSnd = (typeof CardSnd !== 'undefined');
        var sw = null;
        var rows = [
            { label: 'SHOP', cb: function () { self._tgStore(); } },
            { label: 'SOUND', stay: true, sound: true, cb: function () {
                if (!hasSnd) return;
                var on = !(CardSnd.isOn('sfx') || CardSnd.isOn('music'));
                CardSnd.setOn('sfx', on);
                CardSnd.setOn('music', on);
                if (on) { CardSnd.play('click'); PF.music('table'); }
                if (sw) sw.set(on);
            } },
            { label: 'GAME RULES', cb: function () { self._tgRules(); } },
            { label: 'LEAVE GAME', color: PF.RED, cb: function () { CardTable.prototype.askLeave.call(self); } }
        ];
        var rects = [], i, x0 = MENU.panel[0] - MENU.w / 2 + ox;
        for (i = 0; i < rows.length; i++) {
            var ry = MENU.rowY[i] - top;
            var lb = T(rows[i].label, MENU.size, { black: true, color: rows[i].color || WHITE, shadowColor: cc.color(0, 0, 0), ax: 0 });
            lb.setPosition(MENU.txX - MENU.panel[0], ry);
            box.addChild(lb, 2);
            if (rows[i].sound) sw = soundSwitch(box, MENU.sw[0] - MENU.panel[0], MENU.sw[1] - top,
                                                 hasSnd && (CardSnd.isOn('sfx') || CardSnd.isOn('music')));
            var h = (i < 3) ? MENU.rowY[i] - MENU.rowY[i + 1] : 52;
            rects.push(cc.rect(x0, MENU.rowY[i] - h / 2, MENU.w, h));
        }
        if (TgKit.cheatOn()) {
            var ch = PF.button(root, 'dark', 'CHEAT', 90, function () { root.removeFromParent(true); self._tgCheat(); },
                               { size: 14, h: 30 });
            ch.setPosition(MENU.panel[0] + ox, top - MENU.h - 22);
        }
        box.setScale(0.3);
        box.runAction(cc.scaleTo(0.18, 1).easing(cc.easeBackOut()));
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () { return true; },
            onTouchEnded: function (touch) {
                var q = touch.getLocation();
                for (var k = 0; k < rects.length; k++) {
                    if (!cc.rectContainsPoint(rects[k], q)) continue;
                    if (rows[k].stay) { rows[k].cb(); return; }
                    root.removeFromParent(true);
                    snd('click');
                    rows[k].cb();
                    return;
                }
                root.removeFromParent(true);
            }
        }), root);
        root._onBack = function () { root.removeFromParent(true); };
        return root;
    };

    /** Cong tac SOUND (anh ON Codex; OFF = cung anh, xam, num ve trai). Tra { set(on) }. */
    function soundSwitch(parent, x, y, on) {
        var nd = new cc.Node();
        nd.setPosition(x, y);
        parent.addChild(nd, 3);
        var sp = has('pkf_mn_sw_on') ? PF.img('pkf_mn_sw_on') : T('ON', 11, { black: true, color: COL.call });
        nd.addChild(sp, 0);
        var o = {
            set: function (v) {
                sp.setColor(v ? WHITE : cc.color(110, 110, 110));
                if (sp.setScaleX && has('pkf_mn_sw_on')) sp.setScaleX(Math.abs(sp.getScaleX()) * (v ? 1 : -1));
            }
        };
        o.set(on);
        return o;
    }

    /**
     * Hop hoi (LEAVE GAME? va moi confirmBox khac): popup FINAL TABLE (PokerFinal.askBox, mockup pk_leave / pk_easier).
     * LEAVE GAME? = cua thoat + dong canh bao do (leaveWarning, vd "5 COINS WILL BE LOST").
     */
    // do tren mockup pk_easier (du, so voi tam vien khung)
    var EASY = { w: 425.7, h: 234.9, dy: -18.2, artX: -3.8, artY: 36.1, tagY: -0.3, tagSize: 14.5, subY: -25.8, subSize: 18,
                 btnY: -72.9, btnX: 86.6, btnW: 155, btnH: 53, btnSize: 26 };
    M.confirmBox = function (title, sub, onYes, onNo) {
        var leave = title === 'LEAVE GAME?';
        var easier = /EASIER/.test(title || '');
        var art = leave ? 'pkf_ui_door' : (easier && has('pkf_ui_gauge') ? 'pkf_ui_gauge' : null);
        var E = easier ? EASY : null;
        var p = PF.askBox(this, {
            title: title,
            warn: leave ? sub : null,
            art: art,
            yes: 'CONFIRM', no: 'CANCEL',
            onYes: onYes, onNo: onNo,
            w: E ? E.w : undefined, h: E ? E.h : undefined, dy: E ? E.dy : undefined, g: E || undefined
        });
        if (!leave && sub) {
            var s = T(sub, E ? E.subSize : 16, { bold: true, color: easier ? GOLD : WHITE, shadowColor: cc.color(0, 0, 0) });
            s.setPosition(0, E ? E.subY : (art ? PF.ASK.subY : 8));
            PF.fit(s, (E ? E.w : PF.ASK.w) - 40);
            p.box.addChild(s, 3);
        }
        if (easier && art === 'pkf_ui_gauge') {
            // chu muc MOI (sau khi ha) tren the trong cua dong ho (mockup: EASY)
            var lv = (typeof CardBot !== 'undefined' && CardBot.levelName) ? CardBot.levelName(Math.max(0, (this.levelIdx | 0) - 1)) : 'EASY';
            var tg = T(lv, E.tagSize, { black: true, color: cc.color(236, 240, 236), shadowColor: cc.color(0, 0, 0) });
            PF.fit(tg, 62);
            tg.setPosition(0, E.tagY);
            p.box.addChild(tg, 4);
            tg.setOpacity(0);
            tg.runAction(cc.sequence(cc.delayTime(0.35), cc.fadeIn(0.2)));
        }
        return p.node;
    };

    /**
     * Thong bao ngan (TIME UP, PEEKING AT REX, NO BET TO CALL...): bang kinh den vien vang + chu VANG ngay tren dong luot
     * (mockup pk_peek "PEEKING AT REX"), dong luot an trong luc do. Bang dang mo thi len tren bang, sat mep tren.
     */
    M._toast = function (msg, col) {
        var self = this;
        if (this._toastNode && this._toastNode.getParent()) this._toastNode.removeFromParent(true);
        this._toastNode = null;
        var t = new cc.Node();
        t.setCascadeOpacityEnabled(true);
        var lb = T(msg, G.toastSize, { black: true, color: col || GOLD, shadowColor: cc.color(0, 0, 0) });
        PF.fit(lb, 400);
        var tw = lb.getContentSize().width * lb.getScaleX() + 44;
        var pk = has('pkf_tb_peek_plate') ? 'pkf_tb_peek_plate' : (has('pkf_tb_hand') ? 'pkf_tb_hand' : null);
        if (pk) t.addChild(PF.frameSp(pk, Math.max(G.toastW, tw), G.toastH), 0);
        lb.setPosition(0, 0.8);
        t.addChild(lb, 1);
        var top = this._tgPopupOpen();
        t._tgToast = true;
        t.setPosition(top ? this.W / 2 : this._pkX(G.toast[0]), top ? this.H - 76 : G.toast[1]);
        this.addChild(t, top ? CardTable.Z_POPUP + 1 : CardTable.Z_HUD - 1);
        this._toastNode = t;
        this._toastHold = true;
        this._pkLineShow(false);
        if (this._toastTimer) this.unschedule(this._toastTimer);
        this._toastTimer = function () {
            self._toastTimer = null;
            self._toastHold = false;
            self._pkLineShow(true);
            if (self.state) self._syncInfo();
        };
        this.scheduleOnce(this._toastTimer, PokerTable.TOAST_HOLD + 0.3);
        t.setScale(0.6);
        t.runAction(cc.sequence(
            cc.scaleTo(0.16, 1).easing(cc.easeBackOut()),
            cc.delayTime(PokerTable.TOAST_HOLD), cc.fadeOut(0.3),
            cc.callFunc(function () { if (self._toastNode === t) self._toastNode = null; }),
            cc.removeSelf()));
    };

    /**
     * Ban dung lan dau: ghe FINAL TABLE, o la, POT, nut, cot raise, PEEK, dealer. Thay PokerTable._build (giu ten bien de
     * cac ham luat dung chung: _seat, _betLb, _slots, _stockSp, _stockGlow, _potNode, _lb.pot / myHand, _btns,
     * _raiseRow, _raiseBtns).
     */
    M._build = function () {
        var self = this, i;
        this.W = cc.winSize.width; this.H = cc.winSize.height;
        var sides = (this.n >= 4) ? ['me', 'leo', 'rex', 'naomi'] : (this.n === 3 ? ['me', 'rex', 'naomi'] : ['me', 'rex']);
        this._seat = [];
        for (i = 0; i < this.n; i++) this._seat.push(pkfSeat(this, sides[i], 40));
        this._seat[0].setName('YOU');

        // tien dat vong nay: chong chip + so (mockup: "5" trang dam ben phai chong; 05/11 to hon, ghe NAOMI so ben trai)
        this._betLb = [];
        for (i = 0; i < this.n; i++) {
            var node = new cc.Node();
            node.setCascadeOpacityEnabled(true);
            var cs = PF.img('pkf_tb_stack');
            cs.setScale(G.betChip / TonkUi.IMG.pkf_tb_stack.w);
            node.addChild(cs, 0);
            node.chip = cs;
            node._s0 = cs.getScale();
            var bl = !!G.seat[sides[i]].betL;
            var lb = T('', G.betSize, { black: true, color: WHITE, shadowColor: cc.color(0, 0, 0), ax: bl ? 1 : 0 });
            lb.setPosition((bl ? -1 : 1) * (G.betChip / 2 + G.betGap), 0.5);
            node.addChild(lb, 1);
            node.lb = lb;
            node.setVisible(false);
            this.addChild(node, PokerTable.Z_LABEL);
            this._betLb.push(node);
        }

        // 5 o la chung (anh vien vang mong, ip_hud) - hien sau khi chia. 05/11 (anh: "5 Slot trong ... khong khop voi la
        // bai ... muon vua khit de khi ha xuong vua du nhin thay vien bao quanh la bai deu cac canh"): o = node boc (scale
        // DEU cho hieu ung bung cua _showDeck) + anh vien gian RIENG ngang / doc (_pkSlotFit) cho mep trong vien vang cach
        // mep la dung SLOT.gap du ca 4 canh.
        this._slots = [];
        for (i = 0; i < 5; i++) {
            var sl = new cc.Node();
            sl.setCascadeOpacityEnabled(true);
            sl._img = PF.img('pkf_tb_slot');
            sl.addChild(sl._img);
            sl.setVisible(false);
            this.addChild(sl, PokerTable.Z_CARD - 1);
            this._slots.push(sl);
        }
        this._slotsOn = false;
        // chong bai giua (PokerTable dung khi chia) - an: bai bay tu TAY DEALER
        this._stockGlow = new cc.Node();
        this.addChild(this._stockGlow, PokerTable.Z_CARD - 2);
        this._stockSp = new CardSprite(-1, false);
        this.addChild(this._stockSp, PokerTable.Z_CARD - 1);
        this._stockSp.setVisible(false);
        this._stockGlow.setVisible(false);

        // DEALER (NPC song) giua tren, SAU khay chip / TRUOC vien ban
        this._dealer = null;
        if (PF.npc && PF.npc.dealer) {
            try { this._dealer = PF.npc.dealer(this, 30, this.W) || null; }
            catch (e) { cc.log('PokerFinalTable: npc.dealer loi ' + e); this._dealer = null; }
        }

        this._lb = { match: new cc.Node(), blind: new cc.Node() };
        // POT: bang kinh den vien vang, "POT:" trang + so vang; dong chip giua POT va la chung
        this._potOn = false;
        this._potNode = new cc.Node();
        this.addChild(this._potNode, PokerTable.Z_LABEL - 1);
        this._potPlate = PF.frameSp('pkf_tb_pot', PF.visSize('pkf_tb_pot').w, PF.visSize('pkf_tb_pot').h);
        this._potNode.addChild(this._potPlate, 0);
        this._potK = T('POT:', G.potSize, { black: true, color: WHITE, shadowColor: cc.color(0, 0, 0), ax: 0 });
        this._potNode.addChild(this._potK, 1);
        this._potV = T('0', G.potSize, { black: true, color: GOLD, shadowColor: cc.color(0, 0, 0), ax: 0 });
        this._potNode.addChild(this._potV, 1);
        this._lb.pot = this._potV;
        // 05/11 (anh: "text trong slot pot kem icon tien phia sau"): chong chip ngay SAU so POT
        this._potIc = null;
        this._potChip = PF.img('pkf_tb_stack');
        this._potChip.setScale(G.potIcon / TonkUi.IMG.pkf_tb_stack.w);
        this._potNode.addChild(this._potChip, 1);
        this._potShown = 0;
        this._potPile = PF.img('pkf_tb_pile');
        this._potPile.setVisible(false);
        this.addChild(this._potPile, PokerTable.Z_LABEL - 2);

        // ten bo cua minh: bang kinh den vien vang + chu trang (mockup THREE ACES)
        var mh = new cc.Node();
        mh.setCascadeOpacityEnabled(true);
        this.addChild(mh, PokerTable.Z_LABEL);
        mh._plate = new cc.Node();
        mh.addChild(mh._plate, 0);
        mh._lb = T('', G.handSize, { black: true, color: WHITE, shadowColor: cc.color(0, 0, 0) });
        mh.addChild(mh._lb, 1);
        mh._s = '';
        mh.setString = function (s) {
            if (s === mh._s) return;
            mh._s = s;
            mh._lb.setString(s);
            mh._lb.setScale(1);
            PF.fit(mh._lb, 190);
            mh._plate.removeAllChildren(true);
            var vs = PF.visSize('pkf_tb_hand');
            var w = Math.max(vs.w, mh._lb.getContentSize().width * mh._lb.getScaleX() + 2 * G.handPad);
            mh._plate.addChild(PF.frameSp('pkf_tb_hand', w, vs.h), 0);
            mh._lb.setPosition(0, 0.8);
            mh._w = w;
        };
        mh.setVisible(false);
        this._lb.myHand = mh;
        this._myHandOn = false;

        // dong luot (YOUR TURN cyan + phan con lai trang)
        this._lbTurnName = T('', G.lineSize, { black: true, color: COL.turn, shadowColor: cc.color(0, 0, 0), ax: 0 });
        this._lbTurn = T('', G.lineSize, { black: true, color: WHITE, shadowColor: cc.color(0, 0, 0), ax: 0 });
        this._lbTurnHi = T('', G.lineSize, { black: true, color: GOLD, shadowColor: cc.color(0, 0, 0), ax: 0 });
        this.addChild(this._lbTurnName, PokerTable.Z_LABEL + 1);
        this.addChild(this._lbTurn, PokerTable.Z_LABEL + 1);
        this.addChild(this._lbTurnHi, PokerTable.Z_LABEL + 1);

        // nut FOLD / CHECK-CALL / BET-RAISE (anh sang / tat Codex ip_btns, chu Inter Black dat len)
        this._btns = {};
        var B = G.btn;
        var mkb = function (key, label, cb, col) {
            return PF.pill(self, 'pkf_tb_b_' + key, label, B.w, B.h, cb,
                           { size: B.size, black: true, color: col || WHITE, shadowColor: cc.color(0, 0, 0), shDY: 1.5,
                             off: 'pkf_tb_b_' + key + '_off', offColor: cc.color(150, 150, 150), maxW: B.w - 14, z: 8 });
        };
        this._btns.fold = mkb('fold', 'FOLD', function () { self._onFold(); });
        this._btns.call = mkb('call', 'CHECK', function () { self._onCall(); });
        this._btns.raise = mkb('raise', 'RAISE', function () { self._onRaise(); });
        this._btns.peek = PF.pill(this, 'pkf_tb_b_peek', 'PEEK', G.peekW, G.peekH, function () { self._onPeek(); },
                                  { size: 13.5, black: true, color: WHITE, shadowColor: cc.color(0, 0, 30), tx: 1.8, ty: 0.5, z: 8 });
        // icon video do ben phai (Codex ip_peekad) - chi hien khi het luot PEEK mien phi (xem quang cao)
        if (has('pkf_tb_peek_ad')) {
            this._btns.peek._adIc = PF.img('pkf_tb_peek_ad');
            this._btns.peek._adIc.setPosition(G.peekAd[0], G.peekAd[1]);
            this._btns.peek.vis.addChild(this._btns.peek._adIc, 3);
        }
        this._btns.peek.setAd = function (v) {
            this._ad = !!v;
            if (this._adIc) this._adIc.setVisible(this._ad && this.isEnabled());
        };
        this._btns.peek.isAd = function () { return !!this._ad; };
        // nut PEEK da dung: anh xam co dau tich (Codex ip_peek) - khong co thi lam toi
        this._btns.peek._en0 = this._btns.peek.setEnabled;
        this._btns.peek.setEnabled = function (v) {
            var b = self._btns.peek;
            b._en0(v);
            b.vis.setColor && b.vis.setColor(WHITE);
            var used = !v && self.peekSeat >= 0;
            if (has('pkf_pk_used')) {
                if (!b._used) {
                    // nut da dung (pk_peek): xam + dau tich, cung cho nut, thap hon 1,4 du
                    b._used = PF.frameSp('pkf_pk_used', G.peekW, G.peekH);
                    b._used.setPosition(b._used.getPositionX(), b._used.getPositionY() + G.peekUsedDY);
                    b.vis.addChild(b._used, 5);
                }
                b._used.setVisible(used);
                for (var q = 0; q < b.vis.getChildren().length; q++) {
                    var c = b.vis.getChildren()[q];
                    if (c !== b._used) c.setVisible(!used && (c !== b._adIc || !!b._ad));
                }
            } else {
                var kids = b.vis.getChildren();
                for (var j = 0; j < kids.length; j++) if (kids[j].setColor) kids[j].setColor(v ? WHITE : cc.color(120, 124, 130));
            }
        };

        this._buildRaise();
        this._clockBuild();
        this._layout(0);
        PF.music('table');
    };

    /**
     * Cot RAISE ben phai (mockup pk_table / pk_raise): bang kinh den vien vang, thanh keo DOC (ranh + ruot cam + num tron
     * co so) ben trai, 4 nut ALL IN (tim) / POT / 1/2 POT / MIN (cam) ben phai. Chon muc / keo num / bam RAISE lan dau =
     * "nap" so tien: dau bang "RAISE TO x", nut RAISE doi "RAISE TO x"; bam RAISE lan nua = to. `_raiseBtns` giu thu tu
     * PokerTable: 0 MIN, 1 1/2 POT, 2 POT, 3 ALL IN.
     */
    M._buildRaise = function () {
        var self = this, i;
        var row = new cc.Node();
        this.addChild(row, PokerTable.Z_LABEL + 2);
        this._raiseRow = row;
        var P = G.preset, R = G.rpanel, RA = G.rpanelArm;
        // bang kinh: hai co (chua nap / da nap - pk_raise rong hon ve trai), doi qua lai trong _raiseLayout
        var pk = has('pkf_tb_rpanel') ? 'pkf_tb_rpanel' : (has('pkf_ui_frame') ? 'pkf_ui_frame' : null);
        this._rpan = [];
        if (pk) {
            var p0 = PF.frameSp(pk, G.rpanelW, G.rpanelH), p1 = PF.frameSp(pk, RA[2], RA[3]);
            p1.setPosition(p1.getPositionX() + RA[0] - R[0], p1.getPositionY() + RA[1] - R[1]);
            row.addChild(p0, 0);
            row.addChild(p1, 0);
            p1.setVisible(false);
            this._rpan = [p0, p1];
        }
        this._raiseBtns = [];
        var labels = ['MIN', '1/2 POT', 'POT', 'ALL IN'], ys = [3, 2, 1, 0];
        for (i = 0; i < 4; i++) {
            (function (k) {
                var allin = (k === 3);
                var b = PF.pill(row, allin ? 'pkf_tb_b_allin' : 'pkf_tb_b_preset', labels[k], P.w, P.h,
                                function () { self._onRaisePick(k); },
                                { size: P.size, black: true, color: allin ? WHITE : PRESET_TXT,
                                  shadowColor: allin ? cc.color(30, 0, 50) : cc.color(90, 30, 0), maxW: P.w - 8, z: 2 });
                b._slot = ys[k];
                b._allin = allin;
                if (b.setHit) b.setHit(3, Math.max(0, (P.hit - P.h) / 2));     // vung cham cao P.hit (>= 44 pt)
                // chu nau KHONG bong (mockup); muc dang nap thi chu trang co bong (pk_raise: POT)
                b._sh = b.lb.getChildren()[0] || null;
                if (b._sh && !allin) b._sh.setVisible(false);
                self._raiseBtns.push(b);
            })(i);
        }
        // dau bang "RAISE TO x" (chi hien khi da nap so): the kinh den vien vang, chu trang + so vang
        var hd = new cc.Node();
        hd.setCascadeOpacityEnabled(true);
        if (has('pkf_tb_t_dark')) hd.addChild(PF.frameSp('pkf_tb_t_dark', P.headW, P.headH), 0);
        hd._a = T('RAISE TO', P.headSize, { black: true, color: WHITE, shadowColor: cc.color(0, 0, 0), ax: 0 });
        hd._b = T('0', P.headSize + 1.5, { black: true, color: GOLD, shadowColor: cc.color(0, 0, 0), ax: 0 });
        hd.addChild(hd._a, 1);
        hd.addChild(hd._b, 1);
        row.addChild(hd, 3);
        this._raiseHead = hd;
        // thanh keo: hai bo (chua nap: cao het bang / da nap: dich trai, dinh thap hon cho dau bang - pk_raise)
        var S = G.slider;
        var sl = new cc.Node();
        row.addChild(sl, 1);
        this._sl = { node: sl, f: 0, geo: [
            { x: S.x - R[0], y0: S.y0 - R[1], y1: S.y1 - R[1], top: S.top, knob: S.knob },
            { x: S.xArm - R[0], y0: S.y0 - R[1], y1: S.y1Arm - R[1], top: S.topArm, knob: S.knob * 0.91 }
        ] };
        this._sl.x = this._sl.geo[0].x; this._sl.y0 = this._sl.geo[0].y0; this._sl.y1 = this._sl.geo[0].y1;
        if (has('pkf_tb_sl_track')) {
            // ranh: vien nhin thay S.w x (top - S.bot) (mockup 15 x 232 px); ruot cam keo tu day len num
            var fm = TonkUi.IMG.pkf_tb_sl_fill.m, fq = PX * (TonkUi.IMG.pkf_tb_sl_fill.s || 1);
            this._sl.q = fq;
            this._sl.tracks = [];
            for (i = 0; i < 2; i++) {
                var gq = this._sl.geo[i], tr = PF.frameSp('pkf_tb_sl_track', S.w, gq.top - S.bot);
                tr.setPosition(gq.x + tr.getPositionX(), (gq.top + S.bot) / 2 - R[1] + tr.getPositionY());
                tr.setVisible(i === 0);
                sl.addChild(tr, 0);
                this._sl.tracks.push(tr);
            }
            this._sl.fw = S.w + (fm[0] + fm[2]) * fq;
            this._sl.fb = S.bot - R[1] - fm[3] * fq;          // day ruot (tinh ca le duoi)
            this._sl.fdx = (fm[2] - fm[0]) * fq / 2;
            this._sl.fill = PF.slice9('pkf_tb_sl_fill', this._sl.fw, 20);
            this._sl.fill.setAnchorPoint(0.5, 0);
            this._sl.fill.setPosition(this._sl.x + this._sl.fdx, this._sl.fb);
            sl.addChild(this._sl.fill, 1);
            this._sl.knob = PF.img('pkf_tb_sl_knob');
            this._sl.k0 = this._sl.knob.getScale() / PF.visSize('pkf_tb_sl_knob').w;
            this._sl.knob.setScale(this._sl.k0 * S.knob);
            sl.addChild(this._sl.knob, 3);
        } else {
            this._sl.knob = new cc.Node();
            sl.addChild(this._sl.knob, 3);
        }
        // so canh num (mockup pk_raise: the kinh den "20" ben PHAI num)
        var nb = new cc.Node();
        nb.setCascadeOpacityEnabled(true);
        if (has('pkf_tb_t_dark')) nb.addChild(PF.frameSp('pkf_tb_t_dark', S.badgeW, S.badgeH), 0);
        nb._t = T('', 10.5, { black: true, color: WHITE, shadowColor: cc.color(0, 0, 0) });
        nb.addChild(nb._t, 1);
        nb.setString = function (v) { nb._t.setString(v); nb._t.setScale(1); PF.fit(nb._t, S.badgeW - 5); };
        row.addChild(nb, 5);              // tren nut muc: num o thap thi the so de len mep nut MIN

        this._sl.num = nb;
        nb.setVisible(false);
        this._slSet(0);
        // keo num: cham vung cot thanh keo (rong 30 du) -> nap so theo do cao
        var lsn = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                if (!row.isVisible() || !self._raiseLive) return false;
                for (var p = row; p; p = p.getParent()) if (!p.isVisible()) return false;
                var q = row.convertToNodeSpace(touch.getLocation());
                var hw = G.slider.hitW || 16;
                if (Math.abs(q.x - self._sl.x) > hw || q.y < self._sl.y0 - 18 || q.y > self._sl.y1 + 18) return false;
                self._slDrag(q.y);
                return true;
            },
            onTouchMoved: function (touch) { self._slDrag(row.convertToNodeSpace(touch.getLocation()).y); },
            onTouchEnded: function () { snd('click'); }
        });
        cc.eventManager.addListener(lsn, row);
        row.setVisible(false);
    };

    /** Dat num thanh keo o ty le f (0 = MIN, 1 = ALL IN). */
    M._slSet = function (f) {
        var s = this._sl;
        if (!s) return;
        f = Math.max(0, Math.min(1, f));
        s.f = f;
        var y = s.y0 + (s.y1 - s.y0) * f;
        s.knob.setPosition(s.x, y);
        if (s.fill) {
            // ruot cam tu day ranh toi tam num (toi thieu = hai dau tron cua anh)
            var q = s.q || PX, h = Math.max(22, y - s.fb + 4);
            s.fill.setContentSize(cc.size(s.fw / q, h / q));
            s.fill.setPositionX(s.x + s.fdx);
        }
        s.num.setPosition(s.x + G.slider.badge[0], y + G.slider.badge[1]);
    };

    /** Keo num toi do cao y (toa do cot): nap so tien theo ty le giua raiseMin .. raiseMax (lam tron theo mu lon). */
    M._slDrag = function (y) {
        var st = this.state;
        if (this.busy || !st || st.actor !== 0) return;
        var L = st.legal(0);
        if (!L || !L.raiseMin) return;
        var s = this._sl, f = (y - s.y0) / (s.y1 - s.y0);
        f = Math.max(0, Math.min(1, f));
        var v = L.raiseMin + (L.raiseMax - L.raiseMin) * f;
        var bb = Math.max(1, this.bb | 0);
        v = (f >= 0.999) ? L.raiseMax : Math.max(L.raiseMin, Math.min(L.raiseMax, Math.round(v / bb) * bb));
        this._armRaise(v | 0, f);
    };

    /** Nap so tien to: dau bang + nut RAISE doi chu, num ve dung cho. */
    M._armRaise = function (v, f) {
        var st = this.state, L = st ? st.legal(0) : null;
        if (!L || !L.raiseMin) return;
        this._raiseArm = v;
        if (f === undefined) f = (L.raiseMax > L.raiseMin) ? (v - L.raiseMin) / (L.raiseMax - L.raiseMin) : 1;
        var all = (v >= L.raiseMax);
        this._raiseLayout(true);
        this._slSet(f);
        this._pkHead(all ? 'ALL IN' : (st.curBet === 0 ? 'BET' : 'RAISE TO'), PF.commas(v));
        this._sl.num.setString('' + PF.commas(v));
        this._sl.num.setVisible(true);
        var lab = all ? 'ALL IN ' + PF.commas(v) : (st.curBet === 0 ? 'BET ' : 'RAISE TO ') + PF.commas(v);
        this._btns.raise.setLabel(lab);
        // muc dang nap (trung so tien voi nut nao) -> chu trang co bong (mockup pk_raise: POT sang)
        var pick = this._pkPresetOf(v);
        for (var q = 0; q < this._raiseBtns.length; q++) {
            var rb = this._raiseBtns[q];
            if (rb._allin) continue;
            var on = (q === pick);
            rb.lb.setColor(on ? WHITE : PRESET_TXT);
            if (rb._sh) rb._sh.setVisible(on);
        }
        // nut RAISE nhip sang moi bam xac nhan
        var vis = this._btns.raise.vis;
        vis.stopAllActions();
        vis.setScale(1);
        vis.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.35, 1.06), cc.scaleTo(0.35, 1))));
    };

    /** Bo nap (doi luot / dong cot): nut RAISE ve chu goc, dau bang an. */
    M._disarmRaise = function () {
        this._raiseArm = 0;
        if (this._btns && this._btns.raise && this._btns.raise.vis) { this._btns.raise.vis.stopAllActions(); this._btns.raise.vis.setScale(1); }
        this._raiseLayout(false);
        if (this._sl) { this._sl.num.setVisible(false); this._slSet(0); }
        if (this._raiseBtns) {
            for (var q = 0; q < this._raiseBtns.length; q++) {
                var rb = this._raiseBtns[q];
                if (rb._allin) continue;
                rb.lb.setColor(PRESET_TXT);
                if (rb._sh) rb._sh.setVisible(false);
            }
        }
    };

    /** Dau bang "RAISE TO" trang + so vang, can giua trong the kinh (mockup pk_raise). */
    M._pkHead = function (word, num) {
        var hd = this._raiseHead, P = G.preset;
        hd._a.setString(word);
        hd._b.setString(num);
        hd._a.setScale(1);
        hd._b.setScale(1);
        var gap = 3.5, wa = hd._a.getContentSize().width, wb = hd._b.getContentSize().width, tw = wa + gap + wb, k = 1;
        if (tw > P.headW - 12) k = (P.headW - 12) / tw;
        hd._a.setScale(k);
        hd._b.setScale(k);
        hd._a.setPosition(-tw * k / 2, 0.6);
        hd._b.setPosition(-tw * k / 2 + (wa + gap) * k, 0.6);
    };

    /** So tien 4 nut muc theo PokerTable._raiseAmounts (0 MIN, 1 1/2 POT, 2 POT, 3 ALL IN); chua toi luot thi null. */
    M._pkPresetVals = function () {
        var st = this.state, L = st ? st.legal(0) : null;
        return (L && L.raiseMin) ? this._raiseAmounts(L) : null;
    };

    /** Nut muc (0 MIN, 1 1/2 POT, 2 POT) co so tien dung bang v; khong co thi -1. */
    M._pkPresetOf = function (v) {
        var vals = this._pkPresetVals ? this._pkPresetVals() : null;
        if (!vals) return -1;
        for (var i = 0; i < 3; i++) if (vals[i] === v) return i;
        return -1;
    };

    /** Vi tri 4 nut cot raise: co dau bang thi nen xuong (mockup pk_raise), khong thi deu (pk_table). */
    M._raiseLayout = function (armed) {
        if (!this._raiseBtns) return;
        var P = G.preset, R = G.rpanel, i;
        armed = !!armed;
        for (i = 0; i < this._raiseBtns.length; i++) {
            var b = this._raiseBtns[i], ys = armed ? P.yArm : P.y;
            var bx = !armed ? P.x : (b._allin ? P.allinXArm : P.xArm);
            var bw = !armed ? P.w : (b._allin ? P.allinWArm : P.wArm);
            if (b.setSize) b.setSize(bw, P.h);
            b.setPosition(bx - R[0], ys[b._slot] - R[1]);
        }
        if (this._rpan && this._rpan.length === 2) { this._rpan[0].setVisible(!armed); this._rpan[1].setVisible(armed); }
        var s = this._sl;
        if (s && s.geo) {
            var gq = s.geo[armed ? 1 : 0];
            s.x = gq.x;
            s.y0 = gq.y0;
            s.y1 = gq.y1;
            if (s.tracks) { s.tracks[0].setVisible(!armed); s.tracks[1].setVisible(armed); }
            if (s.k0) s.knob.setScale(s.k0 * gq.knob);
        }
        this._raiseHead.setVisible(armed);
        this._raiseHead.setPosition(P.head[0] - R[0], P.head[1] - R[1]);
    };

    M._layout = function (topPad) {
        this.topPad = topPad || 0;
        var W = cc.winSize.width, H = cc.winSize.height, i;
        this.W = W; this.H = H;
        if (this._tgClose) this._tgClose.setPosition(this._pkX(G.menu[0], 0), G.menu[1]);
        this.us = 1;
        this.midS = G.midS;
        this.midY = G.slots.y;
        this.handS = G.cards.S;
        this.handY = G.cards.a[1];
        this.oppS = G.backS;
        this.lineY = G.line[1];
        this.toastY = G.line[1];
        this.btnY = G.btn.y;
        this.boardStep = G.slots.x[1] - G.slots.x[0];
        this.boardX0 = this._pkX(G.slots.x[0]);
        for (i = 0; i < 5; i++) {
            this._pkSlotFit(this._slots[i]);
            this._slots[i].setPosition(this._pkX(G.slots.x[i]), G.slots.y);
            this._slots[i].setVisible(!!this._slotsOn);
        }
        this._stockSp.setScale(this.midS);
        this._stockSp.setPosition(this._pkX(G.slots.x[2]), G.slots.y);
        for (i = 0; i < this._seat.length; i++) this._seat[i].relayout();
        this._topSeat = -1;
        for (i = 0; i < this.n; i++) {
            var sv = this._seat[i];
            this._betLb[i].setPosition(sv.betX, sv.betY);
        }
        this._potCX = this._pkX(G.pot[0]);
        this._potNode.setPosition(this._potCX, G.pot[1]);
        this._potPile.setPosition(this._pkX(G.pile[0]), G.pile[1]);
        this._potDraw(this._potShown | 0);
        this._lb.myHand.setPosition(this._pkX(G.hand[0]), G.hand[1]);
        this._tgCoinTopRight();
        this._infoX = 10; this._infoTop = 262; this._infoW = 190;
        this._tgInfoLeft(this._infoRows(), 0);
        var B = G.btn;
        this._btns.fold.setPosition(this._pkX(B.x[0], 1), B.y);
        this._btns.call.setPosition(this._pkX(B.x[1], 1), B.y);
        this._btns.raise.setPosition(this._pkX(B.x[2], 1), B.y);
        this._btns.peek.setPosition(this._pkX(G.peek[0], 1), G.peek[1]);
        this._raiseRow.setPosition(this._pkX(G.rpanel[0], 1), G.rpanel[1]);
        this._raiseLayout(!!this._raiseArm);
        // bai bay tu TAY DEALER (npc.dealFrom), khong co dealer thi tu khay giua tren
        var df = (this._dealer && this._dealer.dealFrom) ? this._dealer.dealFrom() : cc.p(this._pkX(386.6), 358.2);
        this.stockX = df.x;
        this._tgDealDY = df.y - this.midY;
        this._tgDealS = 0.32;
        this._tgDeckN = 2 * this.n + 5;
        this._pkEmoPos();
        if (this.state) this._syncAll(0);
    };

    /* == emoji ================================================================ */

    /** Nut emoji (mat cuoi vang Codex) TRAI vong avatar minh (anh doi 05/11, mockup de tren-phai - de vao 2 la). */
    M._emoInit = function () {
        var self = this;
        if (this._emoBtn && this._emoBtn.getParent()) this._emoBtn.removeFromParent(true);
        this._emoBtn = PF.pill(this, 'pkf_tb_emoji', '', G.emojiD, G.emojiD, function () { self._emoPick(); }, { z: 52 });
        this._pkEmoPos();
    };
    M._pkEmoPos = function () {
        if (!this._emoBtn) return;
        this._emoBtn.setPosition(this._pkX(G.emoji[0]), G.emoji[1]);
    };

    /**
     * Emoji trong BONG BONG trang vien vang (to ip_tags) canh avatar, duoi chi vao avatar; bung ra tu dau duoi, lac nhe,
     * mo di. Ghe ben phai lat anh.
     */
    /**
     * 05/11 (anh: "Box chat cua tat ca nguoi choi cho to ra hon va can dam bao ko roi ra ngoai man hinh"): bong bong Codex
     * moi (bubble_e rong cho emoji / bubble 3 cham khi bot nghi, 245 x 205 px s 0,4). BUB = dau DUOI + tam LONG (du so tam
     * anh, y len, o co tu nhien) + nua co long. Node dat TAI dau duoi (sat vong avatar) -> no ra tu dau duoi; huong uu
     * tien theo ghe (BUB_PREF), long cham mep man (le 6 du) thi lat ngang / doc - dung cho man 889 lan 1111.
     */
    var BUB = { tip: [-17.4, -21.0], body: [-0.1, 1.7], half: [25.3, 19.0] };
    // [huong x, huong y, lech dau duoi theo x / y (x d avatar)]: REX / NAOMI (mep tren) dat NGANG avatar, phia KHONG co la
    // bai (REX phai, NAOMI trai) -> khong de bang ten / vi; minh + LEO tren-phai
    var BUB_PREF = { me: [1, 1, 0.38, 0.38], leo: [1, 1, 0.45, 0.45], rex: [1, 1, 0.5, -0.2], naomi: [-1, 1, 0.5, -0.2] };
    var EMO_BUB = { k: 1.45, size: 40, think: 0.85 };
    M._pkBubble = function (sv, key, K, z) {
        var pr = BUB_PREF[sv.side] || [1, 1, 0.45, 0.45], fx = pr[0], fy = pr[1], d = sv.g.d, i;
        var tx = 0, ty = 0, cx, cy, hw = BUB.half[0] * K, hh = BUB.half[1] * K;
        for (i = 0; i < 4; i++) {
            tx = sv.ax + fx * pr[2] * d;
            ty = sv.ay + fy * pr[3] * d;
            cx = tx + (BUB.body[0] - BUB.tip[0]) * fx * K;
            cy = ty + (BUB.body[1] - BUB.tip[1]) * fy * K;
            var badX = cx - hw < 6 || cx + hw > this.W - 6, badY = cy - hh < 6 || cy + hh > this.H - 6;
            if (!badX && !badY) break;
            if (badX) fx = -fx;
            if (badY) fy = -fy;
        }
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        node.setPosition(tx, ty);
        var b = PF.img(key), bs = b.getScale() * K;
        b.setScaleX(bs * fx);
        b.setScaleY(bs * fy);
        b.setPosition(-BUB.tip[0] * fx * K, -BUB.tip[1] * fy * K);
        node.addChild(b, 0);
        node._c = cc.p((BUB.body[0] - BUB.tip[0]) * fx * K, (BUB.body[1] - BUB.tip[1]) * fy * K);
        node._f = fx;
        this.addChild(node, z);
        return node;
    };
    M._emoShow = function (seat, key) {
        if (!has('pkf_tb_bubble')) return TgKit.table._emoShow.call(this, seat, key);
        var sv = this._seat ? this._seat[seat] : null;
        if (!sv || !TonkUi.IMG['emo_' + key]) return;
        if (sv.on === false) return;
        if (sv._emo) {
            try { if (sv._emo.getParent()) sv._emo.removeFromParent(true); } catch (e) { cc.log('POKER: emoji cu da huy'); }
            sv._emo = null;
        }
        sv._emoLast = key;
        var node = this._pkBubble(sv, has('pkf_tb_bubble_e') ? 'pkf_tb_bubble_e' : 'pkf_tb_bubble', EMO_BUB.k, CardTable.Z_HUD - 1);
        var fx = node._f;
        var ic = TonkUi.icon('emo_' + key, EMO_BUB.size, EMO_BUB.size);
        ic.setPosition(node._c.x, node._c.y);
        node.addChild(ic, 1);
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

    /* == ghep tran ============================================================ */

    /** Doi ten / avatar 3 doi thu theo bo 24 mat FINAL TABLE (ten di theo mat) roi ghep tran nhu cu. */
    M._newMatch = function () {
        var self = this, i;
        this.state = new PokerState(this.seed, this.rules);
        var pers = CardBot.pickPersonas(this.n - 1, this.seed);
        this.bots = [null];
        for (i = 1; i < this.n; i++) this.bots.push(new PokerBot(this.level, this.seed ^ (0x5eed * i), pers[i - 1]));
        this.net = [];
        for (i = 0; i < this.n; i++) this.net.push(0);
        this.handInMatch = 0;
        this.edgeLeft = 1;
        var pool = PF.avPool ? PF.avPool() : PF.AV_POOL;
        this.avPool = pool;
        var first = !this._tgIds;
        var id = TgKit.rejoinIdentities(this._tgIds, this.seed, this.n, pool);
        for (i = 1; i < this.n; i++) id.names[i] = PF.avName(id.avKeys[i]) || id.names[i];
        this._tgIds = id;
        this.names = id.names;
        this.avKeys = id.avKeys;
        TonkUi.setAvatars(id.avKeys);
        for (i = 1; i < this.n; i++) {
            this._seat[i].setAvatar(id.avKeys[i]);
            this._seat[i].setName(this.names[i]);
        }
        this._syncSeats();
        this._tgMatchmake(first ? TgKit.pickJoiners(this.n) : id.changed, function () { self._startHand(); });
    };

    /**
     * Tim nguoi (TgKit._tgMatchmake): TgKit AN bang ten + vi cua ghe dang tim, chi con avatar tron quay. 05/11 (anh:
     * "Khi finding player, chi thay avatar tron, ko thay khung avatar dau"): FINAL TABLE giu nguyen KHUNG ghe (vong vang
     * + bang ten + bang xu - mot anh namePlate), bang ten ghi FINDING + cham chay (sv.setName), avatar tam quay trong
     * vong; chu "FINDING PLAYERS..." canh ghe cua TgKit (thua, de len khung ghe to) an di. Tim xong TgKit tu tra lai.
     */
    M._tgMatchmake = function (seats, cb) {
        var kids0 = this.getChildren().slice(), i;
        TgKit.table._tgMatchmake.call(this, seats, cb);
        if (!seats || !seats.length || !this._seat) return;
        var kids = this.getChildren();
        for (i = 0; i < kids.length; i++) {
            var c = kids[i];
            if (kids0.indexOf(c) >= 0 || !c.getString) continue;
            if (/^FINDING PLAYERS/.test('' + c.getString())) { c.stopAllActions(); c.setVisible(false); }
        }
        for (i = 0; i < seats.length; i++) {
            var sv = this._seat[seats[i]];
            if (!sv) continue;
            if (sv.namePlate) sv.namePlate.setVisible(true);
            if (sv.name) sv.name.setVisible(true);
        }
    };

    /** Tim duoc nguoi: avatar nay + vong song cyan loe ra, bang ten noi len; dealer cuoi chao. */
    M._tgFoundFx = function (sv) {
        if (!sv || !sv.avatar) return;
        var s0 = sv._avS || sv.avatar.getScale() || 1;
        sv.avatar.stopAllActions();
        sv.avatar.setScale(s0);
        sv.avatar.runAction(cc.sequence(cc.scaleTo(0.14, s0 * 1.25).easing(cc.easeOut(2)),
                                        cc.scaleTo(0.22, s0).easing(cc.easeBackOut())));
        PF.fx.shock(this, sv.ax, sv.ay, 47, 0.5 * (sv.k || 1), 0, COL.turn);
        if (sv.name) this._tgPopIn(sv.name);
        if (this._dealer && this._dealer.react) this._dealer.react('smile');
    };

    /* == dong ho: vong cyan -> ho phach -> do ngay tren vong avatar ============ */

    /**
     * Cu FOCUS luc sang luot (anh 06/11: "co anh sang phong ra de focus tam mat nhu cac game khac, sau do avatar va khung
     * dung im, vong tron thoi gian quay"; mau TgKit 16/09 "vanh sang lan toa ra tu avatar hai lan"): quang sang loe SAU
     * avatar + HAI vanh sang loang ra tu MEP vanh avatar (D -> k x D) roi tat. Node roi tu huy - avatar / vanh khong doi co.
     * Co tuyet doi nhu sv.turn: anh vong 264 px, duong sang o ~0,88 ban kinh.
     */
    var FOCUS = { k: 2.2, t: 0.6, gap: 0.24, op: 255, ringIn: 0.88, glowK: 1.9, glowOp: 205, col: cc.color(236, 252, 255) };
    M._pkFocus = function (sv) {
        var D = (sv.g.d + 12) * 1.04, x = sv.ax, y = sv.ay;
        var rw = TonkUi.IMG.pkf_fx_ring.w * FOCUS.ringIn;
        // 09/11: node focus tu huy (removeSelf) -> lan sau cua CUNG ghe goi getParent len native da xoa = JSB nem 'Invalid
        // Native Object' giua _clockStart -> ghe dung im (goc treo luot Spades / Hearts). Bo qua node da huy + try/catch.
        if (sv._focus) for (var j = 0; j < sv._focus.length; j++) {
            var fo = sv._focus[j];
            if (cc.sys && cc.sys.isObjectValid && !cc.sys.isObjectValid(fo)) continue;
            try { if (fo.getParent()) fo.removeFromParent(true); } catch (e) {}
        }
        sv._focus = [];
        var gl = PF.fx.additive(PF.img('pkf_fx_orb')), gs = D * FOCUS.glowK / TonkUi.IMG.pkf_fx_orb.w;
        gl.setColor(FOCUS.col);
        gl.setPosition(x, y);
        gl.setScale(gs * 0.7);
        gl.setOpacity(0);
        this.addChild(gl, sv.z - 2);
        gl.runAction(cc.sequence(cc.spawn(cc.fadeTo(0.12, FOCUS.glowOp), cc.scaleTo(0.3, gs).easing(cc.easeSineOut())),
                                 cc.delayTime(0.15), cc.fadeOut(0.45), cc.removeSelf()));
        sv._focus.push(gl);
        for (var i = 0; i < 2; i++) {
            var r = PF.fx.additive(PF.img('pkf_fx_ring'));
            r.setColor(FOCUS.col);
            r.setPosition(x, y);
            r.setScale(D / rw);
            r.setOpacity(0);
            this.addChild(r, sv.z + 4);
            r.runAction(cc.sequence(cc.delayTime(i * FOCUS.gap), cc.fadeTo(0.04, FOCUS.op),
                cc.spawn(cc.scaleTo(FOCUS.t, D * FOCUS.k / rw).easing(cc.easeSineOut()),
                         cc.sequence(cc.delayTime(FOCUS.t * 0.3), cc.fadeOut(FOCUS.t * 0.7))),
                cc.removeSelf()));
            sv._focus.push(r);
        }
    };

    M._clockStart = function (seat, dur) {
        this._clockStop();
        if (!this._seat || !this._seat[seat]) return;
        this._clk = { seat: seat, dur: dur, left: dur, t: 0 };
        var sv = this._seat[seat];
        sv.clkProg.setVisible(true);
        sv.clkNum.setVisible(true);         // 05/11: so giay giua avatar (_clockStop vua tra _clkSecs / _numK = -1)
        sv._tickLast = -1;
        sv._ringK = -1; sv._ringOp = -1; sv._turnK = -1;     // 09/11: luot moi day lai mau / do mo vong + vanh
        this._clockDraw(1, dur);
        // 05/11 (anh: avatar DUNG YEN khi dem gio - luat so giay giua avatar): bo nhip phong avatar x1,1 luc sang luot; vanh
        // cyan + song xung kich da bao den luot ai
        if (!sv._avS) sv._avS = sv.avatar.getScale() || 1;
        sv.avatar.stopAllActions();
        sv.avatar.setScale(sv._avS);
        sv.setTurn(true);
        this._pkFocus(sv);
        // bot dang nghi: bong bong "..." trang canh avatar (mockup pk_botturn)
        if (!sv.me && has('pkf_tb_bubble')) {
            if (sv.bubble && sv.bubble.getParent()) sv.bubble.removeFromParent(true);
            var b = this._pkBubble(sv, 'pkf_tb_bubble', EMO_BUB.think, PokerTable.Z_LABEL + 6);
            sv.bubble = b;
            b.setOpacity(0);
            b.runAction(cc.sequence(cc.delayTime(0.3), cc.fadeIn(0.15),
                cc.callFunc(function () {
                    b.runAction(cc.repeatForever(cc.sequence(cc.moveBy(0.5, 0, 2.5).easing(cc.easeSineInOut()),
                                                             cc.moveBy(0.5, 0, -2.5).easing(cc.easeSineInOut()))));
                })));
        }
    };

    M._clockStop = function () {
        this._clk = null;
        if (!this._seat) return;
        for (var i = 0; i < this._seat.length; i++) {
            var sv = this._seat[i];
            if (!sv) continue;
            if (sv._avS) { sv.avatar.stopAllActions(); sv.avatar.setScale(sv._avS); }
            sv.clkBase.setVisible(false);
            sv.clkProg.stopAllActions();
            if (sv._clkS) sv.clkProg.setScale(sv._clkS);
            sv.clkProg.setVisible(false);
            sv.clkNum.setVisible(false);
            numReset(sv.clkNum);
            sv._clkSecs = -1;
            sv._numK = -1;
            sv.setTurn(false);
            if (sv.bubble) { if (sv.bubble.getParent()) sv.bubble.removeFromParent(true); sv.bubble = null; }
        }
    };

    /**
     * Vong dem nguoc ngay tren vong avatar; giay cuoi (CLOCK_WARN_SEC) nhap nhay, luot minh tic tac.
     * 06/11 (anh, LUAT CHUNG game bai: "vong quay dem nguoc o avatar: luon xanh la cay, chuyen dan ve do, so dem nguoc giua
     * avatar, mau chuyen nhu mau vong"): 1 vong trang nhuom LIEN TUC xanh la -> vang -> do (ringCol) - truoc: 3 vong nhay bac
     * cyan / ho phach / do. Vanh sang den luot + so giay giua avatar cung mau vong; so: setString CHI khi giay doi, giay cuoi
     * moi lan doi so loe trang + lop toi ung do (numFlash). Avatar / vong dung yen.
     */
    M._clockDraw = function (f, rem) {
        var c = this._clk;
        if (!c) return;
        if (f < 0) f = 0; else if (f > 1) f = 1;
        var sv = this._seat[c.seat];
        if (!sv) return;
        // 09/11 (crash Spades - rac moi khung): khong cap phat moi khung - mau ghi vao object dung san, sprite vong giu san
        // (sv.clkSpr), setColor (vong + vanh den luot) / setOpacity xuong engine CHI KHI doi.
        var pt = sv.clkPT && sv.clkPT[0], col = ringCol(f), ck = col.r * 65536 + col.g * 256 + col.b;
        var warn = rem <= TgKit.CLOCK_WARN_SEC;
        if (pt) {
            pt.setPercentage(f * 100);
            if (sv._ringK !== ck) { sv._ringK = ck; (sv.clkSpr || pt.getSprite()).setColor(col); }
            var blink = warn && (Math.sin(c.t * 2 * Math.PI * TgKit.CLOCK_BLINK_HZ) <= 0), op = blink ? 120 : 255;
            if (sv._ringOp !== op) { sv._ringOp = op; pt.setOpacity(op); }
        }
        if (sv.turn && sv._turnK !== ck) { sv._turnK = ck; sv.turn.setColor(col); }
        // so giua avatar cung mau vong; giay cuoi thi numFlash tu tint ve mau vong luc do (khong cat nhip loe)
        if (!warn && sv._numK !== ck) { sv._numK = ck; numColor(sv.clkNum, col); }
        var secs = Math.max(0, Math.ceil(rem));
        if (sv._clkSecs !== secs) {
            sv._clkSecs = secs;
            sv.clkNum.setString('' + secs);
            if (warn && secs > 0) {
                numFlash(sv.clkNum, col);
                if (sv.me && sv._tickLast !== secs) { sv._tickLast = secs; snd('tick'); }
            }
        }
    };

    /* == dong luot ============================================================ */

    /**
     * Dong duoi la chung (mockup "YOUR TURN - CALL 5, RAISE OR FOLD"): ten / YOUR TURN mau rieng (YOUR TURN = cyan luat
     * 23, ten nguoi = TRANG), phan con lai trang; doan sau dau " - " cuoi cau thang (vd "FLUSH - KING HIGH") to VANG
     * khi la cau ket van. '...' o duoi thi cham chay.
     */
    M._setTurnLine = function (name, rest, col) {
        if (!this._lbTurn) return;
        rest = rest || '';
        name = name || '';
        var nameCol = (name === 'YOUR TURN') ? COL.turn : WHITE;
        var hi = '';
        // "REX WINS WITH FLUSH - KING HIGH": vang doan cuoi (mockup pk_botwin_f)
        var m = /^(.* WINS? WITH .*?)( - .*)$/.exec(name + rest);
        if (m && !name) { rest = m[1]; hi = m[2]; }
        var lbN = this._lbTurnName, lbR = this._lbTurn, lbH = this._lbTurnHi;
        lbR.stopAllActions();
        var dots = /\.\.\.$/.test(rest);
        var base = dots ? rest.slice(0, -3) : rest;
        lbN.setString(name);
        lbN.setColor(nameCol);
        lbN.setVisible(!!name);
        lbR.setString(rest);
        lbR.setColor(WHITE);
        lbH.setString(hi);
        lbH.setVisible(!!hi);
        var k = 1, wn = name ? lbN.getContentSize().width : 0, wr = lbR.getContentSize().width,
            wh = hi ? lbH.getContentSize().width : 0, tot = wn + wr + wh;
        if (tot > G.lineW) k = G.lineW / tot;
        lbN.setScale(k); lbR.setScale(k); lbH.setScale(k);
        var x0 = this._pkX(G.line[0]) - tot * k / 2, y = G.line[1];
        lbN.setPosition(x0, y);
        lbR.setPosition(x0 + wn * k, y);
        lbH.setPosition(x0 + (wn + wr) * k, y);
        if (dots) {
            var n = 0;
            lbR.runAction(cc.repeatForever(cc.sequence(cc.callFunc(function () {
                n = (n + 1) % 4;
                lbR.setString(base + ['', '.', '..', '...'][n]);
            }), cc.delayTime(0.35))));
        }
    };
    M._pkLineShow = function (on) {
        if (this._lbTurn) { this._lbTurn.setVisible(!!on); this._lbTurnName.setVisible(!!on && !!this._lbTurnName.getString()); }
        if (this._lbTurnHi) this._lbTurnHi.setVisible(!!on && !!this._lbTurnHi.getString());
    };

    /* == dong bo hinh ========================================================= */

    /** Nut + cot raise + PEEK hien / an cung nhau (TgKit._tgHandLive). */
    M._tgHandLive = function (on) {
        this._handLive = !!on;
        var k;
        for (k in this._btns) if (this._btns.hasOwnProperty(k) && this._btns[k].setVisible) this._btns[k].setVisible(!!on);
        if (!on && this._raiseRow) { this._raiseRow.setVisible(false); this._raiseLive = false; }
        if (this._emoBtn) this._emoBtn.setVisible(true);
    };

    /**
     * Anh vien o (slot.webp 105 x 134 px) co mep TRONG vien vang o x 9..94, y 9..124 px (do alpha > 128, y xuong) - lech
     * tam anh 1 / 0,5 px va ti le 85:115 khac la 72:101 -> gian rieng ngang / doc cho long vien = la (CardSprite x midS)
     * + 2 x gap, roi doi anh cho tam long vien trung tam la (vien day ~5 px x ~0,62 = 3 du, gan deu 4 canh).
     */
    var SLOT = { inner: [9, 9, 94, 124], gap: 1.2 };
    M._pkSlotFit = function (sl) {
        var im = sl && sl._img;
        if (!im) return;
        var cs = im.getContentSize(), a = SLOT.inner;
        var sx = (CardSprite.W * this.midS + 2 * SLOT.gap) / (a[2] - a[0]);
        var sy = (CardSprite.H * this.midS + 2 * SLOT.gap) / (a[3] - a[1]);
        im.setScaleX(sx);
        im.setScaleY(sy);
        im.setPosition((cs.width / 2 - (a[0] + a[2]) / 2) * sx, -(cs.height / 2 - (a[1] + a[3]) / 2) * sy);
    };

    M._showDeck = function (on) {
        var i;
        this._slotsOn = !on;
        this._stockSp.setVisible(false);
        this._stockGlow.setVisible(false);
        for (i = 0; i < 5; i++) {
            var sl = this._slots[i];
            if (!sl) continue;
            sl.stopAllActions();
            if (on) { sl.setVisible(false); continue; }
            if (!sl._s0) sl._s0 = sl.getScale();
            var s0 = sl._s0;
            sl.setVisible(true);
            sl.setOpacity(0);
            sl.setScale(s0 * 0.7);
            sl.runAction(cc.sequence(cc.delayTime(0.08 + i * 0.06),
                                     cc.spawn(cc.fadeIn(0.18), cc.scaleTo(0.22, s0).easing(cc.easeBackOut()))));
        }
    };

    M._syncBoard = function (dur) {
        var st = this.state, i;
        var nShow = st.isHandOver() ? st.shown
                  : Math.min(st.shown, PokerDefs.BOARD_AT[this._streetShown | 0] | 0);
        var dl = this._dealer, df = (dl && dl.dealFrom) ? dl.dealFrom() : cc.p(this.W / 2, this.midY + 90);
        for (i = 0; i < nShow; i++) {
            var id = st.board[i], old = this.sp[id], bx = this._pkX(G.slots.x[i]), bz = PokerTable.Z_CARD + 10 + i;
            // la dang bay tu tay dealer: de yen (chi giu khoi bi _reap), cham ban moi lat
            if (old && old._pkDeal && old.getParent()) { this._want[id] = 1; continue; }
            var fresh = !old;
            if (fresh && dur > 0 && dl && dl.dealTo) {
                // 05/11 (muc 8): la chung moi = moi la MOT cu vung tay XUONG cua dealer, la up roi tay dung luc, bay
                // xuong o roi lat (flop 3 la noi duoi nhau, turn / river 1 la)
                var sp = this._put(id, bx, G.slots.y, this.midS, false, bz, 0);
                sp.setVisible(false);
                sp._pkDeal = true;
                this._pkBoardDeal(sp, bx, i);
                if (i === nShow - 1 && dl.react) dl.react('nod');
                continue;
            }
            this._put(id, bx, G.slots.y, this.midS, true, bz, dur, df.x, df.y);
            if (fresh && dur > 0) snd('flip', i);
        }
        var p = st.pot(), b = 0;
        for (i = 0; i < this.n; i++) b += this._betShow ? (this._betShow[i] | 0) : (st.bets ? (st.bets[i] | 0) : 0);
        if (this._potHold) { this._potDraw(this._potShown | 0); return; }
        if (this._potShown === undefined || this._potShown > p || this._potShown < p - b) this._potTo(p - b);
        else this._potDraw(this._potShown);
    };

    /** Hai la tay TO ben phai avatar minh, nghieng nhu mockup; ten bo trong bang kinh den. */
    M._syncHand = function (dur) {
        var st = this.state, h = st.hole[0], i;
        var C = G.cards, pos = [C.a, C.b];
        for (i = 0; i < 2; i++) {
            var sp = this._put(h[i], this._pkX(pos[i][0]), pos[i][1], C.S, true, PokerTable.Z_CARD + 40 + i, dur,
                               this.W / 2, this.midY);
            sp.stopActionByTag(TAG_ROT);
            if (dur > 0) { var ra = cc.rotateTo(dur, pos[i][2]); ra.setTag(TAG_ROT); sp.runAction(ra); }
            else sp.setRotation(pos[i][2]);
            sp.setDim(!!(this._foldDim && this._foldDim[0]));
        }
        var s;
        if (st.folded[0]) s = 'FOLDED';
        else if (st.shown >= 3) s = PokerEval.nameLong(PokerState.best(h.concat(st.board.slice(0, st.shown))));
        else {
            var a = h[0] % 13, b = h[1] % 13;
            s = (a === b) ? 'PAIR OF ' + PokerDefs.RANK_CH[a] + 'S' :
                ((((h[0] / 13) | 0) === ((h[1] / 13) | 0)) ? 'SUITED' : 'HIGH CARD');
        }
        this._lb.myHand.setString(s);
        // ten bo dat ngay ben phai la thu hai (mockup): bang rong theo chu thi tam dich sang phai
        var hx = this._pkX(G.hand[0]) + ((this._lb.myHand._w || 108) - 108.3) / 2;
        this._lb.myHand.setPosition(hx, G.hand[1]);
        this._lb.myHand.setVisible(!!this._myHandOn);
    };

    M._oppCardPos = function (seat) {
        var sv = this._seat[seat];
        return { x: sv.ax + sv.g.cards[0], y: sv.ay + sv.g.cards[1] };
    };

    /** Bot: 2 la up quat nhe canh avatar (phia ngoai); lo (peek / showdown) thi ngua TO hon, cung cho. */
    M._syncOpp = function () {
        var st = this.state, s, i;
        for (s = 1; s < this.n; s++) {
            var arr = this.oppSp[s], p = this._oppCardPos(s), sv = this._seat[s];
            var show = null;
            if (st.result && st.result.shows && st.result.shows[s] &&
                (!this._revealed || this._revealed[s])) show = st.result.shows[s].cards;
            else if (this.peekSeat === s && !st.folded[s]) show = st.hole[s];
            while (arr.length < 2) {
                var ns = new CardSprite(-1, false);
                ns.setScale(G.backS);
                ns.setPosition(p.x, p.y);
                this.addChild(ns, PokerTable.Z_CARD + arr.length);
                arr.push(ns);
            }
            var peek = this.peekSeat === s && !!show && !(st.result && st.result.shows && st.result.shows[s]);
            var S = peek ? G.peekF.S : (show ? G.reveal : G.backS), cw = CardSprite.W * S, dir = sv.dir;
            var step = cw * (show ? 0.78 : 0.62);
            var fp = peek ? this._pkPeekPos(s) : null;
            for (i = 0; i < 2; i++) {
                var sp = arr[i];
                sp.setScale(S);
                sp.setLocalZOrder(PokerTable.Z_CARD + (peek ? 6 : 0) + i);
                var off = (i - 0.5) * step;
                if (peek) sp.moveTo(fp.x + (i - 0.5) * 2 * G.peekF.cdx, fp.y + G.peekF.cdy, 0.2);
                else sp.moveTo(p.x + off, p.y + (show ? 4 : 0), 0.2);
                sp.setRotation(peek ? 0 : (i - 0.5) * (show ? 8 : 10));
                sp.setVisible(true);
                sp.setDim(!!(this._foldDim && this._foldDim[s]));
                if (show) {
                    if (sp.cardId !== show[i]) { sp.setCard(show[i], false); sp.flip(true); }
                    else if (!sp.faceUp) sp.flip(true);
                } else if (sp.faceUp || sp.cardId >= 0) sp.setCard(-1, false);
            }
            // PEEK: khung neon xanh om hai la + the PEEK (mockup pk_peek)
            this._pkPeekFrame(s, peek);
        }
    };

    /** Tam khung PEEK cua ghe s (pk_peek: REX -> lech trai ngoai ghe; NAOMI doi xung; LEO phia tren). */
    M._pkPeekPos = function (s) {
        var sv = this._seat[s], o = G.peekF.pos[sv.side] || [-84.5 * sv.dir, 3.2];
        var x = sv.ax + o[0], y = sv.ay + o[1];
        var sx = PF.safeX();
        x = Math.max(70 + sx, Math.min(this.W - 70 - sx, x));
        y = Math.min(500 - 52, y);
        return { x: x, y: y };
    };

    M._pkPeekFrame = function (s, on) {
        var sv = this._seat[s];
        if (!on) { if (sv._peekF) { if (sv._peekF.getParent()) sv._peekF.removeFromParent(true); sv._peekF = null; } return; }
        if (sv._peekF && sv._peekF.getParent()) return;
        var p = this._pkPeekPos(s), nd = new cc.Node();
        nd.setPosition(p.x, p.y);
        this.addChild(nd, PokerTable.Z_CARD + 5);
        if (has('pkf_pk_frame')) nd.addChild(PF.img('pkf_pk_frame'), 0);
        else {
            var g = PF.fx.additive(PF.img('pkf_fx_cardglow'));
            g.setColor(cc.color(60, 150, 255));
            g.setScaleX(CardSprite.W * G.reveal * 2.1 / (TonkUi.IMG.pkf_fx_cardglow.w * PX) * PX);
            g.setScaleY(CardSprite.H * G.reveal * 1.25 / (TonkUi.IMG.pkf_fx_cardglow.h * PX) * PX);
            nd.addChild(g, 0);
        }
        nd.setScale(0.5);
        nd.runAction(cc.scaleTo(0.25, 1).easing(cc.easeBackOut()));
        sv._peekF = nd;
    };

    /**
     * La lam nen bo cao nhat: VIEN VANG (luat 17: bo thang = vang #FFD23F) thay cho nhuom xanh BEST_COL. Giua van = bo
     * cua MINH; luc so bai = bo cua nguoi dang lat (la khac toi di, la cua bo phong to FOCUS_SCALE).
     */
    M._markBest = function () {
        var st = this.state, i, c, s;
        var on = {}, five = null;
        var sd = this._showSeat;
        if (sd !== undefined && sd !== null && st.result && st.result.shows && st.result.shows[sd]) {
            five = PokerState.best5(st.result.shows[sd].cards.concat(st.board));
        } else if (!st.isHandOver() && st.shown >= 3 && st.hole && st.hole[0] && !st.folded[0]) {
            five = PokerState.best5(st.hole[0].concat(st.board.slice(0, st.shown)));
        }
        var core = five ? PokerState.core5(five) : null;
        if (core) for (i = 0; i < core.length; i++) on[core[i]] = 1;
        var sdOn = (sd !== undefined && sd !== null && !!five);
        var FS = PokerTable.FOCUS_SCALE, mineHole = {};
        if (st.hole && st.hole[0]) { mineHole[st.hole[0][0]] = 1; mineHole[st.hole[0][1]] = 1; }
        var glow = function (sp, hit) {
            if (hit && !sp._pkGlow) sp._pkGlow = PF.fx.cardGlow(sp, GOLD);
            else if (!hit && sp._pkGlow) { if (sp._pkGlow.getParent()) sp._pkGlow.removeFromParent(true); sp._pkGlow = null; }
        };
        for (c in this.sp) {
            var sp = this.sp[c];
            if (!sp) continue;
            var hit = !!on[c] && sp.faceUp;
            glow(sp, hit);
            sp.setScale((mineHole[c] ? this.handS : this.midS) * ((sdOn && hit) ? FS : 1));
            sp.setDim(sdOn ? !hit : (!!mineHole[c] && !!this._foldDim[0]));
        }
        for (s = 1; s < this.n; s++) {
            var arr = this.oppSp[s];
            for (i = 0; arr && i < arr.length; i++) {
                var hit2 = arr[i].faceUp && !!on[arr[i].cardId];
                glow(arr[i], hit2);
                arr[i].setScale((arr[i].faceUp ? G.reveal : G.backS) * ((sdOn && hit2) ? FS : 1));
                arr[i].setDim(sdOn ? !hit2 : !!this._foldDim[s]);
            }
        }
    };

    /** Ghe: stack, vanh den luot, nut D, tien dat tren ban, man xam ghe bo bai. */
    M._syncSeats = function () {
        var st = this.state, s;
        var dealt = !!(st && st.phase !== 'IDLE' && st.bets);
        for (s = 0; s < this.n; s++) {
            var sv = this._seat[s];
            sv.setTurn(!!this._clk && this._clk.seat === s && !!st && !st.isHandOver());
            sv.dealer.setVisible(dealt && st.dealer === s);
            sv.setChips(st ? st.stacks[s] : 0);
            var bet = this._betShow ? (this._betShow[s] | 0)
                                    : ((dealt && !this._betsSwept) ? st.bets[s] : 0);
            var bl = this._betLb[s];
            bl.setVisible(bet > 0 && (!this._betGate || !!this._betGate[s]) && !(this._betHid && this._betHid[s]));
            bl.lb.setString(PF.commas(bet));
            var fd = dealt && !!(this._foldDim && this._foldDim[s]);
            sv.setVeil(fd);
        }
    };

    /** Ghe bo bai: man xam (thay cho opacity tung manh cua ban goc). */
    M._seatDim = function (seat, on) {
        var sv = this._seat[seat];
        if (sv) sv.setVeil(on);
    };

    /**
     * The trang thai cua ghe (SMALL BLIND 2 / CHECK / CALL 5 / RAISE TO 10 / ... - ALL IN / FOLD): pill mau luat 17 duoi vi
     * xu (bot) / canh vi xu (minh), O LAI toi khi ghe do lam viec khac. Ten bo luc so bai = pill den chu vang.
     */
    M._actTag = function (seat, text, col) {
        var sv = this._seat[seat];
        if (!sv) return;
        if (!this._actTags) this._actTags = [];
        sv.setTag(text);
        // `_actTags` giu lai cho ban goc (_clearActTags / _syncSeats): node = sv.pts
        sv.pts._keep = (text === 'FOLD');
        this._actTags[seat] = sv.pts;
        if (/ALL IN/.test(text || '') && this._pkAllIn) this._pkAllIn(seat);
    };

    M._clearActTags = function (all) {
        for (var i = 0; this._seat && i < this._seat.length; i++) {
            var sv = this._seat[i];
            if (sv.pts._keep && !all) continue;
            sv.setTag(null);
            sv.pts._keep = false;
        }
        this._actTags = [];
    };

    M._actColor = function (type) {
        if (type === 'FOLD') return COL.fold;
        if (type === 'CHECK') return COL.check;
        if (type === 'CALL') return COL.call;
        if (type === 'RAISE') return COL.raise;
        if (type === 'BLIND') return COL.blind;
        if (type === 'ALLIN') return COL.allin;
        return WHITE;
    };

    /**
     * Chip bay (cuoc ra ban / gom ve POT / POT ve nguoi thang): chip xanh + den Codex xen ke, bay cong, xoay; cham dich
     * thi tieng chip. `land` (04/11): 'bet' = chip CHAM NI luc dat cuoc -> s_chips_bet (thieu thi 'coin'); 'mute' = im
     * (gom ve POT da phat s_chips_sweep luc bay); khong truyen = 'coin' nhu cu.
     */
    M._flyChips = function (fx, fy, tx, ty, n, dur, onDone, land) {
        var self = this, i;
        n = Math.max(1, Math.min(8, n | 0));
        dur = dur || 0.42;
        for (i = 0; i < n; i++) {
            (function (k, last) {
                var c = PF.img(k % 2 ? 'pkf_tb_chip_k' : 'pkf_tb_chip_g');
                c.setScale(c.getScale() * 0.62);
                c.setPosition(fx + (Math.random() - 0.5) * 20, fy + (Math.random() - 0.5) * 12);
                c.setVisible(false);
                self.addChild(c, PokerTable.Z_LABEL + 8);
                var mx = (fx + tx) / 2 + (Math.random() - 0.5) * 30;
                var my = Math.max(fy, ty) + 26 + Math.random() * 14;
                c.runAction(cc.sequence(
                    cc.delayTime(k * 0.06), cc.show(),
                    cc.spawn(cc.sequence(cc.moveTo(dur * 0.45, mx, my).easing(cc.easeSineOut()),
                                         cc.moveTo(dur * 0.55, tx + (Math.random() - 0.5) * 16,
                                                   ty + (Math.random() - 0.5) * 10).easing(cc.easeSineIn())),
                             cc.rotateBy(dur, 220 + Math.random() * 140)),
                    cc.callFunc(function () {
                        if (k === 0 && land !== 'mute' && !(land === 'bet' && PF.sfx('chips_bet'))) snd('coin');
                        if (last && onDone) onDone();
                    }),
                    cc.removeSelf()));
            })(i, i === n - 1);
        }
    };

    /**
     * Tien tu vi xuong ban. 05/11 (anh: "Khi raise: tien bay ra co hieu ung manh hon, tao cam giac an thua hon khi day muc
     * tien len"): BET / RAISE / ALL IN (nuoc dang di - _pkMove chup trong _apply) -> chip NONG bay nhanh, thap, co quang
     * + vet sang (cam BET / RAISE, tim ALL IN), cham ban: vong song + sao + so tien NHAY to roi ve + chong chip nen-nay;
     * muc cang lon (so voi vi luc di / pot) cang manh: nhieu chip hon (5..8), vong to hon, chum tia (>= 0,5), rung ban
     * (>= 0,6). CALL / mu: nhu cu.
     */
    var TAG_POP = 7743, TAG_SHAKE = 7744;
    M._flyBet = function (seat, amt, onLand) {
        var self = this, sv = this._seat[seat], tgt = this._betLb[seat], st = this.state;
        var mv = this._pkMove;
        this._pkMove = null;
        if (!sv || !tgt || !amt) { if (onLand) onLand(); return 0; }
        var f = sv.chipPlate.getPosition();
        var m = tgt.getPosition();
        var all = !!(mv && mv.seat === seat && st && st.allIn && st.allIn[seat]);
        var big = all || !!(mv && mv.seat === seat && mv.t === 'RAISE');
        if (!big) {
            var n0 = (amt >= this.bb * 4) ? 5 : (amt >= this.bb * 2 ? 4 : 3);
            this._flyChips(f.x, f.y, m.x, m.y, n0, 0.42, onLand, 'bet');
            snd('toss');
            return (n0 - 1) * 0.06 + 0.42;
        }
        var bb = Math.max(1, this.bb | 0);
        var p = all ? 1 : Math.max(0.2, Math.min(0.95, 0.2 + 0.55 * amt / Math.max(bb, mv.stack0) +
                                                       0.25 * Math.min(2, amt / Math.max(bb, mv.pot0)) / 2));
        var col = all ? COL.allin : COL.raise;
        var n = 5 + Math.round(p * 3), dur = 0.34 - 0.06 * p, gap = 0.045;
        this._flyChipsHot(f.x, f.y, m.x, m.y, n, dur, gap, col, function () {
            if (onLand) onLand();
            if (self.getParent()) self._pkBetHit(seat, m.x, m.y, p, col);
        });
        snd('toss');
        return (n - 1) * gap + dur;
    };

    /** Chip NONG: quang mau sau moi chip + 2 dom sang bam duoi (vet), bay thap + nhanh, cham ban nay nhe. */
    M._flyChipsHot = function (fx0, fy0, tx, ty, n, dur, gap, col, onDone) {
        var self = this, i, z = PokerTable.Z_LABEL + 8;
        for (i = 0; i < n; i++) {
            (function (k, last) {
                var sx = fx0 + (Math.random() - 0.5) * 18, sy = fy0 + (Math.random() - 0.5) * 10;
                var ex = tx + (Math.random() - 0.5) * 14, ey = ty + (Math.random() - 0.5) * 8;
                var mx = (sx + ex) / 2 + (Math.random() - 0.5) * 20, my = Math.max(sy, ey) + 10 + Math.random() * 8;
                // vet: 2 dom sang cung duong, tre dan, nho + mo dan (tao truoc chip -> nam DUOI chip)
                for (var t = 2; t >= 1; t--) {
                    var o = PF.fx.additive(PF.img('pkf_fx_orb'));
                    o.setColor(col);
                    o.setScale(o.getScale() * (0.42 - 0.08 * t));
                    o.setOpacity(200 - 60 * t);
                    o.setPosition(sx, sy);
                    o.setVisible(false);
                    self.addChild(o, z);
                    o.runAction(cc.sequence(cc.delayTime(k * gap + 0.028 * t), cc.show(),
                        cc.sequence(cc.moveTo(dur * 0.4, mx, my).easing(cc.easeSineOut()),
                                    cc.moveTo(dur * 0.6, ex, ey).easing(cc.easeSineIn())),
                        cc.fadeOut(0.08), cc.removeSelf()));
                }
                var c = PF.img(k % 2 ? 'pkf_tb_chip_k' : 'pkf_tb_chip_g');
                var cs = c.getScale() * 0.66;
                c.setScale(cs);
                var g = PF.fx.additive(PF.img('pkf_fx_orb'));
                g.setColor(col);
                g.setScale(g.getScale() * 0.62 / cs);
                g.setOpacity(210);
                g.setPosition(c.getContentSize().width / 2, c.getContentSize().height / 2);
                c.addChild(g, -1);
                c.setPosition(sx, sy);
                c.setVisible(false);
                self.addChild(c, z + 1);
                c.runAction(cc.sequence(
                    cc.delayTime(k * gap), cc.show(),
                    cc.spawn(cc.sequence(cc.moveTo(dur * 0.4, mx, my).easing(cc.easeSineOut()),
                                         cc.moveTo(dur * 0.6, ex, ey).easing(cc.easeSineIn())),
                             cc.rotateBy(dur, 300 + Math.random() * 160)),
                    cc.callFunc(function () {
                        if (k === 0 && !PF.sfx('chips_bet')) snd('coin');
                        if (last && onDone) onDone();
                    }),
                    cc.moveBy(0.05, 0, 4).easing(cc.easeSineOut()), cc.moveBy(0.07, 0, -4).easing(cc.easeSineIn()),
                    cc.removeSelf()));
            })(i, i === n - 1);
        }
    };

    /** Cham ban (nuoc to): vong song + sao + (chum tia) mau nuoc, so tien + chong chip nhay, rung ban khi to. */
    M._pkBetHit = function (seat, x, y, p, col) {
        var z = PokerTable.Z_LABEL + 9;
        PF.fx.shock(this, x, y, z, 0.35 + 0.45 * p, 0, col);
        PF.fx.stars(this, x, y, z, 4 + Math.round(6 * p), 36 + 44 * p, 0, 0.5 + 0.3 * p, col);
        if (p >= 0.5) {
            var b = PF.fx.burst(this, x, y, z - 1, 0.3 + 0.35 * p, 0, col);
            b.runAction(cc.sequence(cc.delayTime(0.22), cc.fadeOut(0.3), cc.removeSelf()));
        }
        var bl = this._betLb[seat];
        if (bl) {
            bl.stopActionByTag(TAG_POP);
            bl.setScale(1);
            var a = cc.sequence(cc.scaleTo(0.07, 1.22 + 0.3 * p).easing(cc.easeSineOut()), cc.scaleTo(0.26, 1).easing(cc.easeBackOut()));
            a.setTag(TAG_POP);
            bl.runAction(a);
            if (bl.chip && bl._s0) {
                var s0 = bl._s0;
                bl.chip.stopAllActions();
                bl.chip.setScale(s0 * 1.18, s0 * 0.78);
                bl.chip.runAction(cc.scaleTo(0.22, s0, s0).easing(cc.easeBackOut()));
            }
        }
        if (p >= 0.6) {
            if (!this._pkP0) this._pkP0 = this.getPosition();
            var p0 = this._pkP0, amp = 1.5 + 3 * p, acts = [], i;
            this.stopActionByTag(TAG_SHAKE);
            this.setPosition(p0);
            for (i = 0; i < 6; i++) {
                var q = amp * (1 - i / 6);
                acts.push(cc.moveTo(0.032, p0.x + (i % 2 ? -q : q), p0.y + (Math.random() - 0.5) * q));
            }
            acts.push(cc.moveTo(0.032, p0.x, p0.y));
            var sh = cc.sequence(acts);
            sh.setTag(TAG_SHAKE);
            this.runAction(sh);
        }
    };

    /**
     * Het vong cuoc: tien tren ban cua MOI ghe bay ve DONG CHIP POT; dealer gat tay; POT rung + so chay. Tieng
     * s_chips_sweep MOT lan luc chip bat dau bay (file: lao xao truot ~0,8 s roi chip do vao dong) - thieu file thi
     * 'coin' luc cham nhu cu.
     */
    M._sweepBets = function (bets) {
        var self = this, s, any = false, swept = false;
        var p = this._potPile.getPosition();
        for (s = 0; s < this.n; s++) {
            var amt = bets ? (bets[s] | 0) : 0;
            if (amt <= 0) continue;
            if (!any) swept = PF.sfx('chips_sweep');
            any = true;
            var f = this._betLb[s].getPosition();
            this._flyChips(f.x, f.y, p.x, p.y, (amt >= this.bb * 3) ? 5 : 3, 0.5, null, swept ? 'mute' : undefined);
            this._betLb[s].setVisible(false);
        }
        if (this.state && this.state.isHandOver()) this._betsSwept = true;
        this._betShow = null;
        if (!any) return;
        if (this._dealer && this._dealer.react) this._dealer.react('nod');
        this._potHold = true;
        this.scheduleOnce(function () {
            if (!self.getParent()) return;
            self._potHold = false;
            self._potPunch();
            self._potTo(self.state.pot());
        }, 0.62);
    };

    M._potPunch = function () {
        var n = this._potNode, pl = this._potPile;
        if (!n) return;
        n.stopAllActions();
        n.setScale(1);
        n.runAction(cc.sequence(cc.scaleTo(0.09, 1.16).easing(cc.easeSineOut()),
                                cc.rotateTo(0.05, -3), cc.rotateTo(0.07, 3), cc.rotateTo(0.05, 0), cc.scaleTo(0.12, 1)));
        if (pl && pl.isVisible()) {
            var s0 = pl._s0 || (pl._s0 = pl.getScale());
            pl.stopAllActions();
            pl.setScale(s0);
            pl.runAction(cc.sequence(cc.scaleTo(0.1, s0 * 1.18), cc.scaleTo(0.16, s0)));
        }
        PF.fx.stars(this, this._potCX, G.pile[1], PokerTable.Z_LABEL + 3, 6, 70, 0, 0.35, GOLD);
    };

    M._potShow = function (on) {
        this._potOn = !!on;
        this._potDraw(this._potShown | 0);
    };

    /** "POT:" trang + so VANG, ca cum can giua bang; bang gian theo chu; dong chip hien khi POT > 0. */
    M._potDraw = function (v) {
        v = v | 0;
        var vis = !!this._potOn;
        this._potNode.setVisible(vis);
        this._potV.setString(PF.commas(v));
        // "POT:" trang + so VANG + chong chip, ca cum can giua bang (bang gian theo chu, chua le G.potPad hai dau)
        var wk = this._potK.getContentSize().width, wv = this._potV.getContentSize().width, gap = 6;
        var ic = this._potChip ? G.potIcon : 0, tot = wk + gap + wv + (ic ? gap + ic : 0);
        this._potK.setPosition(-tot / 2, 0.8);
        this._potV.setPosition(-tot / 2 + wk + gap, 0.8);
        if (this._potChip) this._potChip.setPosition(tot / 2 - ic / 2, 0.5);
        var vs = PF.visSize('pkf_tb_pot'), ph = G.potH || vs.h, w = Math.max(vs.w * ph / vs.h, tot + 2 * G.potPad);
        if (this._potW !== w) {
            this._potW = w;
            if (this._potPlate && this._potPlate.getParent()) this._potPlate.removeFromParent(true);
            this._potPlate = PF.frameSp('pkf_tb_pot', w, ph);
            this._potNode.addChild(this._potPlate, 0);
        }
        if (this._potPile) {
            this._potPile.setVisible(vis && v > 0);
            // dong chip lon dan theo POT (mockup pk_sweep: POT 50 dong to hon POT 20); 05/11 to them G.pileK
            var big = Math.min(1.35, 0.85 + 0.5 * Math.min(1, v / (this.bb * 20 || 100))) * (G.pileK || 1);
            var s0 = PX * ((TonkUi.IMG.pkf_tb_pile && TonkUi.IMG.pkf_tb_pile.s) || 1) * big;
            this._potPile._s0 = s0;
            if (!this._potPile.getNumberOfRunningActions()) this._potPile.setScale(s0);
        }
    };

    /** Nut: CHECK / CALL n (bac / xanh luc), BET / RAISE (cam), cot raise hien khi den luot minh va to duoc. */
    M._syncButtons = function () {
        var st = this.state;
        var my = (st && !st.isHandOver() && st.actor === 0 && !this.busy);
        var L = my ? st.legal(0) : null;
        var b = this._btns;
        b.fold.setEnabled(!!my);
        var callIt = !!(L && L.call > 0) || !!(st && !st.isHandOver() && st.actor !== 0 && st.curBet > (st.bets ? st.bets[0] | 0 : 0));
        b.call.setKey(callIt ? 'pkf_tb_b_call' : 'pkf_tb_b_check', callIt ? 'pkf_tb_b_call_off' : 'pkf_tb_b_check_off');
        b.call.lb.setColor(callIt ? WHITE : DARK_TXT);
        b.call.setEnabled(!!my);
        if (!my) b.call.lb.setColor(cc.color(150, 150, 150));
        b.call.setLabel(L && L.call > 0 ? 'CALL ' + PF.commas(L.call) : (callIt ? 'CALL' : 'CHECK'));
        var canRaise = !!(my && L && L.raiseMin > 0);
        var bet = !!(st && st.curBet === 0);
        b.raise.setKey(bet ? 'pkf_tb_b_bet' : 'pkf_tb_b_raise', bet ? 'pkf_tb_b_bet_off' : 'pkf_tb_b_raise_off');
        b.raise.setEnabled(canRaise);
        if (!this._raiseArm || !canRaise) {
            if (this._raiseArm) this._disarmRaise();
            b.raise.setLabel(bet ? 'BET' : 'RAISE');
        }
        b.fold.lb.setColor(my ? WHITE : cc.color(150, 150, 150));
        b.raise.lb.setColor(canRaise ? WHITE : cc.color(150, 150, 150));
        // cot RAISE: den luot minh + to duoc -> hien (so tren nut chon = so that)
        var show = canRaise && !!this._handLive;
        this._raiseLive = show;
        this._raiseRow.setVisible(show);
        if (show) {
            var amts = this._raiseAmounts(L), i;
            for (i = 0; i < 4; i++) {
                var rb = this._raiseBtns[i];
                rb.setLabel(['MIN', '1/2 POT', 'POT', 'ALL IN'][i]);
                // muc trung nhau (vi qua ngan) van bam duoc - cung mot so
                rb._amt = amts[i];
            }
        }
        b.peek.setEnabled(!!(st && !st.isHandOver() && (this.edgeLeft | 0) > 0 && this.peekSeat < 0));
        b.peek.setVisible(!!this._handLive);
        b.peek.setAd(CardProfile.booster('hint') <= 0);
    };

    /* == nut =================================================================== */

    /** RAISE: lan dau nap MIN (hoac so dang chon), lan hai to dung so do. */
    M._onRaise = function () {
        if (this.busy || !this.state || this.state.actor !== 0) return;
        var L = this.state.legal(0);
        if (!L || !L.raiseMin) return;
        if (!this._raiseArm) { snd('pick'); this._armRaise(L.raiseMin); return; }
        var to = Math.max(L.raiseMin, Math.min(L.raiseMax, this._raiseArm | 0));
        this._disarmRaise();
        this._apply({ t: 'RAISE', to: to }, 0);
    };

    /** Chon muc tren cot: nap so (khong to ngay) - bam RAISE de xac nhan (mockup pk_raise: RAISE TO 20). */
    M._onRaisePick = function (k) {
        if (this.busy || !this.state || this.state.actor !== 0) return;
        var L = this.state.legal(0);
        if (!L || !L.raiseMin) return;
        var to = this._raiseAmounts(L)[k];
        if (this._raiseArm === to) { this._onRaise(); return; }     // bam lai cung muc = xac nhan
        snd('pick');
        this._armRaise(to);
    };

    M._backLocal = function () {
        if (!this._raiseArm) return false;
        this._disarmRaise();
        this._syncButtons();
        return true;
    };

    /**
     * Ap nuoc: nhu ban goc + bo nap raise, tieng (CHECK = s_check go ban, thieu file thi 'click'; FOLD = up bai).
     * Tieng chip cuoc o _flyBet (cham ni), khoanh khac ALL IN! o PokerFinalShow.js.
     */
    M._apply = function (move, seat) {
        if (seat === 0) this._disarmRaise();
        // muc 9: chup vi (ca phan da dat vong nay) + pot TRUOC nuoc di -> _flyBet do do lon cua cu to
        var st0 = this.state;
        this._pkMove = (st0 && move) ? { t: move.t, seat: seat,
                                         stack0: (st0.stacks[seat] | 0) + (st0.bets ? (st0.bets[seat] | 0) : 0),
                                         pot0: st0.pot ? st0.pot() : 0 } : null;
        if (move.t === 'CHECK') { if (!PF.sfx('check')) snd('click'); }
        else if (move.t === 'FOLD') snd('toss');
        this._pt_apply(move, seat);
        this._pkMove = null;
        if (this._raiseRow) { this._raiseRow.setVisible(false); this._raiseLive = false; }
    };

    /** Don ban: nhu ban goc + go vien vang, the, vi tien, WINNER, khung PEEK. */
    M._tgWipeBoard = function () {
        var i;
        for (var k in this.sp) if (this.sp[k] && this.sp[k]._pkGlow) this.sp[k]._pkGlow = null;
        this._pt_tgWipeBoard();
        for (i = 0; this._seat && i < this._seat.length; i++) {
            this._seat[i].hidePts();
            this._seat[i].setVeil(false);
            if (i > 0) this._pkPeekFrame(i, false);
        }
        this._disarmRaise();
        if (this._potPile) this._potPile.setVisible(false);
        if (this._pkFx) this._pkFx.removeAllChildren(true);
    };

    /**
     * 05/11 (anh: "khi chia bai thi tay vung ra, la bai bay di (len ban hoac den tay user)"): chia bai THEO TAY DEALER -
     * moi la MOT cu vung tay (npc.dealTo: trai man -> LEO / REX, phai man -> NAOMI, xuong -> minh); la up sinh ra DUNG
     * LUC roi tay, tai diem tay cua khung vung, bay toi cho la that. Bot: la that hien khi la bay cham;
     * minh: chia xong lat lan luot trai -> phai (nhu TgKit). Thu tu nhu ban that: tu ghe SAU nut dealer, chieu kim dong
     * ho, 2 vong. Khong co dealer (loi npc) -> TgKit (bay tu stockX / midY + _tgDealDY).
     * 05/11 chieu (anh duyet doi tieng chia "leng keng" cho moi game bai, nhu Pusoy Dos v10): truoc day tieng 'deal'
     * (res/CardSnd/s_deal0..2) LUC ROI tay; gio 'toss' (s_toss0 / s_toss1 xen ke - tieng la DAP xuong ban) LUC la CHAM
     * cho (het PK_FLY). Nhip vung tay dealer ~0,26 s / la (flop 0,2 s) nen hai tieng cach nhau > 0,11 s san.
     */
    var PK_FLY = 0.24, PK_BOARD_FAST = 0.75;
    M._tgDealFx = function (cb) {
        var self = this, st = this.state, dl = this._dealer, i, r;
        if (!dl || !dl.dealTo || !st || !st.hole || !st.folded) {
            TgKit.table._tgDealFx.call(this, function () { snd('flip'); if (cb) cb(); });
            return;
        }
        if (this._tgHideCenter) this._tgHideCenter();
        var n = this.n, s0 = ((st.dealer | 0) + 1) % n, seq = [];
        for (r = 0; r < 2; r++) {
            for (i = 0; i < n; i++) {
                var s = (s0 + i) % n;
                if (st.folded[s] || !st.hole[s] || st.hole[s].length < 2) continue;
                var real = (s === 0) ? this.sp[st.hole[0][r]] : (this.oppSp[s] && this.oppSp[s][r]);
                if (!real || !real.getParent()) continue;
                seq.push({ me: s === 0, real: real, tx: real.getPositionX(), ty: real.getPositionY(),
                           ts: real.getScale() || 1, rot: real.getRotation() });
                real.setVisible(false);
            }
        }
        if (!seq.length) { if (cb) cb(); return; }
        var left = seq.length, mine = [], tk = 0;
        var finish = function () {
            if (!self.getParent()) return;
            mine.sort(function (a, b) { return a.real.getPositionX() - b.real.getPositionX(); });
            var FL = 0.07, STEP = 0.06;
            for (var j = 0; j < mine.length; j++) {
                (function (e, k) {
                    e.t.runAction(cc.sequence(cc.delayTime(STEP * k), cc.scaleTo(FL, 0.02, e.ts), cc.callFunc(function () {
                        e.t.removeFromParent(true);
                        if (!e.real.getParent()) return;
                        e.real.setVisible(true);
                        e.real.setScale(0.02, e.ts);
                        e.real.runAction(cc.scaleTo(FL, e.ts, e.ts));
                    })));
                })(mine[j], j);
            }
            self.scheduleOnce(function () {
                if (!self.getParent()) return;
                snd('flip');
                if (cb) cb();
            }, STEP * mine.length + FL * 2 + 0.15);
        };
        for (i = 0; i < seq.length; i++) {
            (function (d) {
                dl.dealTo(dl.dirTo(d.tx), function (p) {
                    if (!self.getParent()) return;
                    var t = new CardSprite(-1, false);
                    t.setScale(d.ts * 0.72);
                    t.setRotation(d.rot + ((d.tx < p.x - 1) ? -30 : 30));
                    t.setPosition(p.x, p.y);
                    self.addChild(t, CardTable.Z_POPUP - 1);
                    d.t = t;
                    t.runAction(cc.sequence(
                        cc.spawn(cc.moveTo(PK_FLY, d.tx, d.ty).easing(cc.easeSineOut()),
                                 cc.scaleTo(PK_FLY, d.ts).easing(cc.easeSineOut()),
                                 cc.rotateTo(PK_FLY, d.rot).easing(cc.easeSineOut())),
                        cc.callFunc(function () {
                            snd('toss', tk++ % 2);
                            if (d.me) mine.push(d);
                            else {
                                t.removeFromParent(true);
                                if (d.real.getParent()) d.real.setVisible(true);
                            }
                            if (--left === 0) finish();
                        })));
                });
            })(seq[i]);
        }
    };

    /**
     * La chung thu k (sp an, up, dat san o o (bx, slots.y)): cho dealer vung tay XUONG, roi tay thi bay xuong o + lat.
     * 05/11 chieu: tieng 'toss' luc la CHAM o (truoc day 'deal' luc roi tay); tieng lat 'flip' lui FLIP_HALF (luc doi
     * mat giua cu lat) cho khoi chong dung luc len tieng 'toss'.
     */
    M._pkBoardDeal = function (sp, bx, k) {
        var self = this, z0 = sp.getLocalZOrder();
        this._dealer.dealTo('D', function (p) {
            if (!sp.getParent() || !sp._pkDeal) return;
            sp.setLocalZOrder(PokerTable.Z_LABEL + 8);      // bay TREN bang POT / dong chip, cham o thi ve z cu
            sp.setPosition(p.x, p.y);
            sp.setScale(self.midS * 0.72);
            sp.setRotation(-24);
            sp.setVisible(true);
            sp.runAction(cc.spawn(cc.scaleTo(PK_FLY, self.midS).easing(cc.easeSineOut()),
                                  cc.rotateTo(PK_FLY, 0).easing(cc.easeSineOut())));
            sp.moveTo(bx, G.slots.y, PK_FLY, function () {
                sp._pkDeal = false;
                if (!sp.getParent()) return;
                sp.setLocalZOrder(z0);
                snd('toss', k % 2);
                sp.flip(true);
                sp.runAction(cc.sequence(cc.delayTime(CardSprite.FLIP_HALF || 0.08), cc.callFunc(function () { snd('flip', k); })));
            });
        }, PK_BOARD_FAST);
    };
})();
