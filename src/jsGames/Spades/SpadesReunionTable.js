/**
 * Spades - SpadesReunionTable.js - ban choi FAMILY REUNION (mockup sp_hand_f / sp_lead / sp_trick / sp_bid / sp_peek_f /
 * sp_give / sp_menu / sp_confirm / sp_easier / sp_blindq_f, anh duyet 04/11/2026).
 *
 * `SpadesReunion.table` = bang ham GHI DE len SpadesTable (xem dau SpadesTable.js): ham cung ten cua SpadesTable giu lai
 * duoi ten `_pt<ten>`; ham chi co o TrickTable / TgKit thi goi `TrickTable.table.<ten>.call(this)` /
 * `TgKit.table.<ten>.call(this)`. Luat / bot / tien KHONG doi - chi hinh, bo cuc, tieng:
 *   - nut MENU goc tren trai, "YOUR WALLET:" + vi goc tren phai, bang WIN AT / HAND / US / THEM cot trai;
 *   - ghe = vong avatar (doi minh XANH, doi ban VANG) + bang ten tren + the BID / WON duoi (luat 17: NIL tim, nil vo do);
 *     bot co la dem so (lung huong duong + dia so) canh avatar;
 *   - giua ban: huy hieu bich vong nguyet que mo, bon la cua vong chu thap, dong huong dan trang ben duoi, thong bao
 *     bang xanh than ben tren;
 *   - nut GIVE (tim) / PLAY (xanh hoang gia) / HINT (vang), PEEK (trang, huy hieu video) cot phai, SORT tron goc phai;
 *   - bai tren tay XEP THANG (anh 04/11: "de thang nhu cac game khac de tren ban co nhieu dien tich hon").
 *
 * Toa do = diem thiet ke do THANG tren mockup (ban cat 1536x864 / 1,728), man 889x500. Man rong hon (20:9) thi moi
 * nhom theo neo ngang cua no: trai (ax 0), giua (0,5), phai (1).
 * Viet ES5 (SpiderMonkey cua JSB).
 */
(function () {

    var SDR = SpadesReunion, PX = SDR.PX, COL = SDR.COL;

    SDR.add({
        // HUD (cut/man_hud.json tu tam tach Codex ip_hud - sp_hand_f)
        sdr_tb_menu: { f: 'tb/menu_btn.webp', w: 71, h: 70 },
        sdr_tb_wallet: { f: 'tb/wallet.webp', w: 180, h: 59, ins: [66, 0, 28, 0] },
        sdr_tb_info: { f: 'tb/info.webp', w: 359, h: 262 },
        sdr_tb_sort: { f: 'tb/sort.webp', w: 140, h: 144 },
        // vong avatar (doi minh xanh / doi ban vang): duong kinh NGOAI nhin thay ringV diem
        // (Codex k_rings: hai vong sach, long trong suot). vis = hop NHIN THAY that [trai, tren, phai, duoi] px (alpha >= 128,
        // do 09/11 - khung cao hon rong 1,4 %) de vong dem nguoc ghep khit (visBox / fitVis)
        sdr_tb_ring_us: { f: 'tb/ring_us.webp', w: 157, h: 156, ringV: 83.9, vis: [1.7, 0.3, 155.7, 156.5] },
        sdr_tb_ring_them: { f: 'tb/ring_them.webp', w: 157, h: 156, ringV: 83.9, vis: [1.5, 0.1, 155.6, 156.5] },
        // 05/11 NAVY: bich dap chim cat tu nen Codex (mo mep) - tem rieng, khong gian theo dai giua 9-slice cua nen
        // 06/11 (anh: "Them ten Spades tren ban ben duoi logo, cung style logo"): tem = bich + chu SPADES dap chim cung
        // kieu (Codex u0611/felt, cut_text.py); ca khoi logo dat giua vong chu thap (G.emblem)
        sdr_tb_emblem: { f: 'tb/emblem.webp', w: 167, h: 185 },
        // 06/11: 4 ni mua doi tong navy (Codex) - moi ni mot tem bich dap chim CUNG MAU NI (deck/skins/cut_skins.py)
        sdr_tb_emblem_bluffs: { f: 'tb/emblem_bluffs.webp', w: 265, h: 306 },
        sdr_tb_emblem_blues: { f: 'tb/emblem_blues.webp', w: 228, h: 270 },
        sdr_tb_emblem_homecoming: { f: 'tb/emblem_homecoming.webp', w: 257, h: 288 },
        sdr_tb_emblem_velvet: { f: 'tb/emblem_velvet.webp', w: 239, h: 266 },
        sdr_tb_toast: { f: 'tb/toast.webp', w: 580, h: 98, ins: [50, 0, 50, 0] },
        // nut ban: pill trong, chu ve bang code. 06/11 lan 4 (anh: "3 nut chuc nang cat dang bi nham nho, mat net"): ve lai
        // Codex u0611e btnkit (anh cu cut dau tron phai, cao 92..108 px bi 9-slice bop xuong 68 px) - luu DUNG cao hien
        // 38 du = 68 px + dem 3, 9-slice chi gian ngang
        sdr_tb_give: { f: 'tb/btn_give.webp', w: 169, h: 74, ins: [37, 0, 37, 0] },
        sdr_tb_play: { f: 'tb/btn_play.webp', w: 170, h: 74, ins: [37, 0, 37, 0] },
        sdr_tb_hint: { f: 'tb/btn_hint.webp', w: 169, h: 74, ins: [37, 0, 37, 0] },
        sdr_tb_give_off: { f: 'tb/btn_give_off.webp', w: 170, h: 74, ins: [37, 0, 37, 0] },
        sdr_tb_play_off: { f: 'tb/btn_play_off.webp', w: 171, h: 74, ins: [37, 0, 37, 0] },
        sdr_tb_hint_off: { f: 'tb/btn_hint_off.webp', w: 170, h: 74, ins: [37, 0, 37, 0] },
        sdr_tb_peek_on: { f: 'tb/peek_on.webp', w: 240, h: 108 },
        sdr_tb_peek_off: { f: 'tb/peek_off.webp', w: 240, h: 107 },
        sdr_tb_peek_used: { f: 'tb/peek_used.webp', w: 277, h: 123 },
        // 06/11 bang YOUR BID moi (kit Codex spades-reskin-art/u0611/bidkit, mockup bidmock): khung kinh khoi + vien dong,
        // chu YOUR BID + hoc dat nut PEEK + dai thong tin ve san; o so / NIL dong co (khong gian meo); dem 3 px
        sdr_tb_bid2_panel: { f: 'tb/bid2_panel.webp', w: 902, h: 421 },
        // 09/11 (anh: "day thong tin so spades, aces,.. bo di vi co the xem tren bai"): Codex a0911/bidpanel = bid2_panel BO dai
        // thong tin (giu khung / chu YOUR BID / hoc PEEK)
        sdr_tb_bid3_panel: { f: 'tb/bid3_panel.webp', w: 904, h: 422 },
        // 09/11 (anh: "khi dung peek slot nen trang scale nham nho, ko du chua la bai, can ve lai ... slot nen progress thoi gian
        // bi scale meo 2 dau, than progress dang bi thap cham mep"): kit Codex a0911/peekkit - khung xem bai NAVY & BRASS co
        // KHAY LA rieng (du 13 la), thanh thoi gian 3 lop (ranh < ruot ProgressTimer < vien rong), KHONG 9-slice
        sdr_tb_peek3_panel: { f: 'tb/peek3_panel.webp', w: 1050, h: 318 },
        sdr_tb_pbar_rim: { f: 'tb/pbar_rim.webp', w: 692, h: 69 },
        sdr_tb_pbar_track: { f: 'tb/pbar_track.webp', w: 680, h: 50 },
        sdr_tb_pbar_fill: { f: 'tb/pbar_fill.webp', w: 679, h: 51 },
        // 09/11 (anh: "vong quay dem nguoc cat ghep xau, nhin ro mau trang nham nho ben duoi, nhin vong quay ko ro"): vong
        // dem Codex a0911/peekkit - RANH toi + vong TRANG dac day (~8,5 % duong kinh) nhuom mau bang code, mep sach, khong
        // quang (thay ProgressTimer tren anh quang fx/ring + vanh trang den luot nam duoi)
        sdr_tb_clk_fill: { f: 'tb/clk_fill.webp', w: 220, h: 222, vis: [2.6, 2.7, 217.0, 219.3] },
        sdr_tb_clk_track: { f: 'tb/clk_track.webp', w: 222, h: 225, vis: [2.8, 2.6, 218.7, 222.3] },
        // 09/11 (anh: "la bai minh danh bi de vao text thong tin ... codex ve slot ngang tren ban, hien thi 2 ben 2 doi theo
        // mau, co ten tung user, khi danh thi danh vao slot user do"): kit Codex a0911/slotkit (cat x0,4) - o la DOI MINH navy
        // vien bac-xanh / DOI BAN do ruou vien dong, khung sang trang (den luot), tab ten hai mau
        sdr_tb_slot_us: { f: 'tb/slot_us.webp', w: 162, h: 209 },
        sdr_tb_slot_them: { f: 'tb/slot_them.webp', w: 161, h: 209 },
        sdr_tb_slot_glow: { f: 'tb/slot_glow.webp', w: 179, h: 226 },
        sdr_tb_stab_us: { f: 'tb/stab_us.webp', w: 201, h: 60 },
        sdr_tb_stab_them: { f: 'tb/stab_them.webp', w: 199, h: 59 },
        // 09/11 (anh: "Emoji van hien nhu cu, chua tuan thu update theo giao dien reskin moi"): kit Codex a0911/emokit (cat
        // x0,6 / x0,5) - bang chon NAVY & BRASS luoi 5 x 4 o lom + duoi chi xuong nut emoji, bong bong navy vien dong duoi
        // goc duoi-trai, dia dem navy vien dong (la dem so bot = LUNG DANG CHON + dia)
        sdr_tb_emo_panel: { f: 'tb/emo_panel.webp', w: 540, h: 488 },
        sdr_tb_emo_bubble: { f: 'tb/emo_bubble.webp', w: 236, h: 191 },
        sdr_tag_count_disc: { f: 'tag/count_disc.webp', w: 116, h: 116 },
        sdr_tb_bid2_tile: { f: 'tb/bid2_tile.webp', w: 100, h: 87 },
        sdr_tb_bid2_nil: { f: 'tb/bid2_nil.webp', w: 226, h: 87 },
        sdr_tb_peek2_on: { f: 'tb/peek2_on.webp', w: 331, h: 96 },
        sdr_tb_peek2_used: { f: 'tb/peek2_used.webp', w: 331, h: 96 },
        // 06/11 the BID x WON y moi (anh: "slot ... nho, text mo, ve lai cho dep hon"): pill dong co, khong 9-slice
        sdr_pill_us: { f: 'tag/pill_us.webp', w: 215, h: 61 },
        // 06/11 lan 3 (anh: "nhan ten ... rat xau, text dat hoi cao ... phan biet duoc dich/ban"; "slot bid x won y nho, text
        // don gian, minh va ban ko deu nhau"): kit Codex u0611c/tagkit2 - bang ten DOI MINH navy vien vang / DOI BAN do ruou,
        // the diem 2 ngan (BID | WON) cung mot co cho moi kieu; luu x1,8 co hien (bang 24 du, the 34 du), dem 3 px
        sdr_np_us: { f: 'tag/np_us.webp', w: 180, h: 49 },
        sdr_np_them: { f: 'tag/np_them.webp', w: 181, h: 49 },
        sdr_sc_us: { f: 'tag/sc_us.webp', w: 223, h: 67 },
        sdr_sc_nil: { f: 'tag/sc_nil.webp', w: 224, h: 67 },
        sdr_sc_red: { f: 'tag/sc_red.webp', w: 223, h: 67 },
        sdr_sc_blind: { f: 'tag/sc_blind.webp', w: 225, h: 67 },
        // the / huy hieu (Codex ip_tags - sp_tags): 9-slice ngang
        sdr_tag_us: { f: 'tag/tag_us.webp', w: 129, h: 59, ins: [28, 0, 28, 0] },
        sdr_tag_them: { f: 'tag/tag_them.webp', w: 129, h: 59, ins: [28, 0, 28, 0] },
        sdr_tag_dash: { f: 'tag/tag_dash.webp', w: 127, h: 61, ins: [28, 0, 28, 0] },
        sdr_tag_bubble: { f: 'tag/bubble.webp', w: 79, h: 68 },
        // 06/11 lan 4 (anh: "la bai up ben canh avatar bot ... chieu rong dang lon hon"): Codex u0611d minikit, cat DUNG ti
        // le la bai CardSprite 72 x 101 (anh cu 85 x 107 = 0,79 - beu ngang)
        sdr_tag_mini: { f: 'tag/mini.webp', w: 93, h: 128 },
        sdr_tag_pt_green: { f: 'tag/pt_green.webp', w: 137, h: 76, ins: [36, 0, 36, 0] },
        sdr_tag_pt_red: { f: 'tag/pt_red.webp', w: 136, h: 76, ins: [36, 0, 36, 0] },
        sdr_tag_pt_purple: { f: 'tag/pt_purple.webp', w: 141, h: 76, ins: [36, 0, 36, 0] },
        sdr_tag_bags: { f: 'tag/bags.webp', w: 178, h: 77, ins: [36, 0, 36, 0] },
        sdr_tag_bags_hot: { f: 'tag/bags_hot.webp', w: 179, h: 77, ins: [36, 0, 36, 0] },
        sdr_tag_dealer: { f: 'tag/dealer.webp', w: 49, h: 49 },
        sdr_tag_emoji: { f: 'tag/emoji.webp', w: 63, h: 62 },
        // bang MENU (Codex ip_menu - sp_menu)
        // (bon icon + cong tac BAT ve san tren bang; TAT = anh cong tac xam de len)
        sdr_ui_menu: { f: 'ui/menu.webp', w: 502, h: 473 },
        sdr_ui_sw_off: { f: 'ui/sw_off.webp', w: 119, h: 64 },
        // BLIND NIL? (Codex ip_blindq): tam tieu de TIM co mat na ngu ben trai, nut CONFIRM tim
        sdr_ui_plaque_nil: { f: 'ui/plaque_nil.webp', w: 610, h: 113, ins: [120, 0, 70, 0] },
        sdr_ui_btn_purple: { f: 'ui/btn_purple.webp', w: 365, h: 128, ins: [66, 0, 66, 0] }
    });

    var WHITE = cc.color(255, 255, 255);
    var NAVY = COL.navy;
    var SH = cc.color(8, 12, 30);               // bong chu tren ni xanh
    var GOLD = COL.win;
    var TAG_ROT = 7741;

    function has(k) { var a = TonkUi.IMG[k]; return !!(a && SDR.hasFile(a.f)); }
    function snd(name, i) { SDR.snd(name, i); }
    /**
     * 09/11 (GOC loi treo luot, anh: "sang vong sau nguoi choi dau bi dung o do, vong quay dem nguoc quay lai lien tuc"):
     * node da roi cay (removeSelf / removeFromParent) ma JS con giu tham chieu thi JSB da XOA native -> goi BAT KY ham
     * nao (ke ca getParent) cung NEM "Invalid Native Object". Hoi isObjectValid TRUOC (cocos gia cua harness khong co ->
     * coi la con song).
     */
    function alive(n) { return !!n && (!cc.sys || !cc.sys.isObjectValid || cc.sys.isObjectValid(n)); }
    function attached(n) { return alive(n) && !!n.getParent(); }
    function T(s, size, o) { return SDR.text(s, size, o); }

    /**
     * 05/11 (anh: "them so vao giua avatar khi dem nguoc" - luat chung moi game bai): cum SO GIAY con lai dat o TAM
     * avatar `d` du. Lop toi = qua cau sang fx/orb (anh Codex co san, tron, mo mep) nhuom DEN, rong G.num.discK x d (mep mo
     * nam trong long avatar); so = Fredoka Bold (font so cua theme) co G.num.size x d, bong toi. Tao MOT lan luc dung ghe
     * (khong DrawNode, khong ve lai moi khung). Hop dong TgKit: setString (chi goi khi giay doi) / setColor / setVisible.
     * `_lbNum` / `_disc` cho `_clockDraw` + harness.
     */
    function clockNum(d) {
        var n = new cc.Node();
        var disc = SDR.img('sdr_fx_orb');
        disc.setColor(cc.color(0, 0, 0));
        disc.setOpacity(G.num.discOp);
        disc.setScale(d * G.num.discK / TonkUi.IMG.sdr_fx_orb.w);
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
    /** Mau so = mau vong nang sang G.num.lift ve trang (do / ho phach dam doc ro tren lop toi), cung sac. */
    /**
     * Mau vong dem nguoc theo phan CON LAI f (1 -> 0) - LUAT CHUNG anh 09/11 (moi game): GIU XANH TRON hon nua thoi gian
     * dau (f >= 0,45 = 55 % dau), roi moi chuyen dan vang (f 0,2) -> do. Cong thuc dung y file luat chung.
     */
    var RINGC = [cc.color(76, 214, 106), cc.color(255, 204, 38), cc.color(255, 64, 56)];
    var RING_HOLD = 0.45, RING_MID = 0.2;
    // 09/11 vong 2 (crash): _clockDraw chay MOI KHUNG -> mau noi suy ghi vao object DUNG SAN (khong cc.color moi moi khung;
    // setColor JSB chep gia tri nen dung lai object duoc). Khong bao gio sua RINGC[i].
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
    function numCol(col) {
        var k = G.num.lift;
        NC_OUT.r = Math.round(col.r + (255 - col.r) * k);
        NC_OUT.g = Math.round(col.g + (255 - col.g) * k);
        NC_OUT.b = Math.round(col.b + (255 - col.b) * k);
        NC_OUT.a = 255;
        return NC_OUT;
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

    /**
     * Hinh hoc (diem thiet ke, man 889x500) - do tren mockup sp_hand_f / sp_lead / sp_bid (cut_any.py, tools/sheet.py).
     */
    var G = {
        // 05/11 (anh: "Nut menu hoi nho"): 36 -> 47 du, giu le tren-trai 9,8 du
        menu: [33.3, 469.3], menuW: 47,
        walletLb: [661, 470.6, 15.5], wallet: [765.9, 470.2], walletW: 96.6, walletH: 29.5, walletNum: [12, 0.5, 17],
        walletCoin: [-31, 0],
        info: [109.1, 237.3], infoW: 196.2, infoH: 142.4,
        // dong bang thong tin: [y so voi tam bang, co chu]; cot trai x -84, cot phai x +84
        infoRows: [[51.5, 15.5], [34.5, 15.5], [9.5, 15.5], [-7.5, 15.5], [-33, 15.5], [-50, 15.5]], infoKX: -82, infoVX: 82,
        peek: [795, 256], peekW: 117.6,
        sort: [811.1, 68.3], sortD: 74.7,
        // giua ban: huy hieu bich, dong huong dan, thong bao. 05/11 (anh: "ban choi chi danh duoc 3 la, minh danh xuong
        // la de vao UI khac"): vong chu thap nang len (tam y 284, doc +-50) -> la cua minh (o duoi, 203..265) nam TREN
        // dong huong dan (y 189, 181..197) + hang nut (136..174); la tren (303..365) duoi the dong doi (373).
        // 06/11 lan 4 (anh: "Text thong tin giua ban dat cao them 1 xiu, dang cham vao 3 nut chuc nang ben duoi"): 189 -> 198
        emblem: [445.6, 284], line: [444.5, 198, 16], toast: [444.2, 330.4, 18], toastH: 50.9,
        // 09/11 vong 5: toast "+N / -N COINS" luc het van (_resultOpen) xuong day ban - o giua no de dinh chu khoanh khac
        toastEndY: 72,
        // dong chu to giua ban: luc bot cuoc (sp_bidding: tam y 272, rong 388) / luc chia (sp_deal_f "DEALING..." y 202, rong 226)
        lineBid: [272, 2.2], lineDeal: [202, 2.6], peekUsedDX: -5.6,
        // 09/11 vong 5 (do tung khung shots_mo0911 / mo_check.py): pill diem cuoi van de vong avatar ghe phai 9 du / trai 12 du,
        // ghe minh de nut emoji -> me 83 -> 110 (qua nut emoji), trai 62 -> 92, phai -60 -> -92 (ngoai vong, chu khoanh khac giua
        // ban o 889 toi x 662 / tu x 229)
        ptsOff: { me: [110, -6], left: [92, -20], top: [133, -9], right: [-92, -20] },
        // vong chu thap: tam = huy hieu; lech ngang / doc, co la
        trick: { dx: 92, dy: 50, S: 0.62 },
        btn: { give: [305.6, 155, 121, 38], play: [449, 155, 133, 38], hint: [587, 155, 131, 38] },
        btnSize: 21,
        hand: { y: 56, S: 0.92, L: 150, R: 770 },
        // nut emoji ghe minh 30 -> 38 du (cung co cac game reskin khac); bong bong ghe tren lech TRAI avatar emoTopDX
        emoji: { d: 38, dx: 45, dy: -22, z: 52 }, emoTopDX: 88,
        // 09/11 vong 3 (anh: "tranh de tag D de vao ten (toi thay user ben phai bi de)"): dia D o +35/+44 (tren vong) de
        // mep duoi bang ten ghe phai / tren / trai -> ngoi TREN VANH vong avatar o 1/3 tren, phia KHONG co la dem bai
        // (phai: la dem ben trai -> D ben phai; tren / trai: la dem ben phai -> D ben trai); minh giu ben phai (nut emoji
        // o duoi-phai). Mep tren D thap hon mep duoi bang ten >= 2 du.
        dealer: { d: 24, at: { me: [45, 24], right: [39, 24], top: [-39, 24], left: [-39, 24] } },
        // 06/11: the BID / WON = pill Codex co dinh (tagK x co anh), chu to hon + net (12,5 -> 15)
        tagSize: 15, nameSize: 14, tagK: 0.9,
        // 06/11 lan 3: the BID | WON - cao h du, tam ngan trai / phai lx / rx (do tren anh: vach chia giua, long ngan ~52 du),
        // nhan nho (BID / WON) co lab mau kem, so co num; the dat DUOI vong avatar cach day vong dy - GIONG NHAU cho minh va
        // dong doi (anh: "minh va ban ko deu nhau"); bang ten cao plH, chu nam giua mat men (dy 0)
        sc: { h: 34, lx: -29.5, rx: 29.5, cw: 50, lab: 10, num: 18, gap: 4, dy: 6, blindDX: 6 }, plH: 24, plW: 76,
        // ghe: tam vong avatar, duong kinh long vong (avatar), bang ten, the duoi, la dem so (bot)
        seat: {
            me: { team: 'us', ax: 0, ring: [73.2, 80.4], ringD: 95, d: 84, plate: [76.1, 148.1], plateW: 66, tag: [73.5, 26.4],
                  tagW: 82 },
            right: { team: 'them', ax: 1, ring: [803.5, 379.6], ringD: 84, d: 74, plate: [801, 429.2], plateW: 74,
                     tag: [804.6, 329.6], tagW: 82, mini: [737, 377.3] },
            top: { team: 'us', ax: 0.5, ring: [355, 430.6], ringD: 83, d: 73, plate: [357.4, 480.1], plateW: 74,
                   tag: [356.5, 383.3], tagW: 102, mini: [428.7, 432.4] },
            left: { team: 'them', ax: 0, ring: [73.8, 379.6], ringD: 84, d: 74, plate: [76.4, 428.7], plateW: 66, tag: [74.5, 330],
                    tagW: 79, mini: [144, 377.3] }
        },
        miniH: 67.6, miniNum: [0, -1, 15], miniDisc: 30,
        // 05/11 so giay giua avatar: co chu = size x duong kinh avatar; lop toi = fx/orb nhuom den rong discK x duong kinh,
        // opacity discOp; giay cuoi: so loe trang + lop toi ung do (discHot, discHotOp) roi ve trong `flash` giay
        num: { size: 0.40, discK: 0.86, discOp: 165, discHot: cc.color(128, 14, 14), discHotOp: 200, flash: 0.38,
               lift: 0.22 },
        tagH: 20.5, plateH: 18,
        // bai bot lo ra (cuoi van / khong dung o Spades): co, buoc
        reveal: { S: 0.5, step: 20, gap: 6 }
    };
    SDR.G_TABLE = G;

    /* ===================================================================== *
     * GHE
     * ===================================================================== */

    /** Kieu the duoi avatar theo chu (`_seatInfo`): PARTNER / - - / NIL / BLIND NIL / BID b WON w; nil vo = do. */
    function tagKind(s, team) {
        if (/^BLIND NIL/.test(s)) return /WON [1-9]/.test(s) ? 'red' : 'blind';
        if (/^NIL/.test(s)) return /WON [1-9]/.test(s) ? 'red' : 'nil';
        if (s === '- -' && team === 'us') return 'dash';
        return team;
    }

    /**
     * Ghe Reunion - cung giao dien voi TgKit.seat ma SpadesTable / TrickTable / TgKit dung: avatar, avKey, ax/ay/dir/me/on,
     * place, placeMe, show, setAvatar, setName, setChips, setCount, setInfo, showPts/hidePts/pts, namePlate/name,
     * chipPlate/chipIcon/chip, turn, dealer, clkBase/clkProg/clkNum. Them: setTurn(on), setLeft(n, on), relayout().
     */
    /** Duong kinh NGOAI vong dem nguoc (du): om tron vanh dong avatar (ringD) + 4 -> long vong ~ mep avatar. */
    function clkD(g) { return g.ringD + 4; }
    /**
     * Hop NHIN THAY (IMG.vis, alpha >= 128) cua anh `key` ve o ty le kx / ky, neo giua: tam lech so voi diem neo (du, y LEN)
     * + rong / cao (du). Khong co vis -> null.
     */
    function visBox(key, kx, ky) {
        var a = TonkUi.IMG[key], v = a && a.vis;
        if (!v) return null;
        return { x: ((v[0] + v[2]) / 2 - a.w / 2) * kx, y: (a.h / 2 - (v[1] + v[3]) / 2) * ky, w: (v[2] - v[0]) * kx,
                 h: (v[3] - v[1]) * ky };
    }
    /**
     * 09/11 vong 2 (anh, o Hearts: "vong quay chua ghep chuan voi avatar: phia tren de, phia duoi thua, ghep cho khop"): dat
     * sprite `sp` (anh `key`, neo giua, con cua node dat TAI tam ghe) sao cho hop nhin thay cua no TRUNG hop nhin thay `box`
     * cua khung avatar - cung tam, bon mep ngoai khit nhau (ty le ngang / doc rieng vi khung cao hon rong 1,4 %, vong 1 %).
     * Truoc: vong (clkD = ringD + 4, tam anh) lo ra ngoai khung 0,7..1,5 du LECH nhau (ghe minh tren 1,22 / duoi 0,72).
     */
    function fitVis(sp, key, box) {
        var v = TonkUi.IMG[key] && TonkUi.IMG[key].vis;
        if (!v || !box) return false;
        var kx = box.w / (v[2] - v[0]), ky = box.h / (v[3] - v[1]), me = visBox(key, kx, ky);
        sp.setScaleX(kx);
        sp.setScaleY(ky);
        sp.setPosition(box.x - me.x, box.y - me.y);
        return true;
    }
    function sdrSeat(layer, side, z) {
        var g = G.seat[side];
        var us = g.team === 'us';
        var sv = { side: side, me: side === 'me', dir: side === 'right' ? -1 : 1, on: true, g: g, z: z, team: g.team };
        sv.avKey = sv.me ? 'avatar_me' : null;
        sv.avatar = TonkUi.icon('avatar_me', g.d, g.d);
        layer.addChild(sv.avatar, z);
        sv.ring = new cc.Node();
        var frBox = null;
        if (has('sdr_tb_ring_' + g.team)) {
            var rimg = SDR.img('sdr_tb_ring_' + g.team);
            rimg.setScale(rimg.getScale() * g.ringD / TonkUi.IMG['sdr_tb_ring_' + g.team].ringV);
            sv.ring.addChild(rimg);
            // hop nhin thay cua khung (so voi tam ghe) - vong dem nguoc ghep khit vao day
            frBox = visBox('sdr_tb_ring_' + g.team, rimg.getScale(), rimg.getScale());
        }
        layer.addChild(sv.ring, z + 1);
        sv.namePlate = new cc.Node();
        layer.addChild(sv.namePlate, z + 2);
        if (has('sdr_np_' + g.team)) {
            var npi = SDR.img('sdr_np_' + g.team);
            npi.setScale(npi.getScale() * G.plH / ((TonkUi.IMG['sdr_np_' + g.team].h - 6) * PX));
            sv.namePlate.addChild(npi, 0);
        }
        sv.name = T('', G.nameSize, { color: cc.color(255, 248, 232), shadowColor: cc.color(8, 10, 24), shDY: 1.2 });
        layer.addChild(sv.name, z + 3);
        // the duoi avatar (BID x WON y): 9-slice doi theo kieu
        sv.chipPlate = new cc.Node();
        layer.addChild(sv.chipPlate, z + 2);
        sv.chipIcon = new cc.Node();
        layer.addChild(sv.chipIcon, z + 2);
        // the BID | WON: hai ngan, moi ngan [nhan nho][so to] can giua ngan
        sv.chip = new cc.Node();
        layer.addChild(sv.chip, z + 3);
        var scCell = function (x) {
            var c = new cc.Node();
            c.setPosition(x, 0);
            sv.chip.addChild(c);
            c.lb = T('', G.sc.lab, { color: cc.color(232, 221, 191), shadowColor: cc.color(6, 8, 20), shDY: 1 });
            c.num = T('', G.sc.num, { color: WHITE, shadowColor: cc.color(6, 8, 20), shDY: 1.4 });
            c.addChild(c.lb);
            c.addChild(c.num);
            c.set = function (lab, num, col, cw) {
                c.lb.setString(lab || '');
                c.lb.setVisible(!!lab);
                c.num.setString(num === undefined ? '' : ('' + num));
                c.num.setColor(col || WHITE);
                c.lb.setScale(1);
                c.num.setScale(1);
                var wl = lab ? c.lb.getContentSize().width : 0, wn = c.num.getContentSize().width;
                cw = cw || G.sc.cw;
                var gw = wl + (lab && wn ? G.sc.gap : 0) + wn, k = gw > cw ? cw / gw : 1;
                c.lb.setScale(k);
                c.num.setScale(k);
                c.lb.setPosition((-gw / 2 + wl / 2) * k, 0.4);
                c.num.setPosition((gw / 2 - wn / 2) * k, 0.6);
            };
            return c;
        };
        sv.chipL = scCell(G.sc.lx);
        sv.chipR = scCell(G.sc.rx);
        // vanh sang den luot (vong Codex nhuom TRANG - luat 17) + dong ho vong (ProgressTimer tren anh vong, doi mau)
        sv.turn = SDR.fx.additive(SDR.img('sdr_fx_ring'));
        sv.turn.setColor(COL.turn);
        sv.turn.setVisible(false);
        layer.addChild(sv.turn, z - 1);
        sv.clkProg = new cc.Node();
        sv.clkPT = [];
        // 09/11: ranh toi (duoi) + vong trang Codex trong ProgressTimer (tren), cung tam, cung duong kinh ngoai CLK_D(ringD)
        var clkKey = has('sdr_tb_clk_fill') ? 'sdr_tb_clk_fill' : 'sdr_fx_ring';
        if (has('sdr_tb_clk_track')) {
            var ctr = TonkUi.sprite('sdr_tb_clk_track');
            if (!fitVis(ctr, 'sdr_tb_clk_track', frBox)) ctr.setScale(clkD(g) / (TonkUi.IMG.sdr_tb_clk_track.w - 6));
            sv.clkProg.addChild(ctr, 0);
        }
        var rp = new cc.ProgressTimer(TonkUi.sprite(clkKey));
        rp.setType(0);
        rp.setReverseDirection(true);
        rp.setPercentage(100);
        rp.getSprite().setColor(RINGC[0]);
        if (clkKey === 'sdr_tb_clk_fill' && !fitVis(rp, 'sdr_tb_clk_fill', frBox)) rp.setScale(clkD(g) / (TonkUi.IMG.sdr_tb_clk_fill.w - 6));
        sv.clkProg.addChild(rp, 1);
        sv.clkPT.push(rp);
        sv.clkProg.setPercentage = function (p) { rp.setPercentage(p); };
        sv.clkProg.getSprite = function () { return { setColor: function () {} }; };
        sv.clkProg.setVisible(false);
        layer.addChild(sv.clkProg, z + 1);
        // dia so giay cu cua TgKit: node AN gan vao ban (anh chot 04/11: vong dem ngay tren avatar, khong dia so rieng)
        sv.clkBase = new cc.Node();
        sv.clkBase.setVisible(false);
        layer.addChild(sv.clkBase, 0);
        // 05/11 (anh, luat chung): SO GIAY con lai GIUA avatar + lop toi tron duoi so; z = vong dem (z + 1, gan SAU) - duoi
        // bang ten / the BID / dia D / nut + bong bong emoji / bong "..." (z cao hon)
        sv.clkNum = clockNum(g.d);
        sv.clkNum.setVisible(false);
        layer.addChild(sv.clkNum, z + 1);
        // dia "D" nguoi chia (anh Codex) - TrickTable bat / tat bang setVisible
        sv.dealer = new cc.Node();
        if (has('sdr_tag_dealer')) {
            var dd = SDR.img('sdr_tag_dealer');
            dd.setScale(G.dealer.d / ((TonkUi.IMG.sdr_tag_dealer.w - 6) * PX) * dd.getScale());
            sv.dealer.addChild(dd);
        }
        sv.dealer.setVisible(false);
        layer.addChild(sv.dealer, z + 4);
        // diem cuoi van (+72 / -60) - vien thuoc pill xanh la / do
        sv.pts = new cc.Node();
        sv.pts.setCascadeOpacityEnabled(true);
        layer.addChild(sv.pts, z + 6);
        // la dem so (bot): lung huong duong + dia so trang
        if (!sv.me) {
            sv.mini = new cc.Node();
            sv.mini.setCascadeOpacityEnabled(true);
            layer.addChild(sv.mini, 22);
            // 09/11: lung = khung lung DANG CHON (doi lung mac dinh PICNIC noi tren ni) + dia dem Codex; thieu dia thi anh
            // mini Codex cu (lung STRING LIGHTS ve san)
            sv.miniBack = new cc.Node();
            sv.mini.addChild(sv.miniBack, 1);
            if (has('sdr_tag_count_disc')) {
                var dsc = TonkUi.sprite('sdr_tag_count_disc');
                dsc.setScale(G.miniDisc / (TonkUi.IMG.sdr_tag_count_disc.w - 6));
                dsc.setPosition(G.miniNum[0], G.miniNum[1]);
                sv.mini.addChild(dsc, 2);
            }
            sv.miniW = 72 * G.miniH / 101;
            sv.miniNum = T('', G.miniNum[2], { color: WHITE, shadowColor: cc.color(0, 0, 0) });
            sv.miniNum.setPosition(G.miniNum[0], G.miniNum[1]);
            sv.mini.addChild(sv.miniNum, 3);
            sv.mini.setVisible(false);
            sv.miniS = G.miniH / CardSprite.H;
        }
        sv.bubble = null;

        // 09/12 iOS ngang: ghe trai (ax 0) / phai (ax 1) lui vao trong le an toan S (SpadesReunion.safeX, Android = 0)
        var X = function (x) { var S = SDR.safeX(); return x + ((layer.W || cc.winSize.width) - 889 - 2 * S) * g.ax + S; };
        var kind = null;
        var setTagKind = function (k) {
            if (k === kind) return;
            kind = k;
            sv.chipPlate.removeAllChildren(true);
            sv.chipIcon.removeAllChildren(true);
            var pk = 'sdr_sc_' + ((k === 'dash' || k === 'them') ? 'us' : k);
            if (has(pk)) {
                var pl = SDR.img(pk);
                pl.setScale(pl.getScale() * G.sc.h / ((TonkUi.IMG[pk].h - 6) * PX));
                sv.chipPlate.addChild(pl, 0);
            }
            sv.relayoutTag();
        };
        sv.relayoutTag = function () {
            // 06/11 lan 3: the nam GIUA duoi vong avatar, cach day vong G.sc.dy - minh va dong doi cung mot cach dat
            var tx = X(g.ring[0]), ty = g.ring[1] - g.ringD / 2 - G.sc.dy;
            sv.chipPlate.setPosition(tx, ty);
            sv.chip.setPosition(tx, ty);
        };
        sv.relayout = function () {
            sv.ax = X(g.ring[0]); sv.ay = g.ring[1];
            sv.avatar.setPosition(sv.ax, sv.ay);
            sv.ring.setPosition(sv.ax, sv.ay);
            sv.turn.setPosition(sv.ax, sv.ay);
            // anh vong Codex (264 px): duong sang o ~0,88 ban kinh. Vanh den luot om NGOAI vong avatar; dong ho trung vong.
            var ro = g.ringD;
            sv.turn.setScale(ro * 1.08 / 0.88 / (TonkUi.IMG.sdr_fx_ring.w * PX) * PX);
            sv.clkProg.setPosition(sv.ax, sv.ay);
            // 09/11: vong Codex moi tu dat co (clkD) - node cha giu ty le 1; anh quang cu (khong co anh moi) van theo ro
            sv.clkProg.setScale(has('sdr_tb_clk_fill') ? 1 : ro * 1.02 / 0.88 / TonkUi.IMG.sdr_fx_ring.w);
            sv.clkProg._sdrS = sv.clkProg.getScale();
            sv.clkNum.setPosition(sv.ax, sv.ay);
            // bang ten cao 24 (truoc 18): giu MEP DUOI cu (cach vong avatar nhu cu) -> tam +3; chu giua mat men
            sv.namePlate.setPosition(X(g.ring[0]), g.plate[1] + 3);
            sv.name.setPosition(X(g.ring[0]), g.plate[1] + 3);
            sv.relayoutTag();
            // diem cuoi van canh avatar (mockup sp_set_f: YOU +83/-4, MALIK +62/-20, GLORIA +133/-9 qua la dem, JASMINE -60/-20)
            var po = G.ptsOff[side] || [g.d / 2 + 26, -g.d / 2 + 8];
            sv.pts.setPosition(sv.ax + po[0], sv.ay + po[1]);
            var da = G.dealer.at[side];
            sv.dealer.setPosition(sv.ax + da[0], sv.ay + da[1]);
            if (!sv.me) {
                sv.mx = X(g.mini[0]); sv.my = g.mini[1];
                sv.mini.setPosition(sv.mx, sv.my);
            }
        };
        // 06/11 (anh: "slot nay cua doi thu dang de trong, nen bo di"): ghe doi thu KHONG co the BID / WON (truoc day chu
        // xanh than tat bong lay nham getChildren()[0] = chinh nhan -> an mat chu, the vang trong tron)
        if (us) setTagKind('dash');
        sv.relayout();
        var parts = [sv.avatar, sv.ring, sv.namePlate, sv.name];
        if (us) parts.push(sv.chipPlate, sv.chip);
        else { sv.chipPlate.setVisible(false); sv.chip.setVisible(false); }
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
        // ten tren bang ten: trang tren bang xanh, xanh than tren bang vang (luat 17 - mau doi)
        sv.setName = function (s) {
            sv.name.setString(s);
            sv.name.setScale(1);
            SDR.fit(sv.name, G.plW);
        };
        sv.setChips = function (s) {
            s = '' + s;
            if (!us) return;
            setTagKind(tagKind(s, g.team));
            // chuoi tu _seatInfo: 'BID b  WON w' | 'NIL  WON w' | 'BLIND NIL  WON w' | '- -' | 'PARTNER' (dong doi chua cuoc)
            var mw = /WON (\d+)/.exec(s), w = mw ? +mw[1] : null, mb = /^BID (\d+)/.exec(s), b = mb ? +mb[1] : null;
            // du so (WON >= BID) = xanh "made" (luat 17); NIL / BLIND NIL ma an >= 1 la the do (kieu red) nen so giu trang
            var made = (b !== null && w !== null && w >= b);
            // the BLIND NIL co huy hieu mat na o mu trai: ngan trai lui phai + hep lai cho chu khong de huy hieu
            sv.chipL.setPositionX(G.sc.lx + (/^BLIND NIL/.test(s) ? G.sc.blindDX : 0));
            if (/^BLIND NIL/.test(s)) sv.chipL.set('', 'BLIND NIL', null, G.sc.cw - 2 * G.sc.blindDX);
            else if (/^NIL/.test(s)) sv.chipL.set('', 'NIL');
            else sv.chipL.set('BID', b === null ? '-' : b);
            sv.chipR.set('WON', w === null ? '-' : w, made ? COL.made : WHITE);
        };
        sv.setCount = function () {};
        sv.setInfo = function (s) { sv.setChips(s); };
        /** Diem cuoi van canh avatar: pill xanh la (+) / do (-) / tim (+ nil), nay vao. */
        sv.showPts = function (v) {
            sv.pts.removeAllChildren(true);
            var str = '' + v, n = parseInt(str, 10);
            var key = (n < 0) ? 'sdr_tag_pt_red' : 'sdr_tag_pt_green';
            var t = T(str, 20, { color: WHITE, shadowColor: cc.color(0, 30, 10) });
            var w = Math.max(58, t.getContentSize().width + 26);
            if (has(key)) sv.pts.addChild(SDR.slice9k(key, w, 30), 0);
            t.setPosition(0, 0.5);
            sv.pts.addChild(t, 1);
            sv.pts.setVisible(true);
            sv.pts.stopAllActions();
            sv.pts.setScale(0.2);
            sv.pts.setOpacity(255);
            sv.pts.runAction(cc.sequence(cc.scaleTo(0.16, 1.15).easing(cc.easeSineOut()), cc.scaleTo(0.1, 1)));
            // mockup sp_set_f: vanh avatar sang XANH LA (doi duoc diem) / DO (doi mat diem) suot luc hien diem
            sv.turn.stopAllActions();
            sv.turn.setColor(n < 0 ? COL.set : COL.made);
            sv.turn.setOpacity(255);
            sv.turn.setVisible(sv.on !== false);
            sv.turn.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.5, 150), cc.fadeTo(0.5, 255))));
        };
        sv.hidePts = function () {
            sv.pts.removeAllChildren(true);
            sv.pts.setVisible(false);
            sv.avatar.setColor(WHITE);
            // tra vanh ve trang den-luot (an neu khong toi luot)
            sv.turn.stopAllActions();
            sv.turn.setColor(COL.turn);
            sv.turn.setOpacity(255);
            sv.turn.setVisible(false);
            if (sv._turnOn) { sv._turnOn = false; sv.setTurn(true); }
        };
        /**
         * Den luot. 09/11 (anh: "nhin ro mau trang nham nho ben duoi"): vanh TRANG den luot KHONG hien nua - vong dem
         * nguoc (ranh + vong mau) da la dau hieu den luot, vanh trang nam duoi lo ra o phan vong da chay het.
         */
        sv.setTurn = function (on) {
            on = !!on && sv.on !== false;
            if (on === !!sv._turnOn) return;
            sv._turnOn = on;
            sv.turn.stopAllActions();
            sv.turn.setVisible(on && !has('sdr_tb_clk_fill'));
            if (!on) return;
            sv.turn.setColor(COL.turn);
            // 06/11 (anh: "sau do avatar va khung dung im, vong tron thoi gian quay"): vanh den luot SANG DUNG, khong tho -
            // chuyen dong duy nhat la cu focus luc vao luot (_sdrFocus) + vong dem chay
            sv.turn.setOpacity(255);
        };
        /** So la con lai tren la dem so (bot). */
        sv.setLeft = function (n, on) {
            if (!sv.mini) return;
            sv.mini.setVisible(!!on && n > 0);
            sv.miniNum.setString('' + n);
        };
        return sv;
    }
    SDR.seat = sdrSeat;

    /* ===================================================================== *
     * BANG HAM GHI DE SpadesTable
     * ===================================================================== */
    var M = SDR.table = SDR.table || {};

    /** x tren man 889 -> x that theo neo ngang `ax`. */
    /** 09/12 iOS ngang: nhom neo trai / phai lui vao trong le an toan S hai ben (SpadesReunion.safeX; S = 0 y nhu cu). */
    M._sdrX = function (x, ax) {
        var S = SDR.safeX(), k = (ax === undefined ? 0.5 : ax);
        return x + (this.W - 889 - 2 * S) * k + S;
    };

    /** Nut MENU vuong xanh goc tren trai (mockup), khong lot bang. */
    M._tgSkin = function () {
        var self = this;
        if (this._hudBg) this._hudBg.setVisible(false);
        if (this._btnExit) this._btnExit.setVisible(false);
        if (this._coinTag) this._coinTag.setVisible(false);
        if (this._lbTitle) this._lbTitle.setVisible(false);
        this.W = this.W || cc.winSize.width;
        var a = TonkUi.IMG.sdr_tb_menu;
        this._tgClose = TonkUi.iconButton(this, has('sdr_tb_menu') ? 'sdr_tb_menu' : 'menu', G.menuW,
                                          function () { snd('click'); self._tgMenu(); }, CardTable.Z_HUD);
        this._tgClose.setPosition(this._sdrX(G.menu[0], 0), G.menu[1]);
    };

    /** Nen 5 ban Reunion (SpadesReunion.tableBg: man rong chi gian dai giua). */
    M._buildFelt = function () {
        TonkUi.preload();
        this._tgBg = SDR.tableBg(this.W || cc.winSize.width, this.H || cc.winSize.height);
        this.addChild(this._tgBg, 0);
    };

    /** Tem bich dap chim theo ni dang chon (id CardSkins.FELTS -> anh ni Reunion). */
    var EMBLEM = { green: 'sdr_tb_emblem_bluffs', garden: 'sdr_tb_emblem_blues', carpet: 'sdr_tb_emblem_homecoming',
                   ocean: 'sdr_tb_emblem_velvet' };
    function emblemKey() {
        var sk = (typeof CardSkins !== 'undefined' && CardSkins.feltSkin) ? CardSkins.feltSkin() : null;
        var k = sk && EMBLEM[sk.id];
        return (k && has(k)) ? k : 'sdr_tb_emblem';
    }

    /** Doi tem bich theo ni (giu cho, z, an / hien, mau nong). */
    M._sdrEmblemSkin = function () {
        var old = this._emblem, k = emblemKey();
        if (!old || old._sdrKey === k || !has(k)) return;
        var em = SDR.img(k);
        em._sdrKey = k;
        em.setPosition(old.getPosition());
        em.setVisible(old.isVisible());
        if (old.getColor) em.setColor(old.getColor());
        this.addChild(em, old.getLocalZOrder());
        if (attached(old)) old.removeFromParent(true);
        this._emblem = em;
    };

    M._refreshSkin = function () {
        if (attached(this._tgBg)) this._tgBg.removeFromParent(true);
        this._tgBg = SDR.tableBg(this.W, this.H);
        this.addChild(this._tgBg, 0);
        this._sdrEmblemSkin();
        var ch = this.getChildren(), i;
        for (i = 0; i < ch.length; i++) {
            if (ch[i] && ch[i]._applyFrame && ch[i].cardId !== undefined && !ch[i].faceUp) ch[i]._applyFrame();
        }
        if (this._seat) for (i = 1; i < this._seat.length; i++) this._sdrMiniBack(this._seat[i]);
    };

    /** La dem so cua bot dung LUNG DANG CHON (09/11: khung atlas sdr_back_* qua CardSkins.backImgFrame) + dia dem. */
    M._sdrMiniBack = function (sv) {
        if (!sv || !sv.miniBack) return;
        sv.miniBack.removeAllChildren(true);
        var f = (typeof CardSkins !== 'undefined' && CardSkins.backImgFrame) ? CardSkins.backImgFrame() : null, sp = null;
        if (f && cc.spriteFrameCache.getSpriteFrame(SDR.backFrameName ? SDR.backFrameName(CardSkins.back().id) : '')) {
            sp = new cc.Sprite(f);
            sp.setScale(G.miniH / sp.getContentSize().height);
        } else if (has('sdr_tag_mini')) {
            sp = SDR.img('sdr_tag_mini');
            sp.setScale(sp.getScale() * G.miniH / ((TonkUi.IMG.sdr_tag_mini.h - 6) * PX));
        }
        if (sp) sv.miniBack.addChild(sp);
    };

    /**
     * Vi goc tren phai: chu "YOUR WALLET:" + pill co dong xu, so xanh than ben phai dong xu. Giu ten bien cu
     * (_coinPlate / _coinLb / _coinXY / _coinBump) - xu bay va refreshCoins dung chung.
     */
    M._tgCoinTopRight = function () {
        var x = this._sdrX(G.wallet[0], 1), y = G.wallet[1];
        if (!this._coinLb) {
            var box = new cc.Node();
            this.addChild(box, 6);
            this._coinBox = box;
            this._coinPlate = has('sdr_tb_wallet') ? SDR.slice9('sdr_tb_wallet', G.walletW + 2 * SDR.PADU, G.walletH + 2 * SDR.PADU) : new cc.Node();
            box.addChild(this._coinPlate, 0);
            this._coinIcon = new cc.Node();
            this._coinIcon.setPosition(G.walletCoin[0], G.walletCoin[1]);
            box.addChild(this._coinIcon, 1);
            var lb = T('', G.walletNum[2], { color: cc.color(255, 214, 46), shadowColor: cc.color(0, 0, 0) });
            lb.setPosition(G.walletNum[0], G.walletNum[1]);
            box.addChild(lb, 1);
            var set0 = lb.setString;
            lb.setString = function (v) { set0.call(lb, SDR.commas(v)); };
            this._coinLb = lb;
            // 06/11 (anh: "Your wallet: thi de vao slot coin ben canh"): nhan CAN PHAI, dung truoc o xu 7 du
            this._walletLb = T('YOUR WALLET:', G.walletLb[2], { color: WHITE, shadowColor: SH, ax: 1 });
            SDR.fit(this._walletLb, 128);
            this.addChild(this._walletLb, 6);
        }
        this._coinBox.setPosition(x, y);
        this._walletLb.setPosition(x - G.walletW / 2 - 7, G.walletLb[1]);
        if (!this._walletBusy) this._coinLb.setString('' + CardProfile.coins());
        this._coinXY = { x: x + G.walletCoin[0], y: y + G.walletCoin[1] };
        this._coinBump = this._coinBox;
    };

    /** Vi dang dem len (_sdrWalletUp) thi refreshCoins khong nhay so. */
    M.refreshCoins = function () {
        if (this._walletBusy) return;
        TgKit.table.refreshCoins.call(this);
    };

    /** So vi DEM tu `from` toi `to`, nay pop o cuoi (luat 20). Dem xong dat lai dung so CardProfile. */
    M._sdrWalletUp = function (from, to) {
        var self = this, lb = this._coinLb;
        if (!lb || !attached(lb)) return;
        this._walletBusy = (this._walletBusy | 0) + 1;
        lb.stopAllActions();
        lb.setScale(1);
        SDR.countUp(lb, from, to, 0.6, function (v) { return v; }, 0);
        lb.runAction(cc.sequence(cc.delayTime(0.85), cc.callFunc(function () {
            self._walletBusy = Math.max(0, (self._walletBusy | 0) - 1);
            if (!self._walletBusy) TgKit.table.refreshCoins.call(self);
        })));
    };

    /** Giu so vi dung yen (on) tu luc cong / tru xu toi luc xu bay toi; tu tha sau 6 s. */
    M._sdrHoldWallet = function (on) {
        var self = this;
        if (on) {
            if (this._wHold) return;
            this._wHold = true;
            this._walletBusy = (this._walletBusy | 0) + 1;
            this.scheduleOnce(function () { self._sdrHoldWallet(false); }, 6);
        } else if (this._wHold) {
            this._wHold = false;
            this._walletBusy = Math.max(0, (this._walletBusy | 0) - 1);
            if (!this._walletBusy) TgKit.table.refreshCoins.call(this);
        }
    };

    /** Xu bay Reunion (luat 20): dong xu 46 diem bung ra, xoay lat, bay cong ve dong xu cua vi. */
    M._flyCoins = function (fromX, fromY, count, onLand) {
        var self = this;
        SDR.flyCoins(this, fromX, fromY, count, this._coinXY || { x: this.W - 60, y: this.H - 30 }, onLand,
                     function () { SDR.bump(self._coinBump || self._coinPlate); });
    };

    /** Cua hang / luat Reunion (SpadesReunionShop.js / SpadesReunionLobby.js) - chua co thi ban chung. */
    M._tgStore = function () {
        var self = this;
        if (SDR.openShop) {
            return SDR.openShop(this, {
                onChange: function () { self.refreshCoins(); self._refreshSkin(); },
                onClose: function () { self.refreshCoins(); }
            });
        }
        return TgKit.table._tgStore.call(this);
    };
    /* == CHEAT trong ban: het van / VICTORY / DEFEAT (chi ban test - TgKit.cheatOn) ================================= */

    /**
     * 09/11 vong 6 (anh: "Them cheat het van, victory/defeat trong gui cheat in game"): bang CHEAT chung (TgKit._tgCheat: sua
     * xu + xep bai van sau - GIU NGUYEN BYTE, file chung) them hang nut o khoang trong giua luoi 52 la va CLEAR / CLOSE:
     * END HAND: WIN / END HAND: LOSE / VICTORY / DEFEAT. Di duong THAT (xem _sdrCheatEnd): xu ket van, khoanh khac, bang ket,
     * nhiem vu 'hand' (_tgNextHand), ket tran (_matchEnd: thong ke, thuong, noteResult) deu chay nhu van that.
     */
    var CHEAT = { dy: 108, x0: 24, w: 134, h: 40, gap: 10, size: 14 };
    var CHEAT_BTNS = [['END HAND: WIN', 'green', 'win'], ['END HAND: LOSE', 'purple', 'lose'],
                      ['VICTORY', 'yellow', 'victory'], ['DEFEAT', 'blue', 'defeat']];
    M._tgCheat = function () {
        var self = this, node = TgKit.table._tgCheat.call(this);
        if (!node) return node;
        // khung bang chung: giua man, rong min(W - 16, 860), cao min(H - 12, 480) (TgKit._tgCheat / TonkUi.panel)
        var pw = Math.min(this.W - 16, 860), ph = Math.min(this.H - 12, 480);
        var px = (this.W - pw) / 2, py = (this.H - ph) / 2, btns = {}, used = false;
        for (var i = 0; i < CHEAT_BTNS.length; i++) {
            (function (r, k) {
                var go = function () {
                    if (used) return;
                    used = true;
                    if (alive(node) && node.getParent()) node.removeFromParent(true);
                    self._sdrCheatEnd(r[2]);
                };
                var b = TgKit.button(self, r[0], CHEAT.w, CHEAT.h, go, node, { skin: r[1], size: CHEAT.size });
                b.setPosition(px + CHEAT.x0 + CHEAT.w / 2 + k * (CHEAT.w + CHEAT.gap), py + CHEAT.dy);
                b._sdrHit = go;
                btns[r[0]] = b;
            })(CHEAT_BTNS[i], i);
        }
        node._sdrCheatBtns = btns;
        return node;
    };

    /**
     * Ket van NGAY theo kich ban `kind`: 'win' / 'lose' (doi minh thang / thua van nay), 'victory' / 'defeat' (van nay cham moc,
     * doi minh / doi kia thang TRAN -> bang ket "RESULTS" -> popup VICTORY / DEFEAT that).
     *   1. dang tim nguoi / START! / HAND n / chia bai: CHO chia xong (ban song) roi moi lam - khong cat ngang hoat canh chia
     *      (TgKit lat la that trong callFunc: go la giua chung = goi setVisible len node da xoa, loi cu TgKit.js:4041);
     *   2. go moi nhip dang hen tren ban (bot nghi / la bay / gom vong / cuoc...) - unscheduleAllCallbacks + bat lai update
     *      (dong ho, chot canh) - de no khong chay tiep tren van da cham; dong bang YOUR BID / hop BLIND NIL (khong goi cb);
     *   3. cuoc not bang bot that (ghe 0: HINT) qua state.placeBid;
     *   4. chia so vong CON LAI cho 4 ghe theo kich ban - thu tung cach chia tren BAN SAO state (serialize / restore) bang
     *      scoreHand THAT, chon cach doi duoc chon hon diem nhieu nhat (it bag nhat); VICTORY / DEFEAT: dat diem truoc van de
     *      chinh van nay dua doi thang cham moc (>= state.target, hon doi kia >= 10, doi thua tren day -200);
     *   5. state.scoreHand() THAT (bag, phat bag, NIL, ket tran) roi _handEnd THAT (xu, khoanh khac, bang ket).
     */
    M._sdrCheatEnd = function (kind) {
        var self = this, st = this.state, s;
        if (!st || !attached(this)) return;
        if (this._resultOpen || (st.phase !== 'BID' && st.phase !== 'PLAY')) { this._toast('HAND IS ALREADY OVER'); return; }
        if (this._dealing || this._handLive === false) {
            var first = !this._sdrCheatQ;
            this._sdrCheatQ = kind;
            if (!first) return;
            this._toast('AFTER THE DEAL...');
            var wait = function () {
                if (!attached(self) || !self._sdrCheatQ) return;
                // moi lan hen mot ham MOI (scheduleOnce lay ham lam khoa)
                if (self._dealing || self._handLive === false) { self.scheduleOnce(function () { wait(); }, 0.2); return; }
                var k = self._sdrCheatQ;
                self._sdrCheatQ = null;
                self._sdrCheatEnd(k);
            };
            this.scheduleOnce(function () { wait(); }, 0.2);
            return;
        }
        this._sdrCheatQ = null;
        this.unscheduleAllCallbacks();
        this.scheduleUpdate();
        if (this._wHold) this._sdrHoldWallet(false);
        this._tgJustStarted = false;
        if (this._sdrBidUi && !this._sdrBidUi.isDone()) this._sdrBidUi.drop();
        var ch = this.getChildren().slice();
        for (s = 0; s < ch.length; s++) {
            if (ch[s].getLocalZOrder() >= CardTable.Z_POPUP && typeof ch[s].closePopup === 'function') ch[s].closePopup();
        }
        this.hideHand = false;
        for (var g = 0; st.phase === 'BID' && g < 8; g++) {
            s = st.turn;
            var r = (s === 0) ? (this.blindWanted ? { bid: 0, blind: true } : { bid: this.hintBot.bid(st).bid | 0, blind: false })
                              : this.bots[s].bid(st);
            if (!st.placeBid(s, r.bid, r.blind)) st.placeBid(s, r.bid, false);
        }
        this.blindWanted = false;
        if (st.phase !== 'PLAY') { this._toast('CHEAT: BIDS FAILED'); return; }
        var fav = (kind === 'win' || kind === 'victory') ? 0 : 1, best = this._sdrCheatAlloc(fav);
        if (!best) { this._toast('CHEAT: NO RESULT'); return; }
        if (kind === 'victory' || kind === 'defeat') {
            var los = 1 - fav, d = best.d;
            var fw = Math.max(st.target, st.teamScore[fav] + d[fav]);
            var fl = Math.max(SpadesState.LOSE_FLOOR + 10, Math.min(st.teamScore[los] + d[los], fw - 10));
            st.teamScore[fav] = fw - d[fav];
            st.teamScore[los] = fl - d[los];
        }
        st.tricksWon = best.tw.slice();
        st.hands = [[], [], [], []];
        st.trick = [];
        st.trickNo = SpadesState.NUM_TRICKS;
        st.scoreHand();
        this._clearSprites();
        this._wonShown = st.tricksWon.slice();
        this._handEnd();
    };

    /**
     * Cach chia so vong con lai (13 - da an) cho 4 ghe de doi `fav` hon diem nhieu nhat: thu tren BAN SAO state bang scoreHand
     * that. Trong doi: khong ai Nil -> chia deu; co Nil -> thu Nil 0 vong / Nil 1 vong. Diem chon = (delta fav - delta kia)
     * - 2 x bag doi fav (it bag: khong day doi minh toi phat 10 bag). Tra { tw: tricksWon, d: delta } hoac null.
     */
    M._sdrCheatAlloc = function (fav) {
        var st = this.state, base = st.serialize(), won = st.tricksWon, left = SpadesState.NUM_TRICKS, best = null, k, i, j;
        for (k = 0; k < 4; k++) left -= won[k];
        if (left < 0) return null;
        var splits = function (t, n) {
            var a = t, b = t + 2, na = st.bids[a] === 0, nb = st.bids[b] === 0, out = [];
            if (!na && !nb) { out.push([Math.ceil(n / 2), Math.floor(n / 2)]); return out; }
            if (na && !nb) { out.push([0, n]); if (n > 0) out.push([1, n - 1]); return out; }
            if (!na && nb) { out.push([n, 0]); if (n > 0) out.push([n - 1, 1]); return out; }
            out.push([0, n]);
            out.push([n, 0]);
            if (n > 1) out.push([1, n - 1]);
            return out;
        };
        for (k = 0; k <= left; k++) {
            var s0 = splits(0, k), s1 = splits(1, left - k);
            for (i = 0; i < s0.length; i++) {
                for (j = 0; j < s1.length; j++) {
                    var tw = [won[0] + s0[i][0], won[1] + s1[j][0], won[2] + s0[i][1], won[3] + s1[j][1]];
                    // KHONG goi constructor (no chia bai -> an mat kich ban xep bai CardRng.deck cua van sau): rong + restore
                    var c = Object.create(SpadesState.prototype);
                    if (!c.restore(base)) return null;
                    c.tricksWon = tw;
                    c.scoreHand();
                    var det = c.lastHand, rows = det.rows[fav], bags = 0, q;
                    for (q = 0; q < rows.length; q++) if (rows[q].k === 'bag') bags += rows[q].v;
                    var v = det.delta[fav] - det.delta[1 - fav] - 2 * bags;
                    if (!best || v > best.v) best = { v: v, tw: tw, d: det.delta.slice() };
                }
            }
        }
        return best;
    };

    M._tgRules = function () {
        if (SDR.openRules) return SDR.openRules(this);
        return TgKit.table._tgRules.call(this);
    };

    /**
     * MENU tha (mockup sp_menu): bang vai trang khung xanh 4 dong (tui / loa / sach / cong do) ngay duoi nut MENU -
     * SHOP / SOUND (cong tac) / GAME RULES / LEAVE GAME (do). Cham dong SOUND bat / tat ca nhac lan tieng, bang VAN MO.
     * Cham ngoai bang = dong. Ban test (TgKit.cheatOn) them nut CHEAT duoi bang.
     */
    // do tren mockup sp_menu (cut/man_hud.json): bang 275,5 x 259,3 tam (146,4; 333,9); chu dong le trai x 92,6;
    // cong tac BAT ve san tam (230,3; 351,6) rong 66 - TAT = anh xam (rong 62,5) phong len de kin
    var MENU = { panel: [146.4, 333.9], btn: [33.3, 469.3], rowsY: [402.2, 351.6, 300, 248.4], lbX: 101,
                 x0: 10, x1: 284, rowH: 50, size: 24, dim: 110, sw: [230.3, 351.6], swK: 66 / 62.5 };
    M._tgMenu = function () {
        var self = this, ox = this._sdrX(0, 0);
        var root = new cc.Node();
        this.addChild(root, CardTable.Z_POPUP);
        var dim = new cc.LayerColor(cc.color(0, 0, 0, 255), this.W, this.H);
        dim.setOpacity(0);
        dim.runAction(cc.fadeTo(0.12, MENU.dim));
        root.addChild(dim, 0);
        if (has('sdr_tb_menu')) {
            var mb = SDR.put(root, 'sdr_tb_menu', MENU.btn[0] + ox, MENU.btn[1], 1);
            if (mb) mb.setScale(mb.getScale() * G.menuW / ((TonkUi.IMG.sdr_tb_menu.w - 6) * PX));
        }
        var a = TonkUi.IMG.sdr_ui_menu, ph = (a.h - 6) * PX;
        var top = MENU.panel[1] + ph / 2;
        var box = new cc.Node();
        box.setPosition(MENU.panel[0] + ox, top);
        root.addChild(box, 2);
        if (has('sdr_ui_menu')) SDR.put(box, 'sdr_ui_menu', 0, -ph / 2, 0);
        var hasSnd = (typeof CardSnd !== 'undefined');
        var sw = null;
        var rows = [
            { label: 'SHOP', ic: 'shop', cb: function () { self._tgStore(); } },
            { label: 'SOUND', ic: 'sound', stay: true, sound: true, cb: function () {
                if (!hasSnd) return;
                var on = !(CardSnd.isOn('sfx') || CardSnd.isOn('music'));
                CardSnd.setOn('sfx', on);
                CardSnd.setOn('music', on);
                if (on) { CardSnd.play('click'); SDR.music('table'); }
                if (sw) { sw.on.setVisible(on); sw.off.setVisible(!on); }
            } },
            { label: 'GAME RULES', ic: 'rules', cb: function () { self._tgRules(); } },
            { label: 'LEAVE GAME', ic: 'leave', color: SDR.RED, cb: function () { CardTable.prototype.askLeave.call(self); } }
        ];
        var rects = [], i;
        for (i = 0; i < rows.length; i++) {
            var ry = MENU.rowsY[i] - top;
            var lb = T(rows[i].label, MENU.size, { color: rows[i].color || NAVY, shadow: false, ax: 0 });
            // 06/11: chu bat dau SAU icon (LEAVE GAME de len cong), khong vuot cong tac / mep bang
            SDR.fit(lb, (rows[i].sound ? MENU.sw[0] - 34 : MENU.x1 - 12) - MENU.lbX);
            lb.setPosition(MENU.lbX - MENU.panel[0], ry);
            box.addChild(lb, 2);
            if (rows[i].sound) {
                var son = hasSnd && (CardSnd.isOn('sfx') || CardSnd.isOn('music'));
                sw = { on: new cc.Node(), off: has('sdr_ui_sw_off') ? SDR.img('sdr_ui_sw_off') : new cc.Node() };
                if (has('sdr_ui_sw_off')) sw.off.setScale(sw.off.getScale() * MENU.swK);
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
            var ch = SDR.button(root, 'sky', 'CHEAT', 120, function () { root.removeFromParent(true); self._tgCheat(); },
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
        return root;
    };

    /**
     * Hop hoi (LEAVE MATCH? / BLIND NIL? / TRY AN EASIER TABLE? va moi confirmBox khac): popup Reunion
     * (SpadesReunion.askBox, mockup sp_confirm / sp_blindq_f / sp_easier). LEAVE = cong vuon + dong canh bao do.
     * BLIND NIL? = tam TIM + mat na ngu, nut CONFIRM tim (luat 17: NIL = tim), chu hai dong (dong 2: +200 xanh / -200 do).
     */
    var EASY = { w: 463, h: 236, dy: -7.2, titleDY: 8.5, artY: 40, subY: -22.6, subSize: 23, btnY: -66, btnX: 100,
                 btnW: 173, btnSize: 28 };
    // 09/11 vong 3 (anh: "Popup Blind nil: day text cao hon, cac btn cao hon de do trong phia tren va de vao mep duoi"):
    // mat kem tu +67 (duoi tam tieu de) toi -86,7; nut cao 66 (ca vien) -> nut -44 (cach mep duoi ~10), chu 42 / 13
    var BLIND = { w: 470, h: 214, dy: -14, titleDY: 8.5, btnY: -44, btnX: 100, btnW: 186, btnSize: 28, l1Y: 42, rowY: 13 };
    M.confirmBox = function (title, sub, onYes, onNo) {
        var leave = /^LEAVE/.test(title || '');
        var easier = /EASIER/.test(title || '');
        var blind = /BLIND NIL/.test(title || '');
        if (blind) return this._sdrBlindAsk(title, sub, onYes, onNo);
        var art = leave ? 'sdr_ui_gate' : (easier && has('sdr_ui_gauge') ? 'sdr_ui_gauge' : null);
        var E = easier ? EASY : null;
        var p = SDR.askBox(this, {
            title: title,
            warn: leave ? sub : null,
            art: art,
            yes: 'CONFIRM', no: 'CANCEL',
            onYes: onYes, onNo: onNo,
            w: E ? E.w : undefined, h: E ? E.h : undefined, dy: E ? E.dy : undefined, g: E || undefined
        });
        if (!leave && sub) {
            var s = T(sub, E ? E.subSize : 22, { bold: true, color: NAVY, shadow: false });
            s.setPosition(0, E ? E.subY : (art ? SDR.ASK.subY - 4 : 8));
            SDR.fit(s, (E ? E.w : SDR.ASK.w) - 40);
            p.box.addChild(s, 3);
        }
        return p.node;
    };

    /** BLIND NIL? (mockup sp_blindq_f): popup Reunion, tam tieu de tim + mat na, nut tim. */
    M._sdrBlindAsk = function (title, sub, onYes, onNo) {
        var B = BLIND, bonus = SpadesState.BLIND_BONUS;
        var nilT = has('sdr_ui_plaque_nil');
        var p = SDR.askBox(this, { title: nilT ? null : title, art: null, yes: 'CONFIRM', no: 'CANCEL', onYes: onYes, onNo: onNo,
                                   w: B.w, h: B.h, dy: B.dy, g: B, yesKind: has('sdr_ui_btn_purple') ? 'purple' : 'blue' });
        if (nilT) {
            var tt = SDR.title(p.box, title, 0, B.h / 2 - B.titleDY, { key: 'sdr_ui_plaque_nil', size: 33 });
            // 06/11: chu de len mat na ngu ben trai -> lui phai
            tt.lb.setPositionX(28);
        }
        var l1 = T('Bid 0 tricks without looking', 23, { bold: true, color: NAVY, shadow: false });
        l1.setPosition(0, B.l1Y);
        p.box.addChild(l1, 3);
        var row = new cc.Node();
        p.box.addChild(row, 3);
        // khoang trang dau / cuoi doan bi cat khi do co chu -> chen khe SP giua cac doan
        var parts = [['+' + bonus, COL.nil], ['if you take none,', NAVY], ['-' + bonus, SDR.RED], ['if you do', NAVY]];
        var x = 0, SP = 6, i;
        for (i = 0; i < parts.length; i++) {
            var t = T(parts[i][0], 23, { color: parts[i][1], shadow: false, ax: 0 });
            t.setPosition(x, 0);
            row.addChild(t);
            x += t.getContentSize().width + (i < parts.length - 1 ? SP : 0);
        }
        row.setPosition(-x / 2, B.rowY);
        if (x > B.w - 40) { row.setScale((B.w - 40) / x); row.setPosition(-x / 2 * row.getScale(), B.rowY); }
        return p.node;
    };

    /**
     * Thong bao = BANG XANH THAN bo tron (mockup sp_lead "SPADES NOT BROKEN YET"): tren huy hieu giua ban, chu trang.
     * Bang dang mo popup thi len tren cung, sat mep tren.
     */
    M._toast = function (msg, col) {
        if (attached(this._toastNode)) this._toastNode.removeFromParent(true);
        this._toastNode = null;
        var t = new cc.Node();
        t.setCascadeOpacityEnabled(true);
        var lb = T(msg, G.toast[2], { color: col || WHITE, shadowColor: cc.color(0, 0, 0) });
        SDR.fit(lb, (this.W || 889) - 80);
        var tw = lb.getContentSize().width * lb.getScaleX();
        var bg = has('sdr_tb_toast') ? SDR.slice9('sdr_tb_toast', tw + 44, G.toastH) : new cc.Node();
        t.addChild(bg, 0);
        lb.setPosition(0, 1);
        t.addChild(lb, 1);
        var top = this._tgPopupOpen();
        t._tgToast = true;
        t.setPosition(top ? this.W / 2 : this._sdrX(G.toast[0]), top ? this.H - 76 : (this._resultOpen ? G.toastEndY : G.toast[1]));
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
     * Ban dung lan dau: ghe Reunion, huy hieu giua, nut, SORT, PEEK. Thay TrickTable._build (giu ten bien de cac ham
     * luat dung chung: _seat, _btns, _btnSort, _lb, _dnHot).
     */
    M._build = function () {
        var self = this, i;
        this.W = cc.winSize.width; this.H = cc.winSize.height;
        this._dnHot = new cc.DrawNode();
        this.addChild(this._dnHot, 3);
        // ba nhan cu TrickTable (an) - Spades._syncInfo / cac cho khac con tro toi
        this._lb = { hand: new cc.Node(), a: new cc.Node(), b: new cc.Node() };
        for (var k in this._lb) { this._lb[k].setVisible(false); this._lb[k].setString = function () {}; this.addChild(this._lb[k]); }

        // huy hieu bich vong nguyet que giua ban (mo) + dong huong dan
        var ek = emblemKey();
        this._emblem = has(ek) ? SDR.img(ek) : new cc.Node();
        this._emblem._sdrKey = ek;
        this.addChild(this._emblem, 4);
        this._sdrSlotsBuild();
        this._lbTurn = T('', G.line[2], { color: WHITE, shadowColor: cc.color(0, 0, 0) });
        this.addChild(this._lbTurn, 6);

        var sides = ['me', 'right', 'top', 'left'];       // Spades: ghe 1 PHAI, 2 TREN (dong doi), 3 TRAI
        this._seat = [];
        for (i = 0; i < 4; i++) this._seat.push(sdrSeat(this, sides[i], 40));
        this._seat[0].setName('YOU');
        for (i = 1; i < 4; i++) this._sdrMiniBack(this._seat[i]);

        this._btnOrder = ['give', 'play', 'hint'];
        this._btns = {};
        this._btns.give = this._sdrBtn('sdr_tb_give', 'sdr_tb_give_off', 'GIVE', G.btn.give, function () { self._onGive(); });
        this._btns.play = this._sdrBtn('sdr_tb_play', 'sdr_tb_play_off', 'PLAY', G.btn.play, function () { self._onPlay(); });
        this._btns.hint = this._sdrBtn('sdr_tb_hint', 'sdr_tb_hint_off', 'HINT', G.btn.hint, function () { self._onHint(); });
        this._btns.peek = this._sdrImgBtn('sdr_tb_peek_on', 'sdr_tb_peek_off', G.peekW, function () { self._onPeek(); });
        // da xem bai dong doi van nay: nut xam "PEEK PARTNER" + dau tich xanh (Codex ip_peekused - mockup sp_peek_f),
        // co rieng (rong 150,5 du, tam lech trai 5,6 du so voi nut PEEK)
        if (has('sdr_tb_peek_used')) {
            var pu = SDR.img('sdr_tb_peek_used');
            pu.setPosition(G.peekUsedDX, 0);
            pu.setVisible(false);
            this._btns.peek.vis.addChild(pu, 1);
            this._btns.peek._used = pu;
        }
        this._btns.peek.setVisible(false);
        this._btnSort = this._sdrImgBtn('sdr_tb_sort', null, G.sortD, function () { snd('shuffle'); self._ttSort(); });
        this._btnSort.setLocalZOrder(TrickTable.Z_TRICK + 30);

        this._clockBuild();
        this._layout(0);
        this._initTouch();
        SDR.music('table');
    };

    /**
     * Nut pill (anh Codex trong, chu ve bang code - mockup sp_btns): `g` = [x, y, w, h] nhin thay. Tat = anh mo (off)
     * + chu mo. Cung giao dien TgKit.button: setEnabled / isEnabled / setLabel / setAd / isAd.
     */
    M._sdrBtn = function (key, offKey, label, g, cb) {
        var w = g[2], h = g[3], P2 = 2 * SDR.PADU;
        var node = new cc.Node();
        node.setContentSize(w, h);
        node.setAnchorPoint(0.5, 0.5);
        node.setCascadeOpacityEnabled(true);
        var vis = new cc.Node();
        vis.setCascadeOpacityEnabled(true);
        vis.setPosition(w / 2, h / 2);
        node.addChild(vis);
        var on = has(key) ? SDR.slice9(key, w + P2, h + P2) : new cc.Node();
        vis.addChild(on, 0);
        var off = (offKey && has(offKey)) ? SDR.slice9(offKey, w + P2, h + P2) : null;
        if (off) { vis.addChild(off, 0); off.setVisible(false); }
        var dark = (key === 'sdr_tb_hint');
        var lb = T(label, G.btnSize, { color: dark ? NAVY : WHITE, outline: dark ? null : cc.color(16, 24, 50),
                                       outlineW: 1.2, shadow: !dark, shadowColor: SH });
        lb.setPosition(0, 1);
        vis.addChild(lb, 2);
        var en = true, ad = false;
        node.setEnabled = function (v) {
            v = !!v;
            if (v === en) return;
            en = v;
            if (off) { on.setVisible(en); off.setVisible(!en); }
            // chu tat (mockup sp_btns hang 2, do pixel): ca ba nut cung xam bac (198, 198, 202)
            lb.setColor(en ? (dark ? NAVY : WHITE) : cc.color(198, 198, 202));
        };
        node.isEnabled = function () { return en; };
        node.vis = vis;
        node.lb = lb;
        node.setLabel = function (s) { lb.setString(s); };
        node.setAd = function (v) { ad = !!v; };
        node.isAd = function () { return ad; };
        SDR.touchIn(node, vis, w, h, function () { if (en && cb) cb(); });
        this.addChild(node, 8);
        return node;
    };

    /** Nut anh nguyen (chu / icon ve san tren anh): rong `w` du nhin thay; offKey = anh tat. */
    /** `box` (tuy chon): hop popup co _fixedLs - nut nam TRONG popup phai dang ky cham uu tien co dinh (-60), khong thi lop
     *  chan cua popup (-50) nuot mat (05/11: PEEK PARTNER trong bang cuoc bam khong an). */
    M._sdrImgBtn = function (key, offKey, w, cb, box) {
        var a = TonkUi.IMG[key], k = w / ((a.w - 6) * PX), h = (a.h - 6) * PX * k;
        var node = new cc.Node();
        node.setContentSize(w, h);
        node.setAnchorPoint(0.5, 0.5);
        node.setCascadeOpacityEnabled(true);
        var vis = new cc.Node();
        vis.setCascadeOpacityEnabled(true);
        vis.setPosition(w / 2, h / 2);
        node.addChild(vis);
        var on = has(key) ? SDR.img(key) : new cc.Node();
        if (has(key)) on.setScale(on.getScale() * k);
        vis.addChild(on, 0);
        var off = (offKey && has(offKey)) ? SDR.img(offKey) : null;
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
        SDR.touchIn(node, vis, w, h, function () { if (en && cb) cb(); }, box);
        this.addChild(node, 8);
        return node;
    };

    M._layout = function (topPad) {
        this.topPad = topPad || 0;
        if (this._tgClose) this._tgClose.setPosition(this._sdrX(G.menu[0], 0), G.menu[1]);
        var W = cc.winSize.width, H = cc.winSize.height;
        this.W = W; this.H = H;
        this.us = 1;
        this.handY = G.hand.y;
        this.handS = G.hand.S;
        this.handL = this._sdrX(G.hand.L, 0);
        this.handR = this._sdrX(G.hand.R, 1);
        this.btnY = G.btn.play[1];
        this.midY = G.emblem[1];
        this.trickS = has('sdr_tb_slot_us') ? SLOT.cardS : G.trick.S;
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
        if (this.state) this._sdrInfo(this._infoRows());
        this._tgDeckN = 52;
        this._tgDealS = 0.72;
        this._tgDealDY = -TgKit.DEAL_DECK_H / 2 + 6;
        this._emblem.setPosition(this._sdrX(G.emblem[0]), G.emblem[1]);
        this._sdrSlotsPlace();
        this._lbTurn.setPosition(this._sdrX(G.line[0]), G.line[1]);
        // GIVE / PLAY / HINT: cap 2 nut can giua (09/11 vong 2 - _sdrBtnRow dat cho + an / hien)
        this._sdrBtnRow();
        this._btns.peek.setPosition(this._sdrX(G.peek[0], 1), G.peek[1]);
        this._btnSort.setPosition(this._sdrX(G.sort[0], 1), G.sort[1]);
        this._sdrEmoPos();
        if (this.state) this._syncAll(0);
    };

    /**
     * 09/11 (anh: "La bai minh danh bi de vao text thong tin, neu xep nhu vay bi chat thi co the bao codex ve slot ngang
     * tren ban, hien thi 2 ben 2 doi theo mau, co ten tung user, khi danh thi danh vao slot user do"): MOT HANG 4 o la giua
     * ban - trai DOI MINH (YOU, dong doi ghe 2), phai DOI BAN (ghe 3 TRAI, ghe 1 PHAI - theo cho ngoi tren man), logo bich
     * nam giua hai doi. O cao 75,7 tam y 290 (252..328), tab ten tam y 240 (231..249): tren dong huong dan (y 198, dinh 206)
     * 25 du, duoi the BID dong doi (day 369) 41 du; hang rong 360 (tam +-180) - khong dung bang thong tin (phai 207) / la
     * dem so bot. La vua danh bay vao o cua chinh nguoi do, co S 0,66 (47,5 x 66,7 - long o ~ 55 x 73).
     */
    var SLOT = { y: 290, w: 58, gapIn: 8, mid: 112, tabW: 64, tabDY: -50, name: 11.5, cardS: 0.66, order: [0, 2, 3, 1] };
    M._sdrSlotX = function (seat) {
        var cx = this._sdrX(G.emblem[0]), i = SLOT.order.indexOf(seat), R = SLOT;
        var inner = R.mid / 2 + R.w / 2, outer = inner + R.w + R.gapIn;
        return cx + [-outer, -inner, inner, outer][i < 0 ? 0 : i];
    };
    M._sdrSlotsBuild = function () {
        if (this._sdrSlotN || !has('sdr_tb_slot_us')) return;
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);       // 09/11 vong 5: _endFx cho hang o mo dan
        this.addChild(n, 5);
        this._sdrSlotN = n;
        this._sdrSlot = [];
        var a = TonkUi.IMG.sdr_tb_slot_us, k = SLOT.w / (a.w - 6), ta = TonkUi.IMG.sdr_tb_stab_us, tk = SLOT.tabW / (ta.w - 6);
        for (var s = 0; s < 4; s++) {
            var team = (s & 1) ? 'them' : 'us', o = { seat: s };
            o.node = new cc.Node();
            n.addChild(o.node);
            o.bg = TonkUi.sprite('sdr_tb_slot_' + team);
            o.bg.setScale(k);
            o.node.addChild(o.bg, 0);
            o.glow = TonkUi.sprite('sdr_tb_slot_glow');
            o.glow.setScale(k);
            o.glow.setVisible(false);
            o.node.addChild(o.glow, 1);
            o.tab = TonkUi.sprite('sdr_tb_stab_' + team);
            o.tab.setScale(tk);
            o.tab.setPosition(0, SLOT.tabDY);
            o.node.addChild(o.tab, 2);
            o.name = T('', SLOT.name, { color: cc.color(248, 240, 220), shadowColor: cc.color(6, 8, 20), shDY: 1 });
            o.name.setPosition(0, SLOT.tabDY + 0.5);
            o.node.addChild(o.name, 3);
            this._sdrSlot.push(o);
        }
        this._sdrSlotsPlace();
        n.setVisible(this._handLive === true);
    };
    M._sdrSlotsPlace = function () {
        if (!this._sdrSlot) return;
        for (var i = 0; i < this._sdrSlot.length; i++) this._sdrSlot[i].node.setPosition(this._sdrSlotX(i), SLOT.y);
    };
    M._sdrSlotNames = function () {
        if (!this._sdrSlot) return;
        for (var i = 0; i < this._sdrSlot.length; i++) {
            var o = this._sdrSlot[i], nm = (i === 0) ? 'YOU' : ((this.names && this.names[i]) || '');
            if (o._nm === nm) continue;
            o._nm = nm;
            o.name.setString(nm);
            o.name.setScale(1);
            SDR.fit(o.name, SLOT.tabW - 12);
        }
    };
    /** Khung sang trang nhip tho tren o cua nguoi DEN LUOT (pha danh); -1 = tat het. */
    M._sdrSlotTurn = function (seat) {
        if (!this._sdrSlot) return;
        for (var i = 0; i < this._sdrSlot.length; i++) {
            var g = this._sdrSlot[i].glow, on = (i === seat);
            if (!!g._on === on) continue;
            g._on = on;
            g.stopAllActions();
            g.setVisible(on);
            g.setOpacity(255);
            if (on) g.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.55, 120), cc.fadeTo(0.55, 255))));
        }
    };

    /** Vi tri la cua ghe `seat`: TAM O cua nguoi do (hang ngang 09/11); thieu anh o thi vong chu thap cu quanh huy hieu. */
    M._trickXY = function (seat) {
        if (this._sdrSlot) return { x: this._sdrSlotX(seat), y: SLOT.y };
        var cx = this._sdrX(G.emblem[0]), y = this.midY;
        var spot = (seat === 0) ? 'S' : this.spots[seat - 1];
        if (spot === 'S') return { x: cx, y: y - this.trickDY };
        if (spot === 'T') return { x: cx, y: y + this.trickDY };
        if (spot === 'L') return { x: cx - this.trickDX, y: y };
        return { x: cx + this.trickDX, y: y };
    };

    /**
     * 09/11 vong 6 (anh: "Hieu ung 4 la bai dap vao nhau va bay ve user lam cho da hon"): AN VONG thay TrickTable._collectRun
     * (file chung, giu nguyen). Tong 2,04 s toi `_afterTrick` (WON +1, luot sau) - vong 6 = 1,49 s nhu cu, vong 7 +0,55 s giu chong:
     *   0     la THANG noi len tren cung: vien vang (setHint) + quang cardglow vang sau la, phong 1,22 + lac; 3 la kia toi di;
     *   0,58  ca bon DON vao giua hang o (tam logo bich) tang toc (easeIn) - chong nghieng nhe, la thang tren cung;
     *   0,74  CHAM: ca chong lun (x1,14 / y0,84) roi bat lai (easeBackOut) + rung nhe; loe sang + vong song + sao tai diem cham;
     *   0,93  chong NAM YEN giua hang o 0,6 s (vong 7, anh: "delay them 1 ti truoc khi bay ve user" -> "len 0.6");
     *   1,53  ca chong VUT ve avatar nguoi an theo duong cong (bezier) - quang vang cua la thang + 5 dom sang keo duoi lam vet;
     *   1,81  toi noi: avatar + vong NAY (x1,14), vong song + sao vang o avatar, "+1" vang noi tren avatar (moi ghe);
     *   2,04  _afterTrick: so WON doi minh bat len (_bumpInfo).
     * Moi action tao luc runAction; khong DrawNode / ve lai moi khung.
     */
    // 09/11 vong 7 (anh: "khi 4 la bai gop lai o giua, delay them 1 ti truoc khi bay ve user"): chong nam yen giua hang o
    // pause 0,05 -> 0,35 s roi moi vut; anh them "Tang thoi gian kia len 0.6 nhe" -> 0,6 s. `after` cong dung phan them
    // (1,49 -> 2,04) de WON +1 / luot sau van sau luc toi avatar.
    var TK = { hi: 0.58, gather: 0.16, sqIn: 0.05, sqOut: 0.14, pause: 0.6, fly: 0.28, bumpUp: 0.07, bumpDn: 0.13, after: 2.04,
               winK: 1.22, pileK: [1.08, 0.94], pile: [[-7, -3, -10], [6, -2, 8], [-3, 3, -5]], arc: 70,
               dim: cc.color(132, 132, 148), gold: cc.color(255, 214, 90), trail: 5 };
    M._collectRun = function (old, res) {
        var self = this, i, sv = this._seat[res.winner], L = this._sdrFxLayer();
        var cx = this._sdrX(G.emblem[0]), cy = this._trickXY(0).y, ax = sv.ax, ay = sv.ay;
        var tHit = TK.hi + TK.gather, tGo = tHit + TK.sqIn + TK.sqOut + TK.pause, tArr = tGo + TK.fly;
        // duong cong ve avatar: vong len tren (cao hon diem dau / diem cuoi TK.arc du) roi lao xuong
        var top = Math.max(cy, ay) + TK.arc;
        var bez = [cc.p(cx + (ax - cx) * 0.2, top), cc.p(cx + (ax - cx) * 0.75, (top + ay) / 2), cc.p(ax, ay)];
        var li = 0;
        for (i = 0; i < old.length; i++) {
            (function (sp, isWin, n) {
                if (!alive(sp)) return;
                var k = sp.getScale() || 1, head, end = isWin ? [0, 2, 0] : TK.pile[n % TK.pile.length];
                var kp = k * (isWin ? TK.pileK[0] : TK.pileK[1]);
                sp.stopAllActions();
                if (isWin) {
                    sp.setLocalZOrder(TrickTable.Z_TRICK + 9);
                    if (sp.setHint) sp.setHint(true);
                    if (has('sdr_fx_cardglow')) {
                        var gl = SDR.fx.cardGlow(sp, TK.gold);
                        gl.setOpacity(0);
                        gl.runAction(cc.fadeTo(0.14, 235));
                    }
                    head = cc.sequence(cc.scaleTo(0.12, k * TK.winK).easing(cc.easeBackOut()),
                                       cc.rotateTo(0.06, -8), cc.rotateTo(0.08, 7), cc.rotateTo(0.08, -5), cc.rotateTo(0.06, 0),
                                       cc.delayTime(TK.hi - 0.4));
                } else {
                    sp.setLocalZOrder(TrickTable.Z_TRICK + n);
                    head = cc.sequence(cc.delayTime(0.08), cc.callFunc(function () { if (sp.setShade) sp.setShade(TK.dim); }),
                                       cc.delayTime(TK.hi - 0.08));
                }
                sp.runAction(cc.sequence(
                    head,
                    cc.spawn(cc.moveTo(TK.gather, cx + end[0], cy + end[1]).easing(cc.easeIn(2.2)),
                             cc.scaleTo(TK.gather, kp), cc.rotateTo(TK.gather, end[2])),
                    cc.spawn(cc.sequence(cc.scaleTo(TK.sqIn, kp * 1.14, kp * 0.84), cc.scaleTo(TK.sqOut, kp).easing(cc.easeBackOut())),
                             cc.sequence(cc.moveBy(0.035, 3, 0), cc.moveBy(0.035, -5, 1), cc.moveBy(0.035, 3, -1), cc.moveBy(0.035, -1, 0))),
                    cc.delayTime(TK.pause),
                    cc.spawn(cc.bezierTo(TK.fly, bez).easing(cc.easeSineIn()), cc.scaleTo(TK.fly, 0.3),
                             cc.rotateBy(TK.fly, (ax < cx ? -1 : 1) * 25)),
                    cc.removeSelf()));
            })(old[i].sp, old[i].seat === res.winner, old[i].seat === res.winner ? 0 : li++);
        }
        // CHAM giua hang o: loe sang (qua cau vang cong) + vong song + sao bung
        if (has('sdr_fx_orb')) {
            var fl = SDR.fx.additive(SDR.img('sdr_fx_orb')), fs = fl.getScale();
            fl.setColor(cc.color(255, 236, 170));
            fl.setPosition(cx, cy);
            fl.setScale(fs * 0.5);
            fl.setOpacity(0);
            L.addChild(fl, 3);
            fl.runAction(cc.sequence(cc.delayTime(tHit), cc.spawn(cc.fadeTo(0.04, 190), cc.scaleTo(0.16, fs * 1.7).easing(cc.easeSineOut())),
                                     cc.fadeOut(0.18), cc.removeSelf()));
            // vet duoi: TK.trail dom sang vang bay theo dung duong cong, cham dan, nho + mo dan (duoi la bai)
            for (i = 0; i < TK.trail; i++) {
                var tr = SDR.fx.additive(SDR.img('sdr_fx_orb')), ts = tr.getScale() * (1.9 - i * 0.25);
                tr.setColor(TK.gold);
                tr.setPosition(cx, cy);
                tr.setScale(ts);
                tr.setOpacity(0);
                this.addChild(tr, TrickTable.Z_TRICK - 1);
                tr.runAction(cc.sequence(cc.delayTime(tGo + 0.015 + i * 0.018), cc.fadeTo(0.03, 160 - i * 24),
                                         cc.spawn(cc.bezierTo(TK.fly, bez).easing(cc.easeSineIn()), cc.scaleTo(TK.fly, ts * 0.45)),
                                         cc.fadeOut(0.08), cc.removeSelf()));
            }
        }
        SDR.fx.shock(L, cx, cy, 2, 0.55, tHit, TK.gold);
        SDR.fx.stars(L, cx, cy, 4, 7, 74, tHit, 0.34, TK.gold);
        // TOI NOI: avatar + vong nay, vong song + sao, "+1" vang tren avatar
        var bump = function (nd) {
            if (!alive(nd)) return;
            var b = (nd === sv.avatar && sv._avS) ? sv._avS : (nd.getScale() || 1);
            nd.runAction(cc.sequence(cc.delayTime(tArr), cc.scaleTo(TK.bumpUp, b * 1.14).easing(cc.easeSineOut()),
                                     cc.scaleTo(TK.bumpDn, b).easing(cc.easeBackOut())));
        };
        bump(sv.avatar);
        bump(sv.ring);
        SDR.fx.shock(L, ax, ay, 2, 0.42, tArr, TK.gold);
        SDR.fx.stars(L, ax, ay, 4, 5, 46, tArr, 0.26, TK.gold);
        var one = T('+1', 26, { color: TK.gold, outline: cc.color(60, 30, 0), outlineW: 1.6, shadowColor: cc.color(0, 0, 0), shDY: 1.5 });
        one.setCascadeOpacityEnabled(true);
        one.setPosition(ax, ay + 4);
        one.setScale(0.35);
        one.setOpacity(0);
        L.addChild(one, 6);
        one.runAction(cc.sequence(cc.delayTime(tArr + 0.02),
            cc.spawn(cc.fadeIn(0.06), cc.scaleTo(0.14, 1).easing(cc.easeSineOut()), cc.moveBy(0.55, 0, 22).easing(cc.easeSineOut()),
                     cc.sequence(cc.delayTime(0.3), cc.fadeOut(0.25))),
            cc.removeSelf()));
        if (this._trickTaken) this._trickTaken(res);
        this.scheduleOnce(function () {
            self._syncSeats();
            self._syncInfo();
            if (self._save) self._save();
            if (self._afterTrick) { self._afterTrick(res); return; }
            if (res.handDone) self._handEnd(); else self._stepTurn();
        }, TK.after);
    };

    /** WON doi minh: the BID | WON nhun (SpadesTable) + so WON bat len tu 0,45 -> co that (chu khong phong qua 1). */
    M._bumpInfo = function (s) {
        this._pt_bumpInfo(s);
        var sv = this._seat && this._seat[s], n = sv && sv.chipR && sv.chipR.num;
        if (!n || !sv.chip.isVisible()) return;
        var k = n.getScale() || 1;
        n.stopAllActions();
        n.setScale(k * 0.45);
        n.runAction(cc.scaleTo(0.16, k).easing(cc.easeSineOut()));
    };

    /* == bang thong tin cot trai ============================================ */

    /**
     * Bang WIN AT / HAND / US / BAGS / THEM / BAGS (mockup sp_hand_f; 09/11 vong 6: FIRST TO 500 -> WIN AT 500 PTS): anh bang
     * trang co san vach chia, chu xanh than;
     * so US xanh hoang gia, so THEM vang dam; BAGS sap toi han (BAG_WARN) = cam (luat 17: BAGS cam).
     */
    // 05/11 (anh: "bang thong tin mo, nhat"): bang NAVY DAC vien dong (Codex) -> chu kem, so US xanh thep sang, THEM dong
    var INFO_US = cc.color(140, 182, 246), INFO_THEM = cc.color(236, 188, 86), INFO_TXT = cc.color(240, 230, 208);
    M._sdrInfo = function (rows) {
        var x = this._sdrX(G.info[0], 0), y = G.info[1];
        if (!this._infoNode) {
            var nd = new cc.Node();
            this.addChild(nd, 6);
            this._infoNode = nd;
            if (has('sdr_tb_info')) {
                var bg = SDR.img('sdr_tb_info'), a = TonkUi.IMG.sdr_tb_info;
                bg.setScaleX(bg.getScaleX() * G.infoW / ((a.w - 6) * PX));
                bg.setScaleY(bg.getScaleY() * G.infoH / ((a.h - 6) * PX));
                nd.addChild(bg, 0);
            }
            this._infoK = []; this._infoV = [];
            for (var i = 0; i < G.infoRows.length; i++) {
                var r = G.infoRows[i];
                var kk = T('', r[1], { color: INFO_TXT, shadow: false, ax: 0 });
                kk.setPosition(G.infoKX, r[0]);
                nd.addChild(kk, 2);
                var vv = T('', r[1] + 2, { color: INFO_TXT, shadow: false, ax: 1 });
                vv.setPosition(G.infoVX, r[0]);
                nd.addChild(vv, 2);
                this._infoK.push(kk); this._infoV.push(vv);
            }
            this._tgHandLbl = this._infoV[1];
        }
        this._infoNode.setPosition(x, y);
        var st = this.state;
        for (var j = 0; j < this._infoK.length && rows && j < rows.length; j++) {
            this._infoK[j].setString(rows[j].k);
            this._infoV[j].setString('' + rows[j].v);
            // 09/11 vong 6: "500 PTS" dai hon so tran - co (SDR.fit) vao khoang tu mep chu khoa + 8 du toi mep phai cot so
            this._infoV[j].setScale(1);
            SDR.fit(this._infoV[j], G.infoVX - G.infoKX - this._infoK[j].getContentSize().width * this._infoK[j].getScaleX() - 8);
            var col = INFO_TXT;
            if (j === 2) col = INFO_US;
            else if (j === 4) col = INFO_THEM;
            else if ((j === 3 || j === 5) && st && st.teamBags[(j === 3) ? 0 : 1] >= SpadesDefs.BAG_WARN) col = COL.bags;
            this._infoV[j].setColor(col);
        }
        return { v: [this._infoV[1]] };
    };

    /** Nen den mo cua bang YOUR BID song cung bang: bang da dong (chon cuoc / go bang / het luot) thi tat. */
    M._sdrBidDimSync = function () {
        var d = this._sdrBidDim;
        if (!d || !attached(d)) return;
        var ui = this._sdrBidUi, nd = this._sdrBidNode;
        if ((ui && ui.isDone()) || !nd || !attached(nd) || (this.state && this.state.phase !== 'BID')) {
            this._sdrBidDim = null;
            d.stopAllActions();
            d.runAction(cc.sequence(cc.fadeOut(0.15), cc.removeSelf()));
        }
    };

    M._syncInfo = function () {
        this._sdrBidDimSync();
        this.refreshCoins();
        this._sdrInfo(this._infoRows());
        var t = this._turnText();
        this._setTurnLine(t.name, t.rest, t.col);
    };

    /**
     * Dong huong dan duoi huy hieu (mockup "BID 7 - 2  -  YOUR LEAD"): chu trang; ten bot = MAU DOI (luat 17: doi ban vang,
     * dong doi xanh nhat cho doc ro tren ni xanh). Luc cuoc dong chu nam giua ban va to hon (mockup sp_bidding).
     */
    M._setTurnLine = function (name, rest, col) {
        var lb = this._lbTurn;
        if (!lb) return;
        lb.stopAllActions();
        lb.setVisible(true);
        if (attached(this._lbTurnName)) this._lbTurnName.removeFromParent(true);
        this._lbTurnName = null;
        var deal = !!(this._dealing && this._dealShow && rest);
        // 06/11 (anh: "Text 'User x is bidding,...' dau van khong can thiet"): luc cuoc KHONG co dong chu giua ban (bot nghi
        // da co bong bong "..." canh avatar; luot minh co bang YOUR BID)
        if (this.state && this.state.phase === 'BID' && !this._dealing) {
            lb.setVisible(false);
            if (this._emblem) this._emblem.setVisible(true);
            return;
        }
        var k = deal ? G.lineDeal[1] : 1, y = this._sdrLineY(), cx = this._sdrX(G.line[0]);
        // mockup sp_deal_f: huy hieu bich giua ban an di khi chong bai chia chiem cho
        if (this._emblem) this._emblem.setVisible(!deal);
        var s = rest || '', gap = 0;
        // ten (mau doi) + phan con lai: cach 0,42 co chu (05/11 - 0,3 nhin nhu dinh lien 'JAMALIS THINKING')
        if (name && /^ /.test(s)) { s = s.replace(/^ +/, ''); gap = G.line[2] * 0.42; }
        lb.setColor(WHITE);
        // 06/11 (anh: chu "DEALING..." mo do scale): chu to = CO chu to (net), khong setScale > 1
        lb.setFontSize(G.line[2] * k);
        lb.setScale(1);
        gap *= k;
        lb.setString(name ? s : ((name || '') + s));
        var nm = null, wN = 0;
        if (name) {
            var seat = this.names ? this.names.indexOf(name) : -1;
            var nc = (seat === 1 || seat === 3) ? COL.them : cc.color(150, 200, 255);
            nm = T(name, G.line[2] * k, { color: nc, shadowColor: cc.color(0, 0, 0) });
            nm.setAnchorPoint(1, 0.5);
            this.addChild(nm, 6);
            this._lbTurnName = nm;
            wN = nm.getContentSize().width + gap;
        }
        var wR = lb.getContentSize().width;
        if (wN + wR > 440) {
            var f = 440 / (wN + wR);
            lb.setScale(f);
            if (nm) nm.setScale(f);
            wN *= f; wR *= f;
        }
        var x0 = cx - (wN + wR) / 2;
        if (nm) nm.setPosition(x0 + wN - gap * lb.getScale(), y);
        lb.setAnchorPoint(0, 0.5);
        lb.setPosition(x0 + wN, y);
        if (/\.\.\.$/.test(s)) {
            var base = s.replace(/\.\.\.$/, ''), n = 0;
            lb.runAction(cc.repeatForever(cc.sequence(cc.callFunc(function () {
                n = (n + 1) % 4;
                lb.setString(base + ['...', '', '.', '..'][n]);
            }), cc.delayTime(0.35))));
        }
    };
    /**
     * Day nut GIVE / PLAY / HINT chi hien khi tay co bai (TgKit an ca _btns). Mockup sp_hand_f / sp_deal_f / sp_start /
     * sp_nil: PEEK (va SORT) van nam tren ban suot.
     */
    M._tgHandLive = function (on) {
        TgKit.table._tgHandLive.call(this, on);
        // 09/11: hang o la chi hien khi ban da chia xong (khong de len FINDING PLAYERS / chong bai dang chia)
        if (this._sdrSlotN) {
            // 09/11 vong 5: _endFx cho hang o mo dan roi an (fadeOut) - tra do mo truoc khi bat lai
            this._sdrSlotN.stopAllActions();
            this._sdrSlotN._sdrOut = false;
            this._sdrSlotN.setOpacity(255);
            this._sdrSlotN.setVisible(!!on);
        }
        // 06/11 (anh: "Button peek o ngoai ban choi neu ko dung duoc ... thi an di"): chi peek duoc luc cuoc, bang YOUR BID
        // da co nut PEEK PARTNER -> nut ngoai ban an han (logic peekLeft / _onPeek giu nguyen)
        if (this._btns && this._btns.peek) this._btns.peek.setVisible(false);
        // TgKit vua bat / tat CA _btns (ca GIVE) -> hang nut tu chon lai; chia xong van moi = het "an tu luc ket van"
        if (on) this._sdrRowEnd = false;
        this._sdrBtnRow();
    };
    /**
     * 09/11 vong 2 (anh duyet de xuat GIVE): nut GIVE CHI hien o buoc doi 2 la sau BLIND NIL (mode GIVE), dung CHO cua PLAY
     * (PLAY an); con lai PLAY + HINT. Hai nut thanh CAP can giua tai tam hang ba cu (G.btn), khe giua giu nhu cu. Ca hang an
     * khi: tay chua song (_tgHandLive false), bang YOUR BID / hang cuoc thu gon dang mo, tu luc het van (_endFx) toi van sau.
     * Goi tu _syncButtons / _tgHandLive / _layout / mo-dong bang cuoc - khong moi khung.
     */
    M._sdrBtnRow = function () {
        var B = this._btns;
        if (!B || !B.give || !B.play || !B.hint) return;
        var ui = this._sdrBidUi;
        var bidOpen = !!(ui && !ui.isDone() && attached(ui.box));
        var live = this._handLive !== false && !this._sdrRowEnd && !bidOpen;
        var give = (this.mode === 'GIVE');
        var b = G.btn, gL = b.give[0] - b.give[2] / 2, hR = b.hint[0] + b.hint[2] / 2;
        var gap = (b.hint[0] - b.hint[2] / 2) - (b.play[0] + b.play[2] / 2);
        // cap can theo be ngang PLAY: GIVE (hep hon) dung DUNG tam o PLAY, HINT khong xe dich khi doi che do
        var lw = b.play[2], x0 = (gL + hR) / 2 - (lw + gap + b.hint[2]) / 2;
        var lead = give ? B.give : B.play, off = give ? B.play : B.give;
        lead.setPosition(this._sdrX(x0 + lw / 2), b.play[1]);
        B.hint.setPosition(this._sdrX(x0 + lw + gap + b.hint[2] / 2), b.hint[1]);
        off.setPosition(lead.getPositionX(), b.play[1]);
        if (lead.isVisible() !== live) lead.setVisible(live);
        if (off.isVisible()) off.setVisible(false);
        if (B.hint.isVisible() !== live) B.hint.setVisible(live);
    };
    /**
     * Nut PEEK ngoai ban (mockup sp_bidding / sp_lead / sp_trick / sp_deal_f): con luot thi TRANG suot van (bam ngoai luc
     * cuoc -> nhac "PEEK ONLY WHILE BIDDING"), da xem -> "PEEK PARTNER" xam co dau tich. Luat bat / tat giu nguyen
     * (_onPeek goc chi chay luc BID).
     */
    M._syncButtons = function () {
        this._pt_syncButtons();
        this._sdrBtnRow();
        var b = this._btns && this._btns.peek;
        if (!b || !b._on || !this.state) return;
        var left = this.peekLeft > 0, used = !left && !!b._used;
        b.setEnabled(left);
        b._on.setVisible(left);
        if (b._off) b._off.setVisible(!left && !used);
        if (b._used) b._used.setVisible(used);
    };
    M._onPeek = function () {
        if (this.peekLeft > 0 && this.mode !== 'BID') { this._toast('PEEK ONLY WHILE BIDDING'); return; }
        return this._pt_onPeek();
    };

    /**
     * Bang cuoc / hop BLIND NIL phai CHO khi: cua hang (CardShop / SpadesReunionShop) dang mo, HOAC 09/11 vong 2 (anh: "Popup
     * Leave game bi thap hon popup dat bid") mot popup that dang mo (LEAVE GAME? / MENU / luat / emoji...). Truoc: mo LEAVE
     * luc dang chia -> may van cuoc tiep -> toi luot minh bang YOUR BID (cung z, vao sau) de LEN hop LEAVE, nut CONFIRM /
     * CANCEL khuat van an cham. Nay cho popup dong roi moi mo bang. Cho = soi 4 lan / giay, KHONG goi lai `fn` moi lan
     * (_stepBid dung lai info / ghe - tranh dung node thua khi LEAVE mo lau).
     */
    M._sdrMustWait = function () {
        if ((typeof CardShop !== 'undefined' && CardShop.isOpen()) || (SDR.shopOpen && SDR.shopOpen())) return true;
        return this._sdrModalUp(this._sdrBidNode);
    };
    M._waitShop = function (fn) {
        if (!this._sdrMustWait()) return false;
        var self = this, tok = {};
        // CHI MOT chuoi cho song: lan cho moi / _stepBid / _offerBlindNil moi doi the -> chuoi cu tu bo (harness a_chaos: chuoi
        // cho cua van cu + chuoi cua tran moi cung chay, popup dong la HAI bang cuoc - bang cu thanh bang ma chan ban)
        this._sdrWaitTok = tok;
        this.mode = 'WAIT';
        this.busy = true;
        this._syncButtons();
        // moi lan hen mot ham MOI (scheduleOnce lay ham lam khoa - hen lai CHINH ham dang chay se bi engine bo)
        var again = function () {
            self.scheduleOnce(function () {
                if (self._sdrWaitTok !== tok) return;
                if (!self.state || self._leaving || !attached(self)) return;
                if (self._sdrMustWait()) { again(); return; }
                self._sdrWaitTok = null;
                fn.call(self);
            }, 0.25);
        };
        again();
        return true;
    };
    /** Moi buoc cuoc / hoi BLIND NIL moi lam chuoi cho cu (neu con) het hieu luc - buoc moi tu xet lai co phai cho khong. */
    M._stepBid = function () {
        this._sdrWaitTok = null;
        return this._pt_stepBid();
    };
    M._offerBlindNil = function () {
        this._sdrWaitTok = null;
        return this._pt_offerBlindNil();
    };

    /* == chot canh ban dung im (S8) ========================================== */

    /**
     * 06/11 (anh: "Game gio hay bi treo o luot doi thu, tren ban hien Imani is thinking... nhung tren ban trong, ... khong
     * dem nguoc, cu treo o day mai"): harness (snap.js, 4 seed x ca tran, ~1.800 thao tac chen ngang menu / shop / luat /
     * back / emoji / peek / blind nil) KHONG tai hien - chi may that. Dau mo van (_openHand: xoa ban -> HAND n -> chia ->
     * _resumePhase) st.turn da la bot nen dong chu bao "X IS THINKING..." ma luc cuoc khong co dong ho: mat MOT callback
     * trong chuoi (hoac chuoi cuoc / danh / gom vong) la ban dung mai. Chot canh: chu ky trang thai (pha / van / vong / la
     * / luot / mode) dung yen WD.sec giay ma KHONG cho nguoi choi (luot minh, popup, shop) -> ghi PostHog 'spades_stall'
     * (chu ky + co + 6 buoc cuoi) roi DAY TIEP theo pha. Moi chu ky toi da WD.max lan.
     */
    var WD = { sec: 14, max: 3, trail: 6 };
    M.update = function (dt) {
        TrickTable.table.update.call(this, dt);
        this._sdrWatch(dt);
    };
    /**
     * 09/11 vong 2 (anh: "choi 1 vai vong thi crash bay app"; BlueStacks v14 tai hien: SIGSEGV GLThread 0xdead0000 sau 5 phut
     * choi): ham nay chay MOI KHUNG ma truoc day dung rac JS moi khung - mang 10 o + join() thanh chuoi, `_tgPopupOpen()`
     * (getChildren() ca ban = mang moi ~100+ o) va `_sdrBidCover` (them mot getChildren() luc bang cuoc mo). Rac moi khung =
     * dung ho crash SpiderMonkey arm64 da gap (2048 DrawNode, Meowdoku Slice9, Super Pipo Run ghep chuoi; xem
     * drawnode-ve-lai-moi-khung-lam-crash). Nay: so tung truong voi mang dung san (khong cap phat), chi ghep chuoi KHI DOI
     * (vai lan / giay); hoi popup 4 lan / giay nhu TgKit._clockTick; khoa bang cuoc khi bi de = luc CHAM (SDR.covered).
     */
    M._sdrWatch = function (dt) {
        var st = this.state;
        if (!st || this._leaving || !attached(this)) return;
        if (!(dt > 0)) return;
        if (dt > 0.5) dt = 0.5;     // vua quay lai tu nen / quang cao
        var v = this._wdV || (this._wdV = [null, -9, -9, -9, -9, -9, null, -9, -9, -9]);
        var t0 = st.trick ? st.trick.length : -1, b0 = st.bidsSoFar ? st.bidsSoFar() : -1;
        var bz = this.busy ? 1 : 0, hh = this.hideHand ? 1 : 0, dl = this._dealing ? 1 : 0;
        if (v[0] !== st.phase || v[1] !== st.handNo || v[2] !== st.trickNo || v[3] !== t0 || v[4] !== st.turn ||
            v[5] !== b0 || v[6] !== this.mode || v[7] !== bz || v[8] !== hh || v[9] !== dl) {
            v[0] = st.phase; v[1] = st.handNo; v[2] = st.trickNo; v[3] = t0; v[4] = st.turn;
            v[5] = b0; v[6] = this.mode; v[7] = bz; v[8] = hh; v[9] = dl;
            var sig = v.join('/');
            this._wdSig = sig;
            this._wdT = 0;
            this._wdN = 0;
            this._wdChk = 0;
            var tr = this._wdTrail || (this._wdTrail = []);
            tr.push(sig);
            if (tr.length > WD.trail) tr.shift();
            return;
        }
        this._wdChk = (this._wdChk || 0) - dt;
        if (this._wdChk <= 0) { this._wdChk = 0.25; this._wdHold = this._sdrWatchWait(); }
        if (this._wdHold) { this._wdT = 0; return; }
        this._wdT = (this._wdT || 0) + dt;
        if (this._wdT < WD.sec || (this._wdN | 0) >= WD.max) return;
        this._wdT = 0;
        this._wdN = (this._wdN | 0) + 1;
        this._sdrUnstick(this._wdSig);
    };
    /** Cham `touch` nam tren nut MENU (dang hien). */
    M._sdrOnMenuBtn = function (touch) {
        var b = this._tgClose;
        if (!b || !attached(b) || !b.isVisible()) return false;
        var cs = b.getContentSize();
        return cc.rectContainsPoint(cc.rect(0, 0, cs.width, cs.height), b.convertToNodeSpace(touch.getLocation()));
    };
    /**
     * Popup THAT (z >= Z_POPUP, dang hien, khong toast, co `_onBack` / `_fixedLs`: LEAVE / EASIER / MENU / shop / luat /
     * emoji...) dang mo tren ban, tru `except`. Xu bay / toast khong tinh. Goi thua (4 lan / giay), KHONG moi khung.
     * (09/11 vong 2: thay `_sdrBidCover` moi khung - bang cuoc bi de thi khoa luc CHAM qua SDR.covered.)
     */
    M._sdrModalUp = function (except) {
        var ch = this.getChildren(), zp = CardTable.Z_POPUP, i;
        for (i = 0; i < ch.length; i++) {
            var c = ch[i];
            if (c === except || c._tgToast || !c.isVisible() || c.getLocalZOrder() < zp) continue;
            if (typeof c._onBack === 'function' || (c._fixedLs && c._fixedLs.length)) return true;
        }
        return false;
    };
    /** Dang cho NGUOI CHOI (luot minh, popup / bang cuoc / bang ket / shop mo) hay het tran: khong phai dung im. */
    M._sdrWatchWait = function () {
        var st = this.state;
        if (st.phase === 'MATCH_END') return true;
        if (this._tgPopupOpen()) return true;
        if ((typeof CardShop !== 'undefined' && CardShop.isOpen()) || (SDR.shopOpen && SDR.shopOpen())) return true;
        if (st.turn === 0 && !this._dealing && (this.mode === 'BID' || this.mode === 'PLAY')) return true;
        if (this.mode === 'GIVE') return true;
        return false;
    };
    M._sdrUnstick = function (sig) {
        var st = this.state, self = this;
        var info = sig + '|res' + (this._resultOpen ? 1 : 0) + ' show' + (this._dealShow ? 1 : 0) + ' tsp' +
                   (this.trickSp ? this.trickSp.length : -1) + ' clk' + (this._clk ? this._clk.seat : '-') + ' n' + this._wdN +
                   '|' + (this._wdTrail || []).join(' > ');
        cc.log('SPADES: ban dung im -> day tiep | ' + info);
        if (typeof Analytics !== 'undefined' && Analytics.logEvent) Analytics.logEvent('spades_stall', info.slice(0, 480));
        if (this._dealing) {
            // mat callback HAND n / chia bai: ket thuc chia ngay (bai dung cho)
            this._dealing = false;
            this._dealShow = false;
            this._tgHandLive(true);
            this._syncAll(0);
            this._syncInfo();
        }
        if (st.phase === 'BID') {
            if (this.hideHand) { this.blindWanted = false; this._revealHand(); return; }
            this._stepBid();
            return;
        }
        if (st.phase === 'PLAY') {
            if (this.trickSp && this.trickSp.length && st.trick.length === 0) {
                // vong da xong trong state ma la con nam giua ban (mat nhip gom vong) -> don
                for (var i = 0; i < this.trickSp.length; i++) {
                    var sp = this.trickSp[i] && this.trickSp[i].sp;
                    if (attached(sp)) sp.removeFromParent(true);
                }
                this.trickSp = [];
                this._syncSeats();
                this._syncInfo();
            }
            this._clkKey = null;
            this._stepTurn();
            return;
        }
        if (st.phase === 'HAND_END') {
            this._resultOpen = false;
            this.scheduleOnce(function () { if (self.state === st && st.phase === 'HAND_END') self._handEnd(); }, 0.05);
        }
    };

    /** Luc cuoc (bot dang cuoc, chua co la giua ban) dong chu len giua ban to hon (mockup sp_bidding). */
    M._sdrLineY = function () {
        var st = this.state;
        if (st && st.phase === 'BID' && !this._dealing) return G.lineBid[0];
        if (this._dealing && this._dealShow) return G.lineDeal[0];
        return G.line[1];
    };

    /* == emoji ================================================================= */

    M._emoInit = function () {
        var self = this;
        if (attached(this._emoBtn)) this._emoBtn.removeFromParent(true);
        var key = has('sdr_tag_emoji') ? 'sdr_tag_emoji' : 'emo_happy';
        this._emoBtn = TonkUi.iconButton(this, key, G.emoji.d, function () { snd('click'); self._emoPick(); }, G.emoji.z);
        this._sdrEmoPos();
    };
    M._sdrEmoPos = function () {
        var sv = this._seat && this._seat[0];
        if (!this._emoBtn || !sv) return;
        this._emoBtn.setPosition(sv.ax + G.emoji.dx, sv.ay + G.emoji.dy);
    };

    /**
     * 09/11 (anh: "Emoji van hien nhu cu, chua tuan thu update theo giao dien reskin moi"): BANG CHON = anh Codex
     * tb/emo_panel (NAVY & BRASS, luoi 5 x 4 o lom ve san, duoi nhon goc duoi-trai chi xuong nut emoji) phong EMO_PICK.k;
     * logic y TgKit._emoPick (cham o = gui, cham ngoai = dong, back = dong). Tam o do tren anh (px so voi tam anh, y len).
     */
    var EMO_PICK = { k: 1.3, cx: [-194.5, -97.5, -0.5, 96.25, 193.5], cy: [147, 50.5, -45, -140], cell: 85, icon: 0.82,
                     tail: [-215.4, -239], tipDY: 20 };
    M._emoPick = function () {
        var self = this, P = EMO_PICK;
        if (!has('sdr_tb_emo_panel')) return TgKit.table._emoPick.call(this);
        if (this._emoPanel) { if (this._emoPanel._onBack) this._emoPanel._onBack(); else this._emoPanel = null; return; }
        var bx = this._emoBtn ? this._emoBtn.getPositionX() : 118, by = this._emoBtn ? this._emoBtn.getPositionY() : 58;
        var u = PX * P.k;
        // tam bang: mui duoi nam ngay tren nut emoji
        var pcx = bx - P.tail[0] * u, pcy = by + P.tipDY - P.tail[1] * u;
        var root = new cc.Node();
        this.addChild(root, CardTable.Z_POPUP);
        this._emoPanel = root;
        var holder = new cc.Node();
        holder.setPosition(pcx, pcy);
        root.addChild(holder);
        var panel = SDR.img('sdr_tb_emo_panel');
        panel.setScale(panel.getScale() * P.k);
        holder.addChild(panel, 0);
        var rects = [], i, cw = P.cell * u, isz = cw * P.icon;
        for (i = 0; i < TgKit.EMO.length && i < 20; i++) {
            var x = P.cx[i % 5] * u, y = P.cy[Math.floor(i / 5)] * u;
            var ic = TonkUi.icon('emo_' + TgKit.EMO[i], isz, isz);
            ic.setPosition(x, y);
            holder.addChild(ic, 1);
            rects.push({ key: TgKit.EMO[i], rect: cc.rect(pcx + x - cw / 2, pcy + y - cw / 2, cw, cw) });
        }
        // bung ra tu mui duoi (luat 19: popup co action)
        holder.setScale(0.3);
        holder.runAction(cc.scaleTo(0.16, 1).easing(cc.easeBackOut()));
        var closed = false;
        var close = function () {
            if (closed) return;
            closed = true;
            SDR.unlisten(ls);
            if (attached(root)) root.removeFromParent(true);
            if (self._emoPanel === root) self._emoPanel = null;
        };
        var ls = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () {
                if (closed || TonkUi.gone(root)) { close(); return false; }
                return true;
            },
            onTouchEnded: function (touch) {
                var q = touch.getLocation();
                close();
                for (var k = 0; k < rects.length; k++) {
                    if (cc.rectContainsPoint(rects[k].rect, q)) { snd('click'); self._emoShow(0, rects[k].key); return; }
                }
            }
        });
        cc.eventManager.addListener(ls, -60);
        root._onBack = close;
    };

    /**
     * Emoji hien trong BONG BONG Codex tb/emo_bubble (navy vien dong, duoi goc duoi-trai) - cach Gin / Pusoy: bong bong
     * canh avatar, duoi CHI VAO avatar, emoji TO giua than; bung ra TU MUI DUOI, lac nhe, mo di. Ghe phai + ghe tren lat
     * ANH (duoi ben phai, bong bong nam ben TRAI avatar - phia khong co la dem so). Toa do (du o k 1, so voi tam anh):
     * tail = mui duoi, body = tam long than; tip = cho dat mui duoi so voi tam avatar tung ghe.
     */
    var EMO_BUB = { k: 0.85, tail: [-55.2, -48.9], body: [0.1, 6.9], size: 58,
                    tip: { me: [40, 16], left: [44, -4], top: [-40, -24], right: [-44, -4] } };
    M._emoShow = function (seat, key) {
        if (!has('sdr_tb_emo_bubble')) {
            TgKit.table._emoShow.call(this, seat, key);
            var sv0 = this._seat && this._seat[seat];
            if (sv0 && sv0.side === 'top' && sv0._emo) sv0._emo.setPosition(sv0.ax - G.emoTopDX, sv0.ay);
            return;
        }
        var sv = this._seat ? this._seat[seat] : null;
        if (!sv || !TonkUi.IMG['emo_' + key] || sv.on === false) return;
        if (sv._emo) {
            if (attached(sv._emo)) sv._emo.removeFromParent(true);
            sv._emo = null;
        }
        sv._emoLast = key;
        var B = EMO_BUB, t = B.tip[sv.side] || B.tip.left, fx = (sv.side === 'right' || sv.side === 'top') ? -1 : 1, k = B.k;
        // goc node = MUI DUOI (bung ra tu do); than bong bong lech (-tail) theo chieu lat
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        node.setPosition(sv.ax + t[0], sv.ay + t[1]);
        var bub = SDR.img('sdr_tb_emo_bubble');
        bub.setScale(bub.getScale() * k);
        bub.setPosition(-B.tail[0] * k * fx, -B.tail[1] * k);
        if (fx < 0) bub.setScaleX(-bub.getScaleX());
        node.addChild(bub, 0);
        var ic = TonkUi.icon('emo_' + key, B.size, B.size);
        ic.setPosition((B.body[0] - B.tail[0]) * k * fx, (B.body[1] - B.tail[1]) * k);
        node.addChild(ic, 1);
        this.addChild(node, CardTable.Z_HUD - 1);
        sv._emo = node;
        node.setScale(0.1);
        var wig = cc.sequence(cc.rotateTo(0.12, -5 * fx), cc.rotateTo(0.22, 5 * fx), cc.rotateTo(0.22, -3 * fx), cc.rotateTo(0.14, 0));
        node.runAction(cc.sequence(
            cc.scaleTo(0.16, 1.12).easing(cc.easeBackOut()),
            cc.scaleTo(0.10, 1.0),
            wig,
            cc.delayTime(Math.max(0.2, TgKit.EMO_SEC - 0.8)),
            cc.spawn(cc.fadeOut(0.25), cc.scaleTo(0.25, 0.6)),
            cc.callFunc(function () { if (sv._emo === node) sv._emo = null; }),
            cc.removeSelf()));
    };

    /* == ghep tran: ten di theo mat ========================================== */

    /** Ten + avatar 3 bot theo bo 24 mat Reunion (ten di theo mat - research 16.2) roi ghep tran nhu cu. */
    M._tgJoinSeats = function (n, seed, cb) {
        var first = !this._tgIds, i;
        var pool = SDR.avPool ? SDR.avPool() : SDR.AV_POOL;
        if (pool.f.length || pool.m.length) this.avPool = pool;
        var id = TgKit.rejoinIdentities(this._tgIds, seed, n, this.avPool);
        for (i = 1; i < n; i++) id.names[i] = SDR.avName(id.avKeys[i]) || id.names[i];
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
     * Ghep tran gia. 06/11 lan 4 (anh: "text finding player ben canh nguoi choi bi de vao avatar, sua dung text giua man hinh
     * nhu cac game khac"): logic nhu TgKit._tgMatchmake (don ban, tat day nut, avatar quay mat ngau nhien MM_MIN..MM_MAX
     * giay, START! sau MM_START_WAIT) nhung KHONG dat chu "FINDING PLAYERS" canh tung avatar (avatar Reunion to, chu de len
     * vong) - mot dong FINDING PLAYERS... to giua ban thay huy hieu (nhu Tonk HARLEM), dau cham chay, can trai co dinh
     * (khong xo khi them cham). Ghe dang tim: bang ten ghi FINDING..., an the BID | WON.
     */
    var FINDT = { size: 30, dy: 0 };
    M._tgMatchmake = function (seats, cb) {
        var self = this, i;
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
        var em = this._emblem, emOn = !!(em && em.isVisible());
        if (em) em.setVisible(false);
        var lb = T('FINDING PLAYERS', FINDT.size, { color: COL.win, outline: cc.color(16, 24, 50), outlineW: 1.6, shadowColor: SH,
                                                    shDY: 2.5, ax: 0 });
        lb.setString('FINDING PLAYERS...');
        var lw = lb.getContentSize().width * lb.getScaleX();
        lb.setString('FINDING PLAYERS');
        lb.setPosition(this._sdrX(G.emblem[0]) - lw / 2, G.emblem[1] + FINDT.dy);
        this.addChild(lb, CardTable.Z_HUD - 1);
        var dots = 0;
        lb.runAction(cc.repeatForever(cc.sequence(cc.delayTime(0.3), cc.callFunc(function () {
            dots = (dots + 1) % 4;
            lb.setString('FINDING PLAYERS' + ['', '.', '..', '...'][dots]);
        }))));
        var done = function () {
            if (--pend !== 0) return;
            lb.stopAllActions();
            if (attached(lb)) lb.removeFromParent(true);
            if (em && emOn && em.getParent()) em.setVisible(true);
            self.scheduleOnce(function () { if (attached(self)) start(); }, TgKit.MM_START_WAIT);
        };
        var cardKeys = ['chipPlate', 'chipIcon', 'chip'];
        for (i = 0; i < seats.length; i++) {
            (function (s) {
                var sv = self._seat ? self._seat[s] : null;
                if (!sv) { done(); return; }
                var finalKey = (self.avKeys && self.avKeys[s]) || sv.avKey;
                var finalName = (self.names && self.names[s]) || '';
                var dur = TgKit.MM_MIN + Math.random() * (TgKit.MM_MAX - TgKit.MM_MIN), t = 0, k, vis = [];
                for (k = 0; k < cardKeys.length; k++) { vis.push(!sv[cardKeys[k]] || sv[cardKeys[k]].isVisible()); if (sv[cardKeys[k]]) sv[cardKeys[k]].setVisible(false); }
                sv.setName('FINDING...');
                var holder = new cc.Node();
                self.addChild(holder);
                var tick = function () {
                    if (!attached(holder)) return;
                    t += 0.05;
                    if (t >= dur) {
                        sv.setAvatar(finalKey);
                        sv.setName(finalName);
                        for (var q = 0; q < cardKeys.length; q++) if (sv[cardKeys[q]]) sv[cardKeys[q]].setVisible(vis[q]);
                        holder.removeFromParent(true);
                        self._tgFoundFx(sv);
                        self._emoBot(s, 'hello', 0.6);
                        done();
                        return;
                    }
                    sv.setAvatar(TgKit.randomAvKey(self.avPool));
                    holder.runAction(cc.sequence(cc.delayTime(0.05), cc.callFunc(tick)));
                };
                holder.runAction(cc.sequence(cc.delayTime(0.05), cc.callFunc(tick)));
            })(seats[i]);
        }
    };

    /** Tim duoc nguoi: avatar nay + vong song trang loe ra, bang ten noi len. */
    M._tgFoundFx = function (sv) {
        if (!sv || !sv.avatar) return;
        var s0 = sv.avatar.getScale() || 1;
        sv.avatar.stopAllActions();
        sv.avatar.runAction(cc.sequence(cc.scaleTo(0.14, s0 * 1.25).easing(cc.easeOut(2)),
                                        cc.scaleTo(0.22, s0).easing(cc.easeBackOut())));
        SDR.fx.shock(this, sv.ax, sv.ay, 47, 0.62, 0, sv.team === 'us' ? COL.us : COL.them);
        if (sv.namePlate) this._tgPopIn(sv.namePlate);
        if (sv.name) this._tgPopIn(sv.name);
    };

    /* == dong ho: vong trang quanh avatar ===================================== */

    /**
     * Cu FOCUS luc sang luot (anh 06/11: "co anh sang phong ra de focus tam mat nhu cac game khac, sau do avatar va khung
     * dung im, vong tron thoi gian quay"; mau TgKit 16/09 "vanh sang lan toa ra tu avatar hai lan"): quang sang loe SAU
     * avatar + HAI vanh sang loang ra tu MEP vong avatar (d -> k x d) roi tat. Node roi tu huy - avatar / khung khong doi co.
     */
    var FOCUS = { k: 2.25, t: 0.6, gap: 0.24, op: 255, ringIn: 0.92, glowK: 2.0, glowOp: 205, col: cc.color(255, 240, 206) };
    /**
     * 09/11 GOC LOI TREO LUOT (PostHog spades_stall 08/11: luon o vong 2, ghe MO vong; harness gia lap JSB giai phong node
     * tai hien dung): ban cu giu mang `sv._focus` = cac node tu huy (removeSelf) roi lan focus SAU cua CUNG ghe goi
     * `getParent()` len chung -> native da xoa -> NEM giua `_clockStart` (sau khi `_clk` da dat, truoc khi `_stepTurn` dat
     * mode / hen bot danh) -> ghe dung im, vong dem van chay; chot canh 14 s goi lai `_stepTurn` -> nem lai -> vong quay lai
     * tu dau (toi 3 lan). Vong 1 khong dinh vi luc cuoc khong co dong ho = lan focus DAU cua moi ghe. Gio: 2 node GIU
     * (lo duoi avatar / hi tren avatar) song cung ban, manh focus la con cua chung, lan sau chi removeAllChildren - khong
     * con tham chieu nao toi node tu huy.
     */
    M._sdrFocusHolder = function (sv, key, z) {
        var h = sv[key];
        if (!attached(h)) {
            h = new cc.Node();
            this.addChild(h, z);
            sv[key] = h;
        }
        return h;
    };
    M._sdrFocus = function (sv) {
        var d = (sv.g && sv.g.d) || 80, x = sv.ax, y = sv.ay;
        var rw = TonkUi.IMG.sdr_fx_ring.w * PX * FOCUS.ringIn;
        var lo = this._sdrFocusHolder(sv, '_focusLo', sv.z - 2), hi = this._sdrFocusHolder(sv, '_focusHi', sv.z + 4);
        lo.removeAllChildren(true);
        hi.removeAllChildren(true);
        var gl = SDR.fx.additive(SDR.img('sdr_fx_orb')), gs = gl.getScale() * d * FOCUS.glowK / (TonkUi.IMG.sdr_fx_orb.w * PX);
        gl.setColor(FOCUS.col);
        gl.setPosition(x, y);
        gl.setScale(gs * 0.7);
        gl.setOpacity(0);
        lo.addChild(gl);
        gl.runAction(cc.sequence(cc.spawn(cc.fadeTo(0.12, FOCUS.glowOp), cc.scaleTo(0.3, gs).easing(cc.easeSineOut())),
                                 cc.delayTime(0.15), cc.fadeOut(0.45), cc.removeSelf()));
        for (var i = 0; i < 2; i++) {
            var r = SDR.fx.additive(SDR.img('sdr_fx_ring')), s0 = r.getScale();
            r.setColor(FOCUS.col);
            r.setPosition(x, y);
            r.setScale(s0 * d / rw);
            r.setOpacity(0);
            hi.addChild(r, i);
            r.runAction(cc.sequence(cc.delayTime(i * FOCUS.gap), cc.fadeTo(0.04, FOCUS.op),
                cc.spawn(cc.scaleTo(FOCUS.t, s0 * d * FOCUS.k / rw).easing(cc.easeSineOut()),
                         cc.sequence(cc.delayTime(FOCUS.t * 0.3), cc.fadeOut(FOCUS.t * 0.7))),
                cc.removeSelf()));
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
        this._clockDraw(1, dur);
        // 05/11 (anh: avatar DUNG YEN khi dem gio - luat so giay giua avatar): bo nhip phong avatar x1,1 luc sang luot; vanh
        // sang + song xung kich da bao den luot ai
        if (!sv._avS) sv._avS = sv.avatar.getScale() || 1;
        sv.avatar.stopAllActions();
        sv.avatar.setScale(sv._avS);
        sv.setTurn(true);
        this._sdrFocus(sv);
        this._sdrSlotTurn(this.state && this.state.phase === 'PLAY' ? seat : -1);
        // bot dang nghi: bong bong "..." trang canh avatar (mockup sp_bidding)
        if (!sv.me && has('sdr_tag_bubble')) {
            if (attached(sv.bubble)) sv.bubble.removeFromParent(true);
            var b = SDR.img('sdr_tag_bubble');
            var bs = b.getScale();
            var right = (sv.side === 'right');
            b.setPosition(sv.ax + (right ? 1 : 1) * (sv.g.d / 2 + 10) * (right ? 1 : 1), sv.ay + sv.g.d / 2 - 4);
            if (right) b.setPosition(sv.ax + sv.g.d / 2 + 2, sv.ay + sv.g.d / 2 - 2);
            b.setScale(bs);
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
        this._sdrSlotTurn(-1);
        if (!this._seat) return;
        for (var i = 0; i < this._seat.length; i++) {
            var sv = this._seat[i];
            if (!sv) continue;
            if (sv._avS) { sv.avatar.stopAllActions(); sv.avatar.setScale(sv._avS); }
            sv.clkBase.setVisible(false);
            sv.clkProg.stopAllActions();
            if (sv.clkProg._sdrS) sv.clkProg.setScale(sv.clkProg._sdrS);
            sv.clkProg.setVisible(false);
            sv.clkNum.setVisible(false);
            numReset(sv.clkNum);
            sv._clkSecs = -1;
            sv._numK = -1;
            sv._ringK = -1;
            sv._ringOp = -1;
            sv.setTurn(false);
            if (sv.bubble) { if (attached(sv.bubble)) sv.bubble.removeFromParent(true); sv.bubble = null; }
        }
    };

    /**
     * Vong dem nguoc NGAY TREN vong avatar (luat 23): TRANG khi con hon nua, HO PHACH toi 1/4, DO 1/4 cuoi. CLOCK_WARN_SEC
     * giay cuoi: vong nhap nhay; luot minh them tic tac.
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
        // 06/11 (anh, LUAT CHUNG game bai: "vong quay dem nguoc o avatar: luon xanh la cay, chuyen dan ve do, so dem nguoc giua
        // avatar, mau chuyen nhu mau vong"): noi suy LIEN TUC xanh la -> vang -> do (truoc: nhay bac trang / ho phach / do)
        var col = ringCol(f), ck = col.r * 65536 + col.g * 256 + col.b;
        pt.setPercentage(f * 100);
        // 09/11 vong 2: chi day mau / do mo xuong engine KHI DOI (truoc: moi khung)
        if (sv._ringK !== ck) { sv._ringK = ck; pt.getSprite().setColor(col); }
        var warn = rem <= TgKit.CLOCK_WARN_SEC;
        var blink = warn && (Math.sin(c.t * 2 * Math.PI * TgKit.CLOCK_BLINK_HZ) <= 0);
        var op = blink ? 120 : 255;
        if (sv._ringOp !== op) { sv._ringOp = op; pt.setOpacity(op); }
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

    /* == dong bo hinh ======================================================== */

    /**
     * Tay minh: XEP THANG (anh 04/11) nhu ban goc TrickTable; la dang chon co vien sang XANH (PLAY) / TIM (GIVE - luat
     * 17: NIL / BLIND NIL = tim).
     */
    M._syncHand = function (dur) {
        TrickTable.table._syncHand.call(this, dur);
        var hand = this.state.hands[0], i, col = (this.mode === 'GIVE') ? COL.nil : COL.us;
        for (i = 0; i < hand.length; i++) {
            var sp = this.sp[hand[i]];
            if (!sp) continue;
            var on = this.sel.indexOf(hand[i]) >= 0;
            if (on && sp._sdrGlow && sp._sdrGlowC !== col) { sp._sdrGlow.removeFromParent(true); sp._sdrGlow = null; }
            if (on && !sp._sdrGlow) { sp._sdrGlow = SDR.fx.cardGlow(sp, col, null, null, true); sp._sdrGlowC = col; }
            else if (!on && sp._sdrGlow) { sp._sdrGlow.removeFromParent(true); sp._sdrGlow = null; }
        }
        // mui ten tim (Codex k_misc) tu la dang chon toi dong doi luc GIVE (mockup sp_give) - dung lai khi la dung yen
        if (!this._sdrArrowN || !attached(this._sdrArrowN)) {
            this._sdrArrowN = new cc.Node();
            this.addChild(this._sdrArrowN, CardTable.Z_HUD - 2);
        }
        var self = this, an = this._sdrArrowN;
        an.stopAllActions();
        an.removeAllChildren(true);
        if (this.mode === 'GIVE' && this.sel.length && has('sdr_fx_give_arrow')) {
            an.runAction(cc.sequence(cc.delayTime((dur || 0) + 0.03), cc.callFunc(function () { self._sdrGiveArrows(); })));
        }
    };

    /** Mui ten cong tu dinh la chon toi duoi vong avatar dong doi (ghe 2). */
    M._sdrGiveArrows = function () {
        var an = this._sdrArrowN, pv = this._seat && this._seat[2], i;
        if (!an || !pv || this.mode !== 'GIVE') return;
        an.removeAllChildren(true);
        var tx = pv.ax, ty = pv.ay - pv.g.d / 2 - 8, a = TonkUi.IMG.sdr_fx_give_arrow, L0 = (a.w - 6) * PX;
        for (i = 0; i < this.sel.length; i++) {
            var sp = this.sp[this.sel[i]];
            if (!sp || !attached(sp)) continue;
            var sx = sp.getPositionX(), sy = sp.getPositionY() + sp.getContentSize().height * sp.getScale() * 0.42;
            var dx = tx - sx, dy = ty - sy, len = Math.sqrt(dx * dx + dy * dy);
            if (len < 40) continue;
            var ar = SDR.img('sdr_fx_give_arrow'), bs = ar.getScale();
            ar.setPosition((sx + tx) / 2, (sy + ty) / 2);
            ar.setScaleX(bs * len / L0);
            ar.setScaleY(bs * 0.8);
            ar.setRotation(-Math.atan2(dy, dx) * 180 / Math.PI);
            ar.setOpacity(0);
            an.addChild(ar, i);
            ar.runAction(cc.sequence(cc.delayTime(i * 0.06), cc.fadeIn(0.18),
                                     cc.repeat(cc.sequence(cc.fadeTo(0.5, 170), cc.fadeTo(0.5, 255)), 1000)));
        }
    };

    M._oppCardPos = function (seat) {
        var sv = this._seat[seat];
        return { x: sv.mx, y: sv.my };
    };

    /**
     * Bot: la dem so (anh Codex lung huong duong + dia so) thay CardSprite up; giu MOT CardSprite up vo hinh lam dich
     * chia bai (TgKit._tgDealFx) va la bay ra tu do.
     */
    M._syncOpp = function () {
        var st = this.state, s;
        for (s = 1; s < 4; s++) {
            var sv = this._seat[s];
            var total = st.hands[s].length;
            var want = Math.min(1, total);
            var arr = this.oppSp[s];
            while (arr.length > want) { var g = arr.pop(); if (attached(g)) g.removeFromParent(true); }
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

    /** Ghe: the BID / WON (kieu theo luat 17), vanh den luot theo dong ho, dia D nguoi chia. */
    M._syncSeats = function () {
        this._sdrBidDimSync();
        this._sdrSlotNames();
        var st = this.state, s;
        var dealer = this._dealerSeat ? this._dealerSeat() : -1;
        for (s = 0; s < 4; s++) {
            var sv = this._seat[s];
            sv.setTurn(!!this._clk && this._clk.seat === s && !!st && (st.phase === 'PLAY' || st.phase === 'BID'));
            sv.dealer.setVisible(s === dealer);
            if (st) sv.setInfo(this._seatInfo(s));
            if (s > 0 && this.names) sv.setName(this.names[s]);
        }
    };

    /** Keo la len giua ban: huy hieu sang (khong ve DrawNode). */
    M._tgHotBox = function () { if (this._emblem && this._emblem.setColor) this._emblem.setColor(cc.color(200, 225, 255)); };
    M._tgHotClear = function () {
        if (this._emblem && this._emblem.setColor) this._emblem.setColor(WHITE);
        if (this._dnHot) this._dnHot.clear();
    };

    /** Don ban: nhu ban goc + go vien chon, la dem so. */
    M._tgWipeBoard = function () {
        TrickTable.table._tgWipeBoard.call(this);
        for (var i = 1; i < this._seat.length; i++) if (this._seat[i].setLeft) this._seat[i].setLeft(0, false);
        if (this._sdrFx) this._sdrFx.removeAllChildren(true);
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
        TgKit.table._tgDealFx.call(this, function () {
            snd('flip');
            if (cb) cb();
            if (self.getParent() && self.state) self._syncOpp();
        });
    };

    /** Danh la: tieng toss; minh chon la: tieng pick. */
    M._tapPlay = function (card) {
        if (this.sel.indexOf(card) < 0) snd('pick');
        return TrickTable.table._tapPlay.call(this, card);
    };
    M._playCard = function (seat, card) {
        snd('toss');
        return TrickTable.table._playCard.call(this, seat, card);
    };
    M._onTapCard = function (card) {
        if (this.mode === 'GIVE' && !this.busy) snd('pick');
        return this._pt_onTapCard(card);
    };

    /* == PEEK bai dong doi (mockup sp_peek_f) ================================= */

    /**
     * "<TEN> HOLDS": popup Reunion (khung xanh hai bong huong duong, tam tieu de), 13 la xep thang, thanh thoi gian vang
     * chay het `sec` giay roi tu dong. Do tren mockup: than 494 x 160 tam y 300,4; tieu de 27; la cao 75 tam y 306;
     * thanh 329 x 12 tam y 240,7.
     */
    // do lai tren sp_peek_f (04/11): khung tam y 264,5, la bai tam y 269 cao 80, thanh thoi gian y 211,5
    /**
     * 09/11: khung Codex peek3_panel (1050 x 318 px = 583 x 177 du): dai tieu de tam y +57 (cao 42), KHAY LA trong (x -1,4 /
     * y -4,4, long 539 x 76 du), dai duoi tam y -61 (cao 32) dat thanh thoi gian. Ca khung k 0,95 tam y 280 -> 554 x 168 du,
     * y 196..364: day tren hang so cuoc thu gon (dinh 190), dinh duoi the BID dong doi (369).
     */
    var PEEK = { cy: 280, k: 0.95, titleY: 57, title: 25, trayX: -1.4, trayY: -4.4, trayW: 539, cardH: 66, barY: -60.5,
                 barW: 280 };
    // luc dang xem bai dong doi, bang cuoc THU GON thanh HAI hang (anh 09/11 "ko hien full cac lua chon, chi thay 1-7"):
    // [YOUR BID][NIL][1..6] / [7..13], o so dung anh o cua bang cuoc (Codex bid2_tile / bid2_nil) co k
    var PEEKROW = { yA: 171, yB: 128, k: 0.8, step: 46, gapNil: 6, pillW: 104, pillGap: 10, num: 24, lbl: 17 };
    M._peekPanel = function (title, hand, sec, cb) {
        var cards = hand.slice();
        TrickKit.sortHand(cards);
        var P = PEEK;
        var self = this, row = null, fin = false;
        // 06/11 (anh: "... hien lau hon, khoang 30s, co option tat"): het `sec` giay (Defs.PEEK_SEC 30) HOAC bam X / phim
        // back -> dong; cham so cuoc o hang thu gon cung dong (_sdrPeekRow). Chi ket thuc MOT lan.
        var finish = function () {
            if (fin) return;
            fin = true;
            self._sdrPeekRowEnd(row);
            if (cb) cb();
        };
        var a = TonkUi.IMG.sdr_tb_peek3_panel, pw = (a.w - 6) * PX * P.k, ph = (a.h - 6) * PX * P.k;
        var p = SDR.popup(this, pw, ph, { dim: 90, cy: P.cy, noFrame: true, onClose: finish });
        var pb = new cc.Node();
        pb.setScale(P.k);
        p.box.addChild(pb, 0);
        if (has('sdr_tb_peek3_panel')) SDR.put(pb, 'sdr_tb_peek3_panel', 0, 0, 0);
        var tt = T(title, P.title, { color: cc.color(244, 206, 116), outline: cc.color(14, 20, 44), outlineW: 1.6,
                                     shadowColor: SH, shDY: 2 });
        SDR.fit(tt, P.trayW - 140);
        tt.setPosition(0, P.titleY);
        pb.addChild(tt, 4);
        row = this._sdrPeekRow(p);
        var sc = P.cardH / CardSprite.H, cw = CardSprite.W * sc;
        var step = (P.trayW - 16 - cw) / Math.max(1, cards.length - 1);
        var x0 = P.trayX - (cards.length - 1) * step / 2;
        for (var i = 0; i < cards.length; i++) {
            var sp = new CardSprite(cards[i], true);
            sp.setScale(sc);
            sp.setPosition(x0 + i * step, P.trayY);
            sp.setCascadeOpacityEnabled(true);
            sp.setOpacity(0);
            pb.addChild(sp, 3 + i);
            sp.runAction(cc.sequence(cc.delayTime(0.15 + i * 0.03), cc.fadeIn(0.12)));
        }
        // thanh thoi gian 3 lop (luat progress bar mat cat thang): ranh < ruot ProgressTimer (TYPE_BAR, chay tu phai ve trai)
        // < vien rong. Ba anh cung mot ti le -> khong 9-slice, hai dau tron giu nguyen
        var rimA = TonkUi.IMG.sdr_tb_pbar_rim, bk = P.barW / ((rimA.w - 6) * PX);
        var bar = new cc.Node();
        bar.setPosition(0, P.barY);
        pb.addChild(bar, 30);
        if (has('sdr_tb_pbar_track')) { var tr = SDR.img('sdr_tb_pbar_track'); tr.setScale(tr.getScale() * bk); bar.addChild(tr, 0); }
        if (has('sdr_tb_pbar_fill')) {
            var fs = TonkUi.sprite('sdr_tb_pbar_fill');
            var fill = new cc.ProgressTimer(fs);
            fill.setType(cc.ProgressTimer.TYPE_BAR);
            fill.setMidpoint(cc.p(0, 0.5));
            fill.setBarChangeRate(cc.p(1, 0));
            fill.setPercentage(100);
            fill.setScale(bk * TonkUi.IMG.sdr_tb_pbar_fill.w * PX / fs.getContentSize().width);
            bar.addChild(fill, 1);
            fill.runAction(cc.progressFromTo(sec, 100, 0));
        }
        if (has('sdr_tb_pbar_rim')) { var rm = SDR.img('sdr_tb_pbar_rim'); rm.setScale(rm.getScale() * bk); bar.addChild(rm, 2); }
        p.node.runAction(cc.sequence(cc.delayTime(sec), cc.callFunc(function () {
            p.close();
            finish();
        })));
        return p;
    };

    /** An bang cuoc to, dung HAI hang thu gon [YOUR BID][NIL][1..6] / [7..13] (bam duoc - cuoc ngay, dong luon bang xem bai). */
    M._sdrPeekRow = function (peekP) {
        var ui = this._sdrBidUi, self = this, R = PEEKROW, i;
        if (!ui || ui.isDone() || !ui.box || !attached(ui.box)) return null;
        ui.box.setVisible(false);
        // GIVE / PLAY / HINT nam ngay sau hang thu gon -> van an (bang cuoc chua chon so = _sdrBtnRow an ca hang)
        this._sdrBtnRow();
        var row = new cc.Node();
        // con cua popup xem bai (tren lop toi, popup o goc 0,0): cham dang ky uu tien -60 qua box (thang lop chan -50)
        peekP.node.addChild(row, 2);
        var cx = this._sdrX(444.5);
        var tA = TonkUi.IMG.sdr_tb_bid2_tile, nA = TonkUi.IMG.sdr_tb_bid2_nil;
        var tw = (tA.w - 6) * PX * R.k, th = (tA.h - 6) * PX * R.k, nw = (nA.w - 6) * PX * R.k;
        // hang A: [YOUR BID] khe [NIL] khe [1..6]; can giua ban
        var wA = R.pillW + R.pillGap + nw + R.gapNil + 5 * R.step + tw, xA = cx - wA / 2;
        var pill = new cc.Node();
        if (has('sdr_pill_us')) {
            var pq = SDR.img('sdr_pill_us');
            pq.setScale(pq.getScale() * R.pillW / ((TonkUi.IMG.sdr_pill_us.w - 6) * PX));
            pill.addChild(pq, 0);
        }
        var pt = T('YOUR BID', R.lbl, { color: WHITE, outline: cc.color(16, 24, 50), outlineW: 1.4, shadowColor: SH, shDY: 2 });
        SDR.fit(pt, R.pillW - 18);
        pt.setPosition(0, 1);
        pill.addChild(pt, 1);
        pill.setPosition(xA + R.pillW / 2, R.yA);
        row.addChild(pill, 1);
        var mk = function (n, key, x, y, w) {
            var node = new cc.Node();
            node.setContentSize(w, th);
            node.setAnchorPoint(0.5, 0.5);
            var vis = new cc.Node();
            vis.setPosition(w / 2, th / 2);
            node.addChild(vis);
            if (has(key)) {
                // o so Codex dong co (06/11: o cu gian meo -> "cat nham nho")
                var bg = SDR.img(key);
                bg.setScale(bg.getScale() * R.k);
                vis.addChild(bg, 0);
            }
            var t = T(n === 0 ? 'NIL' : '' + n, R.num, { color: WHITE, outline: cc.color(16, 24, 50), outlineW: 1.4, shadowColor: SH, shDY: 2 });
            t.setPosition(0, 1);
            vis.addChild(t, 1);
            node.setPosition(x, y);
            row.addChild(node, 1);
            SDR.touchIn(node, vis, w, th, function () {
                if (peekP && attached(peekP.node)) { peekP.node.stopAllActions(); peekP.close(); }
                self._sdrPeekRowEnd(row);
                ui.pick(n);
                self._syncButtons();
            }, peekP.box);
            node.setScale(0.2);
            node.runAction(cc.sequence(cc.delayTime(0.05 + n * 0.025), cc.scaleTo(0.16, 1).easing(cc.easeBackOut())));
        };
        var xn = xA + R.pillW + R.pillGap + nw / 2;
        mk(0, 'sdr_tb_bid2_nil', xn, R.yA, nw);
        var x1 = xn + nw / 2 + R.gapNil + tw / 2;
        for (i = 1; i <= 6; i++) mk(i, 'sdr_tb_bid2_tile', x1 + (i - 1) * R.step, R.yA, tw);
        // hang B: 7..13 can giua ban
        var x7 = cx - 3 * R.step;
        for (i = 7; i <= 13; i++) mk(i, 'sdr_tb_bid2_tile', x7 + (i - 7) * R.step, R.yB, tw);
        return row;
    };
    M._sdrPeekRowEnd = function (row) {
        if (!row) return;
        if (attached(row)) row.removeFromParent(true);
        this._sdrBtnRow();
        var ui = this._sdrBidUi;
        if (ui && !ui.isDone() && attached(ui.box)) ui.box.setVisible(true);
    };

    /* == BANG CUOC (mockup sp_bid) ============================================= */

    /**
     * Bang YOUR BID (Codex ip_bid: khung trang vien xanh KHONG hoa, dai xanh than ve san): chu YOUR BID xanh than to,
     * nut PEEK PARTNER goc phai, "SPADES n  ACES n  TABLE BID n" tren dai, hang NIL (tim - luat 17) + 1..6, hang 7..13.
     * Toa do do tren mockup, so voi tam bang (449,1 / 255,8). Cung giao keo SpadesBidPanel.
     */
    /**
     * 06/11 (anh: "Bang Bidding cua minh ve lai cho dep hon, co thiet ke de dat nut Peek, co nen den mo dam bao van nhin duoc
     * BID cua dong doi, cac o bid hien dang cat nham nho"): kit Codex u0611/bidkit (mockup bidmock) - khung kinh khoi vien
     * dong, chu YOUR BID + HOC dat nut PEEK PARTNER + dai thong tin ve san; o so / NIL DUNG CO anh (khong gian meo), NIL +
     * 1..6 / 7..13 chia deu. Do tren anh khung (du so voi tam, chua nhan k): hoc PEEK (135,6 / 80,8), dai (0 / 38), vung o
     * so y +19,7 .. -97. Nen den mo (LayerColor) dat TRONG ban o z ngay duoi ghe -> avatar, the BID dong doi va bai tren
     * tay van sang; ni, giua ban, bang thong tin, nut chim xuong. Bang thu nho k = 0,95 cho the dong doi (y 368..398) ho.
     */
    /**
     * 09/11 (anh: "day thong tin so spades, aces,.. bo di vi co the xem tren bai"): khung bid3 (BO dai) - vung o so tu day
     * hang tieu de (y +61) toi mep trong day (y -105): hai hang tam -22 +- 27; o to hon (tileK 0,92), hang A [NIL][1..6]
     * rong 431, hang B [7..13] rong 366, ca hai can giua.
     */
    var BID = { c: [444.5, 250], k: 0.95, peek: [135.6, 82.5], rowA: 5, rowB: -49, tileK: 0.92, step: 53, xNil: -159.5,
                x0A: -73.5, x0B: -159, num: 28, dim: 150, dimZ: 39 };
    SDR.bidPanel = function (table, cb) {
        var st = table.state, i;
        // 09/11 vong 2: bang cu CHUA chon con mo (hai chuoi _stepBid cung toi luot minh) -> go bang cu, KHONG goi cb cu (cb cu co
        // the giu state tran truoc). Khong de bang ma nam lai chan ban.
        var prevUi = table._sdrBidUi;
        if (prevUi && prevUi.drop) prevUi.drop();
        // 06/11 (anh: "khi hien bang dat BID, ko click duoc menu du btn menu dang sang"): man chan cua bang cuoc cho cham
        // vao nut MENU lot xuong; MENU / SHOP / luat / LEAVE mo de len thi bang nhuong cham (SDR.covered luc cham - 09/11 vong
        // 2 thay _sdrBidCover moi khung)
        var p = SDR.popup(table, 480, 220, { cy: BID.c[1], dx: BID.c[0] - 444.5, dim: 0, noFrame: true,
                                             pass: function (touch) { return table._sdrOnMenuBtn(touch); } });
        var b = p.box;
        var pb = new cc.Node();
        pb.setScale(BID.k);
        b.addChild(pb, 0);
        if (has('sdr_tb_bid3_panel')) SDR.put(pb, 'sdr_tb_bid3_panel', 0, 0, 0);
        else if (has('sdr_tb_bid2_panel')) SDR.put(pb, 'sdr_tb_bid2_panel', 0, 0, 0);
        // nen den mo trong ban (duoi ghe / bai tren tay), tat cung bang
        var ws = cc.winSize, dim = new cc.LayerColor(cc.color(0, 0, 0, 255), (table.W || ws.width) + 40, (table.H || ws.height) + 40);
        dim.setPosition(-20, -20);
        dim.setOpacity(0);
        table.addChild(dim, BID.dimZ);
        dim.runAction(cc.fadeTo(0.18, BID.dim));
        if (attached(table._sdrBidDim)) table._sdrBidDim.removeFromParent(true);
        table._sdrBidDim = dim;
        table._sdrBidNode = p.node;
        var undim = function () {
            if (!attached(dim)) return;
            dim.stopAllActions();
            dim.runAction(cc.sequence(cc.fadeOut(0.15), cc.removeSelf()));
        };
        var bPeek = table._sdrImgBtn('sdr_tb_peek2_on', 'sdr_tb_peek2_used', (TonkUi.IMG.sdr_tb_peek2_on.w - 6) * PX, function () {
            if (table.peekLeft > 0) table._onPeek();
        }, b);
        bPeek.removeFromParent(false);
        bPeek.setPosition(BID.peek[0], BID.peek[1]);
        pb.addChild(bPeek, 3);
        bPeek.setEnabled(table.peekLeft > 0);
        table._syncPeekBtn = function () { if (alive(bPeek)) bPeek.setEnabled(table.peekLeft > 0); };
        // 09/11: GIVE / PLAY / HINT (tat) lo mep duoi bang -> an khi bang mo, hien lai luc chon so (vong 2: _sdrBtnRow tu
        // xem bang con mo khong - het giu danh sach nut da an)
        var done = false;
        var pick = function (bid) {
            if (done) return;
            done = true;
            table._sdrBtnRow();
            table._syncPeekBtn = null;
            snd('click');
            undim();
            p.close();
            cb(bid);
        };
        var mkBtn = function (key, label, x, y, cbk, delay) {
            var a = TonkUi.IMG[key], k = BID.tileK, w = (a.w - 6) * PX * k, h = (a.h - 6) * PX * k;
            var node = new cc.Node();
            node.setContentSize(w, h);
            node.setAnchorPoint(0.5, 0.5);
            var vis = new cc.Node();
            vis.setPosition(w / 2, h / 2);
            node.addChild(vis);
            if (has(key)) {
                var bg = SDR.img(key);
                bg.setScale(bg.getScale() * k);
                vis.addChild(bg, 0);
            }
            var t = T(label, BID.num, { color: WHITE, outline: cc.color(10, 16, 36), outlineW: 1.4, shadowColor: SH, shDY: 2 });
            // mat o cao hon tam anh (bong do phia duoi)
            t.setPosition(0, 2);
            vis.addChild(t, 1);
            node.setPosition(x, y);
            pb.addChild(node, 3);
            SDR.touchIn(node, vis, w, h, cbk, b);
            // hien lan luot (luat 19)
            node.setScale(0.2);
            node.runAction(cc.sequence(cc.delayTime(delay), cc.scaleTo(0.16, 1).easing(cc.easeBackOut())));
            return node;
        };
        mkBtn('sdr_tb_bid2_nil', 'NIL', BID.xNil, BID.rowA, function () { pick(0); }, 0.1);
        var mk = function (n, x, y, d) { mkBtn('sdr_tb_bid2_tile', '' + n, x, y, function () { pick(n); }, d); };
        for (i = 1; i <= 6; i++) mk(i, BID.x0A + (i - 1) * BID.step, BID.rowA, 0.1 + i * 0.025);
        for (i = 7; i <= 13; i++) mk(i, BID.x0B + (i - 7) * BID.step, BID.rowB, 0.1 + i * 0.025);
        p.node._sdrUndim = undim;
        p.node._onBack = null;
        var drop = function () {
            if (done) return;
            done = true;
            table._syncPeekBtn = null;
            undim();
            p.close();
        };
        table._sdrBidUi = { box: b, pick: pick, drop: drop, isDone: function () { return done; } };
        table._sdrBtnRow();
        return { node: p.node };
    };

    SDR.G_TABLE = G;
})();
