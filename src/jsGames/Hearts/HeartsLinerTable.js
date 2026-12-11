/**
 * Hearts - HeartsLinerTable.js - ban choi GRAND OCEAN LINER (mockup hl_table / hl_lead / hl_botturn / hl_toast /
 * hl_trick_f / hl_deal_f / hl_finding / hl_menu / hl_peek_choose / hl_peek / hl_pass / hl_pass_dirs / hl_received /
 * hl_confirm_f / hl_easier, anh duyet 04/11/2026 + de xuat 1 (mui ten PASS lon + bien PASS LEFT...) va 2 (3 la nhan
 * sang TIM)).
 *
 * `HeartsLiner.table` = bang ham GHI DE len HeartsTable (xem dau HeartsTable.js): ham cung ten cua HeartsTable giu lai
 * duoi ten `_pt<ten>`; ham chi co o TrickTable / TgKit thi goi `TrickTable.table.<ten>.call(this)` /
 * `TgKit.table.<ten>.call(this)`. KHONG sua TrickKit/TrickTable.js (Spades dung chung) - bo cuc ghi de `_layout`,
 * `_trickXY`, `_syncHand`... o day. Luat / bot / tien KHONG doi - chi hinh, bo cuc, tieng:
 *   - nut MENU vuong kem goc tren trai + bang thong tin gon canh no (HAND n  PLAY TO 50 / tim + HEARTS BROKEN do |
 *     HEARTS SAFE kem) CUNG MOT DUONG voi MENU (luat 22), vi "YOUR WALLET:" goc tren phai;
 *   - ghe trai / phai o GIUA hai mep doc, ghe tren giua tren, minh duoi trai: avatar tron vong dong, bang ten kem
 *     TREN, bang "TOTAL: n" kem DUOI, huy hieu TIM do (diem van - luat 17 POINTS) goc duoi avatar, la dem so canh bot;
 *   - 4 la cua vong xep CHU THAP tren huy hieu tim giua ban, dong huong dan trang ben duoi, nut PASS (tim) / PLAY
 *     (hong) / HINT (ho phach) giua duoi; PEEK vien kem + huy hieu video ben phai, SORT tron goc phai;
 *   - bai tren tay MOT HANG THANG chom nhau; la danh duoc sang, la khong danh duoc phu toi;
 *   - PASS: mui ten cong TIM lon tren huy hieu tim chi ve nguoi nhan + bien tim PASS LEFT / RIGHT / ACROSS (HOLD HAND =
 *     dau neo tron); 3 la chon nhac len vien TIM; 3 la nhan vien TIM + bang "YOU RECEIVED 3 CARDS FROM <TEN>".
 *
 * DUNG CHO HeartsLinerShow.js (khoanh khac lon, nap SAU file nay, co the them / ghi de ham vao cung M):
 *   - `this._hlnMid()` = { x, y } tam vong chu thap (= cho bon la don ve - TrickTable._collectRun dung W/2, midY);
 *   - `this._trickXY(seat)` = cho la cua ghe trong vong; `this._seat[s]` = ghe (ax, ay = tam avatar; ringR = ban
 *     kinh vong dong; heart = node huy hieu tim (scale goc 1), cnt = so trong tim; chipPlate / chip = bang TOTAL;
 *     namePlate / name = bang ten; mini = la dem so cua bot (mx, my)); `this._hlnZoomHeart(seat)` nay huy hieu tim;
 *   - `this._infoCard.v[2]` / `this._hlnInfoHB` = chu HEARTS BROKEN / SAFE o bang thong tin (dich bay cua chu HEARTS
 *     BROKEN), `this._hlnInfoIcon` = icon tim canh no; `this._hlnInfoSet(broken)` doi trang thai dong do ngay;
 *     `this._tgHandLbl` = chu "HAND n" (dich bay cua bang HAND n);
 *   - `this._coinXY` / `this._coinBump` = dong xu vi (dich xu bay); `this._hlnWalletUp(from, to)` dem so vi;
 *     `this._hlnHoldWallet(on)` giu so vi dung yen cho toi khi xu bay toi.
 *
 * Toa do = diem thiet ke do THANG tren mockup (ban cat 1536x864 / 1,728), man 889x500. Man rong hon (20:9) thi moi
 * nhom theo neo ngang cua no: trai (ax 0), giua (0,5), phai (1).
 * Viet ES5 (SpiderMonkey cua JSB).
 */
(function () {

    var HLN = HeartsLiner, PX = HLN.PX, COL = HLN.COL;

    HLN.add({
        // HUD (Codex tam tach ip_hud - hl_table): nut MENU, bang thong tin rong, vi (bang kem + dong xu + long burgundy),
        // SORT, vong dong avatar (long trong suot), la dem so (lung burgundy khong so), nut emoji, khung o la trong
        hln_tb_menu: { f: 'tb/menu_btn.webp', w: 82, h: 86 },
        hln_tb_info: { f: 'tb/info.webp', w: 337, h: 92 },
        hln_tb_wallet: { f: 'tb/wallet.webp', w: 403, h: 80 },
        hln_tb_sort: { f: 'tb/sort.webp', w: 123, h: 121 },
        // 09/11 vong 4 HR3: vc = TAM VONG NHIN THAY do tren anh that (px tu goc DUOI-trai, fit mep doc tia 5 do, noi suy
        // alpha). Vanh dong: tam mep ngoai DAC (alpha 220, r 68,75 px) lech tam hinh (-0,30, +1,69) px - bong do lot day
        // vanh -> ghep theo tam hinh thi vong dem DE vanh o tren 1,37 du, HO 0,40 du o duoi (anh: "phia tren de, phia
        // duoi thua"). Neo moi anh vong tai vc (vcAnchor) -> moi lop dong tam tai (ax, ay) o moi co.
        hln_tb_ring: { f: 'tb/ring.webp', w: 151, h: 151, ringV: 76.4, vc: [75.20, 77.19] },
        hln_tb_counter: { f: 'tb/counter.webp', w: 86, h: 113 },
        hln_tb_emoji: { f: 'tb/emoji.webp', w: 86, h: 84 },
        hln_tb_slot: { f: 'tb/slot.webp', w: 121, h: 154 },
        // 09/11 (anh: "vong dem nguoc xau va khong ro, bao codex ve lai"): ranh toi + vong TRANG sach cung hinh hoc (Codex
        // r0911/k_ring, ban kinh trong rIn px) - vong nhuom theo ringCol (luat chung 09/11)
        // 09/11 vong 4 HR3: rIn / vc do lai bang noi suy duoi diem anh (mep trong alpha 128)
        hln_tb_clk_track: { f: 'tb/clk_track.webp', w: 176, h: 176, rIn: 68.93, vc: [88.49, 88.24] },
        hln_tb_clk_ring: { f: 'tb/clk_ring.webp', w: 176, h: 176, rIn: 68.78, vc: [88.00, 88.10] },
        // 09/11 (anh: "bao codex ve slot ngang tren ban, hien thi 4 slot cho 4 user, co ten tung user, khi danh thi danh vao
        // slot user"): o la (khung dong, long xanh muc) + o dang toi luot (vien vang loe) + the ten kem (Codex r0911/k_slot);
        // fc = tam KHUNG trong anh (px, goc tren-trai)
        hln_tb_tslot: { f: 'tb/tslot.webp', w: 139, h: 182, fc: [68.04, 90.17] },
        hln_tb_tslot_on: { f: 'tb/tslot_on.webp', w: 155, h: 195, fc: [77.21, 97.34] },
        hln_tb_tslot_tag: { f: 'tb/tslot_tag.webp', w: 133, h: 38 },
        // 09/11 (anh: "danh sach emoji khi click vao can slot moi phu hop theme reskin moi"): bang chon emoji go gu + vien
        // dong (9-slice, ins giu nguyen duoi nhon trai), o tron kem vien dong (thuong / dang cham) - Codex r0911/k_emo
        hln_tb_emo_panel: { f: 'tb/emo_panel.webp', w: 603, h: 482, ins: [137, 56, 59, 80], cream: [39, 27, 561, 416], tail: 99, frameB: 440 },
        hln_tb_emo_cell: { f: 'tb/emo_cell.webp', w: 111, h: 113 },
        hln_tb_emo_cell_on: { f: 'tb/emo_cell_on.webp', w: 112, h: 115 },
        // nut ban (Codex ip_btns - hl_btns_f): pill trong, chu ve bang code; tat = cung mau toi ~40 %
        hln_tb_pass: { f: 'tb/btn_pass.webp', w: 181, h: 78, ins: [40, 0, 40, 0] },
        hln_tb_play: { f: 'tb/btn_play.webp', w: 176, h: 77, ins: [40, 0, 40, 0] },
        hln_tb_hint: { f: 'tb/btn_hint.webp', w: 174, h: 77, ins: [40, 0, 40, 0] },
        hln_tb_pass_off: { f: 'tb/btn_pass_off.webp', w: 179, h: 78, ins: [40, 0, 40, 0] },
        hln_tb_play_off: { f: 'tb/btn_play_off.webp', w: 176, h: 77, ins: [40, 0, 40, 0] },
        hln_tb_hint_off: { f: 'tb/btn_hint_off.webp', w: 170, h: 77, ins: [40, 0, 40, 0] },
        hln_tb_peek_on: { f: 'tb/peek_on.webp', w: 180, h: 83 },
        hln_tb_peek_off: { f: 'tb/peek_off.webp', w: 180, h: 83 },
        hln_tb_peek_used: { f: 'tb/peek_used.webp', w: 180, h: 73 },
        // ba nut ten (WHOSE HAND?): moi nut MOT mau - teal / go gu / xanh dem
        hln_tb_name_teal: { f: 'tb/name_teal.webp', w: 178, h: 99, ins: [50, 0, 50, 0] },
        hln_tb_name_mahog: { f: 'tb/name_mahog.webp', w: 162, h: 99, ins: [50, 0, 50, 0] },
        hln_tb_name_navy: { f: 'tb/name_navy.webp', w: 176, h: 100, ins: [50, 0, 50, 0] },
        // bang MENU (Codex ip_menu - hl_menu): bon icon + cong tac BAT ve san; TAT = anh cong tac xanh dem de len
        hln_tb_menu_panel: { f: 'tb/menu_panel.webp', w: 531, h: 462 },
        // 09/11: 9-slice ngang (keo dai khuc xanh dem tron giua num va chu OFF, cot px 54..58) de bang dung co ON ve san
        hln_tb_sw_off: { f: 'tb/sw_off.webp', w: 127, h: 57, ins: [54, 0, 69, 0] },
        // thanh thoi gian PEEK (Codex k_misc): ranh rong + ruot hong
        hln_tb_bar: { f: 'tb/bar.webp', w: 379, h: 34, ins: [20, 0, 20, 0] },
        hln_tb_bar_fill: { f: 'tb/bar_fill.webp', w: 387, h: 25, ins: [12, 0, 12, 0] },
        hln_tb_gauge: { f: 'tb/gauge.webp', w: 212, h: 159 },
        hln_tb_heart_on: { f: 'tb/heart_on.webp', w: 42, h: 39 },
        hln_tb_heart_off: { f: 'tb/heart_off.webp', w: 41, h: 38 },
        hln_tb_recv: { f: 'tb/recv.webp', w: 574, h: 223 },
        hln_tb_chest: { f: 'tb/chest.webp', w: 248, h: 199 },
        // the / huy hieu (Codex ip_tags - hl_tags): bang ten / TOTAL kem, tim do, pill do / xanh / vang, bong "...",
        // bong bong emoji, toast xanh dem
        hln_tag_name: { f: 'tag/name.webp', w: 114, h: 54, ins: [30, 0, 30, 0] },
        hln_tag_total: { f: 'tag/total.webp', w: 116, h: 54, ins: [30, 0, 30, 0] },
        hln_tag_heart: { f: 'tag/heart.webp', w: 60, h: 56 },
        hln_tag_pt_red: { f: 'tag/pt_red.webp', w: 124, h: 60, ins: [26, 0, 26, 0] },
        hln_tag_pt_green: { f: 'tag/pt_green.webp', w: 124, h: 60, ins: [26, 0, 26, 0] },
        hln_tag_pt_gold: { f: 'tag/pt_gold.webp', w: 139, h: 60, ins: [26, 0, 26, 0] },
        hln_tag_bubble: { f: 'tag/bubble.webp', w: 79, h: 69 },
        hln_tag_emo: { f: 'tag/emo_bubble.webp', w: 143, h: 102 },
        hln_tag_toast: { f: 'tag/toast.webp', w: 288, h: 123, ins: [70, 0, 70, 0] },
        // PASS (Codex ip_pass - hl_pass + to hl_pass_words): mui ten cong lon (+ quang), bien tim rong, mui ten len,
        // dau neo (HOLD HAND)
        hln_pass_arrow: { f: 'pass/arrow.webp', w: 629, h: 176 },
        hln_pass_plaque: { f: 'pass/plaque.webp', w: 409, h: 131, ins: [70, 0, 70, 0] },
        hln_pass_up: { f: 'pass/up.webp', w: 162, h: 225 },
        hln_pass_anchor: { f: 'pass/anchor.webp', w: 220, h: 226 }
    });

    var WHITE = cc.color(255, 255, 255);
    var NAVY = COL.navy;
    // 09/11 (luat anh: cam chu nau den tren nen kem): chu tren bang kem (ten, TOTAL, bang HAND, vi, menu, than hop) = TEAL
    // dam + NotoSans-Bold; INK (nau) chi con cho so tren pill VANG
    var INK = COL.ink, TEAL = COL.teal;
    var SH = cc.color(4, 6, 16);                // bong chu tren ni xanh dem
    var VIOLET_TXT = cc.color(170, 128, 255);    // ten nguoi nhan (PASS) tren ni toi - tim #8B5CF6 sang len cho doc
    var NAME_TXT = cc.color(240, 212, 140);      // ten bot dang nghi tren dong huong dan (vang kem - mockup hl_botturn)

    function has(k) { var a = TonkUi.IMG[k]; return !!(a && HLN.hasFile(a.f)); }
    function snd(name, i) { HLN.snd(name, i); }
    function T(s, size, o) { return HLN.text(s, size, o); }

    /**
     * 05/11 (anh: "them so vao giua avatar khi dem nguoc" - luat chung moi game bai): cum SO GIAY con lai dat o TAM
     * avatar `d` du. Lop toi = qua cau sang fx/orb (anh Codex co san, tron, mo mep) nhuom DEN, rong G.num.discK x d (mep mo
     * nam trong long vong dong); so = Nunito Black (font so / HUD cua theme) co G.num.size x d, bong toi. Tao MOT lan luc
     * dung ghe (khong DrawNode, khong ve lai moi khung). Hop dong TgKit: setString (chi goi khi giay doi) / setColor /
     * setVisible. `_lbNum` / `_disc` cho `_clockDraw` + harness.
     */
    function clockNum(d) {
        var n = new cc.Node();
        var disc = HLN.img('hln_fx_orb');
        disc.setColor(cc.color(0, 0, 0));
        disc.setOpacity(G.num.discOp);
        disc.setScale(d * G.num.discK / TonkUi.IMG.hln_fx_orb.w);
        n.addChild(disc, 0);
        var lb = T('', Math.round(d * G.num.size), { color: COL.turn, shadowColor: cc.color(0, 0, 0), shDY: 1.5 });
        lb.setPosition(0, 1);
        n.addChild(lb, 1);
        n._disc = disc;
        n._lbNum = lb;
        n.setString = function (s) { lb.setString(s); };
        n.setColor = function (c) { lb.setColor(c); };
        return n;
    }
    /*
     * 09/11 LUAT CHUNG vong dem nguoc (anh: "vong quay dem nguoc nen giu mau xanh den hon nua thoi gian roi moi bat dau doi
     * mau"): f = phan thoi gian CON lai (1 -> 0). f >= 0,45 (55 % thoi gian dau) xanh tron; 0,45 -> 0,2 xanh -> vang;
     * 0,2 -> 0 vang -> do. Cong thuc dung y file luat LUAT_AGENT_0911.md.
     */
    var RINGC = [cc.color(76, 214, 106), cc.color(255, 204, 38), cc.color(255, 64, 56)];
    var RING_HOLD = 0.45, RING_MID = 0.2;
    function ringCol(f) {
        if (f >= RING_HOLD) return RINGC[0];
        var a, b, u;
        if (f >= RING_MID) { a = RINGC[1]; b = RINGC[0]; u = (f - RING_MID) / (RING_HOLD - RING_MID); }
        else { a = RINGC[2]; b = RINGC[1]; u = f / RING_MID; }
        return cc.color(Math.round(a.r + (b.r - a.r) * u), Math.round(a.g + (b.g - a.g) * u), Math.round(a.b + (b.b - a.b) * u));
    }

    /** Mau so = mau vong nang sang G.num.lift ve trang (do / ho phach dam doc ro tren lop toi), cung sac. */
    function numCol(col) {
        var k = G.num.lift;
        return cc.color(Math.round(col.r + (255 - col.r) * k), Math.round(col.g + (255 - col.g) * k), Math.round(col.b + (255 - col.b) * k));
    }
    /** Mau so = mau vong (chi doi khi giai doan doi); dung nhip sang dang chay. */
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
        lb.setColor(cc.color(255, 255, 255));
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
        nm._disc.setColor(cc.color(0, 0, 0));
        nm._disc.setOpacity(G.num.discOp);
    }
    /** Anh hln_* co theo be ngang NHIN THAY `w` du (anh co dem 3 px). */
    function imgW(k, w) {
        var sp = HLN.img(k), a = TonkUi.IMG[k];
        if (a) sp.setScale(sp.getScale() * w / ((a.w - 6) * PX));
        return sp;
    }
    /** O la ngang (09/11): anh hln_tb_tslot* neo tai TAM KHUNG (IMG.fc, px tu goc tren-trai) -> dat (0, 0) la tam o. */
    function tslotImg(k) {
        if (!has(k)) return new cc.Node();
        var sp = HLN.img(k), a = TonkUi.IMG[k];
        if (a.fc) sp.setAnchorPoint(a.fc[0] / a.w, 1 - a.fc[1] / a.h);
        return sp;
    }
    function imgH(k, h) {
        var sp = HLN.img(k), a = TonkUi.IMG[k];
        if (a) sp.setScale(sp.getScale() * h / ((a.h - 6) * PX));
        return sp;
    }

    /**
     * Hinh hoc (diem thiet ke, man 889x500) - do tren mockup hl_table / hl_pass / hl_lead / hl_deal_f (tbl/meas.py,
     * cut_tbl.py in tam tung manh).
     */
    var G = {
        menu: [36.2, 467.3], menuW: 42.2,
        // bang thong tin: tam, co nhin thay; hang 1 (HAND n | PLAY TO 50) va hang 2 (tim + HEARTS ...) so voi tam bang
        // (mep trai chu do tren hl_lead / hl_table phong x2)
        info: [149.9, 467.9], infoW: 183.9, infoH: 47,
        infoHand: [-75.2, 11.3], infoTo: [-13.9, 11.3], infoIcon: [-67.4, -5.5], infoHB: [-54.4, -5.5], infoSize: 12,
        infoIconD: 15.5,
        // vi: tam bang, co; chu YOUR WALLET: (mep trai, so voi tam), dong xu, so (giua long burgundy)
        wallet: [759, 471.4], walletW: 220.5, walletLb: [-91.5, 1.1, 11.4], walletNum: [64.2, 1.7, 14.5], walletCoin: [16.8, 2],
        peek: [822, 165.8], peekW: 96.5,
        sort: [831.6, 50.3], sortD: 64.8,
        // giua ban: tam vong chu thap (= cho bon la don ve), lech ngang / doc, co la (la mockup cao 82,8 du);
        // dong huong dan (hl_table y 174,8, hl_lead 183,4 -> 177); dong PASS (hl_pass y 248,3); DEALING... (hl_deal_f)
        mid: [444, 278.6], trick: { dx: 74.3, dy: 48.9, S: 0.82 },
        // 09/11 (anh: "bao codex ve slot ngang tren ban, hien thi 4 slot cho 4 user, co ten tung user, khi danh thi danh vao
        // slot user"): HANG 4 O NGANG giua ban, trai -> phai = YOU, ghe 1 (trai), ghe 2 (tren), ghe 3 (phai) = THU TU DANH
        // (chieu kim). Tam hang (x giua ban, y), khoang cach tam hai o, co la trong o, the ten (tam duoi tam o), co chu ten.
        // Khung o 77,2 x 101,1 du (anh tslot) - la 64,8 x 90,9 nam trong long khung (cao long 92,9).
        tslot: { y: 286, pitch: 90, S: 0.9, tagDY: -60, nameSize: 11.5, nameW: 60 },
        // 09/11 (anh: "Text thong tin tren ban bi thap sat voi cac button"): dong huong dan 177 -> 193 (cach dinh nut 16 du)
        line: [444.5, 193, 15.5], linePass: [201.7, 17.4], lineDeal: [142.1, 27],
        toast: [444.4, 298.6, 31.7], toastH: 85, toastPad: 102,
        btn: { pass: [308.2, 150.8, 126.7, 38], play: [445.6, 150.8, 128.5, 38], hint: [582.5, 150.8, 125.6, 38] },
        btnSize: 18.5,
        // tay: la rong 69 du (S 0,958), dinh la 105,3; hang tran [139,5, 751,7] (10-13 la), it la thi xep sat nhau, giua man
        hand: { y: 56.9, S: 0.958, L: 139.5, R: 751.7, lift: 14, liftPass: 6, stepMax: 0.5 },
        // nut emoji ghe YOU: co 42 dong bo Pusoy Dos (anh duyet 05/11, thay 32,5 theo mockup); tam lui ra theo ban kinh
        // (huong ~46 do) de mep trong nhin thay (~0,8 d) van cham nhe vong dem nguoc, it de dau bang ten YOU hon
        // 09/11 (anh: "Button emoji de canh avatar hon"): tu goc nang tam YOU (46 do) xuong CANH PHAI vong avatar (30 do, sat
        // mep vong dem 45,7 + 1), d 40 - mep phai cach la bai dau tay >= 2,7; khong de len bang YOU.
        emoji: { d: 40, dx: 57.8, dy: 33.4, z: 52 },
        // bang chon emoji Liner (Codex emo_panel 9-slice + o tron emo_cell): 5 x 4, buoc o / o nhin thay / emoji (du),
        // le kem trong khung; mui duoi bang (px 99, 470 cua anh) CHI VAO dinh nut emoji
        emoPick: { cols: 5, pitch: 62, cell: 56, icon: 44, pad: 10, tipPX: [99, 470], gapY: 1 },
        // ghe: tam vong dong, duong kinh vong (ngoai, nhin thay); avatar = 0,88 vong; bang ten / TOTAL (tam, rong);
        // huy hieu tim (so voi tam vong); la dem so (bot); diem cuoi van (so voi tam vong)
        seat: {
            me: { ax: 0, ring: [61.3, 82.8], ringD: 77.5, plate: [61.6, 143.5], plateW: 86, tot: [65.7, 26.3], totW: 86,
                  heart: [30.4, -24.1], pts: [86, 4] },
            left: { ax: 0, ring: [66, 266.8], ringD: 76.4, plate: [67.1, 312.2], plateW: 88, tot: [70, 218.8], totW: 90,
                    heart: [30.5, -24.5], mini: [129.6, 269.1], pts: [120, -16] },
            top: { ax: 0.5, ring: [442.7, 436.3], ringD: 76.4, plate: [444.4, 482.6], plateW: 86, tot: [443.9, 392.7], totW: 88,
                   heart: [25, -21], mini: [502.3, 438.4], pts: [112, -18] },
            right: { ax: 1, ring: [823.5, 267.1], ringD: 76.4, plate: [822, 314.5], plateW: 86, tot: [820, 219.9], totW: 90,
                     heart: [-30.5, -25], mini: [760.7, 269.4], pts: [-120, -16] }
        },
        plateH: 26, nameSize: 12.5, totSize: 12.5,
        heartD: 31, heartNum: [0, 1.2, 16],
        miniH: 55, miniNum: [0, 0.5, 21],
        clockK: 1.16,            // (vong cu) vong dem nguoc = vong dong x 1,16
        // 09/11 vong Codex: mep trong = mep ngoai vong dong - gap du; ranh toi opacity trackOp
        // 09/11 vong 4 HR3: gap 0,6 -> 0 - mep trong vong dem (alpha 128) NAM DUNG mep ngoai vanh dong dac (ringD / 2), deu
        // 4 phia (sau khi ca hai neo tai tam nhin thay)
        clk: { gap: 0, trackOp: 205 },
        // 05/11 so giay giua avatar: co chu = size x duong kinh avatar; lop toi = fx/orb nhuom den rong discK x duong kinh,
        // opacity discOp; giay cuoi: so loe trang + lop toi ung do (discHot, discHotOp) roi ve trong `flash` giay
        num: { size: 0.40, discK: 0.86, discOp: 165, discHot: cc.color(128, 14, 14), discHotOp: 200, flash: 0.38,
               lift: 0 },     // 09/11 luat chung: so CUNG MAU vong (khong nang sang)
        bubble: { left: [62, 22], top: [-66.7, 11], right: [-62, 22] },
        // bai bot lo ra (khong dung o Hearts) / la bay ra tu la dem so
        reveal: { S: 0.5 },
        // chia bai: chong giua ban (mockup hl_deal_f tam y 274), co la chong
        dealS: 0.8, dealDY: -4.6,
        // 09/11 chong bai 52 la: la bay nghieng toi da tilt do giua duong. 09/11 vong 4 HR4: bo lech ngang (dx 0,06) + lech
        // doc rieng (dy 0,3) - moi la chi cao them deckGap(n) (luat TgKit.DEAL_DECK_H nhu chong chia cac game bai khac)
        deck: { tilt: 10 },
        // PASS (mockup hl_pass): bien (tam, cao, co chu), mui ten trai (tam, rong nhin thay); ACROSS: mui ten len + bien
        // 09/11 (anh: "Dau van: mui ten pass left nen di tu giua nhan (hien tai dang lech phai)"): do anh pass/arrow.webp
        // (629 x 176 px): duoi = px (625, 9.5), mui = px (21, 79). Cu: duoi o x 526 (dau phai bien). Nay DUOI = GIUA bien
        // (443.6, day bien 305), MUI giu cho cu (~190) -> rong 261 (phong deu 0,42 du/px), tam (313.5, 272.1); PASS RIGHT
        // = doi xung qua TAM BIEN.
        pass: { plaque: [443.6, 338.8], plaqueH: 66, plaqueSize: 30, plaqueMinW: 224, arrow: [313.5, 272.1], arrowW: 261,
                // ACROSS / HOLD (mockup hl_pass_dirs): mui ten len / dau neo O TREN, bien ten O DUOI - bien khong chan giua mui
               // ten va ghe tren
               upPlaque: [443.6, 249], up: [443.6, 330], upH: 84, anchor: [443.6, 328], anchorD: 88, holdPlaque: [443.6, 249] },
        // YOU RECEIVED (mockup hl_received): tam bang, rong; 3 dong chu
        recv: { c: [444.7, 295.1], w: 315.4, rows: [30, 3.3, -28.3], size: [26, 26, 32] }
    };
    HLN.G_TABLE = G;

    /* ===================================================================== *
     * GHE
     * ===================================================================== */

    /**
     * Ghe Liner - cung giao dien voi TgKit.seat ma HeartsTable / TrickTable / TgKit dung: avatar, avKey, ax/ay/dir/me/on,
     * place, placeMe, show, setAvatar, setName, setChips, setCount, setInfo, showPts/hidePts/pts, namePlate/name,
     * chipPlate/chipIcon/chip, cntBg/cnt, turn, dealer, clkBase/clkProg/clkNum. Them: setTurn(on), setLeft(n, on),
     * relayout(), heart (node huy hieu tim, scale goc 1), ringR.
     */
    /** 09/11 vong 4 HR3: neo anh vong tai TAM VONG NHIN THAY (IMG[k].vc) -> dat (x, y) = tam that, phong to quanh tam that. */
    function vcAnchor(sp, k) {
        var a = TonkUi.IMG[k];
        if (sp && a && a.vc && sp.setAnchorPoint) sp.setAnchorPoint(a.vc[0] / a.w, a.vc[1] / a.h);
        return sp;
    }

    function hlnSeat(layer, side, z) {
        var g = G.seat[side];
        var sv = { side: side, me: side === 'me', dir: side === 'right' ? -1 : 1, on: true, g: g, z: z };
        sv.ringR = g.ringD / 2;
        sv.d = g.ringD * 0.88;
        sv.avKey = sv.me ? 'avatar_me' : null;
        sv.avatar = TonkUi.icon('avatar_me', sv.d, sv.d);
        layer.addChild(sv.avatar, z);
        sv.ring = new cc.Node();
        if (has('hln_tb_ring')) {
            var rimg = vcAnchor(HLN.img('hln_tb_ring'), 'hln_tb_ring');
            rimg.setScale(rimg.getScale() * g.ringD / TonkUi.IMG.hln_tb_ring.ringV);
            sv.ring.addChild(rimg);
        }
        layer.addChild(sv.ring, z + 1);
        sv.namePlate = new cc.Node();
        layer.addChild(sv.namePlate, z + 2);
        if (has('hln_tag_name')) sv.namePlate.addChild(HLN.slice9('hln_tag_name', g.plateW + 2 * HLN.PADU, G.plateH + 2 * HLN.PADU), 0);
        sv.name = T('', G.nameSize, { color: TEAL, noto: true, shadow: false });
        layer.addChild(sv.name, z + 3);
        // bang TOTAL: n duoi avatar
        sv.chipPlate = new cc.Node();
        layer.addChild(sv.chipPlate, z + 2);
        if (has('hln_tag_total')) sv.chipPlate.addChild(HLN.slice9('hln_tag_total', g.totW + 2 * HLN.PADU, G.plateH + 2 * HLN.PADU), 0);
        sv.chipIcon = new cc.Node();
        layer.addChild(sv.chipIcon, z + 2);
        sv.chip = T('', G.totSize, { color: TEAL, noto: true, shadow: false });
        layer.addChild(sv.chip, z + 3);
        // huy hieu TIM do (diem van - luat 17 POINTS): node goc scale 1 (nay duoc), anh + so trang ben trong
        sv.heart = new cc.Node();
        sv.heart.setCascadeOpacityEnabled(true);
        layer.addChild(sv.heart, z + 4);
        if (has('hln_tag_heart')) sv.heart.addChild(imgW('hln_tag_heart', G.heartD), 0);
        sv.cnt = T('0', G.heartNum[2], { color: WHITE, shadowColor: cc.color(70, 0, 10), shDY: 1.2 });
        sv.cnt.setPosition(G.heartNum[0], G.heartNum[1]);
        sv.heart.addChild(sv.cnt, 1);
        sv.cntBg = sv.heart;
        // vanh mau quanh avatar luc hien diem cuoi van (xanh / do / vang) - anh vong sang Codex
        sv.turn = HLN.fx.additive(vcAnchor(HLN.img('hln_fx_ring'), 'hln_fx_ring'));
        sv.turn.setColor(COL.turn);
        sv.turn.setVisible(false);
        layer.addChild(sv.turn, z - 1);
        // dong ho = VONG dem nguoc dong tam vong dong (luat 23): ProgressTimer tron tren anh vong sang, bat dau 12 gio,
        // voi theo CHIEU KIM (setReverseDirection(true) - mau Spades / Gin)
        sv.clkProg = new cc.Node();
        sv.clkPT = [];
        // 09/11: ranh toi (Codex) + vong TRANG Codex nhuom mau (blend thuong, khong cong sang -> net, ro tren ni)
        var newRing = has('hln_tb_clk_ring');
        if (newRing && has('hln_tb_clk_track')) {
            var trk = vcAnchor(TonkUi.sprite('hln_tb_clk_track'), 'hln_tb_clk_track');
            trk.setOpacity(G.clk.trackOp);
            sv.clkProg.addChild(trk, 0);
        }
        var rp = new cc.ProgressTimer(TonkUi.sprite(newRing ? 'hln_tb_clk_ring' : 'hln_fx_ring'));
        vcAnchor(rp, newRing ? 'hln_tb_clk_ring' : 'hln_fx_ring');
        rp.setType(0);
        rp.setReverseDirection(true);
        rp.setPercentage(100);
        rp.getSprite().setColor(RINGC[0]);
        if (!newRing && rp.getSprite().setBlendFunc) rp.getSprite().setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        sv.clkProg.addChild(rp, 1);
        sv.clkPT.push(rp);
        sv.clkProg.setPercentage = function (p) { rp.setPercentage(p); };
        sv.clkProg.getSprite = function () { return { setColor: function () {} }; };
        sv.clkProg.setVisible(false);
        layer.addChild(sv.clkProg, z + 1);
        // dia so giay cu cua TgKit: node AN (anh chot 04/11: vong dem ngay tren avatar, khong dia so rieng)
        sv.clkBase = new cc.Node();
        sv.clkBase.setVisible(false);
        layer.addChild(sv.clkBase, 0);
        // 05/11 (anh, luat chung): SO GIAY con lai GIUA avatar + lop toi tron duoi so; z = vong dem (z + 1, gan SAU) - duoi
        // bang ten / TOTAL / huy hieu tim / nut + bong bong emoji / bong "..." (z cao hon)
        sv.clkNum = clockNum(sv.d);
        sv.clkNum.setVisible(false);
        layer.addChild(sv.clkNum, z + 1);
        // Hearts khong co nguoi chia: dia "D" la node an
        sv.dealer = new cc.Node();
        sv.dealer.setVisible(false);
        layer.addChild(sv.dealer, 0);
        // diem cuoi van canh avatar (+n do / 0 xanh / thap nhat vang)
        sv.pts = new cc.Node();
        sv.pts.setCascadeOpacityEnabled(true);
        layer.addChild(sv.pts, z + 6);
        // la dem so (bot): lung burgundy + so kem
        if (!sv.me) {
            sv.mini = new cc.Node();
            sv.mini.setCascadeOpacityEnabled(true);
            layer.addChild(sv.mini, 22);
            if (has('hln_tb_counter')) sv.mini.addChild(imgH('hln_tb_counter', G.miniH), 1);
            sv.miniNum = T('', G.miniNum[2], { color: COL.cream, shadowColor: cc.color(30, 4, 10), shDY: 1.5 });
            sv.miniNum.setPosition(G.miniNum[0], G.miniNum[1]);
            sv.mini.addChild(sv.miniNum, 2);
            sv.mini.setVisible(false);
            sv.miniS = G.miniH / CardSprite.H;
        }
        sv.bubble = null;

        // 09/12 iOS ngang: ghe trai (ax 0) / phai (ax 1) lui vao trong le an toan S (HeartsLiner.safeX, Android = 0)
        var X = function (x) { var S = HLN.safeX(); return x + ((layer.W || cc.winSize.width) - 889 - 2 * S) * g.ax + S; };
        sv.relayout = function () {
            sv.ax = X(g.ring[0]); sv.ay = g.ring[1];
            sv.avatar.setPosition(sv.ax, sv.ay);
            sv.ring.setPosition(sv.ax, sv.ay);
            sv.turn.setPosition(sv.ax, sv.ay);
            // anh vong sang Codex (264 px): duong sang o ~0,88 ban kinh
            var ro = g.ringD;
            sv.turn.setScale(ro * 1.10 / 0.88 / (TonkUi.IMG.hln_fx_ring.w * PX) * PX);
            sv.clkProg.setPosition(sv.ax, sv.ay);
            // vong Codex: mep TRONG om sat mep ngoai vong dong (lan G.clk.gap du) -> day ~7 du, dong tam
            if (has('hln_tb_clk_ring')) sv.clkProg.setScale((ro / 2 - G.clk.gap) / TonkUi.IMG.hln_tb_clk_ring.rIn);
            else sv.clkProg.setScale(ro * G.clockK / 0.88 / TonkUi.IMG.hln_fx_ring.w);
            sv.clkProg._hlnS = sv.clkProg.getScale();
            sv.clkNum.setPosition(sv.ax, sv.ay);
            sv.namePlate.setPosition(X(g.plate[0]), g.plate[1]);
            sv.name.setPosition(X(g.plate[0]), g.plate[1] + 0.3);
            sv.chipPlate.setPosition(X(g.tot[0]), g.tot[1]);
            sv.chip.setPosition(X(g.tot[0]), g.tot[1] + 0.3);
            sv.heart.setPosition(sv.ax + g.heart[0], sv.ay + g.heart[1]);
            sv.pts.setPosition(sv.ax + g.pts[0], sv.ay + g.pts[1]);
            if (!sv.me) {
                sv.mx = X(g.mini[0]); sv.my = g.mini[1];
                sv.mini.setPosition(sv.mx, sv.my);
            }
        };
        sv.relayout();
        var parts = [sv.avatar, sv.ring, sv.namePlate, sv.name, sv.chipPlate, sv.chip, sv.heart];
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
            var nv = TonkUi.icon(key, sv.d, sv.d);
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
        /** Ten tren bang ten kem: chu nau den (mockup), dai thi thu cho vua bang. */
        sv.setName = function (s) {
            sv.name.setString(s);
            sv.name.setScale(1);
            HLN.fit(sv.name, g.plateW - 14);
        };
        sv.setChips = function (s) {
            sv.chip.setString('' + s);
            sv.chip.setScale(1);
            HLN.fit(sv.chip, g.totW - 14);
        };
        sv.setCount = function (n) {
            sv.cnt.setString('' + n);
            sv.cnt.setScale(1);
            HLN.fit(sv.cnt, G.heartD * 0.72);
        };
        sv.setInfo = function (s) { sv.setChips(s); };
        /** Diem cuoi van canh avatar: pill DO (+n diem phat) / XANH LA (0 - van sach) / VANG (thap nhat van), nay vao. */
        sv.showPts = function (v, col) {
            sv.pts.removeAllChildren(true);
            var str = '' + v, n = parseInt(str, 10) || 0;
            var gold = !!(col && col.r > 240 && col.g > 200 && col.b < 120);
            var key = gold ? 'hln_tag_pt_gold' : (n === 0 ? 'hln_tag_pt_green' : 'hln_tag_pt_red');
            var t = T(str, 20, { color: gold ? INK : WHITE, shadow: !gold, shadowColor: cc.color(40, 0, 8), shDY: 1.5 });
            var w = Math.max(54, t.getContentSize().width + 30);
            if (has(key)) sv.pts.addChild(HLN.slice9(key, w + 2 * HLN.PADU, 28 + 2 * HLN.PADU), 0);
            t.setPosition(0, 0.8);
            sv.pts.addChild(t, 1);
            sv.pts.setVisible(true);
            sv.pts.stopAllActions();
            sv.pts.setScale(0.2);
            sv.pts.setOpacity(255);
            sv.pts.runAction(cc.sequence(cc.scaleTo(0.16, 1.15).easing(cc.easeSineOut()), cc.scaleTo(0.1, 1)));
            // vanh avatar sang theo mau trang thai (luat 17) suot luc hien diem
            sv.turn.stopAllActions();
            sv.turn.setColor(gold ? COL.win : (n === 0 ? COL.clean : COL.pts));
            sv.turn.setOpacity(255);
            sv.turn.setVisible(sv.on !== false);
            sv.turn.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.5, 150), cc.fadeTo(0.5, 255))));
        };
        sv.hidePts = function () {
            sv.pts.removeAllChildren(true);
            sv.pts.setVisible(false);
            sv.avatar.setColor(WHITE);
            sv.turn.stopAllActions();
            sv.turn.setColor(COL.turn);
            sv.turn.setOpacity(255);
            sv.turn.setVisible(false);
        };
        /** Den luot: vong dem nguoc da noi (luat 23) - khong them vanh rieng. */
        sv.setTurn = function (on) { sv._turnOn = !!on; };
        /** So la con lai tren la dem so (bot). */
        sv.setLeft = function (n, on) {
            if (!sv.mini) return;
            sv.mini.setVisible(!!on && n > 0);
            sv.miniNum.setString('' + n);
        };
        /** Trong luc tim nguoi: an TOTAL + tim + la dem so (bang ten van hien "FINDING..." - mockup hl_finding). */
        sv.finding = function (on) {
            var vis = !on && sv.on !== false;
            sv.chipPlate.setVisible(vis);
            sv.chip.setVisible(vis);
            sv.heart.setVisible(vis);
            if (on && sv.mini) sv.mini.setVisible(false);
        };
        return sv;
    }
    HLN.seat = hlnSeat;

    /* ===================================================================== *
     * BANG HAM GHI DE HeartsTable
     * ===================================================================== */
    var M = HLN.table = HLN.table || {};

    /** x tren man 889 -> x that theo neo ngang `ax`. */
    /** 09/12 iOS ngang: nhom neo trai / phai lui vao trong le an toan S hai ben (HeartsLiner.safeX; S = 0 y nhu cu). */
    M._hlnX = function (x, ax) {
        var S = HLN.safeX(), k = (ax === undefined ? 0.5 : ax);
        return x + (this.W - 889 - 2 * S) * k + S;
    };
    /** Tam vong chu thap giua ban (cho bon la don ve). */
    M._hlnMid = function () { return { x: this._hlnX(G.mid[0]), y: G.mid[1] }; };

    /** Nut MENU vuong kem goc tren trai (mockup), khong lot bang. */
    M._tgSkin = function () {
        var self = this;
        if (this._hudBg) this._hudBg.setVisible(false);
        if (this._btnExit) this._btnExit.setVisible(false);
        if (this._coinTag) this._coinTag.setVisible(false);
        if (this._lbTitle) this._lbTitle.setVisible(false);
        this.W = this.W || cc.winSize.width;
        this._tgClose = this._hlnImgBtn(has('hln_tb_menu') ? 'hln_tb_menu' : null, null, G.menuW,
                                        function () { self._tgMenu(); });
        this._tgClose.setLocalZOrder(CardTable.Z_HUD);
        this._tgClose.setPosition(this._hlnX(G.menu[0], 0), G.menu[1]);
    };

    /** Nen 5 ban Liner (HeartsLiner.tableBg: man rong chi gian dai giua). */
    M._buildFelt = function () {
        TonkUi.preload();
        this._tgBg = HLN.tableBg(this.W || cc.winSize.width, this.H || cc.winSize.height);
        this.addChild(this._tgBg, 0);
    };

    M._refreshSkin = function () {
        if (this._tgBg && this._tgBg.getParent()) this._tgBg.removeFromParent(true);
        this._tgBg = HLN.tableBg(this.W, this.H);
        this.addChild(this._tgBg, 0);
        var ch = this.getChildren(), i;
        for (i = 0; i < ch.length; i++) {
            if (ch[i] && ch[i]._applyFrame && ch[i].cardId !== undefined && !ch[i].faceUp) ch[i]._applyFrame();
        }
    };

    /**
     * Vi goc tren phai (mockup hl_table): bang kem vien dong, chu "YOUR WALLET:" nau den ben trai, dong xu vang, so
     * kem trong long burgundy. Giu ten bien cu (_coinPlate / _coinLb / _coinXY / _coinBump) - xu bay va refreshCoins
     * dung chung.
     */
    M._tgCoinTopRight = function () {
        var x = this._hlnX(G.wallet[0], 1), y = G.wallet[1];
        if (!this._coinLb) {
            var box = new cc.Node();
            this.addChild(box, 6);
            this._coinBox = box;
            this._coinPlate = has('hln_tb_wallet') ? imgW('hln_tb_wallet', G.walletW) : new cc.Node();
            box.addChild(this._coinPlate, 0);
            this._coinIcon = new cc.Node();
            this._coinIcon.setPosition(G.walletCoin[0], G.walletCoin[1]);
            box.addChild(this._coinIcon, 1);
            var lb = T('', G.walletNum[2], { color: COL.cream, shadowColor: cc.color(30, 4, 10), shDY: 1.5 });
            lb.setPosition(G.walletNum[0], G.walletNum[1]);
            box.addChild(lb, 1);
            var set0 = lb.setString;
            lb.setString = function (v) { set0.call(lb, HLN.commas(v)); HLN.fit(lb, 60); };
            this._coinLb = lb;
            this._walletLb = T('YOUR WALLET:', G.walletLb[2], { color: TEAL, noto: true, shadow: false, ax: 0 });
            this._walletLb.setPosition(G.walletLb[0], G.walletLb[1]);
            box.addChild(this._walletLb, 1);
        }
        this._coinBox.setPosition(x, y);
        if (!this._walletBusy) this._coinLb.setString('' + CardProfile.coins());
        this._coinXY = { x: x + G.walletCoin[0], y: y + G.walletCoin[1] };
        this._coinBump = this._coinBox;
    };

    /** Vi dang dem len (_hlnWalletUp) thi refreshCoins khong nhay so. */
    M.refreshCoins = function () {
        if (this._walletBusy) return;
        TgKit.table.refreshCoins.call(this);
    };

    /** So vi DEM tu `from` toi `to`, nay pop o cuoi (luat 20). Dem xong dat lai dung so CardProfile. */
    M._hlnWalletUp = function (from, to) {
        var self = this, lb = this._coinLb;
        if (!lb || !lb.getParent()) return;
        this._walletBusy = (this._walletBusy | 0) + 1;
        lb.stopAllActions();
        lb.setScale(1);
        HLN.countUp(lb, from, to, 0.6, function (v) { return v; }, 0);
        lb.runAction(cc.sequence(cc.delayTime(0.85), cc.callFunc(function () {
            self._walletBusy = Math.max(0, (self._walletBusy | 0) - 1);
            if (!self._walletBusy) TgKit.table.refreshCoins.call(self);
        })));
    };

    /** Giu so vi dung yen (on) tu luc cong / tru xu toi luc xu bay toi; tu tha sau 10 s (man moon ~5,5 s moi toi dong xu). */
    M._hlnHoldWallet = function (on) {
        var self = this;
        if (on) {
            if (this._wHold) return;
            this._wHold = true;
            this._walletBusy = (this._walletBusy | 0) + 1;
            this.scheduleOnce(function () { self._hlnHoldWallet(false); }, 10);
        } else if (this._wHold) {
            this._wHold = false;
            this._walletBusy = Math.max(0, (this._walletBusy | 0) - 1);
            if (!this._walletBusy) TgKit.table.refreshCoins.call(this);
        }
    };

    /** Xu bay Liner (luat 20): dong xu 46 diem bung ra, xoay lat, bay cong ve dong xu cua vi. */
    M._flyCoins = function (fromX, fromY, count, onLand) {
        var self = this;
        HLN.flyCoins(this, fromX, fromY, count, this._coinXY || { x: this.W - 60, y: this.H - 30 }, onLand,
                     function () { HLN.bump(self._coinBump || self._coinPlate); });
    };

    /** Cua hang / luat Liner (HeartsLinerShop.js / HeartsLinerLobby.js) - chua co thi ban chung. */
    M._tgStore = function () {
        var self = this;
        if (HLN.openShop) {
            return HLN.openShop(this, {
                onChange: function () { self.refreshCoins(); self._refreshSkin(); },
                onClose: function () { self.refreshCoins(); }
            });
        }
        return TgKit.table._tgStore.call(this);
    };
    M._tgRules = function () {
        if (HLN.openRules) return HLN.openRules(this);
        return TgKit.table._tgRules.call(this);
    };

    /**
     * MENU tha (mockup hl_menu): bang kem khung go gu 4 dong (tui / loa / sach / cau tau) ngay duoi nut MENU - SHOP /
     * SOUND (cong tac ON hong / OFF xanh dem) / GAME RULES / LEAVE GAME (do). Cham dong SOUND bat / tat ca nhac lan tieng
     * (CardSnd), bang VAN MO. Cham ngoai bang = dong. Ban test (TgKit.cheatOn) them nut CHEAT duoi bang.
     */
    // do tren mockup hl_menu (tbl/cut_tbl.py): tam bang, hang chu (y), le trai chu, cong tac BAT ve san (tam, rong)
    var MENU = { panel: [159.7, 324.1], rowsY: [409.6, 355.6, 301.5, 244.4], lbX: [108.4, 108.4, 113.1, 124.9], x0: 18, x1: 300, rowH: 52,
                 // 09/11 (anh: "Gui menu: size button sound bi loi off nho hon on"): ON ve SAN trong bang (do px menu_panel:
                 // 139 x 52,5 px = 77,2 x 29,2 diem), OFF cu 64 rong (= 61 x 26 nhin thay) -> nho hon. OFF nay = DUNG co ON:
                 // cao 29,2 (phong deu 1,03) + 9-slice ngang toi 77,2 (khong ep chu / num), de kin ON ben duoi.
                 size: 21, dim: 110, sw: [244.4, 355.6], swOnW: 77.2, swOnH: 29.2 };
    M._tgMenu = function () {
        var self = this, ox = this._hlnX(0, 0);
        var root = new cc.Node();
        this.addChild(root, CardTable.Z_POPUP);
        var dim = new cc.LayerColor(cc.color(0, 0, 0, 255), this.W, this.H);
        dim.setOpacity(0);
        dim.runAction(cc.fadeTo(0.12, MENU.dim));
        root.addChild(dim, 0);
        if (has('hln_tb_menu')) {
            var mb = imgW('hln_tb_menu', G.menuW);
            mb.setPosition(G.menu[0] + ox, G.menu[1]);
            root.addChild(mb, 1);
        }
        var a = TonkUi.IMG.hln_tb_menu_panel, ph = (a.h - 6) * PX;
        var top = MENU.panel[1] + ph / 2;
        var box = new cc.Node();
        box.setPosition(MENU.panel[0] + ox, top);
        root.addChild(box, 2);
        if (has('hln_tb_menu_panel')) HLN.put(box, 'hln_tb_menu_panel', 0, -ph / 2, 0);
        var hasSnd = (typeof CardSnd !== 'undefined');
        var sw = null;
        var rows = [
            { label: 'SHOP', cb: function () { self._tgStore(); } },
            { label: 'SOUND', stay: true, sound: true, cb: function () {
                if (!hasSnd) return;
                var on = !(CardSnd.isOn('sfx') || CardSnd.isOn('music'));
                CardSnd.setOn('sfx', on);
                CardSnd.setOn('music', on);
                if (on) { CardSnd.play('click'); HLN.music('table'); }
                if (sw) { sw.on.setVisible(on); sw.off.setVisible(!on); }
            } },
            { label: 'GAME RULES', cb: function () { self._tgRules(); } },
            { label: 'LEAVE GAME', color: HLN.RED, cb: function () { CardTable.prototype.askLeave.call(self); } }
        ];
        var rects = [], i;
        for (i = 0; i < rows.length; i++) {
            var ry = MENU.rowsY[i] - top;
            var lb = T(rows[i].label, MENU.size, { color: rows[i].color || TEAL, noto: true, shadow: false, ax: 0 });
            lb.setPosition(MENU.lbX[i] - MENU.panel[0], ry);
            HLN.fit(lb, rows[i].sound ? 96 : 176);
            box.addChild(lb, 2);
            if (rows[i].sound) {
                var son = hasSnd && (CardSnd.isOn('sfx') || CardSnd.isOn('music'));
                var swOff = new cc.Node();
                if (has('hln_tb_sw_off')) {
                    var oa = TonkUi.IMG.hln_tb_sw_off, ok = MENU.swOnH / ((oa.h - 6) / 1.8);
                    swOff = HLN.slice9('hln_tb_sw_off', MENU.swOnW / ok + 2 * HLN.PADU, oa.h / 1.8);
                    swOff.setScale(swOff.getScale() * ok);
                }
                sw = { on: new cc.Node(), off: swOff };
                sw.on.setPosition(MENU.sw[0] - MENU.panel[0], MENU.sw[1] - top);
                sw.off.setPosition(MENU.sw[0] - MENU.panel[0], MENU.sw[1] - top);
                sw.on.setVisible(son);
                sw.off.setVisible(!son);
                box.addChild(sw.on, 2);
                box.addChild(sw.off, 2);
            }
            rects.push(cc.rect(MENU.x0 + ox, MENU.rowsY[i] - MENU.rowH / 2, MENU.x1 - MENU.x0, MENU.rowH));
        }
        if (TgKit.cheatOn()) {
            var ch = HLN.button(root, 'navy', 'CHEAT', 120, function () { root.removeFromParent(true); self._tgCheat(); },
                                { size: 18, h: 40 });
            ch.setPosition(MENU.panel[0] + ox, top - ph - 26);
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
        root._hlnRows = rows;
        return root;
    };

    /**
     * Hop hoi (LEAVE MATCH? / TRY AN EASIER TABLE? va moi confirmBox khac): popup Liner (HeartsLiner.askBox, mockup
     * hl_confirm_f / hl_easier). LEAVE = cau tau + dong canh bao do (chu tu askLeave / leaveWarning); EASIER = dong ho
     * may tau "SLOW" + dong chu nau.
     */
    var EASY = { w: 470, h: 248, dy: -7.2, titleDY: 0, artY: 42, subY: -22.6, subSize: 23, btnY: -66, btnX: 103,
                 btnW: 175, btnSize: 28 };
    /**
     * Pha san giua ban (mockup hl_broke): popup Liner "OUT OF COINS" - ruong go RONG (Codex k_chest) co quang vang,
     * dong do burgundy "You need N coins to keep playing." + dong nau (TgKit.brokeLine), nut LOBBY xanh dem.
     * Giu hop dong TgKit._tgBroke: du coin -> false; da chan -> true; _brokeOpen chong mo hai lan.
     */
    // do tren mockup hl_broke: tam khung y 246 (dy -4), ruong +47 rong 134, dong 1 -23 (rong 416), dong 2 -49 (rong 385),
    // nut LOBBY -95 rong 199
    var BROKE = { w: 500, h: 284, dy: -4, artY: 47, artW: 134, l1Y: -23, l1Size: 24, l1W: 418, l2Y: -49, l2Size: 18.5,
                  l2W: 388, btnY: -95, btnW: 199, btnSize: 27, title: 33 };
    M._tgBroke = function (need) {
        if (CardProfile.coins() >= (need | 0)) return false;
        if (this._brokeOpen) return true;
        var self = this, B = BROKE;
        this._brokeOpen = true;
        CardProfile.flush();
        var p = HLN.popup(this, B.w, B.h, { title: 'OUT OF COINS', titleSize: B.title, dy: B.dy, onBack: function () {} });
        p.node._onBack = function () {};
        var b = p.box;
        if (has('hln_tb_chest')) {
            var gl = HLN.fx.burst(b, 0, B.artY, 1, 0.72, 0.12, cc.color(255, 214, 120));
            gl.runAction(cc.fadeTo(0.6, 150));
            var art = imgW('hln_tb_chest', B.artW), s0 = art.getScale();
            art.setPosition(0, B.artY);
            b.addChild(art, 2);
            art.setScale(s0 * 0.4);
            art.runAction(cc.sequence(cc.delayTime(0.08), cc.scaleTo(0.3, s0).easing(cc.easeBackOut())));
        }
        var l1 = T('You need ' + need + ' coins to keep playing.', B.l1Size, { black: true, color: cc.color(138, 16, 26), shadow: false });
        HLN.fit(l1, B.l1W);
        l1.setPosition(0, B.l1Y);
        b.addChild(l1, 3);
        var l2 = T(TgKit.brokeLine(), B.l2Size, { noto: true, color: COL.teal, shadow: false });
        HLN.fit(l2, B.l2W);
        l2.setPosition(0, B.l2Y);
        b.addChild(l2, 3);
        var lb = HLN.button(b, 'navy', 'LOBBY', B.btnW, function () {
            p.close();
            self._brokeOpen = false;
            if (self.scene && self.scene.backToLobby) self.scene.backToLobby();
        }, { size: B.btnSize });
        lb.setPosition(0, B.btnY);
        return true;
    };

    M.confirmBox = function (title, sub, onYes, onNo) {
        var leave = /^LEAVE/.test(title || '');
        var easier = /EASIER/.test(title || '');
        var art = leave ? 'hln_ui_gate' : (easier && has('hln_tb_gauge') ? 'hln_tb_gauge' : null);
        var E = easier ? EASY : null;
        var p = HLN.askBox(this, {
            title: title,
            warn: leave ? sub : null,
            art: art,
            artCol: easier ? cc.color(255, 214, 120) : undefined,
            yes: 'CONFIRM', no: 'CANCEL',
            onYes: onYes, onNo: onNo,
            w: E ? E.w : undefined, h: E ? E.h : undefined, dy: E ? E.dy : undefined, g: E || undefined
        });
        if (!leave && sub) {
            var s = T(sub, E ? E.subSize : 22, { noto: true, color: TEAL, shadow: false });
            s.setPosition(0, E ? E.subY : (art ? HLN.ASK.subY - 4 : 8));
            HLN.fit(s, (E ? E.w : HLN.ASK.w) - 40);
            p.box.addChild(s, 3);
        }
        return p.node;
    };

    /**
     * Thong bao = BANG XANH DEM vien dong bo tron (mockup hl_toast "HEARTS NOT BROKEN YET"): giua ban, chu kem serif
     * to, dai thi xuong hai dong. Khong duoi, khong dinh ghe nao (bai hoc Pusoy Dos). Bang dang mo popup thi len tren
     * cung, sat mep tren.
     */
    M._toast = function (msg, col) {
        if (this._toastNode && this._toastNode.getParent()) this._toastNode.removeFromParent(true);
        this._toastNode = null;
        var t = new cc.Node();
        t.setCascadeOpacityEnabled(true);
        var lines = this._hlnWrap(msg, 18);
        var size = G.toast[2], lbs = [], maxW = 0, i;
        for (i = 0; i < lines.length; i++) {
            var lb = T(lines[i], size, { black: true, color: col || COL.cream, shadowColor: cc.color(0, 0, 0), shDY: 2 });
            HLN.fit(lb, (this.W || 889) - 120);
            lbs.push(lb);
            maxW = Math.max(maxW, lb.getContentSize().width * lb.getScaleX());
        }
        var lh = size * 0.93, th = Math.max(G.toastH, lines.length * lh + 26);   // mockup: hai dong chu hoa cach 29 du
        var bg = has('hln_tag_toast') ? HLN.slice9('hln_tag_toast', maxW + G.toastPad + 2 * HLN.PADU, th + 2 * HLN.PADU) : new cc.Node();
        t.addChild(bg, 0);
        for (i = 0; i < lbs.length; i++) {
            lbs[i].setPosition(0, ((lbs.length - 1) / 2 - i) * lh + 1);
            t.addChild(lbs[i], 1);
        }
        var top = this._tgPopupOpen();
        t._tgToast = true;
        t.setPosition(top ? this.W / 2 : this._hlnX(G.toast[0]), top ? this.H - 76 : G.toast[1]);
        this.addChild(t, top ? CardTable.Z_POPUP + 1 : CardTable.Z_HUD - 1);
        this._toastNode = t;
        var self = this;
        t.setScale(0.6);
        t.runAction(cc.sequence(
            cc.scaleTo(0.16, 1).easing(cc.easeBackOut()),
            cc.delayTime(1.5), cc.fadeOut(0.4),
            cc.callFunc(function () { if (self._toastNode === t) self._toastNode = null; }),
            cc.removeSelf()));
    };

    /**
     * Cat chuoi dai hon `n` ky tu thanh HAI dong CAN NHAU (mockup hl_toast: "HEARTS NOT / BROKEN YET") - chon cho cat
     * theo dau cach sao cho dong dai hon ngan nhat.
     */
    M._hlnWrap = function (s, n) {
        s = '' + s;
        // 09/11: chuoi da co xuong dong = dong do nguoi goi chot (truoc day ca ky tu xuong dong lot vao MOT nhan -> hai
        // dong chong nhau: "YOU ALREADY PEEKED AT DOUG / ONE PEEK..." o anh r_peek_seen)
        if (s.indexOf('\n') >= 0) return s.split('\n');
        if (s.length <= n) return [s];
        var words = s.split(' '), best = -1, bestL = 1e9, i;
        for (i = 1; i < words.length; i++) {
            var l = Math.max(words.slice(0, i).join(' ').length, words.slice(i).join(' ').length);
            if (l < bestL) { bestL = l; best = i; }
        }
        if (best < 0) return [s];
        return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
    };

    /**
     * Ban dung lan dau: ghe Liner, khung o la, nut, SORT, PEEK. Thay TrickTable._build (giu ten bien de cac ham luat
     * dung chung: _seat, _btns, _btnSort, _lb, _dnHot).
     */
    M._build = function () {
        var self = this, i;
        this.W = cc.winSize.width; this.H = cc.winSize.height;
        this._dnHot = new cc.DrawNode();
        this.addChild(this._dnHot, 3);
        // ba nhan cu TrickTable (an) - cho khac con tro toi
        this._lb = { hand: new cc.Node(), a: new cc.Node(), b: new cc.Node() };
        for (var k in this._lb) { this._lb[k].setVisible(false); this._lb[k].setString = function () {}; this.addChild(this._lb[k]); }

        // 09/11: HANG 4 O LA NGANG (moi nguoi mot o + the ten duoi o) thay vong chu thap - la danh ra bay VAO O nguoi danh;
        // o nguoi dang toi luot vien vang loe. this._hlnSlot = khung o cua MINH (keo la len ban thi nhap nhay - _tgHotBox).
        this._hlnTSRoot = new cc.Node();
        this._hlnTSRoot.setVisible(false);
        this.addChild(this._hlnTSRoot, TrickTable.Z_TRICK - 1);
        this._hlnTS = [];
        for (i = 0; i < 4; i++) {
            var g0 = new cc.Node();
            this._hlnTSRoot.addChild(g0, 0);
            var fr = tslotImg('hln_tb_tslot');
            g0.addChild(fr, 0);
            var fon = tslotImg('hln_tb_tslot_on');
            fon.setVisible(false);
            g0.addChild(fon, 1);
            var tg = has('hln_tb_tslot_tag') ? HLN.img('hln_tb_tslot_tag') : new cc.Node();
            tg.setPosition(0, G.tslot.tagDY);
            g0.addChild(tg, 2);
            var nm = T(i === 0 ? 'YOU' : '', G.tslot.nameSize, { noto: true, color: TEAL, shadow: false });   // 09/11 teal tren the kem
            nm.setPosition(0, G.tslot.tagDY + 0.6);
            g0.addChild(nm, 3);
            this._hlnTS.push({ node: g0, frame: fr, on: fon, tag: tg, name: nm, nm: i === 0 ? 'YOU' : '' });
        }
        this._hlnSlot = this._hlnTS[0].frame;
        this._lbTurn = T('', G.line[2], { color: WHITE, shadowColor: SH, shDY: 1.5 });
        this.addChild(this._lbTurn, 6);

        var sides = ['me', 'left', 'top', 'right'];       // Hearts: ghe 1 TRAI, 2 TREN, 3 PHAI (spots L T R)
        this._seat = [];
        for (i = 0; i < 4; i++) this._seat.push(hlnSeat(this, sides[i], 40));
        this._seat[0].setName('YOU');

        this._btnOrder = ['pass', 'play', 'hint'];
        this._btns = {};
        this._btns.pass = this._hlnBtn('hln_tb_pass', 'hln_tb_pass_off', 'PASS', G.btn.pass, false, function () { self._onPass(); });
        this._btns.play = this._hlnBtn('hln_tb_play', 'hln_tb_play_off', 'PLAY', G.btn.play, false, function () { self._onPlay(); });
        this._btns.hint = this._hlnBtn('hln_tb_hint', 'hln_tb_hint_off', 'HINT', G.btn.hint, true, function () { self._onHint(); });
        this._btns.peek = this._hlnImgBtn('hln_tb_peek_on', 'hln_tb_peek_off', G.peekW, function () { self._onPeek(); });
        // da xem bai van nay: nut PEEK xam + dau tich xanh (Codex k_misc - mockup hl_peek)
        if (has('hln_tb_peek_used')) {
            var pu = imgW('hln_tb_peek_used', G.peekW);
            pu.setVisible(false);
            this._btns.peek.vis.addChild(pu, 1);
            this._btns.peek._used = pu;
        }
        this._btnSort = this._hlnImgBtn(has('hln_tb_sort') ? 'hln_tb_sort' : null, null, G.sortD,
                                        function () { snd('shuffle'); self._ttSort(); });
        this._btnSort.setLocalZOrder(TrickTable.Z_TRICK + 30);

        this._clockBuild();
        this._layout(0);
        this._initTouch();
        HLN.music('table');
    };

    /**
     * Nut pill (anh Codex trong, chu ve bang code - mockup hl_btns_f): `g` = [x, y, w, h] nhin thay. Tat = anh CUNG MAU
     * toi ~40 % (off) + chu xam. Cung giao dien TgKit.button: setEnabled / isEnabled / setLabel / setAd / isAd.
     * `dark` = nut sang (HINT ho phach): 09/11 chu TRANG vien ho phach dam (luat anh: khong chu nau den tren nut / nen sang).
     */
    M._hlnBtn = function (key, offKey, label, g, dark, cb) {
        var w = g[2], h = g[3], P2 = 2 * HLN.PADU;
        var node = new cc.Node();
        node.setContentSize(w, h);
        node.setAnchorPoint(0.5, 0.5);
        node.setCascadeOpacityEnabled(true);
        var vis = new cc.Node();
        vis.setCascadeOpacityEnabled(true);
        vis.setPosition(w / 2, h / 2);
        node.addChild(vis);
        var on = has(key) ? HLN.slice9(key, w + P2, h + P2) : new cc.Node();
        vis.addChild(on, 0);
        var off = (offKey && has(offKey)) ? HLN.slice9(offKey, w + P2, h + P2) : null;
        if (off) { vis.addChild(off, 0); off.setVisible(false); }
        var onCol = WHITE;
        var lb = T(label, G.btnSize, { color: onCol, outline: dark ? cc.color(112, 52, 0) : cc.color(40, 10, 30),
                                       outlineW: dark ? 1.4 : 1.2, shadow: true, shadowColor: SH, shDY: 1.5 });
        lb.setPosition(0, 1);
        vis.addChild(lb, 2);
        var en = true, ad = false;
        node.setEnabled = function (v) {
            v = !!v;
            if (v === en) return;
            en = v;
            if (off) { on.setVisible(en); off.setVisible(!en); }
            // chu tat (mockup hl_btns_f hang 2): xam mo tren nen toi
            lb.setColor(en ? onCol : cc.color(150, 146, 152));
            // bong chu (con dau) - moi nut deu co (09/11 HINT cung chu trang co bong)
            var sh = lb.getChildren ? lb.getChildren()[0] : null;
            if (sh && sh !== lb.lb && sh.setVisible) sh.setVisible(en);
        };
        node.isEnabled = function () { return en; };
        node.vis = vis;
        node.lb = lb;
        node.setLabel = function (s) { lb.setString(s); };
        node.setAd = function (v) { ad = !!v; };
        node.isAd = function () { return ad; };
        HLN.touchIn(node, vis, w, h, function () { if (en && cb) cb(); });
        this.addChild(node, 8);
        return node;
    };

    /** Nut anh nguyen (chu / icon ve san tren anh): rong `w` du nhin thay; offKey = anh tat. */
    M._hlnImgBtn = function (key, offKey, w, cb) {
        var a = key ? TonkUi.IMG[key] : null;
        var k = a ? w / ((a.w - 6) * PX) : 1, h = a ? (a.h - 6) * PX * k : w;
        var node = new cc.Node();
        node.setContentSize(w, h);
        node.setAnchorPoint(0.5, 0.5);
        node.setCascadeOpacityEnabled(true);
        var vis = new cc.Node();
        vis.setCascadeOpacityEnabled(true);
        vis.setPosition(w / 2, h / 2);
        node.addChild(vis);
        var on = (key && has(key)) ? HLN.img(key) : new cc.Node();
        if (key && has(key)) on.setScale(on.getScale() * k);
        vis.addChild(on, 0);
        var off = (offKey && has(offKey)) ? HLN.img(offKey) : null;
        if (off) { off.setScale(off.getScale() * k); vis.addChild(off, 0); off.setVisible(false); }
        node._on = on;
        node._off = off;
        var en = true, ad = false;
        node.setEnabled = function (v) {
            v = !!v;
            if (v === en) return;
            en = v;
            if (off) { on.setVisible(en); off.setVisible(!en); }
            else if (on.setColor) { on.setColor(en ? WHITE : cc.color(140, 144, 156)); }
        };
        node.isEnabled = function () { return en; };
        node.vis = vis;
        node.setLabel = function () {};
        node.setAd = function (v) { ad = !!v; };
        node.isAd = function () { return ad; };
        HLN.touchIn(node, vis, w, h, function () { if (en && cb) cb(); });
        this.addChild(node, 8);
        return node;
    };

    M._layout = function (topPad) {
        this.topPad = topPad || 0;
        if (this._tgClose) this._tgClose.setPosition(this._hlnX(G.menu[0], 0), G.menu[1]);
        var W = cc.winSize.width, H = cc.winSize.height;
        this.W = W; this.H = H;
        this.us = 1;
        this.handY = G.hand.y;
        this.handS = G.hand.S;
        this.handL = this._hlnX(G.hand.L);
        this.handR = this._hlnX(G.hand.R);
        this.btnY = G.btn.play[1];
        this.midY = G.tslot.y;              // 09/11: bon la don ve GIUA HANG O (TrickTable._collectRun)
        this.trickS = G.tslot.S;
        this.trickDX = G.trick.dx;
        this.trickDY = G.trick.dy;
        this.lineY = G.line[1];
        this.toastY = G.toast[1];
        this.oppS = G.reveal.S;
        this.topY = G.seat.top.ring[1];
        this.seatY = G.seat.left.ring[1];
        for (var i = 0; i < this._seat.length; i++) this._seat[i].relayout();
        this._tgCoinTopRight();
        this._infoX = 13; this._infoTop = G.info[1] + G.infoH / 2; this._infoW = G.infoW; this._infoBot = G.info[1] - G.infoH / 2;
        if (this.state || this._infoNode) this._hlnInfo();
        this._tgDeckN = 52;
        this._tgDealS = G.dealS;
        this._tgDealDY = G.dealDY;
        var mp = this._hlnMid();
        for (var t9 = 0; t9 < this._hlnTS.length; t9++) {
            var q9 = this._trickXY(t9);
            this._hlnTS[t9].node.setPosition(q9.x, q9.y);
        }
        this._lbTurn.setPosition(this._hlnX(G.line[0]), G.line[1]);
        var b = G.btn;
        this._btns.pass.setPosition(this._hlnX(b.pass[0]), b.pass[1]);
        this._btns.play.setPosition(this._hlnX(b.play[0]), b.play[1]);
        this._btns.hint.setPosition(this._hlnX(b.hint[0]), b.hint[1]);
        this._btns.peek.setPosition(this._hlnX(G.peek[0], 1), G.peek[1]);
        this._btnSort.setPosition(this._hlnX(G.sort[0], 1), G.sort[1]);
        this._hlnEmoPos();
        if (this._hlnPassN && this._hlnPassN.getParent() && this.state) this._hlnPassSign();
        if (this.state) this._syncAll(0);
        return mp;
    };

    /** Vi tri la trong vong chu thap (mockup hl_table): tam = _hlnMid, la lech ve phia nguoi danh. */
    M._trickXY = function (seat) {
        // 09/11: o cua ghe trong HANG NGANG (o thu `seat` tu trai sang = thu tu danh YOU -> trai -> tren -> phai)
        return { x: this._hlnX(G.mid[0]) + (seat - 1.5) * G.tslot.pitch, y: G.tslot.y };
    };

    /* == bang thong tin canh MENU ============================================= */

    /**
     * Bang HAND n  PLAY TO 50 / tim + HEARTS BROKEN (do co) | HEARTS SAFE (kem vien nau) - mockup hl_table / hl_pass.
     * Anh bang kem trong (Codex ip_hud), chu nau den. Giu hop dong cu: `_infoCard.v` = [HAND, PLAY TO, HEARTS ...],
     * `_tgHandLbl` = chu HAND n (dich bay cua bang HAND n).
     */
    M._hlnInfo = function () {
        var x = this._hlnX(G.info[0], 0), y = G.info[1];
        if (!this._infoNode) {
            var nd = new cc.Node();
            this.addChild(nd, CardTable.Z_HUD - 3);
            this._infoNode = nd;
            if (has('hln_tb_info')) nd.addChild(imgW('hln_tb_info', G.infoW), 0);
            var s = G.infoSize;
            var hand = T('', s, { color: TEAL, noto: true, shadow: false, ax: 0 });
            hand.setPosition(G.infoHand[0], G.infoHand[1]);
            nd.addChild(hand, 2);
            var to = T('', s, { color: TEAL, noto: true, shadow: false, ax: 0 });
            to.setPosition(G.infoTo[0], G.infoTo[1]);
            nd.addChild(to, 2);
            // hai nhan rieng: HEARTS BROKEN do co (v[2] - dich bay cua chu HEARTS BROKEN, luon mang chu do) va HEARTS SAFE
            // kem vien nau (mockup hl_pass); bat / tat theo trang thai
            var hb = T('HEARTS BROKEN', s, { color: COL.pts, noto: true, shadow: false, ax: 0 });
            hb.setPosition(G.infoHB[0], G.infoHB[1]);
            HLN.fit(hb, 136);
            nd.addChild(hb, 2);
            var hs = T('HEARTS SAFE', s, { color: COL.cream, ax: 0, outline: COL.brown, outlineW: 0.9, shadowColor: COL.brown, shDY: 1.4 });
            hs.setPosition(G.infoHB[0], G.infoHB[1]);
            HLN.fit(hs, 136);
            nd.addChild(hs, 2);
            var ic = new cc.Node();
            ic.setPosition(G.infoIcon[0], G.infoIcon[1]);
            nd.addChild(ic, 2);
            this._infoCard = { node: nd, v: [hand, to, hb] };
            this._hlnInfoHB = hb;
            this._hlnHbLbl = hb;
            this._hlnInfoSafe = hs;
            this._hlnInfoIcon = ic;
            this._hlnInfoState = null;
        }
        this._infoNode.setPosition(x, y);
        var st = this.state;
        // chua chia (dang tim nguoi - mockup hl_finding): bang van hien HAND 1 / PLAY TO muc ban / HEARTS SAFE
        var tg = st ? st.target : (HeartsTable.getTarget ? HeartsTable.getTarget() : 50);
        this._infoCard.v[0].setString('HAND ' + (st ? st.handNo : 1));
        this._infoCard.v[1].setString('PLAY TO ' + tg);
        this._tgHandLbl = this._infoCard.v[0];
        // HEARTS BROKEN chi doi khi hoat canh vo tim (HeartsLinerShow) da cho phep - _hbShown bat truoc, chu bay ve
        // roi moi doi; o day doc thang state
        this._hlnInfoSet(!!(st && st.heartsBroken));
        return this._infoCard;
    };

    /** Dong 2 cua bang thong tin: tim vo + HEARTS BROKEN do co / tim kem + HEARTS SAFE kem vien nau (luat 17). */
    M._hlnInfoSet = function (broken) {
        if (!this._infoCard) return;
        if (this._hlnInfoState === broken) return;
        this._hlnInfoState = broken;
        var ic = this._hlnInfoIcon;
        this._hlnInfoHB.setVisible(broken);
        this._hlnInfoSafe.setVisible(!broken);
        ic.removeAllChildren(true);
        var k = broken ? 'hln_tb_heart_on' : 'hln_tb_heart_off';
        if (has(k)) ic.addChild(imgH(k, G.infoIconD), 0);
    };

    M._syncInfo = function () {
        this.refreshCoins();
        this._hlnInfo();
        // lan DAU co tim vo trong van: hoat canh HEARTS BROKEN (HeartsLinerShow / ban goc HeartsTable)
        if (this.state.heartsBroken && !this._hbShown) {
            this._hbShown = true;
            this._hbStage();
        }
        var t = this._turnText();
        this._setTurnLine(t.name || '', t.rest || '', t.col, t.pre || '');
        this._hlnSlotSync();
    };

    /** Khung o la trong cua minh: chi hien khi den luot minh VA vong da co la (mockup hl_table; hl_lead thi khong). */
    /**
     * 09/11 hang 4 o: HIEN tu luc vao pha DANH (sau chia / chuyen bai) toi het van (an luc tim nguoi, chia, PASS, bang ket
     * van); o nguoi dang co dong ho vien VANG loe (tslot_on); ten tung o = ten ghe.
     */
    M._hlnSlotSync = function () {
        var st = this.state, ts = this._hlnTS;
        if (!ts) return;
        var show = !!(st && (st.phase === 'PLAY' || (st.phase === 'HAND_END' && this.trickSp && this.trickSp.length)) &&
                      !this._dealing && this.mode !== 'PASS' && this._handLive !== false && !this._resultOpen);
        this._hlnTSRoot.setVisible(show);
        var act = (show && this._clk && st.phase === 'PLAY') ? this._clk.seat : -1;
        for (var i = 0; i < ts.length; i++) {
            var o = ts[i], a = (i === act);
            if (o.frame._hot) continue;
            o.on.setVisible(a);
            o.frame.setVisible(!a);
            var nm = (i === 0) ? 'YOU' : ((this.names && this.names[i]) || '');
            if (o.nm !== nm) { o.nm = nm; o.name.setString(nm); o.name.setScale(1); HLN.fit(o.name, G.tslot.nameW); }
        }
    };

    /**
     * Dong huong dan giua ban (mockup "YOUR TURN - FOLLOW DIAMONDS"): chu trang vien bong. Ten trong dong mang MAU TRANG
     * THAI (luat 17): PASS -> ten nguoi nhan TIM ("CHOOSE 3 CARDS FOR PAULINE - THEN PRESS PASS"); bot dang nghi -> ten
     * vang kem ("BEN IS THINKING..."). Luc chia: "DEALING..." to giua duoi chong bai (mockup hl_deal_f).
     */
    M._setTurnLine = function (name, rest, col, pre) {
        var lb = this._lbTurn;
        if (!lb) return;
        lb.stopAllActions();
        lb.setVisible(true);
        if (this._lbTurnName && this._lbTurnName.getParent()) this._lbTurnName.removeFromParent(true);
        if (this._lbTurnPre && this._lbTurnPre.getParent()) this._lbTurnPre.removeFromParent(true);
        this._lbTurnName = null;
        this._lbTurnPre = null;
        var st = this.state;
        var deal = !!(this._dealing && this._dealShow && rest);
        var pass = !!(st && st.phase === 'PASS' && !this._dealing);
        var k = deal ? G.lineDeal[1] / G.line[2] : (pass ? G.linePass[1] / G.line[2] : 1);
        var y = deal ? G.lineDeal[0] : (pass ? G.linePass[0] : G.line[1]);
        var cx = this._hlnX(G.line[0]);
        var s = rest || '', gap = G.line[2] * 0.3;
        var nameGap = 0;
        if (name && /^ /.test(s)) { s = s.replace(/^ +/, ''); nameGap = gap; }
        // 09/11 (anh: "Nhieu text bi mo co the do scale, vi du text dealing"): chu to = doi CO chu (setFontSize), KHONG
        // setScale > 1 (DEALING truoc day x1,74 -> nhoe); chi thu nho (f <= 1) khi dong qua dai
        var fsz = G.line[2] * k;
        lb.setColor(WHITE);
        lb.setScale(1);
        if (lb._hlnFs !== fsz) { lb.setFontSize(fsz); lb._hlnFs = fsz; }
        lb.setString(s);
        var mk = function (txt, c) {
            var n = T(txt, fsz, { color: c, shadowColor: SH, shDY: 1.5 });
            n.setAnchorPoint(0, 0.5);
            return n;
        };
        var segs = [];
        if (pre) { this._lbTurnPre = mk(pre, WHITE); this.addChild(this._lbTurnPre, 6); segs.push([this._lbTurnPre, gap]); }
        if (name) {
            var nc = pass ? VIOLET_TXT : NAME_TXT;
            this._lbTurnName = mk(name, nc);
            this.addChild(this._lbTurnName, 6);
            segs.push([this._lbTurnName, pre ? gap : nameGap]);
        }
        segs.push([lb, 0]);
        if (!pre && !name) segs[segs.length - 1][1] = 0;
        var tot = 0, i;
        for (i = 0; i < segs.length; i++) tot += segs[i][0].getContentSize().width + (i < segs.length - 1 ? segs[i][1] : 0);
        var f = 1, maxW = 560;
        if (tot > maxW) { f = maxW / tot; tot = maxW; }
        var x = cx - tot / 2;
        for (i = 0; i < segs.length; i++) {
            var n2 = segs[i][0];
            n2.setScale(f);
            n2.setAnchorPoint(0, 0.5);
            n2.setPosition(x, y);
            x += n2.getContentSize().width * f + (i < segs.length - 1 ? segs[i][1] * f : 0);
        }
        if (/\.\.\.$/.test(s)) {
            var base = s.replace(/\.\.\.$/, ''), d = 0;
            lb.runAction(cc.repeatForever(cc.sequence(cc.callFunc(function () {
                d = (d + 1) % 4;
                lb.setString(base + ['...', '', '.', '..'][d]);
            }), cc.delayTime(0.35))));
        }
    };

    /**
     * Day nut PASS / PLAY / HINT chi hien khi tay co bai (TgKit an ca _btns). Mockup hl_finding / hl_deal_f: PEEK (va
     * SORT) van nam tren ban suot.
     */
    M._tgHandLive = function (on) {
        TgKit.table._tgHandLive.call(this, on);
        if (this._btns && this._btns.peek) this._btns.peek.setVisible(true);
    };

    /**
     * Nut ban theo luat goc (_pt_syncButtons) + PEEK: con luot -> kem + huy hieu video; da xem van nay -> xam + dau tich
     * xanh (mockup hl_peek). Khung o la trong theo luot.
     */
    M._syncButtons = function () {
        // 09/11: peekLeft = so doi thu CHUA xem van nay (moi nguoi 1 lan / van)
        if (this.state) this.peekLeft = this._hlnPeekLeft();
        this._pt_syncButtons();
        var b = this._btns && this._btns.peek;
        // 09/11 vong 3: bam duoc ca luc BOT DANG NGHI (luat goc chi luot minh); bang PEEK dang mo thi khong
        if (b && this.state) b.setEnabled(this.peekLeft > 0 && this._hlnPeekWin() && !this._hlnPeekHold());
        if (b && b._on && this.state) {
            // con luot: luon sang (mockup hl_botturn / hl_deal_f / hl_received: PEEK sang ca khi chua den luot)
            var left = this.peekLeft > 0, used = !left && !!b._used;
            b._on.setVisible(left);
            if (b._off) b._off.setVisible(!left && !used);
            if (b._used) b._used.setVisible(used);
        }
        this._hlnSlotSync();
    };

    /* == emoji ================================================================= */

    M._emoInit = function () {
        var self = this;
        if (this._emoBtn && this._emoBtn.getParent()) this._emoBtn.removeFromParent(true);
        var key = has('hln_tb_emoji') ? 'hln_tb_emoji' : 'emo_happy';
        this._emoBtn = TonkUi.iconButton(this, key, G.emoji.d, function () { snd('click'); self._emoPick(); }, G.emoji.z);
        this._hlnEmoPos();
    };
    M._hlnEmoPos = function () {
        var sv = this._seat && this._seat[0];
        if (!this._emoBtn || !sv) return;
        this._emoBtn.setPosition(sv.ax + G.emoji.dx, sv.ay + G.emoji.dy);
    };

    /**
     * 09/11 (anh: "khi danh sach emoji khi click vao can slot moi phu hop theme reskin moi"): bang chon emoji LINER - khung
     * go gu vien dong Codex (tb/emo_panel, 9-slice: mui duoi goc duoi-trai giu nguyen) + 20 o tron kem vien dong
     * (tb/emo_cell; o emoji vua gui / dang cham = tb/emo_cell_on sang). Mui duoi CHI VAO nut emoji; bang bung ra TU mui duoi.
     * Cham o = gui (o sang + nhun luc cham xuong); cham ngoai / phim back = dong. Listener go qua HeartsLiner.unlisten.
     */
    M._emoPick = function () {
        var self = this, E = G.emoPick;
        if (!has('hln_tb_emo_panel') || !has('hln_tb_emo_cell')) return TgKit.table._emoPick.call(this);
        if (this._emoPanel) { this._emoPanel.close(); return; }
        var A = TonkUi.IMG.hln_tb_emo_panel, cr = A.cream, n = TgKit.EMO.length, i;
        var rows = Math.ceil(n / E.cols);
        // than kem = luoi o + le; khung = than + vien anh (px anh -> du, 1,8 px/du)
        var iw = E.cols * E.pitch + 2 * E.pad, ih = rows * E.pitch + 2 * E.pad;
        var mL = cr[0] / 1.8, mT = cr[1] / 1.8, mR = (A.w - cr[2]) / 1.8, mB = (A.h - cr[3]) / 1.8;
        var pw = iw + mL + mR, ph = ih + mT + mB;
        // mui duoi (tipPX) so voi goc duoi-trai anh (9-slice: goc trai / day giu nguyen co)
        var tx = E.tipPX[0] / 1.8, ty = (A.h - E.tipPX[1]) / 1.8;
        var b = this._emoBtn, bx = b ? b.getPositionX() : 106, by = b ? b.getPositionY() : 82;
        var tipX = bx, tipY = by + G.emoji.d / 2 + E.gapY;
        var root = new cc.Node();
        this.addChild(root, CardTable.Z_POPUP);
        // box: goc = mui duoi (bung ra tu do)
        var box = new cc.Node();
        box.setPosition(tipX, tipY);
        root.addChild(box, 1);
        var ox = -tx, oy = -ty;                 // goc duoi-trai khung so voi mui duoi
        var fr = HLN.slice9('hln_tb_emo_panel', pw, ph);
        fr.setAnchorPoint(0, 0);
        fr.setPosition(ox, oy);
        box.addChild(fr, 0);
        var x0 = ox + mL + E.pad, yTop = oy + ph - mT - E.pad, cells = [], last = this._seat && this._seat[0] ? this._seat[0]._emoLast : null;
        var ca = TonkUi.IMG.hln_tb_emo_cell, cs = E.cell / ((ca.w - 6) * PX);
        for (i = 0; i < n; i++) {
            var key = TgKit.EMO[i];
            var cx = x0 + (i % E.cols) * E.pitch + E.pitch / 2, cy = yTop - Math.floor(i / E.cols) * E.pitch - E.pitch / 2;
            var g = new cc.Node();
            g.setPosition(cx, cy);
            box.addChild(g, 1);
            var c0 = HLN.img('hln_tb_emo_cell');
            c0.setScale(c0.getScale() * cs);
            g.addChild(c0, 0);
            var c1 = has('hln_tb_emo_cell_on') ? HLN.img('hln_tb_emo_cell_on') : null;
            if (c1) {
                c1.setScale(c1.getScale() * cs);
                c1.setVisible(key === last);
                g.addChild(c1, 1);
            }
            var ic = TonkUi.icon('emo_' + key, E.icon, E.icon);
            g.addChild(ic, 2);
            cells.push({ key: key, g: g, on: c1, x: cx, y: cy });
        }
        var k0 = 1;
        box.setScale(0.25);
        box.runAction(cc.scaleTo(0.2, k0).easing(cc.easeBackOut()));
        var hit = function (q) {
            var p = box.convertToNodeSpace(q);
            for (var k = 0; k < cells.length; k++) {
                if (Math.abs(p.x - cells[k].x) <= E.pitch / 2 && Math.abs(p.y - cells[k].y) <= E.pitch / 2) return cells[k];
            }
            return null;
        };
        var down = null, closed = false;
        var close = function () {
            if (closed) return;
            closed = true;
            HLN.unlisten(ls);
            if (!TonkUi.gone(root)) root.removeFromParent(true);
            if (self._emoPanel === api) self._emoPanel = null;
        };
        var ls = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                if (closed || TonkUi.gone(root)) { close(); return false; }
                down = hit(touch.getLocation());
                if (down) {
                    if (down.on) down.on.setVisible(true);
                    down.g.stopAllActions();
                    down.g.setScale(1);
                    down.g.runAction(cc.scaleTo(0.06, 0.9));
                }
                return true;
            },
            onTouchEnded: function (touch) {
                if (closed) return;
                var c = hit(touch.getLocation());
                close();
                if (c && c === down) { snd('click'); self._emoShow(0, c.key); }
            }
        });
        cc.eventManager.addListener(ls, -60);
        var api = { node: root, close: close, removeFromParent: function () { close(); } };
        root._onBack = close;
        this._emoPanel = api;
        return api;
    };

    /**
     * Emoji hien trong BONG BONG Liner (Codex k_misc: bong kem vien dong, duoi nhon goc duoi-trai) - cach Pusoy Dos /
     * Gin: bong bong canh avatar, duoi CHI VAO avatar, BUNG RA TU DAU DUOI, lac nhe, mo di. Ghe phai lat ANH (duoi ben
     * phai), emoji giu nguyen; ghe tren dat ben phai-duoi (khong tran mep tren). EMO_BUB.tail = mui duoi, .body = tam
     * long than (du, so voi tam anh); .tip = cho mui duoi so voi tam vong avatar tung ghe.
     */
    // 09/11 (anh: "luc hien thi emoji va slot nen cho to"): bong x k 1,3, emoji 40 -> 54; ghe tren ha mui duoi (bong to
    // khong cham mep tren); ghe YOU: mui duoi o mep duoi-phai nut emoji moi (canh vong avatar).
    var EMO_BUB = { tail: [-40.5, -29], body: [2, 5], k: 1.3, size: 54,
                    tip: { me: [73.8, 27.4], left: [40, 24], top: [44, -22], right: [-40, 24] } };
    M._emoShow = function (seat, key) {
        if (!has('hln_tag_emo')) return TgKit.table._emoShow.call(this, seat, key);
        var sv = this._seat ? this._seat[seat] : null;
        if (!sv || !TonkUi.IMG['emo_' + key]) return;
        if (sv.on === false) return;
        if (sv._emo) {
            try { if (sv._emo.getParent()) sv._emo.removeFromParent(true); } catch (e) { cc.log('HEARTS: emoji cu da bi huy (bo qua)'); }
            sv._emo = null;
        }
        sv._emoLast = key;
        var t = EMO_BUB.tip[sv.side] || EMO_BUB.tip.left, fx = (sv.side === 'right') ? -1 : 1;
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        node.setPosition(sv.ax + t[0], sv.ay + t[1]);
        var bub = HLN.img('hln_tag_emo'), bk = EMO_BUB.k;
        bub.setScale(bub.getScale() * bk);
        bub.setPosition(-EMO_BUB.tail[0] * bk * fx, -EMO_BUB.tail[1] * bk);
        if (fx < 0) bub.setScaleX(-bub.getScaleX());
        node.addChild(bub, 0);
        var ic = TonkUi.icon('emo_' + key, EMO_BUB.size, EMO_BUB.size);
        ic.setPosition((EMO_BUB.body[0] - EMO_BUB.tail[0]) * bk * fx, (EMO_BUB.body[1] - EMO_BUB.tail[1]) * bk);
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

    /* == ghep tran: ten di theo mat ========================================== */

    /** Ten + avatar 3 bot NGAU NHIEN trong bo 24 mat Liner (ten di theo mat - research 16.5) roi ghep tran. */
    M._tgJoinSeats = function (n, seed, cb) {
        var first = !this._tgIds, i;
        var pool = HLN.avPool ? HLN.avPool() : HLN.AV_POOL;
        if (pool.f.length || pool.m.length) this.avPool = pool;
        var id = TgKit.rejoinIdentities(this._tgIds, seed, n, this.avPool);
        for (i = 1; i < n; i++) id.names[i] = HLN.avName(id.avKeys[i]) || id.names[i];
        this._tgIds = id;
        this.names = id.names;
        this.avKeys = id.avKeys;
        TonkUi.setAvatars(id.avKeys);
        for (i = 1; i < n; i++) {
            this._seat[i].setAvatar(id.avKeys[i]);
            this._seat[i].setName(this.names[i]);
        }
        this._tgMatchmake(first ? TgKit.pickJoiners(n) : id.changed, cb);
    };

    /**
     * Tim nguoi (mockup hl_finding): bang ten ghe dang tim ghi "FINDING...", avatar quay mat ngau nhien, chu trang hai
     * dong "FINDING / PLAYERS" ben canh (phia trong ban), an TOTAL + tim + la dem so; giua ban mot chong bai up nho
     * (thanh chong chia sau START!). Cung hop dong voi TgKit._tgMatchmake (don ban truoc, START! sau).
     */
    var FIND = { dx: 82, dy: 0, size: 12.2, lh: 13.5 };
    M._tgMatchmake = function (seats, cb) {
        var self = this;
        seats = seats || [];
        var pend = seats.length;
        if (this._tgWipeBoard) this._tgWipeBoard();
        if (this._tgHandLive) this._tgHandLive(false);
        var me = this._seat && this._seat[0];
        var start = function () {
            if (me) me.heart.setVisible(true);
            self._tgStartTitle(function () {
                self._tgJustStarted = true;
                self.scheduleOnce(function () { self._tgJustStarted = false; }, 1.0);
                if (cb) cb();
            });
        };
        this._hlnInfo();
        if (!pend) { start(); return; }
        // mockup hl_finding: ghe minh chua co huy hieu tim khi dang tim nguoi
        if (me) me.heart.setVisible(false);
        this._hlnFindDeck(true);
        var done = function () {
            if (--pend !== 0) return;
            self.scheduleOnce(function () { if (self.getParent()) start(); }, TgKit.MM_START_WAIT);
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
                sv.finding(true);
                var holder = new cc.Node();
                self.addChild(holder);
                // chu "FINDING / PLAYERS" hai dong, phia trong ban (ghe phai: ben trai)
                var inside = (sv.side === 'right') ? -1 : 1;
                var lbN = new cc.Node();
                lbN.setPosition(sv.ax + inside * FIND.dx, sv.ay + FIND.dy);
                self.addChild(lbN, 46);
                var l1 = T('FINDING', FIND.size, { color: WHITE, shadowColor: SH, shDY: 1.2 });
                l1.setPosition(0, FIND.lh / 2);
                lbN.addChild(l1);
                var l2 = T('PLAYERS', FIND.size, { color: WHITE, shadowColor: SH, shDY: 1.2 });
                l2.setPosition(0, -FIND.lh / 2);
                lbN.addChild(l2);
                var tick = function () {
                    if (!holder.getParent()) return;
                    t += 0.05;
                    if (t >= dur) {
                        sv.setAvatar(finalKey);
                        sv.setName(finalName);
                        sv.finding(false);
                        holder.removeFromParent(true);
                        lbN.removeFromParent(true);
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

    /*
     * 09/11 (anh: "Bo bai tren ban (khi moi vao) va bo bai khi chia nen xep dang chong bai (nhu cac game khac), khi chia
     * bai, la bai tren cung bay ra, chong bai voi dan"): MOT chong 52 lung (CardSprite up) xep khit, moi la cao them
     * deckGap (vong 4: chi theo y) -> nhin ra be day bo bai. Dung tu luc tim nguoi, nam yen qua man chao van toi luc chia
     * (cung mot chong, khong doi), chia toi dau la TREN CUNG bay ra toi do. Van sau (khong tim nguoi) chong no ra luc chia.
     */
    /*
     * 09/11 vong 4 HR4 (anh: "... xep dang chong bai (nhu cac game khac) nhung chi khac nhau ve y (do cao) con x giu nguyen"):
     * x moi la = 0 (truoc lech ngang 0,06 / la -> chong xien 3 du); moi la cao them deckGap(n) - DUNG luat chong chia
     * TgKit (TgKit.js ~3863 / ~3973: min(DEAL_DECK_H / 45, DEAL_DECK_H / n), 52 la -> 0,269 du, chong day 13,7 du) nen
     * Hearts day nhu cac game bai khac. Node dat tam x ban (khong bu ngang), tam doc chong giu cho cu.
     */
    function deckGap(n) {
        return Math.min(TgKit.DEAL_DECK_H / 45, TgKit.DEAL_DECK_H / Math.max(1, n));
    }
    M._hlnStackNode = function () {
        if (this._hlnDeck) return this._hlnDeck;
        var node = new cc.Node(), n = 52, i, kids = [], dg = deckGap(n);
        for (i = 0; i < n; i++) {
            var dc = new CardSprite(-1, false);
            dc.setScale(G.dealS);
            dc.setPosition(0, i * dg);
            node.addChild(dc, i);
            kids.push(dc);
        }
        node._kids = kids;
        node._dgap = dg;
        var c = this._hlnMid();
        node.setPosition(c.x, c.y + G.dealDY - (n - 1) * dg / 2);
        this.addChild(node, 5);
        this._hlnDeck = node;
        node.setScale(0.05);
        node.runAction(cc.sequence(cc.scaleTo(0.26, 1.08).easing(cc.easeSineOut()), cc.scaleTo(0.1, 1)));
        return node;
    };
    /** Chong bai giua ban luc tim nguoi (mockup hl_finding) - on = dung chong moi (52 la), false = go. */
    M._hlnFindDeck = function (on) {
        if (this._hlnDeck) this._hlnDeck.removeFromParent(true);
        this._hlnDeck = null;
        if (on) this._hlnStackNode();
    };

    /** Tim duoc nguoi: avatar nay + vong song trang loe ra, bang ten noi len. */
    M._tgFoundFx = function (sv) {
        if (!sv || !sv.avatar) return;
        var s0 = sv.avatar.getScale() || 1;
        sv.avatar.stopAllActions();
        sv.avatar.runAction(cc.sequence(cc.scaleTo(0.14, s0 * 1.25).easing(cc.easeOut(2)),
                                        cc.scaleTo(0.22, s0).easing(cc.easeBackOut())));
        HLN.fx.shock(this, sv.ax, sv.ay, 47, 0.62, 0, COL.brass);
        if (sv.namePlate) this._tgPopIn(sv.namePlate);
        if (sv.name) this._tgPopIn(sv.name);
    };

    /* == dong ho: vong trang quanh avatar ===================================== */

    /**
     * Cu FOCUS luc sang luot (anh 06/11: "co anh sang phong ra de focus tam mat nhu cac game khac, sau do avatar va khung
     * dung im, vong tron thoi gian quay"; mau TgKit 16/09 "vanh sang lan toa ra tu avatar hai lan"): quang sang loe SAU
     * avatar + HAI vanh sang loang ra tu MEP vien avatar (ringD -> k x ringD) roi tat. Node roi tu huy - avatar / vien khong
     * doi co (anh vong Codex 264 px: duong sang o ~0,88 ban kinh).
     */
    var FOCUS = { k: 2.2, t: 0.6, gap: 0.24, op: 255, ringIn: 0.88, glowK: 1.9, glowOp: 205, col: cc.color(255, 240, 210) };
    /*
     * 09/11 LOI NGHIEM TRONG (anh: "danh xong 1 luot dau la treo game ko choi dc nua (tuong tu spades)"). GOC: ban 06/11 giu
     * mang sv._focus = cac node TU HUY (cc.removeSelf) roi lan focus SAU cua CUNG ghe goi sv._focus[j].getParent(). JSB
     * (CC_ENABLE_GC_FOR_NATIVE_OBJECTS 0) da XOA native cua node go khoi cay -> NEM "Invalid Native Object" ngay giua
     * _clockStart (sau khi _clk da dat nen vong dem van chay) -> _stepTurn khong toi duoc cho mo luot minh / hen bot danh ->
     * ghe dung im. Ghe 0 bi tu vong 1 (pha PASS da focus ghe 0 mot lan), bot = nguoi mo vong 2 (da focus o vong 1).
     * Nay: 3 node focus (quang + 2 vanh) tao MOT lan moi ghe, gan ban suot doi ban; moi luot chi dat lai + chay lai, het thi
     * cc.hide() - KHONG removeSelf, khong con tham chieu toi node da chet. (gia lap JSB: hearts-reskin-art/stall/)
     */
    M._hlnFocus = function (sv) {
        var d = sv.g.ringD, x = sv.ax, y = sv.ay;
        var rw = TonkUi.IMG.hln_fx_ring.w * PX * FOCUS.ringIn;
        var fx = sv._fxF, i;
        if (!fx) {
            fx = { gl: HLN.fx.additive(HLN.img('hln_fx_orb')), rings: [] };
            fx.gs0 = fx.gl.getScale();
            fx.gl.setColor(FOCUS.col);
            fx.gl.setVisible(false);
            this.addChild(fx.gl, sv.z - 2);
            for (i = 0; i < 2; i++) {
                var r0 = HLN.fx.additive(vcAnchor(HLN.img('hln_fx_ring'), 'hln_fx_ring'));
                r0.setColor(FOCUS.col);
                r0.setVisible(false);
                this.addChild(r0, sv.z + 4);
                fx.rings.push(r0);
            }
            fx.rs0 = fx.rings[0].getScale();
            sv._fxF = fx;
        }
        var gl = fx.gl, gs = fx.gs0 * d * FOCUS.glowK / (TonkUi.IMG.hln_fx_orb.w * PX);
        gl.stopAllActions();
        gl.setPosition(x, y);
        gl.setScale(gs * 0.7);
        gl.setOpacity(0);
        gl.setVisible(true);
        gl.runAction(cc.sequence(cc.spawn(cc.fadeTo(0.12, FOCUS.glowOp), cc.scaleTo(0.3, gs).easing(cc.easeSineOut())),
                                 cc.delayTime(0.15), cc.fadeOut(0.45), cc.hide()));
        for (i = 0; i < 2; i++) {
            var r = fx.rings[i], s0 = fx.rs0;
            r.stopAllActions();
            r.setPosition(x, y);
            r.setScale(s0 * d / rw);
            r.setOpacity(0);
            r.setVisible(true);
            r.runAction(cc.sequence(cc.delayTime(i * FOCUS.gap), cc.fadeTo(0.04, FOCUS.op),
                cc.spawn(cc.scaleTo(FOCUS.t, s0 * d * FOCUS.k / rw).easing(cc.easeSineOut()),
                         cc.sequence(cc.delayTime(FOCUS.t * 0.3), cc.fadeOut(FOCUS.t * 0.7))),
                cc.hide()));
        }
    };

    M._clockStart = function (seat, dur) {
        this._clockStop();
        if (!this._seat || !this._seat[seat]) return;
        this._clk = { seat: seat, dur: dur, left: dur, t: 0 };
        var sv = this._seat[seat];
        sv.clkProg.setVisible(true);
        sv.clkNum.setVisible(true);         // 05/11: so giay giua avatar
        sv._tickLast = -1;
        sv._clkSecs = -1;
        sv._numK = -1;
        sv._numFlashT = -1;
        this._clockDraw(1, dur);
        // 05/11 (anh: avatar DUNG YEN khi dem gio - luat so giay giua avatar): bo nhip phong avatar x1,08 luc sang luot; vanh
        // sang + song xung kich da bao den luot ai
        if (!sv._avS) sv._avS = sv.avatar.getScale() || 1;
        sv.avatar.stopAllActions();
        sv.avatar.setScale(sv._avS);
        sv.setTurn(true);
        this._hlnFocus(sv);
        this._hlnSlotSync();
        // bot dang nghi: bong "..." trang canh avatar (mockup hl_botturn: ben trai BEN)
        if (!sv.me && has('hln_tag_bubble')) {
            if (sv.bubble && sv.bubble.getParent()) sv.bubble.removeFromParent(true);
            var bo = G.bubble[sv.side] || G.bubble.left;
            var b = HLN.img('hln_tag_bubble');
            if (sv.side === 'right') b.setScaleX(-b.getScaleX());
            b.setPosition(sv.ax + bo[0], sv.ay + bo[1]);
            this.addChild(b, 48);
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
            if (sv.clkProg._hlnS) sv.clkProg.setScale(sv.clkProg._hlnS);
            sv.clkProg.setVisible(false);
            sv.clkNum.setVisible(false);
            numReset(sv.clkNum);
            sv._clkSecs = -1;
            sv._numK = -1;
            sv._numFlashT = -1;
            sv.setTurn(false);
            if (sv.bubble) { if (sv.bubble.getParent()) sv.bubble.removeFromParent(true); sv.bubble = null; }
        }
        this._hlnSlotSync();
    };

    /**
     * Vong dem nguoc NGAY QUANH vong dong avatar (luat 23): bat dau 12 gio, voi theo CHIEU KIM; TRANG khi con hon nua,
     * HO PHACH toi 1/4, DO 1/4 cuoi. CLOCK_WARN_SEC giay cuoi: vong nhap nhay + tieng tic (luot minh).
     * 05/11 (anh, luat chung moi game bai): SO GIAY giua avatar cung mau vong (doi mau chi khi doi giai doan), nhan
     * setString CHI khi giay doi; giay cuoi moi lan doi so: so loe trang + lop toi ung do (numFlash). Bo nhip phong vong
     * x1,06 cu - avatar / vong dung yen.
     */
    M._clockDraw = function (f, rem) {
        var c = this._clk;
        if (!c) return;
        if (f < 0) f = 0; else if (f > 1) f = 1;
        var sv = this._seat[c.seat];
        if (!sv) return;
        var pt = sv.clkPT[0];
        // 09/11 (luat chung moi game bai): XANH TRON hon nua thoi gian dau (f >= RING_HOLD) roi moi chuyen dan vang -> do;
        // so giay giua avatar CUNG MAU vong (khong nhay bac)
        var col = ringCol(f);
        pt.setPercentage(f * 100);
        pt.getSprite().setColor(col);
        var warn = rem <= TgKit.CLOCK_WARN_SEC;
        var blink = warn && (Math.sin(c.t * 2 * Math.PI * TgKit.CLOCK_BLINK_HZ) <= 0);
        pt.setOpacity(blink ? 150 : 255);
        if (!(sv._numFlashT > c.t)) {
            var ck = col.r * 65536 + col.g * 256 + col.b;
            if (sv._numK !== ck) { sv._numK = ck; numColor(sv.clkNum, col); }
        }
        var secs = Math.max(0, Math.ceil(rem));
        if (sv._clkSecs !== secs) {
            sv._clkSecs = secs;
            sv.clkNum.setString('' + secs);
            if (warn && secs > 0) {
                numFlash(sv.clkNum, col);
                sv._numFlashT = c.t + G.num.flash;
                sv._numK = -1;
                if (sv.me && sv._tickLast !== secs) { sv._tickLast = secs; snd('tick'); }
            }
        }
    };

    /* == dong bo hinh ======================================================== */

    /** Hang tay: nhu TgKit nhung la cach nhau toi da cw - stepMax (mockup: 10 la phu gan het day ban). */
    M._tgHandRow = function (n, minStep) {
        var S = this.handS || 1;
        var cw = CardSprite.W * S, chh = CardSprite.H * S;
        var L = this.handL, R = this.handR, avail = R - L;
        var step = cw - G.hand.stepMax;
        if (n > 1 && cw + step * (n - 1) > avail) {
            step = (avail - cw) / (n - 1);
            if (step < (minStep || 14)) step = (minStep || 14);
        }
        var total = cw + step * (n - 1);
        var x0 = Math.max(L, (L + R - total) / 2) + cw / 2;
        return { x0: x0, step: step, cw: cw, chh: chh };
    };

    /**
     * Tay minh: MOT HANG THANG (mockup), la khong danh duoc phu toi; la dang chon nhac len (G.hand.lift). Pha PASS: 3 la
     * chon co vien sang TIM (luat 17 PASS). 3 la vua nhan (`_gotGreen` cua ban goc) cung vien TIM thay phu xanh la
     * (de xuat 2 - mockup hl_received).
     */
    M._syncHand = function (dur) {
        var st = this.state, i;
        var hand = st.hands[0];
        var initial = TrickKit.sortHand(hand.slice());
        var order = this._keepHandOrder(hand, initial);
        var n = order.length;
        var row = this._tgHandRow(n);
        var legal = this._legalNow ? this._legalNow() : null;
        var x = row.x0;
        var got = this._gotGreen || [];
        // pha PASS: la chon chi nhich len (mockup hl_pass), vien tim moi la dau hieu chinh
        var lift = this.mode === 'PASS' ? G.hand.liftPass : G.hand.lift;
        this.handHit = [];
        this._handCenters = [];
        for (i = 0; i < n; i++) {
            var c = order[i];
            var on = this.sel.indexOf(c) >= 0;
            var sp = this._put(c, x, this.handY + (on ? lift : 0), this.handS, !this.hideHand,
                               TrickTable.Z_CARD + 40 + i, dur);
            if (!sp._ttOp) { sp.setCascadeOpacityEnabled(true); sp._ttOp = true; }
            if (legal && legal.indexOf(c) < 0) this._tint(sp, true, 0, cc.color(0, 0, 0, 115));
            sp.setHint(this.glow.indexOf(c) >= 0);
            var glow = (on && this.mode === 'PASS') || got.indexOf(c) >= 0;
            if (glow && !sp._hlnGlow) sp._hlnGlow = HLN.fx.cardGlow(sp, COL.pass, null, null, true);
            else if (!glow && sp._hlnGlow) { sp._hlnGlow.removeFromParent(true); sp._hlnGlow = null; }
            this._tgHandSlot(i, n, c, x, row);
            x += row.step;
        }
        this.order = order;
        if (this.drag && this.sp[this.drag.c]) {
            this.sp[this.drag.c].stopAllActions();
            this.sp[this.drag.c].setPosition(this.drag.x, this.drag.y);
            this.sp[this.drag.c].setLocalZOrder(CardSprite.Z_DRAG);
        }
    };

    /** Ba la vua nhan: vien TIM o _syncHand (khong phu xanh la cua ban goc). */
    M._handTint = function () {};

    M._oppCardPos = function (seat) {
        var sv = this._seat[seat];
        return { x: sv.mx, y: sv.my };
    };

    /**
     * Bot: la dem so (anh Codex lung burgundy + so kem) thay CardSprite up; giu MOT CardSprite up vo hinh lam dich chia
     * bai (TgKit._tgDealFx) va la bay ra tu do.
     */
    M._syncOpp = function () {
        var st = this.state, s;
        for (s = 1; s < 4; s++) {
            var sv = this._seat[s];
            var total = st.hands[s].length;
            var want = Math.min(1, total);
            var arr = this.oppSp[s];
            while (arr.length > want) { var g = arr.pop(); if (g.getParent()) g.removeFromParent(true); }
            var p = this._oppCardPos(s);
            while (arr.length < want) {
                var ns = new CardSprite(-1, false);
                ns.setCascadeOpacityEnabled(true);
                ns.setScale(sv.miniS);
                ns.setPosition(p.x, p.y);
                ns.setOpacity(0);
                this.addChild(ns, TrickTable.Z_CARD);
                arr.push(ns);
            }
            if (arr.length) {
                arr[0].setOpacity(0);
                arr[0].setScale(sv.miniS);
                arr[0].stopAllActions();
                arr[0].setPosition(p.x, p.y);
            }
            sv.setLeft(total, !this._dealing && this._handLive !== false);
        }
    };

    /** Ghe: TOTAL: n, so trong huy hieu tim (diem dang an van nay), ten bot. */
    M._syncSeats = function () {
        var st = this.state, s;
        for (s = 0; s < 4; s++) {
            var sv = this._seat[s];
            sv.setTurn(!!this._clk && this._clk.seat === s && !!st && st.phase === 'PLAY');
            if (st) {
                sv.setInfo(this._seatInfo(s));
                sv.setCount(this._seatCount(s));
            }
            if (s > 0 && this.names) sv.setName(this.names[s]);
        }
        this._hlnSlotSync();
    };

    /** Huy hieu tim ghe `seat` phong to mot cai roi ve cho (chong bai vua cham avatar). */
    M._hlnZoomHeart = function (seat) {
        var sv = this._seat[seat];
        if (!sv || !sv.heart || !sv.heart.isVisible()) return;
        sv.heart.stopAllActions();
        sv.heart.setScale(1);
        sv.heart.runAction(cc.sequence(cc.scaleTo(0.14, 1.55).easing(cc.easeBackOut()),
                                       cc.scaleTo(0.18, 1).easing(cc.easeSineIn())));
    };
    M._zoomCount = function (seat) { this._hlnZoomHeart(seat); };

    /** Keo la len giua ban: khung o la cua minh sang len (khong ve DrawNode). */
    M._tgHotBox = function () {
        // 09/11: o cua MINH trong hang ngang - vien VANG (tslot_on) nhap nhay khi keo la len ban
        var o = this._hlnTS && this._hlnTS[0], s = o ? o.on : null;
        if (!s || o.frame._hot) return;
        o.frame._hot = true;
        o.frame.setVisible(false);
        s.setVisible(true);
        s.stopAllActions();
        s.setOpacity(255);
        s.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.3, 140), cc.fadeTo(0.3, 255))));
    };
    M._tgHotClear = function () {
        if (this._dnHot) this._dnHot.clear();
        var o = this._hlnTS && this._hlnTS[0];
        if (!o || !o.frame._hot) return;
        o.frame._hot = false;
        o.on.stopAllActions();
        o.on.setOpacity(255);
        this._hlnSlotSync();
    };

    /** Don ban: nhu ban goc + go vien chon, la dem so, bien PASS. */
    M._tgWipeBoard = function () {
        TrickTable.table._tgWipeBoard.call(this);
        for (var i = 1; i < this._seat.length; i++) if (this._seat[i].setLeft) this._seat[i].setLeft(0, false);
        this._hlnPassClear();
        if (this._hlnTSRoot) this._hlnTSRoot.setVisible(false);
    };

    /**
     * Chia bai (TgKit._tgDealFx lo hoat canh). 05/11 chieu (anh duyet doi tieng chia "leng keng" cho moi game bai, nhu
     * Pusoy Dos v10): truoc day 'deal' (res/CardSnd/s_deal0..2 - s_deal0 co not vang 9,2 kHz) 3 la mot tieng (~0,17 s);
     * gio 'toss' (s_toss0 / s_toss1 xen ke - tieng la DAP xuong ban) DUNG LUC la cham cho (la thu i cham luc DEAL_LEAD +
     * GAP x i + DEAL_FLY), khong day hon mot tieng moi DEAL_SND_MIN giay. Action tao NGAY luc runAction (luat JSB).
     */
    var DEAL_SND_MIN = 0.11;
    M._tgDealFx = function (cb) {
        var self = this, N = 52, i;
        var gap = TgKit.DEAL_GAP || 0.075, mx = TgKit.DEAL_MAX || 3.0;
        if (gap * N > mx) gap = mx / N;
        var t0 = (TgKit.DEAL_LEAD || 0.55) + (TgKit.DEAL_FLY || 0.26), acts = [], last = -1, prev = 0, k = 0;
        for (i = 0; i < N; i++) {
            var t = t0 + gap * i;
            if (last >= 0 && t - last < DEAL_SND_MIN - 1e-6) continue;
            acts.push(cc.delayTime(Math.max(0, t - prev)));
            acts.push(cc.callFunc((function (v) { return function () { snd('toss', v); }; })(k++ % 2)));
            last = t;
            prev = t;
        }
        acts.push(cc.removeSelf());
        var h = new cc.Node();
        this.addChild(h);
        h.runAction(cc.sequence(acts));
        var before = this.getChildren().slice();
        this._hlnDealRun(function () {
            snd('flip');
            if (cb) cb();
            if (self.getParent() && self.state) self._syncOpp();
        });
        this._hlnDealCount(before);
    };

    /**
     * 09/11: chia TU CHONG (thay nhanh "ban khong co noc" cua TgKit._tgDealFx - giu nguyen thu tu chia minh, ghe 1, 2, 3
     * xoay vong, nhip DEAL_LEAD / DEAL_GAP / DEAL_FLY / DEAL_MAX, la ma, bot hien sprite that, tay minh lat trai -> phai).
     * Khac: la thu n XUAT PHAT dung cho la tren cung cua chong (cung co, khong nghieng), la do tren chong an CUNG LUC
     * -> chong voi dan tung la; la nghieng nhe giua duong roi thang khi cham cho. Chia xong chong het -> go.
     * La tam la con truc tiep cua ban (CardSprite) de _hlnDealCount dem so canh bot.
     */
    M._hlnDealRun = function (cb) {
        var self = this, k, i;
        var handY = (this.handY !== undefined) ? this.handY : -999;
        var mine = [];
        for (k in this.sp) {
            var q = this.sp[k];
            if (q && q.getParent && q.getParent() && Math.abs(q.getPositionY() - handY) < 40) mine.push(q);
        }
        mine.sort(function (a, b) { return a.getPositionX() - b.getPositionX(); });
        var lists = [mine], seats = [0];
        var opp = this.oppSp || [];
        for (i = 0; i < opp.length; i++) if (opp[i] && opp[i].length) { lists.push(opp[i].slice()); seats.push(i); }
        var hands = (this.state && this.state.hands) || null;
        for (i = 1; i < lists.length; i++) {
            var need = lists[i].length, seatI = seats[i];
            if (hands && hands[seatI] && hands[seatI].length > need) need = hands[seatI].length;
            var last = lists[i][lists[i].length - 1];
            while (lists[i].length < need) {
                lists[i].push({ ghost: true, x: last.getPositionX(), y: last.getPositionY(), s: last.getScale() || 1 });
            }
        }
        var seq = [], m = 0;
        for (i = 0; i < lists.length; i++) if (lists[i].length > m) m = lists[i].length;
        for (k = 0; k < m; k++) for (i = 0; i < lists.length; i++) if (k < lists[i].length) seq.push({ sp: lists[i][k], me: i === 0 });
        if (!seq.length) { this._hlnFindDeck(false); if (cb) cb(); return; }
        if (this._tgHideCenter) this._tgHideCenter();
        if (this._tgPileShow) this._tgPileShow(true);
        var GAP = TgKit.DEAL_GAP, FLY = TgKit.DEAL_FLY, lead = TgKit.DEAL_LEAD, temps = [], myTemps = [];
        if (GAP * seq.length > (TgKit.DEAL_MAX || 3.0)) GAP = (TgKit.DEAL_MAX || 3.0) / seq.length;
        var deck = this._hlnStackNode(), dk = deck._kids, nD = dk.length;
        for (i = 0; i < nD; i++) dk[i].setVisible(true);
        var dx0 = deck.getPositionX(), dy0 = deck.getPositionY(), ds = G.dealS, L = seq.length;
        for (i = 0; i < L; i++) {
            (function (d, n) {
                var real = d.sp, tx, ty, ts;
                if (real.ghost) { tx = real.x; ty = real.y; ts = real.s; }
                else { real.setVisible(false); tx = real.getPositionX(); ty = real.getPositionY(); ts = real.getScale() || 1; }
                // la tren cung CON LAI luc la nay bay (52 la chia 52 lan: la n cat la 51 - n)
                var top = Math.max(0, nD - 1 - Math.floor(n * nD / L));
                var sx = dx0, sy = dy0 + top * deck._dgap;
                var t = new CardSprite(-1, false);
                t.setScale(ds);
                t.setPosition(sx, sy);
                t.setVisible(false);
                self.addChild(t, CardTable.Z_POPUP - 1);
                temps.push(t);
                if (d.me) myTemps.push({ t: t, real: real, s: ts });
                var tilt = (tx < sx - 1) ? -G.deck.tilt : (tx > sx + 1 ? G.deck.tilt : 0);
                t.runAction(cc.sequence(
                    cc.delayTime(lead + GAP * n), cc.show(),
                    cc.spawn(cc.moveTo(FLY, tx, ty).easing(cc.easeSineOut()),
                             cc.scaleTo(FLY, ts).easing(cc.easeSineOut()),
                             cc.sequence(cc.rotateTo(FLY * 0.45, tilt), cc.rotateTo(FLY * 0.55, 0)))));
                if (n === L - 1 || Math.floor((n + 1) * nD / L) !== Math.floor(n * nD / L)) {
                    // an moi la cua chong ma la nay "cat" (L < 52 thi mot lan cat nhieu la)
                    var lo = Math.max(0, nD - Math.floor((n + 1) * nD / L));
                    if (n === L - 1) lo = 0;
                    for (var c = top; c >= lo; c--) dk[c].runAction(cc.sequence(cc.delayTime(lead + GAP * n), cc.hide()));
                }
            })(seq[i], i);
        }
        var wait = lead + GAP * L + FLY + 0.1;
        this.scheduleOnce(function () {
            if (!self.getParent()) return;
            self._hlnFindDeck(false);
            for (var j = 0; j < L; j++) if (!seq[j].me && !seq[j].sp.ghost) seq[j].sp.setVisible(true);
            for (j = 0; j < temps.length; j++) {
                var isMine = false;
                for (var u = 0; u < myTemps.length; u++) if (myTemps[u].t === temps[j]) { isMine = true; break; }
                if (!isMine) temps[j].removeFromParent(true);
            }
            var FL = 0.07, STEP = 0.06;
            for (j = 0; j < myTemps.length; j++) {
                (function (e, n) {
                    e.t.runAction(cc.sequence(
                        cc.delayTime(STEP * n),
                        cc.scaleTo(FL, 0.02, e.s),
                        cc.callFunc(function () {
                            e.t.removeFromParent(true);
                            e.real.setVisible(true);
                            e.real.setScale(0.02, e.s);
                            e.real.runAction(cc.scaleTo(FL, e.s, e.s));
                        })));
                })(myTemps[j], j);
            }
            self.scheduleOnce(function () { if (self.getParent() && cb) cb(); }, STEP * myTemps.length + FL * 2 + 0.15);
        }, wait);
    };

    /**
     * Mockup hl_deal_f: la dem so canh bot HIEN suot luc chia va TANG theo tung la bay toi (la tam cua TgKit bay vao
     * dung o dem roi an di, khong nam de len so). Thu tu la tam = thu tu chia cua TgKit (minh, ghe 1, 2, 3 xoay vong).
     */
    M._hlnDealCount = function (before) {
        var self = this, kids = this.getChildren(), temps = [], i;
        for (i = 0; i < kids.length; i++) {
            if (before.indexOf(kids[i]) < 0 && kids[i] instanceof CardSprite) temps.push(kids[i]);
        }
        var seats = [0];
        for (i = 1; i < 4; i++) if (this.oppSp[i] && this.oppSp[i].length) seats.push(i);
        var L = seats.length;
        if (L < 2 || !temps.length || temps.length % L) return;
        var gap = TgKit.DEAL_GAP, lead = TgKit.DEAL_LEAD || 0, fly = TgKit.DEAL_FLY || 0.26;
        if (gap * temps.length > (TgKit.DEAL_MAX || 3.0)) gap = (TgKit.DEAL_MAX || 3.0) / temps.length;
        var cnt = [0, 0, 0, 0];
        for (i = 1; i < L; i++) {
            var sv0 = this._seat[seats[i]];
            if (sv0 && sv0.mini) { sv0.miniNum.setString('0'); sv0.mini.setVisible(false); }
        }
        for (i = 0; i < temps.length; i++) {
            var seat = seats[i % L];
            if (!seat) continue;
            (function (t, s, at) {
                t.runAction(cc.sequence(cc.delayTime(at), cc.callFunc(function () {
                    t.setVisible(false);
                    var sv = self._seat[s];
                    if (!sv || !sv.mini || !self._dealing) return;
                    cnt[s]++;
                    sv.miniNum.setString('' + cnt[s]);
                    sv.mini.setVisible(true);
                })));
            })(temps[i], seat, lead + gap * i + fly);
        }
    };

    /** Danh la: tieng toss; minh chon la: tieng pick. */
    M._tapPlay = function (card) {
        if (this.sel.indexOf(card) < 0) snd('pick');
        return TrickTable.table._tapPlay.call(this, card);
    };
    M._playCard = function (seat, card) {
        // 09/11 vong 3: bot toi gio danh ma bang PEEK (chon nguoi / dang xem bai) dang mo -> GIU nuoc, danh khi bang dong
        if (seat !== 0 && this._hlnPeekHold()) { this._hlnBotHold(seat, card); return; }
        this._hlnBotThink = false;
        snd('toss');
        return TrickTable.table._playCard.call(this, seat, card);
    };

    /**
     * 09/11 vong 3 (anh: "sua de co the xem peek khi o luot doi thu (check xem co anh huong logic gi ko)"): cua so PEEK
     * luot doi thu = khoang BOT DANG NGHI (TrickTable._stepTurn da hen bot danh, chua co la nao bay). Co tat ngay khi co
     * la danh (_playCard) va dat lai moi _stepTurn -> gom vong / la bay / man khoanh khac / bang ket van / REDO: khong
     * phai cua so. Luot minh + chon 3 la chuyen: nhu luat goc.
     */
    M._stepTurn = function () {
        this._hlnBotThink = false;
        this._pt_stepTurn();
        var st = this.state;
        if (st && st.phase === 'PLAY' && st.turn !== 0 && this.mode === 'WAIT' && this.busy) {
            this._hlnBotThink = true;
            this._syncButtons();
        }
    };
    /** Bam PEEK duoc luc nay: luot minh / chon la chuyen (luat goc) hoac bot dang nghi; khong khi chia / bang ket van. */
    M._hlnPeekWin = function () {
        var st = this.state;
        if (!st || this._resultOpen || this._dealing) return false;
        if (st.phase !== 'PASS' && st.phase !== 'PLAY') return false;
        if (!this.busy && (this.mode === 'PASS' || this.mode === 'PLAY')) return true;
        return !!(this._hlnBotThink && st.phase === 'PLAY' && st.turn !== 0 && this.mode === 'WAIT');
    };
    /** Bang PEEK (chon nguoi / dang xem bai) dang mo tren ban (node con song). */
    M._hlnPeekHold = function () {
        var p = this._hlnPeekPop;
        return !!(p && !TonkUi.gone(p.node));
    };
    /**
     * GIU nuoc bot (seat, card) toi khi bang PEEK dong (bang mo = ban DUNG: dong ho da dung san qua _tgPopupOpen, bot
     * khong danh, khong la bay duoi bang). Hoi moi 0,25 s tren node rieng (action moi lan tao); bang dong -> 0,35 s sau danh
     * DUNG la bot da chon neu ban VAN o dung luot do (khoa van : vong : so la : luot) - REDO / van moi / roi ban thi bo.
     * Moi lan giu = mot ve moi, ve cu tu bo -> khong bao gio danh hai lan, khong mat luot.
     */
    M._hlnBotHold = function (seat, card) {
        var self = this, st = this.state;
        var keyOf = function (x) { return x.handNo + ':' + x.trickNo + ':' + x.trick.length + ':' + x.turn; };
        var key = st ? keyOf(st) : '';
        var tok = this._hlnBotTok = (this._hlnBotTok || 0) + 1;
        if (!this._hlnHoldNode || TonkUi.gone(this._hlnHoldNode)) {
            this._hlnHoldNode = new cc.Node();
            this.addChild(this._hlnHoldNode);
        }
        var nd = this._hlnHoldNode;
        var still = function () {
            var x = self.state;
            return tok === self._hlnBotTok && !!x && x.phase === 'PLAY' && x.turn === seat && keyOf(x) === key;
        };
        var chk = function () {
            if (!still()) return;
            if (self._hlnPeekHold()) { nd.runAction(cc.sequence(cc.delayTime(0.25), cc.callFunc(chk))); return; }
            nd.runAction(cc.sequence(cc.delayTime(0.35), cc.callFunc(function () {
                if (!still()) return;
                if (self._hlnPeekHold()) { chk(); return; }
                self._playCard(seat, card);
            })));
        };
        nd.runAction(cc.sequence(cc.delayTime(0.25), cc.callFunc(chk)));
    };
    M._onTapCard = function (card) {
        if (this.mode === 'PASS' && !this.busy) snd('pick');
        return this._pt_onTapCard(card);
    };

    /** Q bich ra ban: vien sang DO TIM (luat 17 POINTS - mockup hl_table "Q bich phat sang do"), la con cua la bai. */
    M._trickDecor = function (sp, card) {
        if (card !== HeartsState.QUEEN_SPADES) return;
        if (sp._hlnQ) return;
        sp._hlnQ = HLN.fx.cardGlow(sp, COL.pts, null, null, true);
    };

    /**
     * Gom vong (mockup hl_trick_f): giu nguyen nhip TrickTable._collectRun, chi doi dau hieu la thang - quang VANG mem
     * quanh la (COL.win) thay khung vuong vang cua CardSprite.setHint (lech kieu goc bo tron cua la Liner).
     */
    /**
     * Diem cua vong THUONG (khong Q bich - Q bich la man +13 cua HeartsLinerShow, ban do goi lai day cho vong khac).
     * Mockup hl_trick_f: la co sang DO, "+1" chu trang vien do bat len goc tren-phai la; gom giua thi gop thanh MOT so
     * "+n" tren chong bai; chong bai + so bay ve nguoi an keo VET DO (orb cong don, khong DrawNode); cham: huy hieu tim
     * nay + vong do loe. Nhip khop HeartsTable._ptsFx goc (PTS_ALL / WIN_HILITE / 0,20 / TRICK_PAUSE / 0,30).
     */
    var PTSX = { lbSize: 26, lbDX: 20, lbDY: 46, bigSize: 34, bigDY: 52, trail: 26 };
    M._ptsFx = function (items, tot, res) {
        var self = this, i;
        var GA = HeartsTable.PTS_ALL + TrickTable.WIN_HILITE, GD = 0.20, PAUSE = HeartsTable.TRICK_PAUSE, FLY = 0.30;
        var cx = this.W / 2, cy = this.midY, sv = this._seat[res.winner];
        var lab = function (txt, size) {
            var t = T(txt, size, { color: WHITE, outline: COL.pts, outlineW: 2, shadowColor: cc.color(60, 0, 8), shDY: 2 });
            t.setCascadeOpacityEnabled(true);
            return t;
        };
        for (i = 0; i < items.length; i++) {
            (function (it, n) {
                var sp = it.sp;
                if (sp && !sp._hlnQ && !TonkUi.gone(sp)) sp._hlnQ = HLN.fx.cardGlow(sp, COL.pts, null, null, false);
                var lb = lab('+' + it.pts, PTSX.lbSize);
                lb.setPosition(sp.getPositionX() + PTSX.lbDX, sp.getPositionY() + PTSX.lbDY);
                self.addChild(lb, CardTable.Z_HUD - 1);
                lb.setScale(0.1);
                lb.runAction(cc.sequence(
                    cc.delayTime(n * 0.05),
                    cc.scaleTo(0.26, 1.2).easing(cc.easeBackOut()), cc.scaleTo(0.1, 1),
                    cc.delayTime(Math.max(0, GA - 0.36 - n * 0.05)),
                    cc.spawn(cc.moveTo(GD, cx, cy + PTSX.bigDY).easing(cc.easeSineInOut()), cc.scaleTo(GD, 0.6), cc.fadeOut(GD)),
                    cc.removeSelf()));
            })(items[i], i);
        }
        this.scheduleOnce(function () {
            if (!self.getParent()) return;
            var big = lab('+' + tot, PTSX.bigSize);
            big.setPosition(cx, cy + PTSX.bigDY);
            big.setScale(0.3);
            self.addChild(big, CardTable.Z_HUD - 1);
            big.runAction(cc.sequence(
                cc.scaleTo(PAUSE * 0.45, 1.25).easing(cc.easeBackOut()), cc.scaleTo(PAUSE * 0.25, 1),
                cc.delayTime(PAUSE * 0.30),
                cc.spawn(cc.moveTo(FLY, sv.ax, sv.ay + 30).easing(cc.easeSineIn()), cc.scaleTo(FLY, 0.5), cc.fadeTo(FLY, 90)),
                cc.removeSelf()));
            // vet do: dau vet di dung duong chong bai cua _collectRun (giua ban -> avatar)
            var head = new cc.Node();
            head.setPosition(cx, cy);
            self.addChild(head, TrickTable.Z_TRICK + 5);
            head.runAction(cc.sequence(cc.delayTime(PAUSE),
                cc.moveTo(FLY, sv.ax, sv.ay).easing(cc.easeSineIn()), cc.delayTime(0.1), cc.removeSelf()));
            self._hlnTrail(head, PAUSE, FLY + 0.06, 0.02);
        }, GA + GD);
        this.scheduleOnce(function () {
            if (!self.getParent()) return;
            self._ptsShownSet();
            self._syncSeats();
            self._zoomCount(res.winner);
            var d = sv.d || 64;
            HLN.fx.shock(self, sv.ax, sv.ay, 39, d * 1.7 / (TonkUi.IMG.hln_fx_ring.w * PX), 0, COL.pts);
        }, GA + GD + PAUSE + FLY);
    };

    /** Vet DO sau `node` (orb cong don tha theo nhip `every`) - bat dau sau `delay`, keo dai `dur`. */
    M._hlnTrail = function (node, delay, dur, every) {
        var self = this, host = new cc.Node();
        this.addChild(host, TrickTable.Z_TRICK + 4);
        var n = Math.max(1, Math.round(dur / every));
        host.runAction(cc.sequence(cc.delayTime(delay), cc.repeat(cc.sequence(cc.callFunc(function () {
            if (TonkUi.gone(node) || !self.getParent()) return;
            var p = node.getPosition();
            var o = HLN.fx.additive(HLN.img('hln_fx_orb'));
            o.setColor(COL.pts);
            var s = o.getScale() * PTSX.trail / (TonkUi.IMG.hln_fx_orb.w * PX);
            o.setScale(s);
            o.setPosition(p.x, p.y);
            host.addChild(o);
            o.runAction(cc.sequence(cc.spawn(cc.fadeOut(0.4), cc.scaleTo(0.4, s * 0.35)), cc.removeSelf()));
        }), cc.delayTime(every)), n), cc.delayTime(0.5), cc.removeSelf()));
    };

    M._collectRun = function (old, res) {
        for (var i = 0; i < old.length; i++) {
            if (old[i].seat !== res.winner) continue;
            (function (sp) {
                sp.setHint = function (on) {
                    if (on && !sp._hlnWin && !TonkUi.gone(sp)) sp._hlnWin = HLN.fx.cardGlow(sp, COL.win, null, null, false);
                };
            })(old[i].sp);
        }
        // mockup hl_trick_f: luc gom bai khong co dong huong dan (_syncInfo cuoi nhip gom bat lai)
        var segs = [this._lbTurn, this._lbTurnName, this._lbTurnPre];
        for (i = 0; i < segs.length; i++) if (segs[i] && segs[i].getParent()) { segs[i].stopAllActions(); segs[i].setVisible(false); }
        TrickTable.table._collectRun.call(this, old, res);
    };

    /* == PASS (de xuat 1 - mockup hl_pass / hl_pass_dirs) ===================== */

    /**
     * Pha chuyen bai: nhu ban goc (bot chon truoc, mode PASS, dong ho dai hon) nhung thay mui ten nho + nhan canh avatar
     * bang BIEN TIM lon (PASS LEFT / RIGHT / ACROSS - HeartsDefs.PASS_LABEL) + mui ten cong TIM lon tren huy hieu tim
     * chi ve nguoi nhan; vong avatar nguoi nhan sang tim.
     */
    M._startPass = function () {
        var st = this.state, s;
        for (s = 1; s < 4; s++) st.setPass(s, this.bots[s].pass(st));
        this.mode = 'PASS';
        this.busy = false;
        this.sel = [];
        this.glow = [];
        this._syncAll(0);
        this._hlnPassSign();
        this._clkKey = 'PASS' + st.handNo;
        this._clockStart(0, (this.tgDefs.USER_SEC || 15) + 10);
    };

    /** Dung bien + mui ten PASS theo huong van nay. */
    M._hlnPassSign = function () {
        var st = this.state;
        this._hlnPassClear();
        if (!st) return;
        var off = st.passOffset();
        if (!off) return;
        var P = G.pass, to = st.passTo(0), sv = this._seat[to];
        var root = new cc.Node();
        root.setCascadeOpacityEnabled(true);
        this.addChild(root, TrickTable.Z_TRICK - 2);
        this._hlnPassN = root;
        var label = HeartsDefs.PASS_LABEL[st.passDirIdx()] || '';
        var across = (sv.side === 'top');
        var pp = across ? P.upPlaque : P.plaque;
        var plq = this._hlnPlaque(root, label, this._hlnX(pp[0]), pp[1]);
        plq.setScale(0.3);
        plq.runAction(cc.sequence(cc.delayTime(0.05), cc.scaleTo(0.26, 1).easing(cc.easeBackOut())));
        // mui ten: trai = anh goc; phai = lat ngang qua tam man; ngang (ACROSS) = mui ten thang len
        var ar, dx = 0, dy = 0;
        if (across) {
            ar = has('hln_pass_up') ? imgH('hln_pass_up', P.upH) : new cc.Node();
            ar.setPosition(this._hlnX(P.up[0]), P.up[1]);
            dy = 6;
        } else {
            ar = has('hln_pass_arrow') ? imgW('hln_pass_arrow', P.arrowW) : new cc.Node();
            var right = (sv.side === 'right');
            var ax = right ? (2 * P.plaque[0] - P.arrow[0]) : P.arrow[0];
            ar.setPosition(this._hlnX(ax), P.arrow[1]);
            if (right) ar.setScaleX(-ar.getScaleX());
            dx = right ? 7 : -7;
        }
        root.addChild(ar, 0);
        var ap = ar.getPosition();
        ar.setOpacity(0);
        ar.runAction(cc.sequence(cc.delayTime(0.12), cc.fadeIn(0.2), cc.callFunc(function () {
            ar.runAction(cc.repeatForever(cc.sequence(cc.moveTo(0.45, ap.x + dx, ap.y + dy).easing(cc.easeSineInOut()),
                                                      cc.moveTo(0.45, ap.x, ap.y).easing(cc.easeSineInOut()))));
        })));
        // vong avatar nguoi nhan sang TIM nhip tho (mockup: quang tim quanh PAULINE)
        var ring = HLN.fx.additive(vcAnchor(HLN.img('hln_fx_ring'), 'hln_fx_ring'));
        ring.setColor(COL.pass);
        ring.setPosition(sv.ax, sv.ay);
        ring.setScale(sv.g.ringD * 1.12 / 0.88 / (TonkUi.IMG.hln_fx_ring.w * PX) * PX);
        this.addChild(ring, 39);
        this._hlnPassRing = ring;
        ring.setOpacity(0);
        ring.runAction(cc.sequence(cc.fadeTo(0.25, 255), cc.callFunc(function () {
            ring.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.6, 120), cc.fadeTo(0.6, 255))));
        })));
    };

    /** Bien TIM 9-slice (Codex ip_pass) + chu kem serif tu PASS_LABEL, gian theo chu. Tra node. */
    M._hlnPlaque = function (parent, label, x, y) {
        var P = G.pass;
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        node.setPosition(x, y);
        parent.addChild(node, 2);
        var t = T(label, P.plaqueSize, { black: true, color: COL.cream, outline: cc.color(46, 14, 92), outlineW: 1.4,
                                         shadowColor: cc.color(30, 6, 60), shDY: 2 });
        HLN.fit(t, 330);
        var w = Math.max(P.plaqueMinW, t.getContentSize().width * t.getScaleX() + 72);
        if (has('hln_pass_plaque')) node.addChild(HLN.slice9('hln_pass_plaque', w + 2 * HLN.PADU, P.plaqueH + 2 * HLN.PADU), 0);
        t.setPosition(0, 1.5);
        node.addChild(t, 1);
        return node;
    };

    M._hlnPassClear = function () {
        if (this._hlnPassN && this._hlnPassN.getParent()) this._hlnPassN.removeFromParent(true);
        this._hlnPassN = null;
        if (this._hlnPassRing && this._hlnPassRing.getParent()) this._hlnPassRing.removeFromParent(true);
        this._hlnPassRing = null;
    };

    M._hideArrow = function () {
        this._hlnPassClear();
        if (this._arrow) { this._arrow.stopAllActions(); this._arrow.setVisible(false); }
        if (this._passTipNode) { this._passTipNode.removeFromParent(true); this._passTipNode = null; }
    };
    /** Nhan nho canh mui ten cu: mockup hl_pass khong co (dong huong dan trang da noi ten nguoi nhan). */
    M._passTip = function () {};

    /**
     * VAN GIU BAI (van 4, 8...): khong co pha PASS - dau neo TIM tron + bien HOLD HAND hien giua ban mot nhip (mockup
     * hl_pass_dirs) roi moi vao danh.
     */
    M._resumePhase = function () {
        var self = this, st = this.state;
        if (st && st.phase === 'PLAY' && st.trickNo === 0 && st.trick.length === 0 && st.passOffset() === 0 &&
            this._hlnHoldShown !== st.handNo) {
            this._hlnHoldShown = st.handNo;
            this._ptsShownSet();
            this._hlnHoldSign(function () { if (self.state) self._pt_resumePhase(); });
            return;
        }
        this._pt_resumePhase();
    };
    M._hlnHoldSign = function (cb) {
        var P = G.pass;
        var root = new cc.Node();
        root.setCascadeOpacityEnabled(true);
        this.addChild(root, CardTable.Z_HUD - 1);
        var an = has('hln_pass_anchor') ? imgW('hln_pass_anchor', P.anchorD) : new cc.Node();
        an.setPosition(this._hlnX(P.anchor[0]), P.anchor[1]);
        root.addChild(an, 1);
        var a0 = an.getScale();
        an.setScale(a0 * 0.3);
        an.runAction(cc.sequence(cc.scaleTo(0.28, a0).easing(cc.easeBackOut()), cc.rotateTo(0.1, -8), cc.rotateTo(0.16, 8),
                                 cc.rotateTo(0.1, 0)));
        HLN.fx.shock(root, this._hlnX(P.anchor[0]), P.anchor[1], 0, 0.8, 0.1, COL.pass);
        var plq = this._hlnPlaque(root, HeartsDefs.PASS_LABEL[3] || 'HOLD HAND', this._hlnX(P.holdPlaque[0]), P.holdPlaque[1]);
        plq.setScale(0.3);
        plq.runAction(cc.sequence(cc.delayTime(0.12), cc.scaleTo(0.24, 1).easing(cc.easeBackOut())));
        snd('flip');
        root.runAction(cc.sequence(cc.delayTime(1.7), cc.fadeOut(0.3), cc.callFunc(function () { if (cb) cb(); }),
                                   cc.removeSelf()));
    };

    /**
     * "YOU RECEIVED 3 CARDS FROM <TEN>" (mockup hl_received): bang xanh dem vien dong co dinh tan hai dau, ba dong chu kem
     * serif, ten nguoi dua mau TIM (luat 17 PASS). No ra giua ban roi tu tat.
     */
    M._gotNote = function (fromSeat) {
        var R = G.recv;
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        if (has('hln_tb_recv')) node.addChild(imgW('hln_tb_recv', R.w), 0);
        var rows = [['YOU RECEIVED', COL.cream], ['3 CARDS FROM', COL.cream], [this.names[fromSeat] || '', VIOLET_TXT]];
        for (var i = 0; i < rows.length; i++) {
            var t = T(rows[i][0], R.size[i], { black: true, color: rows[i][1], shadowColor: cc.color(0, 0, 0), shDY: 2 });
            HLN.fit(t, R.w - 70);
            t.setPosition(0, R.rows[i]);
            node.addChild(t, 1);
        }
        this.addChild(node, CardTable.Z_HUD - 1);
        var c = this._hlnMid();
        node.setPosition(c.x, G.recv.c[1]);
        node.setScale(0.2);
        node.runAction(cc.sequence(
            cc.scaleTo(0.24, 1.08).easing(cc.easeBackOut()),
            cc.scaleTo(0.10, 1),
            cc.delayTime(HeartsTable.GOT_HOLD),
            cc.spawn(cc.fadeOut(0.26), cc.scaleTo(0.26, 0.8)),
            cc.removeSelf()));
        return node;
    };

    /**
     * Ba la tu ghe `from` BAY VAO tay minh (ban goc HeartsTable._passIn) - them vien TIM tren la dang bay (mockup
     * hl_received: ba la up bay vong cung, vet tim).
     */
    M._passIn = function (cards, from, cb) {
        var self = this, i, list = [];
        var sv = (from >= 0) ? this._seat[from] : null;
        for (i = 0; i < cards.length; i++) {
            var sp = this.sp[cards[i]];
            if (!sp) continue;
            sp.setVisible(false);
            list.push({ sp: sp, x: sp.getPositionX(), y: sp.getPositionY(), s: sp.getScale() || 1 });
        }
        if (!sv || !list.length) {
            for (i = 0; i < list.length; i++) list[i].sp.setVisible(true);
            if (cb) cb();
            return;
        }
        var FLY = 0.55, STEP = 0.16;
        var src = this._oppCardPos(from);
        for (i = 0; i < list.length; i++) {
            (function (e, n) {
                var t = new CardSprite(-1, false);
                t.setScale(sv.miniS || self.oppS);
                t.setRotation((n - 1) * 16);
                t.setPosition(src.x, src.y);
                self.addChild(t, TrickTable.Z_CARD + 60 + n);
                HLN.fx.cardGlow(t, COL.pass, null, null, false);
                var mid = cc.p((src.x + e.x) / 2 + (src.x > e.x ? 30 : -30), Math.max(src.y, e.y) + 40);
                t.runAction(cc.sequence(
                    cc.delayTime(STEP * n),
                    cc.spawn(cc.bezierTo(FLY, [cc.p(src.x, src.y + 30), mid, cc.p(e.x, e.y)]).easing(cc.easeSineInOut()),
                             cc.scaleTo(FLY, e.s), cc.rotateTo(FLY, 0)),
                    cc.callFunc(function () { e.sp.setVisible(true); snd('flip'); }),
                    cc.removeSelf()));
            })(list[i], i);
        }
        this.scheduleOnce(function () { if (cb) cb(); }, STEP * (list.length - 1) + FLY + 0.12);
    };

    /* == PEEK (mockup hl_peek_choose / hl_peek) =============================== */

    /**
     * WHOSE HAND? (mockup hl_peek_choose): popup Liner, dong "YOU GET 4 SECONDS" burgundy serif, ba nut ten MOI NUT MOT MAU
     * (teal / go gu / xanh dem - nut canh nhau khac mau) co avatar tron vien dong ben trai.
     */
    var CHOOSE = { w: 486, h: 196, cy: 240.7, title: 30, subY: 34, subSize: 31.8, btnY: -28, btnW: 148, btnH: 63, btnDX: 152,
                   avD: 44, nameSize: 19, dimCol: cc.color(112, 108, 104), dimTxt: cc.color(196, 192, 186), dimOp: 140 };   // da xem = xam + mo

    /*
     * 09/11 (anh: "Game nay cho peek khong gioi han, dc xem moi nguoi 1 lan, nguoi nao xem roi thi lan sau ten mo di, click
     * vao thi hien thong bao user da xem, chi dc xem 1 lan 1 hand"): PEEK khong con 1 luot / van - MOI DOI THU xem duoc 1 lan
     * moi van (toi da 3 lan / van, moi lan van qua video / luot goi y nhu cu). Tap ghe da xem tu xoa khi sang van moi / tran
     * moi (khoa = hat giong tran + handNo; REDO TRICK cung van thi giu). peekLeft = so doi thu chua xem (luat nut goc
     * `peekLeft > 0` giu nguyen nghia "con xem duoc").
     */
    M._hlnPeekSet = function () {
        // khoa = hat giong tran + so van: van moi / tran moi (hat giong moi) -> xoa; REDO TRICK (state MOI khoi phuc tu
        // ban chup, cung hat giong + cung van) -> GIU (khong xem lai duoc bang cach REDO)
        var st = this.state, key = st ? (st.seed + ':' + st.handNo) : '';
        if (!this._peekSet || this._peekKey !== key) {
            this._peekSet = {};
            this._peekKey = key;
        }
        return this._peekSet;
    };
    M._hlnPeekLeft = function () {
        var set = this._hlnPeekSet(), n = 0;
        for (var s = 1; s < 4; s++) if (!set[s]) n++;
        return n;
    };
    M._onPeek = function () {
        var self = this;
        this.peekLeft = this._hlnPeekLeft();
        if (this.peekLeft <= 0) { this._toast('YOU HAVE SEEN EVERY HAND\nPEEK AGAIN NEXT HAND'); return; }
        // 09/11 vong 3: luat goc (HeartsTable._onPeek) chan luc bot danh (busy / mode WAIT) -> tu kiem cua so o day
        if (!this._hlnPeekWin() || this._hlnPeekHold()) return;
        // da tra (luot goi y / video) ma dong bang chon (X / back) chua xem ai -> mo lai KHONG ton them
        if (this._hlnPeekPaid || CardProfile.useBooster('hint')) { this._hlnPeekPaid = true; this._choosePeek(); return; }
        CardAds.reward('hearts_peek', function (ok) {
            if (!ok) { self._toast('NO VIDEO RIGHT NOW'); return; }
            self._hlnPeekPaid = true;
            if (!self.state || TonkUi.gone(self)) return;
            // xem video xong ma het cua so (bot vua danh / gom vong) -> giu luot da tra, bam PEEK lai la mo
            if (!self._hlnPeekWin()) { self._toast('PEEK READY\nTAP PEEK AGAIN'); self._syncButtons(); return; }
            self._choosePeek();
        });
    };
    M._doPeek = function (seat) {
        var self = this, set = this._hlnPeekSet();
        if (set[seat]) { this._hlnPeekSeen(seat); return; }
        set[seat] = true;
        this._hlnPeekPaid = false;
        this.peekLeft = this._hlnPeekLeft();
        this._syncButtons();
        this._peekPanel(this.names[seat] + ' HOLDS', this.state.hands[seat], HeartsDefs.PEEK_SEC,
                        function () { if (self.state) self._syncButtons(); });
    };
    /** Cham ten da xem: bao (popup WHOSE HAND? van mo de chon nguoi khac). */
    M._hlnPeekSeen = function (seat) {
        snd('click');
        this._toast('ALREADY PEEKED AT ' + this.names[seat] + '\nONE PEEK PER PLAYER EACH HAND');
    };

    M._choosePeek = function () {
        var self = this, C = CHOOSE, seen = this._hlnPeekSet();
        // 09/11 vong 3 (anh: "popup peek co button x o goc de tat"): nut X goc tren-phai (bo popup chung, uu tien -60 qua
        // box._fixedLs); X / back = dong, KHONG mat luot (chua chon ai: luot da tra giu lai, ten chua danh dau)
        var p = HLN.popup(this, C.w, C.h, { title: 'WHOSE HAND?', titleSize: C.title, cy: C.cy,
                                            onClose: function () { if (self.state) self._syncButtons(); } });
        this._hlnPeekPop = p;
        var sub = T('YOU GET ' + HeartsDefs.PEEK_SEC + ' SECONDS', C.subSize, { noto: true, color: TEAL, shadow: false });
        HLN.fit(sub, C.w - 50);
        sub.setPosition(0, C.subY);
        p.box.addChild(sub, 3);
        var keys = ['hln_tb_name_teal', 'hln_tb_name_mahog', 'hln_tb_name_navy'];
        for (var i = 1; i <= 3; i++) {
            (function (seat) {
                var was = !!seen[seat];
                var b = HLN.pill(p.box, keys[seat - 1], self.names[seat], C.btnW + 2 * HLN.PADU, C.btnH + 2 * HLN.PADU,
                                 function () {
                                     // da xem van nay: KHONG dong bang, chi bao (chon nguoi khac)
                                     if (seen[seat]) { self._hlnPeekSeen(seat); b.vis.stopAllActions(); b.vis.setScale(1);
                                                       b.vis.runAction(cc.sequence(cc.moveBy(0.05, -5, 0), cc.moveBy(0.1, 10, 0),
                                                                                   cc.moveBy(0.05, -5, 0))); return; }
                                     p.close(); self._doPeek(seat);
                                 },
                                 { size: C.nameSize, color: COL.cream, outline: cc.color(20, 10, 6), outlineW: 1.2,
                                   tx: C.avD / 2 - 2, maxW: C.btnW - C.avD - 22, z: 3 });
                // ten MO DI: ca nut (nen + avatar + chu) toi + nhat (luat nut tat: cung mau, toi ~40 %, chu xam)
                if (was) {
                    b.vis.setCascadeColorEnabled(true);
                    b.vis.setColor(C.dimCol);
                    if (b.lb) b.lb.setColor(C.dimTxt);
                    b.setCascadeOpacityEnabled(true);
                    b.setOpacity(C.dimOp);
                }
                b.setPosition((seat - 2) * C.btnDX, C.btnY);
                var av = TonkUi.icon(self.avKeys[seat] || 'avatar_me', C.avD - 4, C.avD - 4);
                av.setPosition(-C.btnW / 2 + C.avD / 2 + 4, 0);
                b.vis.addChild(av, 1);
                if (has('hln_tb_ring')) {
                    var rg = vcAnchor(HLN.img('hln_tb_ring'), 'hln_tb_ring');
                    rg.setScale(rg.getScale() * C.avD / TonkUi.IMG.hln_tb_ring.ringV);
                    rg.setPosition(av.getPosition());
                    b.vis.addChild(rg, 1);
                }
                b.setScale(0.2);
                b.runAction(cc.sequence(cc.delayTime(0.12 + seat * 0.06), cc.scaleTo(0.18, 1).easing(cc.easeBackOut())));
            })(i);
        }
        return p;
    };

    /**
     * "<TEN> HOLDS" (mockup hl_peek): popup Liner, quang vang sau khung, la xep thang, thanh thoi gian ranh toi + ruot
     * HONG chay ve 0 trong `sec` giay roi tu dong.
     */
    var PEEK = { w: 466, h: 146, cy: 292.6, title: 21.5, cardY: 8, cardH: 72, cardsW: 420, barY: -41.2, barW: 267, barH: 11,
                 glowW: 280, glowH: 60 };
    M._peekPanel = function (title, hand, sec, cb) {
        var cards = hand.slice();
        TrickKit.sortHand(cards);
        var P = PEEK, self = this, done = false;
        // het gio / X / back: chay MOT lan (bao nut, ban chay tiep - bot dang giu nuoc tu danh khi bang mat)
        var finish = function () {
            if (done) return;
            done = true;
            if (cb) cb();
            if (self.state) self._syncButtons();
        };
        // 09/11 vong 3: nut X goc tren-phai (dong som, het gio thi tu dong nhu cu)
        var p = HLN.popup(this, P.w, P.h, { title: title, dim: 90, cy: P.cy, titleSize: P.title, onClose: finish });
        this._hlnPeekPop = p;
        // quang vang loe sau khung (mockup)
        var gl = HLN.fx.additive(HLN.img('hln_fx_orb'));
        gl.setColor(COL.win);
        var ow = TonkUi.IMG.hln_fx_orb.w * PX, gs = gl.getScale();
        // mockup: quang hinh MAT (thau kinh) loe rong hai ben khung
        gl.setScaleX(gs * (P.w + P.glowW) / ow);
        gl.setScaleY(gs * (P.h + P.glowH) / ow);
        gl.setOpacity(0);
        p.box.addChild(gl, -1);
        gl.runAction(cc.sequence(cc.fadeTo(0.3, 255), cc.callFunc(function () {
            gl.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.7, 160), cc.fadeTo(0.7, 255))));
        })));
        var sc = P.cardH / CardSprite.H, cw = CardSprite.W * sc;
        var step = Math.min(cw - 6, (P.cardsW - cw) / Math.max(1, cards.length - 1));
        var x0 = -(cards.length - 1) * step / 2;
        for (var i = 0; i < cards.length; i++) {
            var sp = new CardSprite(cards[i], true);
            sp.setScale(sc);
            sp.setPosition(x0 + i * step, P.cardY);
            sp.setCascadeOpacityEnabled(true);
            sp.setOpacity(0);
            p.box.addChild(sp, 3 + i);
            sp.runAction(cc.sequence(cc.delayTime(0.15 + i * 0.03), cc.fadeIn(0.12)));
        }
        var track = has('hln_tb_bar') ? HLN.slice9('hln_tb_bar', P.barW + 2 * HLN.PADU, P.barH + 4 + 2 * HLN.PADU) : new cc.Node();
        track.setPosition(0, P.barY);
        p.box.addChild(track, 3);
        var fill = has('hln_tb_bar_fill') ? HLN.slice9('hln_tb_bar_fill', P.barW - 6 + 2 * HLN.PADU, P.barH - 2 + 2 * HLN.PADU) : new cc.Node();
        fill.setAnchorPoint(0, 0.5);
        fill.setPosition(-P.barW / 2 + 3 - HLN.PADU, P.barY);
        p.box.addChild(fill, 4);
        var fs = fill.getScaleX();
        fill.runAction(cc.scaleTo(sec, fs * 0.06, fill.getScaleY()));
        p.node.runAction(cc.sequence(cc.delayTime(sec), cc.callFunc(function () {
            p.close();
            finish();
        })));
        return p;
    };

    HLN.G_TABLE = G;
})();
